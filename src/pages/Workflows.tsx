import { useMemo, useState } from 'react';
import { Card, EmptyState } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Drawer, Modal, Field, inputClass, primaryButtonClass, secondaryButtonClass } from '../components/ui/Modal';
import { usePersistedState, faNum } from '../lib/ui';
import { api } from '../lib/api';
import { Plus, GitBranch, Pencil, Trash2, Power, X, Rocket, Search, Workflow as WorkflowIcon } from 'lucide-react';

interface WorkflowItem {
  id: string;
  name: string;
  steps: string[];
  active: number;
  enabled: boolean;
  slaHours: number;
  branches?: { from: number; to: number; label?: string }[];
}

const seed: WorkflowItem[] = [
  { id: 'w1', name: 'گردش کار نامه', steps: ['ثبت', 'دبیرخانه', 'مدیر', 'کارشناس', 'تأیید', 'بایگانی'], active: 12, enabled: true, slaHours: 48 },
  { id: 'w2', name: 'درخواست خرید', steps: ['کارمند', 'مدیر واحد', 'مدیر کارخانه', 'مالی', 'بازرگانی', 'تأیید'], active: 8, enabled: true, slaHours: 72 },
  { id: 'w3', name: 'درخواست مرخصی', steps: ['کارمند', 'مدیر مستقیم', 'منابع انسانی'], active: 5, enabled: true, slaHours: 24 },
  { id: 'w4', name: 'درخواست تعمیر', steps: ['درخواست‌کننده', 'مدیر واحد', 'IT', 'تکنسین'], active: 3, enabled: true, slaHours: 12 },
  { id: 'w5', name: 'تأیید قرارداد', steps: ['تهیه‌کننده', 'مدیر واحد', 'حقوقی', 'مالی', 'مدیرعامل'], active: 2, enabled: false, slaHours: 96 },
];

