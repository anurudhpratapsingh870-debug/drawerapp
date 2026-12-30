import * as gifencNs from 'gifenc';
import { getDeckCanvasSize } from './deckCanvas';
import { resolveEffectiveSlide, type DeckSlide, type DeckState } from './deckEngine';
import {
  preloadSlideImages,
  renderSlideToCanvas,
  renderSlideTransitionToCanvas,
} from './deckExporter';

type GifencModule = typeof import('gifenc');
const gifencResolved: GifencModule =
  typeof (gifencNs as unknown as { GIFEncoder?: unknown }).GIFEncoder === 'function'
    ? (gifencNs as unknown as GifencModule)
    : ((gifencNs as unknown as { default?: GifencModule }).default ??
        (gifencNs as unknown as GifencModule));
const { GIFEncoder, applyPalette, quantize } = gifencResolved;

export interface DeckGifExportOptions {
  fps?: number;
  scale?: number;
  maxWidth?: number;
  maxHeight?: number;
  maxFrames?: number;
  maxColors?: number;
  repeat?: number;
  includeMotion?: boolean;
  onProgress?: (pct: number) => void;
  signal?: AbortSignal;
}

export interface GifScheduledFrame {
  kind: 'slide' | 'transition';
  slideIndex: number;
  fromSlideIndex?: number;
  timeSec: number;
  transitionProgress?: number;
  delayMs: number;
}

export interface GifRgbaFrame {
  rgba: Uint8Array | Uint8ClampedArray;
  width: number;
  height: number;
  delayMs: number;
}

const DEFAULT_FPS = 12;
const HARD_MAX_FRAMES = 360;

function assertNotAborted(signal?: AbortSignal) {
  if (signal?.aborted) {
    const err = new Error('GIF export aborted.');
    err.name = 'AbortError';
    throw err;
  }
}

export function computeGifOutputDimensions(
  canvasWidth: number,
  canvasHeight: number,
  options?: Pick<DeckGifExportOptions, 'scale' | 'maxWidth' | 'maxHeight'>
): { outWidth: number; outHeight: number; renderScale: number } {
  const requestedScale = Math.max(0.1, Math.min(1, options?.scale ?? 0.5));
  const maxW = Math.max(64, Math.round(options?.maxWidth ?? 720));
  const maxH = Math.max(64, Math.round(options?.maxHeight ?? 720));

  let renderScale = requestedScale;
  if (canvasWidth * renderScale > maxW) {
    renderScale = maxW / Math.max(1, canvasWidth);
  }
  if (canvasHeight * renderScale > maxH) {
    renderScale = maxH / Math.max(1, canvasHeight);
  }

  const outWidth = Math.max(64, Math.round((canvasWidth * renderScale) / 2) * 2);
  const outHeight = Math.max(64, Math.round((canvasHeight * renderScale) / 2) * 2);
  return {
    outWidth,
    outHeight,
    renderScale: outWidth / Math.max(1, canvasWidth),
  };
}

export function buildGifFrameSchedule(
  slides: DeckSlide[],
  options?: Pick<DeckGifExportOptions, 'fps' | 'maxFrames' | 'includeMotion'>
): GifScheduledFrame[] {
  const visible = slides.filter((s) => !s.hidden);
  if (visible.length === 0) return [];

  const targetFps = Math.max(2, Math.min(24, Math.round(options?.fps ?? DEFAULT_FPS)));
  const maxFrames = Math.max(
    visible.length,
    Math.min(HARD_MAX_FRAMES, Math.round(options?.maxFrames ?? 240))
  );
  const includeMotion = options?.includeMotion !== false;

  const rawFrames: GifScheduledFrame[] = [];
  const stepSec = 1 / targetFps;
  const stepMs = Math.max(20, Math.round(1000 / targetFps));

  for (let i = 0; i < visible.length; i++) {
    const sl = visible[i];
    const dur = Math.max(0.8, Math.min(10, sl.sceneDurationSec || 3));
    const transDur =
      i > 0 && (sl.transition as string) !== 'none'
        ? Math.max(0.2, Math.min(1.2, sl.transitionDurationSec || 0.45))
        : 0;

    if (i > 0 && transDur > 0) {
      const transFrames = Math.max(2, Math.round(transDur * targetFps));
      const transStepMs = Math.max(20, Math.round((transDur * 1000) / transFrames));
      for (let f = 0; f < transFrames; f++) {
        rawFrames.push({
          kind: 'transition',
          slideIndex: i,
          fromSlideIndex: i - 1,
          timeSec: 0,
          transitionProgress: (f + 1) / (transFrames + 1),
          delayMs: transStepMs,
        });
      }
    }

    const holdStart = transDur > 0 ? Math.min(dur * 0.4, transDur) : 0;
    const holdDur = Math.max(0.4, dur - holdStart);

    if (!includeMotion) {
      rawFrames.push({
        kind: 'slide',
        slideIndex: i,
        timeSec: Math.min(dur, Math.max(holdStart, dur * 0.5)),
        delayMs: Math.round(holdDur * 1000),
      });
    } else {
      const slideFrames = Math.max(1, Math.round(holdDur * targetFps));
      for (let f = 0; f < slideFrames; f++) {
        rawFrames.push({
          kind: 'slide',
          slideIndex: i,
          timeSec: Math.min(dur, holdStart + f * stepSec),
          delayMs: stepMs,
        });
      }
    }
  }

  if (rawFrames.length <= maxFrames) {
    return rawFrames;
  }

  // Downsample uniformly while merging dropped frame delays into kept frames so total duration stays accurate.
  const sampled: GifScheduledFrame[] = [];
  const stride = rawFrames.length / maxFrames;
  let nextPick = 0;
  let pendingDelay = 0;

  for (let i = 0; i < rawFrames.length; i++) {
    const frame = rawFrames[i];
    if (i >= Math.floor(nextPick) && sampled.length < maxFrames) {
      sampled.push({
        ...frame,
        delayMs: frame.delayMs + pendingDelay,
      });
      pendingDelay = 0;
      nextPick += stride;
    } else if (sampled.length > 0) {
      sampled[sampled.length - 1].delayMs += frame.delayMs;
    } else {
      pendingDelay += frame.delayMs;
    }
  }

  return sampled;
}

