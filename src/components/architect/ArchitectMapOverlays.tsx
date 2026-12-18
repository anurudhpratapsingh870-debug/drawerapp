import React, { useMemo, useState } from 'react';
import {
  ArchitectCustomRule,
  ArchitectFlowDefinition,
  ExcalidrawElement,
  ScenePage,
} from '../../types/excalidraw';
import {
  ArchitectureModelKind,
  ArchitectureModelRecord,
  DEFAULT_ARCHITECT_TEAM_RULES,
  evaluateAllVerificationRules,
  extractArchitectureModels,
} from '../../utils/architectGovernanceEngine';
import {
  ArchitectMapFilterState,
  EMPTY_MAP_FILTERS,
  extractAvailableMapTags,
  hasActiveMapFilters,
} from '../../utils/architectMapEngine';
import {
  IconArrowRight,
  IconChevronLeft,
  IconChevronRight,
  IconClose,
  IconFilter,
  IconPlay,
  IconPlus,
  IconRefresh,
  IconShield,
  IconSpark,
} from '../icons/VelumIcons';

// =============================================================================
// 1. BOTTOM LIVE FIELD FILTER BAR (Dims non-matching canvas elements in place)
// =============================================================================
export interface ArchitectFilterBarProps {
  elements: ExcalidrawElement[];
  filters: ArchitectMapFilterState;
  matchedCount: number;
  totalModelCount: number;
  onChangeFilters: (next: ArchitectMapFilterState) => void;
  onClose: () => void;
}

