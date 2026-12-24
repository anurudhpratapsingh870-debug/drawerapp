import { LibraryComponent, SceneDocument, WorkspaceFolder, WorkspaceMember } from '../types/excalidraw';
import type { SuiteNotification } from '../utils/notificationInboxEngine';
import type { ProjectSpace } from '../utils/projectSpacesEngine';
import type { WorkspaceGovernancePublic } from '../utils/workspaceGovernanceEngine';
import { authorizedFetch } from './clientAuth';
import { apiSwrCache } from '../utils/swrCache';

export interface GovernanceMutationResult {
  ok: boolean;
  member?: WorkspaceMember;
  members?: WorkspaceMember[];
  governance?: WorkspaceGovernancePublic;
  status?: number;
  code?: string;
  error?: string;
}

export interface ServerWorkspaceStateResponse {
  persisted: boolean;
  updatedAt: string | null;
  scenes?: SceneDocument[];
  folders?: WorkspaceFolder[];
  libraries?: LibraryComponent[];
  folderContexts?: Record<string, string>;
  projectSpaces?: ProjectSpace[];
  notifications?: SuiteNotification[];
}

export interface SaveServerWorkspaceResult {
  ok: boolean;
  updatedAt?: string;
  sceneCount?: number;
  folderCount?: number;
  status?: number;
  code?: string;
  error?: string;
}

export interface UploadedBlobMeta {
  id: string;
  sha256: string;
  mimeType: string;
  sizeBytes: number;
  fileName: string;
  url: string;
  createdAt: string;
  uploadedBy: string;
}

export async function fetchWorkspaceFromServer(options?: {
  force?: boolean;
  throwOnServerError?: boolean;
}): Promise<ServerWorkspaceStateResponse | null> {
  const throwOnServerError = options?.throwOnServerError ?? false;
  return apiSwrCache.fetch(
    'workspace:state',
    async () => {
      try {
        const res = await authorizedFetch('/api/workspace/state', {
          method: 'GET',
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        });
        if (!res.ok) {
          if (throwOnServerError && res.status >= 500) {
            const errBody = (await res.json().catch(() => ({}))) as { error?: string };
            throw new Error(
              errBody.error || `Server error loading workspace (HTTP ${res.status}).`
            );
          }
          return null;
        }
        return (await res.json()) as ServerWorkspaceStateResponse;
      } catch (err: unknown) {
        if (throwOnServerError) {
          throw err instanceof Error
            ? err
            : new Error('Network error loading workspace from server.');
        }
        return null;
      }
    },
    { ttlMs: 5_000, force: options?.force }
  );
}

export async function saveWorkspaceToServer(payload: {
  scenes: SceneDocument[];
  folders: WorkspaceFolder[];
  libraries: LibraryComponent[];
  folderContexts: Record<string, string>;
  projectSpaces?: ProjectSpace[];
  notifications?: SuiteNotification[];
}): Promise<SaveServerWorkspaceResult> {
  try {
    const res = await authorizedFetch('/api/workspace/state', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        version: 1,
        updatedAt: new Date().toISOString(),
        ...payload,
      }),
    });
    if (!res.ok) {
      const errBody = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
      return {
        ok: false,
        status: res.status,
        code: errBody.code,
        error: errBody.error || `Server save failed (HTTP ${res.status}).`,
      };
    }
    apiSwrCache.invalidate('workspace:state');
    return (await res.json()) as SaveServerWorkspaceResult;
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network error saving workspace to server.',
    };
  }
}

