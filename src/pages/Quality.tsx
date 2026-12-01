import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle, CheckCircle2, ClipboardCheck, Download, FlaskConical, Plus, Printer,
  Send, Snowflake, Trash2, XCircle,
} from 'lucide-react';
import { Card, EmptyState, StatCard } from '../components/ui/Card';
import { Badge, DemoBadge } from '../components/ui/Badge';
import { Button, IconButton } from '../components/ui/Button';
import { Field, inputClass, Modal, selectClass } from '../components/ui/Modal';
import { exportCsv, faNum, printHtml, todayFa, usePersistedState } from '../lib/ui';
import { api } from '../lib/api';
import {
  type LimitSpec, type QualitySample, type SampleResult, type TestKey,
  defaultLimitSpecs, evaluateSample, issuedSampleSequence, nextSampleCode, rememberSampleSequence,
  resultLabels, retentionDaysLeft, retentionExpiry, retentionState, sampleCodeNumber, sampleSeed, specForType,
} from '../lib/lims';

const factories = ['هلدینگ مرکزی', 'خوراک دام طلایی', 'خوراک دام بامزه', 'لبنی بامزه', 'کشاورزی', 'دامپروری'];
const shifts = ['صبح', 'عصر', 'شب'];
const approvalSteps = ['بازبینی نتیجهٔ آزمایش', 'تأیید کارشناس کیفیت', 'تصمیم مدیر کنترل کیفیت'];

const faDate = (iso?: string) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('fa-IR') : '—');
const faNumber = (value?: number | null) =>
  value === null || value === undefined || Number.isNaN(value) ? '—' : new Intl.NumberFormat('fa-IR').format(value);

const resultTone: Record<SampleResult, string> = { pass: 'emerald', fail: 'red', pending: 'orange' };

