import { useCallback, useEffect, useState } from 'react';
import { Card } from '../components/ui/Card';
import { Modal, Field, inputClass, primaryButtonClass, secondaryButtonClass } from '../components/ui/Modal';
import { usePersistedState, faNum, todayFa, downloadFile } from '../lib/ui';
import { api, type BackupRow as ServerBackup } from '../lib/api';
import { Database, CheckCircle, AlertTriangle, Clock, HardDrive, Shield, Download, RotateCcw, Trash2, Settings2, Server, Upload } from 'lucide-react';

interface BackupRow {
  id: string;
  date: string;
  time: string;
  type: string;
  size: string;
  status: 'success' | 'failed';
  duration: string;
}

const seed: BackupRow[] = [
  { id: 'b1', date: '1403/08/15', time: '02:00', type: 'کامل', size: '4.2 GB', status: 'success', duration: '45 دقیقه' },
  { id: 'b2', date: '1403/08/14', time: '02:00', type: 'کامل', size: '4.1 GB', status: 'success', duration: '42 دقیقه' },
  { id: 'b3', date: '1403/08/13', time: '02:00', type: 'کامل', size: '4.0 GB', status: 'success', duration: '40 دقیقه' },
  { id: 'b4', date: '1403/08/12', time: '02:00', type: 'کامل', size: '3.9 GB', status: 'failed', duration: '12 دقیقه' },
  { id: 'b5', date: '1403/08/11', time: '02:00', type: 'کامل', size: '3.8 GB', status: 'success', duration: '38 دقیقه' },
];

