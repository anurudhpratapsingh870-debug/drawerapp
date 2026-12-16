import test from 'node:test';
import assert from 'node:assert/strict';
import {
  scanCloudResources,
  convertInventoryToCanvasNodes,
  detectDriftBetweenInventoryAndDiagram,
} from './cloudScannerEngine';
import { ExcalidrawElement } from '../types/excalidraw';

test('cloudScannerEngine - Scan AWS, GCP, and ServiceNow resources', () => {
  const aws = scanCloudResources('aws');
  assert.equal(aws.provider, 'aws');
  assert.ok(aws.resources.length >= 5);
  assert.ok(aws.totalMonthlyCost > 0);
  assert.ok(aws.resources.some((r) => r.type.includes('Aurora') || r.type.includes('RDS')));

  const gcp = scanCloudResources('gcp');
  assert.equal(gcp.provider, 'gcp');
  assert.ok(gcp.resources.some((r) => r.type.includes('Kubernetes') || r.type.includes('GKE')));

  const sn = scanCloudResources('servicenow');
  assert.equal(sn.provider, 'servicenow');
  assert.ok(sn.resources.some((r) => r.name.includes('Billing') || r.name.includes('CRM')));
});

test('cloudScannerEngine - Convert inventory to canvas nodes', () => {
  const aws = scanCloudResources('aws');
  const nodes = convertInventoryToCanvasNodes(aws, { x: 200, y: 150 });

  assert.equal(nodes.length, aws.resources.length);
  assert.equal(nodes[0].x, 200);
  assert.equal(nodes[0].y, 150);
  assert.equal(nodes[0].type, 'rectangle');
  assert.ok(nodes[0].c4Title);
  assert.ok(nodes[0].c4Technology);
  assert.ok(nodes[0].text?.includes('/mo'));
});

test('cloudScannerEngine - Detect architecture drift against diagram', () => {
  const aws = scanCloudResources('aws');

  // Partial diagram missing some resources
  const elements: ExcalidrawElement[] = [
    {
      id: 'n1',
      type: 'rectangle',
      x: 0,
      y: 0,
      width: 100,
      height: 50,
      c4Title: 'Public API Load Balancer',
      angle: 0,
      strokeColor: '#000',
      backgroundColor: '#fff',
      fillStyle: 'solid',
      strokeWidth: 1,
      strokeStyle: 'solid',
      roughness: 0,
      opacity: 100,
      roundness: false,
      seed: 1,
      version: 1,
      isDeleted: false,
    },
  ];

  const report = detectDriftBetweenInventoryAndDiagram(aws, elements);
  assert.equal(report.provider, 'aws');
  assert.equal(report.totalLiveResources, aws.resources.length);
  assert.equal(report.inSyncCount, 1);
  assert.ok(report.driftItems.length > 0);
  assert.ok(report.healthScorePct < 100);
  assert.ok(report.driftItems.some((d) => d.name.includes('Aurora') || d.name.includes('PostgreSQL')));
});