export function Quality() {
  const [samples, setSamples] = usePersistedState<QualitySample[]>('gg_lims_samples_v1', sampleSeed);
  const [specs, setSpecs] = usePersistedState<LimitSpec[]>('gg_lims_specs_v1', defaultLimitSpecs);
  const [tab, setTab] = useState<'samples' | 'limits' | 'retain'>('samples');
  const [search, setSearch] = useState('');
  const [resultFilter, setResultFilter] = useState<'all' | SampleResult>('all');
  const [openSample, setOpenSample] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({});
  const [testTarget, setTestTarget] = useState<QualitySample | null>(null);
  const [testForm, setTestForm] = useState<Record<string, string>>({});
  const [limitTarget, setLimitTarget] = useState<LimitSpec | null>(null);
  const [limitForm, setLimitForm] = useState<Record<string, string>>({});
  const [deleteTarget, setDeleteTarget] = useState<QualitySample | null>(null);
  const [toast, setToast] = useState('');
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [instances, setInstances] = useState<Record<string, string>>({});
  // ارسال‌های در جریان؛ کلیک سریع پیاپی نباید دو وظیفه بسازد
  const sendingRef = useRef<Set<string>>(new Set());

  /** نمونه‌ای که گردش تأییدش هنوز در جریان است، دوباره به کارتابل نمی‌رود */
  const approvalLocked = (sample: QualitySample) => {
    if (!sample.workflowInstanceId) return false;
    const status = instances[sample.workflowInstanceId] ?? sample.approvalStatus ?? 'running';
    return status === 'running';
  };

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(''), 3600);
  };

  useEffect(() => {
    api.instances()
      .then((res) => {
        const map: Record<string, string> = {};
        for (const inst of res.items || []) map[inst.id] = inst.status;
        setInstances(map);
      })
      .catch(() => { /* آفلاین: وضعیت قبلی حفظ می‌شود */ });
  }, []);

  const stats = useMemo(() => {
    const counts = { total: samples.length, pass: 0, fail: 0, pending: 0, retained: 0, expiring: 0 };
    for (const sample of samples) {
      counts[sample.result] += 1;
      const state = retentionState(sample);
      if (state === 'stored') {
        counts.retained += 1;
        if (retentionDaysLeft(sample.retainUntil as string) <= 7) counts.expiring += 1;
      }
    }
    return counts;
  }, [samples]);

  const filtered = samples.filter((sample) => {
    if (resultFilter !== 'all' && sample.result !== resultFilter) return false;
    if (!search.trim()) return true;
    const term = search.trim();
    return [sample.code, sample.product, sample.batch, sample.factory, sample.productType, sample.sampler]
      .some((value) => String(value ?? '').includes(term));
  });

  const retained = samples
    .filter((sample) => retentionState(sample) !== 'none')
    .sort((a, b) => String(a.retainUntil).localeCompare(String(b.retainUntil)));

  const openNewSample = () => {
    setForm({
      product: '',
      productType: specs[0]?.productType ?? 'شیر خام',
      factory: factories[0],
      batch: '',
      date: todayFa(),
      shift: shifts[0],
      sampler: '',
      retainLocation: 'یخچال نمونهٔ شاهد — آزمایشگاه مرکزی',
      retainDays: '30',
      note: '',
    });
    setOpenSample(true);
  };

  const saveSample = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!String(form.product ?? '').trim()) {
      notify('نام محصول یا شرح نمونه الزامی است.');
      return;
    }
    // کد نمونه از سرور (D1) گرفته می‌شود تا در هیچ دستگاهی تکراری نشود؛
    // فقط در حالت آفلاین شماره از فهرست همین دستگاه محاسبه می‌شود.
    let code: string;
    try {
      code = (await api.nextLimsCode()).code;
    } catch {
      code = nextSampleCode(samples, { lastIssued: issuedSampleSequence() });
    }
    const days = Number(String(form.retainDays ?? '').replace(/[^\d]/g, '')) || 0;
    const record: QualitySample = {
      id: `lims-${Date.now()}`,
      code,
      productType: String(form.productType ?? ''),
      product: String(form.product ?? '').trim(),
      batch: String(form.batch ?? '').trim(),
      factory: String(form.factory ?? ''),
      date: String(form.date ?? todayFa()),
      shift: String(form.shift ?? ''),
      sampler: String(form.sampler ?? '').trim(),
      result: 'pending',
      retainLocation: String(form.retainLocation ?? '').trim(),
      retainDays: days,
      retainUntil: days > 0 ? retentionExpiry(days) : undefined,
      retainStatus: days > 0 ? 'stored' : undefined,
      note: String(form.note ?? '').trim(),
      createdAt: todayFa(),
    };
    rememberSampleSequence(sampleCodeNumber(record.code) ?? 0);
    setSamples((prev) => [record, ...prev]);
    notify(`نمونهٔ ${record.code} ثبت شد و در انتظار آزمون است.`);
    setOpenSample(false);
  };

  const openTest = (sample: QualitySample) => {
    setTestTarget(sample);
    setTestForm({
      fat: sample.fat !== undefined ? String(sample.fat) : '',
      protein: sample.protein !== undefined ? String(sample.protein) : '',
      moisture: sample.moisture !== undefined ? String(sample.moisture) : '',
      micro: sample.micro !== undefined ? String(sample.micro) : '',
      tester: sample.tester ?? '',
    });
  };

  const saveTest = (event: React.FormEvent) => {
    event.preventDefault();
    if (!testTarget) return;
    const parse = (value: string) => {
      const raw = String(value ?? '').replace(/[^\d.]/g, '');
      return raw === '' ? undefined : Number(raw);
    };
    const updated: QualitySample = {
      ...testTarget,
      fat: parse(testForm.fat ?? ''),
      protein: parse(testForm.protein ?? ''),
      moisture: parse(testForm.moisture ?? ''),
      micro: parse(testForm.micro ?? ''),
      tester: String(testForm.tester ?? '').trim(),
      testedAt: todayFa(),
    };
    const evaluation = evaluateSample(updated, specForType(updated.productType, specs));
    updated.result = evaluation.result;
    setSamples((prev) => prev.map((row) => (row.id === updated.id ? updated : row)));
    setTestTarget(null);
    if (evaluation.result === 'fail') {
      notify(`نتیجهٔ ${updated.code}: رد — ${evaluation.failed.map((key) => (key === 'micro' ? 'بار میکروبی' : key === 'fat' ? 'چربی' : key === 'protein' ? 'پروتئین' : 'رطوبت')).join('، ')} خارج از حد مجاز است.`);
    } else if (evaluation.result === 'pass') {
      notify(`نتیجهٔ ${updated.code}: قبول — همهٔ آزمون‌های دارای حد در محدودهٔ مجاز هستند.`);
    } else {
      notify(`آزمون‌های ${updated.code} ذخیره شد؛ برای نتیجهٔ نهایی، آزمون‌های دارای حد کامل شود.`);
    }
  };

  const sendForApproval = async (sample: QualitySample) => {
    if (approvalLocked(sample)) {
      notify(`${sample.code} قبلاً به کارتابل ارسال شده و گردش تأیید آن در جریان است.`);
      return;
    }
    if (sendingRef.current.has(sample.id)) return;
    sendingRef.current.add(sample.id);
    setSendingId(sample.id);
    try {
      const res = await api.startApproval(
        'gg_lims_samples_v1',
        sample.id,
        `${sample.code} — ${sample.product}`,
        approvalSteps,
        { modulePath: '/quality', productType: sample.productType, result: sample.result },
      );
      setSamples((prev) => prev.map((row) => (row.id === sample.id ? { ...row, workflowInstanceId: res.instanceId, approvalStatus: 'running' } : row)));
      const list = await api.instances().catch(() => null);
      if (list) {
        const map: Record<string, string> = {};
        for (const inst of list.items || []) map[inst.id] = inst.status;
        setInstances(map);
      }
      notify(res.existing
        ? `${sample.code} از قبل در کارتابل است؛ وظیفهٔ تکراری ساخته نشد.`
        : 'نمونه برای بازبینی کیفیت ارسال شد و در کارتابل قرار گرفت.');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'ارسال برای تأیید انجام نشد.');
    } finally {
      sendingRef.current.delete(sample.id);
      setSendingId(null);
    }
  };

  const openLimit = (spec: LimitSpec) => {
    setLimitTarget(spec);
    setLimitForm({
      fatMin: spec.fatMin === null ? '' : String(spec.fatMin),
      fatMax: spec.fatMax === null ? '' : String(spec.fatMax),
      proteinMin: spec.proteinMin === null ? '' : String(spec.proteinMin),
      moistureMax: spec.moistureMax === null ? '' : String(spec.moistureMax),
      microMax: spec.microMax === null ? '' : String(spec.microMax),
      note: spec.note,
    });
  };

  const saveLimit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!limitTarget) return;
    const parse = (value?: string) => {
      const raw = String(value ?? '').replace(/[^\d.]/g, '');
      return raw === '' ? null : Number(raw);
    };
    const updated: LimitSpec = {
      ...limitTarget,
      fatMin: parse(limitForm.fatMin),
      fatMax: parse(limitForm.fatMax),
      proteinMin: parse(limitForm.proteinMin),
      moistureMax: parse(limitForm.moistureMax),
      microMax: parse(limitForm.microMax),
      note: String(limitForm.note ?? '').trim(),
    };
    setSpecs((prev) => prev.map((spec) => (spec.id === updated.id ? updated : spec)));
    setLimitTarget(null);
    notify(`حدود مجاز «${updated.productType}» ذخیره شد؛ آزمون‌های ثبت‌شده با همین حدود سنجیده می‌شوند.`);
  };

  const discardRetained = (sample: QualitySample) => {
    setSamples((prev) => prev.map((row) => (row.id === sample.id ? { ...row, retainStatus: 'discarded' } : row)));
    notify(`نمونهٔ شاهد ${sample.code} دور ریخته شد و از فهرست فعال خارج شد.`);
  };

  const removeSample = () => {
    if (!deleteTarget) return;
    setSamples((prev) => prev.filter((row) => row.id !== deleteTarget.id));
    notify(`نمونهٔ ${deleteTarget.code} حذف شد.`);
    setDeleteTarget(null);
  };

  const exportList = () =>
    exportCsv(
      'gg-lims-samples',
      ['کد نمونه', 'نوع محصول', 'محصول', 'مجموعه', 'بچ', 'تاریخ', 'چربی', 'پروتئین', 'رطوبت', 'بار میکروبی', 'نتیجه'],
      filtered.map((sample) => [
        sample.code, sample.productType, sample.product, sample.factory, sample.batch, sample.date,
        sample.fat ?? '', sample.protein ?? '', sample.moisture ?? '', sample.micro ?? '', resultLabels[sample.result],
      ]),
    );

  const exportPdf = () => {
    const link = document.createElement('a');
    link.href = api.recordsPdfUrl('gg_lims_samples_v1', {
      title: 'کارنامهٔ نمونه‌های آزمایشگاه',
      columns: [
        { key: 'code', label: 'کد نمونه' },
        { key: 'product', label: 'محصول' },
        { key: 'batch', label: 'بچ' },
        { key: 'date', label: 'تاریخ' },
        { key: 'result', label: 'نتیجه' },
      ],
    });
    link.download = 'gg-lims-samples.pdf';
    document.body.appendChild(link);
    link.click();
    link.remove();
    notify('خروجی PDF رسمی نمونه‌ها در حال آماده‌سازی است.');
  };

  const printList = () =>
    printHtml(
      'کارنامهٔ نمونه‌های آزمایشگاه',
      `<h1>کارنامهٔ نمونه‌های آزمایشگاه — ${faNum(filtered.length)} نمونه</h1>
       <table><thead><tr><th>کد</th><th>محصول</th><th>نوع</th><th>بچ</th><th>تاریخ</th><th>چربی</th><th>پروتئین</th><th>رطوبت</th><th>بار میکروبی</th><th>نتیجه</th></tr></thead>
       <tbody>${filtered.map((sample) => `<tr><td>${sample.code}</td><td>${sample.product}</td><td>${sample.productType}</td><td>${sample.batch}</td><td>${sample.date}</td><td>${sample.fat ?? '—'}</td><td>${sample.protein ?? '—'}</td><td>${sample.moisture ?? '—'}</td><td>${sample.micro ?? '—'}</td><td>${resultLabels[sample.result]}</td></tr>`).join('')}</tbody></table>`,
    );

  const activeSpec = testTarget ? specForType(testTarget.productType, specs) : undefined;

  return (
    <div className="animate-fadeIn space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <Badge variant="brand" dot>ماژول کیفیت</Badge>
            <Badge variant="gold">GOLDEN GROUP</Badge>
            <DemoBadge />
          </div>
          <h1 className="text-xl font-extrabold text-brand-900 sm:text-2xl dark:text-cream-50">کنترل کیفیت و آزمایشگاه (LIMS)</h1>
          <p className="mt-1 text-xs text-brand-900/55 sm:text-sm dark:text-brand-300">
            ثبت نمونه، آزمون چربی/پروتئین/رطوبت/بار میکروبی، سنجش خودکار با حد مجاز و نگهداری نمونهٔ شاهد.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" icon={<Download size={15} />} onClick={exportList}>Excel</Button>
          <Button variant="secondary" size="sm" icon={<Download size={15} />} onClick={exportPdf}>PDF رسمی</Button>
          <Button variant="secondary" size="sm" icon={<Printer size={15} />} onClick={printList}>چاپ</Button>
          <Button size="sm" icon={<Plus size={15} />} onClick={openNewSample}>ثبت نمونه</Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard title="کل نمونه‌ها" value={faNum(stats.total)} icon={<FlaskConical size={18} />} color="brand" />
        <StatCard title="قبول" value={faNum(stats.pass)} icon={<CheckCircle2 size={18} />} color="emerald" />
        <StatCard title="رد" value={faNum(stats.fail)} icon={<XCircle size={18} />} color="red" />
        <StatCard title="در انتظار آزمون" value={faNum(stats.pending)} icon={<ClipboardCheck size={18} />} color="orange" />
        <StatCard title="نمونهٔ شاهد فعال" value={faNum(stats.retained)} hint={stats.expiring ? `${faNum(stats.expiring)} نمونه نزدیک انقضا` : 'همه در بازهٔ نگهداری'} icon={<Snowflake size={18} />} color="blue" />
      </div>

      <div id="lims-tabs" className="flex flex-wrap gap-2">
        {([
          ['samples', 'نمونه‌ها و آزمون‌ها'],
          ['limits', 'حدود مجاز'],
          ['retain', 'نمونهٔ شاهد'],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            aria-pressed={tab === key}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === key
                ? 'bg-brand-700 text-white shadow-md shadow-brand-900/20'
                : 'border border-brand-900/12 bg-[color:var(--gg-card)] text-brand-800 hover:border-gold-500/50 dark:border-brand-300/15 dark:text-cream-100'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'samples' && (
        <Card padded={false}>
          <div className="flex flex-wrap items-center gap-2 border-b border-brand-900/8 p-4 dark:border-brand-300/10">
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="جست‌وجو در کد، محصول، بچ یا مجموعه"
              aria-label="جست‌وجوی نمونه"
              className={`${inputClass} max-w-xs`}
            />
            <select
              value={resultFilter}
              onChange={(event) => setResultFilter(event.target.value as typeof resultFilter)}
              aria-label="فیلتر نتیجه"
              className={`${selectClass} max-w-[11rem]`}
            >
              <option value="all">همهٔ نتیجه‌ها</option>
              <option value="pass">قبول</option>
              <option value="fail">رد</option>
              <option value="pending">در انتظار آزمون</option>
            </select>
            <span className="text-[11px] text-brand-900/45 dark:text-brand-300">{faNum(filtered.length)} نمونه</span>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={<FlaskConical size={22} />}
              title="نمونه‌ای یافت نشد"
              description="با «ثبت نمونه» نخستین نمونهٔ آزمایشگاه را ثبت کنید."
              action={<Button size="sm" icon={<Plus size={15} />} onClick={openNewSample}>ثبت نمونه</Button>}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px] text-right text-xs">
                <thead className="bg-brand-900/6 text-[11px] font-semibold text-brand-900/70 dark:bg-brand-300/8 dark:text-brand-300">
                  <tr>
                    <th className="px-3 py-2.5 font-semibold">کد</th>
                    <th className="px-3 py-2.5 font-semibold">محصول / نوع</th>
                    <th className="px-3 py-2.5 font-semibold">مجموعه</th>
                    <th className="px-3 py-2.5 font-semibold">بچ</th>
                    <th className="px-3 py-2.5 font-semibold">تاریخ</th>
                    <th className="px-3 py-2.5 font-semibold">چربی</th>
                    <th className="px-3 py-2.5 font-semibold">پروتئین</th>
                    <th className="px-3 py-2.5 font-semibold">رطوبت</th>
                    <th className="px-3 py-2.5 font-semibold">بار میکروبی</th>
                    <th className="px-3 py-2.5 font-semibold">نتیجه</th>
                    <th className="px-3 py-2.5 font-semibold">اقدام</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((sample) => {
                    const evaluation = evaluateSample(sample, specForType(sample.productType, specs));
                    const approval = sample.workflowInstanceId ? instances[sample.workflowInstanceId] ?? sample.approvalStatus : '';
                    const approvalSent = approvalLocked(sample);
                    return (
                      <tr key={sample.id} className="border-t border-brand-900/6 align-top dark:border-brand-300/8">
                        <td className="px-3 py-2.5 font-semibold text-brand-900 dark:text-cream-50">{sample.code}</td>
                        <td className="px-3 py-2.5">
                          <div className="font-medium text-brand-900 dark:text-cream-50">{sample.product}</div>
                          <div className="text-[11px] text-brand-900/50 dark:text-brand-300">{sample.productType}</div>
                        </td>
                        <td className="px-3 py-2.5 text-brand-900/70 dark:text-brand-300">{sample.factory || '—'}</td>
                        <td className="px-3 py-2.5 text-brand-900/70 dark:text-brand-300">{sample.batch || '—'}</td>
                        <td className="px-3 py-2.5 text-brand-900/70 dark:text-brand-300">{sample.date}</td>
                        <td className="px-3 py-2.5">{faNumber(sample.fat)}</td>
                        <td className="px-3 py-2.5">{faNumber(sample.protein)}</td>
                        <td className="px-3 py-2.5">{faNumber(sample.moisture)}</td>
                        <td className="px-3 py-2.5">{faNumber(sample.micro)}</td>
                        <td className="px-3 py-2.5">
                          <Badge variant={resultTone[sample.result]} dot>{resultLabels[sample.result]}</Badge>
                          {sample.result === 'fail' && (
                            <div className="mt-1 flex items-center gap-1 text-[10px] text-red-600 dark:text-red-300">
                              <AlertTriangle size={11} aria-hidden />
                              {faNum(evaluation.failed.length)} آزمون خارج از حد
                            </div>
                          )}
                          {approval && (
                            <div className="mt-1 text-[10px] text-brand-900/45 dark:text-brand-300">
                              کارتابل: {approval === 'running' ? 'در جریان' : approval === 'approved' ? 'تأیید شد' : approval === 'rejected' ? 'رد شد' : approval}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-1">
                            <IconButton label="ثبت آزمون" onClick={() => openTest(sample)}>
                              <FlaskConical size={15} />
                            </IconButton>
                            <IconButton
                              label={approvalSent ? 'در کارتابل در جریان است' : 'ارسال برای تأیید'}
                              onClick={() => sendForApproval(sample)}
                              disabled={sendingId === sample.id || sample.result === 'pending' || approvalSent}
                            >
                              <Send size={15} />
                            </IconButton>
                            <IconButton label="حذف نمونه" onClick={() => setDeleteTarget(sample)}>
                              <Trash2 size={15} />
                            </IconButton>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className="border-t border-brand-900/8 px-4 py-3 text-[11px] leading-5 text-brand-900/45 dark:border-brand-300/10 dark:text-brand-300">
            رکوردهای اولیهٔ این فهرست نمونه‌اند؛ با ثبت نخستین نمونهٔ واقعی جای آن‌ها را می‌گیرند. نتیجهٔ هر نمونه به‌صورت خودکار از «حدود مجاز» همان نوع محصول محاسبه می‌شود.
          </p>
        </Card>
      )}

      {tab === 'limits' && (
        <Card title="حدود مجاز آزمون‌ها" subtitle="هر نوع محصول حد خودش را دارد؛ تغییر این مقادیر روی ارزیابی نمونه‌های بعدی اثر می‌گذارد." padded={false}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-right text-xs">
              <thead className="bg-brand-900/6 text-[11px] font-semibold text-brand-900/70 dark:bg-brand-300/8 dark:text-brand-300">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">نوع محصول</th>
                  <th className="px-3 py-2.5 font-semibold">عنوان</th>
                  <th className="px-3 py-2.5 font-semibold">چربی</th>
                  <th className="px-3 py-2.5 font-semibold">پروتئین</th>
                  <th className="px-3 py-2.5 font-semibold">رطوبت</th>
                  <th className="px-3 py-2.5 font-semibold">بار میکروبی</th>
                  <th className="px-3 py-2.5 font-semibold">توضیح</th>
                  <th className="px-3 py-2.5 font-semibold">اقدام</th>
                </tr>
              </thead>
              <tbody>
                {specs.map((spec) => (
                  <tr key={spec.id} className="border-t border-brand-900/6 align-top dark:border-brand-300/8">
                    <td className="px-3 py-2.5 font-semibold text-brand-900 dark:text-cream-50">{spec.productType}</td>
                    <td className="px-3 py-2.5 text-brand-900/70 dark:text-brand-300">{spec.title}</td>
                    <td className="px-3 py-2.5">{spec.fatMin === null && spec.fatMax === null ? '—' : `${faNumber(spec.fatMin)} تا ${faNumber(spec.fatMax)}`}</td>
                    <td className="px-3 py-2.5">{spec.proteinMin === null ? '—' : `≥ ${faNumber(spec.proteinMin)}`}</td>
                    <td className="px-3 py-2.5">{spec.moistureMax === null ? '—' : `≤ ${faNumber(spec.moistureMax)}`}</td>
                    <td className="px-3 py-2.5">{spec.microMax === null ? '—' : `≤ ${faNumber(spec.microMax)}`}</td>
                    <td className="max-w-[18rem] px-3 py-2.5 text-[11px] leading-5 text-brand-900/55 dark:text-brand-300">{spec.note}</td>
                    <td className="px-3 py-2.5">
                      <Button variant="secondary" size="sm" onClick={() => openLimit(spec)}>ویرایش</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'retain' && (
        <Card
          title="نمونهٔ شاهد"
          subtitle="نمونه‌هایی که تا تاریخ مشخص در آزمایشگاه نگهداری می‌شوند؛ پس از پایان بازه دور ریخته می‌شوند."
          padded={false}
        >
          {retained.length === 0 ? (
            <EmptyState icon={<Snowflake size={22} />} title="نمونهٔ شاهدی ثبت نشده" description="هنگام ثبت نمونه، محل و مدت نگهداری را وارد کنید تا اینجا فهرست شود." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-right text-xs">
                <thead className="bg-brand-900/6 text-[11px] font-semibold text-brand-900/70 dark:bg-brand-300/8 dark:text-brand-300">
                  <tr>
                    <th className="px-3 py-2.5 font-semibold">کد</th>
                    <th className="px-3 py-2.5 font-semibold">محصول</th>
                    <th className="px-3 py-2.5 font-semibold">محل نگهداری</th>
                    <th className="px-3 py-2.5 font-semibold">تا تاریخ</th>
                    <th className="px-3 py-2.5 font-semibold">روز باقی‌مانده</th>
                    <th className="px-3 py-2.5 font-semibold">وضعیت</th>
                    <th className="px-3 py-2.5 font-semibold">اقدام</th>
                  </tr>
                </thead>
                <tbody>
                  {retained.map((sample) => {
                    const state = retentionState(sample);
                    const left = retentionDaysLeft(sample.retainUntil as string);
                    return (
                      <tr key={sample.id} className="border-t border-brand-900/6 dark:border-brand-300/8">
                        <td className="px-3 py-2.5 font-semibold text-brand-900 dark:text-cream-50">{sample.code}</td>
                        <td className="px-3 py-2.5 text-brand-900/70 dark:text-brand-300">{sample.product}</td>
                        <td className="px-3 py-2.5 text-brand-900/70 dark:text-brand-300">{sample.retainLocation || '—'}</td>
                        <td className="px-3 py-2.5">{faDate(sample.retainUntil)}</td>
                        <td className="px-3 py-2.5">{state === 'discarded' ? '—' : faNum(Math.max(left, 0))}</td>
                        <td className="px-3 py-2.5">
                          {state === 'stored' && <Badge variant={left <= 7 ? 'orange' : 'emerald'} dot>{left <= 7 ? 'نزدیک انقضا' : 'در نگهداری'}</Badge>}
                          {state === 'expired' && <Badge variant="red" dot>پایان بازه</Badge>}
                          {state === 'discarded' && <Badge variant="slate" dot>دور ریخته شد</Badge>}
                        </td>
                        <td className="px-3 py-2.5">
                          {state !== 'discarded' && (
                            <Button variant="secondary" size="sm" icon={<Trash2 size={14} />} onClick={() => discardRetained(sample)}>دور ریخته شد</Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      <Modal
        open={openSample}
        title="ثبت نمونهٔ جدید"
        subtitle="اطلاعات نمونه‌گیری و نمونهٔ شاهد را وارد کنید؛ آزمون‌ها بعد از نمونه‌گیری ثبت می‌شوند."
        onClose={() => setOpenSample(false)}
        size="lg"
        footer={(
          <>
            <Button variant="secondary" onClick={() => setOpenSample(false)}>انصراف</Button>
            <Button type="submit" form="lims-sample-form">ثبت نمونه</Button>
          </>
        )}
      >
        <form id="lims-sample-form" onSubmit={saveSample} className="grid gap-3 sm:grid-cols-2">
          <Field label="محصول یا شرح نمونه" required>
            <input className={inputClass} value={form.product ?? ''} onChange={(event) => setForm({ ...form, product: event.target.value })} placeholder="مثال: شیر خام تانکر دامداری مهر" />
          </Field>
          <Field label="نوع محصول">
            <select className={selectClass} value={form.productType ?? ''} onChange={(event) => setForm({ ...form, productType: event.target.value })}>
              {specs.map((spec) => (
                <option key={spec.id} value={spec.productType}>{spec.productType}</option>
              ))}
            </select>
          </Field>
          <Field label="مجموعه">
            <select className={selectClass} value={form.factory ?? ''} onChange={(event) => setForm({ ...form, factory: event.target.value })}>
              {factories.map((factory) => <option key={factory} value={factory}>{factory}</option>)}
            </select>
          </Field>
          <Field label="شمارهٔ بچ" hint="برای ردیابی و فراخوان محصول">
            <input className={inputClass} value={form.batch ?? ''} onChange={(event) => setForm({ ...form, batch: event.target.value })} placeholder="B-۱۴۰۴-۰۹۱۲" />
          </Field>
          <Field label="تاریخ نمونه‌گیری">
            <input className={inputClass} value={form.date ?? ''} onChange={(event) => setForm({ ...form, date: event.target.value })} placeholder="۱۴۰۴/۰۹/۱۲" />
          </Field>
          <Field label="شیفت">
            <select className={selectClass} value={form.shift ?? ''} onChange={(event) => setForm({ ...form, shift: event.target.value })}>
              {shifts.map((shift) => <option key={shift} value={shift}>{shift}</option>)}
            </select>
          </Field>
          <Field label="نمونه‌گیر">
            <input className={inputClass} value={form.sampler ?? ''} onChange={(event) => setForm({ ...form, sampler: event.target.value })} placeholder="نام و نام خانوادگی" />
          </Field>
          <Field label="محل نگهداری نمونهٔ شاهد">
            <input className={inputClass} value={form.retainLocation ?? ''} onChange={(event) => setForm({ ...form, retainLocation: event.target.value })} />
          </Field>
          <Field label="مدت نگهداری نمونهٔ شاهد (روز)" hint="صفر یعنی نمونهٔ شاهد نگه داشته نمی‌شود">
            <input className={inputClass} inputMode="numeric" value={form.retainDays ?? ''} onChange={(event) => setForm({ ...form, retainDays: event.target.value })} placeholder="۳۰" />
          </Field>
          <Field label="یادداشت">
            <input className={inputClass} value={form.note ?? ''} onChange={(event) => setForm({ ...form, note: event.target.value })} placeholder="توضیح کوتاه (اختیاری)" />
          </Field>
        </form>
      </Modal>

      <Modal
        open={Boolean(testTarget)}
        title={testTarget ? `ثبت آزمون ${testTarget.code}` : 'ثبت آزمون'}
        subtitle={activeSpec ? `حدود مجاز ${activeSpec.productType}: ${activeSpec.note}` : 'برای این نوع محصول حد مجازی تعریف نشده است.'}
        onClose={() => setTestTarget(null)}
        footer={(
          <>
            <Button variant="secondary" onClick={() => setTestTarget(null)}>انصراف</Button>
            <Button type="submit" form="lims-test-form">ذخیرهٔ آزمون</Button>
          </>
        )}
      >
        <form id="lims-test-form" onSubmit={saveTest} className="grid gap-3 sm:grid-cols-2">
          {([
            ['fat', 'چربی (٪)'],
            ['protein', 'پروتئین (٪)'],
            ['moisture', 'رطوبت (٪)'],
            ['micro', 'بار میکروبی (CFU/g)'],
          ] as [TestKey, string][]).map(([key, label]) => (
            <Field key={key} label={label}>
              <input
                className={inputClass}
                inputMode="decimal"
                value={testForm[key] ?? ''}
                onChange={(event) => setTestForm({ ...testForm, [key]: event.target.value })}
                placeholder="خالی بگذارید اگر سنجیده نشده"
              />
            </Field>
          ))}
          <Field label="کارشناس آزمایشگاه">
            <input className={inputClass} value={testForm.tester ?? ''} onChange={(event) => setTestForm({ ...testForm, tester: event.target.value })} placeholder="نام مسئول آزمون" />
          </Field>
          <p className="text-[11px] leading-6 text-brand-900/50 sm:col-span-2 dark:text-brand-300">
            نتیجه پس از ذخیره به‌صورت خودکار محاسبه می‌شود؛ نمونهٔ دارای آزمون خارج از حد، «رد» و نمونهٔ ناقص «در انتظار آزمون» می‌ماند.
          </p>
        </form>
      </Modal>

      <Modal
        open={Boolean(limitTarget)}
        title={limitTarget ? `حدود مجاز ${limitTarget.productType}` : 'حدود مجاز'}
        subtitle="خالی گذاشتن هر مورد یعنی آن آزمون برای این محصول حدی ندارد."
        onClose={() => setLimitTarget(null)}
        footer={(
          <>
            <Button variant="secondary" onClick={() => setLimitTarget(null)}>انصراف</Button>
            <Button type="submit" form="lims-limit-form">ذخیرهٔ حدود</Button>
          </>
        )}
      >
        <form id="lims-limit-form" onSubmit={saveLimit} className="grid gap-3 sm:grid-cols-2">
          <Field label="چربی — حداقل (٪)"><input className={inputClass} inputMode="decimal" value={limitForm.fatMin ?? ''} onChange={(event) => setLimitForm({ ...limitForm, fatMin: event.target.value })} /></Field>
          <Field label="چربی — حداکثر (٪)"><input className={inputClass} inputMode="decimal" value={limitForm.fatMax ?? ''} onChange={(event) => setLimitForm({ ...limitForm, fatMax: event.target.value })} /></Field>
          <Field label="پروتئین — حداقل (٪)"><input className={inputClass} inputMode="decimal" value={limitForm.proteinMin ?? ''} onChange={(event) => setLimitForm({ ...limitForm, proteinMin: event.target.value })} /></Field>
          <Field label="رطوبت — حداکثر (٪)"><input className={inputClass} inputMode="decimal" value={limitForm.moistureMax ?? ''} onChange={(event) => setLimitForm({ ...limitForm, moistureMax: event.target.value })} /></Field>
          <Field label="بار میکروبی — حداکثر (CFU/g)"><input className={inputClass} inputMode="decimal" value={limitForm.microMax ?? ''} onChange={(event) => setLimitForm({ ...limitForm, microMax: event.target.value })} /></Field>
          <Field label="توضیح"><input className={inputClass} value={limitForm.note ?? ''} onChange={(event) => setLimitForm({ ...limitForm, note: event.target.value })} /></Field>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        title="حذف نمونه"
        subtitle={deleteTarget ? `نمونهٔ ${deleteTarget.code} حذف می‌شود. این کار قابل بازگشت نیست.` : ''}
        onClose={() => setDeleteTarget(null)}
        footer={(
          <>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>انصراف</Button>
            <Button variant="danger" icon={<Trash2 size={15} />} onClick={removeSample}>حذف</Button>
          </>
        )}
      >
        <p className="text-sm text-brand-900/70 dark:text-brand-300">نمونه و نتیجهٔ آزمون آن از فهرست حذف می‌شود؛ در صورت نیاز به سابقه، بهتر است نتیجه را در کارتابل بفرستید.</p>
      </Modal>

      {toast && (
        <div className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-brand-900 px-4 py-2.5 text-xs font-medium text-cream-50 shadow-2xl">
          {toast}
        </div>
      )}
    </div>
  );
}
