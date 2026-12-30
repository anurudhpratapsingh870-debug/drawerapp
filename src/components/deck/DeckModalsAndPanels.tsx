import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Layers, Lock, Palette, Sparkles, Upload, Wand2 } from 'lucide-react';
import { SceneDocument } from '../../types/excalidraw';
import {
  DECK_CANVAS_HEIGHT,
  DECK_CANVAS_WIDTH,
  DECK_SLASH_COMMANDS,
  DEFAULT_BRAND_KIT,
  DeckBrandKit,
  DeckCanvasElement,
  DeckReadabilityIssue,
  DeckReviewRoomConfig,
  DeckSlashCommandId,
  DeckSlide,
  DeckSlideNarration,
  DeckState,
  DeckViewerAnalyticsSummary,
  TeamMasterSlide,
  nextDeckElId,
} from '../../utils/deckEngine';
import {
  auditAndFixSlideDesign,
  requestDesignCritic,
  requestMagicSwitch,
  type DeckDesignCriticIssue,
} from '../../utils/deckAiDesign';
import { uploadBlobToServer } from '../../services/workspaceApi';
import { resolveSceneSubApp, SUB_APP_DEFINITIONS } from '../../utils/subAppEngine';
import { IconClose, IconPlay, IconTrash } from '../icons/VelumIcons';
import { CalqueCheckbox } from '../ui/VelumPrimitives';
import { EmptyState } from '../ui/EmptyState';
import { ErrorState } from '../ui/ErrorState';
import { Skeleton, SkeletonTableRows } from '../ui/Skeleton';
import { playTactileSound } from '../../utils/tactileSound';
import { DECK_THEME_TOKENS_LIBRARY, applyThemeTokensToDeck } from '../../utils/deckTokens';
import { summarizeDeckAnalytics } from '../../utils/deckOfflineQueue';
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  Input,
  Select,
  StudioSegmentedControl,
} from '@/src/components/ui';

// ============================================================================
// 1. "/" SLASH COMMAND QUICK-INSERT PALETTE
// ============================================================================

