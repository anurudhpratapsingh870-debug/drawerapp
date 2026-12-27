import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseFreeformEraserdiagram,
  renderFreeformToSvg,
  resolveDiagramColor,
  serializeFreeformForEraserdiagram,
  validateFreeformDiagramJson,
} from './freeformDiagramEngine.ts';
import {
  compileBpmnToXml,
  formatBpmnDsl,
  layoutBpmnDiagram,
  parseBpmnDsl,
  renderBpmnToSvg,
} from './bpmnDslEngine.ts';
import {
  ICON_PACKS,
  resolveIconByName,
  sanitizeCustomSvg,
  searchIcons,
} from './iconCatalogEngine.ts';
import {
  convertDslToFreeformDiagram,
  detectCanonicalDiagramType,
  parseAnyDiagram,
  reconcileLayoutOverrides,
  resetLayoutOverrides,
} from './dslFacade.ts';

test('Freeform diagram validator checks all tags, dividers, refs, and .eraserdiagram round-trip', () => {
  const valid = {
    title: 'Checkout',
    elements: [
      { tag: 'Shape', id: 'web', shape: 'rectangle', x: 0, y: 72, width: 150, height: 60, color: 'purple', icon: 'monitor', texts: [{ text: 'Web app' }] },
      { tag: 'Group', id: 'backend', x: 220, y: 0, width: 400, height: 200, color: 'blue', title: { text: 'Backend', icon: 'server' } },
      { tag: 'Icon', id: 'api', icon: 'node', size: 'md', x: 280, y: 80, containerId: 'backend', texts: [{ text: 'API' }] },
      { tag: 'Divider', id: 'trust', x: 300, y: 0, start: [300, 0], end: [300, 320], bend: 60, label: 'Trust boundary', lineStyle: 'dashed', color: 'red' },
      { tag: 'Relationship', from: 'web', to: 'api', label: 'HTTPS', startArrowhead: null, endArrowhead: 'arrow', lineStyle: 'solid', connectorStyle: 'elbow' },
    ],
  };

  const checked = validateFreeformDiagramJson(valid);
  assert.equal(checked.ok, true);
  assert.equal(checked.issues.length, 0);

  const serialized = serializeFreeformForEraserdiagram(checked.diagram!);
  assert.ok(serialized.startsWith('freeform-diagram\n\n{'));
  const reparsed = parseFreeformEraserdiagram(serialized);
  assert.equal(reparsed.ok, true);
  assert.equal(reparsed.diagram?.elements.length, 5);

  const svgLight = renderFreeformToSvg(checked.diagram!, { theme: 'light' });
  const svgDark = renderFreeformToSvg(checked.diagram!, { theme: 'dark' });
  assert.ok(svgLight.includes('<svg') && svgLight.includes('Checkout'));
  assert.ok(svgDark.includes('#0f1115'));

  // Invalid relationship target must error
  const bad = validateFreeformDiagramJson({
    elements: [{ tag: 'Relationship', from: 'web', to: 'missing' }],
  });
  assert.equal(bad.ok, false);
  assert.ok(bad.issues.some((i) => i.severity === 'error'));

  // Dark-mode color adaptation produces distinct darker fill vs light mode
  const lightBlue = resolveDiagramColor('#3b82f6', 'light');
  const darkBlue = resolveDiagramColor('#3b82f6', 'dark');
  assert.notEqual(lightBlue.fill, darkBlue.fill);
});

