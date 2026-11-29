import { SCHEMA_STATEMENTS } from './schema.js';
import {
  json, fail, ok, nowIso, newId, normalizeEmail, can, isAdmin, canAudit,
  companyOf, inCompanyScope, visibleRecord, slaDueAt, isOverdue, escalationLevel,
  sha256, verificationCode, hashPassword, verifyPassword, randomToken,
  sanitizeData, toCsv, clientIp, maskEmail, ADMIN_ROLES, ALL_PERMISSIONS,
} from './util.js';

const SESSION_COOKIE = 'gg_sid';
const SESSION_HOURS = 12;
const MAX_ITEMS = 2000;

const ROLE_PERMISSIONS = {
  'مدیرعامل گروه': ALL_PERMISSIONS,
  'مدیر ارشد': ALL_PERMISSIONS,
  'مدیر کارخانه': ['مشاهده', 'ایجاد', 'ویرایش', 'تأیید', 'رد', 'ارجاع', 'دانلود', 'چاپ'],
  'مدیر واحد': ['مشاهده', 'ایجاد', 'ویرایش', 'ارجاع', 'چاپ'],
  'مدیر اداری': ['مشاهده', 'ایجاد', 'ویرایش', 'تأیید', 'ارجاع', 'چاپ'],
  'مدیر منابع انسانی': ['مشاهده', 'ایجاد', 'ویرایش', 'تأیید', 'خروجی گرفتن'],
  'مدیر مالی': ['مشاهده', 'تأیید', 'رد', 'خروجی گرفتن', 'چاپ'],
  'مدیر IT': ['مشاهده', 'ایجاد', 'ویرایش', 'حذف', 'مدیریت دسترسی'],
  'کارشناس': ['مشاهده', 'ایجاد', 'ویرایش'],
  'دبیرخانه': ['مشاهده', 'ایجاد', 'ارجاع', 'چاپ', 'دانلود'],
  'کارمند': ['مشاهده', 'ایجاد'],
  'حسابرس': ['مشاهده', 'دانلود', 'خروجی گرفتن'],
  'مدیر امنیت': ['مشاهده', 'مدیریت دسترسی', 'حذف'],
  'مدیر سامانه': ALL_PERMISSIONS,
};

const SEED_ACCOUNTS = [
  ['علی رضایی', 'admin@goldengroup.ir', 'مدیرعامل گروه', ['*']],
  ['مریم احمدی', 'm.ahmadi@goldengroup.ir', 'مدیر منابع انسانی', ['group']],
  ['حسین کریمی', 'h.karimi@goldengroup.ir', 'مدیر کارخانه', ['golden']],
  ['سارا موسوی', 's.mousavi@goldengroup.ir', 'مدیر مالی', ['group']],
  ['محمد نوری', 'm.nouri@goldengroup.ir', 'کارشناس', ['bamze']],
  ['فاطمه محمدی', 'f.mohammadi@goldengroup.ir', 'کارشناس', ['dairy']],
  ['رضا شریفی', 'r.sharifi@goldengroup.ir', 'دبیرخانه', ['group']],
  ['امیر حسینی', 'a.hosseini@goldengroup.ir', 'مدیر IT', ['group']],
];

const DEFAULT_PASSWORD = 'Golden@1403';
const ORG_ID = 'org-golden';

let schemaReady = false;

async function ensureSchema(env) {
  if (schemaReady) return;
  await env.DB.batch(SCHEMA_STATEMENTS.map((sql) => env.DB.prepare(sql)));
  const seeded = await env.DB.prepare(`SELECT value FROM meta WHERE key = 'seeded_v2'`).first();
  if (!seeded) {
    const t = nowIso();
    await env.DB.prepare(`INSERT OR IGNORE INTO orgs (id, name, created_at) VALUES (?, ?, ?)`)
      .bind(ORG_ID, 'گروه صنعتی GOLDEN GROUP', t).run();
    const passwordHash = await hashPassword(DEFAULT_PASSWORD);
    for (const [name, email, role, companies] of SEED_ACCOUNTS) {
      await env.DB.prepare(
        `INSERT OR IGNORE INTO accounts (id, org_id, email, name, role, permissions, companies, status, password_hash, must_change, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?, 1, ?, ?)`,
      ).bind(
        `acc-${normalizeEmail(email).split('@')[0].replace(/[^a-z0-9]/g, '')}`,
        ORG_ID, normalizeEmail(email), name, role,
        JSON.stringify(ROLE_PERMISSIONS[role] ?? ['مشاهده']), JSON.stringify(companies),
        passwordHash, t, t,
      ).run();
    }
    await env.DB.prepare(`INSERT OR IGNORE INTO settings (org_id, key, value, updated_at) VALUES (?, 'sla_hours', '48', ?)`)
      .bind(ORG_ID, t).run();
    await env.DB.prepare(`INSERT OR REPLACE INTO meta (key, value) VALUES ('seeded_v2', ?)`).bind(t).run();
  }
  schemaReady = true;
}

/* ---------------------------------- auth --------------------------------- */

const parseCookies = (request) => {
  const header = request.headers.get('cookie') || '';
  const out = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
};

const publicAccount = (row) => ({
  id: row.id, name: row.name, email: row.email, role: row.role,
  permissions: safeJson(row.permissions, []), companies: safeJson(row.companies, []),
  status: row.status, orgId: row.org_id,
  mustChangePassword: !!row.must_change,
});

function safeJson(value, fallback) {
  try { return JSON.parse(value); } catch { return fallback; }
}

async function currentSession(request, env) {
  const token = parseCookies(request)[SESSION_COOKIE];
  if (!token) return null;
  const row = await env.DB.prepare(
    `SELECT s.token, s.expires_at, a.* FROM sessions s JOIN accounts a ON a.id = s.account_id WHERE s.token = ?`,
  ).bind(token).first();
  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    await env.DB.prepare('DELETE FROM sessions WHERE token = ?').bind(token).run();
    return null;
  }
  return { token, account: publicAccount(row) };
}

const wantsSecureCookie = (url) => url.protocol === 'https:';

