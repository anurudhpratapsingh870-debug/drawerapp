import React, { useMemo, useState } from 'react';
import { ExcalidrawElement } from '../../types/excalidraw';
import {
  CompiledReactComponent,
  WireframePreviewWidthMode,
  buildWireframePreviewSrcDoc,
  compileWireframeElementsToReactTailwind,
} from '../../utils/wireframeCodeCompiler';
import { canvasAudio } from '../../utils/canvasAudioEngine';

interface WireframeCodeExportModalProps {
  compiled: CompiledReactComponent;
  elements?: ExcalidrawElement[];
  initialTheme?: 'light' | 'dark';
  sceneTitle?: string;
  onClose: () => void;
}

const WIDTH_PRESETS: Array<{ id: WireframePreviewWidthMode; label: string; px: string }> = [
  { id: 'mobile', label: 'Mobile', px: '390px' },
  { id: 'tablet', label: 'Tablet', px: '768px' },
  { id: 'desktop', label: 'Desktop', px: '1280px' },
];

export function WireframeCodeExportModal({
  compiled,
  elements,
  initialTheme = 'light',
  sceneTitle,
  onClose,
}: WireframeCodeExportModalProps) {
  const [copied, setCopied] = useState(false);
  const [previewTheme, setPreviewTheme] = useState<'light' | 'dark'>(initialTheme);
  const [widthMode, setWidthMode] = useState<WireframePreviewWidthMode>('desktop');

  const activeCompiled = useMemo(() => {
    if (elements && elements.length > 0) {
      return compileWireframeElementsToReactTailwind(
        elements,
        sceneTitle || compiled.componentName || 'WireframeView',
        { theme: previewTheme, widthMode }
      );
    }
    return compiled;
  }, [compiled, elements, previewTheme, sceneTitle, widthMode]);

  const previewSrcDoc = useMemo(
    () =>
      buildWireframePreviewSrcDoc(elements || [], {
        theme: previewTheme,
        widthMode,
        title: activeCompiled.componentName,
      }),
    [activeCompiled.componentName, elements, previewTheme, widthMode]
  );

  const handleCopy = () => {
    navigator.clipboard?.writeText(activeCompiled.code);
    setCopied(true);
    canvasAudio.play('pop');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([activeCompiled.code], { type: 'text/javascript' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeCompiled.componentName}.tsx`;
    a.click();
    URL.revokeObjectURL(url);
    canvasAudio.play('snap');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="wireframe-code-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60"
      onClick={onClose}
    >
      <div
        className="w-full max-w-6xl rounded-[24px] bg-[#ffffff] dark:bg-[#141416] border border-[#e6e6e6] dark:border-[#2a2a2e] p-6 shadow-[0_12px_32px_rgba(0,0,0,0.18)] text-[#000000] dark:text-[#ffffff] space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-[#e6e6e6] dark:border-[#2a2a2e]">
          <div>
            <h2 className="font-display text-[17px] font-semibold tracking-[-0.02em] text-[#000000] dark:text-[#ffffff]">
              React + Tailwind Code Export
            </h2>
            <p className="text-xs text-[#000000]/65 dark:text-white/65">
              Compiled from {activeCompiled.elementCount} wireframe element
              {activeCompiled.elementCount === 1 ? '' : 's'} · Deterministic live preview
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {/* Responsive Preview Width Toggles */}
            <div
              role="group"
              aria-label="Preview viewport width"
              className="inline-flex items-center p-0.5 rounded-[10px] bg-[#f4f4f5] dark:bg-[#1f1f23] border border-[#e4e4e7] dark:border-[#2a2a2e]"
            >
              {WIDTH_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  data-testid={`wireframe-width-${preset.id}`}
                  onClick={() => setWidthMode(preset.id)}
                  className={`px-2.5 py-1 rounded-[8px] text-[11px] font-medium cursor-pointer transition-colors ${
                    widthMode === preset.id
                      ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                      : 'text-[#52525b] dark:text-[#a1a1aa] hover:text-[#000000] dark:hover:text-[#ffffff]'
                  }`}
                >
                  {preset.label} ({preset.px})
                </button>
              ))}
            </div>

            {/* Preview Theme Toggle */}
            <div
              role="group"
              aria-label="Preview theme"
              className="inline-flex items-center p-0.5 rounded-[10px] bg-[#f4f4f5] dark:bg-[#1f1f23] border border-[#e4e4e7] dark:border-[#2a2a2e]"
            >
              {(['light', 'dark'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  data-testid={`wireframe-theme-${t}`}
                  onClick={() => setPreviewTheme(t)}
                  className={`px-2.5 py-1 rounded-[8px] text-[11px] font-medium capitalize cursor-pointer transition-colors ${
                    previewTheme === t
                      ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                      : 'text-[#52525b] dark:text-[#a1a1aa] hover:text-[#000000] dark:hover:text-[#ffffff]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close wireframe code modal"
              className="w-9 h-9 rounded-full bg-[#f7f7f5] dark:bg-[#1f1f23] flex items-center justify-center text-[#000000] dark:text-[#ffffff] hover:bg-[#e6e6e6] dark:hover:bg-[#2a2a2e] cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
          {/* Left: Generated React + Tailwind TSX */}
          <div className="flex flex-col rounded-[14px] border border-[#2a2a2e] bg-[#0a0a0b] overflow-hidden">
            <div className="flex items-center justify-between px-3.5 py-2 border-b border-[#242429] text-[11px] font-mono text-[#a1a1aa]">
              <span>{activeCompiled.componentName}.tsx</span>
              <span>React + Tailwind CSS</span>
            </div>
            <pre
              data-testid="compiled-code-block"
              className="flex-1 h-[54vh] min-h-[340px] overflow-auto p-4 text-[#f5f5f7] font-mono text-xs leading-relaxed"
            >
              {activeCompiled.code}
            </pre>
          </div>

          {/* Right: CSP-Safe Offline Deterministic Live Preview */}
          <div className="flex flex-col rounded-[14px] border border-[#e4e4e7] dark:border-[#2a2a2e] bg-[#f4f4f5] dark:bg-[#0b0d12] overflow-hidden">
            <div className="flex items-center justify-between px-3.5 py-2 border-b border-[#e4e4e7] dark:border-[#2a2a2e] text-[11px] text-[#52525b] dark:text-[#a1a1aa]">
              <span className="font-semibold text-[#18181b] dark:text-[#f4f4f5]">
                Live Interactive Preview
              </span>
              <span className="font-mono">
                {WIDTH_PRESETS.find((w) => w.id === widthMode)?.px} · {previewTheme}
              </span>
            </div>
            <div className="flex-1 h-[54vh] min-h-[340px] overflow-auto p-3 flex justify-center items-start">
              <iframe
                data-testid="wireframe-live-preview-iframe"
                title="Wireframe React Tailwind Live Preview"
                srcDoc={previewSrcDoc}
                sandbox="allow-scripts"
                style={{
                  width:
                    widthMode === 'mobile'
                      ? '390px'
                      : widthMode === 'tablet'
                      ? '768px'
                      : '100%',
                  maxWidth: '100%',
                }}
                className="h-full min-h-[310px] rounded-[10px] border border-[#e4e4e7] dark:border-[#2a2a2e] bg-white shadow-sm transition-all duration-200"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2">
          <span className="text-[11px] text-[#000000]/65 dark:text-white/65">
            Component:{' '}
            <code className="font-bold text-[#000000] dark:text-[#ffffff]">
              {activeCompiled.componentName}.tsx
            </code>
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              data-testid="download-wireframe-code-btn"
              onClick={handleDownload}
              className="px-4 py-2 rounded-[50px] border border-[#000000] dark:border-[#ffffff]/35 text-xs font-semibold hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] cursor-pointer transition-colors"
            >
              Download .tsx
            </button>
            <button
              type="button"
              data-testid="copy-wireframe-code-btn"
              onClick={handleCopy}
              className="px-5 py-2 rounded-[50px] bg-[#000000] hover:bg-[#1a1a1a] dark:bg-[#ffffff] dark:hover:bg-[#e6e6e6] text-[#ffffff] dark:text-[#000000] text-xs font-semibold cursor-pointer transition-all active:scale-[0.97]"
            >
              {copied ? 'Copied to Clipboard!' : 'Copy Code'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
