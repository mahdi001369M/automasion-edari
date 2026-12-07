import { useEffect, useRef, useState } from 'react';
import { api, isNetworkError, ApiError } from './api';

function readLocal<T>(key: string, initial: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw) as T;
  } catch {
    /* ignore */
  }
  return initial;
}

function pendingKey(key: string) {
  return `gg_pending_${key}`;
}

function savePending<T>(key: string, value: T) {
  try { localStorage.setItem(pendingKey(key), JSON.stringify(value)); } catch { /* ignore */ }
}

function clearPending(key: string) {
  try { localStorage.removeItem(pendingKey(key)); } catch { /* ignore */ }
}

function reportSyncError(message: string) {
  window.dispatchEvent(new CustomEvent('gg-sync-error', { detail: message }));
}

export function mergeItems(base: unknown, ours: unknown, theirs: unknown): unknown[] {
  const baseArr = Array.isArray(base) ? base : [];
  const oursArr = Array.isArray(ours) ? ours : [];
  const theirsArr = Array.isArray(theirs) ? theirs : [];
  const baseMap = new Map(baseArr.map((r: any) => [String(r?.id), r]));
  const oursMap = new Map(oursArr.map((r: any) => [String(r?.id), r]));
  const theirsMap = new Map(theirsArr.map((r: any) => [String(r?.id), r]));
  const allIds = new Set([...oursMap.keys(), ...theirsMap.keys()]);
  const merged: any[] = [];
  for (const id of allIds) {
    const b = baseMap.get(id);
    const o = oursMap.get(id);
    const t = theirsMap.get(id);
    if (o && !t) {
      if (b && JSON.stringify(o) === JSON.stringify(b)) continue;
      merged.push(o);
    } else if (t && !o) {
      if (b && JSON.stringify(t) === JSON.stringify(b)) continue;
      merged.push(t);
    } else if (o && t) {
      if (!b) { merged.push(t); continue; }
      const result: any = { ...t };
      for (const key of Object.keys(o)) {
        if (key.startsWith('_')) continue;
        const baseVal = b?.[key];
        const oursVal = o?.[key];
        const theirsVal = t?.[key];
        const oursChanged = JSON.stringify(oursVal) !== JSON.stringify(baseVal);
        const theirsChanged = JSON.stringify(theirsVal) !== JSON.stringify(baseVal);
        if (oursChanged && !theirsChanged) result[key] = oursVal;
      }
      result.id = id;
      merged.push(result);
    }
  }
  return merged;
}

/**
 * state که هم در localStorage (برای نمایش سریع و کار آفلاین) و هم در پایگاه‌داده
 * مرکزی سرور ذخیره می‌شود؛ همه کاربران داده مشترک می‌بینند.
 */
/** مجموعه‌هایی که اطلاعات نمایش‌داده‌شده‌شان نمونه است (نه داده واقعی سرور) */
const sampleCollections = new Set<string>();

function markSample(key: string, isSample: boolean) {
  if (isSample) sampleCollections.add(key);
  else sampleCollections.delete(key);
  window.dispatchEvent(new CustomEvent('gg-sample-data', { detail: sampleCollections.size }));
}

export const sampleDataCount = () => sampleCollections.size;

