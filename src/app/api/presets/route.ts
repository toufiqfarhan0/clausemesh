import { NextResponse } from 'next/server';
import { CORPUS_PRESETS } from '@/lib/corpora';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({
    ok: true,
    presets: CORPUS_PRESETS.map((p) => ({
      id: p.id,
      title: p.title,
      domain: p.domain,
      summary: p.summary,
      defaultQuestion: p.defaultQuestion,
      documentCount: p.documents.length,
      totalPages: p.documents.reduce((acc, d) => acc + d.pageCount, 0),
      checklistCount: p.auditChecklist.length,
    })),
  });
}
