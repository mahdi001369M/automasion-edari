import { useState } from 'react';
import { usePersistedState } from '../lib/ui';
import { Card } from '../components/ui/Card';
import { systemHealth } from '../data/mockData';
import { Cpu, HardDrive, Database, AlertTriangle, RefreshCw, RotateCw, Check, BellOff } from 'lucide-react';

interface ServiceRow {
  id: string;
  name: string;
  status: 'running' | 'restarting' | 'stopped';
  uptime: string;
}

const initialServices: ServiceRow[] = [
  { id: 's1', name: 'API Server', status: 'running', uptime: '99.99%' },
  { id: 's2', name: 'PostgreSQL', status: 'running', uptime: '99.97%' },
  { id: 's3', name: 'Redis', status: 'running', uptime: '100%' },
  { id: 's4', name: 'Object Storage', status: 'running', uptime: '99.95%' },
  { id: 's5', name: 'SignalR Hub', status: 'running', uptime: '99.98%' },
  { id: 's6', name: 'Backup Service', status: 'running', uptime: '100%' },
];

const initialAlerts = [
  { id: 'al1', type: 'warning' as const, text: 'فضای دیسک به 48% رسیده است', time: '10 دقیقه پیش' },
  { id: 'al2', type: 'info' as const, text: 'بکاپ روزانه با موفقیت انجام شد', time: '6 ساعت پیش' },
  { id: 'al3', type: 'warning' as const, text: 'گواهی TLS در 30 روز آینده منقضی می‌شود', time: '1 روز پیش' },
];

