/**
 * تولید فایل واقعی XLSX از تعریف فرم در مجموعه gg_forms_v1.
 *
 * فایل XLSX (ZIP از XMLهای OOXML) مستقیماً با `fflate` ساخته می‌شود.
 * برای درستی متن فارسی و ظاهر حرفه‌ای:
 * - sheetView با rightToLeft و readingOrder راست‌به‌چپ،
 * - فونت وزیرمتن در styles،
 * - پهنای ستون‌ها، سطر عنوان فریزشده، حاشیه، رنگ سرستون و ردیف‌های یک‌درمیان.
 */

import { zipSync, strToU8, unzipSync } from 'fflate';
import { faNumber, fieldDetailText, fieldLimitText, fieldTypeLabel } from './form-labels.js';

/**
 * کاراکترهای نامعتبر XML 1.0 را حذف و کاراکترهای خاص را escape می‌کند.
 * بر اساس code point کار می‌کند تا ایموجی و کاراکترهای خارج از BMP حذف نشوند.
 */
function stripInvalidXmlChars(value) {
  let out = '';
  for (const char of String(value ?? '')) {
    const code = char.codePointAt(0) ?? 0;
    const valid = code === 0x09 || code === 0x0a || code === 0x0d
      || (code >= 0x20 && code <= 0xd7ff)
      || (code >= 0xe000 && code <= 0xfffd)
      || code >= 0x10000;
    if (valid) out += char;
  }
  return out;
}

