import { useState } from 'react';
import { contracts as mockContracts, factories } from '../data/mockData';
import type { Contract, FactoryId } from '../types';
import { StatusBadge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { Modal, Field, inputClass, primaryButtonClass, secondaryButtonClass } from '../components/ui/Modal';
import { usePersistedState, faNum, exportCsv, printHtml } from '../lib/ui';
import { Plus, AlertTriangle, Pencil, Trash2, Download, Printer, CalendarPlus, Ban, Search } from 'lucide-react';

const emptyForm = {
  counterparty: '',
  subject: '',
  amount: '',
  startDate: '',
  endDate: '',
  factoryId: 'golden' as FactoryId,
  status: 'active' as Contract['status'],
  owner: '',
};

const statusLabels: Record<string, string> = {
  active: 'فعال',
  expiring: 'نزدیک پایان',
  expired: 'منقضی',
  terminated: 'فسخ شده',
};

export function Contracts() {
  const [list, setList] = usePersistedState<Contract[]>('gg_contracts_v1', mockContracts);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [deleteTarget, setDeleteTarget] = useState<Contract | null>(null);
  const [toast, setToast] = useState('');

  const notify = (m: string) => {
    setToast(m);
    window.setTimeout(() => setToast(''), 3200);
  };

  const formatMoney = (n: number) => new Intl.NumberFormat('fa-IR').format(n) + ' ریال';

  const filtered = list.filter((c) => {
    if (statusFilter !== 'all' && c.status !== statusFilter) return false;
    if (search && !c.counterparty.includes(search) && !c.subject.includes(search) && !c.number.includes(search) && !c.owner.includes(search)) return false;
    return true;
  });

  const openCreate = () => {
    setEditId(null);
    setForm({ ...emptyForm });
    setOpen(true);
  };

  const openEdit = (c: Contract) => {
    setEditId(c.id);
    setForm({
      counterparty: c.counterparty,
      subject: c.subject,
      amount: String(c.amount),
      startDate: c.startDate,
      endDate: c.endDate,
      factoryId: c.factoryId,
      status: c.status,
      owner: c.owner,
    });
    setOpen(true);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.counterparty.trim() || !form.subject.trim()) return;
    const payload = {
      counterparty: form.counterparty.trim(),
      subject: form.subject.trim(),
      amount: Number(form.amount.replace(/[^\d]/g, '')) || 0,
      startDate: form.startDate || '-',
      endDate: form.endDate || '-',
      factoryId: form.factoryId,
      status: form.status,
      owner: form.owner.trim() || '-',
    };

    if (editId) {
      setList((prev) => prev.map((c) => (c.id === editId ? { ...c, ...payload } : c)));
      notify('قرارداد ویرایش شد.');
    } else {
      setList((prev) => [
        {
          id: `c-${Date.now()}`,
          number: `CN-${1403}-${String(prev.length + 1).padStart(3, '0')}`,
          ...payload,
          attachments: 0,
        },
        ...prev,
      ]);
      notify('قرارداد جدید ثبت شد.');
    }
    setOpen(false);
    setEditId(null);
  };

  const extend = (c: Contract) => {
    const year = Number((c.endDate.match(/\d{4}/) ?? ['1403'])[0]) + 1;
    const newEnd = c.endDate.replace(/\d{4}/, String(year));
    setList((prev) => prev.map((x) => (x.id === c.id ? { ...x, endDate: newEnd, status: 'active' } : x)));
    notify(`قرارداد ${c.number} تا ${newEnd} تمدید شد.`);
  };

  const terminate = (c: Contract) => {
    setList((prev) => prev.map((x) => (x.id === c.id ? { ...x, status: 'terminated' } : x)));
    notify(`قرارداد ${c.number} فسخ شد.`);
  };

  const removeContract = () => {
    if (!deleteTarget) return;
    setList((prev) => prev.filter((c) => c.id !== deleteTarget.id));
    notify(`قرارداد ${deleteTarget.number} حذف شد.`);
    setDeleteTarget(null);
  };

  const exportList = () =>
    exportCsv('contracts', ['شماره', 'طرف قرارداد', 'موضوع', 'مبلغ', 'شروع', 'پایان', 'وضعیت', 'مسئول'], filtered.map((c) => [c.number, c.counterparty, c.subject, c.amount, c.startDate, c.endDate, statusLabels[c.status], c.owner]));

  const printList = () =>
    printHtml(
      'لیست قراردادها',
      `<h1>لیست قراردادها (${faNum(filtered.length)} مورد)</h1>
       <table><thead><tr><th>شماره</th><th>طرف قرارداد</th><th>موضوع</th><th>مبلغ</th><th>پایان</th><th>وضعیت</th></tr></thead>
       <tbody>${filtered.map((c) => `<tr><td>${c.number}</td><td>${c.counterparty}</td><td>${c.subject}</td><td>${formatMoney(c.amount)}</td><td>${c.endDate}</td><td>${statusLabels[c.status]}</td></tr>`).join('')}</tbody></table>`,
    );

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">قراردادها و امور حقوقی</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">مدیریت قراردادها، تمدید، الحاقیه و پیگیری تعهدات</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={exportList} className="flex items-center gap-2 px-4 py-2.5 bg-[color:var(--gg-card)] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-600 dark:text-slate-300"><Download size={16} /> CSV</button>
          <button onClick={printList} className="flex items-center gap-2 px-4 py-2.5 bg-[color:var(--gg-card)] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-600 dark:text-slate-300"><Printer size={16} /> چاپ</button>
          <button onClick={openCreate} className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-l from-emerald-600 to-emerald-500 text-white rounded-xl shadow-lg text-sm font-medium">
            <Plus size={18} /> ثبت قرارداد جدید
          </button>
        </div>
      </div>

      {toast && <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/20 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">{toast}</div>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="text-center"><p className="text-3xl font-bold text-emerald-600">{faNum(list.filter((c) => c.status === 'active').length)}</p><p className="text-sm text-slate-500 mt-1">فعال</p></Card>
        <Card className="text-center"><p className="text-3xl font-bold text-orange-600">{faNum(list.filter((c) => c.status === 'expiring').length)}</p><p className="text-sm text-slate-500 mt-1">نزدیک پایان</p></Card>
        <Card className="text-center"><p className="text-3xl font-bold text-red-600">{faNum(list.filter((c) => c.status === 'expired').length)}</p><p className="text-sm text-slate-500 mt-1">منقضی</p></Card>
        <Card className="text-center"><p className="text-3xl font-bold text-slate-600">{faNum(list.length)}</p><p className="text-sm text-slate-500 mt-1">کل قراردادها</p></Card>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-48 max-w-md">
          <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="جستجوی شماره، طرف قرارداد یا موضوع..." className="w-full pr-9 pl-3 py-2.5 rounded-xl bg-[color:var(--gg-card)] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30" />
        </div>
        {['all', 'active', 'expiring', 'expired', 'terminated'].map((s) => (
          <button key={s} onClick={() => setStatusFilter(s)} className={`px-3 py-2 rounded-lg text-sm ${statusFilter === s ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' : 'bg-[color:var(--gg-card)] dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}>
            {s === 'all' ? 'همه' : statusLabels[s]}
          </button>
        ))}
        <span className="text-xs text-slate-400">{faNum(filtered.length)} نتیجه</span>
      </div>

      <Card title="لیست قراردادها" subtitle="قراردادهای سه کارخانه">
        <div className="overflow-x-auto -mx-6">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-700/50">
                {['شماره', 'طرف قرارداد', 'موضوع', 'مبلغ', 'شروع', 'پایان', 'وضعیت', 'مسئول', 'عملیات'].map((h) => (
                  <th key={h} className="text-right py-3 px-4 font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c.id} className="border-b border-slate-50 dark:border-slate-700/30 hover:bg-slate-50 dark:hover:bg-slate-700/20">
                  <td className="py-3 px-4 font-medium text-emerald-600 dark:text-emerald-400 whitespace-nowrap">{c.number}</td>
                  <td className="py-3 px-4 text-slate-800 dark:text-slate-200 whitespace-nowrap">{c.counterparty}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300 max-w-56 truncate">{c.subject}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">{formatMoney(c.amount)}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">{c.startDate}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">{c.endDate}</td>
                  <td className="py-3 px-4"><StatusBadge status={c.status} /></td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">{c.owner}</td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-1">
                      <button onClick={() => openEdit(c)} title="ویرایش" className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 hover:text-blue-600"><Pencil size={16} /></button>
                      <button onClick={() => extend(c)} title="تمدید یک‌ساله" className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 hover:text-emerald-600"><CalendarPlus size={16} /></button>
                      <button onClick={() => terminate(c)} title="فسخ قرارداد" className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 hover:text-amber-600"><Ban size={16} /></button>
                      <button onClick={() => setDeleteTarget(c)} title="حذف" className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 hover:text-red-600"><Trash2 size={16} /></button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && <tr><td colSpan={9} className="py-8 text-center text-sm text-slate-500">قراردادی با این شرایط یافت نشد.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>

      {list.filter((c) => c.status === 'expiring').length > 0 && (
        <div className="rounded-2xl border border-orange-200 dark:border-orange-800 bg-orange-50 dark:bg-orange-900/20 p-4 flex items-center gap-3">
          <AlertTriangle size={20} className="text-orange-600" />
          <p className="text-sm text-orange-700 dark:text-orange-300 flex-1">
            {faNum(list.filter((c) => c.status === 'expiring').length)} قرارداد در حال نزدیک شدن به تاریخ پایان هستند. لطفاً برای تمدید اقدام کنید.
          </p>
          <button onClick={() => setStatusFilter('expiring')} className="px-3 py-1.5 rounded-lg bg-orange-600 text-white text-xs font-medium hover:bg-orange-700">نمایش موارد</button>
        </div>
      )}

      <Modal open={open} title={editId ? 'ویرایش قرارداد' : 'ثبت قرارداد جدید'} subtitle="اطلاعات قرارداد را کامل کنید" onClose={() => { setOpen(false); setEditId(null); }}>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="طرف قرارداد">
              <input value={form.counterparty} onChange={(e) => setForm({ ...form, counterparty: e.target.value })} className={inputClass} required placeholder="شرکت تأمین مواد پارس" />
            </Field>
            <Field label="موضوع قرارداد">
              <input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className={inputClass} required placeholder="تأمین مواد اولیه" />
            </Field>
            <Field label="مبلغ (ریال)">
              <input value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className={inputClass} placeholder="1200000000" />
            </Field>
            <Field label="مسئول پیگیری">
              <input value={form.owner} onChange={(e) => setForm({ ...form, owner: e.target.value })} className={inputClass} placeholder="نام مسئول" />
            </Field>
            <Field label="تاریخ شروع">
              <input value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className={inputClass} placeholder="1403/09/01" />
            </Field>
            <Field label="تاریخ پایان">
              <input value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} className={inputClass} placeholder="1404/09/01" />
            </Field>
            <Field label="کارخانه">
              <select value={form.factoryId} onChange={(e) => setForm({ ...form, factoryId: e.target.value as FactoryId })} className={inputClass}>
                {factories.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </Field>
            <Field label="وضعیت">
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as Contract['status'] })} className={inputClass}>
                {Object.entries(statusLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </Field>
          </div>
          <div className="flex items-center gap-3 pt-2">
            <button type="submit" className={`${primaryButtonClass} flex-1`}>{editId ? 'ذخیره تغییرات' : 'ثبت قرارداد'}</button>
            <button type="button" onClick={() => { setOpen(false); setEditId(null); }} className={secondaryButtonClass}>انصراف</button>
          </div>
        </form>
      </Modal>

      <Modal open={deleteTarget !== null} title="حذف قرارداد" subtitle="این عملیات قابل بازگشت نیست" onClose={() => setDeleteTarget(null)}>
        <p className="text-sm text-slate-600 dark:text-slate-300 mb-5">آیا از حذف قرارداد {deleteTarget?.number} («{deleteTarget?.counterparty}») مطمئن هستید؟</p>
        <div className="flex items-center gap-3">
          <button onClick={removeContract} className="flex-1 px-4 py-2.5 rounded-xl bg-red-600 text-white text-sm font-medium hover:bg-red-700">حذف</button>
          <button onClick={() => setDeleteTarget(null)} className={secondaryButtonClass}>انصراف</button>
        </div>
      </Modal>
    </div>
  );
}
