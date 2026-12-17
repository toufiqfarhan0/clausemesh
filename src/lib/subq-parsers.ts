import type {
  ClauseCoverageRow,
  ContradictionEdge,
  DomainResult,
  OmissionGap,
  SavantClauseAnalysis,
  SavantUsageMetrics,
} from '@/types/clausemesh';

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isString(v: unknown): v is string {
  return typeof v === 'string';
}

function isNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

export function clampUnit(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

function unwrapJson(raw: string): string {
  const trimmed = raw.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  if (fenced?.[1]) return fenced[1].trim();
  return trimmed;
}

function normalizeSeverity(raw: unknown): 'critical' | 'high' | 'medium' {
  if (raw === 'critical' || raw === 'high' || raw === 'medium') return raw;
  return 'high';
}

function parseContradiction(v: unknown, idx: number): ContradictionEdge | null {
  if (!isRecord(v)) return null;
  if (!isString(v.title) || !isString(v.docA) || !isString(v.docB) || !isString(v.mechanism)) {
    return null;
  }
  return {
    id: isString(v.id) && v.id.trim() ? v.id : `c-${idx + 1}`,
    title: v.title,
    severity: normalizeSeverity(v.severity),
    docA: v.docA,
    pageA: isString(v.pageA) ? v.pageA : 'p. 1',
    quoteA: isString(v.quoteA) ? v.quoteA : '',
    docB: v.docB,
    pageB: isString(v.pageB) ? v.pageB : 'p. 1',
    quoteB: isString(v.quoteB) ? v.quoteB : '',
    docC: isString(v.docC) ? v.docC : undefined,
    pageC: isString(v.pageC) ? v.pageC : undefined,
    quoteC: isString(v.quoteC) ? v.quoteC : undefined,
    mechanism: v.mechanism,
  };
}

function parseOmission(v: unknown, idx: number): OmissionGap | null {
  if (!isRecord(v)) return null;
  if (!isString(v.requiredClause) || !isString(v.riskSummary)) {
    return null;
  }
  return {
    id: isString(v.id) && v.id.trim() ? v.id : `o-${idx + 1}`,
    requiredClause: v.requiredClause,
    severity: normalizeSeverity(v.severity),
    presentInDocs: Array.isArray(v.presentInDocs) ? v.presentInDocs.filter(isString) : [],
    missingFromDocs: Array.isArray(v.missingFromDocs) ? v.missingFromDocs.filter(isString) : [],
    riskSummary: v.riskSummary,
    whyRagMissed: isString(v.whyRagMissed)
      ? v.whyRagMissed
      : 'Absent clauses contain zero matching terms for chunked Top-K keyword retrieval.',
    suggestedRedline: isString(v.suggestedRedline) ? v.suggestedRedline : '',
  };
}

function parseCoverageRow(v: unknown): ClauseCoverageRow | null {
  if (!isRecord(v) || !isString(v.docName)) return null;
  const status =
    v.status === 'conflict' || v.status === 'omission' || v.status === 'clean' ? v.status : 'conflict';
  return {
    docName: v.docName,
    pageCount: isNumber(v.pageCount) ? v.pageCount : 1,
    status,
    findingsCount: isNumber(v.findingsCount) ? v.findingsCount : 1,
    summary: isString(v.summary) ? v.summary : '',
  };
}

export function parseSavantClauseAnalysisJson(rawJson: string): DomainResult<SavantClauseAnalysis> {
  const cleaned = unwrapJson(rawJson);
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        parsed = JSON.parse(cleaned.slice(start, end + 1));
      } catch (innerErr) {
        return {
          ok: false,
          code: 'PARSE_ERROR',
          error: `Savant analysis returned invalid JSON: ${(innerErr as Error).message}`,
        };
      }
    } else {
      return { ok: false, code: 'PARSE_ERROR', error: 'Savant analysis response contained no JSON object.' };
    }
  }

  if (!isRecord(parsed)) {
    return { ok: false, code: 'PARSE_ERROR', error: 'Savant payload root must be an object.' };
  }

  const executiveVerdict = isString(parsed.executiveVerdict) ? parsed.executiveVerdict : '';
  const coreTension = isString(parsed.coreTension) ? parsed.coreTension : executiveVerdict;
  const whyRagFailedDiagnosis = isString(parsed.whyRagFailedDiagnosis)
    ? parsed.whyRagFailedDiagnosis
    : 'Chunked retrieval drops non-overlapping riders and cannot detect missing clauses.';

  const contradictions = Array.isArray(parsed.contradictions)
    ? parsed.contradictions.map(parseContradiction).filter((x): x is ContradictionEdge => x !== null)
    : [];

  const omissions = Array.isArray(parsed.omissions)
    ? parsed.omissions.map(parseOmission).filter((x): x is OmissionGap => x !== null)
    : [];

  const coverageMatrix = Array.isArray(parsed.coverageMatrix)
    ? parsed.coverageMatrix.map(parseCoverageRow).filter((x): x is ClauseCoverageRow => x !== null)
    : [];

  if (!executiveVerdict && contradictions.length === 0 && omissions.length === 0) {
    return { ok: false, code: 'PARSE_ERROR', error: 'Savant analysis lacked verdict, contradictions, or omissions.' };
  }

  return {
    ok: true,
    data: {
      executiveVerdict: executiveVerdict || 'Cross-corpus contradiction & omission audit completed.',
      coreTension,
      contradictions,
      omissions,
      coverageMatrix,
      whyRagFailedDiagnosis,
    },
  };
}

