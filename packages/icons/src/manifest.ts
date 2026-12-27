/**
 * Typed 8-Pack Offline Icon Manifest for Schema Studio (Eraser.io parity).
 *
 * Includes crisp, hand-crafted geometric SVGs across ALL 8 canonical packs
 * immediately available offline on first boot:
 *   1. general     (monochrome 24x24 UI/topology glyphs)
 *   2. tech-logos  (languages, frameworks, databases, messaging, observability)
 *   3. aws         (Amazon Web Services architecture icons)
 *   4. azure       (Microsoft Azure architecture icons)
 *   5. gcp         (Google Cloud Platform architecture icons)
 *   6. oci         (Oracle Cloud Infrastructure architecture icons)
 *   7. k8s         (CNCF Kubernetes workload & networking icons)
 *   8. network     (Cisco & generic topology glyphs: router, switch, firewall, lb, nas, wlc)
 *
 * Seamlessly merges with external vendor SVG packs imported via
 * `packages/icons/scripts/sync-icons.ts` and custom team icons from `/api/icons`.
 */

import { EXTENDED_SCHEMA_ICONS } from './manifestExtra';

export const SCHEMA_ICON_PACKS = [
  'general',
  'tech-logos',
  'aws',
  'azure',
  'gcp',
  'oci',
  'k8s',
  'network',
] as const;

export type SchemaIconPackId = (typeof SCHEMA_ICON_PACKS)[number];

export interface SchemaIconMeta {
  id: string; // canonical DSL key, e.g. "aws-lambda" or "k8s-pod"
  name: string; // human display label
  category: SchemaIconPackId;
  tags: string[];
  isMonochrome: boolean;
  hasDarkVariant: boolean;
  viewBox: string;
  bodySvg: string; // inner SVG markup (clean, safe, zero scripts)
  accentColor: string;
  darkAccentColor?: string;
}

export const SCHEMA_ICON_PACK_LABELS: Record<SchemaIconPackId | 'all' | 'custom', string> = {
  all: 'All',
  general: 'General',
  'tech-logos': 'Tech',
  aws: 'AWS',
  azure: 'Azure',
  gcp: 'GCP',
  k8s: 'K8s',
  network: 'Network',
  oci: 'OCI',
  custom: 'Custom',
};

const icon = (
  id: string,
  name: string,
  category: SchemaIconPackId,
  tags: string[],
  accentColor: string,
  bodySvg: string,
  opts?: { isMonochrome?: boolean; darkAccentColor?: string }
): SchemaIconMeta => ({
  id,
  name,
  category,
  tags,
  isMonochrome: opts?.isMonochrome ?? category === 'general',
  hasDarkVariant: Boolean(opts?.darkAccentColor),
  viewBox: '0 0 24 24',
  bodySvg,
  accentColor,
  darkAccentColor: opts?.darkAccentColor,
});

