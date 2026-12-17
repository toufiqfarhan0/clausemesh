import { createHash, randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getCorpusPresetById } from '@/lib/corpora';
import { packCorpusContext } from '@/lib/corpus-packer';
import { createNdjsonStreamResponse, wantsNdjsonStream } from '@/lib/ndjson-stream';
import { runCorpusRagBaseline } from '@/lib/rag-baseline';
import {
  checkRateLimit,
  createOwnershipToken,
  createSignedSession,
  getClientRateKey,
  isValidSubqId,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  verifyFileOwnershipToken,
  verifySignedSessionCookie,
} from '@/lib/session-auth';
import {
  analyzeCorpusWithSavant,
  getSubqConfig,
  scoreDocumentsWithSnap,
  verifyFindingsWithSnap,
} from '@/lib/subq-client';
import type { CorpusDocument, CorpusPreset, LiveAuditResult } from '@/types/clausemesh';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

interface CustomDocInput {
  name?: unknown;
  content?: unknown;
  pageCount?: unknown;
  nativeFileId?: unknown;
  fileOwnershipToken?: unknown;
  mimeType?: unknown;
}

const FILE_ID_RE = /^file_[A-Za-z0-9_-]{8,128}$/;

// Vercel Functions enforce a 4.5 MB request body ceiling
const MAX_AUDIT_BODY_BYTES = 4_400_000;
const MAX_TOTAL_CORPUS_CHARS = 13_200_000;

