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
import {
  Badge,
  Button,
  CalqueGlidingTabs,
  EmptyState,
  ErrorState,
  Field,
  Input,
  SkeletonDetail,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsList,
  TabsTrigger,
  ToggleGroup,
  ToggleGroupItem,
  emitCalqueToast,
} from '../ui';
import { Download, LogOut, Trash2, Upload, User, Users } from 'lucide-react';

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
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteStatus, setInviteStatus] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);

  const [memoryDraft, setMemoryDraft] = useState('');
  const [memoryError, setMemoryError] = useState<string | null>(null);

  const [backupStatus, setBackupStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [exportingBackup, setExportingBackup] = useState(false);
  const [importingBackup, setImportingBackup] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const tabs: Array<{ id: SettingsRouteTab; label: string; testId: string }> = [
    { id: 'workspace', label: 'Workspace & Team', testId: 'settings-tab-workspace' },
    { id: 'ai', label: 'AI & Memory', testId: 'settings-tab-ai' },
    { id: 'account', label: 'Account & Backup', testId: 'settings-tab-account' },
  ];

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = inviteEmail.trim();
    if (!email || !email.includes('@')) {
      setInviteError('Enter a valid teammate email address.');
      return;
    }
    setInviteError(null);
    setInviteStatus(null);
    setInviting(true);
    try {
      const res = await actions.onInviteMember(email, 'Editor');
      if (res.ok) {
        setInviteStatus(`Invited ${email}.`);
        setInviteEmail('');
        emitCalqueToast({ title: `Invited ${email} as Editor`, tone: 'success' });
      } else {
        setInviteError(res.error || 'Invite failed.');
      }
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : 'Invite request failed.');
    } finally {
      setInviting(false);
    }
  };

  const handleAddMemory = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = memoryDraft.trim();
    if (!trimmed) {
      setMemoryError('Enter an architecture or engineering convention rule.');
      return;
    }
    setMemoryError(null);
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
    emitCalqueToast({ title: 'Added workspace memory rule', tone: 'success' });
  };

  const handleDownloadBackup = async () => {
    setExportingBackup(true);
    setBackupStatus(null);
    try {
      await actions.onDownloadFullVaultBackup();
      emitCalqueToast({ title: 'Downloaded vault backup', tone: 'success' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Vault backup download failed.';
      setBackupStatus({ ok: false, message: msg });
      emitCalqueToast({ title: msg, tone: 'danger' });
    } finally {
      setExportingBackup(false);
    }
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportingBackup(true);
    setBackupStatus(null);
    try {
      const res = await actions.onImportFullVaultBackup(file);
      setBackupStatus(res);
      emitCalqueToast({
        title: res.ok ? 'Vault restored' : 'Restore failed',
        description: res.message,
        tone: res.ok ? 'success' : 'danger',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to restore vault backup.';
      setBackupStatus({ ok: false, message: msg });
      emitCalqueToast({ title: msg, tone: 'danger' });
    } finally {
      setImportingBackup(false);
      e.target.value = '';
    }
  };

  const handleAuthAction = async (mode: 'in' | 'out') => {
    setAuthBusy(true);
    try {
      if (mode === 'in') await actions.onSignInGoogle();
      else await actions.onSignOut();
    } catch (err) {
      emitCalqueToast({
        title: mode === 'in' ? 'Sign in failed' : 'Sign out failed',
        description: err instanceof Error ? err.message : undefined,
        tone: 'danger',
      });
    } finally {
      setAuthBusy(false);
    }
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
        className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-6"
      >
        <div className="border-b border-[var(--velum-border)] pb-4 space-y-1">
          <h1 className="font-display text-[22px] font-semibold tracking-[-0.02em] text-[var(--velum-ink)]">
            Settings
          </h1>
          <p className="text-[13px] text-[var(--velum-ink-secondary)]">
            Manage team access, AI speed and workspace conventions, and local vault backups.
          </p>
        </div>

        {data.workspaceLoadError ? (
          <ErrorState
            title="Unable to load workspace settings"
            message={data.workspaceLoadError}
            onRetry={actions.onRetryWorkspaceLoad}
          />
        ) : data.isWorkspaceHydrating ? (
          <SkeletonDetail />
        ) : (
          <>
            <Tabs
              value={activeTab}
              onValueChange={(id) => router.navigate('app-settings', { settingsTab: id as SettingsRouteTab })}
            >
              <TabsList variant="pill" aria-label="Workspace settings sections" className="max-w-full">
                {tabs.map((t) => (
                  <TabsTrigger key={t.id} value={t.id}>
                    {t.label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>

            {activeTab === 'workspace' && (
              <div className="space-y-6">
                <section className="p-5 rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] space-y-3">
                  <h2 className="text-[14px] font-semibold text-[var(--velum-ink)]">
                    Workspace Plan Tier
                  </h2>
                  <ToggleGroup
                    type="single"
                    aria-label="Workspace plan tier"
                    value={data.workspacePlan}
                    onValueChange={(val) => {
                      if (!val) return;
                      const tier = val as WorkspacePlanTier;
                      actions.onChangeWorkspacePlan(tier);
                      emitCalqueToast({
                        title: `Switched workspace plan to ${tier}`,
                        tone: 'success',
                      });
                    }}
                  >
                    {(['free', 'plus', 'team'] as WorkspacePlanTier[]).map((tier) => (
                      <ToggleGroupItem key={tier} value={tier} className="capitalize px-3">
                        {tier}
                      </ToggleGroupItem>
                    ))}
                  </ToggleGroup>
                </section>

                <section className="p-5 rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-[14px] font-semibold text-[var(--velum-ink)] tabular-nums">
                      Members ({data.members.length})
                    </h2>
                  </div>

                  <form
                    onSubmit={(e) => void handleInvite(e)}
                    className="flex flex-col sm:flex-row sm:items-start gap-2"
                  >
                    <div className="flex-1 min-w-0">
                      <Field label="Teammate email" labelClassName="sr-only" error={inviteError}>
                        <Input
                          type="email"
                          value={inviteEmail}
                          onChange={(e) => {
                            setInviteEmail(e.target.value);
                            if (inviteError) setInviteError(null);
                          }}
                          placeholder="teammate@company.com"
                        />
                      </Field>
                    </div>
                    <Button type="submit" variant="primary" size="md" loading={inviting}>
                      Invite Editor
                    </Button>
                  </form>

                  {inviteStatus && (
                    <div role="status" className="text-[12px] text-[var(--velum-success)] font-medium">
                      {inviteStatus}
                    </div>
                  )}

                  {data.members.length === 0 ? (
                    <EmptyState
                      compact
                      className="border-0 bg-transparent rounded-none py-6"
                      icon={<Users className="w-5 h-5" />}
                      title="No additional members yet"
                      description="Invite engineering teammates by email to collaborate on shared diagrams and RFCs."
                    />
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Member</TableHead>
                          <TableHead>Email</TableHead>
                          <TableHead numeric>Role</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {data.members.map((m) => (
                          <TableRow key={m.id}>
                            <TableCell className="font-medium max-w-[180px] truncate">
                              {m.name}
                            </TableCell>
                            <TableCell className="text-[var(--velum-ink-muted)] max-w-[240px] truncate">
                              {m.email}
                            </TableCell>
                            <TableCell numeric>
                              <Badge variant="neutral" className="capitalize">
                                {m.role}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </section>
              </div>
            )}

            {activeTab === 'ai' && (
              <div className="space-y-6">
                <section className="p-5 rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] space-y-3">
                  <h2 className="text-[14px] font-semibold text-[var(--velum-ink)]">
                    AI Latency &amp; Reasoning Profile
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        { id: 'auto', label: 'Auto (Recommended)' },
                        { id: 'fast', label: 'Fast' },
                        { id: 'balanced', label: 'Balanced' },
                      ] as Array<{ id: AiSpeedProfile; label: string }>
                    ).map((opt) => (
                      <Button
                        key={opt.id}
                        variant={data.aiSpeedProfile === opt.id ? 'subtle' : 'secondary'}
                        size="sm"
                        onClick={() => {
                          actions.onChangeAiSpeedProfile(opt.id);
                          emitCalqueToast({
                            title: `AI profile set to ${opt.label}`,
                            tone: 'success',
                          });
                        }}
                        className={
                          data.aiSpeedProfile === opt.id
                            ? 'border-[var(--velum-accent-brand)] text-[var(--velum-accent-brand)] font-semibold'
                            : ''
                        }
                      >
                        {opt.label}
                      </Button>
                    ))}
                  </div>
                  <p className="text-[12px] text-[var(--velum-ink-secondary)]">
                    Model keys are configured exclusively in server environment variables (GEMINI_API_KEY, OPENAI_API_KEY, ANTHROPIC_API_KEY).
                  </p>
                </section>

                <section className="p-5 rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] space-y-4">
                  <h2 className="text-[14px] font-semibold text-[var(--velum-ink)] tabular-nums">
                    Engineering Memory &amp; Rules ({data.memoryEntries.length})
                  </h2>
                  <form
                    onSubmit={handleAddMemory}
                    className="flex flex-col sm:flex-row sm:items-start gap-2"
                  >
                    <div className="flex-1 min-w-0">
                      <Field label="Workspace memory rule" labelClassName="sr-only" error={memoryError}>
                        <Input
                          type="text"
                          value={memoryDraft}
                          onChange={(e) => {
                            setMemoryDraft(e.target.value);
                            if (memoryError) setMemoryError(null);
                          }}
                          placeholder="e.g., Always place queues between API gateways and worker services"
                        />
                      </Field>
                    </div>
                    <Button type="submit" variant="primary" size="md">
                      Add Rule
                    </Button>
                  </form>

                  {data.memoryEntries.length === 0 ? (
                    <EmptyState
                      compact
                      title="No workspace rules saved yet"
                      description="Add architectural conventions above so AI synthesis honors your team standards."
                    />
                  ) : (
                    <div className="divide-y divide-[var(--velum-border)] rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface-subtle)]">
                      {data.memoryEntries.map((entry) => (
                        <div
                          key={entry.id}
                          className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-[12.5px]"
                        >
                          <span className="min-w-0 text-[var(--velum-ink)] break-words">
                            {entry.content}
                          </span>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Remove memory rule"
                            onClick={() => {
                              actions.onChangeMemoryEntries(
                                data.memoryEntries.filter((e) => e.id !== entry.id)
                              );
                              emitCalqueToast({ title: 'Removed memory rule', tone: 'info' });
                            }}
                            className="text-[var(--velum-ink-muted)] hover:text-[var(--velum-danger)] shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}

            {activeTab === 'account' && (
              <div className="space-y-6">
                <section className="p-5 rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-[8px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] flex items-center justify-center shrink-0 text-[var(--velum-ink)]">
                      <User className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-semibold text-[var(--velum-ink)] truncate">
                        {data.user ? data.user.displayName : 'Local Vault Session'}
                      </div>
                      <div className="text-[12px] text-[var(--velum-ink-secondary)] truncate tabular-nums">
                        {data.user ? data.user.email : `Saved locally in browser (${data.vaultSizeLabel})`}
                      </div>
                    </div>
                  </div>
                  {data.user ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={authBusy}
                      onClick={() => void handleAuthAction('out')}
                    >
                      <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Sign Out</span>
                    </Button>
                  ) : (
                    <Button
                      variant="primary"
                      size="sm"
                      loading={authBusy}
                      onClick={() => void handleAuthAction('in')}
                    >
                      Sign In with Google
                    </Button>
                  )}
                </section>

                <section className="p-5 rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] space-y-3">
                  <h2 className="text-[14px] font-semibold text-[var(--velum-ink)]">
                    Vault Backup &amp; Restore
                  </h2>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={exportingBackup}
                      onClick={() => void handleDownloadBackup()}
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Download JSON Backup</span>
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={importingBackup}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Restore Backup</span>
                    </Button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="application/json"
                      className="hidden"
                      onChange={(e) => void handleImportBackup(e)}
                    />
                  </div>
                  {backupStatus && (
                    backupStatus.ok ? (
                      <div role="status" className="text-[12px] text-[var(--velum-success)] font-medium">
                        {backupStatus.message}
                      </div>
                    ) : (
                      <ErrorState
                        compact
                        title="Vault restore failed"
                        message={backupStatus.message}
                      />
                    )
                  )}
                </section>
              </div>
            )}
          </>
        )}
      </div>
    </AppWorkspaceShell>
  );
}
