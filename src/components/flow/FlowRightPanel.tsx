import React, { useEffect, useRef, useState } from 'react';
import {
  BPMN_NODE_PALETTE,
  BpmnNodeType,
  DEFAULT_MONTE_CARLO_CONFIG,
  FlowAiExecutionMode,
  FlowEdge,
  FlowLintReport,
  FlowMonteCarloConfig,
  FlowMonteCarloSummary,
  FlowNode,
  FlowRegulationTag,
  FlowRiskLevel,
  FlowSimulationResult,
  FlowState,
  isCrossPoolEdge,
  isEventType,
  isGatewayType,
  normalizeGatewayProbabilities,
} from '../../utils/flowEngine';
import { IconCheck, IconClose, IconPlay, IconSpark, IconTrash } from '../icons/VelumIcons';
import { SceneDocument } from '../../types/excalidraw';

interface FlowRightPanelProps {
  state: FlowState;
  lint: FlowLintReport;
  simulation: FlowSimulationResult;
  monteCarlo: FlowMonteCarloSummary;
  flowBoards: SceneDocument[];
  activeSimStepIdx: number;
  isSimPlaying: boolean;
  simSpeedMs?: number;
  onChangeSimSpeed?: (ms: number) => void;
  simRunTrigger?: number;
  gatewayChoices: Record<string, string>;
  selectedNode: FlowNode | null;
  onSelectNode: (nodeId: string) => void;
  onClose?: () => void;
  onUpdateState: (next: FlowState) => void;
  onUpdateNode: (nodeId: string, patch: Partial<FlowNode>) => void;
  onDeleteNode: (nodeId: string) => void;
  onUpdateEdge: (edgeId: string, patch: Partial<FlowEdge>) => void;
  onDeleteEdge: (edgeId: string) => void;
  onAutoFixLint: () => void;
  canUndoAutoFix?: boolean;
  onUndoAutoFix?: () => void;
  onValidateSyntax?: () => void;
  onSimTogglePlay: () => void;
  onSimStep: (delta: number) => void;
  onSimReset: () => void;
  onSetGatewayChoice: (gatewayNodeId: string, edgeId: string) => void;
  onCaptureMonteCarloBaseline: () => void;
  onClearMonteCarloBaseline: () => void;
  onOpenDmnTab: () => void;
  onDrillSubProcess?: (sceneId: string) => void;
  aiStepLoading?: boolean;
  onRunStepAiAction?: (prompt: string) => void;
  onShowToast: (msg: string) => void;
}

