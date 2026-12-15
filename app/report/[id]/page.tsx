'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { CHECKLIST, itemLabel } from '@/lib/checklist';
import { getInspection } from '@/lib/db';
import { formatDateTime, reportId } from '@/lib/format';
import { buildReportPdf } from '@/lib/pdf';
import type { Inspection } from '@/lib/types';

export default function ReportPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const [inspection, setInspection] = useState<Inspection | null>(null);
  const [busy, setBusy] = useState<'share' | 'download' | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);

  useEffect(() => {
    getInspection(params.id).then((insp) => {
      if (insp) setInspection(insp);
      else router.replace('/reports');
    });
  }, [params.id, router]);

  if (!inspection) {
    return (
      <main>
        <p className="t-sub">{'Loading\u2026'}</p>
      </main>
    );
  }

  async function withPdf(action: 'share' | 'download') {
    if (!inspection) return;
    setBusy(action);
    setPdfError(null);
    try {
      const id = reportId(inspection);
      const blob = await buildReportPdf(inspection, id);
      const file = new File([blob], `${id}.pdf`, { type: 'application/pdf' });

      if (action === 'share' && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `DVIR ${id}`,
          text: `Driver vehicle inspection report for ${inspection.vehicleIds.join(' + ')} - ${inspection.driver}`,
        });
      } else {
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = file.name;
        anchor.click();
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        setPdfError('Could not prepare the PDF. Try again.');
      }
    } finally {
      setBusy(null);
    }
  }

  const statusOf = (itemId: string) => inspection.items.find((i) => i.itemId === itemId);

  return (
    <main>
      <div className="row-between no-print" style={{ paddingTop: 24 }}>
        <Link href="/reports" className="t-sub row" style={{ gap: 6 }}>
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden>
            <path d="M13 8H3M7 4 3 8l4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Reports
        </Link>
        <div className="row" style={{ gap: 8 }}>
          <button
            className="chip chip-neutral"
            disabled={busy !== null}
            onClick={() => void withPdf('download')}
          >
            {busy === 'download' ? 'Saving\u2026' : 'Download'}
          </button>
          <button
            className="chip chip-good"
            disabled={busy !== null}
            onClick={() => void withPdf('share')}
          >
            {busy === 'share' ? 'Preparing\u2026' : 'Share'}
          </button>
          <button className="chip chip-neutral" onClick={() => window.print()}>
            Print
          </button>
        </div>
      </div>
      {pdfError && (
        <p className="t-caption no-print" style={{ color: 'var(--bad)', marginTop: 8 }}>
          {pdfError}
        </p>
      )}
      <p className="t-caption no-print" style={{ marginTop: 8 }}>
        Downloads save to your device{'\u2019'}s Downloads folder as DVIR-{'<'}id{'>'}.pdf; Share opens
        WhatsApp, email, or any installed app.
      </p>

      <section className="report-head" style={{ marginTop: 20 }}>
        <div>
          <div className="wordmark" style={{ fontSize: 15 }}>
            <svg width="20" height="20" viewBox="0 0 512 512" aria-hidden>
              <rect width="512" height="512" rx="112" fill="#3b7bf0" />
              <path d="M120 388 236 124" stroke="#15171c" strokeWidth="44" strokeLinecap="round" />
              <path d="M236 124h112" stroke="#f6f5f1" strokeWidth="44" strokeLinecap="round" />
              <circle cx="348" cy="124" r="30" fill="#ffffff" />
            </svg>
            EN ROUTE
          </div>
          <p className="t-caption" style={{ marginTop: 6 }}>
            Driver Vehicle Inspection Report {'\u00b7'} 49 CFR {'\u00a7'}396.11
          </p>
        </div>
        <div style={{ textAlign: 'right' }}>
          <span className="t-mono">{reportId(inspection)}</span>
          <p className="t-caption t-num">{formatDateTime(inspection.createdAt)}</p>
        </div>
      </section>

      <section className="card card-pad" style={{ marginTop: 20 }}>
        <div className="row" style={{ flexWrap: 'wrap', gap: '10px 28px' }}>
          <div>
            <p className="t-caption">Driver</p>
            <p className="t-body" style={{ fontWeight: 620 }}>{inspection.driver}</p>
          </div>
          <div>
            <p className="t-caption">Units</p>
            <p className="t-body t-mono" style={{ fontWeight: 620 }}>{inspection.vehicleIds.join(' + ')}</p>
          </div>
          {inspection.odometer != null && (
            <div>
              <p className="t-caption">Odometer</p>
              <p className="t-body t-num" style={{ fontWeight: 620 }}>{inspection.odometer.toLocaleString()} mi</p>
            </div>
          )}
          <div>
            <p className="t-caption">Status</p>
            <p className="t-body" style={{ fontWeight: 620 }}>
              {inspection.signedAt ? 'Certified' : 'Unsigned draft'}
            </p>
          </div>
        </div>
      </section>

      <section style={{ marginTop: 24 }}>
        {CHECKLIST.map((section) => (
          <div key={section.id} style={{ marginBottom: 18 }}>
            <h2 className="t-section" style={{ marginBottom: 6 }}>{section.title}</h2>
            <table className="report-table">
              <tbody>
                {section.items.map((item) => {
                  const state = statusOf(item.id);
                  const label =
                    state?.status === 'ok' ? 'OK' : state?.status === 'na' ? 'N/A' : state?.status === 'defect' ? 'Defect' : 'Not checked';
                  return (
                    <tr key={item.id}>
                      <td style={{ width: '62%' }}>{item.label}</td>
                      <td style={{ width: '14%', fontWeight: 620 }}>{label}</td>
                      <td className="t-caption" style={{ width: '24%' }}>
                        {state?.status === 'defect' ? state.note : ''}
                        {state?.photoData && (
                          <img
                            src={state.photoData}
                            alt={`Defect on ${item.label}`}
                            style={{
                              marginTop: 6,
                              width: '100%',
                              maxHeight: 120,
                              objectFit: 'cover',
                              borderRadius: 6,
                              border: '1px solid var(--line-strong)',
                            }}
                          />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ))}
      </section>

      {inspection.items.some((i) => i.status === 'defect' && i.repaired) && (
        <section style={{ marginTop: 8 }}>
          <h2 className="t-section" style={{ marginBottom: 10 }}>Repairs and certification</h2>
          <div className="card">
            {inspection.items
              .filter((i) => i.status === 'defect' && i.repaired)
              .map((item) => (
                <div key={item.itemId} className="list-row">
                  <div style={{ flex: 1 }}>
                    <p className="t-body" style={{ fontWeight: 620 }}>{itemLabel(item.itemId)}</p>
                    <p className="t-caption" style={{ marginTop: 2 }}>
                      Repaired and certified by {item.repairCertifiedBy ?? '—'} {'\u00b7'} 49 CFR {'\u00a7'}396.11(c)(2)
                    </p>
                  </div>
                  <span className="chip chip-good">Repaired</span>
                </div>
              ))}
          </div>
        </section>
      )}

      <section className="cert-box" style={{ marginTop: 24 }}>
        <p>
          <strong>Driver certification.</strong> I certify that the components listed above were
          checked and reported as required by 49 CFR {'\u00a7'}396.11(a){'\u2013'}(b), and that
          repairs to serious deficiencies were made and certified before operation
          (49 CFR {'\u00a7'}396.13(a)).
        </p>
        <div className="row" style={{ marginTop: 18, gap: 24 }}>
          <div>
            <p className="t-caption">Signature</p>
            <p style={{ borderBottom: '1px solid var(--ink)', padding: '2px 8px 2px 0', fontWeight: 620, minWidth: 160 }}>
              {inspection.signedAt ? inspection.driver : 'Unsigned'}
            </p>
          </div>
          <div>
            <p className="t-caption">Date &amp; time</p>
            <p className="t-num" style={{ borderBottom: '1px solid var(--ink)', padding: '2px 8px 2px 0', fontWeight: 620 }}>
              {inspection.signedAt ? formatDateTime(inspection.signedAt) : '—'}
            </p>
          </div>
        </div>
      </section>

      <p className="t-caption" style={{ marginTop: 16, textAlign: 'center' }}>
        Generated on device {'\u00b7'} {reportId(inspection)} {'\u00b7'} En Route
      </p>
    </main>
  );
}
