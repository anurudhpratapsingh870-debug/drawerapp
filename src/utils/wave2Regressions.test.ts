import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const readRepoFile = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8');

test('BUG-WS-003: firebase.ts defers testConnection behind onAuthStateChanged', () => {
  const src = readRepoFile('src/firebase.ts');
  assert.doesNotMatch(src, /^void testConnection\(\);/m);
  assert.match(src, /onAuthStateChanged\(auth,\s*\(user\)\s*=>\s*\{/);
  assert.match(src, /if\s*\(connectionTested\s*\|\|\s*!auth\.currentUser\)\s*return;/);
  assert.match(src, /unsubConnectionProbe\(\);/);
});

test('Wave 2: clientAuth.ts cools down guest token retries on non-OK, bad JSON, and network failure', () => {
  const src = readRepoFile('src/services/clientAuth.ts');
  const cooldownMatches = src.match(/guestTokenCooldownUntil = Date\.now\(\) \+ 15_000;/g) ?? [];
  assert.ok(
    cooldownMatches.length >= 3,
    `Expected >= 3 cooldown guards (non-OK, bad JSON, catch), found ${cooldownMatches.length}`
  );
  assert.match(src, /if\s*\(!resp\.ok\)\s*\{\s*guestTokenCooldownUntil = Date\.now\(\) \+ 15_000;/);
});

test('Wave 2: collabClient.ts uses capped exponential backoff and cleans up online listener', () => {
  const src = readRepoFile('src/services/collabClient.ts');
  assert.match(src, /if\s*\(this\.reconnectAttempts >= 5\)\s*return;/);
  assert.match(src, /Math\.min\(2500 \* Math\.pow\(2,\s*this\.reconnectAttempts\),\s*30_000\)/);
  assert.match(src, /this\.reconnectAttempts = 0;/);
  assert.match(src, /window\.addEventListener\('online',\s*this\.handleOnline\)/);
  assert.match(src, /window\.removeEventListener\('online',\s*this\.handleOnline\)/);
});

test('BUG-SYS-006: vite.config.ts splits studio engines naturally without monolithic studio-engines chunk', () => {
  const src = readRepoFile('vite.config.ts');
  assert.doesNotMatch(src, /name:\s*'studio-engines'/);
});

test('BUG-TRC-002: App.tsx preloads active editor shell chunk in parallel with WhiteboardEditor', () => {
  const src = readRepoFile('src/App.tsx');
  assert.match(src, /if\s*\(activeView !== 'editor'\)\s*return;/);
  assert.match(src, /void import\('\.\/components\/shells\/SketchDesignShell'\);/);
  assert.match(src, /void import\('\.\/components\/shells\/WorkshopBoardShell'\);/);
  assert.match(src, /void import\('\.\/components\/shells\/ArchitectWorkbenchShell'\);/);
});
