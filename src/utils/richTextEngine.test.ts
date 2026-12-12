import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyAutoListTrigger,
  computeCaretOffsetFromPoint,
  computeRichTextContentSize,
  computeStickySmartFontSize,
  getShapeSafeTextBox,
  handleEnterInListText,
  isDefaultPlaceholderText,
  isSafeHttpUrl,
  layoutRichTextLines,
  parseRichTextBlocks,
  resolveFontStack,
  sanitizePastedPlainText,
  toggleBlockPrefixForSelection,
  toggleInlineMarkerInText,
} from './richTextEngine';

test('parseRichTextBlocks parses paragraphs, bullets, numbered lists, checkboxes, and inline spans', () => {
  const raw = [
    '**Gateway** *Edge* __TLS__ ~~old~~ `v2` ==hot==',
    '- First item with [Docs](https://velum.dev/docs)',
    '1. Step one',
    '[x] Done check',
    '[ ] Open check',
  ].join('\n');

  const blocks = parseRichTextBlocks(raw);
  assert.equal(blocks.length, 5);
  assert.equal(blocks[0].kind, 'paragraph');
  assert.equal(blocks[0].runs.some((r) => r.bold && r.text === 'Gateway'), true);
  assert.equal(blocks[0].runs.some((r) => r.italic && r.text === 'Edge'), true);
  assert.equal(blocks[0].runs.some((r) => r.underline && r.text === 'TLS'), true);
  assert.equal(blocks[0].runs.some((r) => r.strike && r.text === 'old'), true);
  assert.equal(blocks[0].runs.some((r) => r.code && r.text === 'v2'), true);
  assert.equal(blocks[0].runs.some((r) => r.highlight && r.text === 'hot'), true);

  assert.equal(blocks[1].kind, 'bullet');
  assert.equal(
    blocks[1].runs.some((r) => r.linkUrl === 'https://velum.dev/docs' && r.text === 'Docs'),
    true
  );
  assert.equal(blocks[2].kind, 'numbered');
  assert.equal(blocks[2].numberLabel, '1.');
  assert.equal(blocks[3].kind, 'checkbox');
  assert.equal(blocks[3].checked, true);
  assert.equal(blocks[4].kind, 'checkbox');
  assert.equal(blocks[4].checked, false);
});

test('isSafeHttpUrl allows http/https and rejects javascript/data schemes', () => {
  assert.equal(isSafeHttpUrl('https://example.com/path'), true);
  assert.equal(isSafeHttpUrl('http://localhost:3000'), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl('data:text/html,hi'), false);
});

test('sanitizePastedPlainText strips CRLF and zero-width invisible artifacts cleanly', () => {
  const dirty = 'Line 1\r\nLine\u200B 2\u00A0End';
  assert.equal(sanitizePastedPlainText(dirty), 'Line 1\nLine 2 End');
});

test('getShapeSafeTextBox computes shape-specific safe padding and inscribed bounds', () => {
  const rect = getShapeSafeTextBox({
    type: 'rectangle',
    x: 100,
    y: 100,
    width: 200,
    height: 100,
  });
  assert.equal(rect.x, 114);
  assert.equal(rect.y, 110);
  assert.equal(rect.width, 172);
  assert.equal(rect.height, 80);

  const diamond = getShapeSafeTextBox({
    type: 'diamond',
    x: 0,
    y: 0,
    width: 200,
    height: 100,
  });
  assert.equal(Math.round(diamond.width), 132);
  assert.equal(Math.round(diamond.height), 66);

  const ellipse = getShapeSafeTextBox({
    type: 'ellipse',
    x: 0,
    y: 0,
    width: 200,
    height: 100,
  });
  assert.equal(Math.round(ellipse.width), 152);
  assert.equal(Math.round(ellipse.height), 76);

  const cylinder = getShapeSafeTextBox({
    type: 'rectangle',
    shapeVariant: 'cylinder',
    x: 0,
    y: 0,
    width: 160,
    height: 100,
  });
  assert.ok(cylinder.y >= 30);

  const sticky = getShapeSafeTextBox({
    type: 'sticky',
    x: 0,
    y: 0,
    width: 200,
    height: 180,
  });
  assert.equal(sticky.bottomReserved, 34);
  assert.equal(sticky.height, 180 - 14 - 34);
});

test('computeStickySmartFontSize steps down cleanly 18 -> 15 -> 13 -> 11.5 as content grows', () => {
  const sShort = computeStickySmartFontSize('Short note', 200, 180);
  const sMedium = computeStickySmartFontSize('Word '.repeat(18), 200, 180);
  const sDense = computeStickySmartFontSize('Word '.repeat(45), 200, 180);
  assert.equal(sShort, 18);
  assert.ok(sMedium < sShort);
  assert.equal(sDense, 11.5);
});

