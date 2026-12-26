/**
 * Calque Frame Pro Engine
 * Pure, framework-agnostic logic for:
 * 1. Safe Nested Auto Layout trees (wrap, reparent with cycle guard, unwrap, recursive layout)
 * 2. Live DESIGN.md bidirectional contract (Google Stitch 2.0 standard) & AI context packing
 * 3. Inline semantic token variable bindings
 * 4. Figma-ready clean Flexbox/Grid HTML bundle (for html.to.design import)
 * 5. Safe deterministic HTML/Tailwind paste-to-editable-layers parser
 * 6. Curated SaaS UI Template Library remixed with active brand tokens
 * 7. Multi-page file organization helpers
 */

import {
  DEVICE_PRESETS,
  DEFAULT_TOKEN_MODES,
  DevicePresetId,
  FrameArtboard,
  FrameDesignMdSpec,
  FrameDesignTokens,
  FrameLayoutMode,
  FrameNode,
  FrameNodeType,
  FramePage,
  FrameState,
  FrameTokenModeId,
  FrameTokenPalette,
  resolveActiveTokenPalette,
} from './frameEngine';

// ---------------------------------------------------------------------------
// 1. TOKEN VARIABLE BINDINGS
// ---------------------------------------------------------------------------

export interface FrameBindableTokenDef {
  key: string;
  label: string;
  group: 'color' | 'number';
  description: string;
}

export const FRAME_BINDABLE_TOKENS: FrameBindableTokenDef[] = [
  { key: 'surface', label: 'Surface', group: 'color', description: 'Primary card / canvas fill' },
  { key: 'surfaceAlt', label: 'Surface Alt', group: 'color', description: 'Muted tint or input background' },
  { key: 'textPrimary', label: 'Text Primary', group: 'color', description: 'Primary readable ink' },
  { key: 'textMuted', label: 'Text Muted', group: 'color', description: 'Secondary label & caption ink' },
  { key: 'border', label: 'Border', group: 'color', description: 'Hairline container divider' },
  { key: 'accent', label: 'Accent', group: 'color', description: 'High-intent CTA & active state' },
  { key: 'accentText', label: 'Accent Text', group: 'color', description: 'Foreground on accent fill' },
  { key: 'radius', label: 'Radius Scale', group: 'number', description: 'Global corner radius token' },
  { key: 'radiusSm', label: 'Radius SM', group: 'number', description: 'Compact 4px corner radius' },
  { key: 'radiusLg', label: 'Radius LG', group: 'number', description: 'Soft 16px corner radius' },
  { key: 'spacingUnit', label: 'Spacing Unit', group: 'number', description: 'Base density spacing step' },
  { key: 'spacingTight', label: 'Spacing Tight', group: 'number', description: 'Tight half-unit gap' },
  { key: 'spacingWide', label: 'Spacing Wide', group: 'number', description: 'Generous double-unit gap' },
];

export function resolveTokenBoundValue(
  tokenKey: string,
  tokens: FrameDesignTokens
): string | number | undefined {
  const palette = resolveActiveTokenPalette(tokens);
  const colorMap: Record<string, string> = {
    surface: palette.surface,
    surfaceAlt: palette.surfaceAlt,
    textPrimary: palette.textPrimary,
    textMuted: palette.textMuted,
    border: palette.border,
    accent: palette.accent,
    accentText: palette.accentText,
  };
  if (tokenKey in colorMap) return colorMap[tokenKey];

  const unit = tokens.spacingUnit || 8;
  const numMap: Record<string, number> = {
    radius: tokens.radiusScale,
    radiusSm: 4,
    radiusLg: 16,
    spacingUnit: unit,
    spacingTight: Math.max(4, Math.round(unit / 2)),
    spacingWide: unit * 2,
  };
  return numMap[tokenKey];
}

export function resolveNodeWithTokenBindings(
  node: FrameNode,
  tokens: FrameDesignTokens
): FrameNode {
  const bindings = node.tokenBindings;
  if (!bindings) return node;
  let next: FrameNode = node;
  const assign = (patch: Partial<FrameNode>) => {
    if (next === node) next = { ...node };
    Object.assign(next, patch);
  };

  if (bindings.fill) {
    const val = resolveTokenBoundValue(bindings.fill, tokens);
    if (typeof val === 'string') assign({ fill: val });
  }
  if (bindings.strokeColor) {
    const val = resolveTokenBoundValue(bindings.strokeColor, tokens);
    if (typeof val === 'string') assign({ strokeColor: val });
  }
  if (bindings.textColor) {
    const val = resolveTokenBoundValue(bindings.textColor, tokens);
    if (typeof val === 'string') assign({ textColor: val });
  }
  if (bindings.radius) {
    const val = resolveTokenBoundValue(bindings.radius, tokens);
    if (typeof val === 'number') assign({ radius: val });
  }
  if (bindings.gap) {
    const val = resolveTokenBoundValue(bindings.gap, tokens);
    if (typeof val === 'number') assign({ gap: val });
  }
  if (bindings.padding) {
    const val = resolveTokenBoundValue(bindings.padding, tokens);
    if (typeof val === 'number') assign({ padding: val });
  }
  return next;
}

// ---------------------------------------------------------------------------
// 2. SAFE NESTED AUTO LAYOUT TREE ENGINE
// ---------------------------------------------------------------------------

export function getRootNodes(artboard: FrameArtboard): FrameNode[] {
  const ids = new Set(artboard.nodes.map((n) => n.id));
  return artboard.nodes.filter((n) => !n.parentId || !ids.has(n.parentId));
}

export function getChildNodes(artboard: FrameArtboard, parentId: string): FrameNode[] {
  const parent = artboard.nodes.find((n) => n.id === parentId);
  const direct = artboard.nodes.filter((n) => n.parentId === parentId);
  if (!parent?.childIds || parent.childIds.length === 0) return direct;
  const order = new Map(parent.childIds.map((id, i) => [id, i]));
  return [...direct].sort((a, b) => (order.get(a.id) ?? 999) - (order.get(b.id) ?? 999));
}

export function isDescendantNode(
  artboard: FrameArtboard,
  candidateId: string,
  ancestorId: string
): boolean {
  if (candidateId === ancestorId) return true;
  const nodeMap = new Map(artboard.nodes.map((n) => [n.id, n]));
  let cursor = nodeMap.get(candidateId);
  const visited = new Set<string>();
  while (cursor?.parentId) {
    if (visited.has(cursor.id)) return false;
    visited.add(cursor.id);
    if (cursor.parentId === ancestorId) return true;
    cursor = nodeMap.get(cursor.parentId);
  }
  return false;
}

function clampSize(
  val: number,
  min?: number,
  max?: number
): number {
  let out = val;
  if (typeof min === 'number' && Number.isFinite(min)) out = Math.max(min, out);
  if (typeof max === 'number' && Number.isFinite(max) && max >= (min ?? 0)) out = Math.min(max, out);
  return Math.max(24, Math.round(out));
}

function resolvePaddingSides(node: { padding?: number; paddingSides?: { t: number; r: number; b: number; l: number } }) {
  const base = node.padding ?? 12;
  if (node.paddingSides) {
    return node.paddingSides;
  }
  return { t: base, r: base, b: base, l: base };
}

/**
 * Recursively computes Auto Layout positions & sizes for nested container nodes
 * (and top-level artboard children) while respecting Fixed/Hug/Fill sizing,
 * Min/Max bounds, Wrap, CSS Grid, and Absolute-positioned overlays.
 */
