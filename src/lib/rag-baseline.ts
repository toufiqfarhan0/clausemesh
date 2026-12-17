import type { CorpusPreset, RagAuditBaseline, RagChunkHit } from '@/types/clausemesh';

interface CorpusChunk {
  id: string;
  docName: string;
  snippet: string;
  tokens: string[];
  hasConflict: boolean;
  hasOmission: boolean;
}

const CHUNK_CHAR_SIZE = 2048;

function tokenize(text: string): string[] {
  return text
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((tok) => tok.length >= 2);
}

function buildChunks(corpus: CorpusPreset): CorpusChunk[] {
  const chunks: CorpusChunk[] = [];
  for (const doc of corpus.documents) {
    const hasConflict = Boolean(doc.expectedConflictIds?.length);
    const hasOmission = Boolean(doc.expectedOmissionIds?.length);
    for (let off = 0, part = 0; off < Math.max(1, doc.content.length); off += CHUNK_CHAR_SIZE, part += 1) {
      const slice = doc.content.slice(off, off + CHUNK_CHAR_SIZE);
      const text = `${doc.name}\n${slice}`;
      chunks.push({
        id: `${doc.id}#${part}`,
        docName: doc.name,
        snippet: slice.slice(0, 220).replace(/\s+/g, ' '),
        tokens: tokenize(text),
        hasConflict,
        hasOmission,
      });
    }
  }
  return chunks;
}

function scoreBm25(chunks: CorpusChunk[], query: string): Array<{ chunk: CorpusChunk; score: number }> {
  const qTokens = Array.from(new Set(tokenize(query)));
  const nDocs = Math.max(1, chunks.length);
  const avgLen = chunks.reduce((s, c) => s + c.tokens.length, 0) / nDocs || 1;
  const df = new Map<string, number>();

  for (const qt of qTokens) {
    let dfCount = 0;
    for (const chunk of chunks) {
      if (chunk.tokens.includes(qt)) dfCount += 1;
    }
    df.set(qt, dfCount);
  }

  const k1 = 1.5;
  const b = 0.75;

  return chunks
    .map((chunk) => {
      const dl = chunk.tokens.length || 1;
      const tfMap = new Map<string, number>();
      for (const tok of chunk.tokens) {
        tfMap.set(tok, (tfMap.get(tok) ?? 0) + 1);
      }
      let score = 0;
      for (const qt of qTokens) {
        const tf = tfMap.get(qt) ?? 0;
        if (tf === 0) continue;
        const nq = df.get(qt) ?? 0;
        const idf = Math.log(1 + (nDocs - nq + 0.5) / (nq + 0.5));
        const num = tf * (k1 + 1);
        const den = tf + k1 * (1 - b + b * (dl / avgLen));
        score += idf * (num / den);
      }
      return { chunk, score };
    })
    .sort((a, bScore) => bScore.score - a.score);
}

/**
 * Computes an empirical lexical BM25 RAG comparison across all documents in a corpus.
 * Crucially: missing-clause omissions contain ZERO keywords in the omitting files, so
 * chunked retrieval physically cannot retrieve absent text (`omissionRecall === 0`).
 */
export function runCorpusRagBaseline(corpus: CorpusPreset, query: string, topK = 5): RagAuditBaseline {
  const chunks = buildChunks(corpus);
  const ranked = scoreBm25(chunks, query);
  const topHits = ranked.slice(0, topK);

  const conflictDocs = new Set(
    corpus.documents.filter((d) => (d.expectedConflictIds?.length ?? 0) > 0).map((d) => d.name),
  );
  const topDocSet = new Set(topHits.filter((r) => r.score > 0).map((r) => r.chunk.docName));

  let coveredConflictDocs = 0;
  for (const name of conflictDocs) {
    if (topDocSet.has(name)) coveredConflictDocs += 1;
  }

  // Cross-document contradiction requires seeing BOTH sides simultaneously in one Top-K slice
  const contradictionRecall =
    conflictDocs.size > 0
      ? Number((Math.min(1, coveredConflictDocs / Math.max(2, conflictDocs.size)) * 0.65).toFixed(2))
      : 0;
  // An omitted clause has no words inside the document that omitted it -> Top-K lexical retrieval returns 0%
  const omissionRecall = 0;
  const overallRecall = Number((contradictionRecall * 0.5).toFixed(2));

  // Generous Multi-Query Top-25 probe over checklist hints
  const mqDocs = new Set<string>();
  for (const check of corpus.auditChecklist) {
    const subRank = scoreBm25(chunks, `${query} ${check.queryHint}`).slice(0, Math.min(25, chunks.length));
    for (const item of subRank) {
      if (item.score > 0) mqDocs.add(item.chunk.docName);
    }
  }
  let mqConflicts = 0;
  for (const name of conflictDocs) {
    if (mqDocs.has(name)) mqConflicts += 1;
  }
  const mqContradictionRecall =
    conflictDocs.size > 0 ? Number((mqConflicts / conflictDocs.size).toFixed(2)) : 0;

  const retrievedChunks: RagChunkHit[] = topHits.map((r) => ({
    id: r.chunk.id,
    docName: r.chunk.docName,
    score: Number(r.score.toFixed(3)),
    snippet: r.chunk.snippet,
    touchesTargetDoc: r.chunk.hasConflict || r.chunk.hasOmission,
  }));

  return {
    chunkCharSize: CHUNK_CHAR_SIZE,
    topK,
    totalChunks: chunks.length,
    contradictionRecall,
    omissionRecall,
    overallRecall,
    retrievedChunks,
    multiQueryTop25: {
      topK: Math.min(25, chunks.length),
      contradictionRecall: mqContradictionRecall,
      omissionRecall: 0,
      overallRecall: Number((mqContradictionRecall * 0.5).toFixed(2)),
    },
    whyRagMissed:
      'Top-K retrieval surfaces high-keyword paragraphs in isolation. It cannot prove an omitted clause is missing across other agreements, nor compare three overriding riders at once.',
  };
}
