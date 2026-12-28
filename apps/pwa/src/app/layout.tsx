import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';
import { SITE_URL, SUMMARY } from '../site';
import './site.css';

const display = localFont({ src: '../fonts/anybody-latin.woff2', variable: '--font-display', weight: '100 900', declarations: [{ prop: 'font-stretch', value: '50% 150%' }], adjustFontFallback: false, fallback: ['Anybody Stand-in'] });
const text = localFont({ src: '../fonts/archivo-latin.woff2', variable: '--font-text', weight: '100 900', adjustFontFallback: false, fallback: ['Archivo Stand-in'] });
const mono = localFont({ src: '../fonts/jetbrains-mono-latin.woff2', variable: '--font-mono', weight: '100 800', preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'WordPress File Manager Plugin with Undo | Mimic Manager',
  description: SUMMARY,
  manifest: '/manifest.json',
  icons: { icon: '/icon-192.png', apple: '/icon-192.png' },
  robots: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 },
  openGraph: { type: 'website', url: SITE_URL, siteName: 'Mimic Manager', title: 'The WordPress file manager with an undo button', description: SUMMARY },
  twitter: { card: 'summary_large_image' }
};

export const viewport: Viewport = { themeColor: '#ffb21a' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${text.variable} ${mono.variable}`} suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
