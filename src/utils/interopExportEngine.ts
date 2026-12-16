import { ExcalidrawElement } from '../types/excalidraw';
import { getNormalizedBounds } from './excalidrawGeometry';

function escapeXmlAttr(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\r?\n/g, '&#xa;');
}

function mapDrawioShapeStyle(el: ExcalidrawElement): string {
  const parts: string[] = [];

  if (el.type === 'frame') {
    parts.push('swimlane=1', 'whiteSpace=wrap', 'html=1', 'startSize=28');
  } else if (el.type === 'diamond') {
    parts.push('rhombus', 'whiteSpace=wrap', 'html=1');
  } else if (el.type === 'ellipse') {
    parts.push('ellipse', 'whiteSpace=wrap', 'html=1');
  } else if (el.shapeVariant === 'cylinder') {
    parts.push('shape=cylinder3', 'whiteSpace=wrap', 'html=1', 'boundedLbl=1', 'size=15');
  } else if (el.shapeVariant === 'cloud') {
    parts.push('ellipse', 'shape=cloud', 'whiteSpace=wrap', 'html=1');
  } else if (el.type === 'text') {
    parts.push('text', 'html=1', 'align=left', 'verticalAlign=middle', 'resizable=0', 'points=[]');
  } else {
    parts.push('rounded=' + (el.roundness === false ? '0' : '1'), 'whiteSpace=wrap', 'html=1');
  }

  if (el.backgroundColor && el.backgroundColor !== 'transparent') {
    parts.push(`fillColor=${el.backgroundColor}`);
  } else {
    parts.push('fillColor=none');
  }

  if (el.strokeColor && el.strokeColor !== 'transparent') {
    parts.push(`strokeColor=${el.strokeColor}`);
  } else {
    parts.push('strokeColor=none');
  }

  if (el.strokeWidth && el.strokeWidth > 1) {
    parts.push(`strokeWidth=${Math.round(el.strokeWidth)}`);
  }
  if (el.strokeStyle === 'dashed' || el.strokeStyle === 'dotted') {
    parts.push('dashed=1');
  }
  if (el.fontSize) {
    parts.push(`fontSize=${Math.round(el.fontSize)}`);
  }
  if (el.textColor) {
    parts.push(`fontColor=${el.textColor}`);
  }
  if (el.opacity !== undefined && el.opacity < 100) {
    parts.push(`opacity=${Math.round(el.opacity)}`);
  }

  return parts.join(';') + ';';
}

function mapDrawioEdgeStyle(el: ExcalidrawElement): string {
  const parts: string[] = ['html=1', 'rounded=1'];
  if (el.arrowRouting === 'elbow') {
    parts.push('edgeStyle=orthogonalEdgeStyle', 'orthogonalLoop=1', 'jettySize=auto');
  } else if (el.arrowRouting === 'curved') {
    parts.push('curved=1');
  }
  if (el.strokeColor) {
    parts.push(`strokeColor=${el.strokeColor}`);
  }
  if (el.strokeWidth && el.strokeWidth > 1) {
    parts.push(`strokeWidth=${Math.round(el.strokeWidth)}`);
  }
  if (el.strokeStyle === 'dashed' || el.strokeStyle === 'dotted') {
    parts.push('dashed=1');
  }
  if (el.type === 'line' || el.endArrowhead === null) {
    parts.push('endArrow=none');
  } else if (el.endArrowhead === 'triangle') {
    parts.push('endArrow=block', 'endFill=1');
  } else if (el.endArrowhead === 'diamond') {
    parts.push('endArrow=diamond', 'endFill=1');
  } else if (el.endArrowhead === 'dot') {
    parts.push('endArrow=oval', 'endFill=1');
  } else if (el.endArrowhead === 'crowsfoot') {
    parts.push('endArrow=ERmany');
  } else {
    parts.push('endArrow=classic');
  }
  if (el.startArrowhead) {
    parts.push('startArrow=classic');
  }
  return parts.join(';') + ';';
}

/**
 * Exports any Velum canvas into uncompressed, Git-diffable `.drawio` (`mxfile`/`mxGraphModel`) XML.
 * Fully compatible with diagrams.net, VS Code Draw.io extension, and Velum's own `.drawio` importer.
 */
