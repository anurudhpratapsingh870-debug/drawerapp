import type { ExcalidrawElement } from '../types/excalidraw';
import {
  ARCH_RULE_CATEGORY_META,
  type ArchBomDeltaItem,
  type ArchFieldDiff,
  type ArchImportDiffItem,
  type ArchImportFormat,
  type ArchImportPreviewResult,
  type ArchMapLevel,
  type ArchMapRecord,
  type ArchModelConnection,
  type ArchModelHistoryEntry,
  type ArchModelRecord,
  type ArchProposalRecord,
  type ArchReviewCategorySummary,
  type ArchReviewFinding,
  type ArchReviewRun,
  type ArchRuleCategory,
  type ArchRuleRecord,
} from '../types/schemaGovernance';

const TRACKED_MODEL_DIFF_FIELDS: ReadonlyArray<keyof ArchModelRecord> = [
  'name',
  'kind',
  'systemGroup',
  'description',
  'owner',
  'capability',
  'criticality',
  'lifecycle',
  'environment',
  'region',
  'vpcName',
  'subnetTier',
  'database',
  'runtime',
  'slaTarget',
  'source',
  'sourceRef',
];

export function slugifyModelKey(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return cleaned || 'resource';
}

function nowIso(): string {
  return new Date().toISOString();
}

function stringifyField(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (Array.isArray(val)) return val.join(', ');
  if (typeof val === 'object') return JSON.stringify(val);
  return String(val);
}

/**
 * Computes exact field-level diffs between two versions of a canonical Model record.
 */
export function computeModelFieldDiff(
  before: Partial<ArchModelRecord>,
  after: Partial<ArchModelRecord>
): ArchFieldDiff[] {
  const diffs: ArchFieldDiff[] = [];
  for (const field of TRACKED_MODEL_DIFF_FIELDS) {
    const bVal = stringifyField(before[field]);
    const aVal = stringifyField(after[field]);
    if (bVal !== aVal) {
      diffs.push({ field, before: bVal || '—', after: aVal || '—' });
    }
  }
  const bTags = (before.tags || []).slice().sort().join(', ');
  const aTags = (after.tags || []).slice().sort().join(', ');
  if (bTags !== aTags) {
    diffs.push({ field: 'tags', before: bTags || '—', after: aTags || '—' });
  }
  const bConn = (before.connections || [])
    .map((c) => `${c.verb}:${c.targetModelKey}`)
    .sort()
    .join(', ');
  const aConn = (after.connections || [])
    .map((c) => `${c.verb}:${c.targetModelKey}`)
    .sort()
    .join(', ');
  if (bConn !== aConn) {
    diffs.push({ field: 'connections', before: bConn || '—', after: aConn || '—' });
  }
  return diffs;
}

/**
 * Projects active canvas elements into canonical ArchModelRecord seeds without
 * fabricating fake owner teams ("Unassigned" when missing).
 */
export function projectElementsToArchModels(
  elements: ExcalidrawElement[],
  defaultSystemGroup = 'Core System'
): ArchModelRecord[] {
  const active = elements.filter((e) => !e.isDeleted && !e.isHidden);
  const connectors = active.filter((e) => e.type === 'arrow' || e.type === 'line');
  const eligible = active.filter((el) => {
    if (el.type === 'arrow' || el.type === 'line' || el.type === 'freedraw' || el.type === 'text') {
      return false;
    }
    if (el.type === 'frame' || el.type === 'sticky') return false;
    if (
      el.shapeVariant === 'status-badge' ||
      el.shapeVariant === 'sla-pill' ||
      el.shapeVariant === 'legend-card'
    ) {
      return false;
    }
    return true;
  });

  const keyByElId = new Map<string, string>();
  const usedKeys = new Set<string>();
  const classifyKind = (el: ExcalidrawElement): ArchModelRecord['kind'] => {
    if (el.shapeVariant === 'erd-table') return 'ERD Table';
    if (el.shapeVariant === 'vpc-boundary' || el.shapeVariant === 'swimlane') return 'Boundary';
    if (el.iconKey === 'gateway' || el.iconKey === 'balancer' || el.iconKey === 'cdn') return 'Gateway';
    if (el.iconKey === 'database' || el.iconKey === 'postgres' || el.shapeVariant === 'cylinder') return 'Datastore';
    if (el.iconKey === 'cache' || el.iconKey === 'redis') return 'Cache';
    if (el.iconKey === 'queue') return 'Event Bus';
    if (
      el.iconKey === 'webapp' ||
      el.iconKey === 'web' ||
      el.iconKey === 'mobile' ||
      el.iconKey === 'user' ||
      el.shapeVariant === 'browser' ||
      el.shapeVariant === 'phone' ||
      el.shapeVariant === 'actor'
    ) {
      return 'Client';
    }
    if (el.iconKey === 'storage') return 'Storage';
    if (
      el.iconKey === 'service' ||
      el.iconKey === 'lambda' ||
      el.iconKey === 'ai' ||
      el.iconKey === 'auth' ||
      el.shapeVariant === 'c4-container'
    ) {
      return 'Service';
    }
    if (el.iconKey === 'external' || el.iconKey === 'cloud' || el.shapeVariant === 'cloud') return 'External';
    return 'Component';
  };

  for (const el of eligible) {
    const kind = classifyKind(el);
    const rawName = (el.text || el.name || kind).split('\n')[0].trim() || kind;
    let key = slugifyModelKey(rawName);
    let suffix = 2;
    while (usedKeys.has(key)) {
      key = `${slugifyModelKey(rawName)}-${suffix++}`;
    }
    usedKeys.add(key);
    keyByElId.set(el.id, key);
  }

  const ts = nowIso();

  return eligible.map((el) => {
    const kind = classifyKind(el);
    const key = keyByElId.get(el.id) || slugifyModelKey(el.id);
    const name = (el.text || el.name || kind).split('\n')[0].trim() || kind;
    const isData = kind === 'Datastore' || kind === 'Cache' || kind === 'ERD Table';
    const isEdge = kind === 'Gateway' || kind === 'Client';

    const outgoing: ArchModelConnection[] = connectors
      .filter((c) => c.startBinding?.elementId === el.id && c.endBinding?.elementId)
      .map((c) => {
        const targetElId = c.endBinding?.elementId || '';
        const targetKey = keyByElId.get(targetElId);
        if (!targetKey) return null;
        return {
          id: `conn_${c.id}`,
          verb: isData ? 'feeds' : 'posts_to',
          targetModelKey: targetKey,
          protocol: c.text?.trim() || undefined,
          label: c.text?.trim() || undefined,
        };
      })
      .filter(Boolean) as ArchModelConnection[];

    const rawSubtitle = el.subtitle?.trim() || '';
    const lifecycle: ArchModelRecord['lifecycle'] =
      el.healthStatus === 'degraded'
        ? 'degraded'
        : el.healthStatus === 'staging'
        ? 'staging'
        : 'active';

    return {
      id: `mdl_${key}`,
      key,
      name,
      kind,
      systemGroup: el.roleLayer?.trim() || defaultSystemGroup,
      description: '',
      owner: el.ownerName?.trim() || 'Unassigned',
      capability: '',
      criticality:
        kind === 'Gateway' || kind === 'Datastore' || kind === 'Service' || kind === 'Event Bus'
          ? 'Tier 1'
          : kind === 'Boundary'
          ? 'Infra'
          : 'Tier 2',
      lifecycle,
      environment: lifecycle === 'staging' ? 'staging' : 'production',
      region: 'us-east-1',
      vpcName: kind === 'Boundary' ? name : 'primary-vpc',
      subnetTier: isData ? 'data' : isEdge ? 'edge' : kind === 'Boundary' ? 'none' : 'app',
      database: isData ? rawSubtitle : '',
      runtime: !isData ? rawSubtitle : '',
      slaTarget: el.slaMetric?.trim() || '',
      tags: [],
      source: 'manual',
      sourceRef: `canvas:${el.id}`,
      lastSyncedAt: null,
      connections: outgoing,
      linkedElementIds: [el.id],
      customFields: {},
      rev: 1,
      createdAt: ts,
      updatedAt: ts,
    };
  });
}