export function FlowRightPanel({
  state,
  lint,
  simulation,
  monteCarlo,
  flowBoards,
  activeSimStepIdx,
  isSimPlaying,
  simSpeedMs = 950,
  onChangeSimSpeed,
  simRunTrigger = 0,
  gatewayChoices,
  selectedNode,
  onSelectNode,
  onClose,
  onUpdateState,
  onUpdateNode,
  onDeleteNode,
  onUpdateEdge,
  onDeleteEdge,
  onAutoFixLint,
  canUndoAutoFix,
  onUndoAutoFix,
  onValidateSyntax,
  onSimTogglePlay,
  onSimStep,
  onSimReset,
  onSetGatewayChoice,
  onCaptureMonteCarloBaseline,
  onClearMonteCarloBaseline,
  onOpenDmnTab,
  onDrillSubProcess,
  aiStepLoading = false,
  onRunStepAiAction,
  onShowToast,
}: FlowRightPanelProps) {
  const [simSubTab, setSimSubTab] = useState<'token' | 'montecarlo'>('token');
  const guideImgRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (simRunTrigger > 0) {
      setSimSubTab('token');
    }
  }, [simRunTrigger]);

  // =========================================================================
  // LINT & AUDIT MODE PANEL
  // =========================================================================
  if (state.mode === 'lint') {
    return (
      <aside
        data-testid="flow-lint-panel"
        aria-label="Process Lint & Audit Panel"
        className="w-full lg:w-[292px] 2xl:w-[332px] shrink-0 border-l border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink)] flex flex-col overflow-hidden"
      >
        <div className="px-4 py-3 border-b border-[var(--velum-border)] flex items-center justify-between">
          <span className="font-mono text-[11px] uppercase tracking-[0.06em] font-semibold">
            BPMN Linter &amp; Audit
          </span>
          <span
            data-testid="flow-health-score"
            className={`font-mono text-[12px] font-bold tabular-nums ${
              lint.healthScore === 100
                ? 'text-[var(--velum-pine)]'
                : 'text-[var(--velum-brass)]'
            }`}
          >
            {lint.healthScore}/100
          </span>
        </div>

        <div className="flex-1 overflow-y-auto velum-thin-scroll p-4 space-y-4 text-[12.5px]">
          <div className="rounded-[8px] border border-[var(--velum-border)] p-3.5 bg-[var(--velum-surface-muted)] space-y-2.5">
            <div className="flex items-center justify-between font-mono text-[11px] tabular-nums text-[var(--velum-ink-secondary)]">
              <span>{lint.errorCount} Errors</span>
              <span>{lint.warningCount} Warnings</span>
            </div>
            <div className="flex items-center gap-1.5">
              {onValidateSyntax && (
                <button
                  type="button"
                  data-testid="flow-lint-validate-btn"
                  onClick={onValidateSyntax}
                  className="calque-btn-secondary flex-1 justify-center"
                >
                  Validate Syntax
                </button>
              )}
              {lint.issues.length > 0 && (
                <button
                  type="button"
                  data-testid="flow-lint-autofix-btn"
                  onClick={onAutoFixLint}
                  className="calque-btn-primary flex-1 justify-center"
                >
                  Auto-Fix Issues
                </button>
              )}
              {canUndoAutoFix && onUndoAutoFix && (
                <button
                  type="button"
                  data-testid="flow-lint-undo-autofix-btn"
                  onClick={onUndoAutoFix}
                  className="calque-btn-secondary !px-2.5 shrink-0"
                >
                  Undo Fix
                </button>
              )}
            </div>
            {lint.issues.length === 0 && (
              <div
                data-testid="flow-lint-clean"
                className="flex items-center gap-2 text-[var(--velum-pine)] font-medium text-[12px]"
              >
                <IconCheck size={14} />
                <span>All BPMN 2.0 checks passed</span>
              </div>
            )}
          </div>

          <div className="space-y-2">
            {lint.issues.map((issue) => (
              <div
                key={issue.id}
                className={`rounded-[8px] border p-3 space-y-1.5 ${
                  issue.severity === 'error'
                    ? 'border-[var(--velum-danger)]/40 bg-[var(--velum-danger)]/10'
                    : 'border-[var(--velum-brass)]/40 bg-[var(--velum-brass)]/10'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase font-bold">
                    {issue.severity} · {issue.code}
                  </span>
                  {issue.nodeId && (
                    <button
                      type="button"
                      onClick={() => onSelectNode(issue.nodeId!)}
                      className="font-mono text-[10.5px] text-[var(--velum-accent-ink)] underline cursor-pointer"
                    >
                      Focus Node
                    </button>
                  )}
                </div>
                <p className="font-medium leading-snug">{issue.message}</p>
                <p className="text-[11.5px] text-[var(--velum-ink-secondary)]">{issue.fixHint}</p>
              </div>
            ))}
          </div>
        </div>
      </aside>
    );
  }

  // =========================================================================
  // SIMULATE MODE PANEL (TOKEN STEP-THROUGH + 1,000-TRIAL MONTE CARLO)
  // =========================================================================
  if (state.mode === 'simulate') {
    const gateways = state.nodes.filter(
      (n) => n.type === 'xor_gateway' || n.type === 'or_gateway' || n.type === 'event_gateway'
    );
    const bottleneckNode = simulation.bottleneckNodeId
      ? state.nodes.find((n) => n.id === simulation.bottleneckNodeId)
      : null;

    const mcCfg: FlowMonteCarloConfig = state.monteCarloConfig || DEFAULT_MONTE_CARLO_CONFIG;
    const baseline = state.monteCarloBaseline || null;
    const maxHistCount = Math.max(1, ...monteCarlo.histogram.map((b) => b.count));

    const updateMcCfg = (patch: Partial<FlowMonteCarloConfig>) => {
      onUpdateState({
        ...state,
        monteCarloConfig: { ...mcCfg, ...patch },
      });
    };

    return (
      <aside
        data-testid="flow-sim-panel"
        aria-label="Process Simulator Panel"
        className="w-full lg:w-[340px] shrink-0 border-l border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink)] flex flex-col overflow-hidden"
      >
        <div className="px-4 py-2.5 border-b border-[var(--velum-border)] flex items-center justify-between gap-2">
          <div className="calque-segment-track flex-1 flex">
            <button
              type="button"
              data-testid="flow-sim-subtab-montecarlo"
              data-active={simSubTab === 'montecarlo' ? 'true' : 'false'}
              onClick={() => setSimSubTab('montecarlo')}
              className="calque-segment-btn flex-1 justify-center"
            >
              Monte Carlo ({mcCfg.trials})
            </button>
            <button
              type="button"
              data-testid="flow-sim-subtab-token"
              data-active={simSubTab === 'token' ? 'true' : 'false'}
              onClick={() => setSimSubTab('token')}
              className="calque-segment-btn flex-1 justify-center"
            >
              Token Flow
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto velum-thin-scroll p-4 space-y-4 text-[12.5px]">
          {simSubTab === 'montecarlo' ? (
            <div data-testid="flow-montecarlo-panel" className="space-y-4">
              {/* What-If Arrival & SLA Controls */}
              <div className="grid grid-cols-2 gap-2 font-mono">
                <label className="block space-y-1">
                  <span className="text-[10px] uppercase text-[var(--velum-ink-muted)]">Arrivals / Hr</span>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    data-testid="flow-mc-arrival-input"
                    value={mcCfg.arrivalRatePerHour}
                    onChange={(e) =>
                      updateMcCfg({
                        arrivalRatePerHour: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className="w-full rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] px-2.5 py-1 text-[12px] tabular-nums focus:border-[var(--velum-accent-brand)] focus:outline-none"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[10px] uppercase text-[var(--velum-ink-muted)]">SLA Target (min)</span>
                  <input
                    type="number"
                    min={10}
                    max={2000}
                    value={mcCfg.slaTargetMinutes}
                    onChange={(e) =>
                      updateMcCfg({
                        slaTargetMinutes: Math.max(10, Number(e.target.value) || 120),
                      })
                    }
                    className="w-full rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] px-2.5 py-1 text-[12px] tabular-nums focus:border-[var(--velum-accent-brand)] focus:outline-none"
                  />
                </label>
              </div>

              {/* P50 / P90 / P99 Lead Time Grid */}
              <div className="grid grid-cols-3 gap-2 font-mono text-center tabular-nums">
                <div className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] p-2.5">
                  <div className="text-[15px] font-bold">{monteCarlo.p50Minutes}m</div>
                  <div className="text-[9.5px] uppercase text-[var(--velum-ink-muted)] mt-0.5">P50 Median</div>
                </div>
                <div className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] p-2.5">
                  <div className="text-[15px] font-bold">{monteCarlo.p90Minutes}m</div>
                  <div className="text-[9.5px] uppercase text-[var(--velum-ink-muted)] mt-0.5">P90 Tail</div>
                </div>
                <div className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] p-2.5">
                  <div className="text-[15px] font-bold">{monteCarlo.p99Minutes}m</div>
                  <div className="text-[9.5px] uppercase text-[var(--velum-ink-muted)] mt-0.5">P99 Worst</div>
                </div>
              </div>

              {/* SLA Pass %, Throughput & Flow Efficiency */}
              <div className="rounded-[8px] border border-[var(--velum-border)] p-3 space-y-2 font-mono text-[11.5px] tabular-nums">
                <div className="flex justify-between">
                  <span className="text-[var(--velum-ink-secondary)]">SLA Pass Rate (&le;{mcCfg.slaTargetMinutes}m)</span>
                  <span
                    className={`font-bold ${
                      monteCarlo.slaPassPct >= 85
                        ? 'text-[var(--velum-pine)]'
                        : monteCarlo.slaPassPct >= 60
                        ? 'text-[var(--velum-brass)]'
                        : 'text-[var(--velum-danger)]'
                    }`}
                  >
                    {monteCarlo.slaPassPct}%
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--velum-ink-secondary)]">Flow Efficiency (Touch/Lead)</span>
                  <span className="font-bold">
                    {monteCarlo.flowEfficiencyPct}% ({monteCarlo.activeTouchMinutes}m /{' '}
                    {monteCarlo.queueWaitMinutes}m wait)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--velum-ink-secondary)]">Effective Throughput</span>
                  <span className="font-bold">{monteCarlo.throughputPerHour} cases/hr</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--velum-ink-secondary)]">Mean Cost per Case</span>
                  <span className="font-bold">${monteCarlo.avgCost}</span>
                </div>
              </div>

              {/* Lead-Time Distribution SVG Histogram */}
              <div className="space-y-1.5">
                <div className="font-mono text-[10px] uppercase text-[var(--velum-ink-muted)]">
                  Lead-Time Distribution ({monteCarlo.trials} Trials)
                </div>
                <div className="rounded-[8px] border border-[var(--velum-border)] p-3 bg-[var(--velum-surface)]">
                  <svg viewBox="0 0 280 78" className="w-full h-20" aria-label="Monte Carlo histogram">
                    {monteCarlo.histogram.map((bucket, idx) => {
                      const barW = 28;
                      const gap = 6;
                      const x = idx * (barW + gap) + 4;
                      const h = Math.max(3, Math.round((bucket.count / maxHistCount) * 52));
                      const y = 58 - h;
                      const isOverSla = bucket.minMinutes >= mcCfg.slaTargetMinutes;
                      return (
                        <g key={bucket.label}>
                          <rect
                            x={x}
                            y={y}
                            width={barW}
                            height={h}
                            rx={3}
                            fill={isOverSla ? 'var(--velum-danger)' : 'var(--velum-ink)'}
                          />
                          <text
                            x={x + barW / 2}
                            y={72}
                            textAnchor="middle"
                            fontSize="7.5"
                            fontFamily="monospace"
                            fill="var(--velum-ink-muted)"
                          >
                            {bucket.minMinutes}m
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              </div>

              {/* As-Is vs To-Be Scenario Diff */}
              <div className="space-y-2 pt-2 border-t border-[var(--velum-border)]">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase text-[var(--velum-ink-muted)]">
                    As-Is vs. To-Be Compare
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      data-testid="flow-mc-capture-baseline-btn"
                      onClick={onCaptureMonteCarloBaseline}
                      className="text-[11px] font-medium text-[var(--velum-accent-ink)] underline cursor-pointer"
                    >
                      {baseline ? 'Refresh As-Is' : 'Capture As-Is'}
                    </button>
                    {baseline && (
                      <button
                        type="button"
                        onClick={onClearMonteCarloBaseline}
                        className="text-[11px] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                {baseline ? (
                  <div
                    data-testid="flow-mc-diff-card"
                    className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] p-3 space-y-1.5 font-mono text-[11px] tabular-nums"
                  >
                    <div className="text-[10px] text-[var(--velum-ink-muted)]">
                      Baseline: {baseline.label} ({baseline.capturedAt})
                    </div>
                    {[
                      {
                        label: 'P50 Lead',
                        before: `${baseline.summary.p50Minutes}m`,
                        after: `${monteCarlo.p50Minutes}m`,
                        delta: monteCarlo.p50Minutes - baseline.summary.p50Minutes,
                        unit: 'm',
                        lowerBetter: true,
                      },
                      {
                        label: 'P90 Tail',
                        before: `${baseline.summary.p90Minutes}m`,
                        after: `${monteCarlo.p90Minutes}m`,
                        delta: monteCarlo.p90Minutes - baseline.summary.p90Minutes,
                        unit: 'm',
                        lowerBetter: true,
                      },
                      {
                        label: 'SLA Pass',
                        before: `${baseline.summary.slaPassPct}%`,
                        after: `${monteCarlo.slaPassPct}%`,
                        delta: monteCarlo.slaPassPct - baseline.summary.slaPassPct,
                        unit: '%',
                        lowerBetter: false,
                      },
                      {
                        label: 'Avg Cost',
                        before: `$${baseline.summary.avgCost}`,
                        after: `$${monteCarlo.avgCost}`,
                        delta: monteCarlo.avgCost - baseline.summary.avgCost,
                        unit: '$',
                        lowerBetter: true,
                      },
                    ].map((row) => {
                      const improved = row.lowerBetter ? row.delta < 0 : row.delta > 0;
                      const worsened = row.lowerBetter ? row.delta > 0 : row.delta < 0;
                      const sign = row.delta > 0 ? `+${row.delta}` : `${row.delta}`;
                      return (
                        <div key={row.label} className="flex items-center justify-between">
                          <span>{row.label}</span>
                          <span>
                            {row.before} → <strong>{row.after}</strong>{' '}
                            <span
                              className={
                                improved
                                  ? 'text-[var(--velum-pine)] font-bold'
                                  : worsened
                                  ? 'text-[var(--velum-danger)] font-bold'
                                  : 'text-[var(--velum-ink-muted)]'
                              }
                            >
                              ({row.delta === 0 ? '0' : `${sign}${row.unit}`})
                            </span>
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-[11.5px] text-[var(--velum-ink-muted)]">
                    Capture an <strong>As-Is</strong> snapshot, then tweak lane staffing or automate steps to see live To-Be deltas.
                  </p>
                )}
              </div>
            </div>
          ) : (
            <>
              {/* Playback Controls + Speed Selector */}
              <div className="space-y-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onSimTogglePlay}
                    data-testid="flow-sim-play-toggle"
                    className="calque-btn-primary flex-1 justify-center"
                  >
                    <IconPlay size={12} />
                    <span>{isSimPlaying ? 'Pause' : 'Play'}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="flow-sim-step-prev"
                    onClick={() => onSimStep(-1)}
                    disabled={activeSimStepIdx <= 0}
                    className="calque-btn-secondary !px-2.5 disabled:opacity-40"
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    onClick={() => onSimStep(1)}
                    data-testid="flow-sim-step-next"
                    disabled={activeSimStepIdx >= simulation.steps.length - 1}
                    className="calque-btn-secondary !px-2.5 disabled:opacity-40"
                  >
                    Step →
                  </button>
                  <button
                    type="button"
                    onClick={onSimReset}
                    className="calque-btn-secondary !px-2.5"
                  >
                    Reset
                  </button>
                </div>

                {onChangeSimSpeed && (
                  <div className="flex items-center justify-between gap-2 font-mono text-[10.5px]">
                    <span className="uppercase text-[var(--velum-ink-muted)]">Replay Speed</span>
                    <div className="calque-segment-track flex items-center">
                      {[
                        { label: 'Slow', ms: 1600 },
                        { label: '1x', ms: 950 },
                        { label: '2x', ms: 450 },
                      ].map((sp) => (
                        <button
                          key={sp.label}
                          type="button"
                          data-testid={`flow-sim-speed-${sp.label}`}
                          data-active={simSpeedMs === sp.ms ? 'true' : 'false'}
                          onClick={() => onChangeSimSpeed(sp.ms)}
                          className="calque-segment-btn !h-5 !px-2 !text-[10.5px]"
                        >
                          {sp.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* KPI Summary Grid */}
              <div
                data-testid="flow-sim-metrics"
                className="grid grid-cols-3 gap-2 font-mono text-center tabular-nums"
              >
                <div className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] p-2.5">
                  <div className="text-[15px] font-bold">{simulation.totalDurationMinutes}m</div>
                  <div className="text-[9.5px] uppercase text-[var(--velum-ink-muted)] mt-0.5">Cycle Time</div>
                </div>
                <div className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] p-2.5">
                  <div className="text-[15px] font-bold">${simulation.totalCost}</div>
                  <div className="text-[9.5px] uppercase text-[var(--velum-ink-muted)] mt-0.5">Run Cost</div>
                </div>
                <div className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] p-2.5">
                  <div className="text-[15px] font-bold">{simulation.automationPct}%</div>
                  <div className="text-[9.5px] uppercase text-[var(--velum-ink-muted)] mt-0.5">Automated</div>
                </div>
              </div>

              {bottleneckNode && (
                <div
                  data-testid="flow-sim-bottleneck"
                  className="rounded-[8px] border border-[var(--velum-danger)]/40 bg-[var(--velum-danger)]/10 p-3 space-y-1"
                >
                  <div className="font-mono text-[10px] uppercase font-bold text-[var(--velum-danger)]">
                    Primary Bottleneck
                  </div>
                  <div className="font-semibold">
                    {bottleneckNode.label} ({simulation.bottleneckMinutes} min)
                  </div>
                </div>
              )}

              {gateways.length > 0 && (
                <div className="space-y-2">
                  <div className="font-mono text-[10px] uppercase text-[var(--velum-ink-muted)]">
                    Simulate Gateway Scenario
                  </div>
                  {gateways.map((gw) => {
                    const outs = state.edges.filter((e) => e.sourceId === gw.id);
                    const selectedEdgeId =
                      gatewayChoices[gw.id] ||
                      [...outs].sort((a, b) => b.probabilityPct - a.probabilityPct)[0]?.id ||
                      '';
                    return (
                      <label key={gw.id} className="block space-y-1">
                        <span className="text-[11.5px] font-medium">{gw.label}</span>
                        <select
                          data-testid={`flow-sim-gw-${gw.id}`}
                          value={selectedEdgeId}
                          onChange={(e) => onSetGatewayChoice(gw.id, e.target.value)}
                          className="w-full rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] px-2.5 py-1.5 text-[12px] focus:border-[var(--velum-accent-brand)] focus:outline-none"
                        >
                          {outs.map((edge) => {
                            const target = state.nodes.find((n) => n.id === edge.targetId);
                            return (
                              <option key={edge.id} value={edge.id}>
                                {edge.conditionLabel || target?.label} ({edge.probabilityPct}%)
                              </option>
                            );
                          })}
                        </select>
                      </label>
                    );
                  })}
                </div>
              )}

              <div className="space-y-1.5">
                <div className="font-mono text-[10px] uppercase text-[var(--velum-ink-muted)]">Execution Trace</div>
                <div className="space-y-1">
                  {simulation.steps.map((step, idx) => {
                    const isActive = idx === activeSimStepIdx;
                    return (
                      <button
                        key={`${step.nodeId}-${idx}`}
                        type="button"
                        onClick={() => onSelectNode(step.nodeId)}
                        className={`w-full text-left px-2.5 py-2 rounded-[6px] border text-[11.5px] flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                          isActive
                            ? 'border-[var(--velum-accent-brand)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)] font-semibold'
                            : 'border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="truncate">
                            {step.stepIndex}. {step.label}
                          </div>
                          <div className="font-mono text-[10px] opacity-70 truncate">
                            {step.laneName}
                          </div>
                        </div>
                        <span className="font-mono text-[10.5px] shrink-0 tabular-nums">
                          +{step.durationMinutes}m
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      </aside>
    );
  }

  // =========================================================================
  // MODEL MODE PANEL (SELECTED BPMN NODE EDITOR)
  // =========================================================================
  const outgoingEdges = selectedNode
    ? state.edges.filter((e) => e.sourceId === selectedNode.id)
    : [];
  const isPublishedLocked = state.approvalState?.stage === 'published';

  const handleGuideImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedNode) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateNode(selectedNode.id, { stepGuideImageUrl: reader.result });
        onShowToast('Attached screenshot to SOP step');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <aside
      data-testid="flow-model-inspector"
      aria-label="BPMN Step Inspector"
      className="w-full lg:w-[292px] 2xl:w-[332px] shrink-0 border-l border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink)] flex flex-col overflow-hidden velum-animate-in"
    >
      <div className="px-4 py-2.5 border-b border-[var(--velum-border)] flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] uppercase tracking-[0.06em] font-semibold truncate">
          {selectedNode ? `Step · ${selectedNode.type.replace(/_/g, ' ')}` : 'BPMN Step Inspector'}
        </span>
        <div className="flex items-center gap-1 shrink-0">
          {selectedNode && !isPublishedLocked && (
            <button
              type="button"
              onClick={() => onDeleteNode(selectedNode.id)}
              aria-label="Delete step"
              className="calque-icon-btn !text-[var(--velum-danger)]"
            >
              <IconTrash size={14} />
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close step inspector"
              className="calque-icon-btn"
            >
              <IconClose size={14} />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto velum-thin-scroll p-4 space-y-4 text-[12.5px]">
        {isPublishedLocked && (
          <div className="rounded-[8px] border border-[var(--velum-pine)]/40 bg-[var(--velum-pine)]/10 px-3 py-2 text-[11.5px]">
            Published SOP is locked. Switch stage back to <strong>Draft</strong> in Approvals to edit.
          </div>
        )}

        {selectedNode ? (
          <>
            <label className="block space-y-1">
              <span className="font-mono text-[10px] uppercase text-[var(--velum-ink-muted)]">Step Name</span>
              <input
                type="text"
                disabled={isPublishedLocked}
                data-testid="flow-node-label-input"
                value={selectedNode.label}
                onChange={(e) => onUpdateNode(selectedNode.id, { label: e.target.value })}
                className="w-full rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] px-2.5 py-1.5 text-[13px] font-medium disabled:opacity-60 focus:border-[var(--velum-accent-brand)] focus:outline-none"
              />
            </label>

            <label className="block space-y-1">
              <span className="font-mono text-[10px] uppercase text-[var(--velum-ink-muted)]">SOP Instructions</span>
              <textarea
                rows={2}
                disabled={isPublishedLocked}
                value={selectedNode.description}
                onChange={(e) => onUpdateNode(selectedNode.id, { description: e.target.value })}
                className="w-full rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] px-2.5 py-1.5 text-[12px] disabled:opacity-60 focus:border-[var(--velum-accent-brand)] focus:outline-none"
              />
            </label>

            {!isPublishedLocked && onRunStepAiAction && (
              <div
                data-testid="flow-step-ai-actions"
                className="rounded-[8px] border border-[var(--velum-accent-brand)]/30 bg-[var(--velum-accent-soft)]/35 p-2.5 space-y-2"
              >
                <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-[var(--velum-accent-ink)]">
                  <IconSpark size={12} className="text-[var(--velum-accent-brand)] shrink-0" />
                  <span>AI Step Actions</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    disabled={aiStepLoading}
                    onClick={() =>
                      onRunStepAiAction(
                        `Convert "${selectedNode.label}" into an AI-assisted step (set aiConfig.mode="autonomous" or "copilot", lower durationMinutes and costAmount realistically, keep compliance guardrails).`
                      )
                    }
                    className="h-7 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent-brand)]/50 text-[11px] font-medium cursor-pointer disabled:opacity-50"
                  >
                    Automate w/ AI
                  </button>
                  <button
                    type="button"
                    disabled={aiStepLoading}
                    onClick={() =>
                      onRunStepAiAction(
                        `Attach a boundary SLA timer and escalation/error fallback path to "${selectedNode.label}" with realistic slaMinutes.`
                      )
                    }
                    className="h-7 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent-brand)]/50 text-[11px] font-medium cursor-pointer disabled:opacity-50"
                  >
                    Add SLA Guard
                  </button>
                  <button
                    type="button"
                    disabled={aiStepLoading}
                    onClick={() =>
                      onRunStepAiAction(
                        `Split "${selectedNode.label}" into 2 clearer sequential steps preserving incoming/outgoing edges and total SLA budget.`
                      )
                    }
                    className="h-7 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent-brand)]/50 text-[11px] font-medium cursor-pointer disabled:opacity-50"
                  >
                    Split Steps
                  </button>
                  <button
                    type="button"
                    disabled={aiStepLoading}
                    onClick={() =>
                      onRunStepAiAction(
                        `Draft clear SOP instructions, stepGuideCaption, compliance controlId/auditEvidence, and webhook/system details for "${selectedNode.label}".`
                      )
                    }
                    className="h-7 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent-brand)]/50 text-[11px] font-medium cursor-pointer disabled:opacity-50"
                  >
                    Draft SOP &amp; Hook
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="font-mono text-[10px] uppercase text-[var(--velum-ink-muted)]">BPMN Type</span>
                <select
                  disabled={isPublishedLocked}
                  value={selectedNode.type}
                  onChange={(e) => {
                    const nextType = e.target.value as BpmnNodeType;
                    const palette = BPMN_NODE_PALETTE.find((p) => p.type === nextType);
                    onUpdateNode(selectedNode.id, {
                      type: nextType,
                      ...(palette ? { automated: palette.automated } : {}),
                    });
                  }}
                  className="w-full rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] px-2 py-1.5 text-[12px] focus:border-[var(--velum-accent-brand)] focus:outline-none"
                >
                  {BPMN_NODE_PALETTE.map((item) => (
                    <option key={item.type} value={item.type}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="font-mono text-[10px] uppercase text-[var(--velum-ink-muted)]">Actor Swimlane</span>
                <select
                  disabled={isPublishedLocked}
                  value={selectedNode.laneId}
                  onChange={(e) => onUpdateNode(selectedNode.id, { laneId: e.target.value })}
                  className="w-full rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] px-2 py-1.5 text-[12px] focus:border-[var(--velum-accent-brand)] focus:outline-none"
                >
                  {state.lanes.map((lane) => (
                    <option key={lane.id} value={lane.id}>
                      {lane.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-3 gap-2 font-mono">
              <label className="block space-y-1">
                <span className="text-[9.5px] uppercase text-[var(--velum-ink-muted)]">Avg (m)</span>
                <input
                  type="number"
                  min={0}
                  disabled={isPublishedLocked}
                  value={selectedNode.durationMinutes}
                  onChange={(e) =>
                    onUpdateNode(selectedNode.id, {
                      durationMinutes: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="w-full rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] px-2 py-1 text-[12px] tabular-nums focus:border-[var(--velum-accent-brand)] focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[9.5px] uppercase text-[var(--velum-ink-muted)]">Max (m)</span>
                <input
                  type="number"
                  min={0}
                  disabled={isPublishedLocked}
                  value={selectedNode.maxDurationMinutes ?? Math.round(selectedNode.durationMinutes * 1.6)}
                  onChange={(e) =>
                    onUpdateNode(selectedNode.id, {
                      maxDurationMinutes: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="w-full rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] px-2 py-1 text-[12px] tabular-nums focus:border-[var(--velum-accent-brand)] focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[9.5px] uppercase text-[var(--velum-ink-muted)]">Cost ($)</span>
                <input
                  type="number"
                  min={0}
                  disabled={isPublishedLocked}
                  value={selectedNode.costAmount}
                  onChange={(e) =>
                    onUpdateNode(selectedNode.id, {
                      costAmount: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="w-full rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] px-2 py-1 text-[12px] tabular-nums focus:border-[var(--velum-accent-brand)] focus:outline-none"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2 font-mono">
              <label className="block space-y-1">
                <span className="text-[9.5px] uppercase text-[var(--velum-ink-muted)]">SLA Target (m)</span>
                <input
                  type="number"
                  min={0}
                  disabled={isPublishedLocked}
                  value={selectedNode.slaMinutes ?? ''}
                  placeholder="Optional"
                  onChange={(e) =>
                    onUpdateNode(selectedNode.id, {
                      slaMinutes: e.target.value ? Math.max(1, Number(e.target.value)) : undefined,
                    })
                  }
                  className="w-full rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] px-2 py-1 text-[12px] tabular-nums focus:border-[var(--velum-accent-brand)] focus:outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[9.5px] uppercase text-[var(--velum-ink-muted)]">IT System</span>
                <input
                  type="text"
                  disabled={isPublishedLocked}
                  value={selectedNode.itSystem || ''}
                  placeholder="Stripe, Okta..."
                  onChange={(e) => onUpdateNode(selectedNode.id, { itSystem: e.target.value })}
                  className="w-full rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] px-2 py-1 text-[12px] font-sans focus:border-[var(--velum-accent-brand)] focus:outline-none"
                />
              </label>
            </div>

            <label className="flex items-center gap-2 text-[12px] cursor-pointer">
              <input
                type="checkbox"
                disabled={isPublishedLocked}
                checked={Boolean(selectedNode.automated)}
                onChange={(e) => onUpdateNode(selectedNode.id, { automated: e.target.checked })}
              />
              <span>Automated system execution (no human wait)</span>
            </label>

            {/* AI Execution Mode */}
            <div className="rounded-[8px] border border-[var(--velum-border)] p-2.5 space-y-2 bg-[var(--velum-surface-muted)]/60">
              <label className="block space-y-1">
                <span className="font-mono text-[10px] uppercase text-[var(--velum-ink-muted)]">
                  AI Execution Mode
                </span>
                <select
                  data-testid="flow-node-ai-mode"
                  disabled={isPublishedLocked}
                  value={selectedNode.aiConfig?.mode || 'off'}
                  onChange={(e) => {
                    const val = e.target.value as 'off' | FlowAiExecutionMode;
                    if (val === 'off') {
                      onUpdateNode(selectedNode.id, { aiConfig: undefined });
                    } else {
                      onUpdateNode(selectedNode.id, {
                        aiConfig: {
                          mode: val,
                          prompt: selectedNode.aiConfig?.prompt || '',
                          confidenceThresholdPct:
                            selectedNode.aiConfig?.confidenceThresholdPct ?? (val === 'autonomous' ? 88 : 75),
                          fallbackLabel:
                            selectedNode.aiConfig?.fallbackLabel ||
                            (val === 'human_gate' ? 'Final approval required' : 'Low confidence escalation'),
                        },
                        ...(val === 'autonomous' ? { automated: true } : {}),
                      });
                    }
                  }}
                  className="w-full rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] px-2 py-1 text-[12px] focus:border-[var(--velum-accent-brand)] focus:outline-none"
                >
                  <option value="off">Off (Standard BPMN Step)</option>
                  <option value="autonomous">Autonomous AI Agent</option>
                  <option value="copilot">AI Copilot (Draft + Human Review)</option>
                  <option value="human_gate">Human Approval Gate</option>
                </select>
              </label>
              {selectedNode.aiConfig && (
                <div className="space-y-2 pt-1">
                  <textarea
                    rows={2}
                    disabled={isPublishedLocked}
                    placeholder="Agent goal or review instruction..."
                    value={selectedNode.aiConfig.prompt || ''}
                    onChange={(e) =>
                      onUpdateNode(selectedNode.id, {
                        aiConfig: {
                          ...selectedNode.aiConfig!,
                          prompt: e.target.value,
                        },
                      })
                    }
                    className="w-full rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] px-2 py-1 text-[11.5px] focus:border-[var(--velum-accent-brand)] focus:outline-none"
                  />
                  <label className="flex items-center justify-between gap-2 text-[11px] font-mono text-[var(--velum-ink-muted)]">
                    <span>Confidence Threshold %</span>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      disabled={isPublishedLocked}
                      value={selectedNode.aiConfig.confidenceThresholdPct ?? 85}
                      onChange={(e) =>
                        onUpdateNode(selectedNode.id, {
                          aiConfig: {
                            ...selectedNode.aiConfig!,
                            confidenceThresholdPct: Math.min(
                              100,
                              Math.max(1, Number(e.target.value) || 85)
                            ),
                          },
                        })
                      }
                      className="w-16 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] px-2 py-0.5 text-[11px] text-[var(--velum-ink)] tabular-nums"
                    />
                  </label>
                </div>
              )}
            </div>

            {/* Boundary Event Host Docking Controls */}
            {(selectedNode.type === 'boundary_sla_event' || selectedNode.type === 'timer_event') && (
              <div className="rounded-[8px] border border-[var(--velum-border)] p-2.5 space-y-2 bg-[var(--velum-surface-muted)]/60">
                <span className="font-mono text-[10px] uppercase text-[var(--velum-ink-muted)]">
                  Boundary Host Task Docking
                </span>
                <select
                  data-testid="flow-boundary-host-select"
                  disabled={isPublishedLocked}
                  value={selectedNode.attachedToNodeId || ''}
                  onChange={(e) => {
                    const hostId = e.target.value || undefined;
                    const host = state.nodes.find((n) => n.id === hostId);
                    onUpdateNode(selectedNode.id, {
                      attachedToNodeId: hostId,
                      attachedOffsetPct: hostId ? selectedNode.attachedOffsetPct ?? 0.78 : undefined,
                      ...(host ? { laneId: host.laneId, x: Math.round(host.x + 128) } : {}),
                    });
                  }}
                  className="w-full rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] px-2 py-1 text-[12px]"
                >
                  <option value="">Standalone (Undocked)</option>
                  {state.nodes
                    .filter(
                      (n) => n.id !== selectedNode.id && !isEventType(n.type) && !isGatewayType(n.type)
                    )
                    .map((n) => (
                      <option key={n.id} value={n.id}>
                        Dock to: {n.label}
                      </option>
                    ))}
                </select>
                <label className="flex items-center gap-2 text-[11.5px] cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={isPublishedLocked}
                    checked={selectedNode.nonInterrupting !== false}
                    onChange={(e) =>
                      onUpdateNode(selectedNode.id, { nonInterrupting: e.target.checked })
                    }
                  />
                  <span>Non-interrupting (dashed boundary ring)</span>
                </label>
              </div>
            )}

            {/* DMN Link & Sub-Process Drill-down */}
            {(selectedNode.type === 'business_rule_task' ||
              selectedNode.type === 'xor_gateway' ||
              selectedNode.type === 'or_gateway') && (
              <div className="rounded-[8px] border border-[var(--velum-border)] p-2.5 space-y-2 bg-[var(--velum-surface-muted)]/60">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase text-[var(--velum-ink-muted)]">Linked DMN Table</span>
                  <button
                    type="button"
                    onClick={onOpenDmnTab}
                    className="text-[11px] font-medium text-[var(--velum-accent-ink)] underline cursor-pointer"
                  >
                    Open DMN Editor →
                  </button>
                </div>
                <select
                  value={selectedNode.dmnTableId || ''}
                  onChange={(e) =>
                    onUpdateNode(selectedNode.id, { dmnTableId: e.target.value || undefined })
                  }
                  className="w-full rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] px-2 py-1 text-[12px]"
                >
                  <option value="">None linked</option>
                  {(state.dmnTables || []).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.hitPolicy})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {selectedNode.type === 'call_subprocess' && (
              <div className="rounded-[8px] border border-[var(--velum-border)] p-2.5 space-y-2 bg-[var(--velum-surface-muted)]/60">
                <span className="font-mono text-[10px] uppercase text-[var(--velum-ink-muted)]">
                  Linked Child Process Board
                </span>
                <select
                  value={selectedNode.subProcessSceneId || ''}
                  onChange={(e) =>
                    onUpdateNode(selectedNode.id, {
                      subProcessSceneId: e.target.value || undefined,
                    })
                  }
                  className="w-full rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] px-2 py-1 text-[12px]"
                >
                  <option value="">Select Flow board…</option>
                  {flowBoards.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.title}
                    </option>
                  ))}
                </select>
                {selectedNode.subProcessSceneId && onDrillSubProcess && (
                  <button
                    type="button"
                    onClick={() => onDrillSubProcess(selectedNode.subProcessSceneId!)}
                    className="calque-btn-primary w-full !h-7 justify-center !text-[11.5px]"
                  >
                    Drill Into Sub-Process →
                  </button>
                )}
              </div>
            )}

            {/* Risk & Compliance Tags */}
            <div className="pt-2 border-t border-[var(--velum-border)] space-y-2">
              <div className="font-mono text-[10px] uppercase text-[var(--velum-ink-muted)]">
                Risk, Compliance &amp; Visual Guide
              </div>
              <div className="grid grid-cols-3 gap-1.5 font-mono text-[11px]">
                <select
                  value={selectedNode.riskLevel || 'none'}
                  onChange={(e) =>
                    onUpdateNode(selectedNode.id, { riskLevel: e.target.value as FlowRiskLevel })
                  }
                  className="rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] px-1.5 py-1"
                >
                  <option value="none">No Risk</option>
                  <option value="low">Low</option>
                  <option value="medium">Med</option>
                  <option value="high">High</option>
                </select>
                <select
                  value={selectedNode.regulationTag || 'none'}
                  onChange={(e) =>
                    onUpdateNode(selectedNode.id, {
                      regulationTag: e.target.value as FlowRegulationTag,
                    })
                  }
                  className="rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] px-1.5 py-1"
                >
                  <option value="none">No Reg</option>
                  <option value="SOX">SOX</option>
                  <option value="SOC2">SOC 2</option>
                  <option value="GDPR">GDPR</option>
                  <option value="HIPAA">HIPAA</option>
                  <option value="ISO9001">ISO 9001</option>
                </select>
                <input
                  type="text"
                  placeholder="CTRL-ID"
                  value={selectedNode.controlId || ''}
                  onChange={(e) => onUpdateNode(selectedNode.id, { controlId: e.target.value })}
                  className="rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] px-2 py-1"
                />
              </div>

              <input
                type="text"
                placeholder="Scribe step screenshot caption / callout..."
                value={selectedNode.stepGuideCaption || ''}
                onChange={(e) =>
                  onUpdateNode(selectedNode.id, { stepGuideCaption: e.target.value })
                }
                className="w-full rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] px-2.5 py-1 text-[11.5px]"
              />
              <div className="flex items-center gap-2">
                <input
                  ref={guideImgRef}
                  type="file"
                  accept="image/*"
                  onChange={handleGuideImageUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => guideImgRef.current?.click()}
                  className="calque-btn-secondary !h-7 !text-[11px]"
                >
                  {selectedNode.stepGuideImageUrl ? 'Replace Screenshot' : '+ Attach Step Screenshot'}
                </button>
                {selectedNode.stepGuideImageUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateNode(selectedNode.id, { stepGuideImageUrl: undefined })
                    }
                    className="text-[11px] text-[var(--velum-danger)] underline cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>

            {/* Service Task Executable Webhook Contract */}
            {selectedNode.type === 'service_task' && (
              <div className="pt-2 border-t border-[var(--velum-border)] space-y-1.5">
                <div className="font-mono text-[10px] uppercase text-[var(--velum-ink-muted)]">
                  Executable Webhook Contract
                </div>
                <div className="flex gap-1.5">
                  <select
                    value={selectedNode.webhookConfig?.method || 'POST'}
                    onChange={(e) =>
                      onUpdateNode(selectedNode.id, {
                        webhookConfig: {
                          url: selectedNode.webhookConfig?.url || '',
                          method: e.target.value as 'POST' | 'PUT' | 'GET',
                          retryCount: selectedNode.webhookConfig?.retryCount ?? 3,
                          payloadSample: selectedNode.webhookConfig?.payloadSample || '{}',
                        },
                      })
                    }
                    className="rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] px-1.5 py-1 font-mono text-[11px]"
                  >
                    <option value="POST">POST</option>
                    <option value="PUT">PUT</option>
                    <option value="GET">GET</option>
                  </select>
                  <input
                    type="text"
                    placeholder="https://api.service/hook"
                    value={selectedNode.webhookConfig?.url || ''}
                    onChange={(e) =>
                      onUpdateNode(selectedNode.id, {
                        webhookConfig: {
                          url: e.target.value,
                          method: selectedNode.webhookConfig?.method || 'POST',
                          retryCount: selectedNode.webhookConfig?.retryCount ?? 3,
                          payloadSample: selectedNode.webhookConfig?.payloadSample || '{}',
                        },
                      })
                    }
                    className="flex-1 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] px-2 py-1 font-mono text-[11px]"
                  />
                </div>
              </div>
            )}

            {/* Outgoing Sequence Flows */}
            <div className="space-y-2 pt-2 border-t border-[var(--velum-border)]">
              <div className="flex items-center justify-between gap-2">
                <div className="font-mono text-[10px] uppercase text-[var(--velum-ink-muted)]">
                  Outgoing Branches ({outgoingEdges.length})
                </div>
                {!isPublishedLocked &&
                  outgoingEdges.length > 1 &&
                  outgoingEdges.reduce((sum, e) => sum + (Number(e.probabilityPct) || 0), 0) !== 100 && (
                    <button
                      type="button"
                      data-testid="flow-edge-autobalance-btn"
                      onClick={() => {
                        onUpdateState({
                          ...state,
                          edges: normalizeGatewayProbabilities(state.edges, selectedNode.id),
                        });
                        onShowToast('Balanced outgoing branch probabilities to 100%');
                      }}
                      className="text-[10.5px] font-mono font-semibold text-[var(--velum-accent-ink)] underline cursor-pointer shrink-0"
                    >
                      Auto-Balance 100%
                    </button>
                  )}
              </div>
              {outgoingEdges.length === 0 ? (
                <p className="text-[11.5px] text-[var(--velum-ink-muted)]">
                  No outgoing links. Click the <strong>+</strong> port on this node to connect to a next step.
                </p>
              ) : (
                <div className="space-y-2">
                  {outgoingEdges.map((edge) => {
                    const target = state.nodes.find((n) => n.id === edge.targetId);
                    const isMsg = isCrossPoolEdge(state, edge);
                    return (
                      <div
                        key={edge.id}
                        className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/50 p-2.5 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11.5px]">
                          <span className="font-semibold truncate">
                            → {target?.label || edge.targetId}
                            {isMsg && (
                              <span className="ml-1.5 font-mono text-[9.5px] text-[var(--velum-pine)]">
                                (Message)
                              </span>
                            )}
                          </span>
                          <button
                            type="button"
                            onClick={() => onDeleteEdge(edge.id)}
                            aria-label="Remove flow connection"
                            className="text-[var(--velum-danger)] opacity-75 hover:opacity-100 cursor-pointer"
                          >
                            <IconTrash size={12} />
                          </button>
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          <input
                            type="text"
                            placeholder="Condition"
                            value={edge.conditionLabel || ''}
                            onChange={(e) =>
                              onUpdateEdge(edge.id, { conditionLabel: e.target.value })
                            }
                            className="col-span-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] px-2 py-1 text-[11px]"
                          />
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={edge.probabilityPct}
                            onChange={(e) =>
                              onUpdateEdge(edge.id, {
                                probabilityPct: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                              })
                            }
                            className="rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] px-2 py-1 text-[11px] font-mono tabular-nums"
                          />
                        </div>
                        <label className="flex items-center gap-1.5 text-[11px] text-[var(--velum-ink-secondary)] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(edge.isFallback)}
                            onChange={(e) =>
                              onUpdateEdge(edge.id, { isFallback: e.target.checked })
                            }
                          />
                          <span>Default fallback branch</span>
                        </label>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        ) : (
          <p className="text-[12px] text-[var(--velum-ink-muted)] leading-relaxed">
            Click any BPMN node on the swimlane canvas to edit its actor lane, duration, SLA, IT system, risk tags, DMN link, or conditional branches. Drag any node vertically across lanes to reassign ownership.
          </p>
        )}
      </div>
    </aside>
  );
}
