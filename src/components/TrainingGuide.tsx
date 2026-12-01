import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  BookOpen, ChevronDown, ChevronUp, CheckCircle2, PlayCircle, Image as ImageIcon,
  Video, HelpCircle, X, MessageCircleQuestion, RotateCcw,
} from 'lucide-react';
import type { TrainingContent } from '../lib/training';
import { allTrainingKeys } from '../lib/training';
import {
  applyTrainingOverride, loadTrainingState, markTrainingDone, type TrainingState,
} from '../lib/trainingClient';
import { GuidedTour } from './GuidedTour';

/* ---------------------------- توضیح کوتاه کنار فیلد ---------------------------- */

export function HelpTip({ text }: { text: string }) {
  const [show, setShow] = useState(false);
  return (
    <span className="relative inline-flex">
      <button
        type="button"
        onMouseEnter={() => setShow(true)}
        onMouseLeave={() => setShow(false)}
        onClick={() => setShow((v) => !v)}
        className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-brand-900/10 text-[10px] font-bold text-brand-700 hover:bg-brand-900/20 dark:bg-brand-300/15 dark:text-brand-200"
        aria-label="راهنما"
      >
        ؟
      </button>
      {show && (
        <span className="absolute bottom-full right-0 z-50 mb-1 w-56 rounded-lg border border-brand-900/15 bg-white px-2.5 py-2 text-[11px] leading-5 text-brand-900 shadow-lg dark:border-brand-300/20 dark:bg-brand-950 dark:text-brand-200">
          {text}
        </span>
      )}
    </span>
  );
}

/* --------------------------- حالت راهنمای تعاملی --------------------------- */

function describeElement(el: HTMLElement): string {
  const explicit = el.getAttribute('data-help');
  if (explicit) return explicit;
  const tag = el.tagName.toLowerCase();
  const label = el.getAttribute('aria-label') || el.getAttribute('placeholder') || el.getAttribute('title') || '';
  if (tag === 'input' || tag === 'select' || tag === 'textarea') {
    const id = el.getAttribute('id');
    const labelEl = id ? document.querySelector(`label[for="${id}"]`) : null;
    const labelText = (labelEl?.textContent || label || 'این فیلد').trim().replace(/\s+/g, ' ');
    const required = el.hasAttribute('required') || el.getAttribute('aria-required') === 'true';
    return `${labelText || 'این فیلد'} — اطلاعات لازم را اینجا وارد کنید${required ? ' (الزامی)' : ''}. ${
      tag === 'select' ? 'از فهرست، گزینهٔ مناسب را انتخاب کنید.' : 'پس از تکمیل، ادامه دهید.'
    }`;
  }
  if (tag === 'button' || tag === 'a') {
    const text = (label || el.textContent || 'این دکمه').trim().replace(/\s+/g, ' ').slice(0, 60);
    return `«${text}» — با کلیک روی این دکمه، عملیات مربوط به آن انجام می‌شود. اگر مطمئن نیستید، ابتدا مقدارهای فرم را بررسی کنید.`;
  }
  return (el.getAttribute('data-help') || 'این بخش برای نمایش یا مدیریت اطلاعات همین صفحه است.');
}

