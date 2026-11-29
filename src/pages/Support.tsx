import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { usePersistedState, faNum } from '../lib/ui';
import { supportTickets as mockTickets } from '../data/mockData';
import type { SupportTicket, Priority } from '../types';
import { StatusBadge, PriorityBadge } from '../components/ui/Badge';
import { Card, EmptyState, StatCard } from '../components/ui/Card';
import { Drawer, Modal, Field, inputClass, primaryButtonClass, secondaryButtonClass } from '../components/ui/Modal';
import { useApp } from '../context/AppContext';
import { Plus, Search, Pencil, Trash2, History, LifeBuoy, Headphones } from 'lucide-react';

const categories: { value: SupportTicket['category']; label: string }[] = [
  { value: 'hardware', label: 'سخت‌افزار' },
  { value: 'software', label: 'نرم‌افزار' },
  { value: 'network', label: 'شبکه' },
  { value: 'printer', label: 'پرینتر' },
  { value: 'other', label: 'سایر' },
];

const STATUSES: { value: SupportTicket['status']; label: string }[] = [
  { value: 'open', label: 'باز' },
  { value: 'in-progress', label: 'در حال انجام' },
  { value: 'resolved', label: 'حل شده' },
  { value: 'closed', label: 'بسته' },
];

interface TicketForm {
  title: string;
  requester: string;
  category: SupportTicket['category'];
  priority: Priority;
  assignee: string;
  status: SupportTicket['status'];
}

const emptyForm: TicketForm = { title: '', requester: '', category: 'hardware', priority: 'medium', assignee: '', status: 'open' };

