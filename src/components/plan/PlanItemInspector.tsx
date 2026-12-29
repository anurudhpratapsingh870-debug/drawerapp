import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Check, Clock, Copy, DollarSign, GitBranch, Plus, Trash2 } from 'lucide-react';
import { SceneDocument } from '../../types/excalidraw';
import {
  PLAN_ALL_STATUSES,
  PLAN_PRIORITY_LABELS,
  PLAN_STATUS_LABELS,
  PlanCustomerRequest,
  PlanDependencyAnalysis,
  PlanItem,
  PlanItemKind,
  PlanPriority,
  PlanRecurrence,
  PlanState,
  PlanStatus,
  buildGitBranchName,
  computeEpicRollup,
  computeRiceScore,
  computeSubtaskProgress,
  computeTotalCustomerArr,
  evaluateItemSla,
  evaluateMilestoneCountdown,
  formatItemMarkdownLink,
  formatUsdCompact,
  formatWeekLabel,
  getItemTargetDateIso,
  wouldCreateDependencyCycle,
} from '../../utils/planEngine';
import { SUB_APP_DEFINITIONS, resolveSceneSubApp } from '../../utils/subAppEngine';
import { IconArrowRight } from '../icons/VelumIcons';
import { VelumSelect } from '../VelumSelect';
import { StudioInspectorDrawer } from '../ui/StudioInspectorDrawer';
import { StudioPropertyRow } from '../ui/StudioPropertyRow';
import { CalqueCheckbox } from '../ui/VelumPrimitives';
import { playTactileSound } from '../../utils/tactileSound';

interface PlanItemInspectorProps {
  item: PlanItem | null;
  state: PlanState;
  analysis: PlanDependencyAnalysis;
  allScenes: SceneDocument[];
  onClose: () => void;
  onUpdate: (patch: Partial<PlanItem>) => void;
  onUpdateAnyItem?: (targetId: string, patch: Partial<PlanItem>) => void;
  onPromoteSubtask?: (parentId: string, subtaskId: string) => void;
  onDelete: () => void;
  onOpenLinkedScene: (sceneId: string) => void;
}

