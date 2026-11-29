import { useCallback, useEffect, useState } from 'react';
import { Card } from '../components/ui/Card';
import { Modal, Field, inputClass, primaryButtonClass, secondaryButtonClass } from '../components/ui/Modal';
import { api, type Delegation, type WorkflowInstance, type WorkflowTask } from '../lib/api';
import { faNum } from '../lib/ui';
import { ClipboardList, AlertTriangle, CheckCircle2, XCircle, UserRoundCheck, RefreshCw, Clock, ArrowLeftRight } from 'lucide-react';

const statusLabels: Record<string, string> = {
  running: 'در جریان', completed: 'تکمیل‌شده', rejected: 'رد‌شده',
};

export function Cartable() {
  const [tasks, setTasks] = useState<WorkflowTask[]>([]);
  const [instances, setInstances] = useState<WorkflowInstance[]>([]);
  const [delegations, setDelegations] = useState<Delegation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [decision, setDecision] = useState<{ task: WorkflowTask; type: 'approve' | 'reject' } | null>(null);
  const [note, setNote] = useState('');
  const [delegateOpen, setDelegateOpen] = useState(false);
  const [delegateForm, setDelegateForm] = useState({ email: '', hours: 24 });

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(''), 3500);
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [taskRes, instanceRes, delegationRes] = await Promise.all([
        api.tasks(), api.instances(), api.delegations(),
      ]);
      setTasks(taskRes.items);
      setInstances(instanceRes.items);
      setDelegations(delegationRes.items);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'دریافت کارتابل ناموفق بود');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const submitDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!decision) return;
    try {
      await api.decideTask(decision.task.id, decision.type, note);
      notify(decision.type === 'approve' ? 'تصمیم شما ثبت و مرحله بعد فعال شد.' : 'گردش کار رد شد و به آغازکننده اطلاع داده شد.');
      setDecision(null);
      setNote('');
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'ثبت تصمیم ناموفق بود');
    }
  };

  const escalate = async () => {
    try {
      const res = await api.escalateTasks();
      notify(res.escalated ? `${faNum(res.escalated)} کار تأخیردار به مدیر بالاتر ارتقا یافت.` : 'کار تأخیرداری برای ارتقا وجود ندارد.');
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'ارتقای کارها ناموفق بود');
    }
  };

  const addDelegate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createDelegation(delegateForm.email, delegateForm.hours);
      notify('جانشین تعیین شد؛ کارهای شما در این بازه برای او نمایش داده می‌شود.');
      setDelegateOpen(false);
      setDelegateForm({ email: '', hours: 24 });
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'تعیین جانشین ناموفق بود');
    }
  };

  const pending = tasks.filter((t) => t.status === 'pending');
  const overdue = pending.filter((t) => t.overdue);
  const running = instances.filter((i) => i.status === 'running');

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">کارتابل من</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">کارهای در انتظار تصمیم، مهلت پاسخ و جانشینی</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setDelegateOpen(true)} className="flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-600 dark:text-slate-300">
            <UserRoundCheck size={16} /> تعیین جانشین
          </button>
          <button onClick={escalate} className="flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-600 dark:text-slate-300">
            <ArrowLeftRight size={16} /> ارتقای کارهای تأخیردار
          </button>
          <button onClick={() => void load()} className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-l from-emerald-600 to-emerald-500 text-white rounded-xl shadow-lg text-sm font-medium">
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} /> به‌روزرسانی
          </button>
        </div>
      </div>

      {toast && <div role="status" className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/20 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">{toast}</div>}
      {error && <div role="alert" className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 px-4 py-3 text-sm text-red-700 dark:text-red-300">{error}</div>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="text-center"><p className="text-3xl font-bold text-blue-600">{faNum(pending.length)}</p><p className="text-sm text-slate-500 mt-1">در انتظار تصمیم</p></Card>
        <Card className="text-center"><p className="text-3xl font-bold text-red-600">{faNum(overdue.length)}</p><p className="text-sm text-slate-500 mt-1">تأخیردار</p></Card>
        <Card className="text-center"><p className="text-3xl font-bold text-emerald-600">{faNum(running.length)}</p><p className="text-sm text-slate-500 mt-1">گردش کار در جریان</p></Card>
        <Card className="text-center"><p className="text-3xl font-bold text-amber-600">{faNum(delegations.filter((d) => d.active).length)}</p><p className="text-sm text-slate-500 mt-1">جانشینی فعال</p></Card>
      </div>

      <Card title="کارهای من" subtitle="هر کار با مهلت پاسخ و سطح ارتقا نمایش داده می‌شود">
        <div className="overflow-x-auto -mx-6">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-700/50">
                {['موضوع', 'گردش کار', 'مرحله', 'مهلت', 'وضعیت', 'عملیات'].map((h) => (
                  <th key={h} className="text-right py-3 px-4 font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tasks.map((task) => (
                <tr key={task.id} className="border-b border-slate-50 dark:border-slate-700/30 hover:bg-slate-50 dark:hover:bg-slate-700/20">
                  <td className="py-3 px-4 text-slate-800 dark:text-slate-200">{task.subject}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{task.workflow_name}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{task.step_name}</td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span className={task.overdue ? 'text-red-600 font-medium' : 'text-slate-600 dark:text-slate-300'}>
                      {task.overdue ? `تأخیر (سطح ${faNum(task.level)})` : new Date(task.due_at).toLocaleDateString('fa-IR')}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium ${task.status === 'pending' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300'}`}>
                      <Clock size={12} /> {task.status === 'pending' ? 'در انتظار' : task.status === 'approved' ? 'تأیید شده' : 'رد شده'}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => setDecision({ task, type: 'approve' })}
                        disabled={task.status !== 'pending'}
                        title="تأیید"
                        className="p-1.5 rounded-lg hover:bg-emerald-50 dark:hover:bg-emerald-900/20 text-emerald-600 disabled:opacity-30"
                      ><CheckCircle2 size={16} /></button>
                      <button
                        onClick={() => setDecision({ task, type: 'reject' })}
                        disabled={task.status !== 'pending'}
                        title="رد"
                        className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-red-600 disabled:opacity-30"
                      ><XCircle size={16} /></button>
                    </div>
                  </td>
                </tr>
              ))}
              {tasks.length === 0 && (
                <tr><td colSpan={6} className="py-8 text-center text-sm text-slate-500">
                  <ClipboardList className="mx-auto mb-2 text-slate-400" size={22} /> کاری در کارتابل شما نیست.
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="گردش کارهای در جریان" subtitle="وضعیت مراحل آغازشده">
        <div className="space-y-3">
          {instances.slice(0, 12).map((instance) => (
            <div key={instance.id} className="rounded-xl border border-slate-100 dark:border-slate-700 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{instance.subject}</p>
                <span className={`text-xs px-2 py-1 rounded-lg ${instance.status === 'running' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' : instance.status === 'completed' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300' : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'}`}>
                  {statusLabels[instance.status] ?? instance.status}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1">{instance.workflow_name} — مرحله {faNum(instance.current_step + 1)} از {faNum(instance.steps.length)}</p>
              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                {instance.steps.map((step, index) => (
                  <span key={index} className={`text-xs px-2 py-1 rounded-lg ${index < instance.current_step ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300' : index === instance.current_step && instance.status === 'running' ? 'bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-300' : 'bg-slate-100 text-slate-500 dark:bg-slate-700/40 dark:text-slate-400'}`}>
                    {step}
                  </span>
                ))}
              </div>
            </div>
          ))}
          {instances.length === 0 && <p className="py-4 text-center text-sm text-slate-500">گردش کاری اجرا نشده است.</p>}
        </div>
      </Card>

      <Modal open={decision !== null} title={decision?.type === 'approve' ? 'تأیید کار' : 'رد کار'} subtitle={decision?.task.subject} onClose={() => { setDecision(null); setNote(''); }}>
        <form onSubmit={submitDecision} className="space-y-4">
          <Field label="توضیح تصمیم (اختیاری)">
            <textarea value={note} onChange={(e) => setNote(e.target.value)} className={`${inputClass} h-24 resize-none`} placeholder="دلیل تأیید یا رد..." />
          </Field>
          <div className="flex items-center gap-3">
            <button type="submit" className={`${primaryButtonClass} flex-1`}>
              {decision?.type === 'approve' ? 'ثبت تأیید' : 'ثبت رد'}
            </button>
            <button type="button" onClick={() => { setDecision(null); setNote(''); }} className={secondaryButtonClass}>انصراف</button>
          </div>
        </form>
      </Modal>

      <Modal open={delegateOpen} title="تعیین جانشین" subtitle="در بازه تعیین‌شده، کارهای شما برای جانشین نمایش داده می‌شود" onClose={() => setDelegateOpen(false)}>
        <form onSubmit={addDelegate} className="space-y-4">
          <Field label="ایمیل جانشین">
            <input dir="ltr" type="email" value={delegateForm.email} onChange={(e) => setDelegateForm({ ...delegateForm, email: e.target.value })} className={inputClass} placeholder="m.ahmadi@goldengroup.ir" required />
          </Field>
          <Field label="مدت جانشینی (ساعت)">
            <input type="number" min={1} max={720} value={delegateForm.hours} onChange={(e) => setDelegateForm({ ...delegateForm, hours: Number(e.target.value) })} className={inputClass} />
          </Field>
          <div className="flex items-center gap-3">
            <button type="submit" className={`${primaryButtonClass} flex-1`}>فعال‌سازی جانشینی</button>
            <button type="button" onClick={() => setDelegateOpen(false)} className={secondaryButtonClass}>انصراف</button>
          </div>
        </form>
      </Modal>

      {delegations.length > 0 && (
        <Card title="جانشینی‌ها">
          <div className="space-y-2 text-sm">
            {delegations.map((d) => (
              <div key={d.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 dark:bg-slate-700/30 px-3 py-2">
                <span className="text-slate-700 dark:text-slate-200">{d.from_name} ← {d.to_name}</span>
                <span className="text-xs text-slate-500">تا {new Date(d.ends_at).toLocaleString('fa-IR')}</span>
                {d.active ? (
                  <button onClick={async () => { await api.removeDelegation(d.id).catch(() => null); await load(); }} className="text-xs text-red-600 hover:text-red-700">پایان جانشینی</button>
                ) : (
                  <span className="text-xs text-slate-400">پایان‌یافته</span>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      <p className="flex items-center gap-2 text-xs text-slate-400">
        <AlertTriangle size={14} /> کارهای گذشته از مهلت به‌صورت خودکار به مدیر بالاتر ارتقا می‌یابند و در بخش اعلان‌ها ثبت می‌شوند.
      </p>
    </div>
  );
}
