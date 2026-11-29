import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Card } from '../components/ui/Card';
import { api } from '../lib/api';
import { faNum } from '../lib/ui';
import { Search, Filter, RefreshCw } from 'lucide-react';

const collections = [
  { label: 'همه', key: 'all' },
  { label: 'نامه‌ها', key: 'gg_letters_v1' },
  { label: 'اسناد', key: 'gg_documents_v1' },
  { label: 'کارکنان', key: 'gg_employees_v1' },
  { label: 'قراردادها', key: 'gg_contracts_v1' },
  { label: 'جلسات', key: 'gg_meetings_v1' },
  { label: 'وظایف', key: 'gg_tasks_v1' },
  { label: 'اموال', key: 'gg_assets_v1' },
  { label: 'پشتیبانی', key: 'gg_support_v1' },
  { label: 'خرید', key: 'gg_purchases_v1' },
];

const collectionLabels: Record<string, string> = Object.fromEntries(
  collections.filter((c) => c.key !== 'all').map((c) => [c.key, c.label]),
);

type SearchItem = Record<string, unknown> & { collection: string; id: string; updatedAt?: string };

const text = (value: unknown) => (typeof value === 'string' ? value : typeof value === 'number' ? String(value) : '');

const titleOf = (item: SearchItem) =>
  text(item.subject) || text(item.title) || text(item.name) || text(item.fullName) || text(item.number) || text(item.id);

const descOf = (item: SearchItem) =>
  [text(item.sender), text(item.recipient), text(item.owner), text(item.department), text(item.status), text(item.description)]
    .filter(Boolean)
    .slice(0, 2)
    .join(' — ');

export function SearchPage() {
  const [params] = useSearchParams();
  const [query, setQuery] = useState(params.get('q') ?? '');
  const [category, setCategory] = useState('all');
  const [items, setItems] = useState<SearchItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [searched, setSearched] = useState(false);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setItems([]);
      setSearched(false);
      setError('');
      return;
    }
    let alive = true;
    setLoading(true);
    const timer = window.setTimeout(() => {
      api.search(q)
        .then((res) => {
          if (!alive) return;
          setItems(res.results as SearchItem[]);
          setError('');
          setSearched(true);
        })
        .catch((err: unknown) => {
          if (!alive) return;
          setError(err instanceof Error ? err.message : 'جستجو ناموفق بود');
        })
        .finally(() => { if (alive) setLoading(false); });
    }, 350);
    return () => { alive = false; window.clearTimeout(timer); };
  }, [query]);

  const results = items.filter((item) => category === 'all' || item.collection === category);

  return (
    <div className="space-y-6 animate-fadeIn">
      <div>
        <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">جستجوی سراسری هوشمند</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">جستجوی متن کامل در تمام رکوردهای پایگاه‌داده مرکزی</p>
      </div>

      <div className="relative">
        <Search size={20} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          placeholder="حداقل دو حرف بنویسید؛ مثلاً شماره نامه، موضوع، نام کارمند..."
          aria-label="عبارت جستجو"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full pr-12 pl-4 py-4 rounded-2xl bg-[color:var(--gg-card)] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base focus:outline-none focus:ring-2 focus:ring-emerald-500/30 shadow-sm"
          autoFocus
        />
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        {collections.map((filter) => (
          <button
            key={filter.key}
            onClick={() => setCategory(filter.key)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${category === filter.key ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' : 'bg-[color:var(--gg-card)] dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'}`}
          >
            {filter.label}
          </button>
        ))}
        <button
          onClick={() => { setQuery(''); setCategory('all'); }}
          className="p-2 rounded-lg bg-[color:var(--gg-card)] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-emerald-600 transition-colors"
          title="پاک‌کردن فیلترها"
          aria-label="پاک‌کردن فیلترها"
        >
          <Filter size={16} />
        </button>
        {loading && <RefreshCw size={16} className="animate-spin text-emerald-600" />}
      </div>

      {error && <div role="alert" className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 px-4 py-3 text-sm text-red-700 dark:text-red-300">{error}</div>}

      <Card title="نتایج جستجو" subtitle={searched ? `${faNum(results.length)} نتیجه یافت شد` : 'برای شروع، عبارت جستجو را وارد کنید'}>
        <div className="space-y-3 -mx-2">
          {results.map((item) => (
            <div key={`${item.collection}-${item.id}`} className="flex items-start gap-4 p-4 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 flex-shrink-0 text-xs font-bold">
                {(collectionLabels[item.collection] ?? '?').charAt(0)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                    {collectionLabels[item.collection] ?? item.collection}
                  </span>
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{titleOf(item)}</p>
                </div>
                <p className="text-xs text-slate-500 truncate">{descOf(item) || '—'}</p>
              </div>
              {item.updatedAt && <span className="text-xs text-slate-400 whitespace-nowrap">{new Date(item.updatedAt).toLocaleDateString('fa-IR')}</span>}
            </div>
          ))}
          {searched && results.length === 0 && !loading && (
            <p className="text-center text-sm text-slate-500 dark:text-slate-400 py-8">نتیجه‌ای برای این جستجو یافت نشد.</p>
          )}
        </div>
      </Card>
    </div>
  );
}
