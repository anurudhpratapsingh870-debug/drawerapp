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
import { safeAtomicWriteFile } from './src/utils/serverAtomicWrite.ts';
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
  getOAuthSessionSummary,
  getProviderSessionRecord,
  getRedirectUri,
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
import { scanCloudResources, detectDriftBetweenInventoryAndDiagram } from './src/utils/cloudScannerEngine.ts';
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
  fallbackModel = 'gemini-3.5-flash-lite'
): Promise<T> {
  try {
    return await withGeminiRetry(() => fn(primaryModel), 1);
  } catch (err) {
    if (isRetryableGeminiError(err) && primaryModel !== fallbackModel) {
      return await withGeminiRetry(() => fn(fallbackModel), 1);
    }
    throw err;
  }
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
  roomId: string;
  name: string;
  color: string;
  x: number;
  y: number;
}

interface CollabRoom {
  peers: Map<string, RoomPeer>;
  latestElements?: unknown[];
  comments?: unknown[];
  breakoutState?: unknown;
  breakoutPages?: unknown[];
  timerState?: { running: boolean; secondsRemaining: number; updatedBy?: string };
  spotlightPeerId?: string | null;
  spotlightFollowers: Set<string>;
  raisedHands: Map<string, { clientId: string; name: string; raisedAt: number }>;
  updatedAt: number;
}

const collabRooms = new Map<string, CollabRoom>();
const deckLiveWsRooms = new Map<string, Set<WebSocket>>();

function broadcastDeckLiveRoom(sessionId: string, payload: unknown, excludeWs?: WebSocket) {
  const peers = deckLiveWsRooms.get(sessionId);
  if (!peers || peers.size === 0) return;
  const serialized = JSON.stringify(payload);
  for (const peerWs of peers) {
    if (peerWs === excludeWs) continue;
    if (peerWs.readyState === WebSocket.OPEN) {
      peerWs.send(serialized);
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
      peer.ws.send(serialized);
    }
  }
}

