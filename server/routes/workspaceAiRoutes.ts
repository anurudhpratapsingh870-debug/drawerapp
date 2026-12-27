import type { Express, RequestHandler } from 'express';
import path from 'path';
import fs from 'fs/promises';
import {
  executeAnthropicCompatibleTask,
  executeOpenAiCompatibleTask,
  executeStructuredAiTask,
  getAiCapabilitiesSummary,
  type ResolvedAiAuth,
} from '../ai/providerRouter';
import { normalizeAiSpeedProfile } from '../../src/utils/aiProviderLayer';
import { safeAtomicWriteFile } from '../../src/utils/serverAtomicWrite';

export interface WorkspaceAiRoutesDeps {
  dataDir: string;
  requireAuth: (minScope?: 'read' | 'read-write' | 'admin') => RequestHandler;
  aiAssistLimiter: RequestHandler;
  resolveAuthorizedAiClient: () => Promise<ResolvedAiAuth>;
  withGeminiRetry: <T>(fn: () => Promise<T>, maxRetries?: number) => Promise<T>;
  extractCleanErrorMessage: (err: unknown, fallback: string) => string;
}

interface WorkspaceAssistantPayload {
  answer: string;
  summary?: string;
  patchMode?: 'merge' | 'replace';
  nodesToAdd?: Array<{
    id: string;
    label: string;
    kind: 'service' | 'database' | 'queue' | 'gateway' | 'client' | 'security' | 'container';
    subtitle?: string;
  }>;
  edgesToAdd?: Array<{
    from: string;
    to: string;
    label?: string;
  }>;
  nodeIdsToRemove?: string[];
  renameUpdates?: Array<{
    id: string;
    nextLabel: string;
    nextSubtitle?: string;
  }>;
  markdownAppend?: string;
  dslSnippet?: string;
}

const ASSISTANT_RESPONSE_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    answer: { type: 'string' },
    summary: { type: 'string' },
    patchMode: { type: 'string', enum: ['merge', 'replace'] },
    nodesToAdd: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          label: { type: 'string' },
          kind: {
            type: 'string',
            enum: ['service', 'database', 'queue', 'gateway', 'client', 'security', 'container'],
          },
          subtitle: { type: 'string' },
        },
        required: ['id', 'label', 'kind'],
      },
    },
    edgesToAdd: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          from: { type: 'string' },
          to: { type: 'string' },
          label: { type: 'string' },
        },
        required: ['from', 'to'],
      },
    },
    nodeIdsToRemove: { type: 'array', items: { type: 'string' } },
    renameUpdates: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          nextLabel: { type: 'string' },
          nextSubtitle: { type: 'string' },
        },
        required: ['id', 'nextLabel'],
      },
    },
    markdownAppend: { type: 'string' },
    dslSnippet: { type: 'string' },
  },
  required: ['answer'],
};

