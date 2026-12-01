// تست امنیتی پایه: رمز عبور، IP allowlist، بکاپ رمزنگاری‌شده و اعتبارسنجی درخواست تأیید
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hashPassword, verifyPassword, ipAllowed, parseApprovalBody,
  encryptBackup, decryptBackup, sanitizeData, toCsv,
} from '../worker/util.js';

test('رمز عبور با PBKDF2 ذخیره و فقط با رمز درست تأیید می‌شود', async () => {
  const stored = await hashPassword('Secret#1404Pass');
  assert.match(stored, /^pbkdf2\$100000\$/);
  assert.equal(await verifyPassword('Secret#1404Pass', stored), true);
  assert.equal(await verifyPassword('Secret#1404Pas', stored), false);
  assert.equal(await verifyPassword('Secret#1404Pass', null), false);
  // دو هش برای یک رمز باید متفاوت باشند (نمک تصادفی)
  assert.notEqual(stored, await hashPassword('Secret#1404Pass'));
});

test('IP allowlist CIDR را دقیق بررسی می‌کند', () => {
  assert.equal(ipAllowed('10.20.30.40', []), true, 'فهرست خالی یعنی همه مجاز');
  assert.equal(ipAllowed('10.20.30.40', ['10.0.0.0/8']), true);
  assert.equal(ipAllowed('11.0.0.1', ['10.0.0.0/8']), false);
  assert.equal(ipAllowed('192.168.1.255', ['192.168.1.0/24']), true);
  assert.equal(ipAllowed('192.168.2.1', ['192.168.1.0/24']), false);
  assert.equal(ipAllowed('8.8.8.8', ['0.0.0.0/0']), true);
  assert.equal(ipAllowed('192.168.1.9', ['192.168.1.9']), true);
  assert.equal(ipAllowed('192.168.1.9', ['192.168.1.*']), true);
  assert.equal(ipAllowed('192.168.1.9', ['192.168.1']), true);
  assert.equal(ipAllowed('::ffff:10.1.2.3', ['10.0.0.0/8']), true, 'آدرس IPv6 نگاشت‌شده');
  assert.equal(ipAllowed('10.0.0.1', ['10.0.0.0/33']), false, 'بازهٔ نامعتبر پذیرفته نمی‌شود');
  assert.equal(ipAllowed('10.0.0.1', ['10.0.0.0/abc']), false);
});

test('بکاپ رمزنگاری‌شده فقط با کلید درست باز می‌شود', async () => {
  const plaintext = JSON.stringify({ records: [{ id: 'r-1', name: 'نامه' }] });
  const encrypted = await encryptBackup(plaintext, 'backup-key-123');
  assert.equal(encrypted.encrypted, true);
  assert.notEqual(encrypted.data, plaintext);
  assert.equal(await decryptBackup(encrypted, 'backup-key-123'), plaintext);
  await assert.rejects(() => decryptBackup(encrypted, 'wrong-key'));
  // بدون کلید، بکاپ رمزنگاری‌شده قابل خواندن نیست
  await assert.rejects(() => decryptBackup(encrypted, ''));
});

test('اعتبارسنجی درخواست تأیید و پاک‌سازی داده', () => {
  assert.equal(parseApprovalBody(null).ok, false);
  assert.equal(parseApprovalBody({ collection: 'c', recordId: 'r', steps: [] }).ok, false);
  const valid = parseApprovalBody({ collection: ' c ', recordId: ' r ', steps: [' مدیر واحد ', ''] });
  assert.deepEqual(valid, { ok: true, collection: 'c', recordId: 'r', subject: 'r', steps: ['مدیر واحد'] });

  // پاک‌سازی: ساختار و طول محدود می‌شود؛ خنثی‌سازی HTML در رندر React انجام می‌شود
  const cleaned = sanitizeData({ id: '1', name: 'علی', nested: { a: 1 }, long: 'x'.repeat(25_000), deep: { a: { b: { c: 1 } } } });
  assert.equal(cleaned.name, 'علی');
  assert.equal(cleaned.long.length, 20_000, 'رشته‌های بلند بریده می‌شوند');
  assert.equal(cleaned.nested.a, 1);
  assert.equal(sanitizeData('text'), 'text');
  assert.equal(sanitizeData(undefined), null);
  assert.deepEqual(sanitizeData([1, 2, 3]), [1, 2, 3]);

  const csv = toCsv(['a', 'b'], [['1', '"x,y"']]);
  assert.ok(csv.startsWith('\uFEFF'), 'BOM برای Excel فارسی');
  assert.ok(csv.includes('"a","b"'));
  assert.ok(csv.includes('"""x,y"""'), 'نقل‌قول داخل مقدار دو برابر می‌شود');
  assert.ok(csv.includes('\r\n'), 'خطوط با CRLF جدا می‌شوند');
});
