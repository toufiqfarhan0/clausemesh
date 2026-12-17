import { createHmac, hkdfSync, randomBytes, timingSafeEqual } from 'node:crypto';
import type { NextRequest } from 'next/server';

export const SESSION_COOKIE_NAME = 'cm_session';
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24;

const SESSION_ID_RE = /^[A-Za-z0-9_-]{16,64}$/;
const RESOURCE_ID_RE = /^[A-Za-z0-9_-]{8,128}$/;
const MAX_RATE_BUCKETS = 512;

declare global {
  var __clausemeshEphemeralSecret: string | undefined;
  var __clausemeshRateLimits: Map<string, { count: number; resetAt: number }> | undefined;
}

function getMasterSecret(): string {
  const dedicated = process.env.SESSION_SECRET?.trim();
  if (dedicated && dedicated.length >= 16) return dedicated;
  const apiKeyFallback = process.env.SUBQ_API_KEY?.trim();
  if (apiKeyFallback && apiKeyFallback.length >= 16) return apiKeyFallback;
  if (!globalThis.__clausemeshEphemeralSecret) {
    globalThis.__clausemeshEphemeralSecret = randomBytes(32).toString('hex');
  }
  return globalThis.__clausemeshEphemeralSecret;
}

function deriveKey(purpose: string): Buffer {
  const master = getMasterSecret();
  return Buffer.from(
    hkdfSync(
      'sha256',
      Buffer.from(master, 'utf8'),
      Buffer.from('clausemesh-salt-v1', 'utf8'),
      Buffer.from(purpose, 'utf8'),
      32,
    ),
  );
}

function signPayload(purpose: string, payload: string): string {
  return createHmac('sha256', deriveKey(purpose)).update(payload).digest('base64url');
}

function constantTimeMatch(provided: string, expected: string): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function createSignedSession(): { sessionId: string; cookieValue: string } {
  const sessionId = randomBytes(16).toString('base64url');
  const exp = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS;
  const sig = signPayload('clausemesh-session-v1', `${sessionId}:${exp}`);
  return { sessionId, cookieValue: `${sessionId}.${exp}.${sig}` };
}

export function verifySignedSessionCookie(rawValue?: string | null): string | null {
  if (!rawValue || typeof rawValue !== 'string') return null;
  const parts = rawValue.split('.');
  if (parts.length !== 3) return null;
  const [sessionId, expStr, providedSig] = parts;
  if (!sessionId || !expStr || !providedSig || !SESSION_ID_RE.test(sessionId)) return null;
  const exp = Number(expStr);
  if (!Number.isInteger(exp) || exp < Math.floor(Date.now() / 1000)) return null;

  const expectedSig = signPayload('clausemesh-session-v1', `${sessionId}:${exp}`);
  return constantTimeMatch(providedSig, expectedSig) ? sessionId : null;
}

export function isValidSubqId(id: unknown): id is string {
  return typeof id === 'string' && RESOURCE_ID_RE.test(id);
}

export function createOwnershipToken(responseId: string, sessionId: string): string {
  if (!RESOURCE_ID_RE.test(responseId) || !SESSION_ID_RE.test(sessionId)) {
    throw new Error('Cannot issue ownership token for invalid responseId or sessionId');
  }
  const exp = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS;
  const sig = signPayload('clausemesh-owner-v1', `${responseId}:${sessionId}:${exp}`);
  return `${exp}.${sig}`;
}

export function verifyOwnershipToken(
  token: unknown,
  responseId: string,
  callerSessionId: string | null,
): boolean {
  if (typeof token !== 'string' || !callerSessionId || !RESOURCE_ID_RE.test(responseId)) {
    return false;
  }
  if (!SESSION_ID_RE.test(callerSessionId)) return false;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return false;
  const expStr = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  const exp = Number(expStr);
  if (!Number.isInteger(exp) || exp < Math.floor(Date.now() / 1000) || !sig) return false;

  const expected = signPayload('clausemesh-owner-v1', `${responseId}:${callerSessionId}:${exp}`);
  return constantTimeMatch(sig, expected);
}

export function createFileOwnershipToken(fileId: string, sessionId: string, estimatedTokens: number): string {
  if (!RESOURCE_ID_RE.test(fileId) || !SESSION_ID_RE.test(sessionId)) {
    throw new Error('Cannot issue file ownership token for invalid fileId or sessionId');
  }
  const exp = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS;
  const safeEst = Math.max(128, Math.round(estimatedTokens));
  const sig = signPayload('clausemesh-file-v1', `${fileId}:${sessionId}:${exp}:${safeEst}`);
  return `${exp}.${safeEst}.${sig}`;
}

export function verifyFileOwnershipToken(
  token: unknown,
  fileId: string,
  callerSessionId: string | null,
): { valid: boolean; estimatedTokens: number } {
  if (typeof token !== 'string' || !callerSessionId || !RESOURCE_ID_RE.test(fileId)) {
    return { valid: false, estimatedTokens: 0 };
  }
  if (!SESSION_ID_RE.test(callerSessionId)) return { valid: false, estimatedTokens: 0 };
  const parts = token.split('.');
  if (parts.length !== 3) return { valid: false, estimatedTokens: 0 };
  const [expStr, estStr, sig] = parts;
  const exp = Number(expStr);
  const est = Number(estStr);
  if (!Number.isInteger(exp) || exp < Math.floor(Date.now() / 1000) || !Number.isInteger(est) || est < 1 || !sig) {
    return { valid: false, estimatedTokens: 0 };
  }
  const expected = signPayload('clausemesh-file-v1', `${fileId}:${callerSessionId}:${exp}:${est}`);
  return constantTimeMatch(sig, expected) ? { valid: true, estimatedTokens: est } : { valid: false, estimatedTokens: 0 };
}

export function getClientRateKey(req: NextRequest): string {
  const vercelIp = req.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim();
  const realIp = req.headers.get('x-real-ip')?.trim();
  const forwarded = req.headers.get('x-forwarded-for')?.split(',').pop()?.trim();
  return (vercelIp || realIp || forwarded || 'local').slice(0, 64);
}

export function checkRateLimit(key: string, maxPerWindow: number, windowMs = 60_000): boolean {
  if (!globalThis.__clausemeshRateLimits) {
    globalThis.__clausemeshRateLimits = new Map();
  }
  const store = globalThis.__clausemeshRateLimits;
  const now = Date.now();
  if (store.size > MAX_RATE_BUCKETS) {
    for (const [k, v] of store) {
      if (v.resetAt <= now) store.delete(k);
    }
    while (store.size > MAX_RATE_BUCKETS) {
      const oldest = store.keys().next().value;
      if (oldest === undefined) break;
      store.delete(oldest);
    }
  }
  const existing = store.get(key);
  if (!existing || existing.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (existing.count >= maxPerWindow) {
    return false;
  }
  existing.count += 1;
  return true;
}
