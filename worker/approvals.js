// شروع تأیید رکورد ماژول‌های سازمانی روی موتور گردش کار.
// این بخش از index.js جدا شده تا مسیر /api/approvals/start و قاعدهٔ
// «برای هر رکورد تنها یک گردش تأیید در جریان» مستقل از پایگاه داده تست شود.
import { sanitizeData } from './util.js';

export const APPROVAL_WORKFLOW_ID = 'module-approval';
export const APPROVAL_WORKFLOW_NAME = 'تأیید رکورد ماژول سازمانی';

/** ۱۰ جای‌نگهدار و ۱۰ مقدار؛ کم‌شدن یکی از bindها همان خطای ۵۰۰ قدیمی را می‌دهد */
export const APPROVAL_INSERT_SQL = `INSERT INTO workflow_instances (id, org_id, workflow_id, workflow_name, subject, data, steps, status, current_step, started_by, started_at, due_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'running', 0, ?, ?, ?)`;

export const APPROVAL_RUNNING_SQL =
  "SELECT id, data FROM workflow_instances WHERE org_id = ? AND workflow_id = ? AND status = 'running' ORDER BY started_at DESC LIMIT 500";

/** دادهٔ گردش کار؛ collection و recordId برای همگام‌سازی وضعیت رکورد لازم است */
export const approvalInstanceData = ({ collection, recordId, subject, data }) =>
  sanitizeData({ collection, recordId, recordTitle: subject, ...(data || {}) });

const parseData = (value) => {
  if (!value) return {};
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value) || {};
  } catch {
    return {};
  }
};

/** گردش تأیید در جریان برای همین رکورد (جلوگیری از ارسال چندباره به کارتابل) */
export const findRunningApproval = (rows, collection, recordId) =>
  (rows || []).find((row) => {
    const info = parseData(row?.data);
    return info.collection === collection && info.recordId === recordId;
  }) || null;

/**
 * یک گردش تأیید برای رکورد می‌سازد؛ اگر همان رکورد از قبل در کارتابل در جریان باشد،
 * همان گردش برگردانده می‌شود تا وظیفهٔ تکراری ساخته نشود.
 */
export async function startModuleApproval(db, {
  id, orgId, collection, recordId, subject, steps, data, accountId, now, dueAt,
}) {
  const { results } = await db.prepare(APPROVAL_RUNNING_SQL).bind(orgId, APPROVAL_WORKFLOW_ID).all();
  const existing = findRunningApproval(results, collection, recordId);
  if (existing) return { instanceId: existing.id, existing: true };
  await db.prepare(APPROVAL_INSERT_SQL).bind(
    id, orgId, APPROVAL_WORKFLOW_ID, APPROVAL_WORKFLOW_NAME, subject,
    JSON.stringify(approvalInstanceData({ collection, recordId, subject, data })),
    JSON.stringify(steps), accountId, now, dueAt,
  ).run();
  return { instanceId: id, existing: false };
}
