import React, { useRef, useState } from 'react';
import type {
  WorkspaceRouterContext,
  WorkspaceSharedActions,
  WorkspaceSharedData,
} from './workspacePageTypes';
import { AppWorkspaceShell } from '../layout/AppWorkspaceShell';
import type { AiSpeedProfile } from '../../utils/aiProviderLayer';
import type { SettingsRouteTab } from '../../utils/suiteRouting';
import type { WorkspacePlanTier } from '../../utils/workspaceHubEngine';
import { Download, LogOut, Trash2, Upload, User } from 'lucide-react';

interface WorkspaceSettingsPageProps {
  router: WorkspaceRouterContext;
  data: WorkspaceSharedData;
  actions: WorkspaceSharedActions;
}

export function WorkspaceSettingsPage({
  router,
  data,
  actions,
}: WorkspaceSettingsPageProps) {
  const activeTab: SettingsRouteTab = router.settingsTab || 'workspace';
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteStatus, setInviteStatus] = useState<string | null>(null);
  const [memoryDraft, setMemoryDraft] = useState('');
  const [backupStatus, setBackupStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const tabs: Array<{ id: SettingsRouteTab; label: string }> = [
    { id: 'workspace', label: 'Workspace & Team' },
    { id: 'ai', label: 'AI & Memory' },
    { id: 'account', label: 'Account & Backup' },
  ];

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = inviteEmail.trim();
    if (!email) return;
    const res = await actions.onInviteMember(email, 'Editor');
    setInviteStatus(res.ok ? `Invited ${email}.` : res.error || 'Invite failed.');
    if (res.ok) setInviteEmail('');
  };

  const handleAddMemory = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = memoryDraft.trim();
    if (!trimmed) return;
    actions.onChangeMemoryEntries([
      {
        id: `mem_${Date.now()}`,
        scopeKey: 'global',
        kind: 'convention',
        title: trimmed.slice(0, 48),
        content: trimmed,
        tags: [],
        enabled: true,
        updatedAt: new Date().toISOString(),
      },
      ...data.memoryEntries,
    ]);
    setMemoryDraft('');
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const res = await actions.onImportFullVaultBackup(file);
    setBackupStatus(res.message);
    e.target.value = '';
  };

  return (
    <AppWorkspaceShell
      router={router}
      data={data}
      actions={actions}
      breadcrumbs={[
        { label: 'Workspace', onClick: () => router.navigate('app-home') },
        { label: 'Settings' },
      ]}
    >
      <div
        data-testid="page-app-settings"
        className="max-w-4xl mx-auto px-5 py-6 space-y-6"
      >
        <div className="border-b border-[#e7e5df] dark:border-[#22252d] pb-4 space-y-1">
          <h1 className="font-display text-[22px] font-semibold tracking-[-0.02em]">
            Settings
          </h1>
          <p className="text-[13px] text-[#666b75] dark:text-[#989fa9]">
            Manage team access, AI speed and workspace conventions, and local vault backups.
          </p>
        </div>

        <div className="flex items-center gap-4 border-b border-[#e7e5df] dark:border-[#22252d]">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              data-testid={`settings-tab-${tab.id}`}
              onClick={() => router.navigate('app-settings', { settingsTab: tab.id })}
              className={`pb-2.5 text-[13px] font-medium border-b-2 cursor-pointer transition-colors ${
                activeTab === tab.id
                  ? 'border-[#181b20] dark:border-white text-[#111317] dark:text-white'
                  : 'border-transparent text-[#666b75] dark:text-[#989fa9] hover:text-[#111317] dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === 'workspace' && (
          <div className="space-y-6">
            <section className="p-4 rounded-[11px] border border-[#e7e5df] dark:border-[#262a33] bg-white dark:bg-[#15171c] space-y-3">
              <h2 className="text-[13.5px] font-semibold">Workspace Plan Tier</h2>
              <div className="flex flex-wrap gap-2">
                {(['starter', 'pro', 'team', 'enterprise'] as WorkspacePlanTier[]).map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => actions.onChangeWorkspacePlan(tier)}
                    className={`h-8 px-3 rounded-[7px] text-[12px] font-medium capitalize cursor-pointer ${
                      data.workspacePlan === tier
                        ? 'bg-[#181b20] dark:bg-white text-white dark:text-[#111317]'
                        : 'border border-[#dfddd5] dark:border-[#2a2e38] hover:bg-[#f4f3ef] dark:hover:bg-[#23262f]'
                    }`}
                  >
                    {tier}
                  </button>
                ))}
              </div>
            </section>

            <section className="p-4 rounded-[11px] border border-[#e7e5df] dark:border-[#262a33] bg-white dark:bg-[#15171c] space-y-3">
              <h2 className="text-[13.5px] font-semibold">Members ({data.members.length})</h2>
              <form onSubmit={handleInvite} className="flex flex-col sm:flex-row gap-2">
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="teammate@company.com"
                  className="flex-1 h-8.5 px-3 rounded-[8px] border border-[#dfddd5] dark:border-[#2a2e38] bg-[#fcfbf9] dark:bg-[#191b22] text-[12.5px]"
                />
                <button
                  type="submit"
                  className="h-8.5 px-3.5 rounded-[8px] bg-[#181b20] dark:bg-white text-white dark:text-[#111317] text-[12px] font-medium cursor-pointer"
                >
                  Invite Editor
                </button>
              </form>
              {inviteStatus && (
                <div className="text-[12px] text-[#666b75] dark:text-[#989fa9]">{inviteStatus}</div>
              )}
              <div className="divide-y divide-[#efede7] dark:divide-[#22252d]">
                {data.members.map((m) => (
                  <div key={m.id} className="py-2.5 flex items-center justify-between gap-2 text-[12.5px]">
                    <div className="min-w-0">
                      <div className="font-medium truncate">{m.name}</div>
                      <div className="text-[11.5px] text-[#7c818c] truncate">{m.email}</div>
                    </div>
                    <span className="font-mono text-[11px] text-[#7c818c] capitalize">{m.role}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {activeTab === 'ai' && (
          <div className="space-y-6">
            <section className="p-4 rounded-[11px] border border-[#e7e5df] dark:border-[#262a33] bg-white dark:bg-[#15171c] space-y-3">
              <h2 className="text-[13.5px] font-semibold">AI Latency &amp; Reasoning Profile</h2>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: 'auto', label: 'Auto (Recommended)' },
                    { id: 'fast', label: 'Fast' },
                    { id: 'balanced', label: 'Balanced' },
                  ] as Array<{ id: AiSpeedProfile; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => actions.onChangeAiSpeedProfile(opt.id)}
                    className={`h-8 px-3 rounded-[7px] text-[12px] font-medium cursor-pointer ${
                      data.aiSpeedProfile === opt.id
                        ? 'bg-[#181b20] dark:bg-white text-white dark:text-[#111317]'
                        : 'border border-[#dfddd5] dark:border-[#2a2e38] hover:bg-[#f4f3ef] dark:hover:bg-[#23262f]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <p className="text-[12px] text-[#666b75] dark:text-[#989fa9]">
                Model keys are configured exclusively in server environment variables (GEMINI_API_KEY, OPENAI_API_KEY, ANTHROPIC_API_KEY).
              </p>
            </section>

            <section className="p-4 rounded-[11px] border border-[#e7e5df] dark:border-[#262a33] bg-white dark:bg-[#15171c] space-y-3">
              <h2 className="text-[13.5px] font-semibold">
                Engineering Memory &amp; Rules ({data.memoryEntries.length})
              </h2>
              <form onSubmit={handleAddMemory} className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={memoryDraft}
                  onChange={(e) => setMemoryDraft(e.target.value)}
                  placeholder="e.g., Always place queues between API gateways and worker services"
                  className="flex-1 h-8.5 px-3 rounded-[8px] border border-[#dfddd5] dark:border-[#2a2e38] bg-[#fcfbf9] dark:bg-[#191b22] text-[12.5px]"
                />
                <button
                  type="submit"
                  className="h-8.5 px-3.5 rounded-[8px] bg-[#181b20] dark:bg-white text-white dark:text-[#111317] text-[12px] font-medium cursor-pointer"
                >
                  Add Rule
                </button>
              </form>
              <div className="space-y-1.5">
                {data.memoryEntries.length === 0 ? (
                  <div className="text-[12px] text-[#7c818c]">No workspace rules saved yet.</div>
                ) : (
                  data.memoryEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className="px-3 py-2 rounded-[8px] bg-[#f8f7f4] dark:bg-[#191b22] flex items-center justify-between gap-2 text-[12.5px]"
                    >
                      <span>{entry.content}</span>
                      <button
                        type="button"
                        aria-label="Remove memory rule"
                        onClick={() =>
                          actions.onChangeMemoryEntries(
                            data.memoryEntries.filter((e) => e.id !== entry.id)
                          )
                        }
                        className="text-[#7c818c] hover:text-red-500 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        )}

        {activeTab === 'account' && (
          <div className="space-y-6">
            <section className="p-4 rounded-[11px] border border-[#e7e5df] dark:border-[#262a33] bg-white dark:bg-[#15171c] flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-[8px] bg-[#eae8e1] dark:bg-[#23262f] flex items-center justify-center">
                  <User className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[13.5px] font-semibold">
                    {data.user ? data.user.displayName : 'Local Vault Session'}
                  </div>
                  <div className="text-[12px] text-[#666b75] dark:text-[#989fa9]">
                    {data.user ? data.user.email : `Saved locally in browser (${data.vaultSizeLabel})`}
                  </div>
                </div>
              </div>
              {data.user ? (
                <button
                  type="button"
                  onClick={() => void actions.onSignOut()}
                  className="h-8 px-3 rounded-[7px] border border-[#dfddd5] dark:border-[#2a2e38] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" /> Sign Out
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void actions.onSignInGoogle()}
                  className="h-8 px-3.5 rounded-[7px] bg-[#181b20] dark:bg-white text-white dark:text-[#111317] text-[12px] font-medium cursor-pointer"
                >
                  Sign In with Google
                </button>
              )}
            </section>

            <section className="p-4 rounded-[11px] border border-[#e7e5df] dark:border-[#262a33] bg-white dark:bg-[#15171c] space-y-3">
              <h2 className="text-[13.5px] font-semibold">Vault Backup &amp; Restore</h2>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void actions.onDownloadFullVaultBackup()}
                  className="h-8 px-3 rounded-[7px] border border-[#dfddd5] dark:border-[#2a2e38] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#f4f3ef] dark:hover:bg-[#23262f]"
                >
                  <Download className="w-3.5 h-3.5" /> Download JSON Backup
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-8 px-3 rounded-[7px] border border-[#dfddd5] dark:border-[#2a2e38] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#f4f3ef] dark:hover:bg-[#23262f]"
                >
                  <Upload className="w-3.5 h-3.5" /> Restore Backup
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={(e) => void handleImportBackup(e)}
                />
              </div>
              {backupStatus && (
                <div className="text-[12px] text-[#666b75] dark:text-[#989fa9]">{backupStatus}</div>
              )}
            </section>
          </div>
        )}
      </div>
    </AppWorkspaceShell>
  );
}
