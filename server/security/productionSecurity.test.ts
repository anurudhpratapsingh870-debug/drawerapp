import test from 'node:test';
import assert from 'node:assert/strict';
import { authorize } from '../auth/policy.ts';
import {
  decryptSecret,
  deriveKeyFromSecret,
  encryptSecret,
  generateOpaqueToken,
  hashTokenSha256,
  signHmacSha256,
  timingSafeEqualHex,
} from './crypto.ts';
import {
  assertSafeOutboundUrl,
  isPrivateOrReservedIp,
  validateOutboundUrlSyntax,
} from './ssrfGuard.ts';
import { buildContentSecurityPolicy } from './securityHeaders.ts';
import {
  buildVerificationEmail,
  buildWorkspaceInviteEmail,
  escapeHtml,
  sendTransactionalEmail,
} from '../services/emailService.ts';
import {
  createWebhookSignatureHeader,
  dispatchSignedWebhook,
  verifyWebhookSignatureHeader,
} from '../services/webhookDispatcher.ts';
import {
  evaluateQuota,
  verifyStripeWebhookSignature,
} from '../services/billingService.ts';

test('RBAC policy strictly enforces tenant isolation, roles, private ACLs, MFA, email verify, and API key scopes', () => {
  const owner = { userId: 'u1', orgId: 'orgA', role: 'owner' as const, emailVerified: true, mfaVerified: true };
  const viewer = { userId: 'u2', orgId: 'orgA', role: 'viewer' as const, emailVerified: true, mfaVerified: true };
  const guest = { userId: 'g1', orgId: 'orgA', role: 'guest' as const, shareLinkFileId: 'file_1' };

  // Cross-tenant IDOR blocked even for owner
  assert.equal(authorize(owner, 'board:view', { orgId: 'orgB', fileId: 'file_9' }).allowed, false);
  // Owner can bill & manage members in own org
  assert.equal(authorize(owner, 'workspace:manage_billing', { orgId: 'orgA' }).allowed, true);
  // Viewer cannot edit or delete
  assert.equal(authorize(viewer, 'board:view', { orgId: 'orgA', fileId: 'file_1' }).allowed, true);
  assert.equal(authorize(viewer, 'board:edit', { orgId: 'orgA', fileId: 'file_1' }).allowed, false);
  // Private file ACL blocks other non-admin users
  assert.equal(
    authorize({ ...viewer, role: 'editor' }, 'board:view', { orgId: 'orgA', visibility: 'private', ownerUserId: 'u9' }).allowed,
    false
  );
  // Org MFA enforcement blocks unverified actor
  assert.equal(
    authorize({ ...owner, mfaVerified: false }, 'board:view', { orgId: 'orgA', orgRequiresMfa: true }).allowed,
    false
  );
  // Unverified email cannot invite members or share
  assert.equal(
    authorize({ ...owner, emailVerified: false }, 'workspace:manage_members', { orgId: 'orgA' }).allowed,
    false
  );
  // Guest share link pinned strictly to one fileId
  assert.equal(authorize(guest, 'board:view', { orgId: 'orgA', fileId: 'file_1' }).allowed, true);
  assert.equal(authorize(guest, 'board:view', { orgId: 'orgA', fileId: 'file_2' }).allowed, false);
  // Scoped API key restriction
  const scopedKey = { ...owner, scopes: ['boards:read'] };
  assert.equal(authorize(scopedKey, 'board:view', { orgId: 'orgA' }).allowed, true);
  assert.equal(authorize(scopedKey, 'board:edit', { orgId: 'orgA' }).allowed, false);
});

test('AES-256-GCM envelope encryption supports round-trip, key rotation, and tamper rejection', () => {
  const keyV1 = deriveKeyFromSecret('super-strong-v1-secret');
  const keyV2 = deriveKeyFromSecret('super-strong-v2-secret');

  const encV1 = encryptSecret('oauth_refresh_xyz', { activeKeyId: 'v1', keys: { v1: keyV1 } });
  assert.ok(encV1.startsWith('v1:'));
  // Rotate active key to v2 while retaining v1 for decryption
  assert.equal(
    decryptSecret(encV1, { activeKeyId: 'v2', keys: { v1: keyV1, v2: keyV2 } }),
    'oauth_refresh_xyz'
  );
  // Tampering with ciphertext must throw authentication error
  const parts = encV1.split(':');
  parts[3] = Buffer.from('corrupted').toString('base64');
  assert.throws(() => decryptSecret(parts.join(':'), { activeKeyId: 'v1', keys: { v1: keyV1 } }));

  const tok = generateOpaqueToken('cq_live');
  assert.ok(tok.startsWith('cq_live_'));
  assert.equal(timingSafeEqualHex(hashTokenSha256(tok), hashTokenSha256(tok)), true);
  assert.equal(timingSafeEqualHex(hashTokenSha256('a'), hashTokenSha256('b')), false);
});

test('SSRF guard blocks private, loopback, metadata, IPv6-mapped, and non-HTTP schemes', async () => {
  for (const ip of ['127.0.0.1', '10.0.0.5', '172.16.0.1', '192.168.1.10', '169.254.169.254', '::1', 'fc00::1', 'fe80::1', '::ffff:127.0.0.1']) {
    assert.equal(isPrivateOrReservedIp(ip), true, `Expected blocked IP: ${ip}`);
  }
  assert.equal(isPrivateOrReservedIp('93.184.216.34'), false);
  assert.equal(validateOutboundUrlSyntax('file:///etc/passwd').safe, false);
  assert.equal(validateOutboundUrlSyntax('http://localhost:3000/api/health').safe, false);
  assert.equal(validateOutboundUrlSyntax('http://metadata.google.internal/computeMetadata/v1/').safe, false);
  assert.equal(validateOutboundUrlSyntax('https://user:pass@example.com/hook').safe, false);
  assert.equal(validateOutboundUrlSyntax('https://hooks.example.com/calque').safe, true);
  await assert.rejects(() => assertSafeOutboundUrl('http://169.254.169.254/latest/meta-data/'));
});

test('CSP security header denies clickjacking everywhere except /embed/*', () => {
  const appCsp = buildContentSecurityPolicy(false, true);
  const embedCsp = buildContentSecurityPolicy(true, true);
  assert.ok(appCsp.includes("frame-ancestors 'none'"));
  assert.ok(!appCsp.includes("'unsafe-eval'"));
  assert.ok(embedCsp.includes('frame-ancestors *'));
});

test('Email service escapes HTML and fails honestly when unconfigured', async () => {
  assert.equal(escapeHtml('<script>alert("x")</script>'), '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
  const invite = buildWorkspaceInviteEmail({
    inviterName: '<b>Maya</b>',
    workspaceName: 'Core Platform',
    role: 'Editor',
    acceptUrl: 'https://calque.app/invite/abc',
  });
  assert.ok(!invite.html.includes('<b>Maya</b>'));
  const verify = buildVerificationEmail({ displayName: 'Alex', verifyUrl: 'https://calque.app/verify/123' });
  assert.ok(verify.subject.includes('Verify'));
  const res = await sendTransactionalEmail(
    { to: 'a@example.com', subject: 'Hi', html: '<p>Hi</p>', text: 'Hi' },
    {}
  );
  assert.equal(res.configured, false);
  assert.equal(res.sent, false);
});

test('Webhook dispatcher signs HMAC headers, verifies replay window, and retries transient failures', async () => {
  const body = '{"hello":"world"}';
  const hdr = createWebhookSignatureHeader(body, 'whsec_test', 1000);
  assert.equal(verifyWebhookSignatureHeader(body, hdr, 'whsec_test', 300, 1050), true);
  assert.equal(verifyWebhookSignatureHeader(body, hdr, 'whsec_test', 300, 2000), false); // expired replay
  assert.equal(verifyWebhookSignatureHeader(body, hdr, 'wrong_secret', 300, 1050), false);

  let calls = 0;
  const result = await dispatchSignedWebhook({
    url: 'https://93.184.216.34/webhook',
    eventType: 'board.updated',
    payload: { id: 'b1' },
    secret: 'whsec_test',
    maxAttempts: 2,
    fetchImpl: (async () => {
      calls += 1;
      return new Response('ok', { status: calls === 1 ? 502 : 200 });
    }) as typeof fetch,
  });
  assert.equal(result.ok, true);
  assert.equal(result.attempts, 2);

  // SSRF target blocked before fetch is ever invoked
  const blocked = await dispatchSignedWebhook({
    url: 'http://127.0.0.1:3000/internal',
    eventType: 'board.updated',
    payload: {},
    secret: 'whsec_test',
  });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.attempts, 0);
});

test('Billing service enforces plan quotas and verifies Stripe signatures', () => {
  assert.equal(evaluateQuota('free', 'seats', 3, 1).allowed, false);
  assert.equal(evaluateQuota('pro', 'seats', 3, 1).allowed, true);
  assert.equal(evaluateQuota('free', 'boards', 25, 1).allowed, false);
  assert.equal(evaluateQuota('enterprise', 'aiTokens', 1_000_000, 50_000).allowed, true);

  const payload = '{"id":"evt_1","type":"invoice.paid"}';
  const ts = 1_700_000_000;
  const sig = signHmacSha256(`${ts}.${payload}`, 'whsec_stripe');
  const header = `t=${ts},v1=${sig}`;
  assert.equal(verifyStripeWebhookSignature(payload, header, 'whsec_stripe', 300, ts + 60), true);
  assert.equal(verifyStripeWebhookSignature(payload, header, 'whsec_stripe', 300, ts + 999), false);
});
