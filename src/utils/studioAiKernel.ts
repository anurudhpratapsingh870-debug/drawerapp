import { ExcalidrawElement, SceneDocument, SubAppId } from '../types/excalidraw';
import {
  compileArchitectDslToElements,
  hierarchicalAutoArrangeElements,
  parseArchitectDsl,
} from './architectDslEngine';
import {
  AtlasPriority,
  addChildNode,
  applyAiExpandedNodes,
  computeServiceReadinessScore,
  evaluateNodeSlaBreach,
  hydrateAtlasState,
  simulateBlastRadius,
  syncAtlasToPreviewElements,
  synthesizeSubtreeBrief,
  updateAtlasNode,
} from './atlasEngine';
import {
  BridgeConversionResult,
  CrossAppBridgeId,
  runCrossAppBridge,
} from './crossAppBridgeEngine';
import {
  DeckSlide,
  auditDeckReadability,
  hydrateDeckState,
  syncDeckToPreviewElements,
} from './deckEngine';
import {
  autoFixFlowLintIssues,
  applyFlowOptimization,
  hydrateFlowState,
  lintFlowProcess,
  suggestFlowOptimizations,
  syncFlowToPreviewElements,
} from './flowEngine';
import {
  auditArtboardAccessibility,
  autoFixNodeContrast,
  hydrateFrameState,
  reflowArtboardToPreset,
  syncFrameToPreviewElements,
} from './frameEngine';
import {
  analyzePlanDependencies,
  autoResolveConflicts,
  computeRiceScore,
  getDefaultRiceForItem,
  hydratePlanState,
  syncPlanToPreviewElements,
} from './planEngine';
import { resolveSceneSubApp } from './subAppEngine';

export type StudioAiScope = SubAppId | 'workspace';
export type StudioAiCategory = 'generate' | 'audit' | 'transform' | 'bridge';

export type StudioAiSkillId =
  | 'trace-tidy-diagram'
  | 'trace-promote-frame'
  | 'huddle-cluster-stickies'
  | 'huddle-extract-plan'
  | 'schema-audit-resilience'
  | 'schema-derive-atlas'
  | 'schema-promote-plan'
  | 'frame-wcag-autofix'
  | 'frame-responsive-mobile'
  | 'frame-promote-plan'
  | 'flow-auto-heal-100'
  | 'flow-cut-bottleneck'
  | 'flow-derive-schema'
  | 'atlas-sre-audit'
  | 'atlas-expand-pillars'
  | 'atlas-promote-plan'
  | 'plan-resolve-schedule'
  | 'plan-rice-reprioritize'
  | 'plan-present-deck'
  | 'deck-tighten-slides'
  | 'deck-attach-portals';

export interface StudioAiSkillDefinition {
  id: StudioAiSkillId;
  studio: SubAppId;
  category: StudioAiCategory;
  title: string;
  description: string;
  actionLabel: string;
  examplePrompt: string;
  spawnsBoard?: boolean;
  bridgeId?: CrossAppBridgeId;
}

export interface StudioAiKernelSpec {
  summary: string;
  highlights?: string[];
  dslAppend?: string;
  atlasBranches?: Array<{
    title: string;
    notes?: string;
    priority?: AtlasPriority;
    owner?: string;
  }>;
  deckSlideEdits?: Array<{
    slideId?: string;
    title?: string;
    subtitle?: string;
    bullets?: string[];
    speakerNotes?: string;
  }>;
  flowOptimizationNote?: string;
  planNotesAppend?: string;
}

export interface StudioAiKernelResult {
  ok: boolean;
  skillId: StudioAiSkillId;
  studio: SubAppId;
  aiPowered: boolean;
  providerLabel: string;
  summary: string;
  highlights: string[];
  metricsBefore: string;
  metricsAfter: string;
  changedCurrentScene: boolean;
  nextScene: SceneDocument;
  spawnedScene?: SceneDocument;
}

/**
 * Declarative AI Skill Registry across all 8 studios.
 * Adding a new future AI capability only requires registering a descriptor here
 * and adding its pure reducer branch in executeStudioAiSkill().
 */
