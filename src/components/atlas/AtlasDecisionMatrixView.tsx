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
      className="flex-1 overflow-y-auto bg-[#ffffff] dark:bg-[#0a0a0b] p-4 sm:p-5"
    >
      <div className="max-w-full mx-auto space-y-5">
        {/* RECOMMENDED WINNER BANNER */}
        {winnerRow && (
          <div
            data-testid="atlas-matrix-winner"
            className="rounded-[16px] border border-[#000000] dark:border-[#ffffff] bg-[#f7f7f5] dark:bg-[#141416] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="space-y-1">
              <div className="font-mono text-[10.5px] uppercase tracking-[0.06em] opacity-70 flex items-center gap-1.5">
                <IconCheck size={12} />
                <span>Deterministic Weighted Recommendation · Rank #1</span>
              </div>
              <h2 className="text-[20px] font-bold tracking-tight">{winnerRow.title}</h2>
              <div className="font-mono text-[11.5px] opacity-75">
                Owner: {winnerRow.owner} · {winnerRow.prosCount} pros / {winnerRow.consCount} cons
              </div>
            </div>
            <div className="flex items-center gap-4 shrink-0">
              <button
                type="button"
                data-testid="atlas-copy-rationale-btn"
                onClick={handleCopyRationale}
                className="h-8 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#1b1b1f] hover:border-[#000000] dark:hover:border-[#ffffff] text-[12px] font-medium flex items-center gap-1.5 cursor-pointer"
              >
                {copiedRationale ? <IconCheck size={12} /> : <IconCopy size={12} />}
                <span>{copiedRationale ? 'Copied Memo' : 'Copy Rationale'}</span>
              </button>
              <div className="text-left sm:text-right">
                <div className="font-mono text-[28px] font-bold tabular-nums leading-none">
                  {winnerRow.weightedAverage.toFixed(2)}
                  <span className="text-[14px] opacity-55"> / 5.0</span>
                </div>
                <div className="font-mono text-[11px] opacity-70 mt-1 tabular-nums">
                  {winnerRow.weightedPct}% weighted fit
                </div>
              </div>
            </div>
          </div>
        )}

        {/* WEIGHTED SCORING TABLE */}
        <div className="rounded-[16px] border border-[#e6e6e6] dark:border-[#2a2a2e] overflow-hidden">
          <div className="px-4 py-3 bg-[#f7f7f5] dark:bg-[#141416] border-b border-[#e6e6e6] dark:border-[#2a2a2e] flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[13px] font-semibold">Weighted Decision Matrix</div>
              <div className="font-mono text-[11px] opacity-65">
                Score each branch 1–5 across weighted criteria · Click any row to edit Pros, Cons &amp; Notes
              </div>
            </div>
            <button
              type="button"
              onClick={onAddOption}
              data-testid="atlas-matrix-add-option"
              className="h-8 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#1b1b1f] hover:border-[#000000] dark:hover:border-[#ffffff] text-[12px] font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <IconPlus size={12} />
              <span>Add Option</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#0a0a0b]">
                  <th className="py-2.5 px-2.5 font-mono text-[10px] uppercase tracking-[0.05em] opacity-65 w-10">
                    Rank
                  </th>
                  <th className="py-2.5 px-3 font-mono text-[10px] uppercase tracking-[0.05em] opacity-65 min-w-[155px]">
                    Option Branch
                  </th>
                  {state.criteria.map((crit) => (
                    <th
                      key={crit.id}
                      className="py-2.5 px-2 font-mono text-[10px] uppercase tracking-[0.04em] min-w-[114px]"
                    >
                      <div className="font-semibold text-[#000000] dark:text-[#ffffff] truncate max-w-[120px]">
                        {crit.name}
                      </div>
                      <div className="flex items-center gap-1 mt-1 opacity-75">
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
                          className="w-11 h-6 px-1 rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] font-mono text-[10.5px] tabular-nums"
                        />
                        <span className="tabular-nums text-[10px]">
                          ({matrix.normalizedWeights[crit.id] ?? 0}%)
                        </span>
                      </div>
                    </th>
                  ))}
                  <th className="py-2.5 px-3 font-mono text-[10px] uppercase tracking-[0.05em] opacity-65 text-right min-w-[80px] whitespace-nowrap">
                    Weighted
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e6e6e6] dark:divide-[#2a2a2e]">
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
                          ? 'bg-[#f7f7f5] dark:bg-[#1b1b1f]'
                          : 'hover:bg-[#f7f7f5]/60 dark:hover:bg-[#141416]'
                      } ${dimmed ? 'opacity-25' : 'opacity-100'}`}
                    >
                      <td className="py-3 px-2.5 font-mono text-[11.5px] font-bold tabular-nums">
                        #{row.rank}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0 border border-[#000000]/20"
                            style={{ backgroundColor: row.color }}
                          />
                          <span className="text-[12.5px] font-semibold">
                            {row.title}
                          </span>
                        </div>
                        <div className="font-mono text-[10px] opacity-65 mt-0.5 flex items-center gap-1 flex-wrap">
                          <span>{row.owner}</span>
                          {node && node.pros.length > 0 && <span>· +{node.pros.length}p</span>}
                          {node && node.cons.length > 0 && <span>· −{node.cons.length}c</span>}
                          {isWinner && (
                            <span className="text-[#166534] dark:text-[#86efac] font-semibold whitespace-nowrap">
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
                            <div className="inline-flex items-center gap-0.5">
                              {[1, 2, 3, 4, 5].map((val) => (
                                <button
                                  key={val}
                                  type="button"
                                  data-testid={`atlas-score-${row.nodeId}-${crit.id}-${val}`}
                                  onClick={() => onUpdateScore(row.nodeId, crit.id, val)}
                                  className={`w-5 h-5 rounded-[4px] font-mono text-[10.5px] font-semibold tabular-nums cursor-pointer ${
                                    score === val
                                      ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                                      : 'border border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000] dark:hover:border-[#ffffff] opacity-70'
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
                        <div className="text-[10px] opacity-65">{row.weightedPct}%</div>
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
            className="rounded-[16px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5]/60 dark:bg-[#141416] p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-mono text-[10.5px] uppercase tracking-[0.06em] opacity-65">
                  Weight Sensitivity Analysis
                </div>
                <div className="text-[12.5px] mt-0.5">
                  {sensitivity.flipsWinner ? (
                    <span className="text-[#d97706] font-semibold">
                      Sensitivity alert: Winner shifts to &ldquo;{sensitivity.rows[0]?.title}&rdquo; ({sensitivity.rows[0]?.weightedAverage.toFixed(2)}) at {sensMult.toFixed(1)}× weight on {sensitivity.criterionName}.
                    </span>
                  ) : (
                    <span className="text-[#16a34a] font-semibold">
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
                  className="h-8 px-2.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#1b1b1f] text-[12px]"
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
          className="rounded-[16px] border border-[#e6e6e6] dark:border-[#2a2a2e] p-4 flex flex-wrap items-center gap-3"
        >
          <span className="font-mono text-[10.5px] uppercase tracking-[0.06em] opacity-65">
            Add Criterion
          </span>
          <input
            type="text"
            value={newCritName}
            onChange={(e) => setNewCritName(e.target.value)}
            placeholder="e.g. Time to Market or Strategic Moat"
            data-testid="atlas-new-criterion-input"
            className="flex-1 min-w-[200px] h-8 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[12.5px]"
          />
          <label className="flex items-center gap-1.5 font-mono text-[11px] opacity-75">
            <span>Weight</span>
            <input
              type="number"
              min={5}
              max={100}
              value={newCritWeight}
              onChange={(e) => setNewCritWeight(Number(e.target.value) || 10)}
              className="w-16 h-8 px-2 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] font-mono text-[12px] tabular-nums"
            />
          </label>
          <button
            type="submit"
            data-testid="atlas-add-criterion-btn"
            className="h-8 px-3.5 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[12px] font-semibold cursor-pointer"
          >
            Add Criterion
          </button>
        </form>
      </div>
    </div>
  );
}
