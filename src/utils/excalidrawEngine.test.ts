import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createExcalidrawElement,
  getNormalizedBounds,
  hitTestElement,
  parseMermaidToExcalidraw,
  serializeToExcalidrawJSON,
  parseExcalidrawJSON,
  exportElementsToSVGString,
  generateLocalWireframeCode,
  exportFramesToPresentationDeck,
  layoutElementsInPattern,
  parseTableOrListToElements,
  computeSceneAnalytics,
  exportSceneToMarkdownSpec,
  createExecutiveStampElement,
} from './excalidrawEngine';

test('createExcalidrawElement assigns deterministic seed and official schema defaults', () => {
  const el = createExcalidrawElement({
    id: 'node_alpha',
    type: 'rectangle',
    x: 100,
    y: 200,
    text: 'API Gateway',
  });
  assert.equal(el.id, 'node_alpha');
  assert.equal(el.type, 'rectangle');
  assert.equal(el.fillStyle, 'hachure');
  assert.equal(el.roughness, 1);
  assert.ok(el.seed > 0);
});

test('getNormalizedBounds and hitTestElement handle negative drag dimensions properly', () => {
  const el = createExcalidrawElement({
    id: 'neg_box',
    type: 'rectangle',
    x: 300,
    y: 300,
    width: -100,
    height: -80,
  });
  const bounds = getNormalizedBounds(el);
  assert.equal(bounds.minX, 200);
  assert.equal(bounds.minY, 220);
  assert.equal(bounds.maxX, 300);
  assert.equal(bounds.maxY, 300);

  assert.equal(hitTestElement(el, { x: 250, y: 260 }), true);
  assert.equal(hitTestElement(el, { x: 50, y: 50 }), false);
});

test('parseMermaidToExcalidraw compiles flowchart syntax into nodes and bound arrows', () => {
  const mermaid = `flowchart LR
    A[Web Client] --> B{Auth Router}
    B -->|Valid JWT| C([Cloud Database])
    B -.->|Invalid| D[Error Handler]`;

  const elements = parseMermaidToExcalidraw(mermaid, {
    roughness: 1,
    fillStyle: 'hachure',
    colorScheme: 'pastel',
  });

  const nodes = elements.filter((e) => e.type !== 'arrow');
  const arrows = elements.filter((e) => e.type === 'arrow');

  assert.equal(nodes.length, 4);
  assert.equal(arrows.length, 3);

  const authNode = nodes.find((n) => n.text === 'Auth Router');
  assert.ok(authNode);
  assert.equal(authNode.type, 'diamond');

  const dashedArrow = arrows.find((a) => a.strokeStyle === 'dashed');
  assert.ok(dashedArrow);
});

test('serializeToExcalidrawJSON and parseExcalidrawJSON round-trip v2 schema accurately', () => {
  const original = [
    createExcalidrawElement({ id: 'el_1', type: 'rectangle', x: 40, y: 60, text: 'Frontend' }),
    createExcalidrawElement({ id: 'el_2', type: 'sticky', x: 260, y: 60, text: 'Sprint Goal' }),
  ];

  const json = serializeToExcalidrawJSON(original, {
    viewBackgroundColor: '#f8f9fa',
    theme: 'light',
  });
  const parsed = parseExcalidrawJSON(json);

  assert.equal(parsed.elements.length, 2);
  assert.equal(parsed.elements[0].text, 'Frontend');
  assert.equal(parsed.appState.viewBackgroundColor, '#f8f9fa');
});

test('exportElementsToSVGString and generateLocalWireframeCode produce valid output across languages', () => {
  const elements = [
    createExcalidrawElement({ id: 'w1', type: 'rectangle', x: 50, y: 50, text: 'SaaS Billing Portal' }),
    createExcalidrawElement({ id: 'w2', type: 'rectangle', x: 250, y: 50, text: 'Invoice History' }),
  ];

  const svg = exportElementsToSVGString(elements, '#ffffff');
  assert.ok(svg.startsWith('<svg'));
  assert.ok(svg.includes('SaaS Billing Portal'));

  const reactCode = generateLocalWireframeCode(elements, 'react-tailwind', 'light');
  assert.ok(reactCode.includes('export default function WireframeGeneratedView'));

  const pythonCode = generateLocalWireframeCode(elements, 'python-streamlit', 'dark');
  assert.ok(pythonCode.includes('import streamlit as st'));

  const deck = exportFramesToPresentationDeck('Q4 Architecture Review', elements, '#ffffff');
  assert.ok(deck.includes('Q4 Architecture Review'));
  assert.ok(deck.includes('SLIDE 01'));
});

