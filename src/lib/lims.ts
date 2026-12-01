// منطق ماژول کنترل کیفیت و آزمایشگاه (LIMS)
// حدود مجاز هر نوع محصول، ارزیابی خودکار نتیجهٔ آزمون و محاسبهٔ عمر نمونهٔ شاهد.
// این فایل هیچ وابستگی به React ندارد تا هم صفحه و هم تست از آن استفاده کنند.

export type TestKey = 'fat' | 'protein' | 'moisture' | 'micro';
export type SampleResult = 'pending' | 'pass' | 'fail';
export type RetainStatus = 'stored' | 'discarded';

export const TEST_KEYS: TestKey[] = ['fat', 'protein', 'moisture', 'micro'];

export const TEST_LABELS: Record<TestKey, string> = {
  fat: 'چربی',
  protein: 'پروتئین',
  moisture: 'رطوبت',
  micro: 'بار میکروبی',
};

export const TEST_UNITS: Record<TestKey, string> = {
  fat: '٪',
  protein: '٪',
  moisture: '٪',
  micro: 'CFU/g',
};

export interface LimitSpec {
  id: string;
  productType: string;
  title: string;
  fatMin: number | null;
  fatMax: number | null;
  proteinMin: number | null;
  moistureMax: number | null;
  microMax: number | null;
  note: string;
}

export interface QualitySample {
  id: string;
  code: string;
  productType: string;
  product: string;
  batch: string;
  factory: string;
  date: string;
  shift: string;
  sampler: string;
  fat?: number;
  protein?: number;
  moisture?: number;
  micro?: number;
  testedAt?: string;
  tester?: string;
  result: SampleResult;
  retainLocation?: string;
  retainDays?: number;
  retainUntil?: string;
  retainStatus?: RetainStatus;
  note?: string;
  workflowInstanceId?: string;
  approvalStatus?: string;
  createdAt?: string;
}

/** حدود مجاز پیش‌فرض سه خط تولید و آب مصرفی (قابل ویرایش در همان صفحه) */
export const defaultLimitSpecs: LimitSpec[] = [
  {
    id: 'spec-raw-milk',
    productType: 'شیر خام',
    title: 'شیر خام تحویلی دامداری',
    fatMin: 3,
    fatMax: 4.2,
    proteinMin: 3,
    moistureMax: null,
    microMax: 100000,
    note: 'شیر خام ورودی تانکر؛ چربی زیر ۳٪ یا بار میکروبی بالای ۱۰۰٬۰۰۰ رد است.',
  },
  {
    id: 'spec-feed',
    productType: 'خوراک دام',
    title: 'خوراک دام (پلت و آردی)',
    fatMin: 2.5,
    fatMax: null,
    proteinMin: 18,
    moistureMax: 12,
    microMax: 50000,
    note: 'پروتئین حداقل ۱۸٪ و رطوبت حداکثر ۱۲٪ طبق فرمولاسیون.',
  },
  {
    id: 'spec-dairy',
    productType: 'محصول لبنی',
    title: 'محصول لبنی بسته‌بندی‌شده',
    fatMin: 2.5,
    fatMax: 3.5,
    proteinMin: 2.8,
    moistureMax: null,
    microMax: 10000,
    note: 'نمونهٔ محصول نهایی از انتهای خط بسته‌بندی.',
  },
  {
    id: 'spec-water',
    productType: 'آب مصرفی',
    title: 'آب مصرفی کارخانه',
    fatMin: null,
    fatMax: null,
    proteinMin: null,
    moistureMax: null,
    microMax: 100,
    note: 'نمونهٔ آب ورودی تصفیه‌خانه؛ فقط بار میکروبی سنجیده می‌شود.',
  },
];

export interface TestCheck {
  key: TestKey;
  label: string;
  unit: string;
  value: number | null;
  /** متن حد مجاز برای نمایش در جدول */
  limit: string;
  /** true قبول، false رد، null بدون حد یا بدون مقدار */
  ok: boolean | null;
}

export interface Evaluation {
  result: SampleResult;
  checks: TestCheck[];
  failed: TestKey[];
  missing: TestKey[];
}

const num = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

function limitText(spec: LimitSpec, key: TestKey): string {
  if (key === 'fat') {
    if (spec.fatMin !== null && spec.fatMax !== null) return `${spec.fatMin} تا ${spec.fatMax}٪`;
    if (spec.fatMin !== null) return `حداقل ${spec.fatMin}٪`;
    if (spec.fatMax !== null) return `حداکثر ${spec.fatMax}٪`;
    return 'بدون حد';
  }
  if (key === 'protein') return spec.proteinMin !== null ? `حداقل ${spec.proteinMin}٪` : 'بدون حد';
  if (key === 'moisture') return spec.moistureMax !== null ? `حداکثر ${spec.moistureMax}٪` : 'بدون حد';
  return spec.microMax !== null ? `حداکثر ${spec.microMax.toLocaleString('en-US')} CFU/g` : 'بدون حد';
}

