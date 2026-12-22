import React, { useMemo, useState } from 'react';
import type {
  BlendModeId,
  CanvaMotionPresetId,
  ExcalidrawElement,
  SubAppId,
} from '../../types/excalidraw';
import { createExcalidrawElement } from '../../utils/excalidrawEngine';
import type { BrandKitConfig } from '../../utils/unifiedGraphEngine';
import { authorizedFetch } from '../../services/clientAuth';
import { IconCheck, IconClose, IconSpark, IconUndo } from '../icons/VelumIcons';
import { CalqueAiOrb, CalqueGlidingTabs } from '../ui/VelumPrimitives';

type CoDirectorTab = 'director' | 'magic-image' | 'media' | 'critic';

interface DirectorPlanResponse {
  ok: boolean;
  model?: string;
  error?: string;
  plan?: {
    summary: string;
    patches?: Array<{
      elementId: string;
      text?: string;
      backgroundColor?: string;
      strokeColor?: string;
      textColor?: string;
      blendMode?: BlendModeId;
      motionPreset?: CanvaMotionPresetId;
      borderRadius?: number;
      opacity?: number;
    }>;
    newElements?: Array<{
      kind: 'card' | 'headline' | 'badge' | 'orb' | 'cta';
      title: string;
      subtitle?: string;
      backgroundColor?: string;
      textColor?: string;
      motionPreset?: CanvaMotionPresetId;
    }>;
  };
}

interface CritiqueResponse {
  ok: boolean;
  model?: string;
  error?: string;
  critique?: {
    overallScore: number;
    verdict: string;
    findings: Array<{
      category: 'WCAG' | 'Brand' | 'Hierarchy' | 'Layout';
      severity: 'high' | 'medium' | 'low';
      title: string;
      fixAction: string;
    }>;
  };
}

export interface CreativeCoDirectorModalProps {
  open: boolean;
  onClose: () => void;
  studio: SubAppId;
  brandKit: BrandKitConfig;
  elements: ExcalidrawElement[];
  selectedElements: ExcalidrawElement[];
  viewportCenter: { x: number; y: number };
  onApplyDirectorEdits: (
    patches: NonNullable<DirectorPlanResponse['plan']>['patches'],
    created: ExcalidrawElement[],
    label: string
  ) => void;
  onInsertGeneratedAsset: (el: ExcalidrawElement, label: string) => void;
  onUndoLastAi: () => void;
  canUndoAi: boolean;
  onAutoFixContrastAndBrand: () => void;
}

