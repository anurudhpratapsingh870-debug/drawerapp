import {
  CanvasGridStyle,
  ExcalidrawElement,
  PortSide,
} from '../types/excalidraw';
import { createExcalidrawElement, getNormalizedBounds } from './excalidrawEngine';

export type CanvasTemplateCategory =
  | 'blank'
  | 'sketch'
  | 'workshop'
  | 'architecture'
  | 'flowchart'
  | 'data'
  | 'engineering'
  | 'planning'
  | 'custom';

export type CanvasTemplateFilterCategory =
  | 'all'
  | 'sketch'
  | 'workshop'
  | 'architect'
  | 'featured'
  | 'favorites'
  | 'recent'
  | 'custom'
  | 'architecture'
  | 'flowchart'
  | 'data'
  | 'engineering'
  | 'planning';

export type BuiltInTemplateId =
  | 'blank'
  | 'sketch-mind-map'
  | 'sketch-mobile-storyboard'
  | 'sketch-concept-notes'
  | 'workshop-sprint-retro'
  | 'workshop-brainstorm-voting'
  | 'workshop-impact-effort'
  | 'workshop-customer-journey'
  | 'arch-microservices'
  | 'arch-event-pipeline'
  | 'arch-rag-ai'
  | 'arch-multi-region'
  | 'arch-c4-container'
  | 'flow-auth-onboarding'
  | 'flow-cicd-release'
  | 'flow-incident-triage'
  | 'flow-payment-checkout'
  | 'flow-swimlane-order'
  | 'data-er-schema'
  | 'data-etl-warehouse'
  | 'data-dfd-level1'
  | 'eng-uml-sequence'
  | 'eng-state-machine'
  | 'eng-k8s-deployment'
  | 'plan-arch-review'
  | 'plan-product-roadmap'
  | 'plan-sprint-retro'
  | 'plan-impact-effort';

export type CanvasTemplateId = BuiltInTemplateId | (string & {});

export type TemplateStartVariant = 'populated' | 'skeleton';

export interface CanvasTemplateDefinition {
  id: CanvasTemplateId;
  title: string;
  defaultCanvasTitle: string;
  category: CanvasTemplateCategory;
  categoryLabel: string;
  subcategory: string;
  description: string;
  tags: string[];
  synonyms: string[];
  featured?: boolean;
  author: string;
  isCustom?: boolean;
  createdAt?: string;
  mermaidSource?: string;
  recommendedGridStyle: CanvasGridStyle;
  buildElements: () => ExcalidrawElement[];
  previewElements: ExcalidrawElement[];
}

export interface StoredCustomTemplate {
  id: string;
  title: string;
  defaultCanvasTitle: string;
  category: Exclude<CanvasTemplateCategory, 'blank' | 'custom'>;
  subcategory: string;
  description: string;
  tags: string[];
  recommendedGridStyle: CanvasGridStyle;
  createdAt: string;
  elements: ExcalidrawElement[];
}

export interface TemplatePreviewSummary {
  totalElements: number;
  nodeCount: number;
  connectorCount: number;
  frameCount: number;
}

export interface InstantiatedTemplateResult {
  templateId: CanvasTemplateId;
  defaultTitle: string;
  tags: string[];
  gridStyle: CanvasGridStyle;
  elements: ExcalidrawElement[];
}

export interface TemplatePreferences {
  favoriteIds: string[];
  recentIds: string[];
}

export const CATEGORY_LABELS: Record<CanvasTemplateCategory, string> = {
  blank: 'Blank',
  sketch: 'Sketch & Ideation',
  workshop: 'Workshop & Collaboration',
  architecture: 'System Architecture',
  flowchart: 'Flowcharts & Processes',
  data: 'Data & Database',
  engineering: 'Software Engineering',
  planning: 'Planning & Strategy',
  custom: 'Custom Template',
};

const STORAGE_KEY_TEMPLATE_PREFS = 'velum_template_studio_prefs_v1';
const STORAGE_KEY_CUSTOM_TEMPLATES = 'velum_custom_templates_v1';
const MAX_RECENT_TEMPLATES = 8;
const MAX_CUSTOM_TEMPLATES = 24;

