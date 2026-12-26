import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyProposalMergeToModels,
  buildMapHierarchyFromModels,
  buildStarterGovernanceRules,
  commitImportDiffToModels,
  computeImportDiffPreview,
  computeModelFieldDiff,
  computeProposalBomDelta,
  computeReviewCategorySummary,
  computeRunToRunDiff,
  evaluateApprovalQuorum,
  evaluateGovernanceRules,
  parseSchemaImportToModels,
  slugifyModelKey,
} from './schemaGovernanceEngine';
import type { ArchModelRecord, ArchProposalRecord, ArchReviewRun } from '../types/schemaGovernance';

function makeModel(overrides: Partial<ArchModelRecord>): ArchModelRecord {
  return {
    id: 'mdl_card-ledger',
    key: 'card-ledger',
    name: 'Card Ledger',
    kind: 'Datastore',
    systemGroup: 'Payments',
    description: 'Stores card ledger transactions',
    owner: 'Unassigned',
    capability: 'Ledger',
    criticality: 'Tier 1',
    lifecycle: 'active',
    environment: 'production',
    region: 'us-east-1',
    vpcName: 'payments-vpc',
    subnetTier: 'data',
    database: 'PostgreSQL 16',
    runtime: '',
    slaTarget: '',
    tags: [],
    source: 'manual',
    sourceRef: 'manual',
    lastSyncedAt: null,
    connections: [],
    linkedElementIds: [],
    customFields: {},
    rev: 1,
    createdAt: '2026-12-26T00:00:00.000Z',
    updatedAt: '2026-12-26T00:00:00.000Z',
    ...overrides,
  };
}

test('slugifyModelKey produces clean kebab-case keys', () => {
  assert.equal(slugifyModelKey('Card Ledger (Primary)'), 'card-ledger-primary');
  assert.equal(slugifyModelKey('  us_east_1 / Payments_VPC  '), 'us-east-1-payments-vpc');
});

test('computeModelFieldDiff detects field, tag, and connection changes', () => {
  const before = makeModel({ owner: 'Unassigned', tags: ['internal'], connections: [] });
  const after = makeModel({
    owner: 'Maya Lin',
    tags: ['pci', 'internal'],
    connections: [{ id: 'c1', verb: 'feeds', targetModelKey: 'settlement', protocol: 'gRPC' }],
  });
  const diffs = computeModelFieldDiff(before, after);
  assert.ok(diffs.some((d) => d.field === 'owner' && d.before === 'Unassigned' && d.after === 'Maya Lin'));
  assert.ok(diffs.some((d) => d.field === 'tags'));
  assert.ok(diffs.some((d) => d.field === 'connections'));
});

test('buildMapHierarchyFromModels generates estate -> region -> vpc -> subnet drill-down', () => {
  const models = [
    makeModel({ key: 'payments-api', kind: 'Service', region: 'us-east-1', vpcName: 'payments-vpc', subnetTier: 'app' }),
    makeModel({ key: 'card-ledger', kind: 'Datastore', region: 'us-east-1', vpcName: 'payments-vpc', subnetTier: 'data' }),
    makeModel({ key: 'eu-ledger', kind: 'Datastore', region: 'eu-central-1', vpcName: 'eu-vpc', subnetTier: 'data' }),
  ];
  const maps = buildMapHierarchyFromModels(models);
  assert.ok(maps.some((m) => m.level === 'estate'));
  assert.ok(maps.some((m) => m.level === 'region' && m.title === 'us-east-1'));
  assert.ok(maps.some((m) => m.level === 'region' && m.title === 'eu-central-1'));
  assert.ok(maps.some((m) => m.level === 'vpc' && m.title === 'payments-vpc'));
  assert.ok(maps.some((m) => m.level === 'subnet' && m.title === 'App subnet'));
  assert.ok(maps.some((m) => m.level === 'subnet' && m.title === 'Data subnet'));
});

