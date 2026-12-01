/**
 * رسم متن فارسی در PDF با pdf-lib.
 *
 * چرا گلیف‌به‌گلیف؟
 * بعضی نمایش‌دهنده‌ها (Chrome/PDFium و MuPDF) متن را دوباره شکل‌دهی و مرتب می‌کنند؛
 * اگر رشتهٔ آمادهٔ نمایش را یک‌جا رسم کنیم، دوباره برعکس/شکسته می‌شود.
 * با رسم هر گلیف در مختصات خودش، خروجی در همهٔ نمایش‌دهنده‌ها یکسان و درست است.
 */

import ArabicShaper from 'arabic-persian-reshaper';
import bidiFactory from 'bidi-js';

const { PersianShaper } = ArabicShaper;
const bidi = bidiFactory();

/** شکل‌دهی (اتصال حروف) و مرتب‌سازی راست‌به‌چپ؛ خروجی در ترتیب بصری است. */
export function shapePersian(text) {
  const reshaped = PersianShaper.convertArabic(String(text ?? ''));
  const levels = bidi.getEmbeddingLevels(reshaped, 'rtl');
  return bidi.getReorderedString(reshaped, levels);
}

/** پهنای واقعی متن پس از شکل‌دهی (هم‌خوان با مختصات رسم). */
export function visualWidth(font, text, size) {
  return font.widthOfTextAtSize(shapePersian(text), size);
}

/**
 * رسم متن در ترتیب بصری، هر گلیف در جای خودش.
 * @returns {number} پهنای رسم‌شده
 */
export function drawVisualText(page, text, x, y, {
  size = 10, font, color, bold = false,
} = {}) {
  const chars = [...shapePersian(text)];
  for (let index = 0; index < chars.length; index += 1) {
    // عرض پیشوندِ تا این گلیف، تا فاصله‌گذاری بین حروف درست بماند
    const xPos = x + (index === 0 ? 0 : font.widthOfTextAtSize(chars.slice(0, index).join(''), size));
    page.drawText(chars[index], { x: xPos, y, size, font, color });
    // فونت جاسازی‌شده فقط وزن Regular دارد؛ برای تیترها کمی ضخیم‌تر رسم می‌شود
    if (bold) page.drawText(chars[index], { x: xPos + 0.24, y, size, font, color });
  }
  return font.widthOfTextAtSize(chars.join(''), size);
}
