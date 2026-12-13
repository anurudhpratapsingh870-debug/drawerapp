import React, { useState, useEffect, useCallback } from 'react';
import { WorkspaceMember } from '../../types/excalidraw';
import { WorkspacePlanTier } from '../../utils/workspaceHubEngine';
import {
  ExternalAiProvider,
  WorkspaceGovernancePublic,
} from '../../utils/workspaceGovernanceEngine';
import {
  IconCheck,
  IconCopy,
  IconKey,
  IconShield,
  IconTrash,
  IconUserPlus,
  IconUsers,
} from '../icons/VelumIcons';
import { VelumButton } from '../ui/VelumPrimitives';

interface WorkspaceTeamPlanViewProps {
  workspacePlan: WorkspacePlanTier;
  onChangeWorkspacePlan: (plan: WorkspacePlanTier) => void;
  members: WorkspaceMember[];
  policies: {
    ssoEnabled: boolean;
    domainCaptureEnabled: boolean;
    verifiedDomain: string;
    allowOpenSessions?: boolean;
  };
  user: {
    uid: string;
    displayName: string;
    email: string;
  } | null;
  totalBoardsCount: number;
  sharedBoardsCount: number;
  onSignInGoogle: () => Promise<void>;
  onInviteMember: (email: string, role: WorkspaceMember['role']) => void;
  onUpdateMemberRole: (memberId: string, role: WorkspaceMember['role']) => void;
  onRemoveMember?: (memberId: string) => void;
  onUpdatePolicies: (patch: {
    ssoEnabled?: boolean;
    domainCaptureEnabled?: boolean;
    allowOpenSessions?: boolean;
    verifiedDomain?: string;
  }) => void;
}

const PLAN_TIERS: Array<{
  id: WorkspacePlanTier;
  name: string;
  price: string;
  summary: string;
  limits: string;
}> = [
  {
    id: 'free',
    name: 'Velum Solo',
    price: '$0 / forever',
    summary: 'Full Sketch, Workshop & Architect canvas with local offline vault.',
    limits: 'Local vault · 15 AI ops/day · Public libraries',
  },
  {
    id: 'plus',
    name: 'Velum Plus',
    price: '$8 / editor / mo',
    summary: 'Cloud collections, read-only & embed links, 24h Open Sessions, frames to slides.',
    limits: 'Unlimited boards · 30d history · 200 AI ops/day',
  },
  {
    id: 'team',
    name: 'Velum Team & Org',
    price: '$15 / editor / mo',
    summary: 'Shared team kits, RBAC permissions, SAML SSO, domain capture & REST/MCP API.',
    limits: 'Unlimited org libraries · Full history · SSO + BYOK',
  },
];

