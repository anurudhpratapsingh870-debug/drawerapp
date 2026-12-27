/**
 * Server-Side Provider-Independent AI Router
 *
 * Wraps the server's authorized AI client resolution (respecting governance
 * flags, BYOK keys, and rate limits) behind a clean structured JSON execution
 * interface so routes never hardcode a single model or vendor.
 */

import type { GoogleGenAI } from '@google/genai';
import {
  type AiProviderKind,
  type AiSpeedProfile,
  type AiTaskComplexity,
  orderGeminiModelsForExecution,
  selectOptimalModelForTask,
} from '../../src/utils/aiProviderLayer';

const MODEL_COOLDOWN_MS = 60_000;
const geminiModelCooldowns = new Map<string, number>();

export function isGeminiTransientError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  return /429|503|502|404|NOT_FOUND|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand|overloaded|timeout|econnreset|socket|rate/i.test(
    msg
  );
}

export function markGeminiModelCooldown(model: string, ttlMs = MODEL_COOLDOWN_MS): void {
  const clean = model.trim();
  if (!clean) return;
  geminiModelCooldowns.set(clean, Date.now() + Math.max(1000, ttlMs));
}

export function getCooledDownGeminiModels(nowMs = Date.now()): string[] {
  const cooled: string[] = [];
  for (const [model, until] of geminiModelCooldowns.entries()) {
    if (until > nowMs) {
      cooled.push(model);
    } else {
      geminiModelCooldowns.delete(model);
    }
  }
  return cooled;
}

export function resetGeminiCooldowns(): void {
  geminiModelCooldowns.clear();
}

export async function executeGeminiWithFallback<T>(options: {
  complexity?: AiTaskComplexity;
  speedProfile?: AiSpeedProfile;
  configuredOverride?: string;
  timeoutMs?: number;
  run: (model: string) => Promise<T>;
}): Promise<{ result: T; model: string; fallbackUsed: boolean }> {
  const chain = orderGeminiModelsForExecution({
    complexity: options.complexity || 'standard',
    speedProfile: options.speedProfile || 'auto',
    configuredOverride: options.configuredOverride,
    cooledDownModels: getCooledDownGeminiModels(),
  });
  const totalBudgetMs = Math.min(Math.max(options.timeoutMs ?? 12000, 2000), 20000);
  const perAttemptMs = Math.max(3000, Math.floor(totalBudgetMs / Math.min(chain.length, 2)));

  let lastErr: unknown = null;
  for (let i = 0; i < chain.length; i++) {
    const candidate = chain[i];
    let timer: ReturnType<typeof setTimeout> | null = null;
    try {
      const result = await Promise.race([
        options.run(candidate),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error('GEMINI_ATTEMPT_TIMEOUT')), perAttemptMs);
        }),
      ]);
      geminiModelCooldowns.delete(candidate);
      return { result, model: candidate, fallbackUsed: i > 0 };
    } catch (err) {
      lastErr = err;
      if (isGeminiTransientError(err)) {
        markGeminiModelCooldown(candidate);
      }
      if (i === chain.length - 1) throw err;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Gemini execution failed.');
}

export interface AuthorizedGeminiClient {
  ok: true;
  ai: GoogleGenAI;
  modelName: string;
  providerLabel: string;
  isByok: boolean;
}

export interface UnauthorizedAiClient {
  ok: false;
  status: number;
  reason: 'disabled' | 'external_blocked' | 'unconfigured';
  error: string;
}

export type ResolvedAiAuth = AuthorizedGeminiClient | UnauthorizedAiClient;

export interface StructuredJsonTaskRequest {
  complexity: AiTaskComplexity;
  speedProfile?: AiSpeedProfile;
  systemInstruction: string;
  input: string;
  schema: Record<string, unknown>;
  timeoutMs?: number;
}

export interface StructuredJsonTaskResult<T> {
  ok: true;
  data: T;
  provider: AiProviderKind;
  model: string;
  providerLabel: string;
  fallbackUsed?: boolean;
}

