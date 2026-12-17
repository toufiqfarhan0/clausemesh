import Link from 'next/link';
import { Footer } from '@/components/Footer';
import { Navbar } from '@/components/Navbar';
import { buildLiveCorpusSpecs } from '@/lib/preset-view-data';
import { getSubqConfig } from '@/lib/subq-client';

export const dynamic = 'force-dynamic';

export default function PipelinePage() {
  const specs = buildLiveCorpusSpecs();
  const subqOnline = getSubqConfig().configured;

  const stages = [
    {
      step: 'Stage 01',
      title: 'Full-file upload & timeline packing',
      detail:
        'Every PDF, Word document, and text file uploads directly through SubQ /v1/files with its effective date, keeping all documents together inside the 3.8M-token budget without splitting pages apart.',
    },
    {
      step: 'Stage 02',
      title: 'Single-pass Savant cross-document audit',
      detail:
        'SubQ Savant 1.4 reads every document at once over /v1/responses with zero early hints or filtering, building the cross-document Contradiction Matrix and Omission Heatmap in one pass.',
    },
    {
      step: 'Stage 03',
      title: 'Independent Snap check & search proof',
      detail:
        'SubQ Snap 1.3 (/v1/systemone) independently scores per-document risk and confirms quoted findings, while standard keyword search (BM25 Top-5 and Multi-Query Top-25) runs live to prove what search misses.',
    },
  ];

  return (
    <div className="min-h-screen bg-[var(--color-paper)] text-[var(--color-ink)]">
      <a href="#pipeline-main" className="skip-link">
        Skip to main content
      </a>

      <Navbar activeRoute="pipeline" subqOnline={subqOnline} />

      <main id="pipeline-main" className="mx-auto max-w-[1280px] px-5 py-16 md:px-16 md:py-24">
        <div className="max-w-[680px]">
          <h1 className="text-[40px] leading-[1.04] text-[var(--color-ink)] md:text-[56px]">
            Three-stage cross-corpus flow
          </h1>
          <p className="mt-4 text-[18px] leading-[1.55] text-[var(--color-ink-2)]">
            Every step runs live against SubQ endpoints with signed per-session ownership so follow-up questions only reach your own uploaded files.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
          {stages.map((st) => (
            <div key={st.step} className="dusk-glass p-7">
              <span className="text-[13px] font-medium text-[var(--color-accent)]">{st.step}</span>
              <h2 className="mt-2 text-[22px] text-[var(--color-ink)]">{st.title}</h2>
              <p className="mt-3 text-[14px] leading-[1.55] text-[var(--color-ink-2)]">{st.detail}</p>
            </div>
          ))}
        </div>

        <section className="mt-16">
          <h2 className="text-[28px] text-[var(--color-ink)]">Curated benchmark corpora</h2>
          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
            {specs.map((s) => (
              <div key={s.preset.id} className="dusk-glass flex flex-col justify-between p-6">
                <div>
                  <span className="text-[13px] text-[var(--color-muted)]">{s.preset.domain}</span>
                  <h3 className="mt-1.5 text-[20px] text-[var(--color-ink)]">{s.preset.title}</h3>
                  <p className="mt-2 text-[14px] text-[var(--color-ink-2)]">{s.preset.summary}</p>
                </div>
                <div className="mt-6 border-t border-white/[0.08] pt-4">
                  <p className="num m-0 text-[13px] text-[var(--color-muted)]">
                    {s.preset.documents.length} instruments · {s.totalPages} pages · {s.packedTokens.toLocaleString()} tokens
                  </p>
                  <Link href={`/workbench?preset=${s.preset.id}`} className="dusk-btn mt-4 w-full text-[13px]">
                    Launch corpus audit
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
