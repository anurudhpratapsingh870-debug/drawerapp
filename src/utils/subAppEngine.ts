import {
  SceneDocument,
  SubAppId,
  WorkspaceComplexityMode,
  WorkspaceTierMode,
} from '../types/excalidraw';

export interface SubAppDefinition {
  id: SubAppId;
  name: string;
  shortTagline: string;
  description: string;
  defaultTitle: string;
  primaryWorkflow: string;
  accentHex: string;
}

export const SUB_APP_DEFINITIONS: Record<SubAppId, SubAppDefinition> = {
  sketch: {
    id: 'sketch',
    name: 'Sketch',
    shortTagline: 'Hand-drawn whiteboard & wireframes',
    description:
      'Pure Excalidraw-style visual thinking studio with freehand ink, hachure textures, custom palettes, component libraries, and canvas comments.',
    defaultTitle: 'Untitled Sketch',
    primaryWorkflow: 'Visual notes, UI wireframes & storyboards',
    accentHex: '#2563EB',
  },
  workshop: {
    id: 'workshop',
    name: 'Workshop',
    shortTagline: 'Team ideation, timer & dot-voting',
    description:
      'Facilitator-ready collaborative board with pastel stickies, sprint retros, 2×2 priority matrices, countdown timer, blind brainstorm, and dot-voting.',
    defaultTitle: 'Team Workshop Board',
    primaryWorkflow: 'Brainstorms, retros & prioritization',
    accentHex: '#4F46E5',
  },
  architect: {
    id: 'architect',
    name: 'Architect',
    shortTagline: 'System maps, models, proposals & reviews',
    description:
      'IT architecture and engineering workbench combining C4/Cloud/ERD maps, live asset inventory models, architecture RFC proposals, and governance rules.',
    defaultTitle: 'Architecture Specification',
    primaryWorkflow: 'Cloud diagrams, data models & design reviews',
    accentHex: '#0F172A',
  },
};

export const SUB_APP_ORDER: SubAppId[] = ['sketch', 'workshop', 'architect'];

export function subAppToComplexityMode(app: SubAppId): WorkspaceTierMode {
  if (app === 'sketch') return 'sketch';
  if (app === 'workshop') return 'workshop';
  return 'pro';
}

export function complexityModeToSubApp(mode?: WorkspaceComplexityMode): SubAppId {
  if (mode === 'sketch' || mode === 'simple' || mode === 'focus') return 'sketch';
  if (mode === 'workshop') return 'workshop';
  return 'architect';
}

export function resolveSceneSubApp(
  scene: Pick<SceneDocument, 'appType' | 'appState' | 'tags' | 'elements'>
): SubAppId {
  if (scene.appType === 'sketch' || scene.appType === 'workshop' || scene.appType === 'architect') {
    return scene.appType;
  }
  if (scene.appState?.complexityMode) {
    return complexityModeToSubApp(scene.appState.complexityMode);
  }
  const tagText = (scene.tags || []).join(' ').toLowerCase();
  if (
    tagText.includes('brainstorm') ||
    tagText.includes('retro') ||
    tagText.includes('sprint') ||
    tagText.includes('workshop')
  ) {
    return 'workshop';
  }
  if (
    tagText.includes('architecture') ||
    tagText.includes('c4') ||
    tagText.includes('erd') ||
    tagText.includes('infra')
  ) {
    return 'architect';
  }
  const hasStickyMajority =
    scene.elements.length > 0 &&
    scene.elements.filter((e) => !e.isDeleted && e.type === 'sticky').length >=
      Math.max(2, Math.ceil(scene.elements.filter((e) => !e.isDeleted).length * 0.45));
  if (hasStickyMajority) return 'workshop';

  const hasArchPrimitives = scene.elements.some(
    (e) =>
      !e.isDeleted &&
      (Boolean(e.iconKey) ||
        e.shapeVariant === 'vpc-boundary' ||
        e.shapeVariant === 'erd-table' ||
        e.shapeVariant === 'c4-container')
  );
  if (hasArchPrimitives) return 'architect';

  return 'sketch';
}
