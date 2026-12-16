import { ExcalidrawElement } from '../types/excalidraw';
import { extractArchitectureModels } from './architectGovernanceEngine';
import { parseCsvLine } from './workshopProEngine';

export interface TelemetryDataRow {
  name: string;
  owner?: string;
  sla?: string;
  status?: 'healthy' | 'degraded' | 'staging' | 'production';
  technology?: string;
  latencyMs?: number;
  costMonthly?: number;
  raw: Record<string, string>;
}

export type ConditionalRuleId =
  | 'highlight-degraded'
  | 'highlight-high-latency'
  | 'highlight-high-cost'
  | 'highlight-tier1-sla';

export interface ConditionalFormatRule {
  id: ConditionalRuleId;
  label: string;
  description: string;
  enabled: boolean;
  strokeColor: string;
  backgroundColor: string;
  badgeText: string;
}

export const DEFAULT_CONDITIONAL_RULES: ConditionalFormatRule[] = [
  {
    id: 'highlight-degraded',
    label: 'Degraded Service Alert',
    description: 'Highlights nodes whose status is degraded in crimson.',
    enabled: true,
    strokeColor: '#dc2626',
    backgroundColor: '#fef2f2',
    badgeText: 'DEGRADED',
  },
  {
    id: 'highlight-high-latency',
    label: 'High Latency (> 200ms)',
    description: 'Flags services exceeding 200ms p99 latency in amber.',
    enabled: true,
    strokeColor: '#d97706',
    backgroundColor: '#fffbeb',
    badgeText: 'P99 > 200ms',
  },
  {
    id: 'highlight-high-cost',
    label: 'High Cloud Spend (> $2,500/mo)',
    description: 'Marks expensive infrastructure nodes in violet.',
    enabled: false,
    strokeColor: '#7c3aed',
    backgroundColor: '#f5f3ff',
    badgeText: 'HIGH COST',
  },
  {
    id: 'highlight-tier1-sla',
    label: 'Verified SLA (>= 99.95%)',
    description: 'Highlights production nodes meeting >= 99.95% SLA in emerald.',
    enabled: true,
    strokeColor: '#059669',
    backgroundColor: '#ecfdf5',
    badgeText: 'SLA OK',
  },
];

export const SAMPLE_TELEMETRY_CSV = `name,owner,sla,status,technology,latency_ms,cost_monthly
API Gateway,Edge Team,99.99%,production,Envoy + WAF,18,1420
Auth Service,Identity Team,99.98%,healthy,Go · OAuth2,34,980
Ledger Service,Core Payments,99.99%,production,Rust · gRPC,42,3150
PostgreSQL,Data Infra,99.95%,degraded,PostgreSQL 16 HA,265,4800
Redis Cache,Platform Team,99.99%,healthy,Redis 7 Cluster,4,890
Kafka Bus,Streaming Team,99.97%,staging,MSK Multi-AZ,112,2100`;

