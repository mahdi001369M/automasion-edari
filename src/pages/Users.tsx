import { useCallback, useEffect, useState } from 'react';
import { Card } from '../components/ui/Card';
import { Modal, Field, inputClass, primaryButtonClass, secondaryButtonClass } from '../components/ui/Modal';
import { faNum, exportCsv } from '../lib/ui';
import { factories } from '../data/mockData';
import { api, type AccountRow } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { Shield, Plus, UserCheck, Pencil, Trash2, Search, Download, Power, RefreshCw, KeyRound } from 'lucide-react';

const ALL_PERMISSIONS = ['مشاهده', 'ایجاد', 'ویرایش', 'حذف', 'تأیید', 'رد', 'ارجاع', 'دانلود', 'چاپ', 'خروجی گرفتن', 'مدیریت دسترسی'];

const DEFAULT_ROLES = [
  'مدیرعامل گروه', 'مدیر ارشد', 'مدیر کارخانه', 'مدیر واحد', 'مدیر اداری',
  'مدیر منابع انسانی', 'مدیر مالی', 'مدیر IT', 'کارشناس', 'دبیرخانه',
  'کارمند', 'حسابرس', 'مدیر امنیت', 'مدیر سامانه',
];

const ROLE_PERMISSIONS: Record<string, string[]> = {
  'مدیرعامل گروه': ALL_PERMISSIONS,
  'مدیر ارشد': ALL_PERMISSIONS,
  'مدیر کارخانه': ['مشاهده', 'ایجاد', 'ویرایش', 'تأیید', 'رد', 'ارجاع', 'دانلود', 'چاپ'],
  'مدیر واحد': ['مشاهده', 'ایجاد', 'ویرایش', 'ارجاع', 'چاپ'],
  'مدیر اداری': ['مشاهده', 'ایجاد', 'ویرایش', 'تأیید', 'ارجاع', 'چاپ'],
  'مدیر منابع انسانی': ['مشاهده', 'ایجاد', 'ویرایش', 'تأیید', 'خروجی گرفتن'],
  'مدیر مالی': ['مشاهده', 'تأیید', 'رد', 'خروجی گرفتن', 'چاپ'],
  'مدیر IT': ['مشاهده', 'ایجاد', 'ویرایش', 'حذف', 'مدیریت دسترسی'],
  'کارشناس': ['مشاهده', 'ایجاد', 'ویرایش'],
  'دبیرخانه': ['مشاهده', 'ایجاد', 'ارجاع', 'چاپ', 'دانلود'],
  'کارمند': ['مشاهده', 'ایجاد'],
  'حسابرس': ['مشاهده', 'دانلود', 'خروجی گرفتن'],
  'مدیر امنیت': ['مشاهده', 'مدیریت دسترسی', 'حذف'],
  'مدیر سامانه': ALL_PERMISSIONS,
};

const emptyForm = {
  name: '',
  email: '',
  role: 'کارشناس',
  scope: 'group',
  status: 'active' as 'active' | 'inactive',
  permissions: ['مشاهده'] as string[],
  password: '',
};

const scopeOf = (account: AccountRow) => {
  const companies = account.companies || [];
  if (companies.includes('*') || companies.includes('group')) return 'group';
  return companies[0] ?? 'group';
};

const scopeNames = (account: AccountRow) => {
  const companies = account.companies || [];
  if (companies.includes('*')) return 'کل گروه';
  if (companies.includes('group')) return 'ستاد مرکزی گروه';
  return companies.map((id) => factories.find((f) => f.id === id)?.name ?? id).join('، ') || '—';
};

