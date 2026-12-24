import React, { useState } from 'react';
import { ExcalidrawElement, SceneDocument } from '../../types/excalidraw';
import {
  CloudDriftReport,
  CloudInventory,
  CloudProviderId,
  computeCloudImportOrigin,
  convertInventoryToCanvasNodes,
  detectDriftBetweenInventoryAndDiagram,
  scanCloudResources,
} from '../../utils/cloudScannerEngine';
import { IconCheck, IconCloud, IconPlus } from '../icons/VelumIcons';
import {
  Badge,
  Button,
  CalqueGlidingTabs,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  ErrorState,
  Field,
  Select,
  Skeleton,
  SkeletonTableRows,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  emitCalqueToast,
} from '../ui';

interface CloudScannerModalProps {
  scene: SceneDocument;
  onClose: () => void;
  onImportElements: (
    elements: ExcalidrawElement[],
    meta?: { provider: CloudProviderId; providerLabel: string; region: string }
  ) => void;
}

const PROVIDERS: { id: CloudProviderId; name: string; icon: string }[] = [
  { id: 'aws', name: 'Amazon Web Services', icon: 'AWS' },
  { id: 'gcp', name: 'Google Cloud Platform', icon: 'GCP' },
  { id: 'azure', name: 'Microsoft Azure', icon: 'AZR' },
  { id: 'servicenow', name: 'ServiceNow CMDB', icon: 'SNOW' },
  { id: 'cisco', name: 'Cisco DNA / Meraki', icon: 'CSCO' },
];

const REGION_OPTIONS = [
  { value: 'us-east-1', label: 'us-east-1 (N. Virginia)' },
  { value: 'us-west-2', label: 'us-west-2 (Oregon)' },
  { value: 'eu-central-1', label: 'eu-central-1 (Frankfurt)' },
  { value: 'ap-southeast-1', label: 'ap-southeast-1 (Singapore)' },
];

