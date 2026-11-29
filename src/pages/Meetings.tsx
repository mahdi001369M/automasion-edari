import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { usePersistedState, faNum } from '../lib/ui';
import { meetings as mockMeetings } from '../data/mockData';
import type { Meeting } from '../types';
import { StatusBadge } from '../components/ui/Badge';
import { Card, EmptyState, StatCard } from '../components/ui/Card';
import { Drawer, Modal, Field, inputClass, textareaClass, primaryButtonClass, secondaryButtonClass } from '../components/ui/Modal';
import { useApp } from '../context/AppContext';
import { Plus, MapPin, Users, Search, Pencil, Trash2, History, CalendarDays, CheckCircle2, ClipboardList } from 'lucide-react';

interface MeetingForm {
  title: string;
  date: string;
  time: string;
  location: string;
  agenda: string;
  participants: string;
  minutes: string;
  status: Meeting['status'];
}

const emptyForm: MeetingForm = {
  title: '', date: '', time: '', location: '', agenda: '', participants: '', minutes: '', status: 'scheduled',
};

const STATUS_LABELS: { value: Meeting['status']; label: string }[] = [
  { value: 'scheduled', label: 'برنامه‌ریزی‌شده' },
  { value: 'in-progress', label: 'در حال برگزاری' },
  { value: 'completed', label: 'برگزارشده' },
  { value: 'cancelled', label: 'لغو‌شده' },
];

