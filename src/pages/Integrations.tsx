import { useCallback, useEffect, useState } from 'react';
import { Card } from '../components/ui/Card';
import { Modal, Field, inputClass, primaryButtonClass, secondaryButtonClass } from '../components/ui/Modal';
import { api, type OutboxRow, type TokenRow } from '../lib/api';
import { KeyRound, Plus, Trash2, Copy, Send, Plug, Mail, MessageSquare, RefreshCw } from 'lucide-react';

export function Integrations() {
  const [tokens, setTokens] = useState<TokenRow[]>([]);
  const [outbox, setOutbox] = useState<OutboxRow[]>([]);
  const [error, setError] = useState('');
  const [tokenOpen, setTokenOpen] = useState(false);
  const [tokenName, setTokenName] = useState('');
  const [issuedToken, setIssuedToken] = useState('');
  const [messageOpen, setMessageOpen] = useState(false);
  const [message, setMessage] = useState({ channel: 'email' as 'email' | 'sms', recipient: '', subject: '', body: '' });
  const [toast, setToast] = useState('');
  const [config, setConfig] = useState({ smtp_host: '', smtp_from: '', sms_gateway: '' });

  const notify = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast(''), 3500);
  };

  const load = useCallback(async () => {
    try {
      const [tokenRes, outboxRes, settingsRes] = await Promise.all([api.tokens(), api.outbox(), api.settings()]);
      setTokens(tokenRes.items);
      setOutbox(outboxRes.items);
      setConfig({
        smtp_host: settingsRes.settings.smtp_host ?? '',
        smtp_from: settingsRes.settings.smtp_from ?? '',
        sms_gateway: settingsRes.settings.sms_gateway ?? '',
      });
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'دریافت اطلاعات یکپارچگی ناموفق بود');
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const createToken = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.createToken(tokenName.trim());
      setIssuedToken(res.token);
      setTokenName('');
      setTokenOpen(false);
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'ایجاد توکن ناموفق بود');
    }
  };

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      notify('در حافظه کپی شد.');
    } catch {
      notify('کپی خودکار ممکن نشد؛ متن را دستی انتخاب کنید.');
    }
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.queueMessage(message);
      notify('پیام در صف ارسال قرار گرفت. برای ارسال واقعی، درگاه رایانامه یا پیامک باید در تنظیمات پیکربندی شود.');
      setMessage({ channel: 'email', recipient: '', subject: '', body: '' });
      setMessageOpen(false);
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'ثبت پیام ناموفق بود');
    }
  };

  const saveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.saveSettings(config);
      notify('تنظیمات درگاه‌های ارتباطی ذخیره شد.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'ذخیره تنظیمات ناموفق بود');
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">اتصال به سامانه‌های سازمان</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">دسترسی ماشین‌به‌ماشین، صف اطلاع‌رسانی و درگاه‌های ارتباطی</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setMessageOpen(true)} className="flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-600 dark:text-slate-300">
            <Send size={16} /> پیام جدید
          </button>
          <button onClick={() => setTokenOpen(true)} className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-l from-emerald-600 to-emerald-500 text-white rounded-xl shadow-lg text-sm font-medium">
            <Plus size={16} /> توکن دسترسی
          </button>
        </div>
      </div>

      {toast && <div role="status" className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/20 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">{toast}</div>}
      {error && <div role="alert" className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 px-4 py-3 text-sm text-red-700 dark:text-red-300">{error}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card title="توکن‌های دسترسی" subtitle="برای اتصال حسابداری، انبار یا سامانه‌های بیرونی">
          <div className="space-y-2">
            {tokens.map((token) => (
              <div key={token.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 dark:border-slate-700 px-3 py-2 text-sm">
                <span className="flex items-center gap-2 text-slate-700 dark:text-slate-200"><KeyRound size={15} className="text-emerald-600" /> {token.name}</span>
                <span dir="ltr" className="text-xs text-slate-400">{token.token_prefix}••••</span>
                <span className="text-xs text-slate-400">{token.last_used_at ? `آخرین استفاده: ${new Date(token.last_used_at).toLocaleDateString('fa-IR')}` : 'استفاده نشده'}</span>
                <button onClick={async () => { await api.removeToken(token.id).catch(() => null); await load(); }} title="ابطال" className="text-slate-400 hover:text-red-600"><Trash2 size={15} /></button>
              </div>
            ))}
            {tokens.length === 0 && <p className="py-4 text-center text-sm text-slate-500">توکنی صادر نشده است.</p>}
          </div>
          <div className="mt-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 p-3 text-xs text-slate-600 dark:text-slate-300 leading-6">
            <p className="font-medium mb-1">راهنمای اتصال</p>
            <code dir="ltr" className="block break-all bg-white dark:bg-slate-800 rounded-lg p-2">GET /api/v1/gg_contracts_v1</code>
            <code dir="ltr" className="block break-all bg-white dark:bg-slate-800 rounded-lg p-2 mt-1">Authorization: Bearer &lt;token&gt;</code>
            <p className="mt-2">برای خروجی صفحه‌گسترده، <code dir="ltr">?format=csv</code> به نشانی اضافه شود.</p>
          </div>
        </Card>

        <Card title="درگاه‌های ارتباطی" subtitle="پیکربندی رایانامه و پیامک سازمانی">
          <form onSubmit={saveConfig} className="space-y-3">
            <Field label="میزبان رایانامه (SMTP)">
              <input dir="ltr" value={config.smtp_host} onChange={(e) => setConfig({ ...config, smtp_host: e.target.value })} className={inputClass} placeholder="smtp.goldengroup.ir" />
            </Field>
            <Field label="نشانی فرستنده">
              <input dir="ltr" value={config.smtp_from} onChange={(e) => setConfig({ ...config, smtp_from: e.target.value })} className={inputClass} placeholder="no-reply@goldengroup.ir" />
            </Field>
            <Field label="درگاه پیامک">
              <input dir="ltr" value={config.sms_gateway} onChange={(e) => setConfig({ ...config, sms_gateway: e.target.value })} className={inputClass} placeholder="https://sms.provider.ir/api" />
            </Field>
            <p className="text-xs text-slate-500 leading-6">
              پیام‌ها در صف سرور ثبت می‌شوند. ارسال واقعی نیازمند کلید دسترسی درگاه است که باید در تنظیمات امن سرور (متغیرهای محیطی) قرار گیرد.
            </p>
            <button type="submit" className={`${primaryButtonClass} w-full`}>ذخیره تنظیمات</button>
          </form>
        </Card>
      </div>

      <Card
        title="صف اطلاع‌رسانی"
        subtitle="پیام‌های آماده ارسال"
        action={<button onClick={() => void load()} className="flex items-center gap-1 text-xs text-emerald-600"><RefreshCw size={13} /> به‌روزرسانی</button>}
      >
        <div className="overflow-x-auto -mx-6">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-700/50">
                {['کانال', 'گیرنده', 'موضوع', 'وضعیت', 'زمان ثبت'].map((h) => (
                  <th key={h} className="text-right py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {outbox.map((row) => (
                <tr key={row.id} className="border-b border-slate-50 dark:border-slate-700/30">
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300 flex items-center gap-1">
                    {row.channel === 'sms' ? <MessageSquare size={14} /> : <Mail size={14} />} {row.channel === 'sms' ? 'پیامک' : 'رایانامه'}
                  </td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300" dir="ltr">{row.recipient}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{row.subject || '—'}</td>
                  <td className="py-3 px-4"><span className="px-2 py-1 rounded-lg text-xs bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">{row.status === 'queued' ? 'در صف' : row.status}</span></td>
                  <td className="py-3 px-4 text-slate-500 text-xs whitespace-nowrap">{new Date(row.created_at).toLocaleString('fa-IR')}</td>
                </tr>
              ))}
              {outbox.length === 0 && <tr><td colSpan={5} className="py-6 text-center text-sm text-slate-500"><Plug className="mx-auto mb-2 text-slate-400" size={20} /> پیامی در صف نیست.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={tokenOpen} title="توکن دسترسی جدید" subtitle="این توکن فقط یک بار نمایش داده می‌شود" onClose={() => setTokenOpen(false)}>
        <form onSubmit={createToken} className="space-y-4">
          <Field label="نام توکن">
            <input value={tokenName} onChange={(e) => setTokenName(e.target.value)} className={inputClass} placeholder="مثلاً اتصال سامانه حسابداری" required />
          </Field>
          <div className="flex items-center gap-3">
            <button type="submit" className={`${primaryButtonClass} flex-1`}>ایجاد توکن</button>
            <button type="button" onClick={() => setTokenOpen(false)} className={secondaryButtonClass}>انصراف</button>
          </div>
        </form>
      </Modal>

      <Modal open={issuedToken !== ''} title="توکن شما آماده است" subtitle="آن را در محل امن نگهداری کنید" onClose={() => setIssuedToken('')}>
        <div className="space-y-4">
          <div className="flex items-center gap-2 rounded-xl bg-slate-50 dark:bg-slate-900 p-3">
            <code dir="ltr" className="flex-1 text-xs break-all text-slate-700 dark:text-slate-200">{issuedToken}</code>
            <button onClick={() => void copy(issuedToken)} className="p-2 rounded-lg bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300" title="کپی"><Copy size={16} /></button>
          </div>
          <button onClick={() => setIssuedToken('')} className={`${primaryButtonClass} w-full`}>متوجه شدم</button>
        </div>
      </Modal>

      <Modal open={messageOpen} title="ثبت پیام در صف" subtitle="برای ارسال از طریق درگاه پیکربندی‌شده" onClose={() => setMessageOpen(false)}>
        <form onSubmit={sendMessage} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="کانال">
              <select value={message.channel} onChange={(e) => setMessage({ ...message, channel: e.target.value as 'email' | 'sms' })} className={inputClass}>
                <option value="email">رایانامه</option>
                <option value="sms">پیامک</option>
              </select>
            </Field>
            <Field label="گیرنده">
              <input dir="ltr" value={message.recipient} onChange={(e) => setMessage({ ...message, recipient: e.target.value })} className={inputClass} placeholder="user@example.com" required />
            </Field>
          </div>
          <Field label="موضوع">
            <input value={message.subject} onChange={(e) => setMessage({ ...message, subject: e.target.value })} className={inputClass} placeholder="موضوع پیام" />
          </Field>
          <Field label="متن">
            <textarea value={message.body} onChange={(e) => setMessage({ ...message, body: e.target.value })} className={`${inputClass} h-24 resize-none`} placeholder="متن پیام..." required />
          </Field>
          <div className="flex items-center gap-3">
            <button type="submit" className={`${primaryButtonClass} flex-1`}>ثبت در صف</button>
            <button type="button" onClick={() => setMessageOpen(false)} className={secondaryButtonClass}>انصراف</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
