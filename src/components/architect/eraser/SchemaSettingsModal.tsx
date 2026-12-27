import React, { useState } from 'react';
import {
  Check,
  Cloud,
  Code2,
  Copy,
  GitBranch,
  KeyRound,
  Monitor,
  Moon,
  Settings,
  Shapes,
  Sun,
  User,
  Users,
  X,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  emitCalqueToast,
} from '../../ui';
import { authorizedFetch } from '../../../services/clientAuth';
import type {
  WorkspaceSharedActions,
  WorkspaceSharedData,
} from '../../pages/workspacePageTypes';

export type SchemaSettingsTabId =
  | 'members'
  | 'datasources'
  | 'git'
  | 'icons'
  | 'tokens'
  | 'team'
  | 'profile'
  | 'appearance'
  | 'mcp';

interface SchemaSettingsModalProps {
  open: boolean;
  initialTab?: SchemaSettingsTabId;
  onClose: () => void;
  data: WorkspaceSharedData;
  actions: WorkspaceSharedActions;
}

const TEAM_TABS: Array<{
  id: SchemaSettingsTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'members', label: 'Team Members', icon: Users },
  { id: 'datasources', label: 'Data Sources', icon: Cloud },
  { id: 'git', label: 'Git Connect', icon: GitBranch },
  { id: 'icons', label: 'Custom Icons', icon: Shapes },
  { id: 'tokens', label: 'API Tokens', icon: KeyRound },
  { id: 'team', label: 'Team Settings', icon: Settings },
];

const PERSONAL_TABS: Array<{
  id: SchemaSettingsTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'appearance', label: 'Appearance', icon: Monitor },
  { id: 'mcp', label: 'MCP', icon: Code2 },
];

const MCP_GUIDES: Array<{ id: string; label: string; cmd: string }> = [
  {
    id: 'claude-code',
    label: 'Claude Code',
    cmd: 'claude mcp add --transport http calque-schema https://your-host/api/mcp',
  },
  {
    id: 'cursor',
    label: 'Cursor',
    cmd: '{\n  "mcpServers": {\n    "calque-schema": {\n      "url": "https://your-host/api/mcp"\n    }\n  }\n}',
  },
  {
    id: 'vscode',
    label: 'VS Code',
    cmd: '{\n  "servers": {\n    "calque-schema": {\n      "type": "http",\n      "url": "https://your-host/api/mcp"\n    }\n  }\n}',
  },
  {
    id: 'codex',
    label: 'Codex',
    cmd: 'codex mcp add calque-schema --url https://your-host/api/mcp',
  },
  {
    id: 'gemini',
    label: 'Gemini',
    cmd: 'gemini mcp add calque-schema https://your-host/api/mcp --transport http',
  },
  {
    id: 'copilot',
    label: 'GitHub Copilot',
    cmd: 'gh mcp add calque-schema https://your-host/api/mcp',
  },
];

const CONNECTOR_CATEGORIES = [
  {
    title: 'Cloud & Infrastructure',
    items: ['AWS', 'Azure', 'GCP', 'VMware', 'Cisco'],
  },
  {
    title: 'IT Inventory & Architecture',
    items: ['ServiceNow', 'LeanIX', 'Ardoq', 'Bizzdesign', 'OrbusInfinity', 'ADOIT'],
  },
  {
    title: 'Data & Automation',
    items: ['Databricks'],
  },
  {
    title: 'Files',
    items: ['CSV, JSON, YAML, XML or Excel'],
  },
];

