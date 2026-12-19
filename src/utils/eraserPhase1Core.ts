/**
 * Phase 1 Foundation Domain Core (Eraser.io parity layer adapted to Calque's
 * React + Vite + Express + Firestore + Atomic Local Store stack).
 *
 * Pure, deterministic TypeScript helpers shared across backend route handlers,
 * client state synchronization, and unit tests.
 */

export type UserThemeMode = 'light' | 'dark' | 'system';

export type DiagramFormat = 'freeform' | 'code';

export type FileKind = 'canvas' | 'map';

export type TeamRole = 'admin' | 'member' | 'guest';

export type PlanTier =
  | 'free'
  | 'business'
  | 'business_plus'
  | 'enterprise'
  | 'starter_legacy';

export type LinkAccessMode =
  | 'no-link-access'
  | 'anyone-with-link-can-edit'
  | 'publicly-viewable'
  | 'publicly-editable'
  | 'sso-readable'
  | 'sso-editable';

export const LINK_ACCESS_MODES: readonly LinkAccessMode[] = [
  'no-link-access',
  'anyone-with-link-can-edit',
  'publicly-viewable',
  'publicly-editable',
  'sso-readable',
  'sso-editable',
] as const;

export const MAX_FOLDER_DEPTH = 1; // 0 = root folder, 1 = child folder (strictly 2 levels max)

export interface OrganizationRecord {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
}

export interface TeamRecord {
  id: string;
  name: string;
  description: string;
  organization: OrganizationRecord | null;
  defaultDiagramFormat: DiagramFormat;
  allowedEmailDomain: string | null;
  autoJoinEnabled: boolean;
  memberEmails: string[];
  plan: PlanTier;
  createdAt: string;
}

export interface UserProfileRecord {
  uid: string;
  displayName: string;
  email: string;
  avatarUrl?: string;
  authProvider: 'password' | 'google' | 'microsoft' | 'saml' | 'guest';
  themeMode: UserThemeMode;
  updatedAt: string;
}