export function PlanItemInspector({
  item,
  state,
  analysis,
  allScenes,
  onClose,
  onUpdate,
  onUpdateAnyItem,
  onPromoteSubtask,
  onDelete,
  onOpenLinkedScene,
}: PlanItemInspectorProps) {
  const [blockerToAdd, setBlockerToAdd] = useState('');
  const [blockerSearch, setBlockerSearch] = useState('');
  const [downstreamToAdd, setDownstreamToAdd] = useState('');
  const [downstreamSearch, setDownstreamSearch] = useState('');
  const [customOwnerMode, setCustomOwnerMode] = useState(false);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [newAccountName, setNewAccountName] = useState('');
  const [newAccountArr, setNewAccountArr] = useState('50000');
  const [newAccountQuote, setNewAccountQuote] = useState('');
  const [branchCopied, setBranchCopied] = useState(false);
  const [mdCopied, setMdCopied] = useState(false);

  const ownerOptions = useMemo(() => {
    if (!item) return [];
    return Array.from(
      new Set([
        ...state.items.map((i) => i.owner).filter((o) => Boolean(o && o !== 'Unassigned')),
        ...(item.owner && item.owner !== 'Unassigned' ? [item.owner] : []),
      ])
    ).sort((a, b) => a.localeCompare(b));
  }, [item, state.items]);

  if (!item) {
    return (
      <StudioInspectorDrawer
        open={false}
        onClose={onClose}
        testId="plan-item-inspector"
        ariaLabel="Work Item Inspector"
      >
        {null}
      </StudioInspectorDrawer>
    );
  }

  const epicOptions = state.items.filter(
    (other) => other.kind === 'epic' && other.id !== item.id
  );

  const eligibleBlockers = state.items.filter(
    (other) =>
      other.id !== item.id &&
      other.status !== 'triage' &&
      !item.dependencies.includes(other.id) &&
      !wouldCreateDependencyCycle(state.items, item.id, other.id)
  );

  const downstreamBlockedItems = state.items.filter(
    (other) => other.id !== item.id && (other.dependencies || []).includes(item.id)
  );

  const eligibleDownstreamTargets = state.items.filter(
    (other) =>
      other.id !== item.id &&
      other.status !== 'triage' &&
      !(other.dependencies || []).includes(item.id) &&
      !wouldCreateDependencyCycle(state.items, other.id, item.id)
  );

  const itemConflicts = analysis.conflictEdges.filter((e) => e.toId === item.id);
  const linkedScene = item.linkedBoardId
    ? allScenes.find((s) => s.id === item.linkedBoardId && !s.isTrashed)
    : null;

  const subtaskProg = computeSubtaskProgress(item);
  const totalArr = computeTotalCustomerArr(item);
  const riceScore = computeRiceScore(item);
  const sla = evaluateItemSla(item, state.slaPolicy);
  const gitBranch = buildGitBranchName(item);

  const handleAddSubtask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubtaskTitle.trim()) return;
    const next = [
      ...(item.subtasks || []),
      {
        id: `st_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        title: newSubtaskTitle.trim(),
        done: false,
        owner: item.owner,
      },
    ];
    onUpdate({ subtasks: next });
    setNewSubtaskTitle('');
  };

  const handleToggleSubtask = (subId: string) => {
    const next = (item.subtasks || []).map((s) =>
      s.id === subId ? { ...s, done: !s.done } : s
    );
    onUpdate({ subtasks: next });
  };

  const handleDeleteSubtask = (subId: string) => {
    onUpdate({ subtasks: (item.subtasks || []).filter((s) => s.id !== subId) });
  };

  const handleAddCustomerRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAccountName.trim()) return;
    const req: PlanCustomerRequest = {
      id: `cr_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      accountName: newAccountName.trim(),
      arrUsd: Math.max(0, Number(newAccountArr) || 0),
      quote: newAccountQuote.trim() || 'Requested via customer feedback.',
      submittedAt: new Date().toISOString().slice(0, 10),
    };
    onUpdate({ customerRequests: [...(item.customerRequests || []), req] });
    setNewAccountName('');
    setNewAccountQuote('');
  };

  const handleCopyBranch = async () => {
    try {
      await navigator.clipboard.writeText(gitBranch);
    } catch {
      // ignore clipboard denial in headless contexts
    }
    setBranchCopied(true);
    window.setTimeout(() => setBranchCopied(false), 1800);
  };

  return (
    <StudioInspectorDrawer
      open={Boolean(item)}
      onClose={onClose}
      testId="plan-item-inspector"
      ariaLabel="Work Item Inspector"
      className="plan-item-inspector"
      widthClass="w-full sm:w-[376px]"
      breadcrumb={
        <>
          <span className="font-semibold text-[var(--velum-ink)]">{item.key}</span>
          <span className="opacity-50">/</span>
          <span className="capitalize">{item.kind}</span>
        </>
      }
      headerExtra={
        sla.status !== 'none' ? (
          <span
            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[6px] text-[11px] font-semibold tabular-nums ${
              sla.status === 'breached'
                ? 'bg-[var(--velum-danger-soft)] text-[var(--velum-danger)]'
                : sla.status === 'at_risk'
                ? 'bg-[var(--velum-brass-soft)] text-[var(--velum-brass)]'
                : 'bg-[var(--velum-surface-muted)] text-[var(--velum-pine)]'
            }`}
          >
            <Clock className="w-2.5 h-2.5" />
            {sla.label}
          </span>
        ) : undefined
      }
      actions={[
        {
          id: 'copy-md',
          label: mdCopied ? 'Copied Markdown Link' : 'Copy Markdown Link',
          icon: <Copy className="w-3.5 h-3.5" />,
          testId: 'inspector-copy-markdown',
          onClick: () => {
            const md = formatItemMarkdownLink(item);
            navigator.clipboard?.writeText(md).then(
              () => {
                setMdCopied(true);
                window.setTimeout(() => setMdCopied(false), 1800);
              },
              (err) => {
                console.warn('[PlanItemInspector] Clipboard write blocked:', err);
              }
            );
          },
        },
        {
          id: 'delete',
          label: 'Delete Work Item',
          icon: <Trash2 className="w-3.5 h-3.5" />,
          tone: 'danger',
          testId: 'inspector-delete-item',
          onClick: onDelete,
        },
      ]}
    >
      <div className="p-4 space-y-5 text-[13px]">
        {/* Borderless 19px Editable Title & Auto-Grow Description */}
        <div className="space-y-1.5">
          <input
            type="text"
            aria-label="Work item title"
            data-testid="inspector-item-title"
            value={item.title}
            onChange={(e) => onUpdate({ title: e.target.value })}
            className="w-full bg-transparent border border-transparent hover:border-[var(--velum-border)] focus:border-[var(--velum-accent-brand)] focus:bg-[var(--velum-surface-muted)]/60 rounded-[6px] px-1.5 py-1 -mx-1.5 text-[22px] font-semibold tracking-[-0.02em] leading-snug text-[var(--velum-ink)] transition-colors"
          />

          <textarea
            rows={3}
            aria-label="Scope and acceptance notes"
            placeholder="Add scope, context, or acceptance criteria…"
            value={item.description}
            onChange={(e) => onUpdate({ description: e.target.value })}
            className="w-full bg-transparent border border-transparent hover:border-[var(--velum-border)] focus:border-[var(--velum-accent-brand)] focus:bg-[var(--velum-surface-muted)]/60 rounded-[6px] px-1.5 py-1 -mx-1.5 text-[12.5px] leading-relaxed text-[var(--velum-ink-secondary)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none resize-y transition-colors"
          />
        </div>

        {/* Inline Property Sheet */}
        <div className="pt-3 border-t border-[var(--velum-border)] space-y-0.5">
          <StudioPropertyRow label="Type">
            <VelumSelect
              variant="inline"
              ariaLabel="Work item type"
              value={item.kind}
              onChange={(val) => onUpdate({ kind: val as PlanItemKind })}
              options={[
                { value: 'epic', label: 'Epic' },
                { value: 'task', label: 'Task' },
                { value: 'milestone', label: 'Milestone ◆' },
              ]}
              className="w-full"
            />
          </StudioPropertyRow>

          <StudioPropertyRow label="Status">
            <VelumSelect
              variant="inline"
              ariaLabel="Work item status"
              value={item.status}
              onChange={(val) => onUpdate({ status: val as PlanStatus })}
              options={PLAN_ALL_STATUSES.map((st) => ({
                value: st,
                label: PLAN_STATUS_LABELS[st],
              }))}
              className="w-full"
            />
          </StudioPropertyRow>

          <StudioPropertyRow label="Squad">
            <VelumSelect
              variant="inline"
              ariaLabel="Work item squad"
              value={item.squadId}
              onChange={(val) => onUpdate({ squadId: val })}
              options={state.squads.map((sq) => ({
                value: sq.id,
                label: sq.name,
              }))}
              className="w-full"
            />
          </StudioPropertyRow>

          <StudioPropertyRow label="Priority">
            <VelumSelect
              variant="inline"
              ariaLabel="Work item priority"
              value={item.priority}
              onChange={(val) => onUpdate({ priority: val as PlanPriority })}
              options={(['p0', 'p1', 'p2', 'p3'] as PlanPriority[]).map((p) => ({
                value: p,
                label: PLAN_PRIORITY_LABELS[p],
              }))}
              className="w-full"
            />
          </StudioPropertyRow>

          <StudioPropertyRow label="Owner">
            <div className="flex items-center gap-1 w-full min-w-0">
              {customOwnerMode ? (
                <input
                  type="text"
                  data-testid="inspector-owner-input"
                  aria-label="Assignee name"
                  value={item.owner}
                  onChange={(e) => onUpdate({ owner: e.target.value })}
                  placeholder="Assignee name…"
                  className="flex-1 min-w-0 h-7 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] px-2 text-[12.5px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent-brand)]"
                />
              ) : (
                <VelumSelect
                  variant="inline"
                  ariaLabel="Owner"
                  testId="inspector-owner-select"
                  value={ownerOptions.includes(item.owner) ? item.owner : 'Unassigned'}
                  onChange={(val) => {
                    if (val === '__custom__') {
                      setCustomOwnerMode(true);
                    } else {
                      onUpdate({ owner: val });
                    }
                  }}
                  options={[
                    ...ownerOptions.map((owner) => ({ value: owner, label: owner })),
                    { value: 'Unassigned', label: 'Unassigned' },
                    { value: '__custom__', label: '+ Custom assignee…' },
                  ]}
                  className="flex-1 min-w-0"
                />
              )}
              <button
                type="button"
                onClick={() => setCustomOwnerMode((v) => !v)}
                className="text-[11px] font-medium text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] px-1.5 py-0.5 rounded-[6px] hover:bg-[var(--velum-surface-muted)] shrink-0 cursor-pointer"
              >
                {customOwnerMode ? 'List' : 'Edit'}
              </button>
            </div>
          </StudioPropertyRow>

          <StudioPropertyRow label="Points">
            <div className="flex items-center gap-1.5 w-full">
              <div className="flex items-center gap-1 flex-1">
                <span className="text-[11px] font-medium text-[var(--velum-ink-muted)]">Est</span>
                <input
                  type="number"
                  aria-label="Estimated points"
                  min={0}
                  max={100}
                  value={item.points}
                  onChange={(e) =>
                    onUpdate({ points: Math.max(0, parseInt(e.target.value || '0', 10) || 0) })
                  }
                  className="w-full h-7 rounded-[6px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] focus:border-[var(--velum-accent-brand)] focus:ring-2 focus:ring-[var(--velum-accent-ring)] px-2 text-[12px] tabular-nums focus:outline-none transition-colors"
                />
              </div>
              <div className="flex items-center gap-1 flex-1">
                <span className="text-[11px] font-medium text-[var(--velum-ink-muted)]">Act</span>
                <input
                  type="number"
                  aria-label="Actual points"
                  min={0}
                  max={100}
                  placeholder="—"
                  value={item.actualPoints ?? ''}
                  onChange={(e) =>
                    onUpdate({
                      actualPoints:
                        e.target.value === ''
                          ? undefined
                          : Math.max(0, parseInt(e.target.value, 10) || 0),
                    })
                  }
                  className="w-full h-7 rounded-[6px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] focus:border-[var(--velum-accent-brand)] focus:ring-2 focus:ring-[var(--velum-accent-ring)] px-2 text-[12px] tabular-nums focus:outline-none transition-colors"
                />
              </div>
            </div>
          </StudioPropertyRow>

          {item.kind !== 'epic' && (
            <StudioPropertyRow label="Parent Epic">
              <VelumSelect
                variant="inline"
                ariaLabel="Parent Epic"
                testId="inspector-parent-epic"
                value={item.parentEpicId || ''}
                onChange={(val) => onUpdate({ parentEpicId: val || undefined })}
                options={[
                  { value: '', label: 'None (Standalone)' },
                  ...epicOptions.map((ep) => ({
                    value: ep.id,
                    label: `${ep.key} · ${ep.title}`,
                  })),
                ]}
                className="w-full"
              />
            </StudioPropertyRow>
          )}

          <StudioPropertyRow label="Schedule">
            <div className="flex items-center gap-1.5 w-full">
              <div className="flex items-center gap-1 flex-1">
                <span className="text-[11px] font-medium text-[var(--velum-ink-muted)]">W</span>
                <input
                  type="number"
                  aria-label="Start week"
                  min={1}
                  max={20}
                  value={item.startWeek + 1}
                  onChange={(e) =>
                    onUpdate({
                      startWeek: Math.max(0, (parseInt(e.target.value || '1', 10) || 1) - 1),
                    })
                  }
                  className="w-full h-7 rounded-[6px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] focus:border-[var(--velum-accent-brand)] focus:ring-2 focus:ring-[var(--velum-accent-ring)] px-1.5 text-[12px] tabular-nums focus:outline-none transition-colors"
                />
              </div>
              <div className="flex items-center gap-1 flex-1">
                <span className="text-[11px] font-medium text-[var(--velum-ink-muted)]">Dur</span>
                <input
                  type="number"
                  aria-label="Duration weeks"
                  min={1}
                  max={12}
                  value={item.durationWeeks}
                  onChange={(e) =>
                    onUpdate({
                      durationWeeks: Math.max(1, parseInt(e.target.value || '1', 10) || 1),
                    })
                  }
                  className="w-full h-7 rounded-[6px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] focus:border-[var(--velum-accent-brand)] focus:ring-2 focus:ring-[var(--velum-accent-ring)] px-1.5 text-[12px] tabular-nums focus:outline-none transition-colors"
                />
              </div>
              <span className="text-[11px] text-[var(--velum-ink-muted)] shrink-0 tabular-nums">
                {formatWeekLabel(item.startWeek, state.quarterStartIso)}→{formatWeekLabel(item.startWeek + item.durationWeeks - 1, state.quarterStartIso)}
              </span>
            </div>
          </StudioPropertyRow>

          <StudioPropertyRow label="Target Date">
            <input
              type="date"
              aria-label="Target date"
              data-testid="inspector-target-date"
              value={getItemTargetDateIso(item, state.quarterStartIso)}
              onChange={(e) => onUpdate({ targetDateIso: e.target.value || undefined })}
              className="w-full h-7 rounded-[6px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] focus:border-[var(--velum-accent-brand)] focus:ring-2 focus:ring-[var(--velum-accent-ring)] px-2 text-[12px] tabular-nums text-[var(--velum-ink)] focus:outline-none transition-colors"
            />
          </StudioPropertyRow>

          {item.kind === 'milestone' && (() => {
            const cd = evaluateMilestoneCountdown(item, state.items, state.quarterStartIso);
            return (
              <div
                data-testid="inspector-milestone-readiness"
                className="mt-2 rounded-[8px] bg-[var(--velum-surface-muted)]/70 p-2.5 space-y-1.5"
              >
                <div className="flex items-center justify-between text-[11px] tabular-nums">
                  <span
                    className={`font-semibold ${
                      cd.status === 'overdue'
                        ? 'text-[var(--velum-danger)]'
                        : cd.status === 'soon'
                        ? 'text-[var(--velum-brass)]'
                        : 'text-[var(--velum-pine)]'
                    }`}
                  >
                    ◆ {cd.countdownLabel}
                  </span>
                  <span className="text-[var(--velum-ink-muted)]">{cd.readinessPct}% ready</span>
                </div>
                <div className="h-1.5 rounded-full bg-[var(--velum-border)] overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      cd.readinessPct >= 80
                        ? 'bg-[var(--velum-pine)]'
                        : cd.status === 'overdue'
                        ? 'bg-[var(--velum-danger)]'
                        : 'bg-[var(--velum-accent-brand)]'
                    }`}
                    style={{ width: `${cd.readinessPct}%` }}
                  />
                </div>
              </div>
            );
          })()}
          {item.kind === 'epic' && (() => {
            const rollup = computeEpicRollup(item, state.items);
            if (rollup.childCount === 0) return null;
            return (
              <div
                data-testid="inspector-epic-rollup"
                className="mt-2 rounded-[8px] bg-[var(--velum-surface-muted)]/70 p-2.5 space-y-1.5"
              >
                <div className="flex items-center justify-between text-[11px] tabular-nums">
                  <span className="font-semibold text-[var(--velum-ink)]">
                    Epic Rollup · {rollup.childCount} child{rollup.childCount === 1 ? '' : 'ren'}
                  </span>
                  <span className="text-[var(--velum-pine)] font-semibold">
                    {rollup.completedPoints}/{rollup.totalPoints}p ({rollup.completionPct}%)
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-[var(--velum-border)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--velum-pine)]"
                    style={{ width: `${rollup.completionPct}%` }}
                  />
                </div>
                <div className="text-[11px] text-[var(--velum-ink-muted)] tabular-nums">
                  Span: {formatWeekLabel(rollup.minStartWeek, state.quarterStartIso)} → {formatWeekLabel(Math.max(rollup.minStartWeek, rollup.maxEndWeek - 1), state.quarterStartIso)}
                </div>
              </div>
            );
          })()}
        </div>

        {/* Sub-Tasks Checklist */}
        <div className="pt-3 border-t border-[var(--velum-border)] space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11.5px] font-medium text-[var(--velum-ink-muted)]">
              Sub-tasks ({subtaskProg.done}/{subtaskProg.total})
            </span>
            {subtaskProg.total > 0 && (
              <span className="text-[11px] font-semibold tabular-nums text-[var(--velum-ink)]">
                {subtaskProg.pct}%
              </span>
            )}
          </div>

          {subtaskProg.total > 0 && (
            <div className="h-1 rounded-full bg-[var(--velum-border)] overflow-hidden">
              <div
                className="h-full bg-[var(--velum-accent-brand)] transition-all"
                style={{ width: `${subtaskProg.pct}%` }}
              />
            </div>
          )}

          <div className="space-y-1">
            {(item.subtasks || []).map((st) => (
              <div
                key={st.id}
                className="flex items-center justify-between gap-2 text-[12px] bg-[var(--velum-surface-muted)]/60 rounded-[6px] px-2.5 py-1.5"
              >
                <CalqueCheckbox
                  checked={st.done}
                  onChange={() => {
                    playTactileSound('tick');
                    handleToggleSubtask(st.id);
                  }}
                  className="min-w-0 flex-1"
                  label={
                    <span className={st.done ? 'line-through opacity-55 truncate' : 'truncate'}>
                      {st.title}
                    </span>
                  }
                />
                <div className="flex items-center gap-1 shrink-0">
                  {onPromoteSubtask && (
                    <button
                      type="button"
                      data-testid={`inspector-subtask-promote-${st.id}`}
                      onClick={() => onPromoteSubtask(item.id, st.id)}
                      title="Promote subtask to standalone ticket"
                      aria-label={`Promote subtask ${st.title} to ticket`}
                      className="opacity-55 hover:opacity-100 hover:text-[var(--velum-accent-brand)] cursor-pointer p-0.5"
                    >
                      <ArrowUpRight className="w-3 h-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDeleteSubtask(st.id)}
                    aria-label={`Remove subtask ${st.title}`}
                    className="opacity-50 hover:opacity-100 hover:text-[var(--velum-danger)] cursor-pointer p-0.5"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddSubtask} className="flex items-center gap-1.5 pt-0.5">
            <input
              type="text"
              data-testid="inspector-subtask-input"
              aria-label="Subtask title"
              value={newSubtaskTitle}
              onChange={(e) => setNewSubtaskTitle(e.target.value)}
              placeholder="Add sub-task checklist item…"
              className="flex-1 min-w-0 h-7 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 px-2.5 text-[12px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:border-[var(--velum-accent-brand)]"
            />
            <button
              type="submit"
              data-testid="inspector-subtask-add"
              disabled={!newSubtaskTitle.trim()}
              className="h-7 px-2.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[11.5px] font-medium disabled:opacity-40 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>

        {/* Customer Requests & ARR */}
        <div className="pt-3 border-t border-[var(--velum-border)] space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11.5px] font-medium text-[var(--velum-ink-muted)] inline-flex items-center gap-1">
              <DollarSign className="w-3 h-3 text-[var(--velum-pine)]" /> Customer demand
            </span>
            <span className="text-[11px] font-semibold text-[var(--velum-pine)] tabular-nums">
              {formatUsdCompact(totalArr)} ARR · RICE {riceScore}
            </span>
          </div>

          {(item.customerRequests || []).length > 0 && (
            <div className="space-y-1.5">
              {(item.customerRequests || []).map((req) => (
                <div
                  key={req.id}
                  className="rounded-[8px] bg-[var(--velum-surface-muted)]/70 p-2 text-[11.5px]"
                >
                  <div className="flex items-center justify-between gap-2 font-semibold">
                    <span>{req.accountName}</span>
                    <span className="text-[var(--velum-pine)] tabular-nums">
                      {formatUsdCompact(req.arrUsd)}
                    </span>
                  </div>
                  <p className="text-[var(--velum-ink-secondary)] mt-0.5 leading-snug">“{req.quote}”</p>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleAddCustomerRequest} className="space-y-1.5 pt-0.5">
            <div className="grid grid-cols-3 gap-1.5">
              <input
                type="text"
                data-testid="inspector-customer-account"
                  aria-label="Account name"
                value={newAccountName}
                onChange={(e) => setNewAccountName(e.target.value)}
                placeholder="Account name"
                className="col-span-2 h-7 rounded-[6px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] focus:border-[var(--velum-accent-brand)] focus:ring-2 focus:ring-[var(--velum-accent-ring)] px-2 text-[11.5px] focus:outline-none"
              />
              <input
                type="number"
                  aria-label="Annual recurring revenue in US dollars"
                value={newAccountArr}
                onChange={(e) => setNewAccountArr(e.target.value)}
                placeholder="ARR $"
                className="h-7 rounded-[6px] border border-transparent hover:border-[var(--velum-border)] focus:border-[var(--velum-accent-brand)] bg-[var(--velum-surface-muted)]/70 px-2 text-[11.5px] tabular-nums focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                  aria-label="Customer quote or deal blocker"
                value={newAccountQuote}
                onChange={(e) => setNewAccountQuote(e.target.value)}
                placeholder="Customer quote or deal blocker..."
                className="flex-1 h-7 rounded-[6px] border border-transparent hover:border-[var(--velum-border)] focus:border-[var(--velum-accent-brand)] bg-[var(--velum-surface-muted)]/70 px-2 text-[11.5px] focus:outline-none"
              />
              <button
                type="submit"
                data-testid="inspector-customer-add"
                disabled={!newAccountName.trim()}
                className="h-7 px-2.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[11px] font-medium disabled:opacity-40 cursor-pointer transition-colors"
              >
                Add
              </button>
            </div>
          </form>
        </div>

        {/* Developer Links, Git Branch & Recurrence */}
        <div className="space-y-2 pt-3 border-t border-[var(--velum-border)]">
          <div className="flex items-center justify-between">
            <span className="text-[11.5px] font-medium text-[var(--velum-ink-muted)] inline-flex items-center gap-1">
              <GitBranch className="w-3 h-3" /> Developer &amp; release links
            </span>
            <button
              type="button"
              data-testid="inspector-copy-branch"
              onClick={handleCopyBranch}
              className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-[6px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
            >
              {branchCopied ? <Check className="w-3 h-3 text-[var(--velum-pine)]" /> : <Copy className="w-3 h-3" />}
              {branchCopied ? 'Copied' : 'Copy Branch'}
            </button>
          </div>
          <div className="px-2.5 py-1.5 rounded-[6px] bg-[var(--velum-surface-muted)] tabular-nums text-[11px] truncate text-[var(--velum-ink-secondary)]">
            {gitBranch}
          </div>

          <StudioPropertyRow label="Release">
            <input
              type="text"
              aria-label="Release version"
              placeholder="v2.4.0"
              value={item.releaseVersion || ''}
              onChange={(e) => onUpdate({ releaseVersion: e.target.value || undefined })}
              className="w-full h-7 rounded-[6px] border border-transparent hover:border-[var(--velum-border)] focus:border-[var(--velum-accent-brand)] bg-transparent hover:bg-[var(--velum-surface-muted)]/60 px-2 tabular-nums text-[12px] focus:outline-none"
            />
          </StudioPropertyRow>

          <StudioPropertyRow label="Recurrence">
            <VelumSelect
              variant="inline"
              ariaLabel="Recurrence"
              value={item.recurrence || 'none'}
              onChange={(val) => onUpdate({ recurrence: val as PlanRecurrence })}
              options={[
                { value: 'none', label: 'One-time' },
                { value: 'weekly', label: 'Weekly' },
                { value: 'biweekly', label: 'Biweekly' },
                { value: 'monthly', label: 'Monthly' },
              ]}
              className="w-full"
            />
          </StudioPropertyRow>

          <StudioPropertyRow label="Git PR URL">
            <input
              type="url"
              aria-label="Pull request URL"
              placeholder="https://github.com/org/repo/pull/..."
              value={item.prUrl || ''}
              onChange={(e) => onUpdate({ prUrl: e.target.value || undefined })}
              className="w-full h-7 rounded-[6px] border border-transparent hover:border-[var(--velum-border)] focus:border-[var(--velum-accent-brand)] bg-transparent hover:bg-[var(--velum-surface-muted)]/60 px-2 text-[12px] focus:outline-none"
            />
          </StudioPropertyRow>
        </div>

        {/* Custom Fields */}
        {(state.customFieldDefs || []).length > 0 && (
          <div className="space-y-0.5 pt-3 border-t border-[var(--velum-border)]">
            {(state.customFieldDefs || []).map((cf) => (
              <StudioPropertyRow key={cf.id} label={cf.name}>
                {cf.type === 'select' && cf.options ? (
                  <VelumSelect
                    variant="inline"
                    ariaLabel={cf.name}
                    value={String(item.customFields?.[cf.id] ?? '')}
                    onChange={(val) =>
                      onUpdate({
                        customFields: { ...(item.customFields || {}), [cf.id]: val },
                      })
                    }
                    options={[
                      { value: '', label: '—' },
                      ...cf.options.map((opt) => ({ value: opt, label: opt })),
                    ]}
                    className="w-full"
                  />
                ) : (
                  <input
                    type={cf.type === 'number' ? 'number' : 'text'}
                      aria-label={cf.name}
                    value={String(item.customFields?.[cf.id] ?? '')}
                    onChange={(e) =>
                      onUpdate({
                        customFields: {
                          ...(item.customFields || {}),
                          [cf.id]: cf.type === 'number' ? Number(e.target.value) || 0 : e.target.value,
                        },
                      })
                    }
                    className="w-full h-7 rounded-[6px] border border-transparent hover:border-[var(--velum-border)] focus:border-[var(--velum-accent-brand)] bg-transparent hover:bg-[var(--velum-surface-muted)]/60 px-2 text-[12px] focus:outline-none"
                  />
                )}
              </StudioPropertyRow>
            ))}
          </div>
        )}

        {/* Finish-to-Start Dependencies */}
        <div className="space-y-2.5 pt-3 border-t border-[var(--velum-border)]">
          <div className="flex items-center justify-between">
            <span className="text-[11.5px] font-medium text-[var(--velum-ink-muted)]">
              Blocked by ({item.dependencies.length})
            </span>
            {itemConflicts.length > 0 && (
              <span className="text-[11px] text-[var(--velum-danger)] font-medium">
                {itemConflicts.length} overlap conflict
              </span>
            )}
          </div>

          {item.dependencies.length > 0 ? (
            <div className="space-y-1.5">
              {item.dependencies.map((depId) => {
                const blocker = state.items.find((i) => i.id === depId);
                if (!blocker) return null;
                const edge = itemConflicts.find((e) => e.fromId === depId);
                return (
                  <div
                    key={depId}
                    className={`rounded-[8px] border px-2.5 py-2 flex items-center justify-between gap-2 text-[12px] ${
                      edge
                        ? 'border-[var(--velum-danger)]/50 bg-[var(--velum-danger-soft)]'
                        : 'border-transparent bg-[var(--velum-surface-muted)]/70'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-medium truncate">
                        {blocker.key} · {blocker.title}
                      </div>
                      {edge && (
                        <div className="tabular-nums text-[11px] text-[var(--velum-danger)]">
                          Overlaps by {edge.overlapWeeks}w
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdate({
                          dependencies: item.dependencies.filter((id) => id !== depId),
                        })
                      }
                      className="text-[11px] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer shrink-0"
                    >
                      Remove
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-[12px] text-[var(--velum-ink-muted)]">No upstream blockers assigned.</p>
          )}

          {eligibleBlockers.length > 0 && (() => {
            const bq = blockerSearch.trim().toLowerCase();
            const filteredBlockers = bq
              ? eligibleBlockers.filter((c) => c.key.toLowerCase().includes(bq) || c.title.toLowerCase().includes(bq))
              : eligibleBlockers;
            return (
              <div className="space-y-1">
                {eligibleBlockers.length > 6 && (
                  <input
                    type="text"
                      aria-label="Filter upstream blockers"
                    value={blockerSearch}
                    onChange={(e) => setBlockerSearch(e.target.value)}
                    placeholder="Filter blockers by key or title…"
                    className="w-full h-7 rounded-[6px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] px-2 text-[11px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:border-[var(--velum-accent-brand)] focus:ring-2 focus:ring-[var(--velum-accent-ring)]"
                  />
                )}
                <div className="flex items-center gap-1.5">
                  <VelumSelect
                    ariaLabel="Add upstream blocker"
                    compact
                    className="flex-1 min-w-0"
                    placeholder="Add blocker (cycle-safe)…"
                    value={blockerToAdd}
                    onChange={(val) => setBlockerToAdd(val)}
                    options={[
                      { value: '', label: 'Add blocker (cycle-safe)…' },
                      ...filteredBlockers.map((cand) => ({
                        value: cand.id,
                        label: `${cand.key} · ${cand.title}`,
                      })),
                    ]}
                  />
                  <button
                    type="button"
                    disabled={!blockerToAdd}
                    onClick={() => {
                      if (!blockerToAdd) return;
                      onUpdate({ dependencies: [...item.dependencies, blockerToAdd] });
                      setBlockerToAdd('');
                      setBlockerSearch('');
                    }}
                    className="h-7 px-2.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[11.5px] font-medium disabled:opacity-40 cursor-pointer"
                  >
                    Link
                  </button>
                </div>
              </div>
            );
          })()}

          {/* Downstream "Blocks" Management */}
          <div className="pt-2.5 mt-2 border-t border-[var(--velum-border)] space-y-2">
            <span className="text-[11.5px] font-medium text-[var(--velum-ink-muted)] block">
              Blocks (downstream · {downstreamBlockedItems.length})
            </span>
            {downstreamBlockedItems.length > 0 ? (
              <div className="space-y-1.5">
                {downstreamBlockedItems.map((down) => (
                  <div
                    key={down.id}
                    className="rounded-[8px] border border-transparent bg-[var(--velum-surface-muted)]/70 px-2.5 py-2 flex items-center justify-between gap-2 text-[12px]"
                  >
                    <span className="font-medium truncate">
                      {down.key} · {down.title}
                    </span>
                    {onUpdateAnyItem && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateAnyItem(down.id, {
                            dependencies: (down.dependencies || []).filter((id) => id !== item.id),
                          })
                        }
                        className="text-[11px] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer shrink-0"
                      >
                        Unlink
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[12px] text-[var(--velum-ink-muted)]">No downstream items blocked by this work item.</p>
            )}
            {onUpdateAnyItem && eligibleDownstreamTargets.length > 0 && (() => {
              const dq = downstreamSearch.trim().toLowerCase();
              const filteredTargets = dq
                ? eligibleDownstreamTargets.filter((c) => c.key.toLowerCase().includes(dq) || c.title.toLowerCase().includes(dq))
                : eligibleDownstreamTargets;
              return (
                <div className="space-y-1">
                  {eligibleDownstreamTargets.length > 6 && (
                    <input
                      type="text"
                        aria-label="Filter downstream tasks"
                      value={downstreamSearch}
                      onChange={(e) => setDownstreamSearch(e.target.value)}
                      placeholder="Filter downstream items by key or title…"
                      className="w-full h-7 rounded-[6px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] px-2 text-[11px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:border-[var(--velum-accent-brand)] focus:ring-2 focus:ring-[var(--velum-accent-ring)]"
                    />
                  )}
                  <div className="flex items-center gap-1.5">
                    <VelumSelect
                      ariaLabel="Add downstream item blocked by this item"
                      testId="inspector-blocks-select"
                      compact
                      className="flex-1 min-w-0"
                      placeholder="Blocks item (cycle-safe)…"
                      value={downstreamToAdd}
                      onChange={(val) => setDownstreamToAdd(val)}
                      options={[
                        { value: '', label: 'Blocks item (cycle-safe)…' },
                        ...filteredTargets.map((cand) => ({
                          value: cand.id,
                          label: `${cand.key} · ${cand.title}`,
                        })),
                      ]}
                    />
                    <button
                      type="button"
                      data-testid="inspector-blocks-link-btn"
                      disabled={!downstreamToAdd}
                      onClick={() => {
                        const target = state.items.find((i) => i.id === downstreamToAdd);
                        if (!target) return;
                        onUpdateAnyItem(target.id, {
                          dependencies: Array.from(new Set([...(target.dependencies || []), item.id])),
                        });
                        setDownstreamToAdd('');
                        setDownstreamSearch('');
                      }}
                      className="h-7 px-2.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[11.5px] font-medium disabled:opacity-40 cursor-pointer"
                    >
                      Link
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>

        {/* Cross-App Linked Calque Board */}
        <div className="space-y-2 pt-3 border-t border-[var(--velum-border)]">
          <span className="text-[11.5px] font-medium text-[var(--velum-ink-muted)] block">
            Linked Calque Studio board
          </span>
          <VelumSelect
            variant="inline"
            ariaLabel="Link sibling Calque board"
            value={item.linkedBoardId || ''}
            onChange={(val) => onUpdate({ linkedBoardId: val || undefined })}
            options={[
              { value: '', label: 'None linked' },
              ...allScenes
                .filter((s) => !s.isTrashed)
                .map((s) => {
                  const sub = SUB_APP_DEFINITIONS[resolveSceneSubApp(s)].name;
                  return { value: s.id, label: `[${sub}] ${s.title}` };
                }),
            ]}
            className="w-full"
          />

          {linkedScene && (
            <button
              type="button"
              onClick={() => onOpenLinkedScene(linkedScene.id)}
              className="w-full h-8 px-3 rounded-[7px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[12px] font-medium inline-flex items-center justify-between cursor-pointer transition-colors"
            >
              <span className="truncate">Open {linkedScene.title}</span>
              <IconArrowRight size={13} />
            </button>
          )}
        </div>
      </div>
    </StudioInspectorDrawer>
  );
}
