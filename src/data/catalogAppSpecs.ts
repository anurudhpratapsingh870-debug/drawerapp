import { ExcalidrawElement, SubAppId } from '../types/excalidraw';
import { createExcalidrawElement } from '../utils/excalidrawEngine';

export type CatalogAppId = 'plan' | 'frame' | 'flow' | 'atlas' | 'deck';

export interface CatalogModeSpec {
  id: string;
  label: string;
  shortcut: string;
  summary: string;
  toolbarTools: string[];
  inspectorLabel: string;
}

export interface CatalogWorkflowStep {
  step: string;
  title: string;
  detail: string;
}

export interface CatalogSubFeature {
  code: string;
  title: string;
  description: string;
  detailLine: string;
}

export interface CatalogTemplateSpec {
  id: string;
  title: string;
  subtitle: string;
  meta: string;
  swatch: string;
}

export interface CatalogConnectionSpec {
  targetApp: SubAppId;
  relation: string;
  description: string;
}

export interface CatalogAppLandingSpec {
  id: CatalogAppId;
  number: string;
  name: string;
  fullName: string;
  slug: string;
  eyebrow: string;
  headline: string;
  subheadline: string;
  heroSummary: string;
  metaStrip: string[];
  ctaLabel: string;
  workspaceLabel: string;
  blockBg: string;
  blockClass: string;
  isInverse?: boolean;
  previewTitle: string;
  previewSubtitle: string;
  navbarModes: CatalogModeSpec[];
  workflowSteps: CatalogWorkflowStep[];
  subFeatures: CatalogSubFeature[];
  templates: CatalogTemplateSpec[];
  connections: CatalogConnectionSpec[];
}