/**
 * Derives a real multi-level drill-down Maps hierarchy from canonical Models.
 */
export function buildMapHierarchyFromModels(models: ArchModelRecord[]): ArchMapRecord[] {
  const ts = nowIso();
  const maps: ArchMapRecord[] = [
    {
      id: 'map_estate',
      title: 'Estate Overview',
      subtitle: 'All regions, VPCs, and connected systems',
      level: 'estate',
      parentMapId: null,
      scopePath: ['Estate'],
      linkedModelKeys: models.map((m) => m.key),
      showLegend: true,
      syncSource: models[0]?.source || 'manual',
      lastSyncedAt: models.find((m) => m.lastSyncedAt)?.lastSyncedAt || null,
      updatedAt: ts,
    },
  ];

  const byRegion = new Map<string, ArchModelRecord[]>();
  for (const m of models) {
    const region = (m.region || '').trim() || 'global';
    const list = byRegion.get(region) || [];
    list.push(m);
    byRegion.set(region, list);
  }

  for (const [region, regionModels] of byRegion.entries()) {
    const regionId = `map_reg_${slugifyModelKey(region)}`;
    maps.push({
      id: regionId,
      title: region,
      subtitle: `${regionModels.length} resource${regionModels.length === 1 ? '' : 's'}`,
      level: 'region',
      parentMapId: 'map_estate',
      scopePath: ['Estate', region],
      linkedModelKeys: regionModels.map((m) => m.key),
      showLegend: true,
      syncSource: regionModels[0]?.source || 'manual',
      lastSyncedAt: regionModels.find((m) => m.lastSyncedAt)?.lastSyncedAt || null,
      updatedAt: ts,
    });

    const byVpc = new Map<string, ArchModelRecord[]>();
    for (const m of regionModels) {
      const vpc = (m.vpcName || '').trim() || 'default-vpc';
      const list = byVpc.get(vpc) || [];
      list.push(m);
      byVpc.set(vpc, list);
    }

    for (const [vpc, vpcModels] of byVpc.entries()) {
      const vpcId = `map_vpc_${slugifyModelKey(region)}_${slugifyModelKey(vpc)}`;
      maps.push({
        id: vpcId,
        title: vpc,
        subtitle: `${vpcModels.length} component${vpcModels.length === 1 ? '' : 's'} in ${region}`,
        level: 'vpc',
        parentMapId: regionId,
        scopePath: ['Estate', region, vpc],
        linkedModelKeys: vpcModels.map((m) => m.key),
        showLegend: true,
        syncSource: vpcModels[0]?.source || 'manual',
        lastSyncedAt: vpcModels.find((m) => m.lastSyncedAt)?.lastSyncedAt || null,
        updatedAt: ts,
      });

      const tiers = new Set(vpcModels.map((m) => m.subnetTier).filter((t) => t !== 'none'));
      for (const tier of tiers) {
        const tierModels = vpcModels.filter((m) => m.subnetTier === tier);
        maps.push({
          id: `map_sub_${slugifyModelKey(region)}_${slugifyModelKey(vpc)}_${tier}`,
          title: `${tier.charAt(0).toUpperCase()}${tier.slice(1)} subnet`,
          subtitle: `${tierModels.length} workload${tierModels.length === 1 ? '' : 's'}`,
          level: 'subnet' as ArchMapLevel,
          parentMapId: vpcId,
          scopePath: ['Estate', region, vpc, `${tier} subnet`],
          linkedModelKeys: tierModels.map((m) => m.key),
          showLegend: false,
          syncSource: tierModels[0]?.source || 'manual',
          lastSyncedAt: tierModels.find((m) => m.lastSyncedAt)?.lastSyncedAt || null,
          updatedAt: ts,
        });
      }
    }
  }

  return maps;
}

/**
 * Curated opt-in starter rule registry spanning all 8 Eraser governance categories.
 */
