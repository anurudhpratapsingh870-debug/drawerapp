import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { unzipSync, strFromU8 } from 'fflate';
import {
  buildVersionLabel,
  evaluateLinkAccess,
  extractDocumentRefs,
  parseExpiresInMs,
  signEmbedToken,
  verifyEmbedToken,
} from './eraserShareAndEmbedEngine.ts';
import {
  checkExportPlanGate,
  exportDiagramArtifact,
  exportFreeformToDrawioXml,
  exportFreeformToPptxZip,
  exportFreeformToVsdxZip,
  exportMapToInteractiveHtml,
} from './eraserConvertersEngine.ts';
import {
  enforceBriefWordLimit,
  extractStylePaletteFromSample,
  summarizeTfStateSafely,
  validateAiAttachment,
  verifyFreeformDiagram,
} from './eraserAiPlatformEngine.ts';
import {
  DATA_SOURCE_PROVIDERS,
  carryOverMapFilters,
  decryptCredentialSecret,
  encryptCredentialSecret,
  parseInventoryCsv,
  queryModelSubgraphBfs,
  stepMapFlowPlayback,
} from './eraserDataAndMapsEngine.ts';
import {
  FULL_MCP_TOOL_CATALOG,
  evaluateEraserbotPrTrigger,
  matchGlobPattern,
  validateGitSyncPrRequest,
} from './eraserPhase7McpAndGitEngine.ts';
import {
  buildOEmbedResponse,
  buildUsageReportSummary,
  computeCreditCharge,
  formatAuditLogEcs,
  formatAuditLogSplunkCim,
  toScimUserResource,
  validateSamlConfigFields,
} from './eraserPhase8EnterpriseEngine.ts';
import type { FreeformDiagram } from './freeformDiagramEngine.ts';

const SAMPLE_FREEFORM: FreeformDiagram = {
  title: 'Payments Platform',
  elements: [
    {
      tag: 'Group',
      id: 'vpc_prod',
      x: 40,
      y: 40,
      width: 520,
      height: 220,
      title: { text: 'Production VPC' },
    },
    {
      tag: 'Shape',
      id: 'api_gw',
      shape: 'rectangle',
      containerId: 'vpc_prod',
      x: 80,
      y: 100,
      width: 140,
      height: 70,
      texts: [{ text: 'API Gateway' }],
    },
    {
      tag: 'Shape',
      id: 'pg_db',
      shape: 'cylinder',
      containerId: 'vpc_prod',
      x: 340,
      y: 100,
      width: 140,
      height: 70,
      texts: [{ text: 'Postgres DB' }],
    },
    {
      tag: 'Relationship',
      id: 'rel_1',
      from: 'api_gw',
      to: 'pg_db',
      label: 'HTTP read',
    },
  ],
};

