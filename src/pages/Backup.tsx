import { useCallback, useEffect, useState } from 'react';
import { Card, EmptyState } from '../components/ui/Card';
import { Modal, Field, inputClass, primaryButtonClass, secondaryButtonClass } from '../components/ui/Modal';
import { Badge } from '../components/ui/Badge';
import { usePersistedState, faNum, todayFa, downloadFile } from '../lib/ui';
import { api, type BackupRow as ServerBackup } from '../lib/api';
import { Database, CheckCircle, AlertTriangle, Clock, HardDrive, Shield, Download, RotateCcw, Trash2, Settings2, Server, Upload, FileJson, Info } from 'lucide-react';

interface BackupRow {
  id: string;
  date: string;
  time: string;
  type: string;
  size: string;
  status: 'success' | 'failed';
  duration: string;
  records?: number;
}

export function Backup() {
  const [history, setHistory] = usePersistedState<BackupRow[]>('gg_backups_v1', []);
  const [config, setConfig] = usePersistedState('gg_backup_config_v1', { time: '02:00', keep: 30, type: 'کامل', media: 'هر دو' });
  const [running, setRunning] = useState(false);
  const [detail, setDetail] = useState<BackupRow | null>(null);
  const [configOpen, setConfigOpen] = useState(false);
  const [draft, setDraft] = useState(config);
  const [toast, setToast] = useState<{ text: string; tone: 'ok' | 'error' } | null>(null);
  const [serverBackups, setServerBackups] = useState<ServerBackup[]>([]);
  const [serverRestore, setServerRestore] = useState<ServerBackup | null>(null);
  const [restoreStep, setRestoreStep] = useState(1);
  const [restoreWord, setRestoreWord] = useState('');
  const [restoreAck, setRestoreAck] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [serverError, setServerError] = useState('');
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importTarget, setImportTarget] = useState('gg_letters_v1');
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [importing, setImporting] = useState(false);

  const notify = (text: string, tone: 'ok' | 'error' = 'ok') => {
    setToast({ text, tone });
    window.setTimeout(() => setToast(null), 4000);
  };

  const lastSuccess = history.find((backup) => backup.status === 'success');

  const loadServerBackups = useCallback(async () => {
    try {
      const res = await api.backups();
      setServerBackups(res.items);
      setServerError('');
    } catch (err) {
      setServerBackups([]);
      setServerError(err instanceof Error ? err.message : 'دریافت نسخه‌های سرور ناموفق بود');
    }
  }, []);

  useEffect(() => { void loadServerBackups(); }, [loadServerBackups]);

  const runBackup = async () => {
    if (running) return;
    setRunning(true);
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
      notify(err instanceof Error ? err.message : 'پشتیبان‌گیری ناموفق بود', 'error');
    } finally {
      setRunning(false);
    }
  };

  const openRestore = (backup: ServerBackup) => {
    setServerRestore(backup);
    setRestoreStep(1);
    setRestoreWord('');
    setRestoreAck(false);
  };

  const closeRestore = () => {
    setServerRestore(null);
    setRestoreStep(1);
    setRestoreWord('');
    setRestoreAck(false);
    setRestoring(false);
  };

  const restoreServer = async () => {
    if (!serverRestore) return;
    setRestoring(true);
    try {
      const res = await api.restoreBackup(serverRestore.id, restoreWord.trim().toUpperCase());
      notify(`بازیابی ${faNum(res.restored)} رکورد از سرور با موفقیت انجام شد.`);
      closeRestore();
      await loadServerBackups();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'بازیابی ناموفق بود', 'error');
      setRestoring(false);
    }
  };

  const downloadServer = async (backup: ServerBackup) => {
    try {
      const response = await fetch(api.backupDownloadUrl(backup.id), { credentials: 'same-origin', headers: { 'x-gg-csrf': '1' } });
      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        throw new Error(payload?.error || 'دانلود نسخه پشتیبان ناموفق بود');
      }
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
      notify(err instanceof Error ? err.message : 'دانلود ناموفق بود', 'error');
    }
  };

  const downloadLocalMeta = (backup: BackupRow) => {
    downloadFile(
      `backup-record-${backup.date.replace(/\//g, '-')}.json`,
      JSON.stringify({ id: backup.id, date: backup.date, time: backup.time, type: backup.type, size: backup.size, createdAt: new Date().toISOString() }, null, 2),
      'application/json',
    );
    notify('شناسنامه نسخه پشتیبان دانلود شد.');
  };

  const removeRow = (backup: BackupRow) => {
    setHistory((prev) => prev.filter((row) => row.id !== backup.id));
    notify('این ردیف از تاریخچه همین مرورگر حذف شد (نسخه سرور تغییری نکرد).');
  };

  const saveConfig = () => {
    setConfig(draft);
    setConfigOpen(false);
    notify('سیاست پیشنهادی پشتیبان‌گیری در این مرورگر ذخیره شد؛ اجرای خودکار نیازمند زمان‌بند سرور است.');
  };

  const removeServer = async (backup: ServerBackup) => {
    if (!window.confirm(`نسخه «${backup.label}» از سرور حذف شود؟ این عمل بازگشت‌ناپذیر است.`)) return;
    try {
      await api.deleteBackup(backup.id);
      notify('نسخه پشتیبان از سرور حذف شد.');
      await loadServerBackups();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'حذف ناموفق بود', 'error');
    }
  };

  return (
    <div className="animate-fadeIn space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-brand-900 sm:text-2xl dark:text-cream-50">پشتیبان‌گیری و بازیابی اطلاعات</h1>
          <p className="mt-1 text-xs text-brand-900/55 sm:text-sm dark:text-brand-300">نسخه‌های سرور، سیاست 3-2-1-1-0 و بازیابی با تأیید چندمرحله‌ای</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => { setDraft(config); setConfigOpen(true); }} className={`${secondaryButtonClass} border-brand-900/12 bg-[color:var(--gg-card)]`}>
            <Settings2 size={16} /> سیاست نگهداری
          </button>
          <button onClick={() => void runBackup()} disabled={running} className={`${primaryButtonClass} disabled:opacity-60`}>
            <Database size={18} /> {running ? 'در حال پشتیبان‌گیری...' : 'بکاپ دستی'}
          </button>
        </div>
      </div>

      {toast && (
        <div
          role={toast.tone === 'ok' ? 'status' : 'alert'}
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${toast.tone === 'ok' ? 'border-brand-600/25 bg-brand-600/8 text-brand-800 dark:text-brand-300' : 'border-red-500/25 bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300'}`}
        >
          {toast.tone === 'ok' ? <CheckCircle size={16} /> : <AlertTriangle size={16} />} {toast.text}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Card className="text-center">
          <div className="mb-2 flex justify-center"><CheckCircle size={30} className="text-brand-600" /></div>
          <p className="text-xs font-semibold text-brand-900 dark:text-cream-100">آخرین بکاپ ثبت‌شده</p>
          <p className="mt-1 text-[11px] text-brand-900/55 dark:text-brand-300">{lastSuccess ? `${lastSuccess.date} - ${lastSuccess.time}` : 'ندارد'}</p>
        </Card>
        <Card className="text-center">
          <div className="mb-2 flex justify-center"><HardDrive size={30} className="text-gold-600" /></div>
          <p className="text-xs font-semibold text-brand-900 dark:text-cream-100">حجم آخرین بکاپ</p>
          <p className="mt-1 text-[11px] text-brand-900/55 dark:text-brand-300">{lastSuccess?.size ?? '—'}</p>
        </Card>
        <Card className="text-center">
          <div className="mb-2 flex justify-center"><Shield size={30} className="text-brand-500" /></div>
          <p className="text-xs font-semibold text-brand-900 dark:text-cream-100">نسخه‌های سرور</p>
          <p className="mt-1 text-[11px] text-brand-900/55 dark:text-brand-300">{faNum(serverBackups.length)} نسخه</p>
        </Card>
        <Card className="text-center">
          <div className="mb-2 flex justify-center"><Clock size={30} className="text-sky-600" /></div>
          <p className="text-xs font-semibold text-brand-900 dark:text-cream-100">سیاست پیشنهادی</p>
          <p className="mt-1 text-[11px] text-brand-900/55 dark:text-brand-300">هر روز {config.time} · نگهداری {faNum(config.keep)} نسخه</p>
        </Card>
      </div>

      <Card title="سیاست پشتیبان ۳-۲-۱-۱-۰" subtitle="بررسی وضعیت مطابقت">
        <ul className="space-y-1.5 text-xs text-brand-900/75 dark:text-brand-300">
          <li>• ۳ نسخهٔ پشتیبان: {serverBackups.length >= 3 ? '✅' : '⚠️'} ({faNum(serverBackups.length)} نسخه موجود)</li>
          <li>• ۲ رسانهٔ متفاوت: {config.media === 'هر دو' ? '✅' : '⚠️'} ({config.media})</li>
          <li>• ۱ نسخهٔ خارج از سایت: نیازمند دانلود و نگهداری جداگانه ⚠️</li>
          <li>• ۱ نسخهٔ تغییرناپذیر: {serverBackups.some((b) => b.label.includes('رمزگذاری')) ? '✅' : '⚠️'}</li>
          <li>• ۰ خطای بازیابی: {serverError ? '❌' : '✅'} {serverError || 'بدون خطا'}</li>
        </ul>
      </Card>

      {serverError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gold-600/30 bg-gold-300/20 px-4 py-3 text-sm text-brand-900 dark:border-gold-500/25 dark:bg-gold-500/10 dark:text-gold-300">
          <span className="flex items-center gap-2"><Info size={16} /> {serverError}</span>
          <button onClick={() => void loadServerBackups()} className="text-xs font-semibold underline">تلاش دوباره</button>
        </div>
      )}

      <Card
        title="نسخه‌های پشتیبان سرور"
        subtitle="ذخیره‌شده در فضای ابری سرور — دسترسی و بازیابی فقط برای مدیران سامانه"
        action={<Badge variant="brand">{faNum(serverBackups.length)} نسخه</Badge>}
        padded={false}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-brand-900/8 text-brand-900/55 dark:border-brand-300/10 dark:text-brand-300">
                {['برچسب', 'تعداد رکورد', 'حجم', 'زمان ایجاد', 'عملیات'].map((header) => (
                  <th key={header} className="whitespace-nowrap px-4 py-3 text-right text-xs font-semibold">{header}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {serverBackups.map((backup) => (
                <tr key={backup.id} className="border-b border-brand-900/5 transition-colors hover:bg-cream-50 dark:border-brand-300/5 dark:hover:bg-brand-300/5">
                  <td className="px-4 py-3 font-medium text-brand-900 dark:text-cream-100">{backup.label}</td>
                  <td className="tabular px-4 py-3 text-brand-900/70 dark:text-brand-300">{faNum(backup.records)}</td>
                  <td className="tabular px-4 py-3 text-brand-900/70 dark:text-brand-300">{faNum(Math.max(1, Math.round(backup.size / 1024)))} KB</td>
                  <td className="whitespace-nowrap px-4 py-3 text-[11px] text-brand-900/60 dark:text-brand-300">{new Date(backup.created_at).toLocaleString('fa-IR')}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <button onClick={() => void downloadServer(backup)} title="دانلود" aria-label="دانلود نسخه پشتیبان" className="rounded-lg p-1.5 text-brand-700/70 transition-colors hover:bg-brand-900/6 hover:text-brand-800 dark:text-brand-300"><Download size={16} /></button>
                      <button onClick={() => openRestore(backup)} title="بازیابی" aria-label="بازیابی نسخه پشتیبان" className="rounded-lg p-1.5 text-brand-700/70 transition-colors hover:bg-brand-900/6 hover:text-gold-600 dark:text-brand-300"><RotateCcw size={16} /></button>
                      <button onClick={() => void removeServer(backup)} title="حذف" aria-label="حذف نسخه پشتیبان" className="rounded-lg p-1.5 text-brand-700/70 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-brand-300"><Trash2 size={16} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {serverBackups.length === 0 && (
            <EmptyState
              icon={<Database size={22} />}
              title="نسخه‌ای روی سرور ثبت نشده است"
              description="با دکمه «بکاپ دستی» یک نسخه کامل از داده‌های سازمان روی فضای ابری سرور بسازید."
              action={<button onClick={() => void runBackup()} className={primaryButtonClass} disabled={running}><Database size={16} /> ساخت نسخه</button>}
            />
          )}
        </div>
      </Card>

      <Card title="ورود گروهی داده" subtitle="مهاجرت از صفحه‌گسترده یا سامانه قبلی (فایل JSON)">
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <Field label="بخش داده">
              <select value={importTarget} onChange={(event) => setImportTarget(event.target.value)} className={inputClass}>
                {Object.entries({
                  'gg_letters_v1': 'نامه‌ها', 'gg_contracts_v1': 'قراردادها', 'gg_documents_v1': 'اسناد',
                  'gg_employees_v1': 'کارکنان', 'gg_assets_v1': 'اموال', 'gg_purchases_v1': 'خرید',
                  'gg_tasks_v1': 'وظایف', 'gg_meetings_v1': 'جلسات',
                }).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </Field>
            <Field label="روش ورود">
              <select value={importMode} onChange={(event) => setImportMode(event.target.value as 'merge' | 'replace')} className={inputClass}>
                <option value="merge">افزودن/به‌روزرسانی</option>
                <option value="replace">جایگزینی کامل بخش</option>
              </select>
            </Field>
            <Field label="فایل JSON">
              <input
                type="file"
                accept="application/json,.json"
                onChange={(event) => setImportFile(event.target.files?.[0] ?? null)}
                className="w-full text-xs text-brand-900/60 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-900/8 file:px-3 file:py-2 file:text-brand-800 dark:text-brand-300 dark:file:bg-brand-300/10 dark:file:text-brand-300"
              />
            </Field>
          </div>
          <p className="text-[11px] leading-6 text-brand-900/55 dark:text-brand-300">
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
                notify(err instanceof Error ? err.message : 'ورود داده ناموفق بود', 'error');
              } finally {
                setImporting(false);
              }
            }}
            className={`${primaryButtonClass} disabled:opacity-50`}
          >
            <Upload size={16} /> {importing ? 'در حال ورود...' : 'شروع ورود داده'}
          </button>
        </div>
      </Card>

      <Card title="سیاست پشتیبان‌گیری 3-2-1-1-0" subtitle="الزامات سازمانی برای حفاظت از داده">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
          {[
            { title: '۳ نسخه', desc: 'سه نسخه از اطلاعات' },
            { title: '۲ رسانه', desc: 'دو نوع رسانه ذخیره‌سازی' },
            { title: '۱ خارج از محل', desc: 'یک نسخه خارج از محل اصلی' },
            { title: '۱ آفلاین', desc: 'یک نسخه آفلاین یا غیرقابل‌تغییر' },
            { title: '۰ خطا', desc: 'صفر خطای تأییدنشده' },
          ].map((item) => (
            <div key={item.title} className="rounded-xl bg-brand-900/4 p-4 text-center dark:bg-brand-300/8">
              <p className="text-base font-extrabold text-brand-700 dark:text-gold-300">{item.title}</p>
              <p className="mt-1 text-[11px] text-brand-900/55 dark:text-brand-300">{item.desc}</p>
            </div>
          ))}
        </div>
      </Card>

      <Card
        title="تاریخچه پشتیبان‌گیری این مرورگر"
        subtitle={`نوع: ${config.type} — رسانه: ${config.media}`}
        padded={false}
        action={<Badge variant="slate">{faNum(history.length)} ردیف</Badge>}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-brand-900/8 text-brand-900/55 dark:border-brand-300/10 dark:text-brand-300">
                {['تاریخ', 'ساعت', 'نوع', 'حجم', 'وضعیت', 'عملیات'].map((header) => (
                  <th key={header} className="whitespace-nowrap px-4 py-3 text-right text-xs font-semibold">{header}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {history.map((backup) => (
                <tr key={backup.id} className="border-b border-brand-900/5 transition-colors hover:bg-cream-50 dark:border-brand-300/5 dark:hover:bg-brand-300/5">
                  <td className="whitespace-nowrap px-4 py-3 font-medium text-brand-900 dark:text-cream-100">{backup.date}</td>
                  <td className="px-4 py-3 text-brand-900/70 dark:text-brand-300">{backup.time}</td>
                  <td className="px-4 py-3 text-brand-900/70 dark:text-brand-300">{backup.type}</td>
                  <td className="px-4 py-3 text-brand-900/70 dark:text-brand-300">{backup.size}</td>
                  <td className="px-4 py-3">
                    {backup.status === 'success'
                      ? <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 dark:text-brand-300"><CheckCircle size={14} /> موفق</span>
                      : <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600"><AlertTriangle size={14} /> ناموفق</span>}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <button onClick={() => setDetail(backup)} title="جزئیات" aria-label="جزئیات نسخه" className="rounded-lg p-1.5 text-brand-700/70 hover:bg-brand-900/6 dark:text-brand-300"><FileJson size={16} /></button>
                      <button onClick={() => downloadLocalMeta(backup)} title="دانلود شناسنامه" aria-label="دانلود شناسنامه" className="rounded-lg p-1.5 text-brand-700/70 hover:bg-brand-900/6 dark:text-brand-300"><Download size={16} /></button>
                      <button onClick={() => removeRow(backup)} title="حذف از این مرورگر" aria-label="حذف ردیف" className="rounded-lg p-1.5 text-brand-700/70 hover:bg-red-50 hover:text-red-600 dark:text-brand-300"><Trash2 size={16} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {history.length === 0 && (
            <EmptyState
              icon={<Server size={22} />}
              title="تاریخچه‌ای در این مرورگر ثبت نشده است"
              description="پس از ساخت نسخه پشتیبان روی سرور، ردیف آن در همین جدول ثبت می‌شود."
            />
          )}
        </div>
      </Card>

      {/* ویزارد بازیابی: مرحله ۱ بررسی، مرحله ۲ تأیید صریح */}
      <Modal
        open={serverRestore !== null}
        title={restoreStep === 1 ? 'بازیابی نسخه پشتیبان — مرحله ۱ از ۲' : 'تأیید نهایی بازیابی — مرحله ۲ از ۲'}
        subtitle="این عملیات داده‌های جاری بخش‌های موجود در نسخه را جایگزین می‌کند"
        onClose={closeRestore}
      >
        {restoreStep === 1 ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-gold-600/30 bg-gold-300/15 p-4 text-sm text-brand-900 dark:border-gold-500/25 dark:bg-gold-500/10 dark:text-gold-300">
              <p className="flex items-center gap-2 font-semibold"><AlertTriangle size={16} /> پیش از ادامه بخوانید</p>
              <ul className="mt-2 list-inside list-disc space-y-1 text-xs leading-6">
                <li>نسخه: «{serverRestore?.label}» با {faNum(serverRestore?.records ?? 0)} رکورد</li>
                <li>تاریخ ایجاد: {serverRestore ? new Date(serverRestore.created_at).toLocaleString('fa-IR') : '—'}</li>
                <li>رکوردهای فعلی بخش‌های موجود در نسخه با داده نسخه جایگزین می‌شوند.</li>
                <li>عملیات در گزارش رویدادها با نام کاربر ثبت می‌شود.</li>
              </ul>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button onClick={() => setRestoreStep(2)} className={`${primaryButtonClass} flex-1`}>ادامه به مرحله تأیید</button>
              <button onClick={closeRestore} className={secondaryButtonClass}>انصراف</button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <Field label="برای تأیید، عبارت RESTORE را وارد کنید" required>
              <input dir="ltr" value={restoreWord} onChange={(event) => setRestoreWord(event.target.value)} className={inputClass} placeholder="RESTORE" autoComplete="off" />
            </Field>
            <label className="flex items-start gap-2 rounded-xl border border-brand-900/10 p-3 text-xs leading-6 text-brand-900/75 dark:border-brand-300/15 dark:text-brand-300">
              <input type="checkbox" checked={restoreAck} onChange={(event) => setRestoreAck(event.target.checked)} className="mt-1" />
              می‌دانم داده‌های جاری بخش‌های موجود در این نسخه جایگزین می‌شوند و این عمل بدون نسخه پشتیبان جدید قابل بازگشت نیست.
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={() => void restoreServer()}
                disabled={restoreWord.trim().toUpperCase() !== 'RESTORE' || !restoreAck || restoring}
                className={`${primaryButtonClass} flex-1 disabled:cursor-not-allowed disabled:opacity-45`}
              >
                <RotateCcw size={16} /> {restoring ? 'در حال بازیابی...' : 'تأیید نهایی و بازیابی'}
              </button>
              <button onClick={() => setRestoreStep(1)} className={secondaryButtonClass}>بازگشت</button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={detail !== null} title="جزئیات نسخه پشتیبان" subtitle="ردیف ثبت‌شده در تاریخچه این مرورگر" onClose={() => setDetail(null)}>
        <dl className="grid grid-cols-2 gap-3 text-xs">
          {[
            ['شناسه', detail?.id], ['تاریخ', detail?.date], ['ساعت', detail?.time], ['نوع', detail?.type], ['حجم', detail?.size], ['وضعیت', detail?.status === 'success' ? 'موفق' : 'ناموفق'],
          ].map(([label, value]) => (
            <div key={String(label)} className="rounded-xl bg-brand-900/4 p-3 dark:bg-brand-300/8">
              <dt className="text-[11px] text-brand-900/50 dark:text-brand-300">{label}</dt>
              <dd className="mt-1 break-all font-semibold text-brand-900 dark:text-cream-50" dir="auto">{value || '—'}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-4 flex justify-end">
          <button onClick={() => setDetail(null)} className={secondaryButtonClass}>بستن</button>
        </div>
      </Modal>

      <Modal open={configOpen} title="سیاست نگهداری پشتیبان" subtitle="پیش‌نویس سیاست؛ اجرای خودکار نیازمند زمان‌بند سرور است" onClose={() => setConfigOpen(false)}>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="ساعت اجرا">
              <input type="time" value={draft.time} onChange={(event) => setDraft({ ...draft, time: event.target.value })} className={inputClass} />
            </Field>
            <Field label="تعداد نسخه نگهداری">
              <input type="number" min={1} max={365} value={draft.keep} onChange={(event) => setDraft({ ...draft, keep: Number(event.target.value) })} className={inputClass} />
            </Field>
            <Field label="نوع بکاپ">
              <select value={draft.type} onChange={(event) => setDraft({ ...draft, type: event.target.value })} className={inputClass}>
                <option value="کامل">کامل</option>
                <option value="افزایشی">افزایشی</option>
                <option value="تفاضلی">تفاضلی</option>
              </select>
            </Field>
            <Field label="رسانه ذخیره">
              <select value={draft.media} onChange={(event) => setDraft({ ...draft, media: event.target.value })} className={inputClass}>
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
