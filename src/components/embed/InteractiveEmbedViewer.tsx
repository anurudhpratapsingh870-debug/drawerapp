import React, { useRef, useState } from 'react';
import { SceneDocument } from '../../types/excalidraw';
import { SceneThumbnailSVG } from '../SceneThumbnailSVG';
import { IconCheck, IconClose, IconCopy, IconLink } from '../icons/VelumIcons';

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

  if (loading) {
    return (
      <div
        data-testid="interactive-embed-loading"
        className="w-screen h-screen bg-[#0a0a0b] text-[#ffffff] flex items-center justify-center font-sans"
      >
        <div className="text-center space-y-2">
          <div className="w-7 h-7 rounded-full border-2 border-[#27272a] border-t-[#ffffff] animate-spin mx-auto" />
          <p className="text-xs font-mono text-[#a1a1aa]">Loading embedded board…</p>
        </div>
      </div>
    );
  }

  if (!scene) {
    return (
      <div
        data-testid="interactive-embed-not-found"
        className="w-screen h-screen bg-[#0a0a0b] text-[#ffffff] flex items-center justify-center p-6 font-sans"
      >
        <div className="max-w-md w-full rounded-[24px] border border-[#27272a] bg-[#141416] p-8 text-center space-y-4 shadow-[0_12px_32px_rgba(0,0,0,0.18)]">
          <div className="font-mono text-xs font-semibold uppercase tracking-widest text-amber-400">
            404 · Embed Unavailable
          </div>
          <h1 className="text-2xl font-bold tracking-tight">404 Board Not Found</h1>
          <p className="text-xs text-[#a1a1aa] leading-relaxed">
            {errorMessage || (
              <>
                No active or embeddable board matches{' '}
                <code className="px-1.5 py-0.5 rounded-[6px] bg-[#1b1b1f] text-[#ffffff] font-mono">
                  {requestedSceneId || 'unknown'}
                </code>
                . The board may have been deleted, switched to private, or moved.
              </>
            )}
          </p>
          <div className="pt-2 flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={onBackToWorkspace || onOpenFullEditor}
              className="px-5 py-2 rounded-[50px] bg-[#ffffff] text-[#000000] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
            >
              Return to Workspace
            </button>
          </div>
        </div>
      </div>
    );
  }

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const iframeCode = `<iframe src="${origin}/embed/${encodeURIComponent(
    scene.id
  )}?theme=${embedTheme}" width="${embedWidth}" height="${embedHeight}" frameborder="0" allowfullscreen></iframe>`;

  const handleCopyIframe = async () => {
    try {
      await navigator.clipboard.writeText(iframeCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback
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

  const isLightEmbed = embedTheme === 'light';

  return (
    <div
      data-testid="interactive-embed-viewer"
      className={`relative w-screen h-screen overflow-hidden flex flex-col font-sans select-none ${
        isLightEmbed ? 'bg-[#f7f7f5]' : 'bg-[#0a0a0b]'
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
        className={`flex-1 w-full h-full relative overflow-hidden flex items-center justify-center p-8 ${
          isLightEmbed ? 'bg-[#f7f7f5]' : 'bg-[#0a0a0b]'
        } ${isPanning ? 'cursor-grabbing' : 'cursor-grab'}`}
      >
        <div
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: 'center center',
            transition: isPanning ? 'none' : 'transform 0.12s ease-out',
          }}
          className={`w-full max-w-6xl aspect-[16/10] rounded-[24px] shadow-[0_4px_16px_rgba(0,0,0,0.06)] border overflow-hidden flex items-center justify-center pointer-events-none ${
            isLightEmbed ? 'bg-[#ffffff] border-[#e6e6e6]' : 'bg-[#141416] border-[#27272a]'
          }`}
        >
          <SceneThumbnailSVG
            elements={scene.elements}
            theme={embedTheme}
            backgroundColor={isLightEmbed ? '#ffffff' : '#141416'}
            className="w-full h-full"
          />
        </div>
      </div>

      {/* Floating Toolbar Controls */}
      <div className="absolute top-4 right-4 flex items-center gap-2 z-20">
        <div
          className={`flex items-center rounded-[50px] border p-1 shadow-[0_4px_16px_rgba(0,0,0,0.06)] text-xs font-mono ${
            isLightEmbed
              ? 'bg-[#ffffff] border-[#e6e6e6] text-[#000000]'
              : 'bg-[#141416] border-[#27272a] text-[#ffffff]'
          }`}
        >
          <button
            type="button"
            onClick={handleZoomOut}
            aria-label="Zoom out"
            className={`w-7 h-7 rounded-full transition-colors cursor-pointer flex items-center justify-center ${
              isLightEmbed ? 'hover:bg-[#f7f7f5]' : 'hover:bg-[#1b1b1f]'
            }`}
          >
            -
          </button>
          <button
            type="button"
            onClick={handleResetView}
            aria-label="Reset view"
            title="Reset zoom and pan"
            className={`px-2 py-1 rounded-[50px] transition-colors min-w-[54px] text-center tabular-nums cursor-pointer ${
              isLightEmbed ? 'hover:bg-[#f7f7f5]' : 'hover:bg-[#1b1b1f]'
            }`}
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={handleZoomIn}
            aria-label="Zoom in"
            className={`w-7 h-7 rounded-full transition-colors cursor-pointer flex items-center justify-center ${
              isLightEmbed ? 'hover:bg-[#f7f7f5]' : 'hover:bg-[#1b1b1f]'
            }`}
          >
            +
          </button>
          {(pan.x !== 0 || pan.y !== 0 || zoom !== 1) && (
            <button
              type="button"
              onClick={handleResetView}
              className={`px-2.5 py-1 ml-0.5 text-[11px] rounded-[50px] transition-colors cursor-pointer font-medium ${
                isLightEmbed
                  ? 'bg-[#f7f7f5] text-[#000000] hover:bg-[#e6e6e6]'
                  : 'bg-[#1b1b1f] text-[#ffffff] hover:bg-[#27272a]'
              }`}
            >
              Reset
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowEmbedModal(true)}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-[50px] border text-xs font-medium shadow-[0_4px_16px_rgba(0,0,0,0.06)] transition-colors cursor-pointer ${
            isLightEmbed
              ? 'bg-[#ffffff] border-[#e6e6e6] hover:bg-[#f7f7f5] text-[#000000]'
              : 'bg-[#141416] border-[#27272a] hover:bg-[#1b1b1f] text-[#ffffff]'
          }`}
        >
          <IconCopy className="w-3.5 h-3.5" />
          Embed Code
        </button>
      </div>

      {/* Floating Brand & Scene Footer */}
      <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between pointer-events-none z-20">
        <div
          data-testid="embed-footer-card"
          className={`pointer-events-auto flex items-center gap-3 px-4 py-2 rounded-[50px] border shadow-[0_4px_16px_rgba(0,0,0,0.06)] ${
            isLightEmbed
              ? 'bg-[#ffffff] border-[#e6e6e6] text-[#000000]'
              : 'bg-[#141416] border-[#27272a] text-[#ffffff]'
          }`}
        >
          <div className="flex flex-col">
            <span className="text-xs font-semibold">{scene.title}</span>
            <span
              data-testid="embed-footer-subtitle"
              className={`text-[10.5px] font-mono tabular-nums ${
                isLightEmbed ? 'text-[#52525b]' : 'text-[#a1a1aa]'
              }`}
            >
              Calque Interactive Embed • {scene.elements.filter((e) => !e.isDeleted).length} elements • Drag to pan
            </span>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenFullEditor}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-[50px] text-xs font-medium shadow-[0_4px_16px_rgba(0,0,0,0.06)] transition-opacity hover:opacity-90 cursor-pointer ${
              isLightEmbed ? 'bg-[#000000] text-[#ffffff]' : 'bg-[#ffffff] text-[#000000]'
            }`}
          >
            <IconLink className="w-3.5 h-3.5" />
            Open in Calque Studio
          </button>
        </div>
      </div>

      {/* Embed Configurator Modal */}
      {showEmbedModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Configure Embed Code"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setShowEmbedModal(false)}
        >
          <div
            className="w-full max-w-lg rounded-[24px] border border-[#27272a] bg-[#141416] text-[#ffffff] shadow-[0_12px_32px_rgba(0,0,0,0.18)] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#27272a]">
              <div>
                <h2 className="text-sm font-semibold">Embed &lt;iframe&gt; Configurator</h2>
                <p className="text-[11px] text-[#a1a1aa] mt-0.5">
                  Customize dimensions and theme for Notion, Linear, or Confluence
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowEmbedModal(false)}
                aria-label="Close embed configurator"
                className="w-8 h-8 rounded-full bg-[#1b1b1f] hover:bg-[#27272a] text-[#ffffff] flex items-center justify-center cursor-pointer"
              >
                <IconClose className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.05em] text-[#a1a1aa] mb-1">
                    Width
                  </label>
                  <input
                    type="text"
                    value={embedWidth}
                    onChange={(e) => setEmbedWidth(e.target.value)}
                    aria-label="Embed width"
                    className="w-full px-2.5 py-1.5 rounded-[8px] bg-[#1b1b1f] border border-[#27272a] font-mono text-xs text-white focus:outline-none focus:ring-1 focus:ring-white"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.05em] text-[#a1a1aa] mb-1">
                    Height (px)
                  </label>
                  <input
                    type="text"
                    value={embedHeight}
                    onChange={(e) => setEmbedHeight(e.target.value)}
                    aria-label="Embed height"
                    className="w-full px-2.5 py-1.5 rounded-[8px] bg-[#1b1b1f] border border-[#27272a] font-mono text-xs text-white focus:outline-none focus:ring-1 focus:ring-white"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.05em] text-[#a1a1aa] mb-1">
                    Theme
                  </label>
                  <select
                    value={embedTheme}
                    onChange={(e) => setEmbedTheme(e.target.value === 'light' ? 'light' : 'dark')}
                    aria-label="Embed theme"
                    className="w-full px-2.5 py-1.5 rounded-[8px] bg-[#1b1b1f] border border-[#27272a] font-mono text-xs text-white focus:outline-none focus:ring-1 focus:ring-white"
                  >
                    <option value="dark">Dark</option>
                    <option value="light">Light</option>
                  </select>
                </div>
              </div>
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.05em] text-[#a1a1aa] mb-1">
                  HTML Snippet
                </div>
                <pre className="p-3 rounded-[8px] bg-[#0a0a0b] border border-[#27272a] font-mono text-[11px] text-[#ffffff] whitespace-pre-wrap break-all">
                  {iframeCode}
                </pre>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 px-5 py-3.5 bg-[#1b1b1f] border-t border-[#27272a]">
              <button
                type="button"
                onClick={() => setShowEmbedModal(false)}
                className="px-4 py-1.5 rounded-[50px] border border-[#27272a] text-xs text-[#ffffff] hover:bg-[#27272a] cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => void handleCopyIframe()}
                className="px-4 py-1.5 rounded-[50px] bg-[#ffffff] text-[#000000] hover:opacity-90 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                {copied ? <IconCheck className="w-3.5 h-3.5" /> : <IconCopy className="w-3.5 h-3.5" />}
                {copied ? 'Copied Snippet' : 'Copy Snippet'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