function sessionCookie(token, url) {
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Strict; Max-Age=${SESSION_HOURS * 3600}${wantsSecureCookie(url) ? '; Secure' : ''}`;
}

function clearCookie() {
  return `${SESSION_COOKIE}=; HttpOnly; Path=/; SameSite=Strict; Max-Age=0`;
}

/**
 * محافظت CSRF: هدر سفارشی که مرورگرهای بیرونی بدون پیش‌پرواز CORS نمی‌توانند بفرستند
 * به‌همراه کوکی SameSite=Strict. مقایسه Host به‌دلیل پروکسی معکوس انجام نمی‌شود.
 */
function csrfOk(request) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return true;
  return request.headers.get('x-gg-csrf') === '1';
}

async function requireAccount(request, env) {
  const session = await currentSession(request, env);
  if (!session) throw fail('برای ادامه باید وارد سامانه شوید.', 401, 'unauthorized');
  if (session.account.status !== 'active') throw fail('حساب کاربری شما غیرفعال است.', 403, 'inactive');
  return session.account;
}

async function audit(env, account, action, collection, recordId, summary, before, after, ip) {
  await env.DB.prepare(
    `INSERT INTO audit_log (org_id, account_id, account_name, collection, record_id, action, summary, before_json, after_json, ip, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(
    ORG_ID, account?.id ?? null, account?.name ?? 'سیستم', collection ?? null, recordId ?? null,
    action, summary ?? null,
    before ? JSON.stringify(before).slice(0, 20_000) : null,
    after ? JSON.stringify(after).slice(0, 20_000) : null,
    ip ?? null, nowIso(),
  ).run();
}

async function notify(env, accountId, title, message, type = 'info', link = null) {
  const id = newId('nt-');
  await env.DB.prepare(
    `INSERT INTO notifications (id, org_id, account_id, title, message, type, read, link, channel, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?, 'inapp', 'sent', ?)`,
  ).bind(id, ORG_ID, accountId, title, message, type, link, nowIso()).run();
  return id;
}

async function getSetting(env, key, fallback) {
  const row = await env.DB.prepare('SELECT value FROM settings WHERE org_id = ? AND key = ?').bind(ORG_ID, key).first();
  return row ? row.value : fallback;
}

async function setSetting(env, key, value) {
  await env.DB.prepare(
    `INSERT INTO settings (org_id, key, value, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(org_id, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
  ).bind(ORG_ID, key, String(value), nowIso()).run();
}

/* -------------------------------- records -------------------------------- */

const recordRow = (row) => ({
  ...(safeJson(row.data, {}) || {}),
  id: row.id,
  _version: row.version,
  _updatedAt: row.updated_at,
  _updatedBy: row.updated_by,
});

async function loadRecords(env, collection, account) {
  const { results } = await env.DB.prepare(
    'SELECT id, data, version, updated_at, updated_by FROM records WHERE org_id = ? AND collection = ? AND deleted_at IS NULL ORDER BY updated_at DESC',
  ).bind(ORG_ID, collection).all();
  return (results || []).map(recordRow).filter((r) => visibleRecord(account, r));
}

const recordTitle = (data) =>
  data?.name ?? data?.title ?? data?.subject ?? data?.number ?? data?.letterNumber ?? data?.fullName ?? data?.id ?? '';

async function writeCollection(request, env, account, collection) {
  if (collection === 'gg_users_v1' && !isAdmin(account)) {
    return fail('مدیریت کاربران فقط از طریق بخش کاربران امکان‌پذیر است.', 403);
  }
  const body = await request.json().catch(() => null);
  const items = body && Array.isArray(body.items) ? body.items : null;
  if (!items) return fail('ساختار داده نامعتبر است (items لازم است).', 400);
  if (items.length > MAX_ITEMS) return fail('تعداد رکوردها بیش از حد مجاز است.', 413);

  const { results: existingRows } = await env.DB.prepare(
    'SELECT id, data, version FROM records WHERE org_id = ? AND collection = ? AND deleted_at IS NULL',
  ).bind(ORG_ID, collection).all();
  const existing = new Map((existingRows || []).map((r) => [r.id, r]));

  const incoming = new Map();
  for (const raw of items) {
    const clean = sanitizeData(raw);
    if (!clean || typeof clean !== 'object') continue;
    const id = String(clean.id ?? newId('r-'));
    clean.id = id;
    incoming.set(id, clean);
  }

  // یکتایی شماره نامه در مجموعه نامه‌ها
  if (collection === 'gg_letters_v1') {
    const seen = new Map();
    for (const item of incoming.values()) {
      const num = String(item.number ?? item.letterNumber ?? '').trim();
      if (!num) continue;
      if (seen.has(num)) return fail(`شماره نامه «${num}» تکراری است.`, 409, 'duplicate_number');
      seen.set(num, item.id);
    }
  }

  const ip = clientIp(request);
  const statements = [];
  const audits = [];
  let created = 0, updated = 0, deleted = 0;
  const now = nowIso();

  for (const [id, data] of incoming) {
    const before = existing.get(id);
    const company = companyOf(data);
    if (!before && !can(account, 'ایجاد')) return fail('مجوز ایجاد رکورد جدید را ندارید.', 403);
    if (before && !can(account, 'ویرایش')) return fail('مجوز ویرایش این بخش را ندارید.', 403);
    if (company && !inCompanyScope(account, company)) return fail('این رکورد مربوط به کارخانه‌ای است که به آن دسترسی ندارید.', 403);

    const beforeData = before ? safeJson(before.data, {}) : null;
    if (before && JSON.stringify(beforeData) === JSON.stringify(data)) continue;

    statements.push(env.DB.prepare(
      `INSERT INTO records (org_id, collection, id, data, company, version, created_at, updated_at, created_by, updated_by, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)
       ON CONFLICT(org_id, collection, id) DO UPDATE SET data = excluded.data, company = excluded.company,
         version = records.version + 1, updated_at = excluded.updated_at, updated_by = excluded.updated_by, deleted_at = NULL`,
    ).bind(ORG_ID, collection, id, JSON.stringify(data), company, 1, now, now, account.id, account.id));
    if (before) updated += 1; else created += 1;
    audits.push([before ? 'ویرایش' : 'ایجاد', id, recordTitle(data), beforeData, data]);
  }

  for (const [id, row] of existing) {
    if (incoming.has(id)) continue;
    if (!can(account, 'حذف')) continue;
    statements.push(env.DB.prepare(
      'UPDATE records SET deleted_at = ?, updated_at = ?, updated_by = ? WHERE org_id = ? AND collection = ? AND id = ?',
    ).bind(now, now, account.id, ORG_ID, collection, id));
    deleted += 1;
    audits.push(['حذف', id, recordTitle(safeJson(row.data, {})), safeJson(row.data, {}), null]);
  }

  if (statements.length) {
    for (let i = 0; i < statements.length; i += 40) {
      await env.DB.batch(statements.slice(i, i + 40));
    }
  }
  for (const [action, id, title, before, after] of audits.slice(0, 200)) {
    await audit(env, account, action, collection, id, `${action} «${title}»`, before, after, ip);
  }
  await env.DB.prepare(
    `INSERT INTO collection_meta (org_id, collection, initialized) VALUES (?, ?, 1)
     ON CONFLICT(org_id, collection) DO UPDATE SET initialized = 1`,
  ).bind(ORG_ID, collection).run();

  const itemsOut = await loadRecords(env, collection, account);
  return ok({ items: itemsOut, initialized: true, applied: { created, updated, deleted } });
}

/* ------------------------------- workflows ------------------------------- */

async function resolveAssignee(env, stepName, fallbackAccount) {
  const role = String(stepName || '').trim();
  const row = await env.DB.prepare(
    `SELECT id, name, role, email FROM accounts WHERE org_id = ? AND status = 'active' AND role = ? LIMIT 1`,
  ).bind(ORG_ID, role).first();
  if (row) return row;
  if (fallbackAccount) return { id: fallbackAccount.id, name: fallbackAccount.name, role: fallbackAccount.role };
  const admin = await env.DB.prepare(
    `SELECT id, name, role, email FROM accounts WHERE org_id = ? AND status = 'active' AND role = 'مدیرعامل گروه' LIMIT 1`,
  ).bind(ORG_ID).first();
  return admin || null;
}

async function createTask(env, instance, stepIndex, account, slaHours) {
  const steps = safeJson(instance.steps, []);
  const stepName = steps[stepIndex] ?? `مرحله ${stepIndex + 1}`;
  const assignee = await resolveAssignee(env, stepName, account);
  const id = newId('tk-');
  const createdAt = nowIso();
  const dueAt = slaDueAt(createdAt, slaHours);
  await env.DB.prepare(
    `INSERT INTO workflow_tasks (id, org_id, instance_id, step_index, step_name, assignee_role, assignee_id, status, due_at, escalated, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, 0, ?)`,
  ).bind(id, ORG_ID, instance.id, stepIndex, stepName, stepName, assignee?.id ?? null, dueAt, createdAt).run();
  if (assignee?.id) {
    await notify(env, assignee.id, 'کار جدید در کارتابل',
      `«${instance.subject}» در مرحله «${stepName}» منتظر تصمیم شماست.`, 'warning', '/cartable');
  }
  return id;
}

async function effectiveTasks(env, account) {
  const now = nowIso();
  const { results: delegations } = await env.DB.prepare(
    `SELECT * FROM delegations WHERE org_id = ? AND active = 1 AND starts_at <= ? AND ends_at >= ?`,
  ).bind(ORG_ID, now, now).all();
  const delegatedFrom = (delegations || []).filter((d) => d.to_account === account.id).map((d) => d.from_account);
  const placeholders = [account.id, ...delegatedFrom].map(() => '?').join(',');
  const { results } = await env.DB.prepare(
    `SELECT t.*, i.subject, i.workflow_name, i.status AS instance_status
     FROM workflow_tasks t JOIN workflow_instances i ON i.id = t.instance_id
     WHERE t.org_id = ? AND t.assignee_id IN (${placeholders}) AND i.status = 'running'
     ORDER BY t.created_at ASC`,
  ).bind(ORG_ID, account.id, ...delegatedFrom).all();
  return results || [];
}

/* --------------------------------- routes -------------------------------- */

async function handleApi(request, env, url) {
  const path = url.pathname.replace(/^\/api/, '') || '/';
  const method = request.method;

  if (path === '/health') {
    const accounts = await env.DB.prepare('SELECT COUNT(*) AS c FROM accounts').first();
    const records = await env.DB.prepare('SELECT COUNT(*) AS c FROM records WHERE deleted_at IS NULL').first();
    return ok({
      status: 'ok', version: 2, org: 'GOLDEN GROUP', time: nowIso(),
      accounts: accounts?.c ?? 0, records: records?.c ?? 0,
    });
  }

  // ورود
  if (path === '/auth/login' && method === 'POST') {
    const body = await request.json().catch(() => ({}));
    const email = normalizeEmail(body.email);
    const password = String(body.password ?? '');
    if (!email || !password) return fail('ایمیل و رمز عبور الزامی است.', 400);
    const ip = clientIp(request);
    const attemptKey = `${email}|${ip}`;
    const attempt = await env.DB.prepare('SELECT * FROM login_attempts WHERE key = ?').bind(attemptKey).first();
    const windowStart = attempt ? new Date(attempt.window_start).getTime() : 0;
    if (attempt && Date.now() - windowStart < 10 * 60_000 && attempt.count >= 8) {
      return fail('تلاش‌های ناموفق زیاد بوده است. ۱۰ دقیقه دیگر دوباره تلاش کنید.', 429, 'rate_limited');
    }
    const row = await env.DB.prepare('SELECT * FROM accounts WHERE email = ?').bind(email).first();
    const passwordOk = row ? await verifyPassword(password, row.password_hash) : false;
    if (!row || !passwordOk) {
      if (attempt && Date.now() - windowStart < 10 * 60_000) {
        await env.DB.prepare('UPDATE login_attempts SET count = count + 1 WHERE key = ?').bind(attemptKey).run();
      } else {
        await env.DB.prepare('INSERT OR REPLACE INTO login_attempts (key, count, window_start) VALUES (?, 1, ?)')
          .bind(attemptKey, nowIso()).run();
      }
      await audit(env, null, 'ورود ناموفق', 'auth', email, `تلاش ناموفق ورود برای ${maskEmail(email)}`, null, null, ip);
      return fail('ایمیل یا رمز عبور اشتباه است.', 401, 'invalid_credentials');
    }
    if (row.status !== 'active') return fail('حساب کاربری شما غیرفعال است.', 403, 'inactive');

    await env.DB.prepare('DELETE FROM login_attempts WHERE key = ?').bind(attemptKey).run();
    const token = randomToken();
    const expires = new Date(Date.now() + SESSION_HOURS * 3600_000).toISOString();
    await env.DB.prepare(
      'INSERT INTO sessions (token, account_id, created_at, expires_at, user_agent, ip) VALUES (?, ?, ?, ?, ?, ?)',
    ).bind(token, row.id, nowIso(), expires, request.headers.get('user-agent') || '', ip).run();
    await env.DB.prepare('UPDATE accounts SET last_login_at = ? WHERE id = ?').bind(nowIso(), row.id).run();
    await audit(env, publicAccount(row), 'ورود', 'auth', row.id, 'ورود موفق به سامانه', null, null, ip);
    return json({ ok: true, user: publicAccount(row) }, 200, {
      'set-cookie': sessionCookie(token, url),
    });
  }

  if (path === '/auth/logout' && method === 'POST') {
    const session = await currentSession(request, env);
    if (session) {
      await env.DB.prepare('DELETE FROM sessions WHERE token = ?').bind(session.token).run();
      await audit(env, session.account, 'خروج', 'auth', session.account.id, 'خروج از سامانه', null, null, clientIp(request));
    }
    return json({ ok: true }, 200, { 'set-cookie': clearCookie() });
  }

  if (path === '/auth/me' && method === 'GET') {
    const account = await requireAccount(request, env);
    return ok({ user: account, permissions: account.permissions });
  }

  if (path === '/auth/password' && method === 'POST') {
    const account = await requireAccount(request, env);
    const body = await request.json().catch(() => ({}));
    const current = String(body.currentPassword ?? '');
    const next = String(body.newPassword ?? '');
    if (next.length < 8) return fail('رمز جدید باید حداقل ۸ کاراکتر باشد.', 400);
    const row = await env.DB.prepare('SELECT password_hash FROM accounts WHERE id = ?').bind(account.id).first();
    if (!(await verifyPassword(current, row?.password_hash))) return fail('رمز فعلی صحیح نیست.', 400);
    await env.DB.prepare('UPDATE accounts SET password_hash = ?, must_change = 0, updated_at = ? WHERE id = ?')
      .bind(await hashPassword(next), nowIso(), account.id).run();
    await audit(env, account, 'تغییر رمز', 'auth', account.id, 'تغییر رمز عبور', null, null, clientIp(request));
    return ok();
  }

  if (path === '/auth/sso' && method === 'GET') {
    return fail('ورود یکپارچه سازمانی (SSO/LDAP) نیازمند تنظیمات سرویس هویت سازمان است و در این نسخه فعال نشده است.', 501, 'sso_not_configured');
  }

  if (!csrfOk(request)) return fail('درخواست نامعتبر است (CSRF).', 403, 'csrf');

  // از این پس همه مسیرها نیازمند نشست هستند
  let account;
  try {
    account = await requireAccount(request, env);
  } catch (error) {
    if (error instanceof Response) {
      if (path === '/verify' || path.startsWith('/verify/')) { /* عمومی */ } else return error;
    } else throw error;
  }

  if (path === '/settings' && method === 'GET') {
    if (!account) return fail('نیاز به ورود', 401);
    const { results } = await env.DB.prepare('SELECT key, value FROM settings WHERE org_id = ?').bind(ORG_ID).all();
    const map = {};
    for (const r of results || []) map[r.key] = r.value;
    return ok({ settings: map });
  }

  if (path === '/settings' && method === 'PUT') {
    if (!account) return fail('نیاز به ورود', 401);
    if (!isAdmin(account)) return fail('مجوز تغییر تنظیمات سازمانی را ندارید.', 403);
    const body = await request.json().catch(() => ({}));
    for (const [key, value] of Object.entries(body.settings || {})) {
      await setSetting(env, String(key).slice(0, 60), String(value).slice(0, 4000));
    }
    await audit(env, account, 'ویرایش', 'settings', null, 'تغییر تنظیمات سازمانی', null, body.settings, clientIp(request));
    return ok();
  }

  // مجموعه داده‌ها
  const entitiesMatch = path.match(/^\/entities\/([\w-]+)$/);
  if (entitiesMatch) {
    if (!account) return fail('نیاز به ورود', 401);
    const collection = entitiesMatch[1];
    if (method === 'GET') {
      const meta = await env.DB.prepare('SELECT initialized FROM collection_meta WHERE org_id = ? AND collection = ?')
        .bind(ORG_ID, collection).first();
      const items = await loadRecords(env, collection, account);
      return ok({ items, initialized: !!meta?.initialized });
    }
    if (method === 'PUT') return writeCollection(request, env, account, collection);
    return fail('متد پشتیبانی نمی‌شود.', 405);
  }

  const entityMatch = path.match(/^\/entities\/([\w-]+)\/([\w.-]+)$/);
  if (entityMatch && account) {
    const [, collection, id] = entityMatch;
    if (method === 'DELETE') {
      if (!can(account, 'حذف')) return fail('مجوز حذف ندارید.', 403);
      const row = await env.DB.prepare('SELECT data FROM records WHERE org_id = ? AND collection = ? AND id = ? AND deleted_at IS NULL')
        .bind(ORG_ID, collection, id).first();
      if (!row) return fail('رکورد یافت نشد.', 404);
      await env.DB.prepare('UPDATE records SET deleted_at = ?, updated_at = ? WHERE org_id = ? AND collection = ? AND id = ?')
        .bind(nowIso(), nowIso(), ORG_ID, collection, id).run();
      await audit(env, account, 'حذف', collection, id, `حذف «${recordTitle(safeJson(row.data, {}))}»`, safeJson(row.data, {}), null, clientIp(request));
      return ok();
    }
  }

  if (path === '/search' && method === 'GET' && account) {
    const q = String(url.searchParams.get('q') || '').trim();
    if (q.length < 2) return ok({ results: [], total: 0 });
    const like = `%${q.replace(/[%_]/g, '')}%`;
    const { results } = await env.DB.prepare(
      `SELECT collection, id, data, updated_at FROM records
       WHERE org_id = ? AND deleted_at IS NULL AND data LIKE ? ORDER BY updated_at DESC LIMIT 80`,
    ).bind(ORG_ID, like).all();
    const items = (results || []).map((r) => ({
      collection: r.collection, id: r.id, updatedAt: r.updated_at, ...safeJson(r.data, {}),
    })).filter((r) => visibleRecord(account, r));
    return ok({ results: items, total: items.length });
  }

  if (path === '/audit' && method === 'GET' && account) {
    if (!canAudit(account)) return fail('مجوز مشاهده گزارش رویدادها را ندارید.', 403);
    const limit = Math.min(500, Number(url.searchParams.get('limit')) || 100);
    const collection = url.searchParams.get('collection');
    const action = url.searchParams.get('action');
    const q = url.searchParams.get('q');
    const filters = ['org_id = ?'];
    const params = [ORG_ID];
    if (collection && collection !== 'all') { filters.push('collection = ?'); params.push(collection); }
    if (action && action !== 'all') { filters.push('action = ?'); params.push(action); }
    if (q) { filters.push('(summary LIKE ? OR account_name LIKE ?)'); params.push(`%${q}%`, `%${q}%`); }
    const { results } = await env.DB.prepare(
      `SELECT * FROM audit_log WHERE ${filters.join(' AND ')} ORDER BY id DESC LIMIT ?`,
    ).bind(...params, limit).all();
    return ok({ items: results || [] });
  }

  if (path === '/audit.csv' && method === 'GET' && account && canAudit(account)) {
    const { results } = await env.DB.prepare(
      'SELECT created_at, account_name, action, collection, summary, ip FROM audit_log WHERE org_id = ? ORDER BY id DESC LIMIT 5000',
    ).bind(ORG_ID).all();
    const csv = toCsv(['زمان', 'کاربر', 'عملیات', 'بخش', 'خلاصه', 'IP'],
      (results || []).map((r) => [r.created_at, r.account_name, r.action, r.collection, r.summary, r.ip]));
    return new Response(csv, {
      headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="audit-log.csv"', 'cache-control': 'no-store' },
    });
  }

  if (path === '/kpis' && method === 'GET' && account) {
    const from = url.searchParams.get('from');
    const { results } = await env.DB.prepare(
      'SELECT collection, data, company, updated_at FROM records WHERE org_id = ? AND deleted_at IS NULL',
    ).bind(ORG_ID).all();
    const rows = (results || []).map((r) => ({ collection: r.collection, company: r.company, updatedAt: r.updated_at, ...safeJson(r.data, {}) }))
      .filter((r) => visibleRecord(account, r));
    const by = (c) => rows.filter((r) => r.collection === c);
    const letters = by('gg_letters_v1').filter((r) => !from || String(r.date ?? '') >= from);
    const tasks = await env.DB.prepare(
      `SELECT t.*, i.subject FROM workflow_tasks t JOIN workflow_instances i ON i.id = t.instance_id
       WHERE t.org_id = ? AND i.status = 'running'`,
    ).bind(ORG_ID).all();
    const taskRows = tasks.results || [];
    const pending = taskRows.filter((t) => t.status === 'pending');
    const overdue = pending.filter((t) => isOverdue(t.due_at));
    const decided = taskRows.filter((t) => t.decided_at);
    const avgHours = decided.length
      ? Math.round(decided.reduce((s, t) => s + (new Date(t.decided_at) - new Date(t.created_at)) / 3600_000, 0) / decided.length)
      : 0;
    const companies = ['golden', 'bamze', 'dairy'];
    return ok({
      total: {
        employees: by('gg_employees_v1').length,
        letters: letters.length,
        incoming: letters.filter((l) => l.type === 'incoming').length,
        outgoing: letters.filter((l) => l.type === 'outgoing').length,
        contracts: by('gg_contracts_v1').length,
        expiringContracts: by('gg_contracts_v1').filter((c) => c.status === 'expiring').length,
        purchaseOpen: by('gg_purchases_v1').filter((p) => !['تکمیل شده', 'رد شده'].includes(p.status)).length,
        assets: by('gg_assets_v1').length,
        pendingTasks: pending.length,
        overdueTasks: overdue.length,
        avgDecisionHours: avgHours,
        delayRate: pending.length ? Math.round((overdue.length / pending.length) * 100) : 0,
        documents: by('gg_documents_v1').length,
        unreadNotifications: 0,
      },
      byCompany: companies.map((c) => ({
        company: c,
        letters: letters.filter((l) => (l.factoryId || l.company) === c).length,
        employees: by('gg_employees_v1').filter((e) => (e.factoryId || e.company) === c).length,
        contracts: by('gg_contracts_v1').filter((x) => (x.factoryId || x.company) === c).length,
        assets: by('gg_assets_v1').filter((x) => (x.factoryId || x.company) === c).length,
      })),
      lettersByStatus: Object.entries(letters.reduce((acc, l) => {
        const k = l.status || 'نامشخص'; acc[k] = (acc[k] || 0) + 1; return acc;
      }, {})).map(([name, value]) => ({ name, value })),
      overdueList: overdue.slice(0, 20).map((t) => ({
        id: t.id, subject: t.subject, step: t.step_name, dueAt: t.due_at,
        level: escalationLevel(t.due_at), assignee: t.assignee_id,
      })),
      scheduledReports: safeJson(await getSetting(env, 'report_schedule', '[]'), []),
    });
  }

  if (path === '/serials/next' && method === 'POST' && account) {
    const body = await request.json().catch(() => ({}));
    const name = String(body.name || 'letters').slice(0, 40);
    await env.DB.prepare(
      `INSERT INTO serials (org_id, name, value) VALUES (?, ?, 1)
       ON CONFLICT(org_id, name) DO UPDATE SET value = value + 1`,
    ).bind(ORG_ID, name).run();
    const row = await env.DB.prepare('SELECT value FROM serials WHERE org_id = ? AND name = ?').bind(ORG_ID, name).first();
    const width = Math.max(1, Math.min(6, Number(body.width) || 3));
    const year = String(body.year || '۱۴۰۳');
    const number = `${year}/${String(row?.value ?? 1).padStart(width, '0')}`;
    return ok({ number, value: row?.value ?? 1 });
  }

  // فایل‌ها
  if (path === '/files' && method === 'POST' && account) {
    if (!env.FILES) return fail('فضای ذخیره‌سازی فایل روی سرور فعال نشده است.', 503, 'no_storage');
    const form = await request.formData().catch(() => null);
    const file = form?.get('file');
    if (!file || typeof file === 'string') return fail('فایلی انتخاب نشده است.', 400);
    if (file.size > 15 * 1024 * 1024) return fail('حجم فایل بیش از ۱۵ مگابایت است.', 413);
    const id = newId('f-');
    const key = `${ORG_ID}/${id}`;
    await env.FILES.put(key, file.stream(), { httpMetadata: { contentType: file.type || 'application/octet-stream' } });
    await env.DB.prepare(
      `INSERT INTO files (id, org_id, name, mime, size, object_key, uploaded_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(id, ORG_ID, file.name.slice(0, 240), file.type || 'application/octet-stream', file.size, key, account.id, nowIso()).run();
    await audit(env, account, 'بارگذاری', 'files', id, `بارگذاری فایل «${file.name}»`, null, { name: file.name, size: file.size }, clientIp(request));
    return ok({ file: { id, name: file.name, size: file.size, mime: file.type, url: `/api/files/${id}` } });
  }

  const fileMatch = path.match(/^\/files\/([\w-]+)$/);
  if (fileMatch && method === 'GET' && account) {
    const row = await env.DB.prepare('SELECT * FROM files WHERE id = ? AND org_id = ? AND deleted_at IS NULL')
      .bind(fileMatch[1], ORG_ID).first();
    if (!row || !env.FILES) return fail('فایل یافت نشد.', 404);
    const object = await env.FILES.get(row.object_key);
    if (!object) return fail('فایل در فضای ذخیره‌سازی موجود نیست.', 404);
    return new Response(object.body, {
      headers: {
        'content-type': row.mime || 'application/octet-stream',
        'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(row.name)}`,
        'cache-control': 'private, max-age=300',
      },
    });
  }

  if (fileMatch && method === 'DELETE' && account) {
    if (!can(account, 'حذف')) return fail('مجوز حذف فایل ندارید.', 403);
    const row = await env.DB.prepare('SELECT * FROM files WHERE id = ? AND org_id = ?').bind(fileMatch[1], ORG_ID).first();
    if (!row) return fail('فایل یافت نشد.', 404);
    await env.DB.prepare('UPDATE files SET deleted_at = ? WHERE id = ?').bind(nowIso(), row.id).run();
    await audit(env, account, 'حذف', 'files', row.id, `حذف فایل «${row.name}»`, null, null, clientIp(request));
    return ok();
  }

  // گردش کار
  if (path === '/tasks' && method === 'GET' && account) {
    const tasks = await effectiveTasks(env, account);
    await escalateOverdue(env);
    return ok({ items: tasks.map((t) => ({ ...t, overdue: isOverdue(t.due_at), level: escalationLevel(t.due_at) })) });
  }

  if (path === '/tasks/escalate' && method === 'POST' && account) {
    const count = await escalateOverdue(env);
    return ok({ escalated: count });
  }

  const decideMatch = path.match(/^\/tasks\/([\w-]+)\/decide$/);
  if (decideMatch && method === 'POST' && account) {
    const body = await request.json().catch(() => ({}));
    const decision = body.decision === 'reject' ? 'reject' : 'approve';
    const task = await env.DB.prepare('SELECT * FROM workflow_tasks WHERE id = ? AND org_id = ?')
      .bind(decideMatch[1], ORG_ID).first();
    if (!task) return fail('کار یافت نشد.', 404);
    if (task.status !== 'pending') return fail('این کار قبلاً بررسی شده است.', 409);
    const allowed = task.assignee_id === account.id || isAdmin(account) || await isDelegate(env, task.assignee_id, account.id);
    if (!allowed) return fail('این کار به شما ارجاع نشده است.', 403);

    const instance = await env.DB.prepare('SELECT * FROM workflow_instances WHERE id = ?').bind(task.instance_id).first();
    if (!instance || instance.status !== 'running') return fail('گردش کار فعال نیست.', 409);

    const now = nowIso();
    await env.DB.prepare(
      'UPDATE workflow_tasks SET status = ?, decided_by = ?, decided_at = ?, note = ? WHERE id = ?',
    ).bind(decision === 'approve' ? 'approved' : 'rejected', account.id, now, String(body.note || '').slice(0, 2000), task.id).run();

    const slaHours = Number(await getSetting(env, 'sla_hours', '48')) || 48;
    if (decision === 'reject') {
      await env.DB.prepare('UPDATE workflow_instances SET status = ?, completed_at = ? WHERE id = ?').bind('rejected', now, instance.id).run();
      if (instance.started_by) {
        await notify(env, instance.started_by, 'گردش کار رد شد', `«${instance.subject}» در مرحله «${task.step_name}» رد شد.`, 'error', '/cartable');
      }
    } else {
      const steps = safeJson(instance.steps, []);
      const next = Number(instance.current_step) + 1;
      if (next >= steps.length) {
        await env.DB.prepare('UPDATE workflow_instances SET status = ?, completed_at = ?, current_step = ? WHERE id = ?')
          .bind('completed', now, next, instance.id).run();
        if (instance.started_by) {
          await notify(env, instance.started_by, 'گردش کار تکمیل شد', `«${instance.subject}» تمام مراحل را طی کرد.`, 'success', '/cartable');
        }
      } else {
        await env.DB.prepare('UPDATE workflow_instances SET current_step = ? WHERE id = ?').bind(next, instance.id).run();
        await createTask(env, { ...instance, steps: JSON.stringify(steps) }, next, account, slaHours);
      }
    }
    await audit(env, account, 'تأیید', 'workflow_tasks', task.id,
      `${decision === 'approve' ? 'تأیید' : 'رد'} مرحله «${task.step_name}» از «${instance.subject}»`, null, { decision, note: body.note }, clientIp(request));
    return ok({ status: decision });
  }

  const startMatch = path.match(/^\/workflows\/([\w-]+)\/start$/);
  if (startMatch && method === 'POST' && account) {
    const body = await request.json().catch(() => ({}));
    const subject = String(body.subject || '').trim();
    if (!subject) return fail('موضوع گردش کار الزامی است.', 400);
    const def = await env.DB.prepare(
      'SELECT data FROM records WHERE org_id = ? AND collection = ? AND id = ? AND deleted_at IS NULL',
    ).bind(ORG_ID, 'gg_workflows_v1', startMatch[1]).first();
    if (!def) return fail('گردش کار یافت نشد.', 404);
    const data = safeJson(def.data, {});
    const steps = Array.isArray(data.steps) ? data.steps : String(data.steps || '').split(/→|,|،/).map((s) => s.trim()).filter(Boolean);
    if (!steps.length) return fail('این گردش کار مرحله‌ای ندارد.', 400);
    if (data.enabled === false) return fail('این گردش کار غیرفعال است.', 409);
    const id = newId('wf-');
    const now = nowIso();
    const slaHours = Number(await getSetting(env, 'sla_hours', '48')) || 48;
    await env.DB.prepare(
      `INSERT INTO workflow_instances (id, org_id, workflow_id, workflow_name, subject, data, steps, status, current_step, started_by, started_at, due_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'running', 0, ?, ?, ?)`,
    ).bind(id, ORG_ID, startMatch[1], data.name || 'گردش کار', subject, JSON.stringify(sanitizeData(body.data || {})),
      JSON.stringify(steps), account.id, now, slaDueAt(now, slaHours * steps.length)).run();
    await createTask(env, { id, subject, steps: JSON.stringify(steps) }, 0, account, slaHours);
    await audit(env, account, 'ایجاد', 'workflow_instances', id, `شروع گردش کار «${subject}»`, null, { steps }, clientIp(request));
    return ok({ instanceId: id });
  }

  if (path === '/instances' && method === 'GET' && account) {
    const { results } = await env.DB.prepare(
      'SELECT * FROM workflow_instances WHERE org_id = ? ORDER BY started_at DESC LIMIT 200',
    ).bind(ORG_ID).all();
    return ok({ items: (results || []).map((r) => ({ ...r, steps: safeJson(r.steps, []), data: safeJson(r.data, {}) })) });
  }

  if (path === '/delegations' && method === 'GET' && account) {
    const { results } = await env.DB.prepare(
      `SELECT d.*, f.name AS from_name, t.name AS to_name FROM delegations d
       JOIN accounts f ON f.id = d.from_account JOIN accounts t ON t.id = d.to_account
       WHERE d.org_id = ? ORDER BY d.created_at DESC`,
    ).bind(ORG_ID).all();
    return ok({ items: results || [] });
  }

  if (path === '/delegations' && method === 'POST' && account) {
    const body = await request.json().catch(() => ({}));
    const hours = Math.min(720, Math.max(1, Number(body.hours) || 24));
    const target = await env.DB.prepare('SELECT id, name FROM accounts WHERE org_id = ? AND status = ? AND email = ?')
      .bind(ORG_ID, 'active', normalizeEmail(body.email)).first();
    if (!target) return fail('کاربر جانشین یافت نشد.', 404);
    const id = newId('dg-');
    const now = nowIso();
    await env.DB.prepare(
      `INSERT INTO delegations (id, org_id, from_account, to_account, starts_at, ends_at, active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
    ).bind(id, ORG_ID, account.id, target.id, now, new Date(Date.now() + hours * 3600_000).toISOString(), now).run();
    await notify(env, target.id, 'جانشینی فعال شد', `${account.name} کارهای خود را تا ${hours} ساعت به شما سپرد.`, 'info', '/cartable');
    await audit(env, account, 'ایجاد', 'delegations', id, `تعیین ${target.name} به‌عنوان جانشین`, null, null, clientIp(request));
    return ok({ id });
  }

  const delegationMatch = path.match(/^\/delegations\/([\w-]+)$/);
  if (delegationMatch && method === 'DELETE' && account) {
    await env.DB.prepare('UPDATE delegations SET active = 0 WHERE id = ? AND org_id = ?').bind(delegationMatch[1], ORG_ID).run();
    return ok();
  }

  // اعلان‌ها
  if (path === '/notifications' && method === 'GET' && account) {
    const { results } = await env.DB.prepare(
      'SELECT * FROM notifications WHERE org_id = ? AND account_id = ? ORDER BY created_at DESC LIMIT 200',
    ).bind(ORG_ID, account.id).all();
    return ok({ items: (results || []).map((n) => ({ ...n, read: !!n.read })) });
  }

  if (path === '/notifications/read' && method === 'POST' && account) {
    const body = await request.json().catch(() => ({}));
    if (body.all) {
      await env.DB.prepare('UPDATE notifications SET read = 1 WHERE org_id = ? AND account_id = ?').bind(ORG_ID, account.id).run();
    } else if (Array.isArray(body.ids)) {
      for (const id of body.ids.slice(0, 200)) {
        await env.DB.prepare('UPDATE notifications SET read = 1 WHERE id = ? AND account_id = ?').bind(id, account.id).run();
      }
    }
    return ok();
  }

  if (path === '/notifications/broadcast' && method === 'POST' && account) {
    const body = await request.json().catch(() => ({}));
    const title = String(body.title || '').trim();
    if (!title) return fail('عنوان اعلان الزامی است.', 400);
    const { results } = await env.DB.prepare(`SELECT id FROM accounts WHERE org_id = ? AND status = 'active'`).bind(ORG_ID).all();
    for (const row of results || []) {
      await notify(env, row.id, title, String(body.message || ''), body.type || 'info', body.link || null);
    }
    await audit(env, account, 'ایجاد', 'notifications', null, `ارسال اعلان «${title}» به ${results?.length ?? 0} کاربر`, null, null, clientIp(request));
    return ok({ sent: results?.length ?? 0 });
  }

  const notificationMatch = path.match(/^\/notifications\/([\w-]+)$/);
  if (notificationMatch && method === 'DELETE' && account) {
    await env.DB.prepare('DELETE FROM notifications WHERE id = ? AND account_id = ?').bind(notificationMatch[1], account.id).run();
    return ok();
  }

  // امضای الکترونیکی
  if (path === '/signatures' && method === 'POST' && account) {
    const body = await request.json().catch(() => ({}));
    const collection = String(body.collection || '');
    const recordId = String(body.recordId || '');
    const row = await env.DB.prepare(
      'SELECT data FROM records WHERE org_id = ? AND collection = ? AND id = ? AND deleted_at IS NULL',
    ).bind(ORG_ID, collection, recordId).first();
    if (!row) return fail('سند موردنظر یافت نشد.', 404);
    const data = safeJson(row.data, {});
    const officialNumber = String(data.number ?? data.letterNumber ?? data.code ?? '').trim();
    const hash = await sha256(`${collection}|${recordId}|${officialNumber}|${JSON.stringify(data)}`);
    const code = await verificationCode(hash + Date.now());
    const id = newId('sg-');
    await env.DB.prepare(
      `INSERT INTO signatures (id, org_id, collection, record_id, code, signer_id, signer_name, title, official_number, hash, snapshot, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(id, ORG_ID, collection, recordId, code, account.id, account.name,
      String(body.title || data.subject || data.name || 'سند اداری'), officialNumber, hash,
      JSON.stringify(data).slice(0, 20_000), nowIso()).run();
    await audit(env, account, 'امضا', collection, recordId, `امضای الکترونیکی «${officialNumber || recordId}»`, null, { code, hash }, clientIp(request));
    return ok({ signature: { id, code, hash, signedAt: nowIso(), signer: account.name } });
  }

  if (path === '/signatures' && method === 'GET' && account) {
    const { results } = await env.DB.prepare(
      'SELECT id, collection, record_id, code, signer_name, title, official_number, created_at FROM signatures WHERE org_id = ? ORDER BY created_at DESC LIMIT 200',
    ).bind(ORG_ID).all();
    return ok({ items: results || [] });
  }

  const verifyMatch = path.match(/^\/verify\/([\w-]+)$/);
  if (verifyMatch && method === 'GET') {
    const row = await env.DB.prepare('SELECT * FROM signatures WHERE code = ?').bind(verifyMatch[1]).first();
    if (!row) return fail('کد رهگیری در سامانه ثبت نشده است.', 404, 'not_found');
    const record = await env.DB.prepare(
      'SELECT data, deleted_at FROM records WHERE org_id = ? AND collection = ? AND id = ?',
    ).bind(row.org_id, row.collection, row.record_id).first();
    let valid = !!record && !record.deleted_at;
    if (record) {
      const data = safeJson(record.data, {});
      const hash = await sha256(`${row.collection}|${row.record_id}|${row.official_number || ''}|${JSON.stringify(data)}`);
      valid = valid && hash === row.hash;
    }
    return ok({
      verified: valid,
      code: row.code,
      title: row.title,
      officialNumber: row.official_number,
      signer: row.signer_name,
      signedAt: row.created_at,
      hash: row.hash,
      organization: 'گروه صنعتی GOLDEN GROUP',
      message: valid ? 'این سند در سامانه ثبت و امضا شده و محتوای آن تغییر نکرده است.' : 'اطلاعات سند با نسخه امضاشده مطابقت ندارد.',
    });
  }

  // پشتیبان‌گیری
  if (path === '/backup' && method === 'POST' && account) {
    if (!isAdmin(account)) return fail('مجوز پشتیبان‌گیری سرور را ندارید.', 403);
    if (!env.FILES) return fail('فضای ذخیره‌سازی پشتیبان فعال نیست.', 503);
    const { results: collections } = await env.DB.prepare(
      'SELECT DISTINCT collection FROM records WHERE org_id = ?',
    ).bind(ORG_ID).all();
    const data = { version: 2, exportedAt: nowIso(), org: ORG_ID, collections: {}, extra: {} };
    for (const { collection } of collections || []) {
      const { results } = await env.DB.prepare(
        'SELECT id, data FROM records WHERE org_id = ? AND collection = ? AND deleted_at IS NULL',
      ).bind(ORG_ID, collection).all();
      data.collections[collection] = (results || []).map((r) => ({ id: r.id, ...safeJson(r.data, {}) }));
    }
    const { results: accounts } = await env.DB.prepare(
      `SELECT id, name, email, role, permissions, companies, status FROM accounts WHERE org_id = ?`,
    ).bind(ORG_ID).all();
    data.extra.accounts = (accounts || []).map((a) => ({
      ...a, permissions: safeJson(a.permissions, []), companies: safeJson(a.companies, []),
    }));
    const { results: settings } = await env.DB.prepare('SELECT key, value FROM settings WHERE org_id = ?').bind(ORG_ID).all();
    data.extra.settings = Object.fromEntries((settings || []).map((s) => [s.key, s.value]));
    const id = newId('bk-');
    const key = `${ORG_ID}/backups/${id}.json`;
    const body = JSON.stringify(data);
    await env.FILES.put(key, body, { httpMetadata: { contentType: 'application/json' } });
    await env.DB.prepare(
      `INSERT INTO backups (id, org_id, label, object_key, size, records, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(id, ORG_ID, `پشتیبان ${new Date().toLocaleString('fa-IR')}`, key, body.length,
      Object.values(data.collections).reduce((s, arr) => s + arr.length, 0), account.id, nowIso()).run();
    await audit(env, account, 'پشتیبان‌گیری', 'backup', id, 'ایجاد نسخه پشتیبان سرور', null, { size: body.length }, clientIp(request));
    return ok({ id, size: body.length });
  }

  if (path === '/backups' && method === 'GET' && account) {
    const { results } = await env.DB.prepare(
      'SELECT id, label, size, records, created_by, created_at FROM backups WHERE org_id = ? ORDER BY created_at DESC LIMIT 50',
    ).bind(ORG_ID).all();
    return ok({ items: results || [] });
  }

  const backupMatch = path.match(/^\/backups\/([\w-]+)(\/download|\/restore)?$/);
  if (backupMatch && account) {
    const row = await env.DB.prepare('SELECT * FROM backups WHERE id = ? AND org_id = ?').bind(backupMatch[1], ORG_ID).first();
    if (!row) return fail('نسخه پشتیبان یافت نشد.', 404);
    if (backupMatch[2] === '/download' && method === 'GET') {
      const object = await env.FILES?.get(row.object_key);
      if (!object) return fail('فایل پشتیبان در دسترس نیست.', 404);
      return new Response(object.body, {
        headers: { 'content-type': 'application/json', 'content-disposition': `attachment; filename="backup-${row.id}.json"` },
      });
    }
    if (backupMatch[2] === '/restore' && method === 'POST') {
      if (!isAdmin(account)) return fail('مجوز بازیابی اطلاعات را ندارید.', 403);
      const body = await request.json().catch(() => ({}));
      if (body.confirm !== 'RESTORE') return fail('برای بازیابی باید عبارت RESTORE تأیید شود.', 400);
      const object = await env.FILES?.get(row.object_key);
      if (!object) return fail('فایل پشتیبان در دسترس نیست.', 404);
      const payload = await object.json();
      let count = 0;
      const now = nowIso();
      for (const [collection, items] of Object.entries(payload.collections || {})) {
        await env.DB.prepare('DELETE FROM records WHERE org_id = ? AND collection = ?').bind(ORG_ID, collection).run();
        const statements = [];
        for (const item of items.slice(0, 5000)) {
          const id = String(item.id ?? newId('r-'));
          const data = sanitizeData({ ...item, id }) || { id };
          statements.push(env.DB.prepare(
            `INSERT INTO records (org_id, collection, id, data, company, version, created_at, updated_at, created_by, updated_by)
             VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?)`,
          ).bind(ORG_ID, collection, id, JSON.stringify(data), companyOf(data), now, now, account.id, account.id));
          count += 1;
        }
        for (let i = 0; i < statements.length; i += 40) await env.DB.batch(statements.slice(i, i + 40));
      }
      for (const [key, value] of Object.entries(payload.extra?.settings || {})) await setSetting(env, key, value);
      await audit(env, account, 'بازیابی', 'backup', row.id, `بازیابی ${count} رکورد از نسخه ${row.label}`, null, null, clientIp(request));
      return ok({ restored: count });
    }
  }

  if (backupMatch && method === 'DELETE' && account) {
    if (!isAdmin(account)) return fail('مجوز حذف نسخه پشتیبان را ندارید.', 403);
    await env.DB.prepare('DELETE FROM backups WHERE id = ? AND org_id = ?').bind(backupMatch[1], ORG_ID).run();
    return ok();
  }

  if (path === '/import' && method === 'POST' && account) {
    if (!can(account, 'ایجاد')) return fail('مجوز ورود گروهی داده را ندارید.', 403);
    const body = await request.json().catch(() => ({}));
    const collection = String(body.collection || '').trim();
    const items = Array.isArray(body.items) ? body.items : [];
    if (!collection || !items.length) return fail('بخش و ردیف‌های ورودی الزامی است.', 400);
    if (items.length > 5000) return fail('حداکثر ۵۰۰۰ ردیف در هر بار مجاز است.', 413);
    if (body.mode === 'replace') {
      if (!can(account, 'حذف')) return fail('برای جایگزینی کامل مجوز حذف لازم است.', 403);
      await env.DB.prepare('DELETE FROM records WHERE org_id = ? AND collection = ?').bind(ORG_ID, collection).run();
    }
    const statements = [];
    const now = nowIso();
    let imported = 0;
    for (const raw of items) {
      const clean = sanitizeData(raw);
      if (!clean || typeof clean !== 'object') continue;
      const id = String(clean.id ?? newId('r-'));
      clean.id = id;
      statements.push(env.DB.prepare(
        `INSERT INTO records (org_id, collection, id, data, company, version, created_at, updated_at, created_by, updated_by)
         VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?)
         ON CONFLICT(org_id, collection, id) DO UPDATE SET data = excluded.data, company = excluded.company,
           version = records.version + 1, updated_at = excluded.updated_at, updated_by = excluded.updated_by, deleted_at = NULL`,
      ).bind(ORG_ID, collection, id, JSON.stringify(clean), companyOf(clean), now, now, account.id, account.id));
      imported += 1;
    }
    for (let i = 0; i < statements.length; i += 40) await env.DB.batch(statements.slice(i, i + 40));
    await env.DB.prepare(
      `INSERT INTO collection_meta (org_id, collection, initialized) VALUES (?, ?, 1)
       ON CONFLICT(org_id, collection) DO UPDATE SET initialized = 1`,
    ).bind(ORG_ID, collection).run();
    await audit(env, account, 'ایجاد', collection, null, `ورود گروهی ${imported} رکورد`, null, null, clientIp(request));
    return ok({ imported });
  }

  // مدیریت کاربران
  if (path === '/admin/accounts' && method === 'GET') {
    if (!isAdmin(account)) return fail('مجوز مدیریت کاربران را ندارید.', 403);
    const { results } = await env.DB.prepare(
      `SELECT id, name, email, role, permissions, companies, status, must_change, last_login_at, created_at
       FROM accounts WHERE org_id = ? ORDER BY created_at ASC`,
    ).bind(ORG_ID).all();
    return ok({ items: (results || []).map((a) => ({ ...a, permissions: safeJson(a.permissions, []), companies: safeJson(a.companies, []) })) });
  }

  if (path === '/admin/accounts' && method === 'POST') {
    if (!isAdmin(account)) return fail('مجوز مدیریت کاربران را ندارید.', 403);
    const body = await request.json().catch(() => ({}));
    const email = normalizeEmail(body.email);
    const name = String(body.name || '').trim();
    if (!email || !name) return fail('نام و ایمیل الزامی است.', 400);
    const exists = await env.DB.prepare('SELECT id FROM accounts WHERE email = ?').bind(email).first();
    if (exists) return fail('این ایمیل قبلاً ثبت شده است.', 409, 'duplicate_email');
    const role = String(body.role || 'کارشناس');
    const permissions = Array.isArray(body.permissions) ? body.permissions : (ROLE_PERMISSIONS[role] ?? ['مشاهده']);
    const companies = Array.isArray(body.companies) ? body.companies : ['group'];
    const password = String(body.password || DEFAULT_PASSWORD);
    if (password.length < 8) return fail('رمز عبور باید حداقل ۸ کاراکتر باشد.', 400);
    const id = newId('acc-');
    const now = nowIso();
    await env.DB.prepare(
      `INSERT INTO accounts (id, org_id, email, name, role, permissions, companies, status, password_hash, must_change, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
    ).bind(id, ORG_ID, email, name, role, JSON.stringify(permissions), JSON.stringify(companies),
      body.status === 'inactive' ? 'inactive' : 'active', await hashPassword(password), now, now).run();
    await audit(env, account, 'ایجاد', 'accounts', id, `ایجاد کاربر «${name}» با نقش «${role}»`, null, { email, role, permissions }, clientIp(request));
    return ok({ id });
  }

  const accountMatch = path.match(/^\/admin\/accounts\/([\w-]+)$/);
  if (accountMatch && account) {
    if (!isAdmin(account)) return fail('مجوز مدیریت کاربران را ندارید.', 403);
    const id = accountMatch[1];
    if (method === 'PUT') {
      const body = await request.json().catch(() => ({}));
      const row = await env.DB.prepare('SELECT * FROM accounts WHERE id = ? AND org_id = ?').bind(id, ORG_ID).first();
      if (!row) return fail('کاربر یافت نشد.', 404);
      const role = String(body.role ?? row.role);
      const permissions = Array.isArray(body.permissions) ? body.permissions : safeJson(row.permissions, []);
      const companies = Array.isArray(body.companies) ? body.companies : safeJson(row.companies, []);
      await env.DB.prepare(
        `UPDATE accounts SET name = ?, email = ?, role = ?, permissions = ?, companies = ?, status = ?, updated_at = ? WHERE id = ?`,
      ).bind(
        String(body.name ?? row.name).trim(), normalizeEmail(body.email ?? row.email), role,
        JSON.stringify(permissions), JSON.stringify(companies),
        body.status === 'inactive' ? 'inactive' : body.status === 'active' ? 'active' : row.status,
        nowIso(), id,
      ).run();
      if (body.password) {
        if (String(body.password).length < 8) return fail('رمز عبور باید حداقل ۸ کاراکتر باشد.', 400);
        await env.DB.prepare('UPDATE accounts SET password_hash = ?, must_change = 1 WHERE id = ?')
          .bind(await hashPassword(String(body.password)), id).run();
        await env.DB.prepare('DELETE FROM sessions WHERE account_id = ?').bind(id).run();
      }
      if (body.status === 'inactive') {
        await env.DB.prepare('DELETE FROM sessions WHERE account_id = ?').bind(id).run();
      }
      await audit(env, account, 'ویرایش', 'accounts', id, `ویرایش کاربر «${body.name ?? row.name}»`, { role: row.role, status: row.status }, { role, permissions }, clientIp(request));
      return ok();
    }
    if (method === 'DELETE') {
      if (id === account.id) return fail('حذف حساب خودتان امکان‌پذیر نیست.', 400);
      const row = await env.DB.prepare('SELECT * FROM accounts WHERE id = ? AND org_id = ?').bind(id, ORG_ID).first();
      if (!row) return fail('کاربر یافت نشد.', 404);
      await env.DB.prepare('UPDATE accounts SET status = ?, updated_at = ? WHERE id = ?').bind('inactive', nowIso(), id).run();
      await env.DB.prepare('DELETE FROM sessions WHERE account_id = ?').bind(id).run();
      await audit(env, account, 'حذف', 'accounts', id, `غیرفعال‌سازی حساب «${row.name}»`, null, null, clientIp(request));
      return ok();
    }
  }

  // توکن‌های یکپارچگی
  if (path === '/integrations/tokens' && method === 'GET') {
    if (!isAdmin(account)) return fail('مجوز مدیریت توکن‌ها را ندارید.', 403);
    const { results } = await env.DB.prepare(
      'SELECT id, name, token_prefix, created_at, last_used_at, active FROM api_tokens WHERE org_id = ? ORDER BY created_at DESC',
    ).bind(ORG_ID).all();
    return ok({ items: results || [] });
  }

  if (path === '/integrations/tokens' && method === 'POST') {
    if (!isAdmin(account)) return fail('مجوز مدیریت توکن‌ها را ندارید.', 403);
    const body = await request.json().catch(() => ({}));
    const name = String(body.name || '').trim();
    if (!name) return fail('نام توکن الزامی است.', 400);
    const token = `gg_${randomToken(24)}`;
    const id = newId('tk-');
    await env.DB.prepare(
      `INSERT INTO api_tokens (id, org_id, name, token_hash, token_prefix, created_by, created_at, active)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
    ).bind(id, ORG_ID, name, await sha256(token), token.slice(0, 10), account.id, nowIso()).run();
    await audit(env, account, 'ایجاد', 'api_tokens', id, `ایجاد توکن «${name}»`, null, null, clientIp(request));
    return ok({ token, id, name });
  }

  const tokenMatch = path.match(/^\/integrations\/tokens\/([\w-]+)$/);
  if (tokenMatch && method === 'DELETE' && account && isAdmin(account)) {
    await env.DB.prepare('UPDATE api_tokens SET active = 0 WHERE id = ? AND org_id = ?').bind(tokenMatch[1], ORG_ID).run();
    return ok();
  }

  if (path === '/outbox' && method === 'GET' && account) {
    if (!can(account, 'مشاهده')) return fail('دسترسی ندارید.', 403);
    const { results } = await env.DB.prepare(
      'SELECT id, channel, recipient, subject, status, error, created_at, sent_at FROM outbox WHERE org_id = ? ORDER BY created_at DESC LIMIT 100',
    ).bind(ORG_ID).all();
    return ok({ items: results || [] });
  }

  if (path === '/outbox' && method === 'POST' && account) {
    const body = await request.json().catch(() => ({}));
    const channel = body.channel === 'sms' ? 'sms' : 'email';
    const recipient = String(body.recipient || '').trim();
    if (!recipient) return fail('گیرنده الزامی است.', 400);
    const id = newId('ob-');
    await env.DB.prepare(
      `INSERT INTO outbox (id, org_id, channel, recipient, subject, body, status, created_at) VALUES (?, ?, ?, ?, ?, ?, 'queued', ?)`,
    ).bind(id, ORG_ID, channel, recipient, String(body.subject || ''), String(body.body || ''), nowIso()).run();
    return ok({ id, status: 'queued' });
  }

  // API عمومی یکپارچگی برای سامانه‌های دیگر (با توکن)
  const v1Match = path.match(/^\/v1\/([\w-]+)$/);
  if (v1Match && method === 'GET') {
    const auth = request.headers.get('authorization') || '';
    const token = auth.replace(/^Bearer\s+/i, '');
    if (!token) return fail('توکن دسترسی لازم است.', 401);
    const tokenRow = await env.DB.prepare('SELECT * FROM api_tokens WHERE token_hash = ? AND active = 1')
      .bind(await sha256(token)).first();
    if (!tokenRow) return fail('توکن نامعتبر است.', 401);
    await env.DB.prepare('UPDATE api_tokens SET last_used_at = ? WHERE id = ?').bind(nowIso(), tokenRow.id).run();
    const { results } = await env.DB.prepare(
      'SELECT id, data, updated_at FROM records WHERE org_id = ? AND collection = ? AND deleted_at IS NULL ORDER BY updated_at DESC LIMIT 5000',
    ).bind(tokenRow.org_id, v1Match[1]).all();
    const items = (results || []).map((r) => ({ id: r.id, ...safeJson(r.data, {}), _updatedAt: r.updated_at }));
    if (url.searchParams.get('format') === 'csv') {
      const headers = [...new Set(items.flatMap((i) => Object.keys(i)))].slice(0, 20);
      const csv = toCsv(headers, items.map((i) => headers.map((h) => JSON.stringify(i[h] ?? ''))));
      return new Response(csv, { headers: { 'content-type': 'text/csv; charset=utf-8', 'cache-control': 'no-store' } });
    }
    return ok({ collection: v1Match[1], count: items.length, items });
  }

  return fail('مسیر موردنظر یافت نشد.', 404);
}

async function isDelegate(env, fromId, toId) {
  if (!fromId || !toId) return false;
  const now = nowIso();
  const row = await env.DB.prepare(
    `SELECT id FROM delegations WHERE org_id = ? AND from_account = ? AND to_account = ? AND active = 1 AND starts_at <= ? AND ends_at >= ?`,
  ).bind(ORG_ID, fromId, toId, now, now).first();
  return !!row;
}

async function escalateOverdue(env) {
  const now = new Date();
  const { results } = await env.DB.prepare(
    `SELECT t.*, i.subject, i.steps FROM workflow_tasks t JOIN workflow_instances i ON i.id = t.instance_id
     WHERE t.org_id = ? AND t.status = 'pending' AND t.escalated = 0 AND t.due_at < ?`,
  ).bind(ORG_ID, now.toISOString()).all();
  let count = 0;
  for (const task of results || []) {
    const level = escalationLevel(task.due_at, now);
    const admin = await env.DB.prepare(
      `SELECT id, name FROM accounts WHERE org_id = ? AND status = 'active' AND role = 'مدیرعامل گروه' LIMIT 1`,
    ).bind(ORG_ID).first();
    if (!admin) continue;
    await env.DB.prepare('UPDATE workflow_tasks SET escalated = ?, assignee_id = ? WHERE id = ?')
      .bind(level, admin.id, task.id).run();
    await notify(env, admin.id, 'ارتقای کار تأخیردار',
      `«${task.subject}» در مرحله «${task.step_name}» از مهلت گذشته و به سطح ${level} ارتقا یافت.`, 'error', '/cartable');
    await audit(env, null, 'ارتقا', 'workflow_tasks', task.id, `ارتقای کار تأخیردار «${task.subject}» به سطح ${level}`, null, null, null);
    count += 1;
  }
  return count;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) {
      return env.ASSETS ? env.ASSETS.fetch(request) : new Response('سرویس در دسترس نیست', { status: 503 });
    }
    try {
      await ensureSchema(env);
      return await handleApi(request, env, url);
    } catch (error) {
      if (error instanceof Response) return error;
      console.error('api-error', error);
      return fail('خطای داخلی سرور رخ داد.', 500);
    }
  },
};
