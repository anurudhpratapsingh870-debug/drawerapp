import React, { useEffect, useMemo, useState } from 'react';
import { SceneDocument, SubAppId } from '../types/excalidraw';
import {
  StudioAiKernelResult,
  StudioAiKernelSpec,
  StudioAiSkillDefinition,
  StudioAiSkillId,
  executeStudioAiSkill,
  getAiSkillsForStudio,
  summarizeSceneForAiKernel,
} from '../utils/studioAiKernel';
import { SUB_APP_DEFINITIONS, resolveSceneSubApp } from '../utils/subAppEngine';
import { IconArrowRight, IconCheck, IconClose, IconSpark, IconUndo } from './icons/VelumIcons';
import { authorizedFetch } from '../services/clientAuth';

export interface StudioAiCopilotModalProps {
  open: boolean;
  scene: SceneDocument | null;
  allScenes: SceneDocument[];
  onClose: () => void;
  onApplyUpdatedScene: (updated: SceneDocument) => void;
  onSpawnAndOpenScene: (spawned: SceneDocument, openImmediately: boolean) => void;
  onOpenSuitePipeline: () => void;
}

const CATEGORY_LABEL: Record<StudioAiSkillDefinition['category'], string> = {
  audit: 'Audit',
  transform: 'Transform',
  generate: 'Generate',
  bridge: 'Promote',
};

