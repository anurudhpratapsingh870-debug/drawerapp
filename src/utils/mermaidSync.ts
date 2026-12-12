import { ExcalidrawElement, SceneDocument } from '../types/excalidraw';

/**
 * Produces clean, human-readable lowercase snake_case Mermaid identifiers
 * (e.g., "Slide 1 · Edge & Core Services" -> "slide_1_edge_core_services"),
 * truncating strictly on word boundaries so partial truncated tokens like
 * "Core_Ser" or "Event_Me" never appear.
 */
export function slugifyMermaidId(raw: string, fallbackIndex: number, maxLen = 36): string {
  const words = raw
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) {
    return `node_${fallbackIndex}`;
  }

  let acc = '';
  for (const w of words) {
    const candidate = acc ? `${acc}_${w}` : w;
    if (candidate.length <= maxLen) {
      acc = candidate;
    } else if (!acc) {
      acc = w.slice(0, maxLen);
      break;
    } else {
      break;
    }
  }

  if (!acc || /^[0-9]/.test(acc)) {
    return `n_${fallbackIndex}_${acc || 'node'}`;
  }
  return acc;
}

/**
 * Returns true if the element is a helper tip card, sticky note, or decorative paper-tape
 * that should be excluded from technical Mermaid architecture & RFC exports by default.
 */
export function isHelperTipOrSticky(el: ExcalidrawElement): boolean {
  if (el.type === 'sticky') return true;
  if (el.id.startsWith('sticky_tip_')) return true;
  if (el.shapeVariant === 'tape') return true;
  const text = (el.text || '').trim();
  if (/^(quick\s*tip|helper\s*tip|getting\s*started|tip:|pro\s*tip|hint:)/i.test(text)) {
    return true;
  }
  return false;
}

