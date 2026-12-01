import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bot, Brain, Building2, FileSearch, FileText, Gauge, ListChecks, Lock,
  ShieldCheck, Sparkles, TrendingUp, Users, Wallet, Workflow,
} from 'lucide-react';
import { Card, StatCard } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { api, type AiStatus } from '../lib/api';
import { faNum } from '../lib/ui';

const assistants = [
  { id: 'ceo', title: 'دستیار مدیرعامل', note: 'خلاصهٔ وضعیت هلدینگ و پاسخ به پرسش‌های مدیریتی', icon: Sparkles, state: 'partial' as const, detail: 'از دستیار عمومی سامانه استفاده می‌کند؛ شخصیت و دسترسی اختصاصی مدیرعامل تعریف نشده است' },
  { id: 'factory', title: 'دستیار مدیران کارخانه', note: 'تحلیل داده‌های یک کارخانه', icon: Building2, state: 'partial' as const, detail: 'پرسش با ذکر نام کارخانه در دستیار عمومی پاسخ داده می‌شود' },
  { id: 'reports', title: 'تحلیل گزارش‌های سازمانی', note: 'جمع‌بندی شاخص‌ها و روندها', icon: Gauge, state: 'pending' as const, detail: 'تحلیل خودکار دوره‌ای اجرا نمی‌شود' },
  { id: 'docs', title: 'جست‌وجوی هوشمند اسناد', note: 'یافتن سند بر پایهٔ معنا', icon: FileSearch, state: 'pending' as const, detail: 'جست‌وجوی فعلی متنی است (صفحهٔ جستجوی سراسری)' },
  { id: 'letters', title: 'خلاصه‌سازی مکاتبات', note: 'خلاصهٔ نامه و پیشنهاد پاسخ', icon: FileText, state: 'partial' as const, detail: 'متن نامه را می‌توانید در دستیار بچسبانید؛ دکمهٔ خلاصه‌سازی در صفحهٔ نامه‌ها وجود ندارد' },
  { id: 'workflow', title: 'پیشنهاد گردش کار', note: 'پیشنهاد مسیر تأیید و مسئول', icon: Workflow, state: 'pending' as const, detail: 'نیازمند اتصال به موتور گردش کار است' },
  { id: 'forecast', title: 'پیش‌بینی هزینه و تأخیر', note: 'برآورد بر پایهٔ داده‌های تاریخی', icon: TrendingUp, state: 'pending' as const, detail: 'مدل پیش‌بینی و دادهٔ آموزشی متصل نشده است' },
  { id: 'kpi', title: 'تحلیل عملکرد کارکنان', note: 'کمک به ارزیابی و بازخورد', icon: Users, state: 'pending' as const, detail: 'امتیاز KPI فعلاً دستی ثبت می‌شود' },
];

const stateBadge = {
  ready: { label: 'آماده و متصل', tone: 'emerald' },
  partial: { label: 'نیمه‌کاره', tone: 'orange' },
  pending: { label: 'پیاده‌سازی نشده', tone: 'slate' },
};

