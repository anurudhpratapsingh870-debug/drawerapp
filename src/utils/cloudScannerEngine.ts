/**
 * Enterprise Cloud Data Sources Scanner Engine
 *
 * Implements automated infrastructure discovery and drift detection for:
 * AWS, Google Cloud (GCP), Microsoft Azure, ServiceNow CMDB, and Cisco/VMware.
 * Maps discovered resources to visual C4 / architecture nodes and detects diagram drift.
 */

import type { ExcalidrawElement } from '../types/excalidraw.ts';

export type CloudProviderId = 'aws' | 'gcp' | 'azure' | 'servicenow' | 'cisco';

export interface DiscoveredResource {
  id: string;
  name: string;
  type: string;
  category: 'compute' | 'database' | 'storage' | 'network' | 'queue' | 'security';
  region?: string;
  status: 'running' | 'stopped' | 'provisioning' | 'degraded';
  metadata: Record<string, string | number>;
  estimatedMonthlyCost: number;
}

export interface CloudInventory {
  provider: CloudProviderId;
  providerLabel: string;
  scannedAt: string;
  accountOrProjectId: string;
  resources: DiscoveredResource[];
  totalMonthlyCost: number;
  regionCount: number;
}

export interface CloudDriftItem {
  resourceId: string;
  name: string;
  type: string;
  driftType: 'missing_in_diagram' | 'missing_in_cloud' | 'config_mismatch';
  details: string;
  severity: 'low' | 'medium' | 'high';
}

export interface CloudDriftReport {
  provider: CloudProviderId;
  analyzedAt: string;
  totalLiveResources: number;
  totalDiagramNodes: number;
  inSyncCount: number;
  driftItems: CloudDriftItem[];
  healthScorePct: number;
}

export const CLOUD_PROVIDER_LABELS: Record<CloudProviderId, string> = {
  aws: 'Amazon Web Services (AWS)',
  gcp: 'Google Cloud Platform (GCP)',
  azure: 'Microsoft Azure',
  servicenow: 'ServiceNow CMDB',
  cisco: 'Cisco & VMware Enterprise Network',
};

/**
 * Procedurally generates realistic cloud inventory for a provider and project
 */
