import React, { useState } from 'react';
import { CompiledReactComponent } from '../../utils/wireframeCodeCompiler';
import { canvasAudio } from '../../utils/canvasAudioEngine';

interface WireframeCodeExportModalProps {
  compiled: CompiledReactComponent;
  onClose: () => void;
}

export function WireframeCodeExportModal({ compiled, onClose }: WireframeCodeExportModalProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(compiled.code);
    setCopied(true);
    canvasAudio.play('pop');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([compiled.code], { type: 'text/javascript' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${compiled.componentName}.tsx`;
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
        className="w-full max-w-2xl rounded-[24px] bg-[#ffffff] dark:bg-[#141416] border border-[#e6e6e6] dark:border-[#2a2a2e] p-6 shadow-[0_12px_32px_rgba(0,0,0,0.18)] text-[#000000] dark:text-[#ffffff] space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3.5 border-b border-[#e6e6e6] dark:border-[#2a2a2e]">
          <div>
            <h2 className="font-display text-[17px] font-semibold tracking-[-0.02em] text-[#000000] dark:text-[#ffffff]">
              React + Tailwind Code Export
            </h2>
            <p className="text-xs text-[#000000]/65 dark:text-white/65">
              Compiled from {compiled.elementCount} wireframe element{compiled.elementCount === 1 ? '' : 's'}
            </p>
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

        <div className="relative">
          <pre
            data-testid="compiled-code-block"
            className="max-h-[50vh] overflow-auto p-4 rounded-[12px] bg-[#0a0a0b] text-[#f5f5f7] font-mono text-xs leading-relaxed border border-[#2a2a2e]"
          >
            {compiled.code}
          </pre>
        </div>

        <div className="flex items-center justify-between pt-2">
          <span className="text-[11px] text-[#000000]/65 dark:text-white/65">
            Component: <code className="font-bold text-[#000000] dark:text-[#ffffff]">{compiled.componentName}.tsx</code>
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