interface NodeAnchor {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

function getPortCoordinates(node: NodeAnchor, port: PortSide): { x: number; y: number } {
  switch (port) {
    case 'top':
      return { x: node.x + node.width / 2, y: node.y };
    case 'bottom':
      return { x: node.x + node.width / 2, y: node.y + node.height };
    case 'left':
      return { x: node.x, y: node.y + node.height / 2 };
    case 'right':
      return { x: node.x + node.width, y: node.y + node.height / 2 };
    case 'center':
    default:
      return { x: node.x + node.width / 2, y: node.y + node.height / 2 };
  }
}

function makeBoundArrow(
  id: string,
  from: NodeAnchor,
  fromPort: PortSide,
  to: NodeAnchor,
  toPort: PortSide,
  options: {
    text?: string;
    strokeColor?: string;
    strokeStyle?: 'solid' | 'dashed' | 'dotted';
    arrowRouting?: 'straight' | 'curved' | 'elbow';
    startArrowhead?: ExcalidrawElement['startArrowhead'];
    endArrowhead?: ExcalidrawElement['endArrowhead'];
    strokeWidth?: number;
    roughness?: ExcalidrawElement['roughness'];
    fontFamily?: ExcalidrawElement['fontFamily'];
    fontSize?: number;
    animatedFlow?: boolean;
  } = {}
): ExcalidrawElement {
  const start = getPortCoordinates(from, fromPort);
  const end = getPortCoordinates(to, toPort);
  const gap = 4;

  const startOffset =
    fromPort === 'right'
      ? { x: gap, y: 0 }
      : fromPort === 'left'
      ? { x: -gap, y: 0 }
      : fromPort === 'bottom'
      ? { x: 0, y: gap }
      : fromPort === 'top'
      ? { x: 0, y: -gap }
      : { x: 0, y: 0 };

  const endOffset =
    toPort === 'left'
      ? { x: -gap, y: 0 }
      : toPort === 'right'
      ? { x: gap, y: 0 }
      : toPort === 'top'
      ? { x: 0, y: -gap }
      : toPort === 'bottom'
      ? { x: 0, y: gap }
      : { x: 0, y: 0 };

  const x1 = Math.round(start.x + startOffset.x);
  const y1 = Math.round(start.y + startOffset.y);
  const x2 = Math.round(end.x + endOffset.x);
  const y2 = Math.round(end.y + endOffset.y);
  const dx = x2 - x1;
  const dy = y2 - y1;

  return createExcalidrawElement({
    id,
    type: 'arrow',
    x: x1,
    y: y1,
    width: dx,
    height: dy,
    points: [
      { x: 0, y: 0 },
      { x: dx, y: dy },
    ],
    text: options.text ?? '',
    strokeColor: options.strokeColor ?? '#94A3B8',
    strokeWidth: options.strokeWidth ?? 1.5,
    strokeStyle: options.strokeStyle ?? 'solid',
    arrowRouting: options.arrowRouting ?? 'straight',
    roughness: options.roughness ?? 0,
    fontFamily: options.fontFamily ?? 2,
    fontSize: options.fontSize ?? 12,
    animatedFlow: options.animatedFlow ?? false,
    startBinding: { elementId: from.id, focus: 0, gap, port: fromPort },
    endBinding: { elementId: to.id, focus: 0, gap, port: toPort },
    startArrowhead: options.startArrowhead ?? null,
    endArrowhead: options.endArrowhead !== undefined ? options.endArrowhead : 'arrow',
  });
}

/* ============================================================================
 * 1. SYSTEM ARCHITECTURE TEMPLATES (5)
 * ============================================================================ */

function buildMicroservicesArchitecture(): ExcalidrawElement[] {
  const vpcZone = createExcalidrawElement({
    id: 'arch_ms_vpc',
    type: 'rectangle',
    shapeVariant: 'vpc-boundary',
    x: 292,
    y: 66,
    width: 790,
    height: 368,
    text: 'Production VPC · Private Mesh (us-east-1)',
    strokeColor: '#93C5FD',
    backgroundColor: 'rgba(37, 99, 235, 0.03)',
    textColor: '#1D4ED8',
    fillStyle: 'solid',
    strokeWidth: 1.25,
    strokeStyle: 'dashed',
    roughness: 0,
    borderRadius: 10,
    fontFamily: 3,
    fontSize: 12,
    roleLayer: 'VPC · Security Zone',
  });
  const edge = createExcalidrawElement({
    id: 'arch_ms_edge',
    type: 'rectangle',
    shapeVariant: 'c4-container',
    x: 64,
    y: 196,
    width: 184,
    height: 86,
    text: 'Edge CDN & WAF',
    subtitle: 'Cloudflare · TLS 1.3',
    roleLayer: 'Edge Layer',
    slaMetric: '99.99% SLA',
    iconKey: 'cloud',
    strokeColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    textColor: '#0F172A',
    fillStyle: 'solid',
    strokeWidth: 1,
    roughness: 0,
    borderRadius: 10,
  });
  const gateway = createExcalidrawElement({
    id: 'arch_ms_gw',
    type: 'rectangle',
    shapeVariant: 'c4-container',
    x: 326,
    y: 192,
    width: 196,
    height: 92,
    text: 'API Gateway',
    subtitle: 'Envoy · JWT / Rate Limit',
    roleLayer: 'Ingress',
    slaMetric: 'p99 < 12ms',
    iconKey: 'gateway',
    strokeColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    textColor: '#0F172A',
    fillStyle: 'solid',
    strokeWidth: 1,
    roughness: 0,
    borderRadius: 10,
  });
  const appSvc = createExcalidrawElement({
    id: 'arch_ms_app',
    type: 'rectangle',
    shapeVariant: 'c4-container',
    x: 594,
    y: 108,
    width: 204,
    height: 92,
    text: 'Core Orders API',
    subtitle: 'Go 1.23 · gRPC',
    roleLayer: 'Microservice',
    slaMetric: 'p99 < 20ms',
    iconKey: 'service',
    strokeColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    textColor: '#0F172A',
    fillStyle: 'solid',
    strokeWidth: 1,
    roughness: 0,
    borderRadius: 10,
  });
  const kafka = createExcalidrawElement({
    id: 'arch_ms_kafka',
    type: 'rectangle',
    shapeVariant: 'c4-container',
    x: 594,
    y: 288,
    width: 204,
    height: 92,
    text: 'Kafka Event Mesh',
    subtitle: 'MSK · 12 Partitions',
    roleLayer: 'Event Bus',
    slaMetric: 'At-least-once',
    iconKey: 'queue',
    strokeColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    textColor: '#0F172A',
    fillStyle: 'solid',
    strokeWidth: 1,
    roughness: 0,
    borderRadius: 10,
  });
  const cache = createExcalidrawElement({
    id: 'arch_ms_cache',
    type: 'rectangle',
    shapeVariant: 'c4-container',
    x: 874,
    y: 108,
    width: 184,
    height: 90,
    text: 'Redis Cache',
    subtitle: 'Cluster · Sub-ms',
    roleLayer: 'Cache Tier',
    slaMetric: 'p99 < 2ms',
    iconKey: 'cache',
    strokeColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    textColor: '#0F172A',
    fillStyle: 'solid',
    strokeWidth: 1,
    roughness: 0,
    borderRadius: 10,
  });
  const primaryDb = createExcalidrawElement({
    id: 'arch_ms_db',
    type: 'rectangle',
    shapeVariant: 'c4-container',
    x: 874,
    y: 288,
    width: 184,
    height: 90,
    text: 'PostgreSQL 16',
    subtitle: 'Primary + Read Replicas',
    roleLayer: 'Data Store',
    slaMetric: 'Multi-AZ',
    iconKey: 'database',
    strokeColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    textColor: '#0F172A',
    fillStyle: 'solid',
    strokeWidth: 1,
    roughness: 0,
    borderRadius: 10,
  });

  return [
    vpcZone,
    edge,
    gateway,
    appSvc,
    kafka,
    cache,
    primaryDb,
    makeBoundArrow('arch_ms_e1', edge, 'right', gateway, 'left', {
      text: 'HTTPS / TLS',
      strokeColor: '#94A3B8',
      strokeWidth: 1.5,
      arrowRouting: 'elbow',
      roughness: 0,
      fontFamily: 3,
      fontSize: 11,
    }),
    makeBoundArrow('arch_ms_e2', gateway, 'right', appSvc, 'left', {
      text: 'gRPC',
      strokeColor: '#94A3B8',
      strokeWidth: 1.5,
      arrowRouting: 'elbow',
      roughness: 0,
      fontFamily: 3,
      fontSize: 11,
    }),
    makeBoundArrow('arch_ms_e3', gateway, 'right', kafka, 'left', {
      text: 'Kafka Events',
      strokeColor: '#94A3B8',
      strokeWidth: 1.5,
      arrowRouting: 'elbow',
      animatedFlow: false,
      roughness: 0,
      fontFamily: 3,
      fontSize: 11,
    }),
    makeBoundArrow('arch_ms_e4', appSvc, 'right', cache, 'left', {
      text: 'RESP / Read',
      strokeColor: '#94A3B8',
      strokeWidth: 1.5,
      arrowRouting: 'elbow',
      roughness: 0,
      fontFamily: 3,
      fontSize: 11,
    }),
    makeBoundArrow('arch_ms_e5', appSvc, 'bottom', kafka, 'top', {
      text: 'Outbox CDC',
      strokeColor: '#94A3B8',
      strokeWidth: 1.5,
      arrowRouting: 'elbow',
      strokeStyle: 'dashed',
      roughness: 0,
      fontFamily: 3,
      fontSize: 11,
    }),
    makeBoundArrow('arch_ms_e6', kafka, 'right', primaryDb, 'left', {
      text: 'SQL Sink',
      strokeColor: '#94A3B8',
      strokeWidth: 1.5,
      arrowRouting: 'elbow',
      roughness: 0,
      fontFamily: 3,
      fontSize: 11,
    }),
  ];
}

function buildEventDrivenPipeline(): ExcalidrawElement[] {
  const producers = createExcalidrawElement({
    id: 'arch_ev_prod',
    type: 'rectangle',
    x: 105,
    y: 195,
    width: 165,
    height: 86,
    text: 'Web, Mobile\n& IoT Events',
    strokeColor: '#1b43c6',
    backgroundColor: '#dbe7ff',
    fillStyle: 'gradient',
  });
  const ingest = createExcalidrawElement({
    id: 'arch_ev_ingest',
    type: 'rectangle',
    x: 335,
    y: 195,
    width: 165,
    height: 86,
    text: 'Event Ingestion\n& Schema Gate',
    strokeColor: '#b86a12',
    backgroundColor: '#fef1d6',
    fillStyle: 'gradient',
  });
  const broker = createExcalidrawElement({
    id: 'arch_ev_broker',
    type: 'ellipse',
    x: 565,
    y: 193,
    width: 185,
    height: 90,
    text: 'Kafka Topic Bus\n(Partitioned)',
    strokeColor: '#0e7750',
    backgroundColor: '#d7f4e6',
    fillStyle: 'hachure',
  });
  const streamProc = createExcalidrawElement({
    id: 'arch_ev_stream',
    type: 'rectangle',
    x: 825,
    y: 108,
    width: 195,
    height: 82,
    text: 'Stream Workers\n& Alerting',
    strokeColor: '#d63b22',
    backgroundColor: '#fde2e2',
    fillStyle: 'gradient',
  });
  const warehouse = createExcalidrawElement({
    id: 'arch_ev_wh',
    type: 'rectangle',
    shapeVariant: 'cylinder',
    x: 825,
    y: 280,
    width: 195,
    height: 86,
    text: 'Analytics Lake\n& BI Warehouse',
    strokeColor: '#2b303a',
    backgroundColor: '#eaece8',
    fillStyle: 'hachure',
  });

  return [
    createExcalidrawElement({
      id: 'arch_ev_frame',
      type: 'frame',
      x: 70,
      y: 62,
      width: 990,
      height: 345,
      frameName: 'Event-Driven Streaming Pipeline',
      slideOrder: 1,
      strokeColor: '#767f88',
      backgroundColor: 'transparent',
    }),
    producers,
    ingest,
    broker,
    streamProc,
    warehouse,
    makeBoundArrow('arch_ev_e1', producers, 'right', ingest, 'left', {
      text: 'JSON',
      strokeColor: '#1b43c6',
    }),
    makeBoundArrow('arch_ev_e2', ingest, 'right', broker, 'left', {
      text: 'Publish',
      strokeColor: '#b86a12',
    }),
    makeBoundArrow('arch_ev_e3', broker, 'right', streamProc, 'left', {
      text: 'Sub',
      strokeColor: '#d63b22',
    }),
    makeBoundArrow('arch_ev_e4', broker, 'right', warehouse, 'left', {
      text: 'Batch Sink',
      strokeColor: '#0e7750',
    }),
  ];
}

function buildRagAiArchitecture(): ExcalidrawElement[] {
  const client = createExcalidrawElement({
    id: 'arch_ai_client',
    type: 'rectangle',
    shapeVariant: 'c4-container',
    x: 74,
    y: 192,
    width: 196,
    height: 92,
    text: 'Workspace Prompt UI',
    subtitle: 'Next.js · SSE Stream',
    roleLayer: 'Client',
    slaMetric: 'TTFT < 400ms',
    iconKey: 'browser',
    strokeColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    textColor: '#0F172A',
    fillStyle: 'solid',
    strokeWidth: 1,
    roughness: 0,
    borderRadius: 10,
  });
  const orchestrator = createExcalidrawElement({
    id: 'arch_ai_orch',
    type: 'rectangle',
    shapeVariant: 'c4-container',
    x: 342,
    y: 192,
    width: 204,
    height: 92,
    text: 'RAG Router & Guardrails',
    subtitle: 'Python · FastAPI',
    roleLayer: 'Orchestrator',
    slaMetric: 'PII Redaction',
    iconKey: 'gateway',
    strokeColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    textColor: '#0F172A',
    fillStyle: 'solid',
    strokeWidth: 1,
    roughness: 0,
    borderRadius: 10,
  });
  const vectorDb = createExcalidrawElement({
    id: 'arch_ai_vec',
    type: 'rectangle',
    shapeVariant: 'c4-container',
    x: 624,
    y: 102,
    width: 196,
    height: 92,
    text: 'Vector Index',
    subtitle: 'pgvector · HNSW 1536d',
    roleLayer: 'Retrieval',
    slaMetric: 'Top-K < 18ms',
    iconKey: 'database',
    strokeColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    textColor: '#0F172A',
    fillStyle: 'solid',
    strokeWidth: 1,
    roughness: 0,
    borderRadius: 10,
  });
  const llm = createExcalidrawElement({
    id: 'arch_ai_llm',
    type: 'rectangle',
    shapeVariant: 'c4-container',
    x: 624,
    y: 284,
    width: 196,
    height: 92,
    text: 'Model Inference Pool',
    subtitle: 'vLLM · Structured JSON',
    roleLayer: 'Inference',
    slaMetric: '99.95% SLA',
    iconKey: 'service',
    strokeColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    textColor: '#0F172A',
    fillStyle: 'solid',
    strokeWidth: 1,
    roughness: 0,
    borderRadius: 10,
  });
  const evals = createExcalidrawElement({
    id: 'arch_ai_eval',
    type: 'rectangle',
    shapeVariant: 'c4-container',
    x: 896,
    y: 192,
    width: 196,
    height: 92,
    text: 'Eval & Trace Ledger',
    subtitle: 'OpenTelemetry · ClickHouse',
    roleLayer: 'Observability',
    slaMetric: '100% Sampled',
    iconKey: 'analytics',
    strokeColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    textColor: '#0F172A',
    fillStyle: 'solid',
    strokeWidth: 1,
    roughness: 0,
    borderRadius: 10,
  });

  return [
    createExcalidrawElement({
      id: 'arch_ai_frame',
      type: 'rectangle',
      shapeVariant: 'vpc-boundary',
      x: 308,
      y: 60,
      width: 814,
      height: 356,
      text: 'AI RAG Inference Pipeline · Managed Inference Plane',
      strokeColor: '#93C5FD',
      backgroundColor: 'rgba(37, 99, 235, 0.03)',
      textColor: '#1D4ED8',
      fillStyle: 'solid',
      strokeWidth: 1.25,
      strokeStyle: 'dashed',
      roughness: 0,
      borderRadius: 10,
      fontFamily: 3,
      fontSize: 12,
    }),
    client,
    orchestrator,
    vectorDb,
    llm,
    evals,
    makeBoundArrow('arch_ai_e1', client, 'right', orchestrator, 'left', {
      text: 'HTTPS Query',
      strokeColor: '#94A3B8',
      strokeWidth: 1.5,
      arrowRouting: 'elbow',
      roughness: 0,
      fontFamily: 3,
      fontSize: 11,
    }),
    makeBoundArrow('arch_ai_e2', orchestrator, 'right', vectorDb, 'left', {
      text: 'Hybrid Top-K',
      strokeColor: '#94A3B8',
      strokeWidth: 1.5,
      arrowRouting: 'elbow',
      roughness: 0,
      fontFamily: 3,
      fontSize: 11,
    }),
    makeBoundArrow('arch_ai_e3', orchestrator, 'right', llm, 'left', {
      text: 'Prompt + Chunks',
      strokeColor: '#94A3B8',
      strokeWidth: 1.5,
      arrowRouting: 'elbow',
      animatedFlow: false,
      roughness: 0,
      fontFamily: 3,
      fontSize: 11,
    }),
    makeBoundArrow('arch_ai_e4', vectorDb, 'right', evals, 'top', {
      text: 'Recall@K',
      strokeColor: '#94A3B8',
      strokeWidth: 1.5,
      arrowRouting: 'elbow',
      strokeStyle: 'dashed',
      roughness: 0,
      fontFamily: 3,
      fontSize: 11,
    }),
    makeBoundArrow('arch_ai_e5', llm, 'right', evals, 'bottom', {
      text: 'OTel Traces',
      strokeColor: '#94A3B8',
      strokeWidth: 1.5,
      arrowRouting: 'elbow',
      roughness: 0,
      fontFamily: 3,
      fontSize: 11,
    }),
  ];
}

function buildMultiRegionArchitecture(): ExcalidrawElement[] {
  const dns = createExcalidrawElement({
    id: 'arch_mr_dns',
    type: 'diamond',
    x: 105,
    y: 184,
    width: 185,
    height: 112,
    text: 'Global Anycast\nGeo-DNS',
    strokeColor: '#1b43c6',
    backgroundColor: '#dbe7ff',
    fillStyle: 'hachure',
  });
  const usRegion = createExcalidrawElement({
    id: 'arch_mr_us',
    type: 'rectangle',
    x: 375,
    y: 105,
    width: 215,
    height: 86,
    text: 'US-East Cluster\n(Active Primary)',
    strokeColor: '#0e7750',
    backgroundColor: '#d7f4e6',
    fillStyle: 'gradient',
  });
  const euRegion = createExcalidrawElement({
    id: 'arch_mr_eu',
    type: 'rectangle',
    x: 375,
    y: 280,
    width: 215,
    height: 86,
    text: 'EU-West Cluster\n(Active Failover)',
    strokeColor: '#b86a12',
    backgroundColor: '#fef1d6',
    fillStyle: 'gradient',
  });
  const globalDb = createExcalidrawElement({
    id: 'arch_mr_db',
    type: 'rectangle',
    shapeVariant: 'cylinder',
    x: 685,
    y: 193,
    width: 225,
    height: 92,
    text: 'Multi-Region DB\n& Snapshot Vault',
    strokeColor: '#2b303a',
    backgroundColor: '#eaece8',
    fillStyle: 'hachure',
  });

  return [
    createExcalidrawElement({
      id: 'arch_mr_frame',
      type: 'frame',
      x: 70,
      y: 62,
      width: 880,
      height: 345,
      frameName: 'Multi-Region Active-Active Topology',
      slideOrder: 1,
      strokeColor: '#767f88',
      backgroundColor: 'transparent',
    }),
    dns,
    usRegion,
    euRegion,
    globalDb,
    makeBoundArrow('arch_mr_e1', dns, 'right', usRegion, 'left', {
      text: 'Americas',
      strokeColor: '#0e7750',
    }),
    makeBoundArrow('arch_mr_e2', dns, 'right', euRegion, 'left', {
      text: 'EMEA',
      strokeColor: '#b86a12',
    }),
    makeBoundArrow('arch_mr_e3', usRegion, 'right', globalDb, 'left', {
      text: 'Sync',
      strokeColor: '#0e7750',
    }),
    makeBoundArrow('arch_mr_e4', euRegion, 'right', globalDb, 'left', {
      text: 'Replicate',
      strokeColor: '#b86a12',
      strokeStyle: 'dashed',
    }),
  ];
}

function buildC4ContainerArchitecture(): ExcalidrawElement[] {
  const actor = createExcalidrawElement({
    id: 'c4_actor',
    type: 'rectangle',
    shapeVariant: 'c4-container',
    x: 48,
    y: 184,
    width: 156,
    height: 92,
    text: 'Platform Engineer',
    subtitle: 'SSO · Admin Role',
    roleLayer: 'C4 · Person',
    iconKey: 'person',
    strokeColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    textColor: '#0F172A',
    fillStyle: 'solid',
    strokeWidth: 1,
    roughness: 0,
    borderRadius: 10,
  });
  const boundary = createExcalidrawElement({
    id: 'c4_boundary',
    type: 'rectangle',
    shapeVariant: 'vpc-boundary',
    x: 244,
    y: 66,
    width: 834,
    height: 348,
    text: 'C4 Level 2 · SaaS Control Plane [Software System]',
    strokeColor: '#93C5FD',
    backgroundColor: 'rgba(37, 99, 235, 0.03)',
    textColor: '#1D4ED8',
    fillStyle: 'solid',
    strokeWidth: 1.25,
    strokeStyle: 'dashed',
    roughness: 0,
    borderRadius: 10,
    fontFamily: 3,
    fontSize: 12,
  });
  const webSpa = createExcalidrawElement({
    id: 'c4_spa',
    type: 'rectangle',
    shapeVariant: 'c4-container',
    x: 280,
    y: 116,
    width: 204,
    height: 92,
    text: 'Web Console SPA',
    subtitle: 'React 19 · TypeScript',
    roleLayer: 'C4 · Container',
    slaMetric: 'CDN Edge',
    iconKey: 'browser',
    strokeColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    textColor: '#0F172A',
    fillStyle: 'solid',
    strokeWidth: 1,
    roughness: 0,
    borderRadius: 10,
  });
  const apiApp = createExcalidrawElement({
    id: 'c4_api',
    type: 'rectangle',
    shapeVariant: 'c4-container',
    x: 560,
    y: 116,
    width: 210,
    height: 92,
    text: 'Core API Container',
    subtitle: 'Go · REST & gRPC',
    roleLayer: 'C4 · Container',
    slaMetric: 'p99 < 20ms',
    iconKey: 'service',
    strokeColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    textColor: '#0F172A',
    fillStyle: 'solid',
    strokeWidth: 1,
    roughness: 0,
    borderRadius: 10,
  });
  const worker = createExcalidrawElement({
    id: 'c4_worker',
    type: 'rectangle',
    shapeVariant: 'c4-container',
    x: 560,
    y: 282,
    width: 210,
    height: 92,
    text: 'Async Jobs Worker',
    subtitle: 'Temporal · Webhooks',
    roleLayer: 'C4 · Component',
    slaMetric: 'Retry 5x',
    iconKey: 'lambda',
    strokeColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    textColor: '#0F172A',
    fillStyle: 'solid',
    strokeWidth: 1,
    roughness: 0,
    borderRadius: 10,
  });
  const db = createExcalidrawElement({
    id: 'c4_db',
    type: 'rectangle',
    shapeVariant: 'c4-container',
    x: 850,
    y: 198,
    width: 196,
    height: 92,
    text: 'Primary Store',
    subtitle: 'PostgreSQL 16',
    roleLayer: 'C4 · Database',
    slaMetric: '99.99% SLA',
    iconKey: 'database',
    strokeColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    textColor: '#0F172A',
    fillStyle: 'solid',
    strokeWidth: 1,
    roughness: 0,
    borderRadius: 10,
  });

  return [
    boundary,
    actor,
    webSpa,
    apiApp,
    worker,
    db,
    makeBoundArrow('c4_e1', actor, 'right', webSpa, 'left', {
      text: 'HTTPS',
      strokeColor: '#94A3B8',
      strokeWidth: 1.5,
      arrowRouting: 'elbow',
      roughness: 0,
      fontFamily: 3,
      fontSize: 11,
    }),
    makeBoundArrow('c4_e2', webSpa, 'right', apiApp, 'left', {
      text: 'REST / JSON',
      strokeColor: '#94A3B8',
      strokeWidth: 1.5,
      arrowRouting: 'elbow',
      roughness: 0,
      fontFamily: 3,
      fontSize: 11,
    }),
    makeBoundArrow('c4_e3', apiApp, 'bottom', worker, 'top', {
      text: 'gRPC Enqueue',
      strokeColor: '#94A3B8',
      strokeWidth: 1.5,
      arrowRouting: 'elbow',
      strokeStyle: 'dashed',
      roughness: 0,
      fontFamily: 3,
      fontSize: 11,
    }),
    makeBoundArrow('c4_e4', apiApp, 'right', db, 'left', {
      text: 'SQL R/W',
      strokeColor: '#94A3B8',
      strokeWidth: 1.5,
      arrowRouting: 'elbow',
      roughness: 0,
      fontFamily: 3,
      fontSize: 11,
    }),
    makeBoundArrow('c4_e5', worker, 'right', db, 'bottom', {
      text: 'Audit Write',
      strokeColor: '#94A3B8',
      strokeWidth: 1.5,
      arrowRouting: 'elbow',
      roughness: 0,
      fontFamily: 3,
      fontSize: 11,
    }),
  ];
}

/* ============================================================================
 * 2. FLOWCHARTS & PROCESSES TEMPLATES (5)
 * ============================================================================ */

function buildAuthOnboardingFlowchart(): ExcalidrawElement[] {
  const start = createExcalidrawElement({
    id: 'flow_auth_start',
    type: 'ellipse',
    x: 95,
    y: 198,
    width: 155,
    height: 80,
    text: 'User Signs Up\nor SSO Login',
    strokeColor: '#1b43c6',
    backgroundColor: '#dbe7ff',
    fillStyle: 'gradient',
  });
  const verify = createExcalidrawElement({
    id: 'flow_auth_verify',
    type: 'diamond',
    x: 315,
    y: 180,
    width: 180,
    height: 116,
    text: 'Email / SSO\nVerified?',
    strokeColor: '#b86a12',
    backgroundColor: '#fef1d6',
    fillStyle: 'hachure',
  });
  const resend = createExcalidrawElement({
    id: 'flow_auth_resend',
    type: 'rectangle',
    x: 315,
    y: 350,
    width: 180,
    height: 76,
    text: 'Send Magic Link\n& Retry Prompt',
    strokeColor: '#d63b22',
    backgroundColor: '#fde2e2',
    fillStyle: 'gradient',
  });
  const setup = createExcalidrawElement({
    id: 'flow_auth_setup',
    type: 'rectangle',
    x: 575,
    y: 196,
    width: 185,
    height: 84,
    text: 'Create Workspace\n& Pick Role',
    strokeColor: '#1b43c6',
    backgroundColor: '#dbe7ff',
    fillStyle: 'gradient',
  });
  const ready = createExcalidrawElement({
    id: 'flow_auth_ready',
    type: 'ellipse',
    x: 830,
    y: 198,
    width: 175,
    height: 80,
    text: 'Launch Studio\nDashboard',
    strokeColor: '#0e7750',
    backgroundColor: '#d7f4e6',
    fillStyle: 'gradient',
  });

  return [
    createExcalidrawElement({
      id: 'flow_auth_title',
      type: 'text',
      x: 95,
      y: 86,
      width: 420,
      height: 36,
      text: 'User Authentication & Onboarding Flow',
      fontSize: 20,
      strokeColor: '#14171a',
    }),
    start,
    verify,
    resend,
    setup,
    ready,
    makeBoundArrow('flow_auth_e1', start, 'right', verify, 'left', {
      text: 'Submit',
      strokeColor: '#1b43c6',
    }),
    makeBoundArrow('flow_auth_e2', verify, 'right', setup, 'left', {
      text: 'Yes',
      strokeColor: '#0e7750',
    }),
    makeBoundArrow('flow_auth_e3', verify, 'bottom', resend, 'top', {
      text: 'No',
      strokeColor: '#d63b22',
    }),
    makeBoundArrow('flow_auth_e4', setup, 'right', ready, 'left', {
      text: 'Complete',
      strokeColor: '#0e7750',
    }),
  ];
}

function buildCiCdPipelineFlowchart(): ExcalidrawElement[] {
  const push = createExcalidrawElement({
    id: 'flow_ci_push',
    type: 'ellipse',
    x: 85,
    y: 195,
    width: 145,
    height: 78,
    text: 'Git Push\nto Main',
    strokeColor: '#1b43c6',
    backgroundColor: '#dbe7ff',
    fillStyle: 'gradient',
  });
  const build = createExcalidrawElement({
    id: 'flow_ci_build',
    type: 'rectangle',
    x: 285,
    y: 192,
    width: 160,
    height: 84,
    text: 'Build, Lint\n& Unit Tests',
    strokeColor: '#2b303a',
    backgroundColor: '#eaece8',
    fillStyle: 'gradient',
  });
  const testsPass = createExcalidrawElement({
    id: 'flow_ci_gate',
    type: 'diamond',
    x: 505,
    y: 176,
    width: 170,
    height: 116,
    text: 'All Checks\nGreen?',
    strokeColor: '#b86a12',
    backgroundColor: '#fef1d6',
    fillStyle: 'hachure',
  });
  const canary = createExcalidrawElement({
    id: 'flow_ci_canary',
    type: 'rectangle',
    x: 745,
    y: 110,
    width: 185,
    height: 80,
    text: 'Canary Rollout\n(10% Traffic)',
    strokeColor: '#0e7750',
    backgroundColor: '#d7f4e6',
    fillStyle: 'gradient',
  });
  const rollback = createExcalidrawElement({
    id: 'flow_ci_fail',
    type: 'rectangle',
    x: 745,
    y: 285,
    width: 185,
    height: 80,
    text: 'Block Release\n& Notify PR',
    strokeColor: '#d63b22',
    backgroundColor: '#fde2e2',
    fillStyle: 'gradient',
  });
  const prod = createExcalidrawElement({
    id: 'flow_ci_prod',
    type: 'ellipse',
    x: 995,
    y: 111,
    width: 160,
    height: 78,
    text: 'Production\n100% Live',
    strokeColor: '#0e7750',
    backgroundColor: '#d7f4e6',
    fillStyle: 'gradient',
  });

  return [
    createExcalidrawElement({
      id: 'flow_ci_title',
      type: 'text',
      x: 85,
      y: 66,
      width: 440,
      height: 36,
      text: 'CI/CD Release & Canary Gate Flowchart',
      fontSize: 20,
      strokeColor: '#14171a',
    }),
    push,
    build,
    testsPass,
    canary,
    rollback,
    prod,
    makeBoundArrow('flow_ci_e1', push, 'right', build, 'left', {
      strokeColor: '#1b43c6',
    }),
    makeBoundArrow('flow_ci_e2', build, 'right', testsPass, 'left', {
      strokeColor: '#2b303a',
    }),
    makeBoundArrow('flow_ci_e3', testsPass, 'right', canary, 'left', {
      text: 'Pass',
      strokeColor: '#0e7750',
    }),
    makeBoundArrow('flow_ci_e4', testsPass, 'right', rollback, 'left', {
      text: 'Fail',
      strokeColor: '#d63b22',
    }),
    makeBoundArrow('flow_ci_e5', canary, 'right', prod, 'left', {
      text: 'Healthy',
      strokeColor: '#0e7750',
    }),
  ];
}

function buildIncidentTriageFlowchart(): ExcalidrawElement[] {
  const alert = createExcalidrawElement({
    id: 'flow_inc_alert',
    type: 'ellipse',
    x: 95,
    y: 196,
    width: 165,
    height: 82,
    text: 'Monitor Alert\nTriggered',
    strokeColor: '#d63b22',
    backgroundColor: '#fde2e2',
    fillStyle: 'gradient',
  });
  const sev = createExcalidrawElement({
    id: 'flow_inc_sev',
    type: 'diamond',
    x: 330,
    y: 178,
    width: 185,
    height: 118,
    text: 'Customer Impact\n(SEV-1 / P0)?',
    strokeColor: '#b86a12',
    backgroundColor: '#fef1d6',
    fillStyle: 'hachure',
  });
  const warRoom = createExcalidrawElement({
    id: 'flow_inc_war',
    type: 'rectangle',
    x: 590,
    y: 105,
    width: 200,
    height: 84,
    text: 'Page On-Call SRE\n& Open War Room',
    strokeColor: '#d63b22',
    backgroundColor: '#fde2e2',
    fillStyle: 'gradient',
  });
  const queue = createExcalidrawElement({
    id: 'flow_inc_queue',
    type: 'rectangle',
    x: 590,
    y: 280,
    width: 200,
    height: 84,
    text: 'Log Triage Ticket\n& Next-Day Fix',
    strokeColor: '#1b43c6',
    backgroundColor: '#dbe7ff',
    fillStyle: 'gradient',
  });
  const postmortem = createExcalidrawElement({
    id: 'flow_inc_pm',
    type: 'ellipse',
    x: 865,
    y: 196,
    width: 180,
    height: 82,
    text: 'Verify Recovery\n& Postmortem',
    strokeColor: '#0e7750',
    backgroundColor: '#d7f4e6',
    fillStyle: 'gradient',
  });

  return [
    createExcalidrawElement({
      id: 'flow_inc_title',
      type: 'text',
      x: 95,
      y: 66,
      width: 420,
      height: 36,
      text: 'Incident Response & Triage Decision Tree',
      fontSize: 20,
      strokeColor: '#14171a',
    }),
    alert,
    sev,
    warRoom,
    queue,
    postmortem,
    makeBoundArrow('flow_inc_e1', alert, 'right', sev, 'left', {
      text: 'Classify',
      strokeColor: '#2b303a',
    }),
    makeBoundArrow('flow_inc_e2', sev, 'right', warRoom, 'left', {
      text: 'Yes (P0)',
      strokeColor: '#d63b22',
    }),
    makeBoundArrow('flow_inc_e3', sev, 'right', queue, 'left', {
      text: 'Low Sev',
      strokeColor: '#1b43c6',
    }),
    makeBoundArrow('flow_inc_e4', warRoom, 'right', postmortem, 'left', {
      text: 'Mitigated',
      strokeColor: '#0e7750',
    }),
    makeBoundArrow('flow_inc_e5', queue, 'right', postmortem, 'left', {
      text: 'Resolved',
      strokeColor: '#0e7750',
      strokeStyle: 'dashed',
    }),
  ];
}

function buildPaymentCheckoutFlowchart(): ExcalidrawElement[] {
  const cart = createExcalidrawElement({
    id: 'flow_pay_cart',
    type: 'ellipse',
    x: 90,
    y: 196,
    width: 155,
    height: 80,
    text: 'Checkout\nInitiated',
    strokeColor: '#1b43c6',
    backgroundColor: '#dbe7ff',
    fillStyle: 'gradient',
  });
  const risk = createExcalidrawElement({
    id: 'flow_pay_risk',
    type: 'diamond',
    x: 310,
    y: 178,
    width: 185,
    height: 116,
    text: 'Risk & Fraud\nScore OK?',
    strokeColor: '#b86a12',
    backgroundColor: '#fef1d6',
    fillStyle: 'hachure',
  });
  const charge = createExcalidrawElement({
    id: 'flow_pay_charge',
    type: 'rectangle',
    x: 565,
    y: 110,
    width: 190,
    height: 82,
    text: 'Authorize Card\n& Capture Funds',
    strokeColor: '#0e7750',
    backgroundColor: '#d7f4e6',
    fillStyle: 'gradient',
  });
  const decline = createExcalidrawElement({
    id: 'flow_pay_decline',
    type: 'rectangle',
    x: 565,
    y: 282,
    width: 190,
    height: 82,
    text: 'Request 3DS Auth\nor Decline',
    strokeColor: '#d63b22',
    backgroundColor: '#fde2e2',
    fillStyle: 'gradient',
  });
  const receipt = createExcalidrawElement({
    id: 'flow_pay_done',
    type: 'ellipse',
    x: 830,
    y: 111,
    width: 175,
    height: 80,
    text: 'Emit Receipt &\nFulfill Order',
    strokeColor: '#0e7750',
    backgroundColor: '#d7f4e6',
    fillStyle: 'gradient',
  });

  return [
    createExcalidrawElement({
      id: 'flow_pay_title',
      type: 'text',
      x: 90,
      y: 66,
      width: 420,
      height: 36,
      text: 'Checkout & Payment Authorization Flow',
      fontSize: 20,
      strokeColor: '#14171a',
    }),
    cart,
    risk,
    charge,
    decline,
    receipt,
    makeBoundArrow('flow_pay_e1', cart, 'right', risk, 'left', {
      text: 'Tokenize',
      strokeColor: '#1b43c6',
    }),
    makeBoundArrow('flow_pay_e2', risk, 'right', charge, 'left', {
      text: 'Cleared',
      strokeColor: '#0e7750',
    }),
    makeBoundArrow('flow_pay_e3', risk, 'right', decline, 'left', {
      text: 'Flagged',
      strokeColor: '#d63b22',
    }),
    makeBoundArrow('flow_pay_e4', charge, 'right', receipt, 'left', {
      text: 'Settled',
      strokeColor: '#0e7750',
    }),
  ];
}

function buildSwimlaneWorkflow(): ExcalidrawElement[] {
  const submit = createExcalidrawElement({
    id: 'sw_submit',
    type: 'ellipse',
    x: 105,
    y: 105,
    width: 165,
    height: 70,
    text: 'Customer Places\nEnterprise Order',
    strokeColor: '#1b43c6',
    backgroundColor: '#dbe7ff',
    fillStyle: 'gradient',
  });
  const confirm = createExcalidrawElement({
    id: 'sw_confirm',
    type: 'ellipse',
    x: 760,
    y: 105,
    width: 185,
    height: 70,
    text: 'Receive Tracking\n& Invoice PDF',
    strokeColor: '#0e7750',
    backgroundColor: '#d7f4e6',
    fillStyle: 'gradient',
  });
  const validate = createExcalidrawElement({
    id: 'sw_validate',
    type: 'rectangle',
    x: 325,
    y: 238,
    width: 180,
    height: 74,
    text: 'Verify Inventory\n& Reserve Stock',
    strokeColor: '#b86a12',
    backgroundColor: '#fef1d6',
    fillStyle: 'gradient',
  });
  const invoice = createExcalidrawElement({
    id: 'sw_invoice',
    type: 'rectangle',
    x: 555,
    y: 238,
    width: 175,
    height: 74,
    text: 'Charge Ledger\n& Emit Event',
    strokeColor: '#1b43c6',
    backgroundColor: '#dbe7ff',
    fillStyle: 'gradient',
  });
  const pack = createExcalidrawElement({
    id: 'sw_pack',
    type: 'rectangle',
    x: 555,
    y: 375,
    width: 175,
    height: 74,
    text: 'Pick, Pack &\nCarrier Dispatch',
    strokeColor: '#0e7750',
    backgroundColor: '#d7f4e6',
    fillStyle: 'gradient',
  });

  return [
    createExcalidrawElement({
      id: 'sw_lane_1',
      type: 'frame',
      x: 70,
      y: 76,
      width: 910,
      height: 122,
      frameName: 'Lane 1 · Customer Portal',
      slideOrder: 1,
      strokeColor: '#1b43c6',
      backgroundColor: 'transparent',
    }),
    createExcalidrawElement({
      id: 'sw_lane_2',
      type: 'frame',
      x: 70,
      y: 214,
      width: 910,
      height: 122,
      frameName: 'Lane 2 · Order & Billing API',
      slideOrder: 2,
      strokeColor: '#b86a12',
      backgroundColor: 'transparent',
    }),
    createExcalidrawElement({
      id: 'sw_lane_3',
      type: 'frame',
      x: 70,
      y: 352,
      width: 910,
      height: 122,
      frameName: 'Lane 3 · Warehouse Fulfillment',
      slideOrder: 3,
      strokeColor: '#0e7750',
      backgroundColor: 'transparent',
    }),
    submit,
    confirm,
    validate,
    invoice,
    pack,
    makeBoundArrow('sw_e1', submit, 'bottom', validate, 'left', {
      text: 'POST /orders',
      strokeColor: '#1b43c6',
      arrowRouting: 'elbow',
    }),
    makeBoundArrow('sw_e2', validate, 'right', invoice, 'left', {
      text: 'In Stock',
      strokeColor: '#b86a12',
    }),
    makeBoundArrow('sw_e3', invoice, 'bottom', pack, 'top', {
      text: 'Dispatch',
      strokeColor: '#0e7750',
    }),
    makeBoundArrow('sw_e4', pack, 'right', confirm, 'bottom', {
      text: 'Webhook',
      strokeColor: '#0e7750',
      arrowRouting: 'elbow',
    }),
  ];
}

/* ============================================================================
 * 3. DATA & DATABASE TEMPLATES (3)
 * ============================================================================ */

function buildErDatabaseSchema(): ExcalidrawElement[] {
  const organizations = createExcalidrawElement({
    id: 'er_orgs',
    type: 'rectangle',
    shapeVariant: 'erd-table',
    x: 72,
    y: 112,
    width: 248,
    height: 154,
    text: 'organizations',
    subtitle: 'PostgreSQL 16 · Tenant Root',
    roleLayer: 'ERD Table',
    strokeColor: '#2563EB',
    backgroundColor: '#FFFFFF',
    textColor: '#0F172A',
    fillStyle: 'solid',
    strokeWidth: 1.5,
    roughness: 0,
    borderRadius: 6,
    fontFamily: 3,
    fontSize: 12,
    tableData: {
      headerRow: true,
      rows: [
        ['organizations', 'Type', 'Key'],
        ['id', 'uuid', 'PK'],
        ['slug', 'varchar(64)', 'UQ'],
        ['plan_tier', 'text', 'NOT NULL'],
        ['created_at', 'timestamptz', 'NOT NULL'],
      ],
    },
  });
  const users = createExcalidrawElement({
    id: 'er_users',
    type: 'rectangle',
    shapeVariant: 'erd-table',
    x: 410,
    y: 112,
    width: 256,
    height: 164,
    text: 'users',
    subtitle: 'PostgreSQL 16 · Identity',
    roleLayer: 'ERD Table',
    strokeColor: '#0F766E',
    backgroundColor: '#FFFFFF',
    textColor: '#0F172A',
    fillStyle: 'solid',
    strokeWidth: 1.5,
    roughness: 0,
    borderRadius: 6,
    fontFamily: 3,
    fontSize: 12,
    tableData: {
      headerRow: true,
      rows: [
        ['users', 'Type', 'Key'],
        ['id', 'uuid', 'PK'],
        ['org_id', 'uuid', 'FK -> organizations'],
        ['email', 'varchar(255)', 'UQ'],
        ['role', 'user_role', 'NOT NULL'],
      ],
    },
  });
  const workspaces = createExcalidrawElement({
    id: 'er_workspaces',
    type: 'rectangle',
    shapeVariant: 'erd-table',
    x: 758,
    y: 112,
    width: 256,
    height: 164,
    text: 'workspaces',
    subtitle: 'PostgreSQL 16 · Boards',
    roleLayer: 'ERD Table',
    strokeColor: '#2563EB',
    backgroundColor: '#FFFFFF',
    textColor: '#0F172A',
    fillStyle: 'solid',
    strokeWidth: 1.5,
    roughness: 0,
    borderRadius: 6,
    fontFamily: 3,
    fontSize: 12,
    tableData: {
      headerRow: true,
      rows: [
        ['workspaces', 'Type', 'Key'],
        ['id', 'uuid', 'PK'],
        ['org_id', 'uuid', 'FK -> organizations'],
        ['owner_id', 'uuid', 'FK -> users'],
        ['visibility', 'text', 'NOT NULL'],
      ],
    },
  });
  const auditLogs = createExcalidrawElement({
    id: 'er_audit',
    type: 'rectangle',
    shapeVariant: 'erd-table',
    x: 410,
    y: 334,
    width: 256,
    height: 164,
    text: 'audit_logs',
    subtitle: 'PostgreSQL 16 · Partitioned',
    roleLayer: 'ERD Table',
    strokeColor: '#334155',
    backgroundColor: '#FFFFFF',
    textColor: '#0F172A',
    fillStyle: 'solid',
    strokeWidth: 1.5,
    roughness: 0,
    borderRadius: 6,
    fontFamily: 3,
    fontSize: 12,
    tableData: {
      headerRow: true,
      rows: [
        ['audit_logs', 'Type', 'Key'],
        ['id', 'bigint', 'PK'],
        ['org_id', 'uuid', 'FK -> organizations'],
        ['actor_id', 'uuid', 'FK -> users'],
        ['payload', 'jsonb', 'NOT NULL'],
      ],
    },
  });

  return [
    createExcalidrawElement({
      id: 'er_frame',
      type: 'rectangle',
      shapeVariant: 'vpc-boundary',
      x: 40,
      y: 66,
      width: 1006,
      height: 454,
      text: 'SaaS PostgreSQL 16 ERD Schema (double-click any table to edit columns)',
      strokeColor: '#2563EB',
      backgroundColor: 'rgba(37, 99, 235, 0.025)',
      textColor: '#1D4ED8',
      fillStyle: 'solid',
      strokeWidth: 1.5,
      strokeStyle: 'dashed',
      roughness: 0,
      borderRadius: 6,
      fontFamily: 3,
      fontSize: 12,
    }),
    organizations,
    users,
    workspaces,
    auditLogs,
    makeBoundArrow('er_e1', organizations, 'right', users, 'left', {
      text: '1 : N org_id',
      strokeColor: '#2563EB',
      arrowRouting: 'elbow',
      roughness: 0,
      fontFamily: 3,
      fontSize: 11,
      startArrowhead: 'bar',
      endArrowhead: 'crowsfoot',
    }),
    makeBoundArrow('er_e2', users, 'right', workspaces, 'left', {
      text: '1 : N owner_id',
      strokeColor: '#0F766E',
      arrowRouting: 'elbow',
      roughness: 0,
      fontFamily: 3,
      fontSize: 11,
      startArrowhead: 'bar',
      endArrowhead: 'crowsfoot',
    }),
    makeBoundArrow('er_e3', organizations, 'bottom', auditLogs, 'left', {
      text: '1 : N org_id',
      strokeColor: '#334155',
      arrowRouting: 'elbow',
      roughness: 0,
      fontFamily: 3,
      fontSize: 11,
      startArrowhead: 'bar',
      endArrowhead: 'crowsfoot',
    }),
    makeBoundArrow('er_e4', users, 'bottom', auditLogs, 'top', {
      text: '1 : N actor_id',
      strokeColor: '#4F46E5',
      arrowRouting: 'elbow',
      strokeStyle: 'dashed',
      roughness: 0,
      fontFamily: 3,
      fontSize: 11,
      startArrowhead: 'bar',
      endArrowhead: 'crowsfoot',
    }),
  ];
}

function buildEtlLakehousePipeline(): ExcalidrawElement[] {
  const sources = createExcalidrawElement({
    id: 'etl_src',
    type: 'rectangle',
    shapeVariant: 'cylinder',
    x: 90,
    y: 192,
    width: 165,
    height: 86,
    text: 'OLTP Postgres\n& SaaS APIs',
    strokeColor: '#1b43c6',
    backgroundColor: '#dbe7ff',
    fillStyle: 'hachure',
  });
  const cdc = createExcalidrawElement({
    id: 'etl_cdc',
    type: 'rectangle',
    shapeVariant: 'parallelogram',
    x: 315,
    y: 192,
    width: 170,
    height: 86,
    text: 'CDC Connectors\n& Airbyte Sync',
    strokeColor: '#b86a12',
    backgroundColor: '#fef1d6',
    fillStyle: 'gradient',
  });
  const bronze = createExcalidrawElement({
    id: 'etl_bronze',
    type: 'rectangle',
    shapeVariant: 'cylinder',
    x: 545,
    y: 112,
    width: 175,
    height: 82,
    text: 'Bronze Lake\nRaw Parquet / S3',
    strokeColor: '#2b303a',
    backgroundColor: '#eaece8',
    fillStyle: 'hachure',
  });
  const dbt = createExcalidrawElement({
    id: 'etl_dbt',
    type: 'rectangle',
    shapeVariant: 'hexagon',
    x: 545,
    y: 274,
    width: 175,
    height: 82,
    text: 'dbt Models &\nData Quality',
    strokeColor: '#0e7750',
    backgroundColor: '#d7f4e6',
    fillStyle: 'gradient',
  });
  const gold = createExcalidrawElement({
    id: 'etl_gold',
    type: 'rectangle',
    x: 790,
    y: 192,
    width: 195,
    height: 86,
    text: 'Gold BI Marts\n& Metrics Layer',
    strokeColor: '#1b43c6',
    backgroundColor: '#dbe7ff',
    fillStyle: 'gradient',
  });

  return [
    createExcalidrawElement({
      id: 'etl_frame',
      type: 'frame',
      x: 58,
      y: 66,
      width: 960,
      height: 332,
      frameName: 'Modern ELT & Medallion Lakehouse',
      slideOrder: 1,
      strokeColor: '#767f88',
      backgroundColor: 'transparent',
    }),
    sources,
    cdc,
    bronze,
    dbt,
    gold,
    makeBoundArrow('etl_e1', sources, 'right', cdc, 'left', {
      text: 'WAL',
      strokeColor: '#1b43c6',
    }),
    makeBoundArrow('etl_e2', cdc, 'right', bronze, 'left', {
      text: 'Land',
      strokeColor: '#b86a12',
    }),
    makeBoundArrow('etl_e3', bronze, 'bottom', dbt, 'top', {
      text: 'SQL',
      strokeColor: '#0e7750',
    }),
    makeBoundArrow('etl_e4', dbt, 'right', gold, 'left', {
      text: 'Publish',
      strokeColor: '#1b43c6',
    }),
  ];
}

function buildDfdLevel1(): ExcalidrawElement[] {
  const user = createExcalidrawElement({
    id: 'dfd_user',
    type: 'rectangle',
    x: 90,
    y: 192,
    width: 155,
    height: 80,
    text: 'External User\n(Entity)',
    strokeColor: '#2b303a',
    backgroundColor: '#eaece8',
    fillStyle: 'solid',
  });
  const procAuth = createExcalidrawElement({
    id: 'dfd_p1',
    type: 'ellipse',
    x: 325,
    y: 112,
    width: 185,
    height: 86,
    text: '1.0 Authenticate\n& Issue Token',
    strokeColor: '#1b43c6',
    backgroundColor: '#dbe7ff',
    fillStyle: 'gradient',
  });
  const procOrder = createExcalidrawElement({
    id: 'dfd_p2',
    type: 'ellipse',
    x: 325,
    y: 274,
    width: 185,
    height: 86,
    text: '2.0 Process\nSubscription',
    strokeColor: '#0e7750',
    backgroundColor: '#d7f4e6',
    fillStyle: 'gradient',
  });
  const storeUsers = createExcalidrawElement({
    id: 'dfd_d1',
    type: 'rectangle',
    shapeVariant: 'cylinder',
    x: 615,
    y: 114,
    width: 185,
    height: 82,
    text: 'D1 · Identity\nDirectory Store',
    strokeColor: '#b86a12',
    backgroundColor: '#fef1d6',
    fillStyle: 'hachure',
  });
  const storeBilling = createExcalidrawElement({
    id: 'dfd_d2',
    type: 'rectangle',
    shapeVariant: 'cylinder',
    x: 615,
    y: 276,
    width: 185,
    height: 82,
    text: 'D2 · Billing\nLedger Store',
    strokeColor: '#b86a12',
    backgroundColor: '#fef1d6',
    fillStyle: 'hachure',
  });

  return [
    createExcalidrawElement({
      id: 'dfd_title',
      type: 'text',
      x: 90,
      y: 62,
      width: 420,
      height: 36,
      text: 'Data Flow Diagram (DFD Level 1)',
      fontSize: 20,
      strokeColor: '#14171a',
    }),
    user,
    procAuth,
    procOrder,
    storeUsers,
    storeBilling,
    makeBoundArrow('dfd_e1', user, 'right', procAuth, 'left', {
      text: 'Credentials',
      strokeColor: '#1b43c6',
    }),
    makeBoundArrow('dfd_e2', user, 'right', procOrder, 'left', {
      text: 'Plan Request',
      strokeColor: '#0e7750',
    }),
    makeBoundArrow('dfd_e3', procAuth, 'right', storeUsers, 'left', {
      text: 'Verify Hash',
      strokeColor: '#b86a12',
    }),
    makeBoundArrow('dfd_e4', procOrder, 'right', storeBilling, 'left', {
      text: 'Write Invoice',
      strokeColor: '#0e7750',
    }),
  ];
}

/* ============================================================================
 * 4. SOFTWARE ENGINEERING TEMPLATES (3)
 * ============================================================================ */

function buildUmlSequenceDiagram(): ExcalidrawElement[] {
  const client = createExcalidrawElement({
    id: 'seq_client',
    type: 'rectangle',
    x: 90,
    y: 100,
    width: 165,
    height: 64,
    text: 'Web Client\n(PKCE SPA)',
    strokeColor: '#1b43c6',
    backgroundColor: '#dbe7ff',
    fillStyle: 'solid',
  });
  const auth = createExcalidrawElement({
    id: 'seq_auth',
    type: 'rectangle',
    x: 345,
    y: 100,
    width: 175,
    height: 64,
    text: 'OAuth2 Auth\nServer',
    strokeColor: '#b86a12',
    backgroundColor: '#fef1d6',
    fillStyle: 'solid',
  });
  const api = createExcalidrawElement({
    id: 'seq_api',
    type: 'rectangle',
    x: 610,
    y: 100,
    width: 175,
    height: 64,
    text: 'Protected\nResource API',
    strokeColor: '#0e7750',
    backgroundColor: '#d7f4e6',
    fillStyle: 'solid',
  });

  const step1 = createExcalidrawElement({
    id: 'seq_s1',
    type: 'rectangle',
    x: 90,
    y: 215,
    width: 165,
    height: 62,
    text: '1. Authorize +\nCode Challenge',
    strokeColor: '#1b43c6',
    backgroundColor: '#f4f7ff',
    fillStyle: 'solid',
  });
  const step2 = createExcalidrawElement({
    id: 'seq_s2',
    type: 'rectangle',
    x: 345,
    y: 215,
    width: 175,
    height: 62,
    text: '2. Issue Signed\nJWT + Refresh',
    strokeColor: '#b86a12',
    backgroundColor: '#fff8ea',
    fillStyle: 'solid',
  });
  const step3 = createExcalidrawElement({
    id: 'seq_s3',
    type: 'rectangle',
    x: 610,
    y: 215,
    width: 175,
    height: 62,
    text: '3. Verify JWKS\n& Return Data',
    strokeColor: '#0e7750',
    backgroundColor: '#edfbf3',
    fillStyle: 'solid',
  });
  const step4 = createExcalidrawElement({
    id: 'seq_s4',
    type: 'rectangle',
    x: 345,
    y: 332,
    width: 175,
    height: 62,
    text: '4. Rotate Token\nBefore Expiry',
    strokeColor: '#2b303a',
    backgroundColor: '#eaece8',
    fillStyle: 'solid',
  });

  return [
    createExcalidrawElement({
      id: 'seq_frame',
      type: 'frame',
      x: 58,
      y: 64,
      width: 760,
      height: 364,
      frameName: 'UML Sequence · OAuth2 PKCE Handshake',
      slideOrder: 1,
      strokeColor: '#767f88',
      backgroundColor: 'transparent',
    }),
    client,
    auth,
    api,
    step1,
    step2,
    step3,
    step4,
    makeBoundArrow('seq_l1', client, 'bottom', step1, 'top', {
      strokeStyle: 'dashed',
      strokeColor: '#767f88',
      endArrowhead: null,
    }),
    makeBoundArrow('seq_l2', auth, 'bottom', step2, 'top', {
      strokeStyle: 'dashed',
      strokeColor: '#767f88',
      endArrowhead: null,
    }),
    makeBoundArrow('seq_l3', api, 'bottom', step3, 'top', {
      strokeStyle: 'dashed',
      strokeColor: '#767f88',
      endArrowhead: null,
    }),
    makeBoundArrow('seq_m1', step1, 'right', step2, 'left', {
      text: 'PKCE Code',
      strokeColor: '#1b43c6',
    }),
    makeBoundArrow('seq_m2', step2, 'right', step3, 'left', {
      text: 'Bearer JWT',
      strokeColor: '#0e7750',
    }),
    makeBoundArrow('seq_m3', step2, 'bottom', step4, 'top', {
      text: '15m TTL',
      strokeColor: '#b86a12',
      strokeStyle: 'dashed',
    }),
  ];
}

function buildStateMachineDiagram(): ExcalidrawElement[] {
  const draft = createExcalidrawElement({
    id: 'st_draft',
    type: 'ellipse',
    x: 85,
    y: 196,
    width: 145,
    height: 76,
    text: 'DRAFT',
    strokeColor: '#2b303a',
    backgroundColor: '#eaece8',
    fillStyle: 'solid',
  });
  const pending = createExcalidrawElement({
    id: 'st_pending',
    type: 'rectangle',
    x: 295,
    y: 194,
    width: 165,
    height: 80,
    text: 'PENDING\nPAYMENT',
    strokeColor: '#b86a12',
    backgroundColor: '#fef1d6',
    fillStyle: 'gradient',
  });
  const paid = createExcalidrawElement({
    id: 'st_paid',
    type: 'rectangle',
    x: 530,
    y: 112,
    width: 165,
    height: 80,
    text: 'PAID &\nCONFIRMED',
    strokeColor: '#1b43c6',
    backgroundColor: '#dbe7ff',
    fillStyle: 'gradient',
  });
  const shipped = createExcalidrawElement({
    id: 'st_shipped',
    type: 'ellipse',
    x: 765,
    y: 114,
    width: 160,
    height: 76,
    text: 'FULFILLED',
    strokeColor: '#0e7750',
    backgroundColor: '#d7f4e6',
    fillStyle: 'gradient',
  });
  const refunded = createExcalidrawElement({
    id: 'st_refund',
    type: 'rectangle',
    x: 530,
    y: 282,
    width: 165,
    height: 80,
    text: 'CANCELLED /\nREFUNDED',
    strokeColor: '#d63b22',
    backgroundColor: '#fde2e2',
    fillStyle: 'gradient',
  });

  return [
    createExcalidrawElement({
      id: 'st_title',
      type: 'text',
      x: 85,
      y: 66,
      width: 400,
      height: 36,
      text: 'Order Lifecycle State Machine',
      fontSize: 20,
      strokeColor: '#14171a',
    }),
    draft,
    pending,
    paid,
    shipped,
    refunded,
    makeBoundArrow('st_e1', draft, 'right', pending, 'left', {
      text: 'submit()',
      strokeColor: '#2b303a',
    }),
    makeBoundArrow('st_e2', pending, 'right', paid, 'left', {
      text: 'capture()',
      strokeColor: '#1b43c6',
    }),
    makeBoundArrow('st_e3', paid, 'right', shipped, 'left', {
      text: 'ship()',
      strokeColor: '#0e7750',
    }),
    makeBoundArrow('st_e4', pending, 'right', refunded, 'left', {
      text: 'timeout()',
      strokeColor: '#d63b22',
      strokeStyle: 'dashed',
    }),
    makeBoundArrow('st_e5', paid, 'bottom', refunded, 'top', {
      text: 'refund()',
      strokeColor: '#d63b22',
    }),
  ];
}

function buildKubernetesTopology(): ExcalidrawElement[] {
  const ingress = createExcalidrawElement({
    id: 'k8s_ing',
    type: 'rectangle',
    shapeVariant: 'cloud',
    x: 95,
    y: 194,
    width: 165,
    height: 84,
    text: 'NGINX Ingress\n& TLS Cert',
    strokeColor: '#1b43c6',
    backgroundColor: '#dbe7ff',
    fillStyle: 'gradient',
  });
  const service = createExcalidrawElement({
    id: 'k8s_svc',
    type: 'diamond',
    x: 335,
    y: 180,
    width: 165,
    height: 112,
    text: 'ClusterIP\nService',
    strokeColor: '#b86a12',
    backgroundColor: '#fef1d6',
    fillStyle: 'hachure',
  });
  const podA = createExcalidrawElement({
    id: 'k8s_poda',
    type: 'rectangle',
    shapeVariant: 'hexagon',
    x: 575,
    y: 108,
    width: 175,
    height: 80,
    text: 'App Pod #1\n(HPA Replicas)',
    strokeColor: '#0e7750',
    backgroundColor: '#d7f4e6',
    fillStyle: 'gradient',
  });
  const podB = createExcalidrawElement({
    id: 'k8s_podb',
    type: 'rectangle',
    shapeVariant: 'hexagon',
    x: 575,
    y: 280,
    width: 175,
    height: 80,
    text: 'App Pod #2\n(HPA Replicas)',
    strokeColor: '#0e7750',
    backgroundColor: '#d7f4e6',
    fillStyle: 'gradient',
  });
  const pvc = createExcalidrawElement({
    id: 'k8s_pvc',
    type: 'rectangle',
    shapeVariant: 'cylinder',
    x: 825,
    y: 194,
    width: 185,
    height: 84,
    text: 'StatefulSet PVC\n& Object Bucket',
    strokeColor: '#2b303a',
    backgroundColor: '#eaece8',
    fillStyle: 'hachure',
  });

  return [
    createExcalidrawElement({
      id: 'k8s_frame',
      type: 'frame',
      x: 295,
      y: 66,
      width: 750,
      height: 334,
      frameName: 'Kubernetes Production Namespace (EKS / GKE)',
      slideOrder: 1,
      strokeColor: '#1b43c6',
      backgroundColor: 'transparent',
    }),
    ingress,
    service,
    podA,
    podB,
    pvc,
    makeBoundArrow('k8s_e1', ingress, 'right', service, 'left', {
      text: 'mTLS',
      strokeColor: '#1b43c6',
    }),
    makeBoundArrow('k8s_e2', service, 'right', podA, 'left', {
      text: 'RR',
      strokeColor: '#0e7750',
    }),
    makeBoundArrow('k8s_e3', service, 'right', podB, 'left', {
      text: 'RR',
      strokeColor: '#0e7750',
    }),
    makeBoundArrow('k8s_e4', podA, 'right', pvc, 'left', {
      text: 'Mount',
      strokeColor: '#2b303a',
    }),
    makeBoundArrow('k8s_e5', podB, 'right', pvc, 'left', {
      text: 'Mount',
      strokeColor: '#2b303a',
    }),
  ];
}

/* ============================================================================
 * 5. PLANNING & STRATEGY TEMPLATES (2)
 * ============================================================================ */

function buildArchitectureReviewRfc(): ExcalidrawElement[] {
  const client = createExcalidrawElement({
    id: 'rfc_n1',
    type: 'rectangle',
    x: 100,
    y: 120,
    width: 170,
    height: 78,
    text: 'Proposed API\nGateway Layer',
    strokeColor: '#1b43c6',
    backgroundColor: '#dbe7ff',
    fillStyle: 'gradient',
  });
  const core = createExcalidrawElement({
    id: 'rfc_n2',
    type: 'rectangle',
    x: 345,
    y: 120,
    width: 175,
    height: 78,
    text: 'Shard Router &\nCache Tier',
    strokeColor: '#0e7750',
    backgroundColor: '#d7f4e6',
    fillStyle: 'gradient',
  });
  const problemNote = createExcalidrawElement({
    id: 'rfc_s1',
    type: 'sticky',
    x: 100,
    y: 265,
    width: 205,
    height: 125,
    text: 'Problem Statement\n• P99 spikes > 600ms\n• Write lock contention',
    strokeColor: '#b86a12',
    backgroundColor: '#fff3bf',
    fillStyle: 'solid',
  });
  const tradeoffNote = createExcalidrawElement({
    id: 'rfc_s2',
    type: 'sticky',
    x: 330,
    y: 265,
    width: 205,
    height: 125,
    text: 'Key Trade-offs\n+ 4x read throughput\n- Eventual cache lag',
    strokeColor: '#1b43c6',
    backgroundColor: '#dbe7ff',
    fillStyle: 'solid',
  });
  const decisionNote = createExcalidrawElement({
    id: 'rfc_s3',
    type: 'sticky',
    x: 615,
    y: 120,
    width: 225,
    height: 130,
    text: 'ADR Decision\nApprove Phase 1 rollout\nwith feature flag gate',
    strokeColor: '#0e7750',
    backgroundColor: '#d7f4e6',
    fillStyle: 'solid',
  });
  const risksNote = createExcalidrawElement({
    id: 'rfc_s4',
    type: 'sticky',
    x: 615,
    y: 270,
    width: 225,
    height: 120,
    text: 'Open Risks & Owners\n• Rollback script (@SRE)\n• Load test (@Core)',
    strokeColor: '#d63b22',
    backgroundColor: '#fde2e2',
    fillStyle: 'solid',
  });

  return [
    createExcalidrawElement({
      id: 'rfc_frame_arch',
      type: 'frame',
      x: 72,
      y: 74,
      width: 490,
      height: 344,
      frameName: '1 · System Proposal & Trade-Offs',
      slideOrder: 1,
      strokeColor: '#1b43c6',
      backgroundColor: 'transparent',
    }),
    createExcalidrawElement({
      id: 'rfc_frame_dec',
      type: 'frame',
      x: 588,
      y: 74,
      width: 280,
      height: 344,
      frameName: '2 · Review Decision & Owners',
      slideOrder: 2,
      strokeColor: '#0e7750',
      backgroundColor: 'transparent',
    }),
    client,
    core,
    problemNote,
    tradeoffNote,
    decisionNote,
    risksNote,
    makeBoundArrow('rfc_e1', client, 'right', core, 'left', {
      text: 'Route',
      strokeColor: '#1b43c6',
    }),
    makeBoundArrow('rfc_e2', core, 'right', decisionNote, 'left', {
      text: 'Review',
      strokeColor: '#0e7750',
      strokeStyle: 'dashed',
    }),
  ];
}

function buildProductRoadmap(): ExcalidrawElement[] {
  const now1 = createExcalidrawElement({
    id: 'rm_now1',
    type: 'rectangle',
    x: 92,
    y: 124,
    width: 210,
    height: 82,
    text: 'Q1 · Template Studio\n& Live Previews',
    strokeColor: '#1b43c6',
    backgroundColor: '#dbe7ff',
    fillStyle: 'gradient',
  });
  const now2 = createExcalidrawElement({
    id: 'rm_now2',
    type: 'rectangle',
    x: 92,
    y: 234,
    width: 210,
    height: 82,
    text: 'Q1 · Container Sync\n& Smart Connectors',
    strokeColor: '#1b43c6',
    backgroundColor: '#dbe7ff',
    fillStyle: 'gradient',
  });
  const next1 = createExcalidrawElement({
    id: 'rm_next1',
    type: 'rectangle',
    x: 372,
    y: 124,
    width: 210,
    height: 82,
    text: 'Q2 · Team Templates\n& Shared Libraries',
    strokeColor: '#0e7750',
    backgroundColor: '#d7f4e6',
    fillStyle: 'gradient',
  });
  const next2 = createExcalidrawElement({
    id: 'rm_next2',
    type: 'rectangle',
    x: 372,
    y: 234,
    width: 210,
    height: 82,
    text: 'Q2 · Live Mermaid &\nSQL Schema Sync',
    strokeColor: '#0e7750',
    backgroundColor: '#d7f4e6',
    fillStyle: 'gradient',
  });
  const later1 = createExcalidrawElement({
    id: 'rm_later1',
    type: 'rectangle',
    x: 652,
    y: 178,
    width: 210,
    height: 88,
    text: 'Q3 · Multi-View C4\nArchitecture Graph',
    strokeColor: '#b86a12',
    backgroundColor: '#fef1d6',
    fillStyle: 'gradient',
  });

  return [
    createExcalidrawElement({
      id: 'rm_f1',
      type: 'frame',
      x: 68,
      y: 78,
      width: 258,
      height: 274,
      frameName: 'Now · Committed',
      slideOrder: 1,
      strokeColor: '#1b43c6',
      backgroundColor: 'transparent',
    }),
    createExcalidrawElement({
      id: 'rm_f2',
      type: 'frame',
      x: 348,
      y: 78,
      width: 258,
      height: 274,
      frameName: 'Next · In Discovery',
      slideOrder: 2,
      strokeColor: '#0e7750',
      backgroundColor: 'transparent',
    }),
    createExcalidrawElement({
      id: 'rm_f3',
      type: 'frame',
      x: 628,
      y: 78,
      width: 258,
      height: 274,
      frameName: 'Later · Exploration',
      slideOrder: 3,
      strokeColor: '#b86a12',
      backgroundColor: 'transparent',
    }),
    now1,
    now2,
    next1,
    next2,
    later1,
    makeBoundArrow('rm_e1', now1, 'right', next1, 'left', {
      strokeColor: '#1b43c6',
    }),
    makeBoundArrow('rm_e2', now2, 'right', next2, 'left', {
      strokeColor: '#1b43c6',
    }),
    makeBoundArrow('rm_e3', next1, 'right', later1, 'left', {
      strokeColor: '#0e7750',
      strokeStyle: 'dashed',
    }),
    makeBoundArrow('rm_e4', next2, 'right', later1, 'left', {
      strokeColor: '#0e7750',
      strokeStyle: 'dashed',
    }),
  ];
}

function buildVisualMindMap(): ExcalidrawElement[] {
  const center = { id: 'mm_root', x: 500, y: 310, width: 230, height: 112 };
  const root = createExcalidrawElement({
    id: center.id,
    type: 'ellipse',
    x: center.x,
    y: center.y,
    width: center.width,
    height: center.height,
    text: 'Visual Idea\nCentral Theme',
    backgroundColor: '#FCE8E2',
    strokeColor: '#D94E34',
    textColor: '#7C2D12',
    fillStyle: 'solid',
    strokeWidth: 2.5,
    roughness: 1,
    fontFamily: 4,
    fontSize: 16,
    fontWeight: 'bold',
  });

  const b1Anchor = { id: 'mm_b1', x: 140, y: 150, width: 210, height: 82 };
  const b1 = createExcalidrawElement({
    id: b1Anchor.id,
    type: 'rectangle',
    x: b1Anchor.x,
    y: b1Anchor.y,
    width: b1Anchor.width,
    height: b1Anchor.height,
    text: '1. Core Insight\nWhy this matters now',
    backgroundColor: '#FEF3C7',
    strokeColor: '#B45309',
    textColor: '#78350F',
    borderRadius: 16,
    roughness: 1,
    fontFamily: 4,
    fontSize: 13,
    mindmapParentId: center.id,
  });

  const b2Anchor = { id: 'mm_b2', x: 870, y: 150, width: 210, height: 82 };
  const b2 = createExcalidrawElement({
    id: b2Anchor.id,
    type: 'rectangle',
    x: b2Anchor.x,
    y: b2Anchor.y,
    width: b2Anchor.width,
    height: b2Anchor.height,
    text: '2. Story & Hook\nPress Tab to branch',
    backgroundColor: '#E3F0E7',
    strokeColor: '#2F6F4E',
    textColor: '#1B4332',
    borderRadius: 16,
    roughness: 1,
    fontFamily: 4,
    fontSize: 13,
    mindmapParentId: center.id,
  });

  const b3Anchor = { id: 'mm_b3', x: 140, y: 470, width: 210, height: 82 };
  const b3 = createExcalidrawElement({
    id: b3Anchor.id,
    type: 'rectangle',
    x: b3Anchor.x,
    y: b3Anchor.y,
    width: b3Anchor.width,
    height: b3Anchor.height,
    text: '3. Key Examples\nPress Enter for sibling',
    backgroundColor: '#E8EEF5',
    strokeColor: '#3B5998',
    textColor: '#1E3A5F',
    borderRadius: 16,
    roughness: 1,
    fontFamily: 4,
    fontSize: 13,
    mindmapParentId: center.id,
  });

  const b4Anchor = { id: 'mm_b4', x: 870, y: 470, width: 210, height: 82 };
  const b4 = createExcalidrawElement({
    id: b4Anchor.id,
    type: 'rectangle',
    x: b4Anchor.x,
    y: b4Anchor.y,
    width: b4Anchor.width,
    height: b4Anchor.height,
    text: '4. Next Experiments\nRapid prototype loop',
    backgroundColor: '#F3ECE4',
    strokeColor: '#8C4A32',
    textColor: '#4A2511',
    borderRadius: 16,
    roughness: 1,
    fontFamily: 4,
    fontSize: 13,
    mindmapParentId: center.id,
  });

  const bubble = createExcalidrawElement({
    id: 'mm_bubble',
    type: 'rectangle',
    shapeVariant: 'speech-bubble',
    x: 495,
    y: 130,
    width: 240,
    height: 108,
    text: 'Tip: Select any node,\npress Tab for child\nor Enter for sibling!',
    backgroundColor: '#FFFBF5',
    strokeColor: '#D94E34',
    textColor: '#1F2937',
    roughness: 1,
    fontFamily: 4,
    fontSize: 12,
  });

  const a1 = makeBoundArrow('mm_a1', center, 'left', b1Anchor, 'right', {
    arrowRouting: 'curved',
    strokeColor: '#B45309',
    strokeWidth: 2,
  });
  const a2 = makeBoundArrow('mm_a2', center, 'right', b2Anchor, 'left', {
    arrowRouting: 'curved',
    strokeColor: '#2F6F4E',
    strokeWidth: 2,
  });
  const a3 = makeBoundArrow('mm_a3', center, 'left', b3Anchor, 'right', {
    arrowRouting: 'curved',
    strokeColor: '#3B5998',
    strokeWidth: 2,
  });
  const a4 = makeBoundArrow('mm_a4', center, 'right', b4Anchor, 'left', {
    arrowRouting: 'curved',
    strokeColor: '#8C4A32',
    strokeWidth: 2,
  });

  return [root, b1, b2, b3, b4, bubble, a1, a2, a3, a4];
}

function buildMobileAppStoryboard(): ExcalidrawElement[] {
  const title = createExcalidrawElement({
    id: 'sb_title',
    type: 'text',
    x: 100,
    y: 44,
    width: 520,
    height: 38,
    text: 'Mobile App 3-Screen Storyboard',
    fontFamily: 4,
    fontSize: 24,
    fontWeight: 'bold',
    strokeColor: '#1F2937',
    backgroundColor: 'transparent',
  });

  const divider = createExcalidrawElement({
    id: 'sb_div',
    type: 'rectangle',
    shapeVariant: 'divider-line',
    x: 100,
    y: 86,
    width: 860,
    height: 24,
    text: 'Onboarding Journey',
    strokeColor: '#D94E34',
    textColor: '#D94E34',
    backgroundColor: 'transparent',
    roughness: 1,
    fontFamily: 4,
    fontSize: 11,
  });

  const p1 = createExcalidrawElement({
    id: 'sb_p1',
    type: 'rectangle',
    shapeVariant: 'phone',
    x: 100,
    y: 130,
    width: 224,
    height: 410,
    text: 'Welcome\n\nCapture visual ideas in seconds.\n\n[ Continue ]',
    strokeColor: '#1F2937',
    backgroundColor: '#FFFDF9',
    textColor: '#1F2937',
    borderRadius: 26,
    roughness: 1,
    fontFamily: 4,
    fontSize: 13,
  });

  const c1 = createExcalidrawElement({
    id: 'sb_c1',
    type: 'rectangle',
    shapeVariant: 'callout',
    x: 112,
    y: 562,
    width: 200,
    height: 44,
    text: '① Warm welcome hero',
    strokeColor: '#D94E34',
    backgroundColor: '#FCE8E2',
    textColor: '#7C2D12',
    calloutNumber: 1,
    borderRadius: 10,
    fontSize: 12,
  });

  const p2 = createExcalidrawElement({
    id: 'sb_p2',
    type: 'rectangle',
    shapeVariant: 'phone',
    x: 418,
    y: 130,
    width: 224,
    height: 410,
    text: 'Sketch Canvas\n\n• Fineliner & Highlighter\n• Quick Callout Pins\n• Instant Mind-Map',
    strokeColor: '#1F2937',
    backgroundColor: '#FFFDF9',
    textColor: '#1F2937',
    borderRadius: 26,
    roughness: 1,
    fontFamily: 4,
    fontSize: 13,
  });

  const c2 = createExcalidrawElement({
    id: 'sb_c2',
    type: 'rectangle',
    shapeVariant: 'callout',
    x: 430,
    y: 562,
    width: 200,
    height: 44,
    text: '② Zero-friction canvas',
    strokeColor: '#2F6F4E',
    backgroundColor: '#E3F0E7',
    textColor: '#1B4332',
    calloutNumber: 2,
    borderRadius: 10,
    fontSize: 12,
  });

  const p3 = createExcalidrawElement({
    id: 'sb_p3',
    type: 'rectangle',
    shapeVariant: 'phone',
    x: 736,
    y: 130,
    width: 224,
    height: 410,
    text: 'Share & Deck\n\nExport clean SVG, PNG or present frames live.\n\n[ Share Link ]',
    strokeColor: '#1F2937',
    backgroundColor: '#FFFDF9',
    textColor: '#1F2937',
    borderRadius: 26,
    roughness: 1,
    fontFamily: 4,
    fontSize: 13,
  });

  const c3 = createExcalidrawElement({
    id: 'sb_c3',
    type: 'rectangle',
    shapeVariant: 'callout',
    x: 748,
    y: 562,
    width: 200,
    height: 44,
    text: '③ One-tap publish',
    strokeColor: '#B45309',
    backgroundColor: '#FEF3C7',
    textColor: '#78350F',
    calloutNumber: 3,
    borderRadius: 10,
    fontSize: 12,
  });

  const a1 = makeBoundArrow(
    'sb_a1',
    { id: 'sb_p1', x: 100, y: 130, width: 224, height: 410 },
    'right',
    { id: 'sb_p2', x: 418, y: 130, width: 224, height: 410 },
    'left',
    {
      text: 'Tap Start',
      arrowRouting: 'curved',
      strokeColor: '#D94E34',
      strokeWidth: 2,
    }
  );
  const a2 = makeBoundArrow(
    'sb_a2',
    { id: 'sb_p2', x: 418, y: 130, width: 224, height: 410 },
    'right',
    { id: 'sb_p3', x: 736, y: 130, width: 224, height: 410 },
    'left',
    {
      text: 'Export',
      arrowRouting: 'curved',
      strokeColor: '#D94E34',
      strokeWidth: 2,
    }
  );

  return [title, divider, p1, c1, p2, c2, p3, c3, a1, a2];
}

function buildConceptSketchNotes(): ExcalidrawElement[] {
  const header = createExcalidrawElement({
    id: 'cs_hdr',
    type: 'text',
    x: 110,
    y: 62,
    width: 520,
    height: 42,
    text: 'Concept & Book Sketchnotes',
    fontFamily: 4,
    fontSize: 26,
    fontWeight: 'bold',
    strokeColor: '#D94E34',
    backgroundColor: 'transparent',
  });

  const divider = createExcalidrawElement({
    id: 'cs_div',
    type: 'rectangle',
    shapeVariant: 'divider-line',
    x: 110,
    y: 112,
    width: 820,
    height: 22,
    text: 'Chapter Synthesis',
    strokeColor: '#9C8A78',
    textColor: '#786B5E',
    backgroundColor: 'transparent',
    roughness: 1,
    fontFamily: 4,
    fontSize: 11,
  });

  const cloud = createExcalidrawElement({
    id: 'cs_cloud',
    type: 'rectangle',
    shapeVariant: 'cloud',
    x: 110,
    y: 158,
    width: 310,
    height: 196,
    text: 'Big Idea:\nVisual thinking turns dense\nchapters into spatial maps\nyou remember effortlessly.',
    backgroundColor: '#FFF7ED',
    strokeColor: '#D94E34',
    textColor: '#7C2D12',
    roughness: 1,
    fontFamily: 4,
    fontSize: 14,
  });

  const brace = createExcalidrawElement({
    id: 'cs_brace',
    type: 'rectangle',
    shapeVariant: 'curly-brace',
    x: 440,
    y: 170,
    width: 118,
    height: 172,
    text: '3 Key\nPillars',
    strokeColor: '#1F2937',
    textColor: '#1F2937',
    backgroundColor: 'transparent',
    roughness: 1,
    fontFamily: 4,
    fontSize: 13,
  });

  const indexCard = createExcalidrawElement({
    id: 'cs_card',
    type: 'rectangle',
    shapeVariant: 'index-card',
    x: 576,
    y: 158,
    width: 310,
    height: 196,
    text: 'Reading Takeaways\n• Distill each chapter into 1 visual\n• Connect quotes with curved ink\n• Pin open questions with ① ② ③',
    strokeColor: '#8C4A32',
    backgroundColor: '#FFFDF8',
    textColor: '#1F2937',
    roughness: 1,
    fontFamily: 4,
    fontSize: 13,
  });

  const tape = createExcalidrawElement({
    id: 'cs_tape',
    type: 'rectangle',
    shapeVariant: 'tape',
    x: 684,
    y: 142,
    width: 96,
    height: 26,
    angle: -0.06,
    backgroundColor: '#FDE68A',
    strokeColor: '#D97706',
    fillStyle: 'solid',
    opacity: 75,
    roughness: 1,
  });

  const quoteBubble = createExcalidrawElement({
    id: 'cs_quote',
    type: 'rectangle',
    shapeVariant: 'speech-bubble',
    x: 110,
    y: 386,
    width: 340,
    height: 132,
    text: '“Drawing is thinking made visible\non warm, unhurried paper.”',
    backgroundColor: '#FEF3C7',
    strokeColor: '#B45309',
    textColor: '#78350F',
    roughness: 1,
    fontFamily: 4,
    fontSize: 14,
  });

  const pin1 = createExcalidrawElement({
    id: 'cs_pin1',
    type: 'rectangle',
    shapeVariant: 'callout',
    x: 492,
    y: 392,
    width: 210,
    height: 44,
    calloutNumber: 1,
    text: '① Revisit Chapter 4 diagram',
    backgroundColor: '#FCE8E2',
    strokeColor: '#D94E34',
    textColor: '#7C2D12',
    roughness: 1,
    fontFamily: 4,
    fontSize: 12,
  });

  const pin2 = createExcalidrawElement({
    id: 'cs_pin2',
    type: 'rectangle',
    shapeVariant: 'callout',
    x: 492,
    y: 454,
    width: 210,
    height: 44,
    calloutNumber: 2,
    text: '② Turn insights into essay',
    backgroundColor: '#E3F0E7',
    strokeColor: '#2F6F4E',
    textColor: '#1B4332',
    roughness: 1,
    fontFamily: 4,
    fontSize: 12,
  });

  return [header, divider, cloud, brace, indexCard, tape, quoteBubble, pin1, pin2];
}

function buildWorkshopSprintRetro(): ExcalidrawElement[] {
  const banner = createExcalidrawElement({
    id: 'ws_retro_hdr',
    type: 'rectangle',
    shapeVariant: 'section-banner',
    x: 80,
    y: 44,
    width: 856,
    height: 62,
    text: 'Sprint Retrospective · Team Ritual',
    subtitle: 'Timebox: 5m silent stickies · 3m dot-voting · Assign action owners',
    strokeColor: '#6366F1',
    backgroundColor: '#EEF2FF',
    textColor: '#312E81',
    fillStyle: 'solid',
    roughness: 0,
    borderRadius: 15,
    fontFamily: 2,
    fontSize: 17,
    fontWeight: 'bold',
  });

  const col1 = createExcalidrawElement({
    id: 'ws_retro_col1',
    type: 'frame',
    x: 80,
    y: 128,
    width: 270,
    height: 410,
    frameName: '1 · Went Well',
    strokeColor: '#10B981',
    backgroundColor: '#F9FAFB',
    roughness: 0,
    borderRadius: 16,
  });

  const col2 = createExcalidrawElement({
    id: 'ws_retro_col2',
    type: 'frame',
    x: 373,
    y: 128,
    width: 270,
    height: 410,
    frameName: '2 · To Improve',
    strokeColor: '#F43F5E',
    backgroundColor: '#F9FAFB',
    roughness: 0,
    borderRadius: 16,
  });

  const col3 = createExcalidrawElement({
    id: 'ws_retro_col3',
    type: 'frame',
    x: 666,
    y: 128,
    width: 270,
    height: 410,
    frameName: '3 · Action Items',
    strokeColor: '#6366F1',
    backgroundColor: '#F9FAFB',
    roughness: 0,
    borderRadius: 16,
  });

  const s1 = createExcalidrawElement({
    id: 'ws_retro_s1',
    type: 'sticky',
    x: 104,
    y: 168,
    width: 222,
    height: 148,
    text: 'Zero-downtime deploy shipped ahead of schedule',
    authorName: 'Maya',
    backgroundColor: '#D1FAE5',
    strokeColor: '#10B981',
    textColor: '#064E3B',
    borderRadius: 15,
    shadow: 'lifted',
    fontFamily: 2,
    fontSize: 14,
  });

  const s2 = createExcalidrawElement({
    id: 'ws_retro_s2',
    type: 'sticky',
    x: 104,
    y: 336,
    width: 222,
    height: 148,
    text: 'Design + Eng pairing cut PR review time by 40%',
    authorName: 'Devon',
    backgroundColor: '#D1FAE5',
    strokeColor: '#10B981',
    textColor: '#064E3B',
    borderRadius: 15,
    shadow: 'lifted',
    fontFamily: 2,
    fontSize: 14,
  });

  const s3 = createExcalidrawElement({
    id: 'ws_retro_s3',
    type: 'sticky',
    x: 397,
    y: 168,
    width: 222,
    height: 148,
    text: 'Flaky staging smoke tests slowed Friday releases',
    authorName: 'Priya',
    backgroundColor: '#FFE4E6',
    strokeColor: '#F43F5E',
    textColor: '#881337',
    borderRadius: 15,
    shadow: 'lifted',
    fontFamily: 2,
    fontSize: 14,
  });

  const s4 = createExcalidrawElement({
    id: 'ws_retro_s4',
    type: 'sticky',
    x: 397,
    y: 336,
    width: 222,
    height: 148,
    text: 'Need clearer API schema sign-off before sprint kick-off',
    authorName: 'Alex',
    backgroundColor: '#FEF08A',
    strokeColor: '#EAB308',
    textColor: '#422006',
    borderRadius: 15,
    shadow: 'lifted',
    fontFamily: 2,
    fontSize: 14,
  });

  const actionCard = createExcalidrawElement({
    id: 'ws_retro_act1',
    type: 'rectangle',
    shapeVariant: 'checklist-card',
    x: 682,
    y: 168,
    width: 238,
    height: 220,
    text: 'Sprint 14 Follow-Ups',
    ownerName: 'Maya',
    priority: 'P0',
    checklistItems: [
      { id: 'ra1', text: 'Quarantine flaky staging spec', checked: true },
      { id: 'ra2', text: 'Add contract check to CI', checked: false },
      { id: 'ra3', text: 'Share retro notes in #product', checked: false },
    ],
    strokeColor: '#6366F1',
    backgroundColor: '#FFFFFF',
    textColor: '#111827',
    borderRadius: 16,
    shadow: 'lifted',
    fontFamily: 2,
    fontSize: 13.5,
  });

  return [banner, col1, col2, col3, s1, s2, s3, s4, actionCard];
}

function buildBrainstormVotingBoard(): ExcalidrawElement[] {
  const header = createExcalidrawElement({
    id: 'bv_hdr',
    type: 'rectangle',
    shapeVariant: 'section-banner',
    x: 80,
    y: 44,
    width: 856,
    height: 62,
    text: 'Brainstorm & Dot-Voting Board',
    subtitle: 'Enable Private Brainstorm to ideate silently, then turn ON Dot-Voting (3–5 votes)',
    strokeColor: '#6366F1',
    backgroundColor: '#EEF2FF',
    textColor: '#312E81',
    fillStyle: 'solid',
    roughness: 0,
    borderRadius: 15,
    fontFamily: 2,
    fontSize: 17,
    fontWeight: 'bold',
  });

  const col1 = createExcalidrawElement({
    id: 'bv_col1',
    type: 'frame',
    x: 80,
    y: 128,
    width: 270,
    height: 390,
    frameName: 'Activation & Speed',
    strokeColor: '#EAB308',
    backgroundColor: '#F9FAFB',
    roughness: 0,
    borderRadius: 16,
  });

  const s1 = createExcalidrawElement({
    id: 'bv_s1',
    type: 'sticky',
    x: 104,
    y: 166,
    width: 222,
    height: 146,
    text: 'Interactive 60-second onboarding template picker',
    authorName: 'Maya',
    backgroundColor: '#FEF08A',
    strokeColor: '#EAB308',
    textColor: '#422006',
    borderRadius: 15,
    shadow: 'lifted',
    fontFamily: 2,
    fontSize: 14,
  });

  const s1b = createExcalidrawElement({
    id: 'bv_s1b',
    type: 'sticky',
    x: 104,
    y: 332,
    width: 222,
    height: 146,
    text: 'One-click keyboard shortcuts cheat sheet overlay',
    authorName: 'Devon',
    backgroundColor: '#FFEDD5',
    strokeColor: '#F97316',
    textColor: '#7C2D12',
    borderRadius: 15,
    shadow: 'lifted',
    fontFamily: 2,
    fontSize: 14,
  });

  const col2 = createExcalidrawElement({
    id: 'bv_col2',
    type: 'frame',
    x: 373,
    y: 128,
    width: 270,
    height: 390,
    frameName: 'Collaboration & Rituals',
    strokeColor: '#0EA5E9',
    backgroundColor: '#F9FAFB',
    roughness: 0,
    borderRadius: 16,
  });

  const s2 = createExcalidrawElement({
    id: 'bv_s2',
    type: 'sticky',
    x: 397,
    y: 166,
    width: 222,
    height: 146,
    text: 'Silent timer + private blur mode for unbiased ideation',
    authorName: 'Priya',
    backgroundColor: '#E0F2FE',
    strokeColor: '#0EA5E9',
    textColor: '#0C4A6E',
    borderRadius: 15,
    shadow: 'lifted',
    fontFamily: 2,
    fontSize: 14,
  });

  const s2b = createExcalidrawElement({
    id: 'bv_s2b',
    type: 'sticky',
    x: 397,
    y: 332,
    width: 222,
    height: 146,
    text: 'Auto-cluster stickies by pastel color with zero overlap',
    authorName: 'Sam',
    backgroundColor: '#EDE9FE',
    strokeColor: '#8B5CF6',
    textColor: '#4C1D95',
    borderRadius: 15,
    shadow: 'lifted',
    fontFamily: 2,
    fontSize: 14,
  });

  const col3 = createExcalidrawElement({
    id: 'bv_col3',
    type: 'frame',
    x: 666,
    y: 128,
    width: 270,
    height: 390,
    frameName: 'Delight & Quality',
    strokeColor: '#10B981',
    backgroundColor: '#F9FAFB',
    roughness: 0,
    borderRadius: 16,
  });

  const s3 = createExcalidrawElement({
    id: 'bv_s3',
    type: 'sticky',
    x: 690,
    y: 166,
    width: 222,
    height: 146,
    text: 'High-contrast dark studio mode with tinted pastel cards',
    authorName: 'Alex',
    backgroundColor: '#D1FAE5',
    strokeColor: '#10B981',
    textColor: '#064E3B',
    borderRadius: 15,
    shadow: 'lifted',
    fontFamily: 2,
    fontSize: 14,
  });

  const s3b = createExcalidrawElement({
    id: 'bv_s3b',
    type: 'sticky',
    x: 690,
    y: 332,
    width: 222,
    height: 146,
    text: 'Export top-voted insights directly into sprint action cards',
    authorName: 'Lin',
    backgroundColor: '#FFE4E6',
    strokeColor: '#F43F5E',
    textColor: '#881337',
    borderRadius: 15,
    shadow: 'lifted',
    fontFamily: 2,
    fontSize: 14,
  });

  return [header, col1, s1, s1b, col2, s2, s2b, col3, s3, s3b];
}

function buildWorkshopImpactEffortMatrix(): ExcalidrawElement[] {
  const header = createExcalidrawElement({
    id: 'ws_mat_hdr',
    type: 'rectangle',
    shapeVariant: 'section-banner',
    x: 160,
    y: 28,
    width: 650,
    height: 58,
    text: '2×2 Impact vs. Effort Matrix',
    subtitle: 'Drag ideas into quadrants · Double-click any quadrant or axis to customize',
    strokeColor: '#6366F1',
    backgroundColor: '#EEF2FF',
    textColor: '#312E81',
    fillStyle: 'solid',
    roughness: 0,
    borderRadius: 15,
    fontFamily: 2,
    fontSize: 16,
    fontWeight: 'bold',
  });

  const qw = 320;
  const qh = 220;
  const gap = 10;
  const ox = 160;
  const oy = 132;

  const q1 = createExcalidrawElement({
    id: 'ws_mat_q1',
    type: 'rectangle',
    shapeVariant: 'matrix-2x2',
    x: ox,
    y: oy,
    width: qw,
    height: qh,
    text: 'Quick Wins',
    subtitle: 'High Value · Low Complexity',
    backgroundColor: '#ECFDF5',
    strokeColor: '#10B981',
    textColor: '#059669',
    borderRadius: 15,
    roughness: 0,
    locked: false,
  });

  const q2 = createExcalidrawElement({
    id: 'ws_mat_q2',
    type: 'rectangle',
    shapeVariant: 'matrix-2x2',
    x: ox + qw + gap,
    y: oy,
    width: qw,
    height: qh,
    text: 'Major Bets',
    subtitle: 'High Value · High Complexity',
    backgroundColor: '#EEF2FF',
    strokeColor: '#6366F1',
    textColor: '#4F46E5',
    borderRadius: 15,
    roughness: 0,
    locked: false,
  });

  const q3 = createExcalidrawElement({
    id: 'ws_mat_q3',
    type: 'rectangle',
    shapeVariant: 'matrix-2x2',
    x: ox,
    y: oy + qh + gap,
    width: qw,
    height: qh,
    text: 'Fill-Ins',
    subtitle: 'Low Value · Low Complexity',
    backgroundColor: '#F9FAFB',
    strokeColor: '#94A3B8',
    textColor: '#475569',
    borderRadius: 15,
    roughness: 0,
    locked: false,
  });

  const q4 = createExcalidrawElement({
    id: 'ws_mat_q4',
    type: 'rectangle',
    shapeVariant: 'matrix-2x2',
    x: ox + qw + gap,
    y: oy + qh + gap,
    width: qw,
    height: qh,
    text: 'Deprioritize',
    subtitle: 'Low Value · High Complexity',
    backgroundColor: '#FFF1F2',
    strokeColor: '#F43F5E',
    textColor: '#E11D48',
    borderRadius: 15,
    roughness: 0,
    locked: false,
  });

  const totalW = qw * 2 + gap;
  const totalH = qh * 2 + gap;

  const axisTop = createExcalidrawElement({
    id: 'ws_mat_ax_top',
    type: 'text',
    x: ox + Math.round(totalW / 2 - 75),
    y: oy - 30,
    width: 150,
    height: 22,
    text: '↑ HIGH VALUE',
    strokeColor: '#4F46E5',
    backgroundColor: 'transparent',
    fontFamily: 2,
    fontSize: 12,
    fontWeight: 'bold',
    textAlign: 'center',
  });

  const axisBottom = createExcalidrawElement({
    id: 'ws_mat_ax_bot',
    type: 'text',
    x: ox + Math.round(totalW / 2 - 75),
    y: oy + totalH + 10,
    width: 150,
    height: 22,
    text: '↓ LOW VALUE',
    strokeColor: '#64748B',
    backgroundColor: 'transparent',
    fontFamily: 2,
    fontSize: 12,
    fontWeight: 'bold',
    textAlign: 'center',
  });

  const axisLeft = createExcalidrawElement({
    id: 'ws_mat_ax_left',
    type: 'text',
    x: ox - 134,
    y: oy + Math.round(totalH / 2 - 11),
    width: 124,
    height: 22,
    text: '← LOW COMPLEXITY',
    strokeColor: '#64748B',
    backgroundColor: 'transparent',
    fontFamily: 2,
    fontSize: 11.5,
    fontWeight: 'bold',
    textAlign: 'right',
  });

  const axisRight = createExcalidrawElement({
    id: 'ws_mat_ax_right',
    type: 'text',
    x: ox + totalW + 12,
    y: oy + Math.round(totalH / 2 - 11),
    width: 132,
    height: 22,
    text: 'HIGH COMPLEXITY →',
    strokeColor: '#4F46E5',
    backgroundColor: 'transparent',
    fontFamily: 2,
    fontSize: 11.5,
    fontWeight: 'bold',
    textAlign: 'left',
  });

  const n1 = createExcalidrawElement({
    id: 'ws_mat_n1',
    type: 'sticky',
    x: ox + 22,
    y: oy + 62,
    width: 210,
    height: 126,
    text: 'Add 1-click starter templates to empty boards',
    authorName: 'Maya',
    backgroundColor: '#D1FAE5',
    strokeColor: '#10B981',
    textColor: '#064E3B',
    borderRadius: 15,
    shadow: 'lifted',
    fontFamily: 2,
    fontSize: 13.5,
  });

  const n2 = createExcalidrawElement({
    id: 'ws_mat_n2',
    type: 'sticky',
    x: ox + qw + gap + 22,
    y: oy + 62,
    width: 210,
    height: 126,
    text: 'Real-time multi-cursor facilitation sync',
    authorName: 'Alex',
    backgroundColor: '#EDE9FE',
    strokeColor: '#8B5CF6',
    textColor: '#4C1D95',
    borderRadius: 15,
    shadow: 'lifted',
    fontFamily: 2,
    fontSize: 13.5,
  });

  const n3 = createExcalidrawElement({
    id: 'ws_mat_n3',
    type: 'sticky',
    x: ox + 22,
    y: oy + qh + gap + 62,
    width: 210,
    height: 126,
    text: 'Custom emoji reaction packs',
    authorName: 'Priya',
    backgroundColor: '#FEF08A',
    strokeColor: '#EAB308',
    textColor: '#422006',
    borderRadius: 15,
    shadow: 'lifted',
    fontFamily: 2,
    fontSize: 13.5,
  });

  const n4 = createExcalidrawElement({
    id: 'ws_mat_n4',
    type: 'sticky',
    x: ox + qw + gap + 22,
    y: oy + qh + gap + 62,
    width: 210,
    height: 126,
    text: 'Legacy desktop exporter plugin',
    authorName: 'Devon',
    backgroundColor: '#FFE4E6',
    strokeColor: '#F43F5E',
    textColor: '#881337',
    borderRadius: 15,
    shadow: 'lifted',
    fontFamily: 2,
    fontSize: 13.5,
  });

  return [header, q1, q2, q3, q4, axisTop, axisBottom, axisLeft, axisRight, n1, n2, n3, n4];
}

function buildCustomerJourneyMap(): ExcalidrawElement[] {
  const header = createExcalidrawElement({
    id: 'cjm_hdr',
    type: 'rectangle',
    shapeVariant: 'section-banner',
    x: 60,
    y: 40,
    width: 1020,
    height: 62,
    text: 'Customer Journey Map · Empathy & Touchpoints',
    subtitle: 'Map user emotions, channels, and key friction points across every lifecycle stage',
    strokeColor: '#6366F1',
    backgroundColor: '#EEF2FF',
    textColor: '#312E81',
    fillStyle: 'solid',
    roughness: 0,
    borderRadius: 15,
    fontFamily: 2,
    fontSize: 17,
    fontWeight: 'bold',
  });

  const stages = [
    {
      title: '1. Discovery',
      emotion: '🙂 Curious & exploring',
      touchpoint: 'Search, peer referral & showcase gallery',
      pain: 'Hard to tell which tools stay clutter-free',
      color: '#6366F1',
      x: 60,
    },
    {
      title: '2. First Board',
      emotion: '🤩 Delighted & fast',
      touchpoint: 'Instant canvas + 1-click starter templates',
      pain: 'Needs fast sticky shortcuts & clean grid',
      color: '#0EA5E9',
      x: 320,
    },
    {
      title: '3. Team Ritual',
      emotion: '🤝 Aligned & energized',
      touchpoint: 'Silent timer, private blur & dot-voting',
      pain: 'Keep everyone focused on top priorities',
      color: '#10B981',
      x: 580,
    },
    {
      title: '4. Action & Follow-Up',
      emotion: '🚀 Confident & clear',
      touchpoint: 'Action/Decision cards with @owners',
      pain: 'Turn sticky clusters into tracked owners',
      color: '#F43F5E',
      x: 840,
    },
  ];

  const cards: ExcalidrawElement[] = [header];

  stages.forEach((st, idx) => {
    const card = createExcalidrawElement({
      id: `cjm_card_${idx}`,
      type: 'rectangle',
      shapeVariant: 'journey-card',
      x: st.x,
      y: 126,
      width: 244,
      height: 244,
      text: st.title,
      stageEmotion: st.emotion,
      stageTouchpoint: st.touchpoint,
      stagePainPoint: st.pain,
      strokeColor: st.color,
      backgroundColor: '#FFFFFF',
      textColor: '#111827',
      borderRadius: 16,
      shadow: 'lifted',
      fontFamily: 2,
      fontSize: 14,
    });
    cards.push(card);
  });

  const summaryNote = createExcalidrawElement({
    id: 'cjm_summary',
    type: 'sticky',
    x: 60,
    y: 400,
    width: 310,
    height: 134,
    text: 'Key Insight: Winning Stage 3 (Team Ritual) turns single-player exploration into weekly team habits.',
    authorName: 'Research',
    backgroundColor: '#FEF08A',
    strokeColor: '#EAB308',
    textColor: '#422006',
    borderRadius: 15,
    shadow: 'lifted',
    fontFamily: 2,
    fontSize: 13.5,
  });

  return [...cards, summaryNote];
}

function defineTemplate(
  config: Omit<CanvasTemplateDefinition, 'previewElements'>
): CanvasTemplateDefinition {
  return {
    ...config,
    previewElements: config.buildElements(),
  };
}

export const CANVAS_TEMPLATES: CanvasTemplateDefinition[] = [
  defineTemplate({
    id: 'sketch-mind-map',
    title: 'Visual Idea Mind Map',
    defaultCanvasTitle: 'Visual Idea Mind Map',
    category: 'sketch',
    categoryLabel: 'Sketch & Ideation',
    subcategory: 'Mind Mapping',
    description: 'Radiating organic node tree with terracotta center, warm ink branches, speech callout, and Tab/Enter expansion.',
    tags: ['Sketch', 'Mindmap', 'Brainstorm', 'Ideation', 'Editorial'],
    synonyms: ['concept', 'tree', 'thoughts', 'brainstorming', 'branches'],
    featured: true,
    author: 'Velum Sketch Studio',
    recommendedGridStyle: 'dots',
    buildElements: buildVisualMindMap,
  }),
  defineTemplate({
    id: 'sketch-mobile-storyboard',
    title: 'Mobile App 3-Screen Storyboard',
    defaultCanvasTitle: 'Mobile App 3-Screen Storyboard',
    category: 'sketch',
    categoryLabel: 'Sketch & Ideation',
    subcategory: 'Wireframing',
    description: '3-screen lo-fi mobile storyboard with speaker-notch safe-area frames, curved flows, and ① ② ③ callout pins.',
    tags: ['Sketch', 'Wireframe', 'Mobile', 'Storyboard', 'LoFi'],
    synonyms: ['phone', 'app', 'ui', 'screens', 'flow', 'ux'],
    featured: true,
    author: 'Velum Sketch Studio',
    recommendedGridStyle: 'dots',
    buildElements: buildMobileAppStoryboard,
  }),
  defineTemplate({
    id: 'sketch-concept-notes',
    title: 'Concept & Book Sketchnotes',
    defaultCanvasTitle: 'Concept & Book Sketchnotes',
    category: 'sketch',
    categoryLabel: 'Sketch & Ideation',
    subcategory: 'Sketchnoting',
    description: 'Warm editorial reading & concept notes with thought clouds, curly braces, taped index cards, and quote bubbles.',
    tags: ['Sketch', 'Sketchnotes', 'Book', 'Concept', 'Editorial'],
    synonyms: ['paper', 'stationery', 'handdrawn', 'rough', 'ideas', 'reading'],
    featured: true,
    author: 'Velum Sketch Studio',
    recommendedGridStyle: 'dots',
    buildElements: buildConceptSketchNotes,
  }),
  defineTemplate({
    id: 'workshop-sprint-retro',
    title: 'Sprint Retrospective',
    defaultCanvasTitle: 'Sprint Retrospective',
    category: 'workshop',
    categoryLabel: 'Workshop & Collaboration',
    subcategory: 'Agile Rituals',
    description: '3-column team retro board (Went Well, To Improve, Action Items) with pastel stickies and an owner-assigned action card.',
    tags: ['Workshop', 'Retrospective', 'Sprint', 'Agile', 'Stickies'],
    synonyms: ['retro', 'scrum', 'standup', 'team', 'reflection'],
    featured: true,
    author: 'Velum Workshop Studio',
    recommendedGridStyle: 'grid',
    buildElements: buildWorkshopSprintRetro,
  }),
  defineTemplate({
    id: 'workshop-brainstorm-voting',
    title: 'Brainstorm & Dot-Voting Board',
    defaultCanvasTitle: 'Brainstorm & Dot-Voting Board',
    category: 'workshop',
    categoryLabel: 'Workshop & Collaboration',
    subcategory: 'Facilitation',
    description: 'Multi-column pastel sticky board crafted for silent private ideation, color affinity clustering, and live dot-voting.',
    tags: ['Workshop', 'Brainstorm', 'Voting', 'Stickies', 'Facilitation'],
    synonyms: ['ideation', 'affinity', 'dot-voting', 'silent', 'team'],
    featured: true,
    author: 'Velum Workshop Studio',
    recommendedGridStyle: 'grid',
    buildElements: buildBrainstormVotingBoard,
  }),
  defineTemplate({
    id: 'workshop-impact-effort',
    title: '2×2 Impact vs. Effort Matrix',
    defaultCanvasTitle: '2×2 Impact vs. Effort Matrix',
    category: 'workshop',
    categoryLabel: 'Workshop & Collaboration',
    subcategory: 'Prioritization',
    description: 'Editable 4-quadrant prioritization matrix (Quick Wins, Big Bets, Fill-Ins, Deprioritize) with X/Y axis labels and stickies.',
    tags: ['Workshop', 'Matrix', 'Prioritization', 'Impact', 'Effort'],
    synonyms: ['2x2', 'quadrant', 'roadmap', 'decision', 'strategy'],
    featured: true,
    author: 'Velum Workshop Studio',
    recommendedGridStyle: 'grid',
    buildElements: buildWorkshopImpactEffortMatrix,
  }),
  defineTemplate({
    id: 'workshop-customer-journey',
    title: 'Customer Journey Map',
    defaultCanvasTitle: 'Customer Journey Map',
    category: 'workshop',
    categoryLabel: 'Workshop & Collaboration',
    subcategory: 'Design Thinking',
    description: '4-stage empathy & touchpoint journey track with mood badges, channels, opportunities, and synthesis sticky.',
    tags: ['Workshop', 'Journey', 'UX', 'Empathy', 'Experience'],
    synonyms: ['customer', 'persona', 'touchpoint', 'funnel', 'experience'],
    featured: true,
    author: 'Velum Workshop Studio',
    recommendedGridStyle: 'grid',
    buildElements: buildCustomerJourneyMap,
  }),
  defineTemplate({
    id: 'blank',
    title: 'Blank Canvas',
    defaultCanvasTitle: 'Untitled Canvas',
    category: 'blank',
    categoryLabel: 'Blank',
    subcategory: 'Freeform',
    description: 'Clean infinite Calque canvas ready for freehand sketching or custom diagrams.',
    tags: ['Canvas', 'Blank', 'Freeform'],
    synonyms: ['empty', 'new', 'whiteboard', 'sheet', 'scratch'],
    featured: true,
    author: 'Velum Studio',
    recommendedGridStyle: 'dots',
    buildElements: () => [],
  }),
  // --- SYSTEM ARCHITECTURE (5) ---
  defineTemplate({
    id: 'arch-microservices',
    title: 'Cloud Microservices & Event Mesh',
    defaultCanvasTitle: 'Cloud Microservices & Event Mesh',
    category: 'architecture',
    categoryLabel: 'System Architecture',
    subcategory: 'Cloud & APIs',
    description: 'Edge CDN/WAF, Envoy API gateway, Go gRPC services, Kafka event mesh, Redis cache, and PostgreSQL 16.',
    tags: ['Architecture', 'Cloud', 'Microservices', 'Kafka', 'Redis'],
    synonyms: ['aws', 'gcp', 'azure', 'backend', 'api', 'gateway', 'waf', 'cdn', 'cache', 'object storage'],
    featured: true,
    author: 'Calque Architecture Library',
    mermaidSource: `flowchart LR\n  Edge[Edge CDN & WAF] -->|HTTPS / TLS| GW[API Gateway]\n  GW -->|gRPC| Core[Core Orders API]\n  GW -->|Kafka Events| Kafka[Kafka Event Mesh]\n  Core -->|RESP / Read| Cache((Redis Cache))\n  Core -.->|Outbox CDC| Kafka\n  Kafka -->|SQL Sink| DB((PostgreSQL 16))`,
    recommendedGridStyle: 'grid',
    buildElements: buildMicroservicesArchitecture,
  }),
  defineTemplate({
    id: 'arch-c4-container',
    title: 'C4 System & Container Map',
    defaultCanvasTitle: 'C4 System & Container Map',
    category: 'architecture',
    categoryLabel: 'System Architecture',
    subcategory: 'C4 Modelling',
    description: 'C4 Level 2 software system boundary with Platform Engineer, Web SPA, Go API container, worker, and PostgreSQL 16.',
    tags: ['C4', 'Architecture', 'Containers', 'PostgreSQL'],
    synonyms: ['c4', 'containers', 'context', 'system boundary', 'postgres', 'rdbms', 'spa'],
    featured: true,
    author: 'Calque Architecture Library',
    mermaidSource: `flowchart LR\n  User((Platform Engineer)) -->|HTTPS| SPA[Web Console SPA]\n  SPA -->|REST / JSON| API[Core API Container]\n  API -.->|gRPC Enqueue| Worker[Async Jobs Worker]\n  API -->|SQL R/W| DB((PostgreSQL 16))\n  Worker -->|Audit Write| DB`,
    recommendedGridStyle: 'grid',
    buildElements: buildC4ContainerArchitecture,
  }),
  defineTemplate({
    id: 'arch-event-pipeline',
    title: 'Event-Driven Streaming Pipeline',
    defaultCanvasTitle: 'Event-Driven Data Pipeline',
    category: 'architecture',
    categoryLabel: 'System Architecture',
    subcategory: 'Event & Messaging',
    description: 'Producers, schema ingestion gate, partitioned Kafka topic bus, stream workers, and analytics lake.',
    tags: ['Architecture', 'Kafka', 'Streaming', 'Events'],
    synonyms: ['pubsub', 'queue', 'sqs', 'kinesis', 'broker', 'webhook', 'iot', 'async'],
    featured: true,
    author: 'Calque Architecture Library',
    mermaidSource: `flowchart LR\n  Prod[Web, Mobile & IoT Events] -->|JSON| Gate[Event Ingestion & Schema Gate]\n  Gate -->|Publish| Kafka((Kafka Topic Bus))\n  Kafka -->|Sub| Stream[Stream Workers & Alerting]\n  Kafka -->|Batch Sink| Lake((Analytics Lake & BI))`,
    recommendedGridStyle: 'grid',
    buildElements: buildEventDrivenPipeline,
  }),
  defineTemplate({
    id: 'arch-rag-ai',
    title: 'AI RAG Inference Pipeline',
    defaultCanvasTitle: 'AI RAG Inference Pipeline',
    category: 'architecture',
    categoryLabel: 'System Architecture',
    subcategory: 'AI & ML Systems',
    description: 'Prompt client, RAG router with PII guardrails, pgvector HNSW index, vLLM inference pool, and OTel eval ledger.',
    tags: ['Architecture', 'AI', 'RAG', 'Vector DB'],
    synonyms: ['llm', 'agent', 'embeddings', 'pinecone', 'pgvector', 'ml', 'inference', 'guardrails'],
    featured: true,
    author: 'Calque Architecture Library',
    mermaidSource: `flowchart LR\n  UI[Workspace Prompt UI] -->|HTTPS Query| Router[RAG Router & Guardrails]\n  Router -->|Hybrid Top-K| Vec((Vector Index))\n  Router -->|Prompt + Chunks| LLM[Model Inference Pool]\n  Vec -.->|Recall@K| Eval[Eval & Trace Ledger]\n  LLM -->|OTel Traces| Eval`,
    recommendedGridStyle: 'grid',
    buildElements: buildRagAiArchitecture,
  }),
  defineTemplate({
    id: 'arch-multi-region',
    title: 'Multi-Region Active-Active',
    defaultCanvasTitle: 'Multi-Region Failover Topology',
    category: 'architecture',
    categoryLabel: 'System Architecture',
    subcategory: 'Cloud & Infrastructure',
    description: 'Anycast Geo-DNS routing across active US/EU clusters with cross-region database replication.',
    tags: ['Architecture', 'Infrastructure', 'HA', 'Failover'],
    synonyms: ['dns', 'disaster recovery', 'dr', 'global', 'replication', 'availability', 'multi-cloud'],
    author: 'Calque Architecture Library',
    recommendedGridStyle: 'grid',
    buildElements: buildMultiRegionArchitecture,
  }),

  // --- FLOWCHARTS & PROCESSES (5) ---
  defineTemplate({
    id: 'flow-auth-onboarding',
    title: 'User Auth & Onboarding',
    defaultCanvasTitle: 'User Authentication & Onboarding Flow',
    category: 'flowchart',
    categoryLabel: 'Flowcharts & Processes',
    subcategory: 'Decision Flows',
    description: 'Sign-up entry, verification decision branch, magic-link retry, workspace setup, and launch.',
    tags: ['Flowchart', 'Auth', 'Onboarding'],
    synonyms: ['login', 'signup', 'sso', 'magic link', 'decision', 'journey'],
    featured: true,
    author: 'Velum Process Library',
    mermaidSource: `flowchart LR\n  Start((User Signs Up)) -->|Submit| Verify{Email / SSO Verified?}\n  Verify -->|Yes| Setup[Create Workspace & Role]\n  Verify -->|No| Retry[Send Magic Link & Retry]\n  Setup -->|Complete| Ready((Launch Dashboard))`,
    recommendedGridStyle: 'dots',
    buildElements: buildAuthOnboardingFlowchart,
  }),
  defineTemplate({
    id: 'flow-swimlane-order',
    title: 'Cross-Team Swimlane Workflow',
    defaultCanvasTitle: 'Order Fulfillment Swimlane Process',
    category: 'flowchart',
    categoryLabel: 'Flowcharts & Processes',
    subcategory: 'Swimlanes',
    description: 'Three horizontal swimlane containers spanning Customer Portal, Order API, and Warehouse Dispatch.',
    tags: ['Swimlane', 'BPMN', 'Process', 'Operations'],
    synonyms: ['lanes', 'handoff', 'cross-functional', 'fulfillment', 'order', 'service blueprint'],
    featured: true,
    author: 'Velum Process Library',
    recommendedGridStyle: 'grid',
    buildElements: buildSwimlaneWorkflow,
  }),
  defineTemplate({
    id: 'flow-cicd-release',
    title: 'CI/CD Release Pipeline',
    defaultCanvasTitle: 'CI/CD Release & Canary Pipeline',
    category: 'flowchart',
    categoryLabel: 'Flowcharts & Processes',
    subcategory: 'DevOps & Release',
    description: 'Git push, automated test gate, canary rollout, PR block path, and production promotion.',
    tags: ['Flowchart', 'DevOps', 'CI/CD', 'Canary'],
    synonyms: ['github actions', 'deploy', 'deployment', 'pipeline', 'release', 'build', 'rollback'],
    author: 'Velum Process Library',
    mermaidSource: `flowchart LR\n  Push((Git Push)) --> Build[Build, Lint & Tests]\n  Build --> Gate{All Checks Green?}\n  Gate -->|Pass| Canary[Canary Rollout 10%]\n  Gate -->|Fail| Block[Block Release & Notify PR]\n  Canary -->|Healthy| Prod((Production 100%))`,
    recommendedGridStyle: 'dots',
    buildElements: buildCiCdPipelineFlowchart,
  }),
  defineTemplate({
    id: 'flow-incident-triage',
    title: 'Incident Triage Decision Tree',
    defaultCanvasTitle: 'Incident Triage & Escalation Flow',
    category: 'flowchart',
    categoryLabel: 'Flowcharts & Processes',
    subcategory: 'SRE & Operations',
    description: 'Alert trigger, P0 impact decision diamond, SRE war-room escalation, and postmortem recovery.',
    tags: ['Flowchart', 'SRE', 'Operations', 'On-Call'],
    synonyms: ['pagerduty', 'sev1', 'p0', 'outage', 'runbook', 'escalation', 'postmortem'],
    author: 'Velum Process Library',
    recommendedGridStyle: 'dots',
    buildElements: buildIncidentTriageFlowchart,
  }),
  defineTemplate({
    id: 'flow-payment-checkout',
    title: 'Payment & Checkout Flow',
    defaultCanvasTitle: 'Payment Checkout Decision Flow',
    category: 'flowchart',
    categoryLabel: 'Flowcharts & Processes',
    subcategory: 'Commerce & Billing',
    description: 'Checkout initiation, fraud/risk scoring gate, card capture, 3DS fallback, and receipt emission.',
    tags: ['Flowchart', 'Payments', 'Commerce', '3DS'],
    synonyms: ['stripe', 'billing', 'fraud', 'checkout', 'card', 'ecommerce'],
    author: 'Velum Process Library',
    recommendedGridStyle: 'dots',
    buildElements: buildPaymentCheckoutFlowchart,
  }),

  // --- DATA & DATABASE (3) ---
  defineTemplate({
    id: 'data-er-schema',
    title: 'SaaS PostgreSQL ERD Schema',
    defaultCanvasTitle: 'SaaS PostgreSQL ERD Schema',
    category: 'data',
    categoryLabel: 'Data & Database',
    subcategory: 'ER Diagrams',
    description: 'Interactive PostgreSQL 16 ERD tables (organizations, users, workspaces, audit_logs) with PK/FK/UQ badges and crow’s-foot 1:N links.',
    tags: ['ERD', 'Database', 'SQL', 'Schema', 'Architecture'],
    synonyms: ['postgres', 'postgresql', 'mysql', 'rdbms', 'tables', 'foreign key', 'entity relationship', 'prisma', 'drizzle'],
    featured: true,
    author: 'Velum Data Library',
    recommendedGridStyle: 'grid',
    buildElements: buildErDatabaseSchema,
  }),
  defineTemplate({
    id: 'data-etl-warehouse',
    title: 'Modern ELT & Analytics Lakehouse',
    defaultCanvasTitle: 'ELT Medallion Lakehouse Pipeline',
    category: 'data',
    categoryLabel: 'Data & Database',
    subcategory: 'Data Pipelines',
    description: 'OLTP Postgres CDC ingestion to Bronze S3/Parquet lake, dbt SQL transforms, and Gold BI marts.',
    tags: ['ETL', 'ELT', 'Lakehouse', 'dbt', 'S3'],
    synonyms: ['object storage', 's3', 'snowflake', 'bigquery', 'parquet', 'warehouse', 'analytics', 'cdc'],
    author: 'Velum Data Library',
    recommendedGridStyle: 'grid',
    buildElements: buildEtlLakehousePipeline,
  }),
  defineTemplate({
    id: 'data-dfd-level1',
    title: 'Data Flow Diagram (Level 1)',
    defaultCanvasTitle: 'System Data Flow Diagram (Level 1)',
    category: 'data',
    categoryLabel: 'Data & Database',
    subcategory: 'Data Flow',
    description: 'External user entity, authentication and subscription processes, and D1/D2 data stores.',
    tags: ['DFD', 'Data Flow', 'Systems'],
    synonyms: ['dataflow', 'privacy', 'threat model', 'data store', 'compliance'],
    author: 'Velum Data Library',
    recommendedGridStyle: 'dots',
    buildElements: buildDfdLevel1,
  }),

  // --- SOFTWARE ENGINEERING (3) ---
  defineTemplate({
    id: 'eng-uml-sequence',
    title: 'OAuth2 / API Sequence Flow',
    defaultCanvasTitle: 'OAuth2 PKCE Sequence Diagram',
    category: 'engineering',
    categoryLabel: 'Software Engineering',
    subcategory: 'UML Sequence',
    description: 'Ordered lifelines and token exchange steps across Web SPA, OAuth2 Auth Server, and Resource API.',
    tags: ['UML', 'Sequence', 'OAuth2', 'JWT'],
    synonyms: ['handshake', 'pkce', 'authentication', 'api call', 'lifeline', 'protocol'],
    featured: true,
    author: 'Velum Engineering Library',
    recommendedGridStyle: 'grid',
    buildElements: buildUmlSequenceDiagram,
  }),
  defineTemplate({
    id: 'eng-state-machine',
    title: 'Order Lifecycle State Machine',
    defaultCanvasTitle: 'Order Lifecycle State Machine',
    category: 'engineering',
    categoryLabel: 'Software Engineering',
    subcategory: 'State Machines',
    description: 'Deterministic state transitions from Draft and Pending Payment through Paid, Fulfilled, or Refunded.',
    tags: ['State Machine', 'UML', 'FSM', 'Transitions'],
    synonyms: ['fsm', 'xstate', 'lifecycle', 'status', 'workflow', 'events'],
    author: 'Velum Engineering Library',
    recommendedGridStyle: 'dots',
    buildElements: buildStateMachineDiagram,
  }),
  defineTemplate({
    id: 'eng-k8s-deployment',
    title: 'Kubernetes Ingress & Pod Topology',
    defaultCanvasTitle: 'Kubernetes Production Cluster Topology',
    category: 'engineering',
    categoryLabel: 'Software Engineering',
    subcategory: 'Deployment',
    description: 'NGINX Ingress, ClusterIP Service, HPA-scaled App Pods, and StatefulSet PVC inside a cluster namespace.',
    tags: ['Kubernetes', 'K8s', 'DevOps', 'Containers'],
    synonyms: ['eks', 'gke', 'aks', 'docker', 'pods', 'helm', 'ingress', 'object storage', 'volume', 'pvc'],
    author: 'Velum Engineering Library',
    recommendedGridStyle: 'grid',
    buildElements: buildKubernetesTopology,
  }),

  // --- PLANNING & STRATEGY (2) ---
  defineTemplate({
    id: 'plan-arch-review',
    title: 'Architecture Review & RFC Canvas',
    defaultCanvasTitle: 'Architecture Review & ADR Workshop',
    category: 'planning',
    categoryLabel: 'Planning & Strategy',
    subcategory: 'Architecture Review',
    description: 'Complete technical review workspace combining system diagram, problem notes, trade-offs, and ADR decision.',
    tags: ['RFC', 'ADR', 'Architecture Review', 'Workshop'],
    synonyms: ['mural', 'design doc', 'decision record', 'tradeoffs', 'review', 'retrospective'],
    featured: true,
    author: 'Velum Planning Library',
    recommendedGridStyle: 'dots',
    buildElements: buildArchitectureReviewRfc,
  }),
  defineTemplate({
    id: 'plan-product-roadmap',
    title: 'Quarterly Product Roadmap',
    defaultCanvasTitle: 'Quarterly Engineering & Product Roadmap',
    category: 'planning',
    categoryLabel: 'Planning & Strategy',
    subcategory: 'Roadmaps',
    description: 'Now, Next, and Later milestone columns with dependency connectors across quarterly deliverables.',
    tags: ['Roadmap', 'Planning', 'Milestones', 'Strategy'],
    synonyms: ['quarterly', 'timeline', 'kanban', 'sprint', 'now next later', 'okr'],
    author: 'Velum Planning Library',
    recommendedGridStyle: 'dots',
    buildElements: buildProductRoadmap,
  }),
  defineTemplate({
    id: 'plan-sprint-retro',
    title: 'Agile Sprint Retrospective Board',
    defaultCanvasTitle: 'Sprint Retrospective Board',
    category: 'planning',
    categoryLabel: 'Planning & Strategy',
    subcategory: 'Workshops & Retros',
    description: 'Three framed retro columns (Went Well, Improve, Action Items) pre-populated with sticky notes for team rituals.',
    tags: ['Agile', 'Retrospective', 'Sticky Notes', 'Workshop'],
    synonyms: ['retro', 'scrum', 'sprint', 'standup', 'post-its', 'sticky', 'team'],
    featured: true,
    author: 'Velum Planning Library',
    recommendedGridStyle: 'dots',
    buildElements: () => {
      const f1 = createExcalidrawElement({
        id: 'retro_f1',
        type: 'frame',
        x: 60,
        y: 80,
        width: 280,
        height: 360,
        frameName: '1 · What Went Well',
        slideOrder: 1,
        strokeColor: '#059669',
        backgroundColor: 'transparent',
      });
      const f2 = createExcalidrawElement({
        id: 'retro_f2',
        type: 'frame',
        x: 370,
        y: 80,
        width: 280,
        height: 360,
        frameName: '2 · Needs Improvement',
        slideOrder: 2,
        strokeColor: '#D97706',
        backgroundColor: 'transparent',
      });
      const f3 = createExcalidrawElement({
        id: 'retro_f3',
        type: 'frame',
        x: 680,
        y: 80,
        width: 280,
        height: 360,
        frameName: '3 · Action Items',
        slideOrder: 3,
        strokeColor: '#4F46E5',
        backgroundColor: 'transparent',
      });
      const s1 = createExcalidrawElement({
        id: 'retro_s1',
        type: 'sticky',
        x: 84,
        y: 112,
        width: 232,
        height: 116,
        text: 'Zero-downtime deploy\nshipped ahead of SLA',
        strokeColor: '#059669',
        backgroundColor: '#D1FAE5',
        fillStyle: 'solid',
      });
      const s2 = createExcalidrawElement({
        id: 'retro_s2',
        type: 'sticky',
        x: 84,
        y: 248,
        width: 232,
        height: 116,
        text: 'Design & eng pairing\ncut review cycles 40%',
        strokeColor: '#059669',
        backgroundColor: '#D1FAE5',
        fillStyle: 'solid',
      });
      const s3 = createExcalidrawElement({
        id: 'retro_s3',
        type: 'sticky',
        x: 394,
        y: 112,
        width: 232,
        height: 116,
        text: 'Flaky e2e test suite\nblocked Friday merges',
        strokeColor: '#EAB308',
        backgroundColor: '#FEF08A',
        fillStyle: 'solid',
      });
      const s4 = createExcalidrawElement({
        id: 'retro_s4',
        type: 'sticky',
        x: 394,
        y: 248,
        width: 232,
        height: 116,
        text: 'API spec changes need\nearlier RFC sign-off',
        strokeColor: '#D97706',
        backgroundColor: '#FEF3C7',
        fillStyle: 'solid',
      });
      const s5 = createExcalidrawElement({
        id: 'retro_s5',
        type: 'sticky',
        x: 704,
        y: 112,
        width: 232,
        height: 116,
        text: 'Owner: @maya\nQuarantine flaky specs\nby Wednesday',
        strokeColor: '#4F46E5',
        backgroundColor: '#EEF2FF',
        fillStyle: 'solid',
      });
      const s6 = createExcalidrawElement({
        id: 'retro_s6',
        type: 'sticky',
        x: 704,
        y: 248,
        width: 232,
        height: 116,
        text: 'Owner: @alex\nAdd PR contract check\nto CI workflow',
        strokeColor: '#7C3AED',
        backgroundColor: '#F3E8FF',
        fillStyle: 'solid',
      });
      const a1 = makeBoundArrow('retro_a1', s3, 'right', s5, 'left', {
        text: 'Action',
        strokeColor: '#4F46E5',
        strokeStyle: 'dashed',
        arrowRouting: 'elbow',
      });
      const a2 = makeBoundArrow('retro_a2', s4, 'right', s6, 'left', {
        text: 'Action',
        strokeColor: '#7C3AED',
        strokeStyle: 'dashed',
        arrowRouting: 'elbow',
      });
      return [f1, f2, f3, s1, s2, s3, s4, s5, s6, a1, a2];
    },
  }),
  defineTemplate({
    id: 'plan-impact-effort',
    title: 'Product Impact vs. Effort 2×2 Matrix',
    defaultCanvasTitle: 'Product Impact vs. Effort Matrix',
    category: 'planning',
    categoryLabel: 'Planning & Strategy',
    subcategory: 'Prioritization',
    description: 'Four-quadrant prioritization grid mapping Quick Wins, Major Projects, Fill-Ins, and Thankless Tasks.',
    tags: ['2x2 Matrix', 'Prioritization', 'Product', 'Strategy'],
    synonyms: ['matrix', 'quadrant', 'impact', 'effort', 'rice', 'prioritize', 'backlog'],
    featured: true,
    author: 'Velum Planning Library',
    recommendedGridStyle: 'grid',
    buildElements: () => {
      const q1 = createExcalidrawElement({
        id: 'mat_q1',
        type: 'frame',
        x: 90,
        y: 80,
        width: 340,
        height: 220,
        frameName: 'Quick Wins · High Impact / Low Effort',
        slideOrder: 1,
        strokeColor: '#059669',
        backgroundColor: 'transparent',
      });
      const q2 = createExcalidrawElement({
        id: 'mat_q2',
        type: 'frame',
        x: 450,
        y: 80,
        width: 340,
        height: 220,
        frameName: 'Big Bets · High Impact / High Effort',
        slideOrder: 2,
        strokeColor: '#4F46E5',
        backgroundColor: 'transparent',
      });
      const q3 = createExcalidrawElement({
        id: 'mat_q3',
        type: 'frame',
        x: 90,
        y: 320,
        width: 340,
        height: 220,
        frameName: 'Fill-Ins · Low Impact / Low Effort',
        slideOrder: 3,
        strokeColor: '#0284C7',
        backgroundColor: 'transparent',
      });
      const q4 = createExcalidrawElement({
        id: 'mat_q4',
        type: 'frame',
        x: 450,
        y: 320,
        width: 340,
        height: 220,
        frameName: 'Reconsider · Low Impact / High Effort',
        slideOrder: 4,
        strokeColor: '#E11D48',
        backgroundColor: 'transparent',
      });
      const c1 = createExcalidrawElement({
        id: 'mat_c1',
        type: 'sticky',
        x: 118,
        y: 120,
        width: 140,
        height: 92,
        text: 'One-click\nSVG Export',
        strokeColor: '#059669',
        backgroundColor: '#D1FAE5',
        fillStyle: 'solid',
      });
      const c2 = createExcalidrawElement({
        id: 'mat_c2',
        type: 'sticky',
        x: 272,
        y: 120,
        width: 136,
        height: 92,
        text: 'Keyboard\nCheat Sheet',
        strokeColor: '#059669',
        backgroundColor: '#D1FAE5',
        fillStyle: 'solid',
      });
      const c3 = createExcalidrawElement({
        id: 'mat_c3',
        type: 'sticky',
        x: 478,
        y: 120,
        width: 146,
        height: 92,
        text: 'Multiplayer\nLive Cursors',
        strokeColor: '#4F46E5',
        backgroundColor: '#EEF2FF',
        fillStyle: 'solid',
      });
      const c4 = createExcalidrawElement({
        id: 'mat_c4',
        type: 'sticky',
        x: 638,
        y: 120,
        width: 132,
        height: 92,
        text: 'C4 Cloud\nAuto-Layout',
        strokeColor: '#7C3AED',
        backgroundColor: '#F3E8FF',
        fillStyle: 'solid',
      });
      const c5 = createExcalidrawElement({
        id: 'mat_c5',
        type: 'sticky',
        x: 118,
        y: 360,
        width: 148,
        height: 92,
        text: 'Custom Grid\nTint Presets',
        strokeColor: '#0284C7',
        backgroundColor: '#E0F2FE',
        fillStyle: 'solid',
      });
      const c6 = createExcalidrawElement({
        id: 'mat_c6',
        type: 'sticky',
        x: 478,
        y: 360,
        width: 152,
        height: 92,
        text: 'Legacy PDF\nMacro Import',
        strokeColor: '#E11D48',
        backgroundColor: '#FFE4E6',
        fillStyle: 'solid',
      });
      const a1 = makeBoundArrow('mat_a1', c2, 'right', c3, 'left', {
        text: 'Next',
        strokeColor: '#4F46E5',
        strokeStyle: 'dashed',
        arrowRouting: 'curved',
      });
      const a2 = makeBoundArrow('mat_a2', c5, 'top', c1, 'bottom', {
        text: 'Promote',
        strokeColor: '#059669',
        strokeStyle: 'dotted',
        arrowRouting: 'straight',
      });
      return [q1, q2, q3, q4, c1, c2, c3, c4, c5, c6, a1, a2];
    },
  }),
];

/* ============================================================================
 * 6. SKELETON VARIANT, INSTANTIATION & NON-OVERLAPPING INSERTION
 * ============================================================================ */

/**
 * Generates a clean blank-slate structural skeleton from any populated template
 * ("Blank vs Pre-populated" pattern): keeps geometry, colors, containers,
 * and bound connectors intact while replacing domain text with crisp placeholders.
 */
export function buildCleanSkeletonElements(elements: ExcalidrawElement[]): ExcalidrawElement[] {
  let nodeIdx = 0;
  let decisionIdx = 0;
  let containerIdx = 0;
  let noteIdx = 0;

  return elements.map((el) => {
    if (el.isDeleted) return el;
    if (el.type === 'frame') {
      containerIdx += 1;
      return {
        ...el,
        frameName: `Section ${containerIdx}`,
      };
    }
    if (el.type === 'arrow' || el.type === 'line') {
      return {
        ...el,
        text: el.text ? 'flow' : '',
      };
    }
    if (el.type === 'text') {
      return {
        ...el,
        text: 'Diagram Title',
      };
    }
    if (el.type === 'sticky') {
      noteIdx += 1;
      return {
        ...el,
        text: `Note ${noteIdx}\n• Add details`,
      };
    }
    if (el.type === 'diamond') {
      decisionIdx += 1;
      return {
        ...el,
        text: `Decision ${decisionIdx}?`,
      };
    }
    nodeIdx += 1;
    const prefix =
      el.shapeVariant === 'cylinder'
        ? 'Store'
        : el.shapeVariant === 'actor'
        ? 'Actor'
        : el.shapeVariant === 'cloud'
        ? 'External'
        : 'Step';
    return {
      ...el,
      text: `${prefix} ${nodeIdx}`,
    };
  });
}

let instantiationCounter = 0;

/**
 * Deep-clones an arbitrary array of elements with fresh unique IDs while remapping
 * internal arrow bindings, groupIds, and mindmapParentIds so copied or inserted
 * sub-diagrams stay 100% bound when moved.
 */
export function cloneElementsWithRemappedBindings(
  rawElements: ExcalidrawElement[],
  offsetX = 0,
  offsetY = 0,
  prefix = 'inst'
): ExcalidrawElement[] {
  instantiationCounter += 1;
  const suffix = `${Date.now().toString(36)}_${instantiationCounter.toString(36)}`;

  const idMap = new Map<string, string>();
  const groupMap = new Map<string, string>();

  rawElements.forEach((el, idx) => {
    idMap.set(el.id, `${prefix}_${el.id.slice(0, 18)}_${suffix}_${idx}`);
    if (el.groupIds && el.groupIds.length > 0) {
      el.groupIds.forEach((gid) => {
        if (!groupMap.has(gid)) {
          groupMap.set(gid, `grp_${suffix}_${groupMap.size}`);
        }
      });
    }
  });

  return rawElements.map((el) => {
    const mappedId = idMap.get(el.id) || `${prefix}_${el.id}_${suffix}`;
    const mappedStart =
      el.startBinding && idMap.has(el.startBinding.elementId)
        ? {
            ...el.startBinding,
            elementId: idMap.get(el.startBinding.elementId)!,
          }
        : null;
    const mappedEnd =
      el.endBinding && idMap.has(el.endBinding.elementId)
        ? {
            ...el.endBinding,
            elementId: idMap.get(el.endBinding.elementId)!,
          }
        : null;

    return {
      ...el,
      id: mappedId,
      x: Math.round(el.x + offsetX),
      y: Math.round(el.y + offsetY),
      locked: false,
      points: el.points ? el.points.map((p) => ({ x: p.x, y: p.y })) : undefined,
      controlPoint: el.controlPoint
        ? { x: el.controlPoint.x, y: el.controlPoint.y }
        : el.controlPoint ?? null,
      groupIds: el.groupIds
        ? el.groupIds.map((gid) => groupMap.get(gid) || gid)
        : undefined,
      mindmapParentId:
        el.mindmapParentId && idMap.has(el.mindmapParentId)
          ? idMap.get(el.mindmapParentId)
          : undefined,
      startBinding: mappedStart,
      endBinding: mappedEnd,
    };
  });
}

/**
 * Instantiates a built-in or custom template with fresh, globally unique element IDs,
 * remapped bindings/groups, optional skeleton placeholder mode, and optional world offset.
 */
export function instantiateCanvasTemplate(
  templateId: CanvasTemplateId,
  options: {
    customTemplates?: CanvasTemplateDefinition[];
    variant?: TemplateStartVariant;
    offset?: { x: number; y: number };
  } = {}
): InstantiatedTemplateResult {
  const pool = [...CANVAS_TEMPLATES, ...(options.customTemplates || [])];
  const template = pool.find((t) => t.id === templateId) || CANVAS_TEMPLATES[0];

  const rawBase = template.buildElements();
  const prepared =
    options.variant === 'skeleton' ? buildCleanSkeletonElements(rawBase) : rawBase;
  const offsetX = options.offset?.x ?? 0;
  const offsetY = options.offset?.y ?? 0;

  const elements = cloneElementsWithRemappedBindings(
    prepared,
    offsetX,
    offsetY,
    'tpl'
  );

  return {
    templateId: template.id,
    defaultTitle: template.defaultCanvasTitle,
    tags: [...template.tags],
    gridStyle: template.recommendedGridStyle,
    elements,
  };
}

/**
 * Computes a clean world-coordinate offset for inserting a template into an existing
 * canvas without overlapping any existing visible elements (places neatly to the right
 * of current bounds with breathing room, or at a clean origin if canvas is empty).
 */
export function computeNonOverlappingInsertOrigin(
  existingElements: ExcalidrawElement[],
  templateElements: ExcalidrawElement[]
): { offsetX: number; offsetY: number } {
  const visibleTemplate = templateElements.filter((e) => !e.isDeleted);
  if (visibleTemplate.length === 0) return { offsetX: 0, offsetY: 0 };

  let tplMinX = Infinity;
  let tplMinY = Infinity;
  for (const el of visibleTemplate) {
    const b = getNormalizedBounds(el);
    tplMinX = Math.min(tplMinX, b.minX);
    tplMinY = Math.min(tplMinY, b.minY);
  }

  const visibleExisting = existingElements.filter((e) => !e.isDeleted);
  if (visibleExisting.length === 0) {
    return {
      offsetX: Math.round(120 - tplMinX),
      offsetY: Math.round(90 - tplMinY),
    };
  }

  let exMinY = Infinity;
  let exMaxX = -Infinity;
  for (const el of visibleExisting) {
    const b = getNormalizedBounds(el);
    exMinY = Math.min(exMinY, b.minY);
    exMaxX = Math.max(exMaxX, b.maxX);
  }

  const targetX = exMaxX + 120;
  const targetY = exMinY;

  return {
    offsetX: Math.round(targetX - tplMinX),
    offsetY: Math.round(targetY - tplMinY),
  };
}

/* ============================================================================
 * 7. DIAGRAM INTELLIGENCE HELPERS (Containerization & Clean Bindings)
 * ============================================================================ */

/**
 * When a user selects and drags one or more `frame` containers (such as a VPC,
 * C4 boundary, or Swimlane), automatically expands the moving set to include
 * all unlocked child elements whose geometric center falls inside that frame.
 */
export function expandSelectionWithFrameChildren(
  elements: ExcalidrawElement[],
  selectedIds: string[]
): string[] {
  const result = new Set(selectedIds);
  const selectedFrames = elements.filter(
    (el) => !el.isDeleted && !el.locked && el.type === 'frame' && result.has(el.id)
  );
  if (selectedFrames.length === 0) return selectedIds;

  const frameBoundsList = selectedFrames.map((f) => getNormalizedBounds(f));

  for (const el of elements) {
    if (el.isDeleted || el.locked || el.type === 'frame' || result.has(el.id)) continue;
    const b = getNormalizedBounds(el);
    const isInside = frameBoundsList.some(
      (fb) =>
        b.centerX >= fb.minX &&
        b.centerX <= fb.maxX &&
        b.centerY >= fb.minY &&
        b.centerY <= fb.maxY
    );
    if (isInside) {
      result.add(el.id);
    }
  }

  return Array.from(result);
}

/**
 * Cleans stale `startBinding` / `endBinding` references on connectors after one
 * or more target shapes are deleted so arrows detach gracefully without broken IDs.
 */
export function cleanDanglingBindings(elements: ExcalidrawElement[]): ExcalidrawElement[] {
  const existingIds = new Set(elements.filter((e) => !e.isDeleted).map((e) => e.id));
  let mutated = false;

  const cleaned = elements.map((el) => {
    if (el.type !== 'arrow' && el.type !== 'line') return el;
    const startStale = Boolean(el.startBinding && !existingIds.has(el.startBinding.elementId));
    const endStale = Boolean(el.endBinding && !existingIds.has(el.endBinding.elementId));
    if (!startStale && !endStale) return el;
    mutated = true;
    return {
      ...el,
      startBinding: startStale ? null : el.startBinding,
      endBinding: endStale ? null : el.endBinding,
    };
  });

  return mutated ? cleaned : elements;
}

/* ============================================================================
 * 8. DISCOVERY, FILTERING, METADATA & VIEWPORT FRAMING
 * ============================================================================ */

export interface FilterTemplatesOptions {
  subcategory?: string;
  favoriteIds?: Set<string> | string[];
  recentIds?: string[];
}

/**
 * Filters templates by category tab, optional subcategory, synonym-aware free-text query,
 * favourites, and recently used ordering.
 */
export function filterCanvasTemplates(
  templates: CanvasTemplateDefinition[],
  category: CanvasTemplateFilterCategory,
  query: string,
  options: FilterTemplatesOptions = {}
): CanvasTemplateDefinition[] {
  const normalized = query.trim().toLowerCase();
  const favSet =
    options.favoriteIds instanceof Set
      ? options.favoriteIds
      : new Set(options.favoriteIds || []);
  const recentOrder = options.recentIds || [];
  const sub = options.subcategory && options.subcategory !== 'All' ? options.subcategory : '';

  const filtered = templates.filter((tpl) => {
    if (category === 'featured' && !tpl.featured) return false;
    if (category === 'favorites' && !favSet.has(tpl.id)) return false;
    if (category === 'recent' && !recentOrder.includes(tpl.id)) return false;
    if (category === 'custom' && !tpl.isCustom) return false;
    if (category === 'sketch') {
      const isSketch =
        tpl.category === 'sketch' ||
        tpl.tags.some((t) => t.toLowerCase().includes('sketch')) ||
        tpl.id.startsWith('sketch-');
      if (!isSketch) return false;
    } else if (category === 'workshop') {
      const isWorkshop =
        tpl.category === 'workshop' ||
        tpl.tags.some((t) => t.toLowerCase().includes('workshop')) ||
        tpl.id.startsWith('workshop-') ||
        tpl.id === 'plan-sprint-retro' ||
        tpl.id === 'plan-impact-effort';
      if (!isWorkshop) return false;
    } else if (category === 'architect') {
      const isArchitect =
        tpl.category === 'architecture' ||
        tpl.category === 'data' ||
        tpl.category === 'engineering' ||
        tpl.tags.some((t) => t.toLowerCase().includes('architecture') || t.toLowerCase().includes('c4')) ||
        tpl.id.startsWith('arch-') ||
        tpl.id.startsWith('data-');
      if (!isArchitect) return false;
    } else if (
      category !== 'all' &&
      category !== 'featured' &&
      category !== 'favorites' &&
      category !== 'recent' &&
      category !== 'custom' &&
      tpl.category !== category
    ) {
      return false;
    }

    if (sub && tpl.subcategory !== sub) return false;

    if (!normalized) return true;
    const haystack = [
      tpl.title,
      tpl.defaultCanvasTitle,
      tpl.categoryLabel,
      tpl.subcategory,
      tpl.description,
      ...tpl.tags,
      ...tpl.synonyms,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalized);
  });

  if (category === 'recent' && recentOrder.length > 0) {
    return [...filtered].sort(
      (a, b) => recentOrder.indexOf(a.id) - recentOrder.indexOf(b.id)
    );
  }

  if (category === 'architect') {
    const priorityOrder: CanvasTemplateId[] = [
      'arch-microservices',
      'arch-c4-container',
      'data-er-schema',
      'arch-rag-ai',
    ];
    return [...filtered].sort((a, b) => {
      const ia = priorityOrder.indexOf(a.id);
      const ib = priorityOrder.indexOf(b.id);
      const rankA = ia === -1 ? 999 : ia;
      const rankB = ib === -1 ? 999 : ib;
      return rankA - rankB;
    });
  }

  return filtered;
}

export function getSubcategoriesForCategory(
  templates: CanvasTemplateDefinition[],
  category: CanvasTemplateFilterCategory
): string[] {
  if (
    category === 'all' ||
    category === 'featured' ||
    category === 'favorites' ||
    category === 'recent' ||
    category === 'custom'
  ) {
    return [];
  }
  const set = new Set<string>();
  templates.forEach((tpl) => {
    if (tpl.category === category && tpl.subcategory) {
      set.add(tpl.subcategory);
    }
  });
  return Array.from(set);
}

/**
 * Summarizes element composition for template metadata labels and verification.
 */
export function computeTemplatePreviewSummary(
  elements: ExcalidrawElement[]
): TemplatePreviewSummary {
  const visible = elements.filter((e) => !e.isDeleted);
  let nodeCount = 0;
  let connectorCount = 0;
  let frameCount = 0;

  for (const el of visible) {
    if (el.type === 'arrow' || el.type === 'line') {
      connectorCount += 1;
    } else if (el.type === 'frame') {
      frameCount += 1;
    } else if (el.type !== 'text') {
      nodeCount += 1;
    }
  }

  return {
    totalElements: visible.length,
    nodeCount,
    connectorCount,
    frameCount,
  };
}

/**
 * Computes initial viewport scroll offset to frame a template cleanly near the center
 * of a standard desktop studio viewport without clipping under top rails.
 */
export function computeInitialTemplateViewport(
  elements: ExcalidrawElement[]
): { scrollX: number; scrollY: number; zoom: number } {
  const visible = elements.filter((e) => !e.isDeleted);
  if (visible.length === 0) {
    return { scrollX: 0, scrollY: 0, zoom: 1 };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const el of visible) {
    const b = getNormalizedBounds(el);
    minX = Math.min(minX, b.minX);
    minY = Math.min(minY, b.minY);
    maxX = Math.max(maxX, b.maxX);
    maxY = Math.max(maxY, b.maxY);
  }

  const contentWidth = Math.max(1, maxX - minX);
  const contentHeight = Math.max(1, maxY - minY);
  const zoom = contentWidth > 1020 || contentHeight > 560 ? 0.88 : 1;
  const targetCenterX = 700;
  const targetCenterY = 430;
  const contentCenterX = minX + contentWidth / 2;
  const contentCenterY = minY + contentHeight / 2;

  return {
    scrollX: Math.round(targetCenterX - contentCenterX * zoom),
    scrollY: Math.round(targetCenterY - contentCenterY * zoom),
    zoom,
  };
}

/* ============================================================================
 * 9. LOCAL PERSISTENCE FOR FAVOURITES, RECENTS & CUSTOM TEMPLATES
 * ============================================================================ */

function getSafeStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // ignore SSR / sandbox storage restrictions
  }
  return null;
}

