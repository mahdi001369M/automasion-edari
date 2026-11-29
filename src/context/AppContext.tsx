import { createContext, useContext, useState, useEffect } from 'react';
import type { ReactNode } from 'react';
import type { FactoryId } from '../types';
import { factories } from '../data/mockData';
import { api, type ServerNotification } from '../lib/api';
import { useAuth } from './AuthContext';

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
  const [darkMode, setDarkMode] = useState(false);
  const [selectedFactory, setSelectedFactory] = useState<FactoryId | 'all'>('all');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifications, setNotifications] = useState<ServerNotification[]>([]);

  const toggleDarkMode = () => {
    setDarkMode(prev => {
      const next = !prev;
      document.documentElement.classList.toggle('dark', next);
      return next;
    });
  };

  const toggleSidebar = () => setSidebarCollapsed(prev => !prev);

  const refreshNotifications = async () => {
    try {
      const res = await api.notifications();
      setNotifications(res.items);
    } catch {
      /* آفلاین یا بی‌دسترسی */
    }
  };

  useEffect(() => {
    if (!isAuthenticated) {
      setNotifications([]);
      return;
    }
    let alive = true;
    const load = () => {
      api.notifications()
        .then((res) => { if (alive) setNotifications(res.items); })
        .catch(() => { /* بعداً */ });
    };
    load();
    const timer = window.setInterval(load, 30_000);
    return () => { alive = false; window.clearInterval(timer); };
  }, [isAuthenticated]);

  return (
    <AppContext.Provider value={{
      darkMode, toggleDarkMode, selectedFactory, setSelectedFactory,
      sidebarCollapsed, toggleSidebar, factories,
      mobileMenuOpen, setMobileMenuOpen, toggleMobileMenu: () => setMobileMenuOpen((prev) => !prev),
      notifications, unreadCount: notifications.filter((n) => !n.read).length,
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
