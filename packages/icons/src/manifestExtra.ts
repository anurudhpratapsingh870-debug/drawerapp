import type { SchemaIconMeta, SchemaIconPackId } from './manifest';

const ext = (
  id: string,
  name: string,
  category: SchemaIconPackId,
  tags: string[],
  accentColor: string,
  bodySvg: string,
  isMonochrome = false
): SchemaIconMeta => ({
  id,
  name,
  category,
  tags,
  isMonochrome,
  hasDarkVariant: false,
  viewBox: '0 0 24 24',
  bodySvg,
  accentColor,
});

const box = (color: string, inner: string) =>
  `<rect x="2.5" y="2.5" width="19" height="19" rx="3" fill="${color}18" stroke="${color}" stroke-width="1.5"/>${inner}`;

const badge = (color: string, label: string, fs = 7.2) =>
  `<rect x="2.5" y="2.5" width="19" height="19" rx="4" fill="${color}18" stroke="${color}" stroke-width="1.5"/><text x="12" y="14.6" text-anchor="middle" font-size="${fs}" font-weight="700" fill="${color}" font-family="ui-sans-serif,sans-serif">${label}</text>`;

const dbIcon = (color: string) =>
  `<ellipse cx="12" cy="6.5" rx="6.5" ry="2.4" fill="${color}22" stroke="${color}" stroke-width="1.6"/><path d="M5.5 6.5v11c0 1.3 2.9 2.4 6.5 2.4s6.5-1.1 6.5-2.4v-11M5.5 12c0 1.3 2.9 2.4 6.5 2.4s6.5-1.1 6.5-2.4" fill="none" stroke="${color}" stroke-width="1.6"/>`;

/**
 * Extended offline icon catalog (+122 crisp geometric vectors -> 192 total built-in icons)
 * spanning AWS, Azure, GCP, OCI, Kubernetes/CNCF, Databases, Messaging, Observability,
 * AI/LLM providers, Frameworks, DevOps, and Network/Security primitives.
 */
