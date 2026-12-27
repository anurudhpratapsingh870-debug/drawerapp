import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  evaluateSharePassAccess,
  generateSharePass,
} from '../../packages/auth-sync/src/sharePass.ts';
import { closeAllStorageAdapters, getStorageAdapter } from '../../packages/storage/src/index.ts';
import {
  appendYjsRoomUpdate,
  compactYjsRoomSnapshot,
  computeBoardVersionDiff,
  saveBoardVersion,
} from '../../packages/storage/src/collabStore.ts';
import { readMediaObject, saveMediaObject } from '../../server/services/mediaStore.ts';

test('share pass enforces password, domain allowlist, expiry, maxUses, and revocation', () => {
  const { record } = generateSharePass({
    fileId: 'board_1',
    role: 'editor',
    password: 'correct-horse-battery',
    allowedDomains: ['acme.com'],
    expiresInHours: 1,
    maxUses: 2,
  });

  assert.equal(evaluateSharePassAccess(record, { password: 'wrong', email: 'a@acme.com' }).ok, false);
  assert.equal(evaluateSharePassAccess(record, { password: 'correct-horse-battery', email: 'a@evil.com' }).ok, false);
  assert.deepEqual(
    evaluateSharePassAccess(record, { password: 'correct-horse-battery', email: 'a@acme.com' }),
    { ok: true, role: 'editor' }
  );
  assert.equal(
    evaluateSharePassAccess({ ...record, usesCount: 2 }, { password: 'correct-horse-battery', email: 'a@acme.com' }).ok,
    false
  );
  assert.equal(
    evaluateSharePassAccess({ ...record, revokedAt: new Date().toISOString() }, { password: 'correct-horse-battery', email: 'a@acme.com' }).ok,
    false
  );
  assert.equal(
    evaluateSharePassAccess(record, { password: 'correct-horse-battery', email: 'a@acme.com', nowMs: Date.now() + 7_200_000 }).ok,
    false
  );
});

test('collabStore persists Yjs snapshots/updates and computes board version diffs', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'calque-c0-'));
  try {
    const storage = getStorageAdapter({ dataDir: tmpDir });
    const s1 = appendYjsRoomUpdate(storage, 'room_alpha', 'sketch', 'AQID', true);
    assert.equal(s1.seq, 1);
    assert.equal(s1.e2eeEnabled, true);
    const s2 = compactYjsRoomSnapshot(storage, 'room_alpha', 'sketch', 'BAUG', true);
    assert.equal(s2.seq, 2);

    const v1 = saveBoardVersion(storage, { fileId: 'f1', label: 'v1', elements: [{ id: 'n1', text: 'A' }] });
    const v2 = saveBoardVersion(storage, { fileId: 'f1', label: 'v2', elements: [{ id: 'n1', text: 'A2' }, { id: 'n2', text: 'B' }] });
    const diff = computeBoardVersionDiff(v1, v2);
    assert.deepEqual(diff, { fromRev: 1, toRev: 2, addedCount: 1, removedCount: 0, changedCount: 1 });
  } finally {
    closeAllStorageAdapters();
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
});

test('mediaStore validates MIME allowlist, round-trips PNG bytes, and blocks traversal', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'calque-media-'));
  try {
    const bad = await saveMediaObject(tmpDir, { base64: 'PHNjcmlwdD4=', mimeType: 'text/html' });
    assert.equal(bad.ok, false);

    const pngB64 = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).toString('base64');
    const saved = await saveMediaObject(tmpDir, { base64: pngB64, mimeType: 'image/png' });
    assert.equal(saved.ok, true);
    if (saved.ok) {
      const read = await readMediaObject(tmpDir, saved.meta.key);
      assert.equal(read.ok, true);
    }
    const trav = await readMediaObject(tmpDir, '../package.json');
    assert.equal(trav.ok, false);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
});
