import { createDeckCanvasElement } from './deckCanvas';
import { DEFAULT_BRAND_KIT, type DeckSlide, type DeckState } from './deckEngine';

export interface DeckTemplateCollection {
  id: string;
  label: string;
  category:
    | 'Business'
    | 'Startups'
    | 'Consulting'
    | 'Finance'
    | 'Marketing'
    | 'Sales'
    | 'Technology'
    | 'Education'
    | 'HR'
    | 'Events'
    | 'Creative';
  description: string;
  accent: string;
  bg: string;
  ink: string;
  headingFont: 'geometric' | 'editorial' | 'mono';
  slides: DeckSlide[];
}

function makeRichSlide(
  id: string,
  opts: {
    layout?: DeckSlide['layout'];
    title: string;
    subtitle?: string;
    kicker: string;
    bg: string;
    ink: string;
    accent: string;
    headingFont: string;
    section?: string;
    bullets?: string[];
    metrics?: { label: string; value: string; delta?: string }[];
    chart?: DeckSlide['chartData'];
    notes?: string;
    isCover?: boolean;
  }
): DeckSlide {
  const elements = [
    createDeckCanvasElement('text', {
      x: 72, y: 54, width: 520, height: 28,
      text: opts.kicker.toUpperCase(),
      fontSize: 13, fontWeight: 700, letterSpacing: 0.12,
      color: opts.accent, role: 'kicker',
    }),
    createDeckCanvasElement('text', {
      x: 72, y: opts.isCover ? 190 : 108, width: opts.isCover ? 980 : 1080, height: opts.isCover ? 160 : 88,
      text: opts.title,
      fontSize: opts.isCover ? 76 : 48,
      fontWeight: opts.headingFont === 'Instrument Serif' ? 400 : 700,
      fontFamily: opts.headingFont,
      color: opts.ink,
      lineHeight: 1.06,
      role: 'display',
    }),
  ];

  if (opts.subtitle) {
    elements.push(
      createDeckCanvasElement('text', {
        x: 72, y: opts.isCover ? 378 : 204, width: 880, height: 70,
        text: opts.subtitle,
        fontSize: opts.isCover ? 26 : 21,
        fontWeight: 400,
        color: opts.ink,
        opacity: 76,
        lineHeight: 1.38,
        role: 'body',
      })
    );
  }

  if (opts.isCover) {
    elements.push(
      createDeckCanvasElement('shape', {
        x: 72, y: 500, width: 112, height: 6,
        shapeType: 'rounded', fill: opts.accent, borderRadius: 99,
      })
    );
  }

  if (opts.bullets?.length) {
    opts.bullets.slice(0, 4).forEach((b, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const bx = 72 + col * 568;
      const by = 294 + row * 168;
      elements.push(
        createDeckCanvasElement('shape', {
          x: bx, y: by, width: 536, height: 142,
          shapeType: 'rounded', fill: opts.ink === '#f8fafc' ? '#1e293b' : '#f8fafc',
          stroke: opts.ink === '#f8fafc' ? '#334155' : '#e2e8f0', strokeWidth: 1.2, borderRadius: 14,
        }),
        createDeckCanvasElement('text', {
          x: bx + 26, y: by + 22, width: 64, height: 26,
          text: `0${i + 1}`, fontSize: 15, fontWeight: 700, color: opts.accent,
        }),
        createDeckCanvasElement('text', {
          x: bx + 26, y: by + 54, width: 484, height: 70,
          text: b, fontSize: 20, fontWeight: 500, color: opts.ink, lineHeight: 1.35, role: 'body',
        })
      );
    });
  }

  if (opts.metrics?.length) {
    const gap = 24;
    const cardW = Math.round((1136 - gap * (opts.metrics.length - 1)) / opts.metrics.length);
    opts.metrics.forEach((m, i) => {
      const mx = 72 + i * (cardW + gap);
      elements.push(
        createDeckCanvasElement('shape', {
          x: mx, y: 310, width: cardW, height: 224,
          shapeType: 'rounded', fill: opts.ink === '#f8fafc' ? '#1e293b' : '#ffffff',
          stroke: opts.ink === '#f8fafc' ? '#334155' : '#e2e8f0', strokeWidth: 1.5, borderRadius: 16,
        }),
        createDeckCanvasElement('text', {
          x: mx + 28, y: 344, width: cardW - 56, height: 26,
          text: m.label.toUpperCase(), fontSize: 13, fontWeight: 700, color: opts.accent, letterSpacing: 0.08,
        }),
        createDeckCanvasElement('text', {
          x: mx + 28, y: 386, width: cardW - 56, height: 72,
          text: m.value, fontSize: 52, fontWeight: 700, color: opts.ink,
        }),
        createDeckCanvasElement('text', {
          x: mx + 28, y: 472, width: cardW - 56, height: 28,
          text: m.delta || 'Updated quarterly', fontSize: 16, fontWeight: 500, color: opts.ink, opacity: 70,
        })
      );
    });
  }

  if (opts.chart) {
    elements.push(
      createDeckCanvasElement('chart', {
        x: 72, y: 286, width: 1136, height: 368,
        chartData: opts.chart,
        fill: '#ffffff',
      })
    );
  }

  return {
    id,
    layout: opts.layout || (opts.isCover ? 'title' : opts.metrics ? 'metrics' : opts.chart ? 'chart' : 'split'),
    surface: opts.ink === '#f8fafc' ? 'ink' : 'paper',
    backgroundColor: opts.bg,
    transition: 'fade',
    sceneDurationSec: 5,
    kicker: opts.kicker,
    sectionTitle: opts.section,
    title: opts.title,
    subtitle: opts.subtitle || '',
    bullets: opts.bullets || [],
    metrics: (opts.metrics || []).map((m, i) => ({ id: `${id}_m${i}`, label: m.label, value: m.value, delta: m.delta || '' })),
    chartData: opts.chart || null,
    speakerNotes: opts.notes || '',
    stepBuildEnabled: true,
    elements,
  };
}

