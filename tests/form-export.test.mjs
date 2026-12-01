import assert from 'node:assert/strict';
import { test } from 'node:test';
import { unzipSync, strFromU8 } from 'fflate';
import { buildFormWorkbook, isValidXlsx } from '../worker/form-xlsx.js';
import { buildDocxFromForm } from '../worker/form-docx.js';
import { buildPdfFromForm } from '../worker/form-pdf.js';

const sampleForm = {
  id: 'f1',
  name: 'درخواست خرید',
  type: 'purchase',
  status: 'published',
  formVersion: 2,
  createdAt: '2026-01-01T00:00:00.000Z',
  fields: [
    { label: 'عنوان درخواست', type: 'text', width: 'full', required: true, placeholder: 'عنوان...', validation: { minLength: 3, maxLength: 100 }, helpText: 'نام کالا یا خدمت' },
    { label: 'مبلغ', type: 'amount', width: 'half', required: true, validation: { min: 1000, max: 9999999 } },
    { label: 'تاریخ نیاز', type: 'date', width: 'half', required: false },
    { label: 'توضیحات', type: 'textarea', width: 'full', required: false, placeholder: 'توضیحات تکمیلی' },
    { label: 'نوع خرید', type: 'select', width: 'third', required: true, options: ['کالا', 'خدمات', 'پیمانکاری'] },
    { label: 'فرمول', type: 'formula', width: 'full', formula: '{amount} * 0.09' },
  ],
};

test('buildFormWorkbook تولید یک فایل XLSX واقعی می‌کند', () => {
  const buf = buildFormWorkbook(sampleForm);
  assert.ok(buf instanceof ArrayBuffer || buf instanceof Uint8Array, 'buf باید ArrayBuffer یا Uint8Array باشد');
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  assert.ok(bytes.length > 100, 'فایل نباید خالی باشد');
  assert.ok(isValidXlsx(bytes), 'باید یک فایل XLSX واقعی (ZIP + xl/workbook.xml) باشد');
});

test('XLSX تولید شده دارای sheetهای Fields و Meta با داده‌های صحیح است', async () => {
  const XLSX = await import('xlsx');
  const buf = buildFormWorkbook(sampleForm);
  const wb = XLSX.default.read(buf, { type: 'array' });
  assert.deepEqual(wb.SheetNames, ['Fields', 'Meta'], 'نام sheetها باید Fields و Meta باشند');

  const fieldsSheet = wb.Sheets['Fields'];
  const fieldRows = XLSX.default.utils.sheet_to_json(fieldsSheet);
  assert.equal(fieldRows.length, 6, 'باید ۶ ردیف فیلد باشد');
  assert.equal(fieldRows[0]['برچسب'], 'عنوان درخواست');
  assert.equal(fieldRows[0]['نوع'], 'text');
  assert.equal(fieldRows[0]['اجباری'], 'بله');
  assert.equal(fieldRows[2]['اجباری'], 'خیر');
  assert.equal(fieldRows[4]['گزینه‌ها'], 'کالا | خدمات | پیمانکاری');

  const metaSheet = wb.Sheets['Meta'];
  const metaRows = XLSX.default.utils.sheet_to_json(metaSheet);
  const byKey = Object.fromEntries(metaRows.map((r) => [r['کلید'], r['مقدار']]));
  assert.equal(byKey['نام فرم'], 'درخواست خرید');
  assert.equal(byKey['نسخه'], '2');
});

test('buildFormWorkbook روی فرم بدون فیلد هم کار می‌کند', () => {
  const buf = buildFormWorkbook({ name: 'Empty', fields: [] });
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  assert.ok(isValidXlsx(bytes), 'حتی فرم خالی هم باید XLSX واقعی بسازد');
});

test('buildDocxFromForm یک فایل DOCX واقعی می‌سازد', async () => {
  const buf = await buildDocxFromForm(sampleForm);
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  assert.ok(bytes.length > 1000, 'فایل DOCX نباید خیلی کوچک باشد');
  // امضای ZIP: 50 4B 03 04
  assert.equal(bytes[0], 0x50);
  assert.equal(bytes[1], 0x4b);
  const files = unzipSync(bytes);
  assert.ok(files['word/document.xml'], 'باید word/document.xml داشته باشد');
  const xml = strFromU8(files['word/document.xml']);
  assert.ok(xml.includes('درخواست خرید'), 'عنوان فرم باید داخل سند باشد');
  assert.ok(xml.includes('عنوان درخواست'), 'برچسب فیلد باید داخل سند باشد');
});

test('buildDocxFromForm روی فرم بدون فیلد هم کار می‌کند', async () => {
  const buf = await buildDocxFromForm({ name: 'Empty', fields: [] });
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  assert.equal(bytes[0], 0x50);
  assert.equal(bytes[1], 0x4b);
});

test('buildPdfFromForm یک فایل PDF واقعی با متن فارسی می‌سازد', async () => {
  const buf = await buildPdfFromForm(sampleForm);
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  assert.ok(bytes.length > 1000, 'فایل PDF نباید خیلی کوچک باشد');
  const head = String.fromCharCode(...bytes.slice(0, 5));
  assert.equal(head, '%PDF-', 'PDF باید با %PDF- شروع شود');

  const { PDFDocument } = await import('pdf-lib');
  const doc = await PDFDocument.load(bytes);
  assert.ok(doc.getPageCount() >= 1, 'PDF باید حداقل یک صفحه داشته باشد');
});

test('buildPdfFromForm روی فرم بدون فیلد هم کار می‌کند', async () => {
  const buf = await buildPdfFromForm({ name: 'Empty', fields: [] });
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  assert.equal(String.fromCharCode(...bytes.slice(0, 5)), '%PDF-');
});
