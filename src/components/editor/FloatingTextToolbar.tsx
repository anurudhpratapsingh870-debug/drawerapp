import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ExcalidrawElement, FontFamilyId } from '../../types/excalidraw';
import {
  InlineFormatKind,
  RichBlockKind,
  TEXT_HIGHLIGHT_SWATCHES,
  isSafeHttpUrl,
  parseRichTextBlocks,
} from '../../utils/richTextEngine';
import { COLOR_DOT_STROKES } from '../../utils/studioPalette';
import { IconChevronDown, IconLink } from '../icons/VelumIcons';

export interface FloatingTextToolbarProps {
  element: ExcalidrawElement;
  isEditing: boolean;
  activeTextValue?: string;
  anchorBoundsScreen: {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
    centerX: number;
  };
  viewportWidth: number;
  viewportHeight: number;
  minLeftOffset?: number;
  maxRightInset?: number;
  linkPromptOpenSignal?: number;
  onPatchElement: (patch: Partial<ExcalidrawElement>, historyLabel?: string) => void;
  onApplyInlineFormat: (kind: InlineFormatKind, linkUrl?: string) => void;
  onToggleListPrefix: (kind: 'bullet' | 'numbered' | 'checkbox') => void;
  onToggleHeading?: (level: 0 | 1 | 2 | 3) => void;
  onSaveSelectionSnapshot?: () => void;
  onRestoreEditorFocus?: () => void;
}

const FONT_CHOICES: { id: FontFamilyId; label: string; previewFont: string }[] = [
  { id: 2, label: 'Sans', previewFont: '"DM Sans", -apple-system, BlinkMacSystemFont, "Plus Jakarta Sans", sans-serif' },
  { id: 7, label: 'Friendly', previewFont: '"DM Sans", "Plus Jakarta Sans", sans-serif' },
  { id: 5, label: 'Hand', previewFont: '"Caveat", cursive' },
  { id: 3, label: 'Mono', previewFont: '"JetBrains Mono", monospace' },
];

const SIZE_PRESETS = [
  { label: 'S', size: 13 },
  { label: 'M', size: 16 },
  { label: 'L', size: 22 },
  { label: 'XL', size: 30 },
  { label: '2XL', size: 42 },
];

