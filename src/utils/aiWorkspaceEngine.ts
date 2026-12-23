/**
 * AI Workspace Engine
 *
 * Manages persistent multi-page AI engineering sessions, workspace context assembly,
 * deterministic topology health/cycle auditing, and validated diagram patch generation & preview.
 */

import type {
  ExcalidrawElement,
  LibraryComponent,
  SceneDocument,
  WorkspaceFolder,
} from '../types/excalidraw';
import { createExcalidrawElement, getNormalizedBounds } from './excalidrawEngine';
import type { ProjectSpace } from './projectSpacesEngine';
import type { CustomStyleRecord } from './eraserAiPlatformEngine';

export type AiWorkflowId =
  | 'architect-system'
  | 'edit-diagram'
  | 'explain-diagram'
  | 'audit-failures'
  | 'doc-from-diagram'
  | 'code-to-diagram';

export interface AiWorkflowDefinition {
  id: AiWorkflowId;
  label: string;
  shortDesc: string;
  defaultPrompt: string;
}

export const AI_WORKFLOW_DEFINITIONS: AiWorkflowDefinition[] = [
  {
    id: 'architect-system',
    label: 'Design System Architecture',
    shortDesc: 'Generate multi-tier services, queues, datastores & edge boundaries',
    defaultPrompt:
      'Design a fault-tolerant event-driven checkout architecture with API Gateway, Auth, Order Service, Kafka Queue, Payment Worker, and PostgreSQL primary/replica.',
  },
  {
    id: 'edit-diagram',
    label: 'Patch Existing Diagram',
    shortDesc: 'Add, rename, or wire components into the active canvas with diff preview',
    defaultPrompt:
      'Add a Redis read-through cache and Dead Letter Queue (DLQ) connected to the primary worker pipeline.',
  },
  {
    id: 'audit-failures',
    label: 'Audit Cycles & Bottlenecks',
    shortDesc: 'Detect dependency cycles, single points of failure & orphan components',
    defaultPrompt:
      'Analyze this architecture for circular dependencies, single points of failure, missing auth guards, and unbuffered database bottlenecks.',
  },
  {
    id: 'explain-diagram',
    label: 'Explain Architecture',
    shortDesc: 'Produce crisp request flow walkthrough and component responsibilities',
    defaultPrompt:
      'Explain the request lifecycle, trust boundaries, and data persistence responsibilities in this diagram.',
  },
  {
    id: 'doc-from-diagram',
    label: 'Generate RFC Documentation',
    shortDesc: 'Compile structured technical RFC markdown synced to diagram figures',
    defaultPrompt:
      'Draft an engineering design RFC covering goals, architecture overview, component contracts, failure modes, and operational checklist.',
  },
  {
    id: 'code-to-diagram',
    label: 'Extract from Code / SQL',
    shortDesc: 'Convert Prisma, SQL DDL, OpenAPI, or TypeScript modules into nodes & edges',
    defaultPrompt:
      'Parse the attached schema or code snippet into structured diagram services and database tables.',
  },
];

export interface AiContextRef {
  kind: 'file' | 'project' | 'folder' | 'library' | 'style';
  id: string;
  label: string;
}

export interface DiagramPatchNode {
  id: string;
  label: string;
  kind?: 'service' | 'database' | 'queue' | 'gateway' | 'client' | 'security' | 'container';
  subtitle?: string;
}

export interface DiagramPatchEdge {
  from: string;
  to: string;
  label?: string;
}

export interface DiagramPatchPayload {
  summary: string;
  mode: 'replace' | 'merge';
  nodesToAdd: DiagramPatchNode[];
  edgesToAdd: DiagramPatchEdge[];
  nodeIdsToRemove: string[];
  renameUpdates: Array<{ id: string; nextLabel: string; nextSubtitle?: string }>;
  markdownAppend?: string;
  dslSnippet?: string;
}

export interface AiMessageRecord {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  createdAt: string;
  workflow?: AiWorkflowId;
  providerLabel?: string;
  model?: string;
  status?: 'done' | 'error' | 'aborted';
  errorHint?: string;
  patch?: DiagramPatchPayload;
  patchApplied?: boolean;
  targetFileId?: string;
  topologySummary?: TopologyAnalysisResult;
}

