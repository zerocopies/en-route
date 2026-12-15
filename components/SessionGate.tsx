'use client';

import { useRouter, usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { getSession } from '@/lib/auth';

export default function SessionGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [state, setState] = useState<'checking' | 'open' | 'redirect'>('checking');

  useEffect(() => {
    if (pathname.startsWith('/login')) {
      setState('open');
      return;
    }
    if (getSession()) {
      setState('open');
    } else {
      setState('redirect');
      router.replace('/login');
    }
  }, [pathname, router]);

  if (state === 'checking' || state === 'redirect') {
    return <div style={{ minHeight: '60dvh' }} aria-busy="true" />;
  }
  return <>{children}</>;
}