export function exportElementsToDrawioXml(
  elements: ExcalidrawElement[],
  diagramTitle = 'Velum Diagram'
): string {
  const visible = elements.filter((el) => !el.isDeleted && !el.isHidden);
  const vertices = visible.filter(
    (el) => el.type !== 'arrow' && el.type !== 'line' && el.type !== 'freedraw'
  );
  const edges = visible.filter((el) => el.type === 'arrow' || el.type === 'line');

  const idMap = new Map<string, string>();
  let nextCellNum = 2;
  for (const v of vertices) {
    idMap.set(v.id, `v_${nextCellNum++}`);
  }

  let minX = Infinity;
  let minY = Infinity;
  for (const el of visible) {
    const b = getNormalizedBounds(el);
    if (b.minX < minX) minX = b.minX;
    if (b.minY < minY) minY = b.minY;
  }
  if (!Number.isFinite(minX)) minX = 0;
  if (!Number.isFinite(minY)) minY = 0;

  const offsetX = 40 - minX;
  const offsetY = 40 - minY;

  const cellLines: string[] = [
    '        <mxCell id="0" />',
    '        <mxCell id="1" parent="0" />',
  ];

  for (const v of vertices) {
    const cellId = idMap.get(v.id)!;
    const b = getNormalizedBounds(v);
    const labelText =
      v.type === 'frame'
        ? v.frameName || v.text || 'Frame'
        : v.shapeVariant === 'erd-table' && v.tableData?.rows?.length
        ? [
            v.text || 'Entity',
            ...v.tableData.rows.slice(1).map((r) => r.filter(Boolean).join(' : ')),
          ].join('\n')
        : v.subtitle
        ? `${v.text || ''}\n${v.subtitle}`.trim()
        : v.text || '';

    const style = mapDrawioShapeStyle(v);
    const x = Math.round(b.minX + offsetX);
    const y = Math.round(b.minY + offsetY);
    const w = Math.max(40, Math.round(b.width));
    const h = Math.max(28, Math.round(b.height));

    cellLines.push(
      `        <mxCell id="${cellId}" value="${escapeXmlAttr(labelText)}" style="${escapeXmlAttr(
        style
      )}" vertex="1" parent="1">`,
      `          <mxGeometry x="${x}" y="${y}" width="${w}" height="${h}" as="geometry" />`,
      `        </mxCell>`
    );
  }

  for (const edge of edges) {
    const cellId = `e_${nextCellNum++}`;
    const srcCellId = edge.startBinding?.elementId ? idMap.get(edge.startBinding.elementId) : undefined;
    const tgtCellId = edge.endBinding?.elementId ? idMap.get(edge.endBinding.elementId) : undefined;
    const style = mapDrawioEdgeStyle(edge);
    const labelText = edge.text?.trim() || '';

    const sourceAttr = srcCellId ? ` source="${srcCellId}"` : '';
    const targetAttr = tgtCellId ? ` target="${tgtCellId}"` : '';

    if (srcCellId && tgtCellId) {
      cellLines.push(
        `        <mxCell id="${cellId}" value="${escapeXmlAttr(labelText)}" style="${escapeXmlAttr(
          style
        )}" edge="1" parent="1"${sourceAttr}${targetAttr}>`,
        `          <mxGeometry relative="1" as="geometry" />`,
        `        </mxCell>`
      );
    } else {
      const pts = edge.points && edge.points.length >= 2
        ? edge.points
        : [
            { x: 0, y: 0 },
            { x: edge.width || 120, y: edge.height || 0 },
          ];
      const sx = Math.round(edge.x + pts[0].x + offsetX);
      const sy = Math.round(edge.y + pts[0].y + offsetY);
      const ex = Math.round(edge.x + pts[pts.length - 1].x + offsetX);
      const ey = Math.round(edge.y + pts[pts.length - 1].y + offsetY);
      cellLines.push(
        `        <mxCell id="${cellId}" value="${escapeXmlAttr(labelText)}" style="${escapeXmlAttr(
          style
        )}" edge="1" parent="1"${sourceAttr}${targetAttr}>`,
        `          <mxGeometry relative="1" as="geometry">`,
        `            <mxPoint x="${sx}" y="${sy}" as="sourcePoint" />`,
        `            <mxPoint x="${ex}" y="${ey}" as="targetPoint" />`,
        `          </mxGeometry>`,
        `        </mxCell>`
      );
    }
  }

  const cleanTitle = escapeXmlAttr(diagramTitle || 'Velum Diagram');
  const diagramId = `velum_${Math.abs(diagramTitle.split('').reduce((acc, c) => (acc * 31 + c.charCodeAt(0)) | 0, 7)).toString(36)}`;

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<mxfile host="velum.studio" modified="${new Date().toISOString()}" agent="Velum Studio" version="24.7.0" type="device">`,
    `  <diagram id="${diagramId}" name="${cleanTitle}">`,
    `    <mxGraphModel dx="1200" dy="800" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="1169" pageHeight="827" math="0" shadow="0">`,
    `      <root>`,
    ...cellLines,
    `      </root>`,
    `    </mxGraphModel>`,
    `  </diagram>`,
    `</mxfile>`,
  ].join('\n');
}

function sanitizeMermaidId(raw: string, fallback: string): string {
  const cleaned = raw
    .replace(/[^a-zA-Z0-9_]/g, '_')
    .replace(/^[^a-zA-Z_]+/, '')
    .replace(/_+/g, '_')
    .slice(0, 28);
  return cleaned || fallback;
}

function escapeMermaidLabel(raw: string): string {
  return raw
    .replace(/"/g, "'")
    .replace(/\r?\n/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Exports any Velum canvas into clean Mermaid syntax (`erDiagram` if ERD tables dominate,
 * otherwise `flowchart LR` with subgraphs for frames/VPC boundaries and typed shapes).
 */
export function exportElementsToMermaid(
  elements: ExcalidrawElement[],
  direction: 'LR' | 'TD' = 'LR'
): { diagramType: 'flowchart' | 'erDiagram'; code: string; nodeCount: number; edgeCount: number } {
  const visible = elements.filter((el) => !el.isDeleted && !el.isHidden);
  const erdTables = visible.filter((el) => el.shapeVariant === 'erd-table');
  const connectors = visible.filter((el) => el.type === 'arrow' || el.type === 'line');

  // ERD mode when ERD tables exist and represent primary entities
  if (erdTables.length >= 1 && erdTables.length >= visible.filter((e) => e.type === 'rectangle').length / 2) {
    const idToTableName = new Map<string, string>();
    const lines: string[] = ['erDiagram'];

    erdTables.forEach((tbl, idx) => {
      const rawTitle = (tbl.text || tbl.tableData?.rows?.[0]?.[0] || `Table_${idx + 1}`).split('\n')[0];
      const safeName = sanitizeMermaidId(rawTitle, `Entity_${idx + 1}`).toUpperCase();
      idToTableName.set(tbl.id, safeName);
      lines.push(`  ${safeName} {`);
      const rows = tbl.tableData?.rows?.slice(1) || [];
      if (rows.length === 0) {
        lines.push(`    uuid id PK`);
      } else {
        for (const row of rows) {
          const colName = sanitizeMermaidId(row[0] || 'field', 'field');
          const colType = sanitizeMermaidId(row[1] || 'string', 'string').toLowerCase();
          const keyBadge = (row[2] || '').toUpperCase();
          const keySuffix = keyBadge === 'PK' || keyBadge === 'FK' || keyBadge === 'UK' ? ` ${keyBadge}` : '';
          lines.push(`    ${colType} ${colName}${keySuffix}`);
        }
      }
      lines.push('  }');
    });

    let edgeCount = 0;
    for (const c of connectors) {
      const from = c.startBinding?.elementId ? idToTableName.get(c.startBinding.elementId) : undefined;
      const to = c.endBinding?.elementId ? idToTableName.get(c.endBinding.elementId) : undefined;
      if (from && to && from !== to) {
        const rel = c.endArrowhead === 'crowsfoot' ? '||--o{' : '||--||';
        const label = escapeMermaidLabel(c.text || 'relates');
        lines.push(`  ${from} ${rel} ${to} : "${label}"`);
        edgeCount++;
      }
    }

    return {
      diagramType: 'erDiagram',
      code: lines.join('\n'),
      nodeCount: erdTables.length,
      edgeCount,
    };
  }

  // Flowchart mode
  const frames = visible.filter(
    (el) => el.type === 'frame' || el.shapeVariant === 'vpc-boundary' || el.shapeVariant === 'swimlane'
  );
  const nodes = visible.filter(
    (el) =>
      el.type !== 'arrow' &&
      el.type !== 'line' &&
      el.type !== 'freedraw' &&
      el.type !== 'frame' &&
      el.shapeVariant !== 'vpc-boundary' &&
      el.shapeVariant !== 'swimlane' &&
      el.shapeVariant !== 'legend-card' &&
      el.shapeVariant !== 'status-badge' &&
      el.shapeVariant !== 'sla-pill'
  );

  const idMap = new Map<string, string>();
  const usedIds = new Set<string>();
  const lines: string[] = [`flowchart ${direction}`];

  const getNodeId = (el: ExcalidrawElement, idx: number): string => {
    const label = (el.text || el.name || el.type).split('\n')[0];
    let base = sanitizeMermaidId(label, `N${idx + 1}`);
    let candidate = base;
    let suffix = 2;
    while (usedIds.has(candidate)) {
      candidate = `${base}_${suffix++}`;
    }
    usedIds.add(candidate);
    return candidate;
  };

  const renderNodeDecl = (el: ExcalidrawElement, nodeId: string): string => {
    const label = escapeMermaidLabel(
      el.subtitle ? `${el.text || el.type} (${el.subtitle})` : el.text || el.name || el.type
    );
    if (el.type === 'diamond') return `${nodeId}{"${label}"}`;
    if (el.type === 'ellipse') return `${nodeId}(["${label}"])`;
    if (el.shapeVariant === 'cylinder' || el.iconKey === 'database' || el.iconKey === 'postgres') {
      return `${nodeId}[("${label}")]`;
    }
    if (el.type === 'sticky') return `${nodeId}[/"${label}"/]`;
    return `${nodeId}["${label}"]`;
  };

  nodes.forEach((n, idx) => {
    idMap.set(n.id, getNodeId(n, idx));
  });

  // Group nodes inside containing frames as Mermaid subgraphs
  const assignedToFrame = new Set<string>();
  frames.forEach((frame, fIdx) => {
    const fb = getNormalizedBounds(frame);
    const children = nodes.filter((n) => {
      if (assignedToFrame.has(n.id)) return false;
      const nb = getNormalizedBounds(n);
      return (
        nb.centerX >= fb.minX &&
        nb.centerX <= fb.maxX &&
        nb.centerY >= fb.minY &&
        nb.centerY <= fb.maxY
      );
    });
    if (children.length === 0) return;

    const sgId = sanitizeMermaidId(frame.frameName || frame.text || `Group_${fIdx + 1}`, `SG_${fIdx + 1}`);
    const sgLabel = escapeMermaidLabel(frame.frameName || frame.text || `Group ${fIdx + 1}`);
    lines.push(`  subgraph ${sgId}["${sgLabel}"]`);
    for (const child of children) {
      assignedToFrame.add(child.id);
      lines.push(`    ${renderNodeDecl(child, idMap.get(child.id)!)}`);
    }
    lines.push('  end');
  });

  for (const n of nodes) {
    if (!assignedToFrame.has(n.id)) {
      lines.push(`  ${renderNodeDecl(n, idMap.get(n.id)!)}`);
    }
  }

  let edgeCount = 0;
  for (const c of connectors) {
    const from = c.startBinding?.elementId ? idMap.get(c.startBinding.elementId) : undefined;
    const to = c.endBinding?.elementId ? idMap.get(c.endBinding.elementId) : undefined;
    if (from && to) {
      const op =
        c.strokeStyle === 'dashed' || c.strokeStyle === 'dotted'
          ? '-.->'
          : c.type === 'line' || c.endArrowhead === null
          ? '---'
          : '-->';
      const label = escapeMermaidLabel(c.text || '');
      lines.push(label ? `  ${from} ${op}|"${label}"| ${to}` : `  ${from} ${op} ${to}`);
      edgeCount++;
    }
  }

  return {
    diagramType: 'flowchart',
    code: lines.join('\n'),
    nodeCount: nodes.length,
    edgeCount,
  };
}
