/**
 * Provider-Independent AI Abstraction Layer
 *
 * Keeps all intent understanding, planning, tool schemas, validation, and
 * workflow definitions completely decoupled from any specific AI vendor or model.
 */

export type AiTaskComplexity = 'simple' | 'standard' | 'complex';

export type AiSpeedProfile = 'auto' | 'fast' | 'balanced';

export const AI_SPEED_PREF_STORAGE_KEY = 'calque_ai_speed_profile_v1';

export function normalizeAiSpeedProfile(value: unknown): AiSpeedProfile {
  if (value === 'fast' || value === 'balanced' || value === 'auto') {
    return value;
  }
  return 'auto';
}

export function loadAiSpeedProfile(): AiSpeedProfile {
  if (typeof window === 'undefined') return 'auto';
  try {
    return normalizeAiSpeedProfile(window.localStorage.getItem(AI_SPEED_PREF_STORAGE_KEY));
  } catch {
    return 'auto';
  }
}

export function saveAiSpeedProfile(profile: AiSpeedProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AI_SPEED_PREF_STORAGE_KEY, normalizeAiSpeedProfile(profile));
  } catch {
    // ignore storage errors
  }
}

export type AiProviderKind =
  | 'gemini'
  | 'openai-compatible'
  | 'anthropic-compatible'
  | 'local-deterministic';

export interface AiProviderDescriptor {
  id: AiProviderKind;
  displayName: string;
  supportsStructuredJson: boolean;
  supportsLiveExecution: boolean;
  privacyMode: 'server-proxy' | 'local-only';
  defaultModels: Record<AiTaskComplexity, string>;
  costTier: 'free' | 'low' | 'standard';
  latencyTier: 'instant' | 'fast' | 'balanced';
}

export const AI_PROVIDER_REGISTRY: Record<AiProviderKind, AiProviderDescriptor> = {
  gemini: {
    id: 'gemini',
    displayName: 'Gemini',
    supportsStructuredJson: true,
    supportsLiveExecution: true,
    privacyMode: 'server-proxy',
    defaultModels: {
      simple: 'gemini-3.5-flash-lite',
      standard: 'gemini-3.5-flash-lite',
      complex: 'gemini-4-hydrogen',
    },
    costTier: 'free',
    latencyTier: 'fast',
  },
  'openai-compatible': {
    id: 'openai-compatible',
    displayName: 'OpenAI-Compatible',
    supportsStructuredJson: true,
    supportsLiveExecution: true,
    privacyMode: 'server-proxy',
    defaultModels: {
      simple: 'configured-fast-model',
      standard: 'configured-standard-model',
      complex: 'configured-reasoning-model',
    },
    costTier: 'standard',
    latencyTier: 'balanced',
  },
  'anthropic-compatible': {
    id: 'anthropic-compatible',
    displayName: 'Anthropic-Compatible',
    supportsStructuredJson: true,
    supportsLiveExecution: true,
    privacyMode: 'server-proxy',
    defaultModels: {
      simple: 'configured-fast-model',
      standard: 'configured-standard-model',
      complex: 'configured-reasoning-model',
    },
    costTier: 'standard',
    latencyTier: 'balanced',
  },
  'local-deterministic': {
    id: 'local-deterministic',
    displayName: 'Local Engine',
    supportsStructuredJson: true,
    supportsLiveExecution: true,
    privacyMode: 'local-only',
    defaultModels: {
      simple: 'calque-local-v1',
      standard: 'calque-local-v1',
      complex: 'calque-local-v1',
    },
    costTier: 'free',
    latencyTier: 'instant',
  },
};

export interface AiExecutionOutcome {
  mode: 'live-ai' | 'local-engine';
  provider: AiProviderKind;
  model: string;
  providerLabel: string;
  fallbackReason?: string;
}

export type WorkspaceOperationKind =
  | 'compile-linked-suite'
  | 'parse-source-to-diagram'
  | 'run-studio-skill'
  | 'validate-artifacts'
  | 'synthesize-summary'
  | 'create-workflow-definition';

