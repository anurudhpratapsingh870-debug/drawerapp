import React, { useEffect, useState } from 'react';
import { Check, Languages, LayoutGrid, Sparkles, Wand2, X } from 'lucide-react';
import type { SceneDocument } from '../../types/excalidraw';
import type { DeckSlide, DeckState } from '../../utils/deckEngine';
import {
  type DeckDesignCriticIssue,
  type DeckMagicDesignVariant,
  requestDesignCritic,
  requestMagicDesign,
  requestMagicSwitch,
} from '../../utils/deckAiDesign';
import { DeckScaledSlideThumb } from './DeckScaledSlideThumb';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  EmptyState,
  ErrorState,
} from '@/src/components/ui';
import { StudioSegmentedControl } from '../ui/StudioSegmentedControl';
import { VelumSelect } from '../VelumSelect';

export type DeckMagicTab = 'design' | 'switch' | 'critic';

export interface DeckMagicDesignModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialTab?: DeckMagicTab;
  activeSlide: DeckSlide;
  deckState: DeckState;
  allScenes: SceneDocument[];
  canvasWidth: number;
  canvasHeight: number;
  onApplySlideVariant: (nextSlide: DeckSlide, label: string) => void;
  onApplyCriticFixes: (fixedElements: DeckSlide['elements']) => void;
  onApplySwitchSlides: (nextSlides: DeckSlide[], target: 'reel-9x16' | 'translate') => void;
  onNotify: (msg: string) => void;
}

