/**
 * Runtime Icon Resolver for Schema Studio (DSL `[icon: name]`, aliases,
 * dark-mode variant swap, custom team icons, and safe dashed placeholder).
 */

import {
  BUILTIN_SCHEMA_ICONS,
  BUILTIN_SCHEMA_ICON_MAP,
  type SchemaIconMeta,
  type SchemaIconPackId,
} from './manifest';

export interface CustomUploadedIcon {
  id: string;
  name: string;
  svgSanitized: string;
  createdAt?: string;
}

const ICON_ALIASES: Record<string, string> = {
  gw: 'aws-api-gateway',
  gateway: 'aws-api-gateway',
  'api-gateway': 'aws-api-gateway',
  lambda: 'aws-lambda',
  ec2: 'aws-ec2',
  s3: 'aws-s3',
  rds: 'aws-rds',
  dynamodb: 'aws-dynamodb',
  cloudfront: 'aws-cloudfront',
  sqs: 'aws-sqs',
  vpc: 'aws-vpc',
  waf: 'aws-waf',
  aks: 'azure-aks',
  gke: 'gcp-gke',
  'cloud-run': 'gcp-cloud-run',
  bigquery: 'gcp-bigquery',
  pubsub: 'gcp-pubsub',
  spanner: 'gcp-spanner',
  pod: 'k8s-pod',
  k8s: 'k8s-pod',
  kubernetes: 'k8s-pod',
  deployment: 'k8s-deployment',
  ingress: 'k8s-ingress',
  router: 'net-router',
  switch: 'net-switch',
  firewall: 'net-firewall',
  lb: 'net-lb',
  balancer: 'net-lb',
  'load-balancer': 'net-lb',
  nas: 'net-nas',
  wifi: 'net-wlc',
  wlc: 'net-wlc',
  postgresql: 'postgres',
  pg: 'postgres',
  node: 'nodejs',
  go: 'golang',
  ts: 'typescript',
  db: 'database',
  cache: 'redis',
  service: 'server',
  webapp: 'laptop',
  auth: 'lock',
  ai: 'cpu',
  storage: 'folder',
};

export interface ResolvedIcon {
  kind: 'builtin' | 'custom' | 'missing';
  key: string;
  meta?: SchemaIconMeta;
  custom?: CustomUploadedIcon;
  effectiveColor: string;
}

export function resolveSchemaIcon(
  rawKey: string | undefined | null,
  options?: { theme?: 'light' | 'dark'; customIcons?: CustomUploadedIcon[] }
): ResolvedIcon {
  const key = (rawKey || '').trim().toLowerCase().replace(/\s+/g, '-');
  if (!key) {
    return { kind: 'missing', key: '', effectiveColor: 'currentColor' };
  }
  const theme = options?.theme || 'light';

  // 1. Check custom team icons first (allows overriding built-ins intentionally)
  const customMatch = (options?.customIcons || []).find(
    (c) => c.name.toLowerCase() === key
  );
  if (customMatch) {
    return {
      kind: 'custom',
      key,
      custom: customMatch,
      effectiveColor: 'currentColor',
    };
  }

  // 2. Direct built-in hit or alias lookup
  const canonical = ICON_ALIASES[key] || key;
  const meta = BUILTIN_SCHEMA_ICON_MAP.get(canonical);
  if (meta) {
    const effectiveColor =
      theme === 'dark' && meta.darkAccentColor ? meta.darkAccentColor : meta.accentColor;
    return { kind: 'builtin', key: canonical, meta, effectiveColor };
  }

  return { kind: 'missing', key, effectiveColor: 'currentColor' };
}

export function filterSchemaIcons(
  query: string,
  pack: SchemaIconPackId | 'all' | 'custom',
  customIcons: CustomUploadedIcon[] = []
): { builtin: SchemaIconMeta[]; custom: CustomUploadedIcon[] } {
  const q = query.trim().toLowerCase();
  const matchBuilt = (item: SchemaIconMeta) => {
    if (pack === 'custom') return false;
    if (pack !== 'all' && item.category !== pack) return false;
    if (!q) return true;
    return (
      item.id.toLowerCase().includes(q) ||
      item.name.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      item.tags.some((t) => t.toLowerCase().includes(q))
    );
  };
  const matchCustom = (item: CustomUploadedIcon) => {
    if (pack !== 'all' && pack !== 'custom') return false;
    if (!q) return true;
    return item.name.toLowerCase().includes(q);
  };
  return {
    builtin: BUILTIN_SCHEMA_ICONS.filter(matchBuilt),
    custom: customIcons.filter(matchCustom),
  };
}