test('hitTestElement accounts for element rotation around center', () => {
  const rotatedBar = createExcalidrawElement({
    id: 'rot_bar',
    type: 'rectangle',
    x: 100,
    y: 180,
    width: 200,
    height: 40,
    angle: Math.PI / 2, // 90 deg rotation around center (200, 200) -> vertical 40x200 bar
  });

  // Top tip of the rotated vertical bar (200, 120) should hit
  assert.equal(hitTestElement(rotatedBar, { x: 200, y: 120 }), true);
  // Original unrotated right edge (290, 200) is now outside the rotated bar
  assert.equal(hitTestElement(rotatedBar, { x: 290, y: 200 }), false);
});

test('exportElementsToSVGString renders diamonds, ellipses, freedraw, arrows, rotation, and multiline text', () => {
  const elements = [
    createExcalidrawElement({
      id: 'd1',
      type: 'diamond',
      x: 40,
      y: 40,
      width: 120,
      height: 80,
      angle: 0.25,
      text: 'Route\nDecision',
    }),
    createExcalidrawElement({
      id: 'e1',
      type: 'ellipse',
      x: 200,
      y: 40,
      width: 100,
      height: 60,
      text: 'Cache',
    }),
    createExcalidrawElement({
      id: 'f1',
      type: 'freedraw',
      x: 50,
      y: 160,
      width: 80,
      height: 40,
      points: [
        { x: 0, y: 0 },
        { x: 40, y: 20 },
        { x: 80, y: 10 },
      ],
    }),
    createExcalidrawElement({
      id: 'a1',
      type: 'arrow',
      x: 160,
      y: 80,
      width: 40,
      height: 0,
      points: [
        { x: 0, y: 0 },
        { x: 40, y: 0 },
      ],
    }),
  ];

  const svg = exportElementsToSVGString(elements, '#fbfbf9');
  assert.ok(svg.includes('<polygon'));
  assert.ok(svg.includes('<ellipse'));
  assert.ok(svg.includes('<path d="M 50 160 L 90 180 L 130 170"'));
  assert.ok(svg.includes('<line x1="160" y1="80" x2="200" y2="80"'));
  assert.ok(svg.includes('rotate('));
  assert.ok(svg.includes('<tspan'));
  assert.ok(svg.includes('Decision'));
});

test('layoutElementsInPattern, parseTableOrListToElements, computeSceneAnalytics, exportSceneToMarkdownSpec, and createExecutiveStampElement work accurately', () => {
  const tableEls = parseTableOrListToElements('Phase | Owner\nDiscovery | Dr. Vance\nReview | M. Chen', 100, 100);
  assert.equal(tableEls.length, 6);
  assert.equal(tableEls[0].text, 'Phase');
  assert.equal(tableEls[3].text, 'Dr. Vance');

  const laidOut = layoutElementsInPattern(tableEls, tableEls.map((e) => e.id), 'radial');
  assert.equal(laidOut.length, 6);
  assert.notEqual(laidOut[1].x, tableEls[1].x);

  const stamp = createExecutiveStampElement('approved', 240, 180);
  assert.ok(stamp.text?.startsWith('APPROVED'));

  const analytics = computeSceneAnalytics([...laidOut, { ...stamp, votes: 4 }]);
  assert.equal(analytics.totalElements, 7);
  assert.equal(analytics.totalVotes, 4);
  assert.ok(analytics.totalWords >= 5);

  const md = exportSceneToMarkdownSpec('Clinical Triage Board', [...laidOut, { ...stamp, votes: 4 }], []);
  assert.ok(md.includes('# Clinical Triage Board'));
  assert.ok(md.includes('[+4 votes]'));
});