function escXml(s) {
  const cleaned = stripInvalidXmlChars(s);
  return cleaned
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const colName = (index) => {
  let name = '';
  let value = index;
  while (value >= 0) {
    name = String.fromCharCode(65 + (value % 26)) + name;
    value = Math.floor(value / 26) - 1;
  }
  return name;
};

/** ساخت یک سلول؛ style شمارهٔ سبک در styles.xml است. */
function cell(value, { ref, style = 0 } = {}) {
  const refAttr = ref ? ` r="${ref}"` : '';
  if (typeof value === 'number' && Number.isFinite(value)) {
    return `<c${refAttr} s="${style}"><v>${value}</v></c>`;
  }
  return `<c${refAttr} s="${style}" t="inlineStr"><is><t xml:space="preserve">${escXml(value)}</t></is></c>`;
}

const STYLE = { header: 1, body: 2, zebra: 3, label: 4, value: 5 };

/** ساخت XML یک sheet: سرستون + ردیف‌ها، ستون‌ها با پهنای مشخص و جهت راست‌به‌چپ. */
function buildSheetXml({ headers, rows, widths }) {
  const total = rows.length + 1;
  const cols = widths
    .map((width, index) => `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`)
    .join('');

  const headerRow = `<row r="1" ht="30" customHeight="1">${headers
    .map((header, index) => cell(header, { ref: `${colName(index)}1`, style: STYLE.header }))
    .join('')}</row>`;

  const bodyRows = rows
    .map((values, rowIndex) => {
      const style = rowIndex % 2 === 1 ? STYLE.zebra : STYLE.body;
      const rowNumber = rowIndex + 2;
      const cells = values
        .map((value, cellIndex) => cell(value, { ref: `${colName(cellIndex)}${rowNumber}`, style }))
        .join('');
      return `<row r="${rowNumber}" ht="24" customHeight="1">${cells}</row>`;
    })
    .join('\n    ');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <dimension ref="A1:${colName(Math.max(0, headers.length - 1))}${total}"/>
  <sheetViews>
    <sheetView rightToLeft="1" tabSelected="1" workbookViewId="0">
      <pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>
    </sheetView>
  </sheetViews>
  <sheetFormatPr defaultRowHeight="20"/>
  <cols>${cols}</cols>
  <sheetData>
    ${headerRow}
    ${bodyRows}
  </sheetData>
  <autoFilter ref="A1:${colName(Math.max(0, headers.length - 1))}${total}"/>
  <pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>
</worksheet>`;
}

/** sheet دوم (شناسنامهٔ فرم) با چیدمان برچسب/مقدار */
function buildMetaSheetXml(rows) {
  const cols = '<col min="1" max="1" width="22" customWidth="1"/><col min="2" max="2" width="46" customWidth="1"/>';
  const headerRow = `<row r="1" ht="28" customHeight="1">${['کلید', 'مقدار']
    .map((header, index) => cell(header, { ref: `${colName(index)}1`, style: STYLE.header }))
    .join('')}</row>`;
  const bodyRows = rows
    .map(([label, value], index) => {
      const rowNumber = index + 2;
      return `<row r="${rowNumber}" ht="24" customHeight="1">`
        + cell(label, { ref: `A${rowNumber}`, style: STYLE.label })
        + cell(value, { ref: `B${rowNumber}`, style: STYLE.value })
        + '</row>';
    })
    .join('\n    ');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews>
    <sheetView rightToLeft="1" workbookViewId="0"/>
  </sheetViews>
  <sheetFormatPr defaultRowHeight="20"/>
  <cols>${cols}</cols>
  <sheetData>
    ${headerRow}
    ${bodyRows}
  </sheetData>
  <pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>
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
  <fonts count="4">
    <font><sz val="11"/><color rgb="FF1B2A20"/><name val="Vazirmatn"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Vazirmatn"/></font>
    <font><b/><sz val="11"/><color rgb="FF163C26"/><name val="Vazirmatn"/></font>
    <font><sz val="10"/><color rgb="FF6B7A6D"/><name val="Vazirmatn"/></font>
  </fonts>
  <fills count="5">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF163C26"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF7F2E4"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF4F8F3"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFD9E2D6"/></left>
      <right style="thin"><color rgb="FFD9E2D6"/></right>
      <top style="thin"><color rgb="FFD9E2D6"/></top>
      <bottom style="thin"><color rgb="FFD9E2D6"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="6">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="center" vertical="center" wrapText="1" readingOrder="2"/>
    </xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1">
      <alignment horizontal="right" vertical="center" wrapText="1" readingOrder="2"/>
    </xf>
    <xf numFmtId="0" fontId="0" fillId="4" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="right" vertical="center" wrapText="1" readingOrder="2"/>
    </xf>
    <xf numFmtId="0" fontId="3" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="right" vertical="center" wrapText="1" readingOrder="2"/>
    </xf>
    <xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">
      <alignment horizontal="right" vertical="center" wrapText="1" readingOrder="2"/>
    </xf>
  </cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

/** ساخت workbook از تعریف فرم و برگرداندن آن به‌صورت Uint8Array. */
export function buildFormWorkbook(form) {
  if (!form || typeof form !== 'object') throw new Error('داده‌های فرم نامعتبر است.');

  const fields = (Array.isArray(form.fields) ? form.fields : []).filter((field) => field && typeof field === 'object');

  const fieldHeaders = ['ردیف', 'برچسب', 'نوع', 'پهنای ستون', 'اجباری', 'گزینه‌ها', 'حداقل', 'حداکثر', 'فرمول', 'پیشنهاد', 'راهنما'];
  const fieldRows = fields.map((field, index) => [
    faNumber(index + 1),
    String(field.label ?? ''),
    fieldTypeLabel(field.type),
    String(field.width ?? ''),
    field.required ? 'بله' : 'خیر',
    Array.isArray(field.options) ? field.options.join(' | ') : '',
    field.validation?.min ?? '',
    field.validation?.max ?? '',
    field.formula ?? '',
    field.placeholder ?? '',
    [field.helpText, fieldLimitText(field), fieldDetailText(field)].filter(Boolean).join(' · ').slice(0, 400),
  ]);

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
    'xl/worksheets/sheet1.xml': strToU8(buildSheetXml({
      headers: fieldHeaders,
      rows: fieldRows,
      widths: [7, 26, 16, 12, 10, 24, 9, 9, 24, 20, 34],
    })),
    'xl/worksheets/sheet2.xml': strToU8(buildMetaSheetXml(metaRows)),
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
