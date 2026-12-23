import React, { useEffect, useState } from 'react';
import type {
  WorkspaceRouterContext,
  WorkspaceSharedActions,
  WorkspaceSharedData,
} from './workspacePageTypes';
import { AppWorkspaceShell } from '../layout/AppWorkspaceShell';
import { authorizedFetch } from '../../services/clientAuth';
import { Check, Cpu, Download, GitBranch, Plug, Server, Webhook } from 'lucide-react';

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

export function WorkspaceIntegrationsPage({
  router,
  data,
  actions,
}: WorkspaceIntegrationsPageProps) {
  const [providers, setProviders] = useState<ProviderCap[]>([]);
  const [loadingCaps, setLoadingCaps] = useState(true);

  useEffect(() => {
    let active = true;
    authorizedFetch('/api/ai/capabilities')
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (active && res && Array.isArray(res.providers)) {
          setProviders(res.providers);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingCaps(false);
      });
    return () => {
      active = false;
    };
  }, []);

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
        className="max-w-5xl mx-auto px-5 py-6 space-y-8"
      >
        <div className="border-b border-[#e7e5df] dark:border-[#22252d] pb-5 space-y-1">
          <h1 className="font-display text-[22px] font-semibold tracking-[-0.02em]">
            Integrations
          </h1>
          <p className="text-[13px] text-[#666b75] dark:text-[#989fa9]">
            Live server-side AI provider status, vault export portability, and external developer workflow adapters.
          </p>
        </div>

        {/* Live AI Providers */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[13.5px] font-semibold inline-flex items-center gap-2">
              <Cpu className="w-4 h-4 opacity-75" />
              Server-Side AI Providers
            </h2>
            <span className="text-[11.5px] font-mono text-[#7c818c]">
              Managed via server environment variables
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {loadingCaps ? (
              <div className="col-span-3 p-4 rounded-[10px] border border-[#e7e5df] dark:border-[#262a33] text-[12.5px] text-[#666b75]">
                Checking server provider availability...
              </div>
            ) : providers.length === 0 ? (
              <div className="col-span-3 p-4 rounded-[10px] border border-[#e7e5df] dark:border-[#262a33] bg-white dark:bg-[#15171c] text-[12.5px] text-[#666b75] dark:text-[#989fa9]">
                No server AI providers responded. Ensure the Express backend is running and configure{' '}
                <code className="font-mono">GEMINI_API_KEY</code>,{' '}
                <code className="font-mono">OPENAI_API_KEY</code>, or{' '}
                <code className="font-mono">ANTHROPIC_API_KEY</code> on the server.
              </div>
            ) : (
              providers.map((p) => (
                <div
                  key={p.id}
                  className="p-4 rounded-[11px] border border-[#e7e5df] dark:border-[#262a33] bg-white dark:bg-[#15171c] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13.5px] font-semibold">{p.label}</span>
                    {p.configured ? (
                      <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1">
                        <Check className="w-3 h-3" /> Configured
                      </span>
                    ) : (
                      <span className="text-[11px] text-[#7c818c]">Not configured</span>
                    )}
                  </div>
                  <div className="text-[11.5px] font-mono text-[#7c818c]">
                    {p.model || (p.configured ? 'Ready' : 'Env key missing')}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* External Engineering Adapters */}
        <section className="space-y-3">
          <h2 className="text-[13.5px] font-semibold inline-flex items-center gap-2">
            <Plug className="w-4 h-4 opacity-75" />
            Engineering &amp; Storage Adapters
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div className="p-4 rounded-[11px] border border-[#e7e5df] dark:border-[#262a33] bg-white dark:bg-[#15171c] flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="text-[13.5px] font-semibold inline-flex items-center gap-1.5">
                  <Download className="w-3.5 h-3.5 opacity-75" /> Local Vault Backup (.json)
                </div>
                <p className="text-[12px] text-[#666b75] dark:text-[#989fa9] leading-relaxed">
                  Export all scenes, folders, libraries, and project metadata as a portable archive ({data.vaultSizeLabel}).
                </p>
              </div>
              <button
                type="button"
                onClick={() => void actions.onDownloadFullVaultBackup()}
                className="h-8 px-3 rounded-[7px] border border-[#dfddd5] dark:border-[#2a2e38] text-[12px] font-medium hover:bg-[#f4f3ef] dark:hover:bg-[#23262f] shrink-0 cursor-pointer"
              >
                Export
              </button>
            </div>

            <div className="p-4 rounded-[11px] border border-[#e7e5df] dark:border-[#262a33] bg-white dark:bg-[#15171c] space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13.5px] font-semibold inline-flex items-center gap-1.5">
                  <GitBranch className="w-3.5 h-3.5 opacity-75" /> GitHub Repository Sync
                </span>
                <span className="text-[11px] text-[#7c818c]">Server setup required</span>
              </div>
              <p className="text-[12px] text-[#666b75] dark:text-[#989fa9] leading-relaxed">
                Requires GitHub OAuth app credentials configured on the server before connecting live repositories or pull requests.
              </p>
            </div>

            <div className="p-4 rounded-[11px] border border-[#e7e5df] dark:border-[#262a33] bg-white dark:bg-[#15171c] space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13.5px] font-semibold inline-flex items-center gap-1.5">
                  <Server className="w-3.5 h-3.5 opacity-75" /> Express MCP Endpoint
                </span>
                <span className="text-[11px] font-mono text-[#7c818c]">/api/mcp</span>
              </div>
              <p className="text-[12px] text-[#666b75] dark:text-[#989fa9] leading-relaxed">
                Built-in workspace API routes allow authenticated tools to list scenes, inspect topology, and persist AI sessions.
              </p>
            </div>

            <div className="p-4 rounded-[11px] border border-[#e7e5df] dark:border-[#262a33] bg-white dark:bg-[#15171c] space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13.5px] font-semibold inline-flex items-center gap-1.5">
                  <Webhook className="w-3.5 h-3.5 opacity-75" /> Issue Trackers &amp; Webhooks
                </span>
                <span className="text-[11px] text-[#7c818c]">Not connected</span>
              </div>
              <p className="text-[12px] text-[#666b75] dark:text-[#989fa9] leading-relaxed">
                Use the Issue Sync action inside any editor file to export structured tasks for Jira, Linear, or GitHub Issues.
              </p>
            </div>
          </div>
        </section>
      </div>
    </AppWorkspaceShell>
  );
}