export function CloudScannerModal({ scene, onClose, onImportElements }: CloudScannerModalProps) {
  const [selectedProvider, setSelectedProvider] = useState<CloudProviderId>('aws');
  const [selectedRegion, setSelectedRegion] = useState('us-east-1');
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [inventory, setInventory] = useState<CloudInventory | null>(null);
  const [driftReport, setDriftReport] = useState<CloudDriftReport | null>(null);
  const [importSuccess, setImportSuccess] = useState(false);

  const handleScan = () => {
    setIsScanning(true);
    setScanError(null);
    setImportSuccess(false);
    window.setTimeout(() => {
      try {
        const inv = scanCloudResources(selectedProvider, { region: selectedRegion });
        const drift = detectDriftBetweenInventoryAndDiagram(inv, scene.elements);
        setInventory(inv);
        setDriftReport(drift);
        emitCalqueToast({
          title: `Discovered ${inv.resources.length} ${inv.providerLabel} resources`,
          tone: 'success',
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Cloud resource scan failed.';
        setScanError(msg);
      } finally {
        setIsScanning(false);
      }
    }, 350);
  };

  const handleImport = () => {
    if (!inventory) return;
    const origin = computeCloudImportOrigin(scene.elements, { x: 100, y: 100 });
    const canvasNodes = convertInventoryToCanvasNodes(inventory, origin);
    onImportElements(canvasNodes, {
      provider: inventory.provider,
      providerLabel: inventory.providerLabel,
      region: selectedRegion,
    });
    setImportSuccess(true);
    emitCalqueToast({
      title: `Imported ${canvasNodes.length} cloud nodes to canvas`,
      tone: 'success',
    });
    window.setTimeout(() => {
      onClose();
    }, 500);
  };

  const selectedProviderName = PROVIDERS.find((p) => p.id === selectedProvider)?.name || 'Cloud';

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        size="xl"
        aria-labelledby="cloud-scanner-title"
        className="max-w-3xl max-h-[90vh]"
      >
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-[6px] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] flex items-center justify-center shrink-0">
              <IconCloud className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <DialogTitle id="cloud-scanner-title">
                Live Cloud &amp; Enterprise Infrastructure Scanner
              </DialogTitle>
              <DialogDescription>
                Auto-discover cloud topology, CMDB assets, and detect architecture drift
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Configuration toolbar */}
        <div className="px-5 py-3 bg-[var(--velum-surface-subtle)] border-b border-[var(--velum-border)] flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
          <div className="flex items-center gap-2 min-w-0 max-w-full overflow-x-auto no-scrollbar">
            <span className="font-mono text-[11px] text-[var(--velum-ink-muted)] uppercase tracking-[0.05em] shrink-0">
              Provider:
            </span>
            <CalqueGlidingTabs<CloudProviderId>
              ariaLabel="Cloud provider"
              size="xs"
              value={selectedProvider}
              onChange={(next) => {
                setSelectedProvider(next);
                setInventory(null);
                setDriftReport(null);
                setScanError(null);
              }}
              items={PROVIDERS.map((p) => ({
                id: p.id,
                label: <span className="font-mono">{p.icon}</span>,
              }))}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Field label="Cloud region" labelClassName="sr-only" className="w-48">
              <Select
                ariaLabel="Cloud region"
                compact
                value={selectedRegion}
                onChange={setSelectedRegion}
                options={REGION_OPTIONS}
              />
            </Field>

            <Button
              variant="secondary"
              size="sm"
              loading={isScanning}
              onClick={handleScan}
            >
              {!isScanning && <IconCloud className="w-3.5 h-3.5" />}
              <span>{isScanning ? 'Querying APIs…' : 'Scan Infrastructure'}</span>
            </Button>
          </div>
        </div>

        <DialogBody className="space-y-4">
          {scanError && (
            <ErrorState
              title="Infrastructure scan failed"
              message={scanError}
              onRetry={handleScan}
            />
          )}

          {!inventory && !isScanning && !scanError && (
            <EmptyState
              icon={<IconCloud className="w-6 h-6" />}
              title={`Ready to scan ${selectedProviderName}`}
              description="Scan your environment to discover VPC networks, microservices, databases, load balancers, and detect drift against your board."
              actionLabel="Scan Infrastructure"
              onAction={handleScan}
            />
          )}

          {isScanning && (
            <div aria-busy="true" aria-label="Scanning infrastructure" className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-20 w-full rounded-[8px]" />
                ))}
              </div>
              <SkeletonTableRows rows={4} columns={4} />
            </div>
          )}

          {inventory && !isScanning && (
            <div className="space-y-4 text-xs">
              {/* Metrics strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-[8px] bg-[var(--velum-surface-subtle)] border border-[var(--velum-border)]">
                  <div className="font-mono text-[11px] text-[var(--velum-ink-muted)] uppercase tracking-[0.05em]">
                    Resources
                  </div>
                  <div className="text-xl font-bold font-mono-tabular tabular-nums text-[var(--velum-ink)] mt-0.5">
                    {inventory.resources.length}
                  </div>
                </div>
                <div className="p-3 rounded-[8px] bg-[var(--velum-surface-subtle)] border border-[var(--velum-border)]">
                  <div className="font-mono text-[11px] text-[var(--velum-ink-muted)] uppercase tracking-[0.05em]">
                    Monthly Cost
                  </div>
                  <div className="text-xl font-bold font-mono-tabular tabular-nums text-[var(--velum-ink)] mt-0.5">
                    ${inventory.totalMonthlyCost.toLocaleString()}
                  </div>
                </div>
                <div className="p-3 rounded-[8px] bg-[var(--velum-surface-subtle)] border border-[var(--velum-border)]">
                  <div className="font-mono text-[11px] text-[var(--velum-ink-muted)] uppercase tracking-[0.05em]">
                    Drift Count
                  </div>
                  <div className="text-xl font-bold font-mono-tabular tabular-nums text-[var(--velum-brass)] mt-0.5">
                    {driftReport?.driftItems.length || 0}
                  </div>
                </div>
                <div className="p-3 rounded-[8px] bg-[var(--velum-surface-subtle)] border border-[var(--velum-border)]">
                  <div className="font-mono text-[11px] text-[var(--velum-ink-muted)] uppercase tracking-[0.05em]">
                    Drift Status
                  </div>
                  <div className="mt-1">
                    {driftReport && driftReport.driftItems.length > 0 ? (
                      <Badge variant="warning">Drift Found</Badge>
                    ) : (
                      <Badge variant="success">In Sync</Badge>
                    )}
                  </div>
                </div>
              </div>

              {/* Drift details if present */}
              {driftReport && driftReport.driftItems.length > 0 && (
                <div className="p-3.5 rounded-[8px] bg-[var(--velum-warning-soft)] border border-[color-mix(in_srgb,var(--velum-warning)_28%,transparent)] text-[var(--velum-ink)]">
                  <div className="font-semibold text-xs mb-1.5">Architecture Drift Detected:</div>
                  <ul className="space-y-1.5 text-[11.5px] font-mono">
                    {driftReport.driftItems.map((item) => (
                      <li key={item.resourceId} className="flex items-start gap-2">
                        <Badge variant="neutral" className="uppercase shrink-0">
                          {item.driftType === 'missing_in_diagram'
                            ? 'Missing in Diagram'
                            : item.driftType === 'config_mismatch'
                            ? 'Config Mismatch'
                            : 'Missing in Cloud'}
                        </Badge>
                        <span className="min-w-0">
                          <strong>{item.name}</strong> ({item.type}): {item.details}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Resource Table */}
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Category</TableHead>
                    <TableHead>Resource</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead numeric>Est. Monthly</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {inventory.resources.map((res) => (
                    <TableRow key={res.id}>
                      <TableCell>
                        <Badge variant="mono" className="uppercase">
                          {res.category}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-medium">{res.name}</TableCell>
                      <TableCell className="font-mono text-[11.5px] text-[var(--velum-ink-muted)]">
                        {res.type}
                      </TableCell>
                      <TableCell numeric>${res.estimatedMonthlyCost}/mo</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {importSuccess && (
            <div
              role="status"
              className="p-3 rounded-[8px] bg-[var(--velum-success-soft)] border border-[color-mix(in_srgb,var(--velum-success)_30%,transparent)] text-[var(--velum-ink)] text-xs flex items-center gap-2"
            >
              <IconCheck className="w-4 h-4 text-[var(--velum-pine)] shrink-0" />
              <span>Scanned infrastructure nodes successfully imported to canvas!</span>
            </div>
          )}
        </DialogBody>

        <DialogFooter className="justify-between">
          <div className="text-xs text-[var(--velum-ink-muted)] font-mono-tabular tabular-nums">
            {inventory ? `${inventory.resources.length} resources discovered` : 'No scan active'}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={onClose}>
              Close
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={!inventory || isScanning || importSuccess}
              onClick={handleImport}
            >
              <IconPlus className="w-3.5 h-3.5" />
              <span>Import Assets to Canvas</span>
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
