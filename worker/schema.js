// ساختار پایگاه داده (SQLite/D1) — در اولین درخواست به‌صورت خودکار ایجاد می‌شود
export const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT)`,
  `CREATE TABLE IF NOT EXISTS orgs (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY, org_id TEXT NOT NULL, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
    role TEXT NOT NULL, permissions TEXT NOT NULL DEFAULT '[]', companies TEXT NOT NULL DEFAULT '[]',
    status TEXT NOT NULL DEFAULT 'active', password_hash TEXT, must_change INTEGER NOT NULL DEFAULT 1,
    manager_id TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, last_login_at TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY, account_id TEXT NOT NULL, created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL, user_agent TEXT, ip TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS login_attempts (
    key TEXT PRIMARY KEY, count INTEGER NOT NULL DEFAULT 0, window_start TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS records (
    org_id TEXT NOT NULL, collection TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL,
    company TEXT, version INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL, created_by TEXT, updated_by TEXT, deleted_at TEXT,
    PRIMARY KEY (org_id, collection, id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_records_collection ON records (org_id, collection, deleted_at)`,
  `CREATE TABLE IF NOT EXISTS collection_meta (
    org_id TEXT NOT NULL, collection TEXT NOT NULL, initialized INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (org_id, collection)
  )`,
  `CREATE TABLE IF NOT EXISTS push_subscriptions (
    id TEXT PRIMARY KEY,
    org_id TEXT NOT NULL,
    account_id TEXT NOT NULL,
    endpoint TEXT NOT NULL,
    p256dh TEXT NOT NULL,
    auth TEXT NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE (org_id, account_id, endpoint)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_push_subs_account ON push_subscriptions (org_id, account_id)`,
  `CREATE TABLE IF NOT EXISTS audit_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT, org_id TEXT NOT NULL, account_id TEXT,
    account_name TEXT, collection TEXT, record_id TEXT, action TEXT NOT NULL,
    summary TEXT, before_json TEXT, after_json TEXT, ip TEXT, created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_audit_org ON audit_log (org_id, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS serials (
    org_id TEXT NOT NULL, name TEXT NOT NULL, value INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (org_id, name)
  )`,
  `CREATE TABLE IF NOT EXISTS files (
    id TEXT PRIMARY KEY, org_id TEXT NOT NULL, name TEXT NOT NULL, mime TEXT, size INTEGER,
    object_key TEXT NOT NULL, checksum TEXT, uploaded_by TEXT, record_collection TEXT,
    record_id TEXT, created_at TEXT NOT NULL, deleted_at TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS workflow_instances (
    id TEXT PRIMARY KEY, org_id TEXT NOT NULL, workflow_id TEXT, workflow_name TEXT,
    subject TEXT, data TEXT, steps TEXT NOT NULL, status TEXT NOT NULL, current_step INTEGER NOT NULL DEFAULT 0,
    started_by TEXT, started_at TEXT NOT NULL, due_at TEXT, completed_at TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS workflow_tasks (
    id TEXT PRIMARY KEY, org_id TEXT NOT NULL, instance_id TEXT NOT NULL, step_index INTEGER NOT NULL,
    step_name TEXT, assignee_role TEXT, assignee_id TEXT, status TEXT NOT NULL DEFAULT 'pending',
    due_at TEXT, escalated INTEGER NOT NULL DEFAULT 0, decided_by TEXT, decided_at TEXT,
    note TEXT, created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_tasks_assignee ON workflow_tasks (org_id, assignee_id, status)`,
  `CREATE TABLE IF NOT EXISTS delegations (
    id TEXT PRIMARY KEY, org_id TEXT NOT NULL, from_account TEXT NOT NULL, to_account TEXT NOT NULL,
    starts_at TEXT NOT NULL, ends_at TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY, org_id TEXT NOT NULL, account_id TEXT, title TEXT NOT NULL,
    message TEXT NOT NULL, type TEXT NOT NULL DEFAULT 'info', read INTEGER NOT NULL DEFAULT 0,
    link TEXT, channel TEXT NOT NULL DEFAULT 'inapp', status TEXT NOT NULL DEFAULT 'sent',
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_notifications_account ON notifications (org_id, account_id, read)`,
  `CREATE TABLE IF NOT EXISTS outbox (
    id TEXT PRIMARY KEY, org_id TEXT NOT NULL, channel TEXT NOT NULL, recipient TEXT,
    subject TEXT, body TEXT, status TEXT NOT NULL DEFAULT 'queued', error TEXT,
    created_at TEXT NOT NULL, sent_at TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS signatures (
    id TEXT PRIMARY KEY, org_id TEXT NOT NULL, collection TEXT NOT NULL, record_id TEXT NOT NULL,
    code TEXT NOT NULL UNIQUE, signer_id TEXT, signer_name TEXT, title TEXT, official_number TEXT,
    hash TEXT NOT NULL, snapshot TEXT, created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS api_tokens (
    id TEXT PRIMARY KEY, org_id TEXT NOT NULL, name TEXT NOT NULL, token_hash TEXT NOT NULL,
    token_prefix TEXT, created_by TEXT, created_at TEXT NOT NULL, last_used_at TEXT,
    active INTEGER NOT NULL DEFAULT 1
  )`,
  `CREATE TABLE IF NOT EXISTS backups (
    id TEXT PRIMARY KEY, org_id TEXT NOT NULL, label TEXT, object_key TEXT, size INTEGER,
    records INTEGER, created_by TEXT, created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS settings (
    org_id TEXT NOT NULL, key TEXT NOT NULL, value TEXT NOT NULL, updated_at TEXT NOT NULL,
    PRIMARY KEY (org_id, key)
  )`,
  // تنظیمات ظاهر هر کاربر به‌صورت مستقل ذخیره می‌شود (تم شخصی، حالت نمایش، تم‌های اختصاصی)
  `CREATE TABLE IF NOT EXISTS user_prefs (
    org_id TEXT NOT NULL, account_id TEXT NOT NULL, data TEXT NOT NULL, updated_at TEXT NOT NULL,
    PRIMARY KEY (org_id, account_id)
  )`,
  // MFA (احراز هویت دومرحله‌ای TOTP) — secret رمزگذاری‌شده + فعال/غیرفعال
  `CREATE TABLE IF NOT EXISTS mfa_secrets (
    account_id TEXT PRIMARY KEY, org_id TEXT NOT NULL,
    secret TEXT NOT NULL, enabled INTEGER NOT NULL DEFAULT 0,
    backup_codes TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
  )`,
  // IP allowlist — محدودیت دسترسی به IP های مجاز (خالی = همه مجاز)
  `CREATE TABLE IF NOT EXISTS ip_allowlist (
    id TEXT PRIMARY KEY, org_id TEXT NOT NULL, cidr TEXT NOT NULL,
    label TEXT, created_by TEXT, created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_ip_allowlist_org ON ip_allowlist (org_id)`,
  // آموزش: محتوای بازنویسی‌شده توسط مدیر برای هر صفحه (تصویر، ویدئو، متن)
  `CREATE TABLE IF NOT EXISTS training_content (
    org_id TEXT NOT NULL, key TEXT NOT NULL, data TEXT NOT NULL,
    updated_by TEXT, updated_at TEXT NOT NULL, PRIMARY KEY (org_id, key)
  )`,
  // آموزش: پیشرفت هر کاربر در هر صفحه
  `CREATE TABLE IF NOT EXISTS training_progress (
    org_id TEXT NOT NULL, account_id TEXT NOT NULL, key TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'completed', completed_at TEXT, updated_at TEXT NOT NULL,
    PRIMARY KEY (org_id, account_id, key)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_training_progress_account ON training_progress (org_id, account_id)`,
  `CREATE INDEX IF NOT EXISTS idx_training_progress_key ON training_progress (org_id, key)`,
  // MFA pending tokens (مرحلهٔ دوم ورود)
  `CREATE TABLE IF NOT EXISTS mfa_pending (
    token TEXT PRIMARY KEY, account_id TEXT NOT NULL,
    created_at TEXT NOT NULL, expires_at TEXT NOT NULL
  )`,
];
