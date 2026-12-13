import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WORKSPACE_TIER_MODES,
  addReactionStampToElement,
  applyDotVoteToElement,
  clusterStickiesByColor,
  computeAutoStickyFontSize,
  createC4ContainerElement,
  createCalloutPinElement,
  createChecklistCardElement,
  createPrioritizationMatrix2x2,
  createSlaMetricPillElement,
  createSmartStickyElement,
  createSwimlaneContainerElement,
  createVpcBoundaryElement,
  createWireframeKitElement,
  cycleChecklistPriority,
  findHostForAttachedPill,
  getNextCalloutNumber,
  normalizeWorkspaceMode,
  rankWorkshopElementsByVotes,
  syncAttachedPills,
  toggleChecklistCardItem,
} from './workspaceModeEngine';
import {
  looksLikePrismaSchema,
  parsePrismaSchemaToElements,
} from './structuredParsers';
import { syncMermaidPreservingPositions } from './mermaidSync';
import { parseMermaidToExcalidraw } from './excalidrawEngine';

test('normalizeWorkspaceMode maps tier IDs and legacy modes consistently', () => {
  assert.equal(normalizeWorkspaceMode('sketch'), 'sketch');
  assert.equal(normalizeWorkspaceMode('simple'), 'sketch');
  assert.equal(normalizeWorkspaceMode('focus'), 'sketch');
  assert.equal(normalizeWorkspaceMode('workshop'), 'workshop');
  assert.equal(normalizeWorkspaceMode('pro'), 'pro');
  assert.equal(normalizeWorkspaceMode('studio'), 'pro');
  assert.equal(normalizeWorkspaceMode(undefined), 'pro');
  assert.deepEqual(
    WORKSPACE_TIER_MODES.map((m) => [m.id, m.shortLabel]),
    [
      ['sketch', 'Sketch'],
      ['workshop', 'Workshop'],
      ['pro', 'Architect'],
    ]
  );
});

test('Sketch Callout Pin auto-increments numbering and Wireframe Kit builds all items', () => {
  const c1 = createCalloutPinElement({ x: 100, y: 100 }, [], 'light');
  assert.equal(c1.shapeVariant, 'callout');
  assert.equal(c1.calloutNumber, 1);

  const c2 = createCalloutPinElement({ x: 240, y: 140 }, [c1], 'dark');
  assert.equal(c2.calloutNumber, 2);
  assert.equal(getNextCalloutNumber([c1, c2]), 3);

  const browser = createWireframeKitElement('wire-browser', { x: 300, y: 200 }, [], 'light');
  const phone = createWireframeKitElement('wire-phone', { x: 300, y: 200 }, [], 'light');
  const input = createWireframeKitElement('wire-input', { x: 300, y: 200 }, [], 'light');
  const button = createWireframeKitElement('wire-button', { x: 300, y: 200 }, [], 'light');
  const img = createWireframeKitElement('wire-image', { x: 300, y: 200 }, [], 'light');
  const tape = createWireframeKitElement('tape-strip', { x: 300, y: 200 }, [], 'light');

  assert.equal(browser.shapeVariant, 'browser');
  assert.equal(phone.shapeVariant, 'phone');
  assert.equal(input.shapeVariant, 'wire-input');
  assert.equal(button.shapeVariant, 'wire-button');
  assert.equal(img.shapeVariant, 'wire-image');
  assert.equal(tape.shapeVariant, 'tape');
});

test('Workshop Smart Sticky, Checklist Card, Reactions, Dot-Voting, Clustering & 2x2 Matrix work cleanly', () => {
  assert.ok(computeAutoStickyFontSize('Short', 200, 150) > computeAutoStickyFontSize('A '.repeat(85), 200, 150));

  const s1 = createSmartStickyElement({ x: 100, y: 100 }, 'light', {
    text: 'Slow onboarding flow',
    backgroundColor: '#FEF08A',
  });
  const s2 = createSmartStickyElement({ x: 400, y: 260 }, 'light', {
    text: 'Missing dark mode',
    backgroundColor: '#E0F2FE',
  });
  const s3 = createSmartStickyElement({ x: 520, y: 400 }, 'light', {
    text: 'Confusing billing page',
    backgroundColor: '#FEF08A',
  });

  const votedS2 = applyDotVoteToElement(applyDotVoteToElement(s2, 1, '#4F46E5'), 1, '#059669');
  assert.equal(votedS2.votes, 2);
  assert.deepEqual(votedS2.voteDots, ['#4F46E5', '#059669']);

  const stampedS1 = addReactionStampToElement(s1, '🔥');
  assert.equal(stampedS1.reactions?.['🔥'], 1);

  const clustered = clusterStickiesByColor([stampedS1, votedS2, s3]);
  assert.equal(clustered.clusterCount, 2);
  assert.equal(clustered.movedCount, 3);
  const clusteredS1 = clustered.elements.find((e) => e.id === s1.id)!;
  const clusteredS3 = clustered.elements.find((e) => e.id === s3.id)!;
  assert.equal(clusteredS1.x, clusteredS3.x);

  const ranked = rankWorkshopElementsByVotes([stampedS1, votedS2, s3]);
  assert.deepEqual(ranked.winnerIds, [votedS2.id]);

  const card = createChecklistCardElement({ x: 200, y: 200 }, 'light');
  assert.equal(card.shapeVariant, 'checklist-card');
  assert.equal(card.priority, 'P1');
  const toggled = toggleChecklistCardItem(card, 1);
  assert.equal(toggled.checklistItems?.[1].checked, true);
  assert.equal(cycleChecklistPriority(toggled).priority, 'P2');

  const matrix = createPrioritizationMatrix2x2({ x: 500, y: 400 }, 'light');
  assert.equal(matrix.length, 8);
  assert.ok(matrix.filter((c) => c.shapeVariant === 'matrix-2x2').length === 4);
  assert.ok(matrix.filter((c) => c.shapeVariant === 'matrix-2x2').every((cell) => cell.locked === false));
});

