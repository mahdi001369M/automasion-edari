import type { ReactNode } from 'react';
import { FlaskConical } from 'lucide-react';

const variants: Record<string, string> = {
  brand: 'bg-brand-900/8 text-brand-800 ring-brand-900/12 dark:bg-brand-300/12 dark:text-brand-300 dark:ring-brand-300/20',
  emerald: 'bg-brand-600/10 text-brand-700 ring-brand-600/20 dark:bg-brand-300/12 dark:text-brand-300 dark:ring-brand-300/20',
  gold: 'bg-gold-500/16 text-gold-700 ring-gold-600/25 dark:bg-gold-500/15 dark:text-gold-300 dark:ring-gold-500/25',
  blue: 'bg-sky-500/12 text-sky-700 ring-sky-500/20 dark:bg-sky-400/12 dark:text-sky-300 dark:ring-sky-400/20',
  red: 'bg-red-500/12 text-red-700 ring-red-500/20 dark:bg-red-400/12 dark:text-red-300 dark:ring-red-400/20',
  orange: 'bg-orange-500/14 text-orange-700 ring-orange-500/20 dark:bg-orange-400/12 dark:text-orange-300 dark:ring-orange-400/20',
  slate: 'bg-brand-900/6 text-brand-900/70 ring-brand-900/10 dark:bg-brand-300/10 dark:text-brand-300 dark:ring-brand-300/15',
  purple: 'bg-violet-500/12 text-violet-700 ring-violet-500/20 dark:bg-violet-400/12 dark:text-violet-300 dark:ring-violet-400/20',
};

export function Badge({ children, variant = 'slate', className = '', dot = false }: { children: ReactNode; variant?: string; className?: string; dot?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${variants[variant] || variants.slate} ${className}`}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" aria-hidden />}
      {children}
    </span>
  );
}

/** برچسب صریح داده نمونه؛ هیچ داده آزمایشی به‌عنوان داده واقعی نمایش داده نمی‌شود */
export function DemoBadge({ className = '' }: { className?: string }) {
  return (
    <Badge variant="gold" className={className}>
      <FlaskConical size={11} aria-hidden /> داده آزمایشی
    </Badge>
  );
}

const statusMap: Record<string, { label: string; variant: string }> = {
  active: { label: 'فعال', variant: 'emerald' },
  inactive: { label: 'غیرفعال', variant: 'slate' },
  'on-leave': { label: 'مرخصی', variant: 'orange' },
  pending: { label: 'در انتظار', variant: 'orange' },
  approved: { label: 'تأیید شده', variant: 'emerald' },
  rejected: { label: 'رد شده', variant: 'red' },
  'in-review': { label: 'در بررسی', variant: 'blue' },
  draft: { label: 'پیش‌نویس', variant: 'slate' },
  archived: { label: 'بایگانی', variant: 'slate' },
  completed: { label: 'انجام شده', variant: 'emerald' },
  overdue: { label: 'عقب افتاده', variant: 'red' },
  'in-progress': { label: 'در حال انجام', variant: 'blue' },
  todo: { label: 'انجام‌نشده', variant: 'slate' },
  review: { label: 'در بررسی', variant: 'purple' },
  done: { label: 'انجام شده', variant: 'emerald' },
  expiring: { label: 'نزدیک به پایان', variant: 'orange' },
  expired: { label: 'منقضی', variant: 'red' },
  terminated: { label: 'فسخ شده', variant: 'red' },
  open: { label: 'باز', variant: 'blue' },
  resolved: { label: 'حل شده', variant: 'emerald' },
  closed: { label: 'بسته شده', variant: 'slate' },
  maintenance: { label: 'در حال سرویس', variant: 'orange' },
  broken: { label: 'معیوب', variant: 'red' },
  retired: { label: 'از رده خارج', variant: 'slate' },
  scheduled: { label: 'برنامه‌ریزی شده', variant: 'blue' },
  cancelled: { label: 'لغو شده', variant: 'red' },
};

export function StatusBadge({ status }: { status: string }) {
  const info = statusMap[status] || { label: status || 'نامشخص', variant: 'slate' };
  return <Badge variant={info.variant} dot>{info.label}</Badge>;
}

const priorityMap: Record<string, { label: string; variant: string }> = {
  low: { label: 'پایین', variant: 'slate' },
  medium: { label: 'متوسط', variant: 'blue' },
  high: { label: 'بالا', variant: 'orange' },
  urgent: { label: 'فوری', variant: 'red' },
  'عادی': { label: 'عادی', variant: 'slate' },
  'محرمانه': { label: 'محرمانه', variant: 'orange' },
  'فوق محرمانه': { label: 'فوق محرمانه', variant: 'red' },
};

export function PriorityBadge({ priority }: { priority: string }) {
  const info = priorityMap[priority] || { label: priority || '—', variant: 'slate' };
  return <Badge variant={info.variant}>{info.label}</Badge>;
}
