import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../firebase';
import { authorizedFetch } from '../services/clientAuth';
import {
  appendArchReviewRun,
  batchCommitArchModels,
  canUseCloudGovernance,
  deleteArchRule,
  fetchArchModelHistory,
  fetchArchModels,
  fetchArchProposals,
  fetchArchReviewRuns,
  fetchArchRules,
  loadLocalGovernanceBundle,
  saveArchProposal,
  saveArchRule,
  saveArchThread,
  saveLocalGovernanceBundle,
  subscribeArchThreads,
  upsertArchModelWithHistory,
  type LocalGovernanceBundle,
} from '../services/schemaGovernanceService';
import type { ExcalidrawElement } from '../types/excalidraw';
import type {
  ArchGitWatchConfig,
  ArchImportFormat,
  ArchImportPreviewResult,
  ArchMapRecord,
  ArchModelHistoryEntry,
  ArchModelRecord,
  ArchProposalRecord,
  ArchReviewFinding,
  ArchReviewRun,
  ArchRuleRecord,
  ArchThreadRecord,
  ArchTrustSettings,
} from '../types/schemaGovernance';
import {
  applyProposalMergeToModels,
  buildMapHierarchyFromModels,
  buildStarterGovernanceRules,
  commitImportDiffToModels,
  computeModelFieldDiff,
  computeProposalBomDelta,
  computeReviewCategorySummary,
  evaluateApprovalQuorum,
  evaluateGovernanceRules,
  projectElementsToArchModels,
  slugifyModelKey,
} from '../utils/schemaGovernanceEngine';

const DEFAULT_GIT_WATCH: ArchGitWatchConfig = {
  enabled: false,
  repo: '',
  defaultBranch: 'main',
  monitoredGlobs: [
    '**/*.tf',
    '**/terraform.tfstate*',
    '**/prisma/schema.prisma',
    '**/*.sql',
    '**/openapi*.json',
    '**/openapi*.yaml',
    '**/infra/**/*',
  ],
  autoDraftProposal: true,
  autoRunReview: true,
  lastCheckedAt: null,
};

const DEFAULT_TRUST_SETTINGS: ArchTrustSettings = {
  noAiTraining: true,
  privateModelRoutingLabel: 'Gemini Helium (Server Proxy · Zero Training)',
  requireQuorumBeforeMerge: true,
  blockMergeOnMustFix: true,
};

export interface UseSchemaGovernanceStateOptions {
  workspaceId?: string | null;
  sceneId: string;
  elements: ExcalidrawElement[];
  actorName: string;
  onToast?: (msg: string) => void;
}

