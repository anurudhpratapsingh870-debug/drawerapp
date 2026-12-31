/**
 * Typed reversible Command history and RAF pointer-capture drag helper
 * (spec pages 13-15). Keeps transient pointer preview off document history
 * so one drag, scrub, or slider gesture commits exactly one named undo step.
 */

export interface Command<D> {
  label: string;
  apply(doc: D): D;
  invert(before: D): Command<D>;
}

export class History<D> {
  private past: Array<{ redo: Command<D>; undo: Command<D> }> = [];
  private future: Array<{ redo: Command<D>; undo: Command<D> }> = [];
  private readonly maxDepth: number;

  constructor(public doc: D, maxDepth = 80) {
    this.maxDepth = Math.max(10, maxDepth);
  }

  run(redo: Command<D>): D {
    const undo = redo.invert(this.doc);
    this.doc = redo.apply(this.doc);
    this.past.push({ redo, undo });
    if (this.past.length > this.maxDepth) this.past.shift();
    this.future = [];
    return this.doc;
  }

  undo(): D {
    const step = this.past.pop();
    if (!step) return this.doc;
    this.doc = step.undo.apply(this.doc);
    this.future.push(step);
    return this.doc;
  }

  redo(): D {
    const step = this.future.pop();
    if (!step) return this.doc;
    this.doc = step.redo.apply(this.doc);
    this.past.push(step);
    return this.doc;
  }

  get canUndo(): boolean {
    return this.past.length > 0;
  }

  get canRedo(): boolean {
    return this.future.length > 0;
  }

  get undoLabel(): string | null {
    return this.past.length > 0 ? this.past[this.past.length - 1].redo.label : null;
  }

  get redoLabel(): string | null {
    return this.future.length > 0 ? this.future[this.future.length - 1].redo.label : null;
  }

  get depth(): { past: number; future: number } {
    return { past: this.past.length, future: this.future.length };
  }
}

export function startDrag(
  e: PointerEvent,
  zoom: number,
  preview: (dx: number, dy: number) => void,
  commit: (dx: number, dy: number) => void
): void {
  const el = e.currentTarget as HTMLElement | null;
  if (!el) return;
  const safeZoom = zoom > 0 ? zoom : 1;
  const x0 = e.clientX;
  const y0 = e.clientY;
  let dx = 0;
  let dy = 0;
  let frame = 0;
  try {
    el.setPointerCapture(e.pointerId);
  } catch {
    // synthetic pointer events may not carry active capture
  }

  const move = (ev: PointerEvent) => {
    dx = (ev.clientX - x0) / safeZoom;
    dy = (ev.clientY - y0) / safeZoom;
    frame ||= requestAnimationFrame(() => {
      frame = 0;
      preview(dx, dy);
    });
  };

  const end = (ev: PointerEvent) => {
    if (frame) cancelAnimationFrame(frame);
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerup', end);
    el.removeEventListener('pointercancel', end);
    if (ev.type === 'pointercancel') preview(0, 0);
    else if (dx || dy) commit(dx, dy);
  };

  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
}