const BASE_SCHEMA_ICONS: SchemaIconMeta[] = [
  // ── 1. GENERAL (20) ────────────────────────────────────────────────────────
  icon('user', 'User', 'general', ['person', 'actor', 'client', 'c4'], 'currentColor',
    '<circle cx="12" cy="8" r="4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M5 20a7 7 0 0 1 14 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'),
  icon('users', 'Users', 'general', ['team', 'group', 'org'], 'currentColor',
    '<circle cx="9" cy="8" r="3.2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M3 19a6 6 0 0 1 12 0" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="17" cy="9" r="2.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M16 14.5a5 5 0 0 1 5 4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>'),
  icon('globe', 'Web / Globe', 'general', ['internet', 'browser', 'public', 'cdn'], 'currentColor',
    '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.7"/><ellipse cx="12" cy="12" rx="4" ry="9" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M3 12h18" stroke="currentColor" stroke-width="1.5"/>'),
  icon('server', 'Server', 'general', ['host', 'compute', 'node', 'service'], 'currentColor',
    '<rect x="3" y="4" width="18" height="6.5" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.7"/><rect x="3" y="13.5" width="18" height="6.5" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="7" cy="7.25" r="1" fill="currentColor"/><circle cx="7" cy="16.75" r="1" fill="currentColor"/>'),
  icon('database', 'Database', 'general', ['db', 'sql', 'storage', 'table'], 'currentColor',
    '<ellipse cx="12" cy="6" rx="7.5" ry="3" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M4.5 6v12c0 1.66 3.36 3 7.5 3s7.5-1.34 7.5-3V6" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M4.5 12c0 1.66 3.36 3 7.5 3s7.5-1.34 7.5-3" fill="none" stroke="currentColor" stroke-width="1.6"/>'),
  icon('cloud', 'Cloud', 'general', ['saas', 'region', 'external'], 'currentColor',
    '<path d="M7 18h10.5a4 4 0 0 0 .4-7.98A5.5 5.5 0 0 0 7.2 8.7 3.7 3.7 0 0 0 7 18Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>'),
  icon('lock', 'Auth / Lock', 'general', ['security', 'iam', 'tls', 'secret'], 'currentColor',
    '<rect x="5" y="10" width="14" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>'),
  icon('shield', 'Security Shield', 'general', ['waf', 'compliance', 'policy'], 'currentColor',
    '<path d="M12 3l7.5 3v5.5c0 4.5-3 7.8-7.5 9.5-4.5-1.7-7.5-5-7.5-9.5V6L12 3Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M9 12l2 2 4-4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>'),
  icon('key', 'API Key', 'general', ['token', 'oauth', 'jwt', 'credential'], 'currentColor',
    '<circle cx="8" cy="14" r="4" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M11 11l9-9M17 5l3 3M14 8l2 2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>'),
  icon('queue', 'Queue / Stream', 'general', ['message', 'event', 'broker', 'async'], 'currentColor',
    '<rect x="3" y="6" width="5" height="12" rx="1" fill="none" stroke="currentColor" stroke-width="1.7"/><rect x="9.5" y="6" width="5" height="12" rx="1" fill="none" stroke="currentColor" stroke-width="1.7"/><rect x="16" y="6" width="5" height="12" rx="1" fill="none" stroke="currentColor" stroke-width="1.7"/>'),
  icon('bolt', 'Function / Compute', 'general', ['lambda', 'trigger', 'fast', 'edge'], 'currentColor',
    '<path d="M13 2L4.5 13H11l-1 9L19.5 10H13l0-8Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>'),
  icon('mobile', 'Mobile App', 'general', ['ios', 'android', 'phone', 'client'], 'currentColor',
    '<rect x="7" y="2.5" width="10" height="19" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="12" cy="18.2" r="0.9" fill="currentColor"/>'),
  icon('laptop', 'Web Client', 'general', ['desktop', 'frontend', 'ui'], 'currentColor',
    '<rect x="4" y="4.5" width="16" height="11" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M2 18.5h20" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'),
  icon('terminal', 'CLI / Worker', 'general', ['shell', 'script', 'job', 'cron'], 'currentColor',
    '<rect x="3" y="4" width="18" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M7 9l3.5 3L7 15M12.5 15H17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>'),
  icon('git', 'Git Repo', 'general', ['branch', 'ci', 'source', 'code'], 'currentColor',
    '<circle cx="6" cy="6" r="2.2" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="18" cy="6" r="2.2" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="6" cy="18" r="2.2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M6 8.2v7.6M18 8.2c0 4.5-6 3.5-12 7.6" fill="none" stroke="currentColor" stroke-width="1.7"/>'),
  icon('monitor', 'Observability', 'general', ['metrics', 'logs', 'apm', 'trace'], 'currentColor',
    '<rect x="3" y="4" width="18" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M6 14l3-4 3.5 3 2.5-5 3 6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>'),
  icon('webhook', 'Webhook / API', 'general', ['http', 'rest', 'callback'], 'currentColor',
    '<circle cx="12" cy="6" r="3" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="6.5" cy="17.5" r="3" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="17.5" cy="17.5" r="3" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M10.5 8.5L8 14.5M13.5 8.5L16 14.5M9.5 17.5h5" stroke="currentColor" stroke-width="1.6"/>'),
  icon('folder', 'Storage Bucket', 'general', ['files', 'object', 'blob', 'docs'], 'currentColor',
    '<path d="M3 7a2 2 0 0 1 2-2h4.2l2 2H19a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>'),
  icon('cpu', 'AI / Inference', 'general', ['llm', 'gpu', 'ml', 'model'], 'currentColor',
    '<rect x="7" y="7" width="10" height="10" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M9.5 3v4M14.5 3v4M9.5 17v4M14.5 17v4M3 9.5h4M3 14.5h4M17 9.5h4M17 14.5h4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>'),
  icon('mail', 'Email / Notify', 'general', ['smtp', 'alert', 'notification'], 'currentColor',
    '<rect x="3" y="5.5" width="18" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M4 7l8 6 8-6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>'),

  // ── 2. TECH LOGOS (12) ─────────────────────────────────────────────────────
  icon('react', 'React', 'tech-logos', ['frontend', 'ui', 'spa', 'js'], '#0891B2',
    '<ellipse cx="12" cy="12" rx="9" ry="3.8" fill="none" stroke="#0891B2" stroke-width="1.6"/><ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(60 12 12)" fill="none" stroke="#0891B2" stroke-width="1.6"/><ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(-60 12 12)" fill="none" stroke="#0891B2" stroke-width="1.6"/><circle cx="12" cy="12" r="1.8" fill="#0891B2"/>',
    { darkAccentColor: '#22D3EE' }),
  icon('nodejs', 'Node.js', 'tech-logos', ['javascript', 'runtime', 'api', 'backend'], '#15803D',
    '<path d="M12 2.5l8 4.6v9.8L12 21.5 4 16.9V7.1L12 2.5Z" fill="#15803D1A" stroke="#15803D" stroke-width="1.7" stroke-linejoin="round"/><text x="12" y="14.5" text-anchor="middle" font-size="7" font-weight="700" fill="#15803D" font-family="ui-monospace,monospace">JS</text>',
    { darkAccentColor: '#4ADE80' }),
  icon('python', 'Python', 'tech-logos', ['ml', 'ai', 'django', 'fastapi'], '#2563EB',
    '<path d="M12 3c-3.5 0-3.5 1.8-3.5 3.5V9h7v1H6.5C4.5 10 3 11.4 3 13.8s1.3 3.7 3.5 3.7H8v-2c0-2 1.6-3.5 3.6-3.5h4.2c1.6 0 2.7-1.2 2.7-2.8V6.2C18.5 4.2 16 3 12 3Z" fill="#2563EB22" stroke="#2563EB" stroke-width="1.4"/><circle cx="10.2" cy="6.2" r="0.9" fill="#2563EB"/><circle cx="13.8" cy="17.8" r="0.9" fill="#D97706"/>',
    { darkAccentColor: '#60A5FA' }),
  icon('golang', 'Go', 'tech-logos', ['go', 'grpc', 'microservice'], '#0284C7',
    '<rect x="2.5" y="6.5" width="19" height="11" rx="5.5" fill="#0284C71A" stroke="#0284C7" stroke-width="1.6"/><text x="12" y="14.5" text-anchor="middle" font-size="8" font-weight="800" fill="#0284C7" font-family="ui-sans-serif,sans-serif">GO</text>',
    { darkAccentColor: '#38BDF8' }),
  icon('typescript', 'TypeScript', 'tech-logos', ['ts', 'javascript', 'web'], '#1D4ED8',
    '<rect x="3" y="3" width="18" height="18" rx="3" fill="#1D4ED8" stroke="#1D4ED8" stroke-width="1.2"/><text x="15.2" y="17.8" text-anchor="end" font-size="9.5" font-weight="700" fill="#FFFFFF" font-family="ui-sans-serif,sans-serif">TS</text>'),
  icon('postgres', 'PostgreSQL', 'tech-logos', ['pg', 'sql', 'rds', 'database'], '#336791',
    '<ellipse cx="12" cy="6" rx="7" ry="2.8" fill="#33679124" stroke="#336791" stroke-width="1.7"/><path d="M5 6v12c0 1.55 3.13 2.8 7 2.8s7-1.25 7-2.8V6" fill="#33679114" stroke="#336791" stroke-width="1.7"/><path d="M5 12c0 1.55 3.13 2.8 7 2.8s7-1.25 7-2.8" fill="none" stroke="#336791" stroke-width="1.5"/>',
    { darkAccentColor: '#7CB3E2' }),
  icon('redis', 'Redis', 'tech-logos', ['cache', 'kv', 'memory', 'pubsub'], '#DC2626',
    '<path d="M12 4l8 3.6-8 3.6-8-3.6L12 4Z" fill="#DC262626" stroke="#DC2626" stroke-width="1.6" stroke-linejoin="round"/><path d="M4 12l8 3.6 8-3.6M4 16.4l8 3.6 8-3.6" fill="none" stroke="#DC2626" stroke-width="1.6" stroke-linejoin="round"/>',
    { darkAccentColor: '#F87171' }),
  icon('kafka', 'Apache Kafka', 'tech-logos', ['stream', 'broker', 'topic', 'events'], '#171717',
    '<circle cx="12" cy="12" r="2.6" fill="none" stroke="#242424" stroke-width="1.7"/><circle cx="12" cy="5" r="2" fill="none" stroke="#242424" stroke-width="1.6"/><circle cx="18" cy="15.5" r="2" fill="none" stroke="#242424" stroke-width="1.6"/><circle cx="6" cy="15.5" r="2" fill="none" stroke="#242424" stroke-width="1.6"/><path d="M12 7v2.4M14.3 13.3l1.9 1.1M9.7 13.3l-1.9 1.1" stroke="#242424" stroke-width="1.6"/>',
    { darkAccentColor: '#E5E7EB' }),
  icon('docker', 'Docker', 'tech-logos', ['container', 'image', 'compose'], '#0EA5E9',
    '<rect x="5" y="10" width="3" height="3" fill="#0EA5E9"/><rect x="8.8" y="10" width="3" height="3" fill="#0EA5E9"/><rect x="12.6" y="10" width="3" height="3" fill="#0EA5E9"/><rect x="8.8" y="6.3" width="3" height="3" fill="#0EA5E9"/><path d="M3 13.5h15.5c1.5 0 2.5-.8 3-2 .5 4.2-2.6 7-8.2 7-6 0-10-2.1-10.3-5Z" fill="#0EA5E922" stroke="#0EA5E9" stroke-width="1.5"/>'),
  icon('graphql', 'GraphQL', 'tech-logos', ['api', 'query', 'schema'], '#DB2777',
    '<path d="M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9L12 3Z" fill="none" stroke="#DB2777" stroke-width="1.6"/><circle cx="12" cy="3" r="1.4" fill="#DB2777"/><circle cx="19.8" cy="7.5" r="1.4" fill="#DB2777"/><circle cx="19.8" cy="16.5" r="1.4" fill="#DB2777"/><circle cx="12" cy="21" r="1.4" fill="#DB2777"/><circle cx="4.2" cy="16.5" r="1.4" fill="#DB2777"/><circle cx="4.2" cy="7.5" r="1.4" fill="#DB2777"/>'),
  icon('stripe', 'Stripe', 'tech-logos', ['payments', 'billing', 'checkout'], '#4F46E5',
    '<rect x="3" y="4" width="18" height="16" rx="3" fill="#4F46E51A" stroke="#4F46E5" stroke-width="1.7"/><text x="12" y="16" text-anchor="middle" font-size="11" font-weight="800" fill="#4F46E5">S</text>',
    { darkAccentColor: '#818CF8' }),
  icon('github', 'GitHub', 'tech-logos', ['git', 'repo', 'pr', 'actions'], '#242424',
    '<path d="M12 2.5a9.5 9.5 0 0 0-3 18.5c.5.1.7-.2.7-.5v-1.8c-2.6.6-3.2-1.2-3.2-1.2-.4-1.1-1-1.4-1-1.4-.9-.6 0-.6 0-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.3 1 2.8.8.1-.6.3-1 .6-1.3-2.1-.2-4.3-1-4.3-4.6 0-1 .4-1.9 1-2.5-.1-.2-.4-1.2.1-2.5 0 0 .8-.3 2.6 1a9 9 0 0 1 4.8 0c1.8-1.3 2.6-1 2.6-1 .5 1.3.2 2.3.1 2.5.6.6 1 1.5 1 2.5 0 3.6-2.2 4.4-4.3 4.6.4.3.7.9.7 1.8v2.6c0 .3.2.6.7.5A9.5 9.5 0 0 0 12 2.5Z" fill="#242424"/>',
    { darkAccentColor: '#F3F4F6' }),

  // ── 3. AWS (10) ────────────────────────────────────────────────────────────
  icon('aws-lambda', 'AWS Lambda', 'aws', ['serverless', 'compute', 'faas', 'lambda'], '#D97706',
    '<rect x="2.5" y="2.5" width="19" height="19" rx="3" fill="#ED71001A" stroke="#ED7100" stroke-width="1.6"/><path d="M7.5 17.5L11 9.5h-1.8L8.2 6.5H12l4.8 11h-2.3l-2.3-5.6-2.4 5.6H7.5Z" fill="#ED7100"/>'),
  icon('aws-ec2', 'AWS EC2', 'aws', ['vm', 'compute', 'instance'], '#D97706',
    '<rect x="2.5" y="2.5" width="19" height="19" rx="3" fill="#ED71001A" stroke="#ED7100" stroke-width="1.6"/><rect x="7" y="7" width="10" height="10" rx="1.2" fill="none" stroke="#ED7100" stroke-width="1.6"/><path d="M9.5 4.5V7M14.5 4.5V7M9.5 17v2.5M14.5 17v2.5M4.5 9.5H7M4.5 14.5H7M17 9.5h2.5M17 14.5h2.5" stroke="#ED7100" stroke-width="1.5"/>'),
  icon('aws-s3', 'Amazon S3', 'aws', ['bucket', 'object', 'storage'], '#15803D',
    '<rect x="2.5" y="2.5" width="19" height="19" rx="3" fill="#3F86241A" stroke="#3F8624" stroke-width="1.6"/><ellipse cx="12" cy="7.5" rx="5.5" ry="2" fill="none" stroke="#3F8624" stroke-width="1.5"/><path d="M6.5 7.5l1 9.2c0 1.1 2 1.8 4.5 1.8s4.5-.7 4.5-1.8l1-9.2" fill="none" stroke="#3F8624" stroke-width="1.5"/>'),
  icon('aws-rds', 'Amazon RDS', 'aws', ['database', 'postgres', 'mysql', 'sql'], '#2563EB',
    '<rect x="2.5" y="2.5" width="19" height="19" rx="3" fill="#3B48CC1A" stroke="#3B48CC" stroke-width="1.6"/><ellipse cx="12" cy="7.5" rx="5" ry="1.9" fill="none" stroke="#3B48CC" stroke-width="1.5"/><path d="M7 7.5v8.8c0 1 2.2 1.9 5 1.9s5-.9 5-1.9V7.5M7 11.8c0 1 2.2 1.9 5 1.9s5-.9 5-1.9" fill="none" stroke="#3B48CC" stroke-width="1.5"/>'),
  icon('aws-dynamodb', 'DynamoDB', 'aws', ['nosql', 'kv', 'database'], '#2563EB',
    '<rect x="2.5" y="2.5" width="19" height="19" rx="3" fill="#3B48CC1A" stroke="#3B48CC" stroke-width="1.6"/><path d="M13 5.5l-4.5 7H12l-1 6 4.5-7H12l1-6Z" fill="#3B48CC"/>'),
  icon('aws-api-gateway', 'API Gateway', 'aws', ['rest', 'http', 'websocket', 'edge'], '#7C3AED',
    '<rect x="2.5" y="2.5" width="19" height="19" rx="3" fill="#8C4FFF1A" stroke="#8C4FFF" stroke-width="1.6"/><path d="M6.5 9.5L4 12l2.5 2.5M17.5 9.5L20 12l-2.5 2.5M10 16l4-8" fill="none" stroke="#8C4FFF" stroke-width="1.6" stroke-linecap="round"/>'),
  icon('aws-cloudfront', 'CloudFront', 'aws', ['cdn', 'edge', 'dns'], '#7C3AED',
    '<rect x="2.5" y="2.5" width="19" height="19" rx="3" fill="#8C4FFF1A" stroke="#8C4FFF" stroke-width="1.6"/><circle cx="12" cy="12" r="5.5" fill="none" stroke="#8C4FFF" stroke-width="1.5"/><path d="M6.5 12h11M12 6.5a8 8 0 0 1 0 11M12 6.5a8 8 0 0 0 0 11" fill="none" stroke="#8C4FFF" stroke-width="1.2"/>'),
  icon('aws-sqs', 'Amazon SQS', 'aws', ['queue', 'messaging', 'async'], '#DB2777',
    '<rect x="2.5" y="2.5" width="19" height="19" rx="3" fill="#E7157B1A" stroke="#E7157B" stroke-width="1.6"/><rect x="6" y="8" width="3" height="8" rx="0.6" fill="#E7157B"/><rect x="10.5" y="8" width="3" height="8" rx="0.6" fill="#E7157B"/><rect x="15" y="8" width="3" height="8" rx="0.6" fill="#E7157B"/>'),
  icon('aws-vpc', 'Amazon VPC', 'aws', ['network', 'subnet', 'cidr'], '#7C3AED',
    '<rect x="2.5" y="2.5" width="19" height="19" rx="3" fill="#8C4FFF12" stroke="#8C4FFF" stroke-width="1.6" stroke-dasharray="3 2"/><path d="M8.5 15h7.2a2.6 2.6 0 0 0 .3-5.2 3.5 3.5 0 0 0-6.8-.9A2.4 2.4 0 0 0 8.5 15Z" fill="none" stroke="#8C4FFF" stroke-width="1.5"/>'),
  icon('aws-waf', 'AWS WAF', 'aws', ['firewall', 'security', 'shield'], '#DC2626',
    '<rect x="2.5" y="2.5" width="19" height="19" rx="3" fill="#DD344C1A" stroke="#DD344C" stroke-width="1.6"/><path d="M12 6l5.5 2.2v4c0 3.2-2.2 5.4-5.5 6.8-3.3-1.4-5.5-3.6-5.5-6.8v-4L12 6Z" fill="none" stroke="#DD344C" stroke-width="1.6"/>'),

  // ── 4. AZURE (6) ───────────────────────────────────────────────────────────
  icon('azure-aks', 'Azure AKS', 'azure', ['kubernetes', 'container', 'azure'], '#0078D4',
    '<path d="M12 3l8 4.6v8.8L12 21l-8-4.6V7.6L12 3Z" fill="#0078D41F" stroke="#0078D4" stroke-width="1.7"/><circle cx="12" cy="12" r="3" fill="none" stroke="#0078D4" stroke-width="1.6"/><path d="M12 6v3M12 15v3M6.8 9l2.6 1.5M14.6 13.5l2.6 1.5M17.2 9l-2.6 1.5M9.4 13.5L6.8 15" stroke="#0078D4" stroke-width="1.4"/>'),
  icon('azure-functions', 'Azure Functions', 'azure', ['serverless', 'compute'], '#0078D4',
    '<path d="M13 3L5.5 13H12l-1 8 7.5-10H12l1-8Z" fill="#F59E0B2A" stroke="#0078D4" stroke-width="1.6" stroke-linejoin="round"/>'),
  icon('azure-sql', 'Azure SQL', 'azure', ['database', 'sql', 'managed'], '#0078D4',
    '<ellipse cx="12" cy="6.5" rx="7" ry="2.6" fill="#0078D422" stroke="#0078D4" stroke-width="1.6"/><path d="M5 6.5v11c0 1.4 3.1 2.6 7 2.6s7-1.2 7-2.6v-11M5 12c0 1.4 3.1 2.6 7 2.6s7-1.2 7-2.6" fill="none" stroke="#0078D4" stroke-width="1.6"/>'),
  icon('azure-blob', 'Blob Storage', 'azure', ['storage', 'object', 'files'], '#0078D4',
    '<rect x="3.5" y="5" width="17" height="14" rx="2" fill="#0078D418" stroke="#0078D4" stroke-width="1.6"/><rect x="6.5" y="9" width="11" height="2.8" rx="0.8" fill="#0078D4"/><rect x="6.5" y="13.5" width="11" height="2.8" rx="0.8" fill="#0078D488"/>'),
  icon('azure-vnet', 'Azure VNet', 'azure', ['network', 'subnet', 'vpc'], '#0078D4',
    '<path d="M8 7l-4 5 4 5M16 7l4 5-4 5" fill="none" stroke="#0078D4" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="12" r="2.2" fill="#0078D4"/>'),
  icon('azure-entra', 'Entra ID', 'azure', ['auth', 'sso', 'iam', 'identity'], '#0284C7',
    '<path d="M12 3.5l8 9-8 8-8-8 8-9Z" fill="#0284C71F" stroke="#0284C7" stroke-width="1.6" stroke-linejoin="round"/><circle cx="12" cy="12" r="2.4" fill="#0284C7"/>'),

  // ── 5. GCP (6) ─────────────────────────────────────────────────────────────
  icon('gcp-cloud-run', 'Cloud Run', 'gcp', ['container', 'serverless', 'gcp'], '#1A73E8',
    '<path d="M5 4l14 8-14 8 3-8-3-8Z" fill="#1A73E822" stroke="#1A73E8" stroke-width="1.6" stroke-linejoin="round"/>'),
  icon('gcp-gke', 'Google GKE', 'gcp', ['kubernetes', 'cluster', 'gcp'], '#1A73E8',
    '<path d="M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9L12 3Z" fill="#1A73E81A" stroke="#1A73E8" stroke-width="1.6"/><circle cx="12" cy="12" r="2.8" fill="#1A73E8"/>'),
  icon('gcp-bigquery', 'BigQuery', 'gcp', ['warehouse', 'analytics', 'sql'], '#1A73E8',
    '<circle cx="10.5" cy="10.5" r="6" fill="#1A73E81A" stroke="#1A73E8" stroke-width="1.7"/><path d="M15 15l5 5M8 12V9.5M10.5 12V8M13 12v-1.8" stroke="#1A73E8" stroke-width="1.8" stroke-linecap="round"/>'),
  icon('gcp-pubsub', 'Pub/Sub', 'gcp', ['messaging', 'stream', 'events'], '#1A73E8',
    '<circle cx="12" cy="12" r="2.8" fill="#1A73E8"/><circle cx="5.5" cy="7" r="1.8" fill="#1A73E899"/><circle cx="18.5" cy="7" r="1.8" fill="#1A73E899"/><circle cx="5.5" cy="17" r="1.8" fill="#1A73E899"/><circle cx="18.5" cy="17" r="1.8" fill="#1A73E899"/><path d="M7.1 8.1L9.7 10.2M16.9 8.1l-2.6 2.1M7.1 15.9l2.6-2.1M16.9 15.9l-2.6-2.1" stroke="#1A73E8" stroke-width="1.4"/>'),
  icon('gcp-spanner', 'Cloud Spanner', 'gcp', ['database', 'distributed', 'sql'], '#1A73E8',
    '<rect x="4" y="4" width="16" height="16" rx="3" fill="#1A73E818" stroke="#1A73E8" stroke-width="1.6"/><circle cx="12" cy="12" r="4" fill="none" stroke="#1A73E8" stroke-width="1.6"/><path d="M12 5v3M12 16v3M5 12h3M16 12h3" stroke="#1A73E8" stroke-width="1.6"/>'),
  icon('gcp-gcs', 'Cloud Storage', 'gcp', ['bucket', 'object', 'files'], '#1A73E8',
    '<rect x="4" y="5" width="16" height="6" rx="1.2" fill="#1A73E820" stroke="#1A73E8" stroke-width="1.6"/><rect x="4" y="13" width="16" height="6" rx="1.2" fill="#1A73E814" stroke="#1A73E8" stroke-width="1.6"/><circle cx="8" cy="8" r="1" fill="#1A73E8"/><circle cx="8" cy="16" r="1" fill="#1A73E8"/>'),

  // ── 6. OCI (4) ─────────────────────────────────────────────────────────────
  icon('oci-compute', 'OCI Compute', 'oci', ['oracle', 'vm', 'cloud'], '#C74634',
    '<rect x="3" y="3" width="18" height="18" rx="3" fill="#C746341A" stroke="#C74634" stroke-width="1.6"/><rect x="7" y="7" width="10" height="10" rx="1.5" fill="none" stroke="#C74634" stroke-width="1.6"/>'),
  icon('oci-adb', 'Autonomous DB', 'oci', ['oracle', 'database', 'sql'], '#C74634',
    '<ellipse cx="12" cy="6.5" rx="6.5" ry="2.5" fill="#C7463420" stroke="#C74634" stroke-width="1.6"/><path d="M5.5 6.5v11c0 1.4 2.9 2.5 6.5 2.5s6.5-1.1 6.5-2.5v-11" fill="none" stroke="#C74634" stroke-width="1.6"/>'),
  icon('oci-vcn', 'OCI VCN', 'oci', ['oracle', 'network', 'subnet'], '#C74634',
    '<rect x="3" y="4" width="18" height="16" rx="3" fill="#C7463412" stroke="#C74634" stroke-width="1.6" stroke-dasharray="3 2"/><circle cx="12" cy="12" r="3" fill="none" stroke="#C74634" stroke-width="1.6"/>'),
  icon('oci-object', 'OCI Object Store', 'oci', ['oracle', 'bucket', 'storage'], '#C74634',
    '<path d="M5 7h14l-1.5 11.5a2 2 0 0 1-2 1.5H8.5a2 2 0 0 1-2-1.5L5 7Z" fill="#C7463418" stroke="#C74634" stroke-width="1.6"/><path d="M8 7V5.5A1.5 1.5 0 0 1 9.5 4h5A1.5 1.5 0 0 1 16 5.5V7" fill="none" stroke="#C74634" stroke-width="1.6"/>'),

  // ── 7. KUBERNETES (6) ──────────────────────────────────────────────────────
  icon('k8s-pod', 'K8s Pod', 'k8s', ['kubernetes', 'container', 'workload'], '#326CE5',
    '<path d="M12 3l8 4.6v8.8L12 21l-8-4.6V7.6L12 3Z" fill="#326CE51F" stroke="#326CE5" stroke-width="1.7"/><rect x="8.5" y="8.5" width="7" height="7" rx="1" fill="#326CE533" stroke="#326CE5" stroke-width="1.4"/>'),
  icon('k8s-deployment', 'Deployment', 'k8s', ['kubernetes', 'replicaset', 'rollout'], '#326CE5',
    '<path d="M12 3l8 4.6v8.8L12 21l-8-4.6V7.6L12 3Z" fill="#326CE514" stroke="#326CE5" stroke-width="1.6"/><rect x="7.5" y="8" width="4" height="4" fill="#326CE5"/><rect x="12.5" y="8" width="4" height="4" fill="#326CE599"/><rect x="10" y="12.8" width="4" height="4" fill="#326CE5CC"/>'),
  icon('k8s-service', 'K8s Service', 'k8s', ['kubernetes', 'svc', 'clusterip'], '#326CE5',
    '<path d="M12 3l8 4.6v8.8L12 21l-8-4.6V7.6L12 3Z" fill="#326CE518" stroke="#326CE5" stroke-width="1.6"/><circle cx="12" cy="8.5" r="1.5" fill="#326CE5"/><circle cx="8.5" cy="14.5" r="1.5" fill="#326CE5"/><circle cx="15.5" cy="14.5" r="1.5" fill="#326CE5"/><path d="M12 10l-2.8 3.2M12 10l2.8 3.2" stroke="#326CE5" stroke-width="1.4"/>'),
  icon('k8s-ingress', 'Ingress', 'k8s', ['kubernetes', 'nginx', 'proxy', 'tls'], '#326CE5',
    '<path d="M12 3l8 4.6v8.8L12 21l-8-4.6V7.6L12 3Z" fill="#326CE518" stroke="#326CE5" stroke-width="1.6"/><path d="M7 12h10M13.5 8.5L17 12l-3.5 3.5" fill="none" stroke="#326CE5" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>'),
  icon('k8s-configmap', 'ConfigMap', 'k8s', ['kubernetes', 'env', 'config'], '#326CE5',
    '<path d="M12 3l8 4.6v8.8L12 21l-8-4.6V7.6L12 3Z" fill="#326CE514" stroke="#326CE5" stroke-width="1.6"/><path d="M8.5 9.5h7M8.5 12h7M8.5 14.5h4.5" stroke="#326CE5" stroke-width="1.6" stroke-linecap="round"/>'),
  icon('k8s-pvc', 'Volume / PVC', 'k8s', ['kubernetes', 'storage', 'disk'], '#326CE5',
    '<path d="M12 3l8 4.6v8.8L12 21l-8-4.6V7.6L12 3Z" fill="#326CE514" stroke="#326CE5" stroke-width="1.6"/><ellipse cx="12" cy="9.5" rx="4.2" ry="1.6" fill="none" stroke="#326CE5" stroke-width="1.4"/><path d="M7.8 9.5v5c0 .9 1.9 1.6 4.2 1.6s4.2-.7 4.2-1.6v-5" fill="none" stroke="#326CE5" stroke-width="1.4"/>'),

  // ── 8. NETWORK / CISCO (6) ─────────────────────────────────────────────────
  icon('net-router', 'Router', 'network', ['cisco', 'gateway', 'bgp', 'l3'], '#049FD9',
    '<circle cx="12" cy="12" r="8.5" fill="#049FD91A" stroke="#049FD9" stroke-width="1.7"/><path d="M12 6.5v11M6.5 12h11M12 6.5l-2 2M12 6.5l2 2M12 17.5l-2-2M12 17.5l2-2M6.5 12l2-2M6.5 12l2 2M17.5 12l-2-2M17.5 12l-2 2" stroke="#049FD9" stroke-width="1.35" stroke-linecap="round"/>'),
  icon('net-switch', 'Switch', 'network', ['cisco', 'vlan', 'l2', 'ethernet'], '#049FD9',
    '<rect x="3" y="7" width="18" height="10" rx="2" fill="#049FD91A" stroke="#049FD9" stroke-width="1.7"/><path d="M7 10.5h6M11.5 9l1.8 1.5-1.8 1.5M17 13.5h-6M12.5 12l-1.8 1.5 1.8 1.5" stroke="#049FD9" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>'),
  icon('net-firewall', 'Firewall', 'network', ['cisco', 'asa', 'security', 'dmz'], '#DC2626',
    '<rect x="3" y="5" width="18" height="14" rx="1.5" fill="#DC262618" stroke="#DC2626" stroke-width="1.6"/><path d="M3 9.7h18M3 14.3h18M9 5v4.7M15 5v4.7M6 9.7v4.6M12 9.7v4.6M18 9.7v4.6M9 14.3V19M15 14.3V19" stroke="#DC2626" stroke-width="1.3"/>'),
  icon('net-lb', 'Load Balancer', 'network', ['lb', 'alb', 'envoy', 'proxy'], '#0D9488',
    '<circle cx="6" cy="12" r="2.2" fill="#0D9488"/><circle cx="18" cy="6.5" r="2" fill="#0D9488"/><circle cx="18" cy="12" r="2" fill="#0D9488"/><circle cx="18" cy="17.5" r="2" fill="#0D9488"/><path d="M8.2 12h7.8M8 11l8-4M8 13l8 4" stroke="#0D9488" stroke-width="1.6" stroke-linecap="round"/>'),
  icon('net-nas', 'NAS / SAN', 'network', ['storage', 'raid', 'nfs', 'smb'], '#475569',
    '<rect x="5" y="4" width="14" height="16" rx="2" fill="#47556918" stroke="#475569" stroke-width="1.7"/><path d="M5 9.5h14M5 14.5h14M8.5 6.8h.01M8.5 12h.01M8.5 17.2h.01" stroke="#475569" stroke-width="1.7" stroke-linecap="round"/>',
    { darkAccentColor: '#94A3B8' }),
  icon('net-wlc', 'Wireless WLC', 'network', ['wifi', 'ap', 'cisco', 'wlan'], '#049FD9',
    '<circle cx="12" cy="15.5" r="1.8" fill="#049FD9"/><path d="M8.2 12.2a5.5 5.5 0 0 1 7.6 0M5.3 9.3a9.5 9.5 0 0 1 13.4 0" fill="none" stroke="#049FD9" stroke-width="1.7" stroke-linecap="round"/>'),
];

export const BUILTIN_SCHEMA_ICONS: SchemaIconMeta[] = [
  ...BASE_SCHEMA_ICONS,
  ...EXTENDED_SCHEMA_ICONS,
];

export const BUILTIN_SCHEMA_ICON_MAP = new Map<string, SchemaIconMeta>(
  BUILTIN_SCHEMA_ICONS.map((entry) => [entry.id, entry])
);