export interface AiSessionRecord {
  id: string;
  title: string;
  workflow: AiWorkflowId;
  linkedFileId?: string;
  linkedProjectId?: string;
  contextRefs: AiContextRef[];
  preferredProvider: 'auto' | 'gemini' | 'openai-compatible' | 'anthropic-compatible';
  messages: AiMessageRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface TopologyFinding {
  id: string;
  severity: 'error' | 'warning' | 'info';
  category: 'cycle' | 'orphan' | 'spof' | 'unlabeled-edge' | 'security';
  message: string;
  elementIds: string[];
}

export interface TopologyAnalysisResult {
  nodeCount: number;
  edgeCount: number;
  cycles: string[][];
  orphanIds: string[];
  highFanInIds: string[];
  unlabeledEdgeCount: number;
  findings: TopologyFinding[];
}

const STORAGE_KEY_AI_SESSIONS = 'calque_ai_workspace_sessions_v1';

export function analyzeDiagramTopology(elements: ExcalidrawElement[]): TopologyAnalysisResult {
  const active = elements.filter((e) => !e.isDeleted);
  const nodes = active.filter(
    (e) =>
      e.type !== 'arrow' &&
      e.type !== 'line' &&
      e.type !== 'frame' &&
      e.shapeVariant !== 'vpc-boundary' &&
      e.shapeVariant !== 'figure-container' &&
      e.shapeVariant !== 'legend-card'
  );
  const edges = active.filter((e) => e.type === 'arrow' || e.type === 'line');
  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const adj = new Map<string, string[]>();
  const inDegree = new Map<string, number>();
  const outDegree = new Map<string, number>();

  for (const n of nodes) {
    adj.set(n.id, []);
    inDegree.set(n.id, 0);
    outDegree.set(n.id, 0);
  }

  let unlabeledEdgeCount = 0;
  for (const edge of edges) {
    if (!edge.text || !edge.text.trim()) unlabeledEdgeCount += 1;
    const fromId = edge.startBinding?.elementId;
    const toId = edge.endBinding?.elementId;
    if (fromId && toId && nodeById.has(fromId) && nodeById.has(toId)) {
      adj.get(fromId)?.push(toId);
      outDegree.set(fromId, (outDegree.get(fromId) || 0) + 1);
      inDegree.set(toId, (inDegree.get(toId) || 0) + 1);
    }
  }

  // Cycle detection via 3-color DFS
  const color = new Map<string, 0 | 1 | 2>(); // 0=unvisited, 1=visiting, 2=done
  const stack: string[] = [];
  const cycles: string[][] = [];
  const seenCycleKeys = new Set<string>();

  const dfs = (u: string) => {
    color.set(u, 1);
    stack.push(u);
    for (const v of adj.get(u) || []) {
      const c = color.get(v) || 0;
      if (c === 1) {
        const idx = stack.indexOf(v);
        if (idx >= 0) {
          const cyclePath = [...stack.slice(idx), v];
          const key = cyclePath.slice().sort().join('|');
          if (!seenCycleKeys.has(key)) {
            seenCycleKeys.add(key);
            cycles.push(cyclePath);
          }
        }
      } else if (c === 0) {
        dfs(v);
      }
    }
    stack.pop();
    color.set(u, 2);
  };

  for (const n of nodes) {
    if ((color.get(n.id) || 0) === 0) dfs(n.id);
  }

  const orphanIds: string[] = [];
  const highFanInIds: string[] = [];
  for (const n of nodes) {
    const ind = inDegree.get(n.id) || 0;
    const outd = outDegree.get(n.id) || 0;
    if (nodes.length > 1 && ind === 0 && outd === 0) {
      orphanIds.push(n.id);
    }
    if (ind >= 3 && outd >= 1) {
      highFanInIds.push(n.id);
    }
  }

  const findings: TopologyFinding[] = [];
  const labelFor = (id: string) =>
    nodeById.get(id)?.text?.split('\n')[0]?.trim() || id;

  for (const cycle of cycles) {
    findings.push({
      id: `cycle_${cycle.join('_')}`,
      severity: 'error',
      category: 'cycle',
      message: `Dependency cycle detected: ${cycle.map(labelFor).join(' → ')}`,
      elementIds: cycle,
    });
  }

  if (orphanIds.length > 0) {
    findings.push({
      id: 'orphans_summary',
      severity: 'warning',
      category: 'orphan',
      message: `${orphanIds.length} disconnected node${orphanIds.length === 1 ? '' : 's'}: ${orphanIds
        .slice(0, 4)
        .map(labelFor)
        .join(', ')}`,
      elementIds: orphanIds,
    });
  }

  for (const spofId of highFanInIds) {
    findings.push({
      id: `spof_${spofId}`,
      severity: 'warning',
      category: 'spof',
      message: `Potential single point of failure / high fan-in hub: ${labelFor(spofId)} (${inDegree.get(spofId)} inbound edges)`,
      elementIds: [spofId],
    });
  }

  if (unlabeledEdgeCount > 0 && edges.length > 0) {
    findings.push({
      id: 'unlabeled_edges',
      severity: 'info',
      category: 'unlabeled-edge',
      message: `${unlabeledEdgeCount} of ${edges.length} connections have no protocol or relationship label.`,
      elementIds: edges.filter((e) => !e.text?.trim()).map((e) => e.id),
    });
  }

  return {
    nodeCount: nodes.length,
    edgeCount: edges.length,
    cycles,
    orphanIds,
    highFanInIds,
    unlabeledEdgeCount,
    findings,
  };
}

export function validateDiagramPatch(
  patch: Partial<DiagramPatchPayload> | null | undefined,
  existingElements: ExcalidrawElement[]
): {
  ok: true;
  normalized: DiagramPatchPayload;
  preview: { addNodes: number; addEdges: number; removeNodes: number; renameNodes: number };
} | { ok: false; error: string } {
  if (!patch || typeof patch !== 'object') {
    return { ok: false, error: 'Patch payload is empty or invalid.' };
  }

  const existingIds = new Set(existingElements.filter((e) => !e.isDeleted).map((e) => e.id));
  const nodesToAdd: DiagramPatchNode[] = Array.isArray(patch.nodesToAdd)
    ? patch.nodesToAdd
        .filter((n) => n && typeof n.id === 'string' && typeof n.label === 'string' && n.label.trim().length > 0)
        .map((n) => ({
          id: n.id.trim(),
          label: n.label.trim().slice(0, 80),
          kind: n.kind || 'service',
          subtitle: typeof n.subtitle === 'string' ? n.subtitle.trim().slice(0, 80) : undefined,
        }))
    : [];

  const candidateIds = new Set<string>(
    patch.mode === 'replace' ? nodesToAdd.map((n) => n.id) : [...existingIds, ...nodesToAdd.map((n) => n.id)]
  );
  // Also match existing elements by label slug so AI patches referencing clean slugs still bind
  const labelSlugToExistingId = new Map<string, string>();
  for (const el of existingElements) {
    if (el.isDeleted || !el.text) continue;
    const slug = el.text.split('\n')[0].trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
    if (slug) labelSlugToExistingId.set(slug, el.id);
  }

  const resolveRef = (ref: string): string | null => {
    const trimmed = ref.trim();
    if (candidateIds.has(trimmed)) return trimmed;
    const slug = trimmed.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const matched = labelSlugToExistingId.get(slug);
    return matched && candidateIds.has(matched) ? matched : null;
  };

  const edgesToAdd: DiagramPatchEdge[] = [];
  if (Array.isArray(patch.edgesToAdd)) {
    for (const edge of patch.edgesToAdd) {
      if (!edge || typeof edge.from !== 'string' || typeof edge.to !== 'string') continue;
      const fromId = resolveRef(edge.from);
      const toId = resolveRef(edge.to);
      if (!fromId || !toId || fromId === toId) continue;
      edgesToAdd.push({
        from: fromId,
        to: toId,
        label: typeof edge.label === 'string' ? edge.label.trim().slice(0, 48) : undefined,
      });
    }
  }

  const nodeIdsToRemove = Array.isArray(patch.nodeIdsToRemove)
    ? patch.nodeIdsToRemove.filter((id) => typeof id === 'string' && existingIds.has(id))
    : [];

  const renameUpdates = Array.isArray(patch.renameUpdates)
    ? patch.renameUpdates.filter(
        (u) => u && typeof u.id === 'string' && existingIds.has(u.id) && typeof u.nextLabel === 'string' && u.nextLabel.trim()
      )
    : [];

  if (
    nodesToAdd.length === 0 &&
    edgesToAdd.length === 0 &&
    nodeIdsToRemove.length === 0 &&
    renameUpdates.length === 0 &&
    !patch.markdownAppend &&
    !patch.dslSnippet
  ) {
    return { ok: false, error: 'Patch did not contain any applicable diagram or document changes.' };
  }

  const normalized: DiagramPatchPayload = {
    summary: typeof patch.summary === 'string' && patch.summary.trim() ? patch.summary.trim() : 'AI Diagram Update',
    mode: patch.mode === 'replace' ? 'replace' : 'merge',
    nodesToAdd,
    edgesToAdd,
    nodeIdsToRemove,
    renameUpdates,
    markdownAppend: typeof patch.markdownAppend === 'string' ? patch.markdownAppend : undefined,
    dslSnippet: typeof patch.dslSnippet === 'string' ? patch.dslSnippet : undefined,
  };

  return {
    ok: true,
    normalized,
    preview: {
      addNodes: nodesToAdd.length,
      addEdges: edgesToAdd.length,
      removeNodes: nodeIdsToRemove.length,
      renameNodes: renameUpdates.length,
    },
  };
}

export function applyDiagramPatchToElements(
  existingElements: ExcalidrawElement[],
  patch: DiagramPatchPayload,
  theme: 'light' | 'dark'
): ExcalidrawElement[] {
  const isDark = theme === 'dark';
  const removeSet = new Set(patch.nodeIdsToRemove);
  const renameMap = new Map(patch.renameUpdates.map((r) => [r.id, r]));

  let base: ExcalidrawElement[] =
    patch.mode === 'replace'
      ? []
      : existingElements
          .filter((el) => {
            if (removeSet.has(el.id)) return false;
            if (
              (el.type === 'arrow' || el.type === 'line') &&
              ((el.startBinding?.elementId && removeSet.has(el.startBinding.elementId)) ||
                (el.endBinding?.elementId && removeSet.has(el.endBinding.elementId)))
            ) {
              return false;
            }
            return true;
          })
          .map((el) => {
            const ren = renameMap.get(el.id);
            if (!ren) return el;
            return {
              ...el,
              text: ren.nextLabel,
              subtitle: ren.nextSubtitle !== undefined ? ren.nextSubtitle : el.subtitle,
            };
          });

  // Compute safe placement origin to avoid overlaps
  let originX = 140;
  let originY = 140;
  const activeBase = base.filter((e) => !e.isDeleted);
  if (activeBase.length > 0) {
    let maxRight = -Infinity;
    let minTop = Infinity;
    for (const el of activeBase) {
      const b = getNormalizedBounds(el);
      if (b.maxX > maxRight) maxRight = b.maxX;
      if (b.minY < minTop) minTop = b.minY;
    }
    originX = Math.round(maxRight + 80);
    originY = Math.round(Number.isFinite(minTop) ? minTop : 140);
  }

  const paletteByKind: Record<string, { stroke: string; bg: string }> = {
    service: {
      stroke: isDark ? '#60a5fa' : '#2563eb',
      bg: isDark ? '#172554' : '#eff6ff',
    },
    database: {
      stroke: isDark ? '#34d399' : '#059669',
      bg: isDark ? '#064e3b' : '#ecfdf5',
    },
    queue: {
      stroke: isDark ? '#fbbf24' : '#d97706',
      bg: isDark ? '#451a03' : '#fffbeb',
    },
    gateway: {
      stroke: isDark ? '#c084fc' : '#7c3aed',
      bg: isDark ? '#2e1065' : '#f5f3ff',
    },
    security: {
      stroke: isDark ? '#f87171' : '#dc2626',
      bg: isDark ? '#450a0a' : '#fef2f2',
    },
    client: {
      stroke: isDark ? '#94a3b8' : '#475569',
      bg: isDark ? '#1e293b' : '#f8fafc',
    },
  };

  const existingNodeIds = new Set(base.map((el) => el.id));
  const addedNodes: ExcalidrawElement[] = [];
  let addIdx = 0;
  for (const node of patch.nodesToAdd) {
    if (patch.mode === 'merge' && existingNodeIds.has(node.id)) {
      base = base.map((el) =>
        el.id === node.id
          ? {
              ...el,
              text: node.label || el.text,
              subtitle: node.subtitle !== undefined ? node.subtitle : el.subtitle,
            }
          : el
      );
      continue;
    }
    const col = addIdx % 3;
    const row = Math.floor(addIdx / 3);
    addIdx += 1;
    const pal = paletteByKind[node.kind || 'service'] || paletteByKind.service;
    const created = createExcalidrawElement({
      id: node.id,
      type: 'rectangle',
      x: originX + col * 220,
      y: originY + row * 130,
      width: 176,
      height: 76,
      text: node.label,
      subtitle: node.subtitle,
      roleLayer: (node.kind || 'service').toUpperCase(),
      strokeColor: pal.stroke,
      backgroundColor: pal.bg,
      textColor: isDark ? '#f3f4f6' : '#111827',
      strokeWidth: 1.5,
      roundness: true,
      borderRadius: 8,
      roughness: 0,
    });
    existingNodeIds.add(created.id);
    addedNodes.push(created);
  }

  const nodeLookup = new Map<string, ExcalidrawElement>();
  for (const el of [...base, ...addedNodes]) {
    nodeLookup.set(el.id, el);
  }

  const addedEdges: ExcalidrawElement[] = [];
  for (let i = 0; i < patch.edgesToAdd.length; i++) {
    const edge = patch.edgesToAdd[i];
    const fromEl = nodeLookup.get(edge.from);
    const toEl = nodeLookup.get(edge.to);
    if (!fromEl || !toEl) continue;
    const fb = getNormalizedBounds(fromEl);
    const tb = getNormalizedBounds(toEl);
    const startX = fb.maxX;
    const startY = fb.minY + fb.height / 2;
    const endX = tb.minX;
    const endY = tb.minY + tb.height / 2;
    addedEdges.push(
      createExcalidrawElement({
        id: `ai_edge_${Date.now()}_${i}`,
        type: 'arrow',
        x: startX,
        y: startY,
        width: endX - startX,
        height: endY - startY,
        points: [
          { x: 0, y: 0 },
          { x: endX - startX, y: endY - startY },
        ],
        text: edge.label,
        strokeColor: isDark ? '#9ca3af' : '#4b5563',
        textColor: isDark ? '#e5e7eb' : '#1f2937',
        strokeWidth: 1.5,
        roughness: 0,
        endArrowhead: 'arrow',
        arrowRouting: 'elbow',
        startBinding: { elementId: fromEl.id, focus: 0, gap: 6 },
        endBinding: { elementId: toEl.id, focus: 0, gap: 6 },
      })
    );
  }

  return [...base, ...addedNodes, ...addedEdges];
}

export function buildWorkspaceAiContextPrompt(input: {
  scene?: SceneDocument | null;
  elementsOverride?: ExcalidrawElement[];
  dslCode?: string;
  selectedElements?: ExcalidrawElement[];
  projectSpaces?: ProjectSpace[];
  folders?: WorkspaceFolder[];
  libraries?: LibraryComponent[];
  activeStyle?: CustomStyleRecord | null;
  contextRefs?: AiContextRef[];
  allScenes?: SceneDocument[];
}): string {
  const sections: string[] = [];

  if (input.scene) {
    const sourceEls = input.elementsOverride ?? input.scene.elements ?? [];
    const activeEls = sourceEls.filter((e) => !e.isDeleted);
    const nodes = activeEls.filter((e) => e.type !== 'arrow' && e.type !== 'line');
    const edges = activeEls.filter((e) => e.type === 'arrow' || e.type === 'line');
    sections.push(
      `Active File: "${input.scene.title}" (ID: ${input.scene.id}, ${nodes.length} nodes, ${edges.length} edges)`
    );
    if (nodes.length > 0) {
      sections.push(
        `Diagram Nodes:\n${nodes
          .slice(0, 45)
          .map(
            (n) =>
              `- [${n.id}] ${n.text?.replace(/\n+/g, ' / ') || n.type}${n.subtitle ? ` (${n.subtitle})` : ''}`
          )
          .join('\n')}`
      );
    }
    if (edges.length > 0) {
      sections.push(
        `Diagram Relationships:\n${edges
          .slice(0, 45)
          .map(
            (e) =>
              `- ${e.startBinding?.elementId || '?'} -> ${e.endBinding?.elementId || '?'}${
                e.text ? ` : "${e.text}"` : ''
              }`
          )
          .join('\n')}`
      );
    }
    if (input.dslCode?.trim()) {
      sections.push(`Active Diagram DSL:\n${input.dslCode.trim().slice(0, 1400)}`);
    }
    if (input.scene.proposalMarkdown?.trim()) {
      sections.push(`Linked Document Excerpt:\n${input.scene.proposalMarkdown.slice(0, 1400)}`);
    }
  }

  if (input.selectedElements && input.selectedElements.length > 0) {
    sections.push(
      `Selected Elements (${input.selectedElements.length}): ${input.selectedElements
        .map((e) => `[${e.id}] ${e.text || e.type}`)
        .join(', ')}`
    );
  }

  if (input.contextRefs && input.contextRefs.length > 0) {
    for (const ref of input.contextRefs.slice(0, 6)) {
      if (ref.kind === 'file' && input.allScenes) {
        const refScene = input.allScenes.find((s) => s.id === ref.id);
        if (refScene) {
          sections.push(
            `Referenced File "${refScene.title}": ${(refScene.elements || [])
              .filter((e) => !e.isDeleted && e.text)
              .slice(0, 12)
              .map((e) => e.text?.split('\n')[0])
              .join(', ')}`
          );
        }
      } else if (ref.kind === 'project' && input.projectSpaces) {
        const proj = input.projectSpaces.find((p) => p.id === ref.id);
        if (proj) {
          sections.push(`Referenced Project "${proj.name}": ${proj.description}`);
        }
      } else if (ref.kind === 'library' && input.libraries) {
        const lib = input.libraries.find((l) => l.id === ref.id);
        if (lib) {
          sections.push(
            `Referenced Architecture Pack "${lib.name}" (${lib.elements.length} reusable elements)`
          );
        }
      } else if (ref.kind === 'folder' && input.folders) {
        const folder = input.folders.find((f) => f.id === ref.id);
        if (folder) sections.push(`Referenced Folder: ${folder.name}`);
      }
    }
  }

  if (input.activeStyle) {
    sections.push(
      `Active Visual Style "${input.activeStyle.name}": ${input.activeStyle.brief || 'Clean technical diagramming'}`
    );
  }

  return sections.join('\n\n').slice(0, 6000);
}

export function createInitialAiSession(partial?: Partial<AiSessionRecord>): AiSessionRecord {
  const now = new Date().toISOString();
  return {
    id: `ai_sess_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: partial?.title || 'New Engineering Session',
    workflow: partial?.workflow || 'architect-system',
    linkedFileId: partial?.linkedFileId,
    linkedProjectId: partial?.linkedProjectId,
    contextRefs: partial?.contextRefs || [],
    preferredProvider: partial?.preferredProvider || 'auto',
    messages: partial?.messages || [],
    createdAt: now,
    updatedAt: now,
  };
}

export function loadAiSessions(): AiSessionRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY_AI_SESSIONS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AiSessionRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveAiSessions(sessions: AiSessionRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY_AI_SESSIONS, JSON.stringify(sessions.slice(0, 40)));
  } catch {
    // ignore storage errors
  }
}