export function applyNestedLayoutToArtboard(artboard: FrameArtboard): FrameArtboard {
  const nodeMap = new Map<string, FrameNode>(artboard.nodes.map((n) => [n.id, { ...n }]));

  const layoutContainerChildren = (
    containerId: string | null,
    boxWidth: number,
    layoutMode: FrameLayoutMode,
    gap: number,
    pad: { t: number; r: number; b: number; l: number },
    wrap: boolean,
    gridCols: 1 | 2 | 3 | 4,
    alignItems: 'start' | 'center' | 'end' | 'stretch'
  ): { contentHeight: number; contentWidth: number } => {
    const children = artboard.nodes
      .filter((n) => {
        const cur = nodeMap.get(n.id);
        if (!cur) return false;
        const pid = cur.parentId && nodeMap.has(cur.parentId) ? cur.parentId : null;
        return pid === containerId;
      })
      .map((n) => nodeMap.get(n.id)!);

    // Respect explicit childIds ordering when available
    if (containerId) {
      const parent = nodeMap.get(containerId);
      if (parent?.childIds?.length) {
        const order = new Map(parent.childIds.map((id, i) => [id, i]));
        children.sort((a, b) => (order.get(a.id) ?? 999) - (order.get(b.id) ?? 999));
      }
    }

    // Recurse bottom-up so nested containers compute their hug sizes first
    const innerWidth = Math.max(80, boxWidth - pad.l - pad.r);
    for (const child of children) {
      if (child.isContainer || child.type === 'container') {
        const cPad = resolvePaddingSides(child);
        const cGap = child.gap ?? 10;
        const cMode = child.layoutMode || 'auto-vertical';
        const cCols = child.gridColumns || 2;
        const cWrap = Boolean(child.layoutWrap);
        const cAlign = child.alignItems || 'stretch';
        const targetChildW =
          child.sizingH === 'fill'
            ? clampSize(innerWidth, child.minWidth, child.maxWidth)
            : clampSize(Math.min(child.width, innerWidth), child.minWidth, child.maxWidth);
        const { contentHeight, contentWidth } = layoutContainerChildren(
          child.id,
          targetChildW,
          cMode,
          cGap,
          cPad,
          cWrap,
          cCols,
          cAlign
        );
        if (child.sizingH === 'hug' && cMode === 'auto-horizontal') {
          child.width = clampSize(Math.min(contentWidth, innerWidth), child.minWidth, child.maxWidth);
        } else {
          child.width = targetChildW;
        }
        if (child.sizingV === 'hug' || child.sizingV === undefined) {
          child.height = clampSize(contentHeight, child.minHeight, child.maxHeight);
        } else {
          child.height = clampSize(child.height, child.minHeight, child.maxHeight);
        }
      }
    }

    const flowChildren = children.filter((c) => !c.absoluteInAutoLayout && !c.hidden);
    if (layoutMode === 'free' || flowChildren.length === 0) {
      const maxRight = flowChildren.reduce((m, c) => Math.max(m, c.x + c.width), 0);
      const maxBottom = flowChildren.reduce((m, c) => Math.max(m, c.y + c.height), 0);
      return {
        contentWidth: Math.max(pad.l + pad.r + 48, maxRight + pad.r),
        contentHeight: Math.max(pad.t + pad.b + 40, maxBottom + pad.b),
      };
    }

    if (layoutMode === 'auto-vertical') {
      let cursorY = pad.t;
      let maxChildW = 0;
      for (const child of flowChildren) {
        const fillH = child.sizingH === 'fill' || (!child.sizingH && child.type !== 'metric' && child.type !== 'icon');
        const nextW = fillH
          ? clampSize(innerWidth, child.minWidth, child.maxWidth)
          : clampSize(Math.min(child.width, innerWidth), child.minWidth, child.maxWidth);
        const x =
          alignItems === 'center'
            ? Math.round(pad.l + (innerWidth - nextW) / 2)
            : alignItems === 'end'
            ? Math.round(boxWidth - pad.r - nextW)
            : pad.l;
        child.x = x;
        child.y = cursorY;
        child.width = nextW;
        child.height = clampSize(child.height, child.minHeight, child.maxHeight);
        maxChildW = Math.max(maxChildW, nextW);
        cursorY += child.height + gap;
      }
      return {
        contentWidth: pad.l + maxChildW + pad.r,
        contentHeight: cursorY - gap + pad.b,
      };
    }

    if (layoutMode === 'auto-horizontal') {
      const fillCount = flowChildren.filter((c) => c.sizingH === 'fill').length;
      const fixedSum = flowChildren
        .filter((c) => c.sizingH !== 'fill')
        .reduce((sum, c) => sum + c.width, 0);
      const totalGap = gap * Math.max(0, flowChildren.length - 1);
      const fillW =
        fillCount > 0 && !wrap
          ? Math.max(48, Math.floor((innerWidth - fixedSum - totalGap) / fillCount))
          : innerWidth;

      let cursorX = pad.l;
      let cursorY = pad.t;
      let rowMaxH = 0;
      let maxRowW = pad.l;
      for (const child of flowChildren) {
        const nextW =
          child.sizingH === 'fill' && !wrap
            ? clampSize(fillW, child.minWidth, child.maxWidth)
            : clampSize(Math.min(child.width, innerWidth), child.minWidth, child.maxWidth);
        if (wrap && cursorX > pad.l && cursorX + nextW > boxWidth - pad.r) {
          cursorX = pad.l;
          cursorY += rowMaxH + gap;
          rowMaxH = 0;
        }
        child.x = cursorX;
        child.y = cursorY;
        child.width = nextW;
        child.height = clampSize(child.height, child.minHeight, child.maxHeight);
        maxRowW = Math.max(maxRowW, cursorX + nextW);
        cursorX += nextW + gap;
        rowMaxH = Math.max(rowMaxH, child.height);
      }
      return {
        contentWidth: maxRowW + pad.r,
        contentHeight: cursorY + rowMaxH + pad.b,
      };
    }

    // css-grid
    const cols = boxWidth < 360 ? 1 : gridCols;
    const cellW = Math.max(56, Math.floor((innerWidth - gap * (cols - 1)) / cols));
    let cursorY = pad.t;
    let colIdx = 0;
    let rowMaxH = 0;
    for (const child of flowChildren) {
      const spanFull =
        cols === 1 || child.type === 'navbar' || child.type === 'tabbar' || child.type === 'hero';
      if (spanFull) {
        if (colIdx > 0) {
          cursorY += rowMaxH + gap;
          colIdx = 0;
          rowMaxH = 0;
        }
        child.x = pad.l;
        child.y = cursorY;
        child.width = clampSize(innerWidth, child.minWidth, child.maxWidth);
        cursorY += child.height + gap;
        continue;
      }
      child.x = pad.l + colIdx * (cellW + gap);
      child.y = cursorY;
      child.width = clampSize(cellW, child.minWidth, child.maxWidth);
      rowMaxH = Math.max(rowMaxH, child.height);
      colIdx += 1;
      if (colIdx >= cols) {
        colIdx = 0;
        cursorY += rowMaxH + gap;
        rowMaxH = 0;
      }
    }
    const contentHeight = colIdx > 0 ? cursorY + rowMaxH + pad.b : cursorY - gap + pad.b;
    return { contentWidth: boxWidth, contentHeight };
  };

  const abPad = { t: artboard.padding, r: artboard.padding, b: artboard.padding, l: artboard.padding };
  const { contentHeight } = layoutContainerChildren(
    null,
    artboard.width,
    artboard.layoutMode,
    artboard.gap,
    abPad,
    false,
    artboard.gridColumns || 2,
    artboard.alignItems || 'stretch'
  );

  const spec = DEVICE_PRESETS[artboard.preset];
  const minH = artboard.minHeight ?? (artboard.width > artboard.height ? Math.min(spec.width, spec.height) : spec.height);
  const nextHeight =
    artboard.layoutMode === 'free' ? artboard.height : Math.max(minH, contentHeight);

  return {
    ...artboard,
    height: nextHeight,
    nodes: artboard.nodes.map((n) => nodeMap.get(n.id) || n),
  };
}

