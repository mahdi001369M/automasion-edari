// تست ادغام سه‌طرفهٔ تغییرات آفلاین (رفع تعارض نسخه‌ای)
import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

async function loadUiModule() {
  const result = await build({
    entryPoints: ['src/lib/ui.ts'],
    bundle: true,
    format: 'esm',
    write: false,
    platform: 'browser',
    logLevel: 'silent',
    define: { 'process.env.NODE_ENV': '"test"' },
  });
  const code = result.outputFiles[0].text;
  return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
}

const { mergeItems } = await loadUiModule();

const base = [{ id: 'a', title: 'الف', status: 'open' }, { id: 'b', title: 'ب', status: 'open' }];

test('تغییر محلی روی دادهٔ بدون تغییر سرور حفظ می‌شود', () => {
  const ours = [{ id: 'a', title: 'الف', status: 'done' }, ...base.slice(1)];
  const merged = mergeItems(base, ours, base);
  assert.equal(merged.find((item) => item.id === 'a').status, 'done');
});

test('تغییر سرور روی فیلدی که محلی تغییر نکرده اعمال می‌شود', () => {
  const theirs = [{ id: 'a', title: 'الفِ ویرایش‌شده', status: 'open' }, ...base.slice(1)];
  const merged = mergeItems(base, base, theirs);
  assert.equal(merged.find((item) => item.id === 'a').title, 'الفِ ویرایش‌شده');
});

test('تغییر هم‌زمان فیلدهای مختلف هر دو طرف ترکیب می‌شود', () => {
  const ours = [{ id: 'a', title: 'عنوان محلی', status: 'open' }, ...base.slice(1)];
  const theirs = [{ id: 'a', title: 'الف', status: 'approved' }, ...base.slice(1)];
  const merged = mergeItems(base, ours, theirs);
  const item = merged.find((entry) => entry.id === 'a');
  assert.equal(item.title, 'عنوان محلی');
  assert.equal(item.status, 'approved');
});

test('تعارض واقعی (یک فیلد، دو تغییر) به نسخهٔ سرور می‌رسد', () => {
  const ours = [{ id: 'a', title: 'محلی', status: 'open' }, ...base.slice(1)];
  const theirs = [{ id: 'a', title: 'سرور', status: 'open' }, ...base.slice(1)];
  const merged = mergeItems(base, ours, theirs);
  assert.equal(merged.find((item) => item.id === 'a').title, 'سرور');
});

test('رکورد جدید محلی حفظ می‌شود و حذف محلی بر سرور مقدم است', () => {
  const ours = [{ id: 'a', title: 'الف', status: 'open' }, { id: 'c', title: 'جدید' }];
  const merged = mergeItems(base, ours, base);
  assert.ok(merged.find((item) => item.id === 'c'), 'رکورد جدید محلی باید بماند');
  // ours وضعیت کامل فهرست محلی است؛ نبودن «b» یعنی کاربر حذفش کرده و سرور تغییرش نداده
  assert.equal(merged.find((item) => item.id === 'b'), undefined);
  assert.equal(merged.length, 2);
});

test('آرایه‌های خالی و ورودی نامعتبر فرو نمی‌ریزند', () => {
  assert.deepEqual(mergeItems(null, null, null), []);
  assert.deepEqual(mergeItems([], [], []), []);
  assert.deepEqual(mergeItems(base, undefined, undefined), []);
});
