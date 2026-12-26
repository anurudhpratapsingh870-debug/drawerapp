import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ExcalidrawElement } from '../../types/excalidraw';
import {
  OAuthConnectionSummary,
  disconnectOAuthProvider,
  fetchOAuthAuthorizeUrl,
  fetchOAuthStatus,
  sendWorkspaceConnectorDigest,
} from '../../services/issueTrackerService';
import {
  buildGoogleDocOutlineMarkdown,
  buildGoogleSheetsCsvExport,
} from '../../utils/workspaceConnectorsEngine';
import type { OAuthProviderId } from '../../utils/serverOAuthHelpers';
import type { ObservabilitySnapshot } from '../../utils/serverObservability';
import { authorizedFetch } from '../../services/clientAuth';
import { IconCheck, IconCopy, IconDownload, IconLink } from '../icons/VelumIcons';
import {
  Badge,
  Button,
  ErrorState,
  Field,
  Input,
  Select,
  SkeletonCardGrid,
  emitCalqueToast,
} from '../ui';

export interface WorkspaceConnectorSceneSummary {
  id: string;
  title: string;
  elements?: ExcalidrawElement[];
}

interface WorkspaceConnectorsPanelProps {
  scenes?: WorkspaceConnectorSceneSummary[];
}

const PROVIDER_CARDS: Array<{
  id: OAuthProviderId;
  name: string;
  role: string;
}> = [
  { id: 'github', name: 'GitHub Issues', role: 'Push stickies & pull PR/issue status' },
  { id: 'linear', name: 'Linear', role: 'Sync tasks & sprint cycles' },
  { id: 'jira', name: 'Atlassian Jira', role: 'Two-way Jira Cloud issues & epics' },
  { id: 'slack', name: 'Slack', role: 'Channel digests & workshop summaries' },
];

