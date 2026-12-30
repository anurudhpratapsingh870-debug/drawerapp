import * as Y from 'yjs';
import {
  CollabRoomClient,
  type CollabConnectionStatus,
} from '../services/collabClient';
import type { Point, RemoteCollaborator } from '../types/excalidraw';
import {
  createDefaultDeckState,
  type DeckAudioTrack,
  type DeckBrandKit,
  type DeckPinnedComment,
  type DeckReviewRoomConfig,
  type DeckSharePermissions,
  type DeckSlide,
  type DeckState,
  type DeckApprovalState,
} from './deckEngine';

export const DECK_SLIDES_MAP_KEY = 'deckSlidesMap';
export const DECK_SLIDE_ORDER_KEY = 'deckSlideOrder';
export const DECK_META_MAP_KEY = 'deckMetaMap';
export const DECK_COMMENTS_MAP_KEY = 'deckCommentsMap';

const DECK_META_KEYS = [
  'masterSlides',
  'audioTrack',
  'brandKit',
  'theme',
  'approval',
  'shareSettings',
  'reviewRoom',
  'formatId',
  'canvasWidth',
  'canvasHeight',
  'showPageNumbers',
  'showFooterBar',
] as const;

type DeckMetaKey = (typeof DECK_META_KEYS)[number];

export type DeckCollabState = DeckState & {
  theme?: string;
};

export interface DeckCollabApplyOptions {
  preserveSlideIds?: Iterable<string>;
  preserveCommentIds?: Iterable<string>;
}

export interface DeckCollabMergeOptions {
  unsyncedSlideIds?: Iterable<string>;
  unsyncedCommentIds?: Iterable<string>;
  hydratedFromRoom?: boolean;
}

export interface DeckCollabMergeResult {
  mergedState: DeckCollabState;
  localSlidesPreserved: string[];
  changed: boolean;
}

export function getDeckRoomId(sceneId: string): string {
  const cleaned = String(sceneId || '').trim();
  if (!cleaned) return 'deck:default';
  return cleaned.startsWith('deck:') ? cleaned : `deck:${cleaned}`;
}

function stableJson(val: unknown): string {
  if (val === undefined) return 'undefined';
  if (val === null || typeof val !== 'object') return JSON.stringify(val);
  if (Array.isArray(val)) {
    return `[${val.map((item) => stableJson(item)).join(',')}]`;
  }
  const obj = val as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableJson(obj[k])}`).join(',')}}`;
}

