import test from 'node:test';
import assert from 'node:assert/strict';
import { createExcalidrawElement } from './excalidrawEngine';
import { buildCanvasAriaNodes, formatSelectionLiveAnnouncement } from './canvasAriaEngine';

test('buildCanvasAriaNodes resolves parent frames, bound arrow endpoints, and votes', () => {
  const frame = createExcalidrawElement({
    id: 'f1',
    type: 'frame',
    x: 0,
    y: 0,
    width: 600,
    height: 400,
    frameName: 'Sprint Planning',
  });
  const s1 = createExcalidrawElement({
    id: 's1',
    type: 'sticky',
    x: 40,
    y: 60,
    width: 180,
    height: 140,
    text: 'Reduce LCP under 1.2s',
    authorName: 'Maya',
    votes: 3,
    link: 'https://github.com/acme/web/issues/42',
  });
  const s2 = createExcalidrawElement({
    id: 's2',
    type: 'rectangle',
    x: 320,
    y: 60,
    width: 180,
    height: 80,
    text: 'Edge CDN Cache',
  });
  const arrow = createExcalidrawElement({
    id: 'a1',
    type: 'arrow',
    x: 220,
    y: 100,
    width: 100,
    height: 0,
    text: 'targets',
    startBinding: { elementId: 's1', focus: 0, gap: 4 },
    endBinding: { elementId: 's2', focus: 0, gap: 4 },
  });

  const nodes = buildCanvasAriaNodes([s2, arrow, s1, frame], ['s1']);
  assert.equal(nodes.length, 4);
  assert.equal(nodes[0].id, 'f1', 'Frames should be ordered first in semantic tree');
  const stickyNode = nodes.find((n) => n.id === 's1');
  assert.ok(stickyNode);
  assert.equal(stickyNode.selected, true);
  assert.ok(stickyNode.accessibleName.includes('3 votes'));
  assert.ok(stickyNode.accessibleName.includes('inside frame Sprint Planning'));
  assert.ok(stickyNode.accessibleName.includes('linked issue'));

  const arrowNode = nodes.find((n) => n.id === 'a1');
  assert.ok(arrowNode);
  assert.ok(arrowNode.accessibleName.includes('connecting Reduce LCP under 1.2s to Edge CDN Cache'));
});

test('formatSelectionLiveAnnouncement covers single, multi, and empty selections', () => {
  const s1 = createExcalidrawElement({ id: 's1', type: 'sticky', x: 0, y: 0, text: 'Ship v2', locked: true });
  const r1 = createExcalidrawElement({ id: 'r1', type: 'rectangle', x: 20, y: 20, text: 'Service' });

  assert.ok(formatSelectionLiveAnnouncement([], 5).includes('5 elements'));
  assert.ok(formatSelectionLiveAnnouncement([s1], 5).includes('Selected Sticky Note: Ship v2, locked'));
  assert.ok(formatSelectionLiveAnnouncement([s1, r1], 5).includes('Selected 2 canvas elements out of 5'));
});
