import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { FactoryId, User } from '../types';
import { api, ApiError, type ApiUser } from '../lib/api';
import { currentUser } from '../data/mockData';

interface AuthContextType {
  user: User | null;
  permissions: string[];
  isAuthenticated: boolean;
  loading: boolean;
  offlineDemo: boolean;
  mustChangePassword: boolean;
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<{ ok: boolean; error?: string }>;
  hasPermission: (permission: string) => boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);
const STORAGE_KEY = 'gg_auth_user';
const PERMS_KEY = 'gg_auth_perms';

const toAppUser = (account: ApiUser): User => {
  const companies = account.companies || [];
  const primary = companies.find((c) => c !== '*' && c !== 'group') as FactoryId | undefined;
  return {
    id: account.id,
    name: account.name,
    email: account.email,
    role: account.role,
    factoryId: account.role === 'مدیرعامل گروه' || companies.includes('*') || companies.includes('group')
      ? 'group'
      : primary ?? 'group',
    department: account.role,
    avatar: '',
  };
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [offlineDemo, setOfflineDemo] = useState(false);
  const [mustChangePassword, setMustChangePassword] = useState(false);

  useEffect(() => {
    let alive = true;
    api.me()
      .then((res) => {
        if (!alive) return;
        setUser(toAppUser(res.user));
        setPermissions(res.user.permissions ?? []);
        setMustChangePassword(!!res.user.mustChangePassword);
        setOfflineDemo(false);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(toAppUser(res.user)));
      })
      .catch((error: unknown) => {
        if (!alive) return;
        if (error instanceof ApiError && error.status !== 401) {
          // سرور در دسترس نیست: نشست ذخیره‌شده برای کار آفلاین استفاده می‌شود
          try {
            const saved = localStorage.getItem(STORAGE_KEY);
            if (saved) {
              setUser(JSON.parse(saved) as User);
              setPermissions(JSON.parse(localStorage.getItem(PERMS_KEY) || '[]') as string[]);
              setOfflineDemo(true);
            }
          } catch { /* ignore */ }
        } else {
          localStorage.removeItem(STORAGE_KEY);
          localStorage.removeItem(PERMS_KEY);
        }
      })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    try {
      const res = await api.login(email, password);
      const nextUser = toAppUser(res.user);
      setUser(nextUser);
      setPermissions(res.user.permissions ?? []);
      setMustChangePassword(!!res.user.mustChangePassword);
      setOfflineDemo(false);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextUser));
      localStorage.setItem(PERMS_KEY, JSON.stringify(res.user.permissions ?? []));
      return { ok: true };
    } catch (error) {
      if (error instanceof ApiError && error.status === 0) {
        const demo: User = { ...currentUser, email: email.trim() } as User;
        setUser(demo);
        setPermissions(['مشاهده', 'ایجاد', 'ویرایش', 'حذف', 'تأیید', 'رد', 'ارجاع', 'دانلود', 'چاپ', 'خروجی گرفتن', 'مدیریت دسترسی']);
        setOfflineDemo(true);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(demo));
        return { ok: true };
      }
      return { ok: false, error: error instanceof Error ? error.message : 'ورود ناموفق بود' };
    }
  }, []);

  const logout = useCallback(async () => {
    try { await api.logout(); } catch { /* آفلاین */ }
    setUser(null);
    setPermissions([]);
    setMustChangePassword(false);
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(PERMS_KEY);
  }, []);

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    try {
      await api.changePassword(currentPassword, newPassword);
      setMustChangePassword(false);
      return { ok: true };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : 'تغییر رمز ناموفق بود' };
    }
  }, []);

  const hasPermission = useCallback(
    (permission: string) => permissions.includes(permission) || ['مدیرعامل گروه', 'مدیر ارشد', 'مدیر سامانه'].includes(user?.role ?? ''),
    [permissions, user],
  );

  return (
    <AuthContext.Provider value={{
      user, permissions, isAuthenticated: !!user, loading, offlineDemo, mustChangePassword,
      login, logout, changePassword, hasPermission,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
