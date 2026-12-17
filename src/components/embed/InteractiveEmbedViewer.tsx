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
        className="w-screen h-screen bg-[#0d0f12] text-neutral-200 flex items-center justify-center font-sans"
      >
        <div className="text-center space-y-2">
          <div className="w-7 h-7 rounded-full border-2 border-indigo-500/25 border-t-indigo-500 animate-spin mx-auto" />
          <p className="text-xs font-mono text-neutral-400">Loading embedded board…</p>
        </div>
      </div>
    );
  }

  if (!scene) {
    return (
      <div
        data-testid="interactive-embed-not-found"
        className="w-screen h-screen bg-[#0d0f12] text-neutral-100 flex items-center justify-center p-6 font-sans"
      >
        <div className="max-w-md w-full rounded-2xl border border-neutral-800 bg-[#14161c] p-8 text-center space-y-4 shadow-2xl">
          <div className="font-mono text-xs font-semibold uppercase tracking-widest text-amber-400">
            404 · Embed Unavailable
          </div>
          <h1 className="text-2xl font-bold tracking-tight">404 Board Not Found</h1>
          <p className="text-xs text-neutral-400 leading-relaxed">
            {errorMessage || (
              <>
                No active or embeddable board matches{' '}
                <code className="px-1.5 py-0.5 rounded bg-neutral-900 text-neutral-200 font-mono">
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
              className="px-4 py-2 rounded-lg bg-white text-neutral-900 text-xs font-semibold hover:bg-neutral-200 transition-colors cursor-pointer"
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
        isLightEmbed ? 'bg-[#f7f7f5]' : 'bg-neutral-900'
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
          isLightEmbed ? 'bg-[#f2f2ef]' : 'bg-[#0d0f12]'
        } ${isPanning ? 'cursor-grabbing' : 'cursor-grab'}`}
      >
        <div
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: 'center center',
            transition: isPanning ? 'none' : 'transform 0.12s ease-out',
          }}
          className={`w-full max-w-6xl aspect-[16/10] rounded-xl shadow-2xl border overflow-hidden flex items-center justify-center pointer-events-none ${
            isLightEmbed ? 'bg-white border-neutral-200' : 'bg-[#12151c] border-neutral-800'
          }`}
        >
          <SceneThumbnailSVG
            elements={scene.elements}
            theme={embedTheme}
            backgroundColor={isLightEmbed ? '#ffffff' : '#12151c'}
            className="w-full h-full"
          />
        </div>
      </div>

      {/* Floating Toolbar Controls */}
      <div className="absolute top-4 right-4 flex items-center gap-2 z-20">
        <div
          className={`flex items-center rounded-lg backdrop-blur-md border p-1 shadow-lg text-xs font-mono ${
            isLightEmbed
              ? 'bg-white/95 border-neutral-300 text-neutral-900'
              : 'bg-neutral-900/92 border-neutral-700/70 text-white'
          }`}
        >
          <button
            type="button"
            onClick={handleZoomOut}
            aria-label="Zoom out"
            className={`px-2 py-1 rounded transition-colors cursor-pointer ${
              isLightEmbed ? 'hover:bg-neutral-100' : 'hover:bg-neutral-800'
            }`}
          >
            -
          </button>
          <button
            type="button"
            onClick={handleResetView}
            aria-label="Reset view"
            title="Reset zoom and pan"
            className={`px-2 py-1 rounded transition-colors min-w-[54px] text-center tabular-nums cursor-pointer ${
              isLightEmbed ? 'hover:bg-neutral-100' : 'hover:bg-neutral-800'
            }`}
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={handleZoomIn}
            aria-label="Zoom in"
            className={`px-2 py-1 rounded transition-colors cursor-pointer ${
              isLightEmbed ? 'hover:bg-neutral-100' : 'hover:bg-neutral-800'
            }`}
          >
            +
          </button>
          {(pan.x !== 0 || pan.y !== 0 || zoom !== 1) && (
            <button
              type="button"
              onClick={handleResetView}
              className={`px-2 py-1 ml-0.5 text-[11px] rounded transition-colors cursor-pointer ${
                isLightEmbed
                  ? 'text-indigo-700 hover:bg-neutral-100'
                  : 'text-indigo-300 hover:bg-neutral-800'
              }`}
            >
              Reset
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowEmbedModal(true)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg backdrop-blur-md border text-xs font-medium shadow-lg transition-colors cursor-pointer ${
            isLightEmbed
              ? 'bg-white/95 border-neutral-300 hover:bg-neutral-100 text-neutral-900'
              : 'bg-neutral-900/92 border-neutral-700/70 hover:bg-neutral-800 text-neutral-100'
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
          className={`pointer-events-auto flex items-center gap-3 px-3.5 py-2 rounded-lg backdrop-blur-md border shadow-xl ${
            isLightEmbed
              ? 'bg-white/95 border-neutral-300 text-neutral-900'
              : 'bg-neutral-950/92 border-neutral-800 text-white'
          }`}
        >
          <div className="flex flex-col">
            <span className="text-xs font-semibold">{scene.title}</span>
            <span
              data-testid="embed-footer-subtitle"
              className={`text-[10.5px] font-mono tabular-nums ${
                isLightEmbed ? 'text-neutral-700' : 'text-neutral-300'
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
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium shadow-xl transition-colors cursor-pointer"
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
            className="w-full max-w-lg rounded-2xl border border-neutral-800 bg-[#14161c] text-neutral-100 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-800">
              <div>
                <h2 className="text-sm font-semibold">Embed &lt;iframe&gt; Configurator</h2>
                <p className="text-[11px] text-neutral-400 mt-0.5">
                  Customize dimensions and theme for Notion, Linear, or Confluence
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowEmbedModal(false)}
                aria-label="Close embed configurator"
                className="p-1.5 rounded-lg hover:bg-neutral-800 text-neutral-400 cursor-pointer"
              >
                <IconClose className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-mono text-[10px] uppercase text-neutral-400 mb-1">
                    Width
                  </label>
                  <input
                    type="text"
                    value={embedWidth}
                    onChange={(e) => setEmbedWidth(e.target.value)}
                    aria-label="Embed width"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-neutral-900 border border-neutral-700 font-mono text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase text-neutral-400 mb-1">
                    Height (px)
                  </label>
                  <input
                    type="text"
                    value={embedHeight}
                    onChange={(e) => setEmbedHeight(e.target.value)}
                    aria-label="Embed height"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-neutral-900 border border-neutral-700 font-mono text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase text-neutral-400 mb-1">
                    Theme
                  </label>
                  <select
                    value={embedTheme}
                    onChange={(e) => setEmbedTheme(e.target.value === 'light' ? 'light' : 'dark')}
                    aria-label="Embed theme"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-neutral-900 border border-neutral-700 font-mono text-xs text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="dark">Dark</option>
                    <option value="light">Light</option>
                  </select>
                </div>
              </div>
              <div>
                <div className="font-mono text-[10px] uppercase text-neutral-400 mb-1">
                  HTML Snippet
                </div>
                <pre className="p-3 rounded-lg bg-neutral-950 border border-neutral-800 font-mono text-[11px] text-neutral-200 whitespace-pre-wrap break-all">
                  {iframeCode}
                </pre>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 px-5 py-3.5 bg-neutral-900/70 border-t border-neutral-800">
              <button
                type="button"
                onClick={() => setShowEmbedModal(false)}
                className="px-3 py-1.5 rounded-lg border border-neutral-700 text-xs text-neutral-300 hover:bg-neutral-800 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => void handleCopyIframe()}
                className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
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
