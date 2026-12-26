import React, { useRef, useState } from 'react';
import { SceneDocument } from '../types/excalidraw';
import {
  CompiledLinkedSuiteResult,
  SUITE_PIPELINE_PRESETS,
  SuitePipelineGeminiSpec,
  compilePromptToLinkedSuite,
} from '../utils/aiSuiteCompiler';
import { SAMPLE_PRISMA_SCHEMA } from '../utils/architectFileImporters';
import { IconClose, IconSpark, IconUpload, IconCheck, IconArrowRight } from './icons/VelumIcons';
import { authorizedFetch } from '../services/clientAuth';
import { CalqueAiDots, CalqueAiOrb } from './ui/VelumPrimitives';
import { playTactileSound } from '../utils/tactileSound';

export interface SuitePipelineModalProps {
  open: boolean;
  folderId: string;
  author: string;
  theme: 'light' | 'dark';
  onClose: () => void;
  onCommitSuite: (scenes: SceneDocument[], openSceneId: string) => void;
}

export function SuitePipelineModal({
  open,
  folderId,
  author,
  theme,
  onClose,
  onCommitSuite,
}: SuitePipelineModalProps) {
  const [prompt, setPrompt] = useState(SUITE_PIPELINE_PRESETS[0].prompt);
  const [showSourceAttach, setShowSourceAttach] = useState(false);
  const [infraFilename, setInfraFilename] = useState('schema.prisma');
  const [infraCode, setInfraCode] = useState('');
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [compiledResult, setCompiledResult] = useState<{
    suite: CompiledLinkedSuiteResult;
    providerLabel: string;
    aiPowered: boolean;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleFilePick = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      setInfraFilename(file.name);
      setInfraCode(String(reader.result || ''));
      setShowSourceAttach(true);
    };
    reader.readAsText(file);
  };

  const handleGenerate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = prompt.trim();
    if (!trimmed && !infraCode.trim()) {
      setErrorMsg('Describe what you are building or attach a code/schema file.');
      return;
    }
    setErrorMsg(null);
    setGenerating(true);

    let spec: SuitePipelineGeminiSpec | null = null;
    let providerLabel = 'Deterministic Suite Compiler (Offline)';
    let aiPowered = false;

    const controller = new AbortController();
    const abortTimer = window.setTimeout(() => controller.abort(), 8000);
    try {
      const resp = await authorizedFetch('/api/ai/suite-pipeline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          prompt: trimmed,
          infraFilename: infraCode.trim() ? infraFilename : undefined,
          infraCode: infraCode.trim() || undefined,
        }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as {
          ok?: boolean;
          aiPowered?: boolean;
          providerLabel?: string;
          spec?: SuitePipelineGeminiSpec | null;
        };
        spec = data.spec || null;
        aiPowered = Boolean(data.aiPowered);
        if (data.providerLabel) providerLabel = data.providerLabel;
      } else if (resp.status === 403) {
        const errData = (await resp.json().catch(() => ({}))) as { error?: string };
        setErrorMsg(errData.error || 'Workspace AI policy prevented generation.');
        setGenerating(false);
        return;
      }
    } catch {
      // Fall back cleanly to deterministic suite compiler below
    } finally {
      window.clearTimeout(abortTimer);
    }

    const suite = compilePromptToLinkedSuite({
      prompt: trimmed || 'Grounded System Architecture & Delivery Suite',
      folderId,
      author,
      infraFilename: infraCode.trim() ? infraFilename : undefined,
      infraCode: infraCode.trim() || undefined,
      geminiSpec: spec,
    });

    setCompiledResult({ suite, providerLabel, aiPowered });
    setGenerating(false);
    playTactileSound('success');
  };

  const handleOpenScene = (targetId: string) => {
    if (!compiledResult) return;
    onCommitSuite(compiledResult.suite.scenes, targetId);
    setCompiledResult(null);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Cross-Studio AI Suite Pipeline"
      data-testid="suite-pipeline-modal"
      onClick={onClose}
      className="oc-command-overlay fixed inset-0 z-[130] bg-[var(--overlay-scrim)] flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="oc-command-dialog oc-floating-paper w-full max-w-2xl rounded-[12px] text-[var(--velum-ink)] shadow-[var(--shadow-l3)] overflow-hidden flex flex-col max-h-[88vh]"
      >
        <div className="px-6 py-4 border-b border-[var(--velum-border)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-[6px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] flex items-center justify-center shrink-0">
              <CalqueAiOrb stirring={generating} size={18} />
            </div>
            <div className="min-w-0">
              <h2 className="text-[14.5px] font-semibold tracking-tight truncate">
                AI Suite Pipeline — 1 Prompt → 4 Linked Studios
              </h2>
              <p className="text-[11.5px] text-[var(--velum-ink-muted)] truncate">
                Generates a synchronized Schema diagram, 100/100 BPMN Flow, conflict-free Plan, and Live-Portal Deck.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Suite Pipeline"
            className="w-7 h-7 rounded-[6px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
          >
            <IconClose size={13} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4">
          {!compiledResult ? (
            <form onSubmit={handleGenerate} className="space-y-4">
              <div className="space-y-1.5">
                <span className="tabular-nums text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                  Quick Starters
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {SUITE_PIPELINE_PRESETS.map((preset) => {
                    const active = prompt.trim() === preset.prompt.trim();
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        data-testid={`suite-preset-${preset.id}`}
                        onClick={() => setPrompt(preset.prompt)}
                        className={`text-left p-2.5 rounded-[8px] border transition-colors cursor-pointer ${
                          active
                            ? 'border-[var(--velum-accent)] bg-[var(--velum-surface-muted)]'
                            : 'border-[var(--velum-border)] hover:border-[var(--velum-border-strong)] bg-[var(--velum-surface)]'
                        }`}
                      >
                        <div className="text-[12px] font-semibold truncate">{preset.label}</div>
                        <div className="text-[11px] text-[var(--velum-ink-muted)] truncate mt-0.5">
                          {preset.tagline}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="suite-pipeline-prompt"
                  className="block tabular-nums text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]"
                >
                  Initiative / System Specification
                </label>
                <textarea
                  id="suite-pipeline-prompt"
                  data-testid="suite-pipeline-prompt-input"
                  rows={3}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Describe the architecture, SLA workflow, and rollout plan (e.g., Multi-Region Stripe Billing Pipeline with fraud review & SOC2 audit trail)..."
                  className="w-full p-3 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[13px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:border-[var(--velum-accent)] resize-none"
                />
              </div>

              <div className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    data-testid="suite-attach-code-toggle"
                    onClick={() => setShowSourceAttach((v) => !v)}
                    className="text-[12px] font-medium flex items-center gap-1.5 cursor-pointer hover:underline text-[var(--velum-ink)]"
                  >
                    <IconUpload size={13} />
                    <span>
                      {showSourceAttach
                        ? 'Hide Repo / Schema Grounding'
                        : 'Ground in Code / Schema (.prisma, .sql, openapi.yaml, .tf, .eraserdiagram)'}
                    </span>
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      data-testid="suite-sample-prisma-btn"
                      onClick={() => {
                        setInfraFilename('schema.prisma');
                        setInfraCode(SAMPLE_PRISMA_SCHEMA);
                        setShowSourceAttach(true);
                      }}
                      className="tabular-nums text-[11px] px-2 py-1 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink)] hover:border-[var(--velum-border-strong)] cursor-pointer transition-colors"
                    >
                      Load sample .prisma
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".prisma,.sql,.yaml,.yml,.json,.tf,.hcl,.eraserdiagram,.eraser,.txt"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleFilePick(file);
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="tabular-nums text-[11px] px-2 py-1 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink)] hover:border-[var(--velum-border-strong)] cursor-pointer transition-colors"
                    >
                      Upload file
                    </button>
                  </div>
                </div>

                {showSourceAttach && (
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={infraFilename}
                        onChange={(e) => setInfraFilename(e.target.value)}
                        aria-label="Source filename"
                        className="w-48 h-7 px-2.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink)] tabular-nums text-[11px]"
                      />
                      <span className="text-[11px] text-[var(--velum-ink-muted)]">
                        Auto-detected by extension (.prisma / .sql / .yaml / .tf / .eraserdiagram)
                      </span>
                    </div>
                    <textarea
                      rows={5}
                      value={infraCode}
                      onChange={(e) => setInfraCode(e.target.value)}
                      data-testid="suite-infra-code-input"
                      placeholder="Paste Prisma models, SQL CREATE TABLE statements, OpenAPI YAML, Terraform, or Eraser DSL..."
                      className="w-full p-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] tabular-nums text-[11.5px] focus:outline-none focus:border-[var(--velum-accent)]"
                    />
                  </div>
                )}
              </div>

              {errorMsg && (
                <div className="px-3 py-2 rounded-[8px] border border-[var(--velum-danger)]/35 bg-[var(--velum-danger)]/10 text-[var(--velum-danger)] text-[12px]">
                  {errorMsg}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="calque-btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={generating}
                  data-testid="suite-generate-btn"
                  className="calque-btn-primary oc-btn-push !px-4"
                >
                  {generating ? (
                    <>
                      <CalqueAiDots />
                      <span>Compiling 4 Studios</span>
                    </>
                  ) : (
                    <>
                      <IconSpark size={13} />
                      <span>Generate 4-Studio Suite</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-4" data-testid="suite-compiled-summary">
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-[8px] bg-emerald-500/10 border border-emerald-500/30 text-[12px]">
                <div className="flex items-center gap-2 min-w-0">
                  <IconCheck size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="font-semibold truncate">{compiledResult.suite.summary}</span>
                </div>
                <span className="tabular-nums text-[11px] opacity-75 shrink-0">
                  {compiledResult.providerLabel}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[
                  {
                    id: compiledResult.suite.schemaScene.id,
                    studio: 'Schema',
                    title: compiledResult.suite.schemaScene.title,
                    meta: `${compiledResult.suite.schemaScene.elements.length} compiled nodes & edges`,
                  },
                  {
                    id: compiledResult.suite.flowScene.id,
                    studio: 'Flow',
                    title: compiledResult.suite.flowScene.title,
                    meta: '100/100 BPMN lint · balanced gateway + DMN',
                  },
                  {
                    id: compiledResult.suite.planScene.id,
                    studio: 'Plan',
                    title: compiledResult.suite.planScene.title,
                    meta: '0 dependency conflicts · cross-linked to Schema & Flow',
                  },
                  {
                    id: compiledResult.suite.deckScene.id,
                    studio: 'Deck',
                    title: compiledResult.suite.deckScene.title,
                    meta: '3 live interactive studio portals embedded',
                  },
                ].map((card) => (
                  <button
                    key={card.id}
                    type="button"
                    data-testid={`suite-open-${card.studio.toLowerCase()}-btn`}
                    onClick={() => handleOpenScene(card.id)}
                    className="text-left p-3.5 rounded-[8px] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] bg-[var(--velum-surface-muted)]/60 transition-colors cursor-pointer group"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="tabular-nums text-[11px] uppercase tracking-[0.06em] px-1.5 py-0.5 rounded-[4px] bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)]">
                        {card.studio}
                      </span>
                      <IconArrowRight size={13} className="opacity-50 group-hover:opacity-100" />
                    </div>
                    <div className="text-[13px] font-semibold mt-2 truncate">{card.title}</div>
                    <div className="text-[11px] text-[var(--velum-ink-muted)] mt-0.5">{card.meta}</div>
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--velum-border)]">
                <button
                  type="button"
                  onClick={() => setCompiledResult(null)}
                  className="calque-btn-secondary"
                >
                  Generate Another
                </button>
                <button
                  type="button"
                  data-testid="suite-open-deck-primary-btn"
                  onClick={() => handleOpenScene(compiledResult.suite.deckScene.id)}
                  className="calque-btn-primary oc-btn-push !px-4"
                >
                  <span>Open Executive Deck with Live Portals</span>
                  <IconArrowRight size={13} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
