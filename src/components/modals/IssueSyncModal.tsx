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
import { emitCalqueToast } from '../ui/CalqueToast';

type TrackerProvider = 'github' | 'linear' | 'jira';
type SyncDirection = 'push' | 'pull';

interface IssueSyncModalProps {
  elements: ExcalidrawElement[];
  allElements?: ExcalidrawElement[];
  onClose: () => void;
  onIssuesCreated: (updatedElements: ExcalidrawElement[], results: CreatedIssueResult[]) => void;
  onStatusesPulled?: (updatedElements: ExcalidrawElement[], updatedCount: number) => void;
}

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
    const next = await fetchOAuthStatus();
    if (next) setOauthStatus(next);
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
        setInfoMsg(`${(data.provider || provider).toUpperCase()} connected via OAuth.`);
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
    await disconnectOAuthProvider(targetProvider);
    await refreshOAuthStatus();
    setInfoMsg(`Disconnected ${targetProvider} OAuth session.`);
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
      emitCalqueToast({ title: `Pushed ${results.length} issue${results.length === 1 ? '' : 's'} to ${providerLabel}`, tone: 'success' });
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

  const activeOAuth = oauthStatus?.[provider];
  const providerLabel =
    provider === 'github' ? 'GitHub' : provider === 'linear' ? 'Linear' : 'Atlassian Jira';

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="issue-sync-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 oc-command-overlay"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-[14px] oc-command-dialog oc-floating-paper p-6 shadow-2xl text-[#000000] dark:text-[#ffffff]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3.5 border-b border-[#e6e6e6] dark:border-[#2a2a2e]">
          <div>
            <h2 className="font-display text-[17px] font-semibold tracking-[-0.02em] text-[#000000] dark:text-[#ffffff]">
              Two-Way Issue Sync
            </h2>
            <p className="text-xs text-[#000000]/65 dark:text-white/65">
              Push stickies to GitHub, Linear, or Jira — or pull live status updates onto board cards
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close issue sync modal"
            className="w-7 h-7 rounded-[6px] bg-[#f7f7f5] dark:bg-[#1f1f23] flex items-center justify-center text-[#000000] dark:text-[#ffffff] hover:bg-[#e6e6e6] dark:hover:bg-[#2a2a2e] cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="py-4 space-y-4">
          {/* Direction Switch: Push vs Pull */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-[8px] bg-[#f7f7f5] dark:bg-[#1a1a1e] border border-[#e6e6e6] dark:border-[#2a2a2e]">
            <button
              type="button"
              data-testid="sync-mode-push-btn"
              onClick={() => setDirection('push')}
              className={`py-1.5 rounded-[8px] text-xs font-semibold cursor-pointer transition-colors ${
                direction === 'push'
                  ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                  : 'text-[#000000]/70 dark:text-white/70 hover:text-[#000000] dark:hover:text-[#ffffff]'
              }`}
            >
              Push Selection ({syncable.length})
            </button>
            <button
              type="button"
              data-testid="sync-mode-pull-btn"
              onClick={() => setDirection('pull')}
              className={`py-1.5 rounded-[8px] text-xs font-semibold cursor-pointer transition-colors ${
                direction === 'pull'
                  ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                  : 'text-[#000000]/70 dark:text-white/70 hover:text-[#000000] dark:hover:text-[#ffffff]'
              }`}
            >
              Pull Linked Statuses ({linkedTargets.length})
            </button>
          </div>

          {/* Provider Selector */}
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-[8px] bg-[#f7f7f5] dark:bg-[#1a1a1e] border border-[#e6e6e6] dark:border-[#2a2a2e]">
            {(
              [
                { id: 'github', label: 'GitHub Issues' },
                { id: 'linear', label: 'Linear Tasks' },
                { id: 'jira', label: 'Atlassian Jira' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                data-testid={`provider-${tab.id}-btn`}
                onClick={() => {
                  setProvider(tab.id);
                  setError(null);
                  setInfoMsg(null);
                }}
                className={`py-1.5 rounded-[8px] text-xs font-semibold cursor-pointer transition-colors ${
                  provider === tab.id
                    ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                    : 'text-[#000000]/70 dark:text-white/70 hover:text-[#000000] dark:hover:text-[#ffffff]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* OAuth 2.0 Connection Strip */}
          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1a1a1e]">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#000000] dark:text-[#ffffff]">
                {activeOAuth?.connected
                  ? `Connected to ${providerLabel}${activeOAuth.accountLabel ? ` (${activeOAuth.accountLabel})` : ''}`
                  : `${providerLabel} OAuth 2.0`}
              </div>
              <div className="text-[11px] text-[#000000]/60 dark:text-white/60">
                {activeOAuth?.connected
                  ? 'Authenticated server session active — tokens stay server-side.'
                  : activeOAuth?.configured
                  ? 'Authorize via popup or supply a personal API token below.'
                  : 'OAuth client secrets optional — enter an API token directly below.'}
              </div>
            </div>
            {activeOAuth?.connected ? (
              <button
                type="button"
                data-testid="oauth-disconnect-btn"
                onClick={() => void handleOAuthDisconnect(provider)}
                className="px-3 py-1.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] text-xs font-semibold hover:bg-[#f0f0ed] dark:hover:bg-[#222226] cursor-pointer shrink-0"
              >
                Disconnect
              </button>
            ) : (
              <button
                type="button"
                data-testid="oauth-connect-btn"
                disabled={oauthBusy}
                onClick={() => void handleOAuthConnect(provider)}
                className="px-3 py-1.5 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-xs font-semibold cursor-pointer disabled:opacity-50 shrink-0"
              >
                {oauthBusy ? 'Waiting...' : 'Connect OAuth'}
              </button>
            )}
          </div>

          {provider === 'github' && (
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#000000]/65 dark:text-white/65 mb-1">
                  Personal Access Token {activeOAuth?.connected ? '(optional when OAuth connected)' : ''}
                </label>
                <input
                  type="password"
                  data-testid="gh-token-input"
                  placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
                  value={ghToken}
                  onChange={(e) => setGhToken(e.target.value)}
                  className="w-full h-9 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#0a0a0b] text-xs text-[#000000] dark:text-[#ffffff] focus:outline-none focus:border-[#000000] dark:focus:border-[#ffffff]"
                />
              </div>
              {direction === 'push' && (
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#000000]/65 dark:text-white/65 mb-1">
                      Repo Owner
                    </label>
                    <input
                      type="text"
                      data-testid="gh-owner-input"
                      placeholder="e.g. acme-corp"
                      value={ghOwner}
                      onChange={(e) => setGhOwner(e.target.value)}
                      className="w-full h-9 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#0a0a0b] text-xs text-[#000000] dark:text-[#ffffff] focus:outline-none focus:border-[#000000]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#000000]/65 dark:text-white/65 mb-1">
                      Repository Name
                    </label>
                    <input
                      type="text"
                      data-testid="gh-repo-input"
                      placeholder="e.g. core-engine"
                      value={ghRepo}
                      onChange={(e) => setGhRepo(e.target.value)}
                      className="w-full h-9 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#0a0a0b] text-xs text-[#000000] dark:text-[#ffffff] focus:outline-none focus:border-[#000000]"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {provider === 'linear' && (
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#000000]/65 dark:text-white/65 mb-1">
                  Linear API Key {activeOAuth?.connected ? '(optional when OAuth connected)' : ''}
                </label>
                <input
                  type="password"
                  data-testid="lin-token-input"
                  placeholder="lin_api_xxxxxxxxxxxxxxxxxxxx"
                  value={linToken}
                  onChange={(e) => setLinToken(e.target.value)}
                  className="w-full h-9 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#0a0a0b] text-xs text-[#000000] dark:text-[#ffffff] focus:outline-none focus:border-[#000000]"
                />
              </div>
              {direction === 'push' && (
                <div>
                  <label className="block text-[11px] font-semibold text-[#000000]/65 dark:text-white/65 mb-1">
                    Linear Team ID
                  </label>
                  <input
                    type="text"
                    data-testid="lin-team-input"
                    placeholder="e.g. ENG or team UUID"
                    value={linTeamId}
                    onChange={(e) => setLinTeamId(e.target.value)}
                    className="w-full h-9 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#0a0a0b] text-xs text-[#000000] dark:text-[#ffffff] focus:outline-none focus:border-[#000000]"
                  />
                </div>
              )}
            </div>
          )}

          {provider === 'jira' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-[#000000]/65 dark:text-white/65 mb-1">
                    Jira Site Domain
                  </label>
                  <input
                    type="text"
                    data-testid="jira-domain-input"
                    placeholder="acme.atlassian.net"
                    value={jiraDomain}
                    onChange={(e) => setJiraDomain(e.target.value)}
                    className="w-full h-9 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#0a0a0b] text-xs text-[#000000] dark:text-[#ffffff] focus:outline-none focus:border-[#000000]"
                  />
                </div>
                {direction === 'push' ? (
                  <div>
                    <label className="block text-[11px] font-semibold text-[#000000]/65 dark:text-white/65 mb-1">
                      Project Key &amp; Type
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        data-testid="jira-project-input"
                        placeholder="ENG"
                        value={jiraProjectKey}
                        onChange={(e) => setJiraProjectKey(e.target.value.toUpperCase())}
                        className="w-24 h-9 px-2.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#0a0a0b] text-xs text-[#000000] dark:text-[#ffffff] focus:outline-none focus:border-[#000000]"
                      />
                      <select
                        aria-label="Jira issue type"
                        value={jiraIssueType}
                        onChange={(e) => setJiraIssueType(e.target.value)}
                        className="flex-1 h-9 px-2 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#0a0a0b] text-xs text-[#000000] dark:text-[#ffffff]"
                      >
                        <option value="Task">Task</option>
                        <option value="Story">Story</option>
                        <option value="Bug">Bug</option>
                      </select>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-end text-[11px] text-[#000000]/60 dark:text-white/60 pb-2">
                    Pull scans all GitHub, Linear &amp; Jira links on this board.
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-[#000000]/65 dark:text-white/65 mb-1">
                    Atlassian Account Email
                  </label>
                  <input
                    type="email"
                    data-testid="jira-email-input"
                    placeholder="you@company.com"
                    value={jiraEmail}
                    onChange={(e) => setJiraEmail(e.target.value)}
                    className="w-full h-9 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#0a0a0b] text-xs text-[#000000] dark:text-[#ffffff] focus:outline-none focus:border-[#000000]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#000000]/65 dark:text-white/65 mb-1">
                    Jira API Token {activeOAuth?.connected ? '(optional)' : ''}
                  </label>
                  <input
                    type="password"
                    data-testid="jira-token-input"
                    placeholder="ATATT3x..."
                    value={jiraToken}
                    onChange={(e) => setJiraToken(e.target.value)}
                    className="w-full h-9 px-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#0a0a0b] text-xs text-[#000000] dark:text-[#ffffff] focus:outline-none focus:border-[#000000]"
                  />
                </div>
              </div>
            </div>
          )}

          {infoMsg && (
            <div className="p-2.5 rounded-[8px] bg-[#dceeb1] text-[#000000] text-xs font-medium">
              {infoMsg}
            </div>
          )}

          {error && (
            <div className="p-2.5 rounded-[8px] bg-red-500/10 border border-red-500/25 text-red-600 dark:text-red-400 text-xs">
              {error}
            </div>
          )}

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-3.5 py-2 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] text-xs font-semibold hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] cursor-pointer"
            >
              Cancel
            </button>
            {direction === 'push' ? (
              <button
                type="button"
                data-testid="submit-issue-sync-btn"
                onClick={handlePushIssues}
                disabled={loading || syncable.length === 0}
                className="px-4 py-2 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {loading
                  ? 'Pushing Issues...'
                  : `Push ${syncable.length} Item${syncable.length === 1 ? '' : 's'} → ${providerLabel}`}
              </button>
            ) : (
              <button
                type="button"
                data-testid="submit-issue-pull-btn"
                onClick={handlePullStatuses}
                disabled={loading || linkedTargets.length === 0}
                className="px-4 py-2 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {loading
                  ? 'Syncing Statuses...'
                  : `Refresh ${linkedTargets.length} Linked Card${linkedTargets.length === 1 ? '' : 's'}`}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
