import type { Express, Request, RequestHandler, Response } from 'express';
import { assertSafeOutboundUrl } from '../security/ssrfGuard.ts';
import {
  DECK_EDITORIAL_ARTWORKS,
  searchLocalDeckMedia,
  type DeckMediaItem,
  type DeckMediaKind,
} from '../../src/utils/deckMediaCatalog.ts';

export interface DeckMediaRoutesDeps {
  requireAuth: (minScope?: 'read' | 'read-write' | 'admin') => RequestHandler;
}

const MAX_PROXY_BYTES = 10 * 1024 * 1024; // 10 MiB
const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'image/svg+xml',
]);

function normalizeMediaKind(raw: unknown): DeckMediaKind {
  const val = String(raw || 'photo').trim().toLowerCase();
  if (val === 'video' || val === 'icon' || val === 'audio') return val;
  return 'photo';
}

function sanitizeProxiedSvg(raw: string): string {
  let out = raw.trim();
  if (!out) return '';
  out = out.replace(/^<\?xml[^>]*\?>\s*/i, '');
  out = out.replace(/<!DOCTYPE[^>]*>\s*/i, '');
  out = out.replace(/<(script|foreignObject|iframe|object|embed|link|meta|style)[\s\S]*?<\/\1>/gi, '');
  out = out.replace(/<(script|foreignObject|iframe|object|embed|link|meta|base)[^>]*\/?>/gi, '');
  out = out.replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  out = out.replace(
    /(href|xlink:href|src)\s*=\s*("|')\s*(javascript:|vbscript:|data:\s*text\/html)[\s\S]*?\2/gi,
    '$1=""'
  );
  if (!/^<svg[\s>]/i.test(out)) return '';
  return out;
}

async function fetchJsonWithTimeout<T>(
  url: string,
  init: RequestInit,
  timeoutMs = 4000
): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, { ...init, signal: controller.signal });
    if (!resp.ok) return null;
    return (await resp.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function searchUnsplashPhotos(
  key: string,
  q: string,
  page: number
): Promise<DeckMediaItem[]> {
  const endpoint = q
    ? `https://api.unsplash.com/search/photos?query=${encodeURIComponent(q)}&page=${page}&per_page=18`
    : `https://api.unsplash.com/photos?page=${page}&per_page=18&order_by=popular`;
  const data = await fetchJsonWithTimeout<
    | { results?: Array<Record<string, unknown>> }
    | Array<Record<string, unknown>>
  >(endpoint, {
    headers: {
      Authorization: `Client-ID ${key}`,
      Accept: 'application/json',
    },
  });
  const list = Array.isArray(data) ? data : Array.isArray(data?.results) ? data.results : [];
  return list
    .map((row): DeckMediaItem | null => {
      const urls = (row.urls && typeof row.urls === 'object' ? row.urls : {}) as Record<string, unknown>;
      const user = (row.user && typeof row.user === 'object' ? row.user : {}) as Record<string, unknown>;
      const links = (user.links && typeof user.links === 'object' ? user.links : {}) as Record<string, unknown>;
      const src = String(urls.regular || urls.full || urls.small || '');
      const thumbUrl = String(urls.small || urls.thumb || src);
      if (!src) return null;
      return {
        id: `unsplash_${String(row.id || Math.random().toString(36).slice(2, 8))}`,
        kind: 'photo',
        title: String(row.alt_description || row.description || 'Unsplash photo').slice(0, 100),
        category: q || 'Editorial',
        tags: q ? [q] : ['unsplash', 'photo'],
        src,
        thumbUrl,
        width: Number(row.width) || 1200,
        height: Number(row.height) || 800,
        author: String(user.name || 'Unsplash Photographer'),
        attribution: typeof links.html === 'string' ? links.html : undefined,
        license: 'Unsplash License',
      };
    })
    .filter((item): item is DeckMediaItem => Boolean(item));
}

async function searchPexelsPhotos(
  key: string,
  q: string,
  page: number
): Promise<DeckMediaItem[]> {
  const endpoint = q
    ? `https://api.pexels.com/v1/search?query=${encodeURIComponent(q)}&page=${page}&per_page=18`
    : `https://api.pexels.com/v1/curated?page=${page}&per_page=18`;
  const data = await fetchJsonWithTimeout<{ photos?: Array<Record<string, unknown>> }>(endpoint, {
    headers: {
      Authorization: key,
      Accept: 'application/json',
    },
  });
  const list = Array.isArray(data?.photos) ? data.photos : [];
  return list
    .map((row): DeckMediaItem | null => {
      const srcObj = (row.src && typeof row.src === 'object' ? row.src : {}) as Record<string, unknown>;
      const src = String(srcObj.large2x || srcObj.large || srcObj.original || '');
      const thumbUrl = String(srcObj.medium || srcObj.small || src);
      if (!src) return null;
      return {
        id: `pexels_photo_${String(row.id || Math.random().toString(36).slice(2, 8))}`,
        kind: 'photo',
        title: String(row.alt || 'Pexels stock photo').slice(0, 100),
        category: q || 'Stock Photo',
        tags: q ? [q] : ['pexels', 'photo'],
        src,
        thumbUrl,
        width: Number(row.width) || 1200,
        height: Number(row.height) || 800,
        author: String(row.photographer || 'Pexels Contributor'),
        attribution: typeof row.url === 'string' ? row.url : undefined,
        license: 'Pexels License',
      };
    })
    .filter((item): item is DeckMediaItem => Boolean(item));
}

async function searchPexelsVideos(
  key: string,
  q: string,
  page: number
): Promise<DeckMediaItem[]> {
  const endpoint = q
    ? `https://api.pexels.com/videos/search?query=${encodeURIComponent(q)}&page=${page}&per_page=12`
    : `https://api.pexels.com/videos/popular?page=${page}&per_page=12`;
  const data = await fetchJsonWithTimeout<{ videos?: Array<Record<string, unknown>> }>(endpoint, {
    headers: {
      Authorization: key,
      Accept: 'application/json',
    },
  });
  const list = Array.isArray(data?.videos) ? data.videos : [];
  return list
    .map((row): DeckMediaItem | null => {
      const files = Array.isArray(row.video_files)
        ? (row.video_files as Array<Record<string, unknown>>)
        : [];
      const mp4 =
        files.find((f) => f.file_type === 'video/mp4' && f.quality === 'hd') ||
        files.find((f) => f.file_type === 'video/mp4') ||
        files[0];
      const src = typeof mp4?.link === 'string' ? mp4.link : '';
      const thumbUrl = typeof row.image === 'string' ? row.image : '';
      if (!src || !thumbUrl) return null;
      const user = (row.user && typeof row.user === 'object' ? row.user : {}) as Record<string, unknown>;
      return {
        id: `pexels_vid_${String(row.id || Math.random().toString(36).slice(2, 8))}`,
        kind: 'video',
        title: String(q ? `${q} clip` : 'Pexels stock video').slice(0, 100),
        category: q || 'Stock Video',
        tags: q ? [q] : ['pexels', 'video'],
        src,
        thumbUrl,
        previewUrl: src,
        width: Number(row.width) || 1280,
        height: Number(row.height) || 720,
        durationSec: Number(row.duration) || 10,
        author: String(user.name || 'Pexels Creator'),
        attribution: typeof row.url === 'string' ? row.url : undefined,
        license: 'Pexels License',
      };
    })
    .filter((item): item is DeckMediaItem => Boolean(item));
}

async function searchIconifyIcons(q: string): Promise<DeckMediaItem[]> {
  const queryText = q || 'sparkles';
  const endpoint = `https://api.iconify.design/search?query=${encodeURIComponent(queryText)}&limit=24`;
  const data = await fetchJsonWithTimeout<{ icons?: string[] }>(
    endpoint,
    { headers: { Accept: 'application/json' } },
    2500
  );
  const icons = Array.isArray(data?.icons) ? data.icons : [];
  return icons
    .map((entry): DeckMediaItem | null => {
      const [prefix, name] = String(entry).split(':');
      if (!prefix || !name) return null;
      const safePrefix = encodeURIComponent(prefix);
      const safeName = encodeURIComponent(name);
      const svgUrl = `https://api.iconify.design/${safePrefix}/${safeName}.svg?color=%23181a1f`;
      return {
        id: `iconify_${prefix}_${name}`,
        kind: 'icon',
        title: name.replace(/[-_]+/g, ' '),
        category: prefix.toUpperCase(),
        tags: [prefix, name, queryText],
        src: svgUrl,
        thumbUrl: svgUrl,
        width: 64,
        height: 64,
        iconName: name,
        author: prefix,
        license: 'Iconify Open Source',
      };
    })
    .filter((item): item is DeckMediaItem => Boolean(item));
}

async function searchFreesoundAudio(
  key: string,
  q: string,
  page: number
): Promise<DeckMediaItem[]> {
  const queryText = q || 'ambient loop';
  const endpoint = `https://freesound.org/apiv2/search/text/?query=${encodeURIComponent(
    queryText
  )}&fields=id,name,duration,username,license,previews,tags&page=${page}&page_size=15&token=${encodeURIComponent(key)}`;
  const data = await fetchJsonWithTimeout<{ results?: Array<Record<string, unknown>> }>(endpoint, {
    headers: { Accept: 'application/json' },
  });
  const list = Array.isArray(data?.results) ? data.results : [];
  return list
    .map((row): DeckMediaItem | null => {
      const previews = (row.previews && typeof row.previews === 'object'
        ? row.previews
        : {}) as Record<string, unknown>;
      const src = String(previews['preview-hq-mp3'] || previews['preview-lq-mp3'] || '');
      if (!src) return null;
      return {
        id: `freesound_${String(row.id || Math.random().toString(36).slice(2, 8))}`,
        kind: 'audio',
        title: String(row.name || 'Freesound audio').slice(0, 100),
        category: q || 'Stock Audio',
        tags: Array.isArray(row.tags) ? row.tags.slice(0, 6).map(String) : ['audio'],
        src,
        thumbUrl: DECK_EDITORIAL_ARTWORKS.audioWaveform,
        durationSec: Math.round(Number(row.duration) || 15),
        author: String(row.username || 'Freesound Artist'),
        license: String(row.license || 'Creative Commons'),
      };
    })
    .filter((item): item is DeckMediaItem => Boolean(item));
}

async function fetchProxyResponseWithRedirectGuard(
  initialUrl: URL,
  timeoutMs = 10_000
): Promise<globalThis.Response> {
  let currentUrl = initialUrl;
  for (let hop = 0; hop < 4; hop++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let resp: globalThis.Response;
    try {
      resp = await fetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          Accept: 'image/png,image/jpeg,image/webp,image/gif,image/svg+xml;q=0.9,*/*;q=0.1',
          'User-Agent': 'CalqueDeckMediaProxy/1.0',
        },
      });
    } finally {
      clearTimeout(timer);
    }

    if (resp.status >= 300 && resp.status < 400) {
      const loc = resp.headers.get('location');
      if (!loc) {
        throw new Error('Redirect response missing Location header.');
      }
      const nextAbsolute = new URL(loc, currentUrl).toString();
      currentUrl = await assertSafeOutboundUrl(nextAbsolute);
      continue;
    }

    return resp;
  }
  throw new Error('Too many redirects while fetching proxied image.');
}