export interface FolderNode {
  id: string;
  name: string;
  parentId?: string;
  color?: string;
  iconName?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface FileDiagramRecord {
  id: string;
  fileId: string;
  title: string;
  diagramType:
    | 'freeform-diagram'
    | 'cloud-architecture-diagram'
    | 'flowchart-diagram'
    | 'entity-relationship-diagram'
    | 'sequence-diagram'
    | 'bpmn-diagram';
  dslCode?: string;
  freeformJson?: Record<string, unknown>;
  layoutOverrides?: Record<string, unknown>;
  updatedAt: string;
}

export interface WorkspaceFileRecord {
  id: string;
  title: string;
  type: FileKind;
  appType?: string;
  folderId: string;
  authorId?: string;
  authorName: string;
  isPrivate: boolean;
  isArchived: boolean;
  archivedAt?: string | null;
  linkAccess: LinkAccessMode;
  documentMarkdown?: string;
  diagrams?: FileDiagramRecord[];
  createdAt: string;
  updatedAt: string;
  [key: string]: unknown;
}

export interface PlanQuotaConfig {
  maxActiveFiles: number | null; // null = unlimited
  allowsPrivateFiles: boolean;
  monthlyCreditsPerMember: number | null;
  maxGitRepos: number | null;
  maxDataSources: number | null;
  maxRowsPerModel: number | null;
  versionRetentionDays: number | null;
  allowsApiTokens: boolean;
  allowsCustomIcons: boolean;
  allowsPaidExports: boolean;
  allowsSso: boolean;
  allowsScim: boolean;
  allowsAuditLogsApi: boolean;
  allowsUsageReportsApi: boolean;
  watermarkExports: boolean;
}

export const PLAN_LIMITS: Record<PlanTier, PlanQuotaConfig> = {
  free: {
    maxActiveFiles: 3,
    allowsPrivateFiles: false,
    monthlyCreditsPerMember: 3,
    maxGitRepos: 0,
    maxDataSources: 0,
    maxRowsPerModel: 0,
    versionRetentionDays: 7,
    allowsApiTokens: false,
    allowsCustomIcons: false,
    allowsPaidExports: false,
    allowsSso: false,
    allowsScim: false,
    allowsAuditLogsApi: false,
    allowsUsageReportsApi: false,
    watermarkExports: true,
  },
  starter_legacy: {
    maxActiveFiles: null,
    allowsPrivateFiles: true,
    monthlyCreditsPerMember: 50,
    maxGitRepos: 1,
    maxDataSources: 0,
    maxRowsPerModel: 0,
    versionRetentionDays: 30,
    allowsApiTokens: false,
    allowsCustomIcons: false,
    allowsPaidExports: true,
    allowsSso: false,
    allowsScim: false,
    allowsAuditLogsApi: false,
    allowsUsageReportsApi: false,
    watermarkExports: false,
  },
  business: {
    maxActiveFiles: null,
    allowsPrivateFiles: true,
    monthlyCreditsPerMember: 100,
    maxGitRepos: 1,
    maxDataSources: 1,
    maxRowsPerModel: 1000,
    versionRetentionDays: 90,
    allowsApiTokens: true,
    allowsCustomIcons: true,
    allowsPaidExports: true,
    allowsSso: false,
    allowsScim: false,
    allowsAuditLogsApi: false,
    allowsUsageReportsApi: false,
    watermarkExports: false,
  },
  business_plus: {
    maxActiveFiles: null,
    allowsPrivateFiles: true,
    monthlyCreditsPerMember: 250,
    maxGitRepos: 3,
    maxDataSources: 3,
    maxRowsPerModel: 5000,
    versionRetentionDays: 365,
    allowsApiTokens: true,
    allowsCustomIcons: true,
    allowsPaidExports: true,
    allowsSso: true,
    allowsScim: false,
    allowsAuditLogsApi: false,
    allowsUsageReportsApi: false,
    watermarkExports: false,
  },
  enterprise: {
    maxActiveFiles: null,
    allowsPrivateFiles: true,
    monthlyCreditsPerMember: null,
    maxGitRepos: null,
    maxDataSources: null,
    maxRowsPerModel: null,
    versionRetentionDays: null,
    allowsApiTokens: true,
    allowsCustomIcons: true,
    allowsPaidExports: true,
    allowsSso: true,
    allowsScim: true,
    allowsAuditLogsApi: true,
    allowsUsageReportsApi: true,
    watermarkExports: false,
  },
};

export function sanitizeUserThemeMode(raw: unknown): UserThemeMode {
  if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
  return 'system';
}

export function sanitizeDiagramFormat(raw: unknown): DiagramFormat {
  return raw === 'code' ? 'code' : 'freeform';
}

export function isValidLinkAccessMode(raw: unknown): raw is LinkAccessMode {
  return typeof raw === 'string' && (LINK_ACCESS_MODES as readonly string[]).includes(raw);
}

/**
 * Maps legacy workspace roles (Owner/Admin/Editor/Viewer/Accountant) cleanly
 * onto the canonical Phase 1 TeamRole union ('admin' | 'member' | 'guest').
 */
export function normalizeTeamRole(rawRole: unknown): TeamRole {
  const s = String(rawRole || '').trim().toLowerCase();
  if (s === 'owner' || s === 'admin') return 'admin';
  if (s === 'viewer' || s === 'guest' || s === 'accountant (free seat)') return 'guest';
  return 'member';
}

/**
 * Computes zero-based folder depth (0 = root, 1 = child subfolder).
 * Guards against malformed cycles.
 */
export function computeFolderDepth(folderId: string, folders: FolderNode[]): number {
  const byId = new Map<string, FolderNode>();
  for (const f of folders) byId.set(f.id, f);

  let depth = 0;
  let current = byId.get(folderId);
  const visited = new Set<string>([folderId]);

  while (current?.parentId) {
    const pid = current.parentId;
    if (visited.has(pid)) {
      return Number.POSITIVE_INFINITY;
    }
    visited.add(pid);
    const parent = byId.get(pid);
    if (!parent) break;
    depth += 1;
    current = parent;
  }
  return depth;
}

/**
 * Validates creating or reparenting a folder under strict max 2-level nesting
 * (root level 0 -> child level 1; child-of-child level 2 is rejected).
 */
export function validateFolderParent(
  folders: FolderNode[],
  candidateParentId: string | undefined | null,
  selfId?: string
): { ok: true; parentId: string; depth: number } | { ok: false; error: string } {
  const pid = typeof candidateParentId === 'string' ? candidateParentId.trim() : '';
  if (!pid) {
    return { ok: true, parentId: '', depth: 0 };
  }
  if (selfId && pid === selfId) {
    return { ok: false, error: 'A folder cannot be nested inside itself.' };
  }

  const byId = new Map<string, FolderNode>();
  for (const f of folders) byId.set(f.id, f);

  const parent = byId.get(pid);
  if (!parent) {
    return { ok: false, error: `Parent folder "${pid}" was not found.` };
  }

  // Prevent moving a parent into one of its own descendants
  if (selfId) {
    let cursor: FolderNode | undefined = parent;
    const seen = new Set<string>();
    while (cursor?.parentId) {
      if (cursor.parentId === selfId) {
        return { ok: false, error: 'Cannot move a folder into one of its own subfolders.' };
      }
      if (seen.has(cursor.parentId)) break;
      seen.add(cursor.parentId);
      cursor = byId.get(cursor.parentId);
    }
  }

  const parentDepth = computeFolderDepth(pid, folders);
  if (!Number.isFinite(parentDepth)) {
    return { ok: false, error: 'Folder hierarchy contains a cycle.' };
  }

  const newDepth = parentDepth + 1;
  if (newDepth > MAX_FOLDER_DEPTH) {
    return {
      ok: false,
      error: 'Folders support at most 2 nesting levels (root folder and one subfolder level).',
    };
  }

  // If moving an existing folder that already has children, ensure descendants do not exceed max depth
  if (selfId) {
    const hasChild = folders.some((f) => f.parentId === selfId);
    if (hasChild && newDepth >= MAX_FOLDER_DEPTH) {
      return {
        ok: false,
        error: 'Cannot nest a folder that already contains subfolders beyond 2 levels.',
      };
    }
  }

  return { ok: true, parentId: pid, depth: newDepth };
}

/**
 * Enforces the archive-before-delete invariant.
 * - Soft delete (`permanent: false`) always archives the file first.
 * - Permanent delete (`permanent: true`) requires the file to already be archived.
 */
export function evaluateFileDeleteAction(
  file: { isArchived?: boolean; isTrashed?: boolean },
  permanent: boolean
):
  | { ok: true; action: 'archive' | 'delete' }
  | { ok: false; status: 409; error: string } {
  const archived = Boolean(file.isArchived || file.isTrashed);
  if (permanent) {
    if (!archived) {
      return {
        ok: false,
        status: 409,
        error: 'Files must be archived before they can be permanently deleted.',
      };
    }
    return { ok: true, action: 'delete' };
  }
  return { ok: true, action: 'archive' };
}

/**
 * Checks whether creating or restoring a file is allowed under the team's plan quota.
 */
export function canCreateActiveFileForPlan(
  plan: PlanTier,
  activeFileCount: number
): { ok: true } | { ok: false; status: 402; error: string } {
  const limits = PLAN_LIMITS[plan] || PLAN_LIMITS.free;
  if (limits.maxActiveFiles !== null && activeFileCount >= limits.maxActiveFiles) {
    return {
      ok: false,
      status: 402,
      error: `Your ${plan} plan supports up to ${limits.maxActiveFiles} active files (Canvas and Map combined). Archive a file or upgrade to create more.`,
    };
  }
  return { ok: true };
}

/**
 * Validates allowed email domain matching for automatic team joining.
 */
export function matchesAllowedEmailDomain(
  email: string,
  allowedDomain: string | null | undefined,
  autoJoinEnabled: boolean
): boolean {
  if (!autoJoinEnabled || !allowedDomain) return false;
  const normalizedDomain = allowedDomain.trim().toLowerCase().replace(/^@+/, '');
  if (!normalizedDomain || !normalizedDomain.includes('.')) return false;
  const atIdx = email.lastIndexOf('@');
  if (atIdx < 1) return false;
  const userDomain = email.slice(atIdx + 1).trim().toLowerCase();
  return userDomain === normalizedDomain;
}

export type FileSortOption = 'createdAt' | '-createdAt' | 'updatedAt' | '-updatedAt';

export interface FileListQuery {
  folderId?: string;
  author?: string;
  type?: FileKind;
  includeArchived?: boolean;
  sort?: FileSortOption;
  limit?: number;
  cursor?: string;
}

export interface FileListPage<T> {
  items: T[];
  total: number;
  nextCursor: string | null;
}

function toTimestamp(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    if (Number.isFinite(parsed)) return parsed;
    const num = Number(val);
    if (Number.isFinite(num)) return num;
  }
  return 0;
}

