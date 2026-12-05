import { useMemo, useState } from 'react';
import { Card, EmptyState } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Modal, Field, inputClass, textareaClass, primaryButtonClass, secondaryButtonClass } from '../components/ui/Modal';
import { usePersistedState, faNum } from '../lib/ui';
import { api } from '../lib/api';
import {
  Plus, Pencil, Trash2, Send, X, Search, ClipboardList, Eye, Copy,
  Settings2, GripVertical, ArrowUp, ArrowDown, Save, Download, FileText, FileDown,
} from 'lucide-react';

/* ----------------------------- data model ----------------------------- */

export type FieldType =
  | 'text' | 'textarea' | 'number' | 'amount' | 'date' | 'time'
  | 'select' | 'multiselect' | 'checkbox' | 'radio'
  | 'signature' | 'image' | 'file' | 'table' | 'formula' | 'qrcode';

export const FIELD_TYPE_LABELS: Record<FieldType, string> = {
  text: 'متن کوتاه', textarea: 'متن بلند', number: 'عدد', amount: 'مبلغ',
  date: 'تاریخ', time: 'زمان', select: 'انتخابی (تک)', multiselect: 'چندانتخابی',
  checkbox: 'چک‌باکس', radio: 'رادیو', signature: 'امضا', image: 'تصویر',
  file: 'فایل پیوست', table: 'جدول تکرارشونده', formula: 'فرمول', qrcode: 'کد QR',
};

export const FIELD_TYPE_GROUPS: { title: string; types: FieldType[] }[] = [
  { title: 'متن', types: ['text', 'textarea'] },
  { title: 'عدد و مبلغ', types: ['number', 'amount', 'formula'] },
  { title: 'تاریخ و زمان', types: ['date', 'time'] },
  { title: 'انتخاب', types: ['select', 'multiselect', 'checkbox', 'radio'] },
  { title: 'رسانه و امضا', types: ['signature', 'image', 'file'] },
  { title: 'پیشرفته', types: ['table', 'qrcode'] },
];

export type FieldWidth = 'full' | 'half' | 'third' | 'quarter';

export interface FormField {
  id: string;
  label: string;
  type: FieldType;
  required?: boolean;
  placeholder?: string;
  helpText?: string;
  defaultValue?: string;
  options?: string[];
  width?: FieldWidth;
  validation?: { min?: number; max?: number; minLength?: number; maxLength?: number; pattern?: string };
  conditional?: { fieldId: string; op: 'eq' | 'ne' | 'contains' | 'gt' | 'lt'; value: string } | null;
  formula?: string;
  tableColumns?: string[];
}

export type FormStatus = 'draft' | 'published' | 'paused' | 'archived';

export interface FormDoc {
  id: string;
  name: string;
  description?: string;
  status: FormStatus;
  formVersion: number;
  isTemplate?: boolean;
  company?: string;
  fields: FormField[];
  createdAt: string;
  updatedAt: string;
  responses: number;
}

const STATUS_LABELS: Record<FormStatus, string> = {
  draft: 'پیش‌نویس', published: 'منتشرشده', paused: 'متوقف', archived: 'آرشیو',
};

const STATUS_TONES: Record<FormStatus, 'slate' | 'emerald' | 'orange' | 'brand'> = {
  draft: 'slate', published: 'emerald', paused: 'orange', archived: 'brand',
};

/* ----------------------------- helpers ----------------------------- */

const uid = (prefix = 'f') => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

const OLD_TYPE_MAP: Record<string, FieldType> = {
  'متنی': 'text', 'عددی': 'number', 'تاریخ': 'date', 'انتخابی': 'select',
  'چندانتخابی': 'multiselect', 'فایل پیوست': 'file', 'امضا': 'signature',
  'توضیحات': 'textarea', 'جدول تکرارشونده': 'table',
};

const normalizeField = (raw: any): FormField => {
  const type = (OLD_TYPE_MAP[raw?.type] ?? raw?.type) as FieldType;
  return {
    id: raw?.id || uid('fld'),
    label: String(raw?.label ?? ''),
    type: (FIELD_TYPE_LABELS[type] ? type : 'text'),
    required: !!raw?.required,
    placeholder: raw?.placeholder,
    helpText: raw?.helpText,
    defaultValue: raw?.defaultValue,
    options: Array.isArray(raw?.options) ? raw.options.map(String) : undefined,
    width: raw?.width || 'full',
    validation: raw?.validation,
    conditional: raw?.conditional ?? null,
    formula: raw?.formula,
    tableColumns: Array.isArray(raw?.tableColumns) ? raw.tableColumns.map(String) : undefined,
  };
};

const normalizeForm = (raw: any): FormDoc => ({
  id: String(raw?.id ?? uid('form')),
  name: String(raw?.name ?? ''),
  description: raw?.description,
  status: (['draft', 'published', 'paused', 'archived'].includes(raw?.status) ? raw.status : 'draft') as FormStatus,
  formVersion: Number(raw?.formVersion ?? raw?._version ?? 1) || 1,
  isTemplate: !!raw?.isTemplate,
  company: raw?.company,
  fields: Array.isArray(raw?.fields) ? raw.fields.map(normalizeField) : [],
  createdAt: raw?.createdAt ?? raw?._updatedAt ?? new Date().toISOString(),
  updatedAt: raw?.updatedAt ?? raw?._updatedAt ?? new Date().toISOString(),
  responses: Number(raw?.responses ?? 0) || 0,
});

const seed: FormDoc[] = [
  { id: 'f1', name: 'درخواست خرید', description: 'فرم استاندارد درخواست خرید کالا/خدمات', status: 'published', formVersion: 1, company: 'group', fields: [
    { id: 'fld1', label: 'شرح کالا/خدمات', type: 'text', required: true, width: 'full' },
    { id: 'fld2', label: 'مقدار', type: 'number', required: true, width: 'half' },
    { id: 'fld3', label: 'هزینه تخمینی (ریال)', type: 'amount', required: true, width: 'half' },
    { id: 'fld4', label: 'تاریخ نیاز', type: 'date', required: true, width: 'half' },
    { id: 'fld5', label: 'اولویت', type: 'select', required: true, width: 'half', options: ['عادی', 'فوری', 'بسیار فوری'] },
    { id: 'fld6', label: 'توضیحات تکمیلی', type: 'textarea', width: 'full' },
  ], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), responses: 45 },
  { id: 'f2', name: 'درخواست مرخصی', description: 'فرم مرخصی استحقاقی/استعلاجی', status: 'published', formVersion: 1, company: 'group', fields: [
    { id: 'fld7', label: 'نوع مرخصی', type: 'select', required: true, width: 'half', options: ['استحقاقی', 'استعلاجی', 'بدون حقوق'] },
    { id: 'fld8', label: 'از تاریخ', type: 'date', required: true, width: 'half' },
    { id: 'fld9', label: 'تا تاریخ', type: 'date', required: true, width: 'half' },
    { id: 'fld10', label: 'علت', type: 'textarea', width: 'full' },
  ], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), responses: 120 },
];

