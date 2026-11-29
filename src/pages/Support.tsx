import { useState } from 'react';
import { usePersistedState } from '../lib/ui';
import { supportTickets as mockTickets } from '../data/mockData';
import type { SupportTicket, Priority } from '../types';
import { StatusBadge, PriorityBadge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { Modal, Field, inputClass, primaryButtonClass, secondaryButtonClass } from '../components/ui/Modal';
import { useApp } from '../context/AppContext';
import { Plus } from 'lucide-react';

const categories: { value: SupportTicket['category']; label: string }[] = [
  { value: 'hardware', label: 'سخت‌افزار' },
  { value: 'software', label: 'نرم‌افزار' },
  { value: 'network', label: 'شبکه' },
  { value: 'printer', label: 'پرینتر' },
  { value: 'other', label: 'سایر' },
];

interface TicketForm {
  title: string;
  requester: string;
  category: SupportTicket['category'];
  priority: Priority;
  assignee: string;
}

const emptyForm: TicketForm = {
  title: '',
  requester: '',
  category: 'hardware',
  priority: 'medium',
  assignee: '',
};

export function Support() {
  const { selectedFactory } = useApp();
  const [list, setList] = usePersistedState<SupportTicket[]>('gg_support_v1', mockTickets);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<TicketForm>(emptyForm);

  const filtered = list.filter(t => selectedFactory === 'all' || t.factoryId === selectedFactory);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const ticket: SupportTicket = {
      id: `it-${Date.now()}`,
      number: `IT-${String(list.length + 1).padStart(3, '0')}`,
      title: form.title.trim(),
      requester: form.requester.trim() || '-',
      factoryId: selectedFactory === 'all' ? 'golden' : selectedFactory,
      category: form.category,
      priority: form.priority,
      status: 'open',
      assignee: form.assignee.trim() || 'بدون تکنسین',
      createdAt: new Date().toLocaleDateString('fa-IR'),
    };
    setList(prev => [ticket, ...prev]);
    setForm(emptyForm);
    setOpen(false);
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">پشتیبانی IT</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">مدیریت تیکت‌ها، خرابی‌ها و درخواست‌های فناوری اطلاعات</p>
        </div>
        <button
          onClick={() => setOpen(true)}
          className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-l from-emerald-600 to-emerald-500 text-white rounded-xl shadow-lg shadow-emerald-500/25 hover:shadow-emerald-500/40 transition-all text-sm font-medium"
        >
          <Plus size={18} />
          تیکت جدید
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="text-center"><p className="text-3xl font-bold text-blue-600">{filtered.filter(t => t.status === 'open').length}</p><p className="text-sm text-slate-500 mt-1">باز</p></Card>
        <Card className="text-center"><p className="text-3xl font-bold text-orange-600">{filtered.filter(t => t.status === 'in-progress').length}</p><p className="text-sm text-slate-500 mt-1">در حال انجام</p></Card>
        <Card className="text-center"><p className="text-3xl font-bold text-emerald-600">{filtered.filter(t => t.status === 'resolved').length}</p><p className="text-sm text-slate-500 mt-1">حل شده</p></Card>
        <Card className="text-center"><p className="text-3xl font-bold text-slate-600">{filtered.length}</p><p className="text-sm text-slate-500 mt-1">کل تیکت‌ها</p></Card>
      </div>

      <Card title="تیکت‌های پشتیبانی" subtitle="درخواست‌های فناوری اطلاعات">
        <div className="overflow-x-auto -mx-6">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-700/50">
                <th className="text-right py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">شماره</th>
                <th className="text-right py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">عنوان</th>
                <th className="text-right py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">درخواست‌کننده</th>
                <th className="text-right py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">دسته</th>
                <th className="text-right py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">اولویت</th>
                <th className="text-right py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">وضعیت</th>
                <th className="text-right py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">تکنسین</th>
                <th className="text-right py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">تاریخ</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((t) => (
                <tr key={t.id} className="border-b border-slate-50 dark:border-slate-700/30 hover:bg-slate-50 dark:hover:bg-slate-700/20">
                  <td className="py-3 px-4 font-medium text-emerald-600 dark:text-emerald-400">{t.number}</td>
                  <td className="py-3 px-4 text-slate-800 dark:text-slate-200">{t.title}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{t.requester}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                    {categories.find(c => c.value === t.category)?.label ?? 'سایر'}
                  </td>
                  <td className="py-3 px-4"><PriorityBadge priority={t.priority} /></td>
                  <td className="py-3 px-4"><StatusBadge status={t.status} /></td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{t.assignee}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{t.createdAt}</td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">تیکتی برای این مجموعه ثبت نشده است.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={open} title="تیکت پشتیبانی جدید" subtitle="مشکل یا درخواست خود را ثبت کنید" onClose={() => setOpen(false)}>
        <form onSubmit={submit} className="space-y-4">
          <Field label="عنوان مشکل">
            <input type="text" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputClass} placeholder="مثلاً خرابی پرینتر طبقه دوم" required />
          </Field>
          <Field label="درخواست‌کننده">
            <input type="text" value={form.requester} onChange={(e) => setForm({ ...form, requester: e.target.value })} className={inputClass} placeholder="نام شما" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="دسته‌بندی">
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as SupportTicket['category'] })} className={inputClass}>
                {categories.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </Field>
            <Field label="اولویت">
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as Priority })} className={inputClass}>
                <option value="low">پایین</option>
                <option value="medium">متوسط</option>
                <option value="high">بالا</option>
                <option value="urgent">فوری</option>
              </select>
            </Field>
          </div>
          <Field label="تکنسین مسئول (اختیاری)">
            <input type="text" value={form.assignee} onChange={(e) => setForm({ ...form, assignee: e.target.value })} className={inputClass} placeholder="نام تکنسین" />
          </Field>
          <div className="flex items-center gap-3 pt-2">
            <button type="submit" className={`${primaryButtonClass} flex-1`}>ثبت تیکت</button>
            <button type="button" onClick={() => setOpen(false)} className={secondaryButtonClass}>انصراف</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
