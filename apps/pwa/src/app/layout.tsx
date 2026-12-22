import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';
import { SITE_URL, SUMMARY } from '../site';
import './site.css';

const sans = localFont({ src: '../fonts/inter-latin.woff2', variable: '--font-sans', weight: '100 900' });
const mono = localFont({ src: '../fonts/jetbrains-mono-latin.woff2', variable: '--font-mono', weight: '100 800', preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'Mimic Manager: a WordPress file manager that keeps your site safe',
  description: SUMMARY,
  alternates: { canonical: '/' },
  manifest: '/manifest.json',
  icons: { icon: '/icon-192.png', apple: '/icon-192.png' },
  openGraph: { type: 'website', url: '/', siteName: 'Mimic Manager', title: 'Edit WordPress files without breaking your site', description: SUMMARY },
  twitter: { card: 'summary_large_image' }
};

export const viewport: Viewport = { themeColor: '#f6f7fa' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
