import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ERD_BILLING_DSL,
  FLOWCHART_INCIDENT_DSL,
  SEQUENCE_CHECKOUT_DSL,
  compileArchitectDslToElements,
  detectArchitectDiagramType,
  parseArchitectDsl,
  serializeElementsToArchitectDsl,
} from './architectDslEngine';
import {
  extractDocHeadings,
  isCompilableDslLanguage,
  parseArchitectMarkdownDoc,
  toggleMarkdownChecklistLine,
} from './architectDocMarkdown';
import {
  EMPTY_MAP_FILTERS,
  computeBlastRadius,
  computeMapFilterVisibility,
  extractElementTags,
} from './architectMapEngine';

test('detectArchitectDiagramType accurately identifies cloud, erd, sequence, and flowchart DSL', () => {
  assert.equal(detectArchitectDiagramType(ERD_BILLING_DSL), 'erd');
  assert.equal(detectArchitectDiagramType(SEQUENCE_CHECKOUT_DSL), 'sequence');
  assert.equal(detectArchitectDiagramType(FLOWCHART_INCIDENT_DSL), 'flowchart');
  assert.equal(
    detectArchitectDiagramType('users {\n  id uuid pk\n}\norders {\n  user_id uuid fk\n}\nusers.id < orders.user_id'),
    'erd'
  );
  assert.equal(
    detectArchitectDiagramType('Client > API: GET /health\nactivate API\nAPI --> Client: 200 OK\ndeactivate API'),
    'sequence'
  );
  assert.equal(
    detectArchitectDiagramType('Start [shape: oval]\nDecide [shape: diamond]\nStart > Decide'),
    'flowchart'
  );
});

test('ERD DSL compiles native erd-table elements with PK/FK/UQ columns, crow-foot cardinality arrows, and round-trips to ERD DSL', () => {
  const compiled = compileArchitectDslToElements(ERD_BILLING_DSL);
  assert.equal(compiled.parsed.diagramType, 'erd');
  assert.equal(compiled.parsed.errors.length, 0);
  assert.equal(compiled.parsed.erdEntities.length, 5);
  assert.equal(compiled.parsed.erdRelations.length, 5);

  const tables = compiled.elements.filter((e) => e.shapeVariant === 'erd-table');
  assert.equal(tables.length, 5, 'Should emit 5 native erd-table elements');

  const usersTable = tables.find((t) => t.name === 'users');
  assert.ok(usersTable && usersTable.tableData);
  const rows = usersTable.tableData.rows;
  assert.equal(rows[0][0], 'users');
  assert.deepEqual(rows[1], ['id', 'uuid', 'PK']);
  assert.deepEqual(rows[2], ['org_id', 'uuid', 'FK']);
  assert.deepEqual(rows[3], ['email', 'string', 'UQ']);

  // Verify no two ERD tables overlap
  for (let i = 0; i < tables.length; i++) {
    for (let j = i + 1; j < tables.length; j++) {
      const a = tables[i];
      const b = tables[j];
      const overlaps =
        a.x < b.x + b.width &&
        a.x + a.width > b.x &&
        a.y < b.y + b.height &&
        a.y + a.height > b.y;
      assert.equal(overlaps, false, `ERD tables ${a.name} and ${b.name} should not overlap`);
    }
  }

  // Verify crow's-foot & bar arrowheads on 1:N relations
  const arrows = compiled.elements.filter((e) => e.type === 'arrow');
  assert.equal(arrows.length, 5);
  for (const arrow of arrows) {
    assert.equal(arrow.startArrowhead, 'bar');
    assert.equal(arrow.endArrowhead, 'crowsfoot');
    assert.ok(arrow.startBinding?.elementId && arrow.endBinding?.elementId);
  }

  // Reverse serialize back to ERD DSL
  const roundtrip = serializeElementsToArchitectDsl(compiled.elements, 'Roundtrip ERD');
  assert.ok(roundtrip.includes('type erd'));
  assert.ok(roundtrip.includes('organizations.id < users.id') || roundtrip.includes('<'));
  const reparsed = parseArchitectDsl(roundtrip);
  assert.equal(reparsed.diagramType, 'erd');
  assert.equal(reparsed.erdEntities.length, 5);
});

