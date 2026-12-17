import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { GET as healthGet } from '@/app/api/health/route';
import { GET as presetsGet } from '@/app/api/presets/route';
import { POST as auditPost } from '@/app/api/audit/route';
import { POST as followupPost } from '@/app/api/followup/route';

describe('ClauseMesh API strict live-only route guards', () => {
  it('returns liveOnly=true health payload without exposing secrets', async () => {
    const res = await healthGet();
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.liveOnly).toBe(true);
    expect(body.filesApiSupported).toBe(true);
    expect(JSON.stringify(body)).not.toContain('sk-proj-');
  });

  it('lists all 3 curated legal/compliance corpora', async () => {
    const res = await presetsGet();
    expect(res.status).toBe(200);
    const body = (await res.json()) as { presets: Array<{ id: string }> };
    expect(body.presets).toHaveLength(3);
  });

  it('rejects demoOnly=true and replay_ preset IDs with HTTP 400', async () => {
    const demoReq = new NextRequest('http://127.0.0.1:3000/api/audit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'preset', presetId: 'ma-acquisition-room', demoOnly: true }),
    });
    const demoRes = await auditPost(demoReq);
    expect(demoRes.status).toBe(400);

    const replayReq = new NextRequest('http://127.0.0.1:3000/api/audit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'preset', presetId: 'replay_cached_1' }),
    });
    const replayRes = await auditPost(replayReq);
    expect(replayRes.status).toBe(400);
  });

  it('fails closed (403) when follow-up ownershipToken or session cookie is missing', async () => {
    const req = new NextRequest('http://127.0.0.1:3000/api/followup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        previousResponseId: 'resp_unowned_123456',
        ownershipToken: 'bad_token',
        question: 'Summarize the indemnity waiver.',
      }),
    });
    const res = await followupPost(req);
    expect(res.status).toBe(403);
  });

  it('rejects non-object JSON bodies (400) and unowned nativeFileId uploads (403 IDOR)', async () => {
    const arrayReq = new NextRequest('http://127.0.0.1:3000/api/audit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(['not-an-object']),
    });
    const arrayRes = await auditPost(arrayReq);
    expect(arrayRes.status).toBe(400);

    const prevKey = process.env.SUBQ_API_KEY;
    process.env.SUBQ_API_KEY = prevKey && prevKey.length >= 10 ? prevKey : 'sk-proj-vitest-idor-guard-check-0001';
    try {
      const idorReq = new NextRequest('http://127.0.0.1:3000/api/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'custom',
          documents: [
            {
              name: 'forged.txt',
              content: 'Sample clause text.',
              nativeFileId: 'file_unowned_12345678',
              fileOwnershipToken: 'forged_token',
            },
          ],
        }),
      });
      const idorRes = await auditPost(idorReq);
      expect(idorRes.status).toBe(403);
    } finally {
      if (prevKey === undefined) {
        delete process.env.SUBQ_API_KEY;
      } else {
        process.env.SUBQ_API_KEY = prevKey;
      }
    }
  });
});
