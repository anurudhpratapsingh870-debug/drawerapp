import type {
  ExcalidrawElement,
  SceneDocument,
  SubAppId,
} from '../types/excalidraw';
import { createExcalidrawElement } from './excalidrawEngine';
import { computePlanMetrics, hydratePlanState } from './planEngine';
import { estimateCloudCost, extractBillableCloudNodes } from './schemaEngine';
import { hydrateFlowState, lintFlowProcess } from './flowEngine';
import { auditArtboardAccessibility, hydrateFrameState } from './frameEngine';
import { resolveSceneSubApp, SUB_APP_DEFINITIONS } from './subAppEngine';

// =============================================================================
// LIVE UNIFIED GRAPH KERNEL ACROSS ALL 8 CALQUE STUDIOS
// Unites: Brand Kits + Multi-Mode Variables + Master Symbols + Bi-Directional Portals
// =============================================================================

export type VariableModeId = 'light' | 'dark' | 'high-contrast' | 'compact';

export interface BrandKitConfig {
  id: string;
  name: string;
  tagline: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  surfaceColor: string;
  surfaceAltColor: string;
  inkColor: string;
  mutedInkColor: string;
  headingFont: string;
  bodyFont: string;
  monoFont: string;
  fontFamilyId: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  cornerRadiusPx: number;
  voiceTone: string;
  bannedBuzzwords: string[];
  lockedByAdmin?: boolean;
}

export interface LiveGraphVariable {
  key: string; // e.g. "monthly_cloud_cost" (referenced as $monthly_cloud_cost)
  label: string;
  value: string;
  sourceStudio: SubAppId | 'workspace';
  editable?: boolean;
}

export interface MasterSymbolEntry {
  id: string;
  name: string;
  category: 'UI Component' | 'Brand Graphic' | 'Architecture Block' | 'Slide Widget';
  sourceStudio: SubAppId;
  templateElement: ExcalidrawElement;
  updatedAt: string;
}

export interface CrossStudioPortalLink {
  id: string;
  sourceSceneId: string;
  sourceApp: SubAppId;
  targetSceneId: string;
  title: string;
  lastSyncedAt: string;
}

export interface UnifiedGraphState {
  activeBrandKitId: string;
  brandKits: BrandKitConfig[];
  variableMode: VariableModeId;
  customVariables: LiveGraphVariable[];
  masterSymbols: MasterSymbolEntry[];
  portalLinks: CrossStudioPortalLink[];
}