function getRoomRoster(room: CollabRoom) {
  return Array.from(room.peers.values()).map((p) => ({
    clientId: p.clientId,
    name: p.name,
    color: p.color,
    x: p.x,
    y: p.y,
  }));
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=(), payment=(), usb=()');
    next();
  });
  app.use(cookieParser());
  app.use(express.json({ limit: '16mb' }));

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

  const dataDir = path.resolve(__dirname, '.velum-data');
  const workspaceStateFile = path.join(dataDir, 'workspace.json');
  const governanceStore = new ServerGovernanceStore(dataDir);
  const yjsRoomStore = new ServerYjsRoomStore(dataDir);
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

  let workspaceWriteQueue: Promise<void> = Promise.resolve();

  async function writePersistedWorkspace(payload: PersistedWorkspacePayload): Promise<void> {
    const serialized = JSON.stringify(payload);
    const run = () => safeAtomicWriteFile(workspaceStateFile, serialized, 0o600);
    const next = workspaceWriteQueue.then(run, run);
    workspaceWriteQueue = next.catch(() => {});
    return next;
  }

  app.post('/api/auth/guest', guestAuthLimiter, async (req, res) => {
    try {
      const label =
        typeof req.body?.name === 'string' && req.body.name.trim()
          ? req.body.name.trim().slice(0, 60)
          : 'Local Workspace User';
      const issued = await sessionSigner.issueGuestToken(label);
      res.json({ ok: true, ...issued });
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
      const existing = await readPersistedWorkspace();
      const nextPayload: PersistedWorkspacePayload = {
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
      await writePersistedWorkspace(nextPayload);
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
        res.status(400).json({ ok: false, error: checked.error });
        return;
      }

      await writePersistedWorkspace(checked.payload);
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
      const existing = await readPersistedWorkspace();
      if (!existing) {
        res.json({ ok: true, sceneId: routeSceneId, deleted: false, updatedAt: new Date().toISOString() });
        return;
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
      res.json({ ok: true, sceneId: routeSceneId, deleted, updatedAt });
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
        })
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
        })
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

      const prompt = typeof body.prompt === 'string' ? body.prompt.trim().slice(0, 4000) : '';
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
      const existingNodes = Array.isArray(body.existingNodes) ? body.existingNodes.slice(0, 80) : [];
      const existingEdges = Array.isArray(body.existingEdges) ? body.existingEdges.slice(0, 120) : [];
      const selectedIds = Array.isArray(body.selectedIds) ? body.selectedIds.slice(0, 40) : [];

      const modeGuidance =
        workspaceMode === 'sketch'
          ? 'Minimal Sketch Mode: favor lo-fi wireframe blocks, callouts, and expressive vector shapes (diamond, ellipse, rectangle, callout).'
          : workspaceMode === 'workshop'
          ? 'Collab Workshop Mode: favor colorful sticky notes (sticky), 2x2 matrices (matrix), and checklist action cards (checklist).'
          : 'Architecture Pro Studio Mode: favor C4 multi-slot cards (c4), cloud/infra nodes (gateway, service, database, cache, queue), VPC boundaries (vpc), and elbow connectors.';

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
        })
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
        })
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
        })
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
          })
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
          })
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
        })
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
        // Default to gemini-4-hydrogen (upgrade any legacy 2.5/1.5 defaults automatically)
        const requestedModel = (aiConfig.model || '').trim();
        const modelName =
          !requestedModel || /^gemini-(1\.5|2\.0|2\.5)/i.test(requestedModel)
            ? 'gemini-4-hydrogen'
            : requestedModel;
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

              const resp = await withGeminiRetry(() =>
                ai.models.generateContent({
                  model: modelName,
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
                })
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
            const resp = await withGeminiRetry(() =>
              ai.models.generateContent({
                model: modelName,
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
              })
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
            const resp = await withGeminiRetry(() =>
              ai.models.generateContent({
                model: modelName,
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
              })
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
            const resp = await withGeminiRetry(() =>
              ai.models.generateContent({
                model: modelName,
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
              })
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
            const resp = await withGeminiRetry(() =>
              ai.models.generateContent({
                model: modelName,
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
              })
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
            const resp = await withGeminiRetry(() =>
              ai.models.generateContent({
                model: modelName,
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
              })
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
            const resp = await withGeminiRetry(() =>
              ai.models.generateContent({
                model: modelName,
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
              })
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

  // POST /api/ai/studio-assist — Structured Gemini Interactions API for Calque Studio Co-Planners & Triage
  app.post('/api/ai/studio-assist', aiAssistLimiter, async (req, res) => {
    const aiAuth = await resolveAuthorizedAiClient();
    if (!aiAuth.ok) {
      res.status(aiAuth.status).json({
        ok: false,
        error: aiAuth.error,
      });
      return;
    }
    const ai = aiAuth.ai;

    const action = typeof req.body?.action === 'string' ? req.body.action.trim() : '';
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim().slice(0, 3000) : '';

    if (action === 'plan-coplanner') {
      if (!prompt) {
        res.status(400).json({ ok: false, error: 'An initiative goal prompt is required.' });
        return;
      }
      const squads = Array.isArray(req.body?.squads) ? req.body.squads.slice(0, 8) : [];
      const startWeek = Math.max(0, Math.min(10, Number(req.body?.startWeek) || 1));
      const squadSummary = squads
        .map((s: Record<string, unknown>) => `${String(s.id || 'sq_platform')} (${String(s.name || 'Squad')})`)
        .join(', ');

      try {
        const interaction = await withGeminiRetry(() =>
          ai.interactions.create({
            model: 'gemini-4-hydrogen',
            store: false,
            system_instruction:
              'You are a Principal Technical Program Manager decomposing an initiative into 5 realistic, finish-to-start dependency-linked delivery items (1 RFC task, 2 parallel implementation epics, 1 QA/security task, 1 launch milestone). Use only the provided squad IDs and ensure startWeek + durationWeeks of blockers never exceed dependent startWeek.',
            input: `Initiative Goal: ${prompt}\nStart Week Index (0-based): ${startWeek}\nAvailable Squads: ${squadSummary || 'sq_platform (Core Platform), sq_product (Product Experience)'}\nReturn JSON with items array.`,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  summary: { type: 'string' },
                  items: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        tempId: { type: 'string' },
                        title: { type: 'string' },
                        description: { type: 'string' },
                        kind: { type: 'string', enum: ['epic', 'task', 'milestone'] },
                        priority: { type: 'string', enum: ['p0', 'p1', 'p2', 'p3'] },
                        squadId: { type: 'string' },
                        owner: { type: 'string' },
                        startWeekOffset: { type: 'number' },
                        durationWeeks: { type: 'number' },
                        points: { type: 'number' },
                        dependsOnTempIds: { type: 'array', items: { type: 'string' } },
                        reach: { type: 'number' },
                        impact: { type: 'number' },
                        confidence: { type: 'number' },
                        effort: { type: 'number' },
                        subtasks: { type: 'array', items: { type: 'string' } },
                      },
                      required: [
                        'tempId',
                        'title',
                        'description',
                        'kind',
                        'priority',
                        'squadId',
                        'owner',
                        'startWeekOffset',
                        'durationWeeks',
                        'points',
                        'dependsOnTempIds',
                      ],
                    },
                  },
                },
                required: ['summary', 'items'],
              },
            },
          })
        );

        const rawText = (interaction as unknown as { output_text?: string }).output_text || '';
        const parsed = JSON.parse(rawText);
        res.json({ ok: true, model: 'gemini-4-hydrogen', result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gemini plan co-planner failed.',
        });
      }
      return;
    }

    if (action === 'plan-triage') {
      const item = req.body?.item as Record<string, unknown> | undefined;
      const squads = Array.isArray(req.body?.squads) ? req.body.squads.slice(0, 8) : [];
      const backlog = Array.isArray(req.body?.backlog) ? req.body.backlog.slice(0, 20) : [];
      if (!item || typeof item.title !== 'string') {
        res.status(400).json({ ok: false, error: 'A triage item with title is required.' });
        return;
      }

      try {
        const interaction = await withGeminiRetry(() =>
          ai.interactions.create({
            model: 'gemini-4-hydrogen',
            store: false,
            system_instruction:
              'You are an Engineering Triage Lead. Recommend the best squadId, priority (p0..p3), story points (1,2,3,5,8,13), owner, concise rationale, and any duplicate key from existing backlog items.',
            input: `Incoming Triage Item:\nTitle: ${String(item.title)}\nDescription: ${String(item.description || '')}\nSource: ${String(item.sourceChannel || 'Intake')}\n\nSquads: ${JSON.stringify(squads)}\nExisting Backlog: ${JSON.stringify(backlog)}`,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  recommendedSquadId: { type: 'string' },
                  recommendedPriority: { type: 'string', enum: ['p0', 'p1', 'p2', 'p3'] },
                  recommendedPoints: { type: 'number' },
                  recommendedOwner: { type: 'string' },
                  possibleDuplicateKey: { type: 'string' },
                  rationale: { type: 'string' },
                },
                required: [
                  'recommendedSquadId',
                  'recommendedPriority',
                  'recommendedPoints',
                  'recommendedOwner',
                  'rationale',
                ],
              },
            },
          })
        );

        const rawText = (interaction as unknown as { output_text?: string }).output_text || '';
        const parsed = JSON.parse(rawText);
        res.json({ ok: true, model: 'gemini-4-hydrogen', result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gemini triage assistant failed.',
        });
      }
      return;
    }

    if (action === 'frame-generate-flow') {
      const preset =
        req.body?.preset === 'desktop' || req.body?.preset === 'tablet' ? req.body.preset : 'mobile';
      const includeStateMatrix = Boolean(req.body?.includeStateMatrix);
      const workspaceContext =
        typeof req.body?.workspaceContext === 'string'
          ? req.body.workspaceContext.slice(0, 1800)
          : '';
      const imageDataUrl =
        typeof req.body?.imageDataUrl === 'string' && req.body.imageDataUrl.startsWith('data:image/')
          ? req.body.imageDataUrl.slice(0, 6_000_000)
          : '';
      if (!prompt && !imageDataUrl) {
        res.status(400).json({
          ok: false,
          error: 'Provide a UI flow prompt or upload a wireframe sketch image.',
        });
        return;
      }

      try {
        const screenCountHint = includeStateMatrix
          ? 'Return 4 screens: the primary flow (2 screens) plus synchronized Loading/Empty State and Error/Recovery State screens.'
          : 'Return 2 to 3 complete, production-ready screens covering the full journey.';
        const ctxHint = workspaceContext
          ? `\nUse these real entities/labels from the user's workspace (do NOT use lorem ipsum):\n${workspaceContext}\n`
          : '';
        const textInstruction = `Design realistic, cohesive ${preset} product screens for: "${prompt || 'Uploaded UI wireframe sketch'}".
${screenCountHint}${ctxHint}
Each screen should include 6 to 12 UI components chosen from: navbar, hero, button, input, card, metric, list, tabs, avatar, modal, sidebar, table, toast, tabbar, icon, custom_html.
When a bespoke widget (e.g., pricing tier matrix, analytics sparkline, stepper, checkout breakdown, skeleton loader, or interactive card) exceeds standard presets, use type="custom_html" with crisp semantic HTML + inline Tailwind/style using var(--frame-surface), var(--frame-surface-alt), var(--frame-ink), var(--frame-muted), var(--frame-border), var(--frame-accent), var(--frame-accent-text). Never emit <script> tags or inline event handlers.
Ensure Screen 1 has a clear primary CTA button leading to Screen 2.`;

        const inputPayload: unknown = imageDataUrl
          ? (() => {
              const match = imageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
              if (!match) return textInstruction;
              return [
                { type: 'text', text: textInstruction },
                { type: 'image', mime_type: match[1], data: match[2] },
              ];
            })()
          : textInstruction;

        const interaction = await withGeminiRetry(() =>
          ai.interactions.create({
            model: 'gemini-4-hydrogen',
            store: false,
            system_instruction:
              'You are a Principal Product Designer building AI-native, token-bound multi-screen UI artboards. Keep copy crisp, domain-authentic, accessible, and never emit script tags or inline JS handlers inside customHtml.',
            input: inputPayload as string,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  summary: { type: 'string' },
                  screens: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        name: { type: 'string' },
                        nodes: {
                          type: 'array',
                          items: {
                            type: 'object',
                            properties: {
                              type: {
                                type: 'string',
                                enum: [
                                  'navbar',
                                  'hero',
                                  'button',
                                  'input',
                                  'card',
                                  'metric',
                                  'list',
                                  'tabs',
                                  'avatar',
                                  'modal',
                                  'sidebar',
                                  'table',
                                  'toast',
                                  'tabbar',
                                  'icon',
                                  'custom_html',
                                ],
                              },
                              label: { type: 'string' },
                              sublabel: { type: 'string' },
                              variant: {
                                type: 'string',
                                enum: ['primary', 'secondary', 'surface', 'pastel'],
                              },
                              height: { type: 'number' },
                              customHtml: { type: 'string' },
                              items: { type: 'array', items: { type: 'string' } },
                            },
                            required: ['type', 'label', 'variant'],
                          },
                        },
                      },
                      required: ['name', 'nodes'],
                    },
                  },
                },
                required: ['summary', 'screens'],
              },
            },
          })
        );

        const rawText = (interaction as unknown as { output_text?: string }).output_text || '';
        const parsed = JSON.parse(rawText);
        res.json({ ok: true, model: 'gemini-4-hydrogen', result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gemini Frame UI generation failed.',
        });
      }
      return;
    }

    if (action === 'frame-copy-polish') {
      const mode =
        req.body?.mode === 'stress-de' || req.body?.mode === 'concise'
          ? req.body.mode
          : 'realistic';
      const nodes = Array.isArray(req.body?.nodes) ? req.body.nodes.slice(0, 60) : [];
      if (nodes.length === 0) {
        res.status(400).json({ ok: false, error: 'Artboard nodes are required.' });
        return;
      }

      try {
        const modePrompt =
          mode === 'stress-de'
            ? 'Translate and expand all UI labels/sublabels into realistic German product copy (30% longer) to stress-test layout truncation.'
            : mode === 'concise'
            ? 'Tighten all UI labels and sublabels to crisp, high-clarity microcopy.'
            : 'Replace placeholder copy with realistic, cohesive B2B SaaS product content matching the screen context.';

        const interaction = await withGeminiRetry(() =>
          ai.interactions.create({
            model: 'gemini-4-hydrogen',
            store: false,
            system_instruction:
              'You are a Senior UX Writer updating UI component labels while keeping exact node IDs unchanged.',
            input: `${modePrompt}\n\nNodes:\n${JSON.stringify(nodes)}`,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  updates: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        id: { type: 'string' },
                        label: { type: 'string' },
                        sublabel: { type: 'string' },
                      },
                      required: ['id', 'label'],
                    },
                  },
                },
                required: ['updates'],
              },
            },
          })
        );

        const rawText = (interaction as unknown as { output_text?: string }).output_text || '';
        const parsed = JSON.parse(rawText);
        res.json({ ok: true, model: 'gemini-4-hydrogen', result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gemini UX copy rewrite failed.',
        });
      }
      return;
    }

    if (action === 'frame-copilot-edit') {
      const targetArtboardId =
        typeof req.body?.targetArtboardId === 'string' ? req.body.targetArtboardId : '';
      const selectedNodeId =
        typeof req.body?.selectedNodeId === 'string' ? req.body.selectedNodeId : '';
      const artboardsSummary = Array.isArray(req.body?.artboards)
        ? req.body.artboards.slice(0, 8)
        : [];
      const workspaceContext =
        typeof req.body?.workspaceContext === 'string'
          ? req.body.workspaceContext.slice(0, 1500)
          : '';
      if (!prompt) {
        res.status(400).json({ ok: false, error: 'Enter a design edit instruction.' });
        return;
      }

      try {
        const ctxNote = workspaceContext ? `\nWorkspace context:\n${workspaceContext}\n` : '';
        const interaction = await withGeminiRetry(() =>
          ai.interactions.create({
            model: 'gemini-4-hydrogen',
            store: false,
            system_instruction:
              'You are an AI-Native Product Design Copilot emitting a minimal, non-destructive JSON patch for Calque Frame. Never delete unrelated nodes. Use type="custom_html" with clean semantic HTML/SVG and CSS variables (var(--frame-surface), var(--frame-surface-alt), var(--frame-ink), var(--frame-muted), var(--frame-border), var(--frame-accent), var(--frame-accent-text)) whenever the user asks for bespoke widgets (pricing cards, charts, steppers, skeletons, date pickers, KPI grids). Never include <script> tags or inline on*= event handlers.',
            input: `Instruction: "${prompt}"\nTarget artboard: "${targetArtboardId}"\nSelected node: "${selectedNodeId || 'none'}"${ctxNote}\nCurrent artboards:\n${JSON.stringify(artboardsSummary).slice(0, 9000)}`,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  summary: { type: 'string' },
                  targetArtboardId: { type: 'string' },
                  addNodes: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        type: {
                          type: 'string',
                          enum: [
                            'navbar', 'hero', 'button', 'input', 'card', 'metric',
                            'list', 'tabs', 'avatar', 'modal', 'sidebar', 'table',
                            'toast', 'tabbar', 'icon', 'custom_html',
                          ],
                        },
                        label: { type: 'string' },
                        sublabel: { type: 'string' },
                        variant: { type: 'string', enum: ['primary', 'secondary', 'surface', 'pastel'] },
                        height: { type: 'number' },
                        customHtml: { type: 'string' },
                        aiPrompt: { type: 'string' },
                        items: { type: 'array', items: { type: 'string' } },
                      },
                      required: ['type', 'label'],
                    },
                  },
                  updateNodes: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        id: { type: 'string' },
                        type: {
                          type: 'string',
                          enum: [
                            'navbar', 'hero', 'button', 'input', 'card', 'metric',
                            'list', 'tabs', 'avatar', 'modal', 'sidebar', 'table',
                            'toast', 'tabbar', 'icon', 'custom_html',
                          ],
                        },
                        label: { type: 'string' },
                        sublabel: { type: 'string' },
                        variant: { type: 'string', enum: ['primary', 'secondary', 'surface', 'pastel'] },
                        height: { type: 'number' },
                        customHtml: { type: 'string' },
                        aiPrompt: { type: 'string' },
                        items: { type: 'array', items: { type: 'string' } },
                      },
                      required: ['id'],
                    },
                  },
                  removeNodeIds: { type: 'array', items: { type: 'string' } },
                  addArtboards: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        name: { type: 'string' },
                        nodes: {
                          type: 'array',
                          items: {
                            type: 'object',
                            properties: {
                              type: {
                                type: 'string',
                                enum: [
                                  'navbar', 'hero', 'button', 'input', 'card', 'metric',
                                  'list', 'tabs', 'avatar', 'modal', 'sidebar', 'table',
                                  'toast', 'tabbar', 'icon', 'custom_html',
                                ],
                              },
                              label: { type: 'string' },
                              sublabel: { type: 'string' },
                              variant: { type: 'string', enum: ['primary', 'secondary', 'surface', 'pastel'] },
                              height: { type: 'number' },
                              customHtml: { type: 'string' },
                              items: { type: 'array', items: { type: 'string' } },
                            },
                            required: ['type', 'label'],
                          },
                        },
                      },
                      required: ['name', 'nodes'],
                    },
                  },
                },
                required: ['summary'],
              },
            },
          })
        );

        const rawText = (interaction as unknown as { output_text?: string }).output_text || '';
        const parsed = JSON.parse(rawText);
        res.json({ ok: true, model: 'gemini-4-hydrogen', result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gemini Frame copilot failed.',
        });
      }
      return;
    }

    if (action === 'frame-generate-tokens') {
      if (!prompt) {
        res.status(400).json({ ok: false, error: 'Describe a brand style or paste hex colors.' });
        return;
      }

      try {
        const paletteSchema = {
          type: 'object',
          properties: {
            surface: { type: 'string' },
            surfaceAlt: { type: 'string' },
            textPrimary: { type: 'string' },
            textMuted: { type: 'string' },
            border: { type: 'string' },
            accent: { type: 'string' },
            accentText: { type: 'string' },
          },
          required: ['surface', 'surfaceAlt', 'textPrimary', 'textMuted', 'border', 'accent', 'accentText'],
        };

        const interaction = await withGeminiRetry(() =>
          ai.interactions.create({
            model: 'gemini-4-hydrogen',
            store: false,
            system_instruction:
              'You are a Design Systems Architect. Synthesize accessible WCAG AA-compliant 6-digit hex color token palettes for light, dark, high-contrast, and warm-editorial modes matching the brand brief.',
            input: `Synthesize complete design tokens for brand direction: "${prompt}"`,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  summary: { type: 'string' },
                  radiusScale: { type: 'number', enum: [4, 10, 16] },
                  accentSwatch: { type: 'string' },
                  modes: {
                    type: 'object',
                    properties: {
                      light: paletteSchema,
                      dark: paletteSchema,
                      'high-contrast': paletteSchema,
                      'warm-editorial': paletteSchema,
                    },
                    required: ['light', 'dark', 'high-contrast', 'warm-editorial'],
                  },
                },
                required: ['summary', 'radiusScale', 'modes'],
              },
            },
          })
        );

        const rawText = (interaction as unknown as { output_text?: string }).output_text || '';
        const parsed = JSON.parse(rawText);
        res.json({ ok: true, model: 'gemini-4-hydrogen', result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gemini token synthesizer failed.',
        });
      }
      return;
    }

    if (action === 'flow-generate-bpmn') {
      const imageDataUrl =
        typeof req.body?.imageDataUrl === 'string' && req.body.imageDataUrl.startsWith('data:image/')
          ? req.body.imageDataUrl.slice(0, 6_000_000)
          : '';
      if (!prompt && !imageDataUrl) {
        res.status(400).json({
          ok: false,
          error: 'Provide a process description, SOP text, CSV steps, or upload a whiteboard photo.',
        });
        return;
      }

      try {
        const textInstruction = `Synthesize a complete, AI-native, valid multi-lane BPMN 2.0 process workflow for: "${prompt || 'Uploaded process whiteboard diagram'}".
Return 2 to 4 actor swimlanes (include an 'AI Automation Agent' lane when steps can be automated!), 6 to 11 BPMN steps (starting with 'start', ending with 'end' and optionally 'end_error', using 'user_task', 'service_task', 'script_task', 'business_rule_task', 'xor_gateway', 'and_gateway', 'or_gateway', 'timer_event', 'boundary_sla_event', 'call_subprocess').
Populate aiConfig for steps where AI agents run autonomously ('autonomous'), draft recommendations ('copilot'), or require human sign-off ('human_gate').
Populate regulationTag, controlId, slaMinutes, itSystem, and 1 starter DMN decision table (dmnTables) if the workflow has a decision/gateway step. Probability-balance outgoing gateway edges to 100%.`;

        const inputPayload: unknown = imageDataUrl
          ? (() => {
              const match = imageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
              if (!match) return textInstruction;
              return [
                { type: 'text', text: textInstruction },
                { type: 'image', mime_type: match[1], data: match[2] },
              ];
            })()
          : textInstruction;

        const interaction = await withGeminiRetry(() =>
          ai.interactions.create({
            model: 'gemini-4-hydrogen',
            store: false,
            system_instruction:
              'You are a Principal AI-Native Process Architect generating complete BPMN 2.0 + AI agent + DMN workflows where AI executes repetitive steps and humans approve high-risk gates. Always return strictly valid JSON matching the schema.',
            input: inputPayload as string,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  summary: { type: 'string' },
                  lanes: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        tempId: { type: 'string' },
                        name: { type: 'string' },
                        role: { type: 'string' },
                      },
                      required: ['tempId', 'name', 'role'],
                    },
                  },
                  nodes: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        tempId: { type: 'string' },
                        laneTempId: { type: 'string' },
                        type: {
                          type: 'string',
                          enum: [
                            'start',
                            'user_task',
                            'service_task',
                            'script_task',
                            'business_rule_task',
                            'task',
                            'xor_gateway',
                            'and_gateway',
                            'or_gateway',
                            'timer_event',
                            'boundary_sla_event',
                            'call_subprocess',
                            'end',
                            'end_error',
                          ],
                        },
                        label: { type: 'string' },
                        description: { type: 'string' },
                        durationMinutes: { type: 'number' },
                        costAmount: { type: 'number' },
                        slaMinutes: { type: 'number' },
                        itSystem: { type: 'string' },
                        riskLevel: { type: 'string', enum: ['none', 'low', 'medium', 'high'] },
                        regulationTag: {
                          type: 'string',
                          enum: ['none', 'SOX', 'SOC2', 'GDPR', 'HIPAA', 'ISO9001'],
                        },
                        controlId: { type: 'string' },
                        auditEvidence: { type: 'string' },
                        aiConfig: {
                          type: 'object',
                          properties: {
                            mode: { type: 'string', enum: ['autonomous', 'copilot', 'human_gate'] },
                            model: { type: 'string' },
                            prompt: { type: 'string' },
                            tools: { type: 'array', items: { type: 'string' } },
                            confidenceThresholdPct: { type: 'number' },
                            fallbackLabel: { type: 'string' },
                          },
                          required: ['mode'],
                        },
                      },
                      required: [
                        'tempId',
                        'laneTempId',
                        'type',
                        'label',
                        'description',
                        'durationMinutes',
                        'costAmount',
                      ],
                    },
                  },
                  edges: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        sourceTempId: { type: 'string' },
                        targetTempId: { type: 'string' },
                        conditionLabel: { type: 'string' },
                        probabilityPct: { type: 'number' },
                        isFallback: { type: 'boolean' },
                      },
                      required: ['sourceTempId', 'targetTempId', 'probabilityPct'],
                    },
                  },
                  dmnTables: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        name: { type: 'string' },
                        linkedNodeTempId: { type: 'string' },
                        hitPolicy: { type: 'string', enum: ['FIRST', 'UNIQUE', 'COLLECT'] },
                        inputs: {
                          type: 'array',
                          items: {
                            type: 'object',
                            properties: {
                              name: { type: 'string' },
                              type: { type: 'string', enum: ['number', 'string', 'boolean'] },
                            },
                            required: ['name', 'type'],
                          },
                        },
                        outputs: {
                          type: 'array',
                          items: {
                            type: 'object',
                            properties: { name: { type: 'string' } },
                            required: ['name'],
                          },
                        },
                        rules: {
                          type: 'array',
                          items: {
                            type: 'object',
                            properties: {
                              inputExprs: { type: 'array', items: { type: 'string' } },
                              outputValues: { type: 'array', items: { type: 'string' } },
                              annotation: { type: 'string' },
                            },
                            required: ['inputExprs', 'outputValues'],
                          },
                        },
                      },
                      required: ['name', 'inputs', 'outputs', 'rules'],
                    },
                  },
                },
                required: ['title', 'summary', 'lanes', 'nodes', 'edges'],
              },
            },
          })
        );

        const rawText = (interaction as unknown as { output_text?: string }).output_text || '';
        const parsed = JSON.parse(rawText);
        res.json({ ok: true, model: 'gemini-4-hydrogen', result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gemini BPMN generation failed.',
        });
      }
      return;
    }

    if (action === 'flow-copilot-edit') {
      const instruction = typeof req.body?.prompt === 'string' ? req.body.prompt.trim().slice(0, 2000) : '';
      const currentState = req.body?.flowState || {};
      const selectedNodeId = typeof req.body?.selectedNodeId === 'string' ? req.body.selectedNodeId : '';
      if (!instruction) {
        res.status(400).json({ ok: false, error: 'Enter an instruction for the Flow AI copilot.' });
        return;
      }

      try {
        const compactGraph = {
          selectedNodeId: selectedNodeId || undefined,
          lanes: Array.isArray(currentState.lanes)
            ? currentState.lanes.slice(0, 12).map((l: Record<string, unknown>) => ({
                id: l.id,
                name: l.name,
                role: l.role,
              }))
            : [],
          nodes: Array.isArray(currentState.nodes)
            ? currentState.nodes.slice(0, 40).map((n: Record<string, unknown>) => ({
                id: n.id,
                laneId: n.laneId,
                type: n.type,
                label: n.label,
                description: typeof n.description === 'string' ? n.description.slice(0, 140) : '',
                durationMinutes: n.durationMinutes,
                costAmount: n.costAmount,
                slaMinutes: n.slaMinutes,
                automated: n.automated,
                itSystem: n.itSystem,
                regulationTag: n.regulationTag,
                aiConfig: n.aiConfig,
              }))
            : [],
          edges: Array.isArray(currentState.edges)
            ? currentState.edges.slice(0, 60).map((e: Record<string, unknown>) => ({
                id: e.id,
                sourceId: e.sourceId,
                targetId: e.targetId,
                conditionLabel: e.conditionLabel,
                probabilityPct: e.probabilityPct,
              }))
            : [],
        };

        const interaction = await withGeminiRetry(() =>
          ai.interactions.create({
            model: 'gemini-4-hydrogen',
            store: false,
            system_instruction:
              'You are an AI-Native BPMN Process Editor. Apply the user request as a minimal, non-destructive JSON patch against the existing lanes, nodes, and edges. Reuse existing lane IDs and node IDs whenever possible. Use tempId/laneTempId/sourceTempId/targetTempId only for newly created lanes/nodes. Set aiConfig on steps handled autonomously by AI ("autonomous"), assisted by AI ("copilot"), or requiring human approval ("human_gate"). Return strictly valid JSON matching the schema.',
            input: `Current Process Graph:\n${JSON.stringify(compactGraph)}\n\nUser Edit Request:\n"${instruction}"`,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  summary: { type: 'string' },
                  addLanes: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        tempId: { type: 'string' },
                        name: { type: 'string' },
                        role: { type: 'string' },
                      },
                      required: ['tempId', 'name', 'role'],
                    },
                  },
                  addNodes: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        tempId: { type: 'string' },
                        laneId: { type: 'string' },
                        laneTempId: { type: 'string' },
                        type: {
                          type: 'string',
                          enum: [
                            'start',
                            'task',
                            'user_task',
                            'service_task',
                            'script_task',
                            'business_rule_task',
                            'xor_gateway',
                            'and_gateway',
                            'or_gateway',
                            'timer_event',
                            'boundary_sla_event',
                            'call_subprocess',
                            'end',
                            'end_error',
                          ],
                        },
                        label: { type: 'string' },
                        description: { type: 'string' },
                        durationMinutes: { type: 'number' },
                        costAmount: { type: 'number' },
                        slaMinutes: { type: 'number' },
                        itSystem: { type: 'string' },
                        riskLevel: { type: 'string', enum: ['none', 'low', 'medium', 'high'] },
                        regulationTag: {
                          type: 'string',
                          enum: ['none', 'SOX', 'SOC2', 'GDPR', 'HIPAA', 'ISO9001'],
                        },
                        controlId: { type: 'string' },
                        auditEvidence: { type: 'string' },
                        webhookUrl: { type: 'string' },
                        aiConfig: {
                          type: 'object',
                          properties: {
                            mode: { type: 'string', enum: ['autonomous', 'copilot', 'human_gate'] },
                            model: { type: 'string' },
                            prompt: { type: 'string' },
                            tools: { type: 'array', items: { type: 'string' } },
                            confidenceThresholdPct: { type: 'number' },
                            fallbackLabel: { type: 'string' },
                          },
                          required: ['mode'],
                        },
                      },
                      required: ['tempId', 'type', 'label'],
                    },
                  },
                  updateNodes: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        id: { type: 'string' },
                        label: { type: 'string' },
                        description: { type: 'string' },
                        type: { type: 'string' },
                        laneId: { type: 'string' },
                        durationMinutes: { type: 'number' },
                        costAmount: { type: 'number' },
                        slaMinutes: { type: 'number' },
                        automated: { type: 'boolean' },
                        itSystem: { type: 'string' },
                        riskLevel: { type: 'string', enum: ['none', 'low', 'medium', 'high'] },
                        regulationTag: {
                          type: 'string',
                          enum: ['none', 'SOX', 'SOC2', 'GDPR', 'HIPAA', 'ISO9001'],
                        },
                        controlId: { type: 'string' },
                        auditEvidence: { type: 'string' },
                        stepGuideCaption: { type: 'string' },
                        webhookUrl: { type: 'string' },
                        aiConfig: {
                          type: 'object',
                          properties: {
                            mode: { type: 'string', enum: ['autonomous', 'copilot', 'human_gate'] },
                            model: { type: 'string' },
                            prompt: { type: 'string' },
                            tools: { type: 'array', items: { type: 'string' } },
                            confidenceThresholdPct: { type: 'number' },
                            fallbackLabel: { type: 'string' },
                          },
                          required: ['mode'],
                        },
                      },
                      required: ['id'],
                    },
                  },
                  removeNodeIds: { type: 'array', items: { type: 'string' } },
                  addEdges: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        sourceId: { type: 'string' },
                        sourceTempId: { type: 'string' },
                        targetId: { type: 'string' },
                        targetTempId: { type: 'string' },
                        conditionLabel: { type: 'string' },
                        probabilityPct: { type: 'number' },
                        isFallback: { type: 'boolean' },
                        edgeKind: { type: 'string', enum: ['sequence', 'message'] },
                      },
                    },
                  },
                  removeEdgeIds: { type: 'array', items: { type: 'string' } },
                  addDmnTables: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        name: { type: 'string' },
                        linkedNodeId: { type: 'string' },
                        linkedNodeTempId: { type: 'string' },
                        hitPolicy: { type: 'string', enum: ['FIRST', 'UNIQUE', 'COLLECT'] },
                        inputs: {
                          type: 'array',
                          items: {
                            type: 'object',
                            properties: {
                              name: { type: 'string' },
                              type: { type: 'string', enum: ['number', 'string', 'boolean'] },
                            },
                            required: ['name', 'type'],
                          },
                        },
                        outputs: {
                          type: 'array',
                          items: {
                            type: 'object',
                            properties: { name: { type: 'string' } },
                            required: ['name'],
                          },
                        },
                        rules: {
                          type: 'array',
                          items: {
                            type: 'object',
                            properties: {
                              inputExprs: { type: 'array', items: { type: 'string' } },
                              outputValues: { type: 'array', items: { type: 'string' } },
                              annotation: { type: 'string' },
                            },
                            required: ['inputExprs', 'outputValues'],
                          },
                        },
                      },
                      required: ['name', 'inputs', 'outputs', 'rules'],
                    },
                  },
                },
                required: ['summary'],
              },
            },
          })
        );

        const rawText = (interaction as unknown as { output_text?: string }).output_text || '';
        const parsed = JSON.parse(rawText);
        res.json({ ok: true, model: 'gemini-4-hydrogen', result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gemini Flow copilot edit failed.',
        });
      }
      return;
    }

    if (action === 'flow-generate-dmn') {
      const desc = typeof req.body?.prompt === 'string' ? req.body.prompt.trim().slice(0, 1500) : '';
      const linkedNode = req.body?.linkedNode || null;
      if (!desc && !linkedNode) {
        res.status(400).json({ ok: false, error: 'Describe the decision policy or link a gateway step.' });
        return;
      }
      try {
        const interaction = await withGeminiRetry(() =>
          ai.interactions.create({
            model: 'gemini-4-hydrogen',
            store: false,
            system_instruction:
              'You are a DMN 1.3 Decision Architect. Generate crisp, conflict-free decision rules using standard expressions (>= 10000, < 500, == "Enterprise", *, true, false). Always include a final catch-all fallback row with "*" inputs so every case routes safely.',
            input: `Decision Goal: "${desc || 'Business routing policy'}"\nLinked Node: ${JSON.stringify(linkedNode)}`,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  hitPolicy: { type: 'string', enum: ['FIRST', 'UNIQUE', 'COLLECT'] },
                  inputs: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        name: { type: 'string' },
                        type: { type: 'string', enum: ['number', 'string', 'boolean'] },
                      },
                      required: ['name', 'type'],
                    },
                  },
                  outputs: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: { name: { type: 'string' } },
                      required: ['name'],
                    },
                  },
                  rules: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        inputExprs: { type: 'array', items: { type: 'string' } },
                        outputValues: { type: 'array', items: { type: 'string' } },
                        annotation: { type: 'string' },
                      },
                      required: ['inputExprs', 'outputValues'],
                    },
                  },
                },
                required: ['name', 'hitPolicy', 'inputs', 'outputs', 'rules'],
              },
            },
          })
        );
        const rawText = (interaction as unknown as { output_text?: string }).output_text || '';
        const parsed = JSON.parse(rawText);
        res.json({ ok: true, model: 'gemini-4-hydrogen', result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gemini DMN generation failed.',
        });
      }
      return;
    }

    if (action === 'flow-autopilot-fill') {
      const nodes = Array.isArray(req.body?.nodes) ? req.body.nodes.slice(0, 30) : [];
      const processTitle = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 120) : 'Process';
      if (nodes.length === 0) {
        res.status(400).json({ ok: false, error: 'Add at least one step before running AI autopilot enrichment.' });
        return;
      }
      try {
        const interaction = await withGeminiRetry(() =>
          ai.interactions.create({
            model: 'gemini-4-hydrogen',
            store: false,
            system_instruction:
              'You are an AI Operations & Compliance Architect. Enrich every process step with concise SOP execution instructions, realistic stepGuideCaption, itSystem, riskLevel, regulationTag, controlId, auditEvidence, slaMinutes, and aiConfig (autonomous / copilot / human_gate). Preserve every exact node id.',
            input: `Process: "${processTitle}"\nSteps:\n${JSON.stringify(nodes)}`,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  summary: { type: 'string' },
                  updateNodes: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        id: { type: 'string' },
                        description: { type: 'string' },
                        stepGuideCaption: { type: 'string' },
                        itSystem: { type: 'string' },
                        slaMinutes: { type: 'number' },
                        riskLevel: { type: 'string', enum: ['none', 'low', 'medium', 'high'] },
                        regulationTag: {
                          type: 'string',
                          enum: ['none', 'SOX', 'SOC2', 'GDPR', 'HIPAA', 'ISO9001'],
                        },
                        controlId: { type: 'string' },
                        auditEvidence: { type: 'string' },
                        aiConfig: {
                          type: 'object',
                          properties: {
                            mode: { type: 'string', enum: ['autonomous', 'copilot', 'human_gate'] },
                            model: { type: 'string' },
                            prompt: { type: 'string' },
                            confidenceThresholdPct: { type: 'number' },
                          },
                          required: ['mode'],
                        },
                      },
                      required: ['id', 'description'],
                    },
                  },
                },
                required: ['summary', 'updateNodes'],
              },
            },
          })
        );
        const rawText = (interaction as unknown as { output_text?: string }).output_text || '';
        const parsed = JSON.parse(rawText);
        res.json({ ok: true, model: 'gemini-4-hydrogen', result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gemini autopilot enrichment failed.',
        });
      }
      return;
    }

    if (action === 'flow-ai-optimize') {
      const nodes = Array.isArray(req.body?.nodes) ? req.body.nodes.slice(0, 24) : [];
      const edges = Array.isArray(req.body?.edges) ? req.body.edges.slice(0, 36) : [];
      const p90Minutes = Number(req.body?.p90Minutes) || 0;
      if (nodes.length === 0) {
        res.status(400).json({ ok: false, error: 'Process nodes are required for optimization.' });
        return;
      }

      try {
        const interaction = await withGeminiRetry(() =>
          ai.interactions.create({
            model: 'gemini-4-hydrogen',
            store: false,
            system_instruction:
              'You are a Lean Six Sigma & Process Automation Architect. Inspect the BPMN nodes and recommend 2 to 4 concrete optimizations using only valid existing nodeIds and actionType values (automate, trim_sla, add_dmn, parallelize).',
            input: `Process Nodes (Current P90 Lead Time: ${p90Minutes} min):\n${JSON.stringify(nodes)}\nEdges:\n${JSON.stringify(edges)}`,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  summary: { type: 'string' },
                  suggestions: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        id: { type: 'string' },
                        nodeId: { type: 'string' },
                        title: { type: 'string' },
                        impactLabel: { type: 'string' },
                        actionType: {
                          type: 'string',
                          enum: ['automate', 'trim_sla', 'add_dmn', 'parallelize'],
                        },
                      },
                      required: ['id', 'nodeId', 'title', 'impactLabel', 'actionType'],
                    },
                  },
                },
                required: ['summary', 'suggestions'],
              },
            },
          })
        );

        const rawText = (interaction as unknown as { output_text?: string }).output_text || '';
        const parsed = JSON.parse(rawText);
        res.json({ ok: true, model: 'gemini-4-hydrogen', result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gemini process optimization failed.',
        });
      }
      return;
    }

    if (action === 'atlas-expand-branch') {
      const nodeTitle =
        typeof req.body?.nodeTitle === 'string' ? req.body.nodeTitle.trim().slice(0, 200) : '';
      const nodeNotes =
        typeof req.body?.nodeNotes === 'string' ? req.body.nodeNotes.trim().slice(0, 1500) : '';
      const mode =
        req.body?.mode === 'red_team' ||
        req.body?.mode === 'pros_cons' ||
        req.body?.mode === 'synthesize'
          ? req.body.mode
          : 'sub_ideas';
      const contextSiblings = Array.isArray(req.body?.siblings)
        ? req.body.siblings.slice(0, 12).map((s: unknown) => String(s))
        : [];
      const rootTitle =
        typeof req.body?.rootTitle === 'string' ? req.body.rootTitle.trim().slice(0, 160) : '';

      if (!nodeTitle) {
        res.status(400).json({ ok: false, error: 'A selected node title is required.' });
        return;
      }

      const modeInstruction =
        mode === 'red_team'
          ? 'Play the role of a skeptical Principal Reviewer red-teaming this branch. Generate 3 sharp failure modes, edge cases, or hidden assumptions as child topics plus 2 realistic cons/risks on the parent branch.'
          : mode === 'pros_cons'
          ? 'Analyze strategic trade-offs for this branch. Return 3 concrete child validation/mitigation steps plus 3 strong pros and 3 honest cons for the parent node.'
          : mode === 'synthesize'
          ? 'Synthesize an executive strategy brief for this subtree in summary (clean Markdown paragraphs), plus 2 recommended follow-up child deliverables.'
          : 'Brainstorm 3 high-signal, non-overlapping child sub-branches (distinct from existing siblings) with crisp notes, owners, and P1–P3 priorities.';

      try {
        const interaction = await withGeminiRetry(() =>
          ai.interactions.create({
            model: 'gemini-4-hydrogen',
            store: false,
            system_instruction:
              'You are a Principal Strategy & Knowledge Architect expanding a structured mind map node. Return concise, non-generic, high-signal concepts using only P1, P2, P3, P4, or P5 priorities.',
            input: `Map Root: ${rootTitle || 'Knowledge Atlas'}\nTarget Branch: ${nodeTitle}\nExisting Notes: ${nodeNotes || '(none)'}\nExisting Siblings: ${contextSiblings.join(', ') || '(none)'}\nTask: ${modeInstruction}`,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  summary: { type: 'string' },
                  children: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        title: { type: 'string' },
                        notes: { type: 'string' },
                        owner: { type: 'string' },
                        priority: { type: 'string', enum: ['P1', 'P2', 'P3', 'P4', 'P5'] },
                        pros: { type: 'array', items: { type: 'string' } },
                        cons: { type: 'array', items: { type: 'string' } },
                      },
                      required: ['title', 'notes', 'priority'],
                    },
                  },
                  parentPros: { type: 'array', items: { type: 'string' } },
                  parentCons: { type: 'array', items: { type: 'string' } },
                },
                required: ['summary', 'children'],
              },
            },
          })
        );

        const rawText = (interaction as unknown as { output_text?: string }).output_text || '';
        const parsed = JSON.parse(rawText);
        res.json({ ok: true, model: 'gemini-4-hydrogen', result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gemini Atlas branch assist failed.',
        });
      }
      return;
    }

    if (action === 'atlas-extract-from-doc') {
      const docText =
        typeof req.body?.docText === 'string'
          ? req.body.docText.trim().slice(0, 12000)
          : prompt;
      if (!docText) {
        res.status(400).json({
          ok: false,
          error: 'Paste meeting notes, an article, or a PRD document to extract into an Atlas.',
        });
        return;
      }

      try {
        const interaction = await withGeminiRetry(() =>
          ai.interactions.create({
            model: 'gemini-4-hydrogen',
            store: false,
            system_instruction:
              'You are a Knowledge Synthesis Architect converting raw notes, PRDs, or transcripts into a crisp multi-level mind map tree with verbatim key quote excerpts.',
            input: `Extract a clean 2-level Knowledge Atlas (rootTitle, executive summary, 3 to 6 top-level theme branches each with a verbatim short quote from the source and 2 to 4 child concepts) from the following text:\n\n${docText}`,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  rootTitle: { type: 'string' },
                  summary: { type: 'string' },
                  branches: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        title: { type: 'string' },
                        owner: { type: 'string' },
                        priority: { type: 'string', enum: ['P1', 'P2', 'P3', 'P4', 'P5'] },
                        notes: { type: 'string' },
                        quote: { type: 'string' },
                        sourceTitle: { type: 'string' },
                        children: {
                          type: 'array',
                          items: {
                            type: 'object',
                            properties: {
                              title: { type: 'string' },
                              notes: { type: 'string' },
                              priority: { type: 'string', enum: ['P1', 'P2', 'P3', 'P4', 'P5'] },
                            },
                            required: ['title', 'notes'],
                          },
                        },
                      },
                      required: ['title', 'notes', 'children'],
                    },
                  },
                },
                required: ['rootTitle', 'summary', 'branches'],
              },
            },
          })
        );

        const rawText = (interaction as unknown as { output_text?: string }).output_text || '';
        const parsed = JSON.parse(rawText);
        res.json({ ok: true, model: 'gemini-4-hydrogen', result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gemini document-to-Atlas extraction failed.',
        });
      }
      return;
    }

    if (action === 'atlas-copilot-edit') {
      const instruction =
        typeof req.body?.prompt === 'string' ? req.body.prompt.trim().slice(0, 1200) : '';
      const ragIndex =
        typeof req.body?.ragIndex === 'string' ? req.body.ragIndex.slice(0, 12000) : '';
      const workspaceContext =
        typeof req.body?.workspaceContext === 'string'
          ? req.body.workspaceContext.slice(0, 2400)
          : '';
      const selectedNodeId =
        typeof req.body?.selectedNodeId === 'string' ? req.body.selectedNodeId : '';
      const rootId = typeof req.body?.rootId === 'string' ? req.body.rootId : '';

      if (!instruction) {
        res.status(400).json({ ok: false, error: 'Provide an instruction for the Atlas AI Copilot.' });
        return;
      }

      try {
        const interaction = await withGeminiRetry(() =>
          ai.interactions.create({
            model: 'gemini-4-hydrogen',
            store: false,
            system_instruction:
              'You are a Principal Strategy, Knowledge & SRE Topology Copilot editing a structured Calque Atlas graph. Return a minimal, high-signal JSON patch using existing node IDs for updateNodes/removeNodeIds/addRelations/parentId. Never delete the rootId. Use only enum values for status/priority/serviceTier/cloudProvider/healthStatus. When breaking circular dependencies, propose an Async Event Bus or facade node and clear relation arcs. When filling SRE specs, supply realistic target onCall handles, monthlyCostUsd estimates, and concise slaMetric strings.',
            input: `Root Node ID: ${rootId || '(unknown)'}\nSelected Node ID: ${selectedNodeId || '(none)'}\n\nCurrent Atlas Nodes:\n${ragIndex || '(empty)'}\n\nCross-Studio Workspace Context:\n${workspaceContext || '(none)'}\n\nUser Instruction:\n${instruction}`,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  summary: { type: 'string' },
                  addNodes: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        parentId: { type: 'string' },
                        title: { type: 'string' },
                        owner: { type: 'string' },
                        priority: { type: 'string', enum: ['P1', 'P2', 'P3', 'P4', 'P5'] },
                        status: { type: 'string', enum: ['exploring', 'aligned', 'decided', 'parked'] },
                        notesMarkdown: { type: 'string' },
                        tags: { type: 'array', items: { type: 'string' } },
                        pros: { type: 'array', items: { type: 'string' } },
                        cons: { type: 'array', items: { type: 'string' } },
                        serviceTier: { type: 'string', enum: ['Tier-1', 'Tier-2', 'Tier-3'] },
                        cloudProvider: { type: 'string', enum: ['aws', 'gcp', 'on-prem'] },
                        monthlyCostUsd: { type: 'number' },
                        onCall: { type: 'string' },
                      },
                      required: ['title'],
                    },
                  },
                  updateNodes: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        id: { type: 'string' },
                        title: { type: 'string' },
                        owner: { type: 'string' },
                        priority: { type: 'string', enum: ['P1', 'P2', 'P3', 'P4', 'P5'] },
                        status: { type: 'string', enum: ['exploring', 'aligned', 'decided', 'parked'] },
                        notesMarkdown: { type: 'string' },
                        tags: { type: 'array', items: { type: 'string' } },
                        pros: { type: 'array', items: { type: 'string' } },
                        cons: { type: 'array', items: { type: 'string' } },
                        serviceTier: { type: 'string', enum: ['Tier-1', 'Tier-2', 'Tier-3'] },
                        cloudProvider: { type: 'string', enum: ['aws', 'gcp', 'on-prem'] },
                        healthStatus: { type: 'string', enum: ['healthy', 'degraded', 'outage'] },
                        monthlyCostUsd: { type: 'number' },
                        onCall: { type: 'string' },
                        slaMetric: { type: 'string' },
                      },
                      required: ['id'],
                    },
                  },
                  removeNodeIds: { type: 'array', items: { type: 'string' } },
                  addRelations: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        fromId: { type: 'string' },
                        toId: { type: 'string' },
                        label: { type: 'string' },
                      },
                      required: ['fromId', 'toId', 'label'],
                    },
                  },
                },
                required: ['summary'],
              },
            },
          })
        );

        const rawText = (interaction as unknown as { output_text?: string }).output_text || '';
        const parsed = JSON.parse(rawText);
        res.json({ ok: true, model: 'gemini-4-hydrogen', result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gemini Atlas copilot edit failed.',
        });
      }
      return;
    }

    if (action === 'atlas-qa') {
      const question =
        typeof req.body?.question === 'string' ? req.body.question.trim().slice(0, 800) : '';
      const ragIndex =
        typeof req.body?.ragIndex === 'string' ? req.body.ragIndex.slice(0, 14000) : '';
      const workspaceContext =
        typeof req.body?.workspaceContext === 'string'
          ? req.body.workspaceContext.slice(0, 2400)
          : '';

      if (!question) {
        res.status(400).json({ ok: false, error: 'Ask a question about this Atlas knowledge base.' });
        return;
      }

      try {
        const interaction = await withGeminiRetry(() =>
          ai.interactions.create({
            model: 'gemini-4-hydrogen',
            store: false,
            system_instruction:
              'You answer questions strictly grounded in the provided Calque Atlas knowledge index and cross-studio workspace context. Cite exact nodeIds from the index in citations (with short verbatim or faithful snippet). If information is missing from the map, say so clearly and suggest what node to add.',
            input: `Knowledge Base Index:\n${ragIndex || '(empty)'}\n\nWorkspace Context:\n${workspaceContext || '(none)'}\n\nQuestion:\n${question}`,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  answer: { type: 'string' },
                  citations: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        nodeId: { type: 'string' },
                        title: { type: 'string' },
                        snippet: { type: 'string' },
                      },
                      required: ['nodeId', 'title', 'snippet'],
                    },
                  },
                  followUpQuestions: { type: 'array', items: { type: 'string' } },
                },
                required: ['answer', 'citations'],
              },
            },
          })
        );

        const rawText = (interaction as unknown as { output_text?: string }).output_text || '';
        const parsed = JSON.parse(rawText);
        res.json({ ok: true, model: 'gemini-4-hydrogen', result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gemini Atlas Q&A failed.',
        });
      }
      return;
    }

    if (action === 'deck-storyteller') {
      const brief =
        typeof req.body?.brief === 'string' ? req.body.brief.trim().slice(0, 8000) : prompt;
      const deckTitle =
        typeof req.body?.deckTitle === 'string'
          ? req.body.deckTitle.trim().slice(0, 140)
          : 'Executive Presentation';
      const boards = Array.isArray(req.body?.boards) ? req.body.boards.slice(0, 8) : [];
      if (!brief && boards.length === 0) {
        res.status(400).json({
          ok: false,
          error: 'Provide a narrative brief/PRD or select workspace boards to synthesize a deck.',
        });
        return;
      }

      try {
        const boardContext = boards
          .map(
            (b: Record<string, unknown>) =>
              `- id="${String(b.id || '')}" app="${String(b.appName || '')}" title="${String(
                b.title || ''
              )}" stats="${String(b.stats || '')}"`
          )
          .join('\n');

        const interaction = await withGeminiRetry(() =>
          ai.interactions.create({
            model: 'gemini-4-hydrogen',
            store: false,
            system_instruction:
              'You are a Principal Executive Storyteller building crisp 16:9 boardroom presentations. Mix slide layouts deliberately: start with "title", include "metrics" (3 concrete KPI cards), include "chart" (with valid CSV in chartCsv like "Quarter,Target,Actual\\nQ1,40,46\\nQ2,55,64\\nQ3,70,83"), include "portal" referencing any provided board id if relevant, optionally "comparison" or "code-quote", and end with "closing". Keep headlines sharp (under 11 words) and include speakerNotes on every slide.',
            input: `Deck Title: ${deckTitle}\nAuthor Brief / PRD:\n${brief || 'Synthesize an executive review from the connected workspace boards.'}\n\nAvailable Live Calque Boards:\n${boardContext || '(none selected)'}\nReturn a 5 to 7 slide deck JSON matching the schema.`,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  deckTitle: { type: 'string' },
                  slides: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        layout: {
                          type: 'string',
                          enum: ['title', 'split', 'metrics', 'chart', 'portal', 'comparison', 'code-quote', 'closing'],
                        },
                        surface: { type: 'string', enum: ['paper', 'cream', 'ink'] },
                        kicker: { type: 'string' },
                        title: { type: 'string' },
                        subtitle: { type: 'string' },
                        bullets: { type: 'array', items: { type: 'string' } },
                        metrics: {
                          type: 'array',
                          items: {
                            type: 'object',
                            properties: {
                              label: { type: 'string' },
                              value: { type: 'string' },
                              delta: { type: 'string' },
                            },
                            required: ['label', 'value', 'delta'],
                          },
                        },
                        portalSceneId: { type: 'string' },
                        chartCsv: { type: 'string' },
                        speakerNotes: { type: 'string' },
                      },
                      required: ['layout', 'title', 'subtitle', 'bullets', 'speakerNotes'],
                    },
                  },
                },
                required: ['deckTitle', 'slides'],
              },
            },
          })
        );

        const rawText = (interaction as unknown as { output_text?: string }).output_text || '';
        const parsed = JSON.parse(rawText);
        res.json({ ok: true, model: 'gemini-4-hydrogen', result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gemini Deck Storyteller failed.',
        });
      }
      return;
    }

    if (action === 'deck-polish-slide') {
      const mode =
        req.body?.mode === 'metrics' ||
        req.body?.mode === 'notes' ||
        req.body?.mode === 'translate'
          ? req.body.mode
          : 'tighten';
      const targetLanguage =
        typeof req.body?.targetLanguage === 'string' ? req.body.targetLanguage.slice(0, 40) : 'Spanish';
      const slide = (req.body?.slide || {}) as Record<string, unknown>;
      if (typeof slide.title !== 'string' || !slide.title.trim()) {
        res.status(400).json({ ok: false, error: 'Active slide title is required.' });
        return;
      }

      const modeInstruction =
        mode === 'metrics'
          ? 'Convert the key idea of this slide into 3 crisp, quantifiable KPI metric cards (label, value, delta) plus a punchy headline.'
          : mode === 'notes'
          ? 'Draft clear, natural 45-second executive presenter speaking notes with an opening hook, key transition, and anticipated Q&A point—keeping headline and bullets intact.'
          : mode === 'translate'
          ? `Translate the slide title, subtitle, bullets, and speakerNotes cleanly into natural business ${targetLanguage}.`
          : 'Tighten this slide for executive back-row legibility: crisp 6–9 word headline, 1-sentence subtitle, and at most 3 scannable bullets under 12 words each.';

      try {
        const interaction = await withGeminiRetry(() =>
          ai.interactions.create({
            model: 'gemini-4-hydrogen',
            store: false,
            system_instruction:
              'You are an Executive Presentation Editor polishing one 16:9 slide for high clarity and back-row scannability.',
            input: `Slide Layout: ${String(slide.layout || 'split')}\nTitle: ${String(slide.title)}\nSubtitle: ${String(
              slide.subtitle || ''
            )}\nBullets: ${JSON.stringify(slide.bullets || [])}\nSpeaker Notes: ${String(
              slide.speakerNotes || ''
            )}\nTask: ${modeInstruction}`,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  subtitle: { type: 'string' },
                  bullets: { type: 'array', items: { type: 'string' } },
                  metrics: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        label: { type: 'string' },
                        value: { type: 'string' },
                        delta: { type: 'string' },
                      },
                      required: ['label', 'value', 'delta'],
                    },
                  },
                  speakerNotes: { type: 'string' },
                },
                required: ['title', 'subtitle', 'bullets', 'speakerNotes'],
              },
            },
          })
        );

        const rawText = (interaction as unknown as { output_text?: string }).output_text || '';
        const parsed = JSON.parse(rawText);
        res.json({ ok: true, model: 'gemini-4-hydrogen', result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gemini slide polish failed.',
        });
      }
      return;
    }

    if (action === 'deck-copilot-edit') {
      const instruction =
        typeof req.body?.prompt === 'string' ? req.body.prompt.trim().slice(0, 1200) : '';
      const deckSummary =
        typeof req.body?.deckSummary === 'string' ? req.body.deckSummary.slice(0, 8000) : '';
      const workspaceMetrics =
        typeof req.body?.workspaceMetrics === 'string'
          ? req.body.workspaceMetrics.slice(0, 2400)
          : '';
      const activeSlideId =
        typeof req.body?.activeSlideId === 'string' ? req.body.activeSlideId : '';

      if (!instruction) {
        res.status(400).json({ ok: false, error: 'Provide an instruction for the Deck AI Copilot.' });
        return;
      }

      try {
        const interaction = await withGeminiRetry(() =>
          ai.interactions.create({
            model: 'gemini-4-hydrogen',
            store: false,
            system_instruction:
              'You are a Principal Presentation Designer & Executive Storyteller editing a Calque Deck. Return a minimal, crisp JSON patch using existing slide IDs in updateSlides/removeSlideIds, or addSlides for new slides. Ground KPIs in the provided workspaceMetrics whenever relevant—never fabricate numbers if real ones exist. Keep bullets concise (<=12 words each) and headlines punchy (<=10 words). When asked for a comparison/pricing/feature matrix, include tableData { headers, rows }. When asked for a visual diagram/infographic, include a clean self-contained inline <svg viewBox="0 0 640 260" ...> in customSvg using neutral strokes (#18181b / #71717a / #4f46e5) with zero scripts or external URLs.',
            input: `Active Slide ID: ${activeSlideId || '(none)'}\n\nCurrent Deck Slides:\n${deckSummary || '(empty)'}\n\nReal Workspace Metrics:\n${workspaceMetrics || '(none)'}\n\nUser Instruction:\n${instruction}`,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  summary: { type: 'string' },
                  updateSlides: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        id: { type: 'string' },
                        layout: {
                          type: 'string',
                          enum: ['title', 'split', 'metrics', 'portal', 'comparison', 'chart', 'word-cloud', 'code-quote', 'closing'],
                        },
                        surface: { type: 'string', enum: ['paper', 'cream', 'ink'] },
                        kicker: { type: 'string' },
                        title: { type: 'string' },
                        subtitle: { type: 'string' },
                        bullets: { type: 'array', items: { type: 'string' } },
                        metrics: {
                          type: 'array',
                          items: {
                            type: 'object',
                            properties: {
                              label: { type: 'string' },
                              value: { type: 'string' },
                              delta: { type: 'string' },
                            },
                            required: ['label', 'value', 'delta'],
                          },
                        },
                        tableData: {
                          type: 'object',
                          properties: {
                            headers: { type: 'array', items: { type: 'string' } },
                            rows: { type: 'array', items: { type: 'array', items: { type: 'string' } } },
                          },
                          required: ['headers', 'rows'],
                        },
                        customSvg: { type: 'string' },
                        speakerNotes: { type: 'string' },
                      },
                    },
                  },
                  addSlides: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        layout: {
                          type: 'string',
                          enum: ['title', 'split', 'metrics', 'portal', 'comparison', 'chart', 'word-cloud', 'code-quote', 'closing'],
                        },
                        surface: { type: 'string', enum: ['paper', 'cream', 'ink'] },
                        kicker: { type: 'string' },
                        title: { type: 'string' },
                        subtitle: { type: 'string' },
                        bullets: { type: 'array', items: { type: 'string' } },
                        metrics: {
                          type: 'array',
                          items: {
                            type: 'object',
                            properties: {
                              label: { type: 'string' },
                              value: { type: 'string' },
                              delta: { type: 'string' },
                            },
                            required: ['label', 'value', 'delta'],
                          },
                        },
                        tableData: {
                          type: 'object',
                          properties: {
                            headers: { type: 'array', items: { type: 'string' } },
                            rows: { type: 'array', items: { type: 'array', items: { type: 'string' } } },
                          },
                          required: ['headers', 'rows'],
                        },
                        customSvg: { type: 'string' },
                        speakerNotes: { type: 'string' },
                      },
                      required: ['layout', 'title'],
                    },
                  },
                  removeSlideIds: { type: 'array', items: { type: 'string' } },
                },
                required: ['summary'],
              },
            },
          })
        );

        const rawText = (interaction as unknown as { output_text?: string }).output_text || '';
        const parsed = JSON.parse(rawText);
        res.json({ ok: true, model: 'gemini-4-hydrogen', result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gemini Deck copilot edit failed.',
        });
      }
      return;
    }

    if (action === 'deck-auto-condense') {
      const denseSlides = Array.isArray(req.body?.slides) ? req.body.slides.slice(0, 12) : [];
      if (denseSlides.length === 0) {
        res.status(400).json({ ok: false, error: 'No dense slides provided to condense.' });
        return;
      }

      try {
        const interaction = await withGeminiRetry(() =>
          ai.interactions.create({
            model: 'gemini-4-hydrogen',
            store: false,
            system_instruction:
              'Condense each dense presentation slide for executive back-row readability: 6-9 word headline, crisp 1-sentence subtitle, max 3 bullets under 11 words each. Preserve exact meaning and numbers.',
            input: `Dense slides to condense:\n${JSON.stringify(denseSlides)}`,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  summary: { type: 'string' },
                  updateSlides: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        id: { type: 'string' },
                        title: { type: 'string' },
                        subtitle: { type: 'string' },
                        bullets: { type: 'array', items: { type: 'string' } },
                      },
                      required: ['id', 'title', 'subtitle', 'bullets'],
                    },
                  },
                },
                required: ['summary', 'updateSlides'],
              },
            },
          })
        );

        const rawText = (interaction as unknown as { output_text?: string }).output_text || '';
        const parsed = JSON.parse(rawText);
        res.json({ ok: true, model: 'gemini-4-hydrogen', result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gemini batch condense failed.',
        });
      }
      return;
    }

    res.status(400).json({ ok: false, error: `Unsupported studio-assist action: ${action || '(none)'}` });
  });

  // POST /api/ai/suite-pipeline — Cross-Studio AI Suite Compiler (Schema + Flow + Plan + Deck)
  app.post('/api/ai/suite-pipeline', aiPipelineLimiter, async (req, res) => {
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim().slice(0, 3000) : '';
    const infraFilename =
      typeof req.body?.infraFilename === 'string' ? req.body.infraFilename.trim().slice(0, 120) : '';
    const infraCode =
      typeof req.body?.infraCode === 'string' ? req.body.infraCode.trim().slice(0, 10000) : '';

    if (!prompt && !infraCode) {
      res.status(400).json({ ok: false, error: 'Provide an initiative prompt or attach code/schema.' });
      return;
    }

    const aiAuth = await resolveAuthorizedAiClient();
    if (!aiAuth.ok) {
      if (aiAuth.reason === 'disabled') {
        res.status(403).json({ ok: false, error: aiAuth.error });
        return;
      }
      res.json({
        ok: true,
        aiPowered: false,
        providerLabel: 'Deterministic Suite Compiler (Offline)',
        spec: null,
      });
      return;
    }

    try {
      const interactionPromise = withGeminiRetry(
        () =>
          aiAuth.ai.interactions.create({
            model: aiAuth.modelName,
            store: false,
            system_instruction:
              'You are a Principal Systems Architect, BPMN Process Architect, and Product Lead. Given a feature or system prompt (and optional infrastructure/schema source), synthesize a coherent JSON specification connecting an Architecture DSL diagram (node_name [shape: service|db|queue|gateway|cache] and a -> b: label edges), a BPMN 2.0 swimlane process (strictly with 1 start, xor_gateway branch summing to 100% with isFallback, and 1 end), and 5 dependency-ordered delivery items with zero schedule conflicts (blocker startWeek + durationWeeks <= dependent startWeek). Use only squadId values from: sq_platform, sq_product, sq_billing, sq_infra.',
            input: `Prompt: ${prompt || 'System architecture & delivery suite'}\n${
              infraFilename ? `Attached Source File: ${infraFilename}\n` : ''
            }${infraCode ? `Source Excerpt:\n${infraCode.slice(0, 5000)}` : ''}`,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  initiativeTitle: { type: 'string' },
                  executiveSummary: { type: 'string' },
                  kpis: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        label: { type: 'string' },
                        value: { type: 'string' },
                        delta: { type: 'string' },
                      },
                      required: ['label', 'value'],
                    },
                  },
                  architectureDsl: { type: 'string' },
                  flowLanes: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        tempId: { type: 'string' },
                        name: { type: 'string' },
                        role: { type: 'string' },
                      },
                      required: ['tempId', 'name', 'role'],
                    },
                  },
                  flowNodes: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        tempId: { type: 'string' },
                        laneTempId: { type: 'string' },
                        type: {
                          type: 'string',
                          enum: [
                            'start',
                            'user_task',
                            'service_task',
                            'business_rule_task',
                            'xor_gateway',
                            'end',
                          ],
                        },
                        label: { type: 'string' },
                        durationMinutes: { type: 'number' },
                        costAmount: { type: 'number' },
                        itSystem: { type: 'string' },
                      },
                      required: ['tempId', 'laneTempId', 'type', 'label'],
                    },
                  },
                  flowEdges: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        sourceTempId: { type: 'string' },
                        targetTempId: { type: 'string' },
                        conditionLabel: { type: 'string' },
                        probabilityPct: { type: 'number' },
                        isFallback: { type: 'boolean' },
                      },
                      required: ['sourceTempId', 'targetTempId', 'probabilityPct'],
                    },
                  },
                  planItems: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        tempId: { type: 'string' },
                        title: { type: 'string' },
                        description: { type: 'string' },
                        kind: { type: 'string', enum: ['epic', 'task', 'milestone'] },
                        priority: { type: 'string', enum: ['p0', 'p1', 'p2', 'p3'] },
                        squadId: { type: 'string' },
                        owner: { type: 'string' },
                        startWeek: { type: 'number' },
                        durationWeeks: { type: 'number' },
                        points: { type: 'number' },
                        dependsOnTempIds: { type: 'array', items: { type: 'string' } },
                      },
                      required: [
                        'tempId',
                        'title',
                        'description',
                        'kind',
                        'priority',
                        'squadId',
                        'owner',
                        'startWeek',
                        'durationWeeks',
                        'points',
                      ],
                    },
                  },
                },
                required: ['initiativeTitle', 'executiveSummary'],
              },
            },
          }),
        1
      );
      let timeoutHandle: ReturnType<typeof setTimeout> | null = null;
      const interaction = await Promise.race([
        interactionPromise,
        new Promise<never>((_, reject) => {
          timeoutHandle = setTimeout(() => reject(new Error('SUITE_AI_TIMEOUT')), 6500);
        }),
      ]).finally(() => {
        if (timeoutHandle) clearTimeout(timeoutHandle);
      });
      const rawText = (interaction as unknown as { output_text?: string }).output_text || '';
      const parsed = JSON.parse(rawText);
      res.json({
        ok: true,
        aiPowered: true,
        providerLabel: aiAuth.providerLabel,
        spec: parsed,
      });
    } catch {
      res.json({
        ok: true,
        aiPowered: false,
        providerLabel: 'Deterministic Suite Compiler (Offline Fallback)',
        spec: null,
      });
    }
  });

  // POST /api/ai/kernel — Pluggable Studio AI Copilot & Skill Router (supports all 8 studios cleanly)
  app.post('/api/ai/kernel', aiAssistLimiter, async (req, res) => {
    const skillId = typeof req.body?.skillId === 'string' ? req.body.skillId.trim().slice(0, 80) : '';
    const studio = typeof req.body?.studio === 'string' ? req.body.studio.trim().slice(0, 40) : 'sketch';
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim().slice(0, 2000) : '';
    const context =
      typeof req.body?.context === 'string' ? req.body.context.trim().slice(0, 4000) : '';

    if (!skillId) {
      res.status(400).json({ ok: false, error: 'skillId is required.' });
      return;
    }

    const aiAuth = await resolveAuthorizedAiClient();
    if (!aiAuth.ok) {
      if (aiAuth.reason === 'disabled') {
        res.status(403).json({ ok: false, error: aiAuth.error });
        return;
      }
      res.json({
        ok: true,
        aiPowered: false,
        providerLabel: 'Deterministic Studio Kernel (Offline)',
        aiSpec: null,
      });
      return;
    }

    try {
      const interactionPromise = withGeminiRetry(
        () =>
          aiAuth.ai.interactions.create({
            model: aiAuth.modelName,
            store: false,
            system_instruction:
              'You are the unified Calque Studio AI Kernel spanning Trace, Huddle, Schema, Frame, Flow, Atlas, Plan, and Deck. Return strict, concise JSON suggestions matching the requested skillId and studio context.',
            input: `Studio: ${studio}\nSkill: ${skillId}\nInstruction: ${prompt || 'Optimize and audit current workspace state.'}\nContext:\n${context}`,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  summary: { type: 'string' },
                  highlights: { type: 'array', items: { type: 'string' } },
                  dslAppend: { type: 'string' },
                  atlasBranches: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        title: { type: 'string' },
                        notes: { type: 'string' },
                        priority: { type: 'string', enum: ['p1', 'p2', 'p3', 'p4', 'p5'] },
                        owner: { type: 'string' },
                      },
                      required: ['title'],
                    },
                  },
                  deckSlideEdits: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        slideId: { type: 'string' },
                        title: { type: 'string' },
                        subtitle: { type: 'string' },
                        bullets: { type: 'array', items: { type: 'string' } },
                        speakerNotes: { type: 'string' },
                      },
                    },
                  },
                },
                required: ['summary'],
              },
            },
          }),
        1
      );
      let timeoutHandle: ReturnType<typeof setTimeout> | null = null;
      const interaction = await Promise.race([
        interactionPromise,
        new Promise<never>((_, reject) => {
          timeoutHandle = setTimeout(() => reject(new Error('KERNEL_AI_TIMEOUT')), 6500);
        }),
      ]).finally(() => {
        if (timeoutHandle) clearTimeout(timeoutHandle);
      });
      const rawText = (interaction as unknown as { output_text?: string }).output_text || '';
      const parsed = JSON.parse(rawText);
      res.json({
        ok: true,
        aiPowered: true,
        providerLabel: aiAuth.providerLabel,
        aiSpec: parsed,
      });
    } catch {
      res.json({
        ok: true,
        aiPowered: false,
        providerLabel: 'Deterministic Studio Kernel (Offline Fallback)',
        aiSpec: null,
      });
    }
  });

  // POST /api/ai/selection-action — Contextual Inline AI Transform on Selected Canvas Elements
  app.post('/api/ai/selection-action', aiAssistLimiter, async (req, res) => {
    const action = typeof req.body?.action === 'string' ? req.body.action.trim() : '';
    const workspaceMode =
      typeof req.body?.workspaceMode === 'string' ? req.body.workspaceMode.trim() : 'pro';
    const context =
      typeof req.body?.context === 'string' ? req.body.context.trim().slice(0, 5000) : '';

    const allowed = new Set(['clarify', 'expand', 'connect', 'summarize', 'promote-plan']);
    if (!allowed.has(action)) {
      res.status(400).json({ ok: false, error: 'Unsupported selection AI action.' });
      return;
    }
    if (!context) {
      res.status(400).json({ ok: false, error: 'Selection context is required.' });
      return;
    }

    const aiAuth = await resolveAuthorizedAiClient();
    if (!aiAuth.ok) {
      res.status(aiAuth.status).json({
        ok: false,
        reason: aiAuth.reason,
        error: aiAuth.error,
      });
      return;
    }

    try {
      const interactionPromise = withGeminiModelRetry(
        (model) =>
          aiAuth.ai.interactions.create({
            model,
            store: false,
            system_instruction:
              'You are an AI design & architecture copilot operating directly on selected canvas nodes. Return crisp, pragmatic JSON matching the requested action ("clarify", "expand", "connect", "summarize", or "promote-plan"). Keep labels scannable (2-6 words) and subtitles short technical stacks or owners.',
            input: `Action: ${action}\nWorkspace Mode: ${workspaceMode}\n${context}`,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  summary: { type: 'string' },
                  rewrites: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        elementId: { type: 'string' },
                        text: { type: 'string' },
                        subtitle: { type: 'string' },
                      },
                      required: ['elementId', 'text'],
                    },
                  },
                  newNodes: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        label: { type: 'string' },
                        subtitle: { type: 'string' },
                        kind: {
                          type: 'string',
                          enum: ['service', 'datastore', 'cache', 'gateway', 'sticky', 'card'],
                        },
                      },
                      required: ['label'],
                    },
                  },
                  connectorLabels: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        sourceId: { type: 'string' },
                        targetId: { type: 'string' },
                        label: { type: 'string' },
                      },
                      required: ['sourceId', 'targetId', 'label'],
                    },
                  },
                  summaryTitle: { type: 'string' },
                  summaryBullets: {
                    type: 'array',
                    items: { type: 'string' },
                  },
                  planTasks: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        title: { type: 'string' },
                        description: { type: 'string' },
                        priority: { type: 'string', enum: ['p0', 'p1', 'p2'] },
                      },
                      required: ['title', 'description', 'priority'],
                    },
                  },
                },
                required: ['summary'],
              },
            },
          }),
        aiAuth.modelName
      );

      let timeoutHandle: ReturnType<typeof setTimeout> | null = null;
      const interaction = await Promise.race([
        interactionPromise,
        new Promise<never>((_, reject) => {
          timeoutHandle = setTimeout(() => reject(new Error('SELECTION_AI_TIMEOUT')), 7000);
        }),
      ]).finally(() => {
        if (timeoutHandle) clearTimeout(timeoutHandle);
      });

      const rawText = (interaction as unknown as { output_text?: string }).output_text || '';
      const transform = JSON.parse(rawText);
      res.json({
        ok: true,
        aiPowered: true,
        providerLabel: aiAuth.providerLabel,
        transform,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: extractCleanErrorMessage(err, 'Gemini selection transform failed.'),
      });
    }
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

  // MCP Discovery & Scoped Tool Endpoint (All 8 Calque Suite Apps & Eraser Parity)
  app.get('/api/mcp', (_req, res) => {
    res.json({
      protocol: 'mcp/1.0',
      server: 'calque-workspace-mcp',
      suiteApps: SUPPORTED_SUITE_APP_TYPES.map((id) => ({ id, name: SUITE_APP_LABELS[id] })),
      auth: 'Firebase ID token or Workspace API token (read / read-write / admin scopes enforced)',
      tools: MCP_TOOL_DEFINITIONS,
    });
  });

  app.post('/api/mcp', requireAuth('read'), async (req: AuthedRequest, res) => {
    const { tool, args } = (req.body || {}) as { tool?: string; args?: Record<string, unknown> };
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
      const provider = (args?.provider || 'aws') as any;
      const inventory = scanCloudResources(provider);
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
    res.status(400).json({ error: 'Unsupported MCP tool.' });
  });

  // -------------------------------------------------------------------------
  // 3P OAuth 2.0 (GitHub, Linear, Jira, Slack), Two-Way Issue Sync & Connectors
  // -------------------------------------------------------------------------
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

    const usePkce = rawProvider === 'jira';
    const { state, nonce, codeChallenge } = createOAuthState(rawProvider, { withPkce: usePkce });

    res.cookie(OAUTH_STATE_COOKIE_NAME, nonce, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      path: '/auth/callback',
      maxAge: 10 * 60 * 1000,
    });

    const authUrl = new URL(cfg.authorizeUrl);
    authUrl.searchParams.set('client_id', clientId);
    authUrl.searchParams.set('redirect_uri', getRedirectUri(cfg.callbackPath));
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('scope', cfg.scope);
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

    res.clearCookie(OAUTH_STATE_COOKIE_NAME, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      path: '/auth/callback',
    });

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
      } else if (provider === 'jira') {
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

      if (provider === 'jira') {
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
            accountLabel = sites[0]?.name || 'Atlassian Cloud';
          }
        } catch {
          // optional enrichment
        }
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
        httpOnly: true,
        secure: true,
        sameSite: 'none',
        path: '/',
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

  // ============================================================================
  // PHASE E: LIVE AUDIENCE PARTICIPATION, ANALYTICS & BRANDED REVIEW ROOMS
  // ============================================================================
  const deckLiveFile = path.join(dataDir, 'deck-live-rooms.json');
  const deckAnalyticsFile = path.join(dataDir, 'deck-analytics.json');
  const deckRoomsFile = path.join(dataDir, 'deck-rooms.json');

  interface ServerDeckLiveSession {
    sessionId: string;
    deckSceneId: string;
    deckTitle: string;
    activeSlideIndex: number;
    slides: Array<Record<string, unknown>>;
    qaQuestions: Array<{
      id: string;
      author: string;
      text: string;
      upvotes: number;
      pinned?: boolean;
      answered?: boolean;
      createdAt: string;
    }>;
    reactions: Array<{
      id: string;
      emoji: string;
      author: string;
      createdAt: number;
    }>;
    pollVotes?: Record<string, Record<string, string>>;
    participantCount: number;
    updatedAt: string;
  }

  interface ServerDeckAnalyticsRecord {
    deckId: string;
    events: Array<{
      viewerId: string;
      source: 'Presenter' | 'Review Room' | 'Audience Live';
      slideId: string;
      slideTitle: string;
      slideIdx: number;
      dwellSec: number;
      ts: number;
    }>;
  }

  interface ServerReviewRoomComment {
    id: string;
    slideId: string;
    slideIdx?: number;
    author: string;
    text: string;
    xPct?: number;
    yPct?: number;
    resolved?: boolean;
    createdAt: string;
  }

  interface ServerReviewRoomRecord {
    roomId: string;
    deckSceneId: string;
    deckTitle: string;
    config: Record<string, unknown>;
    deckState: Record<string, unknown>;
    linkedBoards: Array<Record<string, unknown>>;
    comments?: ServerReviewRoomComment[];
    approval?: {
      status: 'pending' | 'approved' | 'changes_requested';
      reviewer?: string;
      note?: string;
      updatedAt: string;
    };
    updatedAt: string;
  }

  async function readJsonMap<T>(filePath: string): Promise<Record<string, T>> {
    try {
      const raw = await fs.readFile(filePath, 'utf-8');
      const parsed = JSON.parse(raw) as Record<string, T>;
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  async function writeJsonMap<T>(filePath: string, map: Record<string, T>): Promise<void> {
    await fs.mkdir(dataDir, { recursive: true });
    const serialized = JSON.stringify(map, null, 2);
    const tmp = `${filePath}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}.tmp`;
    await fs.writeFile(tmp, serialized, 'utf-8');
    try {
      await fs.rename(tmp, filePath);
    } catch {
      await fs.writeFile(filePath, serialized, 'utf-8');
      await fs.unlink(tmp).catch(() => undefined);
    }
  }

  // Create or sync a live audience session
  app.post('/api/deck-live/sessions', async (req, res) => {
    try {
      const sessions = await readJsonMap<ServerDeckLiveSession>(deckLiveFile);
      const requestedId =
        typeof req.body?.sessionId === 'string'
          ? req.body.sessionId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48)
          : '';
      const sessionId =
        requestedId ||
        `live_${Math.random().toString(36).slice(2, 8)}`;
      const existing = sessions[sessionId];
      const next: ServerDeckLiveSession = {
        sessionId,
        deckSceneId: String(req.body?.deckSceneId || existing?.deckSceneId || 'scene_deck').slice(0, 120),
        deckTitle: String(req.body?.deckTitle || existing?.deckTitle || 'Live Presentation').slice(0, 160),
        activeSlideIndex: Number.isFinite(Number(req.body?.activeSlideIndex))
          ? Math.max(0, Number(req.body.activeSlideIndex))
          : existing?.activeSlideIndex || 0,
        slides: Array.isArray(req.body?.slides)
          ? req.body.slides.slice(0, 60)
          : existing?.slides || [],
        qaQuestions: existing?.qaQuestions || [
          {
            id: 'qa_seed_1',
            author: 'Audience Moderator',
            text: 'Welcome! Submit questions here or upvote existing questions for the presenter.',
            upvotes: 1,
            createdAt: new Date().toISOString(),
          },
        ],
        reactions: existing?.reactions || [],
        pollVotes: existing?.pollVotes || {},
        participantCount: Math.max(1, existing?.participantCount || 1),
        updatedAt: new Date().toISOString(),
      };
      sessions[sessionId] = next;
      await writeJsonMap(deckLiveFile, sessions);
      broadcastToRoom(`deck-live:${sessionId}`, { type: 'deck-live:update', session: next });
      broadcastDeckLiveRoom(sessionId, { type: 'deck-live:update', session: next });
      res.status(201).json({ ok: true, session: next });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to start live session.' });
    }
  });

  app.get('/api/deck-live/:sessionId', async (req, res) => {
    const sessionId = String(req.params.sessionId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
    const sessions = await readJsonMap<ServerDeckLiveSession>(deckLiveFile);
    const found = sessions[sessionId];
    if (!found) {
      res.status(404).json({ ok: false, error: 'Live session not found or has ended.' });
      return;
    }
    res.json({ ok: true, session: found });
  });

  app.post('/api/deck-live/:sessionId/interact', async (req, res) => {
    const sessionId = String(req.params.sessionId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
    const sessions = await readJsonMap<ServerDeckLiveSession>(deckLiveFile);
    const session = sessions[sessionId];
    if (!session) {
      res.status(404).json({ ok: false, error: 'Live session not found.' });
      return;
    }

    const kind = typeof req.body?.kind === 'string' ? req.body.kind : '';
    const slideId = typeof req.body?.slideId === 'string' ? req.body.slideId : '';

    let alreadyVoted = false;
    if (kind === 'vote' && slideId && typeof req.body?.optionId === 'string') {
      const optionId = req.body.optionId;
      const voterId =
        typeof req.body?.voterId === 'string' && req.body.voterId.trim()
          ? req.body.voterId.trim().slice(0, 64)
          : '';
      session.pollVotes = session.pollVotes || {};
      const slideVotes = session.pollVotes[slideId] || {};
      const prevOptionId = voterId ? slideVotes[voterId] : undefined;

      if (voterId && prevOptionId === optionId) {
        alreadyVoted = true;
      } else {
        if (voterId) {
          slideVotes[voterId] = optionId;
          session.pollVotes[slideId] = slideVotes;
        }
        session.slides = session.slides.map((s) => {
          if (s.id !== slideId || !s.poll || typeof s.poll !== 'object') return s;
          const poll = s.poll as {
            enabled?: boolean;
            question?: string;
            options?: Array<{ id: string; label: string; votes: number }>;
            ratingScores?: number[];
          };
          const options = Array.isArray(poll.options) ? poll.options : [];
          const optIdx = options.findIndex((o) => o.id === optionId);
          const prevIdx = prevOptionId ? options.findIndex((o) => o.id === prevOptionId) : -1;
          return {
            ...s,
            poll: {
              ...poll,
              options: options.map((o) => {
                if (o.id === optionId) return { ...o, votes: (Number(o.votes) || 0) + 1 };
                if (prevOptionId && o.id === prevOptionId) {
                  return { ...o, votes: Math.max(0, (Number(o.votes) || 0) - 1) };
                }
                return o;
              }),
              ratingScores: Array.isArray(poll.ratingScores)
                ? poll.ratingScores.map((c, i) => {
                    if (i === optIdx) return (Number(c) || 0) + 1;
                    if (prevIdx >= 0 && i === prevIdx) return Math.max(0, (Number(c) || 0) - 1);
                    return c;
                  })
                : undefined,
            },
          };
        });
      }
    } else if (kind === 'word' && slideId && typeof req.body?.word === 'string') {
      const cleanWord = req.body.word.trim().replace(/\s+/g, ' ').slice(0, 32);
      if (cleanWord) {
        session.slides = session.slides.map((s) => {
          if (s.id !== slideId) return s;
          const entries = Array.isArray(s.wordCloudEntries)
            ? (s.wordCloudEntries as Array<{ word: string; count: number; hidden?: boolean }>)
            : [];
          const existingIdx = entries.findIndex((e) => e.word.toLowerCase() === cleanWord.toLowerCase());
          const nextEntries =
            existingIdx >= 0
              ? entries.map((e, i) => (i === existingIdx ? { ...e, count: (Number(e.count) || 0) + 1, hidden: false } : e))
              : [...entries, { word: cleanWord, count: 1, hidden: false }];
          return { ...s, wordCloudEntries: nextEntries };
        });
      }
    } else if (kind === 'question' && typeof req.body?.text === 'string') {
      const text = req.body.text.trim().slice(0, 240);
      if (text) {
        const author =
          typeof req.body?.author === 'string' && req.body.author.trim()
            ? req.body.author.trim().slice(0, 48)
            : 'Anonymous Attendee';
        session.qaQuestions = [
          {
            id: `qa_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
            author,
            text,
            upvotes: 1,
            createdAt: new Date().toISOString(),
          },
          ...session.qaQuestions,
        ].slice(0, 80);
      }
    } else if (kind === 'upvote-question' && typeof req.body?.questionId === 'string') {
      const qid = req.body.questionId;
      session.qaQuestions = session.qaQuestions.map((q) =>
        q.id === qid ? { ...q, upvotes: (Number(q.upvotes) || 0) + 1 } : q
      );
    } else if (kind === 'reaction' && typeof req.body?.emoji === 'string') {
      const emoji = req.body.emoji.slice(0, 8);
      const author = typeof req.body?.author === 'string' ? req.body.author.slice(0, 40) : 'Viewer';
      session.reactions = [
        ...session.reactions.filter((r) => Date.now() - r.createdAt < 12000),
        { id: `rx_${Date.now().toString(36)}`, emoji, author, createdAt: Date.now() },
      ].slice(-16);
    } else if (kind === 'join') {
      session.participantCount = (session.participantCount || 1) + 1;
    } else {
      res.status(400).json({ ok: false, error: 'Unsupported audience interaction payload.' });
      return;
    }

    session.updatedAt = new Date().toISOString();
    sessions[sessionId] = session;
    await writeJsonMap(deckLiveFile, sessions);
    broadcastToRoom(`deck-live:${sessionId}`, { type: 'deck-live:update', session });
    broadcastDeckLiveRoom(sessionId, { type: 'deck-live:update', session });
    res.json({ ok: true, alreadyVoted, session });
  });

  app.post('/api/deck-live/:sessionId/presenter', async (req, res) => {
    const sessionId = String(req.params.sessionId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
    const sessions = await readJsonMap<ServerDeckLiveSession>(deckLiveFile);
    const session = sessions[sessionId];
    if (!session) {
      res.status(404).json({ ok: false, error: 'Live session not found.' });
      return;
    }

    const op = typeof req.body?.op === 'string' ? req.body.op : '';
    if (op === 'set-slide' && Number.isFinite(Number(req.body?.activeSlideIndex))) {
      session.activeSlideIndex = Math.max(
        0,
        Math.min(Math.max(0, session.slides.length - 1), Number(req.body.activeSlideIndex))
      );
    } else if (op === 'pin-qa' && typeof req.body?.questionId === 'string') {
      const qid = req.body.questionId;
      session.qaQuestions = session.qaQuestions.map((q) => ({
        ...q,
        pinned: q.id === qid ? !q.pinned : false,
      }));
    } else if (op === 'answer-qa' && typeof req.body?.questionId === 'string') {
      const qid = req.body.questionId;
      session.qaQuestions = session.qaQuestions.map((q) =>
        q.id === qid ? { ...q, answered: !q.answered, pinned: false } : q
      );
    } else if (op === 'moderate-word' && typeof req.body?.slideId === 'string' && typeof req.body?.word === 'string') {
      const targetWord = req.body.word.toLowerCase();
      session.slides = session.slides.map((s) => {
        if (s.id !== req.body.slideId || !Array.isArray(s.wordCloudEntries)) return s;
        return {
          ...s,
          wordCloudEntries: (s.wordCloudEntries as Array<{ word: string; count: number; hidden?: boolean }>).map((w) =>
            w.word.toLowerCase() === targetWord ? { ...w, hidden: !w.hidden } : w
          ),
        };
      });
    } else if (op === 'reveal-quiz' && typeof req.body?.slideId === 'string') {
      session.slides = session.slides.map((s) => {
        if (s.id !== req.body.slideId || !s.poll || typeof s.poll !== 'object') return s;
        const poll = s.poll as Record<string, unknown>;
        return { ...s, poll: { ...poll, revealed: !poll.revealed } };
      });
    } else if (op === 'launch-poll' && typeof req.body?.slideId === 'string') {
      const question = String(req.body?.question || 'Quick Pulse: Where should we focus next?').trim().slice(0, 180);
      const rawOptions = Array.isArray(req.body?.options) ? req.body.options : ['Velocity', 'Reliability', 'Ecosystem'];
      const cleanOpts = rawOptions
        .map((o: unknown, idx: number) => ({
          id: `lp_${Date.now().toString(36)}_${idx}`,
          label: String(o || `Option ${idx + 1}`).trim().slice(0, 80),
          votes: 0,
        }))
        .filter((o: { label: string }) => Boolean(o.label))
        .slice(0, 5);
      if (cleanOpts.length >= 2) {
        session.pollVotes = session.pollVotes || {};
        delete session.pollVotes[req.body.slideId];
        session.slides = session.slides.map((s) => {
          if (s.id !== req.body.slideId) return s;
          return {
            ...s,
            layout: 'comparison',
            leftColumnTitle: (s.leftColumnTitle as string) || 'Approach A',
            leftColumnBullets: Array.isArray(s.leftColumnBullets) && s.leftColumnBullets.length > 0
              ? s.leftColumnBullets
              : ['Fast initial rollout', 'Lower upfront cost'],
            rightColumnTitle: (s.rightColumnTitle as string) || 'Approach B',
            rightColumnBullets: Array.isArray(s.rightColumnBullets) && s.rightColumnBullets.length > 0
              ? s.rightColumnBullets
              : ['Higher long-term scale', 'Enterprise ready'],
            poll: {
              enabled: true,
              kind: 'multiple',
              question,
              options: cleanOpts,
            },
          };
        });
      }
    } else {
      res.status(400).json({ ok: false, error: 'Unsupported presenter operation.' });
      return;
    }

    session.updatedAt = new Date().toISOString();
    sessions[sessionId] = session;
    await writeJsonMap(deckLiveFile, sessions);
    broadcastToRoom(`deck-live:${sessionId}`, { type: 'deck-live:update', session });
    broadcastDeckLiveRoom(sessionId, { type: 'deck-live:update', session });
    res.json({ ok: true, session });
  });

  // Slide-by-slide Viewer Analytics
  app.post('/api/deck-analytics/:deckId/event', async (req, res) => {
    try {
      const deckId = String(req.params.deckId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
      if (!deckId) {
        res.status(400).json({ ok: false, error: 'Invalid deckId.' });
        return;
      }
      const all = await readJsonMap<ServerDeckAnalyticsRecord>(deckAnalyticsFile);
      const rec = all[deckId] || { deckId, events: [] };
      const source =
        req.body?.source === 'Review Room' || req.body?.source === 'Audience Live'
          ? req.body.source
          : 'Presenter';
      rec.events.push({
        viewerId: String(req.body?.viewerId || 'anon').slice(0, 48),
        source,
        slideId: String(req.body?.slideId || 'slide_1').slice(0, 64),
        slideTitle: String(req.body?.slideTitle || 'Untitled Slide').slice(0, 120),
        slideIdx: Math.max(0, Number(req.body?.slideIdx) || 0),
        dwellSec: Math.max(1, Math.min(3600, Math.round(Number(req.body?.dwellSec) || 1))),
        ts: Date.now(),
      });
      if (rec.events.length > 500) {
        rec.events = rec.events.slice(-500);
      }
      all[deckId] = rec;
      await writeJsonMap(deckAnalyticsFile, all);
      res.status(201).json({ ok: true, totalEvents: rec.events.length });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to record analytics.' });
    }
  });

  app.get('/api/deck-analytics/:deckId', async (req, res) => {
    const deckId = String(req.params.deckId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
    const all = await readJsonMap<ServerDeckAnalyticsRecord>(deckAnalyticsFile);
    const rec = all[deckId] || { deckId, events: [] };

    const viewersMap = new Map<
      string,
      { viewerLabel: string; source: 'Presenter' | 'Review Room' | 'Audience Live'; startedAt: number; slideSet: Set<string>; dwellSec: number }
    >();
    const slideMap = new Map<string, { slideId: string; slideTitle: string; slideIdx: number; viewers: Set<string>; totalDwell: number }>();

    for (const ev of rec.events) {
      const v = viewersMap.get(ev.viewerId) || {
        viewerLabel: `Viewer ${ev.viewerId.slice(-4).toUpperCase()}`,
        source: ev.source,
        startedAt: ev.ts,
        slideSet: new Set<string>(),
        dwellSec: 0,
      };
      v.slideSet.add(ev.slideId);
      v.dwellSec += ev.dwellSec;
      viewersMap.set(ev.viewerId, v);

      const s = slideMap.get(ev.slideId) || {
        slideId: ev.slideId,
        slideTitle: ev.slideTitle,
        slideIdx: ev.slideIdx,
        viewers: new Set<string>(),
        totalDwell: 0,
      };
      s.slideTitle = ev.slideTitle || s.slideTitle;
      s.slideIdx = ev.slideIdx;
      s.viewers.add(ev.viewerId);
      s.totalDwell += ev.dwellSec;
      slideMap.set(ev.slideId, s);
    }

    const uniqueViewers = viewersMap.size;
    const perSlideRaw = Array.from(slideMap.values()).sort((a, b) => a.slideIdx - b.slideIdx);
    const maxSlideIdx = perSlideRaw.length > 0 ? Math.max(...perSlideRaw.map((s) => s.slideIdx)) : 0;
    const perSlide = perSlideRaw.map((s) => {
      const views = s.viewers.size;
      return {
        slideId: s.slideId,
        slideTitle: s.slideTitle,
        views,
        avgDwellSec: views > 0 ? Math.round(s.totalDwell / views) : 0,
        dropoffPct: uniqueViewers > 0 ? Math.max(0, Math.round(((uniqueViewers - views) / uniqueViewers) * 100)) : 0,
      };
    });

    const totalDwellAll = Array.from(viewersMap.values()).reduce((sum, v) => sum + v.dwellSec, 0);
    const avgTotalDwellSec = uniqueViewers > 0 ? Math.round(totalDwellAll / uniqueViewers) : 0;
    const expectedSlidesForCompletion = Math.max(
      1,
      perSlideRaw.length > 0 ? maxSlideIdx + 1 : 0,
      Number(req.query.totalSlides) || 0
    );
    const completedViewers = Array.from(viewersMap.values()).filter(
      (v) => v.slideSet.size >= expectedSlidesForCompletion
    ).length;

    res.json({
      ok: true,
      summary: {
        deckId,
        totalViews: rec.events.length,
        uniqueViewers,
        completionRatePct: uniqueViewers > 0 ? Math.min(100, Math.round((completedViewers / uniqueViewers) * 100)) : 0,
        avgTotalDwellSec,
        perSlide,
        recentSessions: Array.from(viewersMap.values())
          .slice(-8)
          .reverse()
          .map((v) => ({
            viewerLabel: v.viewerLabel,
            source: v.source,
            startedAt: new Date(v.startedAt).toISOString(),
            slidesViewed: v.slideSet.size,
            dwellSec: v.dwellSec,
          })),
      },
    });
  });

  app.delete('/api/deck-analytics/:deckId', analyticsResetLimiter, async (req, res) => {
    const deckId = String(req.params.deckId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
    const all = await readJsonMap<ServerDeckAnalyticsRecord>(deckAnalyticsFile);
    delete all[deckId];
    await writeJsonMap(deckAnalyticsFile, all);
    res.json({ ok: true });
  });

  // Branded Review Rooms (/room/:roomId)
  app.post('/api/deck-rooms', async (req, res) => {
    try {
      const rooms = await readJsonMap<ServerReviewRoomRecord>(deckRoomsFile);
      const roomId = String(req.body?.roomId || `room_${Date.now().toString(36)}`)
        .replace(/[^a-zA-Z0-9_-]/g, '')
        .slice(0, 64);
      const existing = rooms[roomId];
      const record: ServerReviewRoomRecord = {
        roomId,
        deckSceneId: String(req.body?.deckSceneId || '').slice(0, 100),
        deckTitle: String(req.body?.deckTitle || 'Executive Review Room').slice(0, 160),
        config: (req.body?.config && typeof req.body.config === 'object' ? req.body.config : {}) as Record<string, unknown>,
        deckState: (req.body?.deckState && typeof req.body.deckState === 'object' ? req.body.deckState : {}) as Record<string, unknown>,
        linkedBoards: Array.isArray(req.body?.linkedBoards) ? req.body.linkedBoards.slice(0, 12) : [],
        comments: existing?.comments || [],
        approval: existing?.approval || { status: 'pending', updatedAt: new Date().toISOString() },
        updatedAt: new Date().toISOString(),
      };
      rooms[roomId] = record;
      await writeJsonMap(deckRoomsFile, rooms);
      res.status(201).json({ ok: true, room: record });
    } catch (err) {
      res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to publish review room.' });
    }
  });

  app.get('/api/deck-rooms/:roomId', async (req, res) => {
    const roomId = String(req.params.roomId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    const rooms = await readJsonMap<ServerReviewRoomRecord>(deckRoomsFile);
    const found = rooms[roomId];
    if (!found) {
      res.status(404).json({ ok: false, error: 'Review Room not found.' });
      return;
    }
    res.json({
      ok: true,
      room: {
        ...found,
        comments: found.comments || [],
        approval: found.approval || { status: 'pending', updatedAt: found.updatedAt },
      },
    });
  });

  app.post('/api/deck-rooms/:roomId/comment', async (req, res) => {
    const roomId = String(req.params.roomId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    const rooms = await readJsonMap<ServerReviewRoomRecord>(deckRoomsFile);
    const room = rooms[roomId];
    if (!room) {
      res.status(404).json({ ok: false, error: 'Review Room not found.' });
      return;
    }
    room.comments = room.comments || [];
    if (req.body?.action === 'toggle-resolve' && typeof req.body?.commentId === 'string') {
      room.comments = room.comments.map((c) =>
        c.id === req.body.commentId ? { ...c, resolved: !c.resolved } : c
      );
    } else {
      const text = String(req.body?.text || '').trim().slice(0, 400);
      if (!text) {
        res.status(400).json({ ok: false, error: 'Comment text is required.' });
        return;
      }
      const nextComment: ServerReviewRoomComment = {
        id: `rmc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        slideId: String(req.body?.slideId || 'slide_1').slice(0, 64),
        slideIdx: Number.isFinite(Number(req.body?.slideIdx)) ? Number(req.body.slideIdx) : undefined,
        author: String(req.body?.author || 'Stakeholder').trim().slice(0, 60) || 'Stakeholder',
        text,
        xPct: Number.isFinite(Number(req.body?.xPct)) ? Math.max(4, Math.min(96, Number(req.body.xPct))) : undefined,
        yPct: Number.isFinite(Number(req.body?.yPct)) ? Math.max(6, Math.min(94, Number(req.body.yPct))) : undefined,
        resolved: false,
        createdAt: new Date().toISOString(),
      };
      room.comments = [...room.comments, nextComment].slice(-120);
    }
    room.updatedAt = new Date().toISOString();
    rooms[roomId] = room;
    await writeJsonMap(deckRoomsFile, rooms);
    res.json({ ok: true, room });
  });

  app.post('/api/deck-rooms/:roomId/approval', async (req, res) => {
    const roomId = String(req.params.roomId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    const rooms = await readJsonMap<ServerReviewRoomRecord>(deckRoomsFile);
    const room = rooms[roomId];
    if (!room) {
      res.status(404).json({ ok: false, error: 'Review Room not found.' });
      return;
    }
    const status =
      req.body?.status === 'approved' || req.body?.status === 'changes_requested'
        ? req.body.status
        : 'pending';
    room.approval = {
      status,
      reviewer: String(req.body?.reviewer || 'Executive Reviewer').trim().slice(0, 60) || 'Executive Reviewer',
      note: typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 240) : '',
      updatedAt: new Date().toISOString(),
    };
    room.updatedAt = new Date().toISOString();
    rooms[roomId] = room;
    await writeJsonMap(deckRoomsFile, rooms);
    res.json({ ok: true, room });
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
  const wss = new WebSocketServer({ noServer: true, maxPayload: 2 * 1024 * 1024 });
  const deckLiveWss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });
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

  server.on('upgrade', (request, socket, head) => {
    const reqUrl = new URL(request.url || '/', 'http://localhost');
    if (reqUrl.pathname === '/ws/collab') {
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
      const sessions = await readJsonMap<ServerDeckLiveSession>(deckLiveFile);
      const found = sessions[sessionId];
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
          name?: string;
          color?: string;
          x?: number;
          y?: number;
          zoom?: number;
          pageId?: string;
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
              yjsUpdate: yjsElements.length > 0 || yjsComments.length > 0 ? yjsRoomStore.encodeSyncStep2(roomId) : undefined,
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
          broadcastToRoom(
            activePeer.roomId,
            {
              type: 'cursor:moved',
              clientId: activePeer.clientId,
              name: activePeer.name,
              color: activePeer.color,
              x: activePeer.x,
              y: activePeer.y,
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
