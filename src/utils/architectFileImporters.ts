export type DetectedInfraFormat =
  | 'docker-compose'
  | 'terraform'
  | 'kubernetes'
  | 'sql-ddl'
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

export function importInfraFileToDsl(filename: string, content: string): InfraImportResult {
  const format = detectInfraFileFormat(filename, content);
  if (format === 'docker-compose') return parseDockerComposeToDsl(content, filename);
  if (format === 'terraform') return parseTerraformToDsl(content, filename);
  if (format === 'kubernetes') return parseKubernetesToDsl(content, filename);
  if (format === 'dsl') {
    return {
      format: 'dsl',
      dslCode: content,
      summary: `Loaded Velum Architecture DSL from ${filename}`,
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
