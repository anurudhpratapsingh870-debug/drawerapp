import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { evaluateArchitectureRules } from './architectGovernanceEngine';
import { createExcalidrawElement } from './excalidrawEngine';
import { CANVAS_TEMPLATES } from './canvasTemplates';

test('BUG-SCH-006: evaluateArchitectureRules uses proper singular/plural grammar for 1 component, 1 boundary, and 1 connector', () => {
  const vpc = createExcalidrawElement({
    type: 'rectangle',
    shapeVariant: 'vpc-boundary',
    x: 0,
    y: 0,
    id: 'vpc_1',
    width: 400,
    height: 240,
    text: 'Prod VPC',
  });
  const svc = createExcalidrawElement({
    type: 'rectangle',
    x: 40,
    y: 40,
    id: 'svc_1',
    width: 180,
    height: 80,
    text: 'API Gateway\nNode.js',
  });
  const edge = createExcalidrawElement({
    type: 'arrow',
    x: 220,
    y: 80,
    id: 'edge_1',
    width: 80,
    height: 0,
    text: 'HTTPS',
    startBinding: { elementId: 'svc_1', focus: 0, gap: 4 },
  });

  const checks = evaluateArchitectureRules([vpc, svc, edge]);
  const meta = checks.find((c) => c.id === 'rule_metadata');
  const proto = checks.find((c) => c.id === 'rule_protocols');
  const bound = checks.find((c) => c.id === 'rule_boundary');
  assert.ok(meta && proto && bound);
  assert.doesNotMatch(meta.detail, /All 1 components specify|1 component\(s\)/);
  assert.doesNotMatch(proto.detail, /All 1 connectors specify|1 connector\(s\)/);
  assert.doesNotMatch(bound.detail, /zone\(s\)/);
});

test('BUG-WS-010: Blank Canvas template uses Calque branding instead of legacy vellum sheet copy', () => {
  const blank = CANVAS_TEMPLATES.find((t) => t.id === 'blank');
  assert.ok(blank);
  assert.doesNotMatch(blank.description, /vellum sheet/i);
  assert.match(blank.description, /Calque canvas/i);

  const tplSrc = fs.readFileSync('src/components/TemplateStudioView.tsx', 'utf8');
  assert.equal(/Fresh vellum sheet/i.test(tplSrc), false);
});

test('BUG-DCK-004 & Wave 5 Motion: public 404 routes share RouteUnavailableCard and CSS enforces prefers-reduced-motion', () => {
  const deckPub = fs.readFileSync('src/components/deck/DeckPublicRoutes.tsx', 'utf8');
  const embedSrc = fs.readFileSync('src/components/embed/InteractiveEmbedViewer.tsx', 'utf8');
  const css = fs.readFileSync('src/index.css', 'utf8');
  assert.match(deckPub, /RouteUnavailableCard/);
  assert.match(embedSrc, /RouteUnavailableCard/);
  assert.equal(/text-amber-400/.test(embedSrc), false);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /animation-duration:\s*0\.01ms\s*!important/);
});
