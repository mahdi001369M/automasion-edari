import { useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Loader2, KeyRound } from 'lucide-react';
import { Field, inputClass } from './ui/Modal';

const PASSWORD_MIN = 10;

export function ProtectedRoute() {
  const { isAuthenticated, loading, mustChangePassword, changePassword, logout } = useAuth();
  const location = useLocation();
  const [passwords, setPasswords] = useState({ current: '', next: '', repeat: '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center text-slate-500">
        <Loader2 className="animate-spin ml-2" size={20} /> در حال بارگذاری سامانه...
      </div>
    );
  }

  // mustChangePassword باید قبل از isAuthenticated بررسی شود؛
  // چون isAuthenticated خودش شامل !mustChangePassword است و در غیر این صورت
  // کاربر به /login بازگردانده می‌شود (حلقه رفرش).
  if (mustChangePassword) {
    const submit = async (e: React.FormEvent) => {
      e.preventDefault();
      setError('');
      if (passwords.next.length < PASSWORD_MIN) {
        setError(`رمز جدید باید حداقل ${PASSWORD_MIN} کاراکتر باشد.`);
        return;
      }
      if (passwords.next === passwords.current) {
        setError('رمز جدید نباید با رمز فعلی یکسان باشد.');
        return;
      }
      if (passwords.next !== passwords.repeat) {
        setError('تکرار رمز جدید مطابقت ندارد.');
        return;
      }
      setSaving(true);
      const result = await changePassword(passwords.current, passwords.next);
      setSaving(false);
      if (result.ok) {
        setPasswords({ current: '', next: '', repeat: '' });
      } else {
        setError(result.error || 'تغییر رمز ناموفق بود');
      }
    };
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-[color:var(--gg-card)]/10 backdrop-blur-xl rounded-3xl p-8 border border-white/20 shadow-2xl">
          <div className="text-center mb-6">
            <KeyRound className="mx-auto mb-3 text-amber-400" size={32} />
            <h2 className="text-xl font-bold text-white">تغییر رمز اولیه</h2>
            <p className="text-slate-300 text-sm mt-2">برای امنیت حساب، رمز اولیه را تغییر دهید تا به سامانه دسترسی یابید.</p>
          </div>
          <form onSubmit={submit} className="space-y-4">
            <Field label="رمز فعلی">
              <input type="password" dir="ltr" autoComplete="current-password" value={passwords.current} onChange={(e) => setPasswords({ ...passwords, current: e.target.value })} className={inputClass} required />
            </Field>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="رمز جدید" hint={`حداقل ${PASSWORD_MIN} کاراکتر`}>
                <input type="password" dir="ltr" autoComplete="new-password" value={passwords.next} onChange={(e) => setPasswords({ ...passwords, next: e.target.value })} className={inputClass} minLength={PASSWORD_MIN} required />
              </Field>
              <Field label="تکرار رمز جدید">
                <input type="password" dir="ltr" autoComplete="new-password" value={passwords.repeat} onChange={(e) => setPasswords({ ...passwords, repeat: e.target.value })} className={inputClass} minLength={PASSWORD_MIN} required />
              </Field>
            </div>
            {error && <p role="alert" className="text-sm text-red-400 text-center">{error}</p>}
            <button type="submit" disabled={saving} className="w-full py-3 rounded-xl bg-gradient-to-l from-emerald-600 to-emerald-500 text-white font-bold disabled:opacity-60">
              {saving ? 'در حال ذخیره...' : 'ذخیره رمز جدید'}
            </button>
            <button type="button" onClick={() => { void logout(); }} className="w-full py-2 text-sm text-slate-300 hover:text-white">خروج</button>
          </form>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
}