export interface StructuredJsonTaskError {
  ok: false;
  status: number;
  reason: 'disabled' | 'external_blocked' | 'unconfigured' | 'upstream_error' | 'invalid_json';
  error: string;
}

export type StructuredJsonExecution<T> = StructuredJsonTaskResult<T> | StructuredJsonTaskError;

export async function executeStructuredAiTask<T>(
  request: StructuredJsonTaskRequest,
  deps: {
    resolveAuthorizedAiClient: () => Promise<ResolvedAiAuth>;
    withGeminiRetry: <R>(fn: () => Promise<R>, maxRetries?: number) => Promise<R>;
    extractCleanErrorMessage: (err: unknown, fallback: string) => string;
  }
): Promise<StructuredJsonExecution<T>> {
  const aiAuth = await deps.resolveAuthorizedAiClient();
  if (!aiAuth.ok) {
    return {
      ok: false,
      status: aiAuth.status,
      reason: aiAuth.reason,
      error: aiAuth.error,
    };
  }

  const modelChain = orderGeminiModelsForExecution({
    complexity: request.complexity,
    speedProfile: request.speedProfile || 'auto',
    configuredOverride: aiAuth.modelName,
    cooledDownModels: getCooledDownGeminiModels(),
  });
  const totalBudgetMs = Math.min(Math.max(request.timeoutMs ?? 8000, 1500), 15000);
  const perAttemptMs = Math.max(2500, Math.floor(totalBudgetMs / Math.min(modelChain.length, 2)));

  let lastErr: unknown = null;
  let lastReason: StructuredJsonTaskError['reason'] = 'upstream_error';

  for (let i = 0; i < modelChain.length; i++) {
    const candidateModel = modelChain[i];
    let timer: ReturnType<typeof setTimeout> | null = null;
    try {
      const callPromise = deps.withGeminiRetry(
        () =>
          aiAuth.ai.interactions.create({
            model: candidateModel,
            store: false,
            system_instruction: request.systemInstruction,
            input: request.input,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: request.schema,
            },
          }),
        0
      );

      const interaction = await Promise.race([
        callPromise,
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error('AI_OPERATOR_TIMEOUT')), perAttemptMs);
        }),
      ]);

      const rawText = (interaction as unknown as { output_text?: string }).output_text || '';
      if (!rawText.trim()) {
        lastReason = 'invalid_json';
        lastErr = new Error('The AI provider returned an empty response.');
        continue;
      }

      let parsed: T;
      try {
        parsed = JSON.parse(rawText) as T;
      } catch {
        lastReason = 'invalid_json';
        lastErr = new Error('The AI provider returned malformed structured output.');
        continue;
      }

      geminiModelCooldowns.delete(candidateModel);
      const fallbackUsed = i > 0;
      const label = aiAuth.isByok
        ? `Gemini (${candidateModel}) · BYOK`
        : fallbackUsed
        ? `Gemini (${candidateModel}) · Auto-fallback`
        : `Gemini (${candidateModel})`;

      return {
        ok: true,
        data: parsed,
        provider: 'gemini',
        model: candidateModel,
        providerLabel: label,
        fallbackUsed,
      };
    } catch (err) {
      lastErr = err;
      lastReason = 'upstream_error';
      if (isGeminiTransientError(err)) {
        markGeminiModelCooldown(candidateModel);
      }
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  return {
    ok: false,
    status: 502,
    reason: lastReason,
    error: deps.extractCleanErrorMessage(lastErr, 'Live AI request failed across fallback models.'),
  };
}

export interface AiProviderStatus {
  id: AiProviderKind;
  label: string;
  configured: boolean;
  mode: 'live-ai' | 'local-engine';
  defaultModel: string;
  note: string;
}