function normalizeKey(input: string): string {
  return input.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function normalizeStatus(raw?: string): TelemetryDataRow['status'] {
  if (!raw) return undefined;
  const v = raw.trim().toLowerCase();
  if (v === 'degraded' || v === 'down' || v === 'incident' || v === 'error' || v === 'critical') {
    return 'degraded';
  }
  if (v === 'staging' || v === 'canary' || v === 'beta') return 'staging';
  if (v === 'healthy' || v === 'ok' || v === 'up') return 'healthy';
  if (v === 'production' || v === 'prod' || v === 'live') return 'production';
  return undefined;
}

function parseNumericMetric(raw?: string): number | undefined {
  if (!raw) return undefined;
  const cleaned = raw.replace(/[^0-9.-]/g, '');
  if (!cleaned) return undefined;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : undefined;
}

function parseSlaPercent(sla?: string): number | null {
  if (!sla) return null;
  const m = sla.match(/(\d+(?:\.\d+)?)\s*%/);
  if (!m) return null;
  const val = Number(m[1]);
  return Number.isFinite(val) ? val : null;
}

/**
 * Parses CSV or JSON telemetry/inventory payloads into structured rows for Live Data Linking.
 */
export function parseTelemetryDataInput(input: string): TelemetryDataRow[] {
  const trimmed = input.trim();
  if (!trimmed) return [];

  const rows: TelemetryDataRow[] = [];

  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    const parsed = JSON.parse(trimmed) as unknown;
    const arr = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === 'object' && Array.isArray((parsed as { services?: unknown[] }).services)
      ? (parsed as { services: unknown[] }).services
      : [parsed];

    for (const item of arr) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const raw: Record<string, string> = {};
      for (const [k, v] of Object.entries(rec)) {
        if (v !== null && v !== undefined) raw[k] = String(v);
      }
      const getField = (...keys: string[]): string | undefined => {
        for (const k of keys) {
          const found = Object.entries(raw).find(([rk]) => normalizeKey(rk) === normalizeKey(k));
          if (found && found[1].trim()) return found[1].trim();
        }
        return undefined;
      };
      const name = getField('name', 'service', 'node', 'component', 'id', 'title');
      if (!name) continue;
      rows.push({
        name,
        owner: getField('owner', 'team', 'ownerName'),
        sla: getField('sla', 'slaMetric', 'availability', 'uptime'),
        status: normalizeStatus(getField('status', 'health', 'healthStatus', 'state')),
        technology: getField('technology', 'tech', 'stack', 'runtime', 'subtitle'),
        latencyMs: parseNumericMetric(getField('latency_ms', 'latencyMs', 'p99', 'p99_ms', 'latency')),
        costMonthly: parseNumericMetric(getField('cost_monthly', 'costMonthly', 'cost', 'monthly_cost', 'spend')),
        raw,
      });
    }
    return rows;
  }

  // CSV parsing
  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];
  const headers = parseCsvLine(lines[0]).map((h) => h.trim());
  const normalizedHeaders = headers.map((h) => normalizeKey(h));

  const findColIdx = (...aliases: string[]): number => {
    for (const a of aliases) {
      const idx = normalizedHeaders.indexOf(normalizeKey(a));
      if (idx !== -1) return idx;
    }
    return -1;
  };

  const nameIdx = findColIdx('name', 'service', 'node', 'component', 'title', 'id');
  if (nameIdx === -1) return [];

  const ownerIdx = findColIdx('owner', 'team', 'ownerName');
  const slaIdx = findColIdx('sla', 'slaMetric', 'availability', 'uptime');
  const statusIdx = findColIdx('status', 'health', 'healthStatus', 'state');
  const techIdx = findColIdx('technology', 'tech', 'stack', 'runtime', 'subtitle');
  const latencyIdx = findColIdx('latency_ms', 'latencyMs', 'p99', 'p99_ms', 'latency');
  const costIdx = findColIdx('cost_monthly', 'costMonthly', 'cost', 'monthly_cost', 'spend');

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const name = cols[nameIdx]?.trim();
    if (!name) continue;
    const raw: Record<string, string> = {};
    headers.forEach((h, idx) => {
      if (h && cols[idx] !== undefined) raw[h] = cols[idx].trim();
    });
    rows.push({
      name,
      owner: ownerIdx >= 0 ? cols[ownerIdx]?.trim() || undefined : undefined,
      sla: slaIdx >= 0 ? cols[slaIdx]?.trim() || undefined : undefined,
      status: statusIdx >= 0 ? normalizeStatus(cols[statusIdx]) : undefined,
      technology: techIdx >= 0 ? cols[techIdx]?.trim() || undefined : undefined,
      latencyMs: latencyIdx >= 0 ? parseNumericMetric(cols[latencyIdx]) : undefined,
      costMonthly: costIdx >= 0 ? parseNumericMetric(cols[costIdx]) : undefined,
      raw,
    });
  }

  return rows;
}

function tokenizeLabel(input: string): string[] {
  return input
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((tok) => tok.length >= 2);
}

function matchRowToElement(el: ExcalidrawElement, rows: TelemetryDataRow[]): TelemetryDataRow | null {
  const elLabel = (el.text || el.name || '').split('\n')[0].trim();
  if (!elLabel) return null;
  const elNorm = normalizeKey(elLabel);
  if (!elNorm) return null;

  // 1. Exact normalized match
  const exact = rows.find((r) => normalizeKey(r.name) === elNorm);
  if (exact) return exact;

  // 2. Token-prefix / whole-word overlap (prevents "edge" matching inside "ledger")
  const elTokens = tokenizeLabel(elLabel);
  if (elTokens.length === 0) return null;

  const partial = rows.find((r) => {
    const rTokens = tokenizeLabel(r.name);
    if (rTokens.length === 0) return false;
    const rNorm = normalizeKey(r.name);
    if (rNorm.length >= 5 && elNorm.startsWith(rNorm)) return true;
    if (elNorm.length >= 5 && rNorm.startsWith(elNorm)) return true;
    const shared = rTokens.filter((rt) =>
      elTokens.some((et) => et === rt || (et.length >= 5 && rt.length >= 5 && (et.startsWith(rt) || rt.startsWith(et))))
    );
    return shared.length >= Math.min(2, Math.max(rTokens.length, elTokens.length)) ||
      (shared.length === 1 && shared[0].length >= 5 && (rTokens.length === 1 || elTokens.length === 1));
  });
  return partial || null;
}

export interface DataLinkApplyResult {
  elements: ExcalidrawElement[];
  matchedCount: number;
  formattedCount: number;
  matchedIds: string[];
  unmatchedRowNames: string[];
}

