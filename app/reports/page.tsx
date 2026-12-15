'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { getInspections } from '@/lib/db';
import { countDefects, formatDate, formatTime } from '@/lib/format';
import type { Inspection } from '@/lib/types';

export default function Reports() {
  const [inspections, setInspections] = useState<Inspection[] | null>(null);

  useEffect(() => {
    getInspections().then(setInspections);
  }, []);

  const submitted = inspections?.filter((i) => i.status === 'submitted') ?? [];
  const drafts = inspections?.filter((i) => i.status === 'draft') ?? [];

  return (
    <main>
      <header className="page-head">
        <h1 className="t-title">Reports</h1>
      </header>

      {!inspections && <p className="t-sub">{'Loading\u2026'}</p>}

      {inspections && submitted.length === 0 && drafts.length === 0 && (
        <div className="card card-pad" style={{ marginTop: 16 }}>
          <p className="t-body" style={{ fontWeight: 620 }}>
            No reports yet
          </p>
          <p className="t-sub" style={{ marginTop: 4 }}>
            Completed inspections appear here, audit-ready.
          </p>
        </div>
      )}

      {drafts.length > 0 && (
        <section className="section-gap">
          <h2 className="t-section" style={{ marginBottom: 12 }}>
            Drafts
          </h2>
          <div className="card">
            {drafts.map((insp) => (
              <Link key={insp.id} href={`/review/${insp.id}`} className="list-row">
                <div style={{ flex: 1, minWidth: 0 }}>
                  <span className="t-body" style={{ fontWeight: 620 }}>
                    {insp.vehicleIds.join(' + ')}
                  </span>
                  <p className="t-caption t-num" style={{ marginTop: 2 }}>
                    {formatDate(insp.createdAt)} {'\u00b7'} in progress
                  </p>
                </div>
                <span className="chip chip-neutral">Resume</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {submitted.length > 0 && (
        <section className="section-gap">
          <h2 className="t-section" style={{ marginBottom: 12 }}>
            Certified reports
          </h2>
          <div className="card">
            {submitted.map((insp) => {
              const defects = countDefects(insp);
              return (
                <Link key={insp.id} href={`/report/${insp.id}`} className="list-row">
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <span className="t-body" style={{ fontWeight: 620 }}>
                      {insp.vehicleIds.join(' + ')}
                    </span>
                    <p className="t-caption t-num" style={{ marginTop: 2 }}>
                      {formatDate(insp.createdAt)} {'\u00b7'} {formatTime(insp.createdAt)} {'\u00b7'}{' '}
                      {insp.driver}
                    </p>
                  </div>
                  {defects > 0 ? (
                    <span className={`chip ${defects > 0 ? 'chip-warn' : 'chip-good'}`}>
                      {defects} defect{defects === 1 ? '' : 's'}
                    </span>
                  ) : (
                    <span className="chip chip-good">Clean</span>
                  )}
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </main>
  );
}
