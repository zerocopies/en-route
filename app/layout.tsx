import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import TabBar from '@/components/TabBar';
import SwRegister from '@/components/SwRegister';
import SessionGate from '@/components/SessionGate';
import './globals.css';

const inter = Inter({ subsets: ['latin'], display: 'swap', variable: '--font-inter' });

export const metadata: Metadata = {
  title: 'En Route — DVIR Compliance',
  description:
    'Offline-first driver vehicle inspection reports with FMCSA compliance checks and audit-ready reporting.',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, statusBarStyle: 'default', title: 'En Route' },
  icons: { icon: '/icon.svg', apple: '/icon.svg' },
};

export const viewport: Viewport = {
  themeColor: '#f6f5f1',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body>
        <SessionGate>
          <div className="app-shell">{children}</div>
        </SessionGate>
        <TabBar />
        <SwRegister />
      </body>
    </html>
  );
}
