'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { ALL_ITEMS, CHECKLIST } from '@/lib/checklist';
import { getVehicles, putInspection, seedIfEmpty } from '@/lib/db';
import { compressPhoto } from '@/lib/photo';
import { getSession } from '@/lib/auth';
import type { Inspection, InspectionItem, ItemStatus, Severity, Vehicle } from '@/lib/types';

function newId(): string {
  return crypto.randomUUID();
}

export default function Inspect() {
  const router = useRouter();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [driver, setDriver] = useState('');
  const [tractor, setTractor] = useState('');
  const [trailer, setTrailer] = useState('');
  const [odometer, setOdometer] = useState('');
  const [items, setItems] = useState<Record<string, InspectionItem>>({});
  const [phase, setPhase] = useState<'details' | 'checklist'>('details');
  const [openSection, setOpenSection] = useState<string | null>(CHECKLIST[0]?.id ?? null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      await seedIfEmpty();
      setVehicles(await getVehicles());
    })();
    const session = getSession();
    if (session) setDriver(session.name);
  }, []);

  const answered = ALL_ITEMS.filter((i) => items[i.id]?.status).length;
  const progress = Math.round((answered / ALL_ITEMS.length) * 100);
  const tractors = vehicles.filter((v) => v.kind === 'tractor');
  const trailers = vehicles.filter((v) => v.kind === 'trailer');

  const detailsValid = useMemo(
    () => driver.trim().length > 1 && tractor !== '',
    [driver, tractor],
  );

  function setStatus(itemId: string, status: ItemStatus) {
    setItems((prev) => {
      const current = prev[itemId] ?? { itemId, status };
      if (current.status === status) {
        const { [itemId]: removed, ...rest } = prev;
        void removed;
        return rest;
      }
      return { ...prev, [itemId]: { ...current, status } };
    });
  }

  function setDefectField(itemId: string, patch: Partial<InspectionItem>) {
    setItems((prev) => ({
      ...prev,
      [itemId]: { ...prev[itemId], itemId, status: 'defect' as const, ...patch },
    }));
  }

  async function addPhoto(itemId: string, file: File | undefined) {
    if (!file) return;
    try {
      const dataUrl = await compressPhoto(file);
      setDefectField(itemId, { photoData: dataUrl });
      setPhotoError(null);
    } catch {
      setPhotoError('Could not read that photo. Try again.');
    }
  }

  function startChecklist() {
    setPhase('checklist');
    window.scrollTo({ top: 0 });
  }

  async function saveDraft() {
    const inspection: Inspection = {
      id: newId(),
      createdAt: new Date().toISOString(),
      driver: driver.trim(),
      vehicleIds: trailer ? [tractor, trailer] : [tractor],
      odometer: odometer ? Number(odometer) : undefined,
      items: Object.values(items),
      status: 'draft',
    };
    await putInspection(inspection);
    router.push(`/review/${inspection.id}`);
  }

  if (phase === 'details') {
    return (
      <main>
        <header className="page-head">
          <h1 className="t-title">New inspection</h1>
        </header>

        <div className="stack" style={{ marginTop: 16 }}>
          <div className="field">
            <label htmlFor="driver">Driver</label>
            <input
              id="driver"
              className="input"
              value={driver}
              onChange={(e) => setDriver(e.target.value)}
              readOnly
              aria-readonly="true"
              style={{ background: 'var(--surface-2)' }}
            />
          </div>

          <div className="field">
            <label htmlFor="tractor">Tractor</label>
            <select
              id="tractor"
              className="input"
              value={tractor}
              onChange={(e) => setTractor(e.target.value)}
            >
              <option value="">Select unit</option>
              {tractors.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.unit} {'\u2014'} {v.make}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="trailer">Trailer (optional)</label>
            <select
              id="trailer"
              className="input"
              value={trailer}
              onChange={(e) => setTrailer(e.target.value)}
            >
              <option value="">None</option>
              {trailers.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.unit} {'\u2014'} {v.make}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="odometer">Odometer</label>
            <input
              id="odometer"
              className="input t-num"
              inputMode="numeric"
              placeholder="e.g. 214380"
              value={odometer}
              onChange={(e) => setOdometer(e.target.value.replace(/\D/g, ''))}
            />
          </div>
        </div>

        <div style={{ marginTop: 28 }}>
          <button className="btn btn-primary btn-block" disabled={!detailsValid} onClick={startChecklist}>
            Begin vehicle check
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
              <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      </main>
    );
  }

  return (
    <main>
      <header className="page-head">
        <div>
          <h1 className="t-title">Vehicle check</h1>
          <p className="t-caption t-num" style={{ marginTop: 4 }}>
            {answered} of {ALL_ITEMS.length} checked
          </p>
        </div>
        <span className="t-mono t-num">{progress}%</span>
      </header>

      <div className="progress" style={{ marginBottom: 20 }}>
        <div style={{ width: `${progress}%` }} />
      </div>

      <div className="stack">
        {CHECKLIST.map((section) => {
          const sectionItems = section.items.map((i) => items[i.id]?.status).filter(Boolean);
          const done = sectionItems.length === section.items.length;
          const hasDefect = section.items.some((i) => items[i.id]?.status === 'defect');
          const open = openSection === section.id;
          return (
            <section key={section.id} className="card" style={{ overflow: 'hidden' }}>
              <button
                className="row-between"
                style={{ width: '100%', padding: '15px 18px', textAlign: 'left' }}
                onClick={() => setOpenSection(open ? null : section.id)}
                aria-expanded={open}
              >
                <span className="row" style={{ gap: 10 }}>
                  <span className="t-body" style={{ fontWeight: 640 }}>
                    {section.title}
                  </span>
                  {hasDefect && <span className="chip chip-bad">Defect</span>}
                </span>
                <span className="row" style={{ gap: 10 }}>
                  {done && !hasDefect && <span className="chip chip-good">Done</span>}
                  <span className="t-caption t-num">
                    {sectionItems.length}/{section.items.length}
                  </span>
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 12 12"
                    fill="none"
                    aria-hidden
                    style={{ transform: open ? 'rotate(90deg)' : 'none', transition: 'transform .15s ease' }}
                  >
                    <path d="M4.5 2.5 8 6l-3.5 3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                  </svg>
                </span>
              </button>

              {open && (
                <div style={{ padding: '4px 18px 16px', display: 'flex', flexDirection: 'column' }}>
                  {section.items.map((item) => {
                    const state = items[item.id];
                    return (
                      <div key={item.id} style={{ padding: '12px 0', borderBottom: '1px solid var(--line)' }}>
                        <div className="row-between">
                          <span className="t-body" style={{ flex: 1, minWidth: 0 }}>
                            {item.label}
                          </span>
                          <span className="tri" role="group" aria-label={item.label}>
                            <button
                              className={state?.status === 'ok' ? 'on-ok' : ''}
                              onClick={() => setStatus(item.id, 'ok')}
                            >
                              OK
                            </button>
                            <button
                              className={state?.status === 'defect' ? 'on-defect' : ''}
                              onClick={() => setStatus(item.id, 'defect')}
                            >
                              Defect
                            </button>
                            <button
                              className={state?.status === 'na' ? 'on-na' : ''}
                              onClick={() => setStatus(item.id, 'na')}
                            >
                              N/A
                            </button>
                          </span>
                        </div>

                        {state?.status === 'defect' && (
                          <div className="defect-panel">
                            <input
                              className="input"
                              placeholder="Describe the deficiency"
                              value={state.note ?? ''}
                              onChange={(e) => setDefectField(item.id, { note: e.target.value })}
                            />
                            <div className="sev" role="group" aria-label="Severity">
                              <button
                                className={state.severity === 'minor' ? 'on-minor' : ''}
                                onClick={() => setDefectField(item.id, { severity: 'minor' as Severity })}
                              >
                                Minor
                              </button>
                              <button
                                className={state.severity === 'serious' ? 'on-serious' : ''}
                                onClick={() => setDefectField(item.id, { severity: 'serious' as Severity })}
                              >
                                Serious
                              </button>
                            </div>
                            {state.severity === 'serious' && state.repaired && (
                              <input
                                className="input"
                                placeholder="Repairs certified by (name)"
                                value={state.repairCertifiedBy ?? ''}
                                onChange={(e) => setDefectField(item.id, { repairCertifiedBy: e.target.value })}
                              />
                            )}
                            <div className="row" style={{ gap: 10 }}>
                              <label className="chip chip-neutral" style={{ cursor: 'pointer' }}>
                                <input
                                  type="file"
                                  accept="image/*"
                                  capture="environment"
                                  hidden
                                  onChange={(e) => {
                                    void addPhoto(item.id, e.target.files?.[0]);
                                    e.target.value = '';
                                  }}
                                />
                                {state.photoData ? 'Retake photo' : 'Add photo'}
                              </label>
                              {state.photoData && (
                                <img
                                  src={state.photoData}
                                  alt={`Defect on ${item.label}`}
                                  style={{
                                    width: 44,
                                    height: 44,
                                    objectFit: 'cover',
                                    borderRadius: 8,
                                    border: '1px solid var(--line-strong)',
                                  }}
                                />
                              )}
                            </div>
                            {photoError && <p className="t-caption" style={{ color: 'var(--bad)' }}>{photoError}</p>}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>

      <div className="sticky-bar">
        <div className="progress" style={{ flex: 1 }}>
          <div style={{ width: `${progress}%` }} />
        </div>
        <button className="btn btn-primary" disabled={answered < ALL_ITEMS.length} onClick={saveDraft}>
          Review report
        </button>
      </div>
    </main>
  );
}
