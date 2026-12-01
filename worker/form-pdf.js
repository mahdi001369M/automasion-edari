/**
 * تولید PDF رسمی «کاربرگ فرم» از تعریف فرم در مجموعه gg_forms_v1.
 *
 * نکات فنی:
 * - pdf-lib برای ساخت سند و @pdf-lib/fontkit برای جاسازی فونت وزیرمتن (base64 در باندل).
 * - متن فارسی با arabic-persian-reshaper شکل‌دهی و با bidi-js راست‌به‌چپ مرتب می‌شود.
 * - طراحی: سربرگ سبز برند + نوار طلایی، کارت‌های شناسنامهٔ فرم، جدول فیلدها با ارتفاع
 *   خودکار و شکستن خط، بخش تأییدها و پانوشت شمارهٔ صفحه.
 */

import { PDFDocument, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import fontBase64 from './fonts/vazirmatn-base64.js';
import { drawVisualText, shapePersian, visualWidth } from './pdf-text.js';
import {
  faNumber, fieldDetailText, fieldLimitText, fieldTypeLabel, formStatusLabel,
} from './form-labels.js';

export { shapePersian };

const PAGE_W = 595;
const PAGE_H = 842;
const MARGIN = 42;
const HEADER_H = 92;
const FOOTER_TOP = 74;

const GREEN = rgb(0.086, 0.231, 0.149);
const GOLD = rgb(0.831, 0.608, 0.243);
const CREAM = rgb(0.976, 0.965, 0.937);
const ZEBRA = rgb(0.964, 0.976, 0.961);
const INK = rgb(0.129, 0.161, 0.141);
const MUTED = rgb(0.443, 0.486, 0.451);
const LINE = rgb(0.867, 0.898, 0.863);
const WHITE = rgb(1, 1, 1);
const HEADER_TEXT = rgb(0.925, 0.945, 0.925);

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

  const fields = (Array.isArray(form.fields) ? form.fields : []).filter((field) => field && typeof field === 'object');
  const title = String(form.name ?? 'فرم بدون عنوان').slice(0, 120);
  const description = String(form.description ?? '').slice(0, 400);
  const version = String(form.formVersion ?? form.version ?? '1');
  const status = formStatusLabel(form.status ?? 'draft');
  const createdAt = String(form.createdAt ?? '').slice(0, 40);
  const formId = String(form.id ?? '');

  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);
  const font = await pdfDoc.embedFont(decodeBase64(fontBase64), { subset: true });

  const contentW = PAGE_W - MARGIN * 2;
  const rightEdge = PAGE_W - MARGIN;

  const measure = (text, size) => visualWidth(font, text, size);

  const put = (page, text, x, y, size, color, bold) => drawVisualText(page, text, x, y, {
    size, font, color, bold,
  });

  const rightText = (page, text, xRight, y, size, color = INK, bold = false) => {
    put(page, text, xRight - measure(text, size), y, size, color, bold);
  };

  const leftText = (page, text, xLeft, y, size, color = INK, bold = false) => put(page, text, xLeft, y, size, color, bold);

  const centerText = (page, text, centerX, y, size, color = INK, bold = false) => {
    put(page, text, centerX - measure(text, size) / 2, y, size, color, bold);
  };

  /** شکستن متن به خطوط متناسب با پهنای ستون (بر پایهٔ شکل فارسی). */
  const wrap = (text, size, maxWidth) => {
    const words = String(text ?? '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
    if (!words.length) return [''];
    const lines = [];
    let line = '';
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (!line || measure(candidate, size) <= maxWidth) {
        line = candidate;
      } else {
        lines.push(line);
        line = word;
      }
    }
    if (line) lines.push(line);
    return lines;
  };

  const columns = [
    { key: 'index', label: 'ردیف', width: 32 },
    { key: 'label', label: 'برچسب فیلد', width: 136 },
    { key: 'type', label: 'نوع', width: 76 },
    { key: 'required', label: 'اجباری', width: 42 },
    { key: 'limit', label: 'محدودیت', width: 78 },
    { key: 'detail', label: 'توضیح و گزینه‌ها', width: 0 },
  ];
  const fixedW = columns.reduce((sum, column) => sum + column.width, 0);
  columns[columns.length - 1].width = contentW - fixedW;

  const columnBoxes = () => {
    const boxes = [];
    let cursor = rightEdge;
    for (const column of columns) {
      boxes.push({ ...column, xLeft: cursor - column.width, xRight: cursor });
      cursor -= column.width;
    }
    return boxes;
  };

  const drawPageFrame = (page) => {
    page.drawRectangle({ x: 0, y: PAGE_H - HEADER_H, width: PAGE_W, height: HEADER_H, color: GREEN });
    page.drawRectangle({ x: 0, y: PAGE_H - HEADER_H - 3, width: PAGE_W, height: 3, color: GOLD });
    rightText(page, 'GOLDEN GROUP', rightEdge, PAGE_H - 32, 13, GOLD, true);
    rightText(page, 'سامانه جامع اتوماسیون اداری', rightEdge, PAGE_H - 47, 8, HEADER_TEXT);
    leftText(page, 'کاربرگ رسمی فرم', MARGIN, PAGE_H - 32, 9, WHITE, true);
    leftText(page, formId ? `شناسهٔ فرم: ${formId}` : 'نسخهٔ رسمی', MARGIN, PAGE_H - 47, 7.5, rgb(0.8, 0.86, 0.81));
    page.drawRectangle({ x: rightEdge - 120, y: PAGE_H - HEADER_H + 16, width: 120, height: 1.5, color: GOLD });
  };

  let page = pdfDoc.addPage([PAGE_W, PAGE_H]);
  let y = 0;

  /** سربرگ جدول فیلدها؛ خروجی: بالای ردیف اول */
  const drawTableHead = (target, topY) => {
    const boxes = columnBoxes();
    target.drawRectangle({ x: MARGIN, y: topY - 26, width: contentW, height: 26, color: GREEN });
    target.drawRectangle({ x: MARGIN, y: topY - 28.4, width: contentW, height: 1.4, color: GOLD });
    for (const box of boxes) {
      rightText(target, box.label, box.xRight - 6, topY - 17, 8.5, WHITE, true);
      if (box.xLeft > MARGIN) {
        target.drawLine({
          start: { x: box.xLeft, y: topY },
          end: { x: box.xLeft, y: topY - 26 },
          thickness: 0.4,
          color: rgb(0.24, 0.36, 0.28),
        });
      }
    }
    return topY - 28;
  };

  const newPage = () => {
    page = pdfDoc.addPage([PAGE_W, PAGE_H]);
    drawPageFrame(page);
    y = drawTableHead(page, PAGE_H - HEADER_H - 24);
  };

  drawPageFrame(page);
  y = PAGE_H - HEADER_H - 34;

  // --- تیتر و شرح فرم ---
  rightText(page, title, rightEdge, y - 14, 16, GREEN, true);
  y -= 34;
  if (description) {
    for (const line of wrap(description, 9, contentW)) {
      rightText(page, line, rightEdge, y, 9, MUTED);
      y -= 13;
    }
    y -= 4;
  }

  // --- کارت‌های شناسنامه ---
  const metaCards = [
    { label: 'نوع فرم', value: String(form.type ?? '—') || '—' },
    { label: 'نسخه', value: faNumber(version) },
    { label: 'وضعیت', value: status },
    { label: 'تاریخ ایجاد', value: createdAt ? faNumber(createdAt.slice(0, 10)) : '—' },
  ];
  const cardGap = 8;
  const cardW = (contentW - cardGap * (metaCards.length - 1)) / metaCards.length;
  const cardH = 40;
  metaCards.forEach((card, index) => {
    const xLeft = MARGIN + index * (cardW + cardGap);
    page.drawRectangle({
      x: xLeft,
      y: y - cardH,
      width: cardW,
      height: cardH,
      color: CREAM,
      borderColor: LINE,
      borderWidth: 0.7,
    });
    page.drawRectangle({ x: xLeft + cardW - 2.4, y: y - cardH, width: 2.4, height: cardH, color: GOLD });
    rightText(page, card.label, xLeft + cardW - 10, y - 14, 7, MUTED);
    rightText(page, card.value, xLeft + cardW - 10, y - 30, 9.5, INK, true);
  });
  y -= cardH + 26;

  // --- بخش فیلدها ---
  rightText(page, 'مشخصات فیلدها', rightEdge, y, 11.5, GREEN, true);
  rightText(page, `${faNumber(fields.length)} فیلد`, rightEdge - 96, y, 8, MUTED);
  page.drawLine({ start: { x: MARGIN, y: y - 9 }, end: { x: rightEdge, y: y - 9 }, thickness: 0.9, color: GOLD });
  y -= 26;

  const boxes = columnBoxes();
  y = drawTableHead(page, y);

  if (!fields.length) {
    page.drawRectangle({ x: MARGIN, y: y - 34, width: contentW, height: 34, color: ZEBRA, borderColor: LINE, borderWidth: 0.6 });
    rightText(page, 'این فرم هنوز فیلدی ندارد.', rightEdge - 10, y - 21, 9, MUTED);
    y -= 34;
  }

  fields.forEach((field, index) => {
    const values = {
      index: faNumber(index + 1),
      label: String(field.label ?? '—') || '—',
      type: fieldTypeLabel(field.type),
      required: field.required ? 'بله' : 'خیر',
      limit: fieldLimitText(field) || '—',
      detail: fieldDetailText(field) || '—',
    };
    const cellLines = boxes.map((box) => wrap(values[box.key], 8, box.width - 12));
    const lineCount = Math.max(...cellLines.map((lines) => lines.length), 1);
    const rowH = lineCount * 11 + 12;

    if (y - rowH < FOOTER_TOP) newPage();

    const rowTop = y;
    if (index % 2 === 1) {
      page.drawRectangle({ x: MARGIN, y: rowTop - rowH, width: contentW, height: rowH, color: ZEBRA });
    }
    page.drawLine({ start: { x: MARGIN, y: rowTop - rowH }, end: { x: rightEdge, y: rowTop - rowH }, thickness: 0.5, color: LINE });

    boxes.forEach((box, boxIndex) => {
      if (box.xLeft > MARGIN) {
        page.drawLine({
          start: { x: box.xLeft, y: rowTop },
          end: { x: box.xLeft, y: rowTop - rowH },
          thickness: 0.4,
          color: LINE,
        });
      }
      const lines = cellLines[boxIndex];
      lines.forEach((line, lineIndex) => {
        rightText(page, line, box.xRight - 6, rowTop - 15 - lineIndex * 11, 8, box.key === 'label' ? INK : MUTED);
      });
    });

    y = rowTop - rowH;
  });

  // --- تأییدها ---
  if (y - 96 < FOOTER_TOP) newPage();
  y -= 30;
  rightText(page, 'تأییدها و امضا', rightEdge, y, 11.5, GREEN, true);
  page.drawLine({ start: { x: MARGIN, y: y - 9 }, end: { x: rightEdge, y: y - 9 }, thickness: 0.9, color: GOLD });
  y -= 24;

  const signGap = 10;
  const signW = (contentW - signGap * 2) / 3;
  ['تهیه‌کننده', 'تأییدکننده', 'مهر و امضا'].forEach((label, index) => {
    const xLeft = MARGIN + index * (signW + signGap);
    page.drawRectangle({
      x: xLeft,
      y: y - 64,
      width: signW,
      height: 64,
      borderColor: LINE,
      borderWidth: 0.8,
      borderDashArray: [3, 3],
      color: rgb(0.996, 0.996, 1),
    });
    rightText(page, label, xLeft + signW - 8, y - 14, 8, MUTED);
    page.drawLine({
      start: { x: xLeft + 12, y: y - 50 },
      end: { x: xLeft + signW - 12, y: y - 50 },
      thickness: 0.4,
      color: LINE,
    });
  });

  // --- پانوشت همهٔ صفحه‌ها ---
  const pages = pdfDoc.getPages();
  pages.forEach((target, index) => {
    target.drawLine({ start: { x: MARGIN, y: 42 }, end: { x: rightEdge, y: 42 }, thickness: 0.5, color: LINE });
    rightText(target, 'GOLDEN GROUP — سند رسمی', rightEdge, 30, 7, MUTED);
    centerText(target, `صفحهٔ ${faNumber(index + 1)} از ${faNumber(pages.length)}`, PAGE_W / 2, 30, 7, MUTED);
    leftText(target, 'این سند از سامانه اتوماسیون اداری صادر شده است', MARGIN, 30, 7, MUTED);
  });

  return pdfDoc.save();
}
