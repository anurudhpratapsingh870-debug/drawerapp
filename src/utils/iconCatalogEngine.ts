/**
 * Searchable 5-Pack SVG Icon Catalog & Strict Custom SVG Sanitizer
 *
 * Packs: aws | azure | gcp | tech-logos | general
 * Plus custom team SVG icons resolved directly by name (`[icon: my-logo]`).
 */

export const ICON_PACKS = ['aws', 'azure', 'gcp', 'tech-logos', 'general'] as const;
export type IconPackId = (typeof ICON_PACKS)[number];

export interface CatalogIconItem {
  id: string;
  name: string;
  pack: IconPackId;
  category: string;
  keywords: string[];
  color: string;
  /** Safe inner SVG path/shape primitives inside a 24x24 viewBox */
  svgBody: string;
}

export interface CustomTeamIcon {
  id: string;
  name: string;
  svgSanitized: string;
  createdAt: string;
}

export const BUILTIN_ICON_CATALOG: readonly CatalogIconItem[] = [
  // AWS
  { id: 'aws-ec2', name: 'EC2', pack: 'aws', category: 'Compute', keywords: ['aws', 'ec2', 'vm', 'server', 'compute'], color: '#f97316', svgBody: '<rect x="5" y="5" width="14" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="9" y="9" width="6" height="6" fill="currentColor" opacity="0.3"/>' },
  { id: 'aws-lambda', name: 'Lambda', pack: 'aws', category: 'Compute', keywords: ['aws', 'lambda', 'serverless', 'function'], color: '#f97316', svgBody: '<path d="M6 19l5-10 4 10h3M8 5h3l7 14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>' },
  { id: 'aws-s3', name: 'S3 Bucket', pack: 'aws', category: 'Storage', keywords: ['aws', 's3', 'bucket', 'storage', 'blob'], color: '#16a34a', svgBody: '<path d="M5 7c0-1.6 3.1-3 7-3s7 1.4 7 3l-1.5 11c0 1.4-2.5 2.5-5.5 2.5S6.5 19.4 6.5 18L5 7z" fill="none" stroke="currentColor" stroke-width="1.8"/>' },
  { id: 'aws-rds', name: 'RDS', pack: 'aws', category: 'Database', keywords: ['aws', 'rds', 'sql', 'database', 'postgres'], color: '#2563eb', svgBody: '<ellipse cx="12" cy="6" rx="7" ry="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M5 6v12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V6" fill="none" stroke="currentColor" stroke-width="1.8"/>' },
  { id: 'aws-api-gateway', name: 'API Gateway', pack: 'aws', category: 'Network', keywords: ['aws', 'api', 'gateway', 'edge', 'rest'], color: '#7c3aed', svgBody: '<path d="M7 4v16M17 4v16M10 9l2-2 2 2M14 15l-2 2-2-2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>' },
  { id: 'aws-sqs', name: 'SQS Queue', pack: 'aws', category: 'Messaging', keywords: ['aws', 'sqs', 'queue', 'async', 'message'], color: '#ec4899', svgBody: '<rect x="3" y="8" width="5" height="8" rx="1" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="10" y="8" width="5" height="8" rx="1" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M17 12h4m-2-2l2 2-2 2" fill="none" stroke="currentColor" stroke-width="1.8"/>' },
  // Azure
  { id: 'azure-vm', name: 'Azure VM', pack: 'azure', category: 'Compute', keywords: ['azure', 'vm', 'virtual machine', 'compute'], color: '#0284c7', svgBody: '<polygon points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5" fill="none" stroke="currentColor" stroke-width="1.8"/>' },
  { id: 'azure-functions', name: 'Azure Functions', pack: 'azure', category: 'Compute', keywords: ['azure', 'functions', 'serverless'], color: '#eab308', svgBody: '<path d="M13 3L6 13h5l-1 8 8-10h-5l0-8z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>' },
  { id: 'azure-cosmos', name: 'Cosmos DB', pack: 'azure', category: 'Database', keywords: ['azure', 'cosmos', 'nosql', 'database'], color: '#0ea5e9', svgBody: '<circle cx="12" cy="12" r="5" fill="none" stroke="currentColor" stroke-width="1.8"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-28 12 12)" fill="none" stroke="currentColor" stroke-width="1.5"/>' },
  { id: 'azure-aks', name: 'AKS Cluster', pack: 'azure', category: 'Containers', keywords: ['azure', 'aks', 'kubernetes', 'k8s'], color: '#2563eb', svgBody: '<circle cx="12" cy="5" r="2.2" fill="currentColor"/><circle cx="6" cy="17" r="2.2" fill="currentColor"/><circle cx="18" cy="17" r="2.2" fill="currentColor"/><path d="M12 7v5m0 0l-4.5 3.5m4.5-3.5l4.5 3.5" stroke="currentColor" stroke-width="1.6"/>' },
  // GCP
  { id: 'gcp-cloud-run', name: 'Cloud Run', pack: 'gcp', category: 'Compute', keywords: ['gcp', 'cloud run', 'container', 'serverless'], color: '#4285f4', svgBody: '<path d="M6 4l12 8-12 8 3-8-3-8z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>' },
  { id: 'gcp-bigquery', name: 'BigQuery', pack: 'gcp', category: 'Analytics', keywords: ['gcp', 'bigquery', 'warehouse', 'sql', 'analytics'], color: '#3b82f6', svgBody: '<circle cx="11" cy="11" r="6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M15.5 15.5L20 20M9 13v-2m3 2V9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>' },
  { id: 'gcp-pubsub', name: 'Pub/Sub', pack: 'gcp', category: 'Messaging', keywords: ['gcp', 'pubsub', 'event', 'stream'], color: '#0ea5e9', svgBody: '<circle cx="12" cy="12" r="3" fill="currentColor"/><circle cx="5" cy="7" r="2" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="19" cy="7" r="2" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="20" r="2" fill="none" stroke="currentColor" stroke-width="1.6"/>' },
  { id: 'gcp-gke', name: 'GKE', pack: 'gcp', category: 'Containers', keywords: ['gcp', 'gke', 'kubernetes', 'k8s'], color: '#2563eb', svgBody: '<polygon points="12,3 21,8 21,16 12,21 3,16 3,8" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.6"/>' },
  // Tech Logos
  { id: 'node', name: 'Node.js', pack: 'tech-logos', category: 'Runtime', keywords: ['node', 'nodejs', 'javascript', 'backend'], color: '#16a34a', svgBody: '<polygon points="12,2.5 20,7 20,17 12,21.5 4,17 4,7" fill="none" stroke="currentColor" stroke-width="1.8"/>' },
  { id: 'postgres', name: 'PostgreSQL', pack: 'tech-logos', category: 'Database', keywords: ['postgres', 'postgresql', 'sql', 'db'], color: '#336791', svgBody: '<ellipse cx="12" cy="6.5" rx="6.5" ry="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M5.5 6.5v11c0 1.4 2.9 2.5 6.5 2.5s6.5-1.1 6.5-2.5v-11" fill="none" stroke="currentColor" stroke-width="1.8"/>' },
  { id: 'redis', name: 'Redis', pack: 'tech-logos', category: 'Cache', keywords: ['redis', 'cache', 'memory', 'kv'], color: '#dc2626', svgBody: '<polygon points="12,4 20,8 12,12 4,8" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M4 12l8 4 8-4M4 16l8 4 8-4" fill="none" stroke="currentColor" stroke-width="1.8"/>' },
  { id: 'kafka', name: 'Kafka', pack: 'tech-logos', category: 'Streaming', keywords: ['kafka', 'stream', 'events', 'broker'], color: '#0f172a', svgBody: '<circle cx="8" cy="12" r="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="17" cy="6" r="2" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="17" cy="18" r="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M10.2 10.7L15 7.2M10.2 13.3L15 16.8" stroke="currentColor" stroke-width="1.6"/>' },
  { id: 'react', name: 'React', pack: 'tech-logos', category: 'Frontend', keywords: ['react', 'ui', 'web', 'frontend'], color: '#06b6d4', svgBody: '<circle cx="12" cy="12" r="2" fill="currentColor"/><ellipse cx="12" cy="12" rx="9" ry="3.5" fill="none" stroke="currentColor" stroke-width="1.5"/><ellipse cx="12" cy="12" rx="9" ry="3.5" transform="rotate(60 12 12)" fill="none" stroke="currentColor" stroke-width="1.5"/><ellipse cx="12" cy="12" rx="9" ry="3.5" transform="rotate(120 12 12)" fill="none" stroke="currentColor" stroke-width="1.5"/>' },
  { id: 'github', name: 'GitHub', pack: 'tech-logos', category: 'DevOps', keywords: ['github', 'git', 'repo', 'ci'], color: '#18181b', svgBody: '<circle cx="6" cy="6" r="2" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="18" cy="6" r="2" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="18" r="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M6 8v3a3 3 0 003 3h6a3 3 0 003-3V8M12 14v2" fill="none" stroke="currentColor" stroke-width="1.8"/>' },
  // General
  { id: 'user', name: 'User', pack: 'general', category: 'People', keywords: ['user', 'person', 'actor', 'customer'], color: '#475569', svgBody: '<circle cx="12" cy="8" r="3.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M5 20c0-3.5 3.1-6 7-6s7 2.5 7 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>' },
  { id: 'monitor', name: 'Web App', pack: 'general', category: 'Clients', keywords: ['monitor', 'web', 'browser', 'client', 'app'], color: '#6366f1', svgBody: '<rect x="3" y="4" width="18" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 20h8M12 16v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>' },
  { id: 'database', name: 'Database', pack: 'general', category: 'Data', keywords: ['database', 'db', 'storage', 'sql'], color: '#2563eb', svgBody: '<ellipse cx="12" cy="6" rx="7" ry="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M5 6v12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V6M5 12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5" fill="none" stroke="currentColor" stroke-width="1.8"/>' },
  { id: 'server', name: 'Server', pack: 'general', category: 'Infra', keywords: ['server', 'host', 'backend', 'api'], color: '#475569', svgBody: '<rect x="4" y="4" width="16" height="6" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="4" y="14" width="16" height="6" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/>' },
  { id: 'lock', name: 'Security', pack: 'general', category: 'Security', keywords: ['lock', 'auth', 'security', 'kms', 'secret'], color: '#dc2626', svgBody: '<rect x="5" y="11" width="14" height="9" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 11V8a4 4 0 018 0v3" fill="none" stroke="currentColor" stroke-width="1.8"/>' },
  { id: 'globe', name: 'Internet', pack: 'general', category: 'Network', keywords: ['globe', 'internet', 'cdn', 'dns', 'edge'], color: '#0d9488', svgBody: '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><ellipse cx="12" cy="12" rx="4" ry="9" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M3 12h18" stroke="currentColor" stroke-width="1.5"/>' },
];