export function usePersistedState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => readLocal(key, initial));
  const [ready, setReady] = useState(false);
  const valueRef = useRef(value);
  const lastSynced = useRef<string>('');
  const hadServerData = useRef(false);

  // ref فقط در افکت به‌روز می‌شود؛ نوشتن آن در حین رندر مجاز نیست
  useEffect(() => { valueRef.current = value; }, [value]);

  useEffect(() => {
    let alive = true;
    setReady(false);
    api.getCollection<T>(key)
      .then((res) => {
        if (!alive) return;
        hadServerData.current = true;
        if (res.initialized) {
          lastSynced.current = JSON.stringify(res.items);
          setValue(res.items as unknown as T);
          setReady(true);
          markSample(key, false);
          return;
        }
        // نخستین بار: داده‌های اولیه صفحه به سرور منتقل می‌شود
        // فقط اگر مرورگر قبلاً داده داشته باشد یا داده اولیه غیرخالی باشد، seed فرستاده می‌شود
        // (با مرورگر خالی، مجموعه‌های خالی ذخیره نمی‌شوند)
        const hadLocalData = (() => { try { return localStorage.getItem(key) !== null; } catch { return false; } })();
        const seed = (Array.isArray(valueRef.current) ? valueRef.current : initial) as T;
        lastSynced.current = JSON.stringify(seed);
        setValue(seed);
        setReady(true);
        const seedable = Array.isArray(seed) && seed.length > 0 &&
          (hadLocalData || (Array.isArray(initial) && (initial as unknown[]).length > 0));
        markSample(key, seedable);
        if (seedable) {
          api.putCollection(key, seed as { id?: string }[]).then((push) => {
            if (alive) lastSynced.current = JSON.stringify(push.items);
          }).catch((error: unknown) => {
            if (error instanceof ApiError && error.code === 'version_conflict') {
              api.getCollection<T>(key).then((res) => {
                if (alive) { lastSynced.current = JSON.stringify(res.items); setValue(res.items as unknown as T); }
              }).catch(() => { /* ignore */ });
            }
          });
        }
      })
      .catch((error: unknown) => {
        if (!alive) return;
        setReady(true);
        if (isNetworkError(error)) {
          const pending = readLocal<T | null>(pendingKey(key), null);
          if (pending) setValue(pending);
        }
      });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ }
    if (!ready || !hadServerData.current) return;
    const payload = JSON.stringify(value);
    if (payload === lastSynced.current) return;

    const timer = window.setTimeout(() => {
      api.putCollection(key, value as { id?: string }[])
        .then((res) => { lastSynced.current = JSON.stringify(res.items); clearPending(key); })
        .catch((error: unknown) => {
          if (error instanceof ApiError && error.code === 'version_conflict') {
            api.getCollection<T>(key).then((res) => {
              const theirs = res.items as unknown[];
              let base: unknown = [];
              try { base = JSON.parse(lastSynced.current || '[]'); } catch { base = []; }
              const merged = mergeItems(base, value, theirs);
              api.putCollection(key, merged as { id?: string }[]).then((r) => {
                lastSynced.current = JSON.stringify(r.items);
                setValue(r.items as unknown as T);
                clearPending(key);
                reportSyncError('تعارض نسخه: تغییرات شما با دادهٔ سرور ادغام شد.');
              }).catch(() => {
                lastSynced.current = JSON.stringify(theirs);
                setValue(theirs as unknown as T);
                reportSyncError('تعارض نسخه: داده‌ها از سرور بازخوانی شدند.');
              });
            }).catch(() => { /* ignore */ });
            return;
          }
          savePending(key, value);
          if (!isNetworkError(error) && error instanceof Error) reportSyncError(error.message);
        });
    }, 500);
    return () => window.clearTimeout(timer);
  }, [key, value, ready]);

  // تلاش دوباره برای ارسال تغییرات ذخیره‌نشده هنگام بازگشت اتصال
  useEffect(() => {
    const flush = () => {
      const pending = readLocal<T | null>(pendingKey(key), null);
      if (!pending) return;
      api.putCollection(key, pending as { id?: string }[])
        .then((res) => { lastSynced.current = JSON.stringify(res.items); clearPending(key); })
        .catch((error: unknown) => {
          if (error instanceof ApiError && error.code === 'version_conflict') {
            api.getCollection<T>(key).then((res) => { lastSynced.current = JSON.stringify(res.items); setValue(res.items as unknown as T); clearPending(key); }).catch(() => { /* ignore */ });
          }
        });
    };
    window.addEventListener('online', flush);
    const interval = window.setInterval(flush, 60_000);
    return () => { window.removeEventListener('online', flush); window.clearInterval(interval); };
  }, [key]);

  return [value, setValue] as const;
}

export const faNum = (n: number | string | null | undefined) =>
  String(n ?? 0).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);

/** ارقام فارسی/عربی را به لاتین تبدیل می‌کند تا مقایسه تاریخ با داده سرور درست باشد. */
export const enDigits = (value: string) => String(value ?? '')
  .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
  .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
  .trim();

export const todayFa = () => new Date().toLocaleDateString('fa-IR');

export const faToEn = (s: string) => s.replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));