export interface WorkspaceToolOperation {
  id: string;
  kind: WorkspaceOperationKind;
  title: string;
  description: string;
  targetStudio?: 'sketch' | 'workshop' | 'architect' | 'frame' | 'flow' | 'atlas' | 'plan' | 'deck' | 'workspace';
  skillId?: string;
  enabled: boolean;
  approvalRequired: boolean;
  dependsOn: string[];
  params?: Record<string, string | number | boolean>;
  status?: 'pending' | 'running' | 'completed' | 'skipped' | 'failed';
  outputSummary?: string;
}

export interface WorkspaceExecutionPlan {
  id: string;
  intent:
    | 'suite-build'
    | 'doc-import'
    | 'board-improve'
    | 'design-flow'
    | 'workflow-create';
  intentLabel: string;
  prompt: string;
  reasoningSummary: string;
  targetSceneId?: string;
  attachmentName?: string;
  selectedMemoryIds: string[];
  estimatedComplexity: AiTaskComplexity;
  operations: WorkspaceToolOperation[];
  providerOutcome: AiExecutionOutcome;
  createdAt: string;
}

export interface PlanValidationIssue {
  id: string;
  severity: 'error' | 'warning' | 'pass';
  scope: string;
  message: string;
}

/**
 * Selects the best model ID for a provider and task complexity while avoiding
 * deprecated legacy models or unapproved paid-tier upgrades.
 */
export function selectOptimalModelForTask(
  complexity: AiTaskComplexity,
  provider: AiProviderKind = 'gemini',
  configuredOverride?: string,
  speedProfile: AiSpeedProfile = 'auto'
): string {
  const descriptor = AI_PROVIDER_REGISTRY[provider] || AI_PROVIDER_REGISTRY.gemini;
  const trimmed = (configuredOverride || '').trim();
  const isDeprecatedGemini =
    provider === 'gemini' && /^gemini-(1\.5|2\.0|2\.5)/i.test(trimmed);

  if (provider === 'gemini') {
    if (speedProfile === 'fast') {
      return descriptor.defaultModels.simple;
    }
    if (speedProfile === 'balanced' && (!trimmed || isDeprecatedGemini)) {
      return descriptor.defaultModels.complex;
    }
  }

  if (trimmed && !isDeprecatedGemini) {
    // Allow fast simple/auto tasks to stay on helium when user kept the default model
    if (provider === 'gemini' && complexity === 'simple' && trimmed === 'gemini-4-hydrogen') {
      return descriptor.defaultModels.simple;
    }
    return trimmed;
  }
  return descriptor.defaultModels[complexity];
}

/**
 * Ordered list of free-tier-compatible, low-latency Gemini models used for
 * automatic failover if a model hits rate limits, quota errors, or timeouts.
 * Excludes deprecated models and paid-only media/research models.
 */
export const FREE_TIER_GEMINI_FALLBACK_CHAIN = [
  'gemini-3.5-flash-lite',
  'gemini-helium',
  'gemini-4-hydrogen',
] as const;

export function getGeminiFallbackModels(primaryModel: string): string[] {
  const cleanPrimary = primaryModel.trim();
  const ordered: string[] = [];
  if (cleanPrimary && !/^gemini-(1\.5|2\.0|2\.5)/i.test(cleanPrimary)) {
    ordered.push(cleanPrimary);
  }
  for (const candidate of FREE_TIER_GEMINI_FALLBACK_CHAIN) {
    if (!ordered.includes(candidate)) ordered.push(candidate);
  }
  return ordered;
}

/**
 * Orders free-tier Gemini models by speed profile, task complexity, and live
 * transient failure cooldowns so unhealthy models are skipped silently.
 */
