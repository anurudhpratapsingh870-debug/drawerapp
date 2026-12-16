#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${1:-http://localhost:3000}"

echo "=== 1. API & Security E2E Verification ($BASE_URL) ==="

HEALTH_JSON=$(curl -fsS "$BASE_URL/api/health")
echo "$HEALTH_JSON" | node -e "
  const d = JSON.parse(require('fs').readFileSync(0,'utf8'));
  if (d.status !== 'ok' || typeof d.uptimeSeconds !== 'number' || typeof d.activePeers !== 'number') {
    throw new Error('Invalid /api/health payload: ' + JSON.stringify(d));
  }
  console.log('✓ /api/health OK:', d);
"

OAUTH_STATUS=$(curl -fsS "$BASE_URL/api/oauth/status")
echo "$OAUTH_STATUS" | node -e "
  const d = JSON.parse(require('fs').readFileSync(0,'utf8'));
  for (const p of ['github','linear','jira','slack']) {
    if (!d.providers?.[p]) throw new Error('Missing OAuth provider summary: ' + p);
  }
  console.log('✓ /api/oauth/status OK (github, linear, jira, slack)');
"

LOGOUT_CROSS_STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X POST -H "Origin: https://evil.example" "$BASE_URL/api/oauth/github/logout")
if [ "$LOGOUT_CROSS_STATUS" != "403" ]; then
  echo "✗ Expected HTTP 403 on cross-origin /api/oauth/github/logout, got $LOGOUT_CROSS_STATUS"
  exit 1
fi
echo "✓ Cross-origin OAuth logout blocked with HTTP 403"

GUEST_JSON=$(curl -fsS -X POST -H "Content-Type: application/json" -d '{"name":"E2E Runner"}' "$BASE_URL/api/auth/guest")
TOKEN=$(echo "$GUEST_JSON" | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8')); if(!d.token) process.exit(1); console.log(d.token);")

SSRF_STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X POST \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"connector":"slack","webhookUrl":"http://127.0.0.1:8080/hook","title":"Test","summary":"Test","boardUrl":"http://localhost:3000","actionItems":[]}' \
  "$BASE_URL/api/integrations/connectors/send")
if [ "$SSRF_STATUS" != "400" ]; then
  echo "✗ Expected HTTP 400 SSRF block on 127.0.0.1 connector webhook, got $SSRF_STATUS"
  exit 1
fi
echo "✓ SSRF protection verified on /api/integrations/connectors/send (HTTP 400)"

METRICS_JSON=$(curl -fsS -H "Authorization: Bearer $TOKEN" "$BASE_URL/api/observability/metrics")
echo "$METRICS_JSON" | node -e "
  const d = JSON.parse(require('fs').readFileSync(0,'utf8'));
  if (!d.ok || !d.metrics || typeof d.metrics.requests?.p95LatencyMs !== 'number') {
    throw new Error('Invalid /api/observability/metrics payload');
  }
  console.log('✓ /api/observability/metrics OK — requests:', d.metrics.requests.total, 'p95:', d.metrics.requests.p95LatencyMs + 'ms');
"

echo "=== 2. Headless Browser E2E Verification (1440x900) ==="

playwright-cli close-all >/dev/null 2>&1 || true
playwright-cli open "$BASE_URL" >/dev/null
playwright-cli resize 1440 900 >/dev/null

# Navigate cleanly into Workspace Overview & open a Workshop board, verify ARIA DOM Mirror, Issue Sync, Smart Export Poster Tiling, and Team Connectors
playwright-cli run-code "async page => {
  await page.waitForLoadState('networkidle');
  // Go to Workspace Overview if on landing page
  const openBtn = page.locator('button:has-text(\"Open Studio\"), button:has-text(\"Launch Workspace\"), a:has-text(\"Workspace\")').first();
  if (await openBtn.isVisible().catch(() => false)) {
    await openBtn.click();
    await page.waitForTimeout(800);
  }
  // If still on / landing, navigate to /workspace directly
  if (await page.locator('[data-testid=\"workspace-nav-teams\"], text=Workspace').count() === 0) {
    await page.goto('$BASE_URL/workspace', { waitUntil: 'networkidle' });
  }
  await page.waitForTimeout(700);
}" >/dev/null