const today = () => new Date().toISOString();

const isVisible = (field: FormField, answers: Record<string, string>, fields: FormField[]) => {
  if (!field.conditional) return true;
  const c = field.conditional;
  const target = fields.find((f) => f.id === c.fieldId);
  if (!target) return true;
  const val = answers[target.id] ?? '';
  const numVal = Number(val);
  const numCmp = Number(c.value);
  switch (c.op) {
    case 'eq': return val === c.value;
    case 'ne': return val !== c.value;
    case 'contains': return val.includes(c.value);
    case 'gt': return !Number.isNaN(numVal) && !Number.isNaN(numCmp) && numVal > numCmp;
    case 'lt': return !Number.isNaN(numVal) && !Number.isNaN(numCmp) && numVal < numCmp;
    default: return true;
  }
};

const validateField = (field: FormField, value: string): string | null => {
  const v = (value ?? '').trim();
  if (field.required && !v) return 'این فیلد الزامی است.';
  if (!v) return null;
  const val = field.validation || {};
  if (val.minLength && v.length < val.minLength) return `حداقل ${val.minLength} کاراکتر.`;
  if (val.maxLength && v.length > val.maxLength) return `حداکثر ${val.maxLength} کاراکتر.`;
  if (field.type === 'number' || field.type === 'amount') {
    const n = Number(v);
    if (Number.isNaN(n)) return 'عدد نامعتبر است.';
    if (val.min !== undefined && n < val.min) return `حداقل ${val.min}.`;
    if (val.max !== undefined && n > val.max) return `حداکثر ${val.max}.`;
  }
  if (val.pattern) {
    try { if (!new RegExp(val.pattern).test(v)) return 'فرمت نامعتبر است.'; } catch { /* ignore */ }
  }
  return null;
};

/* ----------------------------- component ----------------------------- */

