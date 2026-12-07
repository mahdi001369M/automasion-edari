import { useState } from 'react';
import { useNavigate, useLocation, Navigate } from 'react-router-dom';
import { Lock, Mail, Eye, EyeOff, Shield, Loader2, Download } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { InstallGuide, useInstallState } from '../components/InstallApp';
import { promptInstall } from '../lib/pwa';

export function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, isAuthenticated, mustChangePassword, loading } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [mfaToken, setMfaToken] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const { installed } = useInstallState();
  const [installOpen, setInstallOpen] = useState(false);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center text-slate-300">
        <Loader2 className="animate-spin ml-2" size={20} /> در حال بررسی نشست...
      </div>
    );
  }

  // اگر رمز اولیه هنوز تغییر نکرده، کاربر باید به صفحه تغییر رمز (مسیر محافظت‌شده) برود
  if (mustChangePassword) {
    return <Navigate to="/" replace />;
  }

  if (isAuthenticated) {
    const from = (location.state as { from?: { pathname: string } } | null)?.from?.pathname || '/';
    return <Navigate to={from} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (mfaToken) {
      if (!mfaCode.trim()) { setError('کد MFA را وارد کنید'); return; }
      setBusy(true);
      try {
        await api.mfaVerify(mfaToken, mfaCode);
        const from = (location.state as { from?: { pathname: string } } | null)?.from?.pathname || '/';
        navigate(from, { replace: true });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'کد MFA نادرست است');
      } finally { setBusy(false); }
      return;
    }
    if (!email.trim() || !password.trim()) {
      setError('لطفاً ایمیل و رمز عبور را وارد کنید');
      return;
    }
    setBusy(true);
    const result = await login(email, password);
    setBusy(false);
    if (result.mfaRequired && result.mfaToken) {
      setMfaToken(result.mfaToken);
      setError('');
      return;
    }
    if (result.ok) {
      const from = (location.state as { from?: { pathname: string } } | null)?.from?.pathname || '/';
      navigate(from, { replace: true });
    } else {
      setError(result.error || 'ورود ناموفق بود');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <img
            src="/brand/logo-login.webp"
            alt="لوگوی گروه طلایی و بامزه — زنجیره یکپارچه کشاورزی و صنایع غذایی"
            width={1536}
            height={1024}
            className="mx-auto mb-4 w-60 drop-shadow-[0_12px_32px_rgba(0,0,0,0.55)] sm:w-72"
          />
          <h1 className="text-2xl font-bold text-white">GOLDEN GROUP</h1>
          <p className="text-slate-400 mt-1">Smart Office - سامانه جامع اتوماسیون اداری</p>
        </div>

        <div className="bg-[color:var(--gg-card)]/10 backdrop-blur-xl rounded-3xl p-8 border border-white/20 shadow-2xl">
          <h2 className="text-xl font-bold text-white mb-6 text-center">ورود به سامانه</h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-sm text-slate-300 mb-1.5 block" htmlFor="login-email">ایمیل سازمانی</label>
              <div className="relative">
                <Mail size={18} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="user@goldengroup.ir"
                  className="w-full pr-10 pl-4 py-3 rounded-xl bg-[color:var(--gg-card)]/10 border border-white/20 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500/50"
                />
              </div>
            </div>

            <div>
              <label className="text-sm text-slate-300 mb-1.5 block" htmlFor="login-password">رمز عبور</label>
              <div className="relative">
                <Lock size={18} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pr-10 pl-10 py-3 rounded-xl bg-[color:var(--gg-card)]/10 border border-white/20 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500/50"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'پنهان کردن رمز' : 'نمایش رمز'}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {mfaToken && (
              <div>
                <label className="text-sm text-slate-300 mb-1.5 block" htmlFor="login-mfa">کد احراز هویت دومرحله‌ای</label>
                <input
                  id="login-mfa"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value)}
                  placeholder="123456"
                  maxLength={8}
                  className="w-full px-4 py-3 rounded-xl bg-[color:var(--gg-card)]/10 border border-white/20 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500/50 text-center tracking-widest"
                />
                <p className="text-xs text-slate-400 mt-1 text-center">یا یکی از کدهای پشتیبان را وارد کنید</p>
              </div>
            )}

            {error && <p role="alert" className="text-sm text-red-400 text-center">{error}</p>}

            <div className="flex items-center justify-between text-sm">
              <label className="flex items-center gap-2 text-slate-300">
                <input type="checkbox" className="rounded" defaultChecked />
                مرا به خاطر بسپار
              </label>
              <button
                type="button"
                onClick={() => setError('برای بازیابی رمز با مدیر سامانه (واحد فناوری اطلاعات) تماس بگیرید.')}
                className="text-emerald-400 hover:text-emerald-300"
              >
                فراموشی رمز
              </button>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 rounded-xl bg-gradient-to-l from-emerald-600 to-emerald-500 text-white font-bold shadow-lg shadow-emerald-500/25 hover:shadow-emerald-500/40 transition-all disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {busy && <Loader2 size={18} className="animate-spin" />}
              {busy ? 'در حال ورود...' : 'ورود'}
            </button>
          </form>

          <div className="mt-6 pt-6 border-t border-white/10 text-xs text-slate-400 leading-6">
            <p className="flex items-center justify-center gap-2 text-slate-300">
              <Shield size={14} /> ورود امن با رمز رمزنگاری‌شده و ثبت رویداد
            </p>
            <p className="mt-3 text-center">
              حساب مدیر سامانه
            </p>
            {!installed && (
              <button
                type="button"
                onClick={async () => { const outcome = await promptInstall(); if (outcome !== 'accepted') setInstallOpen(true); }}
                className="mt-2 flex w-full items-center justify-center gap-1.5 text-emerald-400 transition-colors hover:text-emerald-300"
              >
                <Download size={13} /> نصب یک‌کلیکی برنامه روی دستگاه
              </button>
            )}
          </div>
        </div>

        <p className="text-center text-slate-500 text-xs mt-6">
          © ۱۴۰۳ گروه کارخانه‌های طلایی و بامزه - تمامی حقوق محفوظ است
        </p>
      </div>
      <InstallGuide open={installOpen} onClose={() => setInstallOpen(false)} />
    </div>
  );
}
