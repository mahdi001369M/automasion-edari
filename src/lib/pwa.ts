// نصب یک‌کلیکی برنامه روی دستگاه (PWA):
// رویداد beforeinstallprompt را نگه می‌داریم تا با یک کلیک کاربر، پنجرهٔ نصب مرورگر باز شود.
// اگر مرورگر اجازهٔ نصب خودکار ندهد (iOS یا نبود شرط نصب)، راهنمای گام‌به‌گام نمایش داده می‌شود.

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type InstallPlatform = 'android' | 'ios' | 'desktop' | 'unknown';

export interface InstallSnapshot {
  canPrompt: boolean;
  installed: boolean;
  platform: InstallPlatform;
  browser: string;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installedFlag = false;
let initialized = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

let cachedSnapshot: InstallSnapshot | null = null;

function refresh() {
  cachedSnapshot = {
    canPrompt: Boolean(deferredPrompt),
    installed: installedFlag || isStandalone(),
    platform: detectPlatform(),
    browser: detectBrowser(),
  };
  emit();
}

export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const modes = ['standalone', 'window-controls-overlay', 'minimal-ui', 'fullscreen'];
  const matches = modes.some((mode) => window.matchMedia?.(`(display-mode: ${mode})`).matches);
  const iosStandalone = (window.navigator as unknown as { standalone?: boolean }).standalone === true;
  return matches || iosStandalone;
}

export function detectPlatform(): InstallPlatform {
  if (typeof navigator === 'undefined') return 'unknown';
  const ua = navigator.userAgent;
  if (/android/i.test(ua)) return 'android';
  if (/iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  if (/Windows|Macintosh|Linux|CrOS/.test(ua)) return 'desktop';
  return 'unknown';
}

export function detectBrowser(): string {
  if (typeof navigator === 'undefined') return '';
  const ua = navigator.userAgent;
  if (/Edg\//.test(ua)) return 'Edge';
  if (/OPR\/|Opera/.test(ua)) return 'Opera';
  if (/SamsungBrowser/.test(ua)) return 'Samsung Internet';
  if (/Firefox|FxiOS/.test(ua)) return 'Firefox';
  if (/Chrome|CriOS/.test(ua)) return 'Chrome';
  if (/Safari/.test(ua)) return 'Safari';
  return '';
}

/**
 * عکس فوری پایدار برای useSyncExternalStore؛ مرجع شیء تا تغییر واقعی ثابت می‌ماند
 * تا رندر بی‌پایان رخ ندهد.
 */
export function installSnapshot(): InstallSnapshot {
  if (!cachedSnapshot) {
    cachedSnapshot = {
      canPrompt: false,
      installed: isStandalone(),
      platform: detectPlatform(),
      browser: detectBrowser(),
    };
  }
  return cachedSnapshot;
}

export function subscribeInstall(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** یک بار در آغاز برنامه صدا زده می‌شود. */
export function initInstall(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  window.addEventListener('beforeinstallprompt', (event) => {
    // جلوگیری از نوار خودکار مرورگر؛ نصب فقط با کلیک کاربر انجام می‌شود
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    refresh();
  });

  window.addEventListener('appinstalled', () => {
    installedFlag = true;
    deferredPrompt = null;
    refresh();
  });

  window.matchMedia?.('(display-mode: standalone)').addEventListener?.('change', refresh);
}

export type InstallOutcome = 'accepted' | 'dismissed' | 'installed' | 'unavailable';

/** اجرای نصب؛ اگر مرورگر پنجرهٔ نصب بدهد همان لحظه باز می‌شود. */
export async function promptInstall(): Promise<InstallOutcome> {
  if (installedFlag || isStandalone()) return 'installed';
  if (!deferredPrompt) return 'unavailable';
  const event = deferredPrompt;
  deferredPrompt = null;
  refresh();
  try {
    await event.prompt();
    const choice = await event.userChoice;
    if (choice.outcome === 'accepted') {
      installedFlag = true;
      refresh();
      return 'accepted';
    }
    // اگر کاربر پنجرهٔ نصب را ببندد، رویداد را نگه می‌داریم تا دکمه دوباره کار کند
    deferredPrompt = event;
    refresh();
    return 'dismissed';
  } catch {
    deferredPrompt = event;
    refresh();
    return 'unavailable';
  }
}