test('Sequence Diagram DSL compiles participants, dashed lifelines, activation bars, ALT/ELSE control blocks, and ordered messages', () => {
  const compiled = compileArchitectDslToElements(SEQUENCE_CHECKOUT_DSL);
  assert.equal(compiled.parsed.diagramType, 'sequence');
  assert.equal(compiled.parsed.errors.length, 0);
  assert.equal(compiled.parsed.sequenceParticipants.length, 5);
  assert.equal(compiled.parsed.sequenceMessages.length, 8);
  assert.equal(compiled.parsed.sequenceActivations.length, 2);
  assert.equal(compiled.parsed.sequenceBlocks.length, 2);

  const lifelines = compiled.elements.filter((e) => e.dslKey?.startsWith('seq_lifeline:'));
  assert.equal(lifelines.length, 5);
  assert.ok(lifelines.every((l) => l.type === 'line' && l.strokeStyle === 'dashed'));

  const activations = compiled.elements.filter((e) => e.dslKey?.startsWith('seq_act:'));
  assert.equal(activations.length, 2);
  assert.ok(activations.every((a) => a.width === 14 && a.height >= 28));

  const controlBlocks = compiled.elements.filter((e) => e.roleLayer === 'SequenceBlock');
  assert.equal(controlBlocks.length, 2);
  assert.ok(controlBlocks.some((b) => b.text?.startsWith('ALT ·')));
  assert.ok(controlBlocks.some((b) => b.text?.startsWith('ELSE ·')));

  // Chronological message arrows must strictly descend in Y
  const msgArrows = compiled.elements.filter((e) => e.dslKey?.startsWith('seq_msg:'));
  assert.equal(msgArrows.length, 8);
  for (let i = 1; i < msgArrows.length; i++) {
    assert.ok(msgArrows[i].y > msgArrows[i - 1].y, 'Sequence messages should descend chronologically');
  }
});

test('Flowchart DSL compiles oval, diamond, parallelogram, document, and cylinder shapes with chained edges', () => {
  const compiled = compileArchitectDslToElements(FLOWCHART_INCIDENT_DSL);
  assert.equal(compiled.parsed.diagramType, 'flowchart');
  assert.equal(compiled.parsed.errors.length, 0);
  assert.equal(compiled.parsed.nodes.length, 7);
  // Alert > Inspect > Severity (2) + Severity > DeclareSev1 (1) + Severity > CreateTicket (1) + DeclareSev1 > Mitigate > Postmortem (2) = 6
  assert.equal(compiled.parsed.connections.length, 6);

  const alertEl = compiled.elements.find((e) => e.dslKey === 'node:Alert');
  const sevEl = compiled.elements.find((e) => e.dslKey === 'node:Severity');
  const mitEl = compiled.elements.find((e) => e.dslKey === 'node:Mitigate');
  const docEl = compiled.elements.find((e) => e.dslKey === 'node:CreateTicket');
  const cylEl = compiled.elements.find((e) => e.dslKey === 'node:Postmortem');

  assert.equal(alertEl?.type, 'ellipse');
  assert.equal(sevEl?.type, 'diamond');
  assert.equal(mitEl?.shapeVariant, 'parallelogram');
  assert.equal(docEl?.shapeVariant, 'document');
  assert.equal(cylEl?.shapeVariant, 'cylinder');
});

test('Cloud DSL supports styleMode, chained edges, local colorMode, and structured legend-card tableData', () => {
  const dsl = `
title Chained Style Test
direction right
colorMode pastel
styleMode watercolor

Edge [icon: cdn, color: indigo, colorMode: bold]
API [icon: k8s, color: blue]
DB [icon: postgres, color: emerald]

Edge > API > DB: mTLS

legend {
  [connection: >, color: blue, label: Sync Path]
  [color: emerald, label: Primary Storage]
}
`;
  const compiled = compileArchitectDslToElements(dsl);
  assert.equal(compiled.parsed.errors.length, 0);
  assert.equal(compiled.parsed.styleMode, 'watercolor');
  assert.equal(compiled.parsed.connections.length, 2);

  const edgeNode = compiled.elements.find((e) => e.dslKey === 'node:Edge');
  const apiNode = compiled.elements.find((e) => e.dslKey === 'node:API');
  const legendCard = compiled.elements.find((e) => e.shapeVariant === 'legend-card');

  assert.equal(edgeNode?.textColor, '#ffffff', 'Local colorMode: bold should use white text');
  assert.equal(apiNode?.iconKey, 'k8s');
  assert.equal(apiNode?.roughness, 1, 'styleMode watercolor should apply roughness 1');
  assert.equal(apiNode?.healthStatus, undefined, 'Should not force fake PROD health badges when omitted');
  assert.ok(legendCard?.tableData?.rows && legendCard.tableData.rows.length === 3);
  assert.equal(legendCard.tableData.rows[0][0], '__HEADER__');
});

