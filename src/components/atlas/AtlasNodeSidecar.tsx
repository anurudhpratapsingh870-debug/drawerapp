import React, { useEffect, useMemo, useState } from 'react';
import { SceneDocument } from '../../types/excalidraw';
import {
  ATLAS_BRANCH_COLORS,
  ATLAS_PRIORITY_META,
  ATLAS_STATUS_META,
  AtlasCloudProvider,
  AtlasEnvironment,
  AtlasKnowledgeBacklink,
  AtlasNode,
  AtlasNodeStatus,
  AtlasPriority,
  AtlasServiceHealth,
  AtlasServiceTier,
  AtlasSourceExcerpt,
  AtlasState,
  computeServiceReadinessScore,
  extractWikiLinksFromMarkdown,
  formatStructuredSlaMetric,
  sanitizeSafeHttpUrl,
} from '../../utils/atlasEngine';
import {
  IconCheck,
  IconChevronDown,
  IconClose,
  IconPlus,
  IconSpark,
  IconTrash,
} from '../icons/VelumIcons';
import { CalqueCheckbox } from '../ui/VelumPrimitives';
import { playTactileSound } from '../../utils/tactileSound';
import { nodeHasSreMetadata, shouldAutoExpandSreSection } from './atlasUiUtils';

interface AtlasNodeSidecarProps {
  state: AtlasState;
  node: AtlasNode | null;
  allScenes: SceneDocument[];
  currentSceneId: string;
  incomingBacklinks: AtlasKnowledgeBacklink[];
  onSelectNode: (nodeId: string) => void;
  onUpdateNode: (nodeId: string, patch: Partial<AtlasNode>) => void;
  onDeleteNode: (nodeId: string) => void;
  onDeleteNodePromoteChildren?: (nodeId: string) => void;
  onAddChild: (parentId: string) => void;
  onExpandWithAi: (nodeId: string) => void;
  onToggleFocusBranch: (nodeId: string) => void;
  onToggleBoundary: (nodeId: string) => void;
  onAddRelationArc: (fromId: string, toId: string, label: string) => void;
  onSpawnExcerptInsight: (parentId: string, excerpt: AtlasSourceExcerpt) => void;
  onOpenBacklinkScene: (sceneId: string) => void;
  onTraceDependencies?: (nodeId: string) => void;
  onSimulateOutage?: (nodeId: string) => void;
  onClose?: () => void;
}

