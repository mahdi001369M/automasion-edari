import type { ReactNode } from 'react';
import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

export const inputClass =
  'w-full rounded-xl border border-brand-900/12 bg-[color:var(--gg-card)] px-3 py-2.5 text-sm text-brand-900 placeholder-brand-900/35 transition-colors ' +
  'focus:border-gold-500/60 focus:outline-none focus:ring-2 focus:ring-gold-500/20 ' +
  'dark:border-brand-300/15 dark:bg-brand-950/60 dark:text-cream-50 dark:placeholder-brand-300/40';

export const textareaClass = `${inputClass} min-h-24 resize-y leading-6`;

export const selectClass = `${inputClass} cursor-pointer appearance-none`;

export function Field({ label, children, hint, required }: { label: string; children: ReactNode; hint?: string; required?: boolean }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold text-brand-900/70 dark:text-brand-300">
        {label}
        {required && <span className="mr-1 text-red-500">*</span>}
      </span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-brand-900/45 dark:text-brand-300">{hint}</span>}
    </label>
  );
}

const sizes = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
} as const;

interface ModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  size?: keyof typeof sizes;
}

export function Modal({ open, title, subtitle, onClose, children, footer, size = 'md' }: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const lastFocused = useRef<HTMLElement | null>(null);
  // ارجاع پایدار به onClose؛ چون والدها تابع را درجا می‌سازند، قرار دادن آن در وابستگی افکت
  // باعث می‌شد با هر کاراکتر تایپ، افکت پاک و دوباره اجرا شود و فوکوس از فیلد بیرون بپرد.
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  // قفل اسکرول و بازگرداندن فوکوس فقط هنگام باز و بسته شدن پنجره
  useEffect(() => {
    if (!open) return;
    lastFocused.current = document.activeElement as HTMLElement | null;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
      lastFocused.current?.focus?.();
    };
  }, [open]);

  // فوکوس اولیه روی نخستین فیلد، تنها یک بار پس از باز شدن
  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      const target = panelRef.current?.querySelector<HTMLElement>('input, select, textarea, button');
      target?.focus();
    }, 40);
    return () => window.clearTimeout(timer);
  }, [open]);

  // Escape و نگه‌داشتن فوکوس داخل پنجره با Tab
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab' || !panelRef.current) return;
      const focusable = panelRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-brand-950/55 backdrop-blur-sm" onClick={onClose} />
      <div
        ref={panelRef}
        className={`relative max-h-[92vh] w-full overflow-y-auto rounded-t-2xl border border-brand-900/10 bg-[color:var(--gg-card)] shadow-2xl animate-fadeIn sm:rounded-2xl dark:border-brand-300/15 dark:bg-brand-900 ${sizes[size]}`}
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-brand-900/8 bg-[color:var(--gg-card)]/95 px-5 py-4 backdrop-blur dark:border-brand-300/10 dark:bg-brand-900/95">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-brand-900 dark:text-cream-50">{title}</h3>
            {subtitle && <p className="mt-1 text-xs leading-5 text-brand-900/55 dark:text-brand-300">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="rounded-lg p-1.5 text-brand-900/40 transition-colors hover:bg-brand-900/6 hover:text-brand-900 dark:text-brand-300 dark:hover:bg-brand-300/10"
          >
            <X size={18} />
          </button>
        </div>
        <div className="p-5">{children}</div>
        {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-brand-900/8 px-5 py-4 dark:border-brand-300/10">{footer}</div>}
      </div>
    </div>
  );
}

export function Drawer({ open, title, subtitle, onClose, children, footer }: Omit<ModalProps, 'size'>) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-brand-950/50 backdrop-blur-sm" onClick={onClose} />
      <aside className="absolute inset-y-0 left-0 flex w-full max-w-md flex-col border-l border-brand-900/10 bg-[color:var(--gg-card)] shadow-2xl animate-fadeIn dark:border-brand-300/15 dark:bg-brand-900">
        <div className="flex items-start justify-between gap-3 border-b border-brand-900/8 px-5 py-4 dark:border-brand-300/10">
          <div>
            <h3 className="text-base font-bold text-brand-900 dark:text-cream-50">{title}</h3>
            {subtitle && <p className="mt-1 text-xs text-brand-900/55 dark:text-brand-300">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="بستن" className="rounded-lg p-1.5 text-brand-900/40 hover:bg-brand-900/6 dark:text-brand-300">
            <X size={18} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
        {footer && <div className="border-t border-brand-900/8 px-5 py-4 dark:border-brand-300/10">{footer}</div>}
      </aside>
    </div>
  );
}

export const primaryButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-brand-700 to-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-brand-900/20 transition-all hover:from-brand-800 disabled:cursor-not-allowed disabled:opacity-55';

export const secondaryButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-brand-900/12 bg-[color:var(--gg-card)] px-4 py-2.5 text-sm font-medium text-brand-800 transition-colors hover:bg-cream-50 disabled:opacity-55 dark:border-brand-300/15 dark:bg-brand-950/40 dark:text-cream-100 dark:hover:bg-brand-800/60';
