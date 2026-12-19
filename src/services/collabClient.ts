import * as Y from 'yjs';
import {
  BreakoutAnnouncement,
  BreakoutSessionState,
  CommentThread,
  ExcalidrawElement,
  HuddleCaptionEntry,
  Point,
  RemoteCollaborator,
  ScenePage,
} from '../types/excalidraw';
import {
  applyCommentsToYDoc,
  applyElementsToYDoc,
  applyYUpdateBase64,
  encodeStateVectorBase64,
  extractCommentsFromYDoc,
  extractElementsFromYDoc,
  uint8ToBase64,
} from '../utils/yjsCollabEngine';
import { getClientAuthToken } from './clientAuth';

export interface RemoteTimerState {
  running: boolean;
  secondsRemaining: number;
  updatedBy?: string;
}

export interface RaisedHandPeer {
  clientId: string;
  name: string;
  raisedAt: number;
}

export interface RemoteRtcSignal {
  type: 'rtc:offer' | 'rtc:answer' | 'rtc:ice' | 'rtc:media-state';
  fromClientId: string;
  fromName?: string;
  targetClientId?: string;
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
  audioMuted?: boolean;
  screenSharing?: boolean;
}

export interface RemoteSummonPayload {
  fromClientId: string;
  fromName: string;
  x: number;
  y: number;
  zoom: number;
  pageId?: string;
}

interface CollabHandlers {
  onPeersChange: (peers: RemoteCollaborator[]) => void;
  onRemoteElements: (elements: ExcalidrawElement[]) => void;
  onRemoteComments?: (comments: CommentThread[]) => void;
  onConnectionChange?: (connected: boolean) => void;
  onTimerState?: (state: RemoteTimerState) => void;
  onSpotlightChange?: (
    spotlightPeerId: string | null,
    meta?: { followerCount?: number; leaderName?: string; takenOver?: boolean }
  ) => void;
  onFollowerCountChange?: (followerCount: number) => void;
  onSummon?: (payload: RemoteSummonPayload) => void;
  onBreakoutState?: (session: BreakoutSessionState | null, pages?: ScenePage[]) => void;
  onBreakoutBroadcast?: (announcement: BreakoutAnnouncement) => void;
  onHuddleCaption?: (entry: HuddleCaptionEntry) => void;
  onRaisedHandsChange?: (hands: RaisedHandPeer[]) => void;
  onEmote?: (payload: { clientId: string; name: string; emoji: string }) => void;
  onCursorChat?: (payload: { clientId: string; name: string; text: string }) => void;
  onRtcSignal?: (signal: RemoteRtcSignal) => void;
}

const PEER_COLORS = ['#e03131', '#2f9e44', '#1971c2', '#f08c00', '#6965db', '#ae3ec9'];

export class CollabRoomClient {
  private ws: WebSocket | null = null;
  private roomId: string;
  private clientId: string;
  private userName: string;
  private userColor: string;
  private handlers: CollabHandlers;
  private peers = new Map<string, RemoteCollaborator>();
  private closedManually = false;
  private reconnectTimer: number | null = null;
  private reconnectAttempts = 0;
  private lastCursorEmit = 0;
  private forceTokenRefresh = false;
  private ydoc: Y.Doc;
  private hydratedFromRoom = false;
  private handleOnline = () => {
    if (this.closedManually) return;
    if (!this.ws || this.ws.readyState === WebSocket.CLOSED) {
      this.reconnectAttempts = 0;
      void this.connect();
    }
  };

  constructor(roomId: string, userName: string, handlers: CollabHandlers) {
    this.roomId = roomId;
    this.clientId = `peer_${Math.random().toString(36).slice(2, 10)}`;
    this.userName = userName || 'Guest';
    this.userColor = PEER_COLORS[Math.floor(Math.random() * PEER_COLORS.length)];
    this.handlers = handlers;
    this.ydoc = new Y.Doc();

    this.ydoc.on('update', (update: Uint8Array, origin: unknown) => {
      if (origin !== 'local') return;
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
      this.sendRaw({
        type: 'yjs:update',
        update: uint8ToBase64(update),
      });
    });

    if (typeof window !== 'undefined') {
      window.addEventListener('online', this.handleOnline);
    }
    void this.connect();
  }

