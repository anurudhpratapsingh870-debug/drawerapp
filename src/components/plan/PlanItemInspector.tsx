import React, { useState } from 'react';
import { Check, Clock, Copy, DollarSign, GitBranch, Plus, Trash2 } from 'lucide-react';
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
  computeRiceScore,
  computeSubtaskProgress,
  computeTotalCustomerArr,
  evaluateItemSla,
  evaluateMilestoneCountdown,
  formatUsdCompact,
  formatWeekLabel,
  getItemTargetDateIso,
  wouldCreateDependencyCycle,
} from '../../utils/planEngine';
import { SUB_APP_DEFINITIONS, resolveSceneSubApp } from '../../utils/subAppEngine';
import { IconArrowRight, IconClose } from '../icons/VelumIcons';

interface PlanItemInspectorProps {
  item: PlanItem;
  state: PlanState;
  analysis: PlanDependencyAnalysis;
  allScenes: SceneDocument[];
  onClose: () => void;
  onUpdate: (patch: Partial<PlanItem>) => void;
  onUpdateAnyItem?: (targetId: string, patch: Partial<PlanItem>) => void;
  onDelete: () => void;
  onOpenLinkedScene: (sceneId: string) => void;
}

const DEFAULT_TEAM_OWNERS = ['Maya R.', 'Leo K.', 'Priya N.', 'Sam T.', 'Jordan L.'];