export function HelpModeLayer({ active }: { active: boolean }) {
  const [tip, setTip] = useState<{ text: string; x: number; y: number } | null>(null);

  useEffect(() => {
    document.body.dataset.helpMode = active ? 'on' : 'off';
    return () => { document.body.dataset.helpMode = 'off'; };
  }, [active]);

  useEffect(() => {
    if (!active) { setTip(null); return; }
    const isTarget = (el: HTMLElement | null): el is HTMLElement => {
      if (!el || el.closest('[data-help-ignore]')) return false;
      return !!el.closest('[data-help], input, select, textarea, button, a');
    };
    const onOver = (event: Event) => {
      const target = (event.target as HTMLElement)?.closest('[data-help], input, select, textarea, button, a') as HTMLElement | null;
      if (!isTarget(target)) { setTip(null); return; }
      const rect = target.getBoundingClientRect();
      setTip({ text: describeElement(target), x: rect.left + rect.width / 2, y: rect.top });
    };
    const onLeave = () => setTip(null);
    document.addEventListener('mouseover', onOver);
    document.addEventListener('scroll', onLeave, true);
    return () => {
      document.removeEventListener('mouseover', onOver);
      document.removeEventListener('scroll', onLeave, true);
    };
  }, [active]);

  if (!active || !tip) return null;
  return (
    <div
      role="tooltip"
      dir="rtl"
      className="pointer-events-none fixed z-[80] max-w-xs -translate-x-1/2 -translate-y-full rounded-xl bg-brand-950/95 px-3 py-2 text-[11px] leading-5 text-cream-50 shadow-2xl ring-1 ring-gold-500/40"
      style={{ left: tip.x, top: Math.max(60, tip.y - 10) }}
    >
      {tip.text}
    </div>
  );
}

/* -------------------------------- ویدئو -------------------------------- */

function TrainingVideo({ url }: { url: string }) {
  const embed = /youtu\.?be|aparat\.com/i.test(url);
  if (embed) {
    return (
      <div className="aspect-video w-full overflow-hidden rounded-xl border border-brand-900/10 bg-black/5">
        <iframe src={url} title="ویدئوی آموزشی" className="h-full w-full" allowFullScreen />
      </div>
    );
  }
  return (
    <video controls preload="metadata" className="w-full rounded-xl border border-brand-900/10 bg-black/5">
      <source src={url} />
      مرورگر شما از پخش ویدئو پشتیبانی نمی‌کند.
    </video>
  );
}

/* ------------------------------ راهنمای صفحه ------------------------------ */

