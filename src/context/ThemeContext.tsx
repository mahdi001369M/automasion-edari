import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { api } from '../lib/api';
import { useAuth } from './AuthContext';
import {
  DEFAULT_APPEARANCE, DEFAULT_POLICY, PRESET_THEMES,
  applyTokens, auditContrast, autoDark, buildTokens, resolveTheme, themeColorsFor,
  type Appearance, type OrgPolicy, type Theme, type ThemeColors, type ThemeMode, type ThemeState,
} from '../lib/theme';

interface ThemeContextValue {
  /** وضعیت اعمال‌شده */
  state: ThemeState;
  /** وضعیت پیش‌نمایش (اعمال‌نشده) */
  draft: ThemeState | null;
  resolvedMode: 'light' | 'dark';
  themes: Theme[];
  activeTheme: Theme;
  effectiveThemeId: string;
  policy: OrgPolicy;
  policyNotice: string;
  saving: boolean;
  companyKey: string | null;
  /** تغییر وضعیت پیش‌نمایش زنده */
  preview: (next: ThemeState) => void;
  cancelPreview: () => void;
  apply: (next?: ThemeState) => Promise<{ ok: boolean; error?: string }>;
  resetDefaults: () => Promise<{ ok: boolean; error?: string }>;
  setMode: (mode: ThemeMode) => Promise<void>;
  setThemeId: (id: string) => Promise<void>;
  setAppearance: (patch: Partial<Appearance>) => Promise<void>;
  saveCustomThemes: (themes: Theme[]) => Promise<{ ok: boolean; error?: string }>;
  savePolicy: (policy: OrgPolicy) => Promise<{ ok: boolean; error?: string }>;
  refreshPolicy: () => Promise<void>;
  contrast: ReturnType<typeof auditContrast>;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const STORAGE_KEY = 'gg_theme_v1';
const DEFAULT_THEME_ID = 'emerald';

const defaultState = (): ThemeState => ({
  mode: 'light',
  themeId: DEFAULT_THEME_ID,
  customThemes: [],
  appearance: { ...DEFAULT_APPEARANCE },
});

const sanitizeState = (raw: unknown): ThemeState => {
  const base = defaultState();
  if (!raw || typeof raw !== 'object') return base;
  const value = raw as Partial<ThemeState>;
  const appearance = { ...base.appearance, ...(value.appearance || {}) };
  return {
    mode: value.mode === 'dark' || value.mode === 'auto' ? value.mode : 'light',
    themeId: typeof value.themeId === 'string' && value.themeId ? value.themeId : base.themeId,
    customThemes: Array.isArray(value.customThemes) ? value.customThemes.filter((theme) => theme && typeof theme.id === 'string' && theme.colors?.light) : [],
    appearance: {
      radius: Number.isFinite(appearance.radius) ? appearance.radius : base.appearance.radius,
      shadow: Number.isFinite(appearance.shadow) ? appearance.shadow : base.appearance.shadow,
      font: typeof appearance.font === 'string' ? appearance.font : base.appearance.font,
      fontScale: Number.isFinite(appearance.fontScale) ? appearance.fontScale : base.appearance.fontScale,
    },
  };
};

const readLocal = (): ThemeState => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    return sanitizeState(JSON.parse(raw));
  } catch {
    return defaultState();
  }
};

