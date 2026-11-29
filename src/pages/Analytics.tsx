import { useCallback, useEffect, useState } from 'react';
import { Card } from '../components/ui/Card';
import { api, type Kpis } from '../lib/api';
import { exportCsv, faNum, todayFa } from '../lib/ui';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import { Activity, Timer, AlertTriangle, FileText, RefreshCw, Download, Building2 } from 'lucide-react';

const factoryNames: Record<string, string> = { golden: 'طلایی', bamze: 'بامزه', dairy: 'لبنیات' };
const PIE_COLORS = ['#059669', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#64748b'];

export function Analytics() {
  const [kpis, setKpis] = useState<Kpis | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setKpis(await api.kpis());
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'دریافت شاخص‌ها ناموفق بود');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const exportReport = () => {
    if (!kpis) return;
    exportCsv(`kpi-${todayFa().replace(/\//g, '-')}`,
      ['شاخص', 'مقدار'],
      Object.entries(kpis.total).map(([key, value]) => [key, String(value)]),
    );
  };

  const cards = kpis ? [
    { label: 'نامه‌های ثبت‌شده', value: kpis.total.letters, icon: <FileText size={20} />, color: 'text-blue-600' },
    { label: 'در انتظار تأیید', value: kpis.total.pendingTasks, icon: <Timer size={20} />, color: 'text-amber-600' },
    { label: 'کارهای تأخیردار', value: kpis.total.overdueTasks, icon: <AlertTriangle size={20} />, color: 'text-red-600' },
    { label: 'میانگین زمان تصمیم (ساعت)', value: kpis.total.avgDecisionHours, icon: <Activity size={20} />, color: 'text-emerald-600' },
    { label: 'نرخ تأخیر', value: `${kpis.total.delayRate}%`, icon: <Timer size={20} />, color: 'text-purple-600' },
    { label: 'کارکنان', value: kpis.total.employees, icon: <Building2 size={20} />, color: 'text-slate-600' },
  ] : [];

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">تحلیل و شاخص‌های سازمانی</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">تصمیم‌گیری بر پایه داده واقعی پایگاه‌داده مرکزی</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={exportReport} className="flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-600 dark:text-slate-300">
            <Download size={16} /> خروجی شاخص‌ها
          </button>
          <button onClick={() => void load()} className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-l from-emerald-600 to-emerald-500 text-white rounded-xl shadow-lg text-sm font-medium">
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} /> به‌روزرسانی
          </button>
        </div>
      </div>

      {error && <div role="alert" className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 px-4 py-3 text-sm text-red-700 dark:text-red-300">{error}</div>}

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {cards.map((card) => (
          <Card key={card.label} className="text-center">
            <div className={`flex justify-center mb-2 ${card.color}`}>{card.icon}</div>
            <p className="text-2xl font-bold text-slate-800 dark:text-slate-100">{faNum(card.value)}</p>
            <p className="text-xs text-slate-500 mt-1 leading-5">{card.label}</p>
          </Card>
        ))}
        {!kpis && !error && <Card className="col-span-full text-center text-sm text-slate-500">در حال محاسبه شاخص‌ها...</Card>}
      </div>

      {kpis && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card title="مقایسه کارخانه‌ها" subtitle="نامه، کارمند، قرارداد و دارایی به تفکیک مجموعه">
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={kpis.byCompany.map((row) => ({ ...row, name: factoryNames[row.company] ?? row.company }))}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#94a3b8' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#94a3b8' }} />
                  <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }} />
                  <Legend />
                  <Bar dataKey="letters" name="نامه" fill="#059669" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="employees" name="کارمند" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="contracts" name="قرارداد" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="assets" name="دارایی" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </Card>

            <Card title="وضعیت نامه‌ها" subtitle="توزیع نامه‌ها بر اساس وضعیت جاری">
              {kpis.lettersByStatus.length ? (
                <ResponsiveContainer width="100%" height={280}>
                  <PieChart>
                    <Pie data={kpis.lettersByStatus} dataKey="value" nameKey="name" innerRadius={55} outerRadius={95} paddingAngle={3}>
                      {kpis.lettersByStatus.map((entry, index) => (
                        <Cell key={entry.name} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <p className="py-16 text-center text-sm text-slate-500">نامه‌ای برای تحلیل ثبت نشده است.</p>
              )}
            </Card>
          </div>

          <Card title="کارهای تأخیردار" subtitle="نیازمند اقدام مدیران">
            <div className="overflow-x-auto -mx-6">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-700/50">
                    {['موضوع', 'مرحله', 'مهلت', 'سطح ارتقا'].map((h) => (
                      <th key={h} className="text-right py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {kpis.overdueList.map((row) => (
                    <tr key={row.id} className="border-b border-slate-50 dark:border-slate-700/30">
                      <td className="py-3 px-4 text-slate-800 dark:text-slate-200">{row.subject}</td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{row.step}</td>
                      <td className="py-3 px-4 text-red-600">{new Date(row.dueAt).toLocaleDateString('fa-IR')}</td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{faNum(row.level)}</td>
                    </tr>
                  ))}
                  {kpis.overdueList.length === 0 && (
                    <tr><td colSpan={4} className="py-6 text-center text-sm text-slate-500">کار تأخیرداری وجود ندارد.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
