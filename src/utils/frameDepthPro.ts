import {
  FrameArtboard,
  FrameDesignTokens,
  FrameNode,
  emitNodeReactTailwind,
  getNodeTailwindClasses,
} from './frameEngine';
import { getChildNodes, getRootNodes } from './frameStudioPro';

export interface VectorBooleanPreset {
  id: NonNullable<FrameNode['vectorPreset']>;
  label: string;
  path: string;
  defaultBooleanOp: NonNullable<FrameNode['booleanOp']>;
  secondaryPath?: string;
}

export const VECTOR_BOOLEAN_PRESETS: VectorBooleanPreset[] = [
  {
    id: 'badge',
    label: 'Shield Badge',
    path: 'M50 8 L86 22 V48 C86 70 70 86 50 93 C30 86 14 70 14 48 V22 Z',
    defaultBooleanOp: 'none',
  },
  {
    id: 'starburst',
    label: '8-Point Starburst',
    path: 'M50 6 L60 28 L84 18 L72 40 L94 50 L72 60 L84 82 L60 72 L50 94 L40 72 L16 82 L28 60 L6 50 L28 40 L16 18 L40 28 Z',
    defaultBooleanOp: 'union',
  },
  {
    id: 'bubble',
    label: 'Chat Bubble',
    path: 'M14 20 H86 A8 8 0 0 1 94 28 V64 A8 8 0 0 1 86 72 H42 L22 88 V72 H14 A8 8 0 0 1 6 64 V28 A8 8 0 0 1 14 20 Z',
    defaultBooleanOp: 'union',
  },
  {
    id: 'crescent',
    label: 'Crescent (Subtract)',
    path: 'M55 12 A38 38 0 1 0 88 68 A28 28 0 1 1 55 12 Z',
    defaultBooleanOp: 'subtract',
  },
  {
    id: 'ring',
    label: 'Cutout Ring (Subtract)',
    path: 'M50 10 A40 40 0 1 0 50 90 A40 40 0 1 0 50 10 Z M50 28 A22 22 0 1 1 50 72 A22 22 0 1 1 50 28 Z',
    defaultBooleanOp: 'subtract',
  },
];

export interface VectorSvgSpec {
  d: string;
  fillRule: 'evenodd' | 'nonzero';
  clipPathD?: string;
  filled: boolean;
}

export function buildVectorNodeSvgSpec(node: Pick<FrameNode, 'vectorPreset' | 'vectorPath' | 'booleanOp' | 'sublabel'>): VectorSvgSpec | null {
  const custom = node.vectorPath?.trim();
  const preset = VECTOR_BOOLEAN_PRESETS.find((p) => p.id === node.vectorPreset);
  const d = custom || preset?.path;
  if (!d) return null;

  const op = node.booleanOp && node.booleanOp !== 'none'
    ? node.booleanOp
    : preset?.defaultBooleanOp || 'none';

  return {
    d,
    fillRule: op === 'subtract' ? 'evenodd' : 'nonzero',
    clipPathD:
      op === 'intersect'
        ? 'M18 18 H82 V82 H18 Z'
        : undefined,
    filled: op !== 'none' || Boolean(custom),
  };
}

const TOKEN_VAR_CLASS_MAP: Record<string, string> = {
  fill: 'bg-[var(--calque-color-surface)]',
  surface: 'bg-[var(--calque-color-surface)]',
  surfaceAlt: 'bg-[var(--calque-color-surface-alt)]',
  accent: 'bg-[var(--calque-color-accent)] text-[var(--calque-color-accent-text)]',
  border: 'border-[var(--calque-color-border)]',
  textPrimary: 'text-[var(--calque-color-text-primary)]',
  textMuted: 'text-[var(--calque-color-text-muted)]',
};

function sanitizeComponentIdentifier(name: string): string {
  return (
    name
      .replace(/[^a-zA-Z0-9]+/g, ' ')
      .trim()
      .split(/\s+/)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join('')
      .replace(/^[0-9]+/, '') || 'FrameScreen'
  );
}

