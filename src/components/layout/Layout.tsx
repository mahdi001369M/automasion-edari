import { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { useApp } from '../../context/AppContext';
import { apiStatus } from '../../lib/api';
import { WifiOff, AlertTriangle } from 'lucide-react';

export function Layout() {
  const { sidebarCollapsed, mobileMenuOpen, setMobileMenuOpen } = useApp();
  const [online, setOnline] = useState(apiStatus());
  const [syncError, setSyncError] = useState('');

  useEffect(() => {
    const onStatus = (event: Event) => setOnline((event as CustomEvent<boolean>).detail);
    const onError = (event: Event) => {
      setSyncError(String((event as CustomEvent<string>).detail || 'خطا در ذخیره‌سازی'));
      window.setTimeout(() => setSyncError(''), 6000);
    };
    window.addEventListener('gg-api-status', onStatus);
    window.addEventListener('gg-sync-error', onError);
    return () => {
      window.removeEventListener('gg-api-status', onStatus);
      window.removeEventListener('gg-sync-error', onError);
    };
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:right-3 focus:z-50 focus:rounded-lg focus:bg-emerald-600 focus:px-4 focus:py-2 focus:text-white"
      >
        پرش به محتوای اصلی
      </a>
      <Sidebar />
      {mobileMenuOpen && (
        <button
          aria-label="بستن منو"
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
        />
      )}
      <div className={`transition-all duration-300 mr-0 ${sidebarCollapsed ? 'lg:mr-20' : 'lg:mr-72'}`}>
        <Topbar />
        {!online && (
          <div role="status" className="mx-6 mt-4 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
            <WifiOff size={16} /> ارتباط با سرور قطع است؛ تغییرات موقتاً در همین مرورگر ذخیره و پس از اتصال ارسال می‌شوند.
          </div>
        )}
        {syncError && (
          <div role="alert" className="mx-6 mt-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700 dark:border-red-800 dark:bg-red-900/20 dark:text-red-300">
            <AlertTriangle size={16} /> {syncError}
          </div>
        )}
        <main id="main-content" className="p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
