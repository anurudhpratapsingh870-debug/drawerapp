import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultFrameState, DEFAULT_FRAME_TOKENS } from './frameEngine';
import {
  FRAME_UI_TEMPLATES,
  addFramePage,
  applyNestedLayoutToArtboard,
  assignArtboardToPage,
  buildFrameAiContextPacket,
  emitFigmaReadyHtmlBundle,
  ensureFramePages,
  generateDesignMdFromState,
  getVisibleArtboardsForPage,
  importDesignMdIntoTokens,
  instantiateFrameTemplate,
  isDescendantNode,
  parseHtmlTailwindToNodes,
  reparentNodeInArtboard,
  resolveNodeWithTokenBindings,
  unwrapContainer,
  wrapNodesInContainer,
} from './frameStudioPro';
import { summarizeBoardForMcp } from './mcpSuiteEngine';

test('wrap, nested auto-layout, reparent cycle guard, and unwrap work safely', () => {
  const state = createDefaultFrameState();
  const ab = state.artboards[0];
  const targetIds = ab.nodes.slice(0, 2).map((n) => n.id);
  const wrapped = wrapNodesInContainer(ab, targetIds, 'auto-horizontal');
  assert.ok(wrapped);
  const { artboard: withContainer, container } = wrapped!;

  assert.equal(container.isContainer, true);
  assert.equal(container.layoutMode, 'auto-horizontal');
  assert.equal(withContainer.nodes.filter((n) => n.parentId === container.id).length, 2);

  // Cycle prevention: cannot move a container into its own descendant
  const childId = targetIds[0];
  assert.equal(isDescendantNode(withContainer, childId, container.id), true);
  const blocked = reparentNodeInArtboard(withContainer, container.id, childId);
  assert.equal(blocked.nodes.find((n) => n.id === container.id)?.parentId, null);

  // Recursive layout pass keeps non-zero dimensions and hugs height
  const laid = applyNestedLayoutToArtboard(withContainer);
  const updatedContainer = laid.nodes.find((n) => n.id === container.id)!;
  assert.ok(updatedContainer.height >= 40);

  // Unwrap promotes children back cleanly
  const unwrapped = unwrapContainer(laid, container.id);
  assert.equal(unwrapped.nodes.some((n) => n.id === container.id), false);
  assert.equal(unwrapped.nodes.find((n) => n.id === childId)?.parentId, null);
});

test('DESIGN.md export/import round-trips tokens and AI context packet includes accent', () => {
  const state = createDefaultFrameState();
  state.tokens.modes = {
    ...state.tokens.modes!,
    light: { ...state.tokens.modes!.light, accent: '#3957a6', accentText: '#ffffff' },
  };
  const md = generateDesignMdFromState('Billing App', state);
  assert.match(md, /# Billing App — DESIGN\.md/);
  assert.match(md, /#3957a6/i);

  const imported = importDesignMdIntoTokens(md, DEFAULT_FRAME_TOKENS);
  assert.equal(imported.ok, true);
  if (imported.ok) {
    assert.equal(imported.tokens.modes?.light.accent.toLowerCase(), '#3957a6');
  }

  const packet = buildFrameAiContextPacket('Billing App', state);
  assert.match(packet, /accent=#3957a6/i);
  assert.match(packet, /DESIGN SYSTEM/);
});

test('inline token bindings resolve dynamically across light and dark modes', () => {
  const state = createDefaultFrameState();
  const baseNode = {
    ...state.artboards[0].nodes[0],
    tokenBindings: { fill: 'accent', textColor: 'accentText', radius: 'radiusLg' },
  };
  const lightResolved = resolveNodeWithTokenBindings(baseNode, {
    ...state.tokens,
    activeMode: 'light',
  });
  const darkResolved = resolveNodeWithTokenBindings(baseNode, {
    ...state.tokens,
    activeMode: 'dark',
  });
  assert.equal(lightResolved.radius, 16);
  assert.equal(lightResolved.fill, state.tokens.modes?.light.accent);
  assert.equal(darkResolved.fill, state.tokens.modes?.dark.accent);
  assert.notEqual(lightResolved.fill, darkResolved.fill);
});

test('safe HTML/Tailwind parser converts markup into editable token-bound layers and strips scripts', () => {
  const html = `
    <nav><span>Calque</span><span>Docs | Pricing</span></nav>
    <h1>Design at full speed</h1>
    <p>Build responsive interfaces tied to semantic tokens.</p>
    <input name="email" placeholder="you@acme.com" />
    <button class="bg-slate-900 text-white rounded-lg">Get Started</button>
    <script>alert('xss')</script>
    <ul><li>Fast tokens</li><li>Nested flex</li></ul>
  `;
  const parsed = parseHtmlTailwindToNodes(html, {
    tokens: DEFAULT_FRAME_TOKENS,
    snapToTokens: true,
  });
  assert.ok(parsed.nodes.length >= 5);
  assert.equal(parsed.nodes.some((n) => n.type === 'navbar'), true);
  assert.equal(parsed.nodes.some((n) => n.type === 'hero'), true);
  assert.equal(parsed.nodes.some((n) => n.type === 'button' && n.variant === 'primary'), true);
  assert.equal(parsed.nodes.some((n) => n.type === 'list'), true);
  assert.equal(JSON.stringify(parsed.nodes).includes('<script'), false);
});

test('all curated SaaS UI templates instantiate cleanly with active token bindings', () => {
  const state = createDefaultFrameState();
  assert.equal(FRAME_UI_TEMPLATES.length, 8);
  for (const tpl of FRAME_UI_TEMPLATES) {
    const ab = instantiateFrameTemplate(tpl.id, state);
    assert.ok(ab, `Template ${tpl.id} should instantiate`);
    assert.ok(ab!.nodes.length >= 4);
    assert.ok(ab!.width >= 320);
  }
});

test('Figma-ready HTML bundle, multi-page helpers, and enriched MCP serializer work cleanly', () => {
  const base = createDefaultFrameState();
  const md = generateDesignMdFromState('Demo UI', base);
  const withMd = { ...base, designMd: { markdown: md } };
  const figmaHtml = emitFigmaReadyHtmlBundle('Demo UI', withMd);
  assert.match(figmaHtml, /data-layer=/);
  assert.match(figmaHtml, /display:flex/);
  assert.equal(figmaHtml.includes('<script'), false);

  const paged = addFramePage(withMd, 'Explorations');
  const { pages, activePageId } = ensureFramePages(paged);
  assert.equal(pages.length, 2);
  assert.equal(getVisibleArtboardsForPage(paged).length, 0);
  const moved = assignArtboardToPage(paged, paged.artboards[0].id, activePageId);
  assert.equal(getVisibleArtboardsForPage(moved).length, 1);

  const mcp = summarizeBoardForMcp({
    id: 'sc_test',
    title: 'Demo UI',
    appType: 'frame',
    updatedAt: 'now',
    elements: [],
    studioData: { frame: moved },
  });
  const s = mcp.summary as Record<string, unknown>;
  assert.equal(s.pageCount, 2);
  assert.ok(typeof s.designMd === 'string' && (s.designMd as string).includes('DESIGN.md'));
  assert.ok(Array.isArray(s.artboards));
});
