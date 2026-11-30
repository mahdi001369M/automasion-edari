import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  Activity, AlertTriangle, ArrowUpRight, Building2, Coffee, FileSignature, Landmark,
  Mail, ShieldAlert, Sparkles, Sprout, Timer, Users, Wallet,
} from 'lucide-react';
import { Card, EmptyState, StatCard } from '../components/ui/Card';
import { Badge, DemoBadge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { useApp } from '../context/AppContext';
import { api, type Kpis } from '../lib/api';
import { faNum, todayFa } from '../lib/ui';
import { enterpriseModules } from '../data/enterpriseModules';

const divisions = [
  { id: 'agri', name: 'بخش کشاورزی', note: 'مزارع، آبیاری و تأمین علوفه', icon: Sprout },
  { id: 'livestock', name: 'بخش دامپروری', note: 'دام شیری و پرواربندی', icon: Coffee },
];

export function CEODashboard() {
  const { factories, setSelectedFactory } = useApp();
  const navigate = useNavigate();
  const [kpis, setKpis] = useState<Kpis | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setKpis(await api.kpis());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'دریافت شاخص‌های هلدینگ ناموفق بود');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const total = kpis?.total;
  const chartData = (kpis?.byCompany ?? []).map((row) => ({
    name: factories.find((factory) => factory.id === row.company)?.name.replace('کارخانه ', '') ?? row.company,
    letters: row.letters,
    employees: row.employees,
    contracts: row.contracts,
  }));

  const alerts = [
    ...(kpis?.contractsExpiring ?? []).slice(0, 3).map((contract) => ({
      id: `c-${contract.id}`,
      title: `قرارداد ${contract.counterparty || contract.number} نزدیک پایان است`,
      detail: `تاریخ پایان ${contract.endDate}`,
      tone: 'orange' as const,
    })),
    ...(kpis?.overdueList ?? []).slice(0, 3).map((task) => ({
      id: `t-${task.id}`,
      title: `وظیفهٔ عقب‌افتاده: ${task.subject}`,
      detail: `مرحله ${task.step} · سطح ${faNum(task.level)}`,
      tone: 'red' as const,
    })),
  ];

  const groups = [
    { title: 'مکاتبات', value: total?.letters, icon: Mail, to: '/letters', tone: 'brand' as const },
    { title: 'کارکنان', value: total?.employees, icon: Users, to: '/hr', tone: 'emerald' as const },
    { title: 'قراردادها', value: total?.contracts, icon: FileSignature, to: '/contracts', tone: 'gold' as const },
    { title: 'دارایی‌ها', value: total?.assets, icon: Wallet, to: '/assets', tone: 'blue' as const },
  ];

  return (
    <div className="animate-fadeIn space-y-5">
      <div className="gg-card relative overflow-hidden bg-gradient-to-l from-brand-950 via-brand-900 to-brand-700 p-6 text-cream-50">
        <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold tracking-widest text-gold-300">داشبورد هوشمند مدیرعامل</p>
            <h1 className="mt-1 text-2xl font-extrabold">نمای تجمیعی GOLDEN GROUP</h1>
            <p className="mt-1.5 max-w-2xl text-xs leading-6 text-brand-300">
              اعداد این صفحه از پایگاه‌دادهٔ مرکزی خوانده می‌شوند (مکاتبات، پرسنل، قرارداد، دارایی، وظایف). تحلیل‌های پیشنهادی دستیار با برچسب «داده آزمایشی» مشخص شده‌اند.
            </p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <Badge variant="gold">{todayFa()}</Badge>
            <Button variant="secondary" size="sm" onClick={() => void load()} loading={loading}>به‌روزرسانی</Button>
          </div>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-500/25 bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">{error}</div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {groups.map((group) => (
          <StatCard
            key={group.title}
            title={`کل ${group.title}`}
            value={faNum(group.value ?? 0)}
            icon={<group.icon size={20} />}
            color={group.tone}
            to={group.to}
            loading={loading}
          />
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard title="وظایف در انتظار" value={faNum(total?.pendingTasks ?? 0)} icon={<Activity size={20} />} color="orange" to="/tasks" loading={loading} />
        <StatCard title="عقب‌افتاده" value={faNum(total?.overdueTasks ?? 0)} icon={<AlertTriangle size={20} />} color={total?.overdueTasks ? 'red' : 'emerald'} to="/tasks" loading={loading} />
        <StatCard title="میانگین زمان تصمیم" value={`${faNum(total?.avgDecisionHours ?? 0)} ساعت`} icon={<Timer size={20} />} color="purple" loading={loading} />
        <StatCard title="نرخ تأخیر گردش کار" value={`${faNum(total?.delayRate ?? 0)}٪`} icon={<ShieldAlert size={20} />} color={total?.delayRate && total.delayRate > 20 ? 'red' : 'blue'} to="/analytics" loading={loading} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2" title="مقایسهٔ سه کارخانه" subtitle="داده‌های واقعی ثبت‌شده در پایگاه‌دادهٔ مرکزی">
          {loading ? (
            <div className="skeleton h-72 w-full" />
          ) : chartData.length === 0 ? (
            <EmptyState icon={<Building2 size={22} />} title="داده‌ای برای مقایسه نیست" />
          ) : (
            <div className="h-72 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--gg-border)" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--gg-chart-1)' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--gg-chart-1)' }} axisLine={false} tickLine={false} width={30} />
                  <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12, textAlign: 'right' }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="letters" name="نامه" fill="var(--gg-chart-1)" radius={[6, 6, 0, 0]} maxBarSize={26} />
                  <Bar dataKey="employees" name="کارمند" fill="var(--gg-chart-2)" radius={[6, 6, 0, 0]} maxBarSize={26} />
                  <Bar dataKey="contracts" name="قرارداد" fill="var(--gg-chart-3)" radius={[6, 6, 0, 0]} maxBarSize={26} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card title="هشدارهای عملیاتی" subtitle="استخراج‌شده از دادهٔ واقعی سامانه" action={<Badge variant={alerts.length ? 'orange' : 'emerald'}>{faNum(alerts.length)} مورد</Badge>}>
          {alerts.length === 0 ? (
            <EmptyState icon={<Activity size={22} />} title="هشدار فعالی نیست" description="قرارداد نزدیک پایان یا وظیفهٔ عقب‌افتاده‌ای ثبت نشده است." />
          ) : (
            <ul className="space-y-2">
              {alerts.map((alert) => (
                <li key={alert.id} className="rounded-xl border border-brand-900/8 px-3 py-2 dark:border-brand-300/10">
                  <p className="text-xs font-semibold leading-5 text-brand-900 dark:text-cream-50">{alert.title}</p>
                  <p className="mt-0.5 text-[11px] text-brand-900/55 dark:text-brand-300">{alert.detail}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="کارخانه‌ها — داشبورد مستقل" subtitle="برای دیدن نمای هر کارخانه، آن را انتخاب کنید">
          <ul className="space-y-2">
            {factories.map((factory) => {
              const row = kpis?.byCompany.find((item) => item.company === factory.id);
              return (
                <li key={factory.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand-900/8 px-3 py-2.5 dark:border-brand-300/10">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-brand-900 dark:text-cream-50">{factory.name}</p>
                    <p className="mt-0.5 text-[11px] text-brand-900/55 dark:text-brand-300">
                      {faNum(row?.letters ?? 0)} نامه · {faNum(row?.employees ?? 0)} کارمند · {faNum(row?.assets ?? 0)} دارایی
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<ArrowUpRight size={14} />}
                    onClick={() => { setSelectedFactory(factory.id); navigate('/dashboard/factory'); }}
                  >
                    داشبورد
                  </Button>
                </li>
              );
            })}
            {divisions.map((division) => (
              <li key={division.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-brand-900/15 px-3 py-2.5 dark:border-brand-300/15">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 truncate text-xs font-bold text-brand-900 dark:text-cream-50">
                    <division.icon size={13} aria-hidden /> {division.name}
                    <Badge variant="slate">بخش</Badge>
                  </p>
                  <p className="mt-0.5 text-[11px] text-brand-900/55 dark:text-brand-300">{division.note}</p>
                </div>
                <Badge variant="orange">داشبورد مستقل ندارد</Badge>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[11px] leading-5 text-brand-900/50 dark:text-brand-300">
            داشبورد مستقل برای بخش کشاورزی و دامپروری هنوز ساخته نشده است؛ اعداد آن‌ها در بودجه و پروژه‌ها به‌صورت مجموعه‌های مستقل ثبت می‌شود.
          </p>
        </Card>

        <Card title="تحلیل پیشنهادی دستیار مدیرعامل" subtitle="محتوای نمایشی — به مدل هوش مصنوعی ارسال نشده" action={<DemoBadge />}>
          <div className="mb-3 flex items-center gap-2 rounded-xl bg-gold-500/10 px-3 py-2 text-[11px] text-brand-900/70 dark:text-brand-300">
            <Sparkles size={14} className="text-gold-600" aria-hidden />
            این بخش نمونهٔ قالب گزارش است؛ برای تحلیل واقعی از «مرکز هوش مصنوعی» استفاده کنید.
          </div>
          <ul className="space-y-2 text-xs leading-6 text-brand-900/75 dark:text-brand-300">
            <li>• پیش‌بینی هزینهٔ مواد اولیه بر پایهٔ روند سه ماه گذشته (نیازمند اتصال مدل پیش‌بینی).</li>
            <li>• پیشنهاد تجمیع سفارش‌های خرید سه کارخانه برای کاهش قیمت (نیازمند دادهٔ سفارش‌ها).</li>
            <li>• بررسی تأخیر پروژهٔ «{enterpriseModules.find((module) => module.id === 'projects')?.title ?? 'پروژه‌ها'}» و اثر آن بر بودجه.</li>
          </ul>
          <Link to="/ai/hub" className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-brand-700 hover:underline dark:text-gold-300">
            رفتن به مرکز هوش مصنوعی <ArrowUpRight size={13} aria-hidden />
          </Link>
        </Card>
      </div>

      <Card title="ماژول‌های سازمانی" subtitle="۱۸ ماژول خواسته‌شده؛ وضعیت هر یک در صفحهٔ نقشه راه شفاف است">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {enterpriseModules.map((module) => (
            <Link
              key={module.id}
              to={module.path}
              className="flex items-center gap-2 rounded-xl border border-brand-900/8 px-3 py-2 text-xs font-medium text-brand-900 transition-colors hover:border-gold-500/50 hover:bg-cream-50 dark:border-brand-300/10 dark:text-cream-100 dark:hover:bg-brand-300/5"
            >
              <module.icon size={15} className="shrink-0 text-brand-600 dark:text-gold-300" aria-hidden />
              <span className="truncate">{module.title}</span>
            </Link>
          ))}
          <Link
            to="/roadmap"
            className="flex items-center gap-2 rounded-xl border border-dashed border-gold-500/60 px-3 py-2 text-xs font-bold text-brand-800 dark:text-gold-300"
          >
            <Landmark size={15} aria-hidden /> نقشه راه و وضعیت پیاده‌سازی
          </Link>
        </div>
      </Card>
    </div>
  );
}
