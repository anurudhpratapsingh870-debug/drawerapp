import React, { useEffect, useState } from 'react';
import { VelumTemplateId } from '../../data/seedWorkspace';
import { ActiveAppView } from '../MarketingChrome';
import { WorkspaceProductLens } from '../../utils/suiteRouting';
import {
  IconArrowRight,
  IconCheck,
  IconPlay,
  IconPlus,
  IconRotateCcw,
  IconSpark,
  IconUsers,
} from '../icons/VelumIcons';

interface WorkshopProductLandingProps {
  onNavigate: (view: ActiveAppView, options?: { workspaceLens?: WorkspaceProductLens }) => void;
  onLaunchWorkshop: () => void;
  onLaunchWorkshopTemplate: (template: VelumTemplateId, title: string) => void;
}

interface DemoSticky {
  id: string;
  text: string;
  author: string;
  votes: number;
  color: 'amber' | 'violet' | 'mint' | 'rose' | 'sky';
  votedByMe?: boolean;
}

const STICKY_COLORS: Record<
  DemoSticky['color'],
  { bg: string; border: string; meta: string; swatch: string; label: string }
> = {
  amber: {
    bg: '#fef3c7',
    border: 'rgba(217, 119, 6, 0.28)',
    meta: '#92400e',
    swatch: '#fbbf24',
    label: 'Amber',
  },
  violet: {
    bg: '#ede9fe',
    border: 'rgba(124, 58, 237, 0.28)',
    meta: '#5b21b6',
    swatch: '#a78bfa',
    label: 'Violet',
  },
  mint: {
    bg: '#dcfce7',
    border: 'rgba(22, 163, 74, 0.28)',
    meta: '#166534',
    swatch: '#4ade80',
    label: 'Mint',
  },
  rose: {
    bg: '#ffe4e6',
    border: 'rgba(225, 29, 72, 0.25)',
    meta: '#9f1239',
    swatch: '#fb7185',
    label: 'Rose',
  },
  sky: {
    bg: '#e0f2fe',
    border: 'rgba(2, 132, 199, 0.28)',
    meta: '#075985',
    swatch: '#38bdf8',
    label: 'Sky',
  },
};

const INITIAL_STICKIES: DemoSticky[] = [
  {
    id: 'st_1',
    text: 'Introduce guided 2-minute onboarding checklist for new workspaces',
    author: 'Maya',
    votes: 6,
    color: 'amber',
  },
  {
    id: 'st_2',
    text: 'Add one-click privacy presets for external guest reviews',
    author: 'Devon',
    votes: 4,
    color: 'rose',
  },
  {
    id: 'st_3',
    text: 'Group sticky notes by theme automatically after voting ends',
    author: 'Priya',
    votes: 8,
    color: 'violet',
  },
  {
    id: 'st_4',
    text: 'Export top-voted decisions directly to team sprint tracker',
    author: 'Sam',
    votes: 3,
    color: 'mint',
  },
];

