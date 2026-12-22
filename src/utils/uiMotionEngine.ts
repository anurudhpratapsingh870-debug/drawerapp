/**
 * Pure UI motion, spatial placement, toast queue, glare tracking, and
 * tactile acoustic preset calculations adapted from the One & Compass design system.
 */

export type FloatingSide = 'top' | 'bottom' | 'left' | 'right';
export type FloatingAlign = 'start' | 'center' | 'end';

export interface BoxRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface ViewportSize {
  width: number;
  height: number;
}

export interface IndicatorMetrics {
  left: number;
  top: number;
  width: number;
  height: number;
  visible: boolean;
}

export interface FloatingPlacementResult {
  top: number;
  left: number;
  side: FloatingSide;
  flipped: boolean;
}

export type CalqueToastTone = 'default' | 'success' | 'warning' | 'danger' | 'info';

export interface CalqueToastAction {
  label: string;
  onClick: () => void;
}

export interface CalqueToastInput {
  id?: string;
  title?: string;
  message?: string;
  description?: string;
  tone?: CalqueToastTone;
  kind?: CalqueToastTone | 'error';
  actionLabel?: string;
  onAction?: () => void;
  durationMs?: number;
  action?: CalqueToastAction;
  silent?: boolean;
}

export interface CalqueToastItem {
  id: string;
  title: string;
  description?: string;
  tone: CalqueToastTone;
  durationMs: number;
  createdAt: number;
  action?: CalqueToastAction;
  exiting: boolean;
}

export type TactileSoundKind =
  | 'click'
  | 'tick'
  | 'toggle'
  | 'toggleOff'
  | 'nav'
  | 'copy'
  | 'success'
  | 'error'
  | 'pop';

export interface SoundToneStep {
  waveform: 'sine' | 'triangle';
  startFreq: number;
  endFreq: number;
  durationSec: number;
  gain: number;
  delaySec: number;
}

export const MAX_VISIBLE_TOASTS = 4;
export const DEFAULT_TOAST_DURATION_MS = 3400;

export const SOUND_PRESETS: Record<TactileSoundKind, readonly SoundToneStep[]> = {
  click: [
    {
      waveform: 'triangle',
      startFreq: 640,
      endFreq: 280,
      durationSec: 0.032,
      gain: 0.038,
      delaySec: 0,
    },
  ],
  tick: [
    {
      waveform: 'sine',
      startFreq: 760,
      endFreq: 420,
      durationSec: 0.024,
      gain: 0.028,
      delaySec: 0,
    },
  ],
  toggle: [
    {
      waveform: 'sine',
      startFreq: 420,
      endFreq: 680,
      durationSec: 0.045,
      gain: 0.04,
      delaySec: 0,
    },
  ],
  toggleOff: [
    {
      waveform: 'sine',
      startFreq: 560,
      endFreq: 340,
      durationSec: 0.045,
      gain: 0.035,
      delaySec: 0,
    },
  ],
  nav: [
    {
      waveform: 'sine',
      startFreq: 510,
      endFreq: 580,
      durationSec: 0.036,
      gain: 0.03,
      delaySec: 0,
    },
  ],
  pop: [
    {
      waveform: 'sine',
      startFreq: 360,
      endFreq: 540,
      durationSec: 0.04,
      gain: 0.034,
      delaySec: 0,
    },
  ],
  copy: [
    {
      waveform: 'sine',
      startFreq: 740,
      endFreq: 980,
      durationSec: 0.045,
      gain: 0.036,
      delaySec: 0,
    },
    {
      waveform: 'sine',
      startFreq: 980,
      endFreq: 1180,
      durationSec: 0.055,
      gain: 0.032,
      delaySec: 0.04,
    },
  ],
  success: [
    {
      waveform: 'sine',
      startFreq: 523.25,
      endFreq: 659.25,
      durationSec: 0.075,
      gain: 0.04,
      delaySec: 0,
    },
    {
      waveform: 'sine',
      startFreq: 783.99,
      endFreq: 880,
      durationSec: 0.095,
      gain: 0.035,
      delaySec: 0.055,
    },
  ],
  error: [
    {
      waveform: 'triangle',
      startFreq: 260,
      endFreq: 170,
      durationSec: 0.08,
      gain: 0.045,
      delaySec: 0,
    },
    {
      waveform: 'triangle',
      startFreq: 200,
      endFreq: 140,
      durationSec: 0.09,
      gain: 0.04,
      delaySec: 0.065,
    },
  ],
};

/**
 * Computes geometry of an active gliding indicator pill relative to its scroll/track container.
 */
export function computeIndicatorMetrics(
  containerRect: BoxRect | null | undefined,
  itemRect: BoxRect | null | undefined,
  scrollOffset: { left?: number; top?: number } = {}
): IndicatorMetrics {
  if (!containerRect || !itemRect || itemRect.width <= 0 || itemRect.height <= 0) {
    return { left: 0, top: 0, width: 0, height: 0, visible: false };
  }
  const scrollLeft = scrollOffset.left ?? 0;
  const scrollTop = scrollOffset.top ?? 0;
  return {
    left: Math.round((itemRect.left - containerRect.left + scrollLeft) * 100) / 100,
    top: Math.round((itemRect.top - containerRect.top + scrollTop) * 100) / 100,
    width: Math.round(itemRect.width * 100) / 100,
    height: Math.round(itemRect.height * 100) / 100,
    visible: true,
  };
}

