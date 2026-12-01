/**
 * تولید فایل PDF واقعی از تعریف فرم در مجموعه gg_forms_v1.
 *
 * نکات فنی:
 * - از pdf-lib برای ساخت PDF و @pdf-lib/fontkit برای جاسازی فونت استفاده می‌شود.
 * - فونت فارسی Vazirmatn به‌صورت base64 در باندل قرار می‌گیرد (--loader:.ttf=base64).
 * - متن فارسی با arabic-persian-reshaper شکل‌دهی (اتصال حروف) و با bidi-js
 *   برای راست‌به‌چپ مرتب می‌شود تا در PDF درست دیده شود.
 */

import { PDFDocument, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import ArabicShaper from 'arabic-persian-reshaper';
import bidiFactory from 'bidi-js';
import fontBase64 from './fonts/vazirmatn-base64.js';

const { PersianShaper } = ArabicShaper;
const bidi = bidiFactory();

const PAGE_W = 595;
const PAGE_H = 842;
const MARGIN = 40;

/** شکل‌دهی و مرتب‌سازی متن فارسی/عربی برای رسم در PDF. */
export function shapePersian(text) {
  const reshaped = PersianShaper.convertArabic(String(text ?? ''));
  const levels = bidi.getEmbeddingLevels(reshaped, 'rtl');
  return bidi.getReorderedString(reshaped, levels);
}

/** تبدیل base64 به Uint8Array (بدون Buffer، سازگار با Workers). */
function decodeBase64(base64) {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

/** ساخت PDF از تعریف فرم و برگرداندن Uint8Array. */
export async function buildPdfFromForm(form) {
  if (!form || typeof form !== 'object') throw new Error('داده‌های فرم نامعتبر است.');

  const fields = Array.isArray(form.fields) ? form.fields : [];
  const title = String(form.name ?? 'فرم بدون عنوان');
  const version = String(form.formVersion ?? form.version ?? '1');
  const status = String(form.status ?? 'Draft');
  const createdAt = String(form.createdAt ?? '');

  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);
  const font = await pdfDoc.embedFont(decodeBase64(fontBase64), { subset: true });

  let page = pdfDoc.addPage([PAGE_W, PAGE_H]);
  let y = PAGE_H - MARGIN;

  const newPageIfNeeded = () => {
    if (y >= MARGIN + 16) return;
    page = pdfDoc.addPage([PAGE_W, PAGE_H]);
    y = PAGE_H - MARGIN;
  };

  /** رسم یک خط راست‌چین با اندازه، رنگ و فاصله مشخص. */
  const draw = (text, { size = 11, color = rgb(0.12, 0.12, 0.12), gap = 8 } = {}) => {
    newPageIfNeeded();
    const shaped = shapePersian(text);
    const width = font.widthOfTextAtSize(shaped, size);
    page.drawText(shaped, {
      x: PAGE_W - MARGIN - width,
      y,
      size,
      font,
      color,
    });
    y -= size + gap;
  };

  // --- سربرگ ---
  draw(`فرم: ${title}`, { size: 18, color: rgb(0.45, 0.34, 0.06), gap: 10 });
  draw(`نسخه: ${version}    |    وضعیت: ${status}`, { size: 11, color: rgb(0.32, 0.32, 0.32), gap: 6 });
  draw(`تاریخ ایجاد: ${createdAt || '—'}`, { size: 10, color: rgb(0.42, 0.42, 0.42), gap: 16 });

  // --- فیلدها ---
  if (fields.length > 0) {
    draw('لیست فیلدها', { size: 14, color: rgb(0.45, 0.34, 0.06), gap: 8 });
    draw('ردیف  |  برچسب  |  نوع  |  اجباری  |  گزینه‌ها', { size: 10, color: rgb(0.3, 0.3, 0.3), gap: 6 });

    fields.forEach((f, idx) => {
      const options = Array.isArray(f.options) && f.options.length ? `  |  ${f.options.join('، ')}` : '';
      const line = `${idx + 1}  |  ${String(f.label ?? '')}  |  ${String(f.type ?? '')}  |  ${f.required ? 'بله' : 'خیر'}${options}`;
      draw(line, { size: 10, color: rgb(0.16, 0.16, 0.16), gap: 5 });
    });
  } else {
    draw('فرم فیلدی ندارد.');
  }

  // --- پانوشت ---
  newPageIfNeeded();
  y -= 8;
  draw('GOLDEN GROUP — سامانه اتوماسیون اداری', { size: 9, color: rgb(0.5, 0.5, 0.5), gap: 0 });

  const bytes = await pdfDoc.save();
  return bytes;
}
