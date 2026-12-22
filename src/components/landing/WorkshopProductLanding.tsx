import React, { useEffect, useState } from 'react';
import { VelumTemplateId } from '../../data/seedWorkspace';
import { ActiveAppView } from '../MarketingChrome';
import { WorkspaceProductLens } from '../../utils/suiteRouting';
import {
  IconArrowRight,
  IconPlay,
  IconPlus,
  IconRotateCcw,
  IconSpark,
  IconUsers,
  VelumStudioEmblem,
} from '../icons/VelumIcons';
import { RealAppIcon } from '../icons/TrustEcosystemIcons';
import { EditorialShowcaseMedia } from '../illustrations/EditorialShowcaseMedia';
import { CalqueGlareCard } from '../ui/VelumPrimitives';
import { playTactileSound } from '../../utils/tactileSound';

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
  { bg: string; swatch: string; label: string; tilt: string }
> = {
  amber: {
    bg: '#f4ecd6',
    swatch: '#f4ecd6',
    label: 'Cream',
    tilt: '-rotate-1',
  },
  violet: {
    bg: '#c5b0f4',
    swatch: '#c5b0f4',
    label: 'Lilac',
    tilt: 'rotate-1',
  },
  mint: {
    bg: '#c8e6cd',
    swatch: '#c8e6cd',
    label: 'Mint',
    tilt: '-rotate-[0.75deg]',
  },
  rose: {
    bg: '#efd4d4',
    swatch: '#efd4d4',
    label: 'Pink',
    tilt: 'rotate-[0.75deg]',
  },
  sky: {
    bg: '#dceeb1',
    swatch: '#dceeb1',
    label: 'Lime',
    tilt: '-rotate-1',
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
  swatch: string;
}[] = [
  {
    id: 'sprint',
    title: 'Sprint Retrospective',
    subtitle: 'Now, Next, and Review columns pre-wired with voting tallies and action cards.',
    meta: 'AGILE · 25 MIN',
    swatch: '#f4ecd6',
  },
  {
    id: 'journey',
    title: 'User & System Journey',
    subtitle: '4-stage spatial journey map with friction callouts and opportunity stickies.',
    meta: 'PRODUCT · DISCOVERY',
    swatch: '#c8e6cd',
  },
  {
    id: 'logistics',
    title: 'Cross-Team Operations Map',
    subtitle: 'Align stakeholders across handoffs, bottlenecks, and ownership boundaries.',
    meta: 'OPERATIONS · SYNC',
    swatch: '#efd4d4',
  },
  {
    id: 'blank',
    title: 'Blank Workshop Board',
    subtitle: 'Fresh dot-grid facilitation canvas with timer, stickies, and voting dock.',
    meta: 'FREEFORM · BRAINSTORM',
    swatch: '#dceeb1',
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
    playTactileSound('pop');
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
    playTactileSound('click');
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
    <main className="bg-[#ffffff] dark:bg-[#0a0a0b] text-[#000000] dark:text-[#ffffff]">
      {/* ---------------------------------------------------------------------
       * 1. HERO (Warm Cream FigJam-style Color-Block Hero + Live Board)
       * --------------------------------------------------------------------- */}
      <section className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12 pt-10 pb-20 space-y-14">
        <div className="figma-color-block figma-color-block-bleed figma-block-cream grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2.5">
              <VelumStudioEmblem app="workshop" size={24} />
              <p className="font-mono text-[12px] uppercase tracking-[0.60px] text-[#000000] opacity-75">
                Calque Huddle · Collaborative Team Whiteboard
              </p>
            </div>
            <h1 className="figma-display-xl text-[#000000]">
              Run workshops that actually reach decisions.
            </h1>
            <p className="text-[18px] sm:text-[20px] font-normal leading-[1.4] tracking-[-0.14px] text-[#000000] max-w-xl">
              Bring product, design, and engineering onto one energetic canvas. Capture ideas on sticky notes, run timed brainstorms, vote on priorities, and turn clusters into action plans.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                data-testid="workshop-hero-start-btn"
                onClick={() => {
                  playTactileSound('pop');
                  onLaunchWorkshop();
                }}
                className="figma-btn figma-btn-primary figma-cta-responsive t-raise oc-btn-push"
              >
                <span>Start a Huddle Board</span>
                <IconArrowRight size={16} />
              </button>
              <button
                type="button"
                data-testid="workshop-hero-boards-btn"
                onClick={() => {
                  playTactileSound('click');
                  onNavigate('workspace', { workspaceLens: 'workshop' });
                }}
                className="figma-btn figma-btn-on-color figma-cta-responsive t-raise"
              >
                Open Huddle Boards
              </button>
            </div>
            <div
              data-testid="workshop-real-app-strip"
              className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-3 border-t border-[#000000]/15 text-[12px] font-mono uppercase tracking-[0.06em] text-[#000000]"
            >
              <span className="opacity-65">Built for rituals in</span>
              <span className="inline-flex items-center gap-1.5 font-medium">
                <RealAppIcon app="linear" size={14} />
                Linear
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium">
                <RealAppIcon app="slack" size={14} />
                Slack
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium">
                <RealAppIcon app="notion" size={14} />
                Notion
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium">
                <RealAppIcon app="gcp" size={14} />
                Google Cloud
              </span>
            </div>
          </div>

          {/* Geometric FigJam Pastel Step Sequence */}
          <div className="lg:col-span-5">
            <svg
              viewBox="0 0 420 220"
              className="w-full h-auto"
              aria-label="Workshop step sequence graphic"
            >
              <rect x="190" y="18" width="160" height="170" rx="16" fill="#c5b0f4" />
              <rect x="24" y="88" width="76" height="76" rx="12" fill="#dceeb1" stroke="#000000" strokeWidth="2" />
              <text x="62" y="137" textAnchor="middle" className="fill-[#000000] text-[28px] font-bold font-mono">
                1
              </text>
              <rect x="150" y="28" width="66" height="66" rx="33" fill="#c8e6cd" stroke="#000000" strokeWidth="2" />
              <text x="183" y="70" textAnchor="middle" className="fill-[#000000] text-[26px] font-bold font-mono">
                2
              </text>
              <rect x="306" y="124" width="78" height="72" rx="12" fill="#efd4d4" stroke="#000000" strokeWidth="2" />
              <text x="345" y="170" textAnchor="middle" className="fill-[#000000] text-[28px] font-bold font-mono">
                3
              </text>
              <path
                d="M104 118 C135 110, 140 60, 152 60 C178 60, 198 152, 240 150 C276 148, 286 92, 306 126"
                fill="none"
                stroke="#000000"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <path
                d="M294 118 L308 128 L292 135"
                fill="none"
                stroke="#000000"
                strokeWidth="3"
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
          className="rounded-[12px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] overflow-hidden scroll-mt-20"
        >
          {/* Board Facilitation Header */}
          <div className="px-6 py-4 border-b border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="text-[16px] font-semibold text-[#000000] dark:text-[#ffffff]">
                Q4 Ideation Session
              </span>
              <span className="font-mono text-[11px] uppercase tracking-[0.06em] opacity-70">
                · {stickies.length} stickies · {stickies.reduce((acc, s) => acc + s.votes, 0)} votes
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-[8px] bg-[#ffffff] dark:bg-[#141416] border border-[#e6e6e6] dark:border-[#2a2a2e]">
                <span
                  data-testid="workshop-demo-timer"
                  className="font-mono text-[13px] font-medium text-[#000000] dark:text-[#ffffff] pl-1"
                >
                  {formatTimer(secondsLeft)}
                </span>
                <button
                  type="button"
                  data-testid="workshop-demo-timer-toggle"
                  onClick={() => {
                    playTactileSound('toggle');
                    setTimerRunning((v) => !v);
                  }}
                  className="t-raise min-h-[44px] min-w-[44px] px-3.5 py-1.5 rounded-[6px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[12px] font-medium cursor-pointer transition-transform active:scale-[0.97]"
                >
                  {timerRunning ? 'Pause' : 'Start'}
                </button>
                <button
                  type="button"
                  aria-label="Reset demo timer"
                  onClick={() => {
                    playTactileSound('click');
                    setTimerRunning(false);
                    setSecondsLeft(300);
                  }}
                  className="t-raise min-w-[44px] min-h-[44px] rounded-[6px] bg-[#f7f7f5] dark:bg-[#26262b] hover:bg-[#ebebea] flex items-center justify-center cursor-pointer"
                >
                  <IconRotateCcw size={14} />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  playTactileSound('pop');
                  onLaunchWorkshop();
                }}
                className="t-raise oc-btn-push min-h-[44px] px-4 rounded-[8px] bg-[var(--velum-accent-brand)] hover:bg-[var(--velum-accent-brand-hover)] text-[var(--velum-on-accent-brand)] text-[13.5px] font-medium cursor-pointer whitespace-nowrap transition-[background-color,transform] duration-150 ease-out active:scale-[0.97]"
              >
                Open Full Board
              </button>
            </div>
          </div>

          {/* Facilitation Canvas */}
          <div className="p-6 sm:p-8 space-y-7 bg-[#ffffff] dark:bg-[#141416]">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2
                className="text-[28px] sm:text-[34px] leading-tight text-[#000000] dark:text-[#ffffff]"
                style={{ fontFamily: 'Caveat, cursive', fontWeight: 700 }}
              >
                How might we improve team onboarding?
              </h2>
              <span className="font-mono text-[11px] uppercase tracking-[0.06em] opacity-70">
                Click any sticky to vote, or drop your own idea below
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {stickies.map((sticky) => {
                const style = STICKY_COLORS[sticky.color];
                return (
                  <div
                    key={sticky.id}
                    data-testid={`workshop-demo-sticky-${sticky.id}`}
                    className={`rounded-[6px] p-5 flex flex-col justify-between min-h-[164px] transition-transform duration-150 hover:rotate-0 ${style.tilt}`}
                    style={{ backgroundColor: style.bg }}
                  >
                    <p className="text-[15px] font-normal text-[#000000] leading-[1.45]">
                      {sticky.text}
                    </p>
                    <div className="mt-5 pt-3 border-t border-black/10 flex items-center justify-between">
                      <span className="font-mono text-[11px] uppercase tracking-[0.05em] text-[#000000] opacity-75">
                        {sticky.author}
                      </span>
                      <button
                        type="button"
                        data-testid={`workshop-vote-btn-${sticky.id}`}
                        onClick={() => handleToggleVote(sticky.id)}
                        aria-pressed={Boolean(sticky.votedByMe)}
                        className={`min-h-[44px] min-w-[44px] px-3 rounded-[6px] text-[12px] font-mono font-medium inline-flex items-center justify-center gap-1 cursor-pointer transition-transform active:scale-[0.96] ${
                          sticky.votedByMe
                            ? 'bg-[#000000] text-[#ffffff]'
                            : 'bg-[#ffffff] text-[#000000] hover:bg-[#f7f7f5]'
                        }`}
                      >
                        <span>+{sticky.votes}</span>
                        <span className="font-sans text-[11.5px]">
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
              className="rounded-[16px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] p-3.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
            >
              <div className="flex items-center gap-1 shrink-0">
                {(Object.keys(STICKY_COLORS) as DemoSticky['color'][]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Select ${STICKY_COLORS[c].label} sticky note`}
                    onClick={() => setDraftColor(c)}
                    className="w-11 h-11 rounded-full flex items-center justify-center cursor-pointer group"
                  >
                    <span
                      className={`w-7 h-7 rounded-full border block transition-transform ${
                        draftColor === c
                          ? 'scale-110 ring-2 ring-[#000000] dark:ring-[#ffffff] border-[#000000]'
                          : 'border-black/20 group-hover:scale-105'
                      }`}
                      style={{ backgroundColor: STICKY_COLORS[c].swatch }}
                    />
                  </button>
                ))}
              </div>
              <input
                type="text"
                data-testid="workshop-demo-sticky-input"
                value={draftNote}
                onChange={(e) => setDraftNote(e.target.value)}
                placeholder="Type a sticky note idea to test the board..."
                className="figma-input flex-1 text-[16px]"
              />
              <button
                type="submit"
                data-testid="workshop-demo-add-sticky-btn"
                className="figma-btn figma-btn-primary shrink-0"
              >
                <IconPlus size={15} />
                <span>Add Sticky</span>
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------------
       * 2. DEEP FACILITATION CAPABILITIES — Mint & Pink Pastel Color Blocks
       *    (White canvas between blocks)
       * --------------------------------------------------------------------- */}
      <section id="workshop-features" className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12 pb-20 lg:pb-24 space-y-20 scroll-mt-20">
        {/* Mint Color Block */}
        <div className="figma-color-block figma-color-block-bleed figma-block-mint grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-4">
            <p className="font-mono text-[12px] uppercase tracking-[0.60px] text-[#000000] opacity-75">
              01 — Sections, Stickies &amp; AI Affinity Clustering
            </p>
            <h2 className="font-sans font-semibold text-[clamp(1.75rem,3vw,2.5rem)] leading-[1.12] tracking-[-0.025em] text-[#000000]">
              Turn fifty scattered ideas into crisp, prioritized themes in seconds.
            </h2>
            <p className="text-[17px] font-normal leading-[1.45] tracking-[-0.14px] text-[#000000]">
              Organize brainstorms inside resizable section frames, attach checklist tasks directly on sticky cards, and let the Workshop AI helper cluster duplicate notes and summarize top decisions.
            </p>
          </div>

          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              'Color-coded sticky stacks with author stamps',
              'Interactive checklists inside sticky cards',
              'One-click AI cluster & decision digest',
              'Live cursor presence & laser pointer',
            ].map((item) => (
              <div
                key={item}
                className="rounded-[16px] bg-[#ffffff] text-[#000000] p-5 flex items-start gap-3"
              >
                <span className="figma-checkmark mt-0.5" aria-hidden="true">✓</span>
                <span className="text-[15px] font-normal leading-[1.45]">{item}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Pink Color Block: Editorial Workshop Showcase + Timer & Workspace */}
        <div className="figma-color-block figma-color-block-bleed figma-block-pink grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6">
            <EditorialShowcaseMedia variant="workshop" />
          </div>

          <div className="lg:col-span-6 space-y-5">
            <div className="rounded-[12px] bg-[#ffffff] text-[#000000] p-6 sm:p-7 space-y-3.5">
              <div className="flex items-center gap-2 font-mono text-[12px] uppercase tracking-[0.60px] opacity-75">
                <IconPlay size={14} />
                <span>02 — Built-In Timer &amp; Dot Voting</span>
              </div>
              <h3 className="font-sans text-[22px] sm:text-[24px] font-semibold leading-[1.28] tracking-[-0.02em]">
                Keep every session time-boxed and democratic.
              </h3>
              <p className="text-[15.5px] font-normal leading-[1.45] tracking-[-0.14px]">
                Run silent brainstorming intervals with the integrated session timer, then surface the strongest proposals with clear dot-vote counts.
              </p>
            </div>

            <div className="rounded-[12px] bg-[#ffffff] text-[#000000] p-6 sm:p-7 space-y-3.5">
              <div className="flex items-center gap-2 font-mono text-[12px] uppercase tracking-[0.60px] opacity-75">
                <IconSpark size={14} />
                <span>03 — Connected to Your Calque Workspace</span>
              </div>
              <h3 className="font-sans text-[22px] sm:text-[24px] font-semibold leading-[1.28] tracking-[-0.02em]">
                Carry decisions straight into Trace or Schema.
              </h3>
              <p className="text-[15.5px] font-normal leading-[1.45] tracking-[-0.14px]">
                Every Huddle board lives inside your shared team folders alongside your wireframes and technical blueprints.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------------
       * 3. WORKSHOP RITUAL TEMPLATES (White Canvas + #f7f7f5 Template Cards)
       * --------------------------------------------------------------------- */}
      <section
        id="workshop-templates"
        className="border-t border-[#e6e6e6] dark:border-[#2a2a2e] py-20 lg:py-24 scroll-mt-20"
      >
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12 space-y-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-3 max-w-xl">
              <p className="figma-eyebrow">Ready-to-run rituals</p>
              <h2 className="figma-display-lg text-[#000000] dark:text-[#ffffff]">
                Launch a structured workshop in seconds.
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                playTactileSound('click');
                onNavigate('workspace', { workspaceLens: 'workshop' });
              }}
              className="figma-btn figma-btn-secondary t-raise"
            >
              <span>View all Huddle boards</span>
              <IconArrowRight size={15} />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {WORKSHOP_TEMPLATES.map((tpl) => (
              <CalqueGlareCard
                key={tpl.id}
                className="rounded-[12px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#141416] hover:border-[#000000] dark:hover:border-[#ffffff] transition-colors"
              >
                <button
                  type="button"
                  data-testid={`workshop-template-card-${tpl.id}`}
                  onClick={() => {
                    playTactileSound('pop');
                    onLaunchWorkshopTemplate(tpl.id, tpl.title);
                  }}
                  className="w-full h-full p-5 text-left flex flex-col justify-between gap-5 cursor-pointer group"
                >
                  <div className="space-y-3">
                    <div
                      className="h-24 rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] p-3 flex items-end justify-between"
                      style={{ backgroundColor: tpl.swatch }}
                    >
                      <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#000000] opacity-75">
                        {tpl.meta}
                      </span>
                      <IconUsers size={14} className="text-[#000000]" />
                    </div>
                    <div className="font-sans text-[18px] font-semibold tracking-[-0.015em]">
                      {tpl.title}
                    </div>
                    <p className="text-[14.5px] font-normal leading-[1.45] opacity-85">
                      {tpl.subtitle}
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-1.5 text-[14px] font-medium">
                    <span>Open in Huddle</span>
                    <IconArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
                  </div>
                </button>
              </CalqueGlareCard>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
