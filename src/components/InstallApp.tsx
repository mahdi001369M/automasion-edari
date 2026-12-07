import { useEffect, useState, useSyncExternalStore } from 'react';
import { CheckCircle2, Download, MonitorSmartphone, Share, Smartphone } from 'lucide-react';
import { Modal, primaryButtonClass, secondaryButtonClass } from './ui/Modal';
import { initInstall, installSnapshot, promptInstall, subscribeInstall, type InstallSnapshot } from '../lib/pwa';

export function useInstallState(): InstallSnapshot {
  useEffect(() => { initInstall(); }, []);
  return useSyncExternalStore(subscribeInstall, installSnapshot, installSnapshot);
}

function Step({ index, children }: { index: number; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2.5">
      <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-600/12 text-[11px] font-bold text-brand-700 dark:bg-brand-300/15 dark:text-brand-300">
        {index.toLocaleString('fa-IR')}
      </span>
      <span className="text-xs leading-6 text-brand-900/75 dark:text-brand-300/85">{children}</span>
    </li>
  );
}

export function InstallGuide({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { platform, browser, canPrompt } = useInstallState();
  const [retrying, setRetrying] = useState(false);

  const retry = async () => {
    setRetrying(true);
    const outcome = await promptInstall();
    setRetrying(false);
    if (outcome === 'accepted') onClose();
  };

  return (
    <Modal
      open={open}
      title="نصب برنامه روی دستگاه"
      subtitle="پس از نصب، برنامه مثل یک اپ مستقل با آیکون اختصاصی باز می‌شود و از این پس به‌جای مرورگر از همان آیکون اجرا می‌شود."
      onClose={onClose}
    >
      <div className="space-y-4">
        {canPrompt && (
          <button type="button" onClick={retry} disabled={retrying} className={`${primaryButtonClass} w-full disabled:opacity-60`}>
            <Download size={16} className="ml-1 inline" />
            {retrying ? 'در حال باز کردن پنجرهٔ نصب...' : 'نصب یک‌کلیکی برنامه'}
          </button>
        )}

        {platform === 'ios' ? (
          <div className="space-y-2">
            <p className="flex items-center gap-2 text-sm font-semibold text-brand-900 dark:text-cream-50">
              <Smartphone size={16} /> آیفون و آیپد (Safari)
            </p>
            <ol className="space-y-1.5">
              <Step index={1}>برنامه را در مرورگر <b>Safari</b> باز کنید.</Step>
              <Step index={2}>دکمهٔ <Share size={12} className="inline" /> <b>اشتراک‌گذاری</b> در نوار پایین را بزنید.</Step>
              <Step index={3}>گزینهٔ <b>Add to Home Screen</b> (افزودن به صفحهٔ اصلی) را انتخاب کنید.</Step>
              <Step index={4}>نام «گلدن آفیس» را تأیید کنید تا آیکون برنامه ساخته شود.</Step>
            </ol>
          </div>
        ) : platform === 'android' ? (
          <div className="space-y-2">
            <p className="flex items-center gap-2 text-sm font-semibold text-brand-900 dark:text-cream-50">
              <Smartphone size={16} /> اندروید ({browser || 'Chrome'})
            </p>
            <ol className="space-y-1.5">
              <Step index={1}>برنامه را در <b>Chrome</b> باز کنید (مرورگر پیش‌فرض سامانه).</Step>
              <Step index={2}>اگر پنجرهٔ نصب باز نشد، از منوی سه‌نقطهٔ بالا گزینهٔ <b>Install app</b> یا <b>افزودن به صفحهٔ اصلی</b> را بزنید.</Step>
              <Step index={3}>تأیید کنید تا آیکون «گلدن آفیس» کنار برنامه‌های دیگر قرار بگیرد.</Step>
            </ol>
          </div>
        ) : (
          <div className="space-y-2">
            <p className="flex items-center gap-2 text-sm font-semibold text-brand-900 dark:text-cream-50">
              <MonitorSmartphone size={16} /> رایانه ({browser || 'Chrome / Edge'})
            </p>
            <ol className="space-y-1.5">
              <Step index={1}>در نوار آدرس مرورگر، آیکون <b>نصب</b> (⊕ یا صفحه‌ای با فلش) را بزنید.</Step>
              <Step index={2}>اگر آیکون نبود، از منوی مرورگر گزینهٔ <b>Install app</b> / <b>نصب برنامه</b> را انتخاب کنید.</Step>
              <Step index={3}>در پنجرهٔ تأیید، <b>Install</b> را بزنید تا برنامه با پنجرهٔ مستقل باز شود.</Step>
            </ol>
          </div>
        )}

        <p className="rounded-lg bg-cream-100 px-3 py-2 text-[11px] leading-6 text-brand-900/70 dark:bg-brand-950/50 dark:text-brand-300/80">
          نصب روی مرورگرهای Chrome، Edge و Safari پشتیبانی می‌شود. در Firefox نصب مستقیم وجود ندارد؛ از Chrome یا Edge استفاده کنید.
          برنامه پس از نصب همان حساب کاربری و داده‌های سرور را نشان می‌دهد؛ نصب، داده‌ها را جدا نمی‌کند.
        </p>

        <div className="flex justify-end">
          <button type="button" onClick={onClose} className={secondaryButtonClass}>بستن</button>
        </div>
      </div>
    </Modal>
  );
}

export function InstallAppButton({ labeled = false, className = '' }: { labeled?: boolean; className?: string }) {
  const { installed } = useInstallState();
  const [guideOpen, setGuideOpen] = useState(false);

  const start = async () => {
    const outcome = await promptInstall();
    if (outcome !== 'accepted') setGuideOpen(true);
  };

  return (
    <>
      {installed ? (
        labeled ? (
          <span className={`inline-flex items-center gap-1.5 rounded-lg bg-brand-600/10 px-2.5 py-1.5 text-[11px] font-semibold text-brand-700 dark:bg-brand-300/10 dark:text-brand-300 ${className}`}>
            <CheckCircle2 size={13} aria-hidden /> نصب‌شده
          </span>
        ) : null
      ) : (
        <button
          type="button"
          onClick={start}
          title="نصب یک‌کلیکی برنامه روی این دستگاه"
          aria-label="نصب برنامه روی دستگاه"
          className={`inline-flex items-center gap-1.5 rounded-lg bg-gold-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-gold-700 transition-colors hover:bg-gold-500/25 dark:bg-gold-400/15 dark:text-gold-300 dark:hover:bg-gold-400/25 ${className}`}
        >
          <Download size={13} aria-hidden />
          <span className={labeled ? '' : 'hidden sm:inline'}>نصب برنامه</span>
        </button>
      )}
      <InstallGuide open={guideOpen} onClose={() => setGuideOpen(false)} />
    </>
  );
}