function buildEffectClasses(node: FrameNode, useCssTokens: boolean): string[] {
  const cls: string[] = [];
  if (node.sizingH === 'fill') cls.push('w-full flex-1');
  else if (node.sizingH === 'hug') cls.push('w-fit');

  if (node.scrollOverflow === 'vertical') cls.push('overflow-y-auto overflow-x-hidden');
  else if (node.scrollOverflow === 'horizontal') cls.push('overflow-x-auto overflow-y-hidden');

  if (node.maskClip === 'circle') cls.push('rounded-full overflow-hidden');
  else if (node.maskClip === 'pill') cls.push('rounded-[9999px] overflow-hidden');
  else if (node.maskClip === 'rounded') cls.push('rounded-[20px] overflow-hidden');

  if (node.layerBlur && node.layerBlur > 0) cls.push(`blur-[${Math.round(node.layerBlur)}px]`);
  if (node.backdropBlur && node.backdropBlur > 0) {
    cls.push(`backdrop-blur-[${Math.round(node.backdropBlur)}px]`);
  }

  if (useCssTokens && node.tokenBindings) {
    if (node.tokenBindings.fill && TOKEN_VAR_CLASS_MAP[node.tokenBindings.fill]) {
      cls.push(TOKEN_VAR_CLASS_MAP[node.tokenBindings.fill]);
    }
    if (node.tokenBindings.strokeColor) {
      cls.push('border-[var(--calque-color-border)]');
    }
    if (node.tokenBindings.textColor === 'textMuted') {
      cls.push('text-[var(--calque-color-text-muted)]');
    } else if (node.tokenBindings.textColor === 'textPrimary') {
      cls.push('text-[var(--calque-color-text-primary)]');
    }
  }
  return cls;
}

