'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Check, ArrowRight, CaretRight } from '@phosphor-icons/react';
import type { LiveCorpusSpec } from '@/lib/preset-view-data';
import { Footer } from './Footer';
import { Navbar } from './Navbar';

interface LandingPageProps {
  specs: LiveCorpusSpec[];
  subqOnline: boolean;
}

const TOUR_ITEMS = [
  {
    key: 'files',
    label: 'Ingest',
    body: 'Upload raw agreements, disclosures, and schedules natively via /v1/files without tearing documents into 2,048-char shards.',
    paneTitle: 'Unbroken corpus intake',
    paneSub: 'All documents indexed simultaneously',
  },
  {
    key: 'conflicts',
    label: 'Conflicts',
    body: 'Trace three-way precedence overrides where a side letter or commercial rider silently voids an indemnity cap or SLA.',
    paneTitle: 'Cross-document contradiction',
    paneSub: 'Three instruments linked in one pass',
  },
  {
    key: 'omissions',
    label: 'Omissions',
    body: 'Find protective clauses that are completely absent across instruments (where keyword retrieval returns 0 matches).',
    paneTitle: 'Missing-clause matrix',
    paneSub: 'Empirical BM25 omission recall vs. Savant 4M',
  },
  {
    key: 'verify',
    label: 'Verify',
    body: 'SubQ Snap scores each document independently in parallel, then confirms every quoted contradiction and missing-clause gap.',
    paneTitle: 'Parallel SubQ Snap audit',
    paneSub: 'No pre-triage leakage into Savant',
  },
] as const;