describe('Phase 3: Sharing & Embed Tokens', () => {
  it('evaluates all 6 canonical linkAccess modes accurately', () => {
    const anon = { isAuthenticated: false, isTeamMember: false, isSsoVerified: false, isAdmin: false };
    const sso = { isAuthenticated: true, isTeamMember: false, isSsoVerified: true, isAdmin: false };
    const member = { isAuthenticated: true, isTeamMember: true, isSsoVerified: true, isAdmin: false };

    assert.deepEqual(
      { v: evaluateLinkAccess('no-link-access', false, anon).canView, e: evaluateLinkAccess('no-link-access', false, anon).canEdit },
      { v: false, e: false }
    );
    assert.deepEqual(
      { v: evaluateLinkAccess('publicly-viewable', false, anon).canView, e: evaluateLinkAccess('publicly-viewable', false, anon).canEdit },
      { v: true, e: false }
    );
    assert.deepEqual(
      { v: evaluateLinkAccess('publicly-editable', false, anon).canView, e: evaluateLinkAccess('publicly-editable', false, anon).canEdit },
      { v: true, e: true }
    );
    assert.equal(evaluateLinkAccess('anyone-with-link-can-edit', false, anon).canEdit, true);
    assert.equal(evaluateLinkAccess('sso-readable', false, anon).canView, false);
    assert.equal(evaluateLinkAccess('sso-readable', false, sso).canView, true);
    assert.equal(evaluateLinkAccess('sso-readable', false, sso).canEdit, false);
    assert.equal(evaluateLinkAccess('sso-editable', false, sso).canEdit, true);
    assert.equal(evaluateLinkAccess('no-link-access', true, member).canEdit, true);
    assert.equal(evaluateLinkAccess('publicly-editable', true, anon).canView, false);
  });

  it('signs and verifies HMAC embed tokens and enforces revocation/archive/privacy', () => {
    const secret = 'test-hmac-secret-at-least-32-chars-long';
    const { token, payload } = signEmbedToken(secret, {
      fileId: 'file_123',
      apiTokenId: 'tok_abc',
      content: [{ type: 'diagram', id: 'd_1' }],
      theme: 'dark',
      footer: 'auto',
      titleLink: true,
      expiresIn: '2h',
    });
    assert.ok(token.startsWith('emb_'));
    assert.equal(payload.theme, 'dark');

    const okRes = verifyEmbedToken(secret, token, {
      revokedApiTokenIds: new Set(),
      isFilePrivate: false,
      isFileArchived: false,
      isFileDeleted: false,
    });
    assert.equal(okRes.ok, true);

    const revokedRes = verifyEmbedToken(secret, token, {
      revokedApiTokenIds: new Set(['tok_abc']),
      isFilePrivate: false,
      isFileArchived: false,
      isFileDeleted: false,
    });
    assert.equal(revokedRes.ok, false);

    const archivedRes = verifyEmbedToken(secret, token, {
      revokedApiTokenIds: new Set(),
      isFilePrivate: false,
      isFileArchived: true,
      isFileDeleted: false,
    });
    assert.equal(archivedRes.ok, false);

    const tampered = verifyEmbedToken(secret, `${token}x`, {
      revokedApiTokenIds: new Set(),
      isFilePrivate: false,
      isFileArchived: false,
      isFileDeleted: false,
    });
    assert.equal(tampered.ok, false);
    assert.equal(parseExpiresInMs('30m'), 30 * 60_000);
  });

  it('extracts figure embeds, wikilinks, mentions and builds version labels', () => {
    const refs = extractDocumentRefs(
      'See [[figure:fig_arch|collapsed]] and +design/payments with @alice.smith'
    );
    assert.equal(refs.length, 3);
    assert.equal(refs[0].kind, 'figure-embed');
    assert.equal(refs[0].mode, 'collapsed');
    assert.equal(refs[1].kind, 'wikilink');
    assert.equal(refs[1].target, 'design/payments');
    assert.equal(refs[2].kind, 'mention');
    assert.equal(refs[2].target, 'alice.smith');
    assert.equal(buildVersionLabel('before-ai'), 'Before Eraser AI');
  });
});

describe('Phase 4: Real Multi-Format Converters', () => {
  it('enforces paid export gates and diagram-type compatibility', () => {
    const freeVsdx = checkExportPlanGate('free', 'visio', 'cloud-architecture-diagram');
    assert.equal(freeVsdx.ok, false);
    if (!freeVsdx.ok) assert.equal(freeVsdx.status, 402);

    const freeHtml = checkExportPlanGate('free', 'html', 'cloud-architecture-diagram');
    assert.equal(freeHtml.ok, true);

    const badBpmn = checkExportPlanGate('business', 'bpmn', 'sequence-diagram');
    assert.equal(badBpmn.ok, false);
    if (!badBpmn.ok) assert.equal(badBpmn.status, 400);

    const okPptx = checkExportPlanGate('business', 'powerpoint', 'freeform-diagram');
    assert.equal(okPptx.ok, true);
  });

  it('produces valid ZIP/OOXML .vsdx and .pptx files readable by unzipSync', () => {
    const vsdx = exportFreeformToVsdxZip(SAMPLE_FREEFORM);
    assert.equal(vsdx[0], 0x50); // P
    assert.equal(vsdx[1], 0x4b); // K
    const vsdxEntries = unzipSync(vsdx);
    assert.ok('[Content_Types].xml' in vsdxEntries);
    assert.ok('visio/pages/page1.xml' in vsdxEntries);
    assert.ok(strFromU8(vsdxEntries['visio/pages/page1.xml']).includes('API Gateway'));

    const pptx = exportFreeformToPptxZip(SAMPLE_FREEFORM);
    assert.equal(pptx[0], 0x50);
    assert.equal(pptx[1], 0x4b);
    const pptxEntries = unzipSync(pptx);
    assert.ok('ppt/presentation.xml' in pptxEntries);
    assert.ok('ppt/slides/slide1.xml' in pptxEntries);
    assert.ok(strFromU8(pptxEntries['ppt/slides/slide1.xml']).includes('Postgres DB'));
  });

  it('produces valid draw.io XML, interactive HTML, and SVG artifacts', () => {
    const xml = exportFreeformToDrawioXml(SAMPLE_FREEFORM);
    assert.ok(xml.includes('<mxfile') && xml.includes('API Gateway') && xml.includes('rel_1'));

    const html = exportMapToInteractiveHtml({
      title: 'Edge Overview',
      views: [
        { id: 'v1', title: 'Context', svg: '<svg><rect/></svg>' },
        { id: 'v2', title: 'Data', svg: '<svg><circle/></svg>' },
      ],
    });
    assert.ok(html.includes('data-view="v1"') && html.includes('view-v2'));

    const artifact = exportDiagramArtifact({
      format: 'svg',
      diagramType: 'freeform-diagram',
      freeformDiagram: SAMPLE_FREEFORM,
      theme: 'dark',
    });
    assert.equal(artifact.ext, 'svg');
    assert.ok(typeof artifact.data === 'string' && artifact.data.includes('<svg'));
  });
});

