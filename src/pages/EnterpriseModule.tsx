import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle, CheckCircle2, ChevronDown, Clock, Download, FileText, Info, Plus, Printer,
  Search, ShieldCheck, Trash2,
} from 'lucide-react';
import { Card, EmptyState, StatCard } from '../components/ui/Card';
import { Badge, DemoBadge } from '../components/ui/Badge';
import { Button, IconButton } from '../components/ui/Button';
import { Field, inputClass, Modal, primaryButtonClass, secondaryButtonClass, selectClass } from '../components/ui/Modal';
import { exportCsv, faNum, printHtml, todayFa, usePersistedState } from '../lib/ui';
import { api } from '../lib/api';

const SUBJECT_PREFERRED_KEYS = ['code', 'name', 'title', 'subject', 'item', 'sku', 'number', 'asset', 'id'];
function pickSubjectKey(columns: { key: string; type?: string }[]): string {
  for (const key of SUBJECT_PREFERRED_KEYS) {
    if (columns.some((c) => c.key === key)) return key;
  }
  const nonStatus = columns.find((c) => c.type !== 'status');
  return (nonStatus ?? columns[0])?.key ?? 'id';
}
import { enterpriseModuleById, type EnterpriseRecord, type ImplItem, type ImplState } from '../data/enterpriseModules';

const stateMeta: Record<ImplState, { label: string; tone: string }> = {
  ready: { label: 'پیاده‌سازی‌شده', tone: 'emerald' },
  partial: { label: 'نیمه‌کاره / محتاج تکمیل', tone: 'orange' },
  pending: { label: 'پیاده‌سازی نشده', tone: 'slate' },
};

const baseImpl: ImplItem[] = [
  { label: 'رابط کاربری', state: 'ready', detail: 'فهرست، جست‌وجو، فیلتر وضعیت، افزودن رکورد، تغییر وضعیت، حذف، ارسال برای تأیید، خروجی CSV، PDF رسمی با سربرگ سازمانی و چاپ' },
  { label: 'ذخیره‌سازی', state: 'ready', detail: 'ذخیرهٔ واقعی در D1 از طریق مجموعهٔ records؛ در قطع ارتباط، تغییر در مرورگر صف می‌شود و پس از اتصال ارسال می‌گردد' },
  { label: 'دادهٔ آغازین', state: 'partial', detail: 'رکوردهای نمونه برای نمایش گردش کار؛ با افزودن/ویرایش، دادهٔ عملیاتی جای آن‌ها را می‌گیرد' },
];

function statusTone(tones: Record<string, string>, value: string) {
  return tones[value] ?? 'slate';
}