function checkOne(spec: LimitSpec, key: TestKey, value: number | null): boolean | null {
  if (value === null) return null;
  if (key === 'fat') {
    if (spec.fatMin !== null && value < spec.fatMin) return false;
    if (spec.fatMax !== null && value > spec.fatMax) return false;
    return spec.fatMin === null && spec.fatMax === null ? null : true;
  }
  if (key === 'protein') {
    if (spec.proteinMin === null) return null;
    return value >= spec.proteinMin;
  }
  if (key === 'moisture') {
    if (spec.moistureMax === null) return null;
    return value <= spec.moistureMax;
  }
  if (spec.microMax === null) return null;
  return value <= spec.microMax;
}

export function specForType(productType: string, specs: LimitSpec[]): LimitSpec | undefined {
  return specs.find((spec) => spec.productType === productType);
}

/**
 * ارزیابی نمونه بر پایهٔ حدود مجاز همان نوع محصول.
 * تا وقتی همهٔ آزمون‌های دارای حد ثبت نشده باشند، نتیجه «در انتظار» است.
 */
export function evaluateSample(sample: QualitySample, spec: LimitSpec | undefined): Evaluation {
  const checks: TestCheck[] = [];
  const failed: TestKey[] = [];
  const missing: TestKey[] = [];

  for (const key of TEST_KEYS) {
    const value = num(sample[key]);
    const limit = spec ? limitText(spec, key) : 'نوع محصول تعریف نشده';
    const hasLimit = spec ? limit !== 'بدون حد' : false;
    const ok = spec ? checkOne(spec, key, value) : null;
    checks.push({ key, label: TEST_LABELS[key], unit: TEST_UNITS[key], value, limit, ok });

    if (!spec) {
      missing.push(key);
      continue;
    }
    if (!hasLimit) continue;
    if (value === null) {
      missing.push(key);
      continue;
    }
    if (ok === false) failed.push(key);
  }

  if (!spec) return { result: 'pending', checks, failed, missing };
  if (failed.length > 0) return { result: 'fail', checks, failed, missing };
  if (missing.length > 0) return { result: 'pending', checks, failed, missing };
  return { result: 'pass', checks, failed, missing };
}

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

/** ارقام فارسی و لاتین یکسان خوانده می‌شوند */
const toLatinDigits = (value: string) => String(value ?? '').replace(/[۰-۹]/g, (digit) => String(PERSIAN_DIGITS.indexOf(digit)));

/** شمارهٔ پایانی کد نمونه؛ برای کد نامعتبر null برمی‌گردد */
export function sampleCodeNumber(code: string): number | null {
  const match = toLatinDigits(code).match(/(\d+)\s*$/);
  if (!match) return null;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) ? parsed : null;
}

const CODE_SEQUENCE_KEY = 'gg_lims_code_seq_v1';

const safeStorage = (): Storage | null => {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
};

/**
 * آخرین شمارهٔ کد صادرشده در همین مرورگر.
 * شماره‌گذاری اصلی روی D1 است (/lims/next-code)؛ این مقدار فقط پشتیبان حالت آفلاین است.
 */