/**
 * Filters, sorts, and cursor-paginates files cleanly (`limit` clamped 1..500, default 100).
 */
export function paginateWorkspaceFiles<T extends Record<string, unknown>>(
  rawFiles: T[],
  query: FileListQuery = {}
): FileListPage<T> {
  const limitRaw = Number(query.limit);
  const limit = Number.isFinite(limitRaw) && limitRaw > 0
    ? Math.min(500, Math.max(1, Math.floor(limitRaw)))
    : 100;

  const sort: FileSortOption =
    query.sort === 'createdAt' ||
    query.sort === '-createdAt' ||
    query.sort === 'updatedAt' ||
    query.sort === '-updatedAt'
      ? query.sort
      : '-updatedAt';

  const authorFilter = query.author?.trim().toLowerCase() || '';

  const filtered = rawFiles.filter((file) => {
    const archived = Boolean(file.isArchived || file.isTrashed);
    if (!query.includeArchived && archived) return false;
    if (query.folderId !== undefined && query.folderId !== '' && String(file.folderId || '') !== query.folderId) {
      return false;
    }
    if (query.type) {
      const fileType: FileKind = file.type === 'map' || file.appType === 'atlas' ? 'map' : 'canvas';
      if (fileType !== query.type) return false;
    }
    if (authorFilter) {
      const candidate = String(file.authorName || file.authorId || '').toLowerCase();
      if (!candidate.includes(authorFilter)) return false;
    }
    return true;
  });

  const field = sort.replace(/^-/, '') as 'createdAt' | 'updatedAt';
  const desc = sort.startsWith('-');
  filtered.sort((a, b) => {
    const ta = toTimestamp(a[field] ?? a.updatedAt);
    const tb = toTimestamp(b[field] ?? b.updatedAt);
    if (ta !== tb) return desc ? tb - ta : ta - tb;
    return String(a.id || '').localeCompare(String(b.id || ''));
  });

  let startIdx = 0;
  if (query.cursor) {
    try {
      const decoded = JSON.parse(Buffer.from(query.cursor, 'base64url').toString('utf-8')) as {
        offset?: number;
      };
      if (typeof decoded.offset === 'number' && Number.isFinite(decoded.offset) && decoded.offset >= 0) {
        startIdx = Math.floor(decoded.offset);
      }
    } catch {
      startIdx = 0;
    }
  }

  const slice = filtered.slice(startIdx, startIdx + limit);
  const nextOffset = startIdx + slice.length;
  const nextCursor =
    nextOffset < filtered.length
      ? Buffer.from(JSON.stringify({ offset: nextOffset })).toString('base64url')
      : null;

  return {
    items: slice,
    total: filtered.length,
    nextCursor,
  };
}

