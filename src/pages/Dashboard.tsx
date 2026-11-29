import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { StatCard } from '../components/ui/Card';
import { PriorityBadge } from '../components/ui/Badge';
import { useApp } from '../context/AppContext';
import { letters, tasks, contracts, meetings } from '../data/mockData';

import { factories, systemHealth, monthlyLettersData, factoryComparisonData, taskStatusData } from '../data/mockData';
import { Mail, FileText, Users, Calendar, CheckSquare, FileSignature, AlertTriangle, Clock, TrendingUp, Building2 } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell, Legend } from 'recharts';

export function Dashboard() {
  const navigate = useNavigate();
  const { setSelectedFactory } = useApp();
  const [updatedAt, setUpdatedAt] = useState('۵ دقیقه پیش');

  const urgentItems = [
    { title: 'پاسخ به نامه ۱۴۰۳/۰۰۵', desc: 'مهلت: فردا', priority: 'urgent', to: '/letters' },
    { title: `مصوبات انجام‌نشده (${meetings.reduce((s, m) => s + m.resolutions.filter((r) => r.status !== 'completed').length, 0)} مورد)`, desc: 'نیازمند پیگیری', priority: 'high', to: '/meetings' },
    { title: `قراردادهای نزدیک پایان (${contracts.filter((c) => c.status === 'expiring').length} مورد)`, desc: '۱۵ روز باقی‌مانده', priority: 'high', to: '/contracts' },
    { title: `وظایف فوری (${tasks.filter((t) => t.priority === 'urgent' && t.status !== 'done').length} مورد)`, desc: 'فوری', priority: 'urgent', to: '/tasks' },
  ];

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">داشبورد مرکزی گروه</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">نمای کلی وضعیت سه کارخانه - گروه کارخانه‌های طلایی و بامزه</p>
        </div>
        <button
          onClick={() => setUpdatedAt(new Date().toLocaleTimeString('fa-IR'))}
          className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400 hover:text-emerald-600"
        >
          <Clock size={16} />
          <span>آخرین به‌روزرسانی: {updatedAt} — کلیک برای به‌روزرسانی</span>
        </button>
      </div>

      {/* Factory cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {factories.map((f) => (
          <div
            key={f.id}
            onClick={() => { setSelectedFactory(f.id); navigate('/dashboard/factory'); }}
            className="rounded-2xl p-5 text-white shadow-lg cursor-pointer hover:scale-[1.02] transition-transform"
            style={{ background: `linear-gradient(135deg, ${f.color}, ${f.color}dd)` }}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center text-xl font-bold">{f.logo}</div>
              <Building2 size={20} className="opacity-60" />
            </div>
            <h3 className="text-lg font-bold mb-1">{f.name}</h3>
            <p className="text-sm opacity-80 mb-3">{f.nameEn}</p>
            <div className="flex items-center justify-between text-sm">
              <span className="opacity-80">{f.employees} کارمند</span>
              <span className="bg-white/20 px-2 py-1 rounded-lg text-xs">مشاهده داشبورد ←</span>
            </div>
          </div>
        ))}
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <StatCard title="کل کارکنان" value="746" change="+12 این ماه" icon={<Users size={22} />} color="emerald" trend="up" />
        <StatCard title={`نامه‌های ثبت‌شده (${letters.length})`} value={letters.filter((l) => l.type === 'incoming').length} change="+8%" icon={<Mail size={22} />} color="blue" trend="up" />
        <StatCard title="نامه‌های ارسالی امروز" value="18" change="+5%" icon={<Mail size={22} />} color="gold" trend="up" />
        <StatCard title="در انتظار تأیید" value="31" change="-3" icon={<Clock size={22} />} color="orange" trend="down" />
        <StatCard title="درخواست‌های باز" value="17" change="+2" icon={<FileText size={22} />} color="purple" trend="up" />
        <StatCard title="درخواست‌های تأخیردار" value="5" change="-1" icon={<AlertTriangle size={22} />} color="red" trend="down" />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <StatCard title="جلسات امروز" value="3" icon={<Calendar size={22} />} color="blue" />
        <StatCard title="مصوبات انجام‌نشده" value="8" change="+2" icon={<CheckSquare size={22} />} color="orange" trend="up" />
        <StatCard title="وظایف در حال انجام" value="28" icon={<CheckSquare size={22} />} color="emerald" />
        <StatCard title="قراردادهای نزدیک پایان" value="4" icon={<FileSignature size={22} />} color="red" />
        <StatCard title="مرخصی‌های تأییدشده" value="12" icon={<Users size={22} />} color="gold" />
        <StatCard title="مأموریت‌های فعال" value="6" icon={<TrendingUp size={22} />} color="purple" />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200/60 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 p-6 shadow-sm">
          <h3 className="text-base font-semibold text-slate-800 dark:text-slate-100 mb-4">روند مکاتبات ماهانه</h3>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={monthlyLettersData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#94a3b8' }} />
              <YAxis tick={{ fontSize: 12, fill: '#94a3b8' }} />
              <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }} />
              <Legend />
              <Line type="monotone" dataKey="incoming" name="وارده" stroke="#3b82f6" strokeWidth={2} dot={{ r: 4 }} />
              <Line type="monotone" dataKey="outgoing" name="صادره" stroke="#10b981" strokeWidth={2} dot={{ r: 4 }} />
              <Line type="monotone" dataKey="internal" name="داخلی" stroke="#f59e0b" strokeWidth={2} dot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="rounded-2xl border border-slate-200/60 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 p-6 shadow-sm">
          <h3 className="text-base font-semibold text-slate-800 dark:text-slate-100 mb-4">مقایسه عملکرد کارخانه‌ها</h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={factoryComparisonData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#94a3b8' }} />
              <YAxis tick={{ fontSize: 12, fill: '#94a3b8' }} />
              <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }} />
              <Legend />
              <Bar dataKey="letters" name="نامه‌ها" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              <Bar dataKey="tasks" name="وظایف" fill="#10b981" radius={[4, 4, 0, 0]} />
              <Bar dataKey="meetings" name="جلسات" fill="#f59e0b" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Bottom row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Task status pie */}
        <div className="rounded-2xl border border-slate-200/60 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 p-6 shadow-sm">
          <h3 className="text-base font-semibold text-slate-800 dark:text-slate-100 mb-4">وضعیت وظایف</h3>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={taskStatusData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={4} dataKey="value">
                {taskStatusData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* System health */}
        <div className="rounded-2xl border border-slate-200/60 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 p-6 shadow-sm">
          <h3 className="text-base font-semibold text-slate-800 dark:text-slate-100 mb-4">سلامت سیستم</h3>
          <div className="space-y-3">
            {[

              { label: 'CPU', value: systemHealth.cpu, color: 'bg-emerald-500' },
              { label: 'RAM', value: systemHealth.ram, color: 'bg-blue-500' },
              { label: 'دیسک', value: systemHealth.disk, color: 'bg-amber-500' },

            ].map((item) => (
              <div key={item.label}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-slate-600 dark:text-slate-300">{item.label}</span>
                  <span className="font-medium text-slate-800 dark:text-slate-100">{item.value}%</span>
                </div>
                <div className="h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                  <div className={`h-full ${item.color} rounded-full transition-all`} style={{ width: `${item.value}%` }} />
                </div>
              </div>
            ))}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-700 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">آخرین بکاپ</span>
                <span className="text-slate-700 dark:text-slate-300">{systemHealth.lastBackup}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">کاربران آنلاین</span>
                <span className="text-slate-700 dark:text-slate-300">{systemHealth.activeUsers}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">زمان پاسخگویی API</span>
                <span className="text-slate-700 dark:text-slate-300">{systemHealth.apiResponseTime} ms</span>
              </div>
            </div>
          </div>
        </div>

        {/* Urgent tasks */}
        <div className="rounded-2xl border border-slate-200/60 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 p-6 shadow-sm">
          <h3 className="text-base font-semibold text-slate-800 dark:text-slate-100 mb-4">کارهای فوری</h3>
          <div className="space-y-3">
            {urgentItems.map((item, i) => (
              <button key={i} onClick={() => navigate(item.to)} className="w-full text-right flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-700/30 hover:bg-slate-100 dark:hover:bg-slate-700/50 transition-colors cursor-pointer">
                <div className={`w-2 h-2 rounded-full ${item.priority === 'urgent' ? 'bg-red-500' : 'bg-orange-500'} animate-pulse-soft`} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">{item.title}</p>
                  <p className="text-xs text-slate-500">{item.desc}</p>
                </div>
                <PriorityBadge priority={item.priority} />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}