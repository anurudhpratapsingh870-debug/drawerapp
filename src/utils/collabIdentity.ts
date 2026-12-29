/**
 * Persistent Collaborator Identity & Live Room URL Utilities.
 * Zero-sign-in-wall Unique ID (`CLQ-XXXX-XXXX`) + optional Google identity override
 * so two browsers always join and identify each other cleanly inside Trace, Huddle, and Schema.
 */

export interface CollabIdentity {
  uniqueId: string;
  displayName: string;
  color: string;
  updatedAt: number;
}

export const COLLAB_IDENTITY_STORAGE_KEY = 'calque_collab_identity_v1';

export const COLLAB_IDENTITY_COLORS = [
  '#3b4be0', // cobalt
  '#059669', // emerald
  '#d97706', // amber
  '#e11d48', // rose
  '#7c3aed', // violet
  '#0891b2', // cyan
] as const;

const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

function randomToken(length: number): string {
  const bytes = new Uint8Array(length);
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let out = '';
  for (let i = 0; i < length; i++) {
    out += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return out;
}

export function generateUniqueCollabId(): string {
  return `CLQ-${randomToken(4)}-${randomToken(4)}`;
}

export function generateLiveRoomCode(): string {
  return `RM-${randomToken(4)}-${randomToken(4)}`;
}

export function sanitizeRoomCode(raw: string | null | undefined): string {
  if (!raw) return '';
  let candidate = raw.trim();
  // Allow pasting a full invite URL into "Join by Room Code"
  if (/^https?:\/\//i.test(candidate)) {
    try {
      const parsed = new URL(candidate);
      const qRoom = parsed.searchParams.get('room');
      if (qRoom) candidate = qRoom;
      else {
        const seg = parsed.pathname.split('/').filter(Boolean);
        const roomIdx = seg.indexOf('room');
        if (roomIdx >= 0 && seg[roomIdx + 1]) candidate = seg[roomIdx + 1];
      }
    } catch {
      // fall back to direct sanitization
    }
  }
  return candidate.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 96);
}

export function readRoomIdFromLocation(search?: string, pathname?: string): string | null {
  try {
    const s = search ?? (typeof window !== 'undefined' ? window.location.search : '');
    const p = pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '');
    if (s) {
      const params = new URLSearchParams(s);
      const fromQuery = sanitizeRoomCode(params.get('room'));
      if (fromQuery) return fromQuery;
    }
    if (p) {
      const parts = p.split('/').filter(Boolean);
      const roomIdx = parts.indexOf('room');
      if (roomIdx >= 0 && parts[roomIdx + 1]) {
        const fromPath = sanitizeRoomCode(parts[roomIdx + 1]);
        if (fromPath) return fromPath;
      }
    }
  } catch {
    // ignore invalid URLs
  }
  return null;
}

export function buildLiveRoomInviteUrl(
  roomId: string,
  origin?: string,
  pathname?: string
): string {
  const safeRoom = sanitizeRoomCode(roomId) || generateLiveRoomCode();
  const baseOrigin = origin ?? (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000');
  const basePath = pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '/app/sketch');
  const url = new URL(basePath || '/app/sketch', baseOrigin);
  url.searchParams.set('room', safeRoom);
  return url.toString();
}

export function loadOrCreateCollabIdentity(): CollabIdentity {
  try {
    const raw = typeof window !== 'undefined' ? window.localStorage.getItem(COLLAB_IDENTITY_STORAGE_KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CollabIdentity>;
      if (typeof parsed.uniqueId === 'string' && parsed.uniqueId.trim().length >= 4) {
        return {
          uniqueId: parsed.uniqueId.trim().slice(0, 32),
          displayName:
            typeof parsed.displayName === 'string' && parsed.displayName.trim()
              ? parsed.displayName.trim().slice(0, 48)
              : `Creator ${parsed.uniqueId.slice(-4)}`,
          color:
            typeof parsed.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.color)
              ? parsed.color
              : COLLAB_IDENTITY_COLORS[0],
          updatedAt: Number(parsed.updatedAt) || Date.now(),
        };
      }
    }
  } catch {
    // fall through to creating fresh identity
  }
  const uniqueId = generateUniqueCollabId();
  const colorIdx = Math.floor(Math.random() * COLLAB_IDENTITY_COLORS.length);
  const created: CollabIdentity = {
    uniqueId,
    displayName: `Creator ${uniqueId.slice(-4)}`,
    color: COLLAB_IDENTITY_COLORS[colorIdx],
    updatedAt: Date.now(),
  };
  saveCollabIdentity(created);
  return created;
}

export function saveCollabIdentity(identity: CollabIdentity): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(COLLAB_IDENTITY_STORAGE_KEY, JSON.stringify(identity));
    }
  } catch {
    // ignore storage quota errors
  }
}

export function getInitials(name: string): string {
  const parts = (name || 'U').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return (parts[0]?.slice(0, 2) || 'U').toUpperCase();
}