/**
 * Projects a raw Calque scene object into the canonical Phase 1 WorkspaceFile API shape.
 */
export function projectSceneToApiFile(raw: Record<string, unknown>): WorkspaceFileRecord {
  const createdIso =
    typeof raw.createdAt === 'string' && raw.createdAt
      ? raw.createdAt
      : new Date(toTimestamp(raw.createdAt) || Date.now()).toISOString();
  const updatedIso =
    typeof raw.updatedAt === 'string' && raw.updatedAt
      ? raw.updatedAt
      : new Date(toTimestamp(raw.updatedAt) || Date.now()).toISOString();

  const shareMode = String(raw.shareMode || 'private');
  const inferredLinkAccess: LinkAccessMode = isValidLinkAccessMode(raw.linkAccess)
    ? raw.linkAccess
    : shareMode === 'edit'
    ? 'publicly-editable'
    : shareMode === 'view'
    ? 'publicly-viewable'
    : 'no-link-access';

  const isArchived = Boolean(raw.isArchived || raw.isTrashed);
  const type: FileKind = raw.type === 'map' || raw.appType === 'atlas' ? 'map' : 'canvas';
  const diagrams = Array.isArray(raw.diagrams)
    ? (raw.diagrams as FileDiagramRecord[])
    : [];

  return {
    id: String(raw.id || ''),
    title: String(raw.title || 'Untitled File'),
    type,
    appType: typeof raw.appType === 'string' ? raw.appType : 'sketch',
    folderId: typeof raw.folderId === 'string' ? raw.folderId : '',
    authorId: typeof raw.ownerId === 'string' ? raw.ownerId : undefined,
    authorName: typeof raw.authorName === 'string' ? raw.authorName : 'Workspace Member',
    isPrivate: Boolean(raw.isPrivate ?? shareMode === 'private'),
    isArchived,
    archivedAt: isArchived
      ? typeof raw.archivedAt === 'string'
        ? raw.archivedAt
        : updatedIso
      : null,
    linkAccess: inferredLinkAccess,
    documentMarkdown:
      typeof raw.proposalMarkdown === 'string' ? raw.proposalMarkdown : undefined,
    diagrams,
    elementCount: Array.isArray(raw.elements) ? raw.elements.length : 0,
    createdAt: createdIso,
    updatedAt: updatedIso,
  };
}
