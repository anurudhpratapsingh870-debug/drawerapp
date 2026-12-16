import React, { useMemo, useState } from 'react';
import {
  FlowLintReport,
  FlowSimulationResult,
  FlowSopRun,
  FlowState,
  compileSopMarkdown,
  computeFlowVersionDiff,
  createSopRunInstance,
  exportSopToPrintHtml,
} from '../../utils/flowEngine';
import { IconCheck, IconCopy, IconDownload, IconPlay } from '../icons/VelumIcons';

interface FlowSopViewProps {
  title: string;
  state: FlowState;
  lint: FlowLintReport;
  simulation: FlowSimulationResult;
  onUpdateState: (next: FlowState) => void;
  onDownloadMarkdown: () => void;
  onShowToast: (msg: string) => void;
}

export function FlowSopView({
  title,
  state,
  lint,
  simulation,
  onUpdateState,
  onDownloadMarkdown,
  onShowToast,
}: FlowSopViewProps) {
  const [subMode, setSubMode] = useState<'handbook' | 'runner' | 'diff' | 'portal'>('handbook');
  const [copied, setCopied] = useState(false);
  const [runTitleDraft, setRunTitleDraft] = useState('Customer Onboarding Run');
  const [runActorDraft, setRunActorDraft] = useState('Maya R.');

  const laneMap = useMemo(() => new Map(state.lanes.map((l) => [l.id, l])), [state.lanes]);
  const nodeMap = useMemo(() => new Map(state.nodes.map((n) => [n.id, n])), [state.nodes]);
  const orderedNodes = useMemo(
    () => [...state.nodes].sort((a, b) => a.x - b.x),
    [state.nodes]
  );

  const runs = state.sopRuns || [];
  const activeRun: FlowSopRun | null =
    runs.find((r) => r.status === 'in-progress') || runs[0] || null;

  const latestSnapshot = (state.snapshots || [])[0] || null;
  const versionDiff = useMemo(
    () => (latestSnapshot ? computeFlowVersionDiff(latestSnapshot, state) : []),
    [latestSnapshot, state]
  );

  const handleCopy = async () => {
    const md = compileSopMarkdown(title, state);
    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onDownloadMarkdown();
    }
  };

  const handleDownloadHtml = () => {
    const html = exportSopToPrintHtml(title, state);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'calque-flow'}-sop.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onShowToast('Downloaded Printable SOP HTML');
  };

  const handleStartNewRun = () => {
    const run = createSopRunInstance(state, runTitleDraft, runActorDraft);
    onUpdateState({
      ...state,
      sopRuns: [run, ...runs],
    });
    setSubMode('runner');
    onShowToast(`Started SOP Run: ${run.runName}`);
  };

  const handleToggleRunStep = (runId: string, nodeId: string, chosenEdgeId?: string) => {
    onUpdateState({
      ...state,
      sopRuns: runs.map((r) => {
        if (r.id !== runId) return r;
        const nextLogs = r.stepLogs.map((sl) =>
          sl.nodeId === nodeId
            ? {
                ...sl,
                completed: !sl.completed,
                chosenEdgeId: chosenEdgeId || sl.chosenEdgeId,
                completedAt: !sl.completed
                  ? new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                  : undefined,
              }
            : sl
        );
        const totalActualMinutes = nextLogs
          .filter((l) => l.completed)
          .reduce((s, l) => s + (Number(l.actualMinutes) || 0), 0);
        const nextTargetId = chosenEdgeId
          ? state.edges.find((e) => e.id === chosenEdgeId)?.targetId || null
          : state.edges.find((e) => e.sourceId === nodeId)?.targetId || null;
        const allDone = nextLogs.every((l) => l.completed);
        return {
          ...r,
          stepLogs: nextLogs,
          totalActualMinutes,
          currentNodeId: nextTargetId,
          status: allDone ? 'completed' : 'in-progress',
          completedAt: allDone ? new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : undefined,
        };
      }),
    });
  };

  const handleCompleteRun = (runId: string) => {
    onUpdateState({
      ...state,
      sopRuns: runs.map((r) =>
        r.id === runId
          ? {
              ...r,
              status: 'completed',
              completedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            }
          : r
      ),
    });
    onShowToast('SOP Execution Run Archived');
  };

  const handleUpdateRunStepField = (
    runId: string,
    nodeId: string,
    patch: { notes?: string; actualMinutes?: number }
  ) => {
    onUpdateState({
      ...state,
      sopRuns: runs.map((r) => {
        if (r.id !== runId) return r;
        const nextLogs = r.stepLogs.map((sl) =>
          sl.nodeId === nodeId ? { ...sl, ...patch } : sl
        );
        const totalActualMinutes = nextLogs
          .filter((l) => l.completed)
          .reduce((s, l) => s + (Number(l.actualMinutes) || 0), 0);
        return { ...r, stepLogs: nextLogs, totalActualMinutes };
      }),
    });
  };

  return (
    <div
      data-testid="flow-sop-view"
      className="flex-1 overflow-y-auto bg-[#ffffff] dark:bg-[#0a0a0b] p-5 sm:p-8"
    >
      <div className="max-w-4xl mx-auto space-y-6">
        {/* SOP Header */}
        <div className="pb-5 border-b border-[#e6e6e6] dark:border-[#2a2a2e] flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="font-mono text-[11px] uppercase tracking-[0.06em] opacity-60">
              Live Standard Operating Procedure · {state.approvalState?.stage || 'draft'} (
              {state.approvalState?.versionLabel || 'v1.0'})
            </div>
            <h1 className="text-[24px] font-bold tracking-tight">{title}</h1>
            <div className="flex flex-wrap items-center gap-3 font-mono text-[11.5px] opacity-75 pt-1 tabular-nums">
              <span>Health {lint.healthScore}/100</span>
              <span aria-hidden="true">·</span>
              <span>Cycle Time {simulation.totalDurationMinutes} min</span>
              <span aria-hidden="true">·</span>
              <span>${simulation.totalCost} / run</span>
              <span aria-hidden="true">·</span>
              <span>{simulation.automationPct}% automated</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopy}
              data-testid="flow-sop-copy-btn"
              className="h-8 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] text-[12px] font-medium flex items-center gap-1.5 cursor-pointer"
            >
              {copied ? <IconCheck size={13} /> : <IconCopy size={13} />}
              <span>{copied ? 'Copied Markdown' : 'Copy .md'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadHtml}
              className="h-8 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] text-[12px] font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <IconDownload size={13} />
              <span>Print HTML</span>
            </button>
            <button
              type="button"
              onClick={onDownloadMarkdown}
              className="h-8 px-3 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <IconDownload size={13} />
              <span>Download .md</span>
            </button>
          </div>
        </div>

        {/* Sub-Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex p-1 rounded-[9px] bg-[#f7f7f5] dark:bg-[#1b1b1f] border border-[#e6e6e6] dark:border-[#2a2a2e]">
            {(
              [
                { id: 'handbook', label: 'Runbook Handbook' },
                { id: 'runner', label: `Live SOP Runner (${runs.length})` },
                { id: 'diff', label: 'Version Diff' },
                { id: 'portal', label: 'Employee Portal' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                data-testid={`flow-sop-subtab-${t.id}`}
                onClick={() => setSubMode(t.id)}
                className={`h-7 px-3 rounded-[6px] text-[12px] font-medium cursor-pointer ${
                  subMode === t.id
                    ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                    : 'opacity-70 hover:opacity-100'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* =============================================================== */}
        {/* SUB-MODE 1: RUNBOOK HANDBOOK OR EMPLOYEE PORTAL                 */}
        {/* =============================================================== */}
        {(subMode === 'handbook' || subMode === 'portal') && (
          <div className="space-y-8">
            {subMode === 'portal' && (
              <div className="rounded-[12px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#141416] p-4 flex items-center justify-between gap-3">
                <div className="text-[12.5px]">
                  <strong>Employee Read-Only SOP Portal Preview</strong> — Clean step-by-step operating guide ready for team execution.
                </div>
                <button
                  type="button"
                  onClick={handleStartNewRun}
                  className="h-8 px-3 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[12px] font-semibold shrink-0 cursor-pointer"
                >
                  Launch Checklist Run
                </button>
              </div>
            )}

            {subMode === 'handbook' && (
              <section className="space-y-3">
                <h2 className="font-mono text-[11.5px] uppercase tracking-[0.06em] opacity-65">
                  01 · Role Responsibility Matrix
                </h2>
                <div className="rounded-[12px] border border-[#e6e6e6] dark:border-[#2a2a2e] overflow-x-auto">
                  <table className="w-full min-w-[560px] text-left text-[13px] border-collapse">
                    <thead>
                      <tr className="bg-[#f7f7f5] dark:bg-[#141416] border-b border-[#e6e6e6] dark:border-[#2a2a2e] font-mono text-[10.5px] uppercase">
                        <th className="px-4 py-2.5">Actor Swimlane</th>
                        <th className="px-4 py-2.5">Responsible Role</th>
                        <th className="px-4 py-2.5">Staff</th>
                        <th className="px-4 py-2.5">Steps Owned</th>
                        <th className="px-4 py-2.5">Total Duration</th>
                        <th className="px-4 py-2.5">Direct Cost</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e6e6e6] dark:divide-[#2a2a2e]">
                      {state.lanes.map((lane) => {
                        const owned = state.nodes.filter((n) => n.laneId === lane.id);
                        const mins = owned.reduce((s, n) => s + n.durationMinutes, 0);
                        const cost = owned.reduce((s, n) => s + n.costAmount, 0);
                        return (
                          <tr key={lane.id}>
                            <td className="px-4 py-2.5 font-semibold flex items-center gap-2">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0 border border-[#000000]/15"
                                style={{ backgroundColor: lane.color }}
                              />
                              <span>{lane.name}</span>
                            </td>
                            <td className="px-4 py-2.5 opacity-80">{lane.role}</td>
                            <td className="px-4 py-2.5 font-mono tabular-nums">{lane.staffCount ?? 2}</td>
                            <td className="px-4 py-2.5 font-mono tabular-nums">{owned.length}</td>
                            <td className="px-4 py-2.5 font-mono tabular-nums">{mins} min</td>
                            <td className="px-4 py-2.5 font-mono tabular-nums">${cost}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            <section className="space-y-3">
              <h2 className="font-mono text-[11.5px] uppercase tracking-[0.06em] opacity-65">
                {subMode === 'portal' ? 'Step-by-Step Team Playbook' : `02 · Ordered Operating Procedures (${orderedNodes.length} Steps)`}
              </h2>
              <div className="space-y-3">
                {orderedNodes.map((node, idx) => {
                  const lane = laneMap.get(node.laneId);
                  const outs = state.edges.filter((e) => e.sourceId === node.id);
                  return (
                    <article
                      key={node.id}
                      className="rounded-[12px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] p-4 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="font-mono text-[11px] font-bold opacity-60 tabular-nums">
                            {String(idx + 1).padStart(2, '0')}.
                          </span>
                          <h3 className="text-[14.5px] font-semibold">{node.label}</h3>
                        </div>
                        <div className="font-mono text-[11px] opacity-70 tabular-nums">
                          {lane?.name || 'Unassigned'} · {node.durationMinutes}m · ${node.costAmount}
                          {node.itSystem ? ` · ${node.itSystem}` : ''}
                          {node.regulationTag && node.regulationTag !== 'none'
                            ? ` · ${node.regulationTag}`
                            : ''}
                        </div>
                      </div>
                      <p className="text-[13px] opacity-80 leading-relaxed">
                        {node.description || 'Execute this step according to team standard policy.'}
                      </p>
                      {(node.stepGuideCaption || node.stepGuideImageUrl || node.runbookUrl) && (
                        <div className="rounded-[9px] bg-[#f7f7f5] dark:bg-[#1b1b1f] p-3 space-y-2 text-[12px]">
                          {node.stepGuideCaption && (
                            <div className="font-medium">Visual Guide: {node.stepGuideCaption}</div>
                          )}
                          {node.stepGuideImageUrl && (
                            <img
                              src={node.stepGuideImageUrl}
                              alt={`Guide for ${node.label}`}
                              className="max-h-40 rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] object-contain"
                            />
                          )}
                          {node.runbookUrl && (
                            <a
                              href={node.runbookUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="font-mono text-[11px] underline opacity-80 hover:opacity-100 inline-block"
                            >
                              Open External Runbook →
                            </a>
                          )}
                        </div>
                      )}
                      {outs.length > 0 && (
                        <div className="pt-2 border-t border-[#e6e6e6] dark:border-[#2a2a2e] flex flex-wrap gap-2 text-[11.5px] font-mono">
                          {outs.map((edge) => {
                            const target = nodeMap.get(edge.targetId);
                            return (
                              <span
                                key={edge.id}
                                className="px-2.5 py-1 rounded-[7px] bg-[#f7f7f5] dark:bg-[#1b1b1f] border border-[#e6e6e6] dark:border-[#2a2a2e]"
                              >
                                {edge.conditionLabel ? `${edge.conditionLabel} (${edge.probabilityPct}%) → ` : 'Next → '}
                                <strong>{target?.label || edge.targetId}</strong>
                                {edge.isFallback ? ' [Default]' : ''}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* =============================================================== */}
        {/* SUB-MODE 2: INTERACTIVE RECURRING SOP CHECKLIST RUNNER          */}
        {/* =============================================================== */}
        {subMode === 'runner' && (
          <div data-testid="flow-sop-runner" className="space-y-6">
            {/* Launch New Run Bar */}
            <div className="rounded-[12px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#141416] p-4 flex flex-col sm:flex-row gap-3 items-end">
              <label className="flex-1 w-full space-y-1">
                <span className="font-mono text-[10px] uppercase opacity-65">New Checklist Run Name</span>
                <input
                  type="text"
                  data-testid="flow-sop-run-name-input"
                  value={runTitleDraft}
                  onChange={(e) => setRunTitleDraft(e.target.value)}
                  className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#1b1b1f] px-3 py-1.5 text-[12.5px]"
                />
              </label>
              <label className="w-full sm:w-44 space-y-1">
                <span className="font-mono text-[10px] uppercase opacity-65">Operator</span>
                <input
                  type="text"
                  value={runActorDraft}
                  onChange={(e) => setRunActorDraft(e.target.value)}
                  className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#1b1b1f] px-3 py-1.5 text-[12.5px]"
                />
              </label>
              <button
                type="button"
                data-testid="flow-sop-start-run-btn"
                onClick={handleStartNewRun}
                className="h-9 px-4 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[12px] font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <IconPlay size={13} />
                <span>Start SOP Run</span>
              </button>
            </div>

            {activeRun ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-[16px] font-bold">{activeRun.runName}</h2>
                    <div className="font-mono text-[11px] opacity-65 tabular-nums">
                      Operator: {activeRun.actor} · Started {activeRun.startedAt} · Elapsed{' '}
                      {activeRun.totalActualMinutes}m · Status: {activeRun.status}
                    </div>
                  </div>
                  {activeRun.status === 'in-progress' && (
                    <button
                      type="button"
                      data-testid="flow-sop-complete-run-btn"
                      onClick={() => handleCompleteRun(activeRun.id)}
                      className="h-8 px-3 rounded-[8px] border border-[#16a34a]/50 text-[#166534] dark:text-[#86efac] text-[12px] font-semibold cursor-pointer"
                    >
                      Finish &amp; Archive Run
                    </button>
                  )}
                </div>

                <div className="space-y-2.5">
                  {activeRun.stepLogs.map((sl, idx) => {
                    const node = nodeMap.get(sl.nodeId);
                    const outs = state.edges.filter((e) => e.sourceId === sl.nodeId);
                    return (
                      <div
                        key={sl.nodeId}
                        className={`rounded-[10px] border p-3.5 space-y-2 ${
                          sl.completed
                            ? 'border-[#16a34a]/35 bg-[#dcfce7]/35 dark:bg-[#14532d]/20'
                            : activeRun.currentNodeId === sl.nodeId
                            ? 'border-[#000000] dark:border-[#ffffff] bg-[#f7f7f5] dark:bg-[#1b1b1f]'
                            : 'border-[#e6e6e6] dark:border-[#2a2a2e]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <label className="flex items-center gap-2.5 cursor-pointer">
                            <input
                              type="checkbox"
                              data-testid={`sop-run-check-${sl.nodeId}`}
                              checked={sl.completed}
                              onChange={() => handleToggleRunStep(activeRun.id, sl.nodeId)}
                            />
                            <span className="font-mono text-[11px] opacity-60">
                              {String(idx + 1).padStart(2, '0')}.
                            </span>
                            <span className={`font-semibold text-[13px] ${sl.completed ? 'line-through opacity-75' : ''}`}>
                              {sl.label}
                            </span>
                          </label>
                          <div className="flex items-center gap-2 font-mono text-[11px]">
                            <span>Actual min:</span>
                            <input
                              type="number"
                              min={0}
                              value={sl.actualMinutes}
                              onChange={(e) =>
                                handleUpdateRunStepField(activeRun.id, sl.nodeId, {
                                  actualMinutes: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className="w-16 rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] px-2 py-0.5 text-center tabular-nums"
                            />
                          </div>
                        </div>

                        {node?.auditEvidence && (
                          <div className="font-mono text-[10.5px] opacity-70">
                            Required Evidence: {node.auditEvidence}
                          </div>
                        )}

                        <input
                          type="text"
                          placeholder="Execution evidence notes or ticket link..."
                          value={sl.notes}
                          onChange={(e) =>
                            handleUpdateRunStepField(activeRun.id, sl.nodeId, {
                              notes: e.target.value,
                            })
                          }
                          className="w-full rounded-[7px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] px-2.5 py-1 text-[12px]"
                        />

                        {outs.length > 1 && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            <span className="font-mono text-[10px] uppercase opacity-60">
                              Branch Decision:
                            </span>
                            {outs.map((edge) => (
                              <button
                                key={edge.id}
                                type="button"
                                onClick={() => handleToggleRunStep(activeRun.id, sl.nodeId, edge.id)}
                                className={`h-6 px-2.5 rounded-[6px] border text-[11px] font-medium cursor-pointer ${
                                  sl.chosenEdgeId === edge.id
                                    ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] border-transparent'
                                    : 'border-[#e6e6e6] dark:border-[#2a2a2e]'
                                }`}
                              >
                                {edge.conditionLabel || nodeMap.get(edge.targetId)?.label || 'Next'}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="rounded-[12px] border border-dashed border-[#e6e6e6] dark:border-[#2a2a2e] p-8 text-center text-[13px] opacity-75">
                Start your first SOP checklist run above to track step completions, dynamic gateway decisions, and actual elapsed times.
              </div>
            )}
          </div>
        )}

        {/* =============================================================== */}
        {/* SUB-MODE 3: VERSION DIFF                                        */}
        {/* =============================================================== */}
        {subMode === 'diff' && (
          <div data-testid="flow-sop-diff" className="space-y-4">
            {!latestSnapshot ? (
              <div className="rounded-[12px] border border-dashed border-[#e6e6e6] dark:border-[#2a2a2e] p-8 text-center space-y-2">
                <div className="font-semibold">No Published Baseline Snapshot Yet</div>
                <p className="text-[12.5px] opacity-75">
                  Open <strong>Approvals</strong> in the top header and mark a version as <strong>Published SOP</strong> to capture a baseline for structural diffing.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="font-mono text-[11px] opacity-70">
                  Comparing live working process against <strong>{latestSnapshot.versionLabel}</strong> ({latestSnapshot.createdAt})
                </div>
                <div className="rounded-[12px] border border-[#e6e6e6] dark:border-[#2a2a2e] divide-y divide-[#e6e6e6] dark:divide-[#2a2a2e]">
                  {versionDiff.map((item) => (
                    <div
                      key={`${item.nodeId}-${item.change}`}
                      className="px-4 py-2.5 flex items-center justify-between gap-3 text-[12.5px]"
                    >
                      <div>
                        <span className="font-semibold">{item.label}</span>
                        <div className="font-mono text-[11px] opacity-65">{item.detail}</div>
                      </div>
                      <span
                        className={`font-mono text-[10.5px] uppercase font-bold ${
                          item.change === 'added'
                            ? 'text-[#16a34a]'
                            : item.change === 'removed'
                            ? 'text-[#dc2626]'
                            : item.change === 'modified'
                            ? 'text-[#d97706]'
                            : 'opacity-45'
                        }`}
                      >
                        {item.change}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