export function scanCloudResources(
  provider: CloudProviderId,
  options?: { accountId?: string; region?: string }
): CloudInventory {
  const account = options?.accountId || (provider === 'aws' ? '123456789012' : 'prod-infra-cluster');
  const primaryRegion = options?.region || (provider === 'aws' ? 'us-east-1' : provider === 'gcp' ? 'us-central1' : 'eastus');

  let resources: DiscoveredResource[] = [];

  if (provider === 'aws') {
    resources = [
      {
        id: 'alb-main-pub',
        name: 'Public API Load Balancer',
        type: 'Application Load Balancer',
        category: 'network',
        region: primaryRegion,
        status: 'running',
        metadata: { scheme: 'internet-facing', cert: 'ACM-Active' },
        estimatedMonthlyCost: 28,
      },
      {
        id: 'ecs-api-cluster',
        name: 'Core Backend ECS Cluster',
        type: 'ECS Fargate Service',
        category: 'compute',
        region: primaryRegion,
        status: 'running',
        metadata: { tasks: 8, cpu: '2 vCPU', memory: '4 GB' },
        estimatedMonthlyCost: 240,
      },
      {
        id: 'rds-pg-primary',
        name: 'PostgreSQL 16 Multi-AZ',
        type: 'Amazon Aurora RDS',
        category: 'database',
        region: primaryRegion,
        status: 'running',
        metadata: { instance: 'db.r6g.xlarge', storageGb: 250 },
        estimatedMonthlyCost: 320,
      },
      {
        id: 'redis-cache-cluster',
        name: 'ElastiCache Redis',
        type: 'Amazon ElastiCache',
        category: 'database',
        region: primaryRegion,
        status: 'running',
        metadata: { nodes: 2, engine: 'Redis 7.1' },
        estimatedMonthlyCost: 75,
      },
      {
        id: 's3-assets-vault',
        name: 'calque-prod-assets-vault',
        type: 'Amazon S3 Bucket',
        category: 'storage',
        region: primaryRegion,
        status: 'running',
        metadata: { sizeGb: 840, encryption: 'AES-256' },
        estimatedMonthlyCost: 19,
      },
      {
        id: 'sqs-jobs-queue',
        name: 'background-worker-queue',
        type: 'Amazon SQS FIFO',
        category: 'queue',
        region: primaryRegion,
        status: 'running',
        metadata: { deadLetter: 'sqs-jobs-dlq' },
        estimatedMonthlyCost: 8,
      },
    ];
  } else if (provider === 'gcp') {
    resources = [
      {
        id: 'gcp-gke-cluster',
        name: 'Enterprise GKE Cluster',
        type: 'Google Kubernetes Engine',
        category: 'compute',
        region: primaryRegion,
        status: 'running',
        metadata: { nodes: 6, nodeType: 'e2-standard-4' },
        estimatedMonthlyCost: 290,
      },
      {
        id: 'gcp-cloud-sql',
        name: 'Production Cloud SQL',
        type: 'Cloud SQL Postgres',
        category: 'database',
        region: primaryRegion,
        status: 'running',
        metadata: { HA: 'Regional', tier: 'db-custom-4-16384' },
        estimatedMonthlyCost: 210,
      },
      {
        id: 'gcp-pubsub-bus',
        name: 'Domain Event Bus',
        type: 'Google Cloud Pub/Sub',
        category: 'queue',
        region: primaryRegion,
        status: 'running',
        metadata: { topics: 4, subscriptions: 12 },
        estimatedMonthlyCost: 15,
      },
      {
        id: 'gcp-gcs-bucket',
        name: 'calque-global-artifacts',
        type: 'Cloud Storage Multi-Region',
        category: 'storage',
        region: 'US',
        status: 'running',
        metadata: { storageClass: 'Standard' },
        estimatedMonthlyCost: 22,
      },
    ];
  } else if (provider === 'azure') {
    resources = [
      {
        id: 'az-aks-cluster',
        name: 'Azure Kubernetes Service',
        type: 'AKS Managed Cluster',
        category: 'compute',
        region: primaryRegion,
        status: 'running',
        metadata: { pools: 2, k8sVersion: '1.29' },
        estimatedMonthlyCost: 260,
      },
      {
        id: 'az-cosmos-db',
        name: 'Global Session Store',
        type: 'Azure Cosmos DB',
        category: 'database',
        region: primaryRegion,
        status: 'running',
        metadata: { api: 'NoSQL', consistency: 'Session' },
        estimatedMonthlyCost: 180,
      },
      {
        id: 'az-blob-store',
        name: 'calqueblobprod',
        type: 'Azure Blob Storage',
        category: 'storage',
        region: primaryRegion,
        status: 'running',
        metadata: { tier: 'Hot', replication: 'GRS' },
        estimatedMonthlyCost: 35,
      },
    ];
  } else if (provider === 'servicenow') {
    resources = [
      {
        id: 'cmdb-ci-checkout',
        name: 'Checkout & Billing Service',
        type: 'Business Service (Tier 1)',
        category: 'compute',
        status: 'running',
        metadata: { sla: '99.99%', ownerGroup: 'Payments-Platform' },
        estimatedMonthlyCost: 400,
      },
      {
        id: 'cmdb-ci-crm',
        name: 'Customer Record System',
        type: 'Enterprise App CI',
        category: 'database',
        status: 'running',
        metadata: { rpo: '15m', rto: '1h' },
        estimatedMonthlyCost: 350,
      },
    ];
  } else {
    // cisco
    resources = [
      {
        id: 'cisco-catalyst-core',
        name: 'Core Border Gateway Router',
        type: 'Cisco Catalyst 8000',
        category: 'network',
        status: 'running',
        metadata: { throughput: '40Gbps', bgpPeers: 4 },
        estimatedMonthlyCost: 150,
      },
      {
        id: 'vmware-esxi-pool',
        name: 'DC-East ESXi Host Cluster',
        type: 'VMware vSphere Cluster',
        category: 'compute',
        status: 'running',
        metadata: { hosts: 8, vcpus: 256, ramGb: 1024 },
        estimatedMonthlyCost: 520,
      },
    ];
  }

  const totalCost = resources.reduce((acc, r) => acc + r.estimatedMonthlyCost, 0);

  return {
    provider,
    providerLabel: CLOUD_PROVIDER_LABELS[provider],
    scannedAt: new Date().toISOString(),
    accountOrProjectId: account,
    resources,
    totalMonthlyCost: totalCost,
    regionCount: new Set(resources.map((r) => r.region).filter(Boolean)).size || 1,
  };
}