export function buildStarterGovernanceRules(): ArchRuleRecord[] {
  const ts = nowIso();
  return [
    {
      id: 'rule_biz_001',
      code: 'BIZ-001',
      title: 'Tier-1 services declare an explicit owner',
      description: 'Every Tier-1 system must have a named owner (never Unassigned) for incident escalation.',
      category: 'business_fit',
      severity: 'must_fix',
      checkKind: 'programmatic',
      predicateKind: 'require_owner',
      scopeTags: ['tier-1'],
      enabled: true,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'rule_sen_004',
      code: 'SEN-004',
      title: 'Sensitive datastores declare classification tags',
      description: 'Databases, caches, and storage buckets should carry classification tags (e.g. pci, pii, internal).',
      category: 'business_sensitivity',
      severity: 'optional',
      checkKind: 'both',
      predicateKind: 'require_tags',
      scopeTags: ['data'],
      enabled: true,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'rule_doc_003',
      code: 'DOC-003',
      title: 'Services document runtime and purpose',
      description: 'Every compute or data component must declare its runtime/database and a short description.',
      category: 'documentation',
      severity: 'optional',
      checkKind: 'programmatic',
      predicateKind: 'require_description',
      scopeTags: [],
      enabled: true,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'rule_std_002',
      code: 'STD-002',
      title: 'Kebab-case resource naming & tags',
      description: 'Canonical model keys must match kebab-case (`^[a-z0-9]+(-[a-z0-9]+)*$`) for IaC parity.',
      category: 'standards_alignment',
      severity: 'optional',
      checkKind: 'programmatic',
      predicateKind: 'require_naming_pattern',
      predicatePattern: '^[a-z0-9]+(-[a-z0-9]+)*$',
      scopeTags: [],
      enabled: true,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'rule_std_005',
      code: 'STD-005',
      title: 'Connectors declare transport protocols',
      description: 'All system connections must declare a transport protocol such as HTTPS, gRPC, SQL, or Kafka.',
      category: 'standards_alignment',
      severity: 'optional',
      checkKind: 'programmatic',
      predicateKind: 'require_protocol_labels',
      scopeTags: [],
      enabled: true,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'rule_sec_007',
      code: 'SEC-007',
      title: 'Datastores isolated in private data subnets',
      description: 'Production datastores and caches must not sit in edge/public subnets without network isolation.',
      category: 'security',
      severity: 'must_fix',
      checkKind: 'programmatic',
      predicateKind: 'require_private_subnet_for_data',
      scopeTags: ['production', 'data'],
      enabled: true,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'rule_sec_012',
      code: 'SEC-012',
      title: 'No hardcoded credentials in architecture metadata',
      description: 'Block connection strings, API keys, or tokens embedded in labels, descriptions, or notes.',
      category: 'security',
      severity: 'must_fix',
      checkKind: 'programmatic',
      predicateKind: 'require_no_secrets',
      scopeTags: [],
      enabled: true,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'rule_arr_014',
      code: 'ARR-014',
      title: 'Async queue-based load leveling & DLQ',
      description: 'Multi-service production architectures should buffer spikes using an event bus, queue, or cache.',
      category: 'availability_recovery',
      severity: 'optional',
      checkKind: 'both',
      predicateKind: 'require_async_queue_or_dlq',
      scopeTags: ['production'],
      enabled: true,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'rule_arr_018',
      code: 'ARR-018',
      title: 'Tier-1 workloads declare SLA targets',
      description: 'Tier-1 systems require an explicit availability or latency SLA (e.g. 99.95% / p95 < 120ms).',
      category: 'availability_recovery',
      severity: 'optional',
      checkKind: 'programmatic',
      predicateKind: 'require_sla',
      scopeTags: ['tier-1'],
      enabled: true,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'rule_cst_002',
      code: 'CST-002',
      title: 'No orphan or disconnected workloads',
      description: 'Flag idle or unlinked compute/data nodes to prevent wasted spend and stale architecture drift.',
      category: 'cost',
      severity: 'optional',
      checkKind: 'programmatic',
      predicateKind: 'require_no_orphans',
      scopeTags: [],
      enabled: true,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'rule_mod_003',
      code: 'MOD-003',
      title: 'Avoid dependencies on deprecated services',
      description: 'No active service should depend on a component marked deprecated or retired.',
      category: 'modernization',
      severity: 'optional',
      checkKind: 'programmatic',
      predicateKind: 'require_non_deprecated_deps',
      scopeTags: [],
      enabled: true,
      createdAt: ts,
      updatedAt: ts,
    },
  ];
}

