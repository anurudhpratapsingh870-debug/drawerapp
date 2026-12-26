import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  GitMerge,
  Inbox,
  Plus,
  Send,
  Tag,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import {
  PLAN_PRIORITY_LABELS,
  PlanAutomationAction,
  PlanAutomationRule,
  PlanAutomationTrigger,
  PlanHealthStatus,
  PlanHealthUpdate,
  PlanItem,
  PlanPriority,
  PlanRelease,
  PlanState,
  buildAutoUpdateDraft,
  compileReleaseChangelogMarkdown,
  computeTotalCustomerArr,
  evaluateItemSla,
  findPotentialDuplicates,
  formatUsdCompact,
  getNextPlanKey,
} from '../../utils/planEngine';
import { authorizedFetch } from '../../services/clientAuth';
import { CalqueCheckbox } from '../ui/VelumPrimitives';
import { Select } from '../ui';
import { playTactileSound } from '../../utils/tactileSound';

// ============================================================================
// Triage & SLA Intake Drawer
// ============================================================================

interface PlanTriageDrawerProps {
  open: boolean;
  sceneId: string;
  planState: PlanState;
  onClose: () => void;
  onAcceptItem: (id: string, patch?: Partial<PlanItem>) => void;
  onMergeDuplicate: (triageId: string, targetId: string) => void;
  onDeclineItem: (id: string) => void;
  onAddTriageItem: (item: PlanItem) => void;
  onNotify: (msg: string) => void;
}

interface AiTriageSuggestion {
  recommendedSquadId: string;
  recommendedPriority: PlanPriority;
  recommendedPoints: number;
  recommendedOwner: string;
  possibleDuplicateKey?: string;
  rationale: string;
}