export function Support() {
  const { selectedFactory } = useApp();
  const [list, setList] = usePersistedState<SupportTicket[]>('gg_support_v1', mockTickets);
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [detail, setDetail] = useState<SupportTicket | null>(null);
  const [form, setForm] = useState<TicketForm>(emptyForm);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | SupportTicket['status']>('all');
  const [toast, setToast] = useState<{ text: string; tone: 'ok' | 'error' } | null>(null);

  const notify = (text: string, tone: 'ok' | 'error' = 'ok') => {
    setToast({ text, tone });
    window.setTimeout(() => setToast(null), 3500);
  };

  const scoped = list.filter((ticket) => selectedFactory === 'all' || ticket.factoryId === selectedFactory);

  const filtered = useMemo(() => {
    const term = query.trim();
    return scoped.filter((ticket) => {
      if (statusFilter !== 'all' && ticket.status !== statusFilter) return false;
      if (!term) return true;
      return [ticket.number, ticket.title, ticket.requester, ticket.assignee].some((value) => String(value ?? '').includes(term));
    });
  }, [scoped, statusFilter, query]);

  const openCreate = () => {
    setEditId(null);
    setForm(emptyForm);
    setOpen(true);
  };

  const openEdit = (ticket: SupportTicket) => {
    setEditId(ticket.id);
    setForm({
      title: ticket.title,
      requester: ticket.requester,
      category: ticket.category,
      priority: ticket.priority,
      assignee: ticket.assignee,
      status: ticket.status,
    });
    setDetail(null);
    setOpen(true);
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.title.trim()) {
      notify('عنوان مشکل الزامی است.', 'error');
      return;
    }
    if (editId) {
      setList((prev) => prev.map((ticket) => (ticket.id === editId
        ? { ...ticket, title: form.title.trim(), requester: form.requester.trim() || '-', category: form.category, priority: form.priority, assignee: form.assignee.trim() || 'بدون تکنسین', status: form.status }
        : ticket)));
      notify(`${form.status === 'resolved' ? 'تیکت حل شد و' : 'تیکت'} ویرایش ثبت شد.`);
    } else {
      const ticket: SupportTicket = {
        id: `it-${Date.now()}`,
        number: `IT-${String(list.length + 1).padStart(3, '0')}`,
        title: form.title.trim(),
        requester: form.requester.trim() || '-',
        factoryId: selectedFactory === 'all' ? 'golden' : selectedFactory,
        category: form.category,
        priority: form.priority,
        status: form.status,
        assignee: form.assignee.trim() || 'بدون تکنسین',
        createdAt: new Date().toLocaleDateString('fa-IR'),
      };
      setList((prev) => [ticket, ...prev]);
      notify(`تیکت ${ticket.number} ثبت شد.`);
    }
    setForm(emptyForm);
    setEditId(null);
    setOpen(false);
  };

  const changeStatus = (ticket: SupportTicket, status: SupportTicket['status']) => {
    setList((prev) => prev.map((item) => (item.id === ticket.id ? { ...item, status } : item)));
    if (detail?.id === ticket.id) setDetail({ ...detail, status });
    notify(`وضعیت تیکت ${ticket.number} به «${STATUSES.find((item) => item.value === status)?.label}» تغییر کرد.`);
  };

  const remove = (ticket: SupportTicket) => {
    if (!window.confirm(`تیکت ${ticket.number} حذف شود؟`)) return;
    setList((prev) => prev.filter((item) => item.id !== ticket.id));
    setDetail(null);
    notify('تیکت حذف شد.');
  };

  return (
    <div className="animate-fadeIn space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-brand-900 sm:text-2xl dark:text-cream-50">پشتیبانی IT</h1>
          <p className="mt-1 text-xs text-brand-900/55 sm:text-sm dark:text-brand-300">مدیریت تیکت‌ها، خرابی‌ها و درخواست‌های فناوری اطلاعات</p>
        </div>
        <button onClick={openCreate} className={primaryButtonClass}><Plus size={17} /> تیکت جدید</button>
      </div>

      {toast && (
        <div role={toast.tone === 'ok' ? 'status' : 'alert'} className={`rounded-xl border px-4 py-2.5 text-sm ${toast.tone === 'ok' ? 'border-brand-600/25 bg-brand-600/8 text-brand-800 dark:text-brand-300' : 'border-red-500/25 bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300'}`}>
          {toast.text}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard title="تیکت باز" value={faNum(scoped.filter((ticket) => ticket.status === 'open').length)} icon={<LifeBuoy size={20} />} color="blue" />
        <StatCard title="در حال انجام" value={faNum(scoped.filter((ticket) => ticket.status === 'in-progress').length)} icon={<Headphones size={20} />} color="gold" />
        <StatCard title="حل شده" value={faNum(scoped.filter((ticket) => ticket.status === 'resolved').length)} icon={<LifeBuoy size={20} />} color="emerald" />
        <StatCard title="کل تیکت‌ها" value={faNum(scoped.length)} icon={<LifeBuoy size={20} />} color="brand" />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-52 flex-1">
          <Search size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-brand-900/35" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} aria-label="جست‌وجوی تیکت‌ها" placeholder="جست‌وجو در شماره، عنوان، درخواست‌کننده و تکنسین..." className={`${inputClass} pr-9`} />
        </div>
        <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)} aria-label="فیلتر وضعیت" className={`${inputClass} w-auto`}>
          <option value="all">همه وضعیت‌ها</option>
          {STATUSES.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}
        </select>
      </div>

      <Card title="تیکت‌های پشتیبانی" subtitle={`${faNum(filtered.length)} مورد از ${faNum(scoped.length)} تیکت`} padded={false}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-brand-900/8 text-xs text-brand-900/55 dark:border-brand-300/10 dark:text-brand-300">
                {['شماره', 'عنوان', 'درخواست‌کننده', 'دسته', 'اولویت', 'وضعیت', 'تکنسین', 'تاریخ', 'عملیات'].map((header) => (
                  <th key={header} className="whitespace-nowrap px-3 py-3 text-right font-semibold">{header}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((ticket) => (
                <tr key={ticket.id} className="border-b border-brand-900/5 transition-colors hover:bg-cream-50 dark:border-brand-300/5 dark:hover:bg-brand-300/5">
                  <td className="whitespace-nowrap px-3 py-2.5 text-xs font-bold text-gold-700 dark:text-gold-300">{ticket.number}</td>
                  <td className="px-3 py-2.5">
                    <button onClick={() => setDetail(ticket)} className="text-right text-xs font-semibold text-brand-900 hover:text-gold-700 dark:text-cream-50">{ticket.title}</button>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-xs text-brand-900/70 dark:text-brand-300">{ticket.requester}</td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-xs text-brand-900/70 dark:text-brand-300">{categories.find((category) => category.value === ticket.category)?.label ?? 'سایر'}</td>
                  <td className="px-3 py-2.5"><PriorityBadge priority={ticket.priority} /></td>
                  <td className="px-3 py-2.5"><StatusBadge status={ticket.status} /></td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-xs text-brand-900/70 dark:text-brand-300">{ticket.assignee}</td>
                  <td className="tabular whitespace-nowrap px-3 py-2.5 text-xs text-brand-900/50 dark:text-brand-300">{ticket.createdAt}</td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-1">
                      <button onClick={() => openEdit(ticket)} aria-label="ویرایش" title="ویرایش" className="rounded-lg p-1.5 text-brand-700/70 hover:bg-brand-900/6 dark:text-brand-300"><Pencil size={14} /></button>
                      <button onClick={() => remove(ticket)} aria-label="حذف" title="حذف" className="rounded-lg p-1.5 text-brand-700/70 hover:bg-red-50 hover:text-red-600 dark:text-brand-300"><Trash2 size={14} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && <EmptyState icon={<LifeBuoy size={22} />} title="تیکتی یافت نشد" description="عبارت جست‌وجو یا فیلتر وضعیت را تغییر دهید." />}
        </div>
      </Card>

      <Drawer open={!!detail} title={detail ? `تیکت ${detail.number}` : 'جزئیات تیکت'} subtitle="اطلاعات و گردش وضعیت" onClose={() => setDetail(null)}>
        {detail && (
          <div className="space-y-4">
            <div>
              <h3 className="text-sm font-bold text-brand-900 dark:text-cream-50">{detail.title}</h3>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <StatusBadge status={detail.status} />
                <PriorityBadge priority={detail.priority} />
                <span className="text-[11px] text-brand-900/50 dark:text-brand-300">{categories.find((category) => category.value === detail.category)?.label}</span>
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-2 text-xs">
              {[['درخواست‌کننده', detail.requester], ['تکنسین', detail.assignee], ['کارخانه', detail.factoryId], ['تاریخ ثبت', detail.createdAt], ['شناسه', detail.id]].map(([label, value]) => (
                <div key={String(label)} className="rounded-xl bg-brand-900/4 p-2.5 dark:bg-brand-300/8">
                  <dt className="text-[10px] text-brand-900/45 dark:text-brand-300">{label}</dt>
                  <dd className="mt-0.5 break-all font-semibold text-brand-900 dark:text-cream-50">{value || '—'}</dd>
                </div>
              ))}
            </dl>
            <div>
              <p className="mb-1.5 text-xs font-semibold text-brand-900/70 dark:text-brand-300">گردش وضعیت</p>
              <div className="flex flex-wrap gap-1.5">
                {STATUSES.map((status) => (
                  <button
                    key={status.value}
                    onClick={() => changeStatus(detail, status.value)}
                    disabled={detail.status === status.value}
                    className="rounded-lg border border-brand-900/12 px-2.5 py-1 text-[11px] font-medium text-brand-900 transition-colors hover:border-gold-500/50 disabled:opacity-40 dark:border-brand-300/15 dark:text-brand-300"
                  >
                    {status.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 border-t border-brand-900/8 pt-3 dark:border-brand-300/10">
              <button onClick={() => openEdit(detail)} className={primaryButtonClass}><Pencil size={15} /> ویرایش</button>
              <Link to="/audit" className={`${secondaryButtonClass} gap-1.5`}><History size={15} /> تاریخچه رویدادها</Link>
              <button onClick={() => remove(detail)} className="rounded-xl border border-red-500/25 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10"><Trash2 size={14} /></button>
            </div>
          </div>
        )}
      </Drawer>

      <Modal open={open} title={editId ? 'ویرایش تیکت' : 'تیکت پشتیبانی جدید'} subtitle="مشکل یا درخواست خود را ثبت کنید" onClose={() => setOpen(false)}>
        <form onSubmit={submit} className="space-y-4">
          <Field label="عنوان مشکل" required>
            <input type="text" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} className={inputClass} placeholder="مثلاً خرابی پرینتر طبقه دوم" required />
          </Field>
          <Field label="درخواست‌کننده">
            <input type="text" value={form.requester} onChange={(event) => setForm({ ...form, requester: event.target.value })} className={inputClass} placeholder="نام درخواست‌کننده" />
          </Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="دسته‌بندی">
              <select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value as SupportTicket['category'] })} className={inputClass}>
                {categories.map((category) => <option key={category.value} value={category.value}>{category.label}</option>)}
              </select>
            </Field>
            <Field label="اولویت">
              <select value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value as Priority })} className={inputClass}>
                <option value="low">پایین</option>
                <option value="medium">متوسط</option>
                <option value="high">بالا</option>
                <option value="urgent">فوری</option>
              </select>
            </Field>
            <Field label="تکنسین مسئول">
              <input type="text" value={form.assignee} onChange={(event) => setForm({ ...form, assignee: event.target.value })} className={inputClass} placeholder="نام تکنسین" />
            </Field>
            <Field label="وضعیت">
              <select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as SupportTicket['status'] })} className={inputClass}>
                {STATUSES.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}
              </select>
            </Field>
          </div>
          <div className="flex items-center gap-3 pt-1">
            <button type="submit" className={`${primaryButtonClass} flex-1`}>{editId ? 'ذخیره تغییرات' : 'ثبت تیکت'}</button>
            <button type="button" onClick={() => setOpen(false)} className={secondaryButtonClass}>انصراف</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
