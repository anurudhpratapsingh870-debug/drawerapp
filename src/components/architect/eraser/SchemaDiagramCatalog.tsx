import React, { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '../../ui';

export type CatalogCategory = 'All' | 'Cloud Architecture' | 'Data Model' | 'Flow & BPMN' | 'Sequence';

export interface DiagramCatalogTemplate {
  id: string;
  title: string;
  category: Exclude<CatalogCategory, 'All'>;
  subtitle: string;
  dsl: string;
}

export const DIAGRAM_CATALOG_TEMPLATES: DiagramCatalogTemplate[] = [
  // Cloud Architecture
  {
    id: 'aws-serverless-web',
    title: 'AWS Serverless Web App',
    category: 'Cloud Architecture',
    subtitle: 'CloudFront, API Gateway, Lambda, DynamoDB, S3',
    dsl: `title AWS Serverless Web App
direction right
Client [icon: browser] > CloudFront [icon: aws-cloudfront]
Edge [color: blue] {
  CloudFront > API Gateway [icon: aws-api-gateway]
}
Compute [color: orange] {
  API Gateway > Auth Lambda [icon: aws-lambda]
  API Gateway > Orders Lambda [icon: aws-lambda]
}
Data [color: green] {
  Orders Lambda > DynamoDB [icon: aws-dynamodb]
  Orders Lambda > Assets S3 [icon: aws-s3]
}`,
  },
  {
    id: 'aws-vpc-multi-az',
    title: 'AWS Multi-AZ VPC',
    category: 'Cloud Architecture',
    subtitle: 'ALB, ECS Fargate cluster, Aurora Primary & Replica',
    dsl: `title AWS Multi-AZ VPC
direction right
Users [icon: users] > Route53 [icon: aws-route53] > ALB [icon: aws-elb]
VPC [color: blue] {
  ALB > ECS Primary [icon: aws-ecs]
  ALB > ECS Standby [icon: aws-ecs]
  ECS Primary > Aurora Primary [icon: aws-rds]
  ECS Standby > Aurora Replica [icon: aws-rds]
  Aurora Primary > Aurora Replica: WAL Sync
}`,
  },
  {
    id: 'k8s-microservices',
    title: 'Kubernetes Microservices',
    category: 'Cloud Architecture',
    subtitle: 'Ingress, Envoy mesh, API pods, Kafka, Postgres',
    dsl: `title Kubernetes Microservices
direction right
Client [icon: browser] > Ingress [icon: kubernetes]
Cluster [color: purple] {
  Ingress > Users Pod [icon: server]
  Ingress > Billing Pod [icon: server]
  Billing Pod > Kafka [icon: kafka]
  Kafka > Worker Pod [icon: server]
  Users Pod > Postgres [icon: postgres]
  Worker Pod > Redis [icon: redis]
}`,
  },
  {
    id: 'gcp-data-lakehouse',
    title: 'GCP Data Lakehouse',
    category: 'Cloud Architecture',
    subtitle: 'Pub/Sub, Dataflow, GCS Bronze/Silver, BigQuery',
    dsl: `title GCP Data Lakehouse
direction right
Events [icon: server] > PubSub [icon: gcp-pubsub] > Dataflow [icon: gcp-dataflow]
Lakehouse [color: green] {
  Dataflow > Bronze GCS [icon: gcp-storage]
  Bronze GCS > BigQuery [icon: gcp-bigquery]
  BigQuery > Looker BI [icon: chart]
}`,
  },
  {
    id: 'azure-enterprise-api',
    title: 'Azure Enterprise API',
    category: 'Cloud Architecture',
    subtitle: 'Front Door, APIM, AKS, Cosmos DB, Service Bus',
    dsl: `title Azure Enterprise API
direction right
Web [icon: browser] > Front Door [icon: azure-frontdoor] > APIM [icon: azure-apim]
VNet [color: blue] {
  APIM > AKS Services [icon: azure-aks]
  AKS Services > Cosmos DB [icon: azure-cosmos]
  AKS Services > Service Bus [icon: azure-servicebus]
}`,
  },
  {
    id: 'stripe-billing-flow',
    title: 'Stripe Billing & Webhooks',
    category: 'Cloud Architecture',
    subtitle: 'Checkout, webhook verifier, idempotency queue, ledger',
    dsl: `title Stripe Billing & Webhooks
direction right
Checkout [icon: browser] > Billing API [icon: server] > Stripe [icon: credit-card]
Stripe > Webhook Handler [icon: gateway]: signed event
Webhook Handler > Idempotency Queue [icon: queue]
Idempotency Queue > Ledger DB [icon: postgres]`,
  },

  // Data Model (ERD)
  {
    id: 'erd-saas-multitenant',
    title: 'SaaS Multi-Tenant Schema',
    category: 'Data Model',
    subtitle: 'Organizations, users, memberships, projects, subscriptions',
    dsl: `title SaaS Multi-Tenant Schema
organizations {
  id uuid pk
  name string
  plan string
  created_at timestamp
}
users {
  id uuid pk
  email string unique
  name string
}
memberships {
  id uuid pk
  org_id uuid fk
  user_id uuid fk
  role string
}
organizations.id < memberships.org_id
users.id < memberships.user_id`,
  },
  {
    id: 'erd-ecommerce',
    title: 'E-Commerce Orders ERD',
    category: 'Data Model',
    subtitle: 'Customers, orders, line items, products, payments',
    dsl: `title E-Commerce Orders ERD
customers {
  id uuid pk
  email string unique
}
orders {
  id uuid pk
  customer_id uuid fk
  status string
  total_cents int
}
order_items {
  id uuid pk
  order_id uuid fk
  product_id uuid fk
  qty int
}
products {
  id uuid pk
  sku string unique
  price_cents int
}
customers.id < orders.customer_id
orders.id < order_items.order_id
products.id < order_items.product_id`,
  },
  {
    id: 'erd-rbac-auth',
    title: 'Auth & RBAC Permissions',
    category: 'Data Model',
    subtitle: 'Accounts, sessions, roles, permissions, audit logs',
    dsl: `title Auth & RBAC Permissions
accounts {
  id uuid pk
  email string unique
}
sessions {
  id uuid pk
  account_id uuid fk
  expires_at timestamp
}
roles {
  id uuid pk
  slug string unique
}
audit_logs {
  id uuid pk
  account_id uuid fk
  action string
}
accounts.id < sessions.account_id
accounts.id < audit_logs.account_id`,
  },
  {
    id: 'erd-rag-vectors',
    title: 'AI Knowledge & RAG Vectors',
    category: 'Data Model',
    subtitle: 'Documents, chunks, embeddings, chat threads',
    dsl: `title AI Knowledge & RAG Vectors
documents {
  id uuid pk
  title string
  source_url string
}
chunks {
  id uuid pk
  document_id uuid fk
  content text
  embedding vector
}
threads {
  id uuid pk
  title string
  created_at timestamp
}
documents.id < chunks.document_id`,
  },

  // Flow & BPMN
  {
    id: 'flow-ci-cd',
    title: 'CI/CD Release Pipeline',
    category: 'Flow & BPMN',
    subtitle: 'PR checks, build, staging canary, prod approval',
    dsl: `title CI/CD Release Pipeline
direction right
Push PR [icon: git-branch] > Lint & Test > Build Image
Build Image > Staging Deploy > Canary OK? [color: orange]
Canary OK? > Prod Rollout [color: green]: yes
Canary OK? > Rollback [color: red]: no`,
  },
  {
    id: 'bpmn-order-fulfillment',
    title: 'BPMN Order Fulfillment',
    category: 'Flow & BPMN',
    subtitle: 'Customer, Sales, and Warehouse swimlanes',
    dsl: `title BPMN Order Fulfillment
direction right
Customer [color: blue] {
  Place Order
  Receive Package
}
Sales [color: orange] {
  Verify Payment
  Approve Shipment
}
Warehouse [color: green] {
  Pick & Pack
  Dispatch Carrier
}
Place Order > Verify Payment
Verify Payment > Approve Shipment
Approve Shipment > Pick & Pack
Pick & Pack > Dispatch Carrier
Dispatch Carrier > Receive Package`,
  },
  {
    id: 'bpmn-incident-response',
    title: 'Incident Escalation Swimlane',
    category: 'Flow & BPMN',
    subtitle: 'Monitoring, On-Call SRE, Engineering, Comms',
    dsl: `title Incident Escalation Swimlane
direction right
Monitoring [color: red] {
  Alert Fired
}
On-Call SRE [color: orange] {
  Triage Severity
  Mitigate Impact
}
Comms [color: blue] {
  Update Status Page
  Publish Postmortem
}
Alert Fired > Triage Severity
Triage Severity > Mitigate Impact
Triage Severity > Update Status Page
Mitigate Impact > Publish Postmortem`,
  },
  {
    id: 'flow-onboarding',
    title: 'User Signup & Activation',
    category: 'Flow & BPMN',
    subtitle: 'SSO/email branch, team creation, first milestone',
    dsl: `title User Signup & Activation
direction right
Landing Page > Sign Up Method
Sign Up Method > SSO OAuth: Google / Microsoft
Sign Up Method > Email Magic Link: Email
SSO OAuth > Create Workspace
Email Magic Link > Create Workspace
Create Workspace > First Diagram Ready [color: green]`,
  },

  // Sequence
  {
    id: 'seq-oauth2-pkce',
    title: 'OAuth 2.0 PKCE Flow',
    category: 'Sequence',
    subtitle: 'Client, Browser, Auth Server, Resource API',
    dsl: `title OAuth 2.0 PKCE Flow
Client [icon: browser] > AuthServer [icon: lock]: GET /authorize + code_challenge
AuthServer --> Client: 302 auth_code
Client > AuthServer: POST /token + code_verifier
AuthServer --> Client: access_token + refresh_token
Client > API [icon: server]: GET /v1/profile (Bearer)
API --> Client: 200 OK`,
  },
  {
    id: 'seq-realtime-collab',
    title: 'Realtime Yjs CRDT Sync',
    category: 'Sequence',
    subtitle: 'Peer A, WS Gateway, CRDT Room, Snapshot Store',
    dsl: `title Realtime Yjs CRDT Sync
PeerA [icon: laptop] > Gateway [icon: gateway]: Yjs update delta
Gateway > PeerB [icon: laptop]: Broadcast delta
Gateway > Store [icon: postgres]: Persist snapshot
Store --> Gateway: ack`,
  },
  {
    id: 'seq-ai-agent-tool',
    title: 'AI Agent Tool Execution',
    category: 'Sequence',
    subtitle: 'User, Agent Orchestrator, LLM, MCP Tool Server',
    dsl: `title AI Agent Tool Execution
User [icon: user] > Agent [icon: cpu]: Generate architecture diagram
Agent > LLM [icon: sparkles]: Prompt + Preset Rules
LLM --> Agent: tool_call(compile_dsl)
Agent > MCP [icon: code]: Execute compile_dsl
MCP --> Agent: Elements + SVG
Agent --> User: Render live diagram`,
  },
  {
    id: 'seq-checkout-payment',
    title: 'Checkout & Idempotent Charge',
    category: 'Sequence',
    subtitle: 'Web App, Orders API, Stripe, Webhook Worker',
    dsl: `title Checkout & Idempotent Charge
Web [icon: browser] > Orders [icon: server]: POST /checkout (idempotency_key)
Orders > Stripe [icon: credit-card]: Create PaymentIntent
Stripe --> Orders: client_secret
Orders --> Web: Confirm card
Stripe > Orders: webhook payment_succeeded
Orders --> Web: Order confirmed`,
  },
];

const CATEGORIES: CatalogCategory[] = [
  'All',
  'Cloud Architecture',
  'Data Model',
  'Flow & BPMN',
  'Sequence',
];

interface SchemaDiagramCatalogProps {
  open: boolean;
  onClose: () => void;
  onInsertDsl: (dsl: string, title: string) => void;
}

export function SchemaDiagramCatalog({
  open,
  onClose,
  onInsertDsl,
}: SchemaDiagramCatalogProps) {
  const [category, setCategory] = useState<CatalogCategory>('All');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return DIAGRAM_CATALOG_TEMPLATES.filter((t) => {
      if (category !== 'All' && t.category !== category) return false;
      if (q && !`${t.title} ${t.subtitle} ${t.category}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [category, query]);

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent
        hideCloseButton
        data-testid="schema-diagram-catalog"
        aria-label="Diagram Catalog"
        className="schema-eraser-studio max-w-[880px] w-[min(880px,calc(100vw-24px))] h-[min(640px,85vh)] !rounded-[12px] p-0 overflow-hidden bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-hairline)] flex flex-col"
      >
        <div className="px-5 py-3.5 border-b border-[var(--border-hairline)] flex items-center justify-between gap-3 shrink-0">
          <div>
            <DialogTitle className="text-[15px] font-semibold">Diagram Catalog</DialogTitle>
            <p className="text-[12px] text-[var(--text-muted)]">
              Curated diagram-as-code blueprints across Cloud, Data Models, BPMN, and Sequence flows.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close diagram catalog"
            onClick={onClose}
            className="p-1.5 rounded-[6px] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-[var(--border-hairline)] bg-[var(--bg-surface-low)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                className={`h-7 px-2.5 rounded-[6px] text-[12px] whitespace-nowrap cursor-pointer transition-colors ${
                  category === c
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold border border-[var(--border-default)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
          <div className="relative sm:w-[220px] shrink-0">
            <Search className="w-3.5 h-3.5 text-[var(--text-subtle)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search catalog…"
              className="w-full h-8 pl-8 pr-2.5 rounded-[6px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[12px] focus:outline-none focus:border-[var(--accent-blue)]"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto velum-thin-scroll p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 content-start">
          {filtered.length === 0 ? (
            <div className="col-span-full py-16 text-center text-[13px] text-[var(--text-muted)]">
              No catalog diagrams match &ldquo;{query}&rdquo;.
            </div>
          ) : (
            filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onInsertDsl(item.dsl, item.title);
                  onClose();
                }}
                className="group p-4 rounded-[9px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent-blue)] hover:bg-[var(--accent-blue-soft)]/30 text-left flex flex-col gap-2 cursor-pointer transition-colors"
              >
                <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--text-subtle)]">
                  {item.category}
                </span>
                <div className="text-[13px] font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-blue)] transition-colors">
                  {item.title}
                </div>
                <p className="text-[11.5px] text-[var(--text-muted)] leading-snug line-clamp-2">
                  {item.subtitle}
                </p>
                <pre className="mt-auto p-2 rounded-[5px] bg-[var(--bg-surface-low)] border border-[var(--border-hairline)] font-mono text-[9.5px] text-[var(--text-muted)] overflow-hidden max-h-[54px] leading-tight">
                  {item.dsl.split('\n').slice(1, 5).join('\n')}
                </pre>
              </button>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
