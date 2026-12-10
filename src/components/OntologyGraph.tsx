import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Image as ImageIcon,
  Maximize2,
  RefreshCw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { OntologyEntity, OntologyProject } from '../../shared/types';

export interface GraphEdgeItem {
  id: string;
  source: string;
  target: string;
  label: string;
  kind: 'subclass' | 'objectProperty' | 'type' | 'individualLink';
  propertyIri?: string;
}

interface Props {
  project: OntologyProject;
  selectedIri?: string | null;
  onSelectNode?: (iri: string) => void;
  showIndividuals?: boolean;
  showSubclasses?: boolean;
  showObjectProps?: boolean;
  filterText?: string;
}

interface NodePos {
  x: number;
  y: number;
  vx: number;
  vy: number;
  pinned?: boolean;
}

const CLASS_RADIUS = 38;
const IND_RADIUS = 28;

function wrapLabel(text: string, maxChars = 13): string[] {
  if (text.length <= maxChars) return [text];
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    if (!current) {
      current = w;
    } else if ((current + ' ' + w).length <= maxChars) {
      current += ' ' + w;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  if (lines.length > 2) {
    return [lines[0], lines[1].slice(0, maxChars - 1) + '…'];
  }
  return lines.map((l) => (l.length > maxChars + 2 ? l.slice(0, maxChars) + '…' : l));
}

export function OntologyGraph({
  project,
  selectedIri,
  onSelectNode,
  showIndividuals = false,
  showSubclasses = true,
  showObjectProps = true,
  filterText = '',
}: Props) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [positions, setPositions] = useState<Record<string, NodePos>>({});
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [draggingNode, setDraggingNode] = useState<string | null>(null);
  const [panning, setPanning] = useState<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const [layoutVersion, setLayoutVersion] = useState(0);

  // Count individuals per class for WebVOWL-style badge
  const instanceCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const e of Object.values(project.entities)) {
      if (e.type === 'Individual') {
        for (const p of e.parents) {
          counts[p] = (counts[p] || 0) + 1;
        }
      }
    }
    return counts;
  }, [project.entities]);

  // Build visible nodes and edges
  const { nodes, edges } = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    const visibleEntities = Object.values(project.entities).filter((e) => {
      if (e.type === 'Class') return true;
      if (e.type === 'Individual' && showIndividuals) return true;
      return false;
    });

    const nodeMap = new Map<string, OntologyEntity>();
    for (const e of visibleEntities) {
      nodeMap.set(e.iri, e);
    }

    const rawEdges: GraphEdgeItem[] = [];

    // 1. Subclass & rdf:type edges
    for (const e of visibleEntities) {
      for (const parentIri of e.parents) {
        if (!nodeMap.has(parentIri)) continue;
        if (e.type === 'Class' && showSubclasses) {
          rawEdges.push({
            id: `sub:${e.iri}->${parentIri}`,
            source: e.iri,
            target: parentIri,
            label: 'Subclass of',
            kind: 'subclass',
          });
        } else if (e.type === 'Individual' && showIndividuals && showSubclasses) {
          rawEdges.push({
            id: `type:${e.iri}->${parentIri}`,
            source: e.iri,
            target: parentIri,
            label: 'rdf:type',
            kind: 'type',
          });
        }
      }
    }

    // 2. ObjectProperty domain -> range edges
    if (showObjectProps) {
      for (const prop of Object.values(project.entities)) {
        if (prop.type !== 'ObjectProperty') continue;
        const domains = prop.domains ?? [];
        const ranges = prop.ranges ?? [];
        for (const d of domains) {
          for (const r of ranges) {
            if (nodeMap.has(d) && nodeMap.has(r)) {
              rawEdges.push({
                id: `op:${prop.iri}:${d}->${r}`,
                source: d,
                target: r,
                label: prop.localName || prop.label,
                kind: 'objectProperty',
                propertyIri: prop.iri,
              });
            }
          }
        }
      }

      // 3. Individual property assertions (IRI targets)
      if (showIndividuals) {
        for (const ind of visibleEntities) {
          if (ind.type !== 'Individual') continue;
          for (const a of ind.propertyAssertions ?? []) {
            if (!a.isLiteral && nodeMap.has(a.value)) {
              const propEntity = project.entities[a.property];
              const label =
                propEntity?.localName ||
                propEntity?.label ||
                a.property.split(/[#\/]/).pop() ||
                a.property;
              rawEdges.push({
                id: `ind:${ind.iri}:${a.property}->${a.value}`,
                source: ind.iri,
                target: a.value,
                label,
                kind: 'individualLink',
                propertyIri: a.property,
              });
            }
          }
        }
      }
    }

    if (!q) {
      return { nodes: visibleEntities, edges: rawEdges };
    }

    const matchingIris = new Set(
      visibleEntities
        .filter(
          (e) =>
            e.label.toLowerCase().includes(q) ||
            e.localName.toLowerCase().includes(q)
        )
        .map((e) => e.iri)
    );

    const filteredEdges = rawEdges.filter(
      (ed) =>
        matchingIris.has(ed.source) ||
        matchingIris.has(ed.target) ||
        ed.label.toLowerCase().includes(q)
    );

    for (const ed of filteredEdges) {
      matchingIris.add(ed.source);
      matchingIris.add(ed.target);
    }

    return {
      nodes: visibleEntities.filter((e) => matchingIris.has(e.iri)),
      edges: filteredEdges,
    };
  }, [project.entities, showIndividuals, showSubclasses, showObjectProps, filterText]);

  // Run force-directed layout when nodes/edges or layoutVersion change
  useEffect(() => {
    if (nodes.length === 0) {
      setPositions({});
      return;
    }

    const width = 960;
    const height = 640;
    const cx = width / 2;
    const cy = height / 2;

    setPositions((prev) => {
      const next: Record<string, NodePos> = {};
      const n = nodes.length;
      const ringRadius = Math.max(150, Math.min(280, n * 24));

      nodes.forEach((node, i) => {
        if (prev[node.iri] && layoutVersion === 0) {
          next[node.iri] = { ...prev[node.iri] };
        } else if (node.iri === 'https://schema.org/Organization') {
          next[node.iri] = {
            x: cx,
            y: cy,
            vx: 0,
            vy: 0,
            pinned: true,
          };
        } else {
          const angle = (2 * Math.PI * i) / Math.max(1, n) - Math.PI / 2;
          next[node.iri] = {
            x: cx + ringRadius * Math.cos(angle),
            y: cy + ringRadius * Math.sin(angle),
            vx: 0,
            vy: 0,
            pinned: false,
          };
        }
      });

      // Run deterministic force-directed relaxation
      const iterations = 180;
      const kRepulse = 18000;
      const kSpring = 0.045;
      const idealDist = 185;

      for (let iter = 0; iter < iterations; iter++) {
        const cooling = 1 - iter / iterations;

        // Repulsion between all pairs
        for (let i = 0; i < nodes.length; i++) {
          const a = next[nodes[i].iri];
          for (let j = i + 1; j < nodes.length; j++) {
            const b = next[nodes[j].iri];
            let dx = b.x - a.x;
            let dy = b.y - a.y;
            let distSq = dx * dx + dy * dy;
            if (distSq < 1) {
              dx = 1;
              dy = 1;
              distSq = 2;
            }
            const dist = Math.sqrt(distSq);
            const force = kRepulse / distSq;
            const fx = (dx / dist) * force;
            const fy = (dy / dist) * force;
            if (!a.pinned) {
              a.vx -= fx;
              a.vy -= fy;
            }
            if (!b.pinned) {
              b.vx += fx;
              b.vy += fy;
            }
          }
        }

        // Spring attraction along edges
        for (const edge of edges) {
          const a = next[edge.source];
          const b = next[edge.target];
          if (!a || !b || edge.source === edge.target) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.max(1, Math.sqrt(dx * dx + dy * dy));
          const targetLen = edge.kind === 'subclass' ? 165 : idealDist;
          const force = (dist - targetLen) * kSpring;
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;
          if (!a.pinned) {
            a.vx += fx;
            a.vy += fy;
          }
          if (!b.pinned) {
            b.vx -= fx;
            b.vy -= fy;
          }
        }

        // Gentle gravity toward center + hierarchy bias for subclasses
        for (const edge of edges) {
          if (edge.kind === 'subclass') {
            const child = next[edge.source];
            const parent = next[edge.target];
            if (child && parent && !child.pinned && !parent.pinned) {
              // Nudge parent slightly above child
              parent.vy -= 0.35;
              child.vy += 0.35;
            }
          }
        }

        for (const node of nodes) {
          const p = next[node.iri];
          if (p.pinned) continue;
          p.vx += (cx - p.x) * 0.008;
          p.vy += (cy - p.y) * 0.008;
          const step = Math.max(0.15, cooling);
          p.x += Math.max(-18, Math.min(18, p.vx * 0.35 * step));
          p.y += Math.max(-18, Math.min(18, p.vy * 0.35 * step));
          p.vx *= 0.6;
          p.vy *= 0.6;
        }
      }

      return next;
    });
  }, [nodes, edges, layoutVersion]);

  // Group edges between the same unordered pair of nodes so labels stack cleanly like WebVOWL
  const edgeGroups = useMemo(() => {
    const groups = new Map<
      string,
      { a: string; b: string; items: GraphEdgeItem[]; isSelfLoop: boolean }
    >();

    for (const ed of edges) {
      const isSelfLoop = ed.source === ed.target;
      const key = isSelfLoop
        ? `self:${ed.source}`
        : ed.source < ed.target
        ? `${ed.source}__${ed.target}`
        : `${ed.target}__${ed.source}`;
      if (!groups.has(key)) {
        groups.set(key, {
          a: ed.source < ed.target ? ed.source : ed.target,
          b: ed.source < ed.target ? ed.target : ed.source,
          items: [],
          isSelfLoop,
        });
      }
      groups.get(key)!.items.push(ed);
    }
    return Array.from(groups.values());
  }, [edges]);

  function clientToSvg(clientX: number, clientY: number) {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    return {
      x: (clientX - rect.left - pan.x) / zoom,
      y: (clientY - rect.top - pan.y) / zoom,
    };
  }

  function handleMouseMove(e: React.MouseEvent<SVGSVGElement>) {
    if (draggingNode) {
      const pt = clientToSvg(e.clientX, e.clientY);
      setPositions((prev) => ({
        ...prev,
        [draggingNode]: { ...prev[draggingNode], x: pt.x, y: pt.y, pinned: true },
      }));
    } else if (panning) {
      setPan({
        x: panning.origX + (e.clientX - panning.startX),
        y: panning.origY + (e.clientY - panning.startY),
      });
    }
  }

  function handleMouseUp() {
    setDraggingNode(null);
    setPanning(null);
  }

  function handleWheel(e: React.WheelEvent<SVGSVGElement>) {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    setZoom((z) => Math.max(0.3, Math.min(2.5, Number((z * factor).toFixed(2)))));
  }

  function fitToScreen() {
    const container = containerRef.current;
    const vals = Object.values(positions);
    if (!container || vals.length === 0) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
      return;
    }
    const minX = Math.min(...vals.map((p) => p.x)) - 70;
    const maxX = Math.max(...vals.map((p) => p.x)) + 70;
    const minY = Math.min(...vals.map((p) => p.y)) - 70;
    const maxY = Math.max(...vals.map((p) => p.y)) + 70;
    const cw = container.clientWidth || 800;
    const ch = container.clientHeight || 550;
    const scale = Math.min(cw / Math.max(1, maxX - minX), ch / Math.max(1, maxY - minY), 1.25);
    const newZoom = Math.max(0.35, Number(scale.toFixed(2)));
    setZoom(newZoom);
    setPan({
      x: (cw - (maxX + minX) * newZoom) / 2,
      y: (ch - (maxY + minY) * newZoom) / 2,
    });
  }

  function exportSvg() {
    if (!svgRef.current) return;
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(svgRef.current);
    const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.id}-ontology-graph.svg`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportPng() {
    if (!svgRef.current) return;
    const svgEl = svgRef.current;
    const rect = svgEl.getBoundingClientRect();
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(svgEl);
    const img = new Image();
    const svgBlob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1200, rect.width * 2);
      canvas.height = Math.max(800, rect.height * 2);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((pngBlob) => {
          if (pngBlob) {
            const pngUrl = URL.createObjectURL(pngBlob);
            const a = document.createElement('a');
            a.href = pngUrl;
            a.download = `${project.id}-ontology-graph.png`;
            a.click();
            URL.revokeObjectURL(pngUrl);
          }
        }, 'image/png');
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }

  return (
    <div className="graph-stage" ref={containerRef}>
      {/* Floating Graph Toolbar */}
      <div className="graph-toolbar">
        <button className="btn btn-sm" title="Zoom In" onClick={() => setZoom((z) => Math.min(2.5, +(z + 0.15).toFixed(2)))}>
          <ZoomIn size={13} />
        </button>
        <span className="graph-zoom-label">{Math.round(zoom * 100)}%</span>
        <button className="btn btn-sm" title="Zoom Out" onClick={() => setZoom((z) => Math.max(0.3, +(z - 0.15).toFixed(2)))}>
          <ZoomOut size={13} />
        </button>
        <button className="btn btn-sm" title="Fit to Screen" onClick={fitToScreen}>
          <Maximize2 size={13} />
          Fit
        </button>
        <button
          className="btn btn-sm"
          title="Re-run Auto Layout"
          onClick={() => setLayoutVersion((v) => v + 1)}
        >
          <RefreshCw size={13} />
          Re-layout
        </button>
        <div className="graph-toolbar-sep" />
        <button className="btn btn-sm" title="Download SVG" onClick={exportSvg}>
          <Download size={13} />
          SVG
        </button>
        <button className="btn btn-sm" title="Download PNG" onClick={exportPng}>
          <ImageIcon size={13} />
          PNG
        </button>
      </div>

      {/* Legend */}
      <div className="graph-legend">
        <span className="legend-item">
          <span className="legend-circle-class" /> Class
        </span>
        {showIndividuals && (
          <span className="legend-item">
            <span className="legend-circle-ind" /> Individual
          </span>
        )}
        <span className="legend-item">
          <span className="legend-line-sub" /> Subclass of
        </span>
        <span className="legend-item">
          <span className="legend-badge-op">prop</span> Object Property
        </span>
      </div>

      {nodes.length === 0 ? (
        <div className="empty-state" style={{ height: '100%' }}>
          No classes or relationships to visualize yet. Add classes or link them above to generate the graph.
        </div>
      ) : (
        <svg
          ref={svgRef}
          className="graph-svg"
          onMouseDown={(e) => {
            if (e.target === svgRef.current) {
              setPanning({
                startX: e.clientX,
                startY: e.clientY,
                origX: pan.x,
                origY: pan.y,
              });
            }
          }}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onWheel={handleWheel}
        >
          <defs>
            {/* Filled arrow for Object Properties */}
            <marker
              id="arrow-solid"
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#1e293b" />
            </marker>
            {/* Hollow triangle arrow for rdfs:subClassOf (WebVOWL style) */}
            <marker
              id="arrow-subclass"
              viewBox="0 0 12 12"
              refX="10"
              refY="6"
              markerWidth="9"
              markerHeight="9"
              orient="auto"
            >
              <path
                d="M 1 1.5 L 11 6 L 1 10.5 z"
                fill="#ffffff"
                stroke="#1e293b"
                strokeWidth="1.5"
              />
            </marker>
            <filter id="node-shadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#0f172a" floodOpacity="0.12" />
            </filter>
          </defs>

          <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
            {/* Edges */}
            {edgeGroups.map((group) => {
              if (group.isSelfLoop) {
                const pos = positions[group.a];
                if (!pos) return null;
                const r = CLASS_RADIUS;
                const pathD = `M ${pos.x - 16} ${pos.y - r + 4} C ${pos.x - 45} ${pos.y - r - 65}, ${pos.x + 45} ${pos.y - r - 65}, ${pos.x + 16} ${pos.y - r + 4}`;
                return (
                  <g key={`loop-${group.a}`}>
                    <path
                      d={pathD}
                      fill="none"
                      stroke="#1e293b"
                      strokeWidth={1.6}
                      markerEnd="url(#arrow-solid)"
                    />
                    {group.items.map((item, idx) => {
                      const bw = Math.max(70, item.label.length * 7 + 16);
                      const bx = pos.x - bw / 2;
                      const by = pos.y - r - 58 - idx * 22;
                      return (
                        <g key={item.id}>
                          <rect
                            x={bx}
                            y={by}
                            width={bw}
                            height={20}
                            rx={3}
                            fill="#93c5fd"
                            stroke="#60a5fa"
                            strokeWidth={1}
                          />
                          <text
                            x={pos.x}
                            y={by + 13.5}
                            textAnchor="middle"
                            fontSize={11}
                            fontWeight={600}
                            fill="#0f172a"
                          >
                            {item.label}
                          </text>
                        </g>
                      );
                    })}
                  </g>
                );
              }

              const pA = positions[group.a];
              const pB = positions[group.b];
              if (!pA || !pB) return null;

              const primary = group.items[0];
              const pSrc = positions[primary.source];
              const pTgt = positions[primary.target];
              if (!pSrc || !pTgt) return null;

              const dx = pTgt.x - pSrc.x;
              const dy = pTgt.y - pSrc.y;
              const dist = Math.max(1, Math.sqrt(dx * dx + dy * dy));
              const ux = dx / dist;
              const uy = dy / dist;

              const srcEntity = project.entities[primary.source];
              const tgtEntity = project.entities[primary.target];
              const rSrc = srcEntity?.type === 'Individual' ? IND_RADIUS : CLASS_RADIUS;
              const rTgt = tgtEntity?.type === 'Individual' ? IND_RADIUS : CLASS_RADIUS;

              const x1 = pSrc.x + ux * rSrc;
              const y1 = pSrc.y + uy * rSrc;
              const x2 = pTgt.x - ux * (rTgt + 2);
              const y2 = pTgt.y - uy * (rTgt + 2);

              const midX = (x1 + x2) / 2;
              const midY = (y1 + y2) / 2;

              const hasOpposite = group.items.some((it) => it.source !== primary.source);
              const isSubclassOnly = group.items.every(
                (it) => it.kind === 'subclass' || it.kind === 'type'
              );

              return (
                <g key={`${group.a}-${group.b}`}>
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="#1e293b"
                    strokeWidth={isSubclassOnly ? 1.5 : 1.7}
                    strokeDasharray={isSubclassOnly ? '4 4' : undefined}
                    markerEnd={isSubclassOnly ? 'url(#arrow-subclass)' : 'url(#arrow-solid)'}
                    markerStart={hasOpposite && !isSubclassOnly ? 'url(#arrow-solid)' : undefined}
                  />

                  {/* Stacked label badges in the middle of the edge */}
                  {group.items.map((item, idx) => {
                    const offset = (idx - (group.items.length - 1) / 2) * 22;
                    const bw = Math.max(66, item.label.length * 6.8 + 16);
                    const bh = 20;
                    const isSub = item.kind === 'subclass' || item.kind === 'type';
                    return (
                      <g key={item.id} transform={`translate(${midX}, ${midY + offset})`}>
                        <rect
                          x={-bw / 2}
                          y={-bh / 2}
                          width={bw}
                          height={bh}
                          rx={isSub ? 3 : 2}
                          fill={isSub ? '#ffffff' : '#93c5fd'}
                          stroke={isSub ? '#cbd5e1' : '#60a5fa'}
                          strokeWidth={1}
                        />
                        <text
                          x={0}
                          y={4}
                          textAnchor="middle"
                          fontSize={10.5}
                          fontWeight={isSub ? 500 : 600}
                          fill="#0f172a"
                        >
                          {item.label}
                        </text>
                      </g>
                    );
                  })}
                </g>
              );
            })}

            {/* Nodes */}
            {nodes.map((node) => {
              const pos = positions[node.iri];
              if (!pos) return null;
              const isInd = node.type === 'Individual';
              const r = isInd ? IND_RADIUS : CLASS_RADIUS;
              const isSelected = selectedIri === node.iri;
              const lines = wrapLabel(node.label || node.localName, isInd ? 10 : 12);
              const instCount = !isInd ? instanceCounts[node.iri] || 0 : 0;

              return (
                <g
                  key={node.iri}
                  transform={`translate(${pos.x}, ${pos.y})`}
                  style={{ cursor: draggingNode === node.iri ? 'grabbing' : 'grab' }}
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    setDraggingNode(node.iri);
                    onSelectNode?.(node.iri);
                  }}
                >
                  {isSelected && (
                    <circle
                      r={r + 5}
                      fill="none"
                      stroke="#82bc00"
                      strokeWidth={3}
                    />
                  )}
                  <circle
                    r={r}
                    fill={isInd ? '#ede9fe' : '#a8c8f0'}
                    stroke={isInd ? '#6d28d9' : '#1e293b'}
                    strokeWidth={1.8}
                    filter="url(#node-shadow)"
                  />
                  {lines.map((line, i) => (
                    <text
                      key={i}
                      x={0}
                      y={(i - (lines.length - 1) / 2) * 13 + 3 - (instCount > 0 ? 5 : 0)}
                      textAnchor="middle"
                      fontSize={isInd ? 10 : 11}
                      fontWeight={600}
                      fill="#0f172a"
                      pointerEvents="none"
                    >
                      {line}
                    </text>
                  ))}
                  {instCount > 0 && (
                    <text
                      x={0}
                      y={r - 10}
                      textAnchor="middle"
                      fontSize={9.5}
                      fontWeight={600}
                      fill="#334155"
                      pointerEvents="none"
                    >
                      {instCount}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        </svg>
      )}
    </div>
  );
}
