import { ExcalidrawElement, Point, RemoteCollaborator } from '../types/excalidraw';

interface CollabHandlers {
  onPeersChange: (peers: RemoteCollaborator[]) => void;
  onRemoteElements: (elements: ExcalidrawElement[]) => void;
  onConnectionChange?: (connected: boolean) => void;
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
          } else if (msg.type === 'user:joined' && msg.peer) {
            this.peers.set(msg.peer.clientId, { ...msg.peer, lastSeen: Date.now() });
            this.emitPeers();
          } else if (msg.type === 'user:left' && msg.clientId) {
            this.peers.delete(msg.clientId);
            this.emitPeers();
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

  public sendCursor(point: Point, selectedIds: string[] = [], laserPoint: Point | null = null) {
    const now = Date.now();
    if (now - this.lastCursorEmit < 45) return;
    this.lastCursorEmit = now;
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(
        JSON.stringify({
          type: 'cursor:moved',
          x: Math.round(point.x),
          y: Math.round(point.y),
          selectedIds,
          laserPoint,
        })
      );
    }
  }

  public sendElements(elements: ExcalidrawElement[]) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(
        JSON.stringify({
          type: 'scene:update',
          elements,
        })
      );
    }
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
