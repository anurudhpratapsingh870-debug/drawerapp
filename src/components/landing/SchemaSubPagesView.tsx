import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bot,
  Briefcase,
  Building2,
  Check,
  Cloud,
  Code2,
  Copy,
  Cpu,
  ExternalLink,
  FileText,
  GitPullRequest,
  Layers,
  Map as MapIcon,
  Network,
  Play,
  Plug,
  RefreshCw,
  Shield,
  Sparkles,
  Terminal,
  Unplug,
} from 'lucide-react';
import {
  ALL_SCHEMA_MENU_ENTRIES,
  SCHEMA_AGENT_ENTRIES,
  SCHEMA_PRODUCT_ENTRIES,
  SCHEMA_SOLUTION_DETAILS,
  SCHEMA_SOLUTION_ENTRIES,
  type SchemaMenuEntry,
} from '../../data/schemaCatalog';
import type { ActiveAppView } from '../MarketingChrome';
import type { WorkspaceProductLens } from '../../utils/suiteRouting';

interface IntegrationCatalogItem {
  id: 'github' | 'notion' | 'confluence' | 'vscode';
  name: string;
  category: string;
  description: string;
  configured: boolean;
  connected: boolean;
  accountLabel: string | null;
  scaffoldPath?: string;
  requiredEnv: string[];
  callbackUri: string | null;
  syncEndpoint: string;
}

interface McpToolItem {
  name: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
}

interface SchemaSubPagesViewProps {
  pageSlug: string;
  onNavigate: (
    view: ActiveAppView,
    options?: { workspaceLens?: WorkspaceProductLens; resourceId?: string }
  ) => void;
  onLaunchBlankSchema: (opts?: { mode?: 'split' | 'canvas' | 'document'; starterDsl?: string; title?: string }) => void;
}

const DEFAULT_API_DSL = `title Payment Service Architecture
Client [color: white] {
  Web App [icon: globe]
}
Backend [color: white] {
  API Gateway [icon: gateway]
  Payments API [icon: server]
  Ledger DB [icon: database]
}
Web App > API Gateway: HTTPS
API Gateway > Payments API: gRPC
Payments API > Ledger DB: SQL`;

function renderEntryIcon(name: SchemaMenuEntry['iconName'], size = 16) {
  switch (name) {
    case 'sparkles': return <Sparkles size={size} strokeWidth={1.75} />;
    case 'map': return <MapIcon size={size} strokeWidth={1.75} />;
    case 'git-pull-request': return <GitPullRequest size={size} strokeWidth={1.75} />;
    case 'code-2': return <Code2 size={size} strokeWidth={1.75} />;
    case 'file-text': return <FileText size={size} strokeWidth={1.75} />;
    case 'plug': return <Plug size={size} strokeWidth={1.75} />;
    case 'building-2': return <Building2 size={size} strokeWidth={1.75} />;
    case 'layers': return <Layers size={size} strokeWidth={1.75} />;
    case 'shield': return <Shield size={size} strokeWidth={1.75} />;
    case 'cloud': return <Cloud size={size} strokeWidth={1.75} />;
    case 'network': return <Network size={size} strokeWidth={1.75} />;
    case 'briefcase': return <Briefcase size={size} strokeWidth={1.75} />;
    case 'bot': return <Bot size={size} strokeWidth={1.75} />;
    case 'cpu': return <Cpu size={size} strokeWidth={1.75} />;
    case 'book-open': return <BookOpen size={size} strokeWidth={1.75} />;
  }
}

async function fetchGuestBearerToken(): Promise<string | null> {
  try {
    const resp = await fetch('/api/auth/guest', { method: 'POST' });
    if (!resp.ok) return null;
    const json = (await resp.json()) as { token?: string };
    return typeof json.token === 'string' ? json.token : null;
  } catch {
    return null;
  }
}