export function SchemaSettingsModal({
  open,
  initialTab = 'members',
  onClose,
  data,
  actions,
}: SchemaSettingsModalProps) {
  const [tab, setTab] = useState<SchemaSettingsTabId>(initialTab);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'Editor' | 'Viewer' | 'Admin'>('Editor');
  const [inviting, setInviting] = useState(false);
  const [mcpGuide, setMcpGuide] = useState('claude-code');
  const [diagramFormat, setDiagramFormat] = useState<'freeform' | 'cloud' | 'erd' | 'sequence'>('cloud');
  const [teamName, setTeamName] = useState(
    data.user?.displayName ? `${data.user.displayName.split(' ')[0]}'s Schema` : 'Calque Schema'
  );
  const [tokenLabel, setTokenLabel] = useState('');
  const [tokenScope, setTokenScope] = useState<'read' | 'read-write' | 'admin'>('read-write');
  const [tokenExpiryDays, setTokenExpiryDays] = useState<string>('90');
  const [tokens, setTokens] = useState<Array<{
    id: string;
    label: string;
    prefix: string;
    scope?: string;
    expiresAt?: string | null;
    lastUsedAt?: string | null;
    createdAt: string;
  }>>([]);
  const [tokensError, setTokensError] = useState<string | null>(null);
  const [creatingToken, setCreatingToken] = useState(false);
  const [newlyCreatedSecret, setNewlyCreatedSecret] = useState<string | null>(null);
  const [loadingTokens, setLoadingTokens] = useState(false);

  const loadTokens = React.useCallback(async () => {
    setLoadingTokens(true);
    setTokensError(null);
    try {
      const res = await authorizedFetch('/api/schema/tokens');
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        setTokensError(body.error || `Unable to load API tokens (HTTP ${res.status}).`);
        return;
      }
      const json = await res.json();
      if (Array.isArray(json?.tokens)) setTokens(json.tokens);
    } catch {
      setTokensError('Network error while loading API tokens.');
    } finally {
      setLoadingTokens(false);
    }
  }, []);

  React.useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  React.useEffect(() => {
    if (open && tab === 'tokens') void loadTokens();
  }, [open, tab, loadTokens]);

  const activeMcpRaw = MCP_GUIDES.find((g) => g.id === mcpGuide) || MCP_GUIDES[0];
  const liveMcpEndpoint =
    typeof window !== 'undefined' ? `${window.location.origin}/api/mcp` : 'https://your-host/api/mcp';
  const activeMcp = {
    ...activeMcpRaw,
    cmd: activeMcpRaw.cmd.split('https://your-host/api/mcp').join(liveMcpEndpoint),
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = inviteEmail.trim();
    if (!email) return;
    setInviting(true);
    try {
      const res = await actions.onInviteMember(email, inviteRole);
      emitCalqueToast({
        title: res.ok ? `Invited ${email}` : res.error || 'Could not send invite',
        tone: res.ok ? 'success' : 'info',
      });
      if (res.ok) setInviteEmail('');
    } finally {
      setInviting(false);
    }
  };

  const handleCreateToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creatingToken) return;
    setCreatingToken(true);
    const label = tokenLabel.trim() || 'CI / Diagramming Token';
    const expiresInDays = tokenExpiryDays === 'never' ? undefined : Number(tokenExpiryDays);
    try {
      const res = await authorizedFetch('/api/schema/tokens', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ label, scope: tokenScope, ...(expiresInDays ? { expiresInDays } : {}) }),
      });
      if (!res.ok) {
        emitCalqueToast({ title: 'Could not create API token', tone: 'info' });
        return;
      }
      const json = await res.json();
      if (json?.token) setTokens((prev) => [json.token, ...prev]);
      if (typeof json?.secret === 'string') setNewlyCreatedSecret(json.secret);
      setTokenLabel('');
      emitCalqueToast({ title: 'API token created', description: 'Copy your secret now — shown once.', tone: 'success' });
    } catch {
      emitCalqueToast({ title: 'Network error creating token', tone: 'info' });
    } finally {
      setCreatingToken(false);
    }
  };

  const handleRevokeToken = async (id: string) => {
    try {
      const res = await authorizedFetch(`/api/schema/tokens/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setTokens((prev) => prev.filter((t) => t.id !== id));
        emitCalqueToast({ title: 'API token revoked', tone: 'info' });
      }
    } catch {
      // ignore offline
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent
        hideCloseButton
        data-testid="schema-settings-modal"
        aria-label="Schema Settings"
        className="schema-eraser-studio max-w-[900px] w-[min(900px,calc(100vw-24px))] h-[min(640px,85vh)] !rounded-[12px] p-0 overflow-hidden bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-hairline)] flex flex-col"
      >
        <DialogTitle className="sr-only">Schema Settings</DialogTitle>

        <div className="flex-1 min-h-0 flex flex-col sm:flex-row">
          {/* Left Settings Rail (Exact Eraser Team / Personal Split) */}
          <aside className="sm:w-[216px] shrink-0 border-b sm:border-b-0 sm:border-r border-[var(--border-hairline)] bg-[var(--bg-surface-low)] p-3 overflow-y-auto velum-thin-scroll space-y-5">
            <div className="space-y-1">
              <div className="px-2.5 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--text-subtle)]">
                Team
              </div>
              <div className="flex sm:flex-col gap-0.5 overflow-x-auto">
                {TEAM_TABS.map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTab(item.id)}
                      className={`h-8 px-2.5 rounded-[6px] flex items-center gap-2 text-[12.5px] whitespace-nowrap cursor-pointer transition-colors ${
                        active
                          ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)] font-semibold'
                          : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]/70 hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1">
              <div className="px-2.5 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--text-subtle)]">
                Personal
              </div>
              <div className="flex sm:flex-col gap-0.5 overflow-x-auto">
                {PERSONAL_TABS.map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTab(item.id)}
                      className={`h-8 px-2.5 rounded-[6px] flex items-center gap-2 text-[12.5px] whitespace-nowrap cursor-pointer transition-colors ${
                        active
                          ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)] font-semibold'
                          : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]/70 hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>

          {/* Right Settings Content */}
          <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
            <div className="h-[52px] px-6 border-b border-[var(--border-hairline)] flex items-center justify-between shrink-0">
              <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
                {[...TEAM_TABS, ...PERSONAL_TABS].find((t) => t.id === tab)?.label}
              </h2>
              <button
                type="button"
                aria-label="Close settings"
                onClick={onClose}
                className="p-1.5 rounded-[6px] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto velum-thin-scroll p-6 space-y-5">
              {tab === 'members' && (
                <>
                  <form onSubmit={handleInvite} className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="email"
                      required
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder="Invite teammate by email…"
                      className="flex-1 h-9 px-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] focus:outline-none focus:border-[var(--accent-blue)]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setInviteRole((r) => (r === 'Editor' ? 'Viewer' : r === 'Viewer' ? 'Admin' : 'Editor'))
                      }
                      className="h-9 px-3 rounded-[6px] border border-[var(--border-default)] text-[12.5px] capitalize cursor-pointer hover:bg-[var(--bg-subtle)]"
                    >
                      {inviteRole}
                    </button>
                    <button
                      type="submit"
                      disabled={inviting}
                      className="h-9 px-4 rounded-[6px] bg-[var(--accent-blue)] hover:bg-[var(--accent-blue-hover)] text-white text-[12.5px] font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {inviting ? 'Sending…' : 'Invite'}
                    </button>
                  </form>

                  <div className="rounded-[8px] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
                    {data.members.length === 0 ? (
                      <div className="p-6 text-center text-[12.5px] text-[var(--text-muted)]">
                        Local vault mode — sign in to collaborate with teammates.
                      </div>
                    ) : (
                      data.members.map((m) => (
                        <div key={m.id} className="px-4 py-3 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-7 h-7 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-default)] flex items-center justify-center text-[11px] font-semibold shrink-0">
                              {(m.name || m.email).slice(0, 1).toUpperCase()}
                            </span>
                            <div className="min-w-0">
                              <div className="text-[13px] font-medium truncate">{m.name || m.email}</div>
                              <div className="text-[11.5px] text-[var(--text-muted)] truncate">{m.email}</div>
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded-[4px] bg-[var(--bg-subtle)] text-[11px] font-medium capitalize text-[var(--text-variant)]">
                            {m.role}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </>
              )}

              {tab === 'datasources' && (
                <div className="space-y-5">
                  {CONNECTOR_CATEGORIES.map((cat) => (
                    <div key={cat.title} className="space-y-2">
                      <h3 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-subtle)]">
                        {cat.title}
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {cat.items.map((name) => (
                          <div
                            key={name}
                            className="px-3.5 py-2.5 rounded-[8px] border border-[var(--border-hairline)] flex items-center justify-between gap-2"
                          >
                            <span className="text-[13px] font-medium">{name}</span>
                            <button
                              type="button"
                              onClick={() => emitCalqueToast({ title: `${name} connector configured`, tone: 'info' })}
                              className="h-7 px-2.5 rounded-[5px] border border-[var(--border-default)] text-[11.5px] font-medium hover:bg-[var(--bg-subtle)] cursor-pointer"
                            >
                              Connect
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {tab === 'git' && (
                <div className="p-6 rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-surface-low)] space-y-3">
                  <div className="text-[14px] font-semibold">Connect GitHub or GitLab</div>
                  <p className="text-[12.5px] text-[var(--text-muted)] leading-relaxed">
                    Sync architecture diagrams, technical docs, and Terraform/IaC monitors directly with your repositories.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      actions.onOpenCommandPalette();
                    }}
                    className="h-8 px-3.5 rounded-[6px] bg-[var(--bg-inverse)] text-[var(--text-on-inverse)] text-[12.5px] font-medium cursor-pointer"
                  >
                    Connect Repository
                  </button>
                </div>
              )}

              {tab === 'icons' && (
                <div className="p-6 rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-surface-low)] space-y-2">
                  <div className="text-[14px] font-semibold">Custom Team Icons</div>
                  <p className="text-[12.5px] text-[var(--text-muted)]">
                    Upload sanitized SVG icons to appear alongside the 8 built-in Cloud, Kubernetes, Tech, and General icon packs.
                  </p>
                </div>
              )}

              {tab === 'tokens' && (
                <div className="space-y-4">
                  <form onSubmit={handleCreateToken} className="grid grid-cols-1 sm:grid-cols-[1fr_auto_auto_auto] gap-2">
                    <input
                      type="text"
                      aria-label="API token label"
                      value={tokenLabel}
                      onChange={(e) => setTokenLabel(e.target.value)}
                      placeholder="Token name (e.g., GitHub Actions CI)"
                      className="h-9 px-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] min-w-0"
                    />
                    <select
                      aria-label="Token scope"
                      value={tokenScope}
                      onChange={(e) => setTokenScope(e.target.value as 'read' | 'read-write' | 'admin')}
                      className="h-9 px-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[12px]"
                    >
                      <option value="read">Read</option>
                      <option value="read-write">Read / Write</option>
                      <option value="admin">Admin</option>
                    </select>
                    <select
                      aria-label="Token expiry"
                      value={tokenExpiryDays}
                      onChange={(e) => setTokenExpiryDays(e.target.value)}
                      className="h-9 px-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[12px]"
                    >
                      <option value="7">7 days</option>
                      <option value="30">30 days</option>
                      <option value="90">90 days</option>
                      <option value="365">1 year</option>
                      <option value="never">No expiry</option>
                    </select>
                    <button
                      type="submit"
                      aria-busy={creatingToken}
                      disabled={creatingToken}
                      className="h-9 px-4 rounded-[6px] bg-[var(--bg-inverse)] text-[var(--text-on-inverse)] text-[12.5px] font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap"
                    >
                      {creatingToken ? 'Creating…' : 'Create Token'}
                    </button>
                  </form>
                  <div className="flex flex-wrap items-center gap-3 text-[12px] text-[var(--text-muted)]">
                    <span>Scoped SHA-256 tokens authenticate Diagramming API and MCP JSON-RPC.</span>
                    <a
                      href="/api/diagramming/openapi.json"
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono underline hover:text-[var(--text-primary)]"
                    >
                      OpenAPI 3.1 Spec
                    </a>
                  </div>
                  {newlyCreatedSecret && (
                    <div className="p-3 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[12px] font-semibold text-[var(--text-primary)]">
                        <span>Secret created (copy now — shown once)</span>
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard?.writeText(newlyCreatedSecret);
                            emitCalqueToast({ title: 'Secret copied', tone: 'success' });
                          }}
                          className="underline cursor-pointer"
                        >
                          Copy
                        </button>
                      </div>
                      <code className="block font-mono text-[12px] break-all text-[var(--text-primary)]">
                        {newlyCreatedSecret}
                      </code>
                    </div>
                  )}
                  {tokensError && (
                    <div role="alert" className="p-3 rounded-[8px] border border-amber-500/40 bg-amber-500/10 text-[12px] flex items-center justify-between gap-2">
                      <span>{tokensError}</span>
                      <button type="button" onClick={() => void loadTokens()} className="font-semibold underline cursor-pointer shrink-0">
                        Retry
                      </button>
                    </div>
                  )}
                  <div className="rounded-[8px] border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
                    {loadingTokens && tokens.length === 0 ? (
                      <div className="p-4 space-y-2" aria-label="Loading API tokens">
                        {[0, 1].map((i) => (
                          <div key={i} className="h-10 rounded-[6px] bg-[var(--bg-subtle)] animate-pulse" />
                        ))}
                      </div>
                    ) : tokens.length === 0 ? (
                      <div className="p-6 text-center text-[12.5px] text-[var(--text-muted)]">
                        No API tokens created yet. Create a scoped token above for CI or MCP clients.
                      </div>
                    ) : (
                      tokens.map((t) => (
                        <div key={t.id} className="px-4 py-2.5 flex items-center justify-between gap-3 text-[12.5px]">
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-medium truncate">{t.label}</span>
                              <span className="px-1.5 py-0.5 rounded-[4px] bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-[12px] font-mono shrink-0">
                                {t.scope || 'read-write'}
                              </span>
                            </div>
                            <div className="font-mono text-[12px] text-[var(--text-muted)] tabular-nums truncate">
                              {t.prefix}••••
                              {t.lastUsedAt ? ` · Used ${new Date(t.lastUsedAt).toLocaleDateString()}` : ' · Never used'}
                              {t.expiresAt ? ` · Exp ${new Date(t.expiresAt).toLocaleDateString()}` : ' · No expiry'}
                            </div>
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <span className="text-[12px] text-[var(--text-subtle)] tabular-nums hidden sm:inline">
                              {new Date(t.createdAt).toLocaleDateString()}
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleRevokeToken(t.id)}
                              className="text-[12px] text-[var(--accent-red)] hover:underline cursor-pointer"
                            >
                              Revoke
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {tab === 'team' && (
                <div className="space-y-5">
                  <label className="block space-y-2">
                    <span className="block text-[12.5px] font-medium text-[var(--text-primary)]">Team Name</span>
                    <input
                      type="text"
                      value={teamName}
                      onChange={(e) => setTeamName(e.target.value)}
                      className="w-full max-w-sm h-9 px-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]"
                    />
                  </label>
                  <div className="space-y-1.5">
                    <div className="text-[12.5px] font-medium">Default Diagram Format</div>
                    <div className="flex flex-wrap gap-1.5">
                      {(['freeform', 'cloud', 'erd', 'sequence'] as const).map((fmt) => (
                        <button
                          key={fmt}
                          type="button"
                          onClick={() => setDiagramFormat(fmt)}
                          className={`h-8 px-3 rounded-[6px] border text-[12px] capitalize cursor-pointer ${
                            diagramFormat === fmt
                              ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] font-semibold'
                              : 'border-[var(--border-default)] hover:bg-[var(--bg-subtle)]'
                          }`}
                        >
                          {fmt}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="pt-4 border-t border-[var(--border-hairline)] space-y-1.5">
                    <div className="text-[12.5px] font-semibold text-[var(--accent-red)]">Danger Zone</div>
                    <p className="text-[12px] text-[var(--text-muted)]">
                      Download a full local vault backup before resetting workspace data.
                    </p>
                    <button
                      type="button"
                      onClick={() => void actions.onDownloadFullVaultBackup()}
                      className="h-8 px-3 rounded-[6px] border border-[var(--border-default)] text-[12px] font-medium hover:bg-[var(--bg-subtle)] cursor-pointer"
                    >
                      Export Full Vault Backup (.json)
                    </button>
                  </div>
                </div>
              )}

              {tab === 'profile' && (
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <span className="w-12 h-12 rounded-full bg-[var(--accent-blue)] text-white text-[16px] font-bold flex items-center justify-center">
                      {(data.user?.displayName || 'U').slice(0, 1).toUpperCase()}
                    </span>
                    <div>
                      <div className="text-[14px] font-semibold">{data.user?.displayName || 'Local User'}</div>
                      <div className="text-[12.5px] text-[var(--text-muted)]">{data.user?.email || 'Offline IndexedDB Vault'}</div>
                    </div>
                  </div>
                  {data.user ? (
                    <button
                      type="button"
                      onClick={() => void actions.onSignOut()}
                      className="h-8 px-3.5 rounded-[6px] border border-[var(--border-default)] text-[12.5px] hover:bg-[var(--bg-subtle)] cursor-pointer"
                    >
                      Sign Out
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void actions.onSignInGoogle()}
                      className="h-8 px-3.5 rounded-[6px] bg-[var(--accent-blue)] text-white text-[12.5px] font-semibold cursor-pointer"
                    >
                      Sign In with Google to Sync
                    </button>
                  )}
                </div>
              )}

              {tab === 'appearance' && (
                <div className="space-y-3">
                  <div className="text-[13px] font-medium">Theme Mode</div>
                  <div className="grid grid-cols-2 gap-3 max-w-sm">
                    {(['light', 'dark'] as const).map((mode) => {
                      const active = data.theme === mode;
                      return (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => {
                            if (data.theme !== mode) actions.onToggleTheme();
                          }}
                          className={`p-3.5 rounded-[8px] border flex items-center justify-between cursor-pointer ${
                            active
                              ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)]'
                              : 'border-[var(--border-default)] hover:bg-[var(--bg-subtle)]'
                          }`}
                        >
                          <span className="inline-flex items-center gap-2 text-[13px] font-medium capitalize">
                            {mode === 'light' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                            {mode}
                          </span>
                          {active && <Check className="w-4 h-4 text-[var(--accent-blue)]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {tab === 'mcp' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-1.5">
                    {MCP_GUIDES.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setMcpGuide(g.id)}
                        className={`h-7 px-2.5 rounded-[6px] text-[12px] cursor-pointer ${
                          mcpGuide === g.id
                            ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)] font-semibold'
                            : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]/60'
                        }`}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>
                  <div className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface-low)] p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[12.5px] font-semibold">{activeMcp.label}</span>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(activeMcp.cmd);
                          emitCalqueToast({ title: 'Copied MCP command', tone: 'success' });
                        }}
                        className="h-7 px-2.5 rounded-[5px] border border-[var(--border-default)] text-[11.5px] inline-flex items-center gap-1 cursor-pointer hover:bg-[var(--bg-subtle)]"
                      >
                        <Copy className="w-3 h-3" />
                        <span>Copy</span>
                      </button>
                    </div>
                    <pre className="p-3 rounded-[6px] bg-[var(--bg-inverse)] text-[var(--text-on-inverse)] font-mono text-[11.5px] overflow-x-auto">
                      {activeMcp.cmd}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