export function wrapNodesInContainer(
  artboard: FrameArtboard,
  nodeIds: string[],
  layoutMode: FrameLayoutMode = 'auto-vertical'
): { artboard: FrameArtboard; container: FrameNode } | null {
  const idSet = new Set(nodeIds);
  const selected = artboard.nodes.filter((n) => idSet.has(n.id));
  if (selected.length === 0) return null;

  const sharedParentId = selected[0].parentId ?? null;
  const minX = Math.min(...selected.map((n) => n.x));
  const minY = Math.min(...selected.map((n) => n.y));
  const maxR = Math.max(...selected.map((n) => n.x + n.width));
  const maxB = Math.max(...selected.map((n) => n.y + n.height));
  const pad = 12;
  const containerId = `frame_grp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;

  const container: FrameNode = {
    id: containerId,
    type: 'container',
    label: `Frame (${selected.length})`,
    x: Math.max(0, minX - pad),
    y: Math.max(0, minY - pad),
    width: Math.max(120, maxR - minX + pad * 2),
    height: Math.max(72, maxB - minY + pad * 2),
    variant: 'surface',
    radius: 10,
    strokeWidth: 1,
    isContainer: true,
    parentId: sharedParentId,
    childIds: selected.map((n) => n.id),
    layoutMode,
    layoutWrap: false,
    gap: 10,
    padding: pad,
    sizingH: 'fill',
    sizingV: 'hug',
  };

  const nextNodes: FrameNode[] = [];
  let inserted = false;
  for (const n of artboard.nodes) {
    if (idSet.has(n.id)) {
      if (!inserted) {
        nextNodes.push(container);
        inserted = true;
      }
      nextNodes.push({
        ...n,
        parentId: containerId,
        x: Math.max(pad, n.x - container.x),
        y: Math.max(pad, n.y - container.y),
      });
    } else if (n.id === sharedParentId && n.childIds) {
      const nextChildIds = n.childIds.filter((cid) => !idSet.has(cid));
      if (!nextChildIds.includes(containerId)) nextChildIds.push(containerId);
      nextNodes.push({ ...n, childIds: nextChildIds });
    } else {
      nextNodes.push(n);
    }
  }

  const nextArtboard = applyNestedLayoutToArtboard({ ...artboard, nodes: nextNodes });
  const updatedContainer = nextArtboard.nodes.find((n) => n.id === containerId) || container;
  return { artboard: nextArtboard, container: updatedContainer };
}

export function unwrapContainer(
  artboard: FrameArtboard,
  containerId: string
): FrameArtboard {
  const container = artboard.nodes.find((n) => n.id === containerId);
  if (!container || (!container.isContainer && container.type !== 'container')) return artboard;
  const parentId = container.parentId ?? null;

  const nextNodes = artboard.nodes
    .filter((n) => n.id !== containerId)
    .map((n) => {
      if (n.parentId === containerId) {
        return {
          ...n,
          parentId,
          x: Math.max(0, container.x + n.x),
          y: Math.max(0, container.y + n.y),
        };
      }
      if (n.id === parentId && n.childIds) {
        const promoted = artboard.nodes.filter((c) => c.parentId === containerId).map((c) => c.id);
        return {
          ...n,
          childIds: n.childIds.flatMap((cid) => (cid === containerId ? promoted : [cid])),
        };
      }
      return n;
    });

  return applyNestedLayoutToArtboard({ ...artboard, nodes: nextNodes });
}

export function reparentNodeInArtboard(
  artboard: FrameArtboard,
  sourceNodeId: string,
  targetParentId: string | null,
  insertBeforeId?: string
): FrameArtboard {
  const src = artboard.nodes.find((n) => n.id === sourceNodeId);
  if (!src) return artboard;
  // Prevent self-nesting or ancestor-into-descendant cycles
  if (targetParentId && isDescendantNode(artboard, targetParentId, sourceNodeId)) {
    return artboard;
  }
  if (targetParentId) {
    const tgt = artboard.nodes.find((n) => n.id === targetParentId);
    if (!tgt || (!tgt.isContainer && tgt.type !== 'container')) return artboard;
  }

  const oldParentId = src.parentId ?? null;
  let nextNodes = artboard.nodes.map((n) => {
    if (n.id === sourceNodeId) {
      return { ...n, parentId: targetParentId };
    }
    if (oldParentId && n.id === oldParentId && n.childIds) {
      return { ...n, childIds: n.childIds.filter((id) => id !== sourceNodeId) };
    }
    return n;
  });

  if (targetParentId) {
    nextNodes = nextNodes.map((n) => {
      if (n.id !== targetParentId) return n;
      const existing = (n.childIds || artboard.nodes.filter((c) => c.parentId === targetParentId).map((c) => c.id))
        .filter((id) => id !== sourceNodeId);
      if (insertBeforeId) {
        const idx = existing.indexOf(insertBeforeId);
        if (idx >= 0) existing.splice(idx, 0, sourceNodeId);
        else existing.push(sourceNodeId);
      } else {
        existing.push(sourceNodeId);
      }
      return { ...n, childIds: existing };
    });
  } else if (insertBeforeId) {
    const srcUpdated = nextNodes.find((n) => n.id === sourceNodeId);
    if (srcUpdated) {
      const rest = nextNodes.filter((n) => n.id !== sourceNodeId);
      const targetIdx = rest.findIndex((n) => n.id === insertBeforeId);
      if (targetIdx >= 0) rest.splice(targetIdx, 0, srcUpdated);
      else rest.push(srcUpdated);
      nextNodes = rest;
    }
  }

  return applyNestedLayoutToArtboard({ ...artboard, nodes: nextNodes });
}

// ---------------------------------------------------------------------------
// 3. LIVE DESIGN.MD CONTRACT (GOOGLE STITCH 2.0 STANDARD)
// ---------------------------------------------------------------------------

export function generateDesignMdFromState(title: string, state: FrameState): string {
  const activeMode = state.tokens.activeMode || state.tokens.previewMode || 'light';
  const modes = state.tokens.modes || DEFAULT_TOKEN_MODES;
  const activePalette = resolveActiveTokenPalette(state.tokens);
  const spec = state.designMd;
  const fontDisplay = spec?.fontDisplay || 'Plus Jakarta Sans';
  const fontBody = spec?.fontBody || 'DM Sans';
  const fontMono = spec?.fontMono || 'JetBrains Mono';
  const principles = spec?.principles?.length
    ? spec.principles
    : [
        'Calm neutral surfaces with high-intent accent concentrated strictly on primary actions.',
        'Consistent hairline borders and single-elevation depth — avoid nested card boxes.',
        'All numeric metrics, counters, and dimensions use tabular figures.',
      ];
  const antiPatterns = spec?.antiPatterns?.length
    ? spec.antiPatterns
    : [
        'Do not invent hardcoded hex values outside the semantic token table.',
        'Do not wrap static metadata tags in rounded pill capsules.',
        'Do not emit script tags or inline JavaScript handlers inside custom widgets.',
      ];

  const masters = state.components || [];
  const tokenRows = (['light', 'dark', 'high-contrast', 'warm-editorial'] as FrameTokenModeId[]).map(
    (m) => {
      const p = modes[m] || DEFAULT_TOKEN_MODES[m];
      return `| ${m} | \`${p.surface}\` | \`${p.surfaceAlt}\` | \`${p.textPrimary}\` | \`${p.textMuted}\` | \`${p.border}\` | \`${p.accent}\` | \`${p.accentText}\` |`;
    }
  );

  const lines = [
    '---',
    `name: "${title}"`,
    `format: design-md/v1`,
    `activeMode: ${activeMode}`,
    `density: ${state.tokens.density || 'cozy'}`,
    `radiusScale: ${state.tokens.radiusScale}px`,
    `spacingUnit: ${state.tokens.spacingUnit}px`,
    `fontDisplay: "${fontDisplay}"`,
    `fontBody: "${fontBody}"`,
    `fontMono: "${fontMono}"`,
    '---',
    '',
    `# ${title} — DESIGN.md`,
    '',
    'Portable design system specification synchronized with Calque Frame tokens, layouts, and AI generation.',
    '',
    '## Visual Principles',
    ...principles.map((p) => `- ${p}`),
    '',
    '## Semantic Color Tokens',
    '| Mode | surface | surfaceAlt | textPrimary | textMuted | border | accent | accentText |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...tokenRows,
    '',
    `Active primary accent: \`${activePalette.accent}\` with foreground \`${activePalette.accentText}\`.`,
    '',
    '## Layout & Spacing Scale',
    `- Base spacing unit: \`${state.tokens.spacingUnit}px\` (tight: \`${Math.max(4, Math.round(state.tokens.spacingUnit / 2))}px\`, wide: \`${state.tokens.spacingUnit * 2}px\`)`,
    `- Corner radius scale: \`${state.tokens.radiusScale}px\` (compact: \`4px\`, soft: \`16px\`)`,
    `- Density preset: \`${state.tokens.density || 'cozy'}\``,
    '',
    '## Typography',
    `- Display / Headings: \`${fontDisplay}\``,
    `- Body / Controls: \`${fontBody}\``,
    `- Data / Code / Geometry: \`${fontMono}\` (\`tabular-nums\`)`,
    '',
    '## Registered Master Components',
    ...(masters.length > 0
      ? masters.map(
          (c) =>
            `- **${c.name}** (\`${c.type}\`, ${c.variant}/${c.stateVariant}/${c.sizeVariant})${
              c.codeConnect ? ` — \`${c.codeConnect}\`` : ''
            }`
        )
      : ['- No master components promoted yet.']),
    '',
    '## Guardrails (Do Not)',
    ...antiPatterns.map((a) => `- ${a}`),
    '',
    '## Artboards Summary',
    ...state.artboards.map(
      (ab) => `- **${ab.name}** (${ab.preset}, ${ab.width}×${ab.height}, ${ab.layoutMode}, ${ab.nodes.length} layers)`
    ),
  ];
  return lines.join('\n');
}

export function importDesignMdIntoTokens(
  markdown: string,
  currentTokens: FrameDesignTokens
): { ok: true; tokens: FrameDesignTokens; designMd: FrameDesignMdSpec } | { ok: false; error: string } {
  const clean = (markdown || '').trim();
  if (!clean) {
    return { ok: false, error: 'Paste DESIGN.md content before importing.' };
  }

  const nextModes: Record<FrameTokenModeId, FrameTokenPalette> = {
    light: { ...(currentTokens.modes?.light || DEFAULT_TOKEN_MODES.light) },
    dark: { ...(currentTokens.modes?.dark || DEFAULT_TOKEN_MODES.dark) },
    'high-contrast': { ...(currentTokens.modes?.['high-contrast'] || DEFAULT_TOKEN_MODES['high-contrast']) },
    'warm-editorial': { ...(currentTokens.modes?.['warm-editorial'] || DEFAULT_TOKEN_MODES['warm-editorial']) },
  };

  let matchedModeRows = 0;
  for (const line of clean.split(/\r?\n/)) {
    const m = line.match(
      /^\|\s*(light|dark|high-contrast|warm-editorial)\s*\|\s*`?(#[0-9a-fA-F]{3,8})`?\s*\|\s*`?(#[0-9a-fA-F]{3,8})`?\s*\|\s*`?(#[0-9a-fA-F]{3,8})`?\s*\|\s*`?(#[0-9a-fA-F]{3,8})`?\s*\|\s*`?(#[0-9a-fA-F]{3,8})`?\s*\|\s*`?(#[0-9a-fA-F]{3,8})`?\s*\|\s*`?(#[0-9a-fA-F]{3,8})`?\s*\|/i
    );
    if (m) {
      const modeKey = m[1].toLowerCase() as FrameTokenModeId;
      nextModes[modeKey] = {
        surface: m[2],
        surfaceAlt: m[3],
        textPrimary: m[4],
        textMuted: m[5],
        border: m[6],
        accent: m[7],
        accentText: m[8],
      };
      matchedModeRows += 1;
    }
  }

  const radiusMatch = clean.match(/radiusScale:\s*(4|10|16)/i);
  const spacingMatch = clean.match(/spacingUnit:\s*(8|16)/i);
  const densityMatch = clean.match(/density:\s*(compact|cozy)/i);
  const activeModeMatch = clean.match(/activeMode:\s*(light|dark|high-contrast|warm-editorial)/i);
  const fontDisplay = clean.match(/fontDisplay:\s*"?([^"\n]+)"?/i)?.[1]?.trim();
  const fontBody = clean.match(/fontBody:\s*"?([^"\n]+)"?/i)?.[1]?.trim();
  const fontMono = clean.match(/fontMono:\s*"?([^"\n]+)"?/i)?.[1]?.trim();

  // If no markdown table rows existed, look for standalone accent hex hint
  if (matchedModeRows === 0) {
    const firstHex = clean.match(/accent[^#\n]*(#[0-9a-fA-F]{6})/i)?.[1];
    if (firstHex) {
      nextModes.light.accent = firstHex;
      nextModes.dark.accent = firstHex;
    }
  }

  const nextActiveMode: FrameTokenModeId = activeModeMatch
    ? (activeModeMatch[1].toLowerCase() as FrameTokenModeId)
    : currentTokens.activeMode || currentTokens.previewMode || 'light';

  return {
    ok: true,
    tokens: {
      ...currentTokens,
      activeMode: nextActiveMode,
      previewMode: nextActiveMode === 'dark' ? 'dark' : 'light',
      density: densityMatch ? (densityMatch[1].toLowerCase() as 'compact' | 'cozy') : currentTokens.density,
      radiusScale: radiusMatch ? (Number(radiusMatch[1]) as 4 | 10 | 16) : currentTokens.radiusScale,
      spacingUnit: spacingMatch ? (Number(spacingMatch[1]) as 8 | 16) : currentTokens.spacingUnit,
      accentSwatch: nextModes[nextActiveMode].accent,
      modes: nextModes,
    },
    designMd: {
      markdown: clean,
      lastSyncedAt: new Date().toISOString(),
      autoSync: false,
      ...(fontDisplay ? { fontDisplay } : {}),
      ...(fontBody ? { fontBody } : {}),
      ...(fontMono ? { fontMono } : {}),
    },
  };
}

export function buildFrameAiContextPacket(title: string, state: FrameState): string {
  const palette = resolveActiveTokenPalette(state.tokens);
  const activeMode = state.tokens.activeMode || state.tokens.previewMode || 'light';
  const masters = (state.components || [])
    .slice(0, 8)
    .map((c) => `${c.name}(${c.type}/${c.variant}${c.codeConnect ? ` -> ${c.codeConnect}` : ''})`);
  const rules = (state.designMd?.principles || []).slice(0, 4).join('; ');
  return [
    `DESIGN SYSTEM (${title}):`,
    `Mode=${activeMode}, Density=${state.tokens.density || 'cozy'}, Radius=${state.tokens.radiusScale}px, Spacing=${state.tokens.spacingUnit}px.`,
    `Tokens: surface=${palette.surface}, surfaceAlt=${palette.surfaceAlt}, textPrimary=${palette.textPrimary}, textMuted=${palette.textMuted}, border=${palette.border}, accent=${palette.accent}, accentText=${palette.accentText}.`,
    state.designMd?.fontDisplay ? `Fonts: display=${state.designMd.fontDisplay}, body=${state.designMd.fontBody || 'DM Sans'}, mono=${state.designMd.fontMono || 'JetBrains Mono'}.` : '',
    rules ? `Principles: ${rules}` : '',
    masters.length > 0 ? `Master Components: ${masters.join(', ')}.` : '',
    `Use CSS variables var(--frame-surface), var(--frame-surface-alt), var(--frame-ink), var(--frame-muted), var(--frame-border), var(--frame-accent), var(--frame-accent-text) for custom_html.`,
  ]
    .filter(Boolean)
    .join('\n');
}

// ---------------------------------------------------------------------------
// 4. FIGMA-COMPATIBLE HTML/SVG BUNDLE (READY FOR html.to.design)
// ---------------------------------------------------------------------------

function escHtml(s: string): string {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function emitFigmaReadyHtmlBundle(title: string, state: FrameState): string {
  const palette = resolveActiveTokenPalette(state.tokens);
  const renderNode = (ab: FrameArtboard, node: FrameNode): string => {
    const resolved = resolveNodeWithTokenBindings(node, state.tokens);
    const radius = resolved.radius ?? state.tokens.radiusScale;
    const isPrimary = resolved.variant === 'primary';
    const bg = isPrimary ? palette.accent : resolved.fill || palette.surface;
    const fg = isPrimary ? palette.accentText : resolved.textColor || palette.textPrimary;
    const border = resolved.strokeColor || palette.border;
    const sw = resolved.strokeWidth ?? 1;
    const children = getChildNodes(ab, resolved.id);
    const isContainer = (resolved.isContainer || resolved.type === 'container') && children.length > 0;
    const flexDir = resolved.layoutMode === 'auto-horizontal' ? 'row' : 'column';
    const displayRule = isContainer
      ? `display:flex;flex-direction:${flexDir};flex-wrap:${resolved.layoutWrap ? 'wrap' : 'nowrap'};gap:${resolved.gap ?? 10}px;padding:${resolved.padding ?? 12}px;`
      : `padding:${resolved.padding ?? 12}px;`;

    if (isContainer) {
      return `<div data-layer="${escHtml(resolved.label)}" data-type="container" style="box-sizing:border-box;width:${resolved.width}px;min-height:${resolved.height}px;background:${bg};color:${fg};border:${sw}px solid ${border};border-radius:${radius}px;${displayRule}">
        ${children.map((c) => renderNode(ab, c)).join('\n        ')}
      </div>`;
    }

    const itemsHtml = resolved.items?.length
      ? `<ul style="margin:6px 0 0;padding-left:16px;font-size:12px;color:${fg};opacity:0.85;">${resolved.items.map((it) => `<li>${escHtml(it)}</li>`).join('')}</ul>`
      : '';

    return `<div data-layer="${escHtml(resolved.label)}" data-type="${resolved.type}" style="box-sizing:border-box;width:${resolved.width}px;min-height:${resolved.height}px;background:${bg};color:${fg};border:${sw}px solid ${border};border-radius:${radius}px;${displayRule}font-size:${resolved.fontSize ?? 13}px;font-weight:${resolved.fontWeight === 'bold' ? 700 : resolved.fontWeight === 'semibold' ? 600 : 500};">
      <div style="line-height:1.35;">${escHtml(resolved.label)}</div>
      ${resolved.sublabel ? `<div style="font-size:11.5px;opacity:0.72;margin-top:4px;line-height:1.4;">${escHtml(resolved.sublabel)}</div>` : ''}
      ${itemsHtml}
    </div>`;
  };

  const screens = state.artboards
    .map((ab) => {
      const roots = getRootNodes(ab).filter((n) => !n.hidden);
      const isHoriz = ab.layoutMode === 'auto-horizontal';
      const isGrid = ab.layoutMode === 'css-grid';
      const layoutCss = isGrid
        ? `display:grid;grid-template-columns:repeat(${ab.gridColumns || 2},minmax(0,1fr));gap:${ab.gap}px;padding:${ab.padding}px;`
        : `display:flex;flex-direction:${isHoriz ? 'row' : 'column'};gap:${ab.gap}px;padding:${ab.padding}px;`;
      return `<section data-layer="${escHtml(ab.name)}" data-preset="${ab.preset}" style="box-sizing:border-box;width:${ab.width}px;min-height:${ab.height}px;background:${palette.surface};border:1px solid ${palette.border};border-radius:12px;${layoutCss}flex-shrink:0;">
        ${roots.map((n) => renderNode(ab, n)).join('\n        ')}
      </section>`;
    })
    .join('\n\n    ');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escHtml(title)} — Figma Auto-Layout Export</title>
  <style>
    :root {
      --frame-surface: ${palette.surface};
      --frame-surface-alt: ${palette.surfaceAlt};
      --frame-ink: ${palette.textPrimary};
      --frame-muted: ${palette.textMuted};
      --frame-border: ${palette.border};
      --frame-accent: ${palette.accent};
      --frame-accent-text: ${palette.accentText};
      --frame-radius: ${state.tokens.radiusScale}px;
    }
    body {
      margin: 0;
      padding: 40px;
      background: ${palette.surfaceAlt};
      color: ${palette.textPrimary};
      font-family: ${state.designMd?.fontBody || 'DM Sans'}, system-ui, -apple-system, sans-serif;
    }
    .calque-figma-board {
      display: flex;
      flex-direction: row;
      align-items: flex-start;
      gap: 48px;
      width: max-content;
    }
  </style>
</head>
<body>
  <!-- Import into Figma using html.to.design or inspect Auto-Layout flex/grid structure -->
  <main class="calque-figma-board" data-layer="${escHtml(title)}">
    ${screens}
  </main>
</body>
</html>`;
}

// ---------------------------------------------------------------------------
// 5. SAFE DETERMINISTIC HTML / TAILWIND -> EDITABLE FRAME LAYERS PARSER
// ---------------------------------------------------------------------------

function stripScriptsAndUnsafeTags(raw: string): string {
  return raw
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '');
}

function stripTags(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface ParsedHtmlImportResult {
  nodes: FrameNode[];
  detectedSummary: string;
  layoutHint: FrameLayoutMode;
}

export function parseHtmlTailwindToNodes(
  rawHtml: string,
  options: {
    tokens: FrameDesignTokens;
    width?: number;
    snapToTokens?: boolean;
  }
): ParsedHtmlImportResult {
  const safe = stripScriptsAndUnsafeTags(rawHtml || '').trim();
  const maxW = Math.max(240, options.width ?? 342);
  const snap = options.snapToTokens ?? true;
  const palette = resolveActiveTokenPalette(options.tokens);

  if (!safe) {
    return { nodes: [], detectedSummary: 'Paste HTML or Tailwind markup to preview layers.', layoutHint: 'auto-vertical' };
  }

  const nodes: FrameNode[] = [];
  let cursorY = 20;
  let seq = 0;
  const nextId = (prefix: string) => `${prefix}_${Date.now().toString(36)}_${seq++}`;

  const isHorizontalHint = /\bflex-row\b|\bgrid-cols-[2-4]\b/i.test(safe);
  const layoutHint: FrameLayoutMode = /\bgrid-cols-[2-4]\b/i.test(safe)
    ? 'css-grid'
    : /\bflex-row\b/i.test(safe)
    ? 'auto-horizontal'
    : 'auto-vertical';

  const makeBindings = (variant: FrameNode['variant']): FrameNode['tokenBindings'] | undefined => {
    if (!snap) return undefined;
    return variant === 'primary'
      ? { fill: 'accent', textColor: 'accentText', radius: 'radius' }
      : { fill: 'surface', strokeColor: 'border', textColor: 'textPrimary', radius: 'radius' };
  };

  const pushNode = (
    type: FrameNodeType,
    label: string,
    sublabel: string | undefined,
    height: number,
    variant: FrameNode['variant'],
    items?: string[],
    rawBlock?: string
  ) => {
    const cleanLabel = label.slice(0, 80) || type;
    const node: FrameNode = {
      id: nextId('imp'),
      type,
      label: cleanLabel,
      ...(sublabel ? { sublabel: sublabel.slice(0, 140) } : {}),
      x: 20,
      y: cursorY,
      width: maxW,
      height,
      variant,
      radius: options.tokens.radiusScale,
      ...(items && items.length > 0 ? { items: items.slice(0, 8) } : {}),
      ...(snap ? { fill: variant === 'primary' ? palette.accent : palette.surface } : {}),
      tokenBindings: makeBindings(variant),
      ...(type === 'custom_html' && rawBlock ? { customHtml: rawBlock.slice(0, 1800) } : {}),
    };
    nodes.push(node);
    cursorY += height + 12;
  };

  // Match semantic top-level regions in source order
  const tokenRegex =
    /<(nav|header|h1|h2|h3|button|input|textarea|table|ul|ol|section|article|aside|p|a|div)(\b[^>]*)>([\s\S]*?)<\/\1>|<(input)(\b[^>]*)\/?>/gi;
  let match: RegExpExecArray | null;
  const seenText = new Set<string>();

  while ((match = tokenRegex.exec(safe)) !== null && nodes.length < 18) {
    const tag = (match[1] || match[4] || '').toLowerCase();
    const attrs = match[2] || match[5] || '';
    const inner = match[3] || '';
    const text = stripTags(inner);
    const cls = attrs.match(/(?:class|className)\s*=\s*["']([^"']*)["']/i)?.[1] || '';

    if (tag === 'input' || tag === 'textarea') {
      const placeholder = attrs.match(/placeholder\s*=\s*["']([^"']*)["']/i)?.[1] || 'Enter value';
      const label = attrs.match(/aria-label|name\s*=\s*["']([^"']*)["']/i)?.[1] || 'Input field';
      pushNode('input', label, placeholder, 56, 'surface');
      continue;
    }

    if (tag === 'nav' || tag === 'header') {
      if (text && !seenText.has(text)) {
        seenText.add(text);
        const parts = text.split(/\s{2,}|\||·/).map((s) => s.trim()).filter(Boolean);
        pushNode('navbar', parts[0] || 'Navigation', parts.slice(1, 3).join(' · ') || undefined, 50, 'surface');
      }
      continue;
    }

    if (tag === 'button' || (tag === 'a' && /\b(bg-|btn|rounded)/i.test(cls))) {
      if (text && !seenText.has(text)) {
        seenText.add(text);
        const isPrimary = /\b(bg-black|bg-slate-900|bg-blue-|bg-indigo-|bg-\[#|primary)/i.test(cls);
        pushNode('button', text, undefined, 42, isPrimary ? 'primary' : 'secondary');
      }
      continue;
    }

    if (tag === 'h1' || tag === 'h2') {
      if (text && !seenText.has(text)) {
        seenText.add(text);
        pushNode('hero', text, undefined, tag === 'h1' ? 88 : 68, 'surface');
      }
      continue;
    }

    if (tag === 'table') {
      const rowMatches = [...inner.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)]
        .map((rm) => stripTags(rm[1]))
        .filter(Boolean);
      if (rowMatches.length > 0) {
        pushNode('table', rowMatches[0].slice(0, 48), `${Math.max(1, rowMatches.length - 1)} rows`, 128, 'surface', rowMatches.slice(1));
      }
      continue;
    }

    if (tag === 'ul' || tag === 'ol') {
      const items = [...inner.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)]
        .map((lm) => stripTags(lm[1]))
        .filter(Boolean);
      if (items.length > 0) {
        pushNode('list', 'List items', undefined, Math.max(76, Math.min(180, 36 + items.length * 24)), 'surface', items);
      }
      continue;
    }

    if (tag === 'aside') {
      const items = [...inner.matchAll(/<(?:a|li|button)[^>]*>([\s\S]*?)<\/(?:a|li|button)>/gi)]
        .map((lm) => stripTags(lm[1]))
        .filter(Boolean);
      pushNode('sidebar', text.slice(0, 32) || 'Sidebar', undefined, 168, 'surface', items.slice(0, 6));
      continue;
    }

    if ((tag === 'div' || tag === 'section' || tag === 'article') && text && !seenText.has(text)) {
      // Skip wrapper divs that just contain multiple already-matched semantic blocks
      if (/<(nav|header|section|article|table|ul|ol|button|h1|h2)\b/i.test(inner)) {
        continue;
      }
      seenText.add(text);
      const looksMetric = /[\$€£%]|\b\d{1,3}(?:,\d{3})+\b|\+\d+%/i.test(text) && text.length < 48;
      if (looksMetric) {
        const parts = text.split(/\s+/);
        pushNode('metric', parts[0] || text, parts.slice(1).join(' ') || 'KPI metric', 84, 'surface');
      } else {
        pushNode('card', text.slice(0, 42), text.length > 42 ? text.slice(42, 120) : undefined, 88, 'surface');
      }
      continue;
    }

    if (tag === 'p' && text && !seenText.has(text)) {
      seenText.add(text);
      pushNode('card', text.slice(0, 36), text.slice(36, 130) || undefined, 68, 'surface');
    }
  }

  // Fallback: preserve sanitized custom markup if nothing semantic matched
  if (nodes.length === 0) {
    const plain = stripTags(safe);
    pushNode('custom_html', plain.slice(0, 42) || 'Imported HTML Widget', 'Sanitized snippet', 148, 'surface', undefined, safe);
  }

  return {
    nodes,
    detectedSummary: `${nodes.length} editable layer${nodes.length === 1 ? '' : 's'} · ${isHorizontalHint ? 'row/grid' : 'vertical stack'}${snap ? ' · token-bound' : ''}`,
    layoutHint,
  };
}

// ---------------------------------------------------------------------------
// 6. CURATED SAAS UI TEMPLATE LIBRARY (TOKEN-BOUND)
// ---------------------------------------------------------------------------

export interface FrameUiTemplate {
  id: string;
  name: string;
  category: 'SaaS' | 'Commerce' | 'Mobile' | 'AI';
  preset: DevicePresetId;
  summary: string;
  layoutMode: FrameLayoutMode;
  gridColumns?: 1 | 2 | 3 | 4;
  buildNodes: (tokens: FrameDesignTokens) => Omit<FrameNode, 'id' | 'x' | 'y'>[];
}

export const FRAME_UI_TEMPLATES: FrameUiTemplate[] = [
  {
    id: 'saas-dashboard',
    name: 'Analytics Dashboard',
    category: 'SaaS',
    preset: 'desktop',
    summary: 'Sidebar nav, KPI strip, trend card, and regional latency table.',
    layoutMode: 'css-grid',
    gridColumns: 3,
    buildNodes: (t) => [
      { type: 'navbar', label: 'Acme Analytics', sublabel: 'Overview · Alerts · Export', width: 1392, height: 52, variant: 'surface', radius: t.radiusScale, tokenBindings: { fill: 'surface', strokeColor: 'border' } },
      { type: 'metric', label: '$142,840', sublabel: 'MRR · +18.4% MoM', width: 440, height: 96, variant: 'surface', radius: t.radiusScale, tokenBindings: { fill: 'surface', strokeColor: 'border' } },
      { type: 'metric', label: '24,910', sublabel: 'Active teams · +9.1%', width: 440, height: 96, variant: 'surface', radius: t.radiusScale, tokenBindings: { fill: 'surface', strokeColor: 'border' } },
      { type: 'metric', label: '99.98%', sublabel: 'API uptime · 30d', width: 440, height: 96, variant: 'surface', radius: t.radiusScale, tokenBindings: { fill: 'surface', strokeColor: 'border' } },
      { type: 'table', label: 'Top Workspaces', sublabel: 'ARR · Health · Seats', width: 680, height: 184, variant: 'surface', radius: t.radiusScale, items: ['Northstar Labs · $24k · Healthy', 'Helios Health · $18k · Healthy', 'Kestrel Cloud · $14k · Review'], tokenBindings: { fill: 'surface', strokeColor: 'border' } },
      { type: 'list', label: 'Recent Activity', width: 440, height: 184, variant: 'surface', radius: t.radiusScale, items: ['SSO enforced for Northstar', 'Webhook retry rate dropped', 'Q3 billing export completed'], tokenBindings: { fill: 'surface', strokeColor: 'border' } },
      { type: 'button', label: 'Download Executive Report', width: 280, height: 44, variant: 'primary', radius: t.radiusScale, tokenBindings: { fill: 'accent', textColor: 'accentText' } },
    ],
  },
  {
    id: 'auth-onboarding',
    name: 'Auth & Onboarding',
    category: 'SaaS',
    preset: 'mobile',
    summary: 'Clean sign-in header, email/password inputs, SSO, and primary CTA.',
    layoutMode: 'auto-vertical',
    buildNodes: (t) => [
      { type: 'navbar', label: 'Calque Account', sublabel: 'Step 1 of 2', width: 345, height: 48, variant: 'surface', radius: t.radiusScale },
      { type: 'hero', label: 'Welcome back', sublabel: 'Sign in with your work email or enterprise SSO to continue.', width: 345, height: 96, variant: 'surface', radius: t.radiusScale },
      { type: 'input', label: 'Work email', sublabel: 'name@company.com', width: 345, height: 58, variant: 'surface', radius: t.radiusScale, tokenBindings: { fill: 'surfaceAlt', strokeColor: 'border' } },
      { type: 'input', label: 'Password', sublabel: 'Enter password', width: 345, height: 58, variant: 'surface', radius: t.radiusScale, tokenBindings: { fill: 'surfaceAlt', strokeColor: 'border' } },
      { type: 'button', label: 'Sign in', width: 345, height: 46, variant: 'primary', radius: t.radiusScale, tokenBindings: { fill: 'accent', textColor: 'accentText' } },
      { type: 'button', label: 'Continue with Google SSO', width: 345, height: 44, variant: 'secondary', radius: t.radiusScale },
      { type: 'toast', label: 'SOC 2 Type II protected', sublabel: 'Zero-trust session cookies', width: 345, height: 52, variant: 'surface', radius: t.radiusScale },
    ],
  },
  {
    id: 'billing-pricing',
    name: 'Billing & Pricing Tiers',
    category: 'SaaS',
    preset: 'desktop',
    summary: 'Billing cadence toggle, Starter / Team / Enterprise tiers, and FAQ.',
    layoutMode: 'css-grid',
    gridColumns: 3,
    buildNodes: (t) => [
      { type: 'hero', label: 'Simple, predictable team pricing', sublabel: 'Start free, scale seats and governance as your product team grows.', width: 1392, height: 96, variant: 'surface', radius: t.radiusScale },
      { type: 'tabs', label: 'Cadence', width: 320, height: 44, variant: 'surface', items: ['Monthly', 'Annual (-20%)'], radius: t.radiusScale },
      { type: 'card', label: 'Starter · Free', sublabel: 'Up to 3 editors, unlimited local boards, CSS & W3C token export.', width: 440, height: 184, variant: 'surface', radius: t.radiusScale },
      { type: 'card', label: 'Team · $19 / seat', sublabel: 'Shared component library, DESIGN.md sync, and MCP handoff.', width: 440, height: 184, variant: 'primary', radius: t.radiusScale, tokenBindings: { fill: 'accent', textColor: 'accentText' } },
      { type: 'card', label: 'Enterprise · Custom', sublabel: 'SAML SSO, SCIM provisioning, audit log, and dedicated SLA.', width: 440, height: 184, variant: 'surface', radius: t.radiusScale },
      { type: 'button', label: 'Start 14-day Team Trial', width: 320, height: 46, variant: 'primary', radius: t.radiusScale, tokenBindings: { fill: 'accent', textColor: 'accentText' } },
    ],
  },
  {
    id: 'mobile-fintech',
    name: 'Mobile Fintech Wallet',
    category: 'Mobile',
    preset: 'mobile',
    summary: 'Balance hero, quick transfer actions, transaction list, and bottom nav.',
    layoutMode: 'auto-vertical',
    buildNodes: (t) => [
      { type: 'navbar', label: 'Treasury Wallet', sublabel: 'USD · Live', width: 345, height: 48, variant: 'surface', radius: t.radiusScale },
      { type: 'metric', label: '$28,450.00', sublabel: 'Available balance · +$1,240 this week', width: 345, height: 108, variant: 'primary', radius: t.radiusScale, tokenBindings: { fill: 'accent', textColor: 'accentText' } },
      { type: 'tabs', label: 'Quick Actions', width: 345, height: 42, variant: 'surface', items: ['Send', 'Request', 'Swap'], radius: t.radiusScale },
      { type: 'list', label: 'Recent Transactions', width: 345, height: 184, variant: 'surface', radius: t.radiusScale, items: ['Figma Inc. · -$45.00', 'Stripe Payout · +$4,820.00', 'AWS Cloud · -$312.40', 'Linear App · -$16.00'] },
      { type: 'tabbar', label: 'Main Tabs', width: 345, height: 56, variant: 'surface', radius: t.radiusScale, items: ['Home', 'Cards', 'Activity', 'Account'] },
    ],
  },
  {
    id: 'settings-rbac',
    name: 'Settings & RBAC',
    category: 'SaaS',
    preset: 'tablet',
    summary: 'Workspace profile, role matrix table, API token policy, and save bar.',
    layoutMode: 'auto-vertical',
    buildNodes: (t) => [
      { type: 'navbar', label: 'Workspace Settings', sublabel: 'Roles & Security', width: 772, height: 52, variant: 'surface', radius: t.radiusScale },
      { type: 'tabs', label: 'Section', width: 772, height: 42, variant: 'surface', items: ['General', 'Members', 'Roles', 'SSO'], radius: t.radiusScale },
      { type: 'input', label: 'Workspace domain', sublabel: 'acme.calque.app', width: 772, height: 58, variant: 'surface', radius: t.radiusScale },
      { type: 'table', label: 'Role Permissions', sublabel: 'Admin · Editor · Viewer', width: 772, height: 176, variant: 'surface', radius: t.radiusScale, items: ['Maya Patel · Admin · SSO', 'Jordan Lee · Editor · Active', 'Chris Ortiz · Viewer · Invited'] },
      { type: 'button', label: 'Save security policy', width: 220, height: 44, variant: 'primary', radius: t.radiusScale, tokenBindings: { fill: 'accent', textColor: 'accentText' } },
    ],
  },
  {
    id: 'ecommerce-checkout',
    name: 'Checkout & Receipt',
    category: 'Commerce',
    preset: 'mobile',
    summary: 'Cart summary, shipping address, payment card input, and confirm button.',
    layoutMode: 'auto-vertical',
    buildNodes: (t) => [
      { type: 'navbar', label: 'Checkout', sublabel: '2 items', width: 345, height: 48, variant: 'surface', radius: t.radiusScale },
      { type: 'list', label: 'Order Summary', width: 345, height: 120, variant: 'surface', radius: t.radiusScale, items: ['Studio Monitor Stand · $149', 'Braided USB-C Cable · $29'] },
      { type: 'input', label: 'Shipping address', sublabel: '742 Market St, San Francisco', width: 345, height: 56, variant: 'surface', radius: t.radiusScale },
      { type: 'input', label: 'Payment method', sublabel: 'Visa ending in 4242', width: 345, height: 56, variant: 'surface', radius: t.radiusScale },
      { type: 'metric', label: '$194.02', sublabel: 'Total incl. tax & express shipping', width: 345, height: 84, variant: 'surface', radius: t.radiusScale },
      { type: 'button', label: 'Pay $194.02', width: 345, height: 48, variant: 'primary', radius: t.radiusScale, tokenBindings: { fill: 'accent', textColor: 'accentText' } },
    ],
  },
  {
    id: 'crm-kanban',
    name: 'Pipeline Kanban Board',
    category: 'SaaS',
    preset: 'desktop',
    summary: 'Filterable deal stages with qualified, proposal, and closed-won columns.',
    layoutMode: 'css-grid',
    gridColumns: 3,
    buildNodes: (t) => [
      { type: 'navbar', label: 'Sales Pipeline', sublabel: 'Q4 Forecast · $684k', width: 1392, height: 52, variant: 'surface', radius: t.radiusScale },
      { type: 'list', label: 'Qualified (4)', width: 440, height: 220, variant: 'surface', radius: t.radiusScale, items: ['Apex Robotics · $48k', 'Meridian Bio · $32k', 'Velo Logistics · $28k'] },
      { type: 'list', label: 'Proposal Sent (3)', width: 440, height: 220, variant: 'surface', radius: t.radiusScale, items: ['Solstice Energy · $94k', 'Harbor Health · $62k'] },
      { type: 'list', label: 'Closed Won (2)', width: 440, height: 220, variant: 'surface', radius: t.radiusScale, items: ['Northstar Labs · $120k', 'Cobalt Systems · $88k'] },
      { type: 'button', label: '+ New Opportunity', width: 220, height: 42, variant: 'primary', radius: t.radiusScale, tokenBindings: { fill: 'accent', textColor: 'accentText' } },
    ],
  },
  {
    id: 'ai-chat-workspace',
    name: 'AI Workspace Console',
    category: 'AI',
    preset: 'desktop',
    summary: 'Prompt composer, context sources sidebar, structured output card, and actions.',
    layoutMode: 'css-grid',
    gridColumns: 2,
    buildNodes: (t) => [
      { type: 'navbar', label: 'AI Research Console', sublabel: 'DESIGN.md · 3 sources', width: 1392, height: 52, variant: 'surface', radius: t.radiusScale },
      { type: 'sidebar', label: 'Attached Context', width: 320, height: 240, variant: 'surface', radius: t.radiusScale, items: ['Product Brief.md', 'DESIGN.md Tokens', 'User Interviews.csv'] },
      { type: 'card', label: 'Generated Synthesis', sublabel: 'Three high-impact onboarding friction points identified across 18 customer sessions.', width: 640, height: 240, variant: 'surface', radius: t.radiusScale },
      { type: 'input', label: 'Follow-up instruction', sublabel: 'Ask for edge-case states or concise copy…', width: 1000, height: 56, variant: 'surface', radius: t.radiusScale, tokenBindings: { fill: 'surfaceAlt', strokeColor: 'border' } },
      { type: 'button', label: 'Run Prompt', width: 180, height: 44, variant: 'primary', radius: t.radiusScale, tokenBindings: { fill: 'accent', textColor: 'accentText' } },
    ],
  },
];

export function instantiateFrameTemplate(
  templateId: string,
  state: FrameState,
  presetOverride?: DevicePresetId
): FrameArtboard | null {
  const tpl = FRAME_UI_TEMPLATES.find((t) => t.id === templateId);
  if (!tpl) return null;
  const preset = presetOverride || tpl.preset;
  const spec = DEVICE_PRESETS[preset];
  const maxRight = state.artboards.reduce((m, a) => Math.max(m, a.x + a.width), 0);
  const pad = preset === 'mobile' ? 24 : 24;
  const gap = preset === 'mobile' ? 12 : 16;
  const abId = `ab_tpl_${tpl.id}_${Date.now().toString(36)}`;

  const nodes: FrameNode[] = tpl.buildNodes(state.tokens).map((def, idx) => ({
    ...def,
    id: `${abId}_n${idx}`,
    x: pad,
    y: pad + idx * 72,
  }));

  const raw: FrameArtboard = {
    id: abId,
    name: tpl.name,
    preset,
    x: state.artboards.length > 0 ? maxRight + 88 : 64,
    y: 48,
    width: spec.width,
    height: spec.height,
    minHeight: spec.height,
    layoutMode: tpl.layoutMode,
    gridColumns: tpl.gridColumns,
    alignItems: 'stretch',
    gap,
    padding: pad,
    devStatus: 'draft',
    nodes,
  };

  return applyNestedLayoutToArtboard(raw);
}

// ---------------------------------------------------------------------------
// 7. MULTI-PAGE ORGANIZATION HELPERS
// ---------------------------------------------------------------------------

export function ensureFramePages(state: FrameState): { pages: FramePage[]; activePageId: string } {
  const existing = state.pages && state.pages.length > 0 ? state.pages : null;
  if (!existing) {
    const defaultPage: FramePage = {
      id: 'page_main',
      name: 'Main Flows',
      artboardIds: state.artboards.map((a) => a.id),
    };
    return { pages: [defaultPage], activePageId: defaultPage.id };
  }
  const assigned = new Set(existing.flatMap((p) => p.artboardIds));
  const orphaned = state.artboards.filter((a) => !assigned.has(a.id)).map((a) => a.id);
  const pages = existing.map((p, idx) =>
    idx === 0 && orphaned.length > 0
      ? { ...p, artboardIds: [...p.artboardIds, ...orphaned] }
      : { ...p, artboardIds: p.artboardIds.filter((id) => state.artboards.some((a) => a.id === id)) }
  );
  const activePageId =
    state.activePageId && pages.some((p) => p.id === state.activePageId)
      ? state.activePageId
      : pages[0].id;
  return { pages, activePageId };
}

export function addFramePage(state: FrameState, name: string): FrameState {
  const { pages } = ensureFramePages(state);
  const newPage: FramePage = {
    id: `page_${Date.now().toString(36)}`,
    name: name.trim() || `Page ${pages.length + 1}`,
    artboardIds: [],
  };
  return {
    ...state,
    pages: [...pages, newPage],
    activePageId: newPage.id,
  };
}

export function assignArtboardToPage(
  state: FrameState,
  artboardId: string,
  targetPageId: string
): FrameState {
  const { pages } = ensureFramePages(state);
  return {
    ...state,
    pages: pages.map((p) => ({
      ...p,
      artboardIds:
        p.id === targetPageId
          ? p.artboardIds.includes(artboardId)
            ? p.artboardIds
            : [...p.artboardIds, artboardId]
          : p.artboardIds.filter((id) => id !== artboardId),
    })),
  };
}

export function getVisibleArtboardsForPage(state: FrameState): FrameArtboard[] {
  if (!state.pages || state.pages.length <= 1) return state.artboards;
  const { pages, activePageId } = ensureFramePages(state);
  const page = pages.find((p) => p.id === activePageId) || pages[0];
  if (!page) return state.artboards;
  const allowed = new Set(page.artboardIds);
  return state.artboards.filter((a) => allowed.has(a.id));
}
