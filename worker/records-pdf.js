/**
 * خروجی PDF رسمی (سربرگ سازمانی) از رکوردهای هر ماژول — بدون دیالوگ چاپ مرورگر.
 *
 * - pdf-lib + fontkit + فونت وزیرمتن جاسازی‌شده
 * - شکل‌دهی و راست‌به‌چپ‌سازی متن فارسی با arabic-persian-reshaper و bidi-js
 * - صفحهٔ افقی A4 با جدول، سربرگ، شمارهٔ صفحه و پانوشت
 */

import { PDFDocument, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import ArabicShaper from 'arabic-persian-reshaper';
import bidiFactory from 'bidi-js';
import fontBase64 from './fonts/vazirmatn-base64.js';

const { PersianShaper } = ArabicShaper;
const bidi = bidiFactory();

const PAGE_W = 842;
const PAGE_H = 595;
const MARGIN = 36;

const GREEN = rgb(0.08, 0.33, 0.18);
const GOLD = rgb(0.72, 0.55, 0.15);
const INK = rgb(0.12, 0.13, 0.12);
const MUTED = rgb(0.45, 0.46, 0.44);

export function shapePersian(text) {
  const reshaped = PersianShaper.convertArabic(String(text ?? ''));
  const levels = bidi.getEmbeddingLevels(reshaped, 'rtl');
  return bidi.getReorderedString(reshaped, levels);
}

function decodeBase64(base64) {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function truncate(font, text, size, maxWidth) {
  let value = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (font.widthOfTextAtSize(shapePersian(value), size) <= maxWidth) return value;
  while (value.length > 1 && font.widthOfTextAtSize(shapePersian(`${value}…`), size) > maxWidth) {
    value = value.slice(0, -1);
  }
  return `${value}…`;
}

/**
 * @param {{ title: string, subtitle?: string, columns: {key: string, label: string}[], rows: Record<string, unknown>[], meta?: string[] }} input
 */
export async function buildRecordsPdf(input) {
  const title = String(input?.title || 'گزارش رسمی').slice(0, 120);
  const subtitle = String(input?.subtitle || '').slice(0, 200);
  const columns = (Array.isArray(input?.columns) ? input.columns : [])
    .filter((column) => column && typeof column === 'object')
    .slice(0, 12)
    .map((column) => ({ key: String(column.key ?? ''), label: String(column.label ?? '').slice(0, 40) }));
  const rows = (Array.isArray(input?.rows) ? input.rows : []).slice(0, 3000);
  const meta = (Array.isArray(input?.meta) ? input.meta : []).slice(0, 4).map((line) => String(line).slice(0, 160));

  if (!columns.length) throw new Error('ستون‌های گزارش نامعتبر است.');

  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);
  const font = await pdfDoc.embedFont(decodeBase64(fontBase64), { subset: true });

  const tableW = PAGE_W - MARGIN * 2;
  const colW = tableW / columns.length;
  const padding = 5;
  const headerH = 26;
  const rowH = 22;
  const footerY = 24;

  let page;
  let y = 0;
  let pageIndex = 0;

  const drawText = (target, text, x, yPos, size, color, maxWidth) => {
    const value = maxWidth ? truncate(font, text, size, maxWidth) : String(text ?? '');
    const shaped = shapePersian(value);
    const width = font.widthOfTextAtSize(shaped, size);
    target.drawText(shaped, { x: x + maxWidth - width, y: yPos, size, font, color });
  };

  const newPage = () => {
    pageIndex += 1;
    page = pdfDoc.addPage([PAGE_W, PAGE_H]);
    let headerY = PAGE_H - MARGIN;

    // سربرگ
    page.drawRectangle({ x: MARGIN, y: headerY - 46, width: tableW, height: 46, color: GREEN });
    page.drawRectangle({ x: MARGIN, y: headerY - 50, width: tableW, height: 4, color: GOLD });
    drawText(page, 'GOLDEN GROUP', MARGIN + 12, headerY - 22, 12, GOLD, tableW / 2);
    drawText(page, 'سامانه جامع اتوماسیون اداری', MARGIN + 12, headerY - 38, 8, rgb(0.9, 0.93, 0.9), tableW / 2);
    drawText(page, title, tableW / 2 + 12, headerY - 26, 14, rgb(1, 1, 1), tableW / 2 - 24);

    headerY -= 62;
    if (subtitle) {
      drawText(page, subtitle, MARGIN, headerY - 8, 9, MUTED, tableW);
      headerY -= 16;
    }
    for (const line of meta) {
      drawText(page, line, MARGIN, headerY - 8, 8, MUTED, tableW);
      headerY -= 12;
    }

    // سرستون‌ها (از راست به چپ)
    const headerTop = headerY - 8;
    page.drawRectangle({ x: MARGIN, y: headerTop - headerH, width: tableW, height: headerH, color: rgb(0.94, 0.95, 0.93) });
    page.drawLine({ start: { x: MARGIN, y: headerTop - headerH }, end: { x: MARGIN + tableW, y: headerTop - headerH }, thickness: 0.8, color: GOLD });
    columns.forEach((column, index) => {
      const x = MARGIN + tableW - (index + 1) * colW;
      drawText(page, column.label, x + padding, headerTop - 17, 9, GREEN, colW - padding * 2);
      if (index > 0) {
        page.drawLine({ start: { x: x + colW, y: headerTop }, end: { x: x + colW, y: headerTop - headerH }, thickness: 0.4, color: rgb(0.85, 0.86, 0.84) });
      }
    });

    y = headerTop - headerH;
    // پانوشت هر صفحه
    page.drawLine({ start: { x: MARGIN, y: footerY }, end: { x: MARGIN + tableW, y: footerY }, thickness: 0.5, color: rgb(0.85, 0.86, 0.84) });
    drawText(page, `صفحهٔ ${pageIndex} — تاریخ تهیه: ${new Date().toLocaleDateString('fa-IR')}`, MARGIN, footerY - 10, 7, MUTED, tableW / 2);
    drawText(page, 'خروجی رسمی سامانه — مهر و امضا فقط روی نسخهٔ چاپی معتبر است', tableW / 2 + MARGIN, footerY - 10, 7, MUTED, tableW / 2);
  };

  newPage();

  if (!rows.length) {
    y -= 18;
    drawText(page, 'رکوردی برای نمایش در این گزارش وجود ندارد.', MARGIN, y, 10, MUTED, tableW);
  }

  rows.forEach((row, rowIndex) => {
    if (y - rowH < footerY + 14) newPage();
    if (rowIndex % 2 === 1) {
      page.drawRectangle({ x: MARGIN, y: y - rowH, width: tableW, height: rowH, color: rgb(0.975, 0.98, 0.97) });
    }
    page.drawLine({ start: { x: MARGIN, y: y - rowH }, end: { x: MARGIN + tableW, y: y - rowH }, thickness: 0.3, color: rgb(0.9, 0.91, 0.89) });
    columns.forEach((column, index) => {
      const x = MARGIN + tableW - (index + 1) * colW;
      const value = row?.[column.key];
      const text = value === null || value === undefined || value === '' ? '—' : String(value);
      drawText(page, text, x + padding, y - 15, 8, INK, colW - padding * 2);
    });
    y -= rowH;
  });

  y -= 16;
  if (y > footerY + 60) {
    drawText(page, `تعداد رکوردها: ${rows.length}`, MARGIN, y, 8, MUTED, tableW);
  }

  return pdfDoc.save();
}
