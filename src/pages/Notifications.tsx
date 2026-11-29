import { useCallback, useEffect, useState } from 'react';
import { Card } from '../components/ui/Card';
import { Modal, Field, inputClass, primaryButtonClass, secondaryButtonClass } from '../components/ui/Modal';
import { faNum } from '../lib/ui';
import { api, type ServerNotification } from '../lib/api';
import { useApp } from '../context/AppContext';
import { Bell, Check, Plus, Trash2, RefreshCw, Mail, MessageSquare } from 'lucide-react';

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
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: '', message: '', type: 'info' });
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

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

  const unread = list.filter((n) => !n.read).length;
  const visible = filter === 'unread' ? list.filter((n) => !n.read) : list;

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
          <button onClick={() => void load()} className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300" title="به‌روزرسانی">
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          </button>
          <button onClick={() => setFilter(filter === 'all' ? 'unread' : 'all')} className={`px-4 py-2.5 rounded-xl text-sm font-medium border ${filter === 'unread' ? 'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-900/20 dark:border-emerald-800 dark:text-emerald-300' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'}`}>
            {filter === 'unread' ? `فقط خوانده‌نشده‌ها (${faNum(unread)})` : `همه اعلان‌ها (${faNum(list.length)})`}
          </button>
          <button onClick={() => void markAll()} className="flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300">
            <Check size={16} /> همه را خوانده‌شده کن
          </button>
          <button onClick={() => setOpen(true)} className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-l from-emerald-600 to-emerald-500 text-white rounded-xl shadow-lg text-sm font-medium">
            <Plus size={16} /> پیام جدید
          </button>
        </div>
      </div>

      {toast && <div role="status" className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/20 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">{toast}</div>}
      {error && <div role="alert" className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 px-4 py-3 text-sm text-red-700 dark:text-red-300">{error}</div>}

      <Card title="اعلان‌ها" subtitle={`${faNum(unread)} اعلان خوانده‌نشده`}>
        <div className="space-y-3 -mx-2">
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
                  <a href={item.link} className="text-xs text-emerald-600 hover:text-emerald-700 mt-1 inline-block">مشاهده در سامانه ←</a>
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
          {visible.length === 0 && <p className="py-8 text-center text-sm text-slate-500">اعلانی وجود ندارد.</p>}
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