export const PRESET_BRAND_KITS: BrandKitConfig[] = [
  {
    id: 'bk_cobalt_editorial',
    name: 'Calque Cobalt Studio',
    tagline: 'Precision architectural indigo with crisp alabaster surfaces',
    primaryColor: '#3b4be0',
    secondaryColor: '#0f172a',
    accentColor: '#ff3d8b',
    surfaceColor: '#ffffff',
    surfaceAltColor: '#f2f4f7',
    inkColor: '#101828',
    mutedInkColor: '#475467',
    headingFont: 'Bricolage Grotesque',
    bodyFont: 'Plus Jakarta Sans',
    monoFont: 'JetBrains Mono',
    fontFamilyId: 2,
    cornerRadiusPx: 12,
    voiceTone: 'Clear, technical, confident, concise',
    bannedBuzzwords: ['synergy', 'revolutionary', 'game-changing'],
  },
  {
    id: 'bk_terracotta_atelier',
    name: 'Terracotta Atelier',
    tagline: 'Warm limestone paper with burnt sienna & olive contrast',
    primaryColor: '#9a3412',
    secondaryColor: '#14532d',
    accentColor: '#d97706',
    surfaceColor: '#fffdf8',
    surfaceAltColor: '#f5efe3',
    inkColor: '#1b1815',
    mutedInkColor: '#5c5349',
    headingFont: 'Playfair Display',
    bodyFont: 'Plus Jakarta Sans',
    monoFont: 'JetBrains Mono',
    fontFamilyId: 6,
    cornerRadiusPx: 8,
    voiceTone: 'Editorial, warm, crafted, human',
    bannedBuzzwords: ['leverage', 'disruptive', 'hyper-scale'],
  },
  {
    id: 'bk_viridian_emerald',
    name: 'Viridian Product',
    tagline: 'Botanical forest emerald & crisp mint clarity',
    primaryColor: '#0b6e4f',
    secondaryColor: '#064e3b',
    accentColor: '#0284c7',
    surfaceColor: '#ffffff',
    surfaceAltColor: '#eff5f1',
    inkColor: '#0d1612',
    mutedInkColor: '#475d52',
    headingFont: 'Outfit',
    bodyFont: 'Plus Jakarta Sans',
    monoFont: 'JetBrains Mono',
    fontFamilyId: 2,
    cornerRadiusPx: 14,
    voiceTone: 'Fresh, outcome-focused, trustworthy',
    bannedBuzzwords: ['best-in-class', 'turnkey'],
  },
  {
    id: 'bk_obsidian_neon',
    name: 'Obsidian High-Contrast',
    tagline: 'Deep carbon surface with electric violet & lime accents',
    primaryColor: '#6d28d9',
    secondaryColor: '#18181b',
    accentColor: '#10b981',
    surfaceColor: '#141417',
    surfaceAltColor: '#1e1e24',
    inkColor: '#f4f4f5',
    mutedInkColor: '#a1a1aa',
    headingFont: 'Bricolage Grotesque',
    bodyFont: 'Plus Jakarta Sans',
    monoFont: 'JetBrains Mono',
    fontFamilyId: 3,
    cornerRadiusPx: 10,
    voiceTone: 'Direct, high-signal, developer-native',
    bannedBuzzwords: ['seamlessly', 'next-gen'],
  },
];

const UNIFIED_GRAPH_STORAGE_KEY = 'calque_unified_graph_v1';

export function createDefaultUnifiedGraphState(): UnifiedGraphState {
  return {
    activeBrandKitId: PRESET_BRAND_KITS[0].id,
    brandKits: PRESET_BRAND_KITS,
    variableMode: 'light',
    customVariables: [
      {
        key: 'product_tagline',
        label: 'Product Tagline',
        value: 'One live graph across 8 studios',
        sourceStudio: 'workspace',
        editable: true,
      },
      {
        key: 'target_arr',
        label: 'Target ARR',
        value: '$2.4M',
        sourceStudio: 'workspace',
        editable: true,
      },
    ],
    masterSymbols: [],
    portalLinks: [],
  };
}

export function loadUnifiedGraphState(): UnifiedGraphState {
  const fallback = createDefaultUnifiedGraphState();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(UNIFIED_GRAPH_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<UnifiedGraphState>;
    const brandKits =
      Array.isArray(parsed.brandKits) && parsed.brandKits.length > 0
        ? parsed.brandKits
        : fallback.brandKits;
    return {
      activeBrandKitId: parsed.activeBrandKitId || brandKits[0].id,
      brandKits,
      variableMode: parsed.variableMode || 'light',
      customVariables: Array.isArray(parsed.customVariables)
        ? parsed.customVariables
        : fallback.customVariables,
      masterSymbols: Array.isArray(parsed.masterSymbols) ? parsed.masterSymbols : [],
      portalLinks: Array.isArray(parsed.portalLinks) ? parsed.portalLinks : [],
    };
  } catch {
    return fallback;
  }
}

export function applyActiveBrandCssVars(kit: BrandKitConfig): void {
  if (typeof document === 'undefined') return;
  try {
    const root = document.documentElement.style;
    root.setProperty('--calque-brand-primary', kit.primaryColor);
    root.setProperty('--calque-brand-accent', kit.accentColor);
    root.setProperty('--calque-brand-radius', `${kit.cornerRadiusPx}px`);
  } catch {
    // ignore DOM write errors
  }
}

export function saveUnifiedGraphState(state: UnifiedGraphState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(UNIFIED_GRAPH_STORAGE_KEY, JSON.stringify(state));
    const activeKit =
      state.brandKits.find((k) => k.id === state.activeBrandKitId) || state.brandKits[0];
    if (activeKit) {
      applyActiveBrandCssVars(activeKit);
    }
    window.dispatchEvent(new CustomEvent('calque_unified_graph_updated', { detail: state }));
  } catch {
    // ignore storage quota errors
  }
}

