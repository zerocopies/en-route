import type { Inspection } from './types';

const OUTBOX = 'outbox';
const DB_NAME = 'en-route';
const DB_VERSION = 2;

function openOutbox(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(OUTBOX)) {
        db.createObjectStore(OUTBOX, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withOutbox<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await openOutbox();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(OUTBOX, mode);
      const request = run(tx.objectStore(OUTBOX));
      request.onsuccess = () => resolve(request.result as T);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

export async function queueSync(inspectionId: string): Promise<void> {
  await withOutbox('readwrite', (s) => s.put({ id: inspectionId, queuedAt: new Date().toISOString() }));
}

export async function pendingCount(): Promise<number> {
  return withOutbox<number>('readonly', (s) => s.count());
}

export async function flushOutbox(): Promise<{ pushed: number; remaining: number }> {
  const queued = await withOutbox<{ id: string }[]>('readonly', (s) => s.getAll());
  if (queued.length === 0) return { pushed: 0, remaining: 0 };

  const { getInspections } = await import('./db');
  const all = await getInspections();
  const byId = new Map(all.map((i) => [i.id, i]));
  const toPush = queued.map((q) => byId.get(q.id)).filter((i): i is Inspection => Boolean(i));
  if (toPush.length === 0) {
    for (const q of queued) await withOutbox('readwrite', (s) => s.delete(q.id));
    return { pushed: 0, remaining: 0 };
  }

  try {
    const response = await fetch('/api/inspections', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ inspections: toPush }),
    });
    if (!response.ok) return { pushed: 0, remaining: queued.length };
    for (const q of queued) await withOutbox('readwrite', (s) => s.delete(q.id));
    return { pushed: toPush.length, remaining: 0 };
  } catch {
    return { pushed: 0, remaining: queued.length };
  }
}

export type ServerState = { online: boolean; pending: number };

export function startAutoSync(onChange?: (state: ServerState) => void): () => void {
  let stopped = false;

  async function run() {
    if (stopped) return;
    if (navigator.onLine) {
      await flushOutbox();
    }
    onChange?.({ online: navigator.onLine, pending: await pendingCount() });
  }

  run();
  const interval = setInterval(run, 20000);
  window.addEventListener('online', run);
  return () => {
    stopped = true;
    clearInterval(interval);
    window.removeEventListener('online', run);
  };
}
