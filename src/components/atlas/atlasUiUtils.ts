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

const CLOUD_INFRA_TEXT_RE =
  /\b(aws|gcp|azure|kubernetes|k8s|vpc|microservice|postgres|redis|grpc|api gateway|on-prem|onprem|us-east|us-central|sre)\b/i;

/**
 * Returns true only when an Atlas board explicitly models cloud infrastructure / SRE services.
 * Strategy and mindmap boards must never be mislabeled as AWS Tier-1/Tier-2 services.
 */
export function isCloudInfrastructureBoard(
  input: { nodes: Partial<AtlasNode>[]; title?: string }
): boolean {
  if (input.title && /\b(microservice|service topology|sre catalog|cloud infra|vpc)\b/i.test(input.title)) {
    return true;
  }
  return input.nodes.some((n) => {
    if (n.floating) return false;
    if (
      n.cloudProvider ||
      n.vpcBoundary ||
      n.runbookUrl ||
      n.repoUrl ||
      n.onCall ||
      n.serviceTier ||
      n.language ||
      n.slaMetric ||
      n.observedP99Ms !== undefined ||
      n.targetP99Ms !== undefined ||
      n.availabilityPct !== undefined ||
      n.targetUptimePct !== undefined ||
      n.monthlyCostUsd !== undefined
    ) {
      return true;
    }
    const tags = Array.isArray(n.tags) ? n.tags.join(' ') : '';
    return CLOUD_INFRA_TEXT_RE.test(tags);
  });
}

/**
 * Returns true only when at least one non-floating node carries explicit cloud provider metadata
 * (or unambiguous cloud provider tags/VPC names). Prevents showing fake "AWS (10) | GCP (0)".
 */
export function hasExplicitCloudProviders(nodes: Partial<AtlasNode>[]): boolean {
  return nodes.some((n) => {
    if (n.floating) return false;
    if (n.cloudProvider) return true;
    if (n.vpcBoundary && /\b(aws|gcp|azure|on-prem|onprem|us-east|us-central|dc-east|eu-west)\b/i.test(n.vpcBoundary)) {
      return true;
    }
    const tags = Array.isArray(n.tags) ? n.tags.join(' ') : '';
    return /\b(aws|gcp|on-prem|onprem|azure|gke|eks)\b/i.test(tags);
  });
}

/**
 * Safely returns an optional imageUrl attached to a node (http(s) or raster data URI).
 */
export function getSafeNodeImageUrl(node: Partial<AtlasNode> & { imageUrl?: string }): string | null {
  const raw = typeof node.imageUrl === 'string' ? node.imageUrl.trim() : '';
  if (!raw) return null;
  if (/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(raw)) return raw;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : null;
  } catch {
    return null;
  }
}
