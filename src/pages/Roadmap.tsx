import { Link } from 'react-router-dom';
import {
  AlertTriangle, CheckCircle2, CircleDashed, Cloud, Database, HardDrive, KeyRound,
  Map, Radio, RefreshCcw, Route, Server, ShieldCheck, Smartphone, Table2, Timer,
} from 'lucide-react';
import { Card, StatCard } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { enterpriseModules } from '../data/enterpriseModules';
import { faNum } from '../lib/ui';

type State = 'ready' | 'partial' | 'pending';

const stateBadge: Record<State, { label: string; tone: string }> = {
  ready: { label: 'آماده', tone: 'emerald' },
  partial: { label: 'نیمه‌کاره', tone: 'orange' },
  pending: { label: 'انجام نشده', tone: 'slate' },
};

const modulesSummary: { title: string; icon: typeof Map; ui: State; storage: State; automation: State; note: string }[] = [
  { title: 'داشبورد هوشمند مدیرعامل', icon: Map, ui: 'ready', storage: 'ready', automation: 'partial', note: 'اعداد واقعی از KPI سرور؛ تحلیل پیشنهادی هنوز به مدل وصل نیست' },
  ...enterpriseModules.map((module) => ({
    title: module.title,
    icon: module.icon,
    ui: 'ready' as State,
    storage: 'ready' as State,
    automation: (module.implExtra?.some((item) => item.state === 'pending') ? 'pending' : 'partial') as State,
    note: module.implExtra?.map((item) => item.label).join('، ') || 'اتوماسیون اختصاصی این ماژول تعریف نشده است',
  })),
];

const architecture: { title: string; icon: typeof Server; state: State; detail: string }[] = [
  { title: 'سرور مرکزی', icon: Server, state: 'ready', detail: 'Worker + D1 + R2 روی همان محیط انتشار سامانه' },
  { title: 'Edge Server برای کارخانه‌ها', icon: Cloud, state: 'pending', detail: 'سرویس لبهٔ مستقل و کش محلی پیاده‌سازی نشده است' },
  { title: 'عملکرد آفلاین عملیات ضروری', icon: HardDrive, state: 'partial', detail: 'تغییر مجموعه‌ها در مرورگر صف می‌شود و پس از اتصال ارسال می‌گردد؛ ورود و برخی گزارش‌ها آفلاین کار نمی‌کنند' },
  { title: 'همگام‌سازی خودکار و مدیریت تعارض', icon: RefreshCcw, state: 'ready', detail: 'ارسال مجدد صف + بررسی نسخه (409) + ادغام هوشمند فیلدی (3-way merge) فعال است' },
  { title: 'ثبت تاریخچهٔ تغییرات', icon: Table2, state: 'ready', detail: 'هر نوشتن در جدول audit_log با کاربر، پیش و پس از تغییر ثبت می‌شود' },
  { title: 'پشتیبان‌گیری و بازیابی', icon: Database, state: 'ready', detail: 'پشتیبان‌گیری دستی/زمان‌بندی‌شده و بازیابی از صفحهٔ پشتیبان‌گیری' },
  { title: 'امنیت چندلایه', icon: ShieldCheck, state: 'ready', detail: 'نشست کوکی، CSRF، محدودیت تلاش ورود، کنترل نقش و کارخانه، MFA (TOTP + backup codes) و IP allowlist فعال است' },
  { title: 'API یکپارچه', icon: Route, state: 'ready', detail: 'مسیرهای /api با توکن یکپارچگی برای سامانه‌های بیرونی' },
  { title: 'اعلان Push واقعی', icon: Radio, state: 'ready', detail: 'Service Worker + VAPID + اشتراک Web Push + اعلان درون‌برنامه‌ای؛ تحویل end-to-end تأیید شد' },
  { title: 'رابط فارسی، RTL و تقویم شمسی', icon: Smartphone, state: 'ready', detail: 'کل رابط فارسی/RTL و تاریخ‌ها شمسی؛ چیدمان واکنش‌گرا برای دسکتاپ و موبایل' },
];

