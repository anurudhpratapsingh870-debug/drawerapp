import { ExcalidrawElement, Point, RemoteCollaborator } from '../types/excalidraw';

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

interface CollabHandlers {
  onPeersChange: (peers: RemoteCollaborator[]) => void;
  onRemoteElements: (elements: ExcalidrawElement[]) => void;
  onConnectionChange?: (connected: boolean) => void;
  onTimerState?: (state: RemoteTimerState) => void;
  onSpotlightChange?: (spotlightPeerId: string | null) => void;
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
  private lastCursorEmit = 0;

  constructor(roomId: string, userName: string, handlers: CollabHandlers) {
    this.roomId = roomId;
    this.clientId = `peer_${Math.random().toString(36).slice(2, 10)}`;
    this.userName = userName || 'Guest';
    this.userColor = PEER_COLORS[Math.floor(Math.random() * PEER_COLORS.length)];
    this.handlers = handlers;
    this.connect();
  }

  public getClientId(): string {
    return this.clientId;
  }

  private connect() {
    if (this.closedManually || typeof window === 'undefined') return;
    try {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${protocol}//${window.location.host}/ws/collab`;
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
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
            if (Array.isArray(msg.elements) && msg.elements.length > 0) {
              this.handlers.onRemoteElements(msg.elements);
            }
            if (msg.timerState) {
              this.handlers.onTimerState?.(msg.timerState);
            }
            if ('spotlightPeerId' in msg) {
              this.handlers.onSpotlightChange?.(msg.spotlightPeerId || null);
            }
            if (Array.isArray(msg.raisedHands)) {
              this.handlers.onRaisedHandsChange?.(msg.raisedHands);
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
            this.handlers.onRemoteElements(msg.elements);
          } else if (msg.type === 'facilitation:timer' && msg.timerState) {
            this.handlers.onTimerState?.(msg.timerState);
          } else if (msg.type === 'facilitation:spotlight') {
            this.handlers.onSpotlightChange?.(msg.spotlightPeerId || null);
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

      ws.onclose = () => {
        this.handlers.onConnectionChange?.(false);
        if (!this.closedManually) {
          this.reconnectTimer = window.setTimeout(() => this.connect(), 2500);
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
    this.sendRaw({
      type: 'scene:update',
      elements,
    });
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
    this.ws?.close();
    this.ws = null;
  }
}
