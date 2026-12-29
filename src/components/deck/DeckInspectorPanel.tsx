import React, { useEffect, useState } from 'react';
import { ChevronDown, Mic, Sparkles, X } from 'lucide-react';
import { SceneDocument } from '../../types/excalidraw';
import {
  DECK_LAYOUT_META,
  DeckBrandKit,
  DeckChartType,
  DeckPollWidget,
  DeckSlide,
  DeckSlideLayout,
  DeckSlideStatus,
  DeckSlideSurface,
  DeckSlideTransition,
  parseChartCsv,
  serializeChartCsv,
} from '../../utils/deckEngine';
import { resolveSceneSubApp, SUB_APP_DEFINITIONS } from '../../utils/subAppEngine';
import { uploadBlobToServer } from '../../services/workspaceApi';
import { IconMoreHorizontal } from '../icons/VelumIcons';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Select,
  StudioSegmentedControl,
} from '../ui';
import { CalqueCheckbox } from '../ui/VelumPrimitives';
import { playTactileSound } from '../../utils/tactileSound';
import { authorizedFetch } from '../../services/clientAuth';

interface DeckInspectorPanelProps {
  slide: DeckSlide;
  allScenes: SceneDocument[];
  currentSceneId: string;
  canDelete: boolean;
  brandKit?: DeckBrandKit;
  onUpdateBrandKit?: (next: DeckBrandKit) => void;
  onUpdateSlide: (patch: Partial<DeckSlide>) => void;
  onDeleteSlide: () => void;
  onToggleHidden: () => void;
  onSaveAsMaster?: (slide: DeckSlide) => void;
  onOpenAudio?: () => void;
  onCloseMobile?: () => void;
  onNotify?: (msg: string) => void;
}

const THEME_SWATCHES = [
  { label: 'Cobalt', hex: '#4f46e5' },
  { label: 'Graphite', hex: '#181a1f' },
  { label: 'Emerald', hex: '#15803d' },
  { label: 'Amber', hex: '#b45309' },
  { label: 'Rose', hex: '#be123c' },
  { label: 'Cyan', hex: '#0e7490' },
];

function InspectorSection({
  title,
  defaultOpen = false,
  meta,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  meta?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="deck-insp-accordion">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="deck-insp-trigger"
      >
        <span className="truncate">{title}</span>
        <span className="flex items-center gap-1.5 shrink-0">
          {meta && (
            <span className="text-[10.5px] font-medium text-[var(--velum-ink-muted)] tabular-nums">
              {meta}
            </span>
          )}
          <ChevronDown
            size={13}
            strokeWidth={1.75}
            className={`text-[var(--velum-ink-muted)] transition-transform duration-150 ${
              open ? 'rotate-180' : ''
            }`}
          />
        </span>
      </button>
      {open && <div className="deck-insp-body">{children}</div>}
    </section>
  );
}