interface SeedSpec {
  id: string;
  label: string;
  category: DeckTemplateCollection['category'];
  description: string;
  accent: string;
  bg: string;
  ink: string;
  headingFont: 'geometric' | 'editorial' | 'mono';
  coverSub: string;
  sections: { kicker: string; section: string; title: string; subtitle?: string; bullets?: string[]; metrics?: { label: string; value: string; delta?: string }[]; chart?: DeckSlide['chartData'] }[];
}

const SPECS: SeedSpec[] = [
  {
    id: 'startup-seed-pitch', label: 'Seed Investor Pitch', category: 'Startups',
    description: '8-slide fundraising deck: cover, problem, solution, market, traction chart, unit economics, roadmap & ask.',
    accent: '#3b4be0', bg: '#ffffff', ink: '#181a1f', headingFont: 'geometric',
    coverSub: 'Building the local-first visual workspace for modern product teams.',
    sections: [
      { kicker: '01 · Problem', section: 'Story', title: 'Teams juggle six disconnected tools.', bullets: ['Whiteboards, docs, and decks live in separate silos.', 'Review feedback drifts away from live diagrams.', 'Manual slide formatting burns 6+ hours per launch.', 'Offline and large-deck reliability still lag behind.'] },
      { kicker: '02 · Solution', section: 'Story', title: 'One calm workspace, eight studios.', subtitle: 'Docs, diagrams, UI frames, roadmaps, and interactive slides sharing live data.' },
      { kicker: '03 · Traction', section: 'Metrics', title: 'Compounding organic adoption.', metrics: [{ label: 'Active Workspaces', value: '8,420', delta: '+42% QoQ' }, { label: 'Weekly Retention', value: '68%', delta: '+9 pts YoY' }, { label: 'NPS Score', value: '62', delta: 'Organic referrals' }] },
      { kicker: '04 · Revenue', section: 'Metrics', title: 'Annual recurring revenue trajectory.', chart: { chartType: 'bar', unit: '$k', seriesNames: ['ARR'], rows: [{ label: 'Q1', values: [180] }, { label: 'Q2', values: [310] }, { label: 'Q3', values: [520] }, { label: 'Q4', values: [840] }] } },
      { kicker: '05 · Roadmap', section: 'Plan', title: 'Next 12 months of execution.', bullets: ['Enterprise SSO & audit logs (Q1).', 'Real-time canvas co-editing (Q2).', 'AI document-to-deck suite (Q3).', 'Marketplace template economy (Q4).'] },
      { kicker: '06 · Market', section: 'Plan', title: 'Expanding visual collaboration demand.', metrics: [{ label: 'TAM', value: '$28B', delta: 'Global SaaS' }, { label: 'SAM', value: '$4.6B', delta: 'Tech & Design teams' }, { label: 'Target Share', value: '2.5%', delta: '5-year goal' }] },
      { kicker: '07 · The Ask', section: 'Closing', title: '$3.2M Seed · 24 months runway.', subtitle: '60% Product & AI Engineering · 25% Ecosystem & Templates · 15% Go-to-Market.' },
    ],
  },
  {
    id: 'board-quarterly-review', label: 'Quarterly Board Review', category: 'Business',
    description: 'Executive governance deck covering KPIs, department updates, risks, and Q+1 priorities.',
    accent: '#0f172a', bg: '#f8fafc', ink: '#0f172a', headingFont: 'geometric',
    coverSub: 'Q4 operational performance, financial health, and annual strategic priorities.',
    sections: [
      { kicker: 'Executive Summary', section: 'Overview', title: 'Strong execution ahead of plan.', metrics: [{ label: 'Net Retention', value: '118%', delta: '+4% vs plan' }, { label: 'Gross Margin', value: '79%', delta: 'Steady SaaS' }, { label: 'Runway', value: '26 mo', delta: 'Cash efficient' }] },
      { kicker: 'Revenue Mix', section: 'Financials', title: 'Enterprise tier doubled share.', chart: { chartType: 'stacked_bar', unit: '$k', seriesNames: ['Team', 'Enterprise'], rows: [{ label: 'Q1', values: [240, 120] }, { label: 'Q2', values: [260, 190] }, { label: 'Q3', values: [290, 280] }, { label: 'Q4', values: [310, 410] }] } },
      { kicker: 'Key Highlights', section: 'Operations', title: 'What went well this quarter.', bullets: ['Launched live audience Q&A and polls.', 'Cut build times by 45% across CI.', 'Signed 14 annual mid-market accounts.', 'Published full accessibility audit playbook.'] },
      { kicker: 'Risks & Mitigations', section: 'Operations', title: 'Open operational risks.', bullets: ['Self-hosted database migration timeline.', 'OAuth onboarding friction for enterprise.', 'Support ticket spikes during launches.', 'Localization backlog for EMEA/APAC.'] },
      { kicker: 'Next Quarter', section: 'Decisions', title: 'Decisions requested today.', subtitle: 'Approve FY headcount plan, enterprise tier pricing, and EMEA pilot budget.' },
    ],
  },
  {
    id: 'strategy-consulting-brief', label: 'Consulting Strategy Brief', category: 'Consulting',
    description: 'Editorial McKinsey-style recommendation brief with findings, benchmark chart, and phased rollout.',
    accent: '#15803d', bg: '#fdfdfc', ink: '#181a1f', headingFont: 'editorial',
    coverSub: 'Diagnostic findings, quantified impact, and 90-day transformation roadmap.',
    sections: [
      { kicker: 'Context', section: 'Diagnosis', title: 'Three bottlenecks explain 70% of cycle lag.', bullets: ['Handoff queues between product and design.', 'Duplicate status reporting across 4 tools.', 'Late technical feasibility reviews.', 'Missing template standards across squads.'] },
      { kicker: 'Benchmark', section: 'Diagnosis', title: 'Peer cycle time comparison.', chart: { chartType: 'line', unit: 'days', seriesNames: ['Current', 'Top Quartile'], rows: [{ label: 'Spec', values: [11, 5] }, { label: 'Design', values: [14, 7] }, { label: 'Build', values: [22, 16] }, { label: 'QA', values: [8, 4] }] } },
      { kicker: 'Impact Model', section: 'Recommendations', title: 'Projected annual efficiency gain.', metrics: [{ label: 'Time Saved', value: '38%', delta: 'Per launch cycle' }, { label: 'Cost Avoided', value: '$1.4M', delta: 'Annualized' }, { label: 'Payback', value: '4 mo', delta: 'Conservative' }] },
      { kicker: 'Implementation', section: 'Roadmap', title: 'Phased 90-day rollout plan.', bullets: ['Days 1–30: Baseline metrics & pilot team.', 'Days 31–60: Shared template playbook.', 'Days 61–90: Org-wide enablement.', 'Ongoing: Monthly executive dashboard.'] },
    ],
  },
  {
    id: 'finance-annual-report', label: 'Finance Annual Report', category: 'Finance',
    description: 'Crisp annual financial narrative with EBITDA metrics, cashflow trend, and guidance.',
    accent: '#0284c7', bg: '#ffffff', ink: '#0f172a', headingFont: 'geometric',
    coverSub: 'FY2026 audited highlights, margin expansion, and capital allocation.',
    sections: [
      { kicker: 'Highlights', section: 'Summary', title: 'Profitable scale across all lines.', metrics: [{ label: 'Total Revenue', value: '$42.6M', delta: '+31% YoY' }, { label: 'Operating Margin', value: '14.2%', delta: '+6.1 pts' }, { label: 'Free Cash Flow', value: '$6.8M', delta: 'Record high' }] },
      { kicker: 'Quarterly Revenue', section: 'Performance', title: 'Consistent sequential growth.', chart: { chartType: 'bar', unit: '$M', seriesNames: ['Revenue'], rows: [{ label: 'Q1', values: [8.4] }, { label: 'Q2', values: [9.9] }, { label: 'Q3', values: [11.2] }, { label: 'Q4', values: [13.1] }] } },
      { kicker: 'Capital Allocation', section: 'Outlook', title: 'Disciplined reinvestment framework.', bullets: ['48% invested in core R&D & reliability.', '24% customer acquisition & partnerships.', '16% global infrastructure resilience.', '12% strategic reserve balance.'] },
      { kicker: 'FY2027 Guidance', section: 'Outlook', title: 'Focused on sustainable 25–30% growth.', subtitle: 'Targeting $54–56M revenue while expanding free cash flow margin above 16%.' },
    ],
  },
  {
    id: 'marketing-campaign-plan', label: 'Marketing Campaign Plan', category: 'Marketing',
    description: 'Multi-channel product launch playbook with positioning, funnel forecast, and creative assets.',
    accent: '#ea5216', bg: '#fffaf5', ink: '#181a1f', headingFont: 'editorial',
    coverSub: 'Channel strategy, narrative pillars, launch calendar, and conversion targets.',
    sections: [
      { kicker: 'Audience', section: 'Strategy', title: 'Focused on high-intent design leads.', bullets: ['Series A–C product & engineering leads.', 'Agencies delivering interactive client decks.', 'Educators running live classroom polls.', 'Independent founders pitching investors.'] },
      { kicker: 'Funnel Target', section: 'Forecast', title: 'Expected 60-day campaign funnel.', chart: { chartType: 'funnel', unit: 'users', seriesNames: ['Count'], rows: [{ label: 'Impressions', values: [120000] }, { label: 'Site Visits', values: [18400] }, { label: 'Signups', values: [3200] }, { label: 'Activated', values: [1180] }] } },
      { kicker: 'Success KPIs', section: 'Measurement', title: 'Campaign scorecard.', metrics: [{ label: 'CPA Target', value: '$14', delta: 'Blended paid' }, { label: 'Activation', value: '36%', delta: 'First deck in 5m' }, { label: 'Share Rate', value: '22%', delta: 'Review room links' }] },
      { kicker: 'Launch Calendar', section: 'Execution', title: 'Four-week rollout cadence.', bullets: ['Week 1: Teaser video & waitlist email.', 'Week 2: Public launch & Product Hunt.', 'Week 3: Creator template showcases.', 'Week 4: Webinar + customer case study.'] },
    ],
  },
  {
    id: 'enterprise-sales-proposal', label: 'Enterprise Sales Proposal', category: 'Sales',
    description: 'Client-facing solution proposal with ROI summary, security compliance, and rollout plan.',
    accent: '#4338ca', bg: '#ffffff', ink: '#181a1f', headingFont: 'geometric',
    coverSub: 'Prepared exclusively for your product, architecture, and leadership teams.',
    sections: [
      { kicker: 'Why Now', section: 'Case', title: 'Consolidate fragmented diagramming tools.', bullets: ['Eliminate redundant seat licenses.', 'Keep RFC specs synced with live visuals.', 'Standardize brand-locked slide reviews.', 'Enforce enterprise SSO and audit trails.'] },
      { kicker: 'Expected ROI', section: 'Value', title: '12-month value projection.', metrics: [{ label: 'License Savings', value: '$64K', delta: 'Tool consolidation' }, { label: 'Hours Reclaimed', value: '1,400h', delta: 'Across 80 seats' }, { label: 'Launch Speed', value: '2.1×', delta: 'Faster reviews' }] },
      { kicker: 'Security', section: 'Trust', title: 'Built for enterprise governance.', bullets: ['Strict CSP & sanitized vector imports.', 'Role-based workspace permissions.', 'Encrypted credentials at rest.', 'Local-first offline resilience option.'] },
      { kicker: 'Rollout Plan', section: 'Next Steps', title: 'Zero-friction 30-day onboarding.', subtitle: 'Week 1 SSO & Pilot · Week 2 Brand Kit Import · Week 3 Live Training · Week 4 Full Team.' },
    ],
  },
  {
    id: 'engineering-architecture-review', label: 'Architecture Review Deck', category: 'Technology',
    description: 'Dark-theme engineering RFC walkthrough with latency targets, diagram notes, and rollout risks.',
    accent: '#8090ff', bg: '#0f1117', ink: '#f8fafc', headingFont: 'mono',
    coverSub: 'System design proposal, service boundaries, latency budgets, and failure modes.',
    sections: [
      { kicker: 'Goals & Non-Goals', section: 'Scope', title: 'Predictable sub-100ms interaction.', bullets: ['Zero main-thread stalls on 100+ slides.', 'Incremental persistence & conflict locking.', 'Deterministic PPTX & PDF export pipeline.', 'Non-goal: Legacy IE/Flash compatibility.'] },
      { kicker: 'Performance Budget', section: 'Metrics', title: 'Target production SLOs.', metrics: [{ label: 'P95 API Latency', value: '82ms', delta: 'EU & US regions' }, { label: 'Canvas FPS', value: '60 fps', delta: 'Drag & scrub' }, { label: 'Error Budget', value: '99.9%', delta: 'Monthly uptime' }] },
      { kicker: 'Failure Modes', section: 'Reliability', title: 'Graceful degradation by design.', bullets: ['Network drop queues edits locally.', 'Malformed PPTX rejected safely.', 'Upload retries preserve canvas state.', 'Mutex locks eliminate race conditions.'] },
      { kicker: 'Rollout', section: 'Sign-Off', title: 'Canary → 25% → GA over two weeks.', subtitle: 'Automated Playwright + live health gates block promotion on any regression.' },
    ],
  },
  {
    id: 'university-research-lecture', label: 'Academic Research Lecture', category: 'Education',
    description: 'Clean editorial lecture template covering thesis, methodology, findings, and discussion prompts.',
    accent: '#b45309', bg: '#fdfbf7', ink: '#1c1917', headingFont: 'editorial',
    coverSub: 'Department seminar · Methodology, empirical evidence, and open questions.',
    sections: [
      { kicker: 'Research Question', section: 'Introduction', title: 'How do visual scaffolds shape recall?', bullets: ['Compare linear slides vs. spatial maps.', 'Measure comprehension after 7 days.', 'Control for prior domain familiarity.', 'Evaluate live audience poll engagement.'] },
      { kicker: 'Empirical Results', section: 'Findings', title: 'Recall accuracy across cohorts.', chart: { chartType: 'bar', unit: '%', seriesNames: ['Week 1', 'Week 4'], rows: [{ label: 'Text Only', values: [62, 41] }, { label: 'Structured', values: [76, 59] }, { label: 'Interactive', values: [88, 79] }] } },
      { kicker: 'Implications', section: 'Discussion', title: 'Three takeaways for educators.', subtitle: 'Chunk complex ideas visually, invite live response every 10 minutes, and pair notes with diagrams.' },
      { kicker: 'Q&A', section: 'Discussion', title: 'Open discussion & reading list.', subtitle: 'Scan the session QR code to submit seminar questions and vote on topics.' },
    ],
  },
  {
    id: 'hr-onboarding-handbook', label: 'New Hire Onboarding Deck', category: 'HR',
    description: 'Welcoming first-week guide covering mission, tools, 30-60-90 goals, and key contacts.',
    accent: '#0d9488', bg: '#ffffff', ink: '#181a1f', headingFont: 'geometric',
    coverSub: 'Welcome to the team — everything you need for a confident first 90 days.',
    sections: [
      { kicker: 'Our Culture', section: 'Welcome', title: 'Principles we build by.', bullets: ['Write clearly, ship thoughtfully.', 'Default to transparent context.', 'Protect deep focus blocks.', 'Celebrate user craft every week.'] },
      { kicker: 'Your Ramp', section: 'Milestones', title: '30 / 60 / 90 day milestones.', metrics: [{ label: 'Day 30', value: 'Learn', delta: 'First PR & demo' }, { label: 'Day 60', value: 'Own', delta: 'Ship core feature' }, { label: 'Day 90', value: 'Lead', delta: 'Drive next roadmap' }] },
      { kicker: 'Core Rituals', section: 'Way of Work', title: 'Weekly cadence at a glance.', bullets: ['Mon: Async sprint goals in Plan.', 'Wed: Live critique in Frame & Deck.', 'Fri: Demo day & retrospective.', 'Monthly: All-hands live Q&A.'] },
    ],
  },
  {
    id: 'conference-keynote-story', label: 'Conference Keynote', category: 'Events',
    description: 'High-impact dark keynote template for stage talks, big statements, and dramatic metrics.',
    accent: '#f43f5e', bg: '#0b0c10', ink: '#f8fafc', headingFont: 'editorial',
    coverSub: 'Main stage keynote · Building software that feels effortless.',
    sections: [
      { kicker: 'Opening Act', section: 'Act I', title: 'Simplicity takes twice the craft.', subtitle: 'Every invisible default is a decision someone made so you didn’t have to.' },
      { kicker: 'The Shift', section: 'Act II', title: 'From static files to living canvases.', metrics: [{ label: 'Speed', value: '10×', delta: 'Faster iteration' }, { label: 'Clarity', value: '1 view', delta: 'Zero tab sprawl' }, { label: 'Reach', value: 'Live', delta: 'Instant audience link' }] },
      { kicker: 'Closing Thought', section: 'Act III', title: 'Build tools worthy of your audience.', subtitle: 'Thank you · Join the live Q&A right from your phone.' },
    ],
  },
  {
    id: 'creative-brand-guidelines', label: 'Brand Identity Guidelines', category: 'Creative',
    description: 'Studio-grade identity manual for logo usage, color tokens, typography hierarchy, and tone.',
    accent: '#be185d', bg: '#fdf2f8', ink: '#1f1620', headingFont: 'editorial',
    coverSub: 'Visual standards, typography scales, color tokens, and editorial voice.',
    sections: [
      { kicker: 'Typography', section: 'System', title: 'Expressive serif meets crisp sans.', bullets: ['Headlines: Instrument Serif, tight tracking.', 'UI & Body: DM Sans for instant clarity.', 'Data: Tabular numerals everywhere.', 'Code: JetBrains Mono reserved strictly.'] },
      { kicker: 'Voice & Tone', section: 'System', title: 'Confident, calm, human copy.', bullets: ['Prefer short active verbs on controls.', 'Explain errors plainly with next step.', 'Avoid hype adjectives and clutter.', 'Match casing consistently everywhere.'] },
      { kicker: 'Approval', section: 'Governance', title: 'Shared brand kits keep teams aligned.', subtitle: 'Lock approved logos, colors, and font pairs across every workspace deck.' },
    ],
  },
  {
    id: 'product-launch-gtm', label: 'Product Launch GTM', category: 'Marketing',
    description: 'Cross-functional go-to-market alignment deck for engineering, design, sales, and support.',
    accent: '#2563eb', bg: '#ffffff', ink: '#181a1f', headingFont: 'geometric',
    coverSub: 'Messaging, readiness checklist, launch day runbook, and post-launch targets.',
    sections: [
      { kicker: 'Positioning', section: 'Story', title: 'One crisp promise across channels.', bullets: ['What it is: Unified presentation workspace.', 'Who it serves: Cross-functional teams.', 'Why now: AI-native editable decks.', 'Proof: Real-time live audience sync.'] },
      { kicker: 'Readiness', section: 'Checklist', title: 'Launch day gate criteria.', metrics: [{ label: 'QA Checks', value: '100%', delta: 'Desktop & mobile' }, { label: 'Docs Live', value: '12', delta: 'Guides & templates' }, { label: 'Pilot NPS', value: '68', delta: 'Zero P0 bugs' }] },
      { kicker: 'Post-Launch', section: 'Targets', title: '30-day adoption goals.', subtitle: 'Track template starts, export completion, and live room engagement daily.' },
    ],
  },
];