const WORKSHOP_TEMPLATES: {
  id: VelumTemplateId;
  title: string;
  subtitle: string;
  meta: string;
}[] = [
  {
    id: 'sprint',
    title: 'Sprint Retrospective',
    subtitle: 'Now, Next, and Review columns pre-wired with voting tallies and action cards.',
    meta: 'Agile · 25 min',
  },
  {
    id: 'journey',
    title: 'User & System Journey',
    subtitle: '4-stage spatial journey map with friction callouts and opportunity stickies.',
    meta: 'Product · Discovery',
  },
  {
    id: 'logistics',
    title: 'Cross-Team Operations Map',
    subtitle: 'Align stakeholders across handoffs, bottlenecks, and ownership boundaries.',
    meta: 'Operations · Sync',
  },
  {
    id: 'blank',
    title: 'Blank Workshop Board',
    subtitle: 'Fresh dot-grid facilitation canvas with timer, stickies, and voting dock.',
    meta: 'Freeform · Brainstorm',
  },
];

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function WorkshopProductLanding({
  onNavigate,
  onLaunchWorkshop,
  onLaunchWorkshopTemplate,
}: WorkshopProductLandingProps) {
  const [stickies, setStickies] = useState<DemoSticky[]>(INITIAL_STICKIES);
  const [draftNote, setDraftNote] = useState('');
  const [draftColor, setDraftColor] = useState<DemoSticky['color']>('amber');
  const [secondsLeft, setSecondsLeft] = useState(293); // 04:53
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const handleAddSticky = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draftNote.trim();
    if (!clean) return;
    setStickies((prev) => [
      ...prev,
      {
        id: `st_${Date.now()}`,
        text: clean,
        author: 'You',
        votes: 1,
        color: draftColor,
        votedByMe: true,
      },
    ]);
    setDraftNote('');
  };

  const handleToggleVote = (id: string) => {
    setStickies((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const nextVoted = !item.votedByMe;
        return {
          ...item,
          votedByMe: nextVoted,
          votes: nextVoted ? item.votes + 1 : Math.max(0, item.votes - 1),
        };
      })
    );
  };

  return (
    <main className="bg-[var(--velum-bg)] text-[var(--velum-ink)]">
      {/* ---------------------------------------------------------------------
       * 1. HERO (FigJam-inspired energetic facilitation split hero)
       * --------------------------------------------------------------------- */}
      <section className="bg-white dark:bg-[#0e1014] border-b border-[var(--velum-border)] pt-14 pb-16 lg:pt-20 lg:pb-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-5">
              <p className="text-[13px] font-medium text-[#7c3aed]">
                Velum Workshop · Collaborative Team Whiteboard
              </p>
              <h1 className="font-display font-bold tracking-[-0.032em] text-[var(--velum-ink)] text-[clamp(2.45rem,4.5vw,4rem)] leading-[1.05]">
                Run workshops that actually reach decisions.
              </h1>
              <p className="text-[16.5px] leading-[1.6] text-[var(--velum-ink-secondary)] max-w-xl">
                Bring product, design, and engineering onto one energetic canvas. Capture ideas on sticky notes, run timed brainstorms, vote on priorities, and turn clusters into action plans.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  data-testid="workshop-hero-start-btn"
                  onClick={onLaunchWorkshop}
                  className="h-11 px-6 rounded-[10px] bg-[#7c3aed] hover:bg-[#6d28d9] text-white text-[14px] font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <span>Start a Workshop Board</span>
                  <IconArrowRight size={15} />
                </button>
                <button
                  type="button"
                  data-testid="workshop-hero-boards-btn"
                  onClick={() => onNavigate('workspace', { workspaceLens: 'workshop' })}
                  className="h-11 px-5 rounded-[10px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[14px] font-semibold text-[var(--velum-ink)] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  Open Workshop Boards
                </button>
              </div>
            </div>

            {/* Expressive FigJam-inspired geometric workshop motif */}
            <div className="lg:col-span-5">
              <svg
                viewBox="0 0 420 220"
                className="w-full h-auto"
                aria-label="Workshop step sequence graphic"
              >
                <rect x="190" y="18" width="160" height="170" rx="14" fill="#c4b5fd" fillOpacity="0.45" />
                <rect x="24" y="88" width="76" height="76" rx="14" fill="#fde68a" />
                <text x="62" y="137" textAnchor="middle" className="fill-[#78350f] text-[28px] font-bold font-mono-tabular">
                  1
                </text>
                <rect x="150" y="28" width="66" height="66" rx="33" fill="#86efac" />
                <text x="183" y="70" textAnchor="middle" className="fill-[#14532d] text-[26px] font-bold font-mono-tabular">
                  2
                </text>
                <rect x="306" y="124" width="78" height="72" rx="14" fill="#f9a8d4" />
                <text x="345" y="170" textAnchor="middle" className="fill-[#831843] text-[28px] font-bold font-mono-tabular">
                  3
                </text>
                <path
                  d="M104 118 C135 110, 140 60, 152 60 C178 60, 198 152, 240 150 C276 148, 286 92, 306 126"
                  fill="none"
                  stroke="#111827"
                  className="dark:stroke-[#e5e7eb]"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
                <path
                  d="M294 118 L308 128 L292 135"
                  fill="none"
                  stroke="#111827"
                  className="dark:stroke-[#e5e7eb]"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </div>

          {/* LIVE INTERACTIVE WORKSHOP BOARD PREVIEW */}
          <div
            id="workshop-playground"
            data-testid="workshop-live-board"
            className="rounded-[18px] border border-[var(--velum-border)] bg-[var(--velum-surface)] shadow-[var(--velum-shadow-lg)] overflow-hidden scroll-mt-20"
          >
            {/* Board Facilitation Header */}
            <div className="px-5 py-3.5 border-b border-[var(--velum-border)] bg-[var(--velum-surface)] flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="font-display text-[14px] font-bold text-[var(--velum-ink)]">
                  Q4 Ideation Session
                </span>
                <span className="text-[12.5px] text-[var(--velum-ink-muted)]">
                  · {stickies.length} stickies ·{' '}
                  <span className="font-mono-tabular">
                    {stickies.reduce((acc, s) => acc + s.votes, 0)} votes
                  </span>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[9px] bg-[#7c3aed]/10 border border-[#7c3aed]/25 text-[#7c3aed]">
                  <span
                    data-testid="workshop-demo-timer"
                    className="font-mono-tabular text-[13px] font-bold"
                  >
                    {formatTimer(secondsLeft)}
                  </span>
                  <button
                    type="button"
                    data-testid="workshop-demo-timer-toggle"
                    onClick={() => setTimerRunning((v) => !v)}
                    className="ml-1 px-2 py-0.5 rounded-[6px] bg-[#7c3aed] text-white text-[11.5px] font-semibold cursor-pointer hover:bg-[#6d28d9] transition-colors"
                  >
                    {timerRunning ? 'Pause' : 'Start'}
                  </button>
                  <button
                    type="button"
                    aria-label="Reset demo timer"
                    onClick={() => {
                      setTimerRunning(false);
                      setSecondsLeft(300);
                    }}
                    className="w-6 h-6 rounded-[6px] hover:bg-[#7c3aed]/15 flex items-center justify-center cursor-pointer"
                  >
                    <IconRotateCcw size={12} />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onLaunchWorkshop}
                  className="h-8 px-3.5 rounded-[8px] bg-[#111827] hover:bg-[#1f2937] dark:bg-[#7c3aed] dark:hover:bg-[#6d28d9] text-white text-[12px] font-semibold cursor-pointer whitespace-nowrap transition-colors"
                >
                  Open Full Board
                </button>
              </div>
            </div>

            {/* Dot-Grid Facilitation Canvas */}
            <div className="velum-paper-dots p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <h2
                  className="text-[26px] sm:text-[30px] leading-tight text-[var(--velum-ink)]"
                  style={{ fontFamily: 'Caveat, cursive', fontWeight: 700 }}
                >
                  How might we improve team onboarding?
                </h2>
                <span className="text-[12px] text-[var(--velum-ink-secondary)]">
                  Click any sticky to vote, or drop your own idea below
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {stickies.map((sticky) => {
                  const style = STICKY_COLORS[sticky.color];
                  return (
                    <div
                      key={sticky.id}
                      data-testid={`workshop-demo-sticky-${sticky.id}`}
                      className="rounded-[12px] p-4 flex flex-col justify-between min-h-[148px] shadow-[var(--velum-shadow-sm)] transition-transform duration-150 hover:-translate-y-0.5"
                      style={{
                        backgroundColor: style.bg,
                        border: `1px solid ${style.border}`,
                      }}
                    >
                      <p className="text-[14px] font-medium text-[#111827] leading-snug">
                        {sticky.text}
                      </p>
                      <div className="mt-4 pt-2.5 border-t border-black/8 flex items-center justify-between">
                        <span className="text-[12px] font-medium" style={{ color: style.meta }}>
                          {sticky.author}
                        </span>
                        <button
                          type="button"
                          data-testid={`workshop-vote-btn-${sticky.id}`}
                          onClick={() => handleToggleVote(sticky.id)}
                          aria-pressed={Boolean(sticky.votedByMe)}
                          className={`h-7 px-2.5 rounded-[7px] text-[12px] font-mono-tabular font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                            sticky.votedByMe
                              ? 'bg-[#7c3aed] text-white'
                              : 'bg-white/85 text-[#111827] hover:bg-white'
                          }`}
                        >
                          <span>+{sticky.votes}</span>
                          <span className="font-sans text-[11px] font-medium">
                            {sticky.votedByMe ? 'Voted' : 'Vote'}
                          </span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Add Sticky Composer */}
              <form
                onSubmit={handleAddSticky}
                className="rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
              >
                <div className="flex items-center gap-1.5 shrink-0">
                  {(Object.keys(STICKY_COLORS) as DemoSticky['color'][]).map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-label={`Select ${STICKY_COLORS[c].label} sticky note`}
                      onClick={() => setDraftColor(c)}
                      className={`w-6 h-6 rounded-[6px] border cursor-pointer transition-transform ${
                        draftColor === c
                          ? 'scale-110 ring-2 ring-[#7c3aed] border-white'
                          : 'border-black/15 hover:scale-105'
                      }`}
                      style={{ backgroundColor: STICKY_COLORS[c].swatch }}
                    />
                  ))}
                </div>
                <input
                  type="text"
                  data-testid="workshop-demo-sticky-input"
                  value={draftNote}
                  onChange={(e) => setDraftNote(e.target.value)}
                  placeholder="Type a sticky note idea to test the board..."
                  className="flex-1 h-9 px-3 rounded-[8px] bg-[var(--velum-bg)] border border-[var(--velum-border)] text-[13.5px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:border-[#7c3aed]"
                />
                <button
                  type="submit"
                  data-testid="workshop-demo-add-sticky-btn"
                  className="h-9 px-4 rounded-[8px] bg-[#7c3aed] hover:bg-[#6d28d9] text-white text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <IconPlus size={14} />
                  <span>Add Sticky</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------------
       * 2. DEEP FACILITATION CAPABILITIES
       * --------------------------------------------------------------------- */}
      <section id="workshop-features" className="max-w-7xl mx-auto px-4 sm:px-6 py-20 space-y-10 scroll-mt-20">
        <div className="max-w-2xl space-y-2.5">
          <p className="text-[13px] font-medium text-[#7c3aed]">Designed for group momentum</p>
          <h2 className="font-display font-bold text-[clamp(1.7rem,2.7vw,2.5rem)] leading-[1.12] tracking-[-0.025em] text-[var(--velum-ink)]">
            Facilitation instruments built right into the board.
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-[16px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-7 space-y-4">
            <div className="text-[12.5px] font-semibold text-[#7c3aed]">
              01. Sections, Stickies &amp; AI Affinity Clustering
            </div>
            <h3 className="font-display text-[21px] font-bold text-[var(--velum-ink)]">
              Turn fifty scattered ideas into crisp, prioritized themes in seconds.
            </h3>
            <p className="text-[14.5px] leading-relaxed text-[var(--velum-ink-secondary)]">
              Organize brainstorms inside resizable section frames, attach checklist tasks directly on sticky cards, and let the Workshop AI helper cluster duplicate notes and summarize top decisions.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-[13.5px] text-[var(--velum-ink)]">
              <div className="flex items-center gap-2">
                <IconCheck size={14} className="text-[#7c3aed] shrink-0" />
                <span>Color-coded sticky stacks with author stamps</span>
              </div>
              <div className="flex items-center gap-2">
                <IconCheck size={14} className="text-[#7c3aed] shrink-0" />
                <span>Interactive checklists inside sticky cards</span>
              </div>
              <div className="flex items-center gap-2">
                <IconCheck size={14} className="text-[#7c3aed] shrink-0" />
                <span>One-click AI cluster &amp; decision digest</span>
              </div>
              <div className="flex items-center gap-2">
                <IconCheck size={14} className="text-[#7c3aed] shrink-0" />
                <span>Live cursor presence &amp; laser pointer</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col gap-6">
            <div className="rounded-[16px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-6 space-y-2.5 flex-1">
              <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[#7c3aed]">
                <IconPlay size={14} />
                <span>02. Built-In Timer &amp; Dot Voting</span>
              </div>
              <h3 className="font-display text-[18px] font-bold text-[var(--velum-ink)]">
                Keep every session time-boxed and democratic.
              </h3>
              <p className="text-[14px] text-[var(--velum-ink-secondary)] leading-relaxed">
                Run silent brainstorming intervals with the integrated session timer, then surface the strongest proposals with clear dot-vote counts.
              </p>
            </div>

            <div className="rounded-[16px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-6 space-y-2.5 flex-1">
              <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[#7c3aed]">
                <IconSpark size={14} />
                <span>03. Connected to Your Velum Workspace</span>
              </div>
              <h3 className="font-display text-[18px] font-bold text-[var(--velum-ink)]">
                Carry decisions straight into Sketch or Architect.
              </h3>
              <p className="text-[14px] text-[var(--velum-ink-secondary)] leading-relaxed">
                Every Workshop board lives inside your shared team folders alongside your wireframes and technical blueprints.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------------
       * 3. WORKSHOP RITUAL TEMPLATES
       * --------------------------------------------------------------------- */}
      <section
        id="workshop-templates"
        className="border-t border-[var(--velum-border)] bg-[var(--velum-surface)] py-20 scroll-mt-20"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2 max-w-xl">
              <p className="text-[13px] font-medium text-[#7c3aed]">Ready-to-run rituals</p>
              <h2 className="font-display font-bold text-[clamp(1.65rem,2.5vw,2.3rem)] tracking-[-0.024em] text-[var(--velum-ink)]">
                Launch a structured workshop in seconds.
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('workspace', { workspaceLens: 'workshop' })}
              className="text-[13.5px] font-semibold text-[#7c3aed] hover:underline inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>View all Workshop boards</span>
              <IconArrowRight size={14} />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {WORKSHOP_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                data-testid={`workshop-template-card-${tpl.id}`}
                onClick={() => onLaunchWorkshopTemplate(tpl.id, tpl.title)}
                className="text-left rounded-[14px] border border-[var(--velum-border)] bg-[var(--velum-bg)] hover:border-[#7c3aed]/60 p-5 flex flex-col justify-between gap-5 transition-colors cursor-pointer group"
              >
                <div className="space-y-2">
                  <div className="text-[12px] text-[var(--velum-ink-muted)]">{tpl.meta}</div>
                  <div className="font-display text-[16.5px] font-bold text-[var(--velum-ink)] group-hover:text-[#7c3aed] transition-colors">
                    {tpl.title}
                  </div>
                  <p className="text-[13.5px] leading-relaxed text-[var(--velum-ink-secondary)]">
                    {tpl.subtitle}
                  </p>
                </div>
                <div className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#7c3aed]">
                  <IconUsers size={13} />
                  <span>Open in Workshop</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
