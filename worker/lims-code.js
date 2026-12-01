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
