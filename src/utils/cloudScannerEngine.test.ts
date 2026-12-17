import test from 'node:test';
import assert from 'node:assert/strict';
import {
  scanCloudResources,
  convertInventoryToCanvasNodes,
  computeCloudImportOrigin,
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

test('cloudScannerEngine - Convert inventory to canvas nodes and compute non-overlapping import origin', () => {
  const aws = scanCloudResources('aws');
  const existing: ExcalidrawElement[] = [
    {
      id: 'existing_1',
      type: 'rectangle',
      x: 100,
      y: 100,
      width: 300,
      height: 180,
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
  const origin = computeCloudImportOrigin(existing, { x: 100, y: 100 });
  assert.ok(origin.x >= 100 + 300);

  const nodes = convertInventoryToCanvasNodes(aws, { x: 200, y: 150 });
  assert.equal(nodes.length, aws.resources.length);
  assert.equal(nodes[0].x, 200);
  assert.equal(nodes[0].y, 150);
  assert.equal(nodes[0].type, 'rectangle');
  assert.ok(nodes[0].c4Title);
  assert.ok(nodes[0].c4Technology);
  assert.ok(nodes[0].text?.includes('/mo'));
});

test('cloudScannerEngine - Detect missing, config mismatch, and orphaned diagram drift', () => {
  const aws = scanCloudResources('aws');

  const elements: ExcalidrawElement[] = [
    {
      id: 'n1',
      type: 'rectangle',
      x: 0,
      y: 0,
      width: 100,
      height: 50,
      c4Title: 'Public API Load Balancer',
      c4Technology: 'Legacy Classic ELB',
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
    {
      id: 'n_orphan',
      type: 'rectangle',
      x: 200,
      y: 0,
      width: 120,
      height: 60,
      c4Title: 'Decommissioned FTP Relay',
      c4Technology: 'Legacy Service',
      angle: 0,
      strokeColor: '#000',
      backgroundColor: '#fff',
      fillStyle: 'solid',
      strokeWidth: 1,
      strokeStyle: 'solid',
      roughness: 0,
      opacity: 100,
      roundness: false,
      seed: 2,
      version: 1,
      isDeleted: false,
    },
  ];

  const report = detectDriftBetweenInventoryAndDiagram(aws, elements);
  assert.equal(report.provider, 'aws');
  assert.equal(report.totalLiveResources, aws.resources.length);
  assert.ok(report.driftItems.some((d) => d.driftType === 'config_mismatch'));
  assert.ok(report.driftItems.some((d) => d.driftType === 'missing_in_cloud'));
  assert.ok(report.driftItems.some((d) => d.driftType === 'missing_in_diagram'));
  assert.ok(report.healthScorePct < 100);
});
