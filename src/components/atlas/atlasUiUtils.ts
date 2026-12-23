import type { AtlasNode, AtlasViewMode } from '../../utils/atlasEngine';

export interface AtlasCommandItem {
  id: string;
  group: 'Views' | 'Actions' | 'Templates' | 'Modes';
  label: string;
  description?: string;
  shortcut?: string;
  keywords?: string;
  onRun: () => void;
}

/**
 * Returns true when an Atlas node already carries service catalog / SRE metadata
 * so the inspector can auto-expand the SRE section even outside Topology view.
 */
export function nodeHasSreMetadata(node: Partial<AtlasNode> | null | undefined): boolean {
  if (!node) return false;
  return Boolean(
    node.serviceTier ||
      node.slaMetric ||
      node.vpcBoundary ||
      node.runbookUrl ||
      node.repoUrl ||
      node.onCall ||
      node.language ||
      node.cloudProvider ||
      node.healthStatus === 'degraded' ||
      node.healthStatus === 'outage' ||
      node.observedP99Ms !== undefined ||
      node.targetP99Ms !== undefined ||
      node.availabilityPct !== undefined ||
      node.targetUptimePct !== undefined ||
      node.monthlyCostUsd !== undefined
  );
}

/**
 * Determines whether the inspector SRE section should default to expanded.
 */
export function shouldAutoExpandSreSection(
  viewMode: AtlasViewMode,
  node: Partial<AtlasNode> | null | undefined
): boolean {
  return viewMode === 'topology' || nodeHasSreMetadata(node);
}

/**
 * Filters Quick Actions commands by case-insensitive substring across label,
 * group, description, and keywords.
 */
export function filterAtlasCommands<T extends Pick<AtlasCommandItem, 'label' | 'group' | 'description' | 'keywords'>>(
  items: T[],
  query: string
): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return items;
  return items.filter((item) => {
    const haystack = [item.label, item.group, item.description ?? '', item.keywords ?? '']
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

/**
 * Computes a clean next title when committing an inline node or map title edit.
 * Returns null if the trimmed title is empty or unchanged.
 */
export function resolveInlineTitleCommit(
  draft: string,
  previousTitle: string
): string | null {
  const trimmed = draft.trim();
  if (!trimmed || trimmed === previousTitle) return null;
  return trimmed;
}
