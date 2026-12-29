import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLiveRoomInviteUrl,
  generateLiveRoomCode,
  generateUniqueCollabId,
  getInitials,
  readRoomIdFromLocation,
  sanitizeRoomCode,
} from './collabIdentity.ts';

test('collabIdentity generates unique CLQ IDs and RM room codes', () => {
  const a = generateUniqueCollabId();
  const b = generateUniqueCollabId();
  assert.match(a, /^CLQ-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  assert.notEqual(a, b);
  const r = generateLiveRoomCode();
  assert.match(r, /^RM-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
});

test('sanitizeRoomCode and readRoomIdFromLocation parse codes and full invite URLs', () => {
  assert.equal(sanitizeRoomCode('RM-AB12-CD34'), 'RM-AB12-CD34');
  assert.equal(
    sanitizeRoomCode('http://localhost:3000/app/sketch?room=RM-TEST-9999'),
    'RM-TEST-9999'
  );
  assert.equal(
    sanitizeRoomCode('https://calque.local/room/team-sync_1'),
    'team-sync_1'
  );
  assert.equal(readRoomIdFromLocation('?room=RM-JOIN-42', '/app/workshop'), 'RM-JOIN-42');
  assert.equal(readRoomIdFromLocation('', '/room/RM-PATH-77'), 'RM-PATH-77');
  assert.equal(readRoomIdFromLocation('', '/app/sketch'), null);
});

test('buildLiveRoomInviteUrl preserves studio pathname and room param', () => {
  const url = buildLiveRoomInviteUrl('RM-DEMO-1234', 'http://localhost:3000', '/app/architect');
  assert.equal(url, 'http://localhost:3000/app/architect?room=RM-DEMO-1234');
  assert.equal(getInitials('Aman Pratap Singh'), 'AP');
  assert.equal(getInitials('Maya'), 'MA');
});
