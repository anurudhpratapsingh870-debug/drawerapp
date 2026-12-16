import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createGitHubIssue,
  createLinearIssue,
  parseStickyToIssuePayload,
} from './issueTrackerService';

describe('issueTrackerService', () => {
  it('parses sticky text into title and description payload cleanly', () => {
    const text = 'Implement OAuth PKCE Flow\n- Add token refresh\n- Support state param';
    const payload = parseStickyToIssuePayload(text);
    assert.equal(payload.title, 'Implement OAuth PKCE Flow');
    assert.equal(payload.description, '- Add token refresh\n- Support state param');
    assert.ok(payload.labels?.includes('velum-sticky'));
  });

  it('dispatches valid GitHub issue creation request and parses result', async () => {
    const mockFetch = (async (url: string | URL | Request, init?: RequestInit) => {
      assert.equal(url, 'https://api.github.com/repos/acme/project/issues');
      assert.equal(init?.method, 'POST');
      const body = JSON.parse(init?.body as string);
      assert.equal(body.title, 'Fix canvas zoom jitter');
      return {
        ok: true,
        status: 201,
        json: async () => ({
          id: 99482,
          number: 42,
          html_url: 'https://github.com/acme/project/issues/42',
          title: 'Fix canvas zoom jitter',
        }),
      } as Response;
    }) as unknown as typeof fetch;

    const result = await createGitHubIssue(
      { token: 'ghp_secretToken', owner: 'acme', repo: 'project' },
      { title: 'Fix canvas zoom jitter', description: 'Investigate wheel delta.' },
      mockFetch
    );

    assert.equal(result.provider, 'github');
    assert.equal(result.identifier, '#42');
    assert.equal(result.url, 'https://github.com/acme/project/issues/42');
  });

  it('dispatches valid Linear GraphQL issue mutation and parses result', async () => {
    const mockFetch = (async (url: string | URL | Request, init?: RequestInit) => {
      assert.equal(url, 'https://api.linear.app/graphql');
      assert.equal(init?.method, 'POST');
      const body = JSON.parse(init?.body as string);
      assert.equal(body.variables.input.title, 'Migrate to Web Audio');
      return {
        ok: true,
        status: 200,
        json: async () => ({
          data: {
            issueCreate: {
              success: true,
              issue: {
                id: 'lin-iss-1',
                identifier: 'VEL-88',
                title: 'Migrate to Web Audio',
                url: 'https://linear.app/velum/issue/VEL-88',
              },
            },
          },
        }),
      } as Response;
    }) as unknown as typeof fetch;

    const result = await createLinearIssue(
      { token: 'lin_api_testKey', teamId: 'team-velum' },
      { title: 'Migrate to Web Audio' },
      mockFetch
    );

    assert.equal(result.provider, 'linear');
    assert.equal(result.identifier, 'VEL-88');
    assert.equal(result.url, 'https://linear.app/velum/issue/VEL-88');
  });

  it('throws friendly errors when required credentials are missing', async () => {
    await assert.rejects(
      async () => createGitHubIssue({ token: '', owner: 'o', repo: 'r' }, { title: 'T' }),
      /GitHub token/
    );

    await assert.rejects(
      async () => createLinearIssue({ token: '', teamId: 't' }, { title: 'T' }),
      /Linear API key/
    );
  });
});
