/**
 * Vendor Icon Sync CLI for packages/icons.
 * Supports importing official vendor icon ZIP bundles into packages/icons/assets/<pack>/:
 *   npx tsx packages/icons/scripts/sync-icons.ts \
 *     --aws-zip=./aws.zip --azure-zip=./azure.zip --gcp-zip=./gcp.zip \
 *     --oci-zip=./oci.zip --k8s-zip=./k8s.zip --cisco-zip=./cisco.zip
 *
 * Uses `fflate` (already installed) so zero native unzip binary is required.
 */

import fs from 'node:fs';
import path from 'node:path';
import { strFromU8, unzipSync } from 'fflate';
import { sanitizeSvgFailClosed } from './sanitize-svg.ts';

const ASSETS_ROOT = path.resolve(process.cwd(), 'packages/icons/assets');

const PACK_FLAGS: Array<{ flag: string; pack: string }> = [
  { flag: '--aws-zip', pack: 'aws' },
  { flag: '--azure-zip', pack: 'azure' },
  { flag: '--gcp-zip', pack: 'gcp' },
  { flag: '--oci-zip', pack: 'oci' },
  { flag: '--k8s-zip', pack: 'k8s' },
  { flag: '--cisco-zip', pack: 'network' },
];

function slugifyName(rawName: string): string {
  return rawName
    .replace(/\.svg$/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

function importZipPack(zipPath: string, pack: string): number {
  const absZip = path.resolve(process.cwd(), zipPath);
  if (!fs.existsSync(absZip)) {
    throw new Error(`ZIP not found: ${absZip}`);
  }
  const destDir = path.join(ASSETS_ROOT, pack);
  fs.mkdirSync(destDir, { recursive: true });

  const archive = unzipSync(fs.readFileSync(absZip));
  let imported = 0;

  for (const [entryPath, bytes] of Object.entries(archive)) {
    if (!entryPath.toLowerCase().endsWith('.svg')) continue;
    if (entryPath.includes('__MACOSX/')) continue;
    const baseName = path.basename(entryPath);
    const slug = slugifyName(baseName);
    if (!slug) continue;

    const rawSvg = strFromU8(bytes);
    const sanitized = sanitizeSvgFailClosed(rawSvg, { idPrefix: `${pack}_${slug}` });
    if (!sanitized.ok) continue;

    fs.writeFileSync(path.join(destDir, `${slug}.svg`), sanitized.svg, 'utf-8');
    imported += 1;
  }
  return imported;
}

function main() {
  const args = process.argv.slice(2);
  let total = 0;
  for (const { flag, pack } of PACK_FLAGS) {
    const match = args.find((a) => a.startsWith(`${flag}=`));
    if (!match) continue;
    const zipPath = match.slice(flag.length + 1);
    const count = importZipPack(zipPath, pack);
    console.log(`[${pack}] Imported ${count} sanitized SVG icon(s) from ${zipPath}`);
    total += count;
  }
  if (total === 0) {
    console.log(
      'No vendor ZIP flags supplied. Built-in offline SVGs remain active across all 8 packs. Pass --aws-zip=... / --azure-zip=... / --gcp-zip=... / --oci-zip=... / --k8s-zip=... / --cisco-zip=... to expand.'
    );
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
