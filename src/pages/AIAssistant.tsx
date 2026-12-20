import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { secondaryButtonClass } from '../components/ui/Modal';
import { api, type AiExtraction, type AiModelOption, type AiStatus } from '../lib/api';
import { AI_DEFAULT_MODEL, AI_MODELS } from '../lib/ai-models';
import {
  Brain, Send, Sparkles, FileText, Mail, Calendar, ShieldCheck, AlertTriangle, Loader2, Cpu, Trash2, Check,
} from 'lucide-react';

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  meta?: string;
  error?: boolean;
}

const SUGGESTIONS = [
  'خلاصه وضعیت نامه‌های در انتظار را بده',
  'وظایف عقب‌افتاده را فهرست کن',
  'قراردادهای نزدیک پایان را نشان بده',
  'گزارش مدیریتی کوتاه از وضعیت گروه تهیه کن',
  'مصوبات انجام‌نشده جلسات را استخراج کن',
];

export function AIAssistant() {
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [notConfigured, setNotConfigured] = useState(false);
  const [status, setStatus] = useState<AiStatus | null>(null);
  const [models, setModels] = useState<AiModelOption[]>(AI_MODELS);
  const [model, setModel] = useState(AI_DEFAULT_MODEL);
  const [extractText, setExtractText] = useState('');
  const [extractResult, setExtractResult] = useState<AiExtraction | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      text: 'سلام. من دستیار سازمانی GOLDEN GROUP هستم و فقط به داده‌های مجاز حساب شما دسترسی دارم. پرسش خود را بنویسید تا بر پایه رکوردهای واقعی سامانه پاسخ دهم.',
      meta: 'پاسخ‌ها فقط از داده‌های سرور ساخته می‌شوند',
    },
  ]);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    api.aiStatus()
      .then((next) => {
        if (!alive) return;
        setStatus(next);
        if (Array.isArray(next.models) && next.models.length > 0) {
          setModels(next.models);
          setModel((current) => (next.models.some((item) => item.id === current) ? current : next.model));
        } else if (next.model) {
          setModel(next.model);
        }
        setNotConfigured(!next.configured);
      })
      .catch(() => { /* وضعیت نامشخص: پیام خطا هنگام ارسال نمایش داده می‌شود */ });
    return () => { alive = false; };
  }, []);

  const activeModel = models.find((item) => item.id === model) ?? models[0];
  const offline = notConfigured || status?.configured === false;

  const scrollToEnd = () => {
    window.setTimeout(() => {
      listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
    }, 30);
  };

  const ask = async (question: string) => {
    const text = question.trim();
    if (!text || busy) return;
    setMessages((prev) => [...prev, { role: 'user', text }]);
    setInput('');
    setBusy(true);
    scrollToEnd();
    try {
      const res = await api.askAi(text, model);
      const answerModel = models.find((item) => item.id === res.model);
      setMessages((prev) => [...prev, {
        role: 'assistant',
        text: res.answer || 'پاسخی از سرویس دریافت نشد.',
        meta: `محدوده دسترسی: ${res.scope} · مدل: ${answerModel?.label ?? res.model}${res.provider ? ` (${res.provider})` : ''}`,
      }]);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'ارتباط با سرویس هوش مصنوعی ناموفق بود';
      if (/تنظیم نشده|AI_API_KEY|OPENAI_API_KEY|501/.test(message)) setNotConfigured(true);
      setMessages((prev) => [...prev, { role: 'assistant', text: message, error: true }]);
    } finally {
      setBusy(false);
      scrollToEnd();
    }
  };

  const extract = async () => {
    const text = extractText.trim();
    if (!text || extracting) return;
    setExtracting(true);
    try {
      const res = await api.aiExtract(text, model);
      setExtractResult(res.extraction);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'استخراج اطلاعات ناموفق بود';
      if (/تنظیم نشده|AI_API_KEY|OPENAI_API_KEY|501/.test(message)) setNotConfigured(true);
      setMessages((prev) => [...prev, { role: 'assistant', text: message, error: true }]);
    } finally {
      setExtracting(false);
    }
  };

  const clearChat = () => {
    setMessages([{
      role: 'assistant',
      text: 'گفتگو پاک شد. پرسش تازه خود را بنویسید تا بر پایه داده‌های مجاز پاسخ دهم.',
      meta: 'پاسخ‌ها فقط از داده‌های سرور ساخته می‌شوند',
    }]);
  };

  return (
    <div className="animate-fadeIn space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-brand-900 sm:text-2xl dark:text-cream-50">دستیار هوش مصنوعی سازمانی</h1>
          <p className="mt-1 text-xs text-brand-900/55 sm:text-sm dark:text-brand-300">خلاصه‌سازی، تحلیل و پاسخ بر پایه داده‌های مجاز حساب شما</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={offline ? 'gold' : 'brand'}>
            {offline ? <AlertTriangle size={11} /> : <Sparkles size={11} />}
            {offline ? 'در انتظار کلید سرور' : `متصل · ${activeModel?.label ?? 'GPT‑6.2'}`}
          </Badge>
          <Badge variant="brand">
            <ShieldCheck size={11} /> کلید سرویس فقط در سرور
          </Badge>
        </div>
      </div>

      {offline && (
        <div role="alert" className="rounded-xl border border-gold-600/30 bg-gold-300/20 px-4 py-3 text-sm text-brand-900 dark:border-gold-500/25 dark:bg-gold-500/10 dark:text-gold-300">
          <p className="flex items-center gap-2 font-semibold"><AlertTriangle size={16} /> دستیار هنوز به سرویس هوش مصنوعی متصل نیست</p>
          <p className="mt-1 text-xs leading-6">
            مدیر سامانه باید متغیر محیطی <code dir="ltr">AI_API_KEY</code> را در محیط سرور (Sites → Secrets یا Environment Variables) تنظیم کند.
            کلید فقط در سرور خوانده می‌شود و هرگز به مرورگر نمی‌رسد. تا آن زمان این صفحه فقط پیام خطا نشان می‌دهد و هیچ پاسخ ساختگی تولید نمی‌کند.
          </p>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="گفتگو با دستیار هوشمند" className="lg:col-span-2" padded={false}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-900/8 px-5 py-3 dark:border-brand-300/10">
            <span className="flex items-center gap-2 text-[11px] text-brand-900/60 dark:text-brand-300">
              <Cpu size={13} className="text-gold-600" />
              مدل فعال: <strong className="font-semibold text-brand-900 dark:text-cream-50">{activeModel?.label}</strong>
              {activeModel?.tier && <span className="rounded-md bg-brand-900/6 px-1.5 py-0.5 dark:bg-brand-300/10">{activeModel.tier}</span>}
            </span>
            <button onClick={clearChat} className={`${secondaryButtonClass} !px-2.5 !py-1.5 text-[11px]`}>
              <Trash2 size={13} /> پاک‌کردن گفتگو
            </button>
          </div>
          <div ref={listRef} className="h-[420px] space-y-3 overflow-y-auto p-5" aria-live="polite">
            {messages.map((message, index) => (
              <div key={index} className={`flex ${message.role === 'user' ? 'justify-start' : 'justify-end'}`}>
                <div
                  className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-7 ${
                    message.role === 'user'
                      ? 'rounded-br-sm bg-gradient-to-l from-brand-700 to-brand-600 text-white'
                      : message.error
                        ? 'rounded-bl-sm border border-red-500/25 bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300'
                        : 'rounded-bl-sm border border-brand-900/8 bg-cream-50 text-brand-900 dark:border-brand-300/10 dark:bg-brand-900/60 dark:text-cream-100'
                  }`}
                >
                  {message.role === 'assistant' && <Brain size={14} className={`mb-1 inline ${message.error ? 'text-red-500' : 'text-gold-600'}`} aria-hidden />}
                  <div>{message.text}</div>
                  {message.meta && <p className="mt-2 text-[10px] opacity-60">{message.meta}</p>}
                </div>
              </div>
            ))}
            {busy && (
              <div className="flex justify-end">
                <div className="flex items-center gap-2 rounded-2xl border border-brand-900/8 bg-cream-50 px-4 py-3 text-xs text-brand-900/60 dark:border-brand-300/10 dark:bg-brand-900/60 dark:text-brand-300">
                  <Loader2 size={14} className="animate-spin" /> در حال تحلیل داده‌های مجاز با {activeModel?.label}...
                </div>
              </div>
            )}
          </div>
          <form
            onSubmit={(event) => { event.preventDefault(); void ask(input); }}
            className="flex items-center gap-2 border-t border-brand-900/8 p-4 dark:border-brand-300/10"
          >
            <input
              type="text"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="پرسش خود را بنویسید..."
              aria-label="پرسش از دستیار هوشمند"
              className="flex-1 rounded-xl border border-brand-900/12 bg-[color:var(--gg-card)] px-4 py-2.5 text-sm text-brand-900 placeholder-brand-900/35 focus:border-gold-500/60 focus:outline-none focus:ring-2 focus:ring-gold-500/20 dark:border-brand-300/15 dark:bg-brand-950/40 dark:text-cream-50"
            />
            <Button type="submit" loading={busy} icon={<Send size={16} />} disabled={!input.trim()}>ارسال</Button>
          </form>
        </Card>

        <div className="space-y-4">
          <Card title="مدل هوش مصنوعی" subtitle="بهترین مدل به‌صورت پیش‌فرض انتخاب شده است">
            <div className="space-y-2">
              {models.map((option) => {
                const selected = option.id === model;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setModel(option.id)}
                    disabled={busy}
                    aria-pressed={selected}
                    className={`w-full rounded-xl border p-3 text-right transition-all disabled:opacity-60 ${
                      selected
                        ? 'border-gold-500/60 bg-gold-300/15 shadow-sm dark:bg-gold-500/10'
                        : 'border-brand-900/10 hover:border-gold-500/40 hover:bg-cream-50 dark:border-brand-300/12 dark:hover:bg-brand-800/50'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span className="text-xs font-bold text-brand-900 dark:text-cream-50">{option.label}</span>
                      <span className="rounded-md bg-brand-900/6 px-1.5 py-0.5 text-[10px] text-brand-900/60 dark:bg-brand-300/10 dark:text-brand-300">{option.tier}</span>
                      {selected && <Check size={14} className="mr-auto text-gold-600" />}
                    </span>
                    <span className="mt-1 block text-[11px] leading-5 text-brand-900/55 dark:text-brand-300">{option.note}</span>
                  </button>
                );
              })}
            </div>
            {status && (
              <p className="mt-3 rounded-lg bg-brand-900/4 px-2.5 py-2 text-[10px] leading-5 text-brand-900/55 dark:bg-brand-300/8 dark:text-brand-300">
                ارائه‌دهنده: <span dir="ltr">{status.provider}</span> · وضعیت: {status.configured ? 'کلید سرور تنظیم شده' : 'کلید سرور تنظیم نشده'}
              </p>
            )}
          </Card>

          <Card title="قابلیت‌ها">
            <ul className="space-y-2">
              {[
                { icon: FileText, label: 'خلاصه‌سازی نامه‌ها و اسناد' },
                { icon: Mail, label: 'تهیه پیش‌نویس پاسخ مکاتبات' },
                { icon: Calendar, label: 'استخراج وظایف از صورت‌جلسات' },
                { icon: Sparkles, label: 'تحلیل روند مکاتبات و تأخیرها' },
                { icon: Brain, label: 'گزارش مدیریتی بر پایه داده واقعی' },
              ].map((capability) => (
                <li key={capability.label} className="flex items-center gap-2.5 rounded-xl bg-brand-900/4 px-3 py-2 text-xs text-brand-900 dark:bg-brand-300/8 dark:text-brand-300">
                  <capability.icon size={15} className="shrink-0 text-gold-600" /> {capability.label}
                </li>
              ))}
            </ul>
          </Card>

          <Card title="پیشنهاد پرسش" subtitle="برای شروع یکی را انتخاب کنید">
            <div className="space-y-2">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  onClick={() => void ask(suggestion)}
                  disabled={busy}
                  className="w-full rounded-xl border border-brand-900/10 px-3 py-2 text-right text-xs text-brand-900 transition-colors hover:border-gold-500/50 hover:bg-cream-50 disabled:opacity-50 dark:border-brand-300/12 dark:text-brand-300 dark:hover:bg-brand-800/50"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </Card>

          <Card title="محدوده دسترسی">
            <p className="text-xs leading-6 text-brand-900/60 dark:text-brand-300">
              دستیار فقط رکوردهای مجاز حساب شما را می‌بیند. برای بررسی سطح دسترسی به
              <Link to="/users" className="mx-1 font-semibold text-brand-700 underline dark:text-gold-300">کاربران و دسترسی</Link>
              مراجعه کنید.
            </p>
          </Card>
        </div>
      </div>

      <Card title="استخراج اطلاعات از نامه یا قرارداد" subtitle="مبلغ، مهلت، طرف‌ها، تعهدها و ریسک‌ها را از متن بیرون می‌کشد">
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <textarea
              value={extractText}
              onChange={(event) => setExtractText(event.target.value)}
              placeholder="متن نامه یا قرارداد را اینجا بچسبانید..."
              aria-label="متن نامه یا قرارداد برای استخراج"
              className="h-40 w-full resize-none rounded-xl border border-brand-900/12 bg-[color:var(--gg-card)] px-3 py-2.5 text-sm text-brand-900 placeholder-brand-900/35 focus:border-gold-500/60 focus:outline-none focus:ring-2 focus:ring-gold-500/20 dark:border-brand-300/15 dark:bg-brand-950/40 dark:text-cream-50"
            />
            <Button onClick={() => void extract()} loading={extracting} icon={<Sparkles size={16} />} disabled={!extractText.trim() || offline}>
              استخراج اطلاعات
            </Button>
            {offline && <p className="text-[11px] leading-5 text-orange-700 dark:text-orange-300">برای این قابلیت، کلید سرویس هوش مصنوعی باید در سرور تنظیم شود.</p>}
          </div>
          <div className="rounded-xl border border-brand-900/8 p-3 dark:border-brand-300/10">
            {extractResult ? (
              <div className="space-y-2 text-xs text-brand-900/75 dark:text-brand-300">
                {extractResult.summary && <p><span className="font-bold text-brand-900 dark:text-cream-50">خلاصه: </span>{extractResult.summary}</p>}
                {extractResult.amount && <p><span className="font-bold text-brand-900 dark:text-cream-50">مبلغ: </span>{extractResult.amount}</p>}
                {extractResult.deadline && <p><span className="font-bold text-brand-900 dark:text-cream-50">مهلت: </span>{extractResult.deadline}</p>}
                {extractResult.parties?.length ? <p><span className="font-bold text-brand-900 dark:text-cream-50">طرف‌ها: </span>{extractResult.parties.join('، ')}</p> : null}
                {extractResult.obligations?.length ? <p><span className="font-bold text-brand-900 dark:text-cream-50">تعهدها: </span>{extractResult.obligations.join('، ')}</p> : null}
                {extractResult.risks?.length ? <p><span className="font-bold text-brand-900 dark:text-cream-50">ریسک‌ها: </span>{extractResult.risks.join('، ')}</p> : null}
                {extractResult.actionItems?.length ? <p><span className="font-bold text-brand-900 dark:text-cream-50">اقدام‌ها: </span>{extractResult.actionItems.join('، ')}</p> : null}
              </div>
            ) : (
              <p className="text-xs leading-6 text-brand-900/50 dark:text-brand-300">
                نتیجهٔ استخراج اینجا نمایش داده می‌شود. فقط اطلاعاتی که در متن آمده باشد برگردانده می‌شود و چیزی ساخته نمی‌شود.
              </p>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}