export const STUDIO_AI_SKILLS: StudioAiSkillDefinition[] = [
  // 1. TRACE
  {
    id: 'trace-tidy-diagram',
    studio: 'sketch',
    category: 'transform',
    title: 'Auto-Tidy Canvas Layout',
    description: 'Snap scattered shapes and connectors into a clean hierarchical architecture grid.',
    actionLabel: 'Tidy Layout',
    examplePrompt: 'Align nodes cleanly left-to-right and normalize connector spacing.',
  },
  {
    id: 'trace-promote-frame',
    studio: 'sketch',
    category: 'bridge',
    title: 'Promote Sketch → Frame UI',
    description: 'Convert wireframe boxes on this Trace canvas into editable Calque Frame UI components.',
    actionLabel: 'Promote to Frame',
    examplePrompt: 'Convert rough wireframe screens into responsive Frame artboards.',
    spawnsBoard: true,
    bridgeId: 'trace-to-frame',
  },

  // 2. HUDDLE
  {
    id: 'huddle-cluster-stickies',
    studio: 'workshop',
    category: 'transform',
    title: 'Synthesize & Cluster Stickies',
    description: 'Tidy sticky notes and cards into crisp structured rows so themes stand out clearly.',
    actionLabel: 'Cluster Themes',
    examplePrompt: 'Organize brainstorm stickies into clean theme groups for dot voting.',
  },
  {
    id: 'huddle-extract-plan',
    studio: 'workshop',
    category: 'bridge',
    title: 'Extract Voted Ideas → Plan',
    description: 'Graduate top-voted sticky notes into prioritized engineering tasks in Calque Plan.',
    actionLabel: 'Create Plan Tasks',
    examplePrompt: 'Turn top-voted workshop stickies into sprint-ready Plan tasks.',
    spawnsBoard: true,
    bridgeId: 'huddle-to-plan',
  },

  // 3. SCHEMA
  {
    id: 'schema-audit-resilience',
    studio: 'architect',
    category: 'audit',
    title: 'Audit SPOFs & Add Guardrails',
    description: 'Inspect DSL topology for missing API gateway, cache, DLQ, or observability edges and auto-patch.',
    actionLabel: 'Audit & Harden DSL',
    examplePrompt: 'Check for single points of failure and add DLQ + cache + observability.',
  },
  {
    id: 'schema-derive-atlas',
    studio: 'architect',
    category: 'bridge',
    title: 'Sync Architecture → Atlas Catalog',
    description: 'Project Schema services and contracts into an SRE-ready Calque Atlas service catalog.',
    actionLabel: 'Sync to Atlas',
    examplePrompt: 'Build a service catalog with owners and SLO targets from this Schema DSL.',
    spawnsBoard: true,
    bridgeId: 'board-to-atlas',
  },
  {
    id: 'schema-promote-plan',
    studio: 'architect',
    category: 'bridge',
    title: 'Decompose RFC → Delivery Plan',
    description: 'Generate dependency-sequenced epics and milestones in Calque Plan from this architecture.',
    actionLabel: 'Generate Plan',
    examplePrompt: 'Break this system design into sequenced build epics and launch milestones.',
    spawnsBoard: true,
    bridgeId: 'schema-to-plan',
  },

  // 4. FRAME
  {
    id: 'frame-wcag-autofix',
    studio: 'frame',
    category: 'audit',
    title: 'Auto-Fix WCAG 2.2 AA Contrast',
    description: 'Scan all artboards for contrast or touch-target failures (<44px) and remediate automatically.',
    actionLabel: 'Fix A11y Issues',
    examplePrompt: 'Bring every button, input, and label across artboards up to WCAG AA compliance.',
  },
  {
    id: 'frame-responsive-mobile',
    studio: 'frame',
    category: 'generate',
    title: 'Reflow Active Screen → Mobile',
    description: 'Synthesize a clean 393px Mobile companion artboard preserving hierarchy and padding.',
    actionLabel: 'Generate Mobile Reflow',
    examplePrompt: 'Create a responsive 393px iOS layout from the currently active desktop artboard.',
  },
  {
    id: 'frame-promote-plan',
    studio: 'frame',
    category: 'bridge',
    title: 'Hand Off UI → Engineering Plan',
    description: 'Generate frontend component tasks and design-system milestones in Calque Plan.',
    actionLabel: 'Create Frontend Plan',
    examplePrompt: 'Convert these Frame artboards into build-ready UI implementation tasks.',
    spawnsBoard: true,
    bridgeId: 'frame-to-plan',
  },

  // 5. FLOW
  {
    id: 'flow-auto-heal-100',
    studio: 'flow',
    category: 'audit',
    title: 'Auto-Heal BPMN to 100/100',
    description: 'Repair missing Start/End events, unbalanced XOR probabilities, deadlocks, and DMN links.',
    actionLabel: 'Heal Process',
    examplePrompt: 'Fix all BPMN structural lint warnings so simulation runs cleanly at 100/100.',
  },
  {
    id: 'flow-cut-bottleneck',
    studio: 'flow',
    category: 'transform',
    title: 'Automate Slowest Bottleneck',
    description: 'Detect the highest-cycle-time human/manual step and apply the top Lean optimization.',
    actionLabel: 'Optimize Cycle SLA',
    examplePrompt: 'Cut average cycle duration by automating manual approval bottlenecks.',
  },
  {
    id: 'flow-derive-schema',
    studio: 'flow',
    category: 'bridge',
    title: 'Compile Process → Schema DSL',
    description: 'Generate an Architecture DSL microservice topology matching this BPMN swimlane flow.',
    actionLabel: 'Derive Schema',
    examplePrompt: 'Map these swimlanes and IT systems into a clean Schema DSL topology.',
    spawnsBoard: true,
    bridgeId: 'flow-to-schema',
  },

  // 6. ATLAS
  {
    id: 'atlas-sre-audit',
    studio: 'atlas',
    category: 'audit',
    title: 'Audit SRE Readiness & Blast Radius',
    description: 'Compute service readiness gaps, breached SLOs, and tier-1 dependency blast radius.',
    actionLabel: 'Run SRE Audit',
    examplePrompt: 'Identify unowned or SLO-breached nodes and annotate remediation actions.',
  },
  {
    id: 'atlas-expand-pillars',
    studio: 'atlas',
    category: 'generate',
    title: 'Expand Strategic Pillars',
    description: 'Generate 3 high-signal child branches (Reliability, Governance, Rollout) on the focused node.',
    actionLabel: 'Expand Branches',
    examplePrompt: 'Add measurable risk, dependency, and telemetry sub-branches.',
  },
  {
    id: 'atlas-promote-plan',
    studio: 'atlas',
    category: 'bridge',
    title: 'Convert Strategy → Delivery Plan',
    description: 'Promote priority initiatives and P0/P1 branches into scheduled Calque Plan milestones.',
    actionLabel: 'Promote to Plan',
    examplePrompt: 'Schedule P0/P1 strategy pillars into an actionable quarterly engineering roadmap.',
    spawnsBoard: true,
    bridgeId: 'atlas-to-plan',
  },

  // 7. PLAN
  {
    id: 'plan-resolve-schedule',
    studio: 'plan',
    category: 'audit',
    title: 'Cascade-Resolve Conflicts to 0',
    description: 'Automatically shift overlapping dependent items forward so every finish-to-start dependency is clean.',
    actionLabel: 'Resolve Conflicts',
    examplePrompt: 'Eliminate all schedule dependency overlaps with minimal timeline impact.',
  },
  {
    id: 'plan-rice-reprioritize',
    studio: 'plan',
    category: 'transform',
    title: 'Compute RICE & Reprioritize',
    description: 'Ensure all backlog items have RICE scores and surface top-leverage deliverables first.',
    actionLabel: 'Score & Rank RICE',
    examplePrompt: 'Rank engineering work by Reach × Impact × Confidence / Effort.',
  },
  {
    id: 'plan-present-deck',
    studio: 'plan',
    category: 'bridge',
    title: 'Compile Roadmap → Review Deck',
    description: 'Generate a boardroom-ready Calque Deck with live embedded roadmap portal.',
    actionLabel: 'Create Exec Deck',
    examplePrompt: 'Build an executive status presentation embedding this live roadmap.',
    spawnsBoard: true,
    bridgeId: 'board-to-deck',
  },

  // 8. DECK
  {
    id: 'deck-tighten-slides',
    studio: 'deck',
    category: 'transform',
    title: 'Tighten Slides for Executive Clarity',
    description: 'Trim verbose bullets for back-row legibility and enrich speaker notes across all slides.',
    actionLabel: 'Tighten Copy',
    examplePrompt: 'Compress slides to sharp 8-word headlines and max 3 scannable bullets.',
  },
  {
    id: 'deck-attach-portals',
    studio: 'deck',
    category: 'generate',
    title: 'Attach Live Workspace Portals',
    description: 'Embed interactive portals pointing to live Schema, Flow, or Plan boards in this workspace.',
    actionLabel: 'Embed Live Portals',
    examplePrompt: 'Link live architecture, flow, and roadmap boards into the slide deck.',
  },
];

