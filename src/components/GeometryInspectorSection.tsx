import React, { useEffect, useState } from 'react';
import { ExcalidrawElement, ImageMaskMode } from '../types/excalidraw';
import { BoundsRect, computeWrappedTextHeight } from '../utils/excalidrawGeometry';
import {
  IconFlipHorizontal,
  IconFlipVertical,
  IconLock,
  IconRotateCcw,
  IconUnlock,
} from './icons/VelumIcons';

interface GeometryInspectorSectionProps {
  selectedElements: ExcalidrawElement[];
  selectionBounds: BoundsRect;
  onCommitSinglePatch: (patch: Partial<ExcalidrawElement>) => void;
  onCommitSingleGeometry: (nextEl: ExcalidrawElement) => void;
  onCommitGroupMove: (dx: number, dy: number) => void;
  onCommitGroupResize: (targetWidth: number, targetHeight: number) => void;
  onCommitGroupRotate: (angleRad: number) => void;
  onFlip: (axis: 'horizontal' | 'vertical') => void;
  onTableAction: (action: 'addRow' | 'addCol' | 'removeRow' | 'removeCol') => void;
}

type FieldKey = 'x' | 'y' | 'w' | 'h' | 'rot';

export function GeometryInspectorSection({
  selectedElements,
  selectionBounds,
  onCommitSinglePatch,
  onCommitSingleGeometry,
  onCommitGroupMove,
  onCommitGroupResize,
  onCommitGroupRotate,
  onFlip,
  onTableAction,
}: GeometryInspectorSectionProps) {
  const isSingle = selectedElements.length === 1;
  const single = isSingle ? selectedElements[0] : null;
  const isLocked = selectedElements.every((el) => Boolean(el.locked));

  const currentX = Math.round(selectionBounds.minX);
  const currentY = Math.round(selectionBounds.minY);
  const currentW = Math.round(selectionBounds.width);
  const currentH = Math.round(selectionBounds.height);
  const currentRot = isSingle
    ? Math.round((((single!.angle || 0) * 180) / Math.PI + 360) % 360)
    : 0;

  const [focusedField, setFocusedField] = useState<FieldKey | null>(null);
  const [drafts, setDrafts] = useState<Record<FieldKey, string>>({
    x: String(currentX),
    y: String(currentY),
    w: String(currentW),
    h: String(currentH),
    rot: String(currentRot),
  });

  useEffect(() => {
    setDrafts((prev) => ({
      x: focusedField === 'x' ? prev.x : String(currentX),
      y: focusedField === 'y' ? prev.y : String(currentY),
      w: focusedField === 'w' ? prev.w : String(currentW),
      h: focusedField === 'h' ? prev.h : String(currentH),
      rot: focusedField === 'rot' ? prev.rot : String(currentRot),
    }));
  }, [currentX, currentY, currentW, currentH, currentRot, focusedField]);

  const isRatioLocked = single
    ? single.type === 'image'
      ? single.aspectRatioLocked !== false
      : Boolean(single.aspectRatioLocked)
    : false;

  const resetFieldDraft = (key: FieldKey) => {
    const map: Record<FieldKey, number> = {
      x: currentX,
      y: currentY,
      w: currentW,
      h: currentH,
      rot: currentRot,
    };
    setDrafts((prev) => ({ ...prev, [key]: String(map[key]) }));
  };

  const commitField = (key: FieldKey) => {
    const raw = drafts[key].trim();
    const parsed = Number(raw);
    if (!raw || !Number.isFinite(parsed)) {
      resetFieldDraft(key);
      return;
    }

    if (!isSingle || !single) {
      if (key === 'x') {
        const dx = parsed - currentX;
        if (dx !== 0) onCommitGroupMove(dx, 0);
      } else if (key === 'y') {
        const dy = parsed - currentY;
        if (dy !== 0) onCommitGroupMove(0, dy);
      } else if (key === 'w') {
        const targetW = Math.max(24, parsed);
        onCommitGroupResize(targetW, selectionBounds.height);
      } else if (key === 'h') {
        const targetH = Math.max(24, parsed);
        onCommitGroupResize(selectionBounds.width, targetH);
      } else if (key === 'rot') {
        onCommitGroupRotate((parsed * Math.PI) / 180);
      }
      return;
    }

    if (single.locked) {
      resetFieldDraft(key);
      return;
    }

    if (key === 'x') {
      const dx = parsed - selectionBounds.minX;
      onCommitSinglePatch({ x: single.x + dx });
      return;
    }
    if (key === 'y') {
      const dy = parsed - selectionBounds.minY;
      onCommitSinglePatch({ y: single.y + dy });
      return;
    }
    if (key === 'rot') {
      onCommitSinglePatch({ angle: (parsed * Math.PI) / 180 });
      return;
    }

    const isConnector = single.type === 'arrow' || single.type === 'line';
    if (key === 'w') {
      const minW = isConnector ? 0 : single.type === 'text' ? 48 : 16;
      const targetW = Math.max(minW, parsed);
      if (isConnector) {
        const pts =
          single.points && single.points.length >= 2
            ? single.points
            : [
                { x: 0, y: 0 },
                { x: single.width, y: single.height },
              ];
        const minX = selectionBounds.minX;
        const oldW = selectionBounds.width;
        const mapX = (wx: number) =>
          oldW > 0 ? minX + ((wx - minX) / oldW) * targetW : minX + (wx - minX === 0 ? 0 : targetW);
        const worldPts = pts.map((p, idx) => ({
          x: idx === pts.length - 1 && oldW === 0 ? minX + targetW : mapX(single.x + p.x),
          y: single.y + p.y,
        }));
        const first = worldPts[0];
        const last = worldPts[worldPts.length - 1];
        onCommitSingleGeometry({
          ...single,
          x: first.x,
          y: first.y,
          width: last.x - first.x,
          height: last.y - first.y,
          points: worldPts.map((wp) => ({ x: wp.x - first.x, y: wp.y - first.y })),
          controlPoint: single.controlPoint
            ? { x: mapX(single.x + single.controlPoint.x) - first.x, y: single.y + single.controlPoint.y - first.y }
            : null,
          version: single.version + 1,
        });
        return;
      }

      const patch: Partial<ExcalidrawElement> = { width: targetW };
      if (isRatioLocked && selectionBounds.width > 0 && selectionBounds.height > 0) {
        patch.height = Math.max(16, Math.round(targetW * (selectionBounds.height / selectionBounds.width)));
      } else if (single.type === 'text') {
        const reqH = computeWrappedTextHeight(
          single.text || '',
          targetW,
          single.fontSize || 20,
          single.fontFamily
        );
        patch.height = Math.max(reqH, Math.round(selectionBounds.height));
      }
      onCommitSinglePatch(patch);
      return;
    }

    if (key === 'h') {
      const minH = isConnector ? 0 : single.type === 'text' ? 24 : 16;
      const targetH = Math.max(minH, parsed);
      if (isConnector) {
        const pts =
          single.points && single.points.length >= 2
            ? single.points
            : [
                { x: 0, y: 0 },
                { x: single.width, y: single.height },
              ];
        const minY = selectionBounds.minY;
        const oldH = selectionBounds.height;
        const mapY = (wy: number) =>
          oldH > 0 ? minY + ((wy - minY) / oldH) * targetH : minY + (wy - minY === 0 ? 0 : targetH);
        const worldPts = pts.map((p, idx) => ({
          x: single.x + p.x,
          y: idx === pts.length - 1 && oldH === 0 ? minY + targetH : mapY(single.y + p.y),
        }));
        const first = worldPts[0];
        const last = worldPts[worldPts.length - 1];
        onCommitSingleGeometry({
          ...single,
          x: first.x,
          y: first.y,
          width: last.x - first.x,
          height: last.y - first.y,
          points: worldPts.map((wp) => ({ x: wp.x - first.x, y: wp.y - first.y })),
          controlPoint: single.controlPoint
            ? { x: single.x + single.controlPoint.x - first.x, y: mapY(single.y + single.controlPoint.y) - first.y }
            : null,
          version: single.version + 1,
        });
        return;
      }

      const patch: Partial<ExcalidrawElement> = { height: targetH };
      if (isRatioLocked && selectionBounds.width > 0 && selectionBounds.height > 0) {
        patch.width = Math.max(16, Math.round(targetH * (selectionBounds.width / selectionBounds.height)));
      }
      onCommitSinglePatch(patch);
    }
  };

  return (
    <div className="pt-2.5 border-t border-[var(--velum-border)] space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
          {isSingle ? 'Geometry' : `Group Geometry (${selectedElements.length})`}
        </span>
        <div className="flex items-center gap-1">
          {isSingle && single && single.type !== 'arrow' && single.type !== 'line' && (
            <button
              type="button"
              data-testid="inspector-aspect-lock"
              title={isRatioLocked ? 'Unlock aspect ratio' : 'Lock aspect ratio'}
              aria-label={isRatioLocked ? 'Unlock aspect ratio' : 'Lock aspect ratio'}
              aria-pressed={isRatioLocked}
              onClick={() => onCommitSinglePatch({ aspectRatioLocked: !isRatioLocked })}
              className={`w-6 h-6 rounded-[6px] flex items-center justify-center transition-colors cursor-pointer ${
                isRatioLocked
                  ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                  : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
              }`}
            >
              {isRatioLocked ? <IconLock className="w-3 h-3" /> : <IconUnlock className="w-3 h-3" />}
            </button>
          )}
          <button
            type="button"
            title="Flip horizontal (⇧H)"
            aria-label="Flip horizontal"
            onClick={() => onFlip('horizontal')}
            className="w-6 h-6 rounded-[6px] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] flex items-center justify-center transition-colors cursor-pointer"
          >
            <IconFlipHorizontal className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Flip vertical (⇧V)"
            aria-label="Flip vertical"
            onClick={() => onFlip('vertical')}
            className="w-6 h-6 rounded-[6px] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] flex items-center justify-center transition-colors cursor-pointer"
          >
            <IconFlipVertical className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        {(
          [
            { label: 'X', key: 'x' as FieldKey, testId: 'geom-input-x' },
            { label: 'Y', key: 'y' as FieldKey, testId: 'geom-input-y' },
            { label: 'W', key: 'w' as FieldKey, testId: 'geom-input-w' },
            { label: 'H', key: 'h' as FieldKey, testId: 'geom-input-h' },
          ] as const
        ).map((field) => (
          <label
            key={field.key}
            className="flex items-center gap-1.5 px-2 py-1.5 rounded-[8px] bg-[var(--velum-surface-muted)] border border-transparent focus-within:border-[var(--velum-accent)] focus-within:bg-[var(--velum-surface)] transition-colors"
          >
            <span className="text-[10px] font-mono-tabular text-[var(--velum-ink-muted)]">{field.label}</span>
            <input
              type="text"
              inputMode="decimal"
              data-testid={field.testId}
              aria-label={`Geometry ${field.label}`}
              disabled={isLocked}
              value={drafts[field.key]}
              onFocus={(e) => {
                setFocusedField(field.key);
                e.currentTarget.select();
              }}
              onChange={(e) => setDrafts((prev) => ({ ...prev, [field.key]: e.target.value }))}
              onBlur={() => {
                setFocusedField(null);
                commitField(field.key);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitField(field.key);
                  e.currentTarget.blur();
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  resetFieldDraft(field.key);
                  setFocusedField(null);
                  e.currentTarget.blur();
                }
              }}
              className="w-full bg-transparent text-[11px] font-mono-tabular text-[var(--velum-ink)] focus:outline-none disabled:opacity-50"
            />
          </label>
        ))}
      </div>

      <label className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-[8px] bg-[var(--velum-surface-muted)] border border-transparent focus-within:border-[var(--velum-accent)] focus-within:bg-[var(--velum-surface)] transition-colors">
        <span className="text-[10.5px] font-medium text-[var(--velum-ink-muted)]">Rotation</span>
        <div className="flex items-center gap-0.5">
          <input
            type="text"
            inputMode="decimal"
            data-testid="geom-input-rot"
            aria-label="Geometry Rotation"
            disabled={isLocked}
            value={drafts.rot}
            onFocus={(e) => {
              setFocusedField('rot');
              e.currentTarget.select();
            }}
            onChange={(e) => setDrafts((prev) => ({ ...prev, rot: e.target.value }))}
            onBlur={() => {
              setFocusedField(null);
              commitField('rot');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commitField('rot');
                e.currentTarget.blur();
              } else if (e.key === 'Escape') {
                e.preventDefault();
                resetFieldDraft('rot');
                setFocusedField(null);
                e.currentTarget.blur();
              }
            }}
            className="w-12 text-right bg-transparent text-[11px] font-mono-tabular text-[var(--velum-ink)] focus:outline-none disabled:opacity-50"
          />
          <span className="text-[10.5px] font-mono-tabular text-[var(--velum-ink-muted)]">°</span>
        </div>
      </label>

      {/* Image Masking, Crop & Native Aspect Reset */}
      {isSingle && single?.type === 'image' && (
        <div className="pt-2 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[var(--velum-ink-secondary)]">
              Image mask &amp; crop
            </span>
            {single.naturalWidth && single.naturalHeight && (
              <button
                type="button"
                data-testid="image-reset-size"
                onClick={() => {
                  const maxResetW = 480;
                  const scale = single.naturalWidth! > maxResetW ? maxResetW / single.naturalWidth! : 1;
                  onCommitSinglePatch({
                    width: Math.max(48, Math.round(single.naturalWidth! * scale)),
                    height: Math.max(36, Math.round(single.naturalHeight! * scale)),
                    aspectRatioLocked: true,
                    imageCrop: undefined,
                  });
                }}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[6px] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[10px] font-medium transition-colors cursor-pointer"
              >
                <IconRotateCcw className="w-2.5 h-2.5" />
                <span>Reset</span>
              </button>
            )}
          </div>
          <div className="grid grid-cols-4 gap-0.5 p-0.5 rounded-[8px] bg-[var(--velum-surface-muted)]">
            {(['rect', 'rounded', 'circle', 'frame'] as ImageMaskMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onCommitSinglePatch({ imageMask: m })}
                className={`py-1 rounded-[6px] text-[10px] capitalize transition-all cursor-pointer ${
                  (single.imageMask || 'rect') === m
                    ? 'bg-[var(--velum-segment-active)] text-[var(--velum-accent)] font-semibold shadow-[var(--velum-shadow-xs)]'
                    : 'text-[var(--velum-ink-secondary)] font-medium'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between text-[11px] text-[var(--velum-ink-muted)]">
              <span>Crop zoom</span>
              <span className="font-mono-tabular">
                {Math.round((single.imageCrop?.left || 0) * 100)}%
              </span>
            </div>
            <input
              type="range"
              aria-label="Crop zoom"
              min={0}
              max={35}
              value={Math.round((single.imageCrop?.left || 0) * 100)}
              onChange={(e) => {
                const inset = Number(e.target.value) / 100;
                onCommitSinglePatch({
                  imageCrop:
                    inset <= 0
                      ? undefined
                      : { left: inset, top: inset, right: inset, bottom: inset },
                });
              }}
              className="velum-slider"
              style={{
                background: `linear-gradient(to right, var(--velum-accent) 0%, var(--velum-accent) ${Math.round(((single.imageCrop?.left || 0) * 100 / 35) * 100)}%, var(--velum-border-strong) ${Math.round(((single.imageCrop?.left || 0) * 100 / 35) * 100)}%, var(--velum-border-strong) 100%)`,
              }}
            />
          </div>
        </div>
      )}

      {/* Native Table Row/Col Controls */}
      {isSingle && single?.type === 'table' && (
        <div className="pt-2 space-y-1.5">
          <div className="text-[11px] font-medium text-[var(--velum-ink-secondary)]">
            Table structure
          </div>
          <div className="grid grid-cols-2 gap-1">
            <button type="button" onClick={() => onTableAction('addRow')} className="py-1.5 rounded-[7px] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[11px] font-medium cursor-pointer">+ Row</button>
            <button type="button" onClick={() => onTableAction('addCol')} className="py-1.5 rounded-[7px] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[11px] font-medium cursor-pointer">+ Col</button>
            <button type="button" onClick={() => onTableAction('removeRow')} className="py-1.5 rounded-[7px] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-danger)]/10 hover:text-[var(--velum-danger)] text-[11px] font-medium cursor-pointer">− Row</button>
            <button type="button" onClick={() => onTableAction('removeCol')} className="py-1.5 rounded-[7px] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-danger)]/10 hover:text-[var(--velum-danger)] text-[11px] font-medium cursor-pointer">− Col</button>
          </div>
        </div>
      )}

      {/* Frame Speaker Notes for Offline Presentation Mode */}
      {isSingle && single?.type === 'frame' && (
        <div className="pt-2 space-y-1.5">
          <div className="text-[11px] font-medium text-[var(--velum-ink-secondary)]">
            Speaker notes
          </div>
          <textarea
            rows={3}
            value={single.speakerNotes || ''}
            onChange={(e) => onCommitSinglePatch({ speakerNotes: e.target.value })}
            placeholder="Private talking points shown during Presentation mode..."
            className="w-full p-2 rounded-[9px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[11.5px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)] focus:bg-[var(--velum-surface)] resize-none transition-colors"
          />
        </div>
      )}
    </div>
  );
}