export function orderGeminiModelsForExecution(options: {
  complexity?: AiTaskComplexity;
  speedProfile?: AiSpeedProfile;
  configuredOverride?: string;
  cooledDownModels?: string[];
}): string[] {
  const complexity = options.complexity || 'standard';
  const speedProfile = options.speedProfile || 'auto';
  const basePrimary = selectOptimalModelForTask(
    complexity,
    'gemini',
    options.configuredOverride,
    speedProfile
  );
  const rawChain = getGeminiFallbackModels(basePrimary);
  const cooledSet = new Set(
    (options.cooledDownModels || []).map((m) => m.trim().toLowerCase()).filter(Boolean)
  );
  if (cooledSet.size === 0) return rawChain;

  const healthy = rawChain.filter((m) => !cooledSet.has(m.toLowerCase()));
  const cooled = rawChain.filter((m) => cooledSet.has(m.toLowerCase()));
  return [...healthy, ...cooled];
}

/**
 * Maps desired thinking depth to a level valid on the chosen Gemini model
 * (`minimal` is not supported on gemini-4-hydrogen and falls back to `low`).
 */
export function getSafeThinkingLevelForModel(
  model: string,
  desired: 'minimal' | 'low' | 'medium' | 'high'
): 'minimal' | 'low' | 'medium' | 'high' {
  if (desired === 'minimal' && /gemini-4-hydrogen/i.test(model)) {
    return 'low';
  }
  return desired;
}

/**
 * Validates a structured workspace operation before executing it against real
 * canvas/studio state.
 */
export function validateWorkspaceOperation(
  op: unknown
): { ok: true; operation: WorkspaceToolOperation } | { ok: false; error: string } {
  if (!op || typeof op !== 'object') {
    return { ok: false, error: 'Operation must be an object.' };
  }
  const candidate = op as Record<string, unknown>;
  const allowedKinds = new Set<WorkspaceOperationKind>([
    'compile-linked-suite',
    'parse-source-to-diagram',
    'run-studio-skill',
    'validate-artifacts',
    'synthesize-summary',
    'create-workflow-definition',
  ]);
  const id = typeof candidate.id === 'string' ? candidate.id.trim() : '';
  const kind = candidate.kind as WorkspaceOperationKind;
  const title = typeof candidate.title === 'string' ? candidate.title.trim() : '';
  const description = typeof candidate.description === 'string' ? candidate.description.trim() : '';

  if (!id || !title) {
    return { ok: false, error: 'Operation requires non-empty id and title.' };
  }
  if (!allowedKinds.has(kind)) {
    return { ok: false, error: `Unsupported operation kind: ${String(kind)}` };
  }

  const allowedStudios = new Set([
    'sketch',
    'workshop',
    'architect',
    'frame',
    'flow',
    'atlas',
    'plan',
    'deck',
    'workspace',
  ]);
  const targetStudio =
    typeof candidate.targetStudio === 'string' && allowedStudios.has(candidate.targetStudio)
      ? (candidate.targetStudio as WorkspaceToolOperation['targetStudio'])
      : undefined;

  const dependsOn = Array.isArray(candidate.dependsOn)
    ? candidate.dependsOn.filter((d): d is string => typeof d === 'string' && d.trim().length > 0)
    : [];

  return {
    ok: true,
    operation: {
      id: id.slice(0, 80),
      kind,
      title: title.slice(0, 120),
      description: description.slice(0, 320),
      targetStudio,
      skillId: typeof candidate.skillId === 'string' ? candidate.skillId.slice(0, 80) : undefined,
      enabled: typeof candidate.enabled === 'boolean' ? candidate.enabled : true,
      approvalRequired: Boolean(candidate.approvalRequired),
      dependsOn,
      status:
        candidate.status === 'running' ||
        candidate.status === 'completed' ||
        candidate.status === 'skipped' ||
        candidate.status === 'failed'
          ? candidate.status
          : 'pending',
      outputSummary:
        typeof candidate.outputSummary === 'string'
          ? candidate.outputSummary.slice(0, 300)
          : undefined,
    },
  };
}

/**
 * Formats an honest, plain-language provider attribution label so the user
 * always knows whether output came from a live model or the local engine.
 */
export function formatProviderAttribution(outcome: AiExecutionOutcome): string {
  if (outcome.mode === 'live-ai') {
    return `Live AI · ${outcome.providerLabel}`;
  }
  return outcome.fallbackReason
    ? `Local Engine · ${outcome.fallbackReason}`
    : 'Local Engine · Instant deterministic';
}
