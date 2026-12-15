'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { SEED_DRIVERS, setSession, verifyDriver } from '@/lib/auth';
import { APP_VERSION } from '@/lib/version';

export default function Login() {
  const router = useRouter();
  const [driverId, setDriverId] = useState<string | null>(null);
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);

  const selected = SEED_DRIVERS.find((d) => d.id === driverId) ?? null;

  function submit() {
    if (!selected) return;
    const driver = verifyDriver(selected.id, pin);
    if (!driver) {
      setError('Wrong PIN. Try again.');
      setPin('');
      return;
    }
    setSession({ driverId: driver.id, name: driver.name, signedInAt: new Date().toISOString() });
    router.replace('/');
  }

  return (
    <main>
      <header className="page-head" style={{ paddingTop: 48 }}>
        <div className="wordmark">
          <svg width="22" height="22" viewBox="0 0 512 512" aria-hidden>
            <rect width="512" height="512" rx="112" fill="#3b7bf0" />
            <path d="M120 388 236 124" stroke="#15171c" strokeWidth="44" strokeLinecap="round" />
            <path d="M236 124h112" stroke="#f6f5f1" strokeWidth="44" strokeLinecap="round" />
            <circle cx="348" cy="124" r="30" fill="#ffffff" />
          </svg>
          En Route
        </div>
      </header>

      <h1 className="t-display" style={{ marginTop: 12 }}>
        Who{'\u2019s'} driving?
      </h1>
      <p className="t-sub" style={{ marginTop: 8 }}>
        Pick your name and enter your 4-digit PIN. No email needed.
      </p>

      <div className="stack" style={{ marginTop: 24 }}>
        {SEED_DRIVERS.map((driver) => (
          <button
            key={driver.id}
            className="list-row card"
            style={{
              borderRadius: 14,
              border: driverId === driver.id ? '1.5px solid var(--ink)' : undefined,
              fontWeight: driverId === driver.id ? 640 : 480,
              textAlign: 'left',
            }}
            onClick={() => {
              setDriverId(driver.id);
              setPin('');
              setError(null);
            }}
            aria-pressed={driverId === driver.id}
          >
            <span
              className={`chip ${driverId === driver.id ? 'chip-good' : 'chip-neutral'}`}
              aria-hidden
            >
              {driverId === driver.id ? '\u2713' : ''}
            </span>
            <span className="t-body" style={{ flex: 1 }}>
              {driver.name}
            </span>
            {driver.homeUnit && <span className="t-caption t-mono">{driver.homeUnit}</span>}
          </button>
        ))}
      </div>

      {selected && (
        <div style={{ marginTop: 24 }}>
          <p className="t-section" style={{ marginBottom: 10 }}>
            PIN for {selected.name}
          </p>
          <input
            className="input t-num"
            inputMode="numeric"
            autoComplete="off"
            maxLength={4}
            placeholder="\u2022\u2022\u2022\u2022"
            value={pin}
            onChange={(e) => {
              setPin(e.target.value.replace(/\D/g, '').slice(0, 4));
              setError(null);
            }}
            onKeyDown={(e) => e.key === 'Enter' && submit()}
            style={{ textAlign: 'center', letterSpacing: '0.5em', fontSize: 22, padding: '14px 0' }}
            autoFocus
          />
          {error && (
            <p className="t-caption" style={{ color: 'var(--bad)', marginTop: 8 }}>
              {error}
            </p>
          )}
          <button className="btn btn-primary btn-block" style={{ marginTop: 16 }} disabled={pin.length < 4} onClick={submit}>
            Sign in
          </button>
        </div>
      )}
    </main>
  );
}