export function subscribeUnifiedGraphState(
  listener: (state: UnifiedGraphState) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const onUpdate = () => listener(loadUnifiedGraphState());
  const onStorage = (ev: StorageEvent) => {
    if (ev.key === UNIFIED_GRAPH_STORAGE_KEY) onUpdate();
  };
  window.addEventListener('calque_unified_graph_updated', onUpdate);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener('calque_unified_graph_updated', onUpdate);
    window.removeEventListener('storage', onStorage);
  };
}

export function buildBrandPaletteRamp(hex: string): Array<{ step: number; hex: string }> {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean.split('').map((c) => c + c).join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16) || 59;
  const g = parseInt(full.slice(2, 4), 16) || 75;
  const b = parseInt(full.slice(4, 6), 16) || 224;

  const steps = [50, 100, 300, 500, 700, 900];
  return steps.map((step) => {
    let factor = 0;
    let targetR = r;
    let targetG = g;
    let targetB = b;
    if (step < 500) {
      factor = (500 - step) / 500;
      targetR = Math.round(r + (255 - r) * factor * 0.92);
      targetG = Math.round(g + (255 - g) * factor * 0.92);
      targetB = Math.round(b + (255 - b) * factor * 0.92);
    } else if (step > 500) {
      factor = (step - 500) / 500;
      targetR = Math.round(r * (1 - factor * 0.72));
      targetG = Math.round(g * (1 - factor * 0.72));
      targetB = Math.round(b * (1 - factor * 0.72));
    }
    const toHex = (v: number) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0');
    return { step, hex: `#${toHex(targetR)}${toHex(targetG)}${toHex(targetB)}` };
  });
}

export function computeWorkspaceLiveVariables(
  scenes: SceneDocument[],
  activeBrandKit: BrandKitConfig,
  customVariables: LiveGraphVariable[] = []
): LiveGraphVariable[] {
  const active = scenes.filter((s) => !s.isTrashed);
  const totalBoards = active.length;

  // Aggregate Plan progress & sprint points
  let totalPlanItems = 0;
  let shippedItems = 0;
  let totalPoints = 0;
  for (const s of active) {
    if (resolveSceneSubApp(s) === 'plan') {
      const plan = hydratePlanState(s);
      const metrics = computePlanMetrics(plan.items, plan.wipLimits);
      totalPlanItems += plan.items.length;
      shippedItems += metrics.byStatus.shipped.count;
      totalPoints += plan.items.reduce((acc, item) => acc + (item.points || 0), 0);
    }
  }

  // Aggregate Schema cloud spend
  let monthlyCloudUsd = 0;
  for (const s of active) {
    if (resolveSceneSubApp(s) === 'architect') {
      const billable = extractBillableCloudNodes(s.elements);
      if (billable.length > 0) {
        const est = estimateCloudCost(billable);
        monthlyCloudUsd += est.totalMonthly;
      }
    }
  }

  // Aggregate Flow BPMN health & Frame WCAG readiness
  let flowHealthAvg = 100;
  const flowScores: number[] = [];
  let wcagPassAvg = 100;
  const wcagScores: number[] = [];
  for (const s of active) {
    const app = resolveSceneSubApp(s);
    if (app === 'flow') {
      const flow = hydrateFlowState(s);
      const lint = lintFlowProcess(flow);
      flowScores.push(lint.healthScore);
    } else if (app === 'frame') {
      const frame = hydrateFrameState(s);
      const audits = frame.artboards.map((a) => auditArtboardAccessibility(a, frame.tokens));
      const errors = audits.reduce((sum, a) => sum + a.issues.filter((i) => i.status === 'fail').length, 0);
      wcagScores.push(Math.max(40, 100 - errors * 8));
    }
  }
  if (flowScores.length > 0) {
    flowHealthAvg = Math.round(flowScores.reduce((a, b) => a + b, 0) / flowScores.length);
  }
  if (wcagScores.length > 0) {
    wcagPassAvg = Math.round(wcagScores.reduce((a, b) => a + b, 0) / wcagScores.length);
  }

  const shippedPct = totalPlanItems > 0 ? Math.round((shippedItems / totalPlanItems) * 100) : 0;

  return [
    {
      key: 'active_brand',
      label: 'Active Brand Kit',
      value: activeBrandKit.name,
      sourceStudio: 'workspace',
    },
    {
      key: 'board_count',
      label: 'Active Boards',
      value: String(totalBoards),
      sourceStudio: 'workspace',
    },
    {
      key: 'sprint_velocity',
      label: 'Planned Scope',
      value: `${totalPoints || 34} pts`,
      sourceStudio: 'plan',
    },
    {
      key: 'shipped_pct',
      label: 'Roadmap Shipped',
      value: `${shippedPct}%`,
      sourceStudio: 'plan',
    },
    {
      key: 'monthly_cloud_cost',
      label: 'Est. Cloud Spend',
      value: `$${monthlyCloudUsd > 0 ? monthlyCloudUsd.toLocaleString() : '1,420'}/mo`,
      sourceStudio: 'architect',
    },
    {
      key: 'sla_health_score',
      label: 'Flow SLA Health',
      value: `${flowHealthAvg}/100`,
      sourceStudio: 'flow',
    },
    {
      key: 'wcag_pass_rate',
      label: 'UI WCAG Readiness',
      value: `${wcagPassAvg}%`,
      sourceStudio: 'frame',
    },
    ...customVariables,
  ];
}

