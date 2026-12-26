import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import type {
  ArchModelHistoryEntry,
  ArchModelRecord,
  ArchProposalRecord,
  ArchReviewRun,
  ArchRuleRecord,
  ArchThreadRecord,
} from '../types/schemaGovernance';

function safeId(raw: string, prefix = 'id'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `${prefix}_${Date.now()}`;
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string' && val.length > 0) return val;
  return new Date().toISOString();
}

function clamp(val: unknown, maxLen: number, fallback = ''): string {
  const s = typeof val === 'string' ? val : fallback;
  return s.slice(0, maxLen);
}

function normalizeModelPayload(workspaceId: string, model: ArchModelRecord): Record<string, unknown> {
  const id = safeId(model.id || `mdl_${model.key}`, 'mdl');
  const key = safeId(model.key || id, 'key').slice(0, 80);
  return {
    id,
    workspaceId,
    key,
    name: clamp(model.name || key, 120, key),
    kind: model.kind,
    systemGroup: clamp(model.systemGroup || 'Core System', 100),
    description: clamp(model.description || '', 1200),
    owner: clamp(model.owner || 'Unassigned', 100),
    capability: clamp(model.capability || '', 120),
    criticality: model.criticality,
    lifecycle: model.lifecycle,
    environment: model.environment,
    region: clamp(model.region || 'us-east-1', 64),
    vpcName: clamp(model.vpcName || 'primary-vpc', 80),
    subnetTier: model.subnetTier,
    database: clamp(model.database || '', 100),
    runtime: clamp(model.runtime || '', 100),
    slaTarget: clamp(model.slaTarget || '', 80),
    tags: (model.tags || []).slice(0, 20).map((t) => clamp(t, 40)),
    source: clamp(model.source || 'manual', 32),
    sourceRef: clamp(model.sourceRef || '', 160),
    lastSyncedAt: model.lastSyncedAt ? clamp(model.lastSyncedAt, 64) : null,
    connections: (model.connections || []).slice(0, 60),
    linkedElementIds: (model.linkedElementIds || []).slice(0, 20).map((e) => clamp(e, 120)),
    customFields: Object.fromEntries(
      Object.entries(model.customFields || {})
        .slice(0, 25)
        .map(([k, v]) => [clamp(k, 40), clamp(String(v), 200)])
    ),
    rev: Math.max(1, Math.min(100000, Math.round(model.rev || 1))),
  };
}

function normalizeHistoryPayload(
  workspaceId: string,
  entry: ArchModelHistoryEntry
): Record<string, unknown> {
  return {
    id: safeId(entry.id, 'hist'),
    workspaceId,
    modelId: safeId(entry.modelId, 'mdl'),
    modelKey: clamp(entry.modelKey, 80),
    rev: Math.max(1, Math.min(100000, Math.round(entry.rev || 1))),
    actorType: entry.actorType,
    actorName: clamp(entry.actorName || 'User', 120),
    sourceLabel: clamp(entry.sourceLabel || 'Manual edit', 160),
    summary: clamp(entry.summary || 'Updated record', 300),
    changedFields: (entry.changedFields || []).slice(0, 30),
    createdAt: serverTimestamp(),
  };
}

function normalizeRulePayload(workspaceId: string, rule: ArchRuleRecord): Record<string, unknown> {
  const id = safeId(rule.id || `rule_${rule.code.toLowerCase()}`, 'rule');
  const cleanCode = rule.code.toUpperCase().replace(/[^A-Z0-9_-]/g, '-').slice(0, 32) || 'STD-001';
  const payload: Record<string, unknown> = {
    id,
    workspaceId,
    code: cleanCode,
    title: clamp(rule.title || cleanCode, 140),
    description: clamp(rule.description || '', 800),
    category: rule.category,
    severity: rule.severity,
    checkKind: rule.checkKind,
    predicateKind: clamp(rule.predicateKind || 'custom_ai', 64),
    scopeTags: (rule.scopeTags || []).slice(0, 12).map((t) => clamp(t, 40)),
    enabled: Boolean(rule.enabled),
  };
  if (rule.predicatePattern) payload.predicatePattern = clamp(rule.predicatePattern, 200);
  if (rule.sourceDocRef) payload.sourceDocRef = clamp(rule.sourceDocRef, 200);
  return payload;
}

