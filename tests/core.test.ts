import { describe, expect, it } from 'vitest';
import {
  allocateBudgetItem,
  CLAUSEMESH_CORPUS_CAP,
  createBudgetState,
  SAVANT_WINDOW_LIMIT,
  sealBudget,
} from '@/lib/budget-state.mjs';
import { CORPUS_PRESETS, getCorpusPresetById } from '@/lib/corpora';
import { packCorpusContext } from '@/lib/corpus-packer';
import { runCorpusRagBaseline } from '@/lib/rag-baseline';
import {
  createOwnershipToken,
  createSignedSession,
  verifyOwnershipToken,
  verifySignedSessionCookie,
} from '@/lib/session-auth';
import {
  extractSubqResponseParts,
  parseSavantClauseAnalysisJson,
  tryExtractSnapProbability,
} from '@/lib/subq-parsers';

describe('ClauseMesh formal budget-state ledger', () => {
  it('enforces valid ceiling and monotone state transitions', () => {
    expect(SAVANT_WINDOW_LIMIT).toBe(4_000_000);
    expect(CLAUSEMESH_CORPUS_CAP).toBe(3_800_000);

    let s = createBudgetState(CLAUSEMESH_CORPUS_CAP);
    expect(s.status).toBe('open');
    s = allocateBudgetItem(s, 1000);
    expect(s.usedTokens).toBe(1000);
    expect(s.acceptedItems).toBe(1);
    const full = allocateBudgetItem(s, CLAUSEMESH_CORPUS_CAP - 1000);
    expect(full.status).toBe('full');
    expect(() => allocateBudgetItem(full, 1)).toThrow();
    const sealed = sealBudget(full);
    expect(sealed.status).toBe('sealed');
    expect(() => sealBudget(sealed)).toThrow();
  });

  it('rejects overflow or invalid caps cleanly', () => {
    expect(() => createBudgetState(0)).toThrow();
    expect(() => createBudgetState(SAVANT_WINDOW_LIMIT + 1)).toThrow();
    const s = createBudgetState(500);
    expect(() => allocateBudgetItem(s, 0)).toThrow();
    expect(() => allocateBudgetItem(s, 501)).toThrow();
  });
});

describe('ClauseMesh corpus packing & empirical RAG baseline', () => {
  it('packs all curated corpora safely inside the 3.8M cap', () => {
    for (const preset of CORPUS_PRESETS) {
      const packed = packCorpusContext(preset, preset.defaultQuestion);
      expect(packed.ok).toBe(true);
      if (packed.ok) {
        expect(packed.data.budgetState.status).toBe('sealed');
        expect(packed.data.estimatedTokens).toBeLessThanOrEqual(CLAUSEMESH_CORPUS_CAP);
        expect(packed.data.contextBody).toContain(preset.documents[0]!.name);
      }
    }
  });

  it('proves chunked BM25 RAG gets 0% recall on omitted clauses', () => {
    const preset = getCorpusPresetById('ma-acquisition-room')!;
    const rag = runCorpusRagBaseline(preset, preset.defaultQuestion, 5);
    expect(rag.omissionRecall).toBe(0);
    expect(rag.multiQueryTop25.omissionRecall).toBe(0);
    expect(rag.totalChunks).toBeGreaterThanOrEqual(preset.documents.length);
  });
});

describe('SubQ response & Snap probability parsers + HKDF session auth', () => {
  it('parses structured Savant JSON inside fenced blocks cleanly', () => {
    const raw = '```json\n{"executiveVerdict":"Indemnity conflict","coreTension":"Cap waived vs day-180 wipeout","contradictions":[{"id":"c1","title":"SPA vs Escrow","severity":"critical","docA":"Share Purchase Agreement.md","pageA":"Page 8","quoteA":"$12M cap","docB":"Escrow Instructions.md","pageB":"Page 4","quoteB":"$15M threshold","mechanism":"Extinguished prematurely"}],"omissions":[{"id":"o1","requiredClause":"Key-Man Clawback","severity":"high","presentInDocs":[],"missingFromDocs":["Share Purchase Agreement.md"],"riskSummary":"Founders can depart post-close","whyRagMissed":"Zero matching tokens","suggestedRedline":"Add 24-month clawback"}],"coverageMatrix":[],"whyRagFailedDiagnosis":"No keywords"}\n```';
    const parsed = parseSavantClauseAnalysisJson(raw);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.data.contradictions).toHaveLength(1);
      expect(parsed.data.omissions).toHaveLength(1);
    }
  });

  it('extracts SubQ response token metrics & cached cost savings', () => {
    const parts = extractSubqResponseParts(
      {
        id: 'resp_1234567890',
        output_text: '{"ok":true}',
        usage: {
          input_tokens: 100000,
          output_tokens: 1500,
          input_tokens_details: { cached_tokens: 80000 },
          output_tokens_details: { reasoning_tokens: 400 },
        },
      },
      2,
    );
    expect(parts).not.toBeNull();
    expect(parts?.usage.nativeFilesAttached).toBe(2);
    expect(parts?.usage.savingsVsUnCachedPct).toBeGreaterThan(50);
  });

  it('extracts Snap probabilities and enforces HKDF ownership tokens', () => {
    expect(
      tryExtractSnapProbability({ answers: { valid_conflict: { prob_yes: 0.88 } } }, 'valid_conflict'),
    ).toBe(0.88);

    const s1 = createSignedSession();
    const s2 = createSignedSession();
    expect(verifySignedSessionCookie(s1.cookieValue)).toBe(s1.sessionId);
    expect(verifySignedSessionCookie('tampered.cookie')).toBeNull();

    const tok = createOwnershipToken('resp_abcdef123456', s1.sessionId);
    expect(verifyOwnershipToken(tok, 'resp_abcdef123456', s1.sessionId)).toBe(true);
    expect(verifyOwnershipToken(tok, 'resp_abcdef123456', s2.sessionId)).toBe(false);
  });
});