export function Workflows() {
  const [list, setList] = usePersistedState<WorkflowItem[]>('gg_workflows_v1', seed);
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [viewing, setViewing] = useState<WorkflowItem | null>(null);
  const [form, setForm] = useState({ name: '', steps: '', slaHours: '48' });
  const [deleteTarget, setDeleteTarget] = useState<WorkflowItem | null>(null);
  const [startTarget, setStartTarget] = useState<WorkflowItem | null>(null);
  const [startSubject, setStartSubject] = useState('');
  const [starting, setStarting] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: 'ok' | 'error' } | null>(null);
  const [query, setQuery] = useState('');
  const [stateFilter, setStateFilter] = useState<'all' | 'enabled' | 'disabled'>('all');

  const notify = (text: string, tone: 'ok' | 'error' = 'ok') => {
    setToast({ text, tone });
    window.setTimeout(() => setToast(null), 3500);
  };

  const openCreate = () => {
    setEditId(null);
    setForm({ name: '', steps: '', slaHours: '48' });
    setOpen(true);
  };

  const openEdit = (workflow: WorkflowItem) => {
    setEditId(workflow.id);
    setForm({ name: workflow.name, steps: workflow.steps.join(' → '), slaHours: String(workflow.slaHours ?? 48) });
    setViewing(null);
    setOpen(true);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const steps = form.steps.split(/→|,|،/).map((step) => step.trim()).filter(Boolean);
    if (!steps.length) {
      notify('حداقل یک مرحله برای گردش کار لازم است.', 'error');
      return;
    }
    const slaHours = Math.max(1, Number(form.slaHours) || 48);
    if (editId) {
      setList((prev) => prev.map((workflow) => (workflow.id === editId ? { ...workflow, name: form.name.trim(), steps, slaHours } : workflow)));
      notify('گردش کار ویرایش شد.');
    } else {
      setList((prev) => [
        { id: `w-${Date.now()}`, name: form.name.trim(), steps, active: 0, enabled: true, slaHours },
        ...prev,
      ]);
      notify('گردش کار جدید ایجاد شد.');
    }
    setOpen(false);
    setEditId(null);
  };

  const toggle = (workflow: WorkflowItem) => {
    setList((prev) => prev.map((item) => (item.id === workflow.id ? { ...item, enabled: !item.enabled } : item)));
    notify(!workflow.enabled ? `گردش کار «${workflow.name}» فعال شد.` : `گردش کار «${workflow.name}» غیرفعال شد.`);
  };

  const remove = () => {
    if (!deleteTarget) return;
    setList((prev) => prev.filter((workflow) => workflow.id !== deleteTarget.id));
    notify('گردش کار حذف شد.');
    setDeleteTarget(null);
  };

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return list.filter((workflow) => {
      if (stateFilter === 'enabled' && !workflow.enabled) return false;
      if (stateFilter === 'disabled' && workflow.enabled) return false;
      if (!term) return true;
      return [workflow.name, ...workflow.steps].some((value) => value.toLowerCase().includes(term));
    });
  }, [list, query, stateFilter]);

  return (
    <div className="animate-fadeIn space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-brand-900 sm:text-2xl dark:text-cream-50">موتور گردش کار</h1>
          <p className="mt-1 text-xs text-brand-900/55 sm:text-sm dark:text-brand-300">
            طراحی، فعال‌سازی و اجرای گردش کارها — {faNum(filtered.length)} از {faNum(list.length)} گردش کار
          </p>
        </div>
        <button onClick={openCreate} className={primaryButtonClass}>
          <Plus size={18} /> گردش کار جدید
        </button>
      </div>

      {toast && (
        <div
          role={toast.tone === 'ok' ? 'status' : 'alert'}
          className={`rounded-xl border px-4 py-2.5 text-sm ${toast.tone === 'ok' ? 'border-brand-600/25 bg-brand-600/8 text-brand-800 dark:text-brand-300' : 'border-red-500/25 bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300'}`}
        >
          {toast.text}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-52 flex-1">
          <Search size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-brand-900/35" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="جست‌وجوی زنده در نام گردش کار و مراحل..."
            aria-label="جست‌وجوی گردش کار"
            className={`${inputClass} pr-9`}
          />
        </div>
        <select
          value={stateFilter}
          onChange={(event) => setStateFilter(event.target.value as typeof stateFilter)}
          aria-label="فیلتر وضعیت گردش کار"
          className={`${inputClass} w-auto`}
        >
          <option value="all">همه وضعیت‌ها</option>
          <option value="enabled">فعال</option>
          <option value="disabled">غیرفعال</option>
        </select>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((workflow) => (
          <Card
            key={workflow.id}
            title={workflow.name}
            action={<Badge variant={workflow.enabled ? 'emerald' : 'slate'} dot>{workflow.enabled ? 'فعال' : 'غیرفعال'}</Badge>}
          >
            <div className="space-y-3">
              <p className="line-clamp-2 text-xs leading-6 text-brand-900/60 dark:text-brand-300">{workflow.steps.join(' → ')}</p>
              <div className="flex items-center gap-4 text-xs">
                <span className="text-brand-900/55 dark:text-brand-300">مراحل: <span className="tabular font-bold text-brand-900 dark:text-cream-50">{faNum(workflow.steps.length)}</span></span>
                <span className="text-brand-900/55 dark:text-brand-300">در جریان: <span className="tabular font-bold text-brand-700 dark:text-brand-300">{faNum(workflow.active)}</span></span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <button onClick={() => setViewing(workflow)} className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-brand-900/5 px-3 py-2 text-[11px] font-semibold text-brand-800 transition-colors hover:bg-brand-900/10 dark:bg-brand-300/10 dark:text-brand-300">
                  <GitBranch size={13} /> جزئیات
                </button>
                <button onClick={() => { setStartTarget(workflow); setStartSubject(''); }} disabled={!workflow.enabled} title="شروع گردش کار" aria-label={`شروع ${workflow.name}`} className="rounded-lg bg-brand-700 p-2 text-cream-50 hover:bg-brand-800 disabled:opacity-40"><Rocket size={14} /></button>
                <button onClick={() => openEdit(workflow)} title="ویرایش" aria-label={`ویرایش ${workflow.name}`} className="rounded-lg bg-brand-900/5 p-2 text-brand-800 hover:bg-brand-900/10 dark:bg-brand-300/10 dark:text-brand-300"><Pencil size={14} /></button>
                <button onClick={() => toggle(workflow)} title={workflow.enabled ? 'غیرفعال‌کردن' : 'فعال‌کردن'} aria-label={workflow.enabled ? 'غیرفعال‌کردن' : 'فعال‌کردن'} className="rounded-lg bg-brand-900/5 p-2 text-brand-800 hover:bg-brand-900/10 dark:bg-brand-300/10 dark:text-brand-300"><Power size={14} /></button>
                <button onClick={() => setDeleteTarget(workflow)} title="حذف" aria-label={`حذف ${workflow.name}`} className="rounded-lg bg-brand-900/5 p-2 text-brand-900/50 hover:bg-red-50 hover:text-red-600 dark:bg-brand-300/10 dark:text-brand-300/70 dark:hover:bg-red-500/10"><Trash2 size={14} /></button>
              </div>
            </div>
          </Card>
        ))}
        {filtered.length === 0 && (
          <div className="col-span-full">
            <Card>
              <EmptyState
                icon={<WorkflowIcon size={22} />}
                title={list.length === 0 ? 'نبود اطلاعات' : 'گردش کاری یافت نشد'}
                description={list.length === 0 ? 'هنوز گردش کاری تعریف نشده است.' : 'عبارت جست‌وجو یا فیلتر وضعیت را تغییر دهید.'}
                action={list.length > 0
                  ? <button onClick={() => { setQuery(''); setStateFilter('all'); }} className={secondaryButtonClass}>پاک‌کردن فیلترها</button>
                  : <button onClick={openCreate} className={primaryButtonClass}><Plus size={16} /> گردش کار جدید</button>}
              />
            </Card>
          </div>
        )}
      </div>

      <Drawer
        open={viewing !== null}
        title={viewing ? `گردش کار ${viewing.name}` : ''}
        subtitle="مسیر مراحل و وضعیت اجرا"
        onClose={() => setViewing(null)}
        footer={viewing ? (
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={() => openEdit(viewing)} className={`${primaryButtonClass} flex-1`}><Pencil size={15} /> ویرایش</button>
            <button
              onClick={() => { const workflow = viewing; setViewing(null); setStartTarget(workflow); setStartSubject(''); }}
              disabled={!viewing.enabled}
              className={`${secondaryButtonClass} flex-1 disabled:opacity-40`}
            ><Rocket size={15} /> شروع</button>
          </div>
        ) : undefined}
      >
        {viewing && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={viewing.enabled ? 'emerald' : 'slate'} dot>{viewing.enabled ? 'فعال' : 'غیرفعال'}</Badge>
              <Badge variant="brand">{faNum(viewing.steps.length)} مرحله</Badge>
              <Badge variant="gold">{faNum(viewing.active)} در جریان</Badge>
            </div>
            <div className="mb-3 flex flex-wrap items-center gap-1.5 rounded-xl bg-brand-900/4 p-3 dark:bg-brand-300/8">
              {viewing.steps.map((step, index) => (
                <span key={`flow-${index}`} className="inline-flex items-center gap-1">
                  <span className="rounded-lg bg-brand-700 px-2 py-1 text-[10px] font-bold text-cream-50">{step}</span>
                  {index < viewing.steps.length - 1 && <span className="text-brand-600 dark:text-brand-300">→</span>}
                </span>
              ))}
            </div>
            <div className="space-y-2">
              {viewing.steps.map((step, index) => (
                <div key={`${viewing.id}-${index}`} className="flex items-center gap-3 rounded-xl border border-brand-900/8 p-3 dark:border-brand-300/10">
                  <span className="tabular grid h-7 w-7 place-items-center rounded-lg bg-brand-700 text-[11px] font-bold text-cream-50">{faNum(index + 1)}</span>
                  <span className="flex-1 text-xs font-semibold text-brand-900 dark:text-cream-50">{step}</span>
                  <span className="text-[10px] text-brand-900/45 dark:text-brand-300">
                    {index === 0 ? 'شروع' : index === viewing.steps.length - 1 ? 'پایان' : 'تأیید'}
                  </span>
                </div>
              ))}
            </div>
            <dl className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl bg-brand-900/4 p-2.5 dark:bg-brand-300/8">
                <dt className="text-[10px] text-brand-900/45 dark:text-brand-300">شناسه</dt>
                <dd className="mt-0.5 break-all font-semibold text-brand-900 dark:text-cream-50">{viewing.id}</dd>
              </div>
              <div className="rounded-xl bg-brand-900/4 p-2.5 dark:bg-brand-300/8">
                <dt className="text-[10px] text-brand-900/45 dark:text-brand-300">مهلت هر مرحله</dt>
                <dd className="mt-0.5 font-semibold text-brand-900 dark:text-cream-50">{faNum(viewing.slaHours ?? 48)} ساعت</dd>
              </div>
            </dl>
          </div>
        )}
      </Drawer>

      <Modal open={open} title={editId ? 'ویرایش گردش کار' : 'گردش کار جدید'} subtitle="مراحل را با علامت → از هم جدا کنید" onClose={() => { setOpen(false); setEditId(null); }}>
        <form onSubmit={submit} className="space-y-4">
          <Field label="نام گردش کار" required>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputClass} required placeholder="مثلاً درخواست مساعده" />
          </Field>
          <Field label="مراحل" required hint="مثال: کارمند → مدیر واحد → مالی → تأیید">
            <textarea value={form.steps} onChange={(e) => setForm({ ...form, steps: e.target.value })} className={`${inputClass} h-24 resize-none`} required placeholder="کارمند → مدیر واحد → مالی → تأیید" />
          </Field>
          <Field label="مهلت هر مرحله (ساعت)">
            <input type="number" min={1} value={form.slaHours} onChange={(e) => setForm({ ...form, slaHours: e.target.value })} className={inputClass} />
          </Field>
          <div className="flex items-center gap-3">
            <button type="submit" className={`${primaryButtonClass} flex-1`}>{editId ? 'ذخیره تغییرات' : 'ایجاد گردش کار'}</button>
            <button type="button" onClick={() => { setOpen(false); setEditId(null); }} className={secondaryButtonClass}>انصراف</button>
          </div>
        </form>
      </Modal>

      <Modal open={startTarget !== null} title="شروع گردش کار" subtitle={startTarget?.name} onClose={() => setStartTarget(null)}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!startTarget || !startSubject.trim() || starting) return;
            setStarting(true);
            try {
              await api.startWorkflow(startTarget.id, startSubject.trim());
              notify(`گردش کار «${startSubject.trim()}» آغاز شد و نخستین کار در کارتابل قرار گرفت.`);
              setList((prev) => prev.map((item) => (item.id === startTarget.id ? { ...item, active: item.active + 1 } : item)));
              setStartTarget(null);
              setStartSubject('');
            } catch (err) {
              notify(err instanceof Error ? err.message : 'شروع گردش کار ناموفق بود', 'error');
            } finally {
              setStarting(false);
            }
          }}
          className="space-y-4"
        >
          <Field label="موضوع / عنوان درخواست" required>
            <input value={startSubject} onChange={(e) => setStartSubject(e.target.value)} className={inputClass} placeholder="مثلاً درخواست مساعده آبان" required />
          </Field>
          <p className="text-[11px] leading-6 text-brand-900/55 dark:text-brand-300">
            نخستین مرحله «{startTarget?.steps[0]}» در کارتابل قرار می‌گیرد و مهلت پاسخ بر اساس تنظیمات سازمان تعیین می‌شود.
          </p>
          <div className="flex items-center gap-3">
            <button type="submit" disabled={starting} className={`${primaryButtonClass} flex-1 disabled:opacity-60`}>{starting ? 'در حال شروع...' : 'شروع گردش کار'}</button>
            <button type="button" onClick={() => setStartTarget(null)} className={secondaryButtonClass}>انصراف</button>
          </div>
        </form>
      </Modal>

      <Modal open={deleteTarget !== null} title="حذف گردش کار" onClose={() => setDeleteTarget(null)}>
        <p className="mb-5 text-sm text-brand-900/70 dark:text-brand-300">گردش کار «{deleteTarget?.name}» حذف شود؟ نمونه‌های در جریان این گردش حذف نمی‌شوند.</p>
        <div className="flex items-center gap-3">
          <button onClick={remove} className="flex-1 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700">حذف</button>
          <button onClick={() => setDeleteTarget(null)} className={secondaryButtonClass}><X size={14} /> انصراف</button>
        </div>
      </Modal>
    </div>
  );
}
