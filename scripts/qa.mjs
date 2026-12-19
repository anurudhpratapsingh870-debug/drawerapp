import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const BASE_URL = (process.env.QA_BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');
const MAX_CHUNK_BYTES = 3 * 1024 * 1024;
const SKIP_LIVE = process.env.QA_SKIP_LIVE === '1';

function runStep(label, cmd, args) {
  console.log(`\n[qa] ${label}...`);
  const res = spawnSync(cmd, args, { stdio: 'inherit', shell: process.platform === 'win32' });
  if (res.status !== 0) {
    throw new Error(`Step failed: ${label} (exit ${res.status ?? 'null'})`);
  }
}

function checkDistChunks() {
  console.log('\n[qa] Checking dist/assets bundle sizes...');
  const assetsDir = path.join(process.cwd(), 'dist', 'assets');
  if (!fs.existsSync(assetsDir)) {
    throw new Error('dist/assets not found after build.');
  }
  const files = fs
    .readdirSync(assetsDir)
    .filter((f) => /\.(js|css)$/.test(f))
    .map((name) => ({
      name,
      bytes: fs.statSync(path.join(assetsDir, name)).size,
    }))
    .sort((a, b) => b.bytes - a.bytes);

  const totalBytes = files.reduce((sum, f) => sum + f.bytes, 0);
  console.log(`  Assets: ${files.length} files, total ${(totalBytes / 1024 / 1024).toFixed(2)} MiB`);
  for (const f of files.slice(0, 10)) {
    console.log(`  - ${(f.bytes / 1024).toFixed(1)} KiB  ${f.name}`);
  }
  const oversized = files.filter((f) => f.bytes > MAX_CHUNK_BYTES);
  if (oversized.length > 0) {
    throw new Error(
      `Oversized chunk(s) exceeding ${(MAX_CHUNK_BYTES / 1024 / 1024).toFixed(1)} MiB: ` +
        oversized.map((f) => `${f.name} (${(f.bytes / 1024 / 1024).toFixed(2)} MiB)`).join(', ')
    );
  }
  console.log('  OK: All dist assets within cache budget.');
}

async function assertEq(label, actual, expected) {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${expected}, got ${actual}`);
  }
  console.log(`  OK: ${label} (${actual})`);
}

async function runLiveSmoke() {
  console.log(`\n[qa] Running live API & auth smoke checks against ${BASE_URL}...`);
  const healthResp = await fetch(`${BASE_URL}/api/health`);
  await assertEq('GET /api/health status', healthResp.status, 200);
  const healthJson = await healthResp.json();
  if (!healthJson.ok) throw new Error('GET /api/health returned ok !== true');

  // Unknown API route must return JSON 404, not SPA HTML
  const missingResp = await fetch(`${BASE_URL}/api/qa-nonexistent-route`);
  await assertEq('GET /api/qa-nonexistent-route status', missingResp.status, 404);
  const ct = missingResp.headers.get('content-type') || '';
  if (!ct.includes('application/json')) {
    throw new Error(`Expected JSON 404 content-type, got: ${ct}`);
  }

  // Protected & AI routes must reject unauthenticated calls with 401
  const protectedChecks = [
    ['GET', '/api/workspace/state'],
    ['POST', '/api/ai/studio-assist'],
    ['POST', '/api/ai/suite-pipeline'],
    ['POST', '/api/ai/kernel'],
    ['POST', '/api/ai/selection-action'],
  ];
  for (const [method, route] of protectedChecks) {
    const r = await fetch(`${BASE_URL}${route}`, {
      method,
      headers: method === 'POST' ? { 'Content-Type': 'application/json' } : undefined,
      body: method === 'POST' ? '{}' : undefined,
    });
    await assertEq(`Unauth ${method} ${route}`, r.status, 401);
  }

  // Guest Bearer token minting & authenticated validation
  const guestResp = await fetch(`${BASE_URL}/api/auth/guest`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'QA Smoke Runner' }),
  });
  await assertEq('POST /api/auth/guest status', guestResp.status, 200);
  const guestJson = await guestResp.json();
  if (!guestJson.ok || !guestJson.token) {
    throw new Error('Guest token missing in /api/auth/guest response');
  }
  const authHeaders = {
    Authorization: `Bearer ${guestJson.token}`,
    'Content-Type': 'application/json',
  };

  const wsHealthResp = await fetch(`${BASE_URL}/api/workspace/health`, { headers: authHeaders });
  await assertEq('Authed GET /api/workspace/health', wsHealthResp.status, 200);

  // Sending authenticated empty body to /api/ai/kernel must pass auth and hit 400 validation
  const kernelResp = await fetch(`${BASE_URL}/api/ai/kernel`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({}),
  });
  await assertEq('Authed POST /api/ai/kernel validation', kernelResp.status, 400);

  const selResp = await fetch(`${BASE_URL}/api/ai/selection-action`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({}),
  });
  await assertEq('Authed POST /api/ai/selection-action validation', selResp.status, 400);

  const pipeResp = await fetch(`${BASE_URL}/api/ai/suite-pipeline`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({}),
  });
  await assertEq('Authed POST /api/ai/suite-pipeline validation', pipeResp.status, 400);

  console.log('  OK: All live API & AI auth checks passed.');
}

async function main() {
  runStep('Firestore security rules lint', 'npx', ['eslint', 'firestore.rules']);
  runStep('TypeScript type check', 'npx', ['tsc', '--noEmit']);
  runStep('Unit tests (src/utils/*.test.ts)', 'npx', ['--yes', 'tsx', '--test', 'src/utils/*.test.ts']);
  runStep('Production Vite build', 'npm', ['run', 'build']);
  checkDistChunks();
  if (!SKIP_LIVE) {
    await runLiveSmoke();
  } else {
    console.log('\n[qa] Skipping live checks (QA_SKIP_LIVE=1).');
  }
  console.log('\n[qa] ALL CHECKS PASSED.');
}

main().catch((err) => {
  console.error(`\n[qa] FAILED: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