function renderNodeRecursiveJsx(
  artboard: FrameArtboard,
  node: FrameNode,
  tokens: FrameDesignTokens,
  useCssTokens: boolean,
  indent: string,
  visited: Set<string>
): string {
  if (visited.has(node.id) || node.hidden) return '';
  visited.add(node.id);

  const extraEffects = buildEffectClasses(node, useCssTokens);
  const vectorSpec = buildVectorNodeSvgSpec(node);

  if (vectorSpec) {
    const baseClasses = `${getNodeTailwindClasses(node, tokens)} ${extraEffects.join(' ')} inline-flex items-center justify-center`.trim();
    const clipId = `clip_${node.id.replace(/[^a-zA-Z0-9_]/g, '')}`;
    return [
      `${indent}<span className="${baseClasses}" aria-label="${node.label}">`,
      `${indent}  <svg width="${Math.min(node.width, 48)}" height="${Math.min(node.height, 48)}" viewBox="0 0 100 100">`,
      ...(vectorSpec.clipPathD
        ? [
            `${indent}    <defs><clipPath id="${clipId}"><path d="${vectorSpec.clipPathD}" /></clipPath></defs>`,
          ]
        : []),
      `${indent}    <path d="${vectorSpec.d}" fill="currentColor" fillRule="${vectorSpec.fillRule}"${vectorSpec.clipPathD ? ` clipPath="url(#${clipId})"` : ''} />`,
      `${indent}  </svg>`,
      `${indent}</span>`,
    ].join('\n');
  }

  const isContainer = Boolean(node.isContainer || node.type === 'container');
  if (isContainer) {
    const children = getChildNodes(artboard, node.id).filter((c) => !c.hidden);
    const dirClass =
      node.layoutMode === 'auto-horizontal'
        ? `flex flex-row ${node.layoutWrap ? 'flex-wrap ' : ''}gap-[${node.gap ?? 10}px]`
        : node.layoutMode === 'css-grid'
        ? `grid grid-cols-${node.gridColumns || 2} gap-[${node.gap ?? 10}px]`
        : `flex flex-col gap-[${node.gap ?? 10}px]`;
    const padPx = node.padding ?? 12;
    const alignClass =
      node.alignItems === 'center'
        ? 'items-center'
        : node.alignItems === 'end'
        ? 'items-end'
        : node.alignItems === 'start'
        ? 'items-start'
        : 'items-stretch';
    const tokenSurface = useCssTokens
      ? 'bg-[var(--calque-color-surface)] border-[var(--calque-color-border)] text-[var(--calque-color-text-primary)]'
      : '';
    const classes = [
      dirClass,
      alignClass,
      `p-[${padPx}px]`,
      `rounded-[${node.radius ?? tokens.radiusScale}px]`,
      node.strokeWidth === 0 ? '' : 'border',
      tokenSurface,
      ...extraEffects,
    ]
      .filter(Boolean)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (children.length === 0) {
      return `${indent}<div className="${classes}" aria-label="${node.label}" />`;
    }
    const inner = children
      .map((child) => renderNodeRecursiveJsx(artboard, child, tokens, useCssTokens, `${indent}  `, visited))
      .filter(Boolean)
      .join('\n');
    return `${indent}<div className="${classes}">\n${inner}\n${indent}</div>`;
  }

  let leafJsx = emitNodeReactTailwind(node, tokens);
  if (useCssTokens) {
    leafJsx = leafJsx
      .replace(/bg-\[#141416\]|bg-white/g, 'bg-[var(--calque-color-surface)]')
      .replace(/bg-\[#1b1b1f\]|bg-\[#f7f7f5\]/g, 'bg-[var(--calque-color-surface-alt)]')
      .replace(/border-\[#2a2a2e\]|border-\[#e6e6e6\]/g, 'border-[var(--calque-color-border)]')
      .replace(/text-black(?![\w-])|text-white(?![\w-])/g, (m) =>
        node.variant === 'primary'
          ? 'text-[var(--calque-color-accent-text)]'
          : m === 'text-white' || m === 'text-black'
          ? 'text-[var(--calque-color-text-primary)]'
          : m
      )
      .replace(/bg-black(?![\w-])/g, 'bg-[var(--calque-color-accent)]');
  }
  if (extraEffects.length > 0) {
    leafJsx = leafJsx.replace(/className="([^"]*)"/, (_m, existing) => {
      return `className="${existing} ${extraEffects.join(' ')}"`;
    });
  }
  return leafJsx
    .split('\n')
    .map((line) => `${indent}${line}`)
    .join('\n');
}

export function emitRecursiveArtboardReactTailwind(
  artboard: FrameArtboard,
  tokens: FrameDesignTokens,
  options: { useCssTokens?: boolean } = {}
): string {
  const useCssTokens = options.useCssTokens ?? true;
  const componentName = sanitizeComponentIdentifier(artboard.name);
  const roots = [...getRootNodes(artboard)]
    .filter((n) => !n.hidden)
    .sort((a, b) => a.y - b.y || a.x - b.x);
  const visited = new Set<string>();
  const body = roots
    .map((root) => renderNodeRecursiveJsx(artboard, root, tokens, useCssTokens, '      ', visited))
    .filter(Boolean)
    .join('\n\n');

  const layoutClass =
    artboard.layoutMode === 'auto-horizontal'
      ? `flex flex-wrap gap-[${artboard.gap}px]`
      : artboard.layoutMode === 'css-grid'
      ? `grid grid-cols-${artboard.gridColumns || 2} gap-[${artboard.gap}px]`
      : `flex flex-col gap-[${artboard.gap}px]`;

  const surfaceClass = useCssTokens
    ? 'bg-[var(--calque-color-surface)] text-[var(--calque-color-text-primary)]'
    : tokens.previewMode === 'dark'
    ? 'bg-[#0a0a0b] text-white'
    : 'bg-white text-black';

  return `import React from 'react';

export function ${componentName}() {
  return (
    <div className="mx-auto w-full max-w-[${artboard.width}px] min-h-[${artboard.height}px] p-[${artboard.padding}px] ${layoutClass} ${surfaceClass}">
${body}
    </div>
  );
}
`;
}
