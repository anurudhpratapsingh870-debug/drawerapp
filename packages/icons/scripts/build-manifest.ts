/**
 * Build Manifest Script for packages/icons.
 * Walks packages/icons/assets/<category>/*.svg, sanitizes & prefixes <defs> IDs,
 * detects monochrome vs full-color SVGs, pairs _light/_dark variants, and emits
 * packages/icons/dist/search-index.json.
 *
 * Usage: npx tsx packages/icons/scripts/build-manifest.ts
 */

import fs from 'node:fs';
import path from 'node:path';
import { sanitizeSvgFailClosed } from './sanitize-svg.ts';

const ROOT = path.resolve(process.cwd(), 'packages/icons');
const ASSETS_DIR = path.join(ROOT, 'assets');
const DIST_DIR = path.join(ROOT, 'dist');

export interface BuiltIconEntry {
  id: string;
  name: string;
  category: string;
  tags: string[];
  isMonochrome: boolean;
  hasDarkVariant: boolean;
  viewBox: string;
  path: string;
}

function buildManifest() {
  if (!fs.existsSync(ASSETS_DIR)) {
    fs.mkdirSync(ASSETS_DIR, { recursive: true });
  }
  fs.mkdirSync(DIST_DIR, { recursive: true });

  const entries: BuiltIconEntry[] = [];
  const categories = fs
    .readdirSync(ASSETS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  for (const category of categories) {
    const dir = path.join(ASSETS_DIR, category);
    const files = fs
      .readdirSync(dir)
      .filter((f) => f.toLowerCase().endsWith('.svg'))
      .sort();
    const fileSet = new Set(files);

    for (const file of files) {
      if (/_dark\.svg$/i.test(file)) continue;
      const base = file.replace(/(_light)?\.svg$/i, '');
      const hasDarkVariant = fileSet.has(`${base}_dark.svg`);
      const fullPath = path.join(dir, file);
      const raw = fs.readFileSync(fullPath, 'utf-8');
      const res = sanitizeSvgFailClosed(raw, { idPrefix: `${category}_${base}` });
      if (!res.ok) continue;

      const isMonochrome =
        category === 'general' ||
        (!/fill=["']#(?!fff|000|none)/i.test(res.svg) && /currentColor/i.test(res.svg));

      entries.push({
        id: `${category}:${base}`,
        name: base.replace(/[-_]+/g, ' '),
        category,
        tags: [category, ...base.toLowerCase().split(/[-_]+/).filter(Boolean)],
        isMonochrome,
        hasDarkVariant,
        viewBox: res.viewBox,
        path: `/icons/${category}/${file}`,
      });
    }
  }

  fs.writeFileSync(
    path.join(DIST_DIR, 'search-index.json'),
    JSON.stringify({ generatedAt: new Date().toISOString(), count: entries.length, icons: entries }, null, 2)
  );
  console.log(`Built icon manifest with ${entries.length} icons across ${categories.length} packs.`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  buildManifest();
}