describe('Phase 5: AI Presets, Custom Styles, Attachments & Non-Mutating Verify', () => {
  it('enforces brief word limits, rejects .tfvars, and strips secrets from .tfstate', () => {
    const longBrief = Array.from({ length: 350 }, (_, i) => `word${i}`).join(' ');
    assert.equal(enforceBriefWordLimit(longBrief, 300).split(/\s+/).length, 300);

    const tfvars = validateAiAttachment({ filename: 'prod.tfvars', sizeBytes: 100 });
    assert.equal(tfvars.ok, false);
    const tooBig = validateAiAttachment({ filename: 'arch.png', sizeBytes: 11 * 1024 * 1024 });
    assert.equal(tooBig.ok, false);
    assert.equal(validateAiAttachment({ filename: 'main.tf', sizeBytes: 2048 }).ok, true);

    const summary = summarizeTfStateSafely(
      JSON.stringify({
        terraform_version: '1.9.0',
        resources: [
          {
            type: 'aws_db_instance',
            name: 'primary',
            instances: [{ attributes: { engine: 'postgres', password: 'SUPER_SECRET_VALUE', api_key: 'XYZ' } }],
          },
        ],
      })
    );
    assert.equal(summary.strippedSecretCount, 2);
    assert.deepEqual(summary.resources[0].attributeKeys, ['engine']);
    assert.ok(!JSON.stringify(summary).includes('SUPER_SECRET_VALUE'));
  });

  it('extracts palette tokens and runs non-mutating diagram verification', () => {
    const palette = extractStylePaletteFromSample('<svg><rect fill="#2563eb"/><circle fill="#0d9488"/></svg>');
    assert.equal(palette.length, 2);
    assert.equal(palette[0].borderOrIcon, '#2563eb');

    const snapshotBefore = JSON.stringify(SAMPLE_FREEFORM);
    const verified = verifyFreeformDiagram({
      diagram: SAMPLE_FREEFORM,
      rules: [{ id: 'r1', statement: 'All traffic must use TLS / HTTPS encryption.', createdBy: 'sec', updatedAt: '2026-01-01' }],
      modelRecordNames: ['Redis Cache'],
      standard: 'AWS Well-Architected Security',
    });
    assert.equal(JSON.stringify(SAMPLE_FREEFORM), snapshotBefore);
    assert.ok(verified.issues.some((i) => i.severity === 'error' && i.message.includes('HTTP')));
    assert.ok(verified.issues.some((i) => i.source === 'Linked Models'));
    // SAMPLE_FREEFORM includes "API Gateway" which satisfies the boundary check; verify a bare service->db diagram triggers the warning
    const bareVerified = verifyFreeformDiagram({
      diagram: {
        title: 'Bare App',
        elements: [
          { tag: 'Shape', id: 'app', shape: 'rectangle', x: 0, y: 0, width: 120, height: 60, texts: [{ text: 'Orders App' }] },
          { tag: 'Shape', id: 'db', shape: 'cylinder', x: 200, y: 0, width: 120, height: 60, texts: [{ text: 'Database' }] },
          { tag: 'Relationship', id: 'r1', from: 'app', to: 'db', label: 'SQL' },
        ],
      },
      standard: 'AWS Well-Architected Security',
    });
    assert.ok(bareVerified.issues.some((i) => i.source === 'Named Standard'));
  });
});

