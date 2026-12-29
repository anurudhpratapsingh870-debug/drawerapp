import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Y from 'yjs';
import type { ExcalidrawElement } from '../types/excalidraw';
import { applyElementsToYDoc, extractElementsFromYDoc } from './yjsCollabEngine';

test('reconnect reconciles offline edits with another collaborator without losing either change', () => {
  const server = new Y.Doc();
  const first = new Y.Doc();
  const second = new Y.Doc();
  const item = { id: 'shape-1', type: 'rectangle', x: 10, y: 20, width: 100, height: 60 } as ExcalidrawElement;

  applyElementsToYDoc(server, [item]);
  const initial = Y.encodeStateAsUpdate(server);
  Y.applyUpdate(first, initial);
  Y.applyUpdate(second, initial);
  applyElementsToYDoc(first, [{ ...item, x: 35 }]);
  applyElementsToYDoc(second, [{ ...item, y: 50 }]);

  Y.applyUpdate(server, Y.encodeStateAsUpdate(second, Y.encodeStateVector(server)));
  Y.applyUpdate(first, Y.encodeStateAsUpdate(server, Y.encodeStateVector(first)));
  Y.applyUpdate(server, Y.encodeStateAsUpdate(first, Y.encodeStateVector(server)));
  Y.applyUpdate(second, Y.encodeStateAsUpdate(server, Y.encodeStateVector(second)));

  for (const doc of [server, first, second]) {
    const [merged] = extractElementsFromYDoc(doc);
    assert.equal(merged.x, 35);
    assert.equal(merged.y, 50);
    doc.destroy();
  }
});
