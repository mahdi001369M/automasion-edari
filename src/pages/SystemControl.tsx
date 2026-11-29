import { useCallback, useEffect, useState } from 'react';
import { Card, EmptyState, StatCard } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { api, type Kpis } from '../lib/api';
import { faNum } from '../lib/ui';
import { Activity, AlertTriangle, BrainCircuit, CheckCircle2, Database, HardDrive, RefreshCw, ServerCog, ShieldCheck, Users, XCircle } from 'lucide-react';

type Health = NonNullable<Kpis['health']>;

export function SystemControl() {
  const [health, setHealth] = useState<Health | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatedAt, setUpdatedAt] = useState('');
  const [toast, setToast] = useState('');

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(''), 3200);
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.kpis();
      setHealth(data.health ?? null);
      setUpdatedAt(new Date().toLocaleTimeString('fa-IR'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'دریافت وضعیت سامانه ناموفق بود');
      setHealth(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const components = [
    {
      id: 'worker',
      name: 'سرویس API (Cloudflare Worker)',
      description: 'پاسخ‌دهی به درخواست‌های سامانه',
      ok: !!health && health.db !== 'error',
      icon: ServerCog,
    },
    {
      id: 'd1',
      name: 'پایگاه داده D1',
      description: 'ذخیره‌سازی رکوردها، کاربران و رویدادها',
      ok: health?.db === 'ok',
      icon: Database,
    },
    {
      id: 'r2',
      name: 'فضای فایل R2',
      description: 'پیوست‌ها و نسخه‌های پشتیبان',
      ok: health?.storage === 'available',
      icon: HardDrive,
    },
    {
      id: 'ai',
      name: 'دستیار هوش مصنوعی',
      description: 'کلید سرویس در محیط سرور تنظیم شده است',
      ok: health?.ai === 'configured',
      icon: BrainCircuit,
    },
    {
      id: 'backup',
      name: 'پشتیبان‌گیری',
      description: 'وجود نسخه پشتیبان ثبت‌شده',
      ok: !!health?.lastBackupAt,
      icon: ShieldCheck,
    },
  ];

  const alerts: { id: string; text: string; tone: 'warning' | 'danger' }[] = [];
  if (health?.db === 'error') alerts.push({ id: 'db', text: 'پایگاه داده D1 پاسخ نمی‌دهد؛ ثبت و خواندن اطلاعات مختل است.', tone: 'danger' });
  if (health && health.storage !== 'available') alerts.push({ id: 'storage', text: 'فضای فایل R2 فعال نیست؛ بارگذاری پیوست و پشتیبان‌گیری ممکن نیست.', tone: 'warning' });
  if (health && health.ai !== 'configured') alerts.push({ id: 'ai', text: 'کلید AI_API_KEY در محیط سرور تنظیم نشده است؛ دستیار هوشمند پاسخ نمی‌دهد.', tone: 'warning' });
  if (health && !health.lastBackupAt) alerts.push({ id: 'backup', text: 'هیچ نسخه پشتیبانی ثبت نشده است؛ سیاست 3-2-1-1-0 رعایت نمی‌شود.', tone: 'warning' });
  if (health && health.activeSessions === 0) alerts.push({ id: 'sessions', text: 'هیچ نشست فعالی وجود ندارد؛ در صورت انتظار کاربران، وضعیت نشست‌ها را بررسی کنید.', tone: 'warning' });

  return (
    <div className="animate-fadeIn space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-brand-900 sm:text-2xl dark:text-cream-50">مرکز کنترل و مانیتورینگ سامانه</h1>
          <p className="mt-1 text-xs text-brand-900/55 sm:text-sm dark:text-brand-300">
            وضعیت واقعی زیرساخت — {updatedAt ? `آخرین بررسی ${updatedAt}` : 'در حال بررسی'}
          </p>
        </div>
        <Button variant="gold" icon={<RefreshCw size={15} className={loading ? 'animate-spin' : ''} />} onClick={() => void load()} loading={loading}>
          بررسی مجدد وضعیت
        </Button>
      </div>

      {toast && <div role="status" className="rounded-xl border border-brand-600/25 bg-brand-600/8 px-4 py-3 text-sm text-brand-800 dark:text-brand-300">{toast}</div>}
      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-500/25 bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
          <span className="flex items-center gap-2"><AlertTriangle size={16} /> {error}</span>
          <button onClick={() => void load()} className="text-xs font-semibold underline">تلاش دوباره</button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard title="زمان پاسخ پایگاه داده" value={`${faNum(health?.responseMs ?? 0)} ms`} icon={<Activity size={20} />} color={health?.db === 'ok' ? 'emerald' : 'red'} loading={loading} />
        <StatCard title="رکوردهای فعال" value={faNum(health?.records ?? 0)} icon={<Database size={20} />} color="brand" loading={loading} />
        <StatCard title="حساب‌های فعال" value={faNum(health?.activeAccounts ?? 0)} icon={<Users size={20} />} color="gold" loading={loading} />
        <StatCard title="نشست‌های فعال" value={faNum(health?.activeSessions ?? 0)} icon={<ShieldCheck size={20} />} color="blue" loading={loading} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="اجزای سامانه" subtitle="وضعیت خوانده‌شده از سرور (فقط خواندنی)">
          {loading ? (
            <div className="space-y-2">{Array.from({ length: 5 }).map((_, index) => <div key={index} className="skeleton h-14 w-full" />)}</div>
          ) : !health ? (
            <EmptyState icon={<ServerCog size={22} />} title="وضعیت در دسترس نیست" description="پس از برقراری ارتباط با سرور دوباره بررسی کنید." />
          ) : (
            <ul className="space-y-2">
              {components.map((component) => (
                <li key={component.id} className="flex items-center justify-between gap-3 rounded-xl border border-brand-900/8 px-3 py-2.5 dark:border-brand-300/10">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <component.icon size={17} className="shrink-0 text-brand-700 dark:text-brand-300" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-brand-900 dark:text-cream-50">{component.name}</p>
                      <p className="truncate text-[11px] text-brand-900/50 dark:text-brand-300">{component.description}</p>
                    </div>
                  </div>
                  <Badge variant={component.ok ? 'emerald' : 'orange'} dot>{component.ok ? 'سالم' : 'نیازمند بررسی'}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="هشدارهای سامانه" subtitle={alerts.length ? `${faNum(alerts.length)} مورد نیازمند اقدام` : 'هشدار فعالی وجود ندارد'}>
          {loading ? (
            <div className="space-y-2">{Array.from({ length: 3 }).map((_, index) => <div key={index} className="skeleton h-12 w-full" />)}</div>
          ) : alerts.length === 0 ? (
            <EmptyState icon={<CheckCircle2 size={22} />} title="همه اجزا سالم هستند" description="هیچ نقص پیکربندی یا قطعی مشاهده نشد." />
          ) : (
            <ul className="space-y-2">
              {alerts.map((alert) => (
                <li key={alert.id} className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs ${alert.tone === 'danger' ? 'border-red-500/25 bg-red-50 dark:bg-red-500/10' : 'border-gold-600/25 bg-gold-300/15 dark:bg-gold-500/8'}`}>
                  {alert.tone === 'danger' ? <XCircle size={15} className="mt-0.5 shrink-0 text-red-600" /> : <AlertTriangle size={15} className="mt-0.5 shrink-0 text-gold-600" />}
                  <span className="leading-6 text-brand-900 dark:text-cream-100">{alert.text}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card title="اطلاعات پیکربندی" subtitle="مقادیر خوانده‌شده از سرور؛ هیچ متریک ساختگی نمایش داده نمی‌شود">
        <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'وضعیت پایگاه داده', value: health ? (health.db === 'ok' ? 'متصل' : 'قطع') : '—' },
            { label: 'فضای فایل', value: health ? (health.storage === 'available' ? 'فعال' : 'غیرفعال') : '—' },
            { label: 'دستیار هوشمند', value: health ? (health.ai === 'configured' ? 'پیکربندی‌شده' : 'بدون کلید') : '—' },
            { label: 'نسخه‌های پشتیبان', value: health ? faNum(health.backups) : '—' },
            { label: 'آخرین پشتیبان', value: health?.lastBackupAt ? new Date(health.lastBackupAt).toLocaleString('fa-IR') : 'ندارد' },
            { label: 'زمان بررسی', value: health ? new Date(health.checkedAt).toLocaleString('fa-IR') : '—' },
            { label: 'رکوردها', value: health ? faNum(health.records) : '—' },
            { label: 'حساب‌های فعال', value: health ? faNum(health.activeAccounts) : '—' },
          ].map((item) => (
            <div key={item.label} className="rounded-xl bg-brand-900/4 p-3 dark:bg-brand-300/8">
              <dt className="text-[11px] text-brand-900/50 dark:text-brand-300">{item.label}</dt>
              <dd className="mt-1 font-semibold text-brand-900 dark:text-cream-50">{item.value}</dd>
            </div>
          ))}
        </dl>
        <Button className="mt-4" variant="secondary" size="sm" onClick={() => notify('وضعیت نمایش‌داده‌شده از سرور خوانده شده و در آخرین بررسی به‌روز است.')}>
          راهنمای این صفحه
        </Button>
      </Card>
    </div>
  );
}
