// آزمون منطق آمادگی یکپارچه‌سازی و هشدارهای هوشمند
import test from 'node:test';
import assert from 'node:assert/strict';
import { integrationReadiness, buildInsights } from '../worker/platform.js';

test('بدون تنظیمات، همهٔ سامانه‌ها «تنظیم نشده» هستند', () => {
  const items = integrationReadiness({}, {});
  assert.ok(items.length >= 8);
  for (const item of items) {
    assert.equal(item.status, 'missing', `${item.id} باید missing باشد`);
    assert.equal(item.ready, false);
    assert.ok(item.missing.length > 0);
  }
});

test('مؤدیان با شناسه‌ها و کلیدهای امن «آماده» می‌شود', () => {
  const env = { MOADIAN_PRIVATE_KEY: 'secret-key', MOADIAN_CERTIFICATE: 'cert' };
  const settings = { moadian_taxpayer_id: '123456', moadian_memory_id: 'MEM-1' };
  const moadian = integrationReadiness(env, settings).find((item) => item.id === 'moadian');
  assert.equal(moadian.status, 'ready');
  assert.equal(moadian.ready, true);
  assert.deepEqual(moadian.missing, []);
  // مقدار کلید هرگز در خروجی نمی‌آید
  assert.ok(!JSON.stringify(moadian).includes('secret-key'));
});

test('مؤدیان با تنظیم ناقص «نیمه‌آماده» است', () => {
  const moadian = integrationReadiness({}, { moadian_taxpayer_id: '123456' }).find((item) => item.id === 'moadian');
  assert.equal(moadian.status, 'partial');
  assert.ok(moadian.missing.some((label) => label.includes('MOADIAN_PRIVATE_KEY')));
});

test('باسکول فقط با توکن فعال آماده است', () => {
  assert.equal(integrationReadiness({}, {}, { activeTokens: 0 }).find((item) => item.id === 'weighbridge').status, 'missing');
  assert.equal(integrationReadiness({}, {}, { activeTokens: 2 }).find((item) => item.id === 'weighbridge').status, 'ready');
});

test('هشدار موجودی کم و بحرانی ساخته می‌شود', () => {
  const alerts = buildInsights({
    gg_warehouse_v1: [
      { id: 'w1', item: 'کیسه', qty: 0, min: 100, status: 'critical' },
      { id: 'w2', item: 'ذرت', qty: 50, min: 100, status: 'low' },
      { id: 'w3', item: 'سویا', qty: 500, min: 100, status: 'ok' },
    ],
  });
  assert.equal(alerts.length, 2);
  assert.equal(alerts[0].severity, 'high');
  assert.equal(alerts[1].severity, 'medium');
  assert.ok(alerts.every((alert) => alert.link === '/warehouse'));
});

test('مجوز منقضی، تعمیرات عقب‌افتاده و هشدار دما تشخیص داده می‌شود', () => {
  const alerts = buildInsights({
    gg_licenses_v1: [{ id: 'l1', title: 'ISO', holder: 'لبنی', status: 'expired' }],
    gg_cmms_v1: [{ id: 'm1', asset: 'دیگ بخار', owner: 'رضا', status: 'overdue' }],
    gg_cold_chain_v1: [{ id: 'c1', point: 'تانکر', temp: 9, minLimit: 2, maxLimit: 6, status: 'alarm' }],
  });
  assert.equal(alerts.length, 3);
  assert.ok(alerts.every((alert) => alert.severity === 'high'));
  assert.deepEqual(alerts.map((alert) => alert.category).sort(), ['تعمیرات', 'زنجیره سرد', 'مجوزها'].sort());
});

test('شمارهٔ تکراری به‌عنوان ناهنجاری گزارش می‌شود', () => {
  const alerts = buildInsights({
    gg_letters_v1: [
      { id: 'a', number: '1404/100', title: 'نامهٔ اول' },
      { id: 'b', number: '1404/100', title: 'نامهٔ دوم' },
      { id: 'c', number: '1404/101', title: 'نامهٔ سوم' },
    ],
  });
  const duplicate = alerts.find((alert) => alert.category === 'ناهنجاری');
  assert.ok(duplicate);
  assert.equal(duplicate.severity, 'medium');
  assert.ok(duplicate.detail.includes('1404/100'));
});

test('بدون رکورد، هشداری ساخته نمی‌شود', () => {
  assert.deepEqual(buildInsights({}), []);
});