export function loadTemplatePreferences(): TemplatePreferences {
  const store = getSafeStorage();
  if (!store) return { favoriteIds: [], recentIds: [] };
  try {
    const raw = store.getItem(STORAGE_KEY_TEMPLATE_PREFS);
    if (!raw) return { favoriteIds: [], recentIds: [] };
    const parsed = JSON.parse(raw);
    return {
      favoriteIds: Array.isArray(parsed?.favoriteIds) ? parsed.favoriteIds : [],
      recentIds: Array.isArray(parsed?.recentIds) ? parsed.recentIds : [],
    };
  } catch {
    return { favoriteIds: [], recentIds: [] };
  }
}

export function saveTemplatePreferences(prefs: TemplatePreferences): void {
  const store = getSafeStorage();
  if (!store) return;
  try {
    store.setItem(STORAGE_KEY_TEMPLATE_PREFS, JSON.stringify(prefs));
  } catch {
    // ignore quota errors
  }
}

export function toggleFavoriteTemplateId(
  prefs: TemplatePreferences,
  templateId: string
): TemplatePreferences {
  const exists = prefs.favoriteIds.includes(templateId);
  const next: TemplatePreferences = {
    ...prefs,
    favoriteIds: exists
      ? prefs.favoriteIds.filter((id) => id !== templateId)
      : [templateId, ...prefs.favoriteIds],
  };
  saveTemplatePreferences(next);
  return next;
}

