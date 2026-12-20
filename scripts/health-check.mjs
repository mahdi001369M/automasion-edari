#!/usr/bin/env node
/**
 * آزمون سلامت کامل سامانه: همهٔ مسیرهای API، خروجی‌های فرم، امنیت و فایل‌های ثابت.
 *
 * اجرا:
 *   GG_ADMIN_PASSWORD='...' node scripts/health-check.mjs
 *   GG_SECRET_FILE=secrets/bootstrap-admin.txt node scripts/health-check.mjs
 *   BASE=http://127.0.0.1:8787 node scripts/health-check.mjs
 *
 * رمز هرگز چاپ نمی‌شود. کد خروج ۱ یعنی دست‌کم یک بررسی ناموفق بوده است.
 */
import { readFileSync } from 'node:fs';

const BASE = (process.env.BASE || 'http://127.0.0.1:8787').replace(/\/$/, '');
const ADMIN_EMAIL = process.env.GG_ADMIN_EMAIL || 'admin@goldengroup.ir';

function adminPassword() {
  if (process.env.GG_ADMIN_PASSWORD) return process.env.GG_ADMIN_PASSWORD.trim();
  const file = process.env.GG_SECRET_FILE || 'secrets/bootstrap-admin.txt';
  const raw = readFileSync(file, 'utf8').trim();
  const line = raw.split('\n').find((row) => row.includes('=')) ?? raw;
  const value = line.includes('=') ? line.slice(line.indexOf('=') + 1) : line;
  return value.trim().replace(/^["']|["']$/g, '');
}

const state = { cookie: '', results: [] };
let failures = 0;

async function call(path, { method = 'GET', body, csrf = true, raw = false, headers = {}, cookie } = {}) {
  const init = { method, redirect: 'manual', headers: { ...headers } };
  if (csrf) init.headers['x-gg-csrf'] = '1';
  const session = cookie === undefined ? state.cookie : cookie;
  if (session) init.headers.cookie = session;
  if (body !== undefined && !(body instanceof FormData)) {
    init.headers['content-type'] = 'application/json';
    init.body = JSON.stringify(body);
  } else if (body instanceof FormData) {
    init.body = body;
  }
  const response = await fetch(`${BASE}${path}`, init);
  const setCookie = response.headers.get('set-cookie');
  if (setCookie) state.cookie = setCookie.split(';')[0];
  if (raw) return { response, bytes: new Uint8Array(await response.arrayBuffer()) };
  const text = await response.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text }; }
  return { response, data, text };
}

function check(name, condition, detail = '') {
  if (condition) {
    state.results.push({ ok: true, name });
    process.stdout.write(`✔ ${name}\n`);
  } else {
    failures += 1;
    state.results.push({ ok: false, name, detail });
    process.stdout.write(`✘ ${name}${detail ? ` — ${detail}` : ''}\n`);
  }
}

const isPdf = (bytes) => bytes.length > 800 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;
const isZip = (bytes) => bytes.length > 400 && bytes[0] === 0x50 && bytes[1] === 0x4b;

const COLLECTIONS = [
  'gg_letters_v1', 'gg_contracts_v1', 'gg_tasks_v1', 'gg_documents_v1', 'gg_employees_v1',
  'gg_purchases_v1', 'gg_meetings_v1', 'gg_forms_v1', 'gg_assets_v1', 'gg_lims_samples_v1',
  'gg_lims_specs_v1', 'gg_support_v1', 'gg_workflows_v1', 'gg_projects_v1', 'gg_warehouse_v1',
  'gg_visitors_v1', 'gg_suppliers_v1', 'gg_servicedesk_v1', 'gg_risk_v1', 'gg_reports_v1',
  'gg_performance_v1', 'gg_org_units_v1', 'gg_missions_v1', 'gg_licenses_v1', 'gg_leaves_v1',
  'gg_knowledge_v1', 'gg_hse_v1', 'gg_fleet_v1', 'gg_feedback_v1', 'gg_factories_v1',
  'gg_esign_v1', 'gg_crm_v1', 'gg_cmms_v1', 'gg_budget_v1', 'gg_bcm_v1',
  'gg_settings_v1', 'gg_backups_v1', 'gg_backup_config_v1', 'gg_quality_v1',
];

