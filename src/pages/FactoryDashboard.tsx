import { factories } from '../data/mockData';
import { useApp } from '../context/AppContext';
import { StatCard } from '../components/ui/Card';
import { StatusBadge } from '../components/ui/Badge';
import { Building2, Users, Mail, CheckSquare, Calendar, FileSignature } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

export function FactoryDashboard() {
  const { selectedFactory, setSelectedFactory } = useApp();
  const activeFactory = factories.find(f => f.id === selectedFactory) ?? factories[0];

  const data = [
    { name: 'نامه‌ها', value: 450 },
    { name: 'وظایف', value: 85 },
    { name: 'جلسات', value: 24 },
    { name: 'قراردادها', value: 18 },
  ];

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">داشبورد کارخانه</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">نمای اختصاصی وضعیت کارخانه انتخاب‌شده</p>
        </div>
        <select
          value={activeFactory.id}
          onChange={(e) => setSelectedFactory(e.target.value as typeof activeFactory.id)}
          className="px-4 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
        >
          {factories.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
        </select>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <StatCard title="کارکنان" value={String(activeFactory.employees)} icon={<Users size={22} />} color="emerald" />
        <StatCard title="نامه‌های امروز" value="12" icon={<Mail size={22} />} color="blue" />
        <StatCard title="وظایف فعال" value="28" icon={<CheckSquare size={22} />} color="gold" />
        <StatCard title="جلسات هفته" value="5" icon={<Calendar size={22} />} color="purple" />
        <StatCard title="قراردادهای فعال" value="18" icon={<FileSignature size={22} />} color="orange" />
        <StatCard title="درخواست‌های باز" value="7" icon={<Building2 size={22} />} color="red" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200/60 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 p-6 shadow-sm">
          <h3 className="text-base font-semibold text-slate-800 dark:text-slate-100 mb-4">عملکرد ماهانه</h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={data}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#94a3b8' }} />
              <YAxis tick={{ fontSize: 12, fill: '#94a3b8' }} />
              <Tooltip contentStyle={{ borderRadius: '12px', border: 'none' }} />
              <Bar dataKey="value" fill="#10b981" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="rounded-2xl border border-slate-200/60 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 p-6 shadow-sm">
          <h3 className="text-base font-semibold text-slate-800 dark:text-slate-100 mb-4">وضعیت واحدها</h3>
          <div className="space-y-3">
            {['تولید', 'مالی', 'اداری', 'منابع انسانی', 'کنترل کیفیت', 'بازرگانی'].map((dept, i) => (
              <div key={i} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-700/30">
                <span className="text-sm font-medium text-slate-700 dark:text-slate-200">{dept}</span>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-slate-500">{25 + i * 7} کارمند</span>
                  <StatusBadge status="active" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}