test('evaluateGovernanceRules cites exact rule codes across categories', () => {
  const rules = buildStarterGovernanceRules();
  const models = [
    makeModel({
      key: 'BAD_KEY',
      owner: 'Unassigned',
      subnetTier: 'public',
      tags: [],
      slaTarget: '',
    }),
    makeModel({
      id: 'mdl_payments-api',
      key: 'payments-api',
      kind: 'Service',
      owner: 'Maya Lin',
      runtime: 'Node 22',
      slaTarget: '99.95%',
      connections: [{ id: 'c1', verb: 'posts_to', targetModelKey: 'BAD_KEY' }],
    }),
  ];
  const findings = evaluateGovernanceRules(models, rules);
  const codes = new Set(findings.map((f) => f.ruleCode));
  assert.ok(codes.has('BIZ-001'));
  assert.ok(codes.has('SEC-007'));
  assert.ok(codes.has('STD-002'));
  assert.ok(codes.has('STD-005'));
  assert.ok(codes.has('SEN-004'));
  assert.ok(codes.has('ARR-018'));

  const summary = computeReviewCategorySummary(findings, false);
  assert.equal(summary.length, 8);
  const secRow = summary.find((s) => s.category === 'security');
  assert.ok(secRow && secRow.mustFixCount >= 1);
});

test('computeProposalBomDelta and applyProposalMergeToModels track exact diffs and history', () => {
  const base = [makeModel({ key: 'payments-api', name: 'Payments API', kind: 'Service', owner: 'Maya' })];
  const target = [
    makeModel({ key: 'payments-api', name: 'Payments API', kind: 'Service', owner: 'Alex' }),
    makeModel({ id: 'mdl_dlq', key: 'payouts-dlq', name: 'Payouts DLQ', kind: 'Event Bus', owner: 'Alex' }),
  ];
  const delta = computeProposalBomDelta(base, target);
  assert.equal(delta.filter((d) => d.change === 'added').length, 1);
  assert.equal(delta.filter((d) => d.change === 'modified').length, 1);

  const proposal: ArchProposalRecord = {
    id: 'prop_1',
    title: 'Instant payouts',
    summary: 'Add DLQ and transfer owner',
    status: 'approved',
    authorType: 'human',
    authorName: 'Maya',
    baseRevision: 1,
    planMarkdown: '# Plan',
    appliedRuleCodes: ['ARR-014'],
    bomDelta: delta,
    targetModels: target,
    requiredApprovals: 1,
    reviewerDecisions: [{ reviewerName: 'Dana', role: 'Architect', decision: 'approved', updatedAt: 'now' }],
    latestRunVersion: 'v2',
    createdAt: '2026-12-26T00:00:00.000Z',
    updatedAt: '2026-12-26T00:00:00.000Z',
  };

  const mergeRes = applyProposalMergeToModels(base, proposal, 'Dana');
  assert.equal(mergeRes.nextModels.length, 2);
  assert.equal(mergeRes.nextModels.find((m) => m.key === 'payments-api')?.rev, 2);
  assert.equal(mergeRes.historyEntries.length, 2);
  assert.ok(mergeRes.historyEntries.every((h) => h.actorType === 'proposal_merge'));
});

