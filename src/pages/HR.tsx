import { useState } from 'react';
import { employees as mockEmployees, leaveRequests as mockLeaves, missionRequests as mockMissions, factories } from '../data/mockData';
import type { Employee, LeaveRequest, MissionRequest, FactoryId } from '../types';
import { StatusBadge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { Modal, Field, inputClass, primaryButtonClass, secondaryButtonClass } from '../components/ui/Modal';
import { usePersistedState, faNum, todayFa, exportCsv, printHtml } from '../lib/ui';
import { UserPlus, Search, Pencil, Trash2, Check, X, Download } from 'lucide-react';

const emptyEmployee = {
  name: '',
  personnelCode: '',
  position: '',
  department: '',
  contractType: 'تمام‌وقت',
  factoryId: 'golden' as FactoryId,
  phone: '',
  status: 'active' as Employee['status'],
};

export function HR() {
  const [employees, setEmployees] = usePersistedState<Employee[]>('gg_employees_v1', mockEmployees);
  const [leaves, setLeaves] = usePersistedState<LeaveRequest[]>('gg_leaves_v1', mockLeaves);
  const [missions, setMissions] = usePersistedState<MissionRequest[]>('gg_missions_v1', mockMissions);

  const [search, setSearch] = useState('');
  const [factoryFilter, setFactoryFilter] = useState('all');
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...emptyEmployee });
  const [deleteTarget, setDeleteTarget] = useState<Employee | null>(null);
  const [toast, setToast] = useState('');

  const notify = (m: string) => {
    setToast(m);
    window.setTimeout(() => setToast(''), 3200);
  };

  const filteredEmployees = employees.filter((e) => {
    if (factoryFilter !== 'all' && e.factoryId !== factoryFilter) return false;
    if (search && !e.name.includes(search) && !e.personnelCode.includes(search) && !e.position.includes(search) && !e.department.includes(search)) return false;
    return true;
  });

  const openCreate = () => {
    setEditId(null);
    setForm({ ...emptyEmployee });
    setOpen(true);
  };

  const openEdit = (e: Employee) => {
    setEditId(e.id);
    setForm({
      name: e.name,
      personnelCode: e.personnelCode,
      position: e.position,
      department: e.department,
      contractType: e.contractType,
      factoryId: e.factoryId,
      phone: e.phone,
      status: e.status,
    });
    setOpen(true);
  };

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!form.name.trim()) return;
    if (editId) {
      setEmployees((prev) => prev.map((e) => (e.id === editId ? { ...e, ...form, name: form.name.trim() } : e)));
      notify('اطلاعات کارمند ویرایش شد.');
    } else {
      const nextCode = 1000 + employees.length + 1;
      setEmployees((prev) => [
        {
          id: `e-${Date.now()}`,
          personnelCode: form.personnelCode.trim() || String(nextCode),
          name: form.name.trim(),
          phone: form.phone.trim() || '-',
          position: form.position.trim() || '-',
          department: form.department.trim() || '-',
          factoryId: form.factoryId,
          manager: '-',
          hireDate: todayFa(),
          contractType: form.contractType,
          status: form.status,
          avatar: form.name.trim().slice(0, 2),
        },
        ...prev,
      ]);
      notify(`کارمند «${form.name.trim()}» اضافه شد.`);
    }
    setOpen(false);
    setEditId(null);
    setForm({ ...emptyEmployee });
  };

  const removeEmployee = () => {
    if (!deleteTarget) return;
    setEmployees((prev) => prev.filter((e) => e.id !== deleteTarget.id));
    notify(`پرونده «${deleteTarget.name}» حذف شد.`);
    setDeleteTarget(null);
  };

  const decideLeave = (id: string, status: 'approved' | 'rejected') => {
    setLeaves((prev) => prev.map((l) => (l.id === id ? { ...l, status } : l)));
    notify(status === 'approved' ? 'درخواست مرخصی تأیید شد.' : 'درخواست مرخصی رد شد.');
  };

  const decideMission = (id: string, status: 'approved' | 'rejected') => {
    setMissions((prev) => prev.map((m) => (m.id === id ? { ...m, status } : m)));
    notify(status === 'approved' ? 'درخواست مأموریت تأیید شد.' : 'درخواست مأموریت رد شد.');
  };

  const exportEmployees = () =>
    exportCsv('employees', ['کد پرسنلی', 'نام', 'سمت', 'واحد', 'نوع قرارداد', 'وضعیت'], filteredEmployees.map((e) => [e.personnelCode, e.name, e.position, e.department, e.contractType, e.status]));

  const printEmployees = () =>
    printHtml(
      'لیست کارکنان',
      `<h1>لیست کارکنان (${faNum(filteredEmployees.length)} نفر)</h1>
       <table><thead><tr><th>کد پرسنلی</th><th>نام</th><th>سمت</th><th>واحد</th><th>نوع قرارداد</th><th>وضعیت</th></tr></thead>
       <tbody>${filteredEmployees.map((e) => `<tr><td>${e.personnelCode}</td><td>${e.name}</td><td>${e.position}</td><td>${e.department}</td><td>${e.contractType}</td><td>${e.status === 'active' ? 'فعال' : e.status === 'on-leave' ? 'مرخصی' : 'غیرفعال'}</td></tr>`).join('')}</tbody></table>`,
    );

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">منابع انسانی</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">مدیریت کارکنان، ساختار سازمانی، مرخصی و مأموریت</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={exportEmployees} className="flex items-center gap-2 px-4 py-2.5 bg-[color:var(--gg-card)] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50"><Download size={16} /> CSV</button>
          <button onClick={printEmployees} className="flex items-center gap-2 px-4 py-2.5 bg-[color:var(--gg-card)] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50">چاپ لیست</button>
          <button onClick={openCreate} className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-l from-emerald-600 to-emerald-500 text-white rounded-xl shadow-lg text-sm font-medium">
            <UserPlus size={18} /> افزودن کارمند
          </button>
        </div>
      </div>

      {toast && <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/20 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">{toast}</div>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="text-center"><p className="text-3xl font-bold text-emerald-600">{faNum(employees.length)}</p><p className="text-sm text-slate-500 mt-1">کل کارکنان</p></Card>
        <Card className="text-center"><p className="text-3xl font-bold text-blue-600">{faNum(employees.filter((e) => e.status === 'active').length)}</p><p className="text-sm text-slate-500 mt-1">فعال</p></Card>
        <Card className="text-center"><p className="text-3xl font-bold text-orange-600">{faNum(employees.filter((e) => e.status === 'on-leave').length)}</p><p className="text-sm text-slate-500 mt-1">مرخصی</p></Card>
        <Card className="text-center"><p className="text-3xl font-bold text-red-600">{faNum(leaves.filter((l) => l.status === 'pending').length)}</p><p className="text-sm text-slate-500 mt-1">مرخصی در انتظار تأیید</p></Card>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-48 max-w-md">
          <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="جستجوی نام، کد پرسنلی، سمت..." className="w-full pr-9 pl-3 py-2.5 rounded-xl bg-[color:var(--gg-card)] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30" />
        </div>
        <select value={factoryFilter} onChange={(e) => setFactoryFilter(e.target.value)} className="px-3 py-2.5 rounded-xl bg-[color:var(--gg-card)] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm dark:text-slate-200">
          <option value="all">همه مجموعه‌ها</option>
          {factories.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
        </select>
        <span className="text-xs text-slate-400">{faNum(filteredEmployees.length)} نفر</span>
      </div>

      <Card title="پرونده کارکنان" subtitle="لیست کارکنان سه کارخانه">
        <div className="overflow-x-auto -mx-6">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-700/50">
                {['کد پرسنلی', 'نام و نام خانوادگی', 'سمت', 'واحد', 'نوع قرارداد', 'وضعیت', 'عملیات'].map((h) => (
                  <th key={h} className="text-right py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredEmployees.map((emp) => (
                <tr key={emp.id} className="border-b border-slate-50 dark:border-slate-700/30 hover:bg-slate-50 dark:hover:bg-slate-700/20">
                  <td className="py-3 px-4 font-medium text-slate-600 dark:text-slate-300">{emp.personnelCode}</td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-emerald-500 to-amber-500 flex items-center justify-center text-white text-xs font-bold">{emp.avatar}</div>
                      <span className="text-slate-800 dark:text-slate-200 whitespace-nowrap">{emp.name}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{emp.position}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{emp.department}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{emp.contractType}</td>
                  <td className="py-3 px-4"><StatusBadge status={emp.status} /></td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-1">
                      <button onClick={() => openEdit(emp)} title="ویرایش" className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 hover:text-blue-600"><Pencil size={16} /></button>
                      <button onClick={() => setDeleteTarget(emp)} title="حذف" className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 hover:text-red-600"><Trash2 size={16} /></button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredEmployees.length === 0 && <tr><td colSpan={7} className="py-8 text-center text-sm text-slate-500">کارمندی یافت نشد.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card title="درخواست‌های مرخصی" subtitle="تأیید یا رد درخواست‌ها">
          <div className="space-y-3">
            {leaves.map((l) => (
              <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-700/30">
                <div>
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{l.employee}</p>
                  <p className="text-xs text-slate-500">{l.type} — {l.startDate} تا {l.endDate} ({faNum(l.days)} روز)</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={l.status} />
                  {l.status === 'pending' && (
                    <>
                      <button onClick={() => decideLeave(l.id, 'approved')} title="تأیید" className="p-1.5 rounded-lg bg-emerald-100 text-emerald-700 hover:bg-emerald-200"><Check size={15} /></button>
                      <button onClick={() => decideLeave(l.id, 'rejected')} title="رد" className="p-1.5 rounded-lg bg-red-100 text-red-700 hover:bg-red-200"><X size={15} /></button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card title="درخواست‌های مأموریت" subtitle="تأیید یا رد مأموریت‌ها">
          <div className="space-y-3">
            {missions.map((mr) => (
              <div key={mr.id} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-700/30">
                <div>
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{mr.employee}</p>
                  <p className="text-xs text-slate-500">{mr.destination} - {mr.purpose}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={mr.status} />
                  {mr.status === 'pending' && (
                    <>
                      <button onClick={() => decideMission(mr.id, 'approved')} title="تأیید" className="p-1.5 rounded-lg bg-emerald-100 text-emerald-700 hover:bg-emerald-200"><Check size={15} /></button>
                      <button onClick={() => decideMission(mr.id, 'rejected')} title="رد" className="p-1.5 rounded-lg bg-red-100 text-red-700 hover:bg-red-200"><X size={15} /></button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Modal open={open} title={editId ? 'ویرایش کارمند' : 'افزودن کارمند'} subtitle="مشخصات پرونده کارمند را وارد کنید" onClose={() => { setOpen(false); setEditId(null); }}>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="نام و نام خانوادگی">
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputClass} required placeholder="زهرا کاظمی" />
            </Field>
            <Field label="کد پرسنلی">
              <input value={form.personnelCode} onChange={(e) => setForm({ ...form, personnelCode: e.target.value })} className={inputClass} placeholder="خودکار" />
            </Field>
            <Field label="سمت">
              <input value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} className={inputClass} placeholder="کارشناس مالی" />
            </Field>
            <Field label="واحد">
              <input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} className={inputClass} placeholder="مالی" />
            </Field>
            <Field label="کارخانه">
              <select value={form.factoryId} onChange={(e) => setForm({ ...form, factoryId: e.target.value as FactoryId })} className={inputClass}>
                {factories.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </Field>
            <Field label="نوع قرارداد">
              <select value={form.contractType} onChange={(e) => setForm({ ...form, contractType: e.target.value })} className={inputClass}>
                {['تمام‌وقت', 'پاره‌وقت', 'پیمانی', 'قراردادی', 'کارآموز'].map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="تلفن">
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputClass} placeholder="0912..." />
            </Field>
            <Field label="وضعیت">
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as Employee['status'] })} className={inputClass}>
                <option value="active">فعال</option>
                <option value="on-leave">مرخصی</option>
                <option value="inactive">غیرفعال</option>
              </select>
            </Field>
          </div>
          <div className="flex items-center gap-3 pt-2">
            <button type="submit" className={`${primaryButtonClass} flex-1`}>{editId ? 'ذخیره تغییرات' : 'ثبت کارمند'}</button>
            <button type="button" onClick={() => { setOpen(false); setEditId(null); }} className={secondaryButtonClass}>انصراف</button>
          </div>
        </form>
      </Modal>

      <Modal open={deleteTarget !== null} title="حذف کارمند" subtitle="این عملیات قابل بازگشت نیست" onClose={() => setDeleteTarget(null)}>
        <p className="text-sm text-slate-600 dark:text-slate-300 mb-5">آیا از حذف پرونده «{deleteTarget?.name}» مطمئن هستید؟</p>
        <div className="flex items-center gap-3">
          <button onClick={removeEmployee} className="flex-1 px-4 py-2.5 rounded-xl bg-red-600 text-white text-sm font-medium hover:bg-red-700">حذف</button>
          <button onClick={() => setDeleteTarget(null)} className={secondaryButtonClass}>انصراف</button>
        </div>
      </Modal>
    </div>
  );
}