export function Users() {
  const { user: currentUser, hasPermission } = useAuth();
  const [roles, setRoles] = useState<string[]>(DEFAULT_ROLES);
  const [accounts, setAccounts] = useState<AccountRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...emptyForm });

  const [roleOpen, setRoleOpen] = useState(false);
  const [newRole, setNewRole] = useState('');
  const [selectedRole, setSelectedRole] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<AccountRow | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: 'ok' | 'error' } | null>(null);
  const [busy, setBusy] = useState(false);

  const notify = (msg: string, tone: 'ok' | 'error' = 'ok') => {
    setToast({ text: msg, tone });
    window.setTimeout(() => setToast(null), 3600);
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.accounts();
      setAccounts(res.items);
      setLoadError('');
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'دریافت کاربران ناموفق بود');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const openCreate = () => {
    setEditId(null);
    setForm({ ...emptyForm });
    setFormOpen(true);
  };

  const openEdit = (account: AccountRow) => {
    setEditId(account.id);
    setForm({
      name: account.name,
      email: account.email,
      role: account.role,
      scope: scopeOf(account),
      status: account.status === 'active' ? 'active' : 'inactive',
      permissions: [...(account.permissions || [])],
      password: '',
    });
    setFormOpen(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    // سیاست رمز: هیچ رمز پیش‌فرضی وجود ندارد؛ رمز اولیه الزامی و حداقل ۱۰ کاراکتر است
    if (!editId && form.password.length < 10) {
      notify('برای ساخت کاربر، تعیین رمز اولیه با حداقل ۱۰ کاراکتر الزامی است.', 'error');
      return;
    }
    if (form.password && form.password.length < 10) {
      notify('رمز عبور باید حداقل ۱۰ کاراکتر باشد.', 'error');
      return;
    }
    setBusy(true);
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        role: form.role,
        permissions: form.permissions,
        companies: form.scope === 'group' ? ['group'] : [form.scope],
        status: form.status,
        ...(form.password ? { password: form.password } : {}),
      };
      if (editId) {
        await api.updateAccount(editId, payload);
        notify('کاربر و سطح دسترسی ویرایش شد.');
      } else {
        await api.createAccount(payload);
        notify(`کاربر «${form.name.trim()}» با نقش «${form.role}» ایجاد شد.`);
      }
      setFormOpen(false);
      setEditId(null);
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'ثبت کاربر ناموفق بود');
    } finally {
      setBusy(false);
    }
  };

  const toggleStatus = async (account: AccountRow) => {
    try {
      await api.updateAccount(account.id, { status: account.status === 'active' ? 'inactive' : 'active' });
      notify(account.status === 'active' ? `حساب «${account.name}» غیرفعال شد.` : `حساب «${account.name}» فعال شد.`);
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'تغییر وضعیت ناموفق بود');
    }
  };

  const removeUser = async () => {
    if (!deleteTarget) return;
    try {
      await api.removeAccount(deleteTarget.id);
      notify(`حساب «${deleteTarget.name}» غیرفعال و نشست‌های آن بسته شد.`);
      setDeleteTarget(null);
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'حذف کاربر ناموفق بود');
    }
  };

  const addRole = () => {
    const name = newRole.trim();
    if (!name) return;
    if (roles.includes(name)) {
      notify('این نقش قبلاً وجود دارد.');
      return;
    }
    setRoles((prev) => [...prev, name]);
    ROLE_PERMISSIONS[name] = ['مشاهده'];
    setNewRole('');
    setRoleOpen(false);
    notify(`نقش «${name}» ایجاد شد.`);
  };

  const removeRole = (role: string) => {
    if (accounts.some((a) => a.role === role)) {
      notify('این نقش به کاربری اختصاص یافته و قابل حذف نیست.');
      return;
    }
    setRoles((prev) => prev.filter((r) => r !== role));
    if (selectedRole === role) setSelectedRole(null);
    notify(`نقش «${role}» حذف شد.`);
  };

  const togglePermission = (permission: string) => {
    setForm((prev) => ({
      ...prev,
      permissions: prev.permissions.includes(permission)
        ? prev.permissions.filter((p) => p !== permission)
        : [...prev.permissions, permission],
    }));
  };

  const filtered = accounts.filter((account) => {
    if (roleFilter !== 'all' && account.role !== roleFilter) return false;
    if (statusFilter !== 'all' && account.status !== statusFilter) return false;
    if (search && !account.name.includes(search) && !account.email.toLowerCase().includes(search.toLowerCase()) && !account.role.includes(search)) return false;
    return true;
  });

  const exportUsers = () =>
    exportCsv('users-access', ['نام', 'ایمیل', 'نقش', 'محدوده', 'وضعیت', 'تعداد مجوز', 'مجوزها'],
      filtered.map((a) => [a.name, a.email, a.role, scopeNames(a), a.status === 'active' ? 'فعال' : 'غیرفعال', a.permissions.length, a.permissions.join(' | ')]));

  const roleUsers = selectedRole ? accounts.filter((a) => a.role === selectedRole) : [];

  if (!hasPermission('مدیریت دسترسی')) {
    return (
      <Card title="دسترسی محدود">
        <p className="text-sm text-slate-600 dark:text-slate-300">مدیریت کاربران تنها برای نقش‌های دارای مجوز «مدیریت دسترسی» امکان‌پذیر است.</p>
      </Card>
    );
  }

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">کاربران و سطوح دسترسی</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">حساب‌های واقعی سرور با نقش، مجوز و محدوده کارخانه (RBAC)</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => void load()} className="flex items-center gap-2 px-3 py-2.5 bg-[color:var(--gg-card)] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-600 dark:text-slate-300" title="به‌روزرسانی">
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          </button>
          <button onClick={exportUsers} className="flex items-center gap-2 px-4 py-2.5 bg-[color:var(--gg-card)] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700">
            <Download size={16} /> خروجی CSV
          </button>
          <button onClick={openCreate} className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-l from-emerald-600 to-emerald-500 text-white rounded-xl shadow-lg text-sm font-medium hover:shadow-emerald-500/40">
            <Plus size={18} /> کاربر جدید
          </button>
        </div>
      </div>

      {toast && (
        <div role={toast.tone === 'ok' ? 'status' : 'alert'} className={`rounded-xl border px-4 py-3 text-sm ${toast.tone === 'ok' ? 'border-brand-600/25 bg-brand-600/8 text-brand-800 dark:text-brand-300' : 'border-red-500/25 bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300'}`}>
          {toast.text}
        </div>
      )}
      {loadError && <div role="alert" className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 px-4 py-3 text-sm text-red-700 dark:text-red-300">{loadError}</div>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="text-center"><p className="text-3xl font-bold text-emerald-600">{faNum(accounts.length)}</p><p className="text-sm text-slate-500 mt-1">کل کاربران</p></Card>
        <Card className="text-center"><p className="text-3xl font-bold text-blue-600">{faNum(accounts.filter((a) => a.status === 'active').length)}</p><p className="text-sm text-slate-500 mt-1">فعال</p></Card>
        <Card className="text-center"><p className="text-3xl font-bold text-slate-500">{faNum(accounts.filter((a) => a.status !== 'active').length)}</p><p className="text-sm text-slate-500 mt-1">غیرفعال</p></Card>
        <Card className="text-center"><p className="text-3xl font-bold text-amber-600">{faNum(roles.length)}</p><p className="text-sm text-slate-500 mt-1">نقش تعریف‌شده</p></Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-48">
              <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="جستجوی نام، ایمیل یا نقش..." className="w-full pr-9 pl-3 py-2.5 rounded-xl bg-[color:var(--gg-card)] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30" />
            </div>
            <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="px-3 py-2.5 rounded-xl bg-[color:var(--gg-card)] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm dark:text-slate-200">
              <option value="all">همه نقش‌ها</option>
              {roles.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2.5 rounded-xl bg-[color:var(--gg-card)] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm dark:text-slate-200">
              <option value="all">همه وضعیت‌ها</option>
              <option value="active">فعال</option>
              <option value="inactive">غیرفعال</option>
            </select>
            <span className="text-xs text-slate-400">{faNum(filtered.length)} نتیجه</span>
          </div>

          <Card title="کاربران سیستم" subtitle="حساب‌ها روی سرور مرکزی نگهداری می‌شوند">
            <div className="overflow-x-auto -mx-6">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-700/50">
                    {['نام', 'ایمیل', 'نقش', 'محدوده', 'مجوزها', 'وضعیت', 'آخرین ورود', 'عملیات'].map((h) => (
                      <th key={h} className="text-right py-3 px-4 font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((account) => (
                    <tr key={account.id} className="border-b border-slate-50 dark:border-slate-700/30 hover:bg-slate-50 dark:hover:bg-slate-700/20">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-emerald-500 to-amber-500 flex items-center justify-center text-white text-xs font-bold">
                            {account.name.split(' ').slice(0, 2).map((p) => p.charAt(0)).join('')}
                          </div>
                          <span className="text-slate-800 dark:text-slate-200 whitespace-nowrap">{account.name}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300" dir="ltr">{account.email}</td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">{account.role}</td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">{scopeNames(account)}</td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-700 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          <Shield size={12} /> {faNum(account.permissions.length)} مجوز
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap ${account.status === 'active' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' : 'bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-400'}`}>
                          {account.status === 'active' ? 'فعال' : 'غیرفعال'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-500 text-xs whitespace-nowrap">
                        {account.last_login_at ? new Date(account.last_login_at).toLocaleDateString('fa-IR') : '—'}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1">
                          <button onClick={() => openEdit(account)} title="ویرایش و تعیین دسترسی" className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 hover:text-blue-600"><Pencil size={16} /></button>
                          <button onClick={() => void toggleStatus(account)} title={account.status === 'active' ? 'غیرفعال‌کردن' : 'فعال‌کردن'} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 hover:text-amber-600"><Power size={16} /></button>
                          <button onClick={() => setDeleteTarget(account)} disabled={account.id === currentUser?.id} title="حذف حساب" className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 hover:text-red-600 disabled:opacity-30"><Trash2 size={16} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filtered.length === 0 && (
                    <tr><td colSpan={8} className="py-8 text-center text-sm text-slate-500">کاربری با این شرایط یافت نشد.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          <Card title="نقش‌ها" action={<button onClick={() => setRoleOpen(true)} className="flex items-center gap-1 text-xs font-medium text-emerald-600 hover:text-emerald-700"><Plus size={14} /> نقش جدید</button>}>
            <div className="space-y-2">
              {roles.map((r) => {
                const count = accounts.filter((a) => a.role === r).length;
                return (
                  <div key={r} className={`px-3 py-2 rounded-lg text-sm flex items-center justify-between gap-2 ${selectedRole === r ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-300 dark:ring-emerald-700' : 'bg-slate-50 dark:bg-slate-700/30 text-slate-600 dark:text-slate-300'}`}>
                    <button onClick={() => setSelectedRole(selectedRole === r ? null : r)} className="flex-1 text-right">
                      {r} <span className="text-xs text-slate-400">({faNum(count)})</span>
                    </button>
                    <button onClick={() => removeRole(r)} title="حذف نقش" className="text-slate-400 hover:text-red-500"><Trash2 size={13} /></button>
                  </div>
                );
              })}
            </div>
            {selectedRole && (
              <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-700/50 text-sm">
                <p className="font-medium text-slate-700 dark:text-slate-200 mb-2">کاربران نقش «{selectedRole}»</p>
                {roleUsers.length ? (
                  <div className="space-y-1 text-slate-600 dark:text-slate-300">{roleUsers.map((a) => <div key={a.id}>• {a.name}</div>)}</div>
                ) : (
                  <p className="text-xs text-slate-400">کاربری به این نقش اختصاص نیافته است.</p>
                )}
              </div>
            )}
          </Card>

          <Card title="مجوزها" subtitle="مجوزهای قابل تخصیص">
            <div className="space-y-2">
              {ALL_PERMISSIONS.map((permission) => {
                const count = accounts.filter((a) => a.permissions.includes(permission)).length;
                return (
                  <button
                    key={permission}
                    onClick={() => { setEditId(null); setForm({ ...emptyForm, permissions: [permission] }); setFormOpen(true); }}
                    className="w-full flex items-center justify-between gap-2 text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/40 rounded-lg px-2 py-1.5"
                    title="ساخت کاربر با این مجوز"
                  >
                    <span className="flex items-center gap-2"><UserCheck size={14} className="text-emerald-500" />{permission}</span>
                    <span className="text-xs text-slate-400">{faNum(count)} کاربر</span>
                  </button>
                );
              })}
            </div>
          </Card>
        </div>
      </div>

      <Modal open={formOpen} title={editId ? 'ویرایش کاربر و سطح دسترسی' : 'کاربر جدید'} subtitle="حساب کاربری روی سرور ساخته می‌شود" onClose={() => { setFormOpen(false); setEditId(null); }}>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="نام و نام خانوادگی">
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputClass} placeholder="مثلاً زهرا کاظمی" required />
            </Field>
            <Field label="ایمیل سازمانی">
              <input type="email" dir="ltr" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputClass} placeholder="user@goldengroup.ir" required />
            </Field>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Field label="نقش (سطح دسترسی)">
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value, permissions: ROLE_PERMISSIONS[e.target.value] ?? form.permissions })}
                className={inputClass}
              >
                {[...new Set([...roles, form.role])].map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </Field>
            <Field label="محدوده دسترسی">
              <select value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value })} className={inputClass}>
                <option value="group">ستاد مرکزی گروه</option>
                {factories.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </Field>
            <Field label="وضعیت">
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as 'active' | 'inactive' })} className={inputClass}>
                <option value="active">فعال</option>
                <option value="inactive">غیرفعال</option>
              </select>
            </Field>
          </div>
          <Field label={editId ? 'رمز عبور جدید (خالی = بدون تغییر)' : 'رمز عبور اولیه (الزامی، حداقل ۱۰ کاراکتر)'} required={!editId} hint={editId ? 'با تغییر رمز، نشست‌های قبلی این کاربر باطل می‌شوند.' : 'رمز را به‌صورت امن به کاربر تحویل دهید؛ تغییر رمز در اولین ورود اجباری است.'}>
            <div className="relative">
              <KeyRound size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-brand-900/35" />
              <input type="text" dir="ltr" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className={`${inputClass} pr-9`} minLength={10} required={!editId} placeholder="حداقل ۱۰ کاراکتر" autoComplete="new-password" />
            </div>
          </Field>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">مجوزهای دسترسی ({faNum(form.permissions.length)} مورد)</span>
              <button type="button" onClick={() => setForm({ ...form, permissions: form.permissions.length === ALL_PERMISSIONS.length ? [] : [...ALL_PERMISSIONS] })} className="text-xs text-emerald-600 hover:text-emerald-700">
                {form.permissions.length === ALL_PERMISSIONS.length ? 'حذف همه' : 'انتخاب همه'}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 p-3">
              {ALL_PERMISSIONS.map((permission) => (
                <label key={permission} className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input type="checkbox" checked={form.permissions.includes(permission)} onChange={() => togglePermission(permission)} className="accent-emerald-600" />
                  {permission}
                </label>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button type="submit" disabled={busy} className={`${primaryButtonClass} flex-1 disabled:opacity-60`}>{busy ? 'در حال ذخیره...' : editId ? 'ذخیره تغییرات' : 'ایجاد کاربر'}</button>
            <button type="button" onClick={() => { setFormOpen(false); setEditId(null); }} className={secondaryButtonClass}>انصراف</button>
          </div>
        </form>
      </Modal>

      <Modal open={deleteTarget !== null} title="حذف کاربر" subtitle="حساب غیرفعال و نشست‌ها بسته می‌شود" onClose={() => setDeleteTarget(null)}>
        <p className="text-sm text-slate-600 dark:text-slate-300 mb-5">
          آیا از حذف کاربر «{deleteTarget?.name}» ({deleteTarget?.email}) مطمئن هستید؟ رکوردهای سامانه حذف نمی‌شوند.
        </p>
        <div className="flex items-center gap-3">
          <button onClick={() => void removeUser()} className="flex-1 px-4 py-2.5 rounded-xl bg-red-600 text-white text-sm font-medium hover:bg-red-700">حذف کاربر</button>
          <button onClick={() => setDeleteTarget(null)} className={secondaryButtonClass}>انصراف</button>
        </div>
      </Modal>

      <Modal open={roleOpen} title="نقش جدید" subtitle="یک نقش سازمانی تازه تعریف کنید" onClose={() => setRoleOpen(false)}>
        <form onSubmit={(e) => { e.preventDefault(); addRole(); }} className="space-y-4">
          <Field label="نام نقش">
            <input value={newRole} onChange={(e) => setNewRole(e.target.value)} className={inputClass} placeholder="مثلاً مدیر بازرگانی" required />
          </Field>
          <p className="text-xs text-slate-500">پس از ایجاد، می‌توانید مجوزهای این نقش را هنگام ساخت یا ویرایش کاربر تعیین کنید.</p>
          <div className="flex items-center gap-3">
            <button type="submit" className={`${primaryButtonClass} flex-1`}>ایجاد نقش</button>
            <button type="button" onClick={() => setRoleOpen(false)} className={secondaryButtonClass}>انصراف</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