export function Meetings() {
  const { selectedFactory } = useApp();
  const [list, setList] = usePersistedState<Meeting[]>('gg_meetings_v1', mockMeetings);
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [detail, setDetail] = useState<Meeting | null>(null);
  const [form, setForm] = useState<MeetingForm>(emptyForm);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | Meeting['status']>('all');
  const [toast, setToast] = useState<{ text: string; tone: 'ok' | 'error' } | null>(null);

  const notify = (text: string, tone: 'ok' | 'error' = 'ok') => {
    setToast({ text, tone });
    window.setTimeout(() => setToast(null), 3500);
  };

  const scoped = list.filter((meeting) => selectedFactory === 'all' || meeting.factoryId === selectedFactory);

  const filtered = useMemo(() => {
    const term = query.trim();
    return scoped.filter((meeting) => {
      if (statusFilter !== 'all' && meeting.status !== statusFilter) return false;
      if (!term) return true;
      return [meeting.title, meeting.agenda, meeting.location, meeting.date, meeting.minutes, ...(meeting.participants ?? [])].some((value) => String(value ?? '').includes(term));
    });
  }, [scoped, statusFilter, query]);

  const pendingResolutions = scoped.flatMap((meeting) => meeting.resolutions.filter((resolution) => resolution.status !== 'completed'));

  const openCreate = () => {
    setEditId(null);
    setForm(emptyForm);
    setOpen(true);
  };

  const openEdit = (meeting: Meeting) => {
    setEditId(meeting.id);
    setForm({
      title: meeting.title,
      date: meeting.date,
      time: meeting.time,
      location: meeting.location,
      agenda: meeting.agenda,
      participants: (meeting.participants ?? []).join('، '),
      minutes: meeting.minutes,
      status: meeting.status,
    });
    setDetail(null);
    setOpen(true);
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.title.trim()) {
      notify('عنوان جلسه الزامی است.', 'error');
      return;
    }
    const participants = form.participants.split(/[،,]/).map((item) => item.trim()).filter(Boolean);
    if (editId) {
      setList((prev) => prev.map((meeting) => (meeting.id === editId
        ? {
          ...meeting,
          title: form.title.trim(),
          date: form.date.trim() || meeting.date,
          time: form.time.trim() || meeting.time,
          location: form.location.trim() || '—',
          agenda: form.agenda.trim(),
          minutes: form.minutes.trim(),
          participants,
          status: form.status,
        }
        : meeting)));
      notify('جلسه ویرایش شد.');
    } else {
      const meeting: Meeting = {
        id: `m-${Date.now()}`,
        title: form.title.trim(),
        date: form.date.trim() || new Date().toLocaleDateString('fa-IR'),
        time: form.time.trim() || '—',
        location: form.location.trim() || '—',
        factoryId: selectedFactory === 'all' ? 'golden' : selectedFactory,
        participants,
        agenda: form.agenda.trim(),
        status: form.status,
        minutes: form.minutes.trim(),
        resolutions: [],
      };
      setList((prev) => [meeting, ...prev]);
      notify('جلسه جدید ثبت شد.');
    }
    setForm(emptyForm);
    setEditId(null);
    setOpen(false);
  };

  const remove = (meeting: Meeting) => {
    if (!window.confirm(`جلسه «${meeting.title}» حذف شود؟`)) return;
    setList((prev) => prev.filter((item) => item.id !== meeting.id));
    setDetail(null);
    notify('جلسه حذف شد.');
  };

  const toggleResolution = (meeting: Meeting, resolutionId: string) => {
    const updated: Meeting = {
      ...meeting,
      resolutions: meeting.resolutions.map((resolution) => (
        resolution.id === resolutionId
          ? { ...resolution, status: resolution.status === 'completed' ? 'in-progress' : 'completed' }
          : resolution
      )),
    };
    setList((prev) => prev.map((item) => (item.id === meeting.id ? updated : item)));
    if (detail?.id === meeting.id) setDetail(updated);
    notify('وضعیت مصوبه به‌روزرسانی شد.');
  };

  return (
    <div className="animate-fadeIn space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-brand-900 sm:text-2xl dark:text-cream-50">جلسات و مصوبات</h1>
          <p className="mt-1 text-xs text-brand-900/55 sm:text-sm dark:text-brand-300">مدیریت جلسات، صورت‌جلسات و پیگیری مصوبات</p>
        </div>
        <button onClick={openCreate} className={primaryButtonClass}><Plus size={17} /> تعریف جلسه جدید</button>
      </div>

      {toast && (
        <div role={toast.tone === 'ok' ? 'status' : 'alert'} className={`rounded-xl border px-4 py-2.5 text-sm ${toast.tone === 'ok' ? 'border-brand-600/25 bg-brand-600/8 text-brand-800 dark:text-brand-300' : 'border-red-500/25 bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300'}`}>
          {toast.text}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard title="کل جلسات" value={faNum(scoped.length)} icon={<CalendarDays size={20} />} color="brand" />
        <StatCard title="برگزارشده" value={faNum(scoped.filter((meeting) => meeting.status === 'completed').length)} icon={<CheckCircle2 size={20} />} color="emerald" />
        <StatCard title="در انتظار برگزاری" value={faNum(scoped.filter((meeting) => meeting.status === 'scheduled').length)} icon={<CalendarDays size={20} />} color="gold" />
        <StatCard title="مصوبات باز" value={faNum(pendingResolutions.length)} icon={<ClipboardList size={20} />} color="orange" />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-52 flex-1">
          <Search size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-brand-900/35" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} aria-label="جست‌وجوی جلسات" placeholder="جست‌وجو در عنوان، دستور جلسه، مکان و شرکت‌کنندگان..." className={`${inputClass} pr-9`} />
        </div>
        <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)} aria-label="فیلتر وضعیت جلسه" className={`${inputClass} w-auto`}>
          <option value="all">همه وضعیت‌ها</option>
          {STATUS_LABELS.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}
        </select>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {filtered.map((meeting) => (
          <Card key={meeting.id} title={meeting.title} subtitle={`${meeting.date} - ${meeting.time}`}>
            <div className="mb-3 grid grid-cols-1 gap-2 text-xs text-brand-900/70 sm:grid-cols-3 dark:text-brand-300">
              <div className="flex items-center gap-1.5"><MapPin size={14} className="text-gold-600" /> {meeting.location}</div>
              <div className="flex items-center gap-1.5"><Users size={14} className="text-gold-600" /> {faNum(meeting.participants?.length ?? 0)} شرکت‌کننده</div>
              <div className="flex items-center gap-1.5"><StatusBadge status={meeting.status} /></div>
            </div>
            <p className="mb-3 line-clamp-2 text-xs leading-6 text-brand-900/70 dark:text-brand-300">{meeting.agenda || 'دستور جلسه ثبت نشده است.'}</p>

            {meeting.resolutions.length > 0 && (
              <div className="mb-3 rounded-xl bg-brand-900/4 p-2.5 dark:bg-brand-300/8">
                <p className="mb-1.5 text-[11px] font-bold text-brand-900/70 dark:text-brand-300">مصوبات ({faNum(meeting.resolutions.length)})</p>
                <ul className="space-y-1">
                  {meeting.resolutions.slice(0, 3).map((resolution) => (
                    <li key={resolution.id} className="flex items-center justify-between gap-2 text-[11px]">
                      <button onClick={() => toggleResolution(meeting, resolution.id)} className={`flex-1 text-right hover:underline ${resolution.status === 'completed' ? 'text-brand-900/40 line-through dark:text-brand-300/50' : 'text-brand-900 dark:text-cream-100'}`}>
                        {resolution.text}
                      </button>
                      <StatusBadge status={resolution.status} />
                    </li>
                  ))}
                </ul>
                {meeting.resolutions.length > 3 && <p className="mt-1 text-[10px] text-brand-900/45 dark:text-brand-300">و {faNum(meeting.resolutions.length - 3)} مصوبه دیگر</p>}
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <button onClick={() => setDetail(meeting)} className={`${secondaryButtonClass} text-[11px]`}>مشاهده جزئیات</button>
              <div className="flex items-center gap-1">
                <button onClick={() => openEdit(meeting)} aria-label="ویرایش" title="ویرایش" className="rounded-lg p-1.5 text-brand-700/70 hover:bg-brand-900/6 dark:text-brand-300"><Pencil size={14} /></button>
                <button onClick={() => remove(meeting)} aria-label="حذف" title="حذف" className="rounded-lg p-1.5 text-brand-700/70 hover:bg-red-50 hover:text-red-600 dark:text-brand-300"><Trash2 size={14} /></button>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {filtered.length === 0 && (
        <Card><EmptyState icon={<CalendarDays size={22} />} title="جلسه‌ای یافت نشد" description="فیلتر را تغییر دهید یا جلسه جدید تعریف کنید." /></Card>
      )}

      <Drawer open={!!detail} title={detail?.title ?? 'جزئیات جلسه'} subtitle={detail ? `${detail.date} - ${detail.time}` : ''} onClose={() => setDetail(null)}>
        {detail && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={detail.status} />
              <span className="flex items-center gap-1 text-[11px] text-brand-900/50 dark:text-brand-300"><MapPin size={13} /> {detail.location}</span>
              <span className="flex items-center gap-1 text-[11px] text-brand-900/50 dark:text-brand-300"><Users size={13} /> {faNum(detail.participants?.length ?? 0)} نفر</span>
            </div>
            <section>
              <h4 className="mb-1 text-xs font-bold text-brand-900 dark:text-cream-50">دستور جلسه</h4>
              <p className="text-xs leading-6 text-brand-900/70 dark:text-brand-300">{detail.agenda || 'ثبت نشده است.'}</p>
            </section>
            <section>
              <h4 className="mb-1 text-xs font-bold text-brand-900 dark:text-cream-50">شرکت‌کنندگان</h4>
              <div className="flex flex-wrap gap-1.5">
                {(detail.participants ?? []).map((participant) => (
                  <span key={participant} className="rounded-lg bg-brand-900/6 px-2 py-1 text-[11px] text-brand-900 dark:bg-brand-300/10 dark:text-brand-300">{participant}</span>
                ))}
                {(detail.participants?.length ?? 0) === 0 && <span className="text-xs text-brand-900/45 dark:text-brand-300">فهرستی ثبت نشده است.</span>}
              </div>
            </section>
            <section>
              <h4 className="mb-1.5 text-xs font-bold text-brand-900 dark:text-cream-50">مصوبات</h4>
              {detail.resolutions.length === 0 ? (
                <p className="text-xs text-brand-900/45 dark:text-brand-300">مصوبه‌ای ثبت نشده است.</p>
              ) : (
                <ul className="space-y-1.5">
                  {detail.resolutions.map((resolution) => (
                    <li key={resolution.id} className="rounded-xl border border-brand-900/8 p-2.5 dark:border-brand-300/10">
                      <div className="flex items-start justify-between gap-2">
                        <p className={`text-xs leading-6 ${resolution.status === 'completed' ? 'text-brand-900/45 line-through dark:text-brand-300/50' : 'text-brand-900 dark:text-cream-100'}`}>{resolution.text}</p>
                        <StatusBadge status={resolution.status} />
                      </div>
                      <p className="mt-1 text-[10px] text-brand-900/50 dark:text-brand-300">مسئول: {resolution.assignee} · مهلت: {resolution.deadline}</p>
                      <button onClick={() => toggleResolution(detail, resolution.id)} className="mt-1.5 text-[10px] font-semibold text-gold-700 hover:underline dark:text-gold-300">
                        {resolution.status === 'completed' ? 'بازگشت به در حال پیگیری' : 'علامت‌گذاری به‌عنوان انجام‌شده'}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            {detail.minutes && (
              <section>
                <h4 className="mb-1 text-xs font-bold text-brand-900 dark:text-cream-50">صورت‌جلسه</h4>
                <p className="whitespace-pre-wrap text-xs leading-6 text-brand-900/70 dark:text-brand-300">{detail.minutes}</p>
              </section>
            )}
            <div className="flex flex-wrap items-center gap-2 border-t border-brand-900/8 pt-3 dark:border-brand-300/10">
              <button onClick={() => openEdit(detail)} className={primaryButtonClass}><Pencil size={15} /> ویرایش</button>
              <Link to="/audit" className={`${secondaryButtonClass} gap-1.5`}><History size={15} /> تاریخچه رویدادها</Link>
              <button onClick={() => remove(detail)} className="rounded-xl border border-red-500/25 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10"><Trash2 size={14} /></button>
            </div>
          </div>
        )}
      </Drawer>

      <Modal open={open} title={editId ? 'ویرایش جلسه' : 'تعریف جلسه جدید'} subtitle="زمان، مکان و دستور جلسه را وارد کنید" onClose={() => setOpen(false)} size="lg">
        <form onSubmit={submit} className="space-y-4">
          <Field label="عنوان جلسه" required>
            <input type="text" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} className={inputClass} placeholder="مثلاً جلسه هماهنگی تولید" required />
          </Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="تاریخ" hint="شمسی، مثلاً ۱۴۰۴/۰۱/۱۵">
              <input type="text" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} className={inputClass} placeholder="1404/01/15" />
            </Field>
            <Field label="ساعت">
              <input type="text" value={form.time} onChange={(event) => setForm({ ...form, time: event.target.value })} className={inputClass} placeholder="10:00" />
            </Field>
            <Field label="وضعیت">
              <select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as Meeting['status'] })} className={inputClass}>
                {STATUS_LABELS.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}
              </select>
            </Field>
          </div>
          <Field label="مکان">
            <input type="text" value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} className={inputClass} placeholder="سالن جلسات" />
          </Field>
          <Field label="شرکت‌کنندگان" hint="نام‌ها را با ویرگول جدا کنید">
            <input type="text" value={form.participants} onChange={(event) => setForm({ ...form, participants: event.target.value })} className={inputClass} placeholder="علی رضایی، فاطمه محمدی" />
          </Field>
          <Field label="دستور جلسه">
            <textarea value={form.agenda} onChange={(event) => setForm({ ...form, agenda: event.target.value })} className={textareaClass} placeholder="موضوعات مورد بررسی..." />
          </Field>
          <Field label="صورت‌جلسه (پس از برگزاری)">
            <textarea value={form.minutes} onChange={(event) => setForm({ ...form, minutes: event.target.value })} className={textareaClass} placeholder="خلاصه مذاکرات و تصمیمات..." />
          </Field>
          <div className="flex items-center gap-3 pt-1">
            <button type="submit" className={`${primaryButtonClass} flex-1`}>{editId ? 'ذخیره تغییرات' : 'ثبت جلسه'}</button>
            <button type="button" onClick={() => setOpen(false)} className={secondaryButtonClass}>انصراف</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
