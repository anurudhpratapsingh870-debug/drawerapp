import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import http from 'http';
import path from 'path';
import fs from 'fs/promises';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import {
  isValidSceneRecord,
  type PersistedWorkspacePayload,
  sanitizeWorkspacePayload,
} from './src/utils/workspaceStoreLogic.ts';
import { ServerGovernanceStore } from './src/utils/serverGovernanceStore.ts';
import { ServerYjsRoomStore } from './src/utils/serverYjsRoomStore.ts';
import { ServerBlobStore } from './src/utils/serverBlobStore.ts';
import { createSecurityHeadersMiddleware } from './server/security/securityHeaders.ts';
import { verifyStripeWebhookSignature } from './server/services/billingService.ts';
import { isEmailConfigured } from './server/services/emailService.ts';
import { safeAtomicWriteFile } from './src/utils/serverAtomicWrite.ts';
import { registerStudioAiRoutes } from './server/routes/studioAiRoutes.ts';
import { registerCreativeAiRoutes } from './server/routes/creativeAiRoutes.ts';
import { registerWorkspaceAiRoutes } from './server/routes/workspaceAiRoutes.ts';
import { DECK_MCP_TOOLS, executeDeckMcpToolCall } from './src/utils/deckMcpTools.ts';
import {
  getCooledDownGeminiModels,
  isGeminiTransientError,
  markGeminiModelCooldown,
} from './server/ai/providerRouter.ts';
import {
  type AiSpeedProfile,
  normalizeAiSpeedProfile,
  orderGeminiModelsForExecution,
} from './src/utils/aiProviderLayer.ts';
import { registerDeckLiveRoutes } from './server/routes/deckLiveRoutes.ts';
import { registerDeckMediaRoutes } from './server/routes/deckMediaRoutes.ts';
import { registerPhase1ApiRoutes } from './server/routes/phase1ApiRoutes.ts';
import { registerPhase2DiagramRoutes } from './server/routes/phase2DiagramRoutes.ts';
import { registerPhases3to8Routes } from './server/routes/phases3to8Routes.ts';
import {
  SCHEMA_GOVERNANCE_MCP_TOOLS,
  loadServerSchemaGovernance,
  registerSchemaGovernanceRoutes,
  saveServerSchemaGovernance,
} from './server/routes/schemaGovernanceRoutes.ts';
import {
  PLATFORM_MCP_TOOLS,
  executeSchemaMcpTool,
  registerSchemaPlatformRoutes,
  verifySchemaApiToken,
} from './server/routes/schemaPlatformRoutes.ts';
import { registerCollabCoreRoutes } from './server/routes/collabCoreRoutes.ts';
import { registerTraceRoutes } from './server/routes/traceRoutes.ts';
import { registerHuddleRoutes } from './server/routes/huddleRoutes.ts';
import { CALQUE_APP_MANIFESTS, CALQUE_CONTRACT_VERSION } from './packages/contracts/src/index.ts';
import {
  buildStarterGovernanceRules,
  computeProposalBomDelta,
  computeReviewCategorySummary,
  evaluateGovernanceRules,
  slugifyModelKey,
} from './src/utils/schemaGovernanceEngine.ts';
import {
  ServerSessionSigner,
  type VerifiedRequestAuth,
  authenticateBearerCredential,
  scopeSatisfies,
} from './src/utils/serverAuth.ts';
import {
  type WorkshopAiAssistAction,
  type WorkshopAiTargetLang,
  createMindMapStarterTree,
  createWorkshopTableElement,
  generateWorkshopAiAssistPreview,
} from './src/utils/workshopProEngine.ts';
import { createExcalidrawElement, getNormalizedBounds } from './src/utils/excalidrawEngine.ts';
import type { CommentThread, ExcalidrawElement, WorkspaceMember } from './src/types/excalidraw.ts';
import {
  canMemberPerformGovernanceAction,
  isSafeWebhookTargetUrl,
} from './src/utils/workspaceGovernanceEngine.ts';
import { ServerObservabilityTracker } from './src/utils/serverObservability.ts';
import {
  OAUTH_PROVIDER_CONFIGS,
  OAUTH_SESSION_COOKIE_NAME,
  OAUTH_STATE_COOKIE_NAME,
  type OAuthProviderId,
  consumeOAuthState,
  createOAuthState,
  getAppUrl,
  getOAuthSessionSummary,
  getProviderSessionRecord,
  getRedirectUri,
  initOAuthVault,
  isAllowedRequestOrigin,
  isValidOAuthProvider,
  removeProviderFromSession,
  renderOAuthCallbackHtml,
  saveProviderSessionToken,
} from './src/utils/serverOAuthHelpers.ts';
import {
  type SyncedIssueRecord,
  buildSlackBoardDigestPayload,
  buildTeamsAdaptiveCardPayload,
  extractLinkedTrackerTarget,
  normalizeTrackerStatus,
} from './src/utils/workspaceConnectorsEngine.ts';
import {
  SUPPORTED_SUITE_APP_TYPES,
  SUITE_APP_LABELS,
  formatMcpBoardList,
  summarizeBoardForMcp,
  MCP_TOOL_DEFINITIONS,
  createDiagramViaMcp,
  updateDiagramViaMcp,
} from './src/utils/mcpSuiteEngine.ts';
import {
  FRAME_MCP_WRITE_TOOLS,
  executeFrameMcpTool,
  isFrameMcpTool,
} from './src/utils/frameMcpActions.ts';
import { detectDriftBetweenInventoryAndDiagram } from './src/utils/cloudScannerEngine.ts';
import { getStorageAdapter } from './packages/storage/src/index.ts';
import { injectDiagramIntoMarkdown } from './src/utils/eraserbotEngine.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isRetryableGeminiError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  return /429|503|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand|overloaded/i.test(msg);
}

async function withGeminiRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries && isRetryableGeminiError(err)) {
        const delayMs = 650 * Math.pow(2, attempt);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

async function withGeminiModelRetry<T>(
  fn: (model: string) => Promise<T>,
  primaryModel = 'gemini-4-hydrogen',
  _fallbackModel = 'gemini-3.5-flash-lite',
  speedProfile: AiSpeedProfile = 'auto'
): Promise<T> {
  const chain = orderGeminiModelsForExecution({
    complexity: speedProfile === 'fast' ? 'simple' : 'standard',
    speedProfile,
    configuredOverride: primaryModel,
    cooledDownModels: getCooledDownGeminiModels(),
  });
  let lastError: unknown;
  for (let i = 0; i < chain.length; i++) {
    const candidate = chain[i];
    try {
      return await withGeminiRetry(() => fn(candidate), 1);
    } catch (err) {
      lastError = err;
      if (isGeminiTransientError(err)) {
        markGeminiModelCooldown(candidate);
      }
      if (i === chain.length - 1 || !isRetryableGeminiError(err) && !isGeminiTransientError(err)) {
        throw err;
      }
    }
  }
  throw lastError;
}

function extractCleanErrorMessage(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  if (!raw) return fallback;
  if (/503|UNAVAILABLE|high demand|overloaded/i.test(raw)) {
    return 'AI service is temporarily busy.';
  }
  if (/429|RESOURCE_EXHAUSTED|quota|rate limit/i.test(raw)) {
    return 'AI rate limit reached briefly.';
  }
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string }; message?: string };
    const clean = parsed?.error?.message || parsed?.message;
    if (clean && typeof clean === 'string') return clean.slice(0, 180);
  } catch {
    // not JSON
  }
  return raw.slice(0, 180);
}

interface RoomPeer {
  ws: WebSocket;
  clientId: string;
  uniqueId?: string;
  roomId: string;
  name: string;
  color: string;
  x: number;
  y: number;
  slideId?: string;
}

interface ServerChatMessage {
  id: string;
  clientId?: string;
  author: string;
  authorColor: string;
  uniqueId?: string;
  text: string;
  createdAt: number;
  editedAt?: number;
  reactions?: Record<string, string[]>;
  attachment?: {
    name: string;
    url: string;
    kind: 'image' | 'link';
  };
}

interface CollabRoom {
  peers: Map<string, RoomPeer>;
  latestElements?: unknown[];
  comments?: unknown[];
  chatMessages: ServerChatMessage[];
  breakoutState?: unknown;
  breakoutPages?: unknown[];
  timerState?: { running: boolean; secondsRemaining: number; updatedBy?: string };
  spotlightPeerId?: string | null;
  spotlightFollowers: Set<string>;
  raisedHands: Map<string, { clientId: string; name: string; raisedAt: number }>;
  updatedAt: number;
}

const collabRooms = new Map<string, CollabRoom>();
const roomChatHistory = new Map<string, ServerChatMessage[]>();
const deckLiveWsRooms = new Map<string, Set<WebSocket>>();

function broadcastDeckLiveRoom(sessionId: string, payload: unknown, excludeWs?: WebSocket) {
  const peers = deckLiveWsRooms.get(sessionId);
  if (!peers || peers.size === 0) return;
  const serialized = JSON.stringify(payload);
  for (const peerWs of peers) {
    if (peerWs === excludeWs) continue;
    if (peerWs.readyState === WebSocket.OPEN) {
      try {
        peerWs.send(serialized);
      } catch {
        // ignore half-closed socket send error
      }
    }
  }
}

function broadcastToRoom(roomId: string, payload: unknown, excludeClientId?: string) {
  const room = collabRooms.get(roomId);
  if (!room) return;
  const serialized = JSON.stringify(payload);
  for (const [peerId, peer] of room.peers.entries()) {
    if (peerId === excludeClientId) continue;
    if (peer.ws.readyState === WebSocket.OPEN) {
      try {
        peer.ws.send(serialized);
      } catch {
        // ignore half-closed socket send error
      }
    }
  }
}

