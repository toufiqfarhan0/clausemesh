import type { CorpusPreset } from '@/types/clausemesh';

const RAW_CORPUS_PRESETS: CorpusPreset[] = [
  {
    id: 'ma-acquisition-room',
    title: 'Northstar / HelioData M&A Data Room',
    domain: 'M&A Corporate Due Diligence',
    summary:
      'Five interlocking transaction instruments (SPA, Side Letter, Disclosure Schedule, IP Addendum, Escrow Agreement) hiding a 3-way indemnity-vs-escrow trap and missing retention clawbacks.',
    defaultQuestion:
      'Where do liability caps, escrow release thresholds, and IP carve-outs contradict across the five transaction files, and which diligence checklist clauses are absent?',
    auditChecklist: [
      {
        key: 'indemnity-cap',
        label: 'Indemnification Liability Cap & Carve-Out Alignment',
        requiredAcrossDocs: ['Share Purchase Agreement.md', 'Executive Side Letter.md', 'Escrow Instructions.md'],
        queryHint: 'indemnification liability cap holdback release fraud carve-out',
      },
      {
        key: 'ip-ownership',
        label: 'Exclusive Core IP Assignment Without Conflicting Exclusion',
        requiredAcrossDocs: ['IP Assignment Addendum.md', 'Executive Side Letter.md'],
        queryHint: 'exclusive intellectual property kernel assignment exclusion carve-out',
      },
      {
        key: 'key-man-clawback',
        label: 'Key-Man Retention Clawback Schedule',
        requiredAcrossDocs: ['Share Purchase Agreement.md', 'Escrow Instructions.md'],
        queryHint: 'key-man founder retention clawback forfeiture',
      },
      {
        key: 'subprocessor-consent',
        label: 'Prior Written Consent for Subprocessor Changes',
        requiredAcrossDocs: ['Disclosure Schedule 4.19.md', 'IP Assignment Addendum.md'],
        queryHint: 'prior written consent subprocessor thirty days objection',
      },
    ],
    documents: [
      {
        id: 'spa',
        name: 'Share Purchase Agreement.md',
        category: 'spa',
        pageCount: 14,
        charCount: 2480,
        sha256Short: 'a41e80b',
        expectedConflictIds: ['c-indemnity-escrow'],
        expectedOmissionIds: ['o-keyman'],
        content: [
          '[Page 1] NORTHSTAR BUYCO INC. — SHARE PURCHASE AGREEMENT (HELIODATA CORP.)',
          '[Page 4] Section 4.19 Security & Telemetry Compliance. Except as set forth on Schedule 4.19, Target has processed all production inference telemetry with end-to-end encryption at rest and in transit since inception.',
          '[Page 8] Section 8.4 General Limitation on Indemnification. Subject to Section 8.6 (Fraud), the aggregate liability of the Sellers for all Indemnifiable Losses under this Agreement shall in no event exceed Twelve Million Dollars ($12,000,000) (the "General Indemnity Cap"), satisfied strictly from the Indemnity Escrow Fund during the Survival Period.',
          '[Page 11] Section 9.2 Survival Period. Fundamental Representations shall survive for thirty-six (36) months; all other representations expire on the Day-180 Escrow Release Date.',
          '[Page 14] Section 12.7 Order of Precedence. Except where expressly modified by a duly executed Side Letter referencing Section 8.4, this Agreement constitutes the entire understanding of the parties.',
        ].join('\n\n'),
      },
      {
        id: 'side-letter',
        name: 'Executive Side Letter.md',
        category: 'side-letter',
        pageCount: 5,
        charCount: 1520,
        sha256Short: 'c72f19a',
        expectedConflictIds: ['c-indemnity-escrow', 'c-ip-kernel'],
        content: [
          '[Page 1] CONFIDENTIAL EXECUTIVE SIDE LETTER — CLOSING MODIFICATIONS',
          '[Page 2] Section 3.2 Data Security Override. Notwithstanding anything to the contrary in Section 8.4 of the Share Purchase Agreement, claims arising from Data Security & Privacy incidents shall be uncapped above $12,000,000 and recoverable up to total Purchase Price ($85,000,000).',
          '[Page 4] Section 5.1 Pre-Existing Scheduler Carve-Out. Nothing in the IP Assignment Addendum transfers Buyer exclusive ownership of the "Core Ring-Buffer Scheduler" (scheduler_ring.c), which Founders retain on a perpetual, non-exclusive license for external products.',
        ].join('\n\n'),
      },
      {
        id: 'disclosure',
        name: 'Disclosure Schedule 4.19.md',
        category: 'disclosure',
        pageCount: 4,
        charCount: 1180,
        sha256Short: 'e19d04c',
        expectedConflictIds: ['c-indemnity-escrow'],
        expectedOmissionIds: ['o-subprocessor'],
        content: [
          '[Page 1] TARGET DISCLOSURE SCHEDULE — ITEM 4.19 (CONFIDENTIAL)',
          '[Page 3] Legacy Telemetry Unencrypted Cache (October Incident). Between May and October 2026, debug staging shards briefly mirrored production request payloads onto unencrypted ephemeral SSD volumes across eu-central nodes; remediation tickets #441–#449 remain open for enterprise customer audit verification.',
        ].join('\n\n'),
      },
      {
        id: 'ip-addendum',
        name: 'IP Assignment Addendum.md',
        category: 'addendum',
        pageCount: 6,
        charCount: 1360,
        sha256Short: 'f04b77d',
        expectedConflictIds: ['c-ip-kernel'],
        expectedOmissionIds: ['o-subprocessor'],
        content: [
          '[Page 1] INTELLECTUAL PROPERTY ASSIGNMENT & WORK-MADE-FOR-HIRE ADDENDUM',
          '[Page 3] Section 2.4 Assignment of Inference Stack. Sellers irrevocably assign to Buyer one hundred percent (100%) worldwide exclusive right, title, and interest in the "Project Helios Inference Kernel", including all memory-ring schedulers, buffer allocators (scheduler_ring.c), and kernel build scripts without retained founder license.',
        ].join('\n\n'),
      },
      {
        id: 'escrow',
        name: 'Escrow Instructions.md',
        category: 'schedule',
        pageCount: 6,
        charCount: 1320,
        sha256Short: 'd90a55e',
        expectedConflictIds: ['c-indemnity-escrow'],
        expectedOmissionIds: ['o-keyman'],
        content: [
          '[Page 1] CITADEL TRUST COMPANY — ESCROW AGENT INSTRUCTIONS',
          '[Page 4] Section 2.1 Mandatory Day-180 Release. On the 180th calendar day post-Closing, Escrow Agent shall wire 100% of remaining Escrow Funds to Sellers unless Pending Claim Certificates in aggregate exceed Fifteen Million Dollars ($15,000,000); partial claims below $15,000,000 are extinguished upon wire release.',
        ].join('\n\n'),
      },
    ],
  },
  {
    id: 'gdpr-ai-compliance',
    title: 'Multi-Region AI Privacy & DPA Corpus',
    domain: 'Regulatory & Compliance Audit',
    summary:
      'Four enterprise legal artifacts (Terms of Service, GDPR DPA, Subprocessor Register, SOC2 Bridge) containing conflicting zero-retention claims and omitted GDPR Art. 22 safeguards.',
    defaultQuestion:
      'Identify all contradictions around prompt retention and regional data residency across the four policies, plus missing GDPR regulatory clauses.',
    auditChecklist: [
      {
        key: 'zero-retention',
        label: 'Zero Prompt Retention vs. Operational Logging Alignment',
        requiredAcrossDocs: ['Global Terms of Service.md', 'SOC2 Bridge Addendum.md', 'Subprocessor Register.md'],
        queryHint: 'zero retention days debug payload rolling log cache',
      },
      {
        key: 'eu-residency',
        label: 'Strict EU Data Residency Consistency',
        requiredAcrossDocs: ['GDPR Data Processing Agreement.md', 'Subprocessor Register.md'],
        queryHint: 'EU residency standard contractual clauses failover region transfer impact',
      },
      {
        key: 'art22-optout',
        label: 'GDPR Article 22 Automated Decision-Making Opt-Out',
        requiredAcrossDocs: ['Global Terms of Service.md', 'GDPR Data Processing Agreement.md'],
        queryHint: 'article 22 automated profiling human review opt out',
      },
      {
        key: 'breach-72h',
        label: '72-Hour Supervisory Authority Breach Notification SLA',
        requiredAcrossDocs: ['GDPR Data Processing Agreement.md', 'SOC2 Bridge Addendum.md'],
        queryHint: 'seventy two hours supervisory authority breach notice',
      },
    ],
    documents: [
      {
        id: 'tos',
        name: 'Global Terms of Service.md',
        category: 'policy',
        pageCount: 9,
        charCount: 1580,
        sha256Short: 'b22c11f',
        expectedConflictIds: ['c-retention-mismatch'],
        expectedOmissionIds: ['o-art22'],
        content: [
          '[Page 1] HELIOS AI ENTERPRISE — GLOBAL TERMS OF SERVICE',
          '[Page 4] Section 4.2 Zero-Day Input Ephemerality. All API prompts and inference outputs are processed exclusively in volatile memory with strictly zero days (0 days) disk persistence across every subscription tier.',
        ].join('\n\n'),
      },
      {
        id: 'dpa',
        name: 'GDPR Data Processing Agreement.md',
        category: 'policy',
        pageCount: 11,
        charCount: 1710,
        sha256Short: 'c88e20a',
        expectedConflictIds: ['c-eu-failover'],
        expectedOmissionIds: ['o-art22'],
        content: [
          '[Page 1] EU/UK GENERAL DATA PROTECTION REGULATION ADDENDUM',
          '[Page 7] Section 7.1 Sovereign EEA Pinning. Customer Personal Data originating in the EEA shall never egress outside Frankfurt (eu-central-1) or Dublin (eu-west-1), and no US-region subprocessor may receive inference payloads without signed Transfer Impact Assessments.',
        ].join('\n\n'),
      },
      {
        id: 'subprocessors',
        name: 'Subprocessor Register.md',
        category: 'schedule',
        pageCount: 3,
        charCount: 1090,
        sha256Short: 'd11a94b',
        expectedConflictIds: ['c-retention-mismatch', 'c-eu-failover'],
        content: [
          '[Page 1] AUTHORIZED SUBPROCESSORS — EFFECTIVE Q4 2026',
          '[Page 2] Entry #4 · VectorPulse Telemetry Analytics (us-east-1, Virginia) — ingests structured API trace metadata and sampled prompt windows into a 30-day rolling analytics cache; automatic cross-Atlantic overflow routing triggers whenever Frankfurt GPU utilization exceeds 82%.',
        ].join('\n\n'),
      },
      {
        id: 'soc2-bridge',
        name: 'SOC2 Bridge Addendum.md',
        category: 'addendum',
        pageCount: 5,
        charCount: 1240,
        sha256Short: 'e74f03c',
        expectedConflictIds: ['c-retention-mismatch'],
        expectedOmissionIds: ['o-breach-72h'],
        content: [
          '[Page 1] ANNUAL AUDIT & TRUST BRIDGE LETTER',
          '[Page 3] Section 3.1 Abuse & Anomaly Forensics Vault. For trust and safety replay verification, flagged API request payloads remain encrypted in write-once archival storage for ninety (90) calendar days before cryptographic purge.',
        ].join('\n\n'),
      },
    ],
  },
  {
    id: 'enterprise-vendor-sla',
    title: 'Enterprise Infrastructure MSA, Order Form & SLA',
    domain: 'Commercial Procurement Audit',
    summary:
      'Commercial contract bundle (MSA, Order Form #409, Security Schedule, Uptime SLA) containing quiet rider carve-outs that void the 99.99% SLA and CMK key rotation.',
    defaultQuestion:
      'Which Order Form riders contradict the Master Services Agreement or Security Schedule, and what termination safeguards are missing?',
    auditChecklist: [
      {
        key: 'uptime-sla',
        label: '99.99% Availability Commitment & Cure Timing',
        requiredAcrossDocs: ['Master Services Agreement.md', 'Order Form 409.md', 'Security Schedule B.md'],
        queryHint: 'uptime availability exclusion cure period business days hours',
      },
      {
        key: 'kms-cmk',
        label: 'AES-256 Customer-Managed KMS Key Rotation',
        requiredAcrossDocs: ['Security Schedule B.md', 'Order Form 409.md'],
        queryHint: 'AES-256 CMK key rotation legacy shared KMS',
      },
      {
        key: 'deletion-cert',
        label: '30-Day Post-Termination Data Deletion Certificate',
        requiredAcrossDocs: ['Master Services Agreement.md', 'Order Form 409.md'],
        queryHint: 'termination certificate destruction thirty days purge',
      },
    ],
    documents: [
      {
        id: 'msa',
        name: 'Master Services Agreement.md',
        category: 'sla',
        pageCount: 12,
        charCount: 1450,
        sha256Short: 'f31d22b',
        expectedConflictIds: ['c-sla-burst', 'c-cure-mismatch'],
        expectedOmissionIds: ['o-deletion-cert'],
        content: [
          '[Page 1] ACME CLOUD SYSTEMS — MASTER SERVICES AGREEMENT',
          '[Page 9] Section 11.1 Availability Guarantee. Provider guarantees 99.99% monthly API availability with automatic 25% invoice credits for any cumulative downtime exceeding four minutes per calendar month.',
        ].join('\n\n'),
      },
      {
        id: 'order-form',
        name: 'Order Form 409.md',
        category: 'schedule',
        pageCount: 4,
        charCount: 1390,
        sha256Short: 'g88b01e',
        expectedConflictIds: ['c-sla-burst', 'c-cure-mismatch', 'c-kms-tier'],
        expectedOmissionIds: ['o-deletion-cert'],
        content: [
          '[Page 1] ORDER FORM #409 — COMMERCIAL RIDER',
          '[Page 3] Rider A (Commercial Terms). Availability calculations exclude "peak traffic bursts exceeding baseline QPS by 2x", Vendor enjoys a forty-five (45) business day cure window prior to any credit accrual, and Standard Tier accounts provision on Legacy Shared-Key KMS infrastructure.',
        ].join('\n\n'),
      },
      {
        id: 'security-sched',
        name: 'Security Schedule B.md',
        category: 'addendum',
        pageCount: 7,
        charCount: 1380,
        sha256Short: 'h19a44d',
        expectedConflictIds: ['c-cure-mismatch', 'c-kms-tier'],
        content: [
          '[Page 1] EXHIBIT B — INFORMATION SECURITY CONTROLS',
          '[Page 2] Section 2.1 Cryptographic Controls. Customer workspaces exclusively enforce isolated AES-256 Customer-Managed Keys (CMK) rotated automatically every 90 days.',
          '[Page 5] Section 6.2 Incident Mitigation. Severity-1 service interruptions mandate live mitigation within four (4) clock hours; unmitigated outages trigger immediate termination rights.',
        ].join('\n\n'),
      },
    ],
  },
];

export const CORPUS_PRESETS: CorpusPreset[] = RAW_CORPUS_PRESETS.map((preset) => ({
  ...preset,
  documents: preset.documents.map((d) => ({ ...d, charCount: d.content.length })),
}));

export function getCorpusPresetById(id: string): CorpusPreset | undefined {
  return CORPUS_PRESETS.find((p) => p.id === id);
}
