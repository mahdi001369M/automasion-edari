import { useMemo, useState } from 'react';
import { Card, EmptyState } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Drawer, Modal, Field, inputClass, textareaClass, primaryButtonClass, secondaryButtonClass } from '../components/ui/Modal';
import { usePersistedState, faNum } from '../lib/ui';
import { Plus, Pencil, Trash2, FileText, Send, X, Search, ClipboardList } from 'lucide-react';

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
  const [detail, setDetail] = useState<FormItem | null>(null);
  const [fillTarget, setFillTarget] = useState<FormItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FormItem | null>(null);
  const [form, setForm] = useState<{ name: string; fields: FormField[] }>({ name: '', fields: [{ label: '', type: 'متنی' }] });
  const [answers, setAnswers] = useState<string[]>([]);
  const [toast, setToast] = useState<{ text: string; tone: 'ok' | 'error' } | null>(null);
  const [query, setQuery] = useState('');
  const [usageFilter, setUsageFilter] = useState<'all' | 'used' | 'unused'>('all');

  const notify = (text: string, tone: 'ok' | 'error' = 'ok') => {
    setToast({ text, tone });
    window.setTimeout(() => setToast(null), 3500);
  };

  const openCreate = () => {
    setEditId(null);
    setForm({ name: '', fields: [{ label: '', type: 'متنی' }] });
    setOpen(true);
  };

  const openEdit = (item: FormItem) => {
    setEditId(item.id);
    setForm({ name: item.name, fields: item.fields.length ? item.fields.map((field) => ({ ...field })) : [{ label: '', type: 'متنی' }] });
    setDetail(null);
    setOpen(true);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const fields = form.fields.filter((field) => field.label.trim());
    if (!form.name.trim() || fields.length === 0) {
      notify('نام فرم و حداقل یک فیلد لازم است.', 'error');
      return;
    }
    if (editId) {
      setList((prev) => prev.map((item) => (item.id === editId ? { ...item, name: form.name.trim(), fields } : item)));
      notify('فرم ویرایش شد.');
    } else {
      setList((prev) => [{ id: `f-${Date.now()}`, name: form.name.trim(), fields, responses: 0 }, ...prev]);
      notify(`فرم «${form.name.trim()}» با ${faNum(fields.length)} فیلد ساخته شد.`);
    }
    setOpen(false);
    setEditId(null);
  };

  const openFill = (item: FormItem) => {
    setFillTarget(item);
    setAnswers(item.fields.map(() => ''));
  };

  const submitAnswer = () => {
    if (!fillTarget) return;
    const missing = fillTarget.fields.findIndex((_field, index) => !(answers[index] ?? '').trim());
    if (missing !== -1) {
      notify(`تکمیل فیلد «${fillTarget.fields[missing].label}» الزامی است.`, 'error');
      return;
    }
    setList((prev) => prev.map((item) => (item.id === fillTarget.id ? { ...item, responses: item.responses + 1 } : item)));
    notify(`پاسخ به فرم «${fillTarget.name}» ثبت شد.`);
    setFillTarget(null);
    setDetail(null);
  };

  const remove = () => {
    if (!deleteTarget) return;
    setList((prev) => prev.filter((item) => item.id !== deleteTarget.id));
    notify('فرم حذف شد.');
    setDeleteTarget(null);
  };

  const totalResponses = list.reduce((sum, item) => sum + item.responses, 0);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return list.filter((item) => {
      if (usageFilter === 'used' && item.responses === 0) return false;
      if (usageFilter === 'unused' && item.responses > 0) return false;
      if (!term) return true;
      return [item.name, ...item.fields.map((field) => `${field.label} ${field.type}`)]
        .some((value) => value.toLowerCase().includes(term));
    });
  }, [list, query, usageFilter]);

  return (
    <div className="animate-fadeIn space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-brand-900 sm:text-2xl dark:text-cream-50">فرم‌ساز سازمانی</h1>
          <p className="mt-1 text-xs text-brand-900/55 sm:text-sm dark:text-brand-300">
            ساخت فرم بدون برنامه‌نویسی — {faNum(filtered.length)} از {faNum(list.length)} فرم
          </p>
        </div>
        <button onClick={openCreate} className={primaryButtonClass}><Plus size={18} /> فرم جدید</button>
      </div>

      {toast && (
        <div
          role={toast.tone === 'ok' ? 'status' : 'alert'}
          className={`rounded-xl border px-4 py-2.5 text-sm ${toast.tone === 'ok' ? 'border-brand-600/25 bg-brand-600/8 text-brand-800 dark:text-brand-300' : 'border-red-500/25 bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300'}`}
        >
          {toast.text}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { label: 'فرم فعال', value: list.length, tone: 'text-brand-700 dark:text-brand-300' },
          { label: 'کل فیلدها', value: list.reduce((sum, item) => sum + item.fields.length, 0), tone: 'text-sky-700 dark:text-sky-300' },
          { label: 'پاسخ ثبت‌شده', value: totalResponses, tone: 'text-gold-700 dark:text-gold-300' },
          { label: 'نوع فیلد', value: FIELD_TYPES.length, tone: 'text-violet-700 dark:text-violet-300' },
        ].map((item) => (
          <Card key={item.label}>
            <p className="text-[11px] text-brand-900/55 dark:text-brand-300">{item.label}</p>
            <p className={`tabular mt-1 text-2xl font-extrabold ${item.tone}`}>{faNum(item.value)}</p>
          </Card>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-52 flex-1">
          <Search size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-brand-900/35" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="جست‌وجوی زنده در نام فرم و فیلدها..."
            aria-label="جست‌وجوی فرم‌ها"
            className={`${inputClass} pr-9`}
          />
        </div>
        <select value={usageFilter} onChange={(event) => setUsageFilter(event.target.value as typeof usageFilter)} aria-label="فیلتر بر اساس پاسخ" className={`${inputClass} w-auto`}>
          <option value="all">همه فرم‌ها</option>
          <option value="used">دارای پاسخ</option>
          <option value="unused">بدون پاسخ</option>
        </select>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {filtered.map((item) => (
              <Card key={item.id} title={item.name} action={<FileText size={16} className="text-brand-600 dark:text-brand-300" />}>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-brand-900/55 dark:text-brand-300">فیلدها: <span className="tabular font-bold text-brand-900 dark:text-cream-50">{faNum(item.fields.length)}</span></span>
                  <span className="text-brand-900/55 dark:text-brand-300">پاسخ‌ها: <span className="tabular font-bold text-brand-700 dark:text-brand-300">{faNum(item.responses)}</span></span>
                </div>
                <div className="mt-3 flex items-center gap-1.5">
                  <button onClick={() => setDetail(item)} className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-brand-900/5 px-3 py-2 text-[11px] font-semibold text-brand-800 transition-colors hover:bg-brand-900/10 dark:bg-brand-300/10 dark:text-brand-300">
                    <ClipboardList size={13} /> جزئیات
                  </button>
                  <button onClick={() => openFill(item)} className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-brand-600/10 px-3 py-2 text-[11px] font-semibold text-brand-700 hover:bg-brand-600/20 dark:text-brand-300">
                    <Send size={13} /> تکمیل
                  </button>
                  <button onClick={() => openEdit(item)} title="ویرایش فرم" aria-label={`ویرایش ${item.name}`} className="rounded-lg bg-brand-900/5 p-2 text-brand-800 hover:bg-brand-900/10 dark:bg-brand-300/10 dark:text-brand-300"><Pencil size={13} /></button>
                  <button onClick={() => setDeleteTarget(item)} title="حذف فرم" aria-label={`حذف ${item.name}`} className="rounded-lg bg-brand-900/5 p-2 text-brand-900/50 hover:bg-red-50 hover:text-red-600 dark:bg-brand-300/10 dark:text-brand-300/70 dark:hover:bg-red-500/10"><Trash2 size={13} /></button>
                </div>
              </Card>
            ))}
          </div>
          {filtered.length === 0 && (
            <Card>
              <EmptyState
                icon={<ClipboardList size={22} />}
                title={list.length === 0 ? 'نبود اطلاعات' : 'فرمی یافت نشد'}
                description={list.length === 0 ? 'با دکمه «فرم جدید» اولین فرم را بسازید.' : 'عبارت جست‌وجو یا فیلتر پاسخ را تغییر دهید.'}
                action={list.length > 0
                  ? <button onClick={() => { setQuery(''); setUsageFilter('all'); }} className={secondaryButtonClass}>پاک‌کردن فیلترها</button>
                  : <button onClick={openCreate} className={primaryButtonClass}><Plus size={15} /> فرم جدید</button>}
              />
            </Card>
          )}
        </div>

        <Card title="انواع فیلد قابل استفاده" subtitle={`${faNum(FIELD_TYPES.length)} نوع در فرم‌ساز`}>
          <div className="flex flex-wrap gap-1.5">
            {FIELD_TYPES.map((type) => (
              <Badge key={type} variant="slate">{type}</Badge>
            ))}
          </div>
        </Card>
      </div>

      <Drawer
        open={!!detail}
        title={detail?.name ?? ''}
        subtitle="جزئیات فیلدها و تعداد پاسخ"
        onClose={() => setDetail(null)}
        footer={detail ? (
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={() => openFill(detail)} className={`${primaryButtonClass} flex-1`}><Send size={15} /> تکمیل فرم</button>
            <button onClick={() => openEdit(detail)} className={secondaryButtonClass}><Pencil size={15} /> ویرایش</button>
          </div>
        ) : undefined}
      >
        {detail && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="brand">{faNum(detail.fields.length)} فیلد</Badge>
              <Badge variant="gold">{faNum(detail.responses)} پاسخ</Badge>
              <Badge variant={detail.responses > 0 ? 'emerald' : 'slate'} dot>{detail.responses > 0 ? 'در استفاده' : 'بدون پاسخ'}</Badge>
            </div>
            <div className="space-y-2">
              {detail.fields.map((field, index) => (
                <div key={`${detail.id}-${index}`} className="flex items-center gap-2 rounded-xl border border-brand-900/8 p-2.5 dark:border-brand-300/10">
                  <span className="tabular grid h-6 w-6 place-items-center rounded-lg bg-brand-900/6 text-[10px] font-bold text-brand-800 dark:bg-brand-300/12 dark:text-brand-300">{faNum(index + 1)}</span>
                  <span className="flex-1 text-xs font-semibold text-brand-900 dark:text-cream-50">{field.label}</span>
                  <Badge variant="slate">{field.type}</Badge>
                </div>
              ))}
            </div>
            <button onClick={() => setDeleteTarget(detail)} className="w-full rounded-xl border border-red-500/25 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10">حذف فرم</button>
          </div>
        )}
      </Drawer>

      <Modal open={open} title={editId ? 'ویرایش فرم' : 'فرم جدید'} subtitle="نام فرم و فیلدهای آن را تعیین کنید" onClose={() => { setOpen(false); setEditId(null); }} size="lg">
        <form onSubmit={submit} className="space-y-4">
          <Field label="نام فرم" required>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputClass} required placeholder="مثلاً درخواست اضافه‌کاری" />
          </Field>
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-brand-900/70 dark:text-brand-300">فیلدها</span>
              <button type="button" onClick={() => setForm({ ...form, fields: [...form.fields, { label: '', type: 'متنی' }] })} className="text-[11px] font-semibold text-brand-700 dark:text-brand-300">+ افزودن فیلد</button>
            </div>
            <div className="space-y-2">
              {form.fields.map((field, index) => (
                <div key={index} className="flex items-center gap-2">
                  <input
                    value={field.label}
                    onChange={(e) => {
                      const fields = [...form.fields];
                      fields[index] = { ...fields[index], label: e.target.value };
                      setForm({ ...form, fields });
                    }}
                    className={inputClass}
                    placeholder={`عنوان فیلد ${faNum(index + 1)}`}
                  />
                  <select
                    value={field.type}
                    onChange={(e) => {
                      const fields = [...form.fields];
                      fields[index] = { ...fields[index], type: e.target.value };
                      setForm({ ...form, fields });
                    }}
                    aria-label={`نوع فیلد ${faNum(index + 1)}`}
                    className={`${inputClass} w-auto`}
                  >
                    {FIELD_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
                  </select>
                  <button type="button" onClick={() => setForm({ ...form, fields: form.fields.filter((_field, fieldIndex) => fieldIndex !== index) })} aria-label="حذف فیلد" className="rounded-lg p-2 text-brand-900/40 hover:text-red-600 dark:text-brand-300"><X size={16} /></button>
                </div>
              ))}
              {form.fields.length === 0 && <p className="text-[11px] text-red-600">حداقل یک فیلد لازم است.</p>}
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button type="submit" className={`${primaryButtonClass} flex-1`}>{editId ? 'ذخیره تغییرات' : 'ساخت فرم'}</button>
            <button type="button" onClick={() => { setOpen(false); setEditId(null); }} className={secondaryButtonClass}>انصراف</button>
          </div>
        </form>
      </Modal>

      <Modal open={fillTarget !== null} title={fillTarget ? `تکمیل فرم ${fillTarget.name}` : ''} subtitle="همه فیلدها الزامی هستند" onClose={() => setFillTarget(null)}>
        {fillTarget && (
          <div className="space-y-3">
            {fillTarget.fields.map((field, index) => (
              <Field key={`${fillTarget.id}-${index}`} label={`${field.label} (${field.type})`} required>
                {field.type === 'توضیحات' ? (
                  <textarea value={answers[index] ?? ''} onChange={(e) => { const next = [...answers]; next[index] = e.target.value; setAnswers(next); }} className={textareaClass} />
                ) : (
                  <input
                    type={field.type === 'عددی' ? 'number' : 'text'}
                    value={answers[index] ?? ''}
                    onChange={(e) => { const next = [...answers]; next[index] = e.target.value; setAnswers(next); }}
                    className={inputClass}
                    placeholder={field.type}
                  />
                )}
              </Field>
            ))}
            <div className="flex items-center gap-3 pt-1">
              <button onClick={submitAnswer} className={`${primaryButtonClass} flex-1`}>ثبت پاسخ</button>
              <button onClick={() => setFillTarget(null)} className={secondaryButtonClass}>انصراف</button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={deleteTarget !== null} title="حذف فرم" onClose={() => setDeleteTarget(null)}>
        <p className="mb-5 text-sm text-brand-900/70 dark:text-brand-300">فرم «{deleteTarget?.name}» و {faNum(deleteTarget?.responses ?? 0)} پاسخ ثبت‌شده آن حذف شود؟</p>
        <div className="flex items-center gap-3">
          <button onClick={remove} className="flex-1 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700">حذف</button>
          <button onClick={() => setDeleteTarget(null)} className={secondaryButtonClass}>انصراف</button>
        </div>
      </Modal>
    </div>
  );
}
