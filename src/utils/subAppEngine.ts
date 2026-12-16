import {
  SceneDocument,
  SubAppId,
  WorkspaceComplexityMode,
  WorkspaceTierMode,
} from '../types/excalidraw';

export type SubAppCategory = 'create' | 'align' | 'engineer';

export interface SubAppDefinition {
  id: SubAppId;
  slug: string;
  number: string;
  name: string;
  fullName: string;
  category: SubAppCategory;
  categoryLabel: string;
  shortTagline: string;
  description: string;
  defaultTitle: string;
  primaryWorkflow: string;
  accentHex: string;
  blockBg: string;
  blockClass: string;
  isInverse?: boolean;
  isCoreStudio: boolean;
  buildPhase: string;
}

export const SUB_APP_DEFINITIONS: Record<SubAppId, SubAppDefinition> = {
  sketch: {
    id: 'sketch',
    slug: 'trace',
    number: '01',
    name: 'Trace',
    fullName: 'Calque Trace',
    category: 'create',
    categoryLabel: 'Create & Design',
    shortTagline: 'Freehand flows & wireframes',
    description:
      'Pure visual thinking studio with freehand ink, hachure textures, custom palettes, component libraries, and canvas comments.',
    defaultTitle: 'Untitled Trace',
    primaryWorkflow: 'Visual notes, UI wireframes & storyboards',
    accentHex: '#4F46E5',
    blockBg: '#dceeb1',
    blockClass: 'figma-block-lime',
    isCoreStudio: true,
    buildPhase: 'Core Studio',
  },
  workshop: {
    id: 'workshop',
    slug: 'huddle',
    number: '02',
    name: 'Huddle',
    fullName: 'Calque Huddle',
    category: 'align',
    categoryLabel: 'Align & Plan',
    shortTagline: 'Sticky notes, voting & retros',
    description:
      'Facilitator-ready collaborative board with pastel stickies, sprint retros, 2×2 priority matrices, countdown timer, blind brainstorm, and dot-voting.',
    defaultTitle: 'Team Huddle Board',
    primaryWorkflow: 'Brainstorms, retros & prioritization',
    accentHex: '#FF5A1F',
    blockBg: '#f4ecd6',
    blockClass: 'figma-block-navy',
    isInverse: true,
    isCoreStudio: true,
    buildPhase: 'Core Studio',
  },
  architect: {
    id: 'architect',
    slug: 'schema',
    number: '03',
    name: 'Schema',
    fullName: 'Calque Schema',
    category: 'engineer',
    categoryLabel: 'Engineer & Operate',
    shortTagline: 'Cloud maps, ERD & spec docs',
    description:
      'IT architecture and engineering workbench combining C4/Cloud/ERD maps, live asset inventory models, architecture RFC proposals, and governance rules.',
    defaultTitle: 'Schema Specification',
    primaryWorkflow: 'Cloud diagrams, data models & design reviews',
    accentHex: '#2563EB',
    blockBg: '#f3c9b6',
    blockClass: 'figma-block-coral',
    isCoreStudio: true,
    buildPhase: 'Core Studio',
  },
  plan: {
    id: 'plan',
    slug: 'plan',
    number: '04',
    name: 'Plan',
    fullName: 'Calque Plan',
    category: 'align',
    categoryLabel: 'Align & Plan',
    shortTagline: 'Roadmaps, Kanban & dependencies',
    description:
      'Spatial execution studio unifying Gantt roadmaps, Kanban sprint boards, cross-team PI dependency grids, and structured tables backed by live tracker sync.',
    defaultTitle: 'Q3 Delivery Roadmap',
    primaryWorkflow: 'Roadmaps, sprints, capacity & dependency tracking',
    accentHex: '#0F766E',
    blockBg: '#c8e6cd',
    blockClass: 'figma-block-lime',
    isCoreStudio: false,
    buildPhase: 'Phase 2 Studio',
  },
  frame: {
    id: 'frame',
    slug: 'frame',
    number: '05',
    name: 'Frame',
    fullName: 'Calque Frame',
    category: 'create',
    categoryLabel: 'Create & Design',
    shortTagline: 'UI design & clickable prototypes',
    description:
      'Structured interface studio with responsive device artboards, auto-layout UI components, interactive prototype noodles, clickable preview player, and React/Tailwind inspect.',
    defaultTitle: 'Mobile & Web UI Prototype',
    primaryWorkflow: 'UI artboards, clickable flows & Dev Inspect',
    accentHex: '#6D28D9',
    blockBg: '#e4dcf7',
    blockClass: 'figma-block-lime',
    isCoreStudio: false,
    buildPhase: 'Phase 3 Studio',
  },
  flow: {
    id: 'flow',
    slug: 'flow',
    number: '06',
    name: 'Flow',
    fullName: 'Calque Flow',
    category: 'engineer',
    categoryLabel: 'Engineer & Operate',
    shortTagline: 'BPMN swimlanes & logic simulation',
    description:
      'Operations and business process studio featuring multi-actor BPMN 2.0 swimlanes, deterministic graph linting, step-through cycle-time simulation, and live SOP generation.',
    defaultTitle: 'Order-to-Cash Process Flow',
    primaryWorkflow: 'BPMN 2.0 swimlanes, bottleneck simulation & SOPs',
    accentHex: '#0369A1',
    blockBg: '#d8e6f8',
    blockClass: 'figma-block-coral',
    isCoreStudio: false,
    buildPhase: 'Phase 4 Studio',
  },
  atlas: {
    id: 'atlas',
    slug: 'atlas',
    number: '07',
    name: 'Atlas',
    fullName: 'Calque Atlas',
    category: 'create',
    categoryLabel: 'Create & Design',
    shortTagline: 'Mind maps, trees & decision matrices',
    description:
      'Keyboard-first spatial knowledge studio switching seamlessly between radial mind maps, org trees, linear outlines, Markdown sidecar notes, and weighted decision matrices.',
    defaultTitle: 'Product Strategy Atlas',
    primaryWorkflow: 'Mind maps, research synthesis & decision trees',
    accentHex: '#B45309',
    blockBg: '#f4ecd6',
    blockClass: 'figma-block-lime',
    isCoreStudio: false,
    buildPhase: 'Phase 5 Studio',
  },
  deck: {
    id: 'deck',
    slug: 'deck',
    number: '08',
    name: 'Deck',
    fullName: 'Calque Deck',
    category: 'align',
    categoryLabel: 'Align & Plan',
    shortTagline: 'Live presentations & walkthroughs',
    description:
      'Interactive presentation studio where slides embed live, zoomable Calque boards instead of static screenshots—complete with presenter notes, polls, and async walkthroughs.',
    defaultTitle: 'Executive Product Review Deck',
    primaryWorkflow: 'Live-portal slides, presenter mode & async talktracks',
    accentHex: '#BE123C',
    blockBg: '#f3c9b6',
    blockClass: 'figma-block-navy',
    isInverse: true,
    isCoreStudio: false,
    buildPhase: 'Phase 6 Studio',
  },
};

