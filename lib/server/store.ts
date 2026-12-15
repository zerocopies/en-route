import { mkdir, readFile, rename, writeFile } from 'fs/promises';
import path from 'path';
import type { Inspection } from '../types';

const DATA_DIR = process.env.EN_ROUTE_DATA_DIR || path.join(process.cwd(), 'data');
const FILE = path.join(DATA_DIR, 'inspections.json');

async function readAll(): Promise<Inspection[]> {
  try {
    const raw = await readFile(FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeAll(list: Inspection[]): Promise<void> {
  await mkdir(DATA_DIR, { recursive: true });
  const tmp = `${FILE}.tmp`;
  await writeFile(tmp, JSON.stringify(list, null, 2), 'utf8');
  await rename(tmp, FILE);
}

export async function listInspections(): Promise<Inspection[]> {
  const list = await readAll();
  return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function upsertInspections(incoming: Inspection[]): Promise<number> {
  const list = await readAll();
  const byId = new Map(list.map((i) => [i.id, i]));
  let merged = 0;
  for (const next of incoming) {
    if (!next?.id || !Array.isArray(next.items)) continue;
    const current = byId.get(next.id);
    if (!current || (next.updatedAt ?? '') >= (current.updatedAt ?? '')) {
      byId.set(next.id, next);
      merged += 1;
    }
  }
  await writeAll([...byId.values()]);
  return merged;
}
