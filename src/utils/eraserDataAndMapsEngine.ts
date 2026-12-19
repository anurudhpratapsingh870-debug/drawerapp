/**
 * Phase 6 Engine — Data Sources (AES-256-GCM credential encryption, 9 connectors,
 * VMware/CSV parser with duplicate UUID & secret stripping), Models (BFS subgraph),
 * and Maps (views tree, record binding, cross-view filter carry-over, flow playback).
 */

import crypto from 'node:crypto';
import { PLAN_LIMITS, type PlanTier } from './eraserPhase1Core.ts';

export const DATA_SOURCE_PROVIDERS = [
  'aws',
  'azure',
  'gcp',
  'servicenow',
  'vmware',
  'cisco',
  'ardoq',
  'orbusinfinity',
  'file_upload',
] as const;

export type DataSourceProvider = (typeof DATA_SOURCE_PROVIDERS)[number];

export interface EncryptedEnvelope {
  alg: 'aes-256-gcm';
  iv: string;
  tag: string;
  ciphertext: string;
}

function deriveKey(rawSecret: string): Buffer {
  return crypto.createHash('sha256').update(rawSecret).digest();
}

export function encryptCredentialSecret(plaintext: string, rawSecret: string): EncryptedEnvelope {
  const key = deriveKey(rawSecret);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ct = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    alg: 'aes-256-gcm',
    iv: iv.toString('base64url'),
    tag: tag.toString('base64url'),
    ciphertext: ct.toString('base64url'),
  };
}

export function decryptCredentialSecret(envelope: EncryptedEnvelope, rawSecret: string): string {
  const key = deriveKey(rawSecret);
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    key,
    Buffer.from(envelope.iv, 'base64url')
  );
  decipher.setAuthTag(Buffer.from(envelope.tag, 'base64url'));
  const pt = Buffer.concat([
    decipher.update(Buffer.from(envelope.ciphertext, 'base64url')),
    decipher.final(),
  ]);
  return pt.toString('utf8');
}

export interface ModelRecordItem {
  id: string;
  externalId: string;
  recordType: string;
  name: string;
  attributes: Record<string, string | number | boolean>;
}

export interface ModelRelationshipItem {
  fromRecordId: string;
  toRecordId: string;
  relationType: string;
}

const SECRET_CSV_HEADER_RE = /(password|secret|token|private.?key|api.?key|credential|notes|comment|free.?text)/i;

function normalizeHeader(h: string): string {
  return h.trim().toLowerCase().replace(/[^a-z0-9]+/g, '');
}

/**
 * Parses CSV inventory rows (e.g., VMware exports up to 50,000 rows) with
 * case/punctuation-insensitive header matching, duplicate UUID/VM ID detection,
 * secret/free-text column stripping, and plan row limit enforcement.
 */
