import type { ExcalidrawElement } from '../types/excalidraw.ts';

export type TrackedIssueState = 'open' | 'in-progress' | 'done';

export interface SyncedIssueRecord {
  provider: 'github' | 'linear' | 'jira';
  id: string | number;
  identifier: string;
  title: string;
  status: string;
  normalizedState: TrackedIssueState;
  url: string;
  assignee?: string;
  updatedAt?: string;
}

export function normalizeTrackerStatus(rawStatus: string): TrackedIssueState {
  const s = (rawStatus || '').trim().toLowerCase();
  if (/done|closed|resolved|completed|merged|shipped/.test(s)) return 'done';
  if (/progress|review|started|doing|active|testing/.test(s)) return 'in-progress';
  return 'open';
}

export function extractLinkedTrackerTarget(link?: string | null): {
  provider: 'github' | 'linear' | 'jira';
  owner?: string;
  repo?: string;
  issueNumber?: string;
  identifier: string;
  url: string;
} | null {
  if (!link) return null;
  const ghMatch = link.match(/^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/issues\/(\d+)/i);
  if (ghMatch) {
    return {
      provider: 'github',
      owner: ghMatch[1],
      repo: ghMatch[2],
      issueNumber: ghMatch[3],
      identifier: `#${ghMatch[3]}`,
      url: link,
    };
  }
  const linMatch = link.match(/^https?:\/\/linear\.app\/[^/]+\/issue\/([A-Z]+-\d+)/i);
  if (linMatch) {
    return {
      provider: 'linear',
      identifier: linMatch[1].toUpperCase(),
      url: link,
    };
  }
  const jiraMatch = link.match(/\/browse\/([A-Z][A-Z0-9]+-\d+)/i);
  if (jiraMatch) {
    return {
      provider: 'jira',
      identifier: jiraMatch[1].toUpperCase(),
      url: link,
    };
  }
  return null;
}

/**
 * Strips previous synced tracker badge prefix (e.g. "[ENG-42 · In Progress] ") and applies
 * up-to-date two-way tracker status cleanly on canvas elements.
 */
export function applyPulledIssueStatusToElement(
  el: ExcalidrawElement,
  issue: SyncedIssueRecord
): ExcalidrawElement {
  const rawText = (el.text || '').trim();
  const stripped = rawText.replace(/^\[(?:[^\]]+)\]\s*\n?/, '').trim();
  const badge = `[${issue.identifier} · ${issue.status}]`;
  const nextText = stripped ? `${badge}\n${stripped}` : badge;

  const isDone = issue.normalizedState === 'done';
  const nextBg =
    el.type === 'sticky'
      ? isDone
        ? '#DCFCE7'
        : issue.normalizedState === 'in-progress'
        ? '#DBEAFE'
        : '#FEF08A'
      : el.backgroundColor;

  return {
    ...el,
    text: nextText,
    link: issue.url,
    backgroundColor: nextBg,
    version: el.version + 1,
  };
}

export function buildSlackBoardDigestPayload(params: {
  title: string;
  summary: string;
  boardUrl: string;
  actionItems: string[];
  actor?: string;
}): Record<string, unknown> {
  const cleanItems = params.actionItems.slice(0, 6).map((t) => `• ${t}`);
  return {
    text: `Velum Update — ${params.title}`,
    blocks: [
      {
        type: 'header',
        text: { type: 'plain_text', text: params.title.slice(0, 140), emoji: true },
      },
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `${params.summary}\n${cleanItems.length > 0 ? `\n*Highlights & Action Items*\n${cleanItems.join('\n')}` : ''}`,
        },
      },
      {
        type: 'context',
        elements: [
          {
            type: 'mrkdwn',
            text: `Shared by *${params.actor || 'Velum Facilitator'}* · <${params.boardUrl}|Open Board in Velum>`,
          },
        ],
      },
    ],
  };
}