const SECRET_REGEX =
  /(postgres(?:ql)?:\/\/[^\s:]+:[^\s@]+@|mongodb(?:\+srv)?:\/\/[^\s:]+:[^\s@]+@|sk_(?:live|test)_[A-Za-z0-9]{10,}|AKIA[0-9A-Z]{16}|(?:password|api_key|secret)\s*=\s*["']?[^\s"']{6,})/i;

/**
 * Computes the 8-category Eraser Review Agent summary matrix from findings.
 */
export function computeReviewCategorySummary(
  findings: ArchReviewFinding[],
  aiRan = false
): ArchReviewCategorySummary[] {
  return ARCH_RULE_CATEGORY_META.map((cat) => {
    const matching = findings.filter((f) => f.category === cat.id && !f.resolved);
    return {
      category: cat.id,
      label: cat.label,
      mustFixCount: matching.filter((f) => f.severity === 'must_fix').length,
      optionalCount: matching.filter((f) => f.severity === 'optional').length,
      programmaticRan: true,
      aiRan: aiRan || matching.some((f) => f.checkMode === 'ai'),
    };
  });
}

/**
 * Runs deterministic programmatic governance rules across canonical Models.
 * Every finding cites the exact rule code (e.g. SEC-007, STD-002, ARR-014).
 */
export function evaluateGovernanceRules(
  models: ArchModelRecord[],
  rules: ArchRuleRecord[]
): ArchReviewFinding[] {
  const findings: ArchReviewFinding[] = [];
  const inboundCount = new Map<string, number>();
  for (const m of models) {
    for (const c of m.connections) {
      inboundCount.set(c.targetModelKey, (inboundCount.get(c.targetModelKey) || 0) + 1);
    }
  }
  const modelByKey = new Map<string, ArchModelRecord>();
  for (const m of models) modelByKey.set(m.key, m);

  for (const rule of rules) {
    if (!rule.enabled || rule.checkKind === 'ai' || rule.predicateKind === 'custom_ai') {
      continue;
    }

    switch (rule.predicateKind) {
      case 'require_owner': {
        const missing = models.filter(
          (m) =>
            m.criticality === 'Tier 1' &&
            (!(m.owner || '').trim() || (m.owner || '').trim().toLowerCase() === 'unassigned')
        );
        if (missing.length > 0) {
          findings.push({
            id: `find_${rule.code}`,
            ruleCode: rule.code,
            category: rule.category,
            severity: rule.severity,
            checkMode: 'programmatic',
            title: `${missing.length} Tier-1 resource${missing.length === 1 ? '' : 's'} missing an owner`,
            detail: `Assign an accountable owner to: ${missing.slice(0, 4).map((m) => m.key).join(', ')}.`,
            affectedModelKeys: missing.map((m) => m.key),
            suggestedFix: 'Set an owner name in the Record Inspector or bulk-assign inside Models.',
          });
        }
        break;
      }

      case 'require_sla': {
        const missing = models.filter(
          (m) => m.criticality === 'Tier 1' && !(m.slaTarget || '').trim()
        );
        if (missing.length > 0) {
          findings.push({
            id: `find_${rule.code}`,
            ruleCode: rule.code,
            category: rule.category,
            severity: rule.severity,
            checkMode: 'programmatic',
            title: `${missing.length} Tier-1 workload${missing.length === 1 ? '' : 's'} missing SLA target`,
            detail: `Define availability/latency targets for: ${missing.slice(0, 4).map((m) => m.key).join(', ')}.`,
            affectedModelKeys: missing.map((m) => m.key),
            suggestedFix: 'Add an SLA target such as "99.95% · p95 < 120ms" to each Tier-1 record.',
          });
        }
        break;
      }

      case 'require_description':
      case 'require_runtime_spec': {
        const missing = models.filter(
          (m) =>
            m.kind !== 'Boundary' &&
            m.kind !== 'ERD Table' &&
            (!(m.description || '').trim() || (!(m.runtime || '').trim() && !(m.database || '').trim()))
        );
        if (missing.length > 0) {
          findings.push({
            id: `find_${rule.code}`,
            ruleCode: rule.code,
            category: rule.category,
            severity: rule.severity,
            checkMode: 'programmatic',
            title: `${missing.length} resource${missing.length === 1 ? '' : 's'} missing runtime or description`,
            detail: `Complete documentation fields on: ${missing.slice(0, 4).map((m) => m.key).join(', ')}.`,
            affectedModelKeys: missing.map((m) => m.key),
            suggestedFix: 'Document each service purpose and runtime/engine version in the Record Inspector.',
          });
        }
        break;
      }

      case 'require_tags': {
        const untagged = models.filter(
          (m) =>
            (m.kind === 'Datastore' || m.kind === 'Cache' || m.kind === 'Storage') &&
            m.tags.length === 0
        );
        if (untagged.length > 0) {
          findings.push({
            id: `find_${rule.code}`,
            ruleCode: rule.code,
            category: rule.category,
            severity: rule.severity,
            checkMode: 'programmatic',
            title: `${untagged.length} data resource${untagged.length === 1 ? '' : 's'} untagged`,
            detail: `Add sensitivity/domain tags (e.g. pci, pii, internal) to: ${untagged.slice(0, 4).map((m) => m.key).join(', ')}.`,
            affectedModelKeys: untagged.map((m) => m.key),
            suggestedFix: 'Tag every datastore with its data classification level.',
          });
        }
        break;
      }

      case 'require_naming_pattern': {
        let rx = /^[a-z0-9]+(-[a-z0-9]+)*$/;
        if (rule.predicatePattern) {
          try {
            rx = new RegExp(rule.predicatePattern);
          } catch {
            rx = /^[a-z0-9]+(-[a-z0-9]+)*$/;
          }
        }
        const invalid = models.filter((m) => !rx.test(m.key));
        if (invalid.length > 0) {
          findings.push({
            id: `find_${rule.code}`,
            ruleCode: rule.code,
            category: rule.category,
            severity: rule.severity,
            checkMode: 'programmatic',
            title: `${invalid.length} resource key${invalid.length === 1 ? '' : 's'} violate naming standard`,
            detail: `Expected pattern ${rx.source}: ${invalid.slice(0, 4).map((m) => m.key).join(', ')}.`,
            affectedModelKeys: invalid.map((m) => m.key),
            suggestedFix: 'Rename keys to lowercase kebab-case to match IaC and CMDB conventions.',
          });
        }
        break;
      }

      case 'require_private_subnet_for_data':
      case 'require_boundary_for_datastores': {
        const exposed = models.filter(
          (m) =>
            (m.kind === 'Datastore' || m.kind === 'Cache') &&
            (m.subnetTier === 'edge' || m.subnetTier === 'public')
        );
        if (exposed.length > 0) {
          findings.push({
            id: `find_${rule.code}`,
            ruleCode: rule.code,
            category: rule.category,
            severity: rule.severity,
            checkMode: 'programmatic',
            title: `${exposed.length} datastore${exposed.length === 1 ? '' : 's'} in public/edge subnet`,
            detail: `Move into private data or isolated subnet: ${exposed.slice(0, 4).map((m) => m.key).join(', ')}.`,
            affectedModelKeys: exposed.map((m) => m.key),
            suggestedFix: 'Change subnet tier to "data" or "isolated" and restrict ingress rules.',
          });
        }
        break;
      }

      case 'require_protocol_labels': {
        const unlabeled: string[] = [];
        for (const m of models) {
          for (const c of m.connections) {
            if (!c.protocol?.trim() && !c.label?.trim()) {
              unlabeled.push(m.key);
              break;
            }
          }
        }
        if (unlabeled.length > 0) {
          findings.push({
            id: `find_${rule.code}`,
            ruleCode: rule.code,
            category: rule.category,
            severity: rule.severity,
            checkMode: 'programmatic',
            title: `${unlabeled.length} service${unlabeled.length === 1 ? '' : 's'} with unlabeled connection protocols`,
            detail: `Specify transport protocol (HTTPS, gRPC, SQL, Kafka) on outgoing links from: ${unlabeled.slice(0, 4).join(', ')}.`,
            affectedModelKeys: unlabeled,
            suggestedFix: 'Label every connection with its protocol and direction.',
          });
        }
        break;
      }

      case 'require_no_orphans': {
        const nonBoundary = models.filter((m) => m.kind !== 'Boundary' && m.kind !== 'ERD Table');
        if (nonBoundary.length > 1) {
          const orphans = nonBoundary.filter(
            (m) => m.connections.length === 0 && (inboundCount.get(m.key) || 0) === 0
          );
          if (orphans.length > 0) {
            findings.push({
              id: `find_${rule.code}`,
              ruleCode: rule.code,
              category: rule.category,
              severity: rule.severity,
              checkMode: 'programmatic',
              title: `${orphans.length} disconnected resource${orphans.length === 1 ? '' : 's'}`,
              detail: `No inbound or outbound links found on: ${orphans.slice(0, 4).map((m) => m.key).join(', ')}.`,
              affectedModelKeys: orphans.map((m) => m.key),
              suggestedFix: 'Connect active workloads or mark unused resources as retired to save cost.',
            });
          }
        }
        break;
      }

      case 'require_no_secrets': {
        const leaky = models.filter((m) =>
          SECRET_REGEX.test(
            `${m.name} ${m.description} ${m.runtime} ${m.database} ${JSON.stringify(m.customFields)}`
          )
        );
        if (leaky.length > 0) {
          findings.push({
            id: `find_${rule.code}`,
            ruleCode: rule.code,
            category: rule.category,
            severity: 'must_fix',
            checkMode: 'programmatic',
            title: `Potential credential detected in ${leaky.length} record${leaky.length === 1 ? '' : 's'}`,
            detail: `Scrub sensitive values from: ${leaky.slice(0, 4).map((m) => m.key).join(', ')}.`,
            affectedModelKeys: leaky.map((m) => m.key),
            suggestedFix: 'Replace literal secrets with secret-manager key references immediately.',
          });
        }
        break;
      }

      case 'require_async_queue_or_dlq': {
        const services = models.filter((m) => m.kind === 'Service');
        const hasAsync = models.some((m) => m.kind === 'Event Bus' || m.kind === 'Cache');
        if (services.length >= 2 && !hasAsync) {
          findings.push({
            id: `find_${rule.code}`,
            ruleCode: rule.code,
            category: rule.category,
            severity: rule.severity,
            checkMode: 'programmatic',
            title: 'No queue, event bus, or cache tier for load leveling',
            detail: `${services.length} services communicate without an async buffer or dead-letter queue.`,
            affectedModelKeys: services.slice(0, 4).map((m) => m.key),
            suggestedFix: 'Add an Event Bus / Queue with a dead-letter queue (DLQ) for async resilience.',
          });
        }
        break;
      }

      case 'require_non_deprecated_deps': {
        const flagged: string[] = [];
        for (const m of models) {
          if (m.lifecycle === 'deprecated' || m.lifecycle === 'retired') continue;
          const hitsDeprecated = m.connections.some((c) => {
            const target = modelByKey.get(c.targetModelKey);
            return target && (target.lifecycle === 'deprecated' || target.lifecycle === 'retired');
          });
          if (hitsDeprecated) flagged.push(m.key);
        }
        if (flagged.length > 0) {
          findings.push({
            id: `find_${rule.code}`,
            ruleCode: rule.code,
            category: rule.category,
            severity: rule.severity,
            checkMode: 'programmatic',
            title: `${flagged.length} active service${flagged.length === 1 ? '' : 's'} depend on deprecated assets`,
            detail: `Plan migration path for: ${flagged.slice(0, 4).join(', ')}.`,
            affectedModelKeys: flagged,
            suggestedFix: 'Redirect connections to supported replacement services before decommission.',
          });
        }
        break;
      }
    }
  }

  return findings;
}

/**
 * Computes diff-aware Bill of Materials (added / modified / removed) between
 * baseline current-state Models and a Proposal's target Models.
 */
export function computeProposalBomDelta(
  baselineModels: ArchModelRecord[],
  targetModels: ArchModelRecord[]
): ArchBomDeltaItem[] {
  const baseByKey = new Map<string, ArchModelRecord>();
  for (const m of baselineModels) baseByKey.set(m.key, m);
  const targetByKey = new Map<string, ArchModelRecord>();
  for (const m of targetModels) targetByKey.set(m.key, m);

  const delta: ArchBomDeltaItem[] = [];

  for (const target of targetModels) {
    const base = baseByKey.get(target.key);
    if (!base) {
      delta.push({
        id: `bom_add_${target.key}`,
        modelKey: target.key,
        name: target.name,
        kind: target.kind,
        resourceType: target.database || target.runtime || target.kind,
        change: 'added',
        detail: `New ${target.kind} in ${target.region}/${target.vpcName}`,
        owner: target.owner,
        afterSnapshot: target,
      });
    } else {
      const diffs = computeModelFieldDiff(base, target);
      if (diffs.length > 0) {
        delta.push({
          id: `bom_mod_${target.key}`,
          modelKey: target.key,
          name: target.name,
          kind: target.kind,
          resourceType: target.database || target.runtime || target.kind,
          change: 'modified',
          detail: diffs
            .slice(0, 3)
            .map((d) => `${d.field}: ${d.before} → ${d.after}`)
            .join('; '),
          owner: target.owner,
          beforeSnapshot: base,
          afterSnapshot: target,
        });
      }
    }
  }

  for (const base of baselineModels) {
    if (!targetByKey.has(base.key)) {
      delta.push({
        id: `bom_rem_${base.key}`,
        modelKey: base.key,
        name: base.name,
        kind: base.kind,
        resourceType: base.database || base.runtime || base.kind,
        change: 'removed',
        detail: `Removed from target state`,
        owner: base.owner,
        beforeSnapshot: base,
      });
    }
  }

  return delta;
}

/**
 * Compares two consecutive Review Agent runs (v1 -> v2).
 */
export function computeRunToRunDiff(
  previous: ArchReviewRun | null,
  current: ArchReviewRun
): {
  resolved: ArchReviewFinding[];
  added: ArchReviewFinding[];
  persisting: ArchReviewFinding[];
} {
  if (!previous) {
    return { resolved: [], added: current.findings, persisting: [] };
  }
  const prevSig = new Set(previous.findings.map((f) => `${f.ruleCode}::${f.title}`));
  const currSig = new Set(current.findings.map((f) => `${f.ruleCode}::${f.title}`));

  return {
    resolved: previous.findings.filter((f) => !currSig.has(`${f.ruleCode}::${f.title}`)),
    added: current.findings.filter((f) => !prevSig.has(`${f.ruleCode}::${f.title}`)),
    persisting: current.findings.filter((f) => prevSig.has(`${f.ruleCode}::${f.title}`)),
  };
}

/**
 * Evaluates whether a Proposal satisfies merge readiness (approval quorum + zero MUST FIX blockers).
 */
export function evaluateApprovalQuorum(
  proposal: ArchProposalRecord,
  latestRun: ArchReviewRun | null,
  options?: { blockOnMustFix?: boolean; requireQuorum?: boolean }
): {
  canMerge: boolean;
  approvedCount: number;
  requiredCount: number;
  changesRequestedCount: number;
  openMustFixCount: number;
  reasons: string[];
} {
  const blockOnMustFix = options?.blockOnMustFix ?? true;
  const requireQuorum = options?.requireQuorum ?? true;

  const approvedCount = proposal.reviewerDecisions.filter((d) => d.decision === 'approved').length;
  const changesRequestedCount = proposal.reviewerDecisions.filter(
    (d) => d.decision === 'changes_requested'
  ).length;
  const requiredCount = Math.max(1, proposal.requiredApprovals || 1);
  const openMustFixCount = latestRun
    ? latestRun.findings.filter((f) => f.severity === 'must_fix' && !f.resolved).length
    : 0;

  const reasons: string[] = [];
  if (proposal.status === 'merged') {
    reasons.push('Proposal is already merged into current state.');
  }
  if (changesRequestedCount > 0) {
    reasons.push(`${changesRequestedCount} reviewer(s) requested changes.`);
  }
  if (requireQuorum && approvedCount < requiredCount) {
    reasons.push(`Needs ${requiredCount - approvedCount} more approval(s) (${approvedCount}/${requiredCount}).`);
  }
  if (blockOnMustFix && openMustFixCount > 0) {
    reasons.push(`${openMustFixCount} unresolved MUST FIX finding(s) remain.`);
  }

  return {
    canMerge: reasons.length === 0,
    approvedCount,
    requiredCount,
    changesRequestedCount,
    openMustFixCount,
    reasons,
  };
}

/**
 * Pure atomic merge helper: promotes a proposal's target models into current state
 * and returns immutable history diff entries for every added/modified/removed record.
 */
export function applyProposalMergeToModels(
  currentModels: ArchModelRecord[],
  proposal: ArchProposalRecord,
  actorName: string
): {
  nextModels: ArchModelRecord[];
  historyEntries: ArchModelHistoryEntry[];
} {
  const ts = nowIso();
  const baseByKey = new Map(currentModels.map((m) => [m.key, m]));
  const nextModels: ArchModelRecord[] = [];
  const historyEntries: ArchModelHistoryEntry[] = [];
  const seenKeys = new Set<string>();

  for (const target of proposal.targetModels) {
    seenKeys.add(target.key);
    const prev = baseByKey.get(target.key);
    if (!prev) {
      const created: ArchModelRecord = {
        ...target,
        id: target.id || `mdl_${target.key}`,
        rev: 1,
        source: target.source || 'manual',
        sourceRef: `proposal:${proposal.id}`,
        createdAt: ts,
        updatedAt: ts,
      };
      nextModels.push(created);
      historyEntries.push({
        id: `hist_${created.key}_1_${Date.now()}`,
        modelId: created.id,
        modelKey: created.key,
        rev: 1,
        actorType: 'proposal_merge',
        actorName,
        sourceLabel: `Merged proposal: ${proposal.title}`,
        summary: `Added ${created.kind} via proposal merge`,
        changedFields: [{ field: 'name', before: '—', after: created.name }],
        timestamp: ts,
      });
    } else {
      const diffs = computeModelFieldDiff(prev, target);
      if (diffs.length > 0) {
        const updated: ArchModelRecord = {
          ...prev,
          ...target,
          id: prev.id,
          rev: prev.rev + 1,
          sourceRef: `proposal:${proposal.id}`,
          createdAt: prev.createdAt,
          updatedAt: ts,
        };
        nextModels.push(updated);
        historyEntries.push({
          id: `hist_${updated.key}_${updated.rev}_${Date.now()}`,
          modelId: updated.id,
          modelKey: updated.key,
          rev: updated.rev,
          actorType: 'proposal_merge',
          actorName,
          sourceLabel: `Merged proposal: ${proposal.title}`,
          summary: `Updated ${diffs.length} field(s) via proposal merge`,
          changedFields: diffs,
          timestamp: ts,
        });
      } else {
        nextModels.push(prev);
      }
    }
  }

  for (const prev of currentModels) {
    if (!seenKeys.has(prev.key)) {
      historyEntries.push({
        id: `hist_${prev.key}_${prev.rev + 1}_${Date.now()}`,
        modelId: prev.id,
        modelKey: prev.key,
        rev: prev.rev + 1,
        actorType: 'proposal_merge',
        actorName,
        sourceLabel: `Merged proposal: ${proposal.title}`,
        summary: `Retired/removed via proposal merge`,
        changedFields: [{ field: 'lifecycle', before: prev.lifecycle, after: 'retired' }],
        timestamp: ts,
      });
    }
  }

  return { nextModels, historyEntries };
}

/**
 * Parses SQL DDL, Prisma schema, Terraform HCL/state JSON, OpenAPI JSON/YAML,
 * or CMDB CSV/JSON into normalized ArchModelRecord candidates.
 */
export function parseSchemaImportToModels(
  rawText: string,
  format: ArchImportFormat,
  sourceLabel?: string
): { records: Partial<ArchModelRecord>[]; warnings: string[] } {
  const text = rawText.trim();
  const warnings: string[] = [];
  const records: Partial<ArchModelRecord>[] = [];
  const ts = nowIso();

  if (!text) {
    return { records: [], warnings: ['Paste or upload schema content before generating a diff preview.'] };
  }

  if (format === 'sql') {
    const createRegex =
      /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:[`"]?[\w]+[`"]?\.)?[`"]?([\w]+)[`"]?\s*\(([\s\S]*?)\)\s*;/gi;
    let match: RegExpExecArray | null;
    while ((match = createRegex.exec(text)) !== null) {
      const tableName = match[1];
      const body = match[2] || '';
      const fkRegex = /REFERENCES\s+(?:[`"]?[\w]+[`"]?\.)?[`"]?([\w]+)[`"]?/gi;
      const conns: ArchModelConnection[] = [];
      let fk: RegExpExecArray | null;
      while ((fk = fkRegex.exec(body)) !== null) {
        const targetKey = slugifyModelKey(fk[1]);
        conns.push({
          id: `fk_${slugifyModelKey(tableName)}_${targetKey}`,
          verb: 'reads_from',
          targetModelKey: targetKey,
          protocol: 'FK',
        });
      }
      const cols = body
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith('--') && !/^(PRIMARY|UNIQUE|FOREIGN|CONSTRAINT|CHECK|KEY|INDEX)/i.test(l));
      const key = slugifyModelKey(tableName);
      records.push({
        key,
        name: tableName,
        kind: 'ERD Table',
        systemGroup: sourceLabel || 'Database Schema',
        description: `SQL table with ${cols.length} column(s)`,
        owner: 'Unassigned',
        criticality: 'Tier 1',
        lifecycle: 'active',
        environment: 'production',
        region: 'us-east-1',
        vpcName: 'data-vpc',
        subnetTier: 'data',
        database: 'SQL',
        runtime: '',
        tags: ['sql-import'],
        source: 'sql',
        sourceRef: sourceLabel || 'schema.sql',
        lastSyncedAt: ts,
        connections: conns,
        customFields: { columns: String(cols.length) },
      });
    }
    if (records.length === 0) warnings.push('No `CREATE TABLE ... (...);` statements were found.');
  } else if (format === 'prisma') {
    const modelRegex = /model\s+([\w]+)\s*\{([\s\S]*?)\}/g;
    let match: RegExpExecArray | null;
    while ((match = modelRegex.exec(text)) !== null) {
      const modelName = match[1];
      const body = match[2] || '';
      const lines = body
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith('//') && !l.startsWith('@@'));
      const conns: ArchModelConnection[] = [];
      for (const line of lines) {
        if (line.includes('@relation')) {
          const tokens = line.split(/\s+/);
          const typeName = (tokens[1] || '').replace(/[?[\]]/g, '');
          if (typeName) {
            conns.push({
              id: `rel_${slugifyModelKey(modelName)}_${slugifyModelKey(typeName)}`,
              verb: 'reads_from',
              targetModelKey: slugifyModelKey(typeName),
              protocol: 'Prisma Relation',
            });
          }
        }
      }
      records.push({
        key: slugifyModelKey(modelName),
        name: modelName,
        kind: 'ERD Table',
        systemGroup: sourceLabel || 'Prisma Schema',
        description: `Prisma model with ${lines.length} field(s)`,
        owner: 'Unassigned',
        criticality: 'Tier 1',
        lifecycle: 'active',
        environment: 'production',
        region: 'us-east-1',
        vpcName: 'data-vpc',
        subnetTier: 'data',
        database: 'Prisma / PostgreSQL',
        runtime: '',
        tags: ['prisma-import'],
        source: 'prisma',
        sourceRef: sourceLabel || 'schema.prisma',
        lastSyncedAt: ts,
        connections: conns,
        customFields: { fields: String(lines.length) },
      });
    }
    if (records.length === 0) warnings.push('No `model Name { ... }` blocks found in Prisma input.');
  } else if (format === 'terraform') {
    if (text.startsWith('{')) {
      try {
        const parsed = JSON.parse(text) as {
          resources?: Array<{ type?: string; name?: string; provider?: string }>;
          values?: { root_module?: { resources?: Array<{ type?: string; name?: string; address?: string }> } };
        };
        const resList = parsed.resources || parsed.values?.root_module?.resources || [];
        for (const res of resList) {
          const rType = res.type || 'resource';
          const rName = res.name || rType;
          records.push(mapTerraformResourceToModel(rType, rName, sourceLabel || 'terraform.tfstate', ts));
        }
      } catch {
        warnings.push('Could not parse Terraform JSON state file.');
      }
    } else {
      const tfRegex = /resource\s+"([^"]+)"\s+"([^"]+)"\s*\{/g;
      let match: RegExpExecArray | null;
      while ((match = tfRegex.exec(text)) !== null) {
        records.push(mapTerraformResourceToModel(match[1], match[2], sourceLabel || 'main.tf', ts));
      }
    }
    if (records.length === 0 && warnings.length === 0) {
      warnings.push('No Terraform `resource "type" "name" {` blocks found.');
    }
  } else if (format === 'openapi') {
    try {
      const doc = JSON.parse(text) as {
        info?: { title?: string; version?: string; description?: string };
        paths?: Record<string, Record<string, { tags?: string[]; summary?: string }>>;
      };
      const apiTitle = doc.info?.title || sourceLabel || 'OpenAPI Service';
      const apiKey = slugifyModelKey(apiTitle);
      const tagGroups = new Set<string>();
      const paths = doc.paths || {};
      for (const ops of Object.values(paths)) {
        for (const op of Object.values(ops || {})) {
          if (Array.isArray(op?.tags)) op.tags.forEach((t) => tagGroups.add(t));
        }
      }
      records.push({
        key: apiKey,
        name: apiTitle,
        kind: 'Gateway',
        systemGroup: apiTitle,
        description: doc.info?.description || `OpenAPI ${doc.info?.version || '3.x'} specification`,
        owner: 'Unassigned',
        criticality: 'Tier 1',
        lifecycle: 'active',
        environment: 'production',
        region: 'us-east-1',
        vpcName: 'primary-vpc',
        subnetTier: 'edge',
        runtime: `OpenAPI ${doc.info?.version || '3.0'}`,
        database: '',
        tags: ['openapi'],
        source: 'openapi',
        sourceRef: sourceLabel || 'openapi.json',
        lastSyncedAt: ts,
        connections: Array.from(tagGroups).map((t) => ({
          id: `oa_${apiKey}_${slugifyModelKey(t)}`,
          verb: 'posts_to',
          targetModelKey: slugifyModelKey(t),
          protocol: 'HTTPS',
        })),
      });
      for (const tag of tagGroups) {
        records.push({
          key: slugifyModelKey(tag),
          name: `${tag} Service`,
          kind: 'Service',
          systemGroup: apiTitle,
          description: `API domain group from ${apiTitle}`,
          owner: 'Unassigned',
          criticality: 'Tier 2',
          lifecycle: 'active',
          environment: 'production',
          region: 'us-east-1',
          vpcName: 'primary-vpc',
          subnetTier: 'app',
          runtime: 'REST API',
          database: '',
          tags: ['openapi', slugifyModelKey(tag)],
          source: 'openapi',
          sourceRef: sourceLabel || 'openapi.json',
          lastSyncedAt: ts,
          connections: [],
        });
      }
    } catch {
      // Lightweight YAML path fallback
      const titleMatch = text.match(/^\s*title:\s*(.+)$/m);
      const pathMatches = Array.from(text.matchAll(/^\s*(\/[a-zA-Z0-9_/{}/-]+):\s*$/gm));
      if (titleMatch || pathMatches.length > 0) {
        const apiTitle = titleMatch ? titleMatch[1].trim().replace(/^["']|["']$/g, '') : sourceLabel || 'OpenAPI Service';
        records.push({
          key: slugifyModelKey(apiTitle),
          name: apiTitle,
          kind: 'Gateway',
          systemGroup: apiTitle,
          description: `Parsed ${pathMatches.length} OpenAPI path(s)`,
          owner: 'Unassigned',
          criticality: 'Tier 1',
          lifecycle: 'active',
          environment: 'production',
          region: 'us-east-1',
          vpcName: 'primary-vpc',
          subnetTier: 'edge',
          runtime: 'OpenAPI YAML',
          database: '',
          tags: ['openapi'],
          source: 'openapi',
          sourceRef: sourceLabel || 'openapi.yaml',
          lastSyncedAt: ts,
          connections: [],
        });
      } else {
        warnings.push('Could not parse OpenAPI JSON/YAML input.');
      }
    }
  } else if (format === 'csv') {
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      warnings.push('CSV needs a header row and at least one resource row.');
    } else {
      const splitCsv = (row: string) =>
        row.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
      const headers = splitCsv(lines[0]).map((h) => h.toLowerCase());
      const col = (row: string[], ...names: string[]) => {
        const idx = headers.findIndex((h) => names.some((n) => h.includes(n)));
        return idx >= 0 ? row[idx] || '' : '';
      };
      for (const line of lines.slice(1)) {
        const vals = splitCsv(line);
        const name = col(vals, 'name', 'service', 'resource', 'ci');
        if (!name) continue;
        const rawKind = col(vals, 'kind', 'type', 'class').toLowerCase();
        const kind: ArchModelRecord['kind'] = rawKind.includes('db') || rawKind.includes('data')
          ? 'Datastore'
          : rawKind.includes('cache') || rawKind.includes('redis')
          ? 'Cache'
          : rawKind.includes('queue') || rawKind.includes('bus')
          ? 'Event Bus'
          : rawKind.includes('gate') || rawKind.includes('lb')
          ? 'Gateway'
          : rawKind.includes('vpc') || rawKind.includes('net')
          ? 'Boundary'
          : 'Service';
        records.push({
          key: slugifyModelKey(col(vals, 'key', 'id') || name),
          name,
          kind,
          systemGroup: col(vals, 'system', 'group', 'domain') || 'Imported CMDB',
          description: col(vals, 'desc', 'notes'),
          owner: col(vals, 'owner', 'team') || 'Unassigned',
          criticality: col(vals, 'tier', 'crit').includes('1') ? 'Tier 1' : 'Tier 2',
          lifecycle: (col(vals, 'life', 'status').toLowerCase().includes('depre')
            ? 'deprecated'
            : col(vals, 'life', 'status').toLowerCase().includes('stag')
            ? 'staging'
            : 'active') as ArchModelRecord['lifecycle'],
          region: col(vals, 'region') || 'us-east-1',
          vpcName: col(vals, 'vpc', 'network') || 'primary-vpc',
          subnetTier: kind === 'Datastore' || kind === 'Cache' ? 'data' : 'app',
          database: kind === 'Datastore' || kind === 'Cache' ? col(vals, 'db', 'engine', 'tech') : '',
          runtime: kind !== 'Datastore' && kind !== 'Cache' ? col(vals, 'runtime', 'tech') : '',
          slaTarget: col(vals, 'sla'),
          tags: col(vals, 'tag')
            .split(/[;|]/)
            .map((t) => t.trim())
            .filter(Boolean),
          source: 'csv',
          sourceRef: sourceLabel || 'cmdb.csv',
          lastSyncedAt: ts,
          connections: [],
        });
      }
    }
  } else if (format === 'json') {
    try {
      const parsed = JSON.parse(text);
      const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.models) ? parsed.models : [];
      for (const item of list) {
        if (!item || typeof item !== 'object') continue;
        const name = String(item.name || item.key || '').trim();
        if (!name) continue;
        records.push({
          key: slugifyModelKey(String(item.key || name)),
          name,
          kind: (item.kind || 'Service') as ArchModelRecord['kind'],
          systemGroup: String(item.systemGroup || item.system || 'Imported CMDB'),
          description: String(item.description || ''),
          owner: String(item.owner || 'Unassigned'),
          criticality: (item.criticality || 'Tier 2') as ArchModelRecord['criticality'],
          lifecycle: (item.lifecycle || 'active') as ArchModelRecord['lifecycle'],
          region: String(item.region || 'us-east-1'),
          vpcName: String(item.vpcName || 'primary-vpc'),
          subnetTier: (item.subnetTier || 'app') as ArchModelRecord['subnetTier'],
          database: String(item.database || ''),
          runtime: String(item.runtime || ''),
          slaTarget: String(item.slaTarget || ''),
          tags: Array.isArray(item.tags) ? item.tags.map(String) : [],
          source: 'servicenow',
          sourceRef: sourceLabel || 'cmdb.json',
          lastSyncedAt: ts,
          connections: Array.isArray(item.connections) ? item.connections : [],
        });
      }
    } catch {
      warnings.push('Invalid JSON payload.');
    }
  }

  return { records, warnings };
}

