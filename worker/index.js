import { SCHEMA_STATEMENTS } from './schema.js';
import { AI_MODELS, AI_DEFAULT_MODEL, AI_ALLOWED_MODELS } from '../src/lib/ai-models.ts';
import {
  json, fail, ok, nowIso, newId, normalizeEmail, can, isAdmin, canAudit,
  companyOf, inCompanyScope, visibleRecord, slaDueAt, isOverdue, escalationLevel,
  sha256, verificationCode, hashPassword, verifyPassword, randomToken,
  sanitizeData, toCsv, clientIp, maskEmail, ALL_PERMISSIONS,
  parseApprovalBody, sendWebPush,
  generateTotpSecret, totpUri, verifyTotp, generateBackupCodes, ipAllowed,
  edgeCacheGet, edgeCacheSet, cosineRank,
  persianYear, gregorianYear, toPersianDigits,
  encryptBackup, decryptBackup,
} from './util.js';
import { buildFormWorkbook } from './form-xlsx.js';
import { buildDocxFromForm } from './form-docx.js';
import { buildPdfFromForm } from './form-pdf.js';
import { buildRecordsPdf } from './records-pdf.js';
import { startModuleApproval } from './approvals.js';
import {
  allocateSampleCode, enforceUniqueSampleCodes, sampleCodeHolders,
} from './lims-code.js';
import { integrationReadiness, buildInsights } from './platform.js';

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

const ORG_ID = 'org-golden';
const DEFAULT_APPEARANCE_POLICY = {
  defaultTheme: 'emerald', force: false, allowedThemes: null, roleThemes: {}, companyThemes: {},
};
const LEGACY_DEFAULT_PASSWORD = 'Golden@1403';
const PASSWORD_MIN_LENGTH = 10;

/** رمز تصادفی امن برای راه‌اندازی اولیه (بدون کاراکترهای مبهم) */
const strongRandomPassword = (length = 16) => {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%^&*-_=+';
  const all = letters + digits + symbols;
  const arr = crypto.getRandomValues(new Uint32Array(length));
  const out = [];
  for (let i = 0; i < length; i += 1) out.push(all[arr[i] % all.length]);
  out[0] = letters[arr[0] % letters.length];
  out[1] = digits[arr[1] % digits.length];
  out[2] = symbols[arr[2] % symbols.length];
  return out.join('');
};

const weakPassword = (password) =>
  !password || password.length < PASSWORD_MIN_LENGTH || password === LEGACY_DEFAULT_PASSWORD;

/* -------------------------- تحلیل و دستیار هوشمند -------------------------- */

// فهرست مدل‌ها از منبع واحد مشترک با فرانت‌اند می‌آید: src/lib/ai-models.ts
const AI_DEFAULT_ENDPOINT = 'https://api.openai.com/v1/chat/completions';

const aiConfigured = (env) => Boolean(env.AI_API_KEY || env.OPENAI_API_KEY);

/** آدرس سرویس: به‌صورت پیش‌فرض OpenAI و در صورت نیاز هر سرویس سازگار با OpenAI */
const aiEndpoint = (env) => {
  const base = String(env.AI_BASE_URL || '').trim().replace(/\/+$/, '');
  if (base) return /\/chat\/completions$/.test(base) ? base : `${base}/chat/completions`;
  return String(env.AI_ENDPOINT || '').trim() || AI_DEFAULT_ENDPOINT;
};

const aiProviderName = (env) => {
  try {
    return new URL(aiEndpoint(env)).hostname;
  } catch {
    return 'openai';
  }
};

/** مدل انتخابی: درخواست کاربر، سپس AI_MODEL سرور و در نهایت بهترین مدل پیش‌فرض */
const aiModel = (env, requested) => {
  const allowed = [...AI_ALLOWED_MODELS];
  const envModel = String(env.AI_MODEL || '').trim();
  if (envModel && !allowed.includes(envModel)) allowed.unshift(envModel);
  const wanted = String(requested || envModel || AI_DEFAULT_MODEL).trim();
  return allowed.includes(wanted) ? wanted : AI_DEFAULT_MODEL;
};

const FA_MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];

/** روند ماهانه نامه‌ها بر اساس تاریخ شمسی رکوردها (بدون داده ساختگی) */
function buildLettersTrend(letters) {
  const buckets = new Map();
  for (const letter of letters) {
    const raw = String(letter.date ?? letter.createdAt ?? '').replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
    const match = raw.match(/(\d{4})\/(\d{1,2})/);
    if (!match) continue;
    const key = `${match[1]}/${String(Number(match[2])).padStart(2, '0')}`;
    if (!buckets.has(key)) buckets.set(key, { key, incoming: 0, outgoing: 0, internal: 0, total: 0 });
    const bucket = buckets.get(key);
    if (letter.type === 'incoming') bucket.incoming += 1;
    else if (letter.type === 'outgoing') bucket.outgoing += 1;
    else bucket.internal += 1;
    bucket.total += 1;
  }
  return [...buckets.values()]
    .sort((a, b) => a.key.localeCompare(b.key))
    .slice(-8)
    .map((b) => {
      const month = Number(b.key.split('/')[1]);
      return { month: FA_MONTHS[month - 1] || b.key, ...b };
    });
}

/** آخرین رویدادهای قابل مشاهده برای کاربر (فقط بخش‌های مجاز) */
async function recentAudit(env, account) {
  if (!canAudit(account)) return [];
  const { results } = await env.DB.prepare(
    'SELECT id, account_name, action, collection, summary, created_at FROM audit_log WHERE org_id = ? ORDER BY id DESC LIMIT 8',
  ).bind(ORG_ID).all();
  return results || [];
}

/** سلامت واقعی سامانه: پاسخ پایگاه داده، زمان پاسخ و آمار ذخیره‌سازی */
async function systemHealth(env) {
  const started = Date.now();
  let ok = true;
  try {
    await env.DB.prepare('SELECT 1 AS ok').first();
  } catch {
    ok = false;
  }
  const counts = await env.DB.prepare(
    'SELECT (SELECT COUNT(*) FROM records WHERE deleted_at IS NULL) AS records, (SELECT COUNT(*) FROM accounts WHERE status = \'active\') AS accounts, (SELECT COUNT(*) FROM sessions WHERE expires_at > ?) AS sessions',
  ).bind(nowIso()).first().catch(() => null);
  const backups = await env.DB.prepare('SELECT COUNT(*) AS c, MAX(created_at) AS last FROM backups WHERE org_id = ?')
    .bind(ORG_ID).first().catch(() => null);
  return {
    db: ok ? 'ok' : 'error',
    responseMs: Date.now() - started,
    records: counts?.records ?? 0,
    activeAccounts: counts?.accounts ?? 0,
    activeSessions: counts?.sessions ?? 0,
    backups: backups?.c ?? 0,
    lastBackupAt: backups?.last ?? null,
    storage: env.FILES ? 'available' : 'disabled',
    ai: aiConfigured(env) ? 'configured' : 'not_configured',
    aiModel: aiModel(env),
    aiProvider: aiProviderName(env),
    checkedAt: nowIso(),
  };
}

/** خلاصه داده‌های مجاز کاربر برای دستیار هوشمند (بدون دسترسی فراتر از مجوز) */
const AI_SYNONYMS = {
  'کارمند': ['کارکنان', 'پرسنل', 'نیرو', 'employee'],
  'قرارداد': ['پیمان', 'قراردادها', 'contract'],
  'نامه': ['مکاتبه', 'مکاتبات', 'letter', 'نامه‌ها'],
  'وظیفه': ['کار', 'task', 'وظایف'],
  'جلسه': ['meeting', 'جلسات'],
  'خرید': ['procurement', 'خریدها', 'تدارکات'],
  'پشتیبانی': ['تیکت', 'support', 'IT'],
  'پروژه': ['project', 'پروژه‌ها'],
  'بودجه': ['budget', 'هزینه'],
  'ریسک': ['risk', 'بازرسی'],
  'کشاورزی': ['agri', 'زراعت'],
  'دامپروری': ['livestock', 'دام'],
};