export function recordRecentTemplateId(
  prefs: TemplatePreferences,
  templateId: string
): TemplatePreferences {
  if (templateId === 'blank') return prefs;
  const deduped = [templateId, ...prefs.recentIds.filter((id) => id !== templateId)].slice(
    0,
    MAX_RECENT_TEMPLATES
  );
  const next: TemplatePreferences = {
    ...prefs,
    recentIds: deduped,
  };
  saveTemplatePreferences(next);
  return next;
}

export function hydrateStoredCustomTemplate(
  stored: StoredCustomTemplate
): CanvasTemplateDefinition {
  const safeElements = Array.isArray(stored.elements) ? stored.elements : [];
  return {
    id: stored.id,
    title: stored.title,
    defaultCanvasTitle: stored.defaultCanvasTitle || stored.title,
    category: stored.category,
    categoryLabel: CATEGORY_LABELS[stored.category] || 'Custom Template',
    subcategory: stored.subcategory || 'Custom',
    description:
      stored.description ||
      'Reusable custom diagram template saved from your Velum Studio canvas.',
    tags: stored.tags?.length ? stored.tags : ['Custom'],
    synonyms: ['custom', 'personal', 'saved', 'my template'],
    author: 'Saved by You',
    isCustom: true,
    createdAt: stored.createdAt,
    recommendedGridStyle: stored.recommendedGridStyle || 'dots',
    buildElements: () => safeElements.map((el) => ({ ...el })),
    previewElements: safeElements,
  };
}