export function escapeMermaidLabel(text: string): string {
  return text
    .replace(/\r?\n/g, '<br/>')
    .replace(/"/g, '&quot;')
    .replace(/\|/g, '&#124;')
    .replace(/#/g, '&#35;')
    .replace(/;/g, '&#59;')
    .replace(/</g, (m, offset, str) => (str.slice(offset, offset + 5) === '<br/>' ? '<' : '&lt;'))
    .replace(/>/g, (m, offset, str) => (offset >= 4 && str.slice(offset - 4, offset + 1) === '<br/>' ? '>' : '&gt;'))
    .replace(/[[\]{}()]/g, (m) => {
      if (m === '[' || m === '{' || m === '(') return '&#40;';
      return '&#41;';
    })
    .trim();
}

function formatMermaidNode(id: string, el: ExcalidrawElement): string {
  const rawLabel = (el.text || el.name || el.type).trim() || id;
  const label = escapeMermaidLabel(rawLabel);

  if (el.shapeVariant === 'cylinder') {
    return `${id}[("${label}")]`;
  }
  if (el.type === 'diamond') {
    return `${id}{"${label}"}`;
  }
  if (el.type === 'ellipse') {
    return `${id}(["${label}"])`;
  }
  if (el.shapeVariant === 'hexagon') {
    return `${id}{{"${label}"}}`;
  }
  return `${id}["${label}"]`;
}

function isNodeInsideFrame(node: ExcalidrawElement, frame: ExcalidrawElement): boolean {
  const fx1 = Math.min(frame.x, frame.x + frame.width);
  const fy1 = Math.min(frame.y, frame.y + frame.height);
  const fx2 = Math.max(frame.x, frame.x + frame.width);
  const fy2 = Math.max(frame.y, frame.y + frame.height);
  const cx = node.x + node.width / 2;
  const cy = node.y + node.height / 2;
  return cx >= fx1 && cx <= fx2 && cy >= fy1 && cy <= fy2;
}

export interface MermaidSerializeOptions {
  direction?: 'LR' | 'TD';
  excludeStickiesAndTips?: boolean;
}

/**
 * Deterministically converts Velum spatial elements into clean Mermaid flowchart syntax,
 * preserving shape semantics, Frame/VPC subgraphs with clean slugified IDs, bound
 * connector labels/styles, and optionally excluding Sticky Notes & Quick Tip cards.
 */
export function serializeElementsToMermaid(
  elements: ExcalidrawElement[],
  directionOrOptions?: 'LR' | 'TD' | MermaidSerializeOptions
): string {
  const opts: MermaidSerializeOptions =
    typeof directionOrOptions === 'string'
      ? { direction: directionOrOptions, excludeStickiesAndTips: true }
      : { excludeStickiesAndTips: true, ...(directionOrOptions || {}) };

  const excludeStickiesAndTips = opts.excludeStickiesAndTips !== false;
  const direction = opts.direction;

  const active = elements.filter((e) => !e.isDeleted);
  const frames = active.filter((e) => e.type === 'frame' || e.shapeVariant === 'vpc-boundary');
  const nodes = active.filter((e) => {
    if (excludeStickiesAndTips && isHelperTipOrSticky(e)) return false;
    return (
      e.type === 'rectangle' ||
      e.type === 'diamond' ||
      e.type === 'ellipse' ||
      e.type === 'sticky' ||
      e.type === 'table'
    );
  });
  const connectors = active.filter((e) => e.type === 'arrow' || e.type === 'line');

  if (nodes.length === 0) {
    return `flowchart ${direction || 'LR'}\n  start_node["Start Node"] --> next_step["Next Step"]`;
  }

  // Infer direction from bounding box if unspecified
  let resolvedDir: 'LR' | 'TD' = direction || 'LR';
  if (!direction && nodes.length >= 2) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const n of nodes) {
      minX = Math.min(minX, n.x);
      minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + Math.abs(n.width));
      maxY = Math.max(maxY, n.y + Math.abs(n.height));
    }
    resolvedDir = maxY - minY > (maxX - minX) * 1.15 ? 'TD' : 'LR';
  }

  // Assign stable clean slugified Mermaid IDs
  const idMap = new Map<string, string>();
  const usedIds = new Set<string>();
  nodes.forEach((n, idx) => {
    // If element originated from a Mermaid compile (`mermaid_node_<id>`), keep its clean slug
    const explicitMermaidId = n.id.startsWith('mermaid_node_') ? n.id.slice('mermaid_node_'.length) : '';
    const labelBase = (n.text || n.name || `node_${idx + 1}`).split('\n')[0];
    const baseSlug = explicitMermaidId
      ? slugifyMermaidId(explicitMermaidId, idx + 1)
      : slugifyMermaidId(labelBase, idx + 1);
    let candidate = baseSlug;
    let suffix = 2;
    while (usedIds.has(candidate)) {
      candidate = `${baseSlug}_${suffix++}`;
    }
    usedIds.add(candidate);
    idMap.set(n.id, candidate);
  });

  const lines: string[] = [`flowchart ${resolvedDir}`];
  const assignedToFrame = new Set<string>();

  // Group nodes inside frames/VPC boundaries as clean Mermaid subgraphs
  frames.forEach((frame, fIdx) => {
    const members = nodes.filter((n) => !assignedToFrame.has(n.id) && isNodeInsideFrame(n, frame));
    if (members.length === 0) return;
    const rawTitle = frame.frameName || frame.text || `Group ${fIdx + 1}`;
    const frameTitle = escapeMermaidLabel(rawTitle);
    let frameId = slugifyMermaidId(rawTitle, fIdx + 1, 32);
    let suffix = 2;
    while (usedIds.has(frameId)) {
      frameId = `${slugifyMermaidId(rawTitle, fIdx + 1, 28)}_${suffix++}`;
    }
    usedIds.add(frameId);

    lines.push(`  subgraph ${frameId}["${frameTitle}"]`);
    for (const m of members) {
      assignedToFrame.add(m.id);
      const mid = idMap.get(m.id)!;
      lines.push(`    ${formatMermaidNode(mid, m)}`);
    }
    lines.push('  end');
  });

  // Top-level nodes outside frames
  for (const n of nodes) {
    if (assignedToFrame.has(n.id)) continue;
    const mid = idMap.get(n.id)!;
    lines.push(`  ${formatMermaidNode(mid, n)}`);
  }

  // Bound connectors -> Mermaid edges
  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const findNearestNodeId = (px: number, py: number): string | null => {
    let bestId: string | null = null;
    let bestDist = 72;
    for (const n of nodes) {
      const cx = n.x + n.width / 2;
      const cy = n.y + n.height / 2;
      const halfW = Math.abs(n.width) / 2;
      const halfH = Math.abs(n.height) / 2;
      const dx = Math.max(0, Math.abs(px - cx) - halfW);
      const dy = Math.max(0, Math.abs(py - cy) - halfH);
      const dist = Math.hypot(dx, dy);
      if (dist < bestDist) {
        bestDist = dist;
        bestId = n.id;
      }
    }
    return bestId;
  };

  for (const c of connectors) {
    let startId = c.startBinding?.elementId && nodeById.has(c.startBinding.elementId)
      ? c.startBinding.elementId
      : null;
    let endId = c.endBinding?.elementId && nodeById.has(c.endBinding.elementId)
      ? c.endBinding.elementId
      : null;

    if (!startId || !endId) {
      const pts = c.points && c.points.length >= 2
        ? c.points
        : [{ x: 0, y: 0 }, { x: c.width, y: c.height }];
      const p0 = { x: c.x + pts[0].x, y: c.y + pts[0].y };
      const pLast = { x: c.x + pts[pts.length - 1].x, y: c.y + pts[pts.length - 1].y };
      if (!startId) startId = findNearestNodeId(p0.x, p0.y);
      if (!endId) endId = findNearestNodeId(pLast.x, pLast.y);
    }

    if (!startId || !endId || startId === endId) continue;
    const from = idMap.get(startId);
    const to = idMap.get(endId);
    if (!from || !to) continue;

    const isDashed = c.strokeStyle === 'dashed' || c.strokeStyle === 'dotted';
    const isArrow = c.type === 'arrow' && c.endArrowhead !== null;
    const op = isArrow ? (isDashed ? '-.->' : '-->') : (isDashed ? '-.-' : '---');
    const edgeLabel = c.text?.trim() ? escapeMermaidLabel(c.text.trim()) : '';

    if (edgeLabel) {
      lines.push(`  ${from} ${op}|"${edgeLabel}"| ${to}`);
    } else {
      lines.push(`  ${from} ${op} ${to}`);
    }
  }

  return lines.join('\n');
}

