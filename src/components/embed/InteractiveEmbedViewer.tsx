import React, { useRef, useState } from 'react';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  Field,
  Input,
  RouteUnavailableCard,
  Select,
  Skeleton,
  emitCalqueToast,
} from '@/src/components/ui';
import { SceneDocument } from '../../types/excalidraw';
import { SceneThumbnailSVG } from '../SceneThumbnailSVG';
import { IconCheck, IconCopy, IconLink } from '../icons/VelumIcons';

interface InteractiveEmbedViewerProps {
  scene: SceneDocument | null;
  requestedSceneId?: string;
  loading?: boolean;
  errorMessage?: string | null;
  onOpenFullEditor: () => void;
  onBackToWorkspace?: () => void;
}

export function InteractiveEmbedViewer({
  scene,
  requestedSceneId,
  loading = false,
  errorMessage = null,
  onOpenFullEditor,
  onBackToWorkspace,
}: InteractiveEmbedViewerProps) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const dragOriginRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  const [showEmbedModal, setShowEmbedModal] = useState(false);
  const [embedWidth, setEmbedWidth] = useState('100%');
  const [embedHeight, setEmbedHeight] = useState('600');
  const [embedTheme, setEmbedTheme] = useState<'dark' | 'light'>(() => {
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('theme') === 'light' ? 'light' : 'dark';
    }
    return 'dark';
  });
  const [copied, setCopied] = useState(false);

  const isLightEmbed = embedTheme === 'light';

  if (loading) {
    return (
      <main
        data-testid="interactive-embed-loading"
        aria-busy="true"
        aria-label="Loading embedded board"
        className={`w-screen h-screen bg-[var(--velum-canvas-bg)] text-[var(--velum-ink)] flex flex-col items-center justify-center p-4 sm:p-8 font-sans ${
          isLightEmbed ? '' : 'dark'
        }`}
      >
        <div className="w-full max-w-6xl space-y-4">
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="h-9 w-40 rounded-[8px]" />
            <Skeleton className="h-9 w-28 rounded-[8px]" />
          </div>
          <div className="w-full aspect-[16/10] rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-4 sm:p-6 flex flex-col justify-between">
            <Skeleton className="h-5 w-48 rounded-[6px]" />
            <Skeleton className="h-40 w-full rounded-[8px]" />
            <Skeleton className="h-4 w-32 rounded-[6px]" />
          </div>
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="h-10 w-64 rounded-[8px]" />
            <Skeleton className="h-9 w-40 rounded-[8px]" />
          </div>
        </div>
      </main>
    );
  }

  if (!scene) {
    return (
      <RouteUnavailableCard
        testId="interactive-embed-not-found"
        eyebrow="404 · Embed Unavailable"
        title="404 Board Not Found"
        description={
          errorMessage || (
            <>
              No active or embeddable board matches{' '}
              <code className="px-1.5 py-0.5 rounded-[6px] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] font-mono">
                {requestedSceneId || 'unknown'}
              </code>
              . The board may have been deleted, switched to private, or moved.
            </>
          )
        }
        actionLabel="Return to Workspace"
        onAction={onBackToWorkspace || onOpenFullEditor}
        app="sketch"
      />
    );
  }

  const visibleElements = scene.elements.filter((e) => !e.isDeleted);
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const iframeCode = `<iframe src="${origin}/embed/${encodeURIComponent(
    scene.id
  )}?theme=${embedTheme}" width="${embedWidth}" height="${embedHeight}" frameborder="0" allowfullscreen></iframe>`;

  const handleCopyIframe = async () => {
    try {
      await navigator.clipboard.writeText(iframeCode);
      setCopied(true);
      emitCalqueToast({
        id: 'embed-copy-snippet',
        title: 'Embed snippet copied to clipboard',
        tone: 'success',
        durationMs: 2200,
      });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      emitCalqueToast({
        id: 'embed-copy-error',
        title: 'Unable to copy automatically — select the snippet manually',
        tone: 'info',
        durationMs: 2800,
      });
    }
  };

  const handleZoomIn = () => setZoom((z) => Math.min(3, Number((z + 0.15).toFixed(2))));
  const handleZoomOut = () => setZoom((z) => Math.max(0.35, Number((z - 0.15).toFixed(2))));
  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    setIsPanning(true);
    dragOriginRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isPanning || !dragOriginRef.current) return;
    const dx = e.clientX - dragOriginRef.current.x;
    const dy = e.clientY - dragOriginRef.current.y;
    setPan({
      x: dragOriginRef.current.panX + dx,
      y: dragOriginRef.current.panY + dy,
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isPanning) return;
    setIsPanning(false);
    dragOriginRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.1 : 0.1;
      setZoom((z) => Math.min(3, Math.max(0.35, Number((z + delta).toFixed(2)))));
    } else {
      setPan((prev) => ({
        x: prev.x - e.deltaX,
        y: prev.y - e.deltaY,
      }));
    }
  };

  return (
    <div
      data-testid="interactive-embed-viewer"
      className={`relative w-screen h-screen overflow-hidden flex flex-col font-sans select-none bg-[var(--velum-canvas-bg)] text-[var(--velum-ink)] ${
        isLightEmbed ? '' : 'dark'
      }`}
    >
      {/* Interactive Pan/Zoom Canvas Viewport */}
      <div
        data-testid="embed-pan-viewport"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        className={`flex-1 w-full h-full relative overflow-hidden flex items-center justify-center p-4 sm:p-8 bg-[var(--velum-canvas-bg)] ${
          isPanning ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        <div
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: 'center center',
            transition: isPanning ? 'none' : 'transform 150ms cubic-bezier(0.23, 1, 0.32, 1)',
          }}
          className="w-full max-w-6xl aspect-[16/10] rounded-[12px] shadow-[var(--shadow-l1)] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] overflow-hidden flex items-center justify-center"
        >
          {visibleElements.length === 0 ? (
            <EmptyState
              compact
              testId="embed-empty-board"
              className="border-0 bg-transparent"
              title="This board has no elements yet"
              description="Open the board in Calque Studio to sketch shapes, flows, or architecture nodes."
              actionLabel="Open in Calque Studio"
              onAction={onOpenFullEditor}
            />
          ) : (
            <div className="w-full h-full pointer-events-none">
              <SceneThumbnailSVG
                elements={scene.elements}
                theme={embedTheme}
                backgroundColor="transparent"
                className="w-full h-full"
              />
            </div>
          )}
        </div>
      </div>

      {/* Floating Toolbar Controls */}
      <div className="absolute top-3 right-3 sm:top-4 sm:right-4 flex flex-wrap items-center justify-end gap-2 z-20 max-w-[calc(100vw-1.5rem)]">
        <div className="flex items-center rounded-[8px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-[var(--velum-ink)] p-1 shadow-[var(--shadow-l2)] text-xs font-mono">
          <button
            type="button"
            onClick={handleZoomOut}
            aria-label="Zoom out"
            className="w-9 h-9 sm:w-7 sm:h-7 rounded-[6px] hover:bg-[var(--velum-surface-muted)] transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] cursor-pointer flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)]"
          >
            -
          </button>
          <button
            type="button"
            onClick={handleResetView}
            aria-label="Reset view"
            title="Reset zoom and pan"
            className="px-2 h-9 sm:h-7 rounded-[6px] hover:bg-[var(--velum-surface-muted)] transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] min-w-[54px] text-center tabular-nums cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)]"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={handleZoomIn}
            aria-label="Zoom in"
            className="w-9 h-9 sm:w-7 sm:h-7 rounded-[6px] hover:bg-[var(--velum-surface-muted)] transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] cursor-pointer flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)]"
          >
            +
          </button>
          {(pan.x !== 0 || pan.y !== 0 || zoom !== 1) && (
            <button
              type="button"
              onClick={handleResetView}
              className="px-2.5 h-9 sm:h-7 ml-0.5 text-[11px] rounded-[6px] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] hover:bg-[var(--velum-surface-hover)] transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] cursor-pointer font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)]"
            >
              Reset
            </button>
          )}
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => setShowEmbedModal(true)}
          className="shadow-[var(--shadow-l2)]"
        >
          <IconCopy className="w-3.5 h-3.5" />
          <span>Embed Code</span>
        </Button>
      </div>

      {/* Floating Brand & Scene Footer */}
      <div className="absolute bottom-3 left-3 right-3 sm:bottom-4 sm:left-4 sm:right-4 flex flex-wrap items-center justify-between gap-2 pointer-events-none z-20">
        <div
          data-testid="embed-footer-card"
          className="pointer-events-auto flex items-center gap-3 px-3.5 py-2 rounded-[8px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-[var(--shadow-l2)] max-w-full min-w-0"
        >
          <div className="flex flex-col min-w-0">
            <span className="text-xs font-semibold truncate">{scene.title}</span>
            <span
              data-testid="embed-footer-subtitle"
              className="text-[11px] font-mono tabular-nums text-[var(--velum-ink-muted)] truncate"
            >
              Calque Interactive Embed · {visibleElements.length} elements · Drag to pan
            </span>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          <Button
            variant="primary"
            size="sm"
            onClick={onOpenFullEditor}
            className="shadow-[var(--shadow-l2)]"
          >
            <IconLink className="w-3.5 h-3.5" />
            <span>Open in Calque Studio</span>
          </Button>
        </div>
      </div>

      {/* Embed Configurator Dialog */}
      <Dialog open={showEmbedModal} onOpenChange={setShowEmbedModal}>
        <DialogContent size="md" aria-label="Configure Embed Code">
          <DialogHeader>
            <DialogTitle>Embed &lt;iframe&gt; Configurator</DialogTitle>
            <DialogDescription>
              Customize dimensions and theme for Notion, Linear, or Confluence.
            </DialogDescription>
          </DialogHeader>

          <DialogBody className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Field label="Width">
                <Input
                  type="text"
                  value={embedWidth}
                  onChange={(e) => setEmbedWidth(e.target.value)}
                  className="font-mono text-xs"
                />
              </Field>
              <Field label="Height (px)">
                <Input
                  type="text"
                  value={embedHeight}
                  onChange={(e) => setEmbedHeight(e.target.value)}
                  className="font-mono text-xs"
                />
              </Field>
              <Field label="Theme">
                <Select
                  ariaLabel="Embed theme"
                  value={embedTheme}
                  onChange={(val) => setEmbedTheme(val === 'light' ? 'light' : 'dark')}
                  options={[
                    { value: 'dark', label: 'Dark' },
                    { value: 'light', label: 'Light' },
                  ]}
                />
              </Field>
            </div>

            <div className="space-y-1.5">
              <div className="font-mono text-[11px] uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
                HTML Snippet
              </div>
              <pre className="p-3 rounded-[8px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] font-mono text-[11px] text-[var(--velum-ink)] whitespace-pre-wrap break-all">
                {iframeCode}
              </pre>
            </div>
          </DialogBody>

          <DialogFooter>
            <Button variant="secondary" size="sm" onClick={() => setShowEmbedModal(false)}>
              Close
            </Button>
            <Button variant="primary" size="sm" onClick={() => void handleCopyIframe()}>
              {copied ? <IconCheck className="w-3.5 h-3.5" /> : <IconCopy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied Snippet' : 'Copy Snippet'}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
