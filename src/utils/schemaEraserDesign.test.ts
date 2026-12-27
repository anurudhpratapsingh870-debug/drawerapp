import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  IDENTITY_COLOR_NAMES,
  BADGE_ANCHORS,
  deriveDiagramSurface,
} from './schemaColorEngine';
import {
  SchemaActionRegistry,
  fuzzyScoreText,
  recordRecentCommandId,
} from './schemaActionRegistry';
import {
  BUILTIN_SCHEMA_ICONS,
  SCHEMA_ICON_PACKS,
  resolveSchemaIcon,
  filterSchemaIcons,
  type SchemaIconPackId,
} from '../../packages/icons/src';
import { sanitizeSvgFailClosed } from '../../packages/icons/scripts/sanitize-svg';
import { computeAdaptivePitch } from '../components/architect/eraser/SchemaCanvasBackground';

describe('schemaColorEngine — deriveDiagramSurface', () => {
  it('supports all 11 named identity colors across pastel/bold/outline in Light and Dark modes', () => {
    assert.equal(IDENTITY_COLOR_NAMES.length, 11);
    assert.equal(BADGE_ANCHORS.length, 9);

    for (const color of IDENTITY_COLOR_NAMES) {
      for (const variant of ['pastel', 'bold', 'outline'] as const) {
        for (const theme of ['light', 'dark'] as const) {
          const surface = deriveDiagramSurface(color, { variant, theme, styleMode: 'shadow' });
          assert.ok(surface.border.length > 0, `border missing for ${color}/${variant}/${theme}`);
          assert.ok(surface.text.startsWith('#'), `text hex missing for ${color}/${variant}/${theme}`);
          assert.ok(surface.strokeWidth > 0);
          assert.ok(surface.offsetShadow, 'shadow mode should produce offsetShadow');
          if (variant === 'outline') {
            assert.equal(surface.shapeFill, 'transparent');
            assert.equal(surface.groupFill, 'transparent');
          } else {
            assert.notEqual(surface.shapeFill, 'transparent');
          }
        }
      }
    }
  });

  it('omits offsetShadow for plain and watercolor styleModes', () => {
    const plain = deriveDiagramSurface('blue', { styleMode: 'plain' });
    const wc = deriveDiagramSurface('purple', { styleMode: 'watercolor' });
    assert.equal(plain.offsetShadow, undefined);
    assert.equal(wc.offsetShadow, undefined);
  });

  it('accepts 3-digit and 6-digit hex inputs and falls back safely on invalid color strings', () => {
    const hex6 = deriveDiagramSurface('#2866DF', { variant: 'pastel', theme: 'light' });
    const hex3 = deriveDiagramSurface('#0aF', { variant: 'bold', theme: 'dark' });
    const invalid = deriveDiagramSurface('not-a-color', { variant: 'pastel', theme: 'light' });
    assert.match(hex6.shapeFill, /^hsl\(/);
    assert.match(hex3.border, /^hsl\(/);
    assert.equal(invalid.shapeFill, deriveDiagramSurface('white', { variant: 'pastel', theme: 'light' }).shapeFill);
  });

  it('uses crisp white text on saturated bold fills and graphite/snow text on pastel fills', () => {
    assert.equal(deriveDiagramSurface('blue', { variant: 'bold', theme: 'light' }).text, '#FFFFFF');
    assert.equal(deriveDiagramSurface('white', { variant: 'bold', theme: 'light' }).text, '#242424');
    assert.equal(deriveDiagramSurface('blue', { variant: 'pastel', theme: 'light' }).text, '#242424');
    assert.equal(deriveDiagramSurface('blue', { variant: 'pastel', theme: 'dark' }).text, '#ECEEF2');
  });
});

describe('SchemaActionRegistry', () => {
  it('filters by visibility, group, search keywords, and guards disabled execution', () => {
    const ran: string[] = [];
    const registry = new SchemaActionRegistry([
      {
        id: 'export',
        label: 'Export Diagram',
        group: 'file',
        keywords: ['svg', 'vsdx', 'pptx'],
        shortcut: ['⌘', 'E'],
        execute: () => ran.push('export'),
      },
      {
        id: 'hidden',
        label: 'Hidden Action',
        group: 'tools',
        isVisible: () => false,
        execute: () => ran.push('hidden'),
      },
      {
        id: 'locked',
        label: 'Locked Action',
        group: 'governance',
        isDisabled: () => true,
        execute: () => ran.push('locked'),
      },
    ]);

    assert.equal(registry.getAll().length, 2);
    assert.equal(registry.getByGroup('file').length, 1);
    assert.equal(registry.search('vsdx').length, 1);
    assert.equal(registry.search('hidden').length, 0);

    assert.equal(registry.execute('export'), true);
    assert.equal(registry.execute('hidden'), false);
    assert.equal(registry.execute('locked'), false);
    assert.equal(registry.execute('missing'), false);
    assert.deepEqual(ran, ['export']);
  });

  it('ranks fuzzy subsequence and prefix matches accurately and tracks recent command IDs', () => {
    assert.ok(fuzzyScoreText('export', 'Export Diagram') > fuzzyScoreText('edgm', 'Export Diagram'));
    assert.ok(fuzzyScoreText('exdg', 'Export Diagram') > 0);
    assert.equal(fuzzyScoreText('zzz', 'Export Diagram'), 0);

    const registry = new SchemaActionRegistry([
      { id: 'a', label: 'Open Documentation', group: 'view', execute: () => {} },
      { id: 'b', label: 'Export Diagram', group: 'file', keywords: ['svg'], execute: () => {} },
      { id: 'c', label: 'Toggle Inspector', group: 'view', execute: () => {} },
    ]);

    const hits = registry.search('exd');
    assert.equal(hits[0]?.id, 'b');

    let recent: string[] = [];
    recent = recordRecentCommandId(recent, 'a');
    recent = recordRecentCommandId(recent, 'b');
    recent = recordRecentCommandId(recent, 'c');
    recent = recordRecentCommandId(recent, 'd');
    recent = recordRecentCommandId(recent, 'e');
    recent = recordRecentCommandId(recent, 'f');
    recent = recordRecentCommandId(recent, 'b');
    assert.deepEqual(recent, ['b', 'f', 'e', 'd', 'c']);
  });
});

describe('computeAdaptivePitch', () => {
  it('steps pitch up cleanly when zoomed out to avoid moiré noise', () => {
    assert.equal(computeAdaptivePitch(20, 10), 80);
    assert.equal(computeAdaptivePitch(20, 20), 80);
    assert.equal(computeAdaptivePitch(20, 25), 40);
    assert.equal(computeAdaptivePitch(20, 49), 40);
    assert.equal(computeAdaptivePitch(20, 50), 20);
    assert.equal(computeAdaptivePitch(20, 100), 20);
    assert.equal(computeAdaptivePitch(20, 800), 20);
  });
});

describe('packages/icons — 8-pack catalog & resolver', () => {
  it('populates all 8 icon packs with valid offline SVGs', () => {
    const requiredPacks: SchemaIconPackId[] = [
      'general',
      'tech-logos',
      'aws',
      'azure',
      'gcp',
      'oci',
      'k8s',
      'network',
    ];
    assert.equal(SCHEMA_ICON_PACKS.length, 8);
    for (const pack of requiredPacks) {
      const { builtin } = filterSchemaIcons('', pack);
      assert.ok(builtin.length >= 4, `Pack "${pack}" should have >= 4 built-in icons, got ${builtin.length}`);
      for (const icon of builtin) {
        assert.ok(icon.bodySvg.trim().length > 0, `Icon ${icon.id} has empty bodySvg`);
      }
    }
    assert.ok(BUILTIN_SCHEMA_ICONS.length >= 60);
  });

  it('resolves aliases, dark-mode accent swaps, custom team overrides, and missing fallback', () => {
    assert.equal(resolveSchemaIcon('gw').key, 'aws-api-gateway');
    assert.equal(resolveSchemaIcon('pg').key, 'postgres');
    assert.equal(resolveSchemaIcon('k8s').key, 'k8s-pod');
    assert.equal(resolveSchemaIcon('lb').key, 'net-lb');

    const missing = resolveSchemaIcon('definitely-not-an-icon-xyz');
    assert.equal(missing.kind, 'missing');

    const override = resolveSchemaIcon('server', {
      customIcons: [
        { id: 'c1', name: 'server', svgSanitized: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/></svg>' },
      ],
    });
    assert.equal(override.kind, 'custom');
    assert.equal(override.custom?.id, 'c1');

    const { custom } = filterSchemaIcons('my-brand', 'custom', [
      { id: 'c2', name: 'my-brand-logo', svgSanitized: '<svg viewBox="0 0 24 24"><rect width="20" height="20"/></svg>' },
    ]);
    assert.equal(custom.length, 1);
  });
});

describe('sanitizeSvgFailClosed', () => {
  it('accepts clean SVG and prefixes internal <defs> IDs consistently', () => {
    const res = sanitizeSvgFailClosed(
      '<svg viewBox="0 0 24 24"><defs><linearGradient id="g1"><stop offset="0"/></linearGradient></defs><rect fill="url(#g1)" width="24" height="24"/></svg>',
      { idPrefix: 'teamA' }
    );
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.viewBox, '0 0 24 24');
      assert.match(res.svg, /id="teamA_g1"/);
      assert.match(res.svg, /url\(#teamA_g1\)/);
    }
  });

  it('strips scripts, foreignObject, inline event handlers, javascript: hrefs, and external url() refs', () => {
    const dirty =
      '<svg viewBox="0 0 24 24" onload="alert(1)"><script>alert(2)</script><foreignObject><div>x</div></foreignObject><a href="javascript:alert(3)"><rect fill="url(https://evil.test/x.svg#a)" width="10" height="10" onerror="boom()"/></a></svg>';
    const res = sanitizeSvgFailClosed(dirty);
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.doesNotMatch(res.svg, /<script/i);
      assert.doesNotMatch(res.svg, /foreignObject/i);
      assert.doesNotMatch(res.svg, /onload|onerror/i);
      assert.doesNotMatch(res.svg, /javascript:/i);
      assert.doesNotMatch(res.svg, /https:\/\/evil\.test/i);
    }
  });

  it('rejects empty, non-SVG, and oversized payloads', () => {
    assert.equal(sanitizeSvgFailClosed('').ok, false);
    assert.equal(sanitizeSvgFailClosed('<div>not svg</div>').ok, false);
    assert.equal(sanitizeSvgFailClosed('<svg>' + 'a'.repeat(300) + '</svg>', { maxBytes: 100 }).ok, false);
  });
});
