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

export function formatSpaceRiskLabel(riskLevel: SpaceHealthMetrics['riskLevel']): string {
  if (riskLevel === 'healthy') return 'Healthy';
  if (riskLevel === 'moderate') return 'Moderate';
  return 'At Risk';
}

/**
 * Computes unified cross-studio health metrics for a Project Space
 */
export function computeSpaceHealthMetrics(
  space: ProjectSpace,
  allScenes: SceneDocument[]
): SpaceHealthMetrics {
  const memberBoards = allScenes.filter(
    (s) => !s.isTrashed && !s.isArchived && space.boardIds.includes(s.id)
  );
  const studioBreakdown: Record<string, number> = {};
  let totalElements = 0;
  let unresolvedComments = 0;
  let slaBreaches = 0;
  let hasFreshActivity = false;
  const contributors = new Set<string>();

  for (const board of memberBoards) {
    const appType = (board as any).appType || 'sketch';
    studioBreakdown[appType] = (studioBreakdown[appType] || 0) + 1;

    const activeEls = (board.elements || []).filter((e) => !e.isDeleted);
    totalElements += activeEls.length;

    const threads = Array.isArray(board.comments) ? board.comments : [];
    unresolvedComments += threads.filter((c) => !c.resolved).length;

    activeEls.forEach((el) => {
      if ((el as any).author) contributors.add((el as any).author);
      if (el.authorName) contributors.add(el.authorName);
      if (el.shapeVariant === 'sla-pill') {
        const lower = (el.text || '').toLowerCase();
        if (lower.includes('breach') || lower.includes('degraded')) {
          slaBreaches += 1;
        }
      }
    });

    if (board.author && board.author !== 'Guest Creator') {
      contributors.add(board.author);
    }

    const updatedLower = (board.updatedAt || '').toLowerCase();
    if (
      updatedLower === 'just now' ||
      updatedLower.includes('m ago') ||
      updatedLower.includes('h ago') ||
      updatedLower.includes('min') ||
      updatedLower.includes('hour')
    ) {
      hasFreshActivity = true;
    }
  }

  let overallHealthScore = 35;
  if (memberBoards.length > 0) {
    const boardBonus = Math.min(14, memberBoards.length * 7);
    const densityBonus = Math.min(18, Math.round(totalElements * 1.5));
    const contributorBonus = Math.min(10, contributors.size * 5);
    const freshnessBonus = hasFreshActivity ? 6 : 2;
    const commentPenalty = Math.min(20, unresolvedComments * 6);
    const slaPenalty = Math.min(25, slaBreaches * 12);
    overallHealthScore = Math.max(
      15,
      Math.min(
        100,
        52 + boardBonus + densityBonus + contributorBonus + freshnessBonus - commentPenalty - slaPenalty
      )
    );
  }

  const riskLevel: 'healthy' | 'moderate' | 'at_risk' =
    overallHealthScore >= 80 ? 'healthy' : overallHealthScore >= 55 ? 'moderate' : 'at_risk';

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
 * Filters a list of scenes to only active (non-trashed, non-archived) boards belonging to a specific space
 */
export function filterScenesBySpace(
  scenes: SceneDocument[],
  space: ProjectSpace
): SceneDocument[] {
  return scenes.filter((s) => !s.isTrashed && !s.isArchived && space.boardIds.includes(s.id));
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
