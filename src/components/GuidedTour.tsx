import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';
import type { TrainingStep } from '../lib/training';

interface Rect { top: number; left: number; width: number; height: number }

export function GuidedTour({ open, steps, onClose }: { open: boolean; steps: TrainingStep[]; onClose: () => void }) {
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [missing, setMissing] = useState(false);

  const step = steps[index];

  const measure = useCallback(() => {
    if (!open || !step?.selector) { setRect(null); setMissing(false); return; }
    const element = document.querySelector(step.selector) as HTMLElement | null;
    if (!element) { setRect(null); setMissing(true); return; }
    setMissing(false);
    const box = element.getBoundingClientRect();
    setRect({ top: box.top, left: box.left, width: box.width, height: box.height });
  }, [open, step?.selector]);

  // باز شدن تور، مرحله را به ابتدا برمی‌گرداند (بدون setState در افکت)
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setIndex(0);
  }

  useLayoutEffect(() => {
    if (!open || !step?.selector) return;
    const element = document.querySelector(step.selector) as HTMLElement | null;
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
      const timer = window.setTimeout(measure, 350);
      return () => window.clearTimeout(timer);
    }
    measure();
  }, [open, index, step?.selector, measure]);

  useEffect(() => {
    if (!open) return;
    const onResize = () => measure();
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onResize, true);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'ArrowLeft') setIndex((value) => Math.min(steps.length - 1, value + 1));
      if (event.key === 'ArrowRight') setIndex((value) => Math.max(0, value - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onResize, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, steps.length, onClose, measure]);

  if (!open || !steps.length || !step) return null;

  const hasSpotlight = !!rect;
  const cardStyle = hasSpotlight && rect
    ? {
        top: rect.top + rect.height + 14 + 220 < window.innerHeight
          ? rect.top + rect.height + 14
          : Math.max(16, rect.top - 220),
        left: Math.min(Math.max(16, rect.left), Math.max(16, window.innerWidth - 384)),
        width: 'min(22rem, calc(100vw - 2rem))',
      }
    : {};

  return (
    <div className="fixed inset-0 z-[75]" role="dialog" aria-modal="true" aria-label="راهنمای مرحله‌به‌مرحله" dir="rtl">
      {hasSpotlight && rect ? (
        <div
          className="pointer-events-none absolute rounded-xl ring-2 ring-gold-500 transition-all duration-300"
          style={{
            top: rect.top - 4,
            left: rect.left - 4,
            width: rect.width + 8,
            height: rect.height + 8,
            boxShadow: '0 0 0 9999px rgba(9, 26, 20, 0.62)',
          }}
        />
      ) : (
        <div className="absolute inset-0 bg-brand-950/60" onClick={onClose} />
      )}

      <div
        className={hasSpotlight ? 'absolute' : 'absolute inset-x-4 top-1/2 mx-auto -translate-y-1/2 sm:max-w-md'}
        style={hasSpotlight ? cardStyle : { maxWidth: '28rem' }}
      >
        <div className="rounded-2xl bg-white p-5 shadow-2xl dark:bg-brand-950">
          <div className="mb-2 flex items-start justify-between gap-2">
            <h3 className="text-sm font-extrabold text-brand-900 dark:text-cream-50">{step.title}</h3>
            <button onClick={onClose} className="rounded-lg p-1 text-brand-900/50 hover:bg-brand-900/5 dark:text-brand-300" aria-label="بستن راهنما"><X size={16} /></button>
          </div>
          <p className="text-xs leading-6 text-brand-900/75 dark:text-brand-200">{step.text}</p>
          {missing && (
            <p className="mt-2 rounded-lg bg-gold-300/25 px-2 py-1 text-[10px] text-brand-900/70 dark:bg-gold-500/10 dark:text-gold-300">
              عنصر موردنظر در این صفحه پیدا نشد؛ متن راهنما همچنان معتبر است.
            </p>
          )}
          <div className="mt-3 flex items-center justify-center gap-1" aria-hidden>
            {steps.map((_, dot) => (
              <span key={dot} className={`h-1.5 rounded-full transition-all ${dot === index ? 'w-4 bg-gold-500' : 'w-1.5 bg-brand-900/15 dark:bg-brand-300/25'}`} />
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between gap-2">
            <button
              onClick={() => setIndex((value) => Math.max(0, value - 1))}
              disabled={index === 0}
              className="inline-flex items-center gap-1 rounded-lg bg-brand-900/5 px-3 py-1.5 text-[11px] font-semibold text-brand-800 disabled:opacity-40 dark:bg-brand-300/10 dark:text-brand-300"
            >
              <ChevronRight size={14} /> قبلی
            </button>
            <span className="text-[10px] text-brand-900/45 dark:text-brand-300">
              مرحله {index + 1} از {steps.length} — با کلیدهای ← → جابه‌جا شوید
            </span>
            {index < steps.length - 1 ? (
              <button
                onClick={() => setIndex((value) => Math.min(steps.length - 1, value + 1))}
                className="inline-flex items-center gap-1 rounded-lg bg-brand-700 px-3 py-1.5 text-[11px] font-semibold text-cream-50 hover:bg-brand-800"
              >
                بعدی <ChevronLeft size={14} />
              </button>
            ) : (
              <button onClick={onClose} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700">
                پایان
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