export function getAiSkillsForStudio(scope: StudioAiScope): StudioAiSkillDefinition[] {
  if (scope === 'workspace') {
    return STUDIO_AI_SKILLS.filter((s) => s.category === 'bridge' || s.category === 'audit');
  }
  return STUDIO_AI_SKILLS.filter((s) => s.studio === scope);
}

export function summarizeSceneForAiKernel(
  scene: SceneDocument,
  allScenes: SceneDocument[] = []
): {
  studio: SubAppId;
  headline: string;
  compactContext: string;
} {
  const studio = resolveSceneSubApp(scene);
  const activeEls = (scene.elements || []).filter((e) => !e.isDeleted);

  switch (studio) {
    case 'architect': {
      const dsl = (scene.architectDslCode || '').trim();
      const parsed = parseArchitectDsl(dsl);
      return {
        studio,
        headline: `${parsed.nodes.length} nodes · ${parsed.connections.length} links`,
        compactContext: `Schema "${scene.title}" (${parsed.nodes.length} nodes, ${parsed.connections.length} links).\nDSL:\n${dsl.slice(0, 1200)}`,
      };
    }
    case 'frame': {
      const fs = hydrateFrameState(scene);
      const totalNodes = fs.artboards.reduce((acc, ab) => acc + ab.nodes.length, 0);
      const a11yFails = fs.artboards.reduce(
        (acc, ab) => acc + auditArtboardAccessibility(ab, fs.tokens).failCount,
        0
      );
      return {
        studio,
        headline: `${fs.artboards.length} artboards · ${totalNodes} elements · ${a11yFails} WCAG fails`,
        compactContext: `Frame "${scene.title}": ${fs.artboards.map((a) => `${a.name} (${a.width}x${a.height}, ${a.nodes.length} nodes)`).join(', ')}`,
      };
    }
    case 'flow': {
      const fl = hydrateFlowState(scene);
      const lint = lintFlowProcess(fl);
      return {
        studio,
        headline: `${fl.nodes.length} BPMN steps · Lint ${lint.healthScore}/100`,
        compactContext: `Flow "${scene.title}": ${fl.nodes.length} nodes (${fl.nodes.map((n) => `${n.type}:${n.label}`).join(' -> ').slice(0, 700)}), health ${lint.healthScore}/100, issues: ${lint.issues.map((i) => i.code).join(', ') || 'none'}`,
      };
    }
    case 'atlas': {
      const at = hydrateAtlasState(scene);
      return {
        studio,
        headline: `${at.nodes.length} nodes · view: ${at.viewMode}`,
        compactContext: `Atlas "${scene.title}": ${at.nodes.length} nodes (${at.nodes.slice(0, 14).map((n) => n.title).join(', ')})`,
      };
    }
    case 'plan': {
      const pl = hydratePlanState(scene);
      const deps = analyzePlanDependencies(pl.items);
      return {
        studio,
        headline: `${pl.items.length} roadmap items · ${deps.conflictEdges.length} conflicts`,
        compactContext: `Plan "${scene.title}": ${pl.items.length} items, ${deps.conflictEdges.length} conflicts. Top items: ${pl.items.slice(0, 8).map((i) => `${i.key}:${i.title}(w${i.startWeek}+${i.durationWeeks})`).join(', ')}`,
      };
    }
    case 'deck': {
      const dk = hydrateDeckState(scene);
      const issues = auditDeckReadability(dk);
      return {
        studio,
        headline: `${dk.slides.length} slides · ${issues.length} readability notes`,
        compactContext: `Deck "${scene.title}": ${dk.slides.length} slides (${dk.slides.map((s) => s.title).join(' | ').slice(0, 600)}). Workspace boards: ${allScenes.filter((s) => !s.isTrashed).length}`,
      };
    }
    default:
      return {
        studio,
        headline: `${activeEls.length} canvas objects`,
        compactContext: `${studio} "${scene.title}": ${activeEls.length} objects`,
      };
  }
}

