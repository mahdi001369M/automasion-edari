import { createContext, useContext, useState, useEffect } from 'react';
import type { ReactNode } from 'react';
import type { FactoryId } from '../types';
import { factories } from '../data/mockData';
import { api, type ServerNotification } from '../lib/api';
import { useAuth } from './AuthContext';
import { setThemeCompany, useTheme } from './ThemeContext';

interface AppContextType {
  darkMode: boolean;
  toggleDarkMode: () => void;
  selectedFactory: FactoryId | 'all';
  setSelectedFactory: (f: FactoryId | 'all') => void;
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (open: boolean) => void;
  toggleMobileMenu: () => void;
  factories: typeof factories;
  notifications: ServerNotification[];
  unreadCount: number;
  refreshNotifications: () => Promise<void>;
}

const AppContext = createContext<AppContextType | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth();
  const { resolvedMode, setMode } = useTheme();
  const darkMode = resolvedMode === 'dark';
  const [selectedFactory, setSelectedFactoryState] = useState<FactoryId | 'all'>('all');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifications, setNotifications] = useState<ServerNotification[]>([]);

  // تم هر مجموعه زیرمجموعه (در صورت تعیین مدیر) با انتخاب آن مجموعه اعمال می‌شود
  const setSelectedFactory = (factory: FactoryId | 'all') => {
    setSelectedFactoryState(factory);
    setThemeCompany(factory === 'all' ? null : factory);
  };

  const toggleDarkMode = () => { void setMode(darkMode ? 'light' : 'dark'); };

  const toggleSidebar = () => setSidebarCollapsed(prev => !prev);

  const refreshNotifications = async () => {
    try {
      if (!isAuthenticated) return;
      const res = await api.notifications();
      setNotifications(res.items);
    } catch {
      /* آفلاین یا بی‌دسترسی */
    }
  };

  // اعلان‌ها فقط برای کاربر واردشده معنا دارند؛ نیازی به پاک‌کردن state در افکت نیست
  const visibleNotifications = isAuthenticated ? notifications : [];

  useEffect(() => {
    if (!isAuthenticated) return;
    let alive = true;
    const load = () => {
      // در تب پنهان درخواست تکراری ارسال نمی‌شود (بهینه‌سازی مصرف)
      if (document.visibilityState === 'hidden') return;
      api.notifications()
        .then((res) => { if (alive) setNotifications(res.items); })
        .catch(() => { /* آفلاین یا بی‌دسترسی */ });
    };
    load();
    const timer = window.setInterval(load, 15_000);
    const onVisible = () => { if (document.visibilityState === 'visible') load(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', load);
    return () => {
      alive = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', load);
    };
  }, [isAuthenticated]);

  return (
    <AppContext.Provider value={{
      darkMode, toggleDarkMode, selectedFactory, setSelectedFactory,
      sidebarCollapsed, toggleSidebar, factories,
      mobileMenuOpen, setMobileMenuOpen, toggleMobileMenu: () => setMobileMenuOpen((prev) => !prev),
      notifications: visibleNotifications, unreadCount: visibleNotifications.filter((n) => !n.read).length,
      refreshNotifications,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
