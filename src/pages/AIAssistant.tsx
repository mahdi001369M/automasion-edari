import { Card } from '../components/ui/Card';
import { Brain, Send, Sparkles, FileText, Mail, Calendar } from 'lucide-react';
import { useState } from 'react';
import { letters, tasks, meetings, contracts, employees, supportTickets, purchaseRequests } from '../data/mockData';

const fa = (n: number) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);

function buildAnswer(q: string): string {
  const text = q.trim();

  if (/نامه|مکاتبه/.test(text)) {
    const pending = letters.filter((l) => l.status === 'pending').length;
    const latest = letters.slice(0, 3).map((l) => `• ${l.number} — ${l.subject}`).join('\n');
    return `در سامانه ${fa(letters.length)} نامه ثبت شده است؛ ${fa(pending)} نامه در انتظار بررسی است.\nآخرین نامه‌ها:\n${latest}`;
  }

  if (/وظیفه|وظایف|کارها/.test(text)) {
    const byStatus = (s: string) => tasks.filter((t) => t.status === s).length;
    const urgent = tasks.filter((t) => t.priority === 'urgent' || t.priority === 'high').slice(0, 4).map((t) => `• ${t.title} (مهلت ${t.deadline})`).join('\n');
    return `وضعیت وظایف: در انتظار ${fa(tasks.filter((t) => t.status === 'todo').length)} | در حال انجام ${fa(byStatus('in-progress'))} | در بررسی ${fa(byStatus('review'))} | انجام‌شده ${fa(byStatus('done'))}.\nوظایف مهم:\n${urgent || '—'}`;
  }

  if (/قرارداد|حقوقی/.test(text)) {
    const expiring = contracts.filter((c) => c.status === 'expiring');
    return expiring.length
      ? `${fa(expiring.length)} قرارداد نزدیک پایان است:\n${expiring.map((c) => `• ${c.number} — ${c.counterparty} (پایان ${c.endDate})`).join('\n')}`
      : 'در حال حاضر هیچ قراردادی در آستانه پایان نیست.';
  }

  if (/جلسه|مصوبه|مصوبات/.test(text)) {
    const pending = meetings.flatMap((m) => m.resolutions.filter((r) => r.status !== 'completed').map((r) => `• ${r.text} — مسئول: ${r.assignee} (مهلت ${r.deadline})`));
    return `در سامانه ${fa(meetings.length)} جلسه ثبت شده است.\nمصوبات انجام‌نشده (${fa(pending.length)} مورد):\n${pending.slice(0, 5).join('\n') || '—'}`;
  }

  if (/کارمند|پرسنل|منابع انسانی/.test(text)) {
    return `تعداد کارکنان ثبت‌شده: ${fa(employees.length)} نفر.\nفعال: ${fa(employees.filter((e) => e.status === 'active').length)} | مرخصی: ${fa(employees.filter((e) => e.status === 'on-leave').length)} | غیرفعال: ${fa(employees.filter((e) => e.status === 'inactive').length)}`;
  }

  if (/خرید|تأمین/.test(text)) {
    return `${fa(purchaseRequests.length)} درخواست خرید ثبت شده که ${fa(purchaseRequests.filter((p) => p.status === 'pending').length)} مورد در انتظار تأیید است.`;
  }

  if (/پشتیبانی|تیکت/.test(text)) {
    return `${fa(supportTickets.length)} تیکت پشتیبانی ثبت شده؛ ${fa(supportTickets.filter((t) => t.status === 'open').length)} تیکت باز است.`;
  }

  if (/فوری|عقب‌افتاده|تأخیر/.test(text)) {
    const urgent = tasks.filter((t) => t.priority === 'urgent' && t.status !== 'done');
    return urgent.length ? `وظایف فوری:\n${urgent.map((t) => `• ${t.title} — ${t.assignee} (مهلت ${t.deadline})`).join('\n')}` : 'وظیفه فوری بازی وجود ندارد.';
  }

  if (/گزارش|عملکرد|خلاصه/.test(text)) {
    return `خلاصه وضعیت گروه:\n• نامه‌ها: ${fa(letters.length)} (${fa(letters.filter((l) => l.status === 'pending').length)} در انتظار)\n• وظایف فعال: ${fa(tasks.filter((t) => t.status !== 'done').length)}\n• جلسات: ${fa(meetings.length)}\n• قراردادهای فعال: ${fa(contracts.filter((c) => c.status === 'active').length)}\n• درخواست‌های خرید باز: ${fa(purchaseRequests.filter((p) => p.status === 'pending').length)}`;
  }

  return 'می‌توانم درباره نامه‌ها، وظایف، جلسات و مصوبات، قراردادها، کارکنان، خرید و تیکت‌های پشتیبانی خلاصه و تحلیل بدهم. مثلاً بپرسید: «نامه‌های امروز را خلاصه کن» یا «قراردادهای نزدیک پایان را نشان بده».';
}

