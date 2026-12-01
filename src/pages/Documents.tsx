import { useState } from 'react';
import { documents as mockDocuments, factories } from '../data/mockData';
import type { Document, FactoryId, Confidentiality } from '../types';
import { Card } from '../components/ui/Card';
import { Modal, Field, inputClass, primaryButtonClass, secondaryButtonClass } from '../components/ui/Modal';
import { usePersistedState, faNum, todayFa, downloadFile } from '../lib/ui';
import { api } from '../lib/api';
import { FolderOpen, Plus, File, Download, Trash2, Upload, Search, History } from 'lucide-react';

const FOLDERS = ['نامه‌ها', 'قراردادها', 'دستورالعمل‌ها', 'فرم‌ها', 'بخشنامه‌ها', 'گزارش‌ها', 'صورت‌جلسات', 'مدارک پرسنلی', 'اسناد مالی', 'اسناد حقوقی', 'مدارک فنی'];

const confidentialityLabels: Record<string, string> = {
  public: 'عمومی',
  internal: 'داخلی',
  confidential: 'محرمانه',
  secret: 'سری',
};

const emptyForm = {
  name: '',
  type: 'PDF',
  folder: 'نامه‌ها',
  factoryId: 'golden' as FactoryId,
  confidentiality: 'internal' as Confidentiality,
  owner: '',
  size: '1.2 MB',
};

