/**
 * تولید فایل واقعی XLSX از تعریف فرم در مجموعه gg_forms_v1.
 *
 * به‌جای کتابخانهٔ سنگین SheetJS (xlsx)، فایل XLSX (که یک ZIP از XMLهای
 * OOXML است) مستقیماً با `fflate` ساخته می‌شود. این کار اندازهٔ باندل
 * Worker را حدود ۰.۹ مگابایت کاهش می‌دهد.
 */

import { zipSync, strToU8, unzipSync } from 'fflate';

/** کاراکترهای نامعتبر XML 1.0 را حذف و کاراکترهای خاص را escape می‌کند. */
function escXml(s) {
  const cleaned = String(s ?? '').replace(/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD]/g, '');
  return cleaned
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** ساخت یک سلول (inline string یا عدد). */
function cell(value, header = false) {
  const styleAttr = header ? ' s="1"' : '';
  if (typeof value === 'number' && Number.isFinite(value)) {
    return `<c${styleAttr}><v>${value}</v></c>`;
  }
  return `<c${styleAttr} t="inlineStr"><is><t xml:space="preserve">${escXml(value)}</t></is></c>`;
}

/** ساخت یک ردیف. */
function row(values, header = false) {
  const cells = values.map((v) => cell(v, header)).join('');
  return `<row>${cells}</row>`;
}

/** ساخت XML یک sheet از آرایهٔ ردیف‌ها (ردیف اول header). */
function buildSheetXml(headers, dataRows) {
  const rows = [];
  rows.push(row(headers, true));
  dataRows.forEach((r) => rows.push(row(r)));
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>
    ${rows.join('\n    ')}
  </sheetData>
</worksheet>`;
}

const CONTENT_TYPES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;

const ROOT_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

const WB_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

const WORKBOOK = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"
          xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="Fields" sheetId="1" r:id="rId1"/>
    <sheet name="Meta" sheetId="2" r:id="rId2"/>
  </sheets>
</workbook>`;

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><name val="Calibri"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF2E8C9"/></patternFill></fill>
  </fills>
  <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="2">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
  </cellXfs>
</styleSheet>`;

/** ساخت workbook از تعریف فرم و برگرداندن آن به‌صورت Uint8Array. */
export function buildFormWorkbook(form) {
  if (!form || typeof form !== 'object') throw new Error('داده‌های فرم نامعتبر است.');

  const fields = Array.isArray(form.fields) ? form.fields : [];

  const fieldHeaders = ['ردیف', 'برچسب', 'نوع', 'پهنای ستون', 'اجباری', 'گزینه‌ها', 'حداقل', 'حداکثر', 'فرمول', 'پیشنهاد', 'راهنما'];
  const fieldRows = fields.map((f, idx) => [
    idx + 1,
    String(f.label ?? ''),
    String(f.type ?? ''),
    String(f.width ?? ''),
    f.required ? 'بله' : 'خیر',
    Array.isArray(f.options) ? f.options.join(' | ') : '',
    f.validation?.min ?? '',
    f.validation?.max ?? '',
    f.formula ?? '',
    f.placeholder ?? '',
    f.helpText ?? '',
  ]);

  const metaHeaders = ['کلید', 'مقدار'];
  const metaRows = [
    ['نام فرم', String(form.name ?? '')],
    ['نوع', String(form.type ?? '')],
    ['وضعیت', String(form.status ?? '')],
    ['نسخه', String(form.formVersion ?? form.version ?? '')],
    ['ساخته شده در', String(form.createdAt ?? '')],
  ];

  const files = {
    '[Content_Types].xml': strToU8(CONTENT_TYPES),
    '_rels/.rels': strToU8(ROOT_RELS),
    'xl/_rels/workbook.xml.rels': strToU8(WB_RELS),
    'xl/workbook.xml': strToU8(WORKBOOK),
    'xl/styles.xml': strToU8(STYLES),
    'xl/worksheets/sheet1.xml': strToU8(buildSheetXml(fieldHeaders, fieldRows)),
    'xl/worksheets/sheet2.xml': strToU8(buildSheetXml(metaHeaders, metaRows)),
  };

  return zipSync(files, { level: 6 });
}

/**
 * بررسی سبک اینکه بافر یک فایل واقعی XLSX است:
 * امضای ZIP (PK) و وجود xl/workbook.xml.
 */
export function isValidXlsx(buf) {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  if (bytes.length < 4) return false;
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) return false; // 'PK'
  try {
    const files = unzipSync(bytes);
    return !!files['xl/workbook.xml'];
  } catch {
    return false;
  }
}