/**
 * Computes viewport-aware floating popover coordinates and resolves `data-side`
 * for directional perspective entrance (`popover-flip-in`).
 */
export function computeFloatingPanelPlacement(
  triggerRect: BoxRect,
  panelSize: { width: number; height: number },
  viewport: ViewportSize,
  options: {
    preferredSide?: 'top' | 'bottom';
    align?: FloatingAlign;
    offsetPx?: number;
    marginPx?: number;
  } = {}
): FloatingPlacementResult {
  const preferredSide = options.preferredSide ?? 'bottom';
  const align = options.align ?? 'start';
  const offsetPx = options.offsetPx ?? 8;
  const marginPx = options.marginPx ?? 12;

  const panelW = Math.max(40, panelSize.width);
  const panelH = Math.max(24, panelSize.height);
  const spaceBelow = viewport.height - (triggerRect.top + triggerRect.height) - marginPx;
  const spaceAbove = triggerRect.top - marginPx;

  let side: FloatingSide = preferredSide;
  let flipped = false;

  if (preferredSide === 'bottom') {
    if (spaceBelow < panelH + offsetPx && spaceAbove > spaceBelow) {
      side = 'top';
      flipped = true;
    }
  } else if (preferredSide === 'top') {
    if (spaceAbove < panelH + offsetPx && spaceBelow > spaceAbove) {
      side = 'bottom';
      flipped = true;
    }
  }

  let rawTop =
    side === 'bottom'
      ? triggerRect.top + triggerRect.height + offsetPx
      : triggerRect.top - panelH - offsetPx;

  const maxTop = Math.max(marginPx, viewport.height - panelH - marginPx);
  const top = Math.max(marginPx, Math.min(maxTop, Math.round(rawTop)));

  let rawLeft = triggerRect.left;
  if (align === 'end') {
    rawLeft = triggerRect.left + triggerRect.width - panelW;
  } else if (align === 'center') {
    rawLeft = triggerRect.left + triggerRect.width / 2 - panelW / 2;
  }

  const maxLeft = Math.max(marginPx, viewport.width - panelW - marginPx);
  const left = Math.max(marginPx, Math.min(maxLeft, Math.round(rawLeft)));

  return { top, left, side, flipped };
}

/**
 * Adds or updates a toast in the active stack while enforcing MAX_VISIBLE_TOASTS.
 */
export function enqueueToast(
  current: readonly CalqueToastItem[],
  input: CalqueToastInput,
  now = Date.now(),
  maxToasts = MAX_VISIBLE_TOASTS
): { list: CalqueToastItem[]; toast: CalqueToastItem } {
  const id = input.id?.trim() || `toast_${now}_${Math.random().toString(36).slice(2, 7)}`;
  const durationMs =
    typeof input.durationMs === 'number' && Number.isFinite(input.durationMs)
      ? Math.max(1200, Math.min(15000, input.durationMs))
      : DEFAULT_TOAST_DURATION_MS;

  const resolvedTitle = (input.title || input.message || '').trim() || 'Done';
  const resolvedTone: CalqueToastTone =
    input.tone ?? (input.kind === 'error' ? 'danger' : input.kind) ?? 'default';
  const resolvedAction =
    input.action ??
    (input.actionLabel && input.onAction
      ? { label: input.actionLabel, onClick: input.onAction }
      : undefined);

  const toast: CalqueToastItem = {
    id,
    title: resolvedTitle,
    description: input.description,
    tone: resolvedTone,
    durationMs,
    createdAt: now,
    action: resolvedAction,
    exiting: false,
  };

  const deduped = current.filter((item) => item.id !== id);
  const combined = [...deduped, toast];
  const capped =
    combined.length > maxToasts ? combined.slice(combined.length - maxToasts) : combined;

  return { list: capped, toast };
}

export function markToastExiting(
  current: readonly CalqueToastItem[],
  toastId: string
): CalqueToastItem[] {
  return current.map((item) =>
    item.id === toastId ? { ...item, exiting: true } : item
  );
}

export function removeToastById(
  current: readonly CalqueToastItem[],
  toastId: string
): CalqueToastItem[] {
  return current.filter((item) => item.id !== toastId);
}

/**
 * Computes percentage coordinates for radial `.oc-card-glare` pointer highlights.
 */
export function computePointerGlare(
  clientX: number,
  clientY: number,
  rect: BoxRect | null | undefined
): { gx: string; gy: string; active: boolean } {
  if (!rect || rect.width <= 0 || rect.height <= 0) {
    return { gx: '50%', gy: '50%', active: false };
  }
  const pctX = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
  const pctY = Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100));
  return {
    gx: `${Math.round(pctX * 10) / 10}%`,
    gy: `${Math.round(pctY * 10) / 10}%`,
    active: true,
  };
}
