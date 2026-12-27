import React, { useMemo, useState } from 'react';
import { AlertTriangle, PanelLeftOpen, RefreshCw, X } from 'lucide-react';
import type { ArchitectWorkspaceView, ExcalidrawElement } from '../../../types/excalidraw';
import { useSchemaGovernanceState } from '../../../hooks/useSchemaGovernanceState';
import { SchemaGovernanceRail } from './SchemaGovernanceRail';
import { SchemaRecordInspector } from './SchemaRecordInspector';
import { SchemaMapsExplorer } from './SchemaMapsExplorer';
import { SchemaModelsTable } from './SchemaModelsTable';
import { SchemaRulesView } from './SchemaRulesView';
import { SchemaProposalsView } from './SchemaProposalsView';
import { SchemaReviewsView } from './SchemaReviewsView';
import { SchemaApprovalsView } from './SchemaApprovalsView';
import { SchemaImportSyncModal } from './SchemaImportSyncModal';
import { SchemaIntegrationsDrawer } from './SchemaIntegrationsDrawer';

interface SchemaGovernanceWorkspaceProps {
  activeView: ArchitectWorkspaceView;
  onSelectView: (view: ArchitectWorkspaceView) => void;
  onOpenCanvasMap: () => void;
  workspaceId?: string | null;
  sceneId: string;
  elements: ExcalidrawElement[];
  actorName: string;
  onToast?: (msg: string) => void;
  embedded?: boolean;
}