test('evaluateApprovalQuorum blocks merge on MUST FIX findings and missing approvals', () => {
  const proposal: ArchProposalRecord = {
    id: 'prop_q',
    title: 'Test',
    summary: '',
    status: 'in_review',
    authorType: 'human',
    authorName: 'A',
    baseRevision: 1,
    planMarkdown: '',
    appliedRuleCodes: [],
    bomDelta: [],
    targetModels: [],
    requiredApprovals: 2,
    reviewerDecisions: [{ reviewerName: 'Dana', role: 'Architect', decision: 'approved', updatedAt: 'now' }],
    latestRunVersion: 'v1',
    createdAt: '',
    updatedAt: '',
  };
  const run: ArchReviewRun = {
    id: 'r1',
    proposalId: 'prop_q',
    versionLabel: 'v1',
    commitRef: 'abc1234',
    engineSummary: '1 must fix',
    findings: [
      {
        id: 'f1',
        ruleCode: 'SEC-007',
        category: 'security',
        severity: 'must_fix',
        checkMode: 'programmatic',
        title: 'DB exposed',
        detail: 'Move to private subnet',
        affectedModelKeys: ['card-ledger'],
        suggestedFix: 'Move tier to data',
      },
    ],
    categorySummary: [],
    mustFixCount: 1,
    optionalCount: 0,
    authorName: 'Review Agent',
    createdAt: '',
  };
  const blocked = evaluateApprovalQuorum(proposal, run);
  assert.equal(blocked.canMerge, false);
  assert.equal(blocked.openMustFixCount, 1);

  const run2: ArchReviewRun = { ...run, id: 'r2', versionLabel: 'v2', findings: [], mustFixCount: 0 };
  const diff = computeRunToRunDiff(run, run2);
  assert.equal(diff.resolved.length, 1);

  const readyProp: ArchProposalRecord = {
    ...proposal,
    reviewerDecisions: [
      ...proposal.reviewerDecisions,
      { reviewerName: 'Arun', role: 'Security', decision: 'approved', updatedAt: 'now' },
    ],
  };
  const ready = evaluateApprovalQuorum(readyProp, run2);
  assert.equal(ready.canMerge, true);
});

test('SQL, Prisma, Terraform, OpenAPI, and CSV importers produce accurate diff previews', () => {
  const existing = [makeModel({ key: 'users', name: 'users', kind: 'ERD Table', database: 'SQL', description: 'Old desc' })];

  const sql = parseSchemaImportToModels(
    `CREATE TABLE users (id uuid PRIMARY KEY, email text);\nCREATE TABLE orders (id uuid PRIMARY KEY, user_id uuid REFERENCES users(id));`,
    'sql',
    'init.sql'
  );
  assert.equal(sql.records.length, 2);
  assert.equal(sql.records[1].connections?.length, 1);
  const sqlPreview = computeImportDiffPreview(existing, sql.records, 'sql', 'init.sql');
  assert.equal(sqlPreview.counts.newCount, 1);
  assert.equal(sqlPreview.counts.changedCount, 1);
  const committed = commitImportDiffToModels(existing, sqlPreview, 'Maya');
  assert.equal(committed.nextModels.length, 2);
  assert.equal(committed.historyEntries.length, 2);

  const prisma = parseSchemaImportToModels(
    `model Invoice {\n id String @id\n user User @relation(fields: [userId], references: [id])\n}`,
    'prisma',
    'schema.prisma'
  );
  assert.equal(prisma.records.length, 1);
  assert.equal(prisma.records[0].connections?.[0]?.targetModelKey, 'user');

  const tf = parseSchemaImportToModels(
    `resource "aws_db_instance" "ledger_db" {}\nresource "aws_sqs_queue" "payouts_queue" {}`,
    'terraform',
    'main.tf'
  );
  assert.equal(tf.records.length, 2);
  assert.equal(tf.records[0].kind, 'Datastore');
  assert.equal(tf.records[1].kind, 'Event Bus');

  const oa = parseSchemaImportToModels(
    JSON.stringify({
      info: { title: 'Payments API', version: '3.1.0' },
      paths: { '/charges': { post: { tags: ['Charges'] } } },
    }),
    'openapi',
    'openapi.json'
  );
  assert.equal(oa.records.length, 2);

  const csv = parseSchemaImportToModels(
    `name,kind,owner,region,tier\nCard Ledger,Database,Maya Lin,us-east-1,Tier 1\nFraud Engine,Service,Arun Mehta,eu-central-1,Tier 2`,
    'csv',
    'servicenow.csv'
  );
  assert.equal(csv.records.length, 2);
  assert.equal(csv.records[0].owner, 'Maya Lin');
});