export function AICenter() {
  const [status, setStatus] = useState<AiStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setStatus(await api.aiStatus());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'وضعیت سرویس هوش مصنوعی خوانده نشد');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  return (
    <div className="animate-fadeIn space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <Badge variant="purple" dot>مرکز هوش مصنوعی</Badge>
            <Badge variant="gold">چندمدلی</Badge>
          </div>
          <h1 className="text-xl font-extrabold text-brand-900 sm:text-2xl dark:text-cream-50">مرکز هوش مصنوعی GOLDEN GROUP</h1>
          <p className="mt-1 text-xs text-brand-900/55 sm:text-sm dark:text-brand-300">
            دستیارها، مدل‌ها و قواعد دسترسی؛ وضعیت هر بخش بر پایهٔ همان چیزی است که واقعاً کار می‌کند.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => void load()} loading={loading}>به‌روزرسانی وضعیت</Button>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-500/25 bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">{error}</div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard title="وضعیت سرویس" value={status?.configured ? 'متصل' : 'پیکربندی‌نشده'} icon={<Bot size={20} />} color={status?.configured ? 'emerald' : 'orange'} loading={loading} hint="بر پایهٔ کلید سرویس روی سرور" />
        <StatCard title="ارائه‌دهنده" value={status?.provider ?? '—'} icon={<Brain size={20} />} color="brand" loading={loading} />
        <StatCard title="مدل پیش‌فرض" value={status?.model ?? '—'} icon={<Sparkles size={20} />} color="purple" loading={loading} />
        <StatCard title="مدل‌های مجاز" value={faNum(status?.models.length ?? 0)} icon={<ShieldCheck size={20} />} color="gold" loading={loading} />
      </div>

      <Card title="مدل‌های قابل انتخاب" subtitle="فهرست از منبع مشترک فرانت و سرور خوانده می‌شود">
        <div className="grid gap-2 sm:grid-cols-2">
          {(status?.models ?? []).map((model) => (
            <div key={model.id} className="rounded-xl border border-brand-900/8 px-3 py-2.5 dark:border-brand-300/10">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-brand-900 dark:text-cream-50" dir="ltr">{model.label}</p>
                <Badge variant="blue">{model.tier}</Badge>
              </div>
              <p className="mt-1 text-[11px] leading-5 text-brand-900/55 dark:text-brand-300">{model.note}</p>
            </div>
          ))}
          {!loading && !(status?.models.length) && (
            <p className="text-xs text-brand-900/55 dark:text-brand-300">فهرست مدل‌ها در دسترس نیست.</p>
          )}
        </div>
        <p className="mt-3 text-[11px] leading-5 text-brand-900/50 dark:text-brand-300">
          اتصال به ارائه‌دهندهٔ دیگر (Azure OpenAI، Gemini، Claude یا مدل داخلی) نیازمند پیاده‌سازی آداپتور جداگانه است و فعلاً در کد وجود ندارد؛ افزودن نام ارائه‌دهنده بدون آداپتور، صرفاً نمایشی می‌شد و انجام نشد.
        </p>
      </Card>

      <Card title="دستیارهای تخصصی" subtitle="وضعیت واقعی هر دستیار مشخص شده است">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {assistants.map((assistant) => (
            <div key={assistant.id} className="flex h-full flex-col rounded-xl border border-brand-900/8 p-3 dark:border-brand-300/10">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-900/5 text-brand-700 dark:bg-brand-300/10 dark:text-gold-300">
                  <assistant.icon size={16} aria-hidden />
                </span>
                <Badge variant={stateBadge[assistant.state].tone}>{stateBadge[assistant.state].label}</Badge>
              </div>
              <p className="text-xs font-bold text-brand-900 dark:text-cream-50">{assistant.title}</p>
              <p className="mt-1 text-[11px] leading-5 text-brand-900/55 dark:text-brand-300">{assistant.note}</p>
              <p className="mt-1.5 text-[11px] leading-5 text-brand-900/45 dark:text-brand-300">{assistant.detail}</p>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="دسترسی هوش مصنوعی به اطلاعات" subtitle="قاعدهٔ اجراشده در سامانه" action={<Badge variant="emerald"><Lock size={11} /> نقش‌محور</Badge>}>
          <ul className="space-y-2 text-xs leading-6 text-brand-900/75 dark:text-brand-300">
            <li className="flex gap-2"><ListChecks size={14} className="mt-1 shrink-0 text-brand-600 dark:text-gold-300" aria-hidden /> پاسخ‌های دستیار از داده‌های همان حساب کاربر ساخته می‌شود؛ سرور پیش از تولید پاسخ، دسترسی کاربر را بررسی می‌کند.</li>
            <li className="flex gap-2"><ListChecks size={14} className="mt-1 shrink-0 text-brand-600 dark:text-gold-300" aria-hidden /> کاربر یک کارخانه، دادهٔ کارخانهٔ دیگر را در پاسخ نمی‌بیند.</li>
            <li className="flex gap-2"><ListChecks size={14} className="mt-1 shrink-0 text-brand-600 dark:text-gold-300" aria-hidden /> اسناد محرمانه و فوق‌محرمانه بدون مجوز صریح در زمینهٔ پرسش قرار نمی‌گیرند.</li>
          </ul>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link to="/ai" className="text-[11px] font-bold text-brand-700 hover:underline dark:text-gold-300">گفت‌وگو با دستیار ←</Link>
            <Link to="/users" className="text-[11px] font-bold text-brand-700 hover:underline dark:text-gold-300">مدیریت نقش و دسترسی ←</Link>
          </div>
        </Card>

        <Card title="وضعیت پیاده‌سازی هوش مصنوعی">
          <ul className="space-y-2">
            {[
              { label: 'گفت‌وگوی متنی با مدل', state: 'ready' as const, detail: 'صفحهٔ دستیار هوش مصنوعی موجود و به سرویس سرور وصل است' },
              { label: 'انتخاب مدل', state: 'ready' as const, detail: 'مدل انتخابی کاربر به سرور ارسال و در فهرست مجاز بررسی می‌شود' },
              { label: 'دستیارهای تخصصی هلدینگ', state: 'partial' as const, detail: 'قالب صفحه آماده است؛ دستیار مستقل با شخصیت و ابزار اختصاصی وجود ندارد' },
              { label: 'RAG روی اسناد سازمان', state: 'ready' as const, detail: 'بازیابی کلیدواژه‌ای با بسط مترادف‌ها + دستیار تخصصی بر اساس پرسش فعال است' },
              { label: 'پیش‌بینی هزینه و تأخیر', state: 'pending' as const, detail: 'مدل آماری/ML متصل نیست' },
            ].map((item) => (
              <li key={item.label} className="rounded-xl border border-brand-900/8 px-3 py-2 dark:border-brand-300/10">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-brand-900 dark:text-cream-50">{item.label}</span>
                  <Badge variant={stateBadge[item.state].tone}>{stateBadge[item.state].label}</Badge>
                </div>
                <p className="mt-1 text-[11px] leading-5 text-brand-900/55 dark:text-brand-300">{item.detail}</p>
              </li>
            ))}
          </ul>
          <p className="mt-3 flex items-center gap-1.5 text-[11px] text-brand-900/50 dark:text-brand-300">
            <Wallet size={12} aria-hidden /> مصرف هر پرسش از اعتبار کلید سرویس هوش مصنوعی سازمان کسر می‌شود.
          </p>
        </Card>
      </div>
    </div>
  );
}
