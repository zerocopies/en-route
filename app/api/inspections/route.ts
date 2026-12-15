import { NextResponse } from 'next/server';
import { listInspections, upsertInspections } from '@/lib/server/store';
import type { Inspection } from '@/lib/types';

export async function GET() {
  const inspections = await listInspections();
  return NextResponse.json({ inspections });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }
  const incoming = (body as { inspections?: Inspection[] })?.inspections;
  if (!Array.isArray(incoming) || incoming.length === 0) {
    return NextResponse.json({ error: 'Expected { inspections: [...] }' }, { status: 400 });
  }
  const merged = await upsertInspections(incoming);
  return NextResponse.json({ ok: true, merged });
}
