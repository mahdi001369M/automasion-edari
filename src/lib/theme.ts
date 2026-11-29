// موتور تم مرکزی: توکن‌های رنگ، گردی، سایه، فونت و تولید CSS Variables
// هیچ رنگی در کامپوننت‌ها نباید ثابت بماند؛ همه از این توکن‌ها می‌آید.

export type ThemeMode = 'light' | 'dark' | 'auto';

export interface ThemeColors {
  primary: string;
  button: string;
  accent: string;
  bg: string;
  card: string;
  sidebar: string;
  text: string;
}

export interface Appearance {
  radius: number; // 0..24 پیکسل
  shadow: number; // 0..100 شدت
  font: string;
  fontScale: number; // 0.9..1.15
}

export interface Theme {
  id: string;
  name: string;
  builtIn?: boolean;
  colors: { light: ThemeColors; dark: ThemeColors };
}

export interface OrgPolicy {
  defaultTheme: string;
  force: boolean;
  allowedThemes: string[] | null;
  roleThemes: Record<string, string[]>;
  companyThemes: Record<string, string>;
}

export interface ThemeState {
  mode: ThemeMode;
  themeId: string;
  customThemes: Theme[];
  appearance: Appearance;
}

export const DEFAULT_APPEARANCE: Appearance = { radius: 16, shadow: 55, font: 'Vazirmatn', fontScale: 1 };

export const DEFAULT_POLICY: OrgPolicy = {
  defaultTheme: 'emerald',
  force: false,
  allowedThemes: null,
  roleThemes: {},
  companyThemes: {},
};

export const FONT_STACKS: Record<string, string> = {
  Vazirmatn: '"Vazirmatn", "IRANSans", "Tahoma", system-ui, sans-serif',
  IRANSans: '"IRANSans", "Vazirmatn", "Tahoma", system-ui, sans-serif',
  Tahoma: '"Tahoma", "Vazirmatn", system-ui, sans-serif',
  System: 'system-ui, -apple-system, "Segoe UI", "Vazirmatn", sans-serif',
};

/* --------------------------- ابزارهای رنگ --------------------------- */

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

export const normalizeHex = (value: string): string => {
  const raw = String(value || '').trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(raw)) return `#${raw.split('').map((c) => c + c).join('').toLowerCase()}`;
  if (/^[0-9a-fA-F]{6}$/.test(raw)) return `#${raw.toLowerCase()}`;
  return '';
};

export const hexToRgb = (hex: string): [number, number, number] => {
  const clean = normalizeHex(hex) || '#000000';
  return [
    parseInt(clean.slice(1, 3), 16),
    parseInt(clean.slice(3, 5), 16),
    parseInt(clean.slice(5, 7), 16),
  ];
};

export const rgbToHex = (r: number, g: number, b: number): string =>
  `#${[r, g, b].map((n) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0')).join('')}`;

export const rgbToCss = (hex: string): string => {
  const [r, g, b] = hexToRgb(hex);
  return `rgb(${r}, ${g}, ${b})`;
};

export const rgbStringToHex = (value: string): string => {
  const match = String(value).match(/(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})/);
  if (!match) return '';
  return rgbToHex(Number(match[1]), Number(match[2]), Number(match[3]));
};

/** مخلوط‌کردن دو رنگ؛ t=0 رنگ اول و t=1 رنگ دوم */
export const mix = (a: string, b: string, t: number): string => {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  const k = clamp(t, 0, 1);
  return rgbToHex(r1 + (r2 - r1) * k, g1 + (g2 - g1) * k, b1 + (b2 - b1) * k);
};

export const lighten = (hex: string, t: number) => mix(hex, '#ffffff', t);
export const darken = (hex: string, t: number) => mix(hex, '#000000', t);