export function SystemControl() {
  const [metrics, setMetrics] = useState({ ...systemHealth });
  const [services, setServices] = usePersistedState<ServiceRow[]>('gg_services_v1', initialServices);
  const [alerts, setAlerts] = useState(initialAlerts);
  const [updatedAt, setUpdatedAt] = useState('همین حالا');
  const [toast, setToast] = useState('');

  const notify = (m: string) => {
    setToast(m);
    window.setTimeout(() => setToast(''), 3200);
  };

  const refresh = () => {
    setMetrics((prev) => ({
      ...prev,
      cpu: Math.max(8, Math.min(92, Math.round(prev.cpu + (Math.random() * 16 - 8)))),
      ram: Math.max(15, Math.min(95, Math.round(prev.ram + (Math.random() * 12 - 6)))),
      disk: Math.min(99, Math.max(20, Math.round(prev.disk + (Math.random() * 4 - 1)))),
      dbConnections: Math.max(5, Math.min(100, Math.round(prev.dbConnections + (Math.random() * 10 - 5)))),
      apiResponseTime: Math.max(20, Math.round(prev.apiResponseTime + (Math.random() * 20 - 10))),
      activeUsers: Math.max(1, Math.round(prev.activeUsers + (Math.random() * 10 - 5))),
    }));
    setUpdatedAt(new Date().toLocaleTimeString('fa-IR'));
    notify('متریک‌های سیستم به‌روزرسانی شد.');
  };

  const restart = (s: ServiceRow) => {
    setServices((prev) => prev.map((x) => (x.id === s.id ? { ...x, status: 'restarting' } : x)));
    notify(`راه‌اندازی مجدد سرویس ${s.name} آغاز شد...`);
    window.setTimeout(() => {
      setServices((prev) => prev.map((x) => (x.id === s.id ? { ...x, status: 'running', uptime: '99.99%' } : x)));
      notify(`سرویس ${s.name} با موفقیت راه‌اندازی مجدد شد.`);
    }, 1200);
  };

  const toggleService = (s: ServiceRow) => {
    const next = s.status === 'running' ? 'stopped' : 'running';
    setServices((prev) => prev.map((x) => (x.id === s.id ? { ...x, status: next } : x)));
    notify(next === 'running' ? `سرویس ${s.name} فعال شد.` : `سرویس ${s.name} متوقف شد.`);
  };

  const metrics_ = [
    { label: 'CPU', value: metrics.cpu, unit: '%', color: 'bg-emerald-500', icon: Cpu },
    { label: 'RAM', value: metrics.ram, unit: '%', color: 'bg-blue-500', icon: HardDrive },
    { label: 'دیسک', value: metrics.disk, unit: '%', color: 'bg-amber-500', icon: HardDrive },
    { label: 'اتصالات DB', value: metrics.dbConnections, unit: '', color: 'bg-purple-500', icon: Database },
  ];

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">مرکز کنترل و مانیتورینگ سیستم</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">آخرین به‌روزرسانی: {updatedAt}</p>
        </div>
        <button onClick={refresh} className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-l from-emerald-600 to-emerald-500 text-white rounded-xl shadow-lg text-sm font-medium">
          <RefreshCw size={16} /> به‌روزرسانی متریک‌ها
        </button>
      </div>

      {toast && <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/20 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">{toast}</div>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {metrics_.map((m, i) => (
          <Card key={i}>
            <div className="flex items-center gap-3 mb-3">
              <m.icon size={20} className="text-slate-400" />
              <span className="text-sm font-medium text-slate-600 dark:text-slate-300">{m.label}</span>
            </div>
            <p className="text-3xl font-bold text-slate-800 dark:text-slate-100 mb-2">{m.value}{m.unit}</p>
            <div className="h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
              <div className={`h-full ${m.color} rounded-full transition-all`} style={{ width: `${m.value}%` }} />
            </div>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card title="وضعیت سرویس‌ها" subtitle="راه‌اندازی مجدد و توقف سرویس‌ها">
          <div className="space-y-3">
            {services.map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-700/30">
                <div className="flex items-center gap-3">
                  <div className={`w-2.5 h-2.5 rounded-full ${s.status === 'running' ? 'bg-emerald-500 animate-pulse-soft' : s.status === 'restarting' ? 'bg-amber-500 animate-pulse' : 'bg-red-500'}`} />
                  <span className="text-sm font-medium text-slate-800 dark:text-slate-200">{s.name}</span>
                </div>
                <div className="flex items-center gap-3 text-xs">
                  <span className="text-slate-500">Uptime: {s.uptime}</span>
                  <span className={s.status === 'running' ? 'text-emerald-600 font-medium' : s.status === 'restarting' ? 'text-amber-600 font-medium' : 'text-red-600 font-medium'}>
                    {s.status === 'running' ? 'فعال' : s.status === 'restarting' ? 'در حال راه‌اندازی' : 'متوقف'}
                  </span>
                  <button onClick={() => restart(s)} title="راه‌اندازی مجدد" className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-white dark:hover:bg-slate-700"><RotateCw size={14} /></button>
                  <button onClick={() => toggleService(s)} className="px-2 py-1 rounded-lg text-[11px] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                    {s.status === 'running' ? 'توقف' : 'فعال‌سازی'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card title="هشدارهای سیستم" subtitle={alerts.length ? `${alerts.length} هشدار فعال` : 'هشدار فعالی وجود ندارد'}>
          <div className="space-y-3">
            {alerts.map((a) => (
              <div key={a.id} className={`flex items-start gap-3 p-3 rounded-xl ${a.type === 'warning' ? 'bg-amber-50 dark:bg-amber-900/10' : 'bg-blue-50 dark:bg-blue-900/10'}`}>
                <AlertTriangle size={16} className={a.type === 'warning' ? 'text-amber-600' : 'text-blue-600'} />
                <div className="flex-1">
                  <p className="text-sm text-slate-700 dark:text-slate-300">{a.text}</p>
                  <p className="text-xs text-slate-400 mt-1">{a.time}</p>
                </div>
                <button onClick={() => { setAlerts((prev) => prev.filter((x) => x.id !== a.id)); notify('هشدار بررسی و بسته شد.'); }} title="بررسی شد" className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-white dark:hover:bg-slate-700"><Check size={14} /></button>
              </div>
            ))}
            {alerts.length === 0 && <p className="text-sm text-slate-500">همه هشدارها بررسی شده‌اند.</p>}
          </div>
          {alerts.length > 0 && (
            <div className="mt-4 flex items-center gap-2">
              <button onClick={() => { setAlerts([]); notify('همه هشدارها بسته شدند.'); }} className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-medium">
                <BellOff size={13} /> بستن همه هشدارها
              </button>
              <button onClick={refresh} className="px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-medium">بررسی مجدد سیستم</button>
            </div>
          )}
        </Card>
      </div>

      <Card title="اطلاعات کلی">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          <div><span className="text-slate-500">زمان پاسخگویی API:</span> <span className="font-bold text-slate-700 dark:text-slate-200">{metrics.apiResponseTime} ms</span></div>
          <div><span className="text-slate-500">کاربران آنلاین:</span> <span className="font-bold text-slate-700 dark:text-slate-200">{metrics.activeUsers}</span></div>
          <div><span className="text-slate-500">درخواست‌های لحظه‌ای:</span> <span className="font-bold text-slate-700 dark:text-slate-200">{metrics.totalRequests}</span></div>
          <div><span className="text-slate-500">Uptime:</span> <span className="font-bold text-emerald-600">{metrics.uptime}</span></div>
        </div>
      </Card>
    </div>
  );
}
