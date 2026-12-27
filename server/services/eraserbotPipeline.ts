import { renderDiagramToSvg } from '../../src/utils/dslFacade.ts';

export interface DiffFileEntry {
  filename: string;
  status: 'added' | 'modified' | 'removed' | 'renamed';
  addedLines: string[];
  removedLines: string[];
}

export interface ExtractedArchEntity {
  id: string;
  name: string;
  source: 'sql' | 'prisma' | 'terraform' | 'openapi' | 'route' | 'k8s' | 'compose';
  icon: string;
  change: 'added' | 'removed' | 'modified';
  file: string;
}

export interface EraserbotPipelineResult {
  repo: string;
  prNumber?: number;
  branch?: string;
  mode: 'live-github' | 'dry-run';
  filesAnalyzed: number;
  entities: ExtractedArchEntity[];
  dsl: string;
  svg: string;
  summaryMarkdown: string;
  gitCommit: { committed: boolean; reason?: string; path?: string; url?: string };
  warnings: string[];
}

function slugId(raw: string): string {
  const clean = raw
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
  return clean || 'Node';
}

export function parseUnifiedDiffFiles(diffText: string): DiffFileEntry[] {
  const entries: DiffFileEntry[] = [];
  let current: DiffFileEntry | null = null;

  for (const line of diffText.split(/\r?\n/)) {
    const diffHeader = line.match(/^diff --git a\/(.+?) b\/(.+)$/);
    if (diffHeader) {
      if (current) entries.push(current);
      current = {
        filename: diffHeader[2].trim(),
        status: 'modified',
        addedLines: [],
        removedLines: [],
      };
      continue;
    }
    const plusFile = line.match(/^\+\+\+\s+(?:b\/)?(.+)$/);
    if (plusFile && !current) {
      current = {
        filename: plusFile[1].trim(),
        status: 'modified',
        addedLines: [],
        removedLines: [],
      };
      continue;
    }
    if (!current) continue;
    if (line.startsWith('new file mode')) {
      current.status = 'added';
    } else if (line.startsWith('deleted file mode')) {
      current.status = 'removed';
    } else if (line.startsWith('+') && !line.startsWith('+++')) {
      current.addedLines.push(line.slice(1));
    } else if (line.startsWith('-') && !line.startsWith('---')) {
      current.removedLines.push(line.slice(1));
    }
  }
  if (current) entries.push(current);
  return entries;
}

function iconForTerraformType(tfType: string): string {
  const t = tfType.toLowerCase();
  if (t.includes('db') || t.includes('rds') || t.includes('sql') || t.includes('dynamo')) return 'database';
  if (t.includes('redis') || t.includes('cache') || t.includes('elasticache')) return 'redis';
  if (t.includes('s3') || t.includes('bucket') || t.includes('storage')) return 'aws-s3';
  if (t.includes('sqs') || t.includes('sns') || t.includes('pubsub') || t.includes('kafka')) return 'kafka';
  if (t.includes('lambda') || t.includes('function')) return 'aws-lambda';
  if (t.includes('vpc') || t.includes('subnet') || t.includes('security_group')) return 'shield';
  if (t.includes('lb') || t.includes('gateway') || t.includes('ingress')) return 'globe';
  return 'server';
}

