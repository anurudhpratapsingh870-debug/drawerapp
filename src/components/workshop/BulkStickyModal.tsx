import React, { useEffect, useMemo, useState } from 'react';
import { ExcalidrawElement } from '../../types/excalidraw';
import {
  detectBulkStickyColumns,
  parseBulkStickies,
  HUDDLE_STICKY_COLORS,
  HUDDLE_STICKY_COLOR_LABELS,
} from '../../utils/huddleEngine';
import { canvasAudio } from '../../utils/canvasAudioEngine';
import { IconClose, IconSpark, IconSticky } from '../icons/VelumIcons';

export interface BulkStickyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInsertStickies: (stickies: ExcalidrawElement[], label?: string) => void;
  viewportCenter: { x: number; y: number };
  currentUserName?: string;
}

const PRESETS = [
  {
    label: 'Sprint Retro',
    text: `What went well this sprint\nWhat could be improved\nQuestions & blockers\nAction items for next cycle`,
  },
  {
    label: 'Feature Ideation',
    text: `Instant full-text global search\nCustom design tokens\nReal-time presence avatars\n1-click PDF/PPTX export\nMulti-layer undo/redo tree`,
  },
  {
    label: 'CSV Feedback',
    text: `Feedback\tAuthor\tTag\tColor\nOnboarding step 2 feels slow\tMaya\t#ux\tamber\nExport PDF drops dark theme\tAlex\t#bug\tpink\nLove live voting reveal\tPriya\t#win\tgreen`,
  },
];

