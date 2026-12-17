'use client';

import type { ContradictionEdge, OmissionGap } from '@/types/clausemesh';

interface ContradictionGraphSvgProps {
  docNames: string[];
  contradictions: ContradictionEdge[];
  omissions: OmissionGap[];
  selectedEdgeId?: string | null;
  onSelectEdge?: (id: string) => void;
}

export function ContradictionGraphSvg({
  docNames,
  contradictions,
  omissions,
  selectedEdgeId,
  onSelectEdge,
}: ContradictionGraphSvgProps) {
  const uniqueDocs = Array.from(new Set(docNames)).slice(0, 16);
  const cx = 360;
  const cy = 190;
  const rx = 250;
  const ry = 132;

  const nodes = uniqueDocs.map((name, i) => {
    const angle = -Math.PI / 2 + (i / Math.max(1, uniqueDocs.length)) * Math.PI * 2;
    const x = cx + Math.cos(angle) * rx;
    const y = cy + Math.sin(angle) * ry;
    const hasConflict = contradictions.some((c) => c.docA === name || c.docB === name || c.docC === name);
    const hasOmission = omissions.some((o) => o.missingFromDocs.includes(name));
    return { name, x, y, hasConflict, hasOmission };
  });

  const findNode = (doc: string) => {
    const norm = doc.trim().toLowerCase();
    return nodes.find((n) => n.name.toLowerCase() === norm) ?? nodes.find((n) => n.name.toLowerCase().includes(norm));
  };

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox="0 0 720 380"
        className="h-auto w-full min-w-[540px]"
        role="img"
        aria-label="Cross-document contradiction and omission graph"
      >
        <defs>
          <filter id="cm-soft-glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Contradiction links */}
        {contradictions.map((edge) => {
          const a = findNode(edge.docA);
          const b = findNode(edge.docB);
          if (!a || !b) return null;
          const active = selectedEdgeId === edge.id;
          return (
            <g key={edge.id} className="cursor-pointer" onClick={() => onSelectEdge?.(edge.id)}>
              <line
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke={active ? '#f4ba87' : '#a0b0f4'}
                strokeWidth={active ? 3 : 2}
                strokeDasharray={edge.docC ? undefined : '6 4'}
                opacity={active ? 1 : 0.78}
                filter={active ? 'url(#cm-soft-glow)' : undefined}
              />
              {edge.docC && (() => {
                const c = findNode(edge.docC);
                if (!c) return null;
                return (
                  <line
                    x1={b.x}
                    y1={b.y}
                    x2={c.x}
                    y2={c.y}
                    stroke="#f4ba87"
                    strokeWidth={2}
                    opacity={0.85}
                  />
                );
              })()}
            </g>
          );
        })}

        {/* Document Nodes */}
        {nodes.map((node) => {
          const stroke = node.hasConflict ? '#f4ba87' : node.hasOmission ? '#a0b0f4' : '#2a2e36';
          return (
            <g key={node.name} transform={`translate(${node.x}, ${node.y})`}>
              <rect
                x={-84}
                y={-22}
                width={168}
                height={44}
                rx={12}
                fill="#151820"
                stroke={stroke}
                strokeWidth={node.hasConflict ? 2 : 1.5}
              />
              <text
                x={0}
                y={4}
                textAnchor="middle"
                fill="#f4f1ed"
                fontSize={12}
                fontWeight={500}
              >
                {node.name.length > 22 ? `${node.name.slice(0, 20)}...` : node.name}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
