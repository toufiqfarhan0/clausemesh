import Link from 'next/link';

export function Footer() {
  return (
    <footer className="border-t border-[var(--color-rule)] bg-[var(--color-paper)] text-[var(--color-ink)]">
      <div className="mx-auto max-w-[1280px] px-5 py-12 md:px-16">
        <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-[1fr_auto_1fr]">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center gap-2.5 text-[18px] font-semibold tracking-[-0.01em] text-[var(--color-ink)] no-underline"
          >
            <span className="dusk-dot" aria-hidden="true" />
            <span>ClauseMesh</span>
          </Link>

          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-6 text-[14px]">
            <Link href="/workbench" className="text-[var(--color-ink-2)] no-underline hover:text-[var(--color-accent)]">
              Workbench
            </Link>
            <Link href="/how-it-works" className="text-[var(--color-ink-2)] no-underline hover:text-[var(--color-accent)]">
              How it works
            </Link>
            <Link href="/pipeline" className="text-[var(--color-ink-2)] no-underline hover:text-[var(--color-accent)]">
              Pipeline
            </Link>
            <Link href="/pitch" className="text-[var(--color-ink-2)] no-underline hover:text-[var(--color-accent)]">
              Pitch deck
            </Link>
          </nav>

          <p className="m-0 text-[13px] text-[var(--color-muted)] md:text-right">
            Built for The Contextmaxxing Competition
          </p>
        </div>

        <p className="mt-6 border-t border-[var(--color-rule)] pt-5 text-[13px] text-[var(--color-muted)]">
          Zero-chunking document intelligence running live on SubQ Savant 1.4 (/v1/responses + /v1/files) and SubQ Snap 1.3 (/v1/systemone).
        </p>
      </div>
    </footer>
  );
}
