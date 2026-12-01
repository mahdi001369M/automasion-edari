// رگرسیون /api/approvals/start: تعداد bindها (خطای ۵۰۰ قدیمی) و ارسال چندبارهٔ یک رکورد به کارتابل
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APPROVAL_INSERT_SQL, findRunningApproval, startModuleApproval,
} from '../worker/approvals.js';

const placeholderCount = (sql) => (sql.match(/\?/g) || []).length;

/** پایگاه دادهٔ درون‌حافظه‌ای کوچک: تنها همان رفتار لازم برای این مسیر را دارد */
const fakeDb = () => {
  const rows = [];
  const calls = [];
  const db = {
    rows,
    calls,
    prepare(sql) {
      const call = { sql, args: [], kind: '' };
      const statement = {
        bind(...args) {
          call.args = args;
          return statement;
        },
        async all() {
          calls.push({ ...call, kind: 'all' });
          // همان فیلتر status = 'running' در APPROVAL_RUNNING_SQL
          return { results: rows.filter((row) => row.status === 'running') };
        },
        async run() {
          calls.push({ ...call, kind: 'run' });
          rows.push({ id: call.args[0], data: call.args[5], status: 'running' });
          return { success: true };
        },
        async first() {
          return null;
        },
      };
      return statement;
    },
  };
  return db;
};

const base = (overrides = {}) => ({
  id: 'wf-1',
  orgId: 'org-golden',
  collection: 'gg_lims_samples_v1',
  recordId: 'lims-1',
  subject: 'LAB-001 — شیر خام تانکر',
  steps: ['بازبینی نتیجهٔ آزمایش', 'تأیید کارشناس کیفیت'],
  data: { modulePath: '/quality', result: 'pass' },
  accountId: 'acc-admin',
  now: '2026-12-01T00:00:00.000Z',
  dueAt: '2026-12-03T00:00:00.000Z',
  ...overrides,
});

test('INSERT گردش تأیید به تعداد جای‌نگهدارها bind می‌گیرد', () => {
  assert.equal(placeholderCount(APPROVAL_INSERT_SQL), 10);
});

test('startModuleApproval رکورد، مرحله‌ها و دادهٔ ماژول را ذخیره می‌کند', async () => {
  const db = fakeDb();
  const res = await startModuleApproval(db, base());
  assert.deepEqual(res, { instanceId: 'wf-1', existing: false });

  const insert = db.calls.find((call) => call.kind === 'run');
  assert.ok(insert, 'INSERT باید اجرا شود');
  assert.equal(insert.args.length, placeholderCount(APPROVAL_INSERT_SQL), 'تعداد مقدارها با جای‌نگهدارها برابر است');
  assert.equal(insert.args[0], 'wf-1');
  assert.equal(insert.args[1], 'org-golden');
  assert.equal(insert.args[2], 'module-approval');

  const stored = JSON.parse(insert.args[5]);
  assert.equal(stored.collection, 'gg_lims_samples_v1');
  assert.equal(stored.recordId, 'lims-1');
  assert.equal(stored.recordTitle, 'LAB-001 — شیر خام تانکر');
  assert.equal(stored.modulePath, '/quality');
  assert.deepEqual(JSON.parse(insert.args[6]), ['بازبینی نتیجهٔ آزمایش', 'تأیید کارشناس کیفیت']);
  assert.equal(insert.args[7], 'acc-admin');
});

test('ارسال دوبارهٔ همان رکورد، وظیفهٔ تکراری نمی‌سازد', async () => {
  const db = fakeDb();
  const first = await startModuleApproval(db, base({ id: 'wf-1' }));
  const second = await startModuleApproval(db, base({ id: 'wf-2' }));

  assert.equal(first.instanceId, 'wf-1');
  assert.deepEqual(second, { instanceId: 'wf-1', existing: true }, 'همان گردش در جریان برگردانده می‌شود');
  assert.equal(db.calls.filter((call) => call.kind === 'run').length, 1, 'فقط یک INSERT به کارتابل');
});

test('رکورد دیگر همان مجموعه و دور جدید پس از پایان گردش مجاز است', async () => {
  const db = fakeDb();
  await startModuleApproval(db, base({ id: 'wf-1', recordId: 'lims-1' }));

  const other = await startModuleApproval(db, base({ id: 'wf-2', recordId: 'lims-2' }));
  assert.deepEqual(other, { instanceId: 'wf-2', existing: false });

  // گردش اول تکمیل شده است → ارسال دور جدید برای همان نمونه مجاز است
  db.rows[0].status = 'completed';
  const again = await startModuleApproval(db, base({ id: 'wf-3', recordId: 'lims-1' }));
  assert.deepEqual(again, { instanceId: 'wf-3', existing: false });

  assert.equal(db.calls.filter((call) => call.kind === 'run').length, 3);
});

test('findRunningApproval فقط گردش همان مجموعه و همان رکورد را پیدا می‌کند', () => {
  const rows = [
    { id: 'wf-1', data: JSON.stringify({ collection: 'gg_lims_samples_v1', recordId: 'lims-1' }) },
    { id: 'wf-2', data: { collection: 'gg_cmms_v1', recordId: 'lims-1' } },
    { id: 'wf-3', data: 'دادهٔ نامعتبر' },
  ];
  assert.equal(findRunningApproval(rows, 'gg_lims_samples_v1', 'lims-1').id, 'wf-1');
  assert.equal(findRunningApproval(rows, 'gg_cmms_v1', 'lims-1').id, 'wf-2');
  assert.equal(findRunningApproval(rows, 'gg_lims_samples_v1', 'lims-9'), null);
  assert.equal(findRunningApproval([], 'gg_lims_samples_v1', 'lims-1'), null);
  assert.equal(findRunningApproval(null, 'gg_lims_samples_v1', 'lims-1'), null);
});
