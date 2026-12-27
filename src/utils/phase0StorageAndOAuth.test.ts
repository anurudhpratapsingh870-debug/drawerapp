import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  closeAllStorageAdapters,
  decryptAesGcm,
  encryptAesGcm,
  getStorageAdapter,
  migrateJsonFileToStorage,
} from '../../packages/storage/src/index.ts';
import {
  clearOAuthMemoryCacheForTest,
  getProviderSessionRecord,
  initOAuthVault,
  isOAuthVaultPersistent,
  removeProviderFromSession,
  saveProviderSessionToken,
} from './serverOAuthHelpers.ts';

test('AES-256-GCM encryption round-trips and rejects tampered ciphertexts', () => {
  const key = crypto.randomBytes(32);
  const secret = 'gho_real_oauth_secret_token_xyz';
  const enc = encryptAesGcm(secret, key);
  assert.ok(enc.startsWith('enc:v1:'));
  assert.ok(!enc.includes(secret));
  assert.equal(decryptAesGcm(enc, key), secret);
  // Tamper check on first real ciphertext character (avoids trailing base64url padding bits)
  const parts = enc.split(':');
  parts[4] = (parts[4][0] === 'A' ? 'B' : 'A') + parts[4].slice(1);
  assert.equal(decryptAesGcm(parts.join(':'), key), null);
});

test('SQLite storage adapter persists KV, migrates legacy JSON, and survives restart', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'calque-phase0-'));
  try {
    const legacyFile = path.join(tmpDir, 'schema-platform.json');
    await fs.writeFile(legacyFile, JSON.stringify({ monitors: [{ id: 'm1' }], tokens: [] }), 'utf8');

    const storage = getStorageAdapter({ dataDir: tmpDir });
    assert.equal(storage.engine, 'sqlite');

    const migrated = migrateJsonFileToStorage<{ monitors: Array<{ id: string }> }>(
      storage,
      'schema',
      'platform',
      legacyFile
    );
    assert.equal(migrated?.monitors[0]?.id, 'm1');

    // Encrypt and persist OAuth token across simulated restart
    initOAuthVault(storage);
    assert.equal(isOAuthVaultPersistent(), true);
    const sid = saveProviderSessionToken(undefined, 'github', {
      accessToken: 'gho_super_secret',
      accountLabel: '@calque',
      connectedAt: new Date().toISOString(),
    });

    // Verify disk row is encrypted, never plaintext
    const rawRow = storage.get<{ enc: string }>('oauth_sessions', sid);
    assert.ok(rawRow?.enc.startsWith('enc:v1:'));
    assert.ok(!rawRow?.enc.includes('gho_super_secret'));

    // Simulate process restart by clearing RAM cache and re-hydrating from SQLite
    clearOAuthMemoryCacheForTest();
    assert.equal(getProviderSessionRecord(sid, 'github')?.accessToken, 'gho_super_secret');

    removeProviderFromSession(sid, 'github');
    clearOAuthMemoryCacheForTest();
    assert.equal(getProviderSessionRecord(sid, 'github'), null);
  } finally {
    closeAllStorageAdapters();
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});
