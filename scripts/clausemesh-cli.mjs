#!/usr/bin/env node
/**
 * ClauseMesh CLI — Zero-chunking multi-document auditor on SubQ Savant 1.4 (/v1/files + /v1/responses)
 * Usage:
 *   node scripts/clausemesh-cli.mjs --preset ma-acquisition-room
 *   node scripts/clausemesh-cli.mjs --files ./spa.pdf ./sideletter.pdf ./escrow.md --question "Find overrides"
 */
import fs from 'node:fs';
import http2 from 'node:http2';
import path from 'node:path';

if (!process.env.SUBQ_API_KEY && fs.existsSync('.env.local')) {
  for (const line of fs.readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
    const m = /^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/.exec(line.trim());
    if (m && !(m[1] in process.env)) {
      process.env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '');
    }
  }
}

const API_KEY = (process.env.SUBQ_API_KEY || '').trim();
const BASE_URL = (process.env.SUBQ_BASE_URL || 'https://api.subq.ai/v1').replace(/\/+$/, '');

const args = process.argv.slice(2);
const getArg = (flag) => {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : null;
};

async function requestHttpsHttp2(urlStr, method, headers, bodyStr) {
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
    client.on('error', (err) => { cleanup(); reject(err); });
    const lowerHeaders = {};
    for (const [k, v] of Object.entries(headers || {})) {
      if (k.toLowerCase() !== 'connection') lowerHeaders[k.toLowerCase()] = v;
    }
    const req = client.request({ ':method': method, ':path': `${u.pathname}${u.search}`, ...lowerHeaders });
    let status = 0;
    const chunks = [];
    req.on('response', (h) => { status = Number(h[':status'] || 0); });
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      cleanup();
      const raw = Buffer.concat(chunks).toString('utf8');
      resolve({
        ok: status >= 200 && status < 300,
        status,
        text: async () => raw,
      });
    });
    req.on('error', (err) => { cleanup(); reject(err); });
    if (bodyStr) req.write(bodyStr);
    req.end();
  });
}

async function runPresetViaLocalServerOrDirect() {
  const filesIdx = args.indexOf('--files');
  const question = getArg('--question') || 'Find all cross-document contradictions and missing clauses.';
  if (filesIdx >= 0) {
    if (!API_KEY) {
      console.error('Missing SUBQ_API_KEY environment variable for direct --files upload.');
      process.exit(1);
    }
    const baseParsed = new URL(BASE_URL);
    if (baseParsed.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(baseParsed.hostname)) {
      console.error('SUBQ_BASE_URL must use https:// (or localhost http://).');
      process.exit(2);
    }
    const paths = [];
    for (let i = filesIdx + 1; i < args.length && !args[i].startsWith('--'); i += 1) {
      paths.push(args[i]);
    }
    if (paths.length === 0) {
      console.error('Pass at least one file path after --files');
      process.exit(2);
    }
    const uploaded = [];
    for (const p of paths) {
      const abs = path.resolve(p);
      const bytes = fs.readFileSync(abs);
      const fd = new FormData();
      fd.append('purpose', 'assistants');
      fd.append('file', new Blob([bytes]), path.basename(abs));
      const upRes = await fetch(`${BASE_URL}/files`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${API_KEY}` },
        body: fd,
      });
      if (!upRes.ok) throw new Error(`/v1/files failed for ${p}: HTTP ${upRes.status}`);
      const upJson = await upRes.json();
      uploaded.push({ name: path.basename(abs), fileId: upJson.id });
      console.log(`Uploaded ${path.basename(abs)} -> file_id=${upJson.id}`);
    }
    const respRes = await fetch(`${BASE_URL}/responses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${API_KEY}` },
      body: JSON.stringify({
        model: 'subq-savant-1.4',
        input: [
          {
            role: 'user',
            content: [
              ...uploaded.map((u) => ({ type: 'input_file', file_id: u.fileId })),
              { type: 'input_text', text: `Audit all attached documents together: ${question}` },
            ],
          },
        ],
        reasoning: { effort: 'medium' },
        max_output_tokens: 4000,
      }),
    });
    const text = await respRes.text();
    let json = {};
    try {
      json = text ? JSON.parse(text) : {};
    } catch {
      console.error(`/v1/responses failed (HTTP ${respRes.status}) with non-JSON body.`);
      process.exit(1);
    }
    if (!respRes.ok) {
      console.error(`/v1/responses failed (HTTP ${respRes.status}):`, json);
      process.exit(1);
    }
    console.log(JSON.stringify({ id: json.id, usage: json.usage, output: json.output_text || json.output }, null, 2));
    return;
  }

  const presetId = getArg('--preset') || 'ma-acquisition-room';
  const target = (process.env.CLAUSEMESH_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
  const auditUrl = `${target}/api/audit`;
  const payloadStr = JSON.stringify({ mode: 'preset', presetId, reasoningEffort: 'low' });
  const res = auditUrl.startsWith('https://')
    ? await requestHttpsHttp2(auditUrl, 'POST', { 'content-type': 'application/json', accept: 'text/event-stream, application/x-ndjson, application/json' }, payloadStr)
    : await fetch(auditUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream, application/x-ndjson, application/json' }, body: payloadStr });
  const bodyText = await res.text();
  let effectiveStatus = res.status;
  let body = {};
  try {
    const lines = bodyText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    let parsed = null;
    for (let idx = lines.length - 1; idx >= 0; idx -= 1) {
      const clean = lines[idx].startsWith('data:') ? lines[idx].slice(5).trim() : lines[idx];
      if (!clean || clean === '[DONE]') continue;
      try {
        const frame = JSON.parse(clean);
        if (frame && frame.type === 'result' && 'body' in frame) {
          effectiveStatus = frame.status ?? res.status;
          parsed = frame.body;
          break;
        }
        if (lines.length === 1) {
          parsed = frame;
          break;
        }
      } catch {}
    }
    if (!parsed) throw new Error('non-json');
    body = parsed;
  } catch {
    console.error(`Audit error (${res.status}): non-JSON response`);
    process.exit(1);
  }
  if (effectiveStatus < 200 || effectiveStatus >= 300) {
    console.error(`Audit error (${effectiveStatus}):`, body);
    process.exit(1);
  }
  console.log(JSON.stringify({
    runId: body.runId,
    tokens: body.usage.inputTokens,
    contradictions: body.analysis.contradictions.length,
    omissions: body.analysis.omissions.length,
    bm25OmissionRecall: body.ragBaseline.omissionRecall,
    verdict: body.analysis.executiveVerdict,
  }, null, 2));
}

runPresetViaLocalServerOrDirect().catch((err) => {
  console.error(err);
  process.exit(1);
});
