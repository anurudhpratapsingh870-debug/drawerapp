import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ExcalidrawElement } from '../types/excalidraw';
import { getNormalizedBounds } from '../utils/excalidrawEngine';
import { SceneThumbnailSVG } from './SceneThumbnailSVG';
import { VelumSelect } from './VelumSelect';
import {
  PrintPaperSize,
  PrintOrientation,
  PrintTilingConfig,
} from '../utils/printTilingEngine';
import {
  IconClose,
  IconCode,
  IconCopy,
  IconDatabase,
  IconDownload,
  IconFrameCard,
  IconVectorCurve,
  VelumPencilLoader,
} from './icons/VelumIcons';
import {
  generateDbml,
  generateDrizzleSchema,
  generatePrismaSchema,
  generateSqlDdl,
  generateTerraformHcl,
  serializeElementsToSchemaDocument,
} from '../utils/schemaEngine';

export interface SmartExportConfig {
  region: 'all' | 'selection' | 'frame';
  frameId?: string;
  scale: 1 | 2 | 3;
  padding: number;
  transparent: boolean;
}

interface SmartExportModalProps {
  isOpen: boolean;
  sceneTitle: string;
  elements: ExcalidrawElement[];
  selectedIds?: string[];
  selectedCount: number;
  canvasBackground?: string;
  theme?: 'light' | 'dark';
  vaultSizeLabel: string;
  onClose: () => void;
  onExportPNG: (cfg: SmartExportConfig) => void;
  onExportJPG?: (cfg: SmartExportConfig) => void;
  onCopyPNG: (cfg: SmartExportConfig) => void;
  onExportSVG: (cfg: SmartExportConfig) => void;
  onCopySVG: (cfg: SmartExportConfig) => void;
  onPrintTiledPoster?: (cfg: SmartExportConfig, tiling: PrintTilingConfig) => void;
  onDownloadTiledHtml?: (cfg: SmartExportConfig, tiling: PrintTilingConfig) => void;
  onExportJSON: () => void;
  onExportCanvasJSON?: () => void;
  onExportDrawioXml?: () => void;
  onExportMermaid?: () => void;
  onCopyMermaid?: () => void;
  onExportMarkdown: () => void;
  onExportDeck: () => void;
  onExportPDF?: () => void;
  onExportPPTX?: () => void;
  onDownloadFullVaultBackup: () => void;
  onImportFullVaultBackup: (file: File) => void;
}

