import React, { useEffect, useRef, useState } from 'react';
import { ExcalidrawElement } from '../../types/excalidraw';
import {
  CreatedIssueResult,
  OAuthConnectionSummary,
  createGitHubIssue,
  createJiraIssue,
  createLinearIssue,
  disconnectOAuthProvider,
  fetchOAuthAuthorizeUrl,
  fetchOAuthStatus,
  parseStickyToIssuePayload,
  pullTrackedIssueStatuses,
} from '../../services/issueTrackerService';
import {
  applyPulledIssueStatusToElement,
  extractLinkedTrackerTarget,
} from '../../utils/workspaceConnectorsEngine';
import { canvasAudio } from '../../utils/canvasAudioEngine';
import { playTactileSound } from '../../utils/tactileSound';
import {
  Button,
  CalqueGlidingTabs,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  ErrorState,
  Field,
  Input,
  Select,
  emitCalqueToast,
} from '../ui';

type TrackerProvider = 'github' | 'linear' | 'jira';
type SyncDirection = 'push' | 'pull';

interface IssueSyncModalProps {
  elements: ExcalidrawElement[];
  allElements?: ExcalidrawElement[];
  onClose: () => void;
  onIssuesCreated: (updatedElements: ExcalidrawElement[], results: CreatedIssueResult[]) => void;
  onStatusesPulled?: (updatedElements: ExcalidrawElement[], updatedCount: number) => void;
}

const JIRA_ISSUE_TYPE_OPTIONS = [
  { value: 'Task', label: 'Task' },
  { value: 'Story', label: 'Story' },
  { value: 'Bug', label: 'Bug' },
];

