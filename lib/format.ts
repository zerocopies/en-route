import type { Inspection } from './types';

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTime(iso: string): string {
  return `${formatDate(iso)}, ${formatTime(iso)}`;
}

export function reportId(insp: { id: string; createdAt: string }): string {
  const stamp = insp.createdAt.replaceAll('-', '').replaceAll(':', '').slice(2, 14);
  return `DVIR-${stamp}-${insp.id.slice(-4).toUpperCase()}`;
}

export function countDefects(insp: Inspection): number {
  return insp.items.filter((i) => i.status === 'defect').length;
}

export function countSerious(insp: Inspection): number {
  return insp.items.filter((i) => i.status === 'defect' && i.severity === 'serious').length;
}
