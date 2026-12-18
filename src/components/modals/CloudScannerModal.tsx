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
import { IconCheck, IconClose, IconCloud, IconPlus } from '../icons/VelumIcons';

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

export function CloudScannerModal({ scene, onClose, onImportElements }: CloudScannerModalProps) {
  const [selectedProvider, setSelectedProvider] = useState<CloudProviderId>('aws');
  const [selectedRegion, setSelectedRegion] = useState('us-east-1');
  const [isScanning, setIsScanning] = useState(false);
  const [inventory, setInventory] = useState<CloudInventory | null>(null);
  const [driftReport, setDriftReport] = useState<CloudDriftReport | null>(null);
  const [importSuccess, setImportSuccess] = useState(false);

  const handleScan = () => {
    setIsScanning(true);
    setImportSuccess(false);
    setTimeout(() => {
      const inv = scanCloudResources(selectedProvider, { region: selectedRegion });
      const drift = detectDriftBetweenInventoryAndDiagram(inv, scene.elements);
      setInventory(inv);
      setDriftReport(drift);
      setIsScanning(false);
    }, 600);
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
    setTimeout(() => {
      onClose();
    }, 650);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cloud-scanner-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--overlay-scrim)] velum-animate-in"
    >
      <div
        className="w-full max-w-3xl bg-[var(--velum-surface)] border border-[var(--velum-border)] rounded-[10px] shadow-[var(--shadow-l3)] flex flex-col max-h-[90vh] overflow-hidden text-[var(--velum-ink)]"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--velum-border)]">
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-[6px] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] flex items-center justify-center">
              <IconCloud className="w-4 h-4" />
            </div>
            <div>
              <h2 id="cloud-scanner-title" className="text-base font-semibold tracking-[-0.01em]">Live Cloud &amp; Enterprise Infrastructure Scanner</h2>
              <p className="text-xs text-[var(--velum-ink-muted)]">
                Auto-discover cloud topology, CMDB assets, and detect architecture drift
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close dialog"
            className="calque-icon-btn !w-7 !h-7"
          >
            <IconClose className="w-4 h-4" />
          </button>
        </div>

        {/* Configuration toolbar */}
        <div className="px-6 py-3 bg-[var(--velum-surface-muted)] border-b border-[var(--velum-border)] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[var(--velum-ink-muted)] uppercase tracking-[0.05em]">Provider:</span>
            <div className="calque-segment-track">
              {PROVIDERS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  data-active={selectedProvider === p.id ? 'true' : 'false'}
                  onClick={() => {
                    setSelectedProvider(p.id);
                    setInventory(null);
                    setDriftReport(null);
                  }}
                  className="calque-segment-btn !font-mono !text-[11px]"
                >
                  {p.icon}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-mono text-[var(--velum-ink-muted)] uppercase tracking-[0.05em]">Region:</span>
            <select
              value={selectedRegion}
              onChange={(e) => setSelectedRegion(e.target.value)}
              className="px-2.5 py-1 rounded-[6px] bg-[var(--velum-surface)] border border-[var(--velum-border)] font-mono text-xs text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent-brand)]"
            >
              <option value="us-east-1">us-east-1 (N. Virginia)</option>
              <option value="us-west-2">us-west-2 (Oregon)</option>
              <option value="eu-central-1">eu-central-1 (Frankfurt)</option>
              <option value="ap-southeast-1">ap-southeast-1 (Singapore)</option>
            </select>

            <button
              type="button"
              disabled={isScanning}
              onClick={handleScan}
              className="calque-btn-secondary !h-7 !text-xs disabled:opacity-50"
            >
              <IconCloud className="w-3.5 h-3.5" />
              {isScanning ? 'Querying APIs…' : 'Scan Infrastructure'}
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto velum-thin-scroll space-y-4 max-h-[60vh]">
          {!inventory && !isScanning && (
            <div className="text-center py-12 px-4">
              <IconCloud className="w-12 h-12 mx-auto text-[var(--velum-ink-muted)] mb-3 opacity-60" />
              <h3 className="text-sm font-semibold text-[var(--velum-ink)]">
                Ready to scan {PROVIDERS.find((p) => p.id === selectedProvider)?.name}
              </h3>
              <p className="text-xs text-[var(--velum-ink-muted)] mt-1 max-w-sm mx-auto">
                Scan your environment to discover VPC networks, microservices, databases, load balancers, and detect drift against your board.
              </p>
            </div>
          )}

          {isScanning && (
            <div className="text-center py-14">
              <div className="w-8 h-8 rounded-full border-2 border-[var(--velum-border)] border-t-[var(--velum-accent-brand)] animate-spin mx-auto mb-3" />
              <p className="text-xs font-mono text-[var(--velum-ink-muted)]">
                Scanning {selectedProvider.toUpperCase()} resource inventory in {selectedRegion}…
              </p>
            </div>
          )}

          {inventory && (
            <div className="space-y-4 velum-animate-in text-xs">
              {/* Metrics strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-[8px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)]">
                  <div className="font-mono text-[10px] text-[var(--velum-ink-muted)] uppercase tracking-[0.05em]">Resources</div>
                  <div className="text-xl font-bold font-mono text-[var(--velum-ink)] mt-0.5">
                    {inventory.resources.length}
                  </div>
                </div>
                <div className="p-3 rounded-[8px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)]">
                  <div className="font-mono text-[10px] text-[var(--velum-ink-muted)] uppercase tracking-[0.05em]">Monthly Cost</div>
                  <div className="text-xl font-bold font-mono text-[var(--velum-ink)] mt-0.5">
                    ${inventory.totalMonthlyCost.toLocaleString()}
                  </div>
                </div>
                <div className="p-3 rounded-[8px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)]">
                  <div className="font-mono text-[10px] text-[var(--velum-ink-muted)] uppercase tracking-[0.05em]">Drift Count</div>
                  <div className="text-xl font-bold font-mono text-[var(--velum-brass)] mt-0.5">
                    {driftReport?.driftItems.length || 0}
                  </div>
                </div>
                <div className="p-3 rounded-[8px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)]">
                  <div className="font-mono text-[10px] text-[var(--velum-ink-muted)] uppercase tracking-[0.05em]">Drift Status</div>
                  <div
                    className={`text-sm font-semibold font-mono uppercase mt-1 ${
                      driftReport && driftReport.driftItems.length > 0
                        ? 'text-[var(--velum-brass)]'
                        : 'text-[var(--velum-pine)]'
                    }`}
                  >
                    {driftReport && driftReport.driftItems.length > 0 ? 'Drift Found' : 'In Sync'}
                  </div>
                </div>
              </div>

              {/* Drift details if present */}
              {driftReport && driftReport.driftItems.length > 0 && (
                <div className="p-3 rounded-[8px] bg-[var(--velum-brass-soft)] border border-[var(--velum-brass)]/30 text-[var(--velum-ink)]">
                  <div className="font-semibold text-xs mb-1.5">Architecture Drift Detected:</div>
                  <ul className="space-y-1 text-[11px] font-mono">
                    {driftReport.driftItems.map((item) => (
                      <li key={item.resourceId} className="flex items-start gap-2">
                        <span className="px-1.5 py-0.5 rounded-[6px] bg-[var(--velum-surface)] border border-[var(--velum-border)] text-[10px] uppercase shrink-0">
                          {item.driftType === 'missing_in_diagram'
                            ? 'Missing in Diagram'
                            : item.driftType === 'config_mismatch'
                            ? 'Config Mismatch'
                            : 'Missing in Cloud'}
                        </span>
                        <span>
                          <strong>{item.name}</strong> ({item.type}): {item.details}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Resource Table */}
              <div className="border border-[var(--velum-border)] rounded-[8px] overflow-hidden">
                <div className="px-3 py-2 bg-[var(--velum-surface-muted)] font-mono text-[11px] font-semibold text-[var(--velum-ink-muted)] flex items-center justify-between">
                  <span>Discovered Cloud Assets ({inventory.resources.length})</span>
                  <span>{inventory.providerLabel}</span>
                </div>
                <div className="divide-y divide-[var(--velum-border)] max-h-48 overflow-y-auto velum-thin-scroll">
                  {inventory.resources.map((res) => (
                    <div key={res.id} className="px-3 py-2 flex items-center justify-between hover:bg-[var(--velum-surface-muted)]">
                      <div className="flex items-center gap-2">
                        <span className="px-1.5 py-0.5 rounded-[6px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] font-mono text-[10px] uppercase">
                          {res.category}
                        </span>
                        <span className="font-medium text-[var(--velum-ink)]">{res.name}</span>
                        <span className="text-[var(--velum-ink-muted)] font-mono text-[11px]">({res.type})</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-[var(--velum-ink-muted)]">${res.estimatedMonthlyCost}/mo</span>
                        <span className="w-2 h-2 rounded-full bg-[var(--velum-pine)]" title={res.status} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {importSuccess && (
            <div className="p-3 rounded-[8px] bg-[var(--velum-pine)]/15 border border-[var(--velum-pine)]/35 text-[var(--velum-ink)] text-xs flex items-center gap-2">
              <IconCheck className="w-4 h-4 text-[var(--velum-pine)] shrink-0" />
              <span>Scanned infrastructure nodes successfully imported to canvas!</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-3.5 bg-[var(--velum-surface-muted)] border-t border-[var(--velum-border)]">
          <div className="text-xs text-[var(--velum-ink-muted)] font-mono">
            {inventory ? `${inventory.resources.length} resources discovered` : 'No scan active'}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="calque-btn-secondary"
            >
              Close
            </button>
            <button
              type="button"
              disabled={!inventory || isScanning || importSuccess}
              onClick={handleImport}
              className="calque-btn-primary disabled:opacity-50"
            >
              <IconPlus className="w-3.5 h-3.5" />
              Import Assets to Canvas
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
