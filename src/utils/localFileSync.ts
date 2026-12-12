import { SceneDocument } from '../types/excalidraw';
import { serializeToExcalidrawJSON } from './excalidrawEngine';
import { serializeVaultBackup, loadRecentColors } from './offlineVault';

export interface FileSystemFileHandleLike {
  name: string;
  getFile: () => Promise<File>;
  createWritable: () => Promise<{
    write: (data: string | Blob) => Promise<void>;
    close: () => Promise<void>;
  }>;
  queryPermission?: (opts?: { mode?: 'read' | 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
  requestPermission?: (opts?: { mode?: 'read' | 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
}

export interface OpenedLocalFile {
  handle: FileSystemFileHandleLike | null;
  fileName: string;
  text: string;
  lastModified: number;
}

interface FilePickerWindow extends Window {
  showOpenFilePicker?: (options?: {
    multiple?: boolean;
    types?: { description?: string; accept: Record<string, string[]> }[];
  }) => Promise<FileSystemFileHandleLike[]>;
  showSaveFilePicker?: (options?: {
    suggestedName?: string;
    types?: { description?: string; accept: Record<string, string[]> }[];
  }) => Promise<FileSystemFileHandleLike>;
}

export function supportsFileSystemAccess(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as FilePickerWindow;
  return typeof w.showOpenFilePicker === 'function' && typeof w.showSaveFilePicker === 'function';
}

export async function openLocalDiagramFile(): Promise<OpenedLocalFile | null> {
  if (typeof window === 'undefined') return null;
  const w = window as FilePickerWindow;

  if (typeof w.showOpenFilePicker === 'function') {
    try {
      const handles = await w.showOpenFilePicker({
        multiple: false,
        types: [
          {
            description: 'Velum & Excalidraw Diagrams',
            accept: {
              'application/json': ['.excalidraw', '.json', '.velum.json'],
              'text/plain': ['.mmd', '.mermaid', '.sql', '.md', '.csv'],
            },
          },
        ],
      });
      const handle = handles[0];
      if (!handle) return null;
      const file = await handle.getFile();
      const text = await file.text();
      return {
        handle,
        fileName: file.name,
        text,
        lastModified: file.lastModified,
      };
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return null;
      // Fall through to standard file input if picker is blocked (e.g. iframe restriction)
    }
  }

  return new Promise<OpenedLocalFile | null>((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.excalidraw,.json,.velum.json,.mmd,.mermaid,.sql,.md,.csv';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) {
        resolve(null);
        return;
      }
      const text = await file.text();
      resolve({
        handle: null,
        fileName: file.name,
        text,
        lastModified: file.lastModified,
      });
    };
    input.click();
  });
}

function serializeSceneForLocalFile(scene: SceneDocument, fileName: string): string {
  if (fileName.toLowerCase().endsWith('.velum.json')) {
    return serializeVaultBackup({
      scenes: [scene],
      folders: [],
      libraries: [],
      recentColors: loadRecentColors(),
    });
  }
  return serializeToExcalidrawJSON(scene.elements, scene.appState);
}

export async function saveSceneToLinkedFile(
  handle: FileSystemFileHandleLike,
  scene: SceneDocument
): Promise<{ ok: boolean; lastModified: number; error?: string }> {
  try {
    if (handle.queryPermission && handle.requestPermission) {
      const currentPerm = await handle.queryPermission({ mode: 'readwrite' });
      if (currentPerm !== 'granted') {
        const req = await handle.requestPermission({ mode: 'readwrite' });
        if (req !== 'granted') {
          return { ok: false, lastModified: 0, error: 'Write permission denied for local file.' };
        }
      }
    }
    const content = serializeSceneForLocalFile(scene, handle.name);
    const writable = await handle.createWritable();
    await writable.write(content);
    await writable.close();
    const updatedFile = await handle.getFile();
    return { ok: true, lastModified: updatedFile.lastModified };
  } catch (err) {
    return {
      ok: false,
      lastModified: 0,
      error: err instanceof Error ? err.message : 'Failed to write local file.',
    };
  }
}

export async function saveSceneAsNewLocalFile(
  scene: SceneDocument
): Promise<{ handle: FileSystemFileHandleLike | null; fileName: string; lastModified: number } | null> {
  const safeBase =
    scene.title
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'velum_board';
  const suggestedName = `${safeBase}.excalidraw`;

  const w = typeof window !== 'undefined' ? (window as FilePickerWindow) : null;
  if (w && typeof w.showSaveFilePicker === 'function') {
    try {
      const handle = await w.showSaveFilePicker({
        suggestedName,
        types: [
          {
            description: 'Excalidraw v2 JSON (Git-friendly)',
            accept: { 'application/json': ['.excalidraw', '.json'] },
          },
        ],
      });
      const res = await saveSceneToLinkedFile(handle, scene);
      if (res.ok) {
        return {
          handle,
          fileName: handle.name,
          lastModified: res.lastModified,
        };
      }
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return null;
      // Fallback to browser download if showSaveFilePicker is blocked in iframe
    }
  }

  // Universal download fallback
  const content = serializeSceneForLocalFile(scene, suggestedName);
  const blob = new Blob([content], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = suggestedName;
  a.click();
  URL.revokeObjectURL(url);
  return { handle: null, fileName: suggestedName, lastModified: Date.now() };
}

export async function checkExternalFileModified(
  handle: FileSystemFileHandleLike,
  knownLastModified: number
): Promise<{ modified: boolean; file?: File }> {
  try {
    const file = await handle.getFile();
    if (knownLastModified > 0 && file.lastModified > knownLastModified + 500) {
      return { modified: true, file };
    }
    return { modified: false };
  } catch {
    return { modified: false };
  }
}
