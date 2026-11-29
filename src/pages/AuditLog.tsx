import { useCallback, useEffect, useState } from 'react';
import { Card } from '../components/ui/Card';
import { api, type AuditRow } from '../lib/api';
import { faNum } from '../lib/ui';
import { ShieldCheck, Search, Download, RefreshCw, Eye } from 'lucide-react';

const collectionLabels: Record<string, string> = {
  gg_letters_v1: 'نامه‌ها', gg_contracts_v1: 'قراردادها', gg_documents_v1: 'اسناد',
  gg_employees_v1: 'کارکنان', gg_purchases_v1: 'خرید', gg_assets_v1: 'اموال',
  accounts: 'کاربران', workflow_tasks: 'کارتابل', workflow_instances: 'گردش کار',
  signatures: 'امضاها', backup: 'پشتیبان', auth: 'ورود و خروج', settings: 'تنظیمات',
  files: 'فایل‌ها', api_tokens: 'توکن‌ها', delegations: 'جانشینی',
};

const actionColors: Record<string, string> = {
  'ایجاد': 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
  'ویرایش': 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
  'حذف': 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
  'تأیید': 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
  'امضا': 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
  'ورود': 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300',
  'ورود ناموفق': 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
};

export function AuditLog() {
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [collection, setCollection] = useState('all');
  const [action, setAction] = useState('all');
  const [query, setQuery] = useState('');
  const [viewing, setViewing] = useState<AuditRow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.audit({ collection, action, q: query.trim() || undefined, limit: 200 });
      setRows(res.items);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'دریافت رویدادها ناموفق بود');
    } finally {
      setLoading(false);
    }
  }, [collection, action, query]);

  useEffect(() => { void load(); }, [load]);

  const pretty = (raw: string | null) => {
    if (!raw) return '—';
    try { return JSON.stringify(JSON.parse(raw), null, 2); } catch { return raw; }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">تاریخچه رویدادها</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">ثبت تغییرناپذیر هر ایجاد، ویرایش، حذف، تأیید و ورود</p>
        </div>
        <div className="flex items-center gap-2">
          <a href="/api/audit.csv" className="flex items-center gap-2 px-4 py-2.5 bg-[color:var(--gg-card)] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-600 dark:text-slate-300">
            <Download size={16} /> خروجی CSV
          </a>
          <button onClick={() => void load()} className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-l from-emerald-600 to-emerald-500 text-white rounded-xl shadow-lg text-sm font-medium">
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} /> به‌روزرسانی
          </button>
        </div>
      </div>

      {error && <div role="alert" className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 px-4 py-3 text-sm text-red-700 dark:text-red-300">{error}</div>}

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-56 max-w-md">
          <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جستجو در خلاصه یا نام کاربر..."
            className="w-full pr-9 pl-3 py-2.5 rounded-xl bg-[color:var(--gg-card)] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
          />
        </div>
        <select value={collection} onChange={(e) => setCollection(e.target.value)} className="px-3 py-2.5 rounded-xl bg-[color:var(--gg-card)] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm dark:text-slate-200">
          <option value="all">همه بخش‌ها</option>
          {Object.entries(collectionLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
        <select value={action} onChange={(e) => setAction(e.target.value)} className="px-3 py-2.5 rounded-xl bg-[color:var(--gg-card)] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm dark:text-slate-200">
          <option value="all">همه عملیات</option>
          {['ایجاد', 'ویرایش', 'حذف', 'تأیید', 'امضا', 'ورود', 'ورود ناموفق', 'پشتیبان‌گیری', 'بازیابی', 'ارتقا'].map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
        <span className="text-xs text-slate-400">{faNum(rows.length)} رویداد</span>
      </div>

      <Card title="رویدادهای ثبت‌شده" subtitle="آخرین ۲۰۰ رویداد سازمان">
        <div className="overflow-x-auto -mx-6">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-700/50">
                {['زمان', 'کاربر', 'عملیات', 'بخش', 'خلاصه', 'IP', 'جزئیات'].map((h) => (
                  <th key={h} className="text-right py-3 px-4 font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b border-slate-50 dark:border-slate-700/30 hover:bg-slate-50 dark:hover:bg-slate-700/20">
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">{new Date(row.created_at).toLocaleString('fa-IR')}</td>
                  <td className="py-3 px-4 text-slate-800 dark:text-slate-200 whitespace-nowrap">{row.account_name || 'سیستم'}</td>
                  <td className="py-3 px-4">
                    <span className={`px-2 py-1 rounded-lg text-xs font-medium whitespace-nowrap ${actionColors[row.action] ?? 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300'}`}>{row.action}</span>
                  </td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">{collectionLabels[row.collection ?? ''] ?? row.collection ?? '—'}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300 max-w-sm truncate">{row.summary}</td>
                  <td className="py-3 px-4 text-slate-500 text-xs" dir="ltr">{row.ip ?? '—'}</td>
                  <td className="py-3 px-4">
                    <button onClick={() => setViewing(row)} title="مشاهده تغییرات" className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 hover:text-emerald-600"><Eye size={16} /></button>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && !loading && (
                <tr><td colSpan={7} className="py-8 text-center text-sm text-slate-500"><ShieldCheck className="mx-auto mb-2 text-slate-400" size={22} /> رویدادی با این شرایط ثبت نشده است.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {viewing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={() => setViewing(null)} role="dialog" aria-modal="true">
          <div className="w-full max-w-2xl max-h-[85vh] overflow-auto rounded-2xl bg-[color:var(--gg-card)] dark:bg-slate-800 p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <h3 className="font-bold text-slate-800 dark:text-slate-100">{viewing.summary}</h3>
                <p className="text-xs text-slate-500 mt-1">{viewing.account_name} — {new Date(viewing.created_at).toLocaleString('fa-IR')}</p>
              </div>
              <button onClick={() => setViewing(null)} className="text-slate-400 hover:text-slate-600 text-sm">بستن</button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div>
                <p className="font-medium text-slate-600 dark:text-slate-300 mb-1">مقدار قبلی</p>
                <pre dir="ltr" className="rounded-xl bg-slate-50 dark:bg-slate-900 p-3 overflow-auto max-h-64 text-slate-600 dark:text-slate-300">{pretty(viewing.before_json)}</pre>
              </div>
              <div>
                <p className="font-medium text-slate-600 dark:text-slate-300 mb-1">مقدار جدید</p>
                <pre dir="ltr" className="rounded-xl bg-slate-50 dark:bg-slate-900 p-3 overflow-auto max-h-64 text-slate-600 dark:text-slate-300">{pretty(viewing.after_json)}</pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