const ROUTES = [
  '/', '/login', '/dashboard/factory', '/dashboard/ceo', '/dashboard/sector/agri',
  '/dashboard/sector/livestock', '/cartable', '/letters', '/secretariat', '/documents',
  '/hr', '/meetings', '/tasks', '/contracts', '/procurement', '/assets', '/support',
  '/notifications', '/search', '/ai', '/ai/hub', '/workflows', '/reports', '/forms',
  '/backup', '/system', '/users', '/settings', '/appearance', '/audit', '/analytics',
  '/integrations', '/training', '/roadmap', '/org', '/quality', '/maintenance',
  '/suppliers', '/warehouse', '/fleet', '/performance', '/crm', '/servicedesk', '/hse',
  '/projects', '/budget', '/risk', '/knowledge', '/licenses', '/visitors', '/bcm',
  '/feedback', '/esign', '/batch-trace', '/weighbridge', '/supplier-scorecard',
  '/expiry', '/milk-intake', '/cold-chain', '/recall', '/insights', '/scan', '/verify',
];

const SAMPLE_FORM = {
  id: 'health-smoke-form',
  name: 'فرم آزمون سلامت',
  type: 'purchase',
  status: 'published',
  formVersion: 1,
  createdAt: '2026-01-01T00:00:00.000Z',
  fields: [
    { label: 'عنوان درخواست', type: 'text', width: 'full', required: true, validation: { minLength: 3, maxLength: 100 } },
    { label: 'مبلغ', type: 'amount', width: 'half', required: true, validation: { min: 1000, max: 9999999 } },
    { label: 'توضیحات', type: 'textarea', width: 'full', required: false },
    { label: 'نوع خرید', type: 'select', width: 'third', required: true, options: ['کالا', 'خدمات'] },
  ],
};

