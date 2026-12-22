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
import { CalqueCheckbox, CalqueGlidingTabs } from '../ui/VelumPrimitives';
import { playTactileSound } from '../../utils/tactileSound';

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
      className="flex-1 overflow-y-auto velum-thin-scroll bg-[var(--velum-bg)] text-[var(--velum-ink)] p-5 sm:p-8"
    >
      <div className="max-w-4xl mx-auto space-y-6">
        {/* SOP Header */}
        <div className="pb-5 border-b border-[var(--velum-border)] flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
              Live Standard Operating Procedure · {state.approvalState?.stage || 'draft'} (
              {state.approvalState?.versionLabel || 'v1.0'})
            </div>
            <h1 className="text-[24px] font-bold tracking-tight">{title}</h1>
            <div className="flex flex-wrap items-center gap-3 font-mono text-[11.5px] text-[var(--velum-ink-secondary)] pt-1 tabular-nums">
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
              className="calque-btn-secondary"
            >
              {copied ? <IconCheck size={13} /> : <IconCopy size={13} />}
              <span>{copied ? 'Copied Markdown' : 'Copy .md'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadHtml}
              className="calque-btn-secondary"
            >
              <IconDownload size={13} />
              <span>Print HTML</span>
            </button>
            <button
              type="button"
              onClick={onDownloadMarkdown}
              className={
                subMode === 'handbook' || subMode === 'diff'
                  ? 'calque-btn-primary'
                  : 'calque-btn-secondary'
              }
            >
              <IconDownload size={13} />
              <span>Download .md</span>
            </button>
          </div>
        </div>

        {/* Sub-Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CalqueGlidingTabs<'handbook' | 'runner' | 'diff' | 'portal'>
            ariaLabel="SOP View Mode"
            value={subMode}
            onChange={(next) => {
              playTactileSound('tick');
              setSubMode(next);
            }}
            className="flex-wrap"
            items={[
              { id: 'handbook', testId: 'flow-sop-subtab-handbook', label: 'Runbook Handbook' },
              { id: 'runner', testId: 'flow-sop-subtab-runner', label: `Live SOP Runner (${runs.length})` },
              { id: 'diff', testId: 'flow-sop-subtab-diff', label: 'Version Diff' },
              { id: 'portal', testId: 'flow-sop-subtab-portal', label: 'Employee Portal' },
            ]}
          />
        </div>

        {/* =============================================================== */}
        {/* SUB-MODE 1: RUNBOOK HANDBOOK OR EMPLOYEE PORTAL                 */}
        {/* =============================================================== */}
        {(subMode === 'handbook' || subMode === 'portal') && (
          <div className="space-y-8">
            {subMode === 'portal' && (
              <div className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] p-4 flex items-center justify-between gap-3">
                <div className="text-[12.5px]">
                  <strong>Employee Read-Only SOP Portal Preview</strong> — Clean step-by-step operating guide ready for team execution.
                </div>
                <button
                  type="button"
                  onClick={handleStartNewRun}
                  className="calque-btn-primary shrink-0"
                >
                  Launch Checklist Run
                </button>
              </div>
            )}

            {subMode === 'handbook' && (
              <section className="space-y-3">
                <h2 className="font-mono text-[11.5px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                  01 · Role Responsibility Matrix
                </h2>
                <div className="rounded-[10px] border border-[var(--velum-border)] overflow-x-auto velum-thin-scroll bg-[var(--velum-surface)]">
                  <table className="w-full min-w-[560px] text-left text-[13px] border-collapse">
                    <thead>
                      <tr className="bg-[var(--velum-surface-muted)] border-b border-[var(--velum-border)] font-mono text-[11px] uppercase text-[var(--velum-ink-secondary)]">
                        <th className="px-4 py-2.5">Actor Swimlane</th>
                        <th className="px-4 py-2.5">Responsible Role</th>
                        <th className="px-4 py-2.5">Staff</th>
                        <th className="px-4 py-2.5">Steps Owned</th>
                        <th className="px-4 py-2.5">Total Duration</th>
                        <th className="px-4 py-2.5">Direct Cost</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--velum-border)]">
                      {state.lanes.map((lane) => {
                        const owned = state.nodes.filter((n) => n.laneId === lane.id);
                        const mins = owned.reduce((s, n) => s + n.durationMinutes, 0);
                        const cost = owned.reduce((s, n) => s + n.costAmount, 0);
                        return (
                          <tr key={lane.id} className="hover:bg-[var(--velum-surface-muted)]/40 transition-colors">
                            <td className="px-4 py-2.5 font-semibold flex items-center gap-2">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0 border border-[var(--velum-border-strong)]"
                                style={{ backgroundColor: lane.color }}
                              />
                              <span>{lane.name}</span>
                            </td>
                            <td className="px-4 py-2.5 text-[var(--velum-ink-secondary)]">{lane.role}</td>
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
              <h2 className="font-mono text-[11.5px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                {subMode === 'portal' ? 'Step-by-Step Team Playbook' : `02 · Ordered Operating Procedures (${orderedNodes.length} Steps)`}
              </h2>
              <div className="space-y-3">
                {orderedNodes.map((node, idx) => {
                  const lane = laneMap.get(node.laneId);
                  const outs = state.edges.filter((e) => e.sourceId === node.id);
                  return (
                    <article
                      key={node.id}
                      className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-4 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="font-mono text-[11px] font-bold text-[var(--velum-ink-muted)] tabular-nums">
                            {String(idx + 1).padStart(2, '0')}.
                          </span>
                          <h3 className="text-[14.5px] font-semibold">{node.label}</h3>
                        </div>
                        <div className="font-mono text-[11px] text-[var(--velum-ink-secondary)] tabular-nums">
                          {lane?.name || 'Unassigned'} · {node.durationMinutes}m · ${node.costAmount}
                          {node.itSystem ? ` · ${node.itSystem}` : ''}
                          {node.regulationTag && node.regulationTag !== 'none'
                            ? ` · ${node.regulationTag}`
                            : ''}
                        </div>
                      </div>
                      <p className="text-[13px] text-[var(--velum-ink-secondary)] leading-relaxed">
                        {node.description || 'Execute this step according to team standard policy.'}
                      </p>
                      {(node.stepGuideCaption || node.stepGuideImageUrl || node.runbookUrl) && (
                        <div className="rounded-[8px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] p-3 space-y-2 text-[12px]">
                          {node.stepGuideCaption && (
                            <div className="font-medium">Visual Guide: {node.stepGuideCaption}</div>
                          )}
                          {node.stepGuideImageUrl && (
                            <img
                              src={node.stepGuideImageUrl}
                              alt={`Guide for ${node.label}`}
                              className="max-h-40 rounded-[6px] border border-[var(--velum-border)] object-contain"
                            />
                          )}
                          {node.runbookUrl && (
                            <a
                              href={node.runbookUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="font-mono text-[11px] underline text-[var(--velum-accent-ink)] hover:opacity-80 inline-block"
                            >
                              Open External Runbook →
                            </a>
                          )}
                        </div>
                      )}
                      {outs.length > 0 && (
                        <div className="pt-2 border-t border-[var(--velum-border)] flex flex-wrap gap-2 text-[11.5px] font-mono">
                          {outs.map((edge) => {
                            const target = nodeMap.get(edge.targetId);
                            return (
                              <span
                                key={edge.id}
                                className="px-2.5 py-1 rounded-[6px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)]"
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
            <div className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] p-4 flex flex-col sm:flex-row gap-3 items-end">
              <label className="flex-1 w-full space-y-1">
                <span className="font-mono text-[11px] uppercase text-[var(--velum-ink-muted)]">
                  New Checklist Run Name
                </span>
                <input
                  type="text"
                  data-testid="flow-sop-run-name-input"
                  value={runTitleDraft}
                  onChange={(e) => setRunTitleDraft(e.target.value)}
                  className="w-full rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink)] px-3 py-1.5 text-[12.5px] focus:outline-none focus:border-[var(--velum-accent)]"
                />
              </label>
              <label className="w-full sm:w-44 space-y-1">
                <span className="font-mono text-[11px] uppercase text-[var(--velum-ink-muted)]">
                  Operator
                </span>
                <input
                  type="text"
                  value={runActorDraft}
                  onChange={(e) => setRunActorDraft(e.target.value)}
                  className="w-full rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink)] px-3 py-1.5 text-[12.5px] focus:outline-none focus:border-[var(--velum-accent)]"
                />
              </label>
              <button
                type="button"
                data-testid="flow-sop-start-run-btn"
                onClick={handleStartNewRun}
                className="calque-btn-primary !h-9 !px-4 shrink-0"
              >
                <IconPlay size={13} />
                <span>Start SOP Run</span>
              </button>
            </div>

            {activeRun ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-[16px] font-bold">{activeRun.runName}</h2>
                    <div className="font-mono text-[11px] text-[var(--velum-ink-muted)] tabular-nums">
                      Operator: {activeRun.actor} · Started {activeRun.startedAt} · Elapsed{' '}
                      {activeRun.totalActualMinutes}m · Status: {activeRun.status}
                    </div>
                  </div>
                  {activeRun.status === 'in-progress' && (
                    <button
                      type="button"
                      data-testid="flow-sop-complete-run-btn"
                      onClick={() => handleCompleteRun(activeRun.id)}
                      className="calque-btn-secondary !border-[var(--velum-pine)]/50 text-[#166534] dark:text-[#86efac]"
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
                        className={`rounded-[8px] border p-3.5 space-y-2 ${
                          sl.completed
                            ? 'border-[var(--velum-pine)]/35 bg-[#dcfce7]/35 dark:bg-[#14532d]/20'
                            : activeRun.currentNodeId === sl.nodeId
                            ? 'border-[var(--velum-border-strong)] bg-[var(--velum-surface-muted)]'
                            : 'border-[var(--velum-border)] bg-[var(--velum-surface)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <CalqueCheckbox
                            testId={`sop-run-check-${sl.nodeId}`}
                            checked={sl.completed}
                            onChange={() => {
                              playTactileSound(sl.completed ? 'tick' : 'success');
                              handleToggleRunStep(activeRun.id, sl.nodeId);
                            }}
                            label={
                              <span className="inline-flex items-center gap-2">
                                <span className="font-mono text-[11px] text-[var(--velum-ink-muted)]">
                                  {String(idx + 1).padStart(2, '0')}.
                                </span>
                                <span className={`font-semibold text-[13px] ${sl.completed ? 'line-through opacity-75' : ''}`}>
                                  {sl.label}
                                </span>
                              </span>
                            }
                          />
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
                              className="w-16 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink)] px-2 py-0.5 text-center tabular-nums focus:outline-none focus:border-[var(--velum-accent)]"
                            />
                          </div>
                        </div>

                        {node?.auditEvidence && (
                          <div className="font-mono text-[11px] text-[var(--velum-ink-secondary)]">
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
                          className="w-full rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink)] px-2.5 py-1 text-[12px] focus:outline-none focus:border-[var(--velum-accent)]"
                        />

                        {outs.length > 1 && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            <span className="font-mono text-[11px] uppercase text-[var(--velum-ink-muted)]">
                              Branch Decision:
                            </span>
                            {outs.map((edge) => (
                              <button
                                key={edge.id}
                                type="button"
                                onClick={() => handleToggleRunStep(activeRun.id, sl.nodeId, edge.id)}
                                className={`h-6 px-2.5 rounded-[6px] border text-[11px] font-medium cursor-pointer transition-colors ${
                                  sl.chosenEdgeId === edge.id
                                    ? 'bg-[var(--velum-ink)] text-[var(--velum-bg)] border-transparent'
                                    : 'border-[var(--velum-border)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)]'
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
              <div className="rounded-[10px] border border-dashed border-[var(--velum-border-strong)] bg-[var(--velum-surface)] p-8 text-center text-[13px] text-[var(--velum-ink-secondary)]">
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
              <div className="rounded-[10px] border border-dashed border-[var(--velum-border-strong)] bg-[var(--velum-surface)] p-8 text-center space-y-2">
                <div className="font-semibold">No Published Baseline Snapshot Yet</div>
                <p className="text-[12.5px] text-[var(--velum-ink-secondary)]">
                  Open <strong>Approvals</strong> in the top header and mark a version as <strong>Published SOP</strong> to capture a baseline for structural diffing.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="font-mono text-[11px] text-[var(--velum-ink-secondary)]">
                  Comparing live working process against <strong>{latestSnapshot.versionLabel}</strong> ({latestSnapshot.createdAt})
                </div>
                <div className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] divide-y divide-[var(--velum-border)]">
                  {versionDiff.map((item) => (
                    <div
                      key={`${item.nodeId}-${item.change}`}
                      className="px-4 py-2.5 flex items-center justify-between gap-3 text-[12.5px]"
                    >
                      <div>
                        <span className="font-semibold">{item.label}</span>
                        <div className="font-mono text-[11px] text-[var(--velum-ink-muted)]">{item.detail}</div>
                      </div>
                      <span
                        className={`font-mono text-[11px] uppercase font-bold ${
                          item.change === 'added'
                            ? 'text-[var(--velum-pine)]'
                            : item.change === 'removed'
                            ? 'text-[var(--velum-danger)]'
                            : item.change === 'modified'
                            ? 'text-[var(--velum-brass)]'
                            : 'text-[var(--velum-ink-muted)]'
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

