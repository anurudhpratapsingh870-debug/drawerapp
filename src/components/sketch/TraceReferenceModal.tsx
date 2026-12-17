import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ExcalidrawElement, Point } from '../../types/excalidraw';
import {
  createTraceUnderlayElement,
  freedrawToSvgFragment,
  traceMonochromeContourPaths,
} from '../../utils/traceEngine';
import { IconClose, IconImage, IconLayers, IconSpark, IconUpload } from '../icons/VelumIcons';

interface TraceReferenceModalProps {
  isOpen: boolean;
  viewportCenter: Point;
  strokeColor: string;
  strokeWidth: number;
  onClose: () => void;
  onInsertUnderlay: (el: ExcalidrawElement) => void;
  onInsertVectorStrokes: (elements: ExcalidrawElement[]) => void;
  onOpenAiPhotoToCanvas?: () => void;
}

interface LoadedBitmap {
  dataUrl: string;
  naturalWidth: number;
  naturalHeight: number;
  sampleWidth: number;
  sampleHeight: number;
  luma: Uint8Array;
}

function buildSampleSketchDataUrl(): string {
  const canvas = document.createElement('canvas');
  canvas.width = 420;
  canvas.height = 280;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Left card
  ctx.strokeRect(42, 84, 118, 92);
  // Arrow to diamond
  ctx.beginPath();
  ctx.moveTo(160, 130);
  ctx.lineTo(208, 130);
  ctx.lineTo(196, 120);
  ctx.moveTo(208, 130);
  ctx.lineTo(196, 140);
  ctx.stroke();

  // Decision circle
  ctx.beginPath();
  ctx.arc(262, 130, 44, 0, Math.PI * 2);
  ctx.stroke();

  // Star accent top-right
  ctx.beginPath();
  ctx.arc(360, 130, 28, 0, Math.PI * 2);
  ctx.stroke();
  return canvas.toDataURL('image/png');
}

function sampleImageToBitmap(dataUrl: string): Promise<LoadedBitmap> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const nw = Math.max(16, img.naturalWidth || img.width || 400);
      const nh = Math.max(16, img.naturalHeight || img.height || 300);
      const maxDim = 220;
      const scale = Math.min(1, maxDim / Math.max(nw, nh));
      const sw = Math.max(16, Math.round(nw * scale));
      const sh = Math.max(16, Math.round(nh * scale));

      const canvas = document.createElement('canvas');
      canvas.width = sw;
      canvas.height = sh;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context unavailable'));
        return;
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, sw, sh);
      ctx.drawImage(img, 0, 0, sw, sh);

      const rgba = ctx.getImageData(0, 0, sw, sh).data;
      const luma = new Uint8Array(sw * sh);
      for (let i = 0; i < sw * sh; i++) {
        const idx = i * 4;
        const a = rgba[idx + 3] / 255;
        const r = rgba[idx] * a + 255 * (1 - a);
        const g = rgba[idx + 1] * a + 255 * (1 - a);
        const b = rgba[idx + 2] * a + 255 * (1 - a);
        luma[i] = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
      }

      resolve({
        dataUrl,
        naturalWidth: nw,
        naturalHeight: nh,
        sampleWidth: sw,
        sampleHeight: sh,
        luma,
      });
    };
    img.onerror = () => reject(new Error('Could not decode image'));
    img.src = dataUrl;
  });
}

