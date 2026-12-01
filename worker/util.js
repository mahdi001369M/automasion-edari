// توابع کمکی مشترک سرور (قابل تست با node --test)
/* -------------------------- کش لبه (Edge Cache) -------------------------- */
export const edgeCache = new Map();
export function edgeCacheGet(key) {
  const entry = edgeCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expires) { edgeCache.delete(key); return null; }
  return entry.value;
}
export function edgeCacheSet(key, value, ttlMs = 5000) {
  if (edgeCache.size > 200) {
    const first = edgeCache.keys().next().value;
    if (first !== undefined) edgeCache.delete(first);
  }
  edgeCache.set(key, { value, expires: Date.now() + ttlMs });
}

export function tokenizeText(text) {
  return String(text || '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((t) => t.length >= 2);
}

export function cosineRank(items, getText, terms) {
  const queryTokens = (terms || []).flatMap((t) => tokenizeText(t));
  if (!queryTokens.length) return (items || []).map((item) => ({ item, score: 0 }));
  const queryVec = {};
  for (const t of queryTokens) queryVec[t] = (queryVec[t] || 0) + 1;
  const N = (items || []).length || 1;
  const df = {};
  const itemTokens = (items || []).map((it) => {
    const toks = tokenizeText(getText(it));
    const uniq = new Set(toks);
    for (const t of uniq) df[t] = (df[t] || 0) + 1;
    return toks;
  });
  const idf = (t) => Math.log((N + 1) / ((df[t] || 0) + 1)) + 1;
  const scored = (items || []).map((it, i) => {
    const toks = itemTokens[i];
    const tf = {};
    for (const t of toks) tf[t] = (tf[t] || 0) + 1;
    let dot = 0, qn = 0, dn = 0;
    const vocab = new Set([...Object.keys(queryVec), ...Object.keys(tf)]);
    for (const t of vocab) {
      const qv = (queryVec[t] || 0) * idf(t);
      const dv = (tf[t] || 0) * idf(t);
      dot += qv * dv;
      qn += qv * qv;
      dn += dv * dv;
    }
    const score = qn && dn ? dot / (Math.sqrt(qn) * Math.sqrt(dn)) : 0;
    return { item: it, score };
  });
  return scored.sort((a, b) => b.score - a.score);
}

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

export const b64uToBuf = (s) => {
  const pad = s.length % 4 === 0 ? '' : '='.repeat(4 - (s.length % 4));
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + pad;
  const bin = atob(b64);
  const buf = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  return buf;
};

export const bufToB64u = (buf) => {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

export const maskEmail = (email = '') => {
  const [name, domain] = String(email).split('@');
  if (!domain) return email;
  return `${name.slice(0, 2)}***@${domain}`;
};

export async function sendWebPush(env, subscription) {
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) throw new Error('VAPID not configured');
  const publicKeyBuf = b64uToBuf(env.VAPID_PUBLIC_KEY);
  if (publicKeyBuf.length !== 65 || publicKeyBuf[0] !== 0x04) throw new Error('invalid VAPID public key');
  const x = publicKeyBuf.slice(1, 33);
  const y = publicKeyBuf.slice(33, 65);
  const jwk = {
    kty: 'EC', crv: 'P-256',
    d: env.VAPID_PRIVATE_KEY,
    x: bufToB64u(x),
    y: bufToB64u(y),
  };
  const privateKey = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const audience = new URL(subscription.endpoint).origin;
  const header = { typ: 'JWT', alg: 'ES256' };
  const payload = {
    aud: audience,
    exp: Math.floor(Date.now() / 1000) + 12 * 3600,
    sub: env.VAPID_SUBJECT || 'mailto:admin@goldengroup.ir',
  };
  const enc = (o) => bufToB64u(new TextEncoder().encode(JSON.stringify(o)));
  const signingInput = `${enc(header)}.${enc(payload)}`;
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, privateKey, new TextEncoder().encode(signingInput));
  const jwt = `${signingInput}.${bufToB64u(sig)}`;
  const res = await fetch(subscription.endpoint, {
    method: 'POST',
    headers: {
      'Authorization': `vapid t=${jwt}, k=${env.VAPID_PUBLIC_KEY}`,
      'TTL': '86400',
      'Urgency': 'normal',
    },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`push failed: ${res.status} ${text}`);
  }
  return { ok: true, status: res.status };
}

// ---------------------------- MFA TOTP helpers ----------------------------

/** تولید secret تصادفی base32 برای TOTP (32 کاراکتر) */
const BASE32_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export const generateTotpSecret = (length = 32) => {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  let out = '';
  for (let i = 0; i < length; i += 1) out += BASE32_CHARS[bytes[i] % BASE32_CHARS.length];
  return out;
};

/** تبدیل base32 به Uint8Array */
const base32Decode = (input) => {
  const clean = String(input || '').toUpperCase().replace(/[^A-Z2-7]/g, '');
  const bits = [];
  for (const c of clean) {
    const v = BASE32_CHARS.indexOf(c);
    if (v < 0) continue;
    for (let i = 4; i >= 0; i -= 1) bits.push((v >> i) & 1);
  }
  const out = new Uint8Array(Math.floor(bits.length / 8));
  for (let i = 0; i < out.length; i += 1) {
    let byte = 0;
    for (let j = 0; j < 8; j += 1) byte = (byte << 1) | (bits[i * 8 + j] || 0);
    out[i] = byte;
  }
  return out;
};

