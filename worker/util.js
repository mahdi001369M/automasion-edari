// توابع کمکی مشترک سرور (قابل تست با node --test)
export const json = (data, status = 200, extraHeaders = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...extraHeaders,
    },
  });

export const fail = (message, status = 400, code = '') =>
  json({ ok: false, error: message, code }, status);

export const ok = (data = {}) => json({ ok: true, ...data });

export const nowIso = () => new Date().toISOString();

export const newId = (prefix = '') =>
  `${prefix}${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;

export const normalizeEmail = (value) => String(value ?? '').trim().toLowerCase();

export const ALL_PERMISSIONS = [
  'مشاهده', 'ایجاد', 'ویرایش', 'حذف', 'تأیید', 'رد', 'ارجاع', 'دانلود', 'چاپ',
  'خروجی گرفتن', 'مدیریت دسترسی',
];

export const ADMIN_ROLES = ['مدیرعامل گروه', 'مدیر ارشد', 'مدیر سامانه'];

export const can = (account, permission) => {
  if (!account) return false;
  if (ADMIN_ROLES.includes(account.role)) return true;
  const perms = Array.isArray(account.permissions) ? account.permissions : [];
  return perms.includes(permission);
};

export const isAdmin = (account) =>
  !!account && (ADMIN_ROLES.includes(account.role) || can(account, 'مدیریت دسترسی'));

export const canAudit = (account) =>
  isAdmin(account) || (account && account.role === 'حسابرس');

export const companyOf = (data) => {
  if (!data || typeof data !== 'object') return null;
  return data.factoryId ?? data.company ?? data.companyId ?? null;
};

const ALL_SCOPE = ['*', 'group', 'all'];

export const inCompanyScope = (account, company) => {
  if (!account) return false;
  if (isAdmin(account)) return true;
  const companies = Array.isArray(account.companies) ? account.companies : [];
  if (!companies.length) return false;
  if (companies.some((c) => ALL_SCOPE.includes(c))) return true;
  if (!company) return true;
  return companies.includes(company);
};

/** محدوده شرکت‌ها برای خواندن: رکوردهای بدون شرکت هم دیده می‌شوند */
export const visibleRecord = (account, record) => {
  if (!account) return false;
  if (isAdmin(account)) return true;
  const companies = Array.isArray(account.companies) ? account.companies : [];
  if (!companies.length) return false;
  if (companies.some((c) => ALL_SCOPE.includes(c))) return true;
  const c = companyOf(record);
  return !c || companies.includes(c);
};

/** مهلت انجام کار بر اساس ساعت SLA */
export const slaDueAt = (baseIso, hours) =>
  new Date(new Date(baseIso).getTime() + Math.max(1, Number(hours) || 48) * 3600_000).toISOString();

export const isOverdue = (dueIso, at = new Date()) =>
  !!dueIso && new Date(dueIso).getTime() < at.getTime();

/** سطح ارتقا بر اساس میزان تأخیر (هر ۲۴ ساعت یک سطح) */
export const escalationLevel = (dueIso, at = new Date()) => {
  if (!dueIso) return 0;
  const diff = at.getTime() - new Date(dueIso).getTime();
  if (diff <= 0) return 0;
  return Math.min(3, Math.floor(diff / 86_400_000) + 1);
};

export const toHex = (buffer) =>
  [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');

export const sha256 = async (text) =>
  toHex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));

const B64 = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** کد تصدیق ۸ کاراکتری از هش سند */
export const verificationCode = async (payload) => {
  const hash = await sha256(payload);
  let code = '';
  for (let i = 0; i < 8; i += 1) {
    code += B64[parseInt(hash.slice(i * 2, i * 2 + 2), 16) % B64.length];
  }
  return `${code.slice(0, 4)}-${code.slice(4)}`;
};

/** هش رمز عبور با PBKDF2-SHA256 */
export const hashPassword = async (password, iterations = 100_000) => {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, key, 256);
  return `pbkdf2$${iterations}$${btoa(String.fromCharCode(...salt))}$${btoa(String.fromCharCode(...new Uint8Array(bits)))}`;
};

export const verifyPassword = async (password, stored) => {
  if (!stored) return false;
  const [scheme, iter, saltB64, hashB64] = String(stored).split('$');
  if (scheme !== 'pbkdf2') return false;
  const salt = Uint8Array.from(atob(saltB64), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: Number(iter), hash: 'SHA-256' }, key, 256);
  const candidate = btoa(String.fromCharCode(...new Uint8Array(bits)));
  if (candidate.length !== hashB64.length) return false;
  let diff = 0;
  for (let i = 0; i < candidate.length; i += 1) diff |= candidate.charCodeAt(i) ^ hashB64.charCodeAt(i);
  return diff === 0;
};

export const randomToken = (bytes = 32) => {
  const arr = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...arr)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

/** پاک‌سازی داده ورودی برای ذخیره‌سازی (حذف undefined و محدودیت عمق) */
export const sanitizeData = (value, depth = 0) => {
  if (depth > 6) return null;
  if (value === null || value === undefined) return null;
  if (typeof value === 'string') return value.slice(0, 20_000);
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (Array.isArray(value)) return value.slice(0, 500).map((v) => sanitizeData(v, depth + 1));
  if (typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value).slice(0, 80)) {
      if (v === undefined) continue;
      out[String(k).slice(0, 80)] = sanitizeData(v, depth + 1);
    }
    return out;
  }
  return null;
};

export const csvEscape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

export const toCsv = (headers, rows) =>
  '\uFEFF' + [headers.map(csvEscape).join(','), ...rows.map((r) => r.map(csvEscape).join(','))].join('\r\n');

export const clientIp = (request) =>
  request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for') || 'local';

export const maskEmail = (email = '') => {
  const [name, domain] = String(email).split('@');
  if (!domain) return email;
  return `${name.slice(0, 2)}***@${domain}`;
};