export interface AiCapabilitiesSummary {
  activePrimary: AiProviderKind;
  zeroDataRetention: boolean;
  providers: AiProviderStatus[];
  integrations: {
    firebaseConfigPresent: boolean;
    turnConfigured: boolean;
    scimConfigured: boolean;
    encryptionKeyConfigured: boolean;
    oauthConfigured: {
      github: boolean;
      gitlab: boolean;
      jira: boolean;
      linear: boolean;
      slack: boolean;
      notion: boolean;
    };
  };
}

function isSafeHttpsEndpoint(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Returns strictly non-secret booleans & metadata describing configured AI
 * providers and optional workspace integrations. Never exposes env values.
 */
export function getAiCapabilitiesSummary(
  env: Record<string, string | undefined> = process.env
): AiCapabilitiesSummary {
  const geminiConfigured = Boolean(env.GEMINI_API_KEY && env.GEMINI_API_KEY.trim());
  const openaiConfigured = Boolean(env.OPENAI_API_KEY && env.OPENAI_API_KEY.trim());
  const anthropicConfigured = Boolean(env.ANTHROPIC_API_KEY && env.ANTHROPIC_API_KEY.trim());

  const activePrimary: AiProviderKind = geminiConfigured
    ? 'gemini'
    : openaiConfigured
    ? 'openai-compatible'
    : anthropicConfigured
    ? 'anthropic-compatible'
    : 'local-deterministic';

  return {
    activePrimary,
    zeroDataRetention: env.AI_ZERO_DATA_RETENTION !== 'false',
    providers: [
      {
        id: 'gemini',
        label: 'Google Gemini',
        configured: geminiConfigured,
        mode: 'live-ai',
        defaultModel: 'gemini-3.5-flash-lite',
        note: geminiConfigured
          ? 'Server-side Interactions API ready (store: false).'
          : 'Set GEMINI_API_KEY on the server to enable.',
      },
      {
        id: 'openai-compatible',
        label: 'OpenAI-Compatible',
        configured: openaiConfigured,
        mode: 'live-ai',
        defaultModel: 'gpt-4.1-mini',
        note: openaiConfigured
          ? 'Optional server-side adapter configured.'
          : 'Optional: set OPENAI_API_KEY (and optional OPENAI_BASE_URL).',
      },
      {
        id: 'anthropic-compatible',
        label: 'Anthropic-Compatible',
        configured: anthropicConfigured,
        mode: 'live-ai',
        defaultModel: 'claude-sonnet-4-20250514',
        note: anthropicConfigured
          ? 'Optional server-side adapter configured.'
          : 'Optional: set ANTHROPIC_API_KEY on the server.',
      },
      {
        id: 'local-deterministic',
        label: 'Local Engine',
        configured: true,
        mode: 'local-engine',
        defaultModel: 'calque-local-v1',
        note: 'Always available offline in browser with zero external calls.',
      },
    ],
    integrations: {
      firebaseConfigPresent: Boolean(env.FIREBASE_PROJECT_ID || env.VITE_FIREBASE_PROJECT_ID),
      turnConfigured: Boolean(env.TURN_URLS && env.TURN_USERNAME && env.TURN_CREDENTIAL),
      scimConfigured: Boolean(env.SCIM_BEARER_TOKEN && env.SCIM_BEARER_TOKEN.trim()),
      encryptionKeyConfigured: Boolean(
        env.DATA_SOURCE_ENCRYPTION_KEY && env.DATA_SOURCE_ENCRYPTION_KEY.trim()
      ),
      oauthConfigured: {
        github: Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET),
        gitlab: Boolean(env.GITLAB_CLIENT_ID && env.GITLAB_CLIENT_SECRET),
        jira: Boolean(env.JIRA_CLIENT_ID && env.JIRA_CLIENT_SECRET),
        linear: Boolean(env.LINEAR_CLIENT_ID && env.LINEAR_CLIENT_SECRET),
        slack: Boolean(env.SLACK_CLIENT_ID && env.SLACK_CLIENT_SECRET),
        notion: Boolean(env.NOTION_CLIENT_ID && env.NOTION_CLIENT_SECRET),
      },
    },
  };
}

