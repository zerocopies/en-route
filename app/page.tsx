'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { itemLabel } from '@/lib/checklist';
import { getInspections, seedIfEmpty } from '@/lib/db';
import { startAutoSync } from '@/lib/sync';
import { clearSession, getSession, type Session } from '@/lib/auth';
import { countDefects, formatDate, formatTime } from '@/lib/format';
import { APP_VERSION } from '@/lib/version';
import type { Inspection } from '@/lib/types';

type FleetState = {
  tone: 'good' | 'warn' | 'bad';
  headline: string;
  detail: string;
};

function fleetState(inspections: Inspection[]): FleetState {
  const today = new Date().toISOString().slice(0, 10);
  const submitted = inspections.filter((i) => i.status === 'submitted');
  const drafts = inspections.filter((i) => i.status === 'draft');

  const latestByVehicle = new Map<string, Inspection>();
  for (const insp of submitted) {
    for (const v of insp.vehicleIds) {
      const current = latestByVehicle.get(v);
      if (!current || insp.createdAt > current.createdAt) latestByVehicle.set(v, insp);
    }
  }

  const openSerious: { unit: string; item: string; insp: Inspection }[] = [];
  for (const [vehicleId, insp] of latestByVehicle) {
    for (const item of insp.items) {
      if (item.status === 'defect' && item.severity === 'serious' && !item.repaired) {
        openSerious.push({ unit: vehicleId, item: itemLabel(item.itemId), insp });
      }
    }
  }

  if (openSerious.length > 0) {
    return {
      tone: 'bad',
      headline: `${openSerious.length} serious defect${openSerious.length > 1 ? 's' : ''} open`,
      detail: 'Vehicles with open serious defects may not be dispatched until repairs are certified.',
    };
  }
  if (drafts.length > 0) {
    return {
      tone: 'warn',
      headline: 'Inspection in progress',
      detail: 'A draft report is waiting to be completed and certified.',
    };
  }
  if (submitted.some((i) => i.createdAt.slice(0, 10) === today)) {
    return {
      tone: 'good',
      headline: 'Clear to operate',
      detail: 'Every vehicle is inspected and certified for today\u2019s runs.',
    };
  }
  return {
    tone: 'warn',
    headline: 'No DVIR yet today',
    detail: 'A driver vehicle inspection report is required before today\u2019s dispatch.',
  };
}

