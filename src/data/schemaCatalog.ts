export interface SchemaMenuEntry {
  slug: string;
  label: string;
  tagline: string;
  category: 'product' | 'solutions' | 'agents';
  iconName:
    | 'sparkles'
    | 'map'
    | 'git-pull-request'
    | 'code-2'
    | 'file-text'
    | 'plug'
    | 'building-2'
    | 'layers'
    | 'shield'
    | 'cloud'
    | 'network'
    | 'briefcase'
    | 'bot'
    | 'cpu'
    | 'book-open';
}

export const SCHEMA_PRODUCT_ENTRIES: SchemaMenuEntry[] = [
  {
    slug: 'product/ai-diagrams',
    label: 'AI diagrams',
    tagline: 'Create diagrams at the speed of thought',
    category: 'product',
    iconName: 'sparkles',
  },
  {
    slug: 'product/maps',
    label: 'Maps',
    tagline: 'Interactive maps built from your live systems',
    category: 'product',
    iconName: 'map',
  },
  {
    slug: 'product/eraserbot',
    label: 'Eraserbot',
    tagline: 'Codebase diagrams that update themselves',
    category: 'product',
    iconName: 'git-pull-request',
  },
  {
    slug: 'product/diagramming-api',
    label: 'Diagramming API',
    tagline: 'Connect Schema AI to your data and workflows',
    category: 'product',
    iconName: 'code-2',
  },
  {
    slug: 'product/ai-documents',
    label: 'AI documents',
    tagline: 'Design docs and technical documentation',
    category: 'product',
    iconName: 'file-text',
  },
  {
    slug: 'product/integrations',
    label: 'Integrations',
    tagline: 'Confluence, Notion, VS Code, GitHub',
    category: 'product',
    iconName: 'plug',
  },
];

export const SCHEMA_SOLUTION_ENTRIES: SchemaMenuEntry[] = [
  {
    slug: 'solutions/enterprise-architects',
    label: 'Enterprise architects',
    tagline: 'Govern capability maps, standards, and target states',
    category: 'solutions',
    iconName: 'building-2',
  },
  {
    slug: 'solutions/solutions-architects',
    label: 'Solutions architects',
    tagline: 'Deliver crisp RFCs and customer architecture reviews',
    category: 'solutions',
    iconName: 'layers',
  },
  {
    slug: 'solutions/security-architects',
    label: 'Security architects',
    tagline: 'Model trust boundaries, auth flows, and threat checks',
    category: 'solutions',
    iconName: 'shield',
  },
  {
    slug: 'solutions/cloud-architects',
    label: 'Cloud architects',
    tagline: 'Design AWS, GCP, Azure, and Kubernetes topologies',
    category: 'solutions',
    iconName: 'cloud',
  },
  {
    slug: 'solutions/network-architects',
    label: 'Network architects',
    tagline: 'Document VPC peering, egress, and DNS routing',
    category: 'solutions',
    iconName: 'network',
  },
  {
    slug: 'solutions/technology-consultants',
    label: 'Technology consultants',
    tagline: 'Standardize discovery workshops and client handoffs',
    category: 'solutions',
    iconName: 'briefcase',
  },
];

export const SCHEMA_AGENT_ENTRIES: SchemaMenuEntry[] = [
  {
    slug: 'agent-integrations',
    label: 'Agent integrations',
    tagline: 'Expose live diagrams and governance tools to AI agents',
    category: 'agents',
    iconName: 'bot',
  },
  {
    slug: 'mcp-catalog',
    label: 'MCP client catalog',
    tagline: 'Ready configs for Claude, Cursor, VS Code, and Windsurf',
    category: 'agents',
    iconName: 'cpu',
  },
  {
    slug: 'docs/mcp',
    label: 'MCP documentation',
    tagline: 'Live JSON-RPC tool schemas from /api/mcp',
    category: 'agents',
    iconName: 'book-open',
  },
];

export const ALL_SCHEMA_MENU_ENTRIES: SchemaMenuEntry[] = [
  ...SCHEMA_PRODUCT_ENTRIES,
  ...SCHEMA_SOLUTION_ENTRIES,
  ...SCHEMA_AGENT_ENTRIES,
];

export interface SchemaSolutionDetail {
  slug: string;
  title: string;
  subtitle: string;
  workflows: string[];
  governanceChecks: string[];
  starterDsl: string;
}