export interface MermaidValidationIssue {
  line: number;
  message: string;
}

export interface MermaidValidationResult {
  valid: boolean;
  errors: MermaidValidationIssue[];
  nodeCount: number;
  edgeCount: number;
}

/**
 * Lightweight inline Mermaid syntax checker for Flowchart/Graph sources so syntax
 * issues highlight cleanly in the editor without mutating or crashing the canvas.
 */
export function validateMermaidSyntax(code: string): MermaidValidationResult {
  const errors: MermaidValidationIssue[] = [];
  const rawLines = code.split(/\r?\n/);
  const nonEmpty = rawLines
    .map((text, idx) => ({ line: idx + 1, text: text.trim() }))
    .filter((item) => item.text.length > 0 && !item.text.startsWith('%%'));

  if (nonEmpty.length === 0) {
    return {
      valid: false,
      errors: [{ line: 1, message: 'Mermaid diagram is empty. Start with "flowchart LR" or "flowchart TD".' }],
      nodeCount: 0,
      edgeCount: 0,
    };
  }

  const first = nonEmpty[0];
  if (!/^(?:flowchart|graph)\s+(?:LR|RL|TD|TB|BT)\b/i.test(first.text)) {
    errors.push({
      line: first.line,
      message: 'Expected diagram header on line 1 (e.g. "flowchart LR" or "flowchart TD").',
    });
  }

  let subgraphDepth = 0;
  let edgeCount = 0;
  const nodeIds = new Set<string>();

  for (let i = 0; i < nonEmpty.length; i++) {
    const { line, text } = nonEmpty[i];
    if (i === 0 && /^(?:flowchart|graph)\b/i.test(text)) continue;

    if (/^subgraph\b/i.test(text)) {
      if (text.replace(/^subgraph\b/i, '').trim().length === 0) {
        errors.push({ line, message: 'Subgraph declaration is missing an identifier/title.' });
      }
      subgraphDepth++;
      continue;
    }

    if (/^end$/i.test(text)) {
      if (subgraphDepth === 0) {
        errors.push({ line, message: 'Unexpected "end" without matching "subgraph".' });
      } else {
        subgraphDepth--;
      }
      continue;
    }

    if (/^(?:style|classDef|class|linkStyle|click|direction)\b/i.test(text)) continue;

    // Check unclosed double quotes
    const quoteCount = (text.match(/"/g) || []).length;
    if (quoteCount % 2 !== 0) {
      errors.push({ line, message: 'Unclosed double quote (") on this line.' });
    }

    // Check unbalanced square/curly brackets outside quotes
    const stripped = text.replace(/"[^"]*"/g, '""');
    const openSq = (stripped.match(/\[/g) || []).length;
    const closeSq = (stripped.match(/\]/g) || []).length;
    const openCurly = (stripped.match(/\{/g) || []).length;
    const closeCurly = (stripped.match(/\}/g) || []).length;
    if (openSq !== closeSq) {
      errors.push({ line, message: 'Unbalanced square brackets "[" / "]".' });
    }
    if (openCurly !== closeCurly) {
      errors.push({ line, message: 'Unbalanced curly braces "{" / "}".' });
    }

    // Detect dangling arrow with missing target/source
    if (/^\s*(-->|-\.->|==>|---)/.test(text) || /(-->|-\.->|==>|---)\s*(\|[^|]*\|\s*)?$/.test(text)) {
      errors.push({ line, message: 'Incomplete connector — specify both source and target nodes.' });
    } else if (/(-->|-\.->|==>|---|\.\.-|-\.-)/.test(text)) {
      edgeCount++;
    }

    const idTokens = text.match(/^[A-Za-z0-9_-]+/);
    if (idTokens) nodeIds.add(idTokens[0]);
  }

  if (subgraphDepth > 0) {
    errors.push({
      line: nonEmpty[nonEmpty.length - 1].line,
      message: `${subgraphDepth} unclosed subgraph block(s) — add matching "end".`,
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    nodeCount: nodeIds.size,
    edgeCount,
  };
}

/**
 * Exports an entire Velum board into a clean, PR/Notion/Obsidian-ready Architecture RFC
 * Markdown document including embedded Mermaid source, GFM tables, and frame notes.
 */
export function exportBoardToMarkdownRFC(
  scene: SceneDocument,
  folderContext?: string,
  options?: { excludeStickiesAndTips?: boolean }
): string {
  const excludeStickiesAndTips = options?.excludeStickiesAndTips !== false;
  const active = (scene.elements || []).filter((e) => !e.isDeleted);
  const mermaid = serializeElementsToMermaid(active, { excludeStickiesAndTips });
  const tables = active.filter((e) => e.type === 'table' && e.tableData?.rows?.length);
  const frames = active.filter((e) => e.type === 'frame');
  const stickies = excludeStickiesAndTips
    ? []
    : active.filter((e) => e.type === 'sticky' && e.text?.trim() && !isHelperTipOrSticky(e));

  const sections: string[] = [
    `# ${scene.title}`,
    '',
    `> Exported from Velum Studio · ${active.length} canvas objects · Updated ${scene.updatedAt}`,
    '',
  ];

  if (folderContext && folderContext.trim()) {
    sections.push('## Project Context', '', folderContext.trim(), '');
  }

  sections.push('## Architecture Flow (Mermaid)', '', '```mermaid', mermaid, '```', '');

  if (frames.length > 0) {
    sections.push('## Walkthrough Frames', '');
    frames.forEach((f, idx) => {
      const title = f.frameName || f.text || `Frame ${idx + 1}`;
      sections.push(`### ${idx + 1}. ${title}`);
      if (f.speakerNotes?.trim()) {
        sections.push('', f.speakerNotes.trim());
      }
      sections.push('');
    });
  }

  if (tables.length > 0) {
    sections.push('## Data & Specification Tables', '');
    tables.forEach((t, idx) => {
      const rows = t.tableData?.rows || [];
      if (rows.length === 0) return;
      sections.push(`### ${t.name || `Table ${idx + 1}`}`, '');
      const header = rows[0];
      sections.push(`| ${header.map((c) => c.replace(/\|/g, '\\|')).join(' | ')} |`);
      sections.push(`| ${header.map(() => '---').join(' | ')} |`);
      for (let r = 1; r < rows.length; r++) {
        sections.push(`| ${rows[r].map((c) => c.replace(/\|/g, '\\|')).join(' | ')} |`);
      }
      sections.push('');
    });
  }

  if (stickies.length > 0) {
    sections.push('## Design Notes & Callouts', '');
    for (const s of stickies) {
      sections.push(`- ${s.text!.trim().replace(/\n+/g, ' — ')}`);
    }
    sections.push('');
  }

  return sections.join('\n').trim() + '\n';
}

export interface MermaidSyncOptions {
  roughness?: 0 | 1 | 2;
  fillStyle?: 'hachure' | 'cross-hatch' | 'solid' | 'zigzag' | 'gradient';
  colorScheme?: 'pastel' | 'vibrant' | 'monochrome';
  preserveExcludedNotes?: boolean;
}

/**
 * Bidirectional Mermaid Sync: parses updated Mermaid source into elements while preserving
 * existing spatial coordinates (x, y, width, height) and rich metadata (iconKey, subtitle,
 * description, healthStatus, custom fills) of any previously placed nodes that match by
 * stable Mermaid ID, slugified ID, or normalized label.
 */
export function syncMermaidPreservingPositions(
  mermaidCode: string,
  existingElements: ExcalidrawElement[],
  parseFn: (code: string, opts?: MermaidSyncOptions) => ExcalidrawElement[],
  options?: MermaidSyncOptions
): ExcalidrawElement[] {
  const fresh = parseFn(mermaidCode, options);
  const existingNodes = existingElements.filter(
    (e) => !e.isDeleted && e.type !== 'arrow' && e.type !== 'line'
  );
  if (existingNodes.length === 0) return fresh;

  const byExactId = new Map<string, ExcalidrawElement>();
  const byNormalizedLabel = new Map<string, ExcalidrawElement>();
  const bySlugId = new Map<string, ExcalidrawElement>();

  const normalizeLabelKey = (raw: string) =>
    raw.replace(/^["']|["']$/g, '').trim().toLowerCase();

  existingNodes.forEach((node, idx) => {
    byExactId.set(node.id, node);
    if (node.id.startsWith('mermaid_node_')) {
      const mId = node.id.slice('mermaid_node_'.length).toLowerCase();
      if (!bySlugId.has(mId)) bySlugId.set(mId, node);
    }
    const labelKey = normalizeLabelKey(node.text || node.name || '');
    if (labelKey && !byNormalizedLabel.has(labelKey)) {
      byNormalizedLabel.set(labelKey, node);
    }
    const sid = slugifyMermaidId((node.text || node.name || `node_${idx + 1}`).split('\n')[0], idx + 1);
    if (!bySlugId.has(sid)) {
      bySlugId.set(sid, node);
    }
  });

  // Preserve matched node geometry & styling
  const matchedFreshNodeMap = new Map<string, ExcalidrawElement>();
  const updatedNodes = fresh.map((el) => {
    if (el.type === 'arrow' || el.type === 'line') return el;
    const rawMermaidId = el.id.startsWith('mermaid_node_') ? el.id.slice('mermaid_node_'.length).toLowerCase() : '';
    const lbl = normalizeLabelKey(el.text || el.name || '');
    const sid = slugifyMermaidId((el.text || el.name || '').split('\n')[0], 1);
    const prev =
      (rawMermaidId ? bySlugId.get(rawMermaidId) : undefined) ||
      byExactId.get(el.id) ||
      byNormalizedLabel.get(lbl) ||
      bySlugId.get(sid);

    if (!prev) {
      matchedFreshNodeMap.set(el.id, el);
      return el;
    }

    const preserved: ExcalidrawElement = {
      ...el,
      id: prev.id,
      x: prev.x,
      y: prev.y,
      width: prev.width,
      height: prev.height,
      angle: prev.angle,
      iconKey: prev.iconKey,
      subtitle: prev.subtitle,
      description: prev.description,
      roleLayer: prev.roleLayer,
      docsUrl: prev.docsUrl,
      slaMetric: prev.slaMetric,
      tableData: prev.tableData,
      healthStatus: prev.healthStatus,
      backgroundColor: prev.backgroundColor,
      strokeColor: prev.strokeColor,
      textColor: prev.textColor,
      borderRadius: prev.borderRadius,
      shadow: prev.shadow,
      shapeVariant: prev.shapeVariant,
      version: prev.version + 1,
    };
    matchedFreshNodeMap.set(el.id, preserved);
    return preserved;
  });

  // Remap arrow endpoints and bindings to preserved node coordinates
  const remapped = updatedNodes.map((el) => {
    if (el.type !== 'arrow' && el.type !== 'line') return el;
    const startNode = el.startBinding?.elementId ? matchedFreshNodeMap.get(el.startBinding.elementId) : null;
    const endNode = el.endBinding?.elementId ? matchedFreshNodeMap.get(el.endBinding.elementId) : null;

    if (!startNode || !endNode) return el;

    const sx = startNode.x + startNode.width / 2;
    const sy = startNode.y + startNode.height / 2;
    const ex = endNode.x + endNode.width / 2;
    const ey = endNode.y + endNode.height / 2;
    const dx = ex - sx;
    const dy = ey - sy;

    let p0x = sx;
    let p0y = sy;
    let p1x = ex;
    let p1y = ey;
    if (Math.abs(dx) >= Math.abs(dy)) {
      p0x = dx >= 0 ? startNode.x + startNode.width : startNode.x;
      p1x = dx >= 0 ? endNode.x : endNode.x + endNode.width;
    } else {
      p0y = dy >= 0 ? startNode.y + startNode.height : startNode.y;
      p1y = dy >= 0 ? endNode.y : endNode.y + endNode.height;
    }

    return {
      ...el,
      x: p0x,
      y: p0y,
      width: p1x - p0x,
      height: p1y - p0y,
      points: [
        { x: 0, y: 0 },
        { x: p1x - p0x, y: p1y - p0y },
      ],
      startBinding: el.startBinding ? { ...el.startBinding, elementId: startNode.id } : null,
      endBinding: el.endBinding ? { ...el.endBinding, elementId: endNode.id } : null,
    };
  });

  // Optionally keep existing Frames / VPC boundaries and excluded helper stickies intact
  if (options?.preserveExcludedNotes) {
    const keptIds = new Set(remapped.map((e) => e.id));
    const extras = existingElements.filter(
      (e) =>
        !e.isDeleted &&
        !keptIds.has(e.id) &&
        (e.type === 'frame' || e.shapeVariant === 'vpc-boundary' || isHelperTipOrSticky(e))
    );
    return [...extras, ...remapped];
  }

  return remapped;
}