export function WorkspaceTeamPlanView({
  workspacePlan,
  onChangeWorkspacePlan,
  members,
  policies,
  user,
  totalBoardsCount,
  sharedBoardsCount,
  onSignInGoogle,
  onInviteMember,
  onUpdateMemberRole,
  onRemoveMember,
  onUpdatePolicies,
}: WorkspaceTeamPlanViewProps) {
  const actorLabel = user?.email || 'anurudhpratapsingh870@gmail.com';
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<WorkspaceMember['role']>('Editor');
  const [inviteFeedback, setInviteFeedback] = useState<string | null>(null);

  // Full Backend Governance State
  const [gov, setGov] = useState<WorkspaceGovernancePublic | null>(null);
  const [govError, setGovError] = useState<string | null>(null);

  // Teams & Groups
  const [newTeamName, setNewTeamName] = useState('');
  const [newTeamDesc, setNewTeamDesc] = useState('');
  const [newTeamMembers, setNewTeamMembers] = useState('');

  // Enterprise Policies (SSO, Domain Verification, SCIM, Retention)
  const [domainInput, setDomainInput] = useState(policies.verifiedDomain || 'company.com');
  const [ssoIssuerInput, setSsoIssuerInput] = useState('');
  const [ssoEntryInput, setSsoEntryInput] = useState('');

  // 2FA TOTP Enrollment
  const [totpSetup, setTotpSetup] = useState<{ secret: string; otpauthUri: string } | null>(null);
  const [totpVerifyCode, setTotpVerifyCode] = useState('');
  const [totpBackupCodes, setTotpBackupCodes] = useState<string[] | null>(null);
  const [totpFeedback, setTotpFeedback] = useState<string | null>(null);

  // Developer API Tokens (hashed on server, raw shown ONCE upon creation)
  const [tokenName, setTokenName] = useState('CI / MCP Agent Token');
  const [tokenScope, setTokenScope] = useState<'read' | 'read-write' | 'admin'>('read-write');
  const [revealedPlainToken, setRevealedPlainToken] = useState<string | null>(null);
  const [copiedToken, setCopiedToken] = useState(false);

  // Webhooks (SSRF-validated)
  const [webhookName, setWebhookName] = useState('');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [webhookFeedback, setWebhookFeedback] = useState<string | null>(null);

  // BYOK & AI Governance
  const [aiProvider, setAiProvider] = useState<ExternalAiProvider>('gemini');
  const [aiModel, setAiModel] = useState('gemini-2.5-flash');
  const [aiBaseUrl, setAiBaseUrl] = useState('');
  const [aiNewKey, setAiNewKey] = useState('');
  const [aiFeedback, setAiFeedback] = useState<string | null>(null);

  const hydrateFromGov = useCallback((data: WorkspaceGovernancePublic) => {
    setGov(data);
    setDomainInput(data.policies.verifiedDomain || 'company.com');
    setSsoIssuerInput(data.policies.ssoIssuer || '');
    setSsoEntryInput(data.policies.ssoEntryPoint || '');
    setAiProvider(data.aiConfig.provider);
    setAiModel(data.aiConfig.model);
    setAiBaseUrl(data.aiConfig.customBaseUrl || '');
  }, []);

  useEffect(() => {
    let cancelled = false;
    void fetch('/api/workspace/governance')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('Failed to load governance state'))))
      .then((data: WorkspaceGovernancePublic) => {
        if (!cancelled) hydrateFromGov(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setGovError(err instanceof Error ? err.message : 'Governance API unavailable');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [hydrateFromGov]);

  const handleInviteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inviteEmail.trim();
    if (!trimmed || !trimmed.includes('@')) {
      setInviteFeedback('Enter a valid work email address.');
      return;
    }
    onInviteMember(trimmed, inviteRole);
    setInviteEmail('');
    setInviteFeedback(`Invited ${trimmed} as ${inviteRole}.`);
    window.setTimeout(() => setInviteFeedback(null), 2600);
  };

  const handlePatchBackendPolicies = async (
    patch: Record<string, unknown>,
    clientPatch?: Parameters<WorkspaceTeamPlanViewProps['onUpdatePolicies']>[0]
  ) => {
    if (clientPatch) onUpdatePolicies(clientPatch);
    try {
      const resp = await fetch('/api/workspace/policies', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-Velum-Actor': actorLabel,
        },
        body: JSON.stringify(patch),
      });
      const payload = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        governance?: WorkspaceGovernancePublic;
      };
      if (resp.ok && payload.governance) hydrateFromGov(payload.governance);
    } catch {
      // keep responsive UI state
    }
  };

  const handleVerifyDomain = async () => {
    try {
      const resp = await fetch('/api/workspace/policies/verify-domain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain: domainInput }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        governance?: WorkspaceGovernancePublic;
        error?: string;
      };
      if (resp.ok && data.governance) {
        hydrateFromGov(data.governance);
        onUpdatePolicies({ verifiedDomain: data.governance.policies.verifiedDomain });
      } else if (data.error) {
        setGovError(data.error);
      }
    } catch {
      setGovError('Domain verification request failed.');
    }
  };

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTeamName.trim()) return;
    const memberEmails = newTeamMembers
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const resp = await fetch('/api/workspace/teams', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: newTeamName.trim(),
        description: newTeamDesc.trim(),
        memberEmails,
      }),
    });
    const data = (await resp.json().catch(() => ({}))) as {
      ok?: boolean;
      governance?: WorkspaceGovernancePublic;
    };
    if (resp.ok && data.governance) {
      hydrateFromGov(data.governance);
      setNewTeamName('');
      setNewTeamDesc('');
      setNewTeamMembers('');
    }
  };

  const handleDeleteTeam = async (teamId: string) => {
    const resp = await fetch(`/api/workspace/teams/${encodeURIComponent(teamId)}`, {
      method: 'DELETE',
    });
    const data = (await resp.json().catch(() => ({}))) as {
      ok?: boolean;
      governance?: WorkspaceGovernancePublic;
    };
    if (resp.ok && data.governance) hydrateFromGov(data.governance);
  };

  const handleBeginTwoFactor = async () => {
    setTotpFeedback(null);
    setTotpBackupCodes(null);
    const resp = await fetch('/api/workspace/2fa/setup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accountEmail: actorLabel }),
    });
    const data = (await resp.json().catch(() => ({}))) as {
      ok?: boolean;
      secret?: string;
      otpauthUri?: string;
      error?: string;
    };
    if (resp.ok && data.ok && data.secret && data.otpauthUri) {
      setTotpSetup({ secret: data.secret, otpauthUri: data.otpauthUri });
      setTotpVerifyCode('');
    } else {
      setTotpFeedback(data.error || 'Failed to initiate 2FA enrollment.');
    }
  };

  const handleVerifyTwoFactor = async (e: React.FormEvent) => {
    e.preventDefault();
    setTotpFeedback(null);
    const resp = await fetch('/api/workspace/2fa/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: totpVerifyCode.trim(), actor: actorLabel }),
    });
    const data = (await resp.json().catch(() => ({}))) as {
      ok?: boolean;
      backupCodes?: string[];
      governance?: WorkspaceGovernancePublic;
      error?: string;
    };
    if (resp.ok && data.ok && data.governance) {
      hydrateFromGov(data.governance);
      setTotpSetup(null);
      setTotpVerifyCode('');
      setTotpBackupCodes(data.backupCodes || []);
      setTotpFeedback('Two-factor authentication is now enabled.');
    } else {
      setTotpFeedback(data.error || 'Invalid 6-digit authenticator code.');
    }
  };

  const handleDisableTwoFactor = async () => {
    const resp = await fetch('/api/workspace/2fa/disable', { method: 'POST' });
    const data = (await resp.json().catch(() => ({}))) as {
      ok?: boolean;
      governance?: WorkspaceGovernancePublic;
    };
    if (resp.ok && data.governance) {
      hydrateFromGov(data.governance);
      setTotpSetup(null);
      setTotpBackupCodes(null);
      setTotpFeedback('Two-factor authentication disabled.');
    }
  };

  const handleCreateApiToken = async (e: React.FormEvent) => {
    e.preventDefault();
    const resp = await fetch('/api/workspace/tokens', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: tokenName.trim() || 'Workspace API Token', scope: tokenScope }),
    });
    const data = (await resp.json().catch(() => ({}))) as {
      ok?: boolean;
      plainToken?: string;
      governance?: WorkspaceGovernancePublic;
      error?: string;
    };
    if (resp.ok && data.ok && data.governance) {
      hydrateFromGov(data.governance);
      setRevealedPlainToken(data.plainToken || null);
      setTokenName('Automation Token');
    } else if (data.error) {
      setGovError(data.error);
    }
  };

  const handleRevokeApiToken = async (tokenId: string) => {
    const resp = await fetch(`/api/workspace/tokens/${encodeURIComponent(tokenId)}`, {
      method: 'DELETE',
    });
    const data = (await resp.json().catch(() => ({}))) as {
      ok?: boolean;
      governance?: WorkspaceGovernancePublic;
    };
    if (resp.ok && data.governance) hydrateFromGov(data.governance);
  };

  const handleCopyPlainToken = async () => {
    if (!revealedPlainToken) return;
    try {
      await navigator.clipboard.writeText(revealedPlainToken);
    } catch {
      // ignore clipboard errors
    }
    setCopiedToken(true);
    window.setTimeout(() => setCopiedToken(false), 1800);
  };

  const handleCreateWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    setWebhookFeedback(null);
    const resp = await fetch('/api/workspace/webhooks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: webhookName.trim(),
        url: webhookUrl.trim(),
        events: ['board.updated', 'share.created'],
      }),
    });
    const data = (await resp.json().catch(() => ({}))) as {
      ok?: boolean;
      governance?: WorkspaceGovernancePublic;
      error?: string;
    };
    if (resp.ok && data.ok && data.governance) {
      hydrateFromGov(data.governance);
      setWebhookName('');
      setWebhookUrl('');
      setWebhookFeedback('Webhook registered and validated.');
    } else {
      setWebhookFeedback(data.error || 'Webhook registration rejected.');
    }
  };

  const handleTestWebhook = async (id: string) => {
    const resp = await fetch(`/api/workspace/webhooks/${encodeURIComponent(id)}/test`, {
      method: 'POST',
    });
    const data = (await resp.json().catch(() => ({}))) as {
      ok?: boolean;
      governance?: WorkspaceGovernancePublic;
    };
    if (resp.ok && data.governance) hydrateFromGov(data.governance);
  };

  const handleDeleteWebhook = async (id: string) => {
    const resp = await fetch(`/api/workspace/webhooks/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    const data = (await resp.json().catch(() => ({}))) as {
      ok?: boolean;
      governance?: WorkspaceGovernancePublic;
    };
    if (resp.ok && data.governance) hydrateFromGov(data.governance);
  };

  const handleSaveAiPolicy = async (opts?: { clearKey?: boolean; patch?: Record<string, unknown> }) => {
    setAiFeedback(null);
    const body = {
      aiEnabled: gov?.aiConfig.aiEnabled ?? true,
      allowExternalProviders: gov?.aiConfig.allowExternalProviders ?? true,
      trainingOptOut: gov?.aiConfig.trainingOptOut ?? true,
      provider: aiProvider,
      model: aiModel.trim() || 'gemini-2.5-flash',
      customBaseUrl: aiBaseUrl.trim(),
      customApiKey: opts?.clearKey ? undefined : aiNewKey.trim() || undefined,
      clearApiKey: Boolean(opts?.clearKey),
      ...(opts?.patch || {}),
    };
    const resp = await fetch('/api/workspace/ai-config', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = (await resp.json().catch(() => ({}))) as {
      ok?: boolean;
      governance?: WorkspaceGovernancePublic;
      error?: string;
    };
    if (resp.ok && data.ok && data.governance) {
      hydrateFromGov(data.governance);
      setAiNewKey('');
      setAiFeedback(opts?.clearKey ? 'BYOK key cleared.' : 'Workspace AI policy & BYOK settings saved.');
    } else {
      setAiFeedback(data.error || 'Failed to save AI policy.');
    }
  };

  const effectiveAllowOpen = gov ? gov.policies.allowOpenSessions : policies.allowOpenSessions !== false;
  const effectiveSsoEnabled = gov ? gov.policies.ssoEnabled : policies.ssoEnabled;
  const effectiveDomainCapture = gov ? gov.policies.domainCaptureEnabled : policies.domainCaptureEnabled;

  return (
    <div className="space-y-6">
      {/* Header & Workspace Summary */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[var(--velum-border)]">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-[-0.025em] text-[var(--velum-ink)]">
            Team, Plan &amp; Enterprise Security
          </h1>
          <p className="text-xs text-[var(--velum-ink-secondary)] mt-1">
            Manage plan tiers, teams, RBAC, SSO/SCIM policies, TOTP 2FA, scoped API tokens, webhooks, BYOK AI, and audit logs.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs text-[var(--velum-ink-muted)] font-mono-tabular">
          <span>{totalBoardsCount} boards</span>
          <span>·</span>
          <span>{sharedBoardsCount} shared links</span>
          <span>·</span>
          <span>{members.length + 1} seats</span>
        </div>
      </div>

      {govError && (
        <div className="rounded-[10px] border border-[var(--velum-danger)]/40 bg-[var(--velum-danger)]/10 px-4 py-2.5 text-xs text-[var(--velum-danger)]">
          {govError}
        </div>
      )}

      {/* Plan Tier Selector */}
      <section aria-label="Workspace Plan Tier" className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xs font-semibold uppercase tracking-[0.07em] text-[var(--velum-ink-muted)]">
            Active Workspace Plan
          </h2>
          {!user && (
            <button
              type="button"
              onClick={() => void onSignInGoogle()}
              className="text-xs font-semibold text-[var(--velum-accent)] hover:underline cursor-pointer"
            >
              Sign in with Google to sync across devices
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {PLAN_TIERS.map((tier) => {
            const active = workspacePlan === tier.id;
            return (
              <div
                key={tier.id}
                className={`rounded-[12px] border p-4 flex flex-col justify-between transition-colors ${
                  active
                    ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)]/60'
                    : 'border-[var(--velum-border-strong)] bg-[var(--velum-surface)]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-base font-bold text-[var(--velum-ink)]">
                      {tier.name}
                    </span>
                    <span className="font-mono-tabular text-xs font-semibold text-[var(--velum-accent)]">
                      {tier.price}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--velum-ink-secondary)] mt-2 leading-relaxed">
                    {tier.summary}
                  </p>
                  <div className="text-[11px] font-mono-tabular text-[var(--velum-ink-muted)] mt-3">
                    {tier.limits}
                  </div>
                </div>
                <div className="mt-4 pt-3 border-t border-[var(--velum-border)]">
                  <VelumButton
                    variant={active ? 'subtle' : 'secondary'}
                    size="xs"
                    onClick={() => onChangeWorkspacePlan(tier.id)}
                    className="w-full"
                  >
                    {active ? (
                      <>
                        <IconCheck size={12} />
                        Active Tier
                      </>
                    ) : (
                      `Switch to ${tier.name}`
                    )}
                  </VelumButton>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Members & Roles Table */}
      <section
        aria-label="Workspace Members"
        className="rounded-[12px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-[var(--velum-border)] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--velum-ink)]">
              <IconUsers size={15} className="text-[var(--velum-accent)]" />
              <span>Workspace Members &amp; Roles</span>
            </div>
            <p className="text-[11px] text-[var(--velum-ink-muted)] mt-0.5">
              Invite teammates as Admin, Editor, or Viewer. Guests on 24h Open Sessions join free without a seat.
            </p>
          </div>
          <form onSubmit={handleInviteSubmit} className="flex flex-wrap items-center gap-2">
            <input
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="teammate@company.com"
              aria-label="Teammate email"
              className="h-8 px-3 rounded-[8px] bg-[var(--velum-bg)] border border-[var(--velum-border-strong)] text-xs text-[var(--velum-ink)] outline-none focus:border-[var(--velum-accent)] min-w-[200px]"
            />
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as WorkspaceMember['role'])}
              aria-label="Invite role"
              className="h-8 px-2.5 rounded-[8px] bg-[var(--velum-bg)] border border-[var(--velum-border-strong)] text-xs text-[var(--velum-ink)] outline-none cursor-pointer"
            >
              <option value="Editor">Editor</option>
              <option value="Admin">Admin</option>
              <option value="Viewer">Viewer</option>
            </select>
            <VelumButton type="submit" variant="primary" size="sm">
              <IconUserPlus size={13} />
              Invite
            </VelumButton>
          </form>
        </div>

        {inviteFeedback && (
          <div className="px-5 py-2 bg-[var(--velum-accent-soft)] text-xs font-medium text-[var(--velum-accent)] border-b border-[var(--velum-border)]">
            {inviteFeedback}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[var(--velum-border)] bg-[var(--velum-bg)]/60 text-[11px] text-[var(--velum-ink-muted)]">
                <th className="py-2.5 px-5 font-semibold">Member</th>
                <th className="py-2.5 px-4 font-semibold">Status</th>
                <th className="py-2.5 px-4 font-semibold">Role</th>
                <th className="py-2.5 px-5 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-[var(--velum-border)]">
                <td className="py-3 px-5">
                  <div className="font-semibold text-[var(--velum-ink)]">
                    {user?.displayName || 'Workspace Owner (Local)'}
                  </div>
                  <div className="text-[11px] text-[var(--velum-ink-muted)]">{actorLabel}</div>
                </td>
                <td className="py-3 px-4 font-mono-tabular text-[11px] text-[var(--velum-pine)]">
                  Active
                </td>
                <td className="py-3 px-4 font-medium text-[var(--velum-ink-secondary)]">Owner</td>
                <td className="py-3 px-5 text-right text-[11px] text-[var(--velum-ink-muted)]">
                  —
                </td>
              </tr>
              {members.map((member) => (
                <tr
                  key={member.id}
                  className="border-b border-[var(--velum-border)] last:border-b-0"
                >
                  <td className="py-3 px-5">
                    <div className="font-semibold text-[var(--velum-ink)]">{member.name}</div>
                    <div className="text-[11px] text-[var(--velum-ink-muted)]">{member.email}</div>
                  </td>
                  <td className="py-3 px-4 font-mono-tabular text-[11px] text-[var(--velum-ink-secondary)]">
                    {member.status}
                  </td>
                  <td className="py-3 px-4">
                    <select
                      value={member.role}
                      aria-label={`Role for ${member.email}`}
                      onChange={(e) =>
                        onUpdateMemberRole(member.id, e.target.value as WorkspaceMember['role'])
                      }
                      className="h-7 px-2 rounded-[6px] bg-[var(--velum-bg)] border border-[var(--velum-border-strong)] text-xs text-[var(--velum-ink)] cursor-pointer"
                    >
                      <option value="Admin">Admin</option>
                      <option value="Editor">Editor</option>
                      <option value="Viewer">Viewer</option>
                    </select>
                  </td>
                  <td className="py-3 px-5 text-right">
                    {onRemoveMember && (
                      <button
                        type="button"
                        onClick={() => onRemoveMember(member.id)}
                        aria-label={`Remove ${member.email}`}
                        className="inline-flex items-center gap-1 text-[11px] text-[var(--velum-ink-muted)] hover:text-[var(--velum-danger)] cursor-pointer"
                      >
                        <IconTrash size={12} />
                        Remove
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Teams & User Groups */}
      <section
        aria-label="Workspace Teams"
        className="rounded-[12px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] p-5 space-y-4"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[var(--velum-ink)]">
              Teams &amp; Permission Groups
            </h2>
            <p className="text-[11px] text-[var(--velum-ink-muted)] mt-0.5">
              Organize workspace members into teams for board access, team libraries, and shared templates.
            </p>
          </div>
          <form onSubmit={handleCreateTeam} className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={newTeamName}
              onChange={(e) => setNewTeamName(e.target.value)}
              placeholder="Team name (e.g., Platform)"
              aria-label="Team name"
              className="h-8 px-2.5 rounded-[7px] bg-[var(--velum-bg)] border border-[var(--velum-border-strong)] text-xs outline-none focus:border-[var(--velum-accent)]"
            />
            <input
              type="text"
              value={newTeamDesc}
              onChange={(e) => setNewTeamDesc(e.target.value)}
              placeholder="Description"
              aria-label="Team description"
              className="h-8 px-2.5 rounded-[7px] bg-[var(--velum-bg)] border border-[var(--velum-border-strong)] text-xs outline-none focus:border-[var(--velum-accent)]"
            />
            <input
              type="text"
              value={newTeamMembers}
              onChange={(e) => setNewTeamMembers(e.target.value)}
              placeholder="emails (comma-separated)"
              aria-label="Team member emails"
              className="h-8 px-2.5 rounded-[7px] bg-[var(--velum-bg)] border border-[var(--velum-border-strong)] text-xs outline-none focus:border-[var(--velum-accent)]"
            />
            <VelumButton type="submit" variant="secondary" size="sm">
              Create Team
            </VelumButton>
          </form>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {(gov?.teams || []).map((team) => (
            <div
              key={team.id}
              className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-bg)]/70 p-3.5 flex items-start justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[var(--velum-ink)]">{team.name}</div>
                <p className="text-[11px] text-[var(--velum-ink-muted)] mt-0.5">{team.description}</p>
                <div className="text-[10.5px] font-mono-tabular text-[var(--velum-ink-secondary)] mt-1.5">
                  {team.memberEmails.length > 0 ? team.memberEmails.join(', ') : 'No members assigned'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleDeleteTeam(team.id)}
                aria-label={`Delete team ${team.name}`}
                className="text-[11px] text-[var(--velum-ink-muted)] hover:text-[var(--velum-danger)] cursor-pointer shrink-0"
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Enterprise Security Policies + 2FA TOTP */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="rounded-[12px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--velum-ink)]">
            <IconShield size={15} className="text-[var(--velum-accent)]" />
            <span>Sharing, SSO, SCIM &amp; Domain Verification</span>
          </div>

          {[
            {
              key: 'allowOpenSessions',
              label: 'Allow 24h Open Sessions (FigJam guest mode)',
              desc: 'Let facilitators spin up 24-hour guest workshop links with no sign-in.',
              checked: effectiveAllowOpen,
              onToggle: () =>
                void handlePatchBackendPolicies(
                  { allowOpenSessions: !effectiveAllowOpen },
                  { allowOpenSessions: !effectiveAllowOpen }
                ),
            },
            {
              key: 'ssoEnabled',
              label: 'Enforce SAML / OIDC / Google SSO',
              desc: 'Require workspace members to authenticate via corporate identity provider.',
              checked: effectiveSsoEnabled,
              onToggle: () =>
                void handlePatchBackendPolicies(
                  { ssoEnabled: !effectiveSsoEnabled },
                  { ssoEnabled: !effectiveSsoEnabled }
                ),
            },
            {
              key: 'domainCaptureEnabled',
              label: 'Automatic domain capture',
              desc: 'Auto-join teammates signing up with your verified company domain.',
              checked: effectiveDomainCapture,
              onToggle: () =>
                void handlePatchBackendPolicies(
                  { domainCaptureEnabled: !effectiveDomainCapture },
                  { domainCaptureEnabled: !effectiveDomainCapture }
                ),
            },
            {
              key: 'scimEnabled',
              label: 'Enable SCIM 2.0 Directory Sync',
              desc: 'Provision and deprovision members automatically from Okta or Entra ID.',
              checked: gov?.policies.scimEnabled ?? false,
              onToggle: () =>
                void handlePatchBackendPolicies({ scimEnabled: !(gov?.policies.scimEnabled ?? false) }),
            },
            {
              key: 'requireTwoFactorForAdmins',
              label: 'Require TOTP 2FA for Admins',
              desc: 'Enforce two-factor authenticator verification for Admin and Owner actions.',
              checked: gov?.policies.requireTwoFactorForAdmins ?? false,
              onToggle: () =>
                void handlePatchBackendPolicies({
                  requireTwoFactorForAdmins: !(gov?.policies.requireTwoFactorForAdmins ?? false),
                }),
            },
          ].map((item) => (
            <div
              key={item.key}
              className="flex items-start justify-between gap-3 pt-3 border-t border-[var(--velum-border)] first:border-t-0 first:pt-0"
            >
              <div>
                <div className="text-xs font-semibold text-[var(--velum-ink)]">{item.label}</div>
                <p className="text-[11px] text-[var(--velum-ink-muted)] mt-0.5">{item.desc}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={item.checked}
                aria-label={item.label}
                onClick={item.onToggle}
                className={`w-10 h-5.5 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
                  item.checked ? 'bg-[var(--velum-accent)]' : 'bg-[var(--velum-border-strong)]'
                }`}
              >
                <span
                  className={`block w-4.5 h-4.5 rounded-full bg-white shadow transition-transform ${
                    item.checked ? 'translate-x-4.5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          ))}

          {/* SSO Provider + Domain Verify + Retention */}
          <div className="pt-3 border-t border-[var(--velum-border)] space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label className="text-[11px] text-[var(--velum-ink-muted)] space-y-1">
                <span>SSO Protocol</span>
                <select
                  aria-label="SSO protocol"
                  value={gov?.policies.ssoProvider || 'google'}
                  onChange={(e) => void handlePatchBackendPolicies({ ssoProvider: e.target.value })}
                  className="w-full h-8 px-2 rounded-[7px] bg-[var(--velum-bg)] border border-[var(--velum-border-strong)] text-xs text-[var(--velum-ink)]"
                >
                  <option value="google">Google Workspace</option>
                  <option value="saml">SAML 2.0</option>
                  <option value="oidc">OIDC</option>
                </select>
              </label>
              <label className="text-[11px] text-[var(--velum-ink-muted)] space-y-1">
                <span>Retention Policy</span>
                <select
                  aria-label="Audit retention policy"
                  value={gov?.policies.retentionDays ?? 90}
                  onChange={(e) =>
                    void handlePatchBackendPolicies({ retentionDays: Number(e.target.value) })
                  }
                  className="w-full h-8 px-2 rounded-[7px] bg-[var(--velum-bg)] border border-[var(--velum-border-strong)] text-xs text-[var(--velum-ink)]"
                >
                  <option value={30}>30 Days</option>
                  <option value={90}>90 Days</option>
                  <option value={365}>365 Days</option>
                  <option value={0}>Unlimited</option>
                </select>
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={ssoIssuerInput}
                onChange={(e) => setSsoIssuerInput(e.target.value)}
                onBlur={() => void handlePatchBackendPolicies({ ssoIssuer: ssoIssuerInput })}
                placeholder="SSO Entity ID / Issuer"
                aria-label="SSO Issuer"
                className="h-8 px-2.5 rounded-[7px] bg-[var(--velum-bg)] border border-[var(--velum-border-strong)] text-xs"
              />
              <input
                type="text"
                value={ssoEntryInput}
                onChange={(e) => setSsoEntryInput(e.target.value)}
                onBlur={() => void handlePatchBackendPolicies({ ssoEntryPoint: ssoEntryInput })}
                placeholder="SSO IdP Entry URL"
                aria-label="SSO Entry Point"
                className="h-8 px-2.5 rounded-[7px] bg-[var(--velum-bg)] border border-[var(--velum-border-strong)] text-xs"
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={domainInput}
                onChange={(e) => setDomainInput(e.target.value)}
                placeholder="company.com"
                aria-label="Verified company domain"
                className="flex-1 h-8 px-2.5 rounded-[7px] bg-[var(--velum-bg)] border border-[var(--velum-border-strong)] text-xs"
              />
              <VelumButton variant="secondary" size="xs" onClick={() => void handleVerifyDomain()}>
                {gov?.policies.domainVerified ? 'Domain Verified ✓' : 'Verify Domain'}
              </VelumButton>
            </div>
            {gov?.policies.domainVerificationToken && (
              <div className="text-[10.5px] font-mono-tabular text-[var(--velum-ink-muted)]">
                TXT record: {gov.policies.domainVerificationToken}
              </div>
            )}
          </div>
        </section>

        {/* Real RFC-6238 Two-Factor Authentication (TOTP) */}
        <section
          aria-label="Two-Factor Authentication"
          className="rounded-[12px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--velum-ink)]">
              <IconShield size={15} className="text-[var(--velum-accent)]" />
              <span>Two-Factor Authentication (TOTP)</span>
            </div>
            <span
              className={`text-[11px] font-mono-tabular font-semibold ${
                gov?.twoFactor.enabled ? 'text-[var(--velum-pine)]' : 'text-[var(--velum-ink-muted)]'
              }`}
            >
              {gov?.twoFactor.enabled ? 'Enabled' : 'Not configured'}
            </span>
          </div>

          <p className="text-xs text-[var(--velum-ink-secondary)] leading-relaxed">
            Enroll any RFC-6238 authenticator app (1Password, Google Authenticator, Authy) and receive 6 single-use SHA-256 hashed backup recovery codes.
          </p>

          {gov?.twoFactor.enabled ? (
            <div className="rounded-[10px] border border-[var(--velum-pine)]/40 bg-[var(--velum-pine)]/10 p-3.5 space-y-2">
              <div className="text-xs font-semibold text-[var(--velum-ink)]">
                TOTP active · {gov.twoFactor.backupCodesRemaining} backup codes remaining
              </div>
              {gov.twoFactor.verifiedAt && (
                <div className="text-[11px] font-mono-tabular text-[var(--velum-ink-muted)]">
                  Verified: {gov.twoFactor.verifiedAt}
                </div>
              )}
              <VelumButton variant="danger" size="xs" onClick={() => void handleDisableTwoFactor()}>
                Disable 2FA
              </VelumButton>
            </div>
          ) : totpSetup ? (
            <form onSubmit={handleVerifyTwoFactor} className="space-y-3 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-bg)] p-3.5">
              <div className="text-[11px] font-semibold text-[var(--velum-ink)]">
                1. Add secret key to your authenticator app:
              </div>
              <div className="font-mono-tabular text-xs font-bold tracking-wider text-[var(--velum-accent)] break-all">
                {totpSetup.secret}
              </div>
              <div className="text-[10px] font-mono-tabular text-[var(--velum-ink-muted)] break-all">
                {totpSetup.otpauthUri}
              </div>
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  inputMode="numeric"
                  value={totpVerifyCode}
                  onChange={(e) => setTotpVerifyCode(e.target.value)}
                  placeholder="6-digit code"
                  aria-label="6-digit TOTP verification code"
                  className="w-36 h-8 px-2.5 rounded-[7px] bg-[var(--velum-surface)] border border-[var(--velum-border-strong)] font-mono-tabular text-xs"
                />
                <VelumButton type="submit" variant="primary" size="xs">
                  Verify &amp; Enable
                </VelumButton>
              </div>
            </form>
          ) : (
            <VelumButton variant="primary" size="sm" onClick={() => void handleBeginTwoFactor()}>
              Set up 2FA Authenticator
            </VelumButton>
          )}

          {totpBackupCodes && totpBackupCodes.length > 0 && (
            <div className="rounded-[10px] border border-[var(--velum-accent)]/40 bg-[var(--velum-accent-soft)] p-3.5 space-y-2">
              <div className="text-xs font-semibold text-[var(--velum-ink)]">
                Save your 6 single-use backup codes (shown once):
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 font-mono-tabular text-[11px] font-bold">
                {totpBackupCodes.map((c) => (
                  <div key={c} className="px-2 py-1 rounded bg-[var(--velum-surface)] border border-[var(--velum-border)] text-center">
                    {c}
                  </div>
                ))}
              </div>
            </div>
          )}

          {totpFeedback && (
            <div className="text-xs font-medium text-[var(--velum-accent)]">{totpFeedback}</div>
          )}
        </section>
      </div>

      {/* Scoped API Tokens + Outbound SSRF-Safe Webhooks */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="rounded-[12px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--velum-ink)]">
            <IconKey size={15} className="text-[var(--velum-accent)]" />
            <span>REST &amp; MCP API Tokens</span>
          </div>
          <p className="text-xs text-[var(--velum-ink-secondary)] leading-relaxed">
            Tokens are SHA-256 hashed at rest. Authenticate Bearer requests to <code className="font-mono-tabular">GET /api/v1/boards</code> or <code className="font-mono-tabular">POST /api/mcp</code>.
          </p>

          <form onSubmit={handleCreateApiToken} className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={tokenName}
              onChange={(e) => setTokenName(e.target.value)}
              placeholder="Token label"
              aria-label="New API token name"
              className="flex-1 min-w-[140px] h-8 px-2.5 rounded-[7px] bg-[var(--velum-bg)] border border-[var(--velum-border-strong)] text-xs"
            />
            <select
              aria-label="API token scope"
              value={tokenScope}
              onChange={(e) => setTokenScope(e.target.value as 'read' | 'read-write' | 'admin')}
              className="h-8 px-2 rounded-[7px] bg-[var(--velum-bg)] border border-[var(--velum-border-strong)] text-xs"
            >
              <option value="read">read</option>
              <option value="read-write">read-write</option>
              <option value="admin">admin</option>
            </select>
            <VelumButton type="submit" variant="primary" size="xs">
              Generate Token
            </VelumButton>
          </form>

          {revealedPlainToken && (
            <div className="rounded-[8px] border border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] p-3 space-y-1.5">
              <div className="text-[11px] font-semibold text-[var(--velum-ink)]">
                Copy secret token now — it will never be displayed again:
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={revealedPlainToken}
                  aria-label="Workspace API token"
                  className="flex-1 h-8 px-2.5 rounded-[6px] bg-[var(--velum-surface)] border border-[var(--velum-border-strong)] font-mono-tabular text-xs"
                />
                <VelumButton variant="secondary" size="xs" onClick={handleCopyPlainToken}>
                  {copiedToken ? <IconCheck size={12} /> : <IconCopy size={12} />}
                  {copiedToken ? 'Copied' : 'Copy'}
                </VelumButton>
              </div>
            </div>
          )}

          <div className="space-y-2 max-h-48 overflow-y-auto">
            {(gov?.apiTokens || []).map((tok) => (
              <div
                key={tok.id}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-bg)]/60 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-[var(--velum-ink)] truncate">{tok.name}</div>
                  <div className="text-[10.5px] font-mono-tabular text-[var(--velum-ink-muted)]">
                    {tok.prefix} · scope:{tok.scope}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleRevokeApiToken(tok.id)}
                  className="text-[11px] font-semibold text-[var(--velum-danger)] hover:underline cursor-pointer shrink-0"
                >
                  Revoke
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Outbound Webhooks */}
        <section className="rounded-[12px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--velum-ink)]">
            <IconShield size={15} className="text-[var(--velum-accent)]" />
            <span>Outbound Webhooks (SSRF-Validated)</span>
          </div>
          <p className="text-xs text-[var(--velum-ink-secondary)] leading-relaxed">
            Subscribe external automation to <code className="font-mono-tabular">board.updated</code> and <code className="font-mono-tabular">share.created</code>. Loopback and private metadata IPs are blocked.
          </p>

          <form onSubmit={handleCreateWebhook} className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={webhookName}
              onChange={(e) => setWebhookName(e.target.value)}
              placeholder="Slack / CI Hook"
              aria-label="Webhook name"
              className="w-36 h-8 px-2.5 rounded-[7px] bg-[var(--velum-bg)] border border-[var(--velum-border-strong)] text-xs"
            />
            <input
              type="url"
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              placeholder="https://hooks.example.com/velum"
              aria-label="Webhook target URL"
              className="flex-1 min-w-[180px] h-8 px-2.5 rounded-[7px] bg-[var(--velum-bg)] border border-[var(--velum-border-strong)] text-xs"
            />
            <VelumButton type="submit" variant="primary" size="xs">
              Add Webhook
            </VelumButton>
          </form>

          {webhookFeedback && (
            <div className="text-xs font-medium text-[var(--velum-accent)]">{webhookFeedback}</div>
          )}

          <div className="space-y-2 max-h-48 overflow-y-auto">
            {(gov?.webhooks || []).length === 0 ? (
              <div className="text-[11px] text-[var(--velum-ink-muted)]">
                No webhooks registered yet.
              </div>
            ) : (
              (gov?.webhooks || []).map((wh) => (
                <div
                  key={wh.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-bg)]/60 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[var(--velum-ink)] truncate">{wh.name}</div>
                    <div className="text-[10.5px] font-mono-tabular text-[var(--velum-ink-muted)] truncate">
                      {wh.url} · {wh.lastDeliveryStatus || 'Ready'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleTestWebhook(wh.id)}
                      className="text-[11px] font-semibold text-[var(--velum-accent)] hover:underline cursor-pointer"
                    >
                      Test
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteWebhook(wh.id)}
                      className="text-[11px] text-[var(--velum-danger)] hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* BYOK AI Governance & Provider Policy */}
      <section
        aria-label="Workspace AI Policy and BYOK"
        className="rounded-[12px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[var(--velum-ink)]">
              Workspace AI Policy &amp; BYOK Configuration
            </h2>
            <p className="text-[11px] text-[var(--velum-ink-muted)] mt-0.5">
              Control external AI model routing, zero-training opt-out, and write-only Bring-Your-Own-Key secrets (never returned raw).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={gov?.aiConfig.aiEnabled ?? true}
                onChange={(e) => void handleSaveAiPolicy({ patch: { aiEnabled: e.target.checked } })}
              />
              <span>AI Enabled</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={gov?.aiConfig.allowExternalProviders ?? true}
                onChange={(e) =>
                  void handleSaveAiPolicy({ patch: { allowExternalProviders: e.target.checked } })
                }
              />
              <span>Allow External Providers</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={gov?.aiConfig.trainingOptOut ?? true}
                onChange={(e) =>
                  void handleSaveAiPolicy({ patch: { trainingOptOut: e.target.checked } })
                }
              />
              <span>Opt Out of Training</span>
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
          <select
            aria-label="AI Provider"
            value={aiProvider}
            onChange={(e) => setAiProvider(e.target.value as ExternalAiProvider)}
            className="h-9 px-2.5 rounded-[8px] bg-[var(--velum-bg)] border border-[var(--velum-border-strong)] text-xs"
          >
            <option value="gemini">Google Gemini</option>
            <option value="openai-compatible">OpenAI-Compatible</option>
            <option value="anthropic-compatible">Anthropic-Compatible</option>
            <option value="local-offline">Local Offline Only</option>
          </select>
          <input
            type="text"
            value={aiModel}
            onChange={(e) => setAiModel(e.target.value)}
            placeholder="Model (e.g. gemini-2.5-flash)"
            aria-label="AI model name"
            className="h-9 px-2.5 rounded-[8px] bg-[var(--velum-bg)] border border-[var(--velum-border-strong)] text-xs"
          />
          <input
            type="url"
            value={aiBaseUrl}
            onChange={(e) => setAiBaseUrl(e.target.value)}
            placeholder="Optional custom gateway URL"
            aria-label="Custom AI gateway URL"
            className="h-9 px-2.5 rounded-[8px] bg-[var(--velum-bg)] border border-[var(--velum-border-strong)] text-xs"
          />
          <input
            type="password"
            value={aiNewKey}
            onChange={(e) => setAiNewKey(e.target.value)}
            placeholder={
              gov?.aiConfig.maskedKeyHint
                ? `Saved (${gov.aiConfig.maskedKeyHint}) — enter to rotate`
                : 'BYOK API Key (write-only)'
            }
            aria-label="BYOK API Key"
            className="h-9 px-2.5 rounded-[8px] bg-[var(--velum-bg)] border border-[var(--velum-border-strong)] text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] font-mono-tabular text-[var(--velum-ink-muted)]">
            Stored Key Status:{' '}
            {gov?.aiConfig.hasCustomApiKey
              ? `Configured (${gov.aiConfig.maskedKeyHint || '••••••••'})`
              : 'Using workspace server default'}
          </div>
          <div className="flex items-center gap-2">
            {gov?.aiConfig.hasCustomApiKey && (
              <VelumButton
                variant="danger"
                size="xs"
                onClick={() => void handleSaveAiPolicy({ clearKey: true })}
              >
                Clear BYOK Key
              </VelumButton>
            )}
            <VelumButton variant="primary" size="xs" onClick={() => void handleSaveAiPolicy()}>
              Save AI Policy
            </VelumButton>
          </div>
        </div>
        {aiFeedback && <div className="text-xs font-medium text-[var(--velum-accent)]">{aiFeedback}</div>}
      </section>

      {/* Audit Logs */}
      <section
        aria-label="Security Audit Log"
        className="rounded-[12px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-[var(--velum-border)] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--velum-ink)]">Security Audit Log</h2>
          <span className="text-[11px] font-mono-tabular text-[var(--velum-ink-muted)]">
            {gov?.auditLogs.length || 0} recent events
          </span>
        </div>
        <div className="overflow-x-auto max-h-64 overflow-y-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[var(--velum-border)] bg-[var(--velum-bg)]/60 text-[11px] text-[var(--velum-ink-muted)]">
                <th className="py-2 px-5 font-semibold">Timestamp</th>
                <th className="py-2 px-4 font-semibold">Actor</th>
                <th className="py-2 px-4 font-semibold">Event</th>
                <th className="py-2 px-5 font-semibold">Detail</th>
              </tr>
            </thead>
            <tbody>
              {(gov?.auditLogs || []).slice(0, 25).map((entry) => (
                <tr key={entry.id} className="border-b border-[var(--velum-border)] last:border-b-0">
                  <td className="py-2 px-5 font-mono-tabular text-[10.5px] text-[var(--velum-ink-muted)] whitespace-nowrap">
                    {new Date(entry.timestamp).toLocaleString()}
                  </td>
                  <td className="py-2 px-4 font-medium text-[var(--velum-ink)]">{entry.actor}</td>
                  <td className="py-2 px-4 font-mono-tabular text-[11px] text-[var(--velum-accent)]">
                    {entry.action}
                  </td>
                  <td className="py-2 px-5 text-[11px] text-[var(--velum-ink-secondary)]">
                    {entry.detail}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
