import type { SceneDocument, SubAppId } from '../types/excalidraw';

import previewFrame from '../../calque-studio/assets/studio-frame.jpg';
import previewDeck from '../../calque-studio/assets/studio-deck.jpg';
import previewPlan from '../../calque-studio/assets/studio-plan.jpg';
import previewFlow from '../../calque-studio/assets/studio-flow.jpg';
import previewAtlas from '../../calque-studio/assets/studio-atlas.jpg';
import previewSchema from '../../calque-studio/assets/studio-schema.jpg';
import previewHuddle from '../../calque-studio/assets/studio-huddle.jpg';
import previewTrace from '../../calque-studio/assets/studio-trace.jpg';

const THUMB_STORAGE_PREFIX = 'calque_scene_thumb_v1:';
const THUMB_INDEX_KEY = 'calque_scene_thumb_index_v1';
const MAX_CACHED_THUMBS = 36;
const MAX_THUMB_CHARS = 110_000;

const STUDIO_SHOWCASE_IMAGES: Record<SubAppId, string> = {
  frame: previewFrame,
  deck: previewDeck,
  plan: previewPlan,
  flow: previewFlow,
  atlas: previewAtlas,
  architect: previewSchema,
  workshop: previewHuddle,
  sketch: previewTrace,
};

function readIndex(): string[] {
  try {
    const raw = localStorage.getItem(THUMB_INDEX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function writeIndex(ids: string[]): void {
  try {
    localStorage.setItem(THUMB_INDEX_KEY, JSON.stringify(ids));
  } catch {
    // storage full or unavailable
  }
}

/**
 * Returns a cached live raster snapshot (WebP/JPEG data URL) captured from the user's
 * actual studio canvas, if available.
 */
export function getSceneThumbnail(sceneId: string): string | null {
  if (!sceneId || typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(`${THUMB_STORAGE_PREFIX}${sceneId}`);
    return raw && raw.startsWith('data:image/') ? raw : null;
  } catch {
    return null;
  }
}

/**
 * Persists a compressed canvas snapshot (capped <= 110 KB) with LRU eviction.
 */
export function saveSceneThumbnail(sceneId: string, dataUrl: string): boolean {
  if (!sceneId || !dataUrl.startsWith('data:image/') || dataUrl.length > MAX_THUMB_CHARS) {
    return false;
  }
  if (typeof window === 'undefined') return false;
  try {
    localStorage.setItem(`${THUMB_STORAGE_PREFIX}${sceneId}`, dataUrl);
    const nextIndex = [sceneId, ...readIndex().filter((id) => id !== sceneId)];
    while (nextIndex.length > MAX_CACHED_THUMBS) {
      const evicted = nextIndex.pop();
      if (evicted) localStorage.removeItem(`${THUMB_STORAGE_PREFIX}${evicted}`);
    }
    writeIndex(nextIndex);
    return true;
  } catch {
    return false;
  }
}

/**
 * Captures a crisp 16:9 scaled thumbnail from a live HTMLCanvasElement without blocking interaction.
 */
export function captureCanvasThumbnail(
  sceneId: string,
  sourceCanvas: HTMLCanvasElement | null,
  backgroundColor = '#faf9f6'
): boolean {
  if (!sourceCanvas || sourceCanvas.width === 0 || sourceCanvas.height === 0) return false;
  try {
    const targetW = 640;
    const targetH = 360;
    const out = document.createElement('canvas');
    out.width = targetW;
    out.height = targetH;
    const ctx = out.getContext('2d');
    if (!ctx) return false;
    ctx.fillStyle = backgroundColor;
    ctx.fillRect(0, 0, targetW, targetH);
    const scale = Math.min(targetW / sourceCanvas.width, targetH / sourceCanvas.height);
    const drawW = sourceCanvas.width * scale;
    const drawH = sourceCanvas.height * scale;
    ctx.drawImage(sourceCanvas, (targetW - drawW) / 2, (targetH - drawH) / 2, drawW, drawH);
    const webp = out.toDataURL('image/webp', 0.8);
    if (webp.length <= MAX_THUMB_CHARS) {
      return saveSceneThumbnail(sceneId, webp);
    }
    const jpeg = out.toDataURL('image/jpeg', 0.72);
    return saveSceneThumbnail(sceneId, jpeg);
  } catch {
    return false;
  }
}

/**
 * Resolves a crisp high-DPI showcase image strictly for unmodified/seeded starter scenes,
 * so Home previews look polished while edited user scenes show real live captures/SVG.
 */
export function getStudioShowcasePreview(scene: SceneDocument): string | null {
  const app = scene.appType || 'architect';
  return STUDIO_SHOWCASE_IMAGES[app] || null;
}

export function isLikelyStarterScene(scene: SceneDocument): boolean {
  const id = scene.id || '';
  return (
    id.startsWith('scene_starter_') ||
    id.startsWith('scene_seed_') ||
    id.startsWith('scene_suite_') ||
    id.startsWith('scene_plan_') ||
    id.startsWith('scene_frame_') ||
    id.startsWith('scene_deck_') ||
    id.startsWith('scene_flow_') ||
    id.startsWith('scene_atlas_') ||
    id.includes('saas_wireframe') ||
    id.includes('sprint_retro') ||
    id.includes('delivery_roadmap') ||
    id.includes('cloud_arch')
  );
}
