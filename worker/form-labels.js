// برچسب‌های فارسی انواع فیلد/پهنا/وضعیت فرم — مشترک بین PDF، Word، Excel و رابط کاربری
export const FIELD_TYPE_LABELS = {
  text: 'متن کوتاه',
  textarea: 'متن بلند',
  number: 'عدد',
  amount: 'مبلغ',
  date: 'تاریخ',
  time: 'ساعت',
  select: 'انتخاب از فهرست',
  multiselect: 'انتخاب چندگانه',
  radio: 'گزینهٔ تکی',
  checkbox: 'تیک',
  file: 'پیوست فایل',
  formula: 'فرمول محاسباتی',
  signature: 'امضا',
  email: 'رایانامه',
  phone: 'تلفن',
  rating: 'امتیاز',
};

export const FIELD_WIDTH_LABELS = {
  full: 'تمام عرض',
  half: 'نصف',
  third: 'یک‌سوم',
  quarter: 'یک‌چهارم',
};

export const FORM_STATUS_LABELS = {
  draft: 'پیش‌نویس',
  published: 'منتشرشده',
  archived: 'بایگانی',
};

export const fieldTypeLabel = (type) => FIELD_TYPE_LABELS[String(type ?? '')] || String(type ?? '—') || '—';

export const fieldWidthLabel = (width) => FIELD_WIDTH_LABELS[String(width ?? '')] || 'تمام عرض';

export const formStatusLabel = (status) => FORM_STATUS_LABELS[String(status ?? '').toLowerCase()] || String(status ?? '—');

/** متن محدودیت‌های اعتبارسنجی یک فیلد (برای نمایش در جدول سند) */
export function fieldLimitText(field) {
  const validation = field?.validation ?? {};
  const parts = [];
  const num = (value) => String(value).replace(/[0-9]/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)]);
  if (validation.min !== undefined && validation.min !== null && validation.min !== '') {
    parts.push(validation.max !== undefined && validation.max !== null && validation.max !== ''
      ? `از ${num(validation.min)} تا ${num(validation.max)}`
      : `حداقل ${num(validation.min)}`);
  } else if (validation.max !== undefined && validation.max !== null && validation.max !== '') {
    parts.push(`حداکثر ${num(validation.max)}`);
  }
  if (validation.minLength !== undefined && validation.minLength !== null) parts.push(`حداقل ${num(validation.minLength)} نویسه`);
  if (validation.maxLength !== undefined && validation.maxLength !== null) parts.push(`حداکثر ${num(validation.maxLength)} نویسه`);
  return parts.join(' · ');
}

/** توضیح/گزینه‌های فیلد برای ستون «توضیح و گزینه‌ها» */
export function fieldDetailText(field) {
  const parts = [];
  if (Array.isArray(field?.options) && field.options.length) parts.push(`گزینه‌ها: ${field.options.join('، ')}`);
  if (field?.formula) parts.push(`فرمول: ${String(field.formula)}`);
  if (field?.helpText) parts.push(String(field.helpText));
  if (field?.placeholder) parts.push(`نمونه: ${String(field.placeholder)}`);
  return parts.join(' · ');
}

/** ارقام فارسی برای متن سند */
export const faNumber = (value) => String(value ?? '').replace(/[0-9]/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)]);
