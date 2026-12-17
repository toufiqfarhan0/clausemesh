# ClauseMesh

<p align="center">
  <a href="#judge-the-gate-in-90-seconds"><img src="assets/clausemesh-landing-hero.png" alt="ClauseMesh Dusk editorial hero showcase for zero-chunking cross-corpus contract and compliance auditing" width="100%"></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Contextmaxxing-Best%20Document%20Intelligence%20(%245K)%20%2B%20Grand%20Prize%20(%2420K)-A0B0F4?style=for-the-badge&labelColor=0D121F" alt="The Contextmaxxing Competition Track: Best Document Intelligence and Grand Prize">
  <img src="https://img.shields.io/badge/SubQ%20Savant%201.4-4M%20Context%20%2B%20%2Fv1%2Ffiles-F4BA87?style=for-the-badge&labelColor=0D121F" alt="SubQ Savant 1.4 4M Context and /v1/files">
  <img src="https://img.shields.io/badge/SubQ%20Snap%201.3-Suspicion%20Radar%20%26%20Quote%20Verify-161D2F?style=for-the-badge&labelColor=575D70" alt="SubQ Snap 1.3 Radar and Quote Confirm">
  <img src="https://img.shields.io/badge/Execution-Strict%20Live%20SubQ%20API-2E7D32?style=for-the-badge&labelColor=0D121F" alt="Strict Live SubQ API Only">
  <a href="#judge-the-gate-in-90-seconds"><img src="https://img.shields.io/badge/100x%20verify-14%20states%20exhaustive-1D4ED8?style=for-the-badge&labelColor=0D121F" alt="14 states exhaustive check holds"></a>
  <a href="#deploy-to-vercel-free-hobby-plan"><img src="https://img.shields.io/badge/Vercel-Hobby%20300s%20Ready-000000?style=for-the-badge&logo=vercel&logoColor=white&labelColor=0D121F" alt="Vercel Free Hobby Deploy Ready"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-EAECEF?style=for-the-badge&labelColor=0D121F" alt="MIT license"></a>
</p>

<p align="center">
  <a href="#why-chunked-rag-misses-these-bugs">Why Savant 4M</a>
  &nbsp;·&nbsp; <a href="#live-screens-and-audit-workflow">Live screens</a>
  &nbsp;·&nbsp; <a href="#by-the-numbers">By the numbers</a>
  &nbsp;·&nbsp; <a href="#judge-the-gate-in-90-seconds">Judge in 90s</a>
  &nbsp;·&nbsp; <a href="#primary-track-and-category-fit">Track fit</a>
  &nbsp;·&nbsp; <a href="#how-it-works">How it works</a>
  &nbsp;·&nbsp; <a href="#quick-start">Run it</a>
  &nbsp;·&nbsp; <a href="#deploy-to-vercel-free-hobby-plan">Deploy Vercel</a>
  &nbsp;·&nbsp; <a href="#http-api-and-routes">API &amp; routes</a>
  &nbsp;·&nbsp; <a href="#repository-layout">Repo map</a>
</p>

<br>

> **"Page 2 of a side letter raises the liability cap from $12M to $85M. Page 4 of an escrow agreement cancels claims on Day 180. And no file in the closing folder includes a Key-Man Clawback at all."**<br>
> In M&A deals, privacy audits, and vendor contract reviews, the biggest risks live *between* separate agreements—or in a clause that was quietly left out. Splitting PDFs into Top-K search chunks cannot compare three overriding contracts together or prove that a required clause is missing.

**Who uses it & what workflow it replaces.** Built for M&A deal lawyers, compliance/privacy auditors, and procurement teams checking multi-file contract bundles before signature. Instead of pressing Ctrl+F across ten folders or trusting vector search that returns matching definitions from the main contract while missing a one-paragraph override in a side letter—and returning `0%` on missing clauses with zero matching keywords—you load the entire folder once.

Vector and keyword search (BM25) only return passages that share words with your query. If a mandatory **Subprocessor Consent** or **Key-Man Clawback** rule is missing from every file, search finds zero words to match (`0%` recall). And if an override sits in a separate file without the main agreement's section headers, top-K chunks never put both clauses in front of the model at the same time.