async function readResponseWithLimit(resp: globalThis.Response, maxBytes: number): Promise<Buffer> {
  const declaredLen = Number(resp.headers.get('content-length'));
  if (Number.isFinite(declaredLen) && declaredLen > maxBytes) {
    throw new Error(`PAY_LIMIT:Image exceeds ${Math.round(maxBytes / (1024 * 1024))} MiB limit.`);
  }
  if (!resp.body) {
    const ab = await resp.arrayBuffer();
    if (ab.byteLength > maxBytes) {
      throw new Error(`PAY_LIMIT:Image exceeds ${Math.round(maxBytes / (1024 * 1024))} MiB limit.`);
    }
    return Buffer.from(ab);
  }
  const reader = resp.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > maxBytes) {
          void reader.cancel();
          throw new Error(`PAY_LIMIT:Image exceeds ${Math.round(maxBytes / (1024 * 1024))} MiB limit.`);
        }
        chunks.push(value);
      }
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks.map((c) => Buffer.from(c)));
}

export function registerDeckMediaRoutes(app: Express, deps: DeckMediaRoutesDeps): void {
  const { requireAuth } = deps;

  app.get('/api/deck-media/search', requireAuth('read'), async (req: Request, res: Response) => {
    const kind = normalizeMediaKind(req.query.type);
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 120) : '';
    const rawPage = Number(req.query.page);
    const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.min(50, Math.floor(rawPage)) : 1;

    const unsplashKey = (process.env.UNSPLASH_ACCESS_KEY || '').trim();
    const pexelsKey = (process.env.PEXELS_API_KEY || '').trim();
    const freesoundKey = (process.env.FREESOUND_API_KEY || '').trim();

    let items: DeckMediaItem[] = [];
    let source = 'local-fallback';
    let providerConfigured = false;

    try {
      if (kind === 'photo') {
        if (unsplashKey) {
          providerConfigured = true;
          items = await searchUnsplashPhotos(unsplashKey, q, page);
          if (items.length > 0) source = 'unsplash';
        }
        if (items.length === 0 && pexelsKey) {
          providerConfigured = true;
          items = await searchPexelsPhotos(pexelsKey, q, page);
          if (items.length > 0) source = 'pexels';
        }
      } else if (kind === 'video') {
        if (pexelsKey) {
          providerConfigured = true;
          items = await searchPexelsVideos(pexelsKey, q, page);
          if (items.length > 0) source = 'pexels';
        }
      } else if (kind === 'icon') {
        providerConfigured = true;
        items = await searchIconifyIcons(q);
        if (items.length > 0) source = 'iconify';
      } else if (kind === 'audio') {
        if (freesoundKey) {
          providerConfigured = true;
          items = await searchFreesoundAudio(freesoundKey, q, page);
          if (items.length > 0) source = 'freesound';
        }
      }
    } catch {
      items = [];
    }

    if (items.length === 0) {
      items = searchLocalDeckMedia(kind, q, page, 18);
      source = 'local-fallback';
      if (kind === 'icon' && source === 'local-fallback') {
        providerConfigured = false;
      }
    }

    res.status(200).json({
      ok: true,
      source,
      providerConfigured,
      type: kind,
      query: q,
      page,
      items,
    });
  });

  app.get('/api/deck-media/proxy', requireAuth('read'), async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl || rawUrl.length > 2048) {
      res.status(400).json({ ok: false, error: 'A valid target image url query parameter is required.' });
      return;
    }

    let safeUrl: URL;
    try {
      safeUrl = await assertSafeOutboundUrl(rawUrl);
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Blocked unsafe outbound image URL.',
      });
      return;
    }

    try {
      const upstream = await fetchProxyResponseWithRedirectGuard(safeUrl);
      if (!upstream.ok) {
        res.status(502).json({
          ok: false,
          error: `Upstream image server returned HTTP ${upstream.status}.`,
        });
        return;
      }

      const rawType = (upstream.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      if (!ALLOWED_IMAGE_MIME_TYPES.has(rawType)) {
        res.status(415).json({
          ok: false,
          error: `Unsupported proxied image MIME type "${rawType || 'unknown'}".`,
        });
        return;
      }

      const buf = await readResponseWithLimit(upstream, MAX_PROXY_BYTES);

      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=3600');

      if (rawType === 'image/svg+xml') {
        const sanitized = sanitizeProxiedSvg(buf.toString('utf8'));
        if (!sanitized) {
          res.status(415).json({ ok: false, error: 'Invalid or unsafe SVG payload.' });
          return;
        }
        res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'none'; script-src 'none'");
        res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
        res.status(200).send(sanitized);
        return;
      }

      res.setHeader('Content-Type', rawType);
      res.status(200).send(buf);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to proxy image.';
      if (msg.startsWith('PAY_LIMIT:')) {
        res.status(413).json({ ok: false, error: msg.slice('PAY_LIMIT:'.length) });
        return;
      }
      if (err instanceof Error && err.name === 'AbortError') {
        res.status(504).json({ ok: false, error: 'Upstream image request timed out.' });
        return;
      }
      res.status(502).json({ ok: false, error: msg });
    }
  });
}
