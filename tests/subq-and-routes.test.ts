import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { POST as filesPost } from '@/app/api/files/route';
import { POST as auditPost } from '@/app/api/audit/route';
import { POST as followupPost } from '@/app/api/followup/route';
import {
  analyzeCorpusWithSavant,
  askCorpusFollowUp,
  getSubqConfig,
  scoreDocumentsWithSnap,
  uploadNativeFileToSubq,
  verifyFindingsWithSnap,
} from '@/lib/subq-client';
import { createFileOwnershipToken, createSignedSession } from '@/lib/session-auth';
import { createNdjsonStreamResponse, wantsNdjsonStream } from '@/lib/ndjson-stream';
import { getCorpusPresetById } from '@/lib/corpora';
import { packCorpusContext } from '@/lib/corpus-packer';

function makeSseResponse(events: unknown[]): Response {
  const payload =
    events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join('') + 'data: [DONE]\n\n';
  return new Response(payload, {
    status: 200,
    headers: { 'Content-Type': 'text/event-stream' },
  });
}

describe('ClauseMesh /api/files, SubQ SSE/Snap client, and /api/audit edge guards', () => {
  const origKey = process.env.SUBQ_API_KEY;
  const origSecret = process.env.SESSION_SECRET;

  afterEach(() => {
    vi.unstubAllGlobals();
    if (origKey === undefined) delete process.env.SUBQ_API_KEY;
    else process.env.SUBQ_API_KEY = origKey;
    if (origSecret === undefined) delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET = origSecret;
  });

  it('rejects bad filenames, invalid PDF headers, and accepts long .pdf names preserving extension', async () => {
    process.env.SUBQ_API_KEY = 'sk-proj-vitest-live-mock-key-123456';
    process.env.SESSION_SECRET = 'vitest-session-secret-0123456789';

    // Invalid extension
    const fdBad = new FormData();
    fdBad.append('file', new Blob(['payload']), 'exploit.exe');
    const resBad = await filesPost(new NextRequest('http://127.0.0.1:3000/api/files', { method: 'POST', body: fdBad }));
    expect(resBad.status).toBe(400);

    // Invalid PDF magic bytes (%PDF- missing)
    const fdBadPdf = new FormData();
    fdBadPdf.append('file', new Blob(['NOT_A_PDF_HEADER']), 'contract.pdf');
    const resBadPdf = await filesPost(
      new NextRequest('http://127.0.0.1:3000/api/files', { method: 'POST', body: fdBadPdf }),
    );
    expect(resBadPdf.status).toBe(400);

    // Valid >120 char filename with .pdf header -> preserves .pdf extension and uploads
    const longStem = 'a'.repeat(130) + '.pdf';
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: 'file_mock_long_pdf_12345' }), { status: 200 })),
    );
    const fdOk = new FormData();
    fdOk.append('file', new Blob(['%PDF-1.7 sample pdf content']), longStem);
    const resOk = await filesPost(new NextRequest('http://127.0.0.1:3000/api/files', { method: 'POST', body: fdOk }));
    expect(resOk.status).toBe(200);
    const body = (await resOk.json()) as { fileId: string; filename: string; fileOwnershipToken: string };
    expect(body.fileId).toBe('file_mock_long_pdf_12345');
    expect(body.filename.endsWith('.pdf')).toBe(true);
    expect(body.filename.length).toBeLessThanOrEqual(120);
    expect(body.fileOwnershipToken.length).toBeGreaterThan(10);
  });

  it('enforces >300 custom doc limit, 16MB header cap, and 13.2M char limit pre-pack', async () => {
    process.env.SUBQ_API_KEY = 'sk-proj-vitest-live-mock-key-123456';
    const bigHeaderReq = new NextRequest('http://127.0.0.1:3000/api/audit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': String(20 * 1024 * 1024) },
      body: JSON.stringify({ mode: 'preset', presetId: 'ma-acquisition-room' }),
    });
    expect((await auditPost(bigHeaderReq)).status).toBe(413);

    const tooMany = Array.from({ length: 301 }, (_, i) => ({ name: `d${i}.txt`, content: 'ok' }));
    const tooManyReq = new NextRequest('http://127.0.0.1:3000/api/audit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'custom', documents: tooMany }),
    });
    expect((await auditPost(tooManyReq)).status).toBe(400);

    const hugeDocs = Array.from({ length: 10 }, (_, i) => ({ name: `big${i}.txt`, content: 'x'.repeat(1_400_000) }));
    const hugeReq = new NextRequest('http://127.0.0.1:3000/api/audit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'custom', documents: hugeDocs }),
    });
    expect((await auditPost(hugeReq)).status).toBe(413);
  });

  it('exercises full Savant SSE stream, SubqStreamError surface, Snap radar/confirmation, and follow-up flow', async () => {
    process.env.SUBQ_API_KEY = 'sk-proj-vitest-live-mock-key-123456';
    process.env.SESSION_SECRET = 'vitest-session-secret-0123456789';
    const cfg = getSubqConfig();
    const corpus = getCorpusPresetById('ma-acquisition-room')!;
    const packed = packCorpusContext(corpus, corpus.defaultQuestion);
    expect(packed.ok).toBe(true);
    if (!packed.ok) return;

    // 1. Stream error surfaces cleanly instead of network error
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(makeSseResponse([{ type: 'error', error: { message: 'Upstream quota exceeded' } }])),
    );
    const errRes = await analyzeCorpusWithSavant(packed.data, cfg, 'low');
    expect(errRes.ok).toBe(false);
    if (!errRes.ok) expect(errRes.error).toContain('upstream stream error event');

    // 2. Full /api/audit -> /api/followup end-to-end mocked SubQ responses
    const analysisJson = {
      executiveVerdict: 'Three-way cap conflict.',
      coreTension: 'SPA vs Side Letter vs Escrow.',
      contradictions: [
        {
          id: 'c-1',
          title: 'SPA Cap vs Escrow',
          severity: 'critical',
          docA: 'Share Purchase Agreement.md',
          pageA: 'Page 8',
          quoteA: '$12,000,000 cap',
          docB: 'Escrow Instructions.md',
          pageB: 'Page 4',
          quoteB: '$15,000,000 threshold',
          mechanism: 'Extinguishes claims under $15M',
        },
      ],
      omissions: [
        {
          id: 'o-1',
          requiredClause: 'Key-Man Clawback',
          severity: 'high',
          presentInDocs: [],
          missingFromDocs: ['Share Purchase Agreement.md'],
          riskSummary: 'No founder forfeiture',
          whyRagMissed: 'Zero keywords',
          suggestedRedline: 'Add 24-month clawback',
        },
      ],
      coverageMatrix: [],
      whyRagFailedDiagnosis: 'Omitted clauses lack query tokens',
    };

    const fetchMock = vi.fn(async (url: string) => {
      if (url.endsWith('/systemone')) {
        return new Response(
          JSON.stringify({
            answers: {
              contains_material_conflict_or_gap: { prob_yes: 0.91 },
              valid_conflict: { prob_yes: 0.97 },
              material_omission: { prob_yes: 0.89 },
            },
          }),
          { status: 200 },
        );
      }
      return makeSseResponse([
        {
          type: 'response.completed',
          response: {
            id: 'resp_audit_mock_123456',
            conversation: 'conv_mock_1',
            output_text: JSON.stringify(analysisJson),
            usage: { input_tokens: 1500, output_tokens: 400 },
          },
        },
      ]);
    });
    vi.stubGlobal('fetch', fetchMock);

    const auditRes = await auditPost(
      new NextRequest('http://127.0.0.1:3000/api/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'preset', presetId: 'ma-acquisition-room', reasoningEffort: 'low' }),
      }),
    );
    expect(auditRes.status).toBe(200);
    const cookieHeader = auditRes.headers.get('set-cookie')?.split(';')[0] ?? '';
    const auditBody = (await auditRes.json()) as {
      responseId: string;
      ownershipToken: string;
      analysis: {
        contradictions: Array<{ snapProbability?: number }>;
        omissions: Array<{ snapProbability?: number }>;
      };
    };
    expect(auditBody.analysis.contradictions[0]?.snapProbability).toBe(0.97);
    expect(auditBody.analysis.omissions[0]?.snapProbability).toBe(0.89);

    // Chained follow-up using minted cookie & ownershipToken (fresh Response per call)
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        makeSseResponse([
          {
            type: 'response.completed',
            response: {
              id: 'resp_followup_mock_789',
              output_text: 'Executive Side Letter Section 3.2 waives the $12M cap.',
              usage: { input_tokens: 1800, output_tokens: 40, input_tokens_details: { cached_tokens: 1400 } },
            },
          },
        ]),
      ),
    );
    const fuRes = await followupPost(
      new NextRequest('http://127.0.0.1:3000/api/followup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
        body: JSON.stringify({
          previousResponseId: auditBody.responseId,
          ownershipToken: auditBody.ownershipToken,
          question: 'Which section waives the cap?',
        }),
      }),
    );
    expect(fuRes.status).toBe(200);
    const fuJson = (await fuRes.json()) as { answer: string; ownershipToken: string };
    expect(fuJson.answer).toContain('Section 3.2');
    expect(fuJson.ownershipToken).toBeTruthy();

    // Verify direct exported helper coverage cleanly
    const radarDirect = await scoreDocumentsWithSnap(corpus, 'Test', cfg);
    const verifyDirect = await verifyFindingsWithSnap(analysisJson.contradictions as never, analysisJson.omissions as never, cfg);
    const followDirect = await askCorpusFollowUp('resp_1', 'Test question', cfg);
    expect(radarDirect.ok).toBe(false);
    expect(verifyDirect.contradictions).toHaveLength(1);
    expect(followDirect.ok).toBe(true);
  });

  it('rejects private/SSRF SUBQ_BASE_URL, enforces binary /v1/files token budget, and isolates file vs followup tokens', async () => {
    const prevBase = process.env.SUBQ_BASE_URL;
    process.env.SUBQ_API_KEY = 'sk-proj-vitest-live-mock-key-123456';
    try {
      process.env.SUBQ_BASE_URL = 'https://169.254.169.254/latest';
      expect(getSubqConfig().configured).toBe(false);
      process.env.SUBQ_BASE_URL = 'http://127.0.0.1:4010/v1';
      expect(getSubqConfig().configured).toBe(true);
    } finally {
      if (prevBase === undefined) delete process.env.SUBQ_BASE_URL;
      else process.env.SUBQ_BASE_URL = prevBase;
    }

    const cfg = getSubqConfig();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ id: 'file_mock_binary_01' }), { status: 200 })),
    );
    const upDirect = await uploadNativeFileToSubq('contract.pdf', new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]), 'application/pdf', cfg);
    expect(upDirect.ok).toBe(true);

    const badPdfFd = new FormData();
    badPdfFd.append('file', new Blob(['NOT_A_PDF']), 'fake.pdf');
    const badPdfRes = await filesPost(new NextRequest('http://127.0.0.1:3000/api/files', { method: 'POST', body: badPdfFd }));
    expect(badPdfRes.status).toBe(400);

    const okMdFd = new FormData();
    okMdFd.append('file', new Blob(['[Page 1] SPA Clause 1']), 'clause.md');
    const okMdRes = await filesPost(new NextRequest('http://127.0.0.1:3000/api/files', { method: 'POST', body: okMdFd }));
    expect(okMdRes.status).toBe(200);
    const upJson = (await okMdRes.json()) as { fileId: string; fileOwnershipToken: string; estimatedTokens: number };
    expect(upJson.estimatedTokens).toBeGreaterThanOrEqual(128);

    const sess = createSignedSession();
    const scopedFileTok = createFileOwnershipToken('file_abc1234567', sess.sessionId, 5000);
    const crossUseRes = await followupPost(
      new NextRequest('http://127.0.0.1:3000/api/followup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: `cm_session=${sess.cookieValue}` },
        body: JSON.stringify({
          previousResponseId: 'file_abc1234567',
          ownershipToken: scopedFileTok,
          question: 'Bypass test',
        }),
      }),
    );
    expect(crossUseRes.status).toBe(403);

    const overPacked = packCorpusContext(
      {
        id: 'bin-overflow',
        title: 'Binary Overflow',
        domain: 'Test',
        summary: 'Overflow check',
        defaultQuestion: 'Audit',
        auditChecklist: [],
        documents: [
          {
            id: 'd1',
            name: 'huge.pdf',
            category: 'uploaded',
            pageCount: 100,
            charCount: 0,
            content: '',
            sha256Short: '1111111',
            nativeFileId: 'file_huge_1234567',
            estimatedBinaryTokens: 3_800_000,
          },
        ],
      },
      'Check budget',
    );
    expect(overPacked.ok).toBe(false);
    if (!overPacked.ok) expect(overPacked.code).toBe('BUDGET_OVERFLOW');

    const ndReq = new NextRequest('http://127.0.0.1:3000/api/audit', {
      headers: { Accept: 'application/x-ndjson, application/json' },
    });
    expect(wantsNdjsonStream(ndReq)).toBe(true);
    const ndRes = createNdjsonStreamResponse(async (emit) => {
      emit('Auditing corpus');
      return { status: 200, body: { runId: 'cm_ndjson' } };
    });
    expect(ndRes.headers.get('content-type')).toContain('application/x-ndjson');
    const ndText = await ndRes.text();
    expect(ndText).toContain('"type":"status"');
    expect(ndText).toContain('"runId":"cm_ndjson"');
  });
});