export async function POST(req: NextRequest) {
  const rateKey = `audit:${getClientRateKey(req)}`;
  if (!checkRateLimit(rateKey, 12, 60_000)) {
    return NextResponse.json({ error: 'Rate limit exceeded. Retry in a minute.' }, { status: 429 });
  }

  const contentLen = Number(req.headers.get('content-length') || '0');
  if (Number.isFinite(contentLen) && contentLen > MAX_AUDIT_BODY_BYTES) {
    return NextResponse.json({ error: 'Audit payload exceeds 4.4 MB request limit.' }, { status: 413 });
  }

  let rawText: string;
  try {
    rawText = await req.text();
  } catch {
    return NextResponse.json({ error: 'Unable to read request body.' }, { status: 400 });
  }
  if (Buffer.byteLength(rawText, 'utf8') > MAX_AUDIT_BODY_BYTES) {
    return NextResponse.json({ error: 'Audit payload exceeds 4.4 MB request limit.' }, { status: 413 });
  }

  let rawBody: unknown;
  try {
    rawBody = JSON.parse(rawText);
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }
  if (typeof rawBody !== 'object' || rawBody === null || Array.isArray(rawBody)) {
    return NextResponse.json({ error: 'Expected JSON object request body.' }, { status: 400 });
  }
  const body = rawBody as Record<string, unknown>;

  if (body.demoOnly === true || (typeof body.presetId === 'string' && body.presetId.startsWith('replay_'))) {
    return NextResponse.json(
      { error: 'Cached or replay-only execution is disabled. ClauseMesh runs strict live SubQ Savant calls only.' },
      { status: 400 },
    );
  }

  const config = getSubqConfig();
  if (!config.configured) {
    return NextResponse.json(
      { error: 'SUBQ_API_KEY is not configured on the server.' },
      { status: 503 },
    );
  }

  const mode = body.mode === 'custom' ? 'custom' : 'preset';
  let corpus: CorpusPreset | undefined;

  if (mode === 'preset') {
    const presetId = typeof body.presetId === 'string' ? body.presetId : '';
    corpus = getCorpusPresetById(presetId);
    if (!corpus) {
      return NextResponse.json({ error: 'Unknown corpus preset ID.' }, { status: 404 });
    }
  } else {
    const callerSession = verifySignedSessionCookie(req.cookies.get(SESSION_COOKIE_NAME)?.value);
    const rawDocs = Array.isArray(body.documents) ? (body.documents as CustomDocInput[]) : [];
    if (rawDocs.length === 0 || rawDocs.length > 300) {
      return NextResponse.json(
        { error: 'Custom mode requires between 1 and 300 documents.' },
        { status: 400 },
      );
    }
    const parsedDocs: CorpusDocument[] = [];
    let totalChars = 0;
    for (let i = 0; i < rawDocs.length; i += 1) {
      const item = rawDocs[i] ?? {};
      const name = typeof item.name === 'string' && item.name.trim() ? item.name.trim().slice(0, 120) : `Document-${i + 1}.txt`;
      const content = typeof item.content === 'string' ? item.content.slice(0, 1_500_000) : '';
      totalChars += content.length;
      if (totalChars > MAX_TOTAL_CORPUS_CHARS) {
        return NextResponse.json(
          { error: 'Combined uploaded corpus exceeds 3.8M Savant context ceiling.' },
          { status: 413 },
        );
      }
      const rawFileId = typeof item.nativeFileId === 'string' && item.nativeFileId.trim() ? item.nativeFileId.trim() : undefined;
      let estimatedBinaryTokens: number | undefined;
      if (rawFileId) {
        if (!FILE_ID_RE.test(rawFileId)) {
          return NextResponse.json({ error: 'Invalid nativeFileId format.' }, { status: 400 });
        }
        const verifiedFile = verifyFileOwnershipToken(item.fileOwnershipToken, rawFileId, callerSession);
        if (!verifiedFile.valid) {
          return NextResponse.json({ error: 'Unauthorized nativeFileId ownership token.' }, { status: 403 });
        }
        if (!content.trim()) {
          estimatedBinaryTokens = verifiedFile.estimatedTokens;
        }
      }
      const nativeFileId = rawFileId;
      if (!content.trim() && !nativeFileId) {
        return NextResponse.json({ error: `Document "${name}" has neither text content nor native file_id.` }, { status: 400 });
      }
      const inferredPages = estimatedBinaryTokens
        ? Math.max(1, Math.min(2000, Math.ceil(estimatedBinaryTokens / 500)))
        : Math.max(1, Math.ceil(content.length / 2400));
      const pages = typeof item.pageCount === 'number' && Number.isFinite(item.pageCount) && item.pageCount >= 1
        ? Math.min(2000, Math.round(item.pageCount))
        : inferredPages;
      parsedDocs.push({
        id: `custom-${i + 1}`,
        name,
        category: 'uploaded',
        pageCount: pages,
        charCount: content.length,
        content,
        sha256Short: createHash('sha256').update(content || nativeFileId || name).digest('hex').slice(0, 7),
        nativeFileId,
        mimeType: typeof item.mimeType === 'string' ? item.mimeType.slice(0, 80) : undefined,
        estimatedBinaryTokens,
      });
    }
    const rawTitle = typeof body.title === 'string' && body.title.trim() ? body.title.trim().slice(0, 140) : 'Custom Legal & Policy Corpus';
    corpus = {
      id: 'custom-corpus',
      title: rawTitle,
      domain: 'Uploaded Custom Data Room',
      summary: `${parsedDocs.length} uploaded instruments audited simultaneously via SubQ Savant 4M`,
      defaultQuestion: 'Identify every cross-document contradiction, override rider, and missing protection clause.',
      documents: parsedDocs,
      auditChecklist: [
        {
          key: 'cross-doc-conflict',
          label: 'Cross-Document Rider & Precedence Consistency',
          requiredAcrossDocs: parsedDocs.map((d) => d.name),
          queryHint: 'contradiction override notwithstanding precedence cap indemnification',
        },
        {
          key: 'missing-safeguard',
          label: 'Missing Mandatory Legal / SLA Safeguards',
          requiredAcrossDocs: parsedDocs.map((d) => d.name),
          queryHint: 'clawback notification consent deletion certificate breach seventy-two',
        },
      ],
    };
  }

  const question =
    typeof body.question === 'string' && body.question.trim()
      ? body.question.trim().slice(0, 1000)
      : corpus.defaultQuestion;
  const effort = body.reasoningEffort === 'high' ? 'high' : body.reasoningEffort === 'low' ? 'low' : 'medium';

  const packedRes = packCorpusContext(corpus, question);
  if (!packedRes.ok) {
    return NextResponse.json({ error: packedRes.error }, { status: 400 });
  }

  const ragBaseline = runCorpusRagBaseline(corpus, question, 5);
  const existingSession = verifySignedSessionCookie(req.cookies.get(SESSION_COOKIE_NAME)?.value);
  const newSession = existingSession ? null : createSignedSession();
  const activeSessionId = existingSession ?? newSession!.sessionId;

  const execute = async (emitStatus?: (message: string) => void): Promise<{ status: number; body: LiveAuditResult | { error: string } }> => {
    emitStatus?.('Running SubQ Savant 1.4 4M synthesis & Snap document radar in parallel...');
    const [savantRes, snapRes] = await Promise.all([
      analyzeCorpusWithSavant(packedRes.data, config, effort, req.signal),
      scoreDocumentsWithSnap(corpus, question, config, req.signal),
    ]);
    if (!savantRes.ok) {
      return { status: 502, body: { error: savantRes.error } };
    }
    if (!snapRes.ok) {
      return { status: 502, body: { error: snapRes.error } };
    }
    if (!isValidSubqId(savantRes.data.responseId)) {
      return { status: 502, body: { error: 'SubQ Savant returned invalid responseId.' } };
    }

    emitStatus?.('Verifying extracted contradictions & omissions via SubQ Snap...');
    const verified = await verifyFindingsWithSnap(
      savantRes.data.analysis.contradictions,
      savantRes.data.analysis.omissions,
      config,
      req.signal,
    );
    const snapScores = snapRes.data;
    const ownershipToken = createOwnershipToken(savantRes.data.responseId, activeSessionId);

    const { contextBody: _omit, ...packedSummary } = packedRes.data;
    void _omit;

    const result: LiveAuditResult = {
      runId: `cm_${randomUUID().slice(0, 8)}`,
      mode: 'live-subq',
      corpusTitle: corpus.title,
      responseId: savantRes.data.responseId,
      conversationId: savantRes.data.conversationId,
      ownershipToken,
      packed: packedSummary,
      analysis: {
        ...savantRes.data.analysis,
        contradictions: verified.contradictions,
        omissions: verified.omissions,
      },
      snapScores,
      ragBaseline,
      usage: savantRes.data.usage,
      followUps: [],
      ...(verified.snapWarnings.length > 0 ? { snapWarnings: verified.snapWarnings } : {}),
    };
    return { status: 200, body: result };
  };

  if (wantsNdjsonStream(req)) {
    const cookieProbe = NextResponse.json({ ok: true });
    if (newSession) {
      cookieProbe.cookies.set(SESSION_COOKIE_NAME, newSession.cookieValue, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: SESSION_MAX_AGE_SECONDS,
      });
    }
    const setCookieHeader = cookieProbe.headers.get('set-cookie');
    return createNdjsonStreamResponse(execute, {
      signal: req.signal,
      headers: setCookieHeader ? { 'Set-Cookie': setCookieHeader } : undefined,
    });
  }

  const out = await execute();
  const response = NextResponse.json(out.body, { status: out.status });
  if (newSession && out.status === 200) {
    response.cookies.set(SESSION_COOKIE_NAME, newSession.cookieValue, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: SESSION_MAX_AGE_SECONDS,
    });
  }
  return response;
}