export default function Dashboard() {
  const router = useRouter();
  const [inspections, setInspections] = useState<Inspection[] | null>(null);
  const [session, setSessionState] = useState<Session | null>(null);

  useEffect(() => {
    (async () => {
      await seedIfEmpty();
      setInspections(await getInspections());
    })();
    setSessionState(getSession());
    return startAutoSync();
  }, []);

  function signOut() {
    clearSession();
    router.replace('/login');
  }

  const state = inspections ? fleetState(inspections) : null;
  const recent = inspections?.slice(0, 5) ?? [];
  const today = new Date().toISOString().slice(0, 10);
  const todayCount = inspections?.filter((i) => i.createdAt.slice(0, 10) === today).length ?? 0;
  const openDefects =
    inspections
      ?.filter((i) => i.status === 'submitted')
      .flatMap((i) =>
        i.items.filter((x) => x.status === 'defect' && !x.repaired).map((x) => ({ insp: i, item: x })),
      )
      .slice(0, 3) ?? [];

  return (
    <main>
      <header className="page-head">
        <div className="wordmark">
          <svg width="22" height="22" viewBox="0 0 512 512" aria-hidden>
            <rect width="512" height="512" rx="112" fill="#3b7bf0" />
            <path d="M120 388 236 124" stroke="#15171c" strokeWidth="44" strokeLinecap="round" />
            <path d="M236 124h112" stroke="#f6f5f1" strokeWidth="44" strokeLinecap="round" />
            <circle cx="348" cy="124" r="30" fill="#ffffff" />
          </svg>
          En Route
        </div>
        {session ? (
          <button className="chip chip-neutral" onClick={signOut}>
            {session.name} {'\u00b7'} Sign out
          </button>
        ) : (
          <span className="t-caption t-num">v{APP_VERSION} · {formatDate(new Date().toISOString())}</span>
        )}
      </header>

      {state && (
        <section className={`hero is-${state.tone}`} aria-live="polite">
          <span className="t-section">Fleet status</span>
          <h1 className="t-display" style={{ marginTop: 8 }}>
            {state.headline}
          </h1>
          <p className="t-caption">{state.detail}</p>
        </section>
      )}

      <section className="section-gap row" style={{ gap: 12 }}>
        <div className="card card-pad" style={{ flex: 1 }}>
          <span className="t-caption">Reports today</span>
          <div className="t-title t-num" style={{ marginTop: 4 }}>
            {inspections ? todayCount : '\u2014'}
          </div>
        </div>
        <div className="card card-pad" style={{ flex: 1 }}>
          <span className="t-caption">Defects logged</span>
          <div className="t-title t-num" style={{ marginTop: 4 }}>
            {inspections ? openDefects.length : '\u2014'}
          </div>
        </div>
      </section>

      <div className="section-gap">
        <Link href="/inspect" className="btn btn-accent btn-block" style={{ padding: '16px 22px' }}>
          Start inspection
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
            <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </Link>
      </div>

      {openDefects.length > 0 && (
        <section className="section-gap">
          <h2 className="t-section" style={{ marginBottom: 12 }}>
            Open defects
          </h2>
          <div className="card">
            {openDefects.map(({ insp, item }) => (
              <Link key={insp.id + item.itemId} href={`/report/${insp.id}`} className="list-row">
                <span
                  className={`chip ${item.severity === 'serious' ? 'chip-bad' : 'chip-warn'}`}
                >
                  {item.severity === 'serious' ? 'Serious' : 'Minor'}
                </span>
                <span className="t-body" style={{ flex: 1, minWidth: 0 }}>
                  {itemLabel(item.itemId)}
                </span>
                <span className="t-caption t-mono">{insp.vehicleIds[0]}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="section-gap">
        <div className="row-between" style={{ marginBottom: 12 }}>
          <h2 className="t-section">Recent reports</h2>
          <Link href="/reports" className="t-caption">
            All reports
          </Link>
        </div>
        {!inspections && <p className="t-sub">{'Loading\u2026'}</p>}
        {inspections && recent.length === 0 && (
          <div className="card card-pad">
            <p className="t-body" style={{ fontWeight: 620 }}>
              Nothing on file yet
            </p>
            <p className="t-sub" style={{ marginTop: 4 }}>
              Start your first inspection — it works fully offline.
            </p>
          </div>
        )}
        {recent.length > 0 && (
          <div className="card">
            {recent.map((insp) => (
              <Link key={insp.id} href={`/report/${insp.id}`} className="list-row">
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="row" style={{ gap: 8 }}>
                    <span className="t-body" style={{ fontWeight: 620 }}>
                      {insp.vehicleIds.join(' + ')}
                    </span>
                    {insp.status === 'draft' ? (
                      <span className="chip chip-neutral">Draft</span>
                    ) : insp.signedAt ? (
                      <span className="chip chip-good">Certified</span>
                    ) : (
                      <span className="chip chip-warn">Awaiting signature</span>
                    )}
                  </div>
                  <p className="t-caption t-num" style={{ marginTop: 2 }}>
                    {formatDate(insp.createdAt)} {'\u00b7'} {formatTime(insp.createdAt)} {'\u00b7'}{' '}
                    {countDefects(insp)} defect{countDefects(insp) === 1 ? '' : 's'}
                  </p>
                </div>
                {insp.status === 'draft' && (
                  <Link href={`/review/${insp.id}`} className="chip chip-good" onClick={(e) => e.stopPropagation()}>
                    Resume
                  </Link>
                )}
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
