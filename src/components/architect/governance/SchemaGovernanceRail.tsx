import React from 'react';
import {
  CheckCircle2,
  Cloud,
  Database,
  FileDiff,
  GitBranch,
  HardDrive,
  Map as MapIcon,
  PanelLeftClose,
  Plug,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import type { ArchitectWorkspaceView } from '../../../types/excalidraw';
import {
  ARCH_RULE_CATEGORY_META,
  type ArchMapRecord,
  type ArchProposalRecord,
} from '../../../types/schemaGovernance';

interface SchemaGovernanceRailProps {
  activeView: ArchitectWorkspaceView;
  onSelectView: (view: ArchitectWorkspaceView) => void;
  open: boolean;
  onClose: () => void;
  storageMode: 'firestore' | 'local';
  counts: {
    maps: number;
    models: number;
    rules: number;
    proposals: number;
    openMustFix: number;
    openOptional: number;
    pendingApprovals: number;
  };
  maps: ArchMapRecord[];
  activeMapId: string;
  onSelectMap: (mapId: string) => void;
  proposals: ArchProposalRecord[];
  selectedProposalId: string | null;
  onSelectProposal: (proposalId: string) => void;
  onOpenImportModal: () => void;
  onOpenIntegrations: () => void;
  onOpenCanvasMap: () => void;
}

const PILLAR_ITEMS: Array<{
  id: ArchitectWorkspaceView;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'maps', label: 'Maps', icon: MapIcon },
  { id: 'models', label: 'Models', icon: Database },
  { id: 'rules', label: 'Rules', icon: ShieldCheck },
  { id: 'proposals', label: 'Proposals', icon: FileDiff },
  { id: 'reviews', label: 'Reviews', icon: Sparkles },
  { id: 'approvals', label: 'Approvals', icon: CheckCircle2 },
];

