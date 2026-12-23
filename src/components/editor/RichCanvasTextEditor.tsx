import React, { useMemo } from 'react';
import { ExcalidrawElement } from '../../types/excalidraw';
import { computePointOnConnector } from '../../utils/canvasProEngine';
import {
  resolveDefaultTextAlign,
  resolveDefaultVerticalAlign,
} from '../../utils/canvasRichTextRenderer';
import { getNormalizedBounds } from '../../utils/excalidrawEngine';
import { adaptColorForTheme, rotatePoint } from '../../utils/excalidrawGeometry';
import {
  UNIFIED_TEXT_LINE_HEIGHT,
  applyAutoListTrigger,
  applyMentionSuggestion,
  computeStickySmartFontSize,
  detectActiveMentionQuery,
  getBlockHeadingScale,
  getEffectiveFontSize,
  getShapeSafeTextBox,
  handleEnterInListText,
  layoutRichTextLines,
  parseRichTextBlocks,
  resolveFontStack,
  sanitizePastedPlainText,
} from '../../utils/richTextEngine';
import { EditableTextSlot } from '../../utils/signatureCanvasRenderer';

export interface MentionCandidate {
  name: string;
  role?: string;
  color?: string;
}

export interface RichCanvasTextEditorProps {
  element: ExcalidrawElement;
  slot: EditableTextSlot;
  value: string;
  zoom: number;
  scrollX: number;
  scrollY: number;
  theme: 'light' | 'dark';
  canvasSurfaceBg: string;
  mentionCandidates?: MentionCandidate[];
  textAreaRef: React.MutableRefObject<HTMLTextAreaElement | null>;
  selectionSnapshotRef: React.MutableRefObject<{ start: number; end: number }>;
  editingJustStartedRef: React.MutableRefObject<boolean>;
  onChangeValue: (nextVal: string) => void;
  onApplyInlineFormatShortcut: (kind: 'bold' | 'italic' | 'underline' | 'strike') => void;
  onOpenLinkPrompt: () => void;
  onCommit: () => void;
  onCancel: () => void;
  onTriggerFlowOrSlash: (rawText: string) => boolean;
  onTriggerSpawnRight: (elementId: string) => void;
  onTriggerSiblingSticky?: (elementId: string) => void;
}

let cachedMeasureCanvas: HTMLCanvasElement | null = null;

function getSharedMeasureContext(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  if (!cachedMeasureCanvas) {
    cachedMeasureCanvas = document.createElement('canvas');
  }
  return cachedMeasureCanvas.getContext('2d');
}