export function executeStudioAiSkill(params: {
  scene: SceneDocument;
  allScenes?: SceneDocument[];
  skillId: StudioAiSkillId;
  prompt?: string;
  targetArtboardId?: string | null;
  selectedNodeId?: string | null;
  aiSpec?: StudioAiKernelSpec | null;
  aiPowered?: boolean;
  providerLabel?: string;
}): StudioAiKernelResult {
  const {
    scene,
    allScenes = [],
    skillId,
    prompt = '',
    targetArtboardId,
    selectedNodeId,
    aiSpec,
    aiPowered = false,
    providerLabel = aiPowered ? 'Gemini (gemini-4-hydrogen)' : 'Deterministic Studio Kernel',
  } = params;

  const studio = resolveSceneSubApp(scene);
  const def = STUDIO_AI_SKILLS.find((s) => s.id === skillId);
  const beforeInfo = summarizeSceneForAiKernel(scene, allScenes);

  // 1. Handle Bridge Skills (spawn linked target studio scene cleanly)
  if (def?.bridgeId) {
    const bridged: BridgeConversionResult = runCrossAppBridge(def.bridgeId, scene, allScenes, 'light');
    return {
      ok: true,
      skillId,
      studio,
      aiPowered,
      providerLabel,
      summary: aiSpec?.summary || bridged.summary || `Generated ${bridged.newScene.title}`,
      highlights: aiSpec?.highlights?.length
        ? aiSpec.highlights
        : [`Spawned linked ${resolveSceneSubApp(bridged.newScene)} board: "${bridged.newScene.title}"`],
      metricsBefore: beforeInfo.headline,
      metricsAfter: summarizeSceneForAiKernel(bridged.newScene, allScenes).headline,
      changedCurrentScene: false,
      nextScene: scene,
      spawnedScene: bridged.newScene,
    };
  }

  let nextScene: SceneDocument = { ...scene, updatedAt: 'Just now' };
  let summary = aiSpec?.summary || def?.title || 'Applied studio AI transform';
  const highlights: string[] = Array.isArray(aiSpec?.highlights) ? [...aiSpec.highlights] : [];

  // 2. Studio-specific transforms
  if (skillId === 'trace-tidy-diagram' || skillId === 'huddle-cluster-stickies') {
    const arranged = hierarchicalAutoArrangeElements(
      scene.elements || [],
      skillId === 'trace-tidy-diagram' ? 'right' : 'down'
    );
    nextScene = { ...nextScene, elements: arranged };
    if (highlights.length === 0) {
      highlights.push(
        skillId === 'trace-tidy-diagram'
          ? `Auto-arranged ${arranged.filter((e) => !e.isDeleted).length} elements into left-to-right hierarchy`
          : `Clustered ${arranged.filter((e) => !e.isDeleted).length} sticky & canvas objects into structured columns`
      );
    }
    summary =
      aiSpec?.summary ||
      (skillId === 'trace-tidy-diagram'
        ? 'Aligned canvas shapes & connectors cleanly.'
        : 'Clustered workshop cards into structured themes.');
  } else if (skillId === 'schema-audit-resilience') {
    const currentDsl = (scene.architectDslCode || '').trim();
    const parsed = parseArchitectDsl(currentDsl);
    const additions: string[] = [];
    const lowerDsl = currentDsl.toLowerCase();
    const firstNodeId = parsed.nodes[0]?.id || 'api_gateway';

    if (aiSpec?.dslAppend && aiSpec.dslAppend.trim()) {
      additions.push(aiSpec.dslAppend.trim());
    } else {
      if (!/gateway|ingress|edge/.test(lowerDsl)) {
        additions.push('api_gateway [shape: gateway, color: "#1d4ed8"]\napi_gateway -> ' + firstNodeId + ': Rate-limited TLS');
        highlights.push('Added missing Edge API Gateway for rate-limiting & TLS termination');
      }
      if (!/cache|redis|memcache/.test(lowerDsl)) {
        additions.push(`redis_cache [shape: cache, color: "#b45309"]\n${firstNodeId} -> redis_cache: Low-latency cache`);
        highlights.push('Added Redis Cache layer to eliminate hot-path DB bottlenecks');
      }
      if (!/dlq|queue|kafka|retry/.test(lowerDsl)) {
        additions.push(`dead_letter_queue [shape: queue, color: "#7c3aed"]\n${firstNodeId} -> dead_letter_queue: Failed event replay`);
        highlights.push('Added Dead-Letter Queue (DLQ) for idempotent failure recovery');
      }
    }

    if (additions.length === 0) {
      summary = 'Architecture DSL already contains Edge Gateway, Cache, and Queue resilience primitives.';
      highlights.push('Verified multi-tier decoupling: no critical structural gaps found');
    } else {
      const nextDsl = `${currentDsl}${currentDsl ? '\n\n' : ''}# Resilience & Observability Guardrails\n${additions.join('\n')}`;
      const compiled = compileArchitectDslToElements(nextDsl);
      nextScene = {
        ...nextScene,
        architectDslCode: nextDsl,
        elements: compiled.elements,
      };
      summary = `Hardened Architecture DSL with ${additions.length} resilience guardrail${additions.length === 1 ? '' : 's'}.`;
    }
  } else if (skillId === 'frame-wcag-autofix') {
    const fs = hydrateFrameState(scene);
    let fixedCount = 0;
    const nextArtboards = fs.artboards.map((ab) => {
      const report = auditArtboardAccessibility(ab, fs.tokens);
      const failingIds = new Set(
        report.issues.filter((iss) => iss.status !== 'pass').map((iss) => iss.nodeId)
      );
      if (failingIds.size === 0) return ab;
      fixedCount += failingIds.size;
      return {
        ...ab,
        nodes: ab.nodes.map((node) =>
          failingIds.has(node.id) ? autoFixNodeContrast(node, fs.tokens) : node
        ),
      };
    });
    const nextFrameState = { ...fs, artboards: nextArtboards };
    nextScene = {
      ...nextScene,
      elements: syncFrameToPreviewElements(nextScene.title, nextFrameState),
      studioData: { ...(scene.studioData || {}), frame: nextFrameState },
    };
    summary =
      fixedCount > 0
        ? `Remediated ${fixedCount} WCAG AA contrast / touch-target issue${fixedCount === 1 ? '' : 's'}.`
        : 'All Frame artboards already meet WCAG 2.2 AA contrast & 44px touch targets.';
    highlights.push(
      fixedCount > 0
        ? `Updated ${fixedCount} UI nodes to >= 4.5:1 text contrast & >= 44px interactive height`
        : 'Zero failing or warning nodes detected'
    );
  } else if (skillId === 'frame-responsive-mobile') {
    const fs = hydrateFrameState(scene);
    const sourceAb =
      fs.artboards.find((a) => a.id === targetArtboardId) ||
      fs.artboards.find((a) => a.width >= 600) ||
      fs.artboards[0];
    if (sourceAb) {
      const reflowed = reflowArtboardToPreset(sourceAb, 'mobile', fs.artboards);
      const nextFrameState = {
        ...fs,
        artboards: [...fs.artboards, reflowed],
      };
      nextScene = {
        ...nextScene,
        elements: syncFrameToPreviewElements(nextScene.title, nextFrameState),
        studioData: { ...(scene.studioData || {}), frame: nextFrameState },
      };
      summary = `Generated responsive Mobile (393px) artboard "${reflowed.name}".`;
      highlights.push(`Reflowed ${reflowed.nodes.length} stacked components with 20px mobile safe padding`);
    }
  } else if (skillId === 'flow-auto-heal-100') {
    const fl = hydrateFlowState(scene);
    const beforeLint = lintFlowProcess(fl);
    const fixed = autoFixFlowLintIssues(fl);
    const afterLint = lintFlowProcess(fixed.state);
    nextScene = {
      ...nextScene,
      elements: syncFlowToPreviewElements(nextScene.title, fixed.state),
      studioData: { ...(scene.studioData || {}), flow: fixed.state },
    };
    summary =
      fixed.fixedCount > 0
        ? `Repaired ${fixed.fixedCount} BPMN defect${fixed.fixedCount === 1 ? '' : 's'} (Lint ${beforeLint.healthScore} → ${afterLint.healthScore}/100).`
        : `BPMN model already at ${afterLint.healthScore}/100 compliance.`;
    highlights.push(`Process lint health: ${afterLint.healthScore}/100 · ${afterLint.issues.length} remaining issues`);
  } else if (skillId === 'flow-cut-bottleneck') {
    let fl = hydrateFlowState(scene);
    const suggestions = suggestFlowOptimizations(fl);
    if (suggestions.length > 0) {
      const top = suggestions[0];
      fl = applyFlowOptimization(fl, top);
      nextScene = {
        ...nextScene,
        elements: syncFlowToPreviewElements(nextScene.title, fl),
        studioData: { ...(scene.studioData || {}), flow: fl },
      };
      summary = `Applied "${top.title}" (${top.impactLabel}).`;
      highlights.push(`Optimized workflow step: ${top.title} · ${top.impactLabel}`);
    } else {
      summary = 'Flow nodes are already optimized for low cycle SLA.';
      highlights.push('No high-duration manual bottlenecks detected');
    }
  } else if (skillId === 'atlas-sre-audit') {
    let at = hydrateAtlasState(scene);
    const breachedIds: string[] = [];
    const lowReadiness: string[] = [];
    for (const node of at.nodes) {
      const readiness = computeServiceReadinessScore(node);
      if (readiness.scorePct < 70 || !node.owner) {
        lowReadiness.push(`${node.title} (${readiness.scorePct}/100)`);
        const blast = simulateBlastRadius(at, node.id);
        at = updateAtlasNode(at, node.id, {
          notesMarkdown: `${node.notesMarkdown ? node.notesMarkdown + '\n\n' : ''}SRE Audit Action: Assign primary owner & monitor ${blast.impactedIds.size} downstream node(s).`,
        });
      }
      if (evaluateNodeSlaBreach(node)) {
        breachedIds.push(node.title);
      }
    }
    const brief = synthesizeSubtreeBrief(nextScene.title, at, selectedNodeId || at.rootId);
    nextScene = {
      ...nextScene,
      elements: syncAtlasToPreviewElements(nextScene.title, at),
      studioData: { ...(scene.studioData || {}), atlas: at },
    };
    summary = `SRE Audit inspected ${at.nodes.length} nodes (${breachedIds.length} breached, ${lowReadiness.length} readiness updates).`;
    highlights.push(brief.split('\n')[0] || summary);
    if (lowReadiness.length > 0) {
      highlights.push(`Annotated remediation actions on: ${lowReadiness.slice(0, 3).join(', ')}`);
    }
  } else if (skillId === 'atlas-expand-pillars') {
    let at = hydrateAtlasState(scene);
    const parentId = selectedNodeId && at.nodes.some((n) => n.id === selectedNodeId) ? selectedNodeId : at.rootId;
    const branches = aiSpec?.atlasBranches?.length
      ? aiSpec.atlasBranches
      : [
          {
            title: prompt.trim() ? `${prompt.trim().slice(0, 28)} · Reliability` : 'SLO & Failover Guardrails',
            notes: 'Define multi-AZ failover budget, synthetic probes, and alert escalation.',
            priority: 'P1' as AtlasPriority,
            owner: 'SRE Platform',
          },
          {
            title: 'Compliance & Audit Evidence',
            notes: 'Automated immutable audit trail and RBAC policy verification.',
            priority: 'P2' as AtlasPriority,
            owner: 'Security Lead',
          },
          {
            title: 'Adoption & Telemetry KPIs',
            notes: 'Track p95 latency, adoption %, and weekly cost per tenant.',
            priority: 'P2' as AtlasPriority,
            owner: 'Product Lead',
          },
        ];

    const res = applyAiExpandedNodes(at, parentId, {
      children: branches.map((b) => ({
        title: b.title,
        notes: b.notes || '',
        priority: (b.priority as AtlasPriority) || 'P2',
        owner: b.owner,
      })),
    });
    if (res.addedCount === 0) {
      const fallback = addChildNode(at, parentId, `Initiative Pillar ${at.nodes.length + 1}`);
      at = fallback.state;
      summary = 'Added 1 new strategic branch to Atlas.';
    } else {
      at = res.state;
      summary = `Expanded "${at.nodes.find((n) => n.id === parentId)?.title || 'Root'}" with ${res.addedCount} branches.`;
    }
    nextScene = {
      ...nextScene,
      elements: syncAtlasToPreviewElements(nextScene.title, at),
      studioData: { ...(scene.studioData || {}), atlas: at },
    };
    highlights.push(...branches.map((b) => `Added branch: ${b.title}`));
  } else if (skillId === 'plan-resolve-schedule') {
    const pl = hydratePlanState(scene);
    const beforeDeps = analyzePlanDependencies(pl.items);
    const resolved = autoResolveConflicts(pl.items);
    const nextPlanState = { ...pl, items: resolved.items };
    nextScene = {
      ...nextScene,
      elements: syncPlanToPreviewElements(nextScene.title, nextPlanState),
      studioData: { ...(scene.studioData || {}), plan: nextPlanState },
    };
    summary =
      beforeDeps.conflictEdges.length > 0
        ? `Cascade-shifted ${resolved.shiftedCount} item(s); cleared ${beforeDeps.conflictEdges.length} schedule conflict(s) to 0.`
        : 'Schedule is already clean with 0 dependency conflicts.';
    highlights.push(`Timeline span: ${resolved.requiredWeeks} weeks · Conflicts: 0`);
  } else if (skillId === 'plan-rice-reprioritize') {
    const pl = hydratePlanState(scene);
    const scoredItems = pl.items
      .map((item) => ({
        ...item,
        rice: item.rice || getDefaultRiceForItem(item),
      }))
      .sort((a, b) => computeRiceScore(b) - computeRiceScore(a));
    const nextPlanState = { ...pl, items: scoredItems };
    nextScene = {
      ...nextScene,
      elements: syncPlanToPreviewElements(nextScene.title, nextPlanState),
      studioData: { ...(scene.studioData || {}), plan: nextPlanState },
    };
    const topItem = scoredItems[0];
    summary = `Computed RICE prioritization across ${scoredItems.length} roadmap items.`;
    if (topItem) {
      highlights.push(`#1 Highest RICE: ${topItem.key} ${topItem.title} (RICE ${computeRiceScore(topItem)})`);
    }
  } else if (skillId === 'deck-tighten-slides') {
    const dk = hydrateDeckState(scene);
    const editMap = new Map((aiSpec?.deckSlideEdits || []).map((e) => [e.slideId, e]));
    let editedCount = 0;
    const tightenedSlides: DeckSlide[] = dk.slides.map((slide, idx) => {
      const override = editMap.get(slide.id) || aiSpec?.deckSlideEdits?.[idx];
      const nextBullets = (override?.bullets || slide.bullets)
        .slice(0, 3)
        .map((b) => {
          const words = b.trim().split(/\s+/);
          return words.length > 12 ? `${words.slice(0, 11).join(' ')}…` : b.trim();
        });
      const nextTitleWords = (override?.title || slide.title).trim().split(/\s+/);
      const nextTitle =
        nextTitleWords.length > 10 ? `${nextTitleWords.slice(0, 9).join(' ')}…` : override?.title || slide.title;
      const nextNotes =
        override?.speakerNotes ||
        (slide.speakerNotes.trim()
          ? slide.speakerNotes
          : `Key takeaway for ${nextTitle}: highlight measurable outcome and next action.`);
      if (
        nextTitle !== slide.title ||
        nextBullets.join('|') !== slide.bullets.join('|') ||
        nextNotes !== slide.speakerNotes
      ) {
        editedCount += 1;
      }
      return {
        ...slide,
        title: nextTitle,
        subtitle: override?.subtitle || slide.subtitle,
        bullets: nextBullets,
        speakerNotes: nextNotes,
      };
    });
    const nextDeckState = { ...dk, slides: tightenedSlides };
    nextScene = {
      ...nextScene,
      elements: syncDeckToPreviewElements(nextScene.title, nextDeckState),
      studioData: { ...(scene.studioData || {}), deck: nextDeckState },
    };
    summary = `Tightened ${editedCount || tightenedSlides.length} slide(s) for back-row executive clarity.`;
    highlights.push('Capped slide bullets to <= 3 concise points & ensured speaker notes');
  } else if (skillId === 'deck-attach-portals') {
    const dk = hydrateDeckState(scene);
    const candidateBoards = allScenes.filter(
      (s) => !s.isTrashed && s.id !== scene.id && ['architect', 'flow', 'plan', 'atlas'].includes(resolveSceneSubApp(s))
    );
    const alreadyLinked = new Set(dk.slides.map((s) => s.portal?.sceneId).filter(Boolean));
    const toAttach = candidateBoards.filter((b) => !alreadyLinked.has(b.id)).slice(0, 2);
    if (toAttach.length === 0) {
      summary = 'Deck already links available workspace Schema, Flow, Plan, or Atlas boards.';
      highlights.push(`Total slides: ${dk.slides.length}`);
    } else {
      const addedSlides: DeckSlide[] = toAttach.map((b, i) => {
        const sub = resolveSceneSubApp(b);
        return {
          id: `sl_ai_portal_${Date.now().toString(36)}_${i}`,
          layout: 'portal',
          surface: 'paper',
          transition: 'slide',
          kicker: `LIVE PORTAL · ${sub.toUpperCase()}`,
          title: b.title,
          subtitle: `Synchronized directly from Calque ${sub}.`,
          bullets: [],
          metrics: [],
          portal: {
            sceneId: b.id,
            caption: `Live synchronized snapshot from ${b.title}`,
            zoomPct: 100,
          },
          speakerNotes: `Walk stakeholders through live ${b.title} metrics.`,
          stepBuildEnabled: false,
        };
      });
      const nextDeckState = {
        ...dk,
        slides: [...dk.slides, ...addedSlides],
      };
      nextScene = {
        ...nextScene,
        elements: syncDeckToPreviewElements(nextScene.title, nextDeckState),
        studioData: { ...(scene.studioData || {}), deck: nextDeckState },
      };
      summary = `Embedded ${addedSlides.length} live interactive studio portal slide(s).`;
      highlights.push(...addedSlides.map((s) => `Embedded live board: ${s.title}`));
    }
  }

  return {
    ok: true,
    skillId,
    studio,
    aiPowered,
    providerLabel,
    summary,
    highlights: highlights.slice(0, 5),
    metricsBefore: beforeInfo.headline,
    metricsAfter: summarizeSceneForAiKernel(nextScene, allScenes).headline,
    changedCurrentScene: nextScene !== scene,
    nextScene,
  };
}
