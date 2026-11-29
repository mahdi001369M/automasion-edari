import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { usePersistedState, faNum } from '../lib/ui';
import { tasks as mockTasks } from '../data/mockData';
import type { Task, Priority } from '../types';
import { StatusBadge, PriorityBadge } from '../components/ui/Badge';
import { Card, EmptyState } from '../components/ui/Card';
import { Drawer, Modal, Field, inputClass, textareaClass, primaryButtonClass, secondaryButtonClass } from '../components/ui/Modal';
import { useApp } from '../context/AppContext';
import { Plus, Kanban, List, Calendar, Search, Trash2, Pencil, History, GripVertical } from 'lucide-react';

interface TaskForm {
  title: string;
  description: string;
  assignee: string;
  deadline: string;
  priority: Priority;
  status: Task['status'];
  progress: number;
}

const emptyForm: TaskForm = {
  title: '', description: '', assignee: '', deadline: '', priority: 'medium', status: 'todo', progress: 0,
};

const COLUMNS: { id: Task['status']; title: string; color: string }[] = [
  { id: 'todo', title: 'انجام‌نشده', color: 'bg-brand-900/30' },
  { id: 'in-progress', title: 'در حال انجام', color: 'bg-sky-500' },
  { id: 'review', title: 'در بررسی', color: 'bg-violet-500' },
  { id: 'done', title: 'انجام شده', color: 'bg-brand-600' },
];

