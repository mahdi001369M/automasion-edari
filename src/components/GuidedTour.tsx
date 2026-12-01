import { useEffect, useState } from 'react';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';
import type { TrainingStep } from '../lib/training';

export function GuidedTour({ open, steps, onClose }: { open: boolean; steps: TrainingStep[]; onClose: () => void }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!open) return;
    setIndex(0);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const step = steps[index];
    if (!step?.selector) return;
    const el = document.querySelector(step.selector) as HTMLElement | null;
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const prev = el.style.outline;
    const prevOffset = el.style.outlineOffset;
    el.style.outline = '3px solid #d97706';
    el.style.outlineOffset = '4px';
    return () => {
      el.style.outline = prev;
      el.style.outlineOffset = prevOffset;
    };
  }, [open, index, steps]);

  if (!open || !steps.length) return null;
  const step = steps[index];

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 p-4 sm:items-center">
      <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl dark:bg-brand-950">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-brand-900 dark:text-cream-50">{step.title}</h3>
          <button onClick={onClose} className="rounded-lg p-1 text-brand-900/50 hover:bg-brand-900/5 dark:text-brand-300" aria-label="بستن"><X size={16} /></button>
        </div>
        <p className="text-xs leading-6 text-brand-900/75 dark:text-brand-200">{step.text}</p>
        <p className="mt-2 text-[10px] text-brand-900/45 dark:text-brand-300">مرحله {index + 1} از {steps.length}</p>
        <div className="mt-4 flex items-center justify-between gap-2">
          <button onClick={() => setIndex((i) => Math.max(0, i - 1))} disabled={index === 0} className="inline-flex items-center gap-1 rounded-lg bg-brand-900/5 px-3 py-1.5 text-[11px] font-semibold text-brand-800 disabled:opacity-40 dark:bg-brand-300/10 dark:text-brand-300">
            <ChevronRight size={14} /> قبلی
          </button>
          {index < steps.length - 1 ? (
            <button onClick={() => setIndex((i) => Math.min(steps.length - 1, i + 1))} className="inline-flex items-center gap-1 rounded-lg bg-brand-700 px-3 py-1.5 text-[11px] font-semibold text-cream-50 hover:bg-brand-800">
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
  );
}
