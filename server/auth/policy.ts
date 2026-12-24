/**
 * Centralized Server-Side RBAC & Multi-Tenant Authorization Policy Engine.
 * Never trust client-supplied role or member headers; always construct
 * `PolicyActor` strictly from verified server session / API key state.
 */

export type PolicyRole =
  | 'owner'
  | 'admin'
  | 'editor'
  | 'commenter'
  | 'viewer'
  | 'guest';

export type PolicyAction =
  | 'workspace:view'
  | 'workspace:manage_settings'
  | 'workspace:manage_billing'
  | 'workspace:manage_members'
  | 'workspace:manage_security'
  | 'workspace:view_audit_logs'
  | 'board:view'
  | 'board:create'
  | 'board:edit'
  | 'board:delete'
  | 'board:comment'
  | 'board:share'
  | 'board:export'
  | 'ai:run'
  | 'integration:manage'
  | 'api_key:manage';

export interface PolicyActor {
  userId: string;
  orgId: string;
  role: PolicyRole;
  emailVerified?: boolean;
  mfaVerified?: boolean;
  /** Narrow allowlist when acting via a scoped API key */
  scopes?: string[];
  /** Narrow resource scope when acting via a public/password share link */
  shareLinkFileId?: string;
}

export interface PolicyResource {
  orgId: string;
  workspaceId?: string;
  fileId?: string;
  visibility?: 'private' | 'workspace' | 'public';
  ownerUserId?: string;
  orgRequiresMfa?: boolean;
}

export interface PolicyDecision {
  allowed: boolean;
  reason: string;
}

const ROLE_ALLOWLIST: Record<PolicyRole, ReadonlySet<PolicyAction>> = {
  owner: new Set<PolicyAction>([
    'workspace:view',
    'workspace:manage_settings',
    'workspace:manage_billing',
    'workspace:manage_members',
    'workspace:manage_security',
    'workspace:view_audit_logs',
    'board:view',
    'board:create',
    'board:edit',
    'board:delete',
    'board:comment',
    'board:share',
    'board:export',
    'ai:run',
    'integration:manage',
    'api_key:manage',
  ]),
  admin: new Set<PolicyAction>([
    'workspace:view',
    'workspace:manage_settings',
    'workspace:manage_members',
    'workspace:manage_security',
    'workspace:view_audit_logs',
    'board:view',
    'board:create',
    'board:edit',
    'board:delete',
    'board:comment',
    'board:share',
    'board:export',
    'ai:run',
    'integration:manage',
    'api_key:manage',
  ]),
  editor: new Set<PolicyAction>([
    'workspace:view',
    'board:view',
    'board:create',
    'board:edit',
    'board:delete',
    'board:comment',
    'board:share',
    'board:export',
    'ai:run',
  ]),
  commenter: new Set<PolicyAction>([
    'workspace:view',
    'board:view',
    'board:comment',
    'board:export',
  ]),
  viewer: new Set<PolicyAction>([
    'workspace:view',
    'board:view',
  ]),
  guest: new Set<PolicyAction>([
    'board:view',
  ]),
};

const ACTION_REQUIRED_SCOPE: Partial<Record<PolicyAction, string>> = {
  'workspace:view': 'workspace:read',
  'workspace:manage_settings': 'workspace:admin',
  'workspace:manage_billing': 'billing:admin',
  'workspace:manage_members': 'members:admin',
  'workspace:manage_security': 'security:admin',
  'workspace:view_audit_logs': 'audit:read',
  'board:view': 'boards:read',
  'board:create': 'boards:write',
  'board:edit': 'boards:write',
  'board:delete': 'boards:write',
  'board:comment': 'boards:comment',
  'board:share': 'boards:share',
  'board:export': 'boards:read',
  'ai:run': 'ai:run',
  'integration:manage': 'integrations:admin',
  'api_key:manage': 'api_keys:admin',
};

const SENSITIVE_EMAIL_ACTIONS = new Set<PolicyAction>([
  'workspace:manage_members',
  'workspace:manage_billing',
  'workspace:manage_security',
  'board:share',
  'api_key:manage',
]);

export function authorize(
  actor: PolicyActor | null | undefined,
  action: PolicyAction,
  resource: PolicyResource
): PolicyDecision {
  if (!actor) {
    return { allowed: false, reason: 'Unauthenticated request.' };
  }

  // 1. Strict tenant boundary (zero cross-tenant IDOR)
  if (!actor.orgId || !resource.orgId || actor.orgId !== resource.orgId) {
    return { allowed: false, reason: 'Cross-tenant access denied.' };
  }

  // 2. Guest share-link actors are strictly pinned to their shared fileId
  if (actor.role === 'guest') {
    if (!actor.shareLinkFileId || resource.fileId !== actor.shareLinkFileId) {
      return { allowed: false, reason: 'Share link is not valid for this resource.' };
    }
  }

  // 3. Enforce org MFA requirement when active
  if (resource.orgRequiresMfa && actor.role !== 'guest' && !actor.mfaVerified) {
    return { allowed: false, reason: 'Organization policy requires MFA verification.' };
  }

  // 4. Require verified email for high-impact mutations
  if (
    actor.emailVerified === false &&
    SENSITIVE_EMAIL_ACTIONS.has(action)
  ) {
    return { allowed: false, reason: 'Verify your email address before performing this action.' };
  }

  // 5. Private file ACL: only owner of the file or org owner/admin may access
  if (
    resource.visibility === 'private' &&
    resource.ownerUserId &&
    resource.ownerUserId !== actor.userId &&
    actor.role !== 'owner' &&
    actor.role !== 'admin'
  ) {
    return { allowed: false, reason: 'Private resource access denied.' };
  }

  // 6. Role capability check
  const allowedActions = ROLE_ALLOWLIST[actor.role];
  if (!allowedActions || !allowedActions.has(action)) {
    return { allowed: false, reason: `Role '${actor.role}' cannot perform '${action}'.` };
  }

  // 7. Scoped API key restriction
  if (actor.scopes) {
    const required = ACTION_REQUIRED_SCOPE[action];
    if (required && !actor.scopes.includes(required) && !actor.scopes.includes('*')) {
      return { allowed: false, reason: `API key missing required scope '${required}'.` };
    }
  }

  return { allowed: true, reason: 'Authorized.' };
}