function scanLinesForEntities(
  file: DiffFileEntry,
  lines: string[],
  change: 'added' | 'removed'
): ExtractedArchEntity[] {
  const out: ExtractedArchEntity[] = [];
  const lower = file.filename.toLowerCase();

  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('//') || line.startsWith('#') || line.startsWith('--')) continue;

    // SQL DDL
    if (lower.endsWith('.sql')) {
      const m = line.match(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?[`"']?([a-zA-Z0-9_.-]+)[`"']?/i);
      if (m) {
        out.push({ id: slugId(`tbl_${m[1]}`), name: m[1], source: 'sql', icon: 'database', change, file: file.filename });
      }
      continue;
    }

    // Prisma schema
    if (lower.endsWith('.prisma')) {
      const m = line.match(/^model\s+([A-Za-z0-9_]+)\s*\{?/);
      if (m) {
        out.push({ id: slugId(`mdl_${m[1]}`), name: m[1], source: 'prisma', icon: 'database', change, file: file.filename });
      }
      continue;
    }

    // Terraform HCL
    if (lower.endsWith('.tf')) {
      const m = line.match(/^resource\s+"([^"]+)"\s+"([^"]+)"/);
      if (m) {
        out.push({
          id: slugId(`${m[1]}_${m[2]}`),
          name: `${m[2]} (${m[1]})`,
          source: 'terraform',
          icon: iconForTerraformType(m[1]),
          change,
          file: file.filename,
        });
      }
      continue;
    }

    // OpenAPI paths
    if (lower.includes('openapi') || lower.includes('swagger')) {
      const m = line.match(/^["']?(\/[a-zA-Z0-9_/{}-]+)["']?\s*:/);
      if (m) {
        out.push({ id: slugId(`api_${m[1]}`), name: m[1], source: 'openapi', icon: 'globe', change, file: file.filename });
      }
      continue;
    }

    // Express / TS routes
    if (/\.(ts|js|mjs|cjs)$/.test(lower)) {
      const m = line.match(/\.(get|post|put|patch|delete)\(\s*['"`](\/api\/[^'"`]+)['"`]/i);
      if (m) {
        out.push({
          id: slugId(`rt_${m[1]}_${m[2]}`),
          name: `${m[1].toUpperCase()} ${m[2]}`,
          source: 'route',
          icon: 'server',
          change,
          file: file.filename,
        });
      }
      continue;
    }

    // Kubernetes / Docker Compose YAML
    if (lower.endsWith('.yaml') || lower.endsWith('.yml')) {
      const k8s = line.match(/^kind:\s*(Deployment|StatefulSet|Service|Ingress|CronJob)\b/i);
      if (k8s) {
        out.push({
          id: slugId(`k8s_${k8s[1]}_${out.length + 1}`),
          name: `K8s ${k8s[1]}`,
          source: 'k8s',
          icon: k8s[1].toLowerCase() === 'ingress' ? 'globe' : 'server',
          change,
          file: file.filename,
        });
      }
    }
  }
  return out;
}

export function extractArchitectureChanges(files: DiffFileEntry[]): ExtractedArchEntity[] {
  const byId = new Map<string, ExtractedArchEntity>();
  for (const file of files) {
    for (const e of scanLinesForEntities(file, file.removedLines, 'removed')) {
      byId.set(e.id, e);
    }
    for (const e of scanLinesForEntities(file, file.addedLines, 'added')) {
      const prev = byId.get(e.id);
      if (prev && prev.change === 'removed') {
        byId.set(e.id, { ...e, change: 'modified' });
      } else {
        byId.set(e.id, e);
      }
    }
  }
  return Array.from(byId.values()).slice(0, 60);
}

export function synthesizeDslFromChanges(entities: ExtractedArchEntity[], title = 'Eraserbot Architecture Sync'): string {
  const active = entities.filter((e) => e.change !== 'removed');
  if (active.length === 0) {
    return `title ${title}\ndirection right\nRepo [icon: github, color: white] > Monitor [icon: server, color: white]`;
  }
  const lines = [`title ${title}`, 'direction right'];
  const groups = new Map<string, ExtractedArchEntity[]>();
  for (const e of active) {
    const key =
      e.source === 'sql' || e.source === 'prisma'
        ? 'DataLayer'
        : e.source === 'terraform' || e.source === 'k8s'
        ? 'Infrastructure'
        : 'ApiLayer';
    const arr = groups.get(key) || [];
    arr.push(e);
    groups.set(key, arr);
  }
  for (const [groupName, items] of groups.entries()) {
    lines.push(`${groupName} [color: white] {`);
    for (const item of items) {
      const cleanLabel = item.name.replace(/["\[\]]/g, '').slice(0, 36);
      lines.push(`  ${item.id} [label: "${cleanLabel}", icon: ${item.icon}, color: white]`);
    }
    lines.push('}');
  }
  const apiNodes = groups.get('ApiLayer') || [];
  const infraNodes = groups.get('Infrastructure') || [];
  const dataNodes = groups.get('DataLayer') || [];
  if (apiNodes[0] && dataNodes[0]) {
    lines.push(`${apiNodes[0].id} > ${dataNodes[0].id}: queries`);
  }
  if (apiNodes[0] && infraNodes[0]) {
    lines.push(`${apiNodes[0].id} > ${infraNodes[0].id}: deploys`);
  }
  if (infraNodes[0] && dataNodes[0]) {
    lines.push(`${infraNodes[0].id} > ${dataNodes[0].id}: persists`);
  }
  return lines.join('\n');
}

export async function fetchGitHubPrFiles(
  repo: string,
  prNumber: number,
  token: string,
  fetchImpl: typeof fetch = fetch
): Promise<{ ok: true; files: DiffFileEntry[] } | { ok: false; error: string }> {
  try {
    const res = await fetchImpl(`https://api.github.com/repos/${repo}/pulls/${prNumber}/files?per_page=100`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'Calque-Schema-Bot',
      },
    });
    if (!res.ok) return { ok: false, error: `GitHub PR files fetch failed (HTTP ${res.status})` };
    const data = (await res.json()) as Array<{ filename?: string; status?: string; patch?: string }>;
    const files: DiffFileEntry[] = data.map((f) => {
      const patch = typeof f.patch === 'string' ? f.patch : '';
      const addedLines: string[] = [];
      const removedLines: string[] = [];
      for (const line of patch.split(/\r?\n/)) {
        if (line.startsWith('+') && !line.startsWith('+++')) addedLines.push(line.slice(1));
        else if (line.startsWith('-') && !line.startsWith('---')) removedLines.push(line.slice(1));
      }
      const status =
        f.status === 'added' || f.status === 'removed' || f.status === 'renamed' ? f.status : 'modified';
      return { filename: String(f.filename || 'unknown'), status, addedLines, removedLines };
    });
    return { ok: true, files };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error fetching PR files' };
  }
}

export async function commitDiagramToGitHubBranch(
  repo: string,
  branch: string,
  filePath: string,
  content: string,
  message: string,
  token: string,
  fetchImpl: typeof fetch = fetch
): Promise<{ committed: boolean; reason?: string; path?: string; url?: string }> {
  try {
    let sha: string | undefined;
    const getRes = await fetchImpl(
      `https://api.github.com/repos/${repo}/contents/${filePath}?ref=${encodeURIComponent(branch)}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
          'User-Agent': 'Calque-Schema-Bot',
        },
      }
    );
    if (getRes.ok) {
      const existing = (await getRes.json()) as { sha?: string };
      sha = existing.sha;
    }
    const putRes = await fetchImpl(`https://api.github.com/repos/${repo}/contents/${filePath}`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
        'User-Agent': 'Calque-Schema-Bot',
      },
      body: JSON.stringify({
        message,
        branch,
        content: Buffer.from(content, 'utf8').toString('base64'),
        ...(sha ? { sha } : {}),
      }),
    });
    if (!putRes.ok) {
      return { committed: false, reason: `GitHub Contents API returned HTTP ${putRes.status}`, path: filePath };
    }
    const json = (await putRes.json().catch(() => ({}))) as { content?: { html_url?: string } };
    return { committed: true, path: filePath, url: json.content?.html_url };
  } catch (err) {
    return { committed: false, reason: err instanceof Error ? err.message : 'Network error committing to Git', path: filePath };
  }
}

export function buildEraserbotSummaryMarkdown(
  repo: string,
  entities: ExtractedArchEntity[],
  prNumber?: number
): string {
  const added = entities.filter((e) => e.change === 'added');
  const modified = entities.filter((e) => e.change === 'modified');
  const removed = entities.filter((e) => e.change === 'removed');
  const heading = prNumber ? `### Calque Schema Bot — PR #${prNumber} (\`${repo}\`)` : `### Calque Schema Bot — Architecture Diff (\`${repo}\`)`;
  const lines = [
    heading,
    '',
    `Detected **${added.length} added**, **${modified.length} modified**, and **${removed.length} removed** architecture component(s).`,
  ];
  if (added.length > 0) {
    lines.push('', '**Added**', ...added.slice(0, 15).map((e) => `- \`[${e.source}]\` **${e.name}** (\`${e.file}\`)`));
  }
  if (modified.length > 0) {
    lines.push('', '**Modified**', ...modified.slice(0, 15).map((e) => `- \`[${e.source}]\` **${e.name}** (\`${e.file}\`)`));
  }
  if (removed.length > 0) {
    lines.push('', '**Removed**', ...removed.slice(0, 15).map((e) => `- \`[${e.source}]\` ~~${e.name}~~ (\`${e.file}\`)`));
  }
  return lines.join('\n');
}

export async function runEraserbotPipeline(options: {
  repo: string;
  prNumber?: number;
  branch?: string;
  title?: string;
  unifiedDiff?: string;
  changedFiles?: string[];
  saveToGit?: boolean;
  outputPath?: string;
  githubToken?: string;
  fetchImpl?: typeof fetch;
}): Promise<EraserbotPipelineResult> {
  const warnings: string[] = [];
  let mode: 'live-github' | 'dry-run' = 'dry-run';
  let files: DiffFileEntry[] = [];

  if (options.unifiedDiff && options.unifiedDiff.trim()) {
    files = parseUnifiedDiffFiles(options.unifiedDiff);
  } else if (options.prNumber && options.githubToken) {
    const fetched = await fetchGitHubPrFiles(
      options.repo,
      options.prNumber,
      options.githubToken,
      options.fetchImpl
    );
    if (fetched.ok) {
      files = fetched.files;
      mode = 'live-github';
    } else {
      warnings.push(fetched.error);
    }
  } else if (Array.isArray(options.changedFiles) && options.changedFiles.length > 0) {
    files = options.changedFiles.map((f) => ({
      filename: f,
      status: 'modified',
      addedLines: [],
      removedLines: [],
    }));
    warnings.push('No unified diff supplied — file names only analyzed (dry-run).');
  } else {
    warnings.push('No unifiedDiff provided and GITHUB_APP_TOKEN not configured (dry-run).');
  }

  const entities = extractArchitectureChanges(files);
  const dsl = synthesizeDslFromChanges(entities, options.title || options.repo);
  const svg = renderDiagramToSvg('cloud-architecture-diagram', {
    code: dsl,
    theme: 'light',
    background: true,
  });
  const summaryMarkdown = buildEraserbotSummaryMarkdown(options.repo, entities, options.prNumber);

  let gitCommit: EraserbotPipelineResult['gitCommit'] = {
    committed: false,
    reason: options.saveToGit ? 'Dry-run or missing GITHUB_APP_TOKEN / branch' : 'saveToGit disabled',
  };
  if (options.saveToGit && options.githubToken && options.branch) {
    const outPath = (options.outputPath || 'docs/architecture/schema-diagram.svg').replace(/^\/+/, '');
    gitCommit = await commitDiagramToGitHubBranch(
      options.repo,
      options.branch,
      outPath,
      svg,
      `chore(schema): update architecture diagram (${entities.length} changes)`,
      options.githubToken,
      options.fetchImpl
    );
  }

  return {
    repo: options.repo,
    prNumber: options.prNumber,
    branch: options.branch,
    mode,
    filesAnalyzed: files.length,
    entities,
    dsl,
    svg,
    summaryMarkdown,
    gitCommit,
    warnings,
  };
}
