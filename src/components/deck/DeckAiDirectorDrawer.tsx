import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  FileSpreadsheet,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { generateBulkSlidesFromTemplate, parseBulkCreateCsv } from '../../utils/deckBulkCreate';
import { type AiDirectorPlan, planAiDirectorTurn } from '../../utils/deckAiDirector';
import { type DeckState } from '../../utils/deckEngine';
import { runDeterministicSlideCritic } from '../../utils/deckMcpTools';
import { Button } from '../ui';
import { StudioSegmentedControl } from '../ui/StudioSegmentedControl';

export interface DeckAiDirectorDrawerProps {
  open: boolean;
  onClose: () => void;
  deckState: DeckState;
  activeSlideId: string;
  canvasWidth: number;
  canvasHeight: number;
  onApplyState: (next: DeckState, label: string) => void;
  onSelectElementIds?: (ids: string[]) => void;
  onNotify: (msg: string) => void;
}

const SAMPLE_BULK_CSV = `City,Headline,Metric
Tokyo,Launch Live,98%
Berlin,Pilot Growing,42%
London,Design Review,14 teams`;

const QUICK_PROMPTS = [
  'Switch to dark theme',
  'Add KPI strip',
  'Add SWOT diagram',
  'Add bar chart',
  'Tidy & fix contrast',
  'Choreograph motion',
];

