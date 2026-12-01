import { useCallback, useEffect, useMemo, useState } from 'react';
import { Card, CardSkeleton, EmptyState } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Drawer, Modal, Field, inputClass, textareaClass, primaryButtonClass, secondaryButtonClass } from '../components/ui/Modal';
import { Link } from 'react-router-dom';
import { api, type Delegation, type WorkflowInstance, type WorkflowTask } from '../lib/api';
import { enterpriseModules } from '../data/enterpriseModules';
import { faNum } from '../lib/ui';
import {
  ClipboardList, AlertTriangle, CheckCircle2, XCircle, UserRoundCheck, RefreshCw,
  Clock, ArrowLeftRight, Search, Filter, Inbox, Timer, GitBranch,
} from 'lucide-react';

const statusLabels: Record<string, string> = {
  running: 'در جریان', completed: 'تکمیل‌شده', rejected: 'رد‌شده',
};

const taskStatusLabels: Record<string, string> = {
  pending: 'در انتظار', approved: 'تأیید شده', rejected: 'رد شده',
};

export function Cartable() {
  const [tasks, setTasks] = useState<WorkflowTask[]>([]);
  const [instances, setInstances] = useState<WorkflowInstance[]>([]);
  const [delegations, setDelegations] = useState<Delegation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<{ text: string; tone: 'ok' | 'error' } | null>(null);
  const [decision, setDecision] = useState<{ task: WorkflowTask; type: 'approve' | 'reject' } | null>(null);
  const [note, setNote] = useState('');
  const [delegateOpen, setDelegateOpen] = useState(false);
  const [delegateForm, setDelegateForm] = useState({ email: '', hours: 24 });
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const [detail, setDetail] = useState<WorkflowTask | null>(null);

  const notify = (text: string, tone: 'ok' | 'error' = 'ok') => {
    setToast({ text, tone });
    window.setTimeout(() => setToast(null), 4000);
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [taskRes, instanceRes, delegationRes] = await Promise.all([
        api.tasks(), api.instances(), api.delegations(),
      ]);
      setTasks(taskRes.items);
      setInstances(instanceRes.items);
      setDelegations(delegationRes.items);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'دریافت کارتابل ناموفق بود');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const submitDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!decision) return;
    try {
      await api.decideTask(decision.task.id, decision.type, note);
      notify(decision.type === 'approve' ? 'تصمیم شما ثبت و مرحله بعد فعال شد.' : 'گردش کار رد شد و به آغازکننده اطلاع داده شد.');
      setDecision(null);
      setDetail(null);
      setNote('');
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'ثبت تصمیم ناموفق بود', 'error');
    }
  };

  const escalate = async () => {
    try {
      const res = await api.escalateTasks();
      notify(res.escalated ? `${faNum(res.escalated)} کار تأخیردار به مدیر بالاتر ارتقا یافت.` : 'کار تأخیرداری برای ارتقا وجود ندارد.');
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'ارتقای کارها ناموفق بود', 'error');
    }
  };

  const addDelegate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createDelegation(delegateForm.email, delegateForm.hours);
      notify('جانشین تعیین شد؛ کارهای شما در این بازه برای او نمایش داده می‌شود.');
      setDelegateOpen(false);
      setDelegateForm({ email: '', hours: 24 });
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'تعیین جانشین ناموفق بود', 'error');
    }
  };

  const pending = tasks.filter((t) => t.status === 'pending');
  const overdue = pending.filter((t) => t.overdue);
  const running = instances.filter((i) => i.status === 'running');

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return tasks.filter((task) => {
      if (statusFilter !== 'all' && task.status !== statusFilter) return false;
      if (onlyOverdue && !task.overdue) return false;
      if (!term) return true;
      return [task.subject, task.workflow_name, task.step_name, taskStatusLabels[task.status] ?? task.status]
        .some((value) => String(value ?? '').toLowerCase().includes(term));
    });
  }, [tasks, query, statusFilter, onlyOverdue]);

  const filteredInstances = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return instances;
    return instances.filter((instance) => [instance.subject, instance.workflow_name, statusLabels[instance.status] ?? instance.status]
      .some((value) => String(value ?? '').toLowerCase().includes(term)));
  }, [instances, query]);

  const relatedInstance = detail ? instances.find((instance) => instance.id === detail.instance_id) : undefined;
  const recordLink = useMemo(() => {
    if (!relatedInstance) return null;
    const data = typeof relatedInstance.data === 'string' ? (() => { try { return JSON.parse(relatedInstance.data as string); } catch { return null; } })() : relatedInstance.data;
    if (!data || typeof data !== 'object') return null;
    const collection = (data as Record<string, unknown>).collection;
    const recordId = (data as Record<string, unknown>).recordId;
    if (typeof collection !== 'string' || typeof recordId !== 'string') return null;
    const mod = enterpriseModules.find((m) => m.collection === collection);
    if (!mod) return null;
    return { to: mod.path, label: String((data as Record<string, unknown>).recordTitle ?? recordId) };
  }, [relatedInstance]);

  return (
    <div className="animate-fadeIn space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-brand-900 sm:text-2xl dark:text-cream-50">کارتابل من</h1>
          <p className="mt-1 text-xs text-brand-900/55 sm:text-sm dark:text-brand-300">
            کارهای در انتظار تصمیم، مهلت پاسخ و جانشینی — {faNum(filtered.length)} از {faNum(tasks.length)} کار
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => setDelegateOpen(true)} className={secondaryButtonClass}>
            <UserRoundCheck size={16} /> تعیین جانشین
          </button>
          <button onClick={escalate} className={secondaryButtonClass}>
            <ArrowLeftRight size={16} /> ارتقای تأخیردارها
          </button>
          <button onClick={() => void load()} className={primaryButtonClass}>
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} /> به‌روزرسانی
          </button>
        </div>
      </div>

      {toast && (
        <div
          role={toast.tone === 'ok' ? 'status' : 'alert'}
          className={`rounded-xl border px-4 py-2.5 text-sm ${toast.tone === 'ok' ? 'border-brand-600/25 bg-brand-600/8 text-brand-800 dark:text-brand-300' : 'border-red-500/25 bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300'}`}
        >
          {toast.text}
        </div>
      )}
      {error && <div role="alert" className="rounded-xl border border-red-500/25 bg-red-50 px-4 py-2.5 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">{error}</div>}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { label: 'در انتظار تصمیم', value: pending.length, icon: <Inbox size={18} />, tone: 'text-sky-700 dark:text-sky-300' },
          { label: 'تأخیردار', value: overdue.length, icon: <Timer size={18} />, tone: 'text-red-600 dark:text-red-300' },
          { label: 'گردش کار در جریان', value: running.length, icon: <GitBranch size={18} />, tone: 'text-brand-700 dark:text-brand-300' },
          { label: 'جانشینی فعال', value: delegations.filter((d) => d.active).length, icon: <UserRoundCheck size={18} />, tone: 'text-gold-700 dark:text-gold-300' },
        ].map((item) => (
          <Card key={item.label}>
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] text-brand-900/55 dark:text-brand-300">{item.label}</p>
                <p className={`tabular mt-1 text-2xl font-extrabold ${item.tone}`}>{faNum(item.value)}</p>
              </div>
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-900/5 text-brand-700 dark:bg-brand-300/10 dark:text-brand-300">{item.icon}</span>
            </div>
          </Card>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-52 flex-1">
          <Search size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-brand-900/35" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="جست‌وجوی زنده در موضوع، گردش کار و مرحله..."
            aria-label="جست‌وجوی کارتابل"
            className={`${inputClass} pr-9`}
          />
        </div>
        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)}
          aria-label="فیلتر وضعیت کار"
          className={`${inputClass} w-auto`}
        >
          <option value="all">همه وضعیت‌ها</option>
          <option value="pending">در انتظار</option>
          <option value="approved">تأیید شده</option>
          <option value="rejected">رد شده</option>
        </select>
        <button
          onClick={() => setOnlyOverdue((value) => !value)}
          aria-pressed={onlyOverdue}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors ${onlyOverdue
            ? 'border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300'
            : 'border-brand-900/12 bg-[color:var(--gg-card)] text-brand-800 hover:bg-cream-50 dark:border-brand-300/15 dark:bg-brand-950/40 dark:text-cream-100 dark:hover:bg-brand-800/60'}`}
        >
          <Filter size={14} /> فقط تأخیردارها
        </button>
      </div>

      {loading && tasks.length === 0 ? (
        <CardSkeleton rows={5} />
      ) : (
        <Card title="کارهای من" subtitle="برای دیدن جزئیات و ثبت تصمیم، روی هر ردیف کلیک کنید" padded={false}>
          {filtered.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-brand-900/8 text-brand-900/55 dark:border-brand-300/10 dark:text-brand-300">
                  {['موضوع', 'گردش کار', 'مرحله', 'مهلت', 'وضعیت', 'عملیات'].map((header) => (
                    <th key={header} className="whitespace-nowrap px-3 py-3 text-right text-xs font-semibold">{header}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((task) => (
                  <tr key={task.id} className="border-b border-brand-900/5 transition-colors hover:bg-cream-50 dark:border-brand-300/5 dark:hover:bg-brand-300/5">
                    <td className="px-3 py-2.5">
                      <button onClick={() => setDetail(task)} className="text-right text-xs font-semibold text-brand-900 hover:text-gold-700 dark:text-cream-50">
                        {task.subject}
                      </button>
                    </td>
                    <td className="px-3 py-2.5 text-xs text-brand-900/70 dark:text-brand-300">{task.workflow_name}</td>
                    <td className="px-3 py-2.5 text-xs text-brand-900/70 dark:text-brand-300">{task.step_name}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-xs">
                      {task.overdue ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-red-600 dark:text-red-300">
                          <AlertTriangle size={12} /> تأخیر (سطح {faNum(task.level)})
                        </span>
                      ) : (
                        <span className="tabular text-brand-900/70 dark:text-brand-300">{new Date(task.due_at).toLocaleDateString('fa-IR')}</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <Badge variant={task.status === 'pending' ? 'orange' : task.status === 'approved' ? 'emerald' : 'red'} dot>
                        <Clock size={11} /> {taskStatusLabels[task.status] ?? task.status}
                      </Badge>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => setDecision({ task, type: 'approve' })}
                          disabled={task.status !== 'pending'}
                          title="تأیید"
                          aria-label={`تأیید ${task.subject}`}
                          className="rounded-lg p-1.5 text-brand-700 hover:bg-brand-600/10 disabled:opacity-30 dark:text-brand-300"
                        ><CheckCircle2 size={15} /></button>
                        <button
                          onClick={() => setDecision({ task, type: 'reject' })}
                          disabled={task.status !== 'pending'}
                          title="رد"
                          aria-label={`رد ${task.subject}`}
                          className="rounded-lg p-1.5 text-red-600 hover:bg-red-50 disabled:opacity-30 dark:hover:bg-red-500/10"
                        ><XCircle size={15} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          )}
          {filtered.length === 0 && (
            <div className="p-4">
            <EmptyState
                icon={<ClipboardList size={22} />}
                title={tasks.length === 0 ? 'نبود اطلاعات' : 'کاری با این فیلتر یافت نشد'}
                description={tasks.length === 0 ? 'کاری در کارتابل شما ثبت نشده است.' : 'عبارت جست‌وجو یا فیلترها را تغییر دهید.'}
                action={tasks.length > 0 ? <button onClick={() => { setQuery(''); setStatusFilter('all'); setOnlyOverdue(false); }} className={secondaryButtonClass}>پاک‌کردن فیلترها</button> : undefined}
              />
            </div>
          )}
        </Card>
      )}

      <Card
        title="گردش کارهای در جریان"
        subtitle={`${faNum(filteredInstances.length)} مورد${query ? ' مطابق جست‌وجو' : ''}`}
      >
        <div className="space-y-3">
          {filteredInstances.slice(0, 12).map((instance) => (
            <div key={instance.id} className="rounded-xl border border-brand-900/8 p-4 dark:border-brand-300/10">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-brand-900 dark:text-cream-50">{instance.subject}</p>
                <Badge variant={instance.status === 'running' ? 'blue' : instance.status === 'completed' ? 'emerald' : 'red'} dot>
                  {statusLabels[instance.status] ?? instance.status}
                </Badge>
              </div>
              <p className="mt-1 text-[11px] text-brand-900/55 dark:text-brand-300">
                {instance.workflow_name} — مرحله {faNum(instance.current_step + 1)} از {faNum(instance.steps.length)}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {instance.steps.map((step, index) => (
                  <span
                    key={`${instance.id}-${index}`}
                    className={`rounded-lg px-2 py-1 text-[11px] ${index < instance.current_step
                      ? 'bg-brand-600/10 text-brand-700 dark:text-brand-300'
                      : index === instance.current_step && instance.status === 'running'
                        ? 'bg-gold-500/16 text-gold-700 dark:text-gold-300'
                        : 'bg-brand-900/5 text-brand-900/50 dark:bg-brand-300/8 dark:text-brand-300/70'}`}
                  >
                    {step}
                  </span>
                ))}
              </div>
            </div>
          ))}
          {filteredInstances.length === 0 && (
            <EmptyState icon={<GitBranch size={22} />} title="نبود اطلاعات" description="گردش کاری مطابق این جست‌وجو اجرا نشده است." />
          )}
        </div>
      </Card>

      <Drawer
        open={!!detail}
        title={detail?.subject ?? 'جزئیات کار'}
        subtitle={detail ? `${detail.workflow_name} — مرحله ${detail.step_name}` : undefined}
        onClose={() => setDetail(null)}
        footer={detail ? (
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setDecision({ task: detail, type: 'approve' })}
              disabled={detail.status !== 'pending'}
              className={`${primaryButtonClass} flex-1 disabled:opacity-45`}
            ><CheckCircle2 size={15} /> تأیید کار</button>
            <button
              onClick={() => setDecision({ task: detail, type: 'reject' })}
              disabled={detail.status !== 'pending'}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-red-500/25 px-3 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-45 dark:hover:bg-red-500/10"
            ><XCircle size={15} /> رد کار</button>
          </div>
        ) : undefined}
      >
        {detail && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={detail.status === 'pending' ? 'orange' : detail.status === 'approved' ? 'emerald' : 'red'} dot>
                {taskStatusLabels[detail.status] ?? detail.status}
              </Badge>
              {detail.overdue && <Badge variant="red" dot>تأخیردار</Badge>}
              <Badge variant="gold">سطح {faNum(detail.level)}</Badge>
            </div>
            <dl className="grid grid-cols-2 gap-2 text-xs">
              {[
                ['گردش کار', detail.workflow_name],
                ['مرحله جاری', detail.step_name],
                ['مهلت پاسخ', new Date(detail.due_at).toLocaleString('fa-IR')],
                ['تاریخ ایجاد', new Date(detail.created_at).toLocaleString('fa-IR')],
                ['شناسه کار', detail.id],
                ['شناسه گردش', detail.instance_id],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl bg-brand-900/4 p-2.5 dark:bg-brand-300/8">
                  <dt className="text-[10px] text-brand-900/45 dark:text-brand-300">{label}</dt>
                  <dd className="mt-0.5 break-all font-semibold text-brand-900 dark:text-cream-50">{value || '—'}</dd>
                </div>
              ))}
            </dl>
            {detail.note && (
              <div className="rounded-xl border border-brand-900/8 p-3 text-xs leading-6 text-brand-900/70 dark:border-brand-300/10 dark:text-brand-300">
                <p className="mb-1 font-semibold text-brand-900 dark:text-cream-50">توضیح ثبت‌شده</p>
                {detail.note}
              </div>
            )}
            {recordLink && (
              <div className="rounded-xl border border-brand-600/25 bg-brand-600/8 px-3 py-2 text-xs dark:border-brand-300/20 dark:bg-brand-600/10">
                <Link to={recordLink.to} className="font-semibold text-brand-700 hover:underline dark:text-brand-300">رفتن به رکورد مرتبط: {recordLink.label} ←</Link>
              </div>
            )}
            {relatedInstance && (
              <div>
                <p className="mb-1.5 text-xs font-semibold text-brand-900/70 dark:text-brand-300">مسیر گردش کار</p>
                <div className="flex flex-wrap gap-1.5">
                  {relatedInstance.steps.map((step, index) => (
                    <span
                      key={`${relatedInstance.id}-${index}`}
                      className={`rounded-lg px-2 py-1 text-[11px] ${index < relatedInstance.current_step
                        ? 'bg-brand-600/10 text-brand-700 dark:text-brand-300'
                        : index === relatedInstance.current_step
                          ? 'bg-gold-500/16 text-gold-700 dark:text-gold-300'
                          : 'bg-brand-900/5 text-brand-900/50 dark:bg-brand-300/8 dark:text-brand-300/70'}`}
                    >
                      {faNum(index + 1)}. {step}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {detail.status !== 'pending' && (
              <p className="rounded-xl border border-brand-900/8 bg-brand-900/4 px-3 py-2 text-[11px] text-brand-900/60 dark:border-brand-300/10 dark:bg-brand-300/8 dark:text-brand-300">
                این کار قبلاً تعیین تکلیف شده است و امکان تغییر تصمیم از کارتابل وجود ندارد.
              </p>
            )}
          </div>
        )}
      </Drawer>

      <Modal open={decision !== null} title={decision?.type === 'approve' ? 'تأیید کار' : 'رد کار'} subtitle={decision?.task.subject} onClose={() => { setDecision(null); setNote(''); }}>
        <form onSubmit={submitDecision} className="space-y-4">
          <Field label="توضیح تصمیم (اختیاری)">
            <textarea value={note} onChange={(e) => setNote(e.target.value)} className={textareaClass} placeholder="دلیل تأیید یا رد..." />
          </Field>
          <div className="flex items-center gap-3">
            <button type="submit" className={`${primaryButtonClass} flex-1`}>
              {decision?.type === 'approve' ? 'ثبت تأیید' : 'ثبت رد'}
            </button>
            <button type="button" onClick={() => { setDecision(null); setNote(''); }} className={secondaryButtonClass}>انصراف</button>
          </div>
        </form>
      </Modal>

      <Modal open={delegateOpen} title="تعیین جانشین" subtitle="در بازه تعیین‌شده، کارهای شما برای جانشین نمایش داده می‌شود" onClose={() => setDelegateOpen(false)}>
        <form onSubmit={addDelegate} className="space-y-4">
          <Field label="ایمیل جانشین" required>
            <input dir="ltr" type="email" value={delegateForm.email} onChange={(e) => setDelegateForm({ ...delegateForm, email: e.target.value })} className={inputClass} placeholder="m.ahmadi@goldengroup.ir" required />
          </Field>
          <Field label="مدت جانشینی (ساعت)">
            <input type="number" min={1} max={720} value={delegateForm.hours} onChange={(e) => setDelegateForm({ ...delegateForm, hours: Number(e.target.value) })} className={inputClass} />
          </Field>
          <div className="flex items-center gap-3">
            <button type="submit" className={`${primaryButtonClass} flex-1`}>فعال‌سازی جانشینی</button>
            <button type="button" onClick={() => setDelegateOpen(false)} className={secondaryButtonClass}>انصراف</button>
          </div>
        </form>
      </Modal>

      {delegations.length > 0 && (
        <Card title="جانشینی‌ها" subtitle="جانشین در بازه فعال، به‌جای شما تصمیم می‌گیرد">
          <div className="space-y-2 text-sm">
            {delegations.map((delegation) => (
              <div key={delegation.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-brand-900/4 px-3 py-2 dark:bg-brand-300/8">
                <span className="text-xs font-semibold text-brand-900 dark:text-cream-50">{delegation.from_name} ← {delegation.to_name}</span>
                <span className="tabular text-[11px] text-brand-900/55 dark:text-brand-300">تا {new Date(delegation.ends_at).toLocaleString('fa-IR')}</span>
                {delegation.active ? (
                  <button
                    onClick={async () => { await api.removeDelegation(delegation.id).catch(() => null); await load(); }}
                    className="rounded-lg px-2 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10"
                  >پایان جانشینی</button>
                ) : (
                  <Badge variant="slate">پایان‌یافته</Badge>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      <p className="flex items-center gap-2 text-[11px] text-brand-900/45 dark:text-brand-300">
        <AlertTriangle size={13} /> کارهای گذشته از مهلت به‌صورت خودکار به مدیر بالاتر ارتقا می‌یابند و در بخش اعلان‌ها ثبت می‌شوند.
      </p>
    </div>
  );
}
