import React, { useMemo } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRightCircle,
  BarChart3,
  Clock,
  Presentation,
  Target,
  Users,
} from 'lucide-react';
import {
  PlanState,
  computeSprintInsights,
} from '../../utils/planEngine';

interface PlanInsightsViewProps {
  planState: PlanState;
  activeFilterSummary?: string | null;
  onSelectSprint: (sprintId: string) => void;
  onRolloverSprint: () => void;
  onPromoteToDeck?: () => void;
}

export const PlanInsightsView: React.FC<PlanInsightsViewProps> = ({
  planState,
  activeFilterSummary,
  onSelectSprint,
  onRolloverSprint,
  onPromoteToDeck,
}) => {
  const insights = useMemo(() => computeSprintInsights(planState), [planState]);

  const teamCapacity = useMemo(
    () =>
      Math.max(
        1,
        planState.squads.reduce((sum, sq) => sum + sq.capacityPerSprint, 0)
      ),
    [planState.squads]
  );
  const sprintCapPct = Math.round((insights.committedPoints / teamCapacity) * 100);

  const maxBurndown = Math.max(10, insights.committedPoints);
  const maxBurnup = Math.max(10, ...insights.burnup.map((b) => b.totalScope));
  const maxVelocity = Math.max(
    10,
    teamCapacity,
    ...insights.velocity.map((v) => Math.max(v.committed, v.completed, v.capacity))
  );
  const capacityLineBottomPct = Math.min(96, Math.max(4, Math.round((teamCapacity / maxVelocity) * 100)));

  // SVG coordinate helpers
  const bdWidth = 420;
  const bdHeight = 190;
  const bdPad = { top: 18, right: 16, bottom: 26, left: 34 };
  const bdPlotW = bdWidth - bdPad.left - bdPad.right;
  const bdPlotH = bdHeight - bdPad.top - bdPad.bottom;

  const burndownIdealPath = insights.burndown
    .map((pt, i) => {
      const x = bdPad.left + (i / Math.max(1, insights.burndown.length - 1)) * bdPlotW;
      const y = bdPad.top + (1 - pt.idealRemaining / maxBurndown) * bdPlotH;
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  const burndownActualPath = insights.burndown
    .map((pt, i) => {
      const x = bdPad.left + (i / Math.max(1, insights.burndown.length - 1)) * bdPlotW;
      const y = bdPad.top + (1 - pt.actualRemaining / maxBurndown) * bdPlotH;
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  const burnupScopePath = insights.burnup
    .map((pt, i) => {
      const x = bdPad.left + (i / Math.max(1, insights.burnup.length - 1)) * bdPlotW;
      const y = bdPad.top + (1 - pt.totalScope / maxBurnup) * bdPlotH;
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  const burnupCompletedPath = insights.burnup
    .map((pt, i) => {
      const x = bdPad.left + (i / Math.max(1, insights.burnup.length - 1)) * bdPlotW;
      const y = bdPad.top + (1 - pt.completedPoints / maxBurnup) * bdPlotH;
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  const isLastSprint =
    planState.sprints[planState.sprints.length - 1]?.id === insights.activeSprint.id;

  return (
    <div className="h-full overflow-auto bg-[#f7f7f5] dark:bg-[#0e0e11] p-4 sm:p-5">
      <div className="max-w-[1440px] mx-auto space-y-4">
        {activeFilterSummary && (
          <div
            data-testid="insights-filter-banner"
            className="rounded-lg border border-[#d97706]/40 bg-[#fef3c7] dark:bg-[#451a03]/50 text-[#92400e] dark:text-[#fcd34d] px-3.5 py-2 text-xs font-medium flex items-center justify-between gap-2"
          >
            <span>Showing filtered metrics ({activeFilterSummary})</span>
            <span className="font-mono text-[11px] tabular-nums">
              {insights.committedPoints} pts in {insights.activeSprint.name}
            </span>
          </div>
        )}

        {/* Top Cycle Control & KPI Strip */}
        <div className="bg-white dark:bg-[#141416] border border-[#e6e6e6] dark:border-[#2a2a2e] rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#5c5c5c] dark:text-[#a1a1aa]">
                Active Cycle
              </p>
              <div className="flex items-center gap-2 mt-0.5">
                <select
                  value={insights.activeSprint.id}
                  onChange={(e) => onSelectSprint(e.target.value)}
                  className="text-sm font-semibold bg-transparent text-black dark:text-white border border-[#e6e6e6] dark:border-[#2a2a2e] rounded-lg px-2.5 py-1"
                >
                  {planState.sprints.map((sp) => (
                    <option key={sp.id} value={sp.id} className="bg-white dark:bg-[#141416]">
                      {sp.name} ({sp.monthLabel} · W{sp.startWeek + 1}–W{sp.endWeek})
                    </option>
                  ))}
                </select>
                <span className="text-xs text-[#5c5c5c] dark:text-[#a1a1aa] tabular-nums">
                  {insights.activeSprintItems.length} work items
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 tabular-nums">
            <div>
              <p className="text-[10px] uppercase tracking-wider text-[#5c5c5c] dark:text-[#a1a1aa]">
                Burn Progress
              </p>
              <p className="text-base font-bold text-black dark:text-white">
                {insights.completedPoints} / {insights.committedPoints} pts
              </p>
            </div>
            <div data-testid="insights-capacity-gauge" className="min-w-[130px]">
              <p className="text-[10px] uppercase tracking-wider text-[#5c5c5c] dark:text-[#a1a1aa]">
                Capacity Load
              </p>
              <p
                className={`text-base font-bold ${
                  sprintCapPct > 100
                    ? 'text-[#dc2626]'
                    : sprintCapPct >= 85
                    ? 'text-[#d97706]'
                    : 'text-black dark:text-white'
                }`}
              >
                {sprintCapPct}% ({insights.committedPoints}/{teamCapacity}p)
              </p>
              <div className="h-1.5 rounded-full bg-[#ecece8] dark:bg-[#232328] mt-1 overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    sprintCapPct > 100
                      ? 'bg-[#dc2626]'
                      : sprintCapPct >= 85
                      ? 'bg-[#d97706]'
                      : 'bg-[#16a34a]'
                  }`}
                  style={{ width: `${Math.min(100, sprintCapPct)}%` }}
                />
              </div>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-[#5c5c5c] dark:text-[#a1a1aa]">
                Avg Velocity
              </p>
              <p className="text-base font-bold text-black dark:text-white">
                {insights.avgVelocity} pts/sprint
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-[#5c5c5c] dark:text-[#a1a1aa]">
                Estimate Accuracy
              </p>
              <p className="text-base font-bold text-[#16a34a] dark:text-emerald-400">
                {insights.estimateAccuracyPct}%
              </p>
            </div>

            <div className="flex items-center gap-2">
              {onPromoteToDeck && (
                <button
                  type="button"
                  data-testid="insights-promote-deck-btn"
                  onClick={onPromoteToDeck}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-[#e6e6e6] dark:border-[#2a2a2e] text-black dark:text-white hover:border-black dark:hover:border-white cursor-pointer whitespace-nowrap"
                >
                  <Presentation className="w-3.5 h-3.5" />
                  Promote to Calque Deck
                </button>
              )}
              <button
                type="button"
                disabled={isLastSprint}
                onClick={onRolloverSprint}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-black text-white dark:bg-white dark:text-black hover:opacity-90 disabled:opacity-40 transition-opacity cursor-pointer whitespace-nowrap"
              >
                <ArrowRightCircle className="w-3.5 h-3.5" />
                Complete Sprint &amp; Rollover
              </button>
            </div>
          </div>
        </div>

        {/* Charts Row 1: Burndown & Scope Burnup */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Sprint Burndown */}
          <div className="bg-white dark:bg-[#141416] border border-[#e6e6e6] dark:border-[#2a2a2e] rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-black dark:text-white" />
                <div>
                  <h3 className="text-sm font-semibold text-black dark:text-white">
                    {insights.activeSprint.name} Burndown
                  </h3>
                  <p className="text-[11px] text-[#5c5c5c] dark:text-[#a1a1aa]">
                    Remaining story points vs. ideal 10-day pace
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-[#5c5c5c] dark:text-[#a1a1aa]">
                <span className="inline-flex items-center gap-1">
                  <span className="w-3 h-0.5 bg-[#a1a1aa] inline-block" /> Ideal
                </span>
                <span className="inline-flex items-center gap-1 text-black dark:text-white font-medium">
                  <span className="w-3 h-0.5 bg-black dark:bg-white inline-block" /> Actual
                </span>
              </div>
            </div>

            <svg viewBox={`0 0 ${bdWidth} ${bdHeight}`} className="w-full h-48">
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const y = bdPad.top + t * bdPlotH;
                const val = Math.round(maxBurndown * (1 - t));
                return (
                  <g key={t}>
                    <line
                      x1={bdPad.left}
                      y1={y}
                      x2={bdWidth - bdPad.right}
                      y2={y}
                      stroke="currentColor"
                      strokeOpacity="0.1"
                    />
                    <text
                      x={bdPad.left - 6}
                      y={y + 3}
                      textAnchor="end"
                      fontSize="9"
                      fill="currentColor"
                      fillOpacity="0.5"
                    >
                      {val}
                    </text>
                  </g>
                );
              })}

              <path
                d={burndownIdealPath}
                fill="none"
                stroke="currentColor"
                strokeOpacity="0.35"
                strokeDasharray="4 4"
                strokeWidth="1.5"
              />
              <path
                d={burndownActualPath}
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
              />
              {insights.burndown.map((pt, i) => {
                const x = bdPad.left + (i / Math.max(1, insights.burndown.length - 1)) * bdPlotW;
                const y = bdPad.top + (1 - pt.actualRemaining / maxBurndown) * bdPlotH;
                return (
                  <g key={pt.day}>
                    {i % 2 === 0 && (
                      <text
                        x={x}
                        y={bdHeight - 6}
                        textAnchor="middle"
                        fontSize="9"
                        fill="currentColor"
                        fillOpacity="0.5"
                      >
                        {pt.label}
                      </text>
                    )}
                    <circle cx={x} cy={y} r="2.6" fill="currentColor" />
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Scope Burnup */}
          <div className="bg-white dark:bg-[#141416] border border-[#e6e6e6] dark:border-[#2a2a2e] rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-[#16a34a]" />
                <div>
                  <h3 className="text-sm font-semibold text-black dark:text-white">
                    Quarter Scope Burnup
                  </h3>
                  <p className="text-[11px] text-[#5c5c5c] dark:text-[#a1a1aa]">
                    Cumulative committed scope vs. delivered points across cycles
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 text-[11px]">
                <span className="inline-flex items-center gap-1 text-[#5c5c5c] dark:text-[#a1a1aa]">
                  <span className="w-3 h-0.5 bg-[#737373] inline-block" /> Scope
                </span>
                <span className="inline-flex items-center gap-1 text-[#16a34a] font-medium">
                  <span className="w-3 h-0.5 bg-[#16a34a] inline-block" /> Shipped
                </span>
              </div>
            </div>

            <svg viewBox={`0 0 ${bdWidth} ${bdHeight}`} className="w-full h-48">
              {[0, 0.5, 1].map((t) => {
                const y = bdPad.top + t * bdPlotH;
                const val = Math.round(maxBurnup * (1 - t));
                return (
                  <g key={t}>
                    <line
                      x1={bdPad.left}
                      y1={y}
                      x2={bdWidth - bdPad.right}
                      y2={y}
                      stroke="currentColor"
                      strokeOpacity="0.1"
                    />
                    <text
                      x={bdPad.left - 6}
                      y={y + 3}
                      textAnchor="end"
                      fontSize="9"
                      fill="currentColor"
                      fillOpacity="0.5"
                    >
                      {val}
                    </text>
                  </g>
                );
              })}

              <path
                d={burnupScopePath}
                fill="none"
                stroke="#737373"
                strokeDasharray="4 3"
                strokeWidth="1.8"
              />
              <path
                d={burnupCompletedPath}
                fill="none"
                stroke="#16a34a"
                strokeWidth="2.4"
              />
              {insights.burnup.map((pt, i) => {
                const x = bdPad.left + (i / Math.max(1, insights.burnup.length - 1)) * bdPlotW;
                const yComp = bdPad.top + (1 - pt.completedPoints / maxBurnup) * bdPlotH;
                return (
                  <g key={pt.sprintLabel}>
                    <text
                      x={x}
                      y={bdHeight - 6}
                      textAnchor="middle"
                      fontSize="9"
                      fill="currentColor"
                      fillOpacity="0.55"
                    >
                      {pt.sprintLabel}
                    </text>
                    <circle cx={x} cy={yComp} r="3" fill="#16a34a" />
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Charts Row 2: Squad Velocity + Owner Workload & Cycle Time */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Velocity & Capacity Bar Chart */}
          <div className="lg:col-span-6 bg-white dark:bg-[#141416] border border-[#e6e6e6] dark:border-[#2a2a2e] rounded-xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-black dark:text-white" />
                <div>
                  <h3 className="text-sm font-semibold text-black dark:text-white">
                    Sprint Velocity &amp; Capacity
                  </h3>
                  <p className="text-[11px] text-[#5c5c5c] dark:text-[#a1a1aa]">
                    Committed vs. completed vs. {teamCapacity}p team capacity threshold
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-[#5c5c5c] dark:text-[#a1a1aa]">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#d4d4d8] dark:bg-[#3f3f46]" /> Committed
                </span>
                <span className="inline-flex items-center gap-1 text-black dark:text-white font-medium">
                  <span className="w-2.5 h-2.5 rounded-sm bg-black dark:bg-white" /> Completed
                </span>
                <span className="inline-flex items-center gap-1 text-[#d97706] font-medium">
                  <span className="w-3 border-t-2 border-dashed border-[#d97706] inline-block" /> Cap ({teamCapacity}p)
                </span>
              </div>
            </div>

            <div className="relative h-44 pt-5 px-2">
              {/* Bar columns + capacity threshold overlay */}
              <div className="relative h-full grid grid-cols-6 gap-3 items-end">
                {/* Horizontal Team Capacity Threshold Line across bar plot area */}
                <div
                  data-testid="insights-capacity-threshold-line"
                  style={{ bottom: `calc(${capacityLineBottomPct}% * 0.72 + 34px)` }}
                  className="absolute inset-x-0 border-t-2 border-dashed border-[#d97706] pointer-events-none z-10 flex justify-end"
                >
                  <span className="-mt-4 px-1 rounded bg-[#fef3c7] dark:bg-[#451a03] text-[#b45309] dark:text-[#fbbf24] font-mono text-[9.5px] font-semibold tabular-nums">
                    Cap {teamCapacity}p
                  </span>
                </div>

                {insights.velocity.map((v) => {
                  const commH = Math.max(4, Math.round((v.committed / maxVelocity) * 100));
                  const compH = Math.max(4, Math.round((v.completed / maxVelocity) * 100));
                  const isActive = v.sprintId === insights.activeSprint.id;
                  const isOverCap = v.committed > v.capacity;

                  return (
                    <div key={v.sprintId} className="flex flex-col items-center h-full justify-end gap-1.5 relative">
                      <div className="w-full flex items-end justify-center gap-1.5 flex-1">
                        <div
                          title={`Committed: ${v.committed} pts (Capacity ${v.capacity} pts)`}
                          style={{ height: `${commH}%` }}
                          className={`w-4 rounded-t transition-all ${
                            isOverCap
                              ? 'bg-[#f59e0b]'
                              : 'bg-[#d4d4d8] dark:bg-[#3f3f46]'
                          }`}
                        />
                        <div
                          title={`Completed: ${v.completed} pts`}
                          style={{ height: `${compH}%` }}
                          className="w-4 rounded-t bg-black dark:bg-white transition-all"
                        />
                      </div>
                      <div className="text-center tabular-nums">
                        <div
                          className={`text-[11px] font-semibold flex items-center justify-center gap-1 ${
                            isActive
                              ? 'text-black dark:text-white underline underline-offset-4'
                              : 'text-[#5c5c5c] dark:text-[#a1a1aa]'
                          }`}
                        >
                          <span>{v.sprintLabel}</span>
                          {isOverCap && (
                            <span className="font-mono text-[8.5px] px-1 rounded bg-[#fef3c7] text-[#b45309] font-bold">
                              OVER
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-[#737373]">
                          {v.completed}/{v.committed}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Owner Workload Balance */}
          <div className="lg:col-span-3 bg-white dark:bg-[#141416] border border-[#e6e6e6] dark:border-[#2a2a2e] rounded-xl p-4">
            <div className="flex items-center gap-2 mb-3">
              <Users className="w-4 h-4 text-black dark:text-white" />
              <h3 className="text-sm font-semibold text-black dark:text-white">
                Owner Workload
              </h3>
            </div>
            <div className="space-y-3 tabular-nums">
              {insights.ownerWorkload.map((row) => {
                const pct = Math.min(100, Math.round((row.activePoints / 20) * 100));
                return (
                  <div key={row.owner} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-black dark:text-white flex items-center gap-1.5">
                        {row.owner}
                        {row.overloaded && (
                          <AlertTriangle className="w-3 h-3 text-[#d97706]" aria-label="Overloaded" />
                        )}
                      </span>
                      <span
                        className={`font-mono text-[11px] ${
                          row.overloaded
                            ? 'text-[#d97706] font-semibold'
                            : 'text-[#5c5c5c] dark:text-[#a1a1aa]'
                        }`}
                      >
                        {row.activePoints} pts active
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#ecece8] dark:bg-[#232328] overflow-hidden">
                      <div
                        style={{ width: `${pct}%` }}
                        className={`h-full rounded-full ${
                          row.overloaded ? 'bg-[#d97706]' : 'bg-black dark:bg-white'
                        }`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Status Cycle Time Breakdown */}
          <div className="lg:col-span-3 bg-white dark:bg-[#141416] border border-[#e6e6e6] dark:border-[#2a2a2e] rounded-xl p-4">
            <div className="flex items-center gap-2 mb-3">
              <Clock className="w-4 h-4 text-black dark:text-white" />
              <h3 className="text-sm font-semibold text-black dark:text-white">
                Cycle Time by Stage
              </h3>
            </div>
            <div className="space-y-3 tabular-nums">
              {insights.cycleTimeDaysByStatus.map((row) => (
                <div
                  key={row.status}
                  className="flex items-center justify-between py-1.5 border-b border-[#ecece8] dark:border-[#232328] last:border-b-0"
                >
                  <div>
                    <div className="text-xs font-medium text-black dark:text-white">
                      {row.label}
                    </div>
                    <div className="text-[10px] text-[#5c5c5c] dark:text-[#a1a1aa]">
                      {row.count} active item{row.count === 1 ? '' : 's'}
                    </div>
                  </div>
                  <div className="font-mono text-xs font-semibold text-black dark:text-white">
                    {row.avgDays.toFixed(1)}d
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