export const SchemaGovernanceRail: React.FC<SchemaGovernanceRailProps> = ({
  activeView,
  onSelectView,
  open,
  onClose,
  storageMode,
  counts,
  maps,
  activeMapId,
  onSelectMap,
  proposals,
  selectedProposalId,
  onSelectProposal,
  onOpenImportModal,
  onOpenIntegrations,
  onOpenCanvasMap,
}) => {
  if (!open) return null;

  const badgeFor = (id: ArchitectWorkspaceView): { text: string; tone?: 'alert' | 'muted' } | null => {
    switch (id) {
      case 'maps':
        return { text: String(counts.maps), tone: 'muted' };
      case 'models':
        return { text: String(counts.models), tone: 'muted' };
      case 'rules':
        return { text: String(counts.rules), tone: 'muted' };
      case 'proposals':
        return { text: String(counts.proposals), tone: 'muted' };
      case 'reviews':
        if (counts.openMustFix > 0) return { text: String(counts.openMustFix), tone: 'alert' };
        if (counts.openOptional > 0) return { text: String(counts.openOptional), tone: 'muted' };
        return null;
      case 'approvals':
        return counts.pendingApprovals > 0 ? { text: String(counts.pendingApprovals), tone: 'muted' } : null;
      default:
        return null;
    }
  };

  const regionMaps = maps.filter((m) => m.level === 'estate' || m.level === 'region');

  return (
    <aside
      data-testid="schema-governance-rail"
      aria-label="Schema governance navigation"
      className="absolute lg:static inset-y-0 left-0 z-30 w-[240px] shrink-0 flex flex-col border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-float)] lg:shadow-none"
    >
      {/* Top Rail Header with 1-click Back to Canvas */}
      <div className="h-[44px] px-3 flex items-center justify-between border-b border-[var(--border-hairline)]">
        <button
          type="button"
          onClick={onOpenCanvasMap}
          className="h-8 px-2 rounded-[6px] inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
        >
          <span aria-hidden="true">←</span>
          <span>Back to Canvas</span>
        </button>
        <button
          type="button"
          onClick={onClose}
          title="Collapse sidebar"
          aria-label="Collapse governance sidebar"
          className="w-8 h-8 rounded-[6px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
        >
          <PanelLeftClose className="w-4 h-4" />
        </button>
      </div>

      {/* Contextual Tree per Pillar (top header owns the 6-pillar switcher — zero duplicate nav) */}
      <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5">
        {activeView === 'maps' && (
          <div className="space-y-1">
            <div className="px-2 pb-1 flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                Hierarchy
              </span>
              <span className="text-[12px] tabular-nums text-[var(--text-muted)]">
                {counts.models} nodes
              </span>
            </div>
            {regionMaps.length === 0 ? (
              <p className="px-2 text-[12.5px] text-[var(--text-muted)] leading-relaxed">
                Add components on canvas or import infra to populate regions.
              </p>
            ) : (
              regionMaps.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelectMap(m.id)}
                  className={`w-full h-8 px-2.5 rounded-[6px] flex items-center justify-between text-[13px] cursor-pointer transition-colors ${
                    activeMapId === m.id
                      ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)] font-semibold'
                      : 'text-[var(--text-variant)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span className="truncate">{m.level === 'region' ? `↳ ${m.title}` : m.title}</span>
                  <span className="text-[12px] tabular-nums text-[var(--text-muted)]">
                    {m.linkedModelKeys.length}
                  </span>
                </button>
              ))
            )}
          </div>
        )}

        <div className="space-y-1">
          <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
            Overview
          </div>
          {[
            { label: 'Models', value: counts.models },
            { label: 'Active Rules', value: counts.rules },
            { label: 'Proposals', value: counts.proposals },
            { label: 'Must-fix Reviews', value: counts.openMustFix, alert: counts.openMustFix > 0 },
            { label: 'Pending Approvals', value: counts.pendingApprovals },
          ].map((stat) => (
            <div
              key={stat.label}
              className="h-7.5 px-2.5 flex items-center justify-between text-[13px] text-[var(--text-variant)]"
            >
              <span>{stat.label}</span>
              <span
                className={`tabular-nums font-medium ${
                  stat.alert ? 'text-[var(--accent-red)] font-semibold' : 'text-[var(--text-muted)]'
                }`}
              >
                {stat.value}
              </span>
            </div>
          ))}
        </div>

        {(activeView === 'proposals' || activeView === 'approvals') && proposals.length > 0 && (
          <div className="space-y-1">
            <div className="px-2 pb-0.5 text-[12px] font-semibold text-[var(--text-muted)]">
              Active proposals
            </div>
            {proposals.slice(0, 8).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectProposal(p.id)}
                className={`w-full px-2.5 py-1.5 rounded-[6px] flex items-center gap-2 text-left text-[13px] cursor-pointer transition-colors ${
                  selectedProposalId === p.id
                    ? 'bg-[var(--accent-blue-soft)] text-[var(--text-primary)] font-medium'
                    : 'text-[var(--text-variant)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                <GitBranch className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" />
                <span className="truncate min-w-0 flex-1">{p.title}</span>
              </button>
            ))}
          </div>
        )}

        {activeView === 'rules' && (
          <div className="space-y-0.5">
            <div className="px-2 pb-0.5 text-[12px] font-semibold text-[var(--text-muted)]">
              8 Categories
            </div>
            {ARCH_RULE_CATEGORY_META.map((cat) => (
              <div
                key={cat.id}
                className="px-2.5 py-1 text-[12.5px] text-[var(--text-variant)] truncate"
              >
                {cat.label}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Bottom Utility Actions & Storage Honesty */}
      <div className="p-2.5 border-t border-[var(--border-hairline)] space-y-1">
        <button
          type="button"
          data-testid="schema-open-import-btn"
          onClick={onOpenImportModal}
          className="w-full h-8 px-2.5 rounded-[6px] flex items-center gap-2 text-[13px] font-medium text-[var(--text-variant)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
        >
          <Upload className="w-3.5 h-3.5 text-[var(--text-muted)]" />
          <span>Import &amp; Diff</span>
        </button>
        <button
          type="button"
          data-testid="schema-open-integrations-btn"
          onClick={onOpenIntegrations}
          className="w-full h-8 px-2.5 rounded-[6px] flex items-center gap-2 text-[13px] font-medium text-[var(--text-variant)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
        >
          <Plug className="w-3.5 h-3.5 text-[var(--text-muted)]" />
          <span>MCP &amp; GitHub Bot</span>
        </button>
        <div className="pt-1.5 px-2.5 flex items-center gap-1.5 text-[12px] text-[var(--text-muted)]">
          {storageMode === 'firestore' ? (
            <>
              <Cloud className="w-3 h-3 text-[var(--accent-green)] shrink-0" />
              <span className="truncate">Cloud synced</span>
            </>
          ) : (
            <>
              <HardDrive className="w-3 h-3 text-[var(--text-subtle)] shrink-0" />
              <span className="truncate">Local session (sign in to sync)</span>
            </>
          )}
        </div>
      </div>
    </aside>
  );
};