function mapTerraformResourceToModel(
  rType: string,
  rName: string,
  sourceRef: string,
  ts: string
): Partial<ArchModelRecord> {
  const lower = rType.toLowerCase();
  const kind: ArchModelRecord['kind'] =
    lower.includes('db_') || lower.includes('rds') || lower.includes('sql_database') || lower.includes('dynamodb')
      ? 'Datastore'
      : lower.includes('redis') || lower.includes('elasticache') || lower.includes('memcache')
      ? 'Cache'
      : lower.includes('sqs') || lower.includes('sns') || lower.includes('kafka') || lower.includes('pubsub') || lower.includes('servicebus')
      ? 'Event Bus'
      : lower.includes('lb') || lower.includes('gateway') || lower.includes('cloudfront') || lower.includes('route53')
      ? 'Gateway'
      : lower.includes('vpc') || lower.includes('subnet') || lower.includes('vnet')
      ? 'Boundary'
      : lower.includes('s3') || lower.includes('storage') || lower.includes('bucket')
      ? 'Storage'
      : 'Service';

  return {
    key: slugifyModelKey(rName),
    name: rName,
    kind,
    systemGroup: 'Terraform Infrastructure',
    description: `Terraform resource (${rType})`,
    owner: 'Unassigned',
    criticality: kind === 'Datastore' || kind === 'Gateway' ? 'Tier 1' : 'Tier 2',
    lifecycle: 'active',
    environment: 'production',
    region: lower.includes('azurerm') ? 'eastus' : 'us-east-1',
    vpcName: kind === 'Boundary' ? rName : 'primary-vpc',
    subnetTier:
      kind === 'Datastore' || kind === 'Cache'
        ? 'data'
        : kind === 'Gateway'
        ? 'edge'
        : kind === 'Boundary'
        ? 'none'
        : 'app',
    database: kind === 'Datastore' || kind === 'Cache' ? rType : '',
    runtime: kind !== 'Datastore' && kind !== 'Cache' ? rType : '',
    tags: ['terraform'],
    source: 'terraform',
    sourceRef,
    lastSyncedAt: ts,
    connections: [],
  };
}