/** شماره بعدی نامه بر اساس بیشترین شماره موجود (ارقام فارسی هم پشتیبانی می‌شود) */
export function nextLetterNumber(numbers: string[]) {
  const max = numbers.reduce((m, n) => {
    const part = faToEn(n).split('/')[1]?.replace(/[^\d]/g, '') ?? '0';
    return Math.max(m, Number(part) || 0);
  }, 0);
  // سال جاری شمسی جای سال ثابت قبلی (۱۴۰۳) استفاده می‌شود تا شمارهٔ نامه‌های جدید درست باشد
  const year = new Date().toLocaleDateString('fa-IR', { year: 'numeric' }).replace(/[^0-9۰-۹]/g, '');
  return `${year || '۱۴۰۳'}/${faNum(String(max + 1).padStart(3, '0'))}`;
}

export function downloadFile(filename: string, content: string, type = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function exportCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const csv = '\uFEFF' + [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\r\n');
  downloadFile(filename.endsWith('.csv') ? filename : `${filename}.csv`, csv, 'text/csv;charset=utf-8');
}

/** چاپ واقعی یک سند HTML مستقل (بدون تغییر صفحه جاری) */
export function printHtml(title: string, bodyHtml: string) {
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

  doc.open();
  doc.write(`<!doctype html>
<html dir="rtl" lang="fa">
<head>
<meta charset="utf-8" />
<title>${title}</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Vazirmatn:wght@300;400;500;600;700;800&display=swap" rel="stylesheet" />
<style>
  * { box-sizing: border-box; }
  :root { --ink: #1b2a20; --muted: #6b7a6d; --line: #dfe7dc; --green: #163c26; --gold: #d49b41; --paper: #fbfcf9; }
  html { direction: rtl; }
  body {
    font-family: 'Vazirmatn', 'IRANSans', Tahoma, system-ui, sans-serif;
    color: var(--ink); margin: 0; padding: 0; font-size: 10.5pt; line-height: 1.85;
    -webkit-print-color-adjust: exact; print-color-adjust: exact;
  }
  .head {
    display: flex; justify-content: space-between; align-items: center; gap: 16px;
    background: var(--green); color: #fff; border-radius: 10px; padding: 14px 18px; margin-bottom: 4px;
  }
  .head .brand { font-size: 13pt; font-weight: 800; color: var(--gold); letter-spacing: 0.08em; }
  .head .sub { font-size: 8pt; color: #dfe9df; margin-top: 2px; }
  .head .stamp { font-size: 8.5pt; color: #e6ede6; text-align: left; }
  .rule { height: 3px; border-radius: 2px; background: linear-gradient(90deg, #d49b41, #f0cd8a, #d49b41); margin: 0 0 20px; }
  h1 { font-size: 14pt; font-weight: 800; color: var(--green); margin: 0 0 6px; }
  h2 { font-size: 11pt; color: var(--green); margin: 18px 0 8px; padding-bottom: 6px; border-bottom: 1px solid var(--gold); }
  p { margin: 0 0 8px; }
  table { width: 100%; border-collapse: collapse; margin: 10px 0 16px; font-variant-numeric: tabular-nums; }
  thead { display: table-header-group; }
  th, td { border: 1px solid var(--line); padding: 8px 10px; text-align: right; font-size: 9pt; vertical-align: top; }
  th { background: var(--green); color: #fff; font-weight: 700; font-size: 9pt; }
  tbody tr:nth-child(even) td { background: #f4f8f3; }
  tr { break-inside: avoid; }
  .verify { margin-top: 18px; border: 1px dashed var(--gold); border-radius: 10px; padding: 10px 14px; font-size: 9pt; color: #5c4713; background: #fdf8ec; }
  .sign { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 22px; }
  .sign div { border: 1px dashed var(--line); border-radius: 8px; min-height: 68px; padding: 8px; font-size: 8.5pt; color: var(--muted); }
  .foot { margin-top: 26px; border-top: 1px solid var(--line); padding-top: 8px; font-size: 8pt; color: var(--muted); text-align: center; }
  @page { size: A4; margin: 14mm 12mm; }
</style>
</head>
<body>
  <div class="head">
    <div>
      <div class="brand">GOLDEN GROUP</div>
      <div class="sub">سامانه جامع اتوماسیون اداری — سند رسمی</div>
    </div>
    <div class="stamp">تاریخ چاپ: ${todayFa()}</div>
  </div>
  <div class="rule"></div>
  ${bodyHtml}
  <div class="foot">این سند از سامانه اتوماسیون اداری GOLDEN GROUP چاپ شده است.</div>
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
