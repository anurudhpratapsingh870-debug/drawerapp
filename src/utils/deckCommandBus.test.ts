import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createBlankDeckState,
  getContrastRatio,
  getWcagBadge,
  isDarkHex,
  pickBestContrastInk,
  shuffleDeckPalette,
} from './deckCanvas';
import { DeckTransactionManager, executeDeckCommand } from './deckCommandBus';
import {
  DECK_MCP_TOOLS,
  executeDeckMcpToolCall,
  runDeterministicSlideCritic,
} from './deckMcpTools';

test('WCAG contrast helpers, luminance check, and shuffleDeckPalette work accurately', () => {
  assert.equal(isDarkHex('#0c1020'), true);
  assert.equal(isDarkHex('#ffffff'), false);
  assert.ok(getContrastRatio('#000000', '#ffffff') >= 20);
  assert.equal(getWcagBadge(getContrastRatio('#181a1f', '#ffffff')), 'AAA');
  assert.equal(getWcagBadge(1.4), 'Low');
  assert.equal(pickBestContrastInk('#0c1020'), '#f4f6fb');
  assert.equal(pickBestContrastInk('#ffffff'), '#181a1f');

  const base = createBlankDeckState('Q1 Review');
  const shuffled = shuffleDeckPalette(base);
  assert.notEqual(shuffled.state.slides[0].backgroundColor, base.slides[0].backgroundColor);
  assert.ok(shuffled.preset.id);
});

test('DeckTransactionManager collapses multi-step AI turns into 1 atomic undo/redo step', () => {
  const base = createBlankDeckState('Atomic Deck');
  const slideId = base.slides[0].id;
  const tx = new DeckTransactionManager(base);

  tx.beginTx('AI slide makeover');
  const bgRes = tx.execute({
    type: 'slide.set_background',
    slideId,
    backgroundColor: '#0e1324',
    autoContrast: true,
  });
  assert.equal(bgRes.ok, true);

  const elRes = tx.execute({
    type: 'element.create',
    slideId,
    kind: 'text',
    props: { text: 'Added via MCP' },
  });
  assert.equal(elRes.ok, true);

  const committed = tx.commitTx();
  assert.ok(committed);
  assert.equal(committed.commandCount, 2);
  assert.equal(tx.getUndoDepth(), 1);
  assert.equal(tx.getState().slides[0].backgroundColor, '#0e1324');
  assert.equal(tx.getState().slides[0].elements?.length, 3);

  // Single undo reverts BOTH background & newly created element
  tx.undo();
  assert.equal(tx.getState().slides[0].backgroundColor, '#ffffff');
  assert.equal(tx.getState().slides[0].elements?.length, 2);

  // Single redo restores both
  tx.redo();
  assert.equal(tx.getState().slides[0].backgroundColor, '#0e1324');
  assert.equal(tx.getState().slides[0].elements?.length, 3);

  // Rollback discards uncommitted open transaction
  tx.beginTx('Bad run');
  tx.execute({ type: 'slide.add', blank: true });
  assert.equal(tx.getState().slides.length, 2);
  assert.equal(tx.rollbackTx(), true);
  assert.equal(tx.getState().slides.length, 1);
});

test('Command Bus enforces Brand Lock guardrails against off-brand colors and fonts', () => {
  const base = createBlankDeckState('Locked Brand Deck');
  const slideId = base.slides[0].id;
  const elId = base.slides[0].elements![0].id;

  const rejected = executeDeckCommand(
    base,
    { type: 'text.set_style', slideId, elementId: elId, color: '#ff00ff' },
    { enforceBrandLock: true, allowedColors: ['#181a1f', '#3b4be0'], allowedFonts: ['DM Sans'] }
  );
  assert.equal(rejected.ok, false);
  assert.match(rejected.error || '', /Brand lock/);

  const accepted = executeDeckCommand(
    base,
    { type: 'text.set_style', slideId, elementId: elId, color: '#3b4be0', fontFamily: 'DM Sans' },
    { enforceBrandLock: true, allowedColors: ['#181a1f', '#3b4be0'], allowedFonts: ['DM Sans'] }
  );
  assert.equal(accepted.ok, true);
});

test('MCP tool catalog exposes valid JSON schemas and critic auto-fixes low contrast', () => {
  assert.ok(DECK_MCP_TOOLS.length >= 28);
  for (const tool of DECK_MCP_TOOLS) {
    assert.ok(tool.name && tool.description);
    assert.equal(tool.inputSchema.type, 'object');
  }

  let state = createBlankDeckState('Critic Deck');
  const slideId = state.slides[0].id;
  // Intentionally set dark background WITHOUT autoContrast to verify critic catches it
  state = executeDeckCommand(state, {
    type: 'slide.set_background',
    slideId,
    backgroundColor: '#0e1324',
    autoContrast: false,
  }).state;

  const report = runDeterministicSlideCritic(state.slides[0], 1280, 720);
  assert.ok(report.score < 100);
  assert.ok(report.issues.some((i) => i.code === 'low-contrast'));
  assert.ok(report.fixCommands.length >= 1);

  for (const fix of report.fixCommands) {
    const applied = executeDeckCommand(state, fix);
    assert.equal(applied.ok, true);
    state = applied.state;
  }

  const fixedReport = runDeterministicSlideCritic(state.slides[0], 1280, 720);
  assert.equal(fixedReport.issues.filter((i) => i.code === 'low-contrast').length, 0);

  const outlineRes = executeDeckMcpToolCall(state, 'deck_get_outline');
  assert.equal(outlineRes.ok, true);
  assert.equal((outlineRes.result as { slideCount: number }).slideCount, 1);

  const badRes = executeDeckMcpToolCall(state, 'nonexistent_tool');
  assert.equal(badRes.ok, false);
});
