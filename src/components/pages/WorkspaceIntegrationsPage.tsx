import React, { useCallback, useEffect, useState } from 'react';
import type {
  WorkspaceRouterContext,
  WorkspaceSharedActions,
  WorkspaceSharedData,
} from './workspacePageTypes';
import { AppWorkspaceShell } from '../layout/AppWorkspaceShell';
import { HdIntegrationBadge, HdNavBadge } from '../icons/HdUiIcons';
import { authorizedFetch } from '../../services/clientAuth';
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Frame,
  FrameDescription,
  FrameHeader,
  FramePanel,
  FrameTitle,
  SkeletonCardGrid,
  emitCalqueToast,
} from '../ui';
import { Cpu } from 'lucide-react';

interface WorkspaceIntegrationsPageProps {
  router: WorkspaceRouterContext;
  data: WorkspaceSharedData;
  actions: WorkspaceSharedActions;
}

interface ProviderCap {
  id: string;
  label: string;
  configured: boolean;
  model?: string;
}

interface OAuthProviderStatus {
  configured: boolean;
  connected: boolean;
  callbackPath?: string;
}

export function WorkspaceIntegrationsPage({
  router,
  data,
  actions,
}: WorkspaceIntegrationsPageProps) {
  const [providers, setProviders] = useState<ProviderCap[]>([]);
  const [oauthProviders, setOauthProviders] = useState<Record<string, OAuthProviderStatus>>({});
  const [loadingCaps, setLoadingCaps] = useState(true);
  const [capsError, setCapsError] = useState<string | null>(null);
  const [exportingBackup, setExportingBackup] = useState(false);
  const [connectingGithub, setConnectingGithub] = useState(false);

  const loadCapabilities = useCallback(async () => {
    setLoadingCaps(true);
    setCapsError(null);
    try {
      const [capsRes, oauthRes] = await Promise.all([
        authorizedFetch('/api/ai/capabilities'),
        authorizedFetch('/api/oauth/status').catch(() => null),
      ]);
      if (!capsRes.ok) {
        throw new Error(`Capabilities endpoint returned HTTP ${capsRes.status}.`);
      }
      const res = (await capsRes.json()) as { providers?: ProviderCap[] };
      setProviders(Array.isArray(res?.providers) ? res.providers : []);
      if (oauthRes && oauthRes.ok) {
        const oauthJson = (await oauthRes.json()) as {
          providers?: Record<string, OAuthProviderStatus>;
        };
        if (oauthJson?.providers && typeof oauthJson.providers === 'object') {
          setOauthProviders(oauthJson.providers);
        }
      }
    } catch (err) {
      setCapsError(
        err instanceof Error ? err.message : 'Unable to query server AI capabilities.'
      );
    } finally {
      setLoadingCaps(false);
    }
  }, []);

  const handleConnectGithub = async () => {
    setConnectingGithub(true);
    try {
      const r = await authorizedFetch('/api/oauth/github/url');
      const json = (await r.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!r.ok || !json.url) {
        throw new Error(json.error || `GitHub OAuth URL failed (HTTP ${r.status}).`);
      }
      window.location.href = json.url;
    } catch (err) {
      emitCalqueToast({
        title: 'GitHub connection failed',
        description: err instanceof Error ? err.message : 'Could not start GitHub OAuth.',
        tone: 'danger',
      });
      setConnectingGithub(false);
    }
  };

  useEffect(() => {
    void loadCapabilities();
  }, [loadCapabilities]);

  const handleExportBackup = async () => {
    setExportingBackup(true);
    try {
      await actions.onDownloadFullVaultBackup();
      emitCalqueToast({
        title: 'Exported full vault backup',
        tone: 'success',
      });
    } catch (err) {
      emitCalqueToast({
        title: 'Backup export failed',
        description: err instanceof Error ? err.message : 'Could not export local vault.',
        tone: 'danger',
      });
    } finally {
      setExportingBackup(false);
    }
  };

  return (
    <AppWorkspaceShell
      router={router}
      data={data}
      actions={actions}
      breadcrumbs={[
        { label: 'Workspace', onClick: () => router.navigate('app-home') },
        { label: 'Integrations' },
      ]}
    >
      <div
        data-testid="page-app-integrations"
        className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-8"
      >
        <div className="border-b border-[var(--velum-border)] pb-4 space-y-1">
          <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-[var(--velum-ink)]">
            Integrations
          </h1>
          <p className="text-[13px] text-[var(--velum-ink-muted)]">
            Server-side AI provider status, vault export, and external workflow adapters.
          </p>
        </div>

        {data.workspaceLoadError ? (
          <ErrorState
            title="Unable to load workspace integrations"
            message={data.workspaceLoadError}
            onRetry={actions.onRetryWorkspaceLoad}
          />
        ) : data.isWorkspaceHydrating ? (
          <SkeletonCardGrid count={4} columnsClass="grid-cols-1 md:grid-cols-2" />
        ) : (
          <>
            {/* Live AI Providers (ReUI Frame) */}
            <Frame spacing="sm">
              <FrameHeader className="flex-row flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5 min-w-0">
                  <FrameTitle className="inline-flex items-center gap-2">
                    <HdIntegrationBadge kind="cpu" configured size={18} />
                    <span>Server-Side AI Providers</span>
                  </FrameTitle>
                  <FrameDescription>
                    Managed via server environment variables
                  </FrameDescription>
                </div>
                <Badge variant={providers.some((p) => p.configured) ? 'success' : 'neutral'}>
                  {providers.filter((p) => p.configured).length}/{providers.length} active
                </Badge>
              </FrameHeader>
              <FramePanel className="p-0">
                {loadingCaps ? (
                  <div className="p-4">
                    <SkeletonCardGrid count={3} columnsClass="grid-cols-1 md:grid-cols-3" />
                  </div>
                ) : capsError ? (
                  <div className="p-4">
                    <ErrorState
                      compact
                      title="Unable to verify server AI providers"
                      message={capsError}
                      onRetry={() => void loadCapabilities()}
                    />
                  </div>
                ) : providers.length === 0 ? (
                  <div className="p-4">
                    <EmptyState
                      compact
                      icon={<Cpu className="w-5 h-5" />}
                      title="No server AI providers configured"
                      description={
                        <>
                          Configure <code className="font-mono">GEMINI_API_KEY</code>,{' '}
                          <code className="font-mono">OPENAI_API_KEY</code>, or{' '}
                          <code className="font-mono">ANTHROPIC_API_KEY</code> on the Express backend to enable live AI generation.
                        </>
                      }
                      actionLabel="Retry Check"
                      onAction={() => void loadCapabilities()}
                    />
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--velum-border)]">
                    {providers.map((p) => (
                      <div
                        key={p.id}
                        className="py-3 px-4 flex items-center justify-between gap-4 hover:bg-[var(--velum-surface-subtle)]/60 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <HdIntegrationBadge kind="cpu" configured={p.configured} size={22} />
                          <div className="min-w-0">
                            <div className="text-[13px] font-medium text-[var(--velum-ink)] truncate">
                              {p.label}
                            </div>
                            <div className="text-[12px] text-[var(--velum-ink-muted)] truncate">
                              {p.model || (p.configured ? 'Ready' : 'Environment key missing')}
                            </div>
                          </div>
                        </div>
                        <Badge variant={p.configured ? 'success' : 'neutral'} className="shrink-0">
                          <span
                            className="w-1.5 h-1.5 rounded-full"
                            style={{
                              backgroundColor: p.configured ? 'var(--velum-success)' : 'var(--velum-ink-muted)',
                            }}
                            aria-hidden="true"
                          />
                          <span>{p.configured ? 'Configured' : 'Not configured'}</span>
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </FramePanel>
            </Frame>

            {/* External Engineering Adapters (ReUI Frame) */}
            <Frame spacing="sm">
              <FrameHeader>
                <FrameTitle className="inline-flex items-center gap-2">
                  <HdNavBadge id="integrations" size={18} />
                  <span>Engineering &amp; Storage Adapters</span>
                </FrameTitle>
                <FrameDescription>
                  Vault backups, repository sync, MCP routes, and issue webhooks
                </FrameDescription>
              </FrameHeader>
              <FramePanel className="p-0">
                <div className="divide-y divide-[var(--velum-border)]">
                  <div className="py-3 px-4 flex items-center justify-between gap-4 hover:bg-[var(--velum-surface-subtle)]/60 transition-colors">
                    <div className="flex items-start gap-3 min-w-0">
                      <HdIntegrationBadge kind="backup" size={22} className="mt-0.5" />
                      <div className="space-y-0.5 min-w-0">
                        <div className="text-[13px] font-medium text-[var(--velum-ink)] truncate">
                          Local Vault Backup (.json)
                        </div>
                        <p className="text-[12px] text-[var(--velum-ink-muted)] leading-relaxed tabular-nums">
                          Export all scenes, folders, libraries, and project metadata ({data.vaultSizeLabel}).
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={exportingBackup}
                      onClick={() => void handleExportBackup()}
                      className="shrink-0"
                    >
                      Export
                    </Button>
                  </div>

                  <div className="py-3 px-4 flex items-center justify-between gap-4 hover:bg-[var(--velum-surface-subtle)]/60 transition-colors">
                    <div className="flex items-start gap-3 min-w-0">
                      <HdIntegrationBadge kind="github" size={22} className="mt-0.5" />
                      <div className="space-y-0.5 min-w-0">
                        <div className="text-[13px] font-medium text-[var(--velum-ink)] truncate">
                          GitHub Repository Sync
                        </div>
                        <p className="text-[12px] text-[var(--velum-ink-muted)] leading-relaxed">
                          {oauthProviders.github?.connected
                            ? 'Connected via OAuth — ready to sync repositories and diagrams.'
                            : oauthProviders.github?.configured
                            ? 'GitHub OAuth app credentials loaded. Sign in once to authorize repo sync.'
                            : 'Requires GitHub OAuth app credentials configured on the server.'}
                        </p>
                      </div>
                    </div>
                    {oauthProviders.github?.connected ? (
                      <Badge variant="success" className="shrink-0">
                        Connected
                      </Badge>
                    ) : oauthProviders.github?.configured ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        loading={connectingGithub}
                        onClick={() => void handleConnectGithub()}
                        className="shrink-0"
                      >
                        Connect GitHub
                      </Button>
                    ) : (
                      <Badge variant="warning" className="shrink-0">
                        Setup required
                      </Badge>
                    )}
                  </div>

                  <div className="py-3 px-4 flex items-center justify-between gap-4 hover:bg-[var(--velum-surface-subtle)]/60 transition-colors">
                    <div className="flex items-start gap-3 min-w-0">
                      <HdIntegrationBadge kind="mcp" size={22} className="mt-0.5" />
                      <div className="space-y-0.5 min-w-0">
                        <div className="text-[13px] font-medium text-[var(--velum-ink)] truncate">
                          Express MCP Endpoint
                        </div>
                        <p className="text-[12px] text-[var(--velum-ink-muted)] leading-relaxed">
                          Built-in workspace API routes for listing scenes, inspecting topology, and AI sessions.
                        </p>
                      </div>
                    </div>
                    <Badge variant="mono" className="shrink-0">
                      /api/mcp
                    </Badge>
                  </div>

                  {(() => {
                    const trackerKeys = ['jira', 'linear', 'slack', 'notion', 'confluence'];
                    const connectedTrackers = trackerKeys.filter((k) => oauthProviders[k]?.connected);
                    const configuredTrackers = trackerKeys.filter((k) => oauthProviders[k]?.configured);
                    return (
                      <div className="py-3 px-4 flex items-center justify-between gap-4 hover:bg-[var(--velum-surface-subtle)]/60 transition-colors">
                        <div className="flex items-start gap-3 min-w-0">
                          <HdIntegrationBadge kind="webhook" size={22} className="mt-0.5" />
                          <div className="space-y-0.5 min-w-0">
                            <div className="text-[13px] font-medium text-[var(--velum-ink)] truncate">
                              Issue Trackers &amp; Webhooks
                            </div>
                            <p className="text-[12px] text-[var(--velum-ink-muted)] leading-relaxed">
                              {connectedTrackers.length > 0
                                ? `Connected: ${connectedTrackers.join(', ')}.`
                                : configuredTrackers.length > 0
                                ? `Configured (ready to connect): ${configuredTrackers.join(', ')}.`
                                : 'Export structured tasks to Jira, Linear, or GitHub Issues from inside any editor file.'}
                            </p>
                          </div>
                        </div>
                        <Badge
                          variant={
                            connectedTrackers.length > 0
                              ? 'success'
                              : configuredTrackers.length > 0
                              ? 'accent'
                              : 'neutral'
                          }
                          className="shrink-0"
                        >
                          {connectedTrackers.length > 0
                            ? `${connectedTrackers.length} connected`
                            : configuredTrackers.length > 0
                            ? 'Ready to connect'
                            : 'Not connected'}
                        </Badge>
                      </div>
                    );
                  })()}
                </div>
              </FramePanel>
            </Frame>
          </>
        )}
      </div>
    </AppWorkspaceShell>
  );
}
