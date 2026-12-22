import React, { useEffect, useState } from 'react';
import { SceneDocument } from '../../types/excalidraw';
import {
  DECK_LAYOUT_META,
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
import { uploadBlobToServer } from '../../services/workspaceApi';
import { resolveSceneSubApp, SUB_APP_DEFINITIONS } from '../../utils/subAppEngine';
import { IconSpark, IconTrash } from '../icons/VelumIcons';
import { authorizedFetch } from '../../services/clientAuth';
import { CalqueCheckbox } from '../ui/VelumPrimitives';
import { playTactileSound } from '../../utils/tactileSound';

interface DeckInspectorPanelProps {
  slide: DeckSlide;
  allScenes: SceneDocument[];
  currentSceneId: string;
  canDelete: boolean;
  onUpdateSlide: (patch: Partial<DeckSlide>) => void;
  onDeleteSlide: () => void;
  onToggleHidden: () => void;
  onSaveAsMaster?: (slide: DeckSlide) => void;
  onNotify?: (msg: string) => void;
}

export function DeckInspectorPanel({
  slide,
  allScenes,
  currentSceneId,
  canDelete,
  onUpdateSlide,
  onDeleteSlide,
  onToggleHidden,
  onSaveAsMaster,
  onNotify,
}: DeckInspectorPanelProps) {
  const portalCandidates = allScenes.filter(
    (s) => !s.isTrashed && s.id !== currentSceneId
  );

  const [csvDraft, setCsvDraft] = useState(() =>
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

  const handleAiPolish = async (mode: 'tighten' | 'metrics' | 'notes' | 'translate') => {
    setAiPolishing(mode);
    try {
      const resp = await authorizedFetch('/api/ai/studio-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'deck-polish-slide',
          mode,
          targetLanguage: translateLang,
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
        error?: string;
        result?: {
          title?: string;
          subtitle?: string;
          bullets?: string[];
          metrics?: { label: string; value: string; delta: string }[];
          speakerNotes?: string;
        };
      };
      if (!resp.ok || !payload.ok || !payload.result) {
        onNotify?.(payload.error || 'AI slide polish unavailable');
        return;
      }
      const r = payload.result;
      const patch: Partial<DeckSlide> = {};
      if (mode === 'metrics' && Array.isArray(r.metrics) && r.metrics.length > 0) {
        patch.layout = 'metrics';
        patch.metrics = r.metrics.slice(0, 3).map((m, i) => ({
          id: `${slide.id}_aim${i}`,
          label: m.label,
          value: m.value,
          delta: m.delta,
        }));
      }
      if (r.title && mode !== 'notes') patch.title = r.title;
      if (typeof r.subtitle === 'string' && mode !== 'notes') patch.subtitle = r.subtitle;
      if (Array.isArray(r.bullets) && mode !== 'notes') patch.bullets = r.bullets;
      if (typeof r.speakerNotes === 'string') patch.speakerNotes = r.speakerNotes;
      onUpdateSlide(patch);
      onNotify?.('Applied Gemini slide polish');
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
      className="w-[330px] shrink-0 border-l border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink)] flex flex-col overflow-hidden"
    >
      <div className="px-4 py-3 border-b border-[var(--velum-border)] flex items-center justify-between">
        <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
          Slide Inspector
        </span>
        <div className="flex items-center gap-1.5">
          {onSaveAsMaster && (
            <button
              type="button"
              data-testid="deck-save-master-btn"
              onClick={() => onSaveAsMaster(slide)}
              className="calque-btn-secondary !h-7 !px-2 !text-[11px]"
              title="Save as reusable Team Master Slide"
            >
              + Master
            </button>
          )}
          <button
            type="button"
            onClick={onToggleHidden}
            className={`h-7 px-2 rounded-[7px] border text-[11px] font-medium cursor-pointer transition-colors ${
              slide.hidden
                ? 'bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] border-transparent'
                : 'border-[var(--velum-border)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
            }`}
          >
            {slide.hidden ? 'Hidden' : 'Hide'}
          </button>
          {canDelete && (
            <button
              type="button"
              onClick={onDeleteSlide}
              aria-label="Delete slide"
              className="w-7 h-7 rounded-[7px] hover:bg-[var(--velum-danger-soft)] text-[var(--velum-danger)] flex items-center justify-center cursor-pointer transition-colors"
            >
              <IconTrash size={13} />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto velum-thin-scroll p-4 space-y-4 text-[12.5px]">
        {/* Workflow Status & Owner */}
        <div className="grid grid-cols-2 gap-2.5">
          <label className="block space-y-1">
            <span className="font-mono text-[11px] uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
              Status
            </span>
            <select
              data-testid="deck-status-select"
              value={slide.status || 'draft'}
              onChange={(e) =>
                onUpdateSlide({ status: e.target.value as DeckSlideStatus })
              }
              className="w-full h-8 px-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[12px] focus:border-[var(--velum-accent-brand)] focus:outline-none"
            >
              <option value="draft">Draft</option>
              <option value="review">In Review</option>
              <option value="approved">Approved</option>
            </select>
          </label>
          <label className="block space-y-1">
            <span className="font-mono text-[11px] uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
              Owner
            </span>
            <input
              type="text"
              value={slide.owner || ''}
              placeholder="Maya Lin"
              onChange={(e) => onUpdateSlide({ owner: e.target.value })}
              className="w-full h-8 px-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[12px] focus:border-[var(--velum-accent-brand)] focus:outline-none"
            />
          </label>
        </div>

        {/* Master Layout */}
        <label className="block space-y-1">
          <span className="font-mono text-[11px] uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
            Master Layout
          </span>
          <select
            data-testid="deck-layout-select"
            value={slide.layout}
            onChange={(e) => {
              const nextLayout = e.target.value as DeckSlideLayout;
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
            className="w-full h-8 px-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[12px] focus:border-[var(--velum-accent-brand)] focus:outline-none"
          >
            {DECK_LAYOUT_META.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>

        {/* Surface & Transition */}
        <div className="grid grid-cols-2 gap-2.5">
          <label className="block space-y-1">
            <span className="font-mono text-[11px] uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
              Surface
            </span>
            <select
              value={slide.surface}
              onChange={(e) =>
                onUpdateSlide({ surface: e.target.value as DeckSlideSurface })
              }
              className="w-full h-8 px-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[12px] focus:border-[var(--velum-accent-brand)] focus:outline-none"
            >
              <option value="paper">Paper White</option>
              <option value="cream">Warm Neutral</option>
              <option value="ink">Ink Dark</option>
            </select>
          </label>
          <label className="block space-y-1">
            <span className="font-mono text-[11px] uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
              Transition
            </span>
            <select
              data-testid="deck-transition-select"
              value={slide.transition}
              onChange={(e) =>
                onUpdateSlide({ transition: e.target.value as DeckSlideTransition })
              }
              className="w-full h-8 px-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[12px] focus:border-[var(--velum-accent-brand)] focus:outline-none"
            >
              <option value="fade">Fade</option>
              <option value="slide">Slide</option>
              <option value="push">Smooth Push</option>
              <option value="scale">Subtle Scale</option>
            </select>
          </label>
        </div>

        <CalqueCheckbox
          checked={slide.stepBuildEnabled}
          onChange={(next) => {
            playTactileSound('tick');
            onUpdateSlide({ stepBuildEnabled: next });
          }}
          label="Step-by-step build reveal in Presenter View"
          className="text-[12px]"
        />

        {/* AI 1-Click Slide Polish */}
        <div className="space-y-2 pt-2 border-t border-[var(--velum-border)]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-[0.05em] text-[var(--velum-ink-muted)] flex items-center gap-1">
              <IconSpark size={11} className="text-[var(--velum-accent-brand)]" />
              <span>AI Slide Polish</span>
            </span>
            <select
              value={translateLang}
              onChange={(e) => setTranslateLang(e.target.value)}
              aria-label="Translate language"
              className="h-6 px-1.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[11px] focus:border-[var(--velum-accent-brand)] focus:outline-none"
            >
              <option value="Spanish">ES</option>
              <option value="French">FR</option>
              <option value="German">DE</option>
              <option value="Japanese">JA</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                ['tighten', 'Tighten Copy'],
                ['metrics', '→ 3 Metrics'],
                ['notes', 'Draft Notes'],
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
                {aiPolishing === mode ? 'Polishing…' : label}
              </button>
            ))}
          </div>
        </div>

        {/* Slide Copy */}
        <div className="space-y-2.5 pt-2 border-t border-[var(--velum-border)]">
          <div className="grid grid-cols-2 gap-2">
            <label className="block space-y-1">
              <span className="font-mono text-[11px] uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
                Kicker
              </span>
              <input
                type="text"
                value={slide.kicker}
                onChange={(e) => onUpdateSlide({ kicker: e.target.value })}
                className="w-full h-8 px-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[12px] focus:border-[var(--velum-accent-brand)] focus:outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-mono text-[11px] uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
                Section
              </span>
              <input
                type="text"
                value={slide.sectionTitle || ''}
                placeholder="Section"
                onChange={(e) => onUpdateSlide({ sectionTitle: e.target.value })}
                className="w-full h-8 px-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[12px] focus:border-[var(--velum-accent-brand)] focus:outline-none"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="font-mono text-[11px] uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
              Slide Headline
            </span>
            <input
              type="text"
              data-testid="deck-slide-title-input"
              value={slide.title}
              onChange={(e) => onUpdateSlide({ title: e.target.value })}
              className="w-full h-9 px-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[13px] font-semibold focus:border-[var(--velum-accent-brand)] focus:outline-none"
            />
          </label>

          <label className="block space-y-1">
            <span className="font-mono text-[11px] uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
              Subtitle
            </span>
            <textarea
              rows={2}
              value={slide.subtitle}
              onChange={(e) => onUpdateSlide({ subtitle: e.target.value })}
              className="w-full p-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[12px] focus:border-[var(--velum-accent-brand)] focus:outline-none"
            />
          </label>
        </div>

        {/* Chart CSV & Type Editor */}
        {slide.layout === 'chart' && (
          <div className="space-y-2.5 pt-2 border-t border-[var(--velum-border)]">
            <div className="font-mono text-[11px] uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
              Chart Type &amp; CSV Table
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                data-testid="deck-chart-type-select"
                value={slide.chartData?.chartType || 'bar'}
                onChange={(e) => {
                  const nextType = e.target.value as DeckChartType;
                  if (slide.chartData) {
                    onUpdateSlide({
                      chartData: { ...slide.chartData, chartType: nextType },
                    });
                  } else {
                    onUpdateSlide({ chartData: parseChartCsv(csvDraft, nextType) });
                  }
                }}
                className="h-8 px-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[12px] focus:border-[var(--velum-accent-brand)] focus:outline-none"
              >
                <option value="bar">Bar Chart</option>
                <option value="stacked_bar">Stacked Bar</option>
                <option value="line">Line Chart</option>
                <option value="donut">Donut Chart</option>
                <option value="funnel">Funnel Chart</option>
              </select>
              <input
                type="text"
                value={slide.chartData?.unit || ''}
                placeholder="Unit (e.g. $K)"
                onChange={(e) => {
                  if (slide.chartData) {
                    onUpdateSlide({ chartData: { ...slide.chartData, unit: e.target.value } });
                  }
                }}
                className="h-8 px-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[12px] focus:border-[var(--velum-accent-brand)] focus:outline-none"
              />
            </div>
            <textarea
              rows={5}
              data-testid="deck-chart-csv-input"
              value={csvDraft}
              onChange={(e) => setCsvDraft(e.target.value)}
              className="w-full p-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] font-mono text-[11px] focus:border-[var(--velum-accent-brand)] focus:outline-none"
            />
            <button
              type="button"
              data-testid="deck-chart-apply-csv-btn"
              onClick={handleApplyCsv}
              className="calque-btn-primary w-full !h-8 justify-center"
            >
              Update Chart From CSV
            </button>
          </div>
        )}

        {/* Word Cloud Editor & Moderation */}
        {slide.layout === 'word-cloud' && (
          <div className="space-y-2.5 pt-2 border-t border-[var(--velum-border)]">
            <div className="font-mono text-[11px] uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
              Word Cloud Prompt &amp; Moderation
            </div>
            <input
              type="text"
              value={slide.wordCloudPrompt || ''}
              onChange={(e) => onUpdateSlide({ wordCloudPrompt: e.target.value })}
              placeholder="Prompt for live audience…"
              className="w-full h-8 px-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[12px] focus:border-[var(--velum-accent-brand)] focus:outline-none"
            />
            <div className="flex gap-1.5">
              <input
                type="text"
                value={seedWord}
                onChange={(e) => setSeedWord(e.target.value)}
                placeholder="Seed word…"
                className="flex-1 h-8 px-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[12px] focus:border-[var(--velum-accent-brand)] focus:outline-none"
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
                className="calque-btn-secondary !h-8 !px-2.5 !text-[11.5px]"
              >
                + Add
              </button>
            </div>
            <div className="space-y-1 max-h-36 overflow-y-auto velum-thin-scroll">
              {(slide.wordCloudEntries || []).map((entry) => (
                <div
                  key={entry.word}
                  className="flex items-center justify-between gap-2 px-2 py-1 rounded-[6px] border border-[var(--velum-border)] text-[11.5px]"
                >
                  <span className={entry.hidden ? 'line-through opacity-50' : ''}>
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
                    className="text-[11px] text-[var(--velum-accent-brand)] hover:underline cursor-pointer"
                  >
                    {entry.hidden ? 'Show' : 'Hide'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Code / Quote & Media Upload */}
        {slide.layout === 'code-quote' && (
          <div className="space-y-2.5 pt-2 border-t border-[var(--velum-border)]">
            <div className="font-mono text-[11px] uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
              Quote, Code Block &amp; Media
            </div>
            <textarea
              rows={2}
              value={slide.quoteCallout?.quote || ''}
              placeholder="Executive pull-quote…"
              onChange={(e) =>
                onUpdateSlide({
                  quoteCallout: e.target.value
                    ? {
                        quote: e.target.value,
                        author: slide.quoteCallout?.author || 'Executive Sponsor',
                      }
                    : null,
                })
              }
              className="w-full p-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[12px] focus:border-[var(--velum-accent-brand)] focus:outline-none"
            />
            <input
              type="text"
              value={slide.quoteCallout?.author || ''}
              placeholder="Quote attribution…"
              onChange={(e) =>
                slide.quoteCallout &&
                onUpdateSlide({
                  quoteCallout: { ...slide.quoteCallout, author: e.target.value },
                })
              }
              className="w-full h-8 px-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[12px] focus:border-[var(--velum-accent-brand)] focus:outline-none"
            />
            <textarea
              rows={3}
              value={slide.codeBlock?.code || ''}
              placeholder="Optional code snippet…"
              onChange={(e) =>
                onUpdateSlide({
                  codeBlock: e.target.value
                    ? { language: slide.codeBlock?.language || 'ts', code: e.target.value }
                    : null,
                })
              }
              className="w-full p-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] font-mono text-[11px] focus:border-[var(--velum-accent-brand)] focus:outline-none"
            />
            <label className="block">
              <span className="font-mono text-[11px] uppercase tracking-[0.05em] text-[var(--velum-ink-muted)] block mb-1">
                Slide Image / Media Asset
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
          </div>
        )}

        {/* Comparison Columns + Poll / Rating / Quiz Settings */}
        {slide.layout === 'comparison' && (
          <div className="space-y-3 pt-2 border-t border-[var(--velum-border)]">
            <div className="font-mono text-[11px] uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
              Comparison Columns
            </div>
            <div className="space-y-2">
              <label className="block space-y-1">
                <span className="font-mono text-[11px] text-[var(--velum-ink-muted)]">Option A Heading</span>
                <input
                  type="text"
                  data-testid="deck-comp-left-title-input"
                  value={slide.leftColumnTitle || ''}
                  placeholder="Option A"
                  onChange={(e) => onUpdateSlide({ leftColumnTitle: e.target.value })}
                  className="w-full h-8 px-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[12px] focus:border-[var(--velum-accent-brand)] focus:outline-none"
                />
              </label>
              <textarea
                rows={2}
                data-testid="deck-comp-left-bullets-input"
                value={(slide.leftColumnBullets || []).join('\n')}
                placeholder="Option A points (one per line)"
                onChange={(e) =>
                  onUpdateSlide({
                    leftColumnBullets: e.target.value
                      .split('\n')
                      .map((l) => l.trim())
                      .filter(Boolean),
                  })
                }
                className="w-full p-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[11.5px] focus:border-[var(--velum-accent-brand)] focus:outline-none"
              />
              <label className="block space-y-1">
                <span className="font-mono text-[11px] text-[var(--velum-ink-muted)]">Option B Heading</span>
                <input
                  type="text"
                  data-testid="deck-comp-right-title-input"
                  value={slide.rightColumnTitle || ''}
                  placeholder="Option B"
                  onChange={(e) => onUpdateSlide({ rightColumnTitle: e.target.value })}
                  className="w-full h-8 px-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[12px] focus:border-[var(--velum-accent-brand)] focus:outline-none"
                />
              </label>
              <textarea
                rows={2}
                data-testid="deck-comp-right-bullets-input"
                value={(slide.rightColumnBullets || []).join('\n')}
                placeholder="Option B points (one per line)"
                onChange={(e) =>
                  onUpdateSlide({
                    rightColumnBullets: e.target.value
                      .split('\n')
                      .map((l) => l.trim())
                      .filter(Boolean),
                  })
                }
                className="w-full p-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[11.5px] focus:border-[var(--velum-accent-brand)] focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between pt-1 border-t border-[var(--velum-border)]">
              <span className="font-mono text-[11px] uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
                Audience Poll / Rating / Quiz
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
                <select
                  data-testid="deck-poll-kind-select"
                  value={slide.poll.kind || 'multiple'}
                  onChange={(e) => {
                    const nextKind = e.target.value as 'multiple' | 'rating' | 'quiz';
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
                        correctOptionId:
                          nextKind === 'quiz' ? slide.poll?.options[0]?.id : undefined,
                      });
                    }
                  }}
                  className="w-full h-8 px-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[12px] focus:border-[var(--velum-accent-brand)] focus:outline-none"
                >
                  <option value="multiple">Multiple Choice Poll</option>
                  <option value="rating">1–5 Rating Scale</option>
                  <option value="quiz">Knowledge Check Quiz</option>
                </select>
                <input
                  type="text"
                  data-testid="deck-poll-question-input"
                  value={slide.poll.question}
                  onChange={(e) => updatePoll({ question: e.target.value })}
                  className="w-full h-8 px-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[12px] focus:border-[var(--velum-accent-brand)] focus:outline-none"
                />
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between font-mono text-[11px] text-[var(--velum-ink-muted)]">
                    <span>Poll Options</span>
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
                      + Add Option
                    </button>
                  </div>
                  {slide.poll.options.map((opt, idx) => (
                    <div key={opt.id} className="flex items-center gap-1.5">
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
                        className="flex-1 h-7 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[11.5px] focus:border-[var(--velum-accent-brand)] focus:outline-none"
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
                          className="h-7 px-2 rounded-[6px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[11px] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer transition-colors"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                {slide.poll.kind === 'quiz' && (
                  <div className="flex items-center gap-2">
                    <select
                      value={slide.poll.correctOptionId || slide.poll.options[0]?.id || ''}
                      onChange={(e) => updatePoll({ correctOptionId: e.target.value })}
                      className="flex-1 h-8 px-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[11.5px] focus:border-[var(--velum-accent-brand)] focus:outline-none"
                    >
                      {slide.poll.options.map((o) => (
                        <option key={o.id} value={o.id}>
                          Correct: {o.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => updatePoll({ revealed: !slide.poll?.revealed })}
                      className="calque-btn-secondary !h-8 !px-2.5 !text-[11px] font-semibold"
                    >
                      {slide.poll.revealed ? 'Hide' : 'Reveal'}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Live Calque Portal Settings */}
        {slide.layout === 'portal' && (
          <div className="space-y-2.5 pt-2 border-t border-[var(--velum-border)]">
            <div className="font-mono text-[11px] uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
              Live Calque Portal
            </div>
            <select
              data-testid="deck-portal-board-select"
              value={slide.portal?.sceneId || ''}
              onChange={(e) =>
                onUpdateSlide({
                  portal: {
                    sceneId: e.target.value,
                    caption: slide.portal?.caption || 'Live Calque Board Portal',
                    zoomPct: slide.portal?.zoomPct || 100,
                  },
                })
              }
              className="w-full h-8 px-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[12px] focus:border-[var(--velum-accent-brand)] focus:outline-none"
            >
              <option value="">Auto-link first workspace board</option>
              {portalCandidates.map((s) => (
                <option key={s.id} value={s.id}>
                  {SUB_APP_DEFINITIONS[resolveSceneSubApp(s)].name} — {s.title}
                </option>
              ))}
            </select>

            <label className="block space-y-1">
              <div className="flex items-center justify-between font-mono text-[11px] text-[var(--velum-ink-muted)]">
                <span>Portal Zoom</span>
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
                className="w-full"
              />
            </label>
          </div>
        )}

        {/* Bullet Points Editor */}
        {slide.layout !== 'portal' &&
          slide.layout !== 'comparison' &&
          slide.layout !== 'chart' &&
          slide.layout !== 'word-cloud' &&
          slide.layout !== 'code-quote' && (
            <label className="block space-y-1 pt-2 border-t border-[var(--velum-border)]">
              <span className="font-mono text-[11px] uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
                Key Points (one per line)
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
                className="w-full p-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[12px] focus:border-[var(--velum-accent-brand)] focus:outline-none"
              />
            </label>
          )}

        {/* Speaker Notes */}
        <label className="block space-y-1 pt-2 border-t border-[var(--velum-border)]">
          <span className="font-mono text-[11px] uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
            Speaker Notes
          </span>
          <textarea
            rows={4}
            data-testid="deck-inspector-notes-input"
            value={slide.speakerNotes}
            onChange={(e) => onUpdateSlide({ speakerNotes: e.target.value })}
            placeholder="Write presenter talking points..."
            className="w-full p-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[12px] leading-relaxed focus:border-[var(--velum-accent-brand)] focus:outline-none"
          />
        </label>
      </div>
    </aside>
  );
}
