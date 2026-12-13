import React, { useState } from 'react';
import { VelumTemplateId } from '../../data/seedWorkspace';
import { ActiveAppView } from '../MarketingChrome';
import { WorkspaceProductLens } from '../../utils/suiteRouting';
import {
  IconArrowRight,
  IconCheck,
  IconCode,
  IconFlowGraph,
  IconShield,
  IconSpark,
} from '../icons/VelumIcons';

interface ArchitectProductLandingProps {
  onNavigate: (view: ActiveAppView, options?: { workspaceLens?: WorkspaceProductLens }) => void;
  onLaunchArchitect: (mode?: 'default' | 'ai-diagram' | 'mermaid') => void;
  onLaunchArchitectTemplate: (template: VelumTemplateId, title: string) => void;
}

type ArchitectDemoTab = 'cloud' | 'mermaid' | 'erd';

const MERMAID_SNIPPET = `sequenceDiagram
  participant Client as Web App
  participant Edge as API Gateway
  participant Ledger as Ledger Service
  participant DB as PostgreSQL 16

  Client->>Edge: POST /v1/payouts (Idempotency-Key)
  Edge->>Ledger: Validate & reserve balance
  Ledger->>DB: INSERT ledger_entries (SERIALIZABLE)
  DB-->>Ledger: Committed tx_id
  Ledger-->>Client: 201 Created { status: "queued" }`;

const SQL_DDL_SNIPPET = `CREATE TABLE organizations (
  id UUID PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  plan_tier TEXT NOT NULL
);

CREATE TABLE ledger_accounts (
  id UUID PRIMARY KEY,
  org_id UUID REFERENCES organizations(id),
  currency CHAR(3) NOT NULL,
  balance_minor BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE payout_events (
  id UUID PRIMARY KEY,
  account_id UUID REFERENCES ledger_accounts(id),
  amount_minor BIGINT NOT NULL,
  state TEXT NOT NULL
);`;

const ARCHITECT_TEMPLATES: {
  id: VelumTemplateId;
  title: string;
  subtitle: string;
  meta: string;
}[] = [
  {
    id: 'architecture',
    title: 'Distributed Cloud Topology',
    subtitle: 'Edge gateway, regional VPC subnets, event queues, and primary/standby data stores.',
    meta: 'Cloud · Infrastructure',
  },
  {
    id: 'finance',
    title: 'FinTech Ledger Architecture',
    subtitle: 'Idempotent payment rail, compliance audit logs, and settlement workers.',
    meta: 'Finance · Compliance',
  },
  {
    id: 'clinical',
    title: 'Clinical Data Pipeline',
    subtitle: 'HIPAA-segmented intake, de-identification vault, and analytics lakehouse.',
    meta: 'Healthcare · Data',
  },
  {
    id: 'legal',
    title: 'Enterprise Governance Review',
    subtitle: 'Approval gates, system boundaries, and security architecture review checklist.',
    meta: 'Security · RFC',
  },
];

