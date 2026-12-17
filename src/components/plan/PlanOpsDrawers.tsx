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
  Sparkles,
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
      const resp = await fetch('/api/ai/studio-assist', {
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
      <div className="w-full max-w-xl bg-white dark:bg-[#141416] border-l border-[#e6e6e6] dark:border-[#2a2a2e] h-full flex flex-col shadow-[0_12px_32px_rgba(0,0,0,0.18)]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#e6e6e6] dark:border-[#2a2a2e] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Inbox className="w-4 h-4 text-black dark:text-white" />
            <div>
              <h2 className="text-sm font-semibold text-black dark:text-white">
                Triage Inbox & SLA Monitor ({triageItems.length})
              </h2>
              <p className="text-[11px] text-[#5c5c5c] dark:text-[#a1a1aa]">
                Review Slack/Support asks, detect duplicates, and accept into sprints.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowWebhookSnippet((v) => !v)}
              className="px-2.5 py-1 rounded-md border border-[#e6e6e6] dark:border-[#2a2a2e] text-[11px] font-medium text-[#5c5c5c] dark:text-[#a1a1aa] hover:text-black dark:hover:text-white"
            >
              Webhook API
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Triage Inbox"
              className="p-1.5 rounded-lg text-[#5c5c5c] hover:text-black dark:hover:text-white hover:bg-[#f2f2ef] dark:hover:bg-[#1f1f24]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {showWebhookSnippet && (
            <div className="rounded-xl border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1a1a1e] p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-black dark:text-white">
                  Live Triage Webhook Endpoint
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(webhookCurl);
                    onNotify('Copied Triage webhook cURL command.');
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-black dark:text-white hover:underline"
                >
                  <Copy className="w-3 h-3" /> Copy cURL
                </button>
              </div>
              <pre className="text-[10px] font-mono overflow-x-auto text-[#5c5c5c] dark:text-[#a1a1aa] whitespace-pre-wrap">
                {webhookCurl}
              </pre>
            </div>
          )}

          {aiError && (
            <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-3 py-2 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-2">
              <span>{aiError}</span>
              <button type="button" onClick={() => setAiError(null)} className="text-[11px] underline">
                Dismiss
              </button>
            </div>
          )}

          {/* Queue List */}
          {triageItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#d4d4d0] dark:border-[#2e2e34] p-8 text-center">
              <CheckCircle2 className="w-6 h-6 text-[#16a34a] mx-auto mb-2" />
              <p className="text-sm font-semibold text-black dark:text-white">Inbox Zero</p>
              <p className="text-xs text-[#5c5c5c] dark:text-[#a1a1aa] mt-1">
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
                    className="rounded-xl border border-[#e6e6e6] dark:border-[#2a2a2e] bg-white dark:bg-[#18181b] p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] tabular-nums">
                          <span className="font-mono font-semibold text-[#5c5c5c] dark:text-[#a1a1aa]">
                            {item.key}
                          </span>
                          <span className="font-semibold text-black dark:text-white uppercase">
                            {item.priority}
                          </span>
                          {item.sourceChannel && (
                            <span className="text-[#5c5c5c] dark:text-[#a1a1aa]">
                              · {item.sourceChannel}
                            </span>
                          )}
                          {arr > 0 && (
                            <span className="font-semibold text-[#16a34a] dark:text-emerald-400">
                              · {formatUsdCompact(arr)} ARR
                            </span>
                          )}
                        </div>
                        <h3 className="text-sm font-semibold text-black dark:text-white mt-1">
                          {item.title}
                        </h3>
                        <p className="text-xs text-[#5c5c5c] dark:text-[#a1a1aa] mt-1 leading-relaxed">
                          {item.description}
                        </p>
                      </div>

                      {sla.status !== 'none' && (
                        <span
                          className={`shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold tabular-nums ${
                            sla.status === 'breached'
                              ? 'bg-red-100 text-[#dc2626] dark:bg-red-950/60 dark:text-red-300'
                              : sla.status === 'at_risk'
                              ? 'bg-amber-100 text-[#d97706] dark:bg-amber-950/60 dark:text-amber-300'
                              : 'bg-emerald-100 text-[#16a34a] dark:bg-emerald-950/50 dark:text-emerald-300'
                          }`}
                        >
                          <Clock className="w-3 h-3" />
                          {sla.label}
                        </span>
                      )}
                    </div>

                    {/* Automatic Duplicate Detection */}
                    {dupes.length > 0 && (
                      <div className="rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/20 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-1.5 text-amber-800 dark:text-amber-300">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            Possible duplicate of <strong>{dupes[0].item.key}</strong> ({dupes[0].item.title.slice(0, 34)})
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onMergeDuplicate(item.id, dupes[0].item.id)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-black text-white dark:bg-white dark:text-black text-[11px] font-semibold"
                        >
                          <GitMerge className="w-3 h-3" /> Merge into {dupes[0].item.key}
                        </button>
                      </div>
                    )}

                    {/* Gemini AI Triage Recommendation */}
                    {suggestion && (
                      <div className="rounded-lg border border-[#e6e6e6] dark:border-[#2e2e36] bg-[#f7f7f5] dark:bg-[#1f1f24] p-3 space-y-2 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-black dark:text-white inline-flex items-center gap-1">
                            <Sparkles className="w-3.5 h-3.5" /> Gemini Triage Recommendation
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
                            className="px-2 py-0.5 rounded bg-black text-white dark:bg-white dark:text-black text-[11px] font-semibold"
                          >
                            Accept with AI Routing
                          </button>
                        </div>
                        <p className="text-[#5c5c5c] dark:text-[#a1a1aa]">{suggestion.rationale}</p>
                        <div className="flex flex-wrap gap-3 text-[11px] text-black dark:text-white font-mono">
                          <span>Squad: {squadMap.get(suggestion.recommendedSquadId)?.name || suggestion.recommendedSquadId}</span>
                          <span>Priority: {suggestion.recommendedPriority.toUpperCase()}</span>
                          <span>Points: {suggestion.recommendedPoints}</span>
                          <span>Owner: {suggestion.recommendedOwner}</span>
                        </div>
                      </div>
                    )}

                    {/* Actions */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#ecece8] dark:border-[#232328]">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onAcceptItem(item.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-black text-white dark:bg-white dark:text-black text-xs font-semibold hover:opacity-90"
                        >
                          <Check className="w-3.5 h-3.5" /> Accept to Sprint
                        </button>
                        <button
                          type="button"
                          disabled={isAiLoading}
                          onClick={() => handleRequestAiTriage(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#e6e6e6] dark:border-[#2a2a2e] text-xs font-medium text-black dark:text-white hover:bg-[#f2f2ef] dark:hover:bg-[#222228] disabled:opacity-50"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          {isAiLoading ? 'Analyzing…' : 'AI Suggest'}
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeclineItem(item.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-[#5c5c5c] hover:text-[#dc2626] dark:text-[#a1a1aa]"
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
            className="rounded-xl border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#18181b] p-4 space-y-3"
          >
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5c5c5c] dark:text-[#a1a1aa]">
              Submit Incoming Ask / Bug to Triage
            </h3>
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g. Export CSV drops unicode quotes on Safari"
              className="w-full px-3 py-2 rounded-lg border border-[#e6e6e6] dark:border-[#2a2a2e] bg-white dark:bg-[#141416] text-xs text-black dark:text-white"
            />
            <textarea
              rows={2}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Context, reproduction steps, or customer quote..."
              className="w-full px-3 py-2 rounded-lg border border-[#e6e6e6] dark:border-[#2a2a2e] bg-white dark:bg-[#141416] text-xs text-black dark:text-white"
            />
            <div className="grid grid-cols-3 gap-2">
              <select
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value as PlanPriority)}
                className="px-2.5 py-1.5 rounded-lg border border-[#e6e6e6] dark:border-[#2a2a2e] bg-white dark:bg-[#141416] text-xs text-black dark:text-white"
              >
                {(['p0', 'p1', 'p2', 'p3'] as PlanPriority[]).map((p) => (
                  <option key={p} value={p}>
                    {PLAN_PRIORITY_LABELS[p]}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={newAccount}
                onChange={(e) => setNewAccount(e.target.value)}
                placeholder="Customer account"
                className="px-2.5 py-1.5 rounded-lg border border-[#e6e6e6] dark:border-[#2a2a2e] bg-white dark:bg-[#141416] text-xs text-black dark:text-white"
              />
              <input
                type="number"
                value={newArr}
                onChange={(e) => setNewArr(e.target.value)}
                placeholder="ARR ($)"
                className="px-2.5 py-1.5 rounded-lg border border-[#e6e6e6] dark:border-[#2a2a2e] bg-white dark:bg-[#141416] text-xs text-black dark:text-white"
              />
            </div>
            <button
              type="submit"
              disabled={!newTitle.trim()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black text-white dark:bg-white dark:text-black text-xs font-semibold disabled:opacity-40"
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
  on_track: { label: 'On Track', dot: 'bg-[#16a34a]', text: 'text-[#16a34a]' },
  at_risk: { label: 'At Risk', dot: 'bg-[#d97706]', text: 'text-[#d97706]' },
  off_track: { label: 'Off Track', dot: 'bg-[#dc2626]', text: 'text-[#dc2626]' },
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
    if (!hasEditedDraft) {
      setUpdateHealth(autoDraft.health);
      setUpdateSummary(autoDraft.summary);
    }
  }, [open, autoDraft.health, autoDraft.summary, hasEditedDraft]);

  // Release state
  const releases = planState.releases || [];
  const [activeReleaseId, setActiveReleaseId] = useState<string>(releases[0]?.id || '');
  const [newVersion, setNewVersion] = useState('');

  // Rule builder state
  const rules = planState.rules || [];
  const [newRuleName, setNewRuleName] = useState('');
  const [newRuleTrigger, setNewRuleTrigger] = useState<PlanAutomationTrigger>('pr_linked');
  const [newRuleAction, setNewRuleAction] = useState<PlanAutomationAction>('set_in_progress');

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
      <div className="w-full max-w-3xl max-h-[86vh] bg-white dark:bg-[#141416] border border-[#e6e6e6] dark:border-[#2a2a2e] rounded-2xl shadow-[0_12px_32px_rgba(0,0,0,0.18)] flex flex-col overflow-hidden">
        {/* Modal Header + Tabs */}
        <div className="px-5 py-3.5 border-b border-[#e6e6e6] dark:border-[#2a2a2e] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#f2f2ef] dark:bg-[#1c1c20] border border-[#e6e6e6] dark:border-[#2a2a2e]">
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
                  onClick={() => setTab(t.id as 'updates' | 'releases' | 'rules')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                    tab === t.id
                      ? 'bg-black text-white dark:bg-white dark:text-black'
                      : 'text-[#5c5c5c] dark:text-[#a1a1aa] hover:text-black dark:hover:text-white'
                  }`}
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
            className="p-1.5 rounded-lg text-[#5c5c5c] hover:text-black dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'updates' && (
            <div className="space-y-5">
              <div className="rounded-xl border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#18181b] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-black dark:text-white">
                    Post Weekly Project Health Update
                  </h3>
                  <div className="flex items-center gap-1.5">
                    {(['on_track', 'at_risk', 'off_track'] as PlanHealthStatus[]).map((h) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => setUpdateHealth(h)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold border ${
                          updateHealth === h
                            ? 'bg-black text-white border-black dark:bg-white dark:text-black dark:border-white'
                            : 'bg-white dark:bg-[#141416] border-[#e6e6e6] dark:border-[#2a2a2e] text-[#5c5c5c] dark:text-[#a1a1aa]'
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
                  className="w-full px-3 py-2 rounded-lg border border-[#e6e6e6] dark:border-[#2a2a2e] bg-white dark:bg-[#141416] text-xs text-black dark:text-white leading-relaxed"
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
                    className="text-xs font-medium text-[#5c5c5c] dark:text-[#a1a1aa] hover:text-black dark:hover:text-white underline"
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
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#e6e6e6] dark:border-[#2a2a2e] text-xs font-medium text-black dark:text-white"
                    >
                      <Copy className="w-3.5 h-3.5" /> Copy Broadcast
                    </button>
                    <button
                      type="button"
                      onClick={handlePublish}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black text-white dark:bg-white dark:text-black text-xs font-semibold"
                    >
                      <Send className="w-3.5 h-3.5" /> Publish Update
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#5c5c5c] dark:text-[#a1a1aa]">
                  Health History ({(planState.updates || []).length})
                </h4>
                {(planState.updates || []).map((upd) => (
                  <div
                    key={upd.id}
                    className="rounded-xl border border-[#e6e6e6] dark:border-[#2a2a2e] p-4 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className={`inline-flex items-center gap-1.5 font-semibold ${HEALTH_META[upd.health].text}`}>
                        <span className={`w-2 h-2 rounded-full ${HEALTH_META[upd.health].dot}`} />
                        {HEALTH_META[upd.health].label}
                      </span>
                      <span className="text-[#5c5c5c] dark:text-[#a1a1aa]">
                        {upd.dateLabel} · {upd.author}
                      </span>
                    </div>
                    <p className="text-xs text-black dark:text-white leading-relaxed">{upd.summary}</p>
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
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                        activeRelease?.id === r.id
                          ? 'bg-black text-white border-black dark:bg-white dark:text-black dark:border-white'
                          : 'border-[#e6e6e6] dark:border-[#2a2a2e] text-[#5c5c5c] dark:text-[#a1a1aa]'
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
                    className="w-24 px-2.5 py-1.5 rounded-lg border border-[#e6e6e6] dark:border-[#2a2a2e] bg-transparent text-xs text-black dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={handleCreateRelease}
                    disabled={!newVersion.trim()}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-black text-white dark:bg-white dark:text-black text-xs font-semibold disabled:opacity-40"
                  >
                    <Plus className="w-3.5 h-3.5" /> New Release
                  </button>
                </div>
              </div>

              {activeRelease && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-xl border border-[#e6e6e6] dark:border-[#2a2a2e] p-3.5 space-y-2.5">
                    <h4 className="text-xs font-semibold text-black dark:text-white">
                      Included Work Items ({activeRelease.itemIds.length})
                    </h4>
                    <div className="max-h-60 overflow-y-auto divide-y divide-[#ecece8] dark:divide-[#232328]">
                      {planState.items
                        .filter((i) => i.status !== 'triage')
                        .map((item) => {
                          const checked = activeRelease.itemIds.includes(item.id);
                          return (
                            <label
                              key={item.id}
                              className="flex items-center gap-2 py-2 text-xs cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => handleToggleReleaseItem(activeRelease.id, item.id)}
                                className="accent-black dark:accent-white"
                              />
                              <span className="font-mono text-[10px] text-[#5c5c5c]">{item.key}</span>
                              <span className="truncate text-black dark:text-white">{item.title}</span>
                            </label>
                          );
                        })}
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#18181b] p-3.5 flex flex-col">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="text-xs font-semibold text-black dark:text-white">
                        Compiled Release Changelog
                      </h4>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(compiledChangelog);
                            onNotify(`Copied ${activeRelease.version} Markdown changelog.`);
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#e6e6e6] dark:border-[#2a2a2e] bg-white dark:bg-[#141416] text-[11px] font-medium text-black dark:text-white"
                        >
                          <Copy className="w-3 h-3" /> Copy
                        </button>
                        <button
                          type="button"
                          onClick={handleDownloadChangelog}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-black text-white dark:bg-white dark:text-black text-[11px] font-semibold"
                        >
                          <Download className="w-3 h-3" /> .md
                        </button>
                      </div>
                    </div>
                    <pre className="flex-1 text-[11px] font-mono whitespace-pre-wrap text-[#333] dark:text-[#d4d4d8] overflow-y-auto max-h-60">
                      {compiledChangelog}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'rules' && (
            <div className="space-y-4">
              <p className="text-xs text-[#5c5c5c] dark:text-[#a1a1aa]">
                Deterministic workflow automations run automatically whenever items are created or updated.
              </p>

              <div className="space-y-2">
                {rules.map((rule) => (
                  <div
                    key={rule.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#e6e6e6] dark:border-[#2a2a2e] px-4 py-3"
                  >
                    <label className="flex items-center gap-3 cursor-pointer flex-1">
                      <input
                        type="checkbox"
                        checked={rule.enabled}
                        onChange={() =>
                          onSaveRules(
                            rules.map((r) => (r.id === rule.id ? { ...r, enabled: !r.enabled } : r))
                          )
                        }
                        className="accent-black dark:accent-white"
                      />
                      <div>
                        <div className="text-xs font-semibold text-black dark:text-white">
                          {rule.name}
                        </div>
                        <div className="text-[11px] font-mono text-[#5c5c5c] dark:text-[#a1a1aa]">
                          IF {rule.trigger} → THEN {rule.action}
                        </div>
                      </div>
                    </label>
                    <button
                      type="button"
                      onClick={() => onSaveRules(rules.filter((r) => r.id !== rule.id))}
                      className="p-1.5 text-[#737373] hover:text-[#dc2626]"
                      aria-label="Delete rule"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#18181b] p-4 space-y-3">
                <h4 className="text-xs font-semibold text-black dark:text-white">Add Automation Rule</h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={newRuleName}
                    onChange={(e) => setNewRuleName(e.target.value)}
                    placeholder="Rule label (optional)"
                    className="px-2.5 py-1.5 rounded-lg border border-[#e6e6e6] dark:border-[#2a2a2e] bg-white dark:bg-[#141416] text-xs text-black dark:text-white"
                  />
                  <select
                    value={newRuleTrigger}
                    onChange={(e) => setNewRuleTrigger(e.target.value as PlanAutomationTrigger)}
                    className="px-2.5 py-1.5 rounded-lg border border-[#e6e6e6] dark:border-[#2a2a2e] bg-white dark:bg-[#141416] text-xs text-black dark:text-white"
                  >
                    <option value="priority_p0">IF Priority = P0 Critical</option>
                    <option value="all_subtasks_done">IF All Subtasks Complete</option>
                    <option value="high_arr_50k">IF Customer ARR ≥ $100k</option>
                    <option value="pr_linked">IF Git PR URL Linked</option>
                  </select>
                  <select
                    value={newRuleAction}
                    onChange={(e) => setNewRuleAction(e.target.value as PlanAutomationAction)}
                    className="px-2.5 py-1.5 rounded-lg border border-[#e6e6e6] dark:border-[#2a2a2e] bg-white dark:bg-[#141416] text-xs text-black dark:text-white"
                  >
                    <option value="set_sla_4h">THEN Assign 4h SLA</option>
                    <option value="move_to_review">THEN Move to Review</option>
                    <option value="escalate_p0">THEN Escalate to P0</option>
                    <option value="set_in_progress">THEN Move to In Progress</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={handleAddRule}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black text-white dark:bg-white dark:text-black text-xs font-semibold"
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