export function registerWorkspaceAiRoutes(app: Express, deps: WorkspaceAiRoutesDeps): void {
  const {
    dataDir,
    requireAuth,
    aiAssistLimiter,
    resolveAuthorizedAiClient,
    withGeminiRetry,
    extractCleanErrorMessage,
  } = deps;

  const sessionsFile = path.join(dataDir, 'workspace-ai-sessions.json');

  app.get('/api/ai/sessions', requireAuth('read'), async (_req, res) => {
    try {
      const raw = await fs.readFile(sessionsFile, 'utf-8');
      const parsed = JSON.parse(raw);
      res.json({ ok: true, sessions: Array.isArray(parsed) ? parsed : [] });
    } catch {
      res.json({ ok: true, sessions: [] });
    }
  });

  app.put('/api/ai/sessions', requireAuth('read-write'), async (req, res) => {
    const list = Array.isArray(req.body?.sessions) ? req.body.sessions.slice(0, 40) : null;
    if (!list) {
      res.status(400).json({ ok: false, error: 'sessions array is required.' });
      return;
    }
    try {
      await fs.mkdir(dataDir, { recursive: true });
      await safeAtomicWriteFile(sessionsFile, JSON.stringify(list, null, 2));
      res.json({ ok: true, count: list.length });
    } catch {
      res.status(500).json({ ok: false, error: 'Failed to persist AI sessions.' });
    }
  });

  app.post(
    '/api/ai/workspace-assistant',
    requireAuth('read-write'),
    aiAssistLimiter,
    async (req, res) => {
      const rawPrompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
      if (rawPrompt.length > 24000) {
        res.status(400).json({
          ok: false,
          error: `Prompt exceeds 24,000 characters (${rawPrompt.length}). Shorten or split it so nothing is silently truncated.`,
        });
        return;
      }
      const prompt = rawPrompt;
      if (!prompt) {
        res.status(400).json({ ok: false, error: 'Prompt is required.' });
        return;
      }

      const workflow =
        typeof req.body?.workflow === 'string' ? req.body.workflow.trim() : 'architect-system';
      const contextText =
        typeof req.body?.contextText === 'string' ? req.body.contextText.trim().slice(0, 32000) : '';
      const preferredProvider =
        typeof req.body?.preferredProvider === 'string' ? req.body.preferredProvider : 'auto';
      const speedProfile = normalizeAiSpeedProfile(req.body?.speedProfile);

      const caps = getAiCapabilitiesSummary();
      const targetProvider =
        preferredProvider !== 'auto'
          ? preferredProvider
          : caps.activePrimary !== 'local-deterministic'
          ? caps.activePrimary
          : 'gemini';

      const systemInstruction = [
        'You are a Principal Systems Architect and Staff Technical Writer inside an AI-native engineering workspace.',
        `Active Workflow: ${workflow}.`,
        'Return crisp, technically rigorous JSON matching the requested schema.',
        'When generating or modifying diagrams, populate nodesToAdd, edgesToAdd, summary, and patchMode ("merge" to add/update existing nodes, or "replace" for brand-new systems).',
        'When auditing or explaining, provide concrete failure-mode, latency, or security analysis in answer and optional markdownAppend.',
        'Use deterministic short slug IDs for new nodes (e.g. api-gw, auth-svc, orders-db) and reference exact existing element IDs when updating or removing nodes.',
      ].join(' ');

      const inputPrompt = contextText
        ? `Workspace Context:\n${contextText}\n\nEngineering Request:\n${prompt}`
        : `Engineering Request:\n${prompt}`;

      let execution;
      if (targetProvider === 'openai-compatible') {
        execution = await executeOpenAiCompatibleTask<WorkspaceAssistantPayload>({
          complexity: workflow === 'explain-diagram' ? 'simple' : 'standard',
          speedProfile,
          systemInstruction,
          input: inputPrompt,
          schema: ASSISTANT_RESPONSE_SCHEMA,
          timeoutMs: 14000,
        });
      } else if (targetProvider === 'anthropic-compatible') {
        execution = await executeAnthropicCompatibleTask<WorkspaceAssistantPayload>({
          complexity: workflow === 'explain-diagram' ? 'simple' : 'standard',
          speedProfile,
          systemInstruction,
          input: inputPrompt,
          schema: ASSISTANT_RESPONSE_SCHEMA,
          timeoutMs: 14000,
        });
      } else {
        execution = await executeStructuredAiTask<WorkspaceAssistantPayload>(
          {
            complexity: workflow === 'explain-diagram' ? 'simple' : 'standard',
            speedProfile,
            systemInstruction,
            input: inputPrompt,
            schema: ASSISTANT_RESPONSE_SCHEMA,
            timeoutMs: 14000,
          },
          {
            resolveAuthorizedAiClient,
            withGeminiRetry,
            extractCleanErrorMessage,
          }
        );
      }

      if (!execution.ok) {
        res.status(execution.status).json({
          ok: false,
          reason: execution.reason,
          error: execution.error,
          setupHint:
            execution.reason === 'unconfigured'
              ? 'Configure GEMINI_API_KEY, OPENAI_API_KEY, or ANTHROPIC_API_KEY on the server environment to enable live AI synthesis. Topology verification and diagram-as-code compilation work offline anytime.'
              : undefined,
        });
        return;
      }

      const payload = execution.data;
      res.json({
        ok: true,
        provider: execution.provider,
        model: execution.model,
        providerLabel: execution.providerLabel,
        result: payload,
      });
    }
  );
}
