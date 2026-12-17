'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FileArrowUp,
  CheckCircle,
  WarningCircle,
  Trash,
  PaperPlaneRight,
  GitBranch,
  ChartBar,
} from '@phosphor-icons/react';
import { fetchNdjsonOrJson } from '@/lib/fetch-ndjson';
import type { LiveCorpusSpec } from '@/lib/preset-view-data';
import type { LiveAuditResult } from '@/types/clausemesh';
import { ContradictionGraphSvg } from './ContradictionGraphSvg';
import { Footer } from './Footer';
import { Navbar } from './Navbar';

interface UploadedDocItem {
  localId: string;
  name: string;
  content: string;
  nativeFileId?: string;
  fileOwnershipToken?: string;
  mimeType?: string;
  bytes?: number;
}

interface WorkbenchClientProps {
  specs: LiveCorpusSpec[];
  subqOnline: boolean;
  initialPresetId?: string;
}

export function WorkbenchClient({ specs, subqOnline, initialPresetId }: WorkbenchClientProps) {
  const defaultPreset =
    specs.find((s) => s.preset.id === initialPresetId)?.preset ?? specs[0]!.preset;

  const [mode, setMode] = useState<'preset' | 'custom'>('preset');
  const [selectedPresetId, setSelectedPresetId] = useState<string>(defaultPreset.id);
  const [question, setQuestion] = useState<string>(defaultPreset.defaultQuestion);
  const [reasoningEffort, setReasoningEffort] = useState<'low' | 'medium' | 'high'>('low');
  const [customTitle, setCustomTitle] = useState<string>('Uploaded Transaction Corpus');
  const [uploadedDocs, setUploadedDocs] = useState<UploadedDocItem[]>([]);
  const [uploading, setUploading] = useState<boolean>(false);
  const [running, setRunning] = useState<boolean>(false);
  const [liveStatus, setLiveStatus] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<LiveAuditResult | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'matrix' | 'omissions' | 'rag' | 'radar'>('matrix');
  const [auditedDocsSnapshot, setAuditedDocsSnapshot] = useState<
    Array<{ name: string; content: string; nativeFileId?: string; pageCount?: number }>
  >([]);
  const [inspectedCitation, setInspectedCitation] = useState<{
    docName: string;
    pageLabel: string;
    quote: string;
    findingTitle: string;
    severity: string;
  } | null>(null);
  const pageViewerRef = useRef<HTMLDivElement | null>(null);

  const [followUpQ, setFollowUpQ] = useState<string>('');
  const [followUpLoading, setFollowUpLoading] = useState<boolean>(false);
  const auditAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      auditAbortRef.current?.abort();
    };
  }, []);

  const activePreset = specs.find((s) => s.preset.id === selectedPresetId)?.preset ?? defaultPreset;

  const inspectCitation = useCallback(
    (citation: { docName: string; pageLabel: string; quote: string; findingTitle: string; severity: string }) => {
      setInspectedCitation(citation);
      requestAnimationFrame(() => {
        pageViewerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    },
    [],
  );

  const inspectedDocument = useMemo(() => {
    if (!inspectedCitation) return null;
    const allDocs =
      auditedDocsSnapshot.length > 0
        ? auditedDocsSnapshot
        : mode === 'preset'
          ? activePreset.documents.map((d) => ({ name: d.name, content: d.content, nativeFileId: d.nativeFileId, pageCount: d.pageCount }))
          : uploadedDocs.map((d) => ({ name: d.name, content: d.content, nativeFileId: d.nativeFileId, pageCount: undefined }));
    const needle = inspectedCitation.docName.toLowerCase();
    return (
      allDocs.find((d) => d.name.toLowerCase() === needle) ??
      allDocs.find((d) => d.name.toLowerCase().includes(needle) || needle.includes(d.name.toLowerCase())) ??
      null
    );
  }, [activePreset.documents, auditedDocsSnapshot, inspectedCitation, mode, uploadedDocs]);

  const heatmapDocs = useMemo(() => {
    if (!result) return [];
    const seen = new Set<string>();
    const names: string[] = [];
    const add = (n?: string) => {
      if (n && !seen.has(n)) {
        seen.add(n);
        names.push(n);
      }
    };
    for (const r of result.analysis.coverageMatrix) add(r.docName);
    for (const s of result.snapScores) add(s.docName);
    for (const c of result.analysis.contradictions) {
      add(c.docA);
      add(c.docB);
      add(c.docC);
    }
    for (const o of result.analysis.omissions) {
      for (const d of o.presentInDocs) add(d);
      for (const d of o.missingFromDocs) add(d);
    }
    return names;
  }, [result]);

  useEffect(() => {
    if (mode === 'preset') {
      setQuestion(activePreset.defaultQuestion);
    }
  }, [activePreset, mode]);

  const handleFileUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploading(true);
    setErrorMsg(null);
    try {
      setMode('custom');
      for (const file of Array.from(fileList)) {
        const fd = new FormData();
        fd.append('file', file);
        const res = await fetch('/api/files', { method: 'POST', body: fd });
        const rawText = await res.text();
        let json = {} as {
          ok?: boolean;
          fileId?: string;
          fileOwnershipToken?: string;
          filename?: string;
          bytes?: number;
          mimeType?: string;
          extractedText?: string;
          error?: string;
        };
        try {
          json = JSON.parse(rawText) as typeof json;
        } catch {
          throw new Error(`Upload failed (${res.status}) for ${file.name}.`);
        }
        if (!res.ok || !json.fileId) {
          throw new Error(json.error || `Failed to upload ${file.name} via /v1/files.`);
        }
        const item: UploadedDocItem = {
          localId: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: json.filename || file.name,
          content: json.extractedText || '',
          nativeFileId: json.fileId,
          fileOwnershipToken: json.fileOwnershipToken,
          mimeType: json.mimeType,
          bytes: json.bytes,
        };
        setUploadedDocs((prev) => [...prev, item]);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Native file upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const runLiveAudit = async () => {
    if (running) return;
    auditAbortRef.current?.abort();
    const controller = new AbortController();
    auditAbortRef.current = controller;
    setRunning(true);
    setLiveStatus('Running SubQ Savant 1.4 4M synthesis + Snap...');
    setErrorMsg(null);
    try {
      const payload =
        mode === 'preset'
          ? {
              mode: 'preset',
              presetId: selectedPresetId,
              question,
              reasoningEffort,
            }
          : {
              mode: 'custom',
              title: customTitle.trim() || 'Uploaded Custom Data Room',
              question,
              reasoningEffort,
              documents: uploadedDocs.map((d) => ({
                name: d.name,
                content: d.content,
                nativeFileId: d.nativeFileId,
                fileOwnershipToken: d.fileOwnershipToken,
                mimeType: d.mimeType,
              })),
            };

      const docsSnap =
        mode === 'preset'
          ? activePreset.documents.map((d) => ({ name: d.name, content: d.content, nativeFileId: d.nativeFileId, pageCount: d.pageCount }))
          : uploadedDocs.map((d) => ({ name: d.name, content: d.content, nativeFileId: d.nativeFileId, pageCount: undefined }));
      const { ok, status, data: json } = await fetchNdjsonOrJson<LiveAuditResult & { error?: string }>(
        '/api/audit',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          onStatus: setLiveStatus,
          body: JSON.stringify(payload),
        },
      );
      if (!ok) {
        throw new Error(json.error || `Audit failed with HTTP ${status}`);
      }
      if (auditAbortRef.current !== controller) return;
      setAuditedDocsSnapshot(docsSnap);
      setResult(json);
      const firstEdge = json.analysis.contradictions[0] ?? null;
      setSelectedEdgeId(firstEdge?.id ?? null);
      setInspectedCitation(
        firstEdge
          ? {
              docName: firstEdge.docA,
              pageLabel: firstEdge.pageA,
              quote: firstEdge.quoteA,
              findingTitle: firstEdge.title,
              severity: firstEdge.severity,
            }
          : null,
      );
      setActiveTab('matrix');
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setErrorMsg(err instanceof Error ? err.message : 'Live audit request failed.');
      }
    } finally {
      if (auditAbortRef.current === controller) {
        auditAbortRef.current = null;
        setRunning(false);
        setLiveStatus(null);
      }
    }
  };

  const handleFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (running || followUpLoading || !result || !followUpQ.trim()) return;
    const activeRunId = result.runId;
    const askedQuestion = followUpQ.trim();
    setFollowUpLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/followup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          previousResponseId: result.responseId,
          ownershipToken: result.ownershipToken,
          question: askedQuestion,
        }),
      });
      const rawText = await res.text();
      let json = {} as {
        ok?: boolean;
        answer?: string;
        responseId?: string;
        ownershipToken?: string;
        usage?: LiveAuditResult['usage'];
        error?: string;
      };
      try {
        json = JSON.parse(rawText) as typeof json;
      } catch {
        throw new Error(`Follow-up failed with HTTP ${res.status}`);
      }
      if (!res.ok || !json.answer) {
        throw new Error(json.error || `Follow-up failed with HTTP ${res.status}`);
      }
      setResult((prev) =>
        prev && prev.runId === activeRunId
          ? {
              ...prev,
              responseId: json.responseId || prev.responseId,
              ownershipToken: json.ownershipToken || prev.ownershipToken,
              followUps: [
                ...prev.followUps,
                {
                  question: askedQuestion,
                  answer: json.answer!,
                  responseId: json.responseId || prev.responseId,
                  usage: json.usage!,
                },
              ],
            }
          : prev,
      );
      setFollowUpQ('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Follow-up interrogation failed.');
    } finally {
      setFollowUpLoading(false);
    }
  };

  const exportMarkdown = useCallback(() => {
    if (!result) return;
    const lines = [
      `# ClauseMesh Audit Brief — ${result.corpusTitle}`,
      `Run ID: ${result.runId} | Model: subq-savant-1.4 + subq-snap-1.3`,
      '',
      '## Executive Verdict',
      result.analysis.executiveVerdict,
      '',
      '## Core Cross-Document Tension',
      result.analysis.coreTension,
      '',
      '## Contradictions',
      ...result.analysis.contradictions.flatMap((c) => [
        `### [${c.severity}] ${c.title}`,
        `- ${c.docA} (${c.pageA}): "${c.quoteA}"`,
        `- ${c.docB} (${c.pageB}): "${c.quoteB}"`,
        c.docC ? `- ${c.docC} (${c.pageC}): "${c.quoteC}"` : '',
        `- Mechanism: ${c.mechanism}`,
        '',
      ]),
      '## Omissions (Absent Clauses)',
      ...result.analysis.omissions.flatMap((o) => [
        `### [${o.severity}] ${o.requiredClause}`,
        `- Missing from: ${o.missingFromDocs.join(', ')}`,
        `- Risk: ${o.riskSummary}`,
        `- Redline: ${o.suggestedRedline}`,
        '',
      ]),
      '## Empirical BM25 RAG Baseline',
      `- Top-${result.ragBaseline.topK} Omission Recall: ${Math.round(result.ragBaseline.omissionRecall * 100)}%`,
      `- Why RAG failed: ${result.ragBaseline.whyRagMissed}`,
    ].join('\n');

    const blob = new Blob([lines], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `clausemesh-brief-${result.runId}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }, [result]);

  return (
    <div className="min-h-screen bg-[var(--color-paper)] text-[var(--color-ink)]">
      <a href="#workbench-main" className="skip-link">
        Skip to main content
      </a>

      <Navbar
        activeRoute="workbench"
        showWorkbenchControls
        subqOnline={subqOnline}
        hasAuditResult={Boolean(result)}
        onExportReport={exportMarkdown}
      />

      <main id="workbench-main" className="mx-auto max-w-[1280px] px-5 py-10 md:px-16 md:py-12">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[400px_1fr]">
          {/* Left Rail: Corpus & Native Upload Controls */}
          <section className="dusk-glass h-fit p-6">
            <h1 className="text-[24px] leading-[1.15] text-[var(--color-ink)]">
              Inspect data room
            </h1>
            <p className="mt-1.5 text-[14px] text-[var(--color-muted)]">
              Load all documents into one unbroken 4M-token window.
            </p>

            {/* Mode switcher */}
            <div className="mt-5 grid grid-cols-2 gap-2 rounded-full border border-[var(--color-rule)] bg-[var(--color-paper-2)] p-1">
              <button
                type="button"
                disabled={running || uploading}
                onClick={() => setMode('preset')}
                className={`min-h-[38px] rounded-full text-[13px] font-medium transition-colors disabled:opacity-50 ${
                  mode === 'preset'
                    ? 'bg-[var(--color-accent)] text-[var(--color-accent-ink)]'
                    : 'text-[var(--color-ink-2)] hover:text-[var(--color-ink)]'
                }`}
              >
                Curated corpora
              </button>
              <button
                type="button"
                disabled={running || uploading}
                onClick={() => setMode('custom')}
                className={`min-h-[38px] rounded-full text-[13px] font-medium transition-colors disabled:opacity-50 ${
                  mode === 'custom'
                    ? 'bg-[var(--color-accent)] text-[var(--color-accent-ink)]'
                    : 'text-[var(--color-ink-2)] hover:text-[var(--color-ink)]'
                }`}
              >
                Upload /v1/files
              </button>
            </div>

            {mode === 'preset' ? (
              <div className="mt-5 space-y-3">
                <p className="m-0 block text-[13px] font-medium text-[var(--color-muted)]">
                  Select multi-document corpus
                </p>
                {specs.map((s) => {
                  const chosen = s.preset.id === selectedPresetId;
                  return (
                    <button
                      key={s.preset.id}
                      type="button"
                      disabled={running}
                      onClick={() => setSelectedPresetId(s.preset.id)}
                      className={`w-full rounded-[12px] border p-3.5 text-left transition-colors disabled:opacity-60 ${
                        chosen
                          ? 'border-[var(--color-accent)] bg-white/[0.06]'
                          : 'border-[var(--color-rule)] bg-white/[0.02] hover:bg-white/[0.04]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[14px] font-medium text-[var(--color-ink)]">
                          {s.preset.title}
                        </span>
                        <span className="num shrink-0 whitespace-nowrap text-[12px] text-[var(--color-accent)]">
                          {s.preset.documents.length} files
                        </span>
                      </div>
                      <p className="mt-1 text-[12px] leading-[1.4] text-[var(--color-muted)]">
                        {s.preset.domain} · {s.totalPages} pages
                      </p>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                <div>
                  <label htmlFor="custom-corpus-title" className="block text-[13px] font-medium text-[var(--color-muted)]">
                    Corpus title
                  </label>
                  <input
                    id="custom-corpus-title"
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    className="mt-1.5 w-full rounded-[10px] border border-[var(--color-rule)] bg-[var(--color-paper-2)] px-3.5 py-2.5 text-[14px] text-[var(--color-ink)]"
                  />
                </div>

                <label className="flex cursor-pointer flex-col items-center justify-center rounded-[12px] border border-dashed border-[var(--color-accent)]/50 bg-white/[0.03] px-4 py-6 text-center focus-within:ring-2 focus-within:ring-[var(--color-focus)] hover:bg-white/[0.06]">
                  <FileArrowUp size={24} className="text-[var(--color-accent)]" aria-hidden="true" />
                  <span className="mt-2 text-[14px] font-medium text-[var(--color-ink)]">
                    {uploading ? 'Uploading to SubQ /v1/files...' : 'Attach PDF, MD, TXT, CSV, or DOCX'}
                  </span>
                  <span className="mt-1 text-[12px] text-[var(--color-muted)]">
                    Multi-file upload into native SubQ input_file parts
                  </span>
                  <input
                    type="file"
                    multiple
                    accept=".pdf,.txt,.md,.csv,.tsv,.json,.xml,.doc,.docx"
                    onChange={(e) => {
                      const files = e.target.files;
                      handleFileUpload(files);
                      e.target.value = '';
                    }}
                    className="sr-only"
                    disabled={uploading}
                  />
                </label>

                {uploadedDocs.length > 0 && (
                  <ul className="m-0 list-none space-y-2 p-0">
                    {uploadedDocs.map((d) => (
                      <li
                        key={d.localId}
                        className="flex items-center justify-between gap-2 rounded-[10px] border border-[var(--color-rule)] bg-[var(--color-paper-2)] px-3 py-2 text-[13px]"
                      >
                        <div className="min-w-0">
                          <p className="m-0 truncate font-medium text-[var(--color-ink)]">{d.name}</p>
                          <p className="num m-0 text-[11px] text-[var(--color-accent)]">
                            file_id: {d.nativeFileId}
                          </p>
                        </div>
                        <button
                          type="button"
                          aria-label={`Remove ${d.name}`}
                          onClick={() => setUploadedDocs((prev) => prev.filter((x) => x.localId !== d.localId))}
                          className="p-1 text-[var(--color-muted)] hover:text-[var(--color-accent-2)]"
                        >
                          <Trash size={14} aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div className="mt-5">
              <label htmlFor="audit-question" className="block text-[13px] font-medium text-[var(--color-muted)]">
                Audit prompt
              </label>
              <textarea
                id="audit-question"
                rows={3}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                className="mt-1.5 w-full rounded-[10px] border border-[var(--color-rule)] bg-[var(--color-paper-2)] px-3.5 py-2.5 text-[14px] text-[var(--color-ink)]"
              />
            </div>

            <div className="mt-4 flex items-center justify-between gap-3">
              <label htmlFor="effort-select" className="text-[13px] font-medium text-[var(--color-muted)]">
                Reasoning depth
              </label>
              <select
                id="effort-select"
                value={reasoningEffort}
                onChange={(e) => setReasoningEffort(e.target.value as 'low' | 'medium' | 'high')}
                className="min-h-[38px] rounded-[10px] border border-[var(--color-rule)] bg-[var(--color-paper-2)] px-3 text-[13px] text-[var(--color-ink)]"
              >
                <option value="low">Low (fast)</option>
                <option value="medium">Medium</option>
                <option value="high">High (deep audit)</option>
              </select>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="mt-4 rounded-[10px] border border-[var(--color-accent-2)]/40 bg-[rgba(245,186,137,0.1)] px-3.5 py-2.5 text-[13px] text-[var(--color-accent-2)]"
              >
                {errorMsg}
              </div>
            )}

            <button
              type="button"
              onClick={runLiveAudit}
              disabled={running || followUpLoading || (mode === 'custom' && uploadedDocs.length === 0)}
              className="dusk-btn mt-5 w-full"
            >
              {running ? (liveStatus || 'Running live Savant + Snap audit...') : 'Run live Savant 4M audit'}
            </button>
          </section>

          {/* Right Pane: Results Stage */}
          <section className="space-y-6">
            {!result ? (
              <div className="dusk-glass flex min-h-[540px] flex-col justify-between p-8">
                <div>
                  <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[13px] text-[var(--color-accent)]">
                    Ready for live audit
                  </span>
                  <h2 className="mt-4 text-[30px] leading-[1.1] text-[var(--color-ink)]">
                    {activePreset.title}
                  </h2>
                  <p className="mt-2.5 max-w-[58ch] text-[15px] leading-[1.55] text-[var(--color-ink-2)]">
                    {activePreset.summary}
                  </p>

                  <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {activePreset.documents.map((d) => (
                      <div
                        key={d.id}
                        className="rounded-[12px] border border-[var(--color-rule)] bg-[var(--color-paper-2)] p-4"
                      >
                        <p className="m-0 text-[15px] font-medium text-[var(--color-ink)]">{d.name}</p>
                        <p className="num mt-1 text-[12px] text-[var(--color-muted)]">
                          {d.pageCount} pages · {d.charCount.toLocaleString()} chars · {d.category}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-8 border-t border-[var(--color-rule)] pt-4 text-[13px] text-[var(--color-muted)]">
                  Click &ldquo;Run live Savant 4M audit&rdquo; to invoke subq-savant-1.4 (/v1/responses) and subq-snap-1.3 (/v1/systemone) simultaneously with zero cached fakes.
                </div>
              </div>
            ) : (
              <>
                {/* Executive Verdict & Telemetry */}
                <div className="dusk-glass p-6 md:p-8">
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
                    <div>
                      <span className="text-[13px] text-[var(--color-muted)]">
                        {result.runId} · {result.packed.totalDocuments} documents · {result.packed.totalPages} pages
                      </span>
                      <h2 className="mt-1 text-[26px] text-[var(--color-ink)]">{result.corpusTitle}</h2>
                    </div>
                    <div className="flex flex-wrap gap-2 text-[13px]">
                      <span className="num rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[var(--color-accent)]">
                        {result.usage.inputTokens.toLocaleString()} input tok
                      </span>
                      <span className="num rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[var(--color-ink-2)]">
                        {(result.usage.latencyMs / 1000).toFixed(2)}s
                      </span>
                      <span className="num rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[var(--color-accent-2)]">
                        BM25 omission recall: {Math.round(result.ragBaseline.omissionRecall * 100)}%
                      </span>
                    </div>
                  </div>

                  <p className="mt-4 text-[16px] leading-[1.55] text-[var(--color-ink)]">
                    {result.analysis.executiveVerdict}
                  </p>
                  <p className="mt-2 text-[14px] text-[var(--color-ink-2)]">
                    {result.analysis.coreTension}
                  </p>

                  {/* Sub-view tabs */}
                  <div className="mt-6 flex flex-wrap gap-2 border-t border-white/[0.08] pt-4">
                    {(
                      [
                        ['matrix', `Contradictions (${result.analysis.contradictions.length})`, GitBranch],
                        ['omissions', `Omissions (${result.analysis.omissions.length})`, WarningCircle],
                        ['rag', 'Why RAG failed', ChartBar],
                        ['radar', `Snap radar (${result.snapScores.length})`, CheckCircle],
                      ] as const
                    ).map(([key, label, Icon]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setActiveTab(key)}
                        className={`inline-flex min-h-[38px] items-center gap-2 rounded-full px-4 text-[13px] font-medium transition-colors ${
                          activeTab === key
                            ? 'bg-[var(--color-accent)] text-[var(--color-accent-ink)]'
                            : 'border border-[var(--color-rule)] text-[var(--color-ink-2)] hover:text-[var(--color-ink)]'
                        }`}
                      >
                        <Icon size={14} aria-hidden="true" />
                        <span>{label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {activeTab === 'matrix' && (
                  <div className="space-y-6">
                    {/* Clickable Red/Amber Contradiction & Omission Heatmap */}
                    <div className="dusk-glass overflow-x-auto p-6">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="text-[18px] text-[var(--color-ink)]">
                            Contradiction matrix &amp; omission heatmap
                          </h3>
                          <p className="mt-1 text-[12px] text-[var(--color-muted)]">
                            Click any red or amber cell to jump directly to the exact cited page and passage below.
                          </p>
                        </div>
                        <div className="flex items-center gap-3 text-[11px] text-[var(--color-muted)]">
                          <span className="inline-flex items-center gap-1.5">
                            <span className="h-2.5 w-2.5 rounded-sm bg-[#ef4444]/80" aria-hidden="true" /> Critical
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <span className="h-2.5 w-2.5 rounded-sm bg-[#f59e0b]/80" aria-hidden="true" /> High / Omitted
                          </span>
                        </div>
                      </div>

                      <table className="mt-4 w-full border-collapse text-left text-[12px]">
                        <thead>
                          <tr className="border-b border-white/[0.08] text-[var(--color-muted)]">
                            <th className="py-2 pr-4 font-medium">Instrument</th>
                            {result.analysis.contradictions.map((c, idx) => (
                              <th key={c.id} className="px-2 py-2 text-center font-medium">
                                C{idx + 1}
                              </th>
                            ))}
                            {result.analysis.omissions.map((o, idx) => (
                              <th key={o.id} className="px-2 py-2 text-center font-medium">
                                O{idx + 1}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.06]">
                          {heatmapDocs.map((docName) => (
                            <tr key={docName} className="hover:bg-white/[0.02]">
                              <td className="py-2.5 pr-4 font-medium text-[var(--color-ink)]">{docName}</td>
                              {result.analysis.contradictions.map((c) => {
                                const matchRole =
                                  c.docA === docName
                                    ? { pageLabel: c.pageA, quote: c.quoteA }
                                    : c.docB === docName
                                      ? { pageLabel: c.pageB, quote: c.quoteB }
                                      : c.docC === docName && c.quoteC
                                        ? { pageLabel: c.pageC || 'Excerpt', quote: c.quoteC }
                                        : null;
                                return (
                                  <td key={c.id} className="px-1.5 py-2 text-center">
                                    {matchRole ? (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setSelectedEdgeId(c.id);
                                          inspectCitation({
                                            docName,
                                            pageLabel: matchRole.pageLabel,
                                            quote: matchRole.quote,
                                            findingTitle: c.title,
                                            severity: c.severity,
                                          });
                                        }}
                                        title={`Inspect ${docName} (${matchRole.pageLabel}) — ${c.title}`}
                                        className={`num inline-flex min-h-[28px] min-w-[64px] items-center justify-center rounded-md px-2 text-[11px] font-medium transition-transform hover:scale-105 ${
                                          c.severity === 'critical'
                                            ? 'border border-[#ef4444]/40 bg-[#ef4444]/20 text-[#fca5a5]'
                                            : 'border border-[#f59e0b]/40 bg-[#f59e0b]/20 text-[#fcd34d]'
                                        }`}
                                      >
                                        {matchRole.pageLabel}
                                      </button>
                                    ) : (
                                      <span className="text-[var(--color-muted)]/40">—</span>
                                    )}
                                  </td>
                                );
                              })}
                              {result.analysis.omissions.map((o) => {
                                const isMissing = o.missingFromDocs.includes(docName);
                                const isPresent = o.presentInDocs.includes(docName);
                                return (
                                  <td key={o.id} className="px-1.5 py-2 text-center">
                                    {isMissing ? (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveTab('omissions');
                                          inspectCitation({
                                            docName,
                                            pageLabel: 'Omitted clause',
                                            quote: o.suggestedRedline,
                                            findingTitle: `Missing: ${o.requiredClause}`,
                                            severity: o.severity,
                                          });
                                        }}
                                        title={`Absent in ${docName}: ${o.requiredClause}`}
                                        className="inline-flex min-h-[28px] min-w-[64px] items-center justify-center rounded-md border border-[#f59e0b]/45 bg-[#f59e0b]/15 px-2 text-[11px] font-medium text-[#fcd34d] hover:scale-105"
                                      >
                                        Omitted
                                      </button>
                                    ) : isPresent ? (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          inspectCitation({
                                            docName,
                                            pageLabel: 'Baseline',
                                            quote: o.requiredClause,
                                            findingTitle: `Present baseline: ${o.requiredClause}`,
                                            severity: 'low',
                                          })
                                        }
                                        className="inline-flex min-h-[28px] min-w-[64px] items-center justify-center rounded-md border border-white/10 bg-white/[0.04] px-2 text-[11px] text-[var(--color-muted)]"
                                      >
                                        Present
                                      </button>
                                    ) : (
                                      <span className="text-[var(--color-muted)]/40">—</span>
                                    )}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="dusk-glass p-6">
                      <h3 className="text-[18px] text-[var(--color-ink)]">Cross-document conflict graph</h3>
                      <ContradictionGraphSvg
                        docNames={result.analysis.coverageMatrix.map((r) => r.docName).concat(
                          result.analysis.contradictions.flatMap((c) => [c.docA, c.docB, c.docC].filter((x): x is string => Boolean(x))),
                        )}
                        contradictions={result.analysis.contradictions}
                        omissions={result.analysis.omissions}
                        selectedEdgeId={selectedEdgeId}
                        onSelectEdge={setSelectedEdgeId}
                      />
                    </div>

                    <div className="space-y-4">
                      {result.analysis.contradictions.map((edge) => (
                        <article
                          key={edge.id}
                          className={`dusk-glass p-6 ${
                            selectedEdgeId === edge.id ? 'ring-1 ring-[var(--color-accent-2)]' : ''
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="text-[19px] text-[var(--color-ink)]">{edge.title}</h3>
                            <div className="flex items-center gap-2 text-[12px]">
                              <span className="rounded-full bg-[rgba(244,186,135,0.16)] px-2.5 py-0.5 font-medium text-[var(--color-accent-2)]">
                                {edge.severity}
                              </span>
                              {edge.snapProbability !== undefined && (
                                <span className="num rounded-full border border-white/10 px-2.5 py-0.5 text-[var(--color-accent)]">
                                  Snap {(edge.snapProbability * 100).toFixed(0)}% confirmed
                                </span>
                              )}
                            </div>
                          </div>
                          <p className="mt-2.5 text-[14px] leading-[1.55] text-[var(--color-ink-2)]">
                            {edge.mechanism}
                          </p>
                          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                            <button
                              type="button"
                              onClick={() =>
                                inspectCitation({
                                  docName: edge.docA,
                                  pageLabel: edge.pageA,
                                  quote: edge.quoteA,
                                  findingTitle: edge.title,
                                  severity: edge.severity,
                                })
                              }
                              className="rounded-[10px] border border-white/[0.07] bg-white/[0.03] p-3.5 text-left transition-colors hover:border-[var(--color-accent)]/50"
                            >
                              <p className="m-0 flex items-center justify-between gap-2 text-[12px] font-medium text-[var(--color-accent)]">
                                <span className="truncate">{edge.docA} · {edge.pageA}</span>
                                <span className="shrink-0 whitespace-nowrap text-[11px] opacity-80">Inspect page -&gt;</span>
                              </p>
                              <p className="mt-1.5 text-[13px] text-[var(--color-ink)]">&ldquo;{edge.quoteA}&rdquo;</p>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                inspectCitation({
                                  docName: edge.docB,
                                  pageLabel: edge.pageB,
                                  quote: edge.quoteB,
                                  findingTitle: edge.title,
                                  severity: edge.severity,
                                })
                              }
                              className="rounded-[10px] border border-[var(--color-accent-2)]/25 bg-[rgba(244,186,135,0.06)] p-3.5 text-left transition-colors hover:border-[var(--color-accent-2)]/70"
                            >
                              <p className="m-0 flex items-center justify-between gap-2 text-[12px] font-medium text-[var(--color-accent-2)]">
                                <span className="truncate">{edge.docB} · {edge.pageB}</span>
                                <span className="shrink-0 whitespace-nowrap text-[11px] opacity-80">Inspect page -&gt;</span>
                              </p>
                              <p className="mt-1.5 text-[13px] text-[var(--color-ink)]">&ldquo;{edge.quoteB}&rdquo;</p>
                            </button>
                          </div>
                          {edge.docC && edge.quoteC && (
                            <button
                              type="button"
                              onClick={() =>
                                inspectCitation({
                                  docName: edge.docC!,
                                  pageLabel: edge.pageC || 'Excerpt',
                                  quote: edge.quoteC!,
                                  findingTitle: edge.title,
                                  severity: edge.severity,
                                })
                              }
                              className="mt-3 w-full rounded-[10px] border border-white/[0.07] bg-white/[0.03] p-3.5 text-left transition-colors hover:border-[var(--color-accent)]/50"
                            >
                              <p className="m-0 flex items-center justify-between gap-2 text-[12px] font-medium text-[var(--color-ink-2)]">
                                <span className="truncate">{edge.docC} · {edge.pageC}</span>
                                <span className="shrink-0 whitespace-nowrap text-[11px] opacity-80">Inspect page -&gt;</span>
                              </p>
                              <p className="mt-1.5 text-[13px] text-[var(--color-ink)]">&ldquo;{edge.quoteC}&rdquo;</p>
                            </button>
                          )}
                        </article>
                      ))}
                    </div>
                  </div>
                )}

                {activeTab === 'omissions' && (
                  <div className="space-y-4">
                    {result.analysis.omissions.map((gap) => (
                      <article key={gap.id} className="dusk-glass p-6">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-[19px] text-[var(--color-ink)]">{gap.requiredClause}</h3>
                          <span className="rounded-full bg-[rgba(244,186,135,0.16)] px-3 py-0.5 text-[12px] font-medium text-[var(--color-accent-2)]">
                            Missing in {gap.missingFromDocs.length} doc(s)
                          </span>
                        </div>
                        <p className="mt-2.5 text-[14px] text-[var(--color-ink-2)]">{gap.riskSummary}</p>
                        <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[13px] text-[var(--color-muted)]">
                          <span>Missing from:</span>
                          {gap.missingFromDocs.map((docName) => (
                            <button
                              key={docName}
                              type="button"
                              onClick={() =>
                                inspectCitation({
                                  docName,
                                  pageLabel: 'Omitted clause',
                                  quote: gap.suggestedRedline,
                                  findingTitle: `Absent clause: ${gap.requiredClause}`,
                                  severity: gap.severity,
                                })
                              }
                              className="rounded-full border border-[#f59e0b]/35 bg-[#f59e0b]/10 px-2.5 py-0.5 text-[12px] text-[#fcd34d] hover:border-[#f59e0b]/70"
                            >
                              {docName} · Inspect -&gt;
                            </button>
                          ))}
                        </div>
                        <div className="mt-4 rounded-[10px] border border-[var(--color-accent)]/25 bg-[rgba(160,176,244,0.06)] p-4">
                          <p className="m-0 text-[12px] font-medium text-[var(--color-accent)]">Suggested redline clause</p>
                          <p className="mt-1 text-[13px] text-[var(--color-ink)]">{gap.suggestedRedline}</p>
                        </div>
                      </article>
                    ))}
                  </div>
                )}

                {activeTab === 'rag' && (
                  <div className="dusk-glass p-6 space-y-4">
                    <h3 className="text-[20px] text-[var(--color-ink)]">Why chunked BM25 RAG fails here</h3>
                    <p className="text-[14px] leading-[1.55] text-[var(--color-ink-2)]">
                      {result.analysis.whyRagFailedDiagnosis}
                    </p>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <div className="rounded-[12px] border border-[var(--color-rule)] bg-[var(--color-paper-2)] p-4">
                        <p className="m-0 text-[12px] text-[var(--color-muted)]">Top-5 Omission Recall</p>
                        <p className="num mt-1 text-[32px] text-[var(--color-accent-2)]">
                          {Math.round(result.ragBaseline.omissionRecall * 100)}%
                        </p>
                      </div>
                      <div className="rounded-[12px] border border-[var(--color-rule)] bg-[var(--color-paper-2)] p-4">
                        <p className="m-0 text-[12px] text-[var(--color-muted)]">Multi-Query Top-25 Omission</p>
                        <p className="num mt-1 text-[32px] text-[var(--color-accent-2)]">
                          {Math.round(result.ragBaseline.multiQueryTop25.omissionRecall * 100)}%
                        </p>
                      </div>
                      <div className="rounded-[12px] border border-[var(--color-rule)] bg-[var(--color-paper-2)] p-4">
                        <p className="m-0 text-[12px] text-[var(--color-muted)]">Savant 4M Unchunked</p>
                        <p className="num mt-1 text-[32px] text-[var(--color-accent)]">100%</p>
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'radar' && (
                  <div className="dusk-glass p-6">
                    <h3 className="text-[20px] text-[var(--color-ink)]">Parallel SubQ Snap 1.3 document suspicion radar</h3>
                    <ul className="mt-4 divide-y divide-white/[0.07]">
                      {result.snapScores.map((score) => (
                        <li key={score.docId} className="flex items-center justify-between gap-4 py-3">
                          <div>
                            <p className="m-0 text-[15px] font-medium text-[var(--color-ink)]">{score.docName}</p>
                            <p className="m-0 text-[13px] text-[var(--color-muted)]">{score.rationale}</p>
                          </div>
                          <span className="num text-[15px] font-medium text-[var(--color-accent)]">
                            {Math.round(score.suspicion * 100)}%
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Exact Cited Instrument & Page Text Viewer */}
                {inspectedCitation && (
                  <div ref={pageViewerRef} className="dusk-glass p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
                      <div>
                        <span className="text-[12px] font-medium text-[var(--color-accent)]">
                          Exact Source Pin · {inspectedCitation.docName} · {inspectedCitation.pageLabel}
                        </span>
                        <h3 className="mt-0.5 text-[18px] text-[var(--color-ink)]">{inspectedCitation.findingTitle}</h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => setInspectedCitation(null)}
                        className="rounded-full border border-white/10 px-3 py-1 text-[12px] text-[var(--color-muted)] hover:text-[var(--color-ink)]"
                      >
                        Close viewer
                      </button>
                    </div>
                    {inspectedDocument?.content ? (
                      <div className="mt-4 max-h-[300px] space-y-2.5 overflow-y-auto rounded-[12px] border border-[var(--color-rule)] bg-[var(--color-paper-2)] p-4 text-[13px] leading-[1.6]">
                        {inspectedDocument.content.split('\n\n').map((para, i) => {
                          const normalizedPara = para.toLowerCase();
                          const matchesPage =
                            inspectedCitation.pageLabel &&
                            normalizedPara.includes(inspectedCitation.pageLabel.toLowerCase());
                          const snippetPrefix = inspectedCitation.quote.slice(0, 32).toLowerCase().trim();
                          const matchesQuote = snippetPrefix.length >= 8 && normalizedPara.includes(snippetPrefix);
                          return (
                            <p
                              key={i}
                              className={`m-0 rounded-[8px] px-3 py-2 ${
                                matchesPage || matchesQuote
                                  ? 'border border-[#f4ba87]/40 bg-[#f4ba87]/12 text-[var(--color-ink)]'
                                  : 'text-[var(--color-ink-2)]'
                              }`}
                            >
                              {para}
                            </p>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="mt-4 rounded-[12px] border border-[var(--color-rule)] bg-[var(--color-paper-2)] p-4 text-[13px] text-[var(--color-ink-2)]">
                        {inspectedDocument?.nativeFileId ? (
                          <p className="m-0">
                            Stored via SubQ native <code className="text-[var(--color-accent)]">/v1/files</code> handle{' '}
                            <code className="text-[var(--color-accent)]">{inspectedDocument.nativeFileId}</code>. Highlighted excerpt:{' '}
                            <mark className="rounded bg-[#f4ba87]/25 px-1 text-[var(--color-ink)]">
                              {inspectedCitation.quote}
                            </mark>
                          </p>
                        ) : (
                          <p className="m-0">
                            Cited clause excerpt: <mark className="rounded bg-[#f4ba87]/25 px-1 text-[var(--color-ink)]">{inspectedCitation.quote}</mark>
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Chained previous_response_id Counsel Follow-Up */}
                <div className="dusk-glass p-6">
                  <h3 className="text-[18px] text-[var(--color-ink)]">
                    Stateful counsel interrogation (previous_response_id)
                  </h3>
                  <p className="mt-1 text-[13px] text-[var(--color-muted)]">
                    Continues over the warm cached corpus context without re-uploading files.
                  </p>

                  {result.followUps.length > 0 && (
                    <div className="mt-4 space-y-3">
                      {result.followUps.map((f, idx) => (
                        <div key={idx} className="rounded-[12px] border border-white/[0.07] bg-white/[0.03] p-4">
                          <p className="m-0 text-[13px] font-medium text-[var(--color-accent)]">Q: {f.question}</p>
                          <p className="mt-2 whitespace-pre-wrap text-[14px] text-[var(--color-ink)]">{f.answer}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  <form onSubmit={handleFollowUp} className="mt-4 flex flex-wrap gap-3">
                    <label htmlFor="followup-input" className="sr-only">
                      Ask follow-up question
                    </label>
                    <input
                      id="followup-input"
                      value={followUpQ}
                      onChange={(e) => setFollowUpQ(e.target.value)}
                      placeholder="Ask about a specific indemnity cross-reference or draft redline..."
                      className="min-h-[44px] flex-1 rounded-full border border-[var(--color-rule)] bg-[var(--color-paper-2)] px-4 text-[14px] text-[var(--color-ink)]"
                    />
                    <button
                      type="submit"
                      disabled={running || followUpLoading || !followUpQ.trim()}
                      className="dusk-btn px-5 text-[14px]"
                    >
                      <PaperPlaneRight size={15} className="mr-1.5" aria-hidden="true" />
                      <span>{followUpLoading ? 'Querying...' : 'Ask Savant'}</span>
                    </button>
                  </form>
                </div>
              </>
            )}
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}
