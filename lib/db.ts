import { SEED_VEHICLES } from './checklist';
import type { Inspection, Vehicle } from './types';

const DB_NAME = 'en-route';
const DB_VERSION = 2;
const VEHICLES = 'vehicles';
const INSPECTIONS = 'inspections';
const OUTBOX = 'outbox';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(VEHICLES)) {
        db.createObjectStore(VEHICLES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(INSPECTIONS)) {
        db.createObjectStore(INSPECTIONS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(OUTBOX)) {
        db.createObjectStore(OUTBOX, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore<T>(
  storeName: string,
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest,
): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const request = run(tx.objectStore(storeName));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

export async function seedIfEmpty(): Promise<void> {
  const existing = await withStore<Vehicle[]>(VEHICLES, 'readonly', (s) => s.getAll());
  if (existing.length > 0) return;
  await withStore(VEHICLES, 'readwrite', (s) => {
    for (const v of SEED_VEHICLES) s.put(v);
    return s.get(SEED_VEHICLES[0].id);
  });
}

export async function getVehicles(): Promise<Vehicle[]> {
  const vehicles = await withStore<Vehicle[]>(VEHICLES, 'readonly', (s) => s.getAll());
  return vehicles.sort((a, b) => a.unit.localeCompare(b.unit));
}

export async function getInspections(): Promise<Inspection[]> {
  const list = await withStore<Inspection[]>(INSPECTIONS, 'readonly', (s) => s.getAll());
  return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getInspection(id: string): Promise<Inspection | undefined> {
  return withStore<Inspection | undefined>(INSPECTIONS, 'readonly', (s) => s.get(id));
}

export async function putInspection(inspection: Inspection): Promise<void> {
  const stamped: Inspection = { ...inspection, updatedAt: new Date().toISOString() };
  await withStore(INSPECTIONS, 'readwrite', (s) => s.put(stamped));
  const { queueSync } = await import('./sync');
  await queueSync(stamped.id);
}

export async function latestSubmittedBefore(
  inspections: Inspection[],
  current: Inspection,
): Promise<Inspection | undefined> {
  return inspections.find(
    (i) =>
      i.id !== current.id &&
      i.status === 'submitted' &&
      i.vehicleIds.some((v) => current.vehicleIds.includes(v)) &&
      i.createdAt <= current.createdAt,
  );
}