export function AtlasNodeSidecar({
  state,
  node,
  allScenes,
  currentSceneId,
  incomingBacklinks,
  onSelectNode,
  onUpdateNode,
  onDeleteNode,
  onDeleteNodePromoteChildren,
  onAddChild,
  onExpandWithAi,
  onToggleFocusBranch,
  onToggleBoundary,
  onAddRelationArc,
  onSpawnExcerptInsight,
  onOpenBacklinkScene,
  onTraceDependencies,
  onSimulateOutage,
  onClose,
}: AtlasNodeSidecarProps) {
  const [newCheckText, setNewCheckText] = useState('');
  const [newTagText, setNewTagText] = useState('');
  const [newProText, setNewProText] = useState('');
  const [newConText, setNewConText] = useState('');
  const [newQuoteText, setNewQuoteText] = useState('');
  const [newQuoteSource, setNewQuoteSource] = useState('');
  const [relTargetId, setRelTargetId] = useState('');
  const [relLabel, setRelLabel] = useState('Supports');
  const [notePreviewMode, setNotePreviewMode] = useState(false);
  const [sreOpen, setSreOpen] = useState(() => shouldAutoExpandSreSection(state.viewMode, node));

  useEffect(() => {
    setSreOpen(shouldAutoExpandSreSection(state.viewMode, node));
    // Re-evaluate default disclosure only when switching selected node or view mode
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [node?.id, state.viewMode]);

  const outgoingWikiLinks = useMemo(
    () => (node ? extractWikiLinksFromMarkdown(node.notesMarkdown) : []),
    [node]
  );

  if (!node) {
    return null;
  }

  const hasSreData = nodeHasSreMetadata(node);
  const readinessSummary = computeServiceReadinessScore(node);

  const isRoot = node.id === state.rootId;
  const isFocused = state.focusBranchId === node.id;
  const hasBoundary = Boolean((state.boundaries || []).some((b) => b.nodeId === node.id));
  const linkableScenes = allScenes.filter(
    (s) => !s.isTrashed && s.id !== currentSceneId
  );
  const otherNodes = state.nodes.filter((n) => n.id !== node.id && !n.floating);

  const handleAddChecklist = (e: React.FormEvent) => {
    e.preventDefault();
    const text = newCheckText.trim();
    if (!text) return;
    onUpdateNode(node.id, {
      checklist: [
        ...node.checklist,
        { id: `ck_${Date.now().toString(36)}`, text, done: false },
      ],
    });
    setNewCheckText('');
  };

  const handleAddTag = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newTagText.trim().toLowerCase().replace(/^#/, '');
    if (!cleaned || node.tags.includes(cleaned)) return;
    onUpdateNode(node.id, { tags: [...node.tags, cleaned] });
    setNewTagText('');
  };

  const handleAddPro = (e: React.FormEvent) => {
    e.preventDefault();
    const text = newProText.trim();
    if (!text) return;
    onUpdateNode(node.id, { pros: [...node.pros, text] });
    setNewProText('');
  };

  const handleAddCon = (e: React.FormEvent) => {
    e.preventDefault();
    const text = newConText.trim();
    if (!text) return;
    onUpdateNode(node.id, { cons: [...node.cons, text] });
    setNewConText('');
  };

  const handleAddExcerpt = (e: React.FormEvent) => {
    e.preventDefault();
    const quote = newQuoteText.trim();
    if (!quote) return;
    const excerpt: AtlasSourceExcerpt = {
      id: `ex_${Date.now().toString(36)}`,
      quote,
      sourceTitle: newQuoteSource.trim() || 'Primary Source',
    };
    onUpdateNode(node.id, {
      excerpts: [...(node.excerpts || []), excerpt],
    });
    setNewQuoteText('');
    setNewQuoteSource('');
  };

  const toggleBacklink = (sceneId: string) => {
    const exists = node.backlinkSceneIds.includes(sceneId);
    onUpdateNode(node.id, {
      backlinkSceneIds: exists
        ? node.backlinkSceneIds.filter((id) => id !== sceneId)
        : [...node.backlinkSceneIds, sceneId],
    });
  };

  const handleJumpWikiLink = (titleRef: string) => {
    const target = state.nodes.find(
      (n) => n.title.trim().toLowerCase() === titleRef.trim().toLowerCase()
    );
    if (target) {
      onSelectNode(target.id);
    } else {
      // Create child node if WikiLink doesn't exist yet!
      onAddChild(node.id);
    }
  };

  return (
    <aside
      data-testid="atlas-node-sidecar"
      className="w-[340px] shrink-0 border-l border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink)] flex flex-col overflow-hidden"
    >
      {/* Sidecar Header */}
      <div className="px-4 py-2.5 border-b border-[var(--velum-border)] flex items-center justify-between gap-2">
        <span className="text-[12px] font-semibold text-[var(--velum-ink)]">
          {isRoot ? 'Root Map Node' : node.floating ? 'Floating Topic' : 'Branch Sidecar'}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            data-testid="atlas-sidecar-boundary-btn"
            onClick={() => onToggleBoundary(node.id)}
            title="Toggle dashed subtree boundary"
            className={`h-7 px-2 rounded-[6px] border text-[11px] font-medium cursor-pointer transition-colors ${
              hasBoundary
                ? 'bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] border-transparent'
                : 'border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-border-strong)] hover:bg-[var(--velum-surface-hover)]'
            }`}
          >
            Scope
          </button>
          <button
            type="button"
            data-testid="atlas-sidecar-focus-btn"
            onClick={() => onToggleFocusBranch(node.id)}
            className={`h-7 px-2 rounded-[6px] border text-[11px] font-medium cursor-pointer transition-colors ${
              isFocused
                ? 'bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] border-transparent'
                : 'border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-border-strong)] hover:bg-[var(--velum-surface-hover)]'
            }`}
          >
            {isFocused ? 'Unfocus' : 'Focus'}
          </button>
          {!isRoot && onDeleteNodePromoteChildren && state.nodes.some((n) => n.parentId === node.id) && (
            <button
              type="button"
              data-testid="atlas-sidecar-delete-promote-btn"
              onClick={() => onDeleteNodePromoteChildren(node.id)}
              title="Delete this node only and promote its children up one level"
              className="h-7 px-1.5 rounded-[6px] border border-[var(--velum-border)] hover:border-[var(--velum-danger)]/50 hover:text-[var(--velum-danger)] font-mono text-[11px] cursor-pointer transition-colors"
            >
              Unwrap
            </button>
          )}
          {!isRoot && (
            <button
              type="button"
              data-testid="atlas-sidecar-delete-btn"
              onClick={() => onDeleteNode(node.id)}
              aria-label="Delete branch"
              title="Delete branch and children"
              className="w-7 h-7 rounded-[6px] hover:bg-[var(--velum-danger-soft)] text-[var(--velum-danger)] flex items-center justify-center cursor-pointer transition-colors"
            >
              <IconTrash size={13} />
            </button>
          )}
          {onClose && (
            <button
              type="button"
              data-testid="atlas-sidecar-close-btn"
              onClick={onClose}
              aria-label="Close inspector"
              title="Close inspector"
              className="calque-icon-btn !w-7 !h-7"
            >
              <IconClose size={13} />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Inspector Body */}
      <div className="flex-1 overflow-y-auto velum-thin-scroll p-4 space-y-4 text-[12.5px]">
        {/* Node Title */}
        <label className="block space-y-1">
          <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
            {state.viewMode === 'topology' ? 'Service title' : 'Topic title'}
          </span>
          <input
            type="text"
            data-testid="atlas-node-title-input"
            value={node.title}
            onChange={(e) => onUpdateNode(node.id, { title: e.target.value })}
            className="w-full h-9 px-3 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[13px] font-semibold focus:outline-none focus:border-[var(--velum-accent-brand)]"
          />
        </label>

        {/* Quick Actions: + Child & AI Expand */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onAddChild(node.id)}
            className="calque-btn-secondary !h-8 gap-1.5"
          >
            <IconPlus size={12} />
            <span>Add child</span>
          </button>
          <button
            type="button"
            data-testid="atlas-sidecar-ai-expand-btn"
            onClick={() => onExpandWithAi(node.id)}
            className="calque-btn-secondary !h-8 gap-1.5 !bg-[var(--velum-surface-muted)]"
          >
            <IconSpark size={12} className="text-[var(--velum-accent-brand)] shrink-0" />
            <span>AI Expand</span>
          </button>
        </div>

        {/* Owner, Priority, Status & Timeframe */}
        <div className="grid grid-cols-2 gap-2.5">
          <label className="block space-y-1">
            <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
              Owner / Team
            </span>
            <input
              type="text"
              value={node.owner}
              onChange={(e) => onUpdateNode(node.id, { owner: e.target.value })}
              className="w-full h-8 px-2.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[12px] focus:outline-none focus:border-[var(--velum-accent-brand)]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
              Status
            </span>
            <select
              value={node.status}
              onChange={(e) =>
                onUpdateNode(node.id, { status: e.target.value as AtlasNodeStatus })
              }
              className="w-full h-8 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[12px] focus:outline-none focus:border-[var(--velum-accent-brand)]"
            >
              {(Object.keys(ATLAS_STATUS_META) as AtlasNodeStatus[]).map((st) => (
                <option key={st} value={st}>
                  {ATLAS_STATUS_META[st].label}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
              Priority
            </span>
            <select
              value={node.priority || ''}
              onChange={(e) =>
                onUpdateNode(node.id, {
                  priority: (e.target.value || undefined) as AtlasPriority | undefined,
                })
              }
              className="w-full h-8 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] font-mono text-[11.5px] focus:outline-none focus:border-[var(--velum-accent-brand)]"
            >
              <option value="">None</option>
              {(Object.keys(ATLAS_PRIORITY_META) as AtlasPriority[]).map((p) => (
                <option key={p} value={p}>
                  {ATLAS_PRIORITY_META[p].label}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
              Timeframe
            </span>
            <input
              type="text"
              value={node.timeframe || ''}
              onChange={(e) => onUpdateNode(node.id, { timeframe: e.target.value })}
              placeholder="Q3 · Sprint 2"
              className="w-full h-8 px-2.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[12px] focus:outline-none focus:border-[var(--velum-accent-brand)]"
            />
          </label>
        </div>

        {/* Service Catalog & SRE Runbook Drawer (auto-expanded in Topology view or when SRE metadata exists) */}
        <div
          data-testid="atlas-service-runbook-drawer"
          className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/35 overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 px-2.5 py-2">
            <button
              type="button"
              data-testid="atlas-sre-section-toggle"
              aria-expanded={sreOpen}
              onClick={() => setSreOpen((v) => !v)}
              className="flex items-center gap-1.5 min-w-0 flex-1 text-left cursor-pointer"
            >
              <IconChevronDown
                size={12}
                className={`shrink-0 text-[var(--velum-ink-muted)] transition-transform ${
                  sreOpen ? 'rotate-0' : '-rotate-90'
                }`}
              />
              <span className="text-[11.5px] font-semibold text-[var(--velum-ink-secondary)] truncate">
                Service catalog &amp; SRE
              </span>
              {!sreOpen && (
                <span className="ml-auto font-mono text-[10.5px] text-[var(--velum-ink-muted)] shrink-0 tabular-nums">
                  {hasSreData
                    ? `${node.serviceTier || `${readinessSummary.scorePct}%`}`
                    : 'Optional'}
                </span>
              )}
            </button>
            {sreOpen && (
              node.slaMetric ? (
                <button
                  type="button"
                  onClick={() => onUpdateNode(node.id, { slaMetric: undefined })}
                  className="font-mono text-[10.5px] underline text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer shrink-0"
                >
                  Detach SLA
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="atlas-sidecar-attach-sla-btn"
                  onClick={() =>
                    onUpdateNode(node.id, {
                      slaMetric: 'p99: 42ms · 99.99%',
                      serviceTier: node.serviceTier || 'Tier-1',
                      healthStatus: node.healthStatus || 'healthy',
                    })
                  }
                  className="font-mono text-[10.5px] underline text-[var(--velum-accent-ink)] cursor-pointer shrink-0"
                >
                  + Attach SLA
                </button>
              )
            )}
          </div>

          {sreOpen && (
          <div className="px-2.5 pb-2.5 pt-1 space-y-2.5 border-t border-[var(--velum-border)]/70">

          <div className="grid grid-cols-2 gap-2">
            <label className="block space-y-1">
              <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                Service Tier
              </span>
              <select
                data-testid="atlas-service-tier-select"
                value={node.serviceTier || ''}
                onChange={(e) =>
                  onUpdateNode(node.id, {
                    serviceTier: (e.target.value || undefined) as AtlasServiceTier | undefined,
                  })
                }
                className="w-full h-7 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] font-mono text-[11px] focus:outline-none focus:border-[var(--velum-accent-brand)]"
              >
                <option value="">Unset</option>
                <option value="Tier-1">Tier-1 (Core)</option>
                <option value="Tier-2">Tier-2 (Std)</option>
                <option value="Tier-3">Tier-3 (Dev)</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                Language / Tech
              </span>
              <select
                data-testid="atlas-service-lang-select"
                value={node.language || ''}
                onChange={(e) =>
                  onUpdateNode(node.id, { language: e.target.value || undefined })
                }
                className="w-full h-7 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] font-mono text-[11px] focus:outline-none focus:border-[var(--velum-accent-brand)]"
              >
                <option value="">Select runtime</option>
                <option value="Go">Go</option>
                <option value="Node">Node</option>
                <option value="Python">Python</option>
                <option value="Rust">Rust</option>
                <option value="Postgres">Postgres</option>
                <option value="Redis">Redis</option>
                <option value="TypeScript">TypeScript</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                Cloud Provider
              </span>
              <select
                data-testid="atlas-service-cloud-select"
                value={node.cloudProvider || ''}
                onChange={(e) =>
                  onUpdateNode(node.id, {
                    cloudProvider: (e.target.value || undefined) as AtlasCloudProvider | undefined,
                  })
                }
                className="w-full h-7 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] font-mono text-[11px] focus:outline-none focus:border-[var(--velum-accent-brand)]"
              >
                <option value="">Auto</option>
                <option value="aws">AWS</option>
                <option value="gcp">GCP</option>
                <option value="on-prem">On-Premises</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                Health Aura
              </span>
              <select
                data-testid="atlas-service-health-select"
                value={node.healthStatus || 'healthy'}
                onChange={(e) =>
                  onUpdateNode(node.id, {
                    healthStatus: e.target.value as AtlasServiceHealth,
                  })
                }
                className="w-full h-7 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] font-mono text-[11px] focus:outline-none focus:border-[var(--velum-accent-brand)]"
              >
                <option value="healthy">Healthy</option>
                <option value="degraded">Degraded</option>
                <option value="outage">Outage</option>
              </select>
            </label>
          </div>

          {(() => {
            const readiness = computeServiceReadinessScore(node);
            const runbookSafe = sanitizeSafeHttpUrl(node.runbookUrl);
            const repoSafe = sanitizeSafeHttpUrl(node.repoUrl);
            const hasUnsafeRunbook = Boolean(node.runbookUrl?.trim()) && !runbookSafe;
            const hasUnsafeRepo = Boolean(node.repoUrl?.trim()) && !repoSafe;

            const syncNumericSlo = (patch: {
              observedP99Ms?: number;
              targetP99Ms?: number;
              availabilityPct?: number;
              targetUptimePct?: number;
            }) => {
              const nextObs =
                'observedP99Ms' in patch ? patch.observedP99Ms : node.observedP99Ms;
              const nextTgt =
                'targetP99Ms' in patch ? patch.targetP99Ms : node.targetP99Ms;
              const nextAvail =
                'availabilityPct' in patch ? patch.availabilityPct : node.availabilityPct;
              const nextUptime =
                'targetUptimePct' in patch ? patch.targetUptimePct : node.targetUptimePct;
              const formatted = formatStructuredSlaMetric({
                observedP99Ms: nextObs,
                targetP99Ms: nextTgt,
                availabilityPct: nextAvail,
                targetUptimePct: nextUptime,
              });
              onUpdateNode(node.id, {
                ...patch,
                ...(formatted.slaMetric ? { slaMetric: formatted.slaMetric } : {}),
                slaBreached: formatted.breached,
              });
            };

            return (
              <>
                {/* Production Readiness Scorecard */}
                <div
                  data-testid="atlas-sidecar-readiness"
                  className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] p-2.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                      Production Readiness
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded-[5px] font-mono text-[11px] font-bold ${
                        readiness.tier === 'Gold'
                          ? 'bg-[#fef3c7] text-[#92400e] dark:bg-[#451a03] dark:text-[#fde68a]'
                          : readiness.tier === 'Silver'
                          ? 'bg-[#e2e8f0] text-[#334155] dark:bg-[#1e293b] dark:text-[#cbd5e1]'
                          : 'bg-[#ffedd5] text-[#9a3412] dark:bg-[#431407] dark:text-[#fdba74]'
                      }`}
                    >
                      {readiness.scorePct}% · {readiness.tier}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[var(--velum-border-strong)]/40 overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        readiness.tier === 'Gold'
                          ? 'bg-[#d97706]'
                          : readiness.tier === 'Silver'
                          ? 'bg-[#64748b]'
                          : 'bg-[#ea580c]'
                      }`}
                      style={{ width: `${readiness.scorePct}%` }}
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-0.5 pt-0.5">
                    {readiness.checks.map((chk) => (
                      <div
                        key={chk.id}
                        className={`flex items-center justify-between font-mono text-[11px] ${
                          chk.passed ? 'text-[var(--velum-pine)]' : 'text-[var(--velum-ink-muted)]'
                        }`}
                      >
                        <span>
                          {chk.passed ? '✓' : '○'} {chk.label}
                        </span>
                        <span>+{chk.points}%</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block space-y-1">
                    <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                      Observed p99 (ms)
                    </span>
                    <input
                      type="number"
                      min={0}
                      data-testid="atlas-obs-p99-input"
                      value={node.observedP99Ms ?? ''}
                      onChange={(e) => {
                        const raw = e.target.value;
                        syncNumericSlo({
                          observedP99Ms: raw === '' ? undefined : Math.max(0, Number(raw)),
                        });
                      }}
                      placeholder="42"
                      className="w-full h-7 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] font-mono text-[11px] tabular-nums focus:outline-none focus:border-[var(--velum-accent-brand)]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                      Target SLO p99 (ms)
                    </span>
                    <input
                      type="number"
                      min={1}
                      data-testid="atlas-target-p99-input"
                      value={node.targetP99Ms ?? ''}
                      onChange={(e) => {
                        const raw = e.target.value;
                        syncNumericSlo({
                          targetP99Ms: raw === '' ? undefined : Math.max(1, Number(raw)),
                        });
                      }}
                      placeholder="100"
                      className="w-full h-7 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] font-mono text-[11px] tabular-nums focus:outline-none focus:border-[var(--velum-accent-brand)]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                      Availability (%)
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={0.01}
                      data-testid="atlas-avail-pct-input"
                      value={node.availabilityPct ?? ''}
                      onChange={(e) => {
                        const raw = e.target.value;
                        syncNumericSlo({
                          availabilityPct: raw === '' ? undefined : Math.max(0, Math.min(100, Number(raw))),
                        });
                      }}
                      placeholder="99.95"
                      className="w-full h-7 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] font-mono text-[11px] tabular-nums focus:outline-none focus:border-[var(--velum-accent-brand)]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                      Target Uptime (%)
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={0.01}
                      data-testid="atlas-target-uptime-input"
                      value={node.targetUptimePct ?? ''}
                      onChange={(e) => {
                        const raw = e.target.value;
                        syncNumericSlo({
                          targetUptimePct: raw === '' ? undefined : Math.max(0, Math.min(100, Number(raw))),
                        });
                      }}
                      placeholder="99.90"
                      className="w-full h-7 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] font-mono text-[11px] tabular-nums focus:outline-none focus:border-[var(--velum-accent-brand)]"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block space-y-1">
                    <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                      SLA Metric Pill
                    </span>
                    <input
                      type="text"
                      data-testid="atlas-service-sla-input"
                      value={node.slaMetric || ''}
                      onChange={(e) =>
                        onUpdateNode(node.id, { slaMetric: e.target.value || undefined })
                      }
                      placeholder="p99: 42ms · 99.99%"
                      className="w-full h-7 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] font-mono text-[11px] focus:outline-none focus:border-[var(--velum-accent-brand)]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                      VPC Boundary
                    </span>
                    <input
                      type="text"
                      data-testid="atlas-service-vpc-input"
                      value={node.vpcBoundary || ''}
                      onChange={(e) =>
                        onUpdateNode(node.id, { vpcBoundary: e.target.value || undefined })
                      }
                      placeholder="Prod VPC · us-east-1"
                      className="w-full h-7 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] font-mono text-[11px] focus:outline-none focus:border-[var(--velum-accent-brand)]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                      Environment
                    </span>
                    <select
                      data-testid="atlas-service-env-select"
                      value={node.environment || 'prod'}
                      onChange={(e) =>
                        onUpdateNode(node.id, { environment: e.target.value as AtlasEnvironment })
                      }
                      className="w-full h-7 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] font-mono text-[11px] focus:outline-none focus:border-[var(--velum-accent-brand)]"
                    >
                      <option value="prod">Production</option>
                      <option value="staging">Staging</option>
                      <option value="dev">Dev</option>
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                      Est. Cost ($/mo)
                    </span>
                    <input
                      type="number"
                      min={0}
                      data-testid="atlas-service-cost-input"
                      value={node.monthlyCostUsd ?? ''}
                      onChange={(e) =>
                        onUpdateNode(node.id, {
                          monthlyCostUsd: e.target.value === '' ? undefined : Math.max(0, Number(e.target.value)),
                        })
                      }
                      placeholder="320"
                      className="w-full h-7 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] font-mono text-[11px] tabular-nums focus:outline-none focus:border-[var(--velum-accent-brand)]"
                    />
                  </label>
                </div>

                <div className="space-y-1.5">
                  <label className="block space-y-1">
                    <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                      Runbook URL
                    </span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="url"
                        data-testid="atlas-service-runbook-input"
                        value={node.runbookUrl || ''}
                        onChange={(e) =>
                          onUpdateNode(node.id, { runbookUrl: e.target.value || undefined })
                        }
                        placeholder="https://runbooks.internal/service"
                        className="flex-1 h-7 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] font-mono text-[11px] focus:outline-none focus:border-[var(--velum-accent-brand)]"
                      />
                      {runbookSafe && (
                        <a
                          href={runbookSafe}
                          target="_blank"
                          rel="noreferrer noopener"
                          data-testid="atlas-runbook-link"
                          className="h-7 px-2 rounded-[6px] border border-[#bbf7d0] bg-[#f0fdf4] text-[#166534] dark:border-[#14532d] dark:bg-[#052e16] dark:text-[#86efac] font-mono text-[11px] font-semibold flex items-center shrink-0"
                        >
                          Runbook ↗
                        </a>
                      )}
                    </div>
                    {hasUnsafeRunbook && (
                      <div
                        data-testid="atlas-invalid-runbook-warning"
                        className="font-mono text-[11px] text-[var(--velum-danger)]"
                      >
                        Blocked unsafe URL — must use http:// or https://
                      </div>
                    )}
                  </label>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="block space-y-1">
                      <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                        On-Call Rotation
                      </span>
                      <input
                        type="text"
                        data-testid="atlas-service-oncall-input"
                        value={node.onCall || ''}
                        onChange={(e) =>
                          onUpdateNode(node.id, { onCall: e.target.value || undefined })
                        }
                        placeholder="@core-sre-primary"
                        className="w-full h-7 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] font-mono text-[11px] focus:outline-none focus:border-[var(--velum-accent-brand)]"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                        Git Repo URL
                      </span>
                      <div className="flex items-center gap-1">
                        <input
                          type="url"
                          data-testid="atlas-service-repo-input"
                          value={node.repoUrl || ''}
                          onChange={(e) =>
                            onUpdateNode(node.id, { repoUrl: e.target.value || undefined })
                          }
                          placeholder="https://github.com/org/repo"
                          className="flex-1 min-w-0 h-7 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] font-mono text-[11px] focus:outline-none focus:border-[var(--velum-accent-brand)]"
                        />
                        {repoSafe && (
                          <a
                            href={repoSafe}
                            target="_blank"
                            rel="noreferrer noopener"
                            data-testid="atlas-repo-link"
                            title="Open Git Repository"
                            className="h-7 px-1.5 rounded-[6px] border border-[var(--velum-border)] font-mono text-[11px] font-semibold flex items-center shrink-0 hover:border-[var(--velum-border-strong)] hover:bg-[var(--velum-surface-hover)]"
                          >
                            Repo ↗
                          </a>
                        )}
                      </div>
                      {hasUnsafeRepo && (
                        <div
                          data-testid="atlas-invalid-repo-warning"
                          className="font-mono text-[11px] text-[var(--velum-danger)]"
                        >
                          Blocked unsafe URL
                        </div>
                      )}
                    </label>
                  </div>
                </div>
              </>
            );
          })()}

          {(onTraceDependencies || onSimulateOutage) && (
            <div className="grid grid-cols-2 gap-2 pt-0.5">
              {onTraceDependencies && (
                <button
                  type="button"
                  data-testid="atlas-sidecar-trace-btn"
                  onClick={() => onTraceDependencies(node.id)}
                  className="calque-btn-secondary !h-7 font-mono !text-[11px]"
                >
                  Trace Deps
                </button>
              )}
              {onSimulateOutage && (
                <button
                  type="button"
                  data-testid="atlas-sidecar-blast-btn"
                  onClick={() => onSimulateOutage(node.id)}
                  className="h-7 px-2 rounded-[6px] border border-[var(--velum-danger)]/35 bg-[var(--velum-danger-soft)] text-[var(--velum-danger)] font-mono text-[11px] font-semibold cursor-pointer"
                >
                  Blast Radius
                </button>
              )}
            </div>
          )}
          </div>
          )}
        </div>

        {/* Branch Color Swatch & Matrix / Open Role toggles */}
        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {ATLAS_BRANCH_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Set branch color ${hex}`}
                  onClick={() => onUpdateNode(node.id, { color: hex })}
                  style={{ backgroundColor: hex }}
                  className={`w-5 h-5 rounded-full border cursor-pointer ${
                    node.color === hex
                      ? 'border-[var(--velum-ink)] scale-110 ring-1 ring-[var(--velum-selection-halo)]'
                      : 'border-[var(--velum-border-strong)]'
                  }`}
                />
              ))}
            </div>
            {!isRoot && (
              <CalqueCheckbox
                checked={Boolean(node.isDecisionOption)}
                onChange={(next) => {
                  playTactileSound('tick');
                  onUpdateNode(node.id, { isDecisionOption: next });
                }}
                label="Matrix Option"
                className="text-[11.5px]"
              />
            )}
          </div>

          {!isRoot && state.viewMode === 'tree' && (
            <div className="flex items-center justify-between gap-2 pt-1">
              <CalqueCheckbox
                checked={Boolean(node.isOpenRole)}
                onChange={(next) => {
                  playTactileSound('tick');
                  onUpdateNode(node.id, { isOpenRole: next });
                }}
                label="Open Hiring Slot"
                className="text-[11.5px]"
              />
              <select
                value={node.dottedManagerId || ''}
                aria-label="Dotted line secondary manager"
                onChange={(e) =>
                  onUpdateNode(node.id, { dottedManagerId: e.target.value || null })
                }
                className="h-7 max-w-[160px] px-1.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[11px] focus:outline-none focus:border-[var(--velum-accent-brand)]"
              >
                <option value="">No dotted report</option>
                {otherNodes.map((n) => (
                  <option key={n.id} value={n.id}>
                    Dotted: {n.title.slice(0, 22)}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Rich Markdown Note + WikiLinks */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
              Markdown Note (Supports [[WikiLinks]])
            </span>
            <button
              type="button"
              onClick={() => setNotePreviewMode((v) => !v)}
              className="font-mono text-[11px] underline text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
            >
              {notePreviewMode ? 'Edit' : 'Preview'}
            </button>
          </div>
          {notePreviewMode ? (
            <div className="p-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[12px] leading-relaxed space-y-1.5 whitespace-pre-wrap">
              {node.notesMarkdown
                ? node.notesMarkdown.split(/(\[\[[^\]\n]+\]\])/).map((part, i) => {
                    const m = part.match(/^\[\[(.+)\]\]$/);
                    if (m) {
                      return (
                        <button
                          key={i}
                          type="button"
                          onClick={() => handleJumpWikiLink(m[1])}
                          className="font-mono text-[11.5px] underline text-[var(--velum-accent-brand)] cursor-pointer"
                        >
                          [[{m[1]}]]
                        </button>
                      );
                    }
                    return <span key={i}>{part}</span>;
                  })
                : 'No notes yet.'}
            </div>
          ) : (
            <textarea
              rows={4}
              data-testid="atlas-node-notes-input"
              value={node.notesMarkdown}
              onChange={(e) => onUpdateNode(node.id, { notesMarkdown: e.target.value })}
              placeholder="Write research notes, [[Target Node]], `code`, or decision context..."
              className="w-full p-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[12px] leading-relaxed resize-y focus:outline-none focus:border-[var(--velum-accent-brand)]"
            />
          )}
          {outgoingWikiLinks.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {outgoingWikiLinks.map((ref) => (
                <button
                  key={ref}
                  type="button"
                  onClick={() => handleJumpWikiLink(ref)}
                  className="font-mono text-[11px] underline text-[var(--velum-accent-brand)] cursor-pointer"
                >
                  → [[{ref}]]
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Incoming Backlinks */}
        {incomingBacklinks.length > 0 && (
          <div
            data-testid="atlas-incoming-backlinks"
            className="space-y-1.5 pt-3 border-t border-[var(--velum-border)]"
          >
            <div className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
              Incoming Backlinks ({incomingBacklinks.length})
            </div>
            <div className="space-y-1">
              {incomingBacklinks.map((bl, idx) => (
                <button
                  key={`${bl.sourceSceneId}_${bl.sourceNodeId}_${idx}`}
                  type="button"
                  onClick={() => {
                    if (bl.sourceSceneId === currentSceneId) {
                      onSelectNode(bl.sourceNodeId);
                    } else {
                      onOpenBacklinkScene(bl.sourceSceneId);
                    }
                  }}
                  className="w-full text-left p-2 rounded-[8px] bg-[var(--velum-surface-muted)] hover:border-[var(--velum-border-strong)] border border-transparent text-[11.5px] cursor-pointer transition-colors"
                >
                  <div className="font-semibold truncate">
                    ← {bl.sourceNodeTitle}
                  </div>
                  <div className="font-mono text-[11px] text-[var(--velum-ink-muted)] truncate">
                    {bl.sourceSceneTitle} · {bl.kind}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Source Quote Excerpts */}
        <div className="space-y-2 pt-3 border-t border-[var(--velum-border)]">
          <div className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
            Source Excerpts ({(node.excerpts || []).length})
          </div>
          {(node.excerpts || []).map((ex) => (
            <div
              key={ex.id}
              className="p-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] space-y-1.5 text-[11.5px]"
            >
              <div className="italic">&ldquo;{ex.quote}&rdquo;</div>
              <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-[var(--velum-ink-muted)]">
                <span className="truncate">
                  {ex.sourceTitle}
                  {ex.pageRef ? ` · ${ex.pageRef}` : ''}
                </span>
                <button
                  type="button"
                  data-testid={`atlas-spawn-excerpt-${ex.id}`}
                  onClick={() => onSpawnExcerptInsight(node.id, ex)}
                  className="underline font-semibold text-[var(--velum-ink)] shrink-0 cursor-pointer"
                >
                  + Spawn Child
                </button>
              </div>
            </div>
          ))}
          <form onSubmit={handleAddExcerpt} className="space-y-1.5">
            <input
              type="text"
              value={newQuoteText}
              onChange={(e) => setNewQuoteText(e.target.value)}
              placeholder="Paste verbatim quote citation..."
              data-testid="atlas-excerpt-quote-input"
              className="w-full h-7 px-2.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[11.5px] focus:outline-none focus:border-[var(--velum-accent-brand)]"
            />
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={newQuoteSource}
                onChange={(e) => setNewQuoteSource(e.target.value)}
                placeholder="Source title / page..."
                className="flex-1 h-7 px-2.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[11.5px] focus:outline-none focus:border-[var(--velum-accent-brand)]"
              />
              <button
                type="submit"
                data-testid="atlas-excerpt-add-btn"
                className="calque-btn-secondary !h-7 !text-[11px]"
              >
                Cite
              </button>
            </div>
          </form>
        </div>

        {/* Cross-Branch Relation Arc Creator */}
        {otherNodes.length > 0 && (
          <div className="space-y-1.5 pt-3 border-t border-[var(--velum-border)]">
            <div className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
              Cross-Branch Relationship Arc
            </div>
            <div className="flex items-center gap-1.5">
              <select
                value={relTargetId || otherNodes[0]?.id || ''}
                onChange={(e) => setRelTargetId(e.target.value)}
                aria-label="Target node for relationship arc"
                className="flex-1 h-7 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[11px] focus:outline-none focus:border-[var(--velum-accent-brand)]"
              >
                {otherNodes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.title.slice(0, 26)}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={relLabel}
                onChange={(e) => setRelLabel(e.target.value)}
                placeholder="Label"
                className="w-20 h-7 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[11px] focus:outline-none focus:border-[var(--velum-accent-brand)]"
              />
              <button
                type="button"
                onClick={() => {
                  const target = relTargetId || otherNodes[0]?.id;
                  if (target) onAddRelationArc(node.id, target, relLabel);
                }}
                className="calque-btn-secondary !h-7 !text-[11px]"
              >
                Link
              </button>
            </div>
          </div>
        )}

        {/* Tags */}
        <div className="space-y-2 pt-3 border-t border-[var(--velum-border)]">
          <div className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
            Tags ({node.tags.length})
          </div>
          {node.tags.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11.5px]">
              {node.tags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  title="Remove tag"
                  onClick={() =>
                    onUpdateNode(node.id, {
                      tags: node.tags.filter((t) => t !== tag),
                    })
                  }
                  className="hover:line-through text-[var(--velum-ink-secondary)] cursor-pointer"
                >
                  #{tag}
                </button>
              ))}
            </div>
          )}
          <form onSubmit={handleAddTag} className="flex items-center gap-1.5">
            <input
              type="text"
              value={newTagText}
              onChange={(e) => setNewTagText(e.target.value)}
              placeholder="Add tag..."
              className="flex-1 h-7 px-2.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[11.5px] focus:outline-none focus:border-[var(--velum-accent-brand)]"
            />
            <button
              type="submit"
              className="calque-btn-secondary !h-7 !text-[11px]"
            >
              Add
            </button>
          </form>
        </div>

        {/* Checklist */}
        <div className="space-y-2 pt-3 border-t border-[var(--velum-border)]">
          <div className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
            Action Checklist ({node.checklist.filter((c) => c.done).length}/{node.checklist.length})
          </div>
          <div className="space-y-1.5">
            {node.checklist.map((item) => (
              <CalqueCheckbox
                key={item.id}
                checked={item.done}
                onChange={() => {
                  playTactileSound('tick');
                  onUpdateNode(node.id, {
                    checklist: node.checklist.map((c) =>
                      c.id === item.id ? { ...c, done: !c.done } : c
                    ),
                  });
                }}
                label={
                  <span className={item.done ? 'line-through text-[var(--velum-ink-muted)]' : ''}>
                    {item.text}
                  </span>
                }
                className="text-[12px]"
              />
            ))}
          </div>
          <form onSubmit={handleAddChecklist} className="flex items-center gap-1.5">
            <input
              type="text"
              value={newCheckText}
              onChange={(e) => setNewCheckText(e.target.value)}
              placeholder="Add checklist item..."
              className="flex-1 h-7 px-2.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[11.5px] focus:outline-none focus:border-[var(--velum-accent-brand)]"
            />
            <button
              type="submit"
              className="calque-btn-secondary !h-7 !text-[11px]"
            >
              Add
            </button>
          </form>
        </div>

        {/* Pros & Cons */}
        <div className="space-y-2.5 pt-3 border-t border-[var(--velum-border)]">
          <div className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
            Decision Pros &amp; Cons
          </div>
          <div className="space-y-1">
            {node.pros.map((pro, idx) => (
              <div key={idx} className="flex items-center justify-between gap-2 text-[12px] text-[var(--velum-pine)]">
                <span>+ {pro}</span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateNode(node.id, {
                      pros: node.pros.filter((_, i) => i !== idx),
                    })
                  }
                  className="opacity-50 hover:opacity-100 font-mono text-[11px] cursor-pointer"
                >
                  ×
                </button>
              </div>
            ))}
            <form onSubmit={handleAddPro} className="flex items-center gap-1.5">
              <input
                type="text"
                value={newProText}
                onChange={(e) => setNewProText(e.target.value)}
                placeholder="Add pro..."
                className="flex-1 h-7 px-2.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[11.5px] focus:outline-none focus:border-[var(--velum-accent-brand)]"
              />
              <button
                type="submit"
                className="calque-btn-secondary !h-7 !text-[11px]"
              >
                + Pro
              </button>
            </form>
          </div>

          <div className="space-y-1">
            {node.cons.map((con, idx) => (
              <div key={idx} className="flex items-center justify-between gap-2 text-[12px] text-[var(--velum-danger)]">
                <span>− {con}</span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateNode(node.id, {
                      cons: node.cons.filter((_, i) => i !== idx),
                    })
                  }
                  className="opacity-50 hover:opacity-100 font-mono text-[11px] cursor-pointer"
                >
                  ×
                </button>
              </div>
            ))}
            <form onSubmit={handleAddCon} className="flex items-center gap-1.5">
              <input
                type="text"
                value={newConText}
                onChange={(e) => setNewConText(e.target.value)}
                placeholder="Add risk or con..."
                className="flex-1 h-7 px-2.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] text-[11.5px] focus:outline-none focus:border-[var(--velum-accent-brand)]"
              />
              <button
                type="submit"
                className="calque-btn-secondary !h-7 !text-[11px]"
              >
                − Con
              </button>
            </form>
          </div>
        </div>

        {/* Cross-Board Backlinks */}
        {linkableScenes.length > 0 && (
          <div className="space-y-2 pt-3 border-t border-[var(--velum-border)]">
            <div className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
              Calque Board Backlinks ({node.backlinkSceneIds.length})
            </div>
            <div className="space-y-1 max-h-32 overflow-y-auto velum-thin-scroll">
              {linkableScenes.slice(0, 6).map((s) => {
                const linked = node.backlinkSceneIds.includes(s.id);
                return (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-2 py-1 text-[11.5px]"
                  >
                    <button
                      type="button"
                      onClick={() => toggleBacklink(s.id)}
                      className="flex items-center gap-1.5 truncate text-left cursor-pointer"
                    >
                      <span
                        className={`w-4 h-4 rounded-[4px] border flex items-center justify-center shrink-0 ${
                          linked
                            ? 'bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] border-transparent'
                            : 'border-[var(--velum-border-strong)]'
                        }`}
                      >
                        {linked && <IconCheck size={10} />}
                      </span>
                      <span className="truncate">{s.title}</span>
                    </button>
                    {linked && (
                      <button
                        type="button"
                        onClick={() => onOpenBacklinkScene(s.id)}
                        className="font-mono text-[11px] underline shrink-0 cursor-pointer text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]"
                      >
                        Open
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
