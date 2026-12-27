/**
 * Standalone Single-Tree Full-Stack Repo Exporter & Readiness Checker
 * Proves any Calque app under apps/<name> can be exported into its own standalone Git repository
 * with BOTH its isolated backend (server.js + REST + SSO + MCP) AND its standalone UI entry config
 * (vite.config.ts + index.html + main.tsx).
 *
 * Usage:
 *   node scripts/export-app-repo.mjs --all --dry-run
 *   node scripts/export-app-repo.mjs --app schema --out C:\tmp\calque-schema-repo
 */
import fs from 'fs';
import path from 'path';

const ROOT = path.resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const all = args.includes('--all');
const appFlag = args.indexOf('--app');
const outFlag = args.indexOf('--out');
const targetOut = outFlag >= 0 ? path.resolve(args[outFlag + 1]) : null;

const appsRoot = path.join(ROOT, 'apps');
const availableApps = fs.existsSync(appsRoot)
  ? fs.readdirSync(appsRoot, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)
  : [];

const selectedApps = all
  ? availableApps
  : appFlag >= 0 && args[appFlag + 1]
    ? [args[appFlag + 1]]
    : [];

if (selectedApps.length === 0) {
  console.error('Usage: node scripts/export-app-repo.mjs (--all | --app <name>) [--dry-run] [--out <dir>]');
  process.exit(1);
}

const REQUIRED_FILES = ['package.json', 'tsconfig.json', 'server.ts', 'server.js', 'README.md', '.env.example'];
const PKG_DEPS = {
  contracts: [],
  'auth-sync': ['contracts'],
  'canvas-engine': ['contracts'],
  sdk: ['contracts'],
  storage: ['contracts'],
  'service-kit': ['contracts', 'auth-sync', 'storage'],
};

const APP_FRONTEND_ENTRY = {
  hq: { title: 'Calque HQ', initialPath: '/app/home', port: 3100 },
  schema: { title: 'Calque Schema — Architecture Governance', initialPath: '/app/schema', port: 3101 },
  deck: { title: 'Calque Deck', initialPath: '/deck', port: 3102 },
  frame: { title: 'Calque Frame', initialPath: '/frame', port: 3103 },
  flow: { title: 'Calque Flow', initialPath: '/flow', port: 3104 },
  plan: { title: 'Calque Plan', initialPath: '/plan', port: 3105 },
  atlas: { title: 'Calque Atlas', initialPath: '/atlas', port: 3106 },
  sketch: { title: 'Calque Sketch', initialPath: '/trace', port: 3107 },
  workshop: { title: 'Calque Workshop', initialPath: '/huddle', port: 3108 },
};

function collectPackages(pkgJson) {
  const deps = Object.keys(pkgJson.dependencies || {})
    .filter((k) => k.startsWith('@calque/'))
    .map((k) => k.replace('@calque/', ''));
  const seen = new Set();
  const visit = (p) => {
    if (seen.has(p)) return;
    seen.add(p);
    for (const d of PKG_DEPS[p] || []) visit(d);
  };
  for (const d of deps) visit(d);
  return Array.from(seen);
}

function writeStandaloneFrontendScaffold(targetDir, appName, meta) {
  const uiDir = path.join(targetDir, 'standalone');
  fs.mkdirSync(uiDir, { recursive: true });

  fs.writeFileSync(
    path.join(uiDir, 'index.html'),
    `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${meta.title}</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="./main.tsx"></script>
  </body>
</html>
`,
    'utf8'
  );

  fs.writeFileSync(
    path.join(uiDir, 'main.tsx'),
    `import React from 'react';
import { createRoot } from 'react-dom/client';
import '../src/index.css';
import App from '../src/App';

if (window.location.pathname === '/' && '${meta.initialPath}' !== '/') {
  window.history.replaceState({}, '', '${meta.initialPath}');
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
`,
    'utf8'
  );

  fs.writeFileSync(
    path.join(uiDir, 'vite.config.ts'),
    `import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

export default defineConfig({
  root: path.resolve(__dirname),
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '..'),
    },
  },
  server: {
    port: ${meta.port + 1000},
    proxy: {
      '/api': 'http://127.0.0.1:${meta.port}',
      '/ws': { target: 'ws://127.0.0.1:${meta.port}', ws: true },
    },
  },
  build: {
    outDir: path.resolve(__dirname, '../dist'),
    emptyOutDir: true,
  },
});
`,
    'utf8'
  );

  fs.writeFileSync(
    path.join(uiDir, 'tsconfig.json'),
    JSON.stringify(
      {
        compilerOptions: {
          target: 'ES2022',
          module: 'ESNext',
          moduleResolution: 'bundler',
          jsx: 'react-jsx',
          strict: true,
          skipLibCheck: true,
          noEmit: true,
          paths: { '@/*': ['../*'] },
        },
        include: ['.', '../src', '../packages'],
      },
      null,
      2
    ),
    'utf8'
  );
}

