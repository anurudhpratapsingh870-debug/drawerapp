import dns from 'node:dns/promises';
import net from 'node:net';

/**
 * SSRF protection for outgoing webhooks, URL imports, and external connector fetches.
 * Blocks non-HTTP(S) schemes, localhost aliases, RFC1918 private networks, link-local
 * cloud metadata services (169.254.169.254), and IPv6 private/ULA/loopback addresses.
 */

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata.goog',
  '0.0.0.0',
]);

export function isPrivateOrReservedIp(ip: string): boolean {
  const clean = ip.trim().toLowerCase().replace(/^\[|\]$/g, '');

  // Handle IPv4-mapped IPv6 addresses (e.g., ::ffff:127.0.0.1)
  if (clean.startsWith('::ffff:')) {
    const mapped = clean.slice('::ffff:'.length);
    if (net.isIPv4(mapped)) return isPrivateOrReservedIp(mapped);
  }

  const version = net.isIP(clean);
  if (version === 4) {
    const octets = clean.split('.').map((p) => Number(p));
    if (octets.length !== 4 || octets.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
      return true;
    }
    const [a, b] = octets;
    if (a === 0) return true;                          // 0.0.0.0/8
    if (a === 10) return true;                         // 10.0.0.0/8 (RFC1918)
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
    if (a === 127) return true;                        // 127.0.0.0/8 (loopback)
    if (a === 169 && b === 254) return true;           // 169.254.0.0/16 (cloud metadata / link-local)
    if (a === 172 && b >= 16 && b <= 31) return true;  // 172.16.0.0/12 (RFC1918)
    if (a === 192 && b === 168) return true;           // 192.168.0.0/16 (RFC1918)
    if (a >= 224) return true;                         // multicast & reserved
    return false;
  }

  if (version === 6) {
    if (clean === '::' || clean === '::1') return true;          // unspecified / loopback
    if (clean.startsWith('fc') || clean.startsWith('fd')) return true; // ULA fc00::/7
    if (clean.startsWith('fe8') || clean.startsWith('fe9') || clean.startsWith('fea') || clean.startsWith('feb')) {
      return true; // link-local fe80::/10
    }
    if (clean.startsWith('ff')) return true; // multicast
    return false;
  }

  return true;
}

export interface SsrfValidationResult {
  safe: boolean;
  reason?: string;
  normalizedUrl?: string;
}

export function validateOutboundUrlSyntax(rawUrl: string): SsrfValidationResult {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { safe: false, reason: 'Invalid URL syntax.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { safe: false, reason: `Blocked URL protocol '${parsed.protocol}'. Only http/https are allowed.` };
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host || BLOCKED_HOSTNAMES.has(host) || host.endsWith('.local') || host.endsWith('.internal')) {
    return { safe: false, reason: `Blocked internal hostname '${host}'.` };
  }

  if (net.isIP(host) && isPrivateOrReservedIp(host)) {
    return { safe: false, reason: `Blocked private/reserved IP '${host}'.` };
  }

  if (parsed.username || parsed.password) {
    return { safe: false, reason: 'Embedded URL credentials are not permitted.' };
  }

  return { safe: true, normalizedUrl: parsed.toString() };
}

export async function assertSafeOutboundUrl(rawUrl: string): Promise<URL> {
  const syntax = validateOutboundUrlSyntax(rawUrl);
  if (!syntax.safe || !syntax.normalizedUrl) {
    throw new Error(syntax.reason || 'Unsafe outbound URL.');
  }
  const parsed = new URL(syntax.normalizedUrl);
  const host = parsed.hostname.replace(/^\[|\]$/g, '');

  if (!net.isIP(host)) {
    const records = await dns.lookup(host, { all: true, verbatim: true });
    if (!records.length) {
      throw new Error(`Unable to resolve hostname '${host}'.`);
    }
    for (const rec of records) {
      if (isPrivateOrReservedIp(rec.address)) {
        throw new Error(`Blocked DNS resolution to private/reserved IP '${rec.address}'.`);
      }
    }
  }
  return parsed;
}
