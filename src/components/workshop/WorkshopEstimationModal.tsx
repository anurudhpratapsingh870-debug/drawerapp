import React, { useEffect, useMemo, useState } from 'react';
import { ExcalidrawElement } from '../../types/excalidraw';
import {
  PLANNING_POKER_DECK,
  RiceItemInput,
  computePokerSummary,
  computeRiceScore,
} from '../../utils/workshopPhase2Engine';
import { IconCheck, IconClose, IconPlus, IconTrash } from '../icons/VelumIcons';

type PokerDeckId = 'fibonacci' | 'tshirt' | 'powers2';

const POKER_DECKS: Record<PokerDeckId, { label: string; cards: readonly string[] }> = {
  fibonacci: { label: 'Fibonacci', cards: PLANNING_POKER_DECK },
  tshirt: { label: 'T-Shirt', cards: ['XS', 'S', 'M', 'L', 'XL', 'XXL', '?'] },
  powers2: { label: 'Powers of 2', cards: ['1', '2', '4', '8', '16', '32', '64', '?'] },
};

const TSHIRT_POINTS: Record<string, number> = {
  XS: 1,
  S: 2,
  M: 5,
  L: 8,
  XL: 13,
  XXL: 21,
};

const SAMPLE_RICE_ROWS: RiceItemInput[] = [
  { id: 'r1', initiative: 'Kanban WIP drag-snap', reach: 800, impact: 2, confidencePct: 90, effort: 2 },
  { id: 'r2', initiative: 'Interactive Roadmap Bars', reach: 650, impact: 3, confidencePct: 80, effort: 3 },
  { id: 'r3', initiative: 'CSV Multi-Column Filter', reach: 500, impact: 2, confidencePct: 85, effort: 1.5 },
];

export interface WorkshopEstimationModalProps {
  initialTab?: 'poker' | 'rice';
  selectedElements: ExcalidrawElement[];
  activePeerNames: string[];
  onApplyPokerEstimate: (points: string) => void;
  onInsertRiceTable: (items: RiceItemInput[]) => void;
  onApplyRiceToSelection: (riceScore: number) => void;
  onClose: () => void;
}

