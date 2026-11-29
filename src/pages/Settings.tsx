import { useState } from 'react';
import { Card } from '../components/ui/Card';
import { Modal, Field, inputClass, primaryButtonClass, secondaryButtonClass } from '../components/ui/Modal';
import { usePersistedState, faNum } from '../lib/ui';
import { useApp } from '../context/AppContext';
import { Settings as SettingsIcon, Building2, Palette, Bell, Database, Shield, Globe, Clock, Pencil } from 'lucide-react';

type FieldDef = { key: string; label: string; type: 'text' | 'number' | 'time' | 'select' | 'toggle'; options?: string[] };

interface Group {
  icon: typeof Building2;
  title: string;
  desc: string;
  fields: FieldDef[];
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
  passwordMin: 8,
  backupTime: '02:00',
  backupKeep: 30,
  backupPath: 'هر دو',
  smtpHost: 'mail.goldengroup.ir',
  smsProvider: 'کاوه‌نگار',
  aiEnabled: false,
  numberFormat: '۱۴۰۳/۰۰X',
  separateNumbering: false,
};

export function Settings() {
  const { darkMode, toggleDarkMode } = useApp();
  const [settings, setSettings] = usePersistedState<Record<string, string | number | boolean>>('gg_settings_v1', defaultSettings);
  const [openGroup, setOpenGroup] = useState<Group | null>(null);
  const [draft, setDraft] = useState<Record<string, string | number | boolean>>({});
  const [factoryOpen, setFactoryOpen] = useState<string | null>(null);
  const [factoryDraft, setFactoryDraft] = useState({ name: '', employees: 0, color: '#10b981' });
  const [factoryList, setFactoryList] = usePersistedState('gg_factories_v1', [
    { id: 'golden', name: 'کارخانه خوراک دام طلایی', color: '#d97706', employees: 248 },
    { id: 'bamze', name: 'کارخانه خوراک دام بامزه', color: '#10b981', employees: 186 },
    { id: 'dairy', name: 'کارخانه فرآورده‌های لبنی بامزه', color: '#3b82f6', employees: 312 },
  ]);
  const [toast, setToast] = useState('');

  const notify = (m: string) => {
    setToast(m);
    window.setTimeout(() => setToast(''), 3200);
  };

  const openSettings = (g: Group) => {
    const d: Record<string, string | number | boolean> = {};
    g.fields.forEach((f) => {
      d[f.key] = settings[f.key] ?? (f.type === 'toggle' ? false : '');
    });
    setDraft(d);
    setOpenGroup(g);
  };

  const save = () => {
    if (openGroup?.title === 'رنگ سازمانی و تم') {
      const wantDark = draft.theme === 'تیره';
      if (wantDark !== darkMode) toggleDarkMode();
    }
    setSettings((prev) => ({ ...prev, ...draft }));
    notify(`تنظیمات «${openGroup?.title}» ذخیره شد.`);
    setOpenGroup(null);
  };

  const openFactory = (f: { id: string; name: string; employees: number; color: string }) => {
    setFactoryOpen(f.id);
    setFactoryDraft({ name: f.name, employees: f.employees, color: f.color });
  };

  const saveFactory = () => {
    setFactoryList((prev) => prev.map((f) => (f.id === factoryOpen ? { ...f, name: factoryDraft.name, employees: Number(factoryDraft.employees) || 0, color: factoryDraft.color } : f)));
    notify('مشخصات کارخانه ذخیره شد.');
    setFactoryOpen(null);
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <div>
        <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">تنظیمات عمومی سامانه</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">مدیریت تنظیمات، کارخانه‌ها و پیکربندی سامانه</p>
      </div>

      {toast && <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/20 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">{toast}</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {groups.map((g, i) => (
          <button key={i} onClick={() => openSettings(g)} className="text-right">
            <Card className="hover:ring-2 hover:ring-emerald-500/30 transition-all h-full">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 flex-shrink-0">
                  <g.icon size={22} />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">{g.title}</h3>
                  <p className="text-xs text-slate-500 mt-1">{g.desc}</p>
                  <p className="text-xs text-emerald-600 mt-2">برای ویرایش کلیک کنید</p>
                </div>
              </div>
            </Card>
          </button>
        ))}
      </div>

      <Card title="مشخصات کارخانه‌ها" subtitle="نام، تعداد کارکنان و نشان کارخانه">
        <div className="space-y-4">
          {factoryList.map((f) => (
            <div key={f.id} className="flex items-center justify-between p-4 rounded-xl bg-slate-50 dark:bg-slate-700/30">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold" style={{ backgroundColor: f.color }}>
                  {f.name.charAt(0)}
                </div>
                <div>
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{f.name}</p>
                  <p className="text-xs text-slate-500">{faNum(f.employees)} کارمند</p>
                </div>
              </div>
              <button onClick={() => openFactory(f)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700">
                <Pencil size={14} /> ویرایش
              </button>
            </div>
          ))}
        </div>
      </Card>

      <Modal open={openGroup !== null} title={openGroup?.title ?? ''} subtitle={openGroup?.desc} onClose={() => setOpenGroup(null)}>
        <div className="space-y-4">
          {openGroup?.fields.map((f) => (
            <Field key={f.key} label={f.label}>
              {f.type === 'toggle' ? (
                <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={Boolean(draft[f.key])}
                    onChange={(e) => setDraft({ ...draft, [f.key]: e.target.checked })}
                    className="accent-emerald-600 w-4 h-4"
                  />
                  {Boolean(draft[f.key]) ? 'فعال' : 'غیرفعال'}
                </label>
              ) : f.type === 'select' ? (
                <select value={String(draft[f.key] ?? '')} onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })} className={inputClass}>
                  {f.options?.map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              ) : (
                <input
                  type={f.type}
                  value={String(draft[f.key] ?? '')}
                  onChange={(e) => setDraft({ ...draft, [f.key]: f.type === 'number' ? Number(e.target.value) : e.target.value })}
                  className={inputClass}
                />
              )}
            </Field>
          ))}
          <div className="flex items-center gap-3">
            <button onClick={save} className={`${primaryButtonClass} flex-1`}>ذخیره تنظیمات</button>
            <button onClick={() => setOpenGroup(null)} className={secondaryButtonClass}>انصراف</button>
          </div>
        </div>
      </Modal>

      <Modal open={factoryOpen !== null} title="ویرایش کارخانه" subtitle="مشخصات کارخانه را به‌روزرسانی کنید" onClose={() => setFactoryOpen(null)}>
        <div className="space-y-4">
          <Field label="نام کارخانه">
            <input value={factoryDraft.name} onChange={(e) => setFactoryDraft({ ...factoryDraft, name: e.target.value })} className={inputClass} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="تعداد کارکنان">
              <input type="number" value={factoryDraft.employees} onChange={(e) => setFactoryDraft({ ...factoryDraft, employees: Number(e.target.value) })} className={inputClass} />
            </Field>
            <Field label="رنگ سازمانی">
              <input type="color" value={factoryDraft.color} onChange={(e) => setFactoryDraft({ ...factoryDraft, color: e.target.value })} className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900" />
            </Field>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={saveFactory} className={`${primaryButtonClass} flex-1`}>ذخیره</button>
            <button onClick={() => setFactoryOpen(null)} className={secondaryButtonClass}>انصراف</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
