import {
  ArchitectureIconKey,
  ArchitectLayoutOverride,
  ArrowRouting,
  ExcalidrawElement,
  ShapeVariant,
} from '../types/excalidraw';

export type ArchitectDiagramType = 'cloud' | 'erd' | 'sequence' | 'flowchart';
export type ArchitectDslDirection = 'right' | 'down' | 'left' | 'up';
export type ArchitectDslColorMode = 'pastel' | 'bold' | 'outline';
export type ArchitectDslStyleMode = 'shadow' | 'plain' | 'watercolor';
export type ArchitectDslConnectorStyle = 'elbow' | 'straight' | 'arc';
export type ArchitectFlowchartShape =
  | 'rectangle'
  | 'oval'
  | 'diamond'
  | 'parallelogram'
  | 'cylinder'
  | 'document';

export interface ParsedDslNode {
  id: string;
  label: string;
  groupId: string | null;
  iconKey: ArchitectureIconKey;
  color: string;
  colorMode?: ArchitectDslColorMode;
  shape?: ArchitectFlowchartShape;
  subtitle?: string;
  owner?: string;
  sla?: string;
  roleLayer?: string;
  link?: string;
  status?: ExcalidrawElement['healthStatus'];
}

export interface ParsedDslGroup {
  id: string;
  label: string;
  parentId: string | null;
  color: string;
  iconKey?: ArchitectureIconKey;
  childrenIds: string[];
  childGroupIds: string[];
}

export interface ParsedDslConnection {
  id: string;
  from: string;
  to: string;
  operator: '>' | '<' | '<>' | '-' | '--' | '-->' | '<--' | '<-->';
  label?: string;
  color?: string;
  connectorStyle?: ArchitectDslConnectorStyle;
}

export interface ParsedErdColumn {
  name: string;
  dataType: string;
  keyTag: string; // 'PK' | 'FK' | 'UQ' | 'NN' | ''
  modifiers: string[];
  isNullable?: boolean;
  onDelete?: 'CASCADE' | 'SET NULL' | 'RESTRICT' | 'NO ACTION';
}

export interface ParsedErdEnum {
  id: string;
  name: string;
  values: string[];
}

export interface ParsedErdEntity {
  id: string;
  label: string;
  color: string;
  iconKey?: ArchitectureIconKey;
  columns: ParsedErdColumn[];
  indexes?: Array<{ name: string; columns: string[]; unique?: boolean }>;
  tags?: string[];
}

export interface ParsedErdRelation {
  id: string;
  fromEntity: string;
  fromColumn?: string;
  toEntity: string;
  toColumn?: string;
  operator: '<' | '>' | '-' | '<>';
  label?: string;
  color?: string;
  nullable?: boolean;
  onDelete?: 'CASCADE' | 'SET NULL' | 'RESTRICT' | 'NO ACTION';
}

export interface ParsedSequenceParticipant {
  id: string;
  label: string;
  color: string;
  iconKey: ArchitectureIconKey;
  subtitle?: string;
}

export interface ParsedSequenceMessage {
  id: string;
  stepIndex: number;
  from: string;
  to: string;
  operator: '>' | '<' | '<>' | '-->' | '<--' | '<-->';
  label: string;
  color?: string;
  blockId?: string;
}

export interface ParsedSequenceActivation {
  participantId: string;
  startStep: number;
  endStep: number;
}

export interface ParsedSequenceBlock {
  id: string;
  kind: 'alt' | 'else' | 'opt' | 'loop' | 'par' | 'break';
  label: string;
  color: string;
  startStep: number;
  endStep: number;
  participantIds: string[];
}

export interface ParsedSequenceNote {
  id: string;
  stepIndex: number;
  participants: string[];
  text: string;
  color?: string;
}

export interface ParsedDslLegendItem {
  label: string;
  color?: string;
  connection?: string;
  icon?: string;
  shape?: string;
}

export interface ParsedArchitectDsl {
  diagramType: ArchitectDiagramType;
  title?: string;
  direction: ArchitectDslDirection;
  colorMode: ArchitectDslColorMode;
  styleMode: ArchitectDslStyleMode;
  connectorStyle: ArchitectDslConnectorStyle;
  nodes: ParsedDslNode[];
  groups: ParsedDslGroup[];
  connections: ParsedDslConnection[];
  erdEntities: ParsedErdEntity[];
  erdRelations: ParsedErdRelation[];
  erdEnums?: ParsedErdEnum[];
  sequenceParticipants: ParsedSequenceParticipant[];
  sequenceMessages: ParsedSequenceMessage[];
  sequenceActivations: ParsedSequenceActivation[];
  sequenceBlocks: ParsedSequenceBlock[];
  sequenceNotes: ParsedSequenceNote[];
  legendPosition: string;
  legendItems: ParsedDslLegendItem[];
  errors: Array<{ line: number; message: string }>;
}

const NAMED_COLORS: Record<string, { stroke: string; pastel: string; bold: string }> = {
  white: { stroke: '#b4b9c2', pastel: '#ffffff', bold: '#ffffff' },
  black: { stroke: '#18181b', pastel: '#f4f4f5', bold: '#18181b' },
  neutral: { stroke: '#71717a', pastel: '#fafafa', bold: '#3f3f46' },
  zinc: { stroke: '#71717a', pastel: '#fafafa', bold: '#3f3f46' },
  blue: { stroke: '#3b66b0', pastel: '#f3f6fb', bold: '#294c87' },
  lightblue: { stroke: '#2c7ea8', pastel: '#f2f8fb', bold: '#1e6082' },
  indigo: { stroke: '#4f46e5', pastel: '#f3f4fc', bold: '#4338ca' },
  violet: { stroke: '#6d4db8', pastel: '#f6f4fb', bold: '#563996' },
  purple: { stroke: '#7e49ab', pastel: '#f7f4fa', bold: '#62338a' },
  emerald: { stroke: '#25795b', pastel: '#f2f8f5', bold: '#1c5f47' },
  green: { stroke: '#2f7a4a', pastel: '#f2f8f4', bold: '#215d37' },
  teal: { stroke: '#227873', pastel: '#f2f8f8', bold: '#195c58' },
  amber: { stroke: '#a86c1c', pastel: '#faf7f2', bold: '#855312' },
  yellow: { stroke: '#a68219', pastel: '#faf8f1', bold: '#82640f' },
  orange: { stroke: '#bd5c28', pastel: '#faf4f0', bold: '#96461b' },
  red: { stroke: '#b53838', pastel: '#faf3f3', bold: '#8f2727' },
  rose: { stroke: '#b83758', pastel: '#faf3f5', bold: '#912541' },
  pink: { stroke: '#b53a71', pastel: '#faf3f6', bold: '#8e2857' },
  slate: { stroke: '#64748b', pastel: '#f8fafc', bold: '#334155' },
  gray: { stroke: '#6b7280', pastel: '#f9fafb', bold: '#374151' },
  cyan: { stroke: '#227d96', pastel: '#f2f8fa', bold: '#186075' },
};

const ICON_ALIAS_MAP: Record<string, ArchitectureIconKey> = {
  'aws-api-gateway': 'gateway',
  'gcp-api-gateway': 'gateway',
  'azure-api-management': 'gateway',
  gateway: 'gateway',
  'api-gateway': 'gateway',
  envoy: 'gateway',
  'aws-alb': 'balancer',
  'aws-elb': 'balancer',
  'aws-nlb': 'balancer',
  'load-balancer': 'balancer',
  balancer: 'balancer',
  cdn: 'cdn',
  cloudfront: 'cdn',
  cloudflare: 'cdn',
  'aws-cloudfront': 'cdn',
  'aws-ec2': 'service',
  'aws-ecs': 'service',
  'aws-fargate': 'service',
  'gcp-cloud-run': 'service',
  'aws-eks': 'k8s',
  'gcp-gke': 'k8s',
  'azure-aks': 'k8s',
  k8s: 'k8s',
  kubernetes: 'k8s',
  docker: 'docker',
  container: 'docker',
  service: 'service',
  server: 'service',
  compute: 'service',
  'aws-lambda': 'lambda',
  'gcp-functions': 'lambda',
  'azure-functions': 'lambda',
  lambda: 'lambda',
  serverless: 'lambda',
  'aws-rds': 'database',
  'aws-aurora': 'database',
  'aws-dynamodb': 'database',
  'gcp-cloud-sql': 'database',
  postgres: 'postgres',
  postgresql: 'postgres',
  mysql: 'database',
  sqlite: 'database',
  mongodb: 'database',
  database: 'database',
  db: 'database',
  'aws-elasticache': 'redis',
  redis: 'redis',
  cache: 'cache',
  memcached: 'cache',
  'aws-sqs': 'queue',
  'aws-sns': 'queue',
  'aws-eventbridge': 'queue',
  'aws-kinesis': 'kafka',
  kafka: 'kafka',
  redpanda: 'kafka',
  pubsub: 'queue',
  rabbitmq: 'queue',
  queue: 'queue',
  'aws-s3': 'storage',
  'gcp-storage': 'storage',
  'azure-blob': 'storage',
  s3: 'storage',
  storage: 'storage',
  bucket: 'storage',
  'aws-cognito': 'auth',
  auth0: 'auth',
  okta: 'auth',
  auth: 'auth',
  iam: 'auth',
  lock: 'lock',
  vault: 'lock',
  kms: 'lock',
  secrets: 'lock',
  monitor: 'monitor',
  datadog: 'monitor',
  prometheus: 'monitor',
  grafana: 'monitor',
  observability: 'monitor',
  logs: 'monitor',
  user: 'user',
  users: 'user',
  person: 'person',
  client: 'webapp',
  web: 'webapp',
  webapp: 'webapp',
  browser: 'browser',
  mobile: 'mobile',
  ios: 'mobile',
  android: 'mobile',
  ai: 'ai',
  llm: 'ai',
  openai: 'ai',
  gemini: 'ai',
  analytics: 'analytics',
  clickhouse: 'analytics',
  bigquery: 'analytics',
  snowflake: 'analytics',
  cloud: 'cloud',
  vpc: 'cloud',
  external: 'external',
};

export const DEFAULT_ARCHITECT_DSL = `// Calque Architect — Diagram-as-Code
title Payments & Edge Architecture
direction right
colorMode pastel
connectorStyle elbow

Client [icon: webapp, color: slate, subtitle: "React · Web & Mobile", owner: "Frontend"]

Edge Layer [color: indigo] {
  CDN [icon: aws-cloudfront, color: indigo, label: "Edge CDN", subtitle: "TLS 1.3 · Anycast", owner: "Edge Platform", sla: "99.99%"]
  Gateway [icon: aws-api-gateway, color: blue, label: "API Gateway", subtitle: "Envoy · Rate Limit", owner: "Platform", sla: "99.99%"]
}

VPC Production [color: blue] {
  Auth [icon: auth, color: violet, label: "Auth Service", subtitle: "OIDC · JWT", owner: "Identity", sla: "99.95%"]
  Payments [icon: aws-ecs, color: blue, label: "Payments Core", subtitle: "Go · gRPC", owner: "Payments", sla: "99.99%"]
  Queue [icon: kafka, color: orange, label: "Event Bus", subtitle: "Kafka · Partitioned", owner: "Data Eng", sla: "99.95%"]
  LedgerDB [icon: postgres, color: emerald, label: "Ledger Primary", subtitle: "PostgreSQL 16", owner: "Payments", sla: "99.99%"]
  Cache [icon: redis, color: rose, label: "Session Cache", subtitle: "Redis Cluster", owner: "Identity", sla: "99.95%"]
}

Client > CDN: HTTPS
CDN > Gateway: mTLS
Gateway > Auth, Payments: gRPC
Auth > Cache: Token Lookup
Payments > LedgerDB: ACID Write
Payments --> Queue: Settlement Event [color: orange]

legend [position: top-right] {
  [connection: >, color: blue, label: Sync RPC / HTTPS]
  [connection: -->, color: orange, label: Async Event Stream]
  [color: emerald, label: Primary Datastore]
}`;

export const ERD_BILLING_DSL = `// Entity Relationship Diagram — Multi-Tenant Billing Schema
type erd
title SaaS Multi-Tenant Billing ERD
colorMode pastel

organizations [icon: cloud, color: indigo] {
  id uuid pk
  slug string unique
  plan_tier enum
  stripe_customer_id string unique
  created_at timestamp
}

users [icon: user, color: blue] {
  id uuid pk
  org_id uuid fk
  email string unique
  role enum
  mfa_enabled boolean
}

subscriptions [icon: service, color: emerald] {
  id uuid pk
  org_id uuid fk
  status enum
  seats_limit integer
  renews_at timestamp
}

invoices [icon: storage, color: amber] {
  id uuid pk
  subscription_id uuid fk
  amount_cents bigint
  currency char(3)
  paid_at timestamp
}

api_keys [icon: lock, color: rose] {
  id uuid pk
  org_id uuid fk
  created_by uuid fk
  key_hash string unique
  revoked_at timestamp
}

organizations.id < users.org_id
organizations.id < subscriptions.org_id
subscriptions.id < invoices.subscription_id
organizations.id < api_keys.org_id
users.id < api_keys.created_by`;

export const SEQUENCE_CHECKOUT_DSL = `// Sequence Diagram — Idempotent Payment Authorization
type sequence
title Checkout Payment Authorization Flow
colorMode pastel

Client [icon: browser, color: slate, subtitle: "Web Checkout"]
Gateway [icon: aws-api-gateway, color: blue, subtitle: "Envoy Edge"]
Payments [icon: service, color: indigo, subtitle: "Go · gRPC"]
Ledger [icon: postgres, color: emerald, subtitle: "PostgreSQL 16"]
Kafka [icon: kafka, color: orange, subtitle: "Event Bus"]

Client > Gateway: POST /v1/checkout (Idempotency-Key)
activate Gateway
Gateway > Payments: AuthorizeCharge(orderId, cents)
activate Payments
alt [label: "Card Authorized", color: emerald] {
  Payments > Ledger: BEGIN + INSERT ledger_entry
  Ledger --> Payments: 201 Committed (tx_id)
  Payments --> Kafka: Publish PaymentSettled
  Payments --> Gateway: 200 OK (receipt_id)
} else [label: "Risk / Declined", color: rose] {
  Payments --> Gateway: 402 Payment Declined
}
deactivate Payments
Gateway --> Client: JSON CheckoutResponse
deactivate Gateway`;

export const FLOWCHART_INCIDENT_DSL = `// Flowchart — Automated SEV-1 Incident Triage
type flowchart
title Production Incident Triage Flow
direction down
colorMode pastel

Alert [shape: oval, color: rose, label: "PagerDuty Alert Triggered"]
Inspect [shape: rectangle, color: blue, label: "Query SLO & Error Budget"]
Severity [shape: diamond, color: amber, label: "Customer Impact > 1%?"]
DeclareSev1 [shape: rectangle, color: red, label: "Page Incident Commander"]
Mitigate [shape: parallelogram, color: indigo, label: "Rollback / Toggle Kill-Switch"]
CreateTicket [shape: document, color: slate, label: "Create Backlog Ticket"]
Postmortem [shape: cylinder, color: emerald, label: "Write Blameless Postmortem"]

Alert > Inspect > Severity
Severity > DeclareSev1: Yes [color: red]
Severity > CreateTicket: No [color: slate]
DeclareSev1 > Mitigate > Postmortem`;

export interface ArchitectDslPreset {
  id: string;
  label: string;
  diagramType: ArchitectDiagramType;
  code: string;
}