export async function saveSceneToServer(scene: SceneDocument): Promise<{
  ok: boolean;
  sceneId?: string;
  updatedAt?: string;
  sceneCount?: number;
  status?: number;
  error?: string;
}> {
  try {
    const res = await authorizedFetch(`/api/workspace/scenes/${encodeURIComponent(scene.id)}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(scene),
    });
    if (!res.ok) {
      const errBody = (await res.json().catch(() => ({}))) as { error?: string };
      return {
        ok: false,
        status: res.status,
        error: errBody.error || `Scene save failed (HTTP ${res.status}).`,
      };
    }
    apiSwrCache.invalidate('workspace:state');
    return (await res.json()) as { ok: boolean; sceneId?: string; updatedAt?: string; sceneCount?: number };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network error saving scene to server.',
    };
  }
}

export async function deleteSceneFromServer(sceneId: string): Promise<{
  ok: boolean;
  deleted?: boolean;
  updatedAt?: string;
}> {
  try {
    const res = await authorizedFetch(`/api/workspace/scenes/${encodeURIComponent(sceneId)}`, {
      method: 'DELETE',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return { ok: false };
    apiSwrCache.invalidate('workspace:state');
    return (await res.json()) as { ok: boolean; deleted?: boolean; updatedAt?: string };
  } catch {
    return { ok: false };
  }
}

export async function uploadBlobToServer(payload: {
  dataUrl: string;
  mimeType?: string;
  fileName?: string;
}): Promise<UploadedBlobMeta | null> {
  try {
    const res = await authorizedFetch('/api/storage/blobs', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { ok?: boolean; blob?: UploadedBlobMeta };
    return data.ok && data.blob ? data.blob : null;
  } catch {
    return null;
  }
}

export async function fetchGovernanceFromServer(options?: {
  force?: boolean;
}): Promise<WorkspaceGovernancePublic | null> {
  return apiSwrCache.fetch(
    'workspace:governance',
    async () => {
      try {
        const res = await authorizedFetch('/api/workspace/governance', {
          method: 'GET',
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        });
        if (!res.ok) return null;
        return (await res.json()) as WorkspaceGovernancePublic;
      } catch {
        return null;
      }
    },
    { ttlMs: 10_000, force: options?.force }
  );
}

export async function inviteMemberOnServer(
  email: string,
  role: WorkspaceMember['role']
): Promise<GovernanceMutationResult> {
  try {
    const res = await authorizedFetch('/api/workspace/members/invite', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ email, role }),
    });
    const body = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      member?: WorkspaceMember;
      governance?: WorkspaceGovernancePublic;
      code?: string;
      error?: string;
    };
    if (!res.ok || !body.ok) {
      return {
        ok: false,
        status: res.status,
        code: body.code,
        error: body.error || `Invite rejected (HTTP ${res.status}).`,
      };
    }
    apiSwrCache.invalidate('workspace:governance');
    return {
      ok: true,
      member: body.member,
      members: body.governance?.members,
      governance: body.governance,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network error inviting member.',
    };
  }
}

export async function updateMemberRoleOnServer(
  memberId: string,
  role: WorkspaceMember['role']
): Promise<GovernanceMutationResult> {
  try {
    const res = await authorizedFetch(`/api/workspace/members/${encodeURIComponent(memberId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ role }),
    });
    const body = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      member?: WorkspaceMember;
      governance?: WorkspaceGovernancePublic;
      code?: string;
      error?: string;
    };
    if (!res.ok || !body.ok) {
      return {
        ok: false,
        status: res.status,
        code: body.code,
        error: body.error || `Role update rejected (HTTP ${res.status}).`,
      };
    }
    apiSwrCache.invalidate('workspace:governance');
    return {
      ok: true,
      member: body.member,
      members: body.governance?.members,
      governance: body.governance,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network error updating role.',
    };
  }
}

export async function removeMemberOnServer(memberId: string): Promise<GovernanceMutationResult> {
  try {
    const res = await authorizedFetch(`/api/workspace/members/${encodeURIComponent(memberId)}`, {
      method: 'DELETE',
      headers: { Accept: 'application/json' },
    });
    const body = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      governance?: WorkspaceGovernancePublic;
      code?: string;
      error?: string;
    };
    if (!res.ok || !body.ok) {
      return {
        ok: false,
        status: res.status,
        code: body.code,
        error: body.error || `Member removal rejected (HTTP ${res.status}).`,
      };
    }
    apiSwrCache.invalidate('workspace:governance');
    return {
      ok: true,
      members: body.governance?.members,
      governance: body.governance,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network error removing member.',
    };
  }
}

export async function triggerEraserbotSyncOnServer(payload: {
  sceneId: string;
  sceneTitle: string;
  branch: string;
  filePath: string;
  syncMode: string;
  content: string;
}): Promise<{
  ok: boolean;
  prNumber?: number;
  branch?: string;
  filePath?: string;
  commitMessage?: string;
  notification?: SuiteNotification;
  error?: string;
}> {
  try {
    const res = await authorizedFetch('/api/workspace/eraserbot/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    });
    const body = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      prNumber?: number;
      branch?: string;
      filePath?: string;
      commitMessage?: string;
      notification?: SuiteNotification;
      error?: string;
    };
    if (!res.ok || !body.ok) {
      return {
        ok: false,
        error: body.error || `Eraserbot PR sync failed (HTTP ${res.status}).`,
      };
    }
    return {
      ok: true,
      prNumber: body.prNumber,
      branch: body.branch,
      filePath: body.filePath,
      commitMessage: body.commitMessage,
      notification: body.notification,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network error dispatching Eraserbot PR.',
    };
  }
}
