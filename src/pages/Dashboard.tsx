import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import {
  Activity, AlertTriangle, Building2, Calendar, CheckSquare, Clock, Database,
  FileSignature, FileText, Mail, Package, RefreshCw, ShieldCheck, ShoppingCart,
  Users, Wallet, ServerCog, Sparkles, ArrowLeft,
} from 'lucide-react';
import { Card, EmptyState, StatCard } from '../components/ui/Card';
import { Badge, DemoBadge, StatusBadge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { api, type Kpis } from '../lib/api';
import { useApp } from '../context/AppContext';
import { faNum, faToEn, todayFa } from '../lib/ui';

const CHART_COLORS = ['var(--gg-chart-1)', 'var(--gg-chart-2)', 'var(--gg-chart-3)', 'var(--gg-chart-4)', 'var(--gg-chart-5)', 'var(--gg-chart-6)'];

const STATUS_LABELS: Record<string, string> = {
  draft: 'پیش‌نویس', pending: 'در انتظار', 'in-review': 'در بررسی', approved: 'تأییدشده',
  rejected: 'ردشده', archived: 'بایگانی', registered: 'ثبت‌شده', sent: 'ارسالی', received: 'دریافتی',
};

const shortDate = (value?: string) => (value ? String(value).slice(0, 10) : '—');

export function Dashboard() {
  const { selectedFactory, factories, setSelectedFactory } = useApp();
  const [kpis, setKpis] = useState<Kpis | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [from, setFrom] = useState('');
  const [fromDraft, setFromDraft] = useState('');
  const [updatedAt, setUpdatedAt] = useState<string>('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.kpis({ from: from || undefined, company: selectedFactory });
      setKpis(data);
      setUpdatedAt(new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'دریافت آمار از سرور ناموفق بود');
    } finally {
      setLoading(false);
    }
  }, [from, selectedFactory]);

  useEffect(() => { void load(); }, [load]);

  const total = kpis?.total;
  const hasData = !!total && (total.letters + total.documents + total.contracts + total.employees + total.assets) > 0;

  const trend = kpis?.lettersTrend ?? [];
  const tasksChart = (kpis?.tasksByStatus ?? []).filter((row) => row.value > 0);
  const statusChart = (kpis?.lettersByStatus ?? []).filter((row) => row.value > 0);

  const factoryChart = useMemo(
    () => (kpis?.byCompany ?? []).map((row) => ({
      ...row,
      name: factories.find((factory) => factory.id === row.company)?.name ?? row.company,
    })),
    [kpis, factories],
  );

  const alerts = useMemo(() => {
    const list: { title: string; description: string; href: string; tone: 'red' | 'gold' }[] = [];
    for (const task of (kpis?.overdueList ?? []).slice(0, 4)) {
      list.push({
        title: `کار عقب‌افتاده: ${task.subject}`,
        description: `مرحله «${task.step}» — سطح هشدار ${faNum(task.level)}`,
        href: '/tasks',
        tone: 'red',
      });
    }
    if (kpis?.health?.db === 'error') {
      list.push({ title: 'پایگاه داده پاسخ نمی‌دهد', description: 'اتصال سامانه به D1 برقرار نیست.', href: '/system', tone: 'red' });
    }
    if (kpis?.health?.ai === 'not_configured') {
      list.push({ title: 'کلید هوش مصنوعی تنظیم نشده است', description: 'برای فعال‌شدن دستیار، کلید AI_API_KEY در سرور لازم است.', href: '/ai', tone: 'gold' });
    }
    if (kpis?.health && !kpis.health.lastBackupAt) {
      list.push({ title: 'نسخه پشتیبان ثبت نشده است', description: 'سیاست پشتیبان‌گیری 3-2-1-1-0 بدون نسخه فعال است.', href: '/backup', tone: 'gold' });
    }
    return list;
  }, [kpis]);

  const setPreset = (days: number | 'year' | 'all') => {
    if (days === 'all') { setFrom(''); setFromDraft(''); return; }
    if (days === 'year') {
      const year = faToEn(todayFa()).slice(0, 4);
      const value = `${year}/01/01`;
      setFrom(value);
      setFromDraft(value);
      return;
    }
    // تاریخ شمسی امروز منهای بازه، بر پایه تقویم محلی مرورگر
    const date = new Date();
    date.setDate(date.getDate() - days);
    const value = faToEn(date.toLocaleDateString('fa-IR')).replace(/-/g, '/');
    setFrom(value);
    setFromDraft(value);
  };

  return (
    <div className="animate-fadeIn space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-extrabold text-brand-900 sm:text-2xl dark:text-cream-50">
            داشبورد مدیریتی
            <Sparkles size={18} className="text-gold-500" aria-hidden />
          </h1>
          <p className="mt-1 text-xs text-brand-900/55 sm:text-sm dark:text-brand-300">
            تصویر زنده از گردش کار گروه — {todayFa()}
            {updatedAt && <span className="mr-2 text-[11px] text-brand-900/40 dark:text-brand-300/70">آخرین به‌روزرسانی {updatedAt}</span>}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <select
              value={selectedFactory}
              onChange={(event) => setSelectedFactory(event.target.value as typeof selectedFactory)}
              aria-label="فیلتر کارخانه"
              className="h-10 cursor-pointer rounded-xl border border-brand-900/12 bg-[color:var(--gg-card)] px-3 pl-8 text-sm text-brand-900 dark:border-brand-300/15 dark:bg-brand-900 dark:text-cream-50"
            >
              <option value="all">همه کارخانه‌ها</option>
              {factories.map((factory) => <option key={factory.id} value={factory.id}>{factory.name}</option>)}
            </select>
            <Building2 size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-brand-900/40" />
          </div>
          <form
            onSubmit={(event) => { event.preventDefault(); setFrom(fromDraft ? faToEn(fromDraft).replace(/-/g, '/') : ''); }}
            className="flex items-center gap-1"
          >
            <input
              value={fromDraft}
              onChange={(event) => setFromDraft(event.target.value)}
              placeholder="از تاریخ ۱۴۰۴/۰۱/۰۱"
              aria-label="فیلتر تاریخ شمسی"
              className="h-10 w-40 rounded-xl border border-brand-900/12 bg-[color:var(--gg-card)] px-3 text-sm text-brand-900 placeholder-brand-900/35 dark:border-brand-300/15 dark:bg-brand-900 dark:text-cream-50"
            />
            <Button type="submit" variant="secondary" size="md">اعمال</Button>
          </form>
          <Button variant="gold" icon={<RefreshCw size={15} className={loading ? 'animate-spin' : ''} />} onClick={() => void load()} loading={loading}>
            به‌روزرسانی
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        {[
          { label: 'همه زمان‌ها', value: 'all' as const },
          { label: '۳۰ روز گذشته', value: 30 },
          { label: '۹۰ روز گذشته', value: 90 },
          { label: 'سال جاری', value: 'year' as const },
        ].map((preset) => (
          <button
            key={String(preset.value)}
            onClick={() => setPreset(preset.value)}
            className="rounded-full border border-brand-900/12 bg-[color:var(--gg-card)]/70 px-3 py-1 font-medium text-brand-900/70 transition-colors hover:border-gold-500/50 hover:text-brand-900 dark:border-brand-300/15 dark:bg-brand-900/40 dark:text-brand-300"
          >
            {preset.label}
          </button>
        ))}
        {from && <Badge variant="gold">از {from}</Badge>}
      </div>

      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-500/25 bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
          <span>دریافت آمار از سرور ناموفق بود: {error}</span>
          <Button size="sm" variant="secondary" onClick={() => void load()}>تلاش دوباره</Button>
        </div>
      )}

      {!loading && !hasData && !error && (
        <div className="rounded-2xl border border-gold-600/30 bg-gold-300/20 px-4 py-3 dark:border-gold-500/25 dark:bg-gold-500/10">
          <div className="flex flex-wrap items-center gap-2 text-sm text-brand-900 dark:text-gold-300">
            <DemoBadge />
            اطلاعات واقعی سازمان در سرور ثبت نشده است؛ اعداد این داشبورد صفر است و هیچ آماری به‌صورت ساختگی نمایش داده نمی‌شود.
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <Link to="/letters" className="text-xs font-semibold text-brand-700 underline dark:text-gold-300">ثبت اولین نامه</Link>
            <Link to="/hr" className="text-xs font-semibold text-brand-700 underline dark:text-gold-300">افزودن کارکنان</Link>
            <Link to="/backup" className="text-xs font-semibold text-brand-700 underline dark:text-gold-300">پشتیبان‌گیری</Link>
          </div>
        </div>
      )}

      {/* کارت‌های آماری */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard title="نامه‌های ثبت‌شده" value={faNum(total?.letters ?? 0)} hint={`وارده ${faNum(total?.incoming ?? 0)} · صادره ${faNum(total?.outgoing ?? 0)}`} icon={<Mail size={20} />} color="brand" to="/letters" loading={loading} />
        <StatCard title="کارهای در انتظار تصمیم" value={faNum(total?.pendingTasks ?? 0)} hint={`تأخیردار ${faNum(total?.overdueTasks ?? 0)} · نرخ تأخیر ${faNum(total?.delayRate ?? 0)}٪`} icon={<CheckSquare size={20} />} color={total?.overdueTasks ? 'red' : 'emerald'} to="/tasks" loading={loading} />
        <StatCard title="میانگین زمان تصمیم" value={`${faNum(total?.avgDecisionHours ?? 0)} ساعت`} hint="بر پایه کارهای تصمیم‌گیری‌شده" icon={<Clock size={20} />} color="gold" to="/analytics" loading={loading} />
        <StatCard title="قراردادهای نزدیک پایان" value={faNum(total?.expiringContracts ?? 0)} hint={`از ${faNum(total?.contracts ?? 0)} قرارداد`} icon={<FileSignature size={20} />} color="orange" to="/contracts" loading={loading} />
        <StatCard title="کارکنان" value={faNum(total?.employees ?? 0)} icon={<Users size={20} />} color="emerald" to="/hr" loading={loading} />
        <StatCard title="اسناد بایگانی" value={faNum(total?.documents ?? 0)} icon={<FileText size={20} />} color="blue" to="/documents" loading={loading} />
        <StatCard title="درخواست خرید باز" value={faNum(total?.purchaseOpen ?? 0)} icon={<ShoppingCart size={20} />} color="purple" to="/procurement" loading={loading} />
        <StatCard title="اموال و تجهیزات" value={faNum(total?.assets ?? 0)} icon={<Package size={20} />} color="slate" to="/assets" loading={loading} />
      </div>

      {/* نمودارها */}
      <div className="grid gap-4 xl:grid-cols-3">
        <Card
          className="xl:col-span-2"
          title="روند گردش مکاتبات"
          subtitle={trend.length ? 'بر اساس تاریخ شمسی ثبت نامه‌ها' : 'داده‌ای برای نمایش وجود ندارد'}
          action={<Badge variant="brand">۸ دوره اخیر</Badge>}
        >
          {loading ? (
            <div className="skeleton h-64 w-full" />
          ) : trend.length === 0 ? (
            <EmptyState icon={<Activity size={22} />} title="نبود اطلاعات" description="تا زمانی که نامه‌ای با تاریخ شمسی ثبت نشود، نمودار روند خالی است." action={<Link to="/letters" className="text-xs font-semibold text-brand-700 underline dark:text-gold-300">ثبت نامه</Link>} />
          ) : (
            <div className="h-64 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trend} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="ggIncoming" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--gg-chart-1)" stopOpacity={0.45} />
                      <stop offset="100%" stopColor="var(--gg-chart-1)" stopOpacity={0.03} />
                    </linearGradient>
                    <linearGradient id="ggOutgoing" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--gg-chart-2)" stopOpacity={0.4} />
                      <stop offset="100%" stopColor="var(--gg-chart-2)" stopOpacity={0.03} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--gg-border)" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--gg-chart-1)' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--gg-chart-1)' }} axisLine={false} tickLine={false} width={28} />
                  <Tooltip
                    contentStyle={{ borderRadius: 12, border: '1px solid rgba(35,55,39,.12)', fontSize: 12, textAlign: 'right' }}
                    labelStyle={{ color: 'var(--gg-chart-3)', fontWeight: 700 }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Area type="monotone" dataKey="incoming" name="وارده" stroke="var(--gg-chart-1)" strokeWidth={2} fill="url(#ggIncoming)" />
                  <Area type="monotone" dataKey="outgoing" name="صادره" stroke="var(--gg-chart-2)" strokeWidth={2} fill="url(#ggOutgoing)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card title="وضعیت وظایف" subtitle="تفکیک بر اساس وضعیت ثبت‌شده">
          {loading ? (
            <div className="skeleton h-64 w-full" />
          ) : tasksChart.length === 0 ? (
            <EmptyState icon={<CheckSquare size={22} />} title="نبود اطلاعات" description="وظیفه‌ای ثبت نشده است." />
          ) : (
            <div className="h-64 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={tasksChart} dataKey="value" nameKey="name" innerRadius={52} outerRadius={82} paddingAngle={3} stroke="none">
                    {tasksChart.map((entry, index) => <Cell key={entry.name} fill={CHART_COLORS[index % CHART_COLORS.length]} />)}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12, textAlign: 'right' }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2" title="مقایسه کارخانه‌ها" subtitle="نامه، قرارداد و دارایی ثبت‌شده در هر مجموعه">
          {loading ? (
            <div className="skeleton h-60 w-full" />
          ) : factoryChart.length === 0 ? (
            <EmptyState icon={<Building2 size={22} />} title="نبود اطلاعات" />
          ) : (
            <div className="h-60 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={factoryChart} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--gg-border)" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--gg-chart-1)' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--gg-chart-1)' }} axisLine={false} tickLine={false} width={28} />
                  <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12, textAlign: 'right' }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="letters" name="نامه" fill="var(--gg-chart-1)" radius={[6, 6, 0, 0]} maxBarSize={34} />
                  <Bar dataKey="contracts" name="قرارداد" fill="var(--gg-chart-2)" radius={[6, 6, 0, 0]} maxBarSize={34} />
                  <Bar dataKey="assets" name="دارایی" fill="#a9c2ae" radius={[6, 6, 0, 0]} maxBarSize={34} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card title="وضعیت مکاتبات" subtitle="تفکیک نامه‌ها بر اساس وضعیت">
          {loading ? (
            <div className="skeleton h-48 w-full" />
          ) : statusChart.length === 0 ? (
            <EmptyState icon={<Mail size={22} />} title="نبود اطلاعات" />
          ) : (
            <ul className="space-y-2.5">
              {statusChart.map((row) => {
                const max = Math.max(...statusChart.map((item) => item.value));
                return (
                  <li key={row.name}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-medium text-brand-900 dark:text-cream-100">{STATUS_LABELS[row.name] ?? row.name}</span>
                      <span className="tabular text-brand-900/55 dark:text-brand-300">{faNum(row.value)}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-brand-900/8 dark:bg-brand-300/10">
                      <div className="h-full rounded-full bg-gradient-to-l from-brand-700 to-brand-500" style={{ width: `${Math.round((row.value / max) * 100)}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      {/* سه ستون اطلاعاتی */}
      <div className="grid gap-4 xl:grid-cols-3">
        <Card title="هشدارهای مهم" subtitle="موارد نیازمند اقدام فوری" action={<Badge variant={alerts.some((item) => item.tone === 'red') ? 'red' : 'gold'}>{faNum(alerts.length)} مورد</Badge>}>
          {loading ? (
            <div className="space-y-2">{Array.from({ length: 3 }).map((_, index) => <div key={index} className="skeleton h-14 w-full" />)}</div>
          ) : alerts.length === 0 ? (
            <EmptyState icon={<ShieldCheck size={22} />} title="هشدار فعالی نیست" description="کار عقب‌افتاده یا نقص پیکربندی ثبت نشده است." />
          ) : (
            <ul className="space-y-2">
              {alerts.map((alert, index) => (
                <li key={index}>
                  <Link to={alert.href} className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 transition-colors ${alert.tone === 'red' ? 'border-red-500/20 bg-red-50/70 hover:border-red-500/40 dark:bg-red-500/8' : 'border-gold-600/25 bg-gold-300/15 hover:border-gold-600/45 dark:bg-gold-500/8'}`}>
                    <AlertTriangle size={15} className={`mt-0.5 shrink-0 ${alert.tone === 'red' ? 'text-red-600' : 'text-gold-600'}`} />
                    <span className="min-w-0">
                      <span className="block text-xs font-semibold text-brand-900 dark:text-cream-50">{alert.title}</span>
                      <span className="mt-0.5 block text-[11px] text-brand-900/55 dark:text-brand-300">{alert.description}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="جلسات پیش‌رو" subtitle="نزدیک‌ترین جلسات ثبت‌شده" action={<Link to="/meetings" className="text-[11px] font-semibold text-brand-700 hover:underline dark:text-gold-300">همه</Link>}>
          {loading ? (
            <div className="space-y-2">{Array.from({ length: 3 }).map((_, index) => <div key={index} className="skeleton h-12 w-full" />)}</div>
          ) : (kpis?.meetingsUpcoming ?? []).length === 0 ? (
            <EmptyState icon={<Calendar size={22} />} title="نبود اطلاعات" description="جلسه‌ای ثبت نشده است." />
          ) : (
            <ul className="divide-y divide-brand-900/8 dark:divide-brand-300/10">
              {(kpis?.meetingsUpcoming ?? []).map((meeting) => (
                <li key={meeting.id} className="flex items-center justify-between gap-2 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-brand-900 dark:text-cream-50">{meeting.title}</p>
                    <p className="mt-0.5 text-[11px] text-brand-900/50 dark:text-brand-300">{shortDate(meeting.date)} {meeting.time && `· ${meeting.time}`}</p>
                  </div>
                  <StatusBadge status={meeting.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="قراردادهای در حال انقضا" subtitle="بر اساس تاریخ پایان ثبت‌شده" action={<Link to="/contracts" className="text-[11px] font-semibold text-brand-700 hover:underline dark:text-gold-300">همه</Link>}>
          {loading ? (
            <div className="space-y-2">{Array.from({ length: 3 }).map((_, index) => <div key={index} className="skeleton h-12 w-full" />)}</div>
          ) : (kpis?.contractsExpiring ?? []).length === 0 ? (
            <EmptyState icon={<FileSignature size={22} />} title="نبود اطلاعات" description="قراردادی با تاریخ پایان ثبت نشده است." />
          ) : (
            <ul className="divide-y divide-brand-900/8 dark:divide-brand-300/10">
              {(kpis?.contractsExpiring ?? []).map((contract) => (
                <li key={contract.id} className="flex items-center justify-between gap-2 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-brand-900 dark:text-cream-50">{contract.counterparty || contract.number}</p>
                    <p className="mt-0.5 text-[11px] text-brand-900/50 dark:text-brand-300">پایان: {shortDate(contract.endDate)}</p>
                  </div>
                  <StatusBadge status={contract.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2" title="آخرین فعالیت کاربران" subtitle="رویدادهای ثبت‌شده در گزارش حسابرسی" action={<Link to="/audit" className="text-[11px] font-semibold text-brand-700 hover:underline dark:text-gold-300">گزارش کامل</Link>}>
          {loading ? (
            <div className="space-y-2">{Array.from({ length: 4 }).map((_, index) => <div key={index} className="skeleton h-10 w-full" />)}</div>
          ) : (kpis?.recentActivity ?? []).length === 0 ? (
            <EmptyState icon={<Activity size={22} />} title="نبود اطلاعات" description="رویدادی برای نمایش وجود ندارد یا دسترسی به گزارش حسابرسی ندارید." />
          ) : (
            <ul className="divide-y divide-brand-900/8 dark:divide-brand-300/10">
              {(kpis?.recentActivity ?? []).map((row) => (
                <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-brand-900 dark:text-cream-50">{row.account_name} — {row.action}</p>
                    <p className="mt-0.5 truncate text-[11px] text-brand-900/50 dark:text-brand-300">{row.summary}</p>
                  </div>
                  <span className="tabular shrink-0 text-[10px] text-brand-900/40 dark:text-brand-300/70">{new Date(row.created_at).toLocaleString('fa-IR')}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="سلامت سامانه" subtitle="وضعیت واقعی زیرساخت" action={<Link to="/system" className="text-[11px] font-semibold text-brand-700 hover:underline dark:text-gold-300">جزئیات</Link>}>
          {loading ? (
            <div className="space-y-2">{Array.from({ length: 4 }).map((_, index) => <div key={index} className="skeleton h-10 w-full" />)}</div>
          ) : (
            <ul className="space-y-2.5 text-xs">
              <li className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-brand-900/65 dark:text-brand-300"><Database size={14} /> پایگاه داده</span>
                <Badge variant={kpis?.health?.db === 'ok' ? 'emerald' : 'red'} dot>{kpis?.health?.db === 'ok' ? 'سالم' : 'خطا'}</Badge>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-brand-900/65 dark:text-brand-300"><Activity size={14} /> زمان پاسخ</span>
                <span className="tabular font-semibold text-brand-900 dark:text-cream-50">{faNum(kpis?.health?.responseMs ?? 0)} ms</span>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-brand-900/65 dark:text-brand-300"><Wallet size={14} /> رکوردهای فعال</span>
                <span className="tabular font-semibold text-brand-900 dark:text-cream-50">{faNum(kpis?.health?.records ?? 0)}</span>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-brand-900/65 dark:text-brand-300"><Users size={14} /> نشست‌های فعال</span>
                <span className="tabular font-semibold text-brand-900 dark:text-cream-50">{faNum(kpis?.health?.activeSessions ?? 0)}</span>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-brand-900/65 dark:text-brand-300"><ServerCog size={14} /> فضای فایل</span>
                <Badge variant={kpis?.health?.storage === 'available' ? 'emerald' : 'slate'}>{kpis?.health?.storage === 'available' ? 'فعال' : 'غیرفعال'}</Badge>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-brand-900/65 dark:text-brand-300"><Sparkles size={14} /> هوش مصنوعی</span>
                <Badge variant={kpis?.health?.ai === 'configured' ? 'emerald' : 'gold'}>{kpis?.health?.ai === 'configured' ? 'پیکربندی‌شده' : 'بدون کلید'}</Badge>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-brand-900/65 dark:text-brand-300"><ShieldCheck size={14} /> آخرین پشتیبان</span>
                <span className="text-[11px] font-semibold text-brand-900 dark:text-cream-50">{kpis?.health?.lastBackupAt ? new Date(kpis.health.lastBackupAt).toLocaleDateString('fa-IR') : 'ندارد'}</span>
              </li>
            </ul>
          )}
          <Link to="/dashboard/factory" className="mt-4 flex items-center justify-between rounded-xl bg-brand-900/5 px-3 py-2 text-[11px] font-semibold text-brand-800 transition-colors hover:bg-brand-900/8 dark:bg-brand-300/10 dark:text-brand-300">
            مشاهده داشبورد کارخانه
            <ArrowLeft size={14} />
          </Link>
        </Card>
      </div>
    </div>
  );
}