export function WorkshopEstimationModal({
  initialTab = 'poker',
  selectedElements,
  activePeerNames,
  onApplyPokerEstimate,
  onInsertRiceTable,
  onApplyRiceToSelection,
  onClose,
}: WorkshopEstimationModalProps) {
  const [activeTab, setActiveTab] = useState<'poker' | 'rice'>(initialTab);
  const [deckId, setDeckId] = useState<PokerDeckId>('fibonacci');
  const [extraPeers, setExtraPeers] = useState<string[]>([]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const activeDeck = POKER_DECKS[deckId];

  // Planning Poker state — keep live peers honest; allow optional local peer addition
  const peers = useMemo(() => {
    const clean = activePeerNames.map((n) => n.trim()).filter(Boolean);
    const base = clean.length > 0 ? clean : ['Facilitator'];
    return Array.from(new Set([...base, ...extraPeers])).slice(0, 8);
  }, [activePeerNames, extraPeers]);

  const [votes, setVotes] = useState<Record<string, string>>(() => ({
    [peers[0]]: '5',
  }));
  const [revealed, setRevealed] = useState(true);

  const normalizedNumericVotes = useMemo(() => {
    const mapped: Record<string, string> = {};
    for (const [k, v] of Object.entries(votes)) {
      if (!v) continue;
      mapped[k] = deckId === 'tshirt' ? (TSHIRT_POINTS[v] ? String(TSHIRT_POINTS[v]) : '?') : v;
    }
    return mapped;
  }, [votes, deckId]);

  const pokerSummary = useMemo(
    () => computePokerSummary(normalizedNumericVotes),
    [normalizedNumericVotes]
  );

  const outlierBounds = useMemo(() => {
    if (!revealed || pokerSummary.spreadStatus === 'Consensus' || pokerSummary.numericVotes.length < 2) {
      return null;
    }
    return {
      min: pokerSummary.numericVotes[0],
      max: pokerSummary.numericVotes[pokerSummary.numericVotes.length - 1],
    };
  }, [revealed, pokerSummary]);

  const selectedEstimableCount = selectedElements.filter(
    (e) => e.type === 'sticky' || e.type === 'rectangle'
  ).length;
  const targetPreviewLabel =
    selectedEstimableCount === 1
      ? (selectedElements[0].text || 'Untitled card').split('\n')[0].slice(0, 48)
      : selectedEstimableCount > 1
      ? `${selectedEstimableCount} selected cards`
      : 'Creates a new estimated sticky note';

  const handleAddPeer = () => {
    const pool = ['Maya', 'Alex', 'Priya', 'Devon', 'Kenji', 'Sofia'];
    const next = pool.find((n) => !peers.includes(n));
    if (next) {
      setExtraPeers((prev) => [...prev, next]);
    }
  };

  const handleRevote = () => {
    setVotes({});
    setRevealed(false);
  };

  const handleDeckChange = (nextDeck: PokerDeckId) => {
    setDeckId(nextDeck);
    setVotes({});
  };

  const formatCardValue = (numVal: string) => {
    if (deckId !== 'tshirt') return numVal;
    const match = Object.entries(TSHIRT_POINTS).find(([, n]) => String(n) === numVal);
    return match ? match[0] : numVal;
  };

  // RICE Prioritization state — populate from selected cards; leave empty state explicit otherwise
  const [riceRows, setRiceRows] = useState<RiceItemInput[]>(() =>
    selectedElements
      .filter((e) => (e.type === 'sticky' || e.type === 'rectangle') && e.text?.trim())
      .slice(0, 5)
      .map((e, idx) => ({
        id: e.id,
        initiative: e.text!.split('\n')[0].slice(0, 46),
        reach: 500 + idx * 100,
        impact: 2,
        confidencePct: 80,
        effort: 2,
      }))
  );

  const sortedRiceRows = useMemo(
    () =>
      [...riceRows]
        .map((r) => ({ ...r, score: computeRiceScore(r) }))
        .sort((a, b) => b.score - a.score),
    [riceRows]
  );

  return (
    <div
      data-testid="workshop-estimation-modal"
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-2xl rounded-[16px] bg-[var(--velum-surface)] border border-[var(--velum-border)] shadow-[0_12px_32px_rgba(0,0,0,0.18)] overflow-hidden flex flex-col max-h-[88dvh]">
        {/* Header */}
        <div className="px-4 py-3 border-b border-[var(--velum-border)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h2 className="text-[14px] font-semibold text-[var(--velum-ink)]">
              Estimation &amp; Prioritization
            </h2>
            <div className="inline-flex p-0.5 rounded-[8px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)]">
              <button
                type="button"
                data-testid="estimation-tab-poker"
                onClick={() => setActiveTab('poker')}
                className={`h-6.5 px-2.5 rounded-[6px] text-[11.5px] font-semibold cursor-pointer transition-colors ${
                  activeTab === 'poker'
                    ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-xs'
                    : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                }`}
              >
                Planning Poker
              </button>
              <button
                type="button"
                data-testid="estimation-tab-rice"
                onClick={() => setActiveTab('rice')}
                className={`h-6.5 px-2.5 rounded-[6px] text-[11.5px] font-semibold cursor-pointer transition-colors ${
                  activeTab === 'rice'
                    ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-xs'
                    : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                }`}
              >
                RICE Scoring
              </button>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close estimation modal"
            onClick={onClose}
            className="w-7 h-7 rounded-[8px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
          >
            <IconClose className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto velum-thin-scroll space-y-4">
          {activeTab === 'poker' ? (
            <>
              <div className="px-3 py-2 rounded-[8px] bg-[var(--velum-surface-muted)]/60 border border-[var(--velum-border)] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                    Estimating Target
                  </div>
                  <div className="text-[12.5px] font-medium text-[var(--velum-ink)] truncate">
                    {targetPreviewLabel}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    data-testid="poker-revote-btn"
                    onClick={handleRevote}
                    className="h-7 px-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[11.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:border-[var(--velum-border-strong)] cursor-pointer"
                  >
                    Re-vote
                  </button>
                  <button
                    type="button"
                    data-testid="poker-reveal-toggle"
                    onClick={() => setRevealed((r) => !r)}
                    className="h-7 px-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[11.5px] font-semibold text-[var(--velum-ink)] hover:border-[var(--velum-accent)] cursor-pointer"
                  >
                    {revealed ? 'Hide Votes' : 'Reveal Votes'}
                  </button>
                </div>
              </div>

              {/* Deck Switcher + Estimate Cards */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="text-[11px] font-semibold text-[var(--velum-ink-secondary)]">
                    Your Estimate ({peers[0]})
                  </div>
                  <div className="inline-flex p-0.5 rounded-[7px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)]">
                    {(['fibonacci', 'tshirt', 'powers2'] as PokerDeckId[]).map((id) => (
                      <button
                        key={id}
                        type="button"
                        data-testid={`poker-deck-${id}`}
                        onClick={() => handleDeckChange(id)}
                        className={`h-5.5 px-2 rounded-[5px] text-[10.5px] font-semibold cursor-pointer transition-colors ${
                          deckId === id
                            ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-xs'
                            : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                        }`}
                      >
                        {POKER_DECKS[id].label}
                      </button>
                    ))}
                  </div>
                </div>
                <div
                  className={`grid gap-1.5 ${
                    activeDeck.cards.length === 7 ? 'grid-cols-7' : 'grid-cols-8'
                  }`}
                >
                  {activeDeck.cards.map((val) => {
                    const active = votes[peers[0]] === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        data-testid={`poker-card-${val === '?' ? 'unknown' : val}`}
                        onClick={() => setVotes((prev) => ({ ...prev, [peers[0]]: val }))}
                        className={`h-11 rounded-[8px] border font-mono-tabular text-[13.5px] font-bold transition-all cursor-pointer ${
                          active
                            ? 'bg-[var(--velum-accent)] text-white dark:text-[#0b0b0c] border-transparent shadow-sm'
                            : 'bg-[var(--velum-surface)] border-[var(--velum-border)] text-[var(--velum-ink)] hover:border-[var(--velum-accent)]'
                        }`}
                      >
                        {val}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Participant Estimates Table */}
              <div className="space-y-1.5">
                <div className="rounded-[8px] border border-[var(--velum-border)] divide-y divide-[var(--velum-border)]">
                  {peers.map((peer, idx) => {
                    const pVote = votes[peer] || '';
                    const numericStr = normalizedNumericVotes[peer];
                    const numericVal = numericStr && numericStr !== '?' ? Number(numericStr) : null;
                    const isLowOutlier =
                      outlierBounds !== null && numericVal !== null && numericVal === outlierBounds.min;
                    const isHighOutlier =
                      outlierBounds !== null && numericVal !== null && numericVal === outlierBounds.max;

                    return (
                      <div
                        key={peer}
                        className={`px-3 py-2 flex items-center justify-between gap-2 text-[12px] ${
                          isHighOutlier
                            ? 'bg-amber-500/8'
                            : isLowOutlier
                            ? 'bg-sky-500/8'
                            : ''
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-medium text-[var(--velum-ink)] truncate">
                            {peer}{idx === 0 ? ' (You)' : ''}
                          </span>
                          {isHighOutlier && (
                            <span className="text-[10px] font-semibold uppercase tracking-[0.04em] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 shrink-0">
                              High
                            </span>
                          )}
                          {isLowOutlier && (
                            <span className="text-[10px] font-semibold uppercase tracking-[0.04em] px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300 shrink-0">
                              Low
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          {idx > 0 && (
                            <select
                              aria-label={`Set estimate for ${peer}`}
                              value={pVote}
                              onChange={(e) => setVotes((prev) => ({ ...prev, [peer]: e.target.value }))}
                              className="h-6.5 px-1.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[11px] font-mono-tabular text-[var(--velum-ink)]"
                            >
                              <option value="">Pending</option>
                              {activeDeck.cards.map((v) => (
                                <option key={v} value={v}>
                                  {deckId === 'tshirt' ? v : `${v} pts`}
                                </option>
                              ))}
                            </select>
                          )}
                          <span className="w-12 text-right font-mono-tabular font-bold text-[var(--velum-ink)]">
                            {pVote ? (revealed ? (deckId === 'tshirt' ? pVote : `${pVote} pt`) : '••') : '—'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
                {peers.length < 8 && (
                  <button
                    type="button"
                    data-testid="poker-add-peer-btn"
                    onClick={handleAddPeer}
                    className="h-6.5 px-2 rounded-[6px] border border-dashed border-[var(--velum-border)] text-[11px] font-medium text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:border-[var(--velum-border-strong)] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <IconPlus className="w-3 h-3" />
                    <span>Add Voter</span>
                  </button>
                )}
              </div>

              {/* Consensus Bar */}
              <div className="grid grid-cols-3 gap-2">
                <div className="p-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/40">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                    Average
                  </div>
                  <div className="text-[15px] font-bold font-mono-tabular text-[var(--velum-ink)] mt-0.5">
                    {revealed && pokerSummary.average !== null ? `${pokerSummary.average} pts` : '—'}
                  </div>
                </div>
                <div className="p-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/40">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                    Nearest Card
                  </div>
                  <div className="text-[15px] font-bold font-mono-tabular text-[var(--velum-ink)] mt-0.5">
                    {revealed
                      ? pokerSummary.nearestFibonacci !== '—'
                        ? deckId === 'tshirt'
                          ? formatCardValue(pokerSummary.nearestFibonacci)
                          : `${pokerSummary.nearestFibonacci} pts`
                        : '—'
                      : '—'}
                  </div>
                </div>
                <div className="p-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/40">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                    Alignment
                  </div>
                  <div
                    className={`text-[12.5px] font-semibold mt-1 ${
                      pokerSummary.spreadStatus === 'Consensus'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : pokerSummary.spreadStatus === 'Wide Divergence'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-[var(--velum-ink)]'
                    }`}
                  >
                    {revealed ? pokerSummary.spreadStatus : 'Hidden'}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="text-[11.5px] text-[var(--velum-ink-secondary)]">
                Score initiatives using <span className="font-mono-tabular font-semibold text-[var(--velum-ink)]">(Reach × Impact × Confidence%) / Effort</span>. Rows rank highest to lowest automatically.
              </div>

              {riceRows.length === 0 ? (
                <div className="rounded-[10px] border border-dashed border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/30 p-6 text-center space-y-2.5">
                  <div className="text-[12.5px] font-medium text-[var(--velum-ink)]">
                    No initiatives added yet
                  </div>
                  <p className="text-[11.5px] text-[var(--velum-ink-muted)]">
                    Select sticky notes on the canvas before opening RICE Scoring, or add initiatives below.
                  </p>
                  <div className="flex items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      data-testid="rice-add-row-btn"
                      onClick={() =>
                        setRiceRows([
                          {
                            id: `r_${Date.now()}`,
                            initiative: 'Initiative 1',
                            reach: 400,
                            impact: 2,
                            confidencePct: 80,
                            effort: 2,
                          },
                        ])
                      }
                      className="h-7 px-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[11.5px] font-medium text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <IconPlus className="w-3.5 h-3.5" />
                      <span>Add Initiative</span>
                    </button>
                    <button
                      type="button"
                      data-testid="rice-load-sample-btn"
                      onClick={() => setRiceRows(SAMPLE_RICE_ROWS)}
                      className="h-7 px-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[11.5px] font-medium text-[var(--velum-accent)] hover:border-[var(--velum-accent)] cursor-pointer"
                    >
                      Load Sample Initiatives
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="rounded-[8px] border border-[var(--velum-border)] overflow-x-auto">
                    <table className="w-full text-left border-collapse text-[11.5px]">
                      <thead>
                        <tr className="border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 text-[10.5px] font-semibold uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
                          <th className="px-2.5 py-2">Initiative</th>
                          <th className="px-2 py-2 w-18 text-right">Reach</th>
                          <th className="px-2 py-2 w-18 text-right">Impact</th>
                          <th className="px-2 py-2 w-18 text-right">Conf %</th>
                          <th className="px-2 py-2 w-18 text-right">Effort</th>
                          <th className="px-2.5 py-2 w-20 text-right">RICE</th>
                          <th className="px-1.5 py-2 w-8" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--velum-border)]">
                        {riceRows.map((row, idx) => {
                          const score = computeRiceScore(row);
                          return (
                            <tr key={row.id || idx} className="hover:bg-[var(--velum-surface-muted)]/35">
                              <td className="px-2 py-1.5">
                                <input
                                  type="text"
                                  value={row.initiative}
                                  onChange={(e) =>
                                    setRiceRows((prev) =>
                                      prev.map((r, i) => (i === idx ? { ...r, initiative: e.target.value } : r))
                                    )
                                  }
                                  className="w-full h-7 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[11.5px] text-[var(--velum-ink)]"
                                />
                              </td>
                              <td className="px-1.5 py-1.5">
                                <input
                                  type="number"
                                  min={0}
                                  value={row.reach}
                                  onChange={(e) =>
                                    setRiceRows((prev) =>
                                      prev.map((r, i) => (i === idx ? { ...r, reach: Number(e.target.value) || 0 } : r))
                                    )
                                  }
                                  className="w-full h-7 px-1.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-right font-mono-tabular text-[11.5px] text-[var(--velum-ink)]"
                                />
                              </td>
                              <td className="px-1.5 py-1.5">
                                <select
                                  value={row.impact}
                                  onChange={(e) =>
                                    setRiceRows((prev) =>
                                      prev.map((r, i) => (i === idx ? { ...r, impact: Number(e.target.value) } : r))
                                    )
                                  }
                                  className="w-full h-7 px-1 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] font-mono-tabular text-[11.5px] text-[var(--velum-ink)]"
                                >
                                  <option value={0.25}>0.25×</option>
                                  <option value={0.5}>0.5×</option>
                                  <option value={1}>1×</option>
                                  <option value={2}>2×</option>
                                  <option value={3}>3×</option>
                                </select>
                              </td>
                              <td className="px-1.5 py-1.5">
                                <input
                                  type="number"
                                  min={1}
                                  max={100}
                                  value={row.confidencePct}
                                  onChange={(e) =>
                                    setRiceRows((prev) =>
                                      prev.map((r, i) =>
                                        i === idx ? { ...r, confidencePct: Number(e.target.value) || 50 } : r
                                      )
                                    )
                                  }
                                  className="w-full h-7 px-1.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-right font-mono-tabular text-[11.5px] text-[var(--velum-ink)]"
                                />
                              </td>
                              <td className="px-1.5 py-1.5">
                                <input
                                  type="number"
                                  min={0.25}
                                  step={0.5}
                                  value={row.effort}
                                  onChange={(e) =>
                                    setRiceRows((prev) =>
                                      prev.map((r, i) =>
                                        i === idx ? { ...r, effort: Math.max(0.25, Number(e.target.value) || 1) } : r
                                      )
                                    )
                                  }
                                  className="w-full h-7 px-1.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-right font-mono-tabular text-[11.5px] text-[var(--velum-ink)]"
                                />
                              </td>
                              <td className="px-2.5 py-1.5 text-right font-mono-tabular font-bold text-[var(--velum-ink)]">
                                {score}
                              </td>
                              <td className="px-1.5 py-1.5 text-center">
                                <button
                                  type="button"
                                  aria-label="Remove initiative"
                                  onClick={() => setRiceRows((prev) => prev.filter((_, i) => i !== idx))}
                                  className="w-6 h-6 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-rose-600 cursor-pointer"
                                >
                                  <IconTrash className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <button
                    type="button"
                    data-testid="rice-add-row-btn"
                    onClick={() =>
                      setRiceRows((prev) => [
                        ...prev,
                        {
                          id: `r_${Date.now()}`,
                          initiative: `Initiative ${prev.length + 1}`,
                          reach: 400,
                          impact: 2,
                          confidencePct: 80,
                          effort: 2,
                        },
                      ])
                    }
                    className="h-7 px-2.5 rounded-[8px] border border-[var(--velum-border)] text-[11.5px] font-medium text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <IconPlus className="w-3.5 h-3.5" />
                    <span>Add Initiative</span>
                  </button>
                </>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/35 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-3 rounded-[8px] border border-[var(--velum-border)] text-[12px] font-medium text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
          >
            Cancel
          </button>

          {activeTab === 'poker' ? (
            <button
              type="button"
              data-testid="poker-apply-btn"
              onClick={() => {
                const chosen =
                  deckId === 'tshirt'
                    ? (votes[peers[0]] || formatCardValue(pokerSummary.nearestFibonacci))
                    : pokerSummary.nearestFibonacci && pokerSummary.nearestFibonacci !== '—'
                    ? pokerSummary.nearestFibonacci
                    : votes[peers[0]] || '5';
                onApplyPokerEstimate(chosen);
                onClose();
              }}
              className="h-8 px-3.5 rounded-[8px] bg-[var(--velum-accent)] text-white dark:text-[#0b0b0c] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <IconCheck className="w-3.5 h-3.5" />
              <span>
                {selectedEstimableCount > 0
                  ? deckId === 'tshirt'
                    ? `Apply ${votes[peers[0]] || formatCardValue(pokerSummary.nearestFibonacci)}`
                    : `Apply ${pokerSummary.nearestFibonacci !== '—' ? pokerSummary.nearestFibonacci : votes[peers[0]] || '5'} pts`
                  : 'Create Estimated Sticky'}
              </span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              {selectedEstimableCount > 0 && sortedRiceRows[0] && (
                <button
                  type="button"
                  data-testid="rice-tag-card-btn"
                  onClick={() => {
                    onApplyRiceToSelection(sortedRiceRows[0].score);
                    onClose();
                  }}
                  className="h-8 px-3 rounded-[8px] border border-[var(--velum-border)] text-[12px] font-semibold text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                >
                  Save Top RICE ({sortedRiceRows[0].score})
                </button>
              )}
              <button
                type="button"
                data-testid="rice-insert-table-btn"
                disabled={riceRows.length === 0}
                onClick={() => {
                  onInsertRiceTable(riceRows);
                  onClose();
                }}
                className="h-8 px-3.5 rounded-[8px] bg-[var(--velum-accent)] disabled:opacity-45 disabled:cursor-not-allowed text-white dark:text-[#0b0b0c] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <IconCheck className="w-3.5 h-3.5" />
                <span>Insert Ranked RICE Table</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
