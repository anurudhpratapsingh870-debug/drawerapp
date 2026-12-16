import { LibraryComponent, SceneDocument, WorkspaceFolder } from '../types/excalidraw';
import { authorizedFetch } from './clientAuth';

export interface ServerWorkspaceStateResponse {
  persisted: boolean;
  updatedAt: string | null;
  scenes?: SceneDocument[];
  folders?: WorkspaceFolder[];
  libraries?: LibraryComponent[];
  folderContexts?: Record<string, string>;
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

export async function fetchWorkspaceFromServer(): Promise<ServerWorkspaceStateResponse | null> {
  try {
    const res = await authorizedFetch('/api/workspace/state', {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as ServerWorkspaceStateResponse;
    return data;
  } catch {
    return null;
  }
}

export async function saveWorkspaceToServer(payload: {
  scenes: SceneDocument[];
  folders: WorkspaceFolder[];
  libraries: LibraryComponent[];
  folderContexts: Record<string, string>;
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

export async function inviteMemberOnServer(email: string, role: string): Promise<void> {
  try {
    await authorizedFetch('/api/workspace/members/invite', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ email, role }),
    });
  } catch {
    // ignore offline invite audit log
  }
}
