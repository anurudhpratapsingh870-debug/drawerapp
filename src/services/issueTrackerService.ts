/**
 * Real Two-Way Issue Tracker & Workspace Connectors Service
 * Supports GitHub Issues, Linear GraphQL, Atlassian Jira Cloud REST v3,
 * OAuth 2.0 popup connection flows, and Slack/Teams board digest posting.
 */

import { authorizedFetch } from './clientAuth';
import type { OAuthProviderId } from '../utils/serverOAuthHelpers';
import type { SyncedIssueRecord } from '../utils/workspaceConnectorsEngine';

export interface GitHubIssueConfig {
  token: string;
  owner: string;
  repo: string;
}

export interface LinearIssueConfig {
  token: string;
  teamId: string;
}

export interface JiraIssueConfig {
  domain?: string;
  email?: string;
  apiToken?: string;
  projectKey: string;
  issueType?: string;
}

export interface CreatedIssueResult {
  provider: 'github' | 'linear' | 'jira';
  id: string | number;
  identifier: string;
  title: string;
  url: string;
  status?: string;
}

export interface IssuePayload {
  title: string;
  description?: string;
  labels?: string[];
}

export type OAuthConnectionSummary = Record<
  OAuthProviderId,
  {
    connected: boolean;
    configured: boolean;
    callbackPath: string;
    accountLabel?: string;
    cloudId?: string;
  }
>;

export async function fetchOAuthStatus(): Promise<OAuthConnectionSummary | null> {
  try {
    const resp = await fetch('/api/oauth/status', { credentials: 'include' });
    if (!resp.ok) return null;
    const data = (await resp.json()) as { providers?: OAuthConnectionSummary };
    return data.providers || null;
  } catch {
    return null;
  }
}

export async function disconnectOAuthProvider(provider: OAuthProviderId): Promise<boolean> {
  const resp = await fetch(`/api/oauth/${provider}/logout`, {
    method: 'POST',
    credentials: 'include',
  });
  return resp.ok;
}

export async function fetchOAuthAuthorizeUrl(provider: OAuthProviderId): Promise<{ url: string }> {
  const resp = await fetch(`/api/oauth/${provider}/url`, { credentials: 'include' });
  const data = (await resp.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!resp.ok || !data.url) {
    throw new Error(data.error || `Could not get ${provider} authorization URL.`);
  }
  return { url: data.url };
}

/**
 * Creates a real GitHub issue via GitHub REST v3 API.
 */
export async function createGitHubIssue(
  config: GitHubIssueConfig,
  payload: IssuePayload,
  fetchFn = fetch
): Promise<CreatedIssueResult> {
  const { token, owner, repo } = config;
  if (!owner || !repo) {
    throw new Error('GitHub repository owner and repo name are required.');
  }

  if (token.trim()) {
    const endpoint = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/issues`;
    const response = await fetchFn(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token.trim()}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
        'X-GitHub-Api-Version': '2022-11-28',
      },
      body: JSON.stringify({
        title: payload.title.trim(),
        body: payload.description || 'Created from Calque Studio whiteboard ceremony.',
        labels: payload.labels && payload.labels.length > 0 ? payload.labels : ['calque-board'],
      }),
    });

    if (!response.ok) {
      const errBody = await response.text();
      throw new Error(`GitHub API error (${response.status}): ${errBody.slice(0, 160)}`);
    }

    const data = (await response.json()) as {
      id: number;
      number: number;
      html_url: string;
      title: string;
      state?: string;
    };

    return {
      provider: 'github',
      id: data.id,
      identifier: `#${data.number}`,
      title: data.title,
      url: data.html_url,
      status: data.state || 'open',
    };
  }

  if (typeof window === 'undefined' || fetchFn !== fetch) {
    throw new Error('GitHub token or OAuth connection required.');
  }

  // Fallback: use server-side OAuth session cookie proxy
  const proxyResp = await authorizedFetch('/api/integrations/issues/push', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      provider: 'github',
      config: { owner, repo },
      payload,
    }),
  });
  const proxyData = (await proxyResp.json().catch(() => ({}))) as {
    issue?: CreatedIssueResult;
    error?: string;
  };
  if (!proxyResp.ok || !proxyData.issue) {
    throw new Error(proxyData.error || 'GitHub token or OAuth connection required.');
  }
  return proxyData.issue;
}

/**
 * Creates a real Linear issue via Linear GraphQL API or OAuth proxy.
 */
