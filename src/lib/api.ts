// لایه ارتباط با سرور: احراز هویت، داده‌ها، فایل، گردش کار و گزارش‌ها
import type { OrgPolicy, ThemeState } from './theme';
import type { AiModelOption } from './ai-models';
import type { TrainingContent } from './training';
// فهرست مدل‌ها در ai-models.ts نگهداری می‌شود تا worker و فرانت یک منبع داشته باشند
export type { AiModelOption };
export interface ApiUser {
  id: string;
  name: string;
  email: string;
  role: string;
  permissions: string[];
  companies: string[];
  status: 'active' | 'inactive';
  orgId: string;
  mustChangePassword: boolean;
}

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(message: string, status = 0, code = '') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

let serverOnline = true;

export const apiStatus = () => serverOnline;

function setOnline(next: boolean) {
  if (serverOnline !== next) {
    serverOnline = next;
    window.dispatchEvent(new CustomEvent('gg-api-status', { detail: next }));
  }
}

export const isNetworkError = (error: unknown) =>
  !(error instanceof ApiError) || error.status === 0 || error.status >= 500;

type RequestOptions = Omit<RequestInit, 'body'> & { body?: unknown };

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, headers, ...rest } = options;
  const init: RequestInit = {
    ...rest,
    credentials: 'same-origin',
    headers: {
      'x-gg-csrf': '1',
      ...(body !== undefined && !(body instanceof FormData) ? { 'content-type': 'application/json' } : {}),
      ...(headers || {}),
    },
  };
  if (body !== undefined) init.body = body instanceof FormData ? body : JSON.stringify(body);

  let response: Response;
  try {
    response = await fetch(`/api${path}`, init);
  } catch {
    setOnline(false);
    throw new ApiError('ارتباط با سرور برقرار نیست. داده‌ها موقتاً در همین مرورگر ذخیره می‌شوند.', 0, 'offline');
  }
  setOnline(true);

  const text = await response.text();
  let data: Record<string, unknown> = {};
  if (text) {
    try { data = JSON.parse(text) as Record<string, unknown>; } catch { data = { raw: text }; }
  }
  if (!response.ok) {
    const message = typeof data.error === 'string' ? data.error : `خطای سرور (${response.status})`;
    throw new ApiError(message, response.status, typeof data.code === 'string' ? data.code : '');
  }
  return data as T;
}

const stripMeta = <T,>(items: T[]): T[] =>
  items.map((item) => {
    if (!item || typeof item !== 'object') return item;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(item as Record<string, unknown>)) {
      if (k.startsWith('_')) continue;
      out[k] = v;
    }
    return out as T;
  });

