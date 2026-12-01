#!/usr/bin/env node
// تست بار سبک (smoke) برای سامانه — هرگز به‌طور پیش‌فرض روی محیط تولید اجرا نمی‌شود.
//
// استفاده:
//   LOAD_EMAIL=admin@goldengroup.ir LOAD_PASSWORD='***' \
//   BASE_URL=http://127.0.0.1:8787 REQUESTS=100 CONCURRENCY=5 \
//   node scripts/load-smoke.mjs
//
// خروجی: تعداد موفق/خطا، صدک‌های تأخیر و کدهای وضعیت. اگر هیچ درخواستی خطای ۵xx نداشته باشد
// خارج‌شدن با کد صفر انجام می‌شود؛ در غیر این صورت با کد ۱.

const BASE = (process.env.BASE_URL || 'http://127.0.0.1:8787').replace(/\/$/, '');
const EMAIL = process.env.LOAD_EMAIL || '';
const PASSWORD = process.env.LOAD_PASSWORD || '';
const REQUESTS = Math.max(1, Number(process.env.REQUESTS) || 50);
const CONCURRENCY = Math.max(1, Math.min(REQUESTS, Number(process.env.CONCURRENCY) || 5));
const PATH = process.env.LOAD_PATH || '/api/kpis';
const TIMEOUT_MS = Number(process.env.LOAD_TIMEOUT_MS) || 15000;

if (/golden-group-r4lqgy\.freebuff\.site|^https?:\/\/(?!127\.0\.0\.1|localhost)/.test(BASE) && process.env.ALLOW_REMOTE !== '1') {
  console.error('اجرای تست بار روی محیط غیرمحلی نیازمند ALLOW_REMOTE=1 است.');
  process.exit(2);
}

const cookieFrom = (response) => {
  const raw = response.headers.getSetCookie?.() ?? [];
  const single = response.headers.get('set-cookie');
  const list = raw.length ? raw : single ? [single] : [];
  return list.map((value) => value.split(';')[0]).join('; ');
};

async function login() {
  if (!EMAIL || !PASSWORD) return '';
  const response = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-gg-csrf': '1' },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`ورود ناموفق (${response.status}): ${text.slice(0, 200)}`);
  }
  return cookieFrom(response);
}

const percentile = (values, ratio) => {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * ratio))];
};

const cookie = await login();
const statusCount = new Map();
const latencies = [];
let failures = 0;

async function workerLoop() {
  for (;;) {
    const index = latencies.length + failures;
    if (index >= REQUESTS) return;
    const startedAt = performance.now();
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
      const response = await fetch(BASE + PATH, {
        headers: cookie ? { cookie, 'x-gg-csrf': '1' } : { 'x-gg-csrf': '1' },
        signal: controller.signal,
      });
      clearTimeout(timer);
      latencies.push(performance.now() - startedAt);
      statusCount.set(response.status, (statusCount.get(response.status) || 0) + 1);
      if (response.status >= 500) failures += 1;
      await response.arrayBuffer();
    } catch {
      failures += 1;
      statusCount.set('network', (statusCount.get('network') || 0) + 1);
    }
  }
}

const startedAt = performance.now();
await Promise.all(Array.from({ length: CONCURRENCY }, workerLoop));
const totalMs = performance.now() - startedAt;

console.log(`هدف: ${BASE}${PATH}`);
console.log(`درخواست: ${REQUESTS} — هم‌زمانی: ${CONCURRENCY}`);
console.log(`زمان کل: ${(totalMs / 1000).toFixed(2)} ثانیه — RPS: ${(REQUESTS / (totalMs / 1000)).toFixed(1)}`);
console.log(`تأخیر میانه: ${percentile(latencies, 0.5).toFixed(0)}ms — p95: ${percentile(latencies, 0.95).toFixed(0)}ms — بیشینه: ${Math.max(0, ...latencies).toFixed(0)}ms`);
console.log('کدهای وضعیت:', Object.fromEntries(statusCount));
console.log(failures ? `خطا: ${failures} درخواست ناموفق` : 'بدون خطا');
process.exit(failures ? 1 : 0);
