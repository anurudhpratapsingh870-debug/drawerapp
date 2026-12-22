import type { Express, RequestHandler } from 'express';
import { GoogleGenAI } from '@google/genai';
import { executeGeminiWithFallback } from '../ai/providerRouter';
import { normalizeAiSpeedProfile } from '../../src/utils/aiProviderLayer';
import type { AuthorizedAiResult } from './studioAiRoutes';

export interface CreativeAiRoutesDeps {
  requireAuth: (minScope?: 'read' | 'read-write' | 'admin') => RequestHandler;
  aiAssistLimiter: RequestHandler;
  resolveAuthorizedAiClient: () => Promise<AuthorizedAiResult>;
  extractCleanErrorMessage: (err: unknown, fallback: string) => string;
}

function getBetaGeminiClient(timeoutMs = 120_000): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      timeout: timeoutMs,
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

function extractImageOutputFromInteraction(interaction: unknown): { data: string; mimeType: string } | null {
  const rec = interaction as Record<string, unknown> | null;
  if (!rec) return null;
  const outImg = rec.output_image as { data?: string; mime_type?: string } | undefined;
  if (outImg?.data) {
    return { data: outImg.data, mimeType: outImg.mime_type || 'image/png' };
  }
  const outputs = Array.isArray(rec.outputs) ? rec.outputs : [];
  for (const item of outputs) {
    const part = item as Record<string, unknown>;
    if (part.type === 'image' && typeof part.data === 'string') {
      return { data: part.data, mimeType: String(part.mime_type || 'image/png') };
    }
  }
  return null;
}

