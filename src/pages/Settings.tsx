import { useEffect, useMemo, useState } from 'react';
import { Card, EmptyState } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Drawer, Field, inputClass, primaryButtonClass, secondaryButtonClass } from '../components/ui/Modal';
import { usePersistedState, faNum } from '../lib/ui';
import { useTheme } from '../context/ThemeContext';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { PRESET_THEMES } from '../lib/theme';
import {
  Settings as SettingsIcon, Building2, Palette, Bell, Database, Shield, Globe, Clock, Pencil, Search, Settings2,
} from 'lucide-react';

type FieldDef = { key: string; label: string; type: 'text' | 'number' | 'time' | 'select' | 'toggle'; options?: string[] };

interface Group {
  icon: typeof Building2;
  title: string;
  desc: string;
  fields: FieldDef[];
}

interface FactoryRow {
  id: string;
  name: string;
  color: string;
  employees: number;
}

const groups: Group[] = [
  {
    icon: Palette,
    title: 'رنگ سازمانی و تم',
    desc: 'رنگ‌ها، فونت و حالت نمایش',
    fields: [
      { key: 'theme', label: 'حالت نمایش', type: 'select', options: ['روشن', 'تیره', 'سیستم'] },
      { key: 'brandColor', label: 'رنگ سازمانی', type: 'select', options: ['سبز زمردی', 'طلایی', 'آبی', 'بنفش'] },
      { key: 'font', label: 'فونت سامانه', type: 'select', options: ['Vazirmatn', 'IRANSans', 'Tahoma'] },
    ],
  },
  {
    icon: Clock,
    title: 'سال مالی و تقویم',
    desc: 'سال مالی، تقویم شمسی، ساعت کاری',
    fields: [
      { key: 'fiscalYear', label: 'سال مالی', type: 'text' },
      { key: 'workStart', label: 'ساعت شروع کار', type: 'time' },
      { key: 'workEnd', label: 'ساعت پایان کار', type: 'time' },
    ],
  },
  {
    icon: Bell,
    title: 'تنظیمات اعلان',
    desc: 'ایمیل، پیامک، اعلان درون‌سامانه',
    fields: [
      { key: 'notifyEmail', label: 'اعلان ایمیلی', type: 'toggle' },
      { key: 'notifySms', label: 'اعلان پیامکی', type: 'toggle' },
      { key: 'notifyInApp', label: 'اعلان درون‌سامانه', type: 'toggle' },
    ],
  },
  {
    icon: Shield,
    title: 'تنظیمات امنیت',
    desc: 'رمز عبور، MFA، نشست‌ها',
    fields: [
      { key: 'mfa', label: 'احراز هویت دومرحله‌ای (MFA)', type: 'toggle' },
      { key: 'sessionTimeout', label: 'انقضای نشست (دقیقه)', type: 'number' },
      { key: 'passwordMin', label: 'حداقل طول رمز عبور', type: 'number' },
    ],
  },
  {
    icon: Database,
    title: 'پشتیبان‌گیری',
    desc: 'ساعت بکاپ، تعداد نسخه‌ها، محل ذخیره',
    fields: [
      { key: 'backupTime', label: 'ساعت بکاپ روزانه', type: 'time' },
      { key: 'backupKeep', label: 'تعداد نسخه نگهداری', type: 'number' },
      { key: 'backupPath', label: 'محل ذخیره', type: 'select', options: ['سرور داخلی', 'فضای ابری', 'هر دو'] },
    ],
  },
  {
    icon: Globe,
    title: 'اتصالات خارجی',
    desc: 'ایمیل، پیامک، هوش مصنوعی، API',
    fields: [
      { key: 'smtpHost', label: 'سرور SMTP', type: 'text' },
      { key: 'smsProvider', label: 'سرویس پیامک', type: 'select', options: ['کاوه‌نگار', 'ملی‌پیامک', 'بدون سرویس'] },
      { key: 'aiEnabled', label: 'اتصال به هوش مصنوعی', type: 'toggle' },
    ],
  },
  {
    icon: SettingsIcon,
    title: 'شماره‌گذاری نامه',
    desc: 'قالب شماره، شماره‌گذاری مستقل',
    fields: [
      { key: 'numberFormat', label: 'قالب شماره', type: 'select', options: ['۱۴۰۳/۰۰X', 'GG-۱۴۰۳-۰۰X', 'IN-۰۰X'] },
      { key: 'separateNumbering', label: 'شماره‌گذاری مستقل هر کارخانه', type: 'toggle' },
    ],
  },
];