export function DeckInspectorPanel({
  slide,
  allScenes,
  currentSceneId,
  canDelete,
  brandKit,
  onUpdateBrandKit,
  onUpdateSlide,
  onDeleteSlide,
  onToggleHidden,
  onSaveAsMaster,
  onOpenAudio,
  onCloseMobile,
  onNotify,
}: DeckInspectorPanelProps) {
  const [inspectorTab, setInspectorTab] = useState<'slide' | 'animate'>('slide');
  const [transitionDurationMs, setTransitionDurationMs] = useState(220);
  const [transitionEase, setTransitionEase] = useState<'ease-out' | 'linear' | 'gentle'>('ease-out');

  const portalCandidates = allScenes.filter(
    (s) => !s.isTrashed && s.id !== currentSceneId
  );

  const [csvDraft, setCsvDraft] = useState<string>(() =>
    slide.chartData ? serializeChartCsv(slide.chartData) : 'Quarter, Target, Actual\nQ1, 40, 44\nQ2, 55, 62\nQ3, 70, 81'
  );
  const [seedWord, setSeedWord] = useState('');
  const [aiPolishing, setAiPolishing] = useState<string | null>(null);
  const [translateLang, setTranslateLang] = useState('Spanish');

  useEffect(() => {
    if (slide.chartData) {
      setCsvDraft(serializeChartCsv(slide.chartData));
    }
  }, [slide.id, slide.chartData]);

  const handleApplyCsv = () => {
    const chartType = slide.chartData?.chartType || 'bar';
    const parsed = parseChartCsv(csvDraft, chartType);
    onUpdateSlide({
      chartData: {
        ...parsed,
        unit: slide.chartData?.unit || '',
      },
    });
    onNotify?.('Updated slide chart data');
  };

  const handleUploadImage = async (file: File) => {
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      if (!dataUrl) return;
      const uploaded = await uploadBlobToServer({
        dataUrl,
        mimeType: file.type || 'image/png',
        fileName: file.name,
      });
      onUpdateSlide({ mediaUrl: uploaded?.url || dataUrl });
      onNotify?.(uploaded ? 'Uploaded media to workspace vault' : 'Attached image to slide');
    };
    reader.readAsDataURL(file);
  };

  const handleAiPolish = async (
    mode: 'tighten' | 'metrics' | 'notes' | 'translate'
  ) => {
    setAiPolishing(mode);
    try {
      const resp = await authorizedFetch('/api/ai/diagram', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'deck-polish-slide',
          mode,
          language: translateLang,
          slide: {
            layout: slide.layout,
            title: slide.title,
            subtitle: slide.subtitle,
            bullets: slide.bullets,
            speakerNotes: slide.speakerNotes,
          },
        }),
      });
      const payload = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        title?: string;
        subtitle?: string;
        bullets?: string[];
        metrics?: Array<{ label: string; value: string; delta: string }>;
        speakerNotes?: string;
        error?: string;
      };
      if (!resp.ok || !payload.ok) {
        onNotify?.(payload.error || 'AI slide polish unavailable');
        return;
      }
      const patch: Partial<DeckSlide> = {};
      if (mode === 'metrics' && payload.metrics && payload.metrics.length > 0) {
        patch.layout = 'metrics';
        patch.metrics = payload.metrics.slice(0, 4).map((m, i) => ({
          id: `${slide.id}_aim${i}`,
          label: String(m.label || 'Metric'),
          value: String(m.value || '—'),
          delta: String(m.delta || ''),
        }));
      }
      if (payload.title) patch.title = payload.title;
      if (payload.subtitle) patch.subtitle = payload.subtitle;
      if (payload.bullets && payload.bullets.length > 0) patch.bullets = payload.bullets;
      if (payload.speakerNotes) patch.speakerNotes = payload.speakerNotes;
      onUpdateSlide(patch);
      onNotify?.('Applied AI slide polish');
    } catch {
      onNotify?.('Failed to polish slide');
    } finally {
      setAiPolishing(null);
    }
  };

  const updatePoll = (patch: Partial<DeckPollWidget>) => {
    const base: DeckPollWidget = slide.poll || {
      enabled: true,
      kind: 'multiple',
      question: 'Vote on the key priority:',
      options: [
        { id: `${slide.id}_o1`, label: 'Option A', votes: 0 },
        { id: `${slide.id}_o2`, label: 'Option B', votes: 0 },
      ],
    };
    onUpdateSlide({ poll: { ...base, ...patch } });
  };

  return (
    <aside
      data-testid="deck-inspector-panel"
      aria-label="Slide properties"
      className="w-full h-full shrink-0 bg-[var(--velum-surface)] text-[var(--velum-ink)] flex flex-col overflow-hidden"
    >
      {/* Top Slide | Animate segmented switcher */}
      <div className="px-2.5 py-2 border-b border-[var(--velum-border)] flex items-center gap-1.5 shrink-0">
        <div className="flex-1 min-w-0">
          <StudioSegmentedControl
            size="sm"
            ariaLabel="Slide inspector tabs"
            value={inspectorTab}
            onChange={setInspectorTab}
            options={[
              { id: 'slide', label: 'Slide', testId: 'deck-insp-tab-slide' },
              { id: 'animate', label: 'Animate', testId: 'deck-insp-tab-animate' },
            ]}
          />
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="!w-7 !h-7 shrink-0" aria-label="More slide actions" title="More slide actions">
              <IconMoreHorizontal size={15} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {onSaveAsMaster && (
              <DropdownMenuItem data-testid="deck-save-master-btn" onSelect={() => onSaveAsMaster(slide)}>
                Save as master slide
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onSelect={onToggleHidden}>
              {slide.hidden ? 'Show in presentation' : 'Hide in presentation'}
            </DropdownMenuItem>
            {canDelete && (
              <DropdownMenuItem onSelect={onDeleteSlide}>
                Delete slide
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
        {onCloseMobile && (
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden !w-7 !h-7 shrink-0"
            aria-label="Close slide inspector"
            onClick={onCloseMobile}
          >
            <X size={15} strokeWidth={1.75} />
          </Button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto velum-thin-scroll text-[12px]">
        {inspectorTab === 'animate' ? (
          <div className="p-3 space-y-4">
            <div className="space-y-1.5">
              <span className="text-[11px] font-medium text-[var(--velum-ink-secondary)]">
                Transition
              </span>
              <Select
                testId="deck-transition-select"
                ariaLabel="Slide transition"
                compact
                value={slide.transition}
                onChange={(val) => onUpdateSlide({ transition: val as DeckSlideTransition })}
                options={[
                  { value: 'fade', label: 'Fade' },
                  { value: 'slide', label: 'Slide' },
                  { value: 'push', label: 'Smooth Push' },
                  { value: 'scale', label: 'Subtle Scale' },
                ]}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-[var(--velum-ink-secondary)]">
                  Duration
                </span>
                <span className="text-[11px] tabular-nums text-[var(--velum-ink-muted)]">
                  {transitionDurationMs}ms
                </span>
              </div>
              <input
                type="range"
                aria-label="Transition duration in milliseconds"
                min={100}
                max={300}
                step={20}
                value={transitionDurationMs}
                onChange={(e) => setTransitionDurationMs(Number(e.target.value))}
                className="w-full accent-[var(--velum-accent-brand)] cursor-pointer"
              />
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] font-medium text-[var(--velum-ink-secondary)]">
                Easing
              </span>
              <Select
                ariaLabel="Transition easing"
                compact
                value={transitionEase}
                onChange={(val) => setTransitionEase(val as 'ease-out' | 'linear' | 'gentle')}
                options={[
                  { value: 'ease-out', label: 'Ease out' },
                  { value: 'gentle', label: 'Gentle curve' },
                  { value: 'linear', label: 'Linear' },
                ]}
              />
            </div>

            <div className="pt-2 border-t border-[var(--velum-border)]">
              <CalqueCheckbox
                checked={slide.stepBuildEnabled}
                onChange={(next) => {
                  playTactileSound('tick');
                  onUpdateSlide({ stepBuildEnabled: next });
                }}
                label="Step-by-step build reveal"
                className="text-[12px]"
              />
            </div>
          </div>
        ) : (
          <>
            {/* Calm primary Slide properties */}
            <div className="p-3 space-y-3 border-b border-[var(--velum-border)]">
              <div className="space-y-1">
                <span className="text-[11px] font-medium text-[var(--velum-ink-secondary)]">
                  Layout
                </span>
                <Select
                  testId="deck-layout-select"
                  ariaLabel="Slide master layout"
                  compact
                  value={slide.layout}
                  onChange={(val) => {
                    const nextLayout = val as DeckSlideLayout;
                    onUpdateSlide({
                      layout: nextLayout,
                      portal:
                        nextLayout === 'portal' && !slide.portal
                          ? { sceneId: portalCandidates[0]?.id || '', caption: 'Live Workspace Board', zoomPct: 100 }
                          : slide.portal,
                      leftColumnTitle:
                        nextLayout === 'comparison' && !slide.leftColumnTitle
                          ? 'Option A · Approach'
                          : slide.leftColumnTitle,
                      leftColumnBullets:
                        nextLayout === 'comparison' && (!slide.leftColumnBullets || slide.leftColumnBullets.length === 0)
                          ? ['Fast initial rollout', 'Lower upfront complexity']
                          : slide.leftColumnBullets,
                      rightColumnTitle:
                        nextLayout === 'comparison' && !slide.rightColumnTitle
                          ? 'Option B · Scale'
                          : slide.rightColumnTitle,
                      rightColumnBullets:
                        nextLayout === 'comparison' && (!slide.rightColumnBullets || slide.rightColumnBullets.length === 0)
                          ? ['Higher long-term leverage', 'Enterprise governance ready']
                          : slide.rightColumnBullets,
                      metrics:
                        nextLayout === 'metrics' && slide.metrics.length === 0
                          ? [
                              { id: 'm1', label: 'Throughput', value: '+38%', delta: 'Quarter over quarter' },
                              { id: 'm2', label: 'Active Users', value: '2,410', delta: '+19% MoM' },
                              { id: 'm3', label: 'Reliability', value: '99.95%', delta: 'SLA target met' },
                            ]
                          : slide.metrics,
                      chartData:
                        nextLayout === 'chart' && !slide.chartData
                          ? {
                              chartType: 'bar',
                              unit: 'K',
                              seriesNames: ['Target', 'Actual'],
                              rows: [
                                { label: 'Q1', values: [40, 44] },
                                { label: 'Q2', values: [55, 62] },
                                { label: 'Q3', values: [70, 81] },
                              ],
                            }
                          : slide.chartData,
                      wordCloudEntries:
                        nextLayout === 'word-cloud' && (!slide.wordCloudEntries || slide.wordCloudEntries.length === 0)
                          ? [
                              { word: 'Reliability', count: 8 },
                              { word: 'Velocity', count: 6 },
                              { word: 'Clarity', count: 5 },
                            ]
                          : slide.wordCloudEntries,
                      quoteCallout:
                        nextLayout === 'code-quote' && !slide.quoteCallout && !slide.codeBlock
                          ? {
                              quote: 'Live boards keep every executive review aligned on real numbers.',
                              author: 'VP Engineering',
                            }
                          : slide.quoteCallout,
                    });
                  }}
                  options={DECK_LAYOUT_META.map((item) => ({
                    value: item.id,
                    label: item.label,
                  }))}
                />
              </div>

              <div className="space-y-1.5">
                <span className="text-[11px] font-medium text-[var(--velum-ink-secondary)]">
                  Background
                </span>
                <div role="radiogroup" aria-label="Slide background" className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'paper', label: 'Paper', bg: '#ffffff', ink: '#111827', border: '#e5e7eb' },
                      { id: 'cream', label: 'Warm', bg: '#faf6ef', ink: '#292524', border: '#e7dfd3' },
                      { id: 'ink', label: 'Dark', bg: '#111318', ink: '#f8fafc', border: '#2a2f3a' },
                    ] as const
                  ).map((sw) => {
                    const active = slide.surface === sw.id;
                    return (
                      <button
                        key={sw.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => onUpdateSlide({ surface: sw.id as DeckSlideSurface })}
                        className={`rounded-[7px] p-1 border text-center cursor-pointer transition-all duration-150 ${
                          active
                            ? 'border-[var(--velum-accent-brand)] ring-2 ring-[var(--velum-accent-brand-soft)]'
                            : 'border-[var(--velum-border)] hover:border-[var(--velum-border-strong)]'
                        }`}
                      >
                        <div
                          className="h-6 rounded-[4px] border flex items-center justify-center text-[10px] font-semibold"
                          style={{ backgroundColor: sw.bg, color: sw.ink, borderColor: sw.border }}
                        >
                          Aa
                        </div>
                        <div className="text-[10.5px] font-medium text-[var(--velum-ink-secondary)] mt-0.5">
                          {sw.label}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {brandKit && onUpdateBrandKit && (
                <>
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-medium text-[var(--velum-ink-secondary)]">
                      Theme
                    </span>
                    <div className="flex items-center gap-2 flex-wrap">
                      {THEME_SWATCHES.map((sw) => {
                        const active = brandKit.accentColor?.toLowerCase() === sw.hex.toLowerCase();
                        return (
                          <button
                            key={sw.hex}
                            type="button"
                            aria-label={`Set theme color ${sw.label}`}
                            aria-pressed={active}
                            title={sw.label}
                            onClick={() => onUpdateBrandKit({ ...brandKit, accentColor: sw.hex })}
                            className={`w-5 h-5 rounded-full cursor-pointer transition-transform ${
                              active ? 'ring-2 ring-offset-2 ring-[var(--velum-accent-brand)] scale-105' : 'hover:scale-105'
                            }`}
                            style={{ backgroundColor: sw.hex }}
                          />
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <span className="text-[11px] font-medium text-[var(--velum-ink-secondary)]">
                      Typography
                    </span>
                    <Select
                      testId="deck-typography-select"
                      ariaLabel="Deck typography"
                      compact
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
                    />
                  </div>
                </>
              )}

              {onOpenAudio && (
                <button
                  type="button"
                  onClick={onOpenAudio}
                  className="w-full h-8 px-2.5 rounded-[7px] border border-[var(--velum-border)] hover:border-[var(--velum-border-strong)] bg-[var(--velum-surface-subtle)] hover:bg-[var(--velum-surface-muted)] flex items-center justify-between text-[12px] font-medium text-[var(--velum-ink)] cursor-pointer transition-colors"
                >
                  <span className="flex items-center gap-1.5">
                    <Mic size={13} strokeWidth={1.75} className="text-[var(--velum-ink-muted)]" />
                    <span>Audio</span>
                  </span>
                  <span className="text-[11px] text-[var(--velum-ink-muted)]">
                    {slide.narration ? `${slide.narration.durationSec}s` : '+'}
                  </span>
                </button>
              )}
            </div>

            {/* Collapsible Slide Content */}
            <InspectorSection title="Content" defaultOpen>
              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-[var(--velum-ink-secondary)]">Headline</span>
                <textarea
                  rows={2}
                  data-testid="deck-slide-title-input"
                  value={slide.title}
                  onChange={(e) => onUpdateSlide({ title: e.target.value })}
                  className="w-full p-2 border border-[var(--velum-border-strong)] font-semibold leading-snug resize-y focus:border-[var(--velum-accent-brand)] focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-[var(--velum-ink-secondary)]">Subtitle</span>
                <textarea
                  rows={2}
                  value={slide.subtitle}
                  onChange={(e) => onUpdateSlide({ subtitle: e.target.value })}
                  className="w-full p-2 border border-[var(--velum-border-strong)] focus:border-[var(--velum-accent-brand)] focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-2 gap-1.5">
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-[var(--velum-ink-secondary)]">Kicker</span>
                  <input
                    type="text"
                    value={slide.kicker}
                    onChange={(e) => onUpdateSlide({ kicker: e.target.value })}
                    className="w-full h-7 px-2 border border-[var(--velum-border-strong)] focus:border-[var(--velum-accent-brand)] focus:outline-none"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-[var(--velum-ink-secondary)]">Section</span>
                  <input
                    type="text"
                    value={slide.sectionTitle || ''}
                    placeholder="Section"
                    onChange={(e) => onUpdateSlide({ sectionTitle: e.target.value })}
                    className="w-full h-7 px-2 border border-[var(--velum-border-strong)] focus:border-[var(--velum-accent-brand)] focus:outline-none"
                  />
                </label>
              </div>

              {slide.layout !== 'portal' &&
                slide.layout !== 'comparison' &&
                slide.layout !== 'chart' &&
                slide.layout !== 'word-cloud' &&
                slide.layout !== 'code-quote' && (
                  <label className="block space-y-1">
                    <span className="text-[11px] font-medium text-[var(--velum-ink-secondary)]">
                      Key points
                    </span>
                    <textarea
                      rows={3}
                      value={slide.bullets.join('\n')}
                      onChange={(e) =>
                        onUpdateSlide({
                          bullets: e.target.value
                            .split('\n')
                            .map((line) => line.trim())
                            .filter(Boolean),
                        })
                      }
                      className="w-full p-2 border border-[var(--velum-border-strong)] focus:border-[var(--velum-accent-brand)] focus:outline-none"
                    />
                  </label>
                )}
            </InspectorSection>

            {/* Layout-specific contextual sections */}
            {slide.layout === 'chart' && (
              <InspectorSection title="Chart Data" defaultOpen>
                <div className="grid grid-cols-2 gap-1.5">
                  <Select
                    testId="deck-chart-type-select"
                    ariaLabel="Chart type"
                    compact
                    value={slide.chartData?.chartType || 'bar'}
                    onChange={(val) => {
                      const nextType = val as DeckChartType;
                      if (slide.chartData) {
                        onUpdateSlide({
                          chartData: { ...slide.chartData, chartType: nextType },
                        });
                      } else {
                        onUpdateSlide({ chartData: parseChartCsv(csvDraft, nextType) });
                      }
                    }}
                    options={[
                      { value: 'bar', label: 'Bar' },
                      { value: 'stacked_bar', label: 'Stacked' },
                      { value: 'line', label: 'Line' },
                      { value: 'donut', label: 'Donut' },
                      { value: 'funnel', label: 'Funnel' },
                    ]}
                  />
                  <input
                    type="text"
                    value={slide.chartData?.unit || ''}
                    placeholder="Unit"
                    onChange={(e) => {
                      if (slide.chartData) {
                        onUpdateSlide({ chartData: { ...slide.chartData, unit: e.target.value } });
                      }
                    }}
                    className="h-7 px-2 border border-[var(--velum-border-strong)] focus:border-[var(--velum-accent-brand)] focus:outline-none"
                  />
                </div>
                <textarea
                  rows={4}
                  data-testid="deck-chart-csv-input"
                  value={csvDraft}
                  onChange={(e) => setCsvDraft(e.target.value)}
                  className="w-full p-2 border border-[var(--velum-border-strong)] font-mono text-[11px] focus:border-[var(--velum-accent-brand)] focus:outline-none"
                />
                <button
                  type="button"
                  data-testid="deck-chart-apply-csv-btn"
                  onClick={handleApplyCsv}
                  className="calque-btn-secondary w-full !h-7 justify-center !text-[11px]"
                >
                  Update chart
                </button>
              </InspectorSection>
            )}

            {slide.layout === 'word-cloud' && (
              <InspectorSection title="Word Cloud" defaultOpen>
                <input
                  type="text"
                  value={slide.wordCloudPrompt || ''}
                  onChange={(e) => onUpdateSlide({ wordCloudPrompt: e.target.value })}
                  placeholder="Audience prompt…"
                  className="w-full h-7 px-2 border border-[var(--velum-border-strong)] focus:border-[var(--velum-accent-brand)] focus:outline-none"
                />
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={seedWord}
                    onChange={(e) => setSeedWord(e.target.value)}
                    placeholder="Add word…"
                    className="flex-1 min-w-0 h-7 px-2 border border-[var(--velum-border-strong)] focus:border-[var(--velum-accent-brand)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const w = seedWord.trim();
                      if (!w) return;
                      setSeedWord('');
                      const existing = slide.wordCloudEntries || [];
                      const idx = existing.findIndex((e) => e.word.toLowerCase() === w.toLowerCase());
                      const next =
                        idx >= 0
                          ? existing.map((e, i) => (i === idx ? { ...e, count: e.count + 1, hidden: false } : e))
                          : [...existing, { word: w, count: 3, hidden: false }];
                      onUpdateSlide({ wordCloudEntries: next });
                    }}
                    className="calque-btn-secondary !h-7 !px-2 !text-[11px]"
                  >
                    + Add
                  </button>
                </div>
                <div className="space-y-1 max-h-32 overflow-y-auto velum-thin-scroll">
                  {(slide.wordCloudEntries || []).map((entry) => (
                    <div
                      key={entry.word}
                      className="flex items-center justify-between gap-2 px-2 py-1 rounded-[5px] border border-[var(--velum-border)] text-[11px]"
                    >
                      <span className={entry.hidden ? 'line-through opacity-50 truncate' : 'truncate'}>
                        {entry.word} ({entry.count})
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSlide({
                            wordCloudEntries: (slide.wordCloudEntries || []).map((w) =>
                              w.word === entry.word ? { ...w, hidden: !w.hidden } : w
                            ),
                          })
                        }
                        className="text-[10.5px] text-[var(--velum-accent-brand)] hover:underline cursor-pointer shrink-0"
                      >
                        {entry.hidden ? 'Show' : 'Hide'}
                      </button>
                    </div>
                  ))}
                </div>
              </InspectorSection>
            )}

            {slide.layout === 'code-quote' && (
              <InspectorSection title="Quote & Media" defaultOpen>
                <textarea
                  rows={2}
                  value={slide.quoteCallout?.quote || ''}
                  placeholder="Pull-quote…"
                  onChange={(e) =>
                    onUpdateSlide({
                      quoteCallout: e.target.value
                        ? { quote: e.target.value, author: slide.quoteCallout?.author || 'Executive Sponsor' }
                        : null,
                    })
                  }
                  className="w-full p-2 border border-[var(--velum-border-strong)] focus:border-[var(--velum-accent-brand)] focus:outline-none"
                />
                <input
                  type="text"
                  value={slide.quoteCallout?.author || ''}
                  placeholder="Attribution…"
                  onChange={(e) =>
                    slide.quoteCallout &&
                    onUpdateSlide({
                      quoteCallout: { ...slide.quoteCallout, author: e.target.value },
                    })
                  }
                  className="w-full h-7 px-2 border border-[var(--velum-border-strong)] focus:border-[var(--velum-accent-brand)] focus:outline-none"
                />
                <textarea
                  rows={2}
                  value={slide.codeBlock?.code || ''}
                  placeholder="Code snippet…"
                  onChange={(e) =>
                    onUpdateSlide({
                      codeBlock: e.target.value
                        ? { language: slide.codeBlock?.language || 'ts', code: e.target.value }
                        : null,
                    })
                  }
                  className="w-full p-2 border border-[var(--velum-border-strong)] font-mono text-[11px] focus:border-[var(--velum-accent-brand)] focus:outline-none"
                />
                <label className="block">
                  <span className="text-[11px] font-medium text-[var(--velum-ink-secondary)] block mb-1">
                    Slide image
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void handleUploadImage(file);
                    }}
                    className="w-full text-[11px]"
                  />
                </label>
              </InspectorSection>
            )}

            {slide.layout === 'comparison' && (
              <InspectorSection title="Comparison & Poll" defaultOpen>
                <input
                  type="text"
                  data-testid="deck-comp-left-title-input"
                  value={slide.leftColumnTitle || ''}
                  placeholder="Option A heading"
                  onChange={(e) => onUpdateSlide({ leftColumnTitle: e.target.value })}
                  className="w-full h-7 px-2 border border-[var(--velum-border-strong)] focus:border-[var(--velum-accent-brand)] focus:outline-none"
                />
                <textarea
                  rows={2}
                  data-testid="deck-comp-left-bullets-input"
                  value={(slide.leftColumnBullets || []).join('\n')}
                  placeholder="Option A points"
                  onChange={(e) =>
                    onUpdateSlide({
                      leftColumnBullets: e.target.value.split('\n').map((l) => l.trim()).filter(Boolean),
                    })
                  }
                  className="w-full p-2 border border-[var(--velum-border-strong)] focus:border-[var(--velum-accent-brand)] focus:outline-none"
                />
                <input
                  type="text"
                  data-testid="deck-comp-right-title-input"
                  value={slide.rightColumnTitle || ''}
                  placeholder="Option B heading"
                  onChange={(e) => onUpdateSlide({ rightColumnTitle: e.target.value })}
                  className="w-full h-7 px-2 border border-[var(--velum-border-strong)] focus:border-[var(--velum-accent-brand)] focus:outline-none"
                />
                <textarea
                  rows={2}
                  data-testid="deck-comp-right-bullets-input"
                  value={(slide.rightColumnBullets || []).join('\n')}
                  placeholder="Option B points"
                  onChange={(e) =>
                    onUpdateSlide({
                      rightColumnBullets: e.target.value.split('\n').map((l) => l.trim()).filter(Boolean),
                    })
                  }
                  className="w-full p-2 border border-[var(--velum-border-strong)] focus:border-[var(--velum-accent-brand)] focus:outline-none"
                />

                <div className="flex items-center justify-between pt-1 border-t border-[var(--velum-border)]">
                  <span className="text-[11px] font-medium text-[var(--velum-ink-secondary)]">
                    Live poll
                  </span>
                  <CalqueCheckbox
                    testId="deck-poll-enabled-checkbox"
                    checked={Boolean(slide.poll?.enabled)}
                    onChange={(next) => {
                      playTactileSound('tick');
                      updatePoll({ enabled: next });
                    }}
                    ariaLabel="Enable audience poll"
                  />
                </div>
                {slide.poll?.enabled && (
                  <>
                    <Select
                      testId="deck-poll-kind-select"
                      ariaLabel="Poll type"
                      compact
                      value={slide.poll.kind || 'multiple'}
                      onChange={(val) => {
                        const nextKind = val as 'multiple' | 'rating' | 'quiz';
                        if (nextKind === 'rating') {
                          updatePoll({
                            kind: 'rating',
                            options: [
                              { id: 'r1', label: '1 · Low', votes: 1 },
                              { id: 'r2', label: '2 · Fair', votes: 2 },
                              { id: 'r3', label: '3 · Solid', votes: 4 },
                              { id: 'r4', label: '4 · High', votes: 7 },
                              { id: 'r5', label: '5 · Peak', votes: 5 },
                            ],
                            ratingScores: [1, 2, 4, 7, 5],
                          });
                        } else {
                          updatePoll({
                            kind: nextKind,
                            correctOptionId: nextKind === 'quiz' ? slide.poll?.options[0]?.id : undefined,
                          });
                        }
                      }}
                      options={[
                        { value: 'multiple', label: 'Multiple choice' },
                        { value: 'rating', label: '1–5 rating' },
                        { value: 'quiz', label: 'Quiz' },
                      ]}
                    />
                    <input
                      type="text"
                      data-testid="deck-poll-question-input"
                      aria-label="Poll question"
                      value={slide.poll.question}
                      onChange={(e) => updatePoll({ question: e.target.value })}
                      className="w-full h-7 px-2 border border-[var(--velum-border-strong)] focus:border-[var(--velum-accent-brand)] focus:outline-none"
                    />
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[10.5px] text-[var(--velum-ink-muted)]">
                        <span>Options</span>
                        <button
                          type="button"
                          onClick={() =>
                            updatePoll({
                              options: [
                                ...(slide.poll?.options || []),
                                {
                                  id: `${slide.id}_o${Date.now().toString(36).slice(-3)}`,
                                  label: `Option ${String.fromCharCode(65 + (slide.poll?.options.length || 0))}`,
                                  votes: 0,
                                },
                              ],
                            })
                          }
                          className="text-[var(--velum-accent-brand)] hover:underline cursor-pointer"
                        >
                          + Add
                        </button>
                      </div>
                      {slide.poll.options.map((opt, idx) => (
                        <div key={opt.id} className="flex items-center gap-1">
                          <input
                            type="text"
                            value={opt.label}
                            onChange={(e) =>
                              updatePoll({
                                options: slide.poll!.options.map((o, i) =>
                                  i === idx ? { ...o, label: e.target.value } : o
                                ),
                              })
                            }
                            className="flex-1 min-w-0 h-7 px-2 border border-[var(--velum-border-strong)] focus:border-[var(--velum-accent-brand)] focus:outline-none"
                          />
                          {slide.poll!.options.length > 2 && (
                            <button
                              type="button"
                              onClick={() =>
                                updatePoll({
                                  options: slide.poll!.options.filter((_, i) => i !== idx),
                                })
                              }
                              aria-label={`Remove option ${opt.label}`}
                              className="h-7 px-2 rounded-[5px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[11px] cursor-pointer"
                            >
                              ×
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </InspectorSection>
            )}

            {slide.layout === 'portal' && (
              <InspectorSection title="Live Portal" defaultOpen>
                <Select
                  testId="deck-portal-board-select"
                  ariaLabel="Portal linked board"
                  compact
                  value={slide.portal?.sceneId || ''}
                  onChange={(val) =>
                    onUpdateSlide({
                      portal: {
                        sceneId: val,
                        caption: slide.portal?.caption || 'Live Calque Board Portal',
                        zoomPct: slide.portal?.zoomPct || 100,
                      },
                    })
                  }
                  options={[
                    { value: '', label: 'Auto-link workspace board' },
                    ...portalCandidates.map((s) => ({
                      value: s.id,
                      label: `${SUB_APP_DEFINITIONS[resolveSceneSubApp(s)].name} — ${s.title}`,
                    })),
                  ]}
                />
                <label className="block space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-[var(--velum-ink-muted)] tabular-nums">
                    <span>Zoom</span>
                    <span>{slide.portal?.zoomPct || 100}%</span>
                  </div>
                  <input
                    type="range"
                    min={85}
                    max={115}
                    step={5}
                    value={slide.portal?.zoomPct || 100}
                    onChange={(e) =>
                      onUpdateSlide({
                        portal: {
                          sceneId: slide.portal?.sceneId || '',
                          caption: slide.portal?.caption || 'Live Calque Board Portal',
                          zoomPct: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full accent-[var(--velum-accent-brand)]"
                  />
                </label>
              </InspectorSection>
            )}

            {/* Collapsible AI Polish, Metadata & Notes */}
            <InspectorSection title="AI Slide Polish">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-[var(--velum-ink-muted)] flex items-center gap-1">
                  <Sparkles size={11} strokeWidth={1.75} />
                  <span>Target language</span>
                </span>
                <Select
                  ariaLabel="Translate language"
                  compact
                  className="w-[70px]"
                  value={translateLang}
                  onChange={(val) => setTranslateLang(val)}
                  options={[
                    { value: 'Spanish', label: 'ES' },
                    { value: 'French', label: 'FR' },
                    { value: 'German', label: 'DE' },
                    { value: 'Japanese', label: 'JA' },
                  ]}
                />
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ['tighten', 'Tighten'],
                    ['metrics', '3 Metrics'],
                    ['notes', 'Draft notes'],
                    ['translate', `→ ${translateLang}`],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    data-testid={`deck-polish-${mode}`}
                    disabled={aiPolishing !== null}
                    onClick={() => void handleAiPolish(mode)}
                    className="calque-btn-secondary !h-7 !px-2 !text-[11px] justify-center disabled:opacity-45"
                  >
                    {aiPolishing === mode ? 'Working…' : label}
                  </button>
                ))}
              </div>
            </InspectorSection>

            <InspectorSection title="Status & Notes">
              <div className="grid grid-cols-2 gap-1.5">
                <Select
                  testId="deck-status-select"
                  ariaLabel="Slide status"
                  compact
                  value={slide.status || 'draft'}
                  onChange={(val) => onUpdateSlide({ status: val as DeckSlideStatus })}
                  options={[
                    { value: 'draft', label: 'Draft' },
                    { value: 'review', label: 'Review' },
                    { value: 'approved', label: 'Approved' },
                  ]}
                />
                <input
                  type="text"
                  aria-label="Slide owner"
                  value={slide.owner || ''}
                  placeholder="Owner"
                  onChange={(e) => onUpdateSlide({ owner: e.target.value })}
                  className="w-full h-7 px-2 border border-[var(--velum-border-strong)] focus:border-[var(--velum-accent-brand)] focus:outline-none"
                />
              </div>
              <textarea
                rows={3}
                data-testid="deck-inspector-notes-input"
                aria-label="Slide speaker notes"
                value={slide.speakerNotes}
                onChange={(e) => onUpdateSlide({ speakerNotes: e.target.value })}
                placeholder="Presenter talking points..."
                className="w-full p-2 border border-[var(--velum-border-strong)] leading-relaxed focus:border-[var(--velum-accent-brand)] focus:outline-none"
              />
            </InspectorSection>
          </>
        )}
      </div>
    </aside>
  );
}
