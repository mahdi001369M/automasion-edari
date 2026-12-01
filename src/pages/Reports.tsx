import { useCallback, useEffect, useMemo, useState } from 'react';
import { Card, CardSkeleton, EmptyState } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Drawer, Modal, Field, inputClass, primaryButtonClass, secondaryButtonClass } from '../components/ui/Modal';
import { usePersistedState, enDigits, faNum, exportCsv, printHtml, downloadFile } from '../lib/ui';
import { api, type Kpis } from '../lib/api';
import { Download, FileText, Calendar, Plus, Printer, Trash2, Search, BarChart3, RefreshCw } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

interface ReportItem {
  id: string;
  title: string;
  type: string;
  from: string;
  to: string;
  createdAt: string;
}

const READY_REPORTS = [
  'گزارش عملکرد هر کارخانه',
  'گزارش عملکرد هر واحد',
  'گزارش عملکرد کارکنان',
  'وضعیت نامه‌ها',
  'وضعیت گردش کار',
  'تأخیر در پاسخگویی',
  'وضعیت جلسات و مصوبات',
  'قراردادهای فعال و منقضی',
  'مرخصی کارکنان',
  'عملکرد واحد IT',
  'وضعیت دارایی‌ها',
];

const REPORT_TYPES = ['نامه‌ها', 'وظایف', 'قراردادها', 'منابع انسانی', 'مالی', 'دارایی‌ها', 'پشتیبانی'];

const companyNames: Record<string, string> = { golden: 'طلایی', bamze: 'بامزه', dairy: 'لبنیات', agri: 'کشاورزی', livestock: 'دامپروری' };

