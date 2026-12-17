import assert from 'node:assert/strict';

const BASE = process.env.CLAUSEMESH_URL || 'http://127.0.0.1:3000';

async function fetchJson(path, init = {}) {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const headers = new Headers(init.headers || {});
      headers.set('Connection', 'close');
      const res = await fetch(`${BASE}${path}`, { ...init, headers });
      const text = await res.text();
      return { status: res.status, json: text ? JSON.parse(text) : null, cookie: res.headers.get('set-cookie') };
    } catch (err) {
      if (attempt === 0 && (err?.cause?.code === 'ECONNRESET' || err?.name === 'TypeError')) {
        await new Promise((r) => setTimeout(r, 400));
        continue;
      }
      throw err;
    }
  }
  throw new Error(`fetchJson failed for ${path}`);
}

async function run() {
  console.log(`Running ClauseMesh Live-Only E2E verification against ${BASE}...`);
  for (const route of ['/', '/workbench', '/how-it-works', '/pipeline', '/pitch', '/icon.svg']) {
    const r = await fetch(`${BASE}${route}`);
    assert.equal(r.status, 200, `GET ${route} failed (${r.status})`);
  }
  const health = await fetchJson('/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.json.liveOnly, true);
  assert.equal(health.json.subqConfigured, true, 'SUBQ_API_KEY must be active for live test');

  const demoReject = await fetchJson('/api/audit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode: 'preset', presetId: 'ma-acquisition-room', demoOnly: true }),
  });
  assert.equal(demoReject.status, 400, 'demoOnly=true must fail closed with 400');

  // Native /v1/files upload test (lightweight policy document)
  const fd = new FormData();
  fd.append('file', new Blob(['[Page 1] SLA Exhibit: Uptime 99.95%; Termination Cure 10 days.']), 'smoke-sla.txt');
  const upRes = await fetchJson('/api/files', { method: 'POST', body: fd });
  assert.equal(upRes.status, 200, `POST /api/files failed: ${JSON.stringify(upRes.json)}`);
  assert.ok(upRes.json.fileId, 'POST /api/files must return live SubQ fileId');
  assert.ok(upRes.json.fileOwnershipToken, 'POST /api/files must return fileOwnershipToken');
  console.log(`PASS  /api/files uploaded live SubQ file_id=${upRes.json.fileId}`);

  // IDOR check: unowned nativeFileId without valid session/token must return 403
  const forgedNative = await fetchJson('/api/audit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mode: 'custom',
      documents: [
        {
          name: 'smoke-sla.txt',
          content: '[Page 1] SLA Exhibit: Uptime 99.95%.',
          nativeFileId: upRes.json.fileId,
          fileOwnershipToken: 'forged_token',
        },
      ],
    }),
  });
  assert.equal(forgedNative.status, 403, 'Forged nativeFileId ownership token must fail closed with 403');
  console.log('PASS  Custom nativeFileId IDOR guard returned 403');

  // Live full corpus audit test
  const liveAudit = await fetchJson('/api/audit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode: 'preset', presetId: 'ma-acquisition-room', reasoningEffort: 'low' }),
  });
  assert.equal(liveAudit.status, 200, `Live audit failed: ${JSON.stringify(liveAudit.json)}`);
  assert.equal(liveAudit.json.mode, 'live-subq');
  assert.ok(liveAudit.json.analysis.contradictions.length >= 1, 'Expected at least 1 contradiction');
  assert.ok(liveAudit.json.ragBaseline.omissionRecall === 0, 'BM25 omission recall must be 0%');
  console.log(`PASS  Live Savant audit (${liveAudit.json.usage.inputTokens} input tokens, ${liveAudit.json.analysis.contradictions.length} contradictions, ${liveAudit.json.analysis.omissions.length} omissions)`);

  // Cross-session isolation + valid HMAC follow-up test
  const badFollowup = await fetchJson('/api/followup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      previousResponseId: liveAudit.json.responseId,
      ownershipToken: liveAudit.json.ownershipToken,
      question: 'Unauthorized check',
    }),
  });
  assert.equal(badFollowup.status, 403, 'Missing session cookie must fail closed with 403');

  const cookiePair = liveAudit.cookie?.split(';')[0] ?? '';
  const okFollowup = await fetchJson('/api/followup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookiePair },
    body: JSON.stringify({
      previousResponseId: liveAudit.json.responseId,
      ownershipToken: liveAudit.json.ownershipToken,
      question: 'In 2 sentences, summarize the Day-180 escrow gap.',
    }),
  });
  assert.equal(okFollowup.status, 200, `Authorized follow-up failed: ${JSON.stringify(okFollowup.json)}`);
  assert.ok(okFollowup.json.ownershipToken, 'Follow-up must rotate ownershipToken');
  assert.ok(okFollowup.json.answer.length > 20, 'Follow-up must return real text');

  // Turn 2 chained follow-up with rotated ownershipToken
  const turn2Followup = await fetchJson('/api/followup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookiePair },
    body: JSON.stringify({
      previousResponseId: okFollowup.json.responseId,
      ownershipToken: okFollowup.json.ownershipToken,
      question: 'In 1 sentence, which exact document sets the escrow amount?',
    }),
  });
  assert.equal(turn2Followup.status, 200, `Turn 2 follow-up failed: ${JSON.stringify(turn2Followup.json)}`);
  assert.ok(turn2Followup.json.answer.length > 10, 'Turn 2 follow-up must return real text');
  console.log('ALL CLAUSEMESH LIVE-ONLY E2E CHECKS PASSED');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
