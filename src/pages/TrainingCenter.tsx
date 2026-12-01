import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, EmptyState } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import {
  Search, CheckCircle2, GraduationCap, ImagePlus, Save, RotateCcw, Users2, ListChecks, Pencil,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { trainingRegistry, allTrainingKeys, trainingFor, mergeTraining, trainingImagePath, type TrainingContent } from '../lib/training';
import {
  loadTrainingState, markTrainingDone, trainingProgressPercent, type TrainingState,
} from '../lib/trainingClient';

type Tab = 'list' | 'progress' | 'admin';
const ADMIN_ROLES = ['مدیرعامل گروه', 'مدیر ارشد', 'مدیر سامانه'];

const emptyDraft = (content: TrainingContent) => ({
  title: content.title,
  purpose: content.purpose,
  audience: content.audience,
  whenToUse: content.whenToUse,
  example: content.example,
  findData: content.findData,
  editDelete: content.editDelete,
  steps: content.steps.join('\n'),
  commonErrors: content.commonErrors.join('\n'),
  troubleshooting: content.troubleshooting.join('\n'),
  tour: content.tour.map((step) => `${step.title} | ${step.text} | ${step.selector || ''}`).join('\n'),
  image: content.image || '',
  video: content.video || '',
});

const lines = (value: string) => value.split('\n').map((line) => line.trim()).filter(Boolean);

export function TrainingCenter() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = ADMIN_ROLES.includes(user?.role || '');
  const [tab, setTab] = useState<Tab>('list');
  const [query, setQuery] = useState('');
  const [state, setState] = useState<TrainingState | null>(null);
  const [editingKey, setEditingKey] = useState<string>('/');
  const [draft, setDraft] = useState(() => emptyDraft(trainingFor('/')));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [report, setReport] = useState<{ name: string; email: string; completed: number; keys: string[]; lastAt: string }[]>([]);
  const [uploading, setUploading] = useState(false);

  const refresh = useCallback(() => {
    loadTrainingState(true).then(setState).catch(() => setState(null));
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  useEffect(() => {
    if (tab !== 'admin' || !isAdmin) return;
    api.trainingProgressReport().then((result) => setReport(result.items || [])).catch(() => setReport([]));
  }, [tab, isAdmin]);

  const keys = allTrainingKeys();

  const items = useMemo(() => {
    const term = query.trim().toLowerCase();
    return keys
      .map((key) => mergeTraining(trainingFor(key), state?.overrides?.[key] || null))
      .filter((content) => !term || content.title.toLowerCase().includes(term) || content.purpose.toLowerCase().includes(term));
  }, [keys, query, state]);

  const percent = trainingProgressPercent(state, keys);

  const startEdit = (key: string) => {
    const content = mergeTraining(trainingFor(key), state?.overrides?.[key] || null);
    setEditingKey(key);
    setDraft(emptyDraft(content));
    setMessage('');
    setTab('admin');
  };

  const saveDraft = async () => {
    setSaving(true);
    setMessage('');
    try {
      const content: Partial<TrainingContent> = {
        title: draft.title,
        purpose: draft.purpose,
        audience: draft.audience,
        whenToUse: draft.whenToUse,
        example: draft.example,
        findData: draft.findData,
        editDelete: draft.editDelete,
        steps: lines(draft.steps),
        commonErrors: lines(draft.commonErrors),
        troubleshooting: lines(draft.troubleshooting),
        tour: lines(draft.tour).map((line) => {
          const [title = '', text = '', selector = ''] = line.split('|').map((part) => part.trim());
          return { title, text, selector };
        }),
        image: draft.image,
        video: draft.video,
      };
      await api.saveTrainingContent(editingKey, content);
      setMessage('آموزش این صفحه ذخیره شد و برای همهٔ کاربران نمایش داده می‌شود.');
      refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'ذخیرهٔ آموزش ناموفق بود.');
    } finally {
      setSaving(false);
    }
  };

  const resetDraft = async () => {
    setSaving(true);
    try {
      await api.resetTrainingContent(editingKey);
      setMessage('متن پیش‌فرض این صفحه بازگردانی شد.');
      const content = trainingFor(editingKey);
      setDraft(emptyDraft(content));
      refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'بازگردانی ناموفق بود.');
    } finally {
      setSaving(false);
    }
  };

  const uploadImage = async (file: File | null) => {
    if (!file) return;
    setUploading(true);
    setMessage('');
    try {
      const result = await api.uploadFile(file);
      const url = result.file.url || api.fileUrl(result.file.id);
      setDraft((current) => ({ ...current, image: url }));
      setMessage('تصویر بارگذاری شد؛ برای ثبت نهایی «ذخیره» را بزنید.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'بارگذاری تصویر ناموفق بود.');
    } finally {
      setUploading(false);
    }
  };

  const fields: { key: keyof ReturnType<typeof emptyDraft>; label: string; multiline?: boolean; rows?: number }[] = [
    { key: 'title', label: 'عنوان آموزش' },
    { key: 'purpose', label: 'این بخش چه کاری انجام می‌دهد؟' },
    { key: 'audience', label: 'چه کسانی استفاده می‌کنند؟' },
    { key: 'whenToUse', label: 'چه زمانی وارد شویم؟' },
    { key: 'steps', label: 'مراحل شروع کار (هر خط یک مرحله)', multiline: true, rows: 4 },
    { key: 'example', label: 'مثال واقعی' },
    { key: 'findData', label: 'یافتن اطلاعات ثبت‌شده' },
    { key: 'editDelete', label: 'ویرایش یا حذف' },
    { key: 'commonErrors', label: 'اشتباهات محتمل (هر خط یک مورد)', multiline: true, rows: 3 },
    { key: 'troubleshooting', label: 'راه‌حل خطاها (هر خط یک مورد)', multiline: true, rows: 3 },
    { key: 'tour', label: 'مراحل تور راهنما: عنوان | متن | selector (هر خط یک مرحله)', multiline: true, rows: 4 },
    { key: 'video', label: 'نشانی ویدئو (mp4/webm یا لینک یوتیوب/آپارات) — اختیاری' },
  ];

  return (
    <div className="animate-fadeIn space-y-5">
      <div>
        <div className="mb-1.5 flex flex-wrap items-center gap-2">
          <Badge variant="brand" dot>مرکز آموزش</Badge>
          <Badge variant="gold">راهنمای کاربران</Badge>
          {isAdmin && <Badge variant="emerald">دسترسی مدیریت</Badge>}
        </div>
        <h1 className="text-xl font-extrabold text-brand-900 sm:text-2xl dark:text-cream-50">مرکز آموزش و راهنمای کاربران</h1>
        <p className="mt-1 text-xs text-brand-900/55 sm:text-sm dark:text-brand-300">
          پیشرفت شما: {percent}٪ — {keys.filter((key) => state?.progress?.has(key)).length} از {keys.length} آموزش تکمیل شده
          {state && !state.server && ' (حالت آفلاین: پیشرفت در همین دستگاه نگه داشته می‌شود)'}
        </p>
      </div>

      <div id="training-tabs" className="flex flex-wrap gap-2">
        {([
          ['list', 'همهٔ آموزش‌ها', GraduationCap],
          ['progress', 'پیشرفت من', ListChecks],
          ...(isAdmin ? [['admin', 'مدیریت آموزش‌ها', Pencil]] as [Tab, string, typeof Pencil][] : []),
        ] as [Tab, string, typeof Pencil][]).map(([value, label, Icon]) => (
          <button
            key={value}
            onClick={() => setTab(value)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-semibold transition-colors ${
              tab === value ? 'bg-brand-700 text-cream-50' : 'bg-brand-900/5 text-brand-700 hover:bg-brand-900/10 dark:bg-brand-300/10 dark:text-brand-200'
            }`}
          >
            <Icon size={14} /> {label}
          </button>
        ))}
      </div>

      {message && (
        <div className="rounded-xl border border-brand-600/25 bg-brand-600/8 px-3 py-2 text-[11px] text-brand-800 dark:border-brand-300/20 dark:bg-brand-300/10 dark:text-brand-200">
          {message}
        </div>
      )}

      {tab === 'list' && (
        <>
          <div className="relative max-w-md">
            <Search size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-brand-900/35" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="جستجوی آموزش..."
              className="w-full rounded-xl border border-brand-900/15 bg-white/70 py-2 pr-9 pl-3 text-xs dark:border-brand-300/20 dark:bg-brand-950/40"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {items.map((content) => {
              const done = !!state?.progress?.has(content.key);
              return (
                <Card key={content.key} title={content.title} subtitle={content.purpose}>
                  {content.image && (
                    <img
                      src={content.image}
                      alt={`تصویر ${content.title}`}
                      loading="lazy"
                      className="mb-2 h-28 w-full rounded-lg object-cover object-top"
                      onError={(event) => { (event.currentTarget as HTMLImageElement).style.display = 'none'; }}
                    />
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-brand-900/55 dark:text-brand-300">{content.audience}</span>
                    {done
                      ? <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600"><CheckCircle2 size={14} /> تکمیل شده</span>
                      : <span className="text-[10px] text-brand-900/40 dark:text-brand-300">تکمیل نشده</span>}
                  </div>
                  <div className="mt-3 flex gap-2">
                    <button onClick={() => navigate(content.key)} className="flex-1 rounded-lg bg-brand-700 px-3 py-1.5 text-[11px] font-semibold text-cream-50 hover:bg-brand-800">
                      رفتن به صفحه
                    </button>
                    {isAdmin && (
                      <button onClick={() => startEdit(content.key)} className="rounded-lg bg-brand-900/5 px-2 py-1.5 text-[11px] font-semibold text-brand-700 hover:bg-brand-900/10 dark:bg-brand-300/10 dark:text-brand-200" title="ویرایش آموزش">
                        <Pencil size={13} />
                      </button>
                    )}
                  </div>
                </Card>
              );
            })}
            {items.length === 0 && (
              <div className="col-span-full">
                <Card><EmptyState icon={<GraduationCap size={22} />} title="موردی یافت نشد" description="عبارت جستجو را تغییر دهید." /></Card>
              </div>
            )}
          </div>
        </>
      )}

      {tab === 'progress' && (
        <Card title="پیشرفت آموزشی من" subtitle="وضعیت تکمیل‌شدن آموزش هر صفحه">
          <div className="mb-3 h-2 w-full overflow-hidden rounded-full bg-brand-900/8">
            <div className="h-full rounded-full bg-emerald-600 transition-all" style={{ width: `${percent}%` }} />
          </div>
          <div className="divide-y divide-brand-900/8 dark:divide-brand-300/10">
            {keys.map((key) => {
              const content = mergeTraining(trainingFor(key), state?.overrides?.[key] || null);
              const done = !!state?.progress?.has(key);
              return (
                <div key={key} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-brand-900 dark:text-cream-50">{content.title}</p>
                    <p className="truncate text-[10px] text-brand-900/45 dark:text-brand-300" dir="ltr">{key}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {done && <CheckCircle2 size={15} className="text-emerald-600" />}
                    {done ? (
                      <button onClick={() => markTrainingDone(key, false)} className="rounded-lg bg-brand-900/5 px-2 py-1 text-[10px] font-semibold text-brand-700 dark:bg-brand-300/10 dark:text-brand-200">
                        بازنشانی
                      </button>
                    ) : (
                      <button onClick={() => markTrainingDone(key, true)} className="rounded-lg bg-emerald-600 px-2 py-1 text-[10px] font-semibold text-white">
                        یاد گرفتم
                      </button>
                    )}
                    <button onClick={() => navigate(key)} className="rounded-lg bg-brand-700 px-2 py-1 text-[10px] font-semibold text-cream-50">صفحه</button>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {tab === 'admin' && isAdmin && (
        <div className="grid gap-4 xl:grid-cols-[1fr_20rem]">
          <Card title="ویرایش آموزش صفحه" subtitle="متن، تصویر واقعی، ویدئو و مراحل تور را تغییر دهید">
            <label className="block text-[11px] font-semibold text-brand-900/70 dark:text-brand-300">صفحه</label>
            <select
              value={editingKey}
              onChange={(event) => {
                const key = event.target.value;
                setEditingKey(key);
                setDraft(emptyDraft(mergeTraining(trainingFor(key), state?.overrides?.[key] || null)));
              }}
              className="mt-1 mb-3 w-full rounded-xl border border-brand-900/15 bg-white/70 px-3 py-2 text-xs dark:border-brand-300/20 dark:bg-brand-950/40"
            >
              {keys.map((key) => <option key={key} value={key}>{trainingFor(key).title} ({key})</option>)}
            </select>

            <div className="grid gap-2 sm:grid-cols-2">
              {fields.map((field) => (
                <label key={field.key} className={`block ${field.multiline || field.key === 'purpose' ? 'sm:col-span-2' : ''}`}>
                  <span className="text-[11px] font-semibold text-brand-900/70 dark:text-brand-300">{field.label}</span>
                  {field.multiline ? (
                    <textarea
                      rows={field.rows || 3}
                      value={draft[field.key]}
                      onChange={(event) => setDraft({ ...draft, [field.key]: event.target.value })}
                      className="mt-1 w-full rounded-xl border border-brand-900/15 bg-white/70 px-3 py-2 text-xs leading-6 dark:border-brand-300/20 dark:bg-brand-950/40"
                    />
                  ) : (
                    <input
                      value={draft[field.key]}
                      onChange={(event) => setDraft({ ...draft, [field.key]: event.target.value })}
                      className="mt-1 w-full rounded-xl border border-brand-900/15 bg-white/70 px-3 py-2 text-xs dark:border-brand-300/20 dark:bg-brand-950/40"
                    />
                  )}
                </label>
              ))}
            </div>

            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <label className="block">
                <span className="text-[11px] font-semibold text-brand-900/70 dark:text-brand-300">نشانی تصویر صفحه</span>
                <input
                  value={draft.image}
                  onChange={(event) => setDraft({ ...draft, image: event.target.value })}
                  className="mt-1 w-full rounded-xl border border-brand-900/15 bg-white/70 px-3 py-2 text-xs dark:border-brand-300/20 dark:bg-brand-950/40"
                  dir="ltr"
                />
              </label>
              <label className="block">
                <span className="text-[11px] font-semibold text-brand-900/70 dark:text-brand-300">بارگذاری تصویر واقعی</span>
                <span className="mt-1 flex items-center gap-2 rounded-xl border border-dashed border-brand-900/20 px-3 py-2 text-[11px] dark:border-brand-300/25">
                  <ImagePlus size={14} />
                  <input type="file" accept="image/*" onChange={(event) => uploadImage(event.target.files?.[0] || null)} className="text-[10px]" />
                </span>
                {uploading && <span className="text-[10px] text-brand-900/50">در حال بارگذاری…</span>}
              </label>
              <label className="block">
                <span className="text-[11px] font-semibold text-brand-900/70 dark:text-brand-300">ارتفاع پیش‌فرض تصویر (راهنما)</span>
                <span className="mt-1 block text-[10px] text-brand-900/50 dark:text-brand-300">پیشنهاد: اسکرین‌شات ۱۴۴۰×۹۰۰ از همان صفحه</span>
              </label>
              <label className="block">
                <span className="text-[11px] font-semibold text-brand-900/70 dark:text-brand-300">پیش‌نمایش</span>
                {draft.image
                  ? <img src={draft.image} alt="پیش‌نمایش" className="mt-1 h-16 w-full rounded-lg object-cover object-top" />
                  : <span className="mt-1 block text-[10px] text-brand-900/40 dark:text-brand-300">تصویری انتخاب نشده است.</span>}
              </label>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <Button onClick={saveDraft} loading={saving} icon={<Save size={14} />} size="sm">ذخیره آموزش</Button>
              <Button onClick={resetDraft} variant="secondary" size="sm" icon={<RotateCcw size={14} />}>بازگردانی به پیش‌فرض</Button>
            </div>
          </Card>

          <Card title="پیشرفت کاربران" subtitle="تعداد آموزش‌های تکمیل‌شده">
            {report.length === 0 ? (
              <EmptyState icon={<Users2 size={20} />} title="هنوز گزارشی ثبت نشده" description="با تکمیل آموزش توسط کاربران، وضعیت اینجا نمایش داده می‌شود." />
            ) : (
              <div className="space-y-2">
                {report.map((row) => (
                  <div key={row.email} className="rounded-xl bg-brand-900/4 px-3 py-2 dark:bg-brand-300/8">
                    <p className="text-xs font-semibold text-brand-900 dark:text-cream-50">{row.name}</p>
                    <p className="text-[10px] text-brand-900/50 dark:text-brand-300" dir="ltr">{row.email}</p>
                    <p className="mt-1 text-[11px] text-brand-700 dark:text-brand-200">
                      {row.completed} آموزش — آخرین فعالیت: {new Date(row.lastAt).toLocaleDateString('fa-IR')}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      <Card title="قاعدهٔ آموزش برای صفحات جدید" subtitle="هیچ صفحه‌ای بدون آموزش منتشر نمی‌شود">
        <ol className="list-decimal space-y-1 pr-5 text-[11px] leading-6 text-brand-900/70 dark:text-brand-300">
          <li>برای هر مسیر جدید، یک ورودی در <code dir="ltr">src/lib/training.ts</code> با هدف، مخاطب، مراحل و مثال اضافه کنید.</li>
          <li>تصویر واقعی صفحه را در <code dir="ltr">public/training/&lt;slug&gt;.png</code> قرار دهید (یا از مرکز آموزش بارگذاری کنید).</li>
          <li>مراحل تور را با <code dir="ltr">selector</code> مشخص کنید تا راهنما روی همان دکمه/فیلد برجسته شود.</li>
          <li>تست <code dir="ltr">npm test</code> برای هر مسیر بدون آموزش خطا می‌دهد؛ بنابراین انتشار صفحهٔ بدون آموزش ممکن نیست.</li>
        </ol>
        <p className="mt-2 text-[10px] text-brand-900/45 dark:text-brand-300">
          مسیرهای ثبت‌شده: {Object.keys(trainingRegistry).length} — تصویر پیش‌فرض: <code dir="ltr">{trainingImagePath('/letters')}</code>
        </p>
      </Card>
    </div>
  );
}