async function main() {
  process.stdout.write(`\n— آزمون سلامت ${BASE} —\n\n`);

  /* ------------------------------ عمومی ------------------------------ */
  {
    const { response, data } = await call('/api/health');
    check('GET /api/health → 200', response.status === 200 && data?.status === 'ok', `status=${response.status}`);
  }
  for (const [path, needle] of [
    ['/', '<div id="root">'],
    ['/manifest.webmanifest', '"start_url"'],
    ['/sw.js', 'addEventListener'],
    ['/favicon.svg', '<svg'],
    ['/brand/icon-192.png', null],
  ]) {
    const { response, text } = await call(path);
    const ok = response.status === 200 && (needle === null || String(text).includes(needle));
    check(`فایل ثابت ${path} سرو می‌شود`, ok, `status=${response.status}`);
  }
  {
    const { response, text } = await call('/cartable');
    check('مسیر داخلی SPA به index.html می‌رسد', response.status === 200 && String(text).includes('<div id="root">'), `status=${response.status}`);
  }
  {
    // همهٔ مسیرهای ثابت اپلیکیشن باید پوستهٔ SPA را سرو کنند
    const broken = [];
    for (const route of ROUTES) {
      const { response, text } = await call(route);
      if (response.status !== 200 || !String(text).includes('<div id="root">')) {
        broken.push(`${route} (${response.status})`);
      }
    }
    check(`همهٔ ${ROUTES.length} مسیر اپلیکیشن سالم است`, broken.length === 0, broken.join('، '));
  }
  {
    const { response } = await call('/api/entities/gg_letters_v1', { csrf: false, cookie: '' });
    check('دسترسی بدون ورود مسدود می‌شود (401)', response.status === 401, `status=${response.status}`);
  }
  {
    const { response } = await call('/api/nope-unknown', { cookie: '' });
    check('مسیر ناشناخته بدون ورود مسدود می‌شود', response.status === 401, `status=${response.status}`);
  }
  {
    const { response } = await call('/api/v1/gg_letters_v1', { cookie: '', csrf: false });
    check('API یکپارچه بدون توکن رد می‌شود (401)', response.status === 401, `status=${response.status}`);
  }
  {
    const { response } = await call('/api/auth/login', {
      method: 'POST', csrf: false, cookie: '',
      body: { email: ADMIN_EMAIL, password: 'definitely-wrong-password' },
    });
    check('ورود با رمز اشتباه رد می‌شود (401)', response.status === 401, `status=${response.status}`);
  }

  /* ------------------------------ ورود ------------------------------ */
  {
    const { response, data } = await call('/api/auth/login', {
      method: 'POST', csrf: false, cookie: '',
      body: { email: ADMIN_EMAIL, password: adminPassword() },
    });
    const ok = response.status === 200 && (data?.user?.email === ADMIN_EMAIL || data?.mfaRequired === true);
    check('ورود مدیر سامانه', ok, `status=${response.status}`);
    if (!ok) {
      process.stdout.write('\nورود ناموفق بود؛ بقیهٔ بررسی‌ها انجام نمی‌شود.\n');
      return;
    }
    if (data?.mfaRequired) {
      process.stdout.write('MFA برای این حساب فعال است و آزمون خودکار متوقف شد.\n');
      return;
    }
  }
  {
    const { response, data } = await call('/api/auth/me');
    check('GET /api/auth/me → حساب جاری', response.status === 200 && Boolean(data?.user?.id), `status=${response.status}`);
  }
  {
    const { response } = await call('/api/entities/gg_letters_v1', { method: 'PUT', csrf: false, body: { items: [] } });
    check('درخواست بدون هدر CSRF رد می‌شود (403)', response.status === 403, `status=${response.status}`);
  }

  /* --------------------------- همهٔ مجموعه‌ها --------------------------- */
  for (const collection of COLLECTIONS) {
    const { response, data } = await call(`/api/entities/${collection}`);
    check(`GET /api/entities/${collection}`,
      response.status === 200 && Array.isArray(data?.items) && typeof data?.initialized === 'boolean',
      `status=${response.status}`);
  }

  /* ------------------------------ CRUD ------------------------------ */
  const scratch = 'gg_health_smoke_v1';
  let scratchVersion = 0;
  {
    const { response, data } = await call(`/api/entities/${scratch}`, {
      method: 'PUT',
      body: { items: [
        { id: 'hs-1', title: 'رکورد آزمون سلامت', factoryId: 'golden', amount: 1200 },
        { id: 'hs-2', title: 'رکورد دوم آزمون', factoryId: 'golden', amount: 3400 },
      ] },
    });
    check('ایجاد رکورد در مجموعهٔ آزمون',
      response.status === 200 && data?.applied?.created >= 1, `status=${response.status}`);
  }
  {
    const { data } = await call(`/api/entities/${scratch}`);
    const item = data?.items?.find((row) => row.id === 'hs-1');
    scratchVersion = Number(item?._version ?? 0);
    check('خواندن رکوردهای ایجادشده', Boolean(item) && item.title === 'رکورد آزمون سلامت');
  }
  {
    const { response } = await call(`/api/entities/${scratch}`, {
      method: 'PUT',
      body: { items: [{ id: 'hs-1', title: 'نسخهٔ قدیمی', factoryId: 'golden' }], versions: { 'hs-1': 999 } },
    });
    check('تعارض نسخه تشخیص داده می‌شود (409)', response.status === 409, `status=${response.status}`);
  }
  {
    const { response, data } = await call(`/api/entities/${scratch}`, {
      method: 'PUT',
      body: {
        items: [
          { id: 'hs-1', title: 'رکورد ویرایش‌شده', factoryId: 'golden', amount: 1500 },
          { id: 'hs-2', title: 'رکورد دوم آزمون', factoryId: 'golden', amount: 3400 },
        ],
        versions: { 'hs-1': scratchVersion },
      },
    });
    check('ویرایش رکورد با نسخهٔ درست', response.status === 200 && (data?.applied?.updated ?? 0) >= 1, `status=${response.status}`);
  }
  {
    const { response } = await call(`/api/entities/${scratch}/hs-2`, { method: 'DELETE' });
    check('حذف رکورد', response.status === 200, `status=${response.status}`);
  }
  {
    const { data } = await call(`/api/entities/${scratch}`);
    check('رکورد حذف‌شده از فهرست حذف می‌شود', !(data?.items || []).some((row) => row.id === 'hs-2'));
  }

  /* --------------------------- خروجی‌های فرم --------------------------- */
  {
    const { response } = await call('/api/entities/gg_forms_v1', { method: 'PUT', body: { items: [SAMPLE_FORM] } });
    check('ذخیرهٔ فرم نمونه برای آزمون خروجی', response.status === 200, `status=${response.status}`);
  }
  for (const [format, validate] of [
    ['pdf', isPdf],
    ['docx', isZip],
    ['xlsx', isZip],
  ]) {
    const { response, bytes } = await call(`/api/export?id=${SAMPLE_FORM.id}&format=${format}`, { raw: true });
    check(`خروجی ${format.toUpperCase()} فرم`, response.status === 200 && validate(bytes), `status=${response.status} bytes=${bytes.length}`);
  }
  {
    const { response, bytes } = await call(`/api/export?id=${SAMPLE_FORM.id}&format=csv`, { raw: true });
    const text = new TextDecoder().decode(bytes);
    check('خروجی CSV فرم', response.status === 200 && text.includes('عنوان درخواست'), `status=${response.status}`);
  }
  {
    const columns = encodeURIComponent(JSON.stringify([{ key: 'name', label: 'نام فرم' }, { key: 'status', label: 'وضعیت' }]));
    const { response, bytes } = await call(`/api/records-export?collection=gg_forms_v1&title=${encodeURIComponent('گزارش فرم‌ها')}&columns=${columns}`, { raw: true });
    check('گزارش PDF رسمی فهرست رکوردها', response.status === 200 && isPdf(bytes), `status=${response.status}`);
  }

  /* ------------------------------ داشبورد ------------------------------ */
  {
    const { response, data } = await call('/api/kpis');
    check('GET /api/kpis', response.status === 200 && typeof data?.total?.letters === 'number', `status=${response.status}`);
  }
  {
    const { response, data } = await call('/api/kpis?company=golden');
    check('GET /api/kpis با محدودهٔ کارخانه', response.status === 200 && Boolean(data?.total), `status=${response.status}`);
  }
  {
    const { response, data } = await call('/api/search?q=' + encodeURIComponent('آزمون'));
    check('جست‌وجوی سراسری', response.status === 200 && Array.isArray(data?.results), `status=${response.status}`);
  }

  /* ------------------------------- کارتابل ------------------------------- */
  {
    const { response, data } = await call('/api/tasks');
    check('GET /api/tasks', response.status === 200 && Array.isArray(data?.items), `status=${response.status}`);
  }
  {
    const { response, data } = await call('/api/instances');
    check('GET /api/instances', response.status === 200 && Array.isArray(data?.items), `status=${response.status}`);
  }
  {
    const { response } = await call('/api/tasks/escalate', { method: 'POST', body: {} });
    check('POST /api/tasks/escalate', response.status === 200, `status=${response.status}`);
  }
  {
    await call('/api/entities/gg_workflows_v1', {
      method: 'PUT',
      body: { items: [{ id: 'health-smoke-wf', name: 'گردش آزمون', steps: ['مدیر مالی', 'مدیرعامل گروه'], enabled: true }] },
    });
    const { response, data } = await call('/api/workflows/health-smoke-wf/start', {
      method: 'POST',
      body: { subject: 'گردش آزمون سلامت', data: { note: 'آزمون' } },
    });
    check('شروع گردش کار', response.status === 200 && Boolean(data?.instanceId), `status=${response.status}`);
  }
  {
    const { response: missing } = await call('/api/workflows/no-such-workflow/start', {
      method: 'POST', body: { subject: 'گردش ناموجود' },
    });
    check('گردش کار ناموجود → 404', missing.status === 404, `status=${missing.status}`);
  }
  {
    const { response, data } = await call('/api/approvals/start', {
      method: 'POST',
      body: { collection: scratch, recordId: 'hs-1', subject: 'تأیید آزمون', steps: ['مدیر مالی', 'مدیرعامل گروه'] },
    });
    check('شروع تأیید چندمرحله‌ای', response.status === 200 && Boolean(data?.instanceId), `status=${response.status}`);
  }

  /* ------------------------------ گزارش‌ها ------------------------------ */
  {
    const { response, data } = await call('/api/audit?limit=5');
    check('GET /api/audit', response.status === 200 && Array.isArray(data?.items), `status=${response.status}`);
  }
  {
    const { response, bytes } = await call('/api/audit.csv', { raw: true });
    check('GET /api/audit.csv', response.status === 200 && bytes.length > 10, `status=${response.status}`);
  }

  /* ---------------------------- تنظیمات و ظاهر ---------------------------- */
  {
    const { response, data } = await call('/api/settings');
    check('GET /api/settings', response.status === 200 && typeof data?.settings === 'object', `status=${response.status}`);
  }
  {
    const current = (await call('/api/settings')).data?.settings ?? {};
    const { response } = await call('/api/settings', { method: 'PUT', body: { settings: current } });
    check('PUT /api/settings', response.status === 200, `status=${response.status}`);
  }
  {
    const { response, data } = await call('/api/integrations/status');
    check('GET /api/integrations/status', response.status === 200 && Array.isArray(data?.items), `status=${response.status}`);
  }
  {
    const { response, data } = await call('/api/insights/alerts');
    check('GET /api/insights/alerts', response.status === 200 && Array.isArray(data?.items), `status=${response.status}`);
  }
  {
    const { response, data } = await call('/api/preferences');
    check('GET /api/preferences', response.status === 200 && 'state' in (data || {}), `status=${response.status}`);
  }
  {
    const { response, data } = await call('/api/preferences/org');
    check('GET /api/preferences/org', response.status === 200 && Boolean(data?.policy), `status=${response.status}`);
  }

  /* ------------------------------- اعلان‌ها ------------------------------- */
  {
    const { response, data } = await call('/api/notifications');
    check('GET /api/notifications', response.status === 200 && Array.isArray(data?.items), `status=${response.status}`);
  }
  {
    const { response } = await call('/api/notifications/read', { method: 'POST', body: { all: true } });
    check('POST /api/notifications/read', response.status === 200, `status=${response.status}`);
  }
  {
    const { response } = await call('/api/push/vapid-public-key');
    check('GET /api/push/vapid-public-key', response.status === 200, `status=${response.status}`);
  }

  /* ------------------------------ آموزش ------------------------------ */
  {
    const { response, data } = await call('/api/training');
    check('GET /api/training', response.status === 200 && Array.isArray(data?.progress), `status=${response.status}`);
  }
  {
    const { response } = await call('/api/training/progress', { method: 'POST', body: { key: '/forms', status: 'completed' } });
    check('POST /api/training/progress', response.status === 200, `status=${response.status}`);
  }
  {
    const { response } = await call('/api/training/progress', { method: 'POST', body: { key: '/forms', reset: true } });
    check('بازنشانی پیشرفت آموزش', response.status === 200, `status=${response.status}`);
  }
  {
    const { response, data } = await call('/api/training/admin/progress');
    check('GET /api/training/admin/progress', response.status === 200 && Array.isArray(data?.items), `status=${response.status}`);
  }

  /* --------------------------- پشتیبان و ادغام --------------------------- */
  let backupId = '';
  {
    const { response, data } = await call('/api/backup', { method: 'POST', body: {} });
    backupId = String(data?.id ?? '');
    check('ساخت پشتیبان رمزنگاری‌شده', response.status === 200 && Boolean(backupId), `status=${response.status}`);
  }
  {
    const { response, data } = await call('/api/backups');
    check('GET /api/backups', response.status === 200 && Array.isArray(data?.items), `status=${response.status}`);
  }
  if (backupId) {
    const { response, bytes } = await call(`/api/backups/${backupId}/download`, { raw: true });
    check('دانلود فایل پشتیبان', response.status === 200 && bytes.length > 100, `status=${response.status} bytes=${bytes.length}`);
  }
  {
    const { response } = await call('/api/import', {
      method: 'POST',
      body: { collection: scratch, items: [{ id: 'hs-import', title: 'رکورد واردشده', factoryId: 'golden' }], mode: 'merge' },
    });
    check('POST /api/import', response.status === 200, `status=${response.status}`);
  }
  if (backupId) {
    const { response } = await call(`/api/backups/${backupId}`, { method: 'DELETE' });
    check('حذف پشتیبان', response.status === 200, `status=${response.status}`);
  }

  /* ------------------------------ کاربران ------------------------------ */
  {
    const { response, data } = await call('/api/admin/accounts');
    check('GET /api/admin/accounts', response.status === 200 && Array.isArray(data?.items), `status=${response.status}`);
  }
  {
    const { response, data } = await call('/api/admin/accounts', {
      method: 'POST',
      // ایمیل یکتا تا اجرای دوباره روی همان پایگاه‌داده به تعارض 409 نخورد
      body: { name: 'کاربر آزمون سلامت', email: `health-smoke+${Date.now()}@goldengroup.ir`, role: 'کارشناس', companies: ['golden'], password: 'Health@Smoke1404' },
    });
    check('ایجاد حساب کاربری', response.status === 200 && Boolean(data?.id), `status=${response.status}`);
    const id = data?.id;
    if (id) {
      const { response: updateResponse } = await call(`/api/admin/accounts/${id}`, {
        method: 'PUT', body: { status: 'inactive' },
      });
      check('ویرایش حساب کاربری', updateResponse.status === 200, `status=${updateResponse.status}`);
      const { response: removeResponse } = await call(`/api/admin/accounts/${id}`, { method: 'DELETE' });
      check('حذف حساب کاربری', removeResponse.status === 200, `status=${removeResponse.status}`);
    }
  }
  {
    const { response } = await call('/api/admin/accounts', {
      method: 'POST', body: { name: 'کاربر تکراری', email: ADMIN_EMAIL },
    });
    check('ایمیل تکراری رد می‌شود', response.status === 409 || response.status === 400, `status=${response.status}`);
  }

  /* ----------------------------- یکپارچگی ----------------------------- */
  let tokenId = '';
  let apiToken = '';
  {
    const { response, data } = await call('/api/integrations/tokens', { method: 'POST', body: { name: 'توکن آزمون' } });
    tokenId = String(data?.id ?? '');
    apiToken = String(data?.token ?? '');
    check('ساخت توکن یکپارچگی', response.status === 200 && Boolean(apiToken), `status=${response.status}`);
  }
  {
    const { response, data } = await call('/api/integrations/tokens');
    check('GET /api/integrations/tokens', response.status === 200 && Array.isArray(data?.items), `status=${response.status}`);
  }
  if (apiToken) {
    const { response, data } = await call('/api/v1/gg_letters_v1', {
      cookie: '', csrf: false, headers: { authorization: `Bearer ${apiToken}` },
    });
    check('API یکپارچه با توکن', response.status === 200 && Array.isArray(data?.items), `status=${response.status}`);
  }
  if (apiToken) {
    const { response, data } = await call('/api/v1/gg_health_smoke_v1', {
      method: 'POST', cookie: '', csrf: false, headers: { authorization: `Bearer ${apiToken}` },
      body: { items: [{ id: 'ext-1', title: 'رکورد سامانهٔ بیرونی', factoryId: 'golden' }] },
    });
    check('ثبت رکورد از سامانهٔ بیرونی با توکن', response.status === 200 && data?.accepted >= 1, `status=${response.status}`);
  }
  if (tokenId) {
    const { response } = await call(`/api/integrations/tokens/${tokenId}`, { method: 'DELETE' });
    check('حذف توکن یکپارچگی', response.status === 200, `status=${response.status}`);
  }
  {
    const { response, data } = await call('/api/outbox');
    check('GET /api/outbox', response.status === 200 && Array.isArray(data?.items), `status=${response.status}`);
  }
  {
    const { response } = await call('/api/outbox', {
      method: 'POST', body: { channel: 'email', recipient: 'health-smoke@example.com', subject: 'آزمون', body: 'متن آزمون' },
    });
    check('صف پیام خروجی', response.status === 200, `status=${response.status}`);
  }

  /* ------------------------------- امضا ------------------------------- */
  let signatureCode = '';
  {
    const { response, data } = await call('/api/signatures', {
      method: 'POST', body: { collection: scratch, recordId: 'hs-1', title: 'امضای آزمون' },
    });
    signatureCode = String(data?.signature?.code ?? '');
    check('ثبت امضای الکترونیکی', response.status === 200 && Boolean(signatureCode), `status=${response.status}`);
  }
  {
    const { response, data } = await call('/api/signatures');
    check('GET /api/signatures', response.status === 200 && Array.isArray(data?.items), `status=${response.status}`);
  }
  if (signatureCode) {
    const { response, data } = await call(`/api/verify/${signatureCode}`, { cookie: '', csrf: false });
    check('صفحهٔ استعلام امضا (عمومی)', response.status === 200 && data?.verified === true, `status=${response.status}`);
  }

  /* ------------------------------ شماره‌گذاری ------------------------------ */
  {
    const { response, data } = await call('/api/lims/next-code', { method: 'POST', body: {} });
    check('کد یکتای نمونهٔ آزمایشگاه', response.status === 200 && Boolean(data?.code), `status=${response.status}`);
  }
  {
    const { response, data } = await call('/api/serials/next', { method: 'POST', body: { name: 'letters' } });
    check('شماره‌گذاری خودکار نامه', response.status === 200 && Boolean(data?.number), `status=${response.status}`);
  }

  /* ------------------------------- فایل ------------------------------- */
  let fileId = '';
  {
    const form = new FormData();
    form.append('file', new Blob([new TextEncoder().encode('سلام گلدن گروپ')], { type: 'text/plain' }), 'smoke.txt');
    const { response, data } = await call('/api/files', { method: 'POST', body: form });
    fileId = String(data?.file?.id ?? '');
    check('بارگذاری فایل در R2', response.status === 200 && Boolean(fileId), `status=${response.status}`);
  }
  if (fileId) {
    const { response, bytes } = await call(`/api/files/${fileId}`, { raw: true });
    check('دانلود فایل بارگذاری‌شده', response.status === 200 && bytes.length > 0, `status=${response.status}`);
  }

  /* ------------------------------- هوش مصنوعی ------------------------------- */
  {
    const { response, data } = await call('/api/ai/status');
    check('GET /api/ai/status', response.status === 200 && typeof data?.configured === 'boolean', `status=${response.status}`);
  }

  /* ------------------------------ نمایندگی ------------------------------ */
  {
    const { response, data } = await call('/api/delegations');
    check('GET /api/delegations', response.status === 200 && Array.isArray(data?.items), `status=${response.status}`);
  }

  /* ------------------------------ خروج ------------------------------ */
  {
    const { response } = await call('/api/nope-unknown');
    check('مسیر ناشناختهٔ API با ورود → 404', response.status === 404, `status=${response.status}`);
  }
  {
    const { response } = await call('/api/auth/logout', { method: 'POST', body: {} });
    check('خروج از حساب', response.status === 200, `status=${response.status}`);
  }
  {
    const { response } = await call('/api/auth/me');
    check('پس از خروج، نشست باطل است (401)', response.status === 401, `status=${response.status}`);
  }
}

main()
  .catch((error) => {
    failures += 1;
    process.stdout.write(`\n✘ خطای غیرمنتظره در آزمون: ${error?.message || error}\n`);
  })
  .finally(() => {
    const total = state.results.length;
    process.stdout.write(`\n${failures === 0 ? 'همهٔ بررسی‌ها موفق بود' : 'بررسی ناموفق وجود دارد'}: ${total - failures}/${total}\n`);
    process.exit(failures === 0 ? 0 : 1);
  });
