import { useState } from 'react';
import { Card } from '../components/ui/Card';
import { Modal, Field, inputClass, primaryButtonClass, secondaryButtonClass } from '../components/ui/Modal';
import { usePersistedState, faNum } from '../lib/ui';
import { api } from '../lib/api';
import { Plus, GitBranch, Pencil, Trash2, Power, X, Rocket } from 'lucide-react';

interface WorkflowItem {
  id: string;
  name: string;
  steps: string[];
  active: number;
  enabled: boolean;
}

const seed: WorkflowItem[] = [
  { id: 'w1', name: 'گردش کار نامه', steps: ['ثبت', 'دبیرخانه', 'مدیر', 'کارشناس', 'تأیید', 'بایگانی'], active: 12, enabled: true },
  { id: 'w2', name: 'درخواست خرید', steps: ['کارمند', 'مدیر واحد', 'مدیر کارخانه', 'مالی', 'بازرگانی', 'تأیید'], active: 8, enabled: true },
  { id: 'w3', name: 'درخواست مرخصی', steps: ['کارمند', 'مدیر مستقیم', 'منابع انسانی'], active: 5, enabled: true },
  { id: 'w4', name: 'درخواست تعمیر', steps: ['درخواست‌کننده', 'مدیر واحد', 'IT', 'تکنسین'], active: 3, enabled: true },
  { id: 'w5', name: 'تأیید قرارداد', steps: ['تهیه‌کننده', 'مدیر واحد', 'حقوقی', 'مالی', 'مدیرعامل'], active: 2, enabled: false },
];

