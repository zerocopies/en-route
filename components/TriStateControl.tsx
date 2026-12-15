'use client';

import { useState } from 'react';
import { compressPhoto } from '@/lib/photo';
import type { InspectionItem, ItemStatus } from '@/lib/types';

type Props = {
  label: string;
  item: InspectionItem | undefined;
  onStatus: (status: ItemStatus) => void;
  onPatch: (patch: Partial<InspectionItem>) => void;
};

export default function TriStateControl({ label, item, onStatus, onPatch }: Props) {
  const [photoError, setPhotoError] = useState<string | null>(null);

  async function addPhoto(file: File | undefined) {
    if (!file) return;
    try {
      const dataUrl = await compressPhoto(file);
      onPatch({ photoData: dataUrl });
      setPhotoError(null);
    } catch {
      setPhotoError('Could not read that photo. Try again.');
    }
  }

  return (
    <div>
      <div className="row-between">
        <span className="t-body" style={{ flex: 1, minWidth: 0 }}>
          {label}
        </span>
        <span className="tri" role="group" aria-label={label}>
          <button
            type="button"
            className={item?.status === 'ok' ? 'on-ok' : ''}
            onClick={() => onStatus('ok')}
          >
            OK
          </button>
          <button
            type="button"
            className={item?.status === 'defect' ? 'on-defect' : ''}
            onClick={() => onStatus('defect')}
          >
            Defect
          </button>
          <button
            type="button"
            className={item?.status === 'na' ? 'on-na' : ''}
            onClick={() => onStatus('na')}
          >
            N/A
          </button>
        </span>
      </div>

      {item?.status === 'defect' && (
        <div className="defect-panel">
          <input
            type="text"
            className="input"
            placeholder="Describe the deficiency"
            value={item.note ?? ''}
            onChange={(e) => onPatch({ note: e.target.value })}
          />
          <div className="sev" role="group" aria-label="Severity">
            <button
              type="button"
              className={item.severity === 'minor' ? 'on-minor' : ''}
              onClick={() => onPatch({ severity: 'minor' })}
            >
              Minor
            </button>
            <button
              type="button"
              className={item.severity === 'serious' ? 'on-serious' : ''}
              onClick={() => onPatch({ severity: 'serious' })}
            >
              Serious
            </button>
          </div>
          {item.severity === 'serious' && item.repaired && (
            <input
              type="text"
              className="input"
              placeholder="Repairs certified by (name)"
              value={item.repairCertifiedBy ?? ''}
              onChange={(e) => onPatch({ repairCertifiedBy: e.target.value })}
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
                  void addPhoto(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              {item.photoData ? 'Retake photo' : 'Add photo'}
            </label>
            {item.photoData && (
              <img
                src={item.photoData}
                alt={`Defect on ${label}`}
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
          {photoError && (
            <p className="t-caption" style={{ color: 'var(--bad)' }}>
              {photoError}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