function normalizeProposalPayload(
  workspaceId: string,
  ownerId: string,
  proposal: ArchProposalRecord
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: safeId(proposal.id, 'prop'),
    workspaceId,
    ownerId: safeId(ownerId, 'usr'),
    title: clamp(proposal.title || 'Untitled Proposal', 160),
    summary: clamp(proposal.summary || '', 500),
    status: proposal.status,
    authorType: proposal.authorType,
    authorName: clamp(proposal.authorName || 'Architect', 120),
    baseRevision: Math.max(0, Math.min(100000, Math.round(proposal.baseRevision || 0))),
    planMarkdown: clamp(proposal.planMarkdown || '', 40000),
    appliedRuleCodes: (proposal.appliedRuleCodes || []).slice(0, 50).map((c) => clamp(c, 32)),
    bomDelta: (proposal.bomDelta || []).slice(0, 150),
    targetModels: (proposal.targetModels || []).slice(0, 150),
    requiredApprovals: Math.max(1, Math.min(10, Math.round(proposal.requiredApprovals || 1))),
    reviewerDecisions: (proposal.reviewerDecisions || []).slice(0, 30),
    latestRunVersion: proposal.latestRunVersion ? clamp(proposal.latestRunVersion, 32) : null,
  };
  if (proposal.githubPrRef) payload.githubPrRef = proposal.githubPrRef;
  return payload;
}

// ---------------------------------------------------------------------------
// Local Session Fallback Store (used strictly when user is not signed in)
// ---------------------------------------------------------------------------
const LOCAL_PREFIX = 'calque_schema_gov_v1_';

export interface LocalGovernanceBundle {
  models: ArchModelRecord[];
  historyByModelId: Record<string, ArchModelHistoryEntry[]>;
  rules: ArchRuleRecord[];
  proposals: ArchProposalRecord[];
  runsByProposalId: Record<string, ArchReviewRun[]>;
  threads: ArchThreadRecord[];
}

export function loadLocalGovernanceBundle(scopeKey: string): LocalGovernanceBundle {
  try {
    const raw = localStorage.getItem(`${LOCAL_PREFIX}${safeId(scopeKey, 'ws')}`);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalGovernanceBundle>;
      return {
        models: Array.isArray(parsed.models) ? parsed.models : [],
        historyByModelId: parsed.historyByModelId || {},
        rules: Array.isArray(parsed.rules) ? parsed.rules : [],
        proposals: Array.isArray(parsed.proposals) ? parsed.proposals : [],
        runsByProposalId: parsed.runsByProposalId || {},
        threads: Array.isArray(parsed.threads) ? parsed.threads : [],
      };
    }
  } catch {
    // Ignore corrupt local snapshot
  }
  return {
    models: [],
    historyByModelId: {},
    rules: [],
    proposals: [],
    runsByProposalId: {},
    threads: [],
  };
}

export function saveLocalGovernanceBundle(scopeKey: string, bundle: LocalGovernanceBundle): void {
  try {
    localStorage.setItem(`${LOCAL_PREFIX}${safeId(scopeKey, 'ws')}`, JSON.stringify(bundle));
  } catch {
    // Quota full in browser storage — surface caller warning if needed
  }
}

// ---------------------------------------------------------------------------
// Firestore Authenticated Operations (with structured handleFirestoreError)
// ---------------------------------------------------------------------------
export function canUseCloudGovernance(workspaceId?: string | null): boolean {
  return Boolean(workspaceId && auth.currentUser?.uid && auth.currentUser.emailVerified);
}

