export type Driver = {
  id: string;
  name: string;
  pin: string;
  homeUnit?: string;
};

export const SEED_DRIVERS: Driver[] = [
  { id: 'drv-1', name: 'Dana Reyes', pin: '4821', homeUnit: 'T-1042' },
  { id: 'drv-2', name: 'Marcus Webb', pin: '7350', homeUnit: 'T-1188' },
  { id: 'drv-3', name: 'Luis Ortega', pin: '9164', homeUnit: 'T-1250' },
  { id: 'drv-4', name: 'Tina Kowalski', pin: '2058', homeUnit: 'R-2087' },
];

export type Session = {
  driverId: string;
  name: string;
  signedInAt: string;
};

const SESSION_KEY = 'en-route.session';

export function getSession(): Session | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as Session;
    return session.driverId && session.name ? session : null;
  } catch {
    return null;
  }
}

export function setSession(session: Session): void {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearSession(): void {
  localStorage.removeItem(SESSION_KEY);
}

export function verifyDriver(driverId: string, pin: string): Driver | null {
  const driver = SEED_DRIVERS.find((d) => d.id === driverId);
  if (!driver || driver.pin !== pin.trim()) return null;
  return driver;
}