function safeJsonParse<T>(raw: unknown): T | null {
  if (typeof raw !== 'string' || !raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function clonePlain<T>(val: T): T {
  if (val === null || val === undefined || typeof val !== 'object') return val;
  return JSON.parse(JSON.stringify(val)) as T;
}

function getMetaValue(state: DeckCollabState, key: DeckMetaKey): unknown {
  switch (key) {
    case 'masterSlides':
      return state.masterSlides;
    case 'audioTrack':
      return state.audioTrack;
    case 'brandKit':
      return state.brandKit;
    case 'theme':
      return state.theme;
    case 'approval':
      return state.approval;
    case 'shareSettings':
      return state.shareSettings;
    case 'reviewRoom':
      return state.reviewRoom;
    case 'formatId':
      return state.formatId;
    case 'canvasWidth':
      return state.canvasWidth;
    case 'canvasHeight':
      return state.canvasHeight;
    case 'showPageNumbers':
      return state.showPageNumbers;
    case 'showFooterBar':
      return state.showFooterBar;
  }
}

export function computeDeckSyncDigest(state: DeckCollabState): string {
  return stableJson({
    slides: state.slides || [],
    comments: state.comments || [],
    masterSlides: state.masterSlides,
    audioTrack: state.audioTrack,
    brandKit: state.brandKit,
    theme: state.theme,
    approval: state.approval,
    shareSettings: state.shareSettings,
    reviewRoom: state.reviewRoom,
    formatId: state.formatId,
    canvasWidth: state.canvasWidth,
    canvasHeight: state.canvasHeight,
    showPageNumbers: state.showPageNumbers,
    showFooterBar: state.showFooterBar,
  });
}

export function hasDeckDataInYDoc(doc: Y.Doc): boolean {
  const slidesMap = doc.getMap<string>(DECK_SLIDES_MAP_KEY);
  const slideOrder = doc.getArray<string>(DECK_SLIDE_ORDER_KEY);
  const metaMap = doc.getMap<string>(DECK_META_MAP_KEY);
  const commentsMap = doc.getMap<string>(DECK_COMMENTS_MAP_KEY);
  return (
    slidesMap.size > 0 ||
    slideOrder.length > 0 ||
    metaMap.size > 0 ||
    commentsMap.size > 0
  );
}

/**
 * Applies a local DeckState snapshot into the shared Y.Doc structures
 * (`deckSlidesMap`, `deckSlideOrder`, `deckMetaMap`, `deckCommentsMap`)
 * with stable-JSON diffing so unchanged entries never trigger echo updates.
 */
export function applyLocalDeckStateToYDoc(
  doc: Y.Doc,
  deckState: DeckCollabState,
  origin: unknown = 'local',
  options: DeckCollabApplyOptions = {}
): boolean {
  const slidesMap = doc.getMap<string>(DECK_SLIDES_MAP_KEY);
  const slideOrder = doc.getArray<string>(DECK_SLIDE_ORDER_KEY);
  const metaMap = doc.getMap<string>(DECK_META_MAP_KEY);
  const commentsMap = doc.getMap<string>(DECK_COMMENTS_MAP_KEY);

  const preserveSlides = new Set(options.preserveSlideIds || []);
  const preserveComments = new Set(options.preserveCommentIds || []);
  let changed = false;

  doc.transact(() => {
    const incomingSlideIds = new Set<string>();
    const desiredOrder: string[] = [];

    for (const slide of deckState.slides || []) {
      if (!slide || !slide.id) continue;
      if (incomingSlideIds.has(slide.id)) continue;
      incomingSlideIds.add(slide.id);
      desiredOrder.push(slide.id);

      const prevParsed = safeJsonParse<DeckSlide>(slidesMap.get(slide.id));
      if (!prevParsed || stableJson(prevParsed) !== stableJson(slide)) {
        slidesMap.set(slide.id, JSON.stringify(slide));
        changed = true;
      }
    }

    for (const existingId of Array.from(slidesMap.keys())) {
      if (!incomingSlideIds.has(existingId)) {
        if (preserveSlides.has(existingId)) {
          desiredOrder.push(existingId);
        } else {
          slidesMap.delete(existingId);
          changed = true;
        }
      }
    }

    const currentOrder = slideOrder.toArray();
    const orderChanged =
      currentOrder.length !== desiredOrder.length ||
      currentOrder.some((id, idx) => id !== desiredOrder[idx]);
    if (orderChanged) {
      if (slideOrder.length > 0) {
        slideOrder.delete(0, slideOrder.length);
      }
      if (desiredOrder.length > 0) {
        slideOrder.insert(0, desiredOrder);
      }
      changed = true;
    }

    for (const key of DECK_META_KEYS) {
      const val = getMetaValue(deckState, key);
      if (val === undefined) continue;
      const prevRaw = metaMap.get(key);
      const prevParsed = prevRaw !== undefined ? safeJsonParse<unknown>(prevRaw) : undefined;
      if (prevRaw === undefined || stableJson(prevParsed) !== stableJson(val)) {
        metaMap.set(key, JSON.stringify(val));
        changed = true;
      }
    }

    const incomingCommentIds = new Set<string>();
    for (const comment of deckState.comments || []) {
      if (!comment || !comment.id) continue;
      incomingCommentIds.add(comment.id);
      const prevParsed = safeJsonParse<DeckPinnedComment>(commentsMap.get(comment.id));
      if (!prevParsed || stableJson(prevParsed) !== stableJson(comment)) {
        commentsMap.set(comment.id, JSON.stringify(comment));
        changed = true;
      }
    }

    for (const existingCommentId of Array.from(commentsMap.keys())) {
      if (!incomingCommentIds.has(existingCommentId) && !preserveComments.has(existingCommentId)) {
        commentsMap.delete(existingCommentId);
        changed = true;
      }
    }
  }, origin);

  return changed;
}

/**
 * Reads the shared Deck state out of `doc`. Returns `null` if the Y.Doc
 * does not contain any Deck entries yet.
 */
export function readDeckStateFromYDoc(
  doc: Y.Doc,
  fallbackState?: DeckCollabState
): DeckCollabState | null {
  if (!hasDeckDataInYDoc(doc)) {
    return null;
  }

  const slidesMap = doc.getMap<string>(DECK_SLIDES_MAP_KEY);
  const slideOrder = doc.getArray<string>(DECK_SLIDE_ORDER_KEY);
  const metaMap = doc.getMap<string>(DECK_META_MAP_KEY);
  const commentsMap = doc.getMap<string>(DECK_COMMENTS_MAP_KEY);

  const base = clonePlain(fallbackState || createDefaultDeckState('blank')) as DeckCollabState;
  const seenIds = new Set<string>();
  const orderedSlides: DeckSlide[] = [];

  for (const slideId of slideOrder.toArray()) {
    if (!slideId || seenIds.has(slideId)) continue;
    const parsed = safeJsonParse<DeckSlide>(slidesMap.get(slideId));
    if (parsed && typeof parsed.id === 'string') {
      seenIds.add(slideId);
      orderedSlides.push(parsed);
    }
  }

  // Append any concurrent peer slides present in deckSlidesMap not yet listed in deckSlideOrder
  const trailingIds = Array.from(slidesMap.keys())
    .filter((id) => !seenIds.has(id))
    .sort((a, b) => a.localeCompare(b));
  for (const slideId of trailingIds) {
    const parsed = safeJsonParse<DeckSlide>(slidesMap.get(slideId));
    if (parsed && typeof parsed.id === 'string') {
      seenIds.add(slideId);
      orderedSlides.push(parsed);
    }
  }

  const comments: DeckPinnedComment[] = [];
  commentsMap.forEach((raw) => {
    const parsed = safeJsonParse<DeckPinnedComment>(raw);
    if (parsed && typeof parsed.id === 'string') {
      comments.push(parsed);
    }
  });
  comments.sort((a, b) => {
    const cmp = (a.createdAt || '').localeCompare(b.createdAt || '');
    return cmp !== 0 ? cmp : a.id.localeCompare(b.id);
  });

  const nextState: DeckCollabState = {
    ...base,
    slides: orderedSlides.length > 0 || slidesMap.size > 0 ? orderedSlides : base.slides,
    comments: commentsMap.size > 0 ? comments : [],
  };

  const readMeta = <T>(key: DeckMetaKey): T | undefined => {
    if (!metaMap.has(key)) return undefined;
    const raw = metaMap.get(key);
    if (raw === undefined) return undefined;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return undefined;
    }
  };

  const masterSlides = readMeta<DeckSlide[]>('masterSlides');
  if (masterSlides !== undefined) nextState.masterSlides = masterSlides;

  const audioTrack = readMeta<DeckAudioTrack | null>('audioTrack');
  if (audioTrack !== undefined) nextState.audioTrack = audioTrack;

  const brandKit = readMeta<DeckBrandKit>('brandKit');
  if (brandKit !== undefined) nextState.brandKit = brandKit;

  const theme = readMeta<string>('theme');
  if (theme !== undefined) nextState.theme = theme;

  const approval = readMeta<DeckApprovalState>('approval');
  if (approval !== undefined) nextState.approval = approval;

  const shareSettings = readMeta<DeckSharePermissions>('shareSettings');
  if (shareSettings !== undefined) nextState.shareSettings = shareSettings;

  const reviewRoom = readMeta<DeckReviewRoomConfig>('reviewRoom');
  if (reviewRoom !== undefined) nextState.reviewRoom = reviewRoom;

  const formatId = readMeta<string>('formatId');
  if (formatId !== undefined) nextState.formatId = formatId;

  const canvasWidth = readMeta<number>('canvasWidth');
  if (canvasWidth !== undefined) nextState.canvasWidth = canvasWidth;

  const canvasHeight = readMeta<number>('canvasHeight');
  if (canvasHeight !== undefined) nextState.canvasHeight = canvasHeight;

  const showPageNumbers = readMeta<boolean>('showPageNumbers');
  if (showPageNumbers !== undefined) nextState.showPageNumbers = showPageNumbers;

  const showFooterBar = readMeta<boolean>('showFooterBar');
  if (showFooterBar !== undefined) nextState.showFooterBar = showFooterBar;

  return nextState;
}

/**
 * Merges remote Y.Doc state into `localState`, gracefully preserving any local
 * unsynced slides (either explicitly tracked in `unsyncedSlideIds` or created
 * locally prior to initial room hydration).
 */
export function mergeDeckStatesFromYDoc(
  localState: DeckCollabState,
  doc: Y.Doc,
  options: DeckCollabMergeOptions = {}
): DeckCollabMergeResult {
  const remoteState = readDeckStateFromYDoc(doc, localState);
  if (!remoteState) {
    return {
      mergedState: localState,
      localSlidesPreserved: [],
      changed: false,
    };
  }

  const unsyncedSlideSet = new Set(options.unsyncedSlideIds || []);
  const unsyncedCommentSet = new Set(options.unsyncedCommentIds || []);
  const hydrated = Boolean(options.hydratedFromRoom);

  const remoteSlideIds = new Set((remoteState.slides || []).map((s) => s.id));
  const localSlidesPreserved: string[] = [];
  const mergedSlides = [...(remoteState.slides || [])];

  (localState.slides || []).forEach((localSlide, localIdx) => {
    if (!localSlide || !localSlide.id) return;
    const isUnsynced = unsyncedSlideSet.has(localSlide.id) || !hydrated;
    if (isUnsynced && !remoteSlideIds.has(localSlide.id)) {
      const insertAt = Math.max(0, Math.min(mergedSlides.length, localIdx));
      mergedSlides.splice(insertAt, 0, clonePlain(localSlide));
      remoteSlideIds.add(localSlide.id);
      localSlidesPreserved.push(localSlide.id);
    }
  });

  const remoteComments = [...(remoteState.comments || [])];
  const remoteCommentIds = new Set(remoteComments.map((c) => c.id));
  for (const localComment of localState.comments || []) {
    if (!localComment || !localComment.id) continue;
    const isUnsynced = unsyncedCommentSet.has(localComment.id) || !hydrated;
    if (isUnsynced && !remoteCommentIds.has(localComment.id)) {
      remoteComments.push(clonePlain(localComment));
      remoteCommentIds.add(localComment.id);
    }
  }

  const mergedState: DeckCollabState = {
    ...remoteState,
    slides: mergedSlides,
    comments: remoteComments,
  };

  return {
    mergedState,
    localSlidesPreserved,
    changed: computeDeckSyncDigest(mergedState) !== computeDeckSyncDigest(localState),
  };
}

export interface DeckCollabClientAdapter {
  getYDoc: () => Y.Doc;
  getClientId: () => string;
  getRoomId: () => string;
  sendCursor: (
    point: Point,
    selectedIds?: string[],
    laserPoint?: Point | null,
    slideId?: string
  ) => void;
  updateIdentity: (next: { name?: string; uniqueId?: string; color?: string }) => void;
  reconnectNow: () => void;
  disconnect: () => void;
}

export interface CreateDeckCollabSessionOptions {
  sceneId: string;
  userName: string;
  initialDeckState?: DeckCollabState;
  identity?: { uniqueId?: string; color?: string };
  onRemoteDeckState: (
    nextState: DeckCollabState,
    meta: { preservedSlideIds: string[]; doc: Y.Doc }
  ) => void;
  onPeersChange?: (peers: RemoteCollaborator[]) => void;
  onConnectionChange?: (connected: boolean) => void;
  onStatusChange?: (status: CollabConnectionStatus) => void;
  onPeerJoined?: (peer: RemoteCollaborator) => void;
  onPeerLeft?: (clientId: string, name?: string) => void;
  createClient?: (
    roomId: string,
    userName: string,
    handlers: {
      onPeersChange: (peers: RemoteCollaborator[]) => void;
      onRemoteElements: () => void;
      onYDocSync: (doc: Y.Doc) => void;
      onConnectionChange?: (connected: boolean) => void;
      onStatusChange?: (status: CollabConnectionStatus) => void;
      onPeerJoined?: (peer: RemoteCollaborator) => void;
      onPeerLeft?: (clientId: string, name?: string) => void;
    },
    identity?: { uniqueId?: string; color?: string }
  ) => DeckCollabClientAdapter;
}

export interface DeckCollabSession {
  roomId: string;
  getClientId: () => string;
  getYDoc: () => Y.Doc;
  pushLocalDeckState: (nextState: DeckCollabState) => boolean;
  sendCursor: (point: Point, selectedIds?: string[], slideId?: string, laserPoint?: Point | null) => void;
  updateIdentity: (next: { name?: string; uniqueId?: string; color?: string }) => void;
  reconnectNow: () => void;
  disconnect: () => void;
  isConnected: () => boolean;
  isHydrated: () => boolean;
}

/**
 * Creates a CRDT-backed real-time Deck collaboration session bound to room `"deck:" + sceneId`.
 * Guards against infinite echo loops between local React state updates and incoming Y.Doc updates
 * while preserving unsynced local slides when joining or reconnecting.
 */
export function createDeckCollabSession(
  options: CreateDeckCollabSessionOptions
): DeckCollabSession {
  const roomId = getDeckRoomId(options.sceneId);
  let latestLocalState: DeckCollabState = options.initialDeckState
    ? clonePlain(options.initialDeckState)
    : createDefaultDeckState('blank');
  let lastAppliedDigest = computeDeckSyncDigest(latestLocalState);
  let isApplyingRemote = false;
  let connected = false;
  let hydrated = false;

  const knownSyncedSlideIds = new Set<string>();
  const unsyncedSlideIds = new Set<string>(
    (latestLocalState.slides || []).map((s) => s.id).filter(Boolean)
  );
  const unsyncedCommentIds = new Set<string>(
    (latestLocalState.comments || []).map((c) => c.id).filter(Boolean)
  );

  const handleYDocSync = (doc: Y.Doc) => {
    isApplyingRemote = true;
    try {
      const hasRemoteData = hasDeckDataInYDoc(doc);
      if (!hasRemoteData) {
        // Seed empty room with current local state once connected/hydrated
        hydrated = true;
        applyLocalDeckStateToYDoc(doc, latestLocalState, 'local');
        for (const s of latestLocalState.slides || []) {
          if (s.id) {
            knownSyncedSlideIds.add(s.id);
            unsyncedSlideIds.delete(s.id);
          }
        }
        for (const c of latestLocalState.comments || []) {
          if (c.id) unsyncedCommentIds.delete(c.id);
        }
        lastAppliedDigest = computeDeckSyncDigest(latestLocalState);
        return;
      }

      const { mergedState, localSlidesPreserved, changed } = mergeDeckStatesFromYDoc(
        latestLocalState,
        doc,
        {
          unsyncedSlideIds,
          unsyncedCommentIds,
          hydratedFromRoom: hydrated,
        }
      );

      hydrated = true;

      if (localSlidesPreserved.length > 0) {
        applyLocalDeckStateToYDoc(doc, mergedState, 'local');
      }

      for (const s of mergedState.slides || []) {
        if (s.id) {
          knownSyncedSlideIds.add(s.id);
          unsyncedSlideIds.delete(s.id);
        }
      }
      for (const c of mergedState.comments || []) {
        if (c.id) unsyncedCommentIds.delete(c.id);
      }

      latestLocalState = mergedState;
      lastAppliedDigest = computeDeckSyncDigest(mergedState);

      if (changed) {
        options.onRemoteDeckState(mergedState, {
          preservedSlideIds: localSlidesPreserved,
          doc,
        });
      }
    } finally {
      isApplyingRemote = false;
    }
  };

  const handlers = {
    onPeersChange: (peers: RemoteCollaborator[]) => options.onPeersChange?.(peers),
    onRemoteElements: () => undefined,
    onYDocSync: handleYDocSync,
    onConnectionChange: (isConn: boolean) => {
      connected = isConn;
      options.onConnectionChange?.(isConn);
    },
    onStatusChange: (status: CollabConnectionStatus) => options.onStatusChange?.(status),
    onPeerJoined: (peer: RemoteCollaborator) => options.onPeerJoined?.(peer),
    onPeerLeft: (clientId: string, name?: string) => options.onPeerLeft?.(clientId, name),
  };

  const client: DeckCollabClientAdapter = options.createClient
    ? options.createClient(roomId, options.userName, handlers, options.identity)
    : new CollabRoomClient(roomId, options.userName, handlers, options.identity);

  return {
    roomId,
    getClientId: () => client.getClientId(),
    getYDoc: () => client.getYDoc(),
    pushLocalDeckState: (nextState: DeckCollabState) => {
      if (isApplyingRemote) return false;
      const nextDigest = computeDeckSyncDigest(nextState);
      if (nextDigest === lastAppliedDigest) return false;

      // Track slides added while offline/disconnected so reconnect merge preserves them
      if (!connected || !hydrated) {
        for (const s of nextState.slides || []) {
          if (s.id && !knownSyncedSlideIds.has(s.id)) {
            unsyncedSlideIds.add(s.id);
          }
        }
        for (const c of nextState.comments || []) {
          if (c.id) unsyncedCommentIds.add(c.id);
        }
      }

      latestLocalState = clonePlain(nextState);
      lastAppliedDigest = nextDigest;

      const applied = applyLocalDeckStateToYDoc(client.getYDoc(), nextState, 'local');
      if (connected && hydrated) {
        for (const s of nextState.slides || []) {
          if (s.id) {
            knownSyncedSlideIds.add(s.id);
            unsyncedSlideIds.delete(s.id);
          }
        }
        unsyncedCommentIds.clear();
      }
      return applied;
    },
    sendCursor: (
      point: Point,
      selectedIds: string[] = [],
      slideId?: string,
      laserPoint: Point | null = null
    ) => {
      client.sendCursor(point, selectedIds, laserPoint, slideId);
    },
    updateIdentity: (next) => client.updateIdentity(next),
    reconnectNow: () => client.reconnectNow(),
    disconnect: () => client.disconnect(),
    isConnected: () => connected,
    isHydrated: () => hydrated,
  };
}
