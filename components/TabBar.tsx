'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const TABS = [
  {
    href: '/',
    label: 'Home',
    icon: (
      <svg width="21" height="21" viewBox="0 0 21 21" fill="none" aria-hidden>
        <path
          d="M3.5 8.7 10.5 3l7 5.7v8.3a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5V8.7Z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path d="M8.2 18.5v-5.2h4.6v5.2" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    href: '/inspect',
    label: 'Inspect',
    icon: (
      <svg width="21" height="21" viewBox="0 0 21 21" fill="none" aria-hidden>
        <circle cx="9.5" cy="9.5" r="6" stroke="currentColor" strokeWidth="1.6" />
        <path d="m14 14 4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    href: '/reports',
    label: 'Reports',
    icon: (
      <svg width="21" height="21" viewBox="0 0 21 21" fill="none" aria-hidden>
        <path
          d="M6 2.5h6.5L17 7v10a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 5 17V4a1.5 1.5 0 0 1 1.5-1.5Z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path d="M8.5 10.5h4M8.5 13.5h4M8.5 7.5h1.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    ),
  },
];

export default function TabBar() {
  const pathname = usePathname();
  if (pathname.startsWith('/report/')) return null;

  return (
    <nav className="tabbar" aria-label="Main">
      {TABS.map((tab) => {
        const active = tab.href === '/' ? pathname === '/' : pathname.startsWith(tab.href);
        return (
          <Link key={tab.href} href={tab.href} className={active ? 'active' : ''}>
            {tab.icon}
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