test('Pro Studio Prisma Schema parser generates ERD tables + 1:N FK arrows', () => {
  const prisma = `
model User {
  id    String @id @default(cuid())
  email String
  posts Post[]
}

model Post {
  id       String @id
  title    String
  authorId String
  author   User   @relation(fields: [authorId], references: [id])
}
`;
  assert.equal(looksLikePrismaSchema(prisma), true);
  const els = parsePrismaSchemaToElements(prisma, { x: 100, y: 100 }, 'light');
  const tables = els.filter((e) => e.type === 'table');
  const arrows = els.filter((e) => e.type === 'arrow');

  assert.equal(tables.length, 2);
  assert.equal(arrows.length, 1);
  assert.equal(tables[0].shapeVariant, 'erd-table');
  assert.equal(arrows[0].startArrowhead, 'crowsfoot');
  assert.equal(arrows[0].endArrowhead, 'bar');
  assert.ok(arrows[0].text?.includes('authorId'));
});

test('Pro Studio Bidirectional Mermaid sync preserves existing node positions and C4 metadata', () => {
  const existingNodeA = createC4ContainerElement({ x: 520, y: 310 }, 'light', {
    title: 'API Gateway',
    subtitle: 'Go · Envoy',
    healthStatus: 'production',
  });
  const existingNodeB = createC4ContainerElement({ x: 940, y: 310 }, 'light', {
    title: 'Billing DB',
    subtitle: 'PostgreSQL 16',
    healthStatus: 'healthy',
  });

  const updatedMermaid = `flowchart LR
  API["API Gateway"] --> DB["Billing DB"]
  DB --> Queue["Event Bus"]`;

  const synced = syncMermaidPreservingPositions(
    updatedMermaid,
    [existingNodeA, existingNodeB],
    parseMermaidToExcalidraw
  );

  const syncedA = synced.find((e) => e.text?.includes('API Gateway'))!;
  const syncedDB = synced.find((e) => e.text?.includes('Billing DB'))!;
  const syncedQueue = synced.find((e) => e.text?.includes('Event Bus'))!;

  assert.equal(syncedA.x, existingNodeA.x);
  assert.equal(syncedA.y, existingNodeA.y);
  assert.equal(syncedA.subtitle, 'Go · Envoy');
  assert.equal(syncedDB.x, existingNodeB.x);
  assert.equal(syncedDB.y, existingNodeB.y);
  assert.ok(syncedQueue);
});

test('Pro Studio Swimlane, VPC Boundary, and Attachable SLA Metric Pill sync with host movement', () => {
  const lane = createSwimlaneContainerElement({ x: 400, y: 300 }, 'light');
  assert.equal(lane.shapeVariant, 'swimlane');
  assert.deepEqual(lane.swimlanes, ['Client', 'API Tier', 'Data Tier']);

  const vpc = createVpcBoundaryElement({ x: 400, y: 300 }, 'dark');
  assert.equal(vpc.shapeVariant, 'vpc-boundary');
  assert.equal(vpc.strokeStyle, 'dashed');

  const host = createC4ContainerElement({ x: 200, y: 200 }, 'light', { title: 'Core API' });
  const pill = createSlaMetricPillElement({ x: 200, y: 300 }, 'light', 'p99: 8ms · 22k RPS', host);
  assert.equal(pill.attachedToId, host.id);

  const movedHost = { ...host, x: host.x + 150, y: host.y + 80 };
  const synced = syncAttachedPills([movedHost, pill], new Set([host.id]));
  const syncedPill = synced.find((e) => e.id === pill.id)!;
  assert.equal(syncedPill.x, pill.x + 150);
  assert.equal(syncedPill.y, pill.y + 80);

  const freePill = createSlaMetricPillElement({ x: movedHost.x + 40, y: movedHost.y + 40 }, 'light');
  const found = findHostForAttachedPill(freePill, [movedHost, freePill]);
  assert.equal(found?.hostId, movedHost.id);
});
