import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, ChevronLeft, Coffee, Factory, Landmark, Network, Sprout, Users } from 'lucide-react';
import { Card, StatCard } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { useApp } from '../context/AppContext';
import { api, type Kpis } from '../lib/api';
import { faNum, usePersistedState } from '../lib/ui';

const defaultUnits = [
  'مدیریت مرکزی', 'مالی و حسابداری', 'منابع انسانی', 'بازرگانی و خرید',
  'تولید و کنترل کیفیت', 'فناوری اطلاعات', 'HSE و محیط زیست', 'حقوقی و قراردادها',
];

const divisions = [
  { id: 'agri', name: 'بخش کشاورزی', note: 'مزارع، آبیاری و تأمین علوفه', icon: Sprout },
  { id: 'livestock', name: 'بخش دامپروری', note: 'دام شیری و پرواربندی', icon: Coffee },
];

export function OrgStructure() {
  const { factories, setSelectedFactory } = useApp();
  const navigate = useNavigate();
  const [kpis, setKpis] = useState<Kpis | null>(null);
  const [loading, setLoading] = useState(true);
  const [units, setUnits] = usePersistedState<string[]>('gg_org_units_v1', defaultUnits);
  const [newUnit, setNewUnit] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setKpis(await api.kpis());
    } catch {
      /* نمایش بدون اعداد */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const rowsOf = (companyId: string) => kpis?.byCompany.find((row) => row.company === companyId);

  return (
    <div className="animate-fadeIn space-y-5">
      <div>
        <div className="mb-1.5 flex flex-wrap items-center gap-2">
          <Badge variant="brand" dot>ساختار سازمانی</Badge>
          <Badge variant="gold">یکپارچگی سه کارخانه</Badge>
        </div>
        <h1 className="text-xl font-extrabold text-brand-900 sm:text-2xl dark:text-cream-50">ساختار هلدینگ GOLDEN GROUP</h1>
        <p className="mt-1 text-xs text-brand-900/55 sm:text-sm dark:text-brand-300">
          مدیریت مرکزی، سه کارخانهٔ تولیدی و دو بخش کشاورزی و دامپروری؛ هر کارخانه داشبورد و دادهٔ مستقل دارد.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard title="کارخانه‌های تولیدی" value={faNum(factories.length)} icon={<Factory size={20} />} color="brand" />
        <StatCard title="بخش‌های پشتیبان" value={faNum(divisions.length)} icon={<Sprout size={20} />} color="emerald" />
        <StatCard title="کارکنان ثبت‌شده" value={faNum(kpis?.total.employees ?? 0)} icon={<Users size={20} />} color="gold" to="/hr" loading={loading} />
        <StatCard title="واحدهای ستادی" value={faNum(units.length)} icon={<Network size={20} />} color="purple" />
      </div>

      <Card title="درخت سازمان" subtitle="سطح ۱: هلدینگ — سطح ۲: کارخانه/بخش — سطح ۳: واحدها">
        <div className="space-y-4">
          <div className="flex items-center gap-2 rounded-xl bg-brand-900 px-4 py-3 text-cream-50">
            <Landmark size={18} className="text-gold-300" aria-hidden />
            <div>
              <p className="text-sm font-extrabold">GOLDEN GROUP — مدیریت مرکزی</p>
              <p className="text-[11px] text-brand-300">سیاست‌گذاری، تأیید نهایی، گزارش تجمیعی</p>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            {factories.map((factory) => {
              const row = rowsOf(factory.id);
              return (
                <div key={factory.id} className="rounded-xl border border-brand-900/10 p-3 dark:border-brand-300/15">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold text-brand-900 dark:text-cream-50">{factory.name}</p>
                      <p className="mt-0.5 text-[10px] text-brand-900/45 dark:text-brand-300" dir="ltr">{factory.nameEn}</p>
                    </div>
                    <Building2 size={16} className="shrink-0 text-brand-600 dark:text-gold-300" aria-hidden />
                  </div>
                  <dl className="mt-2 grid grid-cols-3 gap-1 text-center">
                    {[
                      { label: 'نامه', value: row?.letters },
                      { label: 'کارمند', value: row?.employees },
                      { label: 'دارایی', value: row?.assets },
                    ].map((item) => (
                      <div key={item.label} className="rounded-lg bg-cream-50 px-1 py-1.5 dark:bg-brand-950/50">
                        <dt className="text-[10px] text-brand-900/45 dark:text-brand-300">{item.label}</dt>
                        <dd className="tabular text-xs font-bold text-brand-900 dark:text-cream-50">{faNum(item.value ?? 0)}</dd>
                      </div>
                    ))}
                  </dl>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="mt-2 w-full"
                    icon={<ChevronLeft size={14} />}
                    onClick={() => { setSelectedFactory(factory.id); navigate('/dashboard/factory'); }}
                  >
                    داشبورد مستقل
                  </Button>
                </div>
              );
            })}
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {divisions.map((division) => (
              <div key={division.id} className="rounded-xl border border-dashed border-brand-900/20 p-3 dark:border-brand-300/20">
                <p className="flex items-center gap-2 text-xs font-extrabold text-brand-900 dark:text-cream-50">
                  <division.icon size={15} aria-hidden /> {division.name}
                  <Badge variant="slate">بخش</Badge>
                </p>
                <p className="mt-1 text-[11px] text-brand-900/55 dark:text-brand-300">{division.note}</p>
                <p className="mt-2 text-[11px] leading-5 text-brand-900/45 dark:text-brand-300">
                  دادهٔ این بخش در ماژول‌های بودجه، پروژه‌ها و خرید به‌صورت مجموعهٔ مستقل ثبت می‌شود؛ داشبورد اختصاصی برای آن ساخته نشده است.
                </p>
              </div>
            ))}
          </div>

          <div>
            <p className="mb-2 text-[11px] font-bold text-brand-900/60 dark:text-brand-300">واحدهای ستادی و پشتیبانی (قابل ویرایش)</p>
            <div className="flex flex-wrap gap-1.5">
              {units.map((unit) => (
                <span key={unit} className="inline-flex items-center gap-1 rounded-lg bg-brand-900/5 px-2 py-1 text-[11px] text-brand-900/75 dark:bg-brand-300/10 dark:text-brand-300">
                  {unit}
                  <button onClick={() => setUnits((prev) => prev.filter((u) => u !== unit))} className="text-red-500 hover:text-red-700" aria-label={`حذف ${unit}`}>×</button>
                </span>
              ))}
            </div>
            <div className="mt-2 flex items-center gap-2">
              <input value={newUnit} onChange={(e) => setNewUnit(e.target.value)} placeholder="افزودن واحد جدید" className="flex-1 rounded-lg border border-brand-900/15 px-2 py-1 text-xs dark:border-brand-300/20 dark:bg-brand-950/40" />
              <button
                onClick={() => { if (newUnit.trim()) { setUnits((prev) => [...prev, newUnit.trim()]); setNewUnit(''); } }}
                className="rounded-lg bg-brand-700 px-3 py-1 text-xs text-cream-50 hover:bg-brand-800"
              >افزودن</button>
            </div>
          </div>
        </div>
      </Card>

      <Card title="جداسازی داده بین مجموعه‌ها" subtitle="قاعدهٔ اجراشده در سرور">
        <ul className="grid gap-2 text-xs leading-6 text-brand-900/75 md:grid-cols-2 dark:text-brand-300">
          <li>• هر رکورد متعلق به یک مجموعه است و کاربران یک کارخانه فقط دادهٔ همان کارخانه را می‌بینند.</li>
          <li>• مدیرعامل و نقش‌های ستادی، نمای تجمیعی همهٔ مجموعه‌ها را می‌بینند.</li>
          <li>• انتخاب «مجموعهٔ فعال» در نوار کنار، دامنهٔ نمایش صفحه‌های دارای فیلتر مجموعه را تغییر می‌دهد.</li>
          <li>• تغییر تم هر مجموعه به‌صورت مستقل توسط مدیر تنظیم می‌شود.</li>
        </ul>
      </Card>
    </div>
  );
}
