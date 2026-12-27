/**
 * Unified Searchable 8-Pack SVG Icon Catalog & Strict Custom SVG Sanitizer.
 *
 * Single source of truth: re-exports the 190+ offline vector icons from
 * `packages/icons/src/manifest.ts` so every Schema surface (picker, DSL engine,
 * API render, CodeMirror autocomplete) shares identical icon IDs & SVGs.
 */
import {
  BUILTIN_SCHEMA_ICONS,
  SCHEMA_ICON_PACKS,
  type SchemaIconPackId,
} from '../../packages/icons/src/manifest';

export const ICON_PACKS = SCHEMA_ICON_PACKS;
export type IconPackId = SchemaIconPackId;

export interface CatalogIconItem {
  id: string;
  name: string;
  pack: IconPackId;
  category: string;
  keywords: string[];
  color: string;
  svgBody: string;
}

export interface CustomTeamIcon {
  id: string;
  name: string;
  svgSanitized: string;
  createdAt: string;
}

export const BUILTIN_ICON_CATALOG: readonly CatalogIconItem[] = BUILTIN_SCHEMA_ICONS.map((icon) => ({
  id: icon.id,
  name: icon.name,
  pack: icon.category,
  category: icon.category,
  keywords: icon.tags,
  color: icon.accentColor === 'currentColor' ? '#475569' : icon.accentColor,
  svgBody: icon.bodySvg,
}));

/**
 * Strictly sanitizes uploaded custom SVG markup before storing or rendering.
 * Strips scripts, foreignObject, embedded objects, event handlers, javascript: URLs,
 * and dangerous CSS directives.
 */
export function sanitizeCustomSvg(raw: string):
  | { ok: true; svg: string }
  | { ok: false; error: string } {
  if (typeof raw !== 'string' || !raw.trim()) {
    return { ok: false, error: 'SVG content is required.' };
  }
  if (raw.length > 64_000) {
    return { ok: false, error: 'SVG file exceeds 64 KB limit.' };
  }
  let svg = raw.trim();
  if (!/<svg[\s>]/i.test(svg) || !/<\/svg>/i.test(svg)) {
    return { ok: false, error: 'Uploaded file must contain a valid <svg>...</svg> element.' };
  }

  svg = svg
    .replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject\b[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<iframe\b[\s\S]*?<\/iframe>/gi, '')
    .replace(/<object\b[\s\S]*?<\/object>/gi, '')
    .replace(/<embed\b[^>]*\/?>/gi, '')
    .replace(/<style\b[\s\S]*?<\/style>/gi, (block) =>
      /@import|expression\s*\(|javascript:|url\s*\(\s*['"]?https?:/i.test(block) ? '' : block
    )
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(
      /\s+(?:xlink:)?(?:href|src)\s*=\s*(?:"\s*(?:javascript:|data:text\/html)[^"]*"|'\s*(?:javascript:|data:text\/html)[^']*')/gi,
      ''
    );

  if (!/<svg[\s>]/i.test(svg)) {
    return { ok: false, error: 'SVG did not pass security sanitization.' };
  }
  return { ok: true, svg };
}

export function searchIcons(
  query = '',
  pack?: IconPackId,
  customIcons: CustomTeamIcon[] = []
): { builtin: CatalogIconItem[]; custom: CustomTeamIcon[] } {
  const q = query.trim().toLowerCase();
  const builtin = BUILTIN_ICON_CATALOG.filter((item) => {
    if (pack && item.pack !== pack) return false;
    if (!q) return true;
    return (
      item.id.toLowerCase().includes(q) ||
      item.name.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      item.keywords.some((k) => k.toLowerCase().includes(q))
    );
  });
  const custom = customIcons.filter((item) => {
    if (!q) return true;
    return item.name.toLowerCase().includes(q);
  });
  return { builtin, custom };
}

/**
 * Resolves a built-in or custom team icon by exact ID or fuzzy name match.
 */
export function resolveIconByName(
  name: string,
  customIcons: CustomTeamIcon[] = []
): { kind: 'custom'; icon: CustomTeamIcon } | { kind: 'builtin'; icon: CatalogIconItem } | null {
  const key = name.trim().toLowerCase();
  if (!key) return null;
  const customHit = customIcons.find((c) => c.name.toLowerCase() === key || c.id.toLowerCase() === key);
  if (customHit) return { kind: 'custom', icon: customHit };
  const exact = BUILTIN_ICON_CATALOG.find((i) => i.id.toLowerCase() === key || i.name.toLowerCase() === key);
  if (exact) return { kind: 'builtin', icon: exact };
  const partial = BUILTIN_ICON_CATALOG.find((i) => i.keywords.some((k) => k.toLowerCase() === key));
  return partial ? { kind: 'builtin', icon: partial } : null;
}
