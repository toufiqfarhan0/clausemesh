import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
  createFileOwnershipToken,
  createSignedSession,
  getClientRateKey,
  isValidSubqId,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  verifySignedSessionCookie,
} from '@/lib/session-auth';
import { getSubqConfig, uploadNativeFileToSubq } from '@/lib/subq-client';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const ALLOWED_EXT = /\.(pdf|txt|md|csv|tsv|json|xml|doc|docx)$/i;
// Vercel Functions cap request payloads at 4.5 MB platform-wide; stay safely under edge 413
const MAX_FILE_BYTES = 4_200_000;
const SAFE_BASENAME_RE = /^[A-Za-z0-9._-]{1,120}$/;

const EXT_MIME_MAP: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.txt': 'text/plain',
  '.md': 'text/markdown',
  '.csv': 'text/csv',
  '.tsv': 'text/tab-separated-values',
  '.json': 'application/json',
  '.xml': 'application/xml',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

export async function POST(req: NextRequest) {
  const rateKey = `files:${getClientRateKey(req)}`;
  if (!checkRateLimit(rateKey, 310, 60_000)) {
    return NextResponse.json({ error: 'Rate limit exceeded for file uploads.' }, { status: 429 });
  }

  const contentLen = Number(req.headers.get('content-length') || '0');
  if (Number.isFinite(contentLen) && contentLen > MAX_FILE_BYTES + 262_144) {
    return NextResponse.json({ error: 'Payload exceeds 4.2 MB single-file serverless upload ceiling.' }, { status: 413 });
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
  if (bytes.byteLength <= 0 || bytes.byteLength > MAX_FILE_BYTES) {
    return NextResponse.json(
      { error: 'File size must be between 1 byte and 4.2 MB for hosted serverless upload.' },
      { status: 400 },
    );
  }
  const lowerExt = ext.toLowerCase();
  if (
    lowerExt === '.pdf' &&
    !(bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d)
  ) {
    return NextResponse.json({ error: 'Invalid PDF header (%PDF- signature required).' }, { status: 400 });
  }
  if (lowerExt === '.docx' && !(bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04)) {
    return NextResponse.json({ error: 'Invalid DOCX archive header (PK zip signature required).' }, { status: 400 });
  }
  if (lowerExt === '.doc' && !(bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0)) {
    return NextResponse.json({ error: 'Invalid legacy DOC binary header (OLE2 signature required).' }, { status: 400 });
  }
  if (lowerExt === '.json') {
    try {
      JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    } catch {
      return NextResponse.json({ error: 'Invalid UTF-8 JSON file.' }, { status: 400 });
    }
  }

  const canonicalMime = EXT_MIME_MAP[lowerExt] ?? 'application/octet-stream';
  const uploaded = await uploadNativeFileToSubq(cleanName, bytes, canonicalMime, config, req.signal);
  if (!uploaded.ok) {
    return NextResponse.json({ error: uploaded.error }, { status: 502 });
  }
  if (!isValidSubqId(uploaded.data.fileId)) {
    return NextResponse.json({ error: 'SubQ /v1/files returned an invalid file_id format.' }, { status: 502 });
  }

  const existingSession = verifySignedSessionCookie(req.cookies.get(SESSION_COOKIE_NAME)?.value);
  const newSession = existingSession ? null : createSignedSession();
  const activeSession = existingSession ?? newSession!.sessionId;
  const estimatedBinaryTokens = Math.max(128, Math.ceil(uploaded.data.bytes / 6));
  const fileOwnershipToken = createFileOwnershipToken(uploaded.data.fileId, activeSession, estimatedBinaryTokens);

  const isTextReadable = /\.(txt|md|csv|tsv|json|xml)$/i.test(cleanName);
  const extractedText = isTextReadable ? new TextDecoder('utf-8').decode(bytes).slice(0, 200_000) : '';

  const res = NextResponse.json({
    ok: true,
    fileId: uploaded.data.fileId,
    fileOwnershipToken,
    filename: cleanName,
    bytes: uploaded.data.bytes,
    mimeType: canonicalMime,
    estimatedTokens: estimatedBinaryTokens,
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
