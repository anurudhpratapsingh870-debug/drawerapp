import test from 'node:test';
import assert from 'node:assert/strict';
import type { ExcalidrawElement } from '../types/excalidraw';
import {
  analyzeDslDiagnostics,
  formatArchitectDsl,
  getDslHoverDoc,
  computeDslLineDiff,
  resolveElementIdAtDslLine,
} from './architectDslLsp';
import { parseArchitectDsl } from './architectDslEngine';

test('analyzeDslDiagnostics flags unclosed quotes, brackets, braces, unknown colors, and duplicate IDs', () => {
  const broken = [
    'VPC [color: magenta {',
    '  API [icon: gateway, label: "Auth]',
    '  API [icon: service]',
    '  DB [icon: postgres]',
  ].join('\n');

  const diags = analyzeDslDiagnostics(broken);
  const codes = new Set(diags.map((d) => d.code));
  assert.ok(codes.has('DSL-BRACKET'), 'expected unclosed bracket error');
  assert.ok(codes.has('DSL-QUOTE'), 'expected unclosed quote error');
  assert.ok(codes.has('DSL-BRACE-OPEN'), 'expected unclosed brace error');
  assert.ok(codes.has('DSL-COLOR'), 'expected unknown color warning');
  assert.ok(codes.has('DSL-DUP-ID'), 'expected duplicate node ID warning');
});

test('analyzeDslDiagnostics emits clean zero-error result for valid cloud DSL', () => {
  const valid = [
    'type cloud',
    'direction right',
    'VPC [color: blue] {',
    '  API [icon: gateway, subtitle: "Envoy"]',
    '  DB [icon: postgres, subtitle: "PG 16"]',
    '}',
    'API > DB: SQL',
  ].join('\n');

  const diags = analyzeDslDiagnostics(valid);
  const errors = diags.filter((d) => d.severity === 'error');
  assert.equal(errors.length, 0);
});

test('formatArchitectDsl is idempotent and normalizes indentation and arrow spacing', () => {
  const messy = [
    'type cloud',
    '',
    '',
    'VPC [color: blue]{',
    'API [icon: gateway, label: "A > B"]',
    'DB [icon: postgres]',
    '}',
    'API>DB: SQL',
    'API<>DB: Sync',
  ].join('\n');

  const once = formatArchitectDsl(messy);
  const twice = formatArchitectDsl(once);
  assert.equal(once, twice, 'formatter must be idempotent');
  assert.match(once, /VPC \[color: blue\] \{/);
  assert.match(once, /^  API \[icon: gateway, label: "A > B"\]$/m);
  assert.match(once, /^API > DB: SQL$/m);
  assert.match(once, /^API <> DB: Sync$/m);
});

test('getDslHoverDoc returns docs for directives, attributes, declared nodes, and connectors', () => {
  const code = [
    'type cloud',
    'VPC [color: blue] {',
    '  API [icon: gateway, color: blue]',
    '  DB [icon: postgres]',
    '}',
    'API > DB: SQL',
  ].join('\n');
  const parsed = parseArchitectDsl(code);

  const dir = getDslHoverDoc('type cloud', 2, parsed);
  assert.equal(dir?.kind, 'directive');

  const attr = getDslHoverDoc('  API [icon: gateway, color: blue]', 23, parsed);
  assert.equal(attr?.kind, 'attribute');
  assert.equal(attr?.symbol, 'color:');

  const node = getDslHoverDoc('API > DB: SQL', 1, parsed);
  assert.equal(node?.kind, 'node');
  assert.match(node?.detail ?? '', /1 out/);

  const arrow = getDslHoverDoc('API > DB: SQL', 5, parsed);
  assert.equal(arrow?.kind, 'connector');
});

test('computeDslLineDiff reports exact added and removed line counts', () => {
  const base = 'API [icon: gateway]\nDB [icon: postgres]\nAPI > DB: SQL';
  const next = 'API [icon: gateway]\nCache [icon: redis]\nDB [icon: postgres]\nAPI > Cache: TCP\nCache > DB: Read';

  const diff = computeDslLineDiff(base, next);
  assert.equal(diff.removed, 1);
  assert.equal(diff.added, 3);
  assert.ok(diff.lines.some((l) => l.kind === 'added' && l.text.includes('Cache')));
  assert.ok(diff.lines.some((l) => l.kind === 'removed' && l.text.includes('API > DB')));
});

test('resolveElementIdAtDslLine matches dslKey and element text case-insensitively', () => {
  const elements: ExcalidrawElement[] = [
    {
      id: 'el_api',
      type: 'rectangle',
      x: 0,
      y: 0,
      width: 100,
      height: 60,
      angle: 0,
      strokeColor: '#000',
      backgroundColor: '#fff',
      fillStyle: 'solid',
      strokeWidth: 2,
      strokeStyle: 'solid',
      roughness: 0,
      opacity: 100,
      roundness: true,
      seed: 1,
      version: 1,
      isDeleted: false,
      dslKey: 'API',
      text: 'Gateway',
    },
    {
      id: 'el_cache',
      type: 'rectangle',
      x: 200,
      y: 0,
      width: 100,
      height: 60,
      angle: 0,
      strokeColor: '#000',
      backgroundColor: '#fff',
      fillStyle: 'solid',
      strokeWidth: 2,
      strokeStyle: 'solid',
      roughness: 0,
      opacity: 100,
      roundness: true,
      seed: 2,
      version: 1,
      isDeleted: false,
      text: 'Redis',
    },
  ];

  assert.equal(resolveElementIdAtDslLine('  API [icon: gateway]', elements), 'el_api');
  assert.equal(resolveElementIdAtDslLine('redis > db', elements), 'el_cache');
  assert.equal(resolveElementIdAtDslLine('// comment', elements), null);
});
