import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { ServerGovernanceStore, verifyHmacWebhookSignature } from './serverGovernanceStore';
import { ServerYjsRoomStore } from './serverYjsRoomStore';
import { ServerBlobStore } from './serverBlobStore';
import { ServerSessionSigner, authenticateBearerCredential, scopeSatisfies } from './serverAuth';
import { generateCurrentTotp } from './totpEngine';
import { createExcalidrawElement } from './excalidrawEngine';

async function withTempDir(fn: (dir: string) => Promise<void>) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'velum-phase4-'));
  try {
    await fn(dir);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}

test('Real DNS TXT verification passes only when expected TXT record exists and fails otherwise', async () => {
  await withTempDir(async (dir) => {
    const failingStore = new ServerGovernanceStore(dir, {
      txtResolver: async () => [['v=spf1 include:example.com']],
    });

    await assert.rejects(
      () => failingStore.verifyDomain('acme.example', 'admin@acme.example'),
      /DNS TXT record not found/i
    );
    const snapFail = await failingStore.getPublicSnapshot();
    assert.equal(snapFail.policies.domainVerified, false);

    const token = snapFail.policies.domainVerificationToken;
    const passingStore = new ServerGovernanceStore(dir, {
      txtResolver: async (host) =>
        host === '_velum-verification.acme.example' ? [[token]] : [],
    });

    const snapPass = await passingStore.verifyDomain('acme.example', 'admin@acme.example');
    assert.equal(snapPass.policies.domainVerified, true);
    assert.equal(snapPass.policies.verifiedDomain, 'acme.example');
  });
});

test('Event-driven HMAC webhooks dispatch with verifiable X-Velum-Signature-256 and delivery log', async () => {
  await withTempDir(async (dir) => {
    const capturedRequests: Array<{ url: string; headers: Record<string, string>; body: string }> = [];
    const store = new ServerGovernanceStore(dir, {
      webhookFetch: (async (url: string | URL | Request, init?: RequestInit) => {
        capturedRequests.push({
          url: String(url),
          headers: (init?.headers as Record<string, string>) || {},
          body: String(init?.body || ''),
        });
        return new Response(JSON.stringify({ ok: true }), { status: 202 });
      }) as typeof fetch,
    });

    const created = await store.createWebhook(
      {
        name: 'Audit Hook',
        url: 'https://hooks.velum-ci.example/events',
        events: ['board.updated', 'share.created'],
      },
      'admin@velum.design'
    );
    assert.ok(created.signingSecret.startsWith('whsec_'));

    const deliveries = await store.dispatchEvent(
      'board.updated',
      { sceneId: 'scene_123', title: 'Sprint Retro' },
      'maya@velum.design'
    );
    assert.equal(deliveries.length, 1);
    assert.equal(deliveries[0].ok, true);
    assert.equal(deliveries[0].statusCode, 202);
    assert.equal(capturedRequests.length, 1);

    const req = capturedRequests[0];
    assert.equal(req.headers['X-Velum-Event'], 'board.updated');
    const sig = req.headers['X-Velum-Signature-256'];
    assert.ok(sig.startsWith('t='));
    assert.equal(verifyHmacWebhookSignature(created.signingSecret, sig, req.body), true);
    assert.equal(verifyHmacWebhookSignature('whsec_wrong_secret', sig, req.body), false);
  });
});

test('Enforced TOTP 2FA gate blocks sensitive admin mutations without valid code or elevation session', async () => {
  await withTempDir(async (dir) => {
    const store = new ServerGovernanceStore(dir);
    const setup = await store.beginTwoFactorSetup('owner@velum.design');
    const code = generateCurrentTotp(setup.secret, Date.now());
    const verified = await store.verifyTwoFactorSetup(code, 'owner@velum.design');
    assert.equal(verified.backupCodes.length, 6);

    await store.updatePolicies({ requireTwoFactorForAdmins: true }, 'owner@velum.design');

    const denied = await store.verifyAdminTwoFactorGate({ actor: 'owner@velum.design' });
    assert.equal(denied.ok, false);

    const badCode = await store.verifyAdminTwoFactorGate({ codeOrBackup: '000000', actor: 'owner@velum.design' });
    assert.equal(badCode.ok, false);

    const freshCode = generateCurrentTotp(setup.secret, Date.now());
    const allowedViaCode = await store.verifyAdminTwoFactorGate({
      codeOrBackup: freshCode,
      actor: 'owner@velum.design',
    });
    assert.equal(allowedViaCode.ok, true);

    const session = await store.createTwoFactorElevationSession(verified.backupCodes[0], 'owner@velum.design');
    const allowedViaSession = await store.verifyAdminTwoFactorGate({
      sessionToken: session.sessionToken,
      actor: 'owner@velum.design',
    });
    assert.equal(allowedViaSession.ok, true);

    const snap = await store.getPublicSnapshot();
    assert.equal(snap.twoFactor.backupCodesRemaining, 5);
  });
});

test('Firebase Admin ID-token verifier and scoped Bearer API tokens enforce access and scopes', async () => {
  await withTempDir(async (dir) => {
    const governanceStore = new ServerGovernanceStore(dir);
    const sessionSigner = new ServerSessionSigner(dir);

    const readTok = await governanceStore.createApiToken('CI Reader', 'read', 'admin');
    const authRead = await authenticateBearerCredential(`Bearer ${readTok.plainToken}`, {
      governanceStore,
      sessionSigner,
    });
    assert.equal(authRead.ok, true);
    if (authRead.ok) {
      assert.equal(authRead.auth.scope, 'read');
      assert.equal(scopeSatisfies(authRead.auth.scope, 'read'), true);
      assert.equal(scopeSatisfies(authRead.auth.scope, 'read-write'), false);
      assert.equal(scopeSatisfies(authRead.auth.scope, 'admin'), false);
    }

    const mockJwt = 'eyJhbGciOiJSUzI1NiJ9.eyJ1aWQiOiJ1XzEyMyJ9.sig';
    const authFirebase = await authenticateBearerCredential(`Bearer ${mockJwt}`, {
      governanceStore,
      sessionSigner,
      verifyFirebaseToken: async () => ({
        uid: 'u_123',
        email: 'anurudhpratapsingh870@gmail.com',
        email_verified: true,
      }),
    });
    assert.equal(authFirebase.ok, true);
    if (authFirebase.ok) {
      assert.equal(authFirebase.auth.kind, 'firebase');
      assert.equal(authFirebase.auth.actor, 'anurudhpratapsingh870@gmail.com');
      assert.equal(scopeSatisfies(authFirebase.auth.scope, 'admin'), true);
    }

    const rejected = await authenticateBearerCredential(undefined, { governanceStore, sessionSigner });
    assert.equal(rejected.ok, false);
  });
});

test('ServerYjsRoomStore persists CRDT room state to disk across store reloads', async () => {
  await withTempDir(async (dir) => {
    const store1 = new ServerYjsRoomStore(dir);
    await store1.getOrLoadRoom('room_retro_1');
    const sticky = createExcalidrawElement({
      id: 'st_persisted',
      type: 'sticky',
      x: 50,
      y: 80,
      width: 180,
      height: 150,
      text: 'Survives restart',
    });
    store1.applyElementsSnapshot('room_retro_1', [sticky]);
    await store1.flushRoomNow('room_retro_1');

    // Fresh store instance simulating server reboot after all peers left
    const store2 = new ServerYjsRoomStore(dir);
    await store2.getOrLoadRoom('room_retro_1');
    const restored = store2.getRoomElements('room_retro_1');
    assert.equal(restored.length, 1);
    assert.equal(restored[0].id, 'st_persisted');
    assert.equal(restored[0].text, 'Survives restart');
  });
});

test('ServerBlobStore deduplicates identical uploads and rejects unsupported MIME types', async () => {
  await withTempDir(async (dir) => {
    const blobs = new ServerBlobStore(dir);
    const pngStub = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3, 4]);
    const meta1 = await blobs.putBlob({
      bytes: pngStub,
      mimeType: 'image/png',
      fileName: 'wireframe.png',
      uploadedBy: 'maya@velum.design',
    });
    const meta2 = await blobs.putBlob({
      bytes: pngStub,
      mimeType: 'image/png',
      fileName: 'duplicate.png',
    });
    assert.equal(meta1.blobId, meta2.blobId);
    assert.equal(meta1.sha256, crypto.createHash('sha256').update(pngStub).digest('hex'));

    const loaded = await blobs.getBlob(meta1.blobId);
    assert.ok(loaded);
    assert.deepEqual(loaded.bytes, pngStub);

    await assert.rejects(
      () => blobs.putBlob({ bytes: Buffer.from('alert(1)'), mimeType: 'text/html', fileName: 'bad.html' }),
      /Unsupported asset MIME type/i
    );
  });
});

test('ServerGovernanceStore persists workspace members and enforces RBAC and 24h Open Session tokens', async () => {
  const { canMemberPerformGovernanceAction } = await import('./workspaceGovernanceEngine');
  assert.equal(canMemberPerformGovernanceAction('Owner', 'manage_members'), true);
  assert.equal(canMemberPerformGovernanceAction('Admin', 'manage_members'), true);
  assert.equal(canMemberPerformGovernanceAction('Editor', 'manage_members'), false);
  assert.equal(canMemberPerformGovernanceAction('Viewer', 'manage_members'), false);
  assert.equal(canMemberPerformGovernanceAction('Viewer', 'edit_board'), false);
  assert.equal(canMemberPerformGovernanceAction('Editor', 'edit_board'), true);

  await withTempDir(async (dir) => {
    const store1 = new ServerGovernanceStore(dir);
    const { member: invited } = await store1.inviteMember('qa.engineer@calque.dev', 'Editor', 'owner');
    assert.equal(invited.email, 'qa.engineer@calque.dev');
    assert.equal(invited.role, 'Editor');

    await store1.updateMemberRole(invited.id, 'Admin', 'owner');

    const store2 = new ServerGovernanceStore(dir);
    const found = await store2.getMemberByIdOrEmail(invited.id);
    assert.ok(found);
    assert.equal(found.role, 'Admin');

    const share = await store2.setShareProtection({
      shareId: 'scene_cloud_arch',
      sceneId: 'scene_cloud_arch',
      mode: 'open-session',
      token: 'open_qa_token_123',
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      allowEmbed: true,
      sceneSnapshot: { id: 'scene_cloud_arch', title: 'Cloud Architecture' },
    }, 'owner');
    assert.equal(share.shareId, 'scene_cloud_arch');

    const valid = await store2.validateShareSession({
      sceneId: 'scene_cloud_arch',
      token: 'open_qa_token_123',
    });
    assert.equal(valid.ok, true);

    const mismatchedScene = await store2.validateShareSession({
      sceneId: 'nonexistent_999',
      token: 'open_qa_token_123',
    });
    assert.equal(mismatchedScene.ok, false);
    if (!mismatchedScene.ok) {
      assert.equal(mismatchedScene.status, 404);
      assert.equal(mismatchedScene.code, 'BOARD_NOT_FOUND');
    }

    const wrongToken = await store2.validateShareSession({
      sceneId: 'scene_cloud_arch',
      token: 'bad_token',
    });
    assert.equal(wrongToken.ok, false);
    if (!wrongToken.ok) {
      assert.equal(wrongToken.status, 404);
    }

    // Numeric epoch timestamps from client modal must also normalize and enforce expiration
    await store2.setShareProtection({
      shareId: 'scene_cloud_arch',
      sceneId: 'scene_cloud_arch',
      mode: 'open-session',
      token: 'open_numeric_expired_123',
      expiresAt: Date.now() - 10_000,
      allowEmbed: true,
    }, 'owner');
    const numericExpired = await store2.validateShareSession({
      sceneId: 'scene_cloud_arch',
      token: 'open_numeric_expired_123',
    });
    assert.equal(numericExpired.ok, false);
    if (!numericExpired.ok) {
      assert.equal(numericExpired.status, 410);
      assert.equal(numericExpired.expired, true);
    }

    await store2.setShareProtection({
      shareId: 'scene_cloud_arch',
      sceneId: 'scene_cloud_arch',
      mode: 'open-session',
      token: 'open_expired_123',
      expiresAt: new Date(Date.now() - 10_000).toISOString(),
      allowEmbed: true,
    }, 'owner');
    const expired = await store2.validateShareSession({
      sceneId: 'scene_cloud_arch',
      token: 'open_expired_123',
    });
    assert.equal(expired.ok, false);
    if (!expired.ok) {
      assert.equal(expired.status, 410);
      assert.equal(expired.expired, true);
    }

    await store2.setShareProtection({
      shareId: 'scene_cloud_arch',
      sceneId: 'scene_cloud_arch',
      mode: 'private',
    }, 'owner');
    const revoked = await store2.validateShareSession({
      sceneId: 'scene_cloud_arch',
      token: 'open_qa_token_123',
    });
    assert.equal(revoked.ok, false);

    await store2.removeMember(invited.id, 'owner');
    assert.equal(await store2.getMemberByIdOrEmail(invited.id), null);
  });
});
