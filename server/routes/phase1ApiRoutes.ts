import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { Express, Request, RequestHandler } from 'express';
import type { PersistedWorkspacePayload } from '../../src/utils/workspaceStoreLogic.ts';
import type { ServerGovernanceStore } from '../../src/utils/serverGovernanceStore.ts';
import type { VerifiedRequestAuth } from '../../src/utils/serverAuth.ts';
import { safeAtomicWriteFile } from '../../src/utils/serverAtomicWrite.ts';
import {
  PLAN_LIMITS,
  canCreateActiveFileForPlan,
  evaluateFileDeleteAction,
  isValidLinkAccessMode,
  normalizeTeamRole,
  paginateWorkspaceFiles,
  projectSceneToApiFile,
  sanitizeDiagramFormat,
  sanitizeUserThemeMode,
  validateFolderParent,
  type FileDiagramRecord,
  type FileKind,
  type FileSortOption,
  type FolderNode,
  type PlanTier,
  type TeamRecord,
  type UserProfileRecord,
} from '../../src/utils/eraserPhase1Core.ts';

interface AuthedRequest extends Request {
  velumAuth?: VerifiedRequestAuth;
}

function safeAsync(
  fn: (req: AuthedRequest, res: import('express').Response) => Promise<void>
): RequestHandler {
  return (req, res, next) => {
    void fn(req as AuthedRequest, res).catch(next);
  };
}

export interface Phase1ApiRoutesDeps {
  dataDir: string;
  requireAuth: (minScope?: 'read' | 'read-write' | 'admin') => RequestHandler;
  governanceStore: ServerGovernanceStore;
  readPersistedWorkspace: () => Promise<PersistedWorkspacePayload | null>;
  writePersistedWorkspace: (payload: PersistedWorkspacePayload) => Promise<void>;
}

const VALID_DIAGRAM_TYPES = new Set<FileDiagramRecord['diagramType']>([
  'freeform-diagram',
  'cloud-architecture-diagram',
  'flowchart-diagram',
  'entity-relationship-diagram',
  'sequence-diagram',
  'bpmn-diagram',
]);

function normalizeWorkspacePayload(raw: PersistedWorkspacePayload | null): PersistedWorkspacePayload {
  return {
    version: 1,
    updatedAt: raw?.updatedAt || new Date().toISOString(),
    scenes: Array.isArray(raw?.scenes) ? [...raw.scenes] : [],
    folders: Array.isArray(raw?.folders) ? [...raw.folders] : [],
    libraries: Array.isArray(raw?.libraries) ? [...raw.libraries] : [],
    folderContexts: raw?.folderContexts && typeof raw.folderContexts === 'object' ? { ...raw.folderContexts } : {},
    ...(Array.isArray(raw?.projectSpaces) ? { projectSpaces: [...raw.projectSpaces] } : {}),
    ...(Array.isArray(raw?.notifications) ? { notifications: [...raw.notifications] } : {}),
  };
}

function getSceneArray(ws: PersistedWorkspacePayload): Array<Record<string, unknown>> {
  return ws.scenes.filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'));
}

function getFolderArray(ws: PersistedWorkspacePayload): FolderNode[] {
  return ws.folders.filter((f): f is FolderNode => Boolean(f && typeof f === 'object' && typeof (f as FolderNode).id === 'string'));
}

function getActorPlan(): PlanTier {
  // Default hosted tier for this workspace instance is business so full editing/API works without artificial blocks;
  // callers testing free-tier caps can set WORKSPACE_PLAN_TIER=free.
  const raw = String(process.env.WORKSPACE_PLAN_TIER || 'business').trim().toLowerCase();
  if (raw === 'free' || raw === 'business' || raw === 'business_plus' || raw === 'enterprise' || raw === 'starter_legacy') {
    return raw;
  }
  return 'business';
}

