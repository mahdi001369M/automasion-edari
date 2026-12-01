// شماره‌گذاری یکپارچهٔ نمونه‌های آزمایشگاه روی D1.
// شمارنده در جدول serials نگهداری می‌شود و تخصیص هر کد در یک دستور اتمیک انجام می‌شود،
// بنابراین دو مرورگر/کاربر هم‌زمان کد یکسان نمی‌گیرند و کد نمونهٔ حذف‌شده هم دوباره صادر نمی‌شود.

export const LIMS_SAMPLES_COLLECTION = 'gg_lims_samples_v1';
export const LIMS_CODE_SERIAL = 'lims:samples:LAB';
export const LIMS_CODE_PREFIX = 'LAB-';

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

/** ارقام فارسی و لاتین یکسان خوانده می‌شوند */
export const toLatinDigits = (value) => String(value ?? '').replace(/[۰-۹]/g, (digit) => String(PERSIAN_DIGITS.indexOf(digit)));

/** شمارهٔ پایانی کد نمونه؛ کد نامعتبر → null */
export function parseCodeNumber(code) {
  const match = toLatinDigits(code).match(/(\d+)\s*$/);
  if (!match) return null;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) ? parsed : null;
}

export function formatCode(value, prefix = LIMS_CODE_PREFIX) {
  return `${prefix}${String(Math.max(1, Math.round(Number(value) || 1))).padStart(3, '0')}`;
}

/** بزرگ‌ترین شمارهٔ کد در میان رکوردها (حذف‌شده‌ها هم شمرده می‌شوند تا کدشان آزاد نشود) */
export function maxCodeNumber(records) {
  let max = 0;
  for (const record of records || []) {
    const parsed = parseCodeNumber(record?.code);
    if (parsed !== null && parsed > max) max = parsed;
  }
  return max;
}

const parseData = (value) => {
  if (!value) return {};
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value) || {};
  } catch {
    return {};
  }
};

export const RECORDS_FOR_SEED_SQL = 'SELECT data FROM records WHERE org_id = ? AND collection = ?';

/**
 * مقدار تزریق‌شده = seed + 1 (برای درج اولیه) و در تعارض = بزرگ‌ترِ «مقدار فعلی + ۱» و seed + 1.
 * هر دو شاخه رشتهٔ یکنواخت بدون تکرار می‌دهند.
 */
export const ALLOCATE_CODE_SQL = `INSERT INTO serials (org_id, name, value) VALUES (?, ?, ?)
       ON CONFLICT(org_id, name) DO UPDATE SET value = MAX(serials.value + 1, excluded.value)
       RETURNING value`;

export const normalizeSampleCode = (code) => String(code ?? '').trim();

/** نقشهٔ کد → شناسهٔ رکوردهای دارندهٔ آن کد (رکوردهای حذف‌شده هم شامل می‌شوند) */
export function sampleCodeHolders(rows) {
  const holders = new Map();
  for (const row of rows || []) {
    const code = normalizeSampleCode(row?.data?.code ?? row?.code);
    if (!code) continue;
    if (!holders.has(code)) holders.set(code, new Set());
    holders.get(code).add(String(row?.id ?? ''));
  }
  return holders;
}

/** کد خالی یا کدی که رکورد دیگری (نه همین رکورد) آن را دارد، تعارض است */
export function codeConflict(holders, code, id) {
  const key = normalizeSampleCode(code);
  if (!key) return true;
  const ids = holders.get(key);
  if (!ids || ids.size === 0) return false;
  for (const holder of ids) {
    if (holder !== String(id ?? '')) return true;
  }
  return false;
}

/**
 * یکتایی کد نمونه‌ها پیش از ذخیره: هر رکوردی که کدش خالی است یا کد رکورد دیگری را دارد،
 * شمارهٔ تازه از D1 می‌گیرد. این کار کد تکراریِ نمونه‌های آفلاین را هنگام همگام‌سازی اصلاح می‌کند.
 */
export async function enforceUniqueSampleCodes(items, holders, allocate) {
  const list = items || [];
  for (const item of list) {
    const id = String(item?.id ?? '');
    const current = normalizeSampleCode(item?.code);
    if (!codeConflict(holders, current, id)) {
      if (!holders.has(current)) holders.set(current, new Set());
      holders.get(current).add(id);
      continue;
    }
    const allocated = await allocate();
    const next = normalizeSampleCode(allocated?.code);
    if (!next) throw new Error('تخصیص کد تازهٔ نمونه انجام نشد.');
    item.code = next;
    if (!holders.has(next)) holders.set(next, new Set());
    holders.get(next).add(id);
  }
  return list;
}

/**
 * یک کد نمونهٔ تازه تخصیص می‌دهد.
 * اگر شمارنده هنوز ساخته نشده باشد، از بزرگ‌ترین کد موجود (حتی حذف‌شده‌ها) شروع می‌شود.
 */
export async function allocateSampleCode(db, {
  orgId, collection = LIMS_SAMPLES_COLLECTION, serialName = LIMS_CODE_SERIAL, prefix = LIMS_CODE_PREFIX,
} = {}) {
  const { results } = await db.prepare(RECORDS_FOR_SEED_SQL).bind(orgId, collection).all();
  const seed = maxCodeNumber((results || []).map((row) => parseData(row?.data)));
  const row = await db.prepare(ALLOCATE_CODE_SQL).bind(orgId, serialName, seed + 1).first();
  const value = Number(row?.value);
  if (!Number.isFinite(value) || value <= 0) throw new Error('شمارندهٔ کد نمونه در دسترس نیست.');
  return { code: formatCode(value, prefix), value };
}
