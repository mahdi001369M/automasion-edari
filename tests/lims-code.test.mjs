// شماره‌گذاری نمونه روی D1: بدون تکرار بین دستگاه‌ها و بدون صدور دوبارهٔ کد حذف‌شده
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  allocateSampleCode, formatCode, maxCodeNumber, parseCodeNumber,
} from '../worker/lims-code.js';

/** پایگاه دادهٔ کوچک: رفتار دو دستور همین ماژول (خواندن رکوردها و شمارندهٔ اتمیک) را شبیه‌سازی می‌کند */
const fakeDb = ({ records = [], serials = {} } = {}) => {
  const state = { records, serials };
  return {
    state,
    prepare(sql) {
      const statement = {
        args: [],
        bind(...args) {
          statement.args = args;
          return statement;
        },
        async all() {
          assert.match(sql, /SELECT data FROM records/, 'فقط پرس‌وجوی رکوردها باید all باشد');
          return { results: state.records.filter((row) => row.collection === statement.args[1]) };
        },
        async first() {
          assert.match(sql, /INSERT INTO serials/);
          const [orgId, name, value] = statement.args;
          const key = `${orgId}:${name}`;
          const current = state.serials[key];
          // MAX(serials.value + 1, excluded.value) — همان منطق ON CONFLICT
          state.serials[key] = current === undefined ? value : Math.max(current + 1, value);
          return { value: state.serials[key] };
        },
      };
      return statement;
    },
  };
};

const sampleRow = (code) => ({ collection: 'gg_lims_samples_v1', data: JSON.stringify({ code }) });

test('کد اول از بزرگ‌ترین کد موجود ادامه می‌یابد', async () => {
  const db = fakeDb({ records: [sampleRow('LAB-001'), sampleRow('LAB-002'), sampleRow('LAB-003')] });
  const first = await allocateSampleCode(db, { orgId: 'org-golden' });
  assert.deepEqual(first, { code: 'LAB-004', value: 4 });
  const second = await allocateSampleCode(db, { orgId: 'org-golden' });
  assert.deepEqual(second, { code: 'LAB-005', value: 5 });
});

test('کد یک نمونهٔ حذف‌شده دوباره صادر نمی‌شود', async () => {
  // نمونهٔ LAB-004 ساخته و سپس حذف شده است؛ شمارنده روی سرور باید از ۴ ادامه دهد
  const db = fakeDb({
    records: [sampleRow('LAB-001'), sampleRow('LAB-003')],
    serials: { 'org-golden:lims:samples:LAB': 4 },
  });
  const next = await allocateSampleCode(db, { orgId: 'org-golden' });
  assert.equal(next.code, 'LAB-005');
});

test('دو دستگاه هم‌زمان کد یکسان نمی‌گیرند', async () => {
  const db = fakeDb({ records: [sampleRow('LAB-001')] });
  const [a, b] = await Promise.all([
    allocateSampleCode(db, { orgId: 'org-golden' }),
    allocateSampleCode(db, { orgId: 'org-golden' }),
  ]);
  assert.notEqual(a.code, b.code);
  assert.deepEqual([a.code, b.code].sort(), ['LAB-002', 'LAB-003']);
});

test('کد با ارقام فارسی هم در شمارش دیده می‌شود', async () => {
  const db = fakeDb({ records: [sampleRow('LAB-۰۰۷')] });
  const next = await allocateSampleCode(db, { orgId: 'org-golden' });
  assert.equal(next.code, 'LAB-008');
});

test('شمارندهٔ هر سازمان مستقل است', async () => {
  const db = fakeDb({ records: [sampleRow('LAB-002')] });
  assert.equal((await allocateSampleCode(db, { orgId: 'org-a' })).code, 'LAB-003');
  assert.equal((await allocateSampleCode(db, { orgId: 'org-b' })).code, 'LAB-003');
});

test('parseCodeNumber، formatCode و maxCodeNumber', () => {
  assert.equal(parseCodeNumber('LAB-004'), 4);
  assert.equal(parseCodeNumber('LAB-۰۰۴'), 4);
  assert.equal(parseCodeNumber('نامعتبر'), null);
  assert.equal(formatCode(7), 'LAB-007');
  assert.equal(formatCode(1234), 'LAB-1234');
  assert.equal(maxCodeNumber([{ code: 'LAB-002' }, { code: 'LAB-010' }, { code: 'بدون شماره' }]), 10);
  assert.equal(maxCodeNumber([]), 0);
});
