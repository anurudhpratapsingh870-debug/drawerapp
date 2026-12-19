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
  VelumStudioEmblem,
} from '../icons/VelumIcons';
import { RealAppIcon } from '../icons/TrustEcosystemIcons';
import { EditorialShowcaseMedia } from '../illustrations/EditorialShowcaseMedia';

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
  swatch: string;
}[] = [
  {
    id: 'architecture',
    title: 'Distributed Cloud Topology',
    subtitle: 'Edge gateway, regional VPC subnets, event queues, and primary/standby data stores.',
    meta: 'CLOUD · INFRASTRUCTURE',
    swatch: '#f3c9b6',
  },
  {
    id: 'finance',
    title: 'FinTech Ledger Architecture',
    subtitle: 'Idempotent payment rail, compliance audit logs, and settlement workers.',
    meta: 'FINANCE · COMPLIANCE',
    swatch: '#dceeb1',
  },
  {
    id: 'clinical',
    title: 'Clinical Data Pipeline',
    subtitle: 'HIPAA-segmented intake, de-identification vault, and analytics lakehouse.',
    meta: 'HEALTHCARE · DATA',
    swatch: '#c8e6cd',
  },
  {
    id: 'legal',
    title: 'Enterprise Governance Review',
    subtitle: 'Approval gates, system boundaries, and security architecture review checklist.',
    meta: 'SECURITY · RFC',
    swatch: '#f4ecd6',
  },
];