export function SchemaSubPagesView({
  pageSlug,
  onNavigate,
  onLaunchBlankSchema,
}: SchemaSubPagesViewProps) {
  const entry =
    ALL_SCHEMA_MENU_ENTRIES.find((e) => e.slug === pageSlug) || SCHEMA_PRODUCT_ENTRIES[0];
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Diagramming API live playground state
  const [dslInput, setDslInput] = useState(DEFAULT_API_DSL);
  const [renderLoading, setRenderLoading] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [renderedSvg, setRenderedSvg] = useState<string | null>(null);
  const [renderStats, setRenderStats] = useState<{ nodes: number; edges: number; groups: number } | null>(null);

  // Integrations catalog state (real live server response)
  const [integrations, setIntegrations] = useState<IntegrationCatalogItem[] | null>(null);
  const [integrationsError, setIntegrationsError] = useState<string | null>(null);
  const [integrationsActionMsg, setIntegrationsActionMsg] = useState<string | null>(null);
  const [syncTargetRepo, setSyncTargetRepo] = useState('');
  const [syncParentId, setSyncParentId] = useState('');

  // Eraserbot dry-run tester state
  const [testPathsInput, setTestPathsInput] = useState('infra/vpc.tf\nsrc/api/router.ts');
  const [monitorTestResult, setMonitorTestResult] = useState<string | null>(null);
  const [monitorTestError, setMonitorTestError] = useState<string | null>(null);
  const [monitorTesting, setMonitorTesting] = useState(false);

  // MCP live explorer state
  const [mcpTools, setMcpTools] = useState<McpToolItem[] | null>(null);
  const [mcpError, setMcpError] = useState<string | null>(null);
  const [mcpLoading, setMcpLoading] = useState(false);

  const copyText = useCallback((id: string, value: string) => {
    void navigator.clipboard?.writeText(value);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
  }, []);

  const loadIntegrations = useCallback(async () => {
    setIntegrationsError(null);
    try {
      const resp = await fetch('/api/integrations/catalog', { credentials: 'include' });
      const data = (await resp.json()) as { ok?: boolean; integrations?: IntegrationCatalogItem[]; error?: string };
      if (!resp.ok || !data.ok || !Array.isArray(data.integrations)) {
        setIntegrationsError(data.error || `HTTP ${resp.status}`);
        return;
      }
      setIntegrations(data.integrations);
    } catch (err) {
      setIntegrationsError(err instanceof Error ? err.message : 'Unable to reach /api/integrations/catalog');
    }
  }, []);

  const runLiveRender = useCallback(async (sourceCode: string) => {
    setRenderLoading(true);
    setRenderError(null);
    try {
      const token = await fetchGuestBearerToken();
      const resp = await fetch('/api/diagramming/render', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          code: sourceCode,
          diagramType: 'cloud-architecture-diagram',
          theme: 'light',
          format: 'json',
        }),
      });
      const json = (await resp.json()) as {
        ok?: boolean;
        svg?: string;
        stats?: { nodes: number; edges: number; groups: number };
        error?: string;
      };
      if (!resp.ok || !json.ok || !json.svg) {
        setRenderError(json.error || `Render failed (HTTP ${resp.status})`);
        setRenderedSvg(null);
        return;
      }
      setRenderedSvg(json.svg);
      setRenderStats(json.stats || null);
    } catch (err) {
      setRenderError(err instanceof Error ? err.message : 'Network error calling /api/diagramming/render');
    } finally {
      setRenderLoading(false);
    }
  }, []);

  const loadLiveMcpTools = useCallback(async () => {
    setMcpLoading(true);
    setMcpError(null);
    try {
      const token = await fetchGuestBearerToken();
      const resp = await fetch('/api/mcp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
      });
      const json = (await resp.json()) as {
        result?: { tools?: McpToolItem[] };
        error?: { message?: string };
      };
      if (!resp.ok || json.error || !json.result?.tools) {
        setMcpError(json.error?.message || `HTTP ${resp.status}`);
        return;
      }
      setMcpTools(json.result.tools);
    } catch (err) {
      setMcpError(err instanceof Error ? err.message : 'Unable to query /api/mcp');
    } finally {
      setMcpLoading(false);
    }
  }, []);

  useEffect(() => {
    if (pageSlug === 'product/integrations') {
      void loadIntegrations();
    }
    if (pageSlug === 'product/diagramming-api' || pageSlug === 'product/ai-diagrams') {
      void runLiveRender(DEFAULT_API_DSL);
    }
    if (pageSlug === 'docs/mcp' || pageSlug === 'agent-integrations' || pageSlug === 'mcp-catalog') {
      void loadLiveMcpTools();
    }
  }, [pageSlug, loadIntegrations, runLiveRender, loadLiveMcpTools]);

  const handleConnectOAuth = async (provider: 'github' | 'notion' | 'confluence') => {
    setIntegrationsActionMsg(null);
    try {
      const resp = await fetch(`/api/oauth/${provider}/url`, { credentials: 'include' });
      const data = (await resp.json()) as { ok?: boolean; url?: string; error?: string };
      if (!resp.ok || !data.ok || !data.url) {
        setIntegrationsActionMsg(data.error || `OAuth unavailable for ${provider}.`);
        return;
      }
      window.open(data.url, `calque-oauth-${provider}`, 'width=640,height=740');
      setIntegrationsActionMsg(`Opened ${provider} authorization window. Refresh status after completing.`);
    } catch (err) {
      setIntegrationsActionMsg(err instanceof Error ? err.message : 'OAuth start failed.');
    }
  };

  const handleDisconnectOAuth = async (provider: 'github' | 'notion' | 'confluence') => {
    setIntegrationsActionMsg(null);
    try {
      const resp = await fetch(`/api/oauth/${provider}/logout`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });
      if (!resp.ok) {
        setIntegrationsActionMsg(`Disconnect failed (HTTP ${resp.status}).`);
        return;
      }
      setIntegrationsActionMsg(`Disconnected ${provider}.`);
      await loadIntegrations();
    } catch (err) {
      setIntegrationsActionMsg(err instanceof Error ? err.message : 'Disconnect failed.');
    }
  };

  const handleTestSync = async (provider: 'github' | 'notion' | 'confluence') => {
    setIntegrationsActionMsg(null);
    try {
      const token = await fetchGuestBearerToken();
      const body =
        provider === 'github'
          ? { repo: syncTargetRepo.trim(), path: 'docs/architecture.md', content: '# Architecture\n\nSynced from Calque Schema.' }
          : provider === 'notion'
            ? { parentPageId: syncParentId.trim(), title: 'Architecture RFC', content: 'Synced from Calque Schema.' }
            : { spaceId: syncParentId.trim(), title: 'Architecture RFC', content: 'Synced from Calque Schema.' };
      const resp = await fetch(`/api/integrations/${provider}/sync`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(body),
      });
      const json = (await resp.json().catch(() => ({}))) as { ok?: boolean; error?: string; url?: string | null };
      if (!resp.ok || !json.ok) {
        setIntegrationsActionMsg(json.error || `Sync returned HTTP ${resp.status}`);
        return;
      }
      setIntegrationsActionMsg(`Synced to ${provider}${json.url ? `: ${json.url}` : '.'}`);
    } catch (err) {
      setIntegrationsActionMsg(err instanceof Error ? err.message : 'Sync failed.');
    }
  };

  const handleMonitorDryRun = async () => {
    setMonitorTesting(true);
    setMonitorTestError(null);
    setMonitorTestResult(null);
    try {
      const token = await fetchGuestBearerToken();
      const changedFiles = testPathsInput
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
      const resp = await fetch('/api/schema/monitors/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ changedFiles }),
      });
      const json = (await resp.json()) as { ok?: boolean; matchedCount?: number; matches?: Array<{ name: string; repo: string }>; error?: string };
      if (!resp.ok || !json.ok) {
        setMonitorTestError(json.error || `HTTP ${resp.status}`);
        return;
      }
      if (!json.matchedCount) {
        setMonitorTestResult('0 active PR monitors matched those paths. Create one in Schema Dashboard -> Eraserbot.');
      } else {
        setMonitorTestResult(`Matched ${json.matchedCount} monitor(s): ${(json.matches || []).map((m) => `${m.name} (${m.repo})`).join(', ')}`);
      }
    } catch (err) {
      setMonitorTestError(err instanceof Error ? err.message : 'Failed to test monitor paths.');
    } finally {
      setMonitorTesting(false);
    }
  };

  const solutionDetail = SCHEMA_SOLUTION_DETAILS[pageSlug];
  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3099';

  const mcpConfigs = [
    {
      id: 'claude-desktop',
      label: 'Claude Desktop',
      file: 'claude_desktop_config.json',
      json: JSON.stringify(
        { mcpServers: { 'calque-schema': { url: `${origin}/api/mcp`, headers: { Authorization: 'Bearer <SCHEMA_API_TOKEN>' } } } },
        null,
        2
      ),
    },
    {
      id: 'cursor',
      label: 'Cursor',
      file: '.cursor/mcp.json',
      json: JSON.stringify(
        { mcpServers: { 'calque-schema': { url: `${origin}/api/mcp`, headers: { Authorization: 'Bearer <SCHEMA_API_TOKEN>' } } } },
        null,
        2
      ),
    },
    {
      id: 'vscode',
      label: 'VS Code Copilot',
      file: '.vscode/mcp.json',
      json: JSON.stringify(
        { servers: { 'calque-schema': { type: 'http', url: `${origin}/api/mcp`, headers: { Authorization: 'Bearer <SCHEMA_API_TOKEN>' } } } },
        null,
        2
      ),
    },
    {
      id: 'windsurf',
      label: 'Windsurf',
      file: '~/.codeium/windsurf/mcp_config.json',
      json: JSON.stringify(
        { mcpServers: { 'calque-schema': { serverUrl: `${origin}/api/mcp`, headers: { Authorization: 'Bearer <SCHEMA_API_TOKEN>' } } } },
        null,
        2
      ),
    },
  ];

  const siblingNav =
    entry.category === 'product'
      ? SCHEMA_PRODUCT_ENTRIES
      : entry.category === 'solutions'
        ? SCHEMA_SOLUTION_ENTRIES
        : SCHEMA_AGENT_ENTRIES;

  return (
    <main
      className="schema-eraser-studio min-h-[calc(100vh-64px)] bg-[var(--bg-page)] text-[var(--text-primary)]"
      style={{ fontFamily: 'var(--font-ui)' }}
    >
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-10 sm:py-14 space-y-10">
        {/* Top breadcrumb */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-6">
          <div className="space-y-3 max-w-2xl">
            <button
              type="button"
              onClick={() => onNavigate('product-architect')}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
            >
              <ArrowLeft size={14} />
              <span>Back to Calque Schema</span>
            </button>
            <div className="flex items-center gap-2.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
              <span className="inline-flex items-center justify-center w-6 h-6 rounded-[6px] bg-[var(--bg-subtle)] text-[var(--text-primary)]">
                {renderEntryIcon(entry.iconName, 14)}
              </span>
              <span>{entry.category === 'agents' ? 'Agents & MCP' : entry.category}</span>
            </div>
            <h1 className="text-[28px] sm:text-[36px] font-semibold tracking-[-0.025em] leading-[1.15] text-[var(--text-primary)]">
              {entry.label}
            </h1>
            <p className="text-[15px] sm:text-[16px] leading-[1.6] text-[var(--text-muted)]">
              {solutionDetail ? solutionDetail.subtitle : entry.tagline}
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onLaunchBlankSchema({ mode: pageSlug === 'product/ai-documents' ? 'split' : 'canvas' })}
              className="h-10 px-4 rounded-[8px] bg-[var(--bg-inverse)] text-[var(--text-on-inverse)] text-[13.5px] font-medium inline-flex items-center gap-2 cursor-pointer hover:opacity-90 transition-opacity"
            >
              <span>Open blank canvas</span>
              <ArrowRight size={15} />
            </button>
          </div>
        </div>

        {/* Category sub-nav pills */}
        <nav aria-label="Schema section pages" className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {siblingNav.map((item) => {
            const active = item.slug === pageSlug;
            return (
              <button
                key={item.slug}
                type="button"
                onClick={() => onNavigate('schema-page', { workspaceLens: 'architect', resourceId: item.slug })}
                className={`h-9 px-3.5 rounded-[8px] text-[13px] font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-2 border cursor-pointer transition-colors ${
                  active
                    ? 'bg-[var(--bg-inverse)] text-[var(--text-on-inverse)] border-[var(--bg-inverse)]'
                    : 'bg-[var(--bg-surface)] text-[var(--text-variant)] border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)]'
                }`}
              >
                {renderEntryIcon(item.iconName, 14)}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* PAGE: Diagramming API or AI Diagrams */}
        {(pageSlug === 'product/diagramming-api' || pageSlug === 'product/ai-diagrams') && (
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[15px] font-semibold">Live DSL → SVG Playground</h2>
                <span className="font-mono text-[12px] text-[var(--text-muted)]">POST /api/diagramming/render</span>
              </div>
              <textarea
                aria-label="Diagram DSL input"
                value={dslInput}
                onChange={(e) => setDslInput(e.target.value)}
                rows={10}
                className="w-full rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3 font-mono text-[13px] leading-[1.55] text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-blue)]"
              />
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={renderLoading}
                  onClick={() => void runLiveRender(dslInput)}
                  className="h-9 px-3.5 rounded-[8px] bg-[var(--bg-inverse)] text-[var(--text-on-inverse)] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Play size={14} />
                  <span>{renderLoading ? 'Rendering…' : 'Render via API'}</span>
                </button>
                <a
                  href="/api/diagramming/openapi.json"
                  target="_blank"
                  rel="noreferrer"
                  className="h-9 px-3.5 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] font-medium inline-flex items-center gap-1.5 hover:bg-[var(--bg-subtle)]"
                >
                  <span>OpenAPI 3.1 JSON</span>
                  <ExternalLink size={13} />
                </a>
                <button
                  type="button"
                  onClick={() => onLaunchBlankSchema({ mode: 'canvas', starterDsl: dslInput, title: 'API Diagram' })}
                  className="h-9 px-3.5 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer hover:bg-[var(--bg-subtle)]"
                >
                  <span>Open in Schema</span>
                </button>
              </div>
              {renderError && (
                <div role="alert" className="rounded-[8px] border border-[var(--accent-red)]/30 bg-[var(--accent-red)]/5 px-3 py-2 text-[13px] text-[var(--accent-red)]">
                  {renderError}
                </div>
              )}
            </div>

            <div className="rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 flex flex-col gap-3 min-h-[340px]">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[15px] font-semibold">Live SVG Output</h2>
                {renderStats && (
                  <span className="tabular-nums text-[12px] text-[var(--text-muted)]">
                    {renderStats.nodes} nodes · {renderStats.edges} edges · {renderStats.groups} groups
                  </span>
                )}
              </div>
              <div className="flex-1 rounded-[8px] border border-[var(--border-hairline)] bg-[#ffffff] p-4 flex items-center justify-center overflow-auto">
                {renderLoading && !renderedSvg ? (
                  <div className="text-[13px] text-[var(--text-muted)]">Rendering diagram…</div>
                ) : renderedSvg ? (
                  <div
                    className="w-full [&_svg]:max-w-full [&_svg]:h-auto"
                    dangerouslySetInnerHTML={{ __html: renderedSvg }}
                  />
                ) : (
                  <div className="text-[13px] text-[var(--text-muted)]">Click “Render via API” to preview SVG output.</div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* PAGE: Integrations (GitHub, Notion, Confluence, VS Code) */}
        {pageSlug === 'product/integrations' && (
          <section className="space-y-6">
            {integrationsActionMsg && (
              <div role="status" className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-4 py-3 text-[13px] text-[var(--text-primary)]">
                {integrationsActionMsg}
              </div>
            )}
            {integrationsError && (
              <div role="alert" className="rounded-[8px] border border-[var(--accent-red)]/30 bg-[var(--accent-red)]/5 px-4 py-3 text-[13px] text-[var(--accent-red)] flex items-center justify-between gap-3">
                <span>{integrationsError}</span>
                <button
                  type="button"
                  onClick={() => void loadIntegrations()}
                  className="h-8 px-3 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-[13px] cursor-pointer"
                >
                  Retry
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {(integrations || []).map((item) => (
                <div
                  key={item.id}
                  className="rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <h2 className="text-[16px] font-semibold">{item.name}</h2>
                      <p className="text-[12px] font-medium text-[var(--text-muted)]">{item.category}</p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[12px] font-medium border ${
                        item.connected
                          ? 'border-[var(--accent-green)]/40 bg-[var(--accent-green-soft)] text-[var(--accent-green)]'
                          : item.configured
                            ? 'border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                            : 'border-[var(--accent-amber)]/40 bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                      }`}
                    >
                      {item.id === 'vscode'
                        ? 'Scaffold ready'
                        : item.connected
                          ? `Connected${item.accountLabel ? ` · ${item.accountLabel}` : ''}`
                          : item.configured
                            ? 'Ready to connect'
                            : 'Missing env keys'}
                    </span>
                  </div>

                  <p className="text-[13.5px] leading-[1.55] text-[var(--text-muted)]">{item.description}</p>

                  {item.requiredEnv.length > 0 && (
                    <div className="rounded-[8px] bg-[var(--bg-subtle)] px-3 py-2.5 space-y-1">
                      <div className="text-[12px] font-medium text-[var(--text-variant)]">Server env keys</div>
                      <code className="block font-mono text-[12px] text-[var(--text-muted)] break-all">
                        {item.requiredEnv.join(' · ')}
                      </code>
                      {item.callbackUri && (
                        <code className="block font-mono text-[12px] text-[var(--text-muted)] break-all">
                          Callback: {item.callbackUri}
                        </code>
                      )}
                    </div>
                  )}

                  {item.id === 'vscode' ? (
                    <div className="rounded-[8px] bg-[var(--bg-subtle)] px-3 py-2.5 font-mono text-[12px] text-[var(--text-primary)] space-y-1">
                      <div>cd {item.scaffoldPath}</div>
                      <div>npm install && npm run compile</div>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {item.id === 'github' && (
                        <input
                          type="text"
                          aria-label="GitHub repository owner/name"
                          placeholder="owner/repo (optional for test sync)"
                          value={syncTargetRepo}
                          onChange={(e) => setSyncTargetRepo(e.target.value)}
                          className="w-full h-9 px-3 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-page)] text-[13px]"
                        />
                      )}
                      {(item.id === 'notion' || item.id === 'confluence') && (
                        <input
                          type="text"
                          aria-label={item.id === 'notion' ? 'Notion parent page ID' : 'Confluence space ID'}
                          placeholder={item.id === 'notion' ? 'Notion parentPageId (for test sync)' : 'Confluence spaceId (for test sync)'}
                          value={syncParentId}
                          onChange={(e) => setSyncParentId(e.target.value)}
                          className="w-full h-9 px-3 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-page)] text-[13px]"
                        />
                      )}
                      <div className="flex flex-wrap items-center gap-2">
                        {item.connected ? (
                          <>
                            <button
                              type="button"
                              onClick={() => void handleTestSync(item.id as 'github' | 'notion' | 'confluence')}
                              className="h-9 px-3.5 rounded-[8px] bg-[var(--bg-inverse)] text-[var(--text-on-inverse)] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <RefreshCw size={13} />
                              <span>Push test doc</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDisconnectOAuth(item.id as 'github' | 'notion' | 'confluence')}
                              className="h-9 px-3.5 rounded-[8px] border border-[var(--border-default)] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer hover:bg-[var(--bg-subtle)]"
                            >
                              <Unplug size={13} />
                              <span>Disconnect</span>
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void handleConnectOAuth(item.id as 'github' | 'notion' | 'confluence')}
                            className="h-9 px-3.5 rounded-[8px] bg-[var(--bg-inverse)] text-[var(--text-on-inverse)] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Plug size={13} />
                            <span>Connect OAuth</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* PAGE: Eraserbot */}
        {pageSlug === 'product/eraserbot' && (
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
              <h2 className="text-[16px] font-semibold">GitHub PR Webhook Endpoint</h2>
              <p className="text-[14px] leading-[1.6] text-[var(--text-muted)]">
                Configure your GitHub repository webhook to POST pull request events to this server. Signatures are verified using HMAC-SHA256 when <code className="font-mono text-[12px]">GITHUB_WEBHOOK_SECRET</code> is set.
              </p>
              <div className="rounded-[8px] bg-[var(--bg-subtle)] px-3.5 py-2.5 flex items-center justify-between gap-2 font-mono text-[12px]">
                <span className="truncate">{`${origin}/api/webhooks/github/eraserbot`}</span>
                <button
                  type="button"
                  onClick={() => copyText('wh', `${origin}/api/webhooks/github/eraserbot`)}
                  className="shrink-0 h-7 px-2 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] inline-flex items-center gap-1 text-[12px] cursor-pointer"
                >
                  {copiedId === 'wh' ? <Check size={12} /> : <Copy size={12} />}
                  <span>{copiedId === 'wh' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('app-schema', { workspaceLens: 'architect', resourceId: 'eraserbot' })}
                className="h-9 px-3.5 rounded-[8px] bg-[var(--bg-inverse)] text-[var(--text-on-inverse)] text-[13px] font-medium cursor-pointer"
              >
                Manage PR Monitors in Schema
              </button>
            </div>
            <div className="rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
              <h2 className="text-[16px] font-semibold">Dry-Run Path Matcher</h2>
              <textarea
                aria-label="Changed file paths"
                value={testPathsInput}
                onChange={(e) => setTestPathsInput(e.target.value)}
                rows={4}
                className="w-full rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3 font-mono text-[13px]"
              />
              <button
                type="button"
                disabled={monitorTesting}
                onClick={() => void handleMonitorDryRun()}
                className="h-9 px-3.5 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[13px] font-medium cursor-pointer hover:bg-[var(--bg-subtle)]"
              >
                {monitorTesting ? 'Checking…' : 'Test against active monitors'}
              </button>
              {monitorTestResult && (
                <div role="status" className="text-[13px] text-[var(--text-primary)] rounded-[8px] bg-[var(--bg-subtle)] px-3 py-2">
                  {monitorTestResult}
                </div>
              )}
              {monitorTestError && (
                <div role="alert" className="text-[13px] text-[var(--accent-red)] rounded-[8px] bg-[var(--accent-red)]/5 px-3 py-2">
                  {monitorTestError}
                </div>
              )}
            </div>
          </section>
        )}

        {/* PAGE: Maps or AI Documents */}
        {(pageSlug === 'product/maps' || pageSlug === 'product/ai-documents') && (
          <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {(pageSlug === 'product/maps'
              ? [
                  { title: 'Canonical Asset Models', body: 'Track services, datastores, boundaries, owners, and SLAs in structured tables synced with diagrams.' },
                  { title: 'Visual Diffs & Proposals', body: 'Compare baseline vs. target topology before approving infrastructure changes.' },
                  { title: 'Import Real Sources', body: 'Import SQL DDL, Prisma, Terraform, OpenAPI, CSV, JSON, or YAML through Schema Data Sources.' },
                ]
              : [
                  { title: 'Split Document + Canvas', body: 'Write technical RFC Markdown beside a pure white vector diagram canvas with Alt+1 / Alt+2 / Alt+3 focus modes.' },
                  { title: 'Bidirectional Sync', body: 'Embed live Figure previews and update architecture inventory tables straight from the canvas.' },
                  { title: 'Clean Publishing', body: 'Export Markdown or publish to connected GitHub, Notion, or Confluence workspaces via OAuth.' },
                ]
            ).map((card) => (
              <div key={card.title} className="rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-2">
                <h2 className="text-[16px] font-semibold">{card.title}</h2>
                <p className="text-[14px] leading-[1.6] text-[var(--text-muted)]">{card.body}</p>
              </div>
            ))}
          </section>
        )}

        {/* PAGE: Solutions (6 architect personas) */}
        {solutionDetail && (
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5">
              <div className="space-y-3">
                <h2 className="text-[16px] font-semibold">Core workflows</h2>
                <ul className="space-y-2.5 text-[14px] leading-[1.55] text-[var(--text-variant)]">
                  {solutionDetail.workflows.map((wf) => (
                    <li key={wf} className="flex items-start gap-2.5">
                      <Check size={15} className="mt-0.5 shrink-0 text-[var(--text-primary)]" />
                      <span>{wf}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="border-t border-[var(--border-hairline)] pt-5 space-y-3">
                <h2 className="text-[16px] font-semibold">Recommended governance checks</h2>
                <ul className="space-y-2 text-[14px] leading-[1.55] text-[var(--text-muted)]">
                  {solutionDetail.governanceChecks.map((gc) => (
                    <li key={gc} className="flex items-start gap-2.5">
                      <Shield size={14} className="mt-1 shrink-0 text-[var(--text-muted)]" />
                      <span>{gc}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[16px] font-semibold">Optional starter blueprint</h2>
                <button
                  type="button"
                  onClick={() => onLaunchBlankSchema({ mode: 'canvas', starterDsl: solutionDetail.starterDsl, title: solutionDetail.title })}
                  className="h-9 px-3.5 rounded-[8px] bg-[var(--bg-inverse)] text-[var(--text-on-inverse)] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Load in Schema</span>
                  <ArrowRight size={14} />
                </button>
              </div>
              <pre className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 overflow-x-auto font-mono text-[12.5px] leading-[1.6] text-[var(--text-primary)]">
                {solutionDetail.starterDsl}
              </pre>
            </div>
          </section>
        )}

        {/* PAGE: Agents / MCP Catalog / MCP Docs */}
        {(pageSlug === 'agent-integrations' || pageSlug === 'mcp-catalog' || pageSlug === 'docs/mcp') && (
          <section className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {mcpConfigs.map((cfg) => (
                <div key={cfg.id} className="rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-[15px] font-semibold">{cfg.label}</h2>
                      <div className="font-mono text-[12px] text-[var(--text-muted)]">{cfg.file}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText(cfg.id, cfg.json)}
                      className="h-8 px-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer hover:bg-[var(--bg-subtle)]"
                    >
                      {copiedId === cfg.id ? <Check size={13} /> : <Copy size={13} />}
                      <span>{copiedId === cfg.id ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <pre className="rounded-[8px] bg-[var(--bg-subtle)] p-3 overflow-x-auto font-mono text-[12px] leading-[1.55] text-[var(--text-primary)]">
                    {cfg.json}
                  </pre>
                </div>
              ))}
            </div>

            <div className="rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Terminal size={16} />
                  <h2 className="text-[16px] font-semibold">Live MCP Tools from POST /api/mcp</h2>
                </div>
                <button
                  type="button"
                  disabled={mcpLoading}
                  onClick={() => void loadLiveMcpTools()}
                  className="h-8 px-3 rounded-[6px] border border-[var(--border-default)] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer hover:bg-[var(--bg-subtle)]"
                >
                  <RefreshCw size={13} />
                  <span>{mcpLoading ? 'Loading…' : 'Refresh tools'}</span>
                </button>
              </div>

              {mcpError && (
                <div role="alert" className="rounded-[8px] border border-[var(--accent-red)]/30 bg-[var(--accent-red)]/5 px-3 py-2 text-[13px] text-[var(--accent-red)]">
                  {mcpError}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {(mcpTools || []).map((tool) => (
                  <div key={tool.name} className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3.5 space-y-1">
                    <code className="font-mono text-[13px] font-semibold text-[var(--text-primary)]">{tool.name}</code>
                    <p className="text-[13px] leading-[1.5] text-[var(--text-muted)]">
                      {tool.description || 'Exposed by Calque MCP JSON-RPC server.'}
                    </p>
                  </div>
                ))}
                {!mcpLoading && !mcpError && mcpTools && mcpTools.length === 0 && (
                  <div className="text-[13px] text-[var(--text-muted)]">No tools returned by /api/mcp.</div>
                )}
              </div>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

export default SchemaSubPagesView;
