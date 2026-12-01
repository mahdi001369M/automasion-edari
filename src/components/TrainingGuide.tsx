import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { BookOpen, ChevronDown, ChevronUp, CheckCircle2, PlayCircle } from 'lucide-react';
import { trainingFor } from '../lib/training';
import { GuidedTour } from './GuidedTour';

const PROGRESS_KEY = 'gg_training_progress';

function loadProgress(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(PROGRESS_KEY) || '[]')); } catch { return new Set(); }
}
function saveProgress(s: Set<string>) {
  try { localStorage.setItem(PROGRESS_KEY, JSON.stringify([...s])); } catch { /* ignore */ }
}

export function TrainingGuide() {
  const location = useLocation();
  const content = trainingFor(location.pathname);
  const [open, setOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    setDone(loadProgress().has(content.key));
  }, [content.key]);

  const markDone = () => {
    const s = loadProgress();
    s.add(content.key);
    saveProgress(s);
    setDone(true);
  };

  return (
    <section className="mt-8 rounded-2xl border border-brand-900/10 bg-brand-900/3 p-4 dark:border-brand-300/15 dark:bg-brand-300/5">
      <button onClick={() => setOpen((v) => !v)} className="flex w-full items-center justify-between gap-3 text-right">
        <span className="flex items-center gap-2 text-sm font-extrabold text-brand-900 dark:text-cream-50">
          <BookOpen size={18} className="text-brand-600 dark:text-gold-300" />
          آموزش استفاده از این قسمت
          {done && <CheckCircle2 size={16} className="text-emerald-600" />}
        </span>
        {open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
      </button>

      {open && (
        <div className="mt-4 space-y-4 text-xs leading-7 text-brand-900/80 dark:text-brand-200">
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
              {content.buttons.map((b) => (
                <li key={b.name}><span className="font-semibold">{b.name}:</span> {b.desc}</li>
              ))}
              {content.buttons.length === 0 && <li>دکمهٔ خاصی تعریف نشده است.</li>}
            </ul>
          </div>
          <div>
            <p className="font-bold text-brand-900 dark:text-cream-50">۵. مراحل شروع کار</p>
            <ol className="list-decimal pr-5">
              {content.steps.map((s, i) => <li key={i}>{s}</li>)}
            </ol>
          </div>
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
              {content.commonErrors.map((e, i) => <li key={i}>{e}</li>)}
            </ul>
          </div>
          <div>
            <p className="font-bold text-brand-900 dark:text-cream-50">۱۱. در صورت خطا</p>
            <ul className="list-disc pr-5">
              {content.troubleshooting.map((t, i) => <li key={i}>{t}</li>)}
            </ul>
          </div>
          <div>
            <p className="font-bold text-brand-900 dark:text-cream-50">۱۲. مثال واقعی</p>
            <p>{content.example}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2">
            {content.tour.length > 0 && (
              <button onClick={() => setTourOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-brand-700 px-3 py-1.5 text-[11px] font-semibold text-cream-50 hover:bg-brand-800">
                <PlayCircle size={14} /> مرا مرحله‌به‌مرحله راهنمایی کن
              </button>
            )}
            <button onClick={markDone} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700">
              <CheckCircle2 size={14} /> یاد گرفتم
            </button>
          </div>
        </div>
      )}

      <GuidedTour open={tourOpen} steps={content.tour} onClose={() => setTourOpen(false)} />
    </section>
  );
}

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