export function SmartExportModal({
  isOpen,
  sceneTitle,
  elements,
  selectedIds = [],
  selectedCount,
  canvasBackground,
  theme = 'light',
  vaultSizeLabel,
  onClose,
  onExportPNG,
  onExportJPG,
  onCopyPNG,
  onExportSVG,
  onCopySVG,
  onPrintTiledPoster,
  onDownloadTiledHtml,
  onExportJSON,
  onExportCanvasJSON,
  onExportDrawioXml,
  onExportMermaid,
  onCopyMermaid,
  onExportMarkdown,
  onExportDeck,
  onExportPDF,
  onExportPPTX,
  onDownloadFullVaultBackup,
  onImportFullVaultBackup,
}: SmartExportModalProps) {
  const frames = elements.filter((e) => !e.isDeleted && e.type === 'frame');
  const [region, setRegion] = useState<'all' | 'selection' | 'frame'>('all');
  const [frameId, setFrameId] = useState<string>(frames[0]?.id || '');
  const [scale, setScale] = useState<1 | 2 | 3>(2);
  const [padding, setPadding] = useState<number>(36);
  const [transparent, setTransparent] = useState<boolean>(false);
  const [paperSize, setPaperSize] = useState<PrintPaperSize>('A4');
  const [orientation, setOrientation] = useState<PrintOrientation>('landscape');
  const [tileCols, setTileCols] = useState<number>(2);
  const [tileRows, setTileRows] = useState<number>(2);
  const backupFileRef = useRef<HTMLInputElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen]);

  const activeFrameId =
    frameId && frames.some((f) => f.id === frameId) ? frameId : frames[0]?.id || '';

  const previewElements = useMemo(() => {
    const visible = elements.filter((e) => !e.isDeleted);
    if (region === 'selection' && selectedIds.length > 0) {
      const set = new Set(selectedIds);
      return visible.filter((e) => set.has(e.id));
    }
    if (region === 'frame' && activeFrameId) {
      const targetFrame = visible.find((e) => e.id === activeFrameId);
      if (targetFrame) {
        const fb = getNormalizedBounds(targetFrame);
        return visible.filter((el) => {
          if (el.id === targetFrame.id) return true;
          const b = getNormalizedBounds(el);
          return (
            b.centerX >= fb.minX &&
            b.centerX <= fb.maxX &&
            b.centerY >= fb.minY &&
            b.centerY <= fb.maxY
          );
        });
      }
    }
    return visible;
  }, [elements, region, selectedIds, activeFrameId]);

  if (!isOpen) return null;

  const cfg: SmartExportConfig = {
    region,
    frameId: region === 'frame' ? activeFrameId : undefined,
    scale,
    padding,
    transparent,
  };

  const paddingPct = Math.round((padding / 96) * 100);
  const resolvedBg = canvasBackground || (theme === 'dark' ? '#0D1017' : '#F7F8FA');

  return (
    <div
      data-testid="smart-export-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Export and Vault Backup"
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[492px] max-h-[90dvh] flex flex-col rounded-[24px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] shadow-[0_12px_32px_rgba(0,0,0,0.18)] text-[#000000] dark:text-[#ffffff] overflow-hidden velum-animate-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Clean Editorial Sans Header */}
        <div className="px-5 sm:px-6 pt-5 pb-4 border-b border-[#e6e6e6] dark:border-[#2a2a2e] flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="w-10 h-10 rounded-full bg-[#f7f7f5] dark:bg-[#1f1f23] border border-[#e6e6e6] dark:border-[#2a2a2e] flex items-center justify-center shrink-0">
              <VelumPencilLoader size={28} label="Export studio pencil loader" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-[17px] font-semibold tracking-[-0.02em] text-[#000000] dark:text-[#ffffff] leading-snug">
                Export &amp; Vault Backup
              </h2>
              <p className="text-[12px] text-[#000000]/65 dark:text-white/65 mt-0.5 truncate">
                {sceneTitle} · 100% local
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Export Modal"
            className="w-9 h-9 -mt-0.5 -mr-1 rounded-full bg-[#f7f7f5] dark:bg-[#1f1f23] flex items-center justify-center text-[#000000] dark:text-[#ffffff] hover:bg-[#e6e6e6] dark:hover:bg-[#2a2a2e] transition-colors shrink-0 cursor-pointer"
          >
            <IconClose size={16} />
          </button>
        </div>

        {/* Scrollable Body (Invisible Scrollbar) */}
        <div className="px-4 sm:px-6 py-4 sm:py-5 space-y-4 sm:space-y-5 overflow-y-auto velum-thin-scroll">
          {/* Live Export Preview Stage */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11.5px]">
              <span className="font-medium text-[var(--velum-ink-secondary)]">Live preview</span>
              <span className="font-mono-tabular text-[11px] text-[var(--velum-ink-muted)]">
                {scale}× · {padding}px pad · {transparent ? 'Transparent' : 'Studio bg'}
              </span>
            </div>
            <div
              data-testid="export-live-preview"
              className="relative h-[168px] w-full rounded-[16px] border border-[var(--velum-border)] overflow-hidden flex items-center justify-center transition-all"
              style={
                transparent
                  ? {
                      backgroundImage:
                        'linear-gradient(45deg, rgba(148,163,184,0.18) 25%, transparent 25%), linear-gradient(-45deg, rgba(148,163,184,0.18) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(148,163,184,0.18) 75%), linear-gradient(-45deg, transparent 75%, rgba(148,163,184,0.18) 75%)',
                      backgroundSize: '16px 16px',
                      backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                      padding: `${Math.round(padding * 0.25)}px`,
                    }
                  : {
                      backgroundColor: resolvedBg,
                      padding: `${Math.round(padding * 0.25)}px`,
                    }
              }
            >
              <SceneThumbnailSVG
                elements={previewElements}
                backgroundColor={transparent ? 'transparent' : resolvedBg}
                theme={theme}
                staticPreview
                className="w-full h-full rounded-[6px]"
              />
            </div>
          </div>

          {/* Export Region Segmented Track */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-[var(--velum-ink-secondary)]">
                Export region
              </span>
              <span className="text-[11px] font-mono-tabular text-[var(--velum-ink-muted)]">
                {region === 'all'
                  ? `${elements.filter((e) => !e.isDeleted).length} elements`
                  : region === 'selection'
                  ? `${selectedCount} selected`
                  : `${frames.length} slide frames`}
              </span>
            </div>

            <div
              role="tablist"
              aria-label="Export region"
              className="grid grid-cols-3 gap-1 p-1 rounded-[8px] bg-[var(--velum-segment-track)]/90"
            >
              {(
                [
                  { id: 'all', label: 'Full board' },
                  { id: 'selection', label: `Selection (${selectedCount})` },
                  { id: 'frame', label: `Frame (${frames.length})` },
                ] as const
              ).map((opt) => {
                const disabled =
                  (opt.id === 'selection' && selectedCount === 0) ||
                  (opt.id === 'frame' && frames.length === 0);
                const active = region === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    disabled={disabled}
                    onClick={() => setRegion(opt.id)}
                    className={`h-8 px-1.5 sm:px-2.5 rounded-[8px] text-[11.5px] sm:text-[12px] font-medium transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer truncate ${
                      active
                        ? 'bg-[var(--velum-segment-active)] text-[var(--velum-ink)] shadow-[var(--velum-shadow-xs)] font-semibold'
                        : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {/* Custom Aesthetic Frame Dropdown (portal-rendered, never clips) */}
            {region === 'frame' && frames.length > 0 && (
              <div className="pt-0.5">
                <VelumSelect
                  ariaLabel="Choose frame to export"
                  value={activeFrameId}
                  onChange={setFrameId}
                  options={frames.map((f, i) => ({
                    value: f.id,
                    label: f.frameName || `Slide Frame ${i + 1}`,
                    meta: `${Math.round(Math.abs(f.width))} × ${Math.round(Math.abs(f.height))}`,
                    icon: <IconFrameCard size={14} />,
                  }))}
                />
              </div>
            )}
          </div>

          {/* Resolution, Padding & Transparent Toggle */}
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_1.15fr_auto] gap-3.5 sm:gap-4 items-end">
            <div className="space-y-1.5">
              <div className="text-[12px] font-medium text-[var(--velum-ink-secondary)]">Scale</div>
              <div className="grid grid-cols-3 gap-0.5 p-0.5 rounded-[8px] bg-[var(--velum-segment-track)]/90">
                {([1, 2, 3] as const).map((s) => {
                  const active = scale === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setScale(s)}
                      className={`h-7 rounded-[8px] text-[12px] font-mono-tabular transition-all cursor-pointer ${
                        active
                          ? 'bg-[var(--velum-segment-active)] text-[var(--velum-accent)] font-semibold shadow-[var(--velum-shadow-xs)]'
                          : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] font-medium'
                      }`}
                    >
                      {s === 2 ? '2× HD' : `${s}×`}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2 pb-1">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-medium text-[var(--velum-ink-secondary)]">Padding</span>
                <span className="font-mono-tabular text-[11.5px] text-[var(--velum-ink-muted)]">
                  {padding}px
                </span>
              </div>
              <input
                type="range"
                aria-label="Export padding"
                min={0}
                max={96}
                step={4}
                value={padding}
                onChange={(e) => setPadding(Number(e.target.value))}
                className="velum-slider"
                style={{
                  background: `linear-gradient(to right, var(--velum-accent) 0%, var(--velum-accent) ${paddingPct}%, var(--velum-border-strong) ${paddingPct}%, var(--velum-border-strong) 100%)`,
                }}
              />
            </div>

            <div className="flex items-center justify-between sm:flex-col sm:items-end gap-2 pb-0.5">
              <span className="text-[12px] font-medium text-[var(--velum-ink-secondary)] whitespace-nowrap">
                Transparent
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={transparent}
                aria-label="Transparent background"
                onClick={() => setTransparent((v) => !v)}
                className={`relative inline-flex h-[22px] w-[38px] items-center rounded-full transition-colors cursor-pointer shrink-0 ${
                  transparent ? 'bg-[var(--velum-accent)]' : 'bg-[var(--velum-border-strong)]'
                }`}
              >
                <span
                  className={`inline-block h-[16px] w-[16px] rounded-full bg-white shadow-xs transition-transform duration-150 ${
                    transparent ? 'translate-x-[19px]' : 'translate-x-[3px]'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Primary & Secondary Image / Vector Actions */}
          <div className="space-y-2 pt-0.5">
            <div className="grid grid-cols-1 sm:grid-cols-[1.25fr_1fr] gap-2">
              <button
                type="button"
                onClick={() => onExportPNG(cfg)}
                className="h-10 px-4 rounded-[8px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[13px] font-semibold inline-flex items-center justify-center gap-2 shadow-[var(--velum-shadow-xs)] transition-colors cursor-pointer whitespace-nowrap"
              >
                <IconDownload size={16} />
                <span>Download PNG ({scale}×)</span>
              </button>
              <button
                type="button"
                onClick={() => onCopyPNG(cfg)}
                className="h-10 px-3.5 rounded-[8px] bg-[var(--velum-surface-muted)]/90 hover:bg-[var(--velum-border)]/75 text-[var(--velum-ink)] text-[12.5px] font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <IconCopy size={14} className="text-[var(--velum-ink-secondary)]" />
                <span>Copy PNG</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {onExportJPG && (
                <button
                  type="button"
                  data-testid="export-jpg-btn"
                  onClick={() => onExportJPG(cfg)}
                  className="h-9 px-2.5 rounded-[8px] border border-[var(--velum-border)] hover:border-[var(--velum-border-strong)] hover:bg-[var(--velum-surface-muted)]/60 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] text-[12px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <IconDownload size={13} className="opacity-75 shrink-0" />
                  <span>JPG ({scale}×)</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onExportSVG(cfg)}
                className="h-9 px-2.5 rounded-[8px] border border-[var(--velum-border)] hover:border-[var(--velum-border-strong)] hover:bg-[var(--velum-surface-muted)]/60 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] text-[12px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <IconVectorCurve size={14} className="opacity-75 shrink-0" />
                <span>SVG</span>
              </button>
              <button
                type="button"
                onClick={() => onCopySVG(cfg)}
                className="h-9 px-2.5 rounded-[8px] border border-[var(--velum-border)] hover:border-[var(--velum-border-strong)] hover:bg-[var(--velum-surface-muted)]/60 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] text-[12px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <IconCode size={14} className="opacity-75 shrink-0" />
                <span>Copy SVG</span>
              </button>
            </div>
          </div>

          {/* Multi-Page Poster Print Tiling */}
          {(onPrintTiledPoster || onDownloadTiledHtml) && (
            <div className="rounded-[16px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/45 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11.5px] font-semibold text-[var(--velum-ink)]">
                  Multi-Page Poster Print Tiling
                </span>
                <span className="text-[10.5px] font-mono-tabular text-[var(--velum-ink-muted)]">
                  {tileCols}×{tileRows} ({tileCols * tileRows} sheets)
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                <select
                  aria-label="Print paper size"
                  value={paperSize}
                  onChange={(e) => setPaperSize(e.target.value as PrintPaperSize)}
                  className="h-8 px-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[11.5px] text-[var(--velum-ink)]"
                >
                  <option value="A4">A4</option>
                  <option value="Letter">Letter</option>
                </select>
                <select
                  aria-label="Print orientation"
                  value={orientation}
                  onChange={(e) => setOrientation(e.target.value as PrintOrientation)}
                  className="h-8 px-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[11.5px] text-[var(--velum-ink)]"
                >
                  <option value="landscape">Landscape</option>
                  <option value="portrait">Portrait</option>
                </select>
                <select
                  aria-label="Poster columns"
                  value={tileCols}
                  onChange={(e) => setTileCols(Number(e.target.value))}
                  className="h-8 px-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[11.5px] text-[var(--velum-ink)]"
                >
                  {[1, 2, 3, 4].map((n) => (
                    <option key={n} value={n}>{n} Col{n > 1 ? 's' : ''}</option>
                  ))}
                </select>
                <select
                  aria-label="Poster rows"
                  value={tileRows}
                  onChange={(e) => setTileRows(Number(e.target.value))}
                  className="h-8 px-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[11.5px] text-[var(--velum-ink)]"
                >
                  {[1, 2, 3, 4].map((n) => (
                    <option key={n} value={n}>{n} Row{n > 1 ? 's' : ''}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {onPrintTiledPoster && (
                  <button
                    type="button"
                    data-testid="print-tiled-poster-btn"
                    onClick={() =>
                      onPrintTiledPoster(cfg, {
                        paperSize,
                        orientation,
                        cols: tileCols,
                        rows: tileRows,
                        overlapMm: 8,
                        showCropMarks: true,
                      })
                    }
                    className="h-8 rounded-[8px] bg-[#000000] dark:bg-[#ffffff] text-[#ffffff] dark:text-[#000000] text-[11.5px] font-semibold cursor-pointer hover:opacity-90 transition-opacity"
                  >
                    Print Poster Grid
                  </button>
                )}
                {onDownloadTiledHtml && (
                  <button
                    type="button"
                    data-testid="download-tiled-html-btn"
                    onClick={() =>
                      onDownloadTiledHtml(cfg, {
                        paperSize,
                        orientation,
                        cols: tileCols,
                        rows: tileRows,
                        overlapMm: 8,
                        showCropMarks: true,
                      })
                    }
                    className="h-8 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[11.5px] font-medium text-[var(--velum-ink)] cursor-pointer hover:border-[var(--velum-border-strong)] transition-colors"
                  >
                    Save Printable Sheets
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Quiet Document Format Links */}
          <div className="pt-3 border-t border-[var(--velum-border)]/80 flex flex-wrap items-center justify-between gap-1.5">
            <span className="text-[11.5px] font-medium text-[var(--velum-ink-muted)]">
              Document formats
            </span>
            <div className="flex flex-wrap items-center gap-1">
              {onExportCanvasJSON && (
                <button
                  type="button"
                  data-testid="export-canvas-json-btn"
                  onClick={onExportCanvasJSON}
                  className="h-7 px-2.5 rounded-[8px] text-[11.5px] font-semibold text-[var(--velum-accent)] bg-[var(--velum-accent-soft)] hover:brightness-95 transition-all cursor-pointer"
                >
                  .canvas.json
                </button>
              )}
              <button
                type="button"
                onClick={onExportJSON}
                className="h-7 px-2.5 rounded-[8px] text-[11.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] transition-colors cursor-pointer"
              >
                .excalidraw
              </button>
              {onExportDrawioXml && (
                <button
                  type="button"
                  data-testid="export-drawio-btn"
                  onClick={onExportDrawioXml}
                  className="h-7 px-3 rounded-[50px] text-[11.5px] font-medium text-[#000000] dark:text-[#ffffff] bg-[#f7f7f5] dark:bg-[#1b1b1f] border border-[#e6e6e6] dark:border-[#27272a] hover:bg-[#e6e6e6]/70 dark:hover:bg-[#27272a] transition-colors cursor-pointer"
                >
                  .drawio XML
                </button>
              )}
              {onExportMermaid && (
                <button
                  type="button"
                  data-testid="export-mermaid-btn"
                  onClick={onExportMermaid}
                  className="h-7 px-3 rounded-[50px] text-[11.5px] font-medium text-[#000000] dark:text-[#ffffff] bg-[#c8e6cd]/60 dark:bg-emerald-500/15 border border-[#e6e6e6] dark:border-[#27272a] hover:bg-[#c8e6cd] transition-colors cursor-pointer"
                >
                  Mermaid .mmd
                </button>
              )}
              {onCopyMermaid && (
                <button
                  type="button"
                  data-testid="copy-mermaid-btn"
                  onClick={onCopyMermaid}
                  className="h-7 px-3 rounded-[50px] text-[11.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] transition-colors cursor-pointer"
                >
                  Copy Mermaid
                </button>
              )}
              <button
                type="button"
                data-testid="export-sql-btn"
                onClick={() => {
                  const doc = serializeElementsToSchemaDocument(elements);
                  const sql = generateSqlDdl(doc, 'postgresql');
                  const blob = new Blob([sql], { type: 'text/sql' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `${sceneTitle || 'schema'}.sql`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="h-7 px-3 rounded-[50px] text-[11.5px] font-medium text-[#000000] dark:text-[#ffffff] bg-[#f7f7f5] dark:bg-[#1b1b1f] border border-[#e6e6e6] dark:border-[#27272a] hover:bg-[#e6e6e6]/70 dark:hover:bg-[#27272a] transition-colors cursor-pointer"
              >
                SQL DDL .sql
              </button>
              <button
                type="button"
                data-testid="export-prisma-btn"
                onClick={() => {
                  const doc = serializeElementsToSchemaDocument(elements);
                  const prisma = generatePrismaSchema(doc);
                  const blob = new Blob([prisma], { type: 'text/plain' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `${sceneTitle || 'schema'}.prisma`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="h-7 px-3 rounded-[50px] text-[11.5px] font-medium text-[#000000] dark:text-[#ffffff] bg-[#f7f7f5] dark:bg-[#1b1b1f] border border-[#e6e6e6] dark:border-[#27272a] hover:bg-[#e6e6e6]/70 dark:hover:bg-[#27272a] transition-colors cursor-pointer"
              >
                Prisma .prisma
              </button>
              <button
                type="button"
                data-testid="export-dbml-btn"
                onClick={() => {
                  const doc = serializeElementsToSchemaDocument(elements);
                  const dbml = generateDbml(doc);
                  const blob = new Blob([dbml], { type: 'text/plain' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `${sceneTitle || 'schema'}.dbml`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="h-7 px-2.5 rounded-[8px] text-[11.5px] font-semibold text-violet-700 dark:text-violet-300 bg-violet-500/12 hover:bg-violet-500/20 transition-colors cursor-pointer"
              >
                DBML .dbml
              </button>
              <button
                type="button"
                data-testid="export-drizzle-btn"
                onClick={() => {
                  const doc = serializeElementsToSchemaDocument(elements);
                  const drizzle = generateDrizzleSchema(doc, 'postgresql');
                  const blob = new Blob([drizzle], { type: 'text/typescript' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `${sceneTitle || 'schema'}.drizzle.ts`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="h-7 px-2.5 rounded-[8px] text-[11.5px] font-semibold text-teal-700 dark:text-teal-300 bg-teal-500/12 hover:bg-teal-500/20 transition-colors cursor-pointer"
              >
                Drizzle .ts
              </button>
              <button
                type="button"
                data-testid="export-terraform-btn"
                onClick={() => {
                  const tf = generateTerraformHcl(elements, sceneTitle || 'System Architecture');
                  const blob = new Blob([tf], { type: 'text/plain' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `${(sceneTitle || 'infra').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.tf`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="h-7 px-2.5 rounded-[8px] text-[11.5px] font-semibold text-purple-700 dark:text-purple-300 bg-purple-500/12 hover:bg-purple-500/20 transition-colors cursor-pointer"
              >
                Terraform .tf
              </button>
              <button
                type="button"
                onClick={onExportMarkdown}
                className="h-7 px-2.5 rounded-[8px] text-[11.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] transition-colors cursor-pointer"
              >
                Markdown
              </button>
              {onExportPDF && (
                <button
                  type="button"
                  data-testid="export-pdf-btn"
                  onClick={onExportPDF}
                  className="h-7 px-2.5 rounded-[8px] text-[11.5px] font-semibold text-rose-600 dark:text-rose-400 bg-rose-500/10 hover:bg-rose-500/15 transition-colors cursor-pointer"
                >
                  PDF Slides
                </button>
              )}
              {onExportPPTX && (
                <button
                  type="button"
                  data-testid="export-pptx-btn"
                  onClick={onExportPPTX}
                  className="h-7 px-2.5 rounded-[8px] text-[11.5px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-500/12 hover:bg-amber-500/20 transition-colors cursor-pointer"
                >
                  PowerPoint .pptx
                </button>
              )}
              <button
                type="button"
                onClick={onExportDeck}
                className="h-7 px-2.5 rounded-[8px] text-[11.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] transition-colors cursor-pointer"
              >
                Slide deck HTML
              </button>
            </div>
          </div>
        </div>

        {/* Seamless Unboxed Offline Vault Footer */}
        <div className="px-4 sm:px-6 py-3.5 bg-[var(--velum-surface-muted)]/55 border-t border-[var(--velum-border)]/80 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-7 h-7 rounded-[8px] bg-[var(--velum-surface)]/90 border border-[var(--velum-border)] flex items-center justify-center text-[var(--velum-ink-secondary)] shrink-0">
              <IconDatabase size={14} />
            </span>
            <div className="min-w-0">
              <div className="text-[12px] font-semibold text-[var(--velum-ink)] leading-tight">
                Offline Vault
              </div>
              <div className="text-[11px] font-mono-tabular text-[var(--velum-ink-muted)]">
                Local storage · {vaultSizeLabel}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onDownloadFullVaultBackup}
              className="h-7.5 px-3 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)]/90 hover:border-[var(--velum-accent)] hover:text-[var(--velum-accent)] text-[11.5px] font-medium text-[var(--velum-ink)] transition-colors cursor-pointer whitespace-nowrap"
            >
              Backup .velum.json
            </button>
            <button
              type="button"
              onClick={() => backupFileRef.current?.click()}
              className="h-7.5 px-2.5 rounded-[8px] text-[11.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface)]/80 transition-colors cursor-pointer"
            >
              Restore
            </button>
            <input
              ref={backupFileRef}
              type="file"
              accept=".json,.velum.json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportFullVaultBackup(file);
                e.target.value = '';
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
