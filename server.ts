import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs/promises';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import {
  PersistedWorkspacePayload,
  sanitizeWorkspacePayload,
} from './src/utils/workspaceStoreLogic';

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
  updatedAt: number;
}

const collabRooms = new Map<string, CollabRoom>();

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
  const PORT = 3000;

  app.use(express.json({ limit: '12mb' }));

  const dataDir = path.resolve(__dirname, '.velum-data');
  const workspaceStateFile = path.join(dataDir, 'workspace.json');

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

  async function writePersistedWorkspace(payload: PersistedWorkspacePayload): Promise<void> {
    await fs.mkdir(dataDir, { recursive: true });
    const tmpFile = `${workspaceStateFile}.${Date.now()}.tmp`;
    await fs.writeFile(tmpFile, JSON.stringify(payload), 'utf-8');
    await fs.rename(tmpFile, workspaceStateFile);
  }

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      activeRooms: collabRooms.size,
      timestamp: new Date().toISOString(),
    });
  });

  // Real persistent workspace backend endpoints
  app.get('/api/workspace/health', async (_req, res) => {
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

  app.get('/api/workspace/state', async (_req, res) => {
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
    });
  });

  app.put('/api/workspace/state', async (req, res) => {
    try {
      const checked = sanitizeWorkspacePayload(req.body);
      if (!checked.ok) {
        res.status(400).json({ ok: false, error: checked.error });
        return;
      }
      const nextPayload: PersistedWorkspacePayload = {
        ...checked.payload,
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
      const message = err instanceof Error ? err.message : 'Failed to persist workspace state.';
      res.status(500).json({ ok: false, error: message });
    }
  });

  // POST /api/ai/diagram — Text-to-Diagram via Gemini (`gemini-4-hydrogen`)
  app.post('/api/ai/diagram', async (req, res) => {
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

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'GEMINI_API_KEY is not configured. Please check Settings > Secrets or use the instant Mermaid compiler.',
        });
        return;
      }

      const direction = parameters?.direction || 'LR';
      const complexity = parameters?.complexity || 'detailed';
      const nodeCountHint =
        complexity === 'concise' ? '4 to 5 nodes' : complexity === 'microservices' ? '7 to 10 nodes' : '5 to 7 nodes';

      const response = await withGeminiRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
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
  app.post('/api/ai/wireframe-code', async (req, res) => {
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

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'GEMINI_API_KEY is not configured in Settings > Secrets. Using local deterministic compiler instead.',
        });
        return;
      }

      const targetLang = parameters?.targetLanguage || 'react-tailwind';
      const theme = parameters?.theme || 'light';

      const response = await withGeminiRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Convert the following Velum wireframe elements into clean, production-ready code.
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

  // POST /api/ai/generate — Mode-Aware Create or Iterative Edit via gemini-2.5-flash
  app.post('/api/ai/generate', async (req, res) => {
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

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured. Add it in Settings > Secrets to run AI Co-Architect.',
        });
        return;
      }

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

      const response = await withGeminiRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `You are Velum AI Co-Architect.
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

  // POST /api/ai/photo-to-canvas — Whiteboard/Screenshot Multimodal Vision Extraction via gemini-2.5-flash
  app.post('/api/ai/photo-to-canvas', async (req, res) => {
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

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured. Add it in Settings > Secrets to convert photos into editable canvases.',
        });
        return;
      }

      const hint = typeof body.promptHint === 'string' ? body.promptHint.trim().slice(0, 600) : '';

      const response = await withGeminiRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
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
  app.post('/api/ai/image-to-diagram', async (req, res) => {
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

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured. Configure it to convert architecture images into DSL.',
        });
        return;
      }

      const response = await withGeminiRetry(() =>
        ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: {
            parts: [
              { inlineData: { mimeType, data: rawData } },
              {
                text: `Convert this architecture diagram image into Velum Architecture DSL (Eraser-compatible syntax).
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

  // POST /api/ai/analyze — Architecture Auditor, Workshop Synthesizer & RFC Writer via gemini-2.5-flash
  app.post('/api/ai/analyze', async (req, res) => {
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
      const sceneTitle = typeof body.sceneTitle === 'string' ? body.sceneTitle.slice(0, 120) : 'Velum Board';
      const folderContext = typeof body.folderContext === 'string' ? body.folderContext.slice(0, 1500) : '';

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured. Add it in Settings > Secrets to run AI analysis.',
        });
        return;
      }

      if (task === 'audit') {
        if (nodes.length === 0) {
          res.status(400).json({ error: 'Add architecture nodes onto the canvas before auditing.' });
          return;
        }
        const response = await withGeminiRetry(() =>
          ai.models.generateContent({
            model: 'gemini-4-hydrogen',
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
        const response = await withGeminiRetry(() =>
          ai.models.generateContent({
            model: 'gemini-4-hydrogen',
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
      const response = await withGeminiRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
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

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = http.createServer(app);

  // Real-time WebSocket Collaboration Rooms (/ws/collab) on Port 3000
  const wss = new WebSocketServer({ server, path: '/ws/collab' });

  wss.on('connection', (ws) => {
    let activePeer: RoomPeer | null = null;

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as {
          type: string;
          roomId?: string;
          clientId?: string;
          name?: string;
          color?: string;
          x?: number;
          y?: number;
          laserPoint?: { x: number; y: number } | null;
          selectedIds?: string[];
          elements?: unknown[];
        };

        if (msg.type === 'room:join' && msg.roomId && msg.clientId) {
          const roomId = String(msg.roomId).slice(0, 128);
          const clientId = String(msg.clientId).slice(0, 64);

          if (!collabRooms.has(roomId)) {
            collabRooms.set(roomId, { peers: new Map(), updatedAt: Date.now() });
          }
          const room = collabRooms.get(roomId)!;

          activePeer = {
            ws,
            clientId,
            roomId,
            name: String(msg.name || 'Guest').slice(0, 60),
            color: String(msg.color || '#6965db').slice(0, 20),
            x: 0,
            y: 0,
          };
          room.peers.set(clientId, activePeer);

          // Send room init state to joining peer (only hydrate elements when another active peer is present)
          ws.send(
            JSON.stringify({
              type: 'room:init',
              peers: getRoomRoster(room).filter((p) => p.clientId !== clientId),
              elements: room.peers.size > 1 ? room.latestElements || null : null,
            })
          );

          // Broadcast join to other peers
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

        if (msg.type === 'cursor:moved') {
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
          room.latestElements = msg.elements.slice(0, 400);
          room.updatedAt = Date.now();
          broadcastToRoom(
            activePeer.roomId,
            {
              type: 'scene:update',
              clientId: activePeer.clientId,
              elements: room.latestElements,
            },
            activePeer.clientId
          );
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
      broadcastToRoom(activePeer.roomId, {
        type: 'user:left',
        clientId: activePeer.clientId,
      });
      if (room.peers.size === 0) {
        collabRooms.delete(activePeer.roomId);
      }
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Velum Studio full-stack server (HTTP + WS) running on http://localhost:${PORT}`);
  });
}

startServer();
