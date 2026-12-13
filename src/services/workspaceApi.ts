import { LibraryComponent, SceneDocument, WorkspaceFolder } from '../types/excalidraw';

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
}

export async function fetchWorkspaceFromServer(): Promise<ServerWorkspaceStateResponse | null> {
  try {
    const res = await fetch('/api/workspace/state', {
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
    const res = await fetch('/api/workspace/state', {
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
    if (!res.ok) return { ok: false };
    return (await res.json()) as SaveServerWorkspaceResult;
  } catch {
    return { ok: false };
  }
}
