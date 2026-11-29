import { useState } from 'react';
import { Card } from '../components/ui/Card';
import { Modal, Field, inputClass, primaryButtonClass, secondaryButtonClass } from '../components/ui/Modal';
import { usePersistedState, faNum } from '../lib/ui';
import { Plus, Pencil, Trash2, FileText, Send, X } from 'lucide-react';

interface FormField {
  label: string;
  type: string;
}

interface FormItem {
  id: string;
  name: string;
  fields: FormField[];
  responses: number;
}

const FIELD_TYPES = ['متنی', 'عددی', 'تاریخ', 'انتخابی', 'چندانتخابی', 'فایل پیوست', 'امضا', 'توضیحات', 'جدول تکرارشونده'];

const seed: FormItem[] = [
  { id: 'f1', name: 'درخواست خرید', fields: [{ label: 'شرح کالا', type: 'متنی' }, { label: 'مقدار', type: 'عددی' }, { label: 'هزینه تخمینی', type: 'عددی' }], responses: 45 },
  { id: 'f2', name: 'درخواست مرخصی', fields: [{ label: 'نوع مرخصی', type: 'انتخابی' }, { label: 'از تاریخ', type: 'تاریخ' }, { label: 'تا تاریخ', type: 'تاریخ' }], responses: 120 },
  { id: 'f3', name: 'درخواست مأموریت', fields: [{ label: 'مقصد', type: 'متنی' }, { label: 'مدت', type: 'عددی' }], responses: 32 },
  { id: 'f4', name: 'درخواست تعمیر', fields: [{ label: 'تجهیز', type: 'متنی' }, { label: 'شرح خرابی', type: 'توضیحات' }], responses: 18 },
  { id: 'f5', name: 'درخواست خدمات IT', fields: [{ label: 'نوع خدمت', type: 'انتخابی' }, { label: 'توضیح', type: 'توضیحات' }], responses: 25 },
  { id: 'f6', name: 'درخواست مساعده', fields: [{ label: 'مبلغ', type: 'عددی' }], responses: 8 },
  { id: 'f7', name: 'درخواست گواهی اشتغال', fields: [{ label: 'علت درخواست', type: 'متنی' }], responses: 15 },
  { id: 'f8', name: 'درخواست تجهیزات', fields: [{ label: 'تجهیز موردنیاز', type: 'متنی' }, { label: 'تعداد', type: 'عددی' }], responses: 12 },
];

