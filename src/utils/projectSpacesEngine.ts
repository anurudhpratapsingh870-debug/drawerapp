/**
 * Project Spaces Engine
 *
 * Implements cross-suite project spaces grouping boards from any of the 8 Calque studios
 * (Plan, Frame, Flow, Atlas, Deck, Trace, Huddle, Schema) with unified health metrics.
 */

import { SceneDocument } from '../types/excalidraw';

export interface ProjectSpace {
  id: string;
  name: string;
  slug: string;
  description: string;
  icon: string;
  color: string;
  owner: string;
  targetQuarter?: string;
  status: 'active' | 'planning' | 'shipped' | 'archived';
  boardIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface SpaceHealthMetrics {
  totalBoards: number;
  studioBreakdown: Record<string, number>;
  totalElements: number;
  overallHealthScore: number;
  riskLevel: 'healthy' | 'moderate' | 'at_risk';
  activeContributors: string[];
  lastActivity: string;
}

export const INITIAL_PROJECT_SPACES: ProjectSpace[] = [
  {
    id: 'space_core_infra',
    name: 'Core Infrastructure & Scale',
    slug: 'core-infra',
    description: 'Multi-region VPCs, DB migrations, zero-downtime deployments, and telemetry.',
    icon: '⚡',
    color: '#6366f1',
    owner: 'Alex (Principal Architect)',
    targetQuarter: 'Q4 2026',
    status: 'active',
    boardIds: ['scene_cloud_arch', 'scene_sketch_starter'],
    createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: 'Just now',
  },
  {
    id: 'space_mobile_v2',
    name: 'Mobile App Redesign & Design System',
    slug: 'mobile-redesign',
    description: 'Design tokens, high-fidelity prototypes, interactive wireframes, and design specs.',
    icon: '📱',
    color: '#ec4899',
    owner: 'Maya (Design Lead)',
    targetQuarter: 'Q1 2027',
    status: 'active',
    boardIds: ['scene_workshop_starter'],
    createdAt: '2026-11-15T00:00:00.000Z',
    updatedAt: '2 hours ago',
  },
  {
    id: 'space_ai_copilot',
    name: 'Enterprise Automation & AI Copilot',
    slug: 'ai-copilot',
    description: 'Model evaluation rubrics, agent workflows, API integrations, and security guardrails.',
    icon: '✨',
    color: '#8b5cf6',
    owner: 'Liam (AI Eng)',
    targetQuarter: 'Q4 2026',
    status: 'planning',
    boardIds: [],
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: 'Yesterday',
  },
];

/**
 * Creates a new Project Space
 */
export function createProjectSpace(
  params: {
    name: string;
    description: string;
    owner: string;
    icon?: string;
    color?: string;
    targetQuarter?: string;
    boardIds?: string[];
  }
): ProjectSpace {
  const slug = params.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  const id = `space_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

  return {
    id,
    name: params.name.trim(),
    slug: slug || 'space',
    description: params.description.trim(),
    icon: params.icon || '🚀',
    color: params.color || '#3b82f6',
    owner: params.owner.trim() || 'Facilitator',
    targetQuarter: params.targetQuarter || 'Q4 2026',
    status: 'active',
    boardIds: params.boardIds || [],
    createdAt: new Date().toISOString(),
    updatedAt: 'Just now',
  };
}

/**
 * Computes unified cross-studio health metrics for a Project Space
 */
export function computeSpaceHealthMetrics(
  space: ProjectSpace,
  allScenes: SceneDocument[]
): SpaceHealthMetrics {
  const memberBoards = allScenes.filter((s) => space.boardIds.includes(s.id));
  const studioBreakdown: Record<string, number> = {};
  let totalElements = 0;
  const contributors = new Set<string>();

  for (const board of memberBoards) {
    const appType = (board as any).appType || 'sketch';
    studioBreakdown[appType] = (studioBreakdown[appType] || 0) + 1;

    const activeEls = (board.elements || []).filter((e) => !e.isDeleted);
    totalElements += activeEls.length;

    activeEls.forEach((el) => {
      if ((el as any).author) contributors.add((el as any).author);
      if (el.authorName) contributors.add(el.authorName);
    });
  }

  // Calculate health score: 100 base, penalize if zero boards or very sparse
  let overallHealthScore = 95;
  if (memberBoards.length === 0) {
    overallHealthScore = 60;
  } else if (totalElements < 5) {
    overallHealthScore = 75;
  }

  const riskLevel: 'healthy' | 'moderate' | 'at_risk' =
    overallHealthScore >= 80 ? 'healthy' : overallHealthScore >= 65 ? 'moderate' : 'at_risk';

  return {
    totalBoards: memberBoards.length,
    studioBreakdown,
    totalElements,
    overallHealthScore,
    riskLevel,
    activeContributors: Array.from(contributors).slice(0, 8),
    lastActivity: memberBoards[0]?.updatedAt || space.updatedAt,
  };
}

/**
 * Filters a list of scenes to only those belonging to a specific space
 */
export function filterScenesBySpace(
  scenes: SceneDocument[],
  space: ProjectSpace
): SceneDocument[] {
  return scenes.filter((s) => space.boardIds.includes(s.id));
}

/**
 * Toggles membership of a board in a space
 */
export function toggleBoardInSpace(space: ProjectSpace, boardId: string): ProjectSpace {
  const exists = space.boardIds.includes(boardId);
  const nextIds = exists
    ? space.boardIds.filter((id) => id !== boardId)
    : [...space.boardIds, boardId];

  return {
    ...space,
    boardIds: nextIds,
    updatedAt: 'Just now',
  };
}