export const SCHEMA_SOLUTION_DETAILS: Record<string, SchemaSolutionDetail> = {
  'solutions/enterprise-architects': {
    slug: 'solutions/enterprise-architects',
    title: 'Enterprise architects',
    subtitle: 'Align domain boundaries, canonical asset models, and multi-year target states in one versioned workspace.',
    workflows: [
      'Maintain a single asset model inventory across systems, owners, and SLAs',
      'Compare baseline vs. proposed target state inside structured RFC proposals',
      'Enforce deterministic review rules before executive sign-off',
    ],
    governanceChecks: [
      'Every core capability maps to an accountable owner team',
      'Deprecated platforms flag replacement dependencies',
      'Cross-domain integrations specify protocol and SLA tier',
    ],
    starterDsl: `title Enterprise Capability Map
Core Platform [color: white] {
  Identity [icon: lock]
  Catalog [icon: layers]
  Billing [icon: credit-card]
}
Consumers [color: white] {
  Web Portal [icon: globe]
  Partner API [icon: server]
}
Web Portal > Identity: OIDC
Web Portal > Catalog: GraphQL
Partner API > Billing: REST + mTLS`,
  },
  'solutions/solutions-architects': {
    slug: 'solutions/solutions-architects',
    title: 'Solutions architects',
    subtitle: 'Draft crystal-clear integration blueprints and technical specs side by side — with instant export for stakeholders.',
    workflows: [
      'Author living RFCs paired with crisp vector system diagrams',
      'Iterate live in split Document + Canvas view during stakeholder calls',
      'Publish Markdown specs to GitHub, Notion, or Confluence via real OAuth',
    ],
    governanceChecks: [
      'Explicit external dependencies and failure fallbacks documented',
      'API contract versioning and rate limits noted on ingress edges',
      'Clear rollout phases and rollback path inside proposal body',
    ],
    starterDsl: `title Customer Integration Blueprint
Edge [color: white] {
  API Gateway [icon: gateway]
}
Core [color: white] {
  Order Service [icon: server]
  Event Bus [icon: layers]
  Warehouse DB [icon: database]
}
API Gateway > Order Service: HTTPS
Order Service > Event Bus: OrderCreated
Event Bus > Warehouse DB: Async Sync`,
  },
  'solutions/security-architects': {
    slug: 'solutions/security-architects',
    title: 'Security architects',
    subtitle: 'Map trust boundaries, data classification, authentication hops, and webhook HMAC checks without visual noise.',
    workflows: [
      'Highlight public vs. internal trust zones using crisp flat boundaries',
      'Verify TLS/mTLS, OAuth PKCE, and HMAC signature flows across services',
      'Attach review comments directly to sensitive nodes or edges',
    ],
    governanceChecks: [
      'No direct public internet route to datastores or internal buses',
      'Secrets stored server-side or in environment variables only',
      'Every inbound webhook enforces HMAC-SHA256 verification',
    ],
    starterDsl: `title Trust Boundary Review
Public Zone [color: white] {
  Browser Client [icon: globe]
}
DMZ [color: white] {
  WAF / Ingress [icon: shield]
  OAuth Proxy [icon: lock]
}
Private Zone [color: white] {
  Core API [icon: server]
  Primary DB [icon: database]
}
Browser Client > WAF / Ingress: TLS 1.3
WAF / Ingress > OAuth Proxy: PKCE
OAuth Proxy > Core API: Signed JWT
Core API > Primary DB: mTLS`,
  },
  'solutions/cloud-architects': {
    slug: 'solutions/cloud-architects',
    title: 'Cloud architects',
    subtitle: 'Design crisp AWS, GCP, Azure, and Kubernetes topologies with bidirectional DSL sync and PR drift checks.',
    workflows: [
      'Generate or refine topologies from DSL, Mermaid, Terraform, or SQL',
      'Keep architecture diagrams updated automatically via Eraserbot PR monitors',
      'Export high-DPI SVG/PNG assets for design reviews and runbooks',
    ],
    governanceChecks: [
      'Multi-AZ redundancy on stateless compute and primary storage',
      'Managed backups and retention policies documented on data stores',
      'Private subnet isolation for worker queues and databases',
    ],
    starterDsl: `title Multi-Region Cloud Topology
Ingress [color: white] {
  Global CDN [icon: cloud]
  Load Balancer [icon: gateway]
}
Kubernetes Cluster [color: white] {
  API Pods [icon: server]
  Worker Pods [icon: cpu]
}
Data Tier [color: white] {
  Postgres Primary [icon: database]
  Redis Cache [icon: zap]
}
Global CDN > Load Balancer: HTTPS
Load Balancer > API Pods: gRPC
API Pods > Redis Cache: Read-through
API Pods > Postgres Primary: SQL`,
  },
  'solutions/network-architects': {
    slug: 'solutions/network-architects',
    title: 'Network architects',
    subtitle: 'Document VPC peering, ingress/egress gateways, DNS zones, and firewall policy paths with exact legibility.',
    workflows: [
      'Trace east-west and north-south traffic paths across subnets and regions',
      'Validate routing topology syntax programmatically via /api/diagramming/render',
      'Maintain clean monochrome schematics ready for NOC runbooks',
    ],
    governanceChecks: [
      'Explicit egress NAT path for outbound third-party webhooks',
      'Health probe routing separated from public traffic',
      'Zero unencrypted east-west hops across peering links',
    ],
    starterDsl: `title VPC Peering & Egress Topology
External [color: white] {
  DNS Resolver [icon: globe]
}
Prod VPC [color: white] {
  ALB [icon: gateway]
  App Subnet [icon: server]
  NAT Gateway [icon: network]
}
Data VPC [color: white] {
  Peered DB Subnet [icon: database]
}
DNS Resolver > ALB: Anycast
ALB > App Subnet: Internal TLS
App Subnet > Peered DB Subnet: VPC Peering
App Subnet > NAT Gateway: Outbound Egress`,
  },
  'solutions/technology-consultants': {
    slug: 'solutions/technology-consultants',
    title: 'Technology consultants',
    subtitle: 'Run fast discovery sessions, capture current vs. future state cleanly, and hand off portable open-format specs.',
    workflows: [
      'Start every engagement from a blank crisp canvas — zero clutter',
      'Deliver versioned Markdown RFCs alongside interactive board links',
      'Export portable JSON, Mermaid, SQL, and SVG so clients never feel locked in',
    ],
    governanceChecks: [
      'Clear ownership matrix included before handover',
      'Open-standard exports attached to final milestone delivery',
      'Key assumptions and cost drivers captured inside ADR log',
    ],
    starterDsl: `title Client Modernization Roadmap
Current State [color: white] {
  Monolith App [icon: server]
  Legacy DB [icon: database]
}
Target State [color: white] {
  Edge API [icon: gateway]
  Domain Services [icon: layers]
  Managed DB [icon: database]
}
Monolith App > Legacy DB: Direct SQL
Edge API > Domain Services: REST
Domain Services > Managed DB: Pooled`,
  },
};
