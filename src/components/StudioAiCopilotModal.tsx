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
      const resp = await fetch('/api/ai/kernel', {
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
      className="fixed inset-0 z-[128] bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-[24px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] text-[#000000] dark:text-[#ffffff] shadow-[0_20px_56px_rgba(0,0,0,0.24)] overflow-hidden flex flex-col max-h-[88vh]"
      >
        <div className="px-6 py-4 border-b border-[#e6e6e6] dark:border-[#2a2a2e] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-[8px] bg-[#000000] dark:bg-[#ffffff] text-[#ffffff] dark:text-[#000000] flex items-center justify-center shrink-0">
              <IconSpark size={15} />
            </div>
            <div className="min-w-0">
              <h2 className="text-[14.5px] font-semibold tracking-tight truncate">
                {studioDef.name} AI Copilot · {scene.title}
              </h2>
              <p className="text-[11.5px] text-[var(--velum-ink-muted)] truncate tabular-nums">
                {sceneSummary.headline} · Press ⌘J anywhere
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Copilot"
            className="w-8 h-8 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] flex items-center justify-center cursor-pointer shrink-0"
          >
            <IconClose size={14} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                {studioDef.name} AI Skills ({skills.length})
              </span>
              <button
                type="button"
                data-testid="copilot-open-suite-btn"
                onClick={() => {
                  onClose();
                  onOpenSuitePipeline();
                }}
                className="text-[11.5px] font-medium hover:underline cursor-pointer flex items-center gap-1"
              >
                <IconSpark size={12} />
                <span>Compile 4-Studio Suite Instead</span>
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
                    className={`text-left p-3 rounded-[12px] border transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#000000] dark:border-[#ffffff] bg-[#f7f7f5] dark:bg-[#1f1f23]'
                        : 'border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000]/45 dark:hover:border-[#ffffff]/45'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] uppercase tracking-[0.05em] opacity-65">
                        {CATEGORY_LABEL[skill.category]}
                      </span>
                      {skill.spawnsBoard && (
                        <IconArrowRight size={11} className="opacity-55 shrink-0" />
                      )}
                    </div>
                    <div className="text-[12.5px] font-semibold mt-1 leading-snug">
                      {skill.title}
                    </div>
                    <div className="text-[11px] text-[var(--velum-ink-muted)] mt-1 line-clamp-2">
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
              className="block font-mono text-[10.5px] uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]"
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
              className="w-full p-3 rounded-[10px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[13px] focus:outline-none focus:border-[#000000] dark:focus:border-[#ffffff] resize-none"
            />
          </div>

          {errorMsg && (
            <div className="px-3 py-2 rounded-[8px] border border-[#dc2626]/40 bg-[#fef2f2] dark:bg-[#3f1616] text-[#b91c1c] dark:text-[#fca5a5] text-[12px]">
              {errorMsg}
            </div>
          )}

          {lastResult && (
            <div
              data-testid="copilot-result-card"
              className="rounded-[14px] border border-[#16a34a]/35 bg-[#c8e6cd]/30 dark:bg-[#173021]/60 p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <IconCheck size={15} className="text-[#16a34a] shrink-0" />
                  <span className="text-[13px] font-semibold truncate">{lastResult.summary}</span>
                </div>
                <span className="font-mono text-[10px] opacity-70 shrink-0">
                  {lastResult.providerLabel}
                </span>
              </div>

              <div className="text-[11.5px] font-mono tabular-nums opacity-75">
                {lastResult.metricsBefore} → {lastResult.metricsAfter}
              </div>

              {lastResult.highlights.length > 0 && (
                <ul className="space-y-1 text-[12px] list-disc list-inside opacity-90">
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
                    className="calque-btn-secondary !h-7 !text-[11.5px]"
                  >
                    <IconUndo size={12} />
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
                    className="calque-btn-primary !h-7 !px-3 !text-[11.5px]"
                  >
                    <span>Open {lastResult.spawnedScene.title}</span>
                    <IconArrowRight size={12} />
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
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
    </div>
  );
}
