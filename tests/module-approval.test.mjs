import test from 'node:test';
import assert from 'node:assert/strict';
import { can, parseApprovalBody } from '../worker/util.js';

const admin = { role: 'مدیرعامل گروه', permissions: [], companies: ['*'] };
const clerk = { role: 'کارشناس', permissions: ['مشاهده', 'ایجاد', 'ویرایش'], companies: ['golden'] };

test('مجوز ارسال برای تأیید: مدیر (admin) مجاز است', () => {
  assert.equal(can(admin, 'تأیید'), true);
});

test('مجوز ارسال برای تأیید: کارشناس (clerk) مجاز نیست', () => {
  assert.equal(can(clerk, 'تأیید'), false);
});

test('parseApprovalBody: ورودی معتبر را تأیید می‌کند', () => {
  const res = parseApprovalBody({ collection: 'gg_cmms_v1', recordId: 'r1', subject: 'CMMS-1', steps: ['الف', 'ب'] });
  assert.equal(res.ok, true);
  assert.equal(res.collection, 'gg_cmms_v1');
  assert.equal(res.recordId, 'r1');
  assert.equal(res.subject, 'CMMS-1');
  assert.deepEqual(res.steps, ['الف', 'ب']);
});

test('parseApprovalBody: subject خالی با recordId جایگزین می‌شود', () => {
  const res = parseApprovalBody({ collection: 'c', recordId: 'r2', steps: ['x'] });
  assert.equal(res.ok, true);
  assert.equal(res.subject, 'r2');
});

test('parseApprovalBody: steps خالی → خطا', () => {
  const res = parseApprovalBody({ collection: 'c', recordId: 'r3', steps: [] });
  assert.equal(res.ok, false);
});

test('parseApprovalBody: collection خالی → خطا', () => {
  const res = parseApprovalBody({ collection: '', recordId: 'r4', steps: ['x'] });
  assert.equal(res.ok, false);
});

test('parseApprovalBody: recordId خالی → خطا', () => {
  const res = parseApprovalBody({ collection: 'c', recordId: '', steps: ['x'] });
  assert.equal(res.ok, false);
});

test('parseApprovalBody: steps غیرآرایه → خطا', () => {
  const res = parseApprovalBody({ collection: 'c', recordId: 'r5', steps: 'الف → ب' });
  assert.equal(res.ok, false);
});

test('parseApprovalBody: کاراکترهای خالی در steps حذف می‌شوند', () => {
  const res = parseApprovalBody({ collection: 'c', recordId: 'r6', steps: ['  الف  ', '', 'ب'] });
  assert.equal(res.ok, true);
  assert.deepEqual(res.steps, ['الف', 'ب']);
});