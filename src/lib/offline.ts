// صف آفلاین ساده برای عملیات ناموفق به دلیل قطع شبکه
export interface OfflineAction {
  id: string;
  method: string;
  path: string;
  body: unknown;
  createdAt: string;
}

const KEY = 'gg_offline_queue_v1';

export const getOfflineQueue = (): OfflineAction[] => {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const enqueueOffline = (action: Omit<OfflineAction, 'id' | 'createdAt'>): OfflineAction => {
  const item: OfflineAction = {
    id: `off-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    method: action.method,
    path: action.path,
    body: action.body,
    createdAt: new Date().toISOString(),
  };
  const queue = getOfflineQueue();
  queue.push(item);
  localStorage.setItem(KEY, JSON.stringify(queue));
  window.dispatchEvent(new CustomEvent('gg-offline-queue', { detail: queue.length }));
  return item;
};

export const clearOfflineQueue = () => {
  localStorage.removeItem(KEY);
  window.dispatchEvent(new CustomEvent('gg-offline-queue', { detail: 0 }));
};

export const flushOfflineQueue = async (): Promise<{ sent: number; failed: number }> => {
  const queue = getOfflineQueue();
  if (!queue.length) return { sent: 0, failed: 0 };
  let sent = 0, failed = 0;
  const remaining: OfflineAction[] = [];
  for (const item of queue) {
    try {
      const res = await fetch(`/api${item.path}`, {
        method: item.method,
        credentials: 'same-origin',
        headers: { 'x-gg-csrf': '1', 'content-type': 'application/json' },
        body: item.body !== undefined ? JSON.stringify(item.body) : undefined,
      });
      if (res.ok) sent += 1; else { failed += 1; remaining.push(item); }
    } catch {
      failed += 1;
      remaining.push(item);
    }
  }
  localStorage.setItem(KEY, JSON.stringify(remaining));
  window.dispatchEvent(new CustomEvent('gg-offline-queue', { detail: remaining.length }));
  return { sent, failed };
};