/**
 * تولید سند DOCX واقعی از تعریف فرم در مجموعه gg_forms_v1.
 *
 * به‌جای کتابخانهٔ سنگین `docx`، فایل DOCX (که فقط یک ZIP از XMLهای OOXML است)
 * مستقیماً با `fflate` ساخته می‌شود. این کار اندازهٔ باندل Worker را
 * حدود ۱ مگابایت کاهش می‌دهد.
 */

import { zipSync, strToU8 } from 'fflate';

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

/** محتوای run برای متن (پشتیبانی از خط جدید). */
function runText(text) {
  const parts = String(text ?? '').split('\n');
  return parts.map((p) => `<w:t xml:space="preserve">${escXml(p)}</w:t>`).join('<w:br/>');
}

/** یک پاراگراف OOXML با متن اختیاری. */
function para(text, { bold = false, size = 11, spaceAfter = 6, align = null } = {}) {
  const rPr = `<w:rPr>${bold ? '<w:b/>' : ''}<w:sz w:val="${size * 2}"/></w:rPr>`;
  const pPr = `<w:pPr>${align ? `<w:jc w:val="${align}"/>` : ''}<w:spacing w:after="${spaceAfter * 20}"/></w:pPr>`;
  return `<w:p>${pPr}<w:r>${rPr}${runText(text)}</w:r></w:p>`;
}

/** یک سلول جدول. */
function cell(text, { bold = false, shade = null } = {}) {
  const tcPr = shade ? `<w:tcPr><w:shd w:val="clear" w:fill="${shade}"/></w:tcPr>` : '';
  const rPr = bold ? '<w:rPr><w:b/></w:rPr>' : '';
  return `<w:tc>${tcPr}<w:p><w:r>${rPr}${runText(text)}</w:r></w:p></w:tc>`;
}

/** ساخت بدنهٔ document.xml. */
function buildDocumentXml(form) {
  const fields = Array.isArray(form.fields) ? form.fields : [];
  const title = String(form.name ?? 'فرم بدون عنوان');
  const version = String(form.formVersion ?? form.version ?? '1');
  const status = String(form.status ?? 'Draft');
  const createdAt = String(form.createdAt ?? '');

  let body = '';
  body += para(`فرم: ${title}`, { bold: true, size: 16, spaceAfter: 4 });
  body += para(`نسخه: ${version}    |    وضعیت: ${status}`, { size: 11, spaceAfter: 2 });
  body += para(`تاریخ ایجاد: ${createdAt || '—'}`, { size: 10, spaceAfter: 10 });

  if (fields.length > 0) {
    body += para('لیست فیلدها', { bold: true, size: 13, spaceAfter: 6 });

    const headers = ['ردیف', 'برچسب', 'نوع', 'پهنا', 'اجباری', 'گزینه‌ها', 'حداقل', 'حداکثر'];
    let table = '<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>'
      + '<w:top w:val="single" w:sz="4" w:color="BFBFBF"/>'
      + '<w:left w:val="single" w:sz="4" w:color="BFBFBF"/>'
      + '<w:bottom w:val="single" w:sz="4" w:color="BFBFBF"/>'
      + '<w:right w:val="single" w:sz="4" w:color="BFBFBF"/>'
      + '<w:insideH w:val="single" w:sz="4" w:color="BFBFBF"/>'
      + '<w:insideV w:val="single" w:sz="4" w:color="BFBFBF"/>'
      + '</w:tblBorders></w:tblPr>';

    table += '<w:tr>' + headers.map((h) => cell(h, { bold: true, shade: 'F2E8C9' })).join('') + '</w:tr>';

    fields.forEach((f, idx) => {
      const options = Array.isArray(f.options) ? f.options.join(', ') : '';
      const row = [
        String(idx + 1),
        String(f.label ?? ''),
        String(f.type ?? ''),
        String(f.width ?? ''),
        f.required ? 'بله' : 'خیر',
        options,
        String(f.validation?.min ?? ''),
        String(f.validation?.max ?? ''),
      ];
      table += '<w:tr>' + row.map((c) => cell(c)).join('') + '</w:tr>';
    });
    table += '</w:tbl>';
    body += table;
  } else {
    body += para('فرم فیلدی ندارد.');
  }

  body += para('GOLDEN GROUP — سامانه اتوماسیون اداری', { size: 9, spaceAfter: 0 });

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
            xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <w:body>
    ${body}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/>
    </w:sectPr>
  </w:body>
</w:document>`;
}

const CONTENT_TYPES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

const ROOT_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

/** ساخت DOCX از تعریف فرم و برگرداندن Uint8Array. */
export async function buildDocxFromForm(form) {
  if (!form || typeof form !== 'object') throw new Error('داده‌های فرم نامعتبر است.');

  const files = {
    '[Content_Types].xml': strToU8(CONTENT_TYPES),
    '_rels/.rels': strToU8(ROOT_RELS),
    'word/document.xml': strToU8(buildDocumentXml(form)),
  };

  return zipSync(files, { level: 6 });
}
