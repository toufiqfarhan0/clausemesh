import { CORPUS_PRESETS } from './corpora';
import { packCorpusContext } from './corpus-packer';
import { runCorpusRagBaseline } from './rag-baseline';
import type { CorpusPreset, RagAuditBaseline } from '@/types/clausemesh';

export interface LiveCorpusSpec {
  preset: CorpusPreset;
  packedTokens: number;
  maxTokens: number;
  totalPages: number;
  ragBaseline: RagAuditBaseline;
}

export function buildLiveCorpusSpecs(): LiveCorpusSpec[] {
  return CORPUS_PRESETS.map((preset) => {
    const packed = packCorpusContext(preset, preset.defaultQuestion);
    const rag = runCorpusRagBaseline(preset, preset.defaultQuestion, 5);
    return {
      preset,
      packedTokens: packed.ok ? packed.data.estimatedTokens : 0,
      maxTokens: packed.ok ? packed.data.maxTokens : 3_800_000,
      totalPages: preset.documents.reduce((acc, d) => acc + d.pageCount, 0),
      ragBaseline: rag,
    };
  });
}
