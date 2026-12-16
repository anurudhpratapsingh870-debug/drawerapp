import React, { useState } from 'react';
import { SceneDocument } from '../../types/excalidraw';
import { SceneThumbnailSVG } from '../SceneThumbnailSVG';
import { IconCheck, IconCopy, IconLink } from '../icons/VelumIcons';

interface InteractiveEmbedViewerProps {
  scene: SceneDocument;
  onOpenFullEditor: () => void;
}

export function InteractiveEmbedViewer({ scene, onOpenFullEditor }: InteractiveEmbedViewerProps) {
  const [zoom, setZoom] = useState(1);
  const [copied, setCopied] = useState(false);

  const iframeCode = `<iframe src="${window.location.origin}/embed/${encodeURIComponent(
    scene.id
  )}" width="100%" height="600" frameborder="0" allowfullscreen></iframe>`;

  const handleCopyIframe = async () => {
    try {
      await navigator.clipboard.writeText(iframeCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback
    }
  };

  const handleZoomIn = () => setZoom((z) => Math.min(2.5, z + 0.15));
  const handleZoomOut = () => setZoom((z) => Math.max(0.4, z - 0.15));
  const handleResetZoom = () => setZoom(1);

  return (
    <div
      data-testid="interactive-embed-viewer"
      className="relative w-screen h-screen overflow-hidden bg-neutral-900 flex flex-col font-sans select-none"
    >
      {/* Interactive Canvas Canvas Viewport */}
      <div className="flex-1 w-full h-full relative overflow-auto flex items-center justify-center p-8 bg-[#0d0f12]">
        <div
          style={{
            transform: `scale(${zoom})`,
            transformOrigin: 'center center',
            transition: 'transform 0.15s ease-out',
          }}
          className="w-full max-w-6xl aspect-[16/10] bg-[#12151c] rounded-xl shadow-2xl border border-neutral-800 overflow-hidden flex items-center justify-center"
        >
          <SceneThumbnailSVG
            elements={scene.elements}
            theme="dark"
            backgroundColor="#12151c"
            className="w-full h-full"
          />
        </div>
      </div>

      {/* Floating Toolbar Controls */}
      <div className="absolute top-4 right-4 flex items-center gap-2 z-20">
        <div className="flex items-center rounded-lg bg-neutral-900/90 backdrop-blur-md border border-neutral-700/60 p-1 text-white shadow-lg text-xs font-mono">
          <button
            type="button"
            onClick={handleZoomOut}
            aria-label="Zoom out"
            className="px-2 py-1 hover:bg-neutral-800 rounded transition-colors"
          >
            -
          </button>
          <button
            type="button"
            onClick={handleResetZoom}
            aria-label="Reset zoom"
            className="px-2 py-1 hover:bg-neutral-800 rounded transition-colors min-w-[50px] text-center"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={handleZoomIn}
            aria-label="Zoom in"
            className="px-2 py-1 hover:bg-neutral-800 rounded transition-colors"
          >
            +
          </button>
        </div>

        <button
          type="button"
          onClick={handleCopyIframe}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-900/90 backdrop-blur-md border border-neutral-700/60 hover:bg-neutral-800 text-neutral-200 text-xs font-medium shadow-lg transition-colors"
        >
          {copied ? <IconCheck className="w-3.5 h-3.5 text-emerald-400" /> : <IconCopy className="w-3.5 h-3.5" />}
          {copied ? 'Copied <iframe>' : 'Embed Code'}
        </button>
      </div>

      {/* Floating Brand & Scene Footer */}
      <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between pointer-events-none z-20">
        <div className="pointer-events-auto flex items-center gap-3 px-3.5 py-2 rounded-lg bg-neutral-950/85 backdrop-blur-md border border-neutral-800 text-white shadow-xl">
          <div className="flex flex-col">
            <span className="text-xs font-semibold">{scene.title}</span>
            <span className="text-[10px] text-neutral-400 font-mono">
              Calque Interactive Embed • {scene.elements.filter((e) => !e.isDeleted).length} elements
            </span>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenFullEditor}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium shadow-xl transition-colors"
          >
            <IconLink className="w-3.5 h-3.5" />
            Open in Calque Studio
          </button>
        </div>
      </div>
    </div>
  );
}
