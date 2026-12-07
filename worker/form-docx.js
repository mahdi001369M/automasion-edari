/**
 * تولید سند DOCX رسمی «کاربرگ فرم» از تعریف فرم در مجموعه gg_forms_v1.
 *
 * فایل DOCX (ZIP از XMLهای OOXML) مستقیماً با fflate ساخته می‌شود.
 * برای درستی متن فارسی:
 * - فونت وزیرمتن در docDefaults و همهٔ runها (با fallback خود Word) تعریف می‌شود،
 * - جهت پاراگراف‌ها و جدول‌ها راست‌به‌چپ است (w:bidi / w:rtl / w:bidiVisual)،
 * - بخش styles/fontTable/footer هم در بستهٔ سند ثبت می‌شود.
 */

import { zipSync, strToU8 } from 'fflate';
import {
  faNumber, fieldDetailText, fieldLimitText, fieldTypeLabel, formStatusLabel,
} from './form-labels.js';

const FONT = 'Vazirmatn';
const CONTENT_W = 9638;
const COLOR = {
  green: '163C26',
  gold: 'D49B41',
  ink: '1B2A20',
  muted: '6B7A6D',
  line: 'D9E2D6',
  cream: 'F7F2E4',
  zebra: 'F4F8F3',
  white: 'FFFFFF',
};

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

/** متن run با پشتیبانی از خط جديد. */
function runText(text) {
  return String(text ?? '')
    .split('\n')
    .map((part) => `<w:t xml:space="preserve">${escXml(part)}</w:t>`)
    .join('<w:br/>');
}

function runProps({ bold = false, size = 10.5, color = COLOR.ink, rtl = true } = {}) {
  return `<w:rPr><w:rFonts w:ascii="${FONT}" w:hAnsi="${FONT}" w:cs="${FONT}" w:eastAsia="${FONT}"/>`
    + `${bold ? '<w:b/><w:bCs/>' : ''}`
    + `<w:color w:val="${color}"/><w:sz w:val="${Math.round(size * 2)}"/><w:szCs w:val="${Math.round(size * 2)}"/>`
    + `${rtl ? '<w:rtl/>' : ''}<w:lang w:val="fa-IR" w:bidi="fa-IR"/></w:rPr>`;
}

/** یک پاراگراف با متن و سبک. */
function para(text, { bold = false, size = 10.5, color = COLOR.ink, align = 'right', spaceAfter = 4, spaceBefore = 0, line = 276, border = null } = {}) {
  const pBdr = border
    ? `<w:pBdr><w:bottom w:val="single" w:sz="12" w:space="4" w:color="${border}"/></w:pBdr>`
    : '';
  return `<w:p><w:pPr><w:bidi/>${pBdr}<w:spacing w:before="${spaceBefore * 20}" w:after="${spaceAfter * 20}" w:line="${line}" w:lineRule="auto"/>`
    + `<w:jc w:val="${align}"/></w:pPr><w:r>${runProps({ bold, size, color })}${runText(text)}</w:r></w:p>`;
}

function cellBorders(color = COLOR.line) {
  return `<w:tcBorders>${['top', 'left', 'bottom', 'right']
    .map((side) => `<w:${side} w:val="single" w:sz="6" w:space="0" w:color="${color}"/>`)
    .join('')}</w:tcBorders>`;
}

/** یک سلول جدول با متن یا چند پاراگراف. */
function cell(content, {
  width, shade = null, bold = false, size = 9.5, color = COLOR.ink, align = 'right', borders = true, vAlign = 'center',
} = {}) {
  const paragraphs = Array.isArray(content) ? content : [content];
  const body = paragraphs
    .map((item) => {
      const text = typeof item === 'object' && item !== null ? item.text : item;
      const itemBold = typeof item === 'object' && item !== null ? Boolean(item.bold) : bold;
      const itemColor = typeof item === 'object' && item !== null && item.color ? item.color : color;
      const itemSize = typeof item === 'object' && item !== null && item.size ? item.size : size;
      return `<w:p><w:pPr><w:bidi/><w:spacing w:before="0" w:after="0" w:line="252" w:lineRule="auto"/><w:jc w:val="${align}"/></w:pPr>`
        + `<w:r>${runProps({ bold: itemBold, size: itemSize, color: itemColor })}${runText(text)}</w:r></w:p>`;
    })
    .join('');
  const tcPr = `<w:tcPr><w:tcW w:w="${width}" w:type="dxa"/>`
    + `${shade ? `<w:shd w:val="clear" w:color="auto" w:fill="${shade}"/>` : ''}`
    + `${borders ? cellBorders() : ''}<w:vAlign w:val="${vAlign}"/></w:tcPr>`;
  return `<w:tc>${tcPr}${body}</w:tc>`;
}

