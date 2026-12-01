// لایهٔ آموزش: دریافت محتوای ویرایش‌شده توسط مدیر، پیشرفت هر کاربر و پشتیبانی آفلاین
import { api } from './api';
import { enqueueOffline } from './offline';
import { trainingFor, mergeTraining, type TrainingContent } from './training';

const OVERRIDE_KEY = 'gg_training_overrides_v1';
const PROGRESS_KEY = 'gg_training_progress';
const TTL = 5 * 60_000;

export interface TrainingState {
  overrides: Record<string, Partial<TrainingContent>>;
  progress: Set<string>;
  stats: Record<string, number> | null;
  server: boolean;
  at: number;
}

const readJson = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

export function readLocalProgress(): Set<string> {
  const value = readJson<unknown>(PROGRESS_KEY, []);
  return new Set(Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []);
}

function writeLocalProgress(progress: Set<string>) {
  try { localStorage.setItem(PROGRESS_KEY, JSON.stringify([...progress])); } catch { /* حافظه پر است */ }
}

function readOverrideCache(): Record<string, Partial<TrainingContent>> {
  const value = readJson<unknown>(OVERRIDE_KEY, {});
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, Partial<TrainingContent>>)
    : {};
}

export function applyTrainingOverride(pathname: string, state: TrainingState | null): TrainingContent {
  const baseContent = trainingFor(pathname);
  const override = state?.overrides?.[pathname];
  return mergeTraining(baseContent, override || null);
}

let cache: TrainingState | null = null;
let inflight: Promise<TrainingState> | null = null;

export function cachedTrainingState(): TrainingState | null {
  return cache;
}

export async function loadTrainingState(force = false): Promise<TrainingState> {
  if (!force && cache && Date.now() - cache.at < TTL) return cache;
  if (inflight) return inflight;
  inflight = (async () => {
    const localProgress = readLocalProgress();
    try {
      const snapshot = await api.training();
      const overrides: Record<string, Partial<TrainingContent>> = {};
      for (const row of snapshot.overrides || []) {
        if (row && typeof row.key === 'string' && row.data && typeof row.data === 'object') {
          overrides[row.key] = row.data;
        }
      }
      try { localStorage.setItem(OVERRIDE_KEY, JSON.stringify(overrides)); } catch { /* ignore */ }
      const progress = new Set<string>(localProgress);
      for (const row of snapshot.progress || []) {
        if (row.status === 'completed') progress.add(row.key);
        else progress.delete(row.key);
      }
      writeLocalProgress(progress);
      const stats: Record<string, number> = {};
      for (const row of snapshot.stats || []) stats[row.key] = Number(row.completed) || 0;
      cache = { overrides, progress, stats: snapshot.stats ? stats : null, server: true, at: Date.now() };
    } catch {
      cache = { overrides: readOverrideCache(), progress: localProgress, stats: null, server: false, at: Date.now() };
    }
    return cache;
  })();
  try {
    return await inflight;
  } finally {
    inflight = null;
  }
}

export async function markTrainingDone(key: string, done: boolean): Promise<void> {
  const progress = readLocalProgress();
  if (done) progress.add(key); else progress.delete(key);
  writeLocalProgress(progress);
  if (cache) cache = { ...cache, progress: new Set(progress) };
  try {
    if (done) await api.saveTrainingProgress(key, 'completed');
    else await api.resetTrainingProgress(key);
  } catch {
    enqueueOffline({
      method: 'POST',
      path: '/training/progress',
      body: done ? { key, status: 'completed' } : { key, reset: true },
    });
  }
  window.dispatchEvent(new CustomEvent('gg-training-progress', { detail: key }));
}

export function trainingProgressPercent(state: TrainingState | null, keys: string[]): number {
  if (!keys.length) return 0;
  const done = state ? keys.filter((k) => state.progress.has(k)).length : 0;
  return Math.round((done / keys.length) * 100);
}
