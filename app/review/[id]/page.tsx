'use client';

import { useRouter, useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { getInspection, getInspections, latestSubmittedBefore, putInspection } from '@/lib/db';
import { evaluate, hasBlockers } from '@/lib/rules';
import { itemLabel } from '@/lib/checklist';
import { getSession } from '@/lib/auth';
import type { Inspection, InspectionItem, Violation } from '@/lib/types';

export default function Review() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const [inspection, setInspection] = useState<Inspection | null>(null);
  const [prior, setPrior] = useState<Inspection | undefined>(undefined);
  const [violations, setViolations] = useState<Violation[]>([]);
  const [signature, setSignature] = useState('');
  const [repairTarget, setRepairTarget] = useState<string | null>(null);
  const [certifier, setCertifier] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const session = getSession();
    if (session) setSignature(session.name);
    (async () => {
      const insp = await getInspection(params.id);
      if (!insp) return;
      const all = await getInspections();
      const priorInsp = await latestSubmittedBefore(all, insp);
      setInspection(insp);
      setPrior(priorInsp);
      setViolations(evaluate(insp, priorInsp));
    })();
  }, [params.id]);

  if (!inspection) {
    return (
      <main>
        <header className="page-head">
          <h1 className="t-title">Review</h1>
        </header>
        <p className="t-sub">{'Loading\u2026'}</p>
      </main>
    );
  }

  const blocked = hasBlockers(violations);
  const defectItems = inspection.items.filter((i) => i.status === 'defect');

  async function certify() {
    if (!inspection || !signature.trim()) return;
    setSaving(true);
    const signed: Inspection = {
      ...inspection,
      driver: signature.trim(),
      signedAt: new Date().toISOString(),
      status: 'submitted',
      items: inspection.items,
    };
    await putInspection(signed);
    router.push(`/report/${signed.id}`);
  }

  function markRepaired(itemId: string, certifiedBy: string) {
    if (!inspection) return;
    const updated: Inspection = {
      ...inspection,
      items: inspection.items.map((item): InspectionItem =>
        item.itemId === itemId
          ? { ...item, repaired: true, repairCertifiedBy: certifiedBy }
          : item,
      ),
    };
    setInspection(updated);
    setRepairTarget(null);
    setCertifier('');
    setViolations(evaluate(updated, prior));
  }

  return (
    <main>
      <header className="page-head">
        <div>
          <h1 className="t-title">Review &amp; certify</h1>
          <p className="t-caption" style={{ marginTop: 4 }}>
            Checked against FMCSA 49 CFR Parts 396
          </p>
        </div>
      </header>

      {blocked ? (
        <section className="section-gap">
          <h2 className="t-section" style={{ marginBottom: 12 }}>
            {violations.length === 0 ? 'Compliance check' : `${violations.length} item${violations.length > 1 ? 's' : ''} to resolve`}
          </h2>
          <div className="stack">
            {violations.map((v, idx) => (
              <div key={`${v.rule}-${idx}`} className={`violation is-${v.severity}`}>
                <span className="violation-dot" aria-hidden />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p className="t-body" style={{ fontWeight: 600 }}>
                    {v.message}
                  </p>
                  <span className={`chip chip-cite ${v.severity === 'block' ? 'chip-bad' : 'chip-warn'}`}>
                    {v.citation}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : (
        <section className="section-gap">
          <div className="all-clear">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden>
              <circle cx="12" cy="12" r="10" fill="#1a7f4b" />
              <path d="m7.5 12.5 3 3 6-6.5" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <div>
              <p className="t-body" style={{ fontWeight: 640 }}>
                {defectItems.length > 0 ? 'Ready — defects noted and handled' : 'Ready — no defects'}
              </p>
              <p className="t-caption">All checks passed. Sign to certify the report.</p>
            </div>
          </div>
        </section>
      )}

      {blocked && violations.every((v) => v.severity === 'fix') && (
        <p className="t-sub" style={{ marginTop: 12 }}>
          Complete the missing checks in the inspection form, then return here.
        </p>
      )}

      {defectItems.length > 0 && (
        <section className="section-gap">
          <h2 className="t-section" style={{ marginBottom: 12 }}>
            Defects on record
          </h2>
          <div className="card">
            {defectItems.map((item) => (
              <div key={item.itemId} className="list-row" style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="row" style={{ gap: 8 }}>
                    <span className={`chip ${item.severity === 'serious' ? 'chip-bad' : 'chip-warn'}`}>
                      {item.severity === 'serious' ? 'Serious' : 'Minor'}
                    </span>
                    <span className="t-body" style={{ fontWeight: 600 }}>
                      {itemLabel(item.itemId)}
                    </span>
                  </div>
                  {item.note && <p className="t-sub" style={{ marginTop: 4 }}>{item.note}</p>}
                  {item.photoData && (
                    <img
                      src={item.photoData}
                      alt={`Defect on ${itemLabel(item.itemId)}`}
                      style={{
                        marginTop: 8,
                        width: '100%',
                        maxHeight: 180,
                        objectFit: 'cover',
                        borderRadius: 10,
                        border: '1px solid var(--line-strong)',
                      }}
                    />
                  )}
                  {item.repaired && item.repairCertifiedBy && (
                    <p className="t-caption" style={{ marginTop: 4 }}>
                      Repair certified by {item.repairCertifiedBy} {'\u00b7'} 49 CFR {'\u00a7'}396.11(c)(2)
                    </p>
                  )}
                </div>
                {item.severity === 'serious' && !item.repaired && (
                  repairTarget === item.itemId ? (
                    <div style={{ marginTop: 10, flexBasis: '100%' }} className="defect-panel">
                      <input
                        className="input"
                        placeholder="Repairs certified by (name)"
                        value={certifier}
                        onChange={(e) => setCertifier(e.target.value)}
                      />
                      <div className="row" style={{ gap: 8 }}>
                        <button
                          className="chip chip-good"
                          disabled={certifier.trim().length < 3}
                          onClick={() => markRepaired(item.itemId, certifier.trim())}
                        >
                          Certify repair
                        </button>
                        <button className="chip chip-neutral" onClick={() => setRepairTarget(null)}>
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button className="chip chip-neutral" onClick={() => setRepairTarget(item.itemId)}>
                      Repair now
                    </button>
                  )
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="section-gap">
        <h2 className="t-section" style={{ marginBottom: 12 }}>
          Driver certification
        </h2>
        <div className="cert-box">
          I certify that the vehicle and components listed have been inspected as required by 49 CFR
          {'\u00a7'}396.11, that reported deficiencies are accurate, and that repairs to serious
          defects have been made and certified before operation.
        </div>

        <div className="field" style={{ marginTop: 16 }}>
          <label htmlFor="sig">Sign by typing your full name</label>
          <input
            id="sig"
            className="input"
            placeholder="Signature"
            value={signature}
            onChange={(e) => setSignature(e.target.value)}
            autoComplete="name"
          />
        </div>

        <div className="row" style={{ marginTop: 16, gap: 12 }}>
          <span className="t-caption" style={{ flex: 1 }}>
            Signed{' '}
            <span className="sig-line t-body">{inspection.signedAt ? inspection.driver : '\u00a0'}</span>
          </span>
        </div>

        <div style={{ marginTop: 20 }}>
          <button
            className="btn btn-primary btn-block"
            disabled={blocked || signature.trim().length < 3 || saving}
            onClick={certify}
          >
            {saving ? 'Submitting' : 'Sign & submit'}
          </button>
        </div>
      </section>
    </main>
  );
}