export function AIAssistant() {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([
    { role: 'assistant', text: 'سلام! من دستیار هوش مصنوعی گروه کارخانه‌های طلایی و بامزه هستم. چگونه می‌توانم کمک کنم؟' },
  ]);

  const suggestions = [
    'خلاصه نامه‌های امروز را بده',
    'مصوبات عقب‌افتاده را نشان بده',
    'گزارش عملکرد ماهانه تهیه کن',
    'وظایف فوری را لیست کن',
    'قراردادهای نزدیک به پایان را نشان بده',
  ];

  const handleSend = () => {
    if (!input.trim()) return;
    const question = input;
    setMessages(prev => [...prev, { role: 'user', text: question }]);
    setInput('');
    setTimeout(() => {
      setMessages(prev => [...prev, { role: 'assistant', text: buildAnswer(question) }]);
    }, 500);
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <div>
        <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">دستیار هوش مصنوعی سازمانی</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">خلاصه‌سازی، تحلیل و پاسخ به پرسش‌های مدیریتی</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Card title="گفتگو با دستیار هوشمند" className="h-[500px] flex flex-col">
            <div className="flex-1 overflow-y-auto space-y-4 mb-4">
              {messages.map((m, i) => (
                <div key={i} className={`flex ${m.role === 'user' ? 'justify-start' : 'justify-end'}`}>
                  <div className={`max-w-[80%] px-4 py-3 rounded-2xl text-sm ${
                    m.role === 'user'
                      ? 'bg-emerald-600 text-white rounded-br-sm'
                      : 'bg-slate-100 dark:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-bl-sm'
                  }`}>
                    {m.role === 'assistant' && <Brain size={14} className="inline ml-2 text-emerald-500" />}
                    {m.text}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-2 border-t border-slate-100 dark:border-slate-700/50 pt-4">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                placeholder="پرسش خود را بنویسید..."
                className="flex-1 px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-700 border-none text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
              <button onClick={handleSend} className="p-2.5 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 transition-colors">
                <Send size={18} />
              </button>
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          <Card title="قابلیت‌ها">
            <div className="space-y-3">
              {[
                { icon: FileText, label: 'خلاصه‌سازی نامه‌ها' },
                { icon: Mail, label: 'تهیه پیش‌نویس پاسخ' },
                { icon: Calendar, label: 'استخراج وظایف از صورت‌جلسات' },
                { icon: Sparkles, label: 'تحلیل روند مکاتبات' },
                { icon: Brain, label: 'پاسخ به پرسش‌های مدیریتی' },
              ].map((cap, i) => (
                <div key={i} className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-700/30">
                  <cap.icon size={18} className="text-emerald-600" />
                  <span className="text-sm text-slate-700 dark:text-slate-300">{cap.label}</span>
                </div>
              ))}
            </div>
          </Card>

          <Card title="پیشنهادات">
            <div className="space-y-2">
              {suggestions.map((s, i) => (
                <button
                  key={i}
                  onClick={() => {
                    setMessages(prev => [...prev, { role: 'user', text: s }, { role: 'assistant', text: buildAnswer(s) }]);
                  }}
                  className="w-full text-right px-3 py-2.5 rounded-xl text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/50 transition-colors border border-slate-200 dark:border-slate-700"
                >
                  {s}
                </button>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}