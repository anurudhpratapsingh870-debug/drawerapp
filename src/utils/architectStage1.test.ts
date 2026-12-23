import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_ARCHITECT_DSL,
  compileArchitectDslToElements,
  extractManualOverridesFromElements,
  parseArchitectDsl,
  serializeElementsToArchitectDsl,
} from './architectDslEngine';
import {
  detectInfraFileFormat,
  importInfraFileToDsl,
} from './architectFileImporters';
import {
  EMPTY_MAP_FILTERS,
  autoGenerateFlowsFromElements,
  computeMapFilterVisibility,
  generateArchitectDesignDoc,
} from './architectMapEngine';
import {
  evaluateAllVerificationRules,
} from './architectGovernanceEngine';

test('parseArchitectDsl parses nested groups, properties, one-to-many arrows, and legend', () => {
  const parsed = parseArchitectDsl(DEFAULT_ARCHITECT_DSL);
  assert.equal(parsed.errors.length, 0);
  assert.equal(parsed.title, 'Payments & Edge Architecture');
  assert.equal(parsed.direction, 'right');
  assert.equal(parsed.groups.length, 2);
  assert.equal(parsed.nodes.length, 8);
  // Gateway > Auth, Payments expands into 2 edges + 5 other edges = 7 total
  assert.equal(parsed.connections.length, 7);
  assert.equal(parsed.legendItems.length, 3);
});

test('compileArchitectDslToElements preserves drag-drop manual layout overrides and resets cleanly', () => {
  const base = compileArchitectDslToElements(DEFAULT_ARCHITECT_DSL);
  const apiNode = base.elements.find((e) => e.dslKey === 'node:Gateway');
  assert.ok(apiNode, 'Gateway node should be generated with dslKey');

  // Simulate user dragging Gateway node manually on canvas
  const movedElements = base.elements.map((el) =>
    el.dslKey === 'node:Gateway' ? { ...el, x: el.x + 140, y: el.y + 90 } : el
  );

  const overrides = extractManualOverridesFromElements(DEFAULT_ARCHITECT_DSL, movedElements);
  assert.ok(overrides['node:Gateway'], 'Manual override should be captured for dragged node');
  assert.equal(overrides['node:Gateway'].x, Math.round(apiNode.x + 140));

  // Re-compile with minor DSL label change while keeping manual override
  const editedDsl = DEFAULT_ARCHITECT_DSL.replace('label: "API Gateway"', 'label: "Edge API Gateway"');
  const recompiled = compileArchitectDslToElements(editedDsl, { manualOverrides: overrides });
  const updatedGateway = recompiled.elements.find((e) => e.dslKey === 'node:Gateway');
  assert.equal(updatedGateway?.text, 'Edge API Gateway');
  assert.equal(updatedGateway?.x, Math.round(apiNode.x + 140));
  assert.equal(recompiled.appliedOverrideCount, 1);

  // Reset layout restores auto-layout x
  const reset = compileArchitectDslToElements(editedDsl, { manualOverrides: {} });
  const resetGateway = reset.elements.find((e) => e.dslKey === 'node:Gateway');
  assert.equal(resetGateway?.x, apiNode.x);
});

test('serializeElementsToArchitectDsl round-trips canvas topology back to valid DSL', () => {
  const compiled = compileArchitectDslToElements(DEFAULT_ARCHITECT_DSL);
  const serialized = serializeElementsToArchitectDsl(compiled.elements, 'Roundtrip');
  const reparsed = parseArchitectDsl(serialized);
  assert.equal(reparsed.errors.length, 0);
  assert.ok(reparsed.nodes.length >= 6);
  assert.ok(reparsed.connections.length >= 5);

  // Regression: node named "Activate Seat Metering" inside a boundary must parse as cloud with 0 errors
  const withActivate = compiled.elements.map((el) =>
    el.dslKey === 'node:Auth' ? { ...el, text: 'Activate Seat Metering', strokeColor: '#000000' } : el
  );
  const actDsl = serializeElementsToArchitectDsl(withActivate, 'Order-to-Cash Process');
  assert.ok(!actDsl.includes('#000000'), 'Should not emit raw #000000 color');
  const actParsed = parseArchitectDsl(actDsl);
  assert.equal(actParsed.diagramType, 'cloud');
  assert.equal(actParsed.errors.length, 0);
});

test('File-to-Diagram importers parse docker-compose, Terraform, and Kubernetes YAML into compilable DSL', () => {
  const compose = `
services:
  web:
    image: node:20
    depends_on:
      - api
  api:
    image: golang:1.22
    depends_on:
      - postgres
      - redis
  postgres:
    image: postgres:16
  redis:
    image: redis:7
`;
  assert.equal(detectInfraFileFormat('docker-compose.yml', compose), 'docker-compose');
  const composeRes = importInfraFileToDsl('docker-compose.yml', compose);
  assert.equal(composeRes.nodeCount, 4);
  assert.equal(composeRes.connectionCount, 3);
  const composeCompiled = compileArchitectDslToElements(composeRes.dslCode);
  assert.equal(composeCompiled.parsed.errors.length, 0);

  const tf = `
resource "aws_vpc" "main_vpc" {
  cidr_block = "10.0.0.0/16"
}
resource "aws_ecs_service" "payments" {
  vpc_id = aws_vpc.main_vpc.id
  db = aws_db_instance.ledger.endpoint
}
resource "aws_db_instance" "ledger" {
  engine = "postgres"
}
`;
  const tfRes = importInfraFileToDsl('infra.tf', tf);
  assert.equal(tfRes.format, 'terraform');
  assert.equal(tfRes.nodeCount, 2);
  assert.equal(tfRes.connectionCount, 1);

  const k8s = `
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: edge-ingress
  namespace: prod
spec:
  rules:
    - http:
        paths:
          - backend:
              service:
                name: api-svc
---
apiVersion: v1
kind: Service
metadata:
  name: api-svc
  namespace: prod
`;
  const k8sRes = importInfraFileToDsl('cluster.yaml', k8s);
  assert.equal(k8sRes.format, 'kubernetes');
  assert.equal(k8sRes.nodeCount, 2);
  assert.equal(k8sRes.connectionCount, 1);
});

test('Interactive Maps filters, auto-generated playable flows, design doc generator, and custom rules verification work end-to-end', () => {
  const compiled = compileArchitectDslToElements(DEFAULT_ARCHITECT_DSL);

  // 1. Live field filters dim non-matching nodes
  const filtered = computeMapFilterVisibility(compiled.elements, {
    ...EMPTY_MAP_FILTERS,
    kinds: ['Datastore'],
  });
  assert.equal(filtered.active, true);
  assert.equal(filtered.matchedCount, 1);
  assert.ok(filtered.dimmedElementIds.size > 0);

  // 2. Auto-generated playable flows traverse from Client through Gateway to downstream nodes
  const flows = autoGenerateFlowsFromElements(compiled.elements, 'page_1');
  assert.equal(flows.length, 1);
  assert.ok(flows[0].steps.length >= 3, 'Should traverse multi-hop request flow');

  // 3. Markdown design doc embeds live diagram token and inventory rows
  const doc = generateArchitectDesignDoc('Payments Architecture', compiled.elements, 'page_1', 'Overview');
  assert.ok(doc.includes('[[diagram:page_1|Overview]]'));
  assert.ok(doc.includes('Payments Core'));

  // 4. Verification rules evaluate built-in + custom team rules & support dismissal
  const checks = evaluateAllVerificationRules(compiled.elements, [
    {
      id: 'custom_forbid_http',
      title: 'Forbid Legacy SOAP',
      category: 'Standards',
      severity: 'fail',
      kind: 'forbid_keyword',
      targetValue: 'SOAP',
      enabled: true,
    },
  ], ['rule_legend']);
  const soapCheck = checks.find((c) => c.id === 'custom_forbid_http');
  const legendCheck = checks.find((c) => c.id === 'rule_legend');
  assert.equal(soapCheck?.status, 'pass');
  assert.equal(legendCheck?.dismissed, true);
});

test('compileArchitectDslToElements prevents sibling top-level groups from overlapping', () => {
  const multiGroupDsl = `
title Multi-tenant SaaS Billing
direction right
colorMode pastel

EdgeLayer [color: indigo] {
  ClientApp [icon: webapp, label: "Web & API Client"]
  EdgeGateway [icon: gateway, label: "API Gateway"]
}

CoreServices [color: blue] {
  BillingEngine [icon: service, label: "Billing & Metering"]
  EventBus [icon: kafka, label: "Event Broker & DLQ"]
}

DataLayer [color: emerald] {
  PrimaryPostgres [icon: postgres, label: "PostgreSQL Primary"]
  RedisCluster [icon: redis, label: "Redis Cache"]
}

ClientApp > EdgeGateway: HTTPS
EdgeGateway > BillingEngine: Route Request
BillingEngine > PrimaryPostgres: ACID Write
BillingEngine > RedisCluster: Idempotency Key
BillingEngine > EventBus: Publish Async Event
EventBus > PrimaryPostgres: Audit Checkpoint
`;
  const res = compileArchitectDslToElements(multiGroupDsl);
  const groups = res.elements.filter((e) => e.dslKey?.startsWith('group:'));
  assert.equal(groups.length, 3);
  for (let i = 0; i < groups.length; i++) {
    for (let j = i + 1; j < groups.length; j++) {
      const a = groups[i];
      const b = groups[j];
      const overlaps =
        a.x < b.x + b.width &&
        a.x + a.width > b.x &&
        a.y < b.y + b.height &&
        a.y + a.height > b.y;
      assert.equal(overlaps, false, `Groups "${a.text}" and "${b.text}" must not overlap`);
    }
  }
});