export function Forms() {
  const [list, setList] = usePersistedState<FormItem[]>('gg_forms_v1', seed);
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [viewing, setViewing] = useState<FormItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FormItem | null>(null);
  const [form, setForm] = useState<{ name: string; fields: FormField[] }>({ name: '', fields: [{ label: '', type: 'متنی' }] });
  const [answers, setAnswers] = useState<string[]>([]);
  const [toast, setToast] = useState('');

  const notify = (m: string) => {
    setToast(m);
    window.setTimeout(() => setToast(''), 3200);
  };

  const openCreate = () => {
    setEditId(null);
    setForm({ name: '', fields: [{ label: '', type: 'متنی' }] });
    setOpen(true);
  };

  const openEdit = (f: FormItem) => {
    setEditId(f.id);
    setForm({ name: f.name, fields: f.fields.length ? f.fields.map((x) => ({ ...x })) : [{ label: '', type: 'متنی' }] });
    setOpen(true);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const fields = form.fields.filter((f) => f.label.trim());
    if (!form.name.trim() || fields.length === 0) return;
    if (editId) {
      setList((prev) => prev.map((f) => (f.id === editId ? { ...f, name: form.name.trim(), fields } : f)));
      notify('فرم ویرایش شد.');
    } else {
      setList((prev) => [{ id: `f-${Date.now()}`, name: form.name.trim(), fields, responses: 0 }, ...prev]);
      notify(`فرم «${form.name.trim()}» با ${faNum(fields.length)} فیلد ساخته شد.`);
    }
    setOpen(false);
    setEditId(null);
  };

  const openView = (f: FormItem) => {
    setViewing(f);
    setAnswers(f.fields.map(() => ''));
  };

  const submitAnswer = () => {
    if (!viewing) return;
    setList((prev) => prev.map((f) => (f.id === viewing.id ? { ...f, responses: f.responses + 1 } : f)));
    notify(`پاسخ به فرم «${viewing.name}» ثبت شد.`);
    setViewing(null);
  };

  const remove = () => {
    if (!deleteTarget) return;
    setList((prev) => prev.filter((f) => f.id !== deleteTarget.id));
    notify('فرم حذف شد.');
    setDeleteTarget(null);
  };

  const totalResponses = list.reduce((sum, f) => sum + f.responses, 0);

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">فرم‌ساز سازمانی</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">ساخت فرم بدون برنامه‌نویسی</p>
        </div>
        <button onClick={openCreate} className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-l from-emerald-600 to-emerald-500 text-white rounded-xl shadow-lg text-sm font-medium">
          <Plus size={18} /> فرم جدید
        </button>
      </div>

      {toast && <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/20 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">{toast}</div>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="text-center"><p className="text-3xl font-bold text-emerald-600">{faNum(list.length)}</p><p className="text-sm text-slate-500 mt-1">فرم فعال</p></Card>
        <Card className="text-center"><p className="text-3xl font-bold text-blue-600">{faNum(list.reduce((s, f) => s + f.fields.length, 0))}</p><p className="text-sm text-slate-500 mt-1">کل فیلدها</p></Card>
        <Card className="text-center"><p className="text-3xl font-bold text-amber-600">{faNum(totalResponses)}</p><p className="text-sm text-slate-500 mt-1">پاسخ ثبت‌شده</p></Card>
        <Card className="text-center"><p className="text-3xl font-bold text-slate-600">{faNum(FIELD_TYPES.length)}</p><p className="text-sm text-slate-500 mt-1">نوع فیلد</p></Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {list.map((f) => (
              <Card key={f.id} title={f.name} action={<FileText size={16} className="text-emerald-500" />}>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-500">فیلدها: <span className="font-bold text-slate-700 dark:text-slate-200">{faNum(f.fields.length)}</span></span>
                  <span className="text-slate-500">پاسخ‌ها: <span className="font-bold text-emerald-600">{faNum(f.responses)}</span></span>
                </div>
                <div className="flex items-center gap-2 mt-3">
                  <button onClick={() => openView(f)} className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 text-xs font-medium hover:bg-emerald-100">
                    <Send size={13} /> تکمیل فرم
                  </button>
                  <button onClick={() => openEdit(f)} title="ویرایش فرم" className="px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200"><Pencil size={13} /></button>
                  <button onClick={() => setDeleteTarget(f)} title="حذف فرم" className="px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-500 hover:bg-red-50 hover:text-red-600"><Trash2 size={13} /></button>
                </div>
              </Card>
            ))}
          </div>
        </div>

        <Card title="انواع فیلد قابل استفاده">
          <div className="space-y-2">
            {FIELD_TYPES.map((ft) => (
              <div key={ft} className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-700/30 text-sm text-slate-600 dark:text-slate-300">{ft}</div>
            ))}
          </div>
        </Card>
      </div>

      <Modal open={open} title={editId ? 'ویرایش فرم' : 'فرم جدید'} subtitle="نام فرم و فیلدهای آن را تعیین کنید" onClose={() => { setOpen(false); setEditId(null); }}>
        <form onSubmit={submit} className="space-y-4">
          <Field label="نام فرم">
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputClass} required placeholder="مثلاً درخواست اضافه‌کاری" />
          </Field>
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">فیلدها</span>
              <button type="button" onClick={() => setForm({ ...form, fields: [...form.fields, { label: '', type: 'متنی' }] })} className="text-xs text-emerald-600 font-medium">+ افزودن فیلد</button>
            </div>
            <div className="space-y-2">
              {form.fields.map((f, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input
                    value={f.label}
                    onChange={(e) => {
                      const fields = [...form.fields];
                      fields[i] = { ...fields[i], label: e.target.value };
                      setForm({ ...form, fields });
                    }}
                    className={inputClass}
                    placeholder={`عنوان فیلد ${faNum(i + 1)}`}
                  />
                  <select
                    value={f.type}
                    onChange={(e) => {
                      const fields = [...form.fields];
                      fields[i] = { ...fields[i], type: e.target.value };
                      setForm({ ...form, fields });
                    }}
                    className="px-2 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm dark:text-slate-200"
                  >
                    {FIELD_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                  <button type="button" onClick={() => setForm({ ...form, fields: form.fields.filter((_, idx) => idx !== i) })} className="p-2 text-slate-400 hover:text-red-600"><X size={16} /></button>
                </div>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button type="submit" className={`${primaryButtonClass} flex-1`}>{editId ? 'ذخیره تغییرات' : 'ساخت فرم'}</button>
            <button type="button" onClick={() => { setOpen(false); setEditId(null); }} className={secondaryButtonClass}>انصراف</button>
          </div>
        </form>
      </Modal>

      <Modal open={viewing !== null} title={viewing ? `تکمیل فرم ${viewing.name}` : ''} subtitle="فیلدها را تکمیل کنید" onClose={() => setViewing(null)}>
        {viewing && (
          <div className="space-y-3">
            {viewing.fields.map((f, i) => (
              <Field key={i} label={`${f.label} (${f.type})`}>
                {f.type === 'توضیحات' ? (
                  <textarea value={answers[i] ?? ''} onChange={(e) => { const a = [...answers]; a[i] = e.target.value; setAnswers(a); }} className={`${inputClass} h-20 resize-none`} />
                ) : (
                  <input
                    type={f.type === 'عددی' ? 'number' : f.type === 'تاریخ' ? 'text' : 'text'}
                    value={answers[i] ?? ''}
                    onChange={(e) => { const a = [...answers]; a[i] = e.target.value; setAnswers(a); }}
                    className={inputClass}
                    placeholder={f.type}
                  />
                )}
              </Field>
            ))}
            <div className="flex items-center gap-3 pt-1">
              <button onClick={submitAnswer} className={`${primaryButtonClass} flex-1`}>ثبت پاسخ</button>
              <button onClick={() => setViewing(null)} className={secondaryButtonClass}>انصراف</button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={deleteTarget !== null} title="حذف فرم" onClose={() => setDeleteTarget(null)}>
        <p className="text-sm text-slate-600 dark:text-slate-300 mb-5">فرم «{deleteTarget?.name}» و پاسخ‌های آن حذف شود؟</p>
        <div className="flex items-center gap-3">
          <button onClick={remove} className="flex-1 px-4 py-2.5 rounded-xl bg-red-600 text-white text-sm font-medium hover:bg-red-700">حذف</button>
          <button onClick={() => setDeleteTarget(null)} className={secondaryButtonClass}>انصراف</button>
        </div>
      </Modal>
    </div>
  );
}
