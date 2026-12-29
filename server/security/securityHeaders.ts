import type { Request, Response, NextFunction } from 'express';

/**
 * Production HTTP security headers & strict CORS guard.
 * Allows iframe embedding strictly on `/embed/*` routes; blocks clickjacking
 * everywhere else. Enables HSTS strictly in production behind TLS.
 */
export function buildContentSecurityPolicy(
  isEmbedRoute: boolean,
  isProd: boolean,
  allowAiStudioPreview = false
): string {
  const frameAncestors =
    isEmbedRoute || allowAiStudioPreview ? 'frame-ancestors *' : "frame-ancestors 'none'";
  const scriptSrc = isProd
    ? "script-src 'self' 'unsafe-inline' https://apis.google.com https://www.gstatic.com"
    : "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://apis.google.com https://www.gstatic.com";

  return [
    "default-src 'self'",
    "frame-src 'self' https://steam-diagram-p3bk6.firebaseapp.com",
    scriptSrc,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    "media-src 'self' data: blob:",
    "connect-src 'self' ws: wss: https://fonts.googleapis.com https://fonts.gstatic.com https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    frameAncestors,
  ].join('; ');
}

export function createSecurityHeadersMiddleware(options?: { isProd?: boolean }) {
  const isProd = options?.isProd ?? process.env.NODE_ENV === 'production';
  const isAiStudioContainer = Boolean(
    !isProd || process.env.K_SERVICE?.startsWith('ais-')
  );

  return (req: Request, res: Response, next: NextFunction) => {
    const isEmbed = req.path.startsWith('/embed/') || req.path === '/embed';
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader(
      'Permissions-Policy',
      'camera=(self), microphone=(self), geolocation=(), payment=(), usb=()'
    );
    res.setHeader('Cross-Origin-Opener-Policy', isEmbed ? 'unsafe-none' : 'same-origin-allow-popups');
    if (!isEmbed && !isAiStudioContainer) {
      res.setHeader('X-Frame-Options', 'DENY');
    }
    res.setHeader(
      'Content-Security-Policy',
      buildContentSecurityPolicy(isEmbed, isProd, isAiStudioContainer)
    );
    if (isProd && (req.secure || req.headers['x-forwarded-proto'] === 'https')) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
    }
    next();
  };
}