const plan: { step: string; state: State; detail: string }[] = [
  { step: '۱. بررسی امکانات موجود و فهرست کمبودها', state: 'ready', detail: '۲۹ صفحهٔ موجود بررسی و با ۱۸ ماژول درخواستی مقایسه شد؛ از ساخت قابلیت تکراری پرهیز شد' },
  { step: '۲. نقشهٔ معماری و وابستگی‌ها', state: 'ready', detail: 'همین صفحه + سند docs/ROADMAP.md' },
  { step: '۳. طراحی UI/UX ماژول‌ها', state: 'ready', detail: 'قالب یکسان فهرست/فیلتر/فرم/گزارش با تم سازمانی' },
  { step: '۴. توسعهٔ هر ماژول', state: 'ready', detail: '۱۷ ماژول رکوردمحور + داشبورد مدیرعامل + مرکز AI + ساختار سازمانی' },
  { step: '۵. اتصال به سیستم مرکزی', state: 'partial', detail: 'اتصال داده و ذخیره‌سازی انجام شده؛ موتور گردش کار برای ماژول‌های جدید وصل نشده' },
  { step: '۶. تست امنیت، عملکرد و صحت اطلاعات', state: 'partial', detail: 'تست واحد و بیلد اجرا می‌شود؛ تست بار و نفوذ انجام نشده' },
  { step: '۷. تست مستقل هر کارخانه', state: 'partial', detail: 'نمای هر کارخانه فعال است؛ سناریوی کامل نقش‌های هر کارخانه آزمایش نشده' },
  { step: '۸. تست قطع اینترنت و همگام‌سازی', state: 'partial', detail: 'منطق صف و ارسال مجدد وجود دارد؛ تست خودکار قطع/وصل نوشته نشده' },
  { step: '۹. گزارش نهایی و نمایش HTML', state: 'ready', detail: 'همین سامانه در پیش‌نمایش قابل مشاهده است؛ فایل ZIP تحویل داده نشده' },
];