export function TrainingGuide() {
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [helpMode, setHelpMode] = useState(false);
  const [imageOpen, setImageOpen] = useState(false);
  const [state, setState] = useState<TrainingState | null>(null);
  const [imageFailed, setImageFailed] = useState(false);
  const sectionRef = useRef<HTMLElement | null>(null);

  const refresh = useCallback(() => {
    loadTrainingState().then(setState).catch(() => setState(null));
  }, []);

  useEffect(() => { refresh(); }, [refresh, location.pathname]);

  useEffect(() => {
    const onProgress = () => refresh();
    window.addEventListener('gg-training-progress', onProgress);
    return () => window.removeEventListener('gg-training-progress', onProgress);
  }, [refresh]);

  const content: TrainingContent = useMemo(
    () => applyTrainingOverride(location.pathname, state),
    [location.pathname, state],
  );

  useEffect(() => { setImageFailed(false); }, [content.image, location.pathname]);

  const done = !!state?.progress?.has(content.key);

  const faqs = content.faqs?.length
    ? content.faqs
    : [
        { question: 'اگر اشتباه ثبت کردم چه کنم؟', answer: `${content.editDelete}` },
        { question: 'چطور اطلاعات ثبت‌شده را پیدا کنم؟', answer: `${content.findData}` },
        { question: 'این بخش برای چه کسانی است؟', answer: `${content.audience}. ${content.whenToUse}` },
      ];

  return (
    <section
      id="training-guide"
      ref={sectionRef}
      className="mt-8 scroll-mt-24 rounded-2xl border border-brand-900/10 bg-brand-900/3 p-4 dark:border-brand-300/15 dark:bg-brand-300/5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button onClick={() => setOpen((v) => !v)} className="flex flex-1 items-center justify-between gap-3 text-right" aria-expanded={open}>
          <span className="flex items-center gap-2 text-sm font-extrabold text-brand-900 dark:text-cream-50">
            <BookOpen size={18} className="text-brand-600 dark:text-gold-300" />
            آموزش استفاده از این قسمت
            {done && <CheckCircle2 size={16} className="text-emerald-600" aria-label="آموزش‌دیده" />}
          </span>
          {open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </button>
        <button
          onClick={() => setHelpMode((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
            helpMode
              ? 'bg-gold-500 text-brand-950'
              : 'bg-brand-900/5 text-brand-700 hover:bg-brand-900/10 dark:bg-brand-300/10 dark:text-brand-200'
          }`}
          aria-pressed={helpMode}
          title="با روشن‌کردن حالت راهنما، با بردن نشانگر روی هر دکمه یا فیلد، توضیح آن نمایش داده می‌شود."
        >
          <HelpCircle size={14} /> حالت راهنما
        </button>
      </div>

      <HelpModeLayer active={helpMode} />

      {open && (
        <div className="mt-4 space-y-4 text-xs leading-7 text-brand-900/80 dark:text-brand-200">
          {content.image && !imageFailed && (
            <figure className="overflow-hidden rounded-xl border border-brand-900/10 bg-white/60 dark:border-brand-300/15 dark:bg-brand-950/40">
              <button onClick={() => setImageOpen(true)} className="block w-full" title="بزرگ‌نمایی تصویر">
                <img
                  src={content.image}
                  alt={`تصویر واقعی صفحهٔ ${content.title}`}
                  loading="lazy"
                  onError={() => setImageFailed(true)}
                  className="max-h-80 w-full object-cover object-top"
                />
              </button>
              <figcaption className="flex items-center gap-1.5 px-3 py-2 text-[10px] text-brand-900/55 dark:text-brand-300">
                <ImageIcon size={12} /> تصویر واقعی همین صفحه — روی تصویر بزنید تا بزرگ شود.
              </figcaption>
            </figure>
          )}

          {content.video && (
            <div className="space-y-1.5">
              <p className="flex items-center gap-1.5 font-bold text-brand-900 dark:text-cream-50"><Video size={14} /> ویدئوی آموزشی</p>
              <TrainingVideo url={content.video} />
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="font-bold text-brand-900 dark:text-cream-50">۱. این قسمت برای چه کاری است؟</p>
              <p>{content.purpose}</p>
            </div>
            <div>
              <p className="font-bold text-brand-900 dark:text-cream-50">۲. چه کسانی باید استفاده کنند؟</p>
              <p>{content.audience}</p>
            </div>
            <div>
              <p className="font-bold text-brand-900 dark:text-cream-50">۳. چه زمانی وارد شویم؟</p>
              <p>{content.whenToUse}</p>
            </div>
            <div>
              <p className="font-bold text-brand-900 dark:text-cream-50">۴. هر دکمه چه کاری می‌کند؟</p>
              <ul className="list-disc pr-5">
                {content.buttons.map((button) => (
                  <li key={button.name}><span className="font-semibold">{button.name}:</span> {button.desc}</li>
                ))}
                {content.buttons.length === 0 && <li>دکمهٔ خاصی تعریف نشده است.</li>}
              </ul>
            </div>
          </div>

          <div>
            <p className="font-bold text-brand-900 dark:text-cream-50">۵. مراحل شروع کار</p>
            <ol className="list-decimal space-y-0.5 pr-5">
              {content.steps.map((step, index) => <li key={index}>{step}</li>)}
            </ol>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="font-bold text-brand-900 dark:text-cream-50">۶. اطلاعات موردنیاز برای ثبت</p>
              <p>فیلدهای الزامی (با ستاره) را تکمیل کنید. فیلدهای اختیاری را در صورت نیاز پر کنید.</p>
            </div>
            <div>
              <p className="font-bold text-brand-900 dark:text-cream-50">۷. بعد از ثبت چه می‌شود؟</p>
              <p>اطلاعات ذخیره شده و در لیست نمایش داده می‌شود. پیام موفقیت نمایش داده می‌شود.</p>
            </div>
            <div>
              <p className="font-bold text-brand-900 dark:text-cream-50">۸. چطور اطلاعات ثبت‌شده را پیدا کنیم؟</p>
              <p>{content.findData}</p>
            </div>
            <div>
              <p className="font-bold text-brand-900 dark:text-cream-50">۹. ویرایش یا حذف</p>
              <p>{content.editDelete}</p>
            </div>
            <div>
              <p className="font-bold text-brand-900 dark:text-cream-50">۱۰. اشتباهات محتمل</p>
              <ul className="list-disc pr-5">
                {content.commonErrors.map((item, index) => <li key={index}>{item}</li>)}
              </ul>
            </div>
            <div>
              <p className="font-bold text-brand-900 dark:text-cream-50">۱۱. در صورت خطا</p>
              <ul className="list-disc pr-5">
                {content.troubleshooting.map((item, index) => <li key={index}>{item}</li>)}
              </ul>
            </div>
          </div>

          <div>
            <p className="font-bold text-brand-900 dark:text-cream-50">۱۲. مثال واقعی</p>
            <p>{content.example}</p>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-xl border border-red-500/25 bg-red-50/70 p-3 dark:bg-red-500/10">
              <p className="font-bold text-red-700 dark:text-red-300">✗ روش نادرست</p>
              <p>{content.commonErrors[0] || 'ثبت بدون تکمیل فیلدهای الزامی.'}</p>
            </div>
            <div className="rounded-xl border border-emerald-500/25 bg-emerald-50/70 p-3 dark:bg-emerald-500/10">
              <p className="font-bold text-emerald-700 dark:text-emerald-300">✓ روش درست</p>
              <p>{content.example}</p>
            </div>
          </div>

          <div>
            <p className="flex items-center gap-1.5 font-bold text-brand-900 dark:text-cream-50"><MessageCircleQuestion size={14} /> پرسش‌های پرتکرار</p>
            <div className="mt-1 space-y-1">
              {faqs.map((faq) => (
                <details key={faq.question} className="rounded-lg bg-white/50 px-3 py-1.5 dark:bg-brand-950/40">
                  <summary className="cursor-pointer font-semibold text-brand-800 dark:text-brand-200">{faq.question}</summary>
                  <p className="mt-1">{faq.answer}</p>
                </details>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2" data-help-ignore>
            {content.tour.length > 0 && (
              <button onClick={() => setTourOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-brand-700 px-3 py-1.5 text-[11px] font-semibold text-cream-50 hover:bg-brand-800">
                <PlayCircle size={14} /> مرا مرحله‌به‌مرحله راهنمایی کن
              </button>
            )}
            <button
              onClick={() => markTrainingDone(content.key, true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
            >
              <CheckCircle2 size={14} /> یاد گرفتم
            </button>
            {done && (
              <button
                onClick={() => markTrainingDone(content.key, false)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand-900/5 px-3 py-1.5 text-[11px] font-semibold text-brand-700 hover:bg-brand-900/10 dark:bg-brand-300/10 dark:text-brand-200"
              >
                <RotateCcw size={14} /> بازنشانی وضعیت این آموزش
              </button>
            )}
            <span className="text-[10px] text-brand-900/45 dark:text-brand-300">
              پیشرفت شما در پروفایل ذخیره می‌شود؛ مدیر می‌تواند گزارش آن را ببیند. صفحهٔ {allTrainingKeys().indexOf(content.key) + 1} از {allTrainingKeys().length}
            </span>
          </div>
        </div>
      )}

      {imageOpen && content.image && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4" onClick={() => setImageOpen(false)}>
          <button className="absolute right-4 top-4 rounded-lg bg-white/15 p-2 text-white" aria-label="بستن تصویر"><X size={18} /></button>
          <img src={content.image} alt={`تصویر صفحهٔ ${content.title}`} className="max-h-full max-w-full rounded-xl" />
        </div>
      )}

      <GuidedTour open={tourOpen} steps={content.tour} onClose={() => setTourOpen(false)} />
    </section>
  );
}

