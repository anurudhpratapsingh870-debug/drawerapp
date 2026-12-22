import React, { useMemo, useState } from 'react';
import {
  AtlasDecisionMatrixResult,
  AtlasState,
  evaluateDecisionMatrixSensitivity,
  exportDecisionRationaleMarkdown,
  getMatchingFilterNodeIds,
} from '../../utils/atlasEngine';
import { IconCheck, IconCopy, IconPlus } from '../icons/VelumIcons';

interface AtlasDecisionMatrixViewProps {
  title: string;
  state: AtlasState;
  matrix: AtlasDecisionMatrixResult;
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string) => void;
  onUpdateScore: (nodeId: string, criterionId: string, score: number) => void;
  onUpdateWeight: (criterionId: string, weight: number) => void;
  onAddCriterion: (name: string, weight: number) => void;
  onAddOption: () => void;
  onNotify?: (msg: string) => void;
}

export function AtlasDecisionMatrixView({
  title,
  state,
  matrix,
  selectedNodeId,
  onSelectNode,
  onUpdateScore,
  onUpdateWeight,
  onAddCriterion,
  onAddOption,
  onNotify,
}: AtlasDecisionMatrixViewProps) {
  const [newCritName, setNewCritName] = useState('');
  const [newCritWeight, setNewCritWeight] = useState(20);
  const [sensCritId, setSensCritId] = useState<string>(
    () => state.criteria[0]?.id || ''
  );
  const [sensMult, setSensMult] = useState<number>(1.5);
  const [copiedRationale, setCopiedRationale] = useState(false);

  const winnerRow = matrix.rows[0] || null;
  const nodeMap = new Map(state.nodes.map((n) => [n.id, n]));
  const filterMatched = useMemo(() => getMatchingFilterNodeIds(state), [state]);

  const sensitivity = useMemo(
    () =>
      evaluateDecisionMatrixSensitivity(
        state,
        sensCritId || state.criteria[0]?.id || '',
        sensMult
      ),
    [sensCritId, sensMult, state]
  );

  const handleAddCriterionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCritName.trim()) return;
    onAddCriterion(newCritName, newCritWeight);
    setNewCritName('');
    setNewCritWeight(20);
  };

  const handleCopyRationale = async () => {
    const md = exportDecisionRationaleMarkdown(title, state);
    try {
      await navigator.clipboard.writeText(md);
      setCopiedRationale(true);
      onNotify?.('Copied Decision Rationale Markdown');
      window.setTimeout(() => setCopiedRationale(false), 1800);
    } catch {
      onNotify?.('Clipboard unavailable in this browser context');
    }
  };

  return (
    <div
      data-testid="atlas-matrix-view"
      className="flex-1 overflow-y-auto velum-thin-scroll bg-[var(--velum-bg)] text-[var(--velum-ink)] p-4 sm:p-5"
    >
      <div className="max-w-full mx-auto space-y-5">
        {/* RECOMMENDED WINNER BANNER */}
        {winnerRow && (
          <div
            data-testid="atlas-matrix-winner"
            className="rounded-[10px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="space-y-1">
              <div className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)] flex items-center gap-1.5">
                <IconCheck size={12} className="text-[var(--velum-pine)]" />
                <span>Deterministic Weighted Recommendation · Rank #1</span>
              </div>
              <h2 className="text-[20px] font-bold tracking-tight">{winnerRow.title}</h2>
              <div className="font-mono text-[11.5px] text-[var(--velum-ink-muted)]">
                Owner: {winnerRow.owner} · {winnerRow.prosCount} pros / {winnerRow.consCount} cons
              </div>
            </div>
            <div className="flex items-center gap-4 shrink-0">
              <button
                type="button"
                data-testid="atlas-copy-rationale-btn"
                onClick={handleCopyRationale}
                className="calque-btn-secondary"
              >
                {copiedRationale ? <IconCheck size={12} /> : <IconCopy size={12} />}
                <span>{copiedRationale ? 'Copied Memo' : 'Copy Rationale'}</span>
              </button>
              <div className="text-left sm:text-right">
                <div className="font-mono text-[28px] font-bold tabular-nums leading-none">
                  {winnerRow.weightedAverage.toFixed(2)}
                  <span className="text-[14px] text-[var(--velum-ink-muted)]"> / 5.0</span>
                </div>
                <div className="font-mono text-[11px] text-[var(--velum-ink-muted)] mt-1 tabular-nums">
                  {winnerRow.weightedPct}% weighted fit
                </div>
              </div>
            </div>
          </div>
        )}

        {/* WEIGHTED SCORING TABLE */}
        <div className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] overflow-hidden">
          <div className="px-4 py-3 bg-[var(--velum-surface-muted)] border-b border-[var(--velum-border)] flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[13px] font-semibold">Weighted Decision Matrix</div>
              <div className="font-mono text-[11px] text-[var(--velum-ink-muted)]">
                Score each branch 1–5 across weighted criteria · Click any row to edit Pros, Cons &amp; Notes
              </div>
            </div>
            <button
              type="button"
              onClick={onAddOption}
              data-testid="atlas-matrix-add-option"
              className="calque-btn-secondary"
            >
              <IconPlus size={12} />
              <span>Add Option</span>
            </button>
          </div>

          <div className="overflow-x-auto velum-thin-scroll">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--velum-border)] bg-[var(--velum-surface)]">
                  <th className="py-2.5 px-2.5 font-mono text-[11px] uppercase tracking-[0.05em] text-[var(--velum-ink-muted)] w-12">
                    Rank
                  </th>
                  <th className="py-2.5 px-3 font-mono text-[11px] uppercase tracking-[0.05em] text-[var(--velum-ink-muted)] min-w-[165px]">
                    Option Branch
                  </th>
                  {state.criteria.map((crit) => (
                    <th
                      key={crit.id}
                      className="py-2.5 px-2 font-mono text-[11px] uppercase tracking-[0.04em] min-w-[152px]"
                    >
                      <div className="font-semibold text-[var(--velum-ink)] truncate max-w-[140px]">
                        {crit.name}
                      </div>
                      <div className="flex items-center gap-1 mt-1 text-[var(--velum-ink-muted)]">
                        <span>Wt</span>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={crit.weight}
                          aria-label={`Weight for ${crit.name}`}
                          onChange={(e) =>
                            onUpdateWeight(crit.id, Number(e.target.value) || 0)
                          }
                          className="w-12 h-7 px-1.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] font-mono text-[11px] tabular-nums focus:outline-none focus:border-[var(--velum-accent-brand)]"
                        />
                        <span className="tabular-nums text-[11px]">
                          ({matrix.normalizedWeights[crit.id] ?? 0}%)
                        </span>
                      </div>
                    </th>
                  ))}
                  <th className="py-2.5 px-3 font-mono text-[11px] uppercase tracking-[0.05em] text-[var(--velum-ink-muted)] text-right min-w-[88px] whitespace-nowrap">
                    Weighted
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--velum-border)]">
                {matrix.rows.map((row) => {
                  const isWinner = row.nodeId === matrix.winnerNodeId;
                  const isSelected = row.nodeId === selectedNodeId;
                  const node = nodeMap.get(row.nodeId);
                  const dimmed = Boolean(filterMatched && !filterMatched.has(row.nodeId));

                  return (
                    <tr
                      key={row.nodeId}
                      data-testid={`atlas-matrix-row-${row.nodeId}`}
                      onClick={() => onSelectNode(row.nodeId)}
                      className={`cursor-pointer transition-opacity ${
                        isSelected
                          ? 'bg-[var(--velum-accent-soft)]'
                          : 'hover:bg-[var(--velum-surface-muted)]/65'
                      } ${dimmed ? 'opacity-25' : 'opacity-100'}`}
                    >
                      <td className="py-3 px-2.5 font-mono text-[11.5px] font-bold tabular-nums">
                        #{row.rank}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/15"
                            style={{ backgroundColor: row.color }}
                          />
                          <span className="text-[12.5px] font-semibold">
                            {row.title}
                          </span>
                        </div>
                        <div className="font-mono text-[11px] text-[var(--velum-ink-muted)] mt-0.5 flex items-center gap-1 flex-wrap">
                          <span>{row.owner}</span>
                          {node && node.pros.length > 0 && <span>· +{node.pros.length}p</span>}
                          {node && node.cons.length > 0 && <span>· −{node.cons.length}c</span>}
                          {isWinner && (
                            <span className="text-[var(--velum-pine)] font-semibold whitespace-nowrap">
                              · Top
                            </span>
                          )}
                        </div>
                      </td>

                      {state.criteria.map((crit) => {
                        const score = row.scoresByCriterion[crit.id] ?? 3;
                        return (
                          <td
                            key={crit.id}
                            className="py-2.5 px-2"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div
                              role="radiogroup"
                              aria-label={`${row.title} score for ${crit.name}`}
                              className="inline-flex items-center gap-1 p-0.5 rounded-[7px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)]"
                              onKeyDown={(e) => {
                                if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
                                  e.preventDefault();
                                  onUpdateScore(row.nodeId, crit.id, Math.min(5, score + 1));
                                } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
                                  e.preventDefault();
                                  onUpdateScore(row.nodeId, crit.id, Math.max(1, score - 1));
                                }
                              }}
                            >
                              {[1, 2, 3, 4, 5].map((val) => (
                                <button
                                  key={val}
                                  type="button"
                                  role="radio"
                                  aria-checked={score === val}
                                  aria-label={`Score ${val} out of 5 for ${row.title} on ${crit.name}`}
                                  data-testid={`atlas-score-${row.nodeId}-${crit.id}-${val}`}
                                  onClick={() => onUpdateScore(row.nodeId, crit.id, val)}
                                  className={`min-w-[32px] h-8 sm:min-w-[26px] sm:h-7 rounded-[5px] font-mono text-[11px] font-semibold tabular-nums cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--velum-accent-brand)] ${
                                    score === val
                                      ? 'bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] shadow-xs'
                                      : 'text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface)] hover:text-[var(--velum-ink)]'
                                  }`}
                                >
                                  {val}
                                </button>
                              ))}
                            </div>
                          </td>
                        );
                      })}

                      <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        <div className="text-[13.5px] font-bold">
                          {row.weightedAverage.toFixed(2)}
                        </div>
                        <div className="text-[11px] text-[var(--velum-ink-muted)]">{row.weightedPct}%</div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* SENSITIVITY WHAT-IF STRESS TESTER */}
        {state.criteria.length > 0 && (
          <div
            data-testid="atlas-matrix-sensitivity"
            className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                  Weight Sensitivity Analysis
                </div>
                <div className="text-[12.5px] mt-0.5">
                  {sensitivity.flipsWinner ? (
                    <span className="text-[var(--velum-brass)] font-semibold">
                      Sensitivity alert: Winner shifts to &ldquo;{sensitivity.rows[0]?.title}&rdquo; ({sensitivity.rows[0]?.weightedAverage.toFixed(2)}) at {sensMult.toFixed(1)}× weight on {sensitivity.criterionName}.
                    </span>
                  ) : (
                    <span className="text-[var(--velum-pine)] font-semibold">
                      Robust pick: &ldquo;{sensitivity.rows[0]?.title}&rdquo; stays Rank #1 ({sensitivity.rows[0]?.weightedAverage.toFixed(2)}) even at {sensMult.toFixed(1)}× emphasis.
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <select
                  value={sensitivity.criterionId}
                  aria-label="Criterion to stress-test"
                  onChange={(e) => setSensCritId(e.target.value)}
                  className="h-8 px-2.5 rounded-[7px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[12px] focus:outline-none focus:border-[var(--velum-accent-brand)]"
                >
                  {state.criteria.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <label className="flex items-center gap-2 font-mono text-[11px] tabular-nums">
                  <input
                    type="range"
                    aria-label="Criterion weight sensitivity multiplier"
                    min={0.5}
                    max={3}
                    step={0.25}
                    value={sensMult}
                    data-testid="atlas-sensitivity-slider"
                    onChange={(e) => setSensMult(Number(e.target.value))}
                  />
                  <span>{sensMult.toFixed(2)}×</span>
                </label>
              </div>
            </div>
          </div>
        )}

        {/* ADD NEW CRITERION BAR */}
        <form
          onSubmit={handleAddCriterionSubmit}
          className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-4 flex flex-wrap items-center gap-3"
        >
          <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
            Add Criterion
          </span>
          <input
            type="text"
            value={newCritName}
            onChange={(e) => setNewCritName(e.target.value)}
            placeholder="e.g. Time to Market or Strategic Moat"
            data-testid="atlas-new-criterion-input"
            className="flex-1 min-w-[200px] h-8 px-3 rounded-[7px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[12.5px] focus:outline-none focus:border-[var(--velum-accent-brand)]"
          />
          <label className="flex items-center gap-1.5 font-mono text-[11px] text-[var(--velum-ink-secondary)]">
            <span>Weight</span>
            <input
              type="number"
              aria-label="New criterion weight"
              min={5}
              max={100}
              value={newCritWeight}
              onChange={(e) => setNewCritWeight(Number(e.target.value) || 10)}
              className="w-16 h-8 px-2 rounded-[7px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] font-mono text-[12px] tabular-nums focus:outline-none focus:border-[var(--velum-accent-brand)]"
            />
          </label>
          <button
            type="submit"
            data-testid="atlas-add-criterion-btn"
            className="calque-btn-secondary !font-semibold"
          >
            Add Criterion
          </button>
        </form>
      </div>
    </div>
  );
}