export const SUB_APP_ORDER: SubAppId[] = [
  'sketch',
  'workshop',
  'architect',
  'plan',
  'frame',
  'flow',
  'atlas',
  'deck',
];

export const CORE_SUB_APP_ORDER: SubAppId[] = ['sketch', 'workshop', 'architect'];
export const CATALOG_SUB_APP_ORDER: SubAppId[] = ['plan', 'frame', 'flow', 'atlas', 'deck'];

const ALL_VALID_SUB_APPS = new Set<string>(SUB_APP_ORDER);

export function subAppToComplexityMode(app: SubAppId): WorkspaceTierMode {
  if (app === 'sketch' || app === 'frame' || app === 'atlas') return 'sketch';
  if (app === 'workshop' || app === 'plan' || app === 'deck') return 'workshop';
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
  if (scene.appType && ALL_VALID_SUB_APPS.has(scene.appType)) {
    return scene.appType;
  }
  if (scene.appState?.complexityMode) {
    return complexityModeToSubApp(scene.appState.complexityMode);
  }
  const tagText = (scene.tags || []).join(' ').toLowerCase();
  if (tagText.includes('roadmap') || tagText.includes('kanban') || tagText.includes('plan')) {
    return 'plan';
  }
  if (tagText.includes('prototype') || tagText.includes('ui design') || tagText.includes('frame')) {
    return 'frame';
  }
  if (tagText.includes('bpmn') || tagText.includes('sop') || tagText.includes('process')) {
    return 'flow';
  }
  if (tagText.includes('mind map') || tagText.includes('atlas') || tagText.includes('decision tree')) {
    return 'atlas';
  }
  if (tagText.includes('deck') || tagText.includes('pitch') || tagText.includes('slides')) {
    return 'deck';
  }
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
