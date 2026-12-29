import React, { useMemo, useState } from 'react';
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
  computeCapacityAllocation,
  computeSprintInsights,
  formatWeekLabel,
  getWeekStartDate,
  simulateItemSlip,
} from '../../utils/planEngine';
import { Select } from '../ui';

function formatSprintMonthLabel(
  startWeek: number,
  endWeek: number,
  quarterStartIso?: string,
  fallback?: string
): string {
  try {
    const startDt = getWeekStartDate(startWeek, quarterStartIso);
    const endDt = getWeekStartDate(Math.max(startWeek, endWeek - 1), quarterStartIso);
    const m1 = startDt.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
    const m2 = endDt.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
    return m1 === m2 ? m1 : `${m1}–${m2}`;
  } catch {
    return fallback || '';
  }
}

interface PlanInsightsViewProps {
  planState: PlanState;
  activeFilterSummary?: string | null;
  onSelectSprint: (sprintId: string) => void;
  onRolloverSprint: () => void;
  onPromoteToDeck?: () => void;
  onSelectItem?: (itemId: string) => void;
}

export const PlanInsightsView: React.FC<PlanInsightsViewProps> = ({
  planState,
  activeFilterSummary,
  onSelectSprint,
  onRolloverSprint,
  onPromoteToDeck,
  onSelectItem,
}) => {
  const insights = useMemo(() => computeSprintInsights(planState), [planState]);
  const allocation = useMemo(() => computeCapacityAllocation(planState.items), [planState.items]);
  const activeItemsList = useMemo(
    () => planState.items.filter((i) => i.status !== 'triage' && i.status !== 'shipped'),
    [planState.items]
  );
  const [simItemId, setSimItemId] = useState<string>('');
  const [simSlipWeeks, setSimSlipWeeks] = useState<number>(2);
  const effectiveSimId = simItemId && activeItemsList.some((i) => i.id === simItemId)
    ? simItemId
    : activeItemsList[0]?.id || '';
  const slipResult = useMemo(
    () => (effectiveSimId ? simulateItemSlip(planState.items, effectiveSimId, simSlipWeeks) : null),
    [effectiveSimId, planState.items, simSlipWeeks]
  );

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
    <div className="h-full overflow-auto bg-[var(--velum-bg)] text-[var(--velum-ink)] p-4 sm:p-5">
      <div className="max-w-[1440px] mx-auto space-y-4">
        {activeFilterSummary && (
          <div
            data-testid="insights-filter-banner"
            className="rounded-[8px] border border-[var(--velum-brass)]/35 bg-[var(--velum-brass-soft)] text-[var(--velum-brass)] px-3.5 py-2 text-xs font-medium flex items-center justify-between gap-2"
          >
            <span>Showing filtered metrics ({activeFilterSummary})</span>
            <span className="text-[11px] font-medium tabular-nums">
              {insights.committedPoints} pts in {insights.activeSprint.name}
            </span>
          </div>
        )}

        {/* Top Cycle Control & KPI Strip */}
        <div className="bg-[var(--velum-surface)] border border-[var(--velum-border)] rounded-[8px] p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <p className="text-[11px] font-medium text-[var(--velum-ink-muted)]">
                Active cycle
              </p>
              <div className="flex items-center gap-2 mt-0.5">
                <Select
                  compact
                  ariaLabel="Active cycle"
                  value={insights.activeSprint.id}
                  onChange={(val) => onSelectSprint(val)}
                  options={planState.sprints.map((sp) => ({
                    value: sp.id,
                    label: `${sp.name} (${formatSprintMonthLabel(sp.startWeek, sp.endWeek, planState.quarterStartIso, sp.monthLabel)} · W${sp.startWeek + 1}–W${sp.endWeek})`,
                  }))}
                  className="min-w-[200px]"
                />
                <span className="text-xs text-[var(--velum-ink-muted)] tabular-nums">
                  {insights.activeSprintItems.length} work items
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 tabular-nums">
            <div>
              <p className="text-[11px] font-medium text-[var(--velum-ink-muted)]">
                Burn progress
              </p>
              <p className="text-base font-bold text-[var(--velum-ink)]">
                {insights.completedPoints} / {insights.committedPoints} pts
              </p>
            </div>
            <div data-testid="insights-capacity-gauge" className="min-w-[130px]">
              <p className="text-[11px] font-medium text-[var(--velum-ink-muted)]">
                Capacity load
              </p>
              <p
                className={`text-base font-bold ${
                  sprintCapPct > 100
                    ? 'text-[var(--velum-danger)]'
                    : sprintCapPct >= 85
                    ? 'text-[var(--velum-brass)]'
                    : 'text-[var(--velum-ink)]'
                }`}
              >
                {sprintCapPct}% ({insights.committedPoints}/{teamCapacity}p)
              </p>
              <div className="h-1.5 rounded-full bg-[var(--velum-surface-muted)] mt-1 overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    sprintCapPct > 100
                      ? 'bg-[var(--velum-danger)]'
                      : sprintCapPct >= 85
                      ? 'bg-[var(--velum-brass)]'
                      : 'bg-[var(--velum-pine)]'
                  }`}
                  style={{ width: `${Math.min(100, sprintCapPct)}%` }}
                />
              </div>
            </div>
            <div>
              <p className="text-[11px] font-medium text-[var(--velum-ink-muted)]">
                Avg velocity
              </p>
              <p className="text-base font-bold text-[var(--velum-ink)]">
                {insights.avgVelocity} pts/sprint
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-[var(--velum-ink-muted)]">
                Estimate accuracy
              </p>
              {planState.items.some((i) => typeof i.actualPoints === 'number' && i.actualPoints > 0 && i.points > 0) ? (
                <p className="text-base font-bold text-[var(--velum-pine)]">
                  {insights.estimateAccuracyPct}%
                </p>
              ) : (
                <p
                  className="text-base font-semibold text-[var(--velum-ink-muted)]"
                  title="Log actual points on completed items to measure accuracy"
                >
                  —
                </p>
              )}
            </div>

            <div className="flex items-center gap-2">
              {onPromoteToDeck && (
                <button
                  type="button"
                  data-testid="insights-promote-deck-btn"
                  onClick={onPromoteToDeck}
                  className="calque-btn-secondary"
                >
                  <Presentation className="w-3.5 h-3.5" />
                  Promote to Calque Deck
                </button>
              )}
              <button
                type="button"
                disabled={isLastSprint}
                onClick={onRolloverSprint}
                className="calque-btn-secondary h-[30px] disabled:opacity-40"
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
          <div className="bg-[var(--velum-surface)] border border-[var(--velum-border)] rounded-[8px] p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-[var(--studio-schema)]" />
                <div>
                  <h3 className="text-[13.5px] font-semibold text-[var(--velum-ink)]">
                    {insights.activeSprint.name} Burndown
                  </h3>
                  <p className="text-[11px] text-[var(--velum-ink-muted)]">
                    Remaining story points vs. ideal 10-day pace
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-[var(--velum-ink-muted)]">
                <span className="inline-flex items-center gap-1">
                  <span className="w-3 h-0.5 bg-[var(--velum-ink-muted)] inline-block" /> Ideal
                </span>
                <span className="inline-flex items-center gap-1 text-[var(--studio-schema)] font-medium">
                  <span className="w-3 h-0.5 bg-[var(--studio-schema)] inline-block" /> Actual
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
                stroke="var(--velum-ink-muted)"
                strokeOpacity="0.45"
                strokeDasharray="4 4"
                strokeWidth="1.6"
              />
              <path
                d={burndownActualPath}
                fill="none"
                stroke="var(--studio-schema)"
                strokeWidth="2.4"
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
                    <circle cx={x} cy={y} r="2.8" fill="var(--studio-schema)" />
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Scope Burnup */}
          <div className="bg-[var(--velum-surface)] border border-[var(--velum-border)] rounded-[8px] p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-[var(--studio-plan)]" />
                <div>
                  <h3 className="text-[13.5px] font-semibold text-[var(--velum-ink)]">
                    Quarter Scope Burnup
                  </h3>
                  <p className="text-[11px] text-[var(--velum-ink-muted)]">
                    Cumulative committed scope vs. delivered points across cycles
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 text-[11px]">
                <span className="inline-flex items-center gap-1 text-[var(--studio-frame)]">
                  <span className="w-3 h-0.5 bg-[var(--studio-frame)] inline-block" /> Scope
                </span>
                <span className="inline-flex items-center gap-1 text-[var(--studio-plan)] font-medium">
                  <span className="w-3 h-0.5 bg-[var(--studio-plan)] inline-block" /> Shipped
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
                stroke="var(--studio-frame)"
                strokeOpacity="0.65"
                strokeDasharray="4 3"
                strokeWidth="1.8"
              />
              <path
                d={burnupCompletedPath}
                fill="none"
                stroke="var(--studio-plan)"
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
                    <circle cx={x} cy={yComp} r="3" fill="var(--studio-plan)" />
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Charts Row 2: Squad Velocity + Owner Workload & Cycle Time */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Velocity & Capacity Bar Chart */}
          <div className="lg:col-span-6 bg-[var(--velum-surface)] border border-[var(--velum-border)] rounded-[8px] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[var(--studio-schema)]" />
                <div>
                  <h3 className="text-[13.5px] font-semibold text-[var(--velum-ink)]">
                    Sprint Velocity &amp; Capacity
                  </h3>
                  <p className="text-[11px] text-[var(--velum-ink-muted)]">
                    Committed vs. completed vs. {teamCapacity}p team capacity threshold
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-[var(--velum-ink-muted)]">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-[2px] bg-[var(--studio-schema-soft)] border border-[var(--studio-schema)]/35" /> Committed
                </span>
                <span className="inline-flex items-center gap-1 text-[var(--studio-schema)] font-medium">
                  <span className="w-2.5 h-2.5 rounded-[2px] bg-[var(--studio-schema)]" /> Completed
                </span>
                <span className="inline-flex items-center gap-1 text-[var(--studio-trace)] font-medium">
                  <span className="w-3 border-t-2 border-dashed border-[var(--studio-trace)] inline-block" /> Cap ({teamCapacity}p)
                </span>
              </div>
            </div>

            <div className="pt-4 px-2 space-y-2">
              {/* Dedicated bar-plot box so capacity threshold line aligns to the exact pixel */}
              <div className="relative h-[116px] grid grid-cols-6 gap-3 items-end border-b border-[var(--velum-border)]">
                <div
                  data-testid="insights-capacity-threshold-line"
                  style={{ bottom: `${Math.min(100, Math.max(0, capacityLineBottomPct))}%` }}
                  className="absolute inset-x-0 border-t-2 border-dashed border-[var(--studio-trace)] pointer-events-none z-10 flex justify-end"
                >
                  <span className="-mt-4 px-1.5 rounded-[4px] bg-[var(--studio-trace-soft)] text-[var(--studio-trace)] text-[10.5px] font-semibold tabular-nums">
                    Cap {teamCapacity}p
                  </span>
                </div>

                {insights.velocity.map((v) => {
                  const commH = Math.max(v.committed > 0 ? 4 : 2, Math.round((v.committed / maxVelocity) * 100));
                  const compH = Math.max(v.completed > 0 ? 4 : 2, Math.round((v.completed / maxVelocity) * 100));
                  const isOverCap = v.committed > v.capacity;

                  return (
                    <div key={v.sprintId} className="h-full flex items-end justify-center gap-1.5">
                      <div
                        title={`Committed: ${v.committed} pts (Capacity ${v.capacity} pts)`}
                        style={{ height: `${commH}%` }}
                        className={`w-4 rounded-t-[3px] transition-all ${
                          isOverCap
                            ? 'bg-[var(--studio-trace)]'
                            : 'bg-[var(--studio-schema-soft)] border border-b-0 border-[var(--studio-schema)]/35'
                        }`}
                      />
                      <div
                        title={`Completed: ${v.completed} pts`}
                        style={{ height: `${compH}%` }}
                        className="w-4 rounded-t-[3px] bg-[var(--studio-schema)] transition-all"
                      />
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-6 gap-3">
                {insights.velocity.map((v) => {
                  const isActive = v.sprintId === insights.activeSprint.id;
                  const isOverCap = v.committed > v.capacity;
                  return (
                    <div key={v.sprintId} className="text-center tabular-nums">
                      <div
                        className={`text-[11px] font-semibold flex items-center justify-center gap-1 ${
                          isActive
                            ? 'text-[var(--studio-schema)] underline underline-offset-4'
                            : 'text-[var(--velum-ink-muted)]'
                        }`}
                      >
                        <span>{v.sprintLabel}</span>
                        {isOverCap && (
                          <span className="tabular-nums text-[10px] px-1 rounded-[3px] bg-[var(--studio-trace-soft)] text-[var(--studio-trace)] font-semibold">
                            Over
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[var(--velum-ink-muted)]">
                        {v.completed}/{v.committed}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Owner Workload Balance */}
          <div className="lg:col-span-3 bg-[var(--velum-surface)] border border-[var(--velum-border)] rounded-[8px] p-4">
            <div className="flex items-center gap-2 mb-3">
              <Users className="w-4 h-4 text-[var(--studio-frame)]" />
              <h3 className="text-[13.5px] font-semibold text-[var(--velum-ink)]">
                Owner Workload
              </h3>
            </div>
            <div className="space-y-3 tabular-nums">
              {insights.ownerWorkload.map((row) => {
                const pct = Math.min(100, Math.round((row.activePoints / 20) * 100));
                return (
                  <div key={row.owner} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[var(--velum-ink)] flex items-center gap-1.5">
                        {row.owner}
                        {row.overloaded && (
                          <AlertTriangle className="w-3 h-3 text-[var(--studio-trace)]" aria-label="Overloaded" />
                        )}
                      </span>
                      <span
                        className={`tabular-nums text-[11px] ${
                          row.overloaded
                            ? 'text-[var(--studio-trace)] font-semibold'
                            : 'text-[var(--velum-ink-muted)]'
                        }`}
                      >
                        {row.activePoints} pts active
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[var(--velum-surface-muted)] overflow-hidden">
                      <div
                        style={{ width: `${pct}%` }}
                        className={`h-full rounded-full ${
                          row.overloaded ? 'bg-[var(--studio-trace)]' : 'bg-[var(--studio-frame)]'
                        }`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Status Cycle Time Breakdown */}
          <div className="lg:col-span-3 bg-[var(--velum-surface)] border border-[var(--velum-border)] rounded-[8px] p-4">
            <div className="flex items-center gap-2 mb-3">
              <Clock className="w-4 h-4 text-[var(--studio-flow)]" />
              <h3 className="text-[13.5px] font-semibold text-[var(--velum-ink)]">
                Cycle Time by Stage
              </h3>
            </div>
            <div className="space-y-3 tabular-nums">
              {insights.cycleTimeDaysByStatus.map((row) => {
                const st = row.status.toLowerCase();
                const stageColor =
                  st.includes('ship') || st.includes('done')
                    ? 'var(--studio-plan)'
                    : st.includes('review')
                      ? 'var(--studio-frame)'
                      : st.includes('progress') || st.includes('build') || st.includes('active')
                        ? 'var(--studio-schema)'
                        : 'var(--studio-trace)';
                return (
                  <div
                    key={row.status}
                    className="flex items-center justify-between py-1.5 border-b border-[var(--velum-border)] last:border-b-0"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: stageColor }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-[var(--velum-ink)] truncate">
                          {row.label}
                        </div>
                        <div className="text-[11px] text-[var(--velum-ink-muted)]">
                          {row.count} active item{row.count === 1 ? '' : 's'}
                        </div>
                      </div>
                    </div>
                    <div
                      className="tabular-nums text-xs font-semibold px-1.5 py-0.5 rounded-[5px] bg-[var(--velum-surface-subtle)] border border-[var(--velum-border)]"
                      style={{ color: stageColor }}
                    >
                      {row.avgDays.toFixed(1)}d
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Row 3: Capacity Allocation & What-If Slippage Simulator */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div
            data-testid="insights-capacity-allocation"
            className="lg:col-span-5 bg-[var(--velum-surface)] border border-[var(--velum-border)] rounded-[8px] p-4 space-y-3"
          >
            <div>
              <h3 className="text-[13.5px] font-semibold text-[var(--velum-ink)]">
                Capacity Allocation Mix
              </h3>
              <p className="text-[11px] text-[var(--velum-ink-muted)]">
                Active story points grouped by investment category
              </p>
            </div>
            <div className="h-2.5 rounded-full overflow-hidden flex bg-[var(--velum-surface-muted)]">
              {allocation.map((bucket) => {
                if (bucket.pct === 0) return null;
                const colorClass =
                  bucket.id === 'features'
                    ? 'bg-[var(--studio-schema)]'
                    : bucket.id === 'security'
                    ? 'bg-[var(--studio-plan)]'
                    : bucket.id === 'escalations'
                    ? 'bg-[var(--studio-trace)]'
                    : 'bg-[var(--studio-huddle)]';
                return (
                  <div
                    key={bucket.id}
                    className={colorClass}
                    style={{ width: `${bucket.pct}%` }}
                    title={`${bucket.label}: ${bucket.points} pts (${bucket.pct}%)`}
                  />
                );
              })}
            </div>
            <div className="grid grid-cols-2 gap-2.5 tabular-nums">
              {allocation.map((bucket) => {
                const dotClass =
                  bucket.id === 'features'
                    ? 'bg-[var(--studio-schema)]'
                    : bucket.id === 'security'
                    ? 'bg-[var(--studio-plan)]'
                    : bucket.id === 'escalations'
                    ? 'bg-[var(--studio-trace)]'
                    : 'bg-[var(--studio-huddle)]';
                return (
                  <div
                    key={bucket.id}
                    className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/50 px-3 py-2 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${dotClass}`} />
                      <div className="min-w-0">
                        <div className="text-[11.5px] font-medium truncate">{bucket.label}</div>
                        <div className="text-[11px] text-[var(--velum-ink-muted)]">
                          {bucket.count} item{bucket.count === 1 ? '' : 's'} · {bucket.points}p
                        </div>
                      </div>
                    </div>
                    <span className="tabular-nums text-xs font-semibold shrink-0">{bucket.pct}%</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div
            data-testid="insights-what-if-simulator"
            className="lg:col-span-7 bg-[var(--velum-surface)] border border-[var(--velum-border)] rounded-[8px] p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[13.5px] font-semibold text-[var(--velum-ink)]">
                  What-If Slippage Simulator
                </h3>
                <p className="text-[11px] text-[var(--velum-ink-muted)]">
                  Preview downstream blockers &amp; milestones affected if an active item slips.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Select
                  compact
                  ariaLabel="Select item to simulate slip"
                  value={effectiveSimId}
                  onChange={(val) => setSimItemId(val)}
                  options={activeItemsList.map((it) => ({
                    value: it.id,
                    label: `${it.key} · ${it.title.slice(0, 28)}`,
                  }))}
                  className="max-w-[220px] min-w-[160px]"
                />
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4].map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => setSimSlipWeeks(w)}
                      className={`px-2 py-1 rounded-[6px] text-[11px] font-medium tabular-nums border cursor-pointer transition-colors ${
                        simSlipWeeks === w
                          ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] border-[var(--velum-accent-brand)]/40 font-semibold'
                          : 'border-[var(--velum-border)] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                      }`}
                    >
                      +{w}w
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {slipResult && slipResult.impacted.length === 0 ? (
              <div className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/40 px-3 py-3 text-xs text-[var(--velum-pine)]">
                No downstream dependents would slip if this item moves by +{simSlipWeeks}w.
              </div>
            ) : slipResult ? (
              <div className="space-y-2">
                <div className="flex items-center gap-3 text-[11px] tabular-nums text-[var(--velum-ink-muted)]">
                  <span>
                    <strong className="text-[var(--velum-ink)]">{slipResult.impacted.length}</strong> downstream impacted
                  </span>
                  <span>
                    Max slip: <strong className="text-[var(--velum-brass)]">+{slipResult.maxSlipWeeks}w</strong>
                  </span>
                  {slipResult.impactedMilestoneCount > 0 && (
                    <span className="text-[var(--velum-danger)] font-semibold">
                      ◆ {slipResult.impactedMilestoneCount} milestone{slipResult.impactedMilestoneCount === 1 ? '' : 's'} at risk
                    </span>
                  )}
                </div>
                <div className="max-h-36 overflow-y-auto divide-y divide-[var(--velum-border)] rounded-[8px] border border-[var(--velum-border)]">
                  {slipResult.impacted.map((row) => (
                    <button
                      key={row.itemId}
                      type="button"
                      onClick={() => onSelectItem?.(row.itemId)}
                      className="w-full px-3 py-2 flex items-center justify-between gap-2 text-xs text-left hover:bg-[var(--velum-surface-muted)]/60 cursor-pointer"
                    >
                      <span className="truncate">
                        <span className="tabular-nums text-[11px] text-[var(--velum-ink-muted)] mr-1.5">
                          {row.kind === 'milestone' ? '◆ ' : ''}{row.key}
                        </span>
                        <span className="font-medium text-[var(--velum-ink)]">{row.title}</span>
                      </span>
                      <span className="text-[11px] shrink-0 tabular-nums text-[var(--velum-brass)] font-semibold">
                        {formatWeekLabel(row.oldStartWeek, planState.quarterStartIso)} → {formatWeekLabel(row.newStartWeek, planState.quarterStartIso)} (+{row.slipWeeks}w)
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
};
