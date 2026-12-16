import test from 'node:test';
import assert from 'node:assert/strict';
import * as Y from 'yjs';
import {
  applyCommentsToYDoc,
  applyElementsToYDoc,
  applyYUpdateBase64,
  encodeStateVectorBase64,
  encodeYDocUpdateBase64,
  extractCommentsFromYDoc,
  extractElementsFromYDoc,
} from './yjsCollabEngine';
import { createExcalidrawElement } from './excalidrawEngine';

test('YjsCollabEngine merges concurrent edits on different elements and different fields without conflict', () => {
  const docA = new Y.Doc();
  const docB = new Y.Doc();

  const initialCard = createExcalidrawElement({
    id: 'card_1',
    type: 'sticky',
    x: 100,
    y: 120,
    width: 180,
    height: 150,
    text: 'Initial draft',
  });

  applyElementsToYDoc(docA, [initialCard]);
  // Initial sync A -> B
  applyYUpdateBase64(docB, encodeYDocUpdateBase64(docA), 'remote');

  // Offline concurrent edits:
  // Peer A moves card_1.x and adds card_2
  const aCard1 = { ...initialCard, x: 340, version: 2 };
  const aCard2 = createExcalidrawElement({ id: 'card_2', type: 'rectangle', x: 500, y: 120, width: 140, height: 80, text: 'Added by A' });
  applyElementsToYDoc(docA, [aCard1, aCard2]);

  // Peer B edits card_1.text and adds card_3
  const bCard1 = { ...initialCard, text: 'Refined by B', version: 2 };
  const bCard3 = createExcalidrawElement({ id: 'card_3', type: 'sticky', x: 100, y: 360, width: 180, height: 150, text: 'Added by B' });
  applyElementsToYDoc(docB, [bCard1, bCard3]);

  // Exchange incremental updates using state vectors
  const svA = encodeStateVectorBase64(docA);
  const svB = encodeStateVectorBase64(docB);
  const diffForA = encodeYDocUpdateBase64(docB, svA);
  const diffForB = encodeYDocUpdateBase64(docA, svB);

  applyYUpdateBase64(docA, diffForA, 'remote');
  applyYUpdateBase64(docB, diffForB, 'remote');

  const elsA = extractElementsFromYDoc(docA);
  const elsB = extractElementsFromYDoc(docB);

  assert.equal(elsA.length, 3);
  assert.deepEqual(elsA.map((e) => e.id).sort(), ['card_1', 'card_2', 'card_3']);
  assert.deepEqual(elsB.map((e) => e.id).sort(), ['card_1', 'card_2', 'card_3']);

  const mergedCardA = elsA.find((e) => e.id === 'card_1')!;
  const mergedCardB = elsB.find((e) => e.id === 'card_1')!;
  // Both A's move (x=340) AND B's text edit ('Refined by B') survive!
  assert.equal(mergedCardA.x, 340);
  assert.equal(mergedCardA.text, 'Refined by B');
  assert.equal(mergedCardB.x, 340);
  assert.equal(mergedCardB.text, 'Refined by B');
});

test('YjsCollabEngine syncs comments concurrently across docs', () => {
  const docA = new Y.Doc();
  const docB = new Y.Doc();

  applyCommentsToYDoc(docA, [
    {
      id: 'cmt_1',
      x: 120,
      y: 220,
      resolved: false,
      createdAt: '2026-12-14T10:00:00Z',
      messages: [{ id: 'm1', author: 'Maya', avatarColor: '#2563eb', text: 'Check @Liam', timestamp: '10:00' }],
    },
  ]);

  applyCommentsToYDoc(docB, [
    {
      id: 'cmt_2',
      x: 420,
      y: 260,
      resolved: false,
      createdAt: '2026-12-14T10:01:00Z',
      messages: [{ id: 'm2', author: 'Alex', avatarColor: '#059669', text: 'Confirmed SLA', timestamp: '10:01' }],
    },
  ]);

  applyYUpdateBase64(docA, encodeYDocUpdateBase64(docB, encodeStateVectorBase64(docA)), 'remote');
  applyYUpdateBase64(docB, encodeYDocUpdateBase64(docA, encodeStateVectorBase64(docB)), 'remote');

  const commentsA = extractCommentsFromYDoc(docA);
  const commentsB = extractCommentsFromYDoc(docB);
  assert.equal(commentsA.length, 2);
  assert.equal(commentsB.length, 2);
});