export const CATALOG_APP_SPECS: Record<CatalogAppId, CatalogAppLandingSpec> = {
  plan: {
    id: 'plan',
    number: '04',
    name: 'Plan',
    fullName: 'Calque Plan',
    slug: 'plan',
    eyebrow: 'Calque Plan · Roadmaps · Kanban · Dependency Grids',
    headline: 'Turn product strategy into dependency-aware delivery plans.',
    subheadline:
      'Spatial roadmaps, WIP-limited Kanban lanes, PI dependency grids, and sortable sprint tables—synced in one canvas so critical-path blockers never hide in spreadsheets.',
    heroSummary:
      'Switch between Gantt timelines, Kanban sprint columns, cross-team dependency matrices, and bulk-edit tables on the exact same underlying work cards.',
    metaStrip: [
      'Gantt + Kanban + PI Grid',
      'Critical-path redlines',
      'Linear & GitHub sync ready',
    ],
    ctaLabel: 'Launch Calque Plan',
    workspaceLabel: 'Plan Roadmaps',
    blockBg: '#c8e6cd',
    blockClass: 'figma-block-lime',
    previewTitle: 'Q3 Platform Launch · Live Multi-View Plan',
    previewSubtitle: 'Same 9 work cards projected across Roadmap, Kanban, Dependency Grid, and Table',
    navbarModes: [
      {
        id: 'roadmap',
        label: 'Roadmap',
        shortcut: '1',
        summary: 'Drag work bars across Q1–Q4 swimlanes with milestone diamonds and instant cascade rescheduling.',
        toolbarTools: ['Work Card', 'Milestone', 'Dependency Arrow', 'Sprint Frame', 'Capacity Pill'],
        inspectorLabel: 'Start / End Date · Owner · Story Points · Risk',
      },
      {
        id: 'kanban',
        label: 'Kanban',
        shortcut: '2',
        summary: 'Move cards across Backlog, In Progress, Review, and Shipped with live WIP limit warnings.',
        toolbarTools: ['Lane Column', 'WIP Cap', 'Quick Card', 'Swimlane Split', 'Blocker Flag'],
        inspectorLabel: 'Status · Assignee · Priority · Cycle Time',
      },
      {
        id: 'dependencies',
        label: 'Dependency Grid',
        shortcut: '3',
        summary: 'Visualize cross-squad PI handoffs and highlight redline blockers on the critical delivery path.',
        toolbarTools: ['Squad Row', 'Iteration Column', 'Blocks Link', 'Mitigation Note'],
        inspectorLabel: 'Upstream Squad · Downstream Risk · SLA',
      },
      {
        id: 'table',
        label: 'Table',
        shortcut: '4',
        summary: 'Bulk-edit points, dates, owners, and status in a keyboard-navigable spreadsheet synced to the board.',
        toolbarTools: ['Sort Column', 'Filter Owner', 'Bulk Points', 'CSV / Markdown Export'],
        inspectorLabel: 'Rollup Points · Completion % · Filter Views',
      },
    ],
    workflowSteps: [
      {
        step: '01',
        title: 'Import or Draft Epics',
        detail: 'Promote voted stickies from Calque Huddle or spin up work cards with points, owners, and dates.',
      },
      {
        step: '02',
        title: 'Map Cross-Team Dependencies',
        detail: 'Connect upstream deliverables to downstream squads and surface redline blockers automatically.',
      },
      {
        step: '03',
        title: 'Balance Squad Capacity',
        detail: 'Check story-point load vs. sprint capacity per team lane before committing dates to leadership.',
      },
      {
        step: '04',
        title: 'Track Live & Present',
        detail: 'Switch into Kanban during standups and embed the live roadmap directly inside Calque Deck.',
      },
    ],
    subFeatures: [
      {
        code: '01 · MULTI-VIEW ENGINE',
        title: 'One data model, four synchronized projections',
        description:
          'Drag a bar on the Gantt roadmap and watch its sprint column, PI grid cell, and table row update immediately with zero duplicate cards.',
        detailLine: 'Roadmap · Kanban · PI Matrix · Table',
      },
      {
        code: '02 · CRITICAL PATH ENGINE',
        title: 'Automated blocker & slip detection',
        description:
          'Directed dependency links detect date inversions and highlight downstream tasks impacted when an upstream milestone slips.',
        detailLine: 'DFS cycle guard · Redline path highlight',
      },
      {
        code: '03 · WIP & CAPACITY METERS',
        title: 'Real-time squad load visibility',
        description:
          'Each lane calculates committed story points against squad velocity so over-allocated sprints stand out before kickoff.',
        detailLine: 'WIP caps · Velocity rollup · Team swimlanes',
      },
      {
        code: '04 · CLEAN HANDOFFS',
        title: 'Zero-lock-in CSV, Markdown & Deck embeds',
        description:
          'Export executive-ready Markdown release plans or embed live zoomable roadmaps straight into Calque Deck reviews.',
        detailLine: 'Markdown RFC · CSV export · Live Deck portal',
      },
    ],
    templates: [
      {
        id: 'plan-quarterly',
        title: 'Quarterly Product Roadmap',
        subtitle: 'Multi-squad Q3 timeline with launch milestones, owner badges, and dependency arrows.',
        meta: 'ROADMAP · CRITICAL PATH',
        swatch: '#c8e6cd',
      },
      {
        id: 'plan-sprint',
        title: 'WIP-Limited Sprint Kanban',
        subtitle: 'Four-lane engineering delivery board with WIP limits, priority levels, and blocked flags.',
        meta: 'KANBAN · AGILE',
        swatch: '#dceeb1',
      },
      {
        id: 'plan-pi',
        title: 'PI Cross-Team Dependency Board',
        subtitle: 'Squad × Iteration planning matrix tracking API, Mobile, and Platform handoffs.',
        meta: 'PI PLANNING · PROGRAM',
        swatch: '#f4ecd6',
      },
      {
        id: 'plan-launch',
        title: 'Go-To-Market Release Checklist',
        subtitle: 'Coordinated engineering, security review, docs, and launch readiness timeline.',
        meta: 'GTM · LAUNCH',
        swatch: '#f3c9b6',
      },
    ],
    connections: [
      {
        targetApp: 'workshop',
        relation: 'Upstream from Huddle',
        description: 'Promote top-voted Huddle brainstorm stickies directly into scoped Plan work cards.',
      },
      {
        targetApp: 'architect',
        relation: 'Linked to Schema',
        description: 'Attach engineering RFCs and cloud topology blueprints to every major platform epic.',
      },
      {
        targetApp: 'deck',
        relation: 'Presented in Deck',
        description: 'Embed your live Plan timeline inside QBR slides so dates are never stale screenshots.',
      },
    ],
  },

  frame: {
    id: 'frame',
    number: '05',
    name: 'Frame',
    fullName: 'Calque Frame',
    slug: 'frame',
    eyebrow: 'Calque Frame · UI Artboards · Clickable Prototypes · Dev Inspect',
    headline: 'Design responsive screens, wire prototypes, and hand off clean code.',
    subheadline:
      'Device-sized artboards, reusable UI primitives, clickable flow noodles, interactive prototype preview, and instant React + Tailwind Dev Inspect in one lightweight studio.',
    heroSummary:
      'Move effortlessly from Design to Prototype to Dev Inspect without leaving Calque or fighting bloated design-tool chrome.',
    metaStrip: [
      'Desktop / Tablet / Mobile artboards',
      'Interactive prototype player',
      'Copy React + Tailwind CSS',
    ],
    ctaLabel: 'Launch Calque Frame',
    workspaceLabel: 'Frame Designs',
    blockBg: '#e4dcf7',
    blockClass: 'figma-block-lime',
    previewTitle: 'Checkout Redesign · 3-Screen Interactive Prototype',
    previewSubtitle: 'Toggle Design, Prototype, and Dev Inspect right inside the Calque Frame navbar',
    navbarModes: [
      {
        id: 'design',
        label: 'Design',
        shortcut: '1',
        summary: 'Compose crisp responsive UI screens using device frames, auto-layout stacks, and semantic tokens.',
        toolbarTools: ['Device Artboard', 'Button', 'Input Field', 'Navbar', 'Card Stack', 'Modal'],
        inspectorLabel: 'Spacing · Radius · Fill Token · Typography',
      },
      {
        id: 'prototype',
        label: 'Prototype',
        shortcut: '2',
        summary: 'Wire interactive click noodles between buttons and target artboards, then test live in Play mode.',
        toolbarTools: ['Flow Noodle', 'Start Flag', 'Overlay Modal', 'Back Action', 'Play Preview'],
        inspectorLabel: 'Trigger (On Click) · Target Screen · Transition',
      },
      {
        id: 'inspect',
        label: 'Dev Inspect',
        shortcut: '3',
        summary: 'Click any component or artboard to measure redline distances and copy production Tailwind JSX.',
        toolbarTools: ['Redline Measure', 'Token Inspector', 'Copy Tailwind', 'Copy CSS', 'Export SVG'],
        inspectorLabel: 'Box Model · Computed Classes · Design Tokens',
      },
    ],
    workflowSteps: [
      {
        step: '01',
        title: 'Choose Device Artboards',
        detail: 'Drop Desktop (1440), Tablet (834), or iPhone (390) artboards with clean 8px layout grids.',
      },
      {
        step: '02',
        title: 'Assemble UI Primitives',
        detail: 'Snap navbars, cards, inputs, tables, and buttons with consistent spacing and theme tokens.',
      },
      {
        step: '03',
        title: 'Wire & Play Prototypes',
        detail: 'Connect interactive buttons to destination frames and test the full user journey in Play mode.',
      },
      {
        step: '04',
        title: 'Hand Off with Dev Inspect',
        detail: 'Share a review link where engineers inspect spacing and copy clean React + Tailwind snippets.',
      },
    ],
    subFeatures: [
      {
        code: '01 · DEVICE ARTBOARDS',
        title: 'Responsive viewport presets & safe-area grids',
        description:
          'Design mobile, tablet, and desktop flows side-by-side on one canvas with crisp pixel snapping and frame labels.',
        detailLine: '390px Mobile · 834px Tablet · 1440px Web',
      },
      {
        code: '02 · UI PRIMITIVE LIBRARY',
        title: 'Real interface building blocks, not raw rectangles',
        description:
          'Insert structured navbars, form fields, pricing cards, badges, and modal sheets ready for rapid iteration.',
        detailLine: '24+ UI components · Light & Dark token pairs',
      },
      {
        code: '03 · INTERACTIVE PROTOTYPING',
        title: 'Clickable hotspots & full-screen preview player',
        description:
          'Link any element to another screen with slide or dissolve transitions and click through the live flow in seconds.',
        detailLine: 'Flow noodles · Hotspot hints · Back stack',
      },
      {
        code: '04 · BUILT-IN DEV INSPECT',
        title: 'Production React + Tailwind code generation',
        description:
          'Select any layer or artboard to inspect exact dimensions, color tokens, and copy clean Tailwind JSX.',
        detailLine: 'Box spacing · Tailwind classes · CSS variables',
      },
    ],
    templates: [
      {
        id: 'frame-mobile-onboarding',
        title: 'Mobile Onboarding Flow (3 Screens)',
        subtitle: 'Welcome, account setup, and home dashboard iPhone artboards wired with click transitions.',
        meta: 'MOBILE · PROTOTYPE',
        swatch: '#e4dcf7',
      },
      {
        id: 'frame-saas-dashboard',
        title: 'SaaS Analytics Web App',
        subtitle: '1440px desktop shell with sidebar navigation, KPI summary band, and data table.',
        meta: 'DESKTOP · WEB APP',
        swatch: '#d8e6f8',
      },
      {
        id: 'frame-checkout',
        title: 'Checkout & Billing Modal Flow',
        subtitle: 'Plan selection, payment form, and confirmation state ready for Dev Inspect handoff.',
        meta: 'CONVERSION · UI KIT',
        swatch: '#dceeb1',
      },
      {
        id: 'frame-design-tokens',
        title: 'Component & Token Spec Sheet',
        subtitle: 'Typography scale, button states, inputs, and surface tokens organized for engineering.',
        meta: 'DESIGN SYSTEM · TOKENS',
        swatch: '#f4ecd6',
      },
    ],
    connections: [
      {
        targetApp: 'sketch',
        relation: 'Refined from Trace',
        description: 'Upgrade rough Trace wireframes into pixel-clean Frame artboards and clickable prototypes.',
      },
      {
        targetApp: 'architect',
        relation: 'Paired with Schema',
        description: 'Connect every screen to the API endpoints and database entities modeled in Calque Schema.',
      },
      {
        targetApp: 'deck',
        relation: 'Walked through in Deck',
        description: 'Embed clickable Frame flows directly inside product review slides in Calque Deck.',
      },
    ],
  },

  flow: {
    id: 'flow',
    number: '06',
    name: 'Flow',
    fullName: 'Calque Flow',
    slug: 'flow',
    eyebrow: 'Calque Flow · BPMN 2.0 Swimlanes · Linting · Cycle-Time Simulation',
    headline: 'Model operational processes, catch logic flaws, and simulate throughput.',
    subheadline:
      'Multi-actor BPMN 2.0 swimlanes with deterministic graph linting, step-through token simulation, bottleneck timing analysis, and auto-generated Standard Operating Procedures.',
    heroSummary:
      'Go beyond static flowcharts: validate every XOR/AND gateway, measure critical-path cycle times, and compile clean SOP handbooks directly from the diagram.',
    metaStrip: [
      'BPMN 2.0 Events & Gateways',
      'Deterministic Process Linter',
      'Auto-compiled Markdown SOP',
    ],
    ctaLabel: 'Launch Calque Flow',
    workspaceLabel: 'Flow Processes',
    blockBg: '#d8e6f8',
    blockClass: 'figma-block-coral',
    previewTitle: 'Order-to-Cash Fulfillment · BPMN 2.0 & Cycle Simulation',
    previewSubtitle: 'Switch between Model, Lint, Simulate, and Auto-SOP views in the Flow navbar',
    navbarModes: [
      {
        id: 'model',
        label: 'Model',
        shortcut: '1',
        summary: 'Place horizontal actor swimlanes with BPMN Start/End events, Tasks, and XOR/AND gateways.',
        toolbarTools: ['Swimlane Pool', 'Start Event', 'Task Step', 'XOR Gateway', 'AND Split', 'End Event'],
        inspectorLabel: 'Actor Role · Avg Duration · SLA Target · Cost',
      },
      {
        id: 'lint',
        label: 'Lint',
        shortcut: '2',
        summary: 'Run deterministic graph checks to detect dead-ends, unlabeled branches, and unreachable nodes.',
        toolbarTools: ['Run Linter', 'Check Dead-Ends', 'Gateway Audit', 'Cycle Guard'],
        inspectorLabel: 'Errors · Warnings · Jump-to-Node Fix',
      },
      {
        id: 'simulate',
        label: 'Simulate',
        shortcut: '3',
        summary: 'Step tokens through every decision branch to compute total lead time, handoff count, and bottlenecks.',
        toolbarTools: ['Play Token', 'Step Next', 'Branch Toggle', 'Bottleneck Heat'],
        inspectorLabel: 'Total Cycle Time · Handoffs · Slowest Step',
      },
      {
        id: 'sop',
        label: 'SOP Doc',
        shortcut: '4',
        summary: 'Compile your live BPMN graph into a numbered, role-grouped Markdown Standard Operating Procedure.',
        toolbarTools: ['Generate SOP', 'Include SLAs', 'Copy Markdown', 'Export Handbook'],
        inspectorLabel: 'Actor Responsibilities · Decision Rules · Escalations',
      },
    ],
    workflowSteps: [
      {
        step: '01',
        title: 'Define Pools & Swimlanes',
        detail: 'Assign every department, system, or compliance approver a dedicated lane with clear ownership.',
      },
      {
        step: '02',
        title: 'Wire BPMN Tasks & Gateways',
        detail: 'Connect events, manual tasks, automated triggers, and conditional branches with labeled probabilities.',
      },
      {
        step: '03',
        title: 'Lint & Simulate Cycle Time',
        detail: 'Fix structural dead-ends and step tokens across branches to pinpoint the slowest approval bottleneck.',
      },
      {
        step: '04',
        title: 'Publish Live SOP',
        detail: 'Export a structured Markdown SOP handbook that always matches the approved process map.',
      },
    ],
    subFeatures: [
      {
        code: '01 · BPMN 2.0 SWIMLANES',
        title: 'True actor boundaries with auto-docked nodes',
        description:
          'Move a task between Sales, Finance, and Fulfillment lanes and its actor metadata updates automatically.',
        detailLine: 'Pools · Lanes · Events · XOR/AND Gateways',
      },
      {
        code: '02 · DETERMINISTIC LINTER',
        title: 'Catch broken process logic before rollout',
        description:
          'Verify every flow has a single Start, reachable End states, and labeled decision branches with zero deadlocks.',
        detailLine: 'Dead-end check · Orphan audit · Branch labels',
      },
      {
        code: '03 · CYCLE-TIME SIMULATOR',
        title: 'Quantify delays, handoffs & SLA risk',
        description:
          'Assign minutes or hours per step and run animated path walkthroughs to expose your highest-latency step.',
        detailLine: 'Total lead time · Handoff count · Bottleneck rank',
      },
      {
        code: '04 · AUTO-COMPILED SOP',
        title: 'Diagrams that write their own runbooks',
        description:
          'Generate clean, numbered step-by-step operational docs grouped by role whenever the process changes.',
        detailLine: 'Role checklists · Decision tables · Markdown export',
      },
    ],
    templates: [
      {
        id: 'flow-order-cash',
        title: 'Order-to-Cash Fulfillment',
        subtitle: 'Customer, Billing, Fraud Review, and Warehouse swimlanes with credit-check XOR gateway.',
        meta: 'OPERATIONS · BPMN 2.0',
        swatch: '#d8e6f8',
      },
      {
        id: 'flow-incident',
        title: 'SEV-1 Incident Response Runbook',
        subtitle: 'On-Call, Incident Commander, Comms, and Postmortem lanes with 15-minute SLA checkpoints.',
        meta: 'SRE · RUNBOOK',
        swatch: '#f3c9b6',
      },
      {
        id: 'flow-onboarding',
        title: 'Employee & Access Provisioning',
        subtitle: 'HR, IT Security, and Hiring Manager approval gates with zero-trust access handoffs.',
        meta: 'IT OPS · COMPLIANCE',
        swatch: '#c8e6cd',
      },
      {
        id: 'flow-kyc',
        title: 'Customer KYC & Risk Escalation',
        subtitle: 'Automated identity verification, manual compliance review loop, and audit log archive.',
        meta: 'FINTECH · AUDIT',
        swatch: '#f4ecd6',
      },
    ],
    connections: [
      {
        targetApp: 'architect',
        relation: 'Backed by Schema',
        description: 'Link automated BPMN service tasks directly to microservice blueprints in Calque Schema.',
      },
      {
        targetApp: 'plan',
        relation: 'Tracked in Plan',
        description: 'Turn process bottleneck fixes into prioritized engineering initiatives in Calque Plan.',
      },
      {
        targetApp: 'deck',
        relation: 'Reviewed in Deck',
        description: 'Present operational SOPs and bottleneck simulations to leadership inside Calque Deck.',
      },
    ],
  },

  atlas: {
    id: 'atlas',
    number: '07',
    name: 'Atlas',
    fullName: 'Calque Atlas',
    slug: 'atlas',
    eyebrow: 'Calque Atlas · Mind Maps · Service Topology · Outline · Decision Matrices',
    headline: 'Think at keyboard speed across mind maps, service catalogs, and outlines.',
    subheadline:
      'Press Tab to add a child branch, Enter for a sibling, and switch instantly between Radial Mind Map, Org Tree, Linear Outline, Weighted Decision Matrix, and SRE Service Topology.',
    heroSummary:
      'Capture complex strategy, microservice ownership, and architectural trade-offs with zero manual box alignment—every node attaches Markdown runbooks, SLA pills, and telemetry health.',
    metaStrip: [
      'Tab / Enter keyboard capture',
      'Radial · Org Tree · Service Topology',
      'SLA Pills, Blast Radius & Decision Matrix',
    ],
    ctaLabel: 'Launch Calque Atlas',
    workspaceLabel: 'Atlas Maps',
    blockBg: '#f4ecd6',
    blockClass: 'figma-block-lime',
    previewTitle: '2026 Product Expansion & Service Topology · Live Multi-View Atlas',
    previewSubtitle: 'Toggle Radial Map, Org Tree, Outline, Decision Matrix, and SRE Topology on one live graph',
    navbarModes: [
      {
        id: 'mindmap',
        label: 'Mind Map',
        shortcut: '1',
        summary: 'Auto-balanced radial branches with smooth organic curves, collapse toggles, and Tab/Enter capture.',
        toolbarTools: ['Add Child (Tab)', 'Add Sibling (Enter)', 'Collapse Branch', 'Color Theme', 'Focus Branch'],
        inspectorLabel: 'Branch Color · Status · Sidecar Note · Tags',
      },
      {
        id: 'tree',
        label: 'Org / Tree',
        shortcut: '2',
        summary: 'Reflow the exact same hierarchy into a clean top-down org chart, taxonomy, or sitemap tree.',
        toolbarTools: ['Top-Down Tree', 'Left-Right Tree', 'Role Metadata', 'Subtree Count'],
        inspectorLabel: 'Role / Owner · Headcount · Level Depth',
      },
      {
        id: 'outline',
        label: 'Outline',
        shortcut: '6',
        summary: 'Edit deep hierarchies like a distraction-free Markdown document with instant bidirectional sync.',
        toolbarTools: ['Indent / Outdent', 'Markdown Note', 'Import MD', 'Export MD'],
        inspectorLabel: 'Word Count · Linked Citations · Export',
      },
      {
        id: 'topology',
        label: 'Topology',
        shortcut: '8',
        summary: 'Inspect service tiers, multi-cloud VPC zones, attachable SLA pills, telemetry health aura, and failure blast-radius.',
        toolbarTools: ['AWS / GCP / On-Prem', 'SLA Pill', 'Health Aura', 'Trace Deps', 'Blast Radius'],
        inspectorLabel: 'Tier · Language · SLA · Runbook URL · On-Call',
      },
    ],
    workflowSteps: [
      {
        step: '01',
        title: 'Capture Ideas or Services Fast',
        detail: 'Press Tab and Enter to build multi-level strategy maps or service catalogs while auto-layout keeps branches collision-free.',
      },
      {
        step: '02',
        title: 'Attach Sidecar Notes & Runbooks',
        detail: 'Keep the visual map clean while storing research quotes, SLA metrics, PagerDuty on-call rotations, and runbook links.',
      },
      {
        step: '03',
        title: 'Reflow Layout & Trace Blast Radius',
        detail: 'Flip between Radial Mind Map, Top-Down Org Tree, Outline, and Multi-Cloud SRE Topology in one click.',
      },
      {
        step: '04',
        title: 'Score & Commit Decisions',
        detail: 'Switch to Decision Matrix mode to weigh trade-offs transparently and export the winning rationale.',
      },
    ],
    subFeatures: [
      {
        code: '01 · KEYBOARD-FIRST TREE',
        title: 'Zero-friction Tab / Enter branch authoring',
        description:
          'Think out loud during meetings or architecture reviews—Calque Atlas computes smooth branch geometry in real time.',
        detailLine: 'Tab child · Enter sibling · Arrow navigation',
      },
      {
        code: '02 · SRE SERVICE CATALOG',
        title: 'VPC boundaries, SLA pills & blast-radius simulation',
        description:
          'Tag services with Tier-1 criticality, runtime language, AWS/GCP/On-Prem cloud zones, and simulate outage impact instantly.',
        detailLine: 'Health aura · Upstream trace · Runbook drawer',
      },
      {
        code: '03 · INSTANT LAYOUT SWITCHING',
        title: 'Radial, Org Chart, Outline & Topology views',
        description:
          'Brainstorm radially, present as a clean hierarchy tree, or inspect live SRE service dependencies on the same graph.',
        detailLine: '8 projections · Subtree folding · Branch focus',
      },
      {
        code: '04 · WEIGHTED DECISION SCORING',
        title: 'Objective option evaluation built right in',
        description:
          'Compare architecture proposals or roadmap bets across weighted criteria with automatic totals and winner highlights.',
        detailLine: 'Weighted criteria · Score heat · Rationale log',
      },
    ],
    templates: [
      {
        id: 'atlas-strategy',
        title: 'Product Strategy Mind Map',
        subtitle: 'Central vision node branching into Growth, Platform, Enterprise, and Monetization bets.',
        meta: 'STRATEGY · MIND MAP',
        swatch: '#f4ecd6',
      },
      {
        id: 'atlas-service-topology',
        title: 'Microservice Topology & SRE Catalog',
        subtitle: 'Multi-cloud AWS/GCP/On-Prem VPC zones, Tier-1 SLA pills, health aura, and dependency tracing.',
        meta: 'SRE · SERVICE CATALOG',
        swatch: '#d8e6f8',
      },
      {
        id: 'atlas-org',
        title: 'Engineering Org & Squad Topology',
        subtitle: 'Top-down organizational hierarchy with squad ownership, leads, and hiring slots.',
        meta: 'ORG CHART · TREE',
        swatch: '#dceeb1',
      },
      {
        id: 'atlas-decision',
        title: 'Build vs. Buy Decision Matrix',
        subtitle: 'Weighted criteria scoring across Latency, Cost, Security, and Maintenance Effort.',
        meta: 'DECISION · SCORING',
        swatch: '#e4dcf7',
      },
    ],
    connections: [
      {
        targetApp: 'workshop',
        relation: 'Synthesized from Huddle',
        description: 'Turn messy sticky-note clusters from Calque Huddle into a clean hierarchical Atlas map.',
      },
      {
        targetApp: 'plan',
        relation: 'Promoted to Plan',
        description: 'Convert approved Atlas branches into executable epics and milestones in Calque Plan.',
      },
      {
        targetApp: 'deck',
        relation: 'Narrated in Deck',
        description: 'Step executives branch-by-branch through your live strategy map inside Calque Deck.',
      },
    ],
  },

  deck: {
    id: 'deck',
    number: '08',
    name: 'Deck',
    fullName: 'Calque Deck',
    slug: 'deck',
    eyebrow: 'Calque Deck · Live Board Portals · Presenter Mode · Async Walkthroughs',
    headline: 'Present live diagrams and roadmaps—never stale screenshots.',
    subheadline:
      'Compose crisp 16:9 slides that embed live, zoomable Calque Trace, Schema, Plan, Frame, Flow, and Atlas boards—complete with presenter notes, laser pointer, and async walkthroughs.',
    heroSummary:
      'Stop screenshotting whiteboards five minutes before every review. Every slide stays connected to the live source board so you can pan, zoom, and answer questions on the spot.',
    metaStrip: [
      'Live zoomable board portals',
      'Speaker notes + timer + laser',
      'Async walkthroughs & polls',
    ],
    ctaLabel: 'Launch Calque Deck',
    workspaceLabel: 'Deck Presentations',
    blockBg: '#f3c9b6',
    blockClass: 'figma-block-navy',
    isInverse: true,
    previewTitle: 'Q3 Architecture & Roadmap Review · 6 Live Slides',
    previewSubtitle: 'Switch between Slide Editor, Grid Overview, and Full-Screen Presenter modes',
    navbarModes: [
      {
        id: 'edit',
        label: 'Edit',
        shortcut: '1',
        summary: 'Design clean editorial 16:9 slides with typography layouts and live embedded Calque board portals.',
        toolbarTools: ['New Slide', 'Live Board Portal', 'Metric Callout', '2-Col Split', 'Speaker Note'],
        inspectorLabel: 'Slide Layout · Theme · Live Board Binding',
      },
      {
        id: 'grid',
        label: 'Slide Grid',
        shortcut: '2',
        summary: 'Reorder narrative arcs across a bird’s-eye storyboard grid with section dividers and timing targets.',
        toolbarTools: ['Reorder Drag', 'Section Header', 'Duplicate Slide', 'Time Budget'],
        inspectorLabel: 'Total Duration · Live Portals Count · Readiness',
      },
      {
        id: 'present',
        label: 'Present',
        shortcut: '3',
        summary: 'Run full-screen reviews with laser pointer, presenter timer, speaker notes, and click-to-zoom boards.',
        toolbarTools: ['Laser Pointer', 'Zoom Live Portal', 'Speaker Notes', 'Live Poll', 'Slide Timer'],
        inspectorLabel: 'Current Slide · Elapsed Timer · Next Preview',
      },
    ],
    workflowSteps: [
      {
        step: '01',
        title: 'Pick Editorial Slide Layouts',
        detail: 'Start from crisp Title, Split Narrative, Architecture Portal, or Executive Summary slide frames.',
      },
      {
        step: '02',
        title: 'Embed Live Calque Portals',
        detail: 'Bind any slide to a live Schema topology, Plan roadmap, Frame prototype, or Atlas map—zero screenshots.',
      },
      {
        step: '03',
        title: 'Add Speaker Notes & Polls',
        detail: 'Draft concise talking points and inline audience alignment checks for live design or QBR reviews.',
      },
      {
        step: '04',
        title: 'Present Live or Share Async',
        detail: 'Walk stakeholders through in Presenter Mode or share a self-paced narrative link with spotlight steps.',
      },
    ],
    subFeatures: [
      {
        code: '01 · LIVE BOARD PORTALS',
        title: 'Interactive Calque boards inside every slide',
        description:
          'When leadership asks about a subsystem or milestone, click directly into the slide portal to pan and inspect live.',
        detailLine: 'Trace · Huddle · Schema · Plan · Frame · Flow · Atlas',
      },
      {
        code: '02 · PRESENTER COCKPIT',
        title: 'Speaker notes, pace timer & laser pointer',
        description:
          'Stay crisp on time with keyboard arrow navigation, unobtrusive laser highlights, and private speaker cues.',
        detailLine: 'Laser cursor · Slide timer · Next-slide preview',
      },
      {
        code: '03 · NARRATIVE STORYBOARD',
        title: 'Visual slide grid with section pacing',
        description:
          'Organize complex engineering RFCs or board decks into tight visual chapters without fighting slide templates.',
        detailLine: '16:9 ratio · Storyboard grid · PDF / JSON export',
      },
      {
        code: '04 · ASYNC WALKTHROUGH MODE',
        title: 'Self-paced stakeholder reviews that land clearly',
        description:
          'Pair guided camera focus frames with written takeaways and inline sign-off polls for distributed teams.',
        detailLine: 'Guided focus · Stakeholder polls · Share links',
      },
    ],
    templates: [
      {
        id: 'deck-qbr',
        title: 'Quarterly Business & Roadmap Review',
        subtitle: 'Executive narrative embedding live Plan timelines, launch metrics, and risk mitigations.',
        meta: 'EXECUTIVE · QBR',
        swatch: '#f3c9b6',
      },
      {
        id: 'deck-rfc',
        title: 'Engineering Architecture RFC Deck',
        subtitle: 'Problem framing, live Schema system diagram portal, trade-off matrix, and rollout plan.',
        meta: 'ENGINEERING · RFC',
        swatch: '#d8e6f8',
      },
      {
        id: 'deck-design-crit',
        title: 'Design Critique & Prototype Walkthrough',
        subtitle: 'User insight recap paired with clickable Frame screens and structured feedback prompts.',
        meta: 'DESIGN · CRITIQUE',
        swatch: '#e4dcf7',
      },
      {
        id: 'deck-pitch',
        title: 'Product Vision & Investor Narrative',
        subtitle: 'Minimalist monochrome editorial slides built for clarity, traction, and live product demos.',
        meta: 'STORYTELLING · PITCH',
        swatch: '#dceeb1',
      },
    ],
    connections: [
      {
        targetApp: 'architect',
        relation: 'Live Schema Portals',
        description: 'Embed zoomable cloud topologies and SQL ERDs without ever re-exporting PNGs.',
      },
      {
        targetApp: 'plan',
        relation: 'Live Plan Roadmaps',
        description: 'Keep QBR milestone dates and critical-path blockers automatically current.',
      },
      {
        targetApp: 'frame',
        relation: 'Live Frame Prototypes',
        description: 'Click through real UI screens mid-presentation to align stakeholders immediately.',
      },
    ],
  },
};