test('Architect RFC Markdown parser extracts TOC headings, callouts, fenced DSL blocks, and toggles checklists', () => {
  const md = [
    '# Payments RFC',
    '',
    '> [!WARNING] High Throughput',
    '> Keep p99 under 50ms.',
    '',
    '## Architecture Diagram',
    '[[diagram:page_1|Overview]]',
    '',
    '```eraser',
    'Client > API: HTTPS',
    '```',
    '',
    '## Rollout Checklist',
    '- [ ] Enable canary traffic',
    '- [x] Provision read replica',
  ].join('\n');

  const headings = extractDocHeadings(md);
  assert.equal(headings.length, 3);
  assert.equal(headings[0].text, 'Payments RFC');
  assert.equal(headings[1].level, 2);

  const blocks = parseArchitectMarkdownDoc(md);
  const callout = blocks.find((b) => b.type === 'callout');
  assert.ok(callout && callout.type === 'callout');
  assert.equal(callout.kind, 'warning');
  assert.equal(callout.title, 'High Throughput');

  const codeBlock = blocks.find((b) => b.type === 'code');
  assert.ok(codeBlock && codeBlock.type === 'code');
  assert.equal(codeBlock.language, 'eraser');
  assert.equal(isCompilableDslLanguage(codeBlock.language), true);
  assert.equal(isCompilableDslLanguage('sql'), false);

  const unchecked = blocks.find((b) => b.type === 'checklist' && !b.checked);
  assert.ok(unchecked && unchecked.type === 'checklist');
  const toggled = toggleMarkdownChecklistLine(md, unchecked.lineIndex);
  assert.ok(toggled.includes('- [x] Enable canary traffic'));
});

test('computeBlastRadius traces transitive upstream callers and downstream dependencies', () => {
  const els: any[] = [
    { id: 'gw', type: 'rectangle', iconKey: 'gateway', text: 'API Gateway' },
    { id: 'auth', type: 'rectangle', iconKey: 'service', text: 'Auth Service' },
    { id: 'redis', type: 'rectangle', iconKey: 'redis', text: 'Redis Cache' },
    { id: 'db', type: 'rectangle', iconKey: 'postgres', text: 'Primary DB' },
    { id: 'e1', type: 'arrow', text: 'HTTPS', startBinding: { elementId: 'gw' }, endBinding: { elementId: 'auth' } },
    { id: 'e2', type: 'arrow', text: 'RESP', startBinding: { elementId: 'auth' }, endBinding: { elementId: 'redis' } },
    { id: 'e3', type: 'arrow', text: 'SQL', startBinding: { elementId: 'auth' }, endBinding: { elementId: 'db' } },
  ];

  const impact = computeBlastRadius(els, 'auth');
  assert.ok(impact);
  assert.equal(impact.focusName, 'Auth Service');
  assert.ok(impact.upstreamNodeIds.has('gw'));
  assert.ok(impact.downstreamNodeIds.has('redis'));
  assert.ok(impact.downstreamNodeIds.has('db'));
  assert.ok(impact.upstreamEdgeIds.has('e1'));
  assert.ok(impact.downstreamEdgeIds.has('e2'));
  assert.ok(impact.downstreamEdgeIds.has('e3'));
});

test('extractElementTags and computeMapFilterVisibility filter canvas nodes by #tag and explicit tags', () => {
  const els: any[] = [
    { id: 'n1', type: 'rectangle', iconKey: 'service', text: 'Billing #pci', tags: ['tier1'] },
    { id: 'n2', type: 'rectangle', iconKey: 'postgres', text: 'Analytics DB', subtitle: 'BigQuery #warehouse' },
  ];

  assert.deepEqual(extractElementTags(els[0]), ['tier1', 'pci']);
  assert.deepEqual(extractElementTags(els[1]), ['warehouse']);

  const filtered = computeMapFilterVisibility(els, { ...EMPTY_MAP_FILTERS, tags: ['pci'] });
  assert.equal(filtered.active, true);
  assert.equal(filtered.matchedCount, 1);
  assert.ok(filtered.matchingElementIds.has('n1'));
  assert.ok(filtered.dimmedElementIds.has('n2'));
});

