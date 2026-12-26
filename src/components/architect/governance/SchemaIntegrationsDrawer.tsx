import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  GitPullRequest,
  Loader2,
  Shield,
  Terminal,
  X,
} from 'lucide-react';
import { authorizedFetch } from '../../../services/clientAuth';
import type {
  ArchGitWatchConfig,
  ArchTrustSettings,
} from '../../../types/schemaGovernance';

interface SchemaIntegrationsDrawerProps {
  open: boolean;
  onClose: () => void;
  gitWatch: ArchGitWatchConfig;
  onUpdateGitWatch: (next: ArchGitWatchConfig) => void;
  trustSettings: ArchTrustSettings;
  onUpdateTrustSettings: (next: ArchTrustSettings) => void;
}

const MCP_GOVERNANCE_TOOLS = [
  'list_models',
  'get_model',
  'upsert_model',
  'list_rules',
  'list_proposals',
  'draft_proposal',
  'get_bill_of_materials',
  'run_review_agent',
];

export const SchemaIntegrationsDrawer: React.FC<SchemaIntegrationsDrawerProps> = ({
  open,
  onClose,
  gitWatch,
  onUpdateGitWatch,
  trustSettings,
  onUpdateTrustSettings,
}) => {
  const [tab, setTab] = useState<'mcp' | 'github' | 'trust'>('mcp');
  const [copied, setCopied] = useState(false);
  const [prFilesInput, setPrFilesInput] = useState('infra/payments.tf\nREADME.md');
  const [simResult, setSimResult] = useState<{
    skipped: boolean;
    creditsCharged: number;
    matchedFiles: string[];
    summary: string;
    reviewStatus: string;
  } | null>(null);
  const [simBusy, setSimBusy] = useState(false);
  const [simError, setSimError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const mcpSnippet = JSON.stringify(
    {
      mcpServers: {
        'calque-schema': {
          url: `${window.location.origin}/api/mcp`,
          headers: {
            Authorization: 'Bearer YOUR_WORKSPACE_API_TOKEN',
          },
        },
      },
    },
    null,
    2
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(mcpSnippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  const handleSimulatePr = async () => {
    setSimBusy(true);
    setSimError(null);
    try {
      const changedFiles = prFilesInput
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await authorizedFetch('/api/integrations/github/pr-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          repo: gitWatch.repo || 'org/payments-infra',
          prNumber: 142,
          title: 'PR relevance check',
          defaultBranch: gitWatch.defaultBranch,
          baseBranch: gitWatch.defaultBranch,
          headBranch: 'feat/schema-update',
          changedFiles,
          monitoredGlobs: gitWatch.monitoredGlobs,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'PR relevance check failed.');
      }
      setSimResult(data);
    } catch (err) {
      setSimError(err instanceof Error ? err.message : 'PR sync check failed.');
    } finally {
      setSimBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="MCP, GitHub Bot, and Enterprise Trust settings"
      className="fixed inset-0 z-50 bg-black/40 flex justify-end"
    >
      <div className="er-drawer-enter w-full max-w-md h-full bg-[var(--bg-surface)] border-l border-[var(--border-default)] shadow-[var(--shadow-popover)] flex flex-col">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[var(--border-hairline)] flex items-center justify-between">
          <h2 className="text-[14px] font-semibold">Agents, GitHub &amp; Trust</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="w-7 h-7 rounded-[var(--radius-sm)] flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div
          role="tablist"
          className="px-5 border-b border-[var(--border-hairline)] flex items-center gap-4 text-[12px]"
        >
          {(
            [
              { id: 'mcp' as const, label: 'MCP Agents', icon: Terminal },
              { id: 'github' as const, label: 'GitHub Bot', icon: GitPullRequest },
              { id: 'trust' as const, label: 'Trust', icon: Shield },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.id)}
                className={`py-2.5 border-b-2 inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  active
                    ? 'border-[var(--text-primary)] text-[var(--text-primary)] font-semibold'
                    : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-[12px]">
          {tab === 'mcp' && (
            <>
              <div className="space-y-1.5">
                <h3 className="font-semibold text-[var(--text-primary)]">
                  Connect coding agents via MCP
                </h3>
                <p className="text-[var(--text-muted)] leading-relaxed">
                  Point any MCP-compatible coding agent at <code className="font-mono">/api/mcp</code> using a scoped Workspace API token (read / read-write).
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-subtle)]">
                    Client config
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopy()}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent-blue)] cursor-pointer"
                  >
                    {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    {copied ? 'Copied' : 'Copy JSON'}
                  </button>
                </div>
                <pre className="p-3 rounded-[var(--radius-md)] border border-[var(--border-hairline)] bg-[var(--bg-page)] font-mono text-[10.5px] overflow-x-auto">
                  {mcpSnippet}
                </pre>
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-subtle)]">
                  Live governance tools ({MCP_GOVERNANCE_TOOLS.length})
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {MCP_GOVERNANCE_TOOLS.map((tool) => (
                    <div
                      key={tool}
                      className="px-2.5 py-1.5 rounded-[var(--radius-sm)] border border-[var(--border-hairline)] bg-[var(--bg-page)] font-mono text-[11px]"
                    >
                      {tool}
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === 'github' && (
            <>
              <div className="space-y-1.5">
                <h3 className="font-semibold text-[var(--text-primary)]">
                  GitHub PR Relevance Gate
                </h3>
                <p className="text-[var(--text-muted)] leading-relaxed">
                  Only PRs touching monitored globs trigger governance checks — irrelevant PRs skip automatically with <strong>0 credits</strong> charged.
                </p>
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] text-[var(--text-muted)]">Repository</span>
                <input
                  type="text"
                  value={gitWatch.repo}
                  onChange={(e) => onUpdateGitWatch({ ...gitWatch, repo: e.target.value })}
                  placeholder="org/platform-infra"
                  className="w-full h-8 px-2.5 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-page)] font-mono"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] text-[var(--text-muted)]">
                  Monitored globs (one per line)
                </span>
                <textarea
                  rows={4}
                  value={gitWatch.monitoredGlobs.join('\n')}
                  onChange={(e) =>
                    onUpdateGitWatch({
                      ...gitWatch,
                      monitoredGlobs: e.target.value
                        .split(/\r?\n/)
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                  className="w-full p-2.5 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-page)] font-mono text-[11px]"
                />
              </label>

              <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-subtle)]">
                  Test PR changed files
                </div>
                <textarea
                  rows={3}
                  value={prFilesInput}
                  onChange={(e) => setPrFilesInput(e.target.value)}
                  className="w-full p-2.5 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-page)] font-mono text-[11px]"
                />
                <button
                  type="button"
                  disabled={simBusy}
                  onClick={() => void handleSimulatePr()}
                  className="h-8 px-3.5 rounded-[var(--radius-md)] calque-btn-primary font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {simBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Run PR sync check
                </button>

                {simError && (
                  <p className="text-[var(--accent-red)] text-[11.5px]">{simError}</p>
                )}

                {simResult && (
                  <div className="p-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-page)] space-y-1">
                    <div className="flex items-center justify-between font-semibold">
                      <span>{simResult.skipped ? 'Skipped (irrelevant)' : 'Triggered'}</span>
                      <span className="font-mono tabular-nums text-[11px]">
                        {simResult.creditsCharged} credit(s)
                      </span>
                    </div>
                    <p className="text-[11.5px] text-[var(--text-muted)]">{simResult.summary}</p>
                    {simResult.matchedFiles.length > 0 && (
                      <div className="font-mono text-[10.5px] text-[var(--accent-blue)]">
                        Matched: {simResult.matchedFiles.join(', ')}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}

          {tab === 'trust' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-[var(--radius-md)] border border-[var(--border-hairline)] bg-[var(--bg-page)] space-y-1">
                <div className="font-semibold">AI Model Routing</div>
                <p className="text-[var(--text-muted)]">{trustSettings.privateModelRoutingLabel}</p>
              </div>

              {(
                [
                  {
                    key: 'noAiTraining' as const,
                    label: 'Zero AI training policy',
                    desc: 'Requests use stateless Interactions (`store: false`) with no provider model training.',
                  },
                  {
                    key: 'blockMergeOnMustFix' as const,
                    label: 'Block merge on MUST FIX findings',
                    desc: 'Proposals with unresolved MUST FIX rule violations cannot merge into Models.',
                  },
                  {
                    key: 'requireQuorumBeforeMerge' as const,
                    label: 'Require reviewer quorum',
                    desc: 'Enforce named approval count before committing proposal diffs.',
                  },
                ] as const
              ).map((opt) => (
                <label
                  key={opt.key}
                  className="flex items-start justify-between gap-3 p-3 rounded-[var(--radius-md)] border border-[var(--border-hairline)] cursor-pointer"
                >
                  <div>
                    <div className="font-semibold text-[var(--text-primary)]">{opt.label}</div>
                    <div className="text-[11.5px] text-[var(--text-muted)]">{opt.desc}</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={trustSettings[opt.key]}
                    onChange={(e) =>
                      onUpdateTrustSettings({
                        ...trustSettings,
                        [opt.key]: e.target.checked,
                      })
                    }
                    className="mt-0.5 accent-[var(--accent-blue)]"
                  />
                </label>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
