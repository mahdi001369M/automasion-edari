import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeEmail, can, isAdmin, inCompanyScope, visibleRecord,
  slaDueAt, isOverdue, escalationLevel, sha256, verificationCode,
  hashPassword, verifyPassword, sanitizeData, toCsv, maskEmail, companyOf,
  cosineRank, edgeCacheGet, edgeCacheSet,
  persianYear, gregorianYear, toPersianDigits,
  encryptBackup, decryptBackup,
} from '../worker/util.js';

const admin = { role: 'مدیرعامل گروه', permissions: [], companies: ['*'] };
const clerk = { role: 'کارمند', permissions: ['مشاهده', 'ایجاد'], companies: ['golden'] };

test('normalizeEmail ایمیل را یکسان‌سازی می‌کند', () => {
  assert.equal(normalizeEmail('  User@GoldenGroup.IR '), 'user@goldengroup.ir');
  assert.equal(normalizeEmail(undefined), '');
});

test('کنترل مجوز بر اساس نقش و فهرست مجوزها', () => {
  assert.equal(can(admin, 'حذف'), true);
  assert.equal(can(clerk, 'ایجاد'), true);
  assert.equal(can(clerk, 'حذف'), false);
  assert.equal(isAdmin({ role: 'مدیر IT', permissions: ['مدیریت دسترسی'] }), true);
  assert.equal(isAdmin(clerk), false);
});

test('محدوده کارخانه برای کاربر و رکورد', () => {
  assert.equal(inCompanyScope(admin, 'bamze'), true);
  assert.equal(inCompanyScope(clerk, 'golden'), true);
  assert.equal(inCompanyScope(clerk, 'dairy'), false);
  assert.equal(visibleRecord(clerk, { factoryId: 'dairy' }), false);
  assert.equal(visibleRecord(clerk, { factoryId: 'golden' }), true);
  assert.equal(visibleRecord(clerk, { title: 'بدون کارخانه' }), true);
  assert.equal(companyOf({ company: 'dairy' }), 'dairy');
});

test('مهلت، تأخیر و سطح ارتقا', () => {
  const base = new Date('2026-01-01T00:00:00.000Z');
  assert.equal(slaDueAt(base.toISOString(), 48), '2026-01-03T00:00:00.000Z');
  assert.equal(isOverdue('2026-01-01T00:00:00.000Z', base), false);
  assert.equal(isOverdue('2025-12-31T00:00:00.000Z', base), true);
  assert.equal(escalationLevel('2025-12-30T00:00:00.000Z', base), 3);
  assert.equal(escalationLevel('2026-02-01T00:00:00.000Z', base), 0);
});

test('هش و کد تصدیق سند', async () => {
  assert.equal(await sha256('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  const code = await verificationCode('payload');
  assert.match(code, /^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
});

test('رمزنگاری رمز عبور و بررسی آن', async () => {
  const hash = await hashPassword('Golden@1403', 1000);
  assert.match(hash, /^pbkdf2\$1000\$/);
  assert.equal(await verifyPassword('Golden@1403', hash), true);
  assert.equal(await verifyPassword('wrong', hash), false);
  assert.equal(await verifyPassword('Golden@1403', null), false);
});

test('پاک‌سازی داده ورودی', () => {
  const clean = sanitizeData({ a: 'x'.repeat(30_000), b: undefined, c: [1, 2, { d: true }] });
  assert.equal(clean.a.length, 20_000);
  assert.equal('b' in clean, false);
  assert.deepEqual(clean.c, [1, 2, { d: true }]);
});

test('خروجی CSV با BOM و فرار نقل‌قول', () => {
  const csv = toCsv(['نام', 'توضیح'], [['علی', 'گفت "سلام"']]);
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes('"گفت ""سلام"""'));
});

test('پوشاندن ایمیل در گزارش رویداد', () => {
  assert.equal(maskEmail('mahdi@goldengroup.ir'), 'ma***@goldengroup.ir');
});

test('cosineRank اسناد مرتبط را اولویت می‌دهد', () => {
  const items = [
    { name: 'گزارش بودجه ۱۴۰۳', subject: 'هزینه و درآمد' },
    { name: 'نامه اداری', subject: 'مکاتبه' },
    { name: 'بودجه کارخانه', subject: 'بودجه عملیاتی' },
  ];
  const ranked = cosineRank(items, (r) => `${r.name} ${r.subject}`, ['بودجه']);
  assert.equal(ranked[0].item.name, 'بودجه کارخانه');
  assert.ok(ranked[0].score > 0);
  assert.ok(ranked[1].score >= 0);
});

test('cosineRank بدون پرسش همه را با امتیاز صفر برمی‌گرداند', () => {
  const items = [{ name: 'الف' }, { name: 'ب' }];
  const ranked = cosineRank(items, (r) => r.name, []);
  assert.equal(ranked.length, 2);
  assert.ok(ranked.every((r) => r.score === 0));
});

test('persianYear سال شمسی را از تاریخ میلادی تشخیص می‌دهد', () => {
  assert.equal(persianYear(new Date('2026-03-21T00:00:00Z')), 1405);
  assert.equal(persianYear(new Date('2026-01-01T00:00:00Z')), 1404);
  assert.equal(persianYear(new Date('2025-03-20T00:00:00Z')), 1403);
});

test('gregorianYear و toPersianDigits', () => {
  assert.equal(gregorianYear(new Date('2026-05-01T00:00:00Z')), 2026);
  assert.equal(toPersianDigits(2026), '۲۰۲۶');
  assert.equal(toPersianDigits(42), '۴۲');
});

test('edgeCache مقدار را تا TTL نگه می‌دارد و سپس منقضی می‌کند', () => {
  edgeCacheSet('k1', { v: 42 }, 10);
  assert.deepEqual(edgeCacheGet('k1'), { v: 42 });
  // wait for expiry
  const start = Date.now();
  while (Date.now() - start < 15) { /* spin */ }
  assert.equal(edgeCacheGet('k1'), null);
});

test('encryptBackup/decryptBackup رفت و برگشت', async () => {
  const plain = JSON.stringify({ hello: 'سلام', n: 42 });
  const enc = await encryptBackup(plain, 'secret-key');
  assert.equal(enc.encrypted, true);
  const out = await decryptBackup(enc, 'secret-key');
  assert.equal(out, plain);
  const noKey = await encryptBackup(plain, '');
  assert.equal(noKey.encrypted, false);
});