export const DECK_TEMPLATE_COLLECTIONS: DeckTemplateCollection[] = SPECS.map((spec) => {
  const fontFamily =
    spec.headingFont === 'editorial'
      ? 'Instrument Serif'
      : spec.headingFont === 'mono'
        ? 'JetBrains Mono'
        : 'DM Sans';
  const cover = makeRichSlide(`${spec.id}_cover`, {
    title: spec.label,
    subtitle: spec.coverSub,
    kicker: `${spec.category} · Template`,
    section: 'Intro',
    bg: spec.bg,
    ink: spec.ink,
    accent: spec.accent,
    headingFont: fontFamily,
    isCover: true,
    notes: `Welcome viewers to ${spec.label}. Set context in 30 seconds.`,
  });
  const body = spec.sections.map((s, i) =>
    makeRichSlide(`${spec.id}_s${i + 1}`, {
      ...s,
      bg: spec.bg,
      ink: spec.ink,
      accent: spec.accent,
      headingFont: fontFamily,
    })
  );
  return {
    id: spec.id,
    label: spec.label,
    category: spec.category,
    description: spec.description,
    accent: spec.accent,
    bg: spec.bg,
    ink: spec.ink,
    headingFont: spec.headingFont,
    slides: [cover, ...body],
  };
});

