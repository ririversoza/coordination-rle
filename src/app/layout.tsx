import type { Metadata } from 'next';
import { IBM_Plex_Mono, IBM_Plex_Sans } from 'next/font/google';
import type { ReactNode } from 'react';
import { SiteNav } from '@/components/site-nav';
import './globals.css';

export const metadata: Metadata = {
  title: 'Coordination RLE — Multi-Party Executive Coordination Benchmark',
  description:
    'Third-party researcher specification, verified frontier model benchmarks, animated desktop episode replays, and BYOK evaluation harness for the Multi-Party Coordination RLE.',
};

// The client data room's type: IBM Plex Sans for text, Plex Mono for tags, crumbs and numbers.
const plexSans = IBM_Plex_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-plex-sans',
  display: 'swap',
});
const plexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-plex-mono',
  display: 'swap',
});

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${plexSans.variable} ${plexMono.variable}`}>
      <body>
        <SiteNav />
        <main className="page-shell">{children}</main>
        <footer className="site-footer">
          <div className="site-footer-inner">
            <span>
              <strong>Coordination RLE</strong> · Magic-Grounded Multi-Party Executive Coordination
              Benchmark (Zero-PII <code>*.test</code> worlds · Deterministic Grader)
            </span>
            <span>BYOK API keys are kept strictly in browser memory and never logged or stored.</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
