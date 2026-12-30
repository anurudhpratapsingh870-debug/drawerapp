import React, { useRef, useState } from 'react';
import {
  FileCode,
  FileSpreadsheet,
  FileText,
  Film,
  Globe,
  Presentation,
  Printer,
  Shapes,
  Sparkles,
} from 'lucide-react';
import {
  exportDeckToScrollMicrositeHtml,
  parseDocxBytesToSlides,
  parseSvgToDeckElements,
} from '../../utils/deckImportExportPlus';
import type { SceneDocument } from '../../types/excalidraw';
import {
  type DeckCanvasElement,
  type DeckSlide,
  type DeckState,
  createDeckCanvasElement,
  exportDeckToMarkdownHandout,
  exportDeckToPptxBytes,
  exportDeckToStandaloneHtml,
} from '../../utils/deckEngine';
import { type SlideScope } from '../../utils/deckPages';
import { exportDeckToGifBlob } from '../../utils/deckGifExporter';
import {
  type ParsedXlsxWorkbook,
  parseXlsxBytesToTables,
  xlsxSheetToChartData,
} from '../../utils/deckXlsxImport';
import { buildVectorPrintPdfHtml } from '../../utils/deckPrintPdf';
import { auditDeckAccessibility, exportDeckAccessibleMarkdown } from '../../utils/deckA11yAudit';
import { DeckPagePicker } from './DeckPagePicker';
import { DeckScaledSlideThumb } from './DeckScaledSlideThumb';
import {
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  EmptyState,
  ErrorState,
  Skeleton,
} from '@/src/components/ui';
import { StudioSegmentedControl } from '../ui/StudioSegmentedControl';
import { IconClose, IconDownload } from '../icons/VelumIcons';

function triggerDownload(filename: string, content: BlobPart, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export type DeckPptxImportState =
  | null
  | { phase: 'loading'; name?: string }
  | { phase: 'error'; name?: string; message: string }
  | { phase: 'ready'; name: string; deck: DeckState };

export interface DeckExportModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  fileTab: 'import' | 'export';
  onFileTabChange: (tab: 'import' | 'export') => void;
  sceneTitle: string;
  deckState: DeckState;
  exportState: DeckState;
  exportPages: { slides: DeckSlide[]; error: string | null };
  importPages: { slides: DeckSlide[]; error: string | null };
  exportScope: SlideScope;
  exportRange: string;
  importScope: SlideScope;
  importRange: string;
  onExportScope: (scope: SlideScope) => void;
  onExportRange: (range: string) => void;
  onImportScope: (scope: SlideScope) => void;
  onImportRange: (range: string) => void;
  canvasWidth: number;
  canvasHeight: number;
  activeFormatLabel: string;
  allScenes: SceneDocument[];
  transparentPng: boolean;
  onTransparentPngChange: (next: boolean) => void;
  exportBusyLabel: string | null;
  exportIssue: { message: string; retry: () => void } | null;
  onClearExportIssue: () => void;
  videoExportPct: number | null;
  visualPdfPct: number | null;
  onExportImages: (format: 'png' | 'jpeg' | 'svg', scale?: number) => Promise<void>;
  onExportWebm: () => Promise<void>;
  onExportVisualPdf: () => Promise<void>;
  onPrintPages: (pages: DeckSlide[]) => void;
  pptx: DeckPptxImportState;
  replaceDeck: boolean;
  onReplaceDeckChange: (next: boolean) => void;
  onImportPptxFile: (file: File) => Promise<void>;
  onApplyPptxImport: () => void;
  mdImportDraft: string;
  onMdImportDraftChange: (text: string) => void;
  onImportMarkdown: (md: string) => void;
  onInsertXlsxElement: (el: DeckCanvasElement, label: string) => void;
  onInsertDocxSlides?: (slides: DeckSlide[], label: string) => void;
  onInsertSvgElements?: (elements: DeckCanvasElement[], label: string) => void;
  onNotify: (msg: string) => void;
  onCloseFocusReturn: () => void;
}