function table(widths, rowsXml) {
  const total = widths.reduce((sum, width) => sum + width, 0);
  return '<w:tbl><w:tblPr><w:bidiVisual/>'
    + `<w:tblW w:w="${total}" w:type="dxa"/>`
    + `<w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV']
      .map((side) => `<w:${side} w:val="single" w:sz="6" w:space="0" w:color="${COLOR.line}"/>`)
      .join('')}</w:tblBorders>`
    + '<w:tblLayout w:type="fixed"/>'
    + '<w:tblCellMar><w:top w:w="70" w:type="dxa"/><w:left w:w="80" w:type="dxa"/><w:bottom w:w="70" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar>'
    + `</w:tblPr><w:tblGrid>${widths.map((width) => `<w:gridCol w:w="${width}"/>`).join('')}</w:tblGrid>`
    + rowsXml
    + '</w:tbl>';
}

/** ساخت بدنهٔ document.xml. */
function buildDocumentXml(form) {
  const fields = (Array.isArray(form.fields) ? form.fields : []).filter((field) => field && typeof field === 'object');
  const title = String(form.name ?? 'فرم بدون عنوان');
  const description = String(form.description ?? '');
  const version = String(form.formVersion ?? form.version ?? '1');
  const status = formStatusLabel(form.status ?? 'draft');
  const createdAt = String(form.createdAt ?? '');
  const formId = String(form.id ?? '');

  let body = '';

  // --- سربرگ برند ---
  const brandCell = cell([
    { text: 'GOLDEN GROUP', bold: true, size: 12, color: COLOR.gold },
    { text: 'سامانه جامع اتوماسیون اداری — کاربرگ رسمی فرم', size: 8.5, color: 'E8EFE8' },
  ], { width: CONTENT_W, shade: COLOR.green, borders: true });

  body += '<w:p><w:pPr><w:bidi/><w:spacing w:after="0"/></w:pPr></w:p>';
  body += table([CONTENT_W], `<w:tr>${brandCell}</w:tr>`);
  body += '<w:p><w:pPr><w:bidi/><w:spacing w:after="0"/></w:pPr></w:p>';

  // --- عنوان و شرح ---
  body += para(title, { bold: true, size: 18, color: COLOR.green, spaceAfter: 2 });
  if (description) body += para(description, { size: 9.5, color: COLOR.muted, spaceAfter: 8 });
  body += '<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="12" w:space="1" w:color="' + COLOR.gold + '"/></w:pBdr><w:bidi/><w:spacing w:after="180"/></w:pPr></w:p>';

  // --- شناسنامهٔ فرم ---
  const metaWidths = [CONTENT_W / 4, CONTENT_W / 4, CONTENT_W / 4, CONTENT_W / 4].map(Math.round);
  const metaLabels = ['نوع فرم', 'نسخه', 'وضعیت', 'تاریخ ایجاد'];
  const metaValues = [String(form.type ?? '—') || '—', faNumber(version), status, createdAt ? faNumber(createdAt.slice(0, 10)) : '—'];
  const metaXml = '<w:tr>'
    + metaLabels.map((label, index) => cell(label, { width: metaWidths[index], shade: COLOR.cream, size: 8, color: COLOR.muted })).join('')
    + '</w:tr><w:tr>'
    + metaValues.map((value, index) => cell(value, { width: metaWidths[index], bold: true, size: 9.5 })).join('')
    + '</w:tr>';
  body += table(metaWidths, metaXml);
  body += '<w:p><w:pPr><w:bidi/><w:spacing w:after="200"/></w:pPr></w:p>';

  // --- جدول فیلدها ---
  body += para('مشخصات فیلدها', { bold: true, size: 12, color: COLOR.green, spaceAfter: 6 });

  const widths = [700, 2800, 1800, 1000, 3338];
  const headers = ['ردیف', 'برچسب فیلد', 'نوع', 'اجباری', 'توضیح و گزینه‌ها'];
  let fieldsXml = '<w:tr><w:trPr><w:tblHeader/></w:trPr>'
    + headers.map((header, index) => cell(header, {
      width: widths[index], shade: COLOR.green, bold: true, size: 8.5, color: COLOR.white, align: index === 0 ? 'center' : 'right',
    })).join('')
    + '</w:tr>';

  if (!fields.length) {
    fieldsXml += `<w:tr>${cell('این فرم هنوز فیلدی ندارد.', { width: CONTENT_W, color: COLOR.muted })}</w:tr>`;
  } else {
    fields.forEach((field, index) => {
      const detail = [fieldDetailText(field), fieldLimitText(field)].filter(Boolean).join(' · ') || '—';
      const values = [
        faNumber(index + 1),
        String(field.label ?? '—') || '—',
        fieldTypeLabel(field.type),
        field.required ? 'بله' : 'خیر',
        detail,
      ];
      fieldsXml += `<w:tr>${values.map((value, cellIndex) => cell(value, {
        width: widths[cellIndex],
        shade: index % 2 === 1 ? COLOR.zebra : null,
        bold: cellIndex === 1,
        align: cellIndex === 0 || cellIndex === 3 ? 'center' : 'right',
        color: cellIndex === 1 ? COLOR.ink : COLOR.muted,
        size: 9,
      })).join('')}</w:tr>`;
    });
  }
  body += table(widths, fieldsXml);
  body += '<w:p><w:pPr><w:bidi/><w:spacing w:after="200"/></w:pPr></w:p>';

  // --- تأییدها ---
  body += para('تأییدها و امضا', { bold: true, size: 12, color: COLOR.green, spaceAfter: 6 });
  const signW = Math.round(CONTENT_W / 3);
  const signCell = (label) => cell([
    { text: label, size: 8, color: COLOR.muted },
    { text: ' ' },
    { text: ' ' },
    { text: 'امضا: ......................', size: 8, color: COLOR.muted },
  ], { width: signW, borders: true, vAlign: 'top' });
  body += table([signW, signW, CONTENT_W - signW * 2],
    `<w:tr>${['تهیه‌کننده', 'تأییدکننده', 'مهر و امضا'].map(signCell).join('')}</w:tr>`);

  body += '<w:p><w:pPr><w:bidi/><w:spacing w:after="0"/></w:pPr></w:p>';
  body += para(formId ? `شناسهٔ فرم: ${formId} — GOLDEN GROUP` : 'GOLDEN GROUP', { size: 7.5, color: COLOR.muted, spaceAfter: 0 });

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
            xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <w:body>
    ${body}
    <w:sectPr>
      <w:footerReference w:type="default" r:id="rId2"/>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1134" w:right="850" w:bottom="1134" w:left="850" w:header="708" w:footer="708" w:gutter="0"/>
      <w:cols w:space="708"/>
      <w:bidi/>
    </w:sectPr>
  </w:body>
</w:document>`;
}

const CONTENT_TYPES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
  <Override PartName="/word/fontTable.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.fontTable+xml"/>
  <Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>
</Types>`;

const ROOT_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

const DOCUMENT_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/fontTable" Target="fontTable.xml"/>
</Relationships>`;

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="${FONT}" w:hAnsi="${FONT}" w:cs="${FONT}" w:eastAsia="${FONT}"/>
        <w:sz w:val="21"/><w:szCs w:val="21"/><w:rtl/>
        <w:lang w:val="fa-IR" w:bidi="fa-IR"/>
      </w:rPr>
    </w:rPrDefault>
    <w:pPrDefault>
      <w:pPr><w:bidi/><w:jc w:val="right"/><w:spacing w:after="80" w:line="276" w:lineRule="auto"/></w:pPr>
    </w:pPrDefault>
  </w:docDefaults>
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/><w:qFormat/>
  </w:style>
</w:styles>`;

const FONT_TABLE = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:fonts xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:font w:name="${FONT}">
    <w:charset w:val="00"/><w:family w:val="swiss"/><w:pitch w:val="variable"/>
    <w:sig w:usb0="00000003" w:usb1="00000000" w:usb2="00000000" w:usb3="00000000" w:csb0="00000001" w:csb1="00000000"/>
  </w:font>
</w:fonts>`;

const FOOTER = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:p>
    <w:pPr>
      <w:bidi/><w:jc w:val="center"/>
      <w:pBdr><w:top w:val="single" w:sz="6" w:space="4" w:color="${COLOR.line}"/></w:pBdr>
      <w:spacing w:before="60" w:after="0"/>
    </w:pPr>
    <w:r>${runProps({ size: 7.5, color: COLOR.muted })}<w:t xml:space="preserve">GOLDEN GROUP — سند رسمی سامانهٔ اتوماسیون اداری   |   صفحهٔ </w:t></w:r>
    <w:fldSimple w:instr=" PAGE ">
      <w:r>${runProps({ size: 7.5, color: COLOR.muted, rtl: false })}<w:t>1</w:t></w:r>
    </w:fldSimple>
  </w:p>
</w:ftr>`;

/** ساخت DOCX از تعریف فرم و برگرداندن Uint8Array. */
export async function buildDocxFromForm(form) {
  if (!form || typeof form !== 'object') throw new Error('داده‌های فرم نامعتبر است.');

  const files = {
    '[Content_Types].xml': strToU8(CONTENT_TYPES),
    '_rels/.rels': strToU8(ROOT_RELS),
    'word/document.xml': strToU8(buildDocumentXml(form)),
    'word/_rels/document.xml.rels': strToU8(DOCUMENT_RELS),
    'word/styles.xml': strToU8(STYLES),
    'word/fontTable.xml': strToU8(FONT_TABLE),
    'word/footer1.xml': strToU8(FOOTER),
  };

  return zipSync(files, { level: 6 });
}
