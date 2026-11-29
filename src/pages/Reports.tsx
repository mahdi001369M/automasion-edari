import { useState } from 'react';
import { Card } from '../components/ui/Card';
import { Modal, Field, inputClass, primaryButtonClass, secondaryButtonClass } from '../components/ui/Modal';
import { usePersistedState, faNum, exportCsv, printHtml, downloadFile } from '../lib/ui';
import { Download, FileText, Calendar, Plus, Printer, Trash2 } from 'lucide-react';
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

export function Reports() {
  const reportData = [
    { name: 'طلایی', value: 450, letters: 450, tasks: 180, meetings: 32 },
    { name: 'بامزه', value: 320, letters: 320, tasks: 140, meetings: 24 },
    { name: 'لبنیات', value: 510, letters: 510, tasks: 210, meetings: 41 },
  ];

  const [customReports, setCustomReports] = usePersistedState<ReportItem[]>('gg_reports_v1', []);
  const [range, setRange] = useState({ from: '', to: '' });
  const [rangeOpen, setRangeOpen] = useState(false);
  const [draftRange, setDraftRange] = useState({ from: '', to: '' });
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: '', type: REPORT_TYPES[0] });
  const [toast, setToast] = useState('');

  const notify = (m: string) => {
    setToast(m);
    window.setTimeout(() => setToast(''), 3200);
  };

  const rangeLabel = range.from || range.to ? `${range.from || 'ابتدا'} تا ${range.to || 'اکنون'}` : 'همه بازه‌ها';

  const rows = () => reportData.map((r) => [r.name, r.letters, r.tasks, r.meetings]);

  const exportReport = (title: string) => {
    exportCsv(title.replace(/\s+/g, '-'), ['کارخانه', 'نامه‌ها', 'وظایف', 'جلسات'], rows());
    notify(`گزارش «${title}» به‌صورت CSV دانلود شد.`);
  };

  const printReport = (title: string) => {
    printHtml(
      title,
      `<h1>${title}</h1>
       <p>بازه گزارش: ${rangeLabel}</p>
       <table><thead><tr><th>کارخانه</th><th>نامه‌ها</th><th>وظایف</th><th>جلسات</th></tr></thead>
       <tbody>${reportData.map((r) => `<tr><td>${r.name}</td><td>${r.letters}</td><td>${r.tasks}</td><td>${r.meetings}</td></tr>`).join('')}</tbody>
       <tfoot><tr><th>جمع</th><th>${reportData.reduce((s, r) => s + r.letters, 0)}</th><th>${reportData.reduce((s, r) => s + r.tasks, 0)}</th><th>${reportData.reduce((s, r) => s + r.meetings, 0)}</th></tr></tfoot></table>`,
    );
    notify(`گزارش «${title}» برای چاپ/PDF آماده شد.`);
  };

  const exportExcel = (title: string) => {
    const header = 'کارخانه\tنامه‌ها\tوظایف\tجلسات';
    const body = reportData.map((r) => `${r.name}\t${r.letters}\t${r.tasks}\t${r.meetings}`).join('\n');
    downloadFile(`${title.replace(/\s+/g, '-')}.xls`, `\uFEFF${header}\n${body}`, 'application/vnd.ms-excel;charset=utf-8');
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
    setRange(draftRange);
    setRangeOpen(false);
    notify(`بازه گزارش روی «${draftRange.from || 'ابتدا'} تا ${draftRange.to || 'اکنون'}» تنظیم شد.`);
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">گزارش‌گیری و هوش تجاری</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">ساخت گزارش‌های سفارشی و تحلیلی — بازه: {rangeLabel}</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => { setDraftRange(range); setRangeOpen(true); }} className="flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300">
            <Calendar size={16} /> انتخاب بازه
          </button>
          <button onClick={() => setOpen(true)} className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-l from-emerald-600 to-emerald-500 text-white rounded-xl shadow-lg text-sm font-medium">
            <Plus size={16} /> گزارش جدید
          </button>
        </div>
      </div>

      {toast && <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/20 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">{toast}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card title="نمودار گزارش" subtitle="مقایسه مکاتبات کارخانه‌ها">
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={reportData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#94a3b8' }} />
                <YAxis tick={{ fontSize: 12, fill: '#94a3b8' }} />
                <Tooltip contentStyle={{ borderRadius: '12px', border: 'none' }} />
                <Bar dataKey="value" fill="#10b981" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </Card>

          <Card title="گزارش‌های ساخته‌شده" subtitle={customReports.length ? `${faNum(customReports.length)} گزارش سفارشی` : 'هنوز گزارش سفارشی نساخته‌اید'}>
            <div className="space-y-2">
              {customReports.map((r) => (
                <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-700/30">
                  <div>
                    <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{r.title}</p>
                    <p className="text-xs text-slate-500">{r.type} — {r.from} تا {r.to} — ساخته‌شده در {r.createdAt}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button onClick={() => exportReport(r.title)} title="دانلود CSV" className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-white dark:hover:bg-slate-700"><Download size={15} /></button>
                    <button onClick={() => printReport(r.title)} title="چاپ" className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-white dark:hover:bg-slate-700"><Printer size={15} /></button>
                    <button onClick={() => setCustomReports((prev) => prev.filter((x) => x.id !== r.id))} title="حذف" className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-white dark:hover:bg-slate-700"><Trash2 size={15} /></button>
                  </div>
                </div>
              ))}
              {customReports.length === 0 && <p className="text-sm text-slate-500">با دکمه «گزارش جدید» اولین گزارش خود را بسازید.</p>}
            </div>
          </Card>
        </div>

        <Card title="گزارش‌های آماده" subtitle="برای دانلود کلیک کنید">
          <div className="space-y-2">
            {READY_REPORTS.map((r) => (
              <button key={r} onClick={() => exportReport(r)} className="w-full text-right px-3 py-2.5 rounded-xl text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/50 transition-colors flex items-center justify-between">
                <span>{r}</span>
                <Download size={14} className="text-slate-400" />
              </button>
            ))}
          </div>
        </Card>
      </div>

      <Card title="خروجی‌های پشتیبانی‌شده" subtitle={`بازه فعلی: ${rangeLabel}`}>
        <div className="flex flex-wrap items-center gap-3">
          <button onClick={() => printReport('گزارش جامع کارخانه‌ها')} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-700/50 hover:bg-slate-200 text-sm font-medium text-slate-700 dark:text-slate-300">
            <FileText size={16} className="text-emerald-600" /> PDF (چاپ)
          </button>
          <button onClick={() => exportExcel('گزارش جامع کارخانه‌ها')} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-700/50 hover:bg-slate-200 text-sm font-medium text-slate-700 dark:text-slate-300">
            <FileText size={16} className="text-emerald-600" /> Excel
          </button>
          <button onClick={() => exportReport('گزارش جامع کارخانه‌ها')} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-700/50 hover:bg-slate-200 text-sm font-medium text-slate-700 dark:text-slate-300">
            <FileText size={16} className="text-emerald-600" /> CSV
          </button>
          <button onClick={() => printReport('گزارش رسمی گروه')} className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-700/50 hover:bg-slate-200 text-sm font-medium text-slate-700 dark:text-slate-300">
            <Printer size={16} className="text-emerald-600" /> چاپ رسمی
          </button>
        </div>
      </Card>

      <Modal open={open} title="گزارش جدید" subtitle="عنوان و نوع گزارش را تعیین کنید" onClose={() => setOpen(false)}>
        <form onSubmit={createReport} className="space-y-4">
          <Field label="عنوان گزارش">
            <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputClass} required placeholder="مثلاً گزارش عملکرد سه‌ماهه" />
          </Field>
          <Field label="نوع گزارش">
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className={inputClass}>
              {REPORT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </Field>
          <p className="text-xs text-slate-500">بازه گزارش: {rangeLabel}</p>
          <div className="flex items-center gap-3">
            <button type="submit" className={`${primaryButtonClass} flex-1`}>ساخت گزارش</button>
            <button type="button" onClick={() => setOpen(false)} className={secondaryButtonClass}>انصراف</button>
          </div>
        </form>
      </Modal>

      <Modal open={rangeOpen} title="انتخاب بازه گزارش" subtitle="تاریخ شروع و پایان را وارد کنید" onClose={() => setRangeOpen(false)}>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="از تاریخ">
              <input value={draftRange.from} onChange={(e) => setDraftRange({ ...draftRange, from: e.target.value })} className={inputClass} placeholder="1403/07/01" />
            </Field>
            <Field label="تا تاریخ">
              <input value={draftRange.to} onChange={(e) => setDraftRange({ ...draftRange, to: e.target.value })} className={inputClass} placeholder="1403/09/30" />
            </Field>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={saveRange} className={`${primaryButtonClass} flex-1`}>اعمال بازه</button>
            <button onClick={() => { setDraftRange({ from: '', to: '' }); setRange({ from: '', to: '' }); setRangeOpen(false); }} className={secondaryButtonClass}>حذف بازه</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