export function DeckAiDirectorDrawer({
  open,
  onClose,
  deckState,
  activeSlideId,
  canvasWidth,
  canvasHeight,
  onApplyState,
  onSelectElementIds,
  onNotify,
}: DeckAiDirectorDrawerProps) {
  const [tab, setTab] = useState<'director' | 'bulk'>('director');
  const [prompt, setPrompt] = useState('');
  const [pendingPlan, setPendingPlan] = useState<AiDirectorPlan | null>(null);
  const [csvText, setCsvText] = useState('');
  const csvFileRef = useRef<HTMLInputElement>(null);

  const activeSlide = useMemo(
    () => deckState.slides.find((s) => s.id === activeSlideId) || deckState.slides[0],
    [deckState.slides, activeSlideId]
  );

  const liveCritic = useMemo(
    () =>
      activeSlide
        ? runDeterministicSlideCritic(activeSlide, canvasWidth, canvasHeight)
        : null,
    [activeSlide, canvasWidth, canvasHeight]
  );

  const parsedBulk = useMemo(() => parseBulkCreateCsv(csvText), [csvText]);

  if (!open || !activeSlide) return null;

  const runPrompt = (raw: string) => {
    const clean = raw.trim();
    if (!clean) return;
    const plan = planAiDirectorTurn(deckState, activeSlide.id, clean);
    setPendingPlan(plan);
  };

  const handleAcceptPlan = () => {
    if (!pendingPlan) return;
    onApplyState(pendingPlan.previewState, pendingPlan.label);
    onNotify(`Applied "${pendingPlan.label}" — press ⌘Z to undo`);
    setPendingPlan(null);
    setPrompt('');
  };

  const handleFixAllCritic = () => {
    const plan = planAiDirectorTurn(deckState, activeSlide.id, 'tidy and fix contrast');
    onApplyState(plan.previewState, plan.label);
    onNotify(
      plan.criticAfter.score > plan.criticBefore.score
        ? `Critic score improved ${plan.criticBefore.score} → ${plan.criticAfter.score}`
        : 'Checked contrast and tidied slide spacing'
    );
  };

  const handleGenerateBulk = () => {
    const res = generateBulkSlidesFromTemplate(deckState, activeSlide.id, csvText);
    if (res.createdCount === 0) {
      onNotify('Add a CSV header row plus at least 1 data row');
      return;
    }
    onApplyState(res.state, `Bulk create ${res.createdCount} slides`);
    onNotify(`Generated ${res.createdCount} slides from CSV — press ⌘Z to undo`);
  };

  const scoreDelta = pendingPlan
    ? pendingPlan.criticAfter.score - pendingPlan.criticBefore.score
    : 0;

  return (
    <aside
      data-testid="deck-ai-director-drawer"
      aria-label="AI Director and Bulk Create"
      className="fixed lg:static inset-y-0 right-0 z-50 lg:z-20 w-[332px] max-w-[calc(100vw-16px)] h-full shrink-0 flex flex-col bg-[var(--velum-surface)] border-l border-[var(--velum-border-strong)] lg:border-[var(--velum-border)] shadow-[var(--shadow-l3)] lg:shadow-none text-[var(--velum-ink)]"
    >
      <div className="px-4 py-3 border-b border-[var(--velum-border)] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles size={15} className="text-[var(--velum-accent-brand)] shrink-0" />
          <h2 className="text-[13px] font-semibold truncate">AI Director</h2>
          <span className="text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded bg-[var(--velum-surface-muted)] text-[var(--velum-ink-muted)] shrink-0">
            ⌥J
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close AI Director"
          className="h-7 w-7 rounded-[7px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] transition-colors cursor-pointer"
        >
          <X size={14} />
        </button>
      </div>

      <div className="px-4 pt-3 pb-2 shrink-0">
        <StudioSegmentedControl
          ariaLabel="AI Director mode"
          size="sm"
          value={tab}
          onChange={(v) => setTab(v as 'director' | 'bulk')}
          options={[
            { id: 'director', label: 'Director', testId: 'deck-ai-tab-director' },
            { id: 'bulk', label: 'Bulk Create', testId: 'deck-ai-tab-bulk' },
          ]}
        />
      </div>

      {tab === 'director' ? (
        <div className="flex-1 overflow-y-auto velum-thin-scroll px-4 pb-5 space-y-4">
          {/* Prompt composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runPrompt(prompt);
            }}
            className="space-y-2.5"
          >
            <label htmlFor="deck-ai-director-prompt" className="block text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
              Command the active slide
            </label>
            <textarea
              id="deck-ai-director-prompt"
              data-testid="deck-ai-director-input"
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                  e.preventDefault();
                  runPrompt(prompt);
                }
              }}
              placeholder="e.g. Switch to dark theme, add KPI strip, or tidy & fix contrast…"
              className="w-full rounded-[9px] px-3 py-2 text-[12.5px] leading-relaxed bg-[var(--velum-surface-muted)]/75 border border-[var(--velum-border)] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:bg-[var(--velum-surface)] focus:border-[var(--velum-accent-brand)] transition-colors resize-none"
            />
            <div className="flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => {
                    setPrompt(q);
                    runPrompt(q);
                  }}
                  className="px-2 py-1 rounded-full text-[11px] font-medium bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-border)]/70 transition-colors cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={!prompt.trim()}
              data-testid="deck-ai-director-preview-btn"
              className="w-full"
            >
              Preview Ghost Diff
            </Button>
          </form>

          {/* Ghost Diff preview */}
          {pendingPlan && (
            <section
              data-testid="deck-ai-ghost-diff"
              aria-label="Preview of proposed changes"
              className="rounded-[10px] border border-[var(--velum-accent-brand)]/45 bg-[var(--velum-accent-brand-soft)]/55 p-3 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[12.5px] font-semibold text-[var(--velum-ink)] truncate">
                    {pendingPlan.label}
                  </div>
                  <div className="text-[11px] text-[var(--velum-ink-secondary)] tabular-nums mt-0.5">
                    {pendingPlan.commands.length} command{pendingPlan.commands.length === 1 ? '' : 's'} · {pendingPlan.changedSlides} slide{pendingPlan.changedSlides === 1 ? '' : 's'} changed
                  </div>
                </div>
                <span className="shrink-0 px-1.5 py-0.5 rounded text-[11px] font-semibold tabular-nums bg-[var(--velum-surface)] border border-[var(--velum-border)] text-[var(--velum-ink)]">
                  {pendingPlan.criticBefore.score} → {pendingPlan.criticAfter.score}
                  {scoreDelta !== 0 ? ` (${scoreDelta > 0 ? '+' : ''}${scoreDelta})` : ''}
                </span>
              </div>
              <p className="text-[11.5px] text-[var(--velum-ink-secondary)] leading-snug">
                {pendingPlan.rationale}
              </p>
              <ul className="space-y-1 text-[11.5px] text-[var(--velum-ink)]">
                {pendingPlan.summaryBullets.map((b, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <Check size={12} className="text-[var(--velum-accent-brand)] shrink-0 mt-0.5" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
              <div className="flex items-center gap-2 pt-1">
                <Button
                  type="button"
                  variant="primary"
                  size="xs"
                  data-testid="deck-ai-accept-btn"
                  onClick={handleAcceptPlan}
                  className="flex-1"
                >
                  Accept changes
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="xs"
                  data-testid="deck-ai-discard-btn"
                  onClick={() => setPendingPlan(null)}
                >
                  <RotateCcw size={12} className="mr-1" />
                  Discard
                </Button>
              </div>
            </section>
          )}

          {/* Deterministic Slide Critic Health */}
          {liveCritic && (
            <section className="pt-3 border-t border-[var(--velum-border)] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <ShieldCheck size={14} className="text-[var(--velum-ink-secondary)]" />
                  <h3 className="text-[12px] font-semibold">Slide Critic</h3>
                </div>
                <span className="text-[12px] font-semibold tabular-nums text-[var(--velum-ink)]">
                  {liveCritic.score} / 100
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-[var(--velum-surface-muted)] overflow-hidden">
                <div
                  className="h-full rounded-full transition-[width] duration-200 ease-out"
                  style={{
                    width: `${liveCritic.score}%`,
                    backgroundColor:
                      liveCritic.score >= 85
                        ? 'var(--velum-success)'
                        : liveCritic.score >= 65
                          ? 'var(--velum-warning)'
                          : 'var(--velum-danger)',
                  }}
                />
              </div>
              {liveCritic.issues.length === 0 ? (
                <p className="text-[11.5px] text-[var(--velum-ink-muted)]">
                  No contrast, bounds, or readability issues found on this slide.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {liveCritic.issues.slice(0, 5).map((issue, idx) => {
                    const targetIds = issue.elementIds?.length
                      ? issue.elementIds
                      : issue.elementId
                        ? [issue.elementId]
                        : [];
                    return targetIds.length > 0 && onSelectElementIds ? (
                      <button
                        key={`${issue.code}-${targetIds.join('-')}-${idx}`}
                        type="button"
                        data-testid={`deck-critic-issue-${idx}`}
                        onClick={() => onSelectElementIds(targetIds)}
                        title="Click to select affected layers on canvas"
                        className="w-full text-left text-[11.5px] px-2.5 py-1.5 rounded-[7px] bg-[var(--velum-surface-muted)]/75 hover:bg-[var(--velum-accent-brand-soft)] hover:text-[var(--velum-accent-brand)] text-[var(--velum-ink-secondary)] transition-colors cursor-pointer"
                      >
                        {issue.message}
                      </button>
                    ) : (
                      <div
                        key={`${issue.code}-${issue.elementId || idx}`}
                        className="text-[11.5px] px-2.5 py-1.5 rounded-[7px] bg-[var(--velum-surface-muted)]/75 text-[var(--velum-ink-secondary)]"
                      >
                        {issue.message}
                      </div>
                    );
                  })}
                  <Button
                    type="button"
                    variant="secondary"
                    size="xs"
                    data-testid="deck-ai-fix-all-btn"
                    onClick={handleFixAllCritic}
                    className="w-full"
                  >
                    Fix all ({liveCritic.issues.length})
                  </Button>
                </div>
              )}
            </section>
          )}
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto velum-thin-scroll px-4 pb-5 space-y-3.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-[12.5px] font-semibold">CSV Bulk Create</h3>
              <p className="text-[11.5px] text-[var(--velum-ink-muted)] mt-0.5 leading-snug">
                Put <code className="font-mono text-[11px]">{'{{Column}}'}</code> tokens on the active slide, then clone one slide per row.
              </p>
            </div>
            <FileSpreadsheet size={15} className="text-[var(--velum-ink-muted)] shrink-0 mt-0.5" />
          </div>

          <input
            ref={csvFileRef}
            type="file"
            accept=".csv,text/csv"
            aria-label="Upload CSV for bulk create"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              void file.text().then((txt) => setCsvText(txt));
            }}
          />

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="xs"
              onClick={() => csvFileRef.current?.click()}
              className="flex-1"
            >
              <Upload size={12} className="mr-1" />
              Upload CSV
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => setCsvText(SAMPLE_BULK_CSV)}
            >
              Load sample
            </Button>
          </div>

          <textarea
            aria-label="Bulk create CSV data"
            data-testid="deck-bulk-csv-input"
            rows={6}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder={SAMPLE_BULK_CSV}
            className="w-full rounded-[9px] px-3 py-2 font-mono text-[11.5px] leading-relaxed bg-[var(--velum-surface-muted)]/75 border border-[var(--velum-border)] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:bg-[var(--velum-surface)] focus:border-[var(--velum-accent-brand)] transition-colors resize-none"
          />

          {parsedBulk.headers.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-medium text-[var(--velum-ink-muted)] tabular-nums">
                Detected {parsedBulk.rows.length} row{parsedBulk.rows.length === 1 ? '' : 's'} · Tokens:
              </div>
              <div className="flex flex-wrap gap-1">
                {parsedBulk.headers.map((h) => (
                  <span
                    key={h}
                    className="px-2 py-0.5 rounded bg-[var(--velum-surface-muted)] font-mono text-[11px] text-[var(--velum-ink)]"
                  >
                    {`{{${h}}}`}
                  </span>
                ))}
              </div>
            </div>
          )}

          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={parsedBulk.rows.length === 0}
            data-testid="deck-bulk-generate-btn"
            onClick={handleGenerateBulk}
            className="w-full"
          >
            Generate {parsedBulk.rows.length || 0} slide{parsedBulk.rows.length === 1 ? '' : 's'}
          </Button>
        </div>
      )}
    </aside>
  );
}