test('BPMN DSL parses pools, lanes, events, gateways, flows, ignores pool-targeted edges, formats, and exports XML', () => {
  const dsl = `
title Order Fulfillment
direction right
layout sequential

Customer [color: blue] {
  Buyer {
    Order Placed [type: event]
    Pay Invoice
  }
}
Ops [color: green] {
  Warehouse {
    In Stock? [type: gateway]
    Ship Order
  }
}

Order Placed > Pay Invoice: Submit
Pay Invoice --> In Stock?: Notify
Customer > Ops: Invalid pool edge
`;
  const parsed = parseBpmnDsl(dsl);
  assert.equal(parsed.title, 'Order Fulfillment');
  assert.equal(parsed.layout, 'sequential');
  assert.equal(parsed.pools.length, 2);
  assert.equal(parsed.pools[0].lanes[0].color, 'blue');
  // Pool-to-pool connection must be ignored with a warning diagnostic
  assert.equal(parsed.connections.length, 2);
  assert.ok(parsed.diagnostics.some((d) => d.severity === 'warning' && d.message.includes('Ignored BPMN connection')));
  assert.equal(parsed.connections[1].flowType, 'message');

  const layout = layoutBpmnDiagram(parsed);
  assert.equal(layout.objects.length, 4);
  // Sequential layout assigns strictly increasing horizontal X across lanes
  assert.ok(layout.objects[2].x > layout.objects[1].x);

  const formatted = formatBpmnDsl(dsl);
  assert.ok(formatted.includes('layout sequential'));
  assert.ok(formatted.includes('Pay Invoice --> In Stock?: Notify'));

  const xml = compileBpmnToXml(parsed);
  assert.ok(xml.includes('<bpmn:definitions') && xml.includes('<bpmndi:BPMNDiagram'));
  assert.ok(renderBpmnToSvg(parsed, { theme: 'dark' }).includes('<svg'));
});

test('Icon catalog covers all 8 unified packs and SVG sanitizer strips XSS vectors', () => {
  assert.deepEqual([...ICON_PACKS], ['general', 'tech-logos', 'aws', 'azure', 'gcp', 'oci', 'k8s', 'network']);
  const aws = searchIcons('lambda', 'aws');
  assert.equal(aws.builtin.length, 1);
  assert.equal(aws.builtin[0].id, 'aws-lambda');

  const unsafe = `<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(2)</script><foreignObject><div>x</div></foreignObject><a href="javascript:evil()"><circle cx="12" cy="12" r="6" onclick="boom()"/></a></svg>`;
  const clean = sanitizeCustomSvg(unsafe);
  assert.equal(clean.ok, true);
  if (clean.ok) {
    assert.ok(!/script|foreignObject|onload|onclick|javascript:/i.test(clean.svg));
    assert.ok(clean.svg.includes('<circle'));
  }

  const resolvedCustom = resolveIconByName('acme-logo', [
    { id: 'c1', name: 'acme-logo', svgSanitized: '<svg></svg>', createdAt: new Date().toISOString() },
  ]);
  assert.equal(resolvedCustom?.kind, 'custom');
});

test('Unified DSL facade detects types, converts DSL to Freeform JSON, and reconciles layout overrides', () => {
  assert.equal(detectCanonicalDiagramType('freeform-diagram\n\n{"elements":[]}'), 'freeform-diagram');
  assert.equal(detectCanonicalDiagramType('layout sequential\nPool { Lane { Task [type: activity] } }'), 'bpmn-diagram');

  const archDsl = `
title Edge Stack
VPC [color: blue] {
  API [icon: node]
  DB [icon: postgres]
}
Client [icon: monitor] > API: HTTPS
API > DB: SQL
`;
  const parsed = parseAnyDiagram(archDsl);
  assert.equal(parsed.ok, true);
  assert.ok(parsed.nodeCount >= 2);

  const freeform = convertDslToFreeformDiagram(archDsl);
  assert.equal(validateFreeformDiagramJson(freeform).ok, true);
  assert.ok(freeform.elements.some((e) => e.tag === 'Group'));
  assert.ok(freeform.elements.some((e) => e.tag === 'Relationship'));

  const reconciled = reconcileLayoutOverrides(
    { keepMe: { dx: 24, dy: 12 }, dropMe: { dx: 99 } },
    ['keepMe', 'other']
  );
  assert.deepEqual(reconciled, { keepMe: { dx: 24, dy: 12 } });
  assert.deepEqual(resetLayoutOverrides(), {});
});