export function Documents() {
  const [docs, setDocs] = usePersistedState<Document[]>('gg_documents_v1', mockDocuments);
  const [folder, setFolder] = useState('all');
  const [search, setSearch] = useState('');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [viewing, setViewing] = useState<Document | null>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [toast, setToast] = useState('');
  const [ocrText, setOcrText] = useState('');
  const [ocrLoading, setOcrLoading] = useState(false);

  const notify = (m: string) => {
    setToast(m);
    window.setTimeout(() => setToast(''), 3200);
  };

  const runOcr = async () => {
    if (!file || ocrLoading) return;
    setOcrLoading(true);
    try {
      const reader = new FileReader();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
      const base64 = dataUrl.split(',')[1] || '';
      const mime = file.type || 'image/png';
      const res = await api.ocr(base64, mime);
      setOcrText(res.text || '');
      notify('متن از تصویر استخراج شد.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'استخراج متن ناموفق بود');
    } finally {
      setOcrLoading(false);
    }
  };

  const filtered = docs.filter((d) => {
    if (folder !== 'all' && d.folder !== folder) return false;
    if (search && !d.name.includes(search) && !d.owner.includes(search) && !d.type.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const addDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || uploading) return;
    setUploading(true);
    let fileId: string | undefined;
    let size = form.size;
    try {
      if (file) {
        const res = await api.uploadFile(file);
        fileId = res.file.id;
        size = res.file.size > 1024 * 1024
          ? `${(res.file.size / (1024 * 1024)).toFixed(1)} MB`
          : `${Math.max(1, Math.round(res.file.size / 1024))} KB`;
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'بارگذاری فایل ناموفق بود');
      setUploading(false);
      return;
    }
    const fileName = file?.name || (form.name.trim().includes('.') ? form.name.trim() : `${form.name.trim()}.${form.type.toLowerCase()}`);
    setDocs((prev) => [
      {
        id: `d-${Date.now()}`,
        name: fileName,
        type: form.type,
        folder: form.folder,
        factoryId: form.factoryId,
        confidentiality: form.confidentiality,
        owner: form.owner.trim() || 'کاربر جاری',
        createdAt: todayFa(),
        size,
        version: 1,
        ...(fileId ? { fileId } : {}),
      },
      ...prev,
    ]);
    notify(fileId ? `سند «${fileName}» با فایل واقعی در بایگانی سرور ذخیره شد.` : `فراداده سند «${fileName}» ثبت شد.`);
    setForm({ ...emptyForm });
    setFile(null);
    setUploadOpen(false);
    setUploading(false);
  };

  const uploadVersion = (doc: Document) => {
    setDocs((prev) => prev.map((d) => (d.id === doc.id ? { ...d, version: d.version + 1, createdAt: todayFa() } : d)));
    notify(`نسخه ${faNum(doc.version + 1)} سند «${doc.name}» ثبت شد.`);
  };

  const removeDoc = (doc: Document) => {
    setDocs((prev) => prev.filter((d) => d.id !== doc.id));
    notify(`سند «${doc.name}» حذف شد.`);
    if (viewing?.id === doc.id) setViewing(null);
  };

  const downloadDoc = (doc: Document) => {
    if (doc.fileId) {
      window.open(api.fileUrl(doc.fileId), '_blank', 'noopener');
      notify(`دانلود فایل «${doc.name}» آغاز شد.`);
      return;
    }
    const content = [
      'گروه صنعتی GOLDEN GROUP — سامانه بایگانی دیجیتال',
      '------------------------------------------',
      `نام فایل: ${doc.name}`,
      `نوع: ${doc.type}`,
      `پوشه: ${doc.folder}`,
      `نسخه: ${doc.version}`,
      `حجم: ${doc.size}`,
      `سطح دسترسی: ${confidentialityLabels[doc.confidentiality]}`,
      `مالک سند: ${doc.owner}`,
      `تاریخ ثبت: ${doc.createdAt}`,
      '',
      'این فایل نمونه‌ای است که از سامانه تولید شده است.',
    ].join('\n');
    downloadFile(doc.name.replace(/\.[^.]+$/, '') + '.txt', content);
    notify(`دانلود «${doc.name}» آغاز شد.`);
  };

  const folderCount = (f: string) => docs.filter((d) => d.folder === f).length;

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">اسناد و بایگانی دیجیتال</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">مدیریت اسناد، نسخه‌بندی و بایگانی امن</p>
        </div>
        <button onClick={() => setUploadOpen(true)} className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-l from-emerald-600 to-emerald-500 text-white rounded-xl shadow-lg text-sm font-medium">
          <Plus size={18} /> بارگذاری سند
        </button>
      </div>

      {toast && <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/20 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">{toast}</div>}

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-48 max-w-md">
          <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="جستجوی نام فایل، مالک یا نوع..." className="w-full pr-9 pl-3 py-2.5 rounded-xl bg-[color:var(--gg-card)] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30" />
        </div>
        <button onClick={() => { setFolder('all'); setSearch(''); }} className={`px-3 py-2 rounded-lg text-sm ${folder === 'all' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' : 'bg-[color:var(--gg-card)] dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}>
          همه پوشه‌ها ({faNum(docs.length)})
        </button>
        <span className="text-xs text-slate-400">{faNum(filtered.length)} سند</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <Card title="پوشه‌ها" className="lg:col-span-1">
          <div className="space-y-1">
            {FOLDERS.map((f) => (
              <button
                key={f}
                onClick={() => setFolder(f)}
                className={`w-full text-right px-3 py-2 rounded-lg text-sm flex items-center justify-between gap-2 ${folder === f ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/50'}`}
              >
                <span className="flex items-center gap-2"><FolderOpen size={16} className="text-amber-500" />{f}</span>
                <span className="text-xs text-slate-400">{faNum(folderCount(f))}</span>
              </button>
            ))}
          </div>
        </Card>

        <div className="lg:col-span-3">
          <Card title="اسناد" subtitle="لیست اسناد و فایل‌ها">
            <div className="overflow-x-auto -mx-6">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-700/50">
                    {['نام فایل', 'نوع', 'پوشه', 'حجم', 'نسخه', 'سطح دسترسی', 'مالک', 'تاریخ', 'عملیات'].map((h) => (
                      <th key={h} className="text-right py-3 px-4 font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((d) => (
                    <tr key={d.id} className="border-b border-slate-50 dark:border-slate-700/30 hover:bg-slate-50 dark:hover:bg-slate-700/20">
                      <td className="py-3 px-4">
                        <button onClick={() => setViewing(d)} className="flex items-center gap-2 text-slate-800 dark:text-slate-200 hover:text-emerald-600">
                          <File size={16} className="text-blue-500" />
                          {d.name}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{d.type}</td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{d.folder}</td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{d.size}</td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">v{faNum(d.version)}</td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">{confidentialityLabels[d.confidentiality]}</td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">{d.owner}</td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">{d.createdAt}</td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1">
                          <button onClick={() => downloadDoc(d)} title="دانلود" className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 hover:text-emerald-600"><Download size={16} /></button>
                          <button onClick={() => uploadVersion(d)} title="ثبت نسخه جدید" className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 hover:text-blue-600"><History size={16} /></button>
                          <button onClick={() => removeDoc(d)} title="حذف" className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 hover:text-red-600"><Trash2 size={16} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filtered.length === 0 && <tr><td colSpan={9} className="py-8 text-center text-sm text-slate-500">سندی در این پوشه یافت نشد.</td></tr>}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      </div>

      {/* Upload form */}
      <Modal open={uploadOpen} title="بارگذاری سند جدید" subtitle="فایل، پوشه و سطح دسترسی را تعیین کنید" onClose={() => setUploadOpen(false)}>
        <form onSubmit={addDocument} className="space-y-4">
          <Field label="نام سند">
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputClass} placeholder="مثلاً صورت‌جلسه هیئت مدیره" required />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="نوع فایل">
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className={inputClass}>
                {['PDF', 'DOCX', 'XLSX', 'PPTX', 'JPG', 'ZIP'].map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </Field>
            <Field label="پوشه">
              <select value={form.folder} onChange={(e) => setForm({ ...form, folder: e.target.value })} className={inputClass}>
                {FOLDERS.map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
            </Field>
            <Field label="کارخانه">
              <select value={form.factoryId} onChange={(e) => setForm({ ...form, factoryId: e.target.value as FactoryId })} className={inputClass}>
                {factories.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </Field>
            <Field label="سطح محرمانگی">
              <select value={form.confidentiality} onChange={(e) => setForm({ ...form, confidentiality: e.target.value as Confidentiality })} className={inputClass}>
                {Object.entries(confidentialityLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </Field>
            <Field label="مالک سند">
              <input value={form.owner} onChange={(e) => setForm({ ...form, owner: e.target.value })} className={inputClass} placeholder="نام مالک (اختیاری)" />
            </Field>
            <Field label="حجم فایل">
              <input value={form.size} onChange={(e) => setForm({ ...form, size: e.target.value })} className={inputClass} placeholder="2.4 MB" />
            </Field>
          </div>
          <Field label="فایل سند (اختیاری — حداکثر ۱۵ مگابایت)">
            <input
              type="file"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="w-full text-xs text-slate-600 dark:text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:px-3 file:py-2 file:text-emerald-700 dark:file:bg-emerald-900/30 dark:file:text-emerald-300"
            />
          </Field>
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-600 p-4 text-center text-xs text-slate-500">
            <Upload size={20} className="mx-auto mb-2 text-slate-400" />
            {file ? `فایل انتخاب‌شده: ${file.name} (${Math.max(1, Math.round(file.size / 1024))} کیلوبایت)` : 'فایل روی فضای ذخیره‌سازی سرور نگهداری و با کنترل دسترسی دانلود می‌شود.'}
          </div>
          {file && (
            <div className="space-y-2">
              <button type="button" onClick={runOcr} disabled={ocrLoading} className="w-full rounded-xl bg-slate-100 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-200 disabled:opacity-60 dark:bg-slate-800 dark:text-slate-200">
                {ocrLoading ? 'در حال استخراج متن...' : 'استخراج متن از تصویر (OCR)'}
              </button>
              {ocrText && <textarea value={ocrText} onChange={(e) => setOcrText(e.target.value)} className="h-24 w-full rounded-xl border border-slate-200 p-2 text-xs dark:border-slate-700 dark:bg-slate-800" />}
            </div>
          )}
          <div className="flex items-center gap-3">
            <button type="submit" disabled={uploading} className={`${primaryButtonClass} flex-1 disabled:opacity-60`}>{uploading ? 'در حال بارگذاری...' : 'ثبت سند'}</button>
            <button type="button" onClick={() => setUploadOpen(false)} className={secondaryButtonClass}>انصراف</button>
          </div>
        </form>
      </Modal>

      {/* Document details */}
      <Modal open={viewing !== null} title="مشخصات سند" subtitle={viewing?.name} onClose={() => setViewing(null)}>
        {viewing && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3">
              {[
                ['نوع', viewing.type],
                ['پوشه', viewing.folder],
                ['نسخه', `v${faNum(viewing.version)}`],
                ['حجم', viewing.size],
                ['سطح دسترسی', confidentialityLabels[viewing.confidentiality]],
                ['مالک', viewing.owner],
                ['تاریخ ثبت', viewing.createdAt],
                ['کارخانه', factories.find((f) => f.id === viewing.factoryId)?.name ?? '—'],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl border border-slate-100 dark:border-slate-700 p-3">
                  <p className="text-xs text-slate-500">{k}</p>
                  <p className="mt-1 text-slate-800 dark:text-slate-100">{v}</p>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => downloadDoc(viewing)} className={`${primaryButtonClass} flex-1 flex items-center justify-center gap-2`}><Download size={16} /> دانلود</button>
              <button onClick={() => uploadVersion(viewing)} className="flex-1 px-4 py-2.5 rounded-xl bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 text-sm font-medium">نسخه جدید</button>
              <button onClick={() => setViewing(null)} className={secondaryButtonClass}>بستن</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
