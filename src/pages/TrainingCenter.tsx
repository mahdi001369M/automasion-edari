import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, EmptyState } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Search, CheckCircle2, GraduationCap } from 'lucide-react';
import { trainingRegistry, allTrainingKeys } from '../lib/training';

const PROGRESS_KEY = 'gg_training_progress';
function loadProgress(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(PROGRESS_KEY) || '[]')); } catch { return new Set(); }
}

export function TrainingCenter() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [progress] = useState(loadProgress());

  const items = useMemo(() => {
    const term = query.trim().toLowerCase();
    return allTrainingKeys()
      .map((k) => trainingRegistry[k])
      .filter((t) => !term || t.title.toLowerCase().includes(term) || t.purpose.toLowerCase().includes(term));
  }, [query]);

  const completed = allTrainingKeys().filter((k) => progress.has(k)).length;
  const total = allTrainingKeys().length;

  return (
    <div className="animate-fadeIn space-y-5">
      <div>
        <div className="mb-1.5 flex flex-wrap items-center gap-2">
          <Badge variant="brand" dot>مرکز آموزش</Badge>
          <Badge variant="gold">راهنمای کاربران</Badge>
        </div>
        <h1 className="text-xl font-extrabold text-brand-900 sm:text-2xl dark:text-cream-50">مرکز آموزش و راهنمای کاربران</h1>
        <p className="mt-1 text-xs text-brand-900/55 sm:text-sm dark:text-brand-300">
          پیشرفت: {completed} از {total} آموزش تکمیل شده
        </p>
      </div>

      <div className="relative max-w-md">
        <Search size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-brand-900/35" />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="جستجوی آموزش..." className="w-full rounded-xl border border-brand-900/15 bg-white/70 py-2 pr-9 pl-3 text-xs dark:border-brand-300/20 dark:bg-brand-950/40" />
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {items.map((t) => (
          <Card key={t.key} title={t.title} subtitle={t.purpose}>
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-brand-900/55 dark:text-brand-300">{t.audience}</span>
              {progress.has(t.key) && <CheckCircle2 size={16} className="text-emerald-600" />}
            </div>
            <button onClick={() => navigate(t.key)} className="mt-3 w-full rounded-lg bg-brand-700 px-3 py-1.5 text-[11px] font-semibold text-cream-50 hover:bg-brand-800">
              رفتن به صفحه
            </button>
          </Card>
        ))}
        {items.length === 0 && (
          <div className="col-span-full">
            <Card><EmptyState icon={<GraduationCap size={22} />} title="موردی یافت نشد" description="عبارت جستجو را تغییر دهید." /></Card>
          </div>
        )}
      </div>
    </div>
  );
}