export const EXTENDED_SCHEMA_ICONS: SchemaIconMeta[] = [
  // ── AWS (+24 -> 34 total) ──────────────────────────────────────────────────
  ext('aws-eks', 'Amazon EKS', 'aws', ['aws', 'kubernetes', 'k8s', 'cluster'], '#ED7100', box('#ED7100', '<polygon points="12,6 17,9 17,15 12,18 7,15 7,9" fill="none" stroke="#ED7100" stroke-width="1.5"/><circle cx="12" cy="12" r="2" fill="#ED7100"/>')),
  ext('aws-ecs', 'Amazon ECS', 'aws', ['aws', 'container', 'docker', 'fargate'], '#ED7100', box('#ED7100', '<rect x="7" y="7" width="4.2" height="4.2" fill="#ED7100"/><rect x="12.8" y="7" width="4.2" height="4.2" fill="#ED7100"/><rect x="7" y="12.8" width="4.2" height="4.2" fill="#ED7100"/><rect x="12.8" y="12.8" width="4.2" height="4.2" fill="#ED710055" stroke="#ED7100" stroke-width="1.1"/>')),
  ext('aws-fargate', 'AWS Fargate', 'aws', ['aws', 'serverless', 'container'], '#ED7100', badge('#ED7100', 'FG', 7.5)),
  ext('aws-ecr', 'Amazon ECR', 'aws', ['aws', 'registry', 'docker', 'image'], '#ED7100', badge('#ED7100', 'ECR', 6.4)),
  ext('aws-sns', 'Amazon SNS', 'aws', ['aws', 'pubsub', 'topic', 'notify'], '#E7157B', box('#E7157B', '<circle cx="8" cy="12" r="2" fill="#E7157B"/><circle cx="16.5" cy="7.5" r="1.7" fill="#E7157B"/><circle cx="16.5" cy="12" r="1.7" fill="#E7157B"/><circle cx="16.5" cy="16.5" r="1.7" fill="#E7157B"/><path d="M10 11l4.8-2.8M10 12h4.8M10 13l4.8 2.8" stroke="#E7157B" stroke-width="1.2"/>')),
  ext('aws-eventbridge', 'EventBridge', 'aws', ['aws', 'event', 'bus', 'async'], '#E7157B', box('#E7157B', '<circle cx="12" cy="12" r="5" fill="none" stroke="#E7157B" stroke-width="1.5" stroke-dasharray="2.5 1.8"/><circle cx="12" cy="12" r="2" fill="#E7157B"/>')),
  ext('aws-kinesis', 'Amazon Kinesis', 'aws', ['aws', 'stream', 'analytics', 'kafka'], '#8C4FFF', box('#8C4FFF', '<path d="M5 8c5 0 7 8 14 8M5 12h14M5 16c5 0 7-8 14-8" fill="none" stroke="#8C4FFF" stroke-width="1.4" stroke-linecap="round"/>')),
  ext('aws-route53', 'Route 53', 'aws', ['aws', 'dns', 'domain', 'routing'], '#8C4FFF', badge('#8C4FFF', 'R53', 6.4)),
  ext('aws-alb', 'Elastic Load Balancer', 'aws', ['aws', 'elb', 'alb', 'nlb', 'lb'], '#8C4FFF', box('#8C4FFF', '<circle cx="7" cy="12" r="1.8" fill="#8C4FFF"/><circle cx="17" cy="7.5" r="1.5" fill="#8C4FFF"/><circle cx="17" cy="12" r="1.5" fill="#8C4FFF"/><circle cx="17" cy="16.5" r="1.5" fill="#8C4FFF"/><path d="M8.8 11.4L15.5 8M8.8 12h6.7M8.8 12.6L15.5 16" stroke="#8C4FFF" stroke-width="1.3"/>')),
  ext('aws-kms', 'AWS KMS', 'aws', ['aws', 'encryption', 'key', 'security'], '#DD344C', box('#DD344C', '<circle cx="9.5" cy="12" r="3" fill="none" stroke="#DD344C" stroke-width="1.5"/><path d="M12.5 12h6M16.5 12v2.5" stroke="#DD344C" stroke-width="1.5" stroke-linecap="round"/>')),
  ext('aws-iam', 'AWS IAM', 'aws', ['aws', 'identity', 'rbac', 'role'], '#DD344C', badge('#DD344C', 'IAM', 6.4)),
  ext('aws-secrets', 'Secrets Manager', 'aws', ['aws', 'vault', 'secret', 'password'], '#DD344C', badge('#DD344C', 'SEC', 6.4)),
  ext('aws-cognito', 'Amazon Cognito', 'aws', ['aws', 'auth', 'sso', 'oauth'], '#DD344C', box('#DD344C', '<circle cx="12" cy="9" r="2.6" fill="none" stroke="#DD344C" stroke-width="1.5"/><path d="M7.5 17.5a4.5 4.5 0 0 1 9 0" fill="none" stroke="#DD344C" stroke-width="1.5" stroke-linecap="round"/>')),
  ext('aws-cloudwatch', 'CloudWatch', 'aws', ['aws', 'logs', 'metrics', 'alarm'], '#E7157B', box('#E7157B', '<path d="M5.5 15l3.2-4 3 2.5 3.3-5 3.5 5" fill="none" stroke="#E7157B" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>')),
  ext('aws-aurora', 'Amazon Aurora', 'aws', ['aws', 'postgres', 'mysql', 'rds'], '#3B48CC', box('#3B48CC', '<ellipse cx="12" cy="8" rx="4.8" ry="1.8" fill="none" stroke="#3B48CC" stroke-width="1.5"/><path d="M7.2 8v8c0 1 2.1 1.8 4.8 1.8s4.8-.8 4.8-1.8V8" fill="none" stroke="#3B48CC" stroke-width="1.5"/>')),
  ext('aws-elasticache', 'ElastiCache', 'aws', ['aws', 'redis', 'memcached', 'cache'], '#3B48CC', badge('#3B48CC', 'EC', 7.2)),
  ext('aws-redshift', 'Redshift', 'aws', ['aws', 'warehouse', 'analytics', 'olap'], '#3B48CC', badge('#3B48CC', 'RS', 7.2)),
  ext('aws-opensearch', 'OpenSearch', 'aws', ['aws', 'search', 'elasticsearch', 'logs'], '#3B48CC', box('#3B48CC', '<circle cx="11" cy="11" r="4" fill="none" stroke="#3B48CC" stroke-width="1.5"/><path d="M14 14l4 4" stroke="#3B48CC" stroke-width="1.6" stroke-linecap="round"/>')),
  ext('aws-step-functions', 'Step Functions', 'aws', ['aws', 'workflow', 'orchestration'], '#E7157B', badge('#E7157B', 'SFN', 6.2)),
  ext('aws-efs', 'Amazon EFS', 'aws', ['aws', 'nfs', 'filesystem', 'storage'], '#3F8624', badge('#3F8624', 'EFS', 6.4)),
  ext('aws-ebs', 'Amazon EBS', 'aws', ['aws', 'disk', 'volume', 'block'], '#3F8624', badge('#3F8624', 'EBS', 6.4)),
  ext('aws-ses', 'Amazon SES', 'aws', ['aws', 'email', 'smtp', 'notify'], '#DD344C', badge('#DD344C', 'SES', 6.4)),
  ext('aws-sagemaker', 'SageMaker', 'aws', ['aws', 'ml', 'ai', 'training'], '#01A88D', badge('#01A88D', 'ML', 7.2)),
  ext('aws-bedrock', 'AWS Bedrock', 'aws', ['aws', 'llm', 'genai', 'ai'], '#01A88D', badge('#01A88D', 'AI', 7.6)),

  // ── AZURE (+14 -> 20 total) ────────────────────────────────────────────────
  ext('azure-vm', 'Azure VM', 'azure', ['azure', 'vm', 'compute'], '#0078D4', badge('#0078D4', 'VM', 7.2)),
  ext('azure-app-service', 'App Service', 'azure', ['azure', 'web', 'paas'], '#0078D4', badge('#0078D4', 'APP', 6.2)),
  ext('azure-cosmos', 'Cosmos DB', 'azure', ['azure', 'nosql', 'database'], '#0078D4', box('#0078D4', '<circle cx="12" cy="12" r="3" fill="#0078D4"/><ellipse cx="12" cy="12" rx="7" ry="2.7" transform="rotate(-25 12 12)" fill="none" stroke="#0078D4" stroke-width="1.3"/>')),
  ext('azure-service-bus', 'Service Bus', 'azure', ['azure', 'queue', 'messaging'], '#0078D4', badge('#0078D4', 'BUS', 6.2)),
  ext('azure-event-hub', 'Event Hubs', 'azure', ['azure', 'kafka', 'stream'], '#0078D4', badge('#0078D4', 'EVH', 6.2)),
  ext('azure-key-vault', 'Key Vault', 'azure', ['azure', 'secret', 'kms', 'security'], '#0078D4', badge('#0078D4', 'KV', 7.2)),
  ext('azure-apim', 'API Management', 'azure', ['azure', 'gateway', 'api'], '#0078D4', badge('#0078D4', 'API', 6.2)),
  ext('azure-front-door', 'Front Door', 'azure', ['azure', 'cdn', 'waf', 'edge'], '#0078D4', badge('#0078D4', 'AFD', 6.2)),
  ext('azure-redis', 'Cache for Redis', 'azure', ['azure', 'redis', 'cache'], '#0078D4', badge('#0078D4', 'RED', 6.2)),
  ext('azure-openai', 'Azure OpenAI', 'azure', ['azure', 'llm', 'ai', 'gpt'], '#0078D4', badge('#0078D4', 'OAI', 6.2)),
  ext('azure-monitor', 'Azure Monitor', 'azure', ['azure', 'logs', 'metrics', 'apm'], '#0078D4', badge('#0078D4', 'MON', 6.2)),
  ext('azure-acr', 'Container Registry', 'azure', ['azure', 'docker', 'registry'], '#0078D4', badge('#0078D4', 'ACR', 6.2)),
  ext('azure-synapse', 'Synapse Analytics', 'azure', ['azure', 'warehouse', 'olap'], '#0078D4', badge('#0078D4', 'SYN', 6.2)),
  ext('azure-app-gw', 'Application Gateway', 'azure', ['azure', 'lb', 'waf'], '#0078D4', badge('#0078D4', 'AGW', 6.0)),

  // ── GCP (+14 -> 20 total) ──────────────────────────────────────────────────
  ext('gcp-cloud-functions', 'Cloud Functions', 'gcp', ['gcp', 'serverless', 'faas'], '#1A73E8', badge('#1A73E8', 'FN', 7.2)),
  ext('gcp-compute', 'Compute Engine', 'gcp', ['gcp', 'vm', 'gce', 'compute'], '#1A73E8', badge('#1A73E8', 'GCE', 6.2)),
  ext('gcp-cloud-sql', 'Cloud SQL', 'gcp', ['gcp', 'postgres', 'mysql', 'sql'], '#1A73E8', dbIcon('#1A73E8')),
  ext('gcp-firestore', 'Firestore', 'gcp', ['gcp', 'nosql', 'firebase', 'db'], '#F59E0B', badge('#F59E0B', 'FS', 7.2)),
  ext('gcp-memorystore', 'Memorystore', 'gcp', ['gcp', 'redis', 'cache'], '#1A73E8', badge('#1A73E8', 'MS', 7.2)),
  ext('gcp-cloud-armor', 'Cloud Armor', 'gcp', ['gcp', 'waf', 'ddos', 'security'], '#1A73E8', box('#1A73E8', '<path d="M12 6l5 2v4c0 3-2 5-5 6.3C9 17 7 15 7 12V8l5-2Z" fill="none" stroke="#1A73E8" stroke-width="1.5"/>')),
  ext('gcp-cloud-cdn', 'Cloud CDN', 'gcp', ['gcp', 'cdn', 'edge', 'cache'], '#1A73E8', badge('#1A73E8', 'CDN', 6.2)),
  ext('gcp-cloud-lb', 'Cloud Load Balancer', 'gcp', ['gcp', 'lb', 'ingress'], '#1A73E8', badge('#1A73E8', 'LB', 7.2)),
  ext('gcp-iam', 'Cloud IAM', 'gcp', ['gcp', 'identity', 'rbac', 'auth'], '#1A73E8', badge('#1A73E8', 'IAM', 6.4)),
  ext('gcp-kms', 'Cloud KMS', 'gcp', ['gcp', 'encryption', 'key'], '#1A73E8', badge('#1A73E8', 'KMS', 6.2)),
  ext('gcp-vertex', 'Vertex AI', 'gcp', ['gcp', 'ai', 'ml', 'gemini'], '#1A73E8', badge('#1A73E8', 'VTX', 6.2)),
  ext('gcp-dataflow', 'Dataflow', 'gcp', ['gcp', 'etl', 'stream', 'beam'], '#1A73E8', badge('#1A73E8', 'DF', 7.2)),
  ext('gcp-artifact', 'Artifact Registry', 'gcp', ['gcp', 'docker', 'registry'], '#1A73E8', badge('#1A73E8', 'AR', 7.2)),
  ext('gcp-logging', 'Cloud Logging', 'gcp', ['gcp', 'logs', 'observability'], '#1A73E8', badge('#1A73E8', 'LOG', 6.2)),

  // ── OCI (+6 -> 10 total) ───────────────────────────────────────────────────
  ext('oci-oke', 'OCI OKE', 'oci', ['oci', 'kubernetes', 'k8s'], '#C74634', badge('#C74634', 'OKE', 6.2)),
  ext('oci-lb', 'OCI Load Balancer', 'oci', ['oci', 'lb', 'network'], '#C74634', badge('#C74634', 'LB', 7.2)),
  ext('oci-waf', 'OCI WAF', 'oci', ['oci', 'firewall', 'security'], '#C74634', badge('#C74634', 'WAF', 6.2)),
  ext('oci-functions', 'OCI Functions', 'oci', ['oci', 'serverless'], '#C74634', badge('#C74634', 'FN', 7.2)),
  ext('oci-streaming', 'OCI Streaming', 'oci', ['oci', 'kafka', 'events'], '#C74634', badge('#C74634', 'STR', 6.2)),
  ext('oci-vault', 'OCI Vault', 'oci', ['oci', 'kms', 'secret'], '#C74634', badge('#C74634', 'VLT', 6.2)),

  // ── KUBERNETES / CNCF (+12 -> 18 total) ────────────────────────────────────
  ext('k8s-statefulset', 'StatefulSet', 'k8s', ['k8s', 'stateful', 'db'], '#326CE5', badge('#326CE5', 'STS', 6.2)),
  ext('k8s-daemonset', 'DaemonSet', 'k8s', ['k8s', 'agent', 'node'], '#326CE5', badge('#326CE5', 'DS', 7.2)),
  ext('k8s-job', 'Job / CronJob', 'k8s', ['k8s', 'batch', 'cron'], '#326CE5', badge('#326CE5', 'JOB', 6.2)),
  ext('k8s-secret', 'K8s Secret', 'k8s', ['k8s', 'secret', 'env'], '#326CE5', badge('#326CE5', 'SEC', 6.2)),
  ext('k8s-namespace', 'Namespace', 'k8s', ['k8s', 'ns', 'isolation'], '#326CE5', badge('#326CE5', 'NS', 7.2)),
  ext('k8s-hpa', 'Autoscaler (HPA)', 'k8s', ['k8s', 'scale', 'hpa'], '#326CE5', badge('#326CE5', 'HPA', 6.2)),
  ext('k8s-helm', 'Helm', 'k8s', ['cncf', 'chart', 'deploy'], '#0F1689', badge('#0F1689', 'HLM', 6.0)),
  ext('k8s-istio', 'Istio Mesh', 'k8s', ['cncf', 'mesh', 'mtls', 'envoy'], '#466BB0', badge('#466BB0', 'IST', 6.2)),
  ext('k8s-envoy', 'Envoy Proxy', 'k8s', ['cncf', 'proxy', 'edge'], '#AC6199', badge('#AC6199', 'ENV', 6.2)),
  ext('k8s-argocd', 'Argo CD', 'k8s', ['cncf', 'gitops', 'cd'], '#EF7B4D', badge('#EF7B4D', 'ARG', 6.2)),
  ext('k8s-otel', 'OpenTelemetry', 'k8s', ['cncf', 'trace', 'metrics'], '#4F46E5', badge('#4F46E5', 'OTL', 6.2)),
  ext('k8s-etcd', 'etcd', 'k8s', ['cncf', 'kv', 'control-plane'], '#419EDA', badge('#419EDA', 'ETC', 6.2)),

  // ── TECH LOGOS: DBs, Messaging, Observability, AI, Frameworks (+44 -> 56) ─
  ext('mysql', 'MySQL', 'tech-logos', ['sql', 'db', 'database'], '#00758F', dbIcon('#00758F')),
  ext('mongodb', 'MongoDB', 'tech-logos', ['nosql', 'document', 'db'], '#10AA50', dbIcon('#10AA50')),
  ext('sqlite', 'SQLite', 'tech-logos', ['sql', 'embedded', 'db'], '#003B57', dbIcon('#003B57')),
  ext('clickhouse', 'ClickHouse', 'tech-logos', ['olap', 'analytics', 'db'], '#D97706', badge('#D97706', 'CH', 7.2)),
  ext('elasticsearch', 'Elasticsearch', 'tech-logos', ['search', 'logs', 'elastic'], '#00BFB3', badge('#00BFB3', 'ES', 7.2)),
  ext('cassandra', 'Cassandra', 'tech-logos', ['nosql', 'distributed', 'db'], '#1287B1', dbIcon('#1287B1')),
  ext('neo4j', 'Neo4j', 'tech-logos', ['graph', 'cypher', 'db'], '#018BFF', badge('#018BFF', 'N4J', 6.2)),
  ext('supabase', 'Supabase', 'tech-logos', ['postgres', 'auth', 'baas'], '#3ECF8E', badge('#3ECF8E', 'SB', 7.2)),
  ext('planetscale', 'PlanetScale', 'tech-logos', ['mysql', 'vitess', 'db'], '#171717', badge('#171717', 'PS', 7.2)),
  ext('pinecone', 'Pinecone', 'tech-logos', ['vector', 'rag', 'ai'], '#1C1C1C', badge('#1C1C1C', 'PIN', 6.2)),
  ext('qdrant', 'Qdrant', 'tech-logos', ['vector', 'embeddings', 'ai'], '#DC244C', badge('#DC244C', 'QD', 7.2)),
  ext('snowflake', 'Snowflake', 'tech-logos', ['warehouse', 'olap', 'data'], '#29B5E8', badge('#29B5E8', 'SF', 7.2)),
  ext('databricks', 'Databricks', 'tech-logos', ['lakehouse', 'spark', 'ml'], '#FF3621', badge('#FF3621', 'DBX', 6.0)),
  ext('dbt', 'dbt', 'tech-logos', ['analytics', 'sql', 'transform'], '#FF694B', badge('#FF694B', 'dbt', 7.2)),
  ext('airflow', 'Apache Airflow', 'tech-logos', ['etl', 'dag', 'workflow'], '#017CEE', badge('#017CEE', 'DAG', 6.0)),
  ext('rabbitmq', 'RabbitMQ', 'tech-logos', ['amqp', 'queue', 'broker'], '#FF6600', badge('#FF6600', 'RMQ', 6.0)),
  ext('nats', 'NATS', 'tech-logos', ['messaging', 'pubsub', 'cncf'], '#27AAE1', badge('#27AAE1', 'NAT', 6.0)),
  ext('temporal', 'Temporal', 'tech-logos', ['workflow', 'durable', 'saga'], '#18181B', badge('#18181B', 'TMP', 6.0)),
  ext('prometheus', 'Prometheus', 'tech-logos', ['metrics', 'alert', 'cncf'], '#E6522C', badge('#E6522C', 'PRM', 6.0)),
  ext('grafana', 'Grafana', 'tech-logos', ['dashboard', 'metrics', 'logs'], '#F46800', badge('#F46800', 'GRF', 6.0)),
  ext('datadog', 'Datadog', 'tech-logos', ['apm', 'logs', 'metrics'], '#632CA6', badge('#632CA6', 'DD', 7.2)),
  ext('sentry', 'Sentry', 'tech-logos', ['errors', 'trace', 'apm'], '#362D59', badge('#362D59', 'SNT', 6.0)),
  ext('pagerduty', 'PagerDuty', 'tech-logos', ['oncall', 'alert', 'incident'], '#06AC38', badge('#06AC38', 'PD', 7.2)),
  ext('terraform', 'Terraform', 'tech-logos', ['iac', 'hcl', 'infra'], '#7B42BC', badge('#7B42BC', 'TF', 7.2)),
  ext('ansible', 'Ansible', 'tech-logos', ['iac', 'config', 'ops'], '#EE0000', badge('#EE0000', 'ANS', 6.0)),
  ext('pulumi', 'Pulumi', 'tech-logos', ['iac', 'cloud', 'ts'], '#8A3391', badge('#8A3391', 'PLM', 6.0)),
  ext('gitlab', 'GitLab', 'tech-logos', ['git', 'ci', 'devops'], '#FC6D26', badge('#FC6D26', 'GL', 7.2)),
  ext('jenkins', 'Jenkins', 'tech-logos', ['ci', 'pipeline', 'build'], '#D24939', badge('#D24939', 'JNK', 6.0)),
  ext('vault', 'HashiCorp Vault', 'tech-logos', ['secret', 'kms', 'security'], '#171717', badge('#171717', 'VLT', 6.0)),
  ext('nginx', 'NGINX', 'tech-logos', ['proxy', 'ingress', 'http'], '#009639', badge('#009639', 'NGX', 6.0)),
  ext('caddy', 'Caddy', 'tech-logos', ['proxy', 'tls', 'http'], '#1F88C0', badge('#1F88C0', 'CDY', 6.0)),
  ext('cloudflare', 'Cloudflare', 'tech-logos', ['cdn', 'waf', 'workers'], '#F38020', badge('#F38020', 'CF', 7.2)),
  ext('vercel', 'Vercel', 'tech-logos', ['hosting', 'edge', 'nextjs'], '#171717', box('#171717', '<polygon points="12,6.5 18,16.5 6,16.5" fill="#171717"/>')),
  ext('nextjs', 'Next.js', 'tech-logos', ['react', 'ssr', 'web'], '#171717', badge('#171717', 'N', 9.0)),
  ext('vue', 'Vue.js', 'tech-logos', ['frontend', 'spa', 'js'], '#42B883', badge('#42B883', 'VUE', 6.0)),
  ext('svelte', 'Svelte', 'tech-logos', ['frontend', 'compiler', 'web'], '#FF3E00', badge('#FF3E00', 'SVT', 6.0)),
  ext('rust', 'Rust', 'tech-logos', ['systems', 'wasm', 'api'], '#CE422B', badge('#CE422B', 'RS', 7.2)),
  ext('java', 'Java', 'tech-logos', ['spring', 'jvm', 'backend'], '#007396', badge('#007396', 'JVM', 6.0)),
  ext('openai', 'OpenAI', 'tech-logos', ['llm', 'gpt', 'ai', 'agent'], '#10A37F', badge('#10A37F', 'GPT', 6.0)),
  ext('anthropic', 'Anthropic Claude', 'tech-logos', ['llm', 'claude', 'ai'], '#C6613F', badge('#C6613F', 'CLD', 6.0)),
  ext('gemini', 'Google Gemini', 'tech-logos', ['llm', 'ai', 'multimodal'], '#1A73E8', badge('#1A73E8', 'GMN', 6.0)),
  ext('auth0', 'Auth0', 'tech-logos', ['sso', 'oauth', 'oidc'], '#EB5424', badge('#EB5424', 'A0', 7.2)),
  ext('okta', 'Okta', 'tech-logos', ['sso', 'saml', 'scim'], '#007DC1', badge('#007DC1', 'OKT', 6.0)),
  ext('slack', 'Slack', 'tech-logos', ['chat', 'notify', 'webhook'], '#4A154B', badge('#4A154B', 'SLK', 6.0)),
  ext('notion', 'Notion', 'tech-logos', ['docs', 'wiki', 'rfc'], '#171717', badge('#171717', 'N', 8.5)),
  ext('confluence', 'Confluence', 'tech-logos', ['docs', 'wiki', 'atlassian'], '#0052CC', badge('#0052CC', 'CFN', 6.0)),
  ext('linear', 'Linear', 'tech-logos', ['issues', 'plan', 'roadmap'], '#5E6AD2', badge('#5E6AD2', 'LNR', 6.0)),
  ext('jira', 'Jira', 'tech-logos', ['issues', 'atlassian', 'sprint'], '#0052CC', badge('#0052CC', 'JRA', 6.0)),

  // ── NETWORK (+8 -> 14 total) ───────────────────────────────────────────────
  ext('net-vpn', 'VPN Gateway', 'network', ['vpn', 'ipsec', 'tunnel'], '#049FD9', badge('#049FD9', 'VPN', 6.0)),
  ext('net-nat', 'NAT Gateway', 'network', ['nat', 'egress', 'subnet'], '#049FD9', badge('#049FD9', 'NAT', 6.0)),
  ext('net-dns', 'DNS Server', 'network', ['dns', 'bind', 'resolver'], '#0D9488', badge('#0D9488', 'DNS', 6.0)),
  ext('net-cdn', 'CDN Edge', 'network', ['cdn', 'pop', 'edge'], '#0D9488', badge('#0D9488', 'CDN', 6.0)),
  ext('net-proxy', 'Reverse Proxy', 'network', ['proxy', 'tls', 'http'], '#049FD9', badge('#049FD9', 'PRX', 6.0)),
  ext('net-bastion', 'Bastion Host', 'network', ['ssh', 'jump', 'security'], '#DC2626', badge('#DC2626', 'SSH', 6.0)),
  ext('net-peering', 'VPC Peering', 'network', ['mesh', 'transit', 'link'], '#7C3AED', badge('#7C3AED', 'PER', 6.0)),
  ext('net-waf', 'WAF Appliance', 'network', ['waf', 'firewall', 'ddos'], '#DC2626', badge('#DC2626', 'WAF', 6.0)),
];
