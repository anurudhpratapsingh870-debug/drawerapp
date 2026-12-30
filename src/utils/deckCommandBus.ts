import {
  DECK_THEME_PRESETS,
  adaptSlideInkToBackground,
  alignMultipleElementsOnSlide,
  applyThemePresetToSlide,
  createDeckCanvasElement,
  deleteElementsFromSlide,
  distributeElementsOnSlide,
  duplicateElementsOnSlide,
  findAndReplaceInDeck,
  findOpenCanvasPosition,
  getDeckCanvasSize,
  getSlideBgColor,
  groupElementsOnSlide,
  isDarkHex,
  pickBestContrastInk,
  reorderElementZ,
  shuffleDeckPalette,
  tidyUpElementsOnSlide,
  ungroupElementsOnSlide,
  updateElementOnSlide,
} from './deckCanvas';
import { buildDeckDiagramElements, type DeckDiagramId } from './deckDiagrams';
import {
  type DeckApprovalState,
  type DeckCanvasElement,
  type DeckChartType,
  type DeckElementKind,
  type DeckEnterAnimation,
  type DeckFontFamily,
  type DeckPinnedComment,
  type DeckShapeType,
  type DeckSlide,
  type DeckSlideLayout,
  type DeckSlideTransition,
  type DeckState,
  addDeckSlide,
  deleteDeckSlide,
  duplicateDeckSlide,
  moveDeckSlideToIndex,
  updateDeckSlide,
} from './deckEngine';

export interface DeckCommandContext {
  actor?: string;
  enforceBrandLock?: boolean;
  allowedFonts?: string[];
  allowedColors?: string[];
}

export interface DeckCommandResult<T = unknown> {
  ok: boolean;
  state: DeckState;
  result?: T;
  error?: string;
}

export type DeckCommand =
  | { type: 'deck.get_outline' }
  | { type: 'deck.set_aspect'; width: number; height: number; formatId?: string }
  | { type: 'deck.find_replace'; find: string; replace: string; matchCase?: boolean }
  | { type: 'deck.shuffle_palette' }
  | { type: 'deck.apply_theme'; presetId: string; applyAll?: boolean; slideId?: string }
  | { type: 'slide.add'; layout?: DeckSlideLayout; afterSlideId?: string; blank?: boolean }
  | { type: 'slide.duplicate'; slideId: string }
  | { type: 'slide.delete'; slideId: string }
  | { type: 'slide.reorder'; slideId: string; targetIndex: number }
  | { type: 'slide.update'; slideId: string; patch: Partial<DeckSlide> }
  | {
      type: 'slide.set_background';
      slideId: string;
      backgroundColor: string;
      applyAll?: boolean;
      autoContrast?: boolean;
    }
  | {
      type: 'element.create';
      slideId: string;
      kind: DeckElementKind;
      props?: Partial<DeckCanvasElement>;
      autoPlace?: boolean;
    }
  | { type: 'element.update'; slideId: string; elementId: string; patch: Partial<DeckCanvasElement> }
  | { type: 'element.delete'; slideId: string; elementIds: string[] }
  | { type: 'element.duplicate'; slideId: string; elementIds: string[] }
  | { type: 'element.reorder_z'; slideId: string; elementId: string; dir: 'front' | 'back' | 'forward' | 'backward' }
  | {
      type: 'layout.align';
      slideId: string;
      elementIds: string[];
      align: 'left' | 'center-h' | 'right' | 'top' | 'center-v' | 'bottom';
    }
  | { type: 'layout.distribute'; slideId: string; elementIds: string[]; axis: 'horizontal' | 'vertical' }
  | { type: 'layout.tidy_up'; slideId: string; elementIds?: string[] }
  | { type: 'layout.group'; slideId: string; elementIds: string[] }
  | { type: 'layout.ungroup'; slideId: string; elementIds: string[] }
  | { type: 'text.set_content'; slideId: string; elementId: string; text: string }
  | {
      type: 'text.set_style';
      slideId: string;
      elementId: string;
      fontFamily?: DeckFontFamily;
      fontSize?: number;
      fontWeight?: 400 | 500 | 600 | 700;
      color?: string;
      align?: 'left' | 'center' | 'right';
    }
  | { type: 'chart.create'; slideId: string; chartType: DeckChartType; title?: string; rows?: Array<{ label: string; values: number[] }>; seriesNames?: string[] }
  | { type: 'diagram.create'; slideId: string; diagramId: DeckDiagramId }
  | { type: 'motion.set_transition'; slideId: string; transition: DeckSlideTransition; durationSec?: number }
  | { type: 'motion.set_animation'; slideId: string; elementId: string; enter: DeckEnterAnimation; durationMs?: number; order?: number }
  | { type: 'comment.add'; slideId: string; text: string; xPct?: number; yPct?: number; author?: string; assignee?: string }
  | { type: 'approval.set_status'; status: DeckApprovalState['status']; note?: string; actor?: string }
  | { type: 'contrast.fix_slide'; slideId: string };

