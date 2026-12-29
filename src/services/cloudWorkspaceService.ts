import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  limit,
  serverTimestamp,
  Timestamp,
  Unsubscribe,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  SceneDocument,
  ScenePage,
  CanvasGuide,
  CameraBookmark,
  WorkspaceFolder,
  LibraryComponent,
  WorkspaceMember,
  SceneVersionSnapshot,
  CommentThread,
  ExcalidrawElement,
  SubAppId,
} from '../types/excalidraw';
import { SUB_APP_ORDER } from '../utils/subAppEngine';
import { normalizeAiSpeedProfile } from '../utils/aiProviderLayer';
import type { ProjectMemoryEntry } from '../utils/projectMemoryEngine';
import type { ReusableWorkflowSkill } from '../utils/workflowSkillEngine';
import {
  type WorkspacePreferencesRecord,
  sanitizeMemoryEntryForCloud,
  sanitizeWorkflowForCloud,
} from '../utils/workspaceSyncMerge';
import { sanitizeSceneElements } from '../utils/offlineVault';

function sanitizeId(raw: string, fallbackPrefix = 'id'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `${fallbackPrefix}_${Date.now()}`;
}

function clampString(val: unknown, maxLen: number, fallback = ''): string {
  const str = typeof val === 'string' ? val.trim() : fallback;
  return (str || fallback).slice(0, maxLen);
}

/**
 * Strips undefined/non-finite values via JSON normalization and guards against
 * Firestore's map-key rule limits and 1 MiB document ceiling.
 */
function sanitizeMapForFirestore(
  raw: unknown,
  maxTopLevelKeys = 20,
  maxSerializedBytes = 650_000
): Record<string, unknown> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return undefined;
  }
  try {
    const normalized = JSON.parse(
      JSON.stringify(raw, (_key, value) => {
        if (typeof value === 'number' && !Number.isFinite(value)) {
          return 0;
        }
        return value;
      })
    ) as unknown;
    if (!normalized || typeof normalized !== 'object' || Array.isArray(normalized)) {
      return undefined;
    }
    const entries = Object.entries(normalized as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .slice(0, maxTopLevelKeys);
    const trimmed = Object.fromEntries(entries);
    if (JSON.stringify(trimmed).length > maxSerializedBytes) {
      console.warn(
        `[cloudWorkspaceService] Skipped oversized Firestore map payload (> ${maxSerializedBytes} bytes).`
      );
      return undefined;
    }
    return trimmed;
  } catch {
    return undefined;
  }
}

