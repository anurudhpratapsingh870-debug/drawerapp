import {
  MIN_CANVAS_ZOOM,
  MAX_CANVAS_ZOOM,
  clampCanvasZoomSmooth,
  computeZoomAroundPointSmooth,
} from './viewportZoom';

export interface ViewportSnapshot {
  zoom: number;
  scrollX: number;
  scrollY: number;
}

export interface SpringViewportState {
  current: ViewportSnapshot;
  target: ViewportSnapshot;
  velocity: {
    zoom: number;
    scrollX: number;
    scrollY: number;
  };
  active: boolean;
}

export interface SpringConfig {
  /** Spring stiffness (higher = snappier). Default 240 for organic crisp studio feel. */
  stiffness: number;
  /** Damping coefficient (critically damped ~= 2 * sqrt(stiffness)). Default 30. */
  damping: number;
  /** Stop threshold for scroll coordinates in world px */
  positionEpsilon: number;
  /** Stop threshold for zoom factor */
  zoomEpsilon: number;
}

export const DEFAULT_SPRING_CONFIG: SpringConfig = {
  stiffness: 240,
  damping: 30,
  positionEpsilon: 0.25,
  zoomEpsilon: 0.0008,
};

export function createSpringViewportState(initial: ViewportSnapshot): SpringViewportState {
  return {
    current: { ...initial },
    target: { ...initial },
    velocity: { zoom: 0, scrollX: 0, scrollY: 0 },
    active: false,
  };
}

/**
 * Sets a new spring target while preserving current velocity for seamless interruption
 * (e.g., rapid wheel scrolling or consecutive zoom preset clicks).
 */
export function setSpringViewportTarget(
  state: SpringViewportState,
  target: ViewportSnapshot
): SpringViewportState {
  const clampedTarget: ViewportSnapshot = {
    zoom: clampCanvasZoomSmooth(target.zoom),
    scrollX: Number.isFinite(target.scrollX) ? target.scrollX : state.current.scrollX,
    scrollY: Number.isFinite(target.scrollY) ? target.scrollY : state.current.scrollY,
  };
  return {
    ...state,
    target: clampedTarget,
    active: true,
  };
}

/**
 * Computes a zoom target anchored around a specific screen point (cursor or canvas center)
 * from the current spring target so repeated wheel ticks accumulate organically without drift.
 */
export function setSpringZoomAroundPoint(
  state: SpringViewportState,
  nextZoom: number,
  screenX: number,
  screenY: number
): SpringViewportState {
  const base = state.active ? state.target : state.current;
  const computed = computeZoomAroundPointSmooth(
    base.zoom,
    base.scrollX,
    base.scrollY,
    nextZoom,
    screenX,
    screenY
  );
  return setSpringViewportTarget(state, computed);
}

/**
 * Immediately cancels spring animation and snaps state to a direct manual viewport
 * (used when the user begins direct pointer panning so drag feels 1:1 with zero lag).
 */
export function snapSpringViewportImmediate(viewport: ViewportSnapshot): SpringViewportState {
  const safe: ViewportSnapshot = {
    zoom: clampCanvasZoomSmooth(viewport.zoom),
    scrollX: viewport.scrollX,
    scrollY: viewport.scrollY,
  };
  return {
    current: { ...safe },
    target: { ...safe },
    velocity: { zoom: 0, scrollX: 0, scrollY: 0 },
    active: false,
  };
}

export function isSpringViewportSettled(
  state: SpringViewportState,
  config: SpringConfig = DEFAULT_SPRING_CONFIG
): boolean {
  const dz = Math.abs(state.target.zoom - state.current.zoom);
  const dx = Math.abs(state.target.scrollX - state.current.scrollX);
  const dy = Math.abs(state.target.scrollY - state.current.scrollY);
  const vz = Math.abs(state.velocity.zoom);
  const vx = Math.abs(state.velocity.scrollX);
  const vy = Math.abs(state.velocity.scrollY);

  return (
    dz < config.zoomEpsilon &&
    dx < config.positionEpsilon &&
    dy < config.positionEpsilon &&
    vz < config.zoomEpsilon * 4 &&
    vx < config.positionEpsilon * 4 &&
    vy < config.positionEpsilon * 4
  );
}

/**
 * Advances the critically-damped spring viewport by dtSeconds (clamped to <= 0.05s
 * for numerical stability across frame drops or backgrounded browser tabs).
 */
export function stepSpringViewport(
  state: SpringViewportState,
  dtSeconds: number,
  config: SpringConfig = DEFAULT_SPRING_CONFIG
): SpringViewportState {
  if (!state.active) return state;

  // Sub-step into max 16ms increments for rock-solid semi-implicit Euler stability
  const totalDt = Math.max(0.001, Math.min(0.05, dtSeconds));
  const steps = totalDt > 0.02 ? 2 : 1;
  const dt = totalDt / steps;

  let z = state.current.zoom;
  let sx = state.current.scrollX;
  let sy = state.current.scrollY;
  let vz = state.velocity.zoom;
  let vx = state.velocity.scrollX;
  let vy = state.velocity.scrollY;

  const { stiffness: k, damping: c } = config;
  const tz = state.target.zoom;
  const tx = state.target.scrollX;
  const ty = state.target.scrollY;

  for (let i = 0; i < steps; i++) {
    const az = k * (tz - z) - c * vz;
    const ax = k * (tx - sx) - c * vx;
    const ay = k * (ty - sy) - c * vy;

    vz += az * dt;
    vx += ax * dt;
    vy += ay * dt;

    z = Math.min(MAX_CANVAS_ZOOM, Math.max(MIN_CANVAS_ZOOM, z + vz * dt));
    sx += vx * dt;
    sy += vy * dt;
  }

  const next: SpringViewportState = {
    current: { zoom: z, scrollX: sx, scrollY: sy },
    target: { ...state.target },
    velocity: { zoom: vz, scrollX: vx, scrollY: vy },
    active: true,
  };

  if (isSpringViewportSettled(next, config)) {
    return {
      current: { ...state.target },
      target: { ...state.target },
      velocity: { zoom: 0, scrollX: 0, scrollY: 0 },
      active: false,
    };
  }

  return next;
}
