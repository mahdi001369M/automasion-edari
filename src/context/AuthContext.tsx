import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { FactoryId, User } from '../types';
import { api, ApiError, type ApiUser } from '../lib/api';

interface AuthContextType {
  user: User | null;
  permissions: string[];
  isAuthenticated: boolean;
  loading: boolean;
  mustChangePassword: boolean;
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string; mfaRequired?: boolean; mfaToken?: string }>;
  logout: () => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<{ ok: boolean; error?: string }>;
  hasPermission: (permission: string) => boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);
const STORAGE_KEY = 'gg_auth_user';
const PERMS_KEY = 'gg_auth_perms';
const MUST_CHANGE_KEY = 'gg_auth_must_change';

const toAppUser = (account: ApiUser): User => {
  const companies = account.companies || [];
  const primary = companies.find((c) => c !== '*' && c !== 'group') as FactoryId | undefined;
  return {
    id: account.id,
    name: account.name,
    email: account.email,
    role: account.role,
    factoryId: account.role === 'مدیرعامل groupe' || companies.includes('*') || companies.includes('group')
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
  const [mustChangePassword, setMustChangePassword] = useState(false);

  useEffect(() => {
    let alive = true;
    api.me()
      .then((res) => {
        if (!alive) return;
        setUser(toAppUser(res.user));
        setPermissions(res.user.permissions ?? []);
        setMustChangePassword(!!res.user.mustChangePassword);
        localStorage.setItem(MUST_CHANGE_KEY, res.user.mustChangePassword ? '1' : '0');
        localStorage.setItem(STORAGE_KEY, JSON.stringify(toAppUser(res.user)));
      })
      .catch((error: unknown) => {
        if (!alive) return;
        if (error instanceof ApiError && error.status !== 401) {
          // Server unavailable: use stored session only if it has valid data (not a demo user with empty data)
          try {
            const saved = localStorage.getItem(STORAGE_KEY);
            if (saved) {
              const parsed = JSON.parse(saved);
              // If user has real data (id, email, role), consider it a valid session
              // If user is a demo/currentUser with minimal data, treat as unauthenticated
              if (parsed.id && parsed.email && parsed.role) {
                setUser(parsed as User);
                setPermissions(JSON.parse(localStorage.getItem(PERMS_KEY) || '[]') as string[]);
                // تغییر رمز اجباری نیز باید در حالت قطعی سرور حفظ شود تا راهی برای دور زدن آن نباشد
                setMustChangePassword(localStorage.getItem(MUST_CHANGE_KEY) === '1');
              } else {
                // No valid session data - force re-authentication
                setUser(null);
                setPermissions([]);
                setMustChangePassword(false);
              }
            }
          } catch { /* ignore */ }
        } else {
          // Non-401 error or explicit logout - clear session
          localStorage.removeItem(STORAGE_KEY);
          localStorage.removeItem(PERMS_KEY);
          localStorage.removeItem(MUST_CHANGE_KEY);
        }
      })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  // Login method - authenticates against real API only
  const login = useCallback(async (email: string, password: string) => {
    try {
      const res = await api.login(email, password);
      if (res.mfaRequired) {
        return { ok: false, mfaRequired: true, mfaToken: res.mfaToken, error: 'کد احراز هویت دومرحله‌ای را وارد کنید' };
      }
      const nextUser = toAppUser(res.user);
      setUser(nextUser);
      setPermissions(res.user.permissions ?? []);
      setMustChangePassword(!!res.user.mustChangePassword);
      localStorage.setItem(MUST_CHANGE_KEY, res.user.mustChangePassword ? '1' : '0');
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextUser));
      localStorage.setItem(PERMS_KEY, JSON.stringify(res.user.permissions ?? []));
      return { ok: true };
    } catch (error) {
      // Always return false for login errors - no offline demo fallback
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
    localStorage.removeItem(MUST_CHANGE_KEY);
  }, []);

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    try {
      await api.changePassword(currentPassword, newPassword);
      setMustChangePassword(false);
      localStorage.setItem(MUST_CHANGE_KEY, '0');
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
      user, permissions, isAuthenticated: !!user && !mustChangePassword, loading, mustChangePassword,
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