let errors = 0;
for (const appName of selectedApps) {
  const appDir = path.join(appsRoot, appName);
  if (!fs.existsSync(appDir)) {
    console.error(`[export] Missing app directory: apps/${appName}`);
    errors += 1;
    continue;
  }
  const missing = REQUIRED_FILES.filter((f) => !fs.existsSync(path.join(appDir, f)));
  if (missing.length > 0) {
    console.error(`[export] apps/${appName} missing required files: ${missing.join(', ')}`);
    errors += 1;
    continue;
  }
  const pkgJson = JSON.parse(fs.readFileSync(path.join(appDir, 'package.json'), 'utf8'));
  const requiredPkgs = collectPackages(pkgJson);
  const meta = APP_FRONTEND_ENTRY[appName] || { title: `Calque ${appName}`, initialPath: '/', port: 3100 };

  if (dryRun || !targetOut) {
    console.log(
      `[export] READY apps/${appName} -> packages=[${requiredPkgs.join(', ')}] bundle=${fs.statSync(path.join(appDir, 'server.js')).size}B uiEntry=${meta.initialPath}`
    );
    continue;
  }

  if (selectedApps.length > 1) {
    console.error('[export] --out requires a single --app <name>.');
    process.exit(1);
  }
  fs.rmSync(targetOut, { recursive: true, force: true });
  fs.mkdirSync(path.join(targetOut, 'apps', appName), { recursive: true });
  fs.cpSync(appDir, path.join(targetOut, 'apps', appName), { recursive: true });

  for (const pkg of requiredPkgs) {
    const srcPkg = path.join(ROOT, 'packages', pkg);
    if (fs.existsSync(srcPkg)) {
      fs.mkdirSync(path.join(targetOut, 'packages', pkg), { recursive: true });
      fs.cpSync(srcPkg, path.join(targetOut, 'packages', pkg), { recursive: true });
    }
  }

  // Always include shared pure canvas-engine when exporting canvas-powered standalone UI apps
  if (['schema', 'sketch', 'workshop', 'hq'].includes(appName)) {
    const ce = path.join(ROOT, 'packages', 'canvas-engine');
    if (fs.existsSync(ce) && !fs.existsSync(path.join(targetOut, 'packages', 'canvas-engine'))) {
      fs.mkdirSync(path.join(targetOut, 'packages', 'canvas-engine'), { recursive: true });
      fs.cpSync(ce, path.join(targetOut, 'packages', 'canvas-engine'), { recursive: true });
    }
    const ic = path.join(ROOT, 'packages', 'icons');
    if (fs.existsSync(ic)) {
      fs.mkdirSync(path.join(targetOut, 'packages', 'icons'), { recursive: true });
      fs.cpSync(ic, path.join(targetOut, 'packages', 'icons'), { recursive: true });
    }
  }

  // Copy bridged schema route dependencies when exporting apps/schema
  if (appName === 'schema') {
    fs.mkdirSync(path.join(targetOut, 'server', 'routes'), { recursive: true });
    for (const f of [
      'server/routes/schemaPlatformRoutes.ts',
      'server/routes/schemaGovernanceRoutes.ts',
      'server/routes/studioAiRoutes.ts',
    ]) {
      const from = path.join(ROOT, f);
      if (fs.existsSync(from)) fs.cpSync(from, path.join(targetOut, f));
    }
  }

  // Copy frontend src/, public/, and standalone UI config so the single exported tree builds & runs solo!
  const srcFrom = path.join(ROOT, 'src');
  if (fs.existsSync(srcFrom)) {
    fs.cpSync(srcFrom, path.join(targetOut, 'src'), {
      recursive: true,
      filter: (p) => !p.endsWith('.test.ts') && !p.endsWith('.test.tsx'),
    });
  }
  const pubFrom = path.join(ROOT, 'public');
  if (fs.existsSync(pubFrom)) {
    fs.cpSync(pubFrom, path.join(targetOut, 'public'), { recursive: true });
  }
  writeStandaloneFrontendScaffold(targetOut, appName, meta);

  const rootPkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const standalonePkg = {
    name: `calque-${appName}-standalone`,
    version: '1.0.0',
    private: true,
    type: 'module',
    scripts: {
      start: `node apps/${appName}/server.js`,
      dev: `tsx apps/${appName}/server.ts`,
      'dev:ui': 'vite --config standalone/vite.config.ts',
      'build:ui': 'vite build --config standalone/vite.config.ts',
      build: 'vite build --config standalone/vite.config.ts',
    },
    dependencies: {
      ...(rootPkg.dependencies || {}),
      express: rootPkg.dependencies?.express || '^4.21.2',
    },
    devDependencies: {
      ...(rootPkg.devDependencies || {}),
    },
  };
  fs.writeFileSync(path.join(targetOut, 'package.json'), JSON.stringify(standalonePkg, null, 2), 'utf8');
  fs.writeFileSync(path.join(targetOut, '.gitignore'), 'node_modules/\ndist/\n.velum-data*/\n.env\n', 'utf8');
  fs.cpSync(path.join(appDir, 'README.md'), path.join(targetOut, 'README.md'));
  fs.cpSync(path.join(appDir, '.env.example'), path.join(targetOut, '.env.example'));
  console.log(`[export] EXPORTED FULL-STACK apps/${appName} -> ${targetOut} (packages: ${requiredPkgs.join(', ')}, uiEntry: ${meta.initialPath})`);
}

if (errors > 0) process.exit(1);
console.log(`[export] OK: ${selectedApps.length} app(s) verified repo-ready.`);