export const ARCHITECT_DSL_PRESETS: ArchitectDslPreset[] = [
  {
    id: 'payments',
    label: 'Cloud Arch',
    diagramType: 'cloud',
    code: DEFAULT_ARCHITECT_DSL,
  },
  {
    id: 'erd-billing',
    label: 'ERD Schema',
    diagramType: 'erd',
    code: ERD_BILLING_DSL,
  },
  {
    id: 'seq-checkout',
    label: 'Sequence',
    diagramType: 'sequence',
    code: SEQUENCE_CHECKOUT_DSL,
  },
  {
    id: 'flow-incident',
    label: 'Flowchart',
    diagramType: 'flowchart',
    code: FLOWCHART_INCIDENT_DSL,
  },
  {
    id: 'event-mesh',
    label: 'Event Mesh',
    diagramType: 'cloud',
    code: `// Event-Driven Order & Analytics Mesh
title Event-Driven Commerce Mesh
direction right
colorMode pastel
connectorStyle elbow

WebApp [icon: webapp, color: slate, subtitle: "Next.js · Edge", owner: "Storefront"]

Ingestion Tier [color: indigo] {
  APIGateway [icon: aws-api-gateway, color: indigo, label: "API Gateway", subtitle: "TLS 1.3 · WAF", owner: "Platform", sla: "99.99%"]
  OrderAPI [icon: k8s, color: blue, label: "Order Service", subtitle: "Rust · gRPC", owner: "Commerce", sla: "99.95%"]
}

Streaming Core [color: orange] {
  Kafka [icon: kafka, color: orange, label: "Order Events", subtitle: "Kafka 3.7 · 12 partitions", owner: "Data Eng", sla: "99.99%"]
  Fulfillment [icon: lambda, color: violet, label: "Fulfillment Worker", subtitle: "AWS Lambda", owner: "Logistics", sla: "99.9%"]
  Analytics [icon: analytics, color: teal, label: "ClickHouse Sink", subtitle: "Real-Time OLAP", owner: "Data Eng", sla: "99.5%"]
}

Storage Layer [color: emerald] {
  OrdersDB [icon: postgres, color: emerald, label: "Orders Primary", subtitle: "PostgreSQL 16", owner: "Commerce", sla: "99.99%"]
  ArchiveS3 [icon: aws-s3, color: amber, label: "Event Lake", subtitle: "S3 Parquet", owner: "Data Eng", sla: "99.99%"]
}

WebApp > APIGateway > OrderAPI: HTTPS / gRPC
OrderAPI > OrdersDB: ACID Write
OrderAPI --> Kafka: OrderCreated [color: orange]
Kafka --> Fulfillment, Analytics: Fan-out [color: orange]
Analytics --> ArchiveS3: Hourly Compaction

legend [position: top-right] {
  [connection: >, color: blue, label: Synchronous RPC]
  [connection: -->, color: orange, label: Async Event Bus]
}`,
  },
  {
    id: 'multi-region',
    label: 'Multi-Region HA',
    diagramType: 'cloud',
    code: `// Active-Passive Multi-Region Architecture
title Global Active-Standby Topology
direction down
colorMode pastel

GlobalDNS [icon: cdn, color: indigo, label: "Global Anycast DNS", subtitle: "Health-Checked Failover", owner: "SRE", sla: "99.999%"]

us-east-1 Primary [color: blue] {
  EastALB [icon: balancer, color: blue, label: "Primary ALB", subtitle: "Multi-AZ Ingress", owner: "SRE", sla: "99.99%"]
  EastAPI [icon: aws-eks, color: blue, label: "Core API Cluster", subtitle: "EKS · 12 pods", owner: "Core", sla: "99.99%"]
  EastDB [icon: postgres, color: emerald, label: "Primary DB", subtitle: "Aurora PostgreSQL", owner: "Data", sla: "99.99%"]
}

us-west-2 Standby [color: slate] {
  WestALB [icon: balancer, color: slate, label: "Standby ALB", subtitle: "Warm Failover", owner: "SRE", sla: "99.95%"]
  WestDB [icon: postgres, color: teal, label: "Read Replica", subtitle: "WAL Streaming RPO < 5s", owner: "Data", sla: "99.99%"]
}

GlobalDNS > EastALB: Active Traffic
GlobalDNS --> WestALB: Failover Route [color: amber]
EastALB > EastAPI > EastDB: Read/Write
EastDB --> WestDB: Async WAL Replication [color: emerald]`,
  },
];

function resolveIconKey(raw?: string): ArchitectureIconKey {
  if (!raw) return 'service';
  const normalized = raw.trim().toLowerCase().replace(/^["']|["']$/g, '');
  if (ICON_ALIAS_MAP[normalized]) return ICON_ALIAS_MAP[normalized];
  for (const [alias, key] of Object.entries(ICON_ALIAS_MAP)) {
    if (normalized.includes(alias)) return key;
  }
  return 'service';
}

function resolveColorSpec(
  rawColor: string | undefined,
  colorMode: ArchitectDslColorMode,
  fallbackKey = 'white'
): { strokeColor: string; backgroundColor: string; textColor: string } {
  const key = (rawColor || fallbackKey).trim().toLowerCase().replace(/^["']|["']$/g, '');
  if (key.startsWith('#') && (key.length === 4 || key.length === 7)) {
    const isWhiteHex = key === '#fff' || key === '#ffffff';
    return {
      strokeColor: isWhiteHex ? '#b4b9c2' : key,
      backgroundColor: colorMode === 'outline' || isWhiteHex ? '#ffffff' : colorMode === 'bold' ? key : `${key}18`,
      textColor: colorMode === 'bold' && !isWhiteHex ? '#ffffff' : '#111827',
    };
  }
  const palette = NAMED_COLORS[key] || NAMED_COLORS[fallbackKey] || NAMED_COLORS.white;
  if (colorMode === 'outline') {
    return {
      strokeColor: palette.stroke,
      backgroundColor: '#ffffff',
      textColor: '#111827',
    };
  }
  if (colorMode === 'bold') {
    const isLight = key === 'white';
    return {
      strokeColor: isLight ? '#d1d5db' : palette.bold,
      backgroundColor: palette.bold,
      textColor: isLight ? '#111827' : '#ffffff',
    };
  }
  return {
    strokeColor: palette.stroke,
    backgroundColor: palette.pastel,
    textColor: '#0f172a',
  };
}

function stripInlineComment(line: string): string {
  let inQuote = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"' && line[i - 1] !== '\\') {
      inQuote = !inQuote;
    } else if (!inQuote && ch === '/' && line[i + 1] === '/') {
      return line.slice(0, i);
    }
  }
  return line;
}

function unquote(s: string): string {
  const t = s.trim();
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
    return t.slice(1, -1).replace(/\\n/g, '\n');
  }
  return t;
}

function parseBracketProperties(raw: string): Record<string, string> {
  const props: Record<string, string> = {};
  const inner = raw.trim().replace(/^\[/, '').replace(/\]$/, '');
  if (!inner) return props;

  const parts: string[] = [];
  let current = '';
  let inQuote = false;
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (ch === '"' && inner[i - 1] !== '\\') {
      inQuote = !inQuote;
      current += ch;
    } else if (!inQuote && ch === ',') {
      parts.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current);

  for (const part of parts) {
    const colonIdx = part.indexOf(':');
    if (colonIdx === -1) continue;
    const key = part.slice(0, colonIdx).trim();
    const val = unquote(part.slice(colonIdx + 1));
    if (key) props[key] = val;
  }
  return props;
}

function parseEntityHeader(raw: string): { name: string; props: Record<string, string> } {
  const bracketIdx = raw.indexOf('[');
  if (bracketIdx !== -1) {
    const endBracket = raw.lastIndexOf(']');
    const name = unquote(raw.slice(0, bracketIdx));
    const props = endBracket > bracketIdx ? parseBracketProperties(raw.slice(bracketIdx, endBracket + 1)) : {};
    return { name, props };
  }
  return { name: unquote(raw), props: {} };
}

function splitListRespectingQuotes(raw: string): string[] {
  const items: string[] = [];
  let cur = '';
  let inQuote = false;
  let bracketDepth = 0;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === '"' && raw[i - 1] !== '\\') inQuote = !inQuote;
    else if (!inQuote && ch === '[') bracketDepth++;
    else if (!inQuote && ch === ']') bracketDepth = Math.max(0, bracketDepth - 1);
    else if (!inQuote && bracketDepth === 0 && ch === ',') {
      if (cur.trim()) items.push(cur.trim());
      cur = '';
      continue;
    }
    cur += ch;
  }
  if (cur.trim()) items.push(cur.trim());
  return items;
}

const CONNECTOR_OPS = ['<-->', '-->', '<--', '<>', '--', '>', '<', '-'] as const;

interface ChainedSegment {
  operands: string[];
  operators: Array<ParsedDslConnection['operator']>;
}

/**
 * Splits chained connection expressions like `A > B > C` or `Client > CDN, Edge > API`
 * while respecting quotes and `[...]` attribute blocks.
 */
function parseChainedConnectionExpr(expr: string): ChainedSegment | null {
  const operands: string[] = [];
  const operators: Array<ParsedDslConnection['operator']> = [];
  let inQuote = false;
  let bracketDepth = 0;
  let segStart = 0;

  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    if (ch === '"' && expr[i - 1] !== '\\') {
      inQuote = !inQuote;
      continue;
    }
    if (inQuote) continue;
    if (ch === '[') {
      bracketDepth++;
      continue;
    }
    if (ch === ']') {
      bracketDepth = Math.max(0, bracketDepth - 1);
      continue;
    }
    if (bracketDepth > 0) continue;

    let matchedOp: ParsedDslConnection['operator'] | null = null;
    for (const op of CONNECTOR_OPS) {
      if (expr.startsWith(op, i)) {
        if (op === '-') {
          const prev = expr[i - 1] || '';
          const next = expr[i + 1] || '';
          if (!/\s/.test(prev) || !/\s/.test(next)) continue;
        }
        matchedOp = op;
        break;
      }
    }

    if (matchedOp) {
      const left = expr.slice(segStart, i).trim();
      if (!left) return null;
      operands.push(left);
      operators.push(matchedOp);
      i += matchedOp.length - 1;
      segStart = i + 1;
    }
  }

  if (operators.length === 0) return null;
  const tail = expr.slice(segStart).trim();
  if (!tail) return null;
  operands.push(tail);
  return { operands, operators };
}

function findConnectionColon(line: string): number {
  let inQuote = false;
  let bracketDepth = 0;
  let sawConnector = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"' && line[i - 1] !== '\\') {
      inQuote = !inQuote;
    } else if (!inQuote && ch === '[') {
      bracketDepth++;
    } else if (!inQuote && ch === ']') {
      bracketDepth = Math.max(0, bracketDepth - 1);
    } else if (!inQuote && bracketDepth === 0) {
      if (ch === '>' || ch === '<' || ch === '-') {
        sawConnector = true;
      } else if (ch === ':' && sawConnector) {
        return i;
      }
    }
  }
  return -1;
}

/**
 * Automatically detects which of Eraser's 4 official diagram languages a DSL snippet uses.
 */