/**
 * Computes a side-by-side Import Diff Preview against canonical Models before committing.
 */
export function computeImportDiffPreview(
  existingModels: ArchModelRecord[],
  incomingRecords: Partial<ArchModelRecord>[],
  format: ArchImportFormat,
  sourceLabel: string,
  warnings: string[] = []
): ArchImportPreviewResult {
  const existingByKey = new Map(existingModels.map((m) => [m.key, m]));
  const items: ArchImportDiffItem[] = [];
  let newCount = 0;
  let changedCount = 0;
  let unchangedCount = 0;

  for (const rec of incomingRecords) {
    const key = slugifyModelKey(rec.key || rec.name || 'resource');
    const prev = existingByKey.get(key);
    if (!prev) {
      newCount += 1;
      items.push({
        key,
        name: rec.name || key,
        change: 'new',
        record: { ...rec, key },
        fieldDiffs: [],
      });
    } else {
      const merged: Partial<ArchModelRecord> = { ...prev, ...rec, key };
      const diffs = computeModelFieldDiff(prev, merged).filter((d) => d.field !== 'sourceRef');
      if (diffs.length > 0) {
        changedCount += 1;
        items.push({
          key,
          name: rec.name || prev.name,
          change: 'changed',
          record: { ...rec, key },
          fieldDiffs: diffs,
        });
      } else {
        unchangedCount += 1;
        items.push({
          key,
          name: prev.name,
          change: 'unchanged',
          record: { ...rec, key },
          fieldDiffs: [],
        });
      }
    }
  }

  return {
    format,
    sourceLabel,
    items,
    counts: { newCount, changedCount, unchangedCount, removedCount: 0 },
    warnings,
  };
}

