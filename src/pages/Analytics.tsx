import { useCallback, useEffect, useMemo, useState } from 'react';
import { Card, EmptyState, StatCard, CardSkeleton } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Drawer, inputClass, secondaryButtonClass } from '../components/ui/Modal';
import { api, type Kpis } from '../lib/api';
import { enDigits, exportCsv, faNum, todayFa } from '../lib/ui';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { Activity, Timer, AlertTriangle, FileText, RefreshCw, Download, Building2, Search, Users } from 'lucide-react';

const factoryNames: Record<string, string> = { golden: 'طلایی', bamze: 'بامزه', dairy: 'لبنیات', agri: 'کشاورزی', livestock: 'دامپروری' };
const PIE_COLORS = ['var(--gg-chart-1)', 'var(--gg-chart-3)', 'var(--gg-chart-2)', 'var(--gg-chart-4)', 'var(--gg-chart-4)', 'var(--gg-chart-6)'];

type OverdueRow = Kpis['overdueList'][number];

export function Analytics() {
  const [kpis, setKpis] = useState<Kpis | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [appliedFrom, setAppliedFrom] = useState('');
  const [query, setQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<'all' | '1' | '2'>('all');
  const [detail, setDetail] = useState<OverdueRow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setKpis(await api.kpis(appliedFrom ? { from: appliedFrom } : {}));
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'دریافت شاخص‌ها ناموفق بود');
    } finally {
      setLoading(false);
    }
  }, [appliedFrom]);

  useEffect(() => { void load(); }, [load]);

  const exportReport = () => {
    if (!kpis) return;
    exportCsv(`kpi-${todayFa().replace(/\//g, '-')}`,
      ['شاخص', 'مقدار'],
      Object.entries(kpis.total).map(([key, value]) => [key, String(value)]),
    );
  };

  const filteredOverdue = useMemo(() => {
    const term = query.trim().toLowerCase();
    return (kpis?.overdueList ?? []).filter((row) => {
      if (levelFilter === '1' && row.level !== 1) return false;
      if (levelFilter === '2' && row.level < 2) return false;
      if (!term) return true;
      return [row.subject, row.step, row.assignee ?? ''].some((value) => String(value).toLowerCase().includes(term));
    });
  }, [kpis, query, levelFilter]);

  const cards = kpis ? [
    { title: 'نامه‌های ثبت‌شده', value: faNum(kpis.total.letters), icon: <FileText size={18} />, color: 'blue' as const },
    { title: 'در انتظار تأیید', value: faNum(kpis.total.pendingTasks), icon: <Timer size={18} />, color: 'orange' as const },
    { title: 'کارهای تأخیردار', value: faNum(kpis.total.overdueTasks), icon: <AlertTriangle size={18} />, color: 'red' as const },
    { title: 'میانگین زمان تصمیم', value: `${faNum(kpis.total.avgDecisionHours)} ساعت`, icon: <Activity size={18} />, color: 'emerald' as const },
    { title: 'نرخ تأخیر', value: `${faNum(kpis.total.delayRate)}٪`, icon: <Timer size={18} />, color: 'purple' as const },
    { title: 'کارکنان', value: faNum(kpis.total.employees), icon: <Users size={18} />, color: 'slate' as const },
  ] : [];

  const overdue = kpis?.overdueList ?? [];
  const byCompanyHasData = (kpis?.byCompany ?? []).some((row) => row.letters || row.employees || row.contracts || row.assets);

  return (
    <div className="animate-fadeIn space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-brand-900 sm:text-2xl dark:text-cream-50">تحلیل و شاخص‌های سازمانی</h1>
          <p className="mt-1 text-xs text-brand-900/55 sm:text-sm dark:text-brand-300">
            تصمیم‌گیری بر پایه داده واقعی پایگاه‌داده مرکزی{appliedFrom ? ` — از ${appliedFrom}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={exportReport} disabled={!kpis} className={`${secondaryButtonClass} disabled:opacity-50`}>
            <Download size={16} /> خروجی شاخص‌ها
          </button>
          <button onClick={() => void load()} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-brand-700 to-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-brand-900/20 transition-all hover:from-brand-800">
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} /> به‌روزرسانی
          </button>
        </div>
      </div>

      {error && <div role="alert" className="rounded-xl border border-red-500/25 bg-red-50 px-4 py-2.5 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">{error}</div>}

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        {cards.map((card) => (
          <StatCard key={card.title} title={card.title} value={card.value} icon={card.icon} color={card.color} loading={loading && !kpis} />
        ))}
      </div>

      {!kpis && loading && <CardSkeleton rows={4} />}

      {kpis && (
        <>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card title="مقایسه کارخانه‌ها" subtitle="نامه، کارمند، قرارداد و دارایی به تفکیک مجموعه">
              {byCompanyHasData ? (
                <>
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={kpis.byCompany.map((row) => ({ ...row, name: factoryNames[row.company] ?? row.company }))}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--gg-border)" vertical={false} />
                    <XAxis dataKey="name" reversed tickLine={false} tickMargin={8} tick={{ fontSize: 12, fill: 'var(--gg-text-muted)' }} axisLine={{ stroke: 'var(--gg-border)' }} />
                    <YAxis orientation="right" width={44} allowDecimals={false} domain={[0, 'dataMax']} tickCount={4} tickFormatter={(value: number) => faNum(value)} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: 'var(--gg-text-muted)' }} />
                    <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 8px 24px rgba(35,55,39,0.14)', direction: 'rtl' }} formatter={(value) => faNum(Array.isArray(value) ? value.join(' — ') : Number(value ?? 0))} />
                    <Bar dataKey="letters" name="نامه" fill="var(--gg-chart-1)" radius={[6, 6, 0, 0]} maxBarSize={14} />
                    <Bar dataKey="employees" name="کارمند" fill="var(--gg-chart-2)" radius={[6, 6, 0, 0]} maxBarSize={14} />
                    <Bar dataKey="contracts" name="قرارداد" fill="#233727" radius={[6, 6, 0, 0]} maxBarSize={14} />
                    <Bar dataKey="assets" name="دارایی" fill="#8b5cf6" radius={[6, 6, 0, 0]} maxBarSize={14} />
                  </BarChart>
                </ResponsiveContainer>
                <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-brand-900/70 dark:text-brand-300">
                  {[['نامه', 'var(--gg-chart-1)'], ['کارمند', 'var(--gg-chart-2)'], ['قرارداد', 'var(--gg-chart-3)'], ['دارایی', 'var(--gg-chart-4)']].map(([label, color]) => (
                    <span key={label} className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
                      {label}
                    </span>
                  ))}
                </div>
                </>
              ) : (
                <EmptyState icon={<Building2 size={22} />} title="نبود اطلاعات" description="داده‌ای برای کارخانه‌ها ثبت نشده است؛ پس از ثبت نامه، قرارداد یا دارایی این نمودار پر می‌شود." />
              )}
            </Card>

            <Card title="وضعیت نامه‌ها" subtitle="توزیع نامه‌ها بر اساس وضعیت جاری">
              {kpis.lettersByStatus.length ? (
                <>
                <ResponsiveContainer width="100%" height={250}>
                  <PieChart>
                    <Pie data={kpis.lettersByStatus} dataKey="value" nameKey="name" innerRadius={55} outerRadius={95} paddingAngle={3}>
                      {kpis.lettersByStatus.map((entry, index) => (
                        <Cell key={entry.name} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 8px 24px rgba(35,55,39,0.14)', direction: 'rtl' }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-brand-900/70 dark:text-brand-300">
                  {kpis.lettersByStatus.map((entry, index) => (
                    <span key={entry.name} className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: PIE_COLORS[index % PIE_COLORS.length] }} />
                      {entry.name} <span className="tabular font-semibold text-brand-900 dark:text-cream-50">{faNum(entry.value)}</span>
                    </span>
                  ))}
                </div>
                </>
              ) : (
                <EmptyState icon={<FileText size={22} />} title="نبود اطلاعات" description="نامه‌ای برای تحلیل وضعیت ثبت نشده است." />
              )}
            </Card>
          </div>

          <div className="grid items-center gap-2 sm:grid-cols-2 xl:grid-cols-[1fr_8.5rem_13.5rem_auto]">
            <div className="relative">
              <Search size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-brand-900/35" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="جست‌وجوی زنده در موضوع، مرحله و مسئول کارهای تأخیردار..."
                aria-label="جست‌وجوی کارهای تأخیردار"
                className={`${inputClass} pr-9`}
              />
            </div>
            <select value={levelFilter} onChange={(event) => setLevelFilter(event.target.value as typeof levelFilter)} aria-label="فیلتر سطح ارتقا" className={inputClass}>
              <option value="all">همه سطوح</option>
              <option value="1">سطح ۱</option>
              <option value="2">سطح ۲ و بالاتر</option>
            </select>
            <input
              value={fromDate}
              onChange={(event) => setFromDate(event.target.value)}
              onKeyDown={(event) => { if (event.key === 'Enter') setAppliedFrom(enDigits(fromDate)); }}
              placeholder="از تاریخ: ۱۴۰۵/۰۱/۰۱"
              aria-label="فیلتر از تاریخ"
              className={inputClass}
            />
            <button onClick={() => setAppliedFrom(enDigits(fromDate))} className={secondaryButtonClass}>اعمال بازه</button>
            {appliedFrom && <button onClick={() => { setFromDate(''); setAppliedFrom(''); }} className="text-[11px] font-semibold text-red-600 hover:underline">حذف بازه</button>}
          </div>

          <Card title="کارهای تأخیردار" subtitle={`${faNum(filteredOverdue.length)} از ${faNum(overdue.length)} کار — نیازمند اقدام مدیران`} padded={false}>
            {filteredOverdue.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-brand-900/8 text-brand-900/55 dark:border-brand-300/10 dark:text-brand-300">
                    {['موضوع', 'مرحله', 'مسئول', 'مهلت', 'سطح ارتقا'].map((header) => (
                      <th key={header} className="whitespace-nowrap px-3 py-3 text-right text-xs font-semibold">{header}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredOverdue.map((row) => (
                    <tr key={row.id} className="border-b border-brand-900/5 transition-colors hover:bg-cream-50 dark:border-brand-300/5 dark:hover:bg-brand-300/5">
                      <td className="px-3 py-2.5">
                        <button onClick={() => setDetail(row)} className="text-right text-xs font-semibold text-brand-900 hover:text-gold-700 dark:text-cream-50">{row.subject}</button>
                      </td>
                      <td className="px-3 py-2.5 text-xs text-brand-900/70 dark:text-brand-300">{row.step}</td>
                      <td className="px-3 py-2.5 text-xs text-brand-900/70 dark:text-brand-300">{row.assignee || '—'}</td>
                      <td className="tabular whitespace-nowrap px-3 py-2.5 text-xs text-red-600 dark:text-red-300">{new Date(row.dueAt).toLocaleDateString('fa-IR')}</td>
                      <td className="px-3 py-2.5"><Badge variant={row.level > 1 ? 'red' : 'orange'}>سطح {faNum(row.level)}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            )}
            <div className="p-4">
              {filteredOverdue.length === 0 && (
                <EmptyState
                  icon={<AlertTriangle size={22} />}
                  title={overdue.length === 0 ? 'کار تأخیرداری وجود ندارد' : 'کاری با این فیلتر یافت نشد'}
                  description={overdue.length === 0 ? 'همه کارها در مهلت مقرر هستند.' : 'عبارت جست‌وجو یا سطح ارتقا را تغییر دهید.'}
                  action={overdue.length > 0 ? <button onClick={() => { setQuery(''); setLevelFilter('all'); }} className={secondaryButtonClass}>پاک‌کردن فیلترها</button> : undefined}
                />
              )}
            </div>
          </Card>
        </>
      )}

      <Drawer open={!!detail} title={detail?.subject ?? 'جزئیات کار تأخیردار'} subtitle="اطلاعات تأخیر و سطح ارتقا" onClose={() => setDetail(null)}>
        {detail && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="red" dot>تأخیردار</Badge>
              <Badge variant="gold">سطح {faNum(detail.level)}</Badge>
            </div>
            <dl className="grid grid-cols-2 gap-2 text-xs">
              {[
                ['مرحله جاری', detail.step],
                ['مسئول', detail.assignee || 'تعیین‌نشده'],
                ['مهلت پاسخ', new Date(detail.dueAt).toLocaleString('fa-IR')],
                ['شناسه کار', detail.id],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl bg-brand-900/4 p-2.5 dark:bg-brand-300/8">
                  <dt className="text-[10px] text-brand-900/45 dark:text-brand-300">{label}</dt>
                  <dd className="mt-0.5 break-all font-semibold text-brand-900 dark:text-cream-50">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="rounded-xl border border-brand-900/8 bg-brand-900/4 px-3 py-2 text-[11px] leading-6 text-brand-900/60 dark:border-brand-300/10 dark:bg-brand-300/8 dark:text-brand-300">
              کارهای تأخیردار در کارتابل با امکان ارتقا به مدیر بالاتر نمایش داده می‌شوند؛ برای اقدام به کارتابل مراجعه کنید.
            </p>
          </div>
        )}
      </Drawer>
    </div>
  );
}
