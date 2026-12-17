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
      const resp = await fetch('/api/ai/studio-assist', {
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
      className="w-[330px] shrink-0 border-l border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] flex flex-col overflow-hidden"
    >
      <div className="px-4 py-3 border-b border-[#e6e6e6] dark:border-[#2a2a2e] flex items-center justify-between">
        <span className="font-mono text-[10.5px] uppercase tracking-[0.06em] opacity-65">
          Slide Inspector
        </span>
        <div className="flex items-center gap-1.5">
          {onSaveAsMaster && (
            <button
              type="button"
              data-testid="deck-save-master-btn"
              onClick={() => onSaveAsMaster(slide)}
              className="h-7 px-2 rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000] dark:hover:border-[#ffffff] text-[11px] font-medium cursor-pointer"
              title="Save as reusable Team Master Slide"
            >
              + Master
            </button>
          )}
          <button
            type="button"
            onClick={onToggleHidden}
            className={`h-7 px-2 rounded-[6px] border text-[11px] font-medium cursor-pointer ${
              slide.hidden
                ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] border-transparent'
                : 'border-[#e6e6e6] dark:border-[#2a2a2e]'
            }`}
          >
            {slide.hidden ? 'Hidden' : 'Hide'}
          </button>
          {canDelete && (
            <button
              type="button"
              onClick={onDeleteSlide}
              aria-label="Delete slide"
              className="w-7 h-7 rounded-[6px] hover:bg-[#fee2e2] dark:hover:bg-[#3f1616] text-[#b91c1c] dark:text-[#f87171] flex items-center justify-center cursor-pointer"
            >
              <IconTrash size={13} />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-[12.5px]">
        {/* Workflow Status & Owner */}
        <div className="grid grid-cols-2 gap-2.5">
          <label className="block space-y-1">
            <span className="font-mono text-[10px] uppercase tracking-[0.05em] opacity-60">
              Status
            </span>
            <select
              data-testid="deck-status-select"
              value={slide.status || 'draft'}
              onChange={(e) =>
                onUpdateSlide({ status: e.target.value as DeckSlideStatus })
              }
              className="w-full h-8 px-2 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[12px]"
            >
              <option value="draft">Draft</option>
              <option value="review">In Review</option>
              <option value="approved">Approved</option>
            </select>
          </label>
          <label className="block space-y-1">
            <span className="font-mono text-[10px] uppercase tracking-[0.05em] opacity-60">
              Owner
            </span>
            <input
              type="text"
              value={slide.owner || ''}
              placeholder="Maya Lin"
              onChange={(e) => onUpdateSlide({ owner: e.target.value })}
              className="w-full h-8 px-2 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[12px]"
            />
          </label>
        </div>

        {/* Master Layout */}
        <label className="block space-y-1">
          <span className="font-mono text-[10px] uppercase tracking-[0.05em] opacity-60">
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
            className="w-full h-8 px-2.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[12px]"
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
            <span className="font-mono text-[10px] uppercase tracking-[0.05em] opacity-60">
              Surface
            </span>
            <select
              value={slide.surface}
              onChange={(e) =>
                onUpdateSlide({ surface: e.target.value as DeckSlideSurface })
              }
              className="w-full h-8 px-2 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[12px]"
            >
              <option value="paper">Paper White</option>
              <option value="cream">Warm Neutral</option>
              <option value="ink">Ink Dark</option>
            </select>
          </label>
          <label className="block space-y-1">
            <span className="font-mono text-[10px] uppercase tracking-[0.05em] opacity-60">
              Transition
            </span>
            <select
              data-testid="deck-transition-select"
              value={slide.transition}
              onChange={(e) =>
                onUpdateSlide({ transition: e.target.value as DeckSlideTransition })
              }
              className="w-full h-8 px-2 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[12px]"
            >
              <option value="fade">Fade</option>
              <option value="slide">Slide</option>
              <option value="push">Smooth Push</option>
              <option value="scale">Subtle Scale</option>
            </select>
          </label>
        </div>

        <label className="flex items-center gap-2 text-[12px] cursor-pointer">
          <input
            type="checkbox"
            checked={slide.stepBuildEnabled}
            onChange={(e) => onUpdateSlide({ stepBuildEnabled: e.target.checked })}
          />
          <span>Step-by-step build reveal in Presenter View</span>
        </label>

        {/* AI 1-Click Slide Polish */}
        <div className="space-y-2 pt-2 border-t border-[#e6e6e6] dark:border-[#2a2a2e]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.05em] opacity-60 flex items-center gap-1">
              <IconSpark size={11} />
              <span>AI Slide Polish</span>
            </span>
            <select
              value={translateLang}
              onChange={(e) => setTranslateLang(e.target.value)}
              aria-label="Translate language"
              className="h-6 px-1.5 rounded border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[10.5px]"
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
                className="h-7 px-2 rounded-[7px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000] dark:hover:border-[#ffffff] text-[11px] font-medium disabled:opacity-45 cursor-pointer"
              >
                {aiPolishing === mode ? 'Polishing…' : label}
              </button>
            ))}
          </div>
        </div>

        {/* Slide Copy */}
        <div className="space-y-2.5 pt-2 border-t border-[#e6e6e6] dark:border-[#2a2a2e]">
          <div className="grid grid-cols-2 gap-2">
            <label className="block space-y-1">
              <span className="font-mono text-[10px] uppercase tracking-[0.05em] opacity-60">
                Kicker
              </span>
              <input
                type="text"
                value={slide.kicker}
                onChange={(e) => onUpdateSlide({ kicker: e.target.value })}
                className="w-full h-8 px-2.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[12px]"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-mono text-[10px] uppercase tracking-[0.05em] opacity-60">
                Section
              </span>
              <input
                type="text"
                value={slide.sectionTitle || ''}
                placeholder="Section"
                onChange={(e) => onUpdateSlide({ sectionTitle: e.target.value })}
                className="w-full h-8 px-2.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[12px]"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="font-mono text-[10px] uppercase tracking-[0.05em] opacity-60">
              Slide Headline
            </span>
            <input
              type="text"
              data-testid="deck-slide-title-input"
              value={slide.title}
              onChange={(e) => onUpdateSlide({ title: e.target.value })}
              className="w-full h-9 px-2.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[13px] font-semibold"
            />
          </label>

          <label className="block space-y-1">
            <span className="font-mono text-[10px] uppercase tracking-[0.05em] opacity-60">
              Subtitle
            </span>
            <textarea
              rows={2}
              value={slide.subtitle}
              onChange={(e) => onUpdateSlide({ subtitle: e.target.value })}
              className="w-full p-2.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[12px]"
            />
          </label>
        </div>

        {/* Chart CSV & Type Editor */}
        {slide.layout === 'chart' && (
          <div className="space-y-2.5 pt-2 border-t border-[#e6e6e6] dark:border-[#2a2a2e]">
            <div className="font-mono text-[10px] uppercase tracking-[0.05em] opacity-60">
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
                className="h-8 px-2 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[12px]"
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
                className="h-8 px-2 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[12px]"
              />
            </div>
            <textarea
              rows={5}
              data-testid="deck-chart-csv-input"
              value={csvDraft}
              onChange={(e) => setCsvDraft(e.target.value)}
              className="w-full p-2 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] font-mono text-[11px]"
            />
            <button
              type="button"
              data-testid="deck-chart-apply-csv-btn"
              onClick={handleApplyCsv}
              className="w-full h-8 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[12px] font-semibold cursor-pointer"
            >
              Update Chart From CSV
            </button>
          </div>
        )}

        {/* Word Cloud Editor & Moderation */}
        {slide.layout === 'word-cloud' && (
          <div className="space-y-2.5 pt-2 border-t border-[#e6e6e6] dark:border-[#2a2a2e]">
            <div className="font-mono text-[10px] uppercase tracking-[0.05em] opacity-60">
              Word Cloud Prompt &amp; Moderation
            </div>
            <input
              type="text"
              value={slide.wordCloudPrompt || ''}
              onChange={(e) => onUpdateSlide({ wordCloudPrompt: e.target.value })}
              placeholder="Prompt for live audience…"
              className="w-full h-8 px-2.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[12px]"
            />
            <div className="flex gap-1.5">
              <input
                type="text"
                value={seedWord}
                onChange={(e) => setSeedWord(e.target.value)}
                placeholder="Seed word…"
                className="flex-1 h-8 px-2 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[12px]"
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
                className="h-8 px-2.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] text-[11.5px] font-medium cursor-pointer"
              >
                + Add
              </button>
            </div>
            <div className="space-y-1 max-h-36 overflow-y-auto">
              {(slide.wordCloudEntries || []).map((entry) => (
                <div
                  key={entry.word}
                  className="flex items-center justify-between gap-2 px-2 py-1 rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] text-[11.5px]"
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
                    className="text-[10.5px] underline cursor-pointer"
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
          <div className="space-y-2.5 pt-2 border-t border-[#e6e6e6] dark:border-[#2a2a2e]">
            <div className="font-mono text-[10px] uppercase tracking-[0.05em] opacity-60">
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
              className="w-full p-2 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[12px]"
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
              className="w-full h-8 px-2 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[12px]"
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
              className="w-full p-2 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] font-mono text-[11px]"
            />
            <label className="block">
              <span className="font-mono text-[10px] uppercase tracking-[0.05em] opacity-60 block mb-1">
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
          <div className="space-y-3 pt-2 border-t border-[#e6e6e6] dark:border-[#2a2a2e]">
            <div className="font-mono text-[10px] uppercase tracking-[0.05em] opacity-60">
              Comparison Columns
            </div>
            <div className="space-y-2">
              <label className="block space-y-1">
                <span className="font-mono text-[10px] opacity-60">Option A Heading</span>
                <input
                  type="text"
                  data-testid="deck-comp-left-title-input"
                  value={slide.leftColumnTitle || ''}
                  placeholder="Option A"
                  onChange={(e) => onUpdateSlide({ leftColumnTitle: e.target.value })}
                  className="w-full h-8 px-2 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[12px]"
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
                className="w-full p-2 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[11.5px]"
              />
              <label className="block space-y-1">
                <span className="font-mono text-[10px] opacity-60">Option B Heading</span>
                <input
                  type="text"
                  data-testid="deck-comp-right-title-input"
                  value={slide.rightColumnTitle || ''}
                  placeholder="Option B"
                  onChange={(e) => onUpdateSlide({ rightColumnTitle: e.target.value })}
                  className="w-full h-8 px-2 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[12px]"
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
                className="w-full p-2 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[11.5px]"
              />
            </div>

            <div className="flex items-center justify-between pt-1 border-t border-[#e6e6e6]/70 dark:border-[#2a2a2e]">
              <span className="font-mono text-[10px] uppercase tracking-[0.05em] opacity-60">
                Audience Poll / Rating / Quiz
              </span>
              <input
                type="checkbox"
                data-testid="deck-poll-enabled-checkbox"
                checked={Boolean(slide.poll?.enabled)}
                onChange={(e) => updatePoll({ enabled: e.target.checked })}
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
                  className="w-full h-8 px-2 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[12px]"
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
                  className="w-full h-8 px-2 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[12px]"
                />
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between font-mono text-[10px] opacity-60">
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
                      className="underline cursor-pointer"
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
                        className="flex-1 h-7 px-2 rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[11.5px]"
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
                          className="h-7 px-2 rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] text-[11px] opacity-70 hover:opacity-100 cursor-pointer"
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
                      className="flex-1 h-8 px-2 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[11.5px]"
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
                      className="h-8 px-2.5 rounded-[8px] border border-[#000000] dark:border-[#ffffff] text-[11px] font-semibold cursor-pointer"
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
          <div className="space-y-2.5 pt-2 border-t border-[#e6e6e6] dark:border-[#2a2a2e]">
            <div className="font-mono text-[10px] uppercase tracking-[0.05em] opacity-60">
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
              className="w-full h-8 px-2 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[12px]"
            >
              <option value="">Auto-link first workspace board</option>
              {portalCandidates.map((s) => (
                <option key={s.id} value={s.id}>
                  {SUB_APP_DEFINITIONS[resolveSceneSubApp(s)].name} — {s.title}
                </option>
              ))}
            </select>

            <label className="block space-y-1">
              <div className="flex items-center justify-between font-mono text-[10px] opacity-65">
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
            <label className="block space-y-1 pt-2 border-t border-[#e6e6e6] dark:border-[#2a2a2e]">
              <span className="font-mono text-[10px] uppercase tracking-[0.05em] opacity-60">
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
                className="w-full p-2.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[12px]"
              />
            </label>
          )}

        {/* Speaker Notes */}
        <label className="block space-y-1 pt-2 border-t border-[#e6e6e6] dark:border-[#2a2a2e]">
          <span className="font-mono text-[10px] uppercase tracking-[0.05em] opacity-60">
            Speaker Notes
          </span>
          <textarea
            rows={4}
            data-testid="deck-inspector-notes-input"
            value={slide.speakerNotes}
            onChange={(e) => onUpdateSlide({ speakerNotes: e.target.value })}
            placeholder="Write presenter talking points..."
            className="w-full p-2.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[12px] leading-relaxed"
          />
        </label>
      </div>
    </aside>
  );
}
