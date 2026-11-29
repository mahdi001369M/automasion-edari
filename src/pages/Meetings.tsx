import { useState } from 'react';
import { usePersistedState } from '../lib/ui';
import { meetings as mockMeetings } from '../data/mockData';
import type { Meeting } from '../types';
import { StatusBadge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { Modal, Field, inputClass, primaryButtonClass, secondaryButtonClass } from '../components/ui/Modal';
import { useApp } from '../context/AppContext';
import { Plus, MapPin, Users } from 'lucide-react';

interface MeetingForm {
  title: string;
  date: string;
  time: string;
  location: string;
  agenda: string;
  participants: string;
}

const emptyForm: MeetingForm = {
  title: '',
  date: '',
  time: '',
  location: '',
  agenda: '',
  participants: '',
};

export function Meetings() {
  const { selectedFactory } = useApp();
  const [list, setList] = usePersistedState<Meeting[]>('gg_meetings_v1', mockMeetings);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<MeetingForm>(emptyForm);

  const filtered = list.filter(m => selectedFactory === 'all' || m.factoryId === selectedFactory);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const meeting: Meeting = {
      id: `m-${Date.now()}`,
      title: form.title.trim(),
      date: form.date.trim() || new Date().toLocaleDateString('fa-IR'),
      time: form.time.trim() || '—',
      location: form.location.trim() || '—',
      factoryId: selectedFactory === 'all' ? 'golden' : selectedFactory,
      participants: form.participants.split('،').map(p => p.trim()).filter(Boolean),
      agenda: form.agenda.trim(),
      status: 'scheduled',
      minutes: '',
      resolutions: [],
    };
    setList(prev => [meeting, ...prev]);
    setForm(emptyForm);
    setOpen(false);
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">جلسات و مصوبات</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">مدیریت جلسات، صورت‌جلسات و پیگیری مصوبات</p>
        </div>
        <button
          onClick={() => setOpen(true)}
          className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-l from-emerald-600 to-emerald-500 text-white rounded-xl shadow-lg shadow-emerald-500/25 hover:shadow-emerald-500/40 transition-all text-sm font-medium"
        >
          <Plus size={18} />
          تعریف جلسه جدید
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {filtered.map((m) => (
          <Card key={m.id} title={m.title} subtitle={`${m.date} - ${m.time}`}>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
              <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
                <MapPin size={16} className="text-slate-400" />
                {m.location}
              </div>
              <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
                <Users size={16} className="text-slate-400" />
                {m.participants.length} شرکت‌کننده
              </div>
              <div className="flex items-center gap-2 text-sm">
                <StatusBadge status={m.status} />
              </div>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 mb-4">{m.agenda}</p>
            {m.resolutions.length > 0 && (
              <div className="border-t border-slate-100 dark:border-slate-700/50 pt-4">
                <h4 className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-3">مصوبات</h4>
                <div className="space-y-2">
                  {m.resolutions.map((r) => (
                    <div key={r.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-700/30">
                      <div className="flex-1">
                        <p className="text-sm text-slate-800 dark:text-slate-200">{r.text}</p>
                        <p className="text-xs text-slate-500 mt-1">مسئول: {r.assignee} | مهلت: {r.deadline}</p>
                      </div>
                      <StatusBadge status={r.status} />
                    </div>
                  ))}
                </div>
              </div>
            )}
            {m.minutes && (
              <div className="border-t border-slate-100 dark:border-slate-700/50 pt-4 mt-4">
                <h4 className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-2">صورت‌جلسه</h4>
                <p className="text-sm text-slate-600 dark:text-slate-300">{m.minutes}</p>
              </div>
            )}
          </Card>
        ))}
        {filtered.length === 0 && (
          <Card>
            <p className="text-center text-sm text-slate-500 dark:text-slate-400 py-6">جلسه‌ای برای این مجموعه ثبت نشده است.</p>
          </Card>
        )}
      </div>

      <Modal open={open} title="تعریف جلسه جدید" subtitle="زمان، مکان و دستور جلسه را وارد کنید" onClose={() => setOpen(false)}>
        <form onSubmit={submit} className="space-y-4">
          <Field label="عنوان جلسه">
            <input type="text" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputClass} placeholder="مثلاً جلسه هماهنگی تولید" required />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="تاریخ">
              <input type="text" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className={inputClass} placeholder="1403/09/01" />
            </Field>
            <Field label="ساعت">
              <input type="text" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} className={inputClass} placeholder="10:00" />
            </Field>
          </div>
          <Field label="مکان">
            <input type="text" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className={inputClass} placeholder="سالن جلسات" />
          </Field>
          <Field label="شرکت‌کنندگان (با ویرگول فارسی جدا کنید)">
            <input type="text" value={form.participants} onChange={(e) => setForm({ ...form, participants: e.target.value })} className={inputClass} placeholder="علی رضایی، فاطمه محمدی" />
          </Field>
          <Field label="دستور جلسه">
            <textarea value={form.agenda} onChange={(e) => setForm({ ...form, agenda: e.target.value })} className={`${inputClass} h-24 resize-none`} placeholder="موضوعات مورد بررسی..." />
          </Field>
          <div className="flex items-center gap-3 pt-2">
            <button type="submit" className={`${primaryButtonClass} flex-1`}>ثبت جلسه</button>
            <button type="button" onClick={() => setOpen(false)} className={secondaryButtonClass}>انصراف</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