describe('Phase 6: Data Sources, CSV Inventory, Subgraphs & Maps', () => {
  it('supports 9 providers and AES-256-GCM credential encryption round-trip', () => {
    assert.equal(DATA_SOURCE_PROVIDERS.length, 9);
    const env = encryptCredentialSecret('aws_secret_access_key_12345', 'master-encryption-key-material');
    assert.equal(env.alg, 'aes-256-gcm');
    assert.ok(!env.ciphertext.includes('aws_secret'));
    const plain = decryptCredentialSecret(env, 'master-encryption-key-material');
    assert.equal(plain, 'aws_secret_access_key_12345');
  });

  it('parses CSV inventory with duplicate detection, secret column stripping, and plan caps', () => {
    const csv = [
      'VM ID,Name,Type,Password,Notes',
      'vm-1,web-01,ec2,hunter2,internal',
      'vm-2,db-01,rds,secret!,prod',
      'vm-1,web-01-dup,ec2,x,dup',
    ].join('\n');
    const res = parseInventoryCsv(csv, 'business');
    assert.equal(res.records.length, 3);
    assert.deepEqual(res.duplicateIds, ['vm-1']);
    assert.deepEqual(res.strippedColumns, ['Password', 'Notes']);
    assert.equal(res.records[0].attributes.Password, undefined);

    const freeRes = parseInventoryCsv(csv, 'free');
    assert.equal(freeRes.truncatedByPlan, false);
  });

  it('queries BFS subgraphs, carries over map filters, and steps playback', () => {
    const records = [
      { id: 'r1', externalId: '1', recordType: 'service', name: 'Checkout API', attributes: {} },
      { id: 'r2', externalId: '2', recordType: 'db', name: 'Orders DB', attributes: {} },
      { id: 'r3', externalId: '3', recordType: 'service', name: 'Billing', attributes: {} },
    ];
    const rels = [
      { fromRecordId: 'r1', toRecordId: 'r2', relationType: 'reads' },
      { fromRecordId: 'r2', toRecordId: 'r3', relationType: 'syncs' },
    ];
    const sub = queryModelSubgraphBfs(records, rels, ['Checkout'], 1, 10);
    assert.deepEqual(
      sub.records.map((r) => r.id).sort(),
      ['r1', 'r2']
    );

    const carried = carryOverMapFilters({ env: ['prod'], region: ['us-east-1'] }, ['env', 'team']);
    assert.deepEqual(carried, { env: ['prod'] });

    const steps = [
      { order: 2, elementIds: ['b'], edgeIds: [], note: 'Second' },
      { order: 1, elementIds: ['a'], edgeIds: [], note: 'First' },
    ];
    assert.equal(stepMapFlowPlayback(steps, 0, 'reset').step?.note, 'First');
    assert.equal(stepMapFlowPlayback(steps, 0, 'next').step?.note, 'Second');
  });
});

