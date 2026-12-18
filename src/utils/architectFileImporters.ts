export type DetectedInfraFormat =
  | 'docker-compose'
  | 'terraform'
  | 'kubernetes'
  | 'openapi'
  | 'sql-ddl'
  | 'prisma'
  | 'eraserdiagram'
  | 'mermaid'
  | 'dsl'
  | 'unknown';

export interface InfraImportResult {
  format: DetectedInfraFormat;
  dslCode: string;
  summary: string;
  nodeCount: number;
  connectionCount: number;
}

export function detectInfraFileFormat(filename: string, content: string): DetectedInfraFormat {
  const lowerName = filename.toLowerCase();
  const trimmed = content.trim();

  if (
    lowerName.includes('openapi') ||
    lowerName.includes('swagger') ||
    /^\s*openapi\s*:\s*["']?3\./m.test(trimmed) ||
    /^\s*swagger\s*:\s*["']?2\./m.test(trimmed) ||
    /"openapi"\s*:\s*"3\./.test(trimmed) ||
    /"swagger"\s*:\s*"2\./.test(trimmed)
  ) {
    return 'openapi';
  }
  if (
    lowerName.endsWith('.prisma') ||
    (/^\s*model\s+[A-Za-z0-9_]+\s*\{/m.test(trimmed) &&
      (/^\s*datasource\s+\w+/m.test(trimmed) || /@id\b|@relation\b/.test(trimmed)))
  ) {
    return 'prisma';
  }
  if (lowerName.endsWith('.tf') || lowerName.endsWith('.hcl') || /\bresource\s+"[^"]+"\s+"[^"]+"/i.test(trimmed)) {
    return 'terraform';
  }
  if (lowerName.endsWith('.sql') || /\bCREATE\s+TABLE\b/i.test(trimmed)) {
    return 'sql-ddl';
  }
  if (
    lowerName.endsWith('.mmd') ||
    lowerName.endsWith('.mermaid') ||
    /^(flowchart|graph|sequenceDiagram|erDiagram)\b/m.test(trimmed)
  ) {
    return 'mermaid';
  }
  if (
    (lowerName.includes('compose') || /^\s*services\s*:/m.test(trimmed)) &&
    !/^\s*apiVersion\s*:/m.test(trimmed)
  ) {
    return 'docker-compose';
  }
  if (/^\s*apiVersion\s*:/m.test(trimmed) && /^\s*kind\s*:/m.test(trimmed)) {
    return 'kubernetes';
  }
  if (lowerName.endsWith('.eraserdiagram') || lowerName.endsWith('.eraser')) {
    return 'eraserdiagram';
  }
  if (/\bdirection\s+(right|down|left|up)\b/i.test(trimmed) || /\[icon:/i.test(trimmed)) {
    return 'dsl';
  }
  return 'unknown';
}

function guessIconAndColor(name: string, hint = ''): { icon: string; color: string } {
  const combined = `${name} ${hint}`.toLowerCase();
  if (/postgres|mysql|mongo|rds|aurora|dynamo|sql|db|database/.test(combined)) {
    return { icon: 'postgres', color: 'emerald' };
  }
  if (/redis|memcache|elasticache|cache/.test(combined)) {
    return { icon: 'redis', color: 'rose' };
  }
  if (/kafka|rabbit|nats|sqs|sns|queue|broker|pubsub/.test(combined)) {
    return { icon: 'kafka', color: 'orange' };
  }
  if (/nginx|envoy|traefik|ingress|gateway|alb|elb|cloudfront|cdn/.test(combined)) {
    return { icon: 'gateway', color: 'indigo' };
  }
  if (/s3|minio|bucket|storage|blob/.test(combined)) {
    return { icon: 'storage', color: 'amber' };
  }
  if (/lambda|function|worker|cron/.test(combined)) {
    return { icon: 'lambda', color: 'violet' };
  }
  if (/auth|keycloak|cognito|oauth|iam/.test(combined)) {
    return { icon: 'auth', color: 'violet' };
  }
  if (/web|frontend|ui|next|react|vite|app/.test(combined)) {
    return { icon: 'webapp', color: 'slate' };
  }
  return { icon: 'service', color: 'blue' };
}

export function parseDockerComposeToDsl(content: string, filename = 'docker-compose.yml'): InfraImportResult {
  const lines = content.split(/\r?\n/);
  let inServices = false;
  let servicesIndent = -1;
  let currentService: string | null = null;
  let currentServiceIndent = -1;
  let inDependsOn = false;

  const services = new Map<string, { image?: string; ports: string[]; dependsOn: string[] }>();

  for (const rawLine of lines) {
    const stripped = rawLine.replace(/#.*$/, '');
    if (!stripped.trim()) continue;
    const indent = rawLine.search(/\S/);
    const trimmed = stripped.trim();

    if (/^services\s*:\s*$/.test(trimmed)) {
      inServices = true;
      servicesIndent = indent;
      currentService = null;
      inDependsOn = false;
      continue;
    }

    if (inServices && indent <= servicesIndent && !trimmed.startsWith('-')) {
      inServices = false;
      currentService = null;
      continue;
    }

    if (!inServices) continue;

    if (currentService === null || (currentServiceIndent !== -1 && indent === currentServiceIndent && trimmed.endsWith(':'))) {
      const svcMatch = trimmed.match(/^([a-zA-Z0-9._-]+)\s*:\s*$/);
      if (svcMatch) {
        currentService = svcMatch[1];
        currentServiceIndent = indent;
        inDependsOn = false;
        if (!services.has(currentService)) {
          services.set(currentService, { ports: [], dependsOn: [] });
        }
        continue;
      }
    }

    if (!currentService) continue;
    const svc = services.get(currentService)!;

    if (/^image\s*:/.test(trimmed)) {
      inDependsOn = false;
      svc.image = trimmed.replace(/^image\s*:\s*/, '').replace(/^["']|["']$/g, '');
    } else if (/^depends_on\s*:/.test(trimmed)) {
      inDependsOn = true;
      const inline = trimmed.replace(/^depends_on\s*:\s*/, '').trim();
      if (inline.startsWith('[') && inline.endsWith(']')) {
        inline
          .slice(1, -1)
          .split(',')
          .map((s) => s.trim().replace(/^["']|["']$/g, ''))
          .filter(Boolean)
          .forEach((d) => svc.dependsOn.push(d));
        inDependsOn = false;
      }
    } else if (/^[a-zA-Z0-9_-]+\s*:/.test(trimmed) && !trimmed.startsWith('-')) {
      if (inDependsOn && indent > currentServiceIndent + 2) {
        const depKey = trimmed.split(':')[0].trim();
        if (depKey && depKey !== 'condition') svc.dependsOn.push(depKey);
      } else {
        inDependsOn = false;
      }
    } else if (inDependsOn && trimmed.startsWith('-')) {
      const dep = trimmed.replace(/^-\s*/, '').replace(/^["']|["']$/g, '').trim();
      if (dep) svc.dependsOn.push(dep);
    }
  }

  const dslLines = [
    `// Imported from ${filename}`,
    'title Docker Compose Stack',
    'direction right',
    'colorMode pastel',
    '',
    'Docker Network [color: blue] {',
  ];

  let connCount = 0;
  for (const [name, info] of services.entries()) {
    const { icon, color } = guessIconAndColor(name, info.image || '');
    const sub = info.image ? `, subtitle: "${info.image.replace(/"/g, '')}"` : '';
    dslLines.push(`  ${name} [icon: ${icon}, color: ${color}${sub}]`);
  }
  dslLines.push('}', '');

  for (const [name, info] of services.entries()) {
    for (const dep of info.dependsOn) {
      if (services.has(dep)) {
        dslLines.push(`${name} > ${dep}: depends_on`);
        connCount++;
      }
    }
  }

  return {
    format: 'docker-compose',
    dslCode: dslLines.join('\n').trim(),
    summary: `Parsed ${services.size} Docker services and ${connCount} dependencies from ${filename}`,
    nodeCount: services.size,
    connectionCount: connCount,
  };
}

export function parseTerraformToDsl(content: string, filename = 'main.tf'): InfraImportResult {
  const resourceRegex = /resource\s+"([^"]+)"\s+"([^"]+)"\s*\{([\s\S]*?)^\}/gm;
  const resources: Array<{ type: string; name: string; id: string; body: string }> = [];

  let m: RegExpExecArray | null;
  while ((m = resourceRegex.exec(content)) !== null) {
    resources.push({
      type: m[1],
      name: m[2],
      id: `${m[1]}.${m[2]}`,
      body: m[3],
    });
  }

  // Fallback for single-line / nested braces when multiline regex misses
  if (resources.length === 0) {
    const headerRegex = /resource\s+"([^"]+)"\s+"([^"]+)"\s*\{/g;
    let hm: RegExpExecArray | null;
    while ((hm = headerRegex.exec(content)) !== null) {
      const startIdx = hm.index + hm[0].length;
      const snippet = content.slice(startIdx, startIdx + 600);
      resources.push({
        type: hm[1],
        name: hm[2],
        id: `${hm[1]}.${hm[2]}`,
        body: snippet,
      });
    }
  }

  const vpcs = resources.filter((r) => /vpc|network/i.test(r.type));
  const nodes = resources.filter((r) => !/vpc|network|subnet_group|route_table|iam_policy/i.test(r.type));

  const dslLines = [
    `// Imported from Terraform (${filename})`,
    'title Terraform Cloud Topology',
    'direction right',
    'colorMode pastel',
    '',
  ];

  const groupLabel = vpcs[0]?.name || 'Cloud VPC';
  dslLines.push(`${groupLabel} [color: blue] {`);
  for (const r of nodes) {
    const { icon, color } = guessIconAndColor(r.name, r.type);
    dslLines.push(`  ${r.name} [icon: ${icon}, color: ${color}, subtitle: "${r.type}"]`);
  }
  dslLines.push('}', '');

  const seenEdges = new Set<string>();
  let connCount = 0;
  for (const r of nodes) {
    for (const target of nodes) {
      if (r.id === target.id) continue;
      if (r.body.includes(target.id) || r.body.includes(`${target.type}.${target.name}`)) {
        const key = `${r.name}>${target.name}`;
        if (!seenEdges.has(key)) {
          seenEdges.add(key);
          dslLines.push(`${r.name} > ${target.name}: ref`);
          connCount++;
        }
      }
    }
  }

  return {
    format: 'terraform',
    dslCode: dslLines.join('\n').trim(),
    summary: `Parsed ${nodes.length} Terraform resources and ${connCount} references from ${filename}`,
    nodeCount: nodes.length,
    connectionCount: connCount,
  };
}

export function parseKubernetesToDsl(content: string, filename = 'k8s.yaml'): InfraImportResult {
  const docs = content.split(/^---\s*$/m).map((d) => d.trim()).filter(Boolean);
  const resources: Array<{ kind: string; name: string; namespace: string; targetRef?: string }> = [];

  for (const doc of docs) {
    const kindMatch = doc.match(/^\s*kind\s*:\s*([A-Za-z0-9_-]+)/m);
    const nameMatch = doc.match(/metadata\s*:[\s\S]*?^\s+name\s*:\s*([A-Za-z0-9._-]+)/m);
    const nsMatch = doc.match(/metadata\s*:[\s\S]*?^\s+namespace\s*:\s*([A-Za-z0-9._-]+)/m);
    const svcBackendMatch = doc.match(/service\s*:\s*\n\s+name\s*:\s*([A-Za-z0-9._-]+)/m);
    const selectorAppMatch = doc.match(/selector\s*:\s*\n\s+app\s*:\s*([A-Za-z0-9._-]+)/m);

    if (kindMatch && nameMatch) {
      resources.push({
        kind: kindMatch[1],
        name: nameMatch[1],
        namespace: nsMatch?.[1] || 'default',
        targetRef: svcBackendMatch?.[1] || selectorAppMatch?.[1],
      });
    }
  }

  const namespaces = Array.from(new Set(resources.map((r) => r.namespace)));
  const dslLines = [
    `// Imported from Kubernetes (${filename})`,
    'title Kubernetes Cluster Topology',
    'direction right',
    'colorMode pastel',
    '',
  ];

  for (const ns of namespaces) {
    dslLines.push(`Namespace ${ns} [color: indigo] {`);
    for (const r of resources.filter((x) => x.namespace === ns)) {
      const { icon, color } = guessIconAndColor(r.name, r.kind);
      dslLines.push(`  ${r.name} [icon: ${icon}, color: ${color}, subtitle: "K8s ${r.kind}"]`);
    }
    dslLines.push('}', '');
  }

  let connCount = 0;
  for (const r of resources) {
    if (!r.targetRef) continue;
    const matchTarget = resources.find(
      (t) => t.name !== r.name && (t.name === r.targetRef || t.name.includes(r.targetRef!))
    );
    if (matchTarget) {
      dslLines.push(`${r.name} > ${matchTarget.name}: routes`);
      connCount++;
    }
  }

  return {
    format: 'kubernetes',
    dslCode: dslLines.join('\n').trim(),
    summary: `Parsed ${resources.length} Kubernetes manifests across ${namespaces.length} namespace(s)`,
    nodeCount: resources.length,
    connectionCount: connCount,
  };
}

export const SAMPLE_OPENAPI_SPEC = `openapi: 3.0.3
info:
  title: Payments & Ledger API
  version: 2.1.0
servers:
  - url: https://api.velum.dev/v2
components:
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
  schemas:
    PaymentIntent:
      type: object
    LedgerEntry:
      type: object
    WebhookEvent:
      type: object
paths:
  /payments:
    post:
      tags: [Payments]
    get:
      tags: [Payments]
  /payments/{id}/capture:
    post:
      tags: [Payments]
  /ledger/accounts:
    get:
      tags: [Ledger]
  /ledger/transfers:
    post:
      tags: [Ledger]
  /webhooks/deliveries:
    post:
      tags: [Webhooks]`;

function toDslNodeName(raw: string, fallback: string): string {
  const clean = raw
    .replace(/[^a-zA-Z0-9\s_-]/g, ' ')
    .trim()
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
  return clean || fallback;
}

/**
 * Parses OpenAPI 3.x / Swagger 2.x JSON or YAML specs into Calque Architecture DSL:
 * Maps API Gateway, Security/Auth provider, resource-grouped Endpoint Services, and Data Schemas.
 */
export function parseOpenApiToDsl(content: string, filename = 'openapi.yaml'): InfraImportResult {
  const trimmed = content.trim();
  let apiTitle = 'API Platform';
  let serverUrl = '';
  const serviceEndpoints = new Map<string, Set<string>>();
  const schemas: string[] = [];
  let hasAuth = false;

  if (trimmed.startsWith('{')) {
    try {
      const spec = JSON.parse(trimmed) as {
        info?: { title?: string; version?: string };
        servers?: Array<{ url?: string }>;
        paths?: Record<string, Record<string, { tags?: string[] }>>;
        components?: {
          schemas?: Record<string, unknown>;
          securitySchemes?: Record<string, unknown>;
        };
        definitions?: Record<string, unknown>;
        securityDefinitions?: Record<string, unknown>;
      };

      if (spec.info?.title) apiTitle = spec.info.title;
      if (spec.servers?.[0]?.url) serverUrl = spec.servers[0].url;
      hasAuth = Boolean(
        (spec.components?.securitySchemes && Object.keys(spec.components.securitySchemes).length > 0) ||
          (spec.securityDefinitions && Object.keys(spec.securityDefinitions).length > 0)
      );

      const schemaObj = spec.components?.schemas || spec.definitions || {};
      for (const sName of Object.keys(schemaObj).slice(0, 6)) {
        schemas.push(sName);
      }

      const paths = spec.paths || {};
      for (const [pathKey, methodsObj] of Object.entries(paths)) {
        if (!methodsObj || typeof methodsObj !== 'object') continue;
        const firstSeg = pathKey.split('/').filter((s) => s && !s.startsWith('{'))[0] || 'Core';
        for (const [method, op] of Object.entries(methodsObj)) {
          if (!/^(get|post|put|patch|delete)$/i.test(method)) continue;
          const groupTag = (op && Array.isArray(op.tags) && op.tags[0]) || firstSeg;
          const svcKey = toDslNodeName(groupTag, 'CoreService');
          if (!serviceEndpoints.has(svcKey)) serviceEndpoints.set(svcKey, new Set());
          serviceEndpoints.get(svcKey)!.add(`${method.toUpperCase()} ${pathKey}`);
        }
      }
    } catch {
      // Fall through to lightweight text parser below
    }
  } else {
    // Lightweight zero-dependency OpenAPI YAML extractor
    const lines = trimmed.split(/\r?\n/);
    const titleMatch = trimmed.match(/^\s+title\s*:\s*["']?([^"'\n]+)["']?/m);
    if (titleMatch) apiTitle = titleMatch[1].trim();
    const serverMatch = trimmed.match(/^\s*-?\s*url\s*:\s*["']?([^"'\n]+)["']?/m);
    if (serverMatch) serverUrl = serverMatch[1].trim();
    hasAuth = /securitySchemes\s*:|securityDefinitions\s*:|bearerAuth|oauth2/i.test(trimmed);

    let section: 'none' | 'paths' | 'schemas' = 'none';
    let currentPath = '';
    let currentMethod = '';
    let schemasIndent = -1;

    for (const rawLine of lines) {
      const noComment = rawLine.replace(/#.*$/, '');
      if (!noComment.trim()) continue;
      const indent = rawLine.search(/\S/);
      const t = noComment.trim();

      if (indent === 0 && /^paths\s*:/i.test(t)) {
        section = 'paths';
        currentPath = '';
        currentMethod = '';
        continue;
      }
      if (/^\s*schemas\s*:/i.test(noComment) || /^\s*definitions\s*:/i.test(noComment)) {
        section = 'schemas';
        schemasIndent = indent;
        continue;
      }
      if (indent === 0 && /^[a-zA-Z]/.test(t) && !/^paths\s*:/i.test(t)) {
        section = 'none';
        continue;
      }

      if (section === 'paths') {
        const pathMatch = t.match(/^["']?(\/[^"':\s]*)["']?\s*:/);
        if (pathMatch) {
          currentPath = pathMatch[1];
          currentMethod = '';
          continue;
        }
        const methodMatch = t.match(/^(get|post|put|patch|delete)\s*:/i);
        if (methodMatch && currentPath) {
          currentMethod = methodMatch[1].toUpperCase();
          const seg = currentPath.split('/').filter((s) => s && !s.startsWith('{'))[0] || 'Core';
          const svcKey = toDslNodeName(seg, 'CoreService');
          if (!serviceEndpoints.has(svcKey)) serviceEndpoints.set(svcKey, new Set());
          serviceEndpoints.get(svcKey)!.add(`${currentMethod} ${currentPath}`);
          continue;
        }
        const inlineTagMatch = t.match(/^tags\s*:\s*\[([^\]]+)\]/i);
        if (inlineTagMatch && currentPath && currentMethod) {
          const firstTag = inlineTagMatch[1].split(',')[0]?.replace(/["']/g, '').trim();
          if (firstTag) {
            const oldSeg = toDslNodeName(
              currentPath.split('/').filter((s) => s && !s.startsWith('{'))[0] || 'Core',
              'CoreService'
            );
            const newSvc = toDslNodeName(firstTag, oldSeg);
            if (newSvc !== oldSeg) {
              serviceEndpoints.get(oldSeg)?.delete(`${currentMethod} ${currentPath}`);
              if (serviceEndpoints.get(oldSeg)?.size === 0) serviceEndpoints.delete(oldSeg);
              if (!serviceEndpoints.has(newSvc)) serviceEndpoints.set(newSvc, new Set());
              serviceEndpoints.get(newSvc)!.add(`${currentMethod} ${currentPath}`);
            }
          }
        }
      } else if (section === 'schemas') {
        if (indent <= schemasIndent) {
          section = 'none';
          continue;
        }
        if (indent === schemasIndent + 2) {
          const schemaMatch = t.match(/^([A-Za-z0-9_-]+)\s*:/);
          if (schemaMatch && schemas.length < 6) {
            schemas.push(schemaMatch[1]);
          }
        }
      }
    }
  }

  const services = Array.from(serviceEndpoints.entries()).slice(0, 8);
  const dslLines: string[] = [
    `// Imported from OpenAPI (${filename})`,
    `title ${apiTitle}`,
    'direction right',
    'colorMode pastel',
    '',
    `Edge [color: indigo] {`,
    `  ClientApp [icon: webapp, color: slate, label: "API Consumer", subtitle: "Web / Mobile SDK"]`,
    `  APIGateway [icon: gateway, color: indigo, label: "${apiTitle.replace(/"/g, '')} Gateway", subtitle: "${(serverUrl || 'REST · OpenAPI 3').replace(/"/g, '')}"]`,
  ];

  if (hasAuth) {
    dslLines.push(
      `  AuthGuard [icon: auth, color: violet, label: "Security & Auth", subtitle: "Bearer / OAuth2"]`
    );
  }
  dslLines.push('}', '');

  dslLines.push(`APIServices [color: blue] {`);
  if (services.length === 0) {
    dslLines.push(`  CoreAPI [icon: service, color: blue, label: "Core API Service", subtitle: "REST Endpoints"]`);
  } else {
    for (const [svcId, eps] of services) {
      const { icon, color } = guessIconAndColor(svcId);
      const sampleEp = Array.from(eps).slice(0, 2).join(', ').replace(/"/g, '');
      dslLines.push(
        `  ${svcId} [icon: ${icon}, color: ${color}, label: "${svcId} Service", subtitle: "${eps.size} ep · ${sampleEp.slice(0, 32)}"]`
      );
    }
  }
  dslLines.push('}', '');

  if (schemas.length > 0) {
    dslLines.push(`DataModels [color: emerald] {`);
    dslLines.push(
      `  PrimaryDB [icon: postgres, color: emerald, label: "Schema Store", subtitle: "${schemas.slice(0, 4).join(', ')}"]`
    );
    dslLines.push('}', '');
  }

  let connCount = 0;
  dslLines.push(`ClientApp > APIGateway: HTTPS / JSON`);
  connCount++;
  if (hasAuth) {
    dslLines.push(`APIGateway > AuthGuard: Verify Token`);
    connCount++;
  }

  const targetServices = services.length > 0 ? services.map(([s]) => s) : ['CoreAPI'];
  for (const svcId of targetServices) {
    const epCount = serviceEndpoints.get(svcId)?.size || 1;
    dslLines.push(`APIGateway > ${svcId}: ${epCount} route${epCount === 1 ? '' : 's'}`);
    connCount++;
    if (schemas.length > 0) {
      dslLines.push(`${svcId} > PrimaryDB: Read/Write`);
      connCount++;
    }
  }

  const nodeCount = 2 + (hasAuth ? 1 : 0) + targetServices.length + (schemas.length > 0 ? 1 : 0);

  return {
    format: 'openapi',
    dslCode: dslLines.join('\n').trim(),
    summary: `Parsed OpenAPI "${apiTitle}": ${targetServices.length} service groups, ${schemas.length} schemas & ${connCount} flows`,
    nodeCount,
    connectionCount: connCount,
  };
}

export const SAMPLE_PRISMA_SCHEMA = `datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model Organization {
  id            String         @id @default(cuid())
  slug          String         @unique
  subscriptions Subscription[]
  members       Member[]
}

model Member {
  id     String       @id @default(cuid())
  email  String       @unique
  role   String
  orgId  String
  org    Organization @relation(fields: [orgId], references: [id])
}

model Subscription {
  id       String       @id @default(cuid())
  tier     String
  status   String
  orgId    String
  org      Organization @relation(fields: [orgId], references: [id])
  invoices Invoice[]
}

model Invoice {
  id             String       @id @default(cuid())
  amountCents    Int
  subscriptionId String
  subscription   Subscription @relation(fields: [subscriptionId], references: [id])
}`;

export function parsePrismaToDsl(content: string, filename = 'schema.prisma'): InfraImportResult {
  const providerMatch = content.match(/datasource\s+\w+\s*\{[\s\S]*?provider\s*=\s*["']([^"']+)["']/i);
  const dbProvider = (providerMatch?.[1] || 'postgresql').toLowerCase();
  const dbIcon = /postgres/i.test(dbProvider)
    ? 'postgres'
    : /mysql/i.test(dbProvider)
    ? 'mysql'
    : /mongo/i.test(dbProvider)
    ? 'mongodb'
    : 'database';

  const modelRegex = /^\s*model\s+([A-Za-z0-9_]+)\s*\{([\s\S]*?)^\s*\}/gm;
  const models: Array<{ name: string; fields: string[]; relations: string[] }> = [];
  const modelNames = new Set<string>();

  let m: RegExpExecArray | null;
  const rawModels: Array<{ name: string; body: string }> = [];
  while ((m = modelRegex.exec(content)) !== null) {
    rawModels.push({ name: m[1], body: m[2] });
    modelNames.add(m[1]);
  }

  for (const rm of rawModels) {
    const fields: string[] = [];
    const relations = new Set<string>();
    for (const line of rm.body.split(/\r?\n/)) {
      const clean = line.replace(/\/\/.*$/, '').trim();
      if (!clean || clean.startsWith('@@')) continue;
      const parts = clean.split(/\s+/);
      if (parts.length < 2) continue;
      const fieldName = parts[0];
      const fieldTypeRaw = parts[1].replace(/[\[\]?]/g, '');
      if (modelNames.has(fieldTypeRaw) && fieldTypeRaw !== rm.name) {
        relations.add(fieldTypeRaw);
      } else {
        fields.push(fieldName);
      }
    }
    models.push({ name: rm.name, fields, relations: Array.from(relations) });
  }

  const dslLines: string[] = [
    `// Imported from Prisma (${filename})`,
    `title Prisma Data Architecture (${dbProvider})`,
    'direction right',
    'colorMode pastel',
    '',
    'APILayer [color: indigo] {',
    `  PrismaClient [icon: service, color: indigo, label: "Prisma ORM Client", subtitle: "${models.length} typed models"]`,
    '}',
    '',
    `DatabaseLayer [color: emerald] {`,
    `  PrimaryDatabase [icon: ${dbIcon}, color: emerald, label: "${dbProvider.toUpperCase()} Cluster", subtitle: "Primary Store"]`,
  ];

  for (const mod of models) {
    const previewFields = mod.fields.slice(0, 3).join(', ') || 'id';
    dslLines.push(
      `  ${mod.name} [icon: database, color: emerald, label: "${mod.name}", subtitle: "${previewFields}"]`
    );
  }
  dslLines.push('}', '');

  let connCount = 0;
  dslLines.push('PrismaClient > PrimaryDatabase: Connection Pool');
  connCount++;

  const seenEdges = new Set<string>();
  for (const mod of models) {
    for (const rel of mod.relations) {
      const key = `${mod.name}>${rel}`;
      if (!seenEdges.has(key)) {
        seenEdges.add(key);
        dslLines.push(`${mod.name} > ${rel}: @relation`);
        connCount++;
      }
    }
  }
  if (models.length > 0 && seenEdges.size === 0) {
    for (const mod of models) {
      dslLines.push(`PrimaryDatabase > ${mod.name}: table`);
      connCount++;
    }
  }

  return {
    format: 'prisma',
    dslCode: dslLines.join('\n').trim(),
    summary: `Parsed Prisma schema (${dbProvider}): ${models.length} models and ${seenEdges.size} relations from ${filename}`,
    nodeCount: models.length + 2,
    connectionCount: connCount,
  };
}

export function parseSqlDdlToDsl(content: string, filename = 'schema.sql'): InfraImportResult {
  const tableRegex = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:["`\[]?[A-Za-z0-9_]+["`\]]?\.)?["`\[]?([A-Za-z0-9_]+)["`\]]?\s*\(([\s\S]*?)\)\s*;/gi;
  const tables: Array<{ name: string; cols: string[]; refs: string[] }> = [];
  let tm: RegExpExecArray | null;

  while ((tm = tableRegex.exec(content)) !== null) {
    const tableName = toDslNodeName(tm[1], tm[1]);
    const body = tm[2];
    const cols: string[] = [];
    const refs = new Set<string>();
    for (const rawLine of body.split(/,\s*\n|,(?![^()]*\))/)) {
      const line = rawLine.trim();
      if (!line) continue;
      const refMatches = line.matchAll(/\bREFERENCES\s+(?:["`\[]?[A-Za-z0-9_]+["`\]]?\.)?["`\[]?([A-Za-z0-9_]+)["`\]]?/gi);
      for (const rm of refMatches) {
        const target = toDslNodeName(rm[1], rm[1]);
        if (target !== tableName) refs.add(target);
      }
      if (/^(CONSTRAINT|PRIMARY\s+KEY|FOREIGN\s+KEY|UNIQUE|INDEX|KEY|CHECK)\b/i.test(line)) continue;
      const colMatch = line.match(/^["`\[]?([A-Za-z0-9_]+)["`\]]?\s+/);
      if (colMatch) cols.push(colMatch[1]);
    }
    tables.push({ name: tableName, cols, refs: Array.from(refs) });
  }

  const dslLines: string[] = [
    `// Imported from SQL DDL (${filename})`,
    'title Relational Database Architecture',
    'direction right',
    'colorMode pastel',
    '',
    'RelationalStore [color: emerald] {',
  ];
  for (const t of tables) {
    const colPreview = t.cols.slice(0, 3).join(', ') || 'id';
    dslLines.push(`  ${t.name} [icon: postgres, color: emerald, label: "${t.name}", subtitle: "${colPreview}"]`);
  }
  dslLines.push('}', '');

  let connCount = 0;
  const seen = new Set<string>();
  for (const t of tables) {
    for (const target of t.refs) {
      const key = `${t.name}>${target}`;
      if (!seen.has(key)) {
        seen.add(key);
        dslLines.push(`${t.name} > ${target}: FK`);
        connCount++;
      }
    }
  }

  return {
    format: 'sql-ddl',
    dslCode: dslLines.join('\n').trim(),
    summary: `Parsed SQL DDL: ${tables.length} tables and ${connCount} foreign keys from ${filename}`,
    nodeCount: tables.length,
    connectionCount: connCount,
  };
}

export function importInfraFileToDsl(filename: string, content: string): InfraImportResult {
  const format = detectInfraFileFormat(filename, content);
  if (format === 'prisma') return parsePrismaToDsl(content, filename);
  if (format === 'sql-ddl') return parseSqlDdlToDsl(content, filename);
  if (format === 'openapi') return parseOpenApiToDsl(content, filename);
  if (format === 'docker-compose') return parseDockerComposeToDsl(content, filename);
  if (format === 'terraform') return parseTerraformToDsl(content, filename);
  if (format === 'kubernetes') return parseKubernetesToDsl(content, filename);
  if (format === 'dsl' || format === 'eraserdiagram') {
    return {
      format,
      dslCode: content,
      summary: `Loaded ${format === 'eraserdiagram' ? 'Eraser diagram' : 'Calque Architecture DSL'} from ${filename}`,
      nodeCount: 0,
      connectionCount: 0,
    };
  }
  return {
    format,
    dslCode: '',
    summary: `Detected ${format} format for ${filename}`,
    nodeCount: 0,
    connectionCount: 0,
  };
}