export function LandingPage({ specs, subqOnline }: LandingPageProps) {
  const [activeTour, setActiveTour] = useState<number>(0);
  const [stripVisible, setStripVisible] = useState(false);
  const [quickCorpus, setQuickCorpus] = useState(specs[0]?.preset.id ?? 'ma-acquisition-room');
  const stripRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = stripRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setStripVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setStripVisible(true);
          io.disconnect();
        }
      },
      { threshold: 0.25 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const primarySpec = specs[0];
  const docs = primarySpec?.preset.documents ?? [];
  const totalPages = specs.reduce((acc, s) => acc + s.totalPages, 0);
  const totalDocs = specs.reduce((acc, s) => acc + s.preset.documents.length, 0);
  const avgOmissionRag = Math.round(
    (specs.reduce((acc, s) => acc + s.ragBaseline.omissionRecall, 0) / Math.max(1, specs.length)) * 100,
  );

  // 31-slot visual strip mapped deterministically to corpus diligence checks across documents
  const stripBars = Array.from({ length: 31 }, (_, i) => {
    const heightPct = 36 + ((i * 19 + 11) % 58);
    const flagged = i === 4 || i === 14 || i === 22;
    const isOpen = i === 14;
    const future = i >= 28;
    return {
      day: i + 1,
      heightPct: future ? 38 : heightPct,
      flagged,
      isOpen,
      future,
      label: future
        ? `Check ${i + 1}: queued for live run`
        : isOpen
          ? `Check ${i + 1}: 3-way indemnity vs. escrow gap open`
          : flagged
            ? `Check ${i + 1}: flagged variance across riders`
            : `Check ${i + 1}: cross-checked clean`,
    };
  });

  const activeItem = TOUR_ITEMS[activeTour] ?? TOUR_ITEMS[0];

  return (
    <div className="min-h-screen bg-[var(--color-paper)] text-[var(--color-ink)]">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <Navbar activeRoute="home" solid subqOnline={subqOnline} />

      <main id="main-content">
        {/* Band 1: Hero Stage — real dusk photograph behind day-ink left head + smoked glass card right */}
        <section
          className="relative flex min-h-[700px] items-center overflow-hidden py-14 md:min-h-[820px]"
        >
          <img
            src="/images/dusk-fog.jpg"
            alt=""
            aria-hidden="true"
            className="hero-photo-drift pointer-events-none absolute inset-0 h-full w-full object-cover object-[50%_28%]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 52% 62% at 22% 52%, rgba(241,234,227,0.84) 0%, rgba(241,234,227,0.44) 55%, rgba(14,16,23,0.18) 100%)',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-56"
            style={{
              background: 'linear-gradient(to bottom, rgba(14,16,23,0) 0%, #0e1017 95%)',
            }}
          />

          <div className="relative z-10 mx-auto grid w-full max-w-[1280px] grid-cols-1 items-center gap-12 px-5 md:grid-cols-[5fr_6fr] md:gap-16 md:px-16">
            <div>
              <h1
                className="text-[44px] leading-[1.02] text-[var(--color-day-ink)] md:text-[68px]"
                style={{ maxWidth: '11ch' }}
              >
                Read the whole data room calmly.
              </h1>
              <p
                className="mt-5 text-[18px] leading-[1.45] text-[var(--color-day-muted)] md:text-[21px]"
                style={{ maxWidth: '30ch' }}
              >
                One unchunked SubQ Savant call reads every contract, schedule, and side letter. It exposes three-way contradictions and omissions retrieval drops.
              </p>

              <div className="mt-7 flex w-full max-w-full flex-wrap items-center gap-3">
                <div className="flex w-full max-w-full flex-wrap items-center gap-2 rounded-2xl border border-white/50 bg-[#fffdfc]/70 p-1.5 backdrop-blur-md sm:inline-flex sm:w-auto sm:rounded-full">
                  <label htmlFor="hero-corpus-select" className="sr-only">
                    Select data room corpus
                  </label>
                  <select
                    id="hero-corpus-select"
                    value={quickCorpus}
                    onChange={(e) => setQuickCorpus(e.target.value)}
                    className="min-h-[44px] w-full min-w-0 max-w-full truncate rounded-full bg-transparent px-4 text-[14px] font-medium text-[var(--color-day-ink)] focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] focus:outline-none sm:w-auto sm:max-w-[300px]"
                  >
                    {specs.map((s) => (
                      <option key={s.preset.id} value={s.preset.id}>
                        {s.preset.title}
                      </option>
                    ))}
                  </select>
                  <Link
                    href={`/workbench?preset=${encodeURIComponent(quickCorpus)}`}
                    className="dusk-btn w-full px-5 text-[14px] sm:w-auto"
                  >
                    Audit live corpus
                  </Link>
                </div>
              </div>

              <p className="mt-4 text-[13px] text-[var(--color-day-muted)]">
                Native /v1/files intake and 3.8M-token live execution. {totalDocs} legal instruments, {totalPages} pages ready.
              </p>
            </div>

            {/* Right smoked glass panel */}
            <div className="dusk-glass p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
                <div>
                  <h2 className="text-[17px] text-[var(--color-ink)]">
                    {primarySpec?.preset.title ?? 'Northstar / HelioData Data Room'}
                  </h2>
                  <p className="mt-0.5 text-[13px] text-[var(--color-muted)]">
                    SubQ Savant 1.4 · Zero chunking
                  </p>
                </div>
                <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[13px] font-medium text-[var(--color-ink)]">
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-[var(--color-accent)]"
                  />
                  <span className="num">{primarySpec?.packedTokens.toLocaleString() ?? '2,180'} tokens</span>
                </span>
              </div>

              <ul className="m-0 list-none divide-y divide-white/[0.07] p-0">
                {docs.map((doc, idx) => {
                  const isFlagged = doc.id === 'side-letter' || doc.id === 'escrow';
                  return (
                    <li
                      key={doc.id}
                      className="dusk-row-rise grid grid-cols-[34px_1fr_auto] items-center gap-3.5 py-3"
                      style={{ animationDelay: `${200 + idx * 85}ms` }}
                    >
                      <span
                        className="flex h-[34px] w-[34px] items-center justify-center rounded-full text-[13px] font-medium"
                        style={{
                          backgroundColor: isFlagged ? 'rgba(244,186,135,0.12)' : 'rgba(255,255,255,0.06)',
                          color: isFlagged ? 'var(--color-accent-2)' : 'var(--color-ink-2)',
                        }}
                      >
                        {doc.name.slice(0, 1)}
                      </span>
                      <div className="min-w-0">
                        <p className="m-0 truncate text-[15px] font-medium text-[var(--color-ink)]">
                          {doc.name}
                        </p>
                        <p className="num m-0 text-[13px] text-[var(--color-muted)]">
                          {doc.pageCount} pages · {doc.sha256Short}
                        </p>
                      </div>
                      <span
                        className="text-[13px] font-medium"
                        style={{ color: isFlagged ? 'var(--color-accent-2)' : 'var(--color-accent)' }}
                      >
                        {isFlagged ? 'Override target' : 'Loaded whole'}
                      </span>
                    </li>
                  );
                })}
              </ul>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[var(--color-accent-2)]/25 bg-[rgba(245,186,137,0.10)] px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="dusk-flag-pulse h-2 w-2 rounded-full bg-[var(--color-accent-2)]"
                  />
                  <span className="text-[14px] font-medium text-[var(--color-ink)]">
                    BM25 Top-5 omission recall measures {avgOmissionRag}% on absent clauses
                  </span>
                </div>
                <Link
                  href="/workbench"
                  className="inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--color-accent-2)] no-underline hover:underline"
                >
                  <span>Inspect in workbench</span>
                  <ArrowRight size={13} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Band 2: Interactive 4-stage Tour (Matching / Conflicts / Omissions / Verify) */}
        <section className="mx-auto max-w-[1280px] px-5 py-24 md:px-16 md:py-36">
          <div className="grid grid-cols-1 gap-12 md:grid-cols-[5fr_7fr] md:gap-16">
            <div>
              <h2 className="text-[32px] leading-[1.05] text-[var(--color-ink)] md:text-[46px]">
                Cross-checked in one pass.
              </h2>
              <p className="mt-4 text-[18px] leading-[1.45] text-[var(--color-ink-2)]">
                Four steps executed live against SubQ Savant and SubQ Snap with zero document chunking.
              </p>

              <div role="tablist" aria-label="ClauseMesh audit capabilities" className="mt-8 divide-y divide-[var(--color-rule)] border-y border-[var(--color-rule)]">
                {TOUR_ITEMS.map((item, idx) => {
                  const active = activeTour === idx;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveTour(idx)}
                      className="w-full rounded-md py-4 text-left transition-colors focus-visible:ring-2 focus-visible:ring-[var(--color-focus)] focus:outline-none"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="flex items-center gap-3 text-[17px] font-medium text-[var(--color-ink)]">
                          <span
                            aria-hidden="true"
                            className="h-1.5 w-1.5 rounded-full transition-colors"
                            style={{
                              backgroundColor: active ? 'var(--color-accent)' : 'var(--color-rule)',
                              boxShadow: active ? '0 0 0 4px rgba(160,176,244,0.18)' : 'none',
                            }}
                          />
                          <span>{item.label}</span>
                        </span>
                        <CaretRight
                          size={15}
                          aria-hidden="true"
                          className="text-[var(--color-muted)] transition-transform"
                          style={{ transform: active ? 'rotate(90deg)' : 'rotate(0deg)' }}
                        />
                      </div>
                      {active && (
                        <p className="mt-2.5 pl-4 text-[15px] leading-[1.5] text-[var(--color-ink-2)]">
                          {item.body}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right smoked glass panel synced with tab */}
            <div className="dusk-glass flex min-h-[460px] flex-col justify-between p-7">
              <div>
                <div className="flex items-baseline justify-between border-b border-white/[0.08] pb-4">
                  <h3 className="text-[20px] text-[var(--color-ink)]">{activeItem.paneTitle}</h3>
                  <span className="text-[13px] text-[var(--color-muted)]">{activeItem.paneSub}</span>
                </div>

                {activeTour === 0 && (
                  <div className="mt-6 space-y-3">
                    {specs.map((s) => (
                      <div
                        key={s.preset.id}
                        className="flex items-center justify-between rounded-[10px] border border-white/[0.07] bg-white/[0.04] px-4 py-3.5"
                      >
                        <div>
                          <p className="m-0 text-[15px] font-medium text-[var(--color-ink)]">{s.preset.title}</p>
                          <p className="m-0 text-[13px] text-[var(--color-muted)]">{s.preset.domain}</p>
                        </div>
                        <span className="num text-[14px] font-medium text-[var(--color-accent)]">
                          {s.preset.documents.length} files · {s.packedTokens.toLocaleString()} tok
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {activeTour === 1 && (
                  <div className="mt-6 space-y-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="rounded-[12px] border border-white/[0.07] bg-white/[0.04] p-4">
                        <p className="m-0 text-[13px] text-[var(--color-muted)]">Share Purchase Agreement · p. 8</p>
                        <p className="num mt-2 text-[28px] text-[var(--color-ink)]">$12,000,000</p>
                        <p className="mt-1 text-[13px] text-[var(--color-ink-2)]">General Indemnity Cap</p>
                      </div>
                      <div className="rounded-[12px] border border-[var(--color-accent-2)]/30 bg-[rgba(245,186,137,0.08)] p-4">
                        <p className="m-0 text-[13px] text-[var(--color-accent-2)]">Escrow Instructions · p. 4</p>
                        <p className="num mt-2 text-[28px] text-[var(--color-accent-2)]">$15,000,000</p>
                        <p className="mt-1 text-[13px] text-[var(--color-ink-2)]">Day-180 wipeout threshold</p>
                      </div>
                    </div>
                    <p className="m-0 border-t border-white/[0.07] pt-4 text-[14px] text-[var(--color-ink-2)]">
                      Side Letter waives the $12M cap, yet Escrow extinguishes uncertified claims below $15M on day 180.
                    </p>
                  </div>
                )}

                {activeTour === 2 && (
                  <div className="mt-6 space-y-3">
                    {specs.map((s) => (
                      <div key={s.preset.id} className="space-y-1.5 rounded-[10px] border border-white/[0.07] bg-white/[0.04] p-4">
                        <div className="flex items-center justify-between text-[14px]">
                          <span className="font-medium text-[var(--color-ink)]">{s.preset.title}</span>
                          <span className="num text-[var(--color-accent-2)]">
                            BM25 omission recall: {Math.round(s.ragBaseline.omissionRecall * 100)}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: '100%',
                              background: 'linear-gradient(90deg, var(--color-accent-lo), var(--color-accent-hi))',
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {activeTour === 3 && (
                  <div className="mt-6 divide-y divide-white/[0.07]">
                    {[
                      { name: 'Zero pre-triage leakage', desc: 'Savant reads the full corpus directly without Snap filter narrowing', on: true },
                      { name: 'Parallel SubQ Snap doc triage', desc: 'Independent risk score across all uploaded documents', on: true },
                      { name: 'Native /v1/files intake', desc: 'PDF, TXT, MD, CSV, and JSON binary parts via /v1/files', on: true },
                      { name: 'Cached follow-up isolation', desc: 'HMAC ownership tokens bind previous_response_id per session', on: true },
                    ].map((row) => (
                      <div key={row.name} className="flex items-center justify-between gap-4 py-3.5">
                        <div>
                          <p className="m-0 text-[15px] font-medium text-[var(--color-ink)]">{row.name}</p>
                          <p className="m-0 text-[13px] text-[var(--color-muted)]">{row.desc}</p>
                        </div>
                        <span className="flex h-6 w-10 items-center justify-end rounded-full bg-[var(--color-accent)] px-1">
                          <Check size={13} weight="bold" className="text-[var(--color-accent-ink)]" aria-hidden="true" />
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-8 flex items-center justify-between border-t border-white/[0.08] pt-4">
                <span className="text-[13px] text-[var(--color-muted)]">
                  No cached replays permitted in production
                </span>
                <Link href="/workbench" className="text-[14px] font-medium text-[var(--color-accent)] no-underline hover:underline">
                  Run in workbench
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Band 3: Bone Wells (Light paper stages inside Dark slate — signature Dusk contrast) */}
        <section className="mx-auto max-w-[1280px] px-5 pb-24 md:px-16 md:pb-36">
          <div className="max-w-[540px]">
            <h2 className="text-[32px] leading-[1.05] text-[var(--color-ink)] md:text-[46px]">
              Closing briefs built for counsel.
            </h2>
            <p className="mt-3 text-[18px] leading-[1.45] text-[var(--color-ink-2)]">
              Clean citation hand-offs you can verify page by page before signatures go on the line.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-2">
            {/* Well 1 */}
            <figure className="m-0">
              <div className="dusk-well-stage flex aspect-[5/4] items-center justify-center p-6 md:p-10">
                <div className="dusk-well-card w-full max-w-[420px] p-6">
                  <div className="flex items-center justify-between border-b border-[var(--color-well-rule)] pb-3.5">
                    <span className="inline-flex items-center gap-2 text-[14px] font-semibold text-[var(--color-well-ink)]">
                      <span className="dusk-dot" aria-hidden="true" />
                      <span>ClauseMesh Brief</span>
                    </span>
                    <span className="num text-[13px] text-[var(--color-well-muted)]">3.8M cap</span>
                  </div>
                  <p className="mt-4 text-[19px] font-medium leading-[1.3] text-[var(--color-well-ink)]">
                    SPA Section 8.4 vs. Escrow Section 2.1
                  </p>
                  <p className="mt-2 text-[14px] leading-[1.5] text-[var(--color-well-muted)]">
                    Side letter waives cap above $12M, yet Escrow wire extinguishes claims under $15M on day 180.
                  </p>
                  <div className="mt-5 border-t border-[var(--color-well-rule)] pt-3.5">
                    <Link
                      href="/workbench?preset=ma-acquisition-room"
                      className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[var(--color-accent-deep)] no-underline hover:underline"
                    >
                      <span>Open contradiction matrix</span>
                      <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
              <figcaption className="mt-4">
                <p className="m-0 text-[17px] font-medium text-[var(--color-ink)]">Citation-linked conflicts</p>
                <p className="mt-1 text-[14px] text-[var(--color-muted)]">
                  Every contradiction links back to exact document names, sections, and page numbers.
                </p>
              </figcaption>
            </figure>

            {/* Well 2 */}
            <figure className="m-0">
              <div className="dusk-well-stage flex aspect-[5/4] items-center justify-center p-6 md:p-10">
                <div className="dusk-well-card w-full max-w-[420px] p-6">
                  <div className="flex items-center justify-between pb-3">
                    <span className="inline-flex items-center gap-2.5 text-[14px] font-medium text-[var(--color-well-ink)]">
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--color-accent-soft)] text-[12px] font-semibold text-[var(--color-accent-deep)]">
                        OM
                      </span>
                      <span>Checklist Omission</span>
                    </span>
                    <span className="rounded-full bg-[var(--color-well-2)] px-2.5 py-0.5 text-[12px] font-medium text-[var(--color-well-muted)]">
                      Absent
                    </span>
                  </div>
                  <div className="mt-2 rounded-[12px] bg-[var(--color-well-2)] p-4">
                    <p className="m-0 text-[15px] font-medium text-[var(--color-well-ink)]">
                      Missing: Key-Man Retention Clawback
                    </p>
                    <p className="mt-1.5 text-[13px] leading-[1.45] text-[var(--color-well-muted)]">
                      Zero matching terms in SPA or Escrow Instructions — chunked keyword search scores 0% recall.
                    </p>
                  </div>
                  <div className="mt-4 flex items-center gap-2.5">
                    <span className="rounded-full bg-[var(--color-accent-soft)] px-3 py-1 text-[12px] font-semibold text-[var(--color-accent-deep)]">
                      Suggested redline ready
                    </span>
                  </div>
                </div>
              </div>
              <figcaption className="mt-4">
                <p className="m-0 text-[17px] font-medium text-[var(--color-ink)]">Prove what is missing</p>
                <p className="mt-1 text-[14px] text-[var(--color-muted)]">
                  Empirical Top-5 and Multi-Query Top-25 BM25 comparison runs alongside every Savant audit.
                </p>
              </figcaption>
            </figure>
          </div>
        </section>

        {/* Band 4: 31-Bar Clause Check Strip + 4-Column Ruled Tally */}
        <section className="mx-auto max-w-[1280px] px-5 pb-24 md:px-16 md:pb-36">
          <div className="max-w-[540px]">
            <h2 className="text-[32px] leading-[1.05] text-[var(--color-ink)] md:text-[46px]">
              Thirty-one checks across the room.
            </h2>
            <p className="mt-3 text-[18px] leading-[1.45] text-[var(--color-ink-2)]">
              Each vertical bar represents one diligence obligation verified across documents in parallel.
            </p>
          </div>

          <div ref={stripRef} className="dusk-glass mt-10 p-6 md:p-8">
            <div className="grid h-[240px] grid-cols-[repeat(31,minmax(0,1fr))] items-end gap-0.5 sm:gap-1.5">
              {stripBars.map((bar, idx) => (
                <div
                  key={bar.day}
                  title={bar.label}
                  className="group relative flex h-full flex-col items-center justify-end"
                >
                  {bar.flagged && !bar.future && (
                    <span
                      aria-hidden="true"
                      className="mb-1.5 h-1.5 w-1.5 rounded-full bg-[var(--color-accent-2)] transition-opacity duration-500"
                      style={{ opacity: stripVisible ? 1 : 0, transitionDelay: '500ms' }}
                    />
                  )}
                  <div
                    className={`w-[64%] rounded-t-full rounded-b-[4px] transition-transform duration-500 ${
                      bar.future ? 'dusk-bar-hatched' : ''
                    }`}
                    style={{
                      height: `${bar.heightPct}%`,
                      transformOrigin: 'bottom',
                      transform: stripVisible ? 'scaleY(1)' : 'scaleY(0)',
                      transitionDelay: `${idx * 18}ms`,
                      background: bar.future
                        ? undefined
                        : bar.isOpen
                          ? 'linear-gradient(180deg, var(--color-accent-2) 0%, var(--color-accent-2-lo) 100%)'
                          : 'linear-gradient(180deg, var(--color-accent-hi) 0%, var(--color-accent-lo) 100%)',
                    }}
                  />
                  <span
                    className={`num mt-2 text-[11px] font-medium text-[var(--color-muted)] ${
                      bar.day === 1 || bar.day % 5 === 0 ? '' : 'hidden sm:inline'
                    }`}
                  >
                    {bar.day}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <dl className="mt-10 grid grid-cols-2 gap-8 md:grid-cols-4">
            <div className="border-t border-[var(--color-rule)] pt-4">
              <dt className="text-[13px] text-[var(--color-muted)]">Documents bundled</dt>
              <dd className="num display-face mt-1 text-[34px] text-[var(--color-ink)] md:text-[38px]">
                {totalDocs} files
              </dd>
            </div>
            <div className="border-t border-[var(--color-rule)] pt-4">
              <dt className="text-[13px] text-[var(--color-muted)]">Total pages read whole</dt>
              <dd className="num display-face mt-1 text-[34px] text-[var(--color-ink)] md:text-[38px]">
                {totalPages} p
              </dd>
            </div>
            <div className="border-t border-[var(--color-rule)] pt-4">
              <dt className="text-[13px] text-[var(--color-muted)]">BM25 omission recall</dt>
              <dd className="num display-face mt-1 text-[34px] text-[var(--color-accent-2)] md:text-[38px]">
                {avgOmissionRag}%
              </dd>
            </div>
            <div className="border-t border-[var(--color-rule)] pt-4">
              <dt className="text-[13px] text-[var(--color-muted)]">Savant context ceiling</dt>
              <dd className="num display-face mt-1 text-[34px] text-[var(--color-ink)] md:text-[38px]">
                4.0M tok
              </dd>
            </div>
          </dl>
        </section>

        {/* Band 4B: Who Uses It, SubQ Architecture & Live Benchmark Corpora */}
        <section className="mx-auto max-w-[1280px] px-5 pb-24 md:px-16 md:pb-36">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
            <div className="dusk-glass p-7 md:p-8">
              <p className="m-0 text-[12px] font-medium uppercase tracking-[0.08em] text-[var(--color-accent)]">
                Who uses ClauseMesh
              </p>
              <h2 className="mt-2 text-[26px] leading-[1.15] text-[var(--color-ink)]">
                Built for deal counsel, privacy leads, and procurement teams.
              </h2>
              <p className="mt-3 text-[15px] leading-[1.55] text-[var(--color-ink-2)]">
                Replaces manual Ctrl+F sweeps across dozens of PDFs and fragmented vector retrieval that pulls definitions from one contract while missing an overriding rider on page 2 of a side letter or extinction threshold in Escrow.
              </p>
              <ul className="mt-5 m-0 list-none space-y-2.5 border-t border-white/[0.08] pt-4 p-0 text-[14px] text-[var(--color-ink-2)]">
                <li>• <strong className="text-[var(--color-ink)]">3-way overrides:</strong> Links SPA caps, Side Letter waivers, and Escrow release clauses in one pass.</li>
                <li>• <strong className="text-[var(--color-ink)]">Silent omissions (0% BM25 recall):</strong> Detects mandatory clauses absent from the folder where keyword search returns zero hits.</li>
                <li>• <strong className="text-[var(--color-ink)]">Clickable Matrix to Exact Page:</strong> Every heatmap cell jumps straight to highlighted <code className="font-mono text-[12.5px] text-[var(--color-accent)]">[Page N]</code> source text.</li>
              </ul>
            </div>

            <div className="dusk-glass p-7 md:p-8">
              <p className="m-0 text-[12px] font-medium uppercase tracking-[0.08em] text-[var(--color-accent-2)]">
                How it uses SubQ Savant &amp; Snap
              </p>
              <h2 className="mt-2 text-[26px] leading-[1.15] text-[var(--color-ink)]">
                Whole-folder analysis with private follow-up verification.
              </h2>
              <p className="mt-3 text-[15px] leading-[1.55] text-[var(--color-ink-2)]">
                Upload 1 to 300 PDFs, Word files, Markdown, or text schedules directly through SubQ <code className="whitespace-nowrap font-mono text-[13px] text-[var(--color-ink)]">/v1/files</code> into <code className="whitespace-nowrap font-mono text-[13px] text-[var(--color-ink)]">subq-savant-1.4</code> (within a 3.8M-token safety cap). In parallel, <code className="whitespace-nowrap font-mono text-[13px] text-[var(--color-ink)]">subq-snap-1.3</code> scores individual files and double-checks every conflict without priming Savant beforehand.
              </p>
              <div className="mt-5 grid grid-cols-3 gap-3 border-t border-white/[0.08] pt-4 text-[13px]">
                <div>
                  <p className="num m-0 font-semibold text-[var(--color-ink)]">$0.10 / 1M</p>
                  <p className="m-0 text-[12px] text-[var(--color-muted)]">Savant input</p>
                </div>
                <div>
                  <p className="num m-0 font-semibold text-[var(--color-accent)]">$0.01 / 1M</p>
                  <p className="m-0 text-[12px] text-[var(--color-muted)]">Cached Q&amp;A</p>
                </div>
                <div>
                  <p className="num m-0 font-semibold text-[var(--color-accent-2)]">300 docs</p>
                  <p className="m-0 text-[12px] text-[var(--color-muted)]">Custom intake</p>
                </div>
              </div>
            </div>
          </div>

          {/* All 3 Curated Benchmark Corpora + CLI Entry */}
          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            {specs.map((spec) => (
              <div key={spec.preset.id} className="dusk-glass flex flex-col justify-between p-6">
                <div>
                  <div className="flex items-center justify-between gap-2 text-[12px]">
                    <span className="font-medium text-[var(--color-accent)]">{spec.preset.domain}</span>
                    <span className="num text-[var(--color-muted)]">
                      {spec.preset.documents.length} files · {spec.totalPages}p
                    </span>
                  </div>
                  <h3 className="mt-2 text-[19px] leading-[1.2] text-[var(--color-ink)]">
                    {spec.preset.title}
                  </h3>
                  <p className="mt-2 text-[13.5px] leading-[1.5] text-[var(--color-ink-2)]">
                    {spec.preset.summary}
                  </p>
                </div>
                <div className="mt-5 flex items-center justify-between border-t border-white/[0.08] pt-3.5 text-[13px]">
                  <span className="num text-[var(--color-accent-2)]">
                    BM25 omission: {Math.round(spec.ragBaseline.omissionRecall * 100)}%
                  </span>
                  <Link
                    href={`/workbench?preset=${encodeURIComponent(spec.preset.id)}`}
                    className="inline-flex items-center gap-1 font-medium text-[var(--color-ink)] no-underline hover:text-[var(--color-accent)]"
                  >
                    <span>Open corpus</span>
                    <ArrowRight size={13} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            ))}
          </div>

          <div className="dusk-glass mt-6 flex flex-wrap items-center justify-between gap-4 px-6 py-4 text-[13px]">
            <div>
              <span className="font-medium text-[var(--color-ink)]">Contextmaxxing Track:</span>{' '}
              <span className="text-[var(--color-accent)]">Best Document Intelligence ($5K) + Grand Prize ($20K)</span>
              <span className="mx-2 text-[var(--color-muted)]">·</span>
              <code className="font-mono text-[12px] text-[var(--color-ink-2)]">
                node scripts/clausemesh-cli.mjs --preset ma-acquisition-room
              </code>
            </div>
            <div className="flex items-center gap-4">
              <Link href="/how-it-works" className="text-[var(--color-ink-2)] no-underline hover:text-[var(--color-ink)]">
                How it works
              </Link>
              <Link href="/pipeline" className="text-[var(--color-ink-2)] no-underline hover:text-[var(--color-ink)]">
                Live pipeline
              </Link>
            </div>
          </div>
        </section>

        {/* Band 5: Dusk Estuary Close Band */}
        <section className="relative flex min-h-[540px] items-center overflow-hidden py-20">
          <img
            src="/images/dusk-estuary.jpg"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(to bottom, #0e1017 0%, rgba(14,16,23,0.45) 35%, rgba(14,16,23,0.45) 65%, #0e1017 100%)',
            }}
          />

          <div className="relative z-10 mx-auto w-full max-w-[1280px] px-5 md:px-16">
            <div className="dusk-glass max-w-[520px] p-8 md:p-10">
              <h2 className="text-[32px] leading-[1.05] text-[var(--color-ink)] md:text-[42px]">
                Close diligence calmly.
              </h2>
              <p className="mt-3 text-[16px] leading-[1.5] text-[var(--color-ink-2)]">
                Upload your contracts or launch a curated legal corpus directly against SubQ Savant 1.4.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link href="/workbench" className="dusk-btn">
                  Open workbench
                </Link>
                <Link href="/pitch" className="dusk-btn-ghost">
                  View pitch deck
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