/**
 * Binds live CSV/JSON telemetry rows onto matching architecture canvas elements
 * and applies active Conditional Formatting rules (Lucidchart Data Linking parity).
 */
export function applyDataLinkAndFormatting(
  elements: ExcalidrawElement[],
  rows: TelemetryDataRow[],
  rules: ConditionalFormatRule[]
): DataLinkApplyResult {
  const matchedIds: string[] = [];
  const usedRowNames = new Set<string>();
  let formattedCount = 0;

  const activeRules = rules.filter((r) => r.enabled);
  const degradedRule = activeRules.find((r) => r.id === 'highlight-degraded');
  const latencyRule = activeRules.find((r) => r.id === 'highlight-high-latency');
  const costRule = activeRules.find((r) => r.id === 'highlight-high-cost');
  const slaRule = activeRules.find((r) => r.id === 'highlight-tier1-sla');

  const nextElements = elements.map((el) => {
    if (
      el.isDeleted ||
      el.isHidden ||
      el.type === 'arrow' ||
      el.type === 'line' ||
      el.type === 'freedraw' ||
      el.type === 'frame' ||
      el.shapeVariant === 'vpc-boundary' ||
      el.shapeVariant === 'swimlane' ||
      el.shapeVariant === 'legend-card'
    ) {
      return el;
    }

    const row = matchRowToElement(el, rows);
    if (!row) return el;

    matchedIds.push(el.id);
    usedRowNames.add(row.name);

    const metrics: Record<string, string | number> = {};
    if (row.latencyMs !== undefined) metrics.latencyMs = row.latencyMs;
    if (row.costMonthly !== undefined) metrics.costMonthly = row.costMonthly;
    if (row.sla) metrics.sla = row.sla;

    const slaParts: string[] = [];
    if (row.sla) slaParts.push(row.sla);
    if (row.latencyMs !== undefined) slaParts.push(`${row.latencyMs}ms`);
    if (row.costMonthly !== undefined) slaParts.push(`$${row.costMonthly.toLocaleString()}/mo`);

    const patched: ExcalidrawElement = {
      ...el,
      ownerName: row.owner || el.ownerName,
      slaMetric: slaParts.length > 0 ? slaParts.join(' · ') : el.slaMetric,
      healthStatus: row.status || el.healthStatus,
      subtitle: row.technology || el.subtitle,
      dataMetrics: { ...(el.dataMetrics || {}), ...metrics },
      version: el.version + 1,
    };

    // Priority order of conditional formatting rules: Degraded > High Latency > High Cost > SLA OK
    let matchedRule: ConditionalFormatRule | null = null;
    if (degradedRule && patched.healthStatus === 'degraded') {
      matchedRule = degradedRule;
    } else if (latencyRule && row.latencyMs !== undefined && row.latencyMs > 200) {
      matchedRule = latencyRule;
    } else if (costRule && row.costMonthly !== undefined && row.costMonthly > 2500) {
      matchedRule = costRule;
    } else if (slaRule) {
      const slaNum = parseSlaPercent(row.sla || patched.slaMetric);
      if (slaNum !== null && slaNum >= 99.95 && patched.healthStatus !== 'degraded') {
        matchedRule = slaRule;
      }
    }

    if (matchedRule) {
      formattedCount++;
      patched.strokeColor = matchedRule.strokeColor;
      patched.backgroundColor = matchedRule.backgroundColor;
      patched.statusTag = matchedRule.badgeText;
    }

    return patched;
  });

  const unmatchedRowNames = rows.filter((r) => !usedRowNames.has(r.name)).map((r) => r.name);

  return {
    elements: nextElements,
    matchedCount: matchedIds.length,
    formattedCount,
    matchedIds,
    unmatchedRowNames,
  };
}

function escapeCsvCell(val: string | number): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * Exports the live Architecture Service Registry / Bill of Materials as clean CSV.
 */
export function exportArchitectureModelsToCsv(elements: ExcalidrawElement[]): string {
  const models = extractArchitectureModels(elements);
  const header = ['Name', 'Kind', 'Criticality', 'Status', 'Technology', 'Owner', 'SLA / Telemetry', 'Connections'];
  const lines = [header.join(',')];
  for (const m of models) {
    lines.push(
      [
        m.name,
        m.kind,
        m.criticality,
        m.status,
        m.technology,
        m.owner,
        m.slaMetric,
        m.connectionCount,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return lines.join('\n');
}

/**
 * Exports the live Architecture Service Registry as structured JSON.
 */
export function exportArchitectureModelsToJson(elements: ExcalidrawElement[], boardTitle: string): string {
  const models = extractArchitectureModels(elements);
  return JSON.stringify(
    {
      schema: 'velum.architecture.registry.v1',
      boardTitle,
      exportedAt: new Date().toISOString(),
      totalAssets: models.length,
      assets: models,
    },
    null,
    2
  );
}