/** تولید کد TOTP 6 رقمی برای یک زمان مشخص */
export const totpCode = async (secret, timeMs = Date.now(), step = 30, digits = 6) => {
  const key = await crypto.subtle.importKey('raw', base32Decode(secret), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const counter = Math.floor(timeMs / 1000 / step);
  const buf = new ArrayBuffer(8);
  const view = new DataView(buf);
  view.setUint32(4, counter, false);
  view.setUint32(0, Math.floor(counter / 0x100000000), false);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, buf));
  const offset = sig[sig.length - 1] & 0x0f;
  const code = ((sig[offset] & 0x7f) << 24) | (sig[offset + 1] << 16) | (sig[offset + 2] << 8) | sig[offset + 3];
  return String(code % (10 ** digits)).padStart(digits, '0');
};

/** بررسی کد TOTP با پنجرهٔ ±1 گام */
export const verifyTotp = async (secret, code, window = 1) => {
  const now = Date.now();
  const step = 30_000;
  for (let i = -window; i <= window; i += 1) {
    const c = await totpCode(secret, now + i * step);
    if (c === String(code).trim()) return true;
  }
  return false;
};

/** تولید URI otpauth برای QR code */
export const totpUri = (secret, accountEmail, issuer = 'GOLDEN GROUP') =>
  `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(accountEmail)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&digits=6&period=30`;

/** تولید backup codes */
export const generateBackupCodes = (count = 8) => {
  const codes = [];
  for (let i = 0; i < count; i += 1) {
    const bytes = crypto.getRandomValues(new Uint8Array(4));
    codes.push(Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase());
  }
  return codes;
};

/** تبدیل IPv4 به عدد ۳۲ بیتی (نامعتبر ⇒ null) */
const ipv4ToInt = (value) => {
  const parts = String(value || '').split('.');
  if (parts.length !== 4) return null;
  let result = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const octet = Number(part);
    if (octet > 255) return null;
    result = result * 256 + octet;
  }
  return result >>> 0;
};

/** بررسی IP در allowlist (خالی = همه مجاز) — پشتیبانی کامل از CIDR نسخهٔ ۴ */
export const ipAllowed = (ip, allowlist) => {
  if (!Array.isArray(allowlist) || allowlist.length === 0) return true;
  const normalized = String(ip || '').trim().replace(/^::ffff:/i, '');
  const target = ipv4ToInt(normalized);
  for (const entry of allowlist) {
    const cidr = String(entry?.cidr || entry || '').trim();
    if (!cidr) continue;
    if (cidr === normalized) return true;
    if (cidr.includes('/')) {
      const [base, bitsRaw] = cidr.split('/');
      const bits = Number(bitsRaw);
      const baseInt = ipv4ToInt(base.trim());
      if (target !== null && baseInt !== null && Number.isInteger(bits) && bits >= 0 && bits <= 32) {
        const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
        if ((target & mask) === (baseInt & mask)) return true;
      }
      continue;
    }
    if (cidr.endsWith('.*') && normalized.startsWith(cidr.slice(0, -2))) return true;
    if (cidr.split('.').length === 3 && normalized.startsWith(cidr + '.')) return true;
  }
  return false;
};

/** تشخیص سال شمسی جاری از تاریخ میلادی */
export const persianYear = (date = new Date()) => {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return null;
  const gY = d.getUTCFullYear();
  const gM = d.getUTCMonth(); // 0-based
  const gD = d.getUTCDate();
  // سال شمسی جدید از ~۲۱ مارس (روز ۸۰) آغاز می‌شود
  if (gM < 2 || (gM === 2 && gD < 21)) return gY - 622;
  return gY - 621;
};

/** تشخیص سال میلادی جاری */
export const gregorianYear = (date = new Date()) => {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return null;
  return d.getUTCFullYear();
};

/** تبدیل عدد به ارقام فارسی */
export const toPersianDigits = (value) =>
  String(value ?? '').replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);

/** رمزگذاری AES-GCM برای بکاپ‌ها (کلید از env.BACKUP_ENCRYPTION_KEY) */
export const encryptBackup = async (plaintext, key) => {
  if (!key) return { encrypted: false, data: plaintext };
  const enc = new TextEncoder();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(key), 'PBKDF2', false, ['deriveKey']);
  const cryptoKey = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt'],
  );
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, cryptoKey, enc.encode(plaintext));
  const out = new Uint8Array(salt.length + iv.length + ct.byteLength);
  out.set(salt, 0); out.set(iv, salt.length); out.set(new Uint8Array(ct), salt.length + iv.length);
  let bin = '';
  for (let i = 0; i < out.length; i++) bin += String.fromCharCode(out[i]);
  return { encrypted: true, data: btoa(bin) };
};

export const decryptBackup = async (payload, key) => {
  if (!payload || payload.encrypted !== true) return payload && payload.data ? payload.data : payload;
  if (!key) throw new Error('کلید رمزگشایی بکاپ تنظیم نشده است.');
  const enc = new TextEncoder();
  const raw = atob(payload.data);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  const salt = bytes.slice(0, 16);
  const iv = bytes.slice(16, 28);
  const ct = bytes.slice(28);
  const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(key), 'PBKDF2', false, ['deriveKey']);
  const cryptoKey = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt'],
  );
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, cryptoKey, ct);
  return new TextDecoder().decode(pt);
};

export const parseApprovalBody = (body) => {
  const collection = String(body?.collection || '').trim();
  const recordId = String(body?.recordId || '').trim();
  const subject = String(body?.subject || '').trim();
  const steps = Array.isArray(body?.steps) ? body.steps.map((s) => String(s).trim()).filter(Boolean) : [];
  if (!collection || !recordId || !steps.length) {
    return { ok: false, error: 'اطلاعات ارسال برای تأیید ناقص است.' };
  }
  return { ok: true, collection, recordId, subject: subject || recordId, steps };
};