export function ArchitectFilterBar({
  elements,
  filters,
  matchedCount,
  totalModelCount,
  onChangeFilters,
  onClose,
}: ArchitectFilterBarProps) {
  const models = useMemo(() => extractArchitectureModels(elements), [elements]);
  const availableKinds = useMemo(
    () => Array.from(new Set(models.map((m) => m.kind))),
    [models]
  );
  const availableOwners = useMemo(
    () => Array.from(new Set(models.map((m) => m.owner))).slice(0, 6),
    [models]
  );
  const availableTags = useMemo(
    () => extractAvailableMapTags(elements).slice(0, 8),
    [elements]
  );
  const tiers: Array<ArchitectureModelRecord['criticality']> = ['Tier 1', 'Tier 2', 'Infra'];

  const toggleKind = (kind: ArchitectureModelKind) => {
    const exists = filters.kinds.includes(kind);
    onChangeFilters({
      ...filters,
      kinds: exists ? filters.kinds.filter((k) => k !== kind) : [...filters.kinds, kind],
    });
  };

  const toggleTier = (tier: ArchitectureModelRecord['criticality']) => {
    const exists = filters.tiers.includes(tier);
    onChangeFilters({
      ...filters,
      tiers: exists ? filters.tiers.filter((t) => t !== tier) : [...filters.tiers, tier],
    });
  };

  const toggleOwner = (owner: string) => {
    const exists = filters.owners.includes(owner);
    onChangeFilters({
      ...filters,
      owners: exists ? filters.owners.filter((o) => o !== owner) : [...filters.owners, owner],
    });
  };

  const toggleTag = (tag: string) => {
    const activeTags = filters.tags || [];
    const exists = activeTags.includes(tag);
    onChangeFilters({
      ...filters,
      tags: exists ? activeTags.filter((t) => t !== tag) : [...activeTags, tag],
    });
  };

  const isActive = hasActiveMapFilters(filters);

  return (
    <div
      data-testid="architect-map-filter-bar"
      onPointerDown={(e) => e.stopPropagation()}
      className="pointer-events-auto mx-auto max-w-[min(920px,calc(100%-24px))] rounded-[10px] bg-[var(--velum-surface)]/95 backdrop-blur-md border border-[var(--velum-border-strong)] shadow-[var(--shadow-l2)] px-3 py-2 flex flex-wrap items-center gap-2 text-[11.5px]"
    >
      <div className="flex items-center gap-1.5 font-semibold text-[var(--velum-ink)] shrink-0">
        <IconFilter className="w-3.5 h-3.5 text-[var(--velum-accent-ink)]" />
        <span>Map Filters</span>
        <span className="font-mono-tabular text-[10.5px] text-[var(--velum-ink-muted)]">
          {matchedCount}/{totalModelCount}
        </span>
      </div>

      <div className="w-px h-4 bg-[var(--velum-border)] shrink-0" />

      {/* Kind Filters */}
      <div className="flex flex-wrap items-center gap-1">
        {availableKinds.map((kind) => {
          const active = filters.kinds.includes(kind);
          return (
            <button
              key={kind}
              type="button"
              data-testid={`map-filter-kind-${kind.toLowerCase().replace(/\s+/g, '-')}`}
              onClick={() => toggleKind(kind)}
              className={`h-6 px-2 rounded-[6px] border text-[11px] font-medium cursor-pointer transition-colors ${
                active
                  ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)] font-semibold'
                  : 'border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
              }`}
            >
              {kind}
            </button>
          );
        })}
      </div>

      <div className="w-px h-4 bg-[var(--velum-border)] shrink-0" />

      {/* Tier Filters */}
      <div className="flex items-center gap-1">
        {tiers.map((tier) => {
          const active = filters.tiers.includes(tier);
          return (
            <button
              key={tier}
              type="button"
              data-testid={`map-filter-tier-${tier.toLowerCase().replace(/\s+/g, '-')}`}
              onClick={() => toggleTier(tier)}
              className={`h-6 px-2.5 rounded-[6px] border text-[11px] font-medium cursor-pointer transition-colors ${
                active
                  ? 'border-[var(--velum-accent)] bg-[var(--velum-accent)] text-[var(--velum-on-accent)] font-semibold'
                  : 'border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
              }`}
            >
              {tier}
            </button>
          );
        })}
      </div>

      {availableOwners.length > 1 && (
        <>
          <div className="w-px h-4 bg-[var(--velum-border)] shrink-0" />
          <div className="flex flex-wrap items-center gap-1">
            {availableOwners.map((owner) => {
              const active = filters.owners.includes(owner);
              return (
                <button
                  key={owner}
                  type="button"
                  onClick={() => toggleOwner(owner)}
                  className={`h-6 px-2.5 rounded-[6px] border text-[11px] font-medium cursor-pointer transition-colors ${
                    active
                      ? 'border-[var(--velum-accent)] bg-[var(--velum-accent)] text-[var(--velum-on-accent)] font-semibold'
                      : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                  }`}
                >
                  {owner}
                </button>
              );
            })}
          </div>
        </>
      )}

      {availableTags.length > 0 && (
        <>
          <div className="w-px h-4 bg-[var(--velum-border)] shrink-0" />
          <div className="flex flex-wrap items-center gap-1">
            {availableTags.map((entry) => {
              const active = (filters.tags || []).includes(entry.tag);
              return (
                <button
                  key={entry.tag}
                  type="button"
                  data-testid={`map-filter-tag-${entry.tag}`}
                  onClick={() => toggleTag(entry.tag)}
                  className={`h-6 px-2.5 rounded-[6px] border font-mono text-[10.5px] font-medium cursor-pointer transition-colors ${
                    active
                      ? 'border-[var(--velum-accent)] bg-[var(--velum-accent)] text-[var(--velum-on-accent)] font-semibold'
                      : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]'
                  }`}
                >
                  #{entry.tag}
                </button>
              );
            })}
          </div>
        </>
      )}

      <div className="ml-auto flex items-center gap-1.5 shrink-0">
        {isActive && (
          <button
            type="button"
            data-testid="map-filter-clear-btn"
            onClick={() => onChangeFilters(EMPTY_MAP_FILTERS)}
            className="h-6 px-2 rounded-[6px] text-[11px] font-semibold text-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)] cursor-pointer"
          >
            Clear
          </button>
        )}
        <button
          type="button"
          aria-label="Close Map Filters"
          onClick={onClose}
          className="w-6 h-6 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
        >
          <IconClose className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

// =============================================================================
// 2. STEP-BY-STEP PLAYABLE FLOW BAR (Walkthrough Player)
// =============================================================================
export interface ArchitectFlowPlayerBarProps {
  flows: ArchitectFlowDefinition[];
  activeFlowId: string | null;
  activeStepIndex: number;
  isAutoPlaying: boolean;
  onSelectFlow: (flowId: string | null) => void;
  onStepChange: (index: number) => void;
  onToggleAutoPlay: () => void;
  onAutoGenerateFlow: () => void;
  onClose: () => void;
}

export function ArchitectFlowPlayerBar({
  flows,
  activeFlowId,
  activeStepIndex,
  isAutoPlaying,
  onSelectFlow,
  onStepChange,
  onToggleAutoPlay,
  onAutoGenerateFlow,
  onClose,
}: ArchitectFlowPlayerBarProps) {
  const activeFlow = flows.find((f) => f.id === activeFlowId) || flows[0] || null;
  const activeStep = activeFlow?.steps[activeStepIndex] || null;
  const totalSteps = activeFlow?.steps.length || 0;

  return (
    <div
      data-testid="architect-flow-player-bar"
      onPointerDown={(e) => e.stopPropagation()}
      className="pointer-events-auto mx-auto max-w-[min(780px,calc(100%-24px))] rounded-[8px] bg-[var(--velum-surface)]/95 backdrop-blur-md border border-[var(--velum-accent)]/45 shadow-[0_4px_16px_rgba(0,0,0,0.06)] px-3.5 py-2.5 space-y-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-6 h-6 rounded-[6px] bg-[var(--velum-accent)] text-[var(--velum-on-accent)] flex items-center justify-center shrink-0">
            <IconPlay className="w-3 h-3" />
          </span>
          {flows.length > 0 ? (
            <select
              aria-label="Select Architecture Flow"
              value={activeFlow?.id || ''}
              onChange={(e) => {
                onSelectFlow(e.target.value);
                onStepChange(0);
              }}
              className="h-7 px-2 rounded-[6px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] text-[12px] font-semibold text-[var(--velum-ink)] focus:outline-none"
            >
              {flows.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.steps.length} steps)
                </option>
              ))}
            </select>
          ) : (
            <span className="text-[12px] font-semibold text-[var(--velum-ink)]">
              Playable Architecture Flows
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="architect-flow-autogen-btn"
            onClick={onAutoGenerateFlow}
            className="h-7 px-2.5 rounded-[6px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[11px] font-semibold text-[var(--velum-ink)] inline-flex items-center gap-1 cursor-pointer"
          >
            <IconSpark className="w-3 h-3 text-[var(--velum-accent)]" />
            <span>Auto-Trace Flow</span>
          </button>

          {activeFlow && totalSteps > 0 && (
            <>
              <button
                type="button"
                data-testid="architect-flow-prev-btn"
                disabled={activeStepIndex <= 0}
                onClick={() => onStepChange(Math.max(0, activeStepIndex - 1))}
                aria-label="Previous flow step"
                className="w-7 h-7 rounded-[6px] border border-[var(--velum-border)] flex items-center justify-center text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] disabled:opacity-35 cursor-pointer"
              >
                <IconChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                data-testid="architect-flow-play-toggle"
                onClick={onToggleAutoPlay}
                className="h-7 px-2.5 rounded-[6px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[11.5px] font-semibold cursor-pointer"
              >
                {isAutoPlaying ? 'Pause' : 'Auto-Play'}
              </button>
              <button
                type="button"
                data-testid="architect-flow-next-btn"
                disabled={activeStepIndex >= totalSteps - 1}
                onClick={() => onStepChange(Math.min(totalSteps - 1, activeStepIndex + 1))}
                aria-label="Next flow step"
                className="w-7 h-7 rounded-[6px] border border-[var(--velum-border)] flex items-center justify-center text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] disabled:opacity-35 cursor-pointer"
              >
                <IconChevronRight className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          <button
            type="button"
            data-testid="architect-flow-close-btn"
            aria-label="Exit Flow Walkthrough"
            onClick={onClose}
            className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
          >
            <IconClose className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {activeStep ? (
        <div className="pt-1 border-t border-[var(--velum-border)] flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div data-testid="architect-flow-step-title" className="text-[12.5px] font-bold text-[var(--velum-ink)]">
              {activeStep.title}
            </div>
            <p className="text-[11.5px] text-[var(--velum-ink-secondary)] mt-0.5 leading-snug">
              {activeStep.detail}
            </p>
          </div>
          <span className="font-mono-tabular text-[11px] font-semibold text-[var(--velum-accent)] shrink-0">
            Step {activeStepIndex + 1} / {totalSteps}
          </span>
        </div>
      ) : (
        <p className="text-[11.5px] text-[var(--velum-ink-secondary)] pt-1 border-t border-[var(--velum-border)]">
          Click <strong>Auto-Trace Flow</strong> to trace a step-by-step request path across your connected architecture nodes.
        </p>
      )}
    </div>
  );
}

// =============================================================================
// 3. PRESENT MODE RECORD SLIDE-OVER DRAWER (Opens when clicking a box in Present Mode)
// =============================================================================
export interface ArchitectRecordDrawerProps {
  element: ExcalidrawElement;
  allElements: ExcalidrawElement[];
  pages: ScenePage[];
  rightOffsetPx?: number;
  onDrillDownPage: (pageId: string) => void;
  onFocusElement: (elementId: string) => void;
  onClose: () => void;
}

export function ArchitectRecordDrawer({
  element,
  allElements,
  pages,
  rightOffsetPx = 0,
  onDrillDownPage,
  onFocusElement,
  onClose,
}: ArchitectRecordDrawerProps) {
  const models = useMemo(() => extractArchitectureModels(allElements), [allElements]);
  const record = models.find((m) => m.elementId === element.id);
  const byId = useMemo(() => new Map(models.map((m) => [m.elementId, m])), [models]);

  const incoming = useMemo(
    () =>
      allElements
        .filter(
          (e) => !e.isDeleted && (e.type === 'arrow' || e.type === 'line') && e.endBinding?.elementId === element.id
        )
        .map((edge) => ({
          edgeId: edge.id,
          label: edge.text || 'Flow',
          peer: edge.startBinding?.elementId ? byId.get(edge.startBinding.elementId) : null,
        })),
    [allElements, element.id, byId]
  );

  const outgoing = useMemo(
    () =>
      allElements
        .filter(
          (e) => !e.isDeleted && (e.type === 'arrow' || e.type === 'line') && e.startBinding?.elementId === element.id
        )
        .map((edge) => ({
          edgeId: edge.id,
          label: edge.text || 'Flow',
          peer: edge.endBinding?.elementId ? byId.get(edge.endBinding.elementId) : null,
        })),
    [allElements, element.id, byId]
  );

  const linkedPage =
    element.linkTarget?.kind === 'page'
      ? pages.find((p) => p.id === element.linkTarget?.targetId) || null
      : null;

  return (
    <aside
      data-testid="architect-record-drawer"
      onPointerDown={(e) => e.stopPropagation()}
      style={{ right: `${16 + rightOffsetPx}px` }}
      className="fixed top-[92px] z-40 w-[330px] max-h-[calc(100vh-112px)] rounded-[16px] bg-[var(--velum-surface)] border border-[var(--velum-border-strong)] shadow-[0_12px_32px_rgba(0,0,0,0.18)] flex flex-col overflow-hidden"
    >
      <div className="px-4 py-3 border-b border-[var(--velum-border)] flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[10.5px] font-mono uppercase tracking-[0.06em] text-[var(--velum-accent)] font-semibold">
            Model Record · {record?.kind || 'Component'}
          </div>
          <h3 className="font-display text-[15px] font-bold text-[var(--velum-ink)] truncate mt-0.5">
            {record?.name || element.text || 'Component'}
          </h3>
        </div>
        <button
          type="button"
          aria-label="Close Record Drawer"
          onClick={onClose}
          className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] cursor-pointer shrink-0"
        >
          <IconClose className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 velum-thin-scroll text-[12px]">
        {linkedPage && (
          <button
            type="button"
            data-testid="record-drilldown-view-btn"
            onClick={() => onDrillDownPage(linkedPage.id)}
            className="w-full h-9 px-3 rounded-[8px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[12px] font-semibold flex items-center justify-between cursor-pointer transition-colors"
          >
            <span>Drill Into View: {linkedPage.name}</span>
            <IconArrowRight size={14} />
          </button>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <div className="p-2.5 rounded-[8px] bg-[var(--velum-surface-muted)]/60 border border-[var(--velum-border)]">
            <div className="text-[10px] uppercase tracking-wider text-[var(--velum-ink-muted)]">Technology</div>
            <div className="font-mono text-[11.5px] font-semibold text-[var(--velum-ink)] mt-0.5 break-words whitespace-normal">
              {record?.technology || '—'}
            </div>
          </div>
          <div className="p-2.5 rounded-[8px] bg-[var(--velum-surface-muted)]/60 border border-[var(--velum-border)]">
            <div className="text-[10px] uppercase tracking-wider text-[var(--velum-ink-muted)]">Owner Team</div>
            <div className="text-[11.5px] font-semibold text-[var(--velum-ink)] mt-0.5 break-words whitespace-normal">
              {record?.owner || 'Platform Team'}
            </div>
          </div>
          <div className="p-2.5 rounded-[8px] bg-[var(--velum-surface-muted)]/60 border border-[var(--velum-border)]">
            <div className="text-[10px] uppercase tracking-wider text-[var(--velum-ink-muted)]">Criticality</div>
            <div className="text-[11.5px] font-semibold text-[var(--velum-ink)] mt-0.5">
              {record?.criticality || 'Tier 2'}
            </div>
          </div>
          <div className="p-2.5 rounded-[8px] bg-[var(--velum-surface-muted)]/60 border border-[var(--velum-border)]">
            <div className="text-[10px] uppercase tracking-wider text-[var(--velum-ink-muted)]">SLA / Status</div>
            <div className="font-mono text-[11.5px] font-semibold text-[var(--velum-ink)] mt-0.5 break-words whitespace-normal">
              {record?.slaMetric || '—'} · {record?.status || 'production'}
            </div>
          </div>
        </div>

        {((element.tags && element.tags.length > 0) || (element.adrIds && element.adrIds.length > 0)) && (
          <div className="flex flex-wrap items-center gap-1.5">
            {element.adrIds?.map((adrId) => (
              <span
                key={adrId}
                className="px-1.5 py-0.5 rounded-[4px] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-mono text-[10px] font-semibold"
              >
                {adrId}
              </span>
            ))}
            {element.tags?.map((tag) => (
              <span
                key={tag}
                className="px-1.5 py-0.5 rounded-[4px] bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] font-mono text-[10px]"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        <div className="space-y-2">
          <div className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
            Incoming Flows ({incoming.length})
          </div>
          {incoming.length === 0 ? (
            <div className="text-[11.5px] text-[var(--velum-ink-muted)]">No upstream callers</div>
          ) : (
            <div className="space-y-1">
              {incoming.map((item) => (
                <button
                  key={item.edgeId}
                  type="button"
                  onClick={() => item.peer && onFocusElement(item.peer.elementId)}
                  className="w-full px-2.5 py-1.5 rounded-[8px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] flex items-center justify-between text-left cursor-pointer"
                >
                  <span className="font-medium text-[var(--velum-ink)] truncate">
                    {item.peer?.name || 'Upstream'}
                  </span>
                  <span className="font-mono text-[10.5px] text-[var(--velum-ink-muted)] shrink-0">
                    {item.label}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2">
          <div className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
            Downstream Calls ({outgoing.length})
          </div>
          {outgoing.length === 0 ? (
            <div className="text-[11.5px] text-[var(--velum-ink-muted)]">Terminal sink / datastore</div>
          ) : (
            <div className="space-y-1">
              {outgoing.map((item) => (
                <button
                  key={item.edgeId}
                  type="button"
                  onClick={() => item.peer && onFocusElement(item.peer.elementId)}
                  className="w-full px-2.5 py-1.5 rounded-[8px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] flex items-center justify-between text-left cursor-pointer"
                >
                  <span className="font-medium text-[var(--velum-ink)] truncate">
                    {item.peer?.name || 'Downstream'}
                  </span>
                  <span className="font-mono text-[10.5px] text-[var(--velum-ink-muted)] shrink-0">
                    {item.label}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}

// =============================================================================
// 4. DIAGRAM VERIFICATION & CUSTOM TEAM RULES DRAWER (Eraser /diagram-verification)
// =============================================================================
export interface ArchitectVerifyDrawerProps {
  elements: ExcalidrawElement[];
  customRules?: ArchitectCustomRule[];
  dismissedRuleIds?: string[];
  rightOffsetPx?: number;
  onUpdateCustomRules: (next: ArchitectCustomRule[]) => void;
  onToggleDismissRule: (ruleId: string) => void;
  onFocusElements: (elementIds: string[]) => void;
  onAutoFixIssues?: () => void;
  onClose: () => void;
}

export function ArchitectVerifyDrawer({
  elements,
  customRules,
  dismissedRuleIds = [],
  rightOffsetPx = 0,
  onUpdateCustomRules,
  onToggleDismissRule,
  onFocusElements,
  onAutoFixIssues,
  onClose,
}: ArchitectVerifyDrawerProps) {
  const [showDismissed, setShowDismissed] = useState(false);
  const [showNewRuleForm, setShowNewRuleForm] = useState(false);
  const [newRuleTitle, setNewRuleTitle] = useState('');
  const [newRuleKind, setNewRuleKind] = useState<ArchitectCustomRule['kind']>('require_keyword');
  const [newRuleTarget, setNewRuleTarget] = useState('TLS');
  const [newRuleSeverity, setNewRuleSeverity] = useState<'warn' | 'fail'>('warn');
  const [runCounter, setRunCounter] = useState(0);

  const activeRules = customRules ?? DEFAULT_ARCHITECT_TEAM_RULES;

  const findings = useMemo(
    () => evaluateAllVerificationRules(elements, activeRules, dismissedRuleIds),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [elements, activeRules, dismissedRuleIds, runCounter]
  );

  const visibleFindings = findings.filter((f) => showDismissed || !f.dismissed);
  const openIssues = findings.filter((f) => !f.dismissed && f.status !== 'pass');
  const passCount = findings.filter((f) => f.status === 'pass').length;

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRuleTitle.trim()) return;
    const created: ArchitectCustomRule = {
      id: `team_custom_${Date.now()}`,
      title: newRuleTitle.trim(),
      category: 'Standards',
      severity: newRuleSeverity,
      kind: newRuleKind,
      targetValue:
        newRuleKind === 'require_keyword' || newRuleKind === 'forbid_keyword'
          ? newRuleTarget.trim()
          : undefined,
      enabled: true,
    };
    onUpdateCustomRules([...activeRules, created]);
    setNewRuleTitle('');
    setShowNewRuleForm(false);
  };

  return (
    <aside
      data-testid="architect-verify-drawer"
      onPointerDown={(e) => e.stopPropagation()}
      style={{ right: `${16 + rightOffsetPx}px` }}
      className="fixed top-[84px] z-40 w-[336px] max-h-[calc(100vh-176px)] rounded-[10px] bg-[var(--velum-surface)] border border-[var(--velum-border-strong)] shadow-[var(--shadow-l3)] flex flex-col overflow-hidden"
    >
      <div className="px-4 py-3 border-b border-[var(--velum-border)] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <IconShield className="w-4 h-4 text-[var(--velum-accent)] shrink-0" />
          <div className="min-w-0">
            <div className="text-[13px] font-bold text-[var(--velum-ink)]">
              Diagram Verification
            </div>
            <div className="text-[11px] text-[var(--velum-ink-muted)] font-mono-tabular">
              {openIssues.length} open issue{openIssues.length === 1 ? '' : 's'} · {passCount} passed
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {onAutoFixIssues && openIssues.length > 0 && (
            <button
              type="button"
              data-testid="verify-autofix-btn"
              title="Automatically label connectors, add VPC isolation, owner/SLA specs & legend"
              onClick={onAutoFixIssues}
              className="h-7 px-2 rounded-[6px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <span>Auto-Fix</span>
            </button>
          )}
          <button
            type="button"
            data-testid="verify-rerun-btn"
            title="Re-run verification checks"
            onClick={() => setRunCounter((c) => c + 1)}
            className="h-7 px-2 rounded-[6px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
          >
            <IconRefresh className="w-3 h-3" />
            <span>Re-run</span>
          </button>
          <button
            type="button"
            aria-label="Close Verification Report"
            onClick={onClose}
            className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
          >
            <IconClose className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Add Custom Team Rule Bar */}
      <div className="px-3.5 py-2 border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/40 flex items-center justify-between gap-2 text-[11px] shrink-0">
        <button
          type="button"
          data-testid="verify-add-rule-toggle"
          onClick={() => setShowNewRuleForm((v) => !v)}
          className="font-semibold text-[var(--velum-accent)] hover:underline inline-flex items-center gap-1 cursor-pointer"
        >
          <IconPlus className="w-3 h-3" />
          <span>Add Team Rule</span>
        </button>
        <label className="inline-flex items-center gap-1.5 text-[var(--velum-ink-secondary)] cursor-pointer">
          <input
            type="checkbox"
            checked={showDismissed}
            onChange={(e) => setShowDismissed(e.target.checked)}
            className="rounded"
          />
          <span>Show dismissed ({dismissedRuleIds.length})</span>
        </label>
      </div>

      {showNewRuleForm && (
        <form
          onSubmit={handleAddRule}
          data-testid="verify-new-rule-form"
          className="p-3.5 border-b border-[var(--velum-border)] bg-[var(--velum-bg)]/60 space-y-2 text-[11.5px] shrink-0"
        >
          <input
            type="text"
            data-testid="verify-rule-title-input"
            placeholder="Rule title (e.g. Enforce mTLS on ingress)"
            value={newRuleTitle}
            onChange={(e) => setNewRuleTitle(e.target.value)}
            className="w-full h-7.5 px-2.5 rounded-[6px] bg-[var(--velum-surface)] border border-[var(--velum-border)] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
          />
          <div className="grid grid-cols-2 gap-1.5">
            <select
              value={newRuleKind}
              onChange={(e) => setNewRuleKind(e.target.value as ArchitectCustomRule['kind'])}
              className="h-7 px-2 rounded-[6px] bg-[var(--velum-surface)] border border-[var(--velum-border)] text-[var(--velum-ink)]"
            >
              <option value="require_keyword">Require Keyword</option>
              <option value="forbid_keyword">Forbid Keyword</option>
              <option value="require_owner">Require Tier-1 Owner</option>
              <option value="require_sla">Require Tier-1 SLA</option>
              <option value="require_protocol_labels">Require Protocol Labels</option>
            </select>
            <select
              value={newRuleSeverity}
              onChange={(e) => setNewRuleSeverity(e.target.value as 'warn' | 'fail')}
              className="h-7 px-2 rounded-[6px] bg-[var(--velum-surface)] border border-[var(--velum-border)] text-[var(--velum-ink)]"
            >
              <option value="warn">Severity: Warn</option>
              <option value="fail">Severity: Fail</option>
            </select>
          </div>
          {(newRuleKind === 'require_keyword' || newRuleKind === 'forbid_keyword') && (
            <input
              type="text"
              data-testid="verify-rule-target-input"
              placeholder="Keyword to match (e.g. TLS, gRPC, SOAP)"
              value={newRuleTarget}
              onChange={(e) => setNewRuleTarget(e.target.value)}
              className="w-full h-7 px-2.5 rounded-[6px] bg-[var(--velum-surface)] border border-[var(--velum-border)] font-mono text-[11px] text-[var(--velum-ink)]"
            />
          )}
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setShowNewRuleForm(false)}
              className="h-7 px-2.5 rounded-[6px] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              data-testid="verify-rule-save-btn"
              className="h-7 px-3 rounded-[6px] bg-[var(--velum-accent)] text-[var(--velum-on-accent)] font-semibold cursor-pointer"
            >
              Save Rule
            </button>
          </div>
        </form>
      )}

      {/* Findings List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2 velum-thin-scroll">
        {visibleFindings.map((item) => {
          const tone =
            item.status === 'pass'
              ? 'border-emerald-500/30 bg-emerald-500/8 text-emerald-700 dark:text-emerald-300'
              : item.status === 'fail'
              ? 'border-rose-500/30 bg-rose-500/8 text-rose-700 dark:text-rose-300'
              : 'border-amber-500/30 bg-amber-500/8 text-amber-700 dark:text-amber-300';
          return (
            <div
              key={item.id}
              data-testid={`verify-finding-${item.id}`}
              className={`rounded-[8px] border border-[var(--velum-border)] p-3 space-y-1.5 transition-opacity ${
                item.dismissed ? 'opacity-50' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold uppercase border ${tone}`}
                    >
                      {item.status}
                    </span>
                    <span className="text-[10px] font-mono uppercase text-[var(--velum-ink-muted)]">
                      {item.source === 'team' ? 'Team Rule' : item.category}
                    </span>
                  </div>
                  <div className="text-[12px] font-semibold text-[var(--velum-ink)] mt-1 leading-snug">
                    {item.title}
                  </div>
                </div>
              </div>

              <p className="text-[11.5px] text-[var(--velum-ink-secondary)] leading-snug">
                {item.detail}
              </p>

              <div className="flex items-center justify-between pt-1 gap-2">
                {item.affectedElementIds.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => onFocusElements(item.affectedElementIds)}
                    className="text-[11px] font-semibold text-[var(--velum-accent)] hover:underline cursor-pointer"
                  >
                    Highlight {item.affectedElementIds.length} node
                    {item.affectedElementIds.length === 1 ? '' : 's'} →
                  </button>
                ) : (
                  <span />
                )}

                {item.status !== 'pass' && (
                  <button
                    type="button"
                    data-testid={`verify-dismiss-${item.id}`}
                    onClick={() => onToggleDismissRule(item.id)}
                    className="text-[11px] font-medium text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
                  >
                    {item.dismissed ? 'Restore' : 'Not an issue'}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