export function TraceReferenceModal({
  isOpen,
  viewportCenter,
  strokeColor,
  strokeWidth,
  onClose,
  onInsertUnderlay,
  onInsertVectorStrokes,
  onOpenAiPhotoToCanvas,
}: TraceReferenceModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<'underlay' | 'vectorize'>('vectorize');
  const [underlayOpacity, setUnderlayOpacity] = useState(34);
  const [edgeMode, setEdgeMode] = useState<'dark-ink' | 'sobel-edge'>('dark-ink');
  const [threshold, setThreshold] = useState(145);
  const [simplifyEps, setSimplifyEps] = useState(1.3);
  const [bitmap, setBitmap] = useState<LoadedBitmap | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const handleFile = (file: File) => {
    setLoadError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) {
        setLoadError('Could not read image file.');
        return;
      }
      sampleImageToBitmap(result)
        .then(setBitmap)
        .catch(() => setLoadError('Unsupported image format. Please choose PNG, JPG, SVG, or WebP.'));
    };
    reader.readAsDataURL(file);
  };

  const handleLoadSample = () => {
    setLoadError(null);
    const url = buildSampleSketchDataUrl();
    if (!url) return;
    sampleImageToBitmap(url)
      .then(setBitmap)
      .catch(() => setLoadError('Could not initialize sample sketch bitmap.'));
  };

  const previewStrokes = useMemo(() => {
    if (!bitmap || mode !== 'vectorize') return [];
    const targetSpan = 560;
    const scale = targetSpan / Math.max(bitmap.sampleWidth, bitmap.sampleHeight);
    const drawnW = bitmap.sampleWidth * scale;
    const drawnH = bitmap.sampleHeight * scale;
    return traceMonochromeContourPaths(
      bitmap.luma,
      bitmap.sampleWidth,
      bitmap.sampleHeight,
      {
        threshold,
        edgeMode,
        minChainLength: 4,
        simplifyEpsilon: simplifyEps,
        targetScale: scale,
        targetOrigin: {
          x: Math.round(viewportCenter.x - drawnW / 2),
          y: Math.round(viewportCenter.y - drawnH / 2),
        },
        strokeColor,
        strokeWidth: Math.max(1.5, strokeWidth),
        maxStrokes: 140,
      }
    );
  }, [bitmap, mode, threshold, edgeMode, simplifyEps, viewportCenter, strokeColor, strokeWidth]);

  const previewSvg = useMemo(() => {
    if (!bitmap || previewStrokes.length === 0) return '';
    const targetSpan = 560;
    const scale = targetSpan / Math.max(bitmap.sampleWidth, bitmap.sampleHeight);
    const drawnW = Math.round(bitmap.sampleWidth * scale);
    const drawnH = Math.round(bitmap.sampleHeight * scale);
    const originX = Math.round(viewportCenter.x - drawnW / 2);
    const originY = Math.round(viewportCenter.y - drawnH / 2);
    const paths = previewStrokes.map((el) => freedrawToSvgFragment(el, 1)).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${originX - 12} ${originY - 12} ${drawnW + 24} ${drawnH + 24}" class="w-full h-full">${paths}</svg>`;
  }, [bitmap, previewStrokes, viewportCenter]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="trace-reference-title"
      data-testid="trace-reference-modal"
      onPointerDown={onClose}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#0c0e12]/45 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5"
    >
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90dvh] flex flex-col rounded-[16px] bg-[var(--velum-surface)] border border-[var(--velum-border-strong)] shadow-[0_12px_32px_rgba(0,0,0,0.18)] overflow-hidden text-[var(--velum-ink)]"
      >
        <div className="h-12 px-4 border-b border-[var(--velum-border)] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <IconLayers className="w-4 h-4 text-[var(--velum-accent)]" />
            <h2 id="trace-reference-title" className="text-[13.5px] font-semibold">
              Trace Image &amp; Edge Vectorizer
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close Trace Modal"
            onClick={onClose}
            className="w-7 h-7 rounded-[8px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
          >
            <IconClose className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto velum-thin-scroll p-4 space-y-4">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
              e.target.value = '';
            }}
          />

          {/* Dropzone / Loader */}
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-[8px] border border-dashed border-[var(--velum-border-strong)] bg-[var(--velum-surface-muted)]/45">
            <div className="space-y-0.5">
              <div className="text-[12px] font-semibold text-[var(--velum-ink)]">
                {bitmap
                  ? `Loaded ${bitmap.naturalWidth}×${bitmap.naturalHeight}px reference`
                  : 'Upload photo, napkin sketch, or UI screenshot'}
              </div>
              <p className="text-[11px] text-[var(--velum-ink-muted)]">
                Runs 100% locally in your browser — trace by hand or vectorize contours into ink paths.
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="trace-load-sample-btn"
                onClick={handleLoadSample}
                className="h-8 px-2.5 rounded-[8px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent)] text-[11.5px] font-medium cursor-pointer"
              >
                Load Sample
              </button>
              <button
                type="button"
                data-testid="trace-upload-file-btn"
                onClick={() => fileInputRef.current?.click()}
                className="h-8 px-3 rounded-[8px] bg-[var(--velum-ink)] text-[var(--velum-surface)] text-[11.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <IconUpload className="w-3.5 h-3.5" />
                <span>Choose Image</span>
              </button>
            </div>
          </div>

          {loadError && (
            <div className="p-2.5 rounded-[8px] bg-rose-500/10 border border-rose-500/30 text-[11.5px] text-rose-700 dark:text-rose-300">
              {loadError}
            </div>
          )}

          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-[8px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)]">
            <button
              type="button"
              data-testid="trace-mode-vectorize"
              onClick={() => setMode('vectorize')}
              className={`h-8 rounded-[8px] text-[12px] font-medium cursor-pointer transition-colors ${
                mode === 'vectorize'
                  ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] font-semibold shadow-xs'
                  : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
              }`}
            >
              Vectorize Contours → Ink
            </button>
            <button
              type="button"
              data-testid="trace-mode-underlay"
              onClick={() => setMode('underlay')}
              className={`h-8 rounded-[8px] text-[12px] font-medium cursor-pointer transition-colors ${
                mode === 'underlay'
                  ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] font-semibold shadow-xs'
                  : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
              }`}
            >
              Onion-Skin Tracing Sheet
            </button>
          </div>

          {/* Controls & Live Preview */}
          {mode === 'vectorize' ? (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-[8px] bg-[var(--velum-surface-muted)]/45 border border-[var(--velum-border)]">
                <div className="space-y-1">
                  <div className="text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
                    Edge Detection
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      onClick={() => setEdgeMode('dark-ink')}
                      className={`h-7 rounded-[6px] text-[11px] font-medium cursor-pointer ${
                        edgeMode === 'dark-ink'
                          ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                          : 'bg-[var(--velum-surface)] text-[var(--velum-ink-secondary)]'
                      }`}
                    >
                      Dark Lines
                    </button>
                    <button
                      type="button"
                      onClick={() => setEdgeMode('sobel-edge')}
                      className={`h-7 rounded-[6px] text-[11px] font-medium cursor-pointer ${
                        edgeMode === 'sobel-edge'
                          ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                          : 'bg-[var(--velum-surface)] text-[var(--velum-ink-secondary)]'
                      }`}
                    >
                      Photo Edges
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10.5px]">
                    <span className="font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
                      Threshold
                    </span>
                    <span className="font-mono-tabular">{threshold}</span>
                  </div>
                  <input
                    type="range"
                    aria-label="Trace Threshold"
                    min={50}
                    max={220}
                    value={threshold}
                    onChange={(e) => setThreshold(Number(e.target.value))}
                    className="w-full accent-[#2563eb] cursor-pointer"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10.5px]">
                    <span className="font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
                      Simplification
                    </span>
                    <span className="font-mono-tabular">{simplifyEps.toFixed(1)}px</span>
                  </div>
                  <input
                    type="range"
                    aria-label="Contour Simplification"
                    min={0.5}
                    max={4.0}
                    step={0.1}
                    value={simplifyEps}
                    onChange={(e) => setSimplifyEps(Number(e.target.value))}
                    className="w-full accent-[#2563eb] cursor-pointer"
                  />
                </div>
              </div>

              <div className="h-52 rounded-[8px] border border-[var(--velum-border)] bg-white dark:bg-[#111318] flex items-center justify-center overflow-hidden p-3">
                {bitmap ? (
                  previewStrokes.length > 0 ? (
                    <div
                      data-testid="trace-vector-preview"
                      className="w-full h-full flex items-center justify-center"
                      dangerouslySetInnerHTML={{ __html: previewSvg }}
                    />
                  ) : (
                    <div className="text-[11.5px] text-[var(--velum-ink-muted)]">
                      No strokes above threshold — increase Threshold or switch to Photo Edges.
                    </div>
                  )
                ) : (
                  <div className="text-center space-y-1.5 text-[var(--velum-ink-muted)]">
                    <IconImage className="w-6 h-6 mx-auto opacity-50" />
                    <div className="text-[11.5px]">
                      Choose an image or click <strong>Load Sample</strong> to preview vectorized ink paths.
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="p-3 rounded-[8px] bg-[var(--velum-surface-muted)]/45 border border-[var(--velum-border)] space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
                    Tracing Paper Opacity
                  </span>
                  <span className="font-mono-tabular font-semibold">{underlayOpacity}%</span>
                </div>
                <input
                  type="range"
                  aria-label="Underlay Opacity"
                  data-testid="trace-underlay-opacity-slider"
                  min={15}
                  max={90}
                  value={underlayOpacity}
                  onChange={(e) => setUnderlayOpacity(Number(e.target.value))}
                  className="w-full accent-[#2563eb] cursor-pointer"
                />
              </div>

              <div className="h-52 rounded-[8px] border border-[var(--velum-border)] bg-[#FAF7F2] dark:bg-[#111318] flex items-center justify-center overflow-hidden p-3">
                {bitmap ? (
                  <img
                    src={bitmap.dataUrl}
                    alt="Onion-skin tracing preview"
                    className="max-h-full max-w-full object-contain rounded-[6px]"
                    style={{ opacity: underlayOpacity / 100 }}
                  />
                ) : (
                  <div className="text-center space-y-1.5 text-[var(--velum-ink-muted)]">
                    <IconImage className="w-6 h-6 mx-auto opacity-50" />
                    <div className="text-[11.5px]">
                      Places a locked dimmed sheet beneath your strokes so you can trace cleanly by hand.
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="px-4 py-3 border-t border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/40 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div>
            {onOpenAiPhotoToCanvas && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAiPhotoToCanvas();
                }}
                className="h-8 px-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent)] text-[11.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <IconSpark className="w-3.5 h-3.5 text-[var(--velum-accent)]" />
                <span>AI Photo → Shapes</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-8 px-3 rounded-[8px] border border-[var(--velum-border)] text-[12px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer"
            >
              Cancel
            </button>

            {mode === 'vectorize' ? (
              <button
                type="button"
                data-testid="trace-insert-vectors-btn"
                disabled={!bitmap || previewStrokes.length === 0}
                onClick={() => {
                  if (previewStrokes.length === 0) return;
                  onInsertVectorStrokes(previewStrokes);
                  onClose();
                }}
                className="h-8 px-3.5 rounded-[8px] bg-[var(--velum-accent)] hover:opacity-95 disabled:opacity-45 text-[var(--velum-on-accent)] text-[12px] font-semibold cursor-pointer"
              >
                Insert {previewStrokes.length > 0 ? `${previewStrokes.length} Ink Strokes` : 'Vectors'}
              </button>
            ) : (
              <button
                type="button"
                data-testid="trace-insert-underlay-btn"
                disabled={!bitmap}
                onClick={() => {
                  if (!bitmap) return;
                  const underlay = createTraceUnderlayElement({
                    imageDataUrl: bitmap.dataUrl,
                    naturalWidth: bitmap.naturalWidth,
                    naturalHeight: bitmap.naturalHeight,
                    viewportCenter,
                    opacityPct: underlayOpacity,
                  });
                  onInsertUnderlay(underlay);
                  onClose();
                }}
                className="h-8 px-3.5 rounded-[8px] bg-[var(--velum-accent)] hover:opacity-95 disabled:opacity-45 text-[var(--velum-on-accent)] text-[12px] font-semibold cursor-pointer"
              >
                Place Locked Tracing Sheet
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