export function parseInventoryCsv(
  csvText: string,
  plan: PlanTier
): {
  records: ModelRecordItem[];
  duplicateIds: string[];
  strippedColumns: string[];
  truncatedByPlan: boolean;
} {
  const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    return { records: [], duplicateIds: [], strippedColumns: [], truncatedByPlan: false };
  }

  const splitRow = (row: string): string[] => {
    const out: string[] = [];
    let cur = '';
    let inQ = false;
    for (let i = 0; i < row.length; i++) {
      const ch = row[i];
      if (ch === '"' && row[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQ = !inQ;
      } else if (ch === ',' && !inQ) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const rawHeaders = splitRow(lines[0]);
  const strippedColumns: string[] = [];
  const keepIndices: Array<{ idx: number; key: string; norm: string }> = [];
  rawHeaders.forEach((h, idx) => {
    if (SECRET_CSV_HEADER_RE.test(h)) {
      strippedColumns.push(h);
    } else {
      keepIndices.push({ idx, key: h.trim(), norm: normalizeHeader(h) });
    }
  });

  const limits = PLAN_LIMITS[plan] || PLAN_LIMITS.free;
  const maxRows = limits.maxRowsPerModel === null ? 50_000 : limits.maxRowsPerModel;
  const dataLines = lines.slice(1);
  const effectiveLines = maxRows > 0 ? dataLines.slice(0, maxRows) : [];
  const truncatedByPlan = maxRows > 0 && dataLines.length > maxRows;

  const seenIds = new Set<string>();
  const duplicateIds: string[] = [];
  const records: ModelRecordItem[] = [];

  effectiveLines.forEach((line, rowIdx) => {
    const cols = splitRow(line);
    const attrs: Record<string, string | number | boolean> = {};
    let externalId = '';
    let name = '';
    let recordType = 'asset';

    for (const k of keepIndices) {
      const val = cols[k.idx] ?? '';
      attrs[k.key] = val;
      if (!externalId && ['uuid', 'vmid', 'id', 'instanceid', 'externalid'].includes(k.norm)) {
        externalId = val;
      }
      if (!name && ['name', 'vmname', 'hostname', 'title'].includes(k.norm)) {
        name = val;
      }
      if (['type', 'resourcetype', 'category', 'kind'].includes(k.norm) && val) {
        recordType = val;
      }
    }

    const finalExtId = externalId || `row_${rowIdx + 1}`;
    if (seenIds.has(finalExtId)) {
      duplicateIds.push(finalExtId);
    } else {
      seenIds.add(finalExtId);
    }
    records.push({
      id: `rec_${finalExtId}`,
      externalId: finalExtId,
      recordType,
      name: name || finalExtId,
      attributes: attrs,
    });
  });

  return { records, duplicateIds, strippedColumns, truncatedByPlan };
}

/**
 * BFS subgraph retrieval returning relevant model records + relationships
 * matching prompt terms (for grounding AI diagrams in real scanned inventory).
 */
export function queryModelSubgraphBfs(
  records: ModelRecordItem[],
  relationships: ModelRelationshipItem[],
  queryTerms: string[],
  maxDepth = 2,
  maxNodes = 25
): { records: ModelRecordItem[]; relationships: ModelRelationshipItem[] } {
  const byId = new Map(records.map((r) => [r.id, r]));
  const terms = queryTerms.map((t) => t.trim().toLowerCase()).filter(Boolean);
  const seeds = terms.length === 0
    ? records.slice(0, Math.min(5, records.length)).map((r) => r.id)
    : records
        .filter((r) => {
          const hay = `${r.name} ${r.recordType} ${Object.values(r.attributes).join(' ')}`.toLowerCase();
          return terms.some((t) => hay.includes(t));
        })
        .map((r) => r.id);

  const visited = new Set<string>();
  const queue: Array<{ id: string; depth: number }> = seeds.slice(0, maxNodes).map((id) => ({ id, depth: 0 }));
  for (const s of queue) visited.add(s.id);

  while (queue.length > 0 && visited.size < maxNodes) {
    const cur = queue.shift()!;
    if (cur.depth >= maxDepth) continue;
    for (const rel of relationships) {
      const neighbor =
        rel.fromRecordId === cur.id
          ? rel.toRecordId
          : rel.toRecordId === cur.id
          ? rel.fromRecordId
          : null;
      if (neighbor && !visited.has(neighbor) && byId.has(neighbor)) {
        visited.add(neighbor);
        queue.push({ id: neighbor, depth: cur.depth + 1 });
        if (visited.size >= maxNodes) break;
      }
    }
  }

  return {
    records: Array.from(visited).map((id) => byId.get(id)!).filter(Boolean),
    relationships: relationships.filter((r) => visited.has(r.fromRecordId) && visited.has(r.toRecordId)),
  };
}

/**
 * Carries over active Map filter values automatically when navigating to another
 * view that shares the same filter field names.
 */
export function carryOverMapFilters(
  sourceFilters: Record<string, string[]>,
  targetViewFields: string[]
): Record<string, string[]> {
  const fieldSet = new Set(targetViewFields.map((f) => f.toLowerCase()));
  const next: Record<string, string[]> = {};
  for (const [field, values] of Object.entries(sourceFilters || {})) {
    if (fieldSet.has(field.toLowerCase()) && Array.isArray(values) && values.length > 0) {
      next[field] = [...values];
    }
  }
  return next;
}

export interface MapFlowStep {
  order: number;
  elementIds: string[];
  edgeIds: string[];
  note: string;
}

export function stepMapFlowPlayback(
  steps: MapFlowStep[],
  currentIndex: number,
  action: 'next' | 'prev' | 'reset'
): { index: number; step: MapFlowStep | null } {
  if (!steps.length) return { index: 0, step: null };
  const sorted = [...steps].sort((a, b) => a.order - b.order);
  const clamped =
    action === 'reset'
      ? 0
      : action === 'next'
      ? Math.min(sorted.length - 1, currentIndex + 1)
      : Math.max(0, currentIndex - 1);
  return { index: clamped, step: sorted[clamped] };
}
