/**
 * High Five proximity collision physics & Cursor Chat formatting engine.
 * FigJam parity: When two collaborator cursors move within proximity (<42px),
 * high five celebration fires with clap haptics and confetti/emote bursts.
 */

export const HIGH_FIVE_DISTANCE_THRESHOLD = 42;
export const HIGH_FIVE_COOLDOWN_MS = 3500;

export interface Point2D {
  x: number;
  y: number;
}

export interface EmoteParticle {
  id: string;
  emoji: string;
  leftPct: number;
  driftPx: number;
}

/**
 * Calculates Euclidean distance between two cursor positions.
 */
export function getCursorDistance(p1: Point2D, p2: Point2D): number {
  return Math.hypot(p1.x - p2.x, p1.y - p2.y);
}

/**
 * Determines whether two cursors collide within the High Five proximity threshold.
 */
export function isHighFiveCollision(
  p1: Point2D,
  p2: Point2D,
  thresholdPx = HIGH_FIVE_DISTANCE_THRESHOLD
): boolean {
  if (p1.x === 0 && p1.y === 0) return false;
  if (p2.x === 0 && p2.y === 0) return false;
  return getCursorDistance(p1, p2) <= thresholdPx;
}

/**
 * Checks proximity against cooldown history to prevent multi-fire on continuous contact.
 */
export function shouldTriggerHighFive(
  peerId: string,
  localPos: Point2D,
  peerPos: Point2D,
  cooldownRecord: Record<string, number>,
  now = Date.now(),
  cooldownMs = HIGH_FIVE_COOLDOWN_MS
): boolean {
  if (!isHighFiveCollision(localPos, peerPos)) {
    return false;
  }
  const lastFired = cooldownRecord[peerId] || 0;
  return now - lastFired >= cooldownMs;
}

/**
 * Generates celebration emote particles centered around the collision point.
 */
export function generateHighFiveBurst(
  baseId: string,
  centerLeftPct: number
): EmoteParticle[] {
  const emojis = ['🙏', '💥', '✨', '🎉'];
  const boundedCenter = Math.max(8, Math.min(92, centerLeftPct));
  return emojis.map((emoji, idx) => ({
    id: `${baseId}-hf-${idx}`,
    emoji,
    leftPct: Number((boundedCenter + (idx - 1.5) * 3).toFixed(2)),
    driftPx: (idx % 2 === 0 ? 1 : -1) * (18 + idx * 8),
  }));
}

/**
 * Cleans and truncates cursor chat text for canvas bubble display.
 */
export function formatCursorChatBubble(rawText: string, maxLen = 140): string {
  const cleaned = rawText.trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1)}…`;
}
