import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  Bot,
  ChevronDown,
  ChevronRight,
  Cloud,
  Code2,
  Copy,
  Database,
  FilePlus2,
  FileText,
  Folder,
  FolderInput,
  FolderPlus,
  HelpCircle,
  Layers,
  LayoutGrid,
  Link2,
  Map as MapIcon,
  Menu,
  MessageSquarePlus,
  Moon,
  MoreHorizontal,
  Palette,
  PenTool,
  Plus,
  Search,
  Send,
  Settings,
  Shapes,
  Share2,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  UserPlus,
  Wand2,
  X,
} from 'lucide-react';
import type {
  WorkspaceRouterContext,
  WorkspaceSharedActions,
  WorkspaceSharedData,
} from './workspacePageTypes';
import type { ArchitectWorkspaceView, SceneDocument } from '../../types/excalidraw';
import { StudioSymbol } from '../icons/StudioSymbol';
import { SUB_APP_DEFINITIONS, resolveSceneSubApp } from '../../utils/subAppEngine';
import { authorizedFetch } from '../../services/clientAuth';
import {
  enforceBriefWordLimit,
  type AiPresetRecord,
  type CustomStyleRecord,
} from '../../utils/eraserAiPlatformEngine';
import { SchemaGovernanceWorkspace } from '../architect/governance/SchemaGovernanceWorkspace';
import { SchemaShortcutsModal } from '../architect/eraser/SchemaShortcutsModal';
import {
  SchemaSettingsModal,
  type SchemaSettingsTabId,
} from '../architect/eraser/SchemaSettingsModal';
import { SchemaAgentDrawer } from '../architect/eraser/SchemaAgentDrawer';
import {
  SchemaDataSourceImporter,
  type DataSourceImportFormat,
} from '../architect/eraser/SchemaDataSourceImporter';
import { compileArchitectDslToElements } from '../../utils/architectDslEngine';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  emitCalqueToast,
} from '../ui';

type SchemaTab =
  | 'files'
  | 'models'
  | 'presets'
  | 'styles'
  | 'eraserbot'
  | 'mcp'
  | 'datasources'
  | 'governance';

type FileFilter = 'all' | 'recents' | 'private' | 'mine' | 'archived';

interface SchemaDedicatedAppProps {
  router: WorkspaceRouterContext;
  data: WorkspaceSharedData;
  actions: WorkspaceSharedActions;
}

interface BotMonitor {
  id: string;
  name: string;
  repo: string;
  prompt: string;
  saveToGit: boolean;
  updatedAt: string;
}

interface SchemaWebhookRun {
  id: string;
  deliveryId?: string;
  repo: string;
  event: string;
  prNumber?: number;
  changedFilesCount: number;
  matchedMonitors?: number;
  matchedCount?: number;
  commentPosted: boolean;
  status?: string;
  timestamp?: string;
  createdAt?: string;
}

interface SchemaBackendStatus {
  storageEngine?: string;
  storageReady?: boolean;
  monitorsCount?: number;
  tokensCount?: number;
  webhookRunsCount?: number;
  githubWebhookSecretConfigured?: boolean;
  githubAppTokenConfigured?: boolean;
}

interface ServerSchemaChat {
  id: string;
  title: string;
  sceneId?: string;
  messages: Array<{ role: 'user' | 'assistant'; text: string; createdAt: string }>;
  updatedAt: string;
}

const MCP_CLIENTS: Array<{ id: string; label: string; snippet: string }> = [
  {
    id: 'claude-code',
    label: 'Claude Code',
    snippet: 'claude mcp add --transport http calque-schema https://your-host/api/mcp',
  },
  {
    id: 'cursor',
    label: 'Cursor',
    snippet: JSON.stringify(
      { mcpServers: { 'calque-schema': { url: 'https://your-host/api/mcp' } } },
      null,
      2
    ),
  },
  {
    id: 'vscode',
    label: 'VS Code',
    snippet: JSON.stringify(
      { servers: { 'calque-schema': { type: 'http', url: 'https://your-host/api/mcp' } } },
      null,
      2
    ),
  },
  {
    id: 'chatgpt',
    label: 'ChatGPT',
    snippet: 'Connect MCP Endpoint → https://your-host/api/mcp (OAuth 2.0)',
  },
  {
    id: 'gemini',
    label: 'Gemini CLI',
    snippet: 'gemini mcp add calque-schema https://your-host/api/mcp --transport http',
  },
  {
    id: 'copilot',
    label: 'GitHub Copilot',
    snippet: 'gh extension install modelcontextprotocol/copilot && gh mcp add calque-schema',
  },
];

const DATA_SOURCE_GROUPS: Array<{
  title: string;
  items: Array<{ name: string; desc: string }>;
}> = [
  {
    title: 'Cloud & Infrastructure',
    items: [
      { name: 'AWS', desc: 'EC2, VPC, RDS, Lambda, S3 & IAM topology' },
      { name: 'Azure', desc: 'VNets, AKS, SQL & App Services' },
      { name: 'Google Cloud', desc: 'Projects, GKE, Cloud Run & BigQuery' },
      { name: 'VMware', desc: 'vSphere clusters & virtual networks' },
      { name: 'Cisco', desc: 'Network switches, firewalls & routing' },
    ],
  },
  {
    title: 'IT Inventory & Enterprise Architecture',
    items: [
      { name: 'ServiceNow', desc: 'CMDB configuration items & relations' },
      { name: 'LeanIX', desc: 'Fact sheets & application portfolios' },
      { name: 'Ardoq', desc: 'Component graphs & dependencies' },
      { name: 'Bizzdesign', desc: 'ArchiMate models & capabilities' },
      { name: 'OrbusInfinity', desc: 'Repository imports & viewpoints' },
      { name: 'ADOIT', desc: 'Enterprise architecture catalogs' },
    ],
  },
  {
    title: 'Data & Automation',
    items: [
      { name: 'Databricks', desc: 'Unity Catalog lineage & pipelines' },
    ],
  },
  {
    title: 'Structured Files & IaC',
    items: [
      { name: 'CSV, JSON, YAML, XML or Excel', desc: 'Bulk import models & relationships' },
      { name: 'SQL DDL', desc: 'Parse CREATE TABLE schemas into models' },
      { name: 'Prisma Schema', desc: 'Import model blocks & relations' },
      { name: 'Terraform (.tf)', desc: 'Import cloud resources & dependencies' },
      { name: 'OpenAPI 3.0', desc: 'Import REST endpoints & services' },
    ],
  },
];

function SchemaLogoMark() {
  return (
    <span className="inline-flex items-center gap-[3px] shrink-0" aria-hidden="true">
      <span
        className="w-[10px] h-[11px] rounded-[1px] inline-block"
        style={{
          backgroundColor: 'var(--accent-red)',
          transform: 'skewX(-18deg)',
        }}
      />
      <span
        className="w-[10px] h-[11px] rounded-[1px] inline-block"
        style={{
          backgroundColor: 'var(--accent-cyan)',
          transform: 'skewX(-18deg)',
        }}
      />
    </span>
  );
}

function formatRelative(value?: string): string {
  if (!value) return '—';
  const ts = Date.parse(value);
  if (Number.isNaN(ts)) return value;
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} min ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

const VALID_SCHEMA_TABS: readonly SchemaTab[] = [
  'files',
  'models',
  'presets',
  'styles',
  'eraserbot',
  'mcp',
  'datasources',
  'governance',
];

function resolveInitialTab(resourceId?: string): SchemaTab {
  if (resourceId && (VALID_SCHEMA_TABS as readonly string[]).includes(resourceId)) {
    return resourceId as SchemaTab;
  }
  return 'files';
}

