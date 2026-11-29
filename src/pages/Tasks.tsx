import { useState } from 'react';
import { usePersistedState } from '../lib/ui';
import { tasks as mockTasks } from '../data/mockData';
import type { Task, Priority } from '../types';
import { StatusBadge, PriorityBadge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { Modal, Field, inputClass, primaryButtonClass, secondaryButtonClass } from '../components/ui/Modal';
import { useApp } from '../context/AppContext';
import { Plus, Kanban, List, Calendar } from 'lucide-react';

interface TaskForm {
  title: string;
  description: string;
  assignee: string;
  deadline: string;
  priority: Priority;
  status: Task['status'];
}

const emptyForm: TaskForm = {
  title: '',
  description: '',
  assignee: '',
  deadline: '',
  priority: 'medium',
  status: 'todo',
};

export function Tasks() {
  const { selectedFactory } = useApp();
  const [list, setList] = usePersistedState<Task[]>('gg_tasks_v1', mockTasks);
  const [view, setView] = useState('kanban');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<TaskForm>(emptyForm);

  const columns = [
    { id: 'todo', title: 'انجام‌نشده', color: 'bg-slate-400' },
    { id: 'in-progress', title: 'در حال انجام', color: 'bg-blue-500' },
    { id: 'review', title: 'در بررسی', color: 'bg-purple-500' },
    { id: 'done', title: 'انجام شده', color: 'bg-emerald-500' },
  ];

  const filtered = list.filter(t => selectedFactory === 'all' || t.factoryId === selectedFactory);
  const deadlines = Array.from(new Set(filtered.map(t => t.deadline))).sort();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const task: Task = {
      id: `t-${Date.now()}`,
      title: form.title.trim(),
      description: form.description.trim(),
      assignee: form.assignee.trim() || '-',
      supervisor: '-',
      priority: form.priority,
      status: form.status,
      progress: form.status === 'done' ? 100 : 0,
      deadline: form.deadline.trim() || '-',
      factoryId: selectedFactory === 'all' ? 'golden' : selectedFactory,
      createdAt: new Date().toLocaleDateString('fa-IR'),
    };
    setList(prev => [task, ...prev]);
    setForm(emptyForm);
    setOpen(false);
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">وظایف و پروژه‌ها</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">مدیریت وظایف، پروژه‌ها و پیگیری پیشرفت</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-1">
            {[
              { id: 'kanban', icon: Kanban, label: 'کانبان' },
              { id: 'list', icon: List, label: 'لیست' },
              { id: 'calendar', icon: Calendar, label: 'تقویم' },
            ].map((v) => (
              <button
                key={v.id}
                onClick={() => setView(v.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm transition-colors ${
                  view === v.id ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                <v.icon size={16} />
                {v.label}
              </button>
            ))}
          </div>
          <button
            onClick={() => setOpen(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-l from-emerald-600 to-emerald-500 text-white rounded-xl shadow-lg shadow-emerald-500/25 hover:shadow-emerald-500/40 transition-all text-sm font-medium"
          >
            <Plus size={18} />
            وظیفه جدید
          </button>
        </div>
      </div>

      {/* Kanban Board */}
      {view === 'kanban' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {columns.map((col) => (
            <div key={col.id} className="rounded-2xl bg-slate-100/50 dark:bg-slate-800/30 p-4">
              <div className="flex items-center gap-2 mb-4">
                <div className={`w-3 h-3 rounded-full ${col.color}`} />
                <h3 className="font-semibold text-slate-700 dark:text-slate-200 text-sm">{col.title}</h3>
                <span className="text-xs text-slate-400 bg-slate-200 dark:bg-slate-700 px-2 py-0.5 rounded-full">
                  {filtered.filter(t => t.status === col.id).length}
                </span>
              </div>
              <div className="space-y-3">
                {filtered.filter(t => t.status === col.id).map((task) => (
                  <div key={task.id} className="bg-white dark:bg-slate-800 rounded-xl p-4 shadow-sm border border-slate-200/60 dark:border-slate-700/60 hover:shadow-md transition-shadow cursor-pointer">
                    <div className="flex items-start justify-between mb-2">
                      <h4 className="text-sm font-medium text-slate-800 dark:text-slate-200">{task.title}</h4>
                      <PriorityBadge priority={task.priority} />
                    </div>
                    <p className="text-xs text-slate-500 mb-3 line-clamp-2">{task.description}</p>
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span>{task.assignee}</span>
                      <span>{task.deadline}</span>
                    </div>
                    {task.progress > 0 && task.progress < 100 && (
                      <div className="mt-2 h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                        <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${task.progress}%` }} />
                      </div>
                    )}
                  </div>
                ))}
                {filtered.filter(t => t.status === col.id).length === 0 && (
                  <p className="text-xs text-slate-400 text-center py-4">وظیفه‌ای در این ستون نیست</p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {view === 'list' && (
        <Card>
          <div className="overflow-x-auto -mx-6">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-700/50">
                  <th className="text-right py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">عنوان</th>
                  <th className="text-right py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">مسئول</th>
                  <th className="text-right py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">اولویت</th>
                  <th className="text-right py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">پیشرفت</th>
                  <th className="text-right py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">مهلت</th>
                  <th className="text-right py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">وضعیت</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((task) => (
                  <tr key={task.id} className="border-b border-slate-50 dark:border-slate-700/30 hover:bg-slate-50 dark:hover:bg-slate-700/20">
                    <td className="py-3 px-4 text-slate-800 dark:text-slate-200">{task.title}</td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{task.assignee}</td>
                    <td className="py-3 px-4"><PriorityBadge priority={task.priority} /></td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <div className="w-20 h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                          <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${task.progress}%` }} />
                        </div>
                        <span className="text-xs text-slate-500">{task.progress}%</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{task.deadline}</td>
                    <td className="py-3 px-4"><StatusBadge status={task.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {view === 'calendar' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {deadlines.map((date) => (
            <div key={date} className="rounded-2xl border border-slate-200/60 dark:border-slate-700/60 bg-white dark:bg-slate-800/80 p-4 shadow-sm">
              <div className="flex items-center gap-2 mb-3">
                <Calendar size={16} className="text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200">مهلت {date}</h3>
              </div>
              <div className="space-y-2">
                {filtered.filter(t => t.deadline === date).map((task) => (
                  <div key={task.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-700/30">
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <p className="text-sm text-slate-800 dark:text-slate-200">{task.title}</p>
                      <PriorityBadge priority={task.priority} />
                    </div>
                    <p className="text-xs text-slate-500">{task.assignee}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
          {deadlines.length === 0 && (
            <Card><p className="text-center text-sm text-slate-500 dark:text-slate-400 py-6">وظیفه‌ای برای نمایش در تقویم نیست.</p></Card>
          )}
        </div>
      )}

      <Modal open={open} title="وظیفه جدید" subtitle="جزئیات وظیفه را وارد کنید" onClose={() => setOpen(false)}>
        <form onSubmit={submit} className="space-y-4">
          <Field label="عنوان وظیفه">
            <input type="text" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputClass} placeholder="مثلاً تهیه گزارش ماهانه" required />
          </Field>
          <Field label="توضیحات">
            <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={`${inputClass} h-20 resize-none`} placeholder="شرح وظیفه..." />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="مسئول اجرا">
              <input type="text" value={form.assignee} onChange={(e) => setForm({ ...form, assignee: e.target.value })} className={inputClass} placeholder="نام مسئول" />
            </Field>
            <Field label="مهلت انجام">
              <input type="text" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} className={inputClass} placeholder="1403/09/10" />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="اولویت">
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as Priority })} className={inputClass}>
                <option value="low">پایین</option>
                <option value="medium">متوسط</option>
                <option value="high">بالا</option>
                <option value="urgent">فوری</option>
              </select>
            </Field>
            <Field label="وضعیت">
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as Task['status'] })} className={inputClass}>
                <option value="todo">انجام‌نشده</option>
                <option value="in-progress">در حال انجام</option>
                <option value="review">در بررسی</option>
                <option value="done">انجام شده</option>
              </select>
            </Field>
          </div>
          <div className="flex items-center gap-3 pt-2">
            <button type="submit" className={`${primaryButtonClass} flex-1`}>ثبت وظیفه</button>
            <button type="button" onClick={() => setOpen(false)} className={secondaryButtonClass}>انصراف</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