export function PlanItemInspector({
  item,
  state,
  analysis,
  allScenes,
  onClose,
  onUpdate,
  onUpdateAnyItem,
  onDelete,
  onOpenLinkedScene,
}: PlanItemInspectorProps) {
  const [blockerToAdd, setBlockerToAdd] = useState('');
  const [downstreamToAdd, setDownstreamToAdd] = useState('');
  const [customOwnerMode, setCustomOwnerMode] = useState(false);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [newAccountName, setNewAccountName] = useState('');
  const [newAccountArr, setNewAccountArr] = useState('50000');
  const [newAccountQuote, setNewAccountQuote] = useState('');
  const [branchCopied, setBranchCopied] = useState(false);

  const ownerOptions = Array.from(
    new Set([
      ...DEFAULT_TEAM_OWNERS,
      ...state.items.map((i) => i.owner).filter((o) => Boolean(o && o !== 'Unassigned')),
      ...(item.owner && item.owner !== 'Unassigned' ? [item.owner] : []),
    ])
  ).sort((a, b) => a.localeCompare(b));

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
    <aside
      data-testid="plan-item-inspector"
      aria-label="Work Item Inspector"
      className="w-full sm:w-[380px] shrink-0 border-l border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] flex flex-col h-full overflow-hidden"
    >
      <div className="px-4 py-3 border-b border-[#e6e6e6] dark:border-[#2a2a2e] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-mono text-[11px] uppercase tracking-[0.06em] opacity-70">
            {item.key}
          </span>
          <span className="font-mono text-[10px] uppercase opacity-55">· {item.kind}</span>
          {sla.status !== 'none' && (
            <span
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold ${
                sla.status === 'breached'
                  ? 'bg-red-100 text-[#dc2626] dark:bg-red-950/60 dark:text-red-300'
                  : sla.status === 'at_risk'
                  ? 'bg-amber-100 text-[#d97706] dark:bg-amber-950/60 dark:text-amber-300'
                  : 'bg-emerald-100 text-[#16a34a] dark:bg-emerald-950/40 dark:text-emerald-300'
              }`}
            >
              <Clock className="w-2.5 h-2.5" />
              {sla.label}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close inspector"
          className="w-8 h-8 rounded-full hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] flex items-center justify-center cursor-pointer"
        >
          <IconClose size={15} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5 text-[13px]">
        {/* Title & Description */}
        <div className="space-y-2.5">
          <label className="block space-y-1">
            <span className="font-mono text-[10.5px] uppercase tracking-[0.05em] opacity-65">
              Title
            </span>
            <input
              type="text"
              data-testid="inspector-item-title"
              value={item.title}
              onChange={(e) => onUpdate({ title: e.target.value })}
              className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-3 py-2 text-[14px] font-semibold focus:outline-none focus:border-[#000000] dark:focus:border-[#ffffff]"
            />
          </label>

          <label className="block space-y-1">
            <span className="font-mono text-[10.5px] uppercase tracking-[0.05em] opacity-65">
              Scope &amp; Acceptance Notes
            </span>
            <textarea
              rows={3}
              value={item.description}
              onChange={(e) => onUpdate({ description: e.target.value })}
              className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-3 py-2 text-[12.5px] leading-relaxed focus:outline-none focus:border-[#000000] dark:focus:border-[#ffffff]"
            />
          </label>
        </div>

        {/* Core Metadata Grid */}
        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="font-mono text-[10.5px] uppercase opacity-65">Type</span>
            <select
              value={item.kind}
              onChange={(e) => onUpdate({ kind: e.target.value as PlanItemKind })}
              className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2.5 py-2 text-[12.5px]"
            >
              <option value="epic" className="text-[#000000]">Epic</option>
              <option value="task" className="text-[#000000]">Task</option>
              <option value="milestone" className="text-[#000000]">Milestone ◆</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-mono text-[10.5px] uppercase opacity-65">Status</span>
            <select
              value={item.status}
              onChange={(e) => onUpdate({ status: e.target.value as PlanStatus })}
              className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2.5 py-2 text-[12.5px]"
            >
              {PLAN_ALL_STATUSES.map((st) => (
                <option key={st} value={st} className="text-[#000000]">
                  {PLAN_STATUS_LABELS[st]}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-mono text-[10.5px] uppercase opacity-65">Squad</span>
            <select
              value={item.squadId}
              onChange={(e) => onUpdate({ squadId: e.target.value })}
              className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2.5 py-2 text-[12.5px]"
            >
              {state.squads.map((sq) => (
                <option key={sq.id} value={sq.id} className="text-[#000000]">
                  {sq.name}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-mono text-[10.5px] uppercase opacity-65">Priority</span>
            <select
              value={item.priority}
              onChange={(e) => onUpdate({ priority: e.target.value as PlanPriority })}
              className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2.5 py-2 text-[12.5px]"
            >
              {(['p0', 'p1', 'p2', 'p3'] as PlanPriority[]).map((p) => (
                <option key={p} value={p} className="text-[#000000]">
                  {PLAN_PRIORITY_LABELS[p]}
                </option>
              ))}
            </select>
          </label>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10.5px] uppercase opacity-65">Owner</span>
              <button
                type="button"
                onClick={() => setCustomOwnerMode((v) => !v)}
                className="font-mono text-[10px] underline opacity-65 hover:opacity-100 cursor-pointer"
              >
                {customOwnerMode ? 'Pick list' : 'Custom'}
              </button>
            </div>
            {customOwnerMode ? (
              <input
                type="text"
                data-testid="inspector-owner-input"
                value={item.owner}
                onChange={(e) => onUpdate({ owner: e.target.value })}
                placeholder="Assignee name…"
                className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2.5 py-2 text-[12.5px]"
              />
            ) : (
              <select
                aria-label="Owner"
                data-testid="inspector-owner-select"
                value={ownerOptions.includes(item.owner) ? item.owner : 'Unassigned'}
                onChange={(e) => {
                  if (e.target.value === '__custom__') {
                    setCustomOwnerMode(true);
                  } else {
                    onUpdate({ owner: e.target.value });
                  }
                }}
                className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2.5 py-2 text-[12.5px]"
              >
                {ownerOptions.map((owner) => (
                  <option key={owner} value={owner} className="text-[#000000]">
                    {owner}
                  </option>
                ))}
                <option value="Unassigned" className="text-[#000000]">
                  Unassigned
                </option>
                <option value="__custom__" className="text-[#000000]">
                  + Custom assignee…
                </option>
              </select>
            )}
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <label className="space-y-1">
              <span className="font-mono text-[10px] uppercase opacity-65">Est Pts</span>
              <input
                type="number"
                min={0}
                max={100}
                value={item.points}
                onChange={(e) =>
                  onUpdate({ points: Math.max(0, parseInt(e.target.value || '0', 10) || 0) })
                }
                className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2 py-2 font-mono text-[12px]"
              />
            </label>
            <label className="space-y-1">
              <span className="font-mono text-[10px] uppercase opacity-65">Actual</span>
              <input
                type="number"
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
                className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2 py-2 font-mono text-[12px]"
              />
            </label>
          </div>

          {item.kind !== 'epic' && (
            <label className="col-span-2 space-y-1">
              <span className="font-mono text-[10.5px] uppercase opacity-65">Parent Epic</span>
              <select
                aria-label="Parent Epic"
                data-testid="inspector-parent-epic"
                value={item.parentEpicId || ''}
                onChange={(e) => onUpdate({ parentEpicId: e.target.value || undefined })}
                className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2.5 py-2 text-[12.5px]"
              >
                <option value="" className="text-[#000000]">
                  Standalone / No Parent Epic
                </option>
                {epicOptions.map((ep) => (
                  <option key={ep.id} value={ep.id} className="text-[#000000]">
                    {ep.key} · {ep.title}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        {/* Sub-Tasks Checklist */}
        <div className="rounded-[16px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10.5px] uppercase tracking-[0.05em] opacity-70">
              Sub-Tasks ({subtaskProg.done}/{subtaskProg.total})
            </span>
            {subtaskProg.total > 0 && (
              <span className="font-mono text-[11px] font-semibold tabular-nums">
                {subtaskProg.pct}%
              </span>
            )}
          </div>

          {subtaskProg.total > 0 && (
            <div className="h-1.5 rounded-full bg-[#e6e6e6] dark:bg-[#2a2a2e] overflow-hidden">
              <div
                className="h-full bg-[#000000] dark:bg-[#ffffff] transition-all"
                style={{ width: `${subtaskProg.pct}%` }}
              />
            </div>
          )}

          <div className="space-y-1.5">
            {(item.subtasks || []).map((st) => (
              <div
                key={st.id}
                className="flex items-center justify-between gap-2 text-[12px] bg-[#ffffff] dark:bg-[#141416] rounded-[8px] px-2.5 py-1.5 border border-[#e6e6e6] dark:border-[#2a2a2e]"
              >
                <label className="flex items-center gap-2 cursor-pointer min-w-0 flex-1">
                  <input
                    type="checkbox"
                    checked={st.done}
                    onChange={() => handleToggleSubtask(st.id)}
                    className="accent-black dark:accent-white shrink-0"
                  />
                  <span className={st.done ? 'line-through opacity-55 truncate' : 'truncate'}>
                    {st.title}
                  </span>
                </label>
                <button
                  type="button"
                  onClick={() => handleDeleteSubtask(st.id)}
                  aria-label={`Remove subtask ${st.title}`}
                  className="opacity-50 hover:opacity-100 hover:text-[#dc2626] shrink-0"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddSubtask} className="flex items-center gap-1.5 pt-1">
            <input
              type="text"
              data-testid="inspector-subtask-input"
              value={newSubtaskTitle}
              onChange={(e) => setNewSubtaskTitle(e.target.value)}
              placeholder="Add sub-task checklist item…"
              className="flex-1 min-w-0 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] px-2.5 py-1.5 text-[12px]"
            />
            <button
              type="submit"
              data-testid="inspector-subtask-add"
              disabled={!newSubtaskTitle.trim()}
              className="h-8 px-2.5 rounded-[8px] bg-[#000000] dark:bg-[#ffffff] text-[#ffffff] dark:text-[#000000] text-[11.5px] font-semibold disabled:opacity-40 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>

        {/* Customer Requests & ARR */}
        <div className="rounded-[16px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10.5px] uppercase tracking-[0.05em] opacity-70 inline-flex items-center gap-1">
              <DollarSign className="w-3 h-3 text-[#16a34a]" /> Customer Demand
            </span>
            <span className="font-mono text-[11px] font-semibold text-[#16a34a] dark:text-emerald-400 tabular-nums">
              {formatUsdCompact(totalArr)} ARR · RICE {riceScore}
            </span>
          </div>

          {(item.customerRequests || []).length > 0 && (
            <div className="space-y-1.5">
              {(item.customerRequests || []).map((req) => (
                <div
                  key={req.id}
                  className="rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] p-2 text-[11.5px]"
                >
                  <div className="flex items-center justify-between gap-2 font-semibold">
                    <span>{req.accountName}</span>
                    <span className="font-mono text-[#16a34a] dark:text-emerald-400">
                      {formatUsdCompact(req.arrUsd)}
                    </span>
                  </div>
                  <p className="opacity-70 mt-0.5 leading-snug">“{req.quote}”</p>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleAddCustomerRequest} className="space-y-1.5 pt-1">
            <div className="grid grid-cols-3 gap-1.5">
              <input
                type="text"
                data-testid="inspector-customer-account"
                value={newAccountName}
                onChange={(e) => setNewAccountName(e.target.value)}
                placeholder="Account name"
                className="col-span-2 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] px-2 py-1.5 text-[11.5px]"
              />
              <input
                type="number"
                value={newAccountArr}
                onChange={(e) => setNewAccountArr(e.target.value)}
                placeholder="ARR $"
                className="rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] px-2 py-1.5 font-mono text-[11.5px]"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={newAccountQuote}
                onChange={(e) => setNewAccountQuote(e.target.value)}
                placeholder="Customer quote or deal blocker..."
                className="flex-1 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] px-2 py-1.5 text-[11.5px]"
              />
              <button
                type="submit"
                data-testid="inspector-customer-add"
                disabled={!newAccountName.trim()}
                className="h-7 px-2.5 rounded-[8px] bg-[#000000] dark:bg-[#ffffff] text-[#ffffff] dark:text-[#000000] text-[11px] font-semibold disabled:opacity-40 cursor-pointer"
              >
                Add
              </button>
            </div>
          </form>
        </div>

        {/* Schedule Window Controls */}
        <div className="rounded-[16px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10.5px] uppercase opacity-70">Schedule Window</span>
            <span className="font-mono text-[11px] font-medium">
              {formatWeekLabel(item.startWeek)} → {formatWeekLabel(item.startWeek + item.durationWeeks - 1)}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-[11px] opacity-70">Start Week (1–20)</span>
              <input
                type="number"
                min={1}
                max={20}
                value={item.startWeek + 1}
                onChange={(e) =>
                  onUpdate({
                    startWeek: Math.max(0, (parseInt(e.target.value || '1', 10) || 1) - 1),
                  })
                }
                className="w-full rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] px-2.5 py-1.5 font-mono text-[12px]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] opacity-70">Duration (Weeks)</span>
              <input
                type="number"
                min={1}
                max={12}
                value={item.durationWeeks}
                onChange={(e) =>
                  onUpdate({
                    durationWeeks: Math.max(1, parseInt(e.target.value || '1', 10) || 1),
                  })
                }
                className="w-full rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] px-2.5 py-1.5 font-mono text-[12px]"
              />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-[11px] opacity-70">Target Date</span>
            <input
              type="date"
              data-testid="inspector-target-date"
              value={getItemTargetDateIso(item, state.quarterStartIso)}
              onChange={(e) => onUpdate({ targetDateIso: e.target.value || undefined })}
              className="w-full rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] px-2.5 py-1.5 font-mono text-[12px]"
            />
          </label>
          {item.kind === 'milestone' && (() => {
            const cd = evaluateMilestoneCountdown(item, state.items, state.quarterStartIso);
            return (
              <div
                data-testid="inspector-milestone-readiness"
                className="rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] p-2.5 space-y-1.5"
              >
                <div className="flex items-center justify-between font-mono text-[11px] tabular-nums">
                  <span
                    className={`font-semibold ${
                      cd.status === 'overdue'
                        ? 'text-[#dc2626]'
                        : cd.status === 'soon'
                        ? 'text-[#d97706]'
                        : 'text-[#16a34a]'
                    }`}
                  >
                    ◆ {cd.countdownLabel}
                  </span>
                  <span>{cd.readinessPct}% ready</span>
                </div>
                <div className="h-1.5 rounded-full bg-[#ecece8] dark:bg-[#2a2a2e] overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      cd.readinessPct >= 80
                        ? 'bg-[#16a34a]'
                        : cd.status === 'overdue'
                        ? 'bg-[#dc2626]'
                        : 'bg-[#000000] dark:bg-[#ffffff]'
                    }`}
                    style={{ width: `${cd.readinessPct}%` }}
                  />
                </div>
              </div>
            );
          })()}
        </div>

        {/* Developer Links, Git Branch & Recurrence */}
        <div className="space-y-2.5 pt-2 border-t border-[#f1f1f1] dark:border-[#2a2a2e]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10.5px] uppercase tracking-[0.05em] opacity-70 inline-flex items-center gap-1">
              <GitBranch className="w-3 h-3" /> Developer &amp; Release Links
            </span>
            <button
              type="button"
              data-testid="inspector-copy-branch"
              onClick={handleCopyBranch}
              className="inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded border border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000] dark:hover:border-[#ffffff] cursor-pointer"
            >
              {branchCopied ? <Check className="w-3 h-3 text-[#16a34a]" /> : <Copy className="w-3 h-3" />}
              {branchCopied ? 'Copied' : 'Copy Branch'}
            </button>
          </div>
          <div className="px-2.5 py-1.5 rounded-[8px] bg-[#f7f7f5] dark:bg-[#1b1b1f] font-mono text-[11px] truncate opacity-80">
            {gitBranch}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="text-[11px] opacity-65">Release Tag</span>
              <input
                type="text"
                placeholder="v2.4.0"
                value={item.releaseVersion || ''}
                onChange={(e) => onUpdate({ releaseVersion: e.target.value || undefined })}
                className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2.5 py-1.5 font-mono text-[12px]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] opacity-65">Recurrence</span>
              <select
                value={item.recurrence || 'none'}
                onChange={(e) => onUpdate({ recurrence: e.target.value as PlanRecurrence })}
                className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2 py-1.5 text-[12px]"
              >
                <option value="none" className="text-[#000000]">One-time</option>
                <option value="weekly" className="text-[#000000]">Weekly</option>
                <option value="biweekly" className="text-[#000000]">Biweekly</option>
                <option value="monthly" className="text-[#000000]">Monthly</option>
              </select>
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-[11px] opacity-65">Git PR / Commit URL</span>
            <input
              type="url"
              placeholder="https://github.com/org/repo/pull/..."
              value={item.prUrl || ''}
              onChange={(e) => onUpdate({ prUrl: e.target.value || undefined })}
              className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2.5 py-1.5 text-[12px]"
            />
          </label>
        </div>

        {/* Custom Fields */}
        {(state.customFieldDefs || []).length > 0 && (
          <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-[#f1f1f1] dark:border-[#2a2a2e]">
            {(state.customFieldDefs || []).map((cf) => (
              <label key={cf.id} className="space-y-1">
                <span className="font-mono text-[10px] uppercase opacity-65">{cf.name}</span>
                {cf.type === 'select' && cf.options ? (
                  <select
                    value={String(item.customFields?.[cf.id] ?? '')}
                    onChange={(e) =>
                      onUpdate({
                        customFields: { ...(item.customFields || {}), [cf.id]: e.target.value },
                      })
                    }
                    className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2 py-1.5 text-[12px]"
                  >
                    <option value="" className="text-[#000000]">—</option>
                    {cf.options.map((opt) => (
                      <option key={opt} value={opt} className="text-[#000000]">
                        {opt}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type={cf.type === 'number' ? 'number' : 'text'}
                    value={String(item.customFields?.[cf.id] ?? '')}
                    onChange={(e) =>
                      onUpdate({
                        customFields: {
                          ...(item.customFields || {}),
                          [cf.id]: cf.type === 'number' ? Number(e.target.value) || 0 : e.target.value,
                        },
                      })
                    }
                    className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2 py-1.5 text-[12px]"
                  />
                )}
              </label>
            ))}
          </div>
        )}

        {/* Finish-to-Start Dependencies */}
        <div className="space-y-2.5 pt-2 border-t border-[#f1f1f1] dark:border-[#2a2a2e]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10.5px] uppercase tracking-[0.05em] opacity-70">
              Blocked By ({item.dependencies.length})
            </span>
            {itemConflicts.length > 0 && (
              <span className="font-mono text-[10px] uppercase text-[#dc2626] font-semibold">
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
                        ? 'border-[#dc2626] bg-[#f3c9b6]/25'
                        : 'border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-medium truncate">
                        {blocker.key} · {blocker.title}
                      </div>
                      {edge && (
                        <div className="font-mono text-[10px] text-[#dc2626]">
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
                      className="text-[11px] opacity-65 hover:opacity-100 cursor-pointer shrink-0"
                    >
                      Remove
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-[12px] font-light opacity-65">No upstream blockers assigned.</p>
          )}

          {eligibleBlockers.length > 0 && (
            <div className="flex items-center gap-2">
              <select
                aria-label="Add upstream blocker"
                value={blockerToAdd}
                onChange={(e) => setBlockerToAdd(e.target.value)}
                className="flex-1 min-w-0 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2.5 py-1.5 text-[12px]"
              >
                <option value="" className="text-[#000000]">
                  Add blocker (cycle-safe)...
                </option>
                {eligibleBlockers.map((cand) => (
                  <option key={cand.id} value={cand.id} className="text-[#000000]">
                    {cand.key} · {cand.title}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!blockerToAdd}
                onClick={() => {
                  if (!blockerToAdd) return;
                  onUpdate({ dependencies: [...item.dependencies, blockerToAdd] });
                  setBlockerToAdd('');
                }}
                className="h-8 px-3 rounded-[8px] bg-[#000000] dark:bg-[#ffffff] text-[#ffffff] dark:text-[#000000] text-[12px] font-medium disabled:opacity-40 cursor-pointer"
              >
                Link
              </button>
            </div>
          )}

          {/* Downstream "Blocks" Management */}
          <div className="pt-2.5 mt-2.5 border-t border-[#e6e6e6]/70 dark:border-[#2a2a2e] space-y-2">
            <span className="font-mono text-[10.5px] uppercase tracking-[0.05em] opacity-70 block">
              Blocks (Downstream · {downstreamBlockedItems.length})
            </span>
            {downstreamBlockedItems.length > 0 ? (
              <div className="space-y-1.5">
                {downstreamBlockedItems.map((down) => (
                  <div
                    key={down.id}
                    className="rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2.5 py-2 flex items-center justify-between gap-2 text-[12px]"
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
                        className="text-[11px] opacity-65 hover:opacity-100 cursor-pointer shrink-0"
                      >
                        Unlink
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[12px] font-light opacity-65">No downstream items blocked by this work item.</p>
            )}
            {onUpdateAnyItem && eligibleDownstreamTargets.length > 0 && (
              <div className="flex items-center gap-2">
                <select
                  aria-label="Add downstream item blocked by this item"
                  data-testid="inspector-blocks-select"
                  value={downstreamToAdd}
                  onChange={(e) => setDownstreamToAdd(e.target.value)}
                  className="flex-1 min-w-0 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2.5 py-1.5 text-[12px]"
                >
                  <option value="" className="text-[#000000]">
                    Blocks item (cycle-safe)...
                  </option>
                  {eligibleDownstreamTargets.map((cand) => (
                    <option key={cand.id} value={cand.id} className="text-[#000000]">
                      {cand.key} · {cand.title}
                    </option>
                  ))}
                </select>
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
                  }}
                  className="h-8 px-3 rounded-[8px] bg-[#000000] dark:bg-[#ffffff] text-[#ffffff] dark:text-[#000000] text-[12px] font-medium disabled:opacity-40 cursor-pointer"
                >
                  Link
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Cross-App Linked Calque Board */}
        <div className="space-y-2 pt-2 border-t border-[#f1f1f1] dark:border-[#2a2a2e]">
          <span className="font-mono text-[10.5px] uppercase tracking-[0.05em] opacity-70">
            Linked Calque Studio Board
          </span>
          <select
            aria-label="Link sibling Calque board"
            value={item.linkedBoardId || ''}
            onChange={(e) => onUpdate({ linkedBoardId: e.target.value || undefined })}
            className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] px-2.5 py-2 text-[12px]"
          >
            <option value="" className="text-[#000000]">
              None linked
            </option>
            {allScenes
              .filter((s) => !s.isTrashed)
              .map((s) => {
                const sub = SUB_APP_DEFINITIONS[resolveSceneSubApp(s)].name;
                return (
                  <option key={s.id} value={s.id} className="text-[#000000]">
                    [{sub}] {s.title}
                  </option>
                );
              })}
          </select>

          {linkedScene && (
            <button
              type="button"
              onClick={() => onOpenLinkedScene(linkedScene.id)}
              className="w-full h-9 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000] dark:hover:border-[#ffffff] text-[12px] font-medium inline-flex items-center justify-between cursor-pointer"
            >
              <span className="truncate">Open {linkedScene.title}</span>
              <IconArrowRight size={13} />
            </button>
          )}
        </div>
      </div>

      {/* Footer Delete Action */}
      <div className="p-3.5 border-t border-[#e6e6e6] dark:border-[#2a2a2e] flex items-center justify-between">
        <button
          type="button"
          data-testid="inspector-delete-item"
          onClick={onDelete}
          className="text-[12px] font-medium text-[#dc2626] hover:underline cursor-pointer"
        >
          Delete Work Item
        </button>
        <button
          type="button"
          onClick={onClose}
          className="h-8 px-4 rounded-[8px] bg-[#000000] dark:bg-[#ffffff] text-[#ffffff] dark:text-[#000000] text-[12px] font-medium cursor-pointer"
        >
          Done
        </button>
      </div>
    </aside>
  );
}
