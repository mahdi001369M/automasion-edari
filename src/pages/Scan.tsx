import { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, CheckCircle2, QrCode, ScanLine, Trash2 } from 'lucide-react';
import { Card, EmptyState } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Field, inputClass, selectClass } from '../components/ui/Modal';
import { faNum, todayFa, usePersistedState } from '../lib/ui';

interface ScanRecord {
  id: string;
  code: string;
  context: string;
  factory: string;
  note: string;
  date: string;
  status: string;
}

interface BarcodeDetectorLike {
  detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]>;
}

const CONTEXTS = ['انبار', 'بچ تولید', 'بازدیدکننده', 'دارایی', 'باسکول'];
const FACTORIES = ['هلدینگ مرکزی', 'خوراک دام طلایی', 'خوراک دام بامزه', 'لبنی بامزه', 'کشاورزی', 'دامپروری'];

export function Scan() {
  const [rows, setRows] = usePersistedState<ScanRecord[]>('gg_scans_v1', []);
  const [code, setCode] = useState('');
  const [context, setContext] = useState(CONTEXTS[0]);
  const [factory, setFactory] = useState(FACTORIES[1]);
  const [note, setNote] = useState('');
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [supported, setSupported] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const detectorRef = useRef<BarcodeDetectorLike | null>(null);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    const Detector = (window as unknown as { BarcodeDetector?: new (options?: { formats?: string[] }) => BarcodeDetectorLike }).BarcodeDetector;
    if (!Detector) return;
    try {
      detectorRef.current = new Detector({ formats: ['qr_code', 'code_128', 'ean_13', 'code_39'] });
      setSupported(true);
    } catch {
      setSupported(false);
    }
  }, []);

  const stopCamera = () => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraOn(false);
  };

  useEffect(() => () => stopCamera(), []);

  const scanLoop = async () => {
    const video = videoRef.current;
    const detector = detectorRef.current;
    if (!video || !detector) return;
    try {
      const results = await detector.detect(video);
      if (results.length > 0) {
        setCode(results[0].rawValue);
        stopCamera();
        return;
      }
    } catch {
      /* فریم بعدی را امتحان کن */
    }
    rafRef.current = requestAnimationFrame(() => { void scanLoop(); });
  };

  const startCamera = async () => {
    setCameraError('');
    if (!supported) {
      setCameraError('مرورگر این دستگاه اسکن خودکار را پشتیبانی نمی‌کند؛ کد را دستی وارد کنید.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraOn(true);
      void scanLoop();
    } catch {
      setCameraError('دسترسی به دوربین ممکن نشد. اجازهٔ دوربین را بدهید یا کد را دستی وارد کنید.');
    }
  };

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    const value = code.trim();
    if (!value) return;
    const record: ScanRecord = {
      id: `scan-${Date.now()}`,
      code: value,
      context,
      factory,
      note: note.trim(),
      date: todayFa(),
      status: 'recorded',
    };
    setRows((prev) => [record, ...prev]);
    setCode('');
    setNote('');
  };

  const remove = (id: string) => setRows((prev) => prev.filter((row) => row.id !== id));

  return (
    <div className="animate-fadeIn space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <Badge variant="brand" dot>اسکن موبایل</Badge>
            <Badge variant="gold">آفلاین‌پذیر</Badge>
          </div>
          <h1 className="text-xl font-extrabold text-brand-900 sm:text-2xl dark:text-cream-50">اسکن QR و بارکد</h1>
          <p className="mt-1 text-xs text-brand-900/55 sm:text-sm dark:text-brand-300">
            برای انبار، بچ تولید، بازدیدکننده، دارایی و باسکول — بدون اتصال هم ثبت می‌شود و بعد همگام می‌گردد
          </p>
        </div>
        <Badge variant={supported ? 'emerald' : 'orange'} dot>
          {supported ? 'دوربین و اسکن خودکار آماده' : 'ورود دستی کد'}
        </Badge>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="دوربین" subtitle="دوربین پشت گوشی را به کد بگیرید">
          <div className="relative overflow-hidden rounded-xl bg-brand-950/90">
            <video ref={videoRef} playsInline muted className="h-56 w-full object-cover" aria-label="پیش‌نمایش دوربین" />
            {!cameraOn && (
              <div className="absolute inset-0 grid place-items-center text-center text-cream-50/80">
                <div>
                  <ScanLine size={34} className="mx-auto mb-2" />
                  <p className="text-xs">دوربین خاموش است</p>
                </div>
              </div>
            )}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {cameraOn ? (
              <Button variant="secondary" size="sm" icon={<CameraOff size={15} />} onClick={stopCamera}>خاموش‌کردن دوربین</Button>
            ) : (
              <Button variant="gold" size="sm" icon={<Camera size={15} />} onClick={() => void startCamera()}>روشن‌کردن دوربین</Button>
            )}
            <span className="text-[11px] text-brand-900/50 dark:text-brand-300">کد خوانده‌شده خودکار در فرم کنار می‌نشیند.</span>
          </div>
          {cameraError && <p role="alert" className="mt-2 text-[11px] leading-5 text-orange-700 dark:text-orange-300">{cameraError}</p>}
        </Card>

        <Card title="ثبت کد" subtitle="کد اسکن‌شده یا دستی را ثبت کنید">
          <form onSubmit={save} className="space-y-3">
            <Field label="کد QR / بارکد" required>
              <input dir="ltr" value={code} onChange={(event) => setCode(event.target.value)} className={inputClass} placeholder="مثلاً B-1404-0912" required />
            </Field>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="نوع">
                <select value={context} onChange={(event) => setContext(event.target.value)} className={selectClass}>
                  {CONTEXTS.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </Field>
              <Field label="کارخانه / مجموعه">
                <select value={factory} onChange={(event) => setFactory(event.target.value)} className={selectClass}>
                  {FACTORIES.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </Field>
            </div>
            <Field label="یادداشت">
              <input value={note} onChange={(event) => setNote(event.target.value)} className={inputClass} placeholder="اختیاری" />
            </Field>
            <Button type="submit" icon={<QrCode size={16} />} disabled={!code.trim()}>ثبت اسکن</Button>
          </form>
        </Card>
      </div>

      <Card title="اسکن‌های ثبت‌شده" subtitle={`${faNum(rows.length)} رکورد — در قطع ارتباط در همین دستگاه می‌ماند`}>
        {rows.length === 0 ? (
          <EmptyState icon={<ScanLine size={22} />} title="هنوز اسکنی ثبت نشده" description="با دوربین یا ورود دستی، اولین کد را ثبت کنید." />
        ) : (
          <ul className="space-y-2">
            {rows.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand-900/8 px-3 py-2.5 dark:border-brand-300/10">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <code dir="ltr" className="rounded bg-brand-900/5 px-1.5 py-0.5 text-[11px] dark:bg-brand-300/10">{row.code}</code>
                    <Badge variant="blue">{row.context}</Badge>
                    <span className="text-[11px] text-brand-900/55 dark:text-brand-300">{row.factory}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-brand-900/50 dark:text-brand-300">
                    {row.date}{row.note ? ` — ${row.note}` : ''}
                  </p>
                </div>
                <button onClick={() => remove(row.id)} title="حذف" aria-label={`حذف اسکن ${row.code}`} className="rounded-lg p-1.5 text-brand-900/40 hover:text-red-600 dark:text-brand-300">
                  <Trash2 size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 flex items-center gap-1.5 text-[11px] text-brand-900/50 dark:text-brand-300">
          <CheckCircle2 size={13} className="text-brand-600 dark:text-gold-300" /> رکوردها در مجموعهٔ gg_scans_v1 ذخیره و پس از اتصال با سرور همگام می‌شوند.
        </p>
      </Card>
    </div>
  );
}