export function SchemaDedicatedApp({
  router,
  data,
  actions,
}: SchemaDedicatedAppProps) {
  const [activeTab, setActiveTabState] = useState<SchemaTab>(() =>
    resolveInitialTab(router.activeResourceId)
  );
  const setActiveTab = useCallback(
    (next: SchemaTab) => {
      setActiveTabState(next);
      router.navigate('app-schema', { resourceId: next, replace: false });
    },
    [router]
  );

  useEffect(() => {
    const synced = resolveInitialTab(router.activeResourceId);
    setActiveTabState(synced);
  }, [router.activeResourceId]);
  const [fileFilter, setFileFilter] = useState<FileFilter>('all');
  const [fileScope, setFileScope] = useState<'schema' | 'all'>('schema');
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SceneDocument | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileRailOpen, setMobileRailOpen] = useState(false);
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [folderDraft, setFolderDraft] = useState('');
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SchemaSettingsTabId>('members');
  const [agentOpen, setAgentOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [govView, setGovView] = useState<ArchitectWorkspaceView>('maps');
  const searchRef = useRef<HTMLInputElement>(null);

  // Rename / Move dialogs matching Eraser row `...` menu
  const [renameTarget, setRenameTarget] = useState<SceneDocument | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [moveTarget, setMoveTarget] = useState<SceneDocument | null>(null);
  const [moveFolderId, setMoveFolderId] = useState('');
  const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null);
  const [folderRenameDraft, setFolderRenameDraft] = useState('');

  const openSettings = (nextTab: SchemaSettingsTabId) => {
    setSettingsTab(nextTab);
    setSettingsOpen(true);
    setMobileRailOpen(false);
  };

  // AI Presets state (seeded from workspace presets + live `/api/presets` sync)
  const [presetSubTab, setPresetSubTab] = useState<'rules' | 'references' | 'templates'>('rules');
  const [presets, setPresets] = useState<AiPresetRecord[]>(() => data.presets || []);
  const [newRuleText, setNewRuleText] = useState('');
  const [addingRule, setAddingRule] = useState(false);
  const [ruleBusy, setRuleBusy] = useState(false);

  // Custom Styles state
  const [selectedStyleId, setSelectedStyleId] = useState<string>(
    () => data.activeStyleId || data.styles[0]?.id || ''
  );
  const [draftBrief, setDraftBrief] = useState<string | null>(null);

  // Eraserbot (Schema Bot) monitors + status + runs log backed by SQLite `/api/schema/*`
  const [monitors, setMonitors] = useState<BotMonitor[]>([]);
  const [monitorsLoading, setMonitorsLoading] = useState(false);
  const [monitorsError, setMonitorsError] = useState<string | null>(null);
  const [backendStatus, setBackendStatus] = useState<SchemaBackendStatus | null>(null);
  const [webhookRuns, setWebhookRuns] = useState<SchemaWebhookRun[]>([]);
  const [dryRunRepo, setDryRunRepo] = useState('org/platform-infra');
  const [dryRunPaths, setDryRunPaths] = useState('infra/main.tf\nprisma/schema.prisma\nserver/routes/api.ts');
  const [dryRunLoading, setDryRunLoading] = useState(false);
  const [dryRunResult, setDryRunResult] = useState<Array<{ id: string; name: string; repo: string; matchedPaths?: string[] }> | null>(null);

  // Persistent SQLite chat threads (`CHATS` sidebar section)
  const [serverChats, setServerChats] = useState<ServerSchemaChat[]>([]);
  const [chatsError, setChatsError] = useState<string | null>(null);

  const loadServerChats = useCallback(async () => {
    setChatsError(null);
    try {
      const res = await authorizedFetch('/api/schema/chats');
      if (!res.ok) return;
      const json = (await res.json()) as { chats?: ServerSchemaChat[] };
      if (Array.isArray(json.chats)) setServerChats(json.chats);
    } catch {
      setChatsError('Offline');
    }
  }, []);

  const handleDeleteServerChat = async (id: string) => {
    const prev = serverChats;
    setServerChats((list) => list.filter((c) => c.id !== id));
    try {
      const res = await authorizedFetch(`/api/schema/chats/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (!res.ok) setServerChats(prev);
    } catch {
      setServerChats(prev);
    }
  };

  useEffect(() => {
    void loadServerChats();
  }, [loadServerChats]);

  const loadMonitors = useCallback(async () => {
    setMonitorsLoading(true);
    setMonitorsError(null);
    try {
      const [monRes, statusRes, runsRes] = await Promise.all([
        authorizedFetch('/api/schema/monitors'),
        authorizedFetch('/api/schema/status'),
        authorizedFetch('/api/schema/monitors/runs'),
      ]);
      if (!monRes.ok) {
        setMonitorsError(`Unable to load monitors (HTTP ${monRes.status}).`);
      } else {
        const json = await monRes.json();
        if (Array.isArray(json?.monitors)) setMonitors(json.monitors);
      }
      if (statusRes.ok) {
        const sJson = (await statusRes.json()) as SchemaBackendStatus;
        setBackendStatus(sJson);
      }
      if (runsRes.ok) {
        const rJson = (await runsRes.json()) as { runs?: SchemaWebhookRun[] };
        if (Array.isArray(rJson.runs)) setWebhookRuns(rJson.runs);
      }
    } catch {
      setMonitorsError('Unable to reach Schema backend right now.');
    } finally {
      setMonitorsLoading(false);
    }
  }, []);

  const handleDryRunTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (dryRunLoading) return;
    setDryRunLoading(true);
    setDryRunResult(null);
    try {
      const paths = dryRunPaths
        .split(/\r?\n|,/)
        .map((p) => p.trim())
        .filter(Boolean);
      const res = await authorizedFetch('/api/schema/monitors/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ repo: dryRunRepo.trim(), changedFiles: paths }),
      });
      if (!res.ok) {
        emitCalqueToast({ title: 'Dry-run test failed', tone: 'info' });
        return;
      }
      const json = (await res.json()) as {
        matched?: Array<{ id: string; name: string; repo: string; matchedPaths?: string[] }>;
        matches?: Array<{ id: string; name: string; repo: string; matchedPaths?: string[] }>;
      };
      setDryRunResult(json.matched || json.matches || []);
    } catch {
      emitCalqueToast({ title: 'Network error during dry-run', tone: 'info' });
    } finally {
      setDryRunLoading(false);
    }
  };
  useEffect(() => {
    if (activeTab === 'eraserbot') void loadMonitors();
  }, [activeTab, loadMonitors]);
  const [creatingMonitor, setCreatingMonitor] = useState(false);
  const [monitorName, setMonitorName] = useState('');
  const [monitorRepo, setMonitorRepo] = useState('');
  const [monitorPrompt, setMonitorPrompt] = useState('');
  const [monitorSaveToGit, setMonitorSaveToGit] = useState(false);

  // Live compiled DSL preview for Eraserbot New Monitor builder
  const monitorPreview = useMemo(() => {
    const promptText = monitorPrompt.trim().toLowerCase();
    const title = monitorName.trim() || 'Production Architecture';
    const dslLines = ['direction right'];
    if (promptText.includes('kafka') || promptText.includes('queue') || promptText.includes('event')) {
      dslLines.push('Ingress [icon: globe] > API [icon: server] > Queue [icon: kafka] > Worker [icon: cpu] > DB [icon: database]');
    } else if (promptText.includes('auth') || promptText.includes('oauth') || promptText.includes('jwt')) {
      dslLines.push('Client [icon: monitor] > Gateway [icon: shield] > Auth [icon: lock] > UsersDB [icon: database]');
    } else {
      dslLines.push(`Edge [icon: globe] > API [icon: server] > Cache [icon: zap]`);
      dslLines.push('API > PrimaryDB [icon: database]');
    }
    const compiled = compileArchitectDslToElements(dslLines.join('\n'), {
      manualOverrides: {},
    });
    const shapes = compiled.elements.filter((e) => e.type !== 'arrow' && e.type !== 'line' && e.type !== 'frame');
    const arrows = compiled.elements.filter((e) => e.type === 'arrow' || e.type === 'line');
    if (shapes.length === 0) return { title, nodes: [], edges: [], viewBox: '0 0 360 180' };
    const minX = Math.min(...shapes.map((s) => s.x)) - 28;
    const minY = Math.min(...shapes.map((s) => s.y)) - 34;
    const maxX = Math.max(...shapes.map((s) => s.x + s.width)) + 28;
    const maxY = Math.max(...shapes.map((s) => s.y + s.height)) + 28;
    return {
      title,
      nodes: shapes,
      edges: arrows,
      viewBox: `${Math.round(minX)} ${Math.round(minY)} ${Math.max(240, Math.round(maxX - minX))} ${Math.max(140, Math.round(maxY - minY))}`,
    };
  }, [monitorName, monitorPrompt]);

  // In-app structured Data Source Importer state
  const [importerState, setImporterState] = useState<{
    open: boolean;
    format: DataSourceImportFormat;
    sourceName?: string;
  }>({ open: false, format: 'csv' });

  // MCP selector
  const [mcpClientId, setMcpClientId] = useState('claude-code');

  const loadPresets = useCallback(async () => {
    try {
      const res = await authorizedFetch('/api/presets');
      if (!res.ok) return;
      const json = await res.json();
      if (Array.isArray(json?.presets)) setPresets(json.presets);
    } catch {
      // keep local state if offline
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'presets') void loadPresets();
  }, [activeTab, loadPresets]);

  // Global Eraser keyboard shortcuts inside Schema app
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key === '/') {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
        return;
      }
      if (e.key === 'Escape') {
        if (shortcutsOpen) setShortcutsOpen(false);
        else if (agentOpen) setAgentOpen(false);
        else if (moreOpen) setMoreOpen(false);
        return;
      }
      if (inInput || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === 'a') setActiveTab('files');
      else if (k === 'm') setActiveTab('models');
      else if (k === 't') setActiveTab('presets');
      else if (k === 's') setActiveTab('styles');
      else if (k === 'c') setActiveTab('mcp');
      else if (k === 'b') setActiveTab('eraserbot');
      else if (k === '?') setShortcutsOpen(true);
      else if (k === '/') {
        e.preventDefault();
        setActiveTab('files');
        setTimeout(() => searchRef.current?.focus(), 20);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [agentOpen, moreOpen, shortcutsOpen]);

  const activePreset = presets[0] || null;

  const selectedStyle: CustomStyleRecord | null = useMemo(
    () => data.styles.find((s) => s.id === selectedStyleId) || data.styles[0] || null,
    [data.styles, selectedStyleId]
  );

  const folderNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const f of data.folders) map.set(f.id, f.name);
    return map;
  }, [data.folders]);

  const schemaOnlyCount = useMemo(
    () =>
      data.scenes.filter(
        (s) => !s.isTrashed && !s.isArchived && resolveSceneSubApp(s) === 'architect'
      ).length,
    [data.scenes]
  );

  const schemaScenes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.scenes
      .filter((s) => {
        if (s.isTrashed) return false;
        if (fileScope === 'schema' && resolveSceneSubApp(s) !== 'architect') return false;
        if (fileFilter === 'archived') {
          if (!s.isArchived) return false;
        } else if (s.isArchived) {
          return false;
        }
        if (selectedFolderId && s.folderId !== selectedFolderId) return false;
        if (fileFilter === 'private' && s.shareMode && s.shareMode !== 'private') return false;
        if (q) {
          const hay = `${s.title} ${s.author} ${folderNameById.get(s.folderId) || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => Date.parse(b.updatedAt || '') - Date.parse(a.updatedAt || ''));
  }, [data.scenes, fileFilter, fileScope, folderNameById, searchQuery, selectedFolderId]);

  const totalActiveFiles = useMemo(
    () => data.scenes.filter((s) => !s.isTrashed && !s.isArchived).length,
    [data.scenes]
  );

  const handleAddRule = async () => {
    const stmt = newRuleText.trim();
    if (!stmt) return;
    setRuleBusy(true);
    try {
      const res = !activePreset
        ? await authorizedFetch('/api/presets', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name: 'My AI Preset',
              isDefault: true,
              rules: [{ statement: stmt }],
            }),
          })
        : await authorizedFetch(`/api/presets/${activePreset.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              rules: [...activePreset.rules, { statement: stmt }],
            }),
          });
      if (res.ok) {
        await loadPresets();
        setNewRuleText('');
        emitCalqueToast({ title: 'Rule saved to AI Preset', tone: 'success' });
      }
    } catch {
      emitCalqueToast({ title: 'Could not save rule offline', tone: 'info' });
    } finally {
      setRuleBusy(false);
    }
  };

  const handleRemoveRule = async (ruleId: string) => {
    if (!activePreset) return;
    try {
      const res = await authorizedFetch(`/api/presets/${activePreset.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rules: activePreset.rules.filter((r) => r.id !== ruleId),
        }),
      });
      if (res.ok) await loadPresets();
    } catch {
      // ignore offline
    }
  };

  const handleCreateFolderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = folderDraft.trim();
    if (!name) return;
    actions.onCreateFolder(name, null);
    setFolderDraft('');
    setCreatingFolder(false);
    emitCalqueToast({ title: `Folder "${name}" created`, tone: 'success' });
  };

  const handleCreateMonitorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = monitorName.trim() || 'Architecture Monitor';
    const repo = monitorRepo.trim() || 'org/platform-infra';
    const prompt = monitorPrompt.trim() || 'Map production VPC, ingress, API services, and primary databases.';
    try {
      const res = await authorizedFetch('/api/schema/monitors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, repo, prompt, saveToGit: monitorSaveToGit }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.monitor) setMonitors((prev) => [json.monitor, ...prev]);
        setMonitorName('');
        setMonitorRepo('');
        setMonitorPrompt('');
        setCreatingMonitor(false);
        emitCalqueToast({ title: `Created monitor "${name}"`, tone: 'success' });
        return;
      }
    } catch {
      // fallback message below
    }
    emitCalqueToast({ title: 'Could not reach monitor API', tone: 'info' });
  };

  const handleDeleteMonitor = async (id: string) => {
    try {
      const res = await authorizedFetch(`/api/schema/monitors/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setMonitors((prev) => prev.filter((x) => x.id !== id));
        emitCalqueToast({ title: 'Monitor removed', tone: 'info' });
      }
    } catch {
      // ignore offline
    }
  };

  const openFileInSchema = (scene: SceneDocument, mode: 'split' | 'document' | 'canvas' = 'split') => {
    actions.onOpenFile(scene.id, mode);
  };

  // Contextual bottom primary blue button matching Eraser
  const bottomCta = useMemo(() => {
    if (activeTab === 'models') {
      return { label: 'New Model', shortcut: '', onClick: () => setActiveTab('governance') };
    }
    if (activeTab === 'presets') {
      const label =
        presetSubTab === 'rules'
          ? 'New Rule'
          : presetSubTab === 'references'
            ? 'New Reference'
            : 'New Template';
      return {
        label,
        shortcut: '',
        onClick: () => {
          setActiveTab('presets');
          if (presetSubTab === 'rules') setAddingRule(true);
        },
      };
    }
    if (activeTab === 'styles') {
      return {
        label: 'New Style',
        shortcut: '',
        onClick: () => router.navigate('app-styles'),
      };
    }
    if (activeTab === 'eraserbot') {
      return {
        label: 'New Monitor',
        shortcut: '',
        onClick: () => setCreatingMonitor(true),
      };
    }
    return {
      label: 'New File',
      shortcut: 'Alt N',
      onClick: () => actions.onCreateDiagramFile({ appType: 'architect' }),
    };
  }, [actions, activeTab, presetSubTab, router]);

  const activeMcpRaw = MCP_CLIENTS.find((c) => c.id === mcpClientId) || MCP_CLIENTS[0];
  const liveMcpEndpoint =
    typeof window !== 'undefined' ? `${window.location.origin}/api/mcp` : 'https://your-host/api/mcp';
  const activeMcp = {
    ...activeMcpRaw,
    snippet: activeMcpRaw.snippet.split('https://your-host/api/mcp').join(liveMcpEndpoint),
  };

  const renderSidebar = () => (
    <div className="h-full flex flex-col bg-[var(--bg-surface)] text-[var(--text-primary)] select-none">
      {/* Exact Eraser Team Switcher Header */}
      <div className="px-4 pt-4 pb-3 flex items-center justify-between gap-2 shrink-0">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              data-testid="schema-team-switcher"
              className="flex items-center gap-2.5 min-w-0 px-1.5 py-1.5 rounded-[8px] hover:bg-[var(--bg-subtle)] cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-blue)]"
            >
              <SchemaLogoMark />
              <span className="text-[14px] font-semibold tracking-[-0.015em] text-[var(--text-primary)] truncate">
                {data.user?.displayName ? `${data.user.displayName.split(' ')[0]}'s Schema` : 'Calque Schema'}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56">
            <DropdownMenuItem onSelect={() => router.navigate('app-home')}>
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Calque HQ</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => setActiveTab('governance')}>
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Architecture Governance</span>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={actions.onToggleTheme} className="justify-between">
              <span className="inline-flex items-center gap-2">
                {data.theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                <span>{data.theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
              </span>
              <kbd className="font-mono text-[12px] text-[var(--text-subtle)]">⇧Alt D</kbd>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => openSettings('team')} className="justify-between">
              <span className="inline-flex items-center gap-2">
                <Settings className="w-3.5 h-3.5" />
                <span>Settings</span>
              </span>
              <kbd className="font-mono text-[12px] text-[var(--text-subtle)]">⇧Alt S</kbd>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <button
          type="button"
          onClick={() => setMobileRailOpen(false)}
          aria-label="Close Schema sidebar"
          className="lg:hidden p-1.5 rounded-[6px] hover:bg-[var(--bg-subtle)] text-[var(--text-muted)] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Rail Nav */}
      <div className="flex-1 overflow-y-auto velum-thin-scroll px-3 space-y-5">
        {/* Exact 4 Eraser Primary Items */}
        <nav aria-label="Schema workspace navigation" className="space-y-0.5">
          {(
            [
              { id: 'files', label: 'Files', keycap: 'A', icon: LayoutGrid },
              { id: 'models', label: 'Models', keycap: 'M', icon: Database },
              { id: 'presets', label: 'AI Presets', keycap: 'T', icon: Sparkles },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`schema-nav-${item.id}`}
                onClick={() => {
                  setActiveTab(item.id);
                  setSelectedFolderId(null);
                  setMobileRailOpen(false);
                }}
                className={`w-full h-8 px-2.5 rounded-[7px] flex items-center justify-between text-[13px] cursor-pointer transition-colors ${
                  active
                    ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)] font-semibold'
                    : 'text-[var(--text-variant)] hover:bg-[var(--bg-subtle)]/70 font-medium'
                }`}
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 text-[var(--text-variant)] shrink-0" strokeWidth={1.7} aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </span>
                <span className="font-mono text-[10.5px] text-[var(--text-subtle)]">
                  {item.keycap}
                </span>
              </button>
            );
          })}

          {/* Exact Eraser `More ›` Popover Menu */}
          <DropdownMenu open={moreOpen} onOpenChange={setMoreOpen}>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                data-testid="schema-nav-more"
                className={`w-full h-8 px-2.5 rounded-[7px] flex items-center justify-between text-[13px] cursor-pointer transition-colors ${
                  ['styles', 'mcp', 'datasources', 'eraserbot', 'governance'].includes(activeTab)
                    ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)] font-semibold'
                    : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]/70 hover:text-[var(--text-primary)] font-medium'
                }`}
              >
                <span className="pl-[26px]">More</span>
                <ChevronRight className="w-3.5 h-3.5 text-[var(--text-subtle)]" aria-hidden="true" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="right" align="start" className="w-56">
              <DropdownMenuItem onSelect={() => { setActiveTab('styles'); setMobileRailOpen(false); }} className="justify-between">
                <span className="inline-flex items-center gap-2"><Palette className="w-3.5 h-3.5" />Custom Styles</span>
                <kbd className="font-mono text-[12px] text-[var(--text-subtle)]">S</kbd>
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => { setActiveTab('mcp'); setMobileRailOpen(false); }} className="justify-between">
                <span className="inline-flex items-center gap-2"><Code2 className="w-3.5 h-3.5" />MCP</span>
                <kbd className="font-mono text-[12px] text-[var(--text-subtle)]">C</kbd>
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => { setActiveTab('datasources'); setMobileRailOpen(false); }}>
                <Cloud className="w-3.5 h-3.5" />
                <span>Data Sources</span>
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => { setActiveTab('eraserbot'); setMobileRailOpen(false); }} className="justify-between">
                <span className="inline-flex items-center gap-2">
                  <Bot className="w-3.5 h-3.5" />
                  <span>Eraserbot</span>
                  <span className="px-1.5 py-0.5 rounded-[4px] bg-[var(--accent-blue)] text-white text-[12px] font-bold leading-none">
                    BETA
                  </span>
                </span>
                <kbd className="font-mono text-[12px] text-[var(--text-subtle)]">B</kbd>
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => { setActiveTab('governance'); setMobileRailOpen(false); }}>
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Governance Pillars</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => openSettings('team')} className="justify-between">
                <span className="inline-flex items-center gap-2"><Settings className="w-3.5 h-3.5" />Settings</span>
                <kbd className="font-mono text-[12px] text-[var(--text-subtle)]">⇧Alt S</kbd>
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => router.navigate('app-home')}>
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>All Calque Apps</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </nav>

        {/* Exact `TEAM FOLDERS` Section */}
        <div className="space-y-1">
          <div className="px-2.5 flex items-center justify-between">
            <span className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--text-subtle)]">
              Team Folders
            </span>
            <button
              type="button"
              aria-label="Create folder"
              onClick={() => setCreatingFolder((v) => !v)}
              className="p-1 rounded-[5px] text-[var(--text-subtle)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <FolderPlus className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {creatingFolder && (
            <form onSubmit={handleCreateFolderSubmit} className="px-2 flex items-center gap-1.5">
              <input
                type="text"
                autoFocus
                aria-label="Folder name"
                value={folderDraft}
                onChange={(e) => setFolderDraft(e.target.value)}
                placeholder="Folder name…"
                className="flex-1 min-w-0 h-7 px-2 rounded-[5px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[12px] focus:outline-none focus:border-[var(--accent-blue)]"
              />
              <button
                type="submit"
                className="h-7 px-2 rounded-[5px] bg-[var(--accent-blue)] text-white text-[12px] font-medium cursor-pointer"
              >
                Add
              </button>
            </form>
          )}

          <div className="space-y-0.5">
            {data.folders
              .filter((f) => !f.parentId)
              .map((folder) => {
                const selected = activeTab === 'files' && selectedFolderId === folder.id;
                return (
                  <button
                    key={folder.id}
                    type="button"
                    onClick={() => {
                      setActiveTab('files');
                      setSelectedFolderId(selected ? null : folder.id);
                      setMobileRailOpen(false);
                    }}
                    className={`w-full h-7 px-2.5 rounded-[6px] flex items-center gap-2 text-[12.5px] cursor-pointer transition-colors ${
                      selected
                        ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)] font-medium'
                        : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]/70 hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Folder className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{folder.name}</span>
                  </button>
                );
              })}
          </div>
        </div>

        {/* Exact `CHATS` Section */}
        <div className="space-y-1">
          <div className="px-2.5 flex items-center justify-between">
            <span className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--text-subtle)]">
              Chats
            </span>
            <button
              type="button"
              aria-label="New AI chat"
              onClick={() => setAgentOpen(true)}
              className="p-1 rounded-[5px] text-[var(--text-subtle)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <MessageSquarePlus className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="space-y-0.5">
            {serverChats.length > 0 ? (
              serverChats.slice(0, 5).map((c) => (
                <div key={c.id} className="group flex items-center gap-1 rounded-[6px] hover:bg-[var(--bg-subtle)]/70">
                  <button
                    type="button"
                    onClick={() => {
                      const existing = data.aiSessions.find((s) => s.id === c.id);
                      if (!existing) {
                        actions.onUpdateAiSessions([
                          {
                            id: c.id,
                            title: c.title,
                            workflow: 'architect-system',
                            contextRefs: [],
                            preferredProvider: 'gemini',
                            messages: c.messages.map((m, idx) => ({
                              id: `${c.id}_${idx}`,
                              role: m.role,
                              content: m.text,
                              createdAt: m.createdAt,
                            })),
                            createdAt: c.updatedAt,
                            updatedAt: c.updatedAt,
                          },
                          ...data.aiSessions,
                        ]);
                      }
                      setAgentOpen(true);
                    }}
                    className="flex-1 min-w-0 h-7 px-2.5 flex items-center gap-2 text-[12px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer text-left"
                  >
                    <Wand2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span className="truncate">{c.title || 'New chat'}</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete chat ${c.title || 'chat'}`}
                    onClick={() => void handleDeleteServerChat(c.id)}
                    className="opacity-0 group-hover:opacity-100 focus:opacity-100 pr-1.5 text-[var(--text-subtle)] hover:text-[var(--accent-red)] cursor-pointer"
                  >
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                </div>
              ))
            ) : data.aiSessions.length > 0 ? (
              data.aiSessions.slice(0, 3).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setAgentOpen(true)}
                  className="w-full h-7 px-2.5 rounded-[6px] flex items-center gap-2 text-[12px] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]/70 hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <Wand2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">{s.title || 'New chat'}</span>
                </button>
              ))
            ) : (
              <div className="px-2.5 py-1 text-[12px] text-[var(--text-subtle)]">
                {chatsError ? 'Chats offline' : 'No saved chats'}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Plan/Vault Card + Quiet Split Action (Max 1 solid primary CTA in header) */}
      <div className="p-3 space-y-2 shrink-0">
        <div className="p-3 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-2">
          <div className="text-[12px] font-semibold text-[var(--text-primary)]">
            {data.user ? 'Calque Schema Cloud' : 'Schema Local Vault'}
          </div>
          <div className="h-1 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
            <div
              className="h-full rounded-full bg-[var(--text-primary)]/75 transition-[width]"
              style={{ width: `${Math.min(100, Math.max(8, totalActiveFiles * 12))}%` }}
            />
          </div>
          <div className="text-[12px] text-[var(--text-muted)] tabular-nums">
            {schemaOnlyCount} schema {schemaOnlyCount === 1 ? 'file' : 'files'} · {totalActiveFiles} total.
          </div>
          <button
            type="button"
            onClick={() => router.navigate('app-home')}
            className="w-full h-7.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[12px] font-medium text-[var(--text-primary)] cursor-pointer transition-colors"
          >
            ← Back to Calque HQ
          </button>
        </div>

        <div className="flex items-stretch rounded-[6px] overflow-hidden border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)]">
          <button
            type="button"
            data-testid="schema-bottom-primary-cta"
            onClick={bottomCta.onClick}
            className="flex-1 h-8.5 px-3 flex items-center justify-between text-[12.5px] font-medium hover:bg-[var(--bg-subtle)] cursor-pointer transition-colors"
          >
            <span>{bottomCta.label}</span>
            {bottomCta.shortcut && (
              <span className="font-mono text-[11.5px] text-[var(--text-subtle)]">{bottomCta.shortcut}</span>
            )}
          </button>
          {activeTab === 'files' && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="More new file options"
                  className="w-8 h-8.5 border-l border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer transition-colors"
                >
                  <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" align="end" className="w-52">
                <DropdownMenuItem onSelect={() => actions.onCreateDiagramFile({ appType: 'architect' })}>
                  <PenTool className="w-3.5 h-3.5" />
                  <span>New Canvas File</span>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => actions.onCreateDocumentFile({})}>
                  <FileText className="w-3.5 h-3.5" />
                  <span>New Document</span>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setActiveTab('governance')}>
                  <MapIcon className="w-3.5 h-3.5" />
                  <span>New Map File</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => actions.onOpenNewCanvasModal()} className="justify-between">
                  <span className="inline-flex items-center gap-2"><Layers className="w-3.5 h-3.5" />New from Template</span>
                  <kbd className="font-mono text-[12px] text-[var(--text-subtle)]">Alt T</kbd>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div
      data-testid="schema-dedicated-app"
      className="schema-eraser-studio h-screen w-full flex overflow-hidden bg-[var(--bg-surface)] text-[var(--text-primary)]"
    >
      {/* Desktop Left Sidebar (`240px`, exact Eraser width & hairline) */}
      <aside className="hidden lg:block w-[240px] shrink-0 h-full border-r border-[var(--border-hairline)]">
        {renderSidebar()}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileRailOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-black/40"
          onClick={() => setMobileRailOpen(false)}
        >
          <aside
            className="w-[248px] h-full border-r border-[var(--border-hairline)] bg-[var(--bg-surface)]"
            onClick={(e) => e.stopPropagation()}
          >
            {renderSidebar()}
          </aside>
        </div>
      )}

      {/* Main Content Stage */}
      <div className="flex-1 min-w-0 h-full flex flex-col overflow-hidden bg-[var(--bg-surface)]">
        {/* Top Bar (Exact Eraser 56px Minimal Strip) */}
        <header className="h-[56px] px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              type="button"
              aria-label="Open menu"
              onClick={() => setMobileRailOpen(true)}
              className="lg:hidden p-2 rounded-[6px] hover:bg-[var(--bg-subtle)] text-[var(--text-muted)] cursor-pointer shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>

            {activeTab === 'files' && (
              <nav aria-label="File filters" className="flex items-center gap-1 min-w-0 flex-1 overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: 'all', label: 'All', short: 'All' },
                    { id: 'recents', label: 'Recents', short: 'Recents' },
                    { id: 'private', label: 'Private Files', short: 'Private' },
                    { id: 'mine', label: 'Created by Me', short: 'Mine' },
                    { id: 'archived', label: 'Archived', short: 'Archived' },
                  ] as const
                ).map((f) => {
                  const active = fileFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFileFilter(f.id)}
                      className={`h-7 px-2.5 sm:px-3 rounded-[6px] text-[12px] sm:text-[12.5px] whitespace-nowrap cursor-pointer transition-colors ${
                        active
                          ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)] font-semibold'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]/60 font-medium'
                      }`}
                    >
                      <span className="sm:hidden">{f.short}</span>
                      <span className="hidden sm:inline">{f.label}</span>
                    </button>
                  );
                })}
              </nav>
            )}

            {activeTab === 'presets' && (
              <div className="flex items-center gap-3 min-w-0">
                <span className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
                  AI Preset: {activePreset?.name || 'My AI Preset'}
                </span>
                <div role="tablist" aria-label="AI Preset tabs" className="flex items-center gap-1">
                  {(['rules', 'references', 'templates'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      role="tab"
                      aria-selected={presetSubTab === t}
                      onClick={() => setPresetSubTab(t)}
                      className={`h-7 px-3 rounded-[6px] text-[12.5px] capitalize cursor-pointer transition-colors ${
                        presetSubTab === t
                          ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)] font-semibold'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'styles' && (
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[13px] font-medium text-[var(--text-muted)]">Style:</span>
                <span className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
                  {selectedStyle?.name || 'Default Style'}
                </span>
              </div>
            )}

            {activeTab === 'eraserbot' && (
              <div className="flex items-center gap-2">
                <Bot className="w-4 h-4 text-[var(--text-variant)]" aria-hidden="true" />
                <span className="text-[14px] font-semibold text-[var(--text-primary)]">
                  Eraserbot
                </span>
              </div>
            )}

            {activeTab === 'mcp' && (
              <span className="text-[14px] font-semibold text-[var(--text-primary)]">
                MCP Integrations
              </span>
            )}

            {activeTab === 'datasources' && (
              <span className="text-[14px] font-semibold text-[var(--text-primary)]">
                Data Sources
              </span>
            )}

            {activeTab === 'models' && (
              <span className="text-[14px] font-semibold text-[var(--text-primary)]">
                Models
              </span>
            )}

            {activeTab === 'governance' && (
              <span className="text-[14px] font-semibold text-[var(--text-primary)]">
                Architecture Governance
              </span>
            )}
          </div>

          {/* Right Utilities matching Eraser screenshot exactly */}
          <div className="flex items-center gap-2 shrink-0">
            {activeTab === 'files' && (
              <div className="relative hidden md:block">
                <Search className="w-3.5 h-3.5 text-[var(--text-subtle)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <input
                  ref={searchRef}
                  type="search"
                  aria-label="Search files"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search"
                  className="w-[180px] h-8 pl-8 pr-6 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[12.5px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:outline-none focus:border-[var(--accent-blue)]"
                />
                <span className="font-mono text-[12px] text-[var(--text-subtle)] absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none">
                  /
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={actions.onOpenCommandPalette}
              className="hidden sm:inline-flex h-8 px-2.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] font-mono text-[12px] text-[var(--text-muted)] items-center cursor-pointer transition-colors"
            >
              Ctrl K
            </button>

            <button
              type="button"
              data-testid="schema-invite-btn"
              onClick={() => openSettings('members')}
              className="hidden sm:inline-flex h-8 px-3 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[var(--text-primary)] text-[12.5px] font-medium items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Send className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
              <span>Invite</span>
            </button>

            <button
              type="button"
              data-testid="schema-ai-btn"
              onClick={() => setAgentOpen((v) => !v)}
              className="h-8 px-3 rounded-[6px] bg-[var(--bg-inverse)] hover:opacity-90 text-[var(--text-on-inverse)] text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-opacity"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Schema AI</span>
            </button>
          </div>
        </header>

        {/* Active View Content */}
        <main className="flex-1 min-h-0 flex flex-col overflow-hidden">
          {activeTab === 'files' && (
            <div className="flex-1 overflow-y-auto velum-thin-scroll px-4 sm:px-6 pb-20 space-y-6">
              {/* Exact 5 Quick-Start Cards */}
              <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 pt-1">
                {[
                  {
                    id: 'canvas',
                    label: 'Create a Canvas File',
                    icon: Shapes,
                    onClick: () => actions.onCreateDiagramFile({ appType: 'architect' }),
                  },
                  {
                    id: 'map',
                    label: 'Create a Map File',
                    icon: MapIcon,
                    onClick: () => setActiveTab('governance'),
                  },
                  {
                    id: 'ai',
                    label: 'Generate an AI Diagram',
                    icon: Sparkles,
                    onClick: () => setAgentOpen(true),
                  },
                  {
                    id: 'mcp',
                    label: 'Connect Schema MCP',
                    icon: Code2,
                    onClick: () => setActiveTab('mcp'),
                  },
                  {
                    id: 'template',
                    label: 'Create a Template',
                    icon: Layers,
                    onClick: () => actions.onOpenNewCanvasModal(),
                  },
                ].map((c) => {
                  const Icon = c.icon;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={c.onClick}
                      className="h-[118px] px-4 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)]/60 hover:border-[var(--border-default)] flex flex-col items-center justify-center gap-3 text-center shadow-none cursor-pointer transition-colors"
                    >
                      <Icon className="w-[22px] h-[22px] text-[var(--text-subtle)]" strokeWidth={1.5} aria-hidden="true" />
                      <span className="text-[13.5px] font-medium text-[var(--text-muted)]">
                        {c.label}
                      </span>
                    </button>
                  );
                })}
              </section>

              {/* Folder inline header (Rename, New Subfolder, Delete) */}
              {selectedFolderId && (
                <div className="flex items-center justify-between gap-2 pb-1 border-b border-[var(--border-hairline)]">
                  <div className="flex items-center gap-2 min-w-0">
                    <Folder className="w-4 h-4 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
                    {renamingFolderId === selectedFolderId ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const next = folderRenameDraft.trim();
                          if (next) actions.onRenameFolder(selectedFolderId, next);
                          setRenamingFolderId(null);
                        }}
                        className="flex items-center gap-1.5"
                      >
                        <input
                          type="text"
                          autoFocus
                          value={folderRenameDraft}
                          onChange={(e) => setFolderRenameDraft(e.target.value)}
                          className="h-7 px-2 rounded-[5px] border border-[var(--accent-blue)] bg-[var(--bg-surface)] text-[13px] font-semibold"
                        />
                        <button type="submit" className="h-7 px-2 rounded-[5px] bg-[var(--accent-blue)] text-white text-[12px] cursor-pointer">
                          Save
                        </button>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingFolderId(selectedFolderId);
                          setFolderRenameDraft(folderNameById.get(selectedFolderId) || '');
                        }}
                        className="text-[14px] font-semibold text-[var(--text-primary)] truncate hover:text-[var(--accent-blue)] cursor-pointer"
                      >
                        {folderNameById.get(selectedFolderId)}
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          aria-label="Folder actions"
                          className="p-1 rounded-[5px] hover:bg-[var(--bg-subtle)] text-[var(--text-muted)] cursor-pointer"
                        >
                          <MoreHorizontal className="w-4 h-4" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-44">
                        <DropdownMenuItem
                          onSelect={() => {
                            setRenamingFolderId(selectedFolderId);
                            setFolderRenameDraft(folderNameById.get(selectedFolderId) || '');
                          }}
                        >
                          <span>Rename Folder</span>
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onSelect={() => {
                            actions.onCreateFolder('New Subfolder', selectedFolderId);
                            emitCalqueToast({ title: 'Subfolder created', tone: 'success' });
                          }}
                        >
                          <span>New Subfolder</span>
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onSelect={() => {
                            actions.onDeleteFolder(selectedFolderId);
                            setSelectedFolderId(null);
                            emitCalqueToast({ title: 'Folder removed', tone: 'info' });
                          }}
                        >
                          <span>Delete Folder</span>
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                    <button
                      type="button"
                      onClick={() => setSelectedFolderId(null)}
                      className="text-[12px] text-[var(--accent-blue)] hover:underline cursor-pointer"
                    >
                      All files
                    </button>
                  </div>
                </div>
              )}

              {/* Scope toggle: Schema files (default) vs All workspace */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  role="tablist"
                  aria-label="File studio scope"
                  data-testid="schema-file-scope-toggle"
                  className="inline-flex items-center rounded-[7px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-0.5 text-[12px]"
                >
                  {(
                    [
                      { id: 'schema', label: 'Schema files', count: schemaOnlyCount },
                      { id: 'all', label: 'All workspace', count: totalActiveFiles },
                    ] as const
                  ).map((opt) => {
                    const active = fileScope === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        data-testid={`schema-scope-${opt.id}`}
                        onClick={() => setFileScope(opt.id)}
                        className={`h-7 px-3 rounded-[5px] inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                          active
                            ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold shadow-xs'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <span>{opt.label}</span>
                        <span className="tabular-nums text-[12px] opacity-75">{opt.count}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Exact Eraser Monochrome File Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--border-hairline)] text-[12px] font-semibold uppercase tracking-[0.05em] text-[var(--text-subtle)]">
                      <th className="py-2.5 pr-3 sm:pr-4">Name</th>
                      <th className="py-2.5 px-3 hidden sm:table-cell">Location</th>
                      <th className="py-2.5 px-3 hidden md:table-cell">Created</th>
                      <th className="py-2.5 px-3 hidden sm:table-cell">↓ Edited</th>
                      <th className="py-2.5 px-3 text-right hidden md:table-cell">Comments</th>
                      <th className="py-2.5 pl-2 pr-3 sm:pr-4 text-right">Author</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)]">
                    {schemaScenes.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-16 text-center text-[13px] text-[var(--text-subtle)]">
                          {fileScope === 'schema' ? 'No Schema files match this view yet.' : 'Your list is empty'}
                        </td>
                      </tr>
                    ) : (
                      schemaScenes.map((scene) => {
                        const commentCount = Array.isArray(scene.comments) ? scene.comments.length : 0;
                        const studioId = resolveSceneSubApp(scene);
                        const studioDef = SUB_APP_DEFINITIONS[studioId];
                        return (
                          <tr
                            key={scene.id}
                            className="group hover:bg-[var(--bg-subtle)]/50 transition-colors"
                          >
                            <td className="py-3 pr-3 sm:pr-4 max-w-[200px] sm:max-w-[320px]">
                              <button
                                type="button"
                                onClick={() => openFileInSchema(scene, 'split')}
                                className="w-full flex items-center gap-2 sm:gap-2.5 min-w-0 text-left cursor-pointer"
                              >
                                <StudioSymbol studio={studioId} size={18} />
                                <span className="text-[13.5px] font-medium text-[var(--text-primary)] truncate group-hover:text-[var(--accent-blue)] transition-colors">
                                  {scene.title}
                                </span>
                                {fileScope === 'all' && studioId !== 'architect' && (
                                  <span className="hidden sm:inline px-1.5 py-0.5 rounded-[4px] bg-[var(--bg-subtle)] text-[11px] font-medium text-[var(--text-muted)] shrink-0">
                                    {studioDef?.name || studioId}
                                  </span>
                                )}
                              </button>
                            </td>
                            <td className="py-3 px-3 text-[12.5px] text-[var(--text-muted)] hidden sm:table-cell whitespace-nowrap">
                              {folderNameById.get(scene.folderId) || '—'}
                            </td>
                            <td className="py-3 px-3 text-[12.5px] text-[var(--text-muted)] tabular-nums hidden md:table-cell whitespace-nowrap">
                              {formatRelative(scene.updatedAt)}
                            </td>
                            <td className="py-3 px-3 text-[12.5px] text-[var(--text-muted)] tabular-nums hidden sm:table-cell whitespace-nowrap">
                              {formatRelative(scene.updatedAt)}
                            </td>
                            <td className="py-3 px-3 text-[12.5px] text-[var(--text-muted)] text-right tabular-nums hidden md:table-cell">
                              {commentCount}
                            </td>
                            <td className="py-3 pl-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-2">
                                <span
                                  title={scene.author || 'You'}
                                  className="w-6 h-6 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-default)] inline-flex items-center justify-center text-[12px] font-semibold text-[var(--text-variant)]"
                                >
                                  {(scene.author || 'U').slice(0, 1).toUpperCase()}
                                </span>
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <button
                                      type="button"
                                      aria-label={`Actions for ${scene.title}`}
                                      className="p-1 rounded-[5px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 sm:focus-visible:opacity-100 transition-opacity"
                                    >
                                      <MoreHorizontal className="w-4 h-4" />
                                    </button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end" className="w-48">
                                    <DropdownMenuItem onSelect={() => openFileInSchema(scene, 'split')}>
                                      <PenTool className="w-3.5 h-3.5" />
                                      <span>Open Split Editor</span>
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onSelect={() => openFileInSchema(scene, 'document')}>
                                      <FileText className="w-3.5 h-3.5" />
                                      <span>Open Document</span>
                                    </DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                      onSelect={() => {
                                        void navigator.clipboard?.writeText(
                                          `${window.location.origin}/app/schema/files/${scene.id}`
                                        );
                                        emitCalqueToast({ title: 'Link copied', tone: 'success' });
                                      }}
                                    >
                                      <Link2 className="w-3.5 h-3.5" />
                                      <span>Copy Link</span>
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      onSelect={() => {
                                        setRenameTarget(scene);
                                        setRenameDraft(scene.title);
                                      }}
                                    >
                                      <FileText className="w-3.5 h-3.5" />
                                      <span>Rename</span>
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      onSelect={() => {
                                        const isShared = scene.shareMode && scene.shareMode !== 'private';
                                        actions.onUpdateSceneShare(scene.id, {
                                          shareMode: isShared ? 'private' : 'view',
                                        });
                                        emitCalqueToast({
                                          title: isShared ? 'Set to private' : 'Link sharing enabled',
                                          tone: 'success',
                                        });
                                      }}
                                    >
                                      <Share2 className="w-3.5 h-3.5" />
                                      <span>Share</span>
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      onSelect={() => {
                                        setMoveTarget(scene);
                                        setMoveFolderId(scene.folderId || data.folders[0]?.id || '');
                                      }}
                                    >
                                      <FolderInput className="w-3.5 h-3.5" />
                                      <span>Move</span>
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onSelect={() => actions.onDuplicateScene(scene.id)}>
                                      <Copy className="w-3.5 h-3.5" />
                                      <span>Duplicate</span>
                                    </DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem onSelect={() => actions.onArchiveScene(scene.id, Boolean(scene.isArchived))}>
                                      <Archive className="w-3.5 h-3.5" />
                                      <span>{scene.isArchived ? 'Restore' : 'Archive'}</span>
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      data-testid="schema-file-delete-item"
                                      onSelect={() => setDeleteTarget(scene)}
                                      className="!text-[var(--accent-red)] focus:!bg-[var(--accent-red)]/10 data-[highlighted]:!bg-[var(--accent-red)]/10"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      <span>Delete</span>
                                    </DropdownMenuItem>
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {(activeTab === 'models' || activeTab === 'governance') && (
            <div className="flex-1 min-h-0 flex flex-col">
              <SchemaGovernanceWorkspace
                embedded
                activeView={activeTab === 'models' ? 'models' : govView}
                onSelectView={(v) => {
                  setGovView(v);
                  setActiveTab('governance');
                }}
                onOpenCanvasMap={() => actions.onCreateDiagramFile({ appType: 'architect' })}
                sceneId={data.scenes[0]?.id || 'schema_default'}
                elements={data.scenes[0]?.elements || []}
                actorName={data.user?.displayName || 'Architect'}
                onToast={(msg) => emitCalqueToast({ title: msg, tone: 'info' })}
              />
            </div>
          )}

          {activeTab === 'presets' && (
            <div className="flex-1 overflow-y-auto velum-thin-scroll px-4 sm:px-8 py-10">
              {presetSubTab === 'rules' ? (
                (!activePreset || activePreset.rules.length === 0) && !addingRule ? (
                  <div className="max-w-[560px] mx-auto p-8 rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-col sm:flex-row items-center justify-between gap-6">
                    <div className="space-y-3">
                      <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
                        No rules yet
                      </h2>
                      <p className="text-[12.5px] text-[var(--text-muted)] leading-relaxed max-w-[260px]">
                        Use rules to control how the AI generates diagrams and docs — constraints like styling, naming, and policies.
                      </p>
                      <button
                        type="button"
                        onClick={() => setAddingRule(true)}
                        className="h-8 px-3.5 rounded-[6px] bg-[var(--accent-blue)] hover:bg-[var(--accent-blue-hover)] text-white text-[12.5px] font-semibold cursor-pointer"
                      >
                        Create Rule
                      </button>
                    </div>
                    <div className="w-[180px] h-[116px] rounded-[8px] border border-dashed border-[var(--border-default)] bg-[var(--bg-surface-low)] flex items-center justify-center shrink-0">
                      <svg viewBox="0 0 120 72" className="w-28 h-16" aria-hidden="true">
                        <rect x="10" y="28" width="22" height="16" rx="3" fill="var(--bg-subtle)" stroke="var(--border-default)" strokeDasharray="3 2" />
                        <rect x="49" y="12" width="22" height="16" rx="3" fill="var(--bg-subtle)" stroke="var(--border-default)" strokeDasharray="3 2" />
                        <rect x="49" y="44" width="22" height="16" rx="3" fill="var(--bg-subtle)" stroke="var(--border-default)" strokeDasharray="3 2" />
                        <rect x="88" y="28" width="22" height="16" rx="3" fill="var(--bg-subtle)" stroke="var(--border-default)" strokeDasharray="3 2" />
                        <path d="M32 36 L49 20 M32 36 L49 52 M71 20 L88 36 M71 52 L88 36" stroke="var(--border-default)" strokeWidth="1.2" strokeDasharray="2 2" />
                      </svg>
                    </div>
                  </div>
                ) : (
                  <div className="max-w-3xl mx-auto rounded-[8px] border border-[var(--border-hairline)] overflow-hidden">
                    <div className="px-4 py-2 border-b border-[var(--border-hairline)] bg-[var(--bg-surface-low)] flex items-center gap-4 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--text-subtle)]">
                      <span className="w-6 text-center">#</span>
                      <span className="flex-1">Rule</span>
                    </div>
                    <div className="divide-y divide-[var(--border-hairline)]">
                      {(activePreset?.rules || []).map((rule, idx) => (
                        <div key={rule.id} className="px-4 py-3 flex items-start gap-4 text-[13px]">
                          <span className="w-6 text-center font-mono tabular-nums text-[var(--text-subtle)]">
                            {idx + 1}
                          </span>
                          <span className="flex-1 text-[var(--text-primary)]">{rule.statement}</span>
                          <button
                            type="button"
                            aria-label="Remove rule"
                            onClick={() => void handleRemoveRule(rule.id)}
                            className="p-1 rounded-[4px] text-[var(--text-subtle)] hover:text-[var(--accent-red)] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                      <div className="p-3 bg-[var(--bg-surface-low)] flex flex-col sm:flex-row sm:items-center gap-2">
                        <input
                          type="text"
                          value={newRuleText}
                          onChange={(e) => setNewRuleText(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && void handleAddRule()}
                          placeholder="Enter rule…"
                          className="flex-1 h-8 px-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[12.5px] focus:outline-none focus:border-[var(--accent-blue)]"
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => { setAddingRule(false); setNewRuleText(''); }}
                            className="h-8 px-3 rounded-[6px] border border-[var(--border-default)] text-[12px] text-[var(--text-muted)] cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={ruleBusy || !newRuleText.trim()}
                            onClick={() => void handleAddRule()}
                            className="h-8 px-3 rounded-[6px] bg-[var(--accent-blue)] text-white text-[12px] font-semibold cursor-pointer disabled:opacity-50"
                          >
                            Add &amp; Continue
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )
              ) : (
                <div className="max-w-2xl mx-auto space-y-4">
                  <p className="text-[13px] text-[var(--text-muted)]">
                    {presetSubTab === 'references'
                      ? 'Add reference diagrams so the AI mirrors your organization’s patterns.'
                      : 'Add reusable templates to generate new files with AI or copy them directly.'}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {[
                      { title: 'Upload files (AI)', desc: 'Extract structure from PDF, image, or Draw.io', icon: Upload },
                      { title: 'Use existing file', desc: 'Pick any Schema diagram or document', icon: FileText },
                      { title: 'Start from scratch', desc: 'Open a clean canvas template', icon: FilePlus2 },
                    ].map((card) => {
                      const Icon = card.icon;
                      return (
                        <button
                          key={card.title}
                          type="button"
                          onClick={() => actions.onCreateDiagramFile({ appType: 'architect' })}
                          className="p-4 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)]/60 text-left space-y-2 cursor-pointer transition-colors"
                        >
                          <Icon className="w-4 h-4 text-[var(--text-variant)]" aria-hidden="true" />
                          <div className="text-[13px] font-semibold text-[var(--text-primary)]">{card.title}</div>
                          <div className="text-[11.5px] text-[var(--text-muted)]">{card.desc}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'styles' && (
            <div className="flex-1 overflow-y-auto velum-thin-scroll px-4 sm:px-8 pt-6 pb-20 space-y-8 max-w-5xl">
              {/* Style Packs */}
              <section className="space-y-3 border-b border-[var(--border-hairline)] pb-6">
                <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">Style packs</h2>
                <p className="text-[12.5px] text-[var(--text-muted)]">
                  A look for each kind of thing your team draws, such as a service or a data store, with variants for the ones that differ.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {data.styles.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setSelectedStyleId(s.id);
                        setDraftBrief(null);
                      }}
                      className={`h-8 px-3 rounded-[6px] border text-[12.5px] cursor-pointer transition-colors ${
                        selectedStyle?.id === s.id
                          ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] font-semibold'
                          : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-variant)] hover:bg-[var(--bg-subtle)]'
                      }`}
                    >
                      {s.name}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => router.navigate('app-styles')}
                    className="h-8 px-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[12.5px] font-medium cursor-pointer"
                  >
                    + Style pack
                  </button>
                </div>
              </section>

              {/* Exact 6-Primitive Defaults Grid */}
              <section className="space-y-3 border-b border-[var(--border-hairline)] pb-6">
                <div>
                  <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">Defaults</h2>
                  <p className="text-[12px] text-[var(--text-muted)]">Everything that is in no style pack</p>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
                  {[
                    {
                      id: 'box',
                      label: 'Box',
                      svg: (
                        <svg viewBox="0 0 140 72" className="w-full h-16" aria-hidden="true">
                          <rect x="24" y="16" width="92" height="40" rx="8" fill="var(--bg-surface)" stroke="var(--text-primary)" strokeWidth="1.2" />
                          <text x="76" y="40" textAnchor="middle" fontSize="11" fill="var(--text-primary)">Box</text>
                          <rect x="36" y="29" width="12" height="6" rx="1.5" fill="none" stroke="var(--text-primary)" strokeWidth="1.1" />
                          <rect x="36" y="38" width="12" height="6" rx="1.5" fill="none" stroke="var(--text-primary)" strokeWidth="1.1" />
                        </svg>
                      ),
                    },
                    {
                      id: 'group',
                      label: 'Group',
                      svg: (
                        <svg viewBox="0 0 140 72" className="w-full h-16" aria-hidden="true">
                          <rect x="14" y="12" width="112" height="48" rx="6" fill="var(--bg-surface)" stroke="var(--text-primary)" strokeWidth="1.2" />
                          <text x="24" y="26" fontSize="10" fill="var(--text-primary)">Group</text>
                        </svg>
                      ),
                    },
                    {
                      id: 'icon',
                      label: 'Icon',
                      svg: (
                        <svg viewBox="0 0 140 72" className="w-full h-16" aria-hidden="true">
                          <rect x="52" y="14" width="36" height="13" rx="3" fill="var(--bg-surface)" stroke="var(--text-primary)" strokeWidth="1.2" />
                          <rect x="52" y="31" width="36" height="13" rx="3" fill="var(--bg-surface)" stroke="var(--text-primary)" strokeWidth="1.2" />
                          <text x="70" y="59" textAnchor="middle" fontSize="10" fill="var(--text-primary)">Icon</text>
                        </svg>
                      ),
                    },
                    {
                      id: 'text',
                      label: 'Text',
                      svg: (
                        <svg viewBox="0 0 140 72" className="w-full h-16" aria-hidden="true">
                          <text x="70" y="40" textAnchor="middle" fontSize="12" fill="var(--text-primary)">Text</text>
                        </svg>
                      ),
                    },
                    {
                      id: 'divider',
                      label: 'Divider',
                      svg: (
                        <svg viewBox="0 0 140 72" className="w-full h-16" aria-hidden="true">
                          <line x1="20" y1="36" x2="48" y2="36" stroke="var(--text-primary)" strokeWidth="1.1" />
                          <text x="70" y="39.5" textAnchor="middle" fontSize="10" fill="var(--text-primary)">Divider</text>
                          <line x1="92" y1="36" x2="120" y2="36" stroke="var(--text-primary)" strokeWidth="1.1" />
                        </svg>
                      ),
                    },
                    {
                      id: 'connection',
                      label: 'Connection',
                      svg: (
                        <svg viewBox="0 0 140 72" className="w-full h-16" aria-hidden="true">
                          <path d="M 24 20 L 70 20 L 70 50 L 114 50" fill="none" stroke="var(--text-primary)" strokeWidth="1.2" />
                          <polygon points="110,46 118,50 110,54" fill="var(--text-primary)" />
                          <rect x="40" y="28" width="60" height="14" rx="2" fill="var(--bg-surface-low)" />
                          <text x="70" y="38.5" textAnchor="middle" fontSize="9.5" fill="var(--text-primary)">Connection</text>
                        </svg>
                      ),
                    },
                  ].map((d) => (
                    <div key={d.id} className="space-y-1.5">
                      <div className="h-[104px] rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface-low)] flex items-center justify-center px-3">
                        {d.svg}
                      </div>
                      <div className="text-[12px] font-medium text-[var(--text-primary)]">{d.label}</div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Colors Table */}
              <section className="space-y-3 border-b border-[var(--border-hairline)] pb-6">
                <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">Colors</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-[12px]">
                    <thead>
                      <tr className="border-b border-[var(--border-hairline)] text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--text-subtle)]">
                        <th className="py-2 pr-4">Name</th>
                        <th className="py-2 px-3">Border / Icon</th>
                        <th className="py-2 px-3">Shape Fill</th>
                        <th className="py-2 px-3">Group Fill</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-hairline)]">
                      {(selectedStyle?.palette || []).map((role, idx) => {
                        const updateColor = (field: 'borderOrIcon' | 'shapeFill' | 'groupFill', value: string) => {
                          if (!selectedStyle) return;
                          const nextPalette = selectedStyle.palette.map((r, rIdx) =>
                            rIdx === idx ? { ...r, [field]: value } : r
                          );
                          actions.onSaveStyle({
                            ...selectedStyle,
                            palette: nextPalette,
                            updatedAt: new Date().toISOString(),
                          });
                        };
                        return (
                          <tr key={`${role.name}_${idx}`}>
                            <td className="py-2.5 pr-4 font-medium text-[var(--text-primary)]">{role.name}</td>
                            <td className="py-2.5 px-3 font-mono text-[12px] text-[var(--text-muted)]">
                              <label className="inline-flex items-center gap-2 cursor-pointer">
                                <input
                                  type="color"
                                  aria-label={`${role.name} border color`}
                                  value={role.borderOrIcon.startsWith('#') && role.borderOrIcon.length === 7 ? role.borderOrIcon : '#2866df'}
                                  onChange={(e) => updateColor('borderOrIcon', e.target.value)}
                                  className="w-5 h-5 rounded-[3px] border border-[var(--border-default)] cursor-pointer bg-transparent p-0"
                                />
                                <span>{role.borderOrIcon}</span>
                              </label>
                            </td>
                            <td className="py-2.5 px-3 font-mono text-[12px] text-[var(--text-muted)]">
                              <label className="inline-flex items-center gap-2 cursor-pointer">
                                <input
                                  type="color"
                                  aria-label={`${role.name} shape fill`}
                                  value={role.shapeFill.startsWith('#') && role.shapeFill.length === 7 ? role.shapeFill : '#eff6ff'}
                                  onChange={(e) => updateColor('shapeFill', e.target.value)}
                                  className="w-5 h-5 rounded-[3px] border border-[var(--border-default)] cursor-pointer bg-transparent p-0"
                                />
                                <span>{role.shapeFill}</span>
                              </label>
                            </td>
                            <td className="py-2.5 px-3 font-mono text-[12px] text-[var(--text-muted)]">
                              <label className="inline-flex items-center gap-2 cursor-pointer">
                                <input
                                  type="color"
                                  aria-label={`${role.name} group fill`}
                                  value={role.groupFill.startsWith('#') && role.groupFill.length === 7 ? role.groupFill : '#f8fafc'}
                                  onChange={(e) => updateColor('groupFill', e.target.value)}
                                  className="w-5 h-5 rounded-[3px] border border-[var(--border-default)] cursor-pointer bg-transparent p-0"
                                />
                                <span>{role.groupFill}</span>
                              </label>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {selectedStyle && (
                  <button
                    type="button"
                    onClick={() => {
                      actions.onSaveStyle({
                        ...selectedStyle,
                        palette: [
                          ...selectedStyle.palette,
                          { name: `Role ${selectedStyle.palette.length + 1}`, borderOrIcon: '#2866df', shapeFill: '#eff6ff', groupFill: '#f8fafc' },
                        ],
                        updatedAt: new Date().toISOString(),
                      });
                    }}
                    className="text-[12.5px] font-medium text-[var(--accent-blue)] hover:underline cursor-pointer"
                  >
                    + Add color
                  </button>
                )}
              </section>

              {/* How to use these styles */}
              {selectedStyle && (
                <section className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">
                      How to use these styles
                    </h2>
                    <span className="font-mono text-[12px] text-[var(--text-subtle)] tabular-nums">
                      {(draftBrief ?? selectedStyle.brief).trim().split(/\s+/).filter(Boolean).length}/300 words
                    </span>
                  </div>
                  <textarea
                    rows={3}
                    aria-label="Style guidance instructions"
                    value={draftBrief ?? selectedStyle.brief}
                    onChange={(e) => setDraftBrief(e.target.value)}
                    className="w-full p-3 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[12.5px] focus:outline-none focus:border-[var(--accent-blue)]"
                  />
                  {draftBrief !== null && (
                    <button
                      type="button"
                      onClick={() => {
                        actions.onSaveStyle({
                          ...selectedStyle,
                          brief: enforceBriefWordLimit(draftBrief),
                          updatedAt: new Date().toISOString(),
                        });
                        setDraftBrief(null);
                        emitCalqueToast({ title: 'Saved style instructions', tone: 'success' });
                      }}
                      className="h-8 px-3 rounded-[6px] bg-[var(--accent-blue)] text-white text-[12px] font-semibold cursor-pointer"
                    >
                      Save instructions
                    </button>
                  )}
                </section>
              )}
            </div>
          )}

          {activeTab === 'eraserbot' && (
            <div className="flex-1 overflow-y-auto velum-thin-scroll px-4 sm:px-8 py-6 space-y-6">
              {/* Live Backend Status Strip */}
              <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface-low)] text-[12px]">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="font-semibold text-[var(--text-primary)]">
                    Storage: <span className="font-mono font-normal">{backendStatus?.storageEngine || 'sqlite'}</span>
                  </span>
                  <span className="text-[var(--text-muted)] tabular-nums">
                    Monitors: <strong className="text-[var(--text-primary)]">{monitors.length}</strong>
                  </span>
                  <span className="text-[var(--text-muted)] tabular-nums">
                    Runs: <strong className="text-[var(--text-primary)]">{webhookRuns.length}</strong>
                  </span>
                  <span
                    className={
                      !backendStatus
                        ? 'text-[var(--text-muted)]'
                        : backendStatus.githubWebhookSecretConfigured
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                    }
                  >
                    Webhook HMAC:{' '}
                    {!backendStatus
                      ? 'Checking…'
                      : backendStatus.githubWebhookSecretConfigured
                        ? 'Configured'
                        : 'Missing GITHUB_WEBHOOK_SECRET'}
                  </span>
                  <span className={backendStatus?.githubAppTokenConfigured ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}>
                    PR Comments: {backendStatus?.githubAppTokenConfigured ? 'Configured' : 'Dry-run only'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void loadMonitors()}
                  className="text-[12px] font-medium underline text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  Refresh
                </button>
              </div>

              {monitorsError && (
                <div role="alert" className="max-w-5xl mx-auto p-3 rounded-[8px] border border-amber-500/40 bg-amber-500/10 text-[12px] flex items-center justify-between gap-2">
                  <span>{monitorsError}</span>
                  <button type="button" onClick={() => void loadMonitors()} className="font-semibold underline cursor-pointer shrink-0">
                    Retry
                  </button>
                </div>
              )}

              {monitorsLoading && monitors.length === 0 && !creatingMonitor ? (
                <div className="max-w-5xl mx-auto space-y-2.5" aria-label="Loading PR monitors">
                  {[0, 1].map((i) => (
                    <div key={i} className="h-20 rounded-[8px] bg-[var(--bg-subtle)] animate-pulse" />
                  ))}
                </div>
              ) : !creatingMonitor && monitors.length === 0 ? (
                <div className="max-w-3xl mx-auto p-10 rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-surface-low)] text-center space-y-4">
                  <Bot className="w-7 h-7 mx-auto text-[var(--text-primary)]" strokeWidth={1.6} aria-hidden="true" />
                  <p className="text-[13px] text-[var(--text-variant)] max-w-xl mx-auto leading-relaxed">
                    Generate a canonical diagram when setting up a monitor, and keep it updated as your codebase evolves. Visualize infrastructure, data models, API flows, and application logic — always in sync with your latest PRs.
                  </p>
                  <button
                    type="button"
                    onClick={() => setCreatingMonitor(true)}
                    className="h-8 px-3.5 rounded-[6px] bg-[var(--bg-inverse)] text-[var(--text-on-inverse)] text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Add monitor</span>
                  </button>
                </div>
              ) : creatingMonitor ? (
                <form
                  onSubmit={handleCreateMonitorSubmit}
                  className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-6"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h2 className="text-[15px] font-semibold">New Monitor</h2>
                      <button
                        type="button"
                        onClick={() => setCreatingMonitor(false)}
                        className="text-[12px] text-[var(--text-muted)] hover:underline cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                    <input
                      type="text"
                      value={monitorName}
                      onChange={(e) => setMonitorName(e.target.value)}
                      placeholder="Name your monitor"
                      className="w-full h-9 px-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]"
                    />
                    <input
                      type="text"
                      value={monitorRepo}
                      onChange={(e) => setMonitorRepo(e.target.value)}
                      placeholder="Repository (e.g., org/platform-infra)"
                      className="w-full h-9 px-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]"
                    />
                    <textarea
                      rows={5}
                      value={monitorPrompt}
                      onChange={(e) => setMonitorPrompt(e.target.value)}
                      placeholder="Describe your diagram and which paths to monitor…"
                      className="w-full p-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px]"
                    />
                    <label className="flex items-center gap-2 text-[12.5px] text-[var(--text-variant)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={monitorSaveToGit}
                        onChange={(e) => setMonitorSaveToGit(e.target.checked)}
                      />
                      <span>Save generated diagram back to Git</span>
                    </label>
                    <button
                      type="submit"
                      className="h-9 px-4 rounded-[6px] bg-[var(--accent-blue)] text-white text-[12.5px] font-semibold cursor-pointer"
                    >
                      Generate Diagram &amp; Create Monitor
                    </button>
                  </div>
                  <div className="rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-surface-low)] p-5 flex flex-col gap-3 min-h-[260px]">
                    <div className="flex items-center justify-between text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--text-subtle)]">
                      <span>Canonical Diagram Preview</span>
                      <span className="font-mono normal-case">{monitorRepo.trim() || 'org/platform-infra'}</span>
                    </div>
                    <svg
                      viewBox={monitorPreview.viewBox}
                      className="w-full h-[180px] rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
                      aria-label="Live compiled canonical monitor diagram preview"
                      data-testid="eraserbot-live-dsl-preview"
                    >
                      {monitorPreview.edges.map((edge) => {
                        const x1 = edge.x;
                        const y1 = edge.y;
                        const last = edge.points && edge.points.length >= 2
                          ? edge.points[edge.points.length - 1]
                          : null;
                        const dx = last ? (Array.isArray(last) ? last[0] : last.x) : edge.width;
                        const dy = last ? (Array.isArray(last) ? last[1] : last.y) : edge.height;
                        const x2 = x1 + dx;
                        const y2 = y1 + dy;
                        return (
                          <line
                            key={edge.id}
                            x1={x1}
                            y1={y1}
                            x2={x2}
                            y2={y2}
                            stroke="var(--text-muted)"
                            strokeWidth="1.6"
                          />
                        );
                      })}
                      {monitorPreview.nodes.map((node) => (
                        <g key={node.id}>
                          <rect
                            x={node.x}
                            y={node.y}
                            width={node.width}
                            height={node.height}
                            rx={8}
                            fill="var(--accent-blue-soft)"
                            stroke="var(--accent-blue)"
                            strokeWidth="1.4"
                          />
                          <text
                            x={node.x + node.width / 2}
                            y={node.y + node.height / 2 + 8}
                            textAnchor="middle"
                            fontSize="22"
                            fontWeight="700"
                            fill="var(--text-primary)"
                          >
                            {(node.text || node.id).split('\n')[0].slice(0, 14)}
                          </text>
                        </g>
                      ))}
                    </svg>
                    <p className="text-[11.5px] text-[var(--text-muted)]">
                      Live DSL preview ({monitorPreview.nodes.length} nodes · {monitorPreview.edges.length} edges) · persisted to <code className="font-mono text-[10.5px]">/api/schema/monitors</code>.
                    </p>
                  </div>
                </form>
              ) : (
                <div className="max-w-3xl mx-auto space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-[14px] font-semibold">Active Monitors ({monitors.length})</h2>
                    <button
                      type="button"
                      onClick={() => setCreatingMonitor(true)}
                      className="h-8 px-3 rounded-[6px] bg-[var(--accent-blue)] text-white text-[12px] font-semibold cursor-pointer"
                    >
                      + New Monitor
                    </button>
                  </div>
                  {monitors.map((m) => (
                    <div key={m.id} className="p-4 rounded-[8px] border border-[var(--border-hairline)] flex items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="text-[13.5px] font-semibold">{m.name}</div>
                        <div className="text-[12px] font-mono text-[var(--text-muted)]">{m.repo}</div>
                        <p className="text-[12px] text-[var(--text-muted)]">{m.prompt}</p>
                      </div>
                      <button
                        type="button"
                        aria-label="Delete monitor"
                        onClick={() => void handleDeleteMonitor(m.id)}
                        className="p-1 text-[var(--text-subtle)] hover:text-[var(--accent-red)] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Dry-Run Path Tester + Webhook Audit Log */}
              <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-5 pt-2">
                <form
                  onSubmit={handleDryRunTest}
                  className="p-4 rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-3"
                >
                  <div className="text-[13px] font-semibold text-[var(--text-primary)]">Dry-Run Monitor Matcher</div>
                  <input
                    type="text"
                    aria-label="Repository for dry-run test"
                    value={dryRunRepo}
                    onChange={(e) => setDryRunRepo(e.target.value)}
                    placeholder="org/repo"
                    className="w-full h-8 px-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[12px] font-mono"
                  />
                  <textarea
                    rows={3}
                    aria-label="Changed file paths"
                    value={dryRunPaths}
                    onChange={(e) => setDryRunPaths(e.target.value)}
                    placeholder="One changed file path per line…"
                    className="w-full p-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[12px] font-mono"
                  />
                  <button
                    type="submit"
                    aria-busy={dryRunLoading}
                    disabled={dryRunLoading}
                    className="h-8 px-3 rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-[12px] font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {dryRunLoading ? 'Testing…' : 'Test Matching Monitors'}
                  </button>
                  {dryRunResult && (
                    <div data-testid="eraserbot-dry-run-result" className="text-[12px] text-[var(--text-muted)] pt-1">
                      {dryRunResult.length === 0 ? (
                        <span>No monitors matched those changed files.</span>
                      ) : (
                        <ul className="space-y-1">
                          {dryRunResult.map((hit) => (
                            <li key={hit.id} className="font-mono text-[12px] text-[var(--text-primary)]">
                              Matched: {hit.name} ({hit.repo})
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </form>

                <div className="p-4 rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-3 min-w-0">
                  <div className="text-[13px] font-semibold text-[var(--text-primary)]">
                    Recent Webhook Runs ({webhookRuns.length})
                  </div>
                  {webhookRuns.length === 0 ? (
                    <p className="text-[12px] text-[var(--text-muted)] py-4">
                      No webhook deliveries recorded yet. Send a signed GitHub PR/push event to <code className="font-mono">/api/webhooks/github/eraserbot</code>.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-[12px] text-left">
                        <thead>
                          <tr className="border-b border-[var(--border-hairline)] text-[var(--text-subtle)]">
                            <th className="py-1.5 pr-3 font-medium">Repo</th>
                            <th className="py-1.5 pr-3 font-medium">Event</th>
                            <th className="py-1.5 pr-3 font-medium text-right">Files</th>
                            <th className="py-1.5 font-medium text-right">Matched</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-hairline)]">
                          {webhookRuns.slice(0, 8).map((r) => (
                            <tr key={r.id}>
                              <td className="py-1.5 pr-3 font-mono truncate max-w-[140px]">{r.repo}</td>
                              <td className="py-1.5 pr-3 text-[var(--text-muted)]">{r.event}</td>
                              <td className="py-1.5 pr-3 text-right tabular-nums">{r.changedFilesCount}</td>
                              <td className="py-1.5 text-right tabular-nums font-semibold">
                                {r.matchedMonitors ?? r.matchedCount ?? 0}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'mcp' && (
            <div className="flex-1 overflow-y-auto velum-thin-scroll px-4 sm:px-8 py-6 max-w-4xl space-y-5">
              <p className="text-[13px] text-[var(--text-muted)]">
                Connect coding agents (Claude Code, Cursor, VS Code, ChatGPT, Gemini CLI, GitHub Copilot) directly to your Schema workspace via Model Context Protocol.
              </p>
              <div className="flex flex-wrap gap-1.5 border-b border-[var(--border-hairline)] pb-3">
                {MCP_CLIENTS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setMcpClientId(c.id)}
                    className={`h-7 px-3 rounded-[6px] text-[12px] cursor-pointer transition-colors ${
                      mcpClientId === c.id
                        ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)] font-semibold'
                        : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]/60'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
              <div className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface-low)] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[12.5px] font-semibold">{activeMcp.label} setup</span>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(activeMcp.snippet);
                      emitCalqueToast({ title: 'Snippet copied', tone: 'success' });
                    }}
                    className="h-7 px-2.5 rounded-[5px] border border-[var(--border-default)] text-[11.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer hover:bg-[var(--bg-subtle)]"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Copy</span>
                  </button>
                </div>
                <pre className="p-3 rounded-[6px] bg-[var(--bg-inverse)] text-[var(--text-on-inverse)] font-mono text-[12px] overflow-x-auto">
                  {activeMcp.snippet}
                </pre>
              </div>
            </div>
          )}

          {activeTab === 'datasources' && (
            <div className="flex-1 overflow-y-auto velum-thin-scroll px-4 sm:px-8 py-6 pb-20 max-w-5xl space-y-6">
              {DATA_SOURCE_GROUPS.map((group) => (
                <section key={group.title} className="space-y-2.5">
                  <h2 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--text-subtle)]">
                    {group.title}
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {group.items.map((item) => (
                      <div
                        key={item.name}
                        className="p-3.5 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="text-[13px] font-semibold text-[var(--text-primary)]">{item.name}</div>
                          <div className="text-[11.5px] text-[var(--text-muted)]">{item.desc}</div>
                        </div>
                        <button
                          type="button"
                          data-testid={`datasource-connect-${item.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                          onClick={() => {
                            const n = item.name.toLowerCase();
                            if (n.includes('sql')) {
                              setImporterState({ open: true, format: 'sql', sourceName: item.name });
                            } else if (n.includes('prisma')) {
                              setImporterState({ open: true, format: 'prisma', sourceName: item.name });
                            } else if (n.includes('terraform')) {
                              setImporterState({ open: true, format: 'terraform', sourceName: item.name });
                            } else if (n.includes('openapi')) {
                              setImporterState({ open: true, format: 'openapi', sourceName: item.name });
                            } else if (n.includes('csv') || n.includes('json') || n.includes('yaml')) {
                              setImporterState({ open: true, format: 'csv', sourceName: item.name });
                            } else {
                              router.navigate('app-integrations');
                            }
                          }}
                          className="h-7 px-2.5 rounded-[5px] border border-[var(--border-default)] text-[11.5px] font-medium shrink-0 cursor-pointer hover:bg-[var(--bg-subtle)]"
                        >
                          {group.title.startsWith('Structured') ? 'Import' : 'Connect'}
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </main>
      </div>

      {/* Right Slide-Over Unified Schema AI Agent Drawer */}
      <SchemaDataSourceImporter
        open={importerState.open}
        initialFormat={importerState.format}
        sourceName={importerState.sourceName}
        onClose={() => setImporterState((prev) => ({ ...prev, open: false }))}
        onImported={() => {
          setActiveTab('governance');
          setGovView('models');
        }}
      />
      <SchemaAgentDrawer
        open={agentOpen}
        onClose={() => setAgentOpen(false)}
        onOpenFullPage={() => router.navigate('app-ai')}
        sessions={data.aiSessions}
        scenes={data.scenes}
        activePresetName={activePreset?.name}
        activeStyleName={selectedStyle?.name}
        onUpdateSessions={actions.onUpdateAiSessions}
        onCreateDiagramFromPrompt={(title) =>
          actions.onCreateDiagramFile({ title, appType: 'architect' })
        }
      />

      {/* Exact Eraser Rename Dialog */}
      <Dialog open={Boolean(renameTarget)} onOpenChange={(open) => { if (!open) setRenameTarget(null); }}>
        <DialogContent className="schema-eraser-studio max-w-[400px] !rounded-[12px] p-5 bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-hairline)]">
          <DialogTitle className="text-[14.5px] font-semibold">Rename File</DialogTitle>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!renameTarget || !renameDraft.trim()) return;
              actions.onRenameScene(renameTarget.id, renameDraft.trim());
              setRenameTarget(null);
              emitCalqueToast({ title: 'File renamed', tone: 'success' });
            }}
            className="space-y-3 pt-2"
          >
            <input
              type="text"
              autoFocus
              value={renameDraft}
              onChange={(e) => setRenameDraft(e.target.value)}
              className="w-full h-9 px-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] focus:outline-none focus:border-[var(--accent-blue)]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                className="h-8 px-3 rounded-[6px] border border-[var(--border-default)] text-[12px] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-8 px-3 rounded-[6px] bg-[var(--accent-blue)] text-white text-[12px] font-semibold cursor-pointer"
              >
                Save
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete File Confirmation Dialog */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
        <DialogContent
          data-testid="schema-delete-file-dialog"
          className={`${data.theme === 'dark' ? 'schema-eraser-studio dark' : 'schema-eraser-studio'} max-w-[420px] !rounded-[12px] p-5 bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-hairline)]`}
        >
          <DialogTitle className="text-[15px] font-semibold">
            Delete &ldquo;{deleteTarget?.title}&rdquo;?
          </DialogTitle>
          <p className="text-[13px] leading-relaxed text-[var(--text-muted)] pt-1.5">
            This moves the file to Trash. You can undo right away or restore it later from Workspace Trash.
          </p>
          <div className="flex justify-end gap-2 pt-4">
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className="h-8 px-3 rounded-[6px] border border-[var(--border-default)] text-[12.5px] font-medium hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              data-testid="schema-confirm-delete-file-btn"
              onClick={() => {
                if (!deleteTarget) return;
                const target = deleteTarget;
                setDeleteTarget(null);
                actions.onTrashScene(target.id);
                emitCalqueToast({
                  title: `Moved "${target.title}" to Trash`,
                  tone: 'info',
                  action: {
                    label: 'Undo',
                    onClick: () => actions.onTrashScene(target.id, true),
                  },
                });
              }}
              className="h-8 px-3.5 rounded-[6px] bg-[var(--accent-red)] text-white text-[12.5px] font-semibold hover:opacity-90 cursor-pointer"
            >
              Delete
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Exact Eraser Move File Dialog */}
      <Dialog open={Boolean(moveTarget)} onOpenChange={(open) => { if (!open) setMoveTarget(null); }}>
        <DialogContent className="schema-eraser-studio max-w-[400px] !rounded-[12px] p-5 bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-hairline)]">
          <DialogTitle className="text-[14.5px] font-semibold">Move to Folder</DialogTitle>
          <div className="space-y-1.5 pt-2 max-h-[260px] overflow-y-auto">
            {data.folders.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setMoveFolderId(f.id)}
                className={`w-full h-9 px-3 rounded-[6px] flex items-center gap-2 text-[13px] cursor-pointer text-left ${
                  moveFolderId === f.id
                    ? 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] font-semibold'
                    : 'hover:bg-[var(--bg-subtle)]'
                }`}
              >
                <Folder className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{f.name}</span>
              </button>
            ))}
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <button
              type="button"
              onClick={() => setMoveTarget(null)}
              className="h-8 px-3 rounded-[6px] border border-[var(--border-default)] text-[12px] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                if (!moveTarget || !moveFolderId) return;
                actions.onMoveSceneToFolder(moveTarget.id, moveFolderId);
                setMoveTarget(null);
                emitCalqueToast({ title: 'File moved', tone: 'success' });
              }}
              className="h-8 px-3 rounded-[6px] bg-[var(--accent-blue)] text-white text-[12px] font-semibold cursor-pointer"
            >
              Move
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Exact Eraser Bottom-Right Floating `?` Help Button */}
      <button
        type="button"
        aria-label="Keyboard shortcuts and help"
        data-testid="schema-floating-help-btn"
        onClick={() => setShortcutsOpen(true)}
        className="hidden sm:flex fixed bottom-4 right-4 w-9 h-9 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] shadow-[var(--shadow-float)] items-center justify-center text-[var(--text-variant)] cursor-pointer z-30"
      >
        <HelpCircle className="w-4 h-4" aria-hidden="true" />
      </button>

      <SchemaShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
      <SchemaSettingsModal
        open={settingsOpen}
        initialTab={settingsTab}
        onClose={() => setSettingsOpen(false)}
        data={data}
        actions={actions}
      />
    </div>
  );
}