  public getClientId(): string {
    return this.clientId;
  }

  private async connect() {
    if (this.closedManually || typeof window === 'undefined') return;
    try {
      const token = await getClientAuthToken(this.forceTokenRefresh);
      this.forceTokenRefresh = false;
      if (this.closedManually) return;

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const tokenQuery = token ? `?token=${encodeURIComponent(token)}` : '';
      const url = `${protocol}//${window.location.host}/ws/collab${tokenQuery}`;
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        this.reconnectAttempts = 0;
        this.hydratedFromRoom = false;
        this.handlers.onConnectionChange?.(true);
        ws.send(
          JSON.stringify({
            type: 'room:join',
            roomId: this.roomId,
            clientId: this.clientId,
            name: this.userName,
            color: this.userColor,
          })
        );
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'room:init') {
            this.peers.clear();
            if (Array.isArray(msg.peers)) {
              for (const p of msg.peers) {
                this.peers.set(p.clientId, { ...p, lastSeen: Date.now() });
              }
            }
            this.emitPeers();

            if (typeof msg.yjsUpdate === 'string' && msg.yjsUpdate.length > 0) {
              applyYUpdateBase64(this.ydoc, msg.yjsUpdate, 'remote');
              const mergedEls = extractElementsFromYDoc(this.ydoc);
              if (mergedEls.length > 0) {
                this.handlers.onRemoteElements(mergedEls);
              }
              const mergedComments = extractCommentsFromYDoc(this.ydoc);
              if (mergedComments.length > 0) {
                this.handlers.onRemoteComments?.(mergedComments);
              }
            } else {
              if (Array.isArray(msg.elements) && msg.elements.length > 0) {
                applyElementsToYDoc(this.ydoc, msg.elements, 'remote');
                this.handlers.onRemoteElements(msg.elements);
              }
              if (Array.isArray(msg.comments) && msg.comments.length > 0) {
                applyCommentsToYDoc(this.ydoc, msg.comments, 'remote');
                this.handlers.onRemoteComments?.(msg.comments);
              }
            }

            // Perform Yjs state-vector sync handshake to reconcile any local offline edits
            ws.send(
              JSON.stringify({
                type: 'yjs:sync-step1',
                stateVector: encodeStateVectorBase64(this.ydoc),
              })
            );
            this.hydratedFromRoom = true;

            if (msg.breakoutState) {
              this.handlers.onBreakoutState?.(msg.breakoutState, msg.breakoutPages || undefined);
            }
            if (msg.timerState) {
              this.handlers.onTimerState?.(msg.timerState);
            }
            if ('spotlightPeerId' in msg) {
              this.handlers.onSpotlightChange?.(msg.spotlightPeerId || null, {
                followerCount: Number(msg.followerCount) || 0,
              });
            }
            if (typeof msg.followerCount === 'number') {
              this.handlers.onFollowerCountChange?.(msg.followerCount);
            }
            if (Array.isArray(msg.raisedHands)) {
              this.handlers.onRaisedHandsChange?.(msg.raisedHands);
            }
          } else if (
            (msg.type === 'yjs:sync-step2' || msg.type === 'yjs:update') &&
            typeof msg.update === 'string'
          ) {
            const beforeEls = extractElementsFromYDoc(this.ydoc);
            const beforeComments = extractCommentsFromYDoc(this.ydoc);
            applyYUpdateBase64(this.ydoc, msg.update, 'remote');
            const afterEls = extractElementsFromYDoc(this.ydoc);
            const afterComments = extractCommentsFromYDoc(this.ydoc);
            if (JSON.stringify(afterEls) !== JSON.stringify(beforeEls) && afterEls.length >= 0) {
              if (afterEls.length > 0 || beforeEls.length > 0) {
                this.handlers.onRemoteElements(afterEls);
              }
            }
            if (JSON.stringify(afterComments) !== JSON.stringify(beforeComments)) {
              this.handlers.onRemoteComments?.(afterComments);
            }
          } else if (msg.type === 'user:joined' && msg.peer) {
            this.peers.set(msg.peer.clientId, { ...msg.peer, lastSeen: Date.now() });
            this.emitPeers();
          } else if (msg.type === 'user:left' && msg.clientId) {
            this.peers.delete(msg.clientId);
            this.emitPeers();
            if (Array.isArray(msg.raisedHands)) {
              this.handlers.onRaisedHandsChange?.(msg.raisedHands);
            }
          } else if (msg.type === 'cursor:moved' && msg.clientId) {
            this.peers.set(msg.clientId, {
              clientId: msg.clientId,
              name: msg.name || 'Collaborator',
              color: msg.color || '#6965db',
              x: Number(msg.x) || 0,
              y: Number(msg.y) || 0,
              laserPoint: msg.laserPoint || null,
              selectedIds: Array.isArray(msg.selectedIds) ? msg.selectedIds : [],
              lastSeen: Date.now(),
            });
            this.emitPeers();
          } else if (msg.type === 'scene:update' && Array.isArray(msg.elements)) {
            applyElementsToYDoc(this.ydoc, msg.elements, 'remote');
            this.handlers.onRemoteElements(msg.elements);
          } else if (msg.type === 'comment:sync' && Array.isArray(msg.comments)) {
            applyCommentsToYDoc(this.ydoc, msg.comments, 'remote');
            this.handlers.onRemoteComments?.(msg.comments);
          } else if (msg.type === 'facilitation:timer' && msg.timerState) {
            this.handlers.onTimerState?.(msg.timerState);
          } else if (msg.type === 'facilitation:spotlight') {
            this.handlers.onSpotlightChange?.(msg.spotlightPeerId || null, {
              followerCount: typeof msg.followerCount === 'number' ? msg.followerCount : undefined,
              leaderName: typeof msg.leaderName === 'string' ? msg.leaderName : undefined,
              takenOver: Boolean(msg.takenOver),
            });
          } else if (msg.type === 'facilitation:follower-count') {
            this.handlers.onFollowerCountChange?.(Number(msg.followerCount) || 0);
          } else if (msg.type === 'facilitation:summon') {
            this.handlers.onSummon?.({
              fromClientId: msg.fromClientId,
              fromName: msg.fromName || 'Facilitator',
              x: Number(msg.x) || 0,
              y: Number(msg.y) || 0,
              zoom: Number(msg.zoom) || 1,
              pageId: typeof msg.pageId === 'string' ? msg.pageId : undefined,
            });
          } else if (msg.type === 'breakout:state') {
            this.handlers.onBreakoutState?.(msg.breakoutState || null, msg.breakoutPages || undefined);
          } else if (msg.type === 'breakout:broadcast' && msg.announcement) {
            this.handlers.onBreakoutBroadcast?.(msg.announcement);
          } else if (msg.type === 'rtc:caption' && msg.caption) {
            this.handlers.onHuddleCaption?.(msg.caption);
          } else if (msg.type === 'facilitation:raise-hand' && Array.isArray(msg.raisedHands)) {
            this.handlers.onRaisedHandsChange?.(msg.raisedHands);
          } else if (msg.type === 'facilitation:emote' && msg.emoji) {
            this.handlers.onEmote?.({
              clientId: msg.clientId,
              name: msg.name || 'Collaborator',
              emoji: String(msg.emoji),
            });
          } else if (msg.type === 'cursor:chat' && msg.text) {
            this.handlers.onCursorChat?.({
              clientId: msg.clientId,
              name: msg.name || 'Collaborator',
              text: String(msg.text),
            });
          } else if (
            typeof msg.type === 'string' &&
            msg.type.startsWith('rtc:') &&
            msg.fromClientId &&
            msg.fromClientId !== this.clientId
          ) {
            this.handlers.onRtcSignal?.(msg as RemoteRtcSignal);
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onclose = (ev) => {
        this.handlers.onConnectionChange?.(false);
        if (ev.code === 4401) {
          this.forceTokenRefresh = true;
        }
        if (!this.closedManually) {
          if (this.reconnectAttempts >= 5) return;
          const delayMs = Math.min(2500 * Math.pow(2, this.reconnectAttempts), 30_000);
          this.reconnectAttempts += 1;
          this.reconnectTimer = window.setTimeout(() => {
            void this.connect();
          }, delayMs);
        }
      };

      ws.onerror = () => {
        ws.close();
      };
    } catch {
      // gracefully degrade if WS unavailable
    }
  }

