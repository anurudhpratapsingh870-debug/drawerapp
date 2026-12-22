import React, { useState, useEffect, useCallback } from 'react';
import { WorkspaceMember } from '../../types/excalidraw';
import { WorkspacePlanTier } from '../../utils/workspaceHubEngine';
import {
  ExternalAiProvider,
  WorkspaceGovernancePublic,
  canMemberPerformGovernanceAction,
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
import { CalqueCheckbox, CalqueSwitch, VelumButton } from '../ui/VelumPrimitives';
import { playTactileSound } from '../../utils/tactileSound';
import { emitCalqueToast } from '../ui/CalqueToast';
import {
  authorizedFetch,
  setTwoFactorSessionToken,
} from '../../services/clientAuth';
import {
  WorkspaceConnectorsPanel,
  WorkspaceConnectorSceneSummary,
} from './WorkspaceConnectorsPanel';

export interface GovernanceMutationResult {
  ok: boolean;
  error?: string;
}

interface WorkspaceTeamPlanViewProps {
  workspacePlan: WorkspacePlanTier;
  onChangeWorkspacePlan: (plan: WorkspacePlanTier) => void;
  members: WorkspaceMember[];
  activeMemberId?: string;
  activeMemberRole?: WorkspaceMember['role'];
  onSelectActiveMember?: (memberId: string) => void;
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
  onInviteMember: (email: string, role: WorkspaceMember['role']) => Promise<GovernanceMutationResult> | GovernanceMutationResult | void;
  onUpdateMemberRole: (memberId: string, role: WorkspaceMember['role']) => Promise<GovernanceMutationResult> | GovernanceMutationResult | void;
  onRemoveMember?: (memberId: string) => Promise<GovernanceMutationResult> | GovernanceMutationResult | void;
  onUpdatePolicies: (patch: {
    ssoEnabled?: boolean;
    domainCaptureEnabled?: boolean;
    allowOpenSessions?: boolean;
    verifiedDomain?: string;
  }) => void;
  scenes?: WorkspaceConnectorSceneSummary[];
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
    name: 'Calque Solo',
    price: '$0 / forever',
    summary: 'Full Trace, Huddle & Schema canvas with local offline vault.',
    limits: 'Local vault · 15 AI ops/day · Public libraries',
  },
  {
    id: 'plus',
    name: 'Calque Plus',
    price: '$8 / editor / mo',
    summary: 'Cloud collections, read-only & embed links, 24h Open Sessions, frames to slides.',
    limits: 'Unlimited boards · 30d history · 200 AI ops/day',
  },
  {
    id: 'team',
    name: 'Calque Team & Org',
    price: '$15 / editor / mo',
    summary: 'Shared team kits, RBAC permissions, SAML SSO, domain capture & REST/MCP API.',
    limits: 'Unlimited org libraries · Full history · SSO + BYOK',
  },
];

