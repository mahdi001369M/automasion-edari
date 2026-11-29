import { useState } from 'react';
import { purchaseRequests as mockRequests, factories } from '../data/mockData';
import type { PurchaseRequest, Priority, FactoryId } from '../types';
import { StatusBadge, PriorityBadge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { Modal, Field, inputClass, primaryButtonClass, secondaryButtonClass } from '../components/ui/Modal';
import { usePersistedState, faNum, todayFa, exportCsv, printHtml } from '../lib/ui';
import { Plus, Check, X, Play, Trash2, Search, Download, Printer } from 'lucide-react';

const emptyForm = {
  requester: '',
  department: '',
  description: '',
  quantity: '1',
  estimatedCost: '',
  priority: 'medium' as Priority,
  factoryId: 'golden' as FactoryId,
};

const statusLabels: Record<string, string> = {
  pending: 'در انتظار',
  approved: 'تأیید شده',
  rejected: 'رد شده',
  'in-progress': 'در حال انجام',
  completed: 'تکمیل شده',
};

export function Procurement() {
  const [requests, setRequests] = usePersistedState<PurchaseRequest[]>('gg_purchases_v1', mockRequests);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ ...emptyForm });
  const [deleteTarget, setDeleteTarget] = useState<PurchaseRequest | null>(null);
  const [toast, setToast] = useState('');

  const notify = (m: string) => {
    setToast(m);
    window.setTimeout(() => setToast(''), 3200);
  };

  const filtered = requests.filter((r) => {
    if (statusFilter !== 'all' && r.status !== statusFilter) return false;
    if (search && !r.requester.includes(search) && !r.description.includes(search) && !r.number.includes(search) && !r.department.includes(search)) return false;
    return true;
  });

  const setStatus = (id: string, status: PurchaseRequest['status'], label: string) => {
    setRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
    notify(`درخواست ${label} شد.`);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.requester.trim() || !form.description.trim()) return;
    setRequests((prev) => [
      {
        id: `pr-${Date.now()}`,
        number: `PR-1403-${String(prev.length + 1).padStart(3, '0')}`,
        requester: form.requester.trim(),
        department: form.department.trim() || '-',
        factoryId: form.factoryId,
        description: form.description.trim(),
        quantity: Number(form.quantity) || 1,
        priority: form.priority,
        status: 'pending',
        createdAt: todayFa(),
        estimatedCost: Number(form.estimatedCost.replace(/[^\d]/g, '')) || 0,
      },
      ...prev,
    ]);
    notify('درخواست خرید جدید ثبت شد و در گردش تأیید قرار گرفت.');
    setForm({ ...emptyForm });
    setOpen(false);
  };

  const removeRequest = () => {
    if (!deleteTarget) return;
    setRequests((prev) => prev.filter((r) => r.id !== deleteTarget.id));
    notify(`درخواست ${deleteTarget.number} حذف شد.`);
    setDeleteTarget(null);
  };

  const exportList = () =>
    exportCsv('purchase-requests', ['شماره', 'درخواست‌کننده', 'واحد', 'شرح', 'مقدار', 'هزینه تخمینی', 'اولویت', 'وضعیت'], filtered.map((r) => [r.number, r.requester, r.department, r.description, r.quantity, r.estimatedCost, r.priority, statusLabels[r.status]]));

  const printList = () =>
    printHtml(
      'درخواست‌های خرید',
      `<h1>درخواست‌های خرید (${faNum(filtered.length)} مورد)</h1>
       <table><thead><tr><th>شماره</th><th>درخواست‌کننده</th><th>شرح نیاز</th><th>مقدار</th><th>هزینه تخمینی</th><th>وضعیت</th></tr></thead>
       <tbody>${filtered.map((r) => `<tr><td>${r.number}</td><td>${r.requester}</td><td>${r.description}</td><td>${r.quantity}</td><td>${new Intl.NumberFormat('fa-IR').format(r.estimatedCost)}</td><td>${statusLabels[r.status]}</td></tr>`).join('')}</tbody></table>`,
    );

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">خرید و درخواست تأمین</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">مدیریت درخواست‌های خرید، کالا و خدمات</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={exportList} className="flex items-center gap-2 px-4 py-2.5 bg-[color:var(--gg-card)] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-600 dark:text-slate-300"><Download size={16} /> CSV</button>
          <button onClick={printList} className="flex items-center gap-2 px-4 py-2.5 bg-[color:var(--gg-card)] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-600 dark:text-slate-300"><Printer size={16} /> چاپ</button>
          <button onClick={() => setOpen(true)} className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-l from-emerald-600 to-emerald-500 text-white rounded-xl shadow-lg text-sm font-medium">
            <Plus size={18} /> درخواست جدید
          </button>
        </div>
      </div>

      {toast && <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/20 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">{toast}</div>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="text-center"><p className="text-3xl font-bold text-orange-600">{faNum(requests.filter((p) => p.status === 'pending').length)}</p><p className="text-sm text-slate-500 mt-1">در انتظار</p></Card>
        <Card className="text-center"><p className="text-3xl font-bold text-blue-600">{faNum(requests.filter((p) => p.status === 'in-progress').length)}</p><p className="text-sm text-slate-500 mt-1">در حال انجام</p></Card>
        <Card className="text-center"><p className="text-3xl font-bold text-emerald-600">{faNum(requests.filter((p) => p.status === 'completed').length)}</p><p className="text-sm text-slate-500 mt-1">تکمیل شده</p></Card>
        <Card className="text-center"><p className="text-3xl font-bold text-slate-600">{faNum(requests.length)}</p><p className="text-sm text-slate-500 mt-1">کل درخواست‌ها</p></Card>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-48 max-w-md">
          <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="جستجوی شماره، درخواست‌کننده یا شرح..." className="w-full pr-9 pl-3 py-2.5 rounded-xl bg-[color:var(--gg-card)] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30" />
        </div>
        {['all', 'pending', 'approved', 'in-progress', 'completed', 'rejected'].map((s) => (
          <button key={s} onClick={() => setStatusFilter(s)} className={`px-3 py-2 rounded-lg text-sm ${statusFilter === s ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' : 'bg-[color:var(--gg-card)] dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}>
            {s === 'all' ? 'همه' : statusLabels[s]}
          </button>
        ))}
      </div>

      <Card title="درخواست‌های خرید" subtitle="گردش کار: کارمند ← مدیر واحد ← مدیر کارخانه ← مالی ← بازرگانی">
        <div className="overflow-x-auto -mx-6">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-700/50">
                {['شماره', 'درخواست‌کننده', 'واحد', 'شرح نیاز', 'مقدار', 'هزینه تخمینی', 'اولویت', 'وضعیت', 'عملیات'].map((h) => (
                  <th key={h} className="text-right py-3 px-4 font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => (
                <tr key={p.id} className="border-b border-slate-50 dark:border-slate-700/30 hover:bg-slate-50 dark:hover:bg-slate-700/20">
                  <td className="py-3 px-4 font-medium text-emerald-600 dark:text-emerald-400 whitespace-nowrap">{p.number}</td>
                  <td className="py-3 px-4 text-slate-800 dark:text-slate-200 whitespace-nowrap">{p.requester}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">{p.department}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300 max-w-56 truncate">{p.description}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{faNum(p.quantity)}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">{new Intl.NumberFormat('fa-IR').format(p.estimatedCost)}</td>
                  <td className="py-3 px-4"><PriorityBadge priority={p.priority} /></td>
                  <td className="py-3 px-4"><StatusBadge status={p.status} /></td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-1">
                      {p.status === 'pending' && (
                        <>
                          <button onClick={() => setStatus(p.id, 'approved', 'تأیید')} title="تأیید" className="p-1.5 rounded-lg hover:bg-emerald-50 text-slate-500 hover:text-emerald-600"><Check size={16} /></button>
                          <button onClick={() => setStatus(p.id, 'rejected', 'رد')} title="رد" className="p-1.5 rounded-lg hover:bg-red-50 text-slate-500 hover:text-red-600"><X size={16} /></button>
                        </>
                      )}
                      {p.status === 'approved' && (
                        <button onClick={() => setStatus(p.id, 'in-progress', 'در حال انجام')} title="شروع خرید" className="p-1.5 rounded-lg hover:bg-blue-50 text-slate-500 hover:text-blue-600"><Play size={16} /></button>
                      )}
                      {(p.status === 'in-progress' || p.status === 'approved') && (
                        <button onClick={() => setStatus(p.id, 'completed', 'تکمیل')} title="تکمیل" className="p-1.5 rounded-lg hover:bg-emerald-50 text-slate-500 hover:text-emerald-600"><Check size={16} /></button>
                      )}
                      <button onClick={() => setDeleteTarget(p)} title="حذف" className="p-1.5 rounded-lg hover:bg-red-50 text-slate-500 hover:text-red-600"><Trash2 size={16} /></button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && <tr><td colSpan={9} className="py-8 text-center text-sm text-slate-500">درخواستی با این شرایط یافت نشد.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={open} title="درخواست خرید جدید" subtitle="شرح نیاز و اطلاعات تأمین را وارد کنید" onClose={() => setOpen(false)}>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="درخواست‌کننده">
              <input value={form.requester} onChange={(e) => setForm({ ...form, requester: e.target.value })} className={inputClass} required placeholder="نام درخواست‌کننده" />
            </Field>
            <Field label="واحد">
              <input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} className={inputClass} placeholder="فنی، مالی، ..." />
            </Field>
          </div>
          <Field label="شرح نیاز">
            <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={`${inputClass} h-20 resize-none`} required placeholder="مثلاً ۵ عدد لپ‌تاپ اداری" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="مقدار">
              <input value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} className={inputClass} placeholder="1" />
            </Field>
            <Field label="هزینه تخمینی (ریال)">
              <input value={form.estimatedCost} onChange={(e) => setForm({ ...form, estimatedCost: e.target.value })} className={inputClass} placeholder="50000000" />
            </Field>
            <Field label="اولویت">
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as Priority })} className={inputClass}>
                <option value="low">پایین</option>
                <option value="medium">متوسط</option>
                <option value="high">بالا</option>
                <option value="urgent">فوری</option>
              </select>
            </Field>
            <Field label="کارخانه">
              <select value={form.factoryId} onChange={(e) => setForm({ ...form, factoryId: e.target.value as FactoryId })} className={inputClass}>
                {factories.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </Field>
          </div>
          <div className="flex items-center gap-3 pt-2">
            <button type="submit" className={`${primaryButtonClass} flex-1`}>ثبت درخواست</button>
            <button type="button" onClick={() => setOpen(false)} className={secondaryButtonClass}>انصراف</button>
          </div>
        </form>
      </Modal>

      <Modal open={deleteTarget !== null} title="حذف درخواست" onClose={() => setDeleteTarget(null)}>
        <p className="text-sm text-slate-600 dark:text-slate-300 mb-5">درخواست {deleteTarget?.number} حذف شود؟</p>
        <div className="flex items-center gap-3">
          <button onClick={removeRequest} className="flex-1 px-4 py-2.5 rounded-xl bg-red-600 text-white text-sm font-medium hover:bg-red-700">حذف</button>
          <button onClick={() => setDeleteTarget(null)} className={secondaryButtonClass}>انصراف</button>
        </div>
      </Modal>
    </div>
  );
}
