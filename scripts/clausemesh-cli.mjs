#!/usr/bin/env node
/**
 * ClauseMesh CLI — Zero-chunking multi-document auditor on SubQ Savant 1.4 (/v1/files + /v1/responses)
 * Usage:
 *   node scripts/clausemesh-cli.mjs --preset ma-acquisition-room
 *   node scripts/clausemesh-cli.mjs --files ./spa.pdf ./sideletter.pdf ./escrow.md --question "Find overrides"
 */
import fs from 'node:fs';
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

if (!API_KEY) {
  console.error('Missing SUBQ_API_KEY environment variable.');
  process.exit(1);
}

const args = process.argv.slice(2);
const getArg = (flag) => {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : null;
};

async function runPresetViaLocalServerOrDirect() {
  const filesIdx = args.indexOf('--files');
  const question = getArg('--question') || 'Find all cross-document contradictions and missing clauses.';
  if (filesIdx >= 0) {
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
    const json = await respRes.json();
    console.log(JSON.stringify({ id: json.id, usage: json.usage, output: json.output_text || json.output }, null, 2));
    return;
  }

  const presetId = getArg('--preset') || 'ma-acquisition-room';
  const target = (process.env.CLAUSEMESH_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
  const res = await fetch(`${target}/api/audit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode: 'preset', presetId, reasoningEffort: 'low' }),
  });
  const body = await res.json();
  if (!res.ok) {
    console.error(`Audit error (${res.status}):`, body);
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
