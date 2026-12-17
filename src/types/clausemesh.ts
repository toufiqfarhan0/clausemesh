export type DocumentCategory =
  | 'spa'
  | 'side-letter'
  | 'disclosure'
  | 'policy'
  | 'addendum'
  | 'sla'
  | 'schedule'
  | 'uploaded';

export interface CorpusDocument {
  id: string;
  name: string;
  category: DocumentCategory;
  pageCount: number;
  charCount: number;
  content: string;
  sha256Short: string;
  expectedConflictIds?: string[];
  expectedOmissionIds?: string[];
  nativeFileId?: string;
  mimeType?: string;
  estimatedBinaryTokens?: number;
}

export interface AuditChecklistItem {
  key: string;
  label: string;
  requiredAcrossDocs: string[];
  queryHint: string;
}

export interface CorpusPreset {
  id: string;
  title: string;
  domain: string;
  summary: string;
  defaultQuestion: string;
  documents: CorpusDocument[];
  auditChecklist: AuditChecklistItem[];
}

export interface ContradictionEdge {
  id: string;
  title: string;
  severity: 'critical' | 'high' | 'medium';
  docA: string;
  pageA: string;
  quoteA: string;
  docB: string;
  pageB: string;
  quoteB: string;
  docC?: string;
  pageC?: string;
  quoteC?: string;
  mechanism: string;
  snapProbability?: number;
  snapVerified?: boolean;
}

export interface OmissionGap {
  id: string;
  requiredClause: string;
  severity: 'critical' | 'high' | 'medium';
  presentInDocs: string[];
  missingFromDocs: string[];
  riskSummary: string;
  whyRagMissed: string;
  suggestedRedline: string;
  snapProbability?: number;
  snapVerified?: boolean;
}

export interface ClauseCoverageRow {
  docName: string;
  pageCount: number;
  status: 'conflict' | 'omission' | 'clean';
  findingsCount: number;
  summary: string;
}

export interface SavantClauseAnalysis {
  executiveVerdict: string;
  coreTension: string;
  contradictions: ContradictionEdge[];
  omissions: OmissionGap[];
  coverageMatrix: ClauseCoverageRow[];
  whyRagFailedDiagnosis: string;
}

export interface SnapClauseScore {
  docId: string;
  docName: string;
  suspicion: number;
  rationale: string;
}

export interface RagChunkHit {
  id: string;
  docName: string;
  score: number;
  snippet: string;
  touchesTargetDoc: boolean;
}

export interface RagAuditBaseline {
  chunkCharSize: number;
  topK: number;
  totalChunks: number;
  contradictionRecall: number;
  omissionRecall: number;
  overallRecall: number;
  retrievedChunks: RagChunkHit[];
  multiQueryTop25: {
    topK: number;
    overallRecall: number;
    omissionRecall: number;
    contradictionRecall: number;
  };
  whyRagMissed: string;
}

export interface SavantUsageMetrics {
  inputTokens: number;
  outputTokens: number;
  reasoningTokens: number;
  cachedTokens: number;
  totalTokens: number;
  latencyMs: number;
  estimatedCostUsd: number;
  savingsVsUnCachedPct: number;
  nativeFilesAttached: number;
}

export interface FollowUpAnswer {
  question: string;
  answer: string;
  responseId: string;
  usage: SavantUsageMetrics;
}

export interface PackedCorpus {
  title: string;
  totalDocuments: number;
  totalPages: number;
  estimatedTokens: number;
  maxTokens: number;
  charCount: number;
  budgetState: {
    maxTokens: number;
    usedTokens: number;
    status: 'open' | 'full' | 'sealed';
    acceptedItems: number;
  };
  contextBody: string;
  nativeFileIds: string[];
}

export interface LiveAuditResult {
  runId: string;
  mode: 'live-subq';
  corpusTitle: string;
  responseId: string;
  conversationId: string;
  ownershipToken: string;
  packed: Omit<PackedCorpus, 'contextBody'>;
  analysis: SavantClauseAnalysis;
  snapScores: SnapClauseScore[];
  ragBaseline: RagAuditBaseline;
  usage: SavantUsageMetrics;
  followUps: FollowUpAnswer[];
  snapWarnings?: string[];
}

export type DomainResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: 'VALIDATION_ERROR' | 'API_ERROR' | 'PARSE_ERROR' | 'BUDGET_OVERFLOW'; error: string };