export function extractSubqResponseParts(
  payload: unknown,
  nativeFilesAttached = 0,
): {
  id: string;
  conversationId: string;
  outputText: string;
  usage: SavantUsageMetrics;
} | null {
  if (!isRecord(payload) || !isString(payload.id)) return null;

  let outputText = '';
  if (isString(payload.output_text)) {
    outputText = payload.output_text;
  } else if (Array.isArray(payload.output)) {
    const chunks: string[] = [];
    for (const item of payload.output) {
      if (!isRecord(item) || item.type !== 'message' || !Array.isArray(item.content)) continue;
      for (const part of item.content) {
        if (isRecord(part) && isString(part.text)) chunks.push(part.text);
      }
    }
    outputText = chunks.join('\n').trim();
  }
  if (!outputText) return null;

  const u = isRecord(payload.usage) ? payload.usage : {};
  const inputTokens = isNumber(u.input_tokens) ? u.input_tokens : 0;
  const outputTokens = isNumber(u.output_tokens) ? u.output_tokens : 0;
  const reasoningTokens = isRecord(u.output_tokens_details) && isNumber(u.output_tokens_details.reasoning_tokens)
    ? u.output_tokens_details.reasoning_tokens
    : 0;
  const cachedTokens = isRecord(u.input_tokens_details) && isNumber(u.input_tokens_details.cached_tokens)
    ? u.input_tokens_details.cached_tokens
    : 0;
  const totalTokens = isNumber(u.total_tokens) ? u.total_tokens : inputTokens + outputTokens;

  // SubQ Savant public pricing: $0.10 / 1M input (cached discounted 90%), $0.50 / 1M output
  const uncachedTokens = Math.max(0, inputTokens - cachedTokens);
  const inputCost = (uncachedTokens * 0.1 + cachedTokens * 0.01) / 1_000_000;
  const outputCost = (outputTokens * 0.5) / 1_000_000;
  const uncachedFullCost = (inputTokens * 0.1 + outputTokens * 0.5) / 1_000_000;
  const actualCost = inputCost + outputCost;
  const savingsPct = uncachedFullCost > 0 && cachedTokens > 0
    ? Math.round(((uncachedFullCost - actualCost) / uncachedFullCost) * 100)
    : 0;

  return {
    id: payload.id,
    conversationId: isRecord(payload.conversation) && isString(payload.conversation.id) ? payload.conversation.id : '',
    outputText,
    usage: {
      inputTokens,
      outputTokens,
      reasoningTokens,
      cachedTokens,
      totalTokens,
      latencyMs: 0,
      estimatedCostUsd: Number(actualCost.toFixed(6)),
      savingsVsUnCachedPct: savingsPct,
      nativeFilesAttached,
    },
  };
}

export function tryExtractSnapProbability(payload: unknown, questionKey: string): number | null {
  if (!isRecord(payload)) return null;
  const answers = payload.answers;
  if (!isRecord(answers)) return null;
  const entry = answers[questionKey];
  if (!isRecord(entry)) return null;
  if (isNumber(entry.noul)) return clampUnit(entry.noul);
  if (isNumber(entry.prob_yes)) return clampUnit(entry.prob_yes);
  if (isNumber(entry.probability)) return clampUnit(entry.probability);
  if (typeof entry.answer === 'boolean') return entry.answer ? 0.9 : 0.1;
  return null;
}