export function Roadmap() {
  const ready = modulesSummary.filter((module) => module.ui === 'ready').length;
  const pendingAutomation = modulesSummary.filter((module) => module.automation === 'pending').length;

  return (
    <div className="animate-fadeIn space-y-5">
      <div>
        <div className="mb-1.5 flex flex-wrap items-center gap-2">
          <Badge variant="gold" dot>نقشه راه</Badge>
          <Badge variant="brand">فاز نمایش کامل رابط کاربری</Badge>
        </div>
        <h1 className="text-xl font-extrabold text-brand-900 sm:text-2xl dark:text-cream-50">نقشهٔ راه توسعهٔ سازمانی</h1>
        <p className="mt-1 max-w-3xl text-xs leading-6 text-brand-900/55 sm:text-sm dark:text-brand-300">
          هدف این فاز، ساخت نمای کامل و قابل مشاهدهٔ همهٔ بخش‌ها است؛ هیچ قابلیتی بدون مشخص‌کردن وضعیت واقعی پیاده‌سازی معرفی نشده است.
          مستند متنی همین نقشه در <span className="font-semibold">docs/ROADMAP.md</span> مخزن نگه‌داری می‌شود.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard title="ماژول با رابط آماده" value={faNum(ready)} icon={<CheckCircle2 size={20} />} color="emerald" />
        <StatCard title="ماژول با ذخیره‌سازی واقعی" value={faNum(ready)} icon={<Database size={20} />} color="brand" />
        <StatCard title="اتوماسیون ناتمام" value={faNum(pendingAutomation)} icon={<AlertTriangle size={20} />} color="orange" />
        <StatCard title="گام‌های کامل‌شده" value={`${faNum(plan.filter((item) => item.state === 'ready').length)} از ${faNum(plan.length)}`} icon={<CircleDashed size={20} />} color="purple" />
      </div>

      <Card title="وضعیت ماژول‌ها" subtitle="رابط کاربری، ذخیره‌سازی و اتوماسیون هر ماژول جداگانه ارزیابی شده است">
        <div className="-mx-5 overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-y border-brand-900/8 bg-cream-50/70 text-brand-900/60 dark:border-brand-300/10 dark:bg-brand-950/40 dark:text-brand-300">
                {['ماژول', 'رابط کاربری', 'ذخیره‌سازی', 'اتوماسیون', 'توضیح وضعیت'].map((head) => (
                  <th key={head} className="whitespace-nowrap px-4 py-2.5 text-right font-semibold">{head}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-900/8 dark:divide-brand-300/10">
              {modulesSummary.map((module) => {
                const Icon = module.icon;
                return (
                  <tr key={module.title} className="hover:bg-cream-50/60 dark:hover:bg-brand-300/5">
                    <td className="px-4 py-2.5">
                      <span className="flex items-center gap-2 font-semibold text-brand-900 dark:text-cream-50">
                        <Icon size={14} className="shrink-0 text-brand-600 dark:text-gold-300" aria-hidden />
                        {module.title}
                      </span>
                    </td>
                    <td className="px-4 py-2.5"><Badge variant={stateBadge[module.ui].tone}>{stateBadge[module.ui].label}</Badge></td>
                    <td className="px-4 py-2.5"><Badge variant={stateBadge[module.storage].tone}>{stateBadge[module.storage].label}</Badge></td>
                    <td className="px-4 py-2.5"><Badge variant={stateBadge[module.automation].tone}>{stateBadge[module.automation].label}</Badge></td>
                    <td className="px-4 py-2.5 text-[11px] leading-5 text-brand-900/60 dark:text-brand-300">{module.note}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[11px] text-brand-900/50 dark:text-brand-300">
          صفحه‌های ماژول‌ها: {enterpriseModules.slice(0, 6).map((module) => (
            <Link key={module.id} to={module.path} className="mr-2 font-semibold text-brand-700 hover:underline dark:text-gold-300">{module.title.split('(')[0]}</Link>
          ))}
          و {faNum(enterpriseModules.length - 6)} ماژول دیگر در منوی «ماژول‌های سازمانی».
        </p>
      </Card>

      <Card title="قابلیت‌های معماری و پایداری" subtitle="آنچه واقعاً پیاده شده در برابر آنچه باقی مانده">
        <div className="grid gap-2 md:grid-cols-2">
          {architecture.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="rounded-xl border border-brand-900/8 px-3 py-2.5 dark:border-brand-300/10">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-xs font-bold text-brand-900 dark:text-cream-50">
                    <Icon size={14} className="text-brand-600 dark:text-gold-300" aria-hidden /> {item.title}
                  </span>
                  <Badge variant={stateBadge[item.state].tone}>{stateBadge[item.state].label}</Badge>
                </div>
                <p className="mt-1 text-[11px] leading-5 text-brand-900/55 dark:text-brand-300">{item.detail}</p>
              </div>
            );
          })}
        </div>
      </Card>

      <Card title="روش اجرای مأموریت" subtitle="گام‌ها بر پایهٔ همان دستوری که تعریف شد">
        <ol className="space-y-2">
          {plan.map((item) => (
            <li key={item.step} className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-brand-900/8 px-3 py-2 dark:border-brand-300/10">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-brand-900 dark:text-cream-50">{item.step}</p>
                <p className="mt-0.5 text-[11px] leading-5 text-brand-900/55 dark:text-brand-300">{item.detail}</p>
              </div>
              <Badge variant={stateBadge[item.state].tone}>{stateBadge[item.state].label}</Badge>
            </li>
          ))}
        </ol>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card title="امنیت و دسترسی" subtitle="پایهٔ اجراشده">
          <ul className="space-y-2 text-xs leading-6 text-brand-900/75 dark:text-brand-300">
            <li className="flex gap-2"><KeyRound size={14} className="mt-1 shrink-0 text-brand-600 dark:text-gold-300" aria-hidden /> دسترسی مبتنی بر نقش، واحد و مجموعه؛ بررسی در سرور انجام می‌شود.</li>
            <li className="flex gap-2"><ShieldCheck size={14} className="mt-1 shrink-0 text-brand-600 dark:text-gold-300" aria-hidden /> نشست امن، محافظت CSRF و محدودیت تلاش ورود.</li>
            <li className="flex gap-2"><Timer size={14} className="mt-1 shrink-0 text-brand-600 dark:text-gold-300" aria-hidden /> تاریخچهٔ کامل تغییرات با کاربر عامل و زمان.</li>
          </ul>
        </Card>
        <Card title="گزارش‌گیری" subtitle="خروجی واقعی">
          <ul className="space-y-2 text-xs leading-6 text-brand-900/75 dark:text-brand-300">
            <li>• هر ماژول خروجی CSV با دادهٔ همان فهرست دارد (Excel آن را می‌خواند).</li>
            <li>• چاپ/PDF از طریق چاپ سند HTML مستقل انجام می‌شود.</li>
            <li>• گزارش‌های تجمیعی صفحهٔ «تحلیل و شاخص‌ها» و داشبورد مدیرعامل از دادهٔ سرور ساخته می‌شوند.</li>
            <li className="text-brand-900/50">• خروجی رسمی PDF با قالب سازمانی (بدون دیالوگ چاپ مرورگر) پیاده‌سازی نشده است.</li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