export const PlanTriageDrawer: React.FC<PlanTriageDrawerProps> = ({
  open,
  sceneId,
  planState,
  onClose,
  onAcceptItem,
  onMergeDuplicate,
  onDeclineItem,
  onAddTriageItem,
  onNotify,
}) => {
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newAccount, setNewAccount] = useState('');
  const [newArr, setNewArr] = useState('60000');
  const [newPriority, setNewPriority] = useState<PlanPriority>('p1');
  const [showWebhookSnippet, setShowWebhookSnippet] = useState(false);

  const [aiLoadingId, setAiLoadingId] = useState<string | null>(null);
  const [aiSuggestions, setAiSuggestions] = useState<Record<string, AiTriageSuggestion>>({});
  const [aiError, setAiError] = useState<string | null>(null);

  const triageItems = useMemo(
    () => planState.items.filter((i) => i.status === 'triage'),
    [planState.items]
  );
  const activeItems = useMemo(
    () => planState.items.filter((i) => i.status !== 'triage'),
    [planState.items]
  );
  const squadMap = useMemo(
    () => new Map(planState.squads.map((s) => [s.id, s])),
    [planState.squads]
  );

  if (!open) return null;

  const handleCreateIntake = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const key = getNextPlanKey(planState.items);
    const id = `pln_tr_${Date.now()}`;
    const arrNum = Math.max(0, Number(newArr) || 0);
    const item: PlanItem = {
      id,
      key,
      title: newTitle.trim(),
      description: newDesc.trim() || 'Submitted via Triage Intake.',
      kind: 'task',
      status: 'triage',
      priority: newPriority,
      squadId: planState.squads[0]?.id || 'sq_platform',
      owner: 'Unassigned',
      startWeek: 2,
      durationWeeks: 1,
      points: 3,
      dependencies: [],
      slaHours: newPriority === 'p0' ? 4 : newPriority === 'p1' ? 24 : 72,
      createdAtIso: new Date().toISOString(),
      sourceChannel: 'Slack #product-asks',
      ...(newAccount.trim()
        ? {
            customerRequests: [
              {
                id: `cr_${id}`,
                accountName: newAccount.trim(),
                arrUsd: arrNum,
                quote: newDesc.trim() || newTitle.trim(),
                submittedAt: new Date().toISOString().slice(0, 10),
              },
            ],
          }
        : {}),
    };
    onAddTriageItem(item);
    setNewTitle('');
    setNewDesc('');
    setNewAccount('');
    onNotify(`Added ${key} to Triage Inbox.`);
  };

  const handleRequestAiTriage = async (item: PlanItem) => {
    setAiError(null);
    setAiLoadingId(item.id);
    try {
      const resp = await authorizedFetch('/api/ai/studio-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'plan-triage',
          item: {
            key: item.key,
            title: item.title,
            description: item.description,
            sourceChannel: item.sourceChannel,
          },
          squads: planState.squads.map((s) => ({ id: s.id, name: s.name })),
          backlog: activeItems.slice(0, 18).map((b) => ({ key: b.key, title: b.title, squadId: b.squadId })),
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.ok || !data?.result) {
        throw new Error(data?.error || 'Gemini triage recommendation failed.');
      }
      setAiSuggestions((prev) => ({ ...prev, [item.id]: data.result as AiTriageSuggestion }));
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to reach Gemini triage assistant.');
    } finally {
      setAiLoadingId(null);
    }
  };

  const webhookCurl = `curl -X POST ${window.location.origin}/api/v1/plan/${sceneId}/triage \\\n  -H "Authorization: Bearer <WORKSPACE_API_TOKEN>" \\\n  -H "Content-Type: application/json" \\\n  -d '{"title":"API rate limit burst on webhook","priority":"p0","accountName":"Acme Corp","arrUsd":120000,"sourceChannel":"Slack #asks"}'`;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]">
      <div className="w-full max-w-xl bg-[var(--velum-surface)] text-[var(--velum-ink)] border-l border-[var(--velum-border)] h-full flex flex-col shadow-[var(--shadow-l3)]">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[var(--velum-border)] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Inbox className="w-4 h-4 text-[var(--velum-ink)]" />
            <div>
              <h2 className="text-[13.5px] font-semibold text-[var(--velum-ink)]">
                Triage Inbox &amp; SLA Monitor ({triageItems.length})
              </h2>
              <p className="text-[11px] text-[var(--velum-ink-muted)]">
                Review Slack/Support asks, detect duplicates, and accept into sprints.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowWebhookSnippet((v) => !v)}
              className="calque-btn-secondary h-7 text-[11px]"
            >
              Webhook API
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Triage Inbox"
              className="calque-icon-btn w-7 h-7"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {showWebhookSnippet && (
            <div className="rounded-[10px] bg-[var(--velum-surface-muted)] p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[var(--velum-ink)]">
                  Live Triage Webhook Endpoint
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(webhookCurl);
                    onNotify('Copied Triage webhook cURL command.');
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--velum-ink)] hover:underline cursor-pointer"
                >
                  <Copy className="w-3 h-3" /> Copy cURL
                </button>
              </div>
              <pre className="text-[11px] font-mono overflow-x-auto text-[var(--velum-ink-secondary)] whitespace-pre-wrap">
                {webhookCurl}
              </pre>
            </div>
          )}

          {aiError && (
            <div className="rounded-[8px] border border-[var(--velum-danger)]/35 bg-[var(--velum-danger-soft)] px-3 py-2 text-xs text-[var(--velum-danger)] flex items-center justify-between gap-2">
              <span>{aiError}</span>
              <button type="button" onClick={() => setAiError(null)} className="text-[11px] underline cursor-pointer">
                Dismiss
              </button>
            </div>
          )}

          {/* Queue List */}
          {triageItems.length === 0 ? (
            <div className="rounded-[10px] border border-dashed border-[var(--velum-border-strong)] p-8 text-center">
              <CheckCircle2 className="w-6 h-6 text-[var(--velum-pine)] mx-auto mb-2" />
              <p className="text-sm font-semibold text-[var(--velum-ink)]">Inbox Zero</p>
              <p className="text-xs text-[var(--velum-ink-muted)] mt-1">
                Every incoming ask has been triaged. Submit a new request below or send via webhook.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {triageItems.map((item) => {
                const sla = evaluateItemSla(item, planState.slaPolicy);
                const dupes = findPotentialDuplicates(item, activeItems, 0.16);
                const arr = computeTotalCustomerArr(item);
                const suggestion = aiSuggestions[item.id];
                const isAiLoading = aiLoadingId === item.id;

                return (
                  <div
                    key={item.id}
                    className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] tabular-nums">
                          <span className="tabular-nums font-semibold text-[var(--velum-ink-muted)]">
                            {item.key}
                          </span>
                          <span className="font-semibold text-[var(--velum-ink)] uppercase">
                            {item.priority}
                          </span>
                          {item.sourceChannel && (
                            <span className="text-[var(--velum-ink-muted)]">
                              · {item.sourceChannel}
                            </span>
                          )}
                          {arr > 0 && (
                            <span className="font-semibold text-[var(--velum-pine)]">
                              · {formatUsdCompact(arr)} ARR
                            </span>
                          )}
                        </div>
                        <h3 className="text-sm font-semibold text-[var(--velum-ink)] mt-1">
                          {item.title}
                        </h3>
                        <p className="text-xs text-[var(--velum-ink-secondary)] mt-1 leading-relaxed">
                          {item.description}
                        </p>
                      </div>

                      {sla.status !== 'none' && (
                        <span
                          className={`shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] text-[11px] font-semibold tabular-nums ${
                            sla.status === 'breached'
                              ? 'bg-[var(--velum-danger-soft)] text-[var(--velum-danger)]'
                              : sla.status === 'at_risk'
                              ? 'bg-[var(--velum-brass-soft)] text-[var(--velum-brass)]'
                              : 'bg-emerald-500/10 text-[var(--velum-pine)]'
                          }`}
                        >
                          <Clock className="w-3 h-3" />
                          {sla.label}
                        </span>
                      )}
                    </div>

                    {/* Automatic Duplicate Detection */}
                    {dupes.length > 0 && (
                      <div className="rounded-[8px] border border-[var(--velum-brass)]/35 bg-[var(--velum-brass-soft)] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-1.5 text-[var(--velum-brass)]">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            Possible duplicate of <strong>{dupes[0].item.key}</strong> ({dupes[0].item.title.slice(0, 34)})
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onMergeDuplicate(item.id, dupes[0].item.id)}
                          className="calque-btn-primary h-6.5 text-[11px]"
                        >
                          <GitMerge className="w-3 h-3" /> Merge into {dupes[0].item.key}
                        </button>
                      </div>
                    )}

                    {/* Gemini AI Triage Recommendation */}
                    {suggestion && (
                      <div className="rounded-[8px] bg-[var(--velum-surface-muted)] p-3 space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[var(--velum-ink)] inline-flex items-center gap-1">
                            <Zap className="w-3.5 h-3.5 text-[var(--velum-accent-brand)]" aria-hidden="true" /> Gemini Triage Recommendation
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onAcceptItem(item.id, {
                                squadId: squadMap.has(suggestion.recommendedSquadId)
                                  ? suggestion.recommendedSquadId
                                  : item.squadId,
                                priority: suggestion.recommendedPriority,
                                points: suggestion.recommendedPoints,
                                owner: suggestion.recommendedOwner || item.owner,
                              })
                            }
                            className="calque-btn-primary h-6.5 text-[11px]"
                          >
                            Accept with AI Routing
                          </button>
                        </div>
                        <p className="text-[var(--velum-ink-secondary)]">{suggestion.rationale}</p>
                        <div className="flex flex-wrap gap-3 text-[11px] text-[var(--velum-ink)] tabular-nums">
                          <span>Squad: {squadMap.get(suggestion.recommendedSquadId)?.name || suggestion.recommendedSquadId}</span>
                          <span>Priority: {suggestion.recommendedPriority.toUpperCase()}</span>
                          <span>Points: {suggestion.recommendedPoints}</span>
                          <span>Owner: {suggestion.recommendedOwner}</span>
                        </div>
                      </div>
                    )}

                    {/* Actions */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--velum-border)]">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onAcceptItem(item.id)}
                          className="calque-btn-primary"
                        >
                          <Check className="w-3.5 h-3.5" /> Accept to Sprint
                        </button>
                        <button
                          type="button"
                          disabled={isAiLoading}
                          onClick={() => handleRequestAiTriage(item)}
                          className="calque-btn-secondary h-7 disabled:opacity-50"
                        >
                          <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                          {isAiLoading ? 'Analyzing…' : 'AI Suggest'}
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeclineItem(item.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] text-xs text-[var(--velum-ink-muted)] hover:text-[var(--velum-danger)] hover:bg-[var(--velum-danger-soft)] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Decline
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Quick Intake Form (Simulate Slack Ask / Customer Report) */}
          <form
            onSubmit={handleCreateIntake}
            className="rounded-[10px] bg-[var(--velum-surface-muted)] p-4 space-y-3"
          >
            <h3 className="text-[11.5px] font-medium text-[var(--velum-ink-muted)]">
              Submit incoming ask / bug to triage
            </h3>
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g. Export CSV drops unicode quotes on Safari"
              className="w-full px-3 py-2 rounded-[6px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-xs text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent-brand)] focus:ring-2 focus:ring-[var(--velum-accent-ring)]"
            />
            <textarea
              rows={2}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Context, reproduction steps, or customer quote..."
              className="w-full px-3 py-2 rounded-[6px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-xs text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent-brand)] focus:ring-2 focus:ring-[var(--velum-accent-ring)]"
            />
            <div className="grid grid-cols-3 gap-2">
              <Select
                compact
                ariaLabel="New triage item priority"
                value={newPriority}
                onChange={(val) => setNewPriority(val as PlanPriority)}
                options={(['p0', 'p1', 'p2', 'p3'] as PlanPriority[]).map((p) => ({
                  value: p,
                  label: PLAN_PRIORITY_LABELS[p],
                }))}
                className="w-full"
              />
              <input
                type="text"
                value={newAccount}
                onChange={(e) => setNewAccount(e.target.value)}
                placeholder="Customer account"
                className="px-2.5 py-1.5 rounded-[6px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-xs text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent-brand)] focus:ring-2 focus:ring-[var(--velum-accent-ring)]"
              />
              <input
                type="number"
                value={newArr}
                onChange={(e) => setNewArr(e.target.value)}
                placeholder="ARR ($)"
                className="px-2.5 py-1.5 rounded-[6px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-xs text-[var(--velum-ink)] tabular-nums focus:outline-none focus:border-[var(--velum-accent-brand)] focus:ring-2 focus:ring-[var(--velum-accent-ring)]"
              />
            </div>
            <button
              type="submit"
              disabled={!newTitle.trim()}
              className="calque-btn-primary disabled:opacity-40"
            >
              <Plus className="w-3.5 h-3.5" /> Add to Triage Queue
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Updates, Releases & Automation Rules Modal
// ============================================================================

interface PlanOpsHubModalProps {
  open: boolean;
  initialTab?: 'updates' | 'releases' | 'rules';
  projectTitle: string;
  planState: PlanState;
  onClose: () => void;
  onPublishUpdate: (update: PlanHealthUpdate) => void;
  onSaveReleases: (releases: PlanRelease[]) => void;
  onSaveRules: (rules: PlanAutomationRule[]) => void;
  onNotify: (msg: string) => void;
}

const HEALTH_META: Record<PlanHealthStatus, { label: string; dot: string; text: string }> = {
  on_track: { label: 'On Track', dot: 'bg-[var(--velum-pine)]', text: 'text-[var(--velum-pine)]' },
  at_risk: { label: 'At Risk', dot: 'bg-[var(--velum-brass)]', text: 'text-[var(--velum-brass)]' },
  off_track: { label: 'Off Track', dot: 'bg-[var(--velum-danger)]', text: 'text-[var(--velum-danger)]' },
};

export const PlanOpsHubModal: React.FC<PlanOpsHubModalProps> = ({
  open,
  initialTab = 'updates',
  projectTitle,
  planState,
  onClose,
  onPublishUpdate,
  onSaveReleases,
  onSaveRules,
  onNotify,
}) => {
  const [tab, setTab] = useState<'updates' | 'releases' | 'rules'>(initialTab);
  const autoDraft = useMemo(() => buildAutoUpdateDraft(planState), [planState]);
  const [updateHealth, setUpdateHealth] = useState<PlanHealthStatus>(autoDraft.health);
  const [updateSummary, setUpdateSummary] = useState<string>(autoDraft.summary);
  const [hasEditedDraft, setHasEditedDraft] = useState(false);

  useEffect(() => {
    if (!open) {
      setHasEditedDraft(false);
      return;
    }
    setTab(initialTab);
    if (!hasEditedDraft) {
      setUpdateHealth(autoDraft.health);
      setUpdateSummary(autoDraft.summary);
    }
  }, [open, initialTab, autoDraft.health, autoDraft.summary, hasEditedDraft]);

  // Release state
  const releases = planState.releases || [];
  const [activeReleaseId, setActiveReleaseId] = useState<string>(releases[0]?.id || '');
  const [newVersion, setNewVersion] = useState('');

  // Rule builder state
  const rules = planState.rules || [];
  const [newRuleName, setNewRuleName] = useState('');
  const [newRuleTrigger, setNewRuleTrigger] = useState<PlanAutomationTrigger>('pr_linked');
  const [newRuleAction, setNewRuleAction] = useState<PlanAutomationAction>('set_in_progress');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const activeRelease = releases.find((r) => r.id === activeReleaseId) || releases[0] || null;
  const compiledChangelog = activeRelease
    ? compileReleaseChangelogMarkdown(projectTitle, activeRelease, planState.items)
    : '';

  const handlePublish = () => {
    const entry: PlanHealthUpdate = {
      id: `upd_${Date.now()}`,
      dateLabel: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      health: updateHealth,
      summary: updateSummary.trim() || autoDraft.summary,
      shippedKeys: autoDraft.shippedKeys,
      conflictCount: autoDraft.conflictCount,
      author: 'Workspace Lead',
    };
    onPublishUpdate(entry);
    setHasEditedDraft(false);
    onNotify(`Published ${HEALTH_META[updateHealth].label} weekly update.`);
  };

  const handleCreateRelease = () => {
    const ver = newVersion.trim();
    if (!ver) return;
    const shippedIds = planState.items.filter((i) => i.status === 'shipped').map((i) => i.id);
    const created: PlanRelease = {
      id: `rel_${Date.now()}`,
      version: ver.startsWith('v') ? ver : `v${ver}`,
      dateLabel: new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
      notes: `Release ${ver} delivery summary.`,
      itemIds: shippedIds,
    };
    const next = [created, ...releases];
    onSaveReleases(next);
    setActiveReleaseId(created.id);
    setNewVersion('');
    onNotify(`Created release ${created.version}.`);
  };

  const handleToggleReleaseItem = (releaseId: string, itemId: string) => {
    const next = releases.map((r) => {
      if (r.id !== releaseId) return r;
      const exists = r.itemIds.includes(itemId);
      return {
        ...r,
        itemIds: exists ? r.itemIds.filter((id) => id !== itemId) : [...r.itemIds, itemId],
      };
    });
    onSaveReleases(next);
  };

  const handleDownloadChangelog = () => {
    if (!activeRelease) return;
    const blob = new Blob([compiledChangelog], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${projectTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${activeRelease.version}-changelog.md`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(`Downloaded ${activeRelease.version} changelog.`);
  };

  const handleAddRule = () => {
    const label = newRuleName.trim() || `When ${newRuleTrigger.replace(/_/g, ' ')} → ${newRuleAction.replace(/_/g, ' ')}`;
    const next: PlanAutomationRule[] = [
      ...rules,
      {
        id: `rule_${Date.now()}`,
        name: label,
        enabled: true,
        trigger: newRuleTrigger,
        action: newRuleAction,
      },
    ];
    onSaveRules(next);
    setNewRuleName('');
    onNotify('Added workflow automation rule.');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
      <div className="w-full max-w-3xl max-h-[86vh] bg-[var(--velum-surface)] text-[var(--velum-ink)] border border-[var(--velum-border)] rounded-[10px] shadow-[var(--shadow-l3)] flex flex-col overflow-hidden">
        {/* Modal Header + Tabs */}
        <div className="px-5 py-3 border-b border-[var(--velum-border)] flex flex-wrap items-center justify-between gap-3">
          <div className="calque-segment-track">
            {[
              { id: 'updates', label: 'Weekly Updates', icon: Send },
              { id: 'releases', label: 'Releases & Changelog', icon: Tag },
              { id: 'rules', label: 'Automation Rules', icon: Zap },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  data-active={tab === t.id ? 'true' : 'false'}
                  onClick={() => setTab(t.id as 'updates' | 'releases' | 'rules')}
                  className="calque-segment-btn"
                >
                  <Icon className="w-3.5 h-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Operations Hub"
            className="calque-icon-btn w-7 h-7"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'updates' && (
            <div className="space-y-5">
              <div className="rounded-[10px] bg-[var(--velum-surface-muted)] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-[13.5px] font-semibold text-[var(--velum-ink)]">
                    Post Weekly Project Health Update
                  </h3>
                  <div className="flex items-center gap-1.5">
                    {(['on_track', 'at_risk', 'off_track'] as PlanHealthStatus[]).map((h) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => setUpdateHealth(h)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] text-xs font-semibold border cursor-pointer transition-colors ${
                          updateHealth === h
                            ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] border-[var(--velum-accent-brand)]/40'
                            : 'bg-[var(--velum-surface)] border-[var(--velum-border)] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                        }`}
                      >
                        <span className={`w-2 h-2 rounded-full ${HEALTH_META[h].dot}`} />
                        {HEALTH_META[h].label}
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  rows={3}
                  value={updateSummary}
                  onChange={(e) => {
                    setHasEditedDraft(true);
                    setUpdateSummary(e.target.value);
                  }}
                  className="w-full px-3 py-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-xs text-[var(--velum-ink)] leading-relaxed"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const draft = buildAutoUpdateDraft(planState);
                      setHasEditedDraft(false);
                      setUpdateHealth(draft.health);
                      setUpdateSummary(draft.summary);
                    }}
                    className="text-xs font-medium text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] underline cursor-pointer"
                  >
                    Refresh auto-summary from live metrics
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(
                          `**${projectTitle} — ${HEALTH_META[updateHealth].label}**\n${updateSummary}`
                        );
                        onNotify('Copied update broadcast to clipboard.');
                      }}
                      className="calque-btn-secondary h-7"
                    >
                      <Copy className="w-3.5 h-3.5" /> Copy Broadcast
                    </button>
                    <button
                      type="button"
                      onClick={handlePublish}
                      className="calque-btn-primary"
                    >
                      <Send className="w-3.5 h-3.5" /> Publish Update
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="text-[11.5px] font-medium text-[var(--velum-ink-muted)]">
                  Health history ({(planState.updates || []).length})
                </h4>
                {(planState.updates || []).map((upd) => (
                  <div
                    key={upd.id}
                    className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-4 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className={`inline-flex items-center gap-1.5 font-semibold ${HEALTH_META[upd.health].text}`}>
                        <span className={`w-2 h-2 rounded-full ${HEALTH_META[upd.health].dot}`} />
                        {HEALTH_META[upd.health].label}
                      </span>
                      <span className="text-[var(--velum-ink-muted)]">
                        {upd.dateLabel} · {upd.author}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--velum-ink)] leading-relaxed">{upd.summary}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'releases' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {releases.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setActiveReleaseId(r.id)}
                      className={`px-3 py-1 rounded-[6px] text-xs font-semibold border cursor-pointer transition-colors ${
                        activeRelease?.id === r.id
                          ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] border-[var(--velum-accent-brand)]/40'
                          : 'border-[var(--velum-border)] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                      }`}
                    >
                      {r.version}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={newVersion}
                    onChange={(e) => setNewVersion(e.target.value)}
                    placeholder="v2.5.0"
                    className="w-24 px-2.5 py-1 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-xs text-[var(--velum-ink)]"
                  />
                  <button
                    type="button"
                    onClick={handleCreateRelease}
                    disabled={!newVersion.trim()}
                    className="calque-btn-primary disabled:opacity-40"
                  >
                    <Plus className="w-3.5 h-3.5" /> New Release
                  </button>
                </div>
              </div>

              {activeRelease && (() => {
                const relItems = planState.items.filter(
                  (i) => activeRelease.itemIds.includes(i.id) || i.releaseVersion === activeRelease.version
                );
                const shippedCount = relItems.filter((i) => i.status === 'shipped').length;
                const readinessPct = relItems.length > 0 ? Math.round((shippedCount / relItems.length) * 100) : 0;
                return (
                <div className="space-y-3">
                  <div
                    data-testid="release-readiness-bar"
                    className="rounded-[10px] bg-[var(--velum-surface-muted)]/60 px-3.5 py-2.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className="font-semibold text-[var(--velum-ink)]">
                        {activeRelease.version} Readiness
                      </span>
                      <span className="tabular-nums text-[11px] text-[var(--velum-ink-muted)]">
                        {shippedCount}/{relItems.length} shipped ({readinessPct}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[var(--velum-border)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[var(--velum-pine)] transition-all"
                        style={{ width: `${readinessPct}%` }}
                      />
                    </div>
                  </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-3.5 space-y-2.5">
                    <h4 className="text-xs font-semibold text-[var(--velum-ink)]">
                      Included Work Items ({activeRelease.itemIds.length})
                    </h4>
                    <div className="max-h-60 overflow-y-auto divide-y divide-[var(--velum-border)]">
                      {planState.items
                        .filter((i) => i.status !== 'triage')
                        .map((item) => {
                          const checked = activeRelease.itemIds.includes(item.id);
                          return (
                            <div key={item.id} className="py-2">
                              <CalqueCheckbox
                                checked={checked}
                                onChange={() => {
                                  playTactileSound('tick');
                                  handleToggleReleaseItem(activeRelease.id, item.id);
                                }}
                                label={
                                  <span className="inline-flex items-center gap-2 min-w-0">
                                    <span className="font-mono text-[11px] text-[var(--velum-ink-muted)] shrink-0">{item.key}</span>
                                    <span className="truncate text-[var(--velum-ink)] text-xs">{item.title}</span>
                                  </span>
                                }
                              />
                            </div>
                          );
                        })}
                    </div>
                  </div>

                  <div className="rounded-[10px] bg-[var(--velum-surface-muted)] p-3.5 flex flex-col">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="text-xs font-semibold text-[var(--velum-ink)]">
                        Compiled Release Changelog
                      </h4>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(compiledChangelog);
                            onNotify(`Copied ${activeRelease.version} Markdown changelog.`);
                          }}
                          className="calque-btn-secondary h-6.5 text-[11px]"
                        >
                          <Copy className="w-3 h-3" /> Copy
                        </button>
                        <button
                          type="button"
                          onClick={handleDownloadChangelog}
                          className="calque-btn-primary h-6.5 text-[11px]"
                        >
                          <Download className="w-3 h-3" /> .md
                        </button>
                      </div>
                    </div>
                    <pre className="flex-1 text-[11px] font-mono whitespace-pre-wrap text-[var(--velum-ink-secondary)] overflow-y-auto max-h-60">
                      {compiledChangelog}
                    </pre>
                  </div>
                </div>
                </div>
                );
              })()}
            </div>
          )}

          {tab === 'rules' && (
            <div className="space-y-4">
              <p className="text-xs text-[var(--velum-ink-muted)]">
                Deterministic workflow automations run automatically whenever items are created or updated.
              </p>

              <div className="space-y-2">
                {rules.map((rule) => (
                  <div
                    key={rule.id}
                    className="flex items-center justify-between gap-3 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] px-4 py-3"
                  >
                    <CalqueCheckbox
                      checked={rule.enabled}
                      onChange={() => {
                        playTactileSound('tick');
                        onSaveRules(
                          rules.map((r) => (r.id === rule.id ? { ...r, enabled: !r.enabled } : r))
                        );
                      }}
                      className="flex-1"
                      label={
                        <div>
                          <div className="text-xs font-semibold text-[var(--velum-ink)]">
                            {rule.name}
                          </div>
                          <div className="text-[11px] tabular-nums text-[var(--velum-ink-muted)] flex flex-wrap items-center gap-2">
                            <span>IF {rule.trigger} → THEN {rule.action}</span>
                          {(() => {
                            const matchCount = planState.items.filter((it) => {
                              if (rule.trigger === 'priority_p0') return it.priority === 'p0';
                              if (rule.trigger === 'high_arr_50k') return computeTotalCustomerArr(it) >= 100000;
                              if (rule.trigger === 'pr_linked') return Boolean(it.prUrl && it.prUrl.trim());
                              const subs = it.subtasks || [];
                              return subs.length > 0 && subs.every((s) => s.done);
                            }).length;
                            return (
                              <span className="px-1.5 py-0.5 rounded-[4px] bg-[var(--velum-surface-muted)] text-[11px] text-[var(--velum-ink-secondary)]">
                                {matchCount} match{matchCount === 1 ? '' : 'es'}
                              </span>
                            );
                          })()}
                        </div>
                      </div>
                      }
                    />
                    <button
                      type="button"
                      onClick={() => onSaveRules(rules.filter((r) => r.id !== rule.id))}
                      className="p-1.5 text-[var(--velum-ink-muted)] hover:text-[var(--velum-danger)] cursor-pointer"
                      aria-label="Delete rule"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="rounded-[10px] bg-[var(--velum-surface-muted)] p-4 space-y-3">
                <h4 className="text-xs font-semibold text-[var(--velum-ink)]">Add Automation Rule</h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={newRuleName}
                    onChange={(e) => setNewRuleName(e.target.value)}
                    placeholder="Rule label (optional)"
                    className="px-2.5 py-1.5 rounded-[6px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-xs text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent-brand)] focus:ring-2 focus:ring-[var(--velum-accent-ring)]"
                  />
                  <Select
                    compact
                    ariaLabel="Automation rule trigger"
                    value={newRuleTrigger}
                    onChange={(val) => setNewRuleTrigger(val as PlanAutomationTrigger)}
                    options={[
                      { value: 'priority_p0', label: 'IF Priority = P0 Critical' },
                      { value: 'all_subtasks_done', label: 'IF All Subtasks Complete' },
                      { value: 'high_arr_50k', label: 'IF Customer ARR ≥ $100k' },
                      { value: 'pr_linked', label: 'IF Git PR URL Linked' },
                    ]}
                    className="w-full"
                  />
                  <Select
                    compact
                    ariaLabel="Automation rule action"
                    value={newRuleAction}
                    onChange={(val) => setNewRuleAction(val as PlanAutomationAction)}
                    options={[
                      { value: 'set_sla_4h', label: 'THEN Assign 4h SLA' },
                      { value: 'move_to_review', label: 'THEN Move to Review' },
                      { value: 'escalate_p0', label: 'THEN Escalate to P0' },
                      { value: 'set_in_progress', label: 'THEN Move to In Progress' },
                    ]}
                    className="w-full"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddRule}
                  className="calque-btn-primary"
                >
                  <Plus className="w-3.5 h-3.5" /> Create Rule
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