export function CreativeCoDirectorModal({
  open,
  onClose,
  studio,
  brandKit,
  elements,
  selectedElements,
  viewportCenter,
  onApplyDirectorEdits,
  onInsertGeneratedAsset,
  onUndoLastAi,
  canUndoAi,
  onAutoFixContrastAndBrand,
}: CreativeCoDirectorModalProps) {
  const [tab, setTab] = useState<CoDirectorTab>('director');
  const [prompt, setPrompt] = useState('');
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Magic Image & SVG state
  const [imagePrompt, setImagePrompt] = useState('');
  const [imageMode, setImageMode] = useState<'draft' | 'transparent' | 'magic-edit' | 'svg-layer'>('draft');
  const [aspectRatio, setAspectRatio] = useState<'1:1' | '16:9' | '9:16' | '4:3'>('1:1');
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [previewSvg, setPreviewSvg] = useState<string | null>(null);

  // Media Studio state
  const [mediaKind, setMediaKind] = useState<'tts' | 'music' | 'video'>('tts');
  const [mediaPrompt, setMediaPrompt] = useState('');
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);

  // Quality Critic state
  const [critique, setCritique] = useState<CritiqueResponse['critique'] | null>(null);

  const selectedImage = useMemo(
    () => selectedElements.find((e) => e.type === 'image' && e.imageDataUrl) || null,
    [selectedElements]
  );

  if (!open) return null;

  const toggleVoiceInput = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;
    if (!SpeechRec) {
      setErrorMsg('Browser speech recognition is unavailable in this environment.');
      return;
    }
    try {
      const rec = new SpeechRec() as {
        lang: string;
        interimResults: boolean;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
      rec.lang = 'en-US';
      rec.interimResults = false;
      rec.onresult = (ev) => {
        const transcript = ev.results?.[0]?.[0]?.transcript;
        if (transcript) setPrompt((p) => (p ? `${p} ${transcript}` : transcript));
      };
      rec.onerror = () => setListening(false);
      rec.onend = () => setListening(false);
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const handleRunCoDirector = async () => {
    if (!prompt.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const selectedSummary = selectedElements
        .map((e) => `${e.id} [${e.type}] "${(e.text || e.name || '').slice(0, 80)}" fill:${e.backgroundColor}`)
        .join('\n');
      const res = await authorizedFetch('/api/creative-ai/director', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: prompt.trim(),
          studio,
          brandKitName: brandKit.name,
          selectedSummary,
        }),
      });
      const data = (await res.json()) as DirectorPlanResponse;
      if (!res.ok || !data.ok || !data.plan) {
        setErrorMsg(data.error || 'AI Co-Director could not run.');
        return;
      }

      const created: ExcalidrawElement[] = (data.plan.newElements || []).map((spec, idx) => {
        const yOffset = (idx - 1) * 130;
        if (spec.kind === 'headline') {
          return createExcalidrawElement({
            type: 'text',
            x: Math.round(viewportCenter.x - 190),
            y: Math.round(viewportCenter.y + yOffset),
            width: 380,
            height: 64,
            text: spec.title,
            fontSize: 32,
            fontWeight: 'bold',
            strokeColor: spec.textColor || brandKit.inkColor,
            textColor: spec.textColor || brandKit.inkColor,
            roughness: 0,
            motionTrack: spec.motionPreset
              ? { preset: spec.motionPreset, durationMs: 700, delayMs: idx * 90, easing: 'ease-out' }
              : undefined,
          });
        }
        if (spec.kind === 'orb') {
          return createExcalidrawElement({
            type: 'ellipse',
            x: Math.round(viewportCenter.x + 140),
            y: Math.round(viewportCenter.y + yOffset),
            width: 140,
            height: 140,
            backgroundColor: spec.backgroundColor || brandKit.accentColor,
            strokeColor: 'transparent',
            fillStyle: 'solid',
            opacity: 35,
            blendMode: 'multiply',
            roughness: 0,
            motionTrack: { preset: 'float', durationMs: 2400, delayMs: 0, easing: 'ease-in-out', loop: true },
          });
        }
        return createExcalidrawElement({
          type: 'rectangle',
          x: Math.round(viewportCenter.x - 150),
          y: Math.round(viewportCenter.y + yOffset),
          width: spec.kind === 'badge' || spec.kind === 'cta' ? 200 : 300,
          height: spec.kind === 'badge' || spec.kind === 'cta' ? 48 : 112,
          backgroundColor: spec.backgroundColor || (spec.kind === 'cta' ? brandKit.primaryColor : brandKit.surfaceColor),
          strokeColor: brandKit.primaryColor,
          textColor: spec.textColor || (spec.kind === 'cta' ? '#ffffff' : brandKit.inkColor),
          fillStyle: 'solid',
          borderRadius: spec.kind === 'badge' ? 999 : brandKit.cornerRadiusPx,
          roughness: 0,
          shadow: 'subtle',
          text: spec.subtitle ? `${spec.title}\n${spec.subtitle}` : spec.title,
          fontWeight: spec.kind === 'cta' ? 'bold' : 'normal',
          motionTrack: spec.motionPreset
            ? { preset: spec.motionPreset, durationMs: 650, delayMs: idx * 100, easing: 'ease-out' }
            : undefined,
        });
      });

      onApplyDirectorEdits(data.plan.patches || [], created, 'AI Co-Director Edit');
      setStatusMsg(`${data.plan.summary} (${data.model || 'Gemini'})`);
    } catch {
      setErrorMsg('Network error reaching AI Co-Director.');
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateImage = async () => {
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    setPreviewDataUrl(null);
    setPreviewSvg(null);
    try {
      const res = await authorizedFetch('/api/creative-ai/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: imagePrompt.trim(),
          mode: imageMode,
          aspectRatio,
          sourceImageBase64: selectedImage?.imageDataUrl || undefined,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        model?: string;
        kind?: 'image' | 'svg';
        dataUrl?: string;
        svg?: string;
      };
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || 'Image generation failed.');
        return;
      }
      if (data.dataUrl) {
        setPreviewDataUrl(data.dataUrl);
      } else if (data.svg) {
        setPreviewSvg(data.svg);
        setPreviewDataUrl(`data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(data.svg)))}`);
      }
      setStatusMsg(`Generated ${data.kind === 'svg' ? 'Vector SVG' : 'Visual Asset'} via ${data.model || 'Gemini'}`);
    } catch {
      setErrorMsg('Failed to generate visual asset.');
    } finally {
      setBusy(false);
    }
  };

  const handleInsertGeneratedVisual = () => {
    if (!previewDataUrl) return;
    const imgEl = createExcalidrawElement({
      type: 'image',
      x: Math.round(viewportCenter.x - 160),
      y: Math.round(viewportCenter.y - 120),
      width: 320,
      height: aspectRatio === '16:9' ? 180 : aspectRatio === '9:16' ? 420 : 320,
      imageDataUrl: previewDataUrl,
      imageMask: 'rounded',
      borderRadius: brandKit.cornerRadiusPx,
      name: imagePrompt.trim().slice(0, 28) || 'AI Visual Asset',
      motionTrack: { preset: 'pop', durationMs: 650, delayMs: 0, easing: 'cubic-spring' },
    });
    onInsertGeneratedAsset(imgEl, 'Insert AI Generated Visual');
    setStatusMsg('Inserted visual asset onto canvas');
  };

  const handleGenerateMedia = async () => {
    if (!mediaPrompt.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    setMediaUrl(null);
    try {
      const res = await authorizedFetch('/api/creative-ai/media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: mediaKind, prompt: mediaPrompt.trim(), aspectRatio: '16:9' }),
      });
      const data = (await res.json()) as { ok: boolean; error?: string; model?: string; dataUrl?: string };
      if (!res.ok || !data.ok || !data.dataUrl) {
        setErrorMsg(data.error || 'Media synthesis unavailable.');
        return;
      }
      setMediaUrl(data.dataUrl);
      setStatusMsg(`Generated ${mediaKind.toUpperCase()} via ${data.model}`);
    } catch {
      setErrorMsg('Failed to call multimodal media studio.');
    } finally {
      setBusy(false);
    }
  };

  const handleRunCritic = async () => {
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const active = elements.filter((e) => !e.isDeleted);
      const boardSummary = active
        .slice(0, 40)
        .map((e) => `${e.type} "${(e.text || e.name || '').slice(0, 50)}" bg:${e.backgroundColor} ink:${e.textColor || e.strokeColor} font:${e.fontSize || 15}`)
        .join('\n');
      const res = await authorizedFetch('/api/creative-ai/critique', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          boardSummary,
          brandRules: `Kit: ${brandKit.name}, Primary: ${brandKit.primaryColor}, Voice: ${brandKit.voiceTone}, Banned: ${brandKit.bannedBuzzwords.join(', ')}`,
        }),
      });
      const data = (await res.json()) as CritiqueResponse;
      if (!res.ok || !data.ok || !data.critique) {
        setErrorMsg(data.error || 'Quality critique failed.');
        return;
      }
      setCritique(data.critique);
      setStatusMsg(`Audited ${active.length} layers via ${data.model}`);
    } catch {
      setErrorMsg('Network error running Quality Critic.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      data-testid="creative-codirector-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Calque AI Co-Director"
      onPointerDown={(e) => e.stopPropagation()}
      className="oc-command-overlay fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
    >
      <div className="oc-command-dialog oc-floating-paper w-full max-w-2xl rounded-[18px] shadow-[0_24px_64px_rgba(15,23,42,0.32)] overflow-hidden flex flex-col max-h-[88dvh] text-[var(--velum-ink)]">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[var(--velum-border)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-[10px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] flex items-center justify-center shrink-0">
              <CalqueAiOrb stirring={busy} size={18} />
            </span>
            <div className="min-w-0">
              <h2 className="text-[14px] font-semibold tracking-[-0.01em] truncate">
                Calque AI Co-Director
              </h2>
              <p className="text-[11px] text-[var(--velum-ink-muted)] truncate">
                Visual Co-Director · Nano Banana Cutout &amp; SVG · Audio/Video · WCAG Critic
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {canUndoAi && (
              <button
                type="button"
                onClick={onUndoLastAi}
                className="h-7.5 px-2.5 rounded-[8px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <IconUndo size={12} />
                <span>Undo AI</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close AI Co-Director"
              className="w-7.5 h-7.5 rounded-[8px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
            >
              <IconClose size={15} />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="px-5 py-2 border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/35">
          <CalqueGlidingTabs<CoDirectorTab>
            ariaLabel="AI Co-Director Modes"
            value={tab}
            onChange={(next) => {
              setTab(next);
              setErrorMsg(null);
            }}
            className="w-full grid grid-cols-4 !p-0.5 !rounded-[9px]"
            buttonClassName="h-8 rounded-[7px] text-[11.5px]"
            items={[
              { id: 'director', label: 'Co-Director', testId: 'codirector-tab-director' },
              { id: 'magic-image', label: 'Magic Edit & SVG', testId: 'codirector-tab-magic-image' },
              { id: 'media', label: 'Media & Audio', testId: 'codirector-tab-media' },
              { id: 'critic', label: 'Quality Critic', testId: 'codirector-tab-critic' },
            ]}
          />
        </div>

        {/* Status / Error banner */}
        {errorMsg && (
          <div className="mx-5 mt-3 px-3 py-2 rounded-[9px] bg-rose-500/10 border border-rose-500/30 text-[11.5px] text-rose-600 dark:text-rose-400">
            {errorMsg}
          </div>
        )}
        {statusMsg && !errorMsg && (
          <div className="mx-5 mt-3 px-3 py-2 rounded-[9px] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] text-[11.5px] font-medium flex items-center gap-1.5">
            <IconCheck size={13} />
            <span>{statusMsg}</span>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto velum-thin-scroll p-5 space-y-4">
          {tab === 'director' && (
            <>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="codirector-prompt" className="text-[11.5px] font-semibold text-[var(--velum-ink-secondary)]">
                    Creative Direction ({selectedElements.length > 0 ? `${selectedElements.length} selected` : 'whole canvas'})
                  </label>
                  <button
                    type="button"
                    onClick={toggleVoiceInput}
                    className={`h-6.5 px-2.5 rounded-[7px] border text-[11px] font-semibold cursor-pointer ${
                      listening
                        ? 'border-rose-500 bg-rose-500/10 text-rose-600'
                        : 'border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
                    }`}
                  >
                    {listening ? 'Listening…' : 'Voice Dictate'}
                  </button>
                </div>
                <textarea
                  id="codirector-prompt"
                  rows={3}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="e.g., Design a sharp product launch hero card using our Cobalt brand kit with staggered Rise motion and a high-contrast CTA..."
                  className="w-full p-3 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-bg)] text-[12.5px] focus:outline-none focus:border-[var(--velum-accent)]"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  'Create a product launch hero with headline, metric card & CTA',
                  'Add cinematic Rise & Pop entrance animation to selected layers',
                  'Tighten selected copy & boost WCAG readability',
                ].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => setPrompt(sample)}
                    className="px-2.5 py-1 rounded-[7px] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] text-[11px] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-accent)] cursor-pointer text-left"
                  >
                    {sample}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={busy || !prompt.trim()}
                data-testid="codirector-run-btn"
                onClick={handleRunCoDirector}
                className="w-full h-9.5 rounded-[10px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] disabled:opacity-50 text-[var(--velum-on-accent)] text-[12.5px] font-semibold cursor-pointer"
              >
                {busy ? 'Directing Scene…' : 'Execute Creative Direction'}
              </button>
            </>
          )}

          {tab === 'magic-image' && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {(
                  [
                    { id: 'draft', label: 'Fast Visual' },
                    { id: 'transparent', label: 'Transparent Cutout' },
                    { id: 'magic-edit', label: 'Magic Edit' },
                    { id: 'svg-layer', label: 'Vector SVG' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setImageMode(m.id)}
                    className={`h-8 rounded-[8px] border text-[11px] font-semibold cursor-pointer ${
                      imageMode === m.id
                        ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                        : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {(['1:1', '16:9', '9:16', '4:3'] as const).map((ar) => (
                  <button
                    key={ar}
                    type="button"
                    onClick={() => setAspectRatio(ar)}
                    className={`h-7 rounded-[7px] border font-mono-tabular text-[11px] font-semibold cursor-pointer ${
                      aspectRatio === ar
                        ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                        : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)]'
                    }`}
                  >
                    {ar}
                  </button>
                ))}
              </div>

              <textarea
                rows={2}
                value={imagePrompt}
                onChange={(e) => setImagePrompt(e.target.value)}
                placeholder={
                  selectedImage
                    ? 'Describe edit or cutout instruction for your selected image...'
                    : 'Describe an illustration, icon, transparent sticker, or hero graphic...'
                }
                className="w-full p-2.5 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-bg)] text-[12px] focus:outline-none focus:border-[var(--velum-accent)]"
              />

              <button
                type="button"
                disabled={busy}
                onClick={handleGenerateImage}
                className="w-full h-9 rounded-[9px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] disabled:opacity-50 text-[var(--velum-on-accent)] text-[12px] font-semibold cursor-pointer"
              >
                {busy ? 'Generating Asset…' : 'Generate Visual Asset'}
              </button>

              {previewDataUrl && (
                <div className="p-3 rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-bg)] space-y-2.5">
                  <div className="flex items-center justify-center max-h-56 overflow-hidden rounded-[8px] bg-black/5">
                    <img src={previewDataUrl} alt="Generated preview" className="max-h-52 object-contain" />
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleInsertGeneratedVisual}
                      className="flex-1 h-8.5 rounded-[8px] bg-[var(--velum-accent)] text-[var(--velum-on-accent)] text-[12px] font-semibold cursor-pointer"
                    >
                      Insert onto Canvas
                    </button>
                    {previewSvg && (
                      <button
                        type="button"
                        onClick={() => navigator.clipboard?.writeText(previewSvg)}
                        className="h-8.5 px-3 rounded-[8px] border border-[var(--velum-border)] text-[11.5px] font-semibold cursor-pointer"
                      >
                        Copy SVG
                      </button>
                    )}
                  </div>
                </div>
              )}
            </>
          )}

          {tab === 'media' && (
            <>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'tts', label: 'Voiceover (TTS)' },
                    { id: 'music', label: 'Lyria Soundtrack' },
                    { id: 'video', label: 'Omni Video B-Roll' },
                  ] as const
                ).map((mk) => (
                  <button
                    key={mk.id}
                    type="button"
                    onClick={() => setMediaKind(mk.id)}
                    className={`h-8 rounded-[8px] border text-[11px] font-semibold cursor-pointer ${
                      mediaKind === mk.id
                        ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                        : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)]'
                    }`}
                  >
                    {mk.label}
                  </button>
                ))}
              </div>
              <textarea
                rows={3}
                value={mediaPrompt}
                onChange={(e) => setMediaPrompt(e.target.value)}
                placeholder={
                  mediaKind === 'tts'
                    ? 'Write narration script for your Deck slide or storyboard...'
                    : mediaKind === 'music'
                    ? 'Warm ambient Rhodes & light acoustic percussion at 96 BPM...'
                    : 'Slow aerial architectural studio light reveal in 16:9...'
                }
                className="w-full p-2.5 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-bg)] text-[12px]"
              />
              <button
                type="button"
                disabled={busy || !mediaPrompt.trim()}
                onClick={handleGenerateMedia}
                className="w-full h-9 rounded-[9px] bg-[var(--velum-accent)] disabled:opacity-50 text-[var(--velum-on-accent)] text-[12px] font-semibold cursor-pointer"
              >
                {busy ? 'Synthesizing Media…' : `Synthesize ${mediaKind.toUpperCase()}`}
              </button>
              {mediaUrl && (
                <div className="p-3 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-bg)] space-y-2">
                  {mediaKind === 'video' ? (
                    <video src={mediaUrl} controls className="w-full rounded-[8px]" />
                  ) : (
                    <audio src={mediaUrl} controls className="w-full" />
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const card = createExcalidrawElement({
                        type: 'rectangle',
                        shapeVariant: 'media-card',
                        x: Math.round(viewportCenter.x - 140),
                        y: Math.round(viewportCenter.y - 70),
                        width: 280,
                        height: 140,
                        mediaUrl,
                        mediaKind: mediaKind === 'video' ? 'video' : 'audio',
                        text: `${mediaKind.toUpperCase()} Clip\n${mediaPrompt.slice(0, 48)}`,
                        backgroundColor: brandKit.surfaceColor,
                        strokeColor: brandKit.primaryColor,
                      });
                      onInsertGeneratedAsset(card, 'Insert Media Clip Card');
                    }}
                    className="w-full h-8 rounded-[8px] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] text-[11.5px] font-semibold cursor-pointer"
                  >
                    Attach Media Card to Board
                  </button>
                </div>
              )}
            </>
          )}

          {tab === 'critic' && (
            <>
              <div className="flex items-center justify-between gap-2">
                <div className="text-[12px] text-[var(--velum-ink-secondary)]">
                  Audits WCAG contrast, visual hierarchy, and <span className="font-semibold">{brandKit.name}</span> compliance across active layers.
                </div>
                <button
                  type="button"
                  disabled={busy}
                  data-testid="run-quality-critic-btn"
                  onClick={handleRunCritic}
                  className="h-8 px-3.5 rounded-[8px] bg-[var(--velum-accent)] text-[var(--velum-on-accent)] text-[11.5px] font-semibold shrink-0 cursor-pointer"
                >
                  {busy ? 'Auditing…' : 'Run Audit'}
                </button>
              </div>

              {critique && (
                <div className="space-y-3 pt-1">
                  <div className="p-3 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-bg)] flex items-center justify-between gap-3">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                        Design Quality Score
                      </div>
                      <div className="text-[12.5px] font-medium mt-0.5">{critique.verdict}</div>
                    </div>
                    <div className="font-mono-tabular text-[22px] font-bold text-[var(--velum-accent)]">
                      {critique.overallScore}/100
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    {critique.findings.map((f, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-[9px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/35 space-y-1"
                      >
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-semibold">{f.title}</span>
                          <span className="font-mono uppercase text-[10px] text-[var(--velum-ink-muted)]">
                            {f.category} · {f.severity}
                          </span>
                        </div>
                        <div className="text-[11px] text-[var(--velum-ink-muted)]">{f.fixAction}</div>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onAutoFixContrastAndBrand();
                      setStatusMsg('Applied brand kit & high-contrast typography fix');
                    }}
                    className="w-full h-8.5 rounded-[9px] border border-[var(--velum-accent)] text-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)] text-[11.5px] font-semibold cursor-pointer"
                  >
                    1-Click Auto-Fix Contrast &amp; Brand Alignment
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
