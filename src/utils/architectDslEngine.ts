import {
  ArchitectureIconKey,
  ArchitectLayoutOverride,
  ArrowRouting,
  ExcalidrawElement,
} from '../types/excalidraw';

export type ArchitectDslDirection = 'right' | 'down' | 'left' | 'up';
export type ArchitectDslColorMode = 'pastel' | 'bold' | 'outline';
export type ArchitectDslConnectorStyle = 'elbow' | 'straight' | 'arc';

export interface ParsedDslNode {
  id: string;
  label: string;
  groupId: string | null;
  iconKey: ArchitectureIconKey;
  color: string;
  subtitle?: string;
  owner?: string;
  sla?: string;
  roleLayer?: string;
  link?: string;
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

export interface ParsedDslLegendItem {
  label: string;
  color?: string;
  connection?: string;
  icon?: string;
  shape?: string;
}

export interface ParsedArchitectDsl {
  title?: string;
  direction: ArchitectDslDirection;
  colorMode: ArchitectDslColorMode;
  connectorStyle: ArchitectDslConnectorStyle;
  nodes: ParsedDslNode[];
  groups: ParsedDslGroup[];
  connections: ParsedDslConnection[];
  legendPosition: string;
  legendItems: ParsedDslLegendItem[];
  errors: Array<{ line: number; message: string }>;
}

const NAMED_COLORS: Record<string, { stroke: string; pastel: string; bold: string }> = {
  blue: { stroke: '#2563eb', pastel: '#eff6ff', bold: '#1d4ed8' },
  indigo: { stroke: '#4f46e5', pastel: '#eef2ff', bold: '#4338ca' },
  violet: { stroke: '#7c3aed', pastel: '#f5f3ff', bold: '#6d28d9' },
  purple: { stroke: '#9333ea', pastel: '#faf5ff', bold: '#7e22ce' },
  emerald: { stroke: '#059669', pastel: '#ecfdf5', bold: '#047857' },
  green: { stroke: '#16a34a', pastel: '#f0fdf4', bold: '#15803d' },
  teal: { stroke: '#0d9488', pastel: '#f0fdfa', bold: '#0f766e' },
  amber: { stroke: '#d97706', pastel: '#fffbeb', bold: '#b45309' },
  orange: { stroke: '#ea580c', pastel: '#fff7ed', bold: '#c2410c' },
  red: { stroke: '#dc2626', pastel: '#fef2f2', bold: '#b91c1c' },
  rose: { stroke: '#e11d48', pastel: '#fff1f2', bold: '#be123c' },
  slate: { stroke: '#475569', pastel: '#f8fafc', bold: '#334155' },
  gray: { stroke: '#64748b', pastel: '#f8fafc', bold: '#475569' },
  cyan: { stroke: '#0891b2', pastel: '#ecfeff', bold: '#0e7490' },
};

const ICON_ALIAS_MAP: Record<string, ArchitectureIconKey> = {
  'aws-api-gateway': 'gateway',
  'gcp-api-gateway': 'gateway',
  'azure-api-management': 'gateway',
  gateway: 'gateway',
  'api-gateway': 'gateway',
  'aws-alb': 'balancer',
  'aws-elb': 'balancer',
  'load-balancer': 'balancer',
  balancer: 'balancer',
  cdn: 'cdn',
  cloudfront: 'cdn',
  'aws-cloudfront': 'cdn',
  'aws-ec2': 'service',
  'aws-ecs': 'service',
  'aws-eks': 'service',
  'gcp-gke': 'service',
  'gcp-cloud-run': 'service',
  k8s: 'service',
  kubernetes: 'service',
  docker: 'service',
  service: 'service',
  server: 'service',
  compute: 'service',
  'aws-lambda': 'lambda',
  'gcp-functions': 'lambda',
  lambda: 'lambda',
  serverless: 'lambda',
  'aws-rds': 'database',
  'aws-aurora': 'database',
  'aws-dynamodb': 'database',
  'gcp-cloud-sql': 'database',
  postgres: 'postgres',
  postgresql: 'postgres',
  mysql: 'database',
  database: 'database',
  db: 'database',
  'aws-elasticache': 'redis',
  redis: 'redis',
  cache: 'cache',
  'aws-sqs': 'queue',
  'aws-sns': 'queue',
  'aws-eventbridge': 'queue',
  kafka: 'queue',
  rabbitmq: 'queue',
  queue: 'queue',
  'aws-s3': 'storage',
  'gcp-storage': 'storage',
  s3: 'storage',
  storage: 'storage',
  bucket: 'storage',
  'aws-cognito': 'auth',
  auth0: 'auth',
  auth: 'auth',
  iam: 'auth',
  user: 'user',
  users: 'user',
  person: 'person',
  client: 'webapp',
  web: 'webapp',
  webapp: 'webapp',
  browser: 'browser',
  mobile: 'mobile',
  ai: 'ai',
  llm: 'ai',
  openai: 'ai',
  gemini: 'ai',
  analytics: 'analytics',
  cloud: 'cloud',
  vpc: 'cloud',
  external: 'external',
};

export const DEFAULT_ARCHITECT_DSL = `// Velum Architect — Diagram-as-Code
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
  fallbackKey = 'blue'
): { strokeColor: string; backgroundColor: string; textColor: string } {
  const key = (rawColor || fallbackKey).trim().toLowerCase().replace(/^["']|["']$/g, '');
  if (key.startsWith('#') && (key.length === 4 || key.length === 7)) {
    return {
      strokeColor: key,
      backgroundColor: colorMode === 'outline' ? '#ffffff' : colorMode === 'bold' ? key : `${key}18`,
      textColor: colorMode === 'bold' ? '#ffffff' : '#0f172a',
    };
  }
  const palette = NAMED_COLORS[key] || NAMED_COLORS[fallbackKey] || NAMED_COLORS.blue;
  if (colorMode === 'outline') {
    return {
      strokeColor: palette.stroke,
      backgroundColor: '#ffffff',
      textColor: '#0f172a',
    };
  }
  if (colorMode === 'bold') {
    return {
      strokeColor: palette.bold,
      backgroundColor: palette.bold,
      textColor: '#ffffff',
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

function findTopLevelConnectionOperator(
  line: string
): { left: string; operator: ParsedDslConnection['operator']; right: string } | null {
  let inQuote = false;
  let bracketDepth = 0;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"' && line[i - 1] !== '\\') {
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

    for (const op of CONNECTOR_OPS) {
      if (line.startsWith(op, i)) {
        // For single `-`, require surrounding whitespace so hyphenated identifiers like `web-01` stay intact
        if (op === '-') {
          const prev = line[i - 1] || '';
          const next = line[i + 1] || '';
          if (!/\s/.test(prev) || !/\s/.test(next)) continue;
        }
        const left = line.slice(0, i).trim();
        const right = line.slice(i + op.length).trim();
        if (left && right) {
          return { left, operator: op, right };
        }
      }
    }
  }
  return null;
}

export function parseArchitectDsl(source: string): ParsedArchitectDsl {
  const result: ParsedArchitectDsl = {
    direction: 'right',
    colorMode: 'pastel',
    connectorStyle: 'elbow',
    nodes: [],
    groups: [],
    connections: [],
    legendPosition: 'top-right',
    legendItems: [],
    errors: [],
  };

  const nodeMap = new Map<string, ParsedDslNode>();
  const groupMap = new Map<string, ParsedDslGroup>();
  const groupStack: string[] = [];
  let inLegend = false;

  const ensureNode = (rawName: string, props: Record<string, string> = {}, explicitGroup?: string | null) => {
    const id = unquote(rawName).trim();
    if (!id) return null;
    if (groupMap.has(id)) return id;
    const existing = nodeMap.get(id);
    if (existing) {
      if (props.label) existing.label = props.label;
      if (props.icon) existing.iconKey = resolveIconKey(props.icon);
      if (props.color) existing.color = props.color;
      if (props.subtitle) existing.subtitle = props.subtitle;
      if (props.owner) existing.owner = props.owner;
      if (props.sla) existing.sla = props.sla;
      if (props.role) existing.roleLayer = props.role;
      if (props.link) existing.link = props.link;
      return id;
    }
    const parentGroupId = explicitGroup !== undefined ? explicitGroup : groupStack[groupStack.length - 1] || null;
    const node: ParsedDslNode = {
      id,
      label: props.label || id,
      groupId: parentGroupId,
      iconKey: resolveIconKey(props.icon),
      color: props.color || 'blue',
      subtitle: props.subtitle,
      owner: props.owner,
      sla: props.sla,
      roleLayer: props.role,
      link: props.link,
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

  const lines = source.split(/\r?\n/);

  lines.forEach((rawLine, idx) => {
    const lineNum = idx + 1;
    const line = stripInlineComment(rawLine).trim();
    if (!line) return;

    if (line === '}') {
      if (inLegend) {
        inLegend = false;
      } else if (groupStack.length > 0) {
        groupStack.pop();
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

    // Legend block start
    const legendMatch = line.match(/^legend(?:\s*(\[.*\]))?\s*\{$/i);
    if (legendMatch) {
      inLegend = true;
      if (legendMatch[1]) {
        const lProps = parseBracketProperties(legendMatch[1]);
        if (lProps.position) result.legendPosition = lProps.position;
      }
      return;
    }

    // Top-level directives (when unquoted)
    if (!line.startsWith('"')) {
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
      const connStyleMatch = line.match(/^connectorStyle\s+(elbow|straight|arc)$/i);
      if (connStyleMatch) {
        result.connectorStyle = connStyleMatch[1].toLowerCase() as ArchitectDslConnectorStyle;
        return;
      }
      if (/^(styleMode|typeface|textSize|wrap)\s+/i.test(line)) {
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
        color: props.color || 'blue',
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
      return;
    }

    // Connection statement: `A > B, C: Label [color: orange]`
    // Split off optional `: Label [edgeProps]` only outside quotes/brackets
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

    const connParsed = findTopLevelConnectionOperator(mainExpr);
    if (connParsed) {
      const leftList = splitListRespectingQuotes(connParsed.left);
      const operator = connParsed.operator;
      const rightList = splitListRespectingQuotes(connParsed.right);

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
            label: edgeLabel,
            color: edgeProps.color,
            connectorStyle: (edgeProps.connectorStyle as ArchitectDslConnectorStyle) || undefined,
          });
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

  return result;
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

export interface CompiledDslResult {
  parsed: ParsedArchitectDsl;
  elements: ExcalidrawElement[];
  appliedOverrideCount: number;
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

  const NODE_W = 204;
  const NODE_H = 74;
  const H_GAP = 86;
  const V_GAP = 56;
  const GROUP_PAD_X = 28;
  const GROUP_PAD_TOP = 46;
  const GROUP_PAD_BOTTOM = 26;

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
      const x = isHorizontal
        ? originX + effectiveRank * (NODE_W + H_GAP)
        : originX + rowIdx * (NODE_W + H_GAP);
      const y = isHorizontal
        ? originY + rowIdx * (NODE_H + V_GAP)
        : originY + effectiveRank * (NODE_H + V_GAP);
      nodeBoxes.set(node.id, { x, y, width: NODE_W, height: NODE_H });
    });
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

  // Compute group bounds bottom-up (deepest groups first so parent groups wrap children cleanly)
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

  // 1. Emit groups (outermost first so z-order keeps children clickable on top)
  const outerToInnerGroups = [...parsed.groups].sort((a, b) => groupDepth(a) - groupDepth(b));
  for (const grp of outerToInnerGroups) {
    const box = groupBoxes.get(grp.id)!;
    const colors = resolveColorSpec(grp.color, 'pastel', 'blue');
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
      strokeWidth: 1.5,
      strokeStyle: 'dashed',
      roughness: 0,
      opacity: 100,
      fillOpacity: 42,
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

  // 2. Emit nodes
  for (const node of parsed.nodes) {
    const box = nodeBoxes.get(node.id)!;
    const colors = resolveColorSpec(node.color, parsed.colorMode, 'blue');
    const id = `dsl_node_${hashSeed(node.id)}`;
    entityElementId.set(node.id, id);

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
      strokeWidth: 1.75,
      strokeStyle: 'solid',
      roughness: 0,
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
      healthStatus: 'production',
      fontSize: 13.5,
      fontWeight: 'bold',
      fontFamily: 2,
      textAlign: 'left',
      verticalAlign: 'middle',
      textColor: colors.textColor,
      shadow: 'subtle',
    });
  }

  // 3. Emit bound connectors
  for (const conn of parsed.connections) {
    const fromId = entityElementId.get(conn.from);
    const toId = entityElementId.get(conn.to);
    const fromBox = nodeBoxes.get(conn.from) || groupBoxes.get(conn.from);
    const toBox = nodeBoxes.get(conn.to) || groupBoxes.get(conn.to);
    if (!fromId || !toId || !fromBox || !toBox) continue;

    const startX = Math.round(fromBox.x + fromBox.width / 2);
    const startY = Math.round(fromBox.y + fromBox.height / 2);
    const endX = Math.round(toBox.x + toBox.width / 2);
    const endY = Math.round(toBox.y + toBox.height / 2);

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
      x: startX,
      y: startY,
      width: endX - startX,
      height: endY - startY,
      angle: 0,
      strokeColor: edgeColors.strokeColor,
      backgroundColor: 'transparent',
      fillStyle: 'solid',
      strokeWidth: 1.75,
      strokeStyle: isDashed ? 'dashed' : 'solid',
      roughness: 0,
      opacity: 100,
      roundness: true,
      seed: hashSeed(id),
      version: 1,
      isDeleted: false,
      points: [
        { x: 0, y: 0 },
        { x: endX - startX, y: endY - startY },
      ],
      startBinding: { elementId: fromId, focus: 0, gap: 6 },
      endBinding: { elementId: toId, focus: 0, gap: 6 },
      startArrowhead: hasStartArrow ? 'arrow' : null,
      endArrowhead: hasEndArrow ? 'arrow' : null,
      arrowRouting: routing,
      text: conn.label,
      fontSize: 11.5,
      fontFamily: 3,
      textColor: edgeColors.strokeColor,
    });
  }

  // 4. Emit optional Legend card
  if (parsed.legendItems.length > 0) {
    const allRects = [...nodeBoxes.values(), ...groupBoxes.values()];
    const maxRight = allRects.length > 0 ? Math.max(...allRects.map((r) => r.x + r.width)) : originX + 500;
    const minTop = allRects.length > 0 ? Math.min(...allRects.map((r) => r.y)) : originY;
    const legendKey = 'legend:main';
    const manual = manualOverrides[legendKey];
    const legendW = manual?.width ?? 230;
    const legendH = manual?.height ?? Math.max(88, 44 + parsed.legendItems.length * 24);
    const legendX = manual?.x ?? Math.round(maxRight + 44);
    const legendY = manual?.y ?? Math.round(minTop);
    if (manual) appliedOverrideCount++;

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
      strokeColor: '#94a3b8',
      backgroundColor: '#f8fafc',
      fillStyle: 'solid',
      strokeWidth: 1.25,
      strokeStyle: 'solid',
      roughness: 0,
      opacity: 100,
      roundness: true,
      borderRadius: 10,
      seed: hashSeed(legendKey),
      version: 1,
      isDeleted: false,
      shapeVariant: 'legend-card',
      text: legendText,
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
    if (el.dslKey && el.type !== 'arrow') {
      autoByKey.set(el.dslKey, el);
    }
  }

  const next: Record<string, ArchitectLayoutOverride> = { ...existingOverrides };
  for (const el of liveElements) {
    if (!el.dslKey || el.isDeleted || el.type === 'arrow') continue;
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
 * Reverse-serializes native canvas elements into clean Velum Architecture DSL
 * so any existing canvas diagram can be edited as code immediately.
 */
export function serializeElementsToArchitectDsl(
  elements: ExcalidrawElement[],
  boardTitle?: string
): string {
  const active = elements.filter((e) => !e.isDeleted && !e.isHidden);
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

  const formatNodeLine = (n: ExcalidrawElement, indent = '') => {
    const name = idToName.get(n.id) || 'Service';
    const quotedName = /[:,\->]|^(title|direction|legend|colorMode|connectorStyle)\b/i.test(name)
      ? `"${name}"`
      : name;
    const props: string[] = [];
    if (n.iconKey) props.push(`icon: ${n.iconKey}`);
    if (n.strokeColor && n.strokeColor.startsWith('#')) props.push(`color: ${n.strokeColor}`);
    if (n.subtitle) props.push(`subtitle: "${n.subtitle.replace(/"/g, '')}"`);
    if (n.ownerName) props.push(`owner: "${n.ownerName.replace(/"/g, '')}"`);
    if (n.slaMetric) props.push(`sla: "${n.slaMetric.replace(/"/g, '')}"`);
    return `${indent}${quotedName}${props.length > 0 ? ` [${props.join(', ')}]` : ''}`;
  };

  const lines: string[] = [
    '// Synced from Velum Architect Canvas',
    `title ${boardTitle || 'System Architecture'}`,
    'direction right',
    'colorMode pastel',
    '',
  ];

  const assignedNodeIds = new Set<string>();

  for (const b of boundaries) {
    const bName = idToName.get(b.id) || 'Boundary';
    const inside = nodes.filter((n) => {
      if (assignedNodeIds.has(n.id)) return false;
      const cx = n.x + n.width / 2;
      const cy = n.y + n.height / 2;
      return cx >= b.x && cx <= b.x + b.width && cy >= b.y && cy <= b.y + b.height;
    });
    lines.push(`${bName} [color: ${b.strokeColor || 'blue'}] {`);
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
      const op =
        c.strokeStyle === 'dashed'
          ? c.startArrowhead === 'arrow' && c.endArrowhead === 'arrow'
            ? '<-->'
            : '-->'
          : c.startArrowhead === 'arrow' && c.endArrowhead === 'arrow'
          ? '<>'
          : '>';
      const labelSuffix = c.text?.trim() ? `: ${c.text.trim()}` : '';
      lines.push(`${from} ${op} ${to}${labelSuffix}`);
    }
  }

  return lines.join('\n').trim();
}