function expandTerms(question) {
  const base = String(question || '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((t) => t.length >= 2);
  const out = new Set(base);
  for (const t of base) {
    if (AI_SYNONYMS[t]) for (const s of AI_SYNONYMS[t]) out.add(String(s).toLowerCase());
    for (const [k, v] of Object.entries(AI_SYNONYMS)) {
      if (v.includes(t)) { out.add(k.toLowerCase()); for (const s of v) out.add(String(s).toLowerCase()); }
    }
  }
  return [...out];
}

function detectSpecialist(question) {
  const q = String(question || '').toLowerCase();
  if (/کارمند|پرسنل|کارکنان|hr|منابع انسانی/.test(q)) return 'مدیر منابع انسانی';
  if (/قرارداد|پیمان/.test(q)) return 'مدیر قراردادها';
  if (/نامه|مکاتبه/.test(q)) return 'مدیر مکاتبات';
  if (/پروژه/.test(q)) return 'مدیر پروژه‌ها';
  if (/بودجه|هزینه/.test(q)) return 'مدیر مالی';
  if (/ریسک|بازرسی/.test(q)) return 'مدیر ریسک';
  if (/خرید|تدارکات|تأمین/.test(q)) return 'مدیر خرید';
  if (/پشتیبانی|تیکت|IT/.test(q)) return 'مدیر IT';
  if (/کشاورزی|زراعت/.test(q)) return 'مدیر بخش کشاورزی';
  if (/دامپروری|دام/.test(q)) return 'مدیر بخش دامپروری';
  return 'دستیار عمومی سازمان';
}

async function buildAiContext(env, account, question = '') {
  const { results } = await env.DB.prepare(
    'SELECT collection, data FROM records WHERE org_id = ? AND deleted_at IS NULL LIMIT 4000',
  ).bind(ORG_ID).all();
  const rows = (results || [])
    .map((r) => ({ collection: r.collection, ...safeJson(r.data, {}) }))
    .filter((r) => visibleRecord(account, r));
  const pick = (collection, keys, limit = 40) => rows
    .filter((r) => r.collection === collection)
    .slice(0, limit)
    .map((r) => Object.fromEntries(keys.filter((k) => r[k] !== undefined && r[k] !== '').map((k) => [k, r[k]])));
  const scopeLabel = isAdmin(account)
    ? 'کل گروه'
    : (Array.isArray(account.companies) ? account.companies.join('، ') : 'محدوده کاربر');
  return {
    scopeLabel,
    specialist: detectSpecialist(question),
    user: { name: account.name, role: account.role },
    letters: pick('gg_letters_v1', ['number', 'subject', 'sender', 'recipient', 'status', 'priority', 'date', 'deadline', 'assignee']),
    tasks: pick('gg_tasks_v1', ['title', 'assignee', 'status', 'priority', 'progress', 'deadline']),
    meetings: pick('gg_meetings_v1', ['title', 'date', 'time', 'status', 'resolutions']),
    contracts: pick('gg_contracts_v1', ['number', 'counterparty', 'subject', 'endDate', 'status', 'amount']),
    employees: pick('gg_employees_v1', ['name', 'position', 'department', 'status'], 60),
    documents: (() => {
      const all = rows.filter((r) => r.collection === 'gg_documents_v1');
      const terms = expandTerms(question);
      const ranked = cosineRank(all, (r) => [r.name, r.folder, r.confidentiality].join(' '), terms);
      const chosen = terms.length
        ? ranked.filter((s) => s.score > 0).slice(0, 60).map((s) => s.item)
        : all.slice(0, 60);
      return chosen.map((r) => Object.fromEntries(['name', 'folder', 'confidentiality', 'createdAt'].filter((k) => r[k] !== undefined && r[k] !== '').map((k) => [k, r[k]])));
    })(),
    purchases: pick('gg_purchases_v1', ['number', 'description', 'status', 'priority']),
    support: pick('gg_support_v1', ['number', 'title', 'status', 'priority']),
    modules: (() => {
      const known = new Set(['gg_letters_v1', 'gg_tasks_v1', 'gg_meetings_v1', 'gg_contracts_v1', 'gg_employees_v1', 'gg_documents_v1', 'gg_purchases_v1', 'gg_support_v1']);
      const terms = expandTerms(question);
      const keys = ['name', 'title', 'subject', 'number', 'status', 'priority', 'date', 'deadline', 'assignee', 'department', 'counterparty', 'amount'];
      const out = {};
      for (const collection of new Set(rows.map((r) => r.collection))) {
        if (known.has(collection) || !String(collection).startsWith('gg_')) continue;
        const all = rows.filter((r) => r.collection === collection);
        const ranked = cosineRank(all, (r) => keys.map((k) => r[k]).join(' '), terms);
        const chosen = terms.length
          ? ranked.filter((s) => s.score > 0).slice(0, 12).map((s) => s.item)
          : [];
        if (!chosen.length) continue;
        out[collection] = chosen.map((r) => Object.fromEntries(keys.filter((k) => r[k] !== undefined && r[k] !== '').map((k) => [k, r[k]])));
      }
      return out;
    })(),
  };
}

async function callAiProvider({ key, model, question, context, endpoint, effort }) {
  const system = [
    'تو دستیار سازمانی سامانه اتوماسیون گروه صنعتی GOLDEN GROUP هستی.',
    'فقط بر اساس داده‌های JSON که در ادامه می‌آید پاسخ بده و هیچ آمار یا عددی از خودت نساز.',
    'اگر داده‌ای موجود نیست صریحاً بگو «اطلاعاتی در دسترس نیست».',
    'پاسخ را کوتاه، ساختاریافته و فارسی بنویس. تاریخ‌ها شمسی و به‌صورت متن هستند.',
    `محدوده دسترسی کاربر: ${context.scopeLabel}`,
    `نقش تخصصی دستیار برای این پرسش: ${context.specialist || 'دستیار عمومی سازمان'}`,
  ].join('\n');
  const payload = {
    model,
    max_completion_tokens: 2400,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: `داده‌های مجاز:\n${JSON.stringify(context).slice(0, 60_000)}\n\nسوال کاربر: ${question}` },
    ],
  };
  if (effort) payload.reasoning_effort = String(effort);
  const response = await fetch(endpoint || AI_DEFAULT_ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const message = data?.error?.message || `خطای سرویس هوش مصنوعی (${response.status})`;
    throw fail(`سرویس هوش مصنوعی پاسخ نداد: ${message}`, 502, 'ai_provider_error');
  }
  const content = data?.choices?.[0]?.message?.content;
  const text = Array.isArray(content)
    ? content.map((part) => String(part?.text || '')).join('')
    : String(content || '');
  return text.trim();
}

let schemaReady = false;

async function ensureSchema(env) {
  if (schemaReady) return;
  await env.DB.batch(SCHEMA_STATEMENTS.map((sql) => env.DB.prepare(sql)));
  const seeded = await env.DB.prepare(`SELECT value FROM meta WHERE key = 'seeded_v2'`).first();
  if (!seeded) {
    const t = nowIso();
    await env.DB.prepare(`INSERT OR IGNORE INTO orgs (id, name, created_at) VALUES (?, ?, ?)`)
      .bind(ORG_ID, 'گروه صنعتی GOLDEN GROUP', t).run();
    // راه‌اندازی اولیه: هیچ رمز پیش‌فرض ثابتی وجود ندارد.
    // اگر اپراتور متغیر امن BOOTSTRAP_ADMIN_PASSWORD را تنظیم کرده باشد از آن استفاده می‌شود،
    // در غیر این صورت برای هر حساب یک رمز تصادفی ساخته و یک‌بار در گزارش سرور ثبت می‌شود.
    const bootstrapPassword = String(env.BOOTSTRAP_ADMIN_PASSWORD || '').trim();
    for (const [name, email, role, companies] of SEED_ACCOUNTS) {
      const isMainAdmin = normalizeEmail(email) === 'admin@goldengroup.ir';
      const initialPassword = isMainAdmin && !weakPassword(bootstrapPassword)
        ? bootstrapPassword
        : strongRandomPassword(16);
      await env.DB.prepare(
        `INSERT OR IGNORE INTO accounts (id, org_id, email, name, role, permissions, companies, status, password_hash, must_change, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?, 1, ?, ?)`,
      ).bind(
        `acc-${normalizeEmail(email).split('@')[0].replace(/[^a-z0-9]/g, '')}`,
        ORG_ID, normalizeEmail(email), name, role,
        JSON.stringify(ROLE_PERMISSIONS[role] ?? ['مشاهده']), JSON.stringify(companies),
        await hashPassword(initialPassword), t, t,
      ).run();
      if (!(isMainAdmin && !weakPassword(bootstrapPassword))) {
        console.log(`[bootstrap] رمز اولیه یک‌بارمصرف برای ${normalizeEmail(email)}: ${initialPassword} — پس از نخستین ورود تغییر آن اجباری است.`);
      }
    }
    await env.DB.prepare(`INSERT OR IGNORE INTO settings (org_id, key, value, updated_at) VALUES (?, 'sla_hours', '48', ?)`)
      .bind(ORG_ID, t).run();
    await env.DB.prepare(`INSERT OR REPLACE INTO meta (key, value) VALUES ('seeded_v2', ?)`).bind(t).run();
  }
  // مهاجرت امنیتی: هر حسابی که هنوز با رمز پیش‌فرض قدیمی کار می‌کند،
  // با رمز تصادفی جدید بازنشانی و نشست‌هایش باطل می‌شود.
  await rotateLegacyPasswords(env);
  await applyBootstrapAdminPassword(env);
  schemaReady = true;
}

let bootstrapApplied = false;

const ADMIN_EMAIL = 'admin@goldengroup.ir';

/**
 * اثر انگشت رمز متغیر امن؛ پرچم bootstrap_admin_applied همین اثر انگشت را نگه می‌دارد
 * تا «رمز جدید در فایل» از «همان رمز قبلی» قابل تفکیک باشد.
 */
const bootstrapFingerprint = (password) => sha256(`bootstrap-admin:${password}`);

/**
 * حالت پرچم: secret:<اثر انگشت> یا manual:<اثر انگشت متغیر امن در آن لحظه>:<زمان>.
 * مقدار قدیمی (فقط زمان) حالت legacy است و اثر انگشت ندارد.
 */
const bootstrapState = (value) => {
  const text = String(value || '');
  if (text.startsWith('secret:')) return { kind: 'secret', fingerprint: text.slice(7) };
  if (text.startsWith('manual:')) return { kind: 'manual', fingerprint: text.slice(7).split(':')[0] || '' };
  return { kind: text ? 'legacy' : 'empty', fingerprint: '' };
};

/**
 * اعمال رمز مدیرعامل از متغیر امن BOOTSTRAP_ADMIN_PASSWORD.
 *
 * قواعد ضد قفل:
 * - پرچم فقط پس از UPDATE واقعیِ موفق و تأییدشده ثبت می‌شود؛ اگر حساب پیدا نشد یا آپدیت
 *   انجام نشد، پرچمی نوشته نمی‌شود و درخواست بعدی دوباره تلاش می‌کند.
 * - اگر اثر انگشت متغیر امن با پرچم یکی باشد کاری انجام نمی‌شود (نه بازنشانی مکرر).
 * - اگر مدیر رمز را از داخل سامانه عوض کند، پرچم manual می‌شود و همان متغیر امن دیگر رمز را
 *   برنمی‌گرداند؛ فقط تغییر مقدار متغیر امن (چرخش رمز) دوباره اعمال می‌شود.
 */
async function applyBootstrapAdminPassword(env) {
  if (bootstrapApplied) return;
  bootstrapApplied = true;
  const password = String(env.BOOTSTRAP_ADMIN_PASSWORD || '').trim();
  if (!password || weakPassword(password)) return;
  const fingerprint = await bootstrapFingerprint(password);
  const flag = await env.DB.prepare(`SELECT value FROM meta WHERE key = 'bootstrap_admin_applied'`).first();
  if (bootstrapState(flag?.value).fingerprint === fingerprint) return;
  const admin = await env.DB.prepare('SELECT id FROM accounts WHERE org_id = ? AND email = ?')
    .bind(ORG_ID, ADMIN_EMAIL).first();
  if (!admin) return;
  const applied = await env.DB.prepare(
    'UPDATE accounts SET password_hash = ?, must_change = 0, updated_at = ? WHERE id = ? AND org_id = ?',
  ).bind(await hashPassword(password), nowIso(), admin.id, ORG_ID).run();
  if (!applied?.meta?.changes) return;
  await env.DB.prepare('DELETE FROM sessions WHERE account_id = ?').bind(admin.id).run();
  await env.DB.prepare(`INSERT OR REPLACE INTO meta (key, value) VALUES ('bootstrap_admin_applied', ?)`)
    .bind(`secret:${fingerprint}`).run();
  console.log('[bootstrap] رمز مدیر از متغیر امن اعمال و ثبت شد.');
}

let legacyRotated = false;