export function ArchitectProductLanding({
  onNavigate,
  onLaunchArchitect,
  onLaunchArchitectTemplate,
}: ArchitectProductLandingProps) {
  const [demoTab, setDemoTab] = useState<ArchitectDemoTab>('cloud');

  return (
    <main className="bg-[var(--velum-bg)] text-[var(--velum-ink)]">
      {/* ---------------------------------------------------------------------
       * 1. HERO (Eraser-inspired razor-sharp technical architecture hero)
       * --------------------------------------------------------------------- */}
      <section className="bg-white dark:bg-[#0e1014] border-b border-[var(--velum-border)] pt-14 pb-16 lg:pt-20 lg:pb-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
          <div className="max-w-3xl mx-auto text-center space-y-5">
            <p className="text-[13px] font-medium text-[#1d4ed8] dark:text-[#60a5fa]">
              Velum Architect · Technical Diagramming &amp; Diagram-as-Code
            </p>
            <h1 className="font-display font-bold tracking-[-0.035em] text-[var(--velum-ink)] text-[clamp(2.4rem,4.5vw,3.95rem)] leading-[1.06]">
              Technical diagrams grounded in code and architecture.
            </h1>
            <p className="text-[16px] leading-[1.6] text-[var(--velum-ink-secondary)] max-w-2xl mx-auto">
              Architecture models, cloud maps, Mermaid flows, and SQL ERDs—built on a precision snap-to-port blueprint canvas with AI engineering reviews.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                data-testid="architect-hero-start-btn"
                onClick={() => onLaunchArchitect('default')}
                className="h-11 px-6 rounded-[10px] bg-[#111827] hover:bg-[#1f2937] dark:bg-[#2563eb] dark:hover:bg-[#1d4ed8] text-white text-[14px] font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <span>Open Architect Studio</span>
                <IconArrowRight size={15} />
              </button>
              <button
                type="button"
                data-testid="architect-hero-mermaid-btn"
                onClick={() => onLaunchArchitect('mermaid')}
                className="h-11 px-5 rounded-[10px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[14px] font-semibold text-[var(--velum-ink)] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                Open Mermaid &amp; SQL Studio
              </button>
            </div>
          </div>

          {/* LIVE INTERACTIVE DIAGRAM-AS-CODE STAGE */}
          <div
            id="architect-playground"
            data-testid="architect-interactive-stage"
            className="rounded-[18px] border border-[var(--velum-border)] bg-[var(--velum-surface)] shadow-[var(--velum-shadow-lg)] overflow-hidden scroll-mt-20"
          >
            <div className="px-5 py-3 border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 flex flex-wrap items-center justify-between gap-3">
              <div
                role="tablist"
                aria-label="Architect Diagram Modes"
                className="inline-flex items-center gap-1 p-1 rounded-[9px] bg-[var(--velum-surface)] border border-[var(--velum-border)]"
              >
                {(
                  [
                    { id: 'cloud', label: 'Cloud VPC Topology' },
                    { id: 'mermaid', label: 'Mermaid Sequence' },
                    { id: 'erd', label: 'SQL DDL Schema ERD' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={demoTab === tab.id}
                    data-testid={`architect-demo-tab-${tab.id}`}
                    onClick={() => setDemoTab(tab.id)}
                    className={`h-8 px-3.5 rounded-[7px] text-[12.5px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      demoTab === tab.id
                        ? 'bg-[#111827] dark:bg-[#2563eb] text-white'
                        : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                data-testid="architect-stage-open-btn"
                onClick={() => onLaunchArchitect(demoTab === 'cloud' ? 'default' : 'mermaid')}
                className="text-[12.5px] font-semibold text-[#1d4ed8] dark:text-[#60a5fa] hover:underline inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <span>Edit in Velum Architect</span>
                <IconArrowRight size={13} />
              </button>
            </div>

            {demoTab === 'cloud' && (
              <div
                data-testid="architect-demo-cloud"
                className="velum-paper-blueprint p-6 sm:p-8 space-y-5"
              >
                {/* Edge Row */}
                <div className="rounded-[12px] border border-dashed border-[var(--velum-border-strong)] bg-[var(--velum-surface)]/80 p-4">
                  <div className="text-[11px] font-mono-tabular font-semibold text-[var(--velum-ink-muted)] mb-3">
                    Cloud Edge · Global Ingress
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {[
                      { name: 'Edge CDN', sub: 'TLS 1.3 · Anycast' },
                      { name: 'WAF Firewall', sub: 'Rate limit & OWASP' },
                      { name: 'Global DNS', sub: 'Health-checked failover' },
                    ].map((node) => (
                      <div
                        key={node.name}
                        className="rounded-[9px] border border-[var(--velum-border)] bg-[var(--velum-surface)] px-3.5 py-2.5"
                      >
                        <div className="text-[13px] font-semibold text-[var(--velum-ink)]">
                          {node.name}
                        </div>
                        <div className="text-[11.5px] font-mono-tabular text-[var(--velum-ink-muted)]">
                          {node.sub}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Regional VPC Split */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-8 rounded-[12px] border border-dashed border-[#0d9488]/60 bg-[#0d9488]/5 p-4 space-y-3">
                    <div className="flex items-center justify-between text-[11.5px] font-mono-tabular">
                      <span className="font-semibold text-[#0f766e] dark:text-[#5eead4]">
                        us-east-1 · Primary Production VPC
                      </span>
                      <span className="text-[var(--velum-ink-muted)]">10.20.0.0/16</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {[
                        { subnet: '10.20.1.0/24', title: 'Auth & Identity', desc: 'OIDC + JWT signing' },
                        { subnet: '10.20.2.0/24', title: 'Payments Core', desc: 'Idempotent API + SQS' },
                        { subnet: '10.20.3.0/24', title: 'Ledger Workers', desc: 'Async settlement jobs' },
                      ].map((svc) => (
                        <div
                          key={svc.title}
                          className="rounded-[9px] border border-[#1d4ed8]/35 bg-[var(--velum-surface)] p-3"
                        >
                          <div className="text-[10.5px] font-mono-tabular text-[#1d4ed8] dark:text-[#60a5fa]">
                            {svc.subnet}
                          </div>
                          <div className="text-[13px] font-semibold text-[var(--velum-ink)] mt-0.5">
                            {svc.title}
                          </div>
                          <div className="text-[11.5px] text-[var(--velum-ink-secondary)] mt-1">
                            {svc.desc}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="lg:col-span-4 rounded-[12px] border border-dashed border-[#1d4ed8]/50 bg-[#1d4ed8]/5 p-4 flex flex-col justify-between gap-3">
                    <div className="text-[11.5px] font-mono-tabular font-semibold text-[#1d4ed8] dark:text-[#60a5fa]">
                      us-west-2 · Warm Standby
                    </div>
                    <div className="rounded-[9px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-3 space-y-1">
                      <div className="text-[13px] font-semibold text-[var(--velum-ink)]">
                        PostgreSQL 16 Replica
                      </div>
                      <div className="text-[11.5px] text-[var(--velum-ink-secondary)]">
                        Private subnet only · Cross-region WAL replication · RPO &lt; 5s
                      </div>
                    </div>
                    <div className="text-[11.5px] font-mono-tabular text-[var(--velum-ink-muted)]">
                      Automated failover verified
                    </div>
                  </div>
                </div>
              </div>
            )}

            {demoTab === 'mermaid' && (
              <div
                data-testid="architect-demo-mermaid"
                className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[var(--velum-border)]"
              >
                <div className="lg:col-span-5 bg-[#0f172a] text-[#e2e8f0] p-5 flex flex-col justify-between gap-4">
                  <div className="flex items-center justify-between text-[11.5px] font-mono-tabular text-[#94a3b8]">
                    <span>payout-flow.mmd</span>
                    <span>Mermaid Sequence</span>
                  </div>
                  <pre className="text-[12px] font-mono-tabular leading-relaxed overflow-x-auto">
                    {MERMAID_SNIPPET}
                  </pre>
                </div>
                <div className="lg:col-span-7 velum-paper-blueprint p-6 flex flex-col justify-center gap-4">
                  <div className="grid grid-cols-4 gap-3 text-center">
                    {['Web App', 'API Gateway', 'Ledger Service', 'PostgreSQL 16'].map((actor) => (
                      <div
                        key={actor}
                        className="rounded-[8px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] py-2 px-2 text-[12px] font-semibold text-[var(--velum-ink)]"
                      >
                        {actor}
                      </div>
                    ))}
                  </div>
                  <div className="space-y-3 pt-2 font-mono-tabular text-[11.5px]">
                    <div className="flex items-center gap-3 text-[var(--velum-ink)]">
                      <span className="w-1/4 text-right text-[var(--velum-ink-muted)]">1.</span>
                      <span className="flex-1 border-b border-[#1d4ed8] pb-1 text-[#1d4ed8] dark:text-[#60a5fa]">
                        POST /v1/payouts (Idempotency-Key) →
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-[var(--velum-ink)]">
                      <span className="w-1/3 text-right text-[var(--velum-ink-muted)]">2.</span>
                      <span className="flex-1 border-b border-[var(--velum-ink-secondary)] pb-1">
                        Validate &amp; reserve balance →
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-[var(--velum-ink)]">
                      <span className="w-1/2 text-right text-[var(--velum-ink-muted)]">3.</span>
                      <span className="flex-1 border-b border-[#059669] pb-1 text-[#059669] dark:text-[#34d399]">
                        INSERT ledger_entries (SERIALIZABLE) →
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-[var(--velum-ink)]">
                      <span className="w-1/4 text-right text-[var(--velum-ink-muted)]">4.</span>
                      <span className="flex-1 border-b border-dashed border-[var(--velum-border-strong)] pb-1 text-[var(--velum-ink-secondary)]">
                        ← 201 Created {'{ status: "queued" }'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {demoTab === 'erd' && (
              <div
                data-testid="architect-demo-erd"
                className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[var(--velum-border)]"
              >
                <div className="lg:col-span-5 bg-[#0f172a] text-[#e2e8f0] p-5 flex flex-col justify-between gap-4">
                  <div className="flex items-center justify-between text-[11.5px] font-mono-tabular text-[#94a3b8]">
                    <span>ledger_schema.sql</span>
                    <span>PostgreSQL DDL</span>
                  </div>
                  <pre className="text-[11.5px] font-mono-tabular leading-relaxed overflow-x-auto">
                    {SQL_DDL_SNIPPET}
                  </pre>
                </div>
                <div className="lg:col-span-7 velum-paper-blueprint p-6 grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
                  {[
                    {
                      table: 'organizations',
                      cols: [
                        ['PK id', 'UUID'],
                        ['slug', 'TEXT'],
                        ['plan_tier', 'TEXT'],
                      ],
                    },
                    {
                      table: 'ledger_accounts',
                      cols: [
                        ['PK id', 'UUID'],
                        ['FK org_id', 'UUID'],
                        ['currency', 'CHAR(3)'],
                        ['balance_minor', 'BIGINT'],
                      ],
                    },
                    {
                      table: 'payout_events',
                      cols: [
                        ['PK id', 'UUID'],
                        ['FK account_id', 'UUID'],
                        ['amount_minor', 'BIGINT'],
                        ['state', 'TEXT'],
                      ],
                    },
                  ].map((entity) => (
                    <div
                      key={entity.table}
                      className="rounded-[10px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] overflow-hidden"
                    >
                      <div className="px-3 py-2 bg-[#1d4ed8]/10 border-b border-[var(--velum-border)] font-mono-tabular text-[12px] font-semibold text-[#1d4ed8] dark:text-[#60a5fa]">
                        {entity.table}
                      </div>
                      <div className="p-3 space-y-1.5 font-mono-tabular text-[11px]">
                        {entity.cols.map(([col, type]) => (
                          <div key={col} className="flex items-center justify-between gap-2">
                            <span className="text-[var(--velum-ink)]">{col}</span>
                            <span className="text-[var(--velum-ink-muted)]">{type}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------------
       * 2. DEEP ENGINEERING CAPABILITIES
       * --------------------------------------------------------------------- */}
      <section id="architect-features" className="max-w-7xl mx-auto px-4 sm:px-6 py-20 space-y-10 scroll-mt-20">
        <div className="max-w-2xl space-y-2.5">
          <p className="text-[13px] font-medium text-[#1d4ed8] dark:text-[#60a5fa]">
            Precision without friction
          </p>
          <h2 className="font-display font-bold text-[clamp(1.7rem,2.7vw,2.5rem)] leading-[1.12] tracking-[-0.025em] text-[var(--velum-ink)]">
            Engineered for systems architects and staff engineers.
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-[16px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-7 space-y-4">
            <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[#1d4ed8] dark:text-[#60a5fa]">
              <IconCode size={15} />
              <span>01. Bi-Directional Diagram-as-Code</span>
            </div>
            <h3 className="font-display text-[21px] font-bold text-[var(--velum-ink)]">
              Paste Mermaid syntax or SQL DDL and edit directly on a live vector blueprint.
            </h3>
            <p className="text-[14.5px] leading-relaxed text-[var(--velum-ink-secondary)]">
              Stop redrawing database tables and sequence flows by hand. Parse SQL schemas and Mermaid definitions into editable nodes with preserved bindings, orthogonal connectors, and clean exports.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-[13.5px] text-[var(--velum-ink)]">
              <div className="flex items-center gap-2">
                <IconCheck size={14} className="text-[#1d4ed8] dark:text-[#60a5fa] shrink-0" />
                <span>Mermaid flowcharts &amp; sequence diagrams</span>
              </div>
              <div className="flex items-center gap-2">
                <IconCheck size={14} className="text-[#1d4ed8] dark:text-[#60a5fa] shrink-0" />
                <span>PostgreSQL / MySQL DDL → visual ERD</span>
              </div>
              <div className="flex items-center gap-2">
                <IconCheck size={14} className="text-[#1d4ed8] dark:text-[#60a5fa] shrink-0" />
                <span>Snap-to-port orthogonal connector routing</span>
              </div>
              <div className="flex items-center gap-2">
                <IconCheck size={14} className="text-[#1d4ed8] dark:text-[#60a5fa] shrink-0" />
                <span>Curated AWS, GCP, Kubernetes &amp; C4 packs</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col gap-6">
            <div className="rounded-[16px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-6 space-y-2.5 flex-1">
              <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[#1d4ed8] dark:text-[#60a5fa]">
                <IconSpark size={14} />
                <span>02. AI Architecture Copilot</span>
              </div>
              <h3 className="font-display text-[18px] font-bold text-[var(--velum-ink)]">
                Draft topologies from plain specs and catch single points of failure.
              </h3>
              <p className="text-[14px] text-[var(--velum-ink-secondary)] leading-relaxed">
                Generate multi-tier system diagrams from natural language and run structured review checks directly inside Architect Studio.
              </p>
            </div>

            <div className="rounded-[16px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-6 space-y-2.5 flex-1">
              <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[#1d4ed8] dark:text-[#60a5fa]">
                <IconShield size={14} />
                <span>03. Versioned Blueprints &amp; Reviews</span>
              </div>
              <h3 className="font-display text-[18px] font-bold text-[var(--velum-ink)]">
                Snapshot milestones and share read-only review links cleanly.
              </h3>
              <p className="text-[14px] text-[var(--velum-ink-secondary)] leading-relaxed">
                Save named cloud checkpoints, export crisp SVG/PNG specs for RFCs, and store every blueprint in your unified Velum Workspace.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------------
       * 3. ARCHITECT BLUEPRINT TEMPLATES
       * --------------------------------------------------------------------- */}
      <section
        id="architect-templates"
        className="border-t border-[var(--velum-border)] bg-[var(--velum-surface)] py-20 scroll-mt-20"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2 max-w-xl">
              <p className="text-[13px] font-medium text-[#1d4ed8] dark:text-[#60a5fa]">
                Engineering blueprints
              </p>
              <h2 className="font-display font-bold text-[clamp(1.65rem,2.5vw,2.3rem)] tracking-[-0.024em] text-[var(--velum-ink)]">
                Start from a production architecture template.
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('workspace', { workspaceLens: 'architect' })}
              className="text-[13.5px] font-semibold text-[#1d4ed8] dark:text-[#60a5fa] hover:underline inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>Browse all Architect blueprints</span>
              <IconArrowRight size={14} />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {ARCHITECT_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                data-testid={`architect-template-card-${tpl.id}`}
                onClick={() => onLaunchArchitectTemplate(tpl.id, tpl.title)}
                className="text-left rounded-[14px] border border-[var(--velum-border)] bg-[var(--velum-bg)] hover:border-[#1d4ed8]/60 p-5 flex flex-col justify-between gap-5 transition-colors cursor-pointer group"
              >
                <div className="space-y-2">
                  <div className="text-[12px] text-[var(--velum-ink-muted)]">{tpl.meta}</div>
                  <div className="font-display text-[16.5px] font-bold text-[var(--velum-ink)] group-hover:text-[#1d4ed8] dark:group-hover:text-[#60a5fa] transition-colors">
                    {tpl.title}
                  </div>
                  <p className="text-[13.5px] leading-relaxed text-[var(--velum-ink-secondary)]">
                    {tpl.subtitle}
                  </p>
                </div>
                <div className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#1d4ed8] dark:text-[#60a5fa]">
                  <IconFlowGraph size={13} />
                  <span>Open in Architect</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