export const SchemaGovernanceWorkspace: React.FC<SchemaGovernanceWorkspaceProps> = ({
  activeView,
  onSelectView,
  onOpenCanvasMap,
  workspaceId,
  sceneId,
  elements,
  actorName,
  onToast,
  embedded = false,
}) => {
  const gov = useSchemaGovernanceState({
    workspaceId,
    sceneId,
    elements,
    actorName,
    onToast,
  });

  const [railOpen, setRailOpen] = useState(() =>
    typeof window === 'undefined' ? true : window.innerWidth >= 1024
  );
  const [activeMapId, setActiveMapId] = useState('map_estate');
  const [importOpen, setImportOpen] = useState(false);
  const [integrationsOpen, setIntegrationsOpen] = useState(false);

  const selectViewResponsive = (nextView: ArchitectWorkspaceView) => {
    onSelectView(nextView);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setRailOpen(false);
    }
  };

  const counts = useMemo(() => {
    const openMustFix = gov.liveFindings.filter((f) => f.severity === 'must_fix' && !f.resolved).length;
    const openOptional = gov.liveFindings.filter((f) => f.severity === 'optional' && !f.resolved).length;
    const pendingApprovals = gov.proposals.filter(
      (p) => p.status !== 'merged' && p.status !== 'rejected'
    ).length;
    return {
      maps: gov.maps.length,
      models: gov.models.length,
      rules: gov.rules.filter((r) => r.enabled).length,
      proposals: gov.proposals.length,
      openMustFix,
      openOptional,
      pendingApprovals,
    };
  }, [gov.maps, gov.models, gov.rules, gov.proposals, gov.liveFindings]);

  const inspectedHistory = gov.inspectedModel
    ? gov.historyByModelId[gov.inspectedModel.id] || []
    : [];

  return (
    <div
      data-testid="schema-governance-workspace"
      className="schema-eraser-studio relative flex-1 min-h-0 flex overflow-hidden bg-[var(--bg-page)]"
    >
      {/* Left ClickUp-style Governance Rail (hidden when embedded inside SchemaDedicatedApp so there is never a double sidebar) */}
      {!embedded && (
        <SchemaGovernanceRail
          activeView={activeView}
          onSelectView={selectViewResponsive}
          open={railOpen}
          onClose={() => setRailOpen(false)}
          storageMode={gov.storageMode}
          counts={counts}
          maps={gov.maps}
          activeMapId={activeMapId}
          onSelectMap={(id) => {
            setActiveMapId(id);
            selectViewResponsive('maps');
          }}
          proposals={gov.proposals}
          selectedProposalId={gov.selectedProposalId}
          onSelectProposal={(id) => {
            gov.setSelectedProposalId(id);
          }}
          onOpenImportModal={() => {
            if (typeof window !== 'undefined' && window.innerWidth < 1024) setRailOpen(false);
            setImportOpen(true);
          }}
          onOpenIntegrations={() => {
            if (typeof window !== 'undefined' && window.innerWidth < 1024) setRailOpen(false);
            setIntegrationsOpen(true);
          }}
          onOpenCanvasMap={onOpenCanvasMap}
        />
      )}

      {/* Center Pillar Workspace */}
      <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
        {/* Embedded single-row Eraser-style horizontal pillar tabs (eliminates double sidebar) */}
        {embedded && (
          <div className="px-4 sm:px-6 h-11 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center justify-between gap-3 shrink-0 overflow-x-auto no-scrollbar">
            <nav aria-label="Schema governance views" className="flex items-center gap-1 shrink-0">
              {(['maps', 'models', 'rules', 'proposals', 'reviews', 'approvals'] as ArchitectWorkspaceView[]).map((v) => {
                const active = activeView === v;
                const badgeCount =
                  v === 'maps'
                    ? counts.maps
                    : v === 'models'
                      ? counts.models
                      : v === 'rules'
                        ? counts.rules
                        : v === 'proposals'
                          ? counts.proposals
                          : v === 'reviews'
                            ? counts.openMustFix
                            : counts.pendingApprovals;
                return (
                  <button
                    key={v}
                    type="button"
                    onClick={() => onSelectView(v)}
                    className={`h-7 px-2.5 rounded-[6px] text-[12.5px] capitalize inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                      active
                        ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)] font-semibold'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]/60'
                    }`}
                  >
                    <span>{v}</span>
                    {badgeCount > 0 && (
                      <span
                        className={`text-[10.5px] font-mono tabular-nums ${
                          v === 'reviews' && counts.openMustFix > 0
                            ? 'text-[var(--accent-red)] font-semibold'
                            : 'text-[var(--text-subtle)]'
                        }`}
                      >
                        {badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setImportOpen(true)}
                className="h-7 px-2.5 rounded-[6px] border border-[var(--border-default)] text-[11.5px] font-medium text-[var(--text-variant)] hover:bg-[var(--bg-subtle)] cursor-pointer whitespace-nowrap"
              >
                Import
              </button>
              <button
                type="button"
                onClick={() => setIntegrationsOpen(true)}
                className="h-7 px-2.5 rounded-[6px] border border-[var(--border-default)] text-[11.5px] font-medium text-[var(--text-variant)] hover:bg-[var(--bg-subtle)] cursor-pointer whitespace-nowrap"
              >
                Integrations
              </button>
            </div>
          </div>
        )}

        {/* Compact rail toggle bar (always visible on mobile < sm or when rail collapsed) */}
        {!embedded && !railOpen && (
          <div className="px-3 py-1.5 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center justify-between gap-2 overflow-x-auto">
            <button
              type="button"
              data-testid="schema-open-rail-btn"
              onClick={() => setRailOpen(true)}
              aria-label="Open governance sidebar"
              className="h-7 px-2 rounded-[var(--radius-sm)] text-[11.5px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <PanelLeftOpen className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
              <span>Menu</span>
            </button>
            <nav aria-label="Mobile governance pillars" className="sm:hidden flex items-center gap-1 overflow-x-auto">
              {(['maps', 'models', 'rules', 'proposals', 'reviews', 'approvals'] as ArchitectWorkspaceView[]).map(
                (v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => onSelectView(v)}
                    className={`px-2 py-1 rounded-[var(--radius-sm)] text-[11px] capitalize whitespace-nowrap cursor-pointer ${
                      activeView === v
                        ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)] font-semibold'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {v}
                  </button>
                )
              )}
            </nav>
          </div>
        )}

        {gov.error && (
          <div
            role="alert"
            className="px-4 py-2 border-b border-[var(--border-hairline)] bg-[var(--accent-red)]/10 text-[var(--accent-red)] flex items-center justify-between gap-2 text-[12px]"
          >
            <span className="flex items-center gap-2 min-w-0">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{gov.error}</span>
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void gov.reload()}
                className="inline-flex items-center gap-1 font-medium hover:underline cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                Retry
              </button>
              <button
                type="button"
                aria-label="Dismiss error"
                onClick={gov.clearError}
                className="cursor-pointer opacity-80 hover:opacity-100"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Loading skeleton (matched geometry) */}
        {gov.loading ? (
          <div className="flex-1 p-6 space-y-4">
            <div className="er-shimmer h-8 w-56 rounded-[var(--radius-md)] bg-[var(--bg-subtle)]" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {[1, 2, 3].map((k) => (
                <div
                  key={k}
                  className="er-shimmer h-28 rounded-[var(--radius-md)] bg-[var(--bg-subtle)]"
                />
              ))}
            </div>
            <div className="er-shimmer h-56 rounded-[var(--radius-md)] bg-[var(--bg-subtle)]" />
          </div>
        ) : activeView === 'maps' ? (
          <SchemaMapsExplorer
            maps={gov.maps}
            models={gov.models}
            findings={gov.liveFindings}
            activeMapId={activeMapId}
            onSelectMap={setActiveMapId}
            inspectedModelKey={gov.inspectedModelKey}
            onInspectModel={(key) => gov.setInspectedModelKey(key)}
            onSyncFromCanvas={gov.syncFromCanvasElements}
            onOpenImport={() => setImportOpen(true)}
            onOpenCanvas={onOpenCanvasMap}
            onApplyNlMapEdit={gov.applyNlMapEdit}
            busyAction={gov.busyAction}
          />
        ) : activeView === 'models' ? (
          <SchemaModelsTable
            models={gov.models}
            findings={gov.liveFindings}
            inspectedModelKey={gov.inspectedModelKey}
            onInspectModel={(key) => gov.setInspectedModelKey(key)}
            onCreateModel={gov.createModel}
            onBulkUpdate={gov.bulkUpdateModels}
            onOpenImport={() => setImportOpen(true)}
            onSyncFromCanvas={gov.syncFromCanvasElements}
          />
        ) : activeView === 'rules' ? (
          <SchemaRulesView
            rules={gov.rules}
            onLoadStarterRules={gov.loadStarterRules}
            onUpsertRule={gov.upsertRule}
            onDeleteRule={gov.removeRule}
            onExtractRulesWithAi={gov.extractRulesWithAi}
            busyAction={gov.busyAction}
          />
        ) : activeView === 'proposals' ? (
          <SchemaProposalsView
            proposals={gov.proposals}
            activeProposal={gov.activeProposal}
            findings={gov.liveFindings}
            onSelectProposal={gov.setSelectedProposalId}
            onCreateProposal={async () => gov.createProposal()}
            onUpdateProposal={gov.updateProposal}
            onDraftWithAi={gov.draftProposalWithAi}
            onInspectModel={(key) => gov.setInspectedModelKey(key)}
            onRunReview={async (id) => {
              await gov.runReviewAgent(id, true);
              onSelectView('reviews');
            }}
            busyAction={gov.busyAction}
          />
        ) : activeView === 'reviews' ? (
          <SchemaReviewsView
            activeProposal={gov.activeProposal}
            runs={gov.activeProposalRuns}
            liveFindings={gov.liveFindings}
            liveCategorySummary={gov.liveCategorySummary}
            onRunReview={async (id, includeAi) => {
              await gov.runReviewAgent(id, includeAi ?? true);
            }}
            onInspectModel={(key) => gov.setInspectedModelKey(key)}
            busyAction={gov.busyAction}
          />
        ) : (
          <SchemaApprovalsView
            proposals={gov.proposals}
            activeProposal={gov.activeProposal}
            activeProposalRuns={gov.activeProposalRuns}
            threads={gov.threads}
            trustSettings={gov.trustSettings}
            actorName={actorName}
            onSelectProposal={gov.setSelectedProposalId}
            onRecordDecision={gov.recordReviewerDecision}
            onMergeProposal={gov.mergeProposal}
            onCreateThread={gov.createThread}
            onReplyThread={gov.replyToThread}
            onToggleResolveThread={gov.toggleResolveThread}
            busyAction={gov.busyAction}
          />
        )}
      </div>

      {/* Right Record Inspector Slide-over */}
      <SchemaRecordInspector
        model={gov.inspectedModel}
        allModels={gov.models}
        history={inspectedHistory}
        findings={gov.liveFindings}
        threads={gov.threads}
        onClose={() => gov.setInspectedModelKey(null)}
        onUpdateModel={gov.updateModel}
        onSelectModelKey={(key) => gov.setInspectedModelKey(key)}
        onCreateThread={gov.createThread}
        onToggleResolveThread={gov.toggleResolveThread}
      />

      {/* Unified Import & Diff Preview Modal */}
      <SchemaImportSyncModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onPreview={gov.previewImport}
        onCommit={gov.commitImport}
        busyAction={gov.busyAction}
      />

      {/* MCP Agents, GitHub Bot & Enterprise Trust Drawer */}
      <SchemaIntegrationsDrawer
        open={integrationsOpen}
        onClose={() => setIntegrationsOpen(false)}
        gitWatch={gov.gitWatch}
        onUpdateGitWatch={gov.setGitWatch}
        trustSettings={gov.trustSettings}
        onUpdateTrustSettings={gov.setTrustSettings}
      />
    </div>
  );
};
