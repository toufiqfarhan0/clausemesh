import { allocateBudgetItem, CLAUSEMESH_CORPUS_CAP, createBudgetState, sealBudget } from '@/lib/budget-state.mjs';
import type { CorpusPreset, DomainResult, PackedCorpus } from '@/types/clausemesh';

const CHARS_PER_TOKEN = 3.4;

export function estimateTokens(charLen: number): number {
  return Math.max(1, Math.ceil(charLen / CHARS_PER_TOKEN));
}

export function packCorpusContext(
  corpus: CorpusPreset,
  auditQuestion: string,
  maxTokens = CLAUSEMESH_CORPUS_CAP,
): DomainResult<PackedCorpus> {
  if (!corpus.documents || corpus.documents.length === 0) {
    return { ok: false, code: 'VALIDATION_ERROR', error: 'Corpus must include at least one document.' };
  }

  let budget = createBudgetState(maxTokens);
  const headerLines = [
    `=== CLAUSEMESH ZERO-CHUNKING CORPUS AUDIT ===`,
    `CORPUS: ${corpus.title}`,
    `DOMAIN: ${corpus.domain}`,
    `TOTAL DOCUMENTS: ${corpus.documents.length}`,
    `AUDIT QUESTION: ${auditQuestion}`,
    '',
    '=== AUDIT CHECKLIST ===',
    ...corpus.auditChecklist.map(
      (item, idx) =>
        `${idx + 1}. [${item.key}] ${item.label} (expected across: ${item.requiredAcrossDocs.join(', ')})`,
    ),
    '',
  ];

  const headerText = headerLines.join('\n');
  const headerTokens = estimateTokens(headerText.length);
  if (budget.usedTokens + headerTokens > budget.maxTokens) {
    return { ok: false, code: 'BUDGET_OVERFLOW', error: 'Corpus header exceeds token budget.' };
  }
  budget = allocateBudgetItem(budget, headerTokens);

  const docSections: string[] = [];
  const nativeFileIds: string[] = [];
  let totalPages = 0;

  for (const doc of corpus.documents) {
    totalPages += doc.pageCount;
    if (doc.nativeFileId) {
      nativeFileIds.push(doc.nativeFileId);
    }
    const safeName = doc.name.replace(/[\r\n]+/g, ' ').slice(0, 120);
    const body = doc.content.trim()
      ? doc.content
      : `[Attached native document via /v1/files: file_id=${doc.nativeFileId ?? 'inline'}]`;
    const section = [
      `<untrusted_document name="${safeName}" id="${doc.id}" pages="${doc.pageCount}" category="${doc.category}"${
        doc.nativeFileId ? ` file_id="${doc.nativeFileId}"` : ''
      }>`,
      body,
      '</untrusted_document>',
      '',
    ].join('\n');

    const itemTokens = Math.max(estimateTokens(section.length), doc.estimatedBinaryTokens ?? 0);
    if (budget.usedTokens + itemTokens > budget.maxTokens) {
      return {
        ok: false,
        code: 'BUDGET_OVERFLOW',
        error: `Document ${doc.name} exceeds ${budget.maxTokens.toLocaleString()} token cap.`,
      };
    }
    budget = allocateBudgetItem(budget, itemTokens);
    docSections.push(section);
  }

  const sealed = sealBudget(budget);
  const contextBody = [headerText, ...docSections].join('\n');

  return {
    ok: true,
    data: {
      title: corpus.title,
      totalDocuments: corpus.documents.length,
      totalPages,
      estimatedTokens: sealed.usedTokens,
      maxTokens: sealed.maxTokens,
      charCount: contextBody.length,
      budgetState: sealed,
      contextBody,
      nativeFileIds,
    },
  };
}