/**
 * Strictly sanitizes uploaded custom SVG markup before storing or rendering.
 * Strips scripts, foreignObject, embedded objects, event handlers, javascript: URLs,
 * and dangerous CSS directives.
 */
export function sanitizeCustomSvg(raw: string): {
  ok: true;
  svg: string;
} | {
  ok: false;
  error: string;
} {
  if (typeof raw !== 'string' || !raw.trim()) {
    return { ok: false, error: 'SVG content is required.' };
  }
  if (raw.length > 64_000) {
    return { ok: false, error: 'SVG file exceeds 64 KB limit.' };
  }
  let svg = raw.trim();
  if (!/<svg[\s>]/i.test(svg) || !/<\/svg>/i.test(svg)) {
    return { ok: false, error: 'Uploaded file must contain a valid <svg>...</svg> element.' };
  }

  // Strip dangerous tags completely (including inner content)
  svg = svg
    .replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject\b[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<iframe\b[\s\S]*?<\/iframe>/gi, '')
    .replace(/<object\b[\s\S]*?<\/object>/gi, '')
    .replace(/<embed\b[^>]*\/?>/gi, '')
    .replace(/<style\b[\s\S]*?<\/style>/gi, (block) =>
      /@import|expression\s*\(|javascript:|url\s*\(\s*['"]?https?:/i.test(block) ? '' : block
    )
    // Strip inline event handlers (onclick, onload, onerror, etc.)
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    // Strip javascript:/data:text/html URIs in href/xlink:href/src
    .replace(/\s+(?:xlink:)?(?:href|src)\s*=\s*(?:"\s*(?:javascript:|data:text\/html)[^"]*"|'\s*(?:javascript:|data:text\/html)[^']*')/gi, '');

  if (!/<svg[\s>]/i.test(svg)) {
    return { ok: false, error: 'SVG did not pass security sanitization.' };
  }
  return { ok: true, svg };
}

export function searchIcons(
  query = '',
  pack?: IconPackId,
  customIcons: CustomTeamIcon[] = []
): { builtin: CatalogIconItem[]; custom: CustomTeamIcon[] } {
  const q = query.trim().toLowerCase();
  const builtin = BUILTIN_ICON_CATALOG.filter((item) => {
    if (pack && item.pack !== pack) return false;
    if (!q) return true;
    return (
      item.id.toLowerCase().includes(q) ||
      item.name.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      item.keywords.some((k) => k.includes(q))
    );
  });
  const custom = customIcons.filter((c) => {
    if (pack) return false;
    if (!q) return true;
    return c.name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q);
  });
  return { builtin, custom };
}

export function resolveIconByName(
  name: string,
  customIcons: CustomTeamIcon[] = []
):
  | { kind: 'custom'; icon: CustomTeamIcon }
  | { kind: 'builtin'; icon: CatalogIconItem }
  | null {
  const normalized = name.trim().toLowerCase();
  if (!normalized) return null;
  const customMatch = customIcons.find(
    (c) => c.name.toLowerCase() === normalized || c.id.toLowerCase() === normalized
  );
  if (customMatch) return { kind: 'custom', icon: customMatch };
  const exact = BUILTIN_ICON_CATALOG.find(
    (i) => i.id.toLowerCase() === normalized || i.name.toLowerCase() === normalized
  );
  if (exact) return { kind: 'builtin', icon: exact };
  const kw = BUILTIN_ICON_CATALOG.find((i) => i.keywords.includes(normalized));
  if (kw) return { kind: 'builtin', icon: kw };
  return null;
}