async function rotateLegacyPasswords(env) {
  if (legacyRotated) return;
  legacyRotated = true;
  const { results } = await env.DB.prepare('SELECT id, email, password_hash FROM accounts WHERE password_hash IS NOT NULL').all();
  for (const row of results || []) {
    if (!(await verifyPassword(LEGACY_DEFAULT_PASSWORD, row.password_hash))) continue;
    const replacement = strongRandomPassword(16);
    await env.DB.prepare('UPDATE accounts SET password_hash = ?, must_change = 1, updated_at = ? WHERE id = ?')
      .bind(await hashPassword(replacement), nowIso(), row.id).run();
    await env.DB.prepare('DELETE FROM sessions WHERE account_id = ?').bind(row.id).run();
    console.log(`[security] رمز پیش‌فرض قدیمی برای ${row.email} غیرفعال شد. رمز یک‌بارمصرف جدید: ${replacement}`);
  }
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

/* -------------------------------- آموزش -------------------------------- */

const TRAINING_TEXT_FIELDS = ['title', 'purpose', 'audience', 'whenToUse', 'example', 'findData', 'editDelete'];
const TRAINING_LIST_FIELDS = ['steps', 'commonErrors', 'troubleshooting'];

function safeMediaUrl(value) {
  const url = typeof value === 'string' ? value.trim().slice(0, 500) : '';
  if (!url) return '';
  if (url.startsWith('/api/files/') || url.startsWith('/training/') || url.startsWith('data:image/')) return url;
  if (/^https:\/\//i.test(url)) return url;
  return '';
}

function cleanTrainingContent(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const clean = {};
  for (const field of TRAINING_TEXT_FIELDS) {
    if (field in input) clean[field] = String(input[field] ?? '').slice(0, 3000).trim();
  }
  for (const field of TRAINING_LIST_FIELDS) {
    if (Array.isArray(input[field])) {
      clean[field] = input[field].filter((v) => typeof v === 'string')
        .slice(0, 40).map((v) => v.slice(0, 800).trim()).filter(Boolean);
    }
  }
  if ('image' in input) clean.image = safeMediaUrl(input.image);
  if ('video' in input) clean.video = safeMediaUrl(input.video);
  if (Array.isArray(input.buttons)) {
    clean.buttons = input.buttons.slice(0, 30).filter((b) => b && typeof b === 'object').map((b) => ({
      name: String(b.name ?? '').slice(0, 120).trim(),
      desc: String(b.desc ?? '').slice(0, 600).trim(),
    })).filter((b) => b.name);
  }
  if (Array.isArray(input.faqs)) {
    clean.faqs = input.faqs.slice(0, 30).filter((f) => f && typeof f === 'object').map((f) => ({
      question: String(f.question ?? '').slice(0, 300).trim(),
      answer: String(f.answer ?? '').slice(0, 2000).trim(),
    })).filter((f) => f.question && f.answer);
  }
  if (Array.isArray(input.tour)) {
    clean.tour = input.tour.slice(0, 40).filter((s) => s && typeof s === 'object').map((s) => ({
      title: String(s.title ?? '').slice(0, 160).trim(),
      text: String(s.text ?? '').slice(0, 1200).trim(),
      selector: typeof s.selector === 'string' ? s.selector.slice(0, 200).trim() : '',
    })).filter((s) => s.title || s.text);
  }
  if (JSON.stringify(clean).length > 30_000) return null;
  return clean;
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

  const expectedVersions = (body && body.versions && typeof body.versions === 'object' && !Array.isArray(body.versions))
    ? body.versions : {};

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

  // یکتایی کد نمونهٔ آزمایشگاه: کد تکراری (مثلاً از ثبت آفلاین هم‌زمان) هنگام ذخیره شمارهٔ تازه می‌گیرد.
  // رکوردهای حذف‌شده هم در شمارش می‌آیند تا کد یک نمونهٔ حذف‌شده دوباره صادر نشود.
  if (collection === 'gg_lims_samples_v1') {
    const { results: codeRows } = await env.DB.prepare(
      'SELECT id, data FROM records WHERE org_id = ? AND collection = ?',
    ).bind(ORG_ID, collection).all();
    const holders = sampleCodeHolders((codeRows || []).map((row) => ({ id: row.id, data: safeJson(row.data, {}) })));
    await enforceUniqueSampleCodes([...incoming.values()], holders,
      () => allocateSampleCode(env.DB, { orgId: ORG_ID }));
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

    if (before) {
      const expected = expectedVersions?.[id];
      if (expected !== undefined && Number(expected) !== before.version) {
        return fail('نسخهٔ رکورد تغییر کرده است. لطفاً داده‌ها را بازخوانی کنید.', 409, 'version_conflict');
      }
    }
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
    `SELECT t.*, i.id AS instance_id, i.subject, i.workflow_name, i.status AS instance_status, i.data AS instance_data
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
    const cached = edgeCacheGet('health');
    if (cached) return ok(cached);
    const accounts = await env.DB.prepare('SELECT COUNT(*) AS c FROM accounts').first();
    const records = await env.DB.prepare('SELECT COUNT(*) AS c FROM records WHERE deleted_at IS NULL').first();
    const payload = {
      status: 'ok', version: 2, org: 'GOLDEN GROUP', time: nowIso(),
      accounts: accounts?.c ?? 0, records: records?.c ?? 0,
    };
    edgeCacheSet('health', payload, 5000);
    return ok(payload);
  }

  // API عمومی یکپارچگی برای سامانه‌های دیگر (با توکن) — پیش از الزام نشست،
  // چون مصرف‌کنندهٔ آن سامانهٔ بیرونی است و کوکی نشست ندارد.
  const v1Match = path.match(/^\/v1\/([\w-]+)$/);
  if (v1Match && (method === 'GET' || method === 'POST')) {
    const auth = request.headers.get('authorization') || '';
    const token = auth.replace(/^Bearer\s+/i, '');
    if (!token) return fail('توکن دسترسی لازم است.', 401);
    const tokenRow = await env.DB.prepare('SELECT * FROM api_tokens WHERE token_hash = ? AND active = 1')
      .bind(await sha256(token)).first();
    if (!tokenRow) return fail('توکن نامعتبر است.', 401);
    await env.DB.prepare('UPDATE api_tokens SET last_used_at = ? WHERE id = ?').bind(nowIso(), tokenRow.id).run();
    const collection = v1Match[1];
    if (!/^[a-z0-9_]{2,60}$/i.test(collection)) return fail('نام مجموعه نامعتبر است.', 400);

    // ثبت/به‌روزرسانی رکورد از سامانهٔ بیرونی (باسکول، حسابداری، مؤدیان و…)
    if (method === 'POST') {
      const body = await request.json().catch(() => null);
      const rawItems = Array.isArray(body) ? body : (body && Array.isArray(body.items) ? body.items : (body && typeof body === 'object' ? [body] : null));
      if (!rawItems) return fail('ساختار داده نامعتبر است.', 400);
      const list = rawItems.slice(0, 500).map((raw) => sanitizeData(raw)).filter((clean) => clean && typeof clean === 'object');
      if (!list.length) return fail('رکورد معتبری ارسال نشد.', 400);
      const now = nowIso();
      const statements = [];
      let accepted = 0;
      for (const clean of list) {
        const id = String(clean.id || newId('r-'));
        clean.id = id;
        const company = companyOf(clean);
        statements.push(env.DB.prepare(
          `INSERT INTO records (org_id, collection, id, data, company, version, created_at, updated_at, created_by, updated_by, deleted_at)
           VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?, NULL)
           ON CONFLICT(org_id, collection, id) DO UPDATE SET data = excluded.data, company = excluded.company,
             version = records.version + 1, updated_at = excluded.updated_at, updated_by = excluded.updated_by, deleted_at = NULL`,
        ).bind(tokenRow.org_id, collection, id, JSON.stringify(clean), company, now, now, tokenRow.id, tokenRow.id));
        accepted += 1;
      }
      for (let i = 0; i < statements.length; i += 40) {
        await env.DB.batch(statements.slice(i, i + 40));
      }
      await env.DB.prepare(
        `INSERT INTO collection_meta (org_id, collection, initialized) VALUES (?, ?, 1)
         ON CONFLICT(org_id, collection) DO UPDATE SET initialized = 1`,
      ).bind(tokenRow.org_id, collection).run();
      await audit(env, null, 'ایجاد', collection, null, `ثبت ${accepted} رکورد از سامانهٔ بیرونی (${tokenRow.name})`, null, { count: accepted }, clientIp(request));
      return ok({ collection, accepted });
    }

    const { results } = await env.DB.prepare(
      'SELECT id, data, updated_at FROM records WHERE org_id = ? AND collection = ? AND deleted_at IS NULL ORDER BY updated_at DESC LIMIT 5000',
    ).bind(tokenRow.org_id, collection).all();
    const items = (results || []).map((r) => ({ id: r.id, ...safeJson(r.data, {}), _updatedAt: r.updated_at }));
    if (url.searchParams.get('format') === 'csv') {
      const headers = [...new Set(items.flatMap((i) => Object.keys(i)))].slice(0, 20);
      const csv = toCsv(headers, items.map((i) => headers.map((h) => JSON.stringify(i[h] ?? ''))));
      return new Response(csv, { headers: { 'content-type': 'text/csv; charset=utf-8', 'cache-control': 'no-store' } });
    }
    return ok({ collection, count: items.length, items });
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

    // بررسی IP allowlist (خالی = همه مجاز)
    const { results: allowRows } = await env.DB.prepare('SELECT cidr FROM ip_allowlist WHERE org_id = ?').bind(ORG_ID).all();
    const allowlist = (allowRows || []).map((r) => ({ cidr: r.cidr }));
    if (!ipAllowed(ip, allowlist)) {
      await audit(env, null, 'ورود مسدود (IP)', 'auth', email, `IP ${ip} در allowlist نیست`, null, null, ip);
      return fail('دسترسی از این آدرس IP مجاز نیست.', 403, 'ip_not_allowed');
    }

    // بررسی MFA
    const mfaRow = await env.DB.prepare('SELECT secret, enabled, backup_codes FROM mfa_secrets WHERE account_id = ?').bind(row.id).first();
    const mfaEnabled = !!mfaRow?.enabled;
    if (mfaEnabled) {
      // صدور توکن موقت برای مرحلهٔ دوم
      const mfaToken = randomToken(16);
      await env.DB.prepare('INSERT OR REPLACE INTO mfa_pending (token, account_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
        .bind(mfaToken, row.id, nowIso(), new Date(Date.now() + 5 * 60_000).toISOString()).run().catch(() => {});
      await audit(env, publicAccount(row), 'ورود مرحلهٔ اول', 'auth', row.id, 'ورود با MFA فعال', null, null, ip);
      return json({ ok: true, mfaRequired: true, mfaToken, user: { id: row.id, name: row.name, email: row.email } }, 200);
    }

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

  // تأیید MFA (مرحلهٔ دوم ورود)
  if (path === '/auth/mfa/verify' && method === 'POST') {
    const body = await request.json().catch(() => ({}));
    const mfaToken = String(body.mfaToken || '').trim();
    const code = String(body.code || '').trim();
    if (!mfaToken || !code) return fail('توکن و کد الزامی است.', 400);
    const pending = await env.DB.prepare('SELECT * FROM mfa_pending WHERE token = ?').bind(mfaToken).first();
    if (!pending) return fail('توکن نامعتبر است.', 401);
    if (new Date(pending.expires_at).getTime() < Date.now()) {
      await env.DB.prepare('DELETE FROM mfa_pending WHERE token = ?').bind(mfaToken).run();
      return fail('توکن منقضی شده است.', 401);
    }
    const row = await env.DB.prepare('SELECT * FROM accounts WHERE id = ?').bind(pending.account_id).first();
    if (!row || row.status !== 'active') return fail('حساب کاربری یافت نشد.', 403);
    const mfaRow = await env.DB.prepare('SELECT secret, enabled, backup_codes FROM mfa_secrets WHERE account_id = ?').bind(row.id).first();
    if (!mfaRow?.enabled) return fail('MFA برای این حساب فعال نیست.', 400);
    let okCode = false;
    // بررسی TOTP
    if (await verifyTotp(mfaRow.secret, code)) okCode = true;
    // بررسی backup code
    if (!okCode && mfaRow.backup_codes) {
      const codes = safeJson(mfaRow.backup_codes, []);
      const idx = codes.indexOf(code.toUpperCase());
      if (idx >= 0) {
        codes.splice(idx, 1);
        await env.DB.prepare('UPDATE mfa_secrets SET backup_codes = ?, updated_at = ? WHERE account_id = ?')
          .bind(JSON.stringify(codes), nowIso(), row.id).run();
        okCode = true;
      }
    }
    if (!okCode) return fail('کد MFA نادرست است.', 401, 'invalid_mfa');
    await env.DB.prepare('DELETE FROM mfa_pending WHERE token = ?').bind(mfaToken).run();
    await env.DB.prepare('DELETE FROM login_attempts WHERE key LIKE ?').bind(`%|${clientIp(request)}`).run().catch(() => {});
    const token = randomToken();
    const expires = new Date(Date.now() + SESSION_HOURS * 3600_000).toISOString();
    const ip = clientIp(request);
    await env.DB.prepare(
      'INSERT INTO sessions (token, account_id, created_at, expires_at, user_agent, ip) VALUES (?, ?, ?, ?, ?, ?)',
    ).bind(token, row.id, nowIso(), expires, request.headers.get('user-agent') || '', ip).run();
    await env.DB.prepare('UPDATE accounts SET last_login_at = ? WHERE id = ?').bind(nowIso(), row.id).run();
    await audit(env, publicAccount(row), 'ورود (MFA)', 'auth', row.id, 'ورود موفق با MFA', null, null, ip);
    return json({ ok: true, user: publicAccount(row) }, 200, { 'set-cookie': sessionCookie(token, url) });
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
    const session = await currentSession(request, env);
    if (!session) return fail('برای ادامه باید وارد سامانه شوید.', 401, 'unauthorized');
    const account = session.account;
    const body = await request.json().catch(() => ({}));
    const current = String(body.currentPassword ?? '');
    const next = String(body.newPassword ?? '');
    if (weakPassword(next)) {
      return fail(`رمز جدید باید حداقل ${PASSWORD_MIN_LENGTH} کاراکتر و متفاوت از رمز پیش‌فرض باشد.`, 400, 'weak_password');
    }
    if (next === current) return fail('رمز جدید نباید با رمز فعلی یکسان باشد.', 400, 'same_password');
    const row = await env.DB.prepare('SELECT password_hash FROM accounts WHERE id = ?').bind(account.id).first();
    if (!(await verifyPassword(current, row?.password_hash))) return fail('رمز فعلی صحیح نیست.', 400);
    await env.DB.prepare('UPDATE accounts SET password_hash = ?, must_change = 0, updated_at = ? WHERE id = ?')
      .bind(await hashPassword(next), nowIso(), account.id).run();
    // اگر مدیرعامل رمز خودش را عوض کند، بوت‌استرپ باید کنار برود تا رمز انتخابی مدیر
    // در درخواست بعدی به رمز متغیر امن برنگردد (فقط تغییر مقدار متغیر امن دوباره اعمال می‌شود).
    if (normalizeEmail(account.email) === ADMIN_EMAIL) {
      const envPassword = String(env.BOOTSTRAP_ADMIN_PASSWORD || '').trim();
      const envFingerprint = envPassword ? await bootstrapFingerprint(envPassword) : '';
      await env.DB.prepare(`INSERT OR REPLACE INTO meta (key, value) VALUES ('bootstrap_admin_applied', ?)`)
        .bind(`manual:${envFingerprint}:${nowIso()}`).run();
    }
    // سیاست امنیتی: پس از تغییر رمز، همه نشست‌های قبلی (روی دستگاه‌های دیگر) باطل می‌شوند
    await env.DB.prepare('DELETE FROM sessions WHERE account_id = ? AND token != ?')
      .bind(account.id, session.token).run();
    await audit(env, account, 'تغییر رمز', 'auth', account.id, 'تغییر رمز عبور و ابطال نشست‌های قبلی', null, null, clientIp(request));
    return ok();
  }

  // MFA setup: شروع (تولید secret + QR)
  if (path === '/auth/mfa/setup' && method === 'POST') {
    const account = await requireAccount(request, env);
    const secret = generateTotpSecret();
    const now = nowIso();
    await env.DB.prepare(
      `INSERT INTO mfa_secrets (account_id, org_id, secret, enabled, backup_codes, created_at, updated_at)
       VALUES (?, ?, ?, 0, NULL, ?, ?)
       ON CONFLICT(account_id) DO UPDATE SET secret = excluded.secret, enabled = 0, backup_codes = NULL, updated_at = excluded.updated_at`,
    ).bind(account.id, ORG_ID, secret, now, now).run();
    const uri = totpUri(secret, account.email);
    await audit(env, account, 'MFA setup', 'auth', account.id, 'شروع ثبت MFA', null, null, clientIp(request));
    return ok({ secret, uri, enabled: false });
  }

  // MFA setup: فعال‌سازی (تأیید کد)
  if (path === '/auth/mfa/enable' && method === 'POST') {
    const account = await requireAccount(request, env);
    const body = await request.json().catch(() => ({}));
    const code = String(body.code || '').trim();
    if (!code) return fail('کد الزامی است.', 400);
    const mfaRow = await env.DB.prepare('SELECT secret, enabled FROM mfa_secrets WHERE account_id = ?').bind(account.id).first();
    if (!mfaRow) return fail('ابتدا MFA را شروع کنید.', 400);
    if (!(await verifyTotp(mfaRow.secret, code))) return fail('کد MFA نادرست است.', 400, 'invalid_mfa');
    const backupCodes = generateBackupCodes();
    await env.DB.prepare('UPDATE mfa_secrets SET enabled = 1, backup_codes = ?, updated_at = ? WHERE account_id = ?')
      .bind(JSON.stringify(backupCodes), nowIso(), account.id).run();
    await audit(env, account, 'MFA فعال', 'auth', account.id, 'فعال‌سازی MFA', null, null, clientIp(request));
    return ok({ enabled: true, backupCodes });
  }

  // MFA setup: غیرفعال‌سازی
  if (path === '/auth/mfa/disable' && method === 'POST') {
    const account = await requireAccount(request, env);
    const body = await request.json().catch(() => ({}));
    const code = String(body.code || '').trim();
    const mfaRow = await env.DB.prepare('SELECT secret, enabled FROM mfa_secrets WHERE account_id = ?').bind(account.id).first();
    if (!mfaRow?.enabled) return fail('MFA فعال نیست.', 400);
    if (!code || !(await verifyTotp(mfaRow.secret, code))) return fail('کد MFA نادرست است.', 400, 'invalid_mfa');
    await env.DB.prepare('DELETE FROM mfa_secrets WHERE account_id = ?').bind(account.id).run();
    await audit(env, account, 'MFA غیرفعال', 'auth', account.id, 'غیرفعال‌سازی MFA', null, null, clientIp(request));
    return ok({ enabled: false });
  }

  // MFA status
  if (path === '/auth/mfa/status' && method === 'GET') {
    const account = await requireAccount(request, env);
    const mfaRow = await env.DB.prepare('SELECT enabled FROM mfa_secrets WHERE account_id = ?').bind(account.id).first();
    return ok({ enabled: !!mfaRow?.enabled });
  }

  // IP allowlist: لیست
  if (path === '/security/ip-allowlist' && method === 'GET') {
    const account = await requireAccount(request, env);
    if (!isAdmin(account)) return fail('مجوز مدیریت دسترسی لازم است.', 403);
    const { results } = await env.DB.prepare('SELECT * FROM ip_allowlist WHERE org_id = ? ORDER BY created_at DESC').bind(ORG_ID).all();
    return ok({ items: results || [] });
  }

  // IP allowlist: افزودن
  if (path === '/security/ip-allowlist' && method === 'POST') {
    const account = await requireAccount(request, env);
    if (!isAdmin(account)) return fail('مجوز مدیریت دسترسی لازم است.', 403);
    const body = await request.json().catch(() => ({}));
    const cidr = String(body.cidr || '').trim();
    const label = String(body.label || '').trim();
    if (!cidr) return fail('CIDR/IP الزامی است.', 400);
    const id = newId('ip-');
    await env.DB.prepare('INSERT INTO ip_allowlist (id, org_id, cidr, label, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(id, ORG_ID, cidr, label || null, account.id, nowIso()).run();
    await audit(env, account, 'IP allowlist', 'security', id, `افزودن ${cidr}`, null, { cidr, label }, clientIp(request));
    return ok({ id });
  }

  // IP allowlist: حذف
  const ipDelMatch = path.match(/^\/security\/ip-allowlist\/(.+)$/);
  if (ipDelMatch && method === 'DELETE') {
    const account = await requireAccount(request, env);
    if (!isAdmin(account)) return fail('مجوز مدیریت دسترسی لازم است.', 403);
    const id = ipDelMatch[1];
    await env.DB.prepare('DELETE FROM ip_allowlist WHERE org_id = ? AND id = ?').bind(ORG_ID, id).run();
    await audit(env, account, 'IP allowlist', 'security', id, 'حذف ورودی', null, null, clientIp(request));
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

  /* ------------------------------ آموزش ------------------------------ */

  // محتوای آموزش (بازنویسی‌های مدیر) + پیشرفت کاربر جاری
  if (path === '/training' && method === 'GET' && account) {
    const { results: overrides } = await env.DB.prepare(
      'SELECT key, data, updated_at FROM training_content WHERE org_id = ?',
    ).bind(ORG_ID).all();
    const { results: progress } = await env.DB.prepare(
      'SELECT key, status, completed_at, updated_at FROM training_progress WHERE org_id = ? AND account_id = ?',
    ).bind(ORG_ID, account.id).all();
    let stats = null;
    if (isAdmin(account)) {
      const { results } = await env.DB.prepare(
        `SELECT key, COUNT(*) AS completed FROM training_progress
         WHERE org_id = ? AND status = 'completed' GROUP BY key`,
      ).bind(ORG_ID).all();
      stats = (results || []).map((r) => ({ key: r.key, completed: r.completed }));
    }
    return ok({
      overrides: (overrides || []).map((row) => ({ key: row.key, data: safeJson(row.data, {}), updatedAt: row.updated_at })),
      progress: progress || [],
      stats,
    });
  }

  // ثبت پیشرفت آموزش (تکمیل / شروع / بازنشانی)
  if (path === '/training/progress' && method === 'POST' && account) {
    const body = await request.json().catch(() => ({}));
    const key = String(body.key || '').slice(0, 200).trim();
    if (!key) return fail('شناسهٔ آموزش الزامی است.', 400);
    const now = nowIso();
    if (body.reset === true) {
      await env.DB.prepare('DELETE FROM training_progress WHERE org_id = ? AND account_id = ? AND key = ?')
        .bind(ORG_ID, account.id, key).run();
    } else {
      const status = body.status === 'started' ? 'started' : 'completed';
      await env.DB.prepare(
        `INSERT INTO training_progress (org_id, account_id, key, status, completed_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(org_id, account_id, key) DO UPDATE SET status = excluded.status,
           completed_at = COALESCE(excluded.completed_at, training_progress.completed_at), updated_at = excluded.updated_at`,
      ).bind(ORG_ID, account.id, key, status, status === 'completed' ? now : null, now).run();
    }
    const row = await env.DB.prepare(
      `SELECT COUNT(*) AS c FROM training_progress WHERE org_id = ? AND account_id = ? AND status = 'completed'`,
    ).bind(ORG_ID, account.id).first();
    return ok({ key, completed: row?.c ?? 0 });
  }

  // گزارش پیشرفت کاربران برای مدیر
  if (path === '/training/admin/progress' && method === 'GET' && account) {
    if (!isAdmin(account)) return fail('مجوز مشاهدهٔ پیشرفت آموزش کاربران را ندارید.', 403);
    const { results } = await env.DB.prepare(
      `SELECT a.name, a.email, p.key, p.status, p.updated_at
       FROM training_progress p JOIN accounts a ON a.id = p.account_id AND a.org_id = p.org_id
       WHERE p.org_id = ? ORDER BY p.updated_at DESC LIMIT 2000`,
    ).bind(ORG_ID).all();
    const byUser = new Map();
    for (const row of results || []) {
      if (!byUser.has(row.email)) {
        byUser.set(row.email, { name: row.name, email: row.email, completed: 0, keys: [], lastAt: row.updated_at });
      }
      const entry = byUser.get(row.email);
      if (row.status === 'completed') { entry.completed += 1; entry.keys.push(row.key); }
      if (row.updated_at > entry.lastAt) entry.lastAt = row.updated_at;
    }
    return ok({ items: [...byUser.values()] });
  }

  // ویرایش/حذف محتوای آموزش توسط مدیر
  const trainingMatch = path.match(/^\/training\/([^/]+)$/);
  if (trainingMatch && account) {
    if (!isAdmin(account)) return fail('مجوز مدیریت آموزش‌ها را ندارید.', 403);
    let key = trainingMatch[1];
    try { key = decodeURIComponent(key); } catch { /* نامعتبر */ }
    key = key.slice(0, 200);
    if (method === 'PUT') {
      const body = await request.json().catch(() => ({}));
      const clean = cleanTrainingContent(body.content ?? body);
      if (!clean) return fail('محتوای آموزش نامعتبر است.', 400);
      await env.DB.prepare(
        `INSERT INTO training_content (org_id, key, data, updated_by, updated_at) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(org_id, key) DO UPDATE SET data = excluded.data, updated_by = excluded.updated_by, updated_at = excluded.updated_at`,
      ).bind(ORG_ID, key, JSON.stringify(clean), account.id, nowIso()).run();
      await audit(env, account, 'ویرایش', 'training', key, `ویرایش آموزش «${clean.title || key}»`, null, null, clientIp(request));
      return ok({ key, content: clean });
    }
    if (method === 'DELETE') {
      await env.DB.prepare('DELETE FROM training_content WHERE org_id = ? AND key = ?').bind(ORG_ID, key).run();
      await audit(env, account, 'حذف', 'training', key, `بازگردانی آموزش «${key}» به متن پیش‌فرض`, null, null, clientIp(request));
      return ok({ key, reset: true });
    }
  }

  /* -------------------------- تنظیمات ظاهر -------------------------- */
  if (path === '/preferences' && method === 'GET') {
    if (!account) return fail('نیاز به ورود', 401);
    const row = await env.DB.prepare('SELECT data FROM user_prefs WHERE org_id = ? AND account_id = ?')
      .bind(ORG_ID, account.id).first();
    const policy = safeJson(await getSetting(env, 'appearance_policy', 'null'), null) || DEFAULT_APPEARANCE_POLICY;
    return ok({ state: row ? safeJson(row.data, null) : null, policy });
  }

  if (path === '/preferences' && method === 'PUT') {
    if (!account) return fail('نیاز به ورود', 401);
    const body = await request.json().catch(() => ({}));
    const state = body.state;
    if (!state || typeof state !== 'object') return fail('تنظیمات ظاهر نامعتبر است.', 400);
    const serialized = JSON.stringify(state);
    if (serialized.length > 120_000) return fail('حجم تنظیمات ظاهر بیش از حد مجاز است.', 413);
    await env.DB.prepare(
      `INSERT INTO user_prefs (org_id, account_id, data, updated_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(org_id, account_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`,
    ).bind(ORG_ID, account.id, serialized, nowIso()).run();
    const policy = safeJson(await getSetting(env, 'appearance_policy', 'null'), null) || DEFAULT_APPEARANCE_POLICY;
    const roleAllowed = policy.roleThemes?.[account.role];
    const allowed = Array.isArray(roleAllowed) ? roleAllowed : policy.allowedThemes;
    const forced = !!policy.force;
    const denied = !forced && Array.isArray(allowed) && allowed.length > 0 && !allowed.includes(state.themeId);
    return ok({
      policy,
      notice: forced
        ? 'تم سازمانی توسط مدیریت الزام شده است؛ انتخاب شخصی ذخیره شد اما اعمال نمی‌شود.'
        : denied ? 'این تم برای نقش شما مجاز نیست؛ تم پیش‌فرض سازمان اعمال می‌شود.' : undefined,
    });
  }

  if (path === '/preferences/org' && method === 'GET') {
    if (!account) return fail('نیاز به ورود', 401);
    const policy = safeJson(await getSetting(env, 'appearance_policy', 'null'), null) || DEFAULT_APPEARANCE_POLICY;
    return ok({ policy });
  }

  if (path === '/preferences/org' && method === 'PUT') {
    if (!account) return fail('نیاز به ورود', 401);
    if (!isAdmin(account)) return fail('تنظیم سیاست ظاهر سازمان نیازمند دسترسی مدیریتی است.', 403);
    const body = await request.json().catch(() => ({}));
    const incoming = body.policy || {};
    const policy = {
      defaultTheme: String(incoming.defaultTheme || DEFAULT_APPEARANCE_POLICY.defaultTheme).slice(0, 60),
      force: incoming.force === true,
      allowedThemes: Array.isArray(incoming.allowedThemes) ? incoming.allowedThemes.slice(0, 60).map((t) => String(t).slice(0, 60)) : null,
      roleThemes: incoming.roleThemes && typeof incoming.roleThemes === 'object' ? incoming.roleThemes : {},
      companyThemes: incoming.companyThemes && typeof incoming.companyThemes === 'object' ? incoming.companyThemes : {},
    };
    await setSetting(env, 'appearance_policy', JSON.stringify(policy));
    await audit(env, account, 'ویرایش', 'settings', null, 'تعیین سیاست ظاهر سازمان', null, policy, clientIp(request));
    return ok({ policy });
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

  // خروجی فرم به صورت XLSX / DOCX / PDF
  // خروجی PDF رسمی (سربرگ سازمانی) از رکوردهای هر ماژول
  if (path === '/records-export' && method === 'GET' && account) {
    if (!can(account, 'خروجی گرفتن')) return fail('مجوز خروجی گرفتن را ندارید.', 403);
    const collection = String(url.searchParams.get('collection') || '').trim();
    if (!/^[a-z0-9_]{2,60}$/i.test(collection)) return fail('مجموعهٔ درخواستی نامعتبر است.', 400);
    const company = String(url.searchParams.get('company') || 'all').trim();
    const title = String(url.searchParams.get('title') || 'گزارش رسمی').slice(0, 120);
    const { results } = await env.DB.prepare(
      'SELECT id, data FROM records WHERE org_id = ? AND collection = ? AND deleted_at IS NULL ORDER BY updated_at DESC LIMIT 3000',
    ).bind(ORG_ID, collection).all();
    const rows = (results || [])
      .map((row) => ({ id: row.id, ...safeJson(row.data, {}) }))
      .filter((row) => visibleRecord(account, row))
      .filter((row) => !company || company === 'all' || (row.factoryId || row.company) === company);

    let columns = [];
    try {
      const parsed = JSON.parse(url.searchParams.get('columns') || '[]');
      if (Array.isArray(parsed)) {
        columns = parsed
          .filter((column) => column && typeof column === 'object')
          .slice(0, 12)
          .map((column) => ({ key: String(column.key ?? '').slice(0, 80), label: String(column.label ?? '').slice(0, 40) }))
          .filter((column) => column.key && column.label);
      }
    } catch { /* ستون‌ها اختیاری است */ }
    if (!columns.length) {
      columns = Object.keys(rows[0] || {})
        .filter((key) => !key.startsWith('_') && key !== 'id')
        .slice(0, 8)
        .map((key) => ({ key, label: key }));
    }
    if (!columns.length) return fail('برای این مجموعه ستونی برای گزارش وجود ندارد.', 400);

    const bytes = await buildRecordsPdf({
      title,
      subtitle: `مجموعهٔ داده: ${collection}`,
      columns,
      rows,
      meta: [
        `تهیه‌کننده: ${account.name}`,
        `محدوده: ${company && company !== 'all' ? company : 'همهٔ مجموعه‌ها'}`,
        `تعداد رکورد: ${rows.length}`,
      ],
    });
    await audit(env, account, 'خروجی', collection, null, `خروجی PDF رسمی «${title}» (${rows.length} رکورد)`, null, null, clientIp(request));
    return new Response(bytes, {
      headers: {
        'content-type': 'application/pdf',
        'content-disposition': `attachment; filename="gg-${collection}.pdf"`,
        'cache-control': 'no-store',
      },
    });
  }

  if (path === '/export' && method === 'GET' && account) {
    // مجوز خروجی گرفتن: فقط کاربرانی که مجوز دارند
    if (!can(account, 'خروجی گرفتن')) return fail('مجوز خروجی گرفتن را ندارید.', 403);
    const formId = String(url.searchParams.get('id') || '').trim();
    const format = String(url.searchParams.get('format') || '').trim().toLowerCase();
    if (!formId || !['xlsx', 'docx', 'pdf', 'csv'].includes(format)) return fail('فرمت یا شناسه نامعتبر است.', 400);
    const row = await env.DB.prepare(
      'SELECT data FROM records WHERE org_id = ? AND collection = ? AND id = ? AND deleted_at IS NULL',
    ).bind(ORG_ID, 'gg_forms_v1', formId).first();
    if (!row) return fail('فرم یافت نشد.', 404);
    const form = safeJson(row.data, {});
    if (!form || typeof form !== 'object') return fail('داده‌های فرم نامعتبر است.', 400);
    // کلید نسخه: formVersion (با fallback به version)
    const formVersion = Number(form.formVersion ?? form.version ?? 1) || 1;
    form.formVersion = formVersion;

    if (format === 'csv') {
      const fields = Array.isArray(form.fields) ? form.fields : [];
      const headers = ['ردیف', 'برچسب', 'نوع', 'پهنای ستون', 'اجباری', 'گزینه‌ها', 'حداقل', 'حداکثر', 'فرمول', 'پیشنهاد', 'راهنما'];
      const rows = fields.map((f, idx) => [
        idx + 1,
        String(f.label ?? ''),
        String(f.type ?? ''),
        String(f.width ?? ''),
        f.required ? 'بله' : 'خیر',
        Array.isArray(f.options) ? f.options.join(' | ') : '',
        f.validation?.min ?? '',
        f.validation?.max ?? '',
        f.formula ?? '',
        f.placeholder ?? '',
        f.helpText ?? '',
      ]);
      const csv = toCsv(headers, rows);
      return new Response(csv, {
        status: 200,
        headers: {
          'content-type': 'text/csv; charset=utf-8',
          'content-disposition': `attachment; filename="form-${formId}-v${formVersion}.csv"`,
          'cache-control': 'no-store',
        },
      });
    }

    if (format === 'xlsx') {
      const buf = buildFormWorkbook(form);
      return new Response(buf, {
        status: 200,
        headers: {
          'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'content-disposition': `attachment; filename="form-${formId}-v${formVersion}.xlsx"`,
          'cache-control': 'no-store',
        },
      });
    }
    if (format === 'docx') {
      const buf = await buildDocxFromForm(form);
      return new Response(buf, {
        status: 200,
        headers: {
          'content-type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'content-disposition': `attachment; filename="form-${formId}-v${formVersion}.docx"`,
          'cache-control': 'no-store',
        },
      });
    }
    // pdf
    const bytes = await buildPdfFromForm(form);
    return new Response(bytes, {
      status: 200,
      headers: {
        'content-type': 'application/pdf',
        'content-disposition': `attachment; filename="form-${formId}-v${formVersion}.pdf"`,
        'cache-control': 'no-store',
      },
    });
  }

  if (path === '/kpis' && method === 'GET' && account) {
    const from = url.searchParams.get('from');
    // کش کوتاه‌مدت شاخص‌ها: کلید شامل حساب و محدودهٔ درخواست است تا دادهٔ یک نقش به نقش دیگر نشت نکند
    const kpiCacheKey = `kpis:${account.id}:${url.searchParams.get('company') || 'all'}:${from || ''}`;
    const cachedKpis = edgeCacheGet(kpiCacheKey);
    if (cachedKpis) return ok(cachedKpis);
    const { results } = await env.DB.prepare(
      'SELECT collection, data, company, updated_at FROM records WHERE org_id = ? AND deleted_at IS NULL',
    ).bind(ORG_ID).all();
    const rows = (results || []).map((r) => ({ collection: r.collection, company: r.company, updatedAt: r.updated_at, ...safeJson(r.data, {}) }))
      .filter((r) => visibleRecord(account, r));
    const companyFilter = url.searchParams.get('company');
    const scoped = companyFilter && companyFilter !== 'all'
      ? rows.filter((r) => (r.factoryId || r.company) === companyFilter)
      : rows;
    const by = (c) => scoped.filter((r) => r.collection === c);
    const letters = by('gg_letters_v1').filter((r) => !from || String(r.date ?? '') >= from);
    const tasks = await env.DB.prepare(
      `SELECT t.*, i.subject, a.name AS assignee_name FROM workflow_tasks t
       JOIN workflow_instances i ON i.id = t.instance_id
       LEFT JOIN accounts a ON a.id = t.assignee_id
       WHERE t.org_id = ? AND i.status = 'running'`,
    ).bind(ORG_ID).all();
    const taskRows = tasks.results || [];
    const pending = taskRows.filter((t) => t.status === 'pending');
    const overdue = pending.filter((t) => isOverdue(t.due_at));
    const decided = taskRows.filter((t) => t.decided_at);
    const avgHours = decided.length
      ? Math.round(decided.reduce((s, t) => s + (new Date(t.decided_at) - new Date(t.created_at)) / 3600_000, 0) / decided.length)
      : 0;
    const companies = ['golden', 'bamze', 'dairy', 'agri', 'livestock'];
    const payload = {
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
        level: escalationLevel(t.due_at), assignee: t.assignee_name || t.assignee_id,
      })),
      scheduledReports: safeJson(await getSetting(env, 'report_schedule', '[]'), []),
      // ---- داده‌های تحلیلی داشبورد (همه از رکوردهای واقعی) ----
      lettersTrend: buildLettersTrend(letters),
      tasksByStatus: [
        { name: 'انجام‌نشده', value: by('gg_tasks_v1').filter((t) => t.status === 'todo').length },
        { name: 'در حال انجام', value: by('gg_tasks_v1').filter((t) => t.status === 'in-progress').length },
        { name: 'در بررسی', value: by('gg_tasks_v1').filter((t) => t.status === 'review').length },
        { name: 'انجام‌شده', value: by('gg_tasks_v1').filter((t) => t.status === 'done').length },
      ],
      meetingsUpcoming: by('gg_meetings_v1')
        .filter((m) => m.status !== 'cancelled')
        .sort((a, b) => String(a.date ?? '').localeCompare(String(b.date ?? '')))
        .slice(0, 5)
        .map((m) => ({ id: m.id, title: m.title, date: m.date, time: m.time, status: m.status })),
      contractsExpiring: by('gg_contracts_v1')
        .filter((c) => c.status === 'expiring' || c.status === 'active')
        .filter((c) => c.endDate)
        .sort((a, b) => String(a.endDate).localeCompare(String(b.endDate)))
        .slice(0, 6)
        .map((c) => ({ id: c.id, number: c.number, counterparty: c.counterparty, endDate: c.endDate, status: c.status })),
      recentActivity: await recentAudit(env, account),
      health: await systemHealth(env),
    };
    edgeCacheSet(kpiCacheKey, payload, 4000);
    return ok(payload);
  }

  // وضعیت دستیار: کلید فقط در سرور بررسی می‌شود و هرگز به مرورگر نمی‌رود
  if (path === '/ai/status' && method === 'GET' && account) {
    return ok({
      configured: aiConfigured(env),
      model: aiModel(env),
      models: AI_MODELS,
      provider: aiProviderName(env),
    });
  }

  // دستیار هوش مصنوعی: کلید ارائه‌دهنده فقط در سرور نگهداری می‌شود
  if (path === '/ai/ask' && method === 'POST' && account) {
    const body = await request.json().catch(() => ({}));
    const question = String(body.question ?? '').trim().slice(0, 2000);
    if (question.length < 3) return fail('سوال را کامل‌تر بنویسید.', 400);
    if (!aiConfigured(env)) {
      return fail('کلید سرویس هوش مصنوعی برای سرور تنظیم نشده است (متغیر محیطی AI_API_KEY یا OPENAI_API_KEY).', 501, 'ai_not_configured');
    }
    if (String(await getSetting(env, 'ai_enabled', 'true')) === 'false') {
      return fail('دستیار هوش مصنوعی توسط مدیر سامانه غیرفعال شده است.', 403, 'ai_disabled');
    }
    const context = await buildAiContext(env, account, question);
    const model = aiModel(env, body.model);
    const answer = await callAiProvider({
      key: env.AI_API_KEY || env.OPENAI_API_KEY,
      model,
      question,
      context,
      endpoint: aiEndpoint(env),
      effort: env.AI_REASONING_EFFORT,
    });
    await audit(env, account, 'هوش مصنوعی', 'ai', null, `پرسش: ${question.slice(0, 120)}`, null, null, clientIp(request));
    return ok({ answer, model, scope: context.scopeLabel, provider: aiProviderName(env) });
  }

  // تولید فرم با هوش مصنوعی: توضیح کاربر → آرایه فیلدهای فرم
  if (path === '/ai/form' && method === 'POST' && account) {
    const body = await request.json().catch(() => ({}));
    const description = String(body.description ?? '').trim().slice(0, 2000);
    if (description.length < 5) return fail('توضیح فرم را کامل‌تر بنویسید.', 400);
    if (!aiConfigured(env)) return fail('کلید سرویس هوش مصنوعی برای سرور تنظیم نشده است.', 501, 'ai_not_configured');
    const model = aiModel(env, body.model);
    const key = env.AI_API_KEY || env.OPENAI_API_KEY;
    const prompt = 'تو یک طراح فرم حرفه‌ای هستی. بر اساس توضیح کاربر، یک آرایه JSON از فیلدهای فرم بساز. هر فیلد شیء با کلیدهای id,label,type,required,width,options (در صورت نیاز) باشد. type فقط از این مقادیر: text,textarea,number,amount,date,time,select,multiselect,checkbox,radio,signature,image,file,table,formula,qrcode. فقط JSON خالص (بدون markdown) برگردان.';
    const response = await fetch(aiEndpoint(env), {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model,
        max_completion_tokens: 2400,
        messages: [
          { role: 'system', content: prompt },
          { role: 'user', content: description },
        ],
        response_format: { type: 'json_object' },
      }),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) return fail(data?.error?.message || 'خطای سرویس هوش مصنوعی', 502, 'ai_provider_error');
    let fields = [];
    try {
      const content = data?.choices?.[0]?.message?.content;
      const parsed = typeof content === 'string' ? JSON.parse(content) : content;
      fields = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.fields) ? parsed.fields : []);
    } catch { fields = []; }
    await audit(env, account, 'هوش مصنوعی', 'ai', null, 'تولید فرم', null, { description: description.slice(0, 120) }, clientIp(request));
    return ok({ fields, model });
  }

  // استخراج اطلاعات کلیدی نامه/قرارداد با هوش مصنوعی (مبلغ، مهلت، تعهدها و ریسک‌ها)
  if (path === '/ai/extract' && method === 'POST' && account) {
    const body = await request.json().catch(() => ({}));
    const content = String(body.text ?? '').trim().slice(0, 12000);
    if (content.length < 20) return fail('متن نامه یا قرارداد را کامل‌تر وارد کنید.', 400);
    if (!aiConfigured(env)) {
      return fail('کلید سرویس هوش مصنوعی برای سرور تنظیم نشده است (متغیر محیطی AI_API_KEY یا OPENAI_API_KEY).', 501, 'ai_not_configured');
    }
    const model = aiModel(env, body.model);
    const key = env.AI_API_KEY || env.OPENAI_API_KEY;
    const prompt = 'تو یک کارشناس دبیرخانه و حقوقی هستی. اطلاعات کلیدی متن نامه یا قرارداد فارسی را استخراج کن و فقط JSON خالص با این ساختار برگردان: {"summary":"خلاصه یک‌خطی","parties":["طرف‌ها"],"amount":"مبلغ یا خالی","deadline":"مهلت یا تاریخ یا خالی","obligations":["تعهدها"],"risks":["نکات حقوقی و ریسک‌ها"],"actionItems":["اقدام‌های پیشنهادی"]}. فقط چیزی را بنویس که در متن آمده؛ اگر نبود خالی بگذار.';
    const response = await fetch(aiEndpoint(env), {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model,
        max_completion_tokens: 2400,
        messages: [
          { role: 'system', content: prompt },
          { role: 'user', content },
        ],
        response_format: { type: 'json_object' },
      }),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) return fail(data?.error?.message || 'خطای سرویس هوش مصنوعی', 502, 'ai_provider_error');
    let extraction = {};
    try {
      const answer = data?.choices?.[0]?.message?.content;
      const parsed = typeof answer === 'string' ? JSON.parse(answer) : answer;
      extraction = parsed && typeof parsed === 'object' ? parsed : {};
    } catch { extraction = {}; }
    await audit(env, account, 'هوش مصنوعی', 'ai', null, 'استخراج اطلاعات سند', null, { length: content.length }, clientIp(request));
    return ok({ extraction, model });
  }

  // OCR: استخراج متن از تصویر با هوش مصنوعی
  if (path === '/ocr' && method === 'POST' && account) {
    const body = await request.json().catch(() => ({}));
    const image = String(body.image || '').trim();
    const mime = String(body.mime || 'image/png').trim();
    if (!image) return fail('تصویر الزامی است.', 400);
    if (!aiConfigured(env)) return fail('کلید سرویس هوش مصنوعی برای سرور تنظیم نشده است.', 501, 'ai_not_configured');
    const model = String(env.AI_VISION_MODEL || 'gpt-4o-mini');
    const key = env.AI_API_KEY || env.OPENAI_API_KEY;
    const response = await fetch(aiEndpoint(env), {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model,
        max_completion_tokens: 2400,
        messages: [
          { role: 'system', content: 'متن موجود در تصویر را به‌طور دقیق و کامل استخراج کن و فقط متن را برگردان.' },
          { role: 'user', content: [
            { type: 'text', text: 'متن تصویر را استخراج کن:' },
            { type: 'image_url', image_url: { url: image.startsWith('data:') ? image : `data:${mime};base64,${image}` } },
          ] },
        ],
      }),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) return fail(data?.error?.message || 'خطای سرویس هوش مصنوعی', 502, 'ai_provider_error');
    const text = String(data?.choices?.[0]?.message?.content || '').trim();
    await audit(env, account, 'OCR', 'files', null, 'استخراج متن از تصویر', null, null, clientIp(request));
    return ok({ text, model });
  }

  // شماره‌گذاری یکپارچهٔ نمونه‌های آزمایشگاه روی D1 (بدون تکرار در هیچ دستگاهی)
  if (path === '/lims/next-code' && method === 'POST' && account) {
    if (!can(account, 'ایجاد')) return fail('مجوز ثبت نمونه را ندارید.', 403);
    const allocated = await allocateSampleCode(env.DB, { orgId: ORG_ID });
    return ok(allocated);
  }

  if (path === '/serials/next' && method === 'POST' && account) {
    const body = await request.json().catch(() => ({}));
    const name = String(body.name || 'letters').slice(0, 40);
    const calendar = String(body.calendar || 'persian').toLowerCase();
    // شماره‌گذاری مستقل برای هر شرکت/دبیرخانه: name می‌تواند شامل scope باشد
    const company = String(body.company || '').trim().slice(0, 40);
    const secretariat = String(body.secretariat || '').trim().slice(0, 40);
    const scopedName = [company, secretariat, name].filter(Boolean).join(':').slice(0, 120) || name;
    await env.DB.prepare(
      `INSERT INTO serials (org_id, name, value) VALUES (?, ?, 1)
       ON CONFLICT(org_id, name) DO UPDATE SET value = value + 1`,
    ).bind(ORG_ID, scopedName).run();
    const row = await env.DB.prepare('SELECT value FROM serials WHERE org_id = ? AND name = ?').bind(ORG_ID, scopedName).first();
    const width = Math.max(1, Math.min(6, Number(body.width) || 3));
    // تشخیص خودکار سال جاری اگر year ارسال نشده باشد
    let year;
    if (body.year) {
      year = String(body.year);
    } else if (calendar === 'gregorian') {
      year = String(gregorianYear());
    } else {
      year = toPersianDigits(persianYear());
    }
    const number = `${year}/${String(row?.value ?? 1).padStart(width, '0')}`;
    return ok({ number, value: row?.value ?? 1, year, scopedName });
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
    // کنترل دسترسی: تنها دارایان مجوز «دانلود» یا بارگذارنده فایل
    const row = await env.DB.prepare('SELECT * FROM files WHERE id = ? AND org_id = ? AND deleted_at IS NULL')
      .bind(fileMatch[1], ORG_ID).first();
    if (!row || !env.FILES) return fail('فایل یافت نشد.', 404);
    if (!can(account, 'دانلود') && row.uploaded_by !== account.id) {
      return fail('مجوز دانلود فایل را ندارید.', 403);
    }
    const object = await env.FILES.get(row.object_key);
    if (!object) return fail('فایل در فضای ذخیره‌سازی موجود نیست.', 404);
    await audit(env, account, 'دانلود', 'files', row.id, `دانلود فایل «${row.name}»`, null, null, clientIp(request));
    return new Response(object.body, {
      headers: {
        'content-type': row.mime || 'application/octet-stream',
        'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(row.name)}`,
        'cache-control': 'private, no-store',
        'x-content-type-options': 'nosniff',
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
    const instanceData = safeJson(instance.data, {});
    const modulePath = typeof instanceData.modulePath === 'string' ? instanceData.modulePath : null;
    const recordCollection = typeof instanceData.collection === 'string' ? instanceData.collection : null;
    const recordId = typeof instanceData.recordId === 'string' ? instanceData.recordId : null;
    const notifyLink = modulePath || '/cartable';

    const syncRecordApproval = async (status) => {
      if (!recordCollection || !recordId) return;
      const row = await env.DB.prepare('SELECT data FROM records WHERE org_id = ? AND collection = ? AND id = ? AND deleted_at IS NULL')
        .bind(ORG_ID, recordCollection, recordId).first();
      if (!row) return;
      const data = safeJson(row.data, {});
      data.approvalStatus = status;
      data.approvalUpdatedAt = now;
      await env.DB.prepare('UPDATE records SET data = ?, updated_at = ?, updated_by = ? WHERE org_id = ? AND collection = ? AND id = ?')
        .bind(JSON.stringify(sanitizeData(data)), now, account.id, ORG_ID, recordCollection, recordId).run();
    };

    if (decision === 'reject') {
      await env.DB.prepare('UPDATE workflow_instances SET status = ?, completed_at = ? WHERE id = ?').bind('rejected', now, instance.id).run();
      await syncRecordApproval('rejected');
      if (instance.started_by) {
        await notify(env, instance.started_by, 'گردش کار رد شد', `«${instance.subject}» در مرحله «${task.step_name}» رد شد.`, 'error', notifyLink);
      }
    } else {
      const steps = safeJson(instance.steps, []);
      const next = Number(instance.current_step) + 1;
      if (next >= steps.length) {
        await env.DB.prepare('UPDATE workflow_instances SET status = ?, completed_at = ?, current_step = ? WHERE id = ?')
          .bind('completed', now, next, instance.id).run();
        await syncRecordApproval('completed');
        if (instance.started_by) {
          await notify(env, instance.started_by, 'گردش کار تکمیل شد', `«${instance.subject}» تمام مراحل را طی کرد.`, 'success', notifyLink);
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

  // شروع تأیید رکورد ماژول‌های سازمانی (اتصال به موتور گردش کار)
  const submitApprovalMatch = path.match(/^\/approvals\/start$/);
  if (submitApprovalMatch && method === 'POST' && account) {
    if (!can(account, 'تأیید')) return fail('مجوز ارسال برای تأیید را ندارید.', 403);
    const body = await request.json().catch(() => ({}));
    const parsed = parseApprovalBody(body);
    if (!parsed.ok) return fail(parsed.error, 400);
    const { collection, recordId, subject, steps } = parsed;
    const id = newId('wf-');
    const now = nowIso();
    const slaHours = Number(await getSetting(env, 'sla_hours', '48')) || 48;
    // یک گردش تأیید فعال برای هر رکورد؛ ارسال دوباره وظیفهٔ تکراری نمی‌سازد
    const started = await startModuleApproval(env.DB, {
      id, orgId: ORG_ID, collection, recordId, subject, steps, data: body.data,
      accountId: account.id, now, dueAt: slaDueAt(now, slaHours * steps.length),
    });
    if (started.existing) return ok({ instanceId: started.instanceId, existing: true });
    await createTask(env, { id: started.instanceId, subject, steps: JSON.stringify(steps) }, 0, account, slaHours);
    await audit(env, account, 'ایجاد', 'workflow_instances', started.instanceId, `شروع تأیید رکورد «${subject}»`, null, { collection, recordId, steps }, clientIp(request));
    return ok({ instanceId: started.instanceId });
  }

  // Web Push: کلید عمومی VAPID
  if (path === '/push/vapid-public-key' && method === 'GET') {
    if (!env.VAPID_PUBLIC_KEY) return fail('کلید VAPID تنظیم نشده است.', 503);
    return ok({ publicKey: env.VAPID_PUBLIC_KEY });
  }

  // Web Push: ثبت اشتراک
  if (path === '/push/subscribe' && method === 'POST' && account) {
    const body = await request.json().catch(() => ({}));
    const endpoint = String(body.endpoint || '').trim();
    const p256dh = String(body?.keys?.p256dh || '').trim();
    const auth = String(body?.keys?.auth || '').trim();
    if (!endpoint || !p256dh || !auth) return fail('اطلاعات اشتراک ناقص است.', 400);
    const id = newId('push-');
    const now = nowIso();
    await env.DB.prepare(
      `INSERT INTO push_subscriptions (id, org_id, account_id, endpoint, p256dh, auth, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(org_id, account_id, endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth`,
    ).bind(id, ORG_ID, account.id, endpoint, p256dh, auth, now).run();
    return ok({ ok: true });
  }

  // Web Push: لغو اشتراک
  if (path === '/push/unsubscribe' && method === 'POST' && account) {
    const body = await request.json().catch(() => ({}));
    const endpoint = String(body.endpoint || '').trim();
    if (!endpoint) return fail('endpoint الزامی است.', 400);
    await env.DB.prepare('DELETE FROM push_subscriptions WHERE org_id = ? AND account_id = ? AND endpoint = ?')
      .bind(ORG_ID, account.id, endpoint).run();
    return ok({ ok: true });
  }

  // Web Push: ارسال اعلان آزمایشی
  if (path === '/push/test' && method === 'POST' && account) {
    if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return fail('کلید VAPID تنظیم نشده است.', 503);
    const { results } = await env.DB.prepare(
      'SELECT endpoint, p256dh, auth FROM push_subscriptions WHERE org_id = ? AND account_id = ?',
    ).bind(ORG_ID, account.id).all();
    const subs = (results || []).map((r) => ({ endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } }));
    let sent = 0, failed = 0;
    for (const sub of subs) {
      try {
        const r = await sendWebPush(env, sub);
        if (r.ok) sent++; else failed++;
      } catch { failed++; }
    }
    return ok({ sent, failed });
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
    const plain = JSON.stringify(data);
    const enc = await encryptBackup(plain, env.BACKUP_ENCRYPTION_KEY);
    const body = JSON.stringify(enc);
    await env.FILES.put(key, body, { httpMetadata: { contentType: 'application/json' } });
    await env.DB.prepare(
      `INSERT INTO backups (id, org_id, label, object_key, size, records, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(id, ORG_ID, `پشتیبان ${new Date().toLocaleString('fa-IR')}${enc.encrypted ? ' (رمزگذاری‌شده)' : ''}`, key, body.length,
      Object.values(data.collections).reduce((s, arr) => s + arr.length, 0), account.id, nowIso()).run();
    await audit(env, account, 'پشتیبان‌گیری', 'backup', id, 'ایجاد نسخه پشتیبان سرور', null, { size: body.length }, clientIp(request));
    return ok({ id, size: body.length });
  }

  if (path === '/backups' && method === 'GET' && account) {
    if (!isAdmin(account)) return fail('مجوز مشاهده نسخه‌های پشتیبان را ندارید.', 403);
    const { results } = await env.DB.prepare(
      'SELECT id, label, size, records, created_by, created_at FROM backups WHERE org_id = ? ORDER BY created_at DESC LIMIT 50',
    ).bind(ORG_ID).all();
    return ok({ items: results || [] });
  }

  const backupMatch = path.match(/^\/backups\/([\w-]+)(\/download|\/restore)?$/);
  if (backupMatch && account) {
    if (!isAdmin(account)) return fail('دسترسی به نسخه‌های پشتیبان تنها برای مدیران سامانه مجاز است.', 403);
    const row = await env.DB.prepare('SELECT * FROM backups WHERE id = ? AND org_id = ?').bind(backupMatch[1], ORG_ID).first();
    if (!row) return fail('نسخه پشتیبان یافت نشد.', 404);
    if (backupMatch[2] === '/download' && method === 'GET') {
      const object = await env.FILES?.get(row.object_key);
      if (!object) return fail('فایل پشتیبان در دسترس نیست.', 404);
      await audit(env, account, 'دانلود', 'backup', row.id, `دانلود نسخه پشتیبان ${row.label}`, null, null, clientIp(request));
      return new Response(object.body, {
        headers: {
          'content-type': 'application/json',
          'content-disposition': `attachment; filename="backup-${row.id}.json"`,
          'cache-control': 'private, no-store',
          'x-content-type-options': 'nosniff',
        },
      });
    }
    if (backupMatch[2] === '/restore' && method === 'POST') {
      const body = await request.json().catch(() => ({}));
      // تأیید چندمرحله‌ای: عبارت تأیید + اعلام صریح از دست رفتن داده جاری
      if (body.confirm !== 'RESTORE' || body.acknowledgeDataLoss !== true) {
        return fail('بازیابی نیازمند تأیید چندمرحله‌ای است (عبارت RESTORE و پذیرش جایگزینی داده جاری).', 400, 'restore_not_confirmed');
      }
      const object = await env.FILES?.get(row.object_key);
      if (!object) return fail('فایل پشتیبان در دسترس نیست.', 404);
      const rawText = await object.text();
      let parsed;
      try { parsed = JSON.parse(rawText); } catch { parsed = null; }
      let payload;
      if (parsed && parsed.encrypted === true) {
        const decrypted = await decryptBackup(parsed, env.BACKUP_ENCRYPTION_KEY);
        payload = JSON.parse(decrypted);
      } else {
        payload = parsed;
      }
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
    // هیچ رمز پیش‌فرضی وجود ندارد: تعیین رمز اولیه توسط مدیر الزامی است
    const password = String(body.password ?? '');
    if (weakPassword(password)) {
      return fail(`تعیین رمز اولیه الزامی است (حداقل ${PASSWORD_MIN_LENGTH} کاراکتر و متفاوت از رمز پیش‌فرض).`, 400, 'weak_password');
    }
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
        if (weakPassword(String(body.password))) {
          return fail(`رمز عبور باید حداقل ${PASSWORD_MIN_LENGTH} کاراکتر و متفاوت از رمز پیش‌فرض باشد.`, 400, 'weak_password');
        }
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
      'SELECT id, name, token_prefix, created_at, last_used_at, active FROM api_tokens WHERE org_id = ? AND active = 1 ORDER BY created_at DESC',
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
    const revoked = await env.DB.prepare('UPDATE api_tokens SET active = 0 WHERE id = ? AND org_id = ?').bind(tokenMatch[1], ORG_ID).run();
    if (!revoked.meta?.changes) return fail('توکن فعالی با این شناسه یافت نشد.', 404);
    await audit(env, account, 'ابطال', 'api_tokens', tokenMatch[1], 'ابطال توکن دسترسی', null, null, clientIp(request));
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
    const channels = ['sms', 'telegram', 'whatsapp', 'email'];
    const channel = channels.includes(body.channel) ? body.channel : 'email';
    const recipient = String(body.recipient || '').trim();
    if (!recipient) return fail('گیرنده الزامی است.', 400);
    const id = newId('ob-');
    await env.DB.prepare(
      `INSERT INTO outbox (id, org_id, channel, recipient, subject, body, status, created_at) VALUES (?, ?, ?, ?, ?, ?, 'queued', ?)`,
    ).bind(id, ORG_ID, channel, recipient, String(body.subject || ''), String(body.body || ''), nowIso()).run();
    return ok({ id, status: 'queued' });
  }

  // آمادگی اتصال به سامانه‌های مرتبط (مؤدیان، حسابداری، پیامک، ربات‌ها و…)
  if (path === '/integrations/status' && method === 'GET' && account) {
    const { results } = await env.DB.prepare('SELECT key, value FROM settings WHERE org_id = ?').bind(ORG_ID).all();
    const settingsMap = {};
    for (const row of results || []) settingsMap[row.key] = row.value;
    const tokenRow = await env.DB.prepare('SELECT COUNT(*) AS c FROM api_tokens WHERE org_id = ? AND active = 1').bind(ORG_ID).first();
    return ok({ items: integrationReadiness(env, settingsMap, { activeTokens: tokenRow?.c ?? 0 }) });
  }

  // هشدارهای هوشمند و تشخیص ناهنجاری از رکوردهای واقعی
  if (path === '/insights/alerts' && method === 'GET' && account) {
    const names = [
      'gg_warehouse_v1', 'gg_licenses_v1', 'gg_cmms_v1', 'gg_expiry_v1', 'gg_trace_v1',
      'gg_cold_chain_v1', 'gg_milk_intake_v1', 'gg_supplier_score_v1',
      'gg_letters_v1', 'gg_contracts_v1', 'gg_budget_v1',
    ];
    const data = {};
    for (const name of names) data[name] = await loadRecords(env, name, account);
    const items = buildInsights(data);
    const counts = { high: 0, medium: 0, low: 0 };
    for (const item of items) counts[item.severity] = (counts[item.severity] || 0) + 1;
    return ok({ items, counts });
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