export function RichCanvasTextEditor({
  element,
  slot,
  value,
  zoom,
  scrollX,
  scrollY,
  theme,
  canvasSurfaceBg,
  mentionCandidates = [],
  textAreaRef,
  selectionSnapshotRef,
  editingJustStartedRef,
  onChangeValue,
  onApplyInlineFormatShortcut,
  onOpenLinkPrompt,
  onCommit,
  onCancel,
  onTriggerFlowOrSlash,
  onTriggerSpawnRight,
  onTriggerSiblingSticky,
}: RichCanvasTextEditorProps) {
  const [cursorPos, setCursorPos] = React.useState<number>(value.length);
  const [mentionIdx, setMentionIdx] = React.useState<number>(0);
  const geometry = useMemo(() => {
    const b = getNormalizedBounds(element);
    const angle = element.angle || 0;
    const isConnector = element.type === 'arrow' || element.type === 'line';
    const isC4Card =
      !isConnector &&
      Boolean(element.iconKey || element.subtitle) &&
      element.type === 'rectangle' &&
      b.width >= 110;

    const stroke = adaptColorForTheme(element.strokeColor, theme, 'stroke');
    const resolvedTextCol = element.textColor
      ? adaptColorForTheme(element.textColor, theme, 'stroke')
      : element.shapeVariant === 'wire-button'
      ? '#FFFFFF'
      : stroke;

    const measureCtx = getSharedMeasureContext();

    if (isConnector) {
      const lp = computePointOnConnector(element);
      const fontStack = resolveFontStack(element.fontFamily);
      const fontSize = getEffectiveFontSize({ ...element, text: value });
      const fontWeight = element.fontWeight === 'bold' ? '700' : '500';
      const fontStyle = element.fontStyle === 'italic' ? 'italic' : 'normal';
      const blocks = parseRichTextBlocks(value);
      const layout = layoutRichTextLines(
        blocks,
        380,
        fontSize,
        (txt) => {
          if (!measureCtx) return txt.length * fontSize * 0.58;
          measureCtx.font = `${fontStyle} ${fontWeight} ${fontSize}px ${fontStack}`;
          return measureCtx.measureText(txt).width;
        },
        { autoWidth: true }
      );
      const padX = 12;
      const padY = 5;
      const boxW = Math.max(96, Math.ceil(layout.maxLineWidth + padX * 2 + 8));
      const boxH = Math.max(
        Math.ceil(fontSize * UNIFIED_TEXT_LINE_HEIGHT + padY * 2),
        Math.ceil(layout.totalHeight + padY * 2)
      );
      const worldX = lp.x - boxW / 2;
      const worldY = lp.y - boxH / 2;
      return {
        worldX,
        worldY,
        boxW,
        boxH,
        angle: 0,
        fontSize,
        fontStack,
        fontWeight,
        fontStyle,
        textAlign: 'center' as const,
        paddingTop: padY,
        paddingX: padX,
        color: resolvedTextCol,
        isConnectorPill: true,
        isFrameHeader: false,
        isAutoWidthText: false,
      };
    }

    if (element.type === 'frame') {
      const isSection = element.frameStyle === 'section';
      const boxW = Math.max(160, Math.min(340, b.width - 28));
      const boxH = 28;
      return {
        worldX: isSection ? b.minX + 14 : b.minX + 8,
        worldY: isSection ? b.minY + 11 : b.minY - 28,
        boxW,
        boxH,
        angle: 0,
        fontSize: isSection ? 13.5 : 13,
        fontStack: resolveFontStack(2),
        fontWeight: '700' as const,
        fontStyle: 'normal',
        textAlign: 'left' as const,
        paddingTop: 3,
        paddingX: 6,
        color: isSection && element.textColor ? adaptColorForTheme(element.textColor, theme, 'stroke') : stroke,
        isConnectorPill: false,
        isFrameHeader: true,
        isAutoWidthText: false,
      };
    }

    if (isC4Card) {
      const isCylinder = element.shapeVariant === 'cylinder';
      const contentTop = isCylinder ? b.minY + Math.min(20, b.height * 0.24) : b.minY;
      const contentHeight = b.maxY - contentTop;
      const contentCenterY = contentTop + contentHeight / 2;
      const badgeSize = element.iconKey ? Math.min(34, Math.max(24, contentHeight * 0.44)) : 0;
      const textStartX = element.iconKey ? b.minX + 14 + badgeSize + 11 : b.minX + 14;
      const maxTextW = Math.max(60, b.maxX - textStartX - 10);
      const fSize = getEffectiveFontSize({ ...element, text: value });
      const fontStack = resolveFontStack(element.fontFamily);
      const hasDesc = Boolean(element.description);

      if (slot === 'subtitle') {
        const subSize = Math.max(10, fSize - 3);
        const slotH = Math.max(20, Math.ceil(subSize * UNIFIED_TEXT_LINE_HEIGHT + 4));
        const subY = hasDesc ? contentCenterY + 2 : contentCenterY + 10;
        return {
          worldX: textStartX,
          worldY: subY - slotH / 2,
          boxW: maxTextW,
          boxH: slotH,
          angle,
          fontSize: subSize,
          fontStack: '"JetBrains Mono", ui-monospace, monospace',
          fontWeight: '500',
          fontStyle: 'normal',
          textAlign: 'left' as const,
          paddingTop: 1,
          paddingX: 2,
          color: resolvedTextCol,
          isConnectorPill: false,
          isFrameHeader: false,
          isAutoWidthText: false,
        };
      }

      if (slot === 'description') {
        const descSize = 11;
        const slotH = Math.max(20, Math.ceil(descSize * UNIFIED_TEXT_LINE_HEIGHT + 4));
        const descY = contentCenterY + 19;
        return {
          worldX: textStartX,
          worldY: descY - slotH / 2,
          boxW: maxTextW,
          boxH: slotH,
          angle,
          fontSize: descSize,
          fontStack,
          fontWeight: '400',
          fontStyle: 'normal',
          textAlign: 'left' as const,
          paddingTop: 1,
          paddingX: 2,
          color: resolvedTextCol,
          isConnectorPill: false,
          isFrameHeader: false,
          isAutoWidthText: false,
        };
      }

      const titleY = hasDesc ? contentCenterY - 16 : element.subtitle ? contentCenterY - 9 : contentCenterY;
      const slotH = Math.max(24, Math.ceil(fSize * UNIFIED_TEXT_LINE_HEIGHT + 4));
      return {
        worldX: textStartX,
        worldY: titleY - slotH / 2,
        boxW: maxTextW,
        boxH: slotH,
        angle,
        fontSize: fSize,
        fontStack,
        fontWeight: element.fontWeight === 'normal' ? '600' : '700',
        fontStyle: element.fontStyle === 'italic' ? 'italic' : 'normal',
        textAlign: 'left' as const,
        paddingTop: 1,
        paddingX: 2,
        color: resolvedTextCol,
        isConnectorPill: false,
        isFrameHeader: false,
        isAutoWidthText: false,
      };
    }

    // Standard shape / sticky / standalone text
    const safeBox = getShapeSafeTextBox(element);
    const fontStack = resolveFontStack(element.fontFamily);
    const fontSize =
      element.type === 'sticky'
        ? computeStickySmartFontSize(value, b.width, b.height)
        : getEffectiveFontSize({ ...element, text: value });
    const fontWeight = element.fontWeight === 'bold' ? '700' : '500';
    const fontStyle = element.fontStyle === 'italic' ? 'italic' : 'normal';
    const textAlign = resolveDefaultTextAlign(element);
    const verticalAlign = resolveDefaultVerticalAlign(element);
    const isAutoWidthText = element.type === 'text' && element.textAutoWidth === true;

    const blocks = parseRichTextBlocks(value);
    const layout = layoutRichTextLines(
      blocks,
      safeBox.width,
      fontSize,
      (txt, run, blockKind) => {
        const hScale = blockKind ? getBlockHeadingScale(blockKind) : 1;
        const effSize = fontSize * hScale;
        if (!measureCtx) return txt.length * effSize * 0.56;
        const w = element.fontWeight === 'bold' || run.bold || hScale > 1 ? '700' : '500';
        const st = element.fontStyle === 'italic' || run.italic ? 'italic ' : '';
        measureCtx.font = `${st}${w} ${effSize}px ${fontStack}`;
        return measureCtx.measureText(txt).width;
      },
      { autoWidth: isAutoWidthText }
    );

    const contentH = layout.totalHeight;
    const boxW = isAutoWidthText
      ? Math.max(safeBox.width, Math.ceil(layout.maxLineWidth + 24))
      : safeBox.width;
    const boxH = Math.max(safeBox.height, Math.ceil(contentH + 4));

    const paddingTop =
      verticalAlign === 'top'
        ? 0
        : verticalAlign === 'bottom'
        ? Math.max(0, safeBox.height - contentH)
        : Math.max(0, (safeBox.height - contentH) / 2);

    return {
      worldX: safeBox.x,
      worldY: element.shapeVariant === 'actor' ? b.maxY - contentH - 8 : safeBox.y,
      boxW,
      boxH,
      angle,
      fontSize,
      fontStack,
      fontWeight,
      fontStyle,
      textAlign,
      paddingTop,
      paddingX: 0,
      color: resolvedTextCol,
      isConnectorPill: false,
      isFrameHeader: false,
      isAutoWidthText,
    };
  }, [element, slot, theme, value]);

  const b = getNormalizedBounds(element);
  const rotatedTopLeftWorld =
    geometry.angle !== 0
      ? rotatePoint({ x: geometry.worldX, y: geometry.worldY }, { x: b.centerX, y: b.centerY }, geometry.angle)
      : { x: geometry.worldX, y: geometry.worldY };
  const screenLeft = rotatedTopLeftWorld.x * zoom + scrollX;
  const screenTop = rotatedTopLeftWorld.y * zoom + scrollY;

  const activeMention = useMemo(() => {
    if (slot !== 'main' || element.type === 'frame' || mentionCandidates.length === 0) return null;
    return detectActiveMentionQuery(value, cursorPos);
  }, [slot, element.type, mentionCandidates.length, value, cursorPos]);

  const filteredMentions = useMemo(() => {
    if (!activeMention) return [];
    const q = activeMention.query.toLowerCase();
    return mentionCandidates
      .filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          (m.role && m.role.toLowerCase().includes(q))
      )
      .slice(0, 6);
  }, [activeMention, mentionCandidates]);

  React.useEffect(() => {
    setMentionIdx(0);
  }, [activeMention?.query, activeMention?.atIndex]);

  const insertSelectedMention = (candidate: MentionCandidate) => {
    if (!activeMention) return;
    const res = applyMentionSuggestion(value, activeMention.atIndex, cursorPos, candidate.name);
    onChangeValue(res.nextText);
    setCursorPos(res.nextCursor);
    selectionSnapshotRef.current = { start: res.nextCursor, end: res.nextCursor };
    window.requestAnimationFrame(() => {
      const cur = textAreaRef.current;
      if (cur) {
        cur.focus();
        cur.setSelectionRange(res.nextCursor, res.nextCursor);
      }
    });
  };

  const syncSelectionSnapshot = (el: HTMLTextAreaElement) => {
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    selectionSnapshotRef.current = { start, end };
    setCursorPos(end);
  };

  const firstBlock = parseRichTextBlocks(value)[0];
  const activeHeadingScale = firstBlock ? getBlockHeadingScale(firstBlock.kind) : 1;
  const effectiveDisplayFontSize = Math.round(geometry.fontSize * activeHeadingScale * 10) / 10;

  return (
    <>
    <textarea
      ref={textAreaRef}
      data-testid="canvas-inline-text-editor"
      aria-label={`Editing ${element.type} ${slot} text`}
      autoFocus
      value={value}
      onPointerDown={(e) => {
        e.stopPropagation();
      }}
      onMouseDown={(e) => {
        e.stopPropagation();
      }}
      onPointerMove={(e) => {
        e.stopPropagation();
      }}
      onMouseMove={(e) => {
        e.stopPropagation();
      }}
      onMouseUp={(e) => {
        e.stopPropagation();
        syncSelectionSnapshot(e.currentTarget);
      }}
      onClick={(e) => {
        e.stopPropagation();
        syncSelectionSnapshot(e.currentTarget);
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
      }}
      onWheel={(e) => {
        e.stopPropagation();
      }}
      onSelect={(e) => {
        syncSelectionSnapshot(e.currentTarget);
      }}
      onKeyUp={(e) => {
        syncSelectionSnapshot(e.currentTarget);
      }}
      onChange={(e) => {
        syncSelectionSnapshot(e.currentTarget);
        onChangeValue(e.target.value);
      }}
      onPaste={(e) => {
        e.stopPropagation();
        const plain = e.clipboardData?.getData('text/plain');
        if (plain !== undefined) {
          e.preventDefault();
          const sanitized = sanitizePastedPlainText(plain);
          const ta = e.currentTarget;
          const start = ta.selectionStart ?? ta.value.length;
          const end = ta.selectionEnd ?? start;
          const next = ta.value.slice(0, start) + sanitized + ta.value.slice(end);
          onChangeValue(next);
          const nextPos = start + sanitized.length;
          setCursorPos(nextPos);
          selectionSnapshotRef.current = { start: nextPos, end: nextPos };
          window.requestAnimationFrame(() => {
            if (textAreaRef.current) {
              textAreaRef.current.setSelectionRange(nextPos, nextPos);
            }
          });
        }
      }}
      onBlur={() => {
        if (editingJustStartedRef.current) {
          window.requestAnimationFrame(() => textAreaRef.current?.focus());
          return;
        }
        onCommit();
      }}
      onKeyDown={(e) => {
        // Isolate every key from global canvas shortcuts while typing
        e.stopPropagation();

        const ta = e.currentTarget;
        const start = ta.selectionStart ?? ta.value.length;
        const end = ta.selectionEnd ?? start;
        selectionSnapshotRef.current = { start, end };

        // Active @mention autocomplete navigation
        if (activeMention && filteredMentions.length > 0) {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setMentionIdx((i) => (i + 1) % filteredMentions.length);
            return;
          }
          if (e.key === 'ArrowUp') {
            e.preventDefault();
            setMentionIdx((i) => (i - 1 + filteredMentions.length) % filteredMentions.length);
            return;
          }
          if ((e.key === 'Enter' || e.key === 'Tab') && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
            e.preventDefault();
            insertSelectedMention(filteredMentions[mentionIdx] || filteredMentions[0]);
            return;
          }
        }

        // Escape commits non-empty text (or auto-prunes empty T) cleanly and returns to selected state
        if (e.key === 'Escape') {
          e.preventDefault();
          onCancel();
          return;
        }

        // Ctrl/Cmd + K opens Link popover instead of Command Palette
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
          e.preventDefault();
          onOpenLinkPrompt();
          return;
        }

        // Rich Inline Formatting Shortcuts: Cmd/Ctrl + B / I / U / Shift+X
        if ((e.metaKey || e.ctrlKey) && !e.altKey) {
          const lower = e.key.toLowerCase();
          if (lower === 'b') {
            e.preventDefault();
            onApplyInlineFormatShortcut('bold');
            return;
          }
          if (lower === 'i') {
            e.preventDefault();
            onApplyInlineFormatShortcut('italic');
            return;
          }
          if (lower === 'u') {
            e.preventDefault();
            onApplyInlineFormatShortcut('underline');
            return;
          }
          if (e.shiftKey && lower === 'x') {
            e.preventDefault();
            onApplyInlineFormatShortcut('strike');
            return;
          }
        }

        // Space auto-list trigger ("-", "1.", "[]") at start of line
        if (e.key === ' ' && !e.metaKey && !e.ctrlKey && !e.altKey && start === end) {
          const beforeCursor = value.slice(0, start);
          const lineStart = beforeCursor.lastIndexOf('\n') + 1;
          const linePrefix = beforeCursor.slice(lineStart);
          const replaced = applyAutoListTrigger(linePrefix);
          if (replaced !== null) {
            e.preventDefault();
            const nextVal = value.slice(0, lineStart) + replaced + value.slice(end);
            const nextPos = lineStart + replaced.length;
            onChangeValue(nextVal);
            selectionSnapshotRef.current = { start: nextPos, end: nextPos };
            window.requestAnimationFrame(() => {
              textAreaRef.current?.setSelectionRange(nextPos, nextPos);
            });
            return;
          }
        }

        // Cmd/Ctrl + Enter executes flow/slash shorthand, spawns sibling sticky in Workshop rapid ideation, or commits cleanly
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
          e.preventDefault();
          if (!onTriggerFlowOrSlash(value)) {
            const sourceId = element.id;
            const isSticky = element.type === 'sticky' && slot === 'main';
            onCommit();
            if (isSticky && onTriggerSiblingSticky) {
              window.setTimeout(() => {
                onTriggerSiblingSticky(sourceId);
              }, 0);
            }
          }
          return;
        }

        // Single-line slots (C4 card slots / Frame header): Enter commits
        if (e.key === 'Enter' && !e.shiftKey && (slot !== 'main' || element.type === 'frame')) {
          e.preventDefault();
          onCommit();
          return;
        }

        // Plain Enter inside multi-line shapes/text/stickies inserts newline or continues list
        if (e.key === 'Enter' && start === end && !e.shiftKey) {
          const listStep = handleEnterInListText(value, start);
          if (listStep) {
            e.preventDefault();
            onChangeValue(listStep.nextText);
            selectionSnapshotRef.current = {
              start: listStep.nextCursor,
              end: listStep.nextCursor,
            };
            window.requestAnimationFrame(() => {
              textAreaRef.current?.setSelectionRange(listStep.nextCursor, listStep.nextCursor);
            });
            return;
          }
        }

        // Tab inside non-empty diagram card spawns connected child to the right
        if (e.key === 'Tab' && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey) {
          if (
            slot === 'main' &&
            element.type !== 'text' &&
            element.type !== 'arrow' &&
            element.type !== 'line' &&
            element.type !== 'frame' &&
            value.trim().length > 0
          ) {
            e.preventDefault();
            const sourceId = element.id;
            onCommit();
            window.setTimeout(() => {
              onTriggerSpawnRight(sourceId);
            }, 0);
            return;
          }
        }

        // Undo/Redo escape hatch when Cmd/Ctrl+Z is pressed empty
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && value === (element.text || '')) {
          // Let textarea native undo handle in-session typing; if untouched, Escape/cancel exits cleanly
          if (e.shiftKey) return;
        }
      }}
      style={{
        left: `${screenLeft}px`,
        top: `${screenTop}px`,
        width: `${geometry.boxW}px`,
        height: `${geometry.boxH}px`,
        transformOrigin: '0 0',
        transform: `scale(${zoom}) rotate(${geometry.angle}rad)`,
        fontSize: `${effectiveDisplayFontSize}px`,
        fontFamily: geometry.fontStack,
        fontWeight: activeHeadingScale > 1 ? '700' : geometry.fontWeight,
        fontStyle: geometry.fontStyle,
        lineHeight: String(UNIFIED_TEXT_LINE_HEIGHT),
        textAlign: geometry.textAlign,
        paddingTop: `${geometry.paddingTop}px`,
        paddingLeft: `${geometry.paddingX}px`,
        paddingRight: `${geometry.paddingX}px`,
        paddingBottom: '0px',
        boxSizing: 'border-box',
        color: geometry.color,
        caretColor: geometry.color,
        backgroundColor: geometry.isConnectorPill
          ? canvasSurfaceBg
          : geometry.isFrameHeader
          ? canvasSurfaceBg
          : 'transparent',
        border: geometry.isConnectorPill
          ? '1.5px solid var(--velum-accent)'
          : geometry.isFrameHeader
          ? '1px solid var(--velum-accent)'
          : 'none',
        borderRadius: geometry.isConnectorPill ? '7px' : geometry.isFrameHeader ? '6px' : '0px',
        outline:
          element.type === 'text' || slot !== 'main'
            ? '1px dashed rgba(99, 102, 241, 0.45)'
            : 'none',
        outlineOffset: '3px',
        whiteSpace: geometry.isAutoWidthText ? 'pre' : 'pre-wrap',
        overflowWrap: geometry.isAutoWidthText ? 'normal' : 'break-word',
        wordBreak: 'break-word',
      }}
      spellCheck={false}
      autoComplete="off"
      autoCorrect="off"
      autoCapitalize="off"
      data-gramm="false"
      data-gramm_editor="false"
      data-enable-grammarly="false"
      className="absolute z-40 resize-none overflow-hidden shadow-none ring-0 focus:outline-none focus:ring-0 selection:bg-[var(--velum-accent-soft)]"
      placeholder={
        slot === 'subtitle'
          ? 'Tech tag (e.g., Go · gRPC)'
          : slot === 'description'
          ? 'Concise service role...'
          : element.type === 'text'
          ? 'Type text...'
          : 'Type label...'
      }
    />
    {activeMention && filteredMentions.length > 0 && (
      <div
        data-testid="mention-autocomplete-menu"
        data-mention-menu="true"
        onMouseDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          left: `${Math.max(12, screenLeft)}px`,
          top: `${Math.max(12, screenTop + geometry.boxH * zoom + 6)}px`,
        }}
        className="absolute z-50 w-56 oc-floating-paper oc-popover-panel !rounded-[18px] p-1.5 space-y-0.5 text-left"
      >
        <div className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
          Mention teammate
        </div>
        {filteredMentions.map((cand, idx) => {
          const active = idx === mentionIdx;
          const handleLabel = cand.name.trim().replace(/\s+/g, '.');
          return (
            <button
              key={cand.name}
              type="button"
              data-testid={`mention-option-${handleLabel.toLowerCase()}`}
              onMouseDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                insertSelectedMention(cand);
              }}
              className={`w-full px-2.5 py-1.5 rounded-[10px] flex items-center justify-between gap-2 text-left cursor-pointer transition-colors ${
                active
                  ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                  : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <span
                  className="w-4 h-4 rounded-full text-[11px] font-bold text-white flex items-center justify-center shrink-0"
                  style={{ backgroundColor: cand.color || '#4F46E5' }}
                >
                  {cand.name.trim().charAt(0).toUpperCase()}
                </span>
                <span className="text-[12px] font-medium truncate">{cand.name}</span>
              </span>
              <span className="text-[11px] font-mono text-[var(--velum-ink-muted)] shrink-0">
                @{handleLabel}
              </span>
            </button>
          );
        })}
      </div>
    )}
    </>
  );
}