export function EnterpriseModulePage({ moduleId }: { moduleId: string }) {
  const config = enterpriseModuleById(moduleId);
  const [rows, setRows] = usePersistedState<EnterpriseRecord[]>(config?.collection ?? 'gg_unknown_v1', config?.seed ?? []);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({});
  const [deleteTarget, setDeleteTarget] = useState<EnterpriseRecord | null>(null);
  const [toast, setToast] = useState('');
  const [showImpl, setShowImpl] = useState(true);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [instances, setInstances] = useState<Record<string, string>>({});
  const statusOptions = config?.statusOptions ?? [];
  const tones = useMemo(
    () => Object.fromEntries(statusOptions.map((option) => [option.value, option.tone])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [config?.statusOptions],
  );

  const statusKey = config?.statusKey ?? 'status';

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(''), 3200);
  };

  const refreshInstances = () => {
    api.instances().then((res) => {
      const map: Record<string, string> = {};
      for (const inst of res.items || []) map[inst.id] = inst.status;
      setInstances(map);
    }).catch(() => { /* offline: keep last */ });
  };

  useEffect(() => { refreshInstances(); }, []);

  if (!config) {
    return <EmptyState title="ماژول یافت نشد" description="شناسهٔ این ماژول در رجیستری وجود ندارد." />;
  }

  const statusLabel = (value: string) => config.statusOptions.find((option) => option.value === value)?.label ?? value;

  const submitForApproval = async (record: EnterpriseRecord) => {
    if (!config) return;
    if (!config.steps || config.steps.length === 0) {
      notify('این ماژول گردش کار تعریف‌شده ندارد.');
      return;
    }
    setSubmittingId(record.id);
    try {
      const subjectKey = pickSubjectKey(config.columns);
      const res = await api.startApproval(config.collection, record.id, String(record[subjectKey] ?? record.id), config.steps, { modulePath: config.path });
      const updated = { ...record, workflowInstanceId: res.instanceId, approvalStatus: 'running' };
      setRows((prev) => prev.map((r) => (r.id === record.id ? updated : r)));
      refreshInstances();
      notify('رکورد برای تأیید ارسال شد و در کارتابل قرار گرفت.');
    } catch (e) {
      notify(e instanceof Error ? e.message : 'خطا در ارسال برای تأیید.');
    } finally {
      setSubmittingId(null);
    }
  };

  const filtered = rows.filter((row) => {
    if (statusFilter !== 'all' && String(row[statusKey] ?? '') !== statusFilter) return false;
    if (!search.trim()) return true;
    const term = search.trim();
    return config.columns.some((column) => String(row[column.key] ?? '').includes(term));
  });

  const openCount = rows.filter((row) => config.statusOptions.find((option) => option.value === row[statusKey])?.open).length;
  const alertCount = rows.filter((row) => config.statusOptions.find((option) => option.value === row[statusKey])?.alert).length;
  const totalAmount = config.amountKey
    ? rows.reduce((sum, row) => sum + (Number(row[config.amountKey as string]) || 0), 0)
    : 0;

  const money = (value: number | string) => `${new Intl.NumberFormat('fa-IR').format(Number(value) || 0)} تومان`;

  const openForm = () => {
    const initial: Record<string, string> = {};
    for (const field of config.fields) initial[field.key] = field.type === 'select' ? field.options?.[0] ?? '' : '';
    setForm(initial);
    setOpen(true);
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const missing = config.fields.some((field) => field.required && !String(form[field.key] ?? '').trim());
    if (missing) {
      notify('فیلدهای ستاره‌دار الزامی هستند.');
      return;
    }
    const record: EnterpriseRecord = { id: `${config.id}-${Date.now()}` };
    for (const field of config.fields) {
      const raw = String(form[field.key] ?? '').trim();
      record[field.key] = field.type === 'number' ? Number(raw.replace(/[^\d.-]/g, '')) || 0 : raw;
    }
    const firstStatus = config.statusOptions[0]?.value ?? 'open';
    if (config.columns.some((column) => column.key === statusKey)) record[statusKey] = firstStatus;
    record.createdAt = todayFa();
    setRows((prev) => [record, ...prev]);
    notify('رکورد جدید ثبت و در پایگاه‌داده ذخیره شد.');
    setOpen(false);
  };

  const changeStatus = (id: string, value: string) => {
    setRows((prev) => prev.map((row) => (row.id === id ? { ...row, [statusKey]: value } : row)));
    notify(`وضعیت به «${statusLabel(value)}» تغییر کرد.`);
  };

  const remove = () => {
    if (!deleteTarget) return;
    setRows((prev) => prev.filter((row) => row.id !== deleteTarget.id));
    notify('رکورد حذف شد.');
    setDeleteTarget(null);
  };

  const cellValue = (row: EnterpriseRecord, key: string) => String(row[key] ?? '—');

  const exportList = () =>
    exportCsv(
      `gg-${config.id}`,
      config.columns.map((column) => column.label),
      filtered.map((row) => config.columns.map((column) => (column.type === 'status' ? statusLabel(String(row[column.key] ?? '')) : row[column.key] ?? ''))),
    );

  const exportPdf = () => {
    const link = document.createElement('a');
    link.href = api.recordsPdfUrl(config.collection, {
      title: config.title,
      columns: config.columns.map((column) => ({ key: column.key, label: column.label })),
    });
    link.download = `gg-${config.id}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    notify('خروجی PDF رسمی با سربرگ سازمانی در حال آماده‌سازی است.');
  };

  const printList = () =>
    printHtml(
      config.title,
      `<h1>${config.title} — ${faNum(filtered.length)} رکورد</h1>
       <p style="font-size:9pt;color:#64748b">این فهرست از رابط کاربری سامانه اتوماسیون چاپ شده است؛ رکوردهای نمونه با برچسب «داده آزمایشی» مشخص شده‌اند.</p>
       <table><thead><tr>${config.columns.map((column) => `<th>${column.label}</th>`).join('')}</tr></thead>
       <tbody>${filtered.map((row) => `<tr>${config.columns.map((column) => `<td>${column.type === 'status' ? statusLabel(String(row[column.key] ?? '')) : cellValue(row, column.key)}</td>`).join('')}</tr>`).join('')}</tbody></table>`,
    );

  const impl = [...baseImpl, ...(config.implExtra ?? [])];

  return (
    <div className="animate-fadeIn space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <Badge variant="brand" dot>ماژول سازمانی</Badge>
            <Badge variant="gold">GOLDEN GROUP</Badge>
          </div>
          <h1 className="text-xl font-extrabold text-brand-900 sm:text-2xl dark:text-cream-50">{config.title}</h1>
          <p className="mt-1 text-xs text-brand-900/55 sm:text-sm dark:text-brand-300">{config.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" icon={<Download size={15} />} onClick={exportList}>CSV</Button>
          <Button variant="secondary" size="sm" icon={<FileText size={15} />} onClick={exportPdf}>PDF رسمی</Button>
          <Button variant="secondary" size="sm" icon={<Printer size={15} />} onClick={printList}>چاپ</Button>
          <Button variant="gold" size="sm" icon={<Plus size={16} />} onClick={openForm}>رکورد جدید</Button>
        </div>
      </div>

      <Card padded={false}>
        <button
          type="button"
          onClick={() => setShowImpl((prev) => !prev)}
          className="flex w-full items-center justify-between gap-3 px-5 py-3 text-right"
          aria-expanded={showImpl}
        >
          <span className="flex flex-wrap items-center gap-2">
            <ShieldCheck size={16} className="text-brand-700 dark:text-gold-300" aria-hidden />
            <span className="text-[13px] font-bold text-brand-900 dark:text-cream-50">وضعیت واقعی پیاده‌سازی این ماژول</span>
            <Badge variant="emerald">رابط کاربری آماده</Badge>
            <Badge variant="blue">ذخیره‌سازی واقعی</Badge>
            {config.implExtra?.length ? <Badge variant="orange">{faNum(config.implExtra.length)} مورد ناتمام</Badge> : null}
          </span>
          <ChevronDown size={16} className={`shrink-0 text-brand-900/40 transition-transform dark:text-brand-300 ${showImpl ? 'rotate-180' : ''}`} aria-hidden />
        </button>
        {showImpl && (
          <div className="border-t border-brand-900/8 px-5 py-4 dark:border-brand-300/10">
            <ul className="grid gap-2 md:grid-cols-2">
              {impl.map((item) => (
                <li key={item.label} className="rounded-xl border border-brand-900/8 bg-cream-50/60 px-3 py-2.5 dark:border-brand-300/10 dark:bg-brand-950/40">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-brand-900 dark:text-cream-50">{item.label}</span>
                    <Badge variant={stateMeta[item.state].tone}>{stateMeta[item.state].label}</Badge>
                  </div>
                  <p className="mt-1 text-[11px] leading-5 text-brand-900/60 dark:text-brand-300">{item.detail}</p>
                </li>
              ))}
            </ul>
            {config.steps?.length ? (
              <div className="mt-4">
                <p className="mb-2 text-[11px] font-bold text-brand-900/60 dark:text-brand-300">گردش کار تعریف‌شده (با دکمهٔ تأیید به موتور گردش کار متصل می‌شود)</p>
                <ol className="flex flex-wrap items-center gap-1.5">
                  {config.steps.map((step, index) => (
                    <li key={step} className="flex items-center gap-1.5">
                      <span className="rounded-lg bg-brand-900/5 px-2 py-1 text-[11px] text-brand-900/75 dark:bg-brand-300/10 dark:text-brand-300">
                        {faNum(index + 1)}. {step}
                      </span>
                      {index < (config.steps?.length ?? 0) - 1 && <span className="text-brand-900/25" aria-hidden>←</span>}
                    </li>
                  ))}
                </ol>
              </div>
            ) : null}
          </div>
        )}
      </Card>

      {toast && (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-brand-600/25 bg-brand-50 px-4 py-2.5 text-xs font-medium text-brand-800 dark:border-brand-300/20 dark:bg-brand-600/10 dark:text-brand-300">
          <CheckCircle2 size={15} aria-hidden /> {toast}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard title="کل رکوردها" value={faNum(rows.length)} icon={<Info size={20} />} color={config.accent} />
        <StatCard title="در جریان" value={faNum(openCount)} icon={<Clock size={20} />} color="blue" />
        <StatCard title="نیازمند توجه" value={faNum(alertCount)} icon={<AlertTriangle size={20} />} color={alertCount ? 'red' : 'emerald'} />
        {config.amountKey ? (
          <StatCard title={config.amountLabel ?? 'مبلغ'} value={money(totalAmount)} icon={<ShieldCheck size={20} />} color="gold" hint="جمع ستون مبلغ در همین مجموعه" />
        ) : (
          <StatCard title="سطح دسترسی" value="نقش‌محور" icon={<ShieldCheck size={20} />} color="purple" hint="همان قواعد دسترسی سامانه" />
        )}
      </div>

      <Card title="فهرست رکوردها" subtitle="داده‌ها در پایگاه‌دادهٔ مرکزی ذخیره می‌شوند" action={<DemoBadge />}>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <div className="relative min-w-56 flex-1">
            <Search size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-brand-900/35 dark:text-brand-300" aria-hidden />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={`جست‌وجو در ${config.columns.slice(0, 3).map((column) => column.label).join('، ')}`}
              className={`${inputClass} pr-9`}
              aria-label="جست‌وجو در رکوردها"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className={`${selectClass} h-11 w-auto min-w-40`}
            aria-label="فیلتر وضعیت"
          >
            <option value="all">همهٔ وضعیت‌ها</option>
            {config.statusOptions.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title="رکوردی مطابق فیلتر نیست"
            description="عبارت جست‌وجو یا فیلتر وضعیت را تغییر دهید، یا اولین رکورد را ثبت کنید."
            action={<Button variant="secondary" size="sm" icon={<Plus size={15} />} onClick={openForm}>افزودن رکورد</Button>}
          />
        ) : (
          <div className="-mx-5 overflow-x-auto">
            <table className="w-full text-xs sm:text-sm">
              <thead>
                <tr className="border-y border-brand-900/8 bg-cream-50/70 text-brand-900/60 dark:border-brand-300/10 dark:bg-brand-950/40 dark:text-brand-300">
                  {config.columns.map((column) => (
                    <th key={column.key} className="whitespace-nowrap px-4 py-2.5 text-right font-semibold">{column.label}</th>
                  ))}
                  <th className="whitespace-nowrap px-4 py-2.5 text-right font-semibold">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-900/8 dark:divide-brand-300/10">
                {filtered.map((row) => (
                  <tr key={row.id} className="transition-colors hover:bg-cream-50/60 dark:hover:bg-brand-300/5">
                    {config.columns.map((column) => (
                      <td key={column.key} className="px-4 py-2.5 text-brand-900 dark:text-cream-100">
                        {column.key === statusKey || column.type === 'status' ? (
                          <div className="flex flex-col gap-1">
                            <Badge variant={statusTone(tones, String(row[column.key] ?? ''))} dot>{statusLabel(String(row[column.key] ?? ''))}</Badge>
                            {row.workflowInstanceId ? (
                              <Badge variant={instances[row.workflowInstanceId] === 'completed' ? 'emerald' : instances[row.workflowInstanceId] === 'rejected' ? 'red' : 'blue'}>
                                {instances[row.workflowInstanceId] === 'completed' ? 'تأیید شد' : instances[row.workflowInstanceId] === 'rejected' ? 'رد شد' : 'در جریان تأیید'}
                              </Badge>
                            ) : null}
                          </div>
                        ) : column.type === 'cost' ? (
                          <span className="tabular whitespace-nowrap">{new Intl.NumberFormat('fa-IR').format(Number(row[column.key]) || 0)}</span>
                        ) : (
                          <span className={column.type === 'number' || column.type === 'date' ? 'tabular whitespace-nowrap' : ''}>
                            {column.type === 'number' ? faNum(cellValue(row, column.key)) : cellValue(row, column.key)}
                          </span>
                        )}
                      </td>
                    ))}
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-1.5">
                        {!row.workflowInstanceId && config.steps && config.steps.length > 0 && (
                          <Button variant="secondary" size="sm" onClick={() => submitForApproval(row)} disabled={submittingId === row.id}>
                            {submittingId === row.id ? '...' : 'تأیید'}
                          </Button>
                        )}
                        <select
                          value={String(row[statusKey] ?? '')}
                          onChange={(event) => changeStatus(row.id, event.target.value)}
                          aria-label="تغییر وضعیت"
                          className="h-8 cursor-pointer rounded-lg border border-brand-900/12 bg-[color:var(--gg-card)] px-1.5 text-[11px] text-brand-900 dark:border-brand-300/15 dark:bg-brand-900 dark:text-cream-50"
                        >
                          {config.statusOptions.map((option) => (
                            <option key={option.value} value={option.value}>{option.label}</option>
                          ))}
                        </select>
                        <IconButton label="حذف رکورد" onClick={() => setDeleteTarget(row)}>
                          <Trash2 size={14} />
                        </IconButton>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {config.guides?.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {config.guides.map((guide) => (
            <Card key={guide.title} title={guide.title}>
              <ul className="space-y-2">
                {guide.items.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-xs text-brand-900/75 dark:text-brand-300">
                    <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-brand-600 dark:text-gold-300" aria-hidden />
                    {item}
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      ) : null}

      {config.related?.length ? (
        <Card title="ارتباط با ماژول‌های موجود" subtitle="برای جلوگیری از تکرار قابلیت، داده تکراری ساخته نشده است">
          <ul className="space-y-2">
            {config.related.map((item) => (
              <li key={item.to} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand-900/8 px-3 py-2 dark:border-brand-300/10">
                <div className="min-w-0">
                  <Link to={item.to} className="text-xs font-bold text-brand-700 hover:underline dark:text-gold-300">{item.label}</Link>
                  <p className="mt-0.5 text-[11px] text-brand-900/55 dark:text-brand-300">{item.note}</p>
                </div>
                <Link to={item.to} className="text-[11px] font-semibold text-brand-700 dark:text-gold-300">رفتن ←</Link>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <Modal
        open={open}
        title={`افزودن رکورد — ${config.title}`}
        subtitle="پس از ثبت، رکورد در پایگاه‌دادهٔ مرکزی ذخیره و برای همهٔ کاربران مجاز نمایش داده می‌شود."
        onClose={() => setOpen(false)}
        footer={
          <>
            <button type="button" className={secondaryButtonClass} onClick={() => setOpen(false)}>انصراف</button>
            <button type="submit" form="module-record-form" className={primaryButtonClass}>ثبت رکورد</button>
          </>
        }
      >
        <form id="module-record-form" onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
          {config.fields.map((field) => (
            <Field key={field.key} label={field.label} required={field.required}>
              {field.type === 'select' ? (
                <select
                  value={form[field.key] ?? ''}
                  onChange={(event) => setForm((prev) => ({ ...prev, [field.key]: event.target.value }))}
                  className={selectClass}
                >
                  {(field.options ?? []).map((option) => <option key={option} value={option}>{option}</option>)}
                </select>
              ) : (
                <input
                  type={field.type === 'number' ? 'number' : 'text'}
                  value={form[field.key] ?? ''}
                  onChange={(event) => setForm((prev) => ({ ...prev, [field.key]: event.target.value }))}
                  placeholder={field.placeholder}
                  className={inputClass}
                />
              )}
            </Field>
          ))}
          <p className="text-[11px] leading-5 text-brand-900/50 sm:col-span-2 dark:text-brand-300">
            وضعیت اولیهٔ رکورد «{config.statusOptions[0]?.label}» است و از ستون عملیات قابل تغییر است.
          </p>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        title="حذف رکورد"
        onClose={() => setDeleteTarget(null)}
        footer={
          <>
            <button type="button" className={secondaryButtonClass} onClick={() => setDeleteTarget(null)}>انصراف</button>
            <Button variant="danger" onClick={remove}>حذف قطعی</Button>
          </>
        }
      >
        <p className="text-sm text-brand-900/75 dark:text-brand-300">
          حذف این رکورد از پایگاه‌داده انجام می‌شود و در تاریخچهٔ رویدادها ثبت می‌گردد. ادامه می‌دهید؟
        </p>
      </Modal>
    </div>
  );
}