export function DeckExportModal({
  open,
  onOpenChange,
  fileTab,
  onFileTabChange,
  sceneTitle,
  deckState,
  exportState,
  exportPages,
  importPages,
  exportScope,
  exportRange,
  importScope,
  importRange,
  onExportScope,
  onExportRange,
  onImportScope,
  onImportRange,
  canvasWidth,
  canvasHeight,
  activeFormatLabel,
  allScenes,
  transparentPng,
  onTransparentPngChange,
  exportBusyLabel,
  exportIssue,
  onClearExportIssue,
  videoExportPct,
  visualPdfPct,
  onExportImages,
  onExportWebm,
  onExportVisualPdf,
  onPrintPages,
  pptx,
  replaceDeck,
  onReplaceDeckChange,
  onImportPptxFile,
  onApplyPptxImport,
  mdImportDraft,
  onMdImportDraftChange,
  onImportMarkdown,
  onInsertXlsxElement,
  onInsertDocxSlides,
  onInsertSvgElements,
  onNotify,
  onCloseFocusReturn,
}: DeckExportModalProps) {
  const pptxInputRef = useRef<HTMLInputElement>(null);
  const xlsxInputRef = useRef<HTMLInputElement>(null);
  const docxInputRef = useRef<HTMLInputElement>(null);
  const svgInputRef = useRef<HTMLInputElement>(null);
  const focusImportErrorRef = useRef<HTMLDivElement>(null);

  const [gifExportPct, setGifExportPct] = useState<number | null>(null);
  const [gifError, setGifError] = useState<string | null>(null);
  const [xlsxWorkbook, setXlsxWorkbook] = useState<{
    name: string;
    workbook: ParsedXlsxWorkbook;
  } | null>(null);
  const [xlsxError, setXlsxError] = useState<string | null>(null);
  const [importWarnings, setImportWarnings] = useState<string[]>([]);
  const [extraImportError, setExtraImportError] = useState<string | null>(null);
  const [printCropMarks, setPrintCropMarks] = useState(false);
  const [printIncludeNotes, setPrintIncludeNotes] = useState(true);

  const exporting =
    Boolean(exportBusyLabel) ||
    videoExportPct !== null ||
    visualPdfPct !== null ||
    gifExportPct !== null;

  const slug =
    sceneTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'calque-deck';

  const handleExportGif = async () => {
    setGifError(null);
    setGifExportPct(5);
    try {
      const blob = await exportDeckToGifBlob(exportState, {
        fps: 8,
        maxWidth: 640,
        onProgress: (pct) => setGifExportPct(Math.max(5, Math.min(100, Math.round(pct)))),
      });
      triggerDownload(`${slug}.gif`, blob, 'image/gif');
      onNotify('Exported animated GIF');
    } catch (err) {
      setGifError(err instanceof Error ? err.message : 'GIF export failed.');
    } finally {
      window.setTimeout(() => setGifExportPct(null), 500);
    }
  };

  const handleXlsxFile = async (file: File) => {
    setXlsxError(null);
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      const workbook = parseXlsxBytesToTables(buf);
      if (!workbook.sheets.length) {
        throw new Error('No worksheets with readable rows were found in this file.');
      }
      setXlsxWorkbook({ name: file.name, workbook });
      onNotify(`Loaded ${workbook.sheets.length} sheet${workbook.sheets.length === 1 ? '' : 's'} from ${file.name}`);
    } catch (err) {
      setXlsxError(err instanceof Error ? err.message : 'Could not parse spreadsheet file.');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        hideCloseButton
        size="md"
        aria-labelledby="deck-export-title"
        data-testid="deck-export-modal"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onCloseFocusReturn();
        }}
        className="max-w-lg rounded-[12px] p-0 max-h-[85vh] bg-[var(--velum-surface)] border border-[var(--velum-border-strong)] shadow-[var(--shadow-l3)]"
      >
        <div className="px-5 py-3.5 border-b border-[var(--velum-border)] flex items-center justify-between shrink-0">
          <DialogTitle id="deck-export-title" className="text-[14px] font-semibold">
            Presentation files
          </DialogTitle>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close presentation files"
            className="calque-icon-btn"
          >
            <IconClose size={14} />
          </button>
        </div>

        <div className="shrink-0 px-5 pt-4">
          <StudioSegmentedControl
            ariaLabel="File action"
            value={fileTab}
            onChange={onFileTabChange}
            options={[
              { id: 'import', label: 'Import' },
              { id: 'export', label: 'Export' },
            ]}
          />
        </div>

        <div
          key={fileTab}
          className="p-5 space-y-2 text-[13px] overflow-y-auto velum-thin-scroll"
        >
          {fileTab === 'export' ? (
            <>
              <DeckPagePicker
                action="Export"
                scope={exportScope}
                range={exportRange}
                total={deckState.slides.length}
                count={exportPages.slides.length}
                error={exportPages.error || ''}
                onScope={(scope) => {
                  onExportScope(scope);
                  onClearExportIssue();
                }}
                onRange={(range) => {
                  onExportRange(range);
                  onClearExportIssue();
                }}
              />
              {exportScope === 'all' && deckState.slides.some((sl) => sl.hidden) && (
                <p className="text-[12px] text-[var(--velum-ink-muted)]">
                  All skips hidden pages. Choose a range to include them.
                </p>
              )}
              {exportIssue && (
                <ErrorState
                  compact
                  title="Download failed"
                  message={exportIssue.message}
                  onRetry={exportIssue.retry}
                />
              )}
              {gifError && (
                <ErrorState
                  compact
                  title="GIF export failed"
                  message={gifError}
                  onRetry={() => void handleExportGif()}
                />
              )}
              {exportBusyLabel && (
                <p role="status" className="tabular-nums text-[12px]">
                  {exportBusyLabel}
                </p>
              )}

              <fieldset
                className="min-w-0 space-y-2 disabled:opacity-60"
                disabled={Boolean(exportPages.error) || exporting}
                aria-busy={exporting}
              >
                <div className="pb-2.5 mb-1 border-b border-[var(--velum-border)] space-y-2">
                  <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] tabular-nums">
                    <span>
                      {exportPages.slides.length > 1
                        ? 'Images (ZIP), GIF and video'
                        : 'Images, GIF and video'}
                    </span>
                    <span>
                      {canvasWidth}×{canvasHeight}
                    </span>
                  </div>
                  <label className="inline-flex items-center gap-2 text-[12px] text-[var(--velum-ink-secondary)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={transparentPng}
                      onChange={(e) => onTransparentPngChange(e.target.checked)}
                      className="accent-[var(--velum-accent-brand)]"
                    />
                    <span>Transparent background (PNG)</span>
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    <button
                      type="button"
                      data-testid="deck-export-png-1x"
                      disabled={Boolean(exportBusyLabel)}
                      onClick={() => void onExportImages('png', 1)}
                      className="calque-btn-secondary !rounded-md !shadow-none !min-h-11 sm:!min-h-9 !h-8 !px-2 justify-center !text-[13px] disabled:opacity-50"
                    >
                      PNG 1×
                    </button>
                    <button
                      type="button"
                      data-testid="deck-export-png-2x"
                      disabled={Boolean(exportBusyLabel)}
                      onClick={() => void onExportImages('png', 2)}
                      className="calque-btn-secondary !rounded-md !shadow-none !min-h-11 sm:!min-h-9 !h-8 !px-2 justify-center !text-[13px] disabled:opacity-50"
                    >
                      PNG 2×
                    </button>
                    <button
                      type="button"
                      data-testid="deck-export-jpg-2x"
                      disabled={Boolean(exportBusyLabel)}
                      onClick={() => void onExportImages('jpeg', 2)}
                      className="calque-btn-secondary !rounded-md !shadow-none !min-h-11 sm:!min-h-9 !h-8 !px-2 justify-center !text-[13px] disabled:opacity-50"
                    >
                      JPG 2×
                    </button>
                    <button
                      type="button"
                      data-testid="deck-export-svg-btn"
                      onClick={() => void onExportImages('svg')}
                      className="calque-btn-secondary !rounded-md !shadow-none !min-h-11 sm:!min-h-9 !h-8 !px-2 justify-center !text-[13px]"
                    >
                      SVG
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      data-testid="deck-export-gif-btn"
                      disabled={gifExportPct !== null}
                      onClick={() => void handleExportGif()}
                      className="calque-btn-secondary !rounded-md !shadow-none !min-h-11 sm:!min-h-9 w-full !h-9 !px-3 justify-between font-medium disabled:opacity-65"
                    >
                      <span className="truncate">
                        {gifExportPct !== null
                          ? `Encoding GIF… ${gifExportPct}%`
                          : 'Animated GIF (.gif)'}
                      </span>
                      <Sparkles size={14} />
                    </button>
                    <button
                      type="button"
                      data-testid="deck-export-webm-btn"
                      disabled={videoExportPct !== null}
                      onClick={() => void onExportWebm()}
                      className="calque-btn-secondary !rounded-md !shadow-none !min-h-11 sm:!min-h-9 w-full !h-9 !px-3 justify-between font-medium disabled:opacity-65"
                    >
                      <span className="truncate">
                        {videoExportPct !== null
                          ? `Rendering… ${videoExportPct}%`
                          : 'Video (.webm)'}
                      </span>
                      <Film size={14} />
                    </button>
                  </div>
                  {(videoExportPct !== null || gifExportPct !== null) && (
                    <div className="h-1.5 w-full rounded-full bg-[var(--velum-surface-muted)] overflow-hidden">
                      <div
                        className="h-full bg-[var(--velum-accent-brand)] transition-all duration-150"
                        style={{ width: `${gifExportPct ?? videoExportPct ?? 0}%` }}
                      />
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  data-testid="deck-export-pptx-btn"
                  onClick={() => {
                    const bytes = exportDeckToPptxBytes(sceneTitle, exportState, allScenes);
                    const copy = new Uint8Array(bytes.byteLength);
                    copy.set(bytes);
                    triggerDownload(
                      `${slug}.pptx`,
                      copy.buffer,
                      'application/vnd.openxmlformats-officedocument.presentationml.presentation'
                    );
                    onNotify('Downloaded PowerPoint presentation');
                  }}
                  className="calque-btn-secondary !rounded-md !shadow-none !min-h-11 sm:!min-h-9 w-full !h-10 !px-4 justify-between"
                >
                  <span className="flex items-center gap-2">
                    <Presentation size={16} className="text-[var(--velum-ink-secondary)]" />
                    PowerPoint (.pptx)
                  </span>
                  <IconDownload size={14} />
                </button>
                <p className="text-xs text-[var(--velum-ink-secondary)]">
                  Exports native editable PowerPoint tables, charts, text, and shapes. Complex motion effects may differ.
                </p>

                <button
                  type="button"
                  data-testid="deck-export-html-btn"
                  onClick={() => {
                    const html = exportDeckToStandaloneHtml(sceneTitle, exportState, allScenes);
                    triggerDownload(`${slug}.html`, html, 'text/html;charset=utf-8');
                    onNotify('Downloaded standalone interactive HTML deck');
                  }}
                  className="calque-btn-secondary !rounded-md !shadow-none !min-h-11 sm:!min-h-9 w-full !h-10 !px-4 justify-between"
                >
                  <span className="flex items-center gap-2">
                    <FileCode size={16} className="text-[var(--velum-ink-secondary)]" />
                    Interactive HTML (Slides)
                  </span>
                  <IconDownload size={14} />
                </button>

                <button
                  type="button"
                  data-testid="deck-export-microsite-btn"
                  onClick={() => {
                    const html = exportDeckToScrollMicrositeHtml(sceneTitle, exportState, allScenes);
                    triggerDownload(`${slug}-microsite.html`, html, 'text/html;charset=utf-8');
                    onNotify('Published scrollable HTML microsite');
                  }}
                  className="calque-btn-secondary !rounded-md !shadow-none !min-h-11 sm:!min-h-9 w-full !h-10 !px-4 justify-between"
                >
                  <span className="flex items-center gap-2">
                    <Globe size={16} className="text-[var(--velum-ink-secondary)]" />
                    Scrollable Microsite (.html)
                  </span>
                  <IconDownload size={14} />
                </button>

                <button
                  type="button"
                  data-testid="deck-export-pdf-btn"
                  disabled={visualPdfPct !== null}
                  onClick={() => void onExportVisualPdf()}
                  className="calque-btn-secondary !rounded-md !shadow-none !min-h-11 sm:!min-h-9 w-full !h-10 !px-4 justify-between font-semibold disabled:opacity-60"
                >
                  <span>
                    {visualPdfPct !== null
                      ? `Rendering PDF pages… ${visualPdfPct}%`
                      : `PDF (${activeFormatLabel})`}
                  </span>
                  <IconDownload size={14} />
                </button>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-testid="deck-print-pdf-btn"
                    onClick={() => {
                      onOpenChange(false);
                      onPrintPages(exportPages.slides);
                    }}
                    className="calque-btn-secondary !rounded-md !shadow-none !min-h-11 sm:!min-h-9 !h-9 !px-3 justify-between !text-[13px]"
                  >
                    <span className="flex items-center gap-2">
                      <Printer size={16} className="text-[var(--velum-ink-secondary)]" />
                      Print slides
                    </span>
                    <IconDownload size={13} />
                  </button>

                  <button
                    type="button"
                    data-testid="deck-export-md-btn"
                    onClick={() => {
                      const md = exportDeckToMarkdownHandout(sceneTitle, exportState);
                      triggerDownload(`${slug}-handout.md`, md, 'text/markdown;charset=utf-8');
                      onNotify('Downloaded Markdown Handout');
                    }}
                    className="calque-btn-secondary !rounded-md !shadow-none !min-h-11 sm:!min-h-9 !h-9 !px-3 justify-between !text-[13px]"
                  >
                    <span className="flex items-center gap-2">
                      <FileText size={16} className="text-[var(--velum-ink-secondary)]" />
                      Markdown handout
                    </span>
                    <IconDownload size={13} />
                  </button>
                </div>

                <details className="rounded-md border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/40 px-3 py-2 text-[12px]">
                  <summary className="cursor-pointer font-medium text-[var(--velum-ink)] select-none">
                    Vector Print PDF options (crop marks &amp; notes)
                  </summary>
                  <div className="pt-2.5 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-4">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer text-[var(--velum-ink-secondary)]">
                        <input
                          type="checkbox"
                          checked={printCropMarks}
                          onChange={(e) => setPrintCropMarks(e.target.checked)}
                          className="accent-[var(--velum-accent-brand)]"
                        />
                        <span>Crop marks &amp; 3mm bleed</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer text-[var(--velum-ink-secondary)]">
                        <input
                          type="checkbox"
                          checked={printIncludeNotes}
                          onChange={(e) => setPrintIncludeNotes(e.target.checked)}
                          className="accent-[var(--velum-accent-brand)]"
                        />
                        <span>Include speaker notes</span>
                      </label>
                    </div>
                  <button
                    type="button"
                    data-testid="deck-export-vector-pdf-btn"
                    onClick={() => {
                      const html = buildVectorPrintPdfHtml(exportState, {
                        title: sceneTitle,
                        showCropMarks: printCropMarks,
                        bleedMm: 3,
                        includeNotes: printIncludeNotes,
                      });
                      triggerDownload(`${slug}-print.html`, html, 'text/html;charset=utf-8');
                      onNotify('Downloaded Vector Print PDF HTML — open & press Print → Save as PDF');
                    }}
                    className="calque-btn-secondary !rounded-md !shadow-none w-full !h-9 !px-3 justify-between !text-[12.5px]"
                  >
                    <span className="flex items-center gap-2">
                      <Printer size={14} className="text-[var(--velum-ink-secondary)]" />
                      Download Vector Print PDF (.html)
                    </span>
                    <IconDownload size={13} />
                  </button>
                  <button
                    type="button"
                    data-testid="deck-export-a11y-md-btn"
                    onClick={() => {
                      const md = exportDeckAccessibleMarkdown(exportState);
                      triggerDownload(`${slug}-accessible.md`, md, 'text/markdown;charset=utf-8');
                      const audit = auditDeckAccessibility(exportState);
                      onNotify(`Exported Accessible Markdown (WCAG score ${audit.score}/100)`);
                    }}
                    className="calque-btn-secondary !rounded-md !shadow-none w-full !h-9 !px-3 justify-between !text-[12.5px]"
                  >
                    <span className="flex items-center gap-2">
                      <FileText size={14} className="text-[var(--velum-ink-secondary)]" />
                      Accessible Markdown (.md)
                    </span>
                    <span className="text-[11px] tabular-nums text-[var(--velum-ink-muted)]">
                      {auditDeckAccessibility(exportState).score}/100
                    </span>
                  </button>
                  </div>
                </details>
              </fieldset>
            </>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-2 font-semibold">
                <Presentation size={18} className="text-[var(--velum-accent-brand)]" /> PowerPoint
              </div>
              <div aria-busy={pptx?.phase === 'loading'} className="min-w-0">
                <input
                  ref={pptxInputRef}
                  aria-label="PowerPoint file"
                  type="file"
                  accept=".pptx"
                  data-testid="deck-import-pptx-input"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) void onImportPptxFile(f);
                  }}
                  className="hidden"
                />
                {!pptx && (
                  <EmptyState
                    compact
                    title="Import PowerPoint"
                    description="Choose a .pptx file to review before adding slides."
                    actionSlot={
                      <Button
                        variant="primary"
                        className="min-h-11 sm:min-h-9"
                        onClick={() => pptxInputRef.current?.click()}
                      >
                        Choose file
                      </Button>
                    }
                  />
                )}
                {pptx?.phase === 'loading' && (
                  <div role="status" className="space-y-2">
                    <span className="sr-only">Reading PowerPoint slides…</span>
                    <Skeleton className="h-5 w-2/3" />
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-11 w-full" />
                  </div>
                )}
                {pptx?.phase === 'error' && (
                  <div
                    tabIndex={-1}
                    ref={focusImportErrorRef}
                    aria-label="PowerPoint import failed"
                  >
                    <ErrorState
                      compact
                      title="Couldn't import PowerPoint"
                      message={pptx.message}
                      onRetry={() => pptxInputRef.current?.click()}
                    />
                  </div>
                )}
                {pptx?.phase === 'ready' && (
                  <div className="min-w-0 space-y-2">
                    <div role="status" className="flex min-w-0 items-center gap-2 font-medium">
                      <span className="min-w-0 truncate" title={pptx.name}>
                        {pptx.name}
                      </span>
                      <span className="shrink-0 tabular-nums">
                        {pptx.deck.slides.length}{' '}
                        {pptx.deck.slides.length === 1 ? 'slide' : 'slides'}
                      </span>
                    </div>
                    {pptx.deck.slides.length > 1 && (
                      <DeckPagePicker
                        action="Import"
                        scope={importScope}
                        range={importRange}
                        total={pptx.deck.slides.length}
                        count={importPages.slides.length}
                        error={importPages.error || ''}
                        onScope={onImportScope}
                        onRange={onImportRange}
                      />
                    )}
                    <div className="flex gap-2 overflow-x-auto py-2" aria-label="Imported slides">
                      {importPages.slides.slice(0, 6).map((slide) => (
                        <div
                          key={slide.id}
                          className="w-36 shrink-0 aspect-video overflow-hidden rounded-md border border-[var(--velum-border)]"
                        >
                          <DeckScaledSlideThumb
                            slide={slide}
                            canvasWidth={pptx.deck.canvasWidth}
                            canvasHeight={pptx.deck.canvasHeight}
                          />
                        </div>
                      ))}
                    </div>
                    <p className="text-[12px] text-[var(--velum-ink-secondary)]">
                      Supported text, shapes and images stay editable. Fonts, charts and animations may change.
                    </p>
                    <label className="flex min-h-11 cursor-pointer items-center gap-2 text-[12.5px]">
                      <input
                        autoFocus
                        type="checkbox"
                        checked={replaceDeck}
                        onChange={(event) => onReplaceDeckChange(event.target.checked)}
                        className="size-4 shrink-0 accent-[var(--velum-accent-brand)]"
                      />
                      Replace the entire deck, including slides, title, brand and settings
                    </label>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Button
                        variant="primary"
                        className="min-h-11 sm:min-h-9"
                        disabled={Boolean(importPages.error)}
                        onClick={onApplyPptxImport}
                      >
                        {replaceDeck ? 'Replace deck' : 'Append slides'}
                      </Button>
                      <Button
                        variant="secondary"
                        className="min-h-11 sm:min-h-9"
                        onClick={() => pptxInputRef.current?.click()}
                      >
                        Choose another file
                      </Button>
                    </div>
                  </div>
                )}
              </div>

              {/* Spreadsheet (.xlsx) Import into Table or Chart */}
              <div className="pt-4 border-t border-[var(--velum-border)] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 font-semibold">
                    <FileSpreadsheet size={18} className="text-[var(--velum-ink-secondary)]" />
                    Excel / Spreadsheet (.xlsx)
                  </span>
                  <Button
                    variant="secondary"
                    size="xs"
                    onClick={() => xlsxInputRef.current?.click()}
                  >
                    Choose .xlsx
                  </Button>
                </div>
                <input
                  ref={xlsxInputRef}
                  type="file"
                  accept=".xlsx,.xlsm"
                  data-testid="deck-import-xlsx-input"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) void handleXlsxFile(f);
                  }}
                  className="hidden"
                />
                {xlsxError && (
                  <ErrorState
                    compact
                    title="Couldn't read workbook"
                    message={xlsxError}
                    onRetry={() => xlsxInputRef.current?.click()}
                  />
                )}
                {xlsxWorkbook && (
                  <div className="rounded-[8px] border border-[var(--velum-border)] p-3 space-y-2 bg-[var(--velum-surface-muted)]/40">
                    <div className="text-[12px] font-medium truncate">{xlsxWorkbook.name}</div>
                    {xlsxWorkbook.workbook.sheets.slice(0, 4).map((sheet) => (
                      <div
                        key={sheet.name}
                        className="flex items-center justify-between gap-2 text-[12px]"
                      >
                        <span className="min-w-0 truncate">
                          {sheet.name}{' '}
                          <span className="text-[var(--velum-ink-muted)] tabular-nums">
                            ({sheet.rows.length}×{sheet.rows[0]?.length || 0})
                          </span>
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            variant="secondary"
                            size="xs"
                            onClick={() => {
                              const el = createDeckCanvasElement('table', {
                                name: sheet.name,
                                tableData: {
                                  headers: sheet.headers.length ? sheet.headers : ['Column 1', 'Column 2'],
                                  rows: sheet.rows.slice(0, 12),
                                },
                              });
                              onInsertXlsxElement(el, `Inserted "${sheet.name}" table`);
                              onOpenChange(false);
                            }}
                          >
                            Insert table
                          </Button>
                          <Button
                            variant="secondary"
                            size="xs"
                            onClick={() => {
                              const chartData = xlsxSheetToChartData(sheet);
                              const el = createDeckCanvasElement('chart', {
                                name: sheet.name,
                                chartData,
                              });
                              onInsertXlsxElement(el, `Inserted "${sheet.name}" chart`);
                              onOpenChange(false);
                            }}
                          >
                            Insert chart
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Word (.docx) & Sanitized SVG Import */}
              <div className="pt-4 border-t border-[var(--velum-border)] space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="flex items-center gap-2 font-semibold">
                    <Shapes size={18} className="text-[var(--velum-ink-secondary)]" />
                    Word (.docx) &amp; Vector (.svg)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="secondary"
                      size="xs"
                      data-testid="deck-import-docx-btn"
                      onClick={() => docxInputRef.current?.click()}
                    >
                      Choose .docx
                    </Button>
                    <Button
                      variant="secondary"
                      size="xs"
                      data-testid="deck-import-svg-btn"
                      onClick={() => svgInputRef.current?.click()}
                    >
                      Choose .svg
                    </Button>
                  </div>
                </div>
                <input
                  ref={docxInputRef}
                  type="file"
                  accept=".docx"
                  data-testid="deck-import-docx-input"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (!f) return;
                    setExtraImportError(null);
                    try {
                      const bytes = new Uint8Array(await f.arrayBuffer());
                      const res = parseDocxBytesToSlides(bytes);
                      setImportWarnings(res.warnings);
                      onInsertDocxSlides?.(res.slides, `Imported ${res.slides.length} slides from ${f.name}`);
                      if (res.warnings.length === 0) onOpenChange(false);
                    } catch (err) {
                      setExtraImportError(err instanceof Error ? err.message : 'Failed to parse .docx file.');
                    }
                  }}
                />
                <input
                  ref={svgInputRef}
                  type="file"
                  accept=".svg,image/svg+xml"
                  data-testid="deck-import-svg-input"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (!f) return;
                    setExtraImportError(null);
                    try {
                      const text = await f.text();
                      const res = parseSvgToDeckElements(text, canvasWidth, canvasHeight);
                      setImportWarnings(res.warnings);
                      onInsertSvgElements?.(res.elements, `Imported ${res.elements.length} SVG item${res.elements.length === 1 ? '' : 's'}`);
                      if (res.warnings.length === 0) onOpenChange(false);
                    } catch (err) {
                      setExtraImportError(err instanceof Error ? err.message : 'Failed to import SVG file.');
                    }
                  }}
                />
                {extraImportError && (
                  <ErrorState
                    compact
                    title="Import failed"
                    message={extraImportError}
                    onRetry={() => setExtraImportError(null)}
                  />
                )}
                {importWarnings.length > 0 && (
                  <div
                    role="status"
                    data-testid="deck-import-warnings-banner"
                    className="rounded-[8px] border border-[var(--velum-warning)]/40 bg-[var(--velum-warning)]/10 px-3 py-2 text-[12px] text-[var(--velum-ink)] space-y-1"
                  >
                    <div className="font-semibold">What couldn’t be imported</div>
                    <ul className="list-disc pl-4 space-y-0.5 text-[11.5px] text-[var(--velum-ink-secondary)]">
                      {importWarnings.map((w, i) => (
                        <li key={i}>{w}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <label
                htmlFor="deck-markdown"
                className="flex items-center gap-2 pt-4 border-t border-[var(--velum-border)] font-semibold"
              >
                <FileText size={18} className="text-[var(--velum-ink-secondary)]" /> Markdown outline
              </label>
              <textarea
                id="deck-markdown"
                rows={3}
                data-testid="deck-import-md-input"
                aria-label="Markdown slides"
                value={mdImportDraft}
                onChange={(e) => onMdImportDraftChange(e.target.value)}
                placeholder={'Paste Markdown slides separated by ---\n# Slide Title\n- Point A\n- Point B'}
                className="w-full p-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] tabular-nums text-[11px] focus:border-[var(--velum-accent-brand)] focus:outline-none"
              />
              <button
                type="button"
                data-testid="deck-import-md-btn"
                disabled={!mdImportDraft.trim()}
                onClick={() => onImportMarkdown(mdImportDraft)}
                className="calque-btn-secondary !rounded-md !shadow-none !min-h-11 sm:!min-h-9 w-full !h-9 justify-center font-semibold disabled:opacity-45"
              >
                Append Markdown slides
              </button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
