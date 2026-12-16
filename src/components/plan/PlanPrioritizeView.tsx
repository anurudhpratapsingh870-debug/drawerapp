import React, { useMemo, useRef, useState } from 'react';
import { ArrowUpDown, DollarSign, GripHorizontal, Sparkles } from 'lucide-react';
import {
  PLAN_STATUS_LABELS,
  PlanItem,
  PlanPrioritizationFramework,
  PlanQuadrantId,
  PlanSquad,
  computeRiceScore,
  computeTotalCustomerArr,
  computeWsjfScore,
  formatUsdCompact,
  getDefaultRiceForItem,
  getDefaultWsjfForItem,
  getNormalizedImpactEffort,
} from '../../utils/planEngine';

interface PlanPrioritizeViewProps {
  items: PlanItem[];
  squads: PlanSquad[];
  selectedItemId: string | null;
  onSelectItem: (id: string) => void;
  onUpdateItem: (id: string, patch: Partial<PlanItem>) => void;
}

const QUADRANT_META: Record<
  PlanQuadrantId,
  { label: string; short: string; toneClass: string }
> = {
  quick_win: {
    label: 'Quick Wins',
    short: 'Quick Win',
    toneClass: 'text-[#16a34a] dark:text-emerald-400',
  },
  big_bet: {
    label: 'Big Bets',
    short: 'Big Bet',
    toneClass: 'text-black dark:text-white',
  },
  fill_in: {
    label: 'Fill-Ins',
    short: 'Fill-In',
    toneClass: 'text-[#5c5c5c] dark:text-[#a1a1aa]',
  },
  avoid: {
    label: 'Reconsider',
    short: 'Reconsider',
    toneClass: 'text-[#d97706] dark:text-amber-400',
  },
};