export function issuedSampleSequence(): number {
  const raw = safeStorage()?.getItem(CODE_SEQUENCE_KEY) ?? '';
  const parsed = Number(toLatinDigits(raw));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export function rememberSampleSequence(value: number): void {
  try {
    safeStorage()?.setItem(CODE_SEQUENCE_KEY, String(Math.max(0, Math.round(Number(value) || 0))));
  } catch {
    /* حافظهٔ مرورگر در دسترس نیست؛ شماره از فهرست موجود محاسبه می‌شود */
  }
}

/**
 * کد نمونهٔ بعدی = بزرگ‌ترین شمارهٔ موجود (و آخرین شمارهٔ صادرشده) + ۱.
 * حذف یک نمونه باعث تکرار کد یا استفادهٔ دوباره از کد حذف‌شده نمی‌شود.
 */
export function nextSampleCode(
  samples: { code?: string }[],
  options: { lastIssued?: number; prefix?: string } = {},
): string {
  const prefix = options.prefix ?? 'LAB-';
  const used = new Set<string>();
  let max = 0;
  for (const sample of samples || []) {
    const raw = String(sample?.code ?? '').trim();
    if (!raw) continue;
    used.add(toLatinDigits(raw));
    const parsed = sampleCodeNumber(raw);
    if (parsed !== null && parsed > max) max = parsed;
  }
  const lastIssued = Math.max(0, Math.round(Number(options.lastIssued) || 0));
  let next = Math.max(max, lastIssued) + 1;
  let code = `${prefix}${String(next).padStart(3, '0')}`;
  while (used.has(code)) {
    next += 1;
    code = `${prefix}${String(next).padStart(3, '0')}`;
  }
  return code;
}

export const resultLabels: Record<SampleResult, string> = {
  pending: 'در انتظار آزمون',
  pass: 'قبول',
  fail: 'رد',
};

/** تاریخ انقضای نگهداری نمونهٔ شاهد به‌صورت ISO (بر پایهٔ امروز + تعداد روز) */
export function retentionExpiry(days: number, from: number = Date.now()): string {
  const safeDays = Number.isFinite(days) && days > 0 ? Math.round(days) : 0;
  return new Date(from + safeDays * 86400000).toISOString().slice(0, 10);
}

/** روزهای باقی‌مانده تا انقضای نمونهٔ شاهد (منفی یعنی گذشته) — بر پایهٔ مرز روز */
export function retentionDaysLeft(iso: string, now: number = Date.now()): number {
  const target = new Date(`${iso}T00:00:00Z`).getTime();
  if (!Number.isFinite(target)) return 0;
  const today = new Date(now).toISOString().slice(0, 10);
  const start = new Date(`${today}T00:00:00Z`).getTime();
  return Math.round((target - start) / 86400000);
}

export function retentionState(sample: QualitySample, now: number = Date.now()): 'none' | 'discarded' | 'stored' | 'expired' {
  if (!sample.retainUntil) return 'none';
  if (sample.retainStatus === 'discarded') return 'discarded';
  return retentionDaysLeft(sample.retainUntil, now) < 0 ? 'expired' : 'stored';
}

export const sampleSeed: QualitySample[] = [
  {
    id: 'lims-1',
    code: 'LAB-001',
    productType: 'شیر خام',
    product: 'شیر خام تانکر دامداری مهر',
    batch: 'B-۱۴۰۴-۰۹۱۲',
    factory: 'لبنی بامزه',
    date: '۱۴۰۴/۰۹/۱۲',
    shift: 'صبح',
    sampler: 'زهرا کاظمی',
    fat: 3.6,
    protein: 3.2,
    micro: 42000,
    testedAt: '۱۴۰۴/۰۹/۱۲',
    tester: 'زهرا کاظمی',
    result: 'pass',
    retainLocation: 'یخچال نمونهٔ شاهد — آزمایشگاه مرکزی',
    retainDays: 30,
    retainUntil: retentionExpiry(21),
    retainStatus: 'stored',
    note: 'نمونهٔ شاهد برای پیگیری شکایت احتمالی نگه داشته می‌شود.',
  },
  {
    id: 'lims-2',
    code: 'LAB-002',
    productType: 'خوراک دام',
    product: 'خوراک دام طلایی — پلت آغازگر',
    batch: 'B-۱۴۰۴-۰۹۱۰',
    factory: 'خوراک دام طلایی',
    date: '۱۴۰۴/۰۹/۱۰',
    shift: 'عصر',
    sampler: 'حسین کریمی',
    fat: 3.1,
    protein: 16.4,
    moisture: 11.2,
    micro: 38000,
    testedAt: '۱۴۰۴/۰۹/۱۰',
    tester: 'مریم احمدی',
    result: 'fail',
    retainLocation: 'قفسهٔ نمونهٔ شاهد — انبار آزمایشگاه',
    retainDays: 60,
    retainUntil: retentionExpiry(40),
    retainStatus: 'stored',
    note: 'پروتئین کمتر از حد مصوب ۱۸٪؛ نیازمند بررسی فرمولاسیون.',
  },
  {
    id: 'lims-3',
    code: 'LAB-003',
    productType: 'محصول لبنی',
    product: 'ماست بامزه — بستهٔ ۹۰۰ گرمی',
    batch: 'B-۱۴۰۴-۰۹۱۳',
    factory: 'لبنی بامزه',
    date: '۱۴۰۴/۰۹/۱۳',
    shift: 'شب',
    sampler: 'رضا نوری',
    result: 'pending',
    retainLocation: 'یخچال نمونهٔ شاهد — آزمایشگاه مرکزی',
    retainDays: 21,
    retainUntil: retentionExpiry(21),
    retainStatus: 'stored',
  },
];
