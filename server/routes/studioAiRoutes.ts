import type { Express, Request, RequestHandler } from 'express';
import type { GoogleGenAI } from '@google/genai';
import {
  executeGeminiWithFallback,
  executeStructuredAiTask,
  getAiCapabilitiesSummary,
} from '../ai/providerRouter';
import { type AiTaskComplexity, normalizeAiSpeedProfile } from '../../src/utils/aiProviderLayer';
import {
  auditAndFixSlideDesign,
  generateLocalMagicDesignVariants,
  localInlineRewrite,
  localMagicSwitch,
  type DeckDesignCriticIssue,
  type DeckMagicDesignVariant,
} from '../../src/utils/deckAiDesign';
import {
  DECK_CANVAS_HEIGHT,
  DECK_CANVAS_WIDTH,
  nextDeckElId,
  type DeckCanvasElement,
} from '../../src/utils/deckCanvas';
import {
  createDefaultDeckState,
  type DeckBrandKit,
  type DeckSlide,
  type DeckState,
} from '../../src/utils/deckEngine';

export type AuthorizedAiResult =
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
    };

export interface StudioAiRoutesDeps {
  requireAuth: (minScope?: 'read' | 'read-write' | 'admin') => RequestHandler;
  aiAssistLimiter: RequestHandler;
  aiPipelineLimiter: RequestHandler;
  resolveAuthorizedAiClient: () => Promise<AuthorizedAiResult>;
  withGeminiRetry: <T>(fn: () => Promise<T>, maxRetries?: number) => Promise<T>;
  withGeminiModelRetry: <T>(
    fn: (model: string) => Promise<T>,
    primaryModel?: string,
    fallbackModel?: string
  ) => Promise<T>;
  extractCleanErrorMessage: (err: unknown, fallback: string) => string;
}