export function IssueSyncModal({
  elements,
  allElements,
  onClose,
  onIssuesCreated,
  onStatusesPulled,
}: IssueSyncModalProps) {
  const [provider, setProvider] = useState<TrackerProvider>('github');
  const [direction, setDirection] = useState<SyncDirection>('push');

  // GitHub config
  const [ghToken, setGhToken] = useState<string>(() => localStorage.getItem('velum_gh_token') || '');
  const [ghOwner, setGhOwner] = useState<string>(() => localStorage.getItem('velum_gh_owner') || '');
  const [ghRepo, setGhRepo] = useState<string>(() => localStorage.getItem('velum_gh_repo') || '');

  // Linear config
  const [linToken, setLinToken] = useState<string>(() => localStorage.getItem('velum_lin_token') || '');
  const [linTeamId, setLinTeamId] = useState<string>(() => localStorage.getItem('velum_lin_team') || '');

  // Jira Cloud config
  const [jiraDomain, setJiraDomain] = useState<string>(
    () => localStorage.getItem('velum_jira_domain') || ''
  );
  const [jiraEmail, setJiraEmail] = useState<string>(
    () => localStorage.getItem('velum_jira_email') || ''
  );
  const [jiraToken, setJiraToken] = useState<string>(
    () => localStorage.getItem('velum_jira_token') || ''
  );
  const [jiraProjectKey, setJiraProjectKey] = useState<string>(
    () => localStorage.getItem('velum_jira_project') || ''
  );
  const [jiraIssueType, setJiraIssueType] = useState<string>('Task');

  // OAuth status + popup ref
  const [oauthStatus, setOauthStatus] = useState<OAuthConnectionSummary | null>(null);
  const [oauthBusy, setOauthBusy] = useState(false);
  const popupRef = useRef<Window | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const boardPool = allElements && allElements.length > 0 ? allElements : elements;
  const syncable = elements.filter((el) => !el.isDeleted && Boolean(el.text?.trim()));
  const linkedTargets = boardPool
    .filter((el) => !el.isDeleted && Boolean(extractLinkedTrackerTarget(el.link)))
    .map((el) => ({ elementId: el.id, url: el.link as string }));

  const refreshOAuthStatus = async () => {
    try {
      const next = await fetchOAuthStatus();
      if (next) setOauthStatus(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify OAuth connection status.');
    }
  };

  useEffect(() => {
    void refreshOAuthStatus();
  }, []);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (popupRef.current && event.source !== popupRef.current) return;
      const data = event.data as { type?: string; provider?: string; error?: string } | null;
      if (!data || typeof data.type !== 'string') return;
      if (data.type === 'OAUTH_AUTH_SUCCESS') {
        setOauthBusy(false);
        setError(null);
        const msg = `${(data.provider || provider).toUpperCase()} connected via OAuth.`;
        setInfoMsg(msg);
        emitCalqueToast({ title: msg, tone: 'success' });
        void refreshOAuthStatus();
      } else if (data.type === 'OAUTH_AUTH_ERROR') {
        setOauthBusy(false);
        setError(data.error || 'OAuth authorization failed.');
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [provider]);

  const handleOAuthConnect = async (targetProvider: TrackerProvider) => {
    setError(null);
    setInfoMsg(null);
    setOauthBusy(true);
    try {
      const { url } = await fetchOAuthAuthorizeUrl(targetProvider);
      const popup = window.open(
        url,
        `calque_oauth_${targetProvider}`,
        'width=560,height=680,menubar=no,toolbar=no,status=no'
      );
      if (!popup) {
        setOauthBusy(false);
        setError('Popup was blocked by your browser. Allow popups or enter a personal API token below.');
        return;
      }
      popupRef.current = popup;
      const timer = window.setInterval(() => {
        if (popup.closed) {
          window.clearInterval(timer);
          setOauthBusy(false);
          void refreshOAuthStatus();
        }
      }, 450);
    } catch (err: unknown) {
      setOauthBusy(false);
      setError(err instanceof Error ? err.message : 'Unable to start OAuth sign-in.');
    }
  };

  const handleOAuthDisconnect = async (targetProvider: TrackerProvider) => {
    try {
      await disconnectOAuthProvider(targetProvider);
      await refreshOAuthStatus();
      const msg = `Disconnected ${targetProvider} OAuth session.`;
      setInfoMsg(msg);
      emitCalqueToast({ title: msg, tone: 'info' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to disconnect OAuth session.');
    }
  };

  const persistInputs = () => {
    localStorage.setItem('velum_gh_token', ghToken);
    localStorage.setItem('velum_gh_owner', ghOwner);
    localStorage.setItem('velum_gh_repo', ghRepo);
    localStorage.setItem('velum_lin_token', linToken);
    localStorage.setItem('velum_lin_team', linTeamId);
    localStorage.setItem('velum_jira_domain', jiraDomain);
    localStorage.setItem('velum_jira_email', jiraEmail);
    localStorage.setItem('velum_jira_token', jiraToken);
    localStorage.setItem('velum_jira_project', jiraProjectKey);
  };

  const activeOAuth = oauthStatus?.[provider];
  const providerLabel =
    provider === 'github' ? 'GitHub' : provider === 'linear' ? 'Linear' : 'Atlassian Jira';

  const handlePushIssues = async () => {
    setError(null);
    setInfoMsg(null);
    setLoading(true);
    persistInputs();

    try {
      const results: CreatedIssueResult[] = [];
      const nextElements = [...boardPool];

      for (const el of syncable) {
        const payload = parseStickyToIssuePayload(el.text || '');
        const issue =
          provider === 'github'
            ? await createGitHubIssue({ token: ghToken, owner: ghOwner, repo: ghRepo }, payload)
            : provider === 'linear'
            ? await createLinearIssue({ token: linToken, teamId: linTeamId }, payload)
            : await createJiraIssue(
                {
                  domain: jiraDomain,
                  email: jiraEmail,
                  apiToken: jiraToken,
                  projectKey: jiraProjectKey,
                  issueType: jiraIssueType,
                },
                payload
              );

        results.push(issue);
        const idx = nextElements.findIndex((item) => item.id === el.id);
        if (idx !== -1) {
          nextElements[idx] = {
            ...nextElements[idx],
            link: issue.url,
            version: nextElements[idx].version + 1,
          };
        }
      }

      canvasAudio.play('snap');
      playTactileSound('success');
      emitCalqueToast({
        title: `Pushed ${results.length} issue${results.length === 1 ? '' : 's'} to ${providerLabel}`,
        tone: 'success',
      });
      onIssuesCreated(nextElements, results);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to push issues.');
    } finally {
      setLoading(false);
    }
  };

  const handlePullStatuses = async () => {
    setError(null);
    setInfoMsg(null);
    setLoading(true);
    persistInputs();

    try {
      const updates = await pullTrackedIssueStatuses({
        targets: linkedTargets,
        github: { token: ghToken || undefined },
        linear: { token: linToken || undefined },
        jira: {
          domain: jiraDomain || undefined,
          email: jiraEmail || undefined,
          apiToken: jiraToken || undefined,
        },
      });

      if (updates.length === 0) {
        setInfoMsg(
          'No tracker updates were returned. Confirm your OAuth connection or token has access to the linked issues.'
        );
        return;
      }

      const updateMap = new Map(updates.map((u) => [u.elementId, u.issue]));
      const nextElements = boardPool.map((el) => {
        const found = updateMap.get(el.id);
        return found ? applyPulledIssueStatusToElement(el, found) : el;
      });

      canvasAudio.play('snap');
      playTactileSound('success');
      emitCalqueToast({
        title: `Synced ${updates.length} linked card status${updates.length === 1 ? '' : 'es'}`,
        tone: 'success',
      });
      if (onStatusesPulled) {
        onStatusesPulled(nextElements, updates.length);
      } else {
        onIssuesCreated(
          nextElements,
          updates.map((u) => ({
            provider: u.issue.provider,
            id: u.issue.id,
            identifier: u.issue.identifier,
            title: u.issue.title,
            url: u.issue.url,
            status: u.issue.status,
          }))
        );
      }
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to pull live issue statuses.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        size="md"
        data-testid="issue-sync-modal"
        className="max-w-lg"
      >
        <DialogHeader>
          <DialogTitle className="font-display text-[17px]">Two-Way Issue Sync</DialogTitle>
          <DialogDescription>
            Push stickies to GitHub, Linear, or Jira — or pull live status updates onto board cards
          </DialogDescription>
        </DialogHeader>

        <DialogBody className="space-y-4">
          {/* Direction Switch: Push vs Pull */}
          <CalqueGlidingTabs<SyncDirection>
            ariaLabel="Sync direction"
            size="sm"
            value={direction}
            onChange={setDirection}
            className="w-full grid grid-cols-2 !rounded-[8px]"
            buttonClassName="rounded-[6px] tabular-nums"
            items={[
              {
                id: 'push',
                label: `Push Selection (${syncable.length})`,
                testId: 'sync-mode-push-btn',
              },
              {
                id: 'pull',
                label: `Pull Linked Statuses (${linkedTargets.length})`,
                testId: 'sync-mode-pull-btn',
              },
            ]}
          />

          {/* Provider Selector */}
          <CalqueGlidingTabs<TrackerProvider>
            ariaLabel="Issue tracker provider"
            size="sm"
            value={provider}
            onChange={(next) => {
              setProvider(next);
              setError(null);
              setInfoMsg(null);
            }}
            className="w-full grid grid-cols-3 !rounded-[8px]"
            buttonClassName="rounded-[6px]"
            items={[
              { id: 'github', label: 'GitHub Issues', testId: 'provider-github-btn' },
              { id: 'linear', label: 'Linear Tasks', testId: 'provider-linear-btn' },
              { id: 'jira', label: 'Atlassian Jira', testId: 'provider-jira-btn' },
            ]}
          />

          {/* OAuth 2.0 Connection Strip */}
          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface-subtle)]">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[var(--velum-ink)] truncate">
                {activeOAuth?.connected
                  ? `Connected to ${providerLabel}${activeOAuth.accountLabel ? ` (${activeOAuth.accountLabel})` : ''}`
                  : `${providerLabel} OAuth 2.0`}
              </div>
              <div className="text-[11px] text-[var(--velum-ink-secondary)]">
                {activeOAuth?.connected
                  ? 'Authenticated server session active — tokens stay server-side.'
                  : activeOAuth?.configured
                  ? 'Authorize via popup or supply a personal API token below.'
                  : 'OAuth client secrets optional — enter an API token directly below.'}
              </div>
            </div>
            {activeOAuth?.connected ? (
              <Button
                variant="secondary"
                size="xs"
                data-testid="oauth-disconnect-btn"
                onClick={() => void handleOAuthDisconnect(provider)}
              >
                Disconnect
              </Button>
            ) : (
              <Button
                variant="secondary"
                size="xs"
                loading={oauthBusy}
                data-testid="oauth-connect-btn"
                onClick={() => void handleOAuthConnect(provider)}
              >
                {oauthBusy ? 'Waiting...' : 'Connect OAuth'}
              </Button>
            )}
          </div>

          {provider === 'github' && (
            <div className="space-y-3">
              <Field
                label={`Personal Access Token ${activeOAuth?.connected ? '(optional when OAuth connected)' : ''}`}
              >
                <Input
                  type="password"
                  data-testid="gh-token-input"
                  placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
                  value={ghToken}
                  onChange={(e) => setGhToken(e.target.value)}
                  className="text-xs"
                />
              </Field>
              {direction === 'push' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <Field label="Repo Owner">
                    <Input
                      type="text"
                      data-testid="gh-owner-input"
                      placeholder="e.g. acme-corp"
                      value={ghOwner}
                      onChange={(e) => setGhOwner(e.target.value)}
                      className="text-xs"
                    />
                  </Field>
                  <Field label="Repository Name">
                    <Input
                      type="text"
                      data-testid="gh-repo-input"
                      placeholder="e.g. core-engine"
                      value={ghRepo}
                      onChange={(e) => setGhRepo(e.target.value)}
                      className="text-xs"
                    />
                  </Field>
                </div>
              )}
            </div>
          )}

          {provider === 'linear' && (
            <div className="space-y-3">
              <Field
                label={`Linear API Key ${activeOAuth?.connected ? '(optional when OAuth connected)' : ''}`}
              >
                <Input
                  type="password"
                  data-testid="lin-token-input"
                  placeholder="lin_api_xxxxxxxxxxxxxxxxxxxx"
                  value={linToken}
                  onChange={(e) => setLinToken(e.target.value)}
                  className="text-xs"
                />
              </Field>
              {direction === 'push' && (
                <Field label="Linear Team ID">
                  <Input
                    type="text"
                    data-testid="lin-team-input"
                    placeholder="e.g. ENG or team UUID"
                    value={linTeamId}
                    onChange={(e) => setLinTeamId(e.target.value)}
                    className="text-xs"
                  />
                </Field>
              )}
            </div>
          )}

          {provider === 'jira' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <Field label="Jira Site Domain">
                  <Input
                    type="text"
                    data-testid="jira-domain-input"
                    placeholder="acme.atlassian.net"
                    value={jiraDomain}
                    onChange={(e) => setJiraDomain(e.target.value)}
                    className="text-xs"
                  />
                </Field>
                {direction === 'push' ? (
                  <Field label="Project Key & Type">
                    <div className="flex gap-1.5">
                      <Input
                        type="text"
                        data-testid="jira-project-input"
                        placeholder="ENG"
                        value={jiraProjectKey}
                        onChange={(e) => setJiraProjectKey(e.target.value.toUpperCase())}
                        className="w-24 text-xs"
                      />
                      <Select
                        ariaLabel="Jira issue type"
                        value={jiraIssueType}
                        onChange={setJiraIssueType}
                        options={JIRA_ISSUE_TYPE_OPTIONS}
                        className="flex-1"
                      />
                    </div>
                  </Field>
                ) : (
                  <div className="flex items-end text-[11.5px] text-[var(--velum-ink-muted)] pb-2">
                    Pull scans all GitHub, Linear &amp; Jira links on this board.
                  </div>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <Field label="Atlassian Account Email">
                  <Input
                    type="email"
                    data-testid="jira-email-input"
                    placeholder="you@company.com"
                    value={jiraEmail}
                    onChange={(e) => setJiraEmail(e.target.value)}
                    className="text-xs"
                  />
                </Field>
                <Field label={`Jira API Token ${activeOAuth?.connected ? '(optional)' : ''}`}>
                  <Input
                    type="password"
                    data-testid="jira-token-input"
                    placeholder="ATATT3x..."
                    value={jiraToken}
                    onChange={(e) => setJiraToken(e.target.value)}
                    className="text-xs"
                  />
                </Field>
              </div>
            </div>
          )}

          {infoMsg && (
            <div
              role="status"
              className="p-2.5 rounded-[8px] bg-[var(--velum-success-soft)] border border-[color-mix(in_srgb,var(--velum-success)_28%,transparent)] text-[var(--velum-ink)] text-xs font-medium"
            >
              {infoMsg}
            </div>
          )}

          {error && (
            <ErrorState
              compact
              title="Issue sync error"
              message={error}
              onRetry={direction === 'push' ? handlePushIssues : handlePullStatuses}
            />
          )}
        </DialogBody>

        <DialogFooter>
          <Button variant="secondary" size="sm" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          {direction === 'push' ? (
            <Button
              variant="primary"
              size="sm"
              loading={loading}
              data-testid="submit-issue-sync-btn"
              onClick={() => void handlePushIssues()}
              disabled={syncable.length === 0}
            >
              {loading
                ? 'Pushing Issues...'
                : `Push ${syncable.length} Item${syncable.length === 1 ? '' : 's'} → ${providerLabel}`}
            </Button>
          ) : (
            <Button
              variant="primary"
              size="sm"
              loading={loading}
              data-testid="submit-issue-pull-btn"
              onClick={() => void handlePullStatuses()}
              disabled={linkedTargets.length === 0}
            >
              {loading
                ? 'Syncing Statuses...'
                : `Refresh ${linkedTargets.length} Linked Card${linkedTargets.length === 1 ? '' : 's'}`}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