function sanitizeElementsForFirestore(elements: ExcalidrawElement[]): Record<string, unknown>[] {
  return sanitizeSceneElements(elements).slice(0, 400).map((el) => {
    const clean: Record<string, unknown> = {
      id: sanitizeId(el.id || `el_${Date.now()}`),
      type: el.type,
      x: Number.isFinite(el.x) ? Math.round(el.x * 100) / 100 : 0,
      y: Number.isFinite(el.y) ? Math.round(el.y * 100) / 100 : 0,
      width: Number.isFinite(el.width) ? Math.round(el.width * 100) / 100 : 120,
      height: Number.isFinite(el.height) ? Math.round(el.height * 100) / 100 : 60,
      angle: Number.isFinite(el.angle) ? Math.round(el.angle * 1000) / 1000 : 0,
      strokeColor: clampString(el.strokeColor, 30, '#1e1e1e'),
      backgroundColor: clampString(el.backgroundColor, 30, 'transparent'),
      fillStyle: el.fillStyle || 'hachure',
      strokeWidth: Number.isFinite(el.strokeWidth) ? el.strokeWidth : 2,
      strokeStyle: el.strokeStyle || 'solid',
      roughness: Number.isFinite(el.roughness) ? el.roughness : 1,
      opacity: Number.isFinite(el.opacity) ? el.opacity : 100,
      seed: Number.isFinite(el.seed) ? el.seed : 1,
      version: Number.isFinite(el.version) ? el.version : 1,
      isDeleted: Boolean(el.isDeleted),
      roundness: el.roundness || null,
    };
    if (typeof el.text === 'string') clean.text = el.text.slice(0, 2000);
    if (el.fontSize) clean.fontSize = el.fontSize;
    if (el.fontFamily) clean.fontFamily = el.fontFamily;
    if (el.textAlign) clean.textAlign = el.textAlign;
    if (el.name) clean.name = el.name.slice(0, 120);
    if (el.frameName) clean.frameName = el.frameName.slice(0, 120);
    if (Number.isFinite(el.slideOrder)) clean.slideOrder = el.slideOrder;
    if (Number.isFinite(el.bowing)) clean.bowing = el.bowing;
    if (Number.isFinite(el.votes) && (el.votes || 0) > 0) clean.votes = Math.round(el.votes!);
    if (Array.isArray(el.points)) {
      clean.points = el.points.slice(0, 400).map((p) => ({
        x: Math.round(p.x * 100) / 100,
        y: Math.round(p.y * 100) / 100,
      }));
    }
    if (Array.isArray(el.groupIds) && el.groupIds.length > 0) {
      clean.groupIds = el.groupIds.slice(0, 10);
    }
    if (el.locked) clean.locked = true;
    if (el.startBinding) clean.startBinding = el.startBinding;
    if (el.endBinding) clean.endBinding = el.endBinding;
    if (el.arrowRouting) clean.arrowRouting = el.arrowRouting;
    if (el.startArrowhead) clean.startArrowhead = el.startArrowhead;
    if (el.endArrowhead) clean.endArrowhead = el.endArrowhead;
    if (typeof el.imageDataUrl === 'string' && el.imageDataUrl.length <= 240000) {
      clean.imageDataUrl = el.imageDataUrl;
    }
    // Extended visual & domain attributes
    if (el.shapeVariant) clean.shapeVariant = el.shapeVariant;
    if (el.subtitle) clean.subtitle = clampString(el.subtitle, 200, '');
    if (el.roleLayer) clean.roleLayer = el.roleLayer;
    if (el.iconKey) clean.iconKey = clampString(el.iconKey, 60, '');
    if (el.statusTag) clean.statusTag = clampString(el.statusTag, 60, '');
    if (el.authorTag) clean.authorTag = clampString(el.authorTag, 60, '');
    if (el.priorityLevel) clean.priorityLevel = el.priorityLevel;
    if (Array.isArray(el.checklistItems)) {
      clean.checklistItems = el.checklistItems.slice(0, 30).map((item) => typeof item === 'string' ? clampString(item, 200, '') : clampString(item?.text, 200, ''));
    }
    if (el.checkedMap && typeof el.checkedMap === 'object') {
      clean.checkedMap = el.checkedMap;
    }
    if (el.reactions && typeof el.reactions === 'object') {
      clean.reactions = el.reactions;
    }
    if (Array.isArray(el.voteDots)) {
      clean.voteDots = el.voteDots.slice(0, 50).map((d) => clampString(d, 30, ''));
    }
    if (Number.isFinite(el.fillOpacity)) clean.fillOpacity = Math.round(el.fillOpacity! * 100) / 100;
    if (el.shadow) clean.shadow = el.shadow;
    if (Array.isArray(el.richRuns)) {
      clean.richRuns = el.richRuns.slice(0, 100);
    }
    if (el.frameStyle) clean.frameStyle = el.frameStyle;
    if (el.tableData && typeof el.tableData === 'object') {
      clean.tableData = el.tableData;
    }
    if (el.brushStyle) clean.brushStyle = el.brushStyle;
    if (Array.isArray(el.pointPressures)) {
      clean.pointPressures = el.pointPressures
        .slice(0, 400)
        .map((p) => (Number.isFinite(p) ? Math.round(p * 1000) / 1000 : 0.5));
    }
    if (Number.isFinite(el.borderRadius)) clean.borderRadius = Math.round(el.borderRadius! * 100) / 100;
    if (el.controlPoint && Number.isFinite(el.controlPoint.x) && Number.isFinite(el.controlPoint.y)) {
      clean.controlPoint = {
        x: Math.round(el.controlPoint.x * 100) / 100,
        y: Math.round(el.controlPoint.y * 100) / 100,
      };
    }
    if (Number.isFinite(el.labelPosition)) clean.labelPosition = Math.round(el.labelPosition! * 1000) / 1000;
    if (el.animatedFlow) clean.animatedFlow = true;
    if (el.gradientEndColor) clean.gradientEndColor = clampString(el.gradientEndColor, 30, '');
    if (Number.isFinite(el.gradientAngle)) clean.gradientAngle = Math.round(el.gradientAngle!);
    if (el.verticalAlign) clean.verticalAlign = el.verticalAlign;
    if (el.fontWeight) clean.fontWeight = el.fontWeight;
    if (el.fontStyle) clean.fontStyle = el.fontStyle;
    if (el.textColor) clean.textColor = clampString(el.textColor, 30, '');
    if (el.textHighlightColor) clean.textHighlightColor = clampString(el.textHighlightColor, 30, '');
    if (typeof el.textAutoWidth === 'boolean') clean.textAutoWidth = el.textAutoWidth;
    if (typeof el.aspectRatioLocked === 'boolean') clean.aspectRatioLocked = el.aspectRatioLocked;
    if (typeof el.authorName === 'string' && el.authorName.trim()) {
      clean.authorName = clampString(el.authorName, 80, '');
    }
    if (el.hideAuthor) clean.hideAuthor = true;
    if (el.sectionCollapsed) clean.sectionCollapsed = true;
    if (el.isHidden) clean.isHidden = true;
    return clean;
  });
}

function sanitizeGuidesForFirestore(guides?: CanvasGuide[]): CanvasGuide[] | undefined {
  if (!Array.isArray(guides)) return undefined;
  return guides
    .slice(0, 50)
    .filter((g) => g && (g.axis === 'x' || g.axis === 'y') && Number.isFinite(g.position))
    .map((g) => ({
      id: sanitizeId(g.id || 'guide'),
      axis: g.axis,
      position: Math.round(g.position * 100) / 100,
    }));
}

function sanitizePagesForFirestore(pages?: ScenePage[]): Record<string, unknown>[] | undefined {
  if (!Array.isArray(pages)) return undefined;
  return pages.slice(0, 25).map((p, idx) => {
    const cleanPage: Record<string, unknown> = {
      id: sanitizeId(p?.id || `page_${idx + 1}`),
      name: clampString(p?.name, 80, `Page ${idx + 1}`),
      elements: sanitizeElementsForFirestore(Array.isArray(p?.elements) ? p.elements : []),
    };
    const safeGuides = sanitizeGuidesForFirestore(p?.guides);
    if (safeGuides) cleanPage.guides = safeGuides;
    return cleanPage;
  });
}

