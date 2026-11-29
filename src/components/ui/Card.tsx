import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

interface CardProps {
  children: ReactNode;
  className?: string;
  title?: string;
  subtitle?: string;
  action?: ReactNode;
  glass?: boolean;
  padded?: boolean;
}

export function Card({ children, className = '', title, subtitle, action, glass = false, padded = true }: CardProps) {
  return (
    <section className={`gg-card overflow-hidden ${glass ? 'glass-light' : ''} ${className}`}>
      {(title || action) && (
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-brand-900/8 px-5 py-4 dark:border-brand-300/10">
          <div className="min-w-0">
            {title && <h3 className="truncate text-[15px] font-bold text-brand-900 dark:text-cream-50">{title}</h3>}
            {subtitle && <p className="mt-0.5 text-xs text-brand-900/55 dark:text-brand-300">{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      <div className={padded ? 'p-5' : ''}>{children}</div>
    </section>
  );
}

type Tone = 'brand' | 'gold' | 'emerald' | 'blue' | 'red' | 'orange' | 'purple' | 'slate';

const toneStyles: Record<Tone, { icon: string; ring: string; text: string }> = {
  brand: { icon: 'bg-gradient-to-br from-brand-700 to-brand-600 text-gold-300', ring: 'hover:border-brand-600/40', text: 'text-brand-800' },
  gold: { icon: 'bg-gradient-to-br from-gold-600 to-gold-500 text-brand-950', ring: 'hover:border-gold-500/60', text: 'text-gold-700' },
  emerald: { icon: 'bg-gradient-to-br from-brand-600 to-brand-500 text-white', ring: 'hover:border-brand-500/45', text: 'text-brand-700' },
  blue: { icon: 'bg-gradient-to-br from-sky-600 to-sky-500 text-white', ring: 'hover:border-sky-500/40', text: 'text-sky-700' },
  red: { icon: 'bg-gradient-to-br from-red-600 to-red-500 text-white', ring: 'hover:border-red-500/40', text: 'text-red-600' },
  orange: { icon: 'bg-gradient-to-br from-orange-500 to-amber-500 text-white', ring: 'hover:border-orange-500/40', text: 'text-orange-600' },
  purple: { icon: 'bg-gradient-to-br from-violet-600 to-violet-500 text-white', ring: 'hover:border-violet-500/40', text: 'text-violet-600' },
  slate: { icon: 'bg-gradient-to-br from-slate-600 to-slate-500 text-white', ring: 'hover:border-slate-400/50', text: 'text-slate-600' },
};

export function StatCard({
  title,
  value,
  change,
  icon,
  color = 'brand',
  trend,
  hint,
  to,
  loading = false,
}: {
  title: string;
  value: string | number;
  change?: string;
  icon: ReactNode;
  color?: Tone;
  trend?: 'up' | 'down' | 'neutral';
  hint?: string;
  to?: string;
  loading?: boolean;
}) {
  const tone = toneStyles[color] ?? toneStyles.brand;
  const trendColor = trend === 'up' ? 'text-emerald-600' : trend === 'down' ? 'text-red-600' : 'text-brand-900/45';
  const trendIcon = trend === 'up' ? '↑' : trend === 'down' ? '↓' : '•';

  const body = (
    <div className={`gg-card gg-card-hover group h-full p-5 ${tone.ring}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-brand-900/55 dark:text-brand-300">{title}</p>
          {loading ? (
            <div className="skeleton mt-2 h-8 w-20" />
          ) : (
            <p className={`tabular mt-1 whitespace-nowrap text-2xl font-extrabold tracking-tight ${tone.text} dark:text-cream-50`}>{value}</p>
          )}
          {hint && !loading && <p className="mt-1.5 text-[11px] text-brand-900/45 dark:text-brand-300">{hint}</p>}
          {change && !loading && (
            <p className={`mt-2 flex items-center gap-1 text-[11px] font-medium ${trendColor}`}>
              <span aria-hidden>{trendIcon}</span> {change}
            </p>
          )}
        </div>
        <div className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl shadow-md transition-transform duration-300 group-hover:scale-105 ${tone.icon}`}>
          {icon}
        </div>
      </div>
    </div>
  );

  return to ? (
    <Link to={to} className="block focus-visible:rounded-2xl">
      {body}
    </Link>
  ) : (
    body
  );
}

export function EmptyState({ icon, title, description, action }: { icon?: ReactNode; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-4 py-10 text-center">
      {icon && <div className="mb-1 grid h-12 w-12 place-items-center rounded-2xl bg-brand-900/5 text-brand-700 dark:bg-brand-300/10 dark:text-brand-300">{icon}</div>}
      <p className="text-sm font-semibold text-brand-900 dark:text-cream-50">{title}</p>
      {description && <p className="max-w-md text-xs leading-6 text-brand-900/55 dark:text-brand-300">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function CardSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="gg-card space-y-3 p-5">
      <div className="skeleton h-4 w-32" />
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="skeleton h-8 w-full" />
      ))}
    </div>
  );
}
