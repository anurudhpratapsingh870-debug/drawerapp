import React, { useMemo, useState } from 'react';
import { ExcalidrawElement } from '../../types/excalidraw';
import {
  CompiledReactComponent,
  WireframePreviewWidthMode,
  buildWireframePreviewSrcDoc,
  compileWireframeElementsToReactTailwind,
} from '../../utils/wireframeCodeCompiler';
import { canvasAudio } from '../../utils/canvasAudioEngine';
import { CalqueGlidingTabs } from '../ui/VelumPrimitives';
import { playTactileSound } from '../../utils/tactileSound';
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
  emitCalqueToast,
} from '../ui';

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
    try {
      void navigator.clipboard?.writeText(activeCompiled.code);
    } catch {
      // ignore
    }
    setCopied(true);
    canvasAudio.play('pop');
    playTactileSound('copy');
    emitCalqueToast({ title: 'React + Tailwind component copied', tone: 'success' });
    window.setTimeout(() => setCopied(false), 2000);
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
    playTactileSound('success');
    emitCalqueToast({ title: `Downloaded ${activeCompiled.componentName}.tsx`, tone: 'success' });
  };

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        size="xl"
        data-testid="wireframe-code-modal"
        className="max-w-6xl"
      >
        <DialogHeader className="flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <DialogTitle className="font-display text-[17px]">
              React + Tailwind Code Export
            </DialogTitle>
            <DialogDescription className="text-xs tabular-nums">
              Compiled from {activeCompiled.elementCount} wireframe element
              {activeCompiled.elementCount === 1 ? '' : 's'} · Deterministic live preview
            </DialogDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2 pr-4">
            <CalqueGlidingTabs<WireframePreviewWidthMode>
              ariaLabel="Preview viewport width"
              value={widthMode}
              onChange={(next) => {
                playTactileSound('tick');
                setWidthMode(next);
              }}
              items={WIDTH_PRESETS.map((preset) => ({
                id: preset.id,
                testId: `wireframe-width-${preset.id}`,
                label: `${preset.label} (${preset.px})`,
              }))}
            />

            <CalqueGlidingTabs<'light' | 'dark'>
              ariaLabel="Preview theme"
              size="xs"
              value={previewTheme}
              onChange={(t) => setPreviewTheme(t)}
              items={[
                { id: 'light', label: 'Light', testId: 'wireframe-theme-light' },
                { id: 'dark', label: 'Dark', testId: 'wireframe-theme-dark' },
              ]}
            />
          </div>
        </DialogHeader>

        <DialogBody className="space-y-4">
          {activeCompiled.elementCount === 0 ? (
            <EmptyState
              compact
              title="No wireframe elements to export"
              description="Draw frames, inputs, cards, or buttons on the canvas first to generate React + Tailwind TSX."
              actionLabel="Back to canvas"
              onAction={onClose}
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
              {/* Left: Generated React + Tailwind TSX */}
              <div className="flex flex-col rounded-[10px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface-muted)] overflow-hidden">
                <div className="flex items-center justify-between px-3.5 py-2 border-b border-[var(--velum-border)] text-[11px] font-mono text-[var(--velum-ink-muted)] bg-[var(--velum-surface-subtle)]">
                  <span>{activeCompiled.componentName}.tsx</span>
                  <span>React + Tailwind CSS</span>
                </div>
                <pre
                  data-testid="compiled-code-block"
                  className="flex-1 h-[54vh] min-h-[340px] overflow-auto velum-thin-scroll p-4 text-[var(--velum-ink)] font-mono text-xs leading-relaxed"
                >
                  {activeCompiled.code}
                </pre>
              </div>

              {/* Right: CSP-Safe Offline Deterministic Live Preview */}
              <div className="flex flex-col rounded-[10px] border border-[var(--velum-border-strong)] bg-[var(--velum-canvas-bg)] overflow-hidden">
                <div className="flex items-center justify-between px-3.5 py-2 border-b border-[var(--velum-border)] text-[11px] text-[var(--velum-ink-muted)] bg-[var(--velum-surface-subtle)]">
                  <span className="font-semibold text-[var(--velum-ink)]">
                    Live Interactive Preview
                  </span>
                  <span className="font-mono-tabular tabular-nums">
                    {WIDTH_PRESETS.find((w) => w.id === widthMode)?.px} · {previewTheme}
                  </span>
                </div>
                <div className="flex-1 h-[54vh] min-h-[340px] overflow-auto velum-thin-scroll p-3 flex justify-center items-start">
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
                    className="h-full min-h-[310px] rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] shadow-[var(--shadow-l1)] transition-all duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]"
                  />
                </div>
              </div>
            </div>
          )}
        </DialogBody>

        <DialogFooter className="justify-between">
          <span className="text-[11.5px] text-[var(--velum-ink-muted)]">
            Component:{' '}
            <code className="font-mono font-semibold text-[var(--velum-ink)]">
              {activeCompiled.componentName}.tsx
            </code>
          </span>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="sm"
              data-testid="download-wireframe-code-btn"
              onClick={handleDownload}
            >
              Download .tsx
            </Button>
            <Button
              variant="primary"
              size="sm"
              data-testid="copy-wireframe-code-btn"
              onClick={handleCopy}
            >
              {copied ? 'Copied to Clipboard!' : 'Copy Code'}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