export function encodeRgbaFramesToGifBytes(
  frames: GifRgbaFrame[],
  options?: Pick<DeckGifExportOptions, 'maxColors' | 'repeat' | 'signal'>
): Uint8Array {
  if (frames.length === 0) {
    throw new Error('Cannot encode an empty GIF frame sequence.');
  }
  const maxColors = Math.max(16, Math.min(256, Math.round(options?.maxColors ?? 256)));
  const repeat = options?.repeat ?? 0;
  const gif = GIFEncoder();

  for (let i = 0; i < frames.length; i++) {
    assertNotAborted(options?.signal);
    const frame = frames[i];
    const palette = quantize(frame.rgba, maxColors, { format: 'rgb565' });
    const indexed = applyPalette(frame.rgba, palette, 'rgb565');
    gif.writeFrame(indexed, frame.width, frame.height, {
      palette,
      delay: Math.max(20, Math.round(frame.delayMs)),
      ...(i === 0 ? { repeat } : {}),
    });
  }

  gif.finish();
  return gif.bytes();
}

export async function exportDeckToGifBlob(
  state: DeckState,
  options: DeckGifExportOptions = {}
): Promise<Blob> {
  assertNotAborted(options.signal);

  const slides = state.slides.filter((s) => !s.hidden);
  if (slides.length === 0) {
    throw new Error('No visible slides to export to GIF.');
  }

  const { width, height } = getDeckCanvasSize(state);
  const { outWidth, outHeight, renderScale } = computeGifOutputDimensions(width, height, options);

  const canvas = document.createElement('canvas');
  canvas.width = outWidth;
  canvas.height = outHeight;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable.');
  }

  const preloadedBySlide = new Map<string, Map<string, HTMLImageElement>>();
  for (const sl of slides) {
    assertNotAborted(options.signal);
    const effective = resolveEffectiveSlide(sl, state);
    preloadedBySlide.set(sl.id, await preloadSlideImages(effective));
  }

  const schedule = buildGifFrameSchedule(slides, options);
  if (schedule.length === 0) {
    throw new Error('No frames scheduled for GIF export.');
  }

  const maxColors = Math.max(16, Math.min(256, Math.round(options.maxColors ?? 256)));
  const repeat = options.repeat ?? 0;
  const includeMotion = options.includeMotion !== false;
  const gif = GIFEncoder();

  for (let i = 0; i < schedule.length; i++) {
    assertNotAborted(options.signal);
    const item = schedule[i];
    const targetSlide = slides[item.slideIndex];

    ctx.save();
    ctx.setTransform(renderScale, 0, 0, renderScale, 0, 0);

    if (item.kind === 'transition' && item.fromSlideIndex !== undefined) {
      const fromSlide = slides[item.fromSlideIndex];
      await renderSlideTransitionToCanvas(
        ctx,
        fromSlide,
        targetSlide,
        width,
        height,
        item.transitionProgress ?? 0.5,
        preloadedBySlide.get(fromSlide.id),
        preloadedBySlide.get(targetSlide.id),
        state
      );
    } else {
      await renderSlideToCanvas(
        ctx,
        targetSlide,
        width,
        height,
        item.timeSec,
        includeMotion,
        preloadedBySlide.get(targetSlide.id),
        {
          index: item.slideIndex,
          total: slides.length,
          footerText: state.brandKit?.footerText,
          showPageNumbers: state.showPageNumbers,
          showFooterBar: state.showFooterBar,
        },
        state
      );
    }
    ctx.restore();

    const imageData = ctx.getImageData(0, 0, outWidth, outHeight);
    const palette = quantize(imageData.data, maxColors, { format: 'rgb565' });
    const indexed = applyPalette(imageData.data, palette, 'rgb565');
    gif.writeFrame(indexed, outWidth, outHeight, {
      palette,
      delay: Math.max(20, Math.round(item.delayMs)),
      ...(i === 0 ? { repeat } : {}),
    });

    options.onProgress?.(Math.min(99, Math.round(((i + 1) / schedule.length) * 100)));

    if (i % 8 === 7) {
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }
  }

  assertNotAborted(options.signal);
  gif.finish();
  const bytes = gif.bytes();
  options.onProgress?.(100);
  return new Blob([new Uint8Array(bytes)], { type: 'image/gif' });
}
