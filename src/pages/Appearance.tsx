import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card } from '../components/ui/Card';
import { Field, inputClass, primaryButtonClass, secondaryButtonClass } from '../components/ui/Modal';
import { useTheme, buildCustomTheme, cloneTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import {
  Check, Copy, Palette, Pencil, Plus, RefreshCw, RotateCcw, Save, ShieldCheck, Sun, Moon, MonitorSmartphone, Trash2, TriangleAlert, Building2, Users, Eye,
} from 'lucide-react';
import {
  DEFAULT_POLICY, PRESET_THEMES, auditContrast, ensureContrast,
  autoDark, normalizeHex, readableOn, rgbToCss, themeColorsFor,
  type Appearance, type OrgPolicy, type Theme, type ThemeColors, type ThemeMode,
} from '../lib/theme';

const COLOR_FIELDS: { key: keyof ThemeColors; label: string; hint: string }[] = [
  { key: 'primary', label: 'رنگ اصلی', hint: 'تیترها، عنوان‌ها و رنگ شاخص' },
  { key: 'button', label: 'رنگ دکمه‌ها', hint: 'دکمه‌های اصلی و پیوندهای فعال' },
  { key: 'accent', label: 'رنگ تأکیدی', hint: 'نشان‌ها، تمرکز و نمودار دوم' },
  { key: 'bg', label: 'رنگ پس‌زمینه', hint: 'زمینهٔ صفحات' },
  { key: 'card', label: 'رنگ کارت‌ها', hint: 'سطح کارت‌ها، جدول‌ها و مودال‌ها' },
  { key: 'sidebar', label: 'رنگ منو و نوار کناری', hint: 'منوی راست و نوار بالایی' },
  { key: 'text', label: 'رنگ متن‌ها', hint: 'متن اصلی؛ کنتراست خودکار بررسی می‌شود' },
];

const MODE_OPTIONS: { value: ThemeMode; label: string; icon: typeof Sun }[] = [
  { value: 'light', label: 'روشن', icon: Sun },
  { value: 'dark', label: 'تاریک', icon: Moon },
  { value: 'auto', label: 'خودکار', icon: MonitorSmartphone },
];

const FONT_OPTIONS = ['Vazirmatn', 'IRANSans', 'Tahoma', 'System'];
const SCALE_OPTIONS = ['0.9', '1', '1.08', '1.15'];

function MiniPreview({ colors: base, mode, size = 'sm' }: { colors: ThemeColors; mode: 'light' | 'dark'; size?: 'sm' | 'lg' }) {
  const colors = mode === 'dark' ? autoDark(base) : base;
  const bg = colors.bg;
  const card = colors.card;
  const text = ensureContrast(colors.text, bg, 4.5);
  const muted = `color-mix(in srgb, ${text} 55%, ${bg})`;
  const radius = size === 'lg' ? 16 : 8;
  const buttonText = readableOn(colors.button);
  return (
    <div
      dir="rtl"
      className="flex overflow-hidden rounded-xl border"
      style={{ background: bg, borderColor: `color-mix(in srgb, ${text} 12%, ${bg})`, minHeight: size === 'lg' ? 178 : 96 }}
      aria-hidden
    >
      <div className="flex w-1/4 flex-col gap-1 p-1.5" style={{ background: colors.sidebar }}>
        <span className="mb-1 h-3 w-7 rounded" style={{ background: 'linear-gradient(135deg,#d49b41,#b8822f)' }} />
        {[0, 1, 2].map((i) => (
          <span key={i} className="h-1.5 rounded-full" style={{ background: i === 0 ? 'color-mix(in srgb, #ffffff 55%, transparent)' : 'color-mix(in srgb, #ffffff 22%, transparent)', width: i === 2 ? '70%' : '100%' }} />
        ))}
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-2">
        <div className="flex items-center justify-between">
          <span className="h-2 rounded-full" style={{ background: text, width: size === 'lg' ? 84 : 54 }} />
          <span className="h-3 w-3 rounded-full" style={{ background: colors.accent }} />
        </div>
        <div className="flex gap-1.5">
          {[0, 1].map((i) => (
            <div key={i} className="flex-1 p-1.5" style={{ background: card, borderRadius: radius, border: `1px solid color-mix(in srgb, ${text} 10%, ${card})` }}>
              <span className="block h-1 rounded" style={{ background: muted, width: '60%' }} />
              <span className="mt-1 block h-2 w-6 rounded" style={{ background: text }} />
            </div>
          ))}
        </div>
        <div className="mt-auto flex items-center gap-1.5">
          <span className="rounded-md px-2 py-1 text-[8px] font-bold" style={{ background: colors.button, color: buttonText }}>دکمه</span>
          <span className="rounded-md border px-2 py-1 text-[8px]" style={{ borderColor: colors.accent, color: text }}>برچسب</span>
        </div>
      </div>
    </div>
  );
}

function ContrastRow({ label, value }: { label: string; value: number }) {
  const ok = value >= 4.5;
  const soft = value >= 3 && value < 4.5;
  return (
    <div className="flex items-center justify-between rounded-lg bg-brand-900/4 px-3 py-2 text-xs dark:bg-brand-300/8">
      <span className="text-brand-900/70 dark:text-brand-300">{label}</span>
      <span className={`tabular font-bold ${ok ? 'text-emerald-600' : soft ? 'text-gold-700 dark:text-gold-300' : 'text-red-600 dark:text-red-300'}`}>
        {value.toFixed(2)} : ۱ {ok ? 'قابل قبول' : soft ? 'مرزی' : 'نامناسب'}
      </span>
    </div>
  );
}

export function Appearance() {
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  const { factories } = useApp();
  const theme = useTheme();
  const { state, draft, resolvedMode, themes, activeTheme, policy, policyNotice, saving } = theme;

  const [builderOpen, setBuilderOpen] = useState(false);
  const [builderName, setBuilderName] = useState('تم اختصاصی من');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [builderColors, setBuilderColors] = useState<ThemeColors>(themeColorsFor(activeTheme, resolvedMode));
  const [builderLook, setBuilderLook] = useState<Appearance>(state.appearance);
  const [message, setMessage] = useState<{ text: string; tone: 'ok' | 'error' } | null>(null);
  const [policyDraft, setPolicyDraft] = useState<OrgPolicy>(policy);
  const [colorDraft, setColorDraft] = useState<{ key: keyof ThemeColors; text: string } | null>(null);

  const canManage = hasPermission('مدیریت دسترسی');
  const pending = draft !== null;

  const notify = (text: string, tone: 'ok' | 'error' = 'ok') => {
    setMessage({ text, tone });
    window.setTimeout(() => setMessage(null), 4000);
  };

  const previewState = (patch: Partial<typeof state>) => theme.preview({ ...(draft ?? state), ...patch });

  const choosePreset = (id: string) => {
    previewState({ themeId: id });
  };

  const commit = async () => {
    const result = await theme.apply();
    if (result.ok) notify(result.error || 'تنظیمات ظاهر ذخیره و اعمال شد.');
    else notify(result.error || 'ذخیره تنظیمات ظاهر ناموفق بود.', 'error');
  };

  const cancel = () => {
    theme.cancelPreview();
    notify('تغییرات پیش‌نمایش لغو شد.');
  };

  const startBuilder = (themeToEdit?: Theme) => {
    // همیشه از پالت روشن شروع می‌کنیم؛ نسخهٔ تاریک به‌صورت خودکار و کنترل‌شده ساخته می‌شود
    const source = themeToEdit ? { ...themeToEdit.colors.light } : themeColorsFor(activeTheme, 'light');
    setBuilderColors({ ...source });
    setBuilderName(themeToEdit?.name ?? 'تم اختصاصی من');
    setEditingId(themeToEdit?.id ?? null);
    setBuilderLook(state.appearance);
    setBuilderOpen(true);
  };

  const setColor = (key: keyof ThemeColors, value: string) => {
    const hex = normalizeHex(value);
    setBuilderColors((prev) => ({ ...prev, [key]: hex || prev[key] }));
  };

  const applyLook = (look: Appearance) => {
    setBuilderLook(look);
    theme.preview({ ...(draft ?? state), appearance: look });
  };

  const saveCustom = async (applyNow: boolean) => {
    if (!builderName.trim()) {
      notify('نام تم را وارد کنید.', 'error');
      return;
    }
    const existing = editingId ? themes.find((item) => item.id === editingId) : undefined;
    const built = buildCustomTheme(builderName.trim(), { ...builderColors }, existing);
    const list = existing
      ? state.customThemes.map((item) => (item.id === existing.id ? built : item))
      : [...state.customThemes, built];
    const result = await theme.saveCustomThemes(list);
    if (!result.ok) {
      notify(result.error || 'ذخیره تم اختصاصی ناموفق بود.', 'error');
      return;
    }
    if (applyNow) {
      await theme.apply({ ...state, customThemes: list, themeId: built.id, appearance: builderLook });
      notify(`تم «${built.name}» ساخته و اعمال شد.`);
    } else {
      theme.preview({ ...state, customThemes: list, themeId: built.id, appearance: builderLook });
      notify(`تم «${built.name}» ذخیره شد؛ برای اعمال، «اعمال تغییرات» را بزنید.`);
    }
    setEditingId(built.id);
  };

  const removeCustom = async (id: string) => {
    const list = state.customThemes.filter((item) => item.id !== id);
    const fallback = state.themeId === id ? 'emerald' : state.themeId;
    const result = await theme.saveCustomThemes(list);
    if (!result.ok) {
      notify(result.error || 'حذف تم ناموفق بود.', 'error');
      return;
    }
    await theme.apply({ ...state, customThemes: list, themeId: fallback });
    if (editingId === id) setEditingId(null);
    notify('تم اختصاصی حذف شد.');
  };

  const duplicate = async (source: Theme) => {
    const copy = cloneTheme(source);
    const result = await theme.saveCustomThemes([...state.customThemes, copy]);
    if (!result.ok) {
      notify(result.error || 'کپی تم ناموفق بود.', 'error');
      return;
    }
    notify(`کپی «${source.name}» با نام «${copy.name}» ذخیره شد.`);
  };

  const modeDisabled = policy.force;

  const contrastRows = useMemo(() => {
    const colors = themeColorsFor(activeTheme, resolvedMode);
    const audit = auditContrast(colors, resolvedMode);
    return [
      { label: 'متن روی پس‌زمینه', value: audit.textOnBg },
      { label: 'متن روی کارت', value: audit.textOnCard },
      { label: 'رنگ تأکیدی روی پس‌زمینه', value: audit.accentOnBg },
      { label: 'متن دکمه روی رنگ دکمه', value: audit.buttonText },
      { label: 'متن منو روی نوار کناری', value: audit.sidebarText },
    ];
  }, [activeTheme, resolvedMode]);

  const savePolicy = async () => {
    const result = await theme.savePolicy(policyDraft);
    if (result.ok) notify('سیاست ظاهر سازمان ذخیره شد.');
    else notify(result.error || 'ذخیره سیاست سازمان ناموفق بود.', 'error');
  };

  const toggleAllowed = (id: string) => {
    const current = policyDraft.allowedThemes ?? themes.map((item) => item.id);
    const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
    setPolicyDraft({ ...policyDraft, allowedThemes: next });
  };

  return (
    <div className="animate-fadeIn space-y-5 pb-24">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-extrabold text-brand-900 sm:text-2xl dark:text-cream-50">
            <Palette size={22} /> شخصی‌سازی ظاهر
          </h1>
          <p className="mt-1 text-xs text-brand-900/55 sm:text-sm dark:text-brand-300">
            تم آماده یا اختصاصی بسازید؛ تغییرها زنده روی همین صفحه اعمال می‌شوند و برای حساب شما ذخیره می‌شوند.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-brand-900/5 px-2.5 py-1.5 text-[11px] font-semibold text-brand-800 dark:bg-brand-300/10 dark:text-brand-300">
            تم فعال: {activeTheme.name} · {resolvedMode === 'dark' ? 'تاریک' : 'روشن'}
          </span>
          <button onClick={() => { void theme.resetDefaults().then((r) => notify(r.ok ? 'تنظیمات ظاهر به حالت پیش‌فرض بازگشت.' : (r.error || 'بازنشانی ناموفق بود.'), r.ok ? 'ok' : 'error')); }} className={secondaryButtonClass}>
            <RotateCcw size={15} /> بازگشت به پیش‌فرض
          </button>
        </div>
      </div>

      {message && (
        <div role={message.tone === 'ok' ? 'status' : 'alert'} className={`rounded-xl border px-4 py-2.5 text-sm ${message.tone === 'ok' ? 'border-brand-600/25 bg-brand-600/8 text-brand-800 dark:text-brand-300' : 'border-red-500/25 bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300'}`}>
          {message.text}
        </div>
      )}

      {policyNotice && (
        <div role="status" className="flex items-start gap-2 rounded-xl border border-gold-600/30 bg-gold-300/20 px-4 py-2.5 text-xs leading-6 text-brand-900 dark:border-gold-500/25 dark:bg-gold-500/10 dark:text-gold-300">
          <ShieldCheck size={16} className="mt-0.5 shrink-0" /> {policyNotice}
        </div>
      )}

      {/* پی‌نما: پیش‌نمایش اعمال‌نشده */}
      {pending && (
        <div className="sticky top-16 z-20 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gold-600/40 bg-gold-300/30 px-4 py-2.5 text-xs text-brand-900 backdrop-blur dark:bg-gold-500/15 dark:text-gold-300">
          <span className="flex items-center gap-2 font-semibold"><Eye size={15} /> پیش‌نمایش اعمال‌نشده — پیش از ذخیره، همهٔ صفحات را می‌بینید.</span>
          <span className="flex items-center gap-2">
            <button onClick={() => void commit()} disabled={saving} className={`${primaryButtonClass} !px-3 !py-1.5 text-xs disabled:opacity-60`}><Check size={14} /> اعمال تغییرات</button>
            <button onClick={cancel} className={`${secondaryButtonClass} !px-3 !py-1.5 text-xs`}>لغو</button>
          </span>
        </div>
      )}

      <Card title="حالت نمایش" subtitle="روشن، تاریک یا هم‌گام با تنظیمات سیستم‌عامل">
        <div className="flex flex-wrap gap-2">
          {MODE_OPTIONS.map((option) => {
            const Icon = option.icon;
            const active = state.mode === option.value;
            return (
              <button
                key={option.value}
                onClick={() => { void theme.setMode(option.value); }}
                disabled={modeDisabled}
                aria-pressed={active}
                className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${active ? 'border-gold-500/60 bg-gold-500/12 text-brand-900 dark:text-gold-300' : 'border-brand-900/10 text-brand-900/65 hover:bg-brand-900/5 dark:border-brand-300/15 dark:text-brand-300'}`}
              >
                <Icon size={15} /> {option.label}
              </button>
            );
          })}
          {modeDisabled && <span className="self-center text-[11px] text-red-600 dark:text-red-300">تغییر حالت نمایش توسط مدیریت محدود شده است.</span>}
        </div>
      </Card>

      <Card title="تم‌های آماده" subtitle={`${PRESET_THEMES.length} تم با نسخهٔ روشن و تاریک — روی هر تم کلیک کنید تا پیش‌نمایش زنده ببینید`}>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {PRESET_THEMES.map((preset) => {
            const colors = themeColorsFor(preset, resolvedMode);
            const active = theme.effectiveThemeId === preset.id;
            return (
              <button
                key={preset.id}
                onClick={() => choosePreset(preset.id)}
                aria-pressed={active}
                className={`group rounded-xl border p-2 text-right transition-all ${active ? 'border-gold-500/70 ring-2 ring-gold-500/25' : 'border-brand-900/10 hover:border-gold-500/40 dark:border-brand-300/15'}`}
              >
                <MiniPreview colors={colors} mode={resolvedMode} />
                <span className="mt-2 flex items-center justify-between gap-1">
                  <span className="truncate text-[11px] font-semibold text-brand-900 dark:text-cream-50">{preset.name}</span>
                  {active ? <Check size={14} className="shrink-0 text-emerald-600" /> : <span className="flex gap-1">
                    <span className="h-2.5 w-2.5 rounded-full border border-black/10" style={{ background: colors.primary }} />
                    <span className="h-2.5 w-2.5 rounded-full border border-black/10" style={{ background: colors.accent }} />
                  </span>}
                </span>
              </button>
            );
          })}
        </div>
        {state.customThemes.length > 0 && (
          <div className="mt-4 space-y-2">
            <p className="text-xs font-bold text-brand-900 dark:text-cream-50">تم‌های اختصاصی شما</p>
            {state.customThemes.map((custom) => (
              <div key={custom.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand-900/10 p-2 dark:border-brand-300/15">
                <button onClick={() => choosePreset(custom.id)} className="flex items-center gap-2 text-right">
                  <span className="h-6 w-6 rounded-lg border border-black/10" style={{ background: custom.colors.light.button }} />
                  <span className="text-xs font-semibold text-brand-900 dark:text-cream-50">{custom.name}</span>
                  {theme.effectiveThemeId === custom.id && <Check size={13} className="text-emerald-600" />}
                </button>
                <div className="flex items-center gap-1">
                  <button onClick={() => startBuilder(custom)} aria-label={`ویرایش ${custom.name}`} title="ویرایش" className="rounded-lg p-1.5 text-brand-900/60 hover:bg-brand-900/5 dark:text-brand-300"><Pencil size={14} /></button>
                  <button onClick={() => void duplicate(custom)} aria-label={`کپی ${custom.name}`} title="کپی" className="rounded-lg p-1.5 text-brand-900/60 hover:bg-brand-900/5 dark:text-brand-300"><Copy size={14} /></button>
                  <button onClick={() => void removeCustom(custom.id)} aria-label={`حذف ${custom.name}`} title="حذف" className="rounded-lg p-1.5 text-brand-900/60 hover:bg-red-50 hover:text-red-600 dark:text-brand-300"><Trash2 size={14} /></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card
        title="ساخت تم اختصاصی"
        subtitle="رنگ‌ها را با انتخابگر یا کد HEX/RGB تعیین کنید؛ پیش‌نمایش هم‌زمان به‌روز می‌شود"
        action={<button onClick={() => startBuilder()} className={secondaryButtonClass}><Plus size={15} /> تم جدید</button>}
      >
        {!builderOpen ? (
          <div className="flex flex-col items-start gap-2 rounded-xl bg-brand-900/4 p-4 text-xs text-brand-900/65 dark:bg-brand-300/8 dark:text-brand-300">
            <span>با «تم جدید» یک تم بسازید یا از تم فعلی شروع کنید؛ می‌توانید چند تم اختصاصی ذخیره و بین آن‌ها جابه‌جا شوید.</span>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => startBuilder()} className={secondaryButtonClass}><Plus size={14} /> ساخت از تم فعلی</button>
              <button onClick={() => startBuilder(PRESET_THEMES[0])} className={secondaryButtonClass}><Copy size={14} /> شروع از «سرمه‌ای و طلایی»</button>
            </div>
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-3">
              <Field label="نام تم" required>
                <input value={builderName} onChange={(event) => setBuilderName(event.target.value)} className={inputClass} placeholder="مثلاً تم هلدینگ ۱۴۰۵" />
              </Field>

              {COLOR_FIELDS.map((field) => {
                const value = builderColors[field.key];
                const rgb = rgbToCss(value);
                return (
                  <div key={field.key} className="grid grid-cols-[1fr_auto] items-center gap-2 rounded-xl border border-brand-900/8 p-2 dark:border-brand-300/12">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-brand-900 dark:text-cream-50">{field.label}</p>
                      <p className="text-[10px] text-brand-900/45 dark:text-brand-300">{field.hint}</p>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      <input
                        type="color"
                        aria-label={field.label}
                        value={value}
                        onChange={(event) => setColor(field.key, event.target.value)}
                        className="h-8 w-9 cursor-pointer rounded-lg border border-brand-900/12 bg-transparent dark:border-brand-300/15"
                      />
                      <input
                        dir="ltr"
                        aria-label={`کد HEX ${field.label}`}
                        value={colorDraft?.key === field.key ? colorDraft.text : value}
                        onChange={(event) => {
                          const text = event.target.value;
                          setColorDraft({ key: field.key, text });
                          if (normalizeHex(text)) setColor(field.key, text);
                        }}
                        onBlur={() => setColorDraft(null)}
                        className="tabular w-24 rounded-lg border border-brand-900/12 bg-[color:var(--gg-card)] px-2 py-1 text-[11px] text-brand-900 dark:border-brand-300/15 dark:bg-brand-950/60 dark:text-cream-50"
                      />
                      <span className="tabular w-32 truncate rounded-lg bg-brand-900/5 px-2 py-1 text-[10px] text-brand-900/60 dark:bg-brand-300/10 dark:text-brand-300" dir="ltr">{rgb}</span>
                    </div>
                  </div>
                );
              })}

              <div className="grid grid-cols-2 gap-3">
                <Field label={`گردی گوشه‌ها: ${builderLook.radius}px`}>
                  <input type="range" min={0} max={24} step={1} value={builderLook.radius} onChange={(event) => applyLook({ ...builderLook, radius: Number(event.target.value) })} className="w-full accent-brand-700" />
                </Field>
                <Field label={`شدت سایه‌ها: ${builderLook.shadow}٪`}>
                  <input type="range" min={0} max={100} step={5} value={builderLook.shadow} onChange={(event) => applyLook({ ...builderLook, shadow: Number(event.target.value) })} className="w-full accent-brand-700" />
                </Field>
                <Field label="فونت سامانه">
                  <select value={builderLook.font} onChange={(event) => applyLook({ ...builderLook, font: event.target.value })} className={inputClass}>
                    {FONT_OPTIONS.map((font) => <option key={font} value={font}>{font === 'System' ? 'فونت سیستم' : font}</option>)}
                  </select>
                </Field>
                <Field label="اندازه نوشته‌ها">
                  <select value={String(builderLook.fontScale)} onChange={(event) => applyLook({ ...builderLook, fontScale: Number(event.target.value) })} className={inputClass}>
                    {SCALE_OPTIONS.map((scale) => (
                      <option key={scale} value={scale}>{scale === '1' ? 'استاندارد' : `${Number(scale) > 1 ? 'بزرگ‌تر' : 'کوچک‌تر'} (${scale}×)`}</option>
                    ))}
                  </select>
                </Field>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button onClick={() => void saveCustom(true)} disabled={saving} className={`${primaryButtonClass} disabled:opacity-60`}><Save size={15} /> ذخیره و اعمال</button>
                <button onClick={() => void saveCustom(false)} disabled={saving} className={secondaryButtonClass}><Plus size={15} /> ذخیره بدون اعمال</button>
                <button onClick={() => { setBuilderOpen(false); theme.cancelPreview(); }} className={secondaryButtonClass}>بستن</button>
              </div>
              <p className="text-[10px] leading-6 text-brand-900/45 dark:text-brand-300">
                نسخهٔ تاریک تم اختصاصی به‌صورت خودکار از همان رنگ‌ها با کنتراست کنترل‌شده ساخته می‌شود.
              </p>
            </div>

            <div className="space-y-3">
              <div className="rounded-xl border border-brand-900/8 p-3 dark:border-brand-300/12">
                <p className="mb-2 text-xs font-bold text-brand-900 dark:text-cream-50">پیش‌نمایش زنده</p>
                <MiniPreview colors={builderColors} mode={resolvedMode} size="lg" />
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {contrastRows.slice(0, 4).map((row) => <ContrastRow key={row.label} label={row.label} value={row.value} />)}
                </div>
                <p className="mt-2 text-[10px] text-brand-900/45 dark:text-brand-300">تغییر گردی/سایه/فونت بلافاصله روی کل سامانه اعمال پیش‌نمایش می‌شود.</p>
              </div>
              <div className="rounded-xl bg-brand-900/4 p-3 dark:bg-brand-300/8">
                <div className="flex items-center gap-2">
                  <span className="gg-logo grid h-9 w-9 place-items-center rounded-lg text-xs font-bold">GG</span>
                  <div>
                    <p className="text-xs font-bold text-brand-900 dark:text-cream-50">هویت هلدینگ ثابت می‌ماند</p>
                    <p className="text-[10px] text-brand-900/55 dark:text-brand-300">نشان و نام GOLDEN GROUP در همه تم‌ها و همه شرکت‌ها تغییر نمی‌کند.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </Card>

      <Card title="بررسی خوانایی تم فعال" subtitle={`کنتراست متن و اجزای تم «${activeTheme.name}»`}>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {contrastRows.map((row) => <ContrastRow key={row.label} label={row.label} value={row.value} />)}
        </div>
        <p className="mt-2 flex items-center gap-1 text-[10px] text-brand-900/45 dark:text-brand-300">
          <TriangleAlert size={12} /> حد استاندارد WCAG برای متن ۴٫۵ و برای اجزای گرافیکی ۳ است؛ رنگ‌های نامناسب به‌صورت خودکار اصلاح می‌شوند.
        </p>
      </Card>

      {canManage && (
        <Card
          title="سیاست ظاهر سازمان"
          subtitle="تم پیش‌فرض، تم‌های مجاز هر نقش و تم اختصاصی هر شرکت"
          action={<button onClick={() => void theme.refreshPolicy().then(() => notify('سیاست سازمان دوباره خوانده شد.'))} className={secondaryButtonClass}><RefreshCw size={14} /> بازخوانی</button>}
        >
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-3">
              <Field label="تم پیش‌فرض سازمان">
                <select value={policyDraft.defaultTheme} onChange={(event) => setPolicyDraft({ ...policyDraft, defaultTheme: event.target.value })} className={inputClass}>
                  {themes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </Field>
              <label className="flex items-start gap-2 rounded-xl border border-brand-900/10 p-3 text-xs dark:border-brand-300/15">
                <input type="checkbox" checked={policyDraft.force} onChange={(event) => setPolicyDraft({ ...policyDraft, force: event.target.checked })} className="mt-0.5 h-4 w-4 accent-brand-700" />
                <span>
                  <span className="block font-semibold text-brand-900 dark:text-cream-50">الزام به تم سازمانی</span>
                  <span className="text-brand-900/55 dark:text-brand-300">تم شخصی کاربران ذخیره می‌شود اما اعمال نمی‌شود.</span>
                </span>
              </label>
              <div>
                <p className="mb-1 text-[11px] font-semibold text-brand-900 dark:text-cream-50">تم‌های مجاز نقش‌ها (خالی = همهٔ تم‌ها)</p>
                <div className="flex flex-wrap gap-1.5">
                  {(policyDraft.allowedThemes ?? []).length === 0 && (
                    <span className="text-[10px] text-brand-900/45 dark:text-brand-300">همهٔ تم‌ها برای همهٔ نقش‌ها مجاز است.</span>
                  )}
                  {themes.map((item) => {
                    const on = (policyDraft.allowedThemes ?? []).includes(item.id);
                    return (
                      <button key={item.id} onClick={() => toggleAllowed(item.id)} aria-pressed={on} className={`rounded-lg border px-2 py-1 text-[10px] font-semibold ${on ? 'border-emerald-600/40 bg-emerald-600/10 text-emerald-700 dark:text-emerald-300' : 'border-brand-900/10 text-brand-900/60 dark:border-brand-300/15 dark:text-brand-300'}`}>
                        {item.name}
                      </button>
                    );
                  })}
                </div>
                {(policyDraft.allowedThemes ?? []).length > 0 && (
                  <button onClick={() => setPolicyDraft({ ...policyDraft, allowedThemes: null })} className="mt-2 text-[10px] font-semibold text-red-600 hover:underline">حذف محدودیت</button>
                )}
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <p className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-brand-900 dark:text-cream-50"><Building2 size={13} /> تم هر شرکت زیرمجموعه</p>
                <div className="space-y-2">
                  {factories.map((factory) => (
                    <div key={factory.id} className="flex items-center justify-between gap-2 rounded-lg bg-brand-900/4 px-2.5 py-1.5 dark:bg-brand-300/8">
                      <span className="text-[11px] text-brand-900/75 dark:text-brand-300">{factory.name}</span>
                      <select
                        aria-label={`تم ${factory.name}`}
                        value={policyDraft.companyThemes[factory.id] ?? ''}
                        onChange={(event) => {
                          const next = { ...policyDraft.companyThemes };
                          if (event.target.value) next[factory.id] = event.target.value;
                          else delete next[factory.id];
                          setPolicyDraft({ ...policyDraft, companyThemes: next });
                        }}
                        className="w-40 rounded-lg border border-brand-900/12 bg-[color:var(--gg-card)] px-2 py-1 text-[10px] dark:border-brand-300/15 dark:bg-brand-950/60 dark:text-cream-50"
                      >
                        <option value="">بدون تم اختصاصی</option>
                        {themes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                      </select>
                    </div>
                  ))}
                </div>
                <p className="mt-1 text-[10px] text-brand-900/45 dark:text-brand-300">با انتخاب مجموعه در نوار کناری، تم همان شرکت اعمال می‌شود؛ نشان هلدینگ تغییر نمی‌کند.</p>
              </div>

              <div>
                <p className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-brand-900 dark:text-cream-50"><Users size={13} /> محدودیت نقش‌ها</p>
                {['کارشناس', 'مدیر واحد', 'مدیر مالی', 'مدیر منابع انسانی'].map((role) => (
                  <div key={role} className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-brand-900/70 dark:text-brand-300">{role}</span>
                    <select
                      aria-label={`تم‌های مجاز ${role}`}
                      value={policyDraft.roleThemes[role]?.[0] ?? ''}
                      onChange={(event) => {
                        const roles = { ...policyDraft.roleThemes };
                        if (event.target.value) roles[role] = [event.target.value];
                        else delete roles[role];
                        setPolicyDraft({ ...policyDraft, roleThemes: roles });
                      }}
                      className="w-40 rounded-lg border border-brand-900/12 bg-[color:var(--gg-card)] px-2 py-1 text-[10px] dark:border-brand-300/15 dark:bg-brand-950/60 dark:text-cream-50"
                    >
                      <option value="">همان سیاست عمومی</option>
                      {themes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                    </select>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button onClick={() => void savePolicy()} disabled={saving} className={`${primaryButtonClass} disabled:opacity-60`}><Save size={15} /> ذخیره سیاست</button>
                <button onClick={() => setPolicyDraft({ ...DEFAULT_POLICY })} className={secondaryButtonClass}><RotateCcw size={14} /> پیش‌فرض</button>
                <button onClick={() => navigate('/users')} className="text-[11px] font-semibold text-brand-700 hover:underline dark:text-brand-300">مدیریت نقش‌ها</button>
              </div>
            </div>
          </div>
        </Card>
      )}

      <Card title="تم شرکتی و هویت مرکزی" subtitle="هر مجموعه می‌تواند تم خودش را داشته باشد؛ هویت هلدینگ ثابت است">
        <div className="flex flex-wrap items-center gap-3">
          <span className="gg-logo grid h-12 w-12 place-items-center rounded-xl text-sm font-extrabold">GG</span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-brand-900 dark:text-cream-50">GOLDEN GROUP — هویت ثابت هلدینگ</p>
            <p className="text-[11px] text-brand-900/55 dark:text-brand-300">نشان، نام و رنگ طلایی هلدینگ در تمام تم‌ها ثابت می‌ماند؛ فقط رنگ‌های رابط کاربری تغییر می‌کند.</p>
          </div>
          <button onClick={() => navigate('/settings')} className={secondaryButtonClass}>تنظیمات کارخانه‌ها</button>
        </div>
      </Card>
    </div>
  );
}