export function buildTeamsAdaptiveCardPayload(params: {
  title: string;
  summary: string;
  boardUrl: string;
  actionItems: string[];
  actor?: string;
}): Record<string, unknown> {
  return {
    type: 'message',
    attachments: [
      {
        contentType: 'application/vnd.microsoft.card.adaptive',
        content: {
          $schema: 'http://adaptivecards.io/schemas/adaptive-card.json',
          type: 'AdaptiveCard',
          version: '1.4',
          body: [
            {
              type: 'TextBlock',
              text: params.title,
              weight: 'Bolder',
              size: 'Medium',
              wrap: true,
            },
            {
              type: 'TextBlock',
              text: params.summary,
              wrap: true,
            },
            ...(params.actionItems.length > 0
              ? [
                  {
                    type: 'FactSet',
                    facts: params.actionItems.slice(0, 6).map((item, idx) => ({
                      title: `Item ${idx + 1}`,
                      value: item,
                    })),
                  },
                ]
              : []),
            {
              type: 'TextBlock',
              text: `Shared by ${params.actor || 'Velum Facilitator'}`,
              isSubtle: true,
              size: 'Small',
            },
          ],
          actions: [
            {
              type: 'Action.OpenUrl',
              title: 'Open Board in Velum',
              url: params.boardUrl,
            },
          ],
        },
      },
    ],
  };
}

/**
 * Generates a Google Docs-ready Markdown outline from board frames, stickies, and nodes.
 */
export function buildGoogleDocOutlineMarkdown(
  title: string,
  elements: ExcalidrawElement[]
): string {
  const visible = elements.filter((e) => !e.isDeleted);
  const frames = visible.filter((e) => e.type === 'frame');
  const stickies = visible.filter((e) => e.type === 'sticky' && e.text?.trim());
  const shapes = visible.filter(
    (e) => (e.type === 'rectangle' || e.type === 'diamond' || e.type === 'ellipse' || e.type === 'text') && e.text?.trim()
  );

  const lines: string[] = [
    `# ${title || 'Calque Workspace Document'}`,
    '',
    `> Exported for Google Docs · ${visible.length} canvas objects`,
    '',
  ];

  if (frames.length > 0) {
    lines.push('## Sections & Frames');
    frames.forEach((f, idx) => {
      lines.push(`### ${idx + 1}. ${f.frameName || f.text || `Frame ${idx + 1}`}`);
    });
    lines.push('');
  }

  if (stickies.length > 0) {
    lines.push('## Workshop Sticky Notes');
    const sorted = [...stickies].sort((a, b) => (b.votes || 0) - (a.votes || 0));
    sorted.forEach((s) => {
      const votes = s.votes ? ` (${s.votes} votes)` : '';
      const author = s.authorName ? ` — _${s.authorName}_` : '';
      const link = s.link ? ` ([Linked Issue](${s.link}))` : '';
      lines.push(`- ${s.text!.replace(/\n+/g, ' ')}${votes}${author}${link}`);
    });
    lines.push('');
  }

  if (shapes.length > 0) {
    lines.push('## Diagram Nodes & Specifications');
    shapes.forEach((n) => {
      lines.push(`- **${n.type}**: ${n.text!.replace(/\n+/g, ' ')}`);
    });
    lines.push('');
  }

  return lines.join('\n');
}

function escapeCsvCell(raw: string): string {
  const s = (raw || '').replace(/\r?\n/g, ' ').trim();
  if (s.includes(',') || s.includes('"')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * Generates Google Sheets-compatible CSV rows summarizing board items, votes, owners, and links.
 */
export function buildGoogleSheetsCsvExport(
  boardTitle: string,
  elements: ExcalidrawElement[]
): string {
  const visible = elements.filter((e) => !e.isDeleted && (e.text?.trim() || e.frameName?.trim()));
  const header = ['Board', 'ID', 'Type', 'Text', 'Votes', 'Author', 'LinkedURL', 'Locked'].join(',');
  const rows = visible.map((el) =>
    [
      escapeCsvCell(boardTitle),
      escapeCsvCell(el.id),
      escapeCsvCell(el.type),
      escapeCsvCell(el.frameName || el.text || ''),
      String(el.votes || 0),
      escapeCsvCell(el.authorName || ''),
      escapeCsvCell(el.link || ''),
      el.locked || el.facilitatorLocked ? 'Yes' : 'No',
    ].join(',')
  );
  return [header, ...rows].join('\n');
}