export function StudioAiCopilotModal({
  open,
  scene,
  allScenes,
  onClose,
  onApplyUpdatedScene,
  onSpawnAndOpenScene,
  onOpenSuitePipeline,
}: StudioAiCopilotModalProps) {
  const studio: SubAppId = useMemo(
    () => (scene ? resolveSceneSubApp(scene) : 'sketch'),
    [scene]
  );
  const studioDef = SUB_APP_DEFINITIONS[studio];
  const skills = useMemo(() => getAiSkillsForStudio(studio), [studio]);

  const [selectedSkillId, setSelectedSkillId] = useState<StudioAiSkillId | null>(null);
  const [prompt, setPrompt] = useState('');
  const [running, setRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<StudioAiKernelResult | null>(null);
  const [undoSnapshot, setUndoSnapshot] = useState<SceneDocument | null>(null);

  useEffect(() => {
    if (!open) return;
    const first = skills[0];
    setSelectedSkillId(first?.id || null);
    setPrompt(first?.examplePrompt || '');
    setErrorMsg(null);
    setLastResult(null);
    setUndoSnapshot(null);
  }, [open, studio, skills]);

  if (!open || !scene) return null;

  const sceneSummary = summarizeSceneForAiKernel(scene, allScenes);
  const activeSkill = skills.find((s) => s.id === selectedSkillId) || skills[0];

  const handleSelectSkill = (skill: StudioAiSkillDefinition) => {
    setSelectedSkillId(skill.id);
    setPrompt(skill.examplePrompt);
    setErrorMsg(null);
  };

  const handleRunSkill = async (overrideSkill?: StudioAiSkillDefinition) => {
    const targetSkill = overrideSkill || activeSkill;
    if (!targetSkill) return;
    setRunning(true);
    setErrorMsg(null);

    let aiSpec: StudioAiKernelSpec | null = null;
    let aiPowered = false;
    let providerLabel = 'Deterministic Studio Kernel (Fast)';

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 7500);
    try {
      const resp = await authorizedFetch('/api/ai/kernel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          skillId: targetSkill.id,
          studio,
          prompt: prompt.trim() || targetSkill.examplePrompt,
          context: sceneSummary.compactContext,
        }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as {
          aiPowered?: boolean;
          providerLabel?: string;
          aiSpec?: StudioAiKernelSpec | null;
        };
        aiSpec = data.aiSpec || null;
        aiPowered = Boolean(data.aiPowered);
        if (data.providerLabel) providerLabel = data.providerLabel;
      } else if (resp.status === 403) {
        const errData = (await resp.json().catch(() => ({}))) as { error?: string };
        setErrorMsg(errData.error || 'Workspace AI policy prevented execution.');
        setRunning(false);
        return;
      }
    } catch {
      // Fast clean deterministic fallback
    } finally {
      window.clearTimeout(timer);
    }

    const result = executeStudioAiSkill({
      scene,
      allScenes,
      skillId: targetSkill.id,
      prompt: prompt.trim() || targetSkill.examplePrompt,
      aiSpec,
      aiPowered,
      providerLabel,
    });

    if (result.changedCurrentScene) {
      setUndoSnapshot(scene);
      onApplyUpdatedScene(result.nextScene);
    } else if (result.spawnedScene) {
      onSpawnAndOpenScene(result.spawnedScene, false);
    }

    setLastResult(result);
    setRunning(false);
  };

  const handleUndo = () => {
    if (!undoSnapshot) return;
    onApplyUpdatedScene(undoSnapshot);
    setUndoSnapshot(null);
    setLastResult(null);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Calque Studio AI Copilot"
      data-testid="studio-ai-copilot-modal"
      onClick={onClose}
      className="fixed inset-0 z-[128] bg-[var(--overlay-scrim)] backdrop-blur-[2px] flex items-center justify-center p-4 select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-[var(--shadow-l3)] overflow-hidden flex flex-col max-h-[88vh]"
      >
        <div className="px-5 py-3.5 border-b border-[var(--velum-border)] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-[6px] bg-[var(--velum-ink)] text-[var(--velum-canvas)] flex items-center justify-center shrink-0">
              <IconSpark size={14} />
            </div>
            <div className="min-w-0">
              <h2 className="text-[14px] font-semibold tracking-tight truncate">
                {studioDef.name} AI Copilot · {scene.title}
              </h2>
              <p className="text-[11.5px] text-[var(--velum-ink-muted)] truncate tabular-nums">
                {sceneSummary.headline} · ⌘J
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Copilot"
            className="w-7 h-7 rounded-[6px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
          >
            <IconClose size={13} />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                {studioDef.name} AI Skills ({skills.length})
              </span>
              <button
                type="button"
                data-testid="copilot-open-suite-btn"
                onClick={() => {
                  onClose();
                  onOpenSuitePipeline();
                }}
                className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer flex items-center gap-1 transition-colors"
              >
                <IconSpark size={12} />
                <span>Compile 4-Studio Suite</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {skills.map((skill) => {
                const selected = activeSkill?.id === skill.id;
                return (
                  <button
                    key={skill.id}
                    type="button"
                    data-testid={`copilot-skill-${skill.id}`}
                    onClick={() => handleSelectSkill(skill)}
                    className={`text-left p-2.5 rounded-[8px] border transition-colors cursor-pointer ${
                      selected
                        ? 'border-[var(--velum-accent)] bg-[var(--velum-surface-muted)] font-semibold'
                        : 'border-[var(--velum-border)] hover:border-[var(--velum-border-strong)] bg-[var(--velum-surface)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
                        {CATEGORY_LABEL[skill.category]}
                      </span>
                      {skill.spawnsBoard && (
                        <IconArrowRight size={11} className="opacity-55 shrink-0" />
                      )}
                    </div>
                    <div className="text-[12px] font-medium mt-1 leading-snug">
                      {skill.title}
                    </div>
                    <div className="text-[11px] text-[var(--velum-ink-muted)] mt-0.5 line-clamp-2">
                      {skill.description}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="copilot-prompt-input"
              className="block font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]"
            >
              Instruction
            </label>
            <textarea
              id="copilot-prompt-input"
              data-testid="copilot-prompt-input"
              rows={2}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe what to audit, refine, or synthesize..."
              className="w-full p-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[12.5px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:border-[var(--velum-accent)] resize-none"
            />
          </div>

          {errorMsg && (
            <div className="px-3 py-2 rounded-[6px] border border-[#dc2626]/30 bg-red-50 dark:bg-red-950/20 text-[#b91c1c] dark:text-[#fca5a5] text-[11.5px]">
              {errorMsg}
            </div>
          )}

          {lastResult && (
            <div
              data-testid="copilot-result-card"
              className="rounded-[8px] border border-emerald-500/30 bg-emerald-500/5 p-3.5 space-y-2 select-text"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <IconCheck size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="text-[12.5px] font-semibold truncate">{lastResult.summary}</span>
                </div>
                <span className="font-mono text-[11px] text-[var(--velum-ink-muted)] shrink-0">
                  {lastResult.providerLabel}
                </span>
              </div>

              <div className="text-[11px] font-mono tabular-nums text-[var(--velum-ink-muted)]">
                {lastResult.metricsBefore} → {lastResult.metricsAfter}
              </div>

              {lastResult.highlights.length > 0 && (
                <ul className="space-y-0.5 text-[11.5px] list-disc list-inside text-[var(--velum-ink-secondary)]">
                  {lastResult.highlights.map((h, i) => (
                    <li key={i}>{h}</li>
                  ))}
                </ul>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                {undoSnapshot && (
                  <button
                    type="button"
                    data-testid="copilot-undo-btn"
                    onClick={handleUndo}
                    className="calque-btn-secondary !h-6.5 !text-[11px]"
                  >
                    <IconUndo size={11} />
                    <span>Undo Change</span>
                  </button>
                )}
                {lastResult.spawnedScene && (
                  <button
                    type="button"
                    data-testid="copilot-open-spawned-btn"
                    onClick={() => {
                      onSpawnAndOpenScene(lastResult.spawnedScene!, true);
                      onClose();
                    }}
                    className="calque-btn-primary !h-6.5 !px-2.5 !text-[11px]"
                  >
                    <span>Open {lastResult.spawnedScene.title}</span>
                    <IconArrowRight size={11} />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-[var(--velum-border)] bg-[var(--velum-surface)] flex items-center justify-end gap-2 shrink-0">
          <button type="button" onClick={onClose} className="calque-btn-secondary">
            Close
          </button>
          <button
            type="button"
            disabled={running || !activeSkill}
            data-testid="copilot-run-btn"
            onClick={() => void handleRunSkill()}
            className="calque-btn-primary !px-4"
          >
            <IconSpark size={13} />
            <span>{running ? 'Running Skill…' : activeSkill?.actionLabel || 'Run AI Skill'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