export function registerCreativeAiRoutes(app: Express, deps: CreativeAiRoutesDeps): void {
  const { requireAuth, aiAssistLimiter, resolveAuthorizedAiClient, extractCleanErrorMessage } = deps;

  // POST /api/creative-ai/director — Natural-language Co-Director editing canvas layout, styles, motion, copy & brand tokens
  app.post('/api/creative-ai/director', requireAuth('read-write'), aiAssistLimiter, async (req, res) => {
    const aiAuth = await resolveAuthorizedAiClient();
    if (!aiAuth.ok) {
      res.status(aiAuth.status).json({ ok: false, error: aiAuth.error });
      return;
    }

    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim().slice(0, 2400) : '';
    const studio = typeof req.body?.studio === 'string' ? req.body.studio : 'sketch';
    const brandKitName = typeof req.body?.brandKitName === 'string' ? req.body.brandKitName : 'Default';
    const selectedSummary = typeof req.body?.selectedSummary === 'string' ? req.body.selectedSummary.slice(0, 1800) : '';
    if (!prompt) {
      res.status(400).json({ ok: false, error: 'Prompt is required for AI Co-Director.' });
      return;
    }

    const speedProfile = normalizeAiSpeedProfile(req.body?.speedProfile ?? req.headers['x-calque-ai-speed']);

    try {
      const { result: interaction, model, fallbackUsed } = await executeGeminiWithFallback({
        complexity: 'standard',
        speedProfile,
        configuredOverride: aiAuth.modelName,
        timeoutMs: 12000,
        run: (candidateModel) =>
          aiAuth.ai.interactions.create({
            model: candidateModel,
            store: false,
            system_instruction:
              'You are Calque AI Co-Director, a principal Canva + Adobe + Product Systems art director. Translate the user creative direction into crisp structured JSON commands to modify selected elements, insert new visual/typography/KPI blocks, adjust blend modes/blur/motion presets, or refine copy.',
            input: `Active Studio: ${studio}\nBrand Kit: ${brandKitName}\nSelected Elements:\n${selectedSummary || '(none selected — create hero elements)'}\n\nDirection: ${prompt}`,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  summary: { type: 'string' },
                  patches: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        elementId: { type: 'string' },
                        text: { type: 'string' },
                        backgroundColor: { type: 'string' },
                        strokeColor: { type: 'string' },
                        textColor: { type: 'string' },
                        blendMode: { type: 'string' },
                        motionPreset: { type: 'string', enum: ['none', 'rise', 'pop', 'pan', 'pulse', 'ken-burns', 'float', 'typewriter'] },
                        borderRadius: { type: 'number' },
                        opacity: { type: 'number' },
                      },
                      required: ['elementId'],
                    },
                  },
                  newElements: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        kind: { type: 'string', enum: ['card', 'headline', 'badge', 'orb', 'cta'] },
                        title: { type: 'string' },
                        subtitle: { type: 'string' },
                        backgroundColor: { type: 'string' },
                        textColor: { type: 'string' },
                        motionPreset: { type: 'string', enum: ['none', 'rise', 'pop', 'pan', 'pulse', 'float'] },
                      },
                      required: ['kind', 'title'],
                    },
                  },
                },
                required: ['summary'],
              },
            },
          }),
      });

      const raw = (interaction as unknown as { output_text?: string }).output_text || '{}';
      const cleaned = raw.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
      const plan = JSON.parse(cleaned);
      res.json({
        ok: true,
        aiPowered: true,
        model,
        fallbackUsed,
        plan,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: extractCleanErrorMessage(err, 'AI Co-Director failed to synthesize visual edits.'),
      });
    }
  });

  // POST /api/creative-ai/image — Image Generation, Transparent PNG Cutout, Magic Edit, & SVG Layering
  app.post('/api/creative-ai/image', requireAuth('read-write'), aiAssistLimiter, async (req, res) => {
    const aiAuth = await resolveAuthorizedAiClient();
    if (!aiAuth.ok) {
      res.status(aiAuth.status).json({ ok: false, error: aiAuth.error });
      return;
    }

    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim().slice(0, 1800) : '';
    const mode = typeof req.body?.mode === 'string' ? req.body.mode : 'draft'; // 'draft' | 'transparent' | 'magic-edit' | 'svg-layer'
    const aspectRatio = typeof req.body?.aspectRatio === 'string' ? req.body.aspectRatio : '1:1';
    const sourceImageBase64 = typeof req.body?.sourceImageBase64 === 'string' ? req.body.sourceImageBase64 : '';
    const maskImageBase64 = typeof req.body?.maskImageBase64 === 'string' ? req.body.maskImageBase64 : '';

    if (!prompt && mode !== 'transparent' && mode !== 'svg-layer') {
      res.status(400).json({ ok: false, error: 'A visual prompt is required.' });
      return;
    }

    // Attempt Nano Banana 3 on v1beta for transparent / magic-edit / svg-layer when requested, falling back cleanly to 3.1-flash-lite-image
    if (mode === 'transparent' || mode === 'magic-edit' || mode === 'svg-layer') {
      const betaAi = getBetaGeminiClient(120_000);
      if (betaAi) {
        try {
          if (mode === 'svg-layer') {
            const svgResp = await (betaAi.interactions.create as (params: unknown) => Promise<unknown>)({
              model: 'gemini-nano-banana-3',
              input: sourceImageBase64
                ? [
                    { type: 'image', data: sourceImageBase64.replace(/^data:image\/\w+;base64,/, ''), mime_type: 'image/png' },
                    { type: 'text', text: prompt || 'Vectorize into crisp multi-layer scalable SVG paths' },
                  ]
                : prompt,
              task: 'svg_layering',
              store: false,
            });
            const svgText = (svgResp as { output_text?: string }).output_text || '';
            if (svgText.includes('<svg')) {
              res.json({ ok: true, aiPowered: true, model: 'gemini-nano-banana-3', kind: 'svg', svg: svgText });
              return;
            }
          } else if (mode === 'magic-edit' && sourceImageBase64 && maskImageBase64) {
            const editResp = await (betaAi.interactions.create as (params: unknown) => Promise<unknown>)({
              model: 'gemini-nano-banana-3',
              input: [
                { type: 'image', data: sourceImageBase64.replace(/^data:image\/\w+;base64,/, ''), mime_type: 'image/png' },
                { type: 'image', data: maskImageBase64.replace(/^data:image\/\w+;base64,/, ''), mime_type: 'image/png', image_metadata: { edit_mode: 'EDIT_MODE_INPAINT_INSERTION' } },
                { type: 'text', text: prompt },
              ],
              store: false,
            });
            const img = extractImageOutputFromInteraction(editResp);
            if (img) {
              res.json({ ok: true, aiPowered: true, model: 'gemini-nano-banana-3', kind: 'image', dataUrl: `data:${img.mimeType};base64,${img.data}` });
              return;
            }
          } else {
            const cutoutResp = await (betaAi.interactions.create as (params: unknown) => Promise<unknown>)({
              model: 'gemini-nano-banana-3',
              input: sourceImageBase64
                ? [
                    { type: 'image', data: sourceImageBase64.replace(/^data:image\/\w+;base64,/, ''), mime_type: 'image/png' },
                    { type: 'text', text: prompt || 'Isolate main subject on a clean transparent background' },
                  ]
                : prompt,
              background: 'transparent',
              response_format: { type: 'image', aspect_ratio: aspectRatio, image_size: '1K' },
              store: false,
            });
            const img = extractImageOutputFromInteraction(cutoutResp);
            if (img) {
              res.json({ ok: true, aiPowered: true, model: 'gemini-nano-banana-3', kind: 'image', dataUrl: `data:${img.mimeType};base64,${img.data}` });
              return;
            }
          }
        } catch {
          // Gracefully fall back to standard fast image generation below
        }
      }
    }

    // Fast reliable draft image generation via gemini-3.1-flash-lite-image, with SVG vector fallback via text model
    try {
      const interaction = await aiAuth.ai.interactions.create({
        model: 'gemini-3.1-flash-lite-image',
        input: prompt || 'Clean architectural vector graphic',
        response_format: {
          type: 'image',
          aspect_ratio: aspectRatio,
          image_size: '1K',
        },
        store: false,
      } as Parameters<typeof aiAuth.ai.interactions.create>[0]);
      const img = extractImageOutputFromInteraction(interaction);
      if (img) {
        res.json({
          ok: true,
          aiPowered: true,
          model: 'gemini-3.1-flash-lite-image',
          kind: 'image',
          dataUrl: `data:${img.mimeType};base64,${img.data}`,
        });
        return;
      }
    } catch {
      // Fallback cleanly to fast SVG vector generation if image endpoint is unavailable on key tier
    }

    try {
      const { result: svgInteraction, model } = await executeGeminiWithFallback({
        complexity: 'simple',
        speedProfile: 'fast',
        timeoutMs: 9000,
        run: (candidateModel) =>
          aiAuth.ai.interactions.create({
            model: candidateModel,
            store: false,
            system_instruction:
              'Generate a clean, crisp, aesthetic standalone <svg viewBox="0 0 400 300" xmlns="http://www.w3.org/2000/svg"> illustration matching the prompt. Return JSON { "svg": "<svg...>" }.',
            input: prompt || 'Clean geometric brand illustration',
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: { svg: { type: 'string' } },
                required: ['svg'],
              },
            },
          }),
      });
      const parsed = JSON.parse(
        ((svgInteraction as unknown as { output_text?: string }).output_text || '{}')
          .replace(/^```json\s*/i, '')
          .replace(/```\s*$/, '')
          .trim()
      ) as { svg?: string };
      if (parsed.svg && parsed.svg.includes('<svg')) {
        const b64 = Buffer.from(parsed.svg, 'utf-8').toString('base64');
        res.json({
          ok: true,
          aiPowered: true,
          model,
          fallbackUsed: true,
          kind: 'svg',
          svg: parsed.svg,
          dataUrl: `data:image/svg+xml;base64,${b64}`,
        });
        return;
      }
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: extractCleanErrorMessage(err, 'Creative image/SVG generation is currently unavailable.'),
      });
      return;
    }

    res.status(502).json({ ok: false, error: 'Could not produce visual asset.' });
  });

  // POST /api/creative-ai/critique — Calibrated Quality Critic (WCAG, Brand, Hierarchy, Resilience)
  app.post('/api/creative-ai/critique', requireAuth('read-write'), aiAssistLimiter, async (req, res) => {
    const aiAuth = await resolveAuthorizedAiClient();
    if (!aiAuth.ok) {
      res.status(aiAuth.status).json({ ok: false, error: aiAuth.error });
      return;
    }

    const boardSummary = typeof req.body?.boardSummary === 'string' ? req.body.boardSummary.slice(0, 3000) : '';
    const brandRules = typeof req.body?.brandRules === 'string' ? req.body.brandRules.slice(0, 800) : '';

    try {
      const { result: interaction, model } = await executeGeminiWithFallback({
        complexity: 'standard',
        speedProfile: 'auto',
        timeoutMs: 10000,
        run: (candidateModel) =>
          aiAuth.ai.interactions.create({
            model: candidateModel,
            store: false,
            system_instruction:
              'You are a Principal Design & Systems Critic. Score the board across WCAG contrast, Visual Hierarchy, Brand Compliance, and Clarity (0-100) and return actionable auto-fixable findings.',
            input: `Brand Guardrails: ${brandRules || 'Standard WCAG AA + clean typography'}\nBoard Inventory:\n${boardSummary || 'Empty board'}`,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  overallScore: { type: 'number' },
                  verdict: { type: 'string' },
                  findings: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        category: { type: 'string', enum: ['WCAG', 'Brand', 'Hierarchy', 'Layout'] },
                        severity: { type: 'string', enum: ['high', 'medium', 'low'] },
                        title: { type: 'string' },
                        fixAction: { type: 'string' },
                      },
                      required: ['category', 'severity', 'title', 'fixAction'],
                    },
                  },
                },
                required: ['overallScore', 'verdict', 'findings'],
              },
            },
          }),
      });
      const parsed = JSON.parse(
        ((interaction as unknown as { output_text?: string }).output_text || '{}')
          .replace(/^```json\s*/i, '')
          .replace(/```\s*$/, '')
          .trim()
      );
      res.json({ ok: true, aiPowered: true, model, critique: parsed });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: extractCleanErrorMessage(err, 'Quality critique failed.'),
      });
    }
  });

  // POST /api/creative-ai/media — TTS Narration (gemini-3.8-flash-tts), Music (lyria-4), & Video B-Roll (gemini-omni-1.2-flash)
  app.post('/api/creative-ai/media', requireAuth('read-write'), aiAssistLimiter, async (req, res) => {
    const betaAi = getBetaGeminiClient(300_000);
    if (!betaAi) {
      res.status(503).json({ ok: false, error: 'GEMINI_API_KEY is required on server.' });
      return;
    }

    const kind = req.body?.kind === 'video' ? 'video' : req.body?.kind === 'music' ? 'music' : 'tts';
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim().slice(0, 1500) : '';
    if (!prompt) {
      res.status(400).json({ ok: false, error: 'Media prompt or script text is required.' });
      return;
    }

    try {
      if (kind === 'tts') {
        const ttsResp = await (betaAi.interactions.create as (params: unknown) => Promise<unknown>)({
          model: 'gemini-3.8-flash-tts',
          input: prompt,
          generation_config: {
            speech_config: {
              voice_config: {
                prebuilt_voice_config: {
                  voice_name: typeof req.body?.voiceName === 'string' ? req.body.voiceName : 'Kore',
                },
              },
            },
          },
          store: false,
        });
        const outputs = Array.isArray((ttsResp as { outputs?: unknown[] }).outputs)
          ? ((ttsResp as { outputs: Array<Record<string, unknown>> }).outputs)
          : [];
        const audioPart = outputs.find((o) => o.type === 'audio' && typeof o.data === 'string');
        if (audioPart) {
          res.json({
            ok: true,
            aiPowered: true,
            model: 'gemini-3.8-flash-tts',
            kind: 'audio',
            dataUrl: `data:${String(audioPart.mime_type || 'audio/wav')};base64,${String(audioPart.data)}`,
          });
          return;
        }
      } else if (kind === 'music') {
        const musicResp = await (betaAi.interactions.create as (params: unknown) => Promise<unknown>)({
          model: 'lyria-4',
          input: [{ type: 'text', text: prompt }],
          store: false,
        });
        const outAudio = (musicResp as { output_audio?: { data?: string; mime_type?: string } }).output_audio;
        if (outAudio?.data) {
          res.json({
            ok: true,
            aiPowered: true,
            model: 'lyria-4',
            kind: 'audio',
            dataUrl: `data:${outAudio.mime_type || 'audio/mpeg'};base64,${outAudio.data}`,
          });
          return;
        }
      } else if (kind === 'video') {
        const vidResp = await (betaAi.interactions.create as (params: unknown) => Promise<unknown>)({
          model: 'gemini-omni-1.2-flash',
          input: prompt,
          background: false,
          store: false,
          stream: false,
          response_format: {
            type: 'video',
            aspect_ratio: req.body?.aspectRatio === '9:16' ? '9:16' : '16:9',
            duration: '6s',
            resolution: '720p',
          },
        });
        const outVid = (vidResp as { output_video?: { data?: string; mime_type?: string } }).output_video;
        if (outVid?.data) {
          res.json({
            ok: true,
            aiPowered: true,
            model: 'gemini-omni-1.2-flash',
            kind: 'video',
            dataUrl: `data:${outVid.mime_type || 'video/mp4'};base64,${outVid.data}`,
          });
          return;
        }
      }

      res.status(502).json({
        ok: false,
        error: `Requested ${kind} generation requires paid-tier Gemini multimodal quota or returned no output.`,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: extractCleanErrorMessage(err, `Multimodal ${kind} generation requires paid Gemini tier or is unavailable.`),
      });
    }
  });
}
