'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight } from '@phosphor-icons/react';
import type { LiveCorpusSpec } from '@/lib/preset-view-data';
import { Footer } from './Footer';
import { Navbar } from './Navbar';

interface PitchDeckClientProps {
  specs: LiveCorpusSpec[];
  subqOnline: boolean;
}

const SLIDE_COUNT = 8;

export function PitchDeckClient({ specs, subqOnline }: PitchDeckClientProps) {
  const [slide, setSlide] = useState<number>(0);

  const go = useCallback((idx: number) => {
    setSlide(Math.max(0, Math.min(SLIDE_COUNT - 1, idx)));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON' || tag === 'A') return;
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        setSlide((s) => Math.min(SLIDE_COUNT - 1, s + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setSlide((s) => Math.max(0, s - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const totalDocs = specs.reduce((a, s) => a + s.preset.documents.length, 0);
  const totalPages = specs.reduce((a, s) => a + s.totalPages, 0);
  const isCreamSlide = slide === 5;

  return (
    <div className="min-h-screen bg-[var(--color-paper)] text-[var(--color-ink)]">
      <a href="#pitch-main" className="skip-link">
        Skip to main content
      </a>

      <Navbar activeRoute="pitch" subqOnline={subqOnline} />

      <main id="pitch-main" className="mx-auto max-w-[1280px] px-5 py-8 md:px-16 md:py-10">
        {/* Mat Presentation Stage — uniform consistent desktop height */}
        <section
          aria-roledescription="presentation"
          aria-label="ClauseMesh Mat Pitch Deck"
          className={`cm-mat-stage relative flex min-h-[580px] flex-col justify-between p-6 md:h-[580px] md:p-11 ${
            isCreamSlide ? 'is-cream' : ''
          }`}
        >
          <div className="relative z-10 flex flex-1 flex-col justify-between overflow-y-auto">
            {/* Hairline chrome header matching Mat spec */}
            <div
              className={`cm-mat-mono flex flex-wrap items-center justify-between gap-2 pb-3 text-[11px] tracking-[0.12em] uppercase sm:text-[12px] ${
                isCreamSlide
                  ? 'border-b border-[#1E2820]/15 text-[#1E2820]/60'
                  : 'border-b border-[#F0E8D2]/12 text-[#F0E8D2]/60'
              }`}
            >
              <span>ClauseMesh · Best Document Intelligence ($5K + $20K Grand)</span>
              <span>
                {String(slide + 1).padStart(2, '0')} / {String(SLIDE_COUNT).padStart(2, '0')}
              </span>
            </div>

            <div className="my-auto py-4">
              {/* Slide 01: Cover (mixed case display + warm cream info-card inset) */}
              {slide === 0 && (
                <div className="grid grid-cols-1 items-end gap-8 md:grid-cols-12">
                  <div className="md:col-span-7">
                    <span className="cm-mat-mono text-[11px] uppercase tracking-[0.12em] text-[#C07030]">
                      Contextmaxxing Entry
                    </span>
                    <div className="mt-2 h-px w-8 bg-[#C07030]" />
                    <h1 className="cm-mat-display mt-4 text-[44px] font-extrabold leading-[0.9] text-[#F0E8D2] sm:text-[60px] md:text-[78px]">
                      ClauseMesh
                    </h1>
                    <p className="mt-5 max-w-[40ch] text-[18px] leading-[1.55] text-[#F0E8D2]/65">
                      Full-corpus contract contradiction and omission audit on SubQ Savant 1.4,{' '}
                      <span className="whitespace-nowrap">/v1/files</span>, and SubQ Snap.
                    </p>
                  </div>
                  <div className="cm-mat-info-card p-6 md:col-span-5 md:p-7">
                    <p className="cm-mat-mono text-[11px] uppercase tracking-[0.12em] text-[#C07030]">
                      Primary Claim
                    </p>
                    <p className="cm-mat-display mt-3 text-[26px] font-semibold leading-[1.15] text-[#1E2820] md:text-[30px]">
                      Keyword search cannot retrieve a clause that was never written.
                    </p>
                  </div>
                </div>
              )}

              {/* Slide 02: Problem Split (1px vertical compare divider) */}
              {slide === 1 && (
                <div className="grid grid-cols-1 items-start gap-8 md:grid-cols-12">
                  <div className="md:col-span-5">
                    <span className="cm-mat-mono text-[11px] uppercase tracking-[0.12em] text-[#C07030]">
                      Omission Blind Spot
                    </span>
                    <h2 className="cm-mat-display mt-3 text-[34px] font-bold leading-[1.02] text-[#F0E8D2] md:text-[42px]">
                      0% BM25 Omission Recall
                    </h2>
                    <p className="mt-4 text-[16px] leading-[1.6] text-[#F0E8D2]/65">
                      When a closing folder leaves out a Key-Man Clawback or GDPR Article 22 safeguard, zero keywords exist inside the omitting agreement. Chunked retrieval finds nothing.
                    </p>
                  </div>
                  <div className="hidden h-48 w-px justify-self-center bg-[#F0E8D2]/12 md:col-span-1 md:block" />
                  <div className="md:col-span-6">
                    <span className="cm-mat-mono text-[11px] uppercase tracking-[0.12em] text-[#C07030]">
                      Three-Way Rider Overrides
                    </span>
                    <h2 className="cm-mat-display mt-3 text-[34px] font-bold leading-[1.02] text-[#F0E8D2] md:text-[42px]">
                      SPA vs. Side Letter vs. Escrow
                    </h2>
                    <p className="mt-4 text-[16px] leading-[1.6] text-[#F0E8D2]/65">
                      Snippet search reads isolated chunks one at a time. Only a single-pass 4M context reads Section 8.4, Side Letter p.2, and Escrow p.4 together.
                    </p>
                  </div>
                </div>
              )}

              {/* Slide 03: Three Stat Cells divided by 1px cream hairlines + orange em-spans */}
              {slide === 2 && (
                <div>
                  <span className="cm-mat-mono text-[11px] uppercase tracking-[0.12em] text-[#C07030]">
                    Whole-Folder Capacity
                  </span>
                  <div className="mt-6 grid grid-cols-1 divide-y divide-[#F0E8D2]/12 border-y border-[#F0E8D2]/12 md:grid-cols-3 md:divide-x md:divide-y-0">
                    <div className="py-6 md:pr-8">
                      <p className="cm-mat-display text-[52px] font-extrabold leading-none text-[#F0E8D2] md:text-[64px]">
                        3.<span className="text-[#C07030]">8</span>M
                      </p>
                      <p className="mt-3 text-[15px] text-[#F0E8D2]/65">
                        Token pack cap inside SubQ Savant&rsquo;s 4M-token window
                      </p>
                    </div>
                    <div className="py-6 md:px-8">
                      <p className="cm-mat-display text-[52px] font-extrabold leading-none text-[#F0E8D2] md:text-[64px]">
                        {totalDocs} <span className="text-[28px] text-[#C07030]">docs</span>
                      </p>
                      <p className="mt-3 text-[15px] text-[#F0E8D2]/65">
                        {totalPages} curated pages ready — or upload up to 300 PDFs
                      </p>
                    </div>
                    <div className="py-6 md:pl-8">
                      <p className="cm-mat-display text-[44px] font-extrabold leading-none text-[#F0E8D2] md:text-[54px]">
                        <span className="whitespace-nowrap">/v1/files</span>
                      </p>
                      <p className="mt-4 text-[15px] text-[#F0E8D2]/65">
                        Native binary upload with signed session isolation
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Slide 04: Dual-Model Pipeline (DM Mono orange em-dash steps) */}
              {slide === 3 && (
                <div>
                  <span className="cm-mat-mono text-[11px] uppercase tracking-[0.12em] text-[#C07030]">
                    Architecture Flow
                  </span>
                  <h2 className="cm-mat-display mt-2 text-[34px] font-bold leading-[1.05] text-[#F0E8D2] md:text-[42px]">
                    One unbroken pass from upload to page citation
                  </h2>
                  <div className="mt-6 grid grid-cols-1 gap-6 border-t border-[#F0E8D2]/12 pt-6 md:grid-cols-4">
                    {[
                      ['01 / Files', 'Upload binary docs via POST /v1/files for persistent file handles.'],
                      ['02 / Savant 1.4', 'Synthesize the full Contradiction Matrix and Omission Heatmap in 1 pass.'],
                      ['03 / Snap 1.3', 'Score individual file risk and verify quoted conflicts in parallel.'],
                      ['04 / Follow-up', 'Ask counsel follow-ups over previous_response_id without re-uploading.'],
                    ].map(([head, copy], idx) => (
                      <div key={head} className={idx === 1 ? 'cm-mat-info-card p-5' : 'pt-1'}>
                        <p
                          className={`cm-mat-mono text-[11px] uppercase tracking-[0.12em] ${
                            idx === 1 ? 'text-[#C07030]' : 'text-[#F0E8D2]/50'
                          }`}
                        >
                          — {head}
                        </p>
                        <p
                          className={`mt-3 text-[15px] leading-[1.55] ${
                            idx === 1 ? 'text-[#1E2820]' : 'text-[#F0E8D2]/75'
                          }`}
                        >
                          {copy}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Slide 05: All 3 Benchmark Corpora cleanly on 1 horizontal 3-col row (uniform height) */}
              {slide === 4 && (
                <div>
                  <span className="cm-mat-mono text-[11px] uppercase tracking-[0.12em] text-[#C07030]">
                    Measured Benchmark Suites
                  </span>
                  <div className="mt-5 grid grid-cols-1 gap-6 border-t border-[#F0E8D2]/12 pt-6 md:grid-cols-3">
                    {specs.map((s) => (
                      <div key={s.preset.id} className="border-r border-[#F0E8D2]/12 pr-4 last:border-r-0">
                        <p className="cm-mat-mono text-[11px] uppercase tracking-[0.1em] text-[#F0E8D2]/50">
                          {s.preset.domain}
                        </p>
                        <h3 className="cm-mat-display mt-2 text-[22px] font-semibold leading-[1.15] text-[#F0E8D2]">
                          {s.preset.title}
                        </h3>
                        <p className="mt-2.5 line-clamp-3 text-[14px] leading-[1.55] text-[#F0E8D2]/65">
                          {s.preset.summary}
                        </p>
                        <p className="cm-mat-mono mt-4 text-[12px] text-[#C07030]">
                          BM25: {Math.round(s.ragBaseline.omissionRecall * 100)}% vs Savant: 100%
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Slide 06: Signature Cream Light-Slide Tonal Inversion (Mat spec) */}
              {slide === 5 && (
                <div className="grid grid-cols-1 items-start gap-8 md:grid-cols-12">
                  <div className="md:col-span-5">
                    <span className="cm-mat-mono text-[11px] uppercase tracking-[0.12em] text-[#C07030]">
                      Formal Guarantees
                    </span>
                    <h2 className="cm-mat-display mt-2 text-[34px] font-bold leading-[1.04] text-[#1E2820] md:text-[42px]">
                      Live execution only. Verified budget bounds.
                    </h2>
                    <p className="mt-4 text-[15px] leading-[1.6] text-[#1E2820]/65">
                      Built for deal counsel, compliance auditors, and procurement teams replacing Ctrl+F and fragile snippet search.
                    </p>
                  </div>
                  <ul className="m-0 list-none space-y-3.5 border-t border-[#1E2820]/14 pt-4 pl-0 md:col-span-7 md:border-l md:border-t-0 md:pl-8 md:pt-0">
                    {[
                      'Strict live-only execution (demo or replay shortcuts fail closed HTTP 400)',
                      '14-state budget-state.mjs verified against overflow and out-of-order mutations',
                      'Per-session ownership tokens isolate uploaded files and follow-ups (HTTP 403)',
                      'Live Top-5 & Multi-Query Top-25 BM25 checks prove why search scores 0% on omissions',
                    ].map((item) => (
                      <li key={item} className="flex items-start gap-3 text-[15px] leading-[1.55] text-[#1E2820]">
                        <span className="cm-mat-mono mt-0.5 text-[#C07030]" aria-hidden="true">
                          —
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Slide 07: Competition Rubric Quote & Impact */}
              {slide === 6 && (
                <div className="grid grid-cols-1 items-center gap-8 md:grid-cols-12">
                  <div className="md:col-span-8">
                    <span className="cm-mat-mono text-[11px] uppercase tracking-[0.12em] text-[#C07030]">
                      Competition Track Fit
                    </span>
                    <p className="cm-mat-display mt-3 text-[34px] font-semibold leading-[1.15] text-[#F0E8D2] md:text-[44px]">
                      <span className="text-[#C07030]">&ldquo;</span>
                      Reading all contracts together catches what chunked retrieval physically cannot see.
                    </p>
                  </div>
                  <div className="cm-mat-info-card p-6 md:col-span-4">
                    <p className="cm-mat-mono text-[11px] uppercase tracking-[0.12em] text-[#C07030]">
                      Target Tracks
                    </p>
                    <p className="cm-mat-display mt-2 text-[22px] font-bold text-[#1E2820]">
                      Best Document Intelligence + Grand Prize
                    </p>
                    <p className="mt-2 text-[14px] text-[#1E2820]/70">
                      Split-up retrieval drops to 0% recall on absent clauses while Savant 1.4 finds every conflict and gap in one request.
                    </p>
                  </div>
                </div>
              )}

              {/* Slide 08: End Slide with Cream Action Inset */}
              {slide === 7 && (
                <div className="grid grid-cols-1 items-end gap-8 md:grid-cols-12">
                  <div className="md:col-span-7">
                    <span className="cm-mat-mono text-[11px] uppercase tracking-[0.12em] text-[#C07030]">
                      Ready to Verify
                    </span>
                    <h2 className="cm-mat-display mt-3 text-[40px] font-extrabold leading-[0.95] text-[#F0E8D2] md:text-[56px]">
                      Test ClauseMesh live on SubQ Savant.
                    </h2>
                    <p className="mt-4 max-w-[42ch] text-[16px] leading-[1.6] text-[#F0E8D2]/65">
                      Upload PDFs into the workbench or audit the curated Northstar M&amp;A data room in one unbroken call.
                    </p>
                  </div>
                  <div className="cm-mat-info-card flex flex-col gap-3 p-6 md:col-span-5">
                    <p className="cm-mat-display text-[22px] font-bold text-[#1E2820]">Run an audit now.</p>
                    <Link
                      href="/workbench"
                      className="inline-flex min-h-[44px] items-center justify-center bg-[#1E2820] px-5 text-[14px] font-semibold text-[#F0E8D2] no-underline transition-colors hover:bg-[#C07030] hover:text-[#1E2820]"
                    >
                      Open live workbench
                    </Link>
                    <Link
                      href="/pipeline"
                      className="inline-flex min-h-[44px] items-center justify-center border border-[#1E2820]/30 px-5 text-[14px] font-medium text-[#1E2820] no-underline transition-colors hover:bg-[#E4DAC4]"
                    >
                      Inspect pipeline
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Slide footer controls pinned at exact consistent bottom line */}
          <div
            className={`relative z-10 mt-4 flex flex-wrap items-center justify-between gap-3 pt-4 ${
              isCreamSlide ? 'border-t border-[#1E2820]/14' : 'border-t border-[#F0E8D2]/12'
            }`}
          >
            <button
              type="button"
              onClick={() => go(slide - 1)}
              disabled={slide === 0}
              className={`cm-mat-mono inline-flex min-h-[44px] items-center gap-2 px-4 text-[12px] uppercase tracking-[0.08em] transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                isCreamSlide
                  ? 'border border-[#1E2820]/25 bg-[#E4DAC4] text-[#1E2820] hover:bg-[#1E2820] hover:text-[#F0E8D2]'
                  : 'border border-[#F0E8D2]/20 bg-[#2E3D30] text-[#F0E8D2] hover:bg-[#F0E8D2] hover:text-[#1E2820]'
              }`}
            >
              <ArrowLeft size={14} aria-hidden="true" />
              <span>Previous</span>
            </button>

            <div className="flex flex-wrap justify-center gap-1.5 sm:gap-2">
              {Array.from({ length: SLIDE_COUNT }, (_, idx) => (
                <button
                  key={idx}
                  type="button"
                  aria-label={`Slide ${idx + 1}`}
                  onClick={() => go(idx)}
                  className={`h-2 w-5 transition-colors sm:w-7 ${
                    slide === idx
                      ? 'bg-[#C07030]'
                      : isCreamSlide
                        ? 'bg-[#1E2820]/20 hover:bg-[#1E2820]/45'
                        : 'bg-[#F0E8D2]/25 hover:bg-[#F0E8D2]/50'
                  }`}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={() => go(slide + 1)}
              disabled={slide === SLIDE_COUNT - 1}
              className={`cm-mat-mono inline-flex min-h-[44px] items-center gap-2 px-5 text-[12px] font-medium uppercase tracking-[0.08em] transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                isCreamSlide
                  ? 'bg-[#1E2820] text-[#F0E8D2] hover:bg-[#C07030] hover:text-[#1E2820]'
                  : 'bg-[#EDE6D0] text-[#1E2820] hover:bg-[#C07030] hover:text-[#F0E8D2]'
              }`}
            >
              <span>Next</span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
