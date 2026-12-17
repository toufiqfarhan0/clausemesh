import Link from 'next/link';
import { Footer } from '@/components/Footer';
import { Navbar } from '@/components/Navbar';
import { buildLiveCorpusSpecs } from '@/lib/preset-view-data';
import { getSubqConfig } from '@/lib/subq-client';

export const dynamic = 'force-dynamic';

export default function HowItWorksPage() {
  const specs = buildLiveCorpusSpecs();
  const subqOnline = getSubqConfig().configured;

  return (
    <div className="min-h-screen bg-[var(--color-paper)] text-[var(--color-ink)]">
      <a href="#how-main" className="skip-link">
        Skip to main content
      </a>

      <Navbar activeRoute="how-it-works" subqOnline={subqOnline} />

      <main id="how-main" className="mx-auto max-w-[1280px] px-5 py-16 md:px-16 md:py-24">
        <div className="max-w-[680px]">
          <h1 className="text-[40px] leading-[1.04] text-[var(--color-ink)] md:text-[56px]">
            The diligence loop this replaces.
          </h1>
          <p className="mt-4 text-[18px] leading-[1.55] text-[var(--color-ink-2)]">
            Vector and BM25 search retrieve clauses that share keywords with your prompt. Neither can find a three-way side-letter override or prove an expected protection clause was left out.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-2">
          <div className="dusk-glass p-7">
            <h2 className="text-[22px] text-[var(--color-ink)]">Why chunked retrieval breaks</h2>
            <ul className="mt-4 space-y-3 text-[15px] text-[var(--color-ink-2)]">
              <li>1. A 2,048-char shard isolates Section 8.4 from the Side Letter that overrides it.</li>
              <li>2. Escrow release thresholds sit in a third PDF that mentions zero SPA definitions.</li>
              <li>3. Missing-clause omissions contain zero matching words, scoring 0% recall in BM25.</li>
            </ul>
          </div>

          <div className="dusk-glass p-7">
            <h2 className="text-[22px] text-[var(--color-ink)]">Formal context guarantees</h2>
            <p className="mt-2 text-[14px] text-[var(--color-ink-2)]">
              Every document added through <code className="text-[var(--color-accent)]">budget-state.mjs</code> obeys strict safety limits before calling SubQ Savant:
            </p>
            <ul className="mt-4 space-y-2.5 text-[14px] text-[var(--color-muted)]">
              <li>• Strictly capped at 3,800,000 tokens inside SubQ&rsquo;s 4M-token window</li>
              <li>• Document token usage tracks upward only without silent drops</li>
              <li>• Sealed prompts reject any out-of-order late changes</li>
            </ul>
          </div>
        </div>

        <section className="mt-16">
          <h2 className="text-[28px] text-[var(--color-ink)]">Measured corpus baselines</h2>
          <div className="mt-6 space-y-4">
            {specs.map((s) => (
              <div
                key={s.preset.id}
                className="dusk-glass flex flex-wrap items-center justify-between gap-4 p-6"
              >
                <div>
                  <h3 className="text-[19px] text-[var(--color-ink)]">{s.preset.title}</h3>
                  <p className="mt-1 text-[14px] text-[var(--color-muted)]">{s.preset.summary}</p>
                </div>
                <div className="flex items-center gap-6 text-[14px]">
                  <span className="num text-[var(--color-accent-2)]">
                    BM25 omission recall: {Math.round(s.ragBaseline.omissionRecall * 100)}%
                  </span>
                  <Link href={`/workbench?preset=${s.preset.id}`} className="dusk-btn px-4 text-[13px]">
                    Audit now
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
