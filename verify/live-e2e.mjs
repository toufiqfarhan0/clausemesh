import assert from 'node:assert/strict';
import http2 from 'node:http2';

const BASE = process.env.CLAUSEMESH_URL || 'http://127.0.0.1:3000';

function parseResponsePayload(text, httpStatus) {
  if (!text) return { status: httpStatus, json: null };
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const clean = lines[i].startsWith('data:') ? lines[i].slice(5).trim() : lines[i];
    if (!clean || clean === '[DONE]') continue;
    try {
      const parsed = JSON.parse(clean);
      if (parsed && parsed.type === 'result' && 'body' in parsed) {
        return { status: parsed.status ?? httpStatus, json: parsed.body };
      }
      if (lines.length === 1) return { status: httpStatus, json: parsed };
    } catch {}
  }
  return { status: httpStatus, json: JSON.parse(text) };
}

function h2Json(urlStr, method, headers, bodyStr) {
  return new Promise((resolve, reject) => {
    const u = new URL(urlStr);
    const client = http2.connect(u.origin);
    const pingTimer = setInterval(() => {
      if (!client.closed && !client.destroyed) {
        try { client.ping(() => {}); } catch {}
      }
    }, 20_000);
    const cleanup = () => {
      clearInterval(pingTimer);
      try { client.close(); } catch {}
    };
    client.on('error', (e) => { cleanup(); reject(e); });
    const h2Hdrs = {};
    for (const [k, v] of Object.entries(headers || {})) {
      if (k.toLowerCase() !== 'connection') h2Hdrs[k.toLowerCase()] = v;
    }
    const req = client.request({ ':method': method, ':path': `${u.pathname}${u.search}`, ...h2Hdrs });
    let status = 0;
    let cookie = null;
    const chunks = [];
    req.on('response', (hdrs) => {
      status = Number(hdrs[':status'] || 0);
      const sc = hdrs['set-cookie'];
      cookie = Array.isArray(sc) ? sc[0] : (sc ?? null);
    });
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      cleanup();
      const text = Buffer.concat(chunks).toString('utf8');
      const parsed = parseResponsePayload(text, status);
      resolve({ status: parsed.status, json: parsed.json, cookie });
    });
    req.on('error', (e) => { cleanup(); reject(e); });
    if (bodyStr) req.write(bodyStr);
    req.end();
  });
}

async function fetchJson(path, init = {}) {
  const url = `${BASE}${path}`;
  const isMultipart = typeof FormData !== 'undefined' && init.body instanceof FormData;
  if (url.startsWith('https://') && !isMultipart) {
    const rawHeaders = {};
    if (init.headers) {
      new Headers(init.headers).forEach((v, k) => {
        rawHeaders[k] = v;
      });
    }
    return h2Json(url, init.method || 'GET', rawHeaders, typeof init.body === 'string' ? init.body : undefined);
  }
  const headers = new Headers(init.headers || {});
  headers.set('Connection', 'close');
  const res = await fetch(url, { ...init, headers });
  const text = await res.text();
  const parsed = parseResponsePayload(text, res.status);
  return { status: parsed.status, json: parsed.json, cookie: res.headers.get('set-cookie') };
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
    headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream, application/x-ndjson, application/json' },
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