export function useSchemaGovernanceState(opts: UseSchemaGovernanceStateOptions) {
  const { workspaceId, sceneId, elements, actorName, onToast } = opts;
  const scopeKey = workspaceId || sceneId || 'default';

  const [authReady, setAuthReady] = useState(false);
  const [cloudActive, setCloudActive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const [models, setModels] = useState<ArchModelRecord[]>([]);
  const [historyByModelId, setHistoryByModelId] = useState<Record<string, ArchModelHistoryEntry[]>>({});
  const [rules, setRules] = useState<ArchRuleRecord[]>([]);
  const [proposals, setProposals] = useState<ArchProposalRecord[]>([]);
  const [runsByProposalId, setRunsByProposalId] = useState<Record<string, ArchReviewRun[]>>({});
  const [threads, setThreads] = useState<ArchThreadRecord[]>([]);

  const [gitWatch, setGitWatch] = useState<ArchGitWatchConfig>(DEFAULT_GIT_WATCH);
  const [trustSettings, setTrustSettings] = useState<ArchTrustSettings>(DEFAULT_TRUST_SETTINGS);
  const [selectedProposalId, setSelectedProposalId] = useState<string | null>(null);
  const [inspectedModelKey, setInspectedModelKey] = useState<string | null>(null);

  const loadTokenRef = useRef(0);
  const elementsRef = useRef(elements);
  elementsRef.current = elements;

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, () => {
      setAuthReady(true);
      setCloudActive(canUseCloudGovernance(workspaceId));
    });
    return () => unsub();
  }, [workspaceId]);

  const persistLocalSnapshot = useCallback(
    (patch: Partial<LocalGovernanceBundle>) => {
      const current = loadLocalGovernanceBundle(scopeKey);
      saveLocalGovernanceBundle(scopeKey, {
        ...current,
        ...patch,
      });
    },
    [scopeKey]
  );

  // Mirror state lightly to server-side governance store so /api/mcp coding agents see live data
  const mirrorToServer = useCallback(
    async (nextModels: ArchModelRecord[], nextRules: ArchRuleRecord[], nextProposals: ArchProposalRecord[]) => {
      try {
        await authorizedFetch('/api/schema/governance', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            models: nextModels,
            rules: nextRules,
            proposals: nextProposals,
          }),
        });
      } catch {
        // Non-blocking background MCP mirror sync
      }
    },
    []
  );

  const reload = useCallback(async () => {
    const token = ++loadTokenRef.current;
    setLoading(true);
    setError(null);
    const useCloud = canUseCloudGovernance(workspaceId);
    setCloudActive(useCloud);

    try {
      if (useCloud && workspaceId) {
        const [mList, rList, pList] = await Promise.all([
          fetchArchModels(workspaceId),
          fetchArchRules(workspaceId),
          fetchArchProposals(workspaceId),
        ]);
        if (loadTokenRef.current !== token) return;
        setModels(mList);
        setRules(rList);
        setProposals(pList);
        if (pList.length > 0) {
          setSelectedProposalId((prev) =>
            prev && pList.some((p) => p.id === prev) ? prev : pList[0].id
          );
          const firstRuns = await fetchArchReviewRuns(workspaceId, pList[0].id);
          if (loadTokenRef.current !== token) return;
          setRunsByProposalId((prev) => ({ ...prev, [pList[0].id]: firstRuns }));
        }
        setLastSyncedAt(new Date().toISOString());
      } else {
        const bundle = loadLocalGovernanceBundle(scopeKey);
        if (loadTokenRef.current !== token) return;
        const liveEls = (elementsRef.current || []).filter((e) => !e.isDeleted);
        const projectedModels =
          bundle.models.length === 0 && liveEls.length > 0
            ? projectElementsToArchModels(liveEls)
            : bundle.models;
        const initialRules =
          bundle.rules.length === 0 ? buildStarterGovernanceRules() : bundle.rules;
        setModels(projectedModels);
        setHistoryByModelId(bundle.historyByModelId);
        setRules(initialRules);
        setProposals(bundle.proposals);
        setRunsByProposalId(bundle.runsByProposalId);
        setThreads(bundle.threads);
        if (bundle.proposals.length > 0) {
          setSelectedProposalId((prev) =>
            prev && bundle.proposals.some((p) => p.id === prev) ? prev : bundle.proposals[0].id
          );
        }
      }
    } catch (err) {
      if (loadTokenRef.current !== token) return;
      const msg = err instanceof Error ? err.message : 'Unable to load governance records.';
      setError(msg);
    } finally {
      if (loadTokenRef.current === token) {
        setLoading(false);
      }
    }
  }, [workspaceId, scopeKey]);

  useEffect(() => {
    if (!authReady) return;
    void reload();
  }, [authReady, reload]);

  // Live Firestore threads subscription when signed in
  useEffect(() => {
    if (!authReady || !cloudActive || !workspaceId) return;
    const unsub = subscribeArchThreads(workspaceId, (nextThreads) => {
      setThreads(nextThreads);
    });
    return () => unsub();
  }, [authReady, cloudActive, workspaceId]);

  // Persist local bundle whenever local state changes (signed-out mode only)
  useEffect(() => {
    if (!authReady || cloudActive || loading) return;
    persistLocalSnapshot({
      models,
      historyByModelId,
      rules,
      proposals,
      runsByProposalId,
      threads,
    });
  }, [
    authReady,
    cloudActive,
    loading,
    models,
    historyByModelId,
    rules,
    proposals,
    runsByProposalId,
    threads,
    persistLocalSnapshot,
  ]);

  // Load history lazily when inspecting a model
  const loadHistoryForModel = useCallback(
    async (modelId: string) => {
      if (!cloudActive || !workspaceId) return;
      try {
        const entries = await fetchArchModelHistory(workspaceId, modelId);
        setHistoryByModelId((prev) => ({ ...prev, [modelId]: entries }));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load revision history.');
      }
    },
    [cloudActive, workspaceId]
  );

  // Load review runs lazily when switching proposal
  const loadRunsForProposal = useCallback(
    async (proposalId: string) => {
      if (!cloudActive || !workspaceId) return;
      try {
        const entries = await fetchArchReviewRuns(workspaceId, proposalId);
        setRunsByProposalId((prev) => ({ ...prev, [proposalId]: entries }));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load review run history.');
      }
    },
    [cloudActive, workspaceId]
  );

  useEffect(() => {
    if (!inspectedModelKey) return;
    const model = models.find((m) => m.key === inspectedModelKey);
    if (model && cloudActive && !historyByModelId[model.id]) {
      void loadHistoryForModel(model.id);
    }
  }, [inspectedModelKey, models, cloudActive, historyByModelId, loadHistoryForModel]);

  useEffect(() => {
    if (selectedProposalId && cloudActive && !runsByProposalId[selectedProposalId]) {
      void loadRunsForProposal(selectedProposalId);
    }
  }, [selectedProposalId, cloudActive, runsByProposalId, loadRunsForProposal]);

  const maps: ArchMapRecord[] = useMemo(() => buildMapHierarchyFromModels(models), [models]);

  const activeProposal = useMemo(
    () => proposals.find((p) => p.id === selectedProposalId) || proposals[0] || null,
    [proposals, selectedProposalId]
  );

  const inspectedModel = useMemo(
    () => models.find((m) => m.key === inspectedModelKey) || null,
    [models, inspectedModelKey]
  );

  const activeProposalRuns = useMemo(
    () => (activeProposal ? runsByProposalId[activeProposal.id] || [] : []),
    [activeProposal, runsByProposalId]
  );

  const liveFindings = useMemo(
    () => evaluateGovernanceRules(models, rules),
    [models, rules]
  );

  const liveCategorySummary = useMemo(
    () => computeReviewCategorySummary(liveFindings, false),
    [liveFindings]
  );

  // -------------------------------------------------------------------------
  // Actions: Sync Canvas -> Models
  // -------------------------------------------------------------------------
  const syncFromCanvasElements = useCallback(async () => {
    const projected = projectElementsToArchModels(elementsRef.current, 'Core System');
    if (projected.length === 0) {
      onToast?.('No architecture shapes on the active map yet.');
      return;
    }
    setBusyAction('sync-canvas');
    setError(null);
    const ts = new Date().toISOString();
    const existingByKey = new Map(models.map((m) => [m.key, m]));
    const existingIds = new Set(models.map((m) => m.id));
    const mergedMap = new Map(models.map((m) => [m.key, m]));
    const upsertedModels: ArchModelRecord[] = [];
    const newHist: ArchModelHistoryEntry[] = [];

    for (const p of projected) {
      const prev = existingByKey.get(p.key);
      if (!prev) {
        mergedMap.set(p.key, p);
        upsertedModels.push(p);
        newHist.push({
          id: `hist_${p.key}_1_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          modelId: p.id,
          modelKey: p.key,
          rev: 1,
          actorType: 'sync',
          actorName,
          sourceLabel: 'Synced from active Map canvas',
          summary: `Created ${p.kind} record from map element`,
          changedFields: [{ field: 'name', before: '—', after: p.name }],
          timestamp: ts,
        });
      } else {
        const nextRec: ArchModelRecord = {
          ...prev,
          kind: p.kind,
          connections: p.connections.length > 0 ? p.connections : prev.connections,
          linkedElementIds: Array.from(new Set([...prev.linkedElementIds, ...p.linkedElementIds])),
          updatedAt: ts,
        };
        const diffs = computeModelFieldDiff(prev, nextRec);
        if (diffs.length > 0) {
          nextRec.rev = prev.rev + 1;
          mergedMap.set(p.key, nextRec);
          upsertedModels.push(nextRec);
          newHist.push({
            id: `hist_${prev.key}_${nextRec.rev}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            modelId: prev.id,
            modelKey: prev.key,
            rev: nextRec.rev,
            actorType: 'sync',
            actorName,
            sourceLabel: 'Synced from active Map canvas',
            summary: `Updated ${diffs.length} field(s) from map`,
            changedFields: diffs,
            timestamp: ts,
          });
        }
      }
    }

    const nextModels = Array.from(mergedMap.values());
    try {
      if (cloudActive && workspaceId && upsertedModels.length > 0) {
        await batchCommitArchModels(workspaceId, upsertedModels, existingIds, newHist);
      }
      setModels(nextModels);
      setHistoryByModelId((prev) => {
        const copy = { ...prev };
        for (const h of newHist) {
          copy[h.modelId] = [h, ...(copy[h.modelId] || [])];
        }
        return copy;
      });
      setLastSyncedAt(ts);
      void mirrorToServer(nextModels, rules, proposals);
      onToast?.(
        upsertedModels.length > 0
          ? `Synced ${upsertedModels.length} model record${upsertedModels.length === 1 ? '' : 's'} from Map.`
          : 'All Map components are already synced with Models.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to sync canvas elements into Models.');
    } finally {
      setBusyAction(null);
    }
  }, [models, actorName, cloudActive, workspaceId, rules, proposals, mirrorToServer, onToast]);

  // -------------------------------------------------------------------------
  // Actions: Model CRUD + immutable history diff
  // -------------------------------------------------------------------------
  const updateModel = useCallback(
    async (
      modelKey: string,
      patch: Partial<ArchModelRecord>,
      summary = 'Edited record'
    ) => {
      const prev = models.find((m) => m.key === modelKey);
      if (!prev) return;
      const ts = new Date().toISOString();
      const next: ArchModelRecord = {
        ...prev,
        ...patch,
        id: prev.id,
        key: prev.key,
        rev: prev.rev + 1,
        updatedAt: ts,
      };
      const diffs = computeModelFieldDiff(prev, next);
      if (diffs.length === 0) return;

      const hist: ArchModelHistoryEntry = {
        id: `hist_${prev.key}_${next.rev}_${Date.now()}`,
        modelId: prev.id,
        modelKey: prev.key,
        rev: next.rev,
        actorType: 'human',
        actorName,
        sourceLabel: 'Manual edit',
        summary,
        changedFields: diffs,
        timestamp: ts,
      };

      const nextModels = models.map((m) => (m.key === modelKey ? next : m));
      setModels(nextModels);
      setHistoryByModelId((h) => ({ ...h, [prev.id]: [hist, ...(h[prev.id] || [])] }));
      try {
        if (cloudActive && workspaceId) {
          await upsertArchModelWithHistory(workspaceId, next, hist, false);
        }
        setLastSyncedAt(ts);
        void mirrorToServer(nextModels, rules, proposals);
        onToast?.(`Saved ${next.name} (rev ${next.rev})`);
      } catch (err) {
        setModels(models);
        setError(err instanceof Error ? err.message : 'Failed to save model update.');
      }
    },
    [models, actorName, cloudActive, workspaceId, rules, proposals, mirrorToServer, onToast]
  );

  const createModel = useCallback(
    async (draft: Partial<ArchModelRecord> & { name: string }) => {
      const ts = new Date().toISOString();
      const baseKey = slugifyModelKey(draft.key || draft.name);
      let key = baseKey;
      let i = 2;
      while (models.some((m) => m.key === key)) {
        key = `${baseKey}-${i++}`;
      }
      const created: ArchModelRecord = {
        id: `mdl_${key}`,
        key,
        name: draft.name.trim(),
        kind: draft.kind || 'Service',
        systemGroup: draft.systemGroup || 'Core System',
        description: draft.description || '',
        owner: draft.owner?.trim() || 'Unassigned',
        capability: draft.capability || '',
        criticality: draft.criticality || 'Tier 2',
        lifecycle: draft.lifecycle || 'active',
        environment: draft.environment || 'production',
        region: draft.region || 'us-east-1',
        vpcName: draft.vpcName || 'primary-vpc',
        subnetTier: draft.subnetTier || (draft.kind === 'Datastore' || draft.kind === 'Cache' ? 'data' : 'app'),
        database: draft.database || '',
        runtime: draft.runtime || '',
        slaTarget: draft.slaTarget || '',
        tags: draft.tags || [],
        source: draft.source || 'manual',
        sourceRef: draft.sourceRef || 'manual-entry',
        lastSyncedAt: null,
        connections: draft.connections || [],
        linkedElementIds: [],
        customFields: draft.customFields || {},
        rev: 1,
        createdAt: ts,
        updatedAt: ts,
      };
      const hist: ArchModelHistoryEntry = {
        id: `hist_${key}_1_${Date.now()}`,
        modelId: created.id,
        modelKey: key,
        rev: 1,
        actorType: 'human',
        actorName,
        sourceLabel: 'Created manually',
        summary: `Added ${created.kind} record`,
        changedFields: [{ field: 'name', before: '—', after: created.name }],
        timestamp: ts,
      };
      const nextModels = [created, ...models];
      setModels(nextModels);
      setHistoryByModelId((h) => ({ ...h, [created.id]: [hist] }));
      setInspectedModelKey(key);
      try {
        if (cloudActive && workspaceId) {
          await upsertArchModelWithHistory(workspaceId, created, hist, true);
        }
        setLastSyncedAt(ts);
        void mirrorToServer(nextModels, rules, proposals);
        onToast?.(`Created model ${created.name}`);
      } catch (err) {
        setModels(models);
        setError(err instanceof Error ? err.message : 'Failed to create model record.');
      }
    },
    [models, actorName, cloudActive, workspaceId, rules, proposals, mirrorToServer, onToast]
  );

  const bulkUpdateModels = useCallback(
    async (keys: string[], patch: Partial<ArchModelRecord>, summary: string) => {
      if (keys.length === 0) return;
      const keySet = new Set(keys);
      const ts = new Date().toISOString();
      const updatedList: ArchModelRecord[] = [];
      const histList: ArchModelHistoryEntry[] = [];
      const existingIds = new Set(models.map((m) => m.id));

      const nextModels = models.map((m) => {
        if (!keySet.has(m.key)) return m;
        const nextRec: ArchModelRecord = {
          ...m,
          ...patch,
          tags: patch.tags ? Array.from(new Set([...m.tags, ...patch.tags])) : m.tags,
          rev: m.rev + 1,
          updatedAt: ts,
        };
        const diffs = computeModelFieldDiff(m, nextRec);
        if (diffs.length > 0) {
          updatedList.push(nextRec);
          histList.push({
            id: `hist_${m.key}_${nextRec.rev}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            modelId: m.id,
            modelKey: m.key,
            rev: nextRec.rev,
            actorType: 'human',
            actorName,
            sourceLabel: 'Bulk update',
            summary,
            changedFields: diffs,
            timestamp: ts,
          });
        }
        return nextRec;
      });

      if (updatedList.length === 0) return;
      setModels(nextModels);
      setHistoryByModelId((prev) => {
        const copy = { ...prev };
        for (const h of histList) {
          copy[h.modelId] = [h, ...(copy[h.modelId] || [])];
        }
        return copy;
      });
      try {
        if (cloudActive && workspaceId) {
          await batchCommitArchModels(workspaceId, updatedList, existingIds, histList);
        }
        setLastSyncedAt(ts);
        void mirrorToServer(nextModels, rules, proposals);
        onToast?.(`Updated ${updatedList.length} records`);
      } catch (err) {
        setModels(models);
        setError(err instanceof Error ? err.message : 'Bulk model update failed.');
      }
    },
    [models, actorName, cloudActive, workspaceId, rules, proposals, mirrorToServer, onToast]
  );

  // -------------------------------------------------------------------------
  // Actions: Rules Registry CRUD + Starter Pack + AI Extract
  // -------------------------------------------------------------------------
  const loadStarterRules = useCallback(async () => {
    const starter = buildStarterGovernanceRules();
    const existingCodes = new Set(rules.map((r) => r.code.toUpperCase()));
    const toAdd = starter.filter((r) => !existingCodes.has(r.code.toUpperCase()));
    if (toAdd.length === 0) {
      onToast?.('All starter governance rules are already installed.');
      return;
    }
    const nextRules = [...rules, ...toAdd];
    setRules(nextRules);
    try {
      if (cloudActive && workspaceId) {
        await Promise.all(toAdd.map((r) => saveArchRule(workspaceId, r, true)));
      }
      void mirrorToServer(models, nextRules, proposals);
      onToast?.(`Installed ${toAdd.length} starter rules across 8 categories.`);
    } catch (err) {
      setRules(rules);
      setError(err instanceof Error ? err.message : 'Failed to install starter rules.');
    }
  }, [rules, cloudActive, workspaceId, models, proposals, mirrorToServer, onToast]);

  const upsertRule = useCallback(
    async (rule: ArchRuleRecord, isNew: boolean) => {
      const nextRules = isNew
        ? [rule, ...rules]
        : rules.map((r) => (r.id === rule.id ? { ...rule, updatedAt: new Date().toISOString() } : r));
      setRules(nextRules);
      try {
        if (cloudActive && workspaceId) {
          await saveArchRule(workspaceId, rule, isNew);
        }
        void mirrorToServer(models, nextRules, proposals);
        onToast?.(isNew ? `Added rule ${rule.code}` : `Updated rule ${rule.code}`);
      } catch (err) {
        setRules(rules);
        setError(err instanceof Error ? err.message : 'Failed to save rule.');
      }
    },
    [rules, cloudActive, workspaceId, models, proposals, mirrorToServer, onToast]
  );

  const removeRule = useCallback(
    async (ruleId: string) => {
      const nextRules = rules.filter((r) => r.id !== ruleId);
      setRules(nextRules);
      try {
        if (cloudActive && workspaceId) {
          await deleteArchRule(workspaceId, ruleId);
        }
        void mirrorToServer(models, nextRules, proposals);
        onToast?.('Removed rule');
      } catch (err) {
        setRules(rules);
        setError(err instanceof Error ? err.message : 'Failed to delete rule.');
      }
    },
    [rules, cloudActive, workspaceId, models, proposals, mirrorToServer, onToast]
  );

  const extractRulesWithAi = useCallback(
    async (documentText: string, sourceDocRef: string): Promise<ArchRuleRecord[]> => {
      setBusyAction('extract-rules');
      setError(null);
      try {
        const res = await authorizedFetch('/api/schema/ai/rules-extract', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ documentText, sourceDocRef }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          throw new Error(data.error || 'AI rule extraction failed.');
        }
        const extracted = Array.isArray(data.rules) ? (data.rules as ArchRuleRecord[]) : [];
        return extracted;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'AI rule extraction failed.';
        setError(msg);
        throw err;
      } finally {
        setBusyAction(null);
      }
    },
    []
  );

  // -------------------------------------------------------------------------
  // Actions: Importers (Diff Preview -> Commit)
  // -------------------------------------------------------------------------
  const previewImport = useCallback(
    async (
      format: ArchImportFormat,
      content: string,
      sourceLabel: string
    ): Promise<ArchImportPreviewResult> => {
      setBusyAction('import-preview');
      setError(null);
      try {
        const res = await authorizedFetch('/api/schema/import/preview', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ format, content, sourceLabel, existingModels: models }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          throw new Error(data.error || 'Failed to parse import content.');
        }
        return data.preview as ArchImportPreviewResult;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to preview import.';
        setError(msg);
        throw err;
      } finally {
        setBusyAction(null);
      }
    },
    [models]
  );

  const commitImport = useCallback(
    async (preview: ArchImportPreviewResult) => {
      const existingIds = new Set(models.map((m) => m.id));
      const { nextModels, historyEntries } = commitImportDiffToModels(models, preview, actorName);
      if (historyEntries.length === 0) {
        onToast?.('No new or changed records to import.');
        return;
      }
      setBusyAction('import-commit');
      setError(null);
      try {
        if (cloudActive && workspaceId) {
          await batchCommitArchModels(workspaceId, nextModels, existingIds, historyEntries);
        }
        setModels(nextModels);
        setHistoryByModelId((prev) => {
          const copy = { ...prev };
          for (const h of historyEntries) {
            copy[h.modelId] = [h, ...(copy[h.modelId] || [])];
          }
          return copy;
        });
        setLastSyncedAt(new Date().toISOString());
        void mirrorToServer(nextModels, rules, proposals);
        onToast?.(
          `Imported ${preview.counts.newCount} new & ${preview.counts.changedCount} updated record(s).`
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to commit imported models.');
        throw err;
      } finally {
        setBusyAction(null);
      }
    },
    [models, actorName, cloudActive, workspaceId, rules, proposals, mirrorToServer, onToast]
  );

  // -------------------------------------------------------------------------
  // Actions: Natural-language map edit
  // -------------------------------------------------------------------------
  const applyNlMapEdit = useCallback(
    async (instruction: string) => {
      setBusyAction('nl-map-edit');
      setError(null);
      try {
        const res = await authorizedFetch('/api/schema/ai/map-edit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ instruction, models }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          throw new Error(data.error || 'Natural-language map edit failed.');
        }
        const ts = new Date().toISOString();
        const existingIds = new Set(models.map((m) => m.id));
        const byKey = new Map(models.map((m) => [m.key, { ...m }]));
        const changedModels: ArchModelRecord[] = [];
        const histEntries: ArchModelHistoryEntry[] = [];

        for (const remKey of (data.removeKeys || []) as string[]) {
          byKey.delete(slugifyModelKey(remKey));
        }

        for (const u of (data.upserts || []) as Array<Record<string, unknown>>) {
          const key = slugifyModelKey(String(u.key || u.name || 'resource'));
          const prev = byKey.get(key);
          const conns = prev ? [...prev.connections] : [];
          if (typeof u.connectToKey === 'string' && u.connectToKey.trim()) {
            const targetKey = slugifyModelKey(u.connectToKey);
            if (!conns.some((c) => c.targetModelKey === targetKey)) {
              conns.push({
                id: `conn_${key}_${targetKey}_${Date.now()}`,
                verb: 'posts_to',
                targetModelKey: targetKey,
                protocol: typeof u.connectProtocol === 'string' ? u.connectProtocol : undefined,
              });
            }
          }
          const nextRec: ArchModelRecord = {
            id: prev?.id || `mdl_${key}`,
            key,
            name: String(u.name || prev?.name || key),
            kind: (u.kind || prev?.kind || 'Service') as ArchModelRecord['kind'],
            systemGroup: prev?.systemGroup || 'Core System',
            description: typeof u.description === 'string' ? u.description : prev?.description || '',
            owner: typeof u.owner === 'string' && u.owner.trim() ? u.owner.trim() : prev?.owner || 'Unassigned',
            capability: prev?.capability || '',
            criticality: prev?.criticality || 'Tier 2',
            lifecycle: prev?.lifecycle || 'active',
            environment: prev?.environment || 'production',
            region: typeof u.region === 'string' ? u.region : prev?.region || 'us-east-1',
            vpcName: typeof u.vpcName === 'string' ? u.vpcName : prev?.vpcName || 'primary-vpc',
            subnetTier: (u.subnetTier || prev?.subnetTier || 'app') as ArchModelRecord['subnetTier'],
            database: typeof u.database === 'string' ? u.database : prev?.database || '',
            runtime: typeof u.runtime === 'string' ? u.runtime : prev?.runtime || '',
            slaTarget: prev?.slaTarget || '',
            tags: prev?.tags || [],
            source: prev?.source || 'manual',
            sourceRef: 'ai-map-edit',
            lastSyncedAt: prev?.lastSyncedAt || null,
            connections: conns,
            linkedElementIds: prev?.linkedElementIds || [],
            customFields: prev?.customFields || {},
            rev: prev ? prev.rev + 1 : 1,
            createdAt: prev?.createdAt || ts,
            updatedAt: ts,
          };
          byKey.set(key, nextRec);
          changedModels.push(nextRec);
          histEntries.push({
            id: `hist_${key}_${nextRec.rev}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            modelId: nextRec.id,
            modelKey: key,
            rev: nextRec.rev,
            actorType: 'ai_agent',
            actorName: 'Schema Agent',
            sourceLabel: instruction.slice(0, 80),
            summary: data.summary || 'Updated via natural-language map prompt',
            changedFields: prev ? computeModelFieldDiff(prev, nextRec) : [{ field: 'name', before: '—', after: nextRec.name }],
            timestamp: ts,
          });
        }

        const nextModels = Array.from(byKey.values());
        if (cloudActive && workspaceId && changedModels.length > 0) {
          await batchCommitArchModels(workspaceId, changedModels, existingIds, histEntries);
        }
        setModels(nextModels);
        setHistoryByModelId((prev) => {
          const copy = { ...prev };
          for (const h of histEntries) {
            copy[h.modelId] = [h, ...(copy[h.modelId] || [])];
          }
          return copy;
        });
        void mirrorToServer(nextModels, rules, proposals);
        onToast?.(data.summary || 'Applied AI map edit.');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'AI map edit failed.';
        setError(msg);
        throw err;
      } finally {
        setBusyAction(null);
      }
    },
    [models, cloudActive, workspaceId, rules, proposals, mirrorToServer, onToast]
  );

  // -------------------------------------------------------------------------
  // Actions: Proposals + AI Drafter + Atomic Merge
  // -------------------------------------------------------------------------
  const createProposal = useCallback(
    async (partial?: Partial<ArchProposalRecord>) => {
      const ts = new Date().toISOString();
      const targetModels = partial?.targetModels || models.map((m) => ({ ...m }));
      const prop: ArchProposalRecord = {
        id: `prop_${Date.now()}`,
        title: partial?.title || 'New architecture proposal',
        summary: partial?.summary || 'Draft target-state change derived from current Models.',
        status: partial?.status || 'draft',
        authorType: partial?.authorType || 'human',
        authorName: partial?.authorName || actorName,
        baseRevision: models.reduce((s, m) => s + m.rev, 0),
        planMarkdown:
          partial?.planMarkdown ||
          `# Architecture Plan\n\n## Goal\nDescribe the change and target reliability goals.\n\n## Rollout\n- Stage changes behind feature flag\n- Verify rule checks before merge\n`,
        appliedRuleCodes:
          partial?.appliedRuleCodes || rules.filter((r) => r.enabled).slice(0, 4).map((r) => r.code),
        bomDelta: computeProposalBomDelta(models, targetModels),
        targetModels,
        requiredApprovals: partial?.requiredApprovals || 1,
        reviewerDecisions: partial?.reviewerDecisions || [
          {
            reviewerName: actorName,
            role: 'Architect',
            decision: 'pending',
            updatedAt: ts,
          },
        ],
        githubPrRef: partial?.githubPrRef,
        latestRunVersion: null,
        createdAt: ts,
        updatedAt: ts,
      };
      const nextProps = [prop, ...proposals];
      setProposals(nextProps);
      setSelectedProposalId(prop.id);
      try {
        if (cloudActive && workspaceId) {
          await saveArchProposal(workspaceId, prop, true);
        }
        void mirrorToServer(models, rules, nextProps);
        onToast?.(`Created proposal "${prop.title}"`);
      } catch (err) {
        setProposals(proposals);
        setError(err instanceof Error ? err.message : 'Failed to create proposal.');
      }
      return prop;
    },
    [models, rules, proposals, actorName, cloudActive, workspaceId, mirrorToServer, onToast]
  );

  const updateProposal = useCallback(
    async (proposalId: string, patch: Partial<ArchProposalRecord>) => {
      const prev = proposals.find((p) => p.id === proposalId);
      if (!prev) return;
      const targetModels = patch.targetModels ?? prev.targetModels;
      const next: ArchProposalRecord = {
        ...prev,
        ...patch,
        targetModels,
        bomDelta: computeProposalBomDelta(models, targetModels),
        updatedAt: new Date().toISOString(),
      };
      const nextProps = proposals.map((p) => (p.id === proposalId ? next : p));
      setProposals(nextProps);
      try {
        if (cloudActive && workspaceId) {
          await saveArchProposal(workspaceId, next, false);
        }
        void mirrorToServer(models, rules, nextProps);
      } catch (err) {
        setProposals(proposals);
        setError(err instanceof Error ? err.message : 'Failed to update proposal.');
      }
    },
    [proposals, models, cloudActive, workspaceId, rules, mirrorToServer]
  );

  const draftProposalWithAi = useCallback(
    async (prompt: string) => {
      setBusyAction('ai-proposal');
      setError(null);
      try {
        const res = await authorizedFetch('/api/schema/ai/proposal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt, models, rules }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok || !data.draft) {
          throw new Error(data.error || 'AI proposal drafter failed.');
        }
        const prop = await createProposal({
          title: data.draft.title,
          summary: data.draft.summary,
          planMarkdown: data.draft.planMarkdown,
          appliedRuleCodes: data.draft.appliedRuleCodes,
          targetModels: data.draft.targetModels,
          authorType: 'ai_drafter',
          status: 'draft_ready',
        });
        return prop;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'AI proposal drafter failed.';
        setError(msg);
        throw err;
      } finally {
        setBusyAction(null);
      }
    },
    [models, rules, createProposal]
  );

  // -------------------------------------------------------------------------
  // Actions: Review Agent (Programmatic + Real AI Route)
  // -------------------------------------------------------------------------
  const runReviewAgent = useCallback(
    async (proposalId?: string, includeAi = true) => {
      const prop = proposalId
        ? proposals.find((p) => p.id === proposalId) || null
        : activeProposal;
      const targetModels = prop ? prop.targetModels : models;
      const targetPropId = prop ? prop.id : 'baseline';
      const existingRuns = runsByProposalId[targetPropId] || [];
      const versionLabel = `v${existingRuns.length + 1}`;

      setBusyAction('run-review');
      setError(null);
      try {
        let findings: ArchReviewFinding[] = evaluateGovernanceRules(targetModels, rules);
        let categorySummary = computeReviewCategorySummary(findings, false);
        let engineSummary = `Ran ${rules.filter((r) => r.enabled).length} programmatic governance rules.`;

        if (includeAi) {
          const res = await authorizedFetch('/api/schema/ai/review', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              models: targetModels,
              rules,
              proposal: prop
                ? { title: prop.title, planMarkdown: prop.planMarkdown }
                : undefined,
            }),
          });
          const data = await res.json();
          if (!res.ok || !data.ok) {
            // Keep programmatic results visible and surface honest AI error
            setError(data.error || 'AI review step failed; showing programmatic checks.');
          } else {
            findings = data.findings;
            categorySummary = data.categorySummary;
            engineSummary = data.engineSummary || engineSummary;
          }
        }

        const run: ArchReviewRun = {
          id: `run_${targetPropId}_${versionLabel}_${Date.now()}`,
          proposalId: targetPropId,
          versionLabel,
          commitRef: prop?.githubPrRef?.commitSha || `rev-${models.reduce((s, m) => s + m.rev, 0)}`,
          engineSummary,
          findings,
          categorySummary,
          mustFixCount: findings.filter((f) => f.severity === 'must_fix' && !f.resolved).length,
          optionalCount: findings.filter((f) => f.severity === 'optional' && !f.resolved).length,
          authorName: includeAi ? 'Review Agent (Programmatic + AI)' : 'Rule Engine',
          createdAt: new Date().toISOString(),
        };

        setRunsByProposalId((prev) => ({
          ...prev,
          [targetPropId]: [run, ...(prev[targetPropId] || [])],
        }));

        if (prop) {
          await updateProposal(prop.id, { latestRunVersion: versionLabel, status: 'in_review' });
          if (cloudActive && workspaceId) {
            await appendArchReviewRun(workspaceId, prop.id, run);
          }
        }
        onToast?.(
          `Review ${versionLabel}: ${run.mustFixCount} must-fix, ${run.optionalCount} optional.`
        );
        return run;
      } finally {
        setBusyAction(null);
      }
    },
    [proposals, activeProposal, models, rules, runsByProposalId, updateProposal, cloudActive, workspaceId, onToast]
  );

  // -------------------------------------------------------------------------
  // Actions: Reviewer Decisions, Threads & Atomic Merge Proposal
  // -------------------------------------------------------------------------
  const recordReviewerDecision = useCallback(
    async (
      proposalId: string,
      reviewerName: string,
      role: string,
      decision: 'approved' | 'changes_requested',
      note?: string
    ) => {
      const prop = proposals.find((p) => p.id === proposalId);
      if (!prop) return;
      const ts = new Date().toISOString();
      const idx = prop.reviewerDecisions.findIndex(
        (d) => d.reviewerName.toLowerCase() === reviewerName.toLowerCase()
      );
      const nextDecisions =
        idx >= 0
          ? prop.reviewerDecisions.map((d, i) =>
              i === idx ? { ...d, decision, note, updatedAt: ts } : d
            )
          : [...prop.reviewerDecisions, { reviewerName, role, decision, note, updatedAt: ts }];

      const latestRun = (runsByProposalId[proposalId] || [])[0] || null;
      const evalNext = evaluateApprovalQuorum(
        { ...prop, reviewerDecisions: nextDecisions },
        latestRun,
        {
          blockOnMustFix: trustSettings.blockMergeOnMustFix,
          requireQuorum: trustSettings.requireQuorumBeforeMerge,
        }
      );

      const nextStatus: ArchProposalRecord['status'] =
        decision === 'changes_requested'
          ? 'changes_requested'
          : evalNext.canMerge
          ? 'approved'
          : 'in_review';

      await updateProposal(proposalId, {
        reviewerDecisions: nextDecisions,
        status: nextStatus,
      });
      onToast?.(`${reviewerName} marked ${decision.replace(/_/g, ' ')}.`);
    },
    [proposals, runsByProposalId, trustSettings, updateProposal, onToast]
  );

  const mergeProposal = useCallback(
    async (proposalId: string) => {
      const prop = proposals.find((p) => p.id === proposalId);
      if (!prop) return;
      const latestRun = (runsByProposalId[proposalId] || [])[0] || null;
      const gate = evaluateApprovalQuorum(prop, latestRun, {
        blockOnMustFix: trustSettings.blockMergeOnMustFix,
        requireQuorum: trustSettings.requireQuorumBeforeMerge,
      });
      if (!gate.canMerge) {
        setError(`Cannot merge yet: ${gate.reasons.join(' ')}`);
        return;
      }

      setBusyAction('merge-proposal');
      setError(null);
      try {
        const existingIds = new Set(models.map((m) => m.id));
        const { nextModels, historyEntries } = applyProposalMergeToModels(
          models,
          prop,
          actorName
        );
        if (cloudActive && workspaceId) {
          await batchCommitArchModels(workspaceId, nextModels, existingIds, historyEntries);
          await saveArchProposal(
            workspaceId,
            { ...prop, status: 'merged', updatedAt: new Date().toISOString() },
            false
          );
        }
        setModels(nextModels);
        setHistoryByModelId((prev) => {
          const copy = { ...prev };
          for (const h of historyEntries) {
            copy[h.modelId] = [h, ...(copy[h.modelId] || [])];
          }
          return copy;
        });
        const nextProps = proposals.map((p) =>
          p.id === proposalId ? { ...p, status: 'merged' as const, updatedAt: new Date().toISOString() } : p
        );
        setProposals(nextProps);
        void mirrorToServer(nextModels, rules, nextProps);
        onToast?.(`Merged "${prop.title}" into current-state Models.`);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Proposal merge failed.');
      } finally {
        setBusyAction(null);
      }
    },
    [proposals, runsByProposalId, trustSettings, models, actorName, cloudActive, workspaceId, rules, mirrorToServer, onToast]
  );

  const createThread = useCallback(
    async (input: {
      proposalId?: string | null;
      modelKey?: string | null;
      mapId?: string | null;
      anchorLabel: string;
      body: string;
    }) => {
      const ts = new Date().toISOString();
      const thread: ArchThreadRecord = {
        id: `thr_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        proposalId: input.proposalId ?? null,
        modelKey: input.modelKey ?? null,
        mapId: input.mapId ?? null,
        anchorLabel: input.anchorLabel,
        body: input.body.trim(),
        replies: [],
        resolved: false,
        authorId: auth.currentUser?.uid || 'local_user',
        authorName: actorName,
        createdAt: ts,
        updatedAt: ts,
      };
      setThreads((prev) => [thread, ...prev]);
      try {
        if (cloudActive && workspaceId) {
          await saveArchThread(workspaceId, thread, true);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to post comment thread.');
      }
    },
    [actorName, cloudActive, workspaceId]
  );

  const replyToThread = useCallback(
    async (threadId: string, body: string) => {
      const target = threads.find((t) => t.id === threadId);
      if (!target || !body.trim()) return;
      const next: ArchThreadRecord = {
        ...target,
        replies: [
          ...target.replies,
          {
            id: `rep_${Date.now()}`,
            authorId: auth.currentUser?.uid || 'local_user',
            authorName: actorName,
            body: body.trim(),
            createdAt: new Date().toISOString(),
          },
        ],
        updatedAt: new Date().toISOString(),
      };
      setThreads((prev) => prev.map((t) => (t.id === threadId ? next : t)));
      try {
        if (cloudActive && workspaceId) {
          await saveArchThread(workspaceId, next, false);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to add reply.');
      }
    },
    [threads, actorName, cloudActive, workspaceId]
  );

  const toggleResolveThread = useCallback(
    async (threadId: string) => {
      const target = threads.find((t) => t.id === threadId);
      if (!target) return;
      const next: ArchThreadRecord = {
        ...target,
        resolved: !target.resolved,
        updatedAt: new Date().toISOString(),
      };
      setThreads((prev) => prev.map((t) => (t.id === threadId ? next : t)));
      try {
        if (cloudActive && workspaceId) {
          await saveArchThread(workspaceId, next, false);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to update thread status.');
      }
    },
    [threads, cloudActive, workspaceId]
  );

  return {
    storageMode: cloudActive ? ('firestore' as const) : ('local' as const),
    loading,
    error,
    clearError: () => setError(null),
    busyAction,
    lastSyncedAt,
    reload,

    // Data
    maps,
    models,
    historyByModelId,
    rules,
    proposals,
    runsByProposalId,
    threads,
    activeProposal,
    activeProposalRuns,
    inspectedModel,
    liveFindings,
    liveCategorySummary,
    gitWatch,
    setGitWatch,
    trustSettings,
    setTrustSettings,

    // Selection
    selectedProposalId,
    setSelectedProposalId,
    inspectedModelKey,
    setInspectedModelKey,

    // Actions
    syncFromCanvasElements,
    createModel,
    updateModel,
    bulkUpdateModels,
    loadHistoryForModel,
    loadStarterRules,
    upsertRule,
    removeRule,
    extractRulesWithAi,
    previewImport,
    commitImport,
    applyNlMapEdit,
    createProposal,
    updateProposal,
    draftProposalWithAi,
    runReviewAgent,
    recordReviewerDecision,
    mergeProposal,
    createThread,
    replyToThread,
    toggleResolveThread,
  };
}

export type SchemaGovernanceController = ReturnType<typeof useSchemaGovernanceState>;