function sanitizeBookmarksForFirestore(bookmarks?: CameraBookmark[]): CameraBookmark[] | undefined {
  if (!Array.isArray(bookmarks)) return undefined;
  return bookmarks
    .slice(0, 25)
    .filter((b) => b && Number.isFinite(b.scrollX) && Number.isFinite(b.scrollY) && Number.isFinite(b.zoom))
    .map((b, idx) => ({
      id: sanitizeId(b.id || `bm_${idx + 1}`),
      name: clampString(b.name, 80, `View ${idx + 1}`),
      scrollX: Math.round(b.scrollX * 100) / 100,
      scrollY: Math.round(b.scrollY * 100) / 100,
      zoom: Math.round(b.zoom * 1000) / 1000,
    }));
}

function formatRelativeTime(ts: unknown): string {
  if (!ts) return 'Just now';
  let date: Date | null = null;
  if (ts instanceof Timestamp) {
    date = ts.toDate();
  } else if (typeof ts === 'string') {
    return ts;
  }
  if (!date) return 'Just now';
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} mins ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} hours ago`;
  return date.toLocaleDateString();
}

export function getPersonalWorkspaceId(uid: string): string {
  return sanitizeId(`ws_${uid}`);
}

export async function ensureUserWorkspace(
  user: User,
  seedFolders: WorkspaceFolder[],
  seedScenes: SceneDocument[],
  seedLibraries: LibraryComponent[]
): Promise<string> {
  const workspaceId = getPersonalWorkspaceId(user.uid);
  const userPath = `users/${user.uid}`;
  const wsPath = `workspaces/${workspaceId}`;

  // 1. Ensure user profile doc
  try {
    const userRef = doc(db, 'users', user.uid);
    const userSnap = await getDoc(userRef);
    if (!userSnap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        displayName: clampString(user.displayName || user.email?.split('@')[0], 120, 'Calque Creator'),
        email: clampString(user.email, 254, 'creator@calque.design'),
        photoURL: clampString(user.photoURL || '', 500, ''),
        defaultWorkspaceId: workspaceId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, userPath);
  }

  // 2. Ensure workspace doc & owner member doc
  let workspaceExisted = false;
  try {
    const wsRef = doc(db, 'workspaces', workspaceId);
    const wsSnap = await getDocs(query(collection(db, 'workspaces'), where('ownerId', '==', user.uid)));
    workspaceExisted = wsSnap.docs.some((snapshot) => snapshot.id === workspaceId);
    if (!workspaceExisted) {
      await setDoc(wsRef, {
        id: workspaceId,
        name: `${clampString(user.displayName?.split(' ')[0], 40, 'My')} Workspace`,
        ownerId: user.uid,
        ssoEnabled: false,
        domainCaptureEnabled: false,
        verifiedDomain: user.email?.split('@')[1]?.slice(0, 120) || '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const ownerMemRef = doc(db, 'workspaces', workspaceId, 'members', user.uid);
      await setDoc(ownerMemRef, {
        userId: user.uid,
        workspaceId,
        displayName: clampString(user.displayName || user.email?.split('@')[0], 120, 'Workspace Owner'),
        email: clampString(user.email, 254, 'owner@velum.design'),
        role: 'Owner',
        status: 'Active',
        avatarColor: '#6965db',
        twoFactorEnabled: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, wsPath);
  }

  // 3. One-time initial workspace seed (<= 10 docs total, guarded by !workspaceExisted)
  if (!workspaceExisted) {
    for (const folder of seedFolders.slice(0, 4)) {
      await saveCloudFolder(workspaceId, user.uid, folder, true);
    }
    for (const scene of seedScenes.slice(0, 3)) {
      await saveCloudScene(workspaceId, user.uid, scene, true);
    }
    for (const lib of seedLibraries.slice(0, 3)) {
      await saveCloudLibrary(workspaceId, user.uid, lib, true);
    }
  }

  return workspaceId;
}

export async function saveCloudFolder(
  workspaceId: string,
  ownerId: string,
  folder: WorkspaceFolder,
  isCreate = false
): Promise<void> {
  const folderId = sanitizeId(folder.id, 'folder');
  const path = `workspaces/${workspaceId}/folders/${folderId}`;
  const ref = doc(db, 'workspaces', workspaceId, 'folders', folderId);
  try {
    if (isCreate) {
      await setDoc(ref, {
        id: folderId,
        workspaceId,
        ownerId,
        name: clampString(folder.name, 100, 'Untitled Collection'),
        parentId: folder.parentId ? sanitizeId(folder.parentId) : '',
        color: clampString(folder.color, 20, '#6965db'),
        iconName: clampString(folder.iconName, 40, 'Folder'),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: clampString(folder.name, 100, 'Untitled Collection'),
        parentId: folder.parentId ? sanitizeId(folder.parentId) : '',
        color: clampString(folder.color, 20, '#6965db'),
        iconName: clampString(folder.iconName, 40, 'Folder'),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isCreate ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteWorkspaceMember(
  workspaceId: string,
  memberId: string
): Promise<void> {
  const safeId = sanitizeId(memberId, 'mem');
  const path = `workspaces/${workspaceId}/members/${safeId}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'members', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function deleteCloudFolder(workspaceId: string, folderId: string): Promise<void> {
  const safeId = sanitizeId(folderId);
  const path = `workspaces/${workspaceId}/folders/${safeId}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'folders', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveCloudScene(
  workspaceId: string,
  ownerId: string,
  scene: SceneDocument,
  isCreate = false
): Promise<void> {
  const sceneId = sanitizeId(scene.id, 'scene');
  const path = `workspaces/${workspaceId}/scenes/${sceneId}`;
  const ref = doc(db, 'workspaces', workspaceId, 'scenes', sceneId);
  const safeTags = (scene.tags || []).slice(0, 10).map((t) => clampString(t, 40, 'Scene'));
  const safeElements = sanitizeElementsForFirestore(scene.elements || []);
  const safeAppState: Record<string, unknown> = {
    viewBackgroundColor: clampString(scene.appState?.viewBackgroundColor, 30, '#fbfbf9'),
    zoom: Number.isFinite(scene.appState?.zoom) ? scene.appState.zoom : 1,
    scrollX: Number.isFinite(scene.appState?.scrollX) ? scene.appState.scrollX : 0,
    scrollY: Number.isFinite(scene.appState?.scrollY) ? scene.appState.scrollY : 0,
    gridSize: scene.appState?.gridSize ?? null,
    gridStyle: scene.appState?.gridStyle || 'dots',
    theme: scene.appState?.theme === 'dark' ? 'dark' : 'light',
    zenModeEnabled: Boolean(scene.appState?.zenModeEnabled),
    viewModeEnabled: Boolean(scene.appState?.viewModeEnabled),
    roughBowing: Number.isFinite(scene.appState?.roughBowing) ? scene.appState.roughBowing : 1,
    hachureGap: Number.isFinite(scene.appState?.hachureGap) ? scene.appState.hachureGap : 5,
    ...(scene.appState?.workshopStage ? { workshopStage: scene.appState.workshopStage } : {}),
    ...(typeof scene.appState?.privateBrainstormActive === 'boolean'
      ? { privateBrainstormActive: scene.appState.privateBrainstormActive }
      : {}),
    ...(scene.appState?.votingSession ? { votingSession: scene.appState.votingSession } : {}),
  };

  const sceneAppType = scene.appType && SUB_APP_ORDER.includes(scene.appType) ? scene.appType : 'sketch';
  const basePayload: Record<string, unknown> = {
    title: clampString(scene.title, 160, 'Untitled Scene'),
    folderId: sanitizeId(scene.folderId || 'folder_arch'),
    tags: safeTags,
    isFavorite: Boolean(scene.isFavorite),
    isTrashed: Boolean(scene.isTrashed),
    shareMode: scene.shareMode || 'private',
    shareId: scene.shareId ? sanitizeId(scene.shareId) : '',
    appType: sceneAppType,
    proposalMarkdown: typeof scene.proposalMarkdown === 'string' ? scene.proposalMarkdown.slice(0, 30000) : '',
    elements: safeElements,
    appState: safeAppState,
    updatedAt: serverTimestamp(),
  };
  const safeArchReview = sanitizeMapForFirestore(scene.architectureReview, 20, 120_000);
  if (safeArchReview) {
    basePayload.architectureReview = safeArchReview;
  }
  const safeStudioData = sanitizeMapForFirestore(scene.studioData, 20, 650_000);
  if (safeStudioData) {
    basePayload.studioData = safeStudioData;
  }
  const safePages = sanitizePagesForFirestore(scene.pages);
  if (safePages) basePayload.pages = safePages;
  if (typeof scene.activePageId === 'string' && scene.activePageId.trim()) {
    basePayload.activePageId = sanitizeId(scene.activePageId);
  }
  const safeGuides = sanitizeGuidesForFirestore(scene.guides);
  if (safeGuides) basePayload.guides = safeGuides;
  const safeBookmarks = sanitizeBookmarksForFirestore(scene.bookmarks);
  if (safeBookmarks) basePayload.bookmarks = safeBookmarks;

  const fullCreatePayload = {
    id: sceneId,
    workspaceId,
    ownerId,
    authorName: clampString(scene.author, 120, 'Calque Creator'),
    createdAt: serverTimestamp(),
    ...basePayload,
  };

  try {
    if (isCreate) {
      await setDoc(ref, fullCreatePayload);
    } else {
      try {
        await updateDoc(ref, basePayload);
      } catch (updateErr) {
        const errCode = (updateErr as { code?: string })?.code;
        if (errCode === 'not-found' || (updateErr instanceof Error && /not-found|no document to update/i.test(updateErr.message))) {
          await setDoc(ref, fullCreatePayload);
        } else {
          throw updateErr;
        }
      }
    }
  } catch (err) {
    handleFirestoreError(err, isCreate ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteCloudScene(workspaceId: string, sceneId: string): Promise<void> {
  const safeId = sanitizeId(sceneId);
  const path = `workspaces/${workspaceId}/scenes/${safeId}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'scenes', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveCloudLibrary(
  workspaceId: string,
  ownerId: string,
  lib: LibraryComponent,
  isCreate = true
): Promise<void> {
  const libraryId = sanitizeId(lib.id, 'lib');
  const path = `workspaces/${workspaceId}/libraries/${libraryId}`;
  const ref = doc(db, 'workspaces', workspaceId, 'libraries', libraryId);
  try {
    if (isCreate) {
      await setDoc(ref, {
        id: libraryId,
        workspaceId,
        ownerId,
        name: clampString(lib.name, 120, 'Saved Component'),
        category: lib.category || 'Personal',
        elements: sanitizeElementsForFirestore(lib.elements || []).slice(0, 100),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: clampString(lib.name, 120, 'Saved Component'),
        category: lib.category || 'Personal',
        elements: sanitizeElementsForFirestore(lib.elements || []).slice(0, 100),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isCreate ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function createCloudVersionSnapshot(
  workspaceId: string,
  sceneId: string,
  authorId: string,
  authorName: string,
  snapshot: SceneVersionSnapshot
): Promise<void> {
  const versionId = sanitizeId(snapshot.id, 'ver');
  const safeSceneId = sanitizeId(sceneId);
  const path = `workspaces/${workspaceId}/scenes/${safeSceneId}/versions/${versionId}`;
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'scenes', safeSceneId, 'versions', versionId), {
      id: versionId,
      sceneId: safeSceneId,
      workspaceId,
      authorId,
      authorName: clampString(authorName, 120, 'User'),
      label: clampString(snapshot.label, 120, 'Checkpoint'),
      elementCount: Math.min(400, snapshot.elements.length),
      elements: sanitizeElementsForFirestore(snapshot.elements),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function saveCloudComment(
  workspaceId: string,
  sceneId: string,
  authorId: string,
  comment: CommentThread,
  isCreate = true
): Promise<void> {
  const commentId = sanitizeId(comment.id, 'cmt');
  const safeSceneId = sanitizeId(sceneId);
  const path = `workspaces/${workspaceId}/scenes/${safeSceneId}/comments/${commentId}`;
  const ref = doc(db, 'workspaces', workspaceId, 'scenes', safeSceneId, 'comments', commentId);
  const firstMsg = comment.messages[0];
  const safeReplies = comment.messages.slice(1, 51).map((r) => ({
    id: sanitizeId(r.id, 'rep'),
    author: clampString(r.author, 120, 'User'),
    avatarColor: clampString(r.avatarColor, 20, '#6965db'),
    text: clampString(r.text, 500, ''),
    timestamp: clampString(r.timestamp, 40, 'Just now'),
  }));
  try {
    if (isCreate) {
      await setDoc(ref, {
        id: commentId,
        sceneId: safeSceneId,
        workspaceId,
        authorId,
        authorName: clampString(firstMsg?.author, 120, 'User'),
        x: Number.isFinite(comment.x) ? comment.x : 0,
        y: Number.isFinite(comment.y) ? comment.y : 0,
        text: clampString(firstMsg?.text, 1000, 'Comment'),
        resolved: Boolean(comment.resolved),
        replies: safeReplies,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        text: clampString(firstMsg?.text, 1000, 'Comment'),
        resolved: Boolean(comment.resolved),
        replies: safeReplies,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isCreate ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function saveWorkspaceMember(
  workspaceId: string,
  member: WorkspaceMember,
  isCreate = true
): Promise<void> {
  const memberId = sanitizeId(member.id, 'mem');
  const path = `workspaces/${workspaceId}/members/${memberId}`;
  const ref = doc(db, 'workspaces', workspaceId, 'members', memberId);
  try {
    if (isCreate) {
      await setDoc(ref, {
        userId: memberId,
        workspaceId,
        displayName: clampString(member.name, 120, 'Invited Member'),
        email: clampString(member.email, 254, 'member@example.com'),
        role: member.role,
        status: member.status,
        avatarColor: clampString(member.avatarColor, 20, '#6965db'),
        twoFactorEnabled: Boolean(member.twoFactorEnabled),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        role: member.role,
        status: member.status,
        twoFactorEnabled: Boolean(member.twoFactorEnabled),
        displayName: clampString(member.name, 120, 'Member'),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isCreate ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function updateWorkspacePolicies(
  workspaceId: string,
  updates: { name?: string; ssoEnabled?: boolean; domainCaptureEnabled?: boolean; verifiedDomain?: string }
): Promise<void> {
  const path = `workspaces/${workspaceId}`;
  const cleanUpdates: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (typeof updates.name === 'string') {
    cleanUpdates.name = clampString(updates.name, 120, 'Calque Workspace');
  }
  if (typeof updates.ssoEnabled === 'boolean') {
    cleanUpdates.ssoEnabled = updates.ssoEnabled;
  }
  if (typeof updates.domainCaptureEnabled === 'boolean') {
    cleanUpdates.domainCaptureEnabled = updates.domainCaptureEnabled;
  }
  if (typeof updates.verifiedDomain === 'string') {
    cleanUpdates.verifiedDomain = updates.verifiedDomain.trim().slice(0, 120);
  }
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId), cleanUpdates);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function publishPublicShare(
  workspaceId: string,
  ownerId: string,
  scene: SceneDocument,
  shareMode: 'view' | 'edit'
): Promise<string> {
  const shareId = sanitizeId(scene.shareId || `sh_${scene.id}_${Date.now().toString(36)}`);
  const path = `publicShares/${shareId}`;
  const ref = doc(db, 'publicShares', shareId);
  const safeElements = sanitizeElementsForFirestore(scene.elements);
  const safeAppState = {
    viewBackgroundColor: clampString(scene.appState?.viewBackgroundColor, 30, '#fbfbf9'),
    zoom: Number.isFinite(scene.appState?.zoom) ? scene.appState.zoom : 1,
    scrollX: Number.isFinite(scene.appState?.scrollX) ? scene.appState.scrollX : 0,
    scrollY: Number.isFinite(scene.appState?.scrollY) ? scene.appState.scrollY : 0,
    gridSize: scene.appState?.gridSize ?? null,
    gridStyle: scene.appState?.gridStyle || 'dots',
    theme: scene.appState?.theme === 'dark' ? 'dark' : 'light',
    zenModeEnabled: false,
    viewModeEnabled: shareMode === 'view',
    roughBowing: scene.appState?.roughBowing ?? 1,
    hachureGap: scene.appState?.hachureGap ?? 5,
  };
  const shareAppType = scene.appType && SUB_APP_ORDER.includes(scene.appType) ? scene.appType : 'sketch';
  const sharePayload: Record<string, unknown> = {
    title: clampString(scene.title, 160, 'Shared Scene'),
    shareMode,
    appType: shareAppType,
    proposalMarkdown: typeof scene.proposalMarkdown === 'string' ? scene.proposalMarkdown.slice(0, 30000) : '',
    elements: safeElements,
    appState: safeAppState,
    updatedAt: serverTimestamp(),
  };
  const safeShareArchReview = sanitizeMapForFirestore(scene.architectureReview, 20, 120_000);
  if (safeShareArchReview) {
    sharePayload.architectureReview = safeShareArchReview;
  }
  const safeShareStudioData = sanitizeMapForFirestore(scene.studioData, 20, 650_000);
  if (safeShareStudioData) {
    sharePayload.studioData = safeShareStudioData;
  }

  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        shareId,
        workspaceId,
        sceneId: sanitizeId(scene.id),
        ownerId,
        createdAt: serverTimestamp(),
        ...sharePayload,
      });
    } else {
      await updateDoc(ref, sharePayload);
    }
    return shareId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchPublicShare(shareId: string): Promise<SceneDocument | null> {
  const safeId = sanitizeId(shareId);
  const path = `publicShares/${safeId}`;
  try {
    const snap = await getDoc(doc(db, 'publicShares', safeId));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      id: data.sceneId || safeId,
      title: data.title || 'Shared Whiteboard',
      appType: (data.appType as SubAppId) || 'sketch',
      folderId: 'shared',
      tags: ['Shared'],
      updatedAt: formatRelativeTime(data.updatedAt),
      isFavorite: false,
      author: 'Shared Link',
      collaboratorsCount: 2,
      shareMode: data.shareMode || 'view',
      shareId: safeId,
      proposalMarkdown: typeof data.proposalMarkdown === 'string' ? data.proposalMarkdown : undefined,
      architectureReview: data.architectureReview && typeof data.architectureReview === 'object' ? data.architectureReview : undefined,
      studioData: data.studioData && typeof data.studioData === 'object' ? data.studioData : undefined,
      elements: (data.elements || []) as ExcalidrawElement[],
      comments: [],
      appState: data.appState || {
        viewBackgroundColor: '#ffffff',
        zoom: 1,
        scrollX: 0,
        scrollY: 0,
        gridSize: null,
        theme: 'light',
        zenModeEnabled: false,
        viewModeEnabled: data.shareMode === 'view',
        roughBowing: 1,
        hachureGap: 5,
      },
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function loadWorkspaceSnapshot(workspaceId: string): Promise<{
  scenes: SceneDocument[];
  folders: WorkspaceFolder[];
  libraries: LibraryComponent[];
  members: WorkspaceMember[];
  policies: { ssoEnabled: boolean; domainCaptureEnabled: boolean; verifiedDomain: string };
}> {
  const wsSnap = await getDoc(doc(db, 'workspaces', workspaceId));
  const wsData = wsSnap.data();

  const [scenesSnap, foldersSnap, libsSnap, membersSnap] = await Promise.all([
    getDocs(query(collection(db, 'workspaces', workspaceId, 'scenes'), limit(60))),
    getDocs(query(collection(db, 'workspaces', workspaceId, 'folders'), limit(40))),
    getDocs(query(collection(db, 'workspaces', workspaceId, 'libraries'), limit(40))),
    getDocs(query(collection(db, 'workspaces', workspaceId, 'members'), limit(40))),
  ]);

  const scenes: SceneDocument[] = scenesSnap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      title: data.title || 'Untitled Scene',
      appType: (data.appType as SubAppId) || 'sketch',
      folderId: data.folderId || 'folder_arch',
      tags: Array.isArray(data.tags) ? data.tags : [],
      updatedAt: formatRelativeTime(data.updatedAt),
      isFavorite: Boolean(data.isFavorite),
      isTrashed: Boolean(data.isTrashed),
      author: data.authorName || 'Excalidraw User',
      collaboratorsCount: 1,
      shareMode: data.shareMode || 'private',
      shareId: data.shareId || '',
      proposalMarkdown: typeof data.proposalMarkdown === 'string' ? data.proposalMarkdown : undefined,
      architectureReview: data.architectureReview && typeof data.architectureReview === 'object' ? data.architectureReview : undefined,
      studioData: data.studioData && typeof data.studioData === 'object' ? data.studioData : undefined,
      pages: Array.isArray(data.pages)
        ? (data.pages as ScenePage[])
            .filter((p) => Boolean(p && typeof p === 'object' && typeof p.id === 'string'))
            .map((p) => ({
              ...p,
              elements: sanitizeSceneElements(p.elements),
            }))
        : undefined,
      activePageId: typeof data.activePageId === 'string' ? data.activePageId : undefined,
      guides: Array.isArray(data.guides) ? (data.guides as CanvasGuide[]) : undefined,
      bookmarks: Array.isArray(data.bookmarks) ? (data.bookmarks as CameraBookmark[]) : undefined,
      elements: sanitizeSceneElements(data.elements),
      comments: [],
      appState: data.appState || {
        viewBackgroundColor: '#ffffff',
        zoom: 1,
        scrollX: 0,
        scrollY: 0,
        gridSize: null,
        theme: 'light',
        zenModeEnabled: false,
        viewModeEnabled: false,
        roughBowing: 1,
        hachureGap: 5,
      },
    };
  });

  const folders: WorkspaceFolder[] = foldersSnap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      name: data.name || 'Collection',
      parentId: data.parentId || null,
      color: data.color || '#6965db',
      iconName: data.iconName || 'Folder',
    };
  });

  const libraries: LibraryComponent[] = libsSnap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      name: data.name || 'Saved Shapes',
      category: data.category || 'Personal',
      elements: (data.elements || []) as ExcalidrawElement[],
    };
  });

  const members: WorkspaceMember[] = membersSnap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      name: data.displayName || 'Team Member',
      email: data.email || '',
      role: data.role || 'Editor',
      status: data.status || 'Active',
      avatarColor: data.avatarColor || '#6965db',
      twoFactorEnabled: Boolean(data.twoFactorEnabled),
    };
  });

  return {
    scenes,
    folders,
    libraries,
    members,
    policies: {
      ssoEnabled: Boolean(wsData?.ssoEnabled),
      domainCaptureEnabled: Boolean(wsData?.domainCaptureEnabled),
      verifiedDomain: wsData?.verifiedDomain || '',
    },
  };
}

export function subscribeToSceneDetails(
  workspaceId: string,
  sceneId: string,
  onVersions: (versions: SceneVersionSnapshot[]) => void,
  onComments: (comments: CommentThread[]) => void
): Unsubscribe {
  const safeSceneId = sanitizeId(sceneId);
  const versionsPath = `workspaces/${workspaceId}/scenes/${safeSceneId}/versions`;
  const commentsPath = `workspaces/${workspaceId}/scenes/${safeSceneId}/comments`;

  const unsubVersions = onSnapshot(
    query(collection(db, 'workspaces', workspaceId, 'scenes', safeSceneId, 'versions'), limit(25)),
    (snap) => {
      const list: SceneVersionSnapshot[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          label: data.label || 'Checkpoint',
          timestamp: formatRelativeTime(data.createdAt),
          author: data.authorName || 'User',
          elementCount: data.elementCount ?? (data.elements?.length || 0),
          elements: (data.elements || []) as ExcalidrawElement[],
        };
      });
      onVersions(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, versionsPath)
  );

  const unsubComments = onSnapshot(
    query(collection(db, 'workspaces', workspaceId, 'scenes', safeSceneId, 'comments'), limit(50)),
    (snap) => {
      const list: CommentThread[] = snap.docs.map((d) => {
        const data = d.data();
        const createdLabel = formatRelativeTime(data.createdAt);
        const rootMsg = {
          id: `${d.id}_root`,
          author: data.authorName || 'User',
          avatarColor: '#6965db',
          text: data.text || '',
          timestamp: createdLabel,
        };
        const replies = Array.isArray(data.replies)
          ? data.replies.map((r: Record<string, unknown>, idx: number) => ({
              id: String(r.id || `${d.id}_rep_${idx}`),
              author: String(r.author || 'User'),
              avatarColor: String(r.avatarColor || '#1971c2'),
              text: String(r.text || ''),
              timestamp: String(r.timestamp || 'Just now'),
            }))
          : [];
        return {
          id: d.id,
          x: Number(data.x) || 0,
          y: Number(data.y) || 0,
          createdAt: createdLabel,
          resolved: Boolean(data.resolved),
          messages: [rootMsg, ...replies],
        };
      });
      onComments(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, commentsPath)
  );

  return () => {
    unsubVersions();
    unsubComments();
  };
}

export async function deleteCloudComment(
  workspaceId: string,
  sceneId: string,
  commentId: string
): Promise<void> {
  const safeSceneId = sanitizeId(sceneId);
  const safeCommentId = sanitizeId(commentId);
  const path = `workspaces/${workspaceId}/scenes/${safeSceneId}/comments/${safeCommentId}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'scenes', safeSceneId, 'comments', safeCommentId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function loadCloudWorkflowsAndMemory(workspaceId: string): Promise<{
  workflows: ReusableWorkflowSkill[];
  memoryEntries: ProjectMemoryEntry[];
}> {
  const [wfSnap, memSnap] = await Promise.all([
    getDocs(query(collection(db, 'workspaces', workspaceId, 'workflows'), limit(60))),
    getDocs(query(collection(db, 'workspaces', workspaceId, 'memory'), limit(120))),
  ]);

  const workflows: ReusableWorkflowSkill[] = wfSnap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      name: typeof data.name === 'string' ? data.name : 'Custom Workflow',
      purpose: typeof data.purpose === 'string' ? data.purpose : '',
      intent: data.intent || 'suite-build',
      examplePrompt: typeof data.examplePrompt === 'string' ? data.examplePrompt : '',
      inputs: [
        {
          key: 'objective',
          label: 'Objective or prompt',
          type: 'textarea',
          placeholder: 'Describe your specific goal for this run...',
          required: true,
        },
      ],
      steps: Array.isArray(data.steps) ? data.steps : [],
      expectedOutputs: Array.isArray(data.expectedOutputs) ? data.expectedOutputs : [],
      validationRules: Array.isArray(data.validationRules) ? data.validationRules : [],
      version: typeof data.version === 'number' ? data.version : 1,
      isBuiltIn: false,
      updatedAt:
        typeof data.clientUpdatedAt === 'string'
          ? data.clientUpdatedAt
          : data.updatedAt instanceof Timestamp
          ? data.updatedAt.toDate().toISOString()
          : new Date().toISOString(),
      history: Array.isArray(data.history) ? data.history : [],
    };
  });

  const memoryEntries: ProjectMemoryEntry[] = memSnap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      scopeKey: typeof data.scopeKey === 'string' ? data.scopeKey : 'global',
      kind: data.kind || 'decision',
      title: typeof data.title === 'string' ? data.title : 'Note',
      content: typeof data.content === 'string' ? data.content : '',
      tags: Array.isArray(data.tags) ? data.tags : [],
      enabled: data.enabled !== false,
      updatedAt:
        typeof data.clientUpdatedAt === 'string'
          ? data.clientUpdatedAt
          : data.updatedAt instanceof Timestamp
          ? data.updatedAt.toDate().toISOString()
          : new Date().toISOString(),
    };
  });

  return { workflows, memoryEntries };
}

export async function saveCloudWorkflow(
  workspaceId: string,
  ownerId: string,
  workflow: ReusableWorkflowSkill,
  isCreate = false
): Promise<void> {
  if (workflow.isBuiltIn) return;
  const clean = sanitizeWorkflowForCloud(workflow);
  const path = `workspaces/${workspaceId}/workflows/${clean.id}`;
  const ref = doc(db, 'workspaces', workspaceId, 'workflows', clean.id);
  const updatePayload = {
    name: clean.name,
    purpose: clean.purpose,
    intent: clean.intent,
    examplePrompt: clean.examplePrompt,
    steps: clean.steps,
    expectedOutputs: clean.expectedOutputs,
    validationRules: clean.validationRules,
    version: clean.version,
    history: clean.history,
    clientUpdatedAt: clean.clientUpdatedAt,
    updatedAt: serverTimestamp(),
  };
  const createPayload = {
    id: clean.id,
    workspaceId,
    ownerId,
    ...updatePayload,
    createdAt: serverTimestamp(),
  };

  try {
    if (isCreate) {
      await setDoc(ref, createPayload);
    } else {
      try {
        await updateDoc(ref, updatePayload);
      } catch (updateErr) {
        const errCode = (updateErr as { code?: string })?.code;
        if (
          errCode === 'not-found' ||
          (updateErr instanceof Error && /not-found|no document to update/i.test(updateErr.message))
        ) {
          await setDoc(ref, createPayload);
        } else {
          throw updateErr;
        }
      }
    }
  } catch (err) {
    handleFirestoreError(err, isCreate ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteCloudWorkflow(workspaceId: string, workflowId: string): Promise<void> {
  const safeId = sanitizeId(workflowId, 'wf');
  const path = `workspaces/${workspaceId}/workflows/${safeId}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'workflows', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveCloudMemoryEntry(
  workspaceId: string,
  ownerId: string,
  entry: ProjectMemoryEntry,
  isCreate = false
): Promise<void> {
  const clean = sanitizeMemoryEntryForCloud(entry);
  const path = `workspaces/${workspaceId}/memory/${clean.id}`;
  const ref = doc(db, 'workspaces', workspaceId, 'memory', clean.id);
  const updatePayload = {
    scopeKey: clean.scopeKey,
    kind: clean.kind,
    title: clean.title,
    content: clean.content,
    tags: clean.tags,
    enabled: clean.enabled,
    clientUpdatedAt: clean.updatedAt,
    updatedAt: serverTimestamp(),
  };
  const createPayload = {
    id: clean.id,
    workspaceId,
    ownerId,
    ...updatePayload,
    createdAt: serverTimestamp(),
  };

  try {
    if (isCreate) {
      await setDoc(ref, createPayload);
    } else {
      try {
        await updateDoc(ref, updatePayload);
      } catch (updateErr) {
        const errCode = (updateErr as { code?: string })?.code;
        if (
          errCode === 'not-found' ||
          (updateErr instanceof Error && /not-found|no document to update/i.test(updateErr.message))
        ) {
          await setDoc(ref, createPayload);
        } else {
          throw updateErr;
        }
      }
    }
  } catch (err) {
    handleFirestoreError(err, isCreate ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteCloudMemoryEntry(workspaceId: string, entryId: string): Promise<void> {
  const safeId = sanitizeId(entryId, 'mem');
  const path = `workspaces/${workspaceId}/memory/${safeId}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'memory', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function loadUserPreferences(userId: string): Promise<WorkspacePreferencesRecord | null> {
  const safeUid = sanitizeId(userId);
  const path = `users/${safeUid}/preferences/workspace`;
  try {
    const snap = await getDoc(doc(db, 'users', safeUid, 'preferences', 'workspace'));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      theme: data.theme === 'dark' ? 'dark' : 'light',
      aiSpeedProfile: normalizeAiSpeedProfile(data.aiSpeedProfile),
      updatedAt:
        data.updatedAt instanceof Timestamp
          ? data.updatedAt.toDate().toISOString()
          : undefined,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveUserPreferences(
  userId: string,
  prefs: Pick<WorkspacePreferencesRecord, 'theme' | 'aiSpeedProfile'>
): Promise<void> {
  const safeUid = sanitizeId(userId);
  const path = `users/${safeUid}/preferences/workspace`;
  const ref = doc(db, 'users', safeUid, 'preferences', 'workspace');
  const payload = {
    uid: safeUid,
    theme: prefs.theme === 'dark' ? 'dark' : 'light',
    aiSpeedProfile: normalizeAiSpeedProfile(prefs.aiSpeedProfile),
    updatedAt: serverTimestamp(),
  };
  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, payload);
    } else {
      await updateDoc(ref, {
        theme: payload.theme,
        aiSpeedProfile: payload.aiSpeedProfile,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}