export function Forms() {
  const [rawList, setRawList] = usePersistedState<any[]>('gg_forms_v1', seed);
  const list = useMemo(() => (Array.isArray(rawList) ? rawList.map(normalizeForm) : []), [rawList]);
  const setList = (updater: (prev: FormDoc[]) => FormDoc[]) => {
    setRawList((prev: any[]) => {
      const normalized = Array.isArray(prev) ? prev.map(normalizeForm) : [];
      return updater(normalized) as any;
    });
  };

  const [toast, setToast] = useState<{ text: string; tone: 'ok' | 'error' } | null>(null);
  const notify = (text: string, tone: 'ok' | 'error' = 'ok') => {
    setToast({ text, tone });
    window.setTimeout(() => setToast(null), 3500);
  };

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | FormStatus>('all');
  const [templateFilter, setTemplateFilter] = useState<'all' | 'templates' | 'forms'>('all');

  // designer state
  const [designing, setDesigning] = useState<FormDoc | null>(null);
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(null);
  const [previewTarget, setPreviewTarget] = useState<FormDoc | null>(null);
  const [fillTarget, setFillTarget] = useState<FormDoc | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [deleteTarget, setDeleteTarget] = useState<FormDoc | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return list.filter((f) => {
      if (statusFilter !== 'all' && f.status !== statusFilter) return false;
      if (templateFilter === 'templates' && !f.isTemplate) return false;
      if (templateFilter === 'forms' && f.isTemplate) return false;
      if (!term) return true;
      return [f.name, f.description ?? '', ...f.fields.map((fld) => `${fld.label} ${fld.type}`)]
        .some((v) => v.toLowerCase().includes(term));
    });
  }, [list, query, statusFilter, templateFilter]);

  const stats = useMemo(() => ({
    total: list.length,
    published: list.filter((f) => f.status === 'published').length,
    draft: list.filter((f) => f.status === 'draft').length,
    templates: list.filter((f) => f.isTemplate).length,
    responses: list.reduce((s, f) => s + f.responses, 0),
    fields: list.reduce((s, f) => s + f.fields.length, 0),
  }), [list]);

  /* ---------------- designer helpers ---------------- */

  const startNew = () => {
    const doc: FormDoc = {
      id: uid('form'), name: '', description: '', status: 'draft', formVersion: 1,
      isTemplate: false, fields: [], createdAt: today(), updatedAt: today(), responses: 0,
    };
    setDesigning(doc);
    setSelectedFieldId(null);
  };

  const generateFromAi = async () => {
    if (!aiPrompt.trim() || aiLoading) return;
    setAiLoading(true);
    try {
      const res = await api.aiForm(aiPrompt.trim());
      const fields = (res.fields || []).map((f: any) => normalizeField(f));
      const doc: FormDoc = {
        id: uid('form'), name: aiPrompt.trim().slice(0, 40), description: aiPrompt.trim(),
        status: 'draft', formVersion: 1, isTemplate: false, fields,
        createdAt: today(), updatedAt: today(), responses: 0,
      };
      setDesigning(doc);
      setSelectedFieldId(null);
      setAiOpen(false);
      setAiPrompt('');
      notify('فرم با هوش مصنوعی ساخته شد.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'تولید فرم ناموفق بود', 'error');
    } finally {
      setAiLoading(false);
    }
  };

  const startEdit = (item: FormDoc) => {
    setDesigning({ ...item, fields: item.fields.map((f) => ({ ...f })) });
    setSelectedFieldId(null);
  };

  const startFromTemplate = (item: FormDoc) => {
    const doc: FormDoc = {
      ...item, id: uid('form'), name: `${item.name} (کپی)`, status: 'draft',
      formVersion: 1, isTemplate: false, responses: 0,
      fields: item.fields.map((f) => ({ ...f, id: uid('fld') })),
      createdAt: today(), updatedAt: today(),
    };
    setDesigning(doc);
    setSelectedFieldId(null);
  };

  const updateDesign = (patch: Partial<FormDoc>) => {
    setDesigning((prev) => (prev ? { ...prev, ...patch, updatedAt: today() } : prev));
  };

  const addField = (type: FieldType) => {
    if (!designing) return;
    const fld: FormField = { id: uid('fld'), label: '', type, required: false, width: 'full' };
    if (type === 'select' || type === 'multiselect' || type === 'radio' || type === 'checkbox') fld.options = ['گزینه ۱', 'گزینه ۲'];
    if (type === 'table') fld.tableColumns = ['ستون ۱', 'ستون ۲'];
    updateDesign({ fields: [...designing.fields, fld] });
    setSelectedFieldId(fld.id);
  };

  const moveField = (id: string, dir: -1 | 1) => {
    if (!designing) return;
    const idx = designing.fields.findIndex((f) => f.id === id);
    if (idx < 0) return;
    const next = idx + dir;
    if (next < 0 || next >= designing.fields.length) return;
    const arr = [...designing.fields];
    [arr[idx], arr[next]] = [arr[next], arr[idx]];
    updateDesign({ fields: arr });
  };

  const removeField = (id: string) => {
    if (!designing) return;
    updateDesign({ fields: designing.fields.filter((f) => f.id !== id) });
    if (selectedFieldId === id) setSelectedFieldId(null);
  };

  const updateField = (id: string, patch: Partial<FormField>) => {
    if (!designing) return;
    updateDesign({ fields: designing.fields.map((f) => (f.id === id ? { ...f, ...patch } : f)) });
  };

  const onDragStart = (id: string) => setDragId(id);
  const onDragOver = (e: React.DragEvent, id: string) => {
    e.preventDefault();
    if (!designing || !dragId || dragId === id) return;
    const from = designing.fields.findIndex((f) => f.id === dragId);
    const to = designing.fields.findIndex((f) => f.id === id);
    if (from < 0 || to < 0) return;
    const arr = [...designing.fields];
    const [moved] = arr.splice(from, 1);
    arr.splice(to, 0, moved);
    updateDesign({ fields: arr });
  };
  const onDragEnd = () => setDragId(null);

  const saveDesign = () => {
    if (!designing) return;
    if (!designing.name.trim()) { notify('نام فرم الزامی است.', 'error'); return; }
    if (designing.fields.length === 0) { notify('حداقل یک فیلد لازم است.', 'error'); return; }
    const doc = { ...designing, updatedAt: today() };
    const exists = list.some((f) => f.id === doc.id);
    if (exists) {
      setList((prev) => prev.map((f) => (f.id === doc.id ? doc : f)));
      notify('فرم ذخیره شد.');
    } else {
      setList((prev) => [doc, ...prev]);
      notify(`فرم «${doc.name}» ذخیره شد.`);
    }
    setDesigning(null);
  };

  const setStatus = (item: FormDoc, status: FormStatus) => {
    setList((prev) => prev.map((f) => (f.id === item.id ? { ...f, status, updatedAt: today() } : f)));
    notify(`وضعیت به «${STATUS_LABELS[status]}» تغییر یافت.`);
  };

  const toggleTemplate = (item: FormDoc) => {
    setList((prev) => prev.map((f) => (f.id === item.id ? { ...f, isTemplate: !f.isTemplate, updatedAt: today() } : f)));
  };

  const duplicate = (item: FormDoc) => {
    const doc: FormDoc = {
      ...item, id: uid('form'), name: `${item.name} (کپی)`, status: 'draft',
      formVersion: 1, responses: 0,
      fields: item.fields.map((f) => ({ ...f, id: uid('fld') })),
      createdAt: today(), updatedAt: today(),
    };
    setList((prev) => [doc, ...prev]);
    notify('فرم کپی شد.');
  };

  const remove = () => {
    if (!deleteTarget) return;
    setList((prev) => prev.filter((f) => f.id !== deleteTarget.id));
    notify('فرم حذف شد.');
    setDeleteTarget(null);
  };

  const openFill = (item: FormDoc) => {
    setFillTarget(item);
    setAnswers({});
    setFieldErrors({});
  };

  const submitAnswer = () => {
    if (!fillTarget) return;
    const errs: Record<string, string> = {};
    for (const f of fillTarget.fields) {
      if (!isVisible(f, answers, fillTarget.fields)) continue;
      const e = validateField(f, answers[f.id] ?? '');
      if (e) errs[f.id] = e;
    }
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) { notify('لطفاً خطاهای فرم را برطرف کنید.', 'error'); return; }
    setList((prev) => prev.map((f) => (f.id === fillTarget.id ? { ...f, responses: f.responses + 1, updatedAt: today() } : f)));
    notify(`پاسخ به فرم «${fillTarget.name}» ثبت شد.`);
    setFillTarget(null);
  };

  const selectedField = designing?.fields.find((f) => f.id === selectedFieldId) ?? null;

  /* ----------------------------- render ----------------------------- */

  return (
    <div className="animate-fadeIn space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-brand-900 sm:text-2xl dark:text-cream-50">فرم‌ساز سازمانی</h1>
          <p className="mt-1 text-xs text-brand-900/55 sm:text-sm dark:text-brand-300">
            ساخت، ویرایش، پیش‌نمایش و مدیریت الگوهای فرم — {faNum(filtered.length)} از {faNum(list.length)} فرم
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setAiOpen(true)} className={secondaryButtonClass}>تولید با AI</button>
          <button onClick={startNew} className={primaryButtonClass}><Plus size={18} /> فرم جدید</button>
        </div>
      </div>

      {toast && (
        <div role={toast.tone === 'ok' ? 'status' : 'alert'} className={`rounded-xl border px-4 py-2.5 text-sm ${toast.tone === 'ok' ? 'border-brand-600/25 bg-brand-600/8 text-brand-800 dark:text-brand-300' : 'border-red-500/25 bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300'}`}>
          {toast.text}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
        {[
          { label: 'کل فرم‌ها', value: stats.total, tone: 'text-brand-700 dark:text-brand-300' },
          { label: 'منتشرشده', value: stats.published, tone: 'text-emerald-700 dark:text-emerald-300' },
          { label: 'پیش‌نویس', value: stats.draft, tone: 'text-slate-700 dark:text-slate-300' },
          { label: 'الگوها', value: stats.templates, tone: 'text-violet-700 dark:text-violet-300' },
          { label: 'کل فیلدها', value: stats.fields, tone: 'text-sky-700 dark:text-sky-300' },
          { label: 'پاسخ ثبت‌شده', value: stats.responses, tone: 'text-gold-700 dark:text-gold-300' },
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
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="جست‌وجو در نام، توضیح و فیلدها..." aria-label="جست‌وجو" className={`${inputClass} pr-9`} />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as any)} aria-label="فیلتر وضعیت" className={`${inputClass} w-auto`}>
          <option value="all">همه وضعیت‌ها</option>
          <option value="draft">پیش‌نویس</option>
          <option value="published">منتشرشده</option>
          <option value="paused">متوقف</option>
          <option value="archived">آرشیو</option>
        </select>
        <select value={templateFilter} onChange={(e) => setTemplateFilter(e.target.value as any)} aria-label="فیلتر الگو" className={`${inputClass} w-auto`}>
          <option value="all">همه</option>
          <option value="forms">فقط فرم‌ها</option>
          <option value="templates">فقط الگوها</option>
        </select>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((item) => (
          <Card key={item.id} title={item.name} action={
            <div className="flex items-center gap-1">
              <Badge variant={STATUS_TONES[item.status]} dot>{STATUS_LABELS[item.status]}</Badge>
              {item.isTemplate && <Badge variant="purple">الگو</Badge>}
            </div>
          }>
            {item.description && <p className="mb-2 text-xs text-brand-900/55 dark:text-brand-300">{item.description}</p>}
            <div className="flex items-center justify-between text-xs">
              <span className="text-brand-900/55 dark:text-brand-300">فیلدها: <span className="tabular font-bold text-brand-900 dark:text-cream-50">{faNum(item.fields.length)}</span></span>
              <span className="text-brand-900/55 dark:text-brand-300">پاسخ‌ها: <span className="tabular font-bold text-brand-700 dark:text-brand-300">{faNum(item.responses)}</span></span>
              <span className="text-brand-900/55 dark:text-brand-300">v{faNum(item.formVersion)}</span>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <button onClick={() => setPreviewTarget(item)} className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-brand-900/5 px-2 py-2 text-[11px] font-semibold text-brand-800 hover:bg-brand-900/10 dark:bg-brand-300/10 dark:text-brand-300"><Eye size={13} /> پیش‌نمایش</button>
              <a href={`/api/export?id=${encodeURIComponent(item.id)}&format=xlsx`} target="_blank" rel="noopener noreferrer" title="خروجی Excel" className="flex items-center justify-center gap-1 rounded-lg bg-emerald-600/10 px-2 py-2 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-600/20 dark:bg-emerald-300/10 dark:text-emerald-300"><Download size={13} /> Excel</a>
              <a href={`/api/export?id=${encodeURIComponent(item.id)}&format=docx`} target="_blank" rel="noopener noreferrer" title="خروجی Word" className="flex items-center justify-center gap-1 rounded-lg bg-sky-600/10 px-2 py-2 text-[11px] font-semibold text-sky-700 hover:bg-sky-600/20 dark:bg-sky-300/10 dark:text-sky-300"><FileText size={13} /> Word</a>
              <a href={`/api/export?id=${encodeURIComponent(item.id)}&format=pdf`} target="_blank" rel="noopener noreferrer" title="خروجی PDF" className="flex items-center justify-center gap-1 rounded-lg bg-rose-600/10 px-2 py-2 text-[11px] font-semibold text-rose-700 hover:bg-rose-600/20 dark:bg-rose-300/10 dark:text-rose-300"><FileDown size={13} /> PDF</a>
              <a href={`/api/export?id=${encodeURIComponent(item.id)}&format=csv`} target="_blank" rel="noopener noreferrer" title="خروجی CSV" className="flex items-center justify-center gap-1 rounded-lg bg-slate-600/10 px-2 py-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-600/20 dark:bg-slate-300/10 dark:text-slate-300"><FileText size={13} /> CSV</a>
              <button onClick={() => openFill(item)} className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-brand-600/10 px-2 py-2 text-[11px] font-semibold text-brand-700 hover:bg-brand-600/20 dark:text-brand-300"><Send size={13} /> تکمیل</button>
              <button onClick={() => startEdit(item)} title="ویرایش" className="rounded-lg bg-brand-900/5 p-2 text-brand-800 hover:bg-brand-900/10 dark:bg-brand-300/10 dark:text-brand-300"><Pencil size={13} /></button>
              <button onClick={() => duplicate(item)} title="کپی" className="rounded-lg bg-brand-900/5 p-2 text-brand-800 hover:bg-brand-900/10 dark:bg-brand-300/10 dark:text-brand-300"><Copy size={13} /></button>
              <button onClick={() => setDeleteTarget(item)} title="حذف" className="rounded-lg bg-brand-900/5 p-2 text-brand-900/50 hover:bg-red-50 hover:text-red-600 dark:bg-brand-300/10 dark:text-brand-300/70 dark:hover:bg-red-500/10"><Trash2 size={13} /></button>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-brand-900/8 pt-2 dark:border-brand-300/10">
              {item.status !== 'published' && <button onClick={() => setStatus(item, 'published')} className="text-[10px] font-semibold text-emerald-700 hover:underline dark:text-emerald-300">انتشار</button>}
              {item.status === 'published' && <button onClick={() => setStatus(item, 'paused')} className="text-[10px] font-semibold text-orange-700 hover:underline dark:text-orange-300">توقف</button>}
              {item.status === 'paused' && <button onClick={() => setStatus(item, 'published')} className="text-[10px] font-semibold text-emerald-700 hover:underline dark:text-emerald-300">ادامه</button>}
              <button onClick={() => setStatus(item, 'archived')} className="text-[10px] font-semibold text-brand-700 hover:underline dark:text-brand-300">آرشیو</button>
              {item.status === 'archived' && <button onClick={() => setStatus(item, 'draft')} className="text-[10px] font-semibold text-slate-700 hover:underline dark:text-slate-300">بازگردانی</button>}
              <button onClick={() => toggleTemplate(item)} className="text-[10px] font-semibold text-violet-700 hover:underline dark:text-violet-300">{item.isTemplate ? 'لغو الگو' : 'ذخیره به‌عنوان الگو'}</button>
              <button onClick={() => startFromTemplate(item)} className="text-[10px] font-semibold text-sky-700 hover:underline dark:text-sky-300">ساخت از این</button>
              <button onClick={async () => {
                try {
                  await api.startApproval('gg_forms_v1', item.id, `تأیید فرم: ${item.name}`, ['مدیر واحد', 'مدیر کارخانه']);
                  notify(`گردش تأیید برای فرم «${item.name}» آغاز شد.`);
                } catch (err) {
                  notify(err instanceof Error ? err.message : 'شروع تأیید ناموفق بود', 'error');
                }
              }} className="text-[10px] font-semibold text-emerald-700 hover:underline dark:text-emerald-300">شروع تأیید</button>
            </div>
          </Card>
        ))}
        {filtered.length === 0 && (
          <div className="md:col-span-2 xl:col-span-3">
            <Card>
              <EmptyState icon={<ClipboardList size={22} />} title={list.length === 0 ? 'فرمی وجود ندارد' : 'فرمی یافت نشد'}
                description={list.length === 0 ? 'با دکمه «فرم جدید» اولین فرم را بسازید.' : 'عبارت جست‌وجو یا فیلترها را تغییر دهید.'}
                action={list.length > 0
                  ? <button onClick={() => { setQuery(''); setStatusFilter('all'); setTemplateFilter('all'); }} className={secondaryButtonClass}>پاک‌کردن فیلترها</button>
                  : <button onClick={startNew} className={primaryButtonClass}><Plus size={15} /> فرم جدید</button>} />
            </Card>
          </div>
        )}
      </div>

      {/* ---------------- designer ---------------- */}
      <Modal open={!!designing} title={designing ? (list.some((f) => f.id === designing.id) ? 'ویرایش فرم' : 'فرم جدید') : ''} subtitle="طراحی فیلدها، چیدمان و تنظیمات" onClose={() => setDesigning(null)} size="xl">
        {designing && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* palette */}
            <aside className="lg:col-span-3">
              <div className="space-y-3">
                <Field label="نام فرم" required>
                  <input value={designing.name} onChange={(e) => updateDesign({ name: e.target.value })} className={inputClass} placeholder="مثلاً درخواست اضافه‌کاری" />
                </Field>
                <Field label="توضیح">
                  <textarea value={designing.description ?? ''} onChange={(e) => updateDesign({ description: e.target.value })} className={textareaClass} />
                </Field>
                <Field label="وضعیت">
                  <select value={designing.status} onChange={(e) => updateDesign({ status: e.target.value as FormStatus })} className={inputClass}>
                    {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </Field>
                <label className="flex items-center gap-2 text-xs font-semibold text-brand-900/70 dark:text-brand-300">
                  <input type="checkbox" checked={!!designing.isTemplate} onChange={(e) => updateDesign({ isTemplate: e.target.checked })} />
                  ذخیره به‌عنوان الگو
                </label>
                <div className="rounded-xl border border-brand-900/8 p-3 dark:border-brand-300/10">
                  <p className="mb-2 text-xs font-bold text-brand-900 dark:text-cream-50">افزودن فیلد</p>
                  <div className="space-y-2">
                    {FIELD_TYPE_GROUPS.map((g) => (
                      <div key={g.title}>
                        <p className="mb-1 text-[10px] font-semibold text-brand-900/45 dark:text-brand-300">{g.title}</p>
                        <div className="flex flex-wrap gap-1.5">
                          {g.types.map((t) => (
                            <button key={t} onClick={() => addField(t)} className="rounded-lg bg-brand-900/5 px-2 py-1 text-[10px] font-semibold text-brand-800 hover:bg-brand-600/15 hover:text-brand-700 dark:bg-brand-300/10 dark:text-brand-300">
                              + {FIELD_TYPE_LABELS[t]}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </aside>

            {/* canvas */}
            <section className="lg:col-span-5">
              <div className="rounded-xl border border-brand-900/8 bg-cream-50/40 p-3 dark:border-brand-300/10 dark:bg-brand-950/30">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-bold text-brand-900 dark:text-cream-50">پیش‌نمایش طرح ({faNum(designing.fields.length)} فیلد)</span>
                  <button onClick={() => setPreviewTarget(designing)} className="text-[11px] font-semibold text-brand-700 hover:underline dark:text-brand-300"><Eye size={12} className="inline" /> پیش‌نمایش کامل</button>
                </div>
                {designing.fields.length === 0 && (
                  <div className="py-10 text-center text-xs text-brand-900/45 dark:text-brand-300">از پالت سمت راست فیلد اضافه کنید.</div>
                )}
                <div className="space-y-2">
                  {designing.fields.map((f, idx) => (
                    <div
                      key={f.id}
                      draggable
                      onDragStart={() => onDragStart(f.id)}
                      onDragOver={(e) => onDragOver(e, f.id)}
                      onDragEnd={onDragEnd}
                      onClick={() => setSelectedFieldId(f.id)}
                      className={`flex cursor-pointer items-center gap-2 rounded-xl border p-2.5 transition ${selectedFieldId === f.id ? 'border-brand-600 bg-brand-600/8' : 'border-brand-900/8 bg-[color:var(--gg-card)] hover:border-brand-600/40'} ${dragId === f.id ? 'opacity-50' : ''}`}
                    >
                      <GripVertical size={14} className="text-brand-900/30" />
                      <span className="tabular grid h-6 w-6 place-items-center rounded-lg bg-brand-900/6 text-[10px] font-bold text-brand-800 dark:bg-brand-300/12 dark:text-brand-300">{faNum(idx + 1)}</span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-brand-900 dark:text-cream-50">{f.label || '(بدون عنوان)'}</p>
                        <p className="text-[10px] text-brand-900/45 dark:text-brand-300">{FIELD_TYPE_LABELS[f.type]}{f.required ? ' • الزامی' : ''}{f.width && f.width !== 'full' ? ` • ${f.width}` : ''}</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button onClick={(e) => { e.stopPropagation(); moveField(f.id, -1); }} disabled={idx === 0} className="rounded p-1 text-brand-900/40 hover:text-brand-700 disabled:opacity-30"><ArrowUp size={12} /></button>
                        <button onClick={(e) => { e.stopPropagation(); moveField(f.id, 1); }} disabled={idx === designing.fields.length - 1} className="rounded p-1 text-brand-900/40 hover:text-brand-700 disabled:opacity-30"><ArrowDown size={12} /></button>
                        <button onClick={(e) => { e.stopPropagation(); removeField(f.id); }} className="rounded p-1 text-brand-900/40 hover:text-red-600"><X size={12} /></button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* config */}
            <aside className="lg:col-span-4">
              {selectedField ? (
                <div className="space-y-3 rounded-xl border border-brand-900/8 p-3 dark:border-brand-300/10">
                  <div className="flex items-center gap-2">
                    <Settings2 size={14} className="text-brand-700 dark:text-brand-300" />
                    <span className="text-xs font-bold text-brand-900 dark:text-cream-50">تنظیمات فیلد</span>
                  </div>
                  <Field label="عنوان فیلد" required>
                    <input value={selectedField.label} onChange={(e) => updateField(selectedField.id, { label: e.target.value })} className={inputClass} />
                  </Field>
                  <Field label="نوع">
                    <select value={selectedField.type} onChange={(e) => updateField(selectedField.id, { type: e.target.value as FieldType })} className={inputClass}>
                      {Object.entries(FIELD_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                  </Field>
                  <Field label="پهنای نمایش">
                    <select value={selectedField.width ?? 'full'} onChange={(e) => updateField(selectedField.id, { width: e.target.value as FieldWidth })} className={inputClass}>
                      <option value="full">کامل (۱ ستون)</option>
                      <option value="half">نیم (۲ ستون)</option>
                      <option value="third">یک‌سوم (۳ ستون)</option>
                      <option value="quarter">یک‌چهارم (۴ ستون)</option>
                    </select>
                  </Field>
                  <Field label="متن راهنما (placeholder)">
                    <input value={selectedField.placeholder ?? ''} onChange={(e) => updateField(selectedField.id, { placeholder: e.target.value })} className={inputClass} />
                  </Field>
                  <Field label="توضیح زیر فیلد">
                    <input value={selectedField.helpText ?? ''} onChange={(e) => updateField(selectedField.id, { helpText: e.target.value })} className={inputClass} />
                  </Field>
                  <label className="flex items-center gap-2 text-xs font-semibold text-brand-900/70 dark:text-brand-300">
                    <input type="checkbox" checked={!!selectedField.required} onChange={(e) => updateField(selectedField.id, { required: e.target.checked })} />
                    الزامی
                  </label>

                  {(selectedField.type === 'select' || selectedField.type === 'multiselect' || selectedField.type === 'radio' || selectedField.type === 'checkbox') && (
                    <Field label="گزینه‌ها (هر خط یک گزینه)">
                      <textarea value={(selectedField.options ?? []).join('\n')} onChange={(e) => updateField(selectedField.id, { options: e.target.value.split('\n').map((s) => s.trim()).filter(Boolean) })} className={textareaClass} />
                    </Field>
                  )}

                  {selectedField.type === 'table' && (
                    <Field label="ستون‌های جدول (هر خط یک ستون)">
                      <textarea value={(selectedField.tableColumns ?? []).join('\n')} onChange={(e) => updateField(selectedField.id, { tableColumns: e.target.value.split('\n').map((s) => s.trim()).filter(Boolean) })} className={textareaClass} />
                    </Field>
                  )}

                  {selectedField.type === 'formula' && (
                    <Field label="فرمول (مثلاً {f1}+{f2})">
                      <input value={selectedField.formula ?? ''} onChange={(e) => updateField(selectedField.id, { formula: e.target.value })} className={inputClass} placeholder="{fld1}*{fld2}" />
                    </Field>
                  )}

                  <div className="rounded-xl border border-brand-900/8 p-2.5 dark:border-brand-300/10">
                    <p className="mb-2 text-[11px] font-bold text-brand-900 dark:text-cream-50">اعتبارسنجی</p>
                    <div className="grid grid-cols-2 gap-2">
                      <Field label="حداقل">
                        <input type="number" value={selectedField.validation?.min ?? ''} onChange={(e) => updateField(selectedField.id, { validation: { ...selectedField.validation, min: e.target.value === '' ? undefined : Number(e.target.value) } })} className={inputClass} />
                      </Field>
                      <Field label="حداکثر">
                        <input type="number" value={selectedField.validation?.max ?? ''} onChange={(e) => updateField(selectedField.id, { validation: { ...selectedField.validation, max: e.target.value === '' ? undefined : Number(e.target.value) } })} className={inputClass} />
                      </Field>
                      <Field label="حداقل طول">
                        <input type="number" value={selectedField.validation?.minLength ?? ''} onChange={(e) => updateField(selectedField.id, { validation: { ...selectedField.validation, minLength: e.target.value === '' ? undefined : Number(e.target.value) } })} className={inputClass} />
                      </Field>
                      <Field label="حداکثر طول">
                        <input type="number" value={selectedField.validation?.maxLength ?? ''} onChange={(e) => updateField(selectedField.id, { validation: { ...selectedField.validation, maxLength: e.target.value === '' ? undefined : Number(e.target.value) } })} className={inputClass} />
                      </Field>
                    </div>
                    <Field label="الگوی regex (اختیاری)">
                      <input value={selectedField.validation?.pattern ?? ''} onChange={(e) => updateField(selectedField.id, { validation: { ...selectedField.validation, pattern: e.target.value || undefined } })} className={inputClass} />
                    </Field>
                  </div>

                  <div className="rounded-xl border border-brand-900/8 p-2.5 dark:border-brand-300/10">
                    <p className="mb-2 text-[11px] font-bold text-brand-900 dark:text-cream-50">نمایش شرطی</p>
                    <Field label="نمایش فقط اگر فیلد">
                      <select value={selectedField.conditional?.fieldId ?? ''} onChange={(e) => {
                        const v = e.target.value;
                        if (!v) updateField(selectedField.id, { conditional: null });
                        else updateField(selectedField.id, { conditional: { fieldId: v, op: 'eq', value: '' } });
                      }} className={inputClass}>
                        <option value="">(همیشه نمایش)</option>
                        {designing.fields.filter((f) => f.id !== selectedField.id).map((f) => <option key={f.id} value={f.id}>{f.label || f.id}</option>)}
                      </select>
                    </Field>
                    {selectedField.conditional && (
                      <>
                        <Field label="عملگر">
                          <select value={selectedField.conditional.op} onChange={(e) => updateField(selectedField.id, { conditional: { ...selectedField.conditional!, op: e.target.value as any } })} className={inputClass}>
                            <option value="eq">برابر با</option>
                            <option value="ne">نابرابر با</option>
                            <option value="contains">شامل</option>
                            <option value="gt">بزرگتر از</option>
                            <option value="lt">کوچکتر از</option>
                          </select>
                        </Field>
                        <Field label="مقدار">
                          <input value={selectedField.conditional.value} onChange={(e) => updateField(selectedField.id, { conditional: { ...selectedField.conditional!, value: e.target.value } })} className={inputClass} />
                        </Field>
                      </>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-brand-900/15 p-6 text-center text-xs text-brand-900/45 dark:border-brand-300/15 dark:text-brand-300">
                  یک فیلد را برای ویرایش انتخاب کنید.
                </div>
              )}
            </aside>
          </div>
        )}
        <div className="mt-4 flex items-center gap-3 border-t border-brand-900/8 pt-4 dark:border-brand-300/10">
          <button onClick={saveDesign} className={`${primaryButtonClass} flex-1`}><Save size={15} /> ذخیره فرم</button>
          <button onClick={() => setDesigning(null)} className={secondaryButtonClass}>انصراف</button>
          {designing && (
            <button onClick={() => { setPreviewTarget(designing); }} className={secondaryButtonClass}><Eye size={15} /> پیش‌نمایش</button>
          )}
        </div>
      </Modal>

      {/* ---------------- preview ---------------- */}
      <Modal open={!!previewTarget} title={previewTarget ? `پیش‌نمایش: ${previewTarget.name}` : ''} subtitle="کاربرگ رسمی فرم — نمای کاربر نهایی" onClose={() => setPreviewTarget(null)} size="lg">
        {previewTarget && (
          <div className="overflow-hidden rounded-2xl border border-brand-900/10 bg-white shadow-[0_24px_60px_-38px_rgba(15,35,22,0.65)] dark:border-brand-300/15 dark:bg-brand-950">
            {/* سربرگ سند */}
            <div className="relative bg-gradient-to-l from-brand-900 via-brand-800 to-brand-900 px-5 py-4 text-cream-50">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-[10px] font-bold tracking-[0.32em] text-gold-300">GOLDEN GROUP</div>
                  <div className="mt-0.5 text-[10px] text-cream-100/70">سامانه جامع اتوماسیون اداری</div>
                </div>
                <div className="shrink-0 rounded-lg border border-gold-300/30 bg-white/5 px-2.5 py-1 text-[10px] text-cream-100/85">
                  کاربرگ رسمی فرم
                </div>
              </div>
              <h3 className="mt-3 truncate text-base font-extrabold sm:text-lg">{previewTarget.name}</h3>
            </div>
            <div className="h-1 bg-gradient-to-l from-gold-600 via-gold-400 to-gold-600" />

            <div className="space-y-4 px-5 py-4">
              {/* شناسنامه */}
              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: 'وضعیت', value: STATUS_LABELS[previewTarget.status] ?? previewTarget.status },
                  { label: 'نسخه', value: faNum(previewTarget.formVersion) },
                  { label: 'تعداد فیلد', value: faNum(previewTarget.fields.length) },
                ].map((item) => (
                  <div key={item.label} className="rounded-xl border border-brand-900/10 bg-cream-50/60 px-3 py-2 dark:border-brand-300/12 dark:bg-brand-300/6">
                    <div className="text-[10px] text-brand-900/45 dark:text-brand-300">{item.label}</div>
                    <div className="mt-0.5 text-xs font-bold text-brand-900 dark:text-cream-50">{item.value}</div>
                  </div>
                ))}
              </div>

              {previewTarget.description && (
                <p className="rounded-lg bg-brand-900/4 px-3 py-2 text-[11px] leading-6 text-brand-900/60 dark:bg-brand-300/8 dark:text-brand-300">
                  {previewTarget.description}
                </p>
              )}

              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-gold-500" />
                <span className="text-xs font-bold text-brand-900 dark:text-cream-50">مشخصات فیلدها</span>
                <span className="h-px flex-1 bg-gold-500/40" />
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
                {previewTarget.fields.map((f) => (
                  <div
                    key={f.id}
                    className={f.width === 'half' ? 'md:col-span-6' : f.width === 'third' ? 'md:col-span-4' : f.width === 'quarter' ? 'md:col-span-3' : 'md:col-span-12'}
                  >
                    <Field label={`${f.label}${f.required ? ' *' : ''}`} hint={f.helpText}>
                      {renderFieldInput(f, true)}
                    </Field>
                  </div>
                ))}
              </div>

              {previewTarget.fields.length === 0 && (
                <p className="rounded-xl border border-dashed border-brand-900/15 px-4 py-6 text-center text-xs text-brand-900/45 dark:border-brand-300/15 dark:text-brand-300">
                  این فرم هنوز فیلدی ندارد.
                </p>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-dashed border-brand-900/12 px-5 py-3 text-[10px] text-brand-900/45 dark:border-brand-300/12 dark:text-brand-300">
              <span>تهیه‌شده در سامانه اتوماسیون اداری GOLDEN GROUP</span>
              <span className="tabular">v{faNum(previewTarget.formVersion)}</span>
            </div>
          </div>
        )}
      </Modal>

      {/* ---------------- fill ---------------- */}
      <Modal open={fillTarget !== null} title={fillTarget ? `تکمیل فرم: ${fillTarget.name}` : ''} subtitle="فیلدهای الزامی با * مشخص شده‌اند" onClose={() => setFillTarget(null)} size="lg">
        {fillTarget && (
          <div className="space-y-3">
            {fillTarget.fields.map((f) => {
              if (!isVisible(f, answers, fillTarget.fields)) return null;
              return (
                <div key={f.id}>
                  <Field label={`${f.label}${f.required ? ' *' : ''}`} hint={f.helpText}>
                    {renderFieldInput(f, false, answers[f.id] ?? '', (v) => setAnswers((prev) => ({ ...prev, [f.id]: v })))}
                  </Field>
                  {fieldErrors[f.id] && <p className="mt-1 text-[11px] text-red-600">{fieldErrors[f.id]}</p>}
                </div>
              );
            })}
            <div className="flex items-center gap-3 pt-1">
              <button onClick={submitAnswer} className={`${primaryButtonClass} flex-1`}>ثبت پاسخ</button>
              <button onClick={() => setFillTarget(null)} className={secondaryButtonClass}>انصراف</button>
            </div>
          </div>
        )}
      </Modal>

      {/* ---------------- delete ---------------- */}
      <Modal open={deleteTarget !== null} title="حذف فرم" onClose={() => setDeleteTarget(null)}>
        <p className="mb-5 text-sm text-brand-900/70 dark:text-brand-300">فرم «{deleteTarget?.name}» و {faNum(deleteTarget?.responses ?? 0)} پاسخ ثبت‌شده آن حذف شود؟</p>
        <div className="flex items-center gap-3">
          <button onClick={remove} className="flex-1 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700">حذف</button>
          <button onClick={() => setDeleteTarget(null)} className={secondaryButtonClass}>انصراف</button>
        </div>
      </Modal>

      <Modal open={aiOpen} title="تولید فرم با هوش مصنوعی" subtitle="توضیح فرم موردنظر را بنویسید" onClose={() => setAiOpen(false)}>
        <div className="space-y-3">
          <textarea value={aiPrompt} onChange={(e) => setAiPrompt(e.target.value)} className="h-28 w-full rounded-xl border border-brand-900/15 p-3 text-sm dark:border-brand-300/20 dark:bg-brand-950/40" placeholder="مثلاً فرم درخواست مرخصی با فیلدهای تاریخ شروع، تاریخ پایان، دلیل و امضا" />
          <div className="flex items-center gap-2">
            <button onClick={generateFromAi} disabled={aiLoading} className={`${primaryButtonClass} flex-1 disabled:opacity-60`}>{aiLoading ? 'در حال تولید...' : 'تولید فرم'}</button>
            <button onClick={() => setAiOpen(false)} className={secondaryButtonClass}>انصراف</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

/* ----------------------------- field rendering ----------------------------- */

function renderFieldInput(f: FormField, preview: boolean, value?: string, onChange?: (v: string) => void) {
  const base = `${inputClass}`;
  const disabled = preview;
  switch (f.type) {
    case 'textarea':
      return <textarea disabled={disabled} value={value ?? f.defaultValue ?? ''} onChange={(e) => onChange?.(e.target.value)} className={textareaClass} placeholder={f.placeholder} />;
    case 'number':
    case 'amount':
      return <input type="number" disabled={disabled} value={value ?? f.defaultValue ?? ''} onChange={(e) => onChange?.(e.target.value)} className={base} placeholder={f.placeholder} />;
    case 'date':
      return <input type="date" disabled={disabled} value={value ?? f.defaultValue ?? ''} onChange={(e) => onChange?.(e.target.value)} className={base} />;
    case 'time':
      return <input type="time" disabled={disabled} value={value ?? f.defaultValue ?? ''} onChange={(e) => onChange?.(e.target.value)} className={base} />;
    case 'select':
      return (
        <select disabled={disabled} value={value ?? f.defaultValue ?? ''} onChange={(e) => onChange?.(e.target.value)} className={base}>
          <option value="">انتخاب کنید...</option>
          {(f.options ?? []).map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      );
    case 'multiselect':
      return (
        <select multiple disabled={disabled} value={(value ?? '').split(',').filter(Boolean)} onChange={(e) => onChange?.(Array.from(e.target.selectedOptions).map((o) => o.value).join(','))} className={`${base} min-h-24`}>
          {(f.options ?? []).map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      );
    case 'checkbox':
      return (
        <div className="flex flex-wrap gap-2">
          {(f.options && f.options.length ? f.options : ['بله']).map((o) => (
            <label key={o} className="flex items-center gap-1.5 text-xs">
              <input type="checkbox" disabled={disabled} defaultChecked={preview ? false : (value ?? '').split(',').includes(o)} onChange={(e) => {
                if (!onChange) return;
                const cur = (value ?? '').split(',').filter(Boolean);
                const next = e.target.checked ? [...cur, o] : cur.filter((x) => x !== o);
                onChange(next.join(','));
              }} />
              {o}
            </label>
          ))}
        </div>
      );
    case 'radio':
      return (
        <div className="flex flex-wrap gap-3">
          {(f.options ?? []).map((o) => (
            <label key={o} className="flex items-center gap-1.5 text-xs">
              <input type="radio" name={f.id} disabled={disabled} checked={(value ?? f.defaultValue ?? '') === o} onChange={() => onChange?.(o)} />
              {o}
            </label>
          ))}
        </div>
      );
    case 'signature':
      return <div className="rounded-xl border border-dashed border-brand-900/20 p-4 text-center text-xs text-brand-900/45 dark:border-brand-300/20 dark:text-brand-300">امضا (پیش‌نمایش)</div>;
    case 'image':
      return <input type="file" accept="image/*" disabled={disabled} className={base} />;
    case 'file':
      return <input type="file" disabled={disabled} className={base} />;
    case 'table':
      return (
        <div className="overflow-x-auto rounded-xl border border-brand-900/10 dark:border-brand-300/10">
          <table className="w-full text-xs">
            <thead><tr>{(f.tableColumns ?? []).map((c) => <th key={c} className="border-b border-brand-900/8 px-2 py-1.5 text-right font-semibold text-brand-900/70 dark:text-brand-300">{c}</th>)}</tr></thead>
            <tbody><tr>{(f.tableColumns ?? []).map((c) => <td key={c} className="border-b border-brand-900/8 px-2 py-1.5"><input disabled={disabled} className="w-full bg-transparent text-xs" /></td>)}</tr></tbody>
          </table>
        </div>
      );
    case 'formula':
      return <input disabled className={`${base} bg-brand-900/5`} placeholder={f.formula ?? 'فرمول'} />;
    case 'qrcode':
      return <div className="rounded-xl border border-dashed border-brand-900/20 p-4 text-center text-xs text-brand-900/45 dark:border-brand-300/20 dark:text-brand-300">کد QR (خودکار)</div>;
    default:
      return <input type="text" disabled={disabled} value={value ?? f.defaultValue ?? ''} onChange={(e) => onChange?.(e.target.value)} className={base} placeholder={f.placeholder} />;
  }
}