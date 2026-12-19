/**
 * Fail-closed SVG Sanitizer for Custom Team Icons & Uploaded Vector Assets.
 * Strips <script>, <foreignObject>, <iframe>, <object>, <embed>, on* event
 * attributes, javascript:/data: URIs, and external href/url() references.
 */

const FORBIDDEN_TAGS = [
  'script',
  'foreignobject',
  'iframe',
  'object',
  'embed',
  'audio',
  'video',
  'applet',
  'link',
  'style',
];

export interface SanitizeSvgResult {
  ok: true;
  svg: string;
  viewBox: string;
}

export interface SanitizeSvgError {
  ok: false;
  error: string;
}

export function sanitizeSvgFailClosed(
  raw: string,
  options?: { idPrefix?: string; maxBytes?: number }
): SanitizeSvgResult | SanitizeSvgError {
  const maxBytes = options?.maxBytes ?? 256 * 1024;
  if (!raw || typeof raw !== 'string') {
    return { ok: false, error: 'SVG content is empty.' };
  }
  if (raw.length > maxBytes) {
    return { ok: false, error: `SVG exceeds max size of ${Math.round(maxBytes / 1024)} KB.` };
  }
  let cleaned = raw.trim();
  if (!/<svg[\s>]/i.test(cleaned) || !/<\/svg>/i.test(cleaned)) {
    return { ok: false, error: 'Input must be a complete <svg>…</svg> document.' };
  }

  // Strip XML declarations, comments, DOCTYPE, processing instructions
  cleaned = cleaned
    .replace(/<\?[\s\S]*?\?>/g, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '');

  // Strip forbidden container & void tags
  for (const tag of FORBIDDEN_TAGS) {
    cleaned = cleaned.replace(new RegExp(`<${tag}\\b[\\s\\S]*?<\\/${tag}>`, 'gi'), '');
    cleaned = cleaned.replace(new RegExp(`<${tag}\\b[^>]*\\/>`, 'gi'), '');
  }

  // Strip on* event handlers (quoted or unquoted)
  cleaned = cleaned.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');

  // Strip javascript:, vbscript:, data:text/html URIs and external http(s) refs
  cleaned = cleaned.replace(
    /\s+(?:xlink:)?href\s*=\s*(?:"\s*(?:javascript:|vbscript:|data:|https?:|\/\/)[^"]*"|'\s*(?:javascript:|vbscript:|data:|https?:|\/\/)[^']*')/gi,
    ''
  );
  cleaned = cleaned.replace(/url\(\s*['"]?\s*(?:https?:|\/\/|javascript:|data:)[^)]*\)/gi, 'none');

  // Prefix internal IDs if requested to prevent <defs> collisions across diagrams
  if (options?.idPrefix) {
    const prefix = options.idPrefix.replace(/[^a-zA-Z0-9_-]/g, '_');
    const ids = new Set<string>();
    for (const m of cleaned.matchAll(/\bid\s*=\s*["']([^"']+)["']/g)) {
      ids.add(m[1]);
    }
    for (const id of ids) {
      const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const next = `${prefix}_${id}`;
      cleaned = cleaned
        .replace(new RegExp(`\\bid=(["'])${escaped}\\1`, 'g'), `id="${next}"`)
        .replace(new RegExp(`url\\(#${escaped}\\)`, 'g'), `url(#${next})`)
        .replace(new RegExp(`(href=["'])#${escaped}(["'])`, 'g'), `$1#${next}$2`);
    }
  }

  // Double-check no dangerous tokens survived
  if (/<\s*script|foreignobject|javascript:|onerror\s*=|onload\s*=/i.test(cleaned)) {
    return { ok: false, error: 'SVG contained unsafe executable markup and was rejected.' };
  }

  const vbMatch = /viewBox\s*=\s*["']([^"']+)["']/i.exec(cleaned);
  return {
    ok: true,
    svg: cleaned,
    viewBox: vbMatch ? vbMatch[1] : '0 0 24 24',
  };
}