export function Reports() {
  const [kpis, setKpis] = useState<Kpis | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [customReports, setCustomReports] = usePersistedState<ReportItem[]>('gg_reports_v1', []);
  const [range, setRange] = useState({ from: '', to: '' });
  const [rangeOpen, setRangeOpen] = useState(false);
  const [draftRange, setDraftRange] = useState({ from: '', to: '' });
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: '', type: REPORT_TYPES[0] });
  const [toast, setToast] = useState<{ text: string; tone: 'ok' | 'error' } | null>(null);
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [detail, setDetail] = useState<ReportItem | null>(null);

  const notify = (text: string, tone: 'ok' | 'error' = 'ok') => {
    setToast({ text, tone });
    window.setTimeout(() => setToast(null), 3500);
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.kpis(range.from ? { from: range.from } : {});
      setKpis(data);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'دریافت داده گزارش ناموفق بود');
    } finally {
      setLoading(false);
    }
  }, [range.from]);

  useEffect(() => { void load(); }, [load]);

  const rangeLabel = range.from || range.to ? `${range.from ? faNum(range.from) : 'ابتدا'} تا ${range.to ? faNum(range.to) : 'اکنون'}` : 'همه بازه‌ها';
  const companies = kpis?.byCompany ?? [];
  const hasData = companies.some((row) => row.letters || row.employees || row.contracts || row.assets);

  const rows = () => companies.map((row) => [
    companyNames[row.company] ?? row.company,
    row.letters,
    row.employees,
    row.contracts,
    row.assets,
  ]);

  const exportReport = (title: string) => {
    if (!hasData) {
      notify('داده‌ای برای خروجی گرفتن وجود ندارد.', 'error');
      return;
    }
    exportCsv(title.replace(/\s+/g, '-'), ['کارخانه', 'نامه‌ها', 'کارکنان', 'قراردادها', 'دارایی‌ها'], rows());
    notify(`گزارش «${title}» به‌صورت CSV دانلود شد.`);
  };

  const printReport = (title: string) => {
    if (!hasData) {
      notify('داده‌ای برای چاپ وجود ندارد.', 'error');
      return;
    }
    printHtml(
      title,
      `<h1>${title}</h1>
       <p>بازه گزارش: ${rangeLabel}</p>
       <table><thead><tr><th>کارخانه</th><th>نامه‌ها</th><th>کارکنان</th><th>قراردادها</th><th>دارایی‌ها</th></tr></thead>
       <tbody>${companies.map((row) => `<tr><td>${companyNames[row.company] ?? row.company}</td><td>${row.letters}</td><td>${row.employees}</td><td>${row.contracts}</td><td>${row.assets}</td></tr>`).join('')}</tbody></table>`,
    );
    notify(`گزارش «${title}» برای چاپ/PDF آماده شد.`);
  };

  const exportExcel = (title: string) => {
    if (!hasData) {
      notify('داده‌ای برای خروجی اکسل وجود ندارد.', 'error');
      return;
    }
    const header = 'کارخانه\tنامه‌ها\tکارکنان\tقراردادها\tدارایی‌ها';
    const body = companies.map((row) => `${companyNames[row.company] ?? row.company}\t${row.letters}\t${row.employees}\t${row.contracts}\t${row.assets}`).join('\n');
    downloadFile(`${title.replace(/\s+/g, '-')}.xls`, `\uFEFF${header}\n${body}`, 'application/vnd.ms-excel; charset=utf-8');
    notify('خروجی Excel دانلود شد.');
  };

  const createReport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    setCustomReports((prev) => [
      { id: `r-${Date.now()}`, title: form.title.trim(), type: form.type, from: range.from || '—', to: range.to || '—', createdAt: new Date().toLocaleDateString('fa-IR') },
      ...prev,
    ]);
    notify(`گزارش «${form.title.trim()}» ساخته شد.`);
    setForm({ title: '', type: REPORT_TYPES[0] });
    setOpen(false);
  };

  const saveRange = () => {
    setRange({ from: enDigits(draftRange.from), to: enDigits(draftRange.to) });
    setRangeOpen(false);
    notify(`بازه گزارش روی «${draftRange.from || 'ابتدا'} تا ${draftRange.to || 'اکنون'}» تنظیم شد.`);
  };

  const filteredReports = useMemo(() => {
    const term = query.trim().toLowerCase();
    return customReports.filter((report) => {
      if (typeFilter !== 'all' && report.type !== typeFilter) return false;
      if (!term) return true;
      return [report.title, report.type, report.from, report.to].some((value) => String(value).toLowerCase().includes(term));
    });
  }, [customReports, query, typeFilter]);

  const filteredReady = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return READY_REPORTS;
    return READY_REPORTS.filter((title) => title.toLowerCase().includes(term));
  }, [query]);

  return (
    <div className="animate-fadeIn space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-brand-900 sm:text-2xl dark:text-cream-50">گزارش‌گیری و هوش تجاری</h1>
          <p className="mt-1 text-xs text-brand-900/55 sm:text-sm dark:text-brand-300">گزارش‌های تحلیلی بر پایه داده واقعی پایگاه‌داده — بازه: {rangeLabel}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => { setDraftRange(range); setRangeOpen(true); }} className={secondaryButtonClass}>
            <Calendar size={16} /> انتخاب بازه
          </button>
          <button onClick={() => void load()} className={secondaryButtonClass}>
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} /> به‌روزرسانی
          </button>
          <button onClick={() => setOpen(true)} className={primaryButtonClass}>
            <Plus size={16} /> گزارش جدید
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

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-52 flex-1">
          <Search size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-brand-900/35" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="جست‌وجوی زنده در گزارش‌های آماده و ساخته‌شده..."
            aria-label="جست‌وجوی گزارش‌ها"
            className={`${inputClass} pr-9`}
          />
        </div>
        <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)} aria-label="فیلتر نوع گزارش" className={`${inputClass} w-auto`}>
          <option value="all">همه نوع‌ها</option>
          {REPORT_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
        </select>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card title="نمودار گزارش" subtitle="مقایسه داده واقعی کارخانه‌ها در پایگاه‌داده">
            {loading && !kpis ? (
              <div className="skeleton h-64 w-full" />
            ) : hasData ? (
              <>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={companies.map((row) => ({ ...row, name: companyNames[row.company] ?? row.company }))}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--gg-border)" vertical={false} />
                  <XAxis dataKey="name" reversed tickLine={false} tickMargin={8} tick={{ fontSize: 12, fill: 'var(--gg-text-muted)' }} axisLine={{ stroke: 'var(--gg-border)' }} />
                  <YAxis orientation="right" width={44} allowDecimals={false} domain={[0, 'dataMax']} tickCount={4} tickFormatter={(value: number) => faNum(value)} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: 'var(--gg-text-muted)' }} />
                  <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 8px 24px rgba(35,55,39,0.14)', direction: 'rtl' }} formatter={(value) => faNum(Array.isArray(value) ? value.join(' — ') : Number(value ?? 0))} />
                  <Bar dataKey="letters" name="نامه" fill="var(--gg-chart-1)" radius={[6, 6, 0, 0]} maxBarSize={16} />
                  <Bar dataKey="contracts" name="قرارداد" fill="var(--gg-chart-2)" radius={[6, 6, 0, 0]} maxBarSize={16} />
                  <Bar dataKey="assets" name="دارایی" fill="#8b5cf6" radius={[6, 6, 0, 0]} maxBarSize={16} />
                </BarChart>
              </ResponsiveContainer>
              <div className="mt-2 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-[11px] text-brand-900/70 dark:text-brand-300">
                {[['نامه', 'var(--gg-chart-1)'], ['قرارداد', 'var(--gg-chart-2)'], ['دارایی', 'var(--gg-chart-4)']].map(([label, color]) => (
                  <span key={label} className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
                    {label}
                  </span>
                ))}
              </div>
              </>
            ) : (
              <EmptyState icon={<BarChart3 size={22} />} title="نبود اطلاعات" description="برای این بازه داده‌ای ثبت نشده است؛ بازه را تغییر دهید یا رکورد ثبت کنید." />
            )}
          </Card>

          <Card title="گزارش‌های ساخته‌شده" subtitle={customReports.length ? `${faNum(filteredReports.length)} از ${faNum(customReports.length)} گزارش` : 'هنوز گزارش سفارشی نساخته‌اید'}>
            <div className="space-y-2">
              {filteredReports.map((report) => (
                <div key={report.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-brand-900/4 px-3 py-2.5 dark:bg-brand-300/8">
                  <button onClick={() => setDetail(report)} className="min-w-0 flex-1 text-right">
                    <p className="truncate text-xs font-semibold text-brand-900 dark:text-cream-50">{report.title}</p>
                    <p className="mt-0.5 text-[11px] text-brand-900/55 dark:text-brand-300">{report.type} — {faNum(report.from)} تا {faNum(report.to)} — {report.createdAt}</p>
                  </button>
                  <div className="flex items-center gap-1">
                    <button onClick={() => exportReport(report.title)} title="دانلود CSV" aria-label={`دانلود ${report.title}`} className="rounded-lg p-1.5 text-brand-900/55 hover:bg-[color:var(--gg-card)] hover:text-brand-700 dark:text-brand-300 dark:hover:bg-brand-800/60"><Download size={15} /></button>
                    <button onClick={() => printReport(report.title)} title="چاپ" aria-label={`چاپ ${report.title}`} className="rounded-lg p-1.5 text-brand-900/55 hover:bg-[color:var(--gg-card)] hover:text-brand-700 dark:text-brand-300 dark:hover:bg-brand-800/60"><Printer size={15} /></button>
                    <button onClick={() => setCustomReports((prev) => prev.filter((item) => item.id !== report.id))} title="حذف" aria-label={`حذف ${report.title}`} className="rounded-lg p-1.5 text-brand-900/55 hover:bg-red-50 hover:text-red-600 dark:text-brand-300 dark:hover:bg-red-500/10"><Trash2 size={15} /></button>
                  </div>
                </div>
              ))}
              {filteredReports.length === 0 && (
                <EmptyState
                  icon={<FileText size={22} />}
                  title={customReports.length === 0 ? 'گزارشی ساخته نشده' : 'گزارشی با این فیلتر یافت نشد'}
                  description={customReports.length === 0 ? 'با دکمه «گزارش جدید» اولین گزارش خود را بسازید.' : 'عبارت جست‌وجو یا نوع گزارش را تغییر دهید.'}
                  action={customReports.length === 0 ? <button onClick={() => setOpen(true)} className={primaryButtonClass}><Plus size={15} /> گزارش جدید</button> : undefined}
                />
              )}
            </div>
          </Card>
        </div>

        <Card title="گزارش‌های آماده" subtitle={`${faNum(filteredReady.length)} قالب — خروجی از داده واقعی`}>
          <div className="space-y-2">
            {filteredReady.map((title) => (
              <button
                key={title}
                onClick={() => exportReport(title)}
                className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-right text-xs text-brand-900/75 transition-colors hover:bg-brand-900/5 dark:text-brand-300 dark:hover:bg-brand-300/8"
              >
                <span>{title}</span>
                <Download size={14} className="shrink-0 text-brand-900/35 dark:text-brand-300/70" />
              </button>
            ))}
            {filteredReady.length === 0 && (
              <EmptyState icon={<Search size={20} />} title="قالبی یافت نشد" description="عبارت جست‌وجو را کوتاه‌تر کنید." />
            )}
          </div>
        </Card>
      </div>

      <Card title="خروجی‌های پشتیبانی‌شده" subtitle={`بازه فعلی: ${rangeLabel}${hasData ? '' : ' — داده‌ای برای خروجی نیست'}`}>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => printReport('گزارش جامع کارخانه‌ها')} className={secondaryButtonClass}><FileText size={16} /> PDF (چاپ)</button>
          <button onClick={() => exportExcel('گزارش جامع کارخانه‌ها')} className={secondaryButtonClass}><FileText size={16} /> Excel</button>
          <button onClick={() => exportReport('گزارش جامع کارخانه‌ها')} className={secondaryButtonClass}><FileText size={16} /> CSV</button>
          <button onClick={() => printReport('گزارش رسمی گروه')} className={secondaryButtonClass}><Printer size={16} /> چاپ رسمی</button>
        </div>
      </Card>

      <Drawer
        open={!!detail}
        title={detail?.title ?? ''}
        subtitle="جزئیات گزارش ساخته‌شده"
        onClose={() => setDetail(null)}
        footer={detail ? (
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={() => exportReport(detail.title)} className={`${primaryButtonClass} flex-1`}><Download size={15} /> CSV</button>
            <button onClick={() => printReport(detail.title)} className={secondaryButtonClass}><Printer size={15} /> چاپ</button>
          </div>
        ) : undefined}
      >
        {detail && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="brand">{detail.type}</Badge>
              <Badge variant="gold">{detail.createdAt}</Badge>
            </div>
            <dl className="grid grid-cols-2 gap-2 text-xs">
              {[
                ['از تاریخ', detail.from],
                ['تا تاریخ', detail.to],
                ['نوع گزارش', detail.type],
                ['شناسه', detail.id],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl bg-brand-900/4 p-2.5 dark:bg-brand-300/8">
                  <dt className="text-[10px] text-brand-900/45 dark:text-brand-300">{label}</dt>
                  <dd className="mt-0.5 break-all font-semibold text-brand-900 dark:text-cream-50">{value || '—'}</dd>
                </div>
              ))}
            </dl>
            <button
              onClick={() => { setCustomReports((prev) => prev.filter((item) => item.id !== detail.id)); setDetail(null); notify('گزارش حذف شد.'); }}
              className="w-full rounded-xl border border-red-500/25 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10"
            >حذف گزارش</button>
          </div>
        )}
      </Drawer>

      <Modal open={open} title="گزارش جدید" subtitle="عنوان و نوع گزارش را تعیین کنید" onClose={() => setOpen(false)}>
        <form onSubmit={createReport} className="space-y-4">
          <Field label="عنوان گزارش" required>
            <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputClass} required placeholder="مثلاً گزارش عملکرد سه‌ماهه" />
          </Field>
          <Field label="نوع گزارش">
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className={inputClass}>
              {REPORT_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
            </select>
          </Field>
          <p className="text-[11px] text-brand-900/55 dark:text-brand-300">بازه گزارش: {rangeLabel}</p>
          <div className="flex items-center gap-3">
            <button type="submit" className={`${primaryButtonClass} flex-1`}>ساخت گزارش</button>
            <button type="button" onClick={() => setOpen(false)} className={secondaryButtonClass}>انصراف</button>
          </div>
        </form>
      </Modal>

      <Modal open={rangeOpen} title="انتخاب بازه گزارش" subtitle="تاریخ‌ها را به تقویم شمسی وارد کنید" onClose={() => setRangeOpen(false)}>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="از تاریخ" hint="مثلاً ۱۴۰۵/۰۱/۰۱">
              <input value={draftRange.from} onChange={(e) => setDraftRange({ ...draftRange, from: e.target.value })} className={inputClass} placeholder="۱۴۰۵/۰۱/۰۱" />
            </Field>
            <Field label="تا تاریخ" hint="برای نمایش در گزارش">
              <input value={draftRange.to} onChange={(e) => setDraftRange({ ...draftRange, to: e.target.value })} className={inputClass} placeholder="۱۴۰۵/۱۲/۲۹" />
            </Field>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={saveRange} className={`${primaryButtonClass} flex-1`}>اعمال بازه</button>
            <button onClick={() => { setDraftRange({ from: '', to: '' }); setRange({ from: '', to: '' }); setRangeOpen(false); }} className={secondaryButtonClass}>حذف بازه</button>
          </div>
        </div>
      </Modal>

      {loading && !kpis && <CardSkeleton rows={3} />}
    </div>
  );
}
