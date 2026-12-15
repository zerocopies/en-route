'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { itemLabel } from '@/lib/checklist';
import { countDefects, formatDate, formatTime } from '@/lib/format';
import type { Inspection } from '@/lib/types';

type UnitState = {
  unit: string;
  latest: Inspection;
  openSerious: number;
  lastDefects: { itemId: string; severity: string; note?: string }[];
};

function summarize(inspections: Inspection[]): UnitState[] {
  const byUnit = new Map<string, UnitState>();
  for (const insp of inspections.filter((i) => i.status === 'submitted')) {
    for (const vehicleId of insp.vehicleIds) {
      const current = byUnit.get(vehicleId);
      if (!current || insp.createdAt > current.latest.createdAt) {
        byUnit.set(vehicleId, { unit: vehicleId, latest: insp, openSerious: 0, lastDefects: [] });
      }
    }
  }
  for (const state of byUnit.values()) {
    for (const item of state.latest.items) {
      if (item.status !== 'defect') continue;
      state.lastDefects.push({ itemId: item.itemId, severity: item.severity ?? 'minor', note: item.note });
      if (item.severity === 'serious' && !item.repaired) state.openSerious += 1;
    }
  }
  return [...byUnit.values()].sort((a, b) => {
    if (a.openSerious !== b.openSerious) return b.openSerious - a.openSerious;
    return b.latest.createdAt.localeCompare(a.latest.createdAt);
  });
}

export default function Board() {
  const [inspections, setInspections] = useState<Inspection[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastRefresh, setLastRefresh] = useState<string>('');

  useEffect(() => {
    let alive = true;

    async function load() {
      try {
        const response = await fetch('/api/inspections', { cache: 'no-store' });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = (await response.json()) as { inspections: Inspection[] };
        if (!alive) return;
        setInspections(data.inspections);
        setError(null);
        setLastRefresh(formatTime(new Date().toISOString()));
      } catch (err) {
        if (alive) setError(err instanceof Error ? err.message : 'Connection failed');
      }
    }

    load();
    const interval = setInterval(load, 15000);
    return () => {
      alive = false;
      clearInterval(interval);
    };
  }, []);

  const units = inspections ? summarize(inspections) : [];
  const grounded = units.filter((u) => u.openSerious > 0);
  const totalReports = inspections?.filter((i) => i.status === 'submitted').length ?? 0;

  return (
    <main>
      <header className="page-head">
        <div>
          <h1 className="t-title">Fleet board</h1>
          <p className="t-caption t-num" style={{ marginTop: 4 }}>
            {error
              ? `Offline — showing error: ${error}`
              : inspections
                ? `${units.length} units \u00b7 ${totalReports} reports \u00b7 refreshed ${lastRefresh}`
                : 'Loading\u2026'}
          </p>
        </div>
        <span className={`chip ${error ? 'chip-warn' : 'chip-good'}`}>{error ? 'No server' : 'Live'}</span>
      </header>

      {grounded.length > 0 && (
        <section className="hero is-bad" style={{ marginTop: 16 }}>
          <span className="t-section">Grounded</span>
          <h2 className="t-title" style={{ marginTop: 8 }}>
            {grounded.length} unit{grounded.length > 1 ? 's' : ''} with open serious defects
          </h2>
          <p className="t-caption">
            {grounded.map((u) => u.unit).join(', ')} {'\u2014'} dispatch prohibited until repairs are
            certified (49 CFR {'\u00a7'}396.11(a)).
          </p>
        </section>
      )}

      <section className="section-gap">
        <h2 className="t-section" style={{ marginBottom: 12 }}>
          Units
        </h2>
        {!inspections && !error && <p className="t-sub">{'Loading\u2026'}</p>}
        {inspections && units.length === 0 && (
          <div className="card card-pad">
            <p className="t-body" style={{ fontWeight: 620 }}>
              Nothing reported yet
            </p>
            <p className="t-sub" style={{ marginTop: 4 }}>
              Driver reports appear here once a device syncs.
            </p>
          </div>
        )}
        <div className="stack">
          {units.map((unit) => (
            <div key={unit.unit} className="card card-pad">
              <div className="row-between">
                <div className="row" style={{ gap: 10 }}>
                  <span className="t-body t-mono" style={{ fontWeight: 640 }}>
                    {unit.unit}
                  </span>
                  {unit.openSerious > 0 ? (
                    <span className="chip chip-bad">{unit.openSerious} serious open</span>
                  ) : unit.lastDefects.length > 0 ? (
                    <span className="chip chip-warn">Defects noted</span>
                  ) : (
                    <span className="chip chip-good">Clear</span>
                  )}
                </div>
                <Link href={`/report/${unit.latest.id}`} className="t-caption">
                  Report
                </Link>
              </div>
              <p className="t-caption t-num" style={{ marginTop: 6 }}>
                {unit.latest.driver} {'\u00b7'} {formatDate(unit.latest.createdAt)}{' '}
                {formatTime(unit.latest.createdAt)} {'\u00b7'} {countDefects(unit.latest)} defect
                {countDefects(unit.latest) === 1 ? '' : 's'}
              </p>
              {unit.lastDefects.length > 0 && (
                <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {unit.lastDefects.map((defect, idx) => (
                    <p key={idx} className="t-caption">
                      <span
                        className={`chip ${defect.severity === 'serious' ? 'chip-bad' : 'chip-warn'}`}
                        style={{ marginRight: 8 }}
                      >
                        {defect.severity === 'serious' ? 'Serious' : 'Minor'}
                      </span>
                      {itemLabel(defect.itemId)}
                      {defect.note ? ` \u2014 ${defect.note}` : ''}
                    </p>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
