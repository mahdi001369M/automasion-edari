import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Building2, Calendar, CheckSquare, FileSignature, Mail, Package, RefreshCw, Users } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Card, EmptyState, StatCard } from '../components/ui/Card';
import { Badge, StatusBadge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { api, type Kpis } from '../lib/api';
import { faNum } from '../lib/ui';

export function FactoryDashboard() {
  const { selectedFactory, setSelectedFactory, factories } = useApp();
  const factoryId = selectedFactory === 'all' ? factories[0]?.id ?? 'golden' : selectedFactory;
  const activeFactory = factories.find((factory) => factory.id === factoryId) ?? factories[0];

  const [kpis, setKpis] = useState<Kpis | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setKpis(await api.kpis({ company: factoryId }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'دریافت اطلاعات کارخانه ناموفق بود');
    } finally {
      setLoading(false);
    }
  }, [factoryId]);

  useEffect(() => { void load(); }, [load]);

  const company = kpis?.byCompany.find((row) => row.company === factoryId);
  const chartData = [
    { name: 'نامه‌ها', value: company?.letters ?? 0 },
    { name: 'کارکنان', value: company?.employees ?? 0 },
    { name: 'قراردادها', value: company?.contracts ?? 0 },
    { name: 'دارایی‌ها', value: company?.assets ?? 0 },
  ];

  return (
    <div className="animate-fadeIn space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-brand-900 sm:text-2xl dark:text-cream-50">داشبورد کارخانه</h1>
          <p className="mt-1 text-xs text-brand-900/55 sm:text-sm dark:text-brand-300">
            نمای اختصاصی {activeFactory?.name ?? '—'} — فقط داده‌های همین مجموعه
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={factoryId}
            onChange={(event) => setSelectedFactory(event.target.value as typeof selectedFactory)}
            aria-label="انتخاب کارخانه"
            className="h-10 cursor-pointer rounded-xl border border-brand-900/12 bg-[color:var(--gg-card)] px-3 text-sm text-brand-900 dark:border-brand-300/15 dark:bg-brand-900 dark:text-cream-50"
          >
            {factories.map((factory) => <option key={factory.id} value={factory.id}>{factory.name}</option>)}
          </select>
          <Button variant="gold" icon={<RefreshCw size={15} className={loading ? 'animate-spin' : ''} />} onClick={() => void load()} loading={loading}>به‌روزرسانی</Button>
        </div>
      </div>

      <div className="gg-card flex flex-wrap items-center justify-between gap-4 bg-gradient-to-l from-brand-900 to-brand-700 p-5 text-cream-50">
        <div className="flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gold-500/20 text-gold-300"><Building2 size={24} /></div>
          <div>
            <p className="text-base font-extrabold">{activeFactory?.name}</p>
            <p className="text-[11px] text-brand-300" dir="ltr">{activeFactory?.nameEn}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge variant="gold">{faNum(company?.letters ?? 0)} نامه</Badge>
          <Badge variant="brand">{faNum(company?.employees ?? 0)} کارمند</Badge>
          <Badge variant="slate">{faNum(company?.contracts ?? 0)} قرارداد</Badge>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-500/25 bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard title="نامه‌های کارخانه" value={faNum(company?.letters ?? 0)} icon={<Mail size={20} />} color="brand" to="/letters" loading={loading} />
        <StatCard title="کارکنان" value={faNum(company?.employees ?? 0)} icon={<Users size={20} />} color="emerald" to="/hr" loading={loading} />
        <StatCard title="قراردادها" value={faNum(company?.contracts ?? 0)} icon={<FileSignature size={20} />} color="gold" to="/contracts" loading={loading} />
        <StatCard title="اموال و تجهیزات" value={faNum(company?.assets ?? 0)} icon={<Package size={20} />} color="orange" to="/assets" loading={loading} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="ترکیب داده‌های کارخانه" subtitle="تعداد رکوردهای ثبت‌شده در هر بخش">
          {loading ? (
            <div className="skeleton h-64 w-full" />
          ) : chartData.every((row) => row.value === 0) ? (
            <EmptyState icon={<Building2 size={22} />} title="نبود اطلاعات" description="برای این کارخانه هنوز رکوردی ثبت نشده است." />
          ) : (
            <div className="h-64 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--gg-border)" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--gg-chart-1)' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--gg-chart-1)' }} axisLine={false} tickLine={false} width={28} />
                  <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12, textAlign: 'right' }} />
                  <Bar dataKey="value" name="تعداد" fill="var(--gg-chart-1)" radius={[8, 8, 0, 0]} maxBarSize={46} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <div className="space-y-4">
          <Card title="وظایف در انتظار" subtitle="کارهای جاری گردش کار (کل گروه)" action={<Badge variant={kpis?.total.overdueTasks ? 'red' : 'emerald'}>{faNum(kpis?.overdueList.length ?? 0)} تأخیردار</Badge>}>
            {(kpis?.overdueList ?? []).length === 0 ? (
              <EmptyState icon={<CheckSquare size={22} />} title="کار عقب‌افتاده‌ای نیست" />
            ) : (
              <ul className="space-y-2">
                {(kpis?.overdueList ?? []).slice(0, 5).map((task) => (
                  <li key={task.id} className="rounded-xl border border-brand-900/8 px-3 py-2 text-xs dark:border-brand-300/10">
                    <p className="font-semibold text-brand-900 dark:text-cream-50">{task.subject}</p>
                    <p className="mt-0.5 text-[11px] text-brand-900/50 dark:text-brand-300">مرحله {task.step} · سطح {faNum(task.level)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="قراردادهای نزدیک پایان" action={<Link to="/contracts" className="text-[11px] font-semibold text-brand-700 hover:underline dark:text-gold-300">همه</Link>}>
            {(kpis?.contractsExpiring ?? []).length === 0 ? (
              <EmptyState icon={<Calendar size={22} />} title="نبود اطلاعات" />
            ) : (
              <ul className="divide-y divide-brand-900/8 dark:divide-brand-300/10">
                {(kpis?.contractsExpiring ?? []).slice(0, 4).map((contract) => (
                  <li key={contract.id} className="flex items-center justify-between gap-2 py-2 text-xs">
                    <span className="truncate font-semibold text-brand-900 dark:text-cream-50">{contract.counterparty || contract.number}</span>
                    <span className="flex shrink-0 items-center gap-2">
                      <span className="tabular text-[11px] text-brand-900/50 dark:text-brand-300">{contract.endDate}</span>
                      <StatusBadge status={contract.status} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