export function loadCustomTemplates(): CanvasTemplateDefinition[] {
  const store = getSafeStorage();
  if (!store) return [];
  try {
    const raw = store.getItem(STORAGE_KEY_CUSTOM_TEMPLATES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.id === 'string' && Array.isArray(item.elements))
      .map((item) => hydrateStoredCustomTemplate(item as StoredCustomTemplate));
  } catch {
    return [];
  }
}

export function createAndSaveCustomTemplate(input: {
  title: string;
  category: Exclude<CanvasTemplateCategory, 'blank' | 'custom'>;
  subcategory?: string;
  description?: string;
  gridStyle?: CanvasGridStyle;
  elements: ExcalidrawElement[];
}): CanvasTemplateDefinition[] {
  const visible = input.elements.filter((e) => !e.isDeleted);
  const normalized = cloneElementsWithRemappedBindings(visible, 0, 0, 'ctpl');
  const record: StoredCustomTemplate = {
    id: `custom_tpl_${Date.now().toString(36)}`,
    title: input.title.trim() || 'Untitled Custom Template',
    defaultCanvasTitle: input.title.trim() || 'Untitled Canvas',
    category: input.category,
    subcategory: input.subcategory?.trim() || 'Team Standard',
    description:
      input.description?.trim() ||
      `Reusable ${CATEGORY_LABELS[input.category].toLowerCase()} template with ${visible.length} editable elements.`,
    tags: ['Custom', CATEGORY_LABELS[input.category]],
    recommendedGridStyle: input.gridStyle || 'dots',
    createdAt: new Date().toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }),
    elements: normalized,
  };

  const store = getSafeStorage();
  let existingRaw: StoredCustomTemplate[] = [];
  if (store) {
    try {
      const prev = JSON.parse(store.getItem(STORAGE_KEY_CUSTOM_TEMPLATES) || '[]');
      if (Array.isArray(prev)) existingRaw = prev;
    } catch {
      existingRaw = [];
    }
    const nextRaw = [record, ...existingRaw].slice(0, MAX_CUSTOM_TEMPLATES);
    try {
      store.setItem(STORAGE_KEY_CUSTOM_TEMPLATES, JSON.stringify(nextRaw));
    } catch {
      // ignore storage quota errors
    }
    return nextRaw.map(hydrateStoredCustomTemplate);
  }

  return [hydrateStoredCustomTemplate(record)];
}

export function deleteStoredCustomTemplate(templateId: string): CanvasTemplateDefinition[] {
  const store = getSafeStorage();
  if (!store) return [];
  try {
    const prev = JSON.parse(store.getItem(STORAGE_KEY_CUSTOM_TEMPLATES) || '[]');
    if (!Array.isArray(prev)) return [];
    const nextRaw = prev.filter((item: StoredCustomTemplate) => item.id !== templateId);
    store.setItem(STORAGE_KEY_CUSTOM_TEMPLATES, JSON.stringify(nextRaw));
    return nextRaw.map(hydrateStoredCustomTemplate);
  } catch {
    return [];
  }
}