export function BulkStickyModal({
  isOpen,
  onClose,
  onInsertStickies,
  viewportCenter,
  currentUserName = 'Facilitator',
}: BulkStickyModalProps) {
  const [text, setText] = useState('');
  const [columns, setColumns] = useState(4);
  const [selectedColor, setSelectedColor] = useState<string>('rainbow');
  const [addJitter, setAddJitter] = useState(true);
  const [skipHeader, setSkipHeader] = useState(true);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const detectedCols = useMemo(() => detectBulkStickyColumns(text), [text]);
  const isMultiCol = detectedCols.delimiter !== 'lines' && detectedCols.columnCount >= 2;
  const shouldSkipHeader = isMultiCol && skipHeader && detectedCols.hasHeaderLikely;

  if (!isOpen) return null;

  const rawLineCount = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0).length;
  const lineCount = shouldSkipHeader ? Math.max(0, rawLineCount - 1) : rawLineCount;

  const handleSpawn = () => {
    if (!text.trim() || lineCount === 0) return;

    const stickies = parseBulkStickies(text, {
      originX: Math.round(viewportCenter.x - (columns * (180 + 24)) / 2),
      originY: Math.round(viewportCenter.y - 120),
      columns,
      defaultColor: selectedColor,
      author: currentUserName,
      addJitter,
      skipHeader: shouldSkipHeader,
      mapColumns: isMultiCol,
    });

    onInsertStickies(stickies, `Bulk added ${stickies.length} stickies`);
    canvasAudio.play('thud');
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="bulk-sticky-modal"
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-[520px] rounded-[16px] bg-[var(--velum-surface)] border border-[var(--velum-border)] shadow-[0_12px_32px_rgba(0,0,0,0.18)] p-5 space-y-4 velum-animate-in">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--velum-border)] pb-3">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-[8px] bg-amber-500/15 text-amber-600 flex items-center justify-center">
              <IconSticky className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-[14px] font-semibold text-[var(--velum-ink)]">
                Bulk Add Sticky Notes
              </h3>
              <p className="text-[11px] text-[var(--velum-ink-muted)]">
                Paste lines or spreadsheet rows (Text · Author · #Tag · Color).
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="bulk-sticky-close-btn"
            aria-label="Close Bulk Add Sticky Notes"
            title="Close"
            onClick={onClose}
            className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
          >
            <IconClose className="w-4 h-4" />
          </button>
        </div>

        {/* Preset quick buttons */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px] text-[var(--velum-ink-muted)] mr-1">Templates:</span>
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => setText(p.text)}
              className="h-5.5 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/70 hover:bg-[var(--velum-surface-muted)] text-[10.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer transition-colors"
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Text Area */}
        <div className="space-y-1.5">
          <textarea
            data-testid="bulk-sticky-textarea"
            rows={7}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault();
                handleSpawn();
              }
            }}
            placeholder="Paste lines or TSV/CSV rows: Text | Author | #tag | color&#10;Press ⌘+Enter to spawn instantly."
            className="w-full p-3 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-bg)] font-sans text-[12.5px] text-[var(--velum-ink)] focus:outline-none focus:ring-1 focus:ring-[var(--velum-accent)] resize-none"
          />
          <div className="flex items-center justify-between text-[11px] text-[var(--velum-ink-muted)] px-1 gap-2 flex-wrap">
            <span className="font-mono-tabular">
              {lineCount} sticky {lineCount === 1 ? 'note' : 'notes'} ready
            </span>
            {isMultiCol ? (
              <div className="flex items-center gap-2">
                <span className="text-[var(--velum-accent)] font-medium">
                  Detected {detectedCols.columnCount} {detectedCols.delimiter.toUpperCase()} cols
                </span>
                {detectedCols.hasHeaderLikely && (
                  <label className="inline-flex items-center gap-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={skipHeader}
                      onChange={(e) => setSkipHeader(e.target.checked)}
                      className="rounded accent-[var(--velum-accent)]"
                    />
                    <span>Skip header</span>
                  </label>
                )}
              </div>
            ) : (
              <span>Tab / CSV columns auto-map</span>
            )}
          </div>
        </div>

        {/* Layout & Color Controls */}
        <div className="grid grid-cols-2 gap-3 pt-1 border-t border-[var(--velum-border)]">
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-[var(--velum-ink-secondary)]">
              Columns across: <span className="font-semibold text-[var(--velum-ink)]">{columns}</span>
            </label>
            <input
              type="range"
              min={2}
              max={6}
              value={columns}
              onChange={(e) => setColumns(Number(e.target.value))}
              className="w-full accent-[var(--velum-accent)] cursor-pointer"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-medium text-[var(--velum-ink-secondary)]">
              Color Palette:{' '}
              <span className="font-semibold text-[var(--velum-ink)]">
                {selectedColor === 'rainbow'
                  ? 'Rainbow Cycle'
                  : HUDDLE_STICKY_COLOR_LABELS[selectedColor] || selectedColor}
              </span>
            </label>
            <div className="flex items-center gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => setSelectedColor('rainbow')}
                title="Rainbow Cycle"
                aria-label="Rainbow Cycle color palette"
                className={`w-6 h-6 rounded-full border cursor-pointer ${
                  selectedColor === 'rainbow'
                    ? 'ring-2 ring-[var(--velum-accent)] border-white'
                    : 'border-black/20'
                }`}
                style={{
                  background: 'linear-gradient(135deg, #fef08a, #bbf7d0, #bfdbfe, #fbcfe8)',
                }}
              />
              {HUDDLE_STICKY_COLORS.map((c) => {
                const colorLabel = HUDDLE_STICKY_COLOR_LABELS[c] || c;
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setSelectedColor(c)}
                    title={colorLabel}
                    aria-label={`${colorLabel} sticky color`}
                    className={`w-6 h-6 rounded-full border cursor-pointer ${
                      selectedColor === c
                        ? 'ring-2 ring-[var(--velum-accent)] border-white'
                        : 'border-black/20'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between pt-1">
          <label className="flex items-center gap-2 cursor-pointer text-[11.5px] text-[var(--velum-ink-secondary)]">
            <input
              type="checkbox"
              checked={addJitter}
              onChange={(e) => setAddJitter(e.target.checked)}
              className="rounded accent-[var(--velum-accent)]"
            />
            <span>Organic slight angle jitter</span>
          </label>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--velum-border)]">
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-3 rounded-[8px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[12px] font-medium text-[var(--velum-ink-secondary)] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            data-testid="bulk-sticky-spawn-btn"
            disabled={lineCount === 0}
            onClick={handleSpawn}
            className="h-8 px-4 rounded-[8px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] disabled:opacity-40 text-[var(--velum-on-accent)] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-sm transition-colors"
          >
            <IconSpark className="w-3.5 h-3.5" />
            <span>Spawn {lineCount} Sticky {lineCount === 1 ? 'Note' : 'Notes'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
