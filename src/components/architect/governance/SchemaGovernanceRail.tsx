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
      className="absolute lg:static inset-y-0 left-0 z-30 w-[244px] shrink-0 flex flex-col border-r border-[var(--border-hairline)] bg-[var(--bg-surface-low)] text-[var(--text-primary)] shadow-[var(--shadow-float)] lg:shadow-none"
    >
      {/* Top Rail Header */}
      <div className="h-11 px-3 flex items-center justify-between border-b border-[var(--border-hairline)]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2 h-2 rounded-full bg-[var(--accent-blue)] shrink-0" />
          <span className="text-[12.5px] font-semibold tracking-tight truncate">
            Architecture
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          title="Collapse sidebar"
          aria-label="Collapse governance sidebar"
          className="w-7 h-7 rounded-[var(--radius-sm)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer transition-colors"
        >
          <PanelLeftClose className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 6 Pillars Primary Nav */}
      <div className="flex-1 overflow-y-auto px-2 py-2.5 space-y-5">
        <nav aria-label="Governance pillars" className="space-y-0.5">
          <div className="px-2 pb-1 text-[10.5px] font-medium uppercase tracking-wider text-[var(--text-subtle)]">
            Governance
          </div>
          {PILLAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            const badge = badgeFor(item.id);
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`schema-rail-${item.id}`}
                aria-current={active ? 'page' : undefined}
                onClick={() => onSelectView(item.id)}
                className={`w-full h-8 px-2 rounded-[var(--radius-md)] flex items-center justify-between gap-2 text-[12.5px] cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-1px] focus-visible:outline-[var(--accent-blue)] ${
                  active
                    ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)] font-semibold'
                    : 'text-[var(--text-variant)] hover:bg-[var(--bg-subtle)]/70 hover:text-[var(--text-primary)] font-medium'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 ${
                      active ? 'text-[var(--accent-blue)]' : 'text-[var(--text-muted)]'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {badge && (
                  <span
                    className={`px-1.5 py-0.5 rounded-[var(--radius-xs)] text-[10.5px] font-medium tabular-nums leading-none ${
                      badge.tone === 'alert'
                        ? 'bg-[var(--accent-red)]/12 text-[var(--accent-red)]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {badge.text}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Contextual Tree per Pillar */}
        {activeView === 'maps' && (
          <div className="space-y-1">
            <div className="px-2 pb-0.5 flex items-center justify-between">
              <span className="text-[10.5px] font-medium uppercase tracking-wider text-[var(--text-subtle)]">
                Hierarchy
              </span>
              <button
                type="button"
                onClick={onOpenCanvasMap}
                className="text-[10.5px] font-medium text-[var(--accent-blue)] hover:underline cursor-pointer"
              >
                Canvas
              </button>
            </div>
            {regionMaps.length === 0 ? (
              <p className="px-2 text-[11.5px] text-[var(--text-muted)]">
                Sync canvas shapes or import infra to populate regions.
              </p>
            ) : (
              regionMaps.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelectMap(m.id)}
                  className={`w-full h-7 px-2 rounded-[var(--radius-sm)] flex items-center justify-between text-[12px] cursor-pointer transition-colors ${
                    activeMapId === m.id
                      ? 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] font-medium'
                      : 'text-[var(--text-variant)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  <span className="truncate">{m.level === 'region' ? `↳ ${m.title}` : m.title}</span>
                  <span className="text-[10.5px] tabular-nums text-[var(--text-muted)]">
                    {m.linkedModelKeys.length}
                  </span>
                </button>
              ))
            )}
          </div>
        )}

        {(activeView === 'proposals' || activeView === 'approvals') && proposals.length > 0 && (
          <div className="space-y-1">
            <div className="px-2 pb-0.5 text-[10.5px] font-medium uppercase tracking-wider text-[var(--text-subtle)]">
              Active proposals
            </div>
            {proposals.slice(0, 8).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectProposal(p.id)}
                className={`w-full px-2 py-1.5 rounded-[var(--radius-sm)] flex items-center gap-2 text-left text-[12px] cursor-pointer transition-colors ${
                  selectedProposalId === p.id
                    ? 'bg-[var(--accent-blue-soft)] text-[var(--text-primary)] font-medium'
                    : 'text-[var(--text-variant)] hover:bg-[var(--bg-subtle)]'
                }`}
              >
                <GitBranch className="w-3 h-3 shrink-0 text-[var(--text-muted)]" />
                <span className="truncate min-w-0 flex-1">{p.title}</span>
              </button>
            ))}
          </div>
        )}

        {activeView === 'rules' && (
          <div className="space-y-0.5">
            <div className="px-2 pb-0.5 text-[10.5px] font-medium uppercase tracking-wider text-[var(--text-subtle)]">
              8 Categories
            </div>
            {ARCH_RULE_CATEGORY_META.map((cat) => (
              <div
                key={cat.id}
                className="px-2 py-1 text-[11.5px] text-[var(--text-muted)] truncate"
              >
                {cat.label}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Bottom Utility Actions & Storage Honesty */}
      <div className="p-2 border-t border-[var(--border-hairline)] space-y-1">
        <button
          type="button"
          data-testid="schema-open-import-btn"
          onClick={onOpenImportModal}
          className="w-full h-8 px-2.5 rounded-[var(--radius-md)] flex items-center gap-2 text-[12px] font-medium text-[var(--text-variant)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer transition-colors"
        >
          <Upload className="w-3.5 h-3.5 text-[var(--text-muted)]" />
          <span>Import &amp; Diff</span>
        </button>
        <button
          type="button"
          data-testid="schema-open-integrations-btn"
          onClick={onOpenIntegrations}
          className="w-full h-8 px-2.5 rounded-[var(--radius-md)] flex items-center gap-2 text-[12px] font-medium text-[var(--text-variant)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer transition-colors"
        >
          <Plug className="w-3.5 h-3.5 text-[var(--text-muted)]" />
          <span>MCP &amp; GitHub Bot</span>
        </button>
        <div className="pt-1.5 px-2.5 flex items-center gap-1.5 text-[10.5px] text-[var(--text-muted)]">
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
