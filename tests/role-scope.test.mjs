import test from 'node:test';
import assert from 'node:assert/strict';
import { can, isAdmin, inCompanyScope, visibleRecord, companyOf, parseApprovalBody } from '../worker/util.js';

const admin = { role: 'مدیرعامل گروه', permissions: [], companies: ['*'] };
const factoryManager = { role: 'مدیر کارخانه', permissions: ['مشاهده', 'ایجاد', 'ویرایش', 'تأیید'], companies: ['golden'] };
const agriManager = { role: 'مدیر کارخانه', permissions: ['مشاهده', 'ایجاد', 'ویرایش'], companies: ['agri'] };
const livestockClerk = { role: 'کارشناس', permissions: ['مشاهده', 'ایجاد'], companies: ['livestock'] };
const groupManager = { role: 'مدیر واحد', permissions: ['مشاهده', 'ایجاد', 'ویرایش'], companies: ['group'] };

test('نقش مدیرعامل به همهٔ کارخانه‌ها دسترسی دارد', () => {
  for (const c of ['golden', 'bamze', 'dairy', 'agri', 'livestock']) {
    assert.equal(inCompanyScope(admin, c), true);
    assert.equal(visibleRecord(admin, { factoryId: c }), true);
  }
});

test('مدیر کارخانه فقط کارخانهٔ خود را می‌بیند', () => {
  assert.equal(inCompanyScope(factoryManager, 'golden'), true);
  assert.equal(inCompanyScope(factoryManager, 'dairy'), false);
  assert.equal(inCompanyScope(factoryManager, 'agri'), false);
  assert.equal(visibleRecord(factoryManager, { factoryId: 'golden' }), true);
  assert.equal(visibleRecord(factoryManager, { factoryId: 'dairy' }), false);
});

test('بخش‌های جدید کشاورزی و دامپروری محدودهٔ مستقل دارند', () => {
  assert.equal(inCompanyScope(agriManager, 'agri'), true);
  assert.equal(inCompanyScope(agriManager, 'livestock'), false);
  assert.equal(inCompanyScope(livestockClerk, 'livestock'), true);
  assert.equal(inCompanyScope(livestockClerk, 'agri'), false);
  assert.equal(visibleRecord(agriManager, { factoryId: 'agri' }), true);
  assert.equal(visibleRecord(livestockClerk, { factoryId: 'livestock' }), true);
});

test('مدیر واحد با محدودهٔ group به همهٔ بخش‌ها دسترسی دارد', () => {
  for (const c of ['golden', 'bamze', 'dairy', 'agri', 'livestock']) {
    assert.equal(inCompanyScope(groupManager, c), true);
  }
});

test('رکورد بدون کارخانه برای کاربران غیرمدیر قابل مشاهده است', () => {
  assert.equal(visibleRecord(factoryManager, { title: 'بدون کارخانه' }), true);
  assert.equal(visibleRecord(livestockClerk, {}), true);
});

test('companyOf اولویت factoryId را رعایت می‌کند', () => {
  assert.equal(companyOf({ factoryId: 'agri', company: 'golden' }), 'agri');
  assert.equal(companyOf({ company: 'dairy' }), 'dairy');
  assert.equal(companyOf(null), null);
});

test('parseApprovalBody اطلاعات ناقص را رد می‌کند', () => {
  assert.equal(parseApprovalBody({}).ok, false);
  assert.equal(parseApprovalBody({ collection: 'c', recordId: 'r' }).ok, false);
  const ok = parseApprovalBody({ collection: 'c', recordId: 'r', steps: ['تأیید'] });
  assert.equal(ok.ok, true);
  assert.equal(ok.subject, 'r');
});
