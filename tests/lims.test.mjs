// ماژول کنترل کیفیت و آزمایشگاه: ارزیابی خودکار نتیجه و عمر نمونهٔ شاهد
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

async function loadLims() {
  const result = await build({
    entryPoints: ['src/lib/lims.ts'],
    bundle: true,
    format: 'esm',
    write: false,
    platform: 'node',
    logLevel: 'silent',
  });
  const code = result.outputFiles[0].text;
  return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
}

const lims = await loadLims();
const spec = lims.defaultLimitSpecs.find((item) => item.productType === 'خوراک دام');

const baseSample = (overrides = {}) => ({
  id: 't1',
  code: 'LAB-900',
  productType: 'خوراک دام',
  product: 'خوراک تست',
  batch: 'B-1',
  factory: 'خوراک دام طلایی',
  date: '۱۴۰۴/۰۹/۱۲',
  shift: 'صبح',
  sampler: 'کارشناس',
  result: 'pending',
  ...overrides,
});

test('نمونهٔ کامل و در محدوده، قبول می‌شود', () => {
  const evaluation = lims.evaluateSample(baseSample({ fat: 3.2, protein: 18.5, moisture: 11, micro: 20000 }), spec);
  assert.equal(evaluation.result, 'pass');
  assert.deepEqual(evaluation.failed, []);
  assert.deepEqual(evaluation.missing, []);
});

test('پروتئین کمتر از حد مجاز، نمونه را رد می‌کند', () => {
  const evaluation = lims.evaluateSample(baseSample({ fat: 3.2, protein: 16.4, moisture: 11, micro: 20000 }), spec);
  assert.equal(evaluation.result, 'fail');
  assert.deepEqual(evaluation.failed, ['protein']);
});

test('رطوبت و بار میکروبی بالای حد هم رد است', () => {
  const evaluation = lims.evaluateSample(baseSample({ fat: 3, protein: 19, moisture: 13, micro: 90000 }), spec);
  assert.equal(evaluation.result, 'fail');
  assert.deepEqual(evaluation.failed.sort(), ['micro', 'moisture']);
});

test('آزمون ناقص، نتیجه را در انتظار می‌گذارد', () => {
  const evaluation = lims.evaluateSample(baseSample({ fat: 3.2 }), spec);
  assert.equal(evaluation.result, 'pending');
  assert.ok(evaluation.missing.includes('protein'));
  assert.ok(evaluation.missing.includes('moisture'));
});

test('آزمونی که حد ندارد، مانع قبولی نیست', () => {
  const evaluation = lims.evaluateSample(baseSample({ fat: 3.2, protein: 18.5, moisture: 11, micro: 20000 }), spec);
  assert.equal(evaluation.result, 'pass');
});

test('حدود چربی به‌صورت بازه بررسی می‌شود', () => {
  const dairy = lims.defaultLimitSpecs.find((item) => item.productType === 'محصول لبنی');
  const high = lims.evaluateSample({ ...baseSample({ productType: 'محصول لبنی' }), fat: 4.1, protein: 3, micro: 1000 }, dairy);
  assert.equal(high.result, 'fail');
  assert.deepEqual(high.failed, ['fat']);
  const inRange = lims.evaluateSample({ ...baseSample({ productType: 'محصول لبنی' }), fat: 3, protein: 3, micro: 1000 }, dairy);
  assert.equal(inRange.result, 'pass');
});

test('نوع محصول بدون حد مجاز، نتیجهٔ قطعی نمی‌دهد', () => {
  const evaluation = lims.evaluateSample(baseSample({ productType: 'نامشخص', fat: 3, protein: 19 }), undefined);
  assert.equal(evaluation.result, 'pending');
});

test('تاریخ انقضای نمونهٔ شاهد و روزهای باقی‌مانده درست محاسبه می‌شود', () => {
  const now = Date.UTC(2026, 0, 1, 8, 0, 0);
  const expiry = lims.retentionExpiry(30, now);
  assert.equal(expiry, '2026-01-31');
  assert.equal(lims.retentionDaysLeft(expiry, now), 30);
  assert.ok(lims.retentionDaysLeft(expiry, now + 40 * 86400000) < 0);
});

test('وضعیت نمونهٔ شاهد شامل نگهداری، پایان بازه و دور ریخته‌شده است', () => {
  const now = Date.UTC(2026, 0, 1);
  assert.equal(lims.retentionState(baseSample({ retainUntil: '2026-01-20' }), now), 'stored');
  assert.equal(lims.retentionState(baseSample({ retainUntil: '2025-12-20' }), now), 'expired');
  assert.equal(lims.retentionState(baseSample({ retainUntil: '2026-01-20', retainStatus: 'discarded' }), now), 'discarded');
  assert.equal(lims.retentionState(baseSample({}), now), 'none');
});

test('دادهٔ آغازین نمونه‌ها با حدود مجاز سازگار است', () => {
  for (const sample of lims.sampleSeed) {
    const itemSpec = lims.specForType(sample.productType, lims.defaultLimitSpecs);
    assert.ok(itemSpec, `${sample.code}: نوع محصول حد مجاز ندارد`);
    const evaluation = lims.evaluateSample(sample, itemSpec);
    assert.equal(evaluation.result, sample.result, `${sample.code}: نتیجهٔ ذخیره‌شده با ارزیابی هم‌خوان نیست`);
  }
});