export function Workflows() {
  const [list, setList] = usePersistedState<WorkflowItem[]>('gg_workflows_v1', seed);
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [viewing, setViewing] = useState<WorkflowItem | null>(null);
  const [form, setForm] = useState({ name: '', steps: '' });
  const [deleteTarget, setDeleteTarget] = useState<WorkflowItem | null>(null);
  const [startTarget, setStartTarget] = useState<WorkflowItem | null>(null);
  const [startSubject, setStartSubject] = useState('');
  const [starting, setStarting] = useState(false);
  const [toast, setToast] = useState('');

  const notify = (m: string) => {
    setToast(m);
    window.setTimeout(() => setToast(''), 3200);
  };

  const openCreate = () => {
    setEditId(null);
    setForm({ name: '', steps: '' });
    setOpen(true);
  };

  const openEdit = (w: WorkflowItem) => {
    setEditId(w.id);
    setForm({ name: w.name, steps: w.steps.join(' → ') });
    setOpen(true);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const steps = form.steps.split(/→|,|،/).map((s) => s.trim()).filter(Boolean);
    if (!steps.length) return;
    if (editId) {
      setList((prev) => prev.map((w) => (w.id === editId ? { ...w, name: form.name.trim(), steps } : w)));
      notify('گردش کار ویرایش شد.');
    } else {
      setList((prev) => [
        { id: `w-${Date.now()}`, name: form.name.trim(), steps, active: 0, enabled: true },
        ...prev,
      ]);
      notify('گردش کار جدید ایجاد شد.');
    }
    setOpen(false);
    setEditId(null);
  };

  const toggle = (w: WorkflowItem) => {
    setList((prev) => prev.map((x) => (x.id === w.id ? { ...x, enabled: !x.enabled } : x)));
    notify(!w.enabled ? `گردش کار «${w.name}» فعال شد.` : `گردش کار «${w.name}» غیرفعال شد.`);
  };

  const remove = () => {
    if (!deleteTarget) return;
    setList((prev) => prev.filter((w) => w.id !== deleteTarget.id));
    notify('گردش کار حذف شد.');
    setDeleteTarget(null);
  };

  const preview = viewing ?? list[1] ?? list[0];

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">موتور گردش کار هوشمند</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">طراحی و مدیریت گردش کار با Drag & Drop</p>
        </div>
        <button onClick={openCreate} className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-l from-emerald-600 to-emerald-500 text-white rounded-xl shadow-lg text-sm font-medium">
          <Plus size={18} /> گردش کار جدید
        </button>
      </div>

      {toast && <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/20 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">{toast}</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {list.map((w) => (
          <Card key={w.id} title={w.name} action={<span className={`text-xs font-medium px-2 py-0.5 rounded-lg ${w.enabled ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' : 'bg-slate-100 text-slate-500 dark:bg-slate-700'}`}>{w.enabled ? 'فعال' : 'غیرفعال'}</span>}>
            <div className="space-y-3">
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-6">{w.steps.join(' → ')}</p>
              <div className="flex items-center gap-4 text-sm">
                <span className="text-slate-500">مراحل: <span className="font-bold text-slate-700 dark:text-slate-200">{faNum(w.steps.length)}</span></span>
                <span className="text-slate-500">در جریان: <span className="font-bold text-emerald-600">{faNum(w.active)}</span></span>
              </div>
              <div className="flex items-center gap-2 pt-2">
                <button onClick={() => setViewing(w)} className="flex-1 px-3 py-2 rounded-lg bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 text-sm font-medium hover:bg-emerald-100">
                  <GitBranch size={14} className="inline ml-1" /> مشاهده
                </button>
                <button onClick={() => { setStartTarget(w); setStartSubject(''); }} disabled={!w.enabled} title="شروع گردش کار" className="px-3 py-2 rounded-lg bg-emerald-600 text-white text-sm hover:bg-emerald-700 disabled:opacity-40"><Rocket size={14} /></button>
                <button onClick={() => openEdit(w)} title="ویرایش" className="px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-sm hover:bg-slate-200 dark:hover:bg-slate-600"><Pencil size={14} /></button>
                <button onClick={() => toggle(w)} title={w.enabled ? 'غیرفعال‌کردن' : 'فعال‌کردن'} className="px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-sm hover:bg-slate-200 dark:hover:bg-slate-600"><Power size={14} /></button>
                <button onClick={() => setDeleteTarget(w)} title="حذف" className="px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-500 text-sm hover:bg-red-50 hover:text-red-600"><Trash2 size={14} /></button>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Card title={preview ? `پیش‌نمایش گردش کار ${preview.name}` : 'پیش‌نمایش گردش کار'}>
        {preview ? (
          <div className="flex items-center justify-between gap-2 overflow-x-auto py-4">
            {preview.steps.map((step, i, arr) => (
              <div key={i} className="flex items-center gap-2">
                <div className="flex flex-col items-center">
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-white text-xs font-bold shadow-lg ${i === 0 ? 'bg-emerald-500' : i === arr.length - 1 ? 'bg-amber-500' : 'bg-blue-500'}`}>
                    {faNum(i + 1)}
                  </div>
                  <span className="text-xs text-slate-600 dark:text-slate-300 mt-2 whitespace-nowrap">{step}</span>
                </div>
                {i < arr.length - 1 && <div className="w-8 h-0.5 bg-slate-300 dark:bg-slate-600 mt-[-16px]" />}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-500">گردش کاری تعریف نشده است.</p>
        )}
      </Card>

      <Modal open={open} title={editId ? 'ویرایش گردش کار' : 'گردش کار جدید'} subtitle="مراحل را با علامت → از هم جدا کنید" onClose={() => { setOpen(false); setEditId(null); }}>
        <form onSubmit={submit} className="space-y-4">
          <Field label="نام گردش کار">
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputClass} required placeholder="مثلاً درخواست مساعده" />
          </Field>
          <Field label="مراحل">
            <textarea value={form.steps} onChange={(e) => setForm({ ...form, steps: e.target.value })} className={`${inputClass} h-24 resize-none`} required placeholder="کارمند → مدیر واحد → مالی → تأیید" />
          </Field>
          <div className="flex items-center gap-3">
            <button type="submit" className={`${primaryButtonClass} flex-1`}>{editId ? 'ذخیره تغییرات' : 'ایجاد گردش کار'}</button>
            <button type="button" onClick={() => { setOpen(false); setEditId(null); }} className={secondaryButtonClass}>انصراف</button>
          </div>
        </form>
      </Modal>

      <Modal open={viewing !== null} title={viewing ? `گردش کار ${viewing.name}` : ''} subtitle="جزئیات مراحل" onClose={() => setViewing(null)}>
        {viewing && (
          <div className="space-y-3 text-sm">
            {viewing.steps.map((s, i) => (
              <div key={i} className="flex items-center gap-3 rounded-xl border border-slate-100 dark:border-slate-700 p-3">
                <span className="w-7 h-7 rounded-lg bg-emerald-500 text-white text-xs font-bold flex items-center justify-center">{faNum(i + 1)}</span>
                <span className="text-slate-700 dark:text-slate-200 flex-1">{s}</span>
                <span className="text-xs text-slate-400">{i === 0 ? 'شروع' : i === viewing.steps.length - 1 ? 'پایان' : 'تأیید'}</span>
              </div>
            ))}
            <div className="flex items-center gap-2 pt-2">
              <button onClick={() => { const w = viewing; setViewing(null); openEdit(w); }} className={`${primaryButtonClass} flex-1`}>ویرایش گردش کار</button>
              <button onClick={() => setViewing(null)} className={secondaryButtonClass}>بستن</button>
            </div>
          </div>
        )}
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
              setStartTarget(null);
              setStartSubject('');
              setList((prev) => prev.map((x) => (x.id === startTarget.id ? { ...x, active: x.active + 1 } : x)));
            } catch (err) {
              notify(err instanceof Error ? err.message : 'شروع گردش کار ناموفق بود');
            } finally {
              setStarting(false);
            }
          }}
          className="space-y-4"
        >
          <Field label="موضوع / عنوان درخواست">
            <input value={startSubject} onChange={(e) => setStartSubject(e.target.value)} className={inputClass} placeholder="مثلاً درخواست مساعده آبان" required />
          </Field>
          <p className="text-xs text-slate-500">نخستین مرحله «{startTarget?.steps[0]}» در کارتابل قرار می‌گیرد و مهلت پاسخ بر اساس تنظیمات سازمان تعیین می‌شود.</p>
          <div className="flex items-center gap-3">
            <button type="submit" disabled={starting} className={`${primaryButtonClass} flex-1 disabled:opacity-60`}>{starting ? 'در حال شروع...' : 'شروع گردش کار'}</button>
            <button type="button" onClick={() => setStartTarget(null)} className={secondaryButtonClass}>انصراف</button>
          </div>
        </form>
      </Modal>

      <Modal open={deleteTarget !== null} title="حذف گردش کار" onClose={() => setDeleteTarget(null)}>
        <p className="text-sm text-slate-600 dark:text-slate-300 mb-5">گردش کار «{deleteTarget?.name}» حذف شود؟</p>
        <div className="flex items-center gap-3">
          <button onClick={remove} className="flex-1 px-4 py-2.5 rounded-xl bg-red-600 text-white text-sm font-medium hover:bg-red-700">حذف</button>
          <button onClick={() => setDeleteTarget(null)} className={secondaryButtonClass}><X size={14} className="inline" /> انصراف</button>
        </div>
      </Modal>
    </div>
  );
}