ClauseMesh uploads up to **`300` documents** directly via SubQ `/v1/files` (`file_id` `input_file` parts) or runs curated closing rooms inside one **`3.8M`-token** request on SubQ Savant (`subq-savant-1.4`). Every audit gives you a clickable red/amber **Contradiction Matrix & Omission Heatmap** pointing straight to `[Page N]`, an SVG conflict graph, independent verification from `subq-snap-1.3`, live Top-5 and Multi-Query Top-25 BM25 recall numbers side by side, a Markdown brief download, and follow-up Q&A over `previous_response_id`. Built for The Contextmaxxing Competition with zero cached fakes.

## Table of contents

- [What it is](#what-it-is)
- [Primary track and category fit](#primary-track-and-category-fit)
- [Why chunked RAG misses these bugs](#why-chunked-rag-misses-these-bugs)
- [Live screens and audit workflow](#live-screens-and-audit-workflow)
- [How anyone can use it](#how-anyone-can-use-it)
- [What it does](#what-it-does)
- [How ClauseMesh uses SubQ Savant and Snap](#how-clausemesh-uses-subq-savant-and-snap)
- [Built with](#built-with)
- [Prerequisites](#prerequisites)
- [Quick start](#quick-start)
- [Verification and live-only guarantees](#verification-and-live-only-guarantees)
  - [By the numbers](#by-the-numbers)
  - [Judge the gate in 90 seconds](#judge-the-gate-in-90-seconds)
  - [How this meets the Contextmaxxing criteria](#how-this-meets-the-contextmaxxing-criteria)
  - [Honesty: limitations](#honesty-limitations)
- [How it works](#how-it-works)
  - [One live audit turn, measured](#one-live-audit-turn-measured)
  - [Source & invariant map](#source--invariant-map)
- [HTTP API and routes](#http-api-and-routes)
- [Curated benchmark corpora](#curated-benchmark-corpora)
- [Configuration](#configuration)
- [Deploy to Vercel (Free Hobby Plan)](#deploy-to-vercel-free-hobby-plan)
- [Repository layout](#repository-layout)

## What it is

ClauseMesh checks contracts and compliance bundles as one connected set rather than isolated snippets:

- **Full-file `/v1/files` upload up to `3.8M` tokens:** [`uploadNativeFileToSubq`](src/lib/subq-client.ts) sends `.pdf`, `.docx`, `.txt`, `.md`, `.csv`, `.tsv`, `.json`, and `.xml` files directly to SubQ `POST /v1/files` (`purpose: 'assistants'`), signs each `file_id` to the user's session, and packs up to **`300` documents** under [`budget-state.mjs`](src/lib/budget-state.mjs)'s `3,800,000`-token cap.
- **Unbiased Savant pass + Snap check:** [`analyzeCorpusWithSavant`](src/lib/subq-client.ts) sends all files together to `subq-savant-1.4` (`POST /v1/responses`) with zero early hints, while [`scoreDocumentsWithSnap`](src/lib/subq-client.ts) scores document risk on `subq-snap-1.3` (`/v1/systemone`) in parallel and [`verifyFindingsWithSnap`](src/lib/subq-client.ts) checks each quote afterward.
- **Clickable Matrix, Heatmap, and Source Viewer:** Click any red/amber cell in the **Contradiction Matrix & Omission Heatmap** or any `[Doc · Page N]` link in [`ContradictionGraphSvg`](src/components/ContradictionGraphSvg.tsx) to jump straight to the exact highlighted page text.
- **Side-by-side BM25 check + strict live guards:** [`runCorpusRagBaseline`](src/lib/rag-baseline.ts) runs deterministic Top-5 and Multi-Query Top-25 BM25 over `2,048`-char chunks on every audit, showing `0%` recall on omitted clauses live. `demoOnly: true` (`400`), `replay_*` IDs (`400`), missing `SUBQ_API_KEY` (`503`), and forged `file_id` or `previous_response_id` requests (`403`) fail closed.

## Primary track and category fit

Per The Contextmaxxing Competition rubric:

| Track | Prize | Fit in ClauseMesh |
| --- | --- | --- |
| **Best Document Intelligence** *(Primary Track)* | `$5,000` (`$2,500` cash + `$2,500` credits) | Uploads up to `300` PDFs/contracts/filings natively via `/v1/files` (`<= 3.8M` tokens) to uncover multi-document contradictions, missing mandatory clauses (`0%` BM25 omission recall), page-pinned citations, redline drafting, and `scripts/clausemesh-cli.mjs`. |
| **Grand Prize** *(Overall)* | `$20,000` (`$10,000` cash + `$10,000` credits) | End-to-end live-only product with interactive Matrix/Heatmap page navigation, dual-model Savant + Snap architecture, formal 14-state budget ledger verification, HKDF IDOR isolation, AgentShield Grade A (`100/100`), and 5 SSR routes. |
| **Most Viral** *(Launch Post)* | `$5,000` (`$2,500` cash + `$2,500` credits) | Clear before/after narrative: why RAG physically gets `0%` recall on absent clauses while Savant links 3-way riders and omitted obligations in one request. |

## Why chunked RAG misses these bugs

Consider an M&A closing folder across 5 interlocking files:

1. **General Cap (`Share Purchase Agreement.md`, Page 8):** Caps Seller aggregate liability at `$12,000,000` for 180 days.
2. **Confidential Override (`Executive Side Letter.md`, Page 2):** Carves out Data Security incidents up to the full `$85,000,000` purchase price, overriding `Section 8.4` while retaining founder ring-buffer scheduler IP (`Section 5.1`) that conflicts with exclusive assignment in `IP Assignment Addendum.md` (`Page 3`).
3. **Extinguishment Trap (`Escrow Instructions.md`, Page 4):** Mandates full escrow release on Day 180 unless pending claim certificates exceed `$15,000,000`, quietly wiping claims below `$15M` that the SPA says are satisfied strictly from Escrow.
4. **Silent Omissions:** No agreement contains a **Key-Man Retention Clawback Schedule** or **Subprocessor Prior Written Consent** clause — leaving zero keywords for BM25 or vector search to retrieve (`0%` omission recall).

## Live screens and audit workflow

<table>
<tr>
<td width="50%"><img src="assets/clausemesh-workbench.png" alt="ClauseMesh /workbench live corpus selector, /v1/files native uploader, reasoning selector, and corpus readiness pane" width="100%"></td>
<td width="50%"><img src="assets/clausemesh-pipeline.png" alt="ClauseMesh /pipeline three-stage live intake, Savant synthesis, Snap verification, and empirical BM25 recall comparison" width="100%"></td>
</tr>
<tr>
<td align="center"><sub><code>/workbench</code> — Curated corpora &amp; <code>/v1/files</code> native upload (up to 300 docs)</sub></td>
<td align="center"><sub><code>/pipeline</code> — Three-stage Savant + Snap flow &amp; BM25 recall comparison</sub></td>
</tr>
<tr>
<td width="50%"><img src="assets/clausemesh-how-it-works.png" alt="ClauseMesh /how-it-works architecture breakdown, failure modes, and budget-state invariants" width="100%"></td>
<td width="50%"><img src="assets/clausemesh-pitch.png" alt="ClauseMesh /pitch 8-slide Mat interactive deck" width="100%"></td>
</tr>
<tr>
<td align="center"><sub><code>/how-it-works</code> — Cross-corpus architecture &amp; formal invariants</sub></td>
<td align="center"><sub><code>/pitch</code> — 8-slide Mat interactive pitch deck</sub></td>
</tr>
</table>

<details>
<summary><b>Mobile Chrome captures (390×844 · 0 broken checks)</b></summary>
<br>

| Mobile Landing (`390×844`) | Mobile Workbench (`390×844`) | Mobile Pitch Deck (`390×844`) |
| :---: | :---: | :---: |
| ![ClauseMesh Landing Mobile](assets/clausemesh-mobile-home.png) | ![ClauseMesh Workbench Mobile](assets/clausemesh-mobile-workbench.png) | ![ClauseMesh Pitch Mobile](assets/clausemesh-mobile-pitch.png) |

</details>

## How anyone can use it

ClauseMesh provides **three live ways to test `subq-savant-1.4` + `/v1/files` + `subq-snap-1.3`**:

1. **Curated multi-document closing rooms (`/workbench`):** Select `Northstar / HelioData M&A Data Room`, `Multi-Region AI Privacy & DPA Corpus`, or `Enterprise Infrastructure MSA, Order Form & SLA`, pick `Low`, `Medium`, or `High` effort, and click **Run live Savant 4M audit** — click any cell in the red/amber **Contradiction Matrix & Omission Heatmap** or any `[Doc · Page N]` pill to open the **Exact Source Pin** passage viewer, inspect `Omissions` / `Why RAG failed` / `Snap radar`, export Markdown, and interrogate via `previous_response_id`.
2. **Upload up to `300` custom PDF/DOCX/MD/TXT files (`/workbench` -> `Upload /v1/files`):** Attach real contracts, filings, or policy documents directly into SubQ `/v1/files` (`input_file` parts inside `/v1/responses`), verify `file_id` ownership handles, and run one unbroken cross-corpus audit within the `3.8M` budget ceiling.
3. **Standalone CLI (`scripts/clausemesh-cli.mjs`):** Run preset audits against your running server (`node scripts/clausemesh-cli.mjs --preset enterprise-vendor-sla`) or upload local files directly to SubQ (`node scripts/clausemesh-cli.mjs --files ./spa.pdf ./sideletter.pdf ./escrow.md --question "Find overrides"`).

## What it does

<table>
<tr>
<th width="50%" align="left">Inside the Document Workbench (<code>/workbench</code>)</th>
<th width="50%" align="left">In SubQ APIs &amp; Formal Verification</th>
</tr>
<tr valign="top">
<td>

- **Audit presets or custom uploads:** Switch cleanly between 3 legal/compliance/SLA corpora and multi-file `/v1/files` intake (1 to `300` instruments, `20 MB`/file ceiling).
- **Navigate conflicts straight to exact pages:** Interactive red/amber Contradiction Matrix & Omission Heatmap + SVG Conflict Graph click straight to the cited `[Page N]` passage viewer.
- **Inspect empirical BM25 blindness:** Side-by-side `Top-5` and `Multi-Query Top-25` BM25 omission recall (`0%`) vs. `Savant 4M Unchunked` (`100%`) plus `subq-snap-1.3` suspicion bars.
- **Interrogate & export:** Ask stateful counsel questions over `previous_response_id` without re-uploading documents and download full Markdown audit briefs (`Export brief`).

</td>
<td>

- **Native multipart intake (`POST /api/files` -> SubQ `/v1/files`):** Validates safe extensions (`.pdf`, `.txt`, `.md`, `.csv`, `.tsv`, `.json`, `.xml`, `.doc`, `.docx`), verifies 5-byte `%PDF-` signature, binds `file_id` with HKDF `ownershipToken`.
- **Fail-closed corpus bounds:** Rejects `> 16 MB` request payloads and `> 13.2M` cumulative chars (`413`) before packing, and enforces integer budget arithmetic in [`budget-state.mjs`](src/lib/budget-state.mjs).
- **Parallel Snap confirmation:** Scores each document independently and confirms contradicted/omitted items via SubQ Snap `/v1/systemone` `noul` probability outputs.
- **Stateless session security:** `httpOnly` HKDF-SHA256 `cm_session` cookie + timing-safe ownership checks isolate every session (`403` on mismatched tokens).

</td>
</tr>
</table>

## How ClauseMesh uses SubQ Savant and Snap

- **SubQ Files (`POST /v1/files`):** Uploads attached client instruments once (`purpose: 'assistants'`) and passes persistent `file_id` references inside `/v1/responses` `input_file` parts alongside unpacked corpus context.
- **SubQ Savant (`subq-savant-1.4` via `POST /v1/responses`):** Reads every document, page marker, and audit checklist item together (`max_output_tokens`: `10,000` on `low`, `16,000` on `medium`/`high`, `290s` timeout, streaming JSON), returning structured `ContradictionEdge[]`, `OmissionGap[]`, `coverageMatrix[]`, and `whyRagFailedDiagnosis` without Snap hint leakage.
- **SubQ Snap (`subq-snap-1.3` via `POST /v1/systemone`):** Executes independent parallel document suspicion radar (`scoreDocumentsWithSnap`) and post-synthesis finding verification (`verifyFindingsWithSnap` via `noul` probability fields).
- **Stateful Counsel Follow-Up (`previous_response_id`):** Continues Q&A directly over the warm cached Savant session (`store: true`) bound to `cm_session` + `ownershipToken`.

## Built with

<p>
  <img src="https://img.shields.io/badge/Next.js-15-000000?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 15">
  <img src="https://img.shields.io/badge/React-19-20232A?style=flat-square&logo=react&logoColor=61DAFB" alt="React 19">
  <img src="https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 5.7">
  <img src="https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS">
  <img src="https://img.shields.io/badge/Vitest-3.2-6E9F18?style=flat-square&logo=vitest&logoColor=white" alt="Vitest">
  <img src="https://img.shields.io/badge/SubQ_API-Savant_1.4_%2B_Snap_1.3-A0B0F4?style=flat-square" alt="SubQ Savant 1.4 and Snap 1.3">
</p>

## Prerequisites

- **Node.js 22+** and **npm 10+**
- A live **SubQ API key** from [console.subq.ai](https://console.subq.ai) (`SUBQ_API_KEY`). ClauseMesh does not serve mocked answers and intentionally returns HTTP `503` without `SUBQ_API_KEY`. *(No `GITHUB_TOKEN` is required or used.)*

## Quick start

```bash
git clone https://github.com/toufiqfarhan0/clausemesh.git
cd clausemesh
cp .env.example .env.local
# Set SUBQ_API_KEY=sk-proj-... and a random SESSION_SECRET in .env.local (never commit .env.local)

npm install
npm run build
npm run start -- -p 3000
```

For hot-reload development, run `npm run dev` and open `http://127.0.0.1:3000`.

| Open | What you get |
| --- | --- |
| `http://127.0.0.1:3000/` | Dusk showcase landing page, 4-stage interactive Tour tabs, and corpus preview |
| `http://127.0.0.1:3000/how-it-works` | Multi-document contradiction & omission anatomy + formal ledger invariants |
| `http://127.0.0.1:3000/pipeline` | Three-stage SubQ pipeline (`intake -> Savant -> Snap`) + BM25 baseline summary |
| `http://127.0.0.1:3000/pitch` | 8-slide Mat interactive pitch deck |
| `http://127.0.0.1:3000/workbench` | Live audit workbench: presets, `/v1/files` upload, clickable Matrix & Heatmap, Exact Source Pin viewer, SVG Conflict Graph, BM25 comparison, Snap radar, and follow-up thread |
| `http://127.0.0.1:3000/api/health` | JSON health probe confirming `liveOnly: true` and `subqConfigured` |

## Verification and live-only guarantees

ClauseMesh checks formal budget invariants, static types, security boundaries, and viewport layout stability via local scripts and CI ([`.github/workflows/checks.yml`](.github/workflows/checks.yml)).

### By the numbers

<table>
<tr>
<td align="center" width="25%"><h2>4M / 3.8M</h2>SubQ Savant window &amp; unbroken corpus pack ceiling (<code>3.4 chars/token</code>)<br><sub><code>budget-state.mjs</code> · up to 300 docs</sub></td>
<td align="center" width="25%"><h2>0% vs 100%</h2>Empirical BM25 Top-5 &amp; Multi-Query Top-25 omission recall vs. Savant<br><sub><code>rag-baseline.ts</code> · deterministic</sub></td>
<td align="center" width="25%"><h2>14 / 34 of 40</h2>exhaustive model states verified &amp; planted ledger mutations killed<br><sub><code>verify/check.mjs</code> · <code>100x verify</code></sub></td>
<td align="center" width="25%"><h2>18 + Live E2E</h2><code>vitest</code> tests (<code>84.74%</code> cov), <code>tsc</code>, ESLint (<code>0</code> errors), AgentShield <code>A (100/100)</code> &amp; Chrome E2E<br><sub>desktop (1440px) &amp; mobile (390px)</sub></td>
</tr>
</table>

### Judge the gate in 90 seconds

| Check | What it proves | Command |
| --- | --- | --- |
| **Strict Types & Lint** | Strict TypeScript (`tsc --noEmit`) + `0` ESLint errors (`2` Next `no-img-element` warnings on `LandingPage.tsx`) | `npm run typecheck && npm run lint` |
| **Unit, API & UI Contracts** | `4` Vitest files (`18` tests, `84.74%` statement/line coverage): budget transitions, corpus packing, BM25 `0%` omission proof, SubQ SSE/parsers, `/api/files` & `300`-doc bounds, HKDF ownership, React UI | `npm test` |
| **Formal Model Check** | Exhaustive BFS verifying `14` reachable states and `14` transitions with `0` violations | `node verify/check.mjs` |
| **Live End-to-End API + CLI** | Against running server: SSR routes, `/api/files` live upload, `403` IDOR guard, live Savant + Snap audit, `previous_response_id` follow-up + CLI preset | `node verify/live-e2e.mjs && node scripts/clausemesh-cli.mjs --preset enterprise-vendor-sla` |
| **Security & Viewport Audit** | ECC AgentShield (`Grade A · 100/100`), HSTS + CSP headers, and live Chrome DevTools inspection across all 5 routes | `npx --yes ecc-agentshield scan --path src` |

### How this meets the Contextmaxxing criteria

- **Use of long context:** A two-page Side Letter (`Page 2`) overriding an SPA cap (`Page 8`) while clashing with an Escrow trigger (`Page 4`), plus absent clauses (`0%` BM25 recall), cannot be caught unless every agreement fits in one call.
- **Technical execution:** Strictly live SubQ execution (`liveOnly: true`), direct `/v1/files` uploads (`%PDF-` header check, extension-safe filename sanitization), `16 MB` / `13.2M`-char DoS caps, HKDF `403` session isolation, HSTS + CSP headers, and `84.74%` test coverage.
- **Usefulness:** Ready for legal counsel, auditors, and procurement teams via 3 realistic bundles, drag-and-drop `/v1/files` uploads up to `300` docs, clickable matrix-to-page navigation, redline drafts, Markdown brief downloads, and CLI runs.
- **Originality:** Pairs one-shot `subq-savant-1.4` synthesis with unbiased `subq-snap-1.3` verification, clickable contradiction/omission heatmaps linked to source pages, and live BM25 failure checks.

### Honesty: limitations

- **Live API key required:** `/api/files`, `/api/audit`, and `/api/followup` return HTTP `503` unless `SUBQ_API_KEY` is configured.
- **Binary PDF/DOCX text indexing in-browser:** While `.pdf` and `.docx` files upload natively to SubQ `/v1/files` (`file_id` passed as `input_file` to Savant), client-side inline text preview (`Exact Source Pin` full-body text highlight) renders extracted text automatically for `.txt`/`.md`/`.csv`/`.json`/`.xml` uploads and displays the Savant quote excerpt + `file_id` reference for opaque binaries; likewise [`scoreDocumentsWithSnap`](src/lib/subq-client.ts) receives text slices for text instruments vs filename/`file_id` metadata for opaque binaries.
- **Stateless session capabilities:** Follow-ups and uploaded `file_id` handles rely on HMAC-signed `cm_session` + `ownershipToken` without a persistent server database; reload clears transient React state.
- **Pre-flight token estimation:** [`estimateTokens`](src/lib/corpus-packer.ts) uses `Math.ceil(chars / 3.4)` prior to submission; post-run cards report exact SubQ billed token metrics.

## How it works

```mermaid
flowchart LR
    U[Counsel / Judge] --> UI[ClauseMesh Multi-Page App]
    UI -->|Curated Corpus or Multipart Upload| FILES[POST /api/files -> SubQ /v1/files]
    UI -->|Preset or Custom Docs up to 300| API[POST /api/audit]
    API --> PACK[corpus-packer + budget-state <= 3.8M]
    API --> RAG[BM25 Top-5 & Multi-Query Top-25]
    PACK -->|Unchunked Bundle + file_ids| SAVANT[SubQ Savant 1.4 /v1/responses]
    PACK -->|Parallel Independent Radar| SNAP[SubQ Snap 1.3 /v1/systemone]
    SAVANT -->|Contradictions + Omissions| SNAPV[verifyFindingsWithSnap]
    SAVANT -->|previous_response_id + ownershipToken| FOLLOW[POST /api/followup]
    SNAPV --> UI
    SNAP --> UI
    RAG --> UI
```

### One live audit turn, measured

```mermaid
sequenceDiagram
    actor User as Reviewer in Chrome (/workbench)
    participant API as Next.js /api/audit
    participant Packer as corpus-packer + budget-state
    participant Snap as SubQ Snap 1.3 (/v1/systemone)
    participant Savant as SubQ Savant 1.4 (/v1/responses)
    User->>API: POST /api/audit { mode: "preset", presetId: "ma-acquisition-room" }
    API->>Packer: packCorpusContext(corpus, question) <= 3,800,000 tokens
    par Zero-Leakage 1-Shot Savant & Parallel Snap Radar
        API->>Savant: subq-savant-1.4 /v1/responses (store: true, json_object)
    and
        API->>Snap: scoreDocumentsWithSnap (subq-snap-1.3 /v1/systemone)
    end
    Savant-->>API: cm_9ccffeff · 1,495 input tok · 96.44s · 3 contradictions + 3 omissions
    API->>Snap: verifyFindingsWithSnap -> confirmed 98% / 100% / 51%
    API-->>User: LiveAuditResult (0% BM25 omission recall + Heatmap + Exact Page Viewer)
    User->>Savant: POST /api/followup (cm_session + ownershipToken + previous_response_id)
    Savant-->>User: Exact citation answer (Executive Side Letter p.2 Section 3.2) in 26s
```

*Observed live in Google Chrome DevTools + `verify/live-e2e.mjs` + `clausemesh-cli.mjs` against `http://127.0.0.1:3001`: Chrome `ma-acquisition-room` completed in `96.44s` (`1,495` input tok, `0%` BM25 omission recall, `3` contradictions, `3` omissions, `26s` chained follow-up); CLI `enterprise-vendor-sla` (`cm_191a203b`) completed with `876` input tok, `3` contradictions, `3` omissions, `bm25OmissionRecall: 0`; `/api/files` returned live `file_01a27fbd53c57b65a108e2a5cc07a71f`.*

### Source & invariant map

| Surface / Invariant | What it enforces | Exact source |
| --- | --- | --- |
| **Corpus budget state machine** | Integer-only bounds `(0, 3_800_000]`, overflow refusal, immutable transitions, `sealBudget` | [`budget-state.mjs`](src/lib/budget-state.mjs) |
| **Exhaustive model checker** | Checks all `14` reachable states and `14` transitions (`0` violations) | [`check.mjs`](verify/check.mjs) |
| **Zero-chunking corpus packer** | Packs checklists, document metadata, native `file_id` markers & full content (`3.4 chars/token`) | [`corpus-packer.ts`](src/lib/corpus-packer.ts) |
| **Empirical BM25 RAG comparator** | Deterministic Top-5 and Multi-Query Top-25 across `2,048`-char document chunks | [`rag-baseline.ts`](src/lib/rag-baseline.ts) |
| **Native `/v1/files` & Savant/Snap client** | SubQ `/v1/files`, `/v1/responses`, `/v1/systemone`, SSE stream error classification | [`subq-client.ts`](src/lib/subq-client.ts) · [`subq-parsers.ts`](src/lib/subq-parsers.ts) |
| **Stateless HMAC API & CLI** | HKDF `cm_session` + `ownershipToken` IDOR guard, `16 MB`/`13.2M`-char caps, `300`-doc custom intake, CLI | [`files/route.ts`](src/app/api/files/route.ts) · [`audit/route.ts`](src/app/api/audit/route.ts) · [`followup/route.ts`](src/app/api/followup/route.ts) · [`session-auth.ts`](src/lib/session-auth.ts) · [`clausemesh-cli.mjs`](scripts/clausemesh-cli.mjs) |

## HTTP API and routes

| Method | Path | Behavior |
| --- | --- | --- |
| `GET` | `/api/health` | Returns `{ ok: true, subqConfigured, liveOnly: true, defaultModels: { savant: "subq-savant-1.4", snap: "subq-snap-1.3" } }` |
| `GET` | `/api/presets` | Lists all `3` curated legal/compliance/SLA corpora |
| `POST` | `/api/files` | Validates safe extension/size (`<= 20 MB`) & `%PDF-` header, uploads to SubQ `/v1/files`, returns `{ fileId, fileOwnershipToken, extractedText }` (`503` without key) |
| `POST` | `/api/audit` | Audits curated presets or `1–300` uploaded instruments live (`<= 16 MB` body / `<= 13.2M` chars / `<= 3.8M` packed tokens), rejects `demoOnly: true` / `replay_*` (`400`), forged `nativeFileId` (`403`), missing key (`503`) |
| `POST` | `/api/followup` | Chained `previous_response_id` interrogation (`maxDuration = 180`), rejects missing/forged session or `ownershipToken` (`403`) |

## Curated benchmark corpora

| Corpus ID | Domain | Files / Pages | BM25 Omission Recall |
| --- | --- | ---: | ---: |
| `ma-acquisition-room` | M&A Corporate Due Diligence | `5` / `35` | `0%` |
| `gdpr-ai-compliance` | Regulatory & Compliance Audit | `4` / `28` | `0%` |
| `enterprise-vendor-sla` | Commercial Procurement Audit | `3` / `23` | `0%` |

## Configuration

Copy [`.env.example`](.env.example) to `.env.local`. Never commit `.env.local`.

| Variable | Default | Purpose |
| --- | --- | --- |
| `SUBQ_API_KEY` | *(required)* | Server-side SubQ API key from [console.subq.ai](https://console.subq.ai) |
| `SUBQ_BASE_URL` | `https://api.subq.ai/v1` | SubQ REST endpoint |
| `SESSION_SECRET` | *(recommended)* | Dedicated secret for stateless HKDF `cm_session` & `ownershipToken` signing (`>= 16` chars) |
| `CLAUSEMESH_URL` | `http://127.0.0.1:3000` | Target URL used by `verify/live-e2e.mjs` and CLI `--preset` mode |

## Deploy to Vercel (Free Hobby Plan)

ClauseMesh runs on **Vercel Hobby (`$0/month`)** with Fluid Compute `maxDuration = 300` on `/api/audit` and `180` on `/api/followup` (`60` on `/api/files`):

1. Push to a public GitHub repository (never commit `.env.local`).
2. Import the repository in [vercel.com](https://vercel.com) -> **Add New Project** (Next.js preset, Node.js `>=20`).
3. Add **Environment Variables**: `SUBQ_API_KEY`, `SUBQ_BASE_URL` (`https://api.subq.ai/v1`), and a generated `SESSION_SECRET`. *(Do NOT add `GITHUB_TOKEN`; ClauseMesh does not call GitHub.)*
4. Click **Deploy** (enable Fluid Compute under Project Settings -> Functions for `300s` headroom).

## Repository layout

```text
src/
  app/
    page.tsx                  Dusk landing showcase (/)
    how-it-works/page.tsx     Cross-corpus architecture & formal guarantees (/how-it-works)
    pipeline/page.tsx         Pipeline breakdown & BM25 comparison (/pipeline)
    pitch/page.tsx            8-slide Neo-Grid Bold interactive deck (/pitch)
    workbench/page.tsx        Interactive document audit workbench (/workbench)
    api/                      /api/health, /api/presets, /api/files, /api/audit, /api/followup
    globals.css               Hallmark Dusk & Neo-Grid tokens
  components/                 LandingPage, WorkbenchClient, PitchDeckClient, ContradictionGraphSvg, Navbar, Footer
  lib/                        budget-state.mjs, corpora.ts, corpus-packer.ts, preset-view-data.ts, rag-baseline.ts, session-auth.ts, subq-client.ts, subq-parsers.ts
  types/                      ClauseMesh TypeScript contracts
scripts/clausemesh-cli.mjs    Standalone CLI supporting local file /v1/files audits & preset triggers
tests/                        Vitest core, API route guard, and React UI test suites
verify/                       check.mjs (14-state BFS), live-e2e.mjs, ledger.tsv, history.tsv, red/, mutation/
assets/                       Verified desktop (1440x900) and mobile (390x844) Chrome screenshots
.github/workflows/checks.yml  CI pipeline (typecheck, lint, test, check.mjs, build)
```

---

<p align="center">
  Built for <b>The Contextmaxxing Competition</b> on <a href="https://subq.ai">SubQ Savant 1.4 &amp; SubQ Snap 1.3</a> · <a href="LICENSE">MIT License</a><br>
  <sub><b>ClauseMesh</b>: every contradiction and absence cited cleanly across unbroken closing corpora.</sub>
</p>