export function ArchitectProductLanding({
  onNavigate,
  onLaunchArchitect,
  onLaunchArchitectTemplate,
}: ArchitectProductLandingProps) {
  const [demoTab, setDemoTab] = useState<ArchitectDemoTab>('cloud');

  return (
    <main className="bg-[#ffffff] dark:bg-[#0a0a0b] text-[#000000] dark:text-[#ffffff]">
      {/* ---------------------------------------------------------------------
       * 1. HERO (Monochrome Editorial White Canvas + Diagram-as-Code Stage)
       * --------------------------------------------------------------------- */}
      <section className="pt-14 pb-20 lg:pt-20 lg:pb-24">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12 space-y-14">
          <div className="max-w-4xl space-y-6">
            <div className="inline-flex items-center gap-2.5">
              <VelumStudioEmblem app="architect" size={24} />
              <p className="figma-eyebrow">
                Calque Schema · Technical Diagramming &amp; Diagram-as-Code
              </p>
            </div>
            <h1 className="figma-display-xl text-[#000000] dark:text-[#ffffff]">
              Technical diagrams grounded in code and architecture.
            </h1>
            <p className="text-[18px] sm:text-[20px] font-light leading-[1.4] tracking-[-0.14px] text-[#000000] dark:text-[#ffffff] max-w-2xl">
              Architecture models, cloud maps, Mermaid flows, and SQL ERDs—built on a precision snap-to-port blueprint canvas with AI engineering reviews.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                data-testid="architect-hero-start-btn"
                onClick={() => onLaunchArchitect('default')}
                className="figma-btn figma-btn-primary figma-cta-responsive"
              >
                <span>Open Schema Studio</span>
                <IconArrowRight size={16} />
              </button>
              <button
                type="button"
                data-testid="architect-hero-mermaid-btn"
                onClick={() => onLaunchArchitect('mermaid')}
                className="figma-btn figma-btn-secondary figma-cta-responsive"
              >
                Open Mermaid &amp; SQL Studio
              </button>
            </div>

            <div
              data-testid="architect-real-app-strip"
              className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-3 border-t border-[#e6e6e6] dark:border-[#2a2a2e] text-[12px] font-mono uppercase tracking-[0.06em] text-[#525d6d] dark:text-[#a1a1aa]"
            >
              <span>Diagram-as-code for</span>
              <span className="inline-flex items-center gap-1.5 text-[#000000] dark:text-[#ffffff] font-medium">
                <RealAppIcon app="github" size={14} />
                GitHub
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#000000] dark:text-[#ffffff] font-medium">
                <RealAppIcon app="postgres" size={14} />
                PostgreSQL
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#000000] dark:text-[#ffffff] font-medium">
                <RealAppIcon app="kubernetes" size={14} />
                Kubernetes
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#000000] dark:text-[#ffffff] font-medium">
                <RealAppIcon app="aws" size={14} />
                AWS
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#000000] dark:text-[#ffffff] font-medium">
                <RealAppIcon app="vscode" size={14} />
                VS Code
              </span>
            </div>
          </div>

          {/* LIVE INTERACTIVE DIAGRAM-AS-CODE STAGE */}
          <div
            id="architect-playground"
            data-testid="architect-interactive-stage"
            className="rounded-[12px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] overflow-hidden scroll-mt-20"
          >
            <div className="px-6 py-4 border-b border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] flex flex-wrap items-center justify-between gap-3">
              <div
                role="tablist"
                aria-label="Architect Diagram Modes"
                className="inline-flex items-center gap-1.5 flex-wrap"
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
                    className={`min-h-[34px] px-3.5 rounded-[6px] text-[13.5px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      demoTab === tab.id
                        ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                        : 'bg-[#ffffff] dark:bg-[#141416] text-[#000000] dark:text-[#ffffff] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f1f1f1] dark:hover:bg-[#26262b]'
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
                className="text-[14px] font-medium text-[#000000] dark:text-[#ffffff] hover:opacity-70 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-opacity"
              >
                <span>Edit in Calque Schema</span>
                <IconArrowRight size={14} />
              </button>
            </div>

            {demoTab === 'cloud' && (
              <div
                data-testid="architect-demo-cloud"
                className="p-6 sm:p-8 space-y-5 bg-[#ffffff] dark:bg-[#141416]"
              >
                {/* Edge Row */}
                <div className="rounded-[16px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] p-5">
                  <div className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#525d6d] dark:text-[#a1a1aa] mb-3">
                    Cloud Edge · Global Ingress
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    {[
                      { name: 'Edge CDN', sub: 'TLS 1.3 · Anycast' },
                      { name: 'WAF Firewall', sub: 'Rate limit & OWASP' },
                      { name: 'Global DNS', sub: 'Health-checked failover' },
                    ].map((node) => (
                      <div
                        key={node.name}
                        className="rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] px-4 py-3"
                      >
                        <div className="text-[14px] font-semibold">
                          {node.name}
                        </div>
                        <div className="font-mono text-[11px] text-[#525d6d] dark:text-[#a1a1aa] mt-0.5">
                          {node.sub}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Regional VPC Split */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-8 rounded-[16px] bg-[#c8e6cd] dark:bg-emerald-950/40 dark:border dark:border-emerald-800/40 text-[#000000] dark:text-[#f4f4f5] p-5 space-y-3.5">
                    <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.06em]">
                      <span className="font-medium">us-east-1 · Primary Production VPC</span>
                      <span className="opacity-75">10.20.0.0/16</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {[
                        { subnet: '10.20.1.0/24', title: 'Auth & Identity', desc: 'OIDC + JWT signing' },
                        { subnet: '10.20.2.0/24', title: 'Payments Core', desc: 'Idempotent API + SQS' },
                        { subnet: '10.20.3.0/24', title: 'Ledger Workers', desc: 'Async settlement jobs' },
                      ].map((svc) => (
                        <div
                          key={svc.title}
                          className="rounded-[8px] bg-[#ffffff] dark:bg-[#141416] text-[#000000] dark:text-[#f4f4f5] border border-[#e6e6e6] dark:border-[#2a2a2e] p-3.5"
                        >
                          <div className="font-mono text-[11px] text-[#525d6d] dark:text-[#a1a1aa]">
                            {svc.subnet}
                          </div>
                          <div className="text-[14px] font-semibold mt-1">
                            {svc.title}
                          </div>
                          <div className="text-[12.5px] font-light mt-1">
                            {svc.desc}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="lg:col-span-4 rounded-[16px] bg-[#f4ecd6] dark:bg-amber-950/35 dark:border dark:border-amber-800/40 text-[#000000] dark:text-[#f4f4f5] p-5 flex flex-col justify-between gap-3">
                    <div className="font-mono text-[11px] uppercase tracking-[0.06em] font-medium">
                      us-west-2 · Warm Standby
                    </div>
                    <div className="rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] text-[#000000] dark:text-[#f4f4f5] p-3.5 space-y-1">
                      <div className="text-[14px] font-semibold">
                        PostgreSQL 16 Replica
                      </div>
                      <div className="text-[12.5px] font-light">
                        Private subnet only · Cross-region WAL replication · RPO &lt; 5s
                      </div>
                    </div>
                    <div className="font-mono text-[11px] uppercase tracking-[0.05em] opacity-75">
                      Automated failover verified
                    </div>
                  </div>
                </div>
              </div>
            )}

            {demoTab === 'mermaid' && (
              <div
                data-testid="architect-demo-mermaid"
                className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#e6e6e6] dark:divide-[#2a2a2e]"
              >
                <div className="lg:col-span-5 bg-[#1f1d3d] text-[#ffffff] p-6 flex flex-col justify-between gap-4">
                  <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.06em] text-white/70">
                    <span>payout-flow.mmd</span>
                    <span>Mermaid Sequence</span>
                  </div>
                  <pre className="text-[12px] font-mono leading-relaxed overflow-x-auto">
                    {MERMAID_SNIPPET}
                  </pre>
                </div>
                <div className="lg:col-span-7 bg-[#ffffff] dark:bg-[#141416] p-6 flex flex-col justify-center gap-5">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                    {['Web App', 'API Gateway', 'Ledger Service', 'PostgreSQL 16'].map((actor) => (
                      <div
                        key={actor}
                        className="rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] py-2.5 px-2 text-[12.5px] font-semibold"
                      >
                        {actor}
                      </div>
                    ))}
                  </div>
                  <div className="space-y-3 pt-2 font-mono text-[12px]">
                    <div className="flex items-center gap-3">
                      <span className="w-1/4 text-right opacity-65">1.</span>
                      <span className="flex-1 border-b border-[#000000] dark:border-[#ffffff] pb-1 font-medium">
                        POST /v1/payouts (Idempotency-Key) →
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="w-1/3 text-right opacity-65">2.</span>
                      <span className="flex-1 border-b border-[#e6e6e6] dark:border-[#2a2a2e] pb-1">
                        Validate &amp; reserve balance →
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="w-1/2 text-right opacity-65">3.</span>
                      <span className="flex-1 border-b border-[#1ea64a] pb-1 text-[#1ea64a]">
                        INSERT ledger_entries (SERIALIZABLE) →
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="w-1/4 text-right opacity-65">4.</span>
                      <span className="flex-1 border-b border-dashed border-[#e6e6e6] dark:border-[#2a2a2e] pb-1 opacity-75">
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
                className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#e6e6e6] dark:divide-[#2a2a2e]"
              >
                <div className="lg:col-span-5 bg-[#1f1d3d] text-[#ffffff] p-6 flex flex-col justify-between gap-4">
                  <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.06em] text-white/70">
                    <span>ledger_schema.sql</span>
                    <span>PostgreSQL DDL</span>
                  </div>
                  <pre className="text-[11.5px] font-mono leading-relaxed overflow-x-auto">
                    {SQL_DDL_SNIPPET}
                  </pre>
                </div>
                <div className="lg:col-span-7 bg-[#ffffff] dark:bg-[#141416] p-6 grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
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
                      className="rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#1b1b1f] overflow-hidden"
                    >
                      <div className="px-3.5 py-2.5 bg-[#f7f7f5] dark:bg-[#26262b] border-b border-[#e6e6e6] dark:border-[#2a2a2e] font-mono text-[12px] font-semibold">
                        {entity.table}
                      </div>
                      <div className="p-3.5 space-y-2 font-mono text-[11.5px]">
                        {entity.cols.map(([col, type]) => (
                          <div key={col} className="flex items-center justify-between gap-2">
                            <span>{col}</span>
                            <span className="opacity-65">{type}</span>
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
       * 2. DEEP ENGINEERING CAPABILITIES — Deep Navy & Coral Color Blocks
       * --------------------------------------------------------------------- */}
      <section id="architect-features" className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12 pb-20 lg:pb-24 space-y-20 scroll-mt-20">
        {/* Deep Navy Color Block (only dark surface above footer) */}
        <div className="figma-color-block figma-color-block-bleed figma-block-navy grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-4">
            <div className="flex items-center gap-2 font-mono text-[12px] uppercase tracking-[0.60px] text-white/75">
              <IconCode size={15} />
              <span>01 — Bi-Directional Diagram-as-Code</span>
            </div>
            <h2 className="font-sans font-semibold text-[clamp(1.75rem,3vw,2.5rem)] leading-[1.12] tracking-[-0.025em] text-[#ffffff]">
              Paste Mermaid syntax or SQL DDL and edit directly on a live vector blueprint.
            </h2>
            <p className="text-[17px] font-light leading-[1.45] tracking-[-0.14px] text-white/90">
              Stop redrawing database tables and sequence flows by hand. Parse SQL schemas and Mermaid definitions into editable nodes with preserved bindings, orthogonal connectors, and clean exports.
            </p>
          </div>

          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              'Mermaid flowcharts & sequence diagrams',
              'PostgreSQL / MySQL DDL → visual ERD',
              'Snap-to-port orthogonal connector routing',
              'Curated AWS, GCP, Kubernetes & C4 packs',
            ].map((item) => (
              <div
                key={item}
                className="rounded-[16px] bg-white/10 border border-white/15 p-5 flex items-start gap-3 text-[#ffffff]"
              >
                <IconCheck size={16} className="shrink-0 mt-0.5 text-[#dceeb1]" />
                <span className="text-[15px] font-light leading-[1.45]">{item}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Coral Color Block: Editorial Architect Showcase + AI Copilot & Reviews */}
        <div className="figma-color-block figma-color-block-bleed figma-block-coral grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6">
            <EditorialShowcaseMedia variant="architect" />
          </div>

          <div className="lg:col-span-6 space-y-5">
            <div className="rounded-[12px] bg-[#ffffff] dark:bg-[#141416] text-[#000000] dark:text-[#f4f4f5] dark:border dark:border-[#2a2a2e] p-6 sm:p-7 space-y-3.5">
              <div className="flex items-center gap-2 font-mono text-[12px] uppercase tracking-[0.60px] opacity-75">
                <IconSpark size={14} />
                <span>02 — AI Architecture Copilot</span>
              </div>
              <h3 className="font-sans text-[22px] sm:text-[24px] font-semibold leading-[1.28] tracking-[-0.02em]">
                Draft topologies from plain specs and catch single points of failure.
              </h3>
              <p className="text-[15.5px] font-light leading-[1.45]">
                Generate multi-tier system diagrams from natural language and run structured review checks directly inside Architect Studio.
              </p>
            </div>

            <div className="rounded-[12px] bg-[#ffffff] dark:bg-[#141416] text-[#000000] dark:text-[#f4f4f5] dark:border dark:border-[#2a2a2e] p-6 sm:p-7 space-y-3.5">
              <div className="flex items-center gap-2 font-mono text-[12px] uppercase tracking-[0.60px] opacity-75">
                <IconShield size={14} />
                <span>03 — Versioned Blueprints &amp; Reviews</span>
              </div>
              <h3 className="font-sans text-[22px] sm:text-[24px] font-semibold leading-[1.28] tracking-[-0.02em]">
                Snapshot milestones and share read-only review links cleanly.
              </h3>
              <p className="text-[15.5px] font-light leading-[1.45]">
                Save named cloud checkpoints, export crisp SVG/PNG specs for RFCs, and store every blueprint in your unified Calque Workspace.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------------
       * 3. ARCHITECT BLUEPRINT TEMPLATES (White Canvas + #f7f7f5 Cards)
       * --------------------------------------------------------------------- */}
      <section
        id="architect-templates"
        className="border-t border-[#e6e6e6] dark:border-[#2a2a2e] py-20 lg:py-24 scroll-mt-20"
      >
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12 space-y-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-3 max-w-xl">
              <p className="figma-eyebrow">Engineering blueprints</p>
              <h2 className="figma-display-lg text-[#000000] dark:text-[#ffffff]">
                Start from a production architecture template.
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('workspace', { workspaceLens: 'architect' })}
              className="figma-btn figma-btn-secondary"
            >
              <span>Browse all Schema blueprints</span>
              <IconArrowRight size={15} />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {ARCHITECT_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                data-testid={`architect-template-card-${tpl.id}`}
                onClick={() => onLaunchArchitectTemplate(tpl.id, tpl.title)}
                className="figma-template-card text-left flex flex-col justify-between gap-5 cursor-pointer group"
              >
                <div className="space-y-3">
                  <div
                    className="h-24 rounded-[6px] border border-[#e6e6e6] dark:border-[#2a2a2e] p-3 flex items-end justify-between"
                    style={{ backgroundColor: tpl.swatch }}
                  >
                    <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#000000] opacity-75">
                      {tpl.meta}
                    </span>
                    <IconFlowGraph size={14} className="text-[#000000]" />
                  </div>
                  <div className="font-sans text-[18px] font-semibold tracking-[-0.015em]">
                    {tpl.title}
                  </div>
                  <p className="text-[14.5px] font-light leading-[1.45] opacity-85">
                    {tpl.subtitle}
                  </p>
                </div>
                <div className="inline-flex items-center gap-1.5 text-[14px] font-medium">
                  <span>Open in Schema</span>
                  <IconArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