const defaultSettings: Record<string, string | number | boolean> = {
  theme: 'روشن',
  brandColor: 'سبز زمردی',
  font: 'Vazirmatn',
  fiscalYear: '۱۴۰۳',
  workStart: '08:00',
  workEnd: '17:00',
  notifyEmail: true,
  notifySms: false,
  notifyInApp: true,
  mfa: false,
  sessionTimeout: 30,
  passwordMin: 10,
  backupTime: '02:00',
  backupKeep: 30,
  backupPath: 'هر دو',
  smtpHost: 'mail.goldengroup.ir',
  smsProvider: 'کاوه‌نگار',
  aiEnabled: true,
  numberFormat: '۱۴۰۳/۰۰X',
  separateNumbering: false,
};

const THEME_ALIASES: Record<string, string> = {
  'سبز زمردی': 'emerald',
  'طلایی': 'navy-gold',
  'آبی': 'azure-white',
  'بنفش': 'modern-purple',
};

export function Settings() {
  const { setMode, setThemeId, setAppearance, activeTheme } = useTheme();
  const navigate = useNavigate();
  const [settings, setSettings] = usePersistedState<Record<string, string | number | boolean>>('gg_settings_v1', defaultSettings);
  const [openGroup, setOpenGroup] = useState<Group | null>(null);
  const [draft, setDraft] = useState<Record<string, string | number | boolean>>({});
  const [factoryOpen, setFactoryOpen] = useState<string | null>(null);
  const [factoryDraft, setFactoryDraft] = useState({ name: '', employees: 0, color: '#355840' });
  const [factoryList, setFactoryList] = usePersistedState<FactoryRow[]>('gg_factories_v1', [
    { id: 'golden', name: 'کارخانه خوراک دام طلایی', color: '#D49B41', employees: 248 },
    { id: 'bamze', name: 'کارخانه خوراک دام بامزه', color: '#355840', employees: 186 },
    { id: 'dairy', name: 'کارخانه فرآورده‌های لبنی بامزه', color: '#233727', employees: 312 },
  ]);
  const [toast, setToast] = useState<{ text: string; tone: 'ok' | 'error' } | null>(null);
  const [query, setQuery] = useState('');

  // MFA management state
  const [mfaEnabled, setMfaEnabled] = useState<boolean | null>(null);
  const [mfaSecret, setMfaSecret] = useState('');
  const [mfaUri, setMfaUri] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [mfaBackupCodes, setMfaBackupCodes] = useState<string[]>([]);
  const [mfaBusy, setMfaBusy] = useState(false);
  const [mfaDisableCode, setMfaDisableCode] = useState('');

  const loadMfaStatus = async () => {
    try {
      const res = await api.mfaStatus();
      setMfaEnabled(res.enabled);
    } catch {
      setMfaEnabled(false);
    }
  };

  // load on mount
  useEffect(() => {
    if (mfaEnabled === null) {
      void loadMfaStatus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const notify = (text: string, tone: 'ok' | 'error' = 'ok') => {
    setToast({ text, tone });
    window.setTimeout(() => setToast(null), 3500);
  };

  const valueLabel = (field: FieldDef) => {
    const value = settings[field.key];
    if (field.type === 'toggle') return value ? 'فعال' : 'غیرفعال';
    if (value === undefined || value === null || value === '') return '—';
    return faNum(String(value));
  };

  const filteredGroups = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return groups;
    return groups.filter((group) => [group.title, group.desc, ...group.fields.map((field) => field.label)]
      .some((value) => value.toLowerCase().includes(term)));
  }, [query]);

  const filteredFactories = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return factoryList;
    return factoryList.filter((factory) => factory.name.toLowerCase().includes(term));
  }, [factoryList, query]);

  const openSettings = (group: Group) => {
    const next: Record<string, string | number | boolean> = {};
    group.fields.forEach((field) => {
      next[field.key] = settings[field.key] ?? (field.type === 'toggle' ? false : '');
    });
    setDraft(next);
    setOpenGroup(group);
  };

  const save = () => {
    if (openGroup?.title === 'رنگ سازمانی و تم') {
      if (draft.theme === 'تیره') void setMode('dark');
      else if (draft.theme === 'روشن') void setMode('light');
      else if (draft.theme === 'سیستم') void setMode('auto');
      const themeId = THEME_ALIASES[String(draft.brandColor ?? '')];
      if (themeId) void setThemeId(themeId);
      if (typeof draft.font === 'string') void setAppearance({ font: draft.font });
    }
    if (openGroup && typeof draft.passwordMin === 'number' && draft.passwordMin < 10) {
      notify('حداقل طول رمز عبور نمی‌تواند کمتر از ۱۰ کاراکتر باشد.', 'error');
      return;
    }
    setSettings((prev) => ({ ...prev, ...draft }));
    notify(`تنظیمات «${openGroup?.title}» ذخیره شد.`);
    setOpenGroup(null);
  };

  const openFactory = (factory: FactoryRow) => {
    setFactoryOpen(factory.id);
    setFactoryDraft({ name: factory.name, employees: factory.employees, color: factory.color });
  };

  const saveFactory = () => {
    if (!factoryDraft.name.trim()) {
      notify('نام کارخانه الزامی است.', 'error');
      return;
    }
    setFactoryList((prev) => prev.map((factory) => (factory.id === factoryOpen
      ? { ...factory, name: factoryDraft.name.trim(), employees: Number(factoryDraft.employees) || 0, color: factoryDraft.color }
      : factory)));
    notify('مشخصات کارخانه ذخیره شد.');
    setFactoryOpen(null);
  };

  const activeFactory = factoryList.find((factory) => factory.id === factoryOpen);

  return (
    <div className="animate-fadeIn space-y-5">
      <div>
        <h1 className="text-xl font-extrabold text-brand-900 sm:text-2xl dark:text-cream-50">تنظیمات عمومی سامانه</h1>
        <p className="mt-1 text-xs text-brand-900/55 sm:text-sm dark:text-brand-300">مدیریت تنظیمات، کارخانه‌ها و پیکربندی سامانه — {faNum(filteredGroups.length)} گروه در نمای فعلی</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button onClick={() => navigate('/appearance')} className={primaryButtonClass}>پنل شخصی‌سازی ظاهر</button>
          <span className="text-[11px] text-brand-900/50 dark:text-brand-300">تم فعال: {activeTheme.name} · {PRESET_THEMES.length} تم آماده</span>
        </div>
      </div>

      {toast && (
        <div
          role={toast.tone === 'ok' ? 'status' : 'alert'}
          className={`rounded-xl border px-4 py-2.5 text-sm ${toast.tone === 'ok' ? 'border-brand-600/25 bg-brand-600/8 text-brand-800 dark:text-brand-300' : 'border-red-500/25 bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300'}`}
        >
          {toast.text}
        </div>
      )}

      <div className="relative">
        <Search size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-brand-900/35" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="جست‌وجوی زنده در گروه‌ها، فیلدها و کارخانه‌ها..."
          aria-label="جست‌وجوی تنظیمات"
          className={`${inputClass} pr-9`}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {filteredGroups.map((group) => (
          <button key={group.title} onClick={() => openSettings(group)} className="text-right">
            <Card className="h-full transition-all hover:border-gold-500/40 hover:shadow-md">
              <div className="flex items-start gap-3">
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand-700 to-brand-600 text-gold-300">
                  <group.icon size={20} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-brand-900 dark:text-cream-50">{group.title}</h3>
                  <p className="mt-0.5 text-[11px] text-brand-900/55 dark:text-brand-300">{group.desc}</p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {group.fields.slice(0, 2).map((field) => (
                      <span key={field.key} className="rounded-lg bg-brand-900/5 px-1.5 py-0.5 text-[10px] text-brand-900/60 dark:bg-brand-300/10 dark:text-brand-300">
                        {field.label}: {valueLabel(field)}
                      </span>
                    ))}
                    {group.fields.length > 2 && (
                      <span className="rounded-lg bg-brand-900/5 px-1.5 py-0.5 text-[10px] text-brand-900/45 dark:bg-brand-300/10 dark:text-brand-300">+{faNum(group.fields.length - 2)}</span>
                    )}
                  </div>
                  <p className="mt-2 flex items-center gap-1 text-[11px] font-semibold text-gold-700 dark:text-gold-300"><Settings2 size={12} /> ویرایش</p>
                </div>
              </div>
            </Card>
          </button>
        ))}
        {filteredGroups.length === 0 && (
          <div className="col-span-full">
            <Card>
              <EmptyState
                icon={<Search size={22} />}
                title="تنظیمی یافت نشد"
                description="عبارت جست‌وجو را تغییر دهید یا آن را پاک کنید."
                action={<button onClick={() => setQuery('')} className={secondaryButtonClass}>پاک‌کردن جست‌وجو</button>}
              />
            </Card>
          </div>
        )}
      </div>

      <Card title="احراز هویت دومرحله‌ای (MFA)" subtitle="امنیت ورود با کد TOTP و کدهای پشتیبان">
        <div className="space-y-3">
          {mfaEnabled === null && (
            <p className="text-xs text-brand-900/55 dark:text-brand-300">در حال بررسی وضعیت...</p>
          )}
          {mfaEnabled === true && (
            <div className="space-y-3">
              <p className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold">MFA فعال است</p>
              {mfaBackupCodes.length > 0 && (
                <div className="rounded-xl bg-brand-900/4 p-3 dark:bg-brand-300/8">
                  <p className="text-[11px] font-semibold mb-2">کدهای پشتیبان (فقط یک‌بار نمایش داده می‌شوند):</p>
                  <div className="grid grid-cols-2 gap-1 text-xs font-mono">
                    {mfaBackupCodes.map((c) => <span key={c} className="rounded bg-[color:var(--gg-card)] px-2 py-1">{c}</span>)}
                  </div>
                </div>
              )}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={mfaDisableCode}
                  onChange={(e) => setMfaDisableCode(e.target.value)}
                  placeholder="کد TOTP یا پشتیبان"
                  className={inputClass}
                />
                <button
                  onClick={async () => {
                    if (!mfaDisableCode.trim()) { notify('کد را وارد کنید', 'error'); return; }
                    setMfaBusy(true);
                    try {
                      await api.mfaDisable(mfaDisableCode.trim());
                      setMfaEnabled(false);
                      setMfaDisableCode('');
                      notify('MFA غیرفعال شد');
                    } catch (e) {
                      notify(e instanceof Error ? e.message : 'خطا', 'error');
                    } finally { setMfaBusy(false); }
                  }}
                  disabled={mfaBusy}
                  className={secondaryButtonClass}
                >غیرفعال‌سازی</button>
              </div>
            </div>
          )}
          {mfaEnabled === false && (
            <div className="space-y-3">
              <p className="text-xs text-brand-900/55 dark:text-brand-300">MFA فعال نیست</p>
              {!mfaSecret && (
                <button
                  onClick={async () => {
                    setMfaBusy(true);
                    try {
                      const res = await api.mfaSetup();
                      setMfaSecret(res.secret);
                      setMfaUri(res.uri);
                    } catch (e) {
                      notify(e instanceof Error ? e.message : 'خطا', 'error');
                    } finally { setMfaBusy(false); }
                  }}
                  disabled={mfaBusy}
                  className={primaryButtonClass}
                >شروع فعال‌سازی MFA</button>
              )}
              {mfaSecret && (
                <div className="space-y-3">
                  <div className="rounded-xl bg-brand-900/4 p-3 dark:bg-brand-300/8">
                    <p className="text-[11px] font-semibold mb-1">Secret (برای اپ احراز):</p>
                    <code className="text-xs break-all">{mfaSecret}</code>
                    <p className="text-[11px] text-brand-900/55 dark:text-brand-300 mt-2 break-all">URI: {mfaUri}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={mfaCode}
                      onChange={(e) => setMfaCode(e.target.value)}
                      placeholder="کد ۶ رقمی"
                      className={inputClass}
                    />
                    <button
                      onClick={async () => {
                        if (!mfaCode.trim()) { notify('کد را وارد کنید', 'error'); return; }
                        setMfaBusy(true);
                        try {
                          const res = await api.mfaEnable(mfaCode.trim());
                          setMfaEnabled(true);
                          setMfaBackupCodes(res.backupCodes || []);
                          setMfaSecret('');
                          setMfaCode('');
                          notify('MFA فعال شد');
                        } catch (e) {
                          notify(e instanceof Error ? e.message : 'خطا', 'error');
                        } finally { setMfaBusy(false); }
                      }}
                      disabled={mfaBusy}
                      className={primaryButtonClass}
                    >تأیید و فعال‌سازی</button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </Card>

      <Card title="مشخصات کارخانه‌ها" subtitle={`${faNum(filteredFactories.length)} از ${faNum(factoryList.length)} کارخانه — نام، تعداد کارکنان و نشان`}>
        <div className="space-y-2">
          {filteredFactories.map((factory) => (
            <div key={factory.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-brand-900/4 p-3 dark:bg-brand-300/8">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-xl font-bold text-white" style={{ backgroundColor: factory.color }}>
                  {factory.name.charAt(0)}
                </div>
                <div>
                  <p className="text-xs font-semibold text-brand-900 dark:text-cream-50">{factory.name}</p>
                  <p className="tabular text-[11px] text-brand-900/55 dark:text-brand-300">{faNum(factory.employees)} کارمند</p>
                </div>
              </div>
              <button onClick={() => openFactory(factory)} className={secondaryButtonClass}><Pencil size={14} /> ویرایش</button>
            </div>
          ))}
          {filteredFactories.length === 0 && (
            <EmptyState icon={<Building2 size={22} />} title="کارخانه‌ای یافت نشد" description="عبارت جست‌وجو را تغییر دهید." action={filteredGroups.length > 0 ? <button onClick={() => setQuery('')} className={secondaryButtonClass}>پاک‌کردن جست‌وجو</button> : undefined} />
          )}
        </div>
      </Card>

      <Drawer
        open={openGroup !== null}
        title={openGroup?.title ?? ''}
        subtitle={openGroup?.desc}
        onClose={() => setOpenGroup(null)}
        footer={(
          <div className="flex items-center gap-2">
            <button onClick={save} className={`${primaryButtonClass} flex-1`}>ذخیره تنظیمات</button>
            <button onClick={() => setOpenGroup(null)} className={secondaryButtonClass}>انصراف</button>
          </div>
        )}
      >
        {openGroup && (
          <div className="space-y-4">
            {openGroup.fields.map((field) => (
              <Field key={field.key} label={field.label}>
                {field.type === 'toggle' ? (
                  <label className="flex items-center gap-2 text-xs text-brand-900/70 dark:text-brand-300">
                    <input
                      type="checkbox"
                      checked={draft[field.key] === true}
                      onChange={(e) => setDraft({ ...draft, [field.key]: e.target.checked })}
                      className="h-4 w-4 accent-brand-700"
                    />
                    {draft[field.key] === true ? 'فعال' : 'غیرفعال'}
                  </label>
                ) : field.type === 'select' ? (
                  <select value={String(draft[field.key] ?? '')} onChange={(e) => setDraft({ ...draft, [field.key]: e.target.value })} className={inputClass}>
                    {field.options?.map((option) => <option key={option} value={option}>{option}</option>)}
                  </select>
                ) : (
                  <input
                    type={field.type}
                    value={String(draft[field.key] ?? '')}
                    onChange={(e) => setDraft({ ...draft, [field.key]: field.type === 'number' ? Number(e.target.value) : e.target.value })}
                    className={inputClass}
                  />
                )}
              </Field>
            ))}
            {openGroup.title === 'تنظیمات امنیت' && (
              <p className="rounded-xl border border-gold-600/25 bg-gold-300/20 px-3 py-2 text-[11px] leading-6 text-brand-900 dark:border-gold-500/25 dark:bg-gold-500/10 dark:text-gold-300">
                سیاست امنیتی سرور حداقل ۱۰ کاراکتر برای رمز عبور را الزام می‌کند؛ مقدار کمتر ذخیره نمی‌شود.
              </p>
            )}
            {openGroup.title === 'اتصالات خارجی' && (
              <p className="rounded-xl border border-brand-700/20 bg-brand-900/4 px-3 py-2 text-[11px] leading-6 text-brand-900/70 dark:border-brand-300/15 dark:bg-brand-300/8 dark:text-brand-300">
                اتصال واقعی دستیار هوشمند با کلید سرور <code dir="ltr">AI_API_KEY</code> تعیین می‌شود و کلید هرگز در مرورگر ذخیره نمی‌شود.
                وضعیت اتصال و انتخاب مدل را در صفحه «دستیار هوش مصنوعی» ببینید.
              </p>
            )}
          </div>
        )}
      </Drawer>

      <Drawer
        open={factoryOpen !== null}
        title="ویرایش کارخانه"
        subtitle={activeFactory?.name}
        onClose={() => setFactoryOpen(null)}
        footer={(
          <div className="flex items-center gap-2">
            <button onClick={saveFactory} className={`${primaryButtonClass} flex-1`}>ذخیره</button>
            <button onClick={() => setFactoryOpen(null)} className={secondaryButtonClass}>انصراف</button>
          </div>
        )}
      >
        <div className="space-y-4">
          <Field label="نام کارخانه" required>
            <input value={factoryDraft.name} onChange={(e) => setFactoryDraft({ ...factoryDraft, name: e.target.value })} className={inputClass} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="تعداد کارکنان">
              <input type="number" min={0} value={factoryDraft.employees} onChange={(e) => setFactoryDraft({ ...factoryDraft, employees: Number(e.target.value) })} className={inputClass} />
            </Field>
            <Field label="رنگ سازمانی">
              <input type="color" value={factoryDraft.color} onChange={(e) => setFactoryDraft({ ...factoryDraft, color: e.target.value })} className="h-11 w-full rounded-xl border border-brand-900/12 bg-[color:var(--gg-card)] dark:border-brand-300/15 dark:bg-brand-950/60" />
            </Field>
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-brand-900/4 p-3 dark:bg-brand-300/8">
            <span className="grid h-10 w-10 place-items-center rounded-xl font-bold text-white" style={{ backgroundColor: factoryDraft.color }}>{factoryDraft.name.charAt(0) || '؟'}</span>
            <div>
              <p className="text-xs font-semibold text-brand-900 dark:text-cream-50">{factoryDraft.name || 'نام کارخانه'}</p>
              <p className="tabular text-[11px] text-brand-900/55 dark:text-brand-300">{faNum(Number(factoryDraft.employees) || 0)} کارمند</p>
            </div>
            <Badge variant="gold" className="mr-auto">پیش‌نمایش</Badge>
          </div>
        </div>
      </Drawer>
    </div>
  );
}
