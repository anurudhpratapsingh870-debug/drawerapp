import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOtpAuthUri,
  encodeBase32,
  generateBackupCodes,
  generateCurrentTotp,
  generateTotpForCounter,
  generateTotpSecret,
  verifyTotpCode,
} from './totpEngine';
import {
  canMemberPerformGovernanceAction,
  isSafeWebhookTargetUrl,
  maskSecretKeyHint,
} from './workspaceGovernanceEngine';

test('totpEngine: RFC-6238 base32 encoding, otpauth URI, backup codes & time-window verification succeed', () => {
  const secretBytes = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);
  const secret = encodeBase32(secretBytes);
  assert.ok(secret.length >= 16);

  // RFC-6238 Appendix B SHA-1 test vector ("12345678901234567890" at T=59s -> counter=1 -> 94287082, last 6 = 287082)
  assert.equal(generateTotpForCounter('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', 1, 6), '287082');

  const generatedSecret = generateTotpSecret(secretBytes);
  assert.equal(generatedSecret, secret);
  const backups = generateBackupCodes();
  assert.equal(backups.length, 6);
  for (const b of backups) {
    assert.match(b, /^[A-Z2-7]{4}-[A-Z2-7]{4}$/);
  }

  const uri = buildOtpAuthUri('founder@velum.design', secret, 'Velum Studio');
  assert.ok(uri.startsWith('otpauth://totp/Velum%20Studio%3Afounder%40velum.design'));
  assert.ok(uri.includes(`secret=${secret}`));

  const now = 1_760_000_000_000;
  const code = generateCurrentTotp(secret, now);
  assert.match(code, /^\d{6}$/);
  assert.equal(verifyTotpCode(secret, code, now), true);
  // Neighboring 30s step still accepted inside windowSteps=1
  assert.equal(verifyTotpCode(secret, code, now + 29_000), true);
  // Wrong 6-digit code fails
  const wrong = code === '000000' ? '111111' : '000000';
  assert.equal(verifyTotpCode(secret, wrong, now), false);
});

test('workspaceGovernanceEngine: enforces RBAC, masks BYOK secrets & blocks SSRF webhooks', () => {
  assert.equal(canMemberPerformGovernanceAction('Owner', 'manage_security'), true);
  assert.equal(canMemberPerformGovernanceAction('Admin', 'manage_tokens'), true);
  assert.equal(canMemberPerformGovernanceAction('Editor', 'edit_board'), true);
  assert.equal(canMemberPerformGovernanceAction('Editor', 'manage_security'), false);
  assert.equal(canMemberPerformGovernanceAction('Viewer', 'edit_board'), false);

  assert.equal(maskSecretKeyHint('AIzaSyDemoSecretKey12345'), 'AIza••••2345');
  assert.equal(maskSecretKeyHint('short'), '••••••••');

  assert.equal(isSafeWebhookTargetUrl('https://hooks.slack.com/services/T0/B0/XYZ').ok, true);
  assert.equal(isSafeWebhookTargetUrl('http://127.0.0.1:8080/hook').ok, false);
  assert.equal(isSafeWebhookTargetUrl('http://169.254.169.254/latest/meta-data').ok, false);
  assert.equal(isSafeWebhookTargetUrl('http://192.168.1.50/internal').ok, false);
  assert.equal(isSafeWebhookTargetUrl('javascript:alert(1)').ok, false);
});