  private emitPeers() {
    this.handlers.onPeersChange(Array.from(this.peers.values()));
  }

  private sendRaw(payload: Record<string, unknown>) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  public sendCursor(point: Point, selectedIds: string[] = [], laserPoint: Point | null = null) {
    const now = Date.now();
    if (now - this.lastCursorEmit < 45) return;
    this.lastCursorEmit = now;
    this.sendRaw({
      type: 'cursor:moved',
      x: Math.round(point.x),
      y: Math.round(point.y),
      selectedIds,
      laserPoint,
    });
  }

  public sendElements(elements: ExcalidrawElement[]) {
    if (!this.hydratedFromRoom && elements.length === 0) return;
    applyElementsToYDoc(this.ydoc, elements, 'local');
  }

  public sendCommentsSync(comments: CommentThread[]) {
    applyCommentsToYDoc(this.ydoc, comments, 'local');
  }

  public sendTimerState(timerState: RemoteTimerState) {
    this.sendRaw({
      type: 'facilitation:timer',
      timerState,
    });
  }

  public sendSpotlight(active: boolean) {
    this.sendRaw({
      type: 'facilitation:spotlight',
      active,
    });
  }

  public sendFollowState(following: boolean) {
    this.sendRaw({
      type: 'facilitation:follow-state',
      following,
    });
  }