const systemMode = (): 'light' | 'dark' => {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated, user } = useAuth();
  const [state, setState] = useState<ThemeState>(readLocal);
  const [draft, setDraft] = useState<ThemeState | null>(null);
  const [policy, setPolicy] = useState<OrgPolicy>(DEFAULT_POLICY);
  const [saving, setSaving] = useState(false);
  const [companyKey, setCompanyKey] = useState<string | null>(null);
  const [system, setSystem] = useState<'light' | 'dark'>(systemMode);
  const loadedFor = useRef<string | null>(null);

  const shown = draft ?? state;
  const resolvedMode: 'light' | 'dark' = shown.mode === 'auto' ? system : shown.mode;

  const themes = useMemo(() => [...PRESET_THEMES, ...shown.customThemes], [shown.customThemes]);

  /** تم مؤثر با احترام به سیاست سازمان و تم شرکت انتخاب‌شده */
  const effectiveThemeId = useMemo(() => {
    const allowedForRole = user?.role && policy.roleThemes[user.role] ? policy.roleThemes[user.role] : null;
    const allowed = allowedForRole ?? policy.allowedThemes;
    const known = (id: string) => themes.some((theme) => theme.id === id) || id === DEFAULT_THEME_ID;
    let id = shown.themeId;
    if (policy.force) id = policy.defaultTheme || DEFAULT_THEME_ID;
    else if (allowed && allowed.length > 0 && !allowed.includes(id)) id = policy.defaultTheme || DEFAULT_THEME_ID;
    if (companyKey && policy.companyThemes[companyKey] && known(policy.companyThemes[companyKey])) {
      id = policy.companyThemes[companyKey];
    }
    return known(id) ? id : DEFAULT_THEME_ID;
  }, [shown.themeId, policy, themes, companyKey, user?.role]);

  const activeTheme = useMemo(() => resolveTheme(themes, effectiveThemeId), [themes, effectiveThemeId]);

  const policyNotice = useMemo(() => {
    if (policy.force) return 'مدیریت سازمان استفاده از تم سازمانی را الزام کرده است؛ تغییر تم شخصی روی ظاهر شما اثر ندارد.';
    if (companyKey && policy.companyThemes[companyKey]) {
      return `تم «${activeTheme.name}» برای مجموعه فعال به‌صورت سازمانی تعیین شده است.`;
    }
    return '';
  }, [policy.force, policy.companyThemes, companyKey, activeTheme.name]);

  const tokens = useMemo(
    () => buildTokens({ colors: themeColorsFor(activeTheme, resolvedMode), appearance: shown.appearance, mode: resolvedMode }),
    [activeTheme, resolvedMode, shown.appearance],
  );

  // اعمال زنده توکن‌ها — بدون بارگذاری مجدد صفحه
  useEffect(() => {
    applyTokens(tokens, resolvedMode, activeTheme.id);
  }, [tokens, resolvedMode, activeTheme.id]);

  // اندازه پایه نوشته‌ها روی ریشه اعمال می‌شود (همه remها مقیاس می‌گیرند)
  useEffect(() => {
    const scale = shown.appearance.fontScale || 1;
    document.documentElement.style.fontSize = `${Math.round(16 * scale * 100) / 100}px`;
  }, [shown.appearance.fontScale]);

  // حالت خودکار: تغییر تنظیمات سیستم را زنده دنبال می‌کند
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (event: MediaQueryListEvent) => setSystem(event.matches ? 'dark' : 'light');
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  const persist = useCallback(async (next: ThemeState): Promise<{ ok: boolean; error?: string }> => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* فضا در دسترس نیست */ }
    if (!isAuthenticated) return { ok: true };
    try {
      const res = await api.savePreferences(next);
      if (res.policy) setPolicy({ ...DEFAULT_POLICY, ...res.policy });
      return { ok: true, error: res.notice };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : 'ذخیره تنظیمات ظاهر ناموفق بود' };
    }
  }, [isAuthenticated]);

  const preview = useCallback((next: ThemeState) => setDraft(sanitizeState(next)), []);
  const cancelPreview = useCallback(() => setDraft(null), []);

  const apply = useCallback(async (next?: ThemeState) => {
    const target = sanitizeState(next ?? draft ?? state);
    setSaving(true);
    const result = await persist(target);
    setSaving(false);
    if (result.ok) {
      setState(target);
      setDraft(null);
    }
    return result;
  }, [draft, state, persist]);

  const setMode = useCallback(async (mode: ThemeMode) => {
    const next = { ...(draft ?? state), mode };
    setDraft(null);
    setState(next);
    await persist(next);
  }, [draft, state, persist]);

  const setThemeId = useCallback(async (id: string) => {
    const next = { ...(draft ?? state), themeId: id };
    setDraft(null);
    setState(next);
    await persist(next);
  }, [draft, state, persist]);

  const setAppearance = useCallback(async (patch: Partial<Appearance>) => {
    const next = { ...(draft ?? state), appearance: { ...(draft ?? state).appearance, ...patch } };
    setDraft(null);
    setState(next);
    await persist(next);
  }, [draft, state, persist]);

  const saveCustomThemes = useCallback(async (list: Theme[]) => {
    const next = { ...state, customThemes: list };
    const result = await persist(next);
    if (result.ok) setState(next);
    return result;
  }, [state, persist]);

  const refreshPolicy = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const res = await api.orgPreferences();
      setPolicy({ ...DEFAULT_POLICY, ...res.policy });
    } catch { /* عدم دسترسی مدیریتی */ }
  }, [isAuthenticated]);

  const savePolicy = useCallback(async (next: OrgPolicy) => {
    setSaving(true);
    try {
      const res = await api.saveOrgPreferences(next);
      setPolicy({ ...DEFAULT_POLICY, ...(res.policy ?? next) });
      return { ok: true };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : 'ذخیره سیاست سازمان ناموفق بود' };
    } finally {
      setSaving(false);
    }
  }, []);

  const resetDefaults = useCallback(async () => {
    const next = defaultState();
    const result = await persist(next);
    if (result.ok) {
      setState(next);
      setDraft(null);
    }
    return result;
  }, [persist]);

  // همگام‌سازی با پایگاه داده برای کاربر احراز هویت‌شده
  useEffect(() => {
    if (!isAuthenticated) {
      loadedFor.current = null;
      return;
    }
    const ownerId = user?.id ?? 'me';
    if (loadedFor.current === ownerId) return;
    loadedFor.current = ownerId;
    let alive = true;
    api.preferences()
      .then((res) => {
        if (!alive) return;
        setPolicy({ ...DEFAULT_POLICY, ...(res.policy || {}) });
        if (res.state) setState(sanitizeState(res.state));
        else {
          // نخستین ورود: تم فعلی همین مرورگر به حساب کاربر منتقل می‌شود
          const local = readLocal();
          setState(local);
          void api.savePreferences(local).catch(() => null);
        }
      })
      .catch(() => { /* آفلاین: تنظیمات محلی معتبر است */ });
    return () => { alive = false; };
  }, [isAuthenticated, user?.id]);

  const contrast = useMemo(
    () => auditContrast(themeColorsFor(activeTheme, resolvedMode), resolvedMode),
    [activeTheme, resolvedMode],
  );

  const value: ThemeContextValue = {
    state,
    draft,
    resolvedMode,
    themes,
    activeTheme,
    effectiveThemeId,
    policy,
    policyNotice,
    saving,
    companyKey,
    preview,
    cancelPreview,
    apply,
    resetDefaults,
    setMode,
    setThemeId,
    setAppearance,
    saveCustomThemes,
    savePolicy,
    refreshPolicy,
    contrast,
  };

  return (
    <ThemeContext.Provider value={value}>
      {children}
      <ThemeCompanyBridge onChange={setCompanyKey} />
    </ThemeContext.Provider>
  );
}

/** پل ارتباطی با انتخاب مجموعه؛ در AppProvider ثبت می‌شود */
let companyListener: ((key: string | null) => void) | null = null;

export const setThemeCompany = (key: string | null) => { companyListener?.(key); };

function ThemeCompanyBridge({ onChange }: { onChange: (key: string | null) => void }) {
  useEffect(() => {
    companyListener = onChange;
    return () => { companyListener = null; };
  }, [onChange]);
  return null;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}

/** کمکی برای ساخت تم اختصاصی از رنگ‌های روشن */
export const buildCustomTheme = (name: string, colors: ThemeColors, existing?: Theme): Theme => ({
  id: existing?.id ?? `custom-${Date.now().toString(36)}`,
  name,
  colors: { light: colors, dark: autoDark(colors) },
});

export const cloneTheme = (theme: Theme, name?: string): Theme => ({
  id: `custom-${Date.now().toString(36)}`,
  name: name ?? `${theme.name} (کپی)`,
  colors: { light: { ...theme.colors.light }, dark: { ...theme.colors.dark } },
});

export type { Appearance, Theme, ThemeColors, ThemeMode, OrgPolicy };
