import { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { FlaskConical } from 'lucide-react';
import { sampleDataCount } from '../../lib/ui';
import { Sidebar } from './Sidebar';
import { TrainingGuide } from '../TrainingGuide';
import { Topbar } from './Topbar';
import { useApp } from '../../context/AppContext';
import { apiStatus } from '../../lib/api';
import { WifiOff, AlertTriangle } from 'lucide-react';

export function Layout() {
  const { sidebarCollapsed, mobileMenuOpen, setMobileMenuOpen } = useApp();
  const [online, setOnline] = useState(apiStatus());
  const [syncError, setSyncError] = useState('');
  const [samples, setSamples] = useState(sampleDataCount());
  const [demoDismissed, setDemoDismissed] = useState(false);

  useEffect(() => {
    const onStatus = (event: Event) => setOnline((event as CustomEvent<boolean>).detail);
    const onError = (event: Event) => {
      setSyncError(String((event as CustomEvent<string>).detail || 'خطا در ذخیره‌سازی'));
      window.setTimeout(() => setSyncError(''), 6000);
    };
    const onSample = (event: Event) => setSamples(Number((event as CustomEvent<number>).detail) || 0);
    window.addEventListener('gg-api-status', onStatus);
    window.addEventListener('gg-sync-error', onError);
    window.addEventListener('gg-sample-data', onSample);
    return () => {
      window.removeEventListener('gg-api-status', onStatus);
      window.removeEventListener('gg-sync-error', onError);
      window.removeEventListener('gg-sample-data', onSample);
    };
  }, []);

  return (
    <div className="gg-app-bg min-h-screen">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:right-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-brand-800 focus:px-4 focus:py-2 focus:text-cream-50"
      >
        پرش به محتوای اصلی
      </a>
      <Sidebar />
      {mobileMenuOpen && (
        <button
          aria-label="بستن منو"
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-30 bg-brand-950/55 backdrop-blur-sm lg:hidden"
        />
      )}
      <div className={`mr-0 transition-all duration-300 ${sidebarCollapsed ? 'lg:mr-20' : 'lg:mr-72'}`}>
        <Topbar />
        <div className="mx-auto w-full max-w-[1600px] px-4 sm:px-6">
          {!online && (
            <div role="status" className="mt-4 flex items-start gap-2 rounded-xl border border-gold-500/30 bg-gold-300/20 px-4 py-2.5 text-xs text-brand-900 sm:text-sm dark:border-gold-500/25 dark:bg-gold-500/10 dark:text-gold-300">
              <WifiOff size={16} className="mt-0.5 shrink-0" />
              <span>ارتباط با سرور قطع است؛ بخش‌های مجاز از حافظه محلی کار می‌کنند و تغییرات پس از اتصال با تشخیص تعارض همگام می‌شوند.</span>
            </div>
          )}
          {samples > 0 && !demoDismissed && (
            <div role="status" className="mt-4 flex items-start justify-between gap-3 rounded-xl border border-gold-600/30 bg-gold-300/25 px-4 py-2.5 text-xs text-brand-900 sm:text-sm dark:border-gold-500/25 dark:bg-gold-500/10 dark:text-gold-300">
              <span className="flex items-start gap-2">
                <FlaskConical size={16} className="mt-0.5 shrink-0" />
در {samples.toLocaleString('fa-IR')} بخش، اطلاعات نمونه (آزمایشی) نمایش داده می‌شود؛ این اعداد عملکرد واقعی سازمان نیستند.
              </span>
              <button onClick={() => setDemoDismissed(true)} className="shrink-0 rounded-lg px-2 py-0.5 text-[11px] font-semibold hover:bg-brand-900/8" aria-label="بستن پیام داده آزمایشی">بستن</button>
            </div>
          )}
          {syncError && (
            <div role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-red-500/25 bg-red-50 px-4 py-2.5 text-xs text-red-700 sm:text-sm dark:bg-red-500/10 dark:text-red-300">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" /> {syncError}
            </div>
          )}
          <main id="main-content" className="py-5 sm:py-7">
            <Outlet />
            <TrainingGuide />
          </main>
          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-brand-900/8 py-4 text-[11px] text-brand-900/45 dark:border-brand-300/10 dark:text-brand-300/70">
            <span>© GOLDEN GROUP — سامانه جامع اتوماسیون اداری</span>
            <span>طراحی و برنامه‌نویسی: مهدی دهقانی</span>
          </footer>
        </div>
      </div>
    </div>
  );
}