/**
 * Generates authentic, well-composed starter ExcalidrawElement[] boards when a user
 * creates or launches one of the 5 catalog apps (`plan`, `frame`, `flow`, `atlas`, `deck`)
 * so every app opens into a genuine, editable domain canvas right away.
 */
export function createCatalogStarterElements(
  app: CatalogAppId,
  templateId?: string
): ExcalidrawElement[] {
  const prefix = `${app}_${Date.now()}`;
  const mkId = (suffix: string) => `${prefix}_${suffix}`;

  if (app === 'plan') {
    const headerTitle =
      templateId === 'plan-sprint'
        ? 'Sprint 14 · WIP-Limited Kanban Board'
        : templateId === 'plan-pi'
        ? 'PI-3 Cross-Team Dependency Matrix'
        : 'Q3 Platform Launch · Dependency Roadmap';

    return [
      createExcalidrawElement({
        id: mkId('title'),
        type: 'text',
        x: 80,
        y: 52,
        width: 560,
        height: 36,
        text: headerTitle,
        fontSize: 24,
        fontFamily: 2,
        fontWeight: 'bold',
        textAlign: 'left',
        strokeColor: '#000000',
        backgroundColor: 'transparent',
        roughness: 0,
      }),
      createExcalidrawElement({
        id: mkId('lane1'),
        type: 'frame',
        x: 80,
        y: 110,
        width: 340,
        height: 360,
        text: '01 · Core Platform (WIP 2/3)',
        strokeColor: '#000000',
        backgroundColor: '#f7f7f5',
        fillStyle: 'solid',
        roughness: 0,
      }),
      createExcalidrawElement({
        id: mkId('lane2'),
        type: 'frame',
        x: 450,
        y: 110,
        width: 340,
        height: 360,
        text: '02 · Product Experience (WIP 2/3)',
        strokeColor: '#000000',
        backgroundColor: '#f7f7f5',
        fillStyle: 'solid',
        roughness: 0,
      }),
      createExcalidrawElement({
        id: mkId('lane3'),
        type: 'frame',
        x: 820,
        y: 110,
        width: 320,
        height: 360,
        text: '03 · Launch Readiness',
        strokeColor: '#000000',
        backgroundColor: '#f7f7f5',
        fillStyle: 'solid',
        roughness: 0,
      }),
      createExcalidrawElement({
        id: mkId('card1'),
        type: 'rectangle',
        x: 105,
        y: 165,
        width: 290,
        height: 92,
        text: 'Auth & RBAC v2 Migration\nOwner: Priya · 8 pts · Jul 14',
        backgroundColor: '#c8e6cd',
        fillStyle: 'solid',
        strokeColor: '#000000',
        roughness: 0,
      }),
      createExcalidrawElement({
        id: mkId('card2'),
        type: 'rectangle',
        x: 105,
        y: 290,
        width: 290,
        height: 92,
        text: 'Realtime Sync Worker Pool\nOwner: Dev · 13 pts · Jul 24',
        backgroundColor: '#f4ecd6',
        fillStyle: 'solid',
        strokeColor: '#000000',
        roughness: 0,
      }),
      createExcalidrawElement({
        id: mkId('card3'),
        type: 'rectangle',
        x: 475,
        y: 165,
        width: 290,
        height: 92,
        text: 'Unified 8-App Workspace Shell\nOwner: Maya · 8 pts · Jul 29',
        backgroundColor: '#dceeb1',
        fillStyle: 'solid',
        strokeColor: '#000000',
        roughness: 0,
      }),
      createExcalidrawElement({
        id: mkId('card4'),
        type: 'rectangle',
        x: 475,
        y: 290,
        width: 290,
        height: 92,
        text: 'Critical Blocker: Billing Webhook\nOwner: Alex · 5 pts · At Risk',
        backgroundColor: '#f3c9b6',
        fillStyle: 'solid',
        strokeColor: '#b91c1c',
        roughness: 0,
      }),
      createExcalidrawElement({
        id: mkId('milestone'),
        type: 'diamond',
        x: 910,
        y: 185,
        width: 140,
        height: 120,
        text: 'GA Launch\nAug 12',
        backgroundColor: '#e4dcf7',
        fillStyle: 'solid',
        strokeColor: '#000000',
        roughness: 0,
      }),
      createExcalidrawElement({
        id: mkId('dep1'),
        type: 'arrow',
        x: 395,
        y: 211,
        width: 80,
        height: 0,
        points: [
          { x: 0, y: 0 },
          { x: 80, y: 0 },
        ],
        strokeColor: '#000000',
        strokeWidth: 2,
        roughness: 0,
      }),
      createExcalidrawElement({
        id: mkId('dep2'),
        type: 'arrow',
        x: 765,
        y: 336,
        width: 145,
        height: -70,
        points: [
          { x: 0, y: 0 },
          { x: 75, y: 0 },
          { x: 145, y: -70 },
        ],
        strokeColor: '#b91c1c',
        strokeWidth: 2,
        roughness: 0,
        text: 'blocks',
      }),
    ];
  }

  if (app === 'frame') {
    return [
      createExcalidrawElement({
        id: mkId('title'),
        type: 'text',
        x: 80,
        y: 44,
        width: 540,
        height: 36,
        text: 'Calque Frame · Interactive Mobile & Web Prototype',
        fontSize: 22,
        fontFamily: 2,
        fontWeight: 'bold',
        textAlign: 'left',
        strokeColor: '#000000',
        backgroundColor: 'transparent',
        roughness: 0,
      }),
      createExcalidrawElement({
        id: mkId('screen1'),
        type: 'frame',
        x: 90,
        y: 100,
        width: 280,
        height: 460,
        text: '01 · Welcome Screen (390×844)',
        strokeColor: '#000000',
        backgroundColor: '#ffffff',
        fillStyle: 'solid',
        roughness: 0,
      }),
      createExcalidrawElement({
        id: mkId('s1_hero'),
        type: 'rectangle',
        x: 114,
        y: 152,
        width: 232,
        height: 140,
        text: 'Ship faster with\nCalque Suite',
        backgroundColor: '#e4dcf7',
        fillStyle: 'solid',
        strokeColor: '#000000',
        roughness: 0,
      }),
      createExcalidrawElement({
        id: mkId('s1_cta'),
        type: 'rectangle',
        x: 114,
        y: 468,
        width: 232,
        height: 52,
        text: 'Continue to Workspace →',
        backgroundColor: '#000000',
        textColor: '#ffffff',
        fillStyle: 'solid',
        strokeColor: '#000000',
        roughness: 0,
      }),
      createExcalidrawElement({
        id: mkId('screen2'),
        type: 'frame',
        x: 470,
        y: 100,
        width: 280,
        height: 460,
        text: '02 · Workspace Select (390×844)',
        strokeColor: '#000000',
        backgroundColor: '#ffffff',
        fillStyle: 'solid',
        roughness: 0,
      }),
      createExcalidrawElement({
        id: mkId('s2_item1'),
        type: 'rectangle',
        x: 494,
        y: 158,
        width: 232,
        height: 76,
        text: 'Design & Prototyping\n14 active files',
        backgroundColor: '#dceeb1',
        fillStyle: 'solid',
        strokeColor: '#000000',
        roughness: 0,
      }),
      createExcalidrawElement({
        id: mkId('s2_item2'),
        type: 'rectangle',
        x: 494,
        y: 252,
        width: 232,
        height: 76,
        text: 'Engineering Specs\n9 active blueprints',
        backgroundColor: '#d8e6f8',
        fillStyle: 'solid',
        strokeColor: '#000000',
        roughness: 0,
      }),
      createExcalidrawElement({
        id: mkId('s2_cta'),
        type: 'rectangle',
        x: 494,
        y: 468,
        width: 232,
        height: 52,
        text: 'Confirm Setup',
        backgroundColor: '#000000',
        textColor: '#ffffff',
        fillStyle: 'solid',
        strokeColor: '#000000',
        roughness: 0,
      }),
      createExcalidrawElement({
        id: mkId('noodle1'),
        type: 'arrow',
        x: 346,
        y: 494,
        width: 124,
        height: -260,
        points: [
          { x: 0, y: 0 },
          { x: 64, y: 0 },
          { x: 64, y: -260 },
          { x: 124, y: -260 },
        ],
        strokeColor: '#6D28D9',
        strokeWidth: 2,
        roughness: 0,
        text: 'onClick · Slide',
      }),
    ];
  }

  if (app === 'flow') {
    return [
      createExcalidrawElement({
        id: mkId('title'),
        type: 'text',
        x: 80,
        y: 42,
        width: 600,
        height: 36,
        text: 'Calque Flow · Order-to-Cash BPMN 2.0 Process',
        fontSize: 22,
        fontFamily: 2,
        fontWeight: 'bold',
        textAlign: 'left',
        strokeColor: '#000000',
        backgroundColor: 'transparent',
        roughness: 0,
      }),
      createExcalidrawElement({
        id: mkId('pool1'),
        type: 'frame',
        x: 80,
        y: 96,
        width: 960,
        height: 170,
        text: 'Swimlane 01 · Customer & Billing Intake',
        strokeColor: '#000000',
        backgroundColor: '#f7f7f5',
        fillStyle: 'solid',
        roughness: 0,
      }),
      createExcalidrawElement({
        id: mkId('pool2'),
        type: 'frame',
        x: 80,
        y: 282,
        width: 960,
        height: 170,
        text: 'Swimlane 02 · Risk Review & Fulfillment Ops',
        strokeColor: '#000000',
        backgroundColor: '#f7f7f5',
        fillStyle: 'solid',
        roughness: 0,
      }),
      createExcalidrawElement({
        id: mkId('start'),
        type: 'ellipse',
        x: 112,
        y: 152,
        width: 72,
        height: 72,
        text: 'Start',
        backgroundColor: '#c8e6cd',
        fillStyle: 'solid',
        strokeColor: '#000000',
        roughness: 0,
      }),
      createExcalidrawElement({
        id: mkId('task1'),
        type: 'rectangle',
        x: 230,
        y: 146,
        width: 185,
        height: 84,
        text: 'Validate Invoice\n2 min · Automated',
        backgroundColor: '#d8e6f8',
        fillStyle: 'solid',
        strokeColor: '#000000',
        roughness: 0,
      }),
      createExcalidrawElement({
        id: mkId('xor'),
        type: 'diamond',
        x: 470,
        y: 138,
        width: 120,
        height: 100,
        text: 'XOR\n>$10k?',
        backgroundColor: '#f4ecd6',
        fillStyle: 'solid',
        strokeColor: '#000000',
        roughness: 0,
      }),
      createExcalidrawElement({
        id: mkId('task2'),
        type: 'rectangle',
        x: 438,
        y: 332,
        width: 196,
        height: 84,
        text: 'Manual Risk Sign-off\n45 min · Bottleneck',
        backgroundColor: '#f3c9b6',
        fillStyle: 'solid',
        strokeColor: '#000000',
        roughness: 0,
      }),
      createExcalidrawElement({
        id: mkId('task3'),
        type: 'rectangle',
        x: 700,
        y: 332,
        width: 185,
        height: 84,
        text: 'Dispatch & Notify\n5 min · Automated',
        backgroundColor: '#dceeb1',
        fillStyle: 'solid',
        strokeColor: '#000000',
        roughness: 0,
      }),
      createExcalidrawElement({
        id: mkId('end'),
        type: 'ellipse',
        x: 932,
        y: 338,
        width: 72,
        height: 72,
        text: 'End',
        backgroundColor: '#000000',
        textColor: '#ffffff',
        fillStyle: 'solid',
        strokeColor: '#000000',
        roughness: 0,
      }),
      createExcalidrawElement({
        id: mkId('a1'),
        type: 'arrow',
        x: 184,
        y: 188,
        width: 46,
        height: 0,
        points: [
          { x: 0, y: 0 },
          { x: 46, y: 0 },
        ],
        strokeColor: '#000000',
        roughness: 0,
      }),
      createExcalidrawElement({
        id: mkId('a2'),
        type: 'arrow',
        x: 415,
        y: 188,
        width: 55,
        height: 0,
        points: [
          { x: 0, y: 0 },
          { x: 55, y: 0 },
        ],
        strokeColor: '#000000',
        roughness: 0,
      }),
      createExcalidrawElement({
        id: mkId('a3'),
        type: 'arrow',
        x: 530,
        y: 238,
        width: 0,
        height: 94,
        points: [
          { x: 0, y: 0 },
          { x: 0, y: 94 },
        ],
        strokeColor: '#000000',
        roughness: 0,
        text: 'Yes (20%)',
      }),
      createExcalidrawElement({
        id: mkId('a4'),
        type: 'arrow',
        x: 590,
        y: 188,
        width: 202,
        height: 144,
        points: [
          { x: 0, y: 0 },
          { x: 202, y: 0 },
          { x: 202, y: 144 },
        ],
        strokeColor: '#000000',
        roughness: 0,
        text: 'No (80%)',
      }),
      createExcalidrawElement({
        id: mkId('a5'),
        type: 'arrow',
        x: 634,
        y: 374,
        width: 66,
        height: 0,
        points: [
          { x: 0, y: 0 },
          { x: 66, y: 0 },
        ],
        strokeColor: '#000000',
        roughness: 0,
      }),
      createExcalidrawElement({
        id: mkId('a6'),
        type: 'arrow',
        x: 885,
        y: 374,
        width: 47,
        height: 0,
        points: [
          { x: 0, y: 0 },
          { x: 47, y: 0 },
        ],
        strokeColor: '#000000',
        roughness: 0,
      }),
    ];
  }

  if (app === 'atlas') {
    return [
      createExcalidrawElement({
        id: mkId('root'),
        type: 'rectangle',
        x: 420,
        y: 230,
        width: 220,
        height: 86,
        text: '2026 Product Strategy\nCalque Atlas',
        backgroundColor: '#000000',
        textColor: '#ffffff',
        fillStyle: 'solid',
        strokeColor: '#000000',
        roughness: 0,
      }),
      createExcalidrawElement({
        id: mkId('b1'),
        type: 'rectangle',
        x: 110,
        y: 110,
        width: 210,
        height: 76,
        text: '01 · Core Suite Depth\n8 specialized studios',
        backgroundColor: '#dceeb1',
        fillStyle: 'solid',
        strokeColor: '#000000',
        roughness: 0,
      }),
      createExcalidrawElement({
        id: mkId('b2'),
        type: 'rectangle',
        x: 110,
        y: 350,
        width: 210,
        height: 76,
        text: '02 · Trust & Governance\nOffline vault + RBAC',
        backgroundColor: '#f4ecd6',
        fillStyle: 'solid',
        strokeColor: '#000000',
        roughness: 0,
      }),
      createExcalidrawElement({
        id: mkId('b3'),
        type: 'rectangle',
        x: 740,
        y: 110,
        width: 220,
        height: 76,
        text: '03 · Cross-App Graph\nZero-copy live links',
        backgroundColor: '#e4dcf7',
        fillStyle: 'solid',
        strokeColor: '#000000',
        roughness: 0,
      }),
      createExcalidrawElement({
        id: mkId('b4'),
        type: 'rectangle',
        x: 740,
        y: 350,
        width: 220,
        height: 76,
        text: '04 · Decision Scoring\nWeighted impact matrix',
        backgroundColor: '#d8e6f8',
        fillStyle: 'solid',
        strokeColor: '#000000',
        roughness: 0,
      }),
      createExcalidrawElement({
        id: mkId('e1'),
        type: 'arrow',
        x: 420,
        y: 256,
        width: -100,
        height: -108,
        points: [
          { x: 0, y: 0 },
          { x: -100, y: -108 },
        ],
        strokeColor: '#000000',
        roughness: 0,
      }),
      createExcalidrawElement({
        id: mkId('e2'),
        type: 'arrow',
        x: 420,
        y: 290,
        width: -100,
        height: 98,
        points: [
          { x: 0, y: 0 },
          { x: -100, y: 98 },
        ],
        strokeColor: '#000000',
        roughness: 0,
      }),
      createExcalidrawElement({
        id: mkId('e3'),
        type: 'arrow',
        x: 640,
        y: 256,
        width: 100,
        height: -108,
        points: [
          { x: 0, y: 0 },
          { x: 100, y: -108 },
        ],
        strokeColor: '#000000',
        roughness: 0,
      }),
      createExcalidrawElement({
        id: mkId('e4'),
        type: 'arrow',
        x: 640,
        y: 290,
        width: 100,
        height: 98,
        points: [
          { x: 0, y: 0 },
          { x: 100, y: 98 },
        ],
        strokeColor: '#000000',
        roughness: 0,
      }),
    ];
  }

  // deck
  return [
    createExcalidrawElement({
      id: mkId('slide1'),
      type: 'frame',
      x: 80,
      y: 80,
      width: 560,
      height: 315,
      text: 'Slide 01 · Executive Title',
      strokeColor: '#000000',
      backgroundColor: '#ffffff',
      fillStyle: 'solid',
      roughness: 0,
    }),
    createExcalidrawElement({
      id: mkId('s1_head'),
      type: 'text',
      x: 116,
      y: 152,
      width: 480,
      height: 76,
      text: 'Q3 Architecture & Roadmap Review\nLive Board Deck · Calque Suite',
      fontSize: 24,
      fontFamily: 2,
      fontWeight: 'bold',
      textAlign: 'left',
      strokeColor: '#000000',
      backgroundColor: 'transparent',
      roughness: 0,
    }),
    createExcalidrawElement({
      id: mkId('s1_bar'),
      type: 'rectangle',
      x: 116,
      y: 268,
      width: 240,
      height: 54,
      text: '3 Live Board Portals Embedded',
      backgroundColor: '#f3c9b6',
      fillStyle: 'solid',
      strokeColor: '#000000',
      roughness: 0,
    }),
    createExcalidrawElement({
      id: mkId('slide2'),
      type: 'frame',
      x: 680,
      y: 80,
      width: 560,
      height: 315,
      text: 'Slide 02 · Live Schema & Plan Portal',
      strokeColor: '#000000',
      backgroundColor: '#f7f7f5',
      fillStyle: 'solid',
      roughness: 0,
    }),
    createExcalidrawElement({
      id: mkId('s2_portal'),
      type: 'rectangle',
      x: 716,
      y: 136,
      width: 310,
      height: 215,
      text: 'LIVE PORTAL · Payments VPC\nClick to pan & inspect during review',
      backgroundColor: '#d8e6f8',
      fillStyle: 'solid',
      strokeColor: '#000000',
      roughness: 0,
    }),
    createExcalidrawElement({
      id: mkId('s2_takeaway'),
      type: 'rectangle',
      x: 1044,
      y: 136,
      width: 164,
      height: 215,
      text: 'Key Takeaway\n\n• 99.98% SLA\n• Zero drift\n• GA Aug 12',
      backgroundColor: '#dceeb1',
      fillStyle: 'solid',
      strokeColor: '#000000',
      roughness: 0,
    }),
  ];
}
