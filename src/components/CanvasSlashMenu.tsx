import React, { useEffect, useState } from 'react';
import {
  SLASH_COMMANDS,
  SlashCommandDef,
  SlashCommandId,
  filterSlashCommands,
  looksLikeFlowSyntax,
  parseFlowChainSegments,
} from '../utils/usabilityEngine';

interface CanvasSlashMenuProps {
  /** 'standalone' when triggered by typing `/` directly on canvas; 'inline' when typing inside text box */
  mode: 'standalone' | 'inline';
  anchorX: number;
  anchorY: number;
  viewportWidth: number;
  viewportHeight: number;
  inlineText?: string;
  onSelectCommand: (commandId: SlashCommandId, rawArgs?: string) => void;
  onSpawnFlowChain: (flowText: string) => void;
  onClose: () => void;
}

export function CanvasSlashMenu({
  mode,
  anchorX,
  anchorY,
  viewportWidth,
  viewportHeight,
  inlineText = '',
  onSelectCommand,
  onSpawnFlowChain,
  onClose,
}: CanvasSlashMenuProps) {
  const [standaloneInput, setStandaloneInput] = useState('/');
  const [activeIdx, setActiveIdx] = useState(0);

  const effectiveText = mode === 'standalone' ? standaloneInput : inlineText;
  const trimmed = effectiveText.trim();
  const isSlashMode = trimmed.startsWith('/');
  const isFlowMode = !isSlashMode && looksLikeFlowSyntax(trimmed);

  const matchingCommands: SlashCommandDef[] = isSlashMode
    ? filterSlashCommands(trimmed)
    : mode === 'standalone' && !trimmed
    ? SLASH_COMMANDS
    : [];

  const spaceIdx = trimmed.indexOf(' ');
  const rawArgs = spaceIdx === -1 ? '' : trimmed.slice(spaceIdx + 1).trim();

  useEffect(() => {
    setActiveIdx(0);
  }, [effectiveText]);

  useEffect(() => {
    if (mode !== 'standalone') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [mode, onClose]);

  if (mode === 'inline' && !isSlashMode && !isFlowMode) return null;
  if (mode === 'inline' && isSlashMode && matchingCommands.length === 0) return null;

  const menuW = Math.min(340, viewportWidth - 24);
  const left = Math.max(12, Math.min(viewportWidth - menuW - 12, anchorX));
  const top = Math.max(72, Math.min(viewportHeight - 280, anchorY));

  const flowSegments = isFlowMode ? parseFlowChainSegments(trimmed) : [];

  return (
    <div
      data-testid="canvas-slash-menu"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      style={{ left: `${left}px`, top: `${top}px`, width: `${menuW}px` }}
      className="fixed z-50 oc-floating-paper oc-popover-panel !rounded-[18px] overflow-hidden text-[var(--velum-ink)] velum-animate-in"
    >
      {mode === 'standalone' && (
        <div className="px-3 py-2 border-b border-[var(--velum-border)]/80 bg-[var(--velum-surface-muted)]/50">
          <input
            autoFocus
            type="text"
            aria-label="Quick insert command or A -> B -> C flow"
            value={standaloneInput}
            onChange={(e) => setStandaloneInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown' && matchingCommands.length > 0) {
                e.preventDefault();
                setActiveIdx((i) => (i + 1) % matchingCommands.length);
              } else if (e.key === 'ArrowUp' && matchingCommands.length > 0) {
                e.preventDefault();
                setActiveIdx((i) => (i - 1 + matchingCommands.length) % matchingCommands.length);
              } else if (e.key === 'Enter') {
                e.preventDefault();
                if (isFlowMode) {
                  onSpawnFlowChain(trimmed);
                } else if (matchingCommands[activeIdx]) {
                  onSelectCommand(matchingCommands[activeIdx].id, rawArgs);
                }
              } else if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
              }
            }}
            placeholder="Type /table 3x4 or Auth -> API -> DB..."
            className="w-full bg-transparent text-[12.5px] font-medium text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none"
          />
        </div>
      )}

      {isFlowMode && (
        <div className="p-2.5 flex items-center justify-between gap-2 bg-[var(--velum-accent-soft)]/55">
          <div className="min-w-0">
            <div className="text-[11.5px] font-semibold text-[var(--velum-accent)] truncate">
              Convert to {flowSegments.length}-step flow diagram
            </div>
            <div className="text-[11px] text-[var(--velum-ink-muted)] truncate mt-0.5">
              {flowSegments.map((s) => s.label).join(' → ')}
            </div>
          </div>
          <button
            type="button"
            data-testid="spawn-flow-chain-btn"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onSpawnFlowChain(trimmed)}
            className="h-7 px-3 rounded-full bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            Build flow
          </button>
        </div>
      )}

      {matchingCommands.length > 0 && (
        <div className="p-1.5 max-h-64 overflow-y-auto velum-thin-scroll space-y-0.5">
          <div className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
            {mode === 'standalone' ? 'Quick Insert · or type A -> B' : 'Canvas Commands'}
          </div>
          {matchingCommands.map((cmd, idx) => {
            const active = idx === activeIdx;
            return (
              <button
                key={cmd.id}
                type="button"
                data-testid={`slash-cmd-${cmd.id}`}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActiveIdx(idx)}
                onClick={() => onSelectCommand(cmd.id, rawArgs)}
                className={`w-full px-2.5 py-2 rounded-[10px] text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                    : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-[12px] font-semibold leading-tight truncate">{cmd.label}</div>
                  <div className="text-[11px] text-[var(--velum-ink-muted)] truncate mt-0.5">
                    {cmd.hint}
                  </div>
                </div>
                <span className="font-mono-tabular text-[11px] text-[var(--velum-ink-muted)] shrink-0">
                  {cmd.trigger}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
