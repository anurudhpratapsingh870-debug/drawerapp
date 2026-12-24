import { signHmacSha256, timingSafeEqualHex } from '../security/crypto.ts';
import { assertSafeOutboundUrl } from '../security/ssrfGuard.ts';

/**
 * Durable Outgoing Webhook Dispatcher with:
 * - SSRF guard blocking private/loopback/metadata hosts
 * - HMAC-SHA256 `X-Calque-Signature: t=<unix>,v1=<hex>` with timestamp replay guard
 * - Exponential backoff retries
 */

export interface WebhookDispatchResult {
  ok: boolean;
  attempts: number;
  statusCode?: number;
  latencyMs: number;
  error?: string;
}

export function createWebhookSignatureHeader(
  rawBody: string,
  secret: string,
  timestampSec = Math.floor(Date.now() / 1000)
): string {
  const sig = signHmacSha256(`${timestampSec}.${rawBody}`, secret);
  return `t=${timestampSec},v1=${sig}`;
}

export function verifyWebhookSignatureHeader(
  rawBody: string,
  header: string | undefined,
  secret: string,
  maxSkewSec = 300,
  nowSec = Math.floor(Date.now() / 1000)
): boolean {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(
    header.split(',').map((pair) => {
      const idx = pair.indexOf('=');
      return idx === -1 ? [pair.trim(), ''] : [pair.slice(0, idx).trim(), pair.slice(idx + 1).trim()];
    })
  );
  const ts = Number(parts.t);
  const v1 = parts.v1;
  if (!Number.isFinite(ts) || !v1) return false;
  if (Math.abs(nowSec - ts) > maxSkewSec) return false;
  const expected = signHmacSha256(`${ts}.${rawBody}`, secret);
  return timingSafeEqualHex(v1, expected);
}

export async function dispatchSignedWebhook(params: {
  url: string;
  eventType: string;
  payload: unknown;
  secret: string;
  maxAttempts?: number;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}): Promise<WebhookDispatchResult> {
  const maxAttempts = Math.max(1, Math.min(5, params.maxAttempts ?? 3));
  const timeoutMs = params.timeoutMs ?? 8000;
  const fetchFn = params.fetchImpl ?? fetch;
  const started = Date.now();

  let targetUrl: URL;
  try {
    targetUrl = await assertSafeOutboundUrl(params.url);
  } catch (err) {
    return {
      ok: false,
      attempts: 0,
      latencyMs: Date.now() - started,
      error: err instanceof Error ? err.message : 'Blocked outbound webhook URL.',
    };
  }

  const rawBody = JSON.stringify({
    event: params.eventType,
    sentAt: new Date().toISOString(),
    data: params.payload,
  });

  let lastError = 'Webhook delivery failed.';
  let lastStatus: number | undefined;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const sigHeader = createWebhookSignatureHeader(rawBody, params.secret);
      const res = await fetchFn(targetUrl.toString(), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'Calque-Webhooks/1.0',
          'X-Calque-Event': params.eventType,
          'X-Calque-Signature': sigHeader,
          'X-Calque-Attempt': String(attempt),
        },
        body: rawBody,
        redirect: 'manual', // prevent SSRF via 30x redirect to internal IP
        signal: AbortSignal.timeout(timeoutMs),
      });
      lastStatus = res.status;
      if (res.ok) {
        return {
          ok: true,
          attempts: attempt,
          statusCode: res.status,
          latencyMs: Date.now() - started,
        };
      }
      // Do not retry permanent 4xx errors (except 408 / 429)
      if (res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429) {
        return {
          ok: false,
          attempts: attempt,
          statusCode: res.status,
          latencyMs: Date.now() - started,
          error: `Endpoint rejected payload with HTTP ${res.status}.`,
        };
      }
      lastError = `Endpoint returned HTTP ${res.status}.`;
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Network error during webhook dispatch.';
    }

    if (attempt < maxAttempts) {
      const backoffMs = 200 * Math.pow(2, attempt - 1);
      await new Promise((resolve) => setTimeout(resolve, backoffMs));
    }
  }

  return {
    ok: false,
    attempts: maxAttempts,
    statusCode: lastStatus,
    latencyMs: Date.now() - started,
    error: lastError,
  };
}