/**
 * Optional server-side OpenAI-compatible JSON adapter.
 * Returns honest `unconfigured` status if OPENAI_API_KEY is absent; never mocks.
 */
export async function executeOpenAiCompatibleTask<T>(
  request: StructuredJsonTaskRequest,
  env: Record<string, string | undefined> = process.env
): Promise<StructuredJsonExecution<T>> {
  const apiKey = env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    return {
      ok: false,
      status: 503,
      reason: 'unconfigured',
      error: 'OPENAI_API_KEY is not configured on the server.',
    };
  }
  const baseUrl = (env.OPENAI_BASE_URL?.trim() || 'https://api.openai.com/v1').replace(/\/+$/, '');
  if (!isSafeHttpsEndpoint(baseUrl)) {
    return {
      ok: false,
      status: 400,
      reason: 'external_blocked',
      error: 'OPENAI_BASE_URL must be a public HTTPS endpoint.',
    };
  }
  const model = selectOptimalModelForTask(request.complexity, 'openai-compatible');
  const controller = new AbortController();
  const timeoutMs = Math.min(Math.max(request.timeoutMs ?? 8000, 1500), 15000);
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: request.systemInstruction },
          { role: 'user', content: request.input },
        ],
      }),
    });
    if (!resp.ok) {
      return {
        ok: false,
        status: 502,
        reason: 'upstream_error',
        error: `OpenAI-compatible request failed (${resp.status}).`,
      };
    }
    const body = (await resp.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawText = body.choices?.[0]?.message?.content || '';
    if (!rawText.trim()) {
      return {
        ok: false,
        status: 502,
        reason: 'invalid_json',
        error: 'The provider returned an empty response.',
      };
    }
    const parsed = JSON.parse(rawText) as T;
    return {
      ok: true,
      data: parsed,
      provider: 'openai-compatible',
      model,
      providerLabel: `OpenAI-Compatible (${model})`,
    };
  } catch {
    return {
      ok: false,
      status: 502,
      reason: 'upstream_error',
      error: 'OpenAI-compatible request failed or timed out.',
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Optional server-side Anthropic-compatible JSON adapter.
 * Returns honest `unconfigured` status if ANTHROPIC_API_KEY is absent; never mocks.
 */
export async function executeAnthropicCompatibleTask<T>(
  request: StructuredJsonTaskRequest,
  env: Record<string, string | undefined> = process.env
): Promise<StructuredJsonExecution<T>> {
  const apiKey = env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) {
    return {
      ok: false,
      status: 503,
      reason: 'unconfigured',
      error: 'ANTHROPIC_API_KEY is not configured on the server.',
    };
  }
  const model = selectOptimalModelForTask(request.complexity, 'anthropic-compatible');
  const controller = new AbortController();
  const timeoutMs = Math.min(Math.max(request.timeoutMs ?? 8000, 1500), 15000);
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: 1500,
        system: `${request.systemInstruction}\nReturn strictly valid JSON only.`,
        messages: [{ role: 'user', content: request.input }],
      }),
    });
    if (!resp.ok) {
      return {
        ok: false,
        status: 502,
        reason: 'upstream_error',
        error: `Anthropic-compatible request failed (${resp.status}).`,
      };
    }
    const body = (await resp.json()) as {
      content?: Array<{ type?: string; text?: string }>;
    };
    const rawText = body.content?.find((c) => c.type === 'text')?.text || '';
    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
    if (!cleaned) {
      return {
        ok: false,
        status: 502,
        reason: 'invalid_json',
        error: 'The provider returned an empty response.',
      };
    }
    const parsed = JSON.parse(cleaned) as T;
    return {
      ok: true,
      data: parsed,
      provider: 'anthropic-compatible',
      model,
      providerLabel: `Anthropic-Compatible (${model})`,
    };
  } catch {
    return {
      ok: false,
      status: 502,
      reason: 'upstream_error',
      error: 'Anthropic-compatible request failed or timed out.',
    };
  } finally {
    clearTimeout(timer);
  }
}