export async function createLinearIssue(
  config: LinearIssueConfig,
  payload: IssuePayload,
  fetchFn = fetch
): Promise<CreatedIssueResult> {
  const { token, teamId } = config;
  if (!teamId) {
    throw new Error('Linear Team ID is required.');
  }

  if (token.trim()) {
    const query = `
      mutation CreateIssue($input: IssueCreateInput!) {
        issueCreate(input: $input) {
          success
          issue {
            id
            identifier
            title
            url
            state { name }
          }
        }
      }
    `;

    const response = await fetchFn('https://api.linear.app/graphql', {
      method: 'POST',
      headers: {
        Authorization: token.trim(),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query,
        variables: {
          input: {
            teamId: teamId.trim(),
            title: payload.title.trim(),
            description: payload.description || 'Created from Calque Studio collaborative whiteboard.',
          },
        },
      }),
    });

    if (!response.ok) {
      const errBody = await response.text();
      throw new Error(`Linear API error (${response.status}): ${errBody.slice(0, 160)}`);
    }

    const json = (await response.json()) as {
      data?: {
        issueCreate?: {
          success: boolean;
          issue?: {
            id: string;
            identifier: string;
            title: string;
            url: string;
            state?: { name?: string };
          };
        };
      };
      errors?: Array<{ message: string }>;
    };

    if (json.errors && json.errors.length > 0) {
      throw new Error(`Linear GraphQL error: ${json.errors[0].message}`);
    }

    const created = json.data?.issueCreate?.issue;
    if (!created) {
      throw new Error('Linear did not return a created issue record.');
    }

    return {
      provider: 'linear',
      id: created.id,
      identifier: created.identifier,
      title: created.title,
      url: created.url,
      status: created.state?.name || 'Backlog',
    };
  }

  if (typeof window === 'undefined' || fetchFn !== fetch) {
    throw new Error('Linear API key or OAuth connection required.');
  }

  const proxyResp = await authorizedFetch('/api/integrations/issues/push', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      provider: 'linear',
      config: { teamId },
      payload,
    }),
  });
  const proxyData = (await proxyResp.json().catch(() => ({}))) as {
    issue?: CreatedIssueResult;
    error?: string;
  };
  if (!proxyResp.ok || !proxyData.issue) {
    throw new Error(proxyData.error || 'Linear API key or OAuth connection required.');
  }
  return proxyData.issue;
}

/**
 * Creates a Jira Cloud issue via server proxy (supports Atlassian OAuth 2.0 OR Jira API Token).
 */
export async function createJiraIssue(
  config: JiraIssueConfig,
  payload: IssuePayload
): Promise<CreatedIssueResult> {
  if (!config.projectKey?.trim()) {
    throw new Error('Jira Project Key (e.g. ENG) is required.');
  }
  const resp = await authorizedFetch('/api/integrations/issues/push', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      provider: 'jira',
      config,
      payload,
    }),
  });
  const data = (await resp.json().catch(() => ({}))) as {
    issue?: CreatedIssueResult;
    error?: string;
  };
  if (!resp.ok || !data.issue) {
    throw new Error(data.error || 'Jira sync failed.');
  }
  return data.issue;
}

/**
 * Two-Way Pull: Fetches current live statuses/titles from GitHub, Linear, or Jira
 * for linked canvas items so board stickies stay in sync with engineering reality.
 */
export async function pullTrackedIssueStatuses(params: {
  targets: Array<{ elementId: string; url: string }>;
  github?: Partial<GitHubIssueConfig>;
  linear?: Partial<LinearIssueConfig>;
  jira?: Partial<JiraIssueConfig>;
}): Promise<Array<{ elementId: string; issue: SyncedIssueRecord }>> {
  const resp = await authorizedFetch('/api/integrations/issues/pull', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = (await resp.json().catch(() => ({}))) as {
    updates?: Array<{ elementId: string; issue: SyncedIssueRecord }>;
    error?: string;
  };
  if (!resp.ok) {
    throw new Error(data.error || 'Failed to pull issue statuses.');
  }
  return data.updates || [];
}

/**
 * Posts formatted Slack Block Kit or Microsoft Teams Adaptive Card board digest
 * through our SSRF-safe server relay.
 */
export async function sendWorkspaceConnectorDigest(params: {
  connector: 'slack' | 'teams';
  webhookUrl?: string;
  title: string;
  summary: string;
  boardUrl: string;
  actionItems: string[];
}): Promise<{ ok: boolean; status?: number; message?: string }> {
  const resp = await authorizedFetch('/api/integrations/connectors/send', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = (await resp.json().catch(() => ({}))) as {
    ok?: boolean;
    status?: number;
    error?: string;
    message?: string;
  };
  if (!resp.ok || !data.ok) {
    throw new Error(data.error || 'Connector post failed.');
  }
  return { ok: true, status: data.status, message: data.message };
}

/**
 * Parses sticky or card content into issue title and description.
 */
export function parseStickyToIssuePayload(text: string): IssuePayload {
  const cleaned = (text || '').trim().replace(/^\[(?:[^\]]+)\]\s*\n?/, '');
  if (!cleaned) {
    return { title: 'Untitled Whiteboard Task' };
  }

  const lines = cleaned.split('\n').map((l) => l.trim()).filter(Boolean);
  const title = lines[0].replace(/^[-*•]\s+/, '').replace(/^\[[ x]\]\s+/i, '');
  const description = lines.length > 1 ? lines.slice(1).join('\n') : undefined;

  return {
    title: title.slice(0, 120),
    description,
    labels: ['velum-sticky'],
  };
}