export function resolveVariableTemplate(template: string, variables: LiveGraphVariable[]): string {
  if (!template) return '';
  let out = template;
  for (const v of variables) {
    const pattern = new RegExp(`\\$${v.key}\\b`, 'g');
    out = out.replace(pattern, v.value);
  }
  return out;
}

export function applyBrandKitToElements(
  elements: ExcalidrawElement[],
  kit: BrandKitConfig,
  onlyBound = false
): ExcalidrawElement[] {
  const ramp = buildBrandPaletteRamp(kit.primaryColor);
  const softFill = ramp[1]?.hex || kit.surfaceAltColor;
  return elements.map((el) => {
    if (el.isDeleted) return el;
    const bindings = el.brandTokenBindings;
    if (onlyBound && !bindings) return el;

    const nextStroke =
      bindings?.strokeToken === 'primary'
        ? kit.primaryColor
        : bindings?.strokeToken === 'accent'
        ? kit.accentColor
        : bindings?.strokeToken === 'secondary'
        ? kit.secondaryColor
        : el.type === 'text'
        ? kit.inkColor
        : el.strokeColor;

    const nextBg =
      bindings?.fillToken === 'primary'
        ? kit.primaryColor
        : bindings?.fillToken === 'accent'
        ? kit.accentColor
        : bindings?.fillToken === 'surface'
        ? kit.surfaceColor
        : bindings?.fillToken === 'surfaceAlt'
        ? kit.surfaceAltColor
        : el.backgroundColor === 'transparent'
        ? 'transparent'
        : softFill;

    const nextTextColor =
      bindings?.textToken === 'onPrimary'
        ? '#ffffff'
        : bindings?.textToken === 'accent'
        ? kit.accentColor
        : bindings?.textToken === 'muted'
        ? kit.mutedInkColor
        : kit.inkColor;

    return {
      ...el,
      strokeColor: nextStroke,
      backgroundColor: nextBg,
      textColor: nextTextColor,
      fontFamily: kit.fontFamilyId,
      borderRadius: el.roundness ? kit.cornerRadiusPx : el.borderRadius,
      version: el.version + 1,
    };
  });
}

