import { useState } from 'react';
import { letters as mockLetters } from '../data/mockData';
import type { Letter, LetterStatus, Priority } from '../types';
import { StatusBadge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { Modal, Field, inputClass, primaryButtonClass, secondaryButtonClass } from '../components/ui/Modal';
import { usePersistedState, faNum, todayFa, printHtml, nextLetterNumber } from '../lib/ui';
import { Plus, Send, Archive, Printer, Search } from 'lucide-react';

const DEPARTMENTS = ['مدیریت مرکزی', 'مدیر کارخانه', 'واحد مالی', 'واحد بازرگانی', 'واحد منابع انسانی', 'واحد فنی', 'واحد حقوقی', 'واحد IT'];

export function Secretariat() {
  const [list, setList] = usePersistedState<Letter[]>('gg_letters_v1', mockLetters);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [referTarget, setReferTarget] = useState<Letter | null>(null);
  const [referTo, setReferTo] = useState(DEPARTMENTS[0]);
  const [toast, setToast] = useState('');
  const [form, setForm] = useState({ subject: '', sender: '', recipient: '', priority: 'medium' as Priority });

  const notify = (m: string) => {
    setToast(m);
    window.setTimeout(() => setToast(''), 3200);
  };

  const filtered = list.filter((l) => !search || l.subject.includes(search) || l.number.includes(search) || l.sender.includes(search));

  const register = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.subject.trim()) return;
    const letter: Letter = {
      id: `l-${Date.now()}`,
      number: nextLetterNumber(list.map((l) => l.number)),
      date: todayFa(),
      subject: form.subject.trim(),
      sender: form.sender.trim() || '-',
      recipient: form.recipient.trim() || '-',
      cc: [],
      factoryId: 'golden',
      department: 'دبیرخانه',
      type: 'incoming',
      priority: form.priority,
      confidentiality: 'internal',
      status: 'pending',
      description: 'ثبت‌شده در دبیرخانه',
      attachments: 0,
      assignee: '-',
      deadline: '-',
      createdAt: todayFa(),
    };
    setList((prev) => [letter, ...prev]);
    notify(`نامه با شماره ${letter.number} در دبیرخانه ثبت شد.`);
    setForm({ subject: '', sender: '', recipient: '', priority: 'medium' });
    setOpen(false);
  };

  const refer = () => {
    if (!referTarget) return;
    setList((prev) => prev.map((l) => (l.id === referTarget.id ? { ...l, department: referTo, assignee: referTo, status: 'in-review' as LetterStatus } : l)));
    notify(`نامه ${referTarget.number} به «${referTo}» ارجاع شد.`);
    setReferTarget(null);
  };

  const archive = (l: Letter) => {
    setList((prev) => prev.map((x) => (x.id === l.id ? { ...x, status: 'archived' as LetterStatus } : x)));
    notify(`نامه ${l.number} بایگانی شد.`);
  };

  const printRegister = () =>
    printHtml(
      'دفتر اندیکاتور',
      `<h1>دفتر اندیکاتور دبیرخانه</h1>
       <table><thead><tr><th>شماره</th><th>تاریخ</th><th>موضوع</th><th>فرستنده</th><th>گیرنده</th><th>ارجاع به</th></tr></thead>
       <tbody>${filtered.map((l) => `<tr><td>${l.number}</td><td>${l.date}</td><td>${l.subject}</td><td>${l.sender}</td><td>${l.recipient}</td><td>${l.assignee}</td></tr>`).join('')}</tbody></table>`,
    );

  const todayIncoming = list.filter((l) => l.type === 'incoming').length;
  const todayOutgoing = list.filter((l) => l.type === 'outgoing').length;
  const pendingReferral = list.filter((l) => l.status === 'pending' && l.assignee === '-').length;
  const lastNumber = list.length ? list[0].number : '—';

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">دبیرخانه و اندیکاتور</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">مدیریت دبیرخانه، شماره‌گذاری و ثبت نامه‌ها</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={printRegister} className="flex items-center gap-2 px-4 py-2.5 bg-[color:var(--gg-card)] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-600 dark:text-slate-300"><Printer size={16} /> چاپ دفتر</button>
          <button onClick={() => setOpen(true)} className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-l from-emerald-600 to-emerald-500 text-white rounded-xl shadow-lg text-sm font-medium">
            <Plus size={18} /> ثبت نامه وارده
          </button>
        </div>
      </div>

      {toast && <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/20 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">{toast}</div>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="text-center"><p className="text-3xl font-bold text-blue-600">{faNum(todayIncoming)}</p><p className="text-sm text-slate-500 mt-1">نامه وارده</p></Card>
        <Card className="text-center"><p className="text-3xl font-bold text-emerald-600">{faNum(todayOutgoing)}</p><p className="text-sm text-slate-500 mt-1">نامه صادره</p></Card>
        <Card className="text-center"><p className="text-3xl font-bold text-orange-600">{faNum(pendingReferral)}</p><p className="text-sm text-slate-500 mt-1">در انتظار ارجاع</p></Card>
        <Card className="text-center"><p className="text-3xl font-bold text-slate-600">{lastNumber}</p><p className="text-sm text-slate-500 mt-1">آخرین شماره</p></Card>
      </div>

      <div className="relative max-w-md">
        <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="جستجو در اندیکاتور..." className="w-full pr-9 pl-3 py-2.5 rounded-xl bg-[color:var(--gg-card)] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30" />
      </div>

      <Card title="آخرین نامه‌های ثبت‌شده" subtitle="نامه‌های وارده و صادره">
        <div className="overflow-x-auto -mx-6">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-700/50">
                {['شماره اندیکاتور', 'تاریخ', 'موضوع', 'فرستنده', 'گیرنده', 'ارجاع به', 'وضعیت', 'عملیات'].map((h) => (
                  <th key={h} className="text-right py-3 px-4 font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((l) => (
                <tr key={l.id} className="border-b border-slate-50 dark:border-slate-700/30 hover:bg-slate-50 dark:hover:bg-slate-700/20">
                  <td className="py-3 px-4 font-medium text-emerald-600 dark:text-emerald-400 whitespace-nowrap">{l.number}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">{l.date}</td>
                  <td className="py-3 px-4 text-slate-800 dark:text-slate-200 max-w-56 truncate">{l.subject}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{l.sender}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{l.recipient}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">{l.assignee}</td>
                  <td className="py-3 px-4"><StatusBadge status={l.status} /></td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-1">
                      <button onClick={() => { setReferTarget(l); setReferTo(DEPARTMENTS[0]); }} title="ارجاع" className="p-1.5 rounded-lg hover:bg-blue-50 text-slate-500 hover:text-blue-600"><Send size={16} /></button>
                      <button onClick={() => archive(l)} title="بایگانی" className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 hover:text-slate-700"><Archive size={16} /></button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && <tr><td colSpan={8} className="py-8 text-center text-sm text-slate-500">نامه‌ای یافت نشد.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={open} title="ثبت نامه وارده" subtitle="شماره اندیکاتور خودکار تعیین می‌شود" onClose={() => setOpen(false)}>
        <form onSubmit={register} className="space-y-4">
          <Field label="موضوع نامه">
            <input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className={inputClass} required placeholder="موضوع نامه وارده" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="فرستنده">
              <input value={form.sender} onChange={(e) => setForm({ ...form, sender: e.target.value })} className={inputClass} placeholder="سازمان فرستنده" />
            </Field>
            <Field label="گیرنده">
              <input value={form.recipient} onChange={(e) => setForm({ ...form, recipient: e.target.value })} className={inputClass} placeholder="مدیریت مرکزی" />
            </Field>
          </div>
          <Field label="اولویت">
            <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as Priority })} className={inputClass}>
              <option value="low">پایین</option>
              <option value="medium">متوسط</option>
              <option value="high">بالا</option>
              <option value="urgent">فوری</option>
            </select>
          </Field>
          <div className="flex items-center gap-3">
            <button type="submit" className={`${primaryButtonClass} flex-1`}>ثبت و شماره‌گذاری</button>
            <button type="button" onClick={() => setOpen(false)} className={secondaryButtonClass}>انصراف</button>
          </div>
        </form>
      </Modal>

      <Modal open={referTarget !== null} title="ارجاع نامه" subtitle={referTarget ? `${referTarget.number} — ${referTarget.subject}` : ''} onClose={() => setReferTarget(null)}>
        <div className="space-y-4">
          <Field label="ارجاع به واحد">
            <select value={referTo} onChange={(e) => setReferTo(e.target.value)} className={inputClass}>
              {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </Field>
          <div className="flex items-center gap-3">
            <button onClick={refer} className={`${primaryButtonClass} flex-1`}>ثبت ارجاع</button>
            <button onClick={() => setReferTarget(null)} className={secondaryButtonClass}>انصراف</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
