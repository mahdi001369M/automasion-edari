import type { ReactNode } from 'react';

const variants: Record<string, string> = {
  emerald: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
  gold: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
  blue: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  red: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
  orange: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400',
  slate: 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300',
  purple: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400',
};

export function Badge({ children, variant = 'slate', className = '' }: { children: ReactNode; variant?: string; className?: string }) {
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${variants[variant] || variants.slate} ${className}`}>
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; variant: string }> = {
    'active': { label: 'فعال', variant: 'emerald' },
    'inactive': { label: 'غیرفعال', variant: 'slate' },
    'on-leave': { label: 'مرخصی', variant: 'orange' },
    'pending': { label: 'در انتظار', variant: 'orange' },
    'approved': { label: 'تأیید شده', variant: 'emerald' },
    'rejected': { label: 'رد شده', variant: 'red' },
    'in-review': { label: 'در بررسی', variant: 'blue' },
    'draft': { label: 'پیش‌نویس', variant: 'slate' },
    'archived': { label: 'بایگانی', variant: 'slate' },
    'completed': { label: 'انجام شده', variant: 'emerald' },
    'overdue': { label: 'عقب افتاده', variant: 'red' },
    'in-progress': { label: 'در حال انجام', variant: 'blue' },
    'todo': { label: 'انجام‌نشده', variant: 'slate' },
    'review': { label: 'در بررسی', variant: 'purple' },
    'done': { label: 'انجام شده', variant: 'emerald' },
    'expiring': { label: 'نزدیک به پایان', variant: 'orange' },
    'expired': { label: 'منقضی', variant: 'red' },
    'terminated': { label: 'فسخ شده', variant: 'red' },
    'open': { label: 'باز', variant: 'blue' },
    'resolved': { label: 'حل شده', variant: 'emerald' },
    'closed': { label: 'بسته شده', variant: 'slate' },
    'maintenance': { label: 'در حال سرویس', variant: 'orange' },
    'broken': { label: 'معیوب', variant: 'red' },
    'retired': { label: 'از رده خارج', variant: 'slate' },
    'scheduled': { label: 'برنامه‌ریزی شده', variant: 'blue' },
    'cancelled': { label: 'لغو شده', variant: 'red' },
  };
  const info = map[status] || { label: status, variant: 'slate' };
  return <Badge variant={info.variant}>{info.label}</Badge>;
}

export function PriorityBadge({ priority }: { priority: string }) {
  const map: Record<string, { label: string; variant: string }> = {
    'low': { label: 'پایین', variant: 'slate' },
    'medium': { label: 'متوسط', variant: 'blue' },
    'high': { label: 'بالا', variant: 'orange' },
    'urgent': { label: 'فوری', variant: 'red' },
  };
  const info = map[priority] || { label: priority, variant: 'slate' };
  return <Badge variant={info.variant}>{info.label}</Badge>;
}