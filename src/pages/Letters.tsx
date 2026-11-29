import { useMemo, useState } from 'react';
import { letters as mockLetters } from '../data/mockData';
import type { Letter, LetterStatus, Priority } from '../types';
import { StatusBadge, PriorityBadge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { Modal, Field, inputClass, primaryButtonClass, secondaryButtonClass } from '../components/ui/Modal';
import { useApp } from '../context/AppContext';
import { usePersistedState, nextLetterNumber } from '../lib/ui';
import { api } from '../lib/api';
import { Plus, Search, Filter, Printer, Eye, Edit, MoreVertical, ShieldCheck, Copy } from 'lucide-react';

interface LetterForm {
  subject: string;
  sender: string;
  recipient: string;
  type: Letter['type'];
  priority: Priority;
  status: LetterStatus;
  description: string;
}

const emptyForm: LetterForm = {
  subject: '',
  sender: '',
  recipient: '',
  type: 'incoming',
  priority: 'medium',
  status: 'pending',
  description: '',
};

const typeLabels: Record<string, string> = {
  incoming: 'وارده',
  outgoing: 'صادره',
  internal: 'داخلی',
  circular: 'بخشنامه',
  confidential: 'محرمانه',
  urgent: 'فوری',
  normal: 'عادی',
  management: 'مدیریتی',
  legal: 'حقوقی',
  financial: 'مالی',
  hr: 'منابع انسانی',
};

const priorityLabels: Record<Priority, string> = { low: 'پایین', medium: 'متوسط', high: 'بالا', urgent: 'فوری' };

const statusLabels: Record<string, string> = {
  draft: 'پیش‌نویس',
  pending: 'در انتظار',
  'in-review': 'در بررسی',
  approved: 'تأیید شده',
  rejected: 'رد شده',
  archived: 'بایگانی',
};

const confidentialityLabels: Record<string, string> = {
  public: 'عمومی',
  internal: 'داخلی',
  confidential: 'محرمانه',
  secret: 'سری',
};

/** رکوردهای سرور ممکن است کامل نباشند؛ شکل نامه را یکسان می‌کنیم */
const normalizeLetter = (raw: Letter): Letter => ({
  ...raw,
  number: raw.number ?? '—',
  date: raw.date ?? '—',
  subject: raw.subject ?? '(بدون موضوع)',
  sender: raw.sender ?? '-',
  recipient: raw.recipient ?? '-',
  cc: Array.isArray(raw.cc) ? raw.cc : [],
  factoryId: raw.factoryId ?? 'golden',
  department: raw.department ?? '-',
  type: raw.type ?? 'incoming',
  priority: raw.priority ?? 'medium',
  confidentiality: raw.confidentiality ?? 'internal',
  status: raw.status ?? 'pending',
  description: raw.description ?? '',
  attachments: Number(raw.attachments) || 0,
  assignee: raw.assignee ?? '-',
  deadline: raw.deadline ?? '-',
  createdAt: raw.createdAt ?? raw.date ?? '—',
});

const escapeHtml = (value: string) =>
  value.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));

function printLetter(letter: Letter) {
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
  document.body.appendChild(iframe);

  const win = iframe.contentWindow;
  const doc = win?.document;
  if (!win || !doc) {
    iframe.remove();
    return;
  }

  const row = (label: string, value: string) =>
    `<tr><th>${escapeHtml(label)}</th><td>${escapeHtml(value || '—')}</td></tr>`;

  doc.open();
  doc.write(`<!doctype html>
<html dir="rtl" lang="fa">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(letter.number)} - ${escapeHtml(letter.subject)}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: Tahoma, 'Vazirmatn', sans-serif; color: #1e293b; margin: 0; padding: 24px 28px; font-size: 12pt; }
    .head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #059669; padding-bottom: 12px; }
    .brand { font-size: 15pt; font-weight: bold; color: #047857; }
    .sub { font-size: 9pt; color: #64748b; margin-top: 4px; }
    .meta { font-size: 10pt; color: #334155; text-align: left; line-height: 1.9; }
    h1 { font-size: 13pt; margin: 20px 0 14px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
    th, td { border: 1px solid #e2e8f0; padding: 7px 10px; text-align: right; font-size: 10pt; vertical-align: top; }
    th { background: #f8fafc; width: 28%; color: #475569; font-weight: 600; }
    h2 { font-size: 11pt; margin: 16px 0 6px; }
    .desc { border: 1px solid #e2e8f0; border-radius: 6px; padding: 10px; min-height: 60px; font-size: 10pt; line-height: 1.9; white-space: pre-wrap; }
    .sign { display: flex; justify-content: space-between; margin-top: 34px; font-size: 10pt; }
    .sign span { display: inline-block; margin-top: 28px; color: #64748b; }
    .foot { margin-top: 28px; border-top: 1px dashed #cbd5e1; padding-top: 8px; font-size: 8pt; color: #94a3b8; text-align: center; }
  </style>
</head>
<body>
  <div class="head">
    <div>
      <div class="brand">گروه صنعتی GOLDEN GROUP</div>
      <div class="sub">سامانه جامع اتوماسیون اداری — نامه‌ها و مکاتبات</div>
    </div>
    <div class="meta">
      <div>شماره: ${escapeHtml(letter.number)}</div>
      <div>تاریخ: ${escapeHtml(letter.date)}</div>
    </div>
  </div>
  <h1>${escapeHtml(letter.subject)}</h1>
  <table>
    ${row('نوع نامه', typeLabels[letter.type] ?? letter.type)}
    ${row('فرستنده', letter.sender)}
    ${row('گیرنده', letter.recipient)}
    ${row('رونوشت', letter.cc.length ? letter.cc.join('، ') : '—')}
    ${row('اولویت', priorityLabels[letter.priority] ?? letter.priority)}
    ${row('وضعیت', statusLabels[letter.status] ?? letter.status)}
    ${row('محرمانگی', confidentialityLabels[letter.confidentiality] ?? letter.confidentiality)}
    ${row('امور مربوطه', letter.assignee)}
    ${row('مهلت پاسخ', letter.deadline)}
    ${row('پیوست', `${letter.attachments} فایل`)}
  </table>
  <h2>توضیحات</h2>
  <div class="desc">${escapeHtml(letter.description) || '—'}</div>
  <div class="sign">
    <div>امضاء فرستنده<span>${escapeHtml(letter.sender)}</span></div>
    <div>امضاء گیرنده<span>${escapeHtml(letter.recipient)}</span></div>
  </div>
  ${letter.signatureCode ? `<div class="verify">
    <div><strong>سند امضای الکترونیکی دارد</strong> — امضاکننده: ${escapeHtml(letter.signedBy || '')} — زمان: ${escapeHtml(letter.signedAt || '')}</div>
    <div>کد رهگیری: <strong>${escapeHtml(letter.signatureCode)}</strong></div>
    <div>استعلام اصالت: ${escapeHtml(`${location.origin}/verify/${letter.signatureCode}`)}</div>
  </div>` : ''}
  <div class="foot">این نامه از سامانه اتوماسیون اداری GOLDEN GROUP چاپ شده است.</div>
</body>
</html>`);
  doc.close();

  const cleanup = () => window.setTimeout(() => iframe.remove(), 1000);
  win.onafterprint = cleanup;
  window.setTimeout(() => {
    win.focus();
    win.print();
    cleanup();
  }, 150);
}

export function Letters() {
  const { selectedFactory } = useApp();
  const [storedList, setList] = usePersistedState<Letter[]>('gg_letters_v1', mockLetters);
  const list = useMemo(() => storedList.map(normalizeLetter), [storedList]);
  const [filter, setFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [showFilters, setShowFilters] = useState(false);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<LetterForm>(emptyForm);
  const [editId, setEditId] = useState<string | null>(null);
  const [viewing, setViewing] = useState<Letter | null>(null);
  const [signing, setSigning] = useState(false);
  const [signatureInfo, setSignatureInfo] = useState<{ code: string; hash: string } | null>(null);
  const [notice, setNotice] = useState('');

  const signLetter = async (letter: Letter) => {
    if (signing) return;
    setSigning(true);
    try {
      const res = await api.sign('gg_letters_v1', letter.id, letter.subject);
      const signed: Letter = {
        ...letter,
        signatureCode: res.signature.code,
        signatureHash: res.signature.hash,
        signedAt: new Date(res.signature.signedAt).toLocaleString('fa-IR'),
        signedBy: res.signature.signer,
      };
      setList((prev) => prev.map((item) => (item.id === letter.id ? signed : item)));
      setViewing(signed);
      setSignatureInfo({ code: res.signature.code, hash: res.signature.hash });
      setNotice(`نامه امضا شد. کد رهگیری: ${res.signature.code}`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'امضای نامه ناموفق بود');
    } finally {
      setSigning(false);
    }
  };

  const openCreate = () => {
    setEditId(null);
    setForm(emptyForm);
    setOpen(true);
  };

  const openEdit = (letter: Letter) => {
    setViewing(null);
    setEditId(letter.id);
    setForm({
      subject: letter.subject,
      sender: letter.sender === '-' ? '' : letter.sender,
      recipient: letter.recipient === '-' ? '' : letter.recipient,
      type: letter.type,
      priority: letter.priority,
      status: letter.status,
      description: letter.description,
    });
    setOpen(true);
  };

  const filtered = list.filter(l => {
    if (selectedFactory !== 'all' && l.factoryId !== selectedFactory) return false;
    if (filter !== 'all' && l.status !== filter) return false;
    if (priorityFilter !== 'all' && l.priority !== priorityFilter) return false;
    if (search && !l.subject.includes(search) && !l.number.includes(search) && !l.sender.includes(search)) return false;
    return true;
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.subject.trim()) return;

    if (editId) {
      const target = list.find(item => item.id === editId);
      if (target) {
        const updated: Letter = {
          ...target,
          subject: form.subject.trim(),
          sender: form.sender.trim() || '-',
          recipient: form.recipient.trim() || '-',
          type: form.type,
          priority: form.priority,
          status: form.status,
          description: form.description.trim(),
        };
        setList(prev => prev.map(item => (item.id === editId ? updated : item)));
        setViewing(updated);
      }
      setEditId(null);
      setForm(emptyForm);
      setOpen(false);
      return;
    }

    const letter: Letter = {
      id: `l-${Date.now()}`,
      number: nextLetterNumber(list.map((l) => l.number)),
      date: new Date().toLocaleDateString('fa-IR'),
      subject: form.subject.trim(),
      sender: form.sender.trim() || '-',
      recipient: form.recipient.trim() || '-',
      cc: [],
      factoryId: selectedFactory === 'all' ? 'golden' : selectedFactory,
      department: '-',
      type: form.type,
      priority: form.priority,
      confidentiality: 'internal',
      status: form.status,
      description: form.description.trim(),
      attachments: 0,
      assignee: '-',
      deadline: '-',
      createdAt: new Date().toLocaleDateString('fa-IR'),
    };
    setList(prev => [letter, ...prev]);
    setForm(emptyForm);
    setOpen(false);
    setFilter('all');
    setPriorityFilter('all');
    setSearch('');
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">نامه‌ها و مکاتبات اداری</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">مدیریت تمام نامه‌های وارده، صادره و داخلی</p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-l from-emerald-600 to-emerald-500 text-white rounded-xl shadow-lg shadow-emerald-500/25 hover:shadow-emerald-500/40 transition-all text-sm font-medium"
        >
          <Plus size={18} />
          ثبت نامه جدید
        </button>
      </div>

      {notice && (
        <div role="status" className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/20 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">{notice}</div>
      )}

      {/* Filters */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 max-w-md">
            <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="جستجو در موضوع، شماره، فرستنده..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pr-9 pl-4 py-2.5 rounded-xl bg-[color:var(--gg-card)] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            />
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {['all', 'pending', 'in-review', 'approved', 'draft'].map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  filter === f
                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
                    : 'bg-[color:var(--gg-card)] dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                {f === 'all' ? 'همه' : f === 'pending' ? 'در انتظار' : f === 'in-review' ? 'در بررسی' : f === 'approved' ? 'تأیید شده' : 'پیش‌نویس'}
              </button>
            ))}
          </div>
          <button
            onClick={() => setShowFilters(prev => !prev)}
            className={`p-2.5 rounded-xl border transition-colors ${
              showFilters
                ? 'bg-emerald-100 dark:bg-emerald-900/30 border-emerald-200 dark:border-emerald-700 text-emerald-600 dark:text-emerald-400'
                : 'bg-[color:var(--gg-card)] dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
            }`}
            title="فیلترهای بیشتر"
          >
            <Filter size={18} />
          </button>
        </div>

        {showFilters && (
          <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl bg-[color:var(--gg-card)] dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            <span className="text-xs text-slate-500 dark:text-slate-400 ml-1">اولویت:</span>
            {['all', 'urgent', 'high', 'medium', 'low'].map((p) => (
              <button
                key={p}
                onClick={() => setPriorityFilter(p)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  priorityFilter === p
                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
                    : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                {p === 'all' ? 'همه' : p === 'urgent' ? 'فوری' : p === 'high' ? 'بالا' : p === 'medium' ? 'متوسط' : 'پایین'}
              </button>
            ))}
            <span className="text-xs text-slate-400 mr-auto">{filtered.length} نتیجه</span>
          </div>
        )}
      </div>

      {/* Letters table */}
      <Card>
        <div className="overflow-x-auto -mx-6">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-700/50">
                <th className="text-right py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">شماره</th>
                <th className="text-right py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">تاریخ</th>
                <th className="text-right py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">موضوع</th>
                <th className="text-right py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">فرستنده</th>
                <th className="text-right py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">گیرنده</th>
                <th className="text-right py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">اولویت</th>
                <th className="text-right py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">وضعیت</th>
                <th className="text-right py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">پیوست</th>
                <th className="text-right py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">عملیات</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((letter) => (
                <tr key={letter.id} className="border-b border-slate-50 dark:border-slate-700/30 hover:bg-slate-50 dark:hover:bg-slate-700/20 transition-colors">
                  <td className="py-3 px-4 font-medium text-emerald-600 dark:text-emerald-400">{letter.number}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{letter.date}</td>
                  <td className="py-3 px-4 text-slate-800 dark:text-slate-200 max-w-xs truncate">{letter.subject}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{letter.sender}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{letter.recipient}</td>
                  <td className="py-3 px-4"><PriorityBadge priority={letter.priority} /></td>
                  <td className="py-3 px-4"><StatusBadge status={letter.status} /></td>
                  <td className="py-3 px-4 text-slate-500">{letter.attachments}</td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-1">
                      <button onClick={() => setViewing(letter)} title="مشاهده نامه" className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 hover:text-emerald-600"><Eye size={16} /></button>
                      <button onClick={() => openEdit(letter)} title="ویرایش نامه" className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 hover:text-blue-600"><Edit size={16} /></button>
                      <button onClick={() => printLetter(letter)} title="چاپ نامه" className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 hover:text-slate-700"><Printer size={16} /></button>
                      <button className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500"><MoreVertical size={16} /></button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                    نامه‌ای با این شرایط یافت نشد.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="text-center">
          <p className="text-3xl font-bold text-blue-600">{list.filter(l => l.type === 'incoming').length}</p>
          <p className="text-sm text-slate-500 mt-1">وارده</p>
        </Card>
        <Card className="text-center">
          <p className="text-3xl font-bold text-emerald-600">{list.filter(l => l.type === 'outgoing').length}</p>
          <p className="text-sm text-slate-500 mt-1">صادره</p>
        </Card>
        <Card className="text-center">
          <p className="text-3xl font-bold text-amber-600">{list.filter(l => l.type === 'internal').length}</p>
          <p className="text-sm text-slate-500 mt-1">داخلی</p>
        </Card>
        <Card className="text-center">
          <p className="text-3xl font-bold text-red-600">{list.filter(l => l.confidentiality === 'secret' || l.confidentiality === 'confidential').length}</p>
          <p className="text-sm text-slate-500 mt-1">محرمانه</p>
        </Card>
      </div>

      <Modal
        open={viewing !== null}
        title={viewing ? `مشاهده نامه ${viewing.number}` : 'مشاهده نامه'}
        subtitle="جزئیات کامل نامه"
        onClose={() => setViewing(null)}
      >
        {viewing && (
          <div className="space-y-4 text-sm">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-700 p-4">
              <p className="font-bold text-slate-800 dark:text-slate-100">{viewing.subject}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">تاریخ ثبت: {viewing.date}</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[
                ['شماره', viewing.number],
                ['نوع', typeLabels[viewing.type] ?? viewing.type],
                ['فرستنده', viewing.sender],
                ['گیرنده', viewing.recipient],
                ['رونوشت', viewing.cc.length ? viewing.cc.join('، ') : '—'],
                ['امور مربوطه', viewing.assignee],
                ['مهلت پاسخ', viewing.deadline],
                ['پیوست', `${viewing.attachments} فایل`],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl border border-slate-100 dark:border-slate-700 p-3">
                  <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
                  <p className="mt-1 text-slate-800 dark:text-slate-100">{value}</p>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <PriorityBadge priority={viewing.priority} />
              <StatusBadge status={viewing.status} />
              <span className="px-2.5 py-1 rounded-lg text-xs bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                محرمانگی: {confidentialityLabels[viewing.confidentiality] ?? viewing.confidentiality}
              </span>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">توضیحات</p>
              <p className="rounded-xl border border-slate-100 dark:border-slate-700 p-3 whitespace-pre-wrap text-slate-700 dark:text-slate-200 min-h-16">
                {viewing.description || 'توضیحی ثبت نشده است.'}
              </p>
            </div>
            {viewing.signatureCode && (
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/20 p-3 text-xs text-emerald-800 dark:text-emerald-300 space-y-1">
                <p className="flex items-center gap-1 font-medium"><ShieldCheck size={14} /> امضای الکترونیکی ثبت شده است</p>
                <p>کد رهگیری: <strong dir="ltr">{viewing.signatureCode}</strong></p>
                <p>امضاکننده: {viewing.signedBy} — {viewing.signedAt}</p>
                <a href={`/verify/${viewing.signatureCode}`} className="inline-block text-emerald-700 dark:text-emerald-300 underline">صفحه استعلام اصالت</a>
              </div>
            )}
            {signatureInfo && viewing.signatureCode === signatureInfo.code && (
              <button
                type="button"
                onClick={() => navigator.clipboard?.writeText(`${location.origin}/verify/${signatureInfo.code}`).catch(() => null)}
                className="flex items-center gap-2 text-xs text-slate-500 hover:text-emerald-600"
              ><Copy size={13} /> کپی نشانی استعلام</button>
            )}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => printLetter(viewing)}
                className={`${primaryButtonClass} flex-1 flex items-center justify-center gap-2`}
              >
                <Printer size={16} /> چاپ نامه
              </button>
              <button
                type="button"
                onClick={() => void signLetter(viewing)}
                disabled={signing}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 transition-colors text-sm font-medium disabled:opacity-60"
              >
                <ShieldCheck size={16} /> {viewing.signatureCode ? 'امضای مجدد' : signing ? 'در حال امضا...' : 'امضا و کد رهگیری'}
              </button>
              <button type="button" onClick={() => openEdit(viewing)} className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/40 transition-colors text-sm font-medium">
                <Edit size={16} /> ویرایش
              </button>
              <button type="button" onClick={() => setViewing(null)} className={secondaryButtonClass}>بستن</button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={open}
        title={editId ? 'ویرایش نامه' : 'ثبت نامه جدید'}
        subtitle={editId ? 'اطلاعات فعلی نامه را اصلاح کنید' : 'اطلاعات نامه را وارد کنید'}
        onClose={() => {
          setOpen(false);
          setEditId(null);
          setForm(emptyForm);
        }}
      >
        <form onSubmit={submit} className="space-y-4">
          <Field label="موضوع نامه">
            <input
              type="text"
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              className={inputClass}
              placeholder="مثلاً درخواست تمدید قرارداد"
              required
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="فرستنده">
              <input type="text" value={form.sender} onChange={(e) => setForm({ ...form, sender: e.target.value })} className={inputClass} placeholder="نام فرستنده" />
            </Field>
            <Field label="گیرنده">
              <input type="text" value={form.recipient} onChange={(e) => setForm({ ...form, recipient: e.target.value })} className={inputClass} placeholder="نام گیرنده" />
            </Field>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Field label="نوع">
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as Letter['type'] })} className={inputClass}>
                <option value="incoming">وارده</option>
                <option value="outgoing">صادره</option>
                <option value="internal">داخلی</option>
                <option value="circular">بخشنامه</option>
              </select>
            </Field>
            <Field label="اولویت">
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as Priority })} className={inputClass}>
                <option value="low">پایین</option>
                <option value="medium">متوسط</option>
                <option value="high">بالا</option>
                <option value="urgent">فوری</option>
              </select>
            </Field>
            <Field label="وضعیت">
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as LetterStatus })} className={inputClass}>
                <option value="pending">در انتظار</option>
                <option value="in-review">در بررسی</option>
                <option value="approved">تأیید شده</option>
                <option value="draft">پیش‌نویس</option>
              </select>
            </Field>
          </div>
          <Field label="توضیحات">
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className={`${inputClass} h-24 resize-none`}
              placeholder="شرح مختصر نامه..."
            />
          </Field>
          <div className="flex items-center gap-3 pt-2">
            <button type="submit" className={`${primaryButtonClass} flex-1`}>{editId ? 'ذخیره تغییرات' : 'ثبت نامه'}</button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setEditId(null);
                setForm(emptyForm);
              }}
              className={secondaryButtonClass}
            >
              انصراف
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
