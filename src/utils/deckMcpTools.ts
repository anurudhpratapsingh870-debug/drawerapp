import {
  getContrastRatio,
  getSlideBgColor,
  pickBestContrastInk,
} from './deckCanvas';
import {
  type DeckCommand,
  type DeckCommandContext,
  type DeckCommandResult,
  executeDeckCommand,
} from './deckCommandBus';
import { getReadableElementName, getVisibleElementBounds } from './deckFormat';
import type { DeckCanvasElement, DeckSlide, DeckState } from './deckEngine';

export interface DeckMcpToolSchema {
  name: string;
  domain: 'deck' | 'slide' | 'element' | 'layout' | 'text' | 'theme' | 'data' | 'motion' | 'collab' | 'critic';
  description: string;
  inputSchema: {
    type: 'object';
    properties: Record<string, unknown>;
    required?: string[];
    additionalProperties?: boolean;
  };
}

/**
 * Typed JSON Schema 2020-12 catalog for Calque Deck's MCP Server.
 * Every mutation executes strictly via `executeDeckCommand` so AI agents and
 * human UI interactions share 100% identical validation, brand locks, and undo.
 */
export const DECK_MCP_TOOLS: DeckMcpToolSchema[] = [
  {
    name: 'deck_get_outline',
    domain: 'deck',
    description: 'List all slides, dimensions, backgrounds, and layer counts without dumping raw image blobs.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'deck_set_aspect',
    domain: 'deck',
    description: 'Resize deck canvas dimensions (e.g. 1280x720, 1080x1080, 1080x1920).',
    inputSchema: {
      type: 'object',
      properties: {
        width: { type: 'number', minimum: 320, maximum: 4096 },
        height: { type: 'number', minimum: 240, maximum: 4096 },
        formatId: { type: 'string' },
      },
      required: ['width', 'height'],
      additionalProperties: false,
    },
  },
  {
    name: 'deck_find_replace',
    domain: 'deck',
    description: 'Find and replace text across every slide in the presentation.',
    inputSchema: {
      type: 'object',
      properties: {
        find: { type: 'string', minLength: 1 },
        replace: { type: 'string' },
        matchCase: { type: 'boolean' },
      },
      required: ['find', 'replace'],
      additionalProperties: false,
    },
  },
  {
    name: 'deck_shuffle_palette',
    domain: 'theme',
    description: 'Cycle to the next balanced light/dark editorial color & typography theme across all slides.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'deck_apply_theme',
    domain: 'theme',
    description: 'Apply a curated Deck theme preset to one slide or the entire deck.',
    inputSchema: {
      type: 'object',
      properties: {
        presetId: { type: 'string' },
        applyAll: { type: 'boolean' },
        slideId: { type: 'string' },
      },
      required: ['presetId'],
      additionalProperties: false,
    },
  },
  {
    name: 'slide_add',
    domain: 'slide',
    description: 'Insert a new slide (blank matching deck theme, or a named layout).',
    inputSchema: {
      type: 'object',
      properties: {
        layout: { type: 'string' },
        afterSlideId: { type: 'string' },
        blank: { type: 'boolean' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'slide_duplicate',
    domain: 'slide',
    description: 'Duplicate an existing slide including elements, transitions, and notes.',
    inputSchema: {
      type: 'object',
      properties: { slideId: { type: 'string' } },
      required: ['slideId'],
      additionalProperties: false,
    },
  },
  {
    name: 'slide_delete',
    domain: 'slide',
    description: 'Remove a slide from the deck (blocks deleting the last remaining slide).',
    inputSchema: {
      type: 'object',
      properties: { slideId: { type: 'string' } },
      required: ['slideId'],
      additionalProperties: false,
    },
  },
  {
    name: 'slide_reorder',
    domain: 'slide',
    description: 'Move a slide to a target 0-indexed position.',
    inputSchema: {
      type: 'object',
      properties: {
        slideId: { type: 'string' },
        targetIndex: { type: 'number', minimum: 0 },
      },
      required: ['slideId', 'targetIndex'],
      additionalProperties: false,
    },
  },
  {
    name: 'slide_set_background',
    domain: 'theme',
    description: 'Set slide background color and optionally auto-adapt text ink for WCAG contrast.',
    inputSchema: {
      type: 'object',
      properties: {
        slideId: { type: 'string' },
        backgroundColor: { type: 'string' },
        applyAll: { type: 'boolean' },
        autoContrast: { type: 'boolean' },
      },
      required: ['slideId', 'backgroundColor'],
      additionalProperties: false,
    },
  },
  {
    name: 'element_create',
    domain: 'element',
    description: 'Create a text, shape, image, qr, link, table, or video element on a slide with smart open-space placement.',
    inputSchema: {
      type: 'object',
      properties: {
        slideId: { type: 'string' },
        kind: { type: 'string', enum: ['text', 'shape', 'image', 'video', 'qr', 'link', 'chart', 'table'] },
        props: { type: 'object' },
        autoPlace: { type: 'boolean' },
      },
      required: ['slideId', 'kind'],
      additionalProperties: false,
    },
  },
  {
    name: 'element_update',
    domain: 'element',
    description: 'Update position, size, opacity, rotation, text, fill, stroke, or mask of an element.',
    inputSchema: {
      type: 'object',
      properties: {
        slideId: { type: 'string' },
        elementId: { type: 'string' },
        patch: { type: 'object' },
      },
      required: ['slideId', 'elementId', 'patch'],
      additionalProperties: false,
    },
  },
  {
    name: 'element_delete',
    domain: 'element',
    description: 'Delete one or more elements from a slide.',
    inputSchema: {
      type: 'object',
      properties: {
        slideId: { type: 'string' },
        elementIds: { type: 'array', items: { type: 'string' } },
      },
      required: ['slideId', 'elementIds'],
      additionalProperties: false,
    },
  },
  {
    name: 'element_duplicate',
    domain: 'element',
    description: 'Duplicate selected elements with a positional offset.',
    inputSchema: {
      type: 'object',
      properties: {
        slideId: { type: 'string' },
        elementIds: { type: 'array', items: { type: 'string' } },
      },
      required: ['slideId', 'elementIds'],
      additionalProperties: false,
    },
  },
  {
    name: 'element_reorder_z',
    domain: 'layout',
    description: 'Change element stacking order (front, back, forward, backward).',
    inputSchema: {
      type: 'object',
      properties: {
        slideId: { type: 'string' },
        elementId: { type: 'string' },
        dir: { type: 'string', enum: ['front', 'back', 'forward', 'backward'] },
      },
      required: ['slideId', 'elementId', 'dir'],
      additionalProperties: false,
    },
  },
  {
    name: 'layout_align',
    domain: 'layout',
    description: 'Align one or more elements horizontally or vertically.',
    inputSchema: {
      type: 'object',
      properties: {
        slideId: { type: 'string' },
        elementIds: { type: 'array', items: { type: 'string' } },
        align: { type: 'string', enum: ['left', 'center-h', 'right', 'top', 'center-v', 'bottom'] },
      },
      required: ['slideId', 'elementIds', 'align'],
      additionalProperties: false,
    },
  },
  {
    name: 'layout_distribute',
    domain: 'layout',
    description: 'Distribute 3+ elements evenly along horizontal or vertical axis.',
    inputSchema: {
      type: 'object',
      properties: {
        slideId: { type: 'string' },
        elementIds: { type: 'array', items: { type: 'string' } },
        axis: { type: 'string', enum: ['horizontal', 'vertical'] },
      },
      required: ['slideId', 'elementIds', 'axis'],
      additionalProperties: false,
    },
  },
  {
    name: 'layout_tidy_up',
    domain: 'layout',
    description: 'Evenly align and space elements inside slide margins.',
    inputSchema: {
      type: 'object',
      properties: {
        slideId: { type: 'string' },
        elementIds: { type: 'array', items: { type: 'string' } },
      },
      required: ['slideId'],
      additionalProperties: false,
    },
  },
  {
    name: 'layout_group',
    domain: 'layout',
    description: 'Group multiple elements into a unified movable selection.',
    inputSchema: {
      type: 'object',
      properties: {
        slideId: { type: 'string' },
        elementIds: { type: 'array', items: { type: 'string' } },
      },
      required: ['slideId', 'elementIds'],
      additionalProperties: false,
    },
  },
  {
    name: 'layout_ungroup',
    domain: 'layout',
    description: 'Detach elements from their group.',
    inputSchema: {
      type: 'object',
      properties: {
        slideId: { type: 'string' },
        elementIds: { type: 'array', items: { type: 'string' } },
      },
      required: ['slideId', 'elementIds'],
      additionalProperties: false,
    },
  },
  {
    name: 'text_set_content',
    domain: 'text',
    description: 'Replace the text copy inside a text or link element.',
    inputSchema: {
      type: 'object',
      properties: {
        slideId: { type: 'string' },
        elementId: { type: 'string' },
        text: { type: 'string' },
      },
      required: ['slideId', 'elementId', 'text'],
      additionalProperties: false,
    },
  },
  {
    name: 'text_set_style',
    domain: 'text',
    description: 'Update font family, size, weight, color, or alignment of a text element.',
    inputSchema: {
      type: 'object',
      properties: {
        slideId: { type: 'string' },
        elementId: { type: 'string' },
        fontFamily: { type: 'string' },
        fontSize: { type: 'number', minimum: 10, maximum: 320 },
        fontWeight: { type: 'number', enum: [400, 500, 600, 700] },
        color: { type: 'string' },
        align: { type: 'string', enum: ['left', 'center', 'right'] },
      },
      required: ['slideId', 'elementId'],
      additionalProperties: false,
    },
  },
  {
    name: 'contrast_fix_slide',
    domain: 'theme',
    description: 'Automatically fix low-contrast text ink colors against the slide background.',
    inputSchema: {
      type: 'object',
      properties: { slideId: { type: 'string' } },
      required: ['slideId'],
      additionalProperties: false,
    },
  },
  {
    name: 'chart_create',
    domain: 'data',
    description: 'Insert a live editable chart with optional custom rows and series names.',
    inputSchema: {
      type: 'object',
      properties: {
        slideId: { type: 'string' },
        chartType: { type: 'string', enum: ['bar', 'stacked_bar', 'line', 'area', 'pie', 'donut', 'scatter', 'radar', 'funnel', 'waterfall'] },
        title: { type: 'string' },
        seriesNames: { type: 'array', items: { type: 'string' } },
        rows: { type: 'array' },
      },
      required: ['slideId', 'chartType'],
      additionalProperties: false,
    },
  },
  {
    name: 'diagram_create',
    domain: 'data',
    description: 'Insert a structured smart business diagram (swot, bmc, org-chart, venn, pyramid, roadmap).',
    inputSchema: {
      type: 'object',
      properties: {
        slideId: { type: 'string' },
        diagramId: { type: 'string' },
      },
      required: ['slideId', 'diagramId'],
      additionalProperties: false,
    },
  },
  {
    name: 'motion_set_transition',
    domain: 'motion',
    description: 'Set slide-to-slide transition preset and duration.',
    inputSchema: {
      type: 'object',
      properties: {
        slideId: { type: 'string' },
        transition: { type: 'string', enum: ['fade', 'slide', 'push', 'scale', 'match-move'] },
        durationSec: { type: 'number', minimum: 0.1, maximum: 2 },
      },
      required: ['slideId', 'transition'],
      additionalProperties: false,
    },
  },
  {
    name: 'motion_set_animation',
    domain: 'motion',
    description: 'Apply an entrance animation preset, duration, and build order to an element.',
    inputSchema: {
      type: 'object',
      properties: {
        slideId: { type: 'string' },
        elementId: { type: 'string' },
        enter: { type: 'string' },
        durationMs: { type: 'number', minimum: 150, maximum: 3000 },
        order: { type: 'number', minimum: 0, maximum: 30 },
      },
      required: ['slideId', 'elementId', 'enter'],
      additionalProperties: false,
    },
  },
  {
    name: 'comment_add',
    domain: 'collab',
    description: 'Pin a review comment or @mention task onto a slide coordinate.',
    inputSchema: {
      type: 'object',
      properties: {
        slideId: { type: 'string' },
        text: { type: 'string', minLength: 1 },
        xPct: { type: 'number', minimum: 0, maximum: 100 },
        yPct: { type: 'number', minimum: 0, maximum: 100 },
        assignee: { type: 'string' },
      },
      required: ['slideId', 'text'],
      additionalProperties: false,
    },
  },
  {
    name: 'approval_set_status',
    domain: 'collab',
    description: 'Update the deck approval status (draft, in_review, approved, needs_changes).',
    inputSchema: {
      type: 'object',
      properties: {
        status: { type: 'string', enum: ['draft', 'in_review', 'approved', 'needs_changes'] },
        note: { type: 'string' },
      },
      required: ['status'],
      additionalProperties: false,
    },
  },
  {
    name: 'critic_inspect_slide',
    domain: 'critic',
    description: 'Run deterministic geometry, contrast, bleed, density, and accessibility audit returning auto-fix commands.',
    inputSchema: {
      type: 'object',
      properties: {
        slideId: { type: 'string' },
      },
      required: ['slideId'],
      additionalProperties: false,
    },
  },
];

export interface SlideCriticIssue {
  code: 'low-contrast' | 'overlap' | 'out-of-bounds' | 'dense-text' | 'missing-alt';
  severity: 'error' | 'warning';
  elementId?: string;
  elementIds?: string[];
  message: string;
}

export interface SlideCriticReport {
  slideId: string;
  score: number;
  issues: SlideCriticIssue[];
  fixCommands: DeckCommand[];
}

export function runDeterministicSlideCritic(
  slide: DeckSlide,
  canvasW: number,
  canvasH: number
): SlideCriticReport {
  const issues: SlideCriticIssue[] = [];
  const fixCommands: DeckCommand[] = [];
  const els = (slide.elements || []).filter((e) => !e.hidden);
  const bg = getSlideBgColor(slide);
  let hasContrastFix = false;

  for (const el of els) {
    if (el.x < -4 || el.y < -4 || el.x + el.width > canvasW + 4 || el.y + el.height > canvasH + 4) {
      issues.push({
        code: 'out-of-bounds',
        severity: 'warning',
        elementId: el.id,
        elementIds: [el.id],
        message: `"${getReadableElementName(el)}" extends outside slide bounds.`,
      });
      const clampedX = Math.max(16, Math.min(canvasW - el.width - 16, el.x));
      const clampedY = Math.max(16, Math.min(canvasH - el.height - 16, el.y));
      fixCommands.push({
        type: 'element.update',
        slideId: slide.id,
        elementId: el.id,
        patch: { x: Math.round(clampedX), y: Math.round(clampedY) },
      });
    }

    if (el.kind === 'text') {
      const ratio = getContrastRatio(el.color || '#181a1f', bg);
      if (ratio < 3.0) {
        issues.push({
          code: 'low-contrast',
          severity: 'error',
          elementId: el.id,
          message: `Text contrast ${ratio}:1 against background ${bg} fails WCAG AA.`,
        });
        if (!hasContrastFix) {
          hasContrastFix = true;
          fixCommands.push({ type: 'contrast.fix_slide', slideId: slide.id });
        }
      }
      const words = (el.text || '').trim().split(/\s+/).filter(Boolean).length;
      if (words > 48) {
        issues.push({
          code: 'dense-text',
          severity: 'warning',
          elementId: el.id,
          message: `Text block has ${words} words — trim or split across slides for readability.`,
        });
      }
    }

    if (el.kind === 'image' && !el.alt?.trim()) {
      issues.push({
        code: 'missing-alt',
        severity: 'warning',
        elementId: el.id,
        message: 'Image is missing accessibility alt text.',
      });
    }
  }

  // Pairwise non-grouped content overlap check (skip decorative backdrop shapes).
  // Uses visible glyph/content bounds and deduplicates unordered pairs.
  const contentEls = els.filter((e) => e.kind === 'text' || e.kind === 'chart' || e.kind === 'table' || e.kind === 'image');
  const seenPairs = new Set<string>();
  const overlapsVisible = (a: DeckCanvasElement, b: DeckCanvasElement) => {
    if (a.groupId && a.groupId === b.groupId) return false;
    const ba = getVisibleElementBounds(a);
    const bb = getVisibleElementBounds(b);
    return (
      ba.x < bb.x + bb.w - 14 &&
      ba.x + ba.w > bb.x + 14 &&
      ba.y < bb.y + bb.h - 14 &&
      ba.y + ba.h > bb.y + 14
    );
  };

  for (let i = 0; i < contentEls.length; i++) {
    for (let j = i + 1; j < contentEls.length; j++) {
      const a = contentEls[i];
      const b = contentEls[j];
      const pairKey = a.id < b.id ? `${a.id}::${b.id}` : `${b.id}::${a.id}`;
      if (seenPairs.has(pairKey)) continue;
      if (overlapsVisible(a, b)) {
        seenPairs.add(pairKey);
        issues.push({
          code: 'overlap',
          severity: 'warning',
          elementId: b.id,
          elementIds: [a.id, b.id],
          message: `"${getReadableElementName(b)}" overlaps "${getReadableElementName(a)}".`,
        });
      }
    }
  }

  const penalty = issues.reduce((acc, iss) => acc + (iss.severity === 'error' ? 18 : 8), 0);
  const score = Math.max(0, 100 - penalty);
  return { slideId: slide.id, score, issues, fixCommands };
}

export function executeDeckMcpToolCall(
  state: DeckState,
  toolName: string,
  args: Record<string, unknown> = {},
  ctx?: DeckCommandContext
): DeckCommandResult {
  if (toolName === 'critic_inspect_slide') {
    const slideId = String(args.slideId || state.slides[0]?.id || '');
    const slide = state.slides.find((s) => s.id === slideId);
    if (!slide) return { ok: false, state, error: `Slide "${slideId}" not found.` };
    const report = runDeterministicSlideCritic(slide, state.canvasWidth || 1280, state.canvasHeight || 720);
    return {
      ok: true,
      state,
      result: {
        ...report,
        recommendedInk: pickBestContrastInk(getSlideBgColor(slide)),
      },
    };
  }

  const mapped = toolName.replace('_', '.');
  if (!DECK_MCP_TOOLS.some((t) => t.name === toolName)) {
    return { ok: false, state, error: `Unknown Deck MCP tool "${toolName}".` };
  }
  const cmd = { type: mapped, ...args } as DeckCommand;
  return executeDeckCommand(state, cmd, ctx);
}
