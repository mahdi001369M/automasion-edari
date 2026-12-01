import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Card } from '../components/ui/Card';
import { Modal, Field, inputClass, primaryButtonClass, secondaryButtonClass } from '../components/ui/Modal';
import { faNum } from '../lib/ui';
import { api, type ServerNotification } from '../lib/api';
import { useApp } from '../context/AppContext';
import { Bell, Check, Plus, Trash2, RefreshCw, Mail, MessageSquare, Search } from 'lucide-react';
import { EmptyState } from '../components/ui/Card';

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) outputArray[i] = rawData.charCodeAt(i);
  return outputArray;
}

const typeStyles: Record<string, string> = {
  success: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30',
  warning: 'bg-amber-100 text-amber-600 dark:bg-amber-900/30',
  error: 'bg-red-100 text-red-600 dark:bg-red-900/30',
  info: 'bg-blue-100 text-blue-600 dark:bg-blue-900/30',
};

export function Notifications() {
  const { refreshNotifications } = useApp();
  const [list, setList] = useState<ServerNotification[]>([]);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'info' | 'success' | 'warning' | 'error'>('all');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: '', message: '', type: 'info' });
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [pushSupported, setPushSupported] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushLoading, setPushLoading] = useState(false);
  const [pushMessage, setPushMessage] = useState('');

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(''), 3500);
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.notifications();
      setList(res.items);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'دریافت اعلان‌ها ناموفق بود');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
    setPushSupported(supported);
    if (!supported) return;
    navigator.serviceWorker.ready.then(async (reg) => {
      const sub = await reg.pushManager.getSubscription();
      setPushEnabled(!!sub);
    }).catch(() => setPushEnabled(false));
  }, []);

  const enablePush = async () => {
    setPushLoading(true);
    setPushMessage('');
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') { setPushMessage('مجوز نمایش اعلان داده نشد.'); return; }
      const { publicKey } = await api.vapidPublicKey();
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
      });
      const json = sub.toJSON();
      await api.subscribePush({ endpoint: json.endpoint!, keys: { p256dh: json.keys!.p256dh, auth: json.keys!.auth } });
      setPushEnabled(true);
      setPushMessage('اشتراک Web Push فعال شد.');
    } catch (err) {
      setPushMessage(err instanceof Error ? err.message : 'فعال‌سازی ناموفق بود');
    } finally {
      setPushLoading(false);
    }
  };

  const disablePush = async () => {
    setPushLoading(true);
    setPushMessage('');
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await api.unsubscribePush(sub.endpoint);
        await sub.unsubscribe();
      }
      setPushEnabled(false);
      setPushMessage('اشتراک Web Push لغو شد.');
    } catch (err) {
      setPushMessage(err instanceof Error ? err.message : 'لغو ناموفق بود');
    } finally {
      setPushLoading(false);
    }
  };

  const testPush = async () => {
    setPushLoading(true);
    setPushMessage('');
    try {
      const res = await api.testPush();
      setPushMessage(`ارسال شد: ${res.sent}، ناموفق: ${res.failed}`);
    } catch (err) {
      setPushMessage(err instanceof Error ? err.message : 'ارسال آزمایشی ناموفق بود');
    } finally {
      setPushLoading(false);
    }
  };

  const unread = list.filter((n) => !n.read).length;
  const visible = list
    .filter((n) => (filter === 'unread' ? !n.read : true))
    .filter((n) => (typeFilter === 'all' ? true : n.type === typeFilter))
    .filter((n) => {
      const term = query.trim();
      if (!term) return true;
      return `${n.title} ${n.message}`.includes(term);
    });

  const markAll = async () => {
    try {
      await api.readNotifications();
      notify('همه اعلان‌ها خوانده‌شده شدند.');
      await load();
      await refreshNotifications();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'ثبت وضعیت ناموفق بود');
    }
  };

  const markOne = async (item: ServerNotification) => {
    try {
      await api.readNotifications([item.id]);
      setList((prev) => prev.map((n) => (n.id === item.id ? { ...n, read: true } : n)));
      await refreshNotifications();
    } catch { /* ignore */ }
  };

  const remove = async (item: ServerNotification) => {
    try {
      await api.deleteNotification(item.id);
      setList((prev) => prev.filter((n) => n.id !== item.id));
      notify('اعلان حذف شد.');
      await refreshNotifications();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'حذف اعلان ناموفق بود');
    }
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    try {
      const res = await api.broadcast(form.title.trim(), form.message.trim(), form.type);
      notify(`اعلان برای ${faNum(res.sent)} کاربر فعال ارسال شد.`);
      setForm({ title: '', message: '', type: 'info' });
      setOpen(false);
      await load();
      await refreshNotifications();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'ارسال اعلان ناموفق بود');
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">اعلان‌ها و ارتباطات داخلی</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">اعلان هر کاربر روی حساب خودش ثبت می‌شود</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => void load()} className="p-2.5 rounded-xl bg-[color:var(--gg-card)] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300" title="به‌روزرسانی">
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          </button>
          <button onClick={() => setFilter(filter === 'all' ? 'unread' : 'all')} className={`px-4 py-2.5 rounded-xl text-sm font-medium border ${filter === 'unread' ? 'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-900/20 dark:border-emerald-800 dark:text-emerald-300' : 'bg-[color:var(--gg-card)] dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'}`}>
            {filter === 'unread' ? `فقط خوانده‌نشده‌ها (${faNum(unread)})` : `همه اعلان‌ها (${faNum(list.length)})`}
          </button>
          <button onClick={() => void markAll()} className="flex items-center gap-2 px-4 py-2.5 bg-[color:var(--gg-card)] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300">
            <Check size={16} /> همه را خوانده‌شده کن
          </button>
          <button onClick={() => setOpen(true)} className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-l from-emerald-600 to-emerald-500 text-white rounded-xl shadow-lg text-sm font-medium">
            <Plus size={16} /> پیام جدید
          </button>
        </div>
      </div>

      {toast && <div role="status" className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/20 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">{toast}</div>}

      <div className="rounded-2xl border border-slate-200 bg-[color:var(--gg-card)] p-4 dark:border-slate-700">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">Web Push (اعلان پوش مرورگر)</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{pushSupported ? (pushEnabled ? 'فعال' : 'غیرفعال') : 'توسط این مرورگر پشتیبانی نمی‌شود'}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {pushSupported && (
              pushEnabled ? (
                <>
                  <button onClick={testPush} disabled={pushLoading} className="px-4 py-2.5 rounded-xl text-sm font-medium bg-blue-600 text-white disabled:opacity-50">ارسال آزمایشی</button>
                  <button onClick={disablePush} disabled={pushLoading} className="px-4 py-2.5 rounded-xl text-sm font-medium border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-50">لغو</button>
                </>
              ) : (
                <button onClick={enablePush} disabled={pushLoading} className="px-4 py-2.5 rounded-xl text-sm font-medium bg-emerald-600 text-white disabled:opacity-50">فعال‌سازی</button>
              )
            )}
          </div>
        </div>
        {pushMessage && <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">{pushMessage}</p>}
      </div>
      {error && <div role="alert" className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 px-4 py-3 text-sm text-red-700 dark:text-red-300">{error}</div>}

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-52 flex-1">
          <Search size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-brand-900/35" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="جست‌وجو در عنوان و متن اعلان‌ها..." aria-label="جست‌وجوی اعلان‌ها" className={`${inputClass} pr-9`} />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {([
            ['all', 'همه دسته‌ها'],
            ['info', 'اطلاعیه'],
            ['success', 'موفقیت'],
            ['warning', 'هشدار'],
            ['error', 'خطا'],
          ] as const).map(([value, label]) => (
            <button
              key={value}
              onClick={() => setTypeFilter(value)}
              aria-pressed={typeFilter === value}
              className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${typeFilter === value ? 'border-brand-700 bg-brand-700 text-cream-50' : 'border-brand-900/12 text-brand-900/65 hover:border-gold-500/50 dark:border-brand-300/15 dark:text-brand-300'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <Card title="اعلان‌ها" subtitle={`${faNum(unread)} اعلان خوانده‌نشده از ${faNum(list.length)} مورد`}>
        <div className="-mx-2 space-y-3">
          {loading && <div className="space-y-2 px-2">{Array.from({ length: 4 }).map((_, index) => <div key={index} className="skeleton h-16 w-full" />)}</div>}
          {visible.map((item) => (
            <div key={item.id} className={`flex items-start gap-4 p-4 rounded-xl transition-colors ${item.read ? 'bg-transparent' : 'bg-emerald-50/50 dark:bg-emerald-900/10'} hover:bg-slate-50 dark:hover:bg-slate-700/30`}>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${typeStyles[item.type] ?? typeStyles.info}`}>
                <Bell size={18} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{item.title}</p>
                  <span className="text-xs text-slate-400 whitespace-nowrap">{new Date(item.created_at).toLocaleString('fa-IR')}</span>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{item.message}</p>
                {item.link && (
                  <Link to={item.link} onClick={() => { if (!item.read) void markOne(item); }} className="mt-1 inline-block text-xs font-semibold text-gold-700 hover:underline dark:text-gold-300">مشاهده رکورد مرتبط ←</Link>
                )}
              </div>
              <div className="flex items-center gap-1">
                {!item.read && (
                  <button onClick={() => void markOne(item)} title="خوانده شد" className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50"><Check size={16} /></button>
                )}
                <button onClick={() => void remove(item)} title="حذف اعلان" className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"><Trash2 size={16} /></button>
              </div>
            </div>
          ))}
          {!loading && visible.length === 0 && (
            <EmptyState icon={<Bell size={22} />} title="اعلانی مطابق فیلتر نیست" description="فیلتر دسته یا وضعیت خوانده‌شدن را تغییر دهید." />
          )}
        </div>
      </Card>

      <Card title="کانال‌های اطلاع‌رسانی" subtitle="وضعیت ارسال از سامانه">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
          <div className="flex items-center gap-3 rounded-xl border border-slate-100 dark:border-slate-700 p-4">
            <Mail className="text-blue-600" size={20} />
            <div>
              <p className="text-slate-800 dark:text-slate-200">رایانامه سازمانی</p>
              <p className="text-xs text-slate-500 mt-1">نیازمند پیکربندی درگاه در بخش «اتصال سامانه‌ها»</p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-slate-100 dark:border-slate-700 p-4">
            <MessageSquare className="text-emerald-600" size={20} />
            <div>
              <p className="text-slate-800 dark:text-slate-200">پیامک</p>
              <p className="text-xs text-slate-500 mt-1">پیام‌ها در صف سرور ثبت و پس از اتصال درگاه ارسال می‌شوند</p>
            </div>
          </div>
        </div>
      </Card>

      <Modal open={open} title="پیام داخلی جدید" subtitle="برای همه کاربران فعال ارسال می‌شود" onClose={() => setOpen(false)}>
        <form onSubmit={create} className="space-y-4">
          <Field label="عنوان">
            <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputClass} required placeholder="مثلاً جلسه فوق‌العاده هیئت مدیره" />
          </Field>
          <Field label="متن پیام">
            <textarea value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className={`${inputClass} h-24 resize-none`} placeholder="متن اعلان..." />
          </Field>
          <Field label="نوع">
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className={inputClass}>
              <option value="info">اطلاعیه</option>
              <option value="success">موفقیت</option>
              <option value="warning">هشدار</option>
              <option value="error">خطا</option>
            </select>
          </Field>
          <div className="flex items-center gap-3">
            <button type="submit" className={`${primaryButtonClass} flex-1`}>ارسال اعلان</button>
            <button type="button" onClick={() => setOpen(false)} className={secondaryButtonClass}>انصراف</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
