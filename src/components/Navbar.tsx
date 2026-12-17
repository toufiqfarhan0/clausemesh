'use client';

import { memo } from 'react';
import Link from 'next/link';
import { DownloadSimple } from '@phosphor-icons/react';

interface NavbarProps {
  activeRoute: 'home' | 'how-it-works' | 'workbench' | 'pipeline' | 'pitch';
  overPhoto?: boolean;
  solid?: boolean;
  showWorkbenchControls?: boolean;
  subqOnline?: boolean;
  hasAuditResult?: boolean;
  onExportReport?: () => void;
}

const LINKS = [
  { key: 'home' as const, label: 'Overview', href: '/' },
  { key: 'how-it-works' as const, label: 'How it works', href: '/how-it-works' },
  { key: 'pipeline' as const, label: 'Pipeline', href: '/pipeline' },
  { key: 'pitch' as const, label: 'Pitch', href: '/pitch' },
];

export const Navbar = memo(function Navbar({
  activeRoute,
  overPhoto = false,
  solid = true,
  showWorkbenchControls = false,
  subqOnline = false,
  hasAuditResult = false,
  onExportReport,
}: NavbarProps) {
  const isDayMode = overPhoto && !solid;

  return (
    <header
      className={`sticky top-0 z-40 transition-colors duration-200 ${
        isDayMode
          ? 'bg-transparent text-[var(--color-day-ink)]'
          : 'border-b border-[var(--color-rule)] bg-[#0e1116]/75 text-[var(--color-ink)] backdrop-blur-md'
      }`}
    >
      <div className="mx-auto flex min-h-[72px] max-w-[1280px] flex-wrap items-center justify-between gap-3 px-5 py-2 md:grid md:min-h-[76px] md:grid-cols-[1fr_auto_1fr] md:gap-4 md:px-16 md:py-0">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center gap-2.5 text-[18px] font-semibold tracking-[-0.01em] no-underline"
          style={{ color: isDayMode ? 'var(--color-day-ink)' : 'var(--color-ink)' }}
        >
          <span className="dusk-dot" aria-hidden="true" />
          <span>ClauseMesh</span>
        </Link>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center justify-center gap-9 md:flex"
        >
          {LINKS.map((item) => {
            const active = activeRoute === item.key;
            return (
              <Link
                key={item.key}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className="inline-flex min-h-[44px] items-center text-[15px] font-medium no-underline transition-opacity"
                style={{
                  color: isDayMode ? 'var(--color-day-ink)' : 'var(--color-ink)',
                  opacity: active ? 1 : 0.78,
                  textDecoration: active ? 'underline' : 'none',
                  textUnderlineOffset: '6px',
                  textDecorationColor: isDayMode ? 'var(--color-accent-deep)' : 'var(--color-accent)',
                }}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center justify-end gap-3">
          {showWorkbenchControls && onExportReport ? (
            <>
              <span
                role="status"
                className="hidden items-center gap-2 rounded-full border border-[var(--color-rule)] bg-[var(--color-paper-2)] px-3 py-1.5 text-[13px] font-medium text-[var(--color-ink-2)] sm:inline-flex"
              >
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: subqOnline ? 'var(--color-accent)' : 'var(--color-accent-2)' }}
                />
                <span>{subqOnline ? 'Live SubQ API' : 'API key required'}</span>
              </span>
              <button
                type="button"
                onClick={onExportReport}
                disabled={!hasAuditResult}
                className="dusk-btn px-4 text-[14px]"
              >
                <DownloadSimple size={15} className="mr-1.5" aria-hidden="true" />
                <span>Export brief</span>
              </button>
            </>
          ) : (
            <Link href="/workbench" className="dusk-btn whitespace-nowrap px-5 text-[14px]">
              Open workbench
            </Link>
          )}
        </div>

        <nav aria-label="Mobile navigation" className="flex w-full flex-wrap items-center gap-4 md:hidden">
          {LINKS.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              className="inline-flex min-h-[40px] items-center text-[14px] font-medium no-underline"
              style={{
                color: isDayMode ? 'var(--color-day-ink)' : 'var(--color-ink-2)',
                opacity: activeRoute === item.key ? 1 : 0.78,
                textDecoration: activeRoute === item.key ? 'underline' : 'none',
                textUnderlineOffset: '4px',
              }}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
});