export const PlanPrioritizeView: React.FC<PlanPrioritizeViewProps> = ({
  items,
  squads,
  selectedItemId,
  onSelectItem,
  onUpdateItem,
}) => {
  const [framework, setFramework] = useState<PlanPrioritizationFramework>('rice');
  const [quadrantFilter, setQuadrantFilter] = useState<PlanQuadrantId | 'all'>('all');
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const squadMap = useMemo(() => new Map(squads.map((s) => [s.id, s])), [squads]);

  const rankedItems = useMemo(() => {
    const active = items.filter((i) => i.status !== 'triage');
    const enriched = active.map((item) => {
      const riceScore = computeRiceScore(item);
      const wsjfScore = computeWsjfScore(item);
      const arr = computeTotalCustomerArr(item);
      const pos = getNormalizedImpactEffort(item);
      return { item, riceScore, wsjfScore, arr, ...pos };
    });

    const filtered =
      quadrantFilter === 'all'
        ? enriched
        : enriched.filter((e) => e.quadrant === quadrantFilter);

    return filtered.sort((a, b) =>
      framework === 'rice' ? b.riceScore - a.riceScore : b.wsjfScore - a.wsjfScore
    );
  }, [items, framework, quadrantFilter]);

  const totalBackedArr = useMemo(
    () => rankedItems.reduce((s, e) => s + e.arr, 0),
    [rankedItems]
  );

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingId || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const padX = 48;
    const padY = 30;
    const plotW = Math.max(100, rect.width - padX - 24);
    const plotH = Math.max(100, rect.height - padY - 36);

    const normX = Math.max(0.05, Math.min(0.98, (e.clientX - rect.left - padX) / plotW));
    const normY = Math.max(0.05, Math.min(0.98, 1 - (e.clientY - rect.top - padY) / plotH));

    // Convert normalized matrix coordinates back to RICE effort (0.5..8) & impact (0.25..3)
    const nextEffort = Math.max(0.5, Math.min(8, Math.round(normX * 8 * 2) / 2));
    const impactSteps = [0.25, 0.5, 1, 2, 3];
    const targetImpact = normY * 3;
    const nextImpact = impactSteps.reduce((best, step) =>
      Math.abs(step - targetImpact) < Math.abs(best - targetImpact) ? step : best
    );

    const target = items.find((i) => i.id === draggingId);
    if (!target) return;
    const baseRice = getDefaultRiceForItem(target);
    if (baseRice.effort !== nextEffort || baseRice.impact !== nextImpact) {
      onUpdateItem(draggingId, {
        rice: { ...baseRice, effort: nextEffort, impact: nextImpact },
      });
    }
  };

  return (
    <div className="h-full overflow-auto bg-[#f7f7f5] dark:bg-[#0e0e11] p-4 sm:p-5">
      <div className="max-w-[1440px] mx-auto space-y-4">
        {/* Framework & Quadrant Filter Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#141416] border border-[#e6e6e6] dark:border-[#2a2a2e] rounded-xl px-4 py-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center p-0.5 rounded-lg bg-[#f2f2ef] dark:bg-[#1c1c20] border border-[#e6e6e6] dark:border-[#2a2a2e]">
              <button
                type="button"
                onClick={() => setFramework('rice')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  framework === 'rice'
                    ? 'bg-black text-white dark:bg-white dark:text-black'
                    : 'text-[#5c5c5c] dark:text-[#a1a1aa] hover:text-black dark:hover:text-white'
                }`}
              >
                RICE Scoring
              </button>
              <button
                type="button"
                onClick={() => setFramework('wsjf')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  framework === 'wsjf'
                    ? 'bg-black text-white dark:bg-white dark:text-black'
                    : 'text-[#5c5c5c] dark:text-[#a1a1aa] hover:text-black dark:hover:text-white'
                }`}
              >
                WSJF (Cost of Delay)
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1">
              {(['all', 'quick_win', 'big_bet', 'fill_in', 'avoid'] as const).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setQuadrantFilter(q)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                    quadrantFilter === q
                      ? 'bg-black text-white border-black dark:bg-white dark:text-black dark:border-white'
                      : 'bg-transparent border-[#e6e6e6] dark:border-[#2a2a2e] text-[#5c5c5c] dark:text-[#a1a1aa] hover:text-black dark:hover:text-white'
                  }`}
                >
                  {q === 'all' ? 'All Quadrants' : QUADRANT_META[q].label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs tabular-nums">
            <div className="flex items-center gap-1.5 text-[#5c5c5c] dark:text-[#a1a1aa]">
              <DollarSign className="w-3.5 h-3.5 text-[#16a34a]" />
              <span>Backed ARR:</span>
              <span className="font-semibold text-black dark:text-white">{formatUsdCompact(totalBackedArr)}</span>
            </div>
            <div className="text-[#5c5c5c] dark:text-[#a1a1aa]">
              Formula:{' '}
              <span className="font-mono text-[11px] text-black dark:text-white">
                {framework === 'rice' ? '(R × I × C%) / E' : '(BV + TC + RR) / Size'}
              </span>
            </div>
          </div>
        </div>

        {/* Interactive 2x2 Impact vs. Effort Matrix + Ranked Table */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          {/* 2x2 Matrix Card */}
          <div className="xl:col-span-5 bg-white dark:bg-[#141416] border border-[#e6e6e6] dark:border-[#2a2a2e] rounded-xl p-4 flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="text-sm font-semibold text-black dark:text-white">
                  2×2 Impact vs. Effort Matrix
                </h2>
                <p className="text-[11px] text-[#5c5c5c] dark:text-[#a1a1aa]">
                  Drag any initiative dot to re-score Impact & Effort in real time.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] text-[#5c5c5c] dark:text-[#a1a1aa]">
                <GripHorizontal className="w-3.5 h-3.5" /> Draggable
              </span>
            </div>

            <div className="relative flex-1 min-h-[340px] select-none">
              <svg
                ref={svgRef}
                viewBox="0 0 460 340"
                className="w-full h-full touch-none"
                onPointerMove={handleSvgPointerMove}
                onPointerUp={() => setDraggingId(null)}
                onPointerLeave={() => setDraggingId(null)}
              >
                {/* Quadrant Backgrounds */}
                <rect x="48" y="24" width="194" height="138" fill="#16a34a" fillOpacity="0.06" />
                <rect x="242" y="24" width="194" height="138" fill="#000000" fillOpacity="0.025" />
                <rect x="48" y="162" width="194" height="138" fill="#000000" fillOpacity="0.015" />
                <rect x="242" y="162" width="194" height="138" fill="#d97706" fillOpacity="0.06" />

                {/* Outer Frame & Crosshairs */}
                <rect
                  x="48"
                  y="24"
                  width="388"
                  height="276"
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity="0.16"
                  strokeWidth="1"
                  rx="6"
                />
                <line
                  x1="242"
                  y1="24"
                  x2="242"
                  y2="300"
                  stroke="currentColor"
                  strokeOpacity="0.22"
                  strokeDasharray="4 4"
                />
                <line
                  x1="48"
                  y1="162"
                  x2="436"
                  y2="162"
                  stroke="currentColor"
                  strokeOpacity="0.22"
                  strokeDasharray="4 4"
                />

                {/* Quadrant Labels */}
                <text x="58" y="42" fontSize="10" fontWeight="700" fill="#16a34a">
                  QUICK WINS
                </text>
                <text x="426" y="42" textAnchor="end" fontSize="10" fontWeight="700" fill="currentColor" fillOpacity="0.65">
                  BIG BETS
                </text>
                <text x="58" y="290" fontSize="10" fontWeight="600" fill="currentColor" fillOpacity="0.48">
                  FILL-INS
                </text>
                <text x="426" y="290" textAnchor="end" fontSize="10" fontWeight="700" fill="#d97706">
                  RECONSIDER
                </text>

                {/* Axis Titles */}
                <text x="242" y="324" textAnchor="middle" fontSize="10" fontWeight="600" fill="currentColor" fillOpacity="0.6">
                  EFFORT (Person-Weeks: Low → High)
                </text>
                <text
                  x="16"
                  y="162"
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="600"
                  fill="currentColor"
                  fillOpacity="0.6"
                  transform="rotate(-90 16 162)"
                >
                  IMPACT (Low → Massive)
                </text>

                {/* Draggable Item Nodes (de-overlapped cleanly below quadrant headers) */}
                {(() => {
                  const placed: Array<{ x: number; y: number }> = [];
                  return rankedItems.map(({ item, impactPct, effortPct, arr }, idx) => {
                    // Map impact 0..100 into plot Y [56..270] so nodes never collide with top/bottom quadrant headers
                    let cx = 62 + (effortPct / 100) * 356;
                    let cy = 58 + (1 - impactPct / 100) * 206;

                    // Deterministic micro-offset if another dot sits within 28px horizontally and 18px vertically
                    for (let tries = 0; tries < 6; tries++) {
                      const tooClose = placed.some(
                        (p) => Math.abs(p.x - cx) < 34 && Math.abs(p.y - cy) < 22
                      );
                      if (!tooClose) break;
                      const dir = tries % 2 === 0 ? 1 : -1;
                      cy = Math.max(58, Math.min(266, cy + dir * 20));
                      cx = Math.max(66, Math.min(416, cx + (idx % 2 === 0 ? 12 : -12)));
                    }
                    placed.push({ x: cx, y: cy });

                    const isSelected = selectedItemId === item.id;
                    const squad = squadMap.get(item.squadId);
                    const radius = arr >= 100000 ? 10 : arr > 0 ? 8.5 : 7;
                    const labelBelow = cy < 72;

                    return (
                      <g
                        key={item.id}
                        transform={`translate(${cx}, ${cy})`}
                        className="cursor-grab active:cursor-grabbing"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          onSelectItem(item.id);
                          setDraggingId(item.id);
                        }}
                      >
                        {isSelected && (
                          <circle
                            r={radius + 4.5}
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            strokeDasharray="3 2"
                          />
                        )}
                        <circle
                          r={radius}
                          fill={squad?.color || '#d4d4d8'}
                          stroke="#000000"
                          strokeWidth={isSelected ? 2 : 1.25}
                        />
                        <text
                          y={labelBelow ? radius + 11 : -radius - 4}
                          textAnchor="middle"
                          fontSize="8.5"
                          fontWeight="700"
                          fill="currentColor"
                        >
                          {item.key}
                        </text>
                      </g>
                    );
                  });
                })()}
              </svg>
            </div>
          </div>

          {/* Ranked Scoring Table */}
          <div className="xl:col-span-7 bg-white dark:bg-[#141416] border border-[#e6e6e6] dark:border-[#2a2a2e] rounded-xl overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-[#e6e6e6] dark:border-[#2a2a2e] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ArrowUpDown className="w-3.5 h-3.5 text-[#5c5c5c]" />
                <h2 className="text-sm font-semibold text-black dark:text-white">
                  Ranked {framework.toUpperCase()} Backlog ({rankedItems.length})
                </h2>
              </div>
              <span className="text-[11px] text-[#5c5c5c] dark:text-[#a1a1aa] inline-flex items-center gap-1">
                <Sparkles className="w-3 h-3" /> Auto-sorted descending
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#18181b] text-[10px] font-semibold uppercase tracking-wider text-[#5c5c5c] dark:text-[#a1a1aa]">
                    <th className="py-2.5 px-3 w-10">#</th>
                    <th className="py-2.5 px-3">Work Item</th>
                    {framework === 'rice' ? (
                      <>
                        <th className="py-2.5 px-2 text-right">Reach</th>
                        <th className="py-2.5 px-2 text-right">Impact</th>
                        <th className="py-2.5 px-2 text-right">Conf%</th>
                        <th className="py-2.5 px-2 text-right">Effort</th>
                      </>
                    ) : (
                      <>
                        <th className="py-2.5 px-2 text-right">Biz Val</th>
                        <th className="py-2.5 px-2 text-right">Time Crit</th>
                        <th className="py-2.5 px-2 text-right">Risk Red</th>
                        <th className="py-2.5 px-2 text-right">Size</th>
                      </>
                    )}
                    <th className="py-2.5 px-3 text-right">ARR</th>
                    <th className="py-2.5 px-3 text-right">Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ecece8] dark:divide-[#232328]">
                  {rankedItems.map(({ item, riceScore, wsjfScore, arr, quadrant }, idx) => {
                    const rice = getDefaultRiceForItem(item);
                    const wsjf = getDefaultWsjfForItem(item);
                    const isSelected = selectedItemId === item.id;

                    return (
                      <tr
                        key={item.id}
                        onClick={() => onSelectItem(item.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-[#f2f2ef] dark:bg-[#222228]'
                            : 'hover:bg-[#fafaf8] dark:hover:bg-[#18181c]'
                        }`}
                      >
                        <td className="py-2.5 px-3 font-mono text-[11px] text-[#737373]">{idx + 1}</td>
                        <td className="py-2.5 px-3 min-w-[200px]">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[10px] font-semibold text-[#5c5c5c] dark:text-[#a1a1aa]">
                              {item.key}
                            </span>
                            <span className="font-medium text-black dark:text-white truncate max-w-[220px]">
                              {item.title}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 mt-0.5 text-[10px]">
                            <span className={QUADRANT_META[quadrant].toneClass}>
                              {QUADRANT_META[quadrant].short}
                            </span>
                            <span className="text-[#a1a1aa]">·</span>
                            <span className="text-[#5c5c5c] dark:text-[#a1a1aa]">
                              {PLAN_STATUS_LABELS[item.status]}
                            </span>
                          </div>
                        </td>

                        {framework === 'rice' ? (
                          <>
                            <td className="py-2 px-1.5 text-right" onClick={(e) => e.stopPropagation()}>
                              <input
                                type="number"
                                min={10}
                                max={50000}
                                step={50}
                                value={rice.reach}
                                onChange={(e) =>
                                  onUpdateItem(item.id, {
                                    rice: { ...rice, reach: Math.max(0, Number(e.target.value) || 0) },
                                  })
                                }
                                className="w-16 text-right px-1.5 py-1 rounded border border-[#e6e6e6] dark:border-[#2a2a2e] bg-transparent text-black dark:text-white"
                              />
                            </td>
                            <td className="py-2 px-1.5 text-right" onClick={(e) => e.stopPropagation()}>
                              <select
                                value={rice.impact}
                                onChange={(e) =>
                                  onUpdateItem(item.id, {
                                    rice: { ...rice, impact: Number(e.target.value) || 1 },
                                  })
                                }
                                className="w-14 px-1 py-1 rounded border border-[#e6e6e6] dark:border-[#2a2a2e] bg-white dark:bg-[#141416] text-black dark:text-white"
                              >
                                <option value={0.25}>0.25</option>
                                <option value={0.5}>0.5</option>
                                <option value={1}>1</option>
                                <option value={2}>2</option>
                                <option value={3}>3</option>
                              </select>
                            </td>
                            <td className="py-2 px-1.5 text-right" onClick={(e) => e.stopPropagation()}>
                              <select
                                value={rice.confidence}
                                onChange={(e) =>
                                  onUpdateItem(item.id, {
                                    rice: { ...rice, confidence: Number(e.target.value) || 80 },
                                  })
                                }
                                className="w-[68px] px-1.5 py-1 rounded border border-[#e6e6e6] dark:border-[#2a2a2e] bg-white dark:bg-[#141416] text-black dark:text-white"
                              >
                                <option value={50}>50%</option>
                                <option value={80}>80%</option>
                                <option value={100}>100%</option>
                              </select>
                            </td>
                            <td className="py-2 px-1.5 text-right" onClick={(e) => e.stopPropagation()}>
                              <input
                                type="number"
                                min={0.5}
                                max={20}
                                step={0.5}
                                value={rice.effort}
                                onChange={(e) =>
                                  onUpdateItem(item.id, {
                                    rice: { ...rice, effort: Math.max(0.5, Number(e.target.value) || 0.5) },
                                  })
                                }
                                className="w-14 text-right px-1.5 py-1 rounded border border-[#e6e6e6] dark:border-[#2a2a2e] bg-transparent text-black dark:text-white"
                              />
                            </td>
                          </>
                        ) : (
                          <>
                            <td className="py-2 px-1.5 text-right" onClick={(e) => e.stopPropagation()}>
                              <input
                                type="number"
                                min={1}
                                max={10}
                                value={wsjf.businessValue}
                                onChange={(e) =>
                                  onUpdateItem(item.id, {
                                    wsjf: { ...wsjf, businessValue: Math.max(1, Math.min(10, Number(e.target.value) || 1)) },
                                  })
                                }
                                className="w-12 text-right px-1.5 py-1 rounded border border-[#e6e6e6] dark:border-[#2a2a2e] bg-transparent text-black dark:text-white"
                              />
                            </td>
                            <td className="py-2 px-1.5 text-right" onClick={(e) => e.stopPropagation()}>
                              <input
                                type="number"
                                min={1}
                                max={10}
                                value={wsjf.timeCriticality}
                                onChange={(e) =>
                                  onUpdateItem(item.id, {
                                    wsjf: { ...wsjf, timeCriticality: Math.max(1, Math.min(10, Number(e.target.value) || 1)) },
                                  })
                                }
                                className="w-12 text-right px-1.5 py-1 rounded border border-[#e6e6e6] dark:border-[#2a2a2e] bg-transparent text-black dark:text-white"
                              />
                            </td>
                            <td className="py-2 px-1.5 text-right" onClick={(e) => e.stopPropagation()}>
                              <input
                                type="number"
                                min={1}
                                max={10}
                                value={wsjf.riskReduction}
                                onChange={(e) =>
                                  onUpdateItem(item.id, {
                                    wsjf: { ...wsjf, riskReduction: Math.max(1, Math.min(10, Number(e.target.value) || 1)) },
                                  })
                                }
                                className="w-12 text-right px-1.5 py-1 rounded border border-[#e6e6e6] dark:border-[#2a2a2e] bg-transparent text-black dark:text-white"
                              />
                            </td>
                            <td className="py-2 px-1.5 text-right" onClick={(e) => e.stopPropagation()}>
                              <input
                                type="number"
                                min={1}
                                max={10}
                                value={wsjf.jobSize}
                                onChange={(e) =>
                                  onUpdateItem(item.id, {
                                    wsjf: { ...wsjf, jobSize: Math.max(1, Math.min(10, Number(e.target.value) || 1)) },
                                  })
                                }
                                className="w-12 text-right px-1.5 py-1 rounded border border-[#e6e6e6] dark:border-[#2a2a2e] bg-transparent text-black dark:text-white"
                              />
                            </td>
                          </>
                        )}

                        <td className="py-2.5 px-3 text-right font-medium text-[#16a34a] dark:text-emerald-400">
                          {arr > 0 ? formatUsdCompact(arr) : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-black dark:text-white">
                          {framework === 'rice' ? riceScore.toLocaleString() : wsjfScore.toFixed(1)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
