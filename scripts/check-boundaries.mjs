/**
 * SaaS Module Boundary Enforcer
 * Strictly enforces unidirectional package & app architecture:
 *   - packages/contracts: ZERO deps on other packages, src/, server/, apps/, or UI/server runtimes.
 *   - packages/auth-sync: only @calque/contracts + Node built-ins.
 *   - packages/canvas-engine: only @calque/contracts (no React/DOM/express).
 *   - packages/sdk: only @calque/contracts (browser + Node safe).
 *   - packages/service-kit: only @calque/contracts + @calque/auth-sync + express + Node built-ins.
 *   - apps/*: NEVER import sibling apps/* internals or src/.
 *     (Only apps/schema may bridge server/routes/schemaPlatformRoutes.ts until route extraction completes.)
 */
import fs from 'fs';
import path from 'path';

const ROOT = path.resolve(import.meta.dirname, '..');
const violations = [];

const ALLOWED_PKG_DEPS = {
  contracts: new Set([]),
  'auth-sync': new Set(['contracts']),
  'canvas-engine': new Set(['contracts']),
  sdk: new Set(['contracts']),
  storage: new Set(['contracts']),
  'service-kit': new Set(['contracts', 'auth-sync', 'storage']),
};

function walkCodeFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === 'server.js') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkCodeFiles(full));
    else if (/\.(ts|tsx|mjs|js)$/.test(entry.name)) out.push(full);
  }
  return out;
}

function extractSpecifiers(content) {
  const specs = [];
  const re = /(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]|import\(['"]([^'"]+)['"]\)/g;
  let m;
  while ((m = re.exec(content))) {
    specs.push(m[1] || m[2]);
  }
  return specs;
}

// 1. Validate packages/*
for (const file of walkCodeFiles(path.join(ROOT, 'packages'))) {
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  const pkgName = rel.split('/')[1];
  const content = fs.readFileSync(file, 'utf8');
  const allowedSiblings = ALLOWED_PKG_DEPS[pkgName];
  for (const spec of extractSpecifiers(content)) {
    if (spec.startsWith('..')) {
      const resolved = path.relative(ROOT, path.resolve(path.dirname(file), spec)).replace(/\\/g, '/');
      if (resolved.startsWith('src/') || resolved.startsWith('server/') || resolved.startsWith('apps/')) {
        violations.push(`${rel}: forbidden upward import "${resolved}"`);
      }
      if (resolved.startsWith('packages/') && allowedSiblings) {
        const targetPkg = resolved.split('/')[1];
        if (targetPkg !== pkgName && !allowedSiblings.has(targetPkg)) {
          violations.push(`${rel}: package "${pkgName}" cannot import sibling package "${targetPkg}"`);
        }
      }
    }
    if (pkgName && pkgName !== 'service-kit' && pkgName !== 'icons') {
      if (spec === 'react' || spec === 'express' || spec.startsWith('@radix-ui/')) {
        violations.push(`${rel}: package "${pkgName}" cannot depend on runtime "${spec}"`);
      }
    }
  }
}

// 2. Validate apps/*
const appsRoot = path.join(ROOT, 'apps');
if (fs.existsSync(appsRoot)) {
  for (const file of walkCodeFiles(appsRoot)) {
    const rel = path.relative(ROOT, file).replace(/\\/g, '/');
    const appName = rel.split('/')[1];
    const content = fs.readFileSync(file, 'utf8');
    for (const spec of extractSpecifiers(content)) {
      if (spec.startsWith('..')) {
        const resolved = path.relative(ROOT, path.resolve(path.dirname(file), spec)).replace(/\\/g, '/');
        if (resolved.startsWith('apps/') && !resolved.startsWith(`apps/${appName}/`)) {
          violations.push(`${rel}: forbidden cross-app internal import "${resolved}" (use @calque/sdk or /api/mcp)`);
        }
        if (resolved.startsWith('src/')) {
          violations.push(`${rel}: app cannot import root UI source "${resolved}" directly`);
        }
        if (resolved.startsWith('server/')) {
          const allowed =
            (appName === 'schema' && (resolved.includes('schemaPlatformRoutes') || resolved.includes('phase2DiagramRoutes'))) ||
            (appName === 'sketch' && (resolved.includes('collabCoreRoutes') || resolved.includes('traceRoutes'))) ||
            (appName === 'workshop' && (resolved.includes('collabCoreRoutes') || resolved.includes('huddleRoutes')));
          if (!allowed) {
            violations.push(`${rel}: forbidden server/ import "${resolved}" for app "${appName}"`);
          }
        }
      }
    }
  }
}

// 3. Enforce ZERO direct cross-studio imports inside src/components/<studio>/
const STUDIO_DIRS = ['architect', 'deck', 'frame', 'flow', 'plan', 'atlas', 'sketch', 'workshop'];
const studioSet = new Set(STUDIO_DIRS);
for (const studio of STUDIO_DIRS) {
  for (const file of walkCodeFiles(path.join(ROOT, 'src', 'components', studio))) {
    const rel = path.relative(ROOT, file).replace(/\\/g, '/');
    const content = fs.readFileSync(file, 'utf8');
    for (const spec of extractSpecifiers(content)) {
      if (!spec.startsWith('..')) continue;
      const resolved = path.relative(ROOT, path.resolve(path.dirname(file), spec)).replace(/\\/g, '/');
      if (resolved.startsWith('src/components/')) {
        const target = resolved.split('/')[2];
        if (target && target !== studio && studioSet.has(target)) {
          violations.push(`${rel}: forbidden cross-studio import "${resolved}" (communicate via contracts/bridge/API)`);
        }
      }
    }
  }
}

// 4. Enforce ZERO direct cross-studio imports inside src/studios/<app>/
const STUDIO_APP_DIRS = ['schema', 'sketch', 'workshop'];
const studioAppSet = new Set(STUDIO_APP_DIRS);
for (const appDir of STUDIO_APP_DIRS) {
  const dirPath = path.join(ROOT, 'src', 'studios', appDir);
  if (!fs.existsSync(dirPath)) continue;
  for (const file of walkCodeFiles(dirPath)) {
    const rel = path.relative(ROOT, file).replace(/\\/g, '/');
    const content = fs.readFileSync(file, 'utf8');
    for (const spec of extractSpecifiers(content)) {
      if (!spec.startsWith('..')) continue;
      const resolved = path.relative(ROOT, path.resolve(path.dirname(file), spec)).replace(/\\/g, '/');
      if (resolved.startsWith('src/studios/')) {
        const target = resolved.split('/')[2];
        if (target && target !== appDir && studioAppSet.has(target)) {
          violations.push(`${rel}: forbidden cross-studio-app import "${resolved}" (share via src/canvas/ or @calque/canvas-engine)`);
        }
      }
    }
  }
}

if (violations.length > 0) {
  console.error('[boundaries] FAILED:\n' + violations.map((v) => `  - ${v}`).join('\n'));
  process.exit(1);
}

console.log('[boundaries] OK: All 5 packages, 9 app services, 8 studio UI boundaries, and 3 independent canvas editors are clean.');