export function createPortalElementForScene(
  targetScene: SceneDocument,
  allScenes: SceneDocument[],
  brandKit: BrandKitConfig,
  center: { x: number; y: number }
): ExcalidrawElement {
  const app = resolveSceneSubApp(targetScene);
  const appDef = SUB_APP_DEFINITIONS[app];
  const liveCount = targetScene.elements.filter((e) => !e.isDeleted).length;
  const summary = `${appDef.name} · ${liveCount} live nodes · ${targetScene.updatedAt}`;

  // Also grab key variable snapshot from the target scene if present
  const vars = computeWorkspaceLiveVariables(allScenes, brandKit);
  const relevantVar =
    app === 'architect'
      ? vars.find((v) => v.key === 'monthly_cloud_cost')
      : app === 'plan'
      ? vars.find((v) => v.key === 'shipped_pct')
      : app === 'flow'
      ? vars.find((v) => v.key === 'sla_health_score')
      : app === 'frame'
      ? vars.find((v) => v.key === 'wcag_pass_rate')
      : undefined;

  return createExcalidrawElement({
    type: 'rectangle',
    shapeVariant: 'c4-container',
    x: Math.round(center.x - 155),
    y: Math.round(center.y - 72),
    width: 310,
    height: 144,
    strokeColor: brandKit.primaryColor,
    backgroundColor: brandKit.surfaceColor,
    textColor: brandKit.inkColor,
    fillStyle: 'solid',
    roughness: 0,
    borderRadius: brandKit.cornerRadiusPx,
    shadow: 'lifted',
    name: `Portal: ${targetScene.title}`,
    text: `Live Portal · ${targetScene.title}`,
    subtitle: relevantVar ? `${summary} · ${relevantVar.label}: ${relevantVar.value}` : summary,
    c4Title: targetScene.title,
    c4Technology: `Calque ${appDef.name}`,
    c4Description: relevantVar
      ? `${liveCount} linked elements · ${relevantVar.label}: ${relevantVar.value}`
      : `${liveCount} linked elements · Click Jump to Source to edit live`,
    portalRef: {
      sourceSceneId: targetScene.id,
      sourceApp: app,
      title: targetScene.title,
      lastSyncedAt: new Date().toISOString(),
      liveSummary: summary,
    },
    brandTokenBindings: {
      strokeToken: 'primary',
      fillToken: 'surface',
      textToken: 'ink',
    },
  });
}

export function createMasterSymbolFromElement(
  el: ExcalidrawElement,
  sourceStudio: SubAppId,
  category: MasterSymbolEntry['category'] = 'UI Component'
): MasterSymbolEntry {
  return {
    id: `sym_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    name: el.name || el.frameName || el.text?.split('\n')[0]?.slice(0, 28) || `${el.type} Symbol`,
    category,
    sourceStudio,
    templateElement: { ...el, id: `tpl_${el.id}`, locked: false },
    updatedAt: new Date().toISOString(),
  };
}

export function instantiateMasterSymbol(
  symbol: MasterSymbolEntry,
  center: { x: number; y: number }
): ExcalidrawElement {
  const tpl = symbol.templateElement;
  return createExcalidrawElement({
    ...tpl,
    id: `inst_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    x: Math.round(center.x - (tpl.width || 160) / 2),
    y: Math.round(center.y - (tpl.height || 90) / 2),
    tags: Array.from(new Set([...(tpl.tags || []), `symbol:${symbol.id}`])),
    name: `${symbol.name} (Instance)`,
  });
}

export function propagateMasterSymbolToElements(
  elements: ExcalidrawElement[],
  symbol: MasterSymbolEntry
): { elements: ExcalidrawElement[]; updatedCount: number } {
  const tag = `symbol:${symbol.id}`;
  let updatedCount = 0;
  const tpl = symbol.templateElement;
  const next = elements.map((el) => {
    if (el.isDeleted || !el.tags?.includes(tag)) return el;
    updatedCount += 1;
    return {
      ...el,
      strokeColor: tpl.strokeColor,
      backgroundColor: tpl.backgroundColor,
      fillStyle: tpl.fillStyle,
      borderRadius: tpl.borderRadius,
      gradientConfig: tpl.gradientConfig,
      layerEffects: tpl.layerEffects,
      blendMode: tpl.blendMode,
      vectorPath: tpl.vectorPath,
      motionTrack: tpl.motionTrack,
      version: el.version + 1,
    };
  });
  return { elements: next, updatedCount };
}
