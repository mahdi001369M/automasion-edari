import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { Bell, Search, Sun, Moon, Menu, Database, ShieldCheck, LogOut, KeyRound, ChevronDown, Wifi, Download } from 'lucide-react';
import { Modal, Field, inputClass, primaryButtonClass, secondaryButtonClass } from '../ui/Modal';
import { InstallAppButton, InstallGuide, useInstallState } from '../InstallApp';

const PASSWORD_MIN = 10;

export function Topbar() {
  const { darkMode, toggleDarkMode, toggleMobileMenu, unreadCount } = useApp();
  const { user, logout, mustChangePassword, changePassword } = useAuth();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [passwords, setPasswords] = useState({ current: '', next: '', repeat: '' });
  const [passwordError, setPasswordError] = useState('');
  const [passwordDone, setPasswordDone] = useState('');
  const [saving, setSaving] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const { installed } = useInstallState();
  const [installGuideOpen, setInstallGuideOpen] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      }
    };
    const onClick = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, []);

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault();
    const query = searchQuery.trim();
    navigate(query ? `/search?q=${encodeURIComponent(query)}` : '/search');
  };

  const submitPassword = async (event: React.FormEvent) => {
    event.preventDefault();
    setPasswordError('');
    setPasswordDone('');
    if (passwords.next.length < PASSWORD_MIN) {
      setPasswordError(`رمز جدید باید حداقل ${PASSWORD_MIN} کاراکتر باشد.`);
      return;
    }
    if (passwords.next === passwords.current) {
      setPasswordError('رمز جدید نباید با رمز فعلی یکسان باشد.');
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
      setPasswordDone('رمز عبور تغییر کرد و سایر نشست‌های این حساب باطل شدند.');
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
    <header className="glass-light sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-brand-900/8 px-3 shadow-sm sm:gap-4 sm:px-6 dark:border-brand-300/10">
      <button
        onClick={toggleMobileMenu}
        aria-label="نمایش یا پنهان‌کردن منو"
        className="rounded-lg p-2 text-brand-800 transition-colors hover:bg-brand-900/6 lg:hidden dark:text-brand-300"
      >
        <Menu size={20} />
      </button>

      <form onSubmit={submitSearch} className="relative max-w-xl flex-1" role="search">
        <button type="submit" className="absolute right-3 top-1/2 -translate-y-1/2 text-brand-900/35 transition-colors hover:text-gold-600" title="جستجو" aria-label="جستجوی سراسری">
          <Search size={17} />
        </button>
        <input
          ref={searchRef}
          type="search"
          placeholder="جستجوی سراسری در نامه‌ها، اسناد، کارکنان..."
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          aria-label="جستجوی سراسری"
          className="w-full rounded-xl border border-brand-900/10 bg-[color:var(--gg-card)]/70 py-2.5 pl-16 pr-10 text-sm text-brand-900 placeholder-brand-900/35 transition-all focus:border-gold-500/60 focus:bg-[color:var(--gg-card)] focus:outline-none focus:ring-2 focus:ring-gold-500/20 dark:border-brand-300/12 dark:bg-brand-950/40 dark:text-cream-50 dark:placeholder-brand-300/40"
        />
        <kbd className="pointer-events-none absolute left-2.5 top-1/2 hidden -translate-y-1/2 rounded-md border border-brand-900/12 bg-[color:var(--gg-card)]/70 px-1.5 py-0.5 text-[10px] font-semibold text-brand-900/40 sm:block dark:border-brand-300/15 dark:bg-brand-900/60 dark:text-brand-300/60">
          Ctrl K
        </kbd>
      </form>

      <div className="hidden items-center gap-2 xl:flex">
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600/10 px-2.5 py-1.5 text-[11px] font-semibold text-brand-700 dark:bg-brand-300/10 dark:text-brand-300">
          <Wifi size={13} aria-hidden /> سرور متصل
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-sky-700 dark:text-sky-300">
          <Database size={13} aria-hidden /> D1
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-gold-500/14 px-2.5 py-1.5 text-[11px] font-semibold text-gold-700 dark:text-gold-300">
          <ShieldCheck size={13} aria-hidden /> نشست امن
        </span>
      </div>

      <div className="flex items-center gap-1.5">
        <InstallAppButton />

        <button
          onClick={toggleDarkMode}
          aria-label="تغییر حالت روشن و تاریک"
          title="حالت روشن/تاریک"
          className="rounded-lg p-2 text-brand-800 transition-colors hover:bg-brand-900/6 dark:text-brand-300 dark:hover:bg-brand-300/10"
        >
          {darkMode ? <Sun size={19} /> : <Moon size={19} />}
        </button>

        <button
          onClick={() => navigate('/notifications')}
          className="relative rounded-lg p-2 text-brand-800 transition-colors hover:bg-brand-900/6 dark:text-brand-300 dark:hover:bg-brand-300/10"
          title="اعلان‌ها"
          aria-label={unreadCount > 0 ? `${unreadCount} اعلان خوانده‌نشده` : 'اعلان‌ها'}
        >
          <Bell size={19} />
          {unreadCount > 0 && (
            <span className="tabular absolute right-0.5 top-0.5 grid min-w-4 place-items-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
              {unreadCount > 9 ? '+۹' : unreadCount.toLocaleString('fa-IR')}
            </span>
          )}
        </button>

        {user && (
          <div className="relative" ref={menuRef}>
            <button
              onClick={() => setMenuOpen((open) => !open)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              className="flex items-center gap-2 rounded-xl border border-brand-900/10 bg-[color:var(--gg-card)]/60 py-1 pl-1.5 pr-2 transition-colors hover:border-gold-500/50 dark:border-brand-300/12 dark:bg-brand-950/40"
            >
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-brand-700 to-brand-600 text-xs font-bold text-gold-300">
                {user.name ? user.name[0] + (user.name.split(' ')[1]?.[0] ?? '') : 'GG'}
              </span>
              <span className="hidden max-w-28 truncate text-xs font-semibold text-brand-900 sm:block dark:text-cream-50">{user.name}</span>
              <ChevronDown size={14} className={`text-brand-900/40 transition-transform ${menuOpen ? 'rotate-180' : ''}`} />
              {mustChangePassword && <span className="h-2 w-2 rounded-full bg-gold-500" aria-label="تغییر رمز الزامی است" />}
            </button>
            {menuOpen && (
              <div role="menu" className="absolute left-0 mt-2 w-56 overflow-hidden rounded-xl border border-brand-900/10 bg-[color:var(--gg-card)] shadow-xl animate-fadeIn dark:border-brand-300/15 dark:bg-brand-900">
                <div className="border-b border-brand-900/8 px-4 py-3 dark:border-brand-300/10">
                  <p className="truncate text-sm font-semibold text-brand-900 dark:text-cream-50">{user.name}</p>
                  <p className="truncate text-[11px] text-brand-900/50 dark:text-brand-300">{user.role}</p>
                </div>
                <button
                  role="menuitem"
                  onClick={() => { setMenuOpen(false); setPasswordOpen(true); setPasswordError(''); setPasswordDone(''); }}
                  className="flex w-full items-center gap-2 px-4 py-2.5 text-right text-xs text-brand-900 transition-colors hover:bg-cream-50 dark:text-cream-100 dark:hover:bg-brand-800/60"
                >
                  <KeyRound size={15} /> تغییر رمز عبور
                </button>
                {!installed && (
                  <button
                    role="menuitem"
                    onClick={() => { setMenuOpen(false); setInstallGuideOpen(true); }}
                    className="flex w-full items-center gap-2 px-4 py-2.5 text-right text-xs text-brand-900 transition-colors hover:bg-cream-50 dark:text-cream-100 dark:hover:bg-brand-800/60"
                  >
                    <Download size={15} /> نصب برنامه روی دستگاه
                  </button>
                )}
                <button
                  role="menuitem"
                  onClick={() => { setMenuOpen(false); navigate('/settings'); }}
                  className="flex w-full items-center gap-2 px-4 py-2.5 text-right text-xs text-brand-900 transition-colors hover:bg-cream-50 dark:text-cream-100 dark:hover:bg-brand-800/60"
                >
                  <ShieldCheck size={15} /> تنظیمات حساب
                </button>
                <button
                  role="menuitem"
                  onClick={doLogout}
                  className="flex w-full items-center gap-2 border-t border-brand-900/8 px-4 py-2.5 text-right text-xs text-red-600 transition-colors hover:bg-red-50 dark:border-brand-300/10 dark:hover:bg-red-500/10"
                >
                  <LogOut size={15} /> خروج از حساب
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <InstallGuide open={installGuideOpen} onClose={() => setInstallGuideOpen(false)} />

      <Modal
        open={passwordOpen}
        title="تغییر رمز عبور"
        subtitle={mustChangePassword ? 'برای امنیت حساب باید رمز اولیه را تغییر دهید' : 'با تغییر رمز، سایر نشست‌های این حساب باطل می‌شوند'}
        onClose={() => setPasswordOpen(false)}
      >
        <form onSubmit={submitPassword} className="space-y-4">
          <Field label="رمز فعلی" required>
            <input type="password" dir="ltr" autoComplete="current-password" value={passwords.current} onChange={(event) => setPasswords({ ...passwords, current: event.target.value })} className={inputClass} required />
          </Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="رمز جدید" hint={`حداقل ${PASSWORD_MIN} کاراکتر`} required>
              <input type="password" dir="ltr" autoComplete="new-password" value={passwords.next} onChange={(event) => setPasswords({ ...passwords, next: event.target.value })} className={inputClass} minLength={PASSWORD_MIN} required />
            </Field>
            <Field label="تکرار رمز جدید" required>
              <input type="password" dir="ltr" autoComplete="new-password" value={passwords.repeat} onChange={(event) => setPasswords({ ...passwords, repeat: event.target.value })} className={inputClass} minLength={PASSWORD_MIN} required />
            </Field>
          </div>
          {passwordError && <p role="alert" className="text-sm text-red-600">{passwordError}</p>}
          {passwordDone && <p role="status" className="rounded-lg bg-brand-600/10 px-3 py-2 text-sm text-brand-700 dark:text-brand-300">{passwordDone}</p>}
          <div className="flex items-center gap-3">
            <button type="submit" disabled={saving} className={`${primaryButtonClass} flex-1 disabled:opacity-60`}>{saving ? 'در حال ذخیره...' : 'ذخیره رمز جدید'}</button>
            <button type="button" onClick={() => setPasswordOpen(false)} className={secondaryButtonClass}>بستن</button>
          </div>
        </form>
      </Modal>
    </header>
  );
}