export function detectArchitectDiagramType(source: string): ArchitectDiagramType {
  const lines = source
    .split(/\r?\n/)
    .map((l) => stripInlineComment(l).trim())
    .filter(Boolean);

  for (const line of lines) {
    const explicit = line.match(/^type\s+(cloud|erd|sequence|flowchart)\b/i);
    if (explicit) {
      return explicit[1].toLowerCase() as ArchitectDiagramType;
    }
  }

  const hasErdRelation = lines.some((l) =>
    /^[A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+){1,2}\s*(<>|<|>|-)\s*[A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+){1,2}/.test(l)
  );
  const hasErdColumnLine = lines.some((l) =>
    /^[a-z_][a-z0-9_]*\s+(uuid|string|varchar|text|int|integer|bigint|float|decimal|boolean|bool|timestamp|date|datetime|json|jsonb|enum|char\(\d+\))(?:\s+(pk|fk|unique|uq|nn|not null|nullable|index))*\b/i.test(
      l
    )
  );
  const hasErdEnum = lines.some((l) => /^enum\s+[A-Za-z_][A-Za-z0-9_]*\s*\{/i.test(l));
  if (hasErdRelation || hasErdColumnLine || hasErdEnum) return 'erd';

  const hasCloudGroup = lines.some((l) => /\[[^\]]*\]\s*\{$/.test(l));
  const hasSequenceSyntax =
    !hasCloudGroup &&
    lines.some(
      (l) =>
        (/^(activate|deactivate)\s+\S+/i.test(l) && !/\[[^\]]*\]/.test(l) && !/[<>]/.test(l)) ||
        /^(alt|opt|loop|par|break)\s*(\[.*\])?\s*\{$/i.test(l) ||
        /^}\s*else\s*(\[.*\])?\s*\{$/i.test(l) ||
        /^note\s*\[/i.test(l)
    );
  if (hasSequenceSyntax) return 'sequence';

  const hasFlowchartShape = lines.some((l) =>
    /\[[^\]]*\bshape\s*:\s*(oval|diamond|parallelogram|cylinder|document|rectangle)\b/i.test(l)
  );
  if (hasFlowchartShape) return 'flowchart';

  return 'cloud';
}

function parseErdDsl(lines: string[], result: ParsedArchitectDsl): ParsedArchitectDsl {
  const entityMap = new Map<string, ParsedErdEntity>();
  let activeEntity: ParsedErdEntity | null = null;
  let activeEntityOpenLine = 0;
  let activeEnum: ParsedErdEnum | null = null;
  let activeEnumOpenLine = 0;
  let inIndexesBlock = false;
  let inIndexesOpenLine = 0;
  if (!result.erdEnums) result.erdEnums = [];

  const ensureEntity = (name: string, props: Record<string, string> = {}) => {
    const cleanId = unquote(name).trim();
    if (!cleanId) return null;
    const existing = entityMap.get(cleanId);
    if (existing) {
      if (props.label) existing.label = props.label;
      if (props.color) existing.color = props.color;
      if (props.icon) existing.iconKey = resolveIconKey(props.icon);
      if (props.tags) {
        existing.tags = props.tags.split(/[\s,]+/).map((t) => t.trim()).filter(Boolean);
      }
      return existing;
    }
    const entity: ParsedErdEntity = {
      id: cleanId,
      label: props.label || cleanId,
      color: props.color || 'indigo',
      iconKey: props.icon ? resolveIconKey(props.icon) : 'database',
      columns: [],
      indexes: [],
      tags: props.tags ? props.tags.split(/[\s,]+/).map((t) => t.trim()).filter(Boolean) : undefined,
    };
    entityMap.set(cleanId, entity);
    result.erdEntities.push(entity);
    // Mirror into result.nodes for consistent counts in headers/HUD
    result.nodes.push({
      id: cleanId,
      label: entity.label,
      groupId: null,
      iconKey: entity.iconKey || 'database',
      color: entity.color,
      roleLayer: 'ERD Table',
    });
    return entity;
  };

  for (let idx = 0; idx < lines.length; idx++) {
    const rawLine = lines[idx];
    const lineNum = idx + 1;
    const line = stripInlineComment(rawLine).trim();
    if (!line) continue;

    if (line === '}') {
      if (inIndexesBlock) {
        inIndexesBlock = false;
      } else if (activeEnum) {
        activeEnum = null;
      } else if (activeEntity) {
        activeEntity = null;
      } else {
        result.errors.push({ line: lineNum, message: 'Unexpected closing brace `}` in ERD.' });
      }
      continue;
    }

    if (activeEnum) {
      const val = unquote(line.replace(/,$/, '').trim()).split(/\s+/)[0];
      if (val) activeEnum.values.push(val);
      continue;
    }

    if (inIndexesBlock && activeEntity) {
      const idxMatch = line.match(/^\(?([^)]+)\)?(?:\s*\[([^\]]+)\])?$/);
      if (idxMatch) {
        const cols = idxMatch[1].split(',').map((c) => c.trim()).filter(Boolean);
        const rawMeta = idxMatch[2] || '';
        const meta = rawMeta.toLowerCase();
        const nameMatch = rawMeta.match(/name\s*:\s*['"]?([A-Za-z0-9_.-]+)['"]?/i);
        const customName = nameMatch?.[1]?.trim();
        if (!activeEntity.indexes) activeEntity.indexes = [];
        activeEntity.indexes.push({
          name: customName || `idx_${activeEntity.id.replace(/\./g, '_')}_${cols.join('_')}`,
          columns: cols,
          unique: meta.includes('unique') || meta.includes('pk'),
        });
        if (meta.includes('pk')) {
          for (const col of activeEntity.columns) {
            if (cols.includes(col.name)) col.keyTag = 'PK';
          }
        }
      }
      continue;
    }

    if (!activeEntity) {
      if (/^type\s+/i.test(line)) continue;
      const titleMatch = line.match(/^title\s+(.+)$/i);
      if (titleMatch) {
        result.title = unquote(titleMatch[1]);
        continue;
      }
      const dirMatch = line.match(/^direction\s+(right|down|left|up)$/i);
      if (dirMatch) {
        result.direction = dirMatch[1].toLowerCase() as ArchitectDslDirection;
        continue;
      }
      const colorModeMatch = line.match(/^colorMode\s+(pastel|bold|outline)$/i);
      if (colorModeMatch) {
        result.colorMode = colorModeMatch[1].toLowerCase() as ArchitectDslColorMode;
        continue;
      }
      const styleModeMatch = line.match(/^styleMode\s+(shadow|plain|watercolor)$/i);
      if (styleModeMatch) {
        result.styleMode = styleModeMatch[1].toLowerCase() as ArchitectDslStyleMode;
        continue;
      }
      const connStyleMatch = line.match(/^connectorStyle\s+(elbow|straight|arc)$/i);
      if (connStyleMatch) {
        result.connectorStyle = connStyleMatch[1].toLowerCase() as ArchitectDslConnectorStyle;
        continue;
      }
      const enumOpenMatch = line.match(/^enum\s+([A-Za-z0-9_.-]+)\s*\{$/i);
      if (enumOpenMatch) {
        const enumName = enumOpenMatch[1];
        activeEnum = { id: `enum_${enumName}`, name: enumName, values: [] };
        activeEnumOpenLine = lineNum;
        result.erdEnums!.push(activeEnum);
        continue;
      }
    }

    // Indexes block inside entity: `Indexes {`
    if (activeEntity && /^indexes\s*\{$/i.test(line)) {
      inIndexesBlock = true;
      inIndexesOpenLine = lineNum;
      continue;
    }

    // Entity block open: `users [icon: user, color: blue] {` or `Table public.users {`
    if (!activeEntity && line.endsWith('{')) {
      const headerRaw = line.slice(0, -1).trim().replace(/^table\s+/i, '');
      const { name, props } = parseEntityHeader(headerRaw);
      if (!name) {
        result.errors.push({ line: lineNum, message: 'ERD entity is missing a table name before `{`.' });
        continue;
      }
      activeEntity = ensureEntity(name, props);
      activeEntityOpenLine = lineNum;
      continue;
    }

    // Inside entity block: parse column `name type [pk|fk|unique|not null|nullable|delete: cascade]`
    if (activeEntity) {
      const cleaned = line.replace(/,$/, '').trim();
      const bracketIdx = cleaned.indexOf('[');
      const colMain = bracketIdx !== -1 ? cleaned.slice(0, bracketIdx).trim() : cleaned;
      const bracketMeta = bracketIdx !== -1 ? cleaned.slice(bracketIdx).toLowerCase() : '';
      const tokens = colMain.split(/\s+/).filter(Boolean);
      if (tokens.length >= 1) {
        const colName = tokens[0];
        const dataType = tokens[1] || 'string';
        const modTokens = tokens.slice(2).map((t) => t.toLowerCase());
        if (bracketMeta.includes('pk') || bracketMeta.includes('primary')) modTokens.push('pk');
        if (bracketMeta.includes('fk') || bracketMeta.includes('foreign') || bracketMeta.includes('ref:')) modTokens.push('fk');
        if (bracketMeta.includes('unique')) modTokens.push('unique');
        if (bracketMeta.includes('not null')) modTokens.push('nn');
        if (bracketMeta.includes('null') && !bracketMeta.includes('not null')) modTokens.push('nullable');

        let keyTag = '';
        if (modTokens.includes('pk') || modTokens.includes('primary')) keyTag = 'PK';
        else if (modTokens.includes('fk') || modTokens.includes('foreign')) keyTag = 'FK';
        else if (modTokens.includes('unique') || modTokens.includes('uq')) keyTag = 'UQ';
        else if (modTokens.includes('nn') || (modTokens.includes('not') && modTokens.includes('null'))) {
          keyTag = 'NN';
        }

        const isNullable = modTokens.includes('nullable') || modTokens.includes('null');
        let onDelete: ParsedErdColumn['onDelete'];
        if (/delete\s*:\s*cascade/i.test(bracketMeta)) onDelete = 'CASCADE';
        else if (/delete\s*:\s*set\s*null/i.test(bracketMeta)) onDelete = 'SET NULL';
        else if (/delete\s*:\s*restrict/i.test(bracketMeta)) onDelete = 'RESTRICT';

        activeEntity.columns.push({
          name: colName,
          dataType,
          keyTag,
          modifiers: modTokens,
          isNullable,
          onDelete,
        });
      }
      continue;
    }

    // ERD relation: `organizations.id < users.org_id` or `public.users.id < billing.orders.user_id [nullable, delete: cascade]`
    let mainExpr = line.replace(/^ref\s*:\s*/i, '');
    let relLabel: string | undefined;
    let relColor: string | undefined;
    let relNullable = false;
    let relOnDelete: ParsedErdRelation['onDelete'];

    const colonIdxPre = findConnectionColon(mainExpr);
    const trailingBracketMatch = mainExpr.match(/^(.*?)\s*(\[[^\]]+\])$/);
    if (trailingBracketMatch && colonIdxPre === -1) {
      mainExpr = trailingBracketMatch[1].trim();
      const props = parseBracketProperties(trailingBracketMatch[2]);
      if (props.color) relColor = props.color;
      if (props.label) relLabel = props.label;
      if ('nullable' in props || /\bnullable\b/i.test(trailingBracketMatch[2])) relNullable = true;
      if (props.delete) {
        const d = props.delete.toUpperCase();
        if (d.includes('CASCADE')) relOnDelete = 'CASCADE';
        else if (d.includes('SET NULL')) relOnDelete = 'SET NULL';
        else if (d.includes('RESTRICT')) relOnDelete = 'RESTRICT';
      }
    }

    const colonIdx = findConnectionColon(mainExpr);
    if (colonIdx !== -1) {
      const lhs = mainExpr.slice(0, colonIdx).trim();
      const tail = mainExpr.slice(colonIdx + 1).trim();
      mainExpr = lhs;
      const bIdx = tail.indexOf('[');
      if (bIdx !== -1 && tail.endsWith(']')) {
        relLabel = unquote(tail.slice(0, bIdx)).trim() || undefined;
        const props = parseBracketProperties(tail.slice(bIdx));
        relColor = props.color;
        if ('nullable' in props || /\bnullable\b/i.test(tail.slice(bIdx))) relNullable = true;
        if (props.delete) {
          const d = props.delete.toUpperCase();
          if (d.includes('CASCADE')) relOnDelete = 'CASCADE';
          else if (d.includes('SET NULL')) relOnDelete = 'SET NULL';
          else if (d.includes('RESTRICT')) relOnDelete = 'RESTRICT';
        }
      } else {
        relLabel = unquote(tail).trim() || undefined;
      }
    }

    const splitEntityCol = (ref: string): { entity: string; col?: string } => {
      const clean = unquote(ref).trim();
      const parts = clean.split('.');
      if (parts.length >= 3) {
        return { entity: parts.slice(0, -1).join('.'), col: parts[parts.length - 1] };
      }
      if (parts.length === 2) {
        if (entityMap.has(clean)) return { entity: clean };
        return { entity: parts[0], col: parts[1] };
      }
      return { entity: clean };
    };

    const relMatch = mainExpr.match(
      /^([A-Za-z0-9_."-]+)\s*(<>|<|>|-)\s*([A-Za-z0-9_."-]+)$/
    );
    if (relMatch) {
      const leftRef = splitEntityCol(relMatch[1]);
      const op = relMatch[2] as ParsedErdRelation['operator'];
      const rightRef = splitEntityCol(relMatch[3]);
      const fromEntity = leftRef.entity;
      const fromCol = leftRef.col;
      const toEntity = rightRef.entity;
      const toCol = rightRef.col;
      ensureEntity(fromEntity);
      ensureEntity(toEntity);
      const relId = `erd_rel:${fromEntity}.${fromCol || ''}|${op}|${toEntity}.${toCol || ''}|${result.erdRelations.length}`;
      result.erdRelations.push({
        id: relId,
        fromEntity,
        fromColumn: fromCol,
        toEntity,
        toColumn: toCol,
        operator: op,
        label: relLabel,
        color: relColor,
        nullable: relNullable,
        onDelete: relOnDelete,
      });
      result.connections.push({
        id: relId,
        from: fromEntity,
        to: toEntity,
        operator: op,
        label: relLabel,
        color: relColor,
      });
    }
  }

  if (inIndexesBlock) {
    result.errors.push({ line: inIndexesOpenLine, message: "Unclosed `Indexes {` block — missing closing `}`." });
  }
  if (activeEnum) {
    result.errors.push({ line: activeEnumOpenLine, message: `Unclosed \`{\` block for enum "${activeEnum.name}" — missing closing \`}\`.` });
  }
  if (activeEntity) {
    result.errors.push({ line: activeEntityOpenLine, message: `Unclosed \`{\` block for table "${activeEntity.label}" — missing closing \`}\`.` });
  }

  return result;
}

function parseSequenceDsl(lines: string[], result: ParsedArchitectDsl): ParsedArchitectDsl {
  const participantMap = new Map<string, ParsedSequenceParticipant>();
  const activeStacks = new Map<string, number[]>();
  const openBlocks: Array<ParsedSequenceBlock & { openLine?: number }> = [];
  let stepCounter = 0;

  const ensureParticipant = (rawName: string, props: Record<string, string> = {}) => {
    const id = unquote(rawName).trim();
    if (!id) return null;
    const existing = participantMap.get(id);
    if (existing) {
      if (props.label) existing.label = props.label;
      if (props.color) existing.color = props.color;
      if (props.icon) existing.iconKey = resolveIconKey(props.icon);
      if (props.subtitle) existing.subtitle = props.subtitle;
      return existing;
    }
    const p: ParsedSequenceParticipant = {
      id,
      label: props.label || id,
      color: props.color || 'white',
      iconKey: resolveIconKey(props.icon),
      subtitle: props.subtitle,
    };
    participantMap.set(id, p);
    result.sequenceParticipants.push(p);
    result.nodes.push({
      id,
      label: p.label,
      groupId: null,
      iconKey: p.iconKey,
      color: p.color,
      subtitle: p.subtitle,
      roleLayer: 'Participant',
    });
    return p;
  };

  lines.forEach((rawLine, idx) => {
    const lineNum = idx + 1;
    const line = stripInlineComment(rawLine).trim();
    if (!line) return;

    // Directives
    if (/^type\s+/i.test(line)) return;
    const titleMatch = line.match(/^title\s+(.+)$/i);
    if (titleMatch) {
      result.title = unquote(titleMatch[1]);
      return;
    }
    const colorModeMatch = line.match(/^colorMode\s+(pastel|bold|outline)$/i);
    if (colorModeMatch) {
      result.colorMode = colorModeMatch[1].toLowerCase() as ArchitectDslColorMode;
      return;
    }
    const styleModeMatch = line.match(/^styleMode\s+(shadow|plain|watercolor)$/i);
    if (styleModeMatch) {
      result.styleMode = styleModeMatch[1].toLowerCase() as ArchitectDslStyleMode;
      return;
    }

    // `} else [label: ...] {`
    const elseMatch = line.match(/^}\s*else(?:\s*(\[.*\]))?\s*\{$/i);
    if (elseMatch) {
      const closing = openBlocks.pop();
      if (closing) {
        closing.endStep = Math.max(closing.startStep, stepCounter - 1);
      }
      const props = elseMatch[1] ? parseBracketProperties(elseMatch[1]) : {};
      const block: ParsedSequenceBlock & { openLine?: number } = {
        id: `seq_blk_${result.sequenceBlocks.length}`,
        kind: 'else',
        label: props.label || 'Else',
        color: props.color || 'rose',
        startStep: stepCounter,
        endStep: stepCounter,
        participantIds: [],
        openLine: lineNum,
      };
      result.sequenceBlocks.push(block);
      openBlocks.push(block);
      return;
    }

    if (line === '}') {
      const closing = openBlocks.pop();
      if (closing) {
        closing.endStep = Math.max(closing.startStep, stepCounter - 1);
      } else {
        result.errors.push({ line: lineNum, message: 'Unexpected closing brace `}` in Sequence diagram.' });
      }
      return;
    }

    // Control block open: `alt [label: "..."] {` | `opt` | `loop` | `par` | `break`
    const blkMatch = line.match(/^(alt|opt|loop|par|break)(?:\s*(\[.*\]))?\s*\{$/i);
    if (blkMatch) {
      const kind = blkMatch[1].toLowerCase() as ParsedSequenceBlock['kind'];
      const props = blkMatch[2] ? parseBracketProperties(blkMatch[2]) : {};
      const defaultColor =
        kind === 'alt'
          ? 'emerald'
          : kind === 'loop'
          ? 'indigo'
          : kind === 'opt'
          ? 'amber'
          : kind === 'break'
          ? 'rose'
          : 'blue';
      const block: ParsedSequenceBlock & { openLine?: number } = {
        id: `seq_blk_${result.sequenceBlocks.length}`,
        kind,
        label: props.label || kind.toUpperCase(),
        color: props.color || defaultColor,
        startStep: stepCounter,
        endStep: stepCounter,
        participantIds: [],
        openLine: lineNum,
      };
      result.sequenceBlocks.push(block);
      openBlocks.push(block);
      return;
    }

    // activate / deactivate
    const actMatch = line.match(/^activate\s+(.+)$/i);
    if (actMatch) {
      const p = ensureParticipant(actMatch[1]);
      if (p) {
        const stack = activeStacks.get(p.id) || [];
        stack.push(Math.max(0, stepCounter - 1));
        activeStacks.set(p.id, stack);
      }
      return;
    }
    const deactMatch = line.match(/^deactivate\s+(.+)$/i);
    if (deactMatch) {
      const id = unquote(deactMatch[1]).trim();
      const stack = activeStacks.get(id);
      if (stack && stack.length > 0) {
        const startStep = stack.pop()!;
        result.sequenceActivations.push({
          participantId: id,
          startStep,
          endStep: Math.max(startStep, stepCounter - 1),
        });
      }
      return;
    }

    // note [over: A, B] "text" or note [over: A]: text
    const noteMatch = line.match(/^note\s*(\[[^\]]+\])\s*:?\s*(.+)$/i);
    if (noteMatch) {
      const props = parseBracketProperties(noteMatch[1]);
      const targets = (props.over || props.on || '')
        .split(',')
        .map((s) => unquote(s).trim())
        .filter(Boolean);
      targets.forEach((t) => ensureParticipant(t));
      result.sequenceNotes.push({
        id: `seq_note_${result.sequenceNotes.length}`,
        stepIndex: stepCounter,
        participants: targets.length > 0 ? targets : [result.sequenceParticipants[0]?.id || 'Client'],
        text: unquote(noteMatch[2]),
        color: props.color || 'amber',
      });
      stepCounter++;
      return;
    }

    // Message arrow: `Client > Gateway: POST /v1/checkout [color: blue]`
    let mainExpr = line;
    let msgLabel = '';
    let edgeProps: Record<string, string> = {};
    const colonIdx = findConnectionColon(line);
    if (colonIdx !== -1) {
      mainExpr = line.slice(0, colonIdx).trim();
      const tail = line.slice(colonIdx + 1).trim();
      const bIdx = tail.indexOf('[');
      if (bIdx !== -1 && tail.endsWith(']')) {
        msgLabel = unquote(tail.slice(0, bIdx)).trim();
        edgeProps = parseBracketProperties(tail.slice(bIdx));
      } else {
        msgLabel = unquote(tail).trim();
      }
    }

    const chain = parseChainedConnectionExpr(mainExpr);
    if (chain && chain.operands.length >= 2) {
      for (let s = 0; s < chain.operators.length; s++) {
        const fromEnt = parseEntityHeader(chain.operands[s]);
        const toEnt = parseEntityHeader(chain.operands[s + 1]);
        const op = chain.operators[s];
        const fromP = ensureParticipant(fromEnt.name, fromEnt.props);
        const toP = ensureParticipant(toEnt.name, toEnt.props);
        if (!fromP || !toP) continue;
        const seqOp =
          op === '-'
            ? '>'
            : op === '--'
            ? '-->'
            : (op as ParsedSequenceMessage['operator']);

        const msgId = `seq_msg:${stepCounter}:${fromP.id}:${toP.id}`;
        const activeBlock = openBlocks[openBlocks.length - 1];
        result.sequenceMessages.push({
          id: msgId,
          stepIndex: stepCounter,
          from: fromP.id,
          to: toP.id,
          operator: seqOp,
          label: msgLabel,
          color: edgeProps.color,
          blockId: activeBlock?.id,
        });
        result.connections.push({
          id: msgId,
          from: fromP.id,
          to: toP.id,
          operator: seqOp,
          label: msgLabel,
          color: edgeProps.color,
        });
        for (const blk of openBlocks) {
          if (!blk.participantIds.includes(fromP.id)) blk.participantIds.push(fromP.id);
          if (!blk.participantIds.includes(toP.id)) blk.participantIds.push(toP.id);
          blk.endStep = stepCounter;
        }
        stepCounter++;
      }
      return;
    }

    // Standalone participant declaration
    const { name, props } = parseEntityHeader(line);
    if (name) {
      ensureParticipant(name, props);
    }
  });

  // Close any unclosed activations cleanly at final step
  for (const [participantId, stack] of activeStacks.entries()) {
    while (stack.length > 0) {
      const startStep = stack.pop()!;
      result.sequenceActivations.push({
        participantId,
        startStep,
        endStep: Math.max(startStep, stepCounter - 1),
      });
    }
  }

  for (const blk of openBlocks) {
    result.errors.push({
      line: blk.openLine || lines.length,
      message: `Unclosed \`{\` block (${blk.kind}) — missing closing \`}\`.`,
    });
  }

  return result;
}

export function parseArchitectDsl(source: string): ParsedArchitectDsl {
  const diagramType = detectArchitectDiagramType(source);
  const result: ParsedArchitectDsl = {
    diagramType,
    direction: diagramType === 'flowchart' ? 'down' : 'right',
    colorMode: 'pastel',
    styleMode: 'shadow',
    connectorStyle: 'elbow',
    nodes: [],
    groups: [],
    connections: [],
    erdEntities: [],
    erdRelations: [],
    sequenceParticipants: [],
    sequenceMessages: [],
    sequenceActivations: [],
    sequenceBlocks: [],
    sequenceNotes: [],
    legendPosition: 'top-right',
    legendItems: [],
    errors: [],
  };

  const lines = source.split(/\r?\n/);

  if (diagramType === 'erd') {
    return parseErdDsl(lines, result);
  }
  if (diagramType === 'sequence') {
    return parseSequenceDsl(lines, result);
  }

  // Cloud Architecture & Flowchart unified parser (supports nested groups, chained edges, shapes, styleMode, legends)
  const nodeMap = new Map<string, ParsedDslNode>();
  const groupMap = new Map<string, ParsedDslGroup>();
  const groupStack: string[] = [];
  const groupOpenLineStack: number[] = [];
  let inLegend = false;
  let legendOpenLine = 0;

  const ensureNode = (rawName: string, props: Record<string, string> = {}, explicitGroup?: string | null) => {
    const id = unquote(rawName).trim();
    if (!id) return null;
    if (groupMap.has(id)) return id;
    const validShape = (s?: string): ArchitectFlowchartShape | undefined => {
      if (!s) return undefined;
      const lower = s.trim().toLowerCase();
      if (
        lower === 'oval' ||
        lower === 'diamond' ||
        lower === 'rectangle' ||
        lower === 'parallelogram' ||
        lower === 'cylinder' ||
        lower === 'document'
      ) {
        return lower;
      }
      return undefined;
    };
    const validColorMode = (m?: string): ArchitectDslColorMode | undefined => {
      if (!m) return undefined;
      const lower = m.trim().toLowerCase();
      if (lower === 'pastel' || lower === 'bold' || lower === 'outline') return lower;
      return undefined;
    };
    const validStatus = (s?: string): ExcalidrawElement['healthStatus'] | undefined => {
      if (!s) return undefined;
      const lower = s.trim().toLowerCase();
      if (lower === 'production' || lower === 'healthy' || lower === 'staging' || lower === 'degraded') {
        return lower;
      }
      return undefined;
    };

    const existing = nodeMap.get(id);
    if (existing) {
      if (props.label) existing.label = props.label;
      if (props.icon) existing.iconKey = resolveIconKey(props.icon);
      if (props.color) existing.color = props.color;
      if (props.colorMode) existing.colorMode = validColorMode(props.colorMode);
      if (props.shape) existing.shape = validShape(props.shape);
      if (props.subtitle) existing.subtitle = props.subtitle;
      if (props.owner) existing.owner = props.owner;
      if (props.sla) existing.sla = props.sla;
      if (props.role) existing.roleLayer = props.role;
      if (props.link) existing.link = props.link;
      if (props.status) existing.status = validStatus(props.status);
      return id;
    }
    const parentGroupId = explicitGroup !== undefined ? explicitGroup : groupStack[groupStack.length - 1] || null;
    const node: ParsedDslNode = {
      id,
      label: props.label || id,
      groupId: parentGroupId,
      iconKey: resolveIconKey(props.icon),
      color: props.color || 'white',
      colorMode: validColorMode(props.colorMode),
      shape: validShape(props.shape),
      subtitle: props.subtitle,
      owner: props.owner,
      sla: props.sla,
      roleLayer: props.role,
      link: props.link,
      status: validStatus(props.status),
    };
    nodeMap.set(id, node);
    result.nodes.push(node);
    if (parentGroupId) {
      const grp = groupMap.get(parentGroupId);
      if (grp && !grp.childrenIds.includes(id)) {
        grp.childrenIds.push(id);
      }
    }
    return id;
  };

  lines.forEach((rawLine, idx) => {
    const lineNum = idx + 1;
    const line = stripInlineComment(rawLine).trim();
    if (!line) return;

    if (line === '}') {
      if (inLegend) {
        inLegend = false;
      } else if (groupStack.length > 0) {
        groupStack.pop();
        groupOpenLineStack.pop();
      } else {
        result.errors.push({ line: lineNum, message: 'Unexpected closing brace `}`.' });
      }
      return;
    }

    if (inLegend) {
      if (line.startsWith('[') && line.endsWith(']')) {
        const props = parseBracketProperties(line);
        if (props.label) {
          result.legendItems.push({
            label: props.label,
            color: props.color,
            connection: props.connection,
            icon: props.icon,
            shape: props.shape,
          });
        }
      }
      return;
    }

    const legendMatch = line.match(/^legend(?:\s*(\[.*\]))?\s*\{$/i);
    if (legendMatch) {
      inLegend = true;
      legendOpenLine = lineNum;
      if (legendMatch[1]) {
        const lProps = parseBracketProperties(legendMatch[1]);
        if (lProps.position) result.legendPosition = lProps.position;
      }
      return;
    }

    if (!line.startsWith('"')) {
      if (/^type\s+/i.test(line)) return;
      const titleMatch = line.match(/^title\s+(.+)$/i);
      if (titleMatch) {
        result.title = unquote(titleMatch[1]);
        return;
      }
      const dirMatch = line.match(/^direction\s+(right|down|left|up)$/i);
      if (dirMatch) {
        result.direction = dirMatch[1].toLowerCase() as ArchitectDslDirection;
        return;
      }
      const colorModeMatch = line.match(/^colorMode\s+(pastel|bold|outline)$/i);
      if (colorModeMatch) {
        result.colorMode = colorModeMatch[1].toLowerCase() as ArchitectDslColorMode;
        return;
      }
      const styleModeMatch = line.match(/^styleMode\s+(shadow|plain|watercolor)$/i);
      if (styleModeMatch) {
        result.styleMode = styleModeMatch[1].toLowerCase() as ArchitectDslStyleMode;
        return;
      }
      const connStyleMatch = line.match(/^connectorStyle\s+(elbow|straight|arc)$/i);
      if (connStyleMatch) {
        result.connectorStyle = connStyleMatch[1].toLowerCase() as ArchitectDslConnectorStyle;
        return;
      }
      if (/^(typeface|textSize|wrap)\s+/i.test(line)) {
        return;
      }
    }

    // Group opening block: `GroupName [props] {`
    if (line.endsWith('{')) {
      const headerRaw = line.slice(0, -1).trim();
      const { name, props } = parseEntityHeader(headerRaw);
      if (!name) {
        result.errors.push({ line: lineNum, message: 'Group is missing a name before `{`.' });
        return;
      }
      const parentId = groupStack[groupStack.length - 1] || null;
      const group: ParsedDslGroup = {
        id: name,
        label: props.label || name,
        parentId,
        color: props.color || 'white',
        iconKey: props.icon ? resolveIconKey(props.icon) : undefined,
        childrenIds: [],
        childGroupIds: [],
      };
      groupMap.set(name, group);
      result.groups.push(group);
      if (parentId) {
        const parent = groupMap.get(parentId);
        if (parent && !parent.childGroupIds.includes(name)) {
          parent.childGroupIds.push(name);
        }
      }
      groupStack.push(name);
      groupOpenLineStack.push(lineNum);
      return;
    }

    // Connection statement: supports `A > B, C: Label [color: orange]` AND chained `A > B > C: Label`
    let mainExpr = line;
    let edgeLabel: string | undefined;
    let edgeProps: Record<string, string> = {};

    const connScan = findConnectionColon(line);
    if (connScan !== -1) {
      mainExpr = line.slice(0, connScan).trim();
      const tail = line.slice(connScan + 1).trim();
      const bracketIdx = tail.indexOf('[');
      if (bracketIdx !== -1 && tail.endsWith(']')) {
        edgeLabel = unquote(tail.slice(0, bracketIdx)).trim() || undefined;
        edgeProps = parseBracketProperties(tail.slice(bracketIdx));
      } else {
        edgeLabel = unquote(tail).trim() || undefined;
      }
    }

    const chain = parseChainedConnectionExpr(mainExpr);
    if (chain) {
      for (let segIdx = 0; segIdx < chain.operators.length; segIdx++) {
        const leftList = splitListRespectingQuotes(chain.operands[segIdx]);
        const operator = chain.operators[segIdx];
        const rightList = splitListRespectingQuotes(chain.operands[segIdx + 1]);
        const isLastSeg = segIdx === chain.operators.length - 1;

        for (const rawFrom of leftList) {
          const fromEntity = parseEntityHeader(rawFrom);
          const fromId = ensureNode(fromEntity.name, fromEntity.props);
          if (!fromId) continue;

          for (const rawTo of rightList) {
            const toEntity = parseEntityHeader(rawTo);
            const toId = ensureNode(toEntity.name, toEntity.props);
            if (!toId) continue;

            const connId = `edge:${fromId}|${operator}|${toId}|${result.connections.length}`;
            result.connections.push({
              id: connId,
              from: fromId,
              to: toId,
              operator,
              label: isLastSeg ? edgeLabel : undefined,
              color: edgeProps.color,
              connectorStyle: (edgeProps.connectorStyle as ArchitectDslConnectorStyle) || undefined,
            });
          }
        }
      }
      return;
    }

    // Standalone Node definition
    const { name, props } = parseEntityHeader(line);
    if (name) {
      ensureNode(name, props);
    }
  });

  if (inLegend) {
    result.errors.push({
      line: legendOpenLine || lines.length,
      message: 'Unclosed `{` block for legend — missing closing `}`.',
    });
  }
  for (let i = 0; i < groupStack.length; i++) {
    result.errors.push({
      line: groupOpenLineStack[i] || lines.length,
      message: `Unclosed \`{\` block for group "${groupStack[i]}" — missing closing \`}\`.`,
    });
  }

  return result;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h % 999999) + 1;
}

function mapConnectorStyleToRouting(style: ArchitectDslConnectorStyle): ArrowRouting {
  if (style === 'straight') return 'straight';
  if (style === 'arc') return 'curved';
  return 'elbow';
}

type BoxRect = { x: number; y: number; width: number; height: number };

function computeBoxPortAnchor(
  fromBox: BoxRect,
  toBox: BoxRect,
  gap = 4,
  preferredFromY?: number,
  preferredToY?: number
): {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  startPort: 'top' | 'right' | 'bottom' | 'left';
  endPort: 'top' | 'right' | 'bottom' | 'left';
} {
  const fromCx = fromBox.x + fromBox.width / 2;
  const fromCy = preferredFromY ?? fromBox.y + fromBox.height / 2;
  const toCx = toBox.x + toBox.width / 2;
  const toCy = preferredToY ?? toBox.y + toBox.height / 2;
  const dx = toCx - fromCx;
  const dy = toCy - fromCy;

  // Prefer horizontal right -> left when target is clearly to the right
  if (toBox.x >= fromBox.x + fromBox.width - 8 && Math.abs(dx) >= Math.abs(dy) * 0.45) {
    return {
      startX: Math.round(fromBox.x + fromBox.width + gap),
      startY: Math.round(fromCy),
      endX: Math.round(toBox.x - gap),
      endY: Math.round(toCy),
      startPort: 'right',
      endPort: 'left',
    };
  }
  // Prefer horizontal left -> right when target is clearly to the left
  if (fromBox.x >= toBox.x + toBox.width - 8 && Math.abs(dx) >= Math.abs(dy) * 0.45) {
    return {
      startX: Math.round(fromBox.x - gap),
      startY: Math.round(fromCy),
      endX: Math.round(toBox.x + toBox.width + gap),
      endY: Math.round(toCy),
      startPort: 'left',
      endPort: 'right',
    };
  }
  // Vertical bottom -> top
  if (dy >= 0) {
    return {
      startX: Math.round(fromCx),
      startY: Math.round(fromBox.y + fromBox.height + gap),
      endX: Math.round(toCx),
      endY: Math.round(toBox.y - gap),
      startPort: 'bottom',
      endPort: 'top',
    };
  }
  // Vertical top -> bottom
  return {
    startX: Math.round(fromCx),
    startY: Math.round(fromBox.y - gap),
    endX: Math.round(toCx),
    endY: Math.round(toBox.y + toBox.height + gap),
    startPort: 'top',
    endPort: 'bottom',
  };
}

export interface CompiledDslResult {
  parsed: ParsedArchitectDsl;
  elements: ExcalidrawElement[];
  appliedOverrideCount: number;
}

function compileErdToElements(
  parsed: ParsedArchitectDsl,
  manualOverrides: Record<string, ArchitectLayoutOverride>,
  originX: number,
  originY: number
): CompiledDslResult {
  const TABLE_W = 264;
  const HEADER_H = 38;
  const ROW_H = 28;
  const H_GAP = 104;
  const V_GAP = 72;

  // Compute dependency rank from relations so parent tables appear on the left
  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();
  for (const ent of parsed.erdEntities) {
    inDegree.set(ent.id, 0);
    adj.set(ent.id, []);
  }
  for (const rel of parsed.erdRelations) {
    const src = rel.operator === '>' ? rel.toEntity : rel.fromEntity;
    const dst = rel.operator === '>' ? rel.fromEntity : rel.toEntity;
    if (adj.has(src) && inDegree.has(dst) && src !== dst) {
      adj.get(src)!.push(dst);
      inDegree.set(dst, (inDegree.get(dst) || 0) + 1);
    }
  }

  const rank = new Map<string, number>();
  const queue: string[] = [];
  for (const ent of parsed.erdEntities) {
    if ((inDegree.get(ent.id) || 0) === 0) {
      rank.set(ent.id, 0);
      queue.push(ent.id);
    }
  }
  const visited = new Set<string>();
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (visited.has(cur)) continue;
    visited.add(cur);
    const curRank = rank.get(cur) || 0;
    for (const next of adj.get(cur) || []) {
      rank.set(next, Math.max(rank.get(next) || 0, curRank + 1));
      if (!visited.has(next)) queue.push(next);
    }
  }
  for (const ent of parsed.erdEntities) {
    if (!rank.has(ent.id)) rank.set(ent.id, 0);
  }

  const byRank = new Map<number, ParsedErdEntity[]>();
  for (const ent of parsed.erdEntities) {
    const r = rank.get(ent.id) || 0;
    if (!byRank.has(r)) byRank.set(r, []);
    byRank.get(r)!.push(ent);
  }

  const boxes = new Map<string, { x: number; y: number; width: number; height: number }>();
  const maxRank = Math.max(0, ...Array.from(rank.values()));
  let appliedOverrideCount = 0;

  for (let r = 0; r <= maxRank; r++) {
    const colEntities = byRank.get(r) || [];
    let cursorY = originY;
    colEntities.forEach((ent) => {
      const autoH = Math.max(96, HEADER_H + Math.max(1, ent.columns.length) * ROW_H + 8);
      const dslKey = `erd:${ent.id}`;
      const manual = manualOverrides[dslKey];
      if (manual) {
        boxes.set(ent.id, { ...manual });
        appliedOverrideCount++;
        cursorY = Math.max(cursorY, manual.y + manual.height + V_GAP);
      } else {
        const x = originX + r * (TABLE_W + H_GAP);
        const y = cursorY;
        boxes.set(ent.id, { x, y, width: TABLE_W, height: autoH });
        cursorY += autoH + V_GAP;
      }
    });
  }

  const elements: ExcalidrawElement[] = [];
  const entityElId = new Map<string, string>();
  const styleShadow = parsed.styleMode === 'shadow' ? 'subtle' : 'none';

  for (const ent of parsed.erdEntities) {
    const box = boxes.get(ent.id)!;
    const colors = resolveColorSpec(ent.color, parsed.colorMode, 'indigo');
    const id = `dsl_erd_${hashSeed(ent.id)}`;
    entityElId.set(ent.id, id);

    const rows: string[][] = [
      [ent.label, '', ''],
      ...ent.columns.map((c) => [c.name, c.dataType, c.keyTag]),
    ];

    elements.push({
      id,
      dslKey: `erd:${ent.id}`,
      type: 'table',
      x: box.x,
      y: box.y,
      width: box.width,
      height: box.height,
      angle: 0,
      strokeColor: colors.strokeColor,
      backgroundColor: '#ffffff',
      fillStyle: 'solid',
      strokeWidth: 1.5,
      strokeStyle: 'solid',
      roughness: parsed.styleMode === 'watercolor' ? 1 : 0,
      opacity: 100,
      roundness: true,
      borderRadius: 10,
      seed: hashSeed(id),
      version: 1,
      isDeleted: false,
      shapeVariant: 'erd-table',
      iconKey: ent.iconKey || 'database',
      name: ent.label,
      text: ent.label,
      roleLayer: 'ERD Table',
      tableData: {
        rows,
        headerRow: true,
        indexes: ent.indexes && ent.indexes.length > 0 ? ent.indexes : undefined,
      },
      tags: ent.tags,
      fontSize: 12.5,
      fontWeight: 'bold',
      fontFamily: 2,
      textAlign: 'left',
      verticalAlign: 'top',
      textColor: '#0f172a',
      shadow: styleShadow,
    });
  }

  for (const rel of parsed.erdRelations) {
    const fromId = entityElId.get(rel.fromEntity);
    const toId = entityElId.get(rel.toEntity);
    const fromBox = boxes.get(rel.fromEntity);
    const toBox = boxes.get(rel.toEntity);
    const fromEnt = parsed.erdEntities.find((e) => e.id === rel.fromEntity);
    const toEnt = parsed.erdEntities.find((e) => e.id === rel.toEntity);
    if (!fromId || !toId || !fromBox || !toBox) continue;

    // Anchor Y directly to the exact PK / FK column row inside each ERD table!
    const fromColObj = rel.fromColumn
      ? fromEnt?.columns.find((c) => c.name === rel.fromColumn)
      : undefined;
    const toColObj = rel.toColumn
      ? toEnt?.columns.find((c) => c.name === rel.toColumn)
      : undefined;
    const fromColIdx = rel.fromColumn
      ? (fromEnt?.columns.findIndex((c) => c.name === rel.fromColumn) ?? -1)
      : -1;
    const toColIdx = rel.toColumn
      ? (toEnt?.columns.findIndex((c) => c.name === rel.toColumn) ?? -1)
      : -1;
    const fromRowH =
      fromEnt && fromEnt.columns.length > 0 ? (fromBox.height - HEADER_H) / fromEnt.columns.length : ROW_H;
    const toRowH =
      toEnt && toEnt.columns.length > 0 ? (toBox.height - HEADER_H) / toEnt.columns.length : ROW_H;
    const prefFromY =
      fromColIdx >= 0 ? fromBox.y + HEADER_H + fromColIdx * fromRowH + fromRowH / 2 : undefined;
    const prefToY =
      toColIdx >= 0 ? toBox.y + HEADER_H + toColIdx * toRowH + toRowH / 2 : undefined;

    const anchor = computeBoxPortAnchor(fromBox, toBox, 4, prefFromY, prefToY);

    // Enforce PK -> FK Crow's Foot orientation whenever column roles are known
    const fromIsPkOnly = Boolean(
      fromColObj && (fromColObj.keyTag === 'PK' || fromColObj.modifiers.includes('pk')) &&
        fromColObj.keyTag !== 'FK' && !fromColObj.modifiers.includes('fk')
    );
    const toIsPkOnly = Boolean(
      toColObj && (toColObj.keyTag === 'PK' || toColObj.modifiers.includes('pk')) &&
        toColObj.keyTag !== 'FK' && !toColObj.modifiers.includes('fk')
    );
    const fromIsFk = Boolean(
      fromColObj && (fromColObj.keyTag === 'FK' || fromColObj.modifiers.includes('fk'))
    );
    const toIsFk = Boolean(
      toColObj && (toColObj.keyTag === 'FK' || toColObj.modifiers.includes('fk'))
    );

    let startMany = false;
    let endMany = false;
    if (rel.operator === '<>') {
      startMany = true;
      endMany = true;
    } else if (rel.operator === '-') {
      startMany = false;
      endMany = false;
    } else if (fromIsPkOnly && toIsFk) {
      startMany = false;
      endMany = true;
    } else if (fromIsFk && toIsPkOnly) {
      startMany = true;
      endMany = false;
    } else {
      startMany = rel.operator === '>';
      endMany = rel.operator === '<';
    }

    const isOptionalFk = Boolean(rel.nullable || fromColObj?.isNullable || toColObj?.isNullable);
    const startArrowhead = startMany
      ? isOptionalFk
        ? 'many-optional'
        : 'crowsfoot'
      : 'bar';
    const endArrowhead = endMany
      ? isOptionalFk
        ? 'many-optional'
        : 'crowsfoot'
      : 'bar';
    const defaultCard =
      startMany && endMany
        ? 'N : M'
        : endMany
        ? '1 : N'
        : startMany
        ? 'N : 1'
        : '1 : 1';
    const edgeLabel = rel.label || defaultCard;
    const edgeColors = resolveColorSpec(rel.color || 'slate', 'outline', 'slate');
    const id = `dsl_erd_rel_${hashSeed(rel.id)}`;

    elements.push({
      id,
      dslKey: rel.id,
      type: 'arrow',
      x: anchor.startX,
      y: anchor.startY,
      width: anchor.endX - anchor.startX,
      height: anchor.endY - anchor.startY,
      angle: 0,
      strokeColor: edgeColors.strokeColor,
      backgroundColor: 'transparent',
      fillStyle: 'solid',
      strokeWidth: 1.75,
      strokeStyle: 'solid',
      roughness: 0,
      opacity: 100,
      roundness: true,
      seed: hashSeed(id),
      version: 1,
      isDeleted: false,
      points: [
        { x: 0, y: 0 },
        { x: anchor.endX - anchor.startX, y: anchor.endY - anchor.startY },
      ],
      startBinding: {
        elementId: fromId,
        focus: 0,
        gap: 4,
        port: anchor.startPort,
        columnName: rel.fromColumn,
      },
      endBinding: {
        elementId: toId,
        focus: 0,
        gap: 4,
        port: anchor.endPort,
        columnName: rel.toColumn,
      },
      startArrowhead,
      endArrowhead,
      arrowRouting: mapConnectorStyleToRouting(parsed.connectorStyle),
      text: edgeLabel,
      fontSize: 10.5,
      fontFamily: 3,
      textColor: edgeColors.strokeColor,
    });
  }

  return { parsed, elements, appliedOverrideCount };
}

function compileSequenceToElements(
  parsed: ParsedArchitectDsl,
  manualOverrides: Record<string, ArchitectLayoutOverride>,
  originX: number,
  originY: number
): CompiledDslResult {
  const ACTOR_W = 180;
  const ACTOR_H = 62;
  const COL_GAP = 104;
  const STEP_H = 66;
  const FIRST_STEP_Y = originY + ACTOR_H + 64;
  const totalSteps = Math.max(
    1,
    ...parsed.sequenceMessages.map((m) => m.stepIndex + 1),
    ...parsed.sequenceNotes.map((n) => n.stepIndex + 1)
  );
  const lifelineBottomY = FIRST_STEP_Y + totalSteps * STEP_H + 38;

  const actorCenters = new Map<string, number>();
  const actorBoxes = new Map<string, { x: number; y: number; width: number; height: number }>();
  let appliedOverrideCount = 0;

  parsed.sequenceParticipants.forEach((p, idx) => {
    const dslKey = `seq_actor:${p.id}`;
    const manual = manualOverrides[dslKey];
    const x = manual ? manual.x : originX + idx * (ACTOR_W + COL_GAP);
    const y = manual ? manual.y : originY;
    const width = manual ? manual.width : ACTOR_W;
    const height = manual ? manual.height : ACTOR_H;
    if (manual) appliedOverrideCount++;
    actorBoxes.set(p.id, { x, y, width, height });
    actorCenters.set(p.id, Math.round(x + width / 2));
  });

  const elements: ExcalidrawElement[] = [];
  const styleShadow = parsed.styleMode === 'shadow' ? 'subtle' : 'none';

  // 1. Control-Flow Frames (ALT / ELSE / OPT / LOOP / PAR / BREAK) behind lifelines & arrows
  for (const blk of parsed.sequenceBlocks) {
    const involvedX =
      blk.participantIds.length > 0
        ? blk.participantIds.map((pid) => actorCenters.get(pid)).filter((v): v is number => v !== undefined)
        : Array.from(actorCenters.values());
    if (involvedX.length === 0) continue;
    const minX = Math.min(...involvedX) - 188;
    const maxX = Math.max(...involvedX) + 84;
    const topY = FIRST_STEP_Y + blk.startStep * STEP_H - 42;
    const botY = FIRST_STEP_Y + blk.endStep * STEP_H + 22;
    const colors = resolveColorSpec(blk.color, 'pastel', 'indigo');
    const id = `dsl_seq_blk_${hashSeed(blk.id)}`;

    elements.push({
      id,
      dslKey: `seq_block:${blk.id}`,
      type: 'rectangle',
      x: Math.round(minX),
      y: Math.round(topY),
      width: Math.max(240, Math.round(maxX - minX)),
      height: Math.max(66, Math.round(botY - topY)),
      angle: 0,
      strokeColor: colors.strokeColor,
      backgroundColor: colors.backgroundColor,
      fillStyle: 'solid',
      strokeWidth: 1.5,
      strokeStyle: 'dashed',
      roughness: 0,
      opacity: 100,
      fillOpacity: 36,
      roundness: true,
      borderRadius: 10,
      seed: hashSeed(id),
      version: 1,
      isDeleted: false,
      shapeVariant: 'vpc-boundary',
      roleLayer: 'SequenceBlock',
      text: `${blk.kind.toUpperCase()} · ${blk.label}`,
      fontSize: 11.5,
      fontWeight: 'bold',
      fontFamily: 3,
      textAlign: 'left',
      verticalAlign: 'top',
      textColor: colors.strokeColor,
    });
  }

  // 2. Vertical Dashed Lifelines
  for (const p of parsed.sequenceParticipants) {
    const cx = actorCenters.get(p.id)!;
    const box = actorBoxes.get(p.id)!;
    const startY = box.y + box.height;
    const lineH = Math.max(80, lifelineBottomY - startY);
    const id = `dsl_seq_life_${hashSeed(p.id)}`;

    elements.push({
      id,
      dslKey: `seq_lifeline:${p.id}`,
      type: 'line',
      x: cx,
      y: startY,
      width: 0,
      height: lineH,
      angle: 0,
      strokeColor: '#94a3b8',
      backgroundColor: 'transparent',
      fillStyle: 'solid',
      strokeWidth: 1.5,
      strokeStyle: 'dashed',
      roughness: 0,
      opacity: 85,
      roundness: false,
      seed: hashSeed(id),
      version: 1,
      isDeleted: false,
      points: [
        { x: 0, y: 0 },
        { x: 0, y: lineH },
      ],
      startArrowhead: null,
      endArrowhead: null,
      arrowRouting: 'straight',
    });
  }

  // 3. Activation Bars on Lifelines
  parsed.sequenceActivations.forEach((act, idx) => {
    const cx = actorCenters.get(act.participantId);
    if (cx === undefined) return;
    const p = parsed.sequenceParticipants.find((it) => it.id === act.participantId);
    const colors = resolveColorSpec(p?.color || 'white', 'pastel', 'white');
    const barW = 14;
    const topY = FIRST_STEP_Y + act.startStep * STEP_H - 8;
    const botY = FIRST_STEP_Y + act.endStep * STEP_H + 14;
    const id = `dsl_seq_act_${hashSeed(`${act.participantId}_${idx}`)}`;

    elements.push({
      id,
      dslKey: `seq_act:${act.participantId}:${idx}`,
      type: 'rectangle',
      x: Math.round(cx - barW / 2),
      y: Math.round(topY),
      width: barW,
      height: Math.max(28, Math.round(botY - topY)),
      angle: 0,
      strokeColor: colors.strokeColor,
      backgroundColor: colors.backgroundColor,
      fillStyle: 'solid',
      strokeWidth: 1.5,
      strokeStyle: 'solid',
      roughness: 0,
      opacity: 100,
      roundness: true,
      borderRadius: 4,
      seed: hashSeed(id),
      version: 1,
      isDeleted: false,
    });
  });

  // 4. Top & Bottom Participant Header Cards
  for (const p of parsed.sequenceParticipants) {
    const box = actorBoxes.get(p.id)!;
    const colors = resolveColorSpec(p.color, parsed.colorMode, 'white');
    const topId = `dsl_seq_actor_${hashSeed(p.id)}`;
    elements.push({
      id: topId,
      dslKey: `seq_actor:${p.id}`,
      type: 'rectangle',
      x: box.x,
      y: box.y,
      width: box.width,
      height: box.height,
      angle: 0,
      strokeColor: colors.strokeColor,
      backgroundColor: colors.backgroundColor,
      fillStyle: 'solid',
      strokeWidth: 1.75,
      strokeStyle: 'solid',
      roughness: parsed.styleMode === 'watercolor' ? 1 : 0,
      opacity: 100,
      roundness: true,
      borderRadius: 10,
      seed: hashSeed(topId),
      version: 1,
      isDeleted: false,
      shapeVariant: 'c4-container',
      iconKey: p.iconKey,
      text: p.label,
      subtitle: p.subtitle,
      roleLayer: 'Participant',
      fontSize: 13,
      fontWeight: 'bold',
      fontFamily: 2,
      textAlign: 'left',
      verticalAlign: 'middle',
      textColor: colors.textColor,
      shadow: styleShadow,
    });

    // Bottom anchor participant pill
    const botId = `dsl_seq_actor_bot_${hashSeed(p.id)}`;
    elements.push({
      id: botId,
      dslKey: `seq_actor_bot:${p.id}`,
      type: 'rectangle',
      x: box.x + 12,
      y: lifelineBottomY,
      width: box.width - 24,
      height: 36,
      angle: 0,
      strokeColor: colors.strokeColor,
      backgroundColor: colors.backgroundColor,
      fillStyle: 'solid',
      strokeWidth: 1.25,
      strokeStyle: 'solid',
      roughness: 0,
      opacity: 92,
      roundness: true,
      borderRadius: 8,
      seed: hashSeed(botId),
      version: 1,
      isDeleted: false,
      text: p.label,
      fontSize: 12,
      fontWeight: 'bold',
      fontFamily: 2,
      textAlign: 'center',
      verticalAlign: 'middle',
      textColor: colors.textColor,
    });
  }

  // 5. Chronological Sequence Message Arrows
  parsed.sequenceMessages.forEach((msg, msgIdx) => {
    const fromX = actorCenters.get(msg.from);
    const toX = actorCenters.get(msg.to);
    if (fromX === undefined || toX === undefined) return;

    const y = FIRST_STEP_Y + msg.stepIndex * STEP_H;
    const isDashed = msg.operator === '-->' || msg.operator === '<--' || msg.operator === '<-->';
    const hasStartArrow = msg.operator === '<' || msg.operator === '<>' || msg.operator === '<--' || msg.operator === '<-->';
    const hasEndArrow = msg.operator === '>' || msg.operator === '<>' || msg.operator === '-->' || msg.operator === '<-->';
    const edgeColors = resolveColorSpec(msg.color || 'slate', 'outline', 'slate');
    const id = `dsl_seq_msg_${hashSeed(msg.id)}`;

    // Offset slightly from lifeline center so arrow meets activation bar cleanly
    const dir = toX >= fromX ? 1 : -1;
    const startX = fromX === toX ? fromX + 7 : fromX + dir * 8;
    const endX = fromX === toX ? fromX + 7 : toX - dir * 8;
    const points =
      fromX === toX
        ? [
            { x: 0, y: 0 },
            { x: 46, y: 0 },
            { x: 46, y: 24 },
            { x: 0, y: 24 },
          ]
        : [
            { x: 0, y: 0 },
            { x: endX - startX, y: 0 },
          ];

    elements.push({
      id,
      dslKey: msg.id,
      type: 'arrow',
      x: startX,
      y,
      width: fromX === toX ? 46 : endX - startX,
      height: fromX === toX ? 24 : 0,
      angle: 0,
      strokeColor: edgeColors.strokeColor,
      backgroundColor: 'transparent',
      fillStyle: 'solid',
      strokeWidth: 1.75,
      strokeStyle: isDashed ? 'dashed' : 'solid',
      roughness: 0,
      opacity: 100,
      roundness: false,
      seed: hashSeed(id),
      version: 1,
      isDeleted: false,
      points,
      startArrowhead: hasStartArrow ? 'triangle' : null,
      endArrowhead: hasEndArrow ? 'triangle' : null,
      arrowRouting: 'straight',
      text: msg.label ? `${msgIdx + 1}. ${msg.label}` : `${msgIdx + 1}.`,
      fontSize: 11.5,
      fontFamily: 3,
      textColor: edgeColors.strokeColor,
    });
  });

  // 6. Optional Sequence Notes
  for (const note of parsed.sequenceNotes) {
    const xs = note.participants.map((pid) => actorCenters.get(pid)).filter((v): v is number => v !== undefined);
    if (xs.length === 0) continue;
    const minX = Math.min(...xs) - 70;
    const maxX = Math.max(...xs) + 70;
    const y = FIRST_STEP_Y + note.stepIndex * STEP_H - 18;
    const colors = resolveColorSpec(note.color || 'amber', 'pastel', 'amber');
    const id = `dsl_seq_note_${hashSeed(note.id)}`;

    elements.push({
      id,
      dslKey: `seq_note:${note.id}`,
      type: 'rectangle',
      x: Math.round(minX),
      y: Math.round(y),
      width: Math.max(160, Math.round(maxX - minX)),
      height: 36,
      angle: 0,
      strokeColor: colors.strokeColor,
      backgroundColor: colors.backgroundColor,
      fillStyle: 'solid',
      strokeWidth: 1.25,
      strokeStyle: 'solid',
      roughness: 0,
      opacity: 100,
      roundness: true,
      borderRadius: 6,
      seed: hashSeed(id),
      version: 1,
      isDeleted: false,
      text: note.text,
      fontSize: 11.5,
      fontFamily: 2,
      textAlign: 'center',
      verticalAlign: 'middle',
      textColor: '#0f172a',
    });
  }

  return { parsed, elements, appliedOverrideCount };
}

export function compileArchitectDslToElements(
  source: string,
  options?: {
    manualOverrides?: Record<string, ArchitectLayoutOverride>;
    originX?: number;
    originY?: number;
  }
): CompiledDslResult {
  const parsed = parseArchitectDsl(source);
  const manualOverrides = options?.manualOverrides || {};
  const originX = options?.originX ?? 120;
  const originY = options?.originY ?? 120;

  if (parsed.diagramType === 'erd') {
    return compileErdToElements(parsed, manualOverrides, originX, originY);
  }
  if (parsed.diagramType === 'sequence') {
    return compileSequenceToElements(parsed, manualOverrides, originX, originY);
  }

  const isFlowchart = parsed.diagramType === 'flowchart';
  const NODE_W = isFlowchart ? 206 : 210;
  const NODE_H = isFlowchart ? 68 : 74;
  const H_GAP = isFlowchart ? 108 : 96;
  const V_GAP = isFlowchart ? 72 : 52;
  const GROUP_PAD_X = 36;
  const GROUP_PAD_TOP = 54;
  const GROUP_PAD_BOTTOM = 32;
  const GROUP_STAGE_GAP = isHorizontalDir(parsed.direction) ? 92 : 76;

  function isHorizontalDir(dir: ArchitectDslDirection): boolean {
    return dir === 'right' || dir === 'left';
  }

  // Compute topological rank for each node
  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();
  for (const n of parsed.nodes) {
    inDegree.set(n.id, 0);
    adj.set(n.id, []);
  }
  for (const c of parsed.connections) {
    const src = c.operator === '<' || c.operator === '<--' ? c.to : c.from;
    const dst = c.operator === '<' || c.operator === '<--' ? c.from : c.to;
    if (adj.has(src) && inDegree.has(dst) && src !== dst) {
      adj.get(src)!.push(dst);
      inDegree.set(dst, (inDegree.get(dst) || 0) + 1);
    }
  }

  const rank = new Map<string, number>();
  const queue: string[] = [];
  for (const n of parsed.nodes) {
    if ((inDegree.get(n.id) || 0) === 0) {
      rank.set(n.id, 0);
      queue.push(n.id);
    }
  }
  const visited = new Set<string>();
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (visited.has(cur)) continue;
    visited.add(cur);
    const curRank = rank.get(cur) || 0;
    for (const next of adj.get(cur) || []) {
      const nextRank = Math.max(rank.get(next) || 0, curRank + 1);
      rank.set(next, nextRank);
      if (!visited.has(next)) queue.push(next);
    }
  }
  for (const n of parsed.nodes) {
    if (!rank.has(n.id)) rank.set(n.id, 0);
  }

  // Group nodes by rank, clustering same-group nodes adjacently
  const maxRank = Math.max(0, ...Array.from(rank.values()));
  const byRank = new Map<number, ParsedDslNode[]>();
  for (const n of parsed.nodes) {
    const r = rank.get(n.id) || 0;
    if (!byRank.has(r)) byRank.set(r, []);
    byRank.get(r)!.push(n);
  }
  for (const list of byRank.values()) {
    list.sort((a, b) => (a.groupId || '').localeCompare(b.groupId || ''));
  }

  // Place nodes deterministically according to direction
  const nodeBoxes = new Map<string, { x: number; y: number; width: number; height: number }>();
  const isHorizontal = parsed.direction === 'right' || parsed.direction === 'left';

  for (let r = 0; r <= maxRank; r++) {
    const list = byRank.get(r) || [];
    const effectiveRank =
      parsed.direction === 'left' || parsed.direction === 'up' ? maxRank - r : r;

    list.forEach((node, rowIdx) => {
      const w = node.shape === 'diamond' ? 224 : NODE_W;
      const h = node.shape === 'diamond' ? 104 : node.shape === 'cylinder' ? 84 : NODE_H;
      const x = isHorizontal
        ? originX + effectiveRank * (NODE_W + H_GAP)
        : originX + rowIdx * (NODE_W + H_GAP) - Math.round((w - NODE_W) / 2);
      const y = isHorizontal
        ? originY + rowIdx * (NODE_H + V_GAP)
        : originY + effectiveRank * (NODE_H + V_GAP + (isFlowchart ? 16 : 0));
      nodeBoxes.set(node.id, { x, y, width: w, height: h });
    });
  }

  // Helper: map any group to its outermost top-level ancestor id
  const getTopGroupId = (gid: string | null): string | null => {
    if (!gid) return null;
    let cur = gid;
    for (let i = 0; i < 12; i++) {
      const found = parsed.groups.find((g) => g.id === cur);
      if (!found || !found.parentId) return cur;
      cur = found.parentId;
    }
    return cur;
  };

  // If this is a multi-group cloud/flow diagram without manual group/node overrides,
  // arrange each top-level group in its own dedicated non-overlapping stage with generous gutters
  // so group boundaries NEVER collide and connector labels sit in clean open air.
  const topLevelGroups = parsed.groups.filter((g) => !g.parentId);
  const hasAnyManualOverride =
    Object.keys(manualOverrides).length > 0;

  if (!isFlowchart && topLevelGroups.length >= 2 && !hasAnyManualOverride) {
    // Collect descendant node ids for each top-level group
    const groupNodesMap = new Map<string, ParsedDslNode[]>();
    for (const tg of topLevelGroups) groupNodesMap.set(tg.id, []);
    const ungroupedNodes: ParsedDslNode[] = [];
    for (const n of parsed.nodes) {
      const topId = getTopGroupId(n.groupId);
      if (topId && groupNodesMap.has(topId)) {
        groupNodesMap.get(topId)!.push(n);
      } else {
        ungroupedNodes.push(n);
      }
    }

    // Sort top-level groups by average topological rank (tie-break by declaration order)
    const declOrder = new Map<string, number>();
    topLevelGroups.forEach((g, idx) => declOrder.set(g.id, idx));
    const orderedTopGroups = [...topLevelGroups].sort((a, b) => {
      const nodesA = groupNodesMap.get(a.id) || [];
      const nodesB = groupNodesMap.get(b.id) || [];
      const avgA =
        nodesA.length > 0
          ? nodesA.reduce((s, n) => s + (rank.get(n.id) || 0), 0) / nodesA.length
          : 0;
      const avgB =
        nodesB.length > 0
          ? nodesB.reduce((s, n) => s + (rank.get(n.id) || 0), 0) / nodesB.length
          : 0;
      if (Math.abs(avgA - avgB) > 0.15) return avgA - avgB;
      return (declOrder.get(a.id) || 0) - (declOrder.get(b.id) || 0);
    });
    if (parsed.direction === 'left' || parsed.direction === 'up') {
      orderedTopGroups.reverse();
    }

    // Build local layout metrics for each top-level group
    interface StageLayout {
      id: string;
      nodes: ParsedDslNode[];
      localPos: Map<string, { x: number; y: number; width: number; height: number }>;
      width: number;
      height: number;
    }

    const stages: StageLayout[] = [];
    // Include ungrouped nodes as a quiet first stage if present
    if (ungroupedNodes.length > 0) {
      const localPos = new Map<string, { x: number; y: number; width: number; height: number }>();
      ungroupedNodes.forEach((n, idx) => {
        const w = NODE_W;
        const h = NODE_H;
        localPos.set(n.id, {
          x: isHorizontal ? 0 : idx * (NODE_W + 40),
          y: isHorizontal ? idx * (NODE_H + V_GAP) : 0,
          width: w,
          height: h,
        });
      });
      const width = isHorizontal
        ? NODE_W
        : ungroupedNodes.length * NODE_W + Math.max(0, ungroupedNodes.length - 1) * 40;
      const height = isHorizontal
        ? ungroupedNodes.length * NODE_H + Math.max(0, ungroupedNodes.length - 1) * V_GAP
        : NODE_H;
      stages.push({ id: '__ungrouped__', nodes: ungroupedNodes, localPos, width, height });
    }

    for (const tg of orderedTopGroups) {
      const nodes = groupNodesMap.get(tg.id) || [];
      const localPos = new Map<string, { x: number; y: number; width: number; height: number }>();
      if (nodes.length === 0) {
        stages.push({ id: tg.id, nodes, localPos, width: 260, height: 140 });
        continue;
      }
      // Inside a group, keep sibling services stacked cleanly in 1 balanced column (for horizontal flow)
      // or 1 balanced row (for vertical flow) when <= 3 nodes, or 2 columns when >= 4 nodes!
      const perCol = isHorizontal ? (nodes.length >= 4 ? 2 : nodes.length) : nodes.length;
      if (isHorizontal) {
        const cols: ParsedDslNode[][] = [];
        for (let i = 0; i < nodes.length; i += Math.max(1, perCol)) {
          cols.push(nodes.slice(i, i + Math.max(1, perCol)));
        }
        const maxRows = Math.max(...cols.map((c) => c.length));
        const innerH = maxRows * NODE_H + Math.max(0, maxRows - 1) * V_GAP;
        cols.forEach((col, cIdx) => {
          const colH = col.length * NODE_H + Math.max(0, col.length - 1) * V_GAP;
          const yOffset = Math.round((innerH - colH) / 2);
          col.forEach((n, rIdx) => {
            localPos.set(n.id, {
              x: GROUP_PAD_X + cIdx * (NODE_W + 52),
              y: GROUP_PAD_TOP + yOffset + rIdx * (NODE_H + V_GAP),
              width: NODE_W,
              height: NODE_H,
            });
          });
        });
        const innerW = cols.length * NODE_W + Math.max(0, cols.length - 1) * 52;
        stages.push({
          id: tg.id,
          nodes,
          localPos,
          width: innerW + GROUP_PAD_X * 2,
          height: innerH + GROUP_PAD_TOP + GROUP_PAD_BOTTOM,
        });
      } else {
        const innerW = nodes.length * NODE_W + Math.max(0, nodes.length - 1) * 44;
        nodes.forEach((n, idx) => {
          localPos.set(n.id, {
            x: GROUP_PAD_X + idx * (NODE_W + 44),
            y: GROUP_PAD_TOP,
            width: NODE_W,
            height: NODE_H,
          });
        });
        stages.push({
          id: tg.id,
          nodes,
          localPos,
          width: innerW + GROUP_PAD_X * 2,
          height: NODE_H + GROUP_PAD_TOP + GROUP_PAD_BOTTOM,
        });
      }
    }

    // Equalize cross-axis alignment so all stage boxes align symmetrically around center line
    const maxCross = Math.max(...stages.map((s) => (isHorizontal ? s.height : s.width)));
    let cursor = isHorizontal ? originX : originY;
    for (const st of stages) {
      const stageX = isHorizontal
        ? cursor
        : originX + Math.round((maxCross - st.width) / 2);
      const stageY = isHorizontal
        ? originY + Math.round((maxCross - st.height) / 2)
        : cursor;

      for (const [nid, lp] of st.localPos.entries()) {
        nodeBoxes.set(nid, {
          x: Math.round(stageX + lp.x),
          y: Math.round(stageY + lp.y),
          width: lp.width,
          height: lp.height,
        });
      }
      cursor += (isHorizontal ? st.width : st.height) + GROUP_STAGE_GAP;
    }
  }

  // Apply manual overrides to nodes before computing group bounding boxes
  let appliedOverrideCount = 0;
  for (const node of parsed.nodes) {
    const dslKey = `node:${node.id}`;
    const ov = manualOverrides[dslKey];
    if (ov) {
      nodeBoxes.set(node.id, { ...ov });
      appliedOverrideCount++;
    }
  }

  // Compute group bounds bottom-up
  const groupDepth = (g: ParsedDslGroup): number => {
    let d = 0;
    let cur = g.parentId;
    while (cur) {
      d++;
      cur = parsed.groups.find((p) => p.id === cur)?.parentId || null;
      if (d > 10) break;
    }
    return d;
  };

  const sortedGroups = [...parsed.groups].sort((a, b) => groupDepth(b) - groupDepth(a));
  const groupBoxes = new Map<string, { x: number; y: number; width: number; height: number }>();

  for (const grp of sortedGroups) {
    const dslKey = `group:${grp.id}`;
    const manual = manualOverrides[dslKey];
    if (manual) {
      groupBoxes.set(grp.id, { ...manual });
      appliedOverrideCount++;
      continue;
    }

    const childRects: Array<{ x: number; y: number; width: number; height: number }> = [];
    for (const cid of grp.childrenIds) {
      const rect = nodeBoxes.get(cid);
      if (rect) childRects.push(rect);
    }
    for (const cgId of grp.childGroupIds) {
      const rect = groupBoxes.get(cgId);
      if (rect) childRects.push(rect);
    }

    if (childRects.length === 0) {
      groupBoxes.set(grp.id, { x: originX, y: originY, width: 280, height: 150 });
    } else {
      const minX = Math.min(...childRects.map((r) => r.x)) - GROUP_PAD_X;
      const minY = Math.min(...childRects.map((r) => r.y)) - GROUP_PAD_TOP;
      const maxX = Math.max(...childRects.map((r) => r.x + r.width)) + GROUP_PAD_X;
      const maxY = Math.max(...childRects.map((r) => r.y + r.height)) + GROUP_PAD_BOTTOM;
      groupBoxes.set(grp.id, {
        x: Math.round(minX),
        y: Math.round(minY),
        width: Math.round(maxX - minX),
        height: Math.round(maxY - minY),
      });
    }
  }

  const elements: ExcalidrawElement[] = [];
  const entityElementId = new Map<string, string>();
  const styleRoughness = parsed.styleMode === 'watercolor' ? 1 : 0;
  const styleShadow = parsed.styleMode === 'shadow' ? 'subtle' : 'none';

  // 1. Emit groups (outermost first)
  const outerToInnerGroups = [...parsed.groups].sort((a, b) => groupDepth(a) - groupDepth(b));
  for (const grp of outerToInnerGroups) {
    const box = groupBoxes.get(grp.id)!;
    const colors = resolveColorSpec(grp.color, 'pastel', 'white');
    const id = `dsl_grp_${hashSeed(grp.id)}`;
    entityElementId.set(grp.id, id);

    elements.push({
      id,
      dslKey: `group:${grp.id}`,
      type: 'rectangle',
      x: box.x,
      y: box.y,
      width: box.width,
      height: box.height,
      angle: 0,
      strokeColor: colors.strokeColor,
      backgroundColor: colors.backgroundColor,
      fillStyle: 'solid',
      strokeWidth: 1.25,
      strokeStyle: 'dashed',
      roughness: styleRoughness,
      opacity: 100,
      fillOpacity: 24,
      roundness: true,
      borderRadius: 12,
      seed: hashSeed(id),
      version: 1,
      isDeleted: false,
      shapeVariant: 'vpc-boundary',
      text: grp.label,
      subtitle: 'Security Boundary',
      roleLayer: 'Boundary',
      iconKey: grp.iconKey,
      fontSize: 13,
      fontWeight: 'bold',
      fontFamily: 2,
      textAlign: 'left',
      verticalAlign: 'top',
      textColor: colors.strokeColor,
    });
  }

  // 2. Emit nodes (Cloud C4 cards or Flowchart typed shapes)
  for (const node of parsed.nodes) {
    const box = nodeBoxes.get(node.id)!;
    const effectiveColorMode = node.colorMode || parsed.colorMode;
    const colors = resolveColorSpec(node.color, effectiveColorMode, 'white');
    const id = `dsl_node_${hashSeed(node.id)}`;
    entityElementId.set(node.id, id);

    if (isFlowchart) {
      const shape = node.shape || 'rectangle';
      const elType: ExcalidrawElement['type'] =
        shape === 'oval' ? 'ellipse' : shape === 'diamond' ? 'diamond' : 'rectangle';
      const shapeVariant: ShapeVariant | undefined =
        shape === 'cylinder'
          ? 'cylinder'
          : shape === 'parallelogram'
          ? 'parallelogram'
          : shape === 'document'
          ? 'document'
          : undefined;

      elements.push({
        id,
        dslKey: `node:${node.id}`,
        type: elType,
        x: box.x,
        y: box.y,
        width: box.width,
        height: box.height,
        angle: 0,
        strokeColor: colors.strokeColor,
        backgroundColor: colors.backgroundColor,
        fillStyle: 'solid',
        strokeWidth: 1.75,
        strokeStyle: 'solid',
        roughness: styleRoughness,
        opacity: 100,
        roundness: true,
        borderRadius: shape === 'rectangle' ? 10 : undefined,
        seed: hashSeed(id),
        version: 1,
        isDeleted: false,
        shapeVariant,
        text: node.label,
        subtitle: node.subtitle,
        ownerName: node.owner,
        roleLayer: shape === 'diamond' ? 'Decision' : shape === 'oval' ? 'Terminal' : 'Step',
        fontSize: 13,
        fontWeight: 'bold',
        fontFamily: 2,
        textAlign: 'center',
        verticalAlign: 'middle',
        textColor: colors.textColor,
        shadow: styleShadow,
      });
    } else {
      elements.push({
        id,
        dslKey: `node:${node.id}`,
        type: 'rectangle',
        x: box.x,
        y: box.y,
        width: box.width,
        height: box.height,
        angle: 0,
        strokeColor: colors.strokeColor,
        backgroundColor: colors.backgroundColor,
        fillStyle: 'solid',
        strokeWidth: 1.25,
        strokeStyle: 'solid',
        roughness: styleRoughness,
        opacity: 100,
        roundness: true,
        borderRadius: 10,
        seed: hashSeed(id),
        version: 1,
        isDeleted: false,
        shapeVariant: 'c4-container',
        iconKey: node.iconKey,
        text: node.label,
        subtitle: node.subtitle || undefined,
        ownerName: node.owner || undefined,
        slaMetric: node.sla || undefined,
        roleLayer: node.roleLayer || undefined,
        docsUrl: node.link || undefined,
        healthStatus: node.status,
        fontSize: 13.5,
        fontWeight: 'bold',
        fontFamily: 2,
        textAlign: 'left',
        verticalAlign: 'middle',
        textColor: colors.textColor,
        shadow: styleShadow,
      });
    }
  }

  // 3. Emit bound connectors anchored cleanly on shape edge ports
  for (const conn of parsed.connections) {
    const fromId = entityElementId.get(conn.from);
    const toId = entityElementId.get(conn.to);
    const fromBox = nodeBoxes.get(conn.from) || groupBoxes.get(conn.from);
    const toBox = nodeBoxes.get(conn.to) || groupBoxes.get(conn.to);
    if (!fromId || !toId || !fromBox || !toBox) continue;

    const anchor = computeBoxPortAnchor(fromBox, toBox, 4);

    const isDashed =
      conn.operator === '--' ||
      conn.operator === '-->' ||
      conn.operator === '<--' ||
      conn.operator === '<-->';
    const hasStartArrow =
      conn.operator === '<' ||
      conn.operator === '<>' ||
      conn.operator === '<--' ||
      conn.operator === '<-->';
    const hasEndArrow =
      conn.operator === '>' ||
      conn.operator === '<>' ||
      conn.operator === '-->' ||
      conn.operator === '<-->';

    const edgeColors = resolveColorSpec(conn.color || 'slate', 'outline', 'slate');
    const routing = mapConnectorStyleToRouting(conn.connectorStyle || parsed.connectorStyle);
    const id = `dsl_edge_${hashSeed(conn.id)}`;

    elements.push({
      id,
      dslKey: conn.id,
      type: 'arrow',
      x: anchor.startX,
      y: anchor.startY,
      width: anchor.endX - anchor.startX,
      height: anchor.endY - anchor.startY,
      angle: 0,
      strokeColor: edgeColors.strokeColor,
      backgroundColor: 'transparent',
      fillStyle: 'solid',
      strokeWidth: 1.4,
      strokeStyle: isDashed ? 'dashed' : 'solid',
      roughness: 0,
      opacity: 100,
      roundness: true,
      seed: hashSeed(id),
      version: 1,
      isDeleted: false,
      points: [
        { x: 0, y: 0 },
        { x: anchor.endX - anchor.startX, y: anchor.endY - anchor.startY },
      ],
      startBinding: { elementId: fromId, focus: 0, gap: 4, port: anchor.startPort },
      endBinding: { elementId: toId, focus: 0, gap: 4, port: anchor.endPort },
      startArrowhead: hasStartArrow ? 'arrow' : null,
      endArrowhead: hasEndArrow ? 'arrow' : null,
      arrowRouting: routing,
      text: conn.label,
      fontSize: 11,
      fontFamily: 2,
      textColor: edgeColors.strokeColor,
    });
  }

  // 4. Emit Legend card with structured tableData rows so color swatches render crisply on canvas
  if (parsed.legendItems.length > 0) {
    const allRects = [...nodeBoxes.values(), ...groupBoxes.values()];
    const maxRight = allRects.length > 0 ? Math.max(...allRects.map((r) => r.x + r.width)) : originX + 500;
    const minTop = allRects.length > 0 ? Math.min(...allRects.map((r) => r.y)) : originY;
    const legendKey = 'legend:main';
    const manual = manualOverrides[legendKey];
    const legendW = manual?.width ?? 236;
    const legendH = manual?.height ?? Math.max(104, 68 + parsed.legendItems.length * 24);
    const legendX = manual?.x ?? Math.round(maxRight + 44);
    const legendY = manual?.y ?? Math.round(minTop);
    if (manual) appliedOverrideCount++;

    const protoList = Array.from(
      new Set(parsed.connections.map((c) => c.label?.trim()).filter(Boolean))
    )
      .slice(0, 4)
      .join(' · ');

    const legendRows: string[][] = [
      ['__HEADER__', 'DIAGRAM LEGEND', protoList || 'HTTPS · gRPC · Events'],
      ...parsed.legendItems.map((it) => {
        const swatch = resolveColorSpec(it.color || 'slate', 'outline', 'slate').strokeColor;
        const badge = it.connection ? it.connection : it.icon ? it.icon : '';
        return [swatch, it.label, badge];
      }),
    ];

    const legendText = [
      'LEGEND',
      ...parsed.legendItems.map((it) => {
        const prefix = it.connection ? `[${it.connection}]` : it.icon ? `[${it.icon}]` : '■';
        return `${prefix} ${it.label}`;
      }),
    ].join('\n');

    elements.push({
      id: `dsl_legend_${hashSeed(legendKey)}`,
      dslKey: legendKey,
      type: 'rectangle',
      x: legendX,
      y: legendY,
      width: legendW,
      height: legendH,
      angle: 0,
      strokeColor: '#d4d4d8',
      backgroundColor: '#ffffff',
      fillStyle: 'solid',
      strokeWidth: 1.5,
      strokeStyle: 'solid',
      roughness: 0,
      opacity: 100,
      roundness: true,
      borderRadius: 10,
      seed: hashSeed(legendKey),
      version: 1,
      isDeleted: false,
      shapeVariant: 'legend-card',
      tableData: { rows: legendRows, headerRow: true },
      text: legendText,
      subtitle: protoList || 'HTTPS · gRPC · Events',
      fontSize: 11.5,
      fontFamily: 3,
      textAlign: 'left',
      verticalAlign: 'top',
      textColor: '#334155',
    });
  }

  return { parsed, elements, appliedOverrideCount };
}

/**
 * Compares live canvas elements against the pure auto-layout output of the DSL
 * to detect any elements the user manually moved or resized on the canvas.
 */
export function extractManualOverridesFromElements(
  source: string,
  liveElements: ExcalidrawElement[],
  existingOverrides: Record<string, ArchitectLayoutOverride> = {}
): Record<string, ArchitectLayoutOverride> {
  const auto = compileArchitectDslToElements(source, { manualOverrides: {} });
  const autoByKey = new Map<string, ExcalidrawElement>();
  for (const el of auto.elements) {
    if (el.dslKey && el.type !== 'arrow' && el.type !== 'line') {
      autoByKey.set(el.dslKey, el);
    }
  }

  const next: Record<string, ArchitectLayoutOverride> = { ...existingOverrides };
  for (const el of liveElements) {
    if (!el.dslKey || el.isDeleted || el.type === 'arrow' || el.type === 'line') continue;
    const base = autoByKey.get(el.dslKey);
    if (!base) continue;
    const moved =
      Math.abs(el.x - base.x) > 4 ||
      Math.abs(el.y - base.y) > 4 ||
      Math.abs(el.width - base.width) > 4 ||
      Math.abs(el.height - base.height) > 4;
    if (moved) {
      next[el.dslKey] = {
        x: Math.round(el.x),
        y: Math.round(el.y),
        width: Math.round(el.width),
        height: Math.round(el.height),
      };
    } else {
      delete next[el.dslKey];
    }
  }
  return next;
}

/**
 * Reverse-serializes native canvas elements into clean Calque Architecture DSL
 * (auto-detecting ERD tables vs Cloud Architecture topology).
 */
export function serializeElementsToArchitectDsl(
  elements: ExcalidrawElement[],
  boardTitle?: string
): string {
  const active = elements.filter((e) => !e.isDeleted && !e.isHidden);
  const erdTables = active.filter((e) => e.shapeVariant === 'erd-table' && e.tableData?.rows?.length);

  // If canvas is primarily an ERD diagram, serialize into Eraser ERD syntax
  if (erdTables.length >= 2) {
    const lines: string[] = [
      '// Synced from Calque Architect ERD Canvas',
      'type erd',
      `title ${boardTitle || 'Database Schema'}`,
      'colorMode pastel',
      '',
    ];
    const idToTable = new Map<string, string>();
    for (const tbl of erdTables) {
      const rows = tbl.tableData!.rows;
      const rawName = (rows[0]?.[0] || tbl.name || 'table').trim().replace(/\s+/g, '_');
      idToTable.set(tbl.id, rawName);
      lines.push(`${rawName} [icon: ${tbl.iconKey || 'database'}, color: ${tbl.strokeColor || 'indigo'}] {`);
      for (const row of rows.slice(1)) {
        const colName = row[0] || 'column';
        const colType = row[1] || 'string';
        const keyTag = row[2] ? ` ${row[2].toLowerCase()}` : '';
        lines.push(`  ${colName} ${colType}${keyTag}`);
      }
      lines.push('}', '');
    }
    const isManyHead = (h?: string | null) =>
      h === 'crowsfoot' || h === 'many-mandatory' || h === 'many-optional';
    const isOptHead = (h?: string | null) => h === 'many-optional' || h === 'one-optional';
    const connectors = active.filter((e) => e.type === 'arrow' || e.type === 'line');
    for (const c of connectors) {
      const from = c.startBinding?.elementId ? idToTable.get(c.startBinding.elementId) : null;
      const to = c.endBinding?.elementId ? idToTable.get(c.endBinding.elementId) : null;
      if (!from || !to) continue;
      const fromCol = c.startBinding?.columnName || 'id';
      const toCol = c.endBinding?.columnName || 'id';
      const startMany = isManyHead(c.startArrowhead);
      const endMany = isManyHead(c.endArrowhead);
      const op =
        startMany && endMany
          ? '<>'
          : startMany
          ? '>'
          : endMany
          ? '<'
          : '-';
      const defaultCard =
        op === '<' ? '1 : N' : op === '>' ? 'N : 1' : op === '<>' ? 'N : M' : '1 : 1';
      const cleanTxt = (c.text || '').trim();
      const labelSuffix =
        cleanTxt && cleanTxt !== defaultCard && cleanTxt !== defaultCard.replace(/\s+/g, '')
          ? `: ${cleanTxt}`
          : '';
      const optAttr = isOptHead(c.startArrowhead) || isOptHead(c.endArrowhead) ? ' [nullable]' : '';
      lines.push(`${from}.${fromCol} ${op} ${to}.${toCol}${labelSuffix}${optAttr}`);
    }
    return lines.join('\n').trim();
  }

  const boundaries = active.filter(
    (e) => e.shapeVariant === 'vpc-boundary' || e.shapeVariant === 'swimlane'
  );
  const nodes = active.filter(
    (e) =>
      e.type !== 'arrow' &&
      e.type !== 'line' &&
      e.type !== 'freedraw' &&
      e.type !== 'text' &&
      e.type !== 'frame' &&
      e.shapeVariant !== 'vpc-boundary' &&
      e.shapeVariant !== 'swimlane' &&
      e.shapeVariant !== 'legend-card' &&
      e.shapeVariant !== 'status-badge' &&
      e.shapeVariant !== 'sla-pill'
  );
  const connectors = active.filter((e) => e.type === 'arrow' || e.type === 'line');

  const idToName = new Map<string, string>();
  const usedNames = new Set<string>();
  const makeSafeName = (raw: string, fallback: string) => {
    const clean = (raw || fallback).split('\n')[0].trim().replace(/[\[\]\{\}"]/g, '');
    let candidate = clean || fallback;
    let suffix = 2;
    while (usedNames.has(candidate)) {
      candidate = `${clean || fallback} ${suffix++}`;
    }
    usedNames.add(candidate);
    return candidate;
  };

  for (const b of boundaries) {
    idToName.set(b.id, makeSafeName(b.text || b.name || '', 'Zone'));
  }
  for (const n of nodes) {
    idToName.set(n.id, makeSafeName(n.text || n.name || '', 'Service'));
  }

  const needsQuotes = (name: string) =>
    /[:,\->]|^(title|direction|legend|colorMode|styleMode|connectorStyle|type|activate|deactivate|alt|opt|loop|par|break|note|else)\b/i.test(
      name
    );

  const normalizeSerializedColor = (color?: string, fallback = 'white') => {
    if (!color) return fallback;
    const lower = color.toLowerCase();
    if (lower === '#000000' || lower === '#000' || lower === 'black') return fallback;
    return color;
  };

  const formatNodeLine = (n: ExcalidrawElement, indent = '') => {
    const name = idToName.get(n.id) || 'Service';
    const quotedName = needsQuotes(name) ? `"${name}"` : name;
    const props: string[] = [];
    if (n.iconKey) props.push(`icon: ${n.iconKey}`);
    const safeColor = normalizeSerializedColor(n.strokeColor, '');
    if (safeColor) props.push(`color: ${safeColor}`);
    if (n.subtitle) props.push(`subtitle: "${n.subtitle.replace(/"/g, '')}"`);
    if (n.ownerName) props.push(`owner: "${n.ownerName.replace(/"/g, '')}"`);
    if (n.slaMetric) props.push(`sla: "${n.slaMetric.replace(/"/g, '')}"`);
    return `${indent}${quotedName}${props.length > 0 ? ` [${props.join(', ')}]` : ''}`;
  };

  const lines: string[] = [
    '// Synced from Calque Architect Canvas',
    'type cloud',
    `title ${boardTitle || 'System Architecture'}`,
    'direction right',
    'colorMode pastel',
    '',
  ];

  const assignedNodeIds = new Set<string>();

  for (const b of boundaries) {
    const bName = idToName.get(b.id) || 'Boundary';
    const quotedBoundary = needsQuotes(bName) ? `"${bName}"` : bName;
    const inside = nodes.filter((n) => {
      if (assignedNodeIds.has(n.id)) return false;
      const cx = n.x + n.width / 2;
      const cy = n.y + n.height / 2;
      return cx >= b.x && cx <= b.x + b.width && cy >= b.y && cy <= b.y + b.height;
    });
    lines.push(`${quotedBoundary} [color: ${normalizeSerializedColor(b.strokeColor, 'white')}] {`);
    for (const n of inside) {
      assignedNodeIds.add(n.id);
      lines.push(formatNodeLine(n, '  '));
    }
    lines.push('}', '');
  }

  for (const n of nodes) {
    if (!assignedNodeIds.has(n.id)) {
      lines.push(formatNodeLine(n));
    }
  }

  if (connectors.length > 0) {
    lines.push('');
    for (const c of connectors) {
      const from = c.startBinding?.elementId ? idToName.get(c.startBinding.elementId) : null;
      const to = c.endBinding?.elementId ? idToName.get(c.endBinding.elementId) : null;
      if (!from || !to) continue;
      const safeFrom = needsQuotes(from) ? `"${from}"` : from;
      const safeTo = needsQuotes(to) ? `"${to}"` : to;
      const op =
        c.strokeStyle === 'dashed'
          ? c.startArrowhead === 'arrow' && c.endArrowhead === 'arrow'
            ? '<-->'
            : '-->'
          : c.startArrowhead === 'arrow' && c.endArrowhead === 'arrow'
          ? '<>'
          : '>';
      const labelSuffix = c.text?.trim() ? `: ${c.text.trim()}` : '';
      lines.push(`${safeFrom} ${op} ${safeTo}${labelSuffix}`);
    }
  }

  return lines.join('\n').trim();
}

/**
 * 1-Click Hierarchical Layered Graph Auto-Arrange for ERD and System Architecture topologies.
 * Arranges standalone nodes & tables into topological dependency ranks with clean spacing and
 * preserves nested containment inside VPC/Swimlane zones while updating bound connector endpoints.
 */
export function hierarchicalAutoArrangeElements(
  elements: ExcalidrawElement[],
  direction: 'right' | 'down' = 'right'
): ExcalidrawElement[] {
  const activeNodes = elements.filter(
    (e) =>
      !e.isDeleted &&
      e.type !== 'arrow' &&
      e.type !== 'line' &&
      e.type !== 'freedraw' &&
      e.type !== 'text' &&
      e.type !== 'frame' &&
      e.shapeVariant !== 'vpc-boundary' &&
      e.shapeVariant !== 'swimlane' &&
      e.shapeVariant !== 'legend-card' &&
      e.shapeVariant !== 'status-badge' &&
      e.shapeVariant !== 'sla-pill'
  );
  if (activeNodes.length === 0) return elements;

  const nodeById = new Map(activeNodes.map((n) => [n.id, n]));
  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();
  for (const n of activeNodes) {
    inDegree.set(n.id, 0);
    adj.set(n.id, []);
  }

  for (const el of elements) {
    if (el.isDeleted || (el.type !== 'arrow' && el.type !== 'line')) continue;
    const s = el.startBinding?.elementId;
    const t = el.endBinding?.elementId;
    if (s && t && s !== t && nodeById.has(s) && nodeById.has(t)) {
      adj.get(s)!.push(t);
      inDegree.set(t, (inDegree.get(t) || 0) + 1);
    }
  }

  const rank = new Map<string, number>();
  const queue: string[] = [];
  for (const n of activeNodes) {
    if ((inDegree.get(n.id) || 0) === 0) {
      rank.set(n.id, 0);
      queue.push(n.id);
    }
  }
  const visited = new Set<string>();
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (visited.has(cur)) continue;
    visited.add(cur);
    const r = rank.get(cur) || 0;
    for (const nxt of adj.get(cur) || []) {
      rank.set(nxt, Math.max(rank.get(nxt) || 0, r + 1));
      if (!visited.has(nxt)) queue.push(nxt);
    }
  }
  for (const n of activeNodes) {
    if (!rank.has(n.id)) rank.set(n.id, 0);
  }

  const byRank = new Map<number, ExcalidrawElement[]>();
  for (const n of activeNodes) {
    const r = rank.get(n.id) || 0;
    if (!byRank.has(r)) byRank.set(r, []);
    byRank.get(r)!.push(n);
  }

  const H_GAP = 104;
  const V_GAP = 64;
  const originX = 120;
  const originY = 120;
  const maxRank = Math.max(0, ...Array.from(rank.values()));
  const newPos = new Map<string, { x: number; y: number }>();

  if (direction === 'right') {
    let cursorX = originX;
    for (let r = 0; r <= maxRank; r++) {
      const col = byRank.get(r) || [];
      col.sort((a, b) => a.y - b.y);
      let cursorY = originY;
      let maxW = 0;
      for (const n of col) {
        newPos.set(n.id, { x: Math.round(cursorX), y: Math.round(cursorY) });
        cursorY += n.height + V_GAP;
        maxW = Math.max(maxW, n.width);
      }
      if (col.length > 0) cursorX += maxW + H_GAP;
    }
  } else {
    let cursorY = originY;
    for (let r = 0; r <= maxRank; r++) {
      const row = byRank.get(r) || [];
      row.sort((a, b) => a.x - b.x);
      let cursorX = originX;
      let maxH = 0;
      for (const n of row) {
        newPos.set(n.id, { x: Math.round(cursorX), y: Math.round(cursorY) });
        cursorX += n.width + H_GAP;
        maxH = Math.max(maxH, n.height);
      }
      if (row.length > 0) cursorY += maxH + V_GAP;
    }
  }

  // First update node positions
  const movedNodes = elements.map((el) => {
    const p = newPos.get(el.id);
    if (!p) return el;
    return { ...el, x: p.x, y: p.y, version: el.version + 1 };
  });

  // Resize VPC / Swimlane boundaries to cleanly wrap their enclosed nodes
  const updatedById = new Map(movedNodes.map((e) => [e.id, e]));
  const origById = new Map(elements.map((e) => [e.id, e]));
  const withBoundaries = movedNodes.map((el) => {
    if (el.isDeleted || (el.shapeVariant !== 'vpc-boundary' && el.shapeVariant !== 'swimlane')) {
      return el;
    }
    const origB = origById.get(el.id)!;
    const insideChildren = activeNodes.filter((n) => {
      const cx = n.x + n.width / 2;
      const cy = n.y + n.height / 2;
      return cx >= origB.x && cx <= origB.x + origB.width && cy >= origB.y && cy <= origB.y + origB.height;
    });
    if (insideChildren.length === 0) return el;
    const movedChildren = insideChildren.map((c) => updatedById.get(c.id) || c);
    const minX = Math.min(...movedChildren.map((c) => c.x)) - 28;
    const minY = Math.min(...movedChildren.map((c) => c.y)) - 44;
    const maxX = Math.max(...movedChildren.map((c) => c.x + c.width)) + 28;
    const maxY = Math.max(...movedChildren.map((c) => c.y + c.height)) + 28;
    return {
      ...el,
      x: Math.round(minX),
      y: Math.round(minY),
      width: Math.round(maxX - minX),
      height: Math.round(maxY - minY),
      version: el.version + 1,
    };
  });

  // Update bound arrow coordinates cleanly
  const finalById = new Map(withBoundaries.map((e) => [e.id, e]));
  return withBoundaries.map((el) => {
    if (el.isDeleted || (el.type !== 'arrow' && el.type !== 'line')) return el;
    const fromEl = el.startBinding?.elementId ? finalById.get(el.startBinding.elementId) : undefined;
    const toEl = el.endBinding?.elementId ? finalById.get(el.endBinding.elementId) : undefined;
    if (!fromEl || !toEl) return el;
    const fromRows = fromEl.tableData?.rows?.slice(1) || [];
    const toRows = toEl.tableData?.rows?.slice(1) || [];
    const fromIdx = el.startBinding?.columnName
      ? fromRows.findIndex((r) => (r[0] || '').trim().toLowerCase() === el.startBinding!.columnName!.toLowerCase())
      : -1;
    const toIdx = el.endBinding?.columnName
      ? toRows.findIndex((r) => (r[0] || '').trim().toLowerCase() === el.endBinding!.columnName!.toLowerCase())
      : -1;
    const prefFromY =
      fromIdx >= 0 && fromRows.length > 0
        ? fromEl.y + 38 + (fromIdx + 0.5) * ((fromEl.height - 38) / fromRows.length)
        : undefined;
    const prefToY =
      toIdx >= 0 && toRows.length > 0
        ? toEl.y + 38 + (toIdx + 0.5) * ((toEl.height - 38) / toRows.length)
        : undefined;

    const anchor = computeBoxPortAnchor(fromEl, toEl, 4, prefFromY, prefToY);
    return {
      ...el,
      x: anchor.startX,
      y: anchor.startY,
      width: anchor.endX - anchor.startX,
      height: anchor.endY - anchor.startY,
      points: [
        { x: 0, y: 0 },
        { x: anchor.endX - anchor.startX, y: anchor.endY - anchor.startY },
      ],
      startBinding: { ...el.startBinding!, port: anchor.startPort },
      endBinding: { ...el.endBinding!, port: anchor.endPort },
      version: el.version + 1,
    };
  });
}