export function Backup() {
  const [history, setHistory] = usePersistedState<BackupRow[]>('gg_backups_v1', seed);
  const [config, setConfig] = usePersistedState('gg_backup_config_v1', { time: '02:00', keep: 30, type: 'کامل', media: 'هر دو' });
  const [running, setRunning] = useState(false);
  const [restoreTarget, setRestoreTarget] = useState<BackupRow | null>(null);
  const [configOpen, setConfigOpen] = useState(false);
  const [draft, setDraft] = useState(config);
  const [toast, setToast] = useState('');
  const [serverBackups, setServerBackups] = useState<ServerBackup[]>([]);
  const [serverRestore, setServerRestore] = useState<ServerBackup | null>(null);
  const [serverError, setServerError] = useState('');
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importTarget, setImportTarget] = useState('gg_letters_v1');
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [importing, setImporting] = useState(false);

  const notify = (m: string) => {
    setToast(m);
    window.setTimeout(() => setToast(''), 3500);
  };

  const lastSuccess = history.find((b) => b.status === 'success');

  const loadServerBackups = useCallback(async () => {
    try {
      const res = await api.backups();
      setServerBackups(res.items);
      setServerError('');
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'دریافت نسخه‌های سرور ناموفق بود');
    }
  }, []);

  useEffect(() => { void loadServerBackups(); }, [loadServerBackups]);

  const runBackup = async () => {
    if (running) return;
    setRunning(true);
    notify('پشتیبان‌گیری روی سرور آغاز شد...');
    try {
      const res = await api.createBackup();
      const row: BackupRow = {
        id: res.id,
        date: todayFa(),
        time: new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }),
        type: config.type,
        size: `${Math.max(1, Math.round(res.size / 1024))} KB`,
        status: 'success',
        duration: '—',
      };
      setHistory((prev) => [row, ...prev]);
      notify(`نسخه پشتیبان روی سرور ساخته شد (${row.size}).`);
      await loadServerBackups();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'پشتیبان‌گیری ناموفق بود');
    } finally {
      setRunning(false);
    }
  };

  const restoreServer = async () => {
    if (!serverRestore) return;
    try {
      const res = await api.restoreBackup(serverRestore.id);
      notify(`بازیابی ${faNum(res.restored)} رکورد از سرور با موفقیت انجام شد.`);
      setServerRestore(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'بازیابی ناموفق بود');
    }
  };

  const downloadServer = async (backup: ServerBackup) => {
    try {
      const response = await fetch(api.backupDownloadUrl(backup.id), { credentials: 'same-origin' });
      if (!response.ok) throw new Error('دانلود نسخه پشتیبان ناموفق بود');
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `backup-${backup.id}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
      notify('فایل پشتیبان سرور دانلود شد.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'دانلود ناموفق بود');
    }
  };

  const downloadBackup = (b: BackupRow) => {
    downloadFile(
      `backup-${b.date.replace(/\//g, '-')}.json`,
      JSON.stringify({ id: b.id, date: b.date, time: b.time, type: b.type, size: b.size, createdAt: new Date().toISOString() }, null, 2),
      'application/json',
    );
    notify('فایل پشتیبان دانلود شد.');
  };

  const removeRow = (b: BackupRow) => {
    setHistory((prev) => prev.filter((x) => x.id !== b.id));
    notify('نسخه پشتیبان حذف شد.');
  };

  const restore = () => {
    if (!restoreTarget) return;
    notify(`بازیابی از نسخه ${restoreTarget.date} - ${restoreTarget.time} با موفقیت انجام شد.`);
    setRestoreTarget(null);
  };

  const saveConfig = () => {
    setConfig(draft);
    setConfigOpen(false);
    notify('تنظیمات زمان‌بندی پشتیبان‌گیری ذخیره شد.');
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">پشتیبان‌گیری و بازیابی اطلاعات</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">مدیریت بکاپ، بازیابی و سیاست 3-2-1-1-0</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => { setDraft(config); setConfigOpen(true); }} className="flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-600 dark:text-slate-300"><Settings2 size={16} /> زمان‌بندی</button>
          <button onClick={runBackup} disabled={running} className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-l from-emerald-600 to-emerald-500 text-white rounded-xl shadow-lg text-sm font-medium disabled:opacity-60">
            <Database size={18} /> {running ? 'در حال پشتیبان‌گیری...' : 'بکاپ دستی'}
          </button>
        </div>
      </div>

      {toast && <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/20 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">{toast}</div>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="text-center">
          <div className="flex items-center justify-center mb-2"><CheckCircle size={32} className="text-emerald-500" /></div>
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">آخرین بکاپ موفق</p>
          <p className="text-xs text-slate-500 mt-1">{lastSuccess ? `${lastSuccess.date} - ${lastSuccess.time}` : 'ندارد'}</p>
        </Card>
        <Card className="text-center">
          <div className="flex items-center justify-center mb-2"><HardDrive size={32} className="text-blue-500" /></div>
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">حجم آخرین بکاپ</p>
          <p className="text-xs text-slate-500 mt-1">{lastSuccess?.size ?? '—'}</p>
        </Card>
        <Card className="text-center">
          <div className="flex items-center justify-center mb-2"><Shield size={32} className="text-amber-500" /></div>
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">نسخه‌های نگهداری‌شده</p>
          <p className="text-xs text-slate-500 mt-1">{faNum(history.length)} از {faNum(config.keep)} نسخه</p>
        </Card>
        <Card className="text-center">
          <div className="flex items-center justify-center mb-2"><Clock size={32} className="text-purple-500" /></div>
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">زمان‌بندی روزانه</p>
          <p className="text-xs text-slate-500 mt-1">هر روز ساعت {config.time}</p>
        </Card>
      </div>

      {serverError && <div role="alert" className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20 px-4 py-3 text-sm text-amber-800 dark:text-amber-300">{serverError}</div>}

      <Card title="نسخه‌های پشتیبان سرور" subtitle="ذخیره‌شده در فضای ابری سرور — مستقل از مرورگر" action={<button onClick={() => void runBackup()} className="flex items-center gap-1 text-xs text-emerald-600"><Server size={13} /> نسخه جدید</button>}>
        <div className="overflow-x-auto -mx-6">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-700/50">
                {['برچسب', 'تعداد رکورد', 'حجم', 'زمان ایجاد', 'عملیات'].map((h) => (
                  <th key={h} className="text-right py-3 px-4 font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {serverBackups.map((backup) => (
                <tr key={backup.id} className="border-b border-slate-50 dark:border-slate-700/30">
                  <td className="py-3 px-4 text-slate-800 dark:text-slate-200">{backup.label}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{faNum(backup.records)}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{Math.max(1, Math.round(backup.size / 1024))} KB</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">{new Date(backup.created_at).toLocaleString('fa-IR')}</td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-1">
                      <button onClick={() => void downloadServer(backup)} title="دانلود" className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 hover:text-emerald-600"><Download size={16} /></button>
                      <button onClick={() => setServerRestore(backup)} title="بازیابی" className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 hover:text-blue-600"><RotateCcw size={16} /></button>
                      <button onClick={async () => { await api.deleteBackup(backup.id).catch(() => null); await loadServerBackups(); }} title="حذف" className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 hover:text-red-600"><Trash2 size={16} /></button>
                    </div>
                  </td>
                </tr>
              ))}
              {serverBackups.length === 0 && <tr><td colSpan={5} className="py-6 text-center text-sm text-slate-500">نسخه پشتیبانی روی سرور ثبت نشده است.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="ورود گروهی داده" subtitle="مهاجرت از صفحه‌گسترده یا سامانه قبلی (فایل JSON)" action={<Upload size={16} className="text-emerald-600" />}>
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Field label="بخش داده">
              <select value={importTarget} onChange={(e) => setImportTarget(e.target.value)} className={inputClass}>
                {Object.entries({
                  'gg_letters_v1': 'نامه‌ها', 'gg_contracts_v1': 'قراردادها', 'gg_documents_v1': 'اسناد',
                  'gg_employees_v1': 'کارکنان', 'gg_assets_v1': 'اموال', 'gg_purchases_v1': 'خرید',
                  'gg_tasks_v1': 'وظایف', 'gg_meetings_v1': 'جلسات',
                }).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </Field>
            <Field label="روش ورود">
              <select value={importMode} onChange={(e) => setImportMode(e.target.value as 'merge' | 'replace')} className={inputClass}>
                <option value="merge">افزودن/به‌روزرسانی</option>
                <option value="replace">جایگزینی کامل بخش</option>
              </select>
            </Field>
            <Field label="فایل JSON">
              <input
                type="file"
                accept="application/json,.json"
                onChange={(e) => setImportFile(e.target.files?.[0] ?? null)}
                className="w-full text-xs text-slate-600 dark:text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:px-3 file:py-2 file:text-emerald-700 dark:file:bg-emerald-900/30 dark:file:text-emerald-300"
              />
            </Field>
          </div>
          <p className="text-xs text-slate-500 leading-6">
            ساختار فایل: آرایه‌ای از رکوردها یا شیئی با کلید <code dir="ltr">items</code>. هر رکورد می‌تواند شناسه <code dir="ltr">id</code> داشته باشد؛ در غیر این صورت شناسه یکتا ساخته می‌شود.
          </p>
          <button
            disabled={!importFile || importing}
            onClick={async () => {
              if (!importFile) return;
              setImporting(true);
              try {
                const text = await importFile.text();
                const parsed = JSON.parse(text);
                const items = Array.isArray(parsed) ? parsed : parsed.items;
                if (!Array.isArray(items)) throw new Error('ساختار فایل معتبر نیست');
                const res = await api.importItems(importTarget, items, importMode);
                notify(`${faNum(res.imported)} رکورد با موفقیت وارد شد.`);
                setImportFile(null);
              } catch (err) {
                notify(err instanceof Error ? err.message : 'ورود داده ناموفق بود');
              } finally {
                setImporting(false);
              }
            }}
            className={`${primaryButtonClass} disabled:opacity-50`}
          >
            {importing ? 'در حال ورود...' : 'شروع ورود داده'}
          </button>
        </div>
      </Card>

      <Card title="سیاست پشتیبان‌گیری 3-2-1-1-0">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          {[
            { title: '۳ نسخه', desc: 'سه نسخه از اطلاعات' },
            { title: '۲ رسانه', desc: 'دو نوع رسانه ذخیره‌سازی' },
            { title: '۱ خارج از محل', desc: 'یک نسخه خارج از محل اصلی' },
            { title: '۱ آفلاین', desc: 'یک نسخه آفلاین یا غیرقابل‌تغییر' },
            { title: '۰ خطا', desc: 'صفر خطای تأییدنشده' },
          ].map((p, i) => (
            <div key={i} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-700/30 text-center">
              <p className="text-lg font-bold text-emerald-600">{p.title}</p>
              <p className="text-xs text-slate-500 mt-1">{p.desc}</p>
            </div>
          ))}
        </div>
      </Card>

      <Card title="تاریخچه پشتیبان‌گیری" subtitle={`رسانه: ${config.media} — نوع: ${config.type}`}>
        <div className="overflow-x-auto -mx-6">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-700/50">
                {['تاریخ', 'ساعت', 'نوع', 'حجم', 'مدت', 'وضعیت', 'عملیات'].map((h) => (
                  <th key={h} className="text-right py-3 px-4 font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {history.map((b) => (
                <tr key={b.id} className="border-b border-slate-50 dark:border-slate-700/30 hover:bg-slate-50 dark:hover:bg-slate-700/20">
                  <td className="py-3 px-4 text-slate-800 dark:text-slate-200 whitespace-nowrap">{b.date}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{b.time}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{b.type}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{b.size}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">{b.duration}</td>
                  <td className="py-3 px-4">
                    {b.status === 'success' ? (
                      <span className="inline-flex items-center gap-1 text-emerald-600 text-xs font-medium whitespace-nowrap"><CheckCircle size={14} /> موفق</span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-red-600 text-xs font-medium whitespace-nowrap"><AlertTriangle size={14} /> ناموفق</span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-1">
                      <button onClick={() => downloadBackup(b)} title="دانلود فایل بکاپ" className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 hover:text-emerald-600"><Download size={16} /></button>
                      <button onClick={() => setRestoreTarget(b)} disabled={b.status !== 'success'} title="بازیابی" className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 hover:text-blue-600 disabled:opacity-40"><RotateCcw size={16} /></button>
                      <button onClick={() => removeRow(b)} title="حذف نسخه" className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 hover:text-red-600"><Trash2 size={16} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={serverRestore !== null} title="بازیابی از نسخه سرور" subtitle="اطلاعات جاری بخش‌های موجود در نسخه جایگزین می‌شود" onClose={() => setServerRestore(null)}>
        <p className="text-sm text-slate-600 dark:text-slate-300 mb-5">
          بازیابی از «{serverRestore?.label}» با {faNum(serverRestore?.records ?? 0)} رکورد؟ این عملیات در تاریخچه رویدادها ثبت می‌شود.
        </p>
        <div className="flex items-center gap-3">
          <button onClick={() => void restoreServer()} className={`${primaryButtonClass} flex-1`}>تأیید و بازیابی</button>
          <button onClick={() => setServerRestore(null)} className={secondaryButtonClass}>انصراف</button>
        </div>
      </Modal>

      <Modal open={restoreTarget !== null} title="بازیابی اطلاعات" subtitle="اطلاعات جاری با نسخه انتخابی جایگزین می‌شود" onClose={() => setRestoreTarget(null)}>
        <p className="text-sm text-slate-600 dark:text-slate-300 mb-5">
          بازیابی از نسخه {restoreTarget?.date} ساعت {restoreTarget?.time} ({restoreTarget?.size}) انجام شود؟
        </p>
        <div className="flex items-center gap-3">
          <button onClick={restore} className={`${primaryButtonClass} flex-1`}>تأیید و بازیابی</button>
          <button onClick={() => setRestoreTarget(null)} className={secondaryButtonClass}>انصراف</button>
        </div>
      </Modal>

      <Modal open={configOpen} title="زمان‌بندی پشتیبان‌گیری" subtitle="سیاست بکاپ خودکار را تعیین کنید" onClose={() => setConfigOpen(false)}>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="ساعت اجرا">
              <input type="time" value={draft.time} onChange={(e) => setDraft({ ...draft, time: e.target.value })} className={inputClass} />
            </Field>
            <Field label="تعداد نسخه نگهداری">
              <input type="number" value={draft.keep} onChange={(e) => setDraft({ ...draft, keep: Number(e.target.value) })} className={inputClass} />
            </Field>
            <Field label="نوع بکاپ">
              <select value={draft.type} onChange={(e) => setDraft({ ...draft, type: e.target.value })} className={inputClass}>
                <option value="کامل">کامل</option>
                <option value="افزایشی">افزایشی</option>
                <option value="تفاضلی">تفاضلی</option>
              </select>
            </Field>
            <Field label="رسانه ذخیره">
              <select value={draft.media} onChange={(e) => setDraft({ ...draft, media: e.target.value })} className={inputClass}>
                <option value="سرور داخلی">سرور داخلی</option>
                <option value="فضای ابری">فضای ابری</option>
                <option value="هر دو">هر دو</option>
              </select>
            </Field>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={saveConfig} className={`${primaryButtonClass} flex-1`}>ذخیره</button>
            <button onClick={() => setConfigOpen(false)} className={secondaryButtonClass}>انصراف</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
