// شماره‌گذاری نمونه روی D1: بدون تکرار بین دستگاه‌ها و بدون صدور دوبارهٔ کد حذف‌شده
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  allocateSampleCode, codeConflict, enforceUniqueSampleCodes, formatCode,
  maxCodeNumber, normalizeSampleCode, parseCodeNumber, sampleCodeHolders,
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

const allocator = (start = 100) => {
  let next = start;
  return async () => ({ code: `LAB-${String(next++)}` });
};

test('کد تکراری نمونهٔ آفلاین هنگام همگام‌سازی شمارهٔ تازه می‌گیرد', async () => {
  const holders = sampleCodeHolders([{ id: 'server-1', data: { code: 'LAB-003' } }]);
  const items = [{ id: 'offline-1', code: 'LAB-003' }];
  await enforceUniqueSampleCodes(items, holders, allocator(100));
  assert.equal(items[0].code, 'LAB-100');
  assert.equal(holders.get('LAB-003').has('offline-1'), false);
});

test('دو نمونهٔ آفلاین با کد یکسان، کد یکتا می‌گیرند', async () => {
  const holders = sampleCodeHolders([]);
  const items = [
    { id: 'offline-1', code: 'LAB-020' },
    { id: 'offline-2', code: 'LAB-020' },
  ];
  await enforceUniqueSampleCodes(items, holders, allocator(100));
  assert.equal(items[0].code, 'LAB-020', 'اولی کد آزاد خود را نگه می‌دارد');
  assert.equal(items[1].code, 'LAB-100');
  assert.notEqual(items[0].code, items[1].code);
});

test('رکورد موجود با کد خودش تغییر نمی‌کند', async () => {
  const holders = sampleCodeHolders([{ id: 'a', data: { code: 'LAB-007' } }]);
  const items = [{ id: 'a', code: 'LAB-007' }];
  let called = 0;
  await enforceUniqueSampleCodes(items, holders, async () => { called += 1; return { code: 'LAB-999' }; });
  assert.equal(items[0].code, 'LAB-007');
  assert.equal(called, 0, 'برای کد بدون تعارض شماره‌ای مصرف نمی‌شود');
});

test('کد نمونهٔ حذف‌شده اشغال‌شده حساب می‌شود', async () => {
  // رکورد حذف‌شده هم در holders می‌آید؛ کدش نباید دوباره صادر شود
  const holders = sampleCodeHolders([{ id: 'deleted-1', data: { code: 'LAB-004' } }]);
  const items = [{ id: 'offline-9', code: 'LAB-004' }];
  await enforceUniqueSampleCodes(items, holders, allocator(101));
  assert.equal(items[0].code, 'LAB-101');
});

test('رکورد بدون کد و کد با فاصلهٔ اضافه اصلاح می‌شوند', async () => {
  const holders = sampleCodeHolders([{ id: 'a', data: { code: 'LAB-001' } }]);
  const items = [{ id: 'b', code: '  ' }, { id: 'c', code: ' LAB-001 ' }];
  await enforceUniqueSampleCodes(items, holders, allocator(200));
  assert.equal(items[0].code, 'LAB-200');
  assert.equal(normalizeSampleCode(items[1].code), 'LAB-201');
});

test('کدهای نهایی یکتا هستند و کد رکورد دیگری آزاد نمی‌شود', async () => {
  const holders = sampleCodeHolders([
    { id: 'a', data: { code: 'LAB-001' } },
    { id: 'b', data: { code: 'LAB-002' } },
  ]);
  const items = [
    { id: 'a', code: 'LAB-001' },
    { id: 'x', code: 'LAB-002' },
    { id: 'y', code: 'LAB-002' },
  ];
  await enforceUniqueSampleCodes(items, holders, allocator(300));
  const codes = items.map((item) => item.code);
  assert.equal(new Set(codes).size, codes.length, 'هیچ کد تکراری نمانده است');
  assert.equal(items[0].code, 'LAB-001');
  assert.equal(codes.includes('LAB-002'), false, 'کد رکورد موجود به دیگری داده نمی‌شود');
});

test('codeConflict برای همان رکورد تعارض نیست', () => {
  const holders = sampleCodeHolders([{ id: 'a', data: { code: 'LAB-005' } }]);
  assert.equal(codeConflict(holders, 'LAB-005', 'a'), false);
  assert.equal(codeConflict(holders, 'LAB-005', 'b'), true);
  assert.equal(codeConflict(holders, '', 'b'), true);
  assert.equal(codeConflict(holders, 'LAB-006', 'b'), false);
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
