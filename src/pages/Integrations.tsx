import { useCallback, useEffect, useMemo, useState } from 'react';
import { Card, EmptyState } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Drawer, Modal, Field, inputClass, textareaClass, primaryButtonClass, secondaryButtonClass } from '../components/ui/Modal';
import { api, type IntegrationStatusItem, type OutboxRow, type TokenRow } from '../lib/api';
import { faNum } from '../lib/ui';
import { KeyRound, Plus, Trash2, Copy, Send, Plug, Mail, MessageSquare, RefreshCw, Search, ShieldCheck } from 'lucide-react';

export function Integrations() {
  const [tokens, setTokens] = useState<TokenRow[]>([]);
  const [outbox, setOutbox] = useState<OutboxRow[]>([]);
  const [error, setError] = useState('');
  const [tokenOpen, setTokenOpen] = useState(false);
  const [tokenName, setTokenName] = useState('');
  const [issuedToken, setIssuedToken] = useState('');
  const [messageOpen, setMessageOpen] = useState(false);
  const [message, setMessage] = useState({ channel: 'email' as 'email' | 'sms', recipient: '', subject: '', body: '' });
  const [toast, setToast] = useState<{ text: string; tone: 'ok' | 'error' } | null>(null);
  const [config, setConfig] = useState({
    smtp_host: '', smtp_from: '', sms_gateway: '', sms_sender: '',
    telegram_chat_id: '', whatsapp_phone_id: '',
    moadian_taxpayer_id: '', moadian_memory_id: '', moadian_environment: 'sandbox',
    accounting_system: '', accounting_endpoint: '', weighbridge_site: '',
  });
  const [status, setStatus] = useState<IntegrationStatusItem[]>([]);
  const [query, setQuery] = useState('');
  const [channelFilter, setChannelFilter] = useState<'all' | 'email' | 'sms'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'queued' | 'failed' | 'sent'>('all');
  const [detail, setDetail] = useState<OutboxRow | null>(null);

  const notify = (text: string, tone: 'ok' | 'error' = 'ok') => {
    setToast({ text, tone });
    window.setTimeout(() => setToast(null), 4000);
  };

  const load = useCallback(async () => {
    try {
      const [tokenRes, outboxRes, settingsRes, statusRes] = await Promise.all([api.tokens(), api.outbox(), api.settings(), api.integrationStatus()]);
      setTokens(tokenRes.items);
      setOutbox(outboxRes.items);
      setStatus(statusRes.items);
      setConfig({
        smtp_host: settingsRes.settings.smtp_host ?? '',
        smtp_from: settingsRes.settings.smtp_from ?? '',
        sms_gateway: settingsRes.settings.sms_gateway ?? '',
        sms_sender: settingsRes.settings.sms_sender ?? '',
        telegram_chat_id: settingsRes.settings.telegram_chat_id ?? '',
        whatsapp_phone_id: settingsRes.settings.whatsapp_phone_id ?? '',
        moadian_taxpayer_id: settingsRes.settings.moadian_taxpayer_id ?? '',
        moadian_memory_id: settingsRes.settings.moadian_memory_id ?? '',
        moadian_environment: settingsRes.settings.moadian_environment ?? 'sandbox',
        accounting_system: settingsRes.settings.accounting_system ?? '',
        accounting_endpoint: settingsRes.settings.accounting_endpoint ?? '',
        weighbridge_site: settingsRes.settings.weighbridge_site ?? '',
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
      notify(err instanceof Error ? err.message : 'ایجاد توکن ناموفق بود', 'error');
    }
  };

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      notify('در حافظه کپی شد.');
    } catch {
      notify('کپی خودکار ممکن نشد؛ متن را دستی انتخاب کنید.', 'error');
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
      notify(err instanceof Error ? err.message : 'ثبت پیام ناموفق بود', 'error');
    }
  };

  const saveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.saveSettings(config);
      notify('تنظیمات درگاه‌های ارتباطی ذخیره شد.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'ذخیره تنظیمات ناموفق بود', 'error');
    }
  };

  const term = query.trim().toLowerCase();

  const filteredTokens = useMemo(() => tokens.filter((token) => {
    if (!term) return true;
    return [token.name, token.token_prefix].some((value) => String(value).toLowerCase().includes(term));
  }), [tokens, term]);

  const filteredOutbox = useMemo(() => outbox.filter((row) => {
    if (channelFilter !== 'all' && row.channel !== channelFilter) return false;
    if (statusFilter !== 'all' && row.status !== statusFilter) return false;
    if (!term) return true;
    return [row.recipient, row.subject, row.channel === 'sms' ? 'پیامک' : 'رایانامه', row.status]
      .some((value) => String(value ?? '').toLowerCase().includes(term));
  }), [outbox, channelFilter, statusFilter, term]);

  const statusLabel: Record<string, string> = { queued: 'در صف', sent: 'ارسال‌شده', failed: 'ناموفق' };

  return (
    <div className="animate-fadeIn space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-brand-900 sm:text-2xl dark:text-cream-50">اتصال به سامانه‌های سازمان</h1>
          <p className="mt-1 text-xs text-brand-900/55 sm:text-sm dark:text-brand-300">دسترسی ماشین‌به‌ماشین، صف اطلاع‌رسانی و درگاه‌های ارتباطی</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => setMessageOpen(true)} className={secondaryButtonClass}><Send size={16} /> پیام جدید</button>
          <button onClick={() => setTokenOpen(true)} className={primaryButtonClass}><Plus size={16} /> توکن دسترسی</button>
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
      {error && <div role="alert" className="rounded-xl border border-red-500/25 bg-red-50 px-4 py-2.5 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">{error}</div>}

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-52 flex-1">
          <Search size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-brand-900/35" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="جست‌وجوی زنده در نام توکن، گیرنده و موضوع پیام..."
            aria-label="جست‌وجوی یکپارچه‌سازی"
            className={`${inputClass} pr-9`}
          />
        </div>
        <select value={channelFilter} onChange={(event) => setChannelFilter(event.target.value as typeof channelFilter)} aria-label="فیلتر کانال" className={`${inputClass} w-auto`}>
          <option value="all">همه کانال‌ها</option>
          <option value="email">رایانامه</option>
          <option value="sms">پیامک</option>
        </select>
        <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)} aria-label="فیلتر وضعیت پیام" className={`${inputClass} w-auto`}>
          <option value="all">همه وضعیت‌ها</option>
          <option value="queued">در صف</option>
          <option value="sent">ارسال‌شده</option>
          <option value="failed">ناموفق</option>
        </select>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="توکن‌های دسترسی" subtitle={`${faNum(filteredTokens.length)} از ${faNum(tokens.length)} توکن صادرشده`}>
          <div className="space-y-2">
            {filteredTokens.map((token) => (
              <div key={token.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand-900/8 px-3 py-2.5 text-xs dark:border-brand-300/10">
                <span className="flex items-center gap-2 font-semibold text-brand-900 dark:text-cream-50"><KeyRound size={14} className="text-brand-600" /> {token.name}</span>
                <span dir="ltr" className="text-[11px] text-brand-900/45 dark:text-brand-300">{token.token_prefix}••••</span>
                <span className="text-[11px] text-brand-900/45 dark:text-brand-300">{token.last_used_at ? `آخرین استفاده: ${new Date(token.last_used_at).toLocaleDateString('fa-IR')}` : 'استفاده نشده'}</span>
                <button onClick={async () => { await api.removeToken(token.id).catch(() => null); await load(); }} title="ابطال" aria-label={`ابطال توکن ${token.name}`} className="rounded-lg p-1 text-brand-900/40 hover:text-red-600 dark:text-brand-300"><Trash2 size={14} /></button>
              </div>
            ))}
            {filteredTokens.length === 0 && (
              <EmptyState
                icon={<KeyRound size={20} />}
                title={tokens.length === 0 ? 'توکنی صادر نشده' : 'توکنی یافت نشد'}
                description={tokens.length === 0 ? 'برای اتصال سامانه‌های بیرونی یک توکن بسازید.' : 'عبارت جست‌وجو را تغییر دهید.'}
                action={tokens.length === 0 ? <button onClick={() => setTokenOpen(true)} className={secondaryButtonClass}><Plus size={14} /> توکن جدید</button> : undefined}
              />
            )}
          </div>
          <div className="mt-4 rounded-xl bg-brand-900/4 p-3 text-[11px] leading-6 text-brand-900/65 dark:bg-brand-300/8 dark:text-brand-300">
            <p className="mb-1 flex items-center gap-1.5 font-semibold text-brand-900 dark:text-cream-50"><ShieldCheck size={13} /> راهنمای اتصال</p>
            <code dir="ltr" className="block break-all rounded-lg bg-[color:var(--gg-card)] p-2 dark:bg-brand-950/60">GET /api/v1/gg_contracts_v1</code>
            <code dir="ltr" className="mt-1 block break-all rounded-lg bg-[color:var(--gg-card)] p-2 dark:bg-brand-950/60">Authorization: Bearer &lt;token&gt;</code>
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
            <Field label="شمارهٔ فرستندهٔ پیامک">
              <input dir="ltr" value={config.sms_sender} onChange={(e) => setConfig({ ...config, sms_sender: e.target.value })} className={inputClass} placeholder="1000xxxx" />
            </Field>
            <Field label="شناسهٔ گفت‌وگوی تلگرام">
              <input dir="ltr" value={config.telegram_chat_id} onChange={(e) => setConfig({ ...config, telegram_chat_id: e.target.value })} className={inputClass} placeholder="-100123456789" />
            </Field>
            <Field label="شناسهٔ شمارهٔ واتساپ کسب‌وکار">
              <input dir="ltr" value={config.whatsapp_phone_id} onChange={(e) => setConfig({ ...config, whatsapp_phone_id: e.target.value })} className={inputClass} placeholder="1234567890" />
            </Field>
            <Field label="شناسهٔ یکتای مؤدی (سامانهٔ مؤدیان)">
              <input dir="ltr" value={config.moadian_taxpayer_id} onChange={(e) => setConfig({ ...config, moadian_taxpayer_id: e.target.value })} className={inputClass} placeholder="شناسهٔ ۶ رقمی" />
            </Field>
            <Field label="شناسهٔ حافظهٔ مالی">
              <input dir="ltr" value={config.moadian_memory_id} onChange={(e) => setConfig({ ...config, moadian_memory_id: e.target.value })} className={inputClass} placeholder="شمارهٔ سریال حافظه" />
            </Field>
            <Field label="محیط سامانهٔ مؤدیان">
              <select value={config.moadian_environment} onChange={(e) => setConfig({ ...config, moadian_environment: e.target.value })} className={inputClass}>
                <option value="sandbox">آزمایشی</option>
                <option value="production">عملیاتی</option>
              </select>
            </Field>
            <Field label="نرم‌افزار حسابداری">
              <input value={config.accounting_system} onChange={(e) => setConfig({ ...config, accounting_system: e.target.value })} className={inputClass} placeholder="هلو، سپیدار، محک" />
            </Field>
            <Field label="نشانی سرویس حسابداری">
              <input dir="ltr" value={config.accounting_endpoint} onChange={(e) => setConfig({ ...config, accounting_endpoint: e.target.value })} className={inputClass} placeholder="https://accounting.example.ir/api" />
            </Field>
            <Field label="نام سایت باسکول">
              <input value={config.weighbridge_site} onChange={(e) => setConfig({ ...config, weighbridge_site: e.target.value })} className={inputClass} placeholder="باسکول کارخانهٔ طلایی" />
            </Field>
            <p className="text-[11px] leading-6 text-brand-900/55 dark:text-brand-300">
              پیام‌ها در صف سرور ثبت می‌شوند. ارسال واقعی نیازمند کلید دسترسی درگاه است که باید در متغیرهای محیطی امن سرور قرار گیرد.
            </p>
            <button type="submit" className={`${primaryButtonClass} w-full`}>ذخیره تنظیمات</button>
          </form>
        </Card>
      </div>

      <Card title="آمادگی اتصال سامانه‌های مرتبط" subtitle="مؤدیان، حسابداری، پیامک، ربات‌ها و اعلان">
        <div className="grid gap-2 md:grid-cols-2">
          {status.map((item) => (
            <div key={item.id} className="rounded-xl border border-brand-900/8 px-3 py-2.5 dark:border-brand-300/10">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-brand-900 dark:text-cream-50">{item.title}</span>
                <Badge variant={item.status === 'ready' ? 'emerald' : item.status === 'partial' ? 'orange' : 'slate'} dot>
                  {item.status === 'ready' ? 'آماده' : item.status === 'partial' ? 'نیمه‌آماده' : 'تنظیم نشده'}
                </Badge>
              </div>
              <p className="mt-1 text-[11px] leading-5 text-brand-900/55 dark:text-brand-300">{item.note}</p>
              {item.missing.length > 0 && (
                <p className="mt-1 text-[10px] leading-5 text-orange-700 dark:text-orange-300">باقی‌مانده: {item.missing.join('، ')}</p>
              )}
              {item.docs?.length ? (
                <div className="mt-1.5 space-y-1">
                  {item.docs.map((doc) => (
                    <code key={doc} dir="ltr" className="block break-all rounded bg-brand-900/5 px-1.5 py-1 text-[10px] dark:bg-brand-300/10">{doc}</code>
                  ))}
                </div>
              ) : null}
            </div>
          ))}
          {status.length === 0 && <p className="text-xs text-brand-900/50 dark:text-brand-300">در حال بررسی...</p>}
        </div>
      </Card>

      <Card
        title="صف اطلاع‌رسانی"
        subtitle={`${faNum(filteredOutbox.length)} از ${faNum(outbox.length)} پیام`}
        action={<button onClick={() => void load()} className="flex items-center gap-1 text-[11px] font-semibold text-brand-700 dark:text-brand-300"><RefreshCw size={13} /> به‌روزرسانی</button>}
        padded={false}
      >
        {filteredOutbox.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-brand-900/8 text-brand-900/55 dark:border-brand-300/10 dark:text-brand-300">
                {['کانال', 'گیرنده', 'موضوع', 'وضعیت', 'زمان ثبت'].map((header) => (
                  <th key={header} className="whitespace-nowrap px-3 py-3 text-right text-xs font-semibold">{header}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredOutbox.map((row) => (
                <tr key={row.id} className="border-b border-brand-900/5 transition-colors hover:bg-cream-50 dark:border-brand-300/5 dark:hover:bg-brand-300/5">
                  <td className="px-3 py-2.5">
                    <button onClick={() => setDetail(row)} className="flex items-center gap-1.5 text-xs text-brand-900/75 dark:text-brand-300">
                      {row.channel === 'sms' ? <MessageSquare size={13} /> : <Mail size={13} />} {row.channel === 'sms' ? 'پیامک' : 'رایانامه'}
                    </button>
                  </td>
                  <td dir="ltr" className="px-3 py-2.5 text-left text-xs text-brand-900/70 dark:text-brand-300">{row.recipient}</td>
                  <td className="px-3 py-2.5 text-xs text-brand-900/70 dark:text-brand-300">{row.subject || '—'}</td>
                  <td className="px-3 py-2.5">
                    <Badge variant={row.status === 'queued' ? 'orange' : row.status === 'sent' ? 'emerald' : 'red'} dot>
                      {statusLabel[row.status] ?? row.status}
                    </Badge>
                  </td>
                  <td className="tabular whitespace-nowrap px-3 py-2.5 text-[11px] text-brand-900/50 dark:text-brand-300">{new Date(row.created_at).toLocaleString('fa-IR')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        )}
        <div className="p-4">
          {filteredOutbox.length === 0 && (
            <EmptyState
              icon={<Plug size={22} />}
              title={outbox.length === 0 ? 'پیامی در صف نیست' : 'پیامی با این فیلتر یافت نشد'}
              description={outbox.length === 0 ? 'با دکمه «پیام جدید» یک پیام در صف ثبت کنید.' : 'کانال، وضعیت یا عبارت جست‌وجو را تغییر دهید.'}
              action={outbox.length > 0 ? <button onClick={() => { setQuery(''); setChannelFilter('all'); setStatusFilter('all'); }} className={secondaryButtonClass}>پاک‌کردن فیلترها</button> : undefined}
            />
          )}
        </div>
      </Card>

      <Drawer open={!!detail} title={detail ? `پیام ${detail.channel === 'sms' ? 'پیامکی' : 'رایانامه'}` : ''} subtitle={detail?.recipient} onClose={() => setDetail(null)}>
        {detail && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={detail.status === 'queued' ? 'orange' : detail.status === 'sent' ? 'emerald' : 'red'} dot>{statusLabel[detail.status] ?? detail.status}</Badge>
              <Badge variant="brand">{detail.channel === 'sms' ? 'پیامک' : 'رایانامه'}</Badge>
            </div>
            <dl className="grid grid-cols-2 gap-2 text-xs">
              {[
                ['گیرنده', detail.recipient],
                ['زمان ثبت', new Date(detail.created_at).toLocaleString('fa-IR')],
                ['شناسه', detail.id],
                ['کانال', detail.channel === 'sms' ? 'پیامک' : 'رایانامه'],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl bg-brand-900/4 p-2.5 dark:bg-brand-300/8">
                  <dt className="text-[10px] text-brand-900/45 dark:text-brand-300">{label}</dt>
                  <dd className="mt-0.5 break-all font-semibold text-brand-900 dark:text-cream-50">{value || '—'}</dd>
                </div>
              ))}
            </dl>
            <div>
              <p className="mb-1 text-xs font-semibold text-brand-900/70 dark:text-brand-300">موضوع</p>
              <p className="rounded-xl border border-brand-900/8 p-3 text-xs text-brand-900 dark:border-brand-300/10 dark:text-cream-100">{detail.subject || 'بدون موضوع'}</p>
            </div>
            {detail.error && (
              <div className="rounded-xl border border-red-500/25 bg-red-50 p-3 text-xs leading-6 text-red-700 dark:bg-red-500/10 dark:text-red-300">
                <p className="mb-1 font-semibold">خطای ارسال</p>
                {detail.error}
              </div>
            )}
            <p className="text-[11px] leading-6 text-brand-900/50 dark:text-brand-300">
              متن کامل پیام برای حفظ محرمانگی در این نما نمایش داده نمی‌شود؛ وضعیت و خطای درگاه در همین بخش قابل بررسی است.
            </p>
          </div>
        )}
      </Drawer>

      <Modal open={tokenOpen} title="توکن دسترسی جدید" subtitle="این توکن فقط یک بار نمایش داده می‌شود" onClose={() => setTokenOpen(false)}>
        <form onSubmit={createToken} className="space-y-4">
          <Field label="نام توکن" required>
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
          <div className="flex items-center gap-2 rounded-xl bg-brand-900/5 p-3 dark:bg-brand-300/8">
            <code dir="ltr" className="flex-1 break-all text-xs text-brand-900 dark:text-cream-100">{issuedToken}</code>
            <button onClick={() => void copy(issuedToken)} className="rounded-lg bg-[color:var(--gg-card)] p-2 text-brand-700 dark:bg-brand-800 dark:text-brand-300" title="کپی" aria-label="کپی توکن"><Copy size={16} /></button>
          </div>
          <button onClick={() => setIssuedToken('')} className={`${primaryButtonClass} w-full`}>متوجه شدم</button>
        </div>
      </Modal>

      <Modal open={messageOpen} title="ثبت پیام در صف" subtitle="برای ارسال از طریق درگاه پیکربندی‌شده" onClose={() => setMessageOpen(false)}>
        <form onSubmit={sendMessage} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="کانال">
              <select value={message.channel} onChange={(e) => setMessage({ ...message, channel: e.target.value as 'email' | 'sms' })} className={inputClass}>
                <option value="email">رایانامه</option>
                <option value="sms">پیامک</option>
              </select>
            </Field>
            <Field label="گیرنده" required>
              <input dir="ltr" value={message.recipient} onChange={(e) => setMessage({ ...message, recipient: e.target.value })} className={inputClass} placeholder="user@example.com" required />
            </Field>
          </div>
          <Field label="موضوع">
            <input value={message.subject} onChange={(e) => setMessage({ ...message, subject: e.target.value })} className={inputClass} placeholder="موضوع پیام" />
          </Field>
          <Field label="متن" required>
            <textarea value={message.body} onChange={(e) => setMessage({ ...message, body: e.target.value })} className={textareaClass} placeholder="متن پیام..." required />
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