export function WorkspaceConnectorsPanel({ scenes = [] }: WorkspaceConnectorsPanelProps) {
  const [oauthStatus, setOauthStatus] = useState<OAuthConnectionSummary | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [oauthFeedback, setOauthFeedback] = useState<string | null>(null);
  const popupRef = useRef<Window | null>(null);

  const [selectedSceneId, setSelectedSceneId] = useState<string>(scenes[0]?.id || '');
  const [channelType, setChannelType] = useState<'slack' | 'teams'>('slack');
  const [webhookUrl, setWebhookUrl] = useState<string>('');
  const [webhookError, setWebhookError] = useState<string | null>(null);
  const [dispatchBusy, setDispatchBusy] = useState(false);
  const [dispatchFeedback, setDispatchFeedback] = useState<string | null>(null);

  const [docCopied, setDocCopied] = useState(false);
  const [metrics, setMetrics] = useState<ObservabilitySnapshot | null>(null);
  const [storageSummary, setStorageSummary] = useState<{ blobCount: number; totalBytes: number } | null>(null);

  useEffect(() => {
    if (!selectedSceneId && scenes.length > 0) {
      setSelectedSceneId(scenes[0].id);
    }
  }, [scenes, selectedSceneId]);

  const loadOAuthAndMetrics = useCallback(async () => {
    setLoadingStatus(true);
    setStatusError(null);
    try {
      const status = await fetchOAuthStatus();
      if (status) setOauthStatus(status);
      const resp = await authorizedFetch('/api/observability/metrics');
      if (resp.ok) {
        const data = (await resp.json()) as {
          ok?: boolean;
          metrics?: ObservabilitySnapshot;
          storage?: { blobCount: number; totalBytes: number };
        };
        if (data.metrics) setMetrics(data.metrics);
        if (data.storage) setStorageSummary(data.storage);
      } else if (resp.status >= 500) {
        throw new Error(`Observability metrics endpoint returned HTTP ${resp.status}.`);
      }
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : 'Unable to refresh connector and telemetry status.'
      );
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    void loadOAuthAndMetrics();
  }, [loadOAuthAndMetrics]);

  useEffect(() => {
    const handleMsg = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (popupRef.current && event.source !== popupRef.current) return;
      const data = event.data as { type?: string; provider?: string; error?: string } | null;
      if (!data?.type) return;
      if (data.type === 'OAUTH_AUTH_SUCCESS') {
        const msg = `Connected ${String(data.provider || '').toUpperCase()} via OAuth.`;
        setOauthFeedback(msg);
        emitCalqueToast({ title: msg, tone: 'success' });
        void loadOAuthAndMetrics();
      } else if (data.type === 'OAUTH_AUTH_ERROR') {
        const errMsg = data.error || 'OAuth authorization failed.';
        setOauthFeedback(errMsg);
        emitCalqueToast({ title: errMsg, tone: 'danger' });
      }
    };
    window.addEventListener('message', handleMsg);
    return () => window.removeEventListener('message', handleMsg);
  }, [loadOAuthAndMetrics]);

  const selectedScene = scenes.find((s) => s.id === selectedSceneId) || scenes[0];

  const handleConnectOAuth = async (provider: OAuthProviderId) => {
    setOauthFeedback(null);
    try {
      const { url } = await fetchOAuthAuthorizeUrl(provider);
      const popup = window.open(
        url,
        `velum_connect_${provider}`,
        'width=560,height=680,menubar=no,toolbar=no,status=no'
      );
      if (!popup) {
        setOauthFeedback('Allow popups in your browser to authorize this connector.');
        return;
      }
      popupRef.current = popup;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to start OAuth flow.';
      setOauthFeedback(msg);
      emitCalqueToast({ title: msg, tone: 'danger' });
    }
  };

  const handleDisconnectOAuth = async (provider: OAuthProviderId) => {
    try {
      await disconnectOAuthProvider(provider);
      const msg = `Disconnected ${provider} OAuth.`;
      setOauthFeedback(msg);
      emitCalqueToast({ title: msg, tone: 'info' });
      await loadOAuthAndMetrics();
    } catch (err) {
      emitCalqueToast({
        title: `Failed to disconnect ${provider}`,
        description: err instanceof Error ? err.message : undefined,
        tone: 'danger',
      });
    }
  };

  const handleDispatchDigest = async (e: React.FormEvent) => {
    e.preventDefault();
    setDispatchFeedback(null);
    setWebhookError(null);
    if (!webhookUrl.trim()) {
      setWebhookError('Enter a Slack Incoming Webhook or Microsoft Teams Webhook URL.');
      return;
    }
    setDispatchBusy(true);
    try {
      const els = selectedScene?.elements || [];
      const actionItems = els
        .filter((el) => !el.isDeleted && el.text?.trim())
        .slice(0, 5)
        .map((el) => (el.text || '').replace(/\n+/g, ' ').slice(0, 120));
      const result = await sendWorkspaceConnectorDigest({
        connector: channelType,
        webhookUrl: webhookUrl.trim(),
        title: selectedScene?.title || 'Calque Board Digest',
        summary: `${els.filter((el) => !el.isDeleted).length} active objects synchronized from Calque Studio.`,
        boardUrl: `${window.location.origin}/?board=${encodeURIComponent(selectedScene?.id || 'default')}`,
        actionItems,
      });
      const msg = result.message || 'Digest sent.';
      setDispatchFeedback(msg);
      emitCalqueToast({ title: msg, tone: 'success' });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to send board digest.';
      setDispatchFeedback(msg);
      emitCalqueToast({ title: msg, tone: 'danger' });
    } finally {
      setDispatchBusy(false);
    }
  };

  const handleCopyGoogleDocsMarkdown = async () => {
    const md = buildGoogleDocOutlineMarkdown(
      selectedScene?.title || 'Calque Workspace Document',
      selectedScene?.elements || []
    );
    try {
      await navigator.clipboard.writeText(md);
    } catch {
      emitCalqueToast({
        title: 'Clipboard access blocked',
        tone: 'warning',
      });
    }
    setDocCopied(true);
    emitCalqueToast({ title: 'Copied Google Docs Markdown outline', tone: 'success' });
    window.setTimeout(() => setDocCopied(false), 1800);
  };

  const handleDownloadGoogleSheetsCsv = () => {
    const csv = buildGoogleSheetsCsvExport(
      selectedScene?.title || 'Calque Board',
      selectedScene?.elements || []
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(selectedScene?.title || 'velum-board').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-sheets.csv`;
    a.click();
    URL.revokeObjectURL(url);
    emitCalqueToast({ title: 'Exported Google Sheets CSV', tone: 'success' });
  };

  const sceneOptions = useMemo(
    () =>
      scenes.length === 0
        ? [{ value: '', label: 'Default Board' }]
        : scenes.map((s) => ({ value: s.id, label: s.title })),
    [scenes]
  );

  const platformOptions = useMemo(
    () => [
      { value: 'slack', label: 'Slack (Block Kit)' },
      { value: 'teams', label: 'Microsoft Teams (Adaptive Card)' },
    ],
    []
  );

  return (
    <div className="space-y-6" data-testid="workspace-connectors-panel">
      {/* Connected Apps & 3P OAuth + Channel Digest */}
      <section
        aria-label="Connected Apps and Messaging Bridges"
        className="rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-[var(--velum-ink)]">
              Connected Apps, Slack / Teams &amp; Google Workspace Interop
            </h2>
            <p className="text-[12px] text-[var(--velum-ink-secondary)] mt-0.5">
              Connect issue trackers via OAuth 2.0, post Block Kit / Adaptive Card board digests, or export boards for Google Docs &amp; Sheets.
            </p>
          </div>
          <Button
            variant="ghost"
            size="xs"
            loading={loadingStatus}
            onClick={() => void loadOAuthAndMetrics()}
            className="self-start sm:self-auto"
          >
            Refresh Status
          </Button>
        </div>

        {statusError && (
          <ErrorState
            compact
            title="Unable to reach connector status endpoint"
            message={statusError}
            onRetry={() => void loadOAuthAndMetrics()}
          />
        )}

        {loadingStatus && !oauthStatus ? (
          <SkeletonCardGrid count={4} columnsClass="grid-cols-1 md:grid-cols-2 lg:grid-cols-4" />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {PROVIDER_CARDS.map((card) => {
              const state = oauthStatus?.[card.id];
              return (
                <div
                  key={card.id}
                  data-testid={`connector-card-${card.id}`}
                  className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface-subtle)] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold text-[var(--velum-ink)] truncate">
                        {card.name}
                      </span>
                      <Badge variant={state?.connected ? 'success' : 'neutral'}>
                        {state?.connected ? 'Connected' : state?.configured ? 'Ready' : 'Token'}
                      </Badge>
                    </div>
                    <p className="text-[11.5px] text-[var(--velum-ink-secondary)] mt-1">
                      {card.role}
                    </p>
                    {state?.accountLabel && (
                      <div className="text-[11px] font-mono-tabular text-[var(--velum-ink)] mt-1.5 truncate">
                        {state.accountLabel}
                      </div>
                    )}
                  </div>
                  {state?.connected ? (
                    <Button
                      variant="secondary"
                      size="xs"
                      onClick={() => void handleDisconnectOAuth(card.id)}
                    >
                      Disconnect
                    </Button>
                  ) : (
                    <Button
                      variant="secondary"
                      size="xs"
                      onClick={() => void handleConnectOAuth(card.id)}
                    >
                      <IconLink size={12} />
                      <span>Connect OAuth</span>
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {oauthFeedback && (
          <div
            role="status"
            className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] px-3.5 py-2 text-xs font-medium text-[var(--velum-ink)]"
          >
            {oauthFeedback}
          </div>
        )}

        {/* Channel Digest Relay + Google Docs / Sheets Bridge */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-4 border-t border-[var(--velum-border)]">
          <form onSubmit={handleDispatchDigest} className="space-y-2.5">
            <div className="text-xs font-semibold text-[var(--velum-ink)]">
              Send Slack / Microsoft Teams Board Digest
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <Field label="Target board for digest" labelClassName="sr-only">
                <Select
                  ariaLabel="Target board for digest"
                  value={selectedScene?.id || ''}
                  onChange={setSelectedSceneId}
                  options={sceneOptions}
                />
              </Field>
              <Field label="Channel connector platform" labelClassName="sr-only">
                <Select
                  ariaLabel="Channel connector platform"
                  value={channelType}
                  onChange={(v) => setChannelType(v as 'slack' | 'teams')}
                  options={platformOptions}
                />
              </Field>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-start gap-2">
              <Field
                label="Channel incoming webhook URL"
                labelClassName="sr-only"
                error={webhookError}
                className="flex-1 min-w-0"
              >
                <Input
                  type="url"
                  value={webhookUrl}
                  onChange={(e) => {
                    setWebhookUrl(e.target.value);
                    if (webhookError) setWebhookError(null);
                  }}
                  placeholder="https://hooks.slack.com/services/... or Teams webhook URL"
                  data-testid="connector-webhook-url-input"
                  className="text-xs bg-[var(--velum-canvas-bg)]"
                />
              </Field>
              <Button
                type="submit"
                variant="secondary"
                size="sm"
                loading={dispatchBusy}
                data-testid="send-connector-digest-btn"
              >
                {dispatchBusy ? 'Sending...' : 'Send Digest'}
              </Button>
            </div>
            {dispatchFeedback && (
              <div role="status" className="text-[11.5px] font-medium text-[var(--velum-ink)]">
                {dispatchFeedback}
              </div>
            )}
          </form>

          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-[var(--velum-ink)]">
              Google Workspace Export Bridge (Docs &amp; Sheets)
            </div>
            <p className="text-[11.5px] text-[var(--velum-ink-secondary)]">
              Convert <strong>{selectedScene?.title || 'selected board'}</strong> into a structured Markdown outline for Google Docs or a structured spreadsheet CSV for Google Sheets.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button
                variant="secondary"
                size="xs"
                onClick={() => void handleCopyGoogleDocsMarkdown()}
                data-testid="copy-gdoc-markdown-btn"
              >
                {docCopied ? <IconCheck size={12} /> : <IconCopy size={12} />}
                <span>{docCopied ? 'Copied Markdown' : 'Copy Google Docs Outline'}</span>
              </Button>
              <Button
                variant="secondary"
                size="xs"
                onClick={handleDownloadGoogleSheetsCsv}
                data-testid="download-gsheets-csv-btn"
              >
                <IconDownload size={12} />
                <span>Export Google Sheets CSV</span>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Admin Server Observability & Runtime Metrics */}
      {metrics && (
        <section
          aria-label="Workspace Server Observability"
          data-testid="observability-metrics-section"
          className="rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-5 sm:p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-semibold text-[var(--velum-ink)]">
                Server Observability &amp; Realtime Telemetry
              </h2>
              <p className="text-[12px] text-[var(--velum-ink-secondary)] mt-0.5">
                Live API latency percentiles, HTTP status distribution, Yjs collaboration rooms, and integration activity.
              </p>
            </div>
            <span className="font-mono-tabular tabular-nums text-[11px] text-[var(--velum-ink-muted)]">
              Uptime {metrics.uptimeSeconds}s
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface-subtle)] p-3.5">
              <div className="text-[11px] tabular-nums uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                API Requests
              </div>
              <div className="font-mono-tabular tabular-nums text-lg font-semibold mt-1 text-[var(--velum-ink)]">
                {metrics.requests.total}
              </div>
              <div className="text-[11px] font-mono-tabular tabular-nums text-[var(--velum-ink-muted)]">
                {metrics.requests.status4xx + metrics.requests.status5xx} errors
              </div>
            </div>
            <div className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface-subtle)] p-3.5">
              <div className="text-[11px] tabular-nums uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                p50 / p95 Latency
              </div>
              <div className="font-mono-tabular tabular-nums text-lg font-semibold mt-1 text-[var(--velum-ink)]">
                {metrics.requests.p50LatencyMs} / {metrics.requests.p95LatencyMs} ms
              </div>
              <div className="text-[11px] font-mono-tabular tabular-nums text-[var(--velum-ink-muted)]">
                Avg {metrics.requests.avgLatencyMs} ms
              </div>
            </div>
            <div className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface-subtle)] p-3.5">
              <div className="text-[11px] tabular-nums uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                Realtime WS
              </div>
              <div className="font-mono-tabular tabular-nums text-lg font-semibold mt-1 text-[var(--velum-ink)]">
                {metrics.realtime.activeRooms} rooms · {metrics.realtime.activePeers} peers
              </div>
              <div className="text-[11px] font-mono-tabular tabular-nums text-[var(--velum-ink-muted)]">
                {metrics.realtime.wsMessagesProcessed} msgs
              </div>
            </div>
            <div className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface-subtle)] p-3.5">
              <div className="text-[11px] tabular-nums uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                Sync &amp; Blobs
              </div>
              <div className="font-mono-tabular tabular-nums text-lg font-semibold mt-1 text-[var(--velum-ink)]">
                {metrics.integrations.issueSyncOps + metrics.integrations.connectorPosts} ops
              </div>
              <div className="text-[11px] font-mono-tabular tabular-nums text-[var(--velum-ink-muted)]">
                {storageSummary?.blobCount ?? 0} blobs · {Math.round((storageSummary?.totalBytes ?? 0) / 1024)} KB
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
