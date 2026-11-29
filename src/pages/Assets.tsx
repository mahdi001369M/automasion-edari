import { useState } from 'react';
import { assets as mockAssets, factories } from '../data/mockData';
import type { Asset, FactoryId } from '../types';
import { StatusBadge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { Modal, Field, inputClass, primaryButtonClass, secondaryButtonClass } from '../components/ui/Modal';
import { usePersistedState, faNum, todayFa, exportCsv } from '../lib/ui';
import { Plus, Wrench, Trash2, Search, Download, CheckCircle2, Archive } from 'lucide-react';

const emptyForm = {
  name: '',
  code: '',
  location: '',
  owner: '',
  factoryId: 'golden' as FactoryId,
  status: 'active' as Asset['status'],
  condition: 'سالم',
};

const statusLabels: Record<string, string> = {
  active: 'فعال',
  maintenance: 'در سرویس',
  broken: 'معیوب',
  retired: 'بازنشسته',
};

export function Assets() {
  const [list, setList] = usePersistedState<Asset[]>('gg_assets_v1', mockAssets);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [deleteTarget, setDeleteTarget] = useState<Asset | null>(null);
  const [toast, setToast] = useState('');

  const notify = (m: string) => {
    setToast(m);
    window.setTimeout(() => setToast(''), 3200);
  };

  const filtered = list.filter((a) => {
    if (statusFilter !== 'all' && a.status !== statusFilter) return false;
    if (search && !a.name.includes(search) && !a.code.includes(search) && !a.owner.includes(search) && !a.location.includes(search)) return false;
    return true;
  });

  const openCreate = () => {
    setEditId(null);
    setForm({ ...emptyForm });
    setOpen(true);
  };

  const openEdit = (a: Asset) => {
    setEditId(a.id);
    setForm({ name: a.name, code: a.code, location: a.location, owner: a.owner, factoryId: a.factoryId, status: a.status, condition: a.condition });
    setOpen(true);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    if (editId) {
      setList((prev) => prev.map((a) => (a.id === editId ? { ...a, ...form, name: form.name.trim() } : a)));
      notify('اطلاعات دارایی ویرایش شد.');
    } else {
      setList((prev) => [
        {
          id: `a-${Date.now()}`,
          code: form.code.trim() || `AST-${1403}-${String(prev.length + 1).padStart(3, '0')}`,
          name: form.name.trim(),
          factoryId: form.factoryId,
          location: form.location.trim() || '-',
          owner: form.owner.trim() || '-',
          purchaseDate: todayFa(),
          status: form.status,
          condition: form.condition,
        },
        ...prev,
      ]);
      notify(`دارایی «${form.name.trim()}» ثبت شد.`);
    }
    setOpen(false);
    setEditId(null);
  };

  const changeStatus = (a: Asset, status: Asset['status']) => {
    setList((prev) => prev.map((x) => (x.id === a.id ? { ...x, status, condition: status === 'maintenance' ? 'در حال تعمیر' : status === 'active' ? 'سالم' : x.condition } : x)));
    notify(`وضعیت «${a.name}» به «${statusLabels[status]}» تغییر کرد.`);
  };

  const removeAsset = () => {
    if (!deleteTarget) return;
    setList((prev) => prev.filter((a) => a.id !== deleteTarget.id));
    notify(`دارایی «${deleteTarget.name}» حذف شد.`);
    setDeleteTarget(null);
  };

  const exportList = () =>
    exportCsv('assets', ['کد', 'نام', 'محل', 'تحویل‌گیرنده', 'تاریخ خرید', 'وضعیت'], filtered.map((a) => [a.code, a.name, a.location, a.owner, a.purchaseDate, statusLabels[a.status]]));

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">اموال و تجهیزات</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">مدیریت دارایی‌ها، تجهیزات و تاریخچه تعمیرات</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={exportList} className="flex items-center gap-2 px-4 py-2.5 bg-[color:var(--gg-card)] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-600 dark:text-slate-300"><Download size={16} /> CSV</button>
          <button onClick={openCreate} className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-l from-emerald-600 to-emerald-500 text-white rounded-xl shadow-lg text-sm font-medium">
            <Plus size={18} /> ثبت دارایی جدید
          </button>
        </div>
      </div>

      {toast && <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/20 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">{toast}</div>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="text-center"><p className="text-3xl font-bold text-emerald-600">{faNum(list.filter((a) => a.status === 'active').length)}</p><p className="text-sm text-slate-500 mt-1">فعال</p></Card>
        <Card className="text-center"><p className="text-3xl font-bold text-orange-600">{faNum(list.filter((a) => a.status === 'maintenance').length)}</p><p className="text-sm text-slate-500 mt-1">در سرویس</p></Card>
        <Card className="text-center"><p className="text-3xl font-bold text-red-600">{faNum(list.filter((a) => a.status === 'broken').length)}</p><p className="text-sm text-slate-500 mt-1">معیوب</p></Card>
        <Card className="text-center"><p className="text-3xl font-bold text-slate-600">{faNum(list.length)}</p><p className="text-sm text-slate-500 mt-1">کل دارایی‌ها</p></Card>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-48 max-w-md">
          <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="جستجوی کد، نام، محل یا تحویل‌گیرنده..." className="w-full pr-9 pl-3 py-2.5 rounded-xl bg-[color:var(--gg-card)] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30" />
        </div>
        {['all', 'active', 'maintenance', 'broken', 'retired'].map((s) => (
          <button key={s} onClick={() => setStatusFilter(s)} className={`px-3 py-2 rounded-lg text-sm ${statusFilter === s ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' : 'bg-[color:var(--gg-card)] dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}>
            {s === 'all' ? 'همه' : statusLabels[s]}
          </button>
        ))}
      </div>

      <Card title="لیست دارایی‌ها" subtitle="تجهیزات و اموال سه کارخانه">
        <div className="overflow-x-auto -mx-6">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-700/50">
                {['کد دارایی', 'نام تجهیز', 'محل استقرار', 'تحویل‌گیرنده', 'تاریخ خرید', 'وضعیت', 'عملیات'].map((h) => (
                  <th key={h} className="text-right py-3 px-4 font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((a) => (
                <tr key={a.id} className="border-b border-slate-50 dark:border-slate-700/30 hover:bg-slate-50 dark:hover:bg-slate-700/20">
                  <td className="py-3 px-4 font-medium text-emerald-600 dark:text-emerald-400 whitespace-nowrap">{a.code}</td>
                  <td className="py-3 px-4 text-slate-800 dark:text-slate-200">{a.name}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{a.location}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{a.owner}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">{a.purchaseDate}</td>
                  <td className="py-3 px-4"><StatusBadge status={a.status} /></td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-1">
                      <button onClick={() => openEdit(a)} title="ویرایش" className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 hover:text-blue-600"><Wrench size={16} /></button>
                      {a.status === 'active' ? (
                        <button onClick={() => changeStatus(a, 'maintenance')} title="ارسال به تعمیر" className="p-1.5 rounded-lg hover:bg-orange-50 text-slate-500 hover:text-orange-600"><Wrench size={16} /></button>
                      ) : (
                        <button onClick={() => changeStatus(a, 'active')} title="پایان تعمیر و بازگشت به سرویس" className="p-1.5 rounded-lg hover:bg-emerald-50 text-slate-500 hover:text-emerald-600"><CheckCircle2 size={16} /></button>
                      )}
                      <button onClick={() => changeStatus(a, 'retired')} title="بازنشسته کردن" className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 hover:text-slate-700"><Archive size={16} /></button>
                      <button onClick={() => setDeleteTarget(a)} title="حذف" className="p-1.5 rounded-lg hover:bg-red-50 text-slate-500 hover:text-red-600"><Trash2 size={16} /></button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && <tr><td colSpan={7} className="py-8 text-center text-sm text-slate-500">دارایی‌ای یافت نشد.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={open} title={editId ? 'ویرایش دارایی' : 'ثبت دارایی جدید'} subtitle="اطلاعات تجهیز را وارد کنید" onClose={() => { setOpen(false); setEditId(null); }}>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="نام تجهیز">
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputClass} required placeholder="لپ‌تاپ Dell Latitude" />
            </Field>
            <Field label="کد دارایی">
              <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className={inputClass} placeholder="خودکار" />
            </Field>
            <Field label="محل استقرار">
              <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className={inputClass} placeholder="دفتر مرکزی - طبقه ۲" />
            </Field>
            <Field label="تحویل‌گیرنده">
              <input value={form.owner} onChange={(e) => setForm({ ...form, owner: e.target.value })} className={inputClass} placeholder="نام تحویل‌گیرنده" />
            </Field>
            <Field label="کارخانه">
              <select value={form.factoryId} onChange={(e) => setForm({ ...form, factoryId: e.target.value as FactoryId })} className={inputClass}>
                {factories.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </Field>
            <Field label="وضعیت">
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as Asset['status'] })} className={inputClass}>
                {Object.entries(statusLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </Field>
            <Field label="وضعیت ظاهری">
              <input value={form.condition} onChange={(e) => setForm({ ...form, condition: e.target.value })} className={inputClass} placeholder="سالم / نیازمند تعمیر" />
            </Field>
          </div>
          <div className="flex items-center gap-3 pt-2">
            <button type="submit" className={`${primaryButtonClass} flex-1`}>{editId ? 'ذخیره تغییرات' : 'ثبت دارایی'}</button>
            <button type="button" onClick={() => { setOpen(false); setEditId(null); }} className={secondaryButtonClass}>انصراف</button>
          </div>
        </form>
      </Modal>

      <Modal open={deleteTarget !== null} title="حذف دارایی" onClose={() => setDeleteTarget(null)}>
        <p className="text-sm text-slate-600 dark:text-slate-300 mb-5">دارایی «{deleteTarget?.name}» ({deleteTarget?.code}) حذف شود؟</p>
        <div className="flex items-center gap-3">
          <button onClick={removeAsset} className="flex-1 px-4 py-2.5 rounded-xl bg-red-600 text-white text-sm font-medium hover:bg-red-700">حذف</button>
          <button onClick={() => setDeleteTarget(null)} className={secondaryButtonClass}>انصراف</button>
        </div>
      </Modal>
    </div>
  );
}