export function WorkspaceTeamPlanView({
  workspacePlan,
  onChangeWorkspacePlan,
  members,
  activeMemberId = 'owner_local',
  activeMemberRole = 'Owner',
  onSelectActiveMember,
  policies,
  user,
  totalBoardsCount,
  sharedBoardsCount,
  onSignInGoogle,
  onInviteMember,
  onUpdateMemberRole,
  onRemoveMember,
  onUpdatePolicies,
  scenes = [],
}: WorkspaceTeamPlanViewProps) {
  const isAuthenticated = Boolean(user);
  const [sandboxEnabled, setSandboxEnabled] = useState(false);
  const [sandboxRole, setSandboxRole] = useState<WorkspaceMember['role']>('Editor');
  const isSandboxActive = !isAuthenticated && sandboxEnabled;
  const effectiveRole: WorkspaceMember['role'] = isAuthenticated ? activeMemberRole : sandboxRole;
  const actorLabel = user?.email || (isSandboxActive ? `${sandboxRole.toLowerCase()}@sandbox.local` : 'Local personal session');

  const INITIAL_SANDBOX_MEMBERS: WorkspaceMember[] = [
    {
      id: 'sandbox_editor',
      name: 'Sandbox Editor',
      email: 'editor@sandbox.local',
      role: 'Editor',
      status: 'Active',
      avatarColor: '#4f46e5',
      twoFactorEnabled: false,
    },
    {
      id: 'sandbox_viewer',
      name: 'Sandbox Viewer',
      email: 'viewer@sandbox.local',
      role: 'Viewer',
      status: 'Active',
      avatarColor: '#64748b',
      twoFactorEnabled: false,
    },
  ];
  const [sandboxMembers, setSandboxMembers] = useState<WorkspaceMember[]>(INITIAL_SANDBOX_MEMBERS);
  const [sandboxPlan, setSandboxPlan] = useState<WorkspacePlanTier>(workspacePlan);
  const [sandboxPolicies, setSandboxPolicies] = useState({
    allowOpenSessions: true,
    ssoEnabled: false,
    domainCaptureEnabled: false,
    scimEnabled: false,
    requireTwoFactorForAdmins: false,
  });
  const [sandboxTeams, setSandboxTeams] = useState<
    Array<{ id: string; name: string; description: string; memberEmails: string[] }>
  >([
    {
      id: 'sb_team_design',
      name: 'Sandbox Design Group',
      description: 'Preview permission group for collaborative design reviews.',
      memberEmails: ['editor@sandbox.local'],
    },
  ]);

  const handleToggleSandbox = (enable: boolean) => {
    setSandboxEnabled(enable);
    setInviteFeedback(null);
    setGovError(null);
    if (enable) {
      setSandboxRole('Editor');
      setSandboxMembers(INITIAL_SANDBOX_MEMBERS);
      setSandboxPlan(workspacePlan);
    }
  };

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<WorkspaceMember['role']>('Editor');
  const [inviteFeedback, setInviteFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [inviting, setInviting] = useState(false);

  const canExploreGovernance = isAuthenticated || isSandboxActive;
  const canManageMembers =
    canExploreGovernance && canMemberPerformGovernanceAction(effectiveRole, 'manage_members');
  const canManageSecurity =
    canExploreGovernance && canMemberPerformGovernanceAction(effectiveRole, 'manage_security');
  const canManageTokens =
    canExploreGovernance && canMemberPerformGovernanceAction(effectiveRole, 'manage_tokens');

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

  // Webhooks (SSRF-validated + HMAC-SHA256 signed)
  const [webhookName, setWebhookName] = useState('');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [webhookFeedback, setWebhookFeedback] = useState<string | null>(null);
  const [revealedWebhookSecret, setRevealedWebhookSecret] = useState<{
    name: string;
    secret: string;
  } | null>(null);
  const [copiedWebhookSecret, setCopiedWebhookSecret] = useState(false);

  // Domain verification feedback
  const [domainFeedback, setDomainFeedback] = useState<string | null>(null);

  // Enforced 2FA Elevation Challenge Modal
  const [twoFaChallengeOpen, setTwoFaChallengeOpen] = useState(false);
  const [twoFaChallengeCode, setTwoFaChallengeCode] = useState('');
  const [twoFaChallengeError, setTwoFaChallengeError] = useState<string | null>(null);
  const [twoFaChallengeBusy, setTwoFaChallengeBusy] = useState(false);
  const pendingProtectedRetryRef = React.useRef<(() => Promise<void>) | null>(null);

  // BYOK & AI Governance
  const [aiProvider, setAiProvider] = useState<ExternalAiProvider>('gemini');
  const [aiModel, setAiModel] = useState('gemini-4-hydrogen');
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

  const promptTwoFactorElevation = useCallback((retryFn: () => Promise<void>) => {
    pendingProtectedRetryRef.current = retryFn;
    setTwoFaChallengeCode('');
    setTwoFaChallengeError(null);
    setTwoFaChallengeOpen(true);
  }, []);

  const handleSubmitTwoFactorChallenge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!twoFaChallengeCode.trim()) return;
    setTwoFaChallengeBusy(true);
    setTwoFaChallengeError(null);
    try {
      const resp = await authorizedFetch('/api/workspace/2fa/challenge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: twoFaChallengeCode.trim() }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        sessionToken?: string;
        error?: string;
      };
      if (!resp.ok || !data.ok || !data.sessionToken) {
        setTwoFaChallengeError(data.error || 'Invalid 2FA verification code.');
        return;
      }
      setTwoFactorSessionToken(data.sessionToken);
      setTwoFaChallengeOpen(false);
      setTwoFaChallengeCode('');
      const retry = pendingProtectedRetryRef.current;
      pendingProtectedRetryRef.current = null;
      if (retry) await retry();
    } catch {
      setTwoFaChallengeError('Could not verify 2FA session.');
    } finally {
      setTwoFaChallengeBusy(false);
    }
  };

  useEffect(() => {
    if (!isAuthenticated) {
      setGov(null);
      setGovError(null);
      return;
    }
    let cancelled = false;
    void authorizedFetch('/api/workspace/governance')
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
  }, [hydrateFromGov, isAuthenticated]);

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageMembers) {
      setInviteFeedback({
        ok: false,
        message: `Access denied: "${effectiveRole}" role cannot invite or modify workspace members.`,
      });
      return;
    }
    const trimmed = inviteEmail.trim();
    if (!trimmed || !trimmed.includes('@')) {
      setInviteFeedback({ ok: false, message: 'Enter a valid work email address.' });
      return;
    }
    if (isSandboxActive) {
      const localName = trimmed.split('@')[0] || 'Sandbox Member';
      setSandboxMembers((prev) => [
        ...prev,
        {
          id: `sandbox_${Date.now()}`,
          name: `${localName} (Sandbox)`,
          email: trimmed,
          role: inviteRole,
          status: 'Invited',
          avatarColor: '#0f766e',
          twoFactorEnabled: false,
        },
      ]);
      setInviteEmail('');
      setInviteFeedback({ ok: true, message: `Sandbox preview: added ${trimmed} as ${inviteRole} (local only).` });
      window.setTimeout(() => setInviteFeedback(null), 3200);
      return;
    }
    setInviting(true);
    setInviteFeedback(null);
    try {
      const result = await onInviteMember(trimmed, inviteRole);
      if (result && typeof result === 'object' && 'ok' in result && !result.ok) {
        setInviteFeedback({
          ok: false,
          message: result.error || 'Member invite was rejected by the server.',
        });
        return;
      }
      setInviteEmail('');
      setInviteFeedback({ ok: true, message: `Invited ${trimmed} as ${inviteRole}.` });
      window.setTimeout(() => setInviteFeedback(null), 3200);
    } finally {
      setInviting(false);
    }
  };

  const handleRoleChange = async (memberId: string, role: WorkspaceMember['role']) => {
    if (isSandboxActive) {
      setSandboxMembers((prev) => prev.map((m) => (m.id === memberId ? { ...m, role } : m)));
      return;
    }
    const result = await onUpdateMemberRole(memberId, role);
    if (result && typeof result === 'object' && 'ok' in result && !result.ok) {
      setInviteFeedback({
        ok: false,
        message: result.error || 'Role update was rejected by the server.',
      });
    }
  };

  const handleRemoveMemberClick = async (memberId: string) => {
    if (isSandboxActive) {
      setSandboxMembers((prev) => prev.filter((m) => m.id !== memberId));
      return;
    }
    if (!onRemoveMember) return;
    const result = await onRemoveMember(memberId);
    if (result && typeof result === 'object' && 'ok' in result && !result.ok) {
      setInviteFeedback({
        ok: false,
        message: result.error || 'Member removal was rejected by the server.',
      });
    }
  };

  const handlePatchBackendPolicies = async (
    patch: Record<string, unknown>,
    clientPatch?: Parameters<WorkspaceTeamPlanViewProps['onUpdatePolicies']>[0]
  ) => {
    if (isSandboxActive) {
      setSandboxPolicies((prev) => ({
        ...prev,
        ...(typeof patch.allowOpenSessions === 'boolean' ? { allowOpenSessions: patch.allowOpenSessions } : {}),
        ...(typeof patch.ssoEnabled === 'boolean' ? { ssoEnabled: patch.ssoEnabled } : {}),
        ...(typeof patch.domainCaptureEnabled === 'boolean' ? { domainCaptureEnabled: patch.domainCaptureEnabled } : {}),
        ...(typeof patch.scimEnabled === 'boolean' ? { scimEnabled: patch.scimEnabled } : {}),
        ...(typeof patch.requireTwoFactorForAdmins === 'boolean'
          ? { requireTwoFactorForAdmins: patch.requireTwoFactorForAdmins }
          : {}),
      }));
      return;
    }
    if (clientPatch) onUpdatePolicies(clientPatch);
    try {
      const resp = await authorizedFetch('/api/workspace/policies', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-Velum-Actor': actorLabel,
        },
        body: JSON.stringify(patch),
      });
      const payload = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        code?: string;
        error?: string;
        governance?: WorkspaceGovernancePublic;
      };
      if (resp.status === 403 && payload.code === '2FA_REQUIRED') {
        promptTwoFactorElevation(() => handlePatchBackendPolicies(patch, clientPatch));
        return;
      }
      if (resp.ok && payload.governance) hydrateFromGov(payload.governance);
      else if (payload.error) setGovError(payload.error);
    } catch {
      // keep responsive UI state
    }
  };

  const handleVerifyDomain = async () => {
    setDomainFeedback(null);
    setGovError(null);
    if (!isAuthenticated) {
      setDomainFeedback('Sandbox preview: domain verification requires a signed-in Owner account.');
      return;
    }
    try {
      const resp = await authorizedFetch('/api/workspace/policies/verify-domain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain: domainInput }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        code?: string;
        governance?: WorkspaceGovernancePublic;
        error?: string;
      };
      if (resp.status === 403 && data.code === '2FA_REQUIRED') {
        promptTwoFactorElevation(handleVerifyDomain);
        return;
      }
      if (data.governance) hydrateFromGov(data.governance);
      if (resp.ok && data.governance) {
        onUpdatePolicies({ verifiedDomain: data.governance.policies.verifiedDomain });
        setDomainFeedback(`DNS TXT record verified for ${data.governance.policies.verifiedDomain}.`);
      } else if (data.error) {
        setDomainFeedback(data.error);
      }
    } catch {
      setDomainFeedback('Domain verification request failed.');
    }
  };

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageMembers || !newTeamName.trim()) return;
    const memberEmails = newTeamMembers
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (isSandboxActive) {
      setSandboxTeams((prev) => [
        ...prev,
        {
          id: `sb_team_${Date.now()}`,
          name: newTeamName.trim(),
          description: newTeamDesc.trim() || 'Local sandbox permission group.',
          memberEmails,
        },
      ]);
      setNewTeamName('');
      setNewTeamDesc('');
      setNewTeamMembers('');
      return;
    }
    const resp = await authorizedFetch('/api/workspace/teams', {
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
    if (isSandboxActive) {
      setSandboxTeams((prev) => prev.filter((t) => t.id !== teamId));
      return;
    }
    const resp = await authorizedFetch(`/api/workspace/teams/${encodeURIComponent(teamId)}`, {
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
    if (!isAuthenticated) {
      setTotpFeedback('Sandbox preview: TOTP 2FA enrollment requires signing in with Google.');
      return;
    }
    const resp = await authorizedFetch('/api/workspace/2fa/setup', {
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
    if (!isAuthenticated) {
      setTotpFeedback('Sandbox preview: TOTP verification requires signing in with Google.');
      return;
    }
    const resp = await authorizedFetch('/api/workspace/2fa/verify', {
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
    if (!isAuthenticated) return;
    const resp = await authorizedFetch('/api/workspace/2fa/disable', { method: 'POST' });
    const data = (await resp.json().catch(() => ({}))) as {
      ok?: boolean;
      code?: string;
      governance?: WorkspaceGovernancePublic;
    };
    if (resp.status === 403 && data.code === '2FA_REQUIRED') {
      promptTwoFactorElevation(handleDisableTwoFactor);
      return;
    }
    if (resp.ok && data.governance) {
      hydrateFromGov(data.governance);
      setTotpSetup(null);
      setTotpBackupCodes(null);
      setTwoFactorSessionToken(null);
      setTotpFeedback('Two-factor authentication disabled.');
    }
  };

  const handleCreateApiToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      setGovError(null);
      setInviteFeedback({ ok: true, message: 'Sandbox preview: API token generation requires signing in with Google.' });
      return;
    }
    const submitToken = async () => {
      const resp = await authorizedFetch('/api/workspace/tokens', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: tokenName.trim() || 'Workspace API Token', scope: tokenScope }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        code?: string;
        plainToken?: string;
        governance?: WorkspaceGovernancePublic;
        error?: string;
      };
      if (resp.status === 403 && data.code === '2FA_REQUIRED') {
        promptTwoFactorElevation(submitToken);
        return;
      }
      if (resp.ok && data.ok && data.governance) {
        hydrateFromGov(data.governance);
        setRevealedPlainToken(data.plainToken || null);
        setTokenName('Automation Token');
      } else if (data.error) {
        setGovError(data.error);
      }
    };
    await submitToken();
  };

  const handleRevokeApiToken = async (tokenId: string) => {
    if (!isAuthenticated) return;
    const resp = await authorizedFetch(`/api/workspace/tokens/${encodeURIComponent(tokenId)}`, {
      method: 'DELETE',
    });
    const data = (await resp.json().catch(() => ({}))) as {
      ok?: boolean;
      code?: string;
      governance?: WorkspaceGovernancePublic;
    };
    if (resp.status === 403 && data.code === '2FA_REQUIRED') {
      promptTwoFactorElevation(() => handleRevokeApiToken(tokenId));
      return;
    }
    if (resp.ok && data.governance) hydrateFromGov(data.governance);
  };

  const handleCopyPlainToken = async () => {
    if (!revealedPlainToken) return;
    try {
      await navigator.clipboard.writeText(revealedPlainToken);
    } catch {
      // ignore clipboard errors
    }
    playTactileSound('copy');
    emitCalqueToast({ title: 'API token copied', kind: 'success' });
    setCopiedToken(true);
    window.setTimeout(() => setCopiedToken(false), 1800);
  };

  const handleCreateWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    setWebhookFeedback(null);
    if (!isAuthenticated) {
      setWebhookFeedback('Sandbox preview: outbound webhook registration requires signing in with Google.');
      return;
    }
    const submitHook = async () => {
      const resp = await authorizedFetch('/api/workspace/webhooks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: webhookName.trim(),
          url: webhookUrl.trim(),
          events: ['board.updated', 'share.created', 'member.invited', 'comment.added'],
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        code?: string;
        signingSecret?: string;
        webhook?: { name?: string };
        governance?: WorkspaceGovernancePublic;
        error?: string;
      };
      if (resp.status === 403 && data.code === '2FA_REQUIRED') {
        promptTwoFactorElevation(submitHook);
        return;
      }
      if (resp.ok && data.ok && data.governance) {
        hydrateFromGov(data.governance);
        if (data.signingSecret) {
          setRevealedWebhookSecret({
            name: data.webhook?.name || webhookName.trim() || 'Webhook',
            secret: data.signingSecret,
          });
        }
        setWebhookName('');
        setWebhookUrl('');
        setWebhookFeedback('Webhook registered and HMAC-SHA256 signing secret provisioned.');
      } else {
        setWebhookFeedback(data.error || 'Webhook registration rejected.');
      }
    };
    await submitHook();
  };

  const handleRotateWebhookSecret = async (id: string, name: string) => {
    if (!isAuthenticated) return;
    const resp = await authorizedFetch(`/api/workspace/webhooks/${encodeURIComponent(id)}/rotate-secret`, {
      method: 'POST',
    });
    const data = (await resp.json().catch(() => ({}))) as {
      ok?: boolean;
      code?: string;
      signingSecret?: string;
      governance?: WorkspaceGovernancePublic;
      error?: string;
    };
    if (resp.status === 403 && data.code === '2FA_REQUIRED') {
      promptTwoFactorElevation(() => handleRotateWebhookSecret(id, name));
      return;
    }
    if (resp.ok && data.governance) {
      hydrateFromGov(data.governance);
      if (data.signingSecret) {
        setRevealedWebhookSecret({ name, secret: data.signingSecret });
      }
      setWebhookFeedback(`Rotated HMAC signing secret for ${name}.`);
    } else if (data.error) {
      setWebhookFeedback(data.error);
    }
  };

  const handleCopyWebhookSecret = async () => {
    if (!revealedWebhookSecret) return;
    try {
      await navigator.clipboard.writeText(revealedWebhookSecret.secret);
    } catch {
      // ignore
    }
    playTactileSound('copy');
    emitCalqueToast({ title: 'Webhook signing secret copied', kind: 'success' });
    setCopiedWebhookSecret(true);
    window.setTimeout(() => setCopiedWebhookSecret(false), 1800);
  };

  const handleTestWebhook = async (id: string) => {
    if (!isAuthenticated) return;
    const resp = await authorizedFetch(`/api/workspace/webhooks/${encodeURIComponent(id)}/test`, {
      method: 'POST',
    });
    const data = (await resp.json().catch(() => ({}))) as {
      ok?: boolean;
      governance?: WorkspaceGovernancePublic;
    };
    if (resp.ok && data.governance) hydrateFromGov(data.governance);
  };

  const handleDeleteWebhook = async (id: string) => {
    if (!isAuthenticated) return;
    const resp = await authorizedFetch(`/api/workspace/webhooks/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    const data = (await resp.json().catch(() => ({}))) as {
      ok?: boolean;
      code?: string;
      governance?: WorkspaceGovernancePublic;
    };
    if (resp.status === 403 && data.code === '2FA_REQUIRED') {
      promptTwoFactorElevation(() => handleDeleteWebhook(id));
      return;
    }
    if (resp.ok && data.governance) hydrateFromGov(data.governance);
  };

  const handleSaveAiPolicy = async (opts?: { clearKey?: boolean; patch?: Record<string, unknown> }) => {
    if (!canManageSecurity) {
      setAiFeedback(`Access denied: "${effectiveRole}" role cannot modify AI security policies.`);
      return;
    }
    setAiFeedback(null);
    if (!isAuthenticated) {
      setAiFeedback('Sandbox preview: AI policy & BYOK updates require signing in with Google.');
      return;
    }
    const body = {
      aiEnabled: gov?.aiConfig.aiEnabled ?? true,
      allowExternalProviders: gov?.aiConfig.allowExternalProviders ?? true,
      trainingOptOut: gov?.aiConfig.trainingOptOut ?? true,
      provider: aiProvider,
      model: aiModel.trim() || 'gemini-4-hydrogen',
      customBaseUrl: aiBaseUrl.trim(),
      customApiKey: opts?.clearKey ? undefined : aiNewKey.trim() || undefined,
      clearApiKey: Boolean(opts?.clearKey),
      ...(opts?.patch || {}),
    };
    const resp = await authorizedFetch('/api/workspace/ai-config', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = (await resp.json().catch(() => ({}))) as {
      ok?: boolean;
      code?: string;
      governance?: WorkspaceGovernancePublic;
      error?: string;
    };
    if (resp.status === 403 && data.code === '2FA_REQUIRED') {
      promptTwoFactorElevation(() => handleSaveAiPolicy(opts));
      return;
    }
    if (resp.ok && data.ok && data.governance) {
      hydrateFromGov(data.governance);
      setAiNewKey('');
      setAiFeedback(opts?.clearKey ? 'BYOK key cleared.' : 'Workspace AI policy & BYOK settings saved.');
    } else {
      setAiFeedback(data.error || 'Failed to save AI policy.');
    }
  };

  const effectiveAllowOpen = isSandboxActive
    ? sandboxPolicies.allowOpenSessions
    : gov
      ? gov.policies.allowOpenSessions
      : policies.allowOpenSessions !== false;
  const effectiveSsoEnabled = isSandboxActive
    ? sandboxPolicies.ssoEnabled
    : gov
      ? gov.policies.ssoEnabled
      : policies.ssoEnabled;
  const effectiveDomainCapture = isSandboxActive
    ? sandboxPolicies.domainCaptureEnabled
    : gov
      ? gov.policies.domainCaptureEnabled
      : policies.domainCaptureEnabled;
  const activePlan = isSandboxActive ? sandboxPlan : workspacePlan;
  const visibleMembers = isSandboxActive ? sandboxMembers : members;
  const visibleTeams = isSandboxActive ? sandboxTeams : gov?.teams || [];

  return (
    <div className="space-y-7">
      {/* Header & Workspace Summary */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[var(--velum-border)]">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-[0.07em] text-[var(--velum-ink-muted)] mb-1">
            Workspace Governance
          </div>
          <h1 className="font-display text-[28px] sm:text-[32px] font-medium tracking-[-0.03em] leading-[1.1] text-[var(--velum-ink)]">
            Team, Plan &amp; Enterprise Security
          </h1>
          <p className="text-[13px] text-[var(--velum-ink-secondary)] mt-1.5">
            Manage plan tiers, teams, RBAC, SSO/SCIM policies, TOTP 2FA, scoped API tokens, webhooks, BYOK AI, and audit logs.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--velum-ink-secondary)] font-mono-tabular">
          {isAuthenticated && onSelectActiveMember && (
            <label className="inline-flex items-center gap-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] px-3 py-1.5">
              <span className="text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                Acting As
              </span>
              <select
                aria-label="Active workspace role profile"
                value={activeMemberId}
                onChange={(e) => onSelectActiveMember(e.target.value)}
                className="bg-transparent font-sans text-xs font-semibold text-[var(--velum-ink)] outline-none cursor-pointer"
              >
                <option value="owner_local">Workspace Owner (Owner)</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.role})
                  </option>
                ))}
              </select>
            </label>
          )}
          <span className="inline-flex items-center gap-2 whitespace-nowrap shrink-0">
            <span>{totalBoardsCount} boards</span>
            <span>·</span>
            <span>{sharedBoardsCount} shared links</span>
            <span>·</span>
            <span>{canExploreGovernance ? `${visibleMembers.length + 1} ${isSandboxActive ? 'sandbox seats' : 'seats'}` : '1 local seat'}</span>
          </span>
        </div>
      </div>

      {!isAuthenticated ? (
        isSandboxActive ? (
          <div
            data-testid="team-plan-sandbox-banner"
            className="rounded-[10px] border border-[var(--velum-accent-brand)]/35 bg-[var(--velum-accent-soft)] px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
          >
            <div className="min-w-0">
              <div className="text-[13.5px] font-semibold text-[var(--velum-ink)]">
                Guest Multi-User RBAC Sandbox Active (Local Preview Only)
              </div>
              <p className="text-xs text-[var(--velum-ink-secondary)] mt-1">
                Try switching between synthetic roles below to see real RBAC permission gating. Zero real accounts, personal emails, or server mutations are used.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <label className="inline-flex items-center gap-2 rounded-[8px] border border-[var(--velum-accent-brand)]/30 bg-[var(--velum-surface)] px-3 py-1.5 text-xs">
                <span className="font-mono text-[11px] uppercase tracking-[0.05em] text-[var(--velum-accent-brand)]">
                  Sandbox Role
                </span>
                <select
                  data-testid="team-plan-sandbox-role-select"
                  aria-label="Sandbox preview role"
                  value={sandboxRole}
                  onChange={(e) => setSandboxRole(e.target.value as WorkspaceMember['role'])}
                  className="bg-transparent font-sans text-xs font-semibold text-[var(--velum-ink)] outline-none cursor-pointer"
                >
                  <option value="Owner">Guest Owner (Owner)</option>
                  <option value="Editor">Sandbox Editor (Editor)</option>
                  <option value="Viewer">Sandbox Viewer (Viewer)</option>
                </select>
              </label>
              <button
                type="button"
                data-testid="team-plan-sandbox-exit"
                onClick={() => handleToggleSandbox(false)}
                className="calque-btn-secondary !h-9 !px-3.5"
              >
                Exit Sandbox
              </button>
            </div>
          </div>
        ) : (
          <div
            data-testid="team-plan-auth-gate"
            className="rounded-[10px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="min-w-0">
              <div className="text-[13.5px] font-semibold text-[var(--velum-ink)]">
                Sign in to manage team seats, billing &amp; enterprise policies
              </div>
              <p className="text-xs text-[var(--velum-ink-secondary)] mt-1">
                You are viewing a read-only preview in a local browser session. Sign in with Google to invite teammates, assign Admin/Editor/Viewer roles, change workspace plans, or configure SSO, 2FA, and API tokens.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0 self-start sm:self-center">
              <button
                type="button"
                data-testid="team-plan-sandbox-toggle"
                onClick={() => handleToggleSandbox(true)}
                className="calque-btn-secondary !h-9 !px-3.5 whitespace-nowrap"
              >
                Try Team RBAC Sandbox
              </button>
              <button
                type="button"
                data-testid="team-plan-signin-btn"
                onClick={() => void onSignInGoogle()}
                className="calque-btn-primary whitespace-nowrap"
              >
                Sign in with Google
              </button>
            </div>
          </div>
        )
      ) : (
        !canManageMembers && (
          <div
            role="alert"
            className="rounded-[10px] border border-amber-500/40 bg-[var(--velum-brass-soft)] px-4 py-3 text-xs text-[var(--velum-brass)] font-medium"
          >
            Acting with <strong>{activeMemberRole}</strong> permissions. Member invitations, role changes, security policies, and API token controls require <strong>Admin</strong> or <strong>Owner</strong> access.
          </div>
        )
      )}

      {isSandboxActive && !canManageMembers && (
        <div
          role="alert"
          data-testid="team-plan-sandbox-rbac-alert"
          className="rounded-[10px] border border-amber-500/40 bg-[var(--velum-brass-soft)] px-4 py-3 text-xs text-[var(--velum-brass)] font-medium"
        >
          Sandbox acting as <strong>{sandboxRole}</strong>. Member invitations, role edits, plan changes, teams, and security toggles are locked—switch to <strong>Guest Owner</strong> above to unlock them locally.
        </div>
      )}

      {govError && isAuthenticated && (
        <div className="rounded-[10px] border border-[var(--velum-danger)]/40 bg-[var(--velum-danger-soft)] px-4 py-3 text-xs text-[var(--velum-danger)]">
          {govError}
        </div>
      )}

      {/* Plan Tier Selector */}
      <section aria-label="Workspace Plan Tier" className="space-y-3.5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
            {isAuthenticated
              ? 'Active Workspace Plan'
              : isSandboxActive
                ? 'Workspace Plans (Local Sandbox)'
                : 'Workspace Plans (Read-only Preview)'}
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {PLAN_TIERS.map((tier) => {
            const active = activePlan === tier.id;
            return (
              <div
                key={tier.id}
                className={`rounded-[10px] p-6 flex flex-col justify-between transition-all bg-[var(--velum-surface)] ${
                  active
                    ? 'border-2 border-[var(--velum-accent-brand)]'
                    : 'border border-[var(--velum-border)]'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="font-display text-lg font-semibold tracking-[-0.02em] text-[var(--velum-ink)] block">
                        {tier.name}
                      </span>
                      {active && (
                        <span className="inline-block mt-1 text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--velum-accent-brand)]">
                          Current plan
                        </span>
                      )}
                    </div>
                    <span className="font-mono-tabular text-xs font-semibold text-[var(--velum-ink)] whitespace-nowrap shrink-0 pt-1">
                      {tier.price}
                    </span>
                  </div>
                  <p className="text-[13px] text-[var(--velum-ink-secondary)] mt-2.5 leading-relaxed">
                    {tier.summary}
                  </p>
                  <div className="text-[11px] font-mono-tabular text-[var(--velum-ink-muted)] mt-3">
                    {tier.limits}
                  </div>
                </div>
                <div className="mt-5 pt-4 border-t border-[var(--velum-border)]">
                  <VelumButton
                    variant="secondary"
                    size="sm"
                    disabled={active || !canManageMembers}
                    onClick={() => {
                      if (!canManageMembers) return;
                      if (isSandboxActive) setSandboxPlan(tier.id);
                      else onChangeWorkspacePlan(tier.id);
                    }}
                    className={`w-full ${
                      active
                        ? 'disabled:!opacity-100 !border-[var(--velum-accent-brand)] !bg-[var(--velum-accent-soft)] !text-[var(--velum-accent-brand)] !cursor-default'
                        : ''
                    }`}
                  >
                    {active ? (
                      <>
                        <IconCheck size={13} />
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
        className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] overflow-hidden"
      >
        <div className="px-6 py-5 border-b border-[var(--velum-border)] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-[15px] font-semibold text-[var(--velum-ink)]">
              <IconUsers size={15} />
              <span>Workspace Members &amp; Roles</span>
            </div>
            <p className="text-[12px] text-[var(--velum-ink-secondary)] mt-0.5">
              Invite teammates as Admin, Editor, or Viewer. Guests on 24h Open Sessions join free without a seat.
            </p>
          </div>
          <form onSubmit={(e) => void handleInviteSubmit(e)} className="flex flex-wrap items-center gap-2">
            <input
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              disabled={!canManageMembers || inviting}
              placeholder="teammate@company.com"
              aria-label="Teammate email"
              className="h-9 px-3 rounded-[8px] bg-[var(--velum-canvas-bg)] border border-[var(--velum-border)] text-xs text-[var(--velum-ink)] outline-none focus:border-[var(--velum-border-strong)] focus:ring-2 focus:ring-[var(--velum-accent-ring)] min-w-[200px] disabled:opacity-50"
            />
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as WorkspaceMember['role'])}
              disabled={!canManageMembers || inviting}
              aria-label="Invite role"
              className="h-9 px-2.5 rounded-[8px] bg-[var(--velum-canvas-bg)] border border-[var(--velum-border)] text-xs text-[var(--velum-ink)] outline-none cursor-pointer focus:border-[var(--velum-border-strong)] disabled:opacity-50"
            >
              <option value="Editor">Editor</option>
              <option value="Admin">Admin</option>
              <option value="Viewer">Viewer</option>
            </select>
            <button
              type="submit"
              disabled={!canManageMembers || inviting}
              className="calque-btn-primary !h-9 !px-3.5 disabled:opacity-45 disabled:pointer-events-none"
            >
              <IconUserPlus size={13} />
              {inviting ? 'Inviting…' : 'Invite'}
            </button>
          </form>
        </div>

        {inviteFeedback && (
          <div
            role={inviteFeedback.ok ? 'status' : 'alert'}
            className={`px-6 py-2.5 text-xs font-medium border-b border-[var(--velum-border)] ${
              inviteFeedback.ok
                ? 'bg-[var(--velum-pine)]/15 text-[var(--velum-pine)]'
                : 'bg-[var(--velum-danger-soft)] text-[var(--velum-danger)]'
            }`}
          >
            {inviteFeedback.message}
          </div>
        )}

        <div className="overflow-x-auto velum-thin-scroll">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)] font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                <th className="py-3 px-6 font-medium">Member</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium">Role</th>
                <th className="py-3 px-6 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-[var(--velum-border)]">
                <td className="py-3.5 px-6">
                  <div className="font-semibold text-[var(--velum-ink)]">
                    {user?.displayName || (isSandboxActive ? 'Guest Owner' : 'Local Personal Workspace')}
                  </div>
                  <div className="text-[11px] text-[var(--velum-ink-muted)]">
                    {isSandboxActive ? 'owner@sandbox.local' : actorLabel}
                  </div>
                </td>
                <td className="py-3.5 px-4 font-mono-tabular text-[11px] font-semibold text-[var(--velum-pine)]">
                  Active
                </td>
                <td className="py-3.5 px-4 font-medium text-[var(--velum-ink-secondary)]">Owner</td>
                <td className="py-3.5 px-6 text-right text-[11px] text-[var(--velum-ink-muted)]">
                  —
                </td>
              </tr>
              {!canExploreGovernance ? (
                <tr>
                  <td colSpan={4} className="py-5 px-6 text-center text-xs text-[var(--velum-ink-muted)]">
                    Sign in with Google or try the Team RBAC Sandbox above to explore Admin, Editor, and Viewer roles.
                  </td>
                </tr>
              ) : (
                visibleMembers.map((member) => (
                  <tr
                    key={member.id}
                    className="border-b border-[var(--velum-border)] last:border-b-0"
                  >
                    <td className="py-3.5 px-6">
                      <div className="font-semibold text-[var(--velum-ink)]">{member.name}</div>
                      <div className="text-[11px] text-[var(--velum-ink-muted)]">{member.email}</div>
                    </td>
                    <td className="py-3.5 px-4 font-mono-tabular text-[11px] text-[var(--velum-ink-secondary)]">
                      {member.status}
                    </td>
                    <td className="py-3.5 px-4">
                      <select
                        value={member.role}
                        disabled={!canManageMembers}
                        aria-label={`Role for ${member.email}`}
                        onChange={(e) =>
                          void handleRoleChange(member.id, e.target.value as WorkspaceMember['role'])
                        }
                        className="h-8 px-2.5 rounded-[8px] bg-[var(--velum-canvas-bg)] border border-[var(--velum-border)] text-xs text-[var(--velum-ink)] cursor-pointer focus:border-[var(--velum-border-strong)] disabled:opacity-50"
                      >
                        <option value="Admin">Admin</option>
                        <option value="Editor">Editor</option>
                        <option value="Viewer">Viewer</option>
                      </select>
                    </td>
                    <td className="py-3.5 px-6 text-right">
                      {onRemoveMember && (
                        <button
                          type="button"
                          disabled={!canManageMembers}
                          onClick={() => void handleRemoveMemberClick(member.id)}
                          aria-label={`Remove ${member.email}`}
                          className="inline-flex items-center gap-1 text-[11px] text-[var(--velum-ink-muted)] hover:text-[var(--velum-danger)] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          <IconTrash size={12} />
                          Remove
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Teams & User Groups */}
      <section
        aria-label="Workspace Teams"
        className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-6 space-y-4"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold text-[var(--velum-ink)]">
              Teams &amp; Permission Groups
            </h2>
            <p className="text-[12px] text-[var(--velum-ink-secondary)] mt-0.5">
              Organize workspace members into teams for board access, team libraries, and shared templates.
            </p>
          </div>
          <form onSubmit={handleCreateTeam} className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={newTeamName}
              onChange={(e) => setNewTeamName(e.target.value)}
              disabled={!canManageMembers}
              placeholder="Team name (e.g., Platform)"
              aria-label="Team name"
              className="h-9 px-3 rounded-[8px] bg-[var(--velum-canvas-bg)] border border-[var(--velum-border)] text-xs text-[var(--velum-ink)] outline-none focus:border-[var(--velum-border-strong)] disabled:opacity-50"
            />
            <input
              type="text"
              value={newTeamDesc}
              onChange={(e) => setNewTeamDesc(e.target.value)}
              disabled={!canManageMembers}
              placeholder="Description"
              aria-label="Team description"
              className="h-9 px-3 rounded-[8px] bg-[var(--velum-canvas-bg)] border border-[var(--velum-border)] text-xs text-[var(--velum-ink)] outline-none focus:border-[var(--velum-border-strong)] disabled:opacity-50"
            />
            <input
              type="text"
              value={newTeamMembers}
              onChange={(e) => setNewTeamMembers(e.target.value)}
              disabled={!canManageMembers}
              placeholder="emails (comma-separated)"
              aria-label="Team member emails"
              className="h-9 px-3 rounded-[8px] bg-[var(--velum-canvas-bg)] border border-[var(--velum-border)] text-xs text-[var(--velum-ink)] outline-none focus:border-[var(--velum-border-strong)] disabled:opacity-50"
            />
            <VelumButton type="submit" variant="secondary" size="sm" disabled={!canManageMembers}>
              Create Team
            </VelumButton>
          </form>
        </div>

        {!canExploreGovernance ? (
          <div className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] p-4 text-xs text-[var(--velum-ink-muted)]">
            Sign in with Google or enable the Team RBAC Sandbox above to configure permission groups.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {visibleTeams.map((team) => (
              <div
                key={team.id}
                className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] p-4 flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold text-[var(--velum-ink)]">{team.name}</div>
                  <p className="text-[11.5px] text-[var(--velum-ink-secondary)] mt-0.5">{team.description}</p>
                  <div className="text-[11px] font-mono-tabular text-[var(--velum-ink-muted)] mt-1.5">
                    {team.memberEmails.length > 0 ? team.memberEmails.join(', ') : 'No members assigned'}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!canManageMembers}
                  onClick={() => void handleDeleteTeam(team.id)}
                  aria-label={`Delete team ${team.name}`}
                  className="text-[11px] text-[var(--velum-ink-muted)] hover:text-[var(--velum-danger)] cursor-pointer shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Enterprise Security Policies + 2FA TOTP */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-6 space-y-4">
          <div className="flex items-center gap-2 text-[15px] font-semibold text-[var(--velum-ink)]">
            <IconShield size={15} />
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
              checked: isSandboxActive ? sandboxPolicies.scimEnabled : gov?.policies.scimEnabled ?? false,
              onToggle: () =>
                void handlePatchBackendPolicies({
                  scimEnabled: !(isSandboxActive ? sandboxPolicies.scimEnabled : gov?.policies.scimEnabled ?? false),
                }),
            },
            {
              key: 'requireTwoFactorForAdmins',
              label: 'Require TOTP 2FA for Admins',
              desc: 'Enforce two-factor authenticator verification for Admin and Owner actions.',
              checked: isSandboxActive
                ? sandboxPolicies.requireTwoFactorForAdmins
                : gov?.policies.requireTwoFactorForAdmins ?? false,
              onToggle: () =>
                void handlePatchBackendPolicies({
                  requireTwoFactorForAdmins: !(isSandboxActive
                    ? sandboxPolicies.requireTwoFactorForAdmins
                    : gov?.policies.requireTwoFactorForAdmins ?? false),
                }),
            },
          ].map((item) => (
            <div
              key={item.key}
              className="flex items-start justify-between gap-3 pt-3.5 border-t border-[var(--velum-border)] first:border-t-0 first:pt-0"
            >
              <div>
                <div className="text-[12.5px] font-semibold text-[var(--velum-ink)]">{item.label}</div>
                <p className="text-[11.5px] text-[var(--velum-ink-secondary)] mt-0.5">{item.desc}</p>
              </div>
              <CalqueSwitch
                checked={item.checked}
                onChange={() => item.onToggle()}
                ariaLabel={item.label}
                disabled={!canManageSecurity}
                size="sm"
              />
            </div>
          ))}

          {/* SSO Provider + Domain Verify + Retention */}
          <div className="pt-4 border-t border-[var(--velum-border)] space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="text-[11px] text-[var(--velum-ink-muted)] space-y-1">
                <span className="font-mono uppercase tracking-[0.06em]">SSO Protocol</span>
                <select
                  aria-label="SSO protocol"
                  disabled={!canManageSecurity}
                  value={gov?.policies.ssoProvider || 'google'}
                  onChange={(e) => void handlePatchBackendPolicies({ ssoProvider: e.target.value })}
                  className="w-full h-9 px-2.5 rounded-[8px] bg-[var(--velum-canvas-bg)] border border-[var(--velum-border)] text-xs text-[var(--velum-ink)] focus:border-[var(--velum-border-strong)] outline-none disabled:opacity-50"
                >
                  <option value="google">Google Workspace</option>
                  <option value="saml">SAML 2.0</option>
                  <option value="oidc">OIDC</option>
                </select>
              </label>
              <label className="text-[11px] text-[var(--velum-ink-muted)] space-y-1">
                <span className="font-mono uppercase tracking-[0.06em]">Retention Policy</span>
                <select
                  aria-label="Audit retention policy"
                  disabled={!canManageSecurity}
                  value={gov?.policies.retentionDays ?? 90}
                  onChange={(e) =>
                    void handlePatchBackendPolicies({ retentionDays: Number(e.target.value) })
                  }
                  className="w-full h-9 px-2.5 rounded-[8px] bg-[var(--velum-canvas-bg)] border border-[var(--velum-border)] text-xs text-[var(--velum-ink)] focus:border-[var(--velum-border-strong)] outline-none disabled:opacity-50"
                >
                  <option value={30}>30 Days</option>
                  <option value={90}>90 Days</option>
                  <option value={365}>365 Days</option>
                  <option value={0}>Unlimited</option>
                </select>
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                disabled={!canManageSecurity}
                value={ssoIssuerInput}
                onChange={(e) => setSsoIssuerInput(e.target.value)}
                onBlur={() => void handlePatchBackendPolicies({ ssoIssuer: ssoIssuerInput })}
                placeholder="SSO Entity ID / Issuer"
                aria-label="SSO Issuer"
                className="h-9 px-3 rounded-[8px] bg-[var(--velum-canvas-bg)] border border-[var(--velum-border)] text-xs text-[var(--velum-ink)] focus:border-[var(--velum-border-strong)] outline-none disabled:opacity-50"
              />
              <input
                type="text"
                disabled={!canManageSecurity}
                value={ssoEntryInput}
                onChange={(e) => setSsoEntryInput(e.target.value)}
                onBlur={() => void handlePatchBackendPolicies({ ssoEntryPoint: ssoEntryInput })}
                placeholder="SSO IdP Entry URL"
                aria-label="SSO Entry Point"
                className="h-9 px-3 rounded-[8px] bg-[var(--velum-canvas-bg)] border border-[var(--velum-border)] text-xs text-[var(--velum-ink)] focus:border-[var(--velum-border-strong)] outline-none disabled:opacity-50"
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                disabled={!canManageSecurity}
                value={domainInput}
                onChange={(e) => setDomainInput(e.target.value)}
                placeholder="company.com"
                aria-label="Verified company domain"
                className="flex-1 h-9 px-3 rounded-[8px] bg-[var(--velum-canvas-bg)] border border-[var(--velum-border)] text-xs text-[var(--velum-ink)] focus:border-[var(--velum-border-strong)] outline-none disabled:opacity-50"
              />
              <VelumButton variant="secondary" size="xs" disabled={!canManageSecurity} onClick={() => void handleVerifyDomain()}>
                {gov?.policies.domainVerified ? 'Domain Verified ✓' : 'Verify DNS TXT'}
              </VelumButton>
            </div>
            {gov?.policies.domainVerificationToken && (
              <div className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] p-3 space-y-1">
                <div className="text-[11px] font-semibold text-[var(--velum-ink)]">
                  Required DNS TXT Record (checked via live DNS lookup)
                </div>
                <div className="text-[11px] font-mono-tabular text-[var(--velum-ink-secondary)] break-all">
                  Host: <strong>_velum-verification.{(domainInput || gov.policies.verifiedDomain || 'company.com').trim()}</strong>
                </div>
                <div className="text-[11px] font-mono-tabular text-[var(--velum-ink-secondary)] break-all">
                  Value: <strong>{gov.policies.domainVerificationToken}</strong>
                </div>
                {gov.policies.lastDnsStatus && (
                  <div className="text-[11px] font-mono-tabular text-[var(--velum-ink-muted)]">
                    Last check: {gov.policies.lastDnsStatus}
                    {gov.policies.lastDnsCheckAt
                      ? ` · ${new Date(gov.policies.lastDnsCheckAt).toLocaleTimeString()}`
                      : ''}
                  </div>
                )}
              </div>
            )}
            {domainFeedback && (
              <div className="text-[11.5px] font-medium text-[var(--velum-ink)] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] rounded-[8px] px-3 py-2">
                {domainFeedback}
              </div>
            )}
          </div>
        </section>

        {/* Real RFC-6238 Two-Factor Authentication (TOTP) */}
        <section
          aria-label="Two-Factor Authentication"
          className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[15px] font-semibold text-[var(--velum-ink)]">
              <IconShield size={15} />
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

          <p className="text-[12.5px] text-[var(--velum-ink-secondary)] leading-relaxed">
            Enroll any RFC-6238 authenticator app (1Password, Google Authenticator, Authy) and receive 6 single-use SHA-256 hashed backup recovery codes.
          </p>

          {gov?.twoFactor.enabled ? (
            <div className="rounded-[10px] border border-[var(--velum-pine)]/40 bg-[var(--velum-pine)]/10 p-4 space-y-2">
              <div className="text-xs font-semibold text-[var(--velum-ink)]">
                TOTP active · {gov.twoFactor.backupCodesRemaining} backup codes remaining
              </div>
              {gov.twoFactor.verifiedAt && (
                <div className="text-[11px] font-mono-tabular text-[var(--velum-ink-secondary)]">
                  Verified: {gov.twoFactor.verifiedAt}
                </div>
              )}
              <VelumButton variant="danger" size="xs" onClick={() => void handleDisableTwoFactor()}>
                Disable 2FA
              </VelumButton>
            </div>
          ) : totpSetup ? (
            <form onSubmit={handleVerifyTwoFactor} className="space-y-3 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] p-4">
              <div className="text-[11.5px] font-semibold text-[var(--velum-ink)]">
                1. Add secret key to your authenticator app:
              </div>
              <div className="font-mono-tabular text-xs font-bold tracking-wider text-[var(--velum-ink)] break-all">
                {totpSetup.secret}
              </div>
              <div className="text-[11px] font-mono-tabular text-[var(--velum-ink-muted)] break-all">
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
                  className="w-36 h-9 px-3 rounded-[8px] bg-[var(--velum-canvas-bg)] border border-[var(--velum-border)] font-mono-tabular text-xs text-[var(--velum-ink)] focus:border-[var(--velum-border-strong)] outline-none"
                />
                <VelumButton type="submit" variant="secondary" size="xs">
                  Verify &amp; Enable
                </VelumButton>
              </div>
            </form>
          ) : (
            <VelumButton variant="secondary" size="sm" disabled={!canManageSecurity} onClick={() => void handleBeginTwoFactor()}>
              Set up 2FA Authenticator
            </VelumButton>
          )}

          {totpBackupCodes && totpBackupCodes.length > 0 && (
            <div className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-brass-soft)] p-4 space-y-2">
              <div className="text-xs font-semibold text-[var(--velum-ink)]">
                Save your 6 single-use backup codes (shown once):
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 font-mono-tabular text-[11px] font-bold">
                {totpBackupCodes.map((c) => (
                  <div key={c} className="px-2 py-1 rounded-[6px] bg-[var(--velum-surface)] border border-[var(--velum-border)] text-center text-[var(--velum-ink)]">
                    {c}
                  </div>
                ))}
              </div>
            </div>
          )}

          {totpFeedback && (
            <div className="text-xs font-medium text-[var(--velum-ink)]">{totpFeedback}</div>
          )}
        </section>
      </div>

      {/* Scoped API Tokens + Outbound SSRF-Safe Webhooks */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-6 space-y-4">
          <div className="flex items-center gap-2 text-[15px] font-semibold text-[var(--velum-ink)]">
            <IconKey size={15} />
            <span>REST &amp; MCP API Tokens</span>
          </div>
          <p className="text-[12.5px] text-[var(--velum-ink-secondary)] leading-relaxed">
            Tokens are SHA-256 hashed at rest. Authenticate Bearer requests to <code className="font-mono-tabular">GET /api/v1/boards</code> or <code className="font-mono-tabular">POST /api/mcp</code>.
          </p>

          <form onSubmit={handleCreateApiToken} className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              disabled={!canManageTokens}
              value={tokenName}
              onChange={(e) => setTokenName(e.target.value)}
              placeholder="Token label"
              aria-label="New API token name"
              className="flex-1 min-w-[140px] h-9 px-3 rounded-[8px] bg-[var(--velum-canvas-bg)] border border-[var(--velum-border)] text-xs text-[var(--velum-ink)] focus:border-[var(--velum-border-strong)] outline-none disabled:opacity-50"
            />
            <select
              aria-label="API token scope"
              disabled={!canManageTokens}
              value={tokenScope}
              onChange={(e) => setTokenScope(e.target.value as 'read' | 'read-write' | 'admin')}
              className="h-9 px-2.5 rounded-[8px] bg-[var(--velum-canvas-bg)] border border-[var(--velum-border)] text-xs text-[var(--velum-ink)] focus:border-[var(--velum-border-strong)] outline-none disabled:opacity-50"
            >
              <option value="read">read</option>
              <option value="read-write">read-write</option>
              <option value="admin">admin</option>
            </select>
            <VelumButton type="submit" variant="secondary" size="xs" disabled={!canManageTokens}>
              Generate Token
            </VelumButton>
          </form>

          {revealedPlainToken && (
            <div className="rounded-[10px] border border-[var(--velum-pine)] bg-[var(--velum-pine)]/10 p-3.5 space-y-1.5">
              <div className="text-[11px] font-semibold text-[var(--velum-ink)]">
                Copy secret token now — it will never be displayed again:
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={revealedPlainToken}
                  aria-label="Workspace API token"
                  className="flex-1 h-8 px-2.5 rounded-[8px] bg-[var(--velum-canvas-bg)] border border-[var(--velum-border)] font-mono-tabular text-xs text-[var(--velum-ink)]"
                />
                <VelumButton variant="secondary" size="xs" onClick={handleCopyPlainToken}>
                  {copiedToken ? <IconCheck size={12} /> : <IconCopy size={12} />}
                  {copiedToken ? 'Copied' : 'Copy'}
                </VelumButton>
              </div>
            </div>
          )}

          <div className="space-y-2 max-h-48 overflow-y-auto velum-thin-scroll">
            {!isAuthenticated ? (
              <div className="text-[11.5px] text-[var(--velum-ink-muted)]">
                Sign in with Google to view or generate scoped REST &amp; MCP tokens.
              </div>
            ) : (
              (gov?.apiTokens || []).map((tok) => (
                <div
                  key={tok.id}
                  className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[var(--velum-ink)] truncate">{tok.name}</div>
                    <div className="text-[11px] font-mono-tabular text-[var(--velum-ink-muted)]">
                      {tok.prefix} · scope:{tok.scope}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!canManageTokens}
                    onClick={() => void handleRevokeApiToken(tok.id)}
                    className="text-[11px] font-semibold text-[var(--velum-danger)] hover:underline cursor-pointer shrink-0 disabled:opacity-40"
                  >
                    Revoke
                  </button>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Outbound Webhooks */}
        <section className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-6 space-y-4">
          <div className="flex items-center gap-2 text-[15px] font-semibold text-[var(--velum-ink)]">
            <IconShield size={15} />
            <span>Outbound Webhooks (HMAC-SHA256 &amp; SSRF-Safe)</span>
          </div>
          <p className="text-[12.5px] text-[var(--velum-ink-secondary)] leading-relaxed">
            Dispatches signed <code className="font-mono-tabular">X-Velum-Signature-256</code> events on{' '}
            <code className="font-mono-tabular">board.updated</code>, <code className="font-mono-tabular">share.created</code>,{' '}
            <code className="font-mono-tabular">member.invited</code>, and <code className="font-mono-tabular">comment.added</code>.
          </p>

          <form onSubmit={handleCreateWebhook} className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              disabled={!canManageSecurity}
              value={webhookName}
              onChange={(e) => setWebhookName(e.target.value)}
              placeholder="Slack / CI Hook"
              aria-label="Webhook name"
              className="w-36 h-9 px-3 rounded-[8px] bg-[var(--velum-canvas-bg)] border border-[var(--velum-border)] text-xs text-[var(--velum-ink)] focus:border-[var(--velum-border-strong)] outline-none disabled:opacity-50"
            />
            <input
              type="url"
              disabled={!canManageSecurity}
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              placeholder="https://hooks.example.com/velum"
              aria-label="Webhook target URL"
              className="flex-1 min-w-[180px] h-9 px-3 rounded-[8px] bg-[var(--velum-canvas-bg)] border border-[var(--velum-border)] text-xs text-[var(--velum-ink)] focus:border-[var(--velum-border-strong)] outline-none disabled:opacity-50"
            />
            <VelumButton type="submit" variant="secondary" size="xs" disabled={!canManageSecurity}>
              Add Webhook
            </VelumButton>
          </form>

          {revealedWebhookSecret && (
            <div className="rounded-[10px] border border-[var(--velum-pine)] bg-[var(--velum-pine)]/10 p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[var(--velum-ink)]">
                <span>Signing secret for {revealedWebhookSecret.name} (shown once)</span>
                <button
                  type="button"
                  onClick={() => setRevealedWebhookSecret(null)}
                  className="text-[11px] underline cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={revealedWebhookSecret.secret}
                  aria-label="Webhook HMAC signing secret"
                  className="flex-1 h-8 px-2.5 rounded-[8px] bg-[var(--velum-canvas-bg)] border border-[var(--velum-border)] font-mono-tabular text-xs text-[var(--velum-ink)]"
                />
                <VelumButton variant="secondary" size="xs" onClick={handleCopyWebhookSecret}>
                  {copiedWebhookSecret ? <IconCheck size={12} /> : <IconCopy size={12} />}
                  {copiedWebhookSecret ? 'Copied' : 'Copy'}
                </VelumButton>
              </div>
            </div>
          )}

          {webhookFeedback && (
            <div className="text-xs font-medium text-[var(--velum-ink)]">{webhookFeedback}</div>
          )}

          <div className="space-y-2 max-h-48 overflow-y-auto velum-thin-scroll">
            {(gov?.webhooks || []).length === 0 ? (
              <div className="text-[11.5px] text-[var(--velum-ink-muted)]">
                No webhooks registered yet.
              </div>
            ) : (
              (gov?.webhooks || []).map((wh) => (
                <div
                  key={wh.id}
                  className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[var(--velum-ink)] truncate">
                      {wh.name}{' '}
                      {wh.secretHint && (
                        <span className="font-mono-tabular text-[11px] font-normal text-[var(--velum-ink-muted)]">
                          ({wh.secretHint})
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-mono-tabular text-[var(--velum-ink-muted)] truncate">
                      {wh.url} · {wh.lastDeliveryStatus || 'Ready'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleTestWebhook(wh.id)}
                      className="text-[11px] font-semibold text-[var(--velum-ink)] hover:underline cursor-pointer"
                    >
                      Test
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRotateWebhookSecret(wh.id, wh.name)}
                      className="text-[11px] font-medium text-[var(--velum-ink-secondary)] hover:underline cursor-pointer"
                    >
                      Rotate Secret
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

          {(gov?.webhookDeliveries || []).length > 0 && (
            <div className="pt-3 border-t border-[var(--velum-border)] space-y-2">
              <div className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                Recent HMAC Deliveries
              </div>
              <div className="space-y-1.5 max-h-36 overflow-y-auto velum-thin-scroll">
                {(gov?.webhookDeliveries || []).slice(0, 8).map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-[8px] bg-[var(--velum-surface-muted)] text-[11px] font-mono-tabular"
                  >
                    <span className="truncate text-[var(--velum-ink)]">
                      {d.event} · {d.webhookName}
                    </span>
                    <span
                      className={`shrink-0 font-semibold ${
                        d.ok ? 'text-[var(--velum-pine)]' : 'text-[var(--velum-danger)]'
                      }`}
                    >
                      {d.statusCode ? `HTTP ${d.statusCode}` : 'Failed'} · {d.durationMs}ms
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* BYOK AI Governance & Provider Policy */}
      <section
        aria-label="Workspace AI Policy and BYOK"
        className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-6 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold text-[var(--velum-ink)]">
              Workspace AI Policy &amp; BYOK Configuration
            </h2>
            <p className="text-[12px] text-[var(--velum-ink-secondary)] mt-0.5">
              Control external AI model routing, zero-training opt-out, and write-only Bring-Your-Own-Key secrets (never returned raw).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <CalqueCheckbox
              checked={gov?.aiConfig.aiEnabled ?? true}
              onChange={(next) => void handleSaveAiPolicy({ patch: { aiEnabled: next } })}
              label="AI Enabled"
            />
            <CalqueCheckbox
              checked={gov?.aiConfig.allowExternalProviders ?? true}
              onChange={(next) =>
                void handleSaveAiPolicy({ patch: { allowExternalProviders: next } })
              }
              label="Allow External Providers"
            />
            <CalqueCheckbox
              checked={gov?.aiConfig.trainingOptOut ?? true}
              onChange={(next) =>
                void handleSaveAiPolicy({ patch: { trainingOptOut: next } })
              }
              label="Opt Out of Training"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
          <select
            aria-label="AI Provider"
            value={aiProvider}
            onChange={(e) => setAiProvider(e.target.value as ExternalAiProvider)}
            className="h-9 px-3 rounded-[8px] bg-[var(--velum-canvas-bg)] border border-[var(--velum-border)] text-xs text-[var(--velum-ink)] focus:border-[var(--velum-border-strong)] outline-none"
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
            placeholder="Model (e.g. gemini-4-hydrogen)"
            aria-label="AI model name"
            className="h-9 px-3 rounded-[8px] bg-[var(--velum-canvas-bg)] border border-[var(--velum-border)] text-xs text-[var(--velum-ink)] focus:border-[var(--velum-border-strong)] outline-none"
          />
          <input
            type="url"
            value={aiBaseUrl}
            onChange={(e) => setAiBaseUrl(e.target.value)}
            placeholder="Optional custom gateway URL"
            aria-label="Custom AI gateway URL"
            className="h-9 px-3 rounded-[8px] bg-[var(--velum-canvas-bg)] border border-[var(--velum-border)] text-xs text-[var(--velum-ink)] focus:border-[var(--velum-border-strong)] outline-none"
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
            className="h-9 px-3 rounded-[8px] bg-[var(--velum-canvas-bg)] border border-[var(--velum-border)] text-xs text-[var(--velum-ink)] focus:border-[var(--velum-border-strong)] outline-none"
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
                disabled={!canManageSecurity}
                onClick={() => void handleSaveAiPolicy({ clearKey: true })}
              >
                Clear BYOK Key
              </VelumButton>
            )}
            <VelumButton variant="secondary" size="xs" disabled={!canManageSecurity} onClick={() => void handleSaveAiPolicy()}>
              Save AI Policy
            </VelumButton>
          </div>
        </div>
        {aiFeedback && <div className="text-xs font-medium text-[var(--velum-ink)]">{aiFeedback}</div>}
      </section>

      {/* Connected Apps, Slack / Teams, Google Workspace Interop & Observability */}
      <WorkspaceConnectorsPanel scenes={scenes} />

      {/* Audit Logs */}
      <section
        aria-label="Security Audit Log"
        className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-[var(--velum-border)] flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-[var(--velum-ink)]">Security Audit Log</h2>
          <span className="text-[11px] font-mono-tabular text-[var(--velum-ink-muted)]">
            {isAuthenticated ? `${gov?.auditLogs.length || 0} recent events` : 'Sign in required'}
          </span>
        </div>
        <div className="overflow-x-auto max-h-64 overflow-y-auto velum-thin-scroll">
          {!isAuthenticated ? (
            <div className="px-6 py-5 text-xs text-[var(--velum-ink-muted)]">
              Sign in with Google to inspect workspace security and governance audit logs.
            </div>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)] font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                  <th className="py-2.5 px-6 font-medium">Timestamp</th>
                  <th className="py-2.5 px-4 font-medium">Actor</th>
                  <th className="py-2.5 px-4 font-medium">Event</th>
                  <th className="py-2.5 px-6 font-medium">Detail</th>
                </tr>
              </thead>
              <tbody>
                {(gov?.auditLogs || []).slice(0, 25).map((entry) => (
                  <tr key={entry.id} className="border-b border-[var(--velum-border)] last:border-b-0">
                    <td className="py-2.5 px-6 font-mono-tabular text-[11px] text-[var(--velum-ink-muted)] whitespace-nowrap">
                      {new Date(entry.timestamp).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-[var(--velum-ink)]">{entry.actor}</td>
                    <td className="py-2.5 px-4 font-mono-tabular text-[11px] font-semibold text-[var(--velum-ink)]">
                      {entry.action}
                    </td>
                    <td className="py-2.5 px-6 text-[11px] text-[var(--velum-ink-secondary)]">
                      {entry.detail}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Enforced 2FA Step-Up Elevation Modal */}
      {twoFaChallengeOpen && (
        <div
          className="oc-command-overlay fixed inset-0 z-50 flex items-center justify-center bg-[var(--overlay-scrim)] p-4"
          role="dialog"
          aria-modal="true"
          aria-label="2FA Admin Verification Challenge"
          onClick={() => setTwoFaChallengeOpen(false)}
        >
          <form
            onSubmit={handleSubmitTwoFactorChallenge}
            onClick={(e) => e.stopPropagation()}
            className="oc-command-dialog oc-floating-paper w-full max-w-md rounded-[12px] text-[var(--velum-ink)] p-6 space-y-4 shadow-[var(--shadow-l3)]"
          >
            <div className="flex items-center gap-2 text-[15px] font-semibold">
              <IconShield size={16} />
              <span>Admin 2FA Verification Required</span>
            </div>
            <p className="text-xs text-[var(--velum-ink-secondary)] leading-relaxed">
              This workspace enforces TOTP 2FA on admin security changes. Enter your 6-digit authenticator code or a single-use backup code to elevate this session for 15 minutes.
            </p>
            <input
              type="text"
              autoFocus
              value={twoFaChallengeCode}
              onChange={(e) => setTwoFaChallengeCode(e.target.value)}
              placeholder="6-digit code or backup code"
              aria-label="2FA elevation code"
              className={`w-full h-10 px-3 rounded-[8px] bg-[var(--velum-surface-muted)] border font-mono-tabular text-sm text-[var(--velum-ink)] outline-none focus:border-[var(--velum-border-strong)] ${
                twoFaChallengeError
                  ? 'oc-input-shake border-[var(--velum-danger)]'
                  : 'border-[var(--velum-border)]'
              }`}
            />
            {twoFaChallengeError && (
              <div className="text-xs font-medium text-[var(--velum-danger)]">
                {twoFaChallengeError}
              </div>
            )}
            <div className="flex items-center justify-end gap-2">
              <VelumButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setTwoFaChallengeOpen(false)}
              >
                Cancel
              </VelumButton>
              <button type="submit" disabled={twoFaChallengeBusy} className="calque-btn-primary oc-btn-push !h-8 !px-3.5">
                {twoFaChallengeBusy ? 'Verifying…' : 'Verify & Continue'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