/**
 * Applies confirmed Import Diff items to canonical Models, creating immutable
 * history entries tagged with the importer source label.
 */
export function commitImportDiffToModels(
  existingModels: ArchModelRecord[],
  preview: ArchImportPreviewResult,
  actorName: string
): { nextModels: ArchModelRecord[]; historyEntries: ArchModelHistoryEntry[] } {
  const ts = nowIso();
  const byKey = new Map(existingModels.map((m) => [m.key, m]));
  const historyEntries: ArchModelHistoryEntry[] = [];

  for (const item of preview.items) {
    if (item.change === 'unchanged' || item.change === 'removed') continue;
    const prev = byKey.get(item.key);
    if (!prev) {
      const created: ArchModelRecord = {
        id: `mdl_${item.key}`,
        key: item.key,
        name: item.record.name || item.key,
        kind: item.record.kind || 'Service',
        systemGroup: item.record.systemGroup || 'Imported',
        description: item.record.description || '',
        owner: item.record.owner || 'Unassigned',
        capability: item.record.capability || '',
        criticality: item.record.criticality || 'Tier 2',
        lifecycle: item.record.lifecycle || 'active',
        environment: item.record.environment || 'production',
        region: item.record.region || 'us-east-1',
        vpcName: item.record.vpcName || 'primary-vpc',
        subnetTier: item.record.subnetTier || 'app',
        database: item.record.database || '',
        runtime: item.record.runtime || '',
        slaTarget: item.record.slaTarget || '',
        tags: item.record.tags || [],
        source:
          preview.format === 'csv' || preview.format === 'json'
            ? item.record.source || (preview.format === 'csv' ? 'csv' : 'servicenow')
            : preview.format,
        sourceRef: preview.sourceLabel,
        lastSyncedAt: ts,
        connections: item.record.connections || [],
        linkedElementIds: [],
        customFields: item.record.customFields || {},
        rev: 1,
        createdAt: ts,
        updatedAt: ts,
      };
      byKey.set(item.key, created);
      historyEntries.push({
        id: `hist_${created.key}_1_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        modelId: created.id,
        modelKey: created.key,
        rev: 1,
        actorType: 'sync',
        actorName,
        sourceLabel: `Imported from ${preview.sourceLabel}`,
        summary: `Created via ${preview.format.toUpperCase()} import`,
        changedFields: [{ field: 'name', before: '—', after: created.name }],
        timestamp: ts,
      });
    } else {
      const updated: ArchModelRecord = {
        ...prev,
        ...item.record,
        id: prev.id,
        key: prev.key,
        rev: prev.rev + 1,
        source: item.record.source || prev.source,
        sourceRef: preview.sourceLabel,
        lastSyncedAt: ts,
        updatedAt: ts,
      };
      byKey.set(item.key, updated);
      historyEntries.push({
        id: `hist_${updated.key}_${updated.rev}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        modelId: updated.id,
        modelKey: updated.key,
        rev: updated.rev,
        actorType: 'sync',
        actorName,
        sourceLabel: `Updated from ${preview.sourceLabel}`,
        summary: `Synced ${item.fieldDiffs.length} field(s) via ${preview.format.toUpperCase()} import`,
        changedFields: item.fieldDiffs,
        timestamp: ts,
      });
    }
  }

  return {
    nextModels: Array.from(byKey.values()),
    historyEntries,
  };
}
