import React, { useMemo, useRef, useState } from 'react';
import { ArrowUpDown, DollarSign, GripHorizontal } from 'lucide-react';
import {
  PLAN_STATUS_LABELS,
  PlanItem,
  PlanPrioritizationFramework,
  PlanQuadrantId,
  PlanSquad,
  computeArrWeightedRiceScore,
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
  onPromoteTopScored?: (itemIds: string[]) => void;
}

const QUADRANT_META: Record<
  PlanQuadrantId,
  { label: string; short: string; toneClass: string }
> = {
  quick_win: {
    label: 'Quick Wins',
    short: 'Quick Win',
    toneClass: 'text-[var(--velum-pine)]',
  },
  big_bet: {
    label: 'Big Bets',
    short: 'Big Bet',
    toneClass: 'text-[var(--velum-ink)]',
  },
  fill_in: {
    label: 'Fill-Ins',
    short: 'Fill-In',
    toneClass: 'text-[var(--velum-ink-muted)]',
  },
  avoid: {
    label: 'Reconsider',
    short: 'Reconsider',
    toneClass: 'text-[var(--velum-brass)]',
  },
};

export const PlanPrioritizeView: React.FC<PlanPrioritizeViewProps> = ({
  items,
  squads,
  selectedItemId,
  onSelectItem,
  onUpdateItem,
  onPromoteTopScored,
}) => {
  const [framework, setFramework] = useState<PlanPrioritizationFramework | 'rice_arr'>('rice');
  const [quadrantFilter, setQuadrantFilter] = useState<PlanQuadrantId | 'all'>('all');
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const squadMap = useMemo(() => new Map(squads.map((s) => [s.id, s])), [squads]);

  const rankedItems = useMemo(() => {
    const active = items.filter((i) => i.status !== 'triage');
    const enriched = active.map((item) => {
      const riceScore = computeRiceScore(item);
      const riceArrScore = computeArrWeightedRiceScore(item);
      const wsjfScore = computeWsjfScore(item);
      const arr = computeTotalCustomerArr(item);
      const pos = getNormalizedImpactEffort(item);
      return { item, riceScore, riceArrScore, wsjfScore, arr, ...pos };
    });

    const filtered =
      quadrantFilter === 'all'
        ? enriched
        : enriched.filter((e) => e.quadrant === quadrantFilter);

    return filtered.sort((a, b) =>
      framework === 'rice'
        ? b.riceScore - a.riceScore
        : framework === 'rice_arr'
        ? b.riceArrScore - a.riceArrScore
        : b.wsjfScore - a.wsjfScore
    );
  }, [items, framework, quadrantFilter]);

  const promotableBacklogIds = useMemo(
    () =>
      rankedItems
        .filter((e) => e.item.status === 'backlog')
        .slice(0, 3)
        .map((e) => e.item.id),
    [rankedItems]
  );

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
    <div className="h-full overflow-auto bg-[var(--velum-bg)] text-[var(--velum-ink)] p-4 sm:p-5">
      <div className="max-w-[1440px] mx-auto space-y-4">
        {/* Framework & Quadrant Filter Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[var(--velum-surface)] border border-[var(--velum-border)] rounded-[8px] px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-3">
            <div className="calque-segment-track">
              <button
                type="button"
                data-active={framework === 'rice' ? 'true' : 'false'}
                onClick={() => setFramework('rice')}
                className="calque-segment-btn"
              >
                RICE
              </button>
              <button
                type="button"
                data-testid="prioritize-rice-arr-btn"
                data-active={framework === 'rice_arr' ? 'true' : 'false'}
                onClick={() => setFramework('rice_arr')}
                className="calque-segment-btn"
              >
                RICE + ARR
              </button>
              <button
                type="button"
                data-active={framework === 'wsjf' ? 'true' : 'false'}
                onClick={() => setFramework('wsjf')}
                className="calque-segment-btn"
              >
                WSJF
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1">
              {(['all', 'quick_win', 'big_bet', 'fill_in', 'avoid'] as const).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setQuadrantFilter(q)}
                  className={`px-2.5 py-1 rounded-[6px] text-[11px] font-medium border transition-colors cursor-pointer ${
                    quadrantFilter === q
                      ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] border-[var(--velum-accent-brand)]/35 font-semibold'
                      : 'bg-transparent border-[var(--velum-border)] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:border-[var(--velum-border-strong)]'
                  }`}
                >
                  {q === 'all' ? 'All Quadrants' : QUADRANT_META[q].label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs tabular-nums">
            <div className="flex items-center gap-1.5 text-[var(--velum-ink-muted)]">
              <DollarSign className="w-3.5 h-3.5 text-[var(--velum-pine)]" />
              <span>Backed ARR:</span>
              <span className="font-semibold text-[var(--velum-ink)]">{formatUsdCompact(totalBackedArr)}</span>
            </div>
            <div className="hidden sm:block text-[var(--velum-ink-muted)]">
              Formula:{' '}
              <span className="font-mono text-[11px] text-[var(--velum-ink)]">
                {framework === 'rice'
                  ? '(R × I × C%) / E'
                  : framework === 'rice_arr'
                  ? 'RICE × (1 + ARR/$200k)'
                  : '(BV + TC + RR) / Size'}
              </span>
            </div>
            {onPromoteTopScored && promotableBacklogIds.length > 0 && (
              <button
                type="button"
                data-testid="prioritize-promote-top-btn"
                onClick={() => onPromoteTopScored(promotableBacklogIds)}
                className="calque-btn-primary h-[28px] text-[11.5px]"
              >
                Promote Top {promotableBacklogIds.length}
              </button>
            )}
          </div>
        </div>

        {/* Interactive 2x2 Impact vs. Effort Matrix + Ranked Table */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          {/* 2x2 Matrix Card */}
          <div className="xl:col-span-5 bg-[var(--velum-surface)] border border-[var(--velum-border)] rounded-[8px] p-4 flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="text-[13.5px] font-semibold text-[var(--velum-ink)]">
                  2×2 Impact vs. Effort Matrix
                </h2>
                <p className="text-[11px] text-[var(--velum-ink-muted)]">
                  Drag any initiative dot to re-score Impact &amp; Effort in real time.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] text-[var(--velum-ink-muted)]">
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
                <text x="58" y="42" fontSize="10.5" fontWeight="600" fill="#16a34a">
                  Quick wins
                </text>
                <text x="426" y="42" textAnchor="end" fontSize="10.5" fontWeight="600" fill="currentColor" fillOpacity="0.65">
                  Big bets
                </text>
                <text x="58" y="290" fontSize="10.5" fontWeight="600" fill="currentColor" fillOpacity="0.52">
                  Fill-ins
                </text>
                <text x="426" y="290" textAnchor="end" fontSize="10.5" fontWeight="600" fill="#d97706">
                  Reconsider
                </text>

                {/* Axis Titles */}
                <text x="242" y="324" textAnchor="middle" fontSize="10.5" fontWeight="500" fill="currentColor" fillOpacity="0.62">
                  Effort (person-weeks: low → high)
                </text>
                <text
                  x="16"
                  y="162"
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight="500"
                  fill="currentColor"
                  fillOpacity="0.62"
                  transform="rotate(-90 16 162)"
                >
                  Impact (low → massive)
                </text>

                {/* Draggable Item Nodes (de-overlapped cleanly below quadrant headers) */}
                {(() => {
                  const placed: Array<{ x: number; y: number }> = [];
                  const candidates = [
                    [0, 0],
                    [0, 38],
                    [58, 0],
                    [0, -38],
                    [-58, 0],
                    [58, 38],
                    [-58, 38],
                    [58, -38],
                    [-58, -38],
                    [116, 0],
                    [0, 76],
                    [116, 38],
                    [58, 76],
                    [-116, 0],
                    [0, -76],
                    [-58, 76],
                    [116, 76],
                    [174, 0],
                    [0, 114],
                    [174, 38],
                    [116, -38],
                    [-116, 38],
                  ];
                  return rankedItems.map(({ item, impactPct, effortPct, arr, quadrant }) => {
                    // Clamp dot placement inside its true quadrant so collision-avoidance never misleads visually
                    const minX = quadrant === 'quick_win' || quadrant === 'fill_in' ? 68 : 262;
                    const maxX = quadrant === 'quick_win' || quadrant === 'fill_in' ? 222 : 412;
                    const minY = quadrant === 'quick_win' || quadrant === 'big_bet' ? 60 : 182;
                    const maxY = quadrant === 'quick_win' || quadrant === 'big_bet' ? 148 : 264;
                    const baseX = Math.max(minX, Math.min(maxX, 76 + (effortPct / 100) * 326));
                    const baseY = Math.max(minY, Math.min(maxY, 60 + (1 - impactPct / 100) * 202));

                    let cx = baseX;
                    let cy = baseY;
                    let foundClear = false;
                    let bestMinDist = -1;

                    for (const [dx, dy] of candidates) {
                      const candX = Math.max(minX, Math.min(maxX, baseX + dx));
                      const candY = Math.max(minY, Math.min(maxY, baseY + dy));
                      const collides = placed.some(
                        (p) => Math.abs(p.x - candX) < 56 && Math.abs(p.y - candY) < 34
                      );
                      if (!collides) {
                        cx = candX;
                        cy = candY;
                        foundClear = true;
                        break;
                      }
                      const minDist = placed.reduce(
                        (min, p) => Math.min(min, Math.hypot(p.x - candX, p.y - candY)),
                        Infinity
                      );
                      if (minDist > bestMinDist) {
                        bestMinDist = minDist;
                        cx = candX;
                        cy = candY;
                      }
                    }
                    if (!foundClear && placed.length === 0) {
                      cx = baseX;
                      cy = baseY;
                    }
                    placed.push({ x: cx, y: cy });

                    const isSelected = selectedItemId === item.id;
                    const squad = squadMap.get(item.squadId);
                    const radius = arr >= 100000 ? 10 : arr > 0 ? 8.5 : 7;
                    const nearbyAbove = placed.slice(0, -1).some(
                      (p) => Math.abs(p.x - cx) < 56 && p.y < cy && cy - p.y < 42
                    );
                    const labelBelow = cy < 74 || nearbyAbove;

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
                          stroke="var(--velum-ink)"
                          strokeWidth={isSelected ? 2 : 1.25}
                        />
                        <text
                          y={labelBelow ? radius + 12 : -radius - 5}
                          textAnchor="middle"
                          fontSize="8.5"
                          fontWeight="700"
                          fill="currentColor"
                          stroke="var(--velum-surface)"
                          strokeWidth="3"
                          paintOrder="stroke"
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
          <div className="xl:col-span-7 bg-[var(--velum-surface)] border border-[var(--velum-border)] rounded-[8px] overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-[var(--velum-border)] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ArrowUpDown className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" />
                <h2 className="text-[13.5px] font-semibold text-[var(--velum-ink)]">
                  Ranked {framework === 'rice_arr' ? 'RICE + ARR' : framework.toUpperCase()} Backlog ({rankedItems.length})
                </h2>
              </div>
              <span className="text-[11px] text-[var(--velum-ink-muted)] inline-flex items-center gap-1">
                <ArrowUpDown className="w-3 h-3" aria-hidden="true" /> Auto-sorted descending
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[11px] font-medium text-[var(--velum-ink-muted)]">
                    <th className="py-2.5 px-3 w-10">#</th>
                    <th className="py-2.5 px-3">Work item</th>
                    {framework === 'rice' || framework === 'rice_arr' ? (
                      <>
                        <th className="py-2.5 px-2 text-right">Reach</th>
                        <th className="py-2.5 px-2 text-right">Impact</th>
                        <th className="py-2.5 px-2 text-right">Conf%</th>
                        <th className="py-2.5 px-2 text-right">Effort</th>
                      </>
                    ) : (
                      <>
                        <th className="py-2.5 px-2 text-right">Biz val</th>
                        <th className="py-2.5 px-2 text-right">Time crit</th>
                        <th className="py-2.5 px-2 text-right">Risk red</th>
                        <th className="py-2.5 px-2 text-right">Size</th>
                      </>
                    )}
                    <th className="py-2.5 px-3 text-right">ARR</th>
                    <th className="py-2.5 px-3 text-right">Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--velum-border)]">
                  {rankedItems.map(({ item, riceScore, riceArrScore, wsjfScore, arr, quadrant }, idx) => {
                    const rice = getDefaultRiceForItem(item);
                    const wsjf = getDefaultWsjfForItem(item);
                    const isSelected = selectedItemId === item.id;

                    return (
                      <tr
                        key={item.id}
                        onClick={() => onSelectItem(item.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-[var(--velum-surface-muted)]'
                            : 'hover:bg-[var(--velum-surface-muted)]/60'
                        }`}
                      >
                        <td className="py-2.5 px-3 font-mono text-[11px] text-[var(--velum-ink-muted)]">{idx + 1}</td>
                        <td className="py-2.5 px-3 min-w-[200px]">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[11px] font-semibold text-[var(--velum-ink-muted)]">
                              {item.key}
                            </span>
                            <span className="font-medium text-[var(--velum-ink)] truncate max-w-[220px]">
                              {item.title}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 mt-0.5 text-[11px]">
                            <span className={QUADRANT_META[quadrant].toneClass}>
                              {QUADRANT_META[quadrant].short}
                            </span>
                            <span className="text-[var(--velum-ink-muted)]">·</span>
                            <span className="text-[var(--velum-ink-muted)]">
                              {PLAN_STATUS_LABELS[item.status]}
                            </span>
                          </div>
                        </td>

                        {framework === 'rice' || framework === 'rice_arr' ? (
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
                                className="w-16 text-right px-1.5 py-1 rounded-[5px] border border-[var(--velum-border)] bg-transparent text-[var(--velum-ink)]"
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
                                className="w-14 px-1 py-1 rounded-[5px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink)]"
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
                                className="w-[68px] px-1.5 py-1 rounded-[5px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink)]"
                              >
                                {Array.from(new Set([50, 80, 100, rice.confidence]))
                                  .sort((a, b) => a - b)
                                  .map((c) => (
                                    <option key={c} value={c}>
                                      {c}%
                                    </option>
                                  ))}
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
                                className="w-14 text-right px-1.5 py-1 rounded-[5px] border border-[var(--velum-border)] bg-transparent text-[var(--velum-ink)]"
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
                                className="w-12 text-right px-1.5 py-1 rounded-[5px] border border-[var(--velum-border)] bg-transparent text-[var(--velum-ink)]"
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
                                className="w-12 text-right px-1.5 py-1 rounded-[5px] border border-[var(--velum-border)] bg-transparent text-[var(--velum-ink)]"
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
                                className="w-12 text-right px-1.5 py-1 rounded-[5px] border border-[var(--velum-border)] bg-transparent text-[var(--velum-ink)]"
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
                                className="w-12 text-right px-1.5 py-1 rounded-[5px] border border-[var(--velum-border)] bg-transparent text-[var(--velum-ink)]"
                              />
                            </td>
                          </>
                        )}

                        <td className="py-2.5 px-3 text-right font-medium text-[var(--velum-pine)]">
                          {arr > 0 ? formatUsdCompact(arr) : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-[var(--velum-ink)]">
                          {framework === 'rice'
                            ? riceScore.toLocaleString()
                            : framework === 'rice_arr'
                            ? riceArrScore.toLocaleString()
                            : wsjfScore.toFixed(1)}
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