export function DeckMagicDesignModal({
  open,
  onOpenChange,
  initialTab = 'design',
  activeSlide,
  deckState,
  allScenes,
  canvasWidth,
  canvasHeight,
  onApplySlideVariant,
  onApplyCriticFixes,
  onApplySwitchSlides,
  onNotify,
}: DeckMagicDesignModalProps) {
  const [tab, setTab] = useState<DeckMagicTab>(initialTab);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sourceBadge, setSourceBadge] = useState<string>('Local deterministic');

  const [variants, setVariants] = useState<DeckMagicDesignVariant[]>([]);
  const [issues, setIssues] = useState<DeckDesignCriticIssue[]>([]);
  const [fixedElements, setFixedElements] = useState<DeckSlide['elements']>([]);

  const [switchTarget, setSwitchTarget] = useState<'summary-doc' | 'reel-9x16' | 'translate'>(
    'summary-doc'
  );
  const [targetLanguage, setTargetLanguage] = useState('Spanish');
  const [switchSummary, setSwitchSummary] = useState<string | null>(null);
  const [switchSlides, setSwitchSlides] = useState<DeckSlide[] | null>(null);

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  const loadMagicDesign = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await requestMagicDesign(
        activeSlide,
        activeSlide.surface,
        deckState.brandKit
      );
      setVariants(res.variants.slice(0, 3));
      setSourceBadge(res.source === 'ai' ? res.model || 'AI Provider' : 'Local deterministic');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate layout variants.');
    } finally {
      setLoading(false);
    }
  };

  const loadDesignCritic = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await requestDesignCritic(activeSlide, canvasWidth, canvasHeight);
      setIssues(res.issues);
      setFixedElements(res.fixedElements);
      setSourceBadge(res.source === 'ai' ? res.model || 'AI Provider' : 'Local deterministic');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Design critic failed.');
    } finally {
      setLoading(false);
    }
  };

  const runMagicSwitch = async () => {
    setLoading(true);
    setError(null);
    setSwitchSummary(null);
    setSwitchSlides(null);
    try {
      const res = await requestMagicSwitch(switchTarget, deckState, {
        language: targetLanguage,
      });
      setSourceBadge(res.source === 'ai' ? res.model || 'AI Provider' : 'Local deterministic');
      if (res.summaryMarkdown) setSwitchSummary(res.summaryMarkdown);
      if (res.slides) setSwitchSlides(res.slides);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Magic Switch failed.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    if (tab === 'design' && variants.length === 0) {
      void loadMagicDesign();
    } else if (tab === 'critic') {
      void loadDesignCritic();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, tab, activeSlide.id]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        hideCloseButton
        size="lg"
        data-testid="deck-magic-design-modal"
        className="max-w-3xl rounded-[16px] p-0 overflow-hidden bg-[var(--velum-surface)] border border-[var(--velum-border-strong)] shadow-[var(--shadow-l3)] max-h-[88vh] flex flex-col"
      >
        <div className="px-6 py-4 border-b border-[var(--velum-border)] flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--velum-accent-brand)] shrink-0" />
              <DialogTitle className="text-[15px] font-semibold text-[var(--velum-ink)] truncate">
                Magic Studio
              </DialogTitle>
              <span
                data-testid="deck-magic-source-badge"
                className="px-2 py-0.5 rounded-full text-[10.5px] font-medium bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] shrink-0"
              >
                {sourceBadge}
              </span>
            </div>
            <DialogDescription className="text-[12px] text-[var(--velum-ink-muted)] mt-0.5">
              Redesign layouts, transform formats, and auto-fix contrast or overlaps.
            </DialogDescription>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close Magic Studio"
            className="calque-icon-btn"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 pt-3 pb-2 border-b border-[var(--velum-border)] flex items-center justify-between gap-3 shrink-0">
          <StudioSegmentedControl
            ariaLabel="Magic Studio tool"
            value={tab}
            onChange={(next) => setTab(next as DeckMagicTab)}
            options={[
              { id: 'design', label: 'Magic Design (3)', testId: 'deck-magic-tab-design' },
              { id: 'switch', label: 'Magic Switch', testId: 'deck-magic-tab-switch' },
              { id: 'critic', label: 'Design Critic', testId: 'deck-magic-tab-critic' },
            ]}
          />
          {tab === 'design' && (
            <Button variant="secondary" size="xs" onClick={() => void loadMagicDesign()} disabled={loading}>
              Regenerate
            </Button>
          )}
          {tab === 'critic' && (
            <Button variant="secondary" size="xs" onClick={() => void loadDesignCritic()} disabled={loading}>
              Re-scan slide
            </Button>
          )}
        </div>

        <div className="p-6 overflow-y-auto velum-thin-scroll flex-1 space-y-4 text-[13px]">
          {error && (
            <ErrorState
              compact
              title="Magic Studio error"
              message={error}
              onRetry={() => {
                if (tab === 'design') void loadMagicDesign();
                else if (tab === 'critic') void loadDesignCritic();
                else void runMagicSwitch();
              }}
            />
          )}

          {tab === 'design' && (
            <>
              {loading && variants.length === 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4" aria-busy="true">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="space-y-2">
                      <div className="aspect-video rounded-[10px] bg-[var(--velum-surface-muted)] animate-pulse" />
                      <div className="h-4 w-2/3 rounded bg-[var(--velum-surface-muted)] animate-pulse" />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {variants.map((variant) => {
                    const previewSlide: DeckSlide = {
                      ...activeSlide,
                      backgroundColor: variant.backgroundColor,
                      surface: variant.surface,
                      elements: variant.elements,
                    };
                    return (
                      <div
                        key={variant.id}
                        data-testid={`deck-magic-variant-${variant.id}`}
                        className="rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] overflow-hidden flex flex-col hover:border-[var(--velum-accent-brand)] transition-colors"
                      >
                        <div
                          className="w-full bg-[var(--velum-surface-muted)] border-b border-[var(--velum-border)] overflow-hidden"
                          style={{ aspectRatio: `${canvasWidth} / ${canvasHeight}` }}
                        >
                          <DeckScaledSlideThumb
                            slide={previewSlide}
                            allScenes={allScenes}
                            canvasWidth={canvasWidth}
                            canvasHeight={canvasHeight}
                          />
                        </div>
                        <div className="p-3 flex flex-col flex-1 gap-2">
                          <div>
                            <div className="text-[12.5px] font-semibold text-[var(--velum-ink)] flex items-center gap-1.5">
                              <LayoutGrid className="w-3.5 h-3.5 text-[var(--velum-accent-brand)] shrink-0" />
                              <span className="truncate">{variant.name}</span>
                            </div>
                            <p className="text-[11px] text-[var(--velum-ink-muted)] mt-0.5 line-clamp-2">
                              {variant.description}
                            </p>
                          </div>
                          <Button
                            variant="primary"
                            size="xs"
                            className="mt-auto w-full justify-center"
                            onClick={() => {
                              onApplySlideVariant(previewSlide, variant.name);
                              onOpenChange(false);
                            }}
                          >
                            Apply layout
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {tab === 'switch' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {(
                  [
                    { id: 'summary-doc', label: 'Summary Doc', hint: 'Structured executive handout', icon: Wand2 },
                    { id: 'reel-9x16', label: '9:16 Social Reel', hint: 'Reflow slides for portrait video', icon: LayoutGrid },
                    { id: 'translate', label: 'Translate Deck', hint: 'Translate copy & keep layout', icon: Languages },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active = switchTarget === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-testid={`deck-switch-target-${item.id}`}
                      onClick={() => setSwitchTarget(item.id)}
                      className={`p-3 rounded-[10px] border text-left cursor-pointer transition-colors ${
                        active
                          ? 'border-[var(--velum-accent-brand)] bg-[var(--velum-accent-brand-soft)]/55'
                          : 'border-[var(--velum-border)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)]/60'
                      }`}
                    >
                      <Icon className="w-4 h-4 text-[var(--velum-accent-brand)] mb-1.5" />
                      <div className="text-[12.5px] font-semibold">{item.label}</div>
                      <div className="text-[11px] text-[var(--velum-ink-muted)] mt-0.5">{item.hint}</div>
                    </button>
                  );
                })}
              </div>

              {switchTarget === 'translate' && (
                <div className="flex items-center gap-2">
                  <label htmlFor="deck-switch-lang" className="text-[12px] font-medium shrink-0">
                    Target language
                  </label>
                  <div className="w-[160px]">
                    <VelumSelect
                      id="deck-switch-lang"
                      ariaLabel="Target language"
                      value={targetLanguage}
                      onChange={setTargetLanguage}
                      compact
                      options={[
                        { value: 'Spanish', label: 'Spanish' },
                        { value: 'French', label: 'French' },
                        { value: 'German', label: 'German' },
                        { value: 'Hindi', label: 'Hindi' },
                        { value: 'Japanese', label: 'Japanese' },
                      ]}
                    />
                  </div>
                </div>
              )}

              <Button
                variant="primary"
                size="sm"
                disabled={loading}
                aria-busy={loading}
                data-testid="deck-magic-switch-run-btn"
                onClick={() => void runMagicSwitch()}
              >
                {loading ? 'Generating…' : 'Run Magic Switch'}
              </Button>

              {switchSummary && (
                <div className="space-y-2 rounded-[10px] border border-[var(--velum-border)] p-4 bg-[var(--velum-surface-muted)]/40">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold">Executive summary handout</span>
                    <Button
                      variant="secondary"
                      size="xs"
                      onClick={() => {
                        void navigator.clipboard?.writeText(switchSummary);
                        onNotify('Copied summary Markdown');
                      }}
                    >
                      Copy Markdown
                    </Button>
                  </div>
                  <pre className="text-[11.5px] whitespace-pre-wrap break-words font-sans text-[var(--velum-ink-secondary)] max-h-60 overflow-y-auto velum-thin-scroll">
                    {switchSummary}
                  </pre>
                </div>
              )}

              {switchSlides && switchSlides.length > 0 && (
                <div className="space-y-2 rounded-[10px] border border-[var(--velum-border)] p-4 bg-[var(--velum-surface-muted)]/40">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold">
                      Ready: {switchSlides.length} transformed {switchSlides.length === 1 ? 'page' : 'pages'}
                    </span>
                    <Button
                      variant="primary"
                      size="xs"
                      onClick={() => {
                        onApplySwitchSlides(
                          switchSlides,
                          switchTarget === 'reel-9x16' ? 'reel-9x16' : 'translate'
                        );
                        onOpenChange(false);
                      }}
                    >
                      Apply to deck
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'critic' && (
            <div className="space-y-3">
              {loading ? (
                <div className="h-24 rounded-[10px] bg-[var(--velum-surface-muted)] animate-pulse" aria-busy="true" />
              ) : issues.length === 0 ? (
                <EmptyState
                  compact
                  icon={<Check className="w-5 h-5 text-[var(--velum-success)]" />}
                  title="Slide looks balanced"
                  description="No overlaps, low-contrast text, or margin crowding detected on this slide."
                />
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12.5px] font-semibold tabular-nums">
                      {issues.length} {issues.length === 1 ? 'issue' : 'issues'} detected
                    </span>
                    <Button
                      variant="primary"
                      size="xs"
                      data-testid="deck-critic-fix-all-btn"
                      onClick={() => {
                        onApplyCriticFixes(fixedElements);
                        onOpenChange(false);
                      }}
                    >
                      Fix all automatically
                    </Button>
                  </div>
                  <div className="space-y-2">
                    {issues.map((issue) => (
                      <div
                        key={issue.id}
                        className="rounded-[10px] border border-[var(--velum-border)] px-3.5 py-2.5 flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-[12.5px] font-semibold text-[var(--velum-ink)] capitalize">
                            {issue.kind.replace('-', ' ')}
                          </div>
                          <p className="text-[11.5px] text-[var(--velum-ink-secondary)] mt-0.5">
                            {issue.message}
                          </p>
                        </div>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase bg-[var(--velum-warning)]/15 text-[var(--velum-warning)] shrink-0">
                          {issue.severity}
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
