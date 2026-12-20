import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, BellRing, CheckCircle2, RefreshCw, ShieldAlert, Sparkles } from 'lucide-react';
import { Card, EmptyState, StatCard } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { api, type InsightAlert } from '../lib/api';
import { faNum } from '../lib/ui';

const severityMeta: Record<InsightAlert['severity'], { label: string; tone: string; order: number }> = {
  high: { label: 'فوری', tone: 'red', order: 0 },
  medium: { label: 'مهم', tone: 'orange', order: 1 },
  low: { label: 'اطلاعی', tone: 'blue', order: 2 },
};

export function Insights() {
  const [items, setItems] = useState<InsightAlert[]>([]);
  const [counts, setCounts] = useState({ high: 0, medium: 0, low: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<'all' | InsightAlert['severity']>('all');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.insightsAlerts();
      setItems(res.items);
      setCounts(res.counts);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'دریافت هشدارها ناموفق بود.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const filtered = useMemo(
    () => items.filter((item) => filter === 'all' || item.severity === filter),
    [items, filter],
  );

  return (
    <div className="animate-fadeIn space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <Badge variant="brand" dot>پایش هوشمند</Badge>
            <Badge variant="gold">GOLDEN GROUP</Badge>
          </div>
          <h1 className="text-xl font-extrabold text-brand-900 sm:text-2xl dark:text-cream-50">هشدارهای هوشمند و تشخیص ناهنجاری</h1>
          <p className="mt-1 text-xs text-brand-900/55 sm:text-sm dark:text-brand-300">
            کمبود موجودی، انقضا، مجوز، تعمیرات، زنجیرهٔ سرد و شماره‌های تکراری — از رکوردهای واقعی سامانه
          </p>
        </div>
        <Button variant="secondary" size="sm" icon={<RefreshCw size={15} />} onClick={() => void load()} loading={loading}>
          به‌روزرسانی
        </Button>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-500/25 bg-red-50 px-4 py-2.5 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard title="همهٔ هشدارها" value={faNum(items.length)} icon={<BellRing size={20} />} color="brand" />
        <StatCard title="فوری" value={faNum(counts.high)} icon={<ShieldAlert size={20} />} color={counts.high ? 'red' : 'emerald'} />
        <StatCard title="مهم" value={faNum(counts.medium)} icon={<AlertTriangle size={20} />} color={counts.medium ? 'orange' : 'emerald'} />
        <StatCard title="اطلاعی" value={faNum(counts.low)} icon={<Sparkles size={20} />} color="blue" />
      </div>

      <Card title="فهرست هشدارها" subtitle="هر هشدار به صفحهٔ مربوط وصل است">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {(['all', 'high', 'medium', 'low'] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              aria-pressed={filter === value}
              className={`rounded-lg px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                filter === value
                  ? 'bg-brand-700 text-cream-50'
                  : 'bg-brand-900/5 text-brand-900/70 hover:bg-brand-900/10 dark:bg-brand-300/10 dark:text-brand-300'
              }`}
            >
              {value === 'all' ? 'همه' : severityMeta[value].label}
            </button>
          ))}
        </div>

        {loading ? (
          <p className="py-8 text-center text-sm text-brand-900/50 dark:text-brand-300">در حال بررسی رکوردها...</p>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<CheckCircle2 size={22} />}
            title="هشداری نیست"
            description={items.length === 0 ? 'همهٔ شاخص‌ها در محدودهٔ مجاز هستند.' : 'هشداری با این فیلتر وجود ندارد.'}
          />
        ) : (
          <ul className="space-y-2">
            {filtered.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand-900/8 px-3 py-2.5 dark:border-brand-300/10">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={severityMeta[item.severity].tone} dot>{severityMeta[item.severity].label}</Badge>
                    <span className="text-xs font-bold text-brand-900 dark:text-cream-50">{item.title}</span>
                    <span className="rounded-md bg-brand-900/5 px-1.5 py-0.5 text-[10px] text-brand-900/60 dark:bg-brand-300/10 dark:text-brand-300">{item.category}</span>
                  </div>
                  <p className="mt-1 text-[11px] leading-5 text-brand-900/60 dark:text-brand-300">{item.detail}</p>
                </div>
                <Link to={item.link} className="text-[11px] font-semibold text-brand-700 hover:underline dark:text-gold-300">رفتن به صفحه ←</Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="این هشدارها از کجا می‌آیند؟">
        <ul className="grid gap-2 text-xs text-brand-900/70 md:grid-cols-2 dark:text-brand-300">
          {[
            'کمبود موجودی از ماژول انبار و لجستیک',
            'انقضا و مسدودسازی از ماژول پایش انقضا',
            'مجوزهای نزدیک انقضا از ماژول مجوزها',
            'تعمیرات عقب‌افتاده از ماژول CMMS',
            'هشدار دما از ماژول زنجیرهٔ سرد',
            'شمارهٔ تکراری نامه، قرارداد، بودجه و بچ',
          ].map((line) => (
            <li key={line} className="flex items-start gap-2 rounded-xl bg-brand-900/4 px-3 py-2 dark:bg-brand-300/8">
              <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-brand-600 dark:text-gold-300" aria-hidden />
              {line}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
