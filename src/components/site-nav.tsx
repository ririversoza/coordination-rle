'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const NAV_ITEMS = [
  { href: '/', label: 'Technical Guide' },
  { href: '/results', label: 'Results & Replays' },
  { href: '/tasks', label: 'Task Bank' },
  { href: '/benchmark', label: 'Run Your Model' },
  { href: '/training', label: 'RL Training' },
] as const;

export function SiteNav() {
  const pathname = usePathname();
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link href="/" className="brand">
          <span className="brand-name">
            Coordination <b>RLE</b>
          </span>
        </Link>
        <nav className="site-nav" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === '/' ? pathname === '/' : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={active ? 'nav-link nav-link-active' : 'nav-link'}
              >
                {item.label}
              </Link>
            );
          })}
          <a
            href="https://github.com/ririversoza/coordination-rle"
            target="_blank"
            rel="noreferrer"
            className="nav-link"
          >
            GitHub ↗
          </a>
        </nav>
      </div>
    </header>
  );
}