export function FloatingTextToolbar({
  element,
  isEditing,
  activeTextValue,
  anchorBoundsScreen,
  viewportWidth,
  viewportHeight,
  minLeftOffset = 16,
  maxRightInset = 16,
  linkPromptOpenSignal = 0,
  onPatchElement,
  onApplyInlineFormat,
  onToggleListPrefix,
  onToggleHeading,
  onSaveSelectionSnapshot,
  onRestoreEditorFocus,
}: FloatingTextToolbarProps) {
  const [openMenu, setOpenMenu] = useState<'font' | 'size' | 'color' | 'highlight' | 'link' | null>(null);
  const [linkDraft, setLinkDraft] = useState('https://');
  const [linkError, setLinkError] = useState('');
  const barRef = useRef<HTMLDivElement | null>(null);
  const linkInputRef = useRef<HTMLInputElement | null>(null);
  const [measuredWidth, setMeasuredWidth] = useState(676);

  useLayoutEffect(() => {
    const el = barRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.getBoundingClientRect().width;
      if (w > 0) setMeasuredWidth(Math.ceil(w));
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
  }, [viewportWidth, element.id, element.type, isEditing]);

  useEffect(() => {
    if (linkPromptOpenSignal > 0) {
      onSaveSelectionSnapshot?.();
      setLinkDraft('https://');
      setLinkError('');
      setOpenMenu('link');
      window.requestAnimationFrame(() => linkInputRef.current?.focus());
    }
  }, [linkPromptOpenSignal, onSaveSelectionSnapshot]);

  useEffect(() => {
    setOpenMenu(null);
  }, [element.id]);

  useEffect(() => {
    if (!openMenu) return;
    const onPointerDown = (e: PointerEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    return () => window.removeEventListener('pointerdown', onPointerDown, true);
  }, [openMenu]);

  const preventBlur = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
    e.preventDefault();
  };

  const currentFontId: FontFamilyId =
    element.fontFamily === 7 || element.fontFamily === 5 || element.fontFamily === 3 || element.fontFamily === 2
      ? element.fontFamily
      : element.fontFamily === 1 || element.fontFamily === 6
      ? 5
      : 2;
  const currentFont = FONT_CHOICES.find((f) => f.id === currentFontId) || FONT_CHOICES[0];
  const currentSize = Math.round(element.fontSize || (element.type === 'text' ? 20 : 15));
  const currentAlign = element.textAlign || (element.type === 'sticky' || element.type === 'text' ? 'left' : 'center');
  const currentVAlign = element.verticalAlign || (element.type === 'sticky' || element.type === 'text' ? 'top' : 'middle');
  const isShapeWithVAlign =
    element.type !== 'text' && element.type !== 'arrow' && element.type !== 'line';
  const currentColor = element.textColor || element.strokeColor || '#1e1e1e';
  const currentHighlight = element.textHighlightColor || 'transparent';
  const activeBlockKind: RichBlockKind =
    parseRichTextBlocks(activeTextValue ?? element.text ?? '')[0]?.kind || 'paragraph';
  const activeHeadingLevel: 0 | 1 | 2 | 3 =
    activeBlockKind === 'h1' ? 1 : activeBlockKind === 'h2' ? 2 : activeBlockKind === 'h3' ? 3 : 0;

  // Position cleanly 10px above element, auto-flipping below if near top HUD (< 76px)
  const barEstHeight = 46;
  const spaceAbove = anchorBoundsScreen.minY - 14;
  const shouldFlipBelow = spaceAbove < barEstHeight + 12;
  const rawTop = shouldFlipBelow
    ? anchorBoundsScreen.maxY + 10
    : anchorBoundsScreen.minY - barEstHeight - 10;
  const clampedTop = Math.max(12, Math.min(viewportHeight - 96, rawTop));

  const effectiveMaxSpan = Math.max(260, viewportWidth - minLeftOffset - maxRightInset - 24);
  const halfAllow = Math.min(measuredWidth, effectiveMaxSpan) / 2;
  const minCenterX = minLeftOffset + halfAllow + 12;
  const maxCenterX = Math.max(minCenterX, viewportWidth - maxRightInset - halfAllow - 12);
  const clampedCenterX = Math.max(minCenterX, Math.min(maxCenterX, anchorBoundsScreen.centerX));

  const stepFontSize = (delta: number) => {
    const next = Math.max(12, Math.min(64, currentSize + delta));
    onPatchElement({ fontSize: next }, 'Resize Text');
  };

  const handleSubmitLink = (e: React.FormEvent) => {
    e.preventDefault();
    const candidate = linkDraft.trim();
    const normalized =
      candidate && !/^https?:\/\//i.test(candidate) ? `https://${candidate}` : candidate;
    if (!isSafeHttpUrl(normalized)) {
      setLinkError('Enter a valid http(s) URL');
      return;
    }
    setLinkError('');
    setOpenMenu(null);
    onRestoreEditorFocus?.();
    onApplyInlineFormat('link', normalized);
  };

  return (
    <div
      ref={barRef}
      data-testid="floating-text-toolbar"
      role="toolbar"
      aria-label="Rich text formatting toolbar"
      style={{ left: `${clampedCenterX}px`, top: `${clampedTop}px` }}
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={preventBlur}
      className="absolute z-50 -translate-x-1/2 flex flex-col items-center gap-1.5 select-none max-w-[calc(100%-1rem)]"
    >
      <div className="oc-floating-paper !rounded-[6px] flex flex-wrap items-center justify-center gap-0.5 px-2.5 py-1 text-[var(--velum-ink)] shadow-[var(--velum-shadow-lg)]">
        {/* Font Family Dropdown */}
        <div className="relative">
          <button
            type="button"
            data-testid="ftb-font-trigger"
            onMouseDown={preventBlur}
            onClick={() => setOpenMenu((m) => (m === 'font' ? null : 'font'))}
            title="Font family"
            aria-label={`Font family: ${currentFont.label}`}
            aria-expanded={openMenu === 'font'}
            className="h-7 px-2.5 rounded-[6px] hover:bg-[var(--velum-surface-muted)] text-[12px] font-medium inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <span style={{ fontFamily: currentFont.previewFont }}>{currentFont.label}</span>
            <IconChevronDown size={11} className="opacity-65" />
          </button>
          {openMenu === 'font' && (
            <div
              role="listbox"
              aria-label="Select font family"
              onMouseDown={preventBlur}
              className="absolute top-9 left-0 z-50 w-44 oc-floating-paper oc-popover-panel !rounded-[12px] p-1.5 space-y-0.5"
            >
              {FONT_CHOICES.map((fc) => {
                const active = currentFontId === fc.id;
                return (
                  <button
                    key={fc.id}
                    type="button"
                    data-testid={`ftb-font-${fc.label.toLowerCase()}`}
                    onMouseDown={preventBlur}
                    onClick={() => {
                      onPatchElement({ fontFamily: fc.id }, `Font ${fc.label}`);
                      setOpenMenu(null);
                    }}
                    className={`w-full px-2.5 py-1.5 rounded-[10px] text-left text-[12px] flex items-center justify-between cursor-pointer ${
                      active
                        ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-semibold'
                        : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
                    }`}
                  >
                    <span style={{ fontFamily: fc.previewFont }}>{fc.label}</span>
                    <span className="text-[12px] opacity-60">Aa</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Font Size Stepper */}
        <div className="relative inline-flex items-center rounded-[6px] bg-[var(--velum-surface-muted)]/60 border border-[var(--velum-border)]/70 px-0.5">
          <button
            type="button"
            data-testid="ftb-size-dec"
            onMouseDown={preventBlur}
            onClick={() => stepFontSize(-2)}
            title="Decrease font size"
            aria-label="Decrease font size"
            className="w-5.5 h-6 rounded-[6px] hover:bg-[var(--velum-surface)] text-[12px] font-semibold flex items-center justify-center cursor-pointer"
          >
            −
          </button>
          <button
            type="button"
            data-testid="ftb-size-trigger"
            onMouseDown={preventBlur}
            onClick={() => setOpenMenu((m) => (m === 'size' ? null : 'size'))}
            title="Font size presets (12–64px)"
            aria-label={`Font size ${currentSize}px`}
            className="h-6 px-1.5 text-[12px] font-mono-tabular font-semibold hover:text-[var(--velum-accent)] cursor-pointer"
          >
            {currentSize}
          </button>
          <button
            type="button"
            data-testid="ftb-size-inc"
            onMouseDown={preventBlur}
            onClick={() => stepFontSize(2)}
            title="Increase font size"
            aria-label="Increase font size"
            className="w-5.5 h-6 rounded-[6px] hover:bg-[var(--velum-surface)] text-[12px] font-semibold flex items-center justify-center cursor-pointer"
          >
            +
          </button>

          {openMenu === 'size' && (
            <div
              onMouseDown={preventBlur}
              className="absolute top-8.5 left-1/2 -translate-x-1/2 z-50 w-44 oc-floating-paper oc-popover-panel !rounded-[12px] p-2.5 space-y-2"
            >
              <div className="grid grid-cols-5 gap-1">
                {SIZE_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onMouseDown={preventBlur}
                    onClick={() => {
                      onPatchElement({ fontSize: p.size }, `Text Size ${p.label}`);
                      setOpenMenu(null);
                    }}
                    className={`h-7 rounded-[6px] text-[12px] font-bold cursor-pointer ${
                      Math.abs(currentSize - p.size) <= 1
                        ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                        : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-1 pt-1 border-t border-[var(--velum-border)]/70">
                {[12, 14, 18, 24, 32, 48, 64].map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onMouseDown={preventBlur}
                    onClick={() => {
                      onPatchElement({ fontSize: sz }, `Font Size ${sz}px`);
                      setOpenMenu(null);
                    }}
                    className="px-2 py-0.5 rounded-[6px] text-[12px] font-mono-tabular hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] cursor-pointer"
                  >
                    {sz}px
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {onToggleHeading && (
          <>
            <div className="w-px h-4 bg-[var(--velum-border)] mx-0.5" />
            <div
              className="inline-flex items-center rounded-full bg-[var(--velum-surface-muted)]/60 border border-[var(--velum-border)]/70 p-0.5 gap-0.5"
              role="group"
              aria-label="Heading level"
            >
              {(
                [
                  { level: 0 as const, label: 'Body', title: 'Body paragraph' },
                  { level: 1 as const, label: 'H1', title: 'Heading 1 (# )' },
                  { level: 2 as const, label: 'H2', title: 'Heading 2 (## )' },
                  { level: 3 as const, label: 'H3', title: 'Heading 3 (### )' },
                ]
              ).map((item) => {
                const active = activeHeadingLevel === item.level;
                return (
                  <button
                    key={item.level}
                    type="button"
                    data-testid={`ftb-heading-${item.level}`}
                    onMouseDown={preventBlur}
                    onClick={() => onToggleHeading(item.level)}
                    title={item.title}
                    aria-pressed={active}
                    className={`h-6 px-2 rounded-[6px] text-[12px] font-bold cursor-pointer transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                        : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface)] hover:text-[var(--velum-ink)]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </>
        )}

        <div className="w-px h-4 bg-[var(--velum-border)] mx-0.5" />

        {/* Inline Rich Formatting: Bold, Italic, Underline, Strike, Inline Code */}
        <button
          type="button"
          data-testid="ftb-bold"
          onMouseDown={preventBlur}
          onClick={() => {
            if (isEditing) {
              onApplyInlineFormat('bold');
            } else {
              onPatchElement({ fontWeight: element.fontWeight === 'bold' ? 'normal' : 'bold' }, 'Toggle Bold');
            }
          }}
          title="Bold (⌘B)"
          aria-label="Bold"
          aria-pressed={!isEditing && element.fontWeight === 'bold'}
          className={`w-7 h-7 rounded-full text-[12px] font-bold flex items-center justify-center transition-colors cursor-pointer ${
            !isEditing && element.fontWeight === 'bold'
              ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
              : 'hover:bg-[var(--velum-surface-muted)]'
          }`}
        >
          B
        </button>

        <button
          type="button"
          data-testid="ftb-italic"
          onMouseDown={preventBlur}
          onClick={() => {
            if (isEditing) {
              onApplyInlineFormat('italic');
            } else {
              onPatchElement({ fontStyle: element.fontStyle === 'italic' ? 'normal' : 'italic' }, 'Toggle Italic');
            }
          }}
          title="Italic (⌘I)"
          aria-label="Italic"
          aria-pressed={!isEditing && element.fontStyle === 'italic'}
          className={`w-7 h-7 rounded-full text-[12px] italic font-serif font-semibold flex items-center justify-center transition-colors cursor-pointer ${
            !isEditing && element.fontStyle === 'italic'
              ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
              : 'hover:bg-[var(--velum-surface-muted)]'
          }`}
        >
          I
        </button>

        <button
          type="button"
          data-testid="ftb-underline"
          onMouseDown={preventBlur}
          onClick={() => onApplyInlineFormat('underline')}
          title="Underline (⌘U)"
          aria-label="Underline"
          className="w-7 h-7 rounded-full text-[12px] underline font-semibold hover:bg-[var(--velum-surface-muted)] flex items-center justify-center cursor-pointer"
        >
          U
        </button>

        <button
          type="button"
          data-testid="ftb-strike"
          onMouseDown={preventBlur}
          onClick={() => onApplyInlineFormat('strike')}
          title="Strikethrough (⌘⇧X)"
          aria-label="Strikethrough"
          className="w-7 h-7 rounded-full text-[12px] line-through font-semibold hover:bg-[var(--velum-surface-muted)] flex items-center justify-center cursor-pointer"
        >
          S
        </button>

        <button
          type="button"
          data-testid="ftb-code"
          onMouseDown={preventBlur}
          onClick={() => onApplyInlineFormat('code')}
          title="Inline code pill"
          aria-label="Inline code"
          className="h-7 px-2 rounded-[6px] text-[12px] font-mono-tabular font-semibold hover:bg-[var(--velum-surface-muted)] flex items-center justify-center cursor-pointer"
        >
          {'</>'}
        </button>

        <div className="w-px h-4 bg-[var(--velum-border)] mx-0.5" />

        {/* Horizontal Alignment */}
        {(
          [
            { id: 'left' as const, label: 'Align left', paths: ['M3 4.5h10', 'M3 8h6.5', 'M3 11.5h8.5'] },
            { id: 'center' as const, label: 'Align center', paths: ['M3 4.5h10', 'M4.75 8h6.5', 'M3.75 11.5h8.5'] },
            { id: 'right' as const, label: 'Align right', paths: ['M3 4.5h10', 'M6.5 8h6.5', 'M4.5 11.5h8.5'] },
          ] as const
        ).map((al) => {
          const active = currentAlign === al.id;
          return (
            <button
              key={al.id}
              type="button"
              data-testid={`ftb-align-${al.id}`}
              onMouseDown={preventBlur}
              onClick={() => onPatchElement({ textAlign: al.id }, `Align ${al.id}`)}
              title={al.label}
              aria-label={al.label}
              aria-pressed={active}
              className={`w-6.5 h-7 rounded-full flex items-center justify-center cursor-pointer ${
                active
                  ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                  : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
              }`}
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
                {al.paths.map((d, idx) => (
                  <path key={idx} d={d} />
                ))}
              </svg>
            </button>
          );
        })}

        {/* Vertical Alignment (shapes only) */}
        {isShapeWithVAlign && (
          <div className="hidden sm:inline-flex items-center border-l border-[var(--velum-border)] pl-1 ml-0.5 gap-0.5">
            {(
              [
                { id: 'top' as const, label: 'Align top', char: 'T' },
                { id: 'middle' as const, label: 'Align middle', char: 'M' },
                { id: 'bottom' as const, label: 'Align bottom', char: 'B' },
              ] as const
            ).map((va) => {
              const active = currentVAlign === va.id;
              return (
                <button
                  key={va.id}
                  type="button"
                  data-testid={`ftb-valign-${va.id}`}
                  onMouseDown={preventBlur}
                  onClick={() => onPatchElement({ verticalAlign: va.id }, `Vertical ${va.id}`)}
                  title={va.label}
                  aria-label={va.label}
                  aria-pressed={active}
                  className={`w-5.5 h-7 rounded-[6px] text-[12px] font-bold flex items-center justify-center cursor-pointer ${
                    active
                      ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                      : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
                  }`}
                >
                  {va.char}
                </button>
              );
            })}
          </div>
        )}

        <div className="w-px h-4 bg-[var(--velum-border)] mx-0.5" />

        {/* Lists: Bullet, Numbered, Checkbox */}
        <button
          type="button"
          data-testid="ftb-list-bullet"
          onMouseDown={preventBlur}
          onClick={() => onToggleListPrefix('bullet')}
          title="Bullet list (- )"
          aria-label="Bullet list"
          className="w-6.5 h-7 rounded-full text-[13px] font-bold hover:bg-[var(--velum-surface-muted)] flex items-center justify-center cursor-pointer"
        >
          •
        </button>
        <button
          type="button"
          data-testid="ftb-list-numbered"
          onMouseDown={preventBlur}
          onClick={() => onToggleListPrefix('numbered')}
          title="Numbered list (1. )"
          aria-label="Numbered list"
          className="w-6.5 h-7 rounded-full text-[12px] font-mono-tabular font-bold hover:bg-[var(--velum-surface-muted)] flex items-center justify-center cursor-pointer"
        >
          1.
        </button>
        <button
          type="button"
          data-testid="ftb-list-checkbox"
          onMouseDown={preventBlur}
          onClick={() => onToggleListPrefix('checkbox')}
          title="Checklist ([] )"
          aria-label="Checkbox list"
          className="w-6.5 h-7 rounded-full text-[12px] font-semibold hover:bg-[var(--velum-surface-muted)] flex items-center justify-center cursor-pointer"
        >
          ☑
        </button>

        <div className="w-px h-4 bg-[var(--velum-border)] mx-0.5" />

        {/* Link Button */}
        <div className="relative">
          <button
            type="button"
            data-testid="ftb-link-btn"
            onMouseDown={preventBlur}
            onClick={() => {
              onSaveSelectionSnapshot?.();
              setLinkDraft('https://');
              setLinkError('');
              setOpenMenu((m) => (m === 'link' ? null : 'link'));
              window.requestAnimationFrame(() => linkInputRef.current?.focus());
            }}
            title="Add link (⌘K)"
            aria-label="Insert hyperlink"
            className={`w-7 h-7 rounded-full flex items-center justify-center cursor-pointer ${
              openMenu === 'link'
                ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                : 'hover:bg-[var(--velum-surface-muted)]'
            }`}
          >
            <IconLink size={13} />
          </button>
          {openMenu === 'link' && (
            <form
              onSubmit={handleSubmitLink}
              className="absolute top-9 right-0 z-50 w-64 oc-floating-paper oc-popover-panel !rounded-[12px] p-2.5 space-y-1.5"
            >
              <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                Link URL (https://)
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  ref={linkInputRef}
                  data-testid="ftb-link-url-input"
                  type="url"
                  value={linkDraft}
                  onChange={(e) => {
                    setLinkDraft(e.target.value);
                    setLinkError('');
                  }}
                  placeholder="https://velum.dev"
                  className="flex-1 h-7 px-2.5 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 text-[12px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                />
                <button
                  type="submit"
                  data-testid="ftb-link-apply-btn"
                  className="h-7 px-3 rounded-[6px] bg-[var(--velum-accent)] text-[var(--velum-on-accent)] text-[12px] font-semibold cursor-pointer"
                >
                  Apply
                </button>
              </div>
              {linkError && <p className="text-[12px] text-[var(--velum-danger)]">{linkError}</p>}
            </form>
          )}
        </div>

        {/* Highlight Pill Swatch */}
        <div className="relative">
          <button
            type="button"
            data-testid="ftb-highlight-btn"
            onMouseDown={preventBlur}
            onClick={() => setOpenMenu((m) => (m === 'highlight' ? null : 'highlight'))}
            title="Highlight background pill"
            aria-label="Highlight color"
            className="w-7 h-7 rounded-full hover:bg-[var(--velum-surface-muted)] flex items-center justify-center cursor-pointer"
          >
            <span
              className="w-4 h-4 rounded-full border border-black/20 flex items-center justify-center text-[12px] font-bold"
              style={{
                backgroundColor:
                  currentHighlight === 'transparent' ? '#FEF08A' : currentHighlight,
                color: '#0F172A',
              }}
            >
              A
            </span>
          </button>
          {openMenu === 'highlight' && (
            <div
              onMouseDown={preventBlur}
              className="absolute top-9 right-0 z-50 w-44 oc-floating-paper oc-popover-panel !rounded-[12px] p-2.5 space-y-2"
            >
              <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                Highlight Pill
              </div>
              <div className="grid grid-cols-6 gap-1">
                {TEXT_HIGHLIGHT_SWATCHES.map((sw) => (
                  <button
                    key={sw.id}
                    type="button"
                    onMouseDown={preventBlur}
                    onClick={() => {
                      onPatchElement({ textHighlightColor: sw.color }, 'Text Highlight');
                      setOpenMenu(null);
                    }}
                    title={sw.label}
                    aria-label={`Highlight ${sw.label}`}
                    className={`w-5.5 h-5.5 rounded-[6px] border cursor-pointer ${
                      currentHighlight === sw.color
                        ? 'ring-2 ring-[var(--velum-accent)] border-transparent'
                        : 'border-black/15'
                    }`}
                    style={{
                      background:
                        sw.color === 'transparent'
                          ? 'repeating-conic-gradient(#d4d7de 0% 25%, #ffffff 0% 50%) 50% / 6px 6px'
                          : sw.color,
                    }}
                  />
                ))}
              </div>
              {isEditing && (
                <button
                  type="button"
                  onMouseDown={preventBlur}
                  onClick={() => {
                    onApplyInlineFormat('highlight');
                    setOpenMenu(null);
                  }}
                  className="w-full py-1 rounded-[6px] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[12px] font-semibold cursor-pointer"
                >
                  Highlight Selected Words
                </button>
              )}
            </div>
          )}
        </div>

        {/* Text Ink Color Swatch */}
        <div className="relative">
          <button
            type="button"
            data-testid="ftb-color-btn"
            onMouseDown={preventBlur}
            onClick={() => setOpenMenu((m) => (m === 'color' ? null : 'color'))}
            title="Text ink color"
            aria-label="Text color"
            className="w-7 h-7 rounded-full hover:bg-[var(--velum-surface-muted)] flex items-center justify-center cursor-pointer"
          >
            <span
              className="w-4 h-4 rounded-full border border-black/15 dark:border-white/25"
              style={{ backgroundColor: currentColor }}
            />
          </button>
          {openMenu === 'color' && (
            <div
              onMouseDown={preventBlur}
              className="absolute top-9 right-0 z-50 w-40 oc-floating-paper oc-popover-panel !rounded-[12px] p-2.5"
            >
              <div className="grid grid-cols-4 gap-1.5">
                {COLOR_DOT_STROKES.slice(0, 12).map((sw) => (
                  <button
                    key={sw.hex}
                    type="button"
                    data-testid={`ftb-color-dot-${sw.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                    onMouseDown={preventBlur}
                    onClick={() => {
                      const patch =
                        element.type === 'text'
                          ? { textColor: sw.hex, strokeColor: sw.hex }
                          : { textColor: sw.hex };
                      onPatchElement(patch, 'Text Color');
                      setOpenMenu(null);
                    }}
                    title={sw.label}
                    aria-label={`Text color ${sw.label}`}
                    className={`w-6 h-6 rounded-full border cursor-pointer ${
                      currentColor.toLowerCase() === sw.hex.toLowerCase()
                        ? 'ring-2 ring-[var(--velum-accent)] border-white'
                        : 'border-black/15'
                    }`}
                    style={{ backgroundColor: sw.hex }}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