describe('Phase 7: Full MCP Catalog, Eraserbot & Git Sync', () => {
  it('registers all 41 canonical MCP tools with zero-AI markers', () => {
    assert.equal(FULL_MCP_TOOL_CATALOG.length, 41);
    const manual = FULL_MCP_TOOL_CATALOG.find((t) => t.name === 'manually_create_diagram');
    assert.equal(manual?.usesAi, false);
    const gen = FULL_MCP_TOOL_CATALOG.find((t) => t.name === 'create_diagram');
    assert.equal(gen?.usesAi, true);
  });

  it('skips irrelevant PRs at 0 credits and validates Git Sync PR branches', () => {
    assert.equal(matchGlobPattern('infra/**/*.tf', 'infra/prod/vpc.tf'), true);
    assert.equal(matchGlobPattern('infra/**/*.tf', 'README.md'), false);

    const skip = evaluateEraserbotPrTrigger({
      changedFiles: ['README.md', 'docs/typo.md'],
      monitoredGlobs: ['infra/**/*.tf'],
      defaultBranch: 'main',
      baseBranch: 'main',
      headBranch: 'docs/fix',
    });
    assert.equal(skip.shouldRegenerate, false);
    assert.equal(skip.creditsCharged, 0);

    const trigger = evaluateEraserbotPrTrigger({
      changedFiles: ['infra/network/alb.tf'],
      monitoredGlobs: ['infra/**/*.tf'],
      defaultBranch: 'main',
      baseBranch: 'main',
      headBranch: 'feat/alb',
    });
    assert.equal(trigger.shouldRegenerate, true);
    assert.equal(trigger.creditsCharged, 1);

    assert.equal(
      validateGitSyncPrRequest({ defaultBranch: 'main', targetBranch: 'main', existingOpenBranches: [] }).ok,
      false
    );
    const dup = validateGitSyncPrRequest({
      defaultBranch: 'main',
      targetBranch: 'feat/arch',
      existingOpenBranches: ['feat/arch'],
    });
    assert.equal(dup.ok, false);
    if (!dup.ok) assert.equal(dup.status, 409);
  });
});

describe('Phase 8: SCIM 2.0, Audit Formats, Billing, SAML & oEmbed', () => {
  it('formats ECS and Splunk CIM audit events accurately', () => {
    const evt = {
      id: 'aud_1',
      timestamp: '2026-12-19T12:00:00Z',
      actor: 'admin@calque.app',
      action: 'file.exported',
      resourceType: 'file',
      resourceId: 'file_9',
      detail: 'Exported .vsdx',
      severity: 'info' as const,
    };
    const ecs = formatAuditLogEcs(evt);
    assert.equal((ecs.ecs as { version: string }).version, '8.11.0');
    const splunk = formatAuditLogSplunkCim(evt);
    assert.equal(splunk.sourcetype, 'calque:audit');
  });

  it('enforces credit allowances and usage-based spend caps', () => {
    const base = {
      plan: 'business' as const,
      monthlyIncludedCredits: 100,
      creditsUsedThisPeriod: 95,
      usageBasedEnabled: true,
      monthlySpendCapCents: 20,
      overageCentsThisPeriod: 0,
      costPerOverageCreditCents: 5,
    };
    const ok = computeCreditCharge(base, 8); // 3 overage credits * 5c = 15c <= 20c
    assert.equal(ok.ok, true);
    if (ok.ok) {
      assert.equal(ok.overageChargedCents, 15);
      const blocked = computeCreditCharge(ok.next, 2); // +10c = 25c > 20c cap
      assert.equal(blocked.ok, false);
      if (!blocked.ok) assert.equal(blocked.status, 402);
    }

    const report = buildUsageReportSummary(
      [{ userId: 'u1', eventType: 'ai.request', credits: 10, costCents: 20, timestamp: new Date().toISOString() }],
      30
    );
    assert.equal(report.totalCredits, 10);
    assert.equal(report.byMember[0].userId, 'u1');
  });

  it('builds SCIM User, validates SAML fields, and generates oEmbed descriptors', () => {
    const scim = toScimUserResource({ id: 'u1', email: 'eng@calque.app', displayName: 'Eng User' });
    assert.equal(scim.userName, 'eng@calque.app');
    assert.ok(scim.schemas[0].includes('scim:schemas:core:2.0:User'));

    assert.equal(validateSamlConfigFields({ entryPoint: 'http://insecure', issuer: 'idp', certPem: 'BEGIN CERTIFICATE' }).ok, false);
    assert.equal(
      validateSamlConfigFields({
        entryPoint: 'https://idp.example.com/sso',
        issuer: 'urn:example:idp',
        certPem: '-----BEGIN CERTIFICATE-----\nABC\n-----END CERTIFICATE-----',
      }).ok,
      true
    );

    const oe = buildOEmbedResponse({
      url: 'https://calque.app/f/123',
      title: 'Payments Architecture',
      embedUrl: 'https://calque.app/api/embed/tok',
    });
    assert.equal(oe.type, 'rich');
    assert.ok(String(oe.html).includes('<iframe'));
  });
});
