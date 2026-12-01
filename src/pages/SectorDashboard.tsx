import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Card, EmptyState, StatCard } from '../components/ui/Card';
import { FileText, CheckSquare, FileSignature, Folder } from 'lucide-react';
import { api } from '../lib/api';
import { faNum } from '../lib/ui';

const SECTOR_META: Record<string, { name: string; color: string }> = {
  agri: { name: 'بخش کشاورزی', color: '#355840' },
  livestock: { name: 'بخش دامپروری', color: '#D49B41' },
};

export function SectorDashboard() {
  const { sector } = useParams<{ sector: string }>();
  const key = sector === 'livestock' ? 'livestock' : 'agri';
  const meta = SECTOR_META[key];
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const collections = ['gg_letters_v1', 'gg_tasks_v1', 'gg_contracts_v1', 'gg_documents_v1', 'gg_projects_v1'];
        const result: Record<string, number> = {};
        for (const c of collections) {
          try {
            const res = await api.getCollection<Record<string, unknown>>(c);
            result[c] = (res.items || []).filter((r) => (r as { factoryId?: string; company?: string }).factoryId === key || (r as { company?: string }).company === key).length;
          } catch { result[c] = 0; }
        }
        if (active) setCounts(result);
      } finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [key]);

  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <div className="animate-fadeIn space-y-5">
      <div>
        <h1 className="text-xl font-extrabold text-brand-900 sm:text-2xl dark:text-cream-50">داشبورد {meta.name}</h1>
        <p className="mt-1 text-xs text-brand-900/55 sm:text-sm dark:text-brand-300">نمای اختصاصی {meta.name} — فقط داده‌های همین بخش</p>
      </div>
      <div className="gg-card flex items-center gap-3 p-5" style={{ borderRight: `4px solid ${meta.color}` }}>
        <div className="grid h-12 w-12 place-items-center rounded-2xl text-white font-bold" style={{ backgroundColor: meta.color }}>{meta.name.charAt(0)}</div>
        <div>
          <p className="text-base font-extrabold text-brand-900 dark:text-cream-50">{meta.name}</p>
          <p className="text-[11px] text-brand-900/55 dark:text-brand-300">{faNum(total)} رکورد ثبت‌شده</p>
        </div>
      </div>
      {loading ? (
        <div className="skeleton h-32 w-full" />
      ) : total === 0 ? (
        <Card><EmptyState icon={<span />} title="نبود اطلاعات" description={`برای ${meta.name} هنوز رکوردی ثبت نشده است.`} /></Card>
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard title="نامه‌ها" value={faNum(counts['gg_letters_v1'] ?? 0)} icon={<FileText size={20} />} />
          <StatCard title="وظایف" value={faNum(counts['gg_tasks_v1'] ?? 0)} icon={<CheckSquare size={20} />} />
          <StatCard title="قراردادها" value={faNum(counts['gg_contracts_v1'] ?? 0)} icon={<FileSignature size={20} />} />
          <StatCard title="اسناد" value={faNum(counts['gg_documents_v1'] ?? 0)} icon={<Folder size={20} />} />
        </div>
      )}
    </div>
  );
}