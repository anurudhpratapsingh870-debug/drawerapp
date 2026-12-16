import test from 'node:test';
import assert from 'node:assert/strict';
import {
  consumeOAuthState,
  createOAuthState,
  getRedirectUri,
  isAllowedRequestOrigin,
  OAUTH_PROVIDER_CONFIGS,
  saveProviderSessionToken,
  getProviderSessionRecord,
  removeProviderFromSession,
  renderOAuthCallbackHtml,
} from './serverOAuthHelpers';
import {
  applyPulledIssueStatusToElement,
  buildGoogleDocOutlineMarkdown,
  buildGoogleSheetsCsvExport,
  buildSlackBoardDigestPayload,
  buildTeamsAdaptiveCardPayload,
  extractLinkedTrackerTarget,
  normalizeTrackerStatus,
} from './workspaceConnectorsEngine';
import { ServerObservabilityTracker } from './serverObservability';
import { createExcalidrawElement } from './excalidrawEngine';

test('OAuth browser-bound CSRF state + SHA-256 nonce validates once and rejects replay or wrong origin', () => {
  const { state, nonce, codeChallenge } = createOAuthState('github', { withPkce: true });
  assert.ok(state.length >= 32);
  assert.ok(nonce.length >= 32);
  assert.ok(codeChallenge && codeChallenge.length >= 20);

  // Wrong provider or wrong cookie nonce fails
  assert.equal(consumeOAuthState('linear', state, nonce).ok, false);

  const { state: state2, nonce: nonce2 } = createOAuthState('jira');
  assert.equal(consumeOAuthState('jira', state2, 'tampered_nonce').ok, false);

  // Consumed once already; fresh state succeeds once then replays fail
  const fresh = createOAuthState('jira');
  const first = consumeOAuthState('jira', fresh.state, fresh.nonce);
  assert.equal(first.ok, true);
  const replay = consumeOAuthState('jira', fresh.state, fresh.nonce);
  assert.equal(replay.ok, false);

  assert.equal(OAUTH_PROVIDER_CONFIGS.jira.callbackPath, '/auth/callback/jira');
  assert.ok(getRedirectUri('/auth/callback/github').endsWith('/auth/callback/github'));
  assert.equal(isAllowedRequestOrigin(undefined), false);
});

test('Multi-provider OAuth session storage keeps GitHub and Jira isolated and renders safe HTML callback', () => {
  const sid = saveProviderSessionToken(undefined, 'github', {
    accessToken: 'gh_tok',
    accountLabel: 'alice',
    connectedAt: new Date().toISOString(),
  });
  saveProviderSessionToken(sid, 'jira', {
    accessToken: 'jira_tok',
    cloudId: 'cloud_123',
    connectedAt: new Date().toISOString(),
  });

  assert.equal(getProviderSessionRecord(sid, 'github')?.accessToken, 'gh_tok');
  assert.equal(getProviderSessionRecord(sid, 'jira')?.cloudId, 'cloud_123');

  removeProviderFromSession(sid, 'github');
  assert.equal(getProviderSessionRecord(sid, 'github'), null);
  assert.equal(getProviderSessionRecord(sid, 'jira')?.accessToken, 'jira_tok');

  const html = renderOAuthCallbackHtml(false, 'jira', '<script>alert(1)</script>');
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(html.includes('OAUTH_AUTH_ERROR'));
});

test('Two-way tracker status merge updates sticky color and strips prior status badge', () => {
  const sticky = createExcalidrawElement({
    id: 'st1',
    type: 'sticky',
    x: 0,
    y: 0,
    text: '[ENG-12 · Open]\nUpgrade Redis pool',
    backgroundColor: '#FEF08A',
    link: 'https://acme.atlassian.net/browse/ENG-12',
  });

  const target = extractLinkedTrackerTarget(sticky.link);
  assert.equal(target?.provider, 'jira');
  assert.equal(target?.identifier, 'ENG-12');

  const updated = applyPulledIssueStatusToElement(sticky, {
    provider: 'jira',
    id: '10012',
    identifier: 'ENG-12',
    title: 'Upgrade Redis pool',
    status: 'Done',
    normalizedState: normalizeTrackerStatus('Done'),
    url: 'https://acme.atlassian.net/browse/ENG-12',
  });

  assert.equal(updated.backgroundColor, '#DCFCE7');
  assert.equal(updated.text, '[ENG-12 · Done]\nUpgrade Redis pool');
});

test('Slack Block Kit, Teams Adaptive Card, and Google Docs/Sheets exports format valid payloads', () => {
  const slack = buildSlackBoardDigestPayload({
    title: 'Q3 Roadmap',
    summary: '4 action items agreed',
    boardUrl: 'https://example.run.app/?scene=1',
    actionItems: ['Ship edge cache', 'Run load test'],
  });
  assert.ok(Array.isArray(slack.blocks));

  const teams = buildTeamsAdaptiveCardPayload({
    title: 'Q3 Roadmap',
    summary: '4 action items agreed',
    boardUrl: 'https://example.run.app/?scene=1',
    actionItems: ['Ship edge cache'],
  });
  assert.equal(teams.type, 'message');

  const s = createExcalidrawElement({ id: '1', type: 'sticky', x: 0, y: 0, text: 'Improve "checkout" UX', votes: 5 });
  const md = buildGoogleDocOutlineMarkdown('Sprint Retro', [s]);
  assert.ok(md.includes('# Sprint Retro'));
  assert.ok(md.includes('(5 votes)'));

  const csv = buildGoogleSheetsCsvExport('Sprint Retro', [s]);
  assert.ok(csv.includes('""checkout""'));
});

test('ServerObservabilityTracker computes real request buckets and latency percentiles', () => {
  const obs = new ServerObservabilityTracker();
  obs.recordHttpRequest('/api/health', 200, 4);
  obs.recordHttpRequest('/api/v1/boards', 200, 18);
  obs.recordHttpRequest('/api/workspace/tokens', 403, 7);
  obs.recordHttpRequest('/api/ai/diagram', 503, 120);
  obs.recordWsConnection();
  obs.recordWsMessage();
  obs.recordIssueSync();

  const snap = obs.getSnapshot({ activeRooms: 2, activePeers: 5 });
  assert.equal(snap.requests.total, 4);
  assert.equal(snap.requests.status2xx3xx, 2);
  assert.equal(snap.requests.status4xx, 1);
  assert.equal(snap.requests.status5xx, 1);
  assert.ok(snap.requests.p95LatencyMs >= 18);
  assert.equal(snap.realtime.activeRooms, 2);
  assert.equal(snap.integrations.issueSyncOps, 1);
});