export const luminance = (hex: string): number => {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export const contrastRatio = (a: string, b: string): number => {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};

export const isDarkColor = (hex: string) => luminance(hex) < 0.45;

/** رنگ متن خوانا روی یک پس‌زمینه */
export const readableOn = (bg: string): string => (contrastRatio(bg, '#ffffff') >= contrastRatio(bg, '#111111') ? '#ffffff' : '#111111');

/** اگر کنتراست کافی نبود، متن را تا رسیدن به حد قابل‌خواندن روشن/تیره می‌کند */
export const ensureContrast = (text: string, bg: string, min = 4.5): string => {
  if (contrastRatio(text, bg) >= min) return text;
  const target = isDarkColor(bg) ? '#ffffff' : '#000000';
  for (let t = 0.1; t <= 1; t += 0.1) {
    const candidate = mix(text, target, t);
    if (contrastRatio(candidate, bg) >= min) return candidate;
  }
  return target;
};

/* --------------------------- تم‌های آماده --------------------------- */

const pair = (light: ThemeColors, dark: ThemeColors) => ({ light, dark });

export const PRESET_THEMES: Theme[] = [
  {
    id: 'navy-gold', name: 'سرمه‌ای و طلایی', builtIn: true,
    colors: pair(
      { primary: '#0f2747', button: '#1b3a63', accent: '#c9a227', bg: '#f5f7fb', card: '#ffffff', sidebar: '#0b1f38', text: '#16233a' },
      { primary: '#93b4dc', button: '#2f5c92', accent: '#e0bc4a', bg: '#0a1220', card: '#111c2e', sidebar: '#08101c', text: '#e8eef7' },
    ),
  },
  {
    id: 'emerald', name: 'سبز سازمانی', builtIn: true,
    colors: pair(
      { primary: '#233727', button: '#355840', accent: '#D49B41', bg: '#F4F6F2', card: '#ffffff', sidebar: '#233727', text: '#223026' },
      { primary: '#a9c2ae', button: '#4f7a5d', accent: '#e3b463', bg: '#101a13', card: '#1a2920', sidebar: '#0c1610', text: '#e7ece7' },
    ),
  },
  {
    id: 'cream-coffee', name: 'کرم و قهوه‌ای', builtIn: true,
    colors: pair(
      { primary: '#4a3428', button: '#6b4a35', accent: '#b07a45', bg: '#faf5ec', card: '#fffdf9', sidebar: '#3b2a21', text: '#3a2b22' },
      { primary: '#e6d3c3', button: '#8a6247', accent: '#d8a468', bg: '#1a1310', card: '#241a15', sidebar: '#150f0c', text: '#f2e8dd' },
    ),
  },
  {
    id: 'modern-purple', name: 'بنفش مدرن', builtIn: true,
    colors: pair(
      { primary: '#4c1d95', button: '#6d28d9', accent: '#c026d3', bg: '#f8f6ff', card: '#ffffff', sidebar: '#2e1065', text: '#2a1a4a' },
      { primary: '#c4b5fd', button: '#7c3aed', accent: '#e879f9', bg: '#140f24', card: '#1e1733', sidebar: '#100b1c', text: '#ede9fe' },
    ),
  },
  {
    id: 'azure-white', name: 'آبی و سفید', builtIn: true,
    colors: pair(
      { primary: '#0b3a6e', button: '#1667b8', accent: '#0284c7', bg: '#f5f9fd', card: '#ffffff', sidebar: '#0a2f5a', text: '#102a43' },
      { primary: '#bae6fd', button: '#2489d8', accent: '#38bdf8', bg: '#0a1420', card: '#122232', sidebar: '#071019', text: '#e6f2fb' },
    ),
  },
  {
    id: 'olive', name: 'سبز زیتونی', builtIn: true,
    colors: pair(
      { primary: '#3f4a1f', button: '#5c6b2e', accent: '#c2a04a', bg: '#f7f7ef', card: '#fffefa', sidebar: '#333d19', text: '#2f3520' },
      { primary: '#cdd6a8', button: '#6f8040', accent: '#d6b45c', bg: '#14160c', card: '#1e2113', sidebar: '#0f1109', text: '#ecefd9' },
    ),
  },
  {
    id: 'burgundy', name: 'زرشکی و سفید', builtIn: true,
    colors: pair(
      { primary: '#5b1220', button: '#8a1c2f', accent: '#b98a5a', bg: '#fbf6f6', card: '#ffffff', sidebar: '#4a0f1a', text: '#3d1520' },
      { primary: '#f4c6cf', button: '#a52c40', accent: '#d4a373', bg: '#1a0d11', card: '#251318', sidebar: '#140a0d', text: '#f9eaee' },
    ),
  },
  {
    id: 'black-silver', name: 'مشکی و نقره‌ای', builtIn: true,
    colors: pair(
      { primary: '#1f1f24', button: '#3a3a42', accent: '#8b929c', bg: '#f6f6f8', card: '#ffffff', sidebar: '#16161a', text: '#232329' },
      { primary: '#d7dae0', button: '#55555f', accent: '#aeb6c2', bg: '#0b0b0e', card: '#16161b', sidebar: '#08080a', text: '#eceef2' },
    ),
  },
];

/** نسخه تاریک خودکار برای تم‌های اختصاصی */
export const autoDark = (light: ThemeColors): ThemeColors => {
  const bg = mix('#0b0d10', light.primary, 0.18);
  const card = mix(bg, '#ffffff', 0.06);
  const sidebar = mix(bg, '#000000', 0.35);
  const text = ensureContrast('#eef2f4', bg, 7);
  return {
    primary: ensureContrast(lighten(light.primary, 0.55), bg, 3),
    button: ensureContrast(lighten(light.button, 0.12), bg, 3),
    accent: lighten(light.accent, 0.18),
    bg,
    card,
    sidebar,
    text,
  };
};

/* --------------------------- تولید متغیرها --------------------------- */

const rgbTriple = (hex: string) => hexToRgb(hex).join(', ');

export interface TokenInput {
  colors: ThemeColors;
  appearance: Appearance;
  mode: 'light' | 'dark';
}

/** خروجی: نقشه CSS Variables که با style.setProperty روی :root اعمال می‌شود */
export function buildTokens({ colors, appearance, mode }: TokenInput): Record<string, string> {
  const dark = mode === 'dark';
  const bg = colors.bg;
  const card = colors.card;
  const text = ensureContrast(colors.text, bg, dark ? 7 : 4.5);
  const accent = dark ? lighten(colors.accent, 0.12) : darken(colors.accent, 0.05);
  const button = colors.button;
  const primary = colors.primary;
  const sidebar = colors.sidebar;
  const sidebarText = ensureContrast(dark ? '#f2f5f3' : '#f7faf7', sidebar, 7);
  const sidebarActive = ensureContrast(lighten(accent, 0.12), sidebar, 3);

  const scale = dark
    ? {
        950: darken(card, 0.45),
        900: card,
        800: lighten(card, 0.08),
        700: lighten(button, 0.05),
        600: button,
        500: lighten(button, 0.2),
        300: mix(text, card, 0.35),
      }
    : {
        950: darken(primary, 0.12),
        900: ensureContrast(primary, bg, 4.5),
        800: mix(primary, text, 0.45),
        700: button,
        600: lighten(button, 0.1),
        500: lighten(button, 0.26),
        300: mix(text, bg, 0.62),
      };

  const cream = dark
    ? {
        50: ensureContrast('#f2f5f1', bg, 7),
        100: mix(ensureContrast('#f2f5f1', bg, 7), bg, 0.16),
        200: mix(ensureContrast('#f2f5f1', bg, 7), bg, 0.3),
      }
    : {
        50: bg,
        100: mix(bg, text, 0.05),
        200: mix(bg, text, 0.12),
      };

  const accentScale = {
    700: dark ? darken(accent, 0.15) : darken(accent, 0.18),
    600: dark ? accent : darken(accent, 0.08),
    500: accent,
    400: lighten(accent, 0.16),
    300: dark ? lighten(accent, 0.3) : lighten(accent, 0.42),
  };

  const r = clamp(appearance.radius, 0, 24);
  const s = clamp(appearance.shadow, 0, 100) / 100;
  const fontStack = FONT_STACKS[appearance.font] ?? FONT_STACKS.Vazirmatn;
  const fontScale = clamp(appearance.fontScale || 1, 0.85, 1.2);

  const shadowAlpha = 0.08 + 0.22 * s;
  const cardShadow = `0 1px 2px rgba(${rgbTriple(darken(text, 0.5))}, ${0.04 + 0.04 * s}), 0 ${8 + 12 * s}px ${18 + 26 * s}px -${18 + 8 * s}px rgba(0, 0, 0, ${shadowAlpha})`;
  const hoverShadow = `0 ${12 + 10 * s}px ${28 + 24 * s}px -${18 + 10 * s}px rgba(0, 0, 0, ${(shadowAlpha + 0.08).toFixed(2)})`;

  return {
    '--gg-primary-950': scale[950],
    '--gg-primary-900': scale[900],
    '--gg-primary-800': scale[800],
    '--gg-primary-700': scale[700],
    '--gg-primary-600': scale[600],
    '--gg-primary-500': scale[500],
    '--gg-primary-300': scale[300],
    '--gg-accent-700': accentScale[700],
    '--gg-accent-600': accentScale[600],
    '--gg-accent-500': accentScale[500],
    '--gg-accent-400': accentScale[400],
    '--gg-accent-300': accentScale[300],
    '--gg-cream-50': cream[50],
    '--gg-cream-100': cream[100],
    '--gg-cream-200': cream[200],
    '--gg-bg': bg,
    '--gg-card': card,
    '--gg-card-border': mix(text, card, dark ? 0.82 : 0.9),
    '--gg-text': text,
    '--gg-text-muted': mix(text, bg, 0.42),
    '--gg-border': mix(text, bg, 0.85),
    '--gg-primary': primary,
    '--gg-button': button,
    '--gg-button-text': readableOn(button),
    '--gg-accent': accent,
    '--gg-sidebar': sidebar,
    '--gg-sidebar-2': darken(sidebar, 0.28),
    '--gg-sidebar-text': sidebarText,
    '--gg-sidebar-muted': mix(sidebarText, sidebar, 0.42),
    '--gg-sidebar-active': sidebarActive,
    '--gg-sidebar-active-bg': `rgba(${rgbTriple(accent)}, 0.16)`,
    '--gg-sidebar-hover': `rgba(${rgbTriple(sidebarText)}, 0.07)`,
    '--gg-sidebar-border': `rgba(${rgbTriple(accent)}, 0.16)`,
    '--gg-radius': `${r}px`,
    '--gg-radius-sm': `${Math.round(r * 0.5)}px`,
    '--gg-radius-lg': `${Math.round(r * 0.72)}px`,
    '--gg-radius-xl': `${Math.round(r * 0.9)}px`,
    '--gg-radius-2xl': `${Math.round(r * 1.15)}px`,
    '--gg-shadow-card': cardShadow,
    '--gg-shadow-hover': hoverShadow,
    '--gg-font': fontStack,
    '--gg-font-scale': String(fontScale),
    '--gg-chart-1': scale[700],
    '--gg-chart-2': accent,
    '--gg-chart-3': scale[500],
    '--gg-chart-4': accentScale[400],
    '--gg-chart-5': scale[300],
    '--gg-chart-6': mix(text, bg, 0.55),
    '--gg-success': '#16a34a',
    '--gg-warning': '#d97706',
    '--gg-danger': '#dc2626',
    '--gg-info': '#0284c7',
    '--gg-scheme': dark ? 'dark' : 'light',
  };
}

/** اعمال توکن‌ها روی ریشه سند به‌همراه کلاس تاریک و رنگ نوار مرورگر */
export function applyTokens(tokens: Record<string, string>, mode: 'light' | 'dark', themeId?: string) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  Object.entries(tokens).forEach(([key, value]) => root.style.setProperty(key, value));
  root.classList.toggle('dark', mode === 'dark');
  root.style.colorScheme = mode;
  if (themeId) root.dataset.theme = themeId;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', tokens['--gg-sidebar'] || '#233727');
  try {
    localStorage.setItem('gg_theme_vars', JSON.stringify(tokens));
    localStorage.setItem('gg_theme_mode', mode);
  } catch { /* فضا در دسترس نیست */ }
}

export const resolveTheme = (themes: Theme[], id: string): Theme =>
  themes.find((theme) => theme.id === id) ?? PRESET_THEMES.find((theme) => theme.id === id) ?? PRESET_THEMES[1];

export const allThemes = (custom: Theme[]): Theme[] => [...PRESET_THEMES, ...custom];

export const themeColorsFor = (theme: Theme, mode: 'light' | 'dark'): ThemeColors =>
  mode === 'dark' ? theme.colors.dark : theme.colors.light;

/** بررسی کیفیت: کنتراست متن روی پس‌زمینه و کارت */
export function auditContrast(colors: ThemeColors, mode: 'light' | 'dark') {
  const bg = colors.bg;
  const card = colors.card;
  return {
    textOnBg: contrastRatio(colors.text, bg),
    textOnCard: contrastRatio(colors.text, card),
    accentOnBg: contrastRatio(colors.accent, bg),
    buttonText: contrastRatio(readableOn(colors.button), colors.button),
    sidebarText: contrastRatio('#f7faf7', colors.sidebar),
    mode,
  };
}
