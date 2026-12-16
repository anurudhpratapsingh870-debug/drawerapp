import { ExcalidrawElement, WorkshopStage } from '../types/excalidraw';
import { buildVotingLeaderboard } from './workspaceModeEngine';

export interface FacilitationPhasePreset {
  id: 'silent-ideate' | 'reveal-cluster' | 'blind-vote' | 'decide-actions';
  stepNumber: number;
  label: string;
  shortLabel: string;
  durationSeconds: number;
  stage: WorkshopStage;
  privateBrainstorm: boolean;
  votingActive: boolean;
  blindVoting: boolean;
  description: string;
}

export const WORKSHOP_PLAYBOOK_PHASES: FacilitationPhasePreset[] = [
  {
    id: 'silent-ideate',
    stepNumber: 1,
    label: '1. Silent Ideation (Private)',
    shortLabel: 'Silent Ideate',
    durationSeconds: 5 * 60,
    stage: 'ideate',
    privateBrainstorm: true,
    votingActive: false,
    blindVoting: false,
    description: 'Blur sticky text for 5 min so everyone captures ideas without anchoring bias.',
  },
  {
    id: 'reveal-cluster',
    stepNumber: 2,
    label: '2. Reveal & Cluster Themes',
    shortLabel: 'Reveal & Cluster',
    durationSeconds: 5 * 60,
    stage: 'cluster',
    privateBrainstorm: false,
    votingActive: false,
    blindVoting: false,
    description: 'Reveal all sticky notes and group related themes into sections.',
  },
  {
    id: 'blind-vote',
    stepNumber: 3,
    label: '3. Blind Dot-Voting',
    shortLabel: 'Blind Vote',
    durationSeconds: 3 * 60,
    stage: 'decide',
    privateBrainstorm: false,
    votingActive: true,
    blindVoting: true,
    description: 'Start a 3-min blind dot-voting session so participants prioritize independently.',
  },
  {
    id: 'decide-actions',
    stepNumber: 4,
    label: '4. Reveal Winners & Export',
    shortLabel: 'Decide & Report',
    durationSeconds: 4 * 60,
    stage: 'decide',
    privateBrainstorm: false,
    votingActive: false,
    blindVoting: false,
    description: 'Unveil voting tallies, highlight winners, and export the workshop report.',
  },
];

function escapeCsvField(val: string | number): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * Generates a Mural-grade structured CSV Voting Matrix for spreadsheet / sprint review export.
 */
export function exportVotingResultsToCsv(
  elements: ExcalidrawElement[],
  promptLabel = 'Workshop Voting'
): string {
  const board = buildVotingLeaderboard(elements);
  const byId = new Map(elements.map((e) => [e.id, e]));
  const header = ['Rank', 'Prompt', 'Card Text', 'Author', 'Votes', 'Vote Share %', 'Color', 'Type'];
  const rows = [header.join(',')];

  if (board.entries.length > 0) {
    for (const entry of board.entries) {
      const el = byId.get(entry.elementId);
      const fullText = (el?.text || entry.snippet).replace(/\r?\n/g, ' ').trim();
      const author = el?.authorName || el?.ownerName || 'Participant';
      rows.push(
        [
          entry.rank,
          promptLabel,
          fullText,
          author,
          entry.votes,
          `${entry.sharePct}%`,
          el?.backgroundColor || '#FEF3C7',
          el?.type || 'sticky',
        ]
          .map(escapeCsvField)
          .join(',')
      );
    }
  } else {
    // Fallback: include all stickies with 0 votes so export is never blank
    const stickies = elements.filter((e) => !e.isDeleted && !e.isHidden && e.type === 'sticky');
    stickies.forEach((st, idx) => {
      rows.push(
        [
          idx + 1,
          promptLabel,
          (st.text || 'Untitled Sticky').replace(/\r?\n/g, ' ').trim(),
          st.authorName || st.ownerName || 'Participant',
          0,
          '0%',
          st.backgroundColor || '#FEF3C7',
          'sticky',
        ]
          .map(escapeCsvField)
          .join(',')
      );
    });
  }

  return rows.join('\n');
}

/**
 * Generates a structured Markdown Facilitation Report containing:
 * - Dot-Voting Leaderboard & top priorities
 * - Live Poll results
 * - Action / Tracker tasks
 * - Sticky Note inventory by author/theme
 */
export function exportWorkshopFacilitationMarkdown(
  elements: ExcalidrawElement[],
  options: { boardTitle: string; votingPrompt?: string }
): string {
  const active = elements.filter((e) => !e.isDeleted && !e.isHidden);
  const board = buildVotingLeaderboard(active);
  const stickies = active.filter((e) => e.type === 'sticky');
  const polls = active.filter((e) => e.shapeVariant === 'live-poll' && e.pollData);
  const trackers = active.filter((e) => e.shapeVariant === 'project-tracker' && e.trackerData);
  const sections = active.filter((e) => e.type === 'frame');

  const lines: string[] = [
    `# ${options.boardTitle} — Workshop Facilitation Report`,
    '',
    `- **Generated:** ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`,
    `- **Sticky Notes:** ${stickies.length} · **Sections:** ${sections.length} · **Total Votes Cast:** ${board.totalVotes}`,
    '',
  ];

  lines.push(`## Top Voted Priorities${options.votingPrompt ? ` (${options.votingPrompt})` : ''}`, '');
  if (board.entries.length === 0) {
    lines.push('_No dot-votes cast yet._', '');
  } else {
    lines.push('| Rank | Idea / Card | Votes | Share |');
    lines.push('| ---: | :--- | ---: | ---: |');
    for (const entry of board.entries.slice(0, 15)) {
      const safeSnippet = entry.snippet.replace(/\|/g, '\\|');
      lines.push(`| #${entry.rank} | ${safeSnippet} | **${entry.votes}** | ${entry.sharePct}% |`);
    }
    lines.push('');
  }

  if (polls.length > 0) {
    lines.push('## Live Poll Results', '');
    for (const poll of polls) {
      const data = poll.pollData!;
      const total = data.options.reduce((sum, o) => sum + o.votes, 0);
      lines.push(`### ${data.question}`);
      for (const opt of data.options) {
        const pct = total > 0 ? Math.round((opt.votes / total) * 100) : 0;
        lines.push(`- ${opt.label}: **${opt.votes}** (${pct}%)`);
      }
      lines.push('');
    }
  }

  if (trackers.length > 0) {
    lines.push('## Action Items & Owners', '');
    for (const tr of trackers) {
      const data = tr.trackerData!;
      lines.push(`### ${data.title}`);
      for (const item of data.items) {
        const check = item.status === 'Done' ? 'x' : ' ';
        lines.push(`- [${check}] **${item.task}** — _${item.owner}_ (${item.status}${item.due ? `, due ${item.due}` : ''})`);
      }
      lines.push('');
    }
  }

  if (stickies.length > 0) {
    lines.push('## Captured Sticky Notes', '');
    for (const st of stickies.slice(0, 40)) {
      const clean = (st.text || 'Untitled Sticky').replace(/\r?\n/g, ' ').trim();
      const votes = st.voteDots?.length ?? st.votes ?? 0;
      const suffix = votes > 0 ? ` _(${votes} votes)_` : '';
      lines.push(`- ${clean}${suffix}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}
