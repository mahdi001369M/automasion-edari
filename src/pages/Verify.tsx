import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, type VerifyResult } from '../lib/api';
import { ShieldCheck, ShieldAlert, Search } from 'lucide-react';

export function Verify() {
  const { code: routeCode } = useParams();
  const [code, setCode] = useState(routeCode ?? '');
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const check = async (value: string) => {
    if (!value.trim()) return;
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const res = await api.verify(value.trim());
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'استعلام ناموفق بود');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (routeCode) void check(routeCode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeCode]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-xl">
        <div className="text-center mb-6">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500 to-amber-500 flex items-center justify-center text-white text-2xl font-bold mx-auto mb-3">GG</div>
          <h1 className="text-xl font-bold text-white">استعلام اصالت سند</h1>
          <p className="text-slate-400 text-sm mt-1">کد رهگیری درج‌شده روی سند را وارد کنید</p>
        </div>

        <div className="bg-[color:var(--gg-card)]/10 backdrop-blur-xl rounded-3xl p-6 border border-white/20 shadow-2xl space-y-4">
          <form
            onSubmit={(e) => { e.preventDefault(); void check(code); }}
            className="flex items-center gap-2"
          >
            <div className="relative flex-1">
              <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="مثلاً Y3HK-ZLG8"
                aria-label="کد رهگیری سند"
                dir="ltr"
                className="w-full pr-9 pl-3 py-3 rounded-xl bg-[color:var(--gg-card)]/10 border border-white/20 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
              />
            </div>
            <button type="submit" disabled={loading} className="px-5 py-3 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-500 disabled:opacity-60">
              {loading ? '...' : 'استعلام'}
            </button>
          </form>

          {error && <p role="alert" className="text-sm text-red-300 text-center">{error}</p>}

          {result && (
            <div className={`rounded-2xl p-5 border ${result.verified ? 'border-emerald-400/40 bg-emerald-500/10' : 'border-red-400/40 bg-red-500/10'}`}>
              <div className="flex items-center gap-2 text-white font-bold">
                {result.verified ? <ShieldCheck className="text-emerald-400" /> : <ShieldAlert className="text-red-400" />}
                {result.verified ? 'سند معتبر است' : 'سند معتبر نیست'}
              </div>
              <p className="text-sm text-slate-300 mt-2 leading-6">{result.message}</p>
              <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                {[
                  ['کد رهگیری', result.code],
                  ['عنوان سند', result.title],
                  ['شماره سند', result.officialNumber || '—'],
                  ['امضاکننده', result.signer],
                  ['زمان امضا', new Date(result.signedAt).toLocaleString('fa-IR')],
                  ['سازمان', result.organization],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-xl bg-[color:var(--gg-card)]/5 border border-white/10 p-3">
                    <p className="text-xs text-slate-400">{label}</p>
                    <p className="text-white mt-1 text-xs break-all">{value}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <p className="text-center mt-6">
          <Link to="/" className="text-slate-400 text-xs hover:text-emerald-400">بازگشت به سامانه</Link>
        </p>
      </div>
    </div>
  );
}