export function registerStudioAiRoutes(app: Express, deps: StudioAiRoutesDeps): void {
  const {
    requireAuth,
    aiAssistLimiter,
    aiPipelineLimiter,
    resolveAuthorizedAiClient,
    withGeminiRetry,
    extractCleanErrorMessage,
  } = deps;

  async function runStudioInteractionJson<T>(
    req: Request,
    aiAuth: Extract<AuthorizedAiResult, { ok: true }>,
    options: {
      complexity?: AiTaskComplexity;
      system_instruction: string;
      input: unknown;
      response_format: {
        type: 'text';
        mime_type: 'application/json';
        schema: Record<string, unknown>;
      };
      timeoutMs?: number;
    }
  ): Promise<{ result: T; model: string; fallbackUsed: boolean; providerLabel: string }> {
    const speedProfile = normalizeAiSpeedProfile(
      req.body?.speedProfile ?? req.headers['x-calque-ai-speed']
    );
    const { result: interaction, model, fallbackUsed } = await executeGeminiWithFallback({
      complexity: options.complexity || 'standard',
      speedProfile,
      configuredOverride: aiAuth.modelName,
      timeoutMs: options.timeoutMs ?? 12000,
      run: (candidateModel) =>
        aiAuth.ai.interactions.create({
          model: candidateModel,
          store: false,
          system_instruction: options.system_instruction,
          input: options.input as string,
          response_format: options.response_format,
        }),
    });
    const rawText = (interaction as unknown as { output_text?: string }).output_text || '';
    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
    const parsed = JSON.parse(cleaned) as T;
    const providerLabel = aiAuth.isByok
      ? `Gemini (${model}) · BYOK`
      : fallbackUsed
      ? `Gemini (${model}) · Auto-fallback`
      : `Gemini (${model})`;
    return { result: parsed, model, fallbackUsed, providerLabel };
  }

  // GET /api/ai/capabilities — Non-secret status of configured AI providers & optional integrations
  app.get('/api/ai/capabilities', requireAuth('read'), (_req, res) => {
    res.json({
      ok: true,
      ...getAiCapabilitiesSummary(),
    });
  });

  // POST /api/ai/studio-assist — Structured Gemini Interactions API for Calque Studio Co-Planners & Triage
  app.post('/api/ai/studio-assist', requireAuth('read-write'), aiAssistLimiter, async (req, res) => {
    const action = typeof req.body?.action === 'string' ? req.body.action.trim() : '';
    const rawPrompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    if (rawPrompt.length > 16000) {
      res.status(400).json({
        ok: false,
        error: `Prompt exceeds 16,000 characters (${rawPrompt.length}). Split it into smaller requests.`,
      });
      return;
    }
    const prompt = rawPrompt;

    const aiAuth = await resolveAuthorizedAiClient();
    const isDeckDesignAction =
      action === 'deck-magic-design' ||
      action === 'deck-magic-switch' ||
      action === 'deck-inline-rewrite' ||
      action === 'deck-design-critic';

    if (!aiAuth.ok && isDeckDesignAction && aiAuth.reason === 'disabled') {
      res.status(aiAuth.status).json({
        ok: false,
        error: aiAuth.error,
      });
      return;
    }

    if (action === 'deck-magic-design') {
      const slide = req.body?.slide as DeckSlide | undefined;
      if (!slide || typeof slide !== 'object') {
        res.status(400).json({ ok: false, error: 'A slide payload is required for Magic Design.' });
        return;
      }
      const deckTheme = typeof req.body?.deckTheme === 'string' ? req.body.deckTheme : undefined;
      const brandKit =
        req.body?.brandKit && typeof req.body.brandKit === 'object'
          ? (req.body.brandKit as DeckBrandKit)
          : undefined;

      if (aiAuth.ok) {
        try {
          const slideDigest = {
            title: slide.title,
            kicker: slide.kicker,
            subtitle: slide.subtitle,
            bullets: slide.bullets,
            metrics: slide.metrics,
            elements: (slide.elements || []).slice(0, 20).map((e) => ({
              id: e.id,
              kind: e.kind,
              role: e.role,
              text: e.text?.slice(0, 220),
              src: e.src,
            })),
          };
          const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson<{
            variants?: Array<{
              id?: string;
              name?: string;
              description?: string;
              backgroundColor?: string;
              surface?: 'paper' | 'cream' | 'ink';
              elements?: Array<Partial<DeckCanvasElement>>;
            }>;
          }>(req, aiAuth, {
            complexity: 'standard',
            timeoutMs: 10000,
            system_instruction:
              'You are a Principal Presentation Art Director designing 3 genuinely distinct 1280x720 slide layout variants ("Editorial Split", "Dark Spotlight", "Metric Grid Cards"). Preserve all factual text and metrics. Keep every element strictly inside x:[48..1232], y:[48..672] with WCAG AA contrast.',
            input: `Theme: ${deckTheme || 'default'}\nBrandKit: ${JSON.stringify(brandKit || {})}\nSlide:\n${JSON.stringify(slideDigest)}`,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  variants: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        id: { type: 'string' },
                        name: { type: 'string' },
                        description: { type: 'string' },
                        backgroundColor: { type: 'string' },
                        surface: { type: 'string', enum: ['paper', 'cream', 'ink'] },
                        elements: {
                          type: 'array',
                          items: {
                            type: 'object',
                            properties: {
                              kind: { type: 'string', enum: ['text', 'shape', 'image', 'link'] },
                              x: { type: 'number' },
                              y: { type: 'number' },
                              width: { type: 'number' },
                              height: { type: 'number' },
                              zIndex: { type: 'number' },
                              text: { type: 'string' },
                              role: { type: 'string', enum: ['display', 'heading', 'body', 'caption', 'kicker'] },
                              fontFamily: { type: 'string' },
                              fontSize: { type: 'number' },
                              fontWeight: { type: 'number', enum: [400, 500, 600, 700] },
                              color: { type: 'string' },
                              fill: { type: 'string' },
                              shapeType: { type: 'string', enum: ['rect', 'rounded', 'pill', 'circle'] },
                              borderRadius: { type: 'number' },
                              label: { type: 'string' },
                              src: { type: 'string' },
                            },
                            required: ['kind', 'x', 'y', 'width', 'height'],
                          },
                        },
                      },
                      required: ['id', 'name', 'description', 'backgroundColor', 'surface', 'elements'],
                    },
                  },
                },
                required: ['variants'],
              },
            },
          });

          const sanitizedVariants: DeckMagicDesignVariant[] = (parsed.variants || [])
            .slice(0, 3)
            .filter((v) => Array.isArray(v.elements) && v.elements.length > 0)
            .map((v, idx) => ({
              id: String(v.id || `ai_variant_${idx + 1}`).slice(0, 64),
              name: String(v.name || `Variant ${idx + 1}`).slice(0, 80),
              description: String(v.description || 'AI art-directed layout').slice(0, 200),
              backgroundColor:
                typeof v.backgroundColor === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(v.backgroundColor)
                  ? v.backgroundColor
                  : '#ffffff',
              surface: v.surface === 'ink' || v.surface === 'cream' ? v.surface : 'paper',
              elements: (v.elements || []).slice(0, 24).map((el, elIdx) => ({
                id: nextDeckElId(el.kind || 'text'),
                kind: el.kind === 'shape' || el.kind === 'image' || el.kind === 'link' ? el.kind : 'text',
                x: Math.max(0, Math.min(DECK_CANVAS_WIDTH - 40, Number(el.x) || 72)),
                y: Math.max(0, Math.min(DECK_CANVAS_HEIGHT - 24, Number(el.y) || 72)),
                width: Math.max(24, Math.min(DECK_CANVAS_WIDTH, Number(el.width) || 320)),
                height: Math.max(16, Math.min(DECK_CANVAS_HEIGHT, Number(el.height) || 80)),
                zIndex: Number.isFinite(Number(el.zIndex)) ? Number(el.zIndex) : elIdx + 1,
                rotation: 0,
                opacity: 100,
                ...(el.text !== undefined ? { text: String(el.text) } : {}),
                ...(el.role ? { role: el.role } : {}),
                ...(el.fontFamily ? { fontFamily: String(el.fontFamily) } : {}),
                ...(el.fontSize ? { fontSize: Math.max(10, Math.min(160, Number(el.fontSize))) } : {}),
                ...(el.fontWeight ? { fontWeight: el.fontWeight } : {}),
                ...(el.color ? { color: String(el.color) } : {}),
                ...(el.fill ? { fill: String(el.fill) } : {}),
                ...(el.shapeType ? { shapeType: el.shapeType } : {}),
                ...(el.borderRadius !== undefined ? { borderRadius: Number(el.borderRadius) || 0 } : {}),
                ...(el.label ? { label: String(el.label) } : {}),
                ...(el.src ? { src: String(el.src) } : {}),
              })) as DeckCanvasElement[],
            }));

          if (sanitizedVariants.length > 0) {
            res.json({
              ok: true,
              source: 'ai',
              model,
              fallbackUsed,
              result: { variants: sanitizedVariants },
            });
            return;
          }
        } catch {
          // Fall back cleanly to deterministic Magic Design variants
        }
      }

      res.json({
        ok: true,
        source: 'local-deterministic',
        model: 'local-deterministic',
        fallbackUsed: true,
        result: { variants: generateLocalMagicDesignVariants(slide, deckTheme, brandKit) },
      });
      return;
    }

    if (action === 'deck-magic-switch') {
      const target =
        req.body?.target === 'summary-doc' ||
        req.body?.target === 'reel-9x16' ||
        req.body?.target === 'translate'
          ? req.body.target
          : null;
      if (!target) {
        res.status(400).json({
          ok: false,
          error: 'target must be "summary-doc", "reel-9x16", or "translate".',
        });
        return;
      }
      const language =
        typeof req.body?.language === 'string' ? req.body.language.trim().slice(0, 40) : 'Spanish';
      const deckTitle =
        typeof req.body?.deckTitle === 'string' ? req.body.deckTitle.trim().slice(0, 160) : 'Calque Deck';
      const slides = Array.isArray(req.body?.slides) ? (req.body.slides as DeckSlide[]).slice(0, 60) : [];
      const baseDeck = createDefaultDeckState('blank');
      const pseudoDeck: DeckState = {
        ...baseDeck,
        slides,
        reviewRoom: { ...baseDeck.reviewRoom, title: deckTitle },
      };

      if (aiAuth.ok && slides.length > 0) {
        try {
          if (target === 'summary-doc') {
            const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson<{
              summaryMarkdown?: string;
            }>(req, aiAuth, {
              complexity: 'standard',
              timeoutMs: 10000,
              system_instruction:
                'You are an Executive Chief of Staff converting a presentation deck into a crisp, structured Markdown executive brief.',
              input: `Deck Title: ${deckTitle}\nSlides:\n${JSON.stringify(
                slides.map((s) => ({
                  title: s.title,
                  kicker: s.kicker,
                  subtitle: s.subtitle,
                  bullets: s.bullets,
                  metrics: s.metrics,
                  speakerNotes: s.speakerNotes,
                  texts: (s.elements || []).filter((e) => e.kind === 'text').map((e) => e.text),
                }))
              ).slice(0, 9000)}`,
              response_format: {
                type: 'text',
                mime_type: 'application/json',
                schema: {
                  type: 'object',
                  properties: {
                    summaryMarkdown: { type: 'string' },
                  },
                  required: ['summaryMarkdown'],
                },
              },
            });
            if (typeof parsed.summaryMarkdown === 'string' && parsed.summaryMarkdown.trim()) {
              res.json({
                ok: true,
                source: 'ai',
                model,
                fallbackUsed,
                result: { summaryMarkdown: parsed.summaryMarkdown },
              });
              return;
            }
          } else if (target === 'translate') {
            const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson<{
              updates?: Array<{
                id: string;
                kicker?: string;
                title?: string;
                subtitle?: string;
                bullets?: string[];
                elementTexts?: Array<{ id: string; text: string }>;
              }>;
            }>(req, aiAuth, {
              complexity: 'standard',
              timeoutMs: 10000,
              system_instruction: `Translate all presentation copy accurately into natural business ${language}. Preserve exact slide IDs and element IDs.`,
              input: JSON.stringify(
                slides.map((s) => ({
                  id: s.id,
                  kicker: s.kicker,
                  title: s.title,
                  subtitle: s.subtitle,
                  bullets: s.bullets,
                  elementTexts: (s.elements || [])
                    .filter((e) => e.kind === 'text' && e.text)
                    .map((e) => ({ id: e.id, text: e.text })),
                }))
              ).slice(0, 9000),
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
                          kicker: { type: 'string' },
                          title: { type: 'string' },
                          subtitle: { type: 'string' },
                          bullets: { type: 'array', items: { type: 'string' } },
                          elementTexts: {
                            type: 'array',
                            items: {
                              type: 'object',
                              properties: {
                                id: { type: 'string' },
                                text: { type: 'string' },
                              },
                              required: ['id', 'text'],
                            },
                          },
                        },
                        required: ['id'],
                      },
                    },
                  },
                  required: ['updates'],
                },
              },
            });

            if (Array.isArray(parsed.updates) && parsed.updates.length > 0) {
              const updateMap = new Map(parsed.updates.map((u) => [u.id, u]));
              const translatedSlides = slides.map((s) => {
                const u = updateMap.get(s.id);
                if (!u) return s;
                const elTextMap = new Map((u.elementTexts || []).map((et) => [et.id, et.text]));
                return {
                  ...s,
                  kicker: u.kicker ?? s.kicker,
                  title: u.title ?? s.title,
                  subtitle: u.subtitle ?? s.subtitle,
                  bullets: Array.isArray(u.bullets) ? u.bullets : s.bullets,
                  elements: s.elements?.map((el) =>
                    el.kind === 'text' && elTextMap.has(el.id)
                      ? { ...el, text: elTextMap.get(el.id), richSpans: undefined }
                      : el
                  ),
                };
              });
              res.json({
                ok: true,
                source: 'ai',
                model,
                fallbackUsed,
                result: { slides: translatedSlides },
              });
              return;
            }
          }
        } catch {
          // Fall back cleanly to deterministic Magic Switch
        }
      }

      res.json({
        ok: true,
        source: 'local-deterministic',
        model: 'local-deterministic',
        fallbackUsed: true,
        result: localMagicSwitch(target, pseudoDeck, { language }),
      });
      return;
    }

    if (action === 'deck-inline-rewrite') {
      const mode =
        req.body?.mode === 'shorten' ||
        req.body?.mode === 'expand' ||
        req.body?.mode === 'grammar' ||
        req.body?.mode === 'tone'
          ? req.body.mode
          : 'rewrite';
      const tone = typeof req.body?.tone === 'string' ? req.body.tone.trim().slice(0, 60) : undefined;
      const text = typeof req.body?.text === 'string' ? req.body.text.slice(0, 4000) : '';
      if (!text.trim()) {
        res.status(400).json({ ok: false, error: 'Text is required for inline rewrite.' });
        return;
      }

      if (aiAuth.ok) {
        try {
          const directive =
            mode === 'shorten'
              ? 'Make the text significantly more concise while keeping the core meaning.'
              : mode === 'expand'
              ? 'Expand the text slightly with one clear, persuasive supporting clause.'
              : mode === 'grammar'
              ? 'Fix grammar, spelling, and punctuation without changing the author voice.'
              : mode === 'tone'
              ? `Rewrite the text in a crisp ${tone || 'executive'} tone.`
              : 'Polish the text for clarity, punchiness, and slide legibility.';
          const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson<{
            text?: string;
          }>(req, aiAuth, {
            complexity: 'simple',
            timeoutMs: 8000,
            system_instruction:
              'You are a concise presentation copywriter. Return only the rewritten text in JSON { text }.',
            input: `${directive}\n\nOriginal text:\n${text}`,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  text: { type: 'string' },
                },
                required: ['text'],
              },
            },
          });
          if (typeof parsed.text === 'string' && parsed.text.trim()) {
            res.json({
              ok: true,
              source: 'ai',
              model,
              fallbackUsed,
              result: { text: parsed.text.trim() },
            });
            return;
          }
        } catch {
          // Fall back cleanly to deterministic inline rewrite
        }
      }

      res.json({
        ok: true,
        source: 'local-deterministic',
        model: 'local-deterministic',
        fallbackUsed: true,
        result: { text: localInlineRewrite(mode, text, tone) },
      });
      return;
    }

    if (action === 'deck-design-critic') {
      const slide = req.body?.slide as DeckSlide | undefined;
      if (!slide || typeof slide !== 'object') {
        res.status(400).json({ ok: false, error: 'A slide payload is required for Design Critic.' });
        return;
      }
      const canvasWidth = Number.isFinite(Number(req.body?.canvasWidth))
        ? Math.max(200, Number(req.body.canvasWidth))
        : DECK_CANVAS_WIDTH;
      const canvasHeight = Number.isFinite(Number(req.body?.canvasHeight))
        ? Math.max(200, Number(req.body.canvasHeight))
        : DECK_CANVAS_HEIGHT;

      const deterministicAudit = auditAndFixSlideDesign(slide, canvasWidth, canvasHeight);

      if (aiAuth.ok && (slide.elements || []).length > 0) {
        try {
          const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson<{
            notes?: Array<{ elementId?: string; message: string; severity?: 'warning' | 'error' }>;
          }>(req, aiAuth, {
            complexity: 'simple',
            timeoutMs: 8000,
            system_instruction:
              'You are a Presentation Design Critic reviewing slide layout hierarchy, density, and visual balance. Return up to 3 concise, actionable critique notes if any exist.',
            input: `Canvas: ${canvasWidth}x${canvasHeight}\nExisting geometric/contrast fixes already applied: ${deterministicAudit.issues.length}\nElements:\n${JSON.stringify(
              (slide.elements || []).slice(0, 20).map((e) => ({
                id: e.id,
                kind: e.kind,
                x: e.x,
                y: e.y,
                width: e.width,
                height: e.height,
                fontSize: e.fontSize,
                text: e.text?.slice(0, 120),
              }))
            )}`,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  notes: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        elementId: { type: 'string' },
                        message: { type: 'string' },
                        severity: { type: 'string', enum: ['warning', 'error'] },
                      },
                      required: ['message'],
                    },
                  },
                },
                required: ['notes'],
              },
            },
          });

          const extraIssues: DeckDesignCriticIssue[] = (parsed.notes || [])
            .slice(0, 3)
            .filter((n) => typeof n.message === 'string' && n.message.trim())
            .map((n, idx) => ({
              id: `ai_critic_${idx}_${Date.now().toString(36)}`,
              elementId: n.elementId,
              kind: 'cramped-margin',
              severity: n.severity === 'error' ? 'error' : 'warning',
              message: n.message.trim().slice(0, 220),
              autoFixed: false,
            }));

          res.json({
            ok: true,
            source: 'ai',
            model,
            fallbackUsed,
            result: {
              issues: [...deterministicAudit.issues, ...extraIssues],
              fixedElements: deterministicAudit.fixedElements,
            },
          });
          return;
        } catch {
          // Fall back cleanly to deterministic audit
        }
      }

      res.json({
        ok: true,
        source: 'local-deterministic',
        model: 'local-deterministic',
        fallbackUsed: true,
        result: deterministicAudit,
      });
      return;
    }

    if (!aiAuth.ok) {
      res.status(aiAuth.status).json({
        ok: false,
        error: aiAuth.error,
      });
      return;
    }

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
        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: 'standard',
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
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage(err, 'Gemini plan co-planner failed.'),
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
        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: 'simple',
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
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage(err, 'Gemini triage assistant failed.'),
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
      const designSystemContext =
        typeof req.body?.designSystemContext === 'string'
          ? req.body.designSystemContext.slice(0, 2400)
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
        const dsHint = designSystemContext
          ? `\nFollow this active DESIGN.md contract strictly (palette, radius, typography, components, and principles):\n${designSystemContext}\n`
          : '';
        const textInstruction = `Design realistic, cohesive ${preset} product screens for: "${prompt || 'Uploaded UI wireframe sketch'}".
${screenCountHint}${ctxHint}${dsHint}
Each screen should include 6 to 12 UI components chosen from: navbar, hero, button, input, card, metric, list, tabs, avatar, modal, sidebar, table, toast, tabbar, icon, container, custom_html.
When a bespoke widget (e.g., pricing tier matrix, analytics sparkline, stepper, checkout breakdown, skeleton loader, or interactive card) exceeds standard presets, use type="custom_html" with crisp semantic HTML + inline style using var(--frame-surface), var(--frame-surface-alt), var(--frame-ink), var(--frame-muted), var(--frame-border), var(--frame-accent), var(--frame-accent-text). Never emit <script> tags or inline event handlers.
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

        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: 'standard',
          system_instruction:
            'You are a Principal Product Designer building AI-native, token-bound multi-screen UI artboards. Keep copy crisp, domain-authentic, accessible, and never emit script tags or inline JS handlers inside customHtml.',
          input: inputPayload,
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
                                'container',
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
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage(err, 'Gemini Frame UI generation failed.'),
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

        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: 'simple',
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
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage(err, 'Gemini UX copy rewrite failed.'),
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
      const designSystemContext =
        typeof req.body?.designSystemContext === 'string'
          ? req.body.designSystemContext.slice(0, 2400)
          : '';
      if (!prompt) {
        res.status(400).json({ ok: false, error: 'Enter a design edit instruction.' });
        return;
      }

      try {
        const ctxNote = workspaceContext ? `\nWorkspace context:\n${workspaceContext}\n` : '';
        const dsNote = designSystemContext
          ? `\nActive DESIGN.md contract (match palette, typography, radius, and component style):\n${designSystemContext}\n`
          : '';
        const nodeTypeEnum = [
          'navbar', 'hero', 'button', 'input', 'card', 'metric',
          'list', 'tabs', 'avatar', 'modal', 'sidebar', 'table',
          'toast', 'tabbar', 'icon', 'container', 'custom_html',
        ];
        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: 'standard',
          system_instruction:
            'You are an AI-Native Product Design Copilot emitting a minimal, non-destructive JSON patch for Calque Frame. Never delete unrelated nodes. Use type="custom_html" with clean semantic HTML/SVG and CSS variables (var(--frame-surface), var(--frame-surface-alt), var(--frame-ink), var(--frame-muted), var(--frame-border), var(--frame-accent), var(--frame-accent-text)) whenever the user asks for bespoke widgets (pricing cards, charts, steppers, skeletons, date pickers, KPI grids). Never include <script> tags or inline on*= event handlers.',
          input: `Instruction: "${prompt}"\nTarget artboard: "${targetArtboardId}"\nSelected node: "${selectedNodeId || 'none'}"${ctxNote}${dsNote}\nCurrent artboards:\n${JSON.stringify(artboardsSummary).slice(0, 9000)}`,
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
                      type: { type: 'string', enum: nodeTypeEnum },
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
                      type: { type: 'string', enum: nodeTypeEnum },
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
                            type: { type: 'string', enum: nodeTypeEnum },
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
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage(err, 'Gemini Frame copilot failed.'),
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

        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: 'simple',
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
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage(err, 'Gemini token synthesizer failed.'),
        });
      }
      return;
    }

    if (action === 'frame-extract-reference') {
      const imageDataUrl =
        typeof req.body?.imageDataUrl === 'string' && req.body.imageDataUrl.startsWith('data:image/')
          ? req.body.imageDataUrl.slice(0, 6_000_000)
          : '';
      if (!imageDataUrl && !prompt) {
        res.status(400).json({
          ok: false,
          error: 'Attach a reference UI screenshot or describe the visual direction to extract.',
        });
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
        const instructionText = `Analyze this visual UI reference${prompt ? ` (notes: "${prompt}")` : ''} and extract a Google Stitch-style DESIGN.md system:
1. Summary of the visual tone and layout rhythm.
2. Corner radius scale (4 = sharp precision, 10 = balanced SaaS, 16 = soft rounded).
3. Density (compact, balanced, spacious).
4. Font display & body family recommendations (real web-safe / Google font names).
5. 3 to 5 concise design principles.
6. Accessible WCAG AA 6-digit hex palettes for light, dark, high-contrast, and warm-editorial modes derived from the reference colors.
7. An optional starter screen blueprint inspired by the reference structure (6 to 8 nodes, no script tags).`;

        const inputPayload: unknown = imageDataUrl
          ? (() => {
              const match = imageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
              if (!match) return instructionText;
              return [
                { type: 'text', text: instructionText },
                { type: 'image', mime_type: match[1], data: match[2] },
              ];
            })()
          : instructionText;

        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: 'standard',
          system_instruction:
            'You are a Staff Design Systems Architect extracting structured DESIGN.md tokens, typography, density, and starter layouts from UI reference screenshots. Use strict 6-digit hex codes and ensure WCAG AA readability.',
          input: inputPayload,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                summary: { type: 'string' },
                radiusScale: { type: 'number', enum: [4, 10, 16] },
                density: { type: 'string', enum: ['compact', 'balanced', 'spacious'] },
                fontDisplay: { type: 'string' },
                fontBody: { type: 'string' },
                principles: { type: 'array', items: { type: 'string' } },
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
                screen: {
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
                              'toast', 'tabbar', 'icon', 'container', 'custom_html',
                            ],
                          },
                          label: { type: 'string' },
                          sublabel: { type: 'string' },
                          variant: { type: 'string', enum: ['primary', 'secondary', 'surface', 'pastel'] },
                          height: { type: 'number' },
                          items: { type: 'array', items: { type: 'string' } },
                        },
                        required: ['type', 'label', 'variant'],
                      },
                    },
                  },
                  required: ['name', 'nodes'],
                },
              },
              required: ['summary', 'radiusScale', 'density', 'fontDisplay', 'fontBody', 'principles', 'modes'],
            },
          },
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage(err, 'Gemini reference extraction failed.'),
        });
      }
      return;
    }

    if (action === 'frame-explore-variants') {
      const artboardSummary = req.body?.artboard || null;
      const designSystemContext =
        typeof req.body?.designSystemContext === 'string'
          ? req.body.designSystemContext.slice(0, 2400)
          : '';
      if (!artboardSummary && !prompt) {
        res.status(400).json({ ok: false, error: 'Select an artboard or describe the screen to explore.' });
        return;
      }

      try {
        const dsNote = designSystemContext
          ? `\nActive DESIGN.md contract:\n${designSystemContext}\n`
          : '';
        const nodeTypeEnum = [
          'navbar', 'hero', 'button', 'input', 'card', 'metric',
          'list', 'tabs', 'avatar', 'modal', 'sidebar', 'table',
          'toast', 'tabbar', 'icon', 'container', 'custom_html',
        ];
        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: 'standard',
          system_instruction:
            'You are a Principal Product Designer exploring 3 genuinely distinct layout directions side by side (e.g., "Minimal Precision", "Compact Enterprise", "Editorial Split"). Return crisp, token-bound UI nodes with zero script tags.',
          input: `Explore 3 distinct visual/structural variants for this screen.${prompt ? `\nDirection notes: "${prompt}"` : ''}${dsNote}\nSource artboard:\n${JSON.stringify(artboardSummary || {}).slice(0, 6000)}`,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                summary: { type: 'string' },
                variants: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      name: { type: 'string' },
                      rationale: { type: 'string' },
                      nodes: {
                        type: 'array',
                        items: {
                          type: 'object',
                          properties: {
                            type: { type: 'string', enum: nodeTypeEnum },
                            label: { type: 'string' },
                            sublabel: { type: 'string' },
                            variant: { type: 'string', enum: ['primary', 'secondary', 'surface', 'pastel'] },
                            height: { type: 'number' },
                            customHtml: { type: 'string' },
                            items: { type: 'array', items: { type: 'string' } },
                          },
                          required: ['type', 'label', 'variant'],
                        },
                      },
                    },
                    required: ['name', 'rationale', 'nodes'],
                  },
                },
              },
              required: ['summary', 'variants'],
            },
          },
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage(err, 'Gemini variant exploration failed.'),
        });
      }
      return;
    }

    if (action === 'frame-regen-node') {
      const node = req.body?.node || null;
      const designSystemContext =
        typeof req.body?.designSystemContext === 'string'
          ? req.body.designSystemContext.slice(0, 2400)
          : '';
      if (!node) {
        res.status(400).json({ ok: false, error: 'Select a component node to regenerate.' });
        return;
      }

      try {
        const dsNote = designSystemContext
          ? `\nActive DESIGN.md contract:\n${designSystemContext}\n`
          : '';
        const nodeTypeEnum = [
          'navbar', 'hero', 'button', 'input', 'card', 'metric',
          'list', 'tabs', 'avatar', 'modal', 'sidebar', 'table',
          'toast', 'tabbar', 'icon', 'container', 'custom_html',
        ];
        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: 'simple',
          system_instruction:
            'You are a Senior UI Designer proposing 3 focused replacement alternatives for a single UI component node. Keep sizing realistic and use semantic CSS variables (var(--frame-surface), var(--frame-ink), var(--frame-muted), var(--frame-border), var(--frame-accent), var(--frame-accent-text)) if outputting custom_html. Never emit scripts.',
          input: `Selected node:\n${JSON.stringify(node).slice(0, 3000)}\nInstruction: "${prompt || 'Propose 3 sharper, higher-craft alternatives keeping the same purpose.'}"${dsNote}`,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                summary: { type: 'string' },
                alternatives: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      title: { type: 'string' },
                      rationale: { type: 'string' },
                      type: { type: 'string', enum: nodeTypeEnum },
                      label: { type: 'string' },
                      sublabel: { type: 'string' },
                      variant: { type: 'string', enum: ['primary', 'secondary', 'surface', 'pastel'] },
                      height: { type: 'number' },
                      customHtml: { type: 'string' },
                      items: { type: 'array', items: { type: 'string' } },
                    },
                    required: ['title', 'type', 'label', 'variant'],
                  },
                },
              },
              required: ['summary', 'alternatives'],
            },
          },
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage(err, 'Gemini component redo failed.'),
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

        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: 'standard',
          system_instruction:
            'You are a Principal AI-Native Process Architect generating complete BPMN 2.0 + AI agent + DMN workflows where AI executes repetitive steps and humans approve high-risk gates. Always return strictly valid JSON matching the schema.',
          input: inputPayload,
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
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage(err, 'Gemini BPMN generation failed.'),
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

        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: 'standard',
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
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage(err, 'Gemini Flow copilot edit failed.'),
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
        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: 'simple',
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
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage(err, 'Gemini DMN generation failed.'),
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
        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: 'standard',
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
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage(err, 'Gemini autopilot enrichment failed.'),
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
        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: 'simple',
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
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage(err, 'Gemini process optimization failed.'),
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
        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: 'simple',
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
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage(err, 'Gemini Atlas branch assist failed.'),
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
        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: 'standard',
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
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage(err, 'Gemini document-to-Atlas extraction failed.'),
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
        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: 'standard',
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
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage(err, 'Gemini Atlas copilot edit failed.'),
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
        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: 'simple',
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
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage(err, 'Gemini Atlas Q&A failed.'),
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

        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: 'standard',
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
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage(err, 'Gemini Deck Storyteller failed.'),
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
        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: 'simple',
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
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage(err, 'Gemini slide polish failed.'),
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
        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: 'standard',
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
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage(err, 'Gemini Deck copilot edit failed.'),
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
        const { result: parsed, model, fallbackUsed } = await runStudioInteractionJson(req, aiAuth, {
          complexity: 'simple',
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
        });
        res.json({ ok: true, model, fallbackUsed, result: parsed });
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: extractCleanErrorMessage(err, 'Gemini batch condense failed.'),
        });
      }
      return;
    }

    res.status(400).json({ ok: false, error: `Unsupported studio-assist action: ${action || '(none)'}` });
  });

  // POST /api/ai/suite-pipeline — Cross-Studio AI Suite Compiler (Schema + Flow + Plan + Deck)
  app.post('/api/ai/suite-pipeline', requireAuth('read-write'), aiPipelineLimiter, async (req, res) => {
    const rawPrompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    if (rawPrompt.length > 16000) {
      res.status(400).json({
        ok: false,
        error: `Prompt exceeds 16,000 characters (${rawPrompt.length}). Split it into smaller requests.`,
      });
      return;
    }
    const prompt = rawPrompt;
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
      const { result: parsed, providerLabel } = await runStudioInteractionJson(req, aiAuth, {
        complexity: 'standard',
        timeoutMs: 8500,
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
      });
      res.json({
        ok: true,
        aiPowered: true,
        providerLabel,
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
  app.post('/api/ai/kernel', requireAuth('read-write'), aiAssistLimiter, async (req, res) => {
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
      const { result: parsed, providerLabel } = await runStudioInteractionJson(req, aiAuth, {
        complexity: 'simple',
        timeoutMs: 8000,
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
      });
      res.json({
        ok: true,
        aiPowered: true,
        providerLabel,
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
  app.post('/api/ai/selection-action', requireAuth('read-write'), aiAssistLimiter, async (req, res) => {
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
      const { result: transform, model, providerLabel } = await runStudioInteractionJson(req, aiAuth, {
        complexity: 'simple',
        timeoutMs: 8000,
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
      });
      res.json({
        ok: true,
        aiPowered: true,
        model,
        providerLabel,
        transform,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: extractCleanErrorMessage(err, 'Gemini selection transform failed.'),
      });
    }
  });

  // POST /api/ai/operator — Provider-Independent Outcome-First Workspace Operator (Intent & Editable Plan)
  app.post('/api/ai/operator', requireAuth('read-write'), aiAssistLimiter, async (req, res) => {
    const rawPrompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    if (rawPrompt.length > 16000) {
      res.status(400).json({
        ok: false,
        error: `Prompt exceeds 16,000 characters (${rawPrompt.length}). Split it into smaller requests.`,
      });
      return;
    }
    const prompt = rawPrompt;
    const attachmentName =
      typeof req.body?.attachmentName === 'string' ? req.body.attachmentName.trim().slice(0, 120) : '';
    const attachmentExcerpt =
      typeof req.body?.attachmentExcerpt === 'string' ? req.body.attachmentExcerpt.trim().slice(0, 6000) : '';
    const memoryContext =
      typeof req.body?.memoryContext === 'string' ? req.body.memoryContext.trim().slice(0, 2000) : '';
    const workspaceDigest =
      typeof req.body?.workspaceDigest === 'string' ? req.body.workspaceDigest.trim().slice(0, 2000) : '';
    const targetSceneTitle =
      typeof req.body?.targetSceneTitle === 'string' ? req.body.targetSceneTitle.trim().slice(0, 160) : '';
    const targetSceneStudio =
      typeof req.body?.targetSceneStudio === 'string' ? req.body.targetSceneStudio.trim().slice(0, 40) : '';

    if (!prompt && !attachmentExcerpt) {
      res.status(400).json({ ok: false, error: 'Describe what you are trying to accomplish or attach a file.' });
      return;
    }

    const speedProfile = normalizeAiSpeedProfile(
      req.body?.speedProfile ?? req.headers['x-calque-ai-speed']
    );

    const result = await executeStructuredAiTask<{
      intent: 'suite-build' | 'doc-import' | 'board-improve' | 'design-flow' | 'workflow-create';
      intentLabel: string;
      reasoningSummary: string;
      suggestedWorkflowName?: string;
      operations: Array<{
        id: string;
        kind:
          | 'compile-linked-suite'
          | 'parse-source-to-diagram'
          | 'run-studio-skill'
          | 'validate-artifacts'
          | 'synthesize-summary'
          | 'create-workflow-definition';
        title: string;
        description: string;
        targetStudio?: 'sketch' | 'workshop' | 'architect' | 'frame' | 'flow' | 'atlas' | 'plan' | 'deck' | 'workspace';
        approvalRequired?: boolean;
        dependsOn?: string[];
      }>;
    }>(
      {
        complexity: 'simple',
        speedProfile,
        timeoutMs: 7500,
        systemInstruction:
          'You are the AI Operator for Calque, a visual thinking, architecture, flow, roadmap, design, and presentation workspace. Classify the user objective into one exact intent and return a crisp, practical 2-to-3 step execution plan using ONLY the allowed operation kinds. Mark any step that modifies an existing board (run-studio-skill) with approvalRequired: true. Keep titles under 9 words and descriptions under 20 words.',
        input: [
          `Objective: ${prompt || '(derive from attached file)'}`,
          targetSceneTitle ? `Selected Board: "${targetSceneTitle}" (${targetSceneStudio || 'sketch'})` : 'Selected Board: (none)',
          attachmentName ? `Attached File: ${attachmentName}` : '',
          attachmentExcerpt ? `Attachment Excerpt:\n${attachmentExcerpt.slice(0, 3000)}` : '',
          memoryContext ? `Relevant Project Memory:\n${memoryContext}` : '',
          workspaceDigest ? `Relevant Workspace Boards:\n${workspaceDigest}` : '',
        ]
          .filter(Boolean)
          .join('\n\n'),
        schema: {
          type: 'object',
          properties: {
            intent: {
              type: 'string',
              enum: ['suite-build', 'doc-import', 'board-improve', 'design-flow', 'workflow-create'],
            },
            intentLabel: { type: 'string' },
            reasoningSummary: { type: 'string' },
            suggestedWorkflowName: { type: 'string' },
            operations: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  kind: {
                    type: 'string',
                    enum: [
                      'compile-linked-suite',
                      'parse-source-to-diagram',
                      'run-studio-skill',
                      'validate-artifacts',
                      'synthesize-summary',
                      'create-workflow-definition',
                    ],
                  },
                  title: { type: 'string' },
                  description: { type: 'string' },
                  targetStudio: {
                    type: 'string',
                    enum: ['sketch', 'workshop', 'architect', 'frame', 'flow', 'atlas', 'plan', 'deck', 'workspace'],
                  },
                  approvalRequired: { type: 'boolean' },
                  dependsOn: { type: 'array', items: { type: 'string' } },
                },
                required: ['id', 'kind', 'title', 'description'],
              },
            },
          },
          required: ['intent', 'intentLabel', 'reasoningSummary', 'operations'],
        },
      },
      {
        resolveAuthorizedAiClient,
        withGeminiRetry,
        extractCleanErrorMessage,
      }
    );

    if (!result.ok) {
      res.status(result.status).json({
        ok: false,
        aiPowered: false,
        reason: result.reason,
        error: result.error,
      });
      return;
    }

    res.json({
      ok: true,
      aiPowered: true,
      provider: result.provider,
      model: result.model,
      providerLabel: result.providerLabel,
      plan: result.data,
    });
  });
}