function isAllowedColor(hex: string | undefined, ctx?: DeckCommandContext): boolean {
  if (!hex || !ctx?.enforceBrandLock || !ctx.allowedColors?.length) return true;
  const target = hex.trim().toLowerCase();
  return ctx.allowedColors.some((c) => c.trim().toLowerCase() === target);
}

function isAllowedFont(font: string | undefined, ctx?: DeckCommandContext): boolean {
  if (!font || !ctx?.enforceBrandLock || !ctx.allowedFonts?.length) return true;
  return ctx.allowedFonts.includes(font);
}

/**
 * Pure, framework-agnostic Command Bus for Calque Deck.
 * Mouse actions, keyboard shortcuts, AI Director, and MCP clients all route
 * mutations through this single validated entry point.
 */
export function executeDeckCommand(
  state: DeckState,
  cmd: DeckCommand,
  ctx?: DeckCommandContext
): DeckCommandResult {
  const { width: canvasW, height: canvasH } = getDeckCanvasSize(state);
  const enforceLock = Boolean(ctx?.enforceBrandLock ?? state.brandKit?.locked);

  const checkBrandPatch = (patch?: Partial<DeckCanvasElement>): string | null => {
    if (!patch || !enforceLock) return null;
    if (patch.color && !isAllowedColor(patch.color, { ...ctx, enforceBrandLock: true })) {
      return `Brand lock rejected color "${patch.color}".`;
    }
    if (patch.fill && !isAllowedColor(patch.fill, { ...ctx, enforceBrandLock: true })) {
      return `Brand lock rejected fill "${patch.fill}".`;
    }
    if (patch.fontFamily && !isAllowedFont(patch.fontFamily, { ...ctx, enforceBrandLock: true })) {
      return `Brand lock rejected font "${patch.fontFamily}".`;
    }
    return null;
  };

  switch (cmd.type) {
    case 'deck.get_outline':
      return {
        ok: true,
        state,
        result: {
          slideCount: state.slides.length,
          canvasWidth: canvasW,
          canvasHeight: canvasH,
          slides: state.slides.map((sl, index) => ({
            id: sl.id,
            index,
            layout: sl.layout,
            title: sl.title,
            backgroundColor: getSlideBgColor(sl),
            elementCount: sl.elements?.length || 0,
            hidden: Boolean(sl.hidden),
            status: sl.status,
          })),
        },
      };

    case 'deck.set_aspect': {
      const width = Math.max(320, Math.min(4096, Math.round(cmd.width)));
      const height = Math.max(240, Math.min(4096, Math.round(cmd.height)));
      return {
        ok: true,
        state: { ...state, canvasWidth: width, canvasHeight: height, formatId: cmd.formatId || state.formatId },
        result: { width, height },
      };
    }

    case 'deck.find_replace': {
      if (!cmd.find) return { ok: false, state, error: 'Search query cannot be empty.' };
      const { state: next, count } = findAndReplaceInDeck(state, cmd.find, cmd.replace, Boolean(cmd.matchCase));
      return { ok: true, state: next, result: { replaced: count } };
    }

    case 'deck.shuffle_palette': {
      const { state: next, preset } = shuffleDeckPalette(state);
      return { ok: true, state: next, result: { presetId: preset.id, name: preset.name } };
    }

    case 'deck.apply_theme': {
      const preset = DECK_THEME_PRESETS.find((p) => p.id === cmd.presetId);
      if (!preset) return { ok: false, state, error: `Unknown theme preset "${cmd.presetId}".` };
      if (cmd.applyAll !== false) {
        return {
          ok: true,
          state: {
            ...state,
            brandKit: { ...state.brandKit, accentColor: preset.accent },
            slides: state.slides.map((sl) => applyThemePresetToSlide(sl, preset)),
          },
          result: { presetId: preset.id, slidesUpdated: state.slides.length },
        };
      }
      const targetId = cmd.slideId || state.slides[0]?.id;
      const target = state.slides.find((s) => s.id === targetId);
      if (!target) return { ok: false, state, error: `Slide "${targetId}" not found.` };
      const nextSlides = state.slides.map((sl) => (sl.id === targetId ? applyThemePresetToSlide(sl, preset) : sl));
      return { ok: true, state: { ...state, slides: nextSlides }, result: { presetId: preset.id, slideId: targetId } };
    }

    case 'slide.add': {
      const refSlide =
        (cmd.afterSlideId ? state.slides.find((s) => s.id === cmd.afterSlideId) : undefined) ||
        state.slides[state.slides.length - 1];
      const { state: added, newSlideId } = addDeckSlide(state, cmd.layout || 'split', cmd.afterSlideId);
      const next = cmd.blank
        ? updateDeckSlide(added, newSlideId, {
            kicker: '',
            title: '',
            subtitle: '',
            bullets: [],
            elements: [],
            backgroundColor: refSlide?.backgroundColor || '#ffffff',
            backgroundGradient: refSlide?.backgroundGradient ?? null,
            surface: refSlide?.surface || 'paper',
          })
        : added;
      return { ok: true, state: next, result: { slideId: newSlideId } };
    }

    case 'slide.duplicate': {
      if (!state.slides.some((s) => s.id === cmd.slideId)) {
        return { ok: false, state, error: `Slide "${cmd.slideId}" not found.` };
      }
      const { state: next, newSlideId } = duplicateDeckSlide(state, cmd.slideId);
      return { ok: true, state: next, result: { slideId: newSlideId } };
    }

    case 'slide.delete': {
      if (state.slides.length <= 1) {
        return { ok: false, state, error: 'Cannot delete the last remaining slide.' };
      }
      if (!state.slides.some((s) => s.id === cmd.slideId)) {
        return { ok: false, state, error: `Slide "${cmd.slideId}" not found.` };
      }
      return { ok: true, state: deleteDeckSlide(state, cmd.slideId), result: { deletedSlideId: cmd.slideId } };
    }

    case 'slide.reorder': {
      if (!state.slides.some((s) => s.id === cmd.slideId)) {
        return { ok: false, state, error: `Slide "${cmd.slideId}" not found.` };
      }
      const idx = Math.max(0, Math.min(state.slides.length - 1, Math.round(cmd.targetIndex)));
      return { ok: true, state: moveDeckSlideToIndex(state, cmd.slideId, idx), result: { targetIndex: idx } };
    }

    case 'slide.update': {
      if (!state.slides.some((s) => s.id === cmd.slideId)) {
        return { ok: false, state, error: `Slide "${cmd.slideId}" not found.` };
      }
      return { ok: true, state: updateDeckSlide(state, cmd.slideId, cmd.patch), result: { slideId: cmd.slideId } };
    }

    case 'slide.set_background': {
      const dark = isDarkHex(cmd.backgroundColor);
      const nextSlides = state.slides.map((sl) => {
        if (!cmd.applyAll && sl.id !== cmd.slideId) return sl;
        return {
          ...sl,
          backgroundColor: cmd.backgroundColor,
          backgroundGradient: null,
          surface: (dark ? 'ink' : 'paper') as DeckSlide['surface'],
          elements: cmd.autoContrast !== false ? adaptSlideInkToBackground(sl.elements, cmd.backgroundColor) : sl.elements,
        };
      });
      return { ok: true, state: { ...state, slides: nextSlides }, result: { backgroundColor: cmd.backgroundColor, isDark: dark } };
    }

    case 'element.create': {
      const slide = state.slides.find((s) => s.id === cmd.slideId);
      if (!slide) return { ok: false, state, error: `Slide "${cmd.slideId}" not found.` };
      const brandErr = checkBrandPatch(cmd.props);
      if (brandErr) return { ok: false, state, error: brandErr };
      const draft = createDeckCanvasElement(cmd.kind, {
        ...cmd.props,
        zIndex: cmd.props?.zIndex ?? ((slide.elements?.length || 0) + 1),
      });
      if (cmd.autoPlace !== false && cmd.props?.x === undefined && cmd.props?.y === undefined) {
        const pos = findOpenCanvasPosition(slide.elements || [], draft.width, draft.height, canvasW, canvasH);
        draft.x = pos.x;
        draft.y = pos.y;
      }
      const nextSlides = state.slides.map((sl) =>
        sl.id === cmd.slideId ? { ...sl, elements: [...(sl.elements || []), draft] } : sl
      );
      return { ok: true, state: { ...state, slides: nextSlides }, result: { elementId: draft.id, x: draft.x, y: draft.y } };
    }

    case 'element.update': {
      const slide = state.slides.find((s) => s.id === cmd.slideId);
      if (!slide) return { ok: false, state, error: `Slide "${cmd.slideId}" not found.` };
      if (!(slide.elements || []).some((el) => el.id === cmd.elementId)) {
        return { ok: false, state, error: `Element "${cmd.elementId}" not found.` };
      }
      const brandErr = checkBrandPatch(cmd.patch);
      if (brandErr) return { ok: false, state, error: brandErr };
      const updatedSlide = updateElementOnSlide(slide, cmd.elementId, cmd.patch);
      return {
        ok: true,
        state: { ...state, slides: state.slides.map((s) => (s.id === cmd.slideId ? updatedSlide : s)) },
        result: { elementId: cmd.elementId },
      };
    }

    case 'element.delete': {
      const slide = state.slides.find((s) => s.id === cmd.slideId);
      if (!slide) return { ok: false, state, error: `Slide "${cmd.slideId}" not found.` };
      const updatedSlide = deleteElementsFromSlide(slide, cmd.elementIds);
      return {
        ok: true,
        state: { ...state, slides: state.slides.map((s) => (s.id === cmd.slideId ? updatedSlide : s)) },
        result: { deletedCount: cmd.elementIds.length },
      };
    }

    case 'element.duplicate': {
      const slide = state.slides.find((s) => s.id === cmd.slideId);
      if (!slide) return { ok: false, state, error: `Slide "${cmd.slideId}" not found.` };
      const { slide: updatedSlide, newIds } = duplicateElementsOnSlide(slide, cmd.elementIds);
      return {
        ok: true,
        state: { ...state, slides: state.slides.map((s) => (s.id === cmd.slideId ? updatedSlide : s)) },
        result: { newIds },
      };
    }

    case 'element.reorder_z': {
      const slide = state.slides.find((s) => s.id === cmd.slideId);
      if (!slide) return { ok: false, state, error: `Slide "${cmd.slideId}" not found.` };
      const updatedSlide = reorderElementZ(slide, cmd.elementId, cmd.dir);
      return {
        ok: true,
        state: { ...state, slides: state.slides.map((s) => (s.id === cmd.slideId ? updatedSlide : s)) },
        result: { elementId: cmd.elementId, dir: cmd.dir },
      };
    }

    case 'layout.align': {
      const slide = state.slides.find((s) => s.id === cmd.slideId);
      if (!slide) return { ok: false, state, error: `Slide "${cmd.slideId}" not found.` };
      const updatedSlide = alignMultipleElementsOnSlide(slide, cmd.elementIds, cmd.align, canvasW, canvasH);
      return {
        ok: true,
        state: { ...state, slides: state.slides.map((s) => (s.id === cmd.slideId ? updatedSlide : s)) },
      };
    }

    case 'layout.distribute': {
      const slide = state.slides.find((s) => s.id === cmd.slideId);
      if (!slide) return { ok: false, state, error: `Slide "${cmd.slideId}" not found.` };
      const updatedSlide = distributeElementsOnSlide(slide, cmd.elementIds, cmd.axis);
      return {
        ok: true,
        state: { ...state, slides: state.slides.map((s) => (s.id === cmd.slideId ? updatedSlide : s)) },
      };
    }

    case 'layout.tidy_up': {
      const slide = state.slides.find((s) => s.id === cmd.slideId);
      if (!slide) return { ok: false, state, error: `Slide "${cmd.slideId}" not found.` };
      const ids = cmd.elementIds?.length ? cmd.elementIds : (slide.elements || []).map((e) => e.id);
      const updatedSlide = tidyUpElementsOnSlide(slide, ids, canvasW, canvasH);
      return {
        ok: true,
        state: { ...state, slides: state.slides.map((s) => (s.id === cmd.slideId ? updatedSlide : s)) },
      };
    }

    case 'layout.group': {
      const slide = state.slides.find((s) => s.id === cmd.slideId);
      if (!slide) return { ok: false, state, error: `Slide "${cmd.slideId}" not found.` };
      const res = groupElementsOnSlide(slide, cmd.elementIds);
      return {
        ok: true,
        state: { ...state, slides: state.slides.map((s) => (s.id === cmd.slideId ? res.slide : s)) },
        result: { groupId: res.groupId },
      };
    }

    case 'layout.ungroup': {
      const slide = state.slides.find((s) => s.id === cmd.slideId);
      if (!slide) return { ok: false, state, error: `Slide "${cmd.slideId}" not found.` };
      const updatedSlide = ungroupElementsOnSlide(slide, cmd.elementIds);
      return {
        ok: true,
        state: { ...state, slides: state.slides.map((s) => (s.id === cmd.slideId ? updatedSlide : s)) },
      };
    }

    case 'text.set_content':
      return executeDeckCommand(state, {
        type: 'element.update',
        slideId: cmd.slideId,
        elementId: cmd.elementId,
        patch: { text: cmd.text },
      }, ctx);

    case 'text.set_style': {
      const patch: Partial<DeckCanvasElement> = {};
      if (cmd.fontFamily) patch.fontFamily = cmd.fontFamily;
      if (cmd.fontSize !== undefined) patch.fontSize = Math.max(10, Math.min(320, cmd.fontSize));
      if (cmd.fontWeight !== undefined) patch.fontWeight = cmd.fontWeight;
      if (cmd.color) patch.color = cmd.color;
      if (cmd.align) patch.align = cmd.align;
      return executeDeckCommand(state, {
        type: 'element.update',
        slideId: cmd.slideId,
        elementId: cmd.elementId,
        patch,
      }, ctx);
    }

    case 'chart.create': {
      const slide = state.slides.find((s) => s.id === cmd.slideId);
      if (!slide) return { ok: false, state, error: `Slide "${cmd.slideId}" not found.` };
      const w = Math.min(580, Math.round(canvasW * 0.5));
      const h = Math.min(350, Math.round(canvasH * 0.5));
      const pos = findOpenCanvasPosition(slide.elements || [], w, h, canvasW, canvasH, { x: Math.round(canvasW * 0.45), y: Math.round(canvasH * 0.24) });
      const el = createDeckCanvasElement('chart', {
        x: pos.x,
        y: pos.y,
        width: w,
        height: h,
        name: cmd.title || `${cmd.chartType.toUpperCase()} Chart`,
      });
      if (el.chartData) {
        el.chartData.chartType = cmd.chartType;
        if (cmd.seriesNames?.length) el.chartData.seriesNames = cmd.seriesNames;
        if (cmd.rows?.length) el.chartData.rows = cmd.rows;
      }
      const nextSlides = state.slides.map((s) =>
        s.id === cmd.slideId ? { ...s, elements: [...(s.elements || []), el] } : s
      );
      return { ok: true, state: { ...state, slides: nextSlides }, result: { elementId: el.id } };
    }

    case 'diagram.create': {
      const slide = state.slides.find((s) => s.id === cmd.slideId);
      if (!slide) return { ok: false, state, error: `Slide "${cmd.slideId}" not found.` };
      const built = buildDeckDiagramElements(cmd.diagramId, canvasW, canvasH, (slide.elements?.length || 0) + 1);
      const nextSlides = state.slides.map((s) =>
        s.id === cmd.slideId ? { ...s, elements: [...(s.elements || []), ...built] } : s
      );
      return { ok: true, state: { ...state, slides: nextSlides }, result: { elementIds: built.map((b) => b.id) } };
    }

    case 'motion.set_transition':
      return executeDeckCommand(state, {
        type: 'slide.update',
        slideId: cmd.slideId,
        patch: {
          transition: cmd.transition,
          ...(cmd.durationSec !== undefined ? { transitionDurationSec: Math.max(0.1, Math.min(2, cmd.durationSec)) } : {}),
        },
      }, ctx);

    case 'motion.set_animation': {
      const slide = state.slides.find((s) => s.id === cmd.slideId);
      if (!slide) return { ok: false, state, error: `Slide "${cmd.slideId}" not found.` };
      const el = (slide.elements || []).find((e) => e.id === cmd.elementId);
      if (!el) return { ok: false, state, error: `Element "${cmd.elementId}" not found.` };
      const prev = el.animation;
      return executeDeckCommand(state, {
        type: 'element.update',
        slideId: cmd.slideId,
        elementId: cmd.elementId,
        patch: {
          animation: {
            enter: cmd.enter,
            emphasis: prev?.emphasis || 'none',
            exit: prev?.exit || 'none',
            order: cmd.order ?? prev?.order ?? 1,
            durationMs: cmd.durationMs ?? prev?.durationMs ?? 520,
            delayMs: prev?.delayMs ?? 0,
            startSec: prev?.startSec ?? 0,
            endSec: prev?.endSec ?? (slide.sceneDurationSec || 5),
          },
        },
      }, ctx);
    }

    case 'comment.add': {
      const comment: DeckPinnedComment = {
        id: `cmt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        slideId: cmd.slideId,
        xPct: Math.max(0, Math.min(100, cmd.xPct ?? 50)),
        yPct: Math.max(0, Math.min(100, cmd.yPct ?? 50)),
        author: cmd.author || ctx?.actor || 'AI Director',
        text: cmd.text,
        assignee: cmd.assignee,
        resolved: false,
        createdAt: new Date().toISOString(),
      };
      return {
        ok: true,
        state: { ...state, comments: [...(state.comments || []), comment] },
        result: { commentId: comment.id },
      };
    }

    case 'approval.set_status': {
      const entry = {
        status: cmd.status,
        actor: cmd.actor || ctx?.actor || 'Reviewer',
        note: cmd.note,
        ts: new Date().toISOString(),
      };
      const prevLog = state.approval?.log || [];
      return {
        ok: true,
        state: {
          ...state,
          approval: {
            status: cmd.status,
            reviewer: entry.actor,
            updatedAt: entry.ts,
            log: [...prevLog, entry],
          },
        },
        result: { status: cmd.status },
      };
    }

    case 'contrast.fix_slide': {
      const slide = state.slides.find((s) => s.id === cmd.slideId);
      if (!slide) return { ok: false, state, error: `Slide "${cmd.slideId}" not found.` };
      const bg = getSlideBgColor(slide);
      const best = pickBestContrastInk(bg);
      let fixed = 0;
      const nextEls = (slide.elements || []).map((el) => {
        if (el.kind !== 'text') return el;
        const curr = el.color || '#181a1f';
        if ((isDarkHex(bg) && isDarkHex(curr)) || (!isDarkHex(bg) && !isDarkHex(curr))) {
          fixed += 1;
          return { ...el, color: best };
        }
        return el;
      });
      return {
        ok: true,
        state: { ...state, slides: state.slides.map((s) => (s.id === cmd.slideId ? { ...s, elements: nextEls } : s)) },
        result: { fixedCount: fixed, ink: best },
      };
    }
  }
}

export interface DeckTransactionRecord {
  id: string;
  label: string;
  commandCount: number;
  before: DeckState;
  after: DeckState;
}

/**
 * Atomic Compound Transaction Manager for multi-step AI turns and human actions.
 * Collapses N commands inside `beginTx() ... commitTx()` into a single undo entry.
 */
export class DeckTransactionManager {
  private current: DeckState;
  private undoStack: DeckTransactionRecord[] = [];
  private redoStack: DeckTransactionRecord[] = [];
  private openTx: { id: string; label: string; before: DeckState; count: number } | null = null;

  constructor(initialState: DeckState) {
    this.current = initialState;
  }

  getState(): DeckState {
    return this.current;
  }

  getUndoDepth(): number {
    return this.undoStack.length;
  }

  getRedoDepth(): number {
    return this.redoStack.length;
  }

  beginTx(label: string): string {
    const id = `tx_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    this.openTx = { id, label, before: this.current, count: 0 };
    return id;
  }

  execute(cmd: DeckCommand, ctx?: DeckCommandContext): DeckCommandResult {
    const res = executeDeckCommand(this.current, cmd, ctx);
    if (!res.ok) return res;
    if (this.openTx) {
      this.current = res.state;
      this.openTx.count += 1;
    } else if (res.state !== this.current) {
      this.undoStack.push({
        id: `tx_${Date.now().toString(36)}_${this.undoStack.length}`,
        label: cmd.type,
        commandCount: 1,
        before: this.current,
        after: res.state,
      });
      this.redoStack = [];
      this.current = res.state;
    }
    return res;
  }

  commitTx(): DeckTransactionRecord | null {
    if (!this.openTx) return null;
    const tx = this.openTx;
    this.openTx = null;
    if (tx.count === 0 || tx.before === this.current) return null;
    const record: DeckTransactionRecord = {
      id: tx.id,
      label: tx.label,
      commandCount: tx.count,
      before: tx.before,
      after: this.current,
    };
    this.undoStack.push(record);
    this.redoStack = [];
    return record;
  }

  rollbackTx(): boolean {
    if (!this.openTx) return false;
    this.current = this.openTx.before;
    this.openTx = null;
    return true;
  }

  undo(): DeckTransactionRecord | null {
    if (this.openTx) this.rollbackTx();
    const rec = this.undoStack.pop();
    if (!rec) return null;
    this.current = rec.before;
    this.redoStack.push(rec);
    return rec;
  }

  redo(): DeckTransactionRecord | null {
    const rec = this.redoStack.pop();
    if (!rec) return null;
    this.current = rec.after;
    this.undoStack.push(rec);
    return rec;
  }
}