export function registerPhase1ApiRoutes(app: Express, deps: Phase1ApiRoutesDeps): void {
  const {
    dataDir,
    requireAuth,
    governanceStore,
    readPersistedWorkspace,
    writePersistedWorkspace,
  } = deps;

  const profilesFile = path.join(dataDir, 'user-profiles.json');
  const teamSettingsFile = path.join(dataDir, 'team-settings.json');

  async function readJsonMap<T>(filePath: string): Promise<Record<string, T>> {
    try {
      const raw = await fs.readFile(filePath, 'utf-8');
      const parsed = JSON.parse(raw) as Record<string, T>;
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  async function writeJsonMap<T>(filePath: string, data: Record<string, T>): Promise<void> {
    await safeAtomicWriteFile(filePath, JSON.stringify(data, null, 2), 0o600);
  }

  // ---------------------------------------------------------------------------
  // GET /api/me & PATCH /api/me — Per-user profile & independent themeMode
  // ---------------------------------------------------------------------------
  app.get('/api/me', requireAuth('read'), safeAsync(async (req, res) => {
    const auth = req.velumAuth;
    if (!auth) {
      res.status(401).json({ ok: false, error: 'Authentication required.' });
      return;
    }
    const profiles = await readJsonMap<UserProfileRecord>(profilesFile);
    const existing = profiles[auth.uid];
    const profile: UserProfileRecord = existing || {
      uid: auth.uid,
      displayName: auth.actor || 'Workspace Member',
      email: auth.email || '',
      authProvider:
        auth.kind === 'firebase'
          ? 'google'
          : auth.kind === 'guest-session'
          ? 'guest'
          : 'password',
      themeMode: 'system',
      updatedAt: new Date().toISOString(),
    };
    const gov = await governanceStore.getPublicSnapshot();
    const matchedMember = auth.email
      ? gov.members.find((m) => m.email.toLowerCase() === auth.email!.toLowerCase())
      : undefined;
    res.json({
      ok: true,
      user: profile,
      role: matchedMember ? normalizeTeamRole(matchedMember.role) : auth.scope === 'admin' ? 'admin' : 'member',
      plan: getActorPlan(),
    });
  }));

  app.patch('/api/me', requireAuth('read-write'), safeAsync(async (req, res) => {
    const auth = req.velumAuth;
    if (!auth) {
      res.status(401).json({ ok: false, error: 'Authentication required.' });
      return;
    }
    const profiles = await readJsonMap<UserProfileRecord>(profilesFile);
    const prev = profiles[auth.uid];
    const nextDisplayName =
      typeof req.body?.displayName === 'string' && req.body.displayName.trim()
        ? req.body.displayName.trim().slice(0, 120)
        : prev?.displayName || auth.actor || 'Workspace Member';
    const nextThemeMode =
      req.body?.themeMode !== undefined
        ? sanitizeUserThemeMode(req.body.themeMode)
        : prev?.themeMode || 'system';
    const next: UserProfileRecord = {
      uid: auth.uid,
      displayName: nextDisplayName,
      email: prev?.email || auth.email || '',
      avatarUrl:
        typeof req.body?.avatarUrl === 'string' && req.body.avatarUrl.startsWith('https://')
          ? req.body.avatarUrl.slice(0, 500)
          : prev?.avatarUrl,
      authProvider:
        prev?.authProvider ||
        (auth.kind === 'firebase' ? 'google' : auth.kind === 'guest-session' ? 'guest' : 'password'),
      themeMode: nextThemeMode,
      updatedAt: new Date().toISOString(),
    };
    profiles[auth.uid] = next;
    await writeJsonMap(profilesFile, profiles);
    res.json({ ok: true, user: next });
  }));

  // ---------------------------------------------------------------------------
  // GET /api/teams & PATCH /api/teams/:teamId — Orgs/Teams + format/domain cfg
  // ---------------------------------------------------------------------------
  app.get('/api/teams', requireAuth('read'), async (_req, res) => {
    const gov = await governanceStore.getPublicSnapshot();
    const overrides = await readJsonMap<{ defaultDiagramFormat?: string; allowedEmailDomain?: string | null; autoJoinEnabled?: boolean }>(teamSettingsFile);
    const plan = getActorPlan();
    const orgName = gov.policies.domainCaptureEnabled && gov.policies.verifiedDomain
      ? gov.policies.verifiedDomain
      : 'Calque Workspace Org';
    const teams: TeamRecord[] = gov.teams.map((t) => {
      const ov = overrides[t.id] || {};
      return {
        id: t.id,
        name: t.name,
        description: t.description || '',
        organization: {
          id: 'org_primary',
          name: orgName,
          slug: 'calque-primary',
          createdAt: t.createdAt,
        },
        defaultDiagramFormat: sanitizeDiagramFormat(ov.defaultDiagramFormat),
        allowedEmailDomain:
          ov.allowedEmailDomain !== undefined
            ? ov.allowedEmailDomain
            : gov.policies.verifiedDomain || null,
        autoJoinEnabled:
          ov.autoJoinEnabled !== undefined
            ? Boolean(ov.autoJoinEnabled)
            : Boolean(gov.policies.domainCaptureEnabled),
        memberEmails: Array.isArray(t.memberEmails) ? t.memberEmails : [],
        plan,
        createdAt: t.createdAt,
      };
    });
    res.json({ ok: true, teams, limits: PLAN_LIMITS[plan] });
  });

  app.patch('/api/teams/:teamId', requireAuth('admin'), async (req, res) => {
    const teamId = String(req.params.teamId || '').trim();
    const gov = await governanceStore.getPublicSnapshot();
    if (!gov.teams.some((t) => t.id === teamId)) {
      res.status(404).json({ ok: false, error: 'Team not found.' });
      return;
    }
    const overrides = await readJsonMap<{ defaultDiagramFormat?: string; allowedEmailDomain?: string | null; autoJoinEnabled?: boolean }>(teamSettingsFile);
    const prev = overrides[teamId] || {};
    const next = {
      defaultDiagramFormat:
        req.body?.defaultDiagramFormat !== undefined
          ? sanitizeDiagramFormat(req.body.defaultDiagramFormat)
          : prev.defaultDiagramFormat || 'freeform',
      allowedEmailDomain:
        req.body?.allowedEmailDomain === null
          ? null
          : typeof req.body?.allowedEmailDomain === 'string'
          ? req.body.allowedEmailDomain.trim().toLowerCase().replace(/^@+/, '').slice(0, 120) || null
          : prev.allowedEmailDomain ?? null,
      autoJoinEnabled:
        typeof req.body?.autoJoinEnabled === 'boolean'
          ? req.body.autoJoinEnabled
          : Boolean(prev.autoJoinEnabled),
    };
    overrides[teamId] = next;
    await writeJsonMap(teamSettingsFile, overrides);
    res.json({ ok: true, teamId, settings: next });
  });

  // ---------------------------------------------------------------------------
  // Folders API (/api/folders) — Enforces strict max 2-level nesting
  // ---------------------------------------------------------------------------
  app.get('/api/folders', requireAuth('read'), async (_req, res) => {
    const ws = normalizeWorkspacePayload(await readPersistedWorkspace());
    res.json({ ok: true, folders: getFolderArray(ws) });
  });

  app.post('/api/folders', requireAuth('read-write'), async (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 100) : '';
    if (!name) {
      res.status(400).json({ ok: false, error: 'Folder name is required.' });
      return;
    }
    const ws = normalizeWorkspacePayload(await readPersistedWorkspace());
    const folders = getFolderArray(ws);
    const parentCheck = validateFolderParent(folders, req.body?.parentId);
    if (!parentCheck.ok) {
      res.status(400).json({ ok: false, error: parentCheck.error });
      return;
    }
    const now = new Date().toISOString();
    const created: FolderNode = {
      id: `folder_${crypto.randomBytes(6).toString('hex')}`,
      name,
      parentId: parentCheck.parentId,
      color: typeof req.body?.color === 'string' ? req.body.color.slice(0, 24) : '#4f46e5',
      iconName: typeof req.body?.iconName === 'string' ? req.body.iconName.slice(0, 40) : 'folder',
      createdAt: now,
      updatedAt: now,
    };
    ws.folders.push(created);
    ws.updatedAt = now;
    await writePersistedWorkspace(ws);
    res.status(201).json({ ok: true, folder: created, depth: parentCheck.depth });
  });

  app.get('/api/folders/:folderId', requireAuth('read'), async (req, res) => {
    const ws = normalizeWorkspacePayload(await readPersistedWorkspace());
    const found = getFolderArray(ws).find((f) => f.id === req.params.folderId);
    if (!found) {
      res.status(404).json({ ok: false, error: 'Folder not found.' });
      return;
    }
    res.json({ ok: true, folder: found });
  });

  app.put('/api/folders/:folderId', requireAuth('read-write'), async (req, res) => {
    const folderId = String(req.params.folderId || '');
    const ws = normalizeWorkspacePayload(await readPersistedWorkspace());
    const folders = getFolderArray(ws);
    const idx = folders.findIndex((f) => f.id === folderId);
    if (idx < 0) {
      res.status(404).json({ ok: false, error: 'Folder not found.' });
      return;
    }
    const current = folders[idx];
    let nextParentId = current.parentId || '';
    if (req.body?.parentId !== undefined) {
      const parentCheck = validateFolderParent(folders, req.body.parentId, folderId);
      if (!parentCheck.ok) {
        res.status(400).json({ ok: false, error: parentCheck.error });
        return;
      }
      nextParentId = parentCheck.parentId;
    }
    const updated: FolderNode = {
      ...current,
      name:
        typeof req.body?.name === 'string' && req.body.name.trim()
          ? req.body.name.trim().slice(0, 100)
          : current.name,
      parentId: nextParentId,
      color: typeof req.body?.color === 'string' ? req.body.color.slice(0, 24) : current.color,
      iconName: typeof req.body?.iconName === 'string' ? req.body.iconName.slice(0, 40) : current.iconName,
      updatedAt: new Date().toISOString(),
    };
    folders[idx] = updated;
    ws.folders = folders;
    ws.updatedAt = updated.updatedAt!;
    await writePersistedWorkspace(ws);
    res.json({ ok: true, folder: updated });
  });

  app.delete('/api/folders/:folderId', requireAuth('read-write'), async (req, res) => {
    const folderId = String(req.params.folderId || '');
    const ws = normalizeWorkspacePayload(await readPersistedWorkspace());
    const folders = getFolderArray(ws);
    const target = folders.find((f) => f.id === folderId);
    if (!target) {
      res.status(404).json({ ok: false, error: 'Folder not found.' });
      return;
    }
    // Remove target folder and promote child folders / files safely to root
    ws.folders = folders
      .filter((f) => f.id !== folderId)
      .map((f) => (f.parentId === folderId ? { ...f, parentId: '' } : f));
    ws.scenes = getSceneArray(ws).map((sc) =>
      sc.folderId === folderId ? { ...sc, folderId: '' } : sc
    );
    ws.updatedAt = new Date().toISOString();
    await writePersistedWorkspace(ws);
    res.json({ ok: true, deletedFolderId: folderId });
  });

  // ---------------------------------------------------------------------------
  // Files API (/api/files) — Cursor pagination, 6 linkAccess modes, archive-first
  // ---------------------------------------------------------------------------
  app.get('/api/files', requireAuth('read'), async (req, res) => {
    const ws = normalizeWorkspacePayload(await readPersistedWorkspace());
    const projected = getSceneArray(ws).map(projectSceneToApiFile);
    const sort = typeof req.query.sort === 'string' ? (req.query.sort as FileSortOption) : '-updatedAt';
    const type =
      req.query.type === 'canvas' || req.query.type === 'map'
        ? (req.query.type as FileKind)
        : undefined;
    const page = paginateWorkspaceFiles(projected, {
      folderId: typeof req.query.folderId === 'string' ? req.query.folderId : undefined,
      author: typeof req.query.author === 'string' ? req.query.author : undefined,
      type,
      includeArchived: req.query.includeArchived === 'true' || req.query.archived === 'true',
      sort,
      limit: req.query.limit ? Number(req.query.limit) : 100,
      cursor: typeof req.query.cursor === 'string' ? req.query.cursor : undefined,
    });
    res.json({ ok: true, files: page.items, total: page.total, nextCursor: page.nextCursor });
  });

  app.post('/api/files', requireAuth('read-write'), async (req: AuthedRequest, res) => {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 160) : '';
    if (!title) {
      res.status(400).json({ ok: false, error: 'File title is required.' });
      return;
    }
    const ws = normalizeWorkspacePayload(await readPersistedWorkspace());
    const scenes = getSceneArray(ws);
    const activeCount = scenes.filter((s) => !s.isArchived && !s.isTrashed).length;
    const quota = canCreateActiveFileForPlan(getActorPlan(), activeCount);
    if (!quota.ok) {
      res.status(quota.status).json({ ok: false, error: quota.error });
      return;
    }

    const now = new Date().toISOString();
    const type: FileKind = req.body?.type === 'map' ? 'map' : 'canvas';
    const linkAccess = isValidLinkAccessMode(req.body?.linkAccess)
      ? req.body.linkAccess
      : 'no-link-access';
    const id = `file_${crypto.randomBytes(6).toString('hex')}`;
    const newScene: Record<string, unknown> = {
      id,
      title,
      type,
      appType: type === 'map' ? 'atlas' : typeof req.body?.appType === 'string' ? req.body.appType : 'sketch',
      folderId: typeof req.body?.folderId === 'string' ? req.body.folderId : '',
      ownerId: req.velumAuth?.uid || 'local',
      authorName: req.velumAuth?.actor || 'Workspace Member',
      isPrivate: Boolean(req.body?.isPrivate ?? linkAccess === 'no-link-access'),
      isArchived: false,
      isTrashed: false,
      archivedAt: null,
      linkAccess,
      shareMode:
        linkAccess === 'publicly-editable' || linkAccess === 'anyone-with-link-can-edit'
          ? 'edit'
          : linkAccess === 'publicly-viewable'
          ? 'view'
          : 'private',
      proposalMarkdown: typeof req.body?.document === 'string' ? req.body.document.slice(0, 30000) : '',
      elements: Array.isArray(req.body?.elements) ? req.body.elements : [],
      diagrams: Array.isArray(req.body?.diagrams) ? req.body.diagrams : [],
      appState: { viewBackgroundColor: '#ffffff', gridSize: null },
      createdAt: now,
      updatedAt: now,
    };
    ws.scenes.unshift(newScene);
    ws.updatedAt = now;
    await writePersistedWorkspace(ws);
    res.status(201).json({ ok: true, file: projectSceneToApiFile(newScene) });
  });

  app.get('/api/files/:fileId', requireAuth('read'), async (req, res) => {
    const ws = normalizeWorkspacePayload(await readPersistedWorkspace());
    const found = getSceneArray(ws).find((s) => s.id === req.params.fileId);
    if (!found) {
      res.status(404).json({ ok: false, error: 'File not found.' });
      return;
    }
    res.json({ ok: true, file: projectSceneToApiFile(found) });
  });

  app.put('/api/files/:fileId', requireAuth('read-write'), async (req, res) => {
    const fileId = String(req.params.fileId || '');
    const ws = normalizeWorkspacePayload(await readPersistedWorkspace());
    const scenes = getSceneArray(ws);
    const idx = scenes.findIndex((s) => s.id === fileId);
    if (idx < 0) {
      res.status(404).json({ ok: false, error: 'File not found.' });
      return;
    }
    const current = { ...scenes[idx] };
    // Restoring an archived file re-checks active file plan limit
    if (req.body?.isArchived === false && (current.isArchived || current.isTrashed)) {
      const activeCount = scenes.filter((s) => !s.isArchived && !s.isTrashed).length;
      const quota = canCreateActiveFileForPlan(getActorPlan(), activeCount);
      if (!quota.ok) {
        res.status(quota.status).json({ ok: false, error: quota.error });
        return;
      }
      current.isArchived = false;
      current.isTrashed = false;
      current.archivedAt = null;
    } else if (req.body?.isArchived === true) {
      current.isArchived = true;
      current.isTrashed = true;
      current.archivedAt = new Date().toISOString();
    }

    if (typeof req.body?.title === 'string' && req.body.title.trim()) {
      current.title = req.body.title.trim().slice(0, 160);
    }
    if (typeof req.body?.folderId === 'string') {
      current.folderId = req.body.folderId;
    }
    if (typeof req.body?.isPrivate === 'boolean') {
      current.isPrivate = req.body.isPrivate;
    }
    if (isValidLinkAccessMode(req.body?.linkAccess)) {
      current.linkAccess = req.body.linkAccess;
      current.shareMode =
        req.body.linkAccess === 'publicly-editable' || req.body.linkAccess === 'anyone-with-link-can-edit'
          ? 'edit'
          : req.body.linkAccess === 'publicly-viewable'
          ? 'view'
          : 'private';
    }
    if (typeof req.body?.document === 'string') {
      current.proposalMarkdown = req.body.document.slice(0, 30000);
    }
    if (Array.isArray(req.body?.elements)) {
      current.elements = req.body.elements;
    }
    current.updatedAt = new Date().toISOString();
    scenes[idx] = current;
    ws.scenes = scenes;
    ws.updatedAt = String(current.updatedAt);
    await writePersistedWorkspace(ws);
    res.json({ ok: true, file: projectSceneToApiFile(current) });
  });

  app.delete('/api/files/:fileId', requireAuth('read-write'), async (req, res) => {
    const fileId = String(req.params.fileId || '');
    const permanent = req.query.permanent === 'true';
    const ws = normalizeWorkspacePayload(await readPersistedWorkspace());
    const scenes = getSceneArray(ws);
    const idx = scenes.findIndex((s) => s.id === fileId);
    if (idx < 0) {
      res.status(404).json({ ok: false, error: 'File not found.' });
      return;
    }
    const decision = evaluateFileDeleteAction(
      { isArchived: Boolean(scenes[idx].isArchived), isTrashed: Boolean(scenes[idx].isTrashed) },
      permanent
    );
    if (!decision.ok) {
      res.status(decision.status).json({ ok: false, error: decision.error });
      return;
    }
    const now = new Date().toISOString();
    if (decision.action === 'archive') {
      scenes[idx] = { ...scenes[idx], isArchived: true, isTrashed: true, archivedAt: now, updatedAt: now };
      ws.scenes = scenes;
      ws.updatedAt = now;
      await writePersistedWorkspace(ws);
      res.json({ ok: true, action: 'archived', file: projectSceneToApiFile(scenes[idx]) });
      return;
    }
    ws.scenes = scenes.filter((s) => s.id !== fileId);
    ws.updatedAt = now;
    await writePersistedWorkspace(ws);
    res.json({ ok: true, action: 'deleted', deletedFileId: fileId });
  });

  // ---------------------------------------------------------------------------
  // Diagrams in File API (/api/files/:fileId/diagrams)
  // ---------------------------------------------------------------------------
  app.get('/api/files/:fileId/diagrams', requireAuth('read'), async (req, res) => {
    const ws = normalizeWorkspacePayload(await readPersistedWorkspace());
    const file = getSceneArray(ws).find((s) => s.id === req.params.fileId);
    if (!file) {
      res.status(404).json({ ok: false, error: 'File not found.' });
      return;
    }
    const diagrams = Array.isArray(file.diagrams) ? file.diagrams : [];
    res.json({ ok: true, diagrams });
  });

  app.post('/api/files/:fileId/diagrams', requireAuth('read-write'), async (req, res) => {
    const fileId = String(req.params.fileId || '');
    const diagramType = String(req.body?.diagramType || 'freeform-diagram') as FileDiagramRecord['diagramType'];
    if (!VALID_DIAGRAM_TYPES.has(diagramType)) {
      res.status(400).json({ ok: false, error: `Unsupported diagramType: ${diagramType}` });
      return;
    }
    const ws = normalizeWorkspacePayload(await readPersistedWorkspace());
    const scenes = getSceneArray(ws);
    const idx = scenes.findIndex((s) => s.id === fileId);
    if (idx < 0) {
      res.status(404).json({ ok: false, error: 'File not found.' });
      return;
    }
    const now = new Date().toISOString();
    const diagram: FileDiagramRecord = {
      id: `dgm_${crypto.randomBytes(6).toString('hex')}`,
      fileId,
      title: typeof req.body?.title === 'string' && req.body.title.trim() ? req.body.title.trim().slice(0, 140) : 'Untitled Diagram',
      diagramType,
      dslCode: typeof req.body?.code === 'string' ? req.body.code.slice(0, 100000) : undefined,
      freeformJson:
        req.body?.freeformJson && typeof req.body.freeformJson === 'object'
          ? (req.body.freeformJson as Record<string, unknown>)
          : undefined,
      layoutOverrides: {},
      updatedAt: now,
    };
    const prev = Array.isArray(scenes[idx].diagrams) ? (scenes[idx].diagrams as FileDiagramRecord[]) : [];
    scenes[idx] = { ...scenes[idx], diagrams: [...prev, diagram], updatedAt: now };
    ws.scenes = scenes;
    ws.updatedAt = now;
    await writePersistedWorkspace(ws);
    res.status(201).json({ ok: true, diagram });
  });

  app.get('/api/files/:fileId/diagrams/:diagramId', requireAuth('read'), async (req, res) => {
    const ws = normalizeWorkspacePayload(await readPersistedWorkspace());
    const file = getSceneArray(ws).find((s) => s.id === req.params.fileId);
    if (!file) {
      res.status(404).json({ ok: false, error: 'File not found.' });
      return;
    }
    const diagrams = Array.isArray(file.diagrams) ? (file.diagrams as FileDiagramRecord[]) : [];
    const found = diagrams.find((d) => d.id === req.params.diagramId);
    if (!found) {
      res.status(404).json({ ok: false, error: 'Diagram not found.' });
      return;
    }
    res.json({ ok: true, diagram: found });
  });

  app.put('/api/files/:fileId/diagrams/:diagramId', requireAuth('read-write'), async (req, res) => {
    const ws = normalizeWorkspacePayload(await readPersistedWorkspace());
    const scenes = getSceneArray(ws);
    const fIdx = scenes.findIndex((s) => s.id === req.params.fileId);
    if (fIdx < 0) {
      res.status(404).json({ ok: false, error: 'File not found.' });
      return;
    }
    const diagrams = Array.isArray(scenes[fIdx].diagrams)
      ? [...(scenes[fIdx].diagrams as FileDiagramRecord[])]
      : [];
    const dIdx = diagrams.findIndex((d) => d.id === req.params.diagramId);
    if (dIdx < 0) {
      res.status(404).json({ ok: false, error: 'Diagram not found.' });
      return;
    }
    const now = new Date().toISOString();
    const current = diagrams[dIdx];
    const updated: FileDiagramRecord = {
      ...current,
      title: typeof req.body?.title === 'string' && req.body.title.trim() ? req.body.title.trim().slice(0, 140) : current.title,
      dslCode: typeof req.body?.code === 'string' ? req.body.code.slice(0, 100000) : current.dslCode,
      freeformJson:
        req.body?.freeformJson && typeof req.body.freeformJson === 'object'
          ? (req.body.freeformJson as Record<string, unknown>)
          : current.freeformJson,
      layoutOverrides:
        req.body?.layoutOverrides && typeof req.body.layoutOverrides === 'object'
          ? (req.body.layoutOverrides as Record<string, unknown>)
          : current.layoutOverrides,
      updatedAt: now,
    };
    diagrams[dIdx] = updated;
    scenes[fIdx] = { ...scenes[fIdx], diagrams, updatedAt: now };
    ws.scenes = scenes;
    ws.updatedAt = now;
    await writePersistedWorkspace(ws);
    res.json({ ok: true, diagram: updated });
  });

  app.delete('/api/files/:fileId/diagrams/:diagramId', requireAuth('read-write'), async (req, res) => {
    const ws = normalizeWorkspacePayload(await readPersistedWorkspace());
    const scenes = getSceneArray(ws);
    const fIdx = scenes.findIndex((s) => s.id === req.params.fileId);
    if (fIdx < 0) {
      res.status(404).json({ ok: false, error: 'File not found.' });
      return;
    }
    const diagrams = Array.isArray(scenes[fIdx].diagrams)
      ? (scenes[fIdx].diagrams as FileDiagramRecord[])
      : [];
    const next = diagrams.filter((d) => d.id !== req.params.diagramId);
    if (next.length === diagrams.length) {
      res.status(404).json({ ok: false, error: 'Diagram not found.' });
      return;
    }
    const now = new Date().toISOString();
    scenes[fIdx] = { ...scenes[fIdx], diagrams: next, updatedAt: now };
    ws.scenes = scenes;
    ws.updatedAt = now;
    await writePersistedWorkspace(ws);
    res.json({ ok: true, deletedDiagramId: req.params.diagramId });
  });
}