/**
 * Converts a cloud inventory into styled visual diagram canvas nodes
 */
export function convertInventoryToCanvasNodes(
  inventory: CloudInventory,
  origin = { x: 100, y: 100 }
): ExcalidrawElement[] {
  const elements: ExcalidrawElement[] = [];
  const colWidth = 240;
  const rowHeight = 110;
  const cols = 3;

  inventory.resources.forEach((res, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);

    const x = origin.x + col * (colWidth + 28);
    const y = origin.y + row * (rowHeight + 24);

    let badgeIcon = 'AWS';
    let strokeColor = '#f59e0b';
    let bgColor = '#fffbeb';

    if (inventory.provider === 'gcp') {
      badgeIcon = 'GCP';
      strokeColor = '#3b82f6';
      bgColor = '#eff6ff';
    } else if (inventory.provider === 'azure') {
      badgeIcon = 'AZURE';
      strokeColor = '#06b6d4';
      bgColor = '#ecfeff';
    } else if (inventory.provider === 'servicenow') {
      badgeIcon = 'CMDB';
      strokeColor = '#10b981';
      bgColor = '#ecfdf5';
    } else if (inventory.provider === 'cisco') {
      badgeIcon = 'NET';
      strokeColor = '#6366f1';
      bgColor = '#eef2ff';
    }

    elements.push({
      id: `cloud_node_${res.id}_${Date.now()}`,
      type: 'rectangle',
      x,
      y,
      width: colWidth,
      height: rowHeight,
      angle: 0,
      strokeColor,
      backgroundColor: bgColor,
      fillStyle: 'solid',
      strokeWidth: 1.5,
      strokeStyle: 'solid',
      roughness: 0,
      opacity: 100,
      roundness: false,
      seed: 8000 + idx,
      version: 1,
      isDeleted: false,
      c4Title: res.name,
      c4Technology: res.type,
      c4Description: `${res.region ? res.region + ' · ' : ''}$${res.estimatedMonthlyCost}/mo · ${res.status}`,
      shapeVariant: 'index-card',
      text: `${res.name}\n${res.type}\n$${res.estimatedMonthlyCost}/mo`,
      fontSize: 13,
      fontFamily: 2,
      textAlign: 'left',
      verticalAlign: 'top',
      textColor: '#0f172a',
    });
  });

  return elements;
}

/**
 * Computes a non-overlapping canvas origin to the right of existing diagram nodes.
 */
export function computeCloudImportOrigin(
  existingElements: ExcalidrawElement[],
  defaultOrigin = { x: 100, y: 100 }
): { x: number; y: number } {
  const active = existingElements.filter((e) => !e.isDeleted);
  if (active.length === 0) return defaultOrigin;
  let maxX = -Infinity;
  let minY = Infinity;
  for (const el of active) {
    const right = (Number(el.x) || 0) + Math.max(40, Number(el.width) || 0);
    const top = Number(el.y) || 0;
    if (right > maxX) maxX = right;
    if (top < minY) minY = top;
  }
  if (!Number.isFinite(maxX)) return defaultOrigin;
  return {
    x: Math.round(maxX + 120),
    y: Number.isFinite(minY) ? Math.max(60, Math.round(minY)) : defaultOrigin.y,
  };
}

/**
 * Detects discrepancies (drift) between actual cloud infrastructure and canvas diagram nodes
 */
