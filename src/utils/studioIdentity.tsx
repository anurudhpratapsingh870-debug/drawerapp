import React from 'react';
import {
  CalendarRange,
  GitBranch,
  Layers,
  LayoutPanelTop,
  Network,
  PenTool,
  Presentation,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { SubAppId } from '../types/excalidraw';

export interface StudioIdentityMeta {
  id: SubAppId;
  label: string;
  shortLabel: string;
  icon: LucideIcon;
  colorVar: string;
  softVar: string;
}

export const STUDIO_IDENTITY: Record<SubAppId, StudioIdentityMeta> = {
  sketch: {
    id: 'sketch',
    label: 'Trace',
    shortLabel: 'Trace',
    icon: PenTool,
    colorVar: 'var(--studio-trace)',
    softVar: 'var(--studio-trace-soft)',
  },
  workshop: {
    id: 'workshop',
    label: 'Huddle',
    shortLabel: 'Huddle',
    icon: Users,
    colorVar: 'var(--studio-huddle)',
    softVar: 'var(--studio-huddle-soft)',
  },
  architect: {
    id: 'architect',
    label: 'Schema',
    shortLabel: 'Schema',
    icon: Layers,
    colorVar: 'var(--studio-schema)',
    softVar: 'var(--studio-schema-soft)',
  },
  plan: {
    id: 'plan',
    label: 'Plan',
    shortLabel: 'Plan',
    icon: CalendarRange,
    colorVar: 'var(--studio-plan)',
    softVar: 'var(--studio-plan-soft)',
  },
  frame: {
    id: 'frame',
    label: 'Frame',
    shortLabel: 'Frame',
    icon: LayoutPanelTop,
    colorVar: 'var(--studio-frame)',
    softVar: 'var(--studio-frame-soft)',
  },
  flow: {
    id: 'flow',
    label: 'Flow',
    shortLabel: 'Flow',
    icon: GitBranch,
    colorVar: 'var(--studio-flow)',
    softVar: 'var(--studio-flow-soft)',
  },
  atlas: {
    id: 'atlas',
    label: 'Atlas',
    shortLabel: 'Atlas',
    icon: Network,
    colorVar: 'var(--studio-atlas)',
    softVar: 'var(--studio-atlas-soft)',
  },
  deck: {
    id: 'deck',
    label: 'Deck',
    shortLabel: 'Deck',
    icon: Presentation,
    colorVar: 'var(--studio-deck)',
    softVar: 'var(--studio-deck-soft)',
  },
};

export const STUDIO_ORDER: SubAppId[] = [
  'sketch',
  'workshop',
  'architect',
  'plan',
  'frame',
  'flow',
  'atlas',
  'deck',
];

export function getStudioIdentity(appType?: string | null): StudioIdentityMeta {
  if (appType && appType in STUDIO_IDENTITY) {
    return STUDIO_IDENTITY[appType as SubAppId];
  }
  return STUDIO_IDENTITY.architect;
}

const FOLDER_COLOR_PALETTE = [
  { color: 'var(--studio-schema)', soft: 'var(--studio-schema-soft)' },
  { color: 'var(--studio-frame)', soft: 'var(--studio-frame-soft)' },
  { color: 'var(--studio-huddle)', soft: 'var(--studio-huddle-soft)' },
  { color: 'var(--studio-plan)', soft: 'var(--studio-plan-soft)' },
  { color: 'var(--studio-flow)', soft: 'var(--studio-flow-soft)' },
  { color: 'var(--studio-atlas)', soft: 'var(--studio-atlas-soft)' },
];

export function getFolderIdentityColors(idOrName: string): { color: string; soft: string } {
  let hash = 0;
  for (let i = 0; i < idOrName.length; i++) {
    hash = (hash * 31 + idOrName.charCodeAt(i)) >>> 0;
  }
  return FOLDER_COLOR_PALETTE[hash % FOLDER_COLOR_PALETTE.length];
}

export function getProjectStatusStyle(status: string): {
  dotVar: string;
  softVar: string;
  textVar: string;
  label: string;
} {
  const s = (status || '').toLowerCase();
  if (s === 'active' || s === 'live' || s === 'shipped' || s === 'completed') {
    return {
      dotVar: 'var(--studio-plan)',
      softVar: 'var(--studio-plan-soft)',
      textVar: 'var(--studio-plan)',
      label: status,
    };
  }
  if (s === 'planning' || s === 'draft' || s === 'review' || s === 'in-progress') {
    return {
      dotVar: 'var(--studio-trace)',
      softVar: 'var(--studio-trace-soft)',
      textVar: 'var(--studio-trace)',
      label: status,
    };
  }
  if (s === 'blocked' || s === 'at-risk' || s === 'critical') {
    return {
      dotVar: 'var(--studio-huddle)',
      softVar: 'var(--studio-huddle-soft)',
      textVar: 'var(--studio-huddle)',
      label: status,
    };
  }
  return {
    dotVar: 'var(--velum-ink-muted)',
    softVar: 'var(--velum-surface-muted)',
    textVar: 'var(--velum-ink-secondary)',
    label: status || 'active',
  };
}

export function StudioIdentityBadge({
  appType,
  size = 'sm',
  showLabel = true,
  className = '',
}: {
  appType?: string | null;
  size?: 'xs' | 'sm';
  showLabel?: boolean;
  className?: string;
}) {
  const meta = getStudioIdentity(appType);
  const Icon = meta.icon;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-[6px] font-medium shrink-0 ${
        size === 'xs' ? 'px-1.5 py-0.5 text-[10.5px]' : 'px-1.5 py-0.5 text-[11px]'
      } ${className}`}
      style={{
        backgroundColor: meta.softVar,
        color: meta.colorVar,
      }}
    >
      <Icon className={size === 'xs' ? 'w-2.5 h-2.5 shrink-0' : 'w-3 h-3 shrink-0'} aria-hidden="true" />
      {showLabel && <span>{meta.shortLabel}</span>}
    </span>
  );
}
