import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { Bell, Search, Sun, Moon, Menu, Database, Shield, LogOut, KeyRound, WifiOff } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal, Field, inputClass, primaryButtonClass, secondaryButtonClass } from '../ui/Modal';

export function Topbar() {
  const { darkMode, toggleDarkMode, toggleMobileMenu, unreadCount } = useApp();
  const { user, logout, mustChangePassword, changePassword, offlineDemo } = useAuth();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [passwords, setPasswords] = useState({ current: '', next: '', repeat: '' });
  const [passwordError, setPasswordError] = useState('');
  const [saving, setSaving] = useState(false);

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search');
  };

  const submitPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError('');
    if (passwords.next.length < 8) {
      setPasswordError('رمز جدید باید حداقل ۸ کاراکتر باشد.');
      return;
    }
    if (passwords.next !== passwords.repeat) {
      setPasswordError('تکرار رمز جدید مطابقت ندارد.');
      return;
    }
    setSaving(true);
    const result = await changePassword(passwords.current, passwords.next);
    setSaving(false);
    if (result.ok) {
      setPasswordOpen(false);
      setPasswords({ current: '', next: '', repeat: '' });
    } else {
      setPasswordError(result.error || 'تغییر رمز ناموفق بود');
    }
  };

  const doLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-b border-slate-200/60 dark:border-slate-700/60 flex items-center px-3 sm:px-6 gap-2 sm:gap-4">
      <button onClick={toggleMobileMenu} aria-label="نمایش یا پنهان‌کردن منو" className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 lg:hidden">
        <Menu size={20} />
      </button>

      <form onSubmit={submitSearch} className="flex-1 max-w-xl relative">
        <button type="submit" className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-emerald-600 transition-colors" title="جستجو" aria-label="جستجوی سراسری">
          <Search size={18} />
        </button>
        <input
          type="search"
          placeholder="جستجوی سراسری در نامه‌ها، اسناد، کارکنان..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          aria-label="جستجوی سراسری"
          className="w-full pr-10 pl-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-emerald-500/50 focus:ring-2 focus:ring-emerald-500/20 text-sm text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none transition-all"
        />
      </form>

      <div className="hidden md:flex items-center gap-3">
        <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg ${offlineDemo ? 'bg-amber-50 dark:bg-amber-900/20' : 'bg-emerald-50 dark:bg-emerald-900/20'}`}>
          {offlineDemo ? <WifiOff size={12} className="text-amber-600" /> : <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse-soft" />}
          <span className={`text-xs font-medium ${offlineDemo ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'}`}>{offlineDemo ? 'حالت محلی' : 'سرور'}</span>
        </div>
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-900/20">
          <Database size={14} className="text-blue-600 dark:text-blue-400" />
          <span className="text-xs text-blue-700 dark:text-blue-400 font-medium">DB</span>
        </div>
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-900/20">
          <Shield size={14} className="text-amber-600 dark:text-amber-400" />
          <span className="text-xs text-amber-700 dark:text-amber-400 font-medium">امن</span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button onClick={toggleDarkMode} aria-label="تغییر حالت روشن و تاریک" className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors">
          {darkMode ? <Sun size={20} /> : <Moon size={20} />}
        </button>

        {user ? (
          <>
            <button
              onClick={() => { setPasswordOpen(true); setPasswordError(''); }}
              title="تغییر رمز عبور"
              className={`relative p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 ${mustChangePassword ? 'ring-2 ring-amber-400' : ''}`}
            >
              <KeyRound size={17} />
              {mustChangePassword && <span className="absolute top-1 left-1 w-2 h-2 rounded-full bg-amber-500" />}
            </button>
            <button onClick={doLogout} title="خروج" aria-label="خروج از حساب" className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors">
              <LogOut size={16} className="w-4 h-4" />
            </button>
            <button
              onClick={() => setPasswordOpen(true)}
              title={`${user.name} — ${user.role}`}
              className="w-9 h-9 rounded-full bg-gradient-to-br from-emerald-500 to-amber-500 flex items-center justify-center text-white text-sm font-bold cursor-pointer"
            >
              {user.name ? user.name[0] + (user.name.split(' ')[1]?.[0] ?? '') : 'GG'}
            </button>
          </>
        ) : (
          <button className="w-9 h-9 rounded-full bg-gradient-to-br from-emerald-500 to-amber-500 flex items-center justify-center text-white text-sm font-bold">GG</button>
        )}

        <button
          onClick={() => navigate('/notifications')}
          className="relative p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors"
          title="اعلان‌ها"
          aria-label="اعلان‌ها"
        >
          <Bell size={20} />
          {unreadCount > 0 && (
            <span className="absolute top-1.5 right-1.5 min-w-4 h-4 px-0.5 rounded-full bg-red-500 text-white text-[10px] flex items-center justify-center font-bold">
              {unreadCount > 9 ? '+۹' : unreadCount.toLocaleString('fa-IR')}
            </span>
          )}
        </button>
      </div>

      <Modal open={passwordOpen} title="تغییر رمز عبور" subtitle={mustChangePassword ? 'برای امنیت حساب، رمز اولیه را تغییر دهید' : 'رمز جدید خود را تعیین کنید'} onClose={() => setPasswordOpen(false)}>
        <form onSubmit={submitPassword} className="space-y-4">
          <Field label="رمز فعلی">
            <input type="password" dir="ltr" autoComplete="current-password" value={passwords.current} onChange={(e) => setPasswords({ ...passwords, current: e.target.value })} className={inputClass} required />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="رمز جدید">
              <input type="password" dir="ltr" autoComplete="new-password" value={passwords.next} onChange={(e) => setPasswords({ ...passwords, next: e.target.value })} className={inputClass} minLength={8} required />
            </Field>
            <Field label="تکرار رمز جدید">
              <input type="password" dir="ltr" autoComplete="new-password" value={passwords.repeat} onChange={(e) => setPasswords({ ...passwords, repeat: e.target.value })} className={inputClass} minLength={8} required />
            </Field>
          </div>
          {passwordError && <p role="alert" className="text-sm text-red-600">{passwordError}</p>}
          <div className="flex items-center gap-3">
            <button type="submit" disabled={saving} className={`${primaryButtonClass} flex-1 disabled:opacity-60`}>{saving ? 'در حال ذخیره...' : 'ذخیره رمز جدید'}</button>
            <button type="button" onClick={() => setPasswordOpen(false)} className={secondaryButtonClass}>انصراف</button>
          </div>
        </form>
      </Modal>
    </header>
  );
}
