import React from 'react';
import { ArrowUpRight, Plus, Trash2 } from 'lucide-react';
import type { DeckSlide } from '../../utils/deckEngine';
import { Button, Field, Input, Textarea } from '../ui';

interface DeckOutlineViewProps {
  title: string;
  slides: DeckSlide[];
  activeSlideId: string;
  onSelectAndOpen: (slideId: string) => void;
  onUpdateSlide: (slideId: string, patch: Partial<DeckSlide>) => void;
  onAddSlideAfter: (slideId: string) => void;
}

/**
 * Calm linear Outline Editor spanning every slide in the deck.
 * Lets presenters structure sections, titles, subtitles, bullets, and speaker notes without hunting slide-by-slide.
 */
export function DeckOutlineView({
  title,
  slides,
  activeSlideId,
  onSelectAndOpen,
  onUpdateSlide,
  onAddSlideAfter,
}: DeckOutlineViewProps) {
  return (
    <div
      data-testid="deck-outline-view"
      className="flex-1 overflow-y-auto velum-thin-scroll bg-[var(--velum-canvas-bg)] p-4 sm:p-8"
    >
      <div className="max-w-3xl mx-auto space-y-5">
        <header className="space-y-1">
          <div className="text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] tabular-nums">
            Deck outline · {slides.length} {slides.length === 1 ? 'slide' : 'slides'}
          </div>
          <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--velum-ink)]">
            {title}
          </h2>
          <p className="text-[13px] text-[var(--velum-ink-secondary)]">
            Edit sections, headlines, key bullets, and speaker notes linearly. Changes sync immediately to every slide.
          </p>
        </header>

        <div className="space-y-4">
          {slides.map((slide, idx) => {
            const isActive = slide.id === activeSlideId;
            const bullets = slide.bullets || [];
            return (
              <section
                key={slide.id}
                data-testid={`deck-outline-card-${slide.id}`}
                className={`rounded-[12px] border bg-[var(--velum-surface)] p-4 sm:p-5 space-y-3 transition-colors ${
                  isActive
                    ? 'border-[var(--velum-accent-brand)]/60 ring-1 ring-[var(--velum-accent-brand-soft)]'
                    : 'border-[var(--velum-border)]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--velum-border)]">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="h-6 min-w-6 px-1.5 rounded-[6px] bg-[var(--velum-surface-muted)] text-[11.5px] font-semibold tabular-nums text-[var(--velum-ink-secondary)] inline-flex items-center justify-center">
                      {idx + 1}
                    </span>
                    <span className="text-[12px] text-[var(--velum-ink-muted)] capitalize">
                      {slide.layout}
                      {slide.hidden ? ' · Hidden' : ''}
                    </span>
                    {slide.sectionTitle && (
                      <span className="px-1.5 py-0.5 rounded-[5px] bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] text-[11px] font-medium truncate max-w-[160px]">
                        {slide.sectionTitle}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button variant="ghost" size="xs" onClick={() => onAddSlideAfter(slide.id)}>
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add below</span>
                    </Button>
                    <Button variant="secondary" size="xs" onClick={() => onSelectAndOpen(slide.id)}>
                      <span>Edit canvas</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-[1fr_200px] gap-3">
                  <Field label="Slide headline">
                    <Input
                      value={slide.title || ''}
                      placeholder="Untitled slide"
                      onChange={(e) => onUpdateSlide(slide.id, { title: e.target.value })}
                    />
                  </Field>
                  <Field label="Section / chapter">
                    <Input
                      value={slide.sectionTitle || ''}
                      placeholder="Optional section"
                      onChange={(e) =>
                        onUpdateSlide(slide.id, { sectionTitle: e.target.value || undefined })
                      }
                    />
                  </Field>
                </div>

                <Field label="Subtitle">
                  <Input
                    value={slide.subtitle || ''}
                    placeholder="Supporting sentence or context"
                    onChange={(e) => onUpdateSlide(slide.id, { subtitle: e.target.value })}
                  />
                </Field>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-medium text-[var(--velum-ink-secondary)]">
                      Key points ({bullets.length})
                    </span>
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() =>
                        onUpdateSlide(slide.id, { bullets: [...bullets, 'New key point'] })
                      }
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add bullet</span>
                    </Button>
                  </div>
                  {bullets.length === 0 ? (
                    <p className="text-[12px] text-[var(--velum-ink-muted)]">
                      No bullets yet on this slide.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {bullets.map((b, bi) => (
                        <div key={bi} className="flex items-center gap-1.5">
                          <span className="text-[11px] font-mono tabular-nums text-[var(--velum-ink-muted)] w-5 text-right shrink-0">
                            {bi + 1}.
                          </span>
                          <Input
                            aria-label={`Slide ${idx + 1} bullet ${bi + 1}`}
                            value={b}
                            onChange={(e) =>
                              onUpdateSlide(slide.id, {
                                bullets: bullets.map((x, xi) => (xi === bi ? e.target.value : x)),
                              })
                            }
                            className="h-8 min-h-[32px] text-[12.5px]"
                          />
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Remove bullet ${bi + 1}`}
                            onClick={() =>
                              onUpdateSlide(slide.id, {
                                bullets: bullets.filter((_, xi) => xi !== bi),
                              })
                            }
                            className="h-8 w-8 min-h-[32px] min-w-[32px] text-[var(--velum-ink-muted)] hover:text-[var(--velum-danger)]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <Field label="Speaker notes">
                  <Textarea
                    rows={2}
                    value={slide.speakerNotes || ''}
                    placeholder="Talking points, pacing cues, or Q&A prompts…"
                    onChange={(e) => onUpdateSlide(slide.id, { speakerNotes: e.target.value })}
                    className="text-[12.5px]"
                  />
                </Field>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