export async function fetchArchModels(workspaceId: string): Promise<ArchModelRecord[]> {
  if (!canUseCloudGovernance(workspaceId)) return [];
  const path = `workspaces/${workspaceId}/archModels`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(200)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        ...(data as unknown as ArchModelRecord),
        id: d.id,
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function upsertArchModelWithHistory(
  workspaceId: string,
  model: ArchModelRecord,
  historyEntry: ArchModelHistoryEntry,
  isNew: boolean
): Promise<void> {
  if (!canUseCloudGovernance(workspaceId)) return;
  const modelId = safeId(model.id || `mdl_${model.key}`, 'mdl');
  const histId = safeId(historyEntry.id, 'hist');
  const modelPath = `workspaces/${workspaceId}/archModels/${modelId}`;
  const histPath = `${modelPath}/history/${histId}`;
  try {
    const batch = writeBatch(db);
    const payload = normalizeModelPayload(workspaceId, { ...model, id: modelId });
    if (isNew) {
      batch.set(doc(db, modelPath), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(doc(db, modelPath), {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(doc(db, histPath), normalizeHistoryPayload(workspaceId, { ...historyEntry, id: histId, modelId }));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, modelPath);
  }
}

export async function batchCommitArchModels(
  workspaceId: string,
  models: ArchModelRecord[],
  existingIds: Set<string>,
  historyEntries: ArchModelHistoryEntry[]
): Promise<void> {
  if (!canUseCloudGovernance(workspaceId)) return;
  const basePath = `workspaces/${workspaceId}/archModels`;
  try {
    // Chunk safely under Firestore's 500-op batch ceiling
    const ops: Array<{ ref: ReturnType<typeof doc>; data: Record<string, unknown>; isUpdate: boolean }> = [];
    for (const m of models) {
      const id = safeId(m.id || `mdl_${m.key}`, 'mdl');
      const isUpdate = existingIds.has(id);
      const payload = normalizeModelPayload(workspaceId, { ...m, id });
      ops.push({
        ref: doc(db, `${basePath}/${id}`),
        data: isUpdate
          ? { ...payload, updatedAt: serverTimestamp() }
          : { ...payload, createdAt: serverTimestamp(), updatedAt: serverTimestamp() },
        isUpdate,
      });
    }
    for (const h of historyEntries) {
      const mId = safeId(h.modelId, 'mdl');
      const hId = safeId(h.id, 'hist');
      ops.push({
        ref: doc(db, `${basePath}/${mId}/history/${hId}`),
        data: normalizeHistoryPayload(workspaceId, { ...h, id: hId, modelId: mId }),
        isUpdate: false,
      });
    }
    for (let i = 0; i < ops.length; i += 400) {
      const batch = writeBatch(db);
      for (const op of ops.slice(i, i + 400)) {
        if (op.isUpdate) batch.update(op.ref, op.data);
        else batch.set(op.ref, op.data);
      }
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, basePath);
  }
}

export async function fetchArchModelHistory(
  workspaceId: string,
  modelId: string
): Promise<ArchModelHistoryEntry[]> {
  if (!canUseCloudGovernance(workspaceId)) return [];
  const path = `workspaces/${workspaceId}/archModels/${safeId(modelId)}/history`;
  try {
    const snap = await getDocs(
      query(collection(db, path), orderBy('createdAt', 'desc'), limit(30))
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        ...(data as unknown as ArchModelHistoryEntry),
        id: d.id,
        timestamp: toIsoString(data.createdAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchArchRules(workspaceId: string): Promise<ArchRuleRecord[]> {
  if (!canUseCloudGovernance(workspaceId)) return [];
  const path = `workspaces/${workspaceId}/archRules`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        ...(data as unknown as ArchRuleRecord),
        id: d.id,
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveArchRule(
  workspaceId: string,
  rule: ArchRuleRecord,
  isNew: boolean
): Promise<void> {
  if (!canUseCloudGovernance(workspaceId)) return;
  const id = safeId(rule.id || `rule_${rule.code.toLowerCase()}`, 'rule');
  const path = `workspaces/${workspaceId}/archRules/${id}`;
  try {
    const payload = normalizeRulePayload(workspaceId, { ...rule, id });
    if (isNew) {
      await setDoc(doc(db, path), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, path), {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteArchRule(workspaceId: string, ruleId: string): Promise<void> {
  if (!canUseCloudGovernance(workspaceId)) return;
  const path = `workspaces/${workspaceId}/archRules/${safeId(ruleId)}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchArchProposals(workspaceId: string): Promise<ArchProposalRecord[]> {
  if (!canUseCloudGovernance(workspaceId)) return [];
  const path = `workspaces/${workspaceId}/archProposals`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(60)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        ...(data as unknown as ArchProposalRecord),
        id: d.id,
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveArchProposal(
  workspaceId: string,
  proposal: ArchProposalRecord,
  isNew: boolean
): Promise<void> {
  if (!canUseCloudGovernance(workspaceId)) return;
  const ownerId = auth.currentUser?.uid || 'unknown';
  const id = safeId(proposal.id, 'prop');
  const path = `workspaces/${workspaceId}/archProposals/${id}`;
  try {
    const payload = normalizeProposalPayload(workspaceId, ownerId, { ...proposal, id });
    if (isNew) {
      await setDoc(doc(db, path), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, path), {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function appendArchReviewRun(
  workspaceId: string,
  proposalId: string,
  run: ArchReviewRun
): Promise<void> {
  if (!canUseCloudGovernance(workspaceId)) return;
  const pId = safeId(proposalId, 'prop');
  const rId = safeId(run.id, 'run');
  const path = `workspaces/${workspaceId}/archProposals/${pId}/runs/${rId}`;
  try {
    await setDoc(doc(db, path), {
      id: rId,
      workspaceId,
      proposalId: pId,
      versionLabel: clamp(run.versionLabel, 32),
      commitRef: clamp(run.commitRef, 64),
      engineSummary: clamp(run.engineSummary, 400),
      findings: (run.findings || []).slice(0, 100),
      categorySummary: (run.categorySummary || []).slice(0, 12),
      mustFixCount: Math.max(0, run.mustFixCount),
      optionalCount: Math.max(0, run.optionalCount),
      authorName: clamp(run.authorName || 'Review Agent', 120),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchArchReviewRuns(
  workspaceId: string,
  proposalId: string
): Promise<ArchReviewRun[]> {
  if (!canUseCloudGovernance(workspaceId)) return [];
  const path = `workspaces/${workspaceId}/archProposals/${safeId(proposalId)}/runs`;
  try {
    const snap = await getDocs(
      query(collection(db, path), orderBy('createdAt', 'desc'), limit(20))
    );
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        ...(data as unknown as ArchReviewRun),
        id: d.id,
        createdAt: toIsoString(data.createdAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export function subscribeArchThreads(
  workspaceId: string,
  onThreads: (threads: ArchThreadRecord[]) => void
): Unsubscribe {
  if (!canUseCloudGovernance(workspaceId)) return () => {};
  const path = `workspaces/${workspaceId}/archThreads`;
  const q = query(collection(db, path), orderBy('updatedAt', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      onThreads(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            ...(data as unknown as ArchThreadRecord),
            id: d.id,
            createdAt: toIsoString(data.createdAt),
            updatedAt: toIsoString(data.updatedAt),
          };
        })
      );
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  );
}

export async function saveArchThread(
  workspaceId: string,
  thread: ArchThreadRecord,
  isNew: boolean
): Promise<void> {
  if (!canUseCloudGovernance(workspaceId)) return;
  const authorId = auth.currentUser?.uid || thread.authorId || 'user';
  const id = safeId(thread.id, 'thr');
  const path = `workspaces/${workspaceId}/archThreads/${id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, path), {
        id,
        workspaceId,
        authorId: safeId(authorId, 'usr'),
        authorName: clamp(thread.authorName || 'Architect', 120),
        proposalId: thread.proposalId ? clamp(thread.proposalId, 128) : null,
        modelKey: thread.modelKey ? clamp(thread.modelKey, 80) : null,
        mapId: thread.mapId ? clamp(thread.mapId, 128) : null,
        anchorLabel: clamp(thread.anchorLabel || 'general', 120),
        body: clamp(thread.body || '', 1500),
        replies: (thread.replies || []).slice(0, 50),
        resolved: Boolean(thread.resolved),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, path), {
        replies: (thread.replies || []).slice(0, 50),
        resolved: Boolean(thread.resolved),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}