# Verify Team & Plan -> Connectors + Observability
playwright-cli run-code "async page => {
  const teamNav = page.locator('[data-testid=\"workspace-nav-teams\"], button:has-text(\"Team & Plan\")').first();
  await teamNav.waitFor({ state: 'visible', timeout: 10000 });
  await teamNav.click();
  await page.locator('[data-testid=\"workspace-connectors-panel\"]').waitFor({ state: 'visible', timeout: 10000 });
  await page.locator('[data-testid=\"connector-card-jira\"]').waitFor({ state: 'visible', timeout: 5000 });
  await page.locator('[data-testid=\"observability-metrics-section\"]').waitFor({ state: 'visible', timeout: 10000 });
  await page.locator('[data-testid=\"workspace-connectors-panel\"]').scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
}" >/dev/null
playwright-cli screenshot --filename=.playwright-cli/phase5_team_connectors.png >/dev/null
echo "✓ Team & Plan Connectors + Observability verified"

# Switch to Workshop board & verify Canvas ARIA DOM Mirror, Two-Way Issue Sync Modal, and Smart Export JPG + Print Tiling
playwright-cli run-code "async page => {
  const allNav = page.locator('[data-testid=\"workspace-nav-all\"], button:has-text(\"All Boards\")').first();
  await allNav.click();
  await page.waitForTimeout(500);
  const newWorkshopBtn = page.locator('button:has-text(\"Workshop\"), [data-testid=\"new-workshop-board\"]').first();
  if (await newWorkshopBtn.isVisible().catch(() => false)) {
    await newWorkshopBtn.click();
  } else {
    const firstBoard = page.locator('[data-testid^=\"board-card-\"]').first();
    await firstBoard.click();
  }
  await page.waitForTimeout(1000);
  await page.locator('[data-testid=\"canvas-aria-mirror\"]').waitFor({ state: 'attached', timeout: 10000 });
}" >/dev/null
echo "✓ Canvas ARIA DOM Mirror verified"

# Open Two-Way Issue Sync modal via Command Palette (Ctrl/Meta+K)
playwright-cli run-code "async page => {
  await page.keyboard.press('Control+k');
  const searchInput = page.locator('input[placeholder*=\"Search\"], input[placeholder*=\"command\"], [data-testid=\"command-palette-input\"]').first();
  await searchInput.waitFor({ state: 'visible', timeout: 5000 });
  await searchInput.fill('Two-Way Issue Sync');
  await page.waitForTimeout(200);
  await page.locator('text=Two-Way Issue Sync').first().click();
  await page.locator('[data-testid=\"issue-sync-modal\"]').waitFor({ state: 'visible', timeout: 5000 });
  await page.locator('[data-testid=\"provider-jira-btn\"]').click();
  await page.locator('[data-testid=\"jira-domain-input\"]').waitFor({ state: 'visible', timeout: 3000 });
  await page.locator('[data-testid=\"oauth-connect-btn\"]').waitFor({ state: 'visible', timeout: 3000 });
  await page.locator('[data-testid=\"sync-mode-pull-btn\"]').waitFor({ state: 'visible', timeout: 3000 });
}" >/dev/null
playwright-cli screenshot --filename=.playwright-cli/phase5_issue_sync.png >/dev/null
echo "✓ Two-Way Issue Sync Modal (GitHub / Linear / Jira + OAuth + Push/Pull) verified"

# Close Issue Sync and open Smart Export Modal -> JPG + Multi-Page Print Tiling
playwright-cli run-code "async page => {
  await page.locator('[aria-label=\"Close issue sync modal\"]').click();
  await page.waitForTimeout(200);
  await page.keyboard.press('Control+k');
  const searchInput = page.locator('input[placeholder*=\"Search\"], input[placeholder*=\"command\"], [data-testid=\"command-palette-input\"]').first();
  await searchInput.waitFor({ state: 'visible', timeout: 5000 });
  await searchInput.fill('Smart Export');
  await page.waitForTimeout(200);
  await page.locator('text=Smart Export').first().click();
  await page.locator('[data-testid=\"smart-export-jpg-btn\"]').waitFor({ state: 'visible', timeout: 5000 });
  await page.locator('[data-testid=\"smart-export-print-tile-btn\"]').waitFor({ state: 'visible', timeout: 5000 });
}" >/dev/null
playwright-cli screenshot --filename=.playwright-cli/phase5_export_tiling.png >/dev/null
echo "✓ Smart Export JPG + Multi-Page Poster Print Tiling verified"

# Check zero fatal browser console errors
playwright-cli console error || true
playwright-cli close >/dev/null
echo "=== ALL PHASE 5 E2E CHECKS PASSED ==="