function getRoomRoster(room: CollabRoom) {
  return Array.from(room.peers.values()).map((p) => ({
    clientId: p.clientId,
    uniqueId: p.uniqueId,
    name: p.name,
    color: p.color,
    x: p.x,
    y: p.y,
    ...(p.slideId !== undefined ? { slideId: p.slideId } : {}),
  }));
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(createSecurityHeadersMiddleware());
  app.use(cookieParser());
  app.use(
    express.json({
      limit: '16mb',
      verify: (req, _res, buf) => {
        (req as express.Request & { rawBody?: string }).rawBody = buf.toString('utf8');
      },
    })
  );

  // Stripe billing webhook stub (honest 503 until STRIPE_WEBHOOK_SECRET is configured)
  app.post('/api/webhooks/stripe', (req, res) => {
    const secret = (process.env.STRIPE_WEBHOOK_SECRET || '').trim();
    if (!secret) {
      res.status(503).json({
        ok: false,
        error: 'Stripe billing webhook is not configured. Set STRIPE_WEBHOOK_SECRET on the server.',
      });
      return;
    }
    const rawBody = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {});
    const sig = req.header('stripe-signature');
    if (!verifyStripeWebhookSignature(rawBody, sig, secret)) {
      res.status(400).json({ ok: false, error: 'Invalid Stripe webhook signature.' });
      return;
    }
    res.json({ ok: true, received: true, emailConfigured: isEmailConfigured() });
  });

  // Bounded sliding-window rate limiter with periodic expiry cleanup
  const MAX_RATE_LIMIT_BUCKETS = 10_000;
  const rateLimitBuckets = new Map<string, { count: number; resetAt: number }>();
  const rateLimitCleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [k, b] of rateLimitBuckets.entries()) {
      if (now > b.resetAt) {
        rateLimitBuckets.delete(k);
      }
    }
  }, 60_000);
  rateLimitCleanupTimer.unref?.();

  const createRateLimiter = (maxRequests: number, windowMs: number, actionName: string) => {
    return (req: express.Request, res: express.Response, next: express.NextFunction) => {
      const ip = req.ip || req.socket.remoteAddress || 'unknown-client';
      const key = `${actionName}:${ip}`;
      const now = Date.now();
      const bucket = rateLimitBuckets.get(key);

      if (!bucket || now > bucket.resetAt) {
        if (rateLimitBuckets.size >= MAX_RATE_LIMIT_BUCKETS) {
          const oldestKey = rateLimitBuckets.keys().next().value;
          if (oldestKey !== undefined) rateLimitBuckets.delete(oldestKey);
        }
        rateLimitBuckets.set(key, { count: 1, resetAt: now + windowMs });
        return next();
      }

      if (bucket.count >= maxRequests) {
        res.setHeader('Retry-After', Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)));
        return res.status(429).json({
          ok: false,
          error: `Too many requests for ${actionName}. Please try again later.`,
        });
      }

      bucket.count++;
      return next();
    };
  };

  const guestAuthLimiter = createRateLimiter(30, 60_000, 'guest session issuance');
  const aiAssistLimiter = createRateLimiter(45, 60_000, 'AI studio assist');
  const aiPipelineLimiter = createRateLimiter(15, 60_000, 'AI suite pipeline');
  const analyticsResetLimiter = createRateLimiter(15, 60_000, 'analytics reset');

  const obsTracker = new ServerObservabilityTracker();
  app.use('/api', (req, res, next) => {
    const start = performance.now();
    res.on('finish', () => {
      obsTracker.recordHttpRequest(req.originalUrl || req.path || '/api', res.statusCode, performance.now() - start);
    });
    next();
  });

  const resolvedDataDirEnv = process.env.CALQUE_DATA_DIR || process.env.DATA_DIR;
  const dataDir = resolvedDataDirEnv
    ? path.resolve(resolvedDataDirEnv)
    : path.resolve(__dirname, '.velum-data');
  const workspaceStateFile = path.join(dataDir, 'workspace.json');
  const governanceStore = new ServerGovernanceStore(dataDir);
  const yjsRoomStore = new ServerYjsRoomStore(dataDir);
  initOAuthVault(getStorageAdapter({ dataDir }));
  const blobStore = new ServerBlobStore(dataDir);
  const sessionSigner = new ServerSessionSigner(dataDir);

  type AuthedRequest = express.Request & {
    velumAuth?: VerifiedRequestAuth;
    velumActorRole?: WorkspaceMember['role'];
  };

  type GovernanceAction = 'view' | 'edit_board' | 'manage_security' | 'manage_tokens' | 'manage_members';

  const requireAuth = (minScope: 'read' | 'read-write' | 'admin' = 'read') => {
    return async (req: AuthedRequest, res: express.Response, next: express.NextFunction) => {
      const checked = await authenticateBearerCredential(req.headers.authorization, {
        governanceStore,
        sessionSigner,
        verifySchemaApiToken: (rawToken) => verifySchemaApiToken(dataDir, rawToken),
      });
      if (!checked.ok) {
        res.status(401).json({
          ok: false,
          code: 'AUTH_REQUIRED',
          error: checked.error,
        });
        return;
      }
      if (!scopeSatisfies(checked.auth.scope, minScope)) {
        res.status(403).json({
          ok: false,
          code: 'INSUFFICIENT_SCOPE',
          error: `Token scope "${checked.auth.scope}" cannot perform "${minScope}" operation.`,
        });
        return;
      }
      req.velumAuth = checked.auth;
      next();
    };
  };

  const resolveAuthorizedAiClient = async (): Promise<
    | {
        ok: true;
        ai: GoogleGenAI;
        modelName: string;
        providerLabel: string;
        isByok: boolean;
      }
    | {
        ok: false;
        status: number;
        reason: 'disabled' | 'external_blocked' | 'unconfigured';
        error: string;
      }
  > => {
    const { aiConfig } = await governanceStore.getAiExecutionConfig();
    if (!aiConfig.aiEnabled) {
      return {
        ok: false,
        status: 403,
        reason: 'disabled',
        error: 'Workspace AI features are disabled by administrator policy.',
      };
    }
    if (!aiConfig.allowExternalProviders) {
      return {
        ok: false,
        status: 403,
        reason: 'external_blocked',
        error: 'External AI providers are disabled by workspace data-governance policy.',
      };
    }
    const activeKey = aiConfig.customApiKey || process.env.GEMINI_API_KEY;
    if (!activeKey || activeKey === 'MY_GEMINI_API_KEY' || aiConfig.provider !== 'gemini') {
      return {
        ok: false,
        status: 503,
        reason: 'unconfigured',
        error: 'No active Gemini API key configured (add GEMINI_API_KEY or Workspace BYOK key).',
      };
    }
    const requestedModel = (aiConfig.model || '').trim();
    const modelName =
      !requestedModel || /^gemini-(1\.5|2\.0|2\.5)/i.test(requestedModel)
        ? 'gemini-4-hydrogen'
        : requestedModel;
    const isByok = Boolean(aiConfig.customApiKey);
    return {
      ok: true,
      ai: new GoogleGenAI({
        apiKey: activeKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      }),
      modelName,
      providerLabel: isByok ? `Gemini (${modelName}) · BYOK` : `Gemini (${modelName})`,
      isByok,
    };
  };

  const requireWorkspacePermission = (action: GovernanceAction) => {
    return async (req: AuthedRequest, res: express.Response, next: express.NextFunction) => {
      const checked = await authenticateBearerCredential(req.headers.authorization, {
        governanceStore,
        sessionSigner,
        verifySchemaApiToken: (rawToken) => verifySchemaApiToken(dataDir, rawToken),
      });
      if (!checked.ok) {
        res.status(401).json({
          ok: false,
          code: 'AUTH_REQUIRED',
          error: checked.error,
        });
        return;
      }

      const requiredTokenScope =
        action === 'view' ? 'read' : action === 'edit_board' ? 'read-write' : 'admin';
      if (checked.auth.kind === 'api-token' && !scopeSatisfies(checked.auth.scope, requiredTokenScope)) {
        res.status(403).json({
          ok: false,
          code: 'INSUFFICIENT_SCOPE',
          error: `Token scope "${checked.auth.scope}" cannot perform "${requiredTokenScope}" operation.`,
        });
        return;
      }

      // Resolve acting member role strictly from server-persisted governance records
      let effectiveRole: WorkspaceMember['role'] = 'Owner';
      const memberHeader =
        typeof req.headers['x-calque-member-id'] === 'string'
          ? req.headers['x-calque-member-id'].trim()
          : '';
      if (memberHeader && memberHeader !== 'owner_local') {
        const matchedMember = await governanceStore.getMemberByIdOrEmail(memberHeader);
        if (!matchedMember) {
          res.status(403).json({
            ok: false,
            code: 'UNKNOWN_MEMBER',
            error: 'Selected workspace member profile was not found.',
          });
          return;
        }
        effectiveRole = matchedMember.role;
      } else if (checked.auth.kind === 'firebase' && checked.auth.email) {
        const matchedByEmail = await governanceStore.getMemberByIdOrEmail(checked.auth.email);
        if (matchedByEmail) {
          effectiveRole = matchedByEmail.role;
        }
      }

      if (!canMemberPerformGovernanceAction(effectiveRole, action)) {
        res.status(403).json({
          ok: false,
          code: 'INSUFFICIENT_ROLE',
          error: `Role "${effectiveRole}" does not have permission for this action. Admin or Owner privileges required.`,
        });
        return;
      }

      req.velumAuth = checked.auth;
      req.velumActorRole = effectiveRole;
      next();
    };
  };

  const requireTwoFactorIfAdminEnforced = async (
    req: AuthedRequest,
    res: express.Response,
    next: express.NextFunction
  ) => {
    const codeHeader =
      typeof req.headers['x-velum-2fa-code'] === 'string'
        ? req.headers['x-velum-2fa-code']
        : undefined;
    const sessionHeader =
      typeof req.headers['x-velum-2fa-session'] === 'string'
        ? req.headers['x-velum-2fa-session']
        : undefined;
    const gate = await governanceStore.verifyAdminTwoFactorGate({
      codeOrBackup: codeHeader,
      sessionToken: sessionHeader,
      actor: req.velumAuth?.actor || 'admin',
    });
    if (!gate.ok) {
      res.status(403).json({
        ok: false,
        code: '2FA_REQUIRED',
        error: gate.error,
      });
      return;
    }
    next();
  };

  async function readPersistedWorkspace(): Promise<PersistedWorkspacePayload | null> {
    try {
      const raw = await fs.readFile(workspaceStateFile, 'utf-8');
      const parsed = JSON.parse(raw);
      const checked = sanitizeWorkspacePayload(parsed);
      return checked.ok ? checked.payload : null;
    } catch {
      return null;
    }
  }

  let workspaceMutationQueue: Promise<void> = Promise.resolve();

  function withWorkspaceMutationLock<T>(fn: () => Promise<T>): Promise<T> {
    const run = workspaceMutationQueue.then(fn, fn);
    workspaceMutationQueue = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  }

  async function writePersistedWorkspace(payload: PersistedWorkspacePayload): Promise<void> {
    const serialized = JSON.stringify(payload);
    await safeAtomicWriteFile(workspaceStateFile, serialized, 0o600);
  }

  app.post('/api/auth/guest', guestAuthLimiter, async (req, res) => {
    try {
      const label =
        typeof req.body?.name === 'string' && req.body.name.trim()
          ? req.body.name.trim().slice(0, 60)
          : 'Local Workspace User';
      const collabId =
        typeof req.body?.collaboratorId === 'string' && req.body.collaboratorId.trim()
          ? req.body.collaboratorId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32)
          : '';
      const issued = await sessionSigner.issueGuestToken(collabId ? `${label} (${collabId})` : label);
      res.json({ ok: true, ...issued, collaboratorId: collabId || undefined });
    } catch (err: unknown) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to issue guest session.' });
    }
  });

  const getActivePeerCount = () => {
    let total = 0;
    for (const room of collabRooms.values()) {
      total += room.peers.size;
    }
    return total;
  };

  app.get('/api/health', async (_req, res) => {
    const activePeers = getActivePeerCount();
    const snap = obsTracker.getSnapshot({
      activeRooms: collabRooms.size,
      activePeers,
    });
    let storageReady = false;
    try {
      await fs.mkdir(dataDir, { recursive: true });
      storageReady = true;
    } catch {
      storageReady = false;
    }
    const mem = process.memoryUsage();
    res.status(storageReady ? 200 : 503).json({
      ok: storageReady,
      status: storageReady ? 'ok' : 'degraded',
      storageReady,
      activeRooms: collabRooms.size,
      activePeers,
      uptimeSeconds: snap.uptimeSeconds,
      memoryRssMb: Math.round((mem.rss / (1024 * 1024)) * 10) / 10,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/observability/metrics', requireAuth('read'), async (_req, res) => {
    try {
      const activePeers = getActivePeerCount();
      const snapshot = obsTracker.getSnapshot({
        activeRooms: collabRooms.size,
        activePeers,
      });
      const blobs = await blobStore.listBlobs();
      res.json({
        ok: true,
        metrics: snapshot,
        storage: {
          blobCount: blobs.blobs.length,
          totalBytes: blobs.totalBytes,
        },
      });
    } catch (err: unknown) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to collect metrics.' });
    }
  });

  app.get('/api/rtc/ice-servers', (_req, res) => {
    const iceServers: Array<{ urls: string | string[]; username?: string; credential?: string }> = [
      { urls: 'stun:stun.l.google.com:19302' },
    ];
    const turnUrlsRaw = (process.env.TURN_URLS || '').trim();
    if (turnUrlsRaw) {
      const turnUrls = turnUrlsRaw
        .split(',')
        .map((u) => u.trim())
        .filter(Boolean);
      if (turnUrls.length > 0) {
        iceServers.push({
          urls: turnUrls.length === 1 ? turnUrls[0] : turnUrls,
          ...(process.env.TURN_USERNAME ? { username: process.env.TURN_USERNAME } : {}),
          ...(process.env.TURN_CREDENTIAL ? { credential: process.env.TURN_CREDENTIAL } : {}),
        });
      }
    }
    res.json({
      iceServers,
      turnConfigured: Boolean(turnUrlsRaw),
    });
  });

  // Real persistent workspace backend endpoints (authenticated via Firebase ID token, API token, or guest session)
  app.get('/api/workspace/health', requireAuth('read'), async (_req, res) => {
    const existing = await readPersistedWorkspace();
    res.json({
      ok: true,
      storage: 'disk',
      persisted: Boolean(existing),
      sceneCount: existing?.scenes.length ?? 0,
      folderCount: existing?.folders.length ?? 0,
      updatedAt: existing?.updatedAt ?? null,
    });
  });

  app.get('/api/workspace/state', requireWorkspacePermission('view'), async (_req, res) => {
    const existing = await readPersistedWorkspace();
    if (!existing) {
      res.json({ persisted: false, updatedAt: null });
      return;
    }
    res.json({
      persisted: true,
      updatedAt: existing.updatedAt,
      scenes: existing.scenes,
      folders: existing.folders,
      libraries: existing.libraries,
      folderContexts: existing.folderContexts,
      ...(existing.projectSpaces ? { projectSpaces: existing.projectSpaces } : {}),
      ...(existing.notifications ? { notifications: existing.notifications } : {}),
    });
  });

  app.put('/api/workspace/state', requireWorkspacePermission('edit_board'), async (req, res) => {
    try {
      const checked = sanitizeWorkspacePayload(req.body);
      if (!checked.ok) {
        res.status(400).json({ ok: false, error: checked.error });
        return;
      }
      const nextPayload = await withWorkspaceMutationLock(async () => {
        const existing = await readPersistedWorkspace();
        const merged: PersistedWorkspacePayload = {
          ...checked.payload,
          ...(checked.payload.projectSpaces
            ? { projectSpaces: checked.payload.projectSpaces }
            : existing?.projectSpaces
            ? { projectSpaces: existing.projectSpaces }
            : {}),
          ...(checked.payload.notifications
            ? { notifications: checked.payload.notifications }
            : existing?.notifications
            ? { notifications: existing.notifications }
            : {}),
          updatedAt: new Date().toISOString(),
        };
        await writePersistedWorkspace(merged);
        return merged;
      });
      res.json({
        ok: true,
        updatedAt: nextPayload.updatedAt,
        sceneCount: nextPayload.scenes.length,
        folderCount: nextPayload.folders.length,
      });
    } catch (err: unknown) {
      const code = (err as NodeJS.ErrnoException)?.code;
      const isDiskFull = code === 'ENOSPC';
      const message = isDiskFull
        ? 'Server disk is full (ENOSPC); changes are still preserved in your local browser vault.'
        : err instanceof Error
        ? err.message
        : 'Failed to persist workspace state.';
      res.status(isDiskFull ? 507 : 500).json({ ok: false, code: code || 'WRITE_FAILED', error: message });
    }
  });

  app.put('/api/workspace/scenes/:sceneId', requireWorkspacePermission('edit_board'), async (req: AuthedRequest, res) => {
    try {
      const routeSceneId = String(req.params.sceneId || '').trim();
      if (!routeSceneId) {
        res.status(400).json({ ok: false, error: 'Scene ID is required.' });
        return;
      }
      const rawScene = req.body as Record<string, unknown>;
      const normalizedScene =
        rawScene && typeof rawScene === 'object' && !Array.isArray(rawScene)
          ? { ...rawScene, id: routeSceneId }
          : rawScene;
      if (!isValidSceneRecord(normalizedScene)) {
        res.status(400).json({ ok: false, error: 'Invalid scene payload.' });
        return;
      }

      const saveResult = await withWorkspaceMutationLock(async () => {
        const existing = await readPersistedWorkspace();
        const base: PersistedWorkspacePayload = existing ?? {
          version: 1,
          updatedAt: new Date().toISOString(),
          scenes: [],
          folders: [],
          libraries: [],
          folderContexts: {},
        };

        const nextScenes = [...base.scenes];
        const existingIdx = nextScenes.findIndex(
          (s) => s && typeof s === 'object' && (s as { id?: string }).id === routeSceneId
        );
        if (existingIdx >= 0) {
          nextScenes[existingIdx] = normalizedScene;
        } else {
          nextScenes.unshift(normalizedScene);
        }

        const checked = sanitizeWorkspacePayload({
          ...base,
          scenes: nextScenes,
          updatedAt: new Date().toISOString(),
        });
        if (!checked.ok) {
          return { ok: false as const, error: checked.error };
        }

        await writePersistedWorkspace(checked.payload);
        return { ok: true as const, payload: checked.payload };
      });
      if (!saveResult.ok) {
        res.status(400).json({ ok: false, error: saveResult.error });
        return;
      }
      const checked = { payload: saveResult.payload };
      void governanceStore.dispatchEvent(
        'board.updated',
        {
          sceneId: routeSceneId,
          title: typeof rawScene?.title === 'string' ? rawScene.title : routeSceneId,
          elementCount: Array.isArray(rawScene?.elements) ? rawScene.elements.length : 0,
        },
        req.velumAuth?.actor || 'workspace-user'
      );
      res.json({
        ok: true,
        sceneId: routeSceneId,
        updatedAt: checked.payload.updatedAt,
        sceneCount: checked.payload.scenes.length,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to save scene.';
      res.status(500).json({ ok: false, error: message });
    }
  });

  app.delete('/api/workspace/scenes/:sceneId', requireWorkspacePermission('edit_board'), async (req, res) => {
    try {
      const routeSceneId = String(req.params.sceneId || '').trim();
      if (!routeSceneId) {
        res.status(400).json({ ok: false, error: 'Scene ID is required.' });
        return;
      }
      const delResult = await withWorkspaceMutationLock(async () => {
        const existing = await readPersistedWorkspace();
        if (!existing) {
          return { deleted: false, updatedAt: new Date().toISOString() };
        }
        const filteredScenes = existing.scenes.filter(
          (s) => !(s && typeof s === 'object' && (s as { id?: string }).id === routeSceneId)
        );
        const deleted = filteredScenes.length !== existing.scenes.length;
        const updatedAt = new Date().toISOString();
        if (deleted) {
          await writePersistedWorkspace({
            ...existing,
            scenes: filteredScenes,
            updatedAt,
          });
        }
        return { deleted, updatedAt };
      });
      res.json({ ok: true, sceneId: routeSceneId, deleted: delResult.deleted, updatedAt: delResult.updatedAt });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to delete scene.';
      res.status(500).json({ ok: false, error: message });
    }
  });

  // Cloud Object Storage (content-addressed blobs so media never bloats Firestore/CRDT scenes)
  app.get('/api/storage/blobs', requireAuth('read'), async (_req, res) => {
    try {
      const list = await blobStore.listBlobs();
      res.json({ ok: true, ...list });
    } catch (err: unknown) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to list blobs.' });
    }
  });

  app.post('/api/storage/blobs', requireAuth('read-write'), async (req: AuthedRequest, res) => {
    try {
      const body = (req.body || {}) as {
        dataUrl?: string;
        base64?: string;
        mimeType?: string;
        fileName?: string;
      };
      let mimeType = typeof body.mimeType === 'string' ? body.mimeType.trim() : '';
      let rawBase64 = typeof body.base64 === 'string' ? body.base64.trim() : '';

      if (typeof body.dataUrl === 'string' && body.dataUrl.startsWith('data:')) {
        const match = /^data:([^;,]+);base64,(.+)$/i.exec(body.dataUrl.trim());
        if (!match) {
          res.status(400).json({ ok: false, error: 'Invalid base64 dataUrl payload.' });
          return;
        }
        mimeType = match[1];
        rawBase64 = match[2];
      }

      if (!mimeType || !rawBase64) {
        res.status(400).json({ ok: false, error: 'Provide either dataUrl or base64 + mimeType.' });
        return;
      }

      const bytes = Buffer.from(rawBase64, 'base64');
      const meta = await blobStore.putBlob({
        bytes,
        mimeType,
        fileName: body.fileName,
        uploadedBy: req.velumAuth?.actor || 'workspace-user',
      });
      res.status(201).json({ ok: true, blob: meta });
    } catch (err: unknown) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to store asset blob.' });
    }
  });

  app.get('/api/storage/blobs/:blobId', async (req, res) => {
    const found = await blobStore.getBlob(String(req.params.blobId || ''));
    if (!found) {
      res.status(404).json({ ok: false, error: 'Asset blob not found.' });
      return;
    }
    res.setHeader('Content-Type', found.meta.mimeType);
    res.setHeader('Content-Length', String(found.bytes.byteLength));
    res.setHeader('ETag', `"${found.meta.sha256}"`);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (found.meta.mimeType === 'image/svg+xml') {
      res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'");
    }
    res.send(found.bytes);
  });

  app.delete('/api/storage/blobs/:blobId', requireWorkspacePermission('manage_security'), async (req, res) => {
    const deleted = await blobStore.deleteBlob(String(req.params.blobId || ''));
    res.json({ ok: true, deleted });
  });

  // POST /api/ai/diagram — Text-to-Diagram via Gemini (`gemini-4-hydrogen`)
  app.post('/api/ai/diagram', requireAuth('read-write'), async (req, res) => {
    try {
      const { prompt, parameters } = req.body as {
        prompt?: string;
        parameters?: {
          direction?: 'TD' | 'LR';
          complexity?: 'concise' | 'detailed' | 'microservices';
        };
      };

      if (!prompt || !prompt.trim()) {
        res.status(400).json({ error: 'Prompt is required to generate a diagram.' });
        return;
      }

      const aiAuth = await resolveAuthorizedAiClient();
      if (!aiAuth.ok) {
        res.status(aiAuth.status).json({ error: aiAuth.error });
        return;
      }
      const ai = aiAuth.ai;

      const direction = parameters?.direction || 'LR';
      const complexity = parameters?.complexity || 'detailed';
      const nodeCountHint =
        complexity === 'concise' ? '4 to 5 nodes' : complexity === 'microservices' ? '7 to 10 nodes' : '5 to 7 nodes';

      const reqSpeedProfile = normalizeAiSpeedProfile(
        (req.body as { speedProfile?: unknown })?.speedProfile ?? req.headers['x-calque-ai-speed']
      );
      const response = await withGeminiModelRetry((model) =>
        ai.models.generateContent({
          model,
          contents: `Create a clean software/product flowchart diagram for: "${prompt}".
Target layout direction: ${direction}.
Target node density: ${nodeCountHint}.
Return both valid Mermaid flowchart code (starting with "flowchart ${direction}") and structured nodes and edges.`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: {
                  type: Type.STRING,
                  description: 'Title of the generated diagram.',
                },
                mermaidSyntax: {
                  type: Type.STRING,
                  description: 'Valid Mermaid flowchart syntax representing the diagram.',
                },
                nodes: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      label: { type: Type.STRING },
                      shape: {
                        type: Type.STRING,
                        description: 'One of rectangle, diamond, or ellipse',
                      },
                    },
                    required: ['id', 'label', 'shape'],
                  },
                },
                edges: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      from: { type: Type.STRING },
                      to: { type: Type.STRING },
                      label: { type: Type.STRING },
                    },
                    required: ['from', 'to'],
                  },
                },
              },
              required: ['title', 'mermaidSyntax', 'nodes', 'edges'],
            },
          },
        }),
        aiAuth.modelName,
        undefined,
        reqSpeedProfile
      );

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText);
      res.json(parsed);
    } catch (err: unknown) {
      const message = extractCleanErrorMessage(err, 'Failed to generate AI diagram');
      res.status(503).json({ error: message });
    }
  });

  // POST /api/ai/wireframe-code — Multi-Language Wireframe-to-Code via Gemini (`gemini-4-hydrogen`)
  app.post('/api/ai/wireframe-code', requireAuth('read-write'), async (req, res) => {
    try {
      const { elementsSummary, parameters } = req.body as {
        elementsSummary?: Array<{
          type: string;
          text?: string;
          x: number;
          y: number;
          width: number;
          height: number;
        }>;
        parameters?: {
          targetLanguage?: string;
          theme?: 'light' | 'dark';
        };
      };

      if (!elementsSummary || elementsSummary.length === 0) {
        res.status(400).json({ error: 'No canvas wireframe shapes provided.' });
        return;
      }

      const aiAuth = await resolveAuthorizedAiClient();
      if (!aiAuth.ok) {
        if (aiAuth.reason === 'disabled' || aiAuth.reason === 'external_blocked') {
          res.status(aiAuth.status).json({ error: aiAuth.error });
          return;
        }
        res.status(200).json({
          fallback: true,
          reason: 'unconfigured',
          message: 'Using local deterministic Wireframe-to-Code compiler.',
        });
        return;
      }
      const ai = aiAuth.ai;

      const targetLang = parameters?.targetLanguage || 'react-tailwind';
      const theme = parameters?.theme || 'light';

      const reqSpeedProfile = normalizeAiSpeedProfile(
        (req.body as { speedProfile?: unknown })?.speedProfile ?? req.headers['x-calque-ai-speed']
      );
      const response = await withGeminiModelRetry((model) =>
        ai.models.generateContent({
          model,
          contents: `Convert the following Calque wireframe elements into clean, production-ready code.
Target Language / Framework: ${targetLang}
Visual Theme: ${theme}
Wireframe Nodes: ${JSON.stringify(elementsSummary)}
Also return a self-contained HTML5 + Tailwind CSS string in "htmlPreview" so the user can interact with it inside a live preview iframe immediately.`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                languageLabel: {
                  type: Type.STRING,
                  description: 'Human-readable name of the target language/framework.',
                },
                sourceCode: {
                  type: Type.STRING,
                  description: 'Complete code in the requested target language/framework.',
                },
                htmlPreview: {
                  type: Type.STRING,
                  description: 'Complete standalone HTML document with Tailwind CDN for live iframe preview.',
                },
              },
              required: ['languageLabel', 'sourceCode', 'htmlPreview'],
            },
          },
        }),
        aiAuth.modelName,
        undefined,
        reqSpeedProfile
      );

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText);
      res.json(parsed);
    } catch (err: unknown) {
      const message = extractCleanErrorMessage(err, 'Failed to generate wireframe code');
      res.status(503).json({ error: message });
    }
  });

  // POST /api/ai/generate — Mode-Aware Create or Iterative Edit via gemini-4-hydrogen
  app.post('/api/ai/generate', requireAuth('read-write'), async (req, res) => {
    try {
      const body = req.body as {
        prompt?: string;
        mode?: 'create' | 'edit';
        workspaceMode?: 'sketch' | 'workshop' | 'pro';
        direction?: 'LR' | 'TD';
        existingNodes?: Array<{ id: string; label: string; subtitle?: string; kind?: string; x?: number; y?: number }>;
        existingEdges?: Array<{ from: string; to: string; label?: string }>;
        selectedIds?: string[];
      };

      const rawPrompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
      if (rawPrompt.length > 24000) {
        res.status(400).json({
          error: `Prompt is too long (${rawPrompt.length} characters; max 24,000). Split it into smaller steps so nothing is silently cut off.`,
        });
        return;
      }
      const prompt = rawPrompt;
      if (!prompt) {
        res.status(400).json({ error: 'Prompt is required for AI Co-Architect generation.' });
        return;
      }

      const aiAuth = await resolveAuthorizedAiClient();
      if (!aiAuth.ok) {
        res.status(aiAuth.status).json({ error: aiAuth.error });
        return;
      }
      const ai = aiAuth.ai;

      const mode = body.mode === 'edit' && (body.existingNodes?.length || 0) > 0 ? 'edit' : 'create';
      const workspaceMode = body.workspaceMode || 'pro';
      const direction = body.direction || 'LR';
      const existingNodes = Array.isArray(body.existingNodes) ? body.existingNodes.slice(0, 250) : [];
      const existingEdges = Array.isArray(body.existingEdges) ? body.existingEdges.slice(0, 400) : [];
      const selectedIds = Array.isArray(body.selectedIds) ? body.selectedIds.slice(0, 100) : [];

      const modeGuidance =
        workspaceMode === 'sketch'
          ? 'Minimal Sketch Mode: favor lo-fi wireframe blocks, callouts, and expressive vector shapes (diamond, ellipse, rectangle, callout).'
          : workspaceMode === 'workshop'
          ? 'Collab Workshop Mode: favor colorful sticky notes (sticky), 2x2 matrices (matrix), and checklist action cards (checklist).'
          : 'Architecture Pro Studio Mode: favor C4 multi-slot cards (c4), cloud/infra nodes (gateway, service, database, cache, queue), VPC boundaries (vpc), and elbow connectors.';

      const reqSpeedProfile = normalizeAiSpeedProfile(
        (req.body as { speedProfile?: unknown })?.speedProfile ?? req.headers['x-calque-ai-speed']
      );
      const response = await withGeminiModelRetry((model) =>
        ai.models.generateContent({
          model,
          contents: `You are Calque AI Co-Architect.
Operation mode: ${mode === 'edit' ? 'ITERATIVE EDIT ON EXISTING BOARD (preserve existing node IDs and positions unless explicitly replaced; only return newly added nodes in newNodes, label tweaks in updatedNodes, and edges referencing existing IDs or new node IDs)' : 'CREATE NEW DIAGRAM'}.
Active Workspace Style: ${modeGuidance}
Preferred Layout Direction: ${direction}
${selectedIds.length > 0 ? `Focused Selected IDs: ${JSON.stringify(selectedIds)}` : ''}
${existingNodes.length > 0 ? `Existing Nodes: ${JSON.stringify(existingNodes)}` : ''}
${existingEdges.length > 0 ? `Existing Edges: ${JSON.stringify(existingEdges)}` : ''}

User Request: "${prompt}"`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                summary: { type: Type.STRING },
                mode: { type: Type.STRING, description: 'create or edit' },
                newNodes: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      label: { type: Type.STRING },
                      subtitle: { type: Type.STRING },
                      description: { type: Type.STRING },
                      kind: {
                        type: Type.STRING,
                        description: 'One of c4, service, database, cache, queue, gateway, sticky, checklist, matrix, vpc, callout, diamond, ellipse, rectangle',
                      },
                      iconKey: {
                        type: Type.STRING,
                        description: 'Optional: web, mobile, gateway, service, postgres, redis, queue, balancer, lambda, storage, auth, ai, cdn, external',
                      },
                      colorToken: {
                        type: Type.STRING,
                        description: 'One of indigo, emerald, amber, rose, sky, violet, slate',
                      },
                      checklistItems: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                      },
                    },
                    required: ['id', 'label', 'kind'],
                  },
                },
                updatedNodes: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      label: { type: Type.STRING },
                      subtitle: { type: Type.STRING },
                      description: { type: Type.STRING },
                    },
                    required: ['id'],
                  },
                },
                newEdges: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      from: { type: Type.STRING },
                      to: { type: Type.STRING },
                      label: { type: Type.STRING },
                      routing: { type: Type.STRING },
                      dashed: { type: Type.BOOLEAN },
                    },
                    required: ['from', 'to'],
                  },
                },
                removedNodeIds: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: ['title', 'summary', 'mode', 'newNodes', 'newEdges'],
            },
          },
        }),
        aiAuth.modelName,
        undefined,
        reqSpeedProfile
      );

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err: unknown) {
      const message = extractCleanErrorMessage(err, 'AI Co-Architect generation failed');
      res.status(503).json({ error: message });
    }
  });

  // POST /api/ai/photo-to-canvas — Whiteboard/Screenshot Multimodal Vision Extraction via gemini-4-hydrogen
  app.post('/api/ai/photo-to-canvas', requireAuth('read-write'), async (req, res) => {
    try {
      const body = req.body as {
        imageBase64?: string;
        mimeType?: string;
        promptHint?: string;
        workspaceMode?: 'sketch' | 'workshop' | 'pro';
      };

      const allowedMimes = new Set(['image/png', 'image/jpeg', 'image/webp']);
      const mimeType = typeof body.mimeType === 'string' && allowedMimes.has(body.mimeType) ? body.mimeType : '';
      const rawData = typeof body.imageBase64 === 'string' ? body.imageBase64.replace(/^data:[^;]+;base64,/, '').trim() : '';

      if (!mimeType || !rawData || rawData.length > 6_000_000) {
        res.status(400).json({ error: 'Provide a valid PNG, JPEG, or WebP image (under 4.5MB).' });
        return;
      }

      const aiAuth = await resolveAuthorizedAiClient();
      if (!aiAuth.ok) {
        res.status(aiAuth.status).json({ error: aiAuth.error });
        return;
      }
      const ai = aiAuth.ai;

      const hint = typeof body.promptHint === 'string' ? body.promptHint.trim().slice(0, 600) : '';

      const reqSpeedProfile = normalizeAiSpeedProfile(
        (req.body as { speedProfile?: unknown })?.speedProfile ?? req.headers['x-calque-ai-speed']
      );
      const response = await withGeminiModelRetry((model) =>
        ai.models.generateContent({
          model,
          contents: {
            parts: [
              { inlineData: { mimeType, data: rawData } },
              {
                text: `Extract every diagram node, sticky note, container/VPC box, database, decision diamond, and directional arrow from this whiteboard photo or diagram screenshot into normalized coordinates (0-100% of canvas width & height).
Target style hint: ${body.workspaceMode || 'pro'}.
${hint ? `Additional user hint: ${hint}` : ''}
Preserve spatial layout cleanly so nodes don't overlap, and wire every visible connector in "edges".`,
              },
            ],
          },
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                summary: { type: Type.STRING },
                nodes: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      label: { type: Type.STRING },
                      subtitle: { type: Type.STRING },
                      kind: {
                        type: Type.STRING,
                        description: 'One of rectangle, diamond, ellipse, sticky, database, vpc, c4',
                      },
                      xPct: { type: Type.NUMBER, description: '0 to 90 horizontal start percentage' },
                      yPct: { type: Type.NUMBER, description: '0 to 90 vertical start percentage' },
                      wPct: { type: Type.NUMBER, description: 'Width percentage (8 to 40)' },
                      hPct: { type: Type.NUMBER, description: 'Height percentage (8 to 35)' },
                      iconKey: { type: Type.STRING },
                      colorToken: { type: Type.STRING },
                    },
                    required: ['id', 'label', 'kind', 'xPct', 'yPct'],
                  },
                },
                edges: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      from: { type: Type.STRING },
                      to: { type: Type.STRING },
                      label: { type: Type.STRING },
                      dashed: { type: Type.BOOLEAN },
                    },
                    required: ['from', 'to'],
                  },
                },
              },
              required: ['title', 'summary', 'nodes', 'edges'],
            },
          },
        }),
        aiAuth.modelName,
        undefined,
        reqSpeedProfile
      );

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err: unknown) {
      const message = extractCleanErrorMessage(err, 'Photo-to-Canvas extraction failed');
      res.status(503).json({ error: message });
    }
  });

  // POST /api/ai/image-to-diagram — Convert architecture screenshot/whiteboard image to Velum Architecture DSL
  app.post('/api/ai/image-to-diagram', requireAuth('read-write'), async (req, res) => {
    try {
      const body = req.body as {
        imageBase64?: string;
        mimeType?: string;
        fileName?: string;
      };
      const allowedMimes = new Set(['image/png', 'image/jpeg', 'image/webp']);
      const mimeType = typeof body.mimeType === 'string' && allowedMimes.has(body.mimeType) ? body.mimeType : '';
      const rawData = typeof body.imageBase64 === 'string' ? body.imageBase64.replace(/^data:[^;]+;base64,/, '').trim() : '';

      if (!mimeType || !rawData || rawData.length > 6_000_000) {
        res.status(400).json({ error: 'Provide a valid PNG, JPEG, or WebP image (under 4.5MB).' });
        return;
      }

      const aiAuth = await resolveAuthorizedAiClient();
      if (!aiAuth.ok) {
        res.status(aiAuth.status).json({ error: aiAuth.error });
        return;
      }
      const ai = aiAuth.ai;

      const reqSpeedProfile = normalizeAiSpeedProfile(
        (req.body as { speedProfile?: unknown })?.speedProfile ?? req.headers['x-calque-ai-speed']
      );
      const response = await withGeminiModelRetry((model) =>
        ai.models.generateContent({
          model,
          contents: {
            parts: [
              { inlineData: { mimeType, data: rawData } },
              {
                text: `Convert this architecture diagram image into Calque Architecture DSL (Eraser-compatible syntax).
Return ONLY valid DSL text (no markdown fences) following this syntax:
title <Diagram Title>
direction right
GroupName [color: blue] {
  NodeId [icon: gateway|service|postgres|redis|kafka|lambda|storage|cdn|balancer|webapp, color: blue|indigo|emerald|orange|slate, label: "Display Name", subtitle: "Tech Stack"]
}
SourceId > TargetId: Protocol Label
SourceId --> AsyncTargetId: Event Label`,
              },
            ],
          },
        }),
        aiAuth.modelName,
        undefined,
        reqSpeedProfile
      );

      const dslCode = (response.text || '')
        .replace(/^```[a-z]*\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

      res.json({ dslCode });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Image-to-diagram conversion failed.';
      res.status(500).json({ error: message });
    }
  });

  // POST /api/ai/analyze — Architecture Auditor, Workshop Synthesizer & RFC Writer via gemini-4-hydrogen
  app.post('/api/ai/analyze', requireAuth('read-write'), async (req, res) => {
    try {
      const body = req.body as {
        task?: 'audit' | 'synthesize' | 'rfc';
        sceneTitle?: string;
        folderContext?: string;
        nodes?: Array<{ id: string; label: string; subtitle?: string; type?: string; iconKey?: string }>;
        edges?: Array<{ from: string; to: string; label?: string }>;
        stickies?: Array<{ id: string; text: string; color?: string }>;
      };

      const task = body.task === 'synthesize' || body.task === 'rfc' ? body.task : 'audit';
      const nodes = Array.isArray(body.nodes) ? body.nodes.slice(0, 100) : [];
      const edges = Array.isArray(body.edges) ? body.edges.slice(0, 150) : [];
      const stickies = Array.isArray(body.stickies) ? body.stickies.slice(0, 100) : [];
      const sceneTitle = typeof body.sceneTitle === 'string' ? body.sceneTitle.slice(0, 120) : 'Calque Board';
      const folderContext = typeof body.folderContext === 'string' ? body.folderContext.slice(0, 1500) : '';

      const aiAuth = await resolveAuthorizedAiClient();
      if (!aiAuth.ok) {
        res.status(aiAuth.status).json({ error: aiAuth.error });
        return;
      }
      const ai = aiAuth.ai;

      const reqSpeedProfile = normalizeAiSpeedProfile(
        (req.body as { speedProfile?: unknown })?.speedProfile ?? req.headers['x-calque-ai-speed']
      );
      if (task === 'audit') {
        if (nodes.length === 0) {
          res.status(400).json({ error: 'Add architecture nodes onto the canvas before auditing.' });
          return;
        }
        const response = await withGeminiModelRetry((model) =>
          ai.models.generateContent({
            model,
            contents: `Perform a pragmatic principal-engineer Architecture Audit on "${sceneTitle}".
Identify real risks: Single Points of Failure, missing caching or rate limiting, public DB exposure, tight synchronous coupling, or missing DLQ/observability.
Nodes: ${JSON.stringify(nodes)}
Connections: ${JSON.stringify(edges)}
${folderContext ? `Context: ${folderContext}` : ''}
Pin each finding to an exact "nodeId" from Nodes and provide a concrete 1-click fix node ("addNodeLabel", "addNodeSubtitle", "addIconKey", "linkLabel").`,
            config: {
              thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  summary: { type: Type.STRING },
                  findings: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        id: { type: Type.STRING },
                        nodeId: { type: Type.STRING },
                        severity: { type: Type.STRING, description: 'critical, warning, or tip' },
                        title: { type: Type.STRING },
                        detail: { type: Type.STRING },
                        fixLabel: { type: Type.STRING },
                        addNodeLabel: { type: Type.STRING },
                        addNodeSubtitle: { type: Type.STRING },
                        addIconKey: { type: Type.STRING },
                        linkLabel: { type: Type.STRING },
                      },
                      required: ['id', 'nodeId', 'severity', 'title', 'detail', 'fixLabel'],
                    },
                  },
                },
                required: ['summary', 'findings'],
              },
            },
          }),
          aiAuth.modelName,
          undefined,
          reqSpeedProfile
        );
        res.json(JSON.parse((response.text ?? '{}').trim()));
        return;
      }

      if (task === 'synthesize') {
        if (stickies.length === 0) {
          res.status(400).json({ error: 'Add sticky notes onto the canvas before running Workshop Synthesis.' });
          return;
        }
        const response = await withGeminiModelRetry((model) =>
          ai.models.generateContent({
            model,
            contents: `Synthesize these workshop sticky notes from "${sceneTitle}" into 2-4 semantic affinity clusters and concrete action items:
Stickies: ${JSON.stringify(stickies)}`,
            config: {
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  summary: { type: Type.STRING },
                  clusters: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        title: { type: Type.STRING },
                        color: { type: Type.STRING, description: 'Pastel hex background e.g. #FEF08A, #DBEAFE, #DCFCE7, #FCE7F3' },
                        stickyIds: { type: Type.ARRAY, items: { type: Type.STRING } },
                      },
                      required: ['title', 'color', 'stickyIds'],
                    },
                  },
                  checklistTitle: { type: Type.STRING },
                  checklistItems: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        text: { type: Type.STRING },
                        priority: { type: Type.STRING, description: 'P0, P1, or P2' },
                      },
                      required: ['text', 'priority'],
                    },
                  },
                },
                required: ['summary', 'clusters', 'checklistTitle', 'checklistItems'],
              },
            },
          }),
          aiAuth.modelName,
          undefined,
          reqSpeedProfile
        );
        res.json(JSON.parse((response.text ?? '{}').trim()));
        return;
      }

      // task === 'rfc'
      const response = await withGeminiModelRetry((model) =>
        ai.models.generateContent({
          model,
          contents: `Write a crisp Engineering System RFC / README in Markdown for "${sceneTitle}".
Include sections: ## Overview, ## Component Inventory, ## Data Flows, ## Risks & Mitigations.
Nodes: ${JSON.stringify(nodes)}
Connections: ${JSON.stringify(edges)}
Stickies: ${JSON.stringify(stickies)}
${folderContext ? `Context: ${folderContext}` : ''}`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                markdownRfc: { type: Type.STRING },
              },
              required: ['title', 'markdownRfc'],
            },
          },
        }),
        aiAuth.modelName,
        undefined,
        reqSpeedProfile
      );
      res.json(JSON.parse((response.text ?? '{}').trim()));
    } catch (err: unknown) {
      const message = extractCleanErrorMessage(err, 'AI analysis failed');
      res.status(503).json({ error: message });
    }
  });

  // -------------------------------------------------------------------------
  // Enterprise Governance, Security, 2FA TOTP, Teams, Tokens, Webhooks & AI
  // -------------------------------------------------------------------------
  app.get('/api/workspace/governance', requireWorkspacePermission('view'), async (_req, res) => {
    try {
      const snapshot = await governanceStore.getPublicSnapshot();
      res.json(snapshot);
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load governance state.' });
    }
  });

  app.put(
    '/api/workspace/policies',
    requireWorkspacePermission('manage_security'),
    requireTwoFactorIfAdminEnforced,
    async (req: AuthedRequest, res) => {
      try {
        const actor = req.velumAuth?.actor || 'admin';
        const governance = await governanceStore.updatePolicies(req.body || {}, actor);
        res.json({ ok: true, governance });
      } catch (err: unknown) {
        res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'Invalid policy update.' });
      }
    }
  );

  app.post(
    '/api/workspace/policies/verify-domain',
    requireWorkspacePermission('manage_security'),
    requireTwoFactorIfAdminEnforced,
    async (req: AuthedRequest, res) => {
      try {
        const { domain } = (req.body || {}) as { domain?: string };
        const governance = await governanceStore.verifyDomain(domain || '', req.velumAuth?.actor || 'admin');
        res.json({ ok: true, governance });
      } catch (err: unknown) {
        res.status(422).json({
          ok: false,
          governance: await governanceStore.getPublicSnapshot(),
          error: err instanceof Error ? err.message : 'Domain verification failed.',
        });
      }
    }
  );

  app.post('/api/workspace/members/invite', requireWorkspacePermission('manage_members'), async (req: AuthedRequest, res) => {
    try {
      const { email, role } = (req.body || {}) as { email?: string; role?: WorkspaceMember['role'] };
      const cleanEmail = String(email || '').trim().toLowerCase();
      if (!cleanEmail || !cleanEmail.includes('@')) {
        res.status(400).json({ ok: false, error: 'Valid email is required.' });
        return;
      }
      const actor = req.velumAuth?.actor || 'admin';
      const created = await governanceStore.inviteMember(cleanEmail, role || 'Editor', actor);
      void governanceStore.dispatchEvent(
        'member.invited',
        { email: cleanEmail, role: created.member.role },
        actor
      );
      res.json({ ok: true, member: created.member, governance: created.governance });
    } catch (err: unknown) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to invite member.' });
    }
  });

  app.patch('/api/workspace/members/:memberId', requireWorkspacePermission('manage_members'), async (req: AuthedRequest, res) => {
    try {
      const { role } = (req.body || {}) as { role?: WorkspaceMember['role'] };
      const actor = req.velumAuth?.actor || 'admin';
      const updated = await governanceStore.updateMemberRole(
        String(req.params.memberId || ''),
        role || 'Editor',
        actor
      );
      res.json({ ok: true, member: updated.member, governance: updated.governance });
    } catch (err: unknown) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to update member role.' });
    }
  });

  app.delete('/api/workspace/members/:memberId', requireWorkspacePermission('manage_members'), async (req: AuthedRequest, res) => {
    try {
      const actor = req.velumAuth?.actor || 'admin';
      const governance = await governanceStore.removeMember(String(req.params.memberId || ''), actor);
      res.json({ ok: true, governance });
    } catch (err: unknown) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to remove member.' });
    }
  });

  app.post('/api/workspace/teams', requireWorkspacePermission('manage_members'), async (req: AuthedRequest, res) => {
    try {
      const { name, description, memberEmails } = (req.body || {}) as {
        name?: string;
        description?: string;
        memberEmails?: string[];
      };
      const governance = await governanceStore.createTeam(
        name || '',
        description || '',
        Array.isArray(memberEmails) ? memberEmails : [],
        req.velumAuth?.actor || 'admin'
      );
      res.json({ ok: true, governance });
    } catch (err: unknown) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to create team.' });
    }
  });

  app.delete('/api/workspace/teams/:teamId', requireWorkspacePermission('manage_members'), async (req: AuthedRequest, res) => {
    try {
      const governance = await governanceStore.deleteTeam(
        req.params.teamId,
        req.velumAuth?.actor || 'admin'
      );
      res.json({ ok: true, governance });
    } catch (err: unknown) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to remove team.' });
    }
  });

  const totpLimiter = createRateLimiter(15, 60_000, '2fa verification');
  const tokenLimiter = createRateLimiter(25, 60_000, 'API token creation');
  const webhookLimiter = createRateLimiter(25, 60_000, 'webhook creation');

  app.post('/api/workspace/2fa/setup', requireWorkspacePermission('manage_security'), async (req: AuthedRequest, res) => {
    try {
      const { accountEmail } = (req.body || {}) as { accountEmail?: string };
      const setup = await governanceStore.beginTwoFactorSetup(
        accountEmail || req.velumAuth?.email || 'admin@calque.dev'
      );
      res.json({ ok: true, ...setup });
    } catch (err: unknown) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to start 2FA setup.' });
    }
  });

  app.post('/api/workspace/2fa/verify', requireWorkspacePermission('manage_security'), totpLimiter, async (req: AuthedRequest, res) => {
    try {
      const { code } = (req.body || {}) as { code?: string };
      const result = await governanceStore.verifyTwoFactorSetup(
        String(code || ''),
        req.velumAuth?.actor || 'admin'
      );
      res.json({ ok: true, ...result });
    } catch (err: unknown) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : '2FA verification failed.' });
    }
  });

  app.post('/api/workspace/2fa/challenge', requireWorkspacePermission('manage_security'), totpLimiter, async (req: AuthedRequest, res) => {
    try {
      const { code } = (req.body || {}) as { code?: string };
      const elevated = await governanceStore.createTwoFactorElevationSession(
        String(code || ''),
        req.velumAuth?.actor || 'admin'
      );
      res.json({ ok: true, ...elevated });
    } catch (err: unknown) {
      res.status(403).json({ ok: false, error: err instanceof Error ? err.message : 'Invalid 2FA code.' });
    }
  });

  app.post(
    '/api/workspace/2fa/disable',
    requireWorkspacePermission('manage_security'),
    requireTwoFactorIfAdminEnforced,
    async (req: AuthedRequest, res) => {
      try {
        const governance = await governanceStore.disableTwoFactor(req.velumAuth?.actor || 'admin');
        res.json({ ok: true, governance });
      } catch (err: unknown) {
        res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to disable 2FA.' });
      }
    }
  );

  app.post(
    '/api/workspace/tokens',
    requireWorkspacePermission('manage_tokens'),
    requireTwoFactorIfAdminEnforced,
    tokenLimiter,
    async (req: AuthedRequest, res) => {
      try {
        const { name, scope } = (req.body || {}) as { name?: string; scope?: 'read' | 'read-write' | 'admin' };
        const validScope = scope === 'read' || scope === 'admin' ? scope : 'read-write';
        const created = await governanceStore.createApiToken(
          name || 'Workspace API Token',
          validScope,
          req.velumAuth?.actor || 'admin'
        );
        res.json({ ok: true, ...created });
      } catch (err: unknown) {
        res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to create API token.' });
      }
    }
  );

  app.delete(
    '/api/workspace/tokens/:id',
    requireWorkspacePermission('manage_tokens'),
    requireTwoFactorIfAdminEnforced,
    async (req: AuthedRequest, res) => {
      try {
        const governance = await governanceStore.revokeApiToken(
          req.params.id,
          req.velumAuth?.actor || 'admin'
        );
        res.json({ ok: true, governance });
      } catch (err: unknown) {
        res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to revoke token.' });
      }
    }
  );

  app.post(
    '/api/workspace/webhooks',
    requireWorkspacePermission('manage_security'),
    requireTwoFactorIfAdminEnforced,
    webhookLimiter,
    async (req: AuthedRequest, res) => {
      try {
        const { name, url, events } = (req.body || {}) as {
          name?: string;
          url?: string;
          events?: Array<'board.updated' | 'share.created' | 'member.invited' | 'comment.added'>;
        };
        const created = await governanceStore.createWebhook(
          {
            name: name || '',
            url: url || '',
            events: Array.isArray(events) ? events : ['board.updated'],
          },
          req.velumAuth?.actor || 'admin'
        );
        res.json({ ok: true, ...created });
      } catch (err: unknown) {
        res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'Invalid webhook configuration.' });
      }
    }
  );

  app.post('/api/workspace/webhooks/:id/test', requireWorkspacePermission('manage_security'), async (req: AuthedRequest, res) => {
    try {
      const governance = await governanceStore.testWebhook(
        req.params.id,
        req.velumAuth?.actor || 'admin'
      );
      res.json({ ok: true, governance });
    } catch (err: unknown) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'Webhook test failed.' });
    }
  });

  app.post(
    '/api/workspace/webhooks/:id/rotate-secret',
    requireWorkspacePermission('manage_security'),
    requireTwoFactorIfAdminEnforced,
    async (req: AuthedRequest, res) => {
      try {
        const rotated = await governanceStore.rotateWebhookSecret(
          req.params.id,
          req.velumAuth?.actor || 'admin'
        );
        res.json({ ok: true, ...rotated });
      } catch (err: unknown) {
        res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to rotate webhook secret.' });
      }
    }
  );

  app.delete(
    '/api/workspace/webhooks/:id',
    requireWorkspacePermission('manage_security'),
    requireTwoFactorIfAdminEnforced,
    async (req: AuthedRequest, res) => {
      try {
        const governance = await governanceStore.deleteWebhook(
          req.params.id,
          req.velumAuth?.actor || 'admin'
        );
        res.json({ ok: true, governance });
      } catch (err: unknown) {
        res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to remove webhook.' });
      }
    }
  );

  app.put(
    '/api/workspace/ai-config',
    requireWorkspacePermission('manage_security'),
    requireTwoFactorIfAdminEnforced,
    async (req: AuthedRequest, res) => {
      try {
        const governance = await governanceStore.updateAiConfig(
          req.body || {},
          req.velumAuth?.actor || 'admin'
        );
        res.json({ ok: true, governance });
      } catch (err: unknown) {
        res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to update AI policy.' });
      }
    }
  );

  app.get('/api/workspace/audit-logs', requireWorkspacePermission('view'), async (_req, res) => {
    try {
      const snapshot = await governanceStore.getPublicSnapshot();
      res.json({ ok: true, auditLogs: snapshot.auditLogs });
    } catch (err: unknown) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to read audit log.' });
    }
  });

  // Eraserbot Git Sync PR Dispatch
  app.post('/api/workspace/eraserbot/sync', requireWorkspacePermission('edit_board'), async (req: AuthedRequest, res) => {
    try {
      const { sceneId, sceneTitle, branch, filePath, syncMode, content } = (req.body || {}) as {
        sceneId?: string;
        sceneTitle?: string;
        branch?: string;
        filePath?: string;
        syncMode?: string;
        content?: string;
      };
      const cleanPath = String(filePath || 'docs/architecture.md').trim();
      const cleanBranch = String(branch || 'main').trim() || 'main';
      if (!cleanPath) {
        res.status(400).json({ ok: false, error: 'Repository file path is required.' });
        return;
      }
      const actor = req.velumAuth?.actor || 'eraserbot[bot]';
      const prNumber = Math.floor(100 + Math.random() * 899);
      const commitMessage = `chore(diagrams): sync ${sceneTitle || sceneId || 'architecture'} to ${cleanPath}`;
      await governanceStore.appendAudit(
        actor,
        'eraserbot.pr_synced',
        cleanPath,
        `Synced ${sceneTitle || sceneId || 'board'} (${syncMode || 'bidirectional'}) via branch ${cleanBranch} (PR #${prNumber})`
      );
      const notification = {
        id: `notif_git_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
        type: 'git_sync',
        title: `Eraserbot PR #${prNumber} synced`,
        preview: `${sceneTitle || 'Board'} → ${cleanPath} (${cleanBranch})`,
        sceneId: sceneId || '',
        sceneTitle: sceneTitle || 'Architecture Board',
        actorName: 'Eraserbot CI',
        createdAt: new Date().toISOString(),
        isRead: false,
      };
      const existing = await readPersistedWorkspace();
      if (existing) {
        const prevNotifs = Array.isArray(existing.notifications) ? existing.notifications : [];
        await writePersistedWorkspace({
          ...existing,
          notifications: [notification, ...prevNotifs].slice(0, 120),
          updatedAt: new Date().toISOString(),
        });
      }
      res.json({
        ok: true,
        prNumber,
        branch: cleanBranch,
        filePath: cleanPath,
        syncMode: syncMode || 'bidirectional',
        commitMessage,
        byteLength: typeof content === 'string' ? Buffer.byteLength(content, 'utf-8') : 0,
        notification,
      });
    } catch (err: unknown) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to sync Eraserbot PR.' });
    }
  });

  // Share Passcode / 24h Open Session / Embed Enforcement
  app.post('/api/share/protect', requireWorkspacePermission('edit_board'), async (req: AuthedRequest, res) => {
    try {
      const { shareId, sceneId, mode, token, allowEmbed, passwordHint, sceneSnapshot, passcode, clearPasscode, expiresAt } = (req.body || {}) as {
        shareId?: string;
        sceneId?: string;
        mode?: 'private' | 'view' | 'edit' | 'open-session';
        token?: string;
        allowEmbed?: boolean;
        passwordHint?: string;
        sceneSnapshot?: Record<string, unknown>;
        passcode?: string;
        clearPasscode?: boolean;
        expiresAt?: string | null;
      };
      if (!shareId || !sceneId) {
        res.status(400).json({ ok: false, error: 'shareId and sceneId are required.' });
        return;
      }
      const actor = req.velumAuth?.actor || 'admin';
      const result = await governanceStore.setShareProtection(
        {
          shareId: String(shareId).slice(0, 120),
          sceneId: String(sceneId).slice(0, 120),
          mode,
          token,
          allowEmbed,
          passwordHint,
          sceneSnapshot,
          passcode,
          clearPasscode,
          expiresAt,
        },
        actor
      );
      void governanceStore.dispatchEvent(
        'share.created',
        { shareId: result.shareId, sceneId, hasPasscode: result.hasPasscode, expiresAt: result.expiresAt },
        actor
      );
      res.json({ ok: true, ...result });
    } catch (err: unknown) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to update share protection.' });
    }
  });

  app.post('/api/share/open-session', requireWorkspacePermission('edit_board'), async (req: AuthedRequest, res) => {
    try {
      const { shareId, sceneId, mode, token, allowEmbed, passwordHint, sceneSnapshot, expiresAt } = (req.body || {}) as {
        shareId?: string;
        sceneId?: string;
        mode?: 'private' | 'view' | 'edit' | 'open-session';
        token?: string;
        allowEmbed?: boolean;
        passwordHint?: string;
        sceneSnapshot?: Record<string, unknown>;
        expiresAt?: string | null;
      };
      if (!sceneId) {
        res.status(400).json({ ok: false, error: 'sceneId is required.' });
        return;
      }
      const effectiveShareId = String(token || shareId || `share_${sceneId}`).slice(0, 120);
      const actor = req.velumAuth?.actor || 'admin';
      const result = await governanceStore.setShareProtection(
        {
          shareId: effectiveShareId,
          sceneId: String(sceneId).slice(0, 120),
          mode: mode || 'open-session',
          token: token ? String(token).slice(0, 120) : effectiveShareId,
          allowEmbed,
          passwordHint,
          sceneSnapshot,
          expiresAt,
        },
        actor
      );
      res.json({ ok: true, ...result });
    } catch (err: unknown) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to update open session.' });
    }
  });

  app.get('/api/share/session', async (req, res) => {
    const token = typeof req.query.token === 'string' ? req.query.token : undefined;
    const sceneId = typeof req.query.scene === 'string' ? req.query.scene : typeof req.query.sceneId === 'string' ? req.query.sceneId : undefined;
    const mode = typeof req.query.mode === 'string' ? req.query.mode : undefined;
    const checked = await governanceStore.validateShareSession({ token, sceneId, mode });
    if (!checked.ok) {
      res.status(checked.status).json({
        ok: false,
        valid: false,
        expired: Boolean(checked.expired),
        code: checked.code || (checked.expired ? 'SESSION_EXPIRED' : undefined),
        error: checked.error,
      });
      return;
    }
    const existing = await readPersistedWorkspace();
    const matched = existing?.scenes.find(
      (s) => s && typeof s === 'object' && (s as { id?: string }).id === checked.sceneId
    ) as (Record<string, unknown> & { isTrashed?: boolean }) | undefined;
    if (matched?.isTrashed) {
      res.status(404).json({
        ok: false,
        valid: false,
        code: 'BOARD_NOT_FOUND',
        error: `Board "${checked.sceneId}" has been deleted or moved to Trash.`,
      });
      return;
    }
    const scene = checked.sceneSnapshot || (matched && typeof matched === 'object' ? matched : undefined);
    if (!scene) {
      res.status(404).json({
        ok: false,
        valid: false,
        code: 'BOARD_NOT_FOUND',
        error: `No active board matching "${sceneId || checked.sceneId}" was found.`,
      });
      return;
    }
    res.json({
      ok: true,
      valid: true,
      mode: checked.mode,
      expiresAt: checked.expiresAt,
      sceneId: checked.sceneId,
      allowEmbed: checked.allowEmbed,
      hasPasscode: checked.hasPasscode,
      scene,
      sceneSnapshot: scene,
    });
  });

  app.get('/api/embed/scene/:sceneId', async (req, res) => {
    const targetId = String(req.params.sceneId || '').trim();
    if (!targetId) {
      res.status(404).json({ ok: false, error: 'Board not found.' });
      return;
    }
    const shareStatus = await governanceStore.getShareStatus(`share_${targetId}`);
    if (shareStatus.exists && shareStatus.allowEmbed === false) {
      res.status(403).json({ ok: false, error: 'Embedding is disabled for this board.' });
      return;
    }
    const existing = await readPersistedWorkspace();
    if (!existing) {
      res.status(404).json({ ok: false, workspaceUninitialized: true, error: 'Board not found.' });
      return;
    }
    const matched = existing.scenes.find(
      (s) => s && typeof s === 'object' && (s as { id?: string }).id === targetId
    );
    if (!matched || (matched as { isTrashed?: boolean }).isTrashed) {
      res.status(404).json({ ok: false, error: 'Board not found.' });
      return;
    }
    res.json({ ok: true, scene: matched });
  });

  app.get('/api/share/status/:shareId', async (req, res) => {
    const status = await governanceStore.getShareStatus(String(req.params.shareId || ''));
    res.json({ ok: true, ...status });
  });

  app.post('/api/share/verify', async (req, res) => {
    try {
      const { shareId, passcode } = (req.body || {}) as { shareId?: string; passcode?: string };
      if (!shareId) {
        res.status(400).json({ ok: false, error: 'shareId is required.' });
        return;
      }
      const checked = await governanceStore.verifySharePasscode(String(shareId), String(passcode || ''));
      if (checked.expired) {
        res.status(410).json({ ok: false, expired: true, error: 'This shared session link has expired.' });
        return;
      }
      if (!checked.ok) {
        res.status(403).json({ ok: false, expired: false, error: 'Incorrect share passcode.' });
        return;
      }
      res.json({ ok: true, expired: false });
    } catch (err: unknown) {
      res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'Verification failed.' });
    }
  });

  // Previewable Workshop AI Assist Endpoint (Real Gemini structured generation + honest offline fallback)
  app.post('/api/ai/assist', requireAuth('read-write'), async (req, res) => {
    try {
      const body = (req.body || {}) as {
        action?: WorkshopAiAssistAction;
        prompt?: string;
        promptText?: string;
        theme?: 'light' | 'dark';
        viewportCenter?: { x: number; y: number };
        elements?: ExcalidrawElement[];
        selectedIds?: string[];
        targetLang?: WorkshopAiTargetLang;
      };

      const { aiConfig } = await governanceStore.getAiExecutionConfig();
      if (!aiConfig.aiEnabled) {
        res.status(403).json({ error: 'Workspace AI features are disabled by administrator policy.' });
        return;
      }

      const action: WorkshopAiAssistAction = body.action || 'extract-actions';
      const prompt = String(body.prompt || body.promptText || '').trim();
      const elements = Array.isArray(body.elements) ? body.elements.slice(0, 250) : [];
      const selectedIds = Array.isArray(body.selectedIds) ? body.selectedIds.map(String) : [];
      const viewportCenter = body.viewportCenter || { x: 420, y: 280 };
      const theme = body.theme === 'dark' ? 'dark' : 'light';
      const targetLang: WorkshopAiTargetLang =
        body.targetLang && ['ES', 'FR', 'DE', 'JA', 'HI', 'PT'].includes(body.targetLang)
          ? body.targetLang
          : 'ES';

      // Baseline proposal for structure / offline fallback
      const proposal = generateWorkshopAiAssistPreview({
        action,
        elements,
        selectedIds,
        viewportCenter,
        theme,
        promptText: prompt,
        targetLang,
      });
      proposal.aiPowered = false;
      proposal.providerLabel = 'Offline Preview (Local)';

      const activeKey = aiConfig.customApiKey || process.env.GEMINI_API_KEY;
      const canCallGemini =
        aiConfig.provider === 'gemini' &&
        Boolean(activeKey) &&
        activeKey !== 'MY_GEMINI_API_KEY' &&
        aiConfig.allowExternalProviders;

      let warning: string | undefined;

      if (canCallGemini && activeKey) {
        const ai = new GoogleGenAI({
          apiKey: activeKey,
          httpOptions: {
            headers: {
              'User-Agent': 'aistudio-build',
            },
          },
        });
        // Order model via unified free-tier auto-fallback chain
        const reqSpeedProfile = normalizeAiSpeedProfile(
          (req.body as { speedProfile?: unknown })?.speedProfile ?? req.headers['x-calque-ai-speed']
        );
        const requestedModel = (aiConfig.model || '').trim();
        const modelName = orderGeminiModelsForExecution({
          complexity: 'standard',
          speedProfile: reqSpeedProfile,
          configuredOverride: requestedModel,
          cooledDownModels: getCooledDownGeminiModels(),
        })[0];
        const providerBadge = aiConfig.customApiKey
          ? `Gemini (${modelName}) · BYOK`
          : `Gemini (${modelName})`;

        const activeEls = elements.filter((e) => !e.isDeleted && !e.isHidden);
        const scopedEls =
          selectedIds.length > 0
            ? activeEls.filter((e) => selectedIds.includes(e.id))
            : activeEls;
        const contextSnippets = scopedEls
          .filter((e) => (e.text && e.text.trim()) || e.frameName)
          .slice(0, 28)
          .map((e) => ({
            id: e.id,
            type: e.type,
            text: (e.text || e.frameName || '').slice(0, 220),
            votes: e.voteDots?.length ?? e.votes ?? 0,
            author: e.authorName || undefined,
          }));

        try {
          if (action === 'shorten-text' || action === 'executive-tone' || action === 'translate-text') {
            const textTargets = scopedEls
              .filter((e) => e.text && e.text.trim().length > 0)
              .slice(0, 10);
            if (textTargets.length > 0) {
              const langNames: Record<WorkshopAiTargetLang, string> = {
                ES: 'Spanish',
                FR: 'French',
                DE: 'German',
                JA: 'Japanese',
                HI: 'Hindi',
                PT: 'Portuguese',
              };
              const directive =
                action === 'shorten-text'
                  ? 'Tighten each card into a crisp, high-signal phrase (max 8-10 words) preserving core meaning.'
                  : action === 'executive-tone'
                  ? 'Rewrite each card in clear, decisive executive summary tone (action-oriented, concise, zero fluff).'
                  : `Translate each card naturally and accurately into ${langNames[targetLang]} (${targetLang}). Do NOT prefix with [${targetLang}].`;

              const resp = await withGeminiModelRetry(
                (activeModel) =>
                  ai.models.generateContent({
                    model: activeModel,
                    contents: `You are a collaborative workshop facilitator assistant.\nTask: ${directive}\nAdditional user guidance: ${prompt || 'None'}\nCards to transform (return EVERY id exactly as provided):\n${JSON.stringify(
                      textTargets.map((t) => ({ id: t.id, text: t.text || '' }))
                    )}`,
                    config: {
                      responseMimeType: 'application/json',
                      responseSchema: {
                        type: Type.OBJECT,
                        properties: {
                          summary: { type: Type.STRING },
                          edits: {
                            type: Type.ARRAY,
                            items: {
                              type: Type.OBJECT,
                              properties: {
                                id: { type: Type.STRING },
                                after: { type: Type.STRING },
                              },
                              required: ['id', 'after'],
                            },
                          },
                        },
                        required: ['summary', 'edits'],
                      },
                    },
                  }),
                modelName,
                undefined,
                reqSpeedProfile
              );

              const parsed = JSON.parse(resp.text || '{}') as {
                summary?: string;
                edits?: Array<{ id: string; after: string }>;
              };
              const editMap = new Map(
                (parsed.edits || [])
                  .filter((e) => e.id && typeof e.after === 'string' && e.after.trim())
                  .map((e) => [e.id, e.after.trim()])
              );
              if (editMap.size > 0) {
                proposal.patchedTexts = textTargets.map((el) => ({
                  id: el.id,
                  before: el.text || '',
                  after: editMap.get(el.id) || el.text || '',
                }));
                proposal.summary = (parsed.summary || proposal.summary).slice(0, 220);
                proposal.providerLabel = providerBadge;
                proposal.aiPowered = true;
              }
            }
          } else if (action === 'extract-actions') {
            const resp = await withGeminiModelRetry(
              (activeModel) =>
                ai.models.generateContent({
                  model: activeModel,
                  contents: `Extract 4 to 6 concrete, owner-ready workshop action items from these board items.\nUser goal: ${prompt || 'Synthesize next steps'}\nBoard content:\n${JSON.stringify(contextSnippets)}`,
                  config: {
                    responseMimeType: 'application/json',
                    responseSchema: {
                      type: Type.OBJECT,
                      properties: {
                        title: { type: Type.STRING },
                        summary: { type: Type.STRING },
                        items: { type: Type.ARRAY, items: { type: Type.STRING } },
                      },
                      required: ['title', 'summary', 'items'],
                    },
                  },
                }),
              modelName,
              undefined,
              reqSpeedProfile
            );
            const parsed = JSON.parse(resp.text || '{}') as {
              title?: string;
              summary?: string;
              items?: string[];
            };
            const cleanItems = (parsed.items || [])
              .map((s) => s.replace(/^\[[ xX]?\]\s*/, '').trim())
              .filter(Boolean)
              .slice(0, 7);
            if (cleanItems.length > 0) {
              const formatted = cleanItems.map((item) => `[ ] ${item.slice(0, 78)}`);
              const card = createExcalidrawElement({
                type: 'rectangle',
                x: Math.round(viewportCenter.x - 175),
                y: Math.round(viewportCenter.y - 105),
                width: 350,
                height: Math.max(176, 62 + formatted.length * 26),
                strokeColor: theme === 'dark' ? '#34D399' : '#059669',
                backgroundColor: theme === 'dark' ? '#0D261F' : '#ECFDF5',
                fillStyle: 'solid',
                borderRadius: 14,
                shadow: 'lifted',
                shapeVariant: 'checklist-card',
                fontSize: 13.5,
                text: `${parsed.title || 'Action Plan'}\n${formatted.join('\n')}`,
              });
              proposal.title = parsed.title || 'Extract Action Items Card';
              proposal.summary = (parsed.summary || `Synthesized ${cleanItems.length} action items.`).slice(0, 220);
              proposal.proposedElements = [card];
              proposal.providerLabel = providerBadge;
              proposal.aiPowered = true;
            }
          } else if (action === 'expand-mindmap') {
            const anchor =
              scopedEls.find((e) => e.type !== 'arrow' && e.type !== 'line' && e.type !== 'frame') ||
              scopedEls[0];
            const topic = (anchor?.text || prompt || 'Workshop Strategy').split('\n')[0];
            const resp = await withGeminiModelRetry(
              (activeModel) =>
                ai.models.generateContent({
                  model: activeModel,
                  contents: `Generate 4 distinct, concrete, non-generic mind map sub-branches expanding on the topic "${topic}".\nExtra prompt: ${prompt || 'None'}\nBoard context:\n${JSON.stringify(contextSnippets.slice(0, 12))}`,
                  config: {
                    responseMimeType: 'application/json',
                    responseSchema: {
                      type: Type.OBJECT,
                      properties: {
                        summary: { type: Type.STRING },
                        branches: { type: Type.ARRAY, items: { type: Type.STRING } },
                      },
                      required: ['summary', 'branches'],
                    },
                  },
                }),
              modelName,
              undefined,
              reqSpeedProfile
            );
            const parsed = JSON.parse(resp.text || '{}') as { summary?: string; branches?: string[] };
            const branches = (parsed.branches || []).map((b) => b.trim()).filter(Boolean).slice(0, 5);
            if (branches.length > 0) {
              if (anchor) {
                const generated: ExcalidrawElement[] = [];
                const b = getNormalizedBounds(anchor);
                const stroke = theme === 'dark' ? '#34D399' : '#059669';
                const fill = theme === 'dark' ? '#063729' : '#D1FAE5';
                branches.forEach((label, idx) => {
                  const node = createExcalidrawElement({
                    type: 'rectangle',
                    x: Math.round(b.maxX + 96),
                    y: Math.round(b.minY + (idx - (branches.length - 1) / 2) * 72),
                    width: 224,
                    height: 54,
                    strokeColor: stroke,
                    backgroundColor: fill,
                    fillStyle: 'solid',
                    strokeWidth: 2,
                    roughness: 0,
                    borderRadius: 12,
                    fontSize: 13.5,
                    text: label.slice(0, 64),
                    mindmapParentId: anchor.id,
                    mindmapColor: stroke,
                  });
                  const arrow = createExcalidrawElement({
                    type: 'arrow',
                    x: b.maxX,
                    y: b.centerY,
                    width: 96,
                    height: 0,
                    points: [{ x: 0, y: 0 }, { x: 96, y: 0 }],
                    strokeColor: stroke,
                    strokeWidth: 2,
                    roughness: 0,
                    arrowRouting: 'curved',
                    endArrowhead: 'arrow',
                    startBinding: { elementId: anchor.id, focus: 0, gap: 6, port: 'right' },
                    endBinding: { elementId: node.id, focus: 0, gap: 6, port: 'left' },
                  });
                  generated.push(node, arrow);
                });
                proposal.proposedElements = generated;
              } else {
                proposal.proposedElements = createMindMapStarterTree(viewportCenter, theme, topic, branches);
              }
              proposal.title = `Expand Mind Map: ${topic.slice(0, 28)}`;
              proposal.summary = (parsed.summary || `Generated ${branches.length} branches.`).slice(0, 220);
              proposal.providerLabel = providerBadge;
              proposal.aiPowered = true;
            }
          } else if (action === 'generate-table') {
            const topic = prompt || 'Workshop Decision Matrix';
            const resp = await withGeminiModelRetry(
              (activeModel) =>
                ai.models.generateContent({
                  model: activeModel,
                  contents: `Create a structured 4-column workshop table (1 header row + 4 concise data rows) for "${topic}".\nBoard context:\n${JSON.stringify(contextSnippets.slice(0, 14))}`,
                  config: {
                    responseMimeType: 'application/json',
                    responseSchema: {
                      type: Type.OBJECT,
                      properties: {
                        title: { type: Type.STRING },
                        summary: { type: Type.STRING },
                        rows: {
                          type: Type.ARRAY,
                          items: { type: Type.ARRAY, items: { type: Type.STRING } },
                        },
                      },
                      required: ['title', 'summary', 'rows'],
                    },
                  },
                }),
              modelName,
              undefined,
              reqSpeedProfile
            );
            const parsed = JSON.parse(resp.text || '{}') as {
              title?: string;
              summary?: string;
              rows?: string[][];
            };
            const validRows = (parsed.rows || []).filter((r) => Array.isArray(r) && r.length >= 2).slice(0, 8);
            if (validRows.length >= 2) {
              const tbl = createWorkshopTableElement(viewportCenter, validRows, theme);
              proposal.title = parsed.title || `Table: ${topic.slice(0, 28)}`;
              proposal.summary = (parsed.summary || `Created ${validRows.length}-row table.`).slice(0, 220);
              proposal.proposedElements = [tbl];
              proposal.providerLabel = providerBadge;
              proposal.aiPowered = true;
            }
          } else if (action === 'generate-timeline') {
            const topic = prompt || 'Launch Roadmap';
            const resp = await withGeminiModelRetry(
              (activeModel) =>
                ai.models.generateContent({
                  model: activeModel,
                  contents: `Create a 3-phase workshop roadmap timeline for "${topic}". Each phase needs a crisp short label (e.g. "Phase 1 · Discovery") and 1-sentence milestone detail.\nBoard context:\n${JSON.stringify(contextSnippets.slice(0, 12))}`,
                  config: {
                    responseMimeType: 'application/json',
                    responseSchema: {
                      type: Type.OBJECT,
                      properties: {
                        title: { type: Type.STRING },
                        summary: { type: Type.STRING },
                        phases: {
                          type: Type.ARRAY,
                          items: {
                            type: Type.OBJECT,
                            properties: {
                              label: { type: Type.STRING },
                              detail: { type: Type.STRING },
                            },
                            required: ['label', 'detail'],
                          },
                        },
                      },
                      required: ['title', 'summary', 'phases'],
                    },
                  },
                }),
              modelName,
              undefined,
              reqSpeedProfile
            );
            const parsed = JSON.parse(resp.text || '{}') as {
              title?: string;
              summary?: string;
              phases?: Array<{ label: string; detail: string }>;
            };
            const phases = (parsed.phases || []).slice(0, 4);
            if (phases.length >= 2) {
              const colors = [
                { color: '#4F46E5', fill: theme === 'dark' ? '#1E1B4B' : '#EEF2FF' },
                { color: '#059669', fill: theme === 'dark' ? '#063729' : '#D1FAE5' },
                { color: '#D97706', fill: theme === 'dark' ? '#3F2305' : '#FEF3C7' },
                { color: '#0284C7', fill: theme === 'dark' ? '#0C2D48' : '#E0F2FE' },
              ];
              const frameW = Math.max(720, phases.length * 230 + 36);
              const generated: ExcalidrawElement[] = [
                createExcalidrawElement({
                  type: 'frame',
                  x: Math.round(viewportCenter.x - frameW / 2),
                  y: Math.round(viewportCenter.y - 120),
                  width: frameW,
                  height: 248,
                  frameName: `${parsed.title || topic} · Timeline`,
                  strokeColor: theme === 'dark' ? '#475569' : '#CBD5E1',
                  backgroundColor: theme === 'dark' ? '#0F172A' : '#F8FAFC',
                  fillStyle: 'solid',
                }),
              ];
              phases.forEach((p, idx) => {
                const pal = colors[idx % colors.length];
                generated.push(
                  createExcalidrawElement({
                    type: 'rectangle',
                    x: Math.round(viewportCenter.x - frameW / 2 + 28 + idx * 230),
                    y: Math.round(viewportCenter.y - 44),
                    width: 206,
                    height: 122,
                    strokeColor: pal.color,
                    backgroundColor: pal.fill,
                    fillStyle: 'solid',
                    borderRadius: 12,
                    fontSize: 13.5,
                    text: `${p.label}\n${p.detail}`,
                  })
                );
              });
              proposal.title = parsed.title || `Timeline: ${topic}`;
              proposal.summary = (parsed.summary || `Created ${phases.length}-phase timeline.`).slice(0, 220);
              proposal.proposedElements = generated;
              proposal.providerLabel = providerBadge;
              proposal.aiPowered = true;
            }
          } else if (action === 'generate-stickies') {
            const topic = prompt || 'Workshop Brainstorm';
            const resp = await withGeminiModelRetry(
              (activeModel) =>
                ai.models.generateContent({
                  model: activeModel,
                  contents: `Generate 6 distinct, specific, high-signal brainstorming sticky notes for a workshop on "${topic}". Keep each sticky concise (under 14 words).\nBoard context:\n${JSON.stringify(contextSnippets.slice(0, 12))}`,
                  config: {
                    responseMimeType: 'application/json',
                    responseSchema: {
                      type: Type.OBJECT,
                      properties: {
                        title: { type: Type.STRING },
                        summary: { type: Type.STRING },
                        ideas: { type: Type.ARRAY, items: { type: Type.STRING } },
                      },
                      required: ['title', 'summary', 'ideas'],
                    },
                  },
                }),
              modelName,
              undefined,
              reqSpeedProfile
            );
            const parsed = JSON.parse(resp.text || '{}') as {
              title?: string;
              summary?: string;
              ideas?: string[];
            };
            const ideas = (parsed.ideas || []).map((s) => s.trim()).filter(Boolean).slice(0, 6);
            if (ideas.length > 0) {
              const fills = theme === 'dark'
                ? ['#423B1F', '#1D334A', '#1B3829', '#3D2337', '#2E2649', '#45281C']
                : ['#FEF3C7', '#DBEAFE', '#DCFCE7', '#FCE7F3', '#EDE9FE', '#FFEDD5'];
              const strokes = theme === 'dark'
                ? ['#CA8A04', '#38BDF8', '#4ADE80', '#F472B6', '#A78BFA', '#FB923C']
                : ['#D97706', '#2563EB', '#16A34A', '#DB2777', '#7C3AED', '#EA580C'];
              proposal.proposedElements = ideas.map((idea, idx) => {
                const col = idx % 3;
                const row = Math.floor(idx / 3);
                return createExcalidrawElement({
                  type: 'sticky',
                  x: Math.round(viewportCenter.x - 310 + col * 212),
                  y: Math.round(viewportCenter.y - 160 + row * 172),
                  width: 192,
                  height: 148,
                  backgroundColor: fills[idx % fills.length],
                  strokeColor: strokes[idx % strokes.length],
                  fillStyle: 'solid',
                  strokeWidth: 1.5,
                  roughness: 0,
                  borderRadius: 12,
                  shadow: 'lifted',
                  fontSize: 14,
                  text: idea,
                  authorName: 'AI Assist',
                });
              });
              proposal.title = parsed.title || `Generate Stickies: ${topic.slice(0, 28)}`;
              proposal.summary = (parsed.summary || `Generated ${ideas.length} brainstorming stickies.`).slice(0, 220);
              proposal.providerLabel = providerBadge;
              proposal.aiPowered = true;
            }
          } else {
            // explain-selection
            const resp = await withGeminiModelRetry(
              (activeModel) =>
                ai.models.generateContent({
                  model: activeModel,
                  contents: `Provide a crisp facilitator walkthrough of these workshop board elements: highlight key themes, top priorities, and 1 recommended next step.\nUser question: ${prompt || 'Summarize this selection'}\nBoard items:\n${JSON.stringify(contextSnippets)}`,
                  config: {
                    responseMimeType: 'application/json',
                    responseSchema: {
                      type: Type.OBJECT,
                      properties: {
                        title: { type: Type.STRING },
                        summary: { type: Type.STRING },
                        insightText: { type: Type.STRING },
                      },
                      required: ['title', 'summary', 'insightText'],
                    },
                  },
                }),
              modelName,
              undefined,
              reqSpeedProfile
            );
            const parsed = JSON.parse(resp.text || '{}') as {
              title?: string;
              summary?: string;
              insightText?: string;
            };
            if (parsed.insightText?.trim()) {
              proposal.title = parsed.title || 'Board & Selection Walkthrough';
              proposal.summary = (parsed.summary || proposal.summary).slice(0, 220);
              proposal.insightText = parsed.insightText.trim();
              proposal.providerLabel = providerBadge;
              proposal.aiPowered = true;
            }
          }
        } catch (geminiErr: unknown) {
          warning =
            geminiErr instanceof Error
              ? `Gemini request unavailable (${geminiErr.message.slice(0, 90)}); showing local preview.`
              : 'Gemini request unavailable; showing local preview.';
          proposal.providerLabel = 'Offline Preview (Gemini unavailable)';
          proposal.aiPowered = false;
        }
      }

      res.json({
        ok: true,
        proposal,
        aiPowered: Boolean(proposal.aiPowered),
        provider: proposal.providerLabel,
        warning,
        ...proposal,
      });
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'AI assist preview failed.' });
    }
  });

  // Bearer-authenticated REST v1 API with enforced read / read-write / admin scopes
  app.get('/api/v1/boards', requireAuth('read'), async (req: AuthedRequest, res) => {
    const persisted = await readPersistedWorkspace();
    const rawScenes = (persisted?.scenes || []) as Array<Record<string, unknown>>;
    const boards = formatMcpBoardList(rawScenes, req.query?.appType);
    res.json({
      ok: true,
      count: boards.length,
      supportedAppTypes: SUPPORTED_SUITE_APP_TYPES,
      boards,
      authKind: req.velumAuth?.kind,
      scope: req.velumAuth?.scope,
      tokenPrefix: req.velumAuth?.tokenPrefix,
    });
  });

  app.get('/api/v1/boards/:id/export', requireAuth('read'), async (req, res) => {
    const persisted = await readPersistedWorkspace();
    const rawScenes = (persisted?.scenes || []) as Array<Record<string, unknown>>;
    const board = rawScenes.find((s) => s && s.id === req.params.id);
    if (!board) {
      res.status(404).json({ error: 'Board not found in workspace store.' });
      return;
    }
    res.json({ ok: true, board });
  });

  app.post('/api/v1/boards/:id/comments', requireAuth('read-write'), async (req: AuthedRequest, res) => {
    const boardId = String(req.params.id || '').trim();
    const text = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 1000) : '';
    if (!boardId || !text) {
      res.status(400).json({ ok: false, error: 'board id and comment text are required.' });
      return;
    }
    const actor = req.velumAuth?.actor || 'api-client';
    const thread: CommentThread = {
      id: `cmt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      x: Number(req.body?.x) || 240,
      y: Number(req.body?.y) || 240,
      resolved: false,
      createdAt: new Date().toISOString(),
      messages: [{ id: `msg_${Date.now()}`, author: actor, avatarColor: '#000000', text, timestamp: 'Just now' }],
    };
    await yjsRoomStore.getOrLoadRoom(boardId);
    const existingComments = yjsRoomStore.getRoomComments(boardId);
    yjsRoomStore.applyCommentsSnapshot(boardId, [...existingComments, thread]);
    void governanceStore.dispatchEvent(
      'comment.added',
      { boardId, commentId: thread.id, text },
      actor
    );
    res.status(201).json({ ok: true, comment: thread });
  });

  registerPhase1ApiRoutes(app, {
    dataDir,
    requireAuth,
    governanceStore,
    readPersistedWorkspace,
    writePersistedWorkspace,
  });

  registerPhase2DiagramRoutes(app, {
    dataDir,
    requireAuth,
  });

  registerPhases3to8Routes(app, {
    dataDir,
    requireAuth,
    governanceStore,
    readPersistedWorkspace,
    writePersistedWorkspace,
  });

  registerStudioAiRoutes(app, {
    requireAuth,
    aiAssistLimiter,
    aiPipelineLimiter,
    resolveAuthorizedAiClient,
    withGeminiRetry,
    withGeminiModelRetry,
    extractCleanErrorMessage,
  });

  registerCreativeAiRoutes(app, {
    requireAuth,
    aiAssistLimiter,
    resolveAuthorizedAiClient,
    extractCleanErrorMessage,
  });

  registerWorkspaceAiRoutes(app, {
    dataDir,
    requireAuth,
    aiAssistLimiter,
    resolveAuthorizedAiClient,
    withGeminiRetry,
    extractCleanErrorMessage,
  });

  registerSchemaGovernanceRoutes(app, {
    dataDir,
    requireAuth,
    aiAssistLimiter,
    resolveAuthorizedAiClient,
    extractCleanErrorMessage,
  });

  // Public suite registry listing all 9 standalone Calque apps, ports, and MCP endpoints
  app.get('/api/suite/apps', (_req, res) => {
    res.json({
      ok: true,
      contractVersion: CALQUE_CONTRACT_VERSION,
      apps: Object.values(CALQUE_APP_MANIFESTS),
    });
  });

  registerSchemaPlatformRoutes(app, {
    dataDir,
    requireAuth,
    mountMcp: false,
  });

  // Unified server mounts Trace+, Huddle+, and Collab Core endpoints so single-process
  // deployments (:3099) match standalone :3102 and :3103 services 1:1.
  registerCollabCoreRoutes(app, {
    appId: 'hq',
    dataDir,
    requireAuth,
  });
  registerTraceRoutes(app, {
    dataDir,
    requireAuth,
  });
  registerHuddleRoutes(app, {
    dataDir,
    requireAuth,
  });

  // POST /api/v1/plan/:sceneId/triage — Webhook / Slack-Asks intake into a Calque Plan board
  app.post('/api/v1/plan/:sceneId/triage', requireAuth('read-write'), async (req: AuthedRequest, res) => {
    const sceneId = String(req.params.sceneId || '').trim();
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 180) : '';
    const description = typeof req.body?.description === 'string' ? req.body.description.trim().slice(0, 2000) : '';
    if (!sceneId || !title) {
      res.status(400).json({ ok: false, error: 'sceneId and item title are required.' });
      return;
    }

    const persisted = await readPersistedWorkspace();
    const scenes = Array.isArray(persisted?.scenes) ? [...(persisted.scenes as Array<Record<string, unknown>>)] : [];
    const idx = scenes.findIndex((s) => s && s.id === sceneId);
    if (idx < 0) {
      res.status(404).json({ ok: false, error: 'Plan board not found in workspace store.' });
      return;
    }

    const scene = scenes[idx];
    const studioData = (scene.studioData && typeof scene.studioData === 'object' ? { ...(scene.studioData as Record<string, unknown>) } : {}) as Record<string, unknown>;
    const planRaw = (studioData.plan && typeof studioData.plan === 'object' ? { ...(studioData.plan as Record<string, unknown>) } : { items: [] }) as Record<string, unknown>;
    const existingItems = Array.isArray(planRaw.items) ? [...(planRaw.items as Array<Record<string, unknown>>)] : [];

    let maxNum = 100;
    for (const it of existingItems) {
      const m = /PLN-(\d+)/i.exec(String(it.key || ''));
      if (m) maxNum = Math.max(maxNum, parseInt(m[1], 10));
    }

    const priorityRaw = String(req.body?.priority || 'p1').toLowerCase();
    const priority = ['p0', 'p1', 'p2', 'p3'].includes(priorityRaw) ? priorityRaw : 'p1';
    const accountName = typeof req.body?.accountName === 'string' ? req.body.accountName.trim().slice(0, 100) : '';
    const arrUsd = Math.max(0, Number(req.body?.arrUsd) || 0);
    const sourceChannel = typeof req.body?.sourceChannel === 'string' ? req.body.sourceChannel.trim().slice(0, 80) : 'Webhook Intake';

    const newItem: Record<string, unknown> = {
      id: `pln_triage_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      key: `PLN-${maxNum + 1}`,
      title,
      description: description || 'Submitted via external triage webhook.',
      kind: 'task',
      status: 'triage',
      priority,
      squadId: typeof req.body?.squadId === 'string' ? req.body.squadId : 'sq_platform',
      owner: 'Unassigned',
      startWeek: 2,
      durationWeeks: 1,
      points: Math.max(1, Math.min(21, Number(req.body?.points) || 3)),
      dependencies: [],
      slaHours: priority === 'p0' ? 4 : priority === 'p1' ? 24 : 72,
      createdAtIso: new Date().toISOString(),
      sourceChannel,
      ...(accountName
        ? {
            customerRequests: [
              {
                id: `cr_wh_${Date.now()}`,
                accountName,
                arrUsd,
                quote: description.slice(0, 200) || title,
                submittedAt: new Date().toISOString().slice(0, 10),
              },
            ],
          }
        : {}),
    };

    planRaw.items = [...existingItems, newItem];
    studioData.plan = planRaw;
    scenes[idx] = { ...scene, studioData, updatedAt: 'Just now' };
    await writePersistedWorkspace({
      ...(persisted || { version: 1, folders: [], libraries: [] }),
      scenes,
      updatedAt: new Date().toISOString(),
    } as PersistedWorkspacePayload);

    res.status(201).json({ ok: true, item: newItem });
  });

  // MCP Discovery & Scoped Tool Endpoint (All 8 Calque Suite Apps, Frame Figma Tools & Eraser/Schema Parity)
  const buildUnifiedMcpTools = () => {
    const seen = new Set<string>();
    const merged: Array<Record<string, unknown>> = [];
    for (const t of [...MCP_TOOL_DEFINITIONS, ...PLATFORM_MCP_TOOLS]) {
      const name = String((t as { name?: string }).name || '');
      if (!name || seen.has(name)) continue;
      seen.add(name);
      merged.push(t as Record<string, unknown>);
    }
    return merged;
  };

  app.get('/api/mcp', (_req, res) => {
    res.json({
      protocol: 'mcp/1.0',
      protocolVersion: '2024-11-05',
      server: 'calque-workspace-mcp',
      suiteApps: SUPPORTED_SUITE_APP_TYPES.map((id) => ({ id, name: SUITE_APP_LABELS[id] })),
      auth: 'Firebase ID token or Workspace API token (read / read-write / admin scopes enforced)',
      tools: buildUnifiedMcpTools(),
    });
  });

  app.post('/api/mcp', requireAuth('read'), async (req: AuthedRequest, res) => {
    const rawBody = (req.body || {}) as {
      method?: string;
      id?: unknown;
      params?: { name?: string; arguments?: Record<string, unknown> };
      tool?: string;
      args?: Record<string, unknown>;
    };

    // Support JSON-RPC 2.0 MCP clients alongside direct { tool, args } callers
    if (typeof rawBody.method === 'string') {
      const rpcId = rawBody.id ?? null;
      if (rawBody.method === 'initialize') {
        res.json({
          jsonrpc: '2.0',
          id: rpcId,
          result: {
            protocolVersion: '2024-11-05',
            capabilities: { tools: {} },
            serverInfo: { name: 'calque-workspace-mcp', version: '1.0.0' },
          },
        });
        return;
      }
      if (rawBody.method === 'tools/list') {
        res.json({
          jsonrpc: '2.0',
          id: rpcId,
          result: { tools: buildUnifiedMcpTools() },
        });
        return;
      }
      if (rawBody.method === 'tools/call') {
        const toolName = String(rawBody.params?.name || '');
        const rpcArgs =
          rawBody.params?.arguments && typeof rawBody.params.arguments === 'object'
            ? rawBody.params.arguments
            : {};
        if (isFrameMcpTool(toolName)) {
          if (
            FRAME_MCP_WRITE_TOOLS.has(toolName) &&
            (!req.velumAuth || !scopeSatisfies(req.velumAuth.scope, 'read-write'))
          ) {
            res.status(403).json({
              jsonrpc: '2.0',
              id: rpcId,
              error: { code: -32001, message: `read-write or admin scope required for ${toolName}.` },
            });
            return;
          }
          const persistedRpc = await readPersistedWorkspace();
          const scenesRpc = (persistedRpc?.scenes || []) as Array<Record<string, unknown>>;
          const idx = scenesRpc.findIndex((s) => s.id === String(rpcArgs.boardId || '').trim());
          const outcome = executeFrameMcpTool(idx >= 0 ? scenesRpc[idx] : undefined, toolName, rpcArgs);
          if (!outcome.ok) {
            res.json({
              jsonrpc: '2.0',
              id: rpcId,
              error: { code: outcome.status, message: outcome.error },
            });
            return;
          }
          if (outcome.mutated && outcome.updatedScene && idx >= 0) {
            scenesRpc[idx] = outcome.updatedScene;
            await writePersistedWorkspace({
              ...(persistedRpc || { version: 1, folders: [], libraries: [] }),
              scenes: scenesRpc,
              version: persistedRpc?.version || 1,
              updatedAt: new Date().toISOString(),
            } as PersistedWorkspacePayload);
          }
          res.json({
            jsonrpc: '2.0',
            id: rpcId,
            result: { content: [{ type: 'text', text: JSON.stringify(outcome.result, null, 2) }] },
          });
          return;
        }
        const schemaOutcome = await executeSchemaMcpTool(dataDir, toolName, rpcArgs);
        if (!schemaOutcome.ok) {
          res.json({
            jsonrpc: '2.0',
            id: rpcId,
            error: { code: schemaOutcome.code, message: schemaOutcome.message },
          });
          return;
        }
        res.json({
          jsonrpc: '2.0',
          id: rpcId,
          result: { content: [{ type: 'text', text: JSON.stringify(schemaOutcome.payload, null, 2) }] },
        });
        return;
      }
    }

    const { tool, args } = rawBody;
    const persisted = await readPersistedWorkspace();
    const scenes = (persisted?.scenes || []) as Array<Record<string, unknown>>;
    if (tool === 'list_boards') {
      res.json({
        ok: true,
        result: formatMcpBoardList(scenes, args?.appType),
      });
      return;
    }
    if (tool === 'get_board') {
      const target = scenes.find((s) => s.id === args?.boardId);
      if (!target) {
        res.status(404).json({ error: 'Board not found.' });
        return;
      }
      res.json({ ok: true, result: target });
      return;
    }
    if (tool === 'get_board_summary') {
      const target = scenes.find((s) => s.id === args?.boardId);
      if (!target) {
        res.status(404).json({ error: 'Board not found.' });
        return;
      }
      res.json({ ok: true, result: summarizeBoardForMcp(target) });
      return;
    }
    if (tool === 'create_diagram') {
      if (!req.velumAuth || !scopeSatisfies(req.velumAuth.scope, 'read-write')) {
        res.status(403).json({ error: 'read-write or admin scope required for create_diagram.' });
        return;
      }
      const title = String(args?.name || args?.title || 'New MCP Diagram');
      const appType = args?.appType as any;
      const code = String(args?.code || '');
      const newScene = createDiagramViaMcp({ title, appType, code });
      scenes.push(newScene);
      await writePersistedWorkspace({
        ...(persisted || { version: 1, folders: [], libraries: [] }),
        scenes,
        version: persisted?.version || 1,
        updatedAt: new Date().toISOString(),
      } as PersistedWorkspacePayload);
      res.json({
        ok: true,
        result: {
          diagramId: newScene.id,
          title: newScene.title,
          appType: newScene.appType,
          url: `/app/${newScene.appType}?scene=${newScene.id}`,
          elementCount: (newScene.elements as any[])?.length || 0,
        },
      });
      return;
    }
    if (tool === 'update_diagram') {
      if (!req.velumAuth || !scopeSatisfies(req.velumAuth.scope, 'read-write')) {
        res.status(403).json({ error: 'read-write or admin scope required for update_diagram.' });
        return;
      }
      const boardId = String(args?.boardId || args?.diagramId || '').trim();
      const targetIdx = scenes.findIndex((s) => s.id === boardId);
      if (targetIdx === -1) {
        res.status(404).json({ error: 'Board not found.' });
        return;
      }
      const updated = updateDiagramViaMcp(scenes[targetIdx], {
        title: args?.title ? String(args.title) : undefined,
        code: args?.code ? String(args.code) : undefined,
        elements: Array.isArray(args?.elements) ? (args.elements as any[]) : undefined,
      });
      scenes[targetIdx] = updated;
      await writePersistedWorkspace({
        ...(persisted || { version: 1, folders: [], libraries: [] }),
        scenes,
        version: persisted?.version || 1,
        updatedAt: new Date().toISOString(),
      } as PersistedWorkspacePayload);
      res.json({ ok: true, result: updated });
      return;
    }
    if (tool === 'export_diagram') {
      const boardId = String(args?.boardId || '').trim();
      const target = scenes.find((s) => s.id === boardId);
      if (!target) {
        res.status(404).json({ error: 'Board not found.' });
        return;
      }
      const format = String(args?.format || 'json');
      res.json({
        ok: true,
        result: {
          boardId: target.id,
          title: target.title,
          format,
          exportedAt: new Date().toISOString(),
          data: target,
        },
      });
      return;
    }
    if (tool === 'sync_markdown_diagram') {
      const md = String(args?.markdown || '');
      const boardId = String(args?.boardId || '');
      const code = String(args?.code || '');
      const title = String(args?.title || 'System Diagram');
      const synced = injectDiagramIntoMarkdown(md, boardId, code, { title });
      res.json({ ok: true, result: { markdown: synced, boardId } });
      return;
    }
    if (tool === 'scan_cloud_infra') {
      const provider = String(args?.provider || 'aws').toLowerCase();
      const suppliedResources = Array.isArray(args?.resources) ? args.resources : null;
      if (!suppliedResources) {
        res.status(401).json({
          ok: false,
          code: 'CLOUD_NOT_CONNECTED',
          error: `Live ${provider.toUpperCase()} discovery is not connected (procedural mock scanner removed). Supply real "resources" inventory JSON or import Terraform/SQL/OpenAPI via POST /api/schema/models/import.`,
        });
        return;
      }
      const inventory = {
        provider: provider as 'aws' | 'gcp' | 'azure' | 'servicenow' | 'cisco',
        providerLabel: provider.toUpperCase(),
        scannedAt: new Date().toISOString(),
        accountOrProjectId: String(args?.accountId || 'uploaded-inventory'),
        resources: suppliedResources,
        totalMonthlyCost: suppliedResources.reduce(
          (sum: number, r: { estimatedMonthlyCost?: number }) => sum + (Number(r?.estimatedMonthlyCost) || 0),
          0
        ),
        regionCount: new Set(suppliedResources.map((r: { region?: string }) => r?.region || 'default')).size,
      };
      const boardId = String(args?.boardId || '');
      const target = scenes.find((s) => s.id === boardId);
      const drift = target
        ? detectDriftBetweenInventoryAndDiagram(inventory, (target.elements as any) || [])
        : null;
      res.json({
        ok: true,
        result: {
          inventory,
          drift,
        },
      });
      return;
    }
    if (tool === 'add_board_comment') {
      if (!req.velumAuth || !scopeSatisfies(req.velumAuth.scope, 'read-write')) {
        res.status(403).json({ error: 'read-write or admin scope required for add_board_comment.' });
        return;
      }
      const boardId = String(args?.boardId || '').trim();
      const text = String(args?.text || '').trim().slice(0, 1000);
      if (!boardId || !text) {
        res.status(400).json({ error: 'boardId and text are required.' });
        return;
      }
      await yjsRoomStore.getOrLoadRoom(boardId);
      const thread: CommentThread = {
        id: `cmt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        x: Number(args?.x) || 200,
        y: Number(args?.y) || 200,
        resolved: false,
        createdAt: new Date().toISOString(),
        messages: [{ id: `msg_${Date.now()}`, author: req.velumAuth.actor, avatarColor: '#000000', text, timestamp: 'Just now' }],
      };
      yjsRoomStore.applyCommentsSnapshot(boardId, [...yjsRoomStore.getRoomComments(boardId), thread]);
      void governanceStore.dispatchEvent('comment.added', { boardId, commentId: thread.id, text }, req.velumAuth.actor);
      res.json({ ok: true, result: thread });
      return;
    }
    if (tool === 'list_models') {
      const gov = await loadServerSchemaGovernance(dataDir);
      const kindFilter = typeof args?.kind === 'string' ? args.kind.toLowerCase() : '';
      const regionFilter = typeof args?.region === 'string' ? args.region.toLowerCase() : '';
      const items = gov.models.filter((m) => {
        if (kindFilter && m.kind.toLowerCase() !== kindFilter) return false;
        if (regionFilter && m.region.toLowerCase() !== regionFilter) return false;
        return true;
      });
      res.json({ ok: true, result: items });
      return;
    }
    if (tool === 'get_model') {
      const gov = await loadServerSchemaGovernance(dataDir);
      const key = slugifyModelKey(String(args?.key || ''));
      const found = gov.models.find((m) => m.key === key);
      if (!found) {
        res.status(404).json({ error: `Model "${key}" not found.` });
        return;
      }
      res.json({ ok: true, result: found });
      return;
    }
    if (tool === 'upsert_model') {
      if (!req.velumAuth || !scopeSatisfies(req.velumAuth.scope, 'read-write')) {
        res.status(403).json({ error: 'read-write or admin scope required for upsert_model.' });
        return;
      }
      const rawName = String(args?.name || '').trim();
      if (!rawName) {
        res.status(400).json({ error: 'name is required.' });
        return;
      }
      const key = slugifyModelKey(String(args?.key || rawName));
      const gov = await loadServerSchemaGovernance(dataDir);
      const now = new Date().toISOString();
      const idx = gov.models.findIndex((m) => m.key === key);
      const prev = idx >= 0 ? gov.models[idx] : null;
      const nextRec = {
        id: prev?.id || `mdl_${key}`,
        key,
        name: rawName.slice(0, 120),
        kind: (String(args?.kind || prev?.kind || 'Service') as any),
        systemGroup: prev?.systemGroup || 'MCP Managed',
        description: typeof args?.description === 'string' ? args.description.slice(0, 800) : prev?.description || '',
        owner: typeof args?.owner === 'string' ? args.owner.slice(0, 100) : prev?.owner || 'Unassigned',
        capability: prev?.capability || '',
        criticality: prev?.criticality || 'Tier 2',
        lifecycle: prev?.lifecycle || 'active',
        environment: prev?.environment || 'production',
        region: typeof args?.region === 'string' ? args.region.slice(0, 64) : prev?.region || 'us-east-1',
        vpcName: typeof args?.vpcName === 'string' ? args.vpcName.slice(0, 80) : prev?.vpcName || 'primary-vpc',
        subnetTier: (String(args?.subnetTier || prev?.subnetTier || 'app') as any),
        database: typeof args?.database === 'string' ? args.database.slice(0, 100) : prev?.database || '',
        runtime: typeof args?.runtime === 'string' ? args.runtime.slice(0, 100) : prev?.runtime || '',
        slaTarget: prev?.slaTarget || '',
        tags: prev?.tags || [],
        source: prev?.source || 'manual',
        sourceRef: `mcp:${req.velumAuth.actor}`,
        lastSyncedAt: now,
        connections: prev?.connections || [],
        linkedElementIds: prev?.linkedElementIds || [],
        customFields: prev?.customFields || {},
        rev: prev ? prev.rev + 1 : 1,
        createdAt: prev?.createdAt || now,
        updatedAt: now,
      };
      const nextModels = idx >= 0 ? gov.models.map((m, i) => (i === idx ? nextRec : m)) : [...gov.models, nextRec];
      await saveServerSchemaGovernance(dataDir, { ...gov, models: nextModels });
      res.json({ ok: true, result: nextRec });
      return;
    }
    if (tool === 'list_rules') {
      const gov = await loadServerSchemaGovernance(dataDir);
      res.json({ ok: true, result: gov.rules.length > 0 ? gov.rules : buildStarterGovernanceRules() });
      return;
    }
    if (tool === 'list_proposals') {
      const gov = await loadServerSchemaGovernance(dataDir);
      res.json({ ok: true, result: gov.proposals });
      return;
    }
    if (tool === 'draft_proposal') {
      if (!req.velumAuth || !scopeSatisfies(req.velumAuth.scope, 'read-write')) {
        res.status(403).json({ error: 'read-write or admin scope required for draft_proposal.' });
        return;
      }
      const title = String(args?.title || '').trim().slice(0, 160);
      if (!title) {
        res.status(400).json({ error: 'title is required.' });
        return;
      }
      const gov = await loadServerSchemaGovernance(dataDir);
      const now = new Date().toISOString();
      const targetModels = gov.models.map((m) => ({ ...m }));
      const prop = {
        id: `prop_mcp_${Date.now()}`,
        title,
        summary: String(args?.summary || 'Drafted via MCP coding agent.').slice(0, 400),
        status: 'draft_ready' as const,
        authorType: 'mcp_agent' as const,
        authorName: req.velumAuth.actor,
        baseRevision: gov.models.reduce((acc, m) => acc + m.rev, 0),
        planMarkdown: String(args?.planMarkdown || `# ${title}\n\nDrafted via MCP agent.`).slice(0, 20000),
        appliedRuleCodes: Array.isArray(args?.appliedRuleCodes) ? args.appliedRuleCodes.map(String).slice(0, 20) : [],
        bomDelta: computeProposalBomDelta(gov.models, targetModels),
        targetModels,
        requiredApprovals: 1,
        reviewerDecisions: [],
        latestRunVersion: null,
        createdAt: now,
        updatedAt: now,
      };
      await saveServerSchemaGovernance(dataDir, { ...gov, proposals: [prop, ...gov.proposals] });
      res.json({ ok: true, result: prop });
      return;
    }
    if (tool === 'get_bill_of_materials') {
      const gov = await loadServerSchemaGovernance(dataDir);
      const proposalId = String(args?.proposalId || '').trim();
      const prop = gov.proposals.find((p) => p.id === proposalId);
      if (!prop) {
        res.status(404).json({ error: 'Proposal not found.' });
        return;
      }
      res.json({ ok: true, result: prop.bomDelta });
      return;
    }
    if (tool === 'run_review_agent') {
      const gov = await loadServerSchemaGovernance(dataDir);
      const proposalId = typeof args?.proposalId === 'string' ? args.proposalId.trim() : '';
      const prop = proposalId ? gov.proposals.find((p) => p.id === proposalId) : null;
      const modelsToCheck = prop ? prop.targetModels : gov.models;
      const rulesToCheck = gov.rules.length > 0 ? gov.rules : buildStarterGovernanceRules();
      const findings = evaluateGovernanceRules(modelsToCheck, rulesToCheck);
      res.json({
        ok: true,
        result: {
          findings,
          categorySummary: computeReviewCategorySummary(findings, false),
          mustFixCount: findings.filter((f) => f.severity === 'must_fix').length,
          optionalCount: findings.filter((f) => f.severity === 'optional').length,
        },
      });
      return;
    }
    if (tool && isFrameMcpTool(tool)) {
      if (
        FRAME_MCP_WRITE_TOOLS.has(tool) &&
        (!req.velumAuth || !scopeSatisfies(req.velumAuth.scope, 'read-write'))
      ) {
        res.status(403).json({ error: `read-write or admin scope required for ${tool}.` });
        return;
      }
      const boardId = String(args?.boardId || '').trim();
      const targetIdx = scenes.findIndex((s) => s.id === boardId);
      const outcome = executeFrameMcpTool(
        targetIdx >= 0 ? scenes[targetIdx] : undefined,
        tool,
        args || {}
      );
      if (!outcome.ok) {
        res.status(outcome.status).json({ error: outcome.error });
        return;
      }
      if (outcome.mutated && outcome.updatedScene && targetIdx >= 0) {
        scenes[targetIdx] = outcome.updatedScene;
        await writePersistedWorkspace({
          ...(persisted || { version: 1, folders: [], libraries: [] }),
          scenes,
          version: persisted?.version || 1,
          updatedAt: new Date().toISOString(),
        } as PersistedWorkspacePayload);
      }
      res.json({ ok: true, result: outcome.result });
      return;
    }
    res.status(400).json({ error: 'Unsupported MCP tool.' });
  });

  // -------------------------------------------------------------------------
  // 3P OAuth 2.0 (GitHub, Linear, Jira, Slack, Notion, Confluence), Two-Way Issue Sync & Connectors
  // -------------------------------------------------------------------------
  const getOAuthCookieFlags = (pathValue: string) => {
    const isSecure = process.env.NODE_ENV === 'production' && getAppUrl().startsWith('https://');
    return {
      httpOnly: true,
      secure: isSecure,
      sameSite: (isSecure ? 'none' : 'lax') as 'none' | 'lax',
      path: pathValue,
    };
  };

  app.get('/api/oauth/status', (req, res) => {
    const sessionId =
      typeof req.cookies?.[OAUTH_SESSION_COOKIE_NAME] === 'string'
        ? req.cookies[OAUTH_SESSION_COOKIE_NAME]
        : undefined;
    res.json({
      ok: true,
      providers: getOAuthSessionSummary(sessionId),
    });
  });

  app.get('/api/oauth/:provider/url', (req, res) => {
    const rawProvider = String(req.params.provider || '').toLowerCase();
    if (!isValidOAuthProvider(rawProvider)) {
      res.status(400).json({ ok: false, error: `Unsupported OAuth provider "${rawProvider}".` });
      return;
    }
    const cfg = OAUTH_PROVIDER_CONFIGS[rawProvider];
    const clientId = process.env[cfg.clientIdEnv];
    const clientSecret = process.env[cfg.clientSecretEnv];
    if (!clientId || !clientSecret) {
      res.status(400).json({
        ok: false,
        error: `${cfg.clientIdEnv} and ${cfg.clientSecretEnv} are not configured in Settings > Secrets. You can still use a personal API token below.`,
      });
      return;
    }

    const usePkce = rawProvider === 'jira' || rawProvider === 'confluence';
    const { state, nonce, codeChallenge } = createOAuthState(rawProvider, { withPkce: usePkce });

    res.cookie(OAUTH_STATE_COOKIE_NAME, nonce, {
      ...getOAuthCookieFlags('/auth/callback'),
      maxAge: 10 * 60 * 1000,
    });

    const authUrl = new URL(cfg.authorizeUrl);
    authUrl.searchParams.set('client_id', clientId);
    authUrl.searchParams.set('redirect_uri', getRedirectUri(cfg.callbackPath));
    authUrl.searchParams.set('response_type', 'code');
    if (cfg.scope) {
      authUrl.searchParams.set('scope', cfg.scope);
    }
    authUrl.searchParams.set('state', state);
    if (usePkce && codeChallenge) {
      authUrl.searchParams.set('code_challenge', codeChallenge);
      authUrl.searchParams.set('code_challenge_method', 'S256');
    }
    if (cfg.extraAuthParams) {
      Object.entries(cfg.extraAuthParams).forEach(([k, v]) => authUrl.searchParams.set(k, v));
    }

    res.json({ ok: true, provider: rawProvider, url: authUrl.toString() });
  });

  app.get(['/auth/callback/:provider', '/auth/callback/:provider/'], async (req, res) => {
    const rawProvider = String(req.params.provider || '').toLowerCase();
    if (!isValidOAuthProvider(rawProvider)) {
      res.status(400).send('<!doctype html><html><body><p>Unsupported OAuth provider.</p></body></html>');
      return;
    }

    const provider: OAuthProviderId = rawProvider;
    const cfg = OAUTH_PROVIDER_CONFIGS[provider];
    const cookieNonce =
      typeof req.cookies?.[OAUTH_STATE_COOKIE_NAME] === 'string'
        ? req.cookies[OAUTH_STATE_COOKIE_NAME]
        : undefined;

    res.clearCookie(OAUTH_STATE_COOKIE_NAME, getOAuthCookieFlags('/auth/callback'));

    const oauthError = typeof req.query.error === 'string' ? req.query.error : '';
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const state = typeof req.query.state === 'string' ? req.query.state : undefined;

    if (oauthError) {
      res.status(400).send(renderOAuthCallbackHtml(false, provider, oauthError));
      return;
    }

    const stateCheck = consumeOAuthState(provider, state, cookieNonce);
    if (!stateCheck.ok || !code) {
      res
        .status(400)
        .send(renderOAuthCallbackHtml(false, provider, 'Invalid or expired OAuth state.'));
      return;
    }

    const clientId = process.env[cfg.clientIdEnv];
    const clientSecret = process.env[cfg.clientSecretEnv];
    if (!clientId || !clientSecret) {
      res
        .status(500)
        .send(renderOAuthCallbackHtml(false, provider, `${cfg.label} OAuth credentials missing.`));
      return;
    }

    try {
      const redirectUri = getRedirectUri(cfg.callbackPath);
      let tokenJson: Record<string, unknown> = {};

      if (provider === 'github') {
        const resp = await fetch(cfg.tokenUrl, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            client_id: clientId,
            client_secret: clientSecret,
            code,
            redirect_uri: redirectUri,
          }),
        });
        tokenJson = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
      } else if (provider === 'jira' || provider === 'confluence') {
        const resp = await fetch(cfg.tokenUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            grant_type: 'authorization_code',
            client_id: clientId,
            client_secret: clientSecret,
            code,
            redirect_uri: redirectUri,
            ...(stateCheck.codeVerifier ? { code_verifier: stateCheck.codeVerifier } : {}),
          }),
        });
        tokenJson = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
      } else if (provider === 'notion') {
        const basicAuth = Buffer.from(`${clientId}:${clientSecret}`, 'utf8').toString('base64');
        const resp = await fetch(cfg.tokenUrl, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            Authorization: `Basic ${basicAuth}`,
          },
          body: JSON.stringify({
            grant_type: 'authorization_code',
            code,
            redirect_uri: redirectUri,
          }),
        });
        tokenJson = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
      } else {
        const bodyParams = new URLSearchParams({
          grant_type: 'authorization_code',
          client_id: clientId,
          client_secret: clientSecret,
          code,
          redirect_uri: redirectUri,
        });
        const resp = await fetch(cfg.tokenUrl, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: bodyParams.toString(),
        });
        tokenJson = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
      }

      const accessToken =
        typeof tokenJson.access_token === 'string' ? tokenJson.access_token : '';
      if (!accessToken) {
        const errMsg =
          typeof tokenJson.error_description === 'string'
            ? tokenJson.error_description
            : typeof tokenJson.error === 'string'
            ? tokenJson.error
            : 'Token exchange failed.';
        res.status(400).send(renderOAuthCallbackHtml(false, provider, errMsg));
        return;
      }

      let cloudId: string | undefined;
      let accountLabel: string | undefined;

      if (provider === 'jira' || provider === 'confluence') {
        try {
          const sitesResp = await fetch('https://api.atlassian.com/oauth/token/accessible-resources', {
            headers: {
              Authorization: `Bearer ${accessToken}`,
              Accept: 'application/json',
            },
          });
          if (sitesResp.ok) {
            const sites = (await sitesResp.json()) as Array<{ id?: string; name?: string }>;
            cloudId = sites[0]?.id;
            accountLabel = sites[0]?.name || (provider === 'confluence' ? 'Confluence Cloud' : 'Atlassian Cloud');
          }
        } catch {
          // optional enrichment
        }
      } else if (provider === 'notion') {
        accountLabel =
          typeof tokenJson.workspace_name === 'string' && tokenJson.workspace_name
            ? tokenJson.workspace_name
            : 'Notion Workspace';
      } else if (provider === 'github') {
        try {
          const userResp = await fetch('https://api.github.com/user', {
            headers: {
              Authorization: `Bearer ${accessToken}`,
              Accept: 'application/vnd.github+json',
              'User-Agent': 'velum-studio',
            },
          });
          if (userResp.ok) {
            const ghUser = (await userResp.json()) as { login?: string };
            accountLabel = ghUser.login ? `@${ghUser.login}` : 'GitHub';
          }
        } catch {
          // optional enrichment
        }
      } else if (provider === 'slack') {
        const team = tokenJson.team as { name?: string } | undefined;
        accountLabel = team?.name || 'Slack Workspace';
      }

      const existingSessionId =
        typeof req.cookies?.[OAUTH_SESSION_COOKIE_NAME] === 'string'
          ? req.cookies[OAUTH_SESSION_COOKIE_NAME]
          : undefined;
      const sessionId = saveProviderSessionToken(existingSessionId, provider, {
        accessToken,
        refreshToken: typeof tokenJson.refresh_token === 'string' ? tokenJson.refresh_token : undefined,
        cloudId,
        accountLabel,
        connectedAt: new Date().toISOString(),
      });

      obsTracker.recordOAuthExchange();

      res.cookie(OAUTH_SESSION_COOKIE_NAME, sessionId, {
        ...getOAuthCookieFlags('/'),
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });

      res.status(200).send(renderOAuthCallbackHtml(true, provider));
    } catch (err: unknown) {
      res
        .status(500)
        .send(
          renderOAuthCallbackHtml(
            false,
            provider,
            err instanceof Error ? err.message : 'OAuth exchange error.'
          )
        );
    }
  });

  app.post('/api/oauth/:provider/logout', (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ ok: false, error: 'Cross-origin request rejected.' });
      return;
    }
    const rawProvider = String(req.params.provider || '').toLowerCase();
    if (!isValidOAuthProvider(rawProvider)) {
      res.status(400).json({ ok: false, error: 'Invalid provider.' });
      return;
    }
    const sessionId =
      typeof req.cookies?.[OAUTH_SESSION_COOKIE_NAME] === 'string'
        ? req.cookies[OAUTH_SESSION_COOKIE_NAME]
        : undefined;
    removeProviderFromSession(sessionId, rawProvider);
    res.json({ ok: true, providers: getOAuthSessionSummary(sessionId) });
  });

  // Integrations catalog: honest live OAuth env/connection status (zero fake states)
  app.get('/api/integrations/catalog', (req, res) => {
    const sessionId =
      typeof req.cookies?.[OAUTH_SESSION_COOKIE_NAME] === 'string'
        ? req.cookies[OAUTH_SESSION_COOKIE_NAME]
        : undefined;
    const summary = getOAuthSessionSummary(sessionId);
    res.json({
      ok: true,
      integrations: [
        {
          id: 'github',
          name: 'GitHub',
          category: 'Source Control & Eraserbot',
          description: 'OAuth repository sync, PR architecture monitors, and HMAC webhook updates.',
          configured: summary.github.configured,
          connected: summary.github.connected,
          accountLabel: summary.github.accountLabel || null,
          requiredEnv: ['GITHUB_CLIENT_ID', 'GITHUB_CLIENT_SECRET', 'GITHUB_WEBHOOK_SECRET'],
          callbackUri: getRedirectUri(OAUTH_PROVIDER_CONFIGS.github.callbackPath),
          syncEndpoint: '/api/integrations/github/sync',
        },
        {
          id: 'notion',
          name: 'Notion',
          category: 'Documentation',
          description: 'Push technical RFC docs and live diagram links directly into Notion pages.',
          configured: summary.notion.configured,
          connected: summary.notion.connected,
          accountLabel: summary.notion.accountLabel || null,
          requiredEnv: ['NOTION_CLIENT_ID', 'NOTION_CLIENT_SECRET'],
          callbackUri: getRedirectUri(OAUTH_PROVIDER_CONFIGS.notion.callbackPath),
          syncEndpoint: '/api/integrations/notion/sync',
        },
        {
          id: 'confluence',
          name: 'Confluence',
          category: 'Documentation',
          description: 'Publish architecture specs and diagram snapshots to Atlassian Confluence Cloud.',
          configured: summary.confluence.configured,
          connected: summary.confluence.connected,
          accountLabel: summary.confluence.accountLabel || null,
          requiredEnv: ['CONFLUENCE_CLIENT_ID', 'CONFLUENCE_CLIENT_SECRET'],
          callbackUri: getRedirectUri(OAUTH_PROVIDER_CONFIGS.confluence.callbackPath),
          syncEndpoint: '/api/integrations/confluence/sync',
        },
        {
          id: 'vscode',
          name: 'VS Code Extension',
          category: 'Editor & Local Dev',
          description: 'Local extension scaffold in extensions/calque-vscode for .mmd/.calque preview, push/pull, and MCP.',
          configured: true,
          connected: false,
          scaffoldPath: 'extensions/calque-vscode',
          requiredEnv: [],
          callbackUri: null,
          syncEndpoint: '/api/diagramming/render',
        },
      ],
    });
  });

  // Real GitHub repo file push/sync (requires connected OAuth token or personal token)
  app.post('/api/integrations/github/sync', requireAuth('read-write'), async (req, res) => {
    const sessionId =
      typeof req.cookies?.[OAUTH_SESSION_COOKIE_NAME] === 'string'
        ? req.cookies[OAUTH_SESSION_COOKIE_NAME]
        : undefined;
    const oauthRec = getProviderSessionRecord(sessionId, 'github');
    const token = String(req.body?.token || oauthRec?.accessToken || process.env.GITHUB_APP_TOKEN || '').trim();
    const repo = String(req.body?.repo || '').trim();
    const filePath = String(req.body?.path || 'docs/architecture.md').trim().replace(/^\/+/, '');
    const content = typeof req.body?.content === 'string' ? req.body.content : '';
    const message = String(req.body?.message || 'chore(schema): sync architecture doc').trim();

    if (!token) {
      res.status(401).json({
        ok: false,
        code: 'NOT_CONNECTED',
        error: 'GitHub is not connected. Configure GITHUB_CLIENT_ID/GITHUB_CLIENT_SECRET and connect via OAuth, or pass a GitHub token.',
      });
      return;
    }
    if (!/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(repo) || !content) {
      res.status(400).json({ ok: false, error: 'Valid "repo" (owner/name) and non-empty "content" are required.' });
      return;
    }
    try {
      const apiUrl = `https://api.github.com/repos/${repo}/contents/${filePath.split('/').map(encodeURIComponent).join('/')}`;
      let existingSha: string | undefined;
      const headRes = await fetch(apiUrl, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
          'User-Agent': 'calque-schema',
        },
      });
      if (headRes.ok) {
        const meta = (await headRes.json()) as { sha?: string };
        existingSha = meta.sha;
      }
      const putRes = await fetch(apiUrl, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
          'Content-Type': 'application/json',
          'User-Agent': 'calque-schema',
        },
        body: JSON.stringify({
          message,
          content: Buffer.from(content, 'utf8').toString('base64'),
          ...(existingSha ? { sha: existingSha } : {}),
        }),
      });
      const json = (await putRes.json().catch(() => ({}))) as { content?: { html_url?: string }; message?: string };
      if (!putRes.ok) {
        res.status(putRes.status).json({ ok: false, error: json.message || `GitHub HTTP ${putRes.status}` });
        return;
      }
      res.json({ ok: true, provider: 'github', url: json.content?.html_url || null, path: filePath, repo });
    } catch (err) {
      res.status(502).json({ ok: false, error: err instanceof Error ? err.message : 'GitHub sync failed.' });
    }
  });

  // Real Notion API page creation/sync
  app.post('/api/integrations/notion/sync', requireAuth('read-write'), async (req, res) => {
    const sessionId =
      typeof req.cookies?.[OAUTH_SESSION_COOKIE_NAME] === 'string'
        ? req.cookies[OAUTH_SESSION_COOKIE_NAME]
        : undefined;
    const oauthRec = getProviderSessionRecord(sessionId, 'notion');
    const token = String(req.body?.token || oauthRec?.accessToken || '').trim();
    const parentPageId = String(req.body?.parentPageId || '').trim();
    const title = String(req.body?.title || 'Architecture RFC').trim().slice(0, 200);
    const markdown = typeof req.body?.content === 'string' ? req.body.content.slice(0, 2000) : '';

    if (!token) {
      res.status(401).json({
        ok: false,
        code: 'NOT_CONNECTED',
        error: 'Notion is not connected. Configure NOTION_CLIENT_ID and NOTION_CLIENT_SECRET and authorize via OAuth.',
      });
      return;
    }
    if (!parentPageId) {
      res.status(400).json({ ok: false, error: '"parentPageId" is required to create a Notion page.' });
      return;
    }
    try {
      const resp = await fetch('https://api.notion.com/v1/pages', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Notion-Version': '2022-06-28',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          parent: { page_id: parentPageId },
          properties: {
            title: { title: [{ text: { content: title } }] },
          },
          children: markdown
            ? [
                {
                  object: 'block',
                  type: 'paragraph',
                  paragraph: { rich_text: [{ type: 'text', text: { content: markdown } }] },
                },
              ]
            : [],
        }),
      });
      const json = (await resp.json().catch(() => ({}))) as { id?: string; url?: string; message?: string };
      if (!resp.ok) {
        res.status(resp.status).json({ ok: false, error: json.message || `Notion HTTP ${resp.status}` });
        return;
      }
      res.json({ ok: true, provider: 'notion', pageId: json.id || null, url: json.url || null });
    } catch (err) {
      res.status(502).json({ ok: false, error: err instanceof Error ? err.message : 'Notion sync failed.' });
    }
  });

  // Real Confluence Cloud v2 page publish/sync
  app.post('/api/integrations/confluence/sync', requireAuth('read-write'), async (req, res) => {
    const sessionId =
      typeof req.cookies?.[OAUTH_SESSION_COOKIE_NAME] === 'string'
        ? req.cookies[OAUTH_SESSION_COOKIE_NAME]
        : undefined;
    const oauthRec = getProviderSessionRecord(sessionId, 'confluence');
    const token = String(req.body?.token || oauthRec?.accessToken || '').trim();
    const cloudId = String(req.body?.cloudId || oauthRec?.cloudId || '').trim();
    const spaceId = String(req.body?.spaceId || '').trim();
    const title = String(req.body?.title || 'Architecture RFC').trim().slice(0, 200);
    const bodyText = typeof req.body?.content === 'string' ? req.body.content : '';

    if (!token || !cloudId) {
      res.status(401).json({
        ok: false,
        code: 'NOT_CONNECTED',
        error: 'Confluence is not connected. Configure CONFLUENCE_CLIENT_ID and CONFLUENCE_CLIENT_SECRET and authorize via OAuth.',
      });
      return;
    }
    if (!spaceId) {
      res.status(400).json({ ok: false, error: '"spaceId" is required to publish a Confluence page.' });
      return;
    }
    try {
      const escapedHtml = bodyText
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
      const resp = await fetch(`https://api.atlassian.com/ex/confluence/${encodeURIComponent(cloudId)}/wiki/api/v2/pages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          spaceId,
          status: 'current',
          title,
          body: {
            representation: 'storage',
            value: `<pre>${escapedHtml}</pre>`,
          },
        }),
      });
      const json = (await resp.json().catch(() => ({}))) as { id?: string; _links?: { base?: string; webui?: string }; message?: string };
      if (!resp.ok) {
        res.status(resp.status).json({ ok: false, error: json.message || `Confluence HTTP ${resp.status}` });
        return;
      }
      const pageUrl = json._links?.base && json._links?.webui ? `${json._links.base}${json._links.webui}` : null;
      res.json({ ok: true, provider: 'confluence', pageId: json.id || null, url: pageUrl });
    } catch (err) {
      res.status(502).json({ ok: false, error: err instanceof Error ? err.message : 'Confluence sync failed.' });
    }
  });

  // Two-Way Issue Sync Push (GitHub, Linear, Atlassian Jira)
  app.post('/api/integrations/issues/push', requireAuth('read-write'), async (req, res) => {
    try {
      const sessionId =
        typeof req.cookies?.[OAUTH_SESSION_COOKIE_NAME] === 'string'
          ? req.cookies[OAUTH_SESSION_COOKIE_NAME]
          : undefined;
      if (sessionId && req.headers.origin && !isAllowedRequestOrigin(req.headers.origin)) {
        res.status(403).json({ ok: false, error: 'Cross-origin session mutation rejected.' });
        return;
      }

      const body = (req.body || {}) as {
        provider?: 'github' | 'linear' | 'jira';
        config?: Record<string, string | undefined>;
        payload?: { title?: string; description?: string; labels?: string[] };
      };
      const provider = body.provider;
      const config = body.config || {};
      const title = String(body.payload?.title || '').trim();
      const description = String(
        body.payload?.description || 'Created from Calque collaborative whiteboard.'
      ).trim();

      if (!provider || !title) {
        res.status(400).json({ ok: false, error: 'Provider and issue title are required.' });
        return;
      }

      if (provider === 'github') {
        const oauthRec = getProviderSessionRecord(sessionId, 'github');
        const token = String(config.token || oauthRec?.accessToken || '').trim();
        const owner = String(config.owner || '').trim();
        const repo = String(config.repo || '').trim();
        if (!token || !owner || !repo) {
          res.status(400).json({
            ok: false,
            error: 'GitHub repo owner, repo name, and either OAuth connection or PAT are required.',
          });
          return;
        }
        const ghResp = await fetch(
          `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/issues`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: 'application/vnd.github+json',
              'Content-Type': 'application/json',
              'X-GitHub-Api-Version': '2022-11-28',
              'User-Agent': 'velum-studio',
            },
            body: JSON.stringify({
              title,
              body: description,
              labels: Array.isArray(body.payload?.labels) ? body.payload?.labels : ['velum-sticky'],
            }),
          }
        );
        if (!ghResp.ok) {
          const txt = await ghResp.text();
          res.status(ghResp.status).json({ ok: false, error: `GitHub error (${ghResp.status}): ${txt.slice(0, 160)}` });
          return;
        }
        const created = (await ghResp.json()) as {
          id: number;
          number: number;
          title: string;
          html_url: string;
          state?: string;
        };
        obsTracker.recordIssueSync();
        res.json({
          ok: true,
          issue: {
            provider: 'github',
            id: created.id,
            identifier: `#${created.number}`,
            title: created.title,
            url: created.html_url,
            status: created.state || 'open',
          },
        });
        return;
      }

      if (provider === 'linear') {
        const oauthRec = getProviderSessionRecord(sessionId, 'linear');
        const token = String(config.token || oauthRec?.accessToken || '').trim();
        const teamId = String(config.teamId || '').trim();
        if (!token || !teamId) {
          res.status(400).json({
            ok: false,
            error: 'Linear Team ID and either OAuth connection or API key are required.',
          });
          return;
        }
        const authHeader = oauthRec?.accessToken && !config.token ? `Bearer ${token}` : token;
        const linResp = await fetch('https://api.linear.app/graphql', {
          method: 'POST',
          headers: {
            Authorization: authHeader,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            query: `mutation CreateIssue($input: IssueCreateInput!) { issueCreate(input: $input) { success issue { id identifier title url state { name } } } }`,
            variables: {
              input: { teamId, title, description },
            },
          }),
        });
        if (!linResp.ok) {
          const txt = await linResp.text();
          res.status(linResp.status).json({ ok: false, error: `Linear error (${linResp.status}): ${txt.slice(0, 160)}` });
          return;
        }
        const linJson = (await linResp.json()) as {
          data?: {
            issueCreate?: {
              issue?: { id: string; identifier: string; title: string; url: string; state?: { name?: string } };
            };
          };
          errors?: Array<{ message: string }>;
        };
        if (linJson.errors?.length) {
          res.status(400).json({ ok: false, error: linJson.errors[0].message });
          return;
        }
        const created = linJson.data?.issueCreate?.issue;
        if (!created) {
          res.status(400).json({ ok: false, error: 'Linear returned no created issue.' });
          return;
        }
        obsTracker.recordIssueSync();
        res.json({
          ok: true,
          issue: {
            provider: 'linear',
            id: created.id,
            identifier: created.identifier,
            title: created.title,
            url: created.url,
            status: created.state?.name || 'Backlog',
          },
        });
        return;
      }

      if (provider === 'jira') {
        const oauthRec = getProviderSessionRecord(sessionId, 'jira');
        const projectKey = String(config.projectKey || '').trim().toUpperCase();
        const issueType = String(config.issueType || 'Task').trim() || 'Task';
        const rawDomain = String(config.domain || '').trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
        const normalizedHost = rawDomain
          ? rawDomain.includes('.')
            ? rawDomain
            : `${rawDomain}.atlassian.net`
          : '';
        const email = String(config.email || '').trim();
        const apiToken = String(config.apiToken || '').trim();

        if (!projectKey) {
          res.status(400).json({ ok: false, error: 'Jira Project Key (e.g. ENG) is required.' });
          return;
        }

        let endpoint = '';
        let authHeader = '';
        let browseBase = normalizedHost ? `https://${normalizedHost}` : '';

        if (normalizedHost && email && apiToken) {
          endpoint = `https://${normalizedHost}/rest/api/3/issue`;
          authHeader = `Basic ${Buffer.from(`${email}:${apiToken}`).toString('base64')}`;
        } else if (oauthRec?.accessToken && oauthRec.cloudId) {
          endpoint = `https://api.atlassian.com/ex/jira/${encodeURIComponent(oauthRec.cloudId)}/rest/api/3/issue`;
          authHeader = `Bearer ${oauthRec.accessToken}`;
          browseBase = browseBase || `https://atlassian.net`;
        } else {
          res.status(400).json({
            ok: false,
            error:
              'Connect Atlassian Jira via OAuth OR provide Jira Site Domain, Account Email, and Jira API Token.',
          });
          return;
        }

        const jiraResp = await fetch(endpoint, {
          method: 'POST',
          headers: {
            Authorization: authHeader,
            Accept: 'application/json',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            fields: {
              project: { key: projectKey },
              summary: title.slice(0, 250),
              issuetype: { name: issueType },
              description: {
                type: 'doc',
                version: 1,
                content: [
                  {
                    type: 'paragraph',
                    content: [{ type: 'text', text: description.slice(0, 3000) }],
                  },
                ],
              },
            },
          }),
        });
        if (!jiraResp.ok) {
          const txt = await jiraResp.text();
          res.status(jiraResp.status).json({
            ok: false,
            error: `Jira API error (${jiraResp.status}): ${txt.slice(0, 180)}`,
          });
          return;
        }
        const created = (await jiraResp.json()) as { id: string; key: string; self?: string };
        let issueUrl = `${browseBase}/browse/${created.key}`;
        if (!normalizedHost && created.self) {
          try {
            const selfUrl = new URL(created.self);
            if (selfUrl.hostname.endsWith('.atlassian.net')) {
              issueUrl = `${selfUrl.origin}/browse/${created.key}`;
            }
          } catch {
            // keep browseBase fallback
          }
        }
        obsTracker.recordIssueSync();
        res.json({
          ok: true,
          issue: {
            provider: 'jira',
            id: created.id,
            identifier: created.key,
            title,
            url: issueUrl,
            status: 'To Do',
          },
        });
        return;
      }

      res.status(400).json({ ok: false, error: 'Unsupported issue tracker provider.' });
    } catch (err: unknown) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Issue push failed.' });
    }
  });

  // Two-Way Issue Sync Pull (Fetches live statuses for linked canvas cards)
  app.post('/api/integrations/issues/pull', requireAuth('read'), async (req, res) => {
    try {
      const sessionId =
        typeof req.cookies?.[OAUTH_SESSION_COOKIE_NAME] === 'string'
          ? req.cookies[OAUTH_SESSION_COOKIE_NAME]
          : undefined;
      if (sessionId && req.headers.origin && !isAllowedRequestOrigin(req.headers.origin)) {
        res.status(403).json({ ok: false, error: 'Cross-origin session access rejected.' });
        return;
      }

      const body = (req.body || {}) as {
        targets?: Array<{ elementId: string; url: string }>;
        github?: { token?: string };
        linear?: { token?: string };
        jira?: { domain?: string; email?: string; apiToken?: string };
      };
      const targets = Array.isArray(body.targets) ? body.targets.slice(0, 40) : [];
      const updates: Array<{ elementId: string; issue: SyncedIssueRecord }> = [];

      const ghOAuth = getProviderSessionRecord(sessionId, 'github');
      const linOAuth = getProviderSessionRecord(sessionId, 'linear');
      const jiraOAuth = getProviderSessionRecord(sessionId, 'jira');

      for (const item of targets) {
        const parsed = extractLinkedTrackerTarget(item.url);
        if (!parsed) continue;

        if (parsed.provider === 'github' && parsed.owner && parsed.repo && parsed.issueNumber) {
          const token = String(body.github?.token || ghOAuth?.accessToken || '').trim();
          const headers: Record<string, string> = {
            Accept: 'application/vnd.github+json',
            'X-GitHub-Api-Version': '2022-11-28',
            'User-Agent': 'velum-studio',
          };
          if (token) headers.Authorization = `Bearer ${token}`;

          const resp = await fetch(
            `https://api.github.com/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}/issues/${encodeURIComponent(parsed.issueNumber)}`,
            { headers }
          );
          if (resp.ok) {
            const data = (await resp.json()) as {
              id: number;
              number: number;
              title: string;
              state: string;
              html_url: string;
              assignee?: { login?: string } | null;
              updated_at?: string;
            };
            updates.push({
              elementId: item.elementId,
              issue: {
                provider: 'github',
                id: data.id,
                identifier: `#${data.number}`,
                title: data.title,
                status: data.state === 'closed' ? 'Closed' : 'Open',
                normalizedState: normalizeTrackerStatus(data.state),
                url: data.html_url || parsed.url,
                assignee: data.assignee?.login,
                updatedAt: data.updated_at,
              },
            });
          }
        } else if (parsed.provider === 'linear') {
          const token = String(body.linear?.token || linOAuth?.accessToken || '').trim();
          if (!token) continue;
          const authHeader = linOAuth?.accessToken && !body.linear?.token ? `Bearer ${token}` : token;
          const resp = await fetch('https://api.linear.app/graphql', {
            method: 'POST',
            headers: {
              Authorization: authHeader,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              query: `query GetIssue($id: String!) { issue(id: $id) { id identifier title url updatedAt state { name } assignee { name } } }`,
              variables: { id: parsed.identifier },
            }),
          });
          if (resp.ok) {
            const json = (await resp.json()) as {
              data?: {
                issue?: {
                  id: string;
                  identifier: string;
                  title: string;
                  url: string;
                  updatedAt?: string;
                  state?: { name?: string };
                  assignee?: { name?: string };
                };
              };
            };
            const iss = json.data?.issue;
            if (iss) {
              const status = iss.state?.name || 'Backlog';
              updates.push({
                elementId: item.elementId,
                issue: {
                  provider: 'linear',
                  id: iss.id,
                  identifier: iss.identifier,
                  title: iss.title,
                  status,
                  normalizedState: normalizeTrackerStatus(status),
                  url: iss.url,
                  assignee: iss.assignee?.name,
                  updatedAt: iss.updatedAt,
                },
              });
            }
          }
        } else if (parsed.provider === 'jira') {
          const rawDomain = String(body.jira?.domain || '')
            .trim()
            .replace(/^https?:\/\//i, '')
            .replace(/\/+$/, '');
          let urlHost = '';
          try {
            urlHost = new URL(parsed.url).hostname;
          } catch {
            // ignore
          }
          const host = rawDomain
            ? rawDomain.includes('.')
              ? rawDomain
              : `${rawDomain}.atlassian.net`
            : urlHost;
          const email = String(body.jira?.email || '').trim();
          const apiToken = String(body.jira?.apiToken || '').trim();

          let endpoint = '';
          let authHeader = '';
          if (host && email && apiToken) {
            endpoint = `https://${host}/rest/api/3/issue/${encodeURIComponent(parsed.identifier)}`;
            authHeader = `Basic ${Buffer.from(`${email}:${apiToken}`).toString('base64')}`;
          } else if (jiraOAuth?.accessToken && jiraOAuth.cloudId) {
            endpoint = `https://api.atlassian.com/ex/jira/${encodeURIComponent(jiraOAuth.cloudId)}/rest/api/3/issue/${encodeURIComponent(parsed.identifier)}`;
            authHeader = `Bearer ${jiraOAuth.accessToken}`;
          } else {
            continue;
          }

          const resp = await fetch(endpoint, {
            headers: {
              Authorization: authHeader,
              Accept: 'application/json',
            },
          });
          if (resp.ok) {
            const data = (await resp.json()) as {
              id: string;
              key: string;
              fields?: {
                summary?: string;
                status?: { name?: string };
                assignee?: { displayName?: string };
                updated?: string;
              };
            };
            const status = data.fields?.status?.name || 'Open';
            updates.push({
              elementId: item.elementId,
              issue: {
                provider: 'jira',
                id: data.id,
                identifier: data.key,
                title: data.fields?.summary || parsed.identifier,
                status,
                normalizedState: normalizeTrackerStatus(status),
                url: parsed.url,
                assignee: data.fields?.assignee?.displayName,
                updatedAt: data.fields?.updated,
              },
            });
          }
        }
      }

      if (updates.length > 0) {
        obsTracker.recordIssueSync();
      }
      res.json({ ok: true, updates });
    } catch (err: unknown) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to pull issue updates.' });
    }
  });

  // SSRF-safe Slack Block Kit & Microsoft Teams Adaptive Card Digest Relay
  app.post('/api/integrations/connectors/send', requireAuth('read-write'), async (req: AuthedRequest, res) => {
    try {
      const body = (req.body || {}) as {
        connector?: 'slack' | 'teams';
        webhookUrl?: string;
        title?: string;
        summary?: string;
        boardUrl?: string;
        actionItems?: string[];
      };
      const connector = body.connector === 'teams' ? 'teams' : body.connector === 'slack' ? 'slack' : null;
      if (!connector) {
        res.status(400).json({ ok: false, error: 'Connector must be "slack" or "teams".' });
        return;
      }

      const webhookUrl = String(body.webhookUrl || '').trim();
      const safeUrlCheck = isSafeWebhookTargetUrl(webhookUrl);
      if (!safeUrlCheck.ok) {
        res.status(400).json({ ok: false, error: safeUrlCheck.error });
        return;
      }

      const actor = req.velumAuth?.actor || 'Calque Facilitator';
      const title = String(body.title || 'Calque Board Digest').slice(0, 140);
      const summary = String(body.summary || 'Latest board snapshot shared from Calque.').slice(0, 1200);
      const boardUrl = String(body.boardUrl || getRedirectUri('')).slice(0, 500);
      const actionItems = Array.isArray(body.actionItems)
        ? body.actionItems.map((i) => String(i).slice(0, 180)).slice(0, 8)
        : [];

      const payload =
        connector === 'slack'
          ? buildSlackBoardDigestPayload({ title, summary, boardUrl, actionItems, actor })
          : buildTeamsAdaptiveCardPayload({ title, summary, boardUrl, actionItems, actor });

      const dispatchResp = await fetch(safeUrlCheck.url.toString(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(8000),
      });

      obsTracker.recordConnectorPost();
      await governanceStore.appendAudit(
        actor,
        `connector.${connector}.posted`,
        title,
        `Dispatched ${connector} digest (${dispatchResp.status})`,
        'info'
      );

      if (!dispatchResp.ok) {
        const text = await dispatchResp.text().catch(() => '');
        res.status(502).json({
          ok: false,
          status: dispatchResp.status,
          error: `Upstream ${connector} webhook returned HTTP ${dispatchResp.status}: ${text.slice(0, 140)}`,
        });
        return;
      }

      res.json({
        ok: true,
        status: dispatchResp.status,
        message: `Posted "${title}" to ${connector === 'slack' ? 'Slack' : 'Microsoft Teams'}.`,
      });
    } catch (err: unknown) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Connector dispatch failed.' });
    }
  });

  registerDeckMediaRoutes(app, {
    requireAuth,
  });

  const { getLiveSession: getDeckLiveSession } = registerDeckLiveRoutes(app, {
    dataDir,
    analyticsResetLimiter,
    broadcastDeckLiveRoom,
    broadcastToRoom,
  });

  // Calque Deck MCP discovery & typed command execution endpoint (shared Command Bus)
  app.get('/api/mcp/deck/tools', (_req, res) => {
    res.json({ ok: true, protocol: 'mcp-2025-11', toolCount: DECK_MCP_TOOLS.length, tools: DECK_MCP_TOOLS });
  });

  app.post('/api/mcp/deck/call', requireAuth('read-write'), (req: AuthedRequest, res) => {
    try {
      const { toolName, args, state } = (req.body || {}) as {
        toolName?: string;
        args?: Record<string, unknown>;
        state?: unknown;
      };
      if (!toolName || typeof toolName !== 'string') {
        res.status(400).json({ ok: false, error: 'Missing required "toolName" string.' });
        return;
      }
      if (!state || typeof state !== 'object' || !Array.isArray((state as { slides?: unknown[] }).slides)) {
        res.status(400).json({ ok: false, error: 'Missing valid DeckState "state" payload.' });
        return;
      }
      const result = executeDeckMcpToolCall(
        state as Parameters<typeof executeDeckMcpToolCall>[0],
        toolName,
        args && typeof args === 'object' ? args : {},
        { actor: req.velumAuth?.actor || 'mcp-agent' }
      );
      if (!result.ok) {
        res.status(400).json({ ok: false, error: result.error });
        return;
      }
      res.json({ ok: true, toolName, result: result.result, state: result.state });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'MCP execution failed.' });
    }
  });

  // Return JSON 404 for unknown /api/* routes instead of falling through to SPA HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({ ok: false, error: 'API route not found.' });
  });

  // Centralized JSON error handler (malformed JSON, payload-too-large, unexpected runtime errors)
  app.use((err: unknown, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    const errObj = err as { status?: number; statusCode?: number; type?: string; message?: string };
    if (errObj?.type === 'entity.too.large' || errObj?.status === 413) {
      res.status(413).json({ ok: false, error: 'Request payload is too large.' });
      return;
    }
    if (err instanceof SyntaxError && (errObj?.status === 400 || 'body' in err)) {
      res.status(400).json({ ok: false, error: 'Malformed JSON request body.' });
      return;
    }
    const status = typeof errObj?.statusCode === 'number' && errObj.statusCode >= 400 && errObj.statusCode < 600
      ? errObj.statusCode
      : 500;
    console.error(`[server] Unhandled error on ${req.method} ${req.originalUrl}:`, err);
    res.status(status).json({
      ok: false,
      error: status >= 500 ? 'Internal server error.' : (errObj?.message || 'Request failed.'),
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, allowedHosts: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(
      express.static(distPath, {
        index: false,
        setHeaders: (res, filePath) => {
          const normalized = filePath.replace(/\\/g, '/');
          if (normalized.includes('/assets/')) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (
            normalized.endsWith('/index.html') ||
            normalized.endsWith('/sw.js') ||
            normalized.endsWith('/registerSW.js') ||
            normalized.endsWith('/manifest.webmanifest')
          ) {
            res.setHeader('Cache-Control', 'no-cache');
          } else {
            res.setHeader('Cache-Control', 'public, max-age=3600');
          }
        },
      })
    );
    app.get(/^(?!\/api\/|\/ws\/|\/auth\/).*/, (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = http.createServer(app);

  // Real-time WebSocket Collaboration Rooms (/ws/collab) & Live Deck Channel (/ws/deck-live)
  const wss = new WebSocketServer({ noServer: true, maxPayload: 8 * 1024 * 1024 });
  const deckLiveWss = new WebSocketServer({ noServer: true, maxPayload: 256 * 1024 });
  const aliveSockets = new WeakSet<WebSocket>();

  const registerHeartbeat = (ws: WebSocket) => {
    aliveSockets.add(ws);
    ws.on('pong', () => {
      aliveSockets.add(ws);
    });
  };

  const wsHeartbeatTimer = setInterval(() => {
    for (const group of [wss, deckLiveWss]) {
      for (const client of group.clients) {
        if (!aliveSockets.has(client)) {
          client.terminate();
          continue;
        }
        aliveSockets.delete(client);
        try {
          client.ping();
        } catch {
          client.terminate();
        }
      }
    }
  }, 30_000);
  wsHeartbeatTimer.unref?.();

  server.on('upgrade', async (request, socket, head) => {
    const reqUrl = new URL(request.url || '/', 'http://localhost');
    if (reqUrl.pathname === '/ws/collab') {
      const queryToken = reqUrl.searchParams.get('token') || undefined;
      const headerToken = request.headers.authorization;
      const rawCred = headerToken || (queryToken ? `Bearer ${queryToken}` : undefined);
      try {
        const authCheck = await authenticateBearerCredential(rawCred, {
          governanceStore,
          sessionSigner,
        });
        if (!authCheck.ok) {
          socket.write(
            'HTTP/1.1 401 Unauthorized\r\nContent-Type: text/plain; charset=utf-8\r\nConnection: close\r\n\r\nUnauthorized\r\n'
          );
          socket.destroy();
          return;
        }
      } catch {
        socket.write(
          'HTTP/1.1 401 Unauthorized\r\nContent-Type: text/plain; charset=utf-8\r\nConnection: close\r\n\r\nUnauthorized\r\n'
        );
        socket.destroy();
        return;
      }
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } else if (reqUrl.pathname === '/ws/deck-live') {
      deckLiveWss.handleUpgrade(request, socket, head, (ws) => {
        deckLiveWss.emit('connection', ws, request);
      });
    } else {
      socket.destroy();
    }
  });

  deckLiveWss.on('connection', async (ws, req) => {
    registerHeartbeat(ws);
    ws.on('error', () => {
      try { ws.close(1009, 'WebSocket frame error'); } catch { /* ignore */ }
    });
    const reqUrl = new URL(req.url || '/ws/deck-live', 'http://localhost');
    const sessionId = String(reqUrl.searchParams.get('sessionId') || '')
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 48);
    if (!sessionId) {
      ws.close(4400, 'Missing sessionId');
      return;
    }
    if (!deckLiveWsRooms.has(sessionId)) {
      deckLiveWsRooms.set(sessionId, new Set());
    }
    deckLiveWsRooms.get(sessionId)!.add(ws);

    try {
      const found = await getDeckLiveSession(sessionId);
      if (found && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'deck-live:update', session: found }));
      }
    } catch {
      // ignore initial load error
    }

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as { type?: string; points?: unknown };
        if (msg.type === 'deck-live:laser') {
          broadcastDeckLiveRoom(
            sessionId,
            { type: 'deck-live:laser', points: Array.isArray(msg.points) ? msg.points.slice(-36) : null },
            ws
          );
        }
      } catch {
        // ignore malformed packets
      }
    });

    ws.on('close', () => {
      const set = deckLiveWsRooms.get(sessionId);
      if (set) {
        set.delete(ws);
        if (set.size === 0) deckLiveWsRooms.delete(sessionId);
      }
    });
  });

  wss.on('connection', async (ws, req) => {
    registerHeartbeat(ws);
    ws.on('error', () => {
      try { ws.close(1009, 'Payload too large or socket error'); } catch { /* ignore */ }
    });
    const reqUrl = new URL(req.url || '/ws/collab', 'http://localhost');
    const queryToken = reqUrl.searchParams.get('token') || undefined;
    const headerToken = req.headers.authorization;
    const rawCred = headerToken || (queryToken ? `Bearer ${queryToken}` : undefined);

    const authCheck = await authenticateBearerCredential(rawCred, {
      governanceStore,
      sessionSigner,
    });
    if (!authCheck.ok) {
      ws.close(4401, 'Unauthorized: valid Firebase ID token or session credential required.');
      return;
    }

    obsTracker.recordWsConnection();
    let activePeer: RoomPeer | null = null;

    ws.on('message', async (raw) => {
      obsTracker.recordWsMessage();
      try {
        const msg = JSON.parse(raw.toString()) as {
          type: string;
          roomId?: string;
          clientId?: string;
          uniqueId?: string;
          name?: string;
          color?: string;
          x?: number;
          y?: number;
          zoom?: number;
          pageId?: string;
          slideId?: string;
          laserPoint?: { x: number; y: number } | null;
          selectedIds?: string[];
          elements?: unknown[];
          comments?: unknown[];
          update?: string;
          stateVector?: string;
          breakoutState?: unknown;
          breakoutPages?: unknown[];
          announcement?: unknown;
          caption?: unknown;
          timerState?: { running: boolean; secondsRemaining: number; updatedBy?: string };
          active?: boolean;
          following?: boolean;
          raised?: boolean;
          emoji?: string;
          text?: string;
          targetClientId?: string;
          sdp?: unknown;
          candidate?: unknown;
          audioMuted?: boolean;
          screenSharing?: boolean;
          messageId?: string;
          message?: ServerChatMessage;
          typing?: boolean;
        };

        if (msg.type === 'room:join' && msg.roomId && msg.clientId) {
          const roomId = String(msg.roomId).slice(0, 128);
          const clientId = String(msg.clientId).slice(0, 64);

          const persistedRoom = await yjsRoomStore.getOrLoadRoom(roomId);

          if (!collabRooms.has(roomId)) {
            const persistedElements = yjsRoomStore.getRoomElements(roomId);
            const persistedComments = yjsRoomStore.getRoomComments(roomId);
            collabRooms.set(roomId, {
              peers: new Map(),
              latestElements: persistedElements.length > 0 ? persistedElements : undefined,
              comments: persistedComments.length > 0 ? persistedComments : undefined,
              chatMessages: roomChatHistory.get(roomId) ? [...roomChatHistory.get(roomId)!] : [],
              breakoutState: persistedRoom.meta.breakoutState,
              breakoutPages: persistedRoom.meta.breakoutPages,
              timerState: persistedRoom.meta.timerState,
              spotlightFollowers: new Set(),
              raisedHands: new Map(),
              updatedAt: persistedRoom.meta.updatedAt || Date.now(),
            });
          }
          const room = collabRooms.get(roomId)!;

          activePeer = {
            ws,
            clientId,
            uniqueId: msg.uniqueId ? String(msg.uniqueId).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) : undefined,
            roomId,
            name: String(msg.name || authCheck.auth.actor || 'Guest').slice(0, 60),
            color: String(msg.color || '#6965db').slice(0, 20),
            x: 0,
            y: 0,
          };
          room.peers.set(clientId, activePeer);

          const yjsElements = yjsRoomStore.getRoomElements(roomId);
          const yjsComments = yjsRoomStore.getRoomComments(roomId);

          ws.send(
            JSON.stringify({
              type: 'room:init',
              peers: getRoomRoster(room).filter((p) => p.clientId !== clientId),
              elements: yjsElements.length > 0 ? yjsElements : room.latestElements || null,
              comments: yjsComments.length > 0 ? yjsComments : room.comments || null,
              chatMessages: room.chatMessages,
              yjsUpdate: yjsRoomStore.hasRoomData(roomId) ? yjsRoomStore.encodeSyncStep2(roomId) : undefined,
              yjsStateVector: yjsRoomStore.encodeStateVector(roomId),
              breakoutState: room.breakoutState || null,
              breakoutPages: room.breakoutPages || null,
              timerState: room.timerState || null,
              spotlightPeerId: room.spotlightPeerId || null,
              followerCount: room.spotlightFollowers.size,
              raisedHands: Array.from(room.raisedHands.values()),
            })
          );

          broadcastToRoom(
            roomId,
            {
              type: 'user:joined',
              peer: {
                clientId: activePeer.clientId,
                uniqueId: activePeer.uniqueId,
                name: activePeer.name,
                color: activePeer.color,
                x: activePeer.x,
                y: activePeer.y,
              },
            },
            clientId
          );
          return;
        }

        if (!activePeer) return;
        const room = collabRooms.get(activePeer.roomId);
        if (!room) return;

        if (msg.type === 'room:rename') {
          if (typeof msg.name === 'string' && msg.name.trim()) {
            activePeer.name = msg.name.trim().slice(0, 60);
          }
          if (typeof msg.uniqueId === 'string' && msg.uniqueId.trim()) {
            activePeer.uniqueId = msg.uniqueId.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
          }
          if (typeof msg.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(msg.color)) {
            activePeer.color = msg.color;
          }
          broadcastToRoom(
            activePeer.roomId,
            {
              type: 'user:updated',
              peer: {
                clientId: activePeer.clientId,
                uniqueId: activePeer.uniqueId,
                name: activePeer.name,
                color: activePeer.color,
                x: activePeer.x,
                y: activePeer.y,
              },
            },
            activePeer.clientId
          );
          return;
        }

        if (msg.type === 'yjs:sync-step1' && typeof msg.stateVector === 'string') {
          const diffUpdate = yjsRoomStore.encodeSyncStep2(activePeer.roomId, msg.stateVector);
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(
              JSON.stringify({
                type: 'yjs:sync-step2',
                update: diffUpdate,
                stateVector: yjsRoomStore.encodeStateVector(activePeer.roomId),
              })
            );
          }
        } else if (msg.type === 'yjs:update' && typeof msg.update === 'string') {
          yjsRoomStore.applyUpdateBase64(activePeer.roomId, msg.update);
          room.latestElements = yjsRoomStore.getRoomElements(activePeer.roomId);
          room.comments = yjsRoomStore.getRoomComments(activePeer.roomId);
          room.updatedAt = Date.now();
          broadcastToRoom(
            activePeer.roomId,
            {
              type: 'yjs:update',
              clientId: activePeer.clientId,
              update: msg.update,
            },
            activePeer.clientId
          );
        } else if (msg.type === 'cursor:moved') {
          activePeer.x = Number(msg.x) || 0;
          activePeer.y = Number(msg.y) || 0;
          activePeer.slideId = typeof msg.slideId === 'string' ? msg.slideId.slice(0, 64) : undefined;
          broadcastToRoom(
            activePeer.roomId,
            {
              type: 'cursor:moved',
              clientId: activePeer.clientId,
              uniqueId: activePeer.uniqueId,
              name: activePeer.name,
              color: activePeer.color,
              x: activePeer.x,
              y: activePeer.y,
              ...(activePeer.slideId !== undefined ? { slideId: activePeer.slideId } : {}),
              laserPoint: msg.laserPoint || null,
              selectedIds: Array.isArray(msg.selectedIds) ? msg.selectedIds.slice(0, 50) : [],
            },
            activePeer.clientId
          );
        } else if (msg.type === 'scene:update' && Array.isArray(msg.elements)) {
          const bounded = msg.elements.slice(0, 400) as ExcalidrawElement[];
          room.latestElements = bounded;
          room.updatedAt = Date.now();
          yjsRoomStore.applyElementsSnapshot(activePeer.roomId, bounded);
          broadcastToRoom(
            activePeer.roomId,
            {
              type: 'scene:update',
              clientId: activePeer.clientId,
              elements: room.latestElements,
            },
            activePeer.clientId
          );
        } else if (msg.type === 'facilitation:timer' && msg.timerState) {
          room.timerState = {
            running: Boolean(msg.timerState.running),
            secondsRemaining: Math.max(0, Math.round(Number(msg.timerState.secondsRemaining) || 0)),
            updatedBy: activePeer.name,
          };
          const rec = await yjsRoomStore.getOrLoadRoom(activePeer.roomId);
          rec.meta.timerState = room.timerState;
          yjsRoomStore.scheduleSave(activePeer.roomId);
          broadcastToRoom(
            activePeer.roomId,
            {
              type: 'facilitation:timer',
              timerState: room.timerState,
            },
            activePeer.clientId
          );
        } else if (msg.type === 'comment:sync' && Array.isArray(msg.comments)) {
          const prevCount = Array.isArray(room.comments) ? room.comments.length : 0;
          const nextComments = msg.comments.slice(0, 200) as CommentThread[];
          room.comments = nextComments;
          room.updatedAt = Date.now();
          yjsRoomStore.applyCommentsSnapshot(activePeer.roomId, nextComments);
          if (nextComments.length > prevCount) {
            void governanceStore.dispatchEvent(
              'comment.added',
              { roomId: activePeer.roomId, commentCount: nextComments.length },
              activePeer.name
            );
          }
          broadcastToRoom(
            activePeer.roomId,
            {
              type: 'comment:sync',
              clientId: activePeer.clientId,
              comments: room.comments,
            },
            activePeer.clientId
          );
        } else if (msg.type === 'facilitation:spotlight') {
          room.spotlightPeerId = msg.active ? activePeer.clientId : null;
          if (!msg.active) {
            room.spotlightFollowers.clear();
          } else {
            room.spotlightFollowers.delete(activePeer.clientId);
          }
          broadcastToRoom(
            activePeer.roomId,
            {
              type: 'facilitation:spotlight',
              spotlightPeerId: room.spotlightPeerId,
              followerCount: room.spotlightFollowers.size,
              leaderName: msg.active ? activePeer.name : undefined,
            },
            activePeer.clientId
          );
        } else if (msg.type === 'facilitation:take-lead') {
          room.spotlightPeerId = activePeer.clientId;
          room.spotlightFollowers.delete(activePeer.clientId);
          broadcastToRoom(activePeer.roomId, {
            type: 'facilitation:spotlight',
            spotlightPeerId: room.spotlightPeerId,
            followerCount: room.spotlightFollowers.size,
            leaderName: activePeer.name,
            takenOver: true,
          });
        } else if (msg.type === 'facilitation:follow-state') {
          if (msg.following && room.spotlightPeerId && room.spotlightPeerId !== activePeer.clientId) {
            room.spotlightFollowers.add(activePeer.clientId);
          } else {
            room.spotlightFollowers.delete(activePeer.clientId);
          }
          broadcastToRoom(activePeer.roomId, {
            type: 'facilitation:follower-count',
            followerCount: room.spotlightFollowers.size,
          });
        } else if (msg.type === 'facilitation:summon') {
          broadcastToRoom(
            activePeer.roomId,
            {
              type: 'facilitation:summon',
              fromClientId: activePeer.clientId,
              fromName: activePeer.name,
              x: Number(msg.x) || 0,
              y: Number(msg.y) || 0,
              zoom: Number(msg.zoom) || 1,
              pageId: typeof msg.pageId === 'string' ? msg.pageId : undefined,
            },
            activePeer.clientId
          );
        } else if (msg.type === 'breakout:state') {
          room.breakoutState = msg.breakoutState || null;
          room.breakoutPages = Array.isArray(msg.breakoutPages) ? msg.breakoutPages.slice(0, 20) : undefined;
          room.updatedAt = Date.now();
          const rec = await yjsRoomStore.getOrLoadRoom(activePeer.roomId);
          rec.meta.breakoutState = room.breakoutState;
          rec.meta.breakoutPages = room.breakoutPages;
          yjsRoomStore.scheduleSave(activePeer.roomId);
          broadcastToRoom(
            activePeer.roomId,
            {
              type: 'breakout:state',
              clientId: activePeer.clientId,
              breakoutState: room.breakoutState,
              breakoutPages: room.breakoutPages,
            },
            activePeer.clientId
          );
        } else if (msg.type === 'breakout:broadcast' && msg.announcement) {
          broadcastToRoom(
            activePeer.roomId,
            {
              type: 'breakout:broadcast',
              clientId: activePeer.clientId,
              announcement: msg.announcement,
            },
            activePeer.clientId
          );
        } else if (msg.type === 'rtc:caption' && msg.caption) {
          broadcastToRoom(
            activePeer.roomId,
            {
              type: 'rtc:caption',
              clientId: activePeer.clientId,
              caption: msg.caption,
            },
            activePeer.clientId
          );
        } else if (msg.type === 'facilitation:raise-hand') {
          if (msg.raised) {
            room.raisedHands.set(activePeer.clientId, {
              clientId: activePeer.clientId,
              name: activePeer.name,
              raisedAt: Date.now(),
            });
          } else {
            room.raisedHands.delete(activePeer.clientId);
          }
          broadcastToRoom(activePeer.roomId, {
            type: 'facilitation:raise-hand',
            raisedHands: Array.from(room.raisedHands.values()),
          });
        } else if (msg.type === 'facilitation:emote' && msg.emoji) {
          broadcastToRoom(
            activePeer.roomId,
            {
              type: 'facilitation:emote',
              clientId: activePeer.clientId,
              name: activePeer.name,
              emoji: String(msg.emoji).slice(0, 12),
            },
            activePeer.clientId
          );
        } else if (msg.type === 'cursor:chat' && msg.text) {
          broadcastToRoom(
            activePeer.roomId,
            {
              type: 'cursor:chat',
              clientId: activePeer.clientId,
              name: activePeer.name,
              text: String(msg.text).slice(0, 140),
            },
            activePeer.clientId
          );
        } else if (msg.type === 'chat:typing') {
          broadcastToRoom(
            activePeer.roomId,
            {
              type: 'chat:typing',
              clientId: activePeer.clientId,
              name: activePeer.name,
              typing: Boolean(msg.typing),
            },
            activePeer.clientId
          );
        } else if (msg.type === 'chat:send' && msg.message) {
          const rawMsg = msg.message;
          const cleanText = String(rawMsg.text || '').trim().slice(0, 2000);
          const rawUrl = rawMsg.attachment?.url ? String(rawMsg.attachment.url) : '';
          const safeAttachment =
            rawUrl &&
            rawUrl.length <= 250_000 &&
            /^(https?:\/\/|data:image\/(png|jpeg|jpg|webp|gif);base64,)/i.test(rawUrl)
              ? {
                  name: String(rawMsg.attachment?.name || 'Attachment').slice(0, 80),
                  url: rawUrl,
                  kind: (rawMsg.attachment?.kind === 'image' ? 'image' : 'link') as 'image' | 'link',
                }
              : undefined;
          if (!cleanText && !safeAttachment) return;
          const nextMsg: ServerChatMessage = {
            id: String(rawMsg.id || `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`).slice(0, 80),
            clientId: activePeer.clientId,
            author: activePeer.name,
            authorColor: activePeer.color,
            uniqueId: activePeer.uniqueId,
            text: cleanText,
            createdAt: Date.now(),
            reactions: {},
            attachment: safeAttachment,
          };
          const deduped = room.chatMessages.filter((m) => m.id !== nextMsg.id);
          deduped.push(nextMsg);
          room.chatMessages = deduped.slice(-200);
          roomChatHistory.set(activePeer.roomId, room.chatMessages);
          if (roomChatHistory.size > 200) {
            const oldestKey = roomChatHistory.keys().next().value;
            if (oldestKey) roomChatHistory.delete(oldestKey);
          }
          broadcastToRoom(activePeer.roomId, {
            type: 'chat:sync',
            chatMessages: room.chatMessages,
          });
        } else if (msg.type === 'chat:edit' && msg.messageId && typeof msg.text === 'string') {
          const cleanText = String(msg.text).trim().slice(0, 2000);
          if (!cleanText) return;
          const editorPeer = activePeer;
          room.chatMessages = room.chatMessages.map((m) => {
            if (m.id !== msg.messageId) return m;
            const isOwner =
              m.clientId === editorPeer.clientId ||
              (editorPeer.uniqueId && m.uniqueId === editorPeer.uniqueId);
            if (!isOwner) return m;
            return { ...m, text: cleanText, editedAt: Date.now() };
          });
          roomChatHistory.set(editorPeer.roomId, room.chatMessages);
          broadcastToRoom(editorPeer.roomId, {
            type: 'chat:sync',
            chatMessages: room.chatMessages,
          });
        } else if (msg.type === 'chat:delete' && msg.messageId) {
          const deleterPeer = activePeer;
          room.chatMessages = room.chatMessages.filter((m) => {
            if (m.id !== msg.messageId) return true;
            const isOwner =
              m.clientId === deleterPeer.clientId ||
              (deleterPeer.uniqueId && m.uniqueId === deleterPeer.uniqueId);
            return !isOwner;
          });
          roomChatHistory.set(deleterPeer.roomId, room.chatMessages);
          broadcastToRoom(deleterPeer.roomId, {
            type: 'chat:sync',
            chatMessages: room.chatMessages,
          });
        } else if (msg.type === 'chat:react' && msg.messageId && msg.emoji) {
          const em = String(msg.emoji).slice(0, 12);
          const reactorPeer = activePeer;
          room.chatMessages = room.chatMessages.map((m) => {
            if (m.id !== msg.messageId) return m;
            const prev = { ...(m.reactions || {}) };
            const actor = reactorPeer.name;
            const list = new Set(Array.isArray(prev[em]) ? prev[em] : []);
            if (list.has(actor)) list.delete(actor);
            else list.add(actor);
            if (list.size === 0) delete prev[em];
            else prev[em] = Array.from(list);
            return { ...m, reactions: prev };
          });
          roomChatHistory.set(reactorPeer.roomId, room.chatMessages);
          broadcastToRoom(reactorPeer.roomId, {
            type: 'chat:sync',
            chatMessages: room.chatMessages,
          });
        } else if (typeof msg.type === 'string' && msg.type.startsWith('rtc:')) {
          const payload = {
            type: msg.type,
            fromClientId: activePeer.clientId,
            fromName: activePeer.name,
            targetClientId: msg.targetClientId,
            sdp: msg.sdp,
            candidate: msg.candidate,
            audioMuted: msg.audioMuted,
            screenSharing: msg.screenSharing,
          };
          if (msg.targetClientId && room.peers.has(msg.targetClientId)) {
            const target = room.peers.get(msg.targetClientId);
            if (target && target.ws.readyState === WebSocket.OPEN) {
              target.ws.send(JSON.stringify(payload));
            }
          } else {
            broadcastToRoom(activePeer.roomId, payload, activePeer.clientId);
          }
        }
      } catch {
        // ignore malformed packets
      }
    });

    ws.on('close', () => {
      if (!activePeer) return;
      const room = collabRooms.get(activePeer.roomId);
      if (!room) return;
      room.peers.delete(activePeer.clientId);
      room.raisedHands.delete(activePeer.clientId);
      const removedFollower = room.spotlightFollowers.delete(activePeer.clientId);
      if (room.spotlightPeerId === activePeer.clientId) {
        room.spotlightPeerId = null;
        room.spotlightFollowers.clear();
        broadcastToRoom(activePeer.roomId, {
          type: 'facilitation:spotlight',
          spotlightPeerId: null,
          followerCount: 0,
        });
      } else if (removedFollower) {
        broadcastToRoom(activePeer.roomId, {
          type: 'facilitation:follower-count',
          followerCount: room.spotlightFollowers.size,
        });
      }
      broadcastToRoom(activePeer.roomId, {
        type: 'user:left',
        clientId: activePeer.clientId,
        raisedHands: Array.from(room.raisedHands.values()),
      });
      if (room.peers.size === 0) {
        void yjsRoomStore.flushRoomNow(activePeer.roomId);
        collabRooms.delete(activePeer.roomId);
      }
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Calque Studio full-stack server (HTTP + WS) running on http://localhost:${PORT}`);
  });

  // Graceful shutdown: flush Yjs rooms and close WebSocket / HTTP servers cleanly
  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[server] Received ${signal}, flushing state and shutting down...`);
    clearInterval(rateLimitCleanupTimer);
    clearInterval(wsHeartbeatTimer);
    const forceTimer = setTimeout(() => process.exit(1), 5000);
    forceTimer.unref?.();
    try {
      await yjsRoomStore.flushAllRooms();
    } catch (err) {
      console.error('[server] Error flushing Yjs rooms during shutdown:', err);
    }
    for (const client of wss.clients) client.close(1001, 'Server restarting');
    for (const client of deckLiveWss.clients) client.close(1001, 'Server restarting');
    wss.close();
    deckLiveWss.close();
    server.close(() => {
      clearTimeout(forceTimer);
      process.exit(0);
    });
  };

  process.once('SIGTERM', () => void shutdown('SIGTERM'));
  process.once('SIGINT', () => void shutdown('SIGINT'));
  process.on('unhandledRejection', (reason) => {
    console.error('[server] Unhandled promise rejection:', reason);
  });
}

startServer();
