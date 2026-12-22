import type { User } from 'firebase/auth';
import type * as CloudModule from './cloudWorkspaceService';

let cloudPromise: Promise<typeof CloudModule> | null = null;
let firebasePromise: Promise<typeof import('../firebase')> | null = null;

export function loadFirebaseModule(): Promise<typeof import('../firebase')> {
  if (!firebasePromise) {
    firebasePromise = import('../firebase');
  }
  return firebasePromise;
}

export function loadCloudWorkspaceModule(): Promise<typeof CloudModule> {
  if (!cloudPromise) {
    cloudPromise = import('./cloudWorkspaceService');
  }
  return cloudPromise;
}

export const ensureUserWorkspace: typeof CloudModule.ensureUserWorkspace = async (...args) => {
  const m = await loadCloudWorkspaceModule();
  return m.ensureUserWorkspace(...args);
};

export const loadWorkspaceSnapshot: typeof CloudModule.loadWorkspaceSnapshot = async (...args) => {
  const m = await loadCloudWorkspaceModule();
  return m.loadWorkspaceSnapshot(...args);
};

export const saveCloudScene: typeof CloudModule.saveCloudScene = async (...args) => {
  const m = await loadCloudWorkspaceModule();
  return m.saveCloudScene(...args);
};

export const deleteCloudScene: typeof CloudModule.deleteCloudScene = async (...args) => {
  const m = await loadCloudWorkspaceModule();
  return m.deleteCloudScene(...args);
};

export const saveCloudFolder: typeof CloudModule.saveCloudFolder = async (...args) => {
  const m = await loadCloudWorkspaceModule();
  return m.saveCloudFolder(...args);
};

export const deleteCloudFolder: typeof CloudModule.deleteCloudFolder = async (...args) => {
  const m = await loadCloudWorkspaceModule();
  return m.deleteCloudFolder(...args);
};

export const saveCloudLibrary: typeof CloudModule.saveCloudLibrary = async (...args) => {
  const m = await loadCloudWorkspaceModule();
  return m.saveCloudLibrary(...args);
};

export const createCloudVersionSnapshot: typeof CloudModule.createCloudVersionSnapshot = async (
  ...args
) => {
  const m = await loadCloudWorkspaceModule();
  return m.createCloudVersionSnapshot(...args);
};

export const saveCloudComment: typeof CloudModule.saveCloudComment = async (...args) => {
  const m = await loadCloudWorkspaceModule();
  return m.saveCloudComment(...args);
};

export const deleteCloudComment: typeof CloudModule.deleteCloudComment = async (...args) => {
  const m = await loadCloudWorkspaceModule();
  return m.deleteCloudComment(...args);
};

export const saveWorkspaceMember: typeof CloudModule.saveWorkspaceMember = async (...args) => {
  const m = await loadCloudWorkspaceModule();
  return m.saveWorkspaceMember(...args);
};

export const deleteWorkspaceMember: typeof CloudModule.deleteWorkspaceMember = async (...args) => {
  const m = await loadCloudWorkspaceModule();
  return m.deleteWorkspaceMember(...args);
};

export const updateWorkspacePolicies: typeof CloudModule.updateWorkspacePolicies = async (
  ...args
) => {
  const m = await loadCloudWorkspaceModule();
  return m.updateWorkspacePolicies(...args);
};

export const publishPublicShare: typeof CloudModule.publishPublicShare = async (...args) => {
  const m = await loadCloudWorkspaceModule();
  return m.publishPublicShare(...args);
};

export const fetchPublicShare: typeof CloudModule.fetchPublicShare = async (...args) => {
  const m = await loadCloudWorkspaceModule();
  return m.fetchPublicShare(...args);
};

export function subscribeToSceneDetails(
  ...args: Parameters<typeof CloudModule.subscribeToSceneDetails>
): () => void {
  let cancelled = false;
  let innerUnsub: (() => void) | null = null;
  void loadCloudWorkspaceModule().then((m) => {
    if (cancelled) return;
    innerUnsub = m.subscribeToSceneDetails(...args);
  });
  return () => {
    cancelled = true;
    innerUnsub?.();
  };
}

export const loadCloudWorkflowsAndMemory: typeof CloudModule.loadCloudWorkflowsAndMemory = async (
  ...args
) => {
  const m = await loadCloudWorkspaceModule();
  return m.loadCloudWorkflowsAndMemory(...args);
};

export const saveCloudWorkflow: typeof CloudModule.saveCloudWorkflow = async (...args) => {
  const m = await loadCloudWorkspaceModule();
  return m.saveCloudWorkflow(...args);
};

export const deleteCloudWorkflow: typeof CloudModule.deleteCloudWorkflow = async (...args) => {
  const m = await loadCloudWorkspaceModule();
  return m.deleteCloudWorkflow(...args);
};

export const saveCloudMemoryEntry: typeof CloudModule.saveCloudMemoryEntry = async (...args) => {
  const m = await loadCloudWorkspaceModule();
  return m.saveCloudMemoryEntry(...args);
};

export const deleteCloudMemoryEntry: typeof CloudModule.deleteCloudMemoryEntry = async (
  ...args
) => {
  const m = await loadCloudWorkspaceModule();
  return m.deleteCloudMemoryEntry(...args);
};

export const loadUserPreferences: typeof CloudModule.loadUserPreferences = async (...args) => {
  const m = await loadCloudWorkspaceModule();
  return m.loadUserPreferences(...args);
};

export const saveUserPreferences: typeof CloudModule.saveUserPreferences = async (...args) => {
  const m = await loadCloudWorkspaceModule();
  return m.saveUserPreferences(...args);
};

export async function subscribeToAuthState(
  callback: (user: User | null) => void | Promise<void>
): Promise<() => void> {
  const [{ onAuthStateChanged }, fb] = await Promise.all([
    import('firebase/auth'),
    loadFirebaseModule(),
  ]);
  return onAuthStateChanged(fb.auth, callback);
}