export function DeckSlashCommandModal({
  onSelectCommand,
  onClose,
}: {
  onSelectCommand: (cmd: DeckSlashCommandId) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const filtered = DECK_SLASH_COMMANDS.filter((item) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      item.command.toLowerCase().includes(q) ||
      item.label.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q)
    );
  });

  return (
    <Dialog open onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent
        hideCloseButton
        size="md"
        aria-label="Slash Quick Insert Slide"
        data-testid="deck-slash-modal"
        className="max-w-md top-[80px] translate-y-0 rounded-[10px] p-0 oc-floating-paper"
      >
        <DialogTitle className="sr-only">Slash Quick Insert Slide</DialogTitle>
        <div className="p-3 border-b border-[var(--velum-border)] flex items-center gap-2">
          <input
            type="text"
            autoFocus
            aria-label="Filter slash quick insert commands"
            data-testid="deck-slash-filter-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && filtered[0]) {
                e.preventDefault();
                onSelectCommand(filtered[0].command);
              }
            }}
            placeholder="Type /chart, /metric, /poll, /wordcloud, /quote…"
            className="flex-1 h-9 px-3 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] tabular-nums text-[12.5px] focus:border-[var(--velum-accent-brand)] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close slash menu"
            className="calque-icon-btn"
          >
            <IconClose size={14} />
          </button>
        </div>
        <div className="max-h-72 overflow-y-auto velum-thin-scroll p-2 space-y-1">
          {filtered.map((item) => (
            <button
              key={item.command}
              type="button"
              data-testid={`deck-slash-cmd-${item.command.slice(1)}`}
              onClick={() => onSelectCommand(item.command)}
              className="w-full text-left px-3 py-2.5 rounded-[8px] hover:bg-[var(--velum-surface-muted)] flex items-center justify-between gap-3 cursor-pointer transition-colors"
            >
              <div className="min-w-0">
                <div className="text-[13px] font-semibold">{item.label}</div>
                <div className="text-[11.5px] text-[var(--velum-ink-muted)] truncate">{item.description}</div>
              </div>
              <span className="tabular-nums text-[11px] px-2 py-0.5 rounded-[6px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] text-[var(--velum-ink-secondary)] shrink-0">
                {item.command}
              </span>
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ============================================================================
// 2. BRAND KIT LOCK, GUARDRAILS, PALETTE EXTRACTION & MASTER SLIDE LAYOUTS
// ============================================================================

async function extractPaletteFromImageFile(file: File): Promise<string[]> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Could not decode image'));
    image.src = dataUrl;
  });

  const canvas = document.createElement('canvas');
  const size = 28;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return [];
  ctx.drawImage(img, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size);

  const buckets = new Map<string, { r: number; g: number; b: number; count: number }>();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const qr = Math.round(r / 32) * 32;
    const qg = Math.round(g / 32) * 32;
    const qb = Math.round(b / 32) * 32;
    const key = `${qr},${qg},${qb}`;
    const existing = buckets.get(key);
    if (existing) {
      existing.r += r;
      existing.g += g;
      existing.b += b;
      existing.count += 1;
    } else {
      buckets.set(key, { r, g, b, count: 1 });
    }
  }

  return Array.from(buckets.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 5)
    .map((entry) => {
      const r = Math.min(255, Math.round(entry.r / entry.count));
      const g = Math.min(255, Math.round(entry.g / entry.count));
      const b = Math.min(255, Math.round(entry.b / entry.count));
      return `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
    });
}

export function DeckBrandKitModal({
  brandKit,
  masters,
  deckState,
  activeSlide,
  onUpdateBrandKit,
  onUpdateDeckState,
  onInsertMaster,
  onDeleteMaster,
  onClose,
}: {
  brandKit: DeckBrandKit;
  masters: TeamMasterSlide[];
  deckState?: DeckState;
  activeSlide?: DeckSlide;
  onUpdateBrandKit: (next: DeckBrandKit) => void;
  onUpdateDeckState?: (next: DeckState) => void;
  onInsertMaster: (master: TeamMasterSlide) => void;
  onDeleteMaster: (masterId: string) => void;
  onClose: () => void;
}) {
  const [extractedPalette, setExtractedPalette] = useState<string[]>([]);
  const [extractingPalette, setExtractingPalette] = useState(false);
  const [paletteError, setPaletteError] = useState<string | null>(null);
  const [guardrailNotice, setGuardrailNotice] = useState<string | null>(null);
  const paletteInputRef = useRef<HTMLInputElement | null>(null);

  const expectedHeadingFont =
    brandKit.headingFont === 'editorial'
      ? 'Instrument Serif'
      : brandKit.headingFont === 'mono'
        ? 'JetBrains Mono'
        : 'DM Sans';

  const offBrandSlidesCount = useMemo(() => {
    if (!deckState) return 0;
    return deckState.slides.filter((sl) =>
      (sl.elements || []).some(
        (el) =>
          el.kind === 'text' &&
          (el.role === 'display' || el.role === 'heading') &&
          el.fontFamily &&
          el.fontFamily !== expectedHeadingFont
      )
    ).length;
  }, [deckState, expectedHeadingFont]);

  const masterSlides = deckState?.masterSlides || [];

  const handleEnforceBrandKit = () => {
    if (!deckState || !onUpdateDeckState) return;
    const nextSlides = deckState.slides.map((sl) => ({
      ...sl,
      elements: sl.elements?.map((el) => {
        if (el.kind === 'text' && (el.role === 'display' || el.role === 'heading')) {
          return { ...el, fontFamily: expectedHeadingFont };
        }
        return el;
      }),
    }));
    onUpdateDeckState({
      ...deckState,
      brandKit,
      slides: nextSlides,
    });
    setGuardrailNotice(`Enforced ${expectedHeadingFont} & locked brand rules across ${nextSlides.length} slides.`);
    window.setTimeout(() => setGuardrailNotice(null), 2600);
  };

  const handleExtractPaletteFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setExtractingPalette(true);
    setPaletteError(null);
    try {
      const colors = await extractPaletteFromImageFile(file);
      if (colors.length === 0) {
        setPaletteError('No distinct colors detected in this image.');
      } else {
        setExtractedPalette(colors);
      }
    } catch (err) {
      setPaletteError(err instanceof Error ? err.message : 'Failed to extract palette from image.');
    } finally {
      setExtractingPalette(false);
    }
  };

  const handleCreateMasterFromSlide = () => {
    if (!deckState || !activeSlide || !onUpdateDeckState) return;
    const masterId = nextDeckElId('master');
    const masterLayout: DeckSlide = {
      ...structuredClone(activeSlide),
      id: masterId,
      isMaster: true,
      masterSlideId: undefined,
      title: activeSlide.title?.trim() || `Master ${masterSlides.length + 1}`,
    };
    const nextSlides = deckState.slides.map((s) =>
      s.id === activeSlide.id ? { ...s, masterSlideId: masterId } : s
    );
    onUpdateDeckState({
      ...deckState,
      masterSlides: [...masterSlides, masterLayout],
      slides: nextSlides,
    });
    setGuardrailNotice(`Saved "${masterLayout.title}" as Master Slide Layout`);
    window.setTimeout(() => setGuardrailNotice(null), 2400);
  };

  const handleAssignMaster = (masterId: string) => {
    if (!deckState || !activeSlide || !onUpdateDeckState) return;
    const nextSlides = deckState.slides.map((s) =>
      s.id === activeSlide.id ? { ...s, masterSlideId: masterId || undefined } : s
    );
    onUpdateDeckState({ ...deckState, slides: nextSlides });
  };

  const handleApplyMasterToAll = (masterId: string) => {
    if (!deckState || !onUpdateDeckState) return;
    const nextSlides = deckState.slides.map((s) => ({ ...s, masterSlideId: masterId }));
    onUpdateDeckState({ ...deckState, slides: nextSlides });
    setGuardrailNotice('Applied Master Layout to all slides');
    window.setTimeout(() => setGuardrailNotice(null), 2200);
  };

  const handleDeleteDeckMaster = (masterId: string) => {
    if (!deckState || !onUpdateDeckState) return;
    onUpdateDeckState({
      ...deckState,
      masterSlides: masterSlides.filter((m) => m.id !== masterId),
      slides: deckState.slides.map((s) =>
        s.masterSlideId === masterId ? { ...s, masterSlideId: undefined } : s
      ),
    });
  };

  const handleCycleMasterSurface = (masterId: string) => {
    if (!deckState || !onUpdateDeckState) return;
    const surfaces: DeckSlide['surface'][] = ['paper', 'cream', 'ink'];
    onUpdateDeckState({
      ...deckState,
      masterSlides: masterSlides.map((m) => {
        if (m.id !== masterId) return m;
        const idx = surfaces.indexOf(m.surface);
        return { ...m, surface: surfaces[(idx + 1) % surfaces.length] };
      }),
    });
  };

  return (
    <Dialog open onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent
        hideCloseButton
        size="lg"
        aria-label="Brand Kit and Team Master Slides"
        data-testid="deck-brand-masters-modal"
        className="max-w-2xl rounded-[10px] p-0 max-h-[85vh] oc-floating-paper"
      >
        <div className="px-5 py-3.5 border-b border-[var(--velum-border)] flex items-center justify-between shrink-0">
          <DialogTitle className="text-[14px] font-semibold">
            Brand Kit, Guardrails &amp; Master Layouts
          </DialogTitle>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Brand Kit modal"
            className="calque-icon-btn"
          >
            <IconClose size={14} />
          </button>
        </div>

        <div className="p-5 overflow-y-auto velum-thin-scroll space-y-6 text-[13px]">
          {guardrailNotice && (
            <div
              role="status"
              className="px-3 py-2 rounded-[8px] bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] text-[12px] font-medium"
            >
              {guardrailNotice}
            </div>
          )}

          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="tabular-nums text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                Deck Brand Kit
              </span>
              <CalqueCheckbox
                checked={brandKit.locked}
                onChange={(next) => {
                  playTactileSound('tick');
                  onUpdateBrandKit({ ...brandKit, locked: next });
                }}
                label="Lock Brand Kit Across Deck"
                className="text-[12px] font-medium"
              />
            </div>

            {brandKit.locked && (
              <div
                data-testid="deck-brand-guardrails-banner"
                className="rounded-[8px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface-muted)]/60 p-3 flex flex-wrap items-center justify-between gap-2 text-[12px]"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Lock className="w-3.5 h-3.5 text-[var(--velum-accent-brand)] shrink-0" />
                  <span className="truncate">
                    {offBrandSlidesCount > 0
                      ? `${offBrandSlidesCount} slide${offBrandSlidesCount === 1 ? '' : 's'} drift from ${expectedHeadingFont}.`
                      : `Guardrails active: headings locked to ${expectedHeadingFont}.`}
                  </span>
                </div>
                {deckState && onUpdateDeckState && (
                  <Button
                    size="xs"
                    variant="secondary"
                    data-testid="deck-brand-enforce-btn"
                    onClick={handleEnforceBrandKit}
                  >
                    Enforce Brand Kit
                  </Button>
                )}
              </div>
            )}

            {deckState && onUpdateDeckState && (
              <div className="pt-2 border-t border-[var(--velum-border)] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="tabular-nums text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                    Theme Tokens v3
                  </span>
                  <span className="text-[11px] text-[var(--velum-ink-muted)]">
                    Re-skins text, shapes &amp; charts across all slides
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {DECK_THEME_TOKENS_LIBRARY.map((tok) => (
                    <button
                      key={tok.id}
                      type="button"
                      data-testid={`deck-brand-token-${tok.id}`}
                      onClick={() => {
                        onUpdateDeckState(applyThemeTokensToDeck(deckState, tok));
                        setGuardrailNotice(`Applied "${tok.name}" token theme across ${deckState.slides.length} slides.`);
                        window.setTimeout(() => setGuardrailNotice(null), 2400);
                      }}
                      className="flex items-center gap-2 p-2 rounded-[8px] border border-[var(--velum-border)] hover:border-[var(--velum-accent-brand)] bg-[var(--velum-surface)] text-left transition-colors cursor-pointer"
                    >
                      <span className="flex items-center -space-x-1 shrink-0" aria-hidden="true">
                        <span className="w-4 h-4 rounded-full border border-black/10" style={{ backgroundColor: tok.bg }} />
                        <span className="w-4 h-4 rounded-full border border-black/10" style={{ backgroundColor: tok.accent }} />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[11.5px] font-medium truncate text-[var(--velum-ink)]">{tok.name}</span>
                        <span className="block text-[11px] text-[var(--velum-ink-muted)] capitalize">{tok.mode}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="tabular-nums text-[11px] uppercase text-[var(--velum-ink-muted)]">Logo Wordmark</span>
                <input
                  type="text"
                  aria-label="Logo Wordmark"
                  data-testid="deck-brand-logo-input"
                  value={brandKit.logoLabel}
                  onChange={(e) =>
                    onUpdateBrandKit({ ...brandKit, logoLabel: e.target.value })
                  }
                  className="w-full h-9 px-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] focus:border-[var(--velum-accent-brand)] focus:outline-none"
                />
              </label>

              <div className="block space-y-1">
                <span className="tabular-nums text-[11px] uppercase text-[var(--velum-ink-muted)] block">Heading Font</span>
                <Select
                  ariaLabel="Heading Font"
                  value={brandKit.headingFont}
                  onChange={(val) =>
                    onUpdateBrandKit({
                      ...brandKit,
                      headingFont: val as DeckBrandKit['headingFont'],
                    })
                  }
                  options={[
                    { value: 'geometric', label: 'DM Sans' },
                    { value: 'editorial', label: 'Instrument Serif' },
                    { value: 'mono', label: 'JetBrains Mono' },
                  ]}
                  className="w-full"
                />
              </div>

              <label className="block space-y-1">
                <span className="tabular-nums text-[11px] uppercase text-[var(--velum-ink-muted)]">Brand Accent Color</span>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    aria-label="Brand accent color picker"
                    value={/^#[0-9a-fA-F]{6}$/.test(brandKit.accentColor) ? brandKit.accentColor : DEFAULT_BRAND_KIT.accentColor}
                    onChange={(e) => onUpdateBrandKit({ ...brandKit, accentColor: e.target.value })}
                    className="h-9 w-11 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] cursor-pointer p-0.5"
                  />
                  <input
                    type="text"
                    aria-label="Brand accent hex"
                    value={brandKit.accentColor}
                    onChange={(e) => onUpdateBrandKit({ ...brandKit, accentColor: e.target.value })}
                    className="flex-1 h-9 px-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] font-mono text-[12px] text-[var(--velum-ink)]"
                  />
                </div>
              </label>

              <label className="block space-y-1">
                <span className="tabular-nums text-[11px] uppercase text-[var(--velum-ink-muted)]">Locked Slide Footer</span>
                <input
                  type="text"
                  aria-label="Locked Slide Footer"
                  value={brandKit.footerText}
                  onChange={(e) =>
                    onUpdateBrandKit({ ...brandKit, footerText: e.target.value })
                  }
                  className="w-full h-9 px-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] focus:border-[var(--velum-accent-brand)] focus:outline-none"
                />
              </label>
            </div>

            {/* Palette from Image Extraction */}
            <div className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/35 p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[12px] font-medium flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5 text-[var(--velum-accent-brand)]" />
                  <span>Extract Brand Palette from Image</span>
                </span>
                <input
                  ref={paletteInputRef}
                  type="file"
                  accept="image/*"
                  aria-label="Upload image for brand palette extraction"
                  onChange={handleExtractPaletteFile}
                  className="hidden"
                />
                <Button
                  size="xs"
                  variant="secondary"
                  loading={extractingPalette}
                  data-testid="deck-brand-extract-palette-btn"
                  onClick={() => paletteInputRef.current?.click()}
                >
                  <Upload className="w-3 h-3" />
                  <span>Upload Image</span>
                </Button>
              </div>
              {paletteError && (
                <p role="alert" className="text-[11.5px] text-[var(--velum-danger)]">
                  {paletteError}
                </p>
              )}
              {extractedPalette.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {extractedPalette.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => {
                        onUpdateBrandKit({ ...brandKit, accentColor: hex });
                        setGuardrailNotice(`Applied ${hex} as Brand Accent`);
                      }}
                      title={`Apply ${hex} as brand accent`}
                      className="h-7 px-2 rounded-[6px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] flex items-center gap-1.5 text-[11px] font-mono cursor-pointer hover:border-[var(--velum-accent-brand)]"
                    >
                      <span className="w-3.5 h-3.5 rounded-[3px] border border-[var(--velum-border)]" style={{ backgroundColor: hex }} />
                      <span>{hex}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Master Slide Layouts (Deck-level inheritance via resolveEffectiveSlide) */}
          {deckState && onUpdateDeckState && (
            <section
              data-testid="deck-master-layouts-section"
              className="space-y-3 pt-4 border-t border-[var(--velum-border)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="tabular-nums text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5" />
                  <span>Master Slide Layouts ({masterSlides.length})</span>
                </div>
                {activeSlide && (
                  <Button
                    size="xs"
                    variant="secondary"
                    data-testid="deck-create-master-btn"
                    onClick={handleCreateMasterFromSlide}
                  >
                    Save Current Slide as Master
                  </Button>
                )}
              </div>

              {activeSlide && masterSlides.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[12px] text-[var(--velum-ink-secondary)]">Active slide master:</span>
                  <div className="w-56">
                    <Select
                      ariaLabel="Assign master slide layout"
                      value={activeSlide.masterSlideId || ''}
                      onChange={handleAssignMaster}
                      options={[
                        { value: '', label: 'None (Detached)' },
                        ...masterSlides.map((m) => ({ value: m.id, label: m.title || m.id })),
                      ]}
                    />
                  </div>
                  {activeSlide.masterSlideId && (
                    <Button size="xs" variant="ghost" onClick={() => handleAssignMaster('')}>
                      Detach Master
                    </Button>
                  )}
                </div>
              )}

              {masterSlides.length === 0 ? (
                <EmptyState
                  compact
                  title="No custom Master Layouts yet"
                  description="Save the active slide as a Master Layout so shared backgrounds and headers inherit across slides."
                  actionLabel={activeSlide ? 'Create Master from Slide' : undefined}
                  onAction={activeSlide ? handleCreateMasterFromSlide : undefined}
                />
              ) : (
                <div className="space-y-2">
                  {masterSlides.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/35 p-3 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold truncate">{m.title || 'Master Layout'}</div>
                        <div className="tabular-nums text-[11px] text-[var(--velum-ink-muted)]">
                          Surface: {m.surface} · {(m.elements || []).length} inherited layers
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <Button size="xs" variant="secondary" onClick={() => handleCycleMasterSurface(m.id)}>
                          Surface ({m.surface})
                        </Button>
                        {activeSlide && (
                          <Button size="xs" variant="secondary" onClick={() => handleAssignMaster(m.id)}>
                            Assign
                          </Button>
                        )}
                        <Button size="xs" variant="secondary" onClick={() => handleApplyMasterToAll(m.id)}>
                          Apply All
                        </Button>
                        <button
                          type="button"
                          onClick={() => handleDeleteDeckMaster(m.id)}
                          aria-label={`Delete master ${m.title}`}
                          className="calque-icon-btn hover:text-[var(--velum-danger)]"
                        >
                          <IconTrash size={12} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          <section className="space-y-3 pt-4 border-t border-[var(--velum-border)]">
            <div className="tabular-nums text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
              Team Master Slides Library ({masters.length})
            </div>
            <div className="space-y-2">
              {masters.map((m) => (
                <div
                  key={m.id}
                  data-testid={`deck-master-item-${m.id}`}
                  className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/35 p-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="tabular-nums text-[11px] uppercase text-[var(--velum-ink-muted)]">
                      {m.category} · {m.slide.layout} · {m.savedAt}
                    </div>
                    <div className="font-semibold truncate">{m.name}</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      data-testid={`deck-insert-master-${m.id}`}
                      onClick={() => onInsertMaster(m)}
                      className="calque-btn-primary !h-8 !px-3"
                    >
                      Insert Slide
                    </button>
                    {!m.savedAt.includes('Built-in') && (
                      <button
                        type="button"
                        onClick={() => onDeleteMaster(m.id)}
                        aria-label={`Remove ${m.name}`}
                        className="calque-icon-btn hover:text-[var(--velum-danger)]"
                      >
                        <IconTrash size={12} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ============================================================================
// 3. BACK-ROW READABILITY AUDITOR & DESIGN CRITIC AUTO-FIX MODAL
// ============================================================================

export function DeckReadabilityModal({
  issues,
  activeSlide,
  canvasWidth = DECK_CANVAS_WIDTH,
  canvasHeight = DECK_CANVAS_HEIGHT,
  onApplyCriticFix,
  onSelectSlide,
  onClose,
}: {
  issues: DeckReadabilityIssue[];
  activeSlide?: DeckSlide;
  canvasWidth?: number;
  canvasHeight?: number;
  onApplyCriticFix?: (slideId: string, fixedElements: DeckCanvasElement[]) => void;
  onSelectSlide: (slideId: string) => void;
  onClose: () => void;
}) {
  const localCritic = useMemo(
    () => (activeSlide ? auditAndFixSlideDesign(activeSlide, canvasWidth, canvasHeight) : null),
    [activeSlide, canvasHeight, canvasWidth]
  );
  const [aiCriticState, setAiCriticState] = useState<{
    issues: DeckDesignCriticIssue[];
    fixedElements: DeckCanvasElement[];
    source: string;
  } | null>(null);
  const [runningAiCritic, setRunningAiCritic] = useState(false);
  const [fixApplied, setFixApplied] = useState(false);

  const criticIssues = aiCriticState?.issues ?? localCritic?.issues ?? [];
  const fixedElements = aiCriticState?.fixedElements ?? localCritic?.fixedElements ?? [];

  const handleRunRemoteCritic = async () => {
    if (!activeSlide) return;
    setRunningAiCritic(true);
    try {
      const res = await requestDesignCritic(activeSlide, canvasWidth, canvasHeight);
      setAiCriticState({
        issues: res.issues,
        fixedElements: res.fixedElements,
        source: res.source === 'ai' ? 'AI' : 'Local · Deterministic',
      });
    } finally {
      setRunningAiCritic(false);
    }
  };

  return (
    <Dialog open onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent
        hideCloseButton
        size="md"
        aria-label="Deck Readability Audit"
        data-testid="deck-readability-modal"
        className="max-w-lg rounded-[10px] p-0 max-h-[85vh] oc-floating-paper"
      >
        <div className="px-5 py-3.5 border-b border-[var(--velum-border)] flex items-center justify-between shrink-0">
          <div>
            <DialogTitle className="text-[14px] font-semibold">
              Readability &amp; Design Critic
            </DialogTitle>
            <DialogDescription className="text-[11.5px] text-[var(--velum-ink-muted)]">
              {issues.length === 0 && criticIssues.length === 0
                ? 'All slides pass legibility, contrast, and layout checks.'
                : `${issues.length + criticIssues.length} legibility or layout items detected`}
            </DialogDescription>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close readability audit"
            className="calque-icon-btn"
          >
            <IconClose size={14} />
          </button>
        </div>
        <div className="p-4 overflow-y-auto velum-thin-scroll space-y-4 text-[12.5px]">
          {activeSlide && (
            <section
              data-testid="deck-design-critic-section"
              className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/40 p-3 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Wand2 className="w-3.5 h-3.5 text-[var(--velum-accent-brand)]" />
                  <span className="font-semibold">Active Slide Critic</span>
                  {aiCriticState && <Badge variant="neutral">{aiCriticState.source}</Badge>}
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    size="xs"
                    variant="secondary"
                    loading={runningAiCritic}
                    onClick={() => void handleRunRemoteCritic()}
                  >
                    Re-scan
                  </Button>
                  {criticIssues.length > 0 && onApplyCriticFix && (
                    <Button
                      size="xs"
                      variant="primary"
                      data-testid="deck-readability-autofix-btn"
                      onClick={() => {
                        onApplyCriticFix(activeSlide.id, fixedElements);
                        setFixApplied(true);
                      }}
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>{fixApplied ? 'Auto-Fixed' : 'Auto-Fix Slide'}</span>
                    </Button>
                  )}
                </div>
              </div>
              {criticIssues.length === 0 ? (
                <p className="text-[12px] text-[var(--velum-ink-secondary)]">
                  No overlaps, off-canvas clips, or low-contrast text detected on the active slide.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {criticIssues.map((ci) => (
                    <div
                      key={ci.id}
                      className="rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] px-2.5 py-2 text-[12px] space-y-0.5"
                    >
                      <div className="flex items-center justify-between text-[10.5px] uppercase tabular-nums">
                        <span className={ci.severity === 'error' ? 'text-[var(--velum-danger)] font-bold' : 'text-[var(--velum-brass)] font-bold'}>
                          {ci.kind}
                        </span>
                        <span className="text-[var(--velum-ink-muted)]">
                          {ci.autoFixed ? 'Auto-fix ready' : 'Manual review'}
                        </span>
                      </div>
                      <div className="text-[var(--velum-ink-secondary)]">{ci.message}</div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          <div className="space-y-2">
            {issues.length === 0 ? (
              <div className="rounded-[8px] border border-[var(--velum-pine)] bg-[var(--velum-pine)]/10 text-[var(--velum-ink)] p-4 font-medium">
                All slides are crisp, scannable, and presenter-ready.
              </div>
            ) : (
              issues.map((issue) => (
                <button
                  key={issue.id}
                  type="button"
                  onClick={() => {
                    onSelectSlide(issue.slideId);
                    onClose();
                  }}
                  className="w-full text-left rounded-[8px] border border-[var(--velum-border)] hover:border-[var(--velum-border-strong)] hover:bg-[var(--velum-surface-muted)] p-3 space-y-1 cursor-pointer transition-colors"
                >
                  <div className="flex items-center justify-between tabular-nums text-[11px] uppercase">
                    <span
                      className={
                        issue.severity === 'warning'
                          ? 'text-[var(--velum-brass)] font-bold'
                          : 'text-[var(--velum-ink-muted)]'
                      }
                    >
                      {issue.severity} · Slide {issue.slideIndex + 1}
                    </span>
                    <span className="text-[var(--velum-accent-brand)] hover:underline">Jump →</span>
                  </div>
                  <div className="font-semibold truncate">{issue.slideTitle}</div>
                  <div className="text-[var(--velum-ink-secondary)]">{issue.message}</div>
                </button>
              ))
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ============================================================================
// 3B. MAGIC SWITCH PANEL (SUMMARY DOC / 9:16 SOCIAL REEL / TRANSLATE)
// ============================================================================

export function DeckMagicSwitchModal({
  deckState,
  onApplySlides,
  onClose,
}: {
  deckState: DeckState;
  onApplySlides?: (
    slides: DeckSlide[],
    meta?: { canvasWidth?: number; canvasHeight?: number; formatId?: string }
  ) => void;
  onClose: () => void;
}) {
  const [target, setTarget] = useState<'summary-doc' | 'reel-9x16' | 'translate'>('summary-doc');
  const [language, setLanguage] = useState('es');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sourceBadge, setSourceBadge] = useState<string | null>(null);
  const [summaryMarkdown, setSummaryMarkdown] = useState<string>('');
  const [convertedSlides, setConvertedSlides] = useState<DeckSlide[] | null>(null);
  const [copied, setCopied] = useState(false);

  const runTransform = useCallback(async () => {
    setLoading(true);
    setError(null);
    setCopied(false);
    try {
      const res = await requestMagicSwitch(target, deckState, { language });
      setSourceBadge(res.source === 'ai' ? 'AI' : 'Local · Deterministic');
      if (target === 'summary-doc') {
        setSummaryMarkdown(res.summaryMarkdown || '');
        setConvertedSlides(null);
      } else {
        setConvertedSlides(res.slides || []);
        setSummaryMarkdown('');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Magic Switch conversion failed.');
    } finally {
      setLoading(false);
    }
  }, [deckState, language, target]);

  useEffect(() => {
    void runTransform();
  }, [runTransform]);

  return (
    <Dialog open onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent
        hideCloseButton
        size="lg"
        aria-label="Magic Switch"
        data-testid="deck-magic-switch-modal"
        className="max-w-2xl rounded-[10px] p-0 max-h-[85vh] oc-floating-paper"
      >
        <div className="px-5 py-3.5 border-b border-[var(--velum-border)] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-4 h-4 text-[var(--velum-accent-brand)] shrink-0" />
            <DialogTitle className="text-[14px] font-semibold truncate">Magic Switch</DialogTitle>
            {sourceBadge && <Badge variant="neutral">{sourceBadge}</Badge>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close Magic Switch" className="calque-icon-btn">
            <IconClose size={14} />
          </button>
        </div>

        <div className="p-5 overflow-y-auto velum-thin-scroll space-y-4 text-[13px]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <StudioSegmentedControl
              ariaLabel="Magic Switch Target"
              value={target}
              onChange={(val) => setTarget(val)}
              options={[
                { id: 'summary-doc', label: 'Summary Doc' },
                { id: 'reel-9x16', label: '9:16 Social Reel' },
                { id: 'translate', label: 'Translate' },
              ]}
            />
            {target === 'translate' && (
              <div className="w-40">
                <Select
                  ariaLabel="Target language"
                  value={language}
                  onChange={setLanguage}
                  options={[
                    { value: 'es', label: 'Spanish (ES)' },
                    { value: 'fr', label: 'French (FR)' },
                    { value: 'de', label: 'German (DE)' },
                    { value: 'pt', label: 'Portuguese (PT)' },
                    { value: 'ja', label: 'Japanese (JA)' },
                  ]}
                />
              </div>
            )}
          </div>

          {loading ? (
            <div className="space-y-2" aria-busy="true">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-44 w-full rounded-[8px]" />
            </div>
          ) : error ? (
            <ErrorState
              compact
              title="Magic Switch failed"
              message={error}
              onRetry={() => void runTransform()}
              retrying={loading}
            />
          ) : target === 'summary-doc' ? (
            summaryMarkdown ? (
              <div className="space-y-3">
                <pre className="max-h-72 overflow-y-auto velum-thin-scroll rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 p-3 text-[12px] font-mono whitespace-pre-wrap">
                  {summaryMarkdown}
                </pre>
                <div className="flex items-center justify-end gap-2">
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      void navigator.clipboard?.writeText(summaryMarkdown).catch(() => undefined);
                      setCopied(true);
                      window.setTimeout(() => setCopied(false), 1800);
                    }}
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied Markdown' : 'Copy Summary Doc'}</span>
                  </Button>
                </div>
              </div>
            ) : (
              <EmptyState
                compact
                title="No slide content to summarize"
                description="Add slides to your deck before generating a summary document."
              />
            )
          ) : convertedSlides && convertedSlides.length > 0 ? (
            <div className="space-y-3">
              <div className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/40 p-3 space-y-2 max-h-64 overflow-y-auto velum-thin-scroll">
                {convertedSlides.map((sl, idx) => (
                  <div key={sl.id} className="flex items-center justify-between gap-2 text-[12.5px]">
                    <span className="truncate font-medium">
                      <span className="tabular-nums text-[var(--velum-ink-muted)] mr-2">{idx + 1}.</span>
                      {sl.title}
                    </span>
                    <span className="tabular-nums text-[11px] text-[var(--velum-ink-muted)] shrink-0">
                      {(sl.elements || []).length} layers
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-end gap-2">
                <Button size="sm" variant="secondary" onClick={() => void runTransform()}>
                  Regenerate
                </Button>
                {onApplySlides && (
                  <Button
                    size="sm"
                    variant="primary"
                    data-testid="deck-magic-switch-apply-btn"
                    onClick={() => {
                      onApplySlides(
                        convertedSlides,
                        target === 'reel-9x16'
                          ? { canvasWidth: 1080, canvasHeight: 1920, formatId: 'reel' }
                          : undefined
                      );
                      onClose();
                    }}
                  >
                    {target === 'reel-9x16' ? 'Apply 9:16 Reel to Deck' : 'Apply Translation'}
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <EmptyState
              compact
              title="No slides converted"
              description="Retry Magic Switch to generate converted slides."
              actionLabel="Retry"
              onAction={() => void runTransform()}
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ============================================================================
// 4. ASYNC SLIDE AUDIO/VIDEO NARRATION RECORDER BAR (IN NOTES VIEW)
// ============================================================================

export function DeckNarrationRecorder({
  slide,
  isPlayingAll,
  onSaveNarration,
  onClearNarration,
  onTogglePlayAll,
  onNotify,
}: {
  slide: DeckSlide;
  isPlayingAll: boolean;
  onSaveNarration: (narration: DeckSlideNarration) => void;
  onClearNarration: () => void;
  onTogglePlayAll: () => void;
  onNotify: (msg: string) => void;
}) {
  const [recordingMode, setRecordingMode] = useState<'audio' | 'video' | null>(null);
  const [recElapsed, setRecElapsed] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const stopRecording = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const mode = recordingMode || 'audio';
    const dur = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
    setRecordingMode(null);

    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
      return;
    }

    // Timed cue fallback (when running headless / without microphone hardware)
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    onSaveNarration({
      mode,
      mediaUrl: '',
      durationSec: dur,
      recordedAt: new Date().toISOString(),
    });
    onNotify(`Saved ${dur}s timed slide narration cue`);
  };

  const startRecording = async (mode: 'audio' | 'video') => {
    setRecElapsed(0);
    startTimeRef.current = Date.now();
    setRecordingMode(mode);
    timerRef.current = window.setInterval(
      () => setRecElapsed((s) => s + 1),
      1000
    );

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      onNotify('Recording timed slide narration cue (no microphone detected)');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: mode === 'video',
      });
      streamRef.current = stream;
      chunksRef.current = [];
      const mimeType = mode === 'video' ? 'video/webm' : 'audio/webm';
      const rec = new MediaRecorder(stream);
      recorderRef.current = rec;
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        const durationSec = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        const blob = new Blob(chunksRef.current, { type: mimeType });
        const reader = new FileReader();
        reader.onload = async () => {
          const dataUrl = String(reader.result || '');
          const uploaded = dataUrl
            ? await uploadBlobToServer({
                dataUrl,
                mimeType,
                fileName: `${slide.id}-narration.webm`,
              })
            : null;
          onSaveNarration({
            mode,
            mediaUrl: uploaded?.url || dataUrl,
            durationSec,
            recordedAt: new Date().toISOString(),
          });
          onNotify(`Saved ${durationSec}s ${mode} narration`);
        };
        reader.readAsDataURL(blob);
      };
      rec.start();
    } catch {
      onNotify('Mic permission unavailable — timing slide narration cue instead');
    }
  };

  return (
    <div
      data-testid="deck-narration-bar"
      className="w-full max-w-4xl rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink)] p-4 flex flex-wrap items-center justify-between gap-3"
    >
      <div className="space-y-0.5 min-w-0">
        <div className="tabular-nums text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
          Async Slide Narration · Slide Voiceover / Camera PiP
        </div>
        <div className="text-[12.5px] text-[var(--velum-ink-secondary)] truncate">
          {slide.narration
            ? `Recorded ${slide.narration.mode} clip (${slide.narration.durationSec}s)`
            : 'Record per-slide voice or video narration for async Review Room playback.'}
        </div>
      </div>

      <div className="w-full sm:w-auto flex flex-wrap items-center gap-2 min-w-0">
        {recordingMode ? (
          <button
            type="button"
            data-testid="deck-narration-stop-btn"
            onClick={stopRecording}
            className="h-8 px-3 rounded-[7px] bg-[var(--velum-danger)] text-white text-[12px] font-semibold tabular-nums cursor-pointer"
          >
            Stop ({recElapsed}s)
          </button>
        ) : (
          <>
            <button
              type="button"
              data-testid="deck-narration-audio-btn"
              onClick={() => void startRecording('audio')}
              className="calque-btn-secondary !h-8 !px-3"
            >
              Record Mic
            </button>
            <button
              type="button"
              onClick={() => void startRecording('video')}
              className="calque-btn-secondary !h-8 !px-3"
            >
              Record Video PiP
            </button>
          </>
        )}

        {slide.narration && (
          <button
            type="button"
            onClick={onClearNarration}
            className="calque-btn-secondary !h-8 !px-2.5 !text-[11.5px]"
          >
            Clear Clip
          </button>
        )}

        <button
          type="button"
          data-testid="deck-play-all-narrations-btn"
          onClick={onTogglePlayAll}
          className={
            isPlayingAll
              ? 'h-8 px-3 rounded-[7px] bg-[var(--velum-pine)] text-[var(--velum-on-accent-brand)] text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer'
              : 'calque-btn-secondary !h-8 !px-3 flex items-center gap-1.5'
          }
        >
          <IconPlay size={11} />
          <span>{isPlayingAll ? 'Pause Play-All' : 'Play-All Slides'}</span>
        </button>
      </div>

      {slide.narration?.mediaUrl && (
        <div className="w-full pt-2 border-t border-[var(--velum-border)]">
          {slide.narration.mode === 'video' ? (
            <video src={slide.narration.mediaUrl} controls className="max-h-36 rounded-[8px]" />
          ) : (
            <audio src={slide.narration.mediaUrl} controls className="w-full h-9" />
          )}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 5. SLIDE ANALYTICS TAB & BRANDED REVIEW ROOM PUBLISHER
// ============================================================================

export function DeckAnalyticsAndRoomView({
  scene,
  deckState,
  allScenes,
  onUpdateReviewRoom,
  onNotify,
}: {
  scene: SceneDocument;
  deckState: DeckState;
  allScenes: SceneDocument[];
  onUpdateReviewRoom: (config: DeckReviewRoomConfig) => void;
  onNotify: (msg: string) => void;
}) {
  const [summary, setSummary] = useState<DeckViewerAnalyticsSummary | null>(null);
  const localStats = useMemo(() => summarizeDeckAnalytics(scene.id), [scene.id]);
  const [loading, setLoading] = useState(true);
  const [analyticsError, setAnalyticsError] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [publishedUrl, setPublishedUrl] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setAnalyticsError(null);
    try {
      const resp = await fetch(
        `/api/deck-analytics/${encodeURIComponent(scene.id)}?totalSlides=${encodeURIComponent(
          String(Math.max(1, deckState.slides.length))
        )}`
      );
      const payload = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        summary?: DeckViewerAnalyticsSummary;
      };
      if (resp.ok && payload.ok && payload.summary) {
        setSummary(payload.summary);
      } else if (!resp.ok) {
        setAnalyticsError(payload.error || `Failed to load viewer telemetry (${resp.status}).`);
      }
    } catch (err) {
      setAnalyticsError(err instanceof Error ? err.message : 'Network error loading analytics.');
    } finally {
      setLoading(false);
    }
  }, [deckState.slides.length, scene.id]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const handlePublishReviewRoom = async () => {
    setPublishing(true);
    setPublishError(null);
    try {
      const candidateBoards = allScenes.filter(
        (s) => !s.isTrashed && s.id !== scene.id
      );
      const selectedIds =
        deckState.reviewRoom.linkedBoardIds.length > 0
          ? deckState.reviewRoom.linkedBoardIds
          : candidateBoards.slice(0, 3).map((b) => b.id);
      const linkedBoards = selectedIds
        .map((id) => candidateBoards.find((b) => b.id === id))
        .filter((b): b is SceneDocument => Boolean(b))
        .map((b) => ({
          id: b.id,
          title: b.title,
          appName: SUB_APP_DEFINITIONS[resolveSceneSubApp(b)].name,
          stats: `${(b.elements || []).length} elements · ${b.updatedAt}`,
        }));

      const roomId = deckState.reviewRoom.roomId || `room_${scene.id.slice(0, 18)}`;
      const resp = await fetch('/api/deck-rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomId,
          deckSceneId: scene.id,
          deckTitle: scene.title,
          config: deckState.reviewRoom,
          deckState,
          linkedBoards,
        }),
      });
      const payload = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        room?: { roomId: string };
      };
      if (resp.ok && payload.ok && payload.room) {
        const url = `${window.location.origin}/room/${payload.room.roomId}`;
        setPublishedUrl(url);
        onNotify('Published Branded Review Room');
      } else {
        const msg = payload.error || `Failed to publish Review Room (${resp.status})`;
        setPublishError(msg);
        onNotify(msg);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Network error publishing Review Room.';
      setPublishError(msg);
      onNotify(msg);
    } finally {
      setPublishing(false);
    }
  };

  const otherBoards = React.useMemo(() => {
    const seen = new Set<string>();
    return allScenes.filter((s) => {
      if (s.isTrashed || s.id === scene.id) return false;
      const appName = SUB_APP_DEFINITIONS[resolveSceneSubApp(s)].name;
      const key = `${appName}:${(s.title || '').trim().toLowerCase()}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [allScenes, scene.id]);

  return (
    <div
      data-testid="deck-analytics-view"
      className="flex-1 overflow-y-auto velum-thin-scroll bg-[var(--velum-canvas-bg)] text-[var(--velum-ink)] p-5 sm:p-8"
    >
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="tabular-nums text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
              Slide Engagement Telemetry &amp; Branded Review Rooms
            </div>
            <h2 className="text-[20px] font-bold mt-0.5">{scene.title}</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadAnalytics()}
              className="calque-btn-secondary"
            >
              Refresh
            </button>
            <button
              type="button"
              onClick={async () => {
                await fetch(`/api/deck-analytics/${encodeURIComponent(scene.id)}`, {
                  method: 'DELETE',
                });
                void loadAnalytics();
                onNotify('Cleared analytics history');
              }}
              className="calque-btn-secondary"
            >
              Reset Telemetry
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        {analyticsError ? (
          <ErrorState
            title="Could not load viewer analytics"
            message={analyticsError}
            onRetry={() => void loadAnalytics()}
            retrying={loading}
          />
        ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            ['Total Views', String(summary?.totalViews || 0)],
            ['Unique Viewers', String(summary?.uniqueViewers || 0)],
            ['Completion Rate', `${summary?.completionRatePct || 0}%`],
            ['Avg Dwell Time', `${summary?.avgTotalDwellSec || 0}s`],
          ].map(([label, val]) => (
            <div
              key={label}
              className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-4"
            >
              <div className="tabular-nums text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                {label}
              </div>
              {loading ? (
                <Skeleton className="h-7 w-16 mt-2" />
              ) : (
                <div className="tabular-nums text-[26px] font-bold mt-1">
                  {val}
                </div>
              )}
            </div>
          ))}
        </div>
        )}

        {/* Per-Slide Retention & Dwell Table */}
        <div className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--velum-border)] tabular-nums text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
            Per-Slide Views, Avg Dwell &amp; Drop-Off
          </div>
          {loading ? (
            <div className="p-4" aria-busy="true">
              <SkeletonTableRows rows={3} columns={4} />
            </div>
          ) : !summary || summary.perSlide.length === 0 ? (
            localStats.bySlide.length > 0 ? (
              <div className="overflow-x-auto velum-thin-scroll" data-testid="deck-local-analytics-table">
                <div className="px-4 py-2 text-[11.5px] text-[var(--velum-ink-muted)] border-b border-[var(--velum-border)]">
                  Local session telemetry ({localStats.totalViews} slide views · {localStats.totalDwellSec}s measured in this browser)
                </div>
                <table className="w-full text-left text-[12.5px]">
                  <thead className="border-b border-[var(--velum-border)] tabular-nums text-[11px] uppercase text-[var(--velum-ink-muted)]">
                    <tr>
                      <th className="px-4 py-2.5">Slide</th>
                      <th className="px-4 py-2.5 text-right">Views</th>
                      <th className="px-4 py-2.5 text-right">Avg Dwell</th>
                    </tr>
                  </thead>
                  <tbody>
                    {localStats.bySlide.map((row) => {
                      const sl = deckState.slides.find((s) => s.id === row.slideId);
                      return (
                        <tr key={row.slideId} className="border-t border-[var(--velum-border)]">
                          <td className="px-4 py-2.5 font-medium truncate max-w-[240px]">{sl?.title || row.slideId}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums">{row.views}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums">{row.avgDwellSec}s</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
            <div className="p-4">
              <EmptyState
                compact
                title="No viewer telemetry recorded yet"
                description="Present this deck or share a Review Room link to track per-slide dwell time and retention."
                actionLabel="Refresh Telemetry"
                onAction={() => void loadAnalytics()}
              />
            </div>
            )
          ) : (
            <div className="overflow-x-auto velum-thin-scroll">
              <table className="w-full text-left text-[12.5px]">
                <thead className="border-b border-[var(--velum-border)] tabular-nums text-[11px] uppercase text-[var(--velum-ink-muted)]">
                  <tr>
                    <th className="px-4 py-2.5">Slide</th>
                    <th className="px-4 py-2.5 text-right">Unique Views</th>
                    <th className="px-4 py-2.5 text-right">Avg Dwell</th>
                    <th className="px-4 py-2.5 text-right">Drop-Off</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.perSlide.map((row) => (
                    <tr
                      key={row.slideId}
                      className="border-t border-[var(--velum-border)]"
                    >
                      <td className="px-4 py-2.5 font-medium">{row.slideTitle}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums ">{row.views}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums ">{row.avgDwellSec}s</td>
                      <td className="px-4 py-2.5 text-right tabular-nums ">{row.dropoffPct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Branded Review Room Publisher */}
        <div
          data-testid="deck-review-room-publisher"
          className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="tabular-nums text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                Branded Client Review Room (/room/:roomId)
              </div>
              <h3 className="text-[15px] font-semibold mt-0.5">
                Publish Deal / Executive Microsite
              </h3>
            </div>
            <button
              type="button"
              data-testid="deck-publish-room-btn"
              disabled={publishing}
              aria-busy={publishing}
              onClick={() => void handlePublishReviewRoom()}
              className="calque-btn-secondary !h-9 !px-4 disabled:opacity-45"
            >
              {publishing ? 'Publishing…' : 'Publish Review Room'}
            </button>
          </div>

          {publishError && (
            <ErrorState
              compact
              title="Could not publish Review Room"
              message={publishError}
              onRetry={() => void handlePublishReviewRoom()}
              retrying={publishing}
            />
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12.5px]">
            <label className="block space-y-1">
              <span className="tabular-nums text-[11px] uppercase text-[var(--velum-ink-muted)]">Room Headline</span>
              <input
                type="text"
                aria-label="Review room headline"
                value={deckState.reviewRoom.title}
                onChange={(e) =>
                  onUpdateReviewRoom({ ...deckState.reviewRoom, title: e.target.value })
                }
                className="w-full h-9 px-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] focus:border-[var(--velum-accent-brand)] focus:outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="tabular-nums text-[11px] uppercase text-[var(--velum-ink-muted)]">Primary CTA Label</span>
              <input
                type="text"
                aria-label="Primary CTA label"
                value={deckState.reviewRoom.ctaLabel}
                onChange={(e) =>
                  onUpdateReviewRoom({ ...deckState.reviewRoom, ctaLabel: e.target.value })
                }
                className="w-full h-9 px-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] focus:border-[var(--velum-accent-brand)] focus:outline-none"
              />
            </label>
          </div>

          {otherBoards.length > 0 && (
            <div className="space-y-1.5">
              <span className="tabular-nums text-[11px] uppercase text-[var(--velum-ink-muted)]">
                Bundle Connected Workspace Boards ({deckState.reviewRoom.linkedBoardIds.length} selected)
              </span>
              <div className="flex flex-wrap gap-2">
                {otherBoards.slice(0, 6).map((b) => {
                  const selected = deckState.reviewRoom.linkedBoardIds.includes(b.id);
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => {
                        const prev = deckState.reviewRoom.linkedBoardIds;
                        const next = selected
                          ? prev.filter((id) => id !== b.id)
                          : [...prev, b.id];
                        onUpdateReviewRoom({ ...deckState.reviewRoom, linkedBoardIds: next });
                      }}
                      className={`h-7 px-2.5 rounded-[7px] border text-[11.5px] cursor-pointer transition-colors ${
                        selected
                          ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] border-[var(--velum-accent-brand)] font-medium'
                          : 'border-[var(--velum-border)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)]'
                      }`}
                    >
                      {SUB_APP_DEFINITIONS[resolveSceneSubApp(b)].name}: {b.title}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {publishedUrl && (
            <div
              data-testid="deck-published-room-banner"
              className="rounded-[8px] border border-[var(--velum-pine)] bg-[var(--velum-pine)]/10 text-[var(--velum-ink)] p-3 flex flex-wrap items-center justify-between gap-2 text-[12px]"
            >
              <span className="font-mono truncate">{publishedUrl}</span>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={`/room/${encodeURIComponent(deckState.reviewRoom.roomId)}`}
                  data-testid="deck-open-published-room-link"
                  className="calque-btn-secondary !h-7 !px-2.5"
                >
                  Open Room →
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
