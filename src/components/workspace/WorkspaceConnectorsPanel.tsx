import React, { useEffect, useRef, useState } from 'react';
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
import { VelumButton } from '../ui/VelumPrimitives';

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
  const [oauthFeedback, setOauthFeedback] = useState<string | null>(null);
  const popupRef = useRef<Window | null>(null);

  const [selectedSceneId, setSelectedSceneId] = useState<string>(scenes[0]?.id || '');
  const [channelType, setChannelType] = useState<'slack' | 'teams'>('slack');
  const [webhookUrl, setWebhookUrl] = useState<string>('');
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

  const loadOAuthAndMetrics = async () => {
    const status = await fetchOAuthStatus();
    if (status) setOauthStatus(status);
    try {
      const resp = await authorizedFetch('/api/observability/metrics');
      if (resp.ok) {
        const data = (await resp.json()) as {
          ok?: boolean;
          metrics?: ObservabilitySnapshot;
          storage?: { blobCount: number; totalBytes: number };
        };
        if (data.metrics) setMetrics(data.metrics);
        if (data.storage) setStorageSummary(data.storage);
      }
    } catch {
      // metrics optional if server restarting
    }
  };

  useEffect(() => {
    void loadOAuthAndMetrics();
  }, []);

  useEffect(() => {
    const handleMsg = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (popupRef.current && event.source !== popupRef.current) return;
      const data = event.data as { type?: string; provider?: string; error?: string } | null;
      if (!data?.type) return;
      if (data.type === 'OAUTH_AUTH_SUCCESS') {
        setOauthFeedback(`Connected ${String(data.provider || '').toUpperCase()} via OAuth.`);
        void loadOAuthAndMetrics();
      } else if (data.type === 'OAUTH_AUTH_ERROR') {
        setOauthFeedback(data.error || 'OAuth authorization failed.');
      }
    };
    window.addEventListener('message', handleMsg);
    return () => window.removeEventListener('message', handleMsg);
  }, []);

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
      setOauthFeedback(err instanceof Error ? err.message : 'Unable to start OAuth flow.');
    }
  };

  const handleDisconnectOAuth = async (provider: OAuthProviderId) => {
    await disconnectOAuthProvider(provider);
    setOauthFeedback(`Disconnected ${provider} OAuth.`);
    await loadOAuthAndMetrics();
  };

  const handleDispatchDigest = async (e: React.FormEvent) => {
    e.preventDefault();
    setDispatchFeedback(null);
    if (!webhookUrl.trim()) {
      setDispatchFeedback('Enter a Slack Incoming Webhook or Microsoft Teams Webhook URL.');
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
      setDispatchFeedback(result.message || 'Digest sent.');
    } catch (err: unknown) {
      setDispatchFeedback(err instanceof Error ? err.message : 'Failed to send board digest.');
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
      // ignore clipboard restrictions
    }
    setDocCopied(true);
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
  };

  return (
    <div className="space-y-6" data-testid="workspace-connectors-panel">
      {/* Connected Apps & 3P OAuth + Channel Digest */}
      <section
        aria-label="Connected Apps and Messaging Bridges"
        className="rounded-[24px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-[15px] font-semibold text-[#000000] dark:text-[#ffffff]">
              Connected Apps, Slack / Teams &amp; Google Workspace Interop
            </h2>
            <p className="text-[12px] text-[#000000]/65 dark:text-white/65 mt-0.5">
              Connect issue trackers via OAuth 2.0, post Block Kit / Adaptive Card board digests, or export boards for Google Docs &amp; Sheets.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadOAuthAndMetrics()}
            className="text-xs font-semibold text-[#000000]/70 dark:text-white/70 hover:text-[#000000] dark:hover:text-[#ffffff] underline underline-offset-4 cursor-pointer self-start sm:self-auto"
          >
            Refresh Status
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {PROVIDER_CARDS.map((card) => {
            const state = oauthStatus?.[card.id];
            return (
              <div
                key={card.id}
                data-testid={`connector-card-${card.id}`}
                className="rounded-[14px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1a1a1e] p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-semibold text-[#000000] dark:text-[#ffffff]">
                      {card.name}
                    </span>
                    <span
                      className={`text-[10px] font-mono uppercase tracking-[0.06em] px-2 py-0.5 rounded-[50px] ${
                        state?.connected
                          ? 'bg-[#dceeb1] text-[#000000]'
                          : 'bg-[#e6e6e6] dark:bg-[#2a2a2e] text-[#000000]/70 dark:text-white/70'
                      }`}
                    >
                      {state?.connected ? 'Connected' : state?.configured ? 'Ready' : 'Token'}
                    </span>
                  </div>
                  <p className="text-[11.5px] text-[#000000]/65 dark:text-white/65 mt-1">
                    {card.role}
                  </p>
                  {state?.accountLabel && (
                    <div className="text-[11px] font-mono-tabular text-[#000000]/80 dark:text-white/80 mt-1.5">
                      {state.accountLabel}
                    </div>
                  )}
                </div>
                {state?.connected ? (
                  <VelumButton
                    variant="secondary"
                    size="xs"
                    onClick={() => void handleDisconnectOAuth(card.id)}
                  >
                    Disconnect
                  </VelumButton>
                ) : (
                  <VelumButton
                    variant="primary"
                    size="xs"
                    onClick={() => void handleConnectOAuth(card.id)}
                  >
                    <IconLink size={12} />
                    Connect OAuth
                  </VelumButton>
                )}
              </div>
            );
          })}
        </div>

        {oauthFeedback && (
          <div className="rounded-[10px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1a1a1e] px-3.5 py-2 text-xs font-medium text-[#000000] dark:text-[#ffffff]">
            {oauthFeedback}
          </div>
        )}

        {/* Channel Digest Relay + Google Docs / Sheets Bridge */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-3 border-t border-[#f1f1f1] dark:border-[#2a2a2e]">
          <form onSubmit={handleDispatchDigest} className="space-y-2.5">
            <div className="text-xs font-semibold text-[#000000] dark:text-[#ffffff]">
              Send Slack / Microsoft Teams Board Digest
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                aria-label="Target board for digest"
                value={selectedScene?.id || ''}
                onChange={(e) => setSelectedSceneId(e.target.value)}
                className="h-9 px-2.5 rounded-[8px] bg-[#ffffff] dark:bg-[#0a0a0b] border border-[#e6e6e6] dark:border-[#2a2a2e] text-xs outline-none"
              >
                {scenes.length === 0 ? (
                  <option value="">Default Board</option>
                ) : (
                  scenes.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))
                )}
              </select>
              <select
                aria-label="Channel connector platform"
                value={channelType}
                onChange={(e) => setChannelType(e.target.value as 'slack' | 'teams')}
                className="h-9 px-2.5 rounded-[8px] bg-[#ffffff] dark:bg-[#0a0a0b] border border-[#e6e6e6] dark:border-[#2a2a2e] text-xs outline-none"
              >
                <option value="slack">Slack (Block Kit)</option>
                <option value="teams">Microsoft Teams (Adaptive Card)</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="url"
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder="https://hooks.slack.com/services/... or Teams webhook URL"
                aria-label="Channel incoming webhook URL"
                data-testid="connector-webhook-url-input"
                className="flex-1 h-9 px-3 rounded-[8px] bg-[#ffffff] dark:bg-[#0a0a0b] border border-[#e6e6e6] dark:border-[#2a2a2e] text-xs outline-none focus:border-[#000000]"
              />
              <VelumButton
                type="submit"
                variant="primary"
                size="xs"
                disabled={dispatchBusy}
                data-testid="send-connector-digest-btn"
              >
                {dispatchBusy ? 'Sending...' : 'Send Digest'}
              </VelumButton>
            </div>
            {dispatchFeedback && (
              <div className="text-[11.5px] font-medium text-[#000000] dark:text-[#ffffff]">
                {dispatchFeedback}
              </div>
            )}
          </form>

          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-[#000000] dark:text-[#ffffff]">
              Google Workspace Export Bridge (Docs &amp; Sheets)
            </div>
            <p className="text-[11.5px] text-[#000000]/65 dark:text-white/65">
              Convert <strong>{selectedScene?.title || 'selected board'}</strong> into a structured Markdown outline for Google Docs or a structured spreadsheet CSV for Google Sheets.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <VelumButton
                variant="secondary"
                size="xs"
                onClick={() => void handleCopyGoogleDocsMarkdown()}
                data-testid="copy-gdoc-markdown-btn"
              >
                {docCopied ? <IconCheck size={12} /> : <IconCopy size={12} />}
                {docCopied ? 'Copied Markdown' : 'Copy Google Docs Outline'}
              </VelumButton>
              <VelumButton
                variant="secondary"
                size="xs"
                onClick={handleDownloadGoogleSheetsCsv}
                data-testid="download-gsheets-csv-btn"
              >
                <IconDownload size={12} />
                Export Google Sheets CSV
              </VelumButton>
            </div>
          </div>
        </div>
      </section>

      {/* Admin Server Observability & Runtime Metrics */}
      {metrics && (
        <section
          aria-label="Workspace Server Observability"
          data-testid="observability-metrics-section"
          className="rounded-[24px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-semibold text-[#000000] dark:text-[#ffffff]">
                Server Observability &amp; Realtime Telemetry
              </h2>
              <p className="text-[12px] text-[#000000]/65 dark:text-white/65 mt-0.5">
                Live API latency percentiles, HTTP status distribution, Yjs collaboration rooms, and integration activity.
              </p>
            </div>
            <span className="font-mono-tabular text-[11px] text-[#000000]/65 dark:text-white/65">
              Uptime {metrics.uptimeSeconds}s
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-[12px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1a1a1e] p-3.5">
              <div className="text-[10.5px] font-mono uppercase tracking-[0.06em] text-[#000000]/60 dark:text-white/60">
                API Requests
              </div>
              <div className="font-mono-tabular text-lg font-semibold mt-1 text-[#000000] dark:text-[#ffffff]">
                {metrics.requests.total}
              </div>
              <div className="text-[11px] font-mono-tabular text-[#000000]/60 dark:text-white/60">
                {metrics.requests.status4xx + metrics.requests.status5xx} errors
              </div>
            </div>
            <div className="rounded-[12px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1a1a1e] p-3.5">
              <div className="text-[10.5px] font-mono uppercase tracking-[0.06em] text-[#000000]/60 dark:text-white/60">
                p50 / p95 Latency
              </div>
              <div className="font-mono-tabular text-lg font-semibold mt-1 text-[#000000] dark:text-[#ffffff]">
                {metrics.requests.p50LatencyMs} / {metrics.requests.p95LatencyMs} ms
              </div>
              <div className="text-[11px] font-mono-tabular text-[#000000]/60 dark:text-white/60">
                Avg {metrics.requests.avgLatencyMs} ms
              </div>
            </div>
            <div className="rounded-[12px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1a1a1e] p-3.5">
              <div className="text-[10.5px] font-mono uppercase tracking-[0.06em] text-[#000000]/60 dark:text-white/60">
                Realtime WS
              </div>
              <div className="font-mono-tabular text-lg font-semibold mt-1 text-[#000000] dark:text-[#ffffff]">
                {metrics.realtime.activeRooms} rooms · {metrics.realtime.activePeers} peers
              </div>
              <div className="text-[11px] font-mono-tabular text-[#000000]/60 dark:text-white/60">
                {metrics.realtime.wsMessagesProcessed} msgs
              </div>
            </div>
            <div className="rounded-[12px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1a1a1e] p-3.5">
              <div className="text-[10.5px] font-mono uppercase tracking-[0.06em] text-[#000000]/60 dark:text-white/60">
                Sync &amp; Blobs
              </div>
              <div className="font-mono-tabular text-lg font-semibold mt-1 text-[#000000] dark:text-[#ffffff]">
                {metrics.integrations.issueSyncOps + metrics.integrations.connectorPosts} ops
              </div>
              <div className="text-[11px] font-mono-tabular text-[#000000]/60 dark:text-white/60">
                {storageSummary?.blobCount ?? 0} blobs · {Math.round((storageSummary?.totalBytes ?? 0) / 1024)} KB
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
