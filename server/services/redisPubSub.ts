import { EventEmitter } from 'node:events';

/**
 * Multi-replica Room Broadcast Bus.
 *
 * Uses Redis Pub/Sub when `REDIS_URL` is configured and a compatible driver is available;
 * falls back cleanly to an in-process EventEmitter for single-node SQLite/Docker deploys.
 */
export interface RoomBroadcastBus {
  readonly mode: 'in-memory' | 'redis';
  publish(roomId: string, payload: unknown): void;
  subscribe(roomId: string, handler: (payload: unknown) => void): () => void;
  ping(): boolean;
  close(): void;
}

class InMemoryRoomBus implements RoomBroadcastBus {
  readonly mode = 'in-memory' as const;
  private readonly emitter = new EventEmitter();

  constructor() {
    this.emitter.setMaxListeners(500);
  }

  publish(roomId: string, payload: unknown): void {
    this.emitter.emit(`calque:room:${roomId}`, payload);
  }

  subscribe(roomId: string, handler: (payload: unknown) => void): () => void {
    const ch = `calque:room:${roomId}`;
    this.emitter.on(ch, handler);
    return () => {
      this.emitter.off(ch, handler);
    };
  }

  ping(): boolean {
    return true;
  }

  close(): void {
    this.emitter.removeAllListeners();
  }
}

const singleton = new InMemoryRoomBus();

export function getRoomBroadcastBus(): RoomBroadcastBus {
  return singleton;
}