export const api = {
  login: (email: string, password: string) =>
    request<{ user: ApiUser; mfaRequired?: boolean; mfaToken?: string }>('/auth/login', { method: 'POST', body: { email, password } }),
  mfaVerify: (mfaToken: string, code: string) =>
    request<{ user: ApiUser }>('/auth/mfa/verify', { method: 'POST', body: { mfaToken, code } }),
  mfaSetup: () => request<{ secret: string; uri: string; enabled: boolean }>('/auth/mfa/setup', { method: 'POST' }),
  mfaEnable: (code: string) => request<{ enabled: boolean; backupCodes: string[] }>('/auth/mfa/enable', { method: 'POST', body: { code } }),
  mfaDisable: (code: string) => request<{ enabled: boolean }>('/auth/mfa/disable', { method: 'POST', body: { code } }),
  mfaStatus: () => request<{ enabled: boolean }>('/auth/mfa/status'),
  logout: () => request<{ ok: true }>('/auth/logout', { method: 'POST' }),
  me: () => request<{ user: ApiUser }>('/auth/me'),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ ok: true }>('/auth/password', { method: 'POST', body: { currentPassword, newPassword } }),

  getCollection: <T,>(collection: string) =>
    request<{ items: T[]; initialized: boolean }>(`/entities/${collection}`),
  putCollection: <T extends { id?: string; _version?: number }>(collection: string, items: T[]) => {
    const versions: Record<string, number> = {};
    for (const item of items) {
      if (item && typeof item === 'object' && item.id && item._version !== undefined) {
        versions[String(item.id)] = Number(item._version);
      }
    }
    return request<{ items: T[]; initialized: boolean; applied?: { created: number; updated: number; deleted: number } }>(
      `/entities/${collection}`,
      { method: 'PUT', body: { items: stripMeta(items), versions } },
    );
  },
  deleteRecord: (collection: string, id: string) =>
    request<{ ok: true }>(`/entities/${collection}/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  search: (q: string) => request<{ results: Record<string, unknown>[]; total: number }>(`/search?q=${encodeURIComponent(q)}`),

  health: () => request<{ status: string; records: number; accounts: number }>('/health'),

  tasks: () => request<{ items: WorkflowTask[] }>('/tasks'),
  decideTask: (id: string, decision: 'approve' | 'reject', note: string) =>
    request<{ status: string }>(`/tasks/${encodeURIComponent(id)}/decide`, { method: 'POST', body: { decision, note } }),
  escalateTasks: () => request<{ escalated: number }>('/tasks/escalate', { method: 'POST' }),
  startWorkflow: (workflowId: string, subject: string, data?: Record<string, unknown>) =>
    request<{ instanceId: string }>(`/workflows/${encodeURIComponent(workflowId)}/start`, { method: 'POST', body: { subject, data } }),
  startApproval: (collection: string, recordId: string, subject: string, steps: string[], data?: Record<string, unknown>) =>
    request<{ instanceId: string; existing?: boolean }>('/approvals/start', { method: 'POST', body: { collection, recordId, subject, steps, data } }),
  instances: () => request<{ items: WorkflowInstance[] }>('/instances'),
  // کد نمونه در سرور (D1) تخصیص می‌یابد تا در هیچ دستگاهی تکراری نشود
  nextLimsCode: () => request<{ code: string; value: number }>('/lims/next-code', { method: 'POST' }),

  vapidPublicKey: () => request<{ publicKey: string }>('/push/vapid-public-key'),
  subscribePush: (subscription: { endpoint: string; keys: { p256dh: string; auth: string } }) =>
    request<{ ok: true }>('/push/subscribe', { method: 'POST', body: subscription }),
  unsubscribePush: (endpoint: string) =>
    request<{ ok: true }>('/push/unsubscribe', { method: 'POST', body: { endpoint } }),
  testPush: () => request<{ sent: number; failed: number }>('/push/test', { method: 'POST' }),

  delegations: () => request<{ items: Delegation[] }>('/delegations'),
  createDelegation: (email: string, hours: number) =>
    request<{ id: string }>('/delegations', { method: 'POST', body: { email, hours } }),
  removeDelegation: (id: string) => request<{ ok: true }>(`/delegations/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  notifications: () => request<{ items: ServerNotification[] }>('/notifications'),
  readNotifications: (ids?: string[]) =>
    request<{ ok: true }>('/notifications/read', { method: 'POST', body: ids ? { ids } : { all: true } }),
  broadcast: (title: string, message: string, type: string) =>
    request<{ sent: number }>('/notifications/broadcast', { method: 'POST', body: { title, message, type } }),
  deleteNotification: (id: string) =>
    request<{ ok: true }>(`/notifications/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  audit: (params: { limit?: number; collection?: string; action?: string; q?: string } = {}) => {
    const qs = new URLSearchParams();
    if (params.limit) qs.set('limit', String(params.limit));
    if (params.collection && params.collection !== 'all') qs.set('collection', params.collection);
    if (params.action && params.action !== 'all') qs.set('action', params.action);
    if (params.q) qs.set('q', params.q);
    return request<{ items: AuditRow[] }>(`/audit?${qs.toString()}`);
  },

  kpis: (params: { from?: string; company?: string } = {}) => {
    const qs = new URLSearchParams();
    if (params.from) qs.set('from', params.from);
    if (params.company && params.company !== 'all') qs.set('company', params.company);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<Kpis>(`/kpis${suffix}`);
  },
  askAi: (question: string, model?: string) =>
    request<{ answer: string; model: string; scope: string; provider?: string }>('/ai/ask', { method: 'POST', body: { question, model } }),
  aiForm: (description: string, model?: string) =>
    request<{ fields: Record<string, unknown>[]; model: string }>('/ai/form', { method: 'POST', body: { description, model } }),
  ocr: (image: string, mime?: string) =>
    request<{ text: string; model: string }>('/ocr', { method: 'POST', body: { image, mime } }),
  aiExtract: (text: string, model?: string) =>
    request<{ extraction: AiExtraction; model: string }>('/ai/extract', { method: 'POST', body: { text, model } }),
  aiStatus: () => request<AiStatus>('/ai/status'),
  integrationStatus: () => request<{ items: IntegrationStatusItem[] }>('/integrations/status'),
  insightsAlerts: () =>
    request<{ items: InsightAlert[]; counts: { high: number; medium: number; low: number } }>('/insights/alerts'),

  nextSerial: (name = 'letters', options?: { year?: string; width?: number; calendar?: 'persian' | 'gregorian'; company?: string; secretariat?: string }) =>
    request<{ number: string; value: number; year: string }>('/serials/next', { method: 'POST', body: { name, ...options } }),

  uploadFile: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return request<{ file: { id: string; name: string; size: number; mime: string; url: string } }>('/files', {
      method: 'POST',
      body: form,
    });
  },
  fileUrl: (id: string) => `/api/files/${encodeURIComponent(id)}`,

  sign: (collection: string, recordId: string, title?: string) =>
    request<{ signature: { id: string; code: string; hash: string; signedAt: string; signer: string } }>('/signatures', {
      method: 'POST',
      body: { collection, recordId, title },
    }),
  signatures: () => request<{ items: SignatureRow[] }>('/signatures'),
  verify: (code: string) => request<VerifyResult>(`/verify/${encodeURIComponent(code)}`),

  backups: () => request<{ items: BackupRow[] }>('/backups'),
  createBackup: () => request<{ id: string; size: number }>('/backup', { method: 'POST' }),
  restoreBackup: (id: string, confirmation = 'RESTORE') =>
    request<{ restored: number }>(`/backups/${encodeURIComponent(id)}/restore`, {
      method: 'POST',
      body: { confirm: confirmation, acknowledgeDataLoss: true },
    }),
  deleteBackup: (id: string) => request<{ ok: true }>(`/backups/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  backupDownloadUrl: (id: string) => `/api/backups/${encodeURIComponent(id)}/download`,

  importItems: (collection: string, items: Record<string, unknown>[], mode: 'merge' | 'replace' = 'merge') =>
    request<{ imported: number }>('/import', { method: 'POST', body: { collection, items, mode } }),

  accounts: () => request<{ items: AccountRow[] }>('/admin/accounts'),
  createAccount: (payload: Record<string, unknown>) =>
    request<{ id: string }>('/admin/accounts', { method: 'POST', body: payload }),
  updateAccount: (id: string, payload: Record<string, unknown>) =>
    request<{ ok: true }>(`/admin/accounts/${encodeURIComponent(id)}`, { method: 'PUT', body: payload }),
  removeAccount: (id: string) =>
    request<{ ok: true }>(`/admin/accounts/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  tokens: () => request<{ items: TokenRow[] }>('/integrations/tokens'),
  createToken: (name: string) => request<{ token: string; id: string }>('/integrations/tokens', { method: 'POST', body: { name } }),
  removeToken: (id: string) => request<{ ok: true }>(`/integrations/tokens/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  outbox: () => request<{ items: OutboxRow[] }>('/outbox'),
  queueMessage: (payload: { channel: 'email' | 'sms' | 'telegram' | 'whatsapp'; recipient: string; subject: string; body: string }) =>
    request<{ id: string; status: string }>('/outbox', { method: 'POST', body: payload }),

  preferences: () => request<{ state: ThemeState | null; policy: OrgPolicy }>('/preferences'),
  savePreferences: (state: ThemeState) =>
    request<{ ok: true; policy: OrgPolicy; notice?: string }>('/preferences', { method: 'PUT', body: { state } }),
  orgPreferences: () => request<{ policy: OrgPolicy }>('/preferences/org'),
  saveOrgPreferences: (policy: OrgPolicy) =>
    request<{ ok: true; policy: OrgPolicy }>('/preferences/org', { method: 'PUT', body: { policy } }),

  settings: () => request<{ settings: Record<string, string> }>('/settings'),
  saveSettings: (settings: Record<string, string>) =>
    request<{ ok: true }>('/settings', { method: 'PUT', body: { settings } }),

  recordsPdfUrl: (collection: string, options: { title?: string; company?: string; columns?: { key: string; label: string }[] } = {}) => {
    const qs = new URLSearchParams({ collection });
    if (options.title) qs.set('title', options.title);
    if (options.company) qs.set('company', options.company);
    if (options.columns?.length) qs.set('columns', JSON.stringify(options.columns));
    return `/api/records-export?${qs.toString()}`;
  },

  training: () => request<TrainingSnapshot>('/training'),
  saveTrainingProgress: (key: string, status: 'started' | 'completed' = 'completed') =>
    request<{ key: string; completed: number }>('/training/progress', { method: 'POST', body: { key, status } }),
  resetTrainingProgress: (key: string) =>
    request<{ key: string }>('/training/progress', { method: 'POST', body: { key, reset: true } }),
  trainingProgressReport: () =>
    request<{ items: TrainingUserProgress[] }>('/training/admin/progress'),
  saveTrainingContent: (key: string, content: Partial<TrainingContent>) =>
    request<{ key: string; content: Partial<TrainingContent> }>(`/training/${encodeURIComponent(key)}`, { method: 'PUT', body: { content } }),
  resetTrainingContent: (key: string) =>
    request<{ key: string; reset: true }>(`/training/${encodeURIComponent(key)}`, { method: 'DELETE' }),
};

export interface TrainingOverride {
  key: string;
  data: Partial<TrainingContent>;
  updatedAt: string;
}

export interface TrainingSnapshot {
  overrides: TrainingOverride[];
  progress: { key: string; status: string; completed_at?: string | null }[];
  stats: { key: string; completed: number }[] | null;
}

export interface TrainingUserProgress {
  name: string;
  email: string;
  completed: number;
  keys: string[];
  lastAt: string;
}

export interface WorkflowTask {
  id: string;
  instance_id: string;
  instance_data?: string;
  step_name: string;
  assignee_id: string | null;
  status: string;
  due_at: string;
  created_at: string;
  subject: string;
  workflow_name: string;
  overdue: boolean;
  level: number;
  note?: string;
}

export interface WorkflowInstance {
  id: string;
  data?: string | Record<string, unknown>;
  workflow_name: string;
  subject: string;
  status: string;
  current_step: number;
  steps: string[];
  started_at: string;
  due_at: string;
  completed_at?: string;
}

export interface Delegation {
  id: string;
  from_name: string;
  to_name: string;
  starts_at: string;
  ends_at: string;
  active: number;
}

export interface ServerNotification {
  id: string;
  title: string;
  message: string;
  type: string;
  read: boolean;
  link?: string | null;
  created_at: string;
}

export interface AuditRow {
  id: number;
  account_name: string;
  action: string;
  collection: string | null;
  record_id: string | null;
  summary: string;
  before_json: string | null;
  after_json: string | null;
  ip: string | null;
  created_at: string;
}

export interface Kpis {
  total: {
    employees: number; letters: number; incoming: number; outgoing: number;
    contracts: number; expiringContracts: number; purchaseOpen: number; assets: number;
    pendingTasks: number; overdueTasks: number; avgDecisionHours: number; delayRate: number;
    documents: number; unreadNotifications: number;
  };
  byCompany: { company: string; letters: number; employees: number; contracts: number; assets: number }[];
  lettersByStatus: { name: string; value: number }[];
  overdueList: { id: string; subject: string; step: string; dueAt: string; level: number; assignee: string | null }[];
  scheduledReports: string[];
  lettersTrend?: { month: string; key: string; incoming: number; outgoing: number; internal: number; total: number }[];
  tasksByStatus?: { name: string; value: number }[];
  meetingsUpcoming?: { id: string; title: string; date: string; time: string; status: string }[];
  contractsExpiring?: { id: string; number: string; counterparty: string; endDate: string; status: string }[];
  recentActivity?: { id: number; account_name: string; action: string; collection: string | null; summary: string; created_at: string }[];
  health?: {
    db: string; responseMs: number; records: number; activeAccounts: number; activeSessions: number;
    backups: number; lastBackupAt: string | null; storage: string; ai: string;
    aiModel?: string; aiProvider?: string; checkedAt: string;
  };
}

export interface AiStatus {
  configured: boolean;
  model: string;
  models: AiModelOption[];
  provider: string;
}

export interface AiExtraction {
  summary?: string;
  parties?: string[];
  amount?: string;
  deadline?: string;
  obligations?: string[];
  risks?: string[];
  actionItems?: string[];
}

export interface IntegrationStatusItem {
  id: string;
  title: string;
  category: string;
  status: 'ready' | 'partial' | 'missing';
  ready: boolean;
  missing: string[];
  note: string;
  docs?: string[];
}

export interface InsightAlert {
  id: string;
  severity: 'high' | 'medium' | 'low';
  category: string;
  title: string;
  detail: string;
  link: string;
  collection: string;
  recordId: string;
}

export interface SignatureRow {
  id: string;
  collection: string;
  record_id: string;
  code: string;
  signer_name: string;
  title: string;
  official_number: string;
  created_at: string;
}

export interface VerifyResult {
  verified: boolean;
  code: string;
  title: string;
  officialNumber: string;
  signer: string;
  signedAt: string;
  hash: string;
  organization: string;
  message: string;
}

export interface BackupRow {
  id: string;
  label: string;
  size: number;
  records: number;
  created_by: string;
  created_at: string;
}

export interface AccountRow {
  id: string;
  name: string;
  email: string;
  role: string;
  permissions: string[];
  companies: string[];
  status: string;
  must_change: number;
  last_login_at: string | null;
}

export interface TokenRow {
  id: string;
  name: string;
  token_prefix: string;
  created_at: string;
  last_used_at: string | null;
  active: number;
}

export interface OutboxRow {
  id: string;
  channel: string;
  recipient: string;
  subject: string;
  status: string;
  error: string | null;
  created_at: string;
}