export function Tasks() {
  const { selectedFactory } = useApp();
  const [list, setList] = usePersistedState<Task[]>('gg_tasks_v1', mockTasks);
  const [view, setView] = useState<'kanban' | 'list' | 'calendar'>('kanban');
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [detail, setDetail] = useState<Task | null>(null);
  const [form, setForm] = useState<TaskForm>(emptyForm);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | Task['status']>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | Priority>('all');
  const [selected, setSelected] = useState<string[]>([]);
  const [toast, setToast] = useState<{ text: string; tone: 'ok' | 'error' } | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const notify = (text: string, tone: 'ok' | 'error' = 'ok') => {
    setToast({ text, tone });
    window.setTimeout(() => setToast(null), 3500);
  };

  const filtered = useMemo(() => {
    const term = query.trim();
    return list.filter((task) => {
      if (selectedFactory !== 'all' && task.factoryId !== selectedFactory) return false;
      if (statusFilter !== 'all' && task.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && task.priority !== priorityFilter) return false;
      if (!term) return true;
      return [task.title, task.description, task.assignee, task.deadline].some((value) => String(value ?? '').includes(term));
    });
  }, [list, selectedFactory, statusFilter, priorityFilter, query]);

  const deadlines = Array.from(new Set(filtered.map((task) => task.deadline))).sort();

  const openCreate = () => {
    setEditId(null);
    setForm(emptyForm);
    setOpen(true);
  };

  const openEdit = (task: Task) => {
    setEditId(task.id);
    setForm({
      title: task.title,
      description: task.description,
      assignee: task.assignee,
      deadline: task.deadline,
      priority: task.priority,
      status: task.status,
      progress: task.progress,
    });
    setDetail(null);
    setOpen(true);
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.title.trim()) {
      notify('عنوان وظیفه الزامی است.', 'error');
      return;
    }
    if (editId) {
      setList((prev) => prev.map((task) => (task.id === editId
        ? {
          ...task,
          title: form.title.trim(),
          description: form.description.trim(),
          assignee: form.assignee.trim() || '-',
          deadline: form.deadline.trim() || '-',
          priority: form.priority,
          status: form.status,
          progress: form.status === 'done' ? 100 : Math.min(100, Math.max(0, form.progress)),
        }
        : task)));
      notify('وظیفه ویرایش شد.');
    } else {
      const task: Task = {
        id: `t-${Date.now()}`,
        title: form.title.trim(),
        description: form.description.trim(),
        assignee: form.assignee.trim() || '-',
        supervisor: '-',
        priority: form.priority,
        status: form.status,
        progress: form.status === 'done' ? 100 : Math.min(100, Math.max(0, form.progress)),
        deadline: form.deadline.trim() || '-',
        factoryId: selectedFactory === 'all' ? 'golden' : selectedFactory,
        createdAt: new Date().toLocaleDateString('fa-IR'),
      };
      setList((prev) => [task, ...prev]);
      notify('وظیفه جدید ثبت شد.');
    }
    setForm(emptyForm);
    setEditId(null);
    setOpen(false);
  };

  const changeStatus = (task: Task, status: Task['status']) => {
    setList((prev) => prev.map((item) => (item.id === task.id
      ? { ...item, status, progress: status === 'done' ? 100 : item.progress }
      : item)));
    notify(`وضعیت «${task.title}» به ${COLUMNS.find((column) => column.id === status)?.title} تغییر کرد.`);
  };

  const remove = (task: Task) => {
    if (!window.confirm(`وظیفه «${task.title}» حذف شود؟`)) return;
    setList((prev) => prev.filter((item) => item.id !== task.id));
    setSelected((prev) => prev.filter((id) => id !== task.id));
    setDetail(null);
    notify('وظیفه حذف شد.');
  };

  const bulkStatus = (status: Task['status']) => {
    if (!selected.length) return;
    setList((prev) => prev.map((task) => (selected.includes(task.id) ? { ...task, status, progress: status === 'done' ? 100 : task.progress } : task)));
    notify(`وضعیت ${faNum(selected.length)} وظیفه به‌روزرسانی شد.`);
    setSelected([]);
  };

  const bulkDelete = () => {
    if (!selected.length) return;
    if (!window.confirm(`${faNum(selected.length)} وظیفه انتخاب‌شده حذف شود؟`)) return;
    setList((prev) => prev.filter((task) => !selected.includes(task.id)));
    notify(`${faNum(selected.length)} وظیفه حذف شد.`);
    setSelected([]);
  };

  const toggleSelect = (id: string) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const onDrop = (status: Task['status']) => {
    const task = list.find((item) => item.id === draggingId);
    setDraggingId(null);
    if (!task || task.status === status) return;
    changeStatus(task, status);
  };

  return (
    <div className="animate-fadeIn space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-brand-900 sm:text-2xl dark:text-cream-50">وظایف و پروژه‌ها</h1>
          <p className="mt-1 text-xs text-brand-900/55 sm:text-sm dark:text-brand-300">مدیریت وظایف، پیشرفت و مهلت‌ها — {faNum(filtered.length)} مورد در نمای فعلی</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl border border-brand-900/12 bg-[color:var(--gg-card)] p-1 dark:border-brand-300/15 dark:bg-brand-900">
            {[
              { id: 'kanban' as const, icon: Kanban, label: 'کانبان' },
              { id: 'list' as const, icon: List, label: 'لیست' },
              { id: 'calendar' as const, icon: Calendar, label: 'تقویم' },
            ].map((option) => (
              <button
                key={option.id}
                onClick={() => setView(option.id)}
                aria-pressed={view === option.id}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs transition-colors ${view === option.id ? 'bg-brand-700 text-cream-50' : 'text-brand-900/60 hover:text-brand-900 dark:text-brand-300'}`}
              >
                <option.icon size={15} /> {option.label}
              </button>
            ))}
          </div>
          <button onClick={openCreate} className={primaryButtonClass}><Plus size={17} /> وظیفه جدید</button>
        </div>
      </div>

      {toast && (
        <div role={toast.tone === 'ok' ? 'status' : 'alert'} className={`rounded-xl border px-4 py-2.5 text-sm ${toast.tone === 'ok' ? 'border-brand-600/25 bg-brand-600/8 text-brand-800 dark:text-brand-300' : 'border-red-500/25 bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300'}`}>
          {toast.text}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-52 flex-1">
          <Search size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-brand-900/35" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="جست‌وجوی زنده در عنوان، مسئول و مهلت..."
            aria-label="جست‌وجوی وظایف"
            className={`${inputClass} pr-9`}
          />
        </div>
        <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)} aria-label="فیلتر وضعیت" className={`${inputClass} w-auto`}>
          <option value="all">همه وضعیت‌ها</option>
          {COLUMNS.map((column) => <option key={column.id} value={column.id}>{column.title}</option>)}
        </select>
        <select value={priorityFilter} onChange={(event) => setPriorityFilter(event.target.value as typeof priorityFilter)} aria-label="فیلتر اولویت" className={`${inputClass} w-auto`}>
          <option value="all">همه اولویت‌ها</option>
          <option value="urgent">فوری</option>
          <option value="high">بالا</option>
          <option value="medium">متوسط</option>
          <option value="low">پایین</option>
        </select>
      </div>

      {selected.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-gold-600/30 bg-gold-300/20 px-3 py-2 text-xs text-brand-900 dark:border-gold-500/25 dark:bg-gold-500/10 dark:text-gold-300">
          <span className="font-semibold">{faNum(selected.length)} وظیفه انتخاب شده</span>
          <select onChange={(event) => { if (event.target.value) bulkStatus(event.target.value as Task['status']); }} defaultValue="" aria-label="تغییر گروهی وضعیت" className="rounded-lg border border-brand-900/15 bg-[color:var(--gg-card)] px-2 py-1 dark:bg-brand-900">
            <option value="">تغییر گروهی وضعیت...</option>
            {COLUMNS.map((column) => <option key={column.id} value={column.id}>{column.title}</option>)}
          </select>
          <button onClick={bulkDelete} className="rounded-lg bg-red-500/10 px-2 py-1 font-semibold text-red-700 hover:bg-red-500/20">حذف گروهی</button>
          <button onClick={() => setSelected([])} className="rounded-lg px-2 py-1 font-semibold hover:bg-brand-900/8">لغو انتخاب</button>
        </div>
      )}

      {view === 'kanban' && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          {COLUMNS.map((column) => {
            const items = filtered.filter((task) => task.status === column.id);
            return (
              <div
                key={column.id}
                onDragOver={(event) => event.preventDefault()}
                onDrop={() => onDrop(column.id)}
                className="rounded-2xl border border-brand-900/8 bg-[color:var(--gg-card)]/60 p-3 dark:border-brand-300/10 dark:bg-brand-900/40"
              >
                <div className="mb-3 flex items-center gap-2">
                  <span className={`h-2.5 w-2.5 rounded-full ${column.color}`} aria-hidden />
                  <h3 className="text-xs font-bold text-brand-900 dark:text-cream-100">{column.title}</h3>
                  <span className="tabular rounded-full bg-brand-900/8 px-2 py-0.5 text-[10px] font-semibold text-brand-900/60 dark:bg-brand-300/12 dark:text-brand-300">{faNum(items.length)}</span>
                </div>
                <div className="space-y-2">
                  {items.map((task) => (
                    <article
                      key={task.id}
                      draggable
                      onDragStart={() => setDraggingId(task.id)}
                      onDragEnd={() => setDraggingId(null)}
                      className={`group cursor-grab rounded-xl border border-brand-900/8 bg-[color:var(--gg-card)] p-3 shadow-sm transition-all hover:border-gold-500/40 hover:shadow-md active:cursor-grabbing dark:border-brand-300/10 dark:bg-brand-900 ${draggingId === task.id ? 'opacity-50' : ''}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button onClick={() => setDetail(task)} className="flex-1 text-right">
                          <h4 className="text-xs font-semibold text-brand-900 dark:text-cream-50">{task.title}</h4>
                          {task.description && <p className="mt-1 line-clamp-2 text-[11px] leading-5 text-brand-900/50 dark:text-brand-300">{task.description}</p>}
                        </button>
                        <GripVertical size={14} className="mt-0.5 shrink-0 text-brand-900/20 group-hover:text-brand-900/40" aria-hidden />
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-brand-900/50 dark:text-brand-300">
                        <span className="truncate">{task.assignee}</span>
                        <span className="tabular shrink-0">{task.deadline}</span>
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <PriorityBadge priority={task.priority} />
                        {task.progress > 0 && (
                          <span className="tabular text-[10px] font-semibold text-brand-700 dark:text-brand-300">{faNum(task.progress)}٪</span>
                        )}
                      </div>
                      {task.progress > 0 && (
                        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-brand-900/8 dark:bg-brand-300/10">
                          <div className="h-full rounded-full bg-gradient-to-l from-brand-700 to-brand-500" style={{ width: `${task.progress}%` }} />
                        </div>
                      )}
                    </article>
                  ))}
                  {items.length === 0 && <p className="py-4 text-center text-[11px] text-brand-900/40 dark:text-brand-300/60">وظیفه‌ای در این ستون نیست</p>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {view === 'list' && (
        <Card padded={false}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-brand-900/8 text-brand-900/55 dark:border-brand-300/10 dark:text-brand-300">
                  <th className="w-10 px-3 py-3">
                    <input
                      type="checkbox"
                      aria-label="انتخاب همه"
                      checked={filtered.length > 0 && selected.length === filtered.length}
                      onChange={(event) => setSelected(event.target.checked ? filtered.map((task) => task.id) : [])}
                    />
                  </th>
                  {['عنوان', 'مسئول', 'اولویت', 'پیشرفت', 'مهلت', 'وضعیت', 'عملیات'].map((header) => (
                    <th key={header} className="whitespace-nowrap px-3 py-3 text-right text-xs font-semibold">{header}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((task) => (
                  <tr key={task.id} className="border-b border-brand-900/5 transition-colors hover:bg-cream-50 dark:border-brand-300/5 dark:hover:bg-brand-300/5">
                    <td className="px-3 py-2.5"><input type="checkbox" aria-label={`انتخاب ${task.title}`} checked={selected.includes(task.id)} onChange={() => toggleSelect(task.id)} /></td>
                    <td className="px-3 py-2.5">
                      <button onClick={() => setDetail(task)} className="text-right text-xs font-semibold text-brand-900 hover:text-gold-700 dark:text-cream-50">{task.title}</button>
                    </td>
                    <td className="px-3 py-2.5 text-xs text-brand-900/70 dark:text-brand-300">{task.assignee}</td>
                    <td className="px-3 py-2.5"><PriorityBadge priority={task.priority} /></td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-brand-900/8 dark:bg-brand-300/10">
                          <div className="h-full rounded-full bg-brand-600" style={{ width: `${task.progress}%` }} />
                        </div>
                        <span className="tabular text-[10px] text-brand-900/55 dark:text-brand-300">{faNum(task.progress)}٪</span>
                      </div>
                    </td>
                    <td className="tabular whitespace-nowrap px-3 py-2.5 text-xs text-brand-900/70 dark:text-brand-300">{task.deadline}</td>
                    <td className="px-3 py-2.5"><StatusBadge status={task.status} /></td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-1">
                        <button onClick={() => openEdit(task)} aria-label="ویرایش" title="ویرایش" className="rounded-lg p-1.5 text-brand-700/70 hover:bg-brand-900/6 dark:text-brand-300"><Pencil size={14} /></button>
                        <button onClick={() => remove(task)} aria-label="حذف" title="حذف" className="rounded-lg p-1.5 text-brand-700/70 hover:bg-red-50 hover:text-red-600 dark:text-brand-300"><Trash2 size={14} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filtered.length === 0 && <EmptyState icon={<Kanban size={22} />} title="وظیفه‌ای یافت نشد" description="فیلترها را تغییر دهید یا وظیفه جدید ثبت کنید." />}
          </div>
        </Card>
      )}

      {view === 'calendar' && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {deadlines.map((date) => (
            <Card key={date} title={`مهلت ${date}`} subtitle={`${faNum(filtered.filter((task) => task.deadline === date).length)} وظیفه`}>
              <div className="space-y-2">
                {filtered.filter((task) => task.deadline === date).map((task) => (
                  <button key={task.id} onClick={() => setDetail(task)} className="w-full rounded-xl bg-brand-900/4 p-3 text-right transition-colors hover:bg-brand-900/8 dark:bg-brand-300/8">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-semibold text-brand-900 dark:text-cream-50">{task.title}</p>
                      <PriorityBadge priority={task.priority} />
                    </div>
                    <p className="mt-1 text-[11px] text-brand-900/50 dark:text-brand-300">{task.assignee}</p>
                  </button>
                ))}
              </div>
            </Card>
          ))}
          {deadlines.length === 0 && <Card><EmptyState icon={<Calendar size={22} />} title="نبود اطلاعات" description="وظیفه‌ای برای نمایش در تقویم نیست." /></Card>}
        </div>
      )}

      {/* جزئیات */}
      <Drawer open={!!detail} title={detail?.title ?? 'جزئیات وظیفه'} subtitle="اطلاعات کامل و تغییر سریع وضعیت" onClose={() => setDetail(null)}>
        {detail && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={detail.status} />
              <PriorityBadge priority={detail.priority} />
              <span className="tabular text-[11px] text-brand-900/50 dark:text-brand-300">پیشرفت {faNum(detail.progress)}٪</span>
            </div>
            <p className="text-xs leading-6 text-brand-900/70 dark:text-brand-300">{detail.description || 'توضیحی ثبت نشده است.'}</p>
            <dl className="grid grid-cols-2 gap-2 text-xs">
              {[['مسئول', detail.assignee], ['ناظر', detail.supervisor], ['مهلت', detail.deadline], ['تاریخ ثبت', detail.createdAt], ['شناسه', detail.id], ['مجموعه', detail.factoryId]].map(([label, value]) => (
                <div key={String(label)} className="rounded-xl bg-brand-900/4 p-2.5 dark:bg-brand-300/8">
                  <dt className="text-[10px] text-brand-900/45 dark:text-brand-300">{label}</dt>
                  <dd className="mt-0.5 break-all font-semibold text-brand-900 dark:text-cream-50">{value || '—'}</dd>
                </div>
              ))}
            </dl>
            <div>
              <p className="mb-1.5 text-xs font-semibold text-brand-900/70 dark:text-brand-300">تغییر وضعیت</p>
              <div className="flex flex-wrap gap-1.5">
                {COLUMNS.map((column) => (
                  <button
                    key={column.id}
                    onClick={() => { changeStatus(detail, column.id); setDetail({ ...detail, status: column.id }); }}
                    disabled={detail.status === column.id}
                    className="rounded-lg border border-brand-900/12 px-2.5 py-1 text-[11px] font-medium text-brand-900 transition-colors hover:border-gold-500/50 disabled:opacity-40 dark:border-brand-300/15 dark:text-brand-300"
                  >
                    {column.title}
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

      <Modal open={open} title={editId ? 'ویرایش وظیفه' : 'وظیفه جدید'} subtitle="جزئیات وظیفه را وارد کنید" onClose={() => setOpen(false)}>
        <form onSubmit={submit} className="space-y-4">
          <Field label="عنوان وظیفه" required>
            <input type="text" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} className={inputClass} placeholder="مثلاً تهیه گزارش ماهانه" required />
          </Field>
          <Field label="توضیحات">
            <textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className={textareaClass} placeholder="شرح وظیفه..." />
          </Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="مسئول اجرا">
              <input type="text" value={form.assignee} onChange={(event) => setForm({ ...form, assignee: event.target.value })} className={inputClass} placeholder="نام مسئول" />
            </Field>
            <Field label="مهلت انجام" hint="تاریخ شمسی، مثلاً ۱۴۰۴/۰۱/۱۵">
              <input type="text" value={form.deadline} onChange={(event) => setForm({ ...form, deadline: event.target.value })} className={inputClass} placeholder="1404/01/15" />
            </Field>
            <Field label="اولویت">
              <select value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value as Priority })} className={inputClass}>
                <option value="low">پایین</option>
                <option value="medium">متوسط</option>
                <option value="high">بالا</option>
                <option value="urgent">فوری</option>
              </select>
            </Field>
            <Field label="وضعیت">
              <select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as Task['status'] })} className={inputClass}>
                {COLUMNS.map((column) => <option key={column.id} value={column.id}>{column.title}</option>)}
              </select>
            </Field>
          </div>
          <Field label={`پیشرفت: ${faNum(form.progress)}٪`}>
            <input type="range" min={0} max={100} step={5} value={form.progress} onChange={(event) => setForm({ ...form, progress: Number(event.target.value) })} className="w-full accent-brand-700" />
          </Field>
          <div className="flex items-center gap-3 pt-1">
            <button type="submit" className={`${primaryButtonClass} flex-1`}>{editId ? 'ذخیره تغییرات' : 'ثبت وظیفه'}</button>
            <button type="button" onClick={() => setOpen(false)} className={secondaryButtonClass}>انصراف</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