export function buildDeckStateFromCollection(collection: DeckTemplateCollection): DeckState {
  return {
    version: 1,
    mode: 'edit',
    viewFormat: 'slides',
    formatId: 'presentation-16x9',
    canvasWidth: 1280,
    canvasHeight: 720,
    brandKit: {
      ...DEFAULT_BRAND_KIT,
      logoLabel: collection.category.toUpperCase(),
      accentColor: collection.accent,
      headingFont: collection.headingFont,
    },
    reviewRoom: {
      roomId: `room_${collection.id}`,
      title: collection.label,
      subtitle: collection.description,
      ctaLabel: 'Review & approve',
      linkedBoardIds: [],
    },
    slides: JSON.parse(JSON.stringify(collection.slides)) as DeckSlide[],
    walkthroughChapters: [],
    aspectRatio: '16:9',
  };
}

export function adaptSlideToDeckStyle(slide: DeckSlide, targetDeck: DeckState): DeckSlide {
  const cloned = JSON.parse(JSON.stringify(slide)) as DeckSlide;
  const headingFamily =
    targetDeck.brandKit.headingFont === 'editorial'
      ? 'Instrument Serif'
      : targetDeck.brandKit.headingFont === 'mono'
        ? 'JetBrains Mono'
        : 'DM Sans';
  const accent = targetDeck.brandKit.accentColor || '#3b4be0';
  return {
    ...cloned,
    id: `sl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    elements: cloned.elements?.map((el) => ({
      ...el,
      id: `${el.kind}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      fontFamily: el.kind === 'text' && (el.role === 'display' || el.role === 'heading') ? headingFamily : el.fontFamily,
      color: el.kind === 'text' && el.role === 'kicker' ? accent : el.color,
    })),
  };
}
