import React, { useState } from 'react';
import {
  ArrowRight,
  Bot,
  Check,
  Code2,
  Database,
  FileCode2,
  FileText,
  GitBranch,
  GitPullRequest,
  Layers,
  Lock,
  Map as MapIcon,
  Network,
  Play,
  Server,
  ShieldCheck,
  Sparkles,
  Workflow,
} from 'lucide-react';
import type { VelumTemplateId } from '../../data/seedWorkspace';
import type { ActiveAppView } from '../MarketingChrome';
import type { WorkspaceProductLens } from '../../utils/suiteRouting';
import { RealAppIcon } from '../icons/TrustEcosystemIcons';
import { SchemaLogoMark } from '../architect/eraser/SchemaIllustrations';
import { playTactileSound } from '../../utils/tactileSound';

interface ArchitectProductLandingProps {
  onNavigate: (view: ActiveAppView, options?: { workspaceLens?: WorkspaceProductLens }) => void;
  onLaunchArchitect: (mode?: 'default' | 'ai-diagram' | 'mermaid') => void;
  onLaunchArchitectTemplate: (template: VelumTemplateId, title: string) => void;
}

type ShowcaseTabId = 'maps' | 'models' | 'rules' | 'proposals' | 'reviews' | 'approvals';

const SHOWCASE_TABS: Array<{ id: ShowcaseTabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'maps', label: 'Maps', icon: MapIcon },
  { id: 'models', label: 'Models', icon: Database },
  { id: 'rules', label: 'Rules', icon: ShieldCheck },
  { id: 'proposals', label: 'Proposals', icon: GitPullRequest },
  { id: 'reviews', label: 'Reviews', icon: Check },
  { id: 'approvals', label: 'Approvals', icon: GitBranch },
];

const ARCHITECT_TEMPLATES: Array<{
  id: VelumTemplateId;
  title: string;
  subtitle: string;
  meta: string;
}> = [
  {
    id: 'architecture',
    title: 'Distributed Cloud Topology',
    subtitle: 'Edge gateway, regional VPC subnets, event queues, and primary/standby data stores.',
    meta: 'CLOUD · INFRASTRUCTURE',
  },
  {
    id: 'finance',
    title: 'FinTech Ledger Architecture',
    subtitle: 'Idempotent payment rail, compliance audit logs, and settlement workers.',
    meta: 'FINANCE · COMPLIANCE',
  },
  {
    id: 'clinical',
    title: 'Clinical Data Pipeline',
    subtitle: 'Segmented intake, de-identification vault, and analytics lakehouse.',
    meta: 'HEALTHCARE · DATA',
  },
  {
    id: 'legal',
    title: 'Enterprise Governance Review',
    subtitle: 'Approval gates, system boundaries, and security architecture review checklist.',
    meta: 'SECURITY · RFC',
  },
];

const REAL_REVIEW_CATEGORIES = [
  { name: 'Business fit', status: 'No findings' },
  { name: 'Business sensitivity', status: 'No findings' },
  { name: 'Documentation', status: 'No findings' },
  { name: 'Standards alignment', status: 'Optional · tag owner on 2 services', flagged: true },
  { name: 'Security', status: 'No findings' },
  { name: 'Availability & recovery', status: 'Optional · add DLQ on worker queue', flagged: true },
  { name: 'Cost', status: 'No findings' },
  { name: 'Modernization', status: 'No findings' },
];

const REAL_DSL_EXAMPLE = `direction right
API Gateway [icon: server] > Auth Service [icon: lock]
Auth Service > Payments Core [icon: cpu]
Payments Core > Event Queue [icon: layers]
Event Queue > Ledger Worker [icon: workflow]
Ledger Worker > PostgreSQL 16 [icon: database]`;

/**
 * Calm, monochrome Eraser.io-parity landing page for Calque Schema (`/schema`).
 * Zero invented customer logos, testimonials, or unverified certifications —
 * showcases real implemented capabilities in an executive-grade white/hairline design.
 */
