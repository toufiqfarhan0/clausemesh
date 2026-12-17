import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
  createOwnershipToken,
  getClientRateKey,
  SESSION_COOKIE_NAME,
  verifyOwnershipToken,
  verifySignedSessionCookie,
} from '@/lib/session-auth';
import { askCorpusFollowUp, getSubqConfig } from '@/lib/subq-client';

export const dynamic = 'force-dynamic';
export const maxDuration = 180;

export async function POST(req: NextRequest) {
  const rateKey = `followup:${getClientRateKey(req)}`;
  if (!checkRateLimit(rateKey, 20, 60_000)) {
    return NextResponse.json({ error: 'Rate limit exceeded.' }, { status: 429 });
  }

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return NextResponse.json({ error: 'Expected JSON object body.' }, { status: 400 });
  }
  const body = raw as Record<string, unknown>;

  const previousResponseId = typeof body.previousResponseId === 'string' ? body.previousResponseId.trim() : '';
  const question = typeof body.question === 'string' ? body.question.trim() : '';
  if (!previousResponseId || !question) {
    return NextResponse.json({ error: 'previousResponseId and question are required.' }, { status: 400 });
  }

  const sessionId = verifySignedSessionCookie(req.cookies.get(SESSION_COOKIE_NAME)?.value);
  if (!verifyOwnershipToken(body.ownershipToken, previousResponseId, sessionId)) {
    return NextResponse.json({ error: 'Unauthorized follow-up ownership token.' }, { status: 403 });
  }

  const config = getSubqConfig();
  if (!config.configured) {
    return NextResponse.json({ error: 'SUBQ_API_KEY is not configured.' }, { status: 503 });
  }

  const res = await askCorpusFollowUp(previousResponseId, question.slice(0, 1000), config, req.signal);
  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: 502 });
  }

  const nextOwnershipToken = createOwnershipToken(res.data.responseId, sessionId!);
  return NextResponse.json({ ok: true, ownershipToken: nextOwnershipToken, ...res.data });
}