  public sendSummonAll(x: number, y: number, zoom: number, pageId?: string) {
    this.sendRaw({
      type: 'facilitation:summon',
      x,
      y,
      zoom,
      pageId,
    });
  }

  public sendTakeLead() {
    this.sendRaw({
      type: 'facilitation:take-lead',
    });
  }

  public sendBreakoutState(breakoutState: BreakoutSessionState | null, breakoutPages?: ScenePage[]) {
    this.sendRaw({
      type: 'breakout:state',
      breakoutState,
      breakoutPages,
    });
  }

  public sendBreakoutBroadcast(announcement: BreakoutAnnouncement) {
    this.sendRaw({
      type: 'breakout:broadcast',
      announcement,
    });
  }

  public sendHuddleCaption(caption: HuddleCaptionEntry) {
    this.sendRaw({
      type: 'rtc:caption',
      caption,
    });
  }

  public sendRaiseHand(raised: boolean) {
    this.sendRaw({
      type: 'facilitation:raise-hand',
      raised,
    });
  }

  public sendEmote(emoji: string) {
    this.sendRaw({
      type: 'facilitation:emote',
      emoji,
    });
  }

  public sendCursorChat(text: string) {
    this.sendRaw({
      type: 'cursor:chat',
      text: text.slice(0, 140),
    });
  }

  public sendRtcSignal(signal: Omit<RemoteRtcSignal, 'fromClientId' | 'fromName'>) {
    this.sendRaw({
      ...signal,
      fromClientId: this.clientId,
      fromName: this.userName,
    });
  }

  public disconnect() {
    this.closedManually = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', this.handleOnline);
    }
    this.ws?.close();
    this.ws = null;
    this.ydoc.destroy();
  }
}
