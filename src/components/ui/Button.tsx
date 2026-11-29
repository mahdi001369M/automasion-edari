import React from 'react';
import { Loader2 } from 'lucide-react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'gold' | 'outline';
type Size = 'sm' | 'md' | 'lg' | 'icon';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: React.ReactNode;
  block?: boolean;
}

const base =
  'inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all duration-200 select-none ' +
  'disabled:cursor-not-allowed disabled:opacity-55 active:scale-[0.985] focus-visible:outline-none';

const variants: Record<Variant, string> = {
  primary:
    'bg-gradient-to-l from-brand-700 to-brand-600 text-white shadow-lg shadow-brand-900/20 hover:shadow-brand-900/30 hover:from-brand-800 hover:to-brand-600',
  secondary:
    'bg-[color:var(--gg-card)] text-brand-800 border border-brand-900/12 hover:border-gold-500/50 hover:bg-cream-50 dark:bg-brand-900/50 dark:text-cream-50 dark:border-brand-300/15',
  ghost:
    'bg-transparent text-brand-700 hover:bg-brand-900/6 dark:text-brand-300 dark:hover:bg-brand-300/10',
  danger:
    'bg-gradient-to-l from-red-600 to-red-500 text-white shadow-lg shadow-red-900/20 hover:from-red-700 hover:to-red-600',
  gold:
    'bg-gradient-to-l from-gold-600 to-gold-500 text-brand-950 shadow-lg shadow-gold-600/25 hover:from-gold-700 hover:to-gold-500',
  outline:
    'bg-transparent text-brand-800 border border-brand-700/35 hover:bg-brand-700/8 dark:text-cream-100 dark:border-brand-300/30',
};

const sizes: Record<Size, string> = {
  sm: 'h-9 px-3 text-xs',
  md: 'h-10 px-4 text-sm',
  lg: 'h-12 px-6 text-base',
  icon: 'h-9 w-9 p-0',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ children, className = '', variant = 'primary', size = 'md', loading = false, icon, block = false, disabled, type = 'button', ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`${base} ${variants[variant]} ${sizes[size]} ${block ? 'w-full' : ''} ${className}`}
      {...props}
    >
      {loading ? <Loader2 size={16} className="animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  ),
);

Button.displayName = 'Button';

/** دکمه فشرده آیکونی برای نوار ابزار جدول‌ها */
export function IconButton({
  label,
  children,
  className = '',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-flex h-8 w-8 items-center justify-center rounded-lg text-brand-700/70 transition-colors hover:bg-brand-900/8 hover:text-brand-800 dark:text-brand-300 dark:hover:bg-brand-300/10 ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
