import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
  createOwnershipToken,
  createSignedSession,
  getClientRateKey,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  verifySignedSessionCookie,
} from '@/lib/session-auth';
import { getSubqConfig, uploadNativeFileToSubq } from '@/lib/subq-client';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const ALLOWED_EXT = /\.(pdf|txt|md|csv|tsv|json|xml|doc|docx)$/i;
const MAX_FILE_BYTES = 20 * 1024 * 1024;
const SAFE_BASENAME_RE = /^[A-Za-z0-9._-]{1,120}$/;

export async function POST(req: NextRequest) {
  const rateKey = `files:${getClientRateKey(req)}`;
  if (!checkRateLimit(rateKey, 20, 60_000)) {
    return NextResponse.json({ error: 'Rate limit exceeded for file uploads.' }, { status: 429 });
  }

  const contentLen = Number(req.headers.get('content-length') || '0');
  if (Number.isFinite(contentLen) && contentLen > MAX_FILE_BYTES + 262_144) {
    return NextResponse.json({ error: 'Payload exceeds 20 MB upload ceiling.' }, { status: 413 });
  }

  const config = getSubqConfig();
  if (!config.configured) {
    return NextResponse.json(
      { error: 'SUBQ_API_KEY is missing. Native /v1/files upload requires a live SubQ API key.' },
      { status: 503 },
    );
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: 'Expected multipart/form-data upload.' }, { status: 400 });
  }

  const file = formData.get('file');
  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'Missing `file` field in multipart payload.' }, { status: 400 });
  }

  const rawBase = path.basename(file.name).replace(/[^A-Za-z0-9._-]/g, '_');
  const ext = path.extname(rawBase);
  const maxStemLen = Math.max(1, 120 - ext.length);
  const cleanName = `${rawBase.slice(0, rawBase.length - ext.length).slice(0, maxStemLen)}${ext}`;
  if (!SAFE_BASENAME_RE.test(cleanName) || !ALLOWED_EXT.test(cleanName)) {
    return NextResponse.json(
      { error: 'Unsupported or unsafe filename. Allowed extensions: pdf, txt, md, csv, tsv, json, xml, doc, docx.' },
      { status: 400 },
    );
  }
  if (file.size <= 0 || file.size > MAX_FILE_BYTES) {
    return NextResponse.json(
      { error: `File size must be between 1 byte and ${Math.round(MAX_FILE_BYTES / 1024 / 1024)} MB.` },
      { status: 400 },
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (
    /\.pdf$/i.test(cleanName) &&
    !(bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d)
  ) {
    return NextResponse.json({ error: 'Invalid PDF header (%PDF- signature required).' }, { status: 400 });
  }

  const uploaded = await uploadNativeFileToSubq(cleanName, bytes, file.type || 'application/octet-stream', config, req.signal);
  if (!uploaded.ok) {
    return NextResponse.json({ error: uploaded.error }, { status: 502 });
  }

  const existingSession = verifySignedSessionCookie(req.cookies.get(SESSION_COOKIE_NAME)?.value);
  const newSession = existingSession ? null : createSignedSession();
  const activeSession = existingSession ?? newSession!.sessionId;
  const fileOwnershipToken = createOwnershipToken(uploaded.data.fileId, activeSession);

  const isTextReadable = /\.(txt|md|csv|tsv|json|xml)$/i.test(cleanName);
  const extractedText = isTextReadable ? new TextDecoder('utf-8').decode(bytes).slice(0, 200_000) : '';

  const res = NextResponse.json({
    ok: true,
    fileId: uploaded.data.fileId,
    fileOwnershipToken,
    filename: cleanName,
    bytes: uploaded.data.bytes,
    mimeType: file.type || 'application/octet-stream',
    extractedText,
  });

  if (newSession) {
    res.cookies.set(SESSION_COOKIE_NAME, newSession.cookieValue, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: SESSION_MAX_AGE_SECONDS,
    });
  }
  return res;
}