export function ArchitectProductLanding({
  onNavigate,
  onLaunchArchitect,
  onLaunchArchitectTemplate,
}: ArchitectProductLandingProps) {
  const [activeTab, setActiveTab] = useState<ShowcaseTabId>('maps');
  const [dslPreview, setDslPreview] = useState(REAL_DSL_EXAMPLE);

  const dslNodeCount = dslPreview
    .split('\n')
    .filter((l) => l.includes('>')).length;

  return (
    <main className="schema-eraser-studio bg-[var(--bg-page)] text-[var(--text-primary)]">
      {/* ---------------------------------------------------------------------
       * 1. HERO (Exact Eraser Centered Editorial Monochrome + 6-Tab Window)
       * --------------------------------------------------------------------- */}
      <section className="pt-16 pb-16 lg:pt-24 lg:pb-20 border-b border-[var(--border-hairline)]">
        <div className="max-w-[1160px] mx-auto px-5 sm:px-8 space-y-12">
          <div className="max-w-3xl mx-auto text-center space-y-5">
            <h1 className="font-sans font-semibold text-[clamp(2.4rem,5.2vw,4rem)] leading-[1.06] tracking-[-0.035em] text-[var(--text-primary)]">
              <span className="block text-[var(--text-subtle)] font-medium text-[0.72em] tracking-[-0.025em] mb-1">
                AI-native
              </span>
              IT architecture governance
            </h1>
            <p className="text-[16px] sm:text-[18px] leading-[1.5] text-[var(--text-muted)] max-w-2xl mx-auto">
              Architecture <strong className="font-medium text-[var(--text-primary)]">models</strong>,{' '}
              <strong className="font-medium text-[var(--text-primary)]">maps</strong>,{' '}
              <strong className="font-medium text-[var(--text-primary)]">reviews</strong>, and{' '}
              <strong className="font-medium text-[var(--text-primary)]">agents</strong> — grounded in your cloud, code, network, CMDB, and docs.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                data-testid="architect-hero-start-btn"
                onClick={() => {
                  playTactileSound('pop');
                  onLaunchArchitect('default');
                }}
                className="h-10 px-5 rounded-[7px] bg-[#171717] hover:bg-[#2a2a2a] dark:bg-zinc-50 dark:hover:bg-zinc-200 text-white dark:text-zinc-900 text-[13.5px] font-medium inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <span>Try Schema Free</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                data-testid="architect-hero-mermaid-btn"
                onClick={() => {
                  playTactileSound('click');
                  onLaunchArchitect('mermaid');
                }}
                className="h-10 px-5 rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[var(--text-primary)] text-[13.5px] font-medium cursor-pointer transition-colors"
              >
                Open Diagram-as-Code
              </button>
            </div>
          </div>

          {/* 6-Tab Interactive Product Showcase Window */}
          <div
            id="schema-showcase"
            data-testid="architect-interactive-stage"
            className="rounded-[12px] border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-[0_12px_40px_rgba(15,23,42,0.06)] overflow-hidden scroll-mt-24"
          >
            {/* Window Title Bar */}
            <div className="h-10 px-4 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center justify-between text-[12px] text-[var(--text-muted)]">
              <div className="flex items-center gap-2">
                <SchemaLogoMark size={15} />
                <span className="font-medium text-[var(--text-primary)]">Production Topology</span>
                <span className="text-[var(--text-subtle)]">/</span>
                <span>Three regions · primary, disaster recovery &amp; EU</span>
              </div>
              <span className="font-mono text-[11px] tabular-nums">90%</span>
            </div>

            {/* Active Window Canvas */}
            <div className="min-h-[380px] p-5 sm:p-7 bg-[var(--bg-surface)] relative">
              {activeTab === 'maps' && (
                <div className="space-y-4">
                  <div className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4">
                    <div className="text-[11px] font-mono uppercase tracking-[0.06em] text-[var(--text-muted)] mb-2.5">
                      AWS Edge · Global Ingress
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {['CloudFront CDN', 'WAF Firewall', 'Shield Protection', 'Route 53 DNS'].map((n) => (
                        <div key={n} className="rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-[12.5px] font-medium">
                          {n}
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    <div className="lg:col-span-8 rounded-[8px] border border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 p-4 space-y-3">
                      <div className="flex items-center justify-between text-[11px] font-mono text-[var(--text-muted)]">
                        <span className="font-semibold text-[var(--text-primary)]">us-east-1 · Virginia (Primary)</span>
                        <span>10.20.0.0/16</span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        {[
                          { name: 'Inspection', sub: '10.20.1.0/24' },
                          { name: 'Payments', sub: '10.20.2.0/24' },
                          { name: 'Merchant Portal', sub: '10.20.3.0/24' },
                          { name: 'Shared Services', sub: '10.20.4.0/24' },
                        ].map((s) => (
                          <div key={s.name} className="rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-2.5">
                            <div className="text-[12px] font-semibold text-[var(--text-primary)]">{s.name}</div>
                            <div className="font-mono text-[10.5px] text-[var(--text-muted)] mt-0.5">{s.sub}</div>
                          </div>
                        ))}
                      </div>
                      <div className="rounded-[6px] border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-center text-[11.5px] font-medium text-[var(--text-variant)]">
                        Transit Gateway — inter-VPC routing &amp; inspection
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {['Card Vault (Private)', 'Data & Analytics', 'Staging Sandbox'].map((d) => (
                          <div key={d} className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-[12px] text-[var(--text-variant)]">
                            {d}
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="lg:col-span-4 space-y-3">
                      {['us-west-2 · Oregon (Standby)', 'eu-west-1 · Ireland (EU)'].map((reg) => (
                        <div key={reg} className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3.5 space-y-2">
                          <div className="text-[11px] font-mono font-semibold text-[var(--text-primary)]">{reg}</div>
                          <div className="grid grid-cols-3 gap-1.5">
                            {['Inspection', 'Payments', 'Vault'].map((x) => (
                              <div key={x} className="rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1.5 text-[11px] text-center text-[var(--text-muted)]">
                                {x}
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() => onLaunchArchitect('default')}
                        className="w-full h-9 rounded-[6px] bg-[#171717] dark:bg-zinc-50 text-white dark:text-zinc-900 text-[12px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>Open live interactive map</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'models' && (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                  <div className="md:col-span-7 rounded-[8px] border border-[var(--border-hairline)] overflow-hidden">
                    <div className="px-4 py-2.5 bg-[var(--bg-subtle)] border-b border-[var(--border-hairline)] text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                      Model Records (CMDB)
                    </div>
                    {[
                      { name: 'Card Ledger', kind: 'Application', owner: 'Payments', tier: 'Tier 1' },
                      { name: 'Payments API', kind: 'Service', owner: 'Core', tier: 'Tier 1' },
                      { name: 'Settlement Queue', kind: 'Queue', owner: 'Platform', tier: 'Tier 2' },
                      { name: 'Postgres Replica', kind: 'Database', owner: 'Data Ops', tier: 'Tier 1' },
                    ].map((r) => (
                      <div key={r.name} className="px-4 py-3 border-t border-[var(--border-hairline)] flex items-center justify-between text-[13px]">
                        <span className="font-medium">{r.name}</span>
                        <span className="text-[12px] text-[var(--text-muted)]">{r.kind} · {r.owner} · {r.tier}</span>
                      </div>
                    ))}
                  </div>
                  <div className="md:col-span-5 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 space-y-2.5 text-[12.5px]">
                    <div className="text-[13px] font-semibold">Card Ledger · Detail</div>
                    <div className="text-[var(--text-muted)]">Posts authorizations and captures to the ledger.</div>
                    <div className="pt-2 border-t border-[var(--border-hairline)] space-y-1.5 font-mono text-[11.5px]">
                      <div className="flex justify-between"><span>Database</span><span>PostgreSQL 16</span></div>
                      <div className="flex justify-between"><span>Lifecycle</span><span>Active</span></div>
                      <div className="flex justify-between"><span>Criticality</span><span>Tier 1</span></div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'rules' && (
                <div className="space-y-2.5 max-w-3xl mx-auto">
                  {[
                    { code: 'SEC-001', title: 'No public internet ingress directly into database subnets' },
                    { code: 'ADR-014', title: 'Async payment workers must configure a dead-letter queue' },
                    { code: 'STD-002', title: 'Every production service declares owner, SLA tier, and runtime' },
                    { code: 'NET-009', title: 'Cross-region traffic flows through dedicated Transit Gateway' },
                  ].map((rule) => (
                    <div key={rule.code} className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-3 flex items-center gap-3 text-[13.5px]">
                      <span className="font-mono text-[11.5px] font-semibold px-2 py-0.5 rounded-[4px] border border-[var(--border-default)] bg-[var(--bg-surface)]">
                        {rule.code}
                      </span>
                      <span className="text-[var(--text-primary)]">{rule.title}</span>
                    </div>
                  ))}
                </div>
              )}

              {activeTab === 'proposals' && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 space-y-2 text-[12.5px]">
                    <div className="font-semibold text-[13px]">Architecture Plan</div>
                    <p className="text-[var(--text-muted)]">Instant payouts target design synced with diagram &amp; rules.</p>
                    <div className="font-mono text-[11px] text-[var(--text-subtle)] pt-2">Rules applied: SEC-001, ADR-014, STD-002</div>
                  </div>
                  <div className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 flex flex-col justify-center gap-2 text-[12px]">
                    <div className="rounded-[6px] border border-[var(--border-default)] px-3 py-1.5 text-center font-medium">edge-waf → payouts-api</div>
                    <div className="rounded-[6px] border border-[var(--border-default)] px-3 py-1.5 text-center font-medium">payouts-api → queue → workers</div>
                    <div className="rounded-[6px] border border-dashed border-[var(--border-strong)] px-3 py-1.5 text-center text-[var(--text-muted)]">vault-vnet · card-vault</div>
                  </div>
                  <div className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 space-y-1.5 text-[12px]">
                    <div className="font-semibold text-[13px]">Bill of Materials</div>
                    {['payouts-api · New', 'payouts-queue · New', 'payments-db · Changed', 'payouts-kv · New'].map((b) => (
                      <div key={b} className="font-mono text-[11.5px] text-[var(--text-variant)]">{b}</div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'reviews' && (
                <div className="max-w-2xl mx-auto rounded-[8px] border border-[var(--border-hairline)] overflow-hidden">
                  {REAL_REVIEW_CATEGORIES.map((c) => (
                    <div key={c.name} className="px-4 py-2.5 border-b last:border-b-0 border-[var(--border-hairline)] flex items-center justify-between text-[13px]">
                      <span className="font-medium text-[var(--text-primary)]">{c.name}</span>
                      <span className={c.flagged ? 'text-[var(--accent-amber)] font-medium text-[12px]' : 'text-[var(--text-muted)] text-[12px]'}>
                        {c.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {activeTab === 'approvals' && (
                <div className="max-w-2xl mx-auto rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-5 space-y-3 text-[13px]">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">Instant payouts: target design</span>
                    <span className="px-2.5 py-0.5 rounded-[5px] bg-[var(--accent-green-soft)] text-[var(--accent-green)] text-[11.5px] font-semibold">
                      Ready to merge
                    </span>
                  </div>
                  <p className="text-[var(--text-muted)]">Named reviewers approve or request changes right inside the proposal thread, linked directly to affected nodes and records.</p>
                </div>
              )}
            </div>

            {/* Bottom 6-Tab Switcher Bar (Exact Eraser Layout) */}
            <div role="tablist" aria-label="Schema Governance Views" className="grid grid-cols-3 sm:grid-cols-6 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)] divide-x divide-[var(--border-hairline)]">
              {SHOWCASE_TABS.map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(t.id)}
                    className={`h-11 px-3 inline-flex items-center justify-center gap-2 text-[12.5px] font-medium cursor-pointer transition-colors ${
                      active
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------------
       * 2. SUPPORTED ECOSYSTEM & IMPORTERS (100% Honest — Zero Fake Logos)
       * --------------------------------------------------------------------- */}
      <section className="py-14 border-b border-[var(--border-hairline)]">
        <div className="max-w-[1160px] mx-auto px-5 sm:px-8 space-y-6">
          <p className="text-center font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
            Grounded in the formats, repos, and infrastructure your team already runs
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-5 border-t border-l border-[var(--border-hairline)]">
            {[
              { id: 'github', label: 'GitHub PR Bot' },
              { id: 'postgres', label: 'PostgreSQL / SQL' },
              { id: 'kubernetes', label: 'Kubernetes' },
              { id: 'aws', label: 'AWS / Cloud' },
              { id: 'vscode', label: 'MCP / Coding Agents' },
            ].map((item) => (
              <div
                key={item.id}
                className="h-16 px-4 border-r border-b border-[var(--border-hairline)] flex items-center justify-center gap-2 text-[13px] font-medium text-[var(--text-variant)]"
              >
                <RealAppIcon app={item.id as 'github' | 'postgres' | 'kubernetes' | 'aws' | 'vscode'} size={16} />
                <span>{item.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------------
       * 3. SECTION: MAP THE CURRENT STATE (Live Editable DSL + Bento)
       * --------------------------------------------------------------------- */}
      <section id="schema-models" className="py-20 lg:py-24 border-b border-[var(--border-hairline)] scroll-mt-20">
        <div className="max-w-[1160px] mx-auto px-5 sm:px-8 space-y-12">
          <div className="text-center space-y-3 max-w-2xl mx-auto">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[11.5px] font-medium text-[var(--text-muted)]">
              <Database className="w-3.5 h-3.5" />
              <span>Models and maps</span>
            </div>
            <h2 className="font-sans font-semibold text-[clamp(2rem,3.4vw,2.75rem)] tracking-[-0.03em]">
              Map the current state
            </h2>
            <p className="text-[15.5px] text-[var(--text-muted)]">
              Diagrams go stale the day they are drawn. Schema imports SQL, Prisma, Terraform, OpenAPI, CSV, JSON, and YAML straight into versioned models and live diagrams.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
              <h3 className="text-[16px] font-semibold">One model of everything you run</h3>
              <p className="text-[13.5px] text-[var(--text-muted)]">
                Every node links to a normalized record with owner, technology, SLA, connections, and snapshot diff history.
              </p>
              <div className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 space-y-2 font-mono text-[12px]">
                <div className="flex justify-between"><span className="text-[var(--text-muted)]">Importers</span><span>SQL · Prisma · Terraform · OpenAPI</span></div>
                <div className="flex justify-between"><span className="text-[var(--text-muted)]">Data Tables</span><span>CSV · JSON · YAML</span></div>
                <div className="flex justify-between"><span className="text-[var(--text-muted)]">History</span><span>Read-Only Snapshot Diff</span></div>
              </div>
            </div>

            <div className="rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[16px] font-semibold">Live Diagram-as-Code</h3>
                <span className="font-mono text-[11.5px] text-[var(--text-muted)] tabular-nums">
                  {dslNodeCount} flows detected
                </span>
              </div>
              <textarea
                aria-label="Interactive Schema DSL snippet"
                value={dslPreview}
                onChange={(e) => setDslPreview(e.target.value)}
                rows={6}
                className="w-full rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3 font-mono text-[12px] leading-relaxed text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-blue)] resize-none"
              />
              <button
                type="button"
                onClick={() => onLaunchArchitect('mermaid')}
                className="h-9 px-4 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Code2 className="w-4 h-4" />
                <span>Compile in Schema Code Editor</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------------
       * 4. SECTION: DESIGN THE TARGET STATE (01 Rules · 02 MCP · 03 Proposal)
       * --------------------------------------------------------------------- */}
      <section id="schema-proposals" className="py-20 lg:py-24 border-b border-[var(--border-hairline)] scroll-mt-20">
        <div className="max-w-[1160px] mx-auto px-5 sm:px-8 space-y-12">
          <div className="text-center space-y-3 max-w-2xl mx-auto">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[11.5px] font-medium text-[var(--text-muted)]">
              <FileCode2 className="w-3.5 h-3.5" />
              <span>Rules and proposals</span>
            </div>
            <h2 className="font-sans font-semibold text-[clamp(2rem,3.4vw,2.75rem)] tracking-[-0.03em]">
              Design the target state
            </h2>
            <p className="text-[15.5px] text-[var(--text-muted)]">
              Every new architecture starts from your AI Presets, custom diagram styles, and current state — not a blank page.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-3">
              <div className="font-mono text-[11px] text-[var(--text-subtle)]">01</div>
              <h3 className="text-[16px] font-semibold">Architects set the rules once</h3>
              <p className="text-[13.5px] text-[var(--text-muted)]">
                Define naming standards, security boundaries, reference diagrams, and custom diagram styles inside AI Presets.
              </p>
            </div>
            <div className="rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-3">
              <div className="font-mono text-[11px] text-[var(--text-subtle)]">02</div>
              <h3 className="text-[16px] font-semibold">Teams ask from their coding agent</h3>
              <p className="text-[13.5px] text-[var(--text-muted)]">
                Connect via Schema’s built-in <strong>10-tool MCP server</strong> so engineering assistants read models, run reviews, and draft diagrams automatically.
              </p>
            </div>
          </div>

          <div className="rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-mono text-[11px] text-[var(--text-subtle)]">03</div>
                <h3 className="text-[16px] font-semibold">The design agent drafts a proposal</h3>
                <p className="text-[13.5px] text-[var(--text-muted)]">
                  Living RFC plan, linked architecture canvas, and structured Bill of Materials in one draft.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onLaunchArchitect('ai-diagram')}
                className="h-9 px-4 rounded-[6px] bg-[var(--accent-blue)] hover:bg-[var(--accent-blue-hover)] text-white text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>Open Schema AI</span>
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                { icon: FileText, title: 'Architecture Plan', body: 'Markdown RFC synced bidirectionally with canvas nodes, tables, checklists, and comments.' },
                { icon: Network, title: 'Interactive Map', body: 'Auto-laid-out cloud, sequence, ERD, and BPMN diagrams with 8 icon packs + custom SVGs.' },
                { icon: Layers, title: 'Bill of Materials', body: 'Automatic inventory of new and modified services, queues, databases, and SLA tiers.' },
              ].map((col) => {
                const Icon = col.icon;
                return (
                  <div key={col.title} className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-2">
                    <Icon className="w-4 h-4 text-[var(--text-muted)]" />
                    <div className="text-[14px] font-semibold">{col.title}</div>
                    <p className="text-[13px] text-[var(--text-muted)] leading-relaxed">{col.body}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------------
       * 5. SECTION: GOVERN EVERY CHANGE (8-Category Reviews & PR Bot)
       * --------------------------------------------------------------------- */}
      <section id="schema-reviews" className="py-20 lg:py-24 border-b border-[var(--border-hairline)] scroll-mt-20">
        <div className="max-w-[1160px] mx-auto px-5 sm:px-8 space-y-12">
          <div className="text-center space-y-3 max-w-2xl mx-auto">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[11.5px] font-medium text-[var(--text-muted)]">
              <Bot className="w-3.5 h-3.5" />
              <span>Reviews and approvals</span>
            </div>
            <h2 className="font-sans font-semibold text-[clamp(2rem,3.4vw,2.75rem)] tracking-[-0.03em]">
              Govern every change
            </h2>
            <p className="text-[15.5px] text-[var(--text-muted)]">
              Run programmatic rules + AI architecture reviews across 8 engineering categories and monitor GitHub PR drift with Eraserbot.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
              <div className="px-5 py-3.5 bg-[var(--bg-subtle)] border-b border-[var(--border-hairline)] text-[13.5px] font-semibold">
                8-Category Architecture Review Agent
              </div>
              {REAL_REVIEW_CATEGORIES.map((c) => (
                <div key={c.name} className="px-5 py-2.5 border-b last:border-b-0 border-[var(--border-hairline)] flex items-center justify-between text-[13px]">
                  <span className="font-medium">{c.name}</span>
                  <span className={c.flagged ? 'text-[var(--accent-amber)] text-[12px] font-medium' : 'text-[var(--text-muted)] text-[12px]'}>
                    {c.status}
                  </span>
                </div>
              ))}
            </div>
            <div className="rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="inline-flex items-center gap-2 text-[13.5px] font-semibold">
                  <GitPullRequest className="w-4 h-4 text-[var(--text-muted)]" />
                  <span>Eraserbot GitHub PR Monitors</span>
                </div>
                <p className="text-[13.5px] text-[var(--text-muted)] leading-relaxed">
                  Watch repositories for pull request changes, detect architecture drift automatically, update diagram specs, and optionally post PR comments when changes violate governance rules.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3 text-[12.5px]">
                {['.svg & .png HD exports', '.vsdx Visio export', '.pptx Slide export', '.mmd & .drawio export'].map((exp) => (
                  <div key={exp} className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 font-mono text-[11.5px] text-[var(--text-variant)]">
                    {exp}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------------
       * 6. SECTION: YOUR CLOUD, YOUR MODEL, YOUR DATA (100% Honest)
       * --------------------------------------------------------------------- */}
      <section id="schema-enterprise" className="py-20 lg:py-24 border-b border-[var(--border-hairline)] scroll-mt-20">
        <div className="max-w-[1160px] mx-auto px-5 sm:px-8 space-y-10">
          <div className="text-center space-y-3 max-w-xl mx-auto">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[5px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[11.5px] font-medium text-[var(--text-muted)]">
              <Lock className="w-3.5 h-3.5" />
              <span>Architecture &amp; Control</span>
            </div>
            <h2 className="font-sans font-semibold text-[clamp(2rem,3.4vw,2.6rem)] tracking-[-0.03em]">
              Your cloud, your model, your data
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              { icon: Server, title: 'Local-first vault', body: 'Run entirely self-hosted or offline with atomic local JSON persistence and instant workspace backups.' },
              { icon: Sparkles, title: 'Bring your own AI key', body: 'Configure your own Gemini, Claude, OpenAI, or custom endpoint keys — zero opaque training lock-in.' },
              { icon: ShieldCheck, title: 'Isolated per-app SSO', body: 'Signed HMAC session tokens and RBAC scopes isolate Schema cleanly from all sibling suite services.' },
              { icon: Workflow, title: 'Open portable formats', body: 'Export .excalidraw, .svg, .png, .vsdx, .pptx, .mmd, .drawio, and .md anytime with full fidelity.' },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div key={card.title} className="rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-2.5">
                  <div className="w-8 h-8 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] flex items-center justify-center">
                    <Icon className="w-4 h-4 text-[var(--text-variant)]" />
                  </div>
                  <h3 className="text-[14.5px] font-semibold">{card.title}</h3>
                  <p className="text-[13px] leading-relaxed text-[var(--text-muted)]">{card.body}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------------
       * 7. ENGINEERING BLUEPRINTS GALLERY
       * --------------------------------------------------------------------- */}
      <section id="architect-templates" className="py-20 lg:py-24 border-b border-[var(--border-hairline)] scroll-mt-20">
        <div className="max-w-[1160px] mx-auto px-5 sm:px-8 space-y-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2">
              <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-[var(--text-muted)]">Blueprints</p>
              <h2 className="font-sans font-semibold text-[clamp(1.75rem,3vw,2.25rem)] tracking-[-0.025em]">
                Start from an engineering template
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                playTactileSound('click');
                onNavigate('workspace', { workspaceLens: 'architect' });
              }}
              className="h-9 px-4 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>Browse Schema Files</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {ARCHITECT_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                data-testid={`architect-template-card-${tpl.id}`}
                onClick={() => {
                  playTactileSound('pop');
                  onLaunchArchitectTemplate(tpl.id, tpl.title);
                }}
                className="rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-surface)] hover:border-[var(--border-strong)] p-5 text-left flex flex-col justify-between gap-5 cursor-pointer transition-colors"
              >
                <div className="space-y-2">
                  <div className="font-mono text-[10.5px] tracking-[0.06em] text-[var(--text-subtle)]">{tpl.meta}</div>
                  <div className="text-[15.5px] font-semibold text-[var(--text-primary)]">{tpl.title}</div>
                  <p className="text-[13px] leading-relaxed text-[var(--text-muted)]">{tpl.subtitle}</p>
                </div>
                <div className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--text-primary)]">
                  <span>Open in Schema</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------------
       * 8. FINAL CTA BAND
       * --------------------------------------------------------------------- */}
      <section className="py-20 lg:py-24 text-center">
        <div className="max-w-xl mx-auto px-5 space-y-5">
          <h2 className="font-sans font-semibold text-[clamp(1.8rem,3.4vw,2.6rem)] tracking-[-0.03em]">
            Map, design and govern your architecture
          </h2>
          <div>
            <button
              type="button"
              onClick={() => onLaunchArchitect('default')}
              className="h-10 px-6 rounded-[7px] bg-[#171717] hover:bg-[#2a2a2a] dark:bg-zinc-50 dark:hover:bg-zinc-200 text-white dark:text-zinc-900 text-[13.5px] font-medium inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <span>Try Schema Free</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