test('computeRichTextContentSize distinguishes Auto-Width vs Fixed-Width text boxes', () => {
  const autoBox = computeRichTextContentSize('A single long auto-width sentence without manual breaks', {
    type: 'text',
    width: 120,
    height: 40,
    fontSize: 20,
    fontFamily: 2,
    textAutoWidth: true,
  });
  assert.ok(autoBox.width > 240);

  const fixedBox = computeRichTextContentSize('Word '.repeat(16), {
    type: 'text',
    width: 160,
    height: 40,
    fontSize: 20,
    fontFamily: 2,
    textAutoWidth: false,
  });
  assert.equal(fixedBox.width, 160);
  assert.ok(fixedBox.height > 80);
});

test('toggleInlineMarkerInText wraps and unwraps substrings cleanly', () => {
  const res1 = toggleInlineMarkerInText('Hello World', 6, 11, 'bold');
  assert.equal(res1.nextText, 'Hello **World**');
  const res2 = toggleInlineMarkerInText(res1.nextText, res1.nextStart, res1.nextEnd, 'bold');
  assert.equal(res2.nextText, 'Hello World');

  const linkRes = toggleInlineMarkerInText('Visit Velum', 6, 11, 'link', 'https://velum.app');
  assert.equal(linkRes.nextText, 'Visit [Velum](https://velum.app)');
});

test('applyAutoListTrigger and handleEnterInListText handle bullets, numbers, and checkboxes', () => {
  assert.equal(applyAutoListTrigger('-'), '- ');
  assert.equal(applyAutoListTrigger('[]'), '[ ] ');
  assert.equal(applyAutoListTrigger('1.'), '1. ');
  assert.equal(applyAutoListTrigger('abc'), null);

  const cont = handleEnterInListText('1. First item', 13);
  assert.equal(cont?.nextText, '1. First item\n2. ');

  const exitEmpty = handleEnterInListText('- First\n- ', 10);
  assert.equal(exitEmpty?.nextText, '- First\n');
});

test('toggleBlockPrefixForSelection toggles bullet, numbered, and checkbox prefixes', () => {
  const b = toggleBlockPrefixForSelection('Alpha\nBeta', 0, 10, 'bullet');
  assert.equal(b.nextText, '- Alpha\n- Beta');
  const off = toggleBlockPrefixForSelection(b.nextText, 0, b.nextText.length, 'bullet');
  assert.equal(off.nextText, 'Alpha\nBeta');
});

test('computeCaretOffsetFromPoint places caret near clicked character index', () => {
  const safeBox = { x: 100, y: 100, width: 200, height: 100, paddingX: 8, paddingY: 6, bottomReserved: 0 };
  const idxLeft = computeCaretOffsetFromPoint({
    rawText: 'Gateway Service',
    safeBox,
    fontSize: 16,
    textAlign: 'left',
    verticalAlign: 'top',
    worldPt: { x: 101, y: 108 },
    measureTextWidth: (s) => s.length * 10,
  });
  const idxMid = computeCaretOffsetFromPoint({
    rawText: 'Gateway Service',
    safeBox,
    fontSize: 16,
    textAlign: 'left',
    verticalAlign: 'top',
    worldPt: { x: 180, y: 108 },
    measureTextWidth: (s) => s.length * 10,
  });
  assert.equal(idxLeft, 0);
  assert.equal(idxMid, 8);
});

test('isDefaultPlaceholderText recognizes standard placeholders only', () => {
  assert.equal(isDefaultPlaceholderText('New Node'), true);
  assert.equal(isDefaultPlaceholderText('Type something...'), true);
  assert.equal(isDefaultPlaceholderText('Production API'), false);
});

test('layoutRichTextLines wraps long lines inside fixed width', () => {
  const blocks = parseRichTextBlocks('This is a long line that must wrap cleanly across multiple lines');
  const layout = layoutRichTextLines(blocks, 140, 16);
  assert.ok(layout.lines.length >= 3);
});

test('resolveFontStack uses DM Sans and system sans ahead of Plus Jakarta Sans without Inter fallback', () => {
  const stack = resolveFontStack(2);
  assert.ok(stack.indexOf('DM Sans') >= 0);
  assert.ok(stack.indexOf('DM Sans') < stack.indexOf('Plus Jakarta Sans'));
  assert.equal(stack.includes('Inter'), false);
});