export function detectDriftBetweenInventoryAndDiagram(
  inventory: CloudInventory,
  elements: ExcalidrawElement[]
): CloudDriftReport {
  const activeNodes = elements.filter((e) => !e.isDeleted && e.type !== 'arrow' && e.type !== 'line');
  const nodeEntries = activeNodes.map((n) => ({
    el: n,
    titleLower: (n.c4Title || n.text || '').toLowerCase().trim(),
    techLower: (n.c4Technology || n.c4Description || n.text || '').toLowerCase().trim(),
  }));

  const driftItems: CloudDriftItem[] = [];
  let inSyncCount = 0;
  const matchedNodeIds = new Set<string>();

  for (const res of inventory.resources) {
    const resName = res.name.toLowerCase().trim();
    const matched = nodeEntries.find(
      (entry) =>
        entry.titleLower.length > 0 &&
        (entry.titleLower.includes(resName) || resName.includes(entry.titleLower))
    );

    if (!matched) {
      driftItems.push({
        resourceId: res.id,
        name: res.name,
        type: res.type,
        driftType: 'missing_in_diagram',
        details: `Discovered active ${res.type} in ${res.region || 'cloud'} but omitted from architecture board.`,
        severity: res.category === 'database' || res.category === 'security' ? 'high' : 'medium',
      });
    } else {
      matchedNodeIds.add(matched.el.id);
      inSyncCount++;

      // Check for configuration / technology / cost mismatch on mapped nodes
      const expectedTypeKeyword = res.type.toLowerCase().split(/[\s/(]+/)[0];
      const hasTechMismatch =
        Boolean(matched.el.c4Technology) &&
        expectedTypeKeyword.length >= 3 &&
        !matched.techLower.includes(expectedTypeKeyword);
      const hasRegionMismatch =
        Boolean(res.region) &&
        Boolean(matched.el.c4Description) &&
        /us-|eu-|ap-/.test(matched.el.c4Description!) &&
        !matched.el.c4Description!.toLowerCase().includes(res.region!.toLowerCase());

      if (hasTechMismatch || hasRegionMismatch) {
        driftItems.push({
          resourceId: `${res.id}_cfg`,
          name: res.name,
          type: res.type,
          driftType: 'config_mismatch',
          details: hasRegionMismatch
            ? `Diagram specifies a different region than live ${res.region} deployment.`
            : `Diagram technology "${matched.el.c4Technology}" differs from live "${res.type}".`,
          severity: res.category === 'database' || res.category === 'security' ? 'high' : 'low',
        });
      }
    }
  }

  // Flag orphaned infra nodes on the board that are missing in the scanned cloud inventory
  for (const entry of nodeEntries) {
    if (matchedNodeIds.has(entry.el.id)) continue;
    const isCloudOrInfraNode =
      entry.el.id.startsWith('cloud_node_') ||
      entry.el.shapeVariant === 'index-card' ||
      Boolean(entry.el.c4Technology);
    if (!isCloudOrInfraNode || !entry.titleLower) continue;

    driftItems.push({
      resourceId: `orphan_${entry.el.id}`,
      name: entry.el.c4Title || entry.el.text?.split('\n')[0] || entry.el.id,
      type: entry.el.c4Technology || 'Diagram Node',
      driftType: 'missing_in_cloud',
      details: `Present on architecture board but not found in ${inventory.provider.toUpperCase()} live inventory.`,
      severity: 'medium',
    });
  }

  const total = inventory.resources.length;
  const mismatchPenalty = driftItems.filter((d) => d.driftType !== 'missing_in_diagram').length;
  const baseHealth = total > 0 ? Math.round((inSyncCount / total) * 100) : 100;
  const healthScorePct = Math.max(0, baseHealth - mismatchPenalty * 5);

  return {
    provider: inventory.provider,
    analyzedAt: new Date().toISOString(),
    totalLiveResources: total,
    totalDiagramNodes: activeNodes.length,
    inSyncCount,
    driftItems,
    healthScorePct,
  };
}
