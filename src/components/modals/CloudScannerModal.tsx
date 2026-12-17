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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 animate-fade-in"
    >
      <div
        className="w-full max-w-3xl bg-white dark:bg-[#141416] border border-[#e6e6e6] dark:border-[#27272a] rounded-[24px] shadow-[0_12px_32px_rgba(0,0,0,0.18)] flex flex-col max-h-[90vh] overflow-hidden text-[#000000] dark:text-[#ffffff]"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#e6e6e6] dark:border-[#27272a]">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[#000000] dark:text-[#ffffff] flex items-center justify-center">
              <IconCloud className="w-4 h-4" />
            </div>
            <div>
              <h2 id="cloud-scanner-title" className="text-base font-semibold tracking-[-0.01em]">Live Cloud &amp; Enterprise Infrastructure Scanner</h2>
              <p className="text-xs text-[#52525b] dark:text-[#a1a1aa]">
                Auto-discover cloud topology, CMDB assets, and detect architecture drift
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close dialog"
            className="w-8 h-8 rounded-full bg-[#f7f7f5] dark:bg-[#1b1b1f] hover:bg-[#e6e6e6] dark:hover:bg-[#27272a] text-[#000000] dark:text-[#ffffff] flex items-center justify-center transition-colors cursor-pointer"
          >
            <IconClose className="w-4 h-4" />
          </button>
        </div>

        {/* Configuration toolbar */}
        <div className="px-6 py-3 bg-[#f7f7f5] dark:bg-[#1b1b1f] border-b border-[#e6e6e6] dark:border-[#27272a] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[#52525b] dark:text-[#a1a1aa] uppercase tracking-[0.05em]">Provider:</span>
            <div className="flex items-center gap-1">
              {PROVIDERS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setSelectedProvider(p.id);
                    setInventory(null);
                    setDriftReport(null);
                  }}
                  className={`px-3 py-1 rounded-[50px] font-mono text-[11px] font-medium transition-colors cursor-pointer ${
                    selectedProvider === p.id
                      ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                      : 'bg-white dark:bg-[#141416] border border-[#e6e6e6] dark:border-[#27272a] text-[#000000] dark:text-[#ffffff] hover:bg-[#e6e6e6]/50 dark:hover:bg-[#27272a]'
                  }`}
                >
                  {p.icon}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-mono text-[#52525b] dark:text-[#a1a1aa] uppercase tracking-[0.05em]">Region:</span>
            <select
              value={selectedRegion}
              onChange={(e) => setSelectedRegion(e.target.value)}
              className="px-2.5 py-1 rounded-[8px] bg-white dark:bg-[#141416] border border-[#e6e6e6] dark:border-[#27272a] font-mono text-xs focus:outline-none focus:ring-1 focus:ring-[#000000] dark:focus:ring-[#ffffff]"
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
              className="px-4 py-1.5 rounded-[50px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] hover:opacity-90 font-medium text-xs transition-opacity disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
            >
              <IconCloud className="w-3.5 h-3.5" />
              {isScanning ? 'Querying APIs…' : 'Scan Infrastructure'}
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-4 max-h-[60vh]">
          {!inventory && !isScanning && (
            <div className="text-center py-12 px-4">
              <IconCloud className="w-12 h-12 mx-auto text-neutral-400 mb-3 opacity-60" />
              <h3 className="text-sm font-semibold text-neutral-800 dark:text-neutral-200">
                Ready to scan {PROVIDERS.find((p) => p.id === selectedProvider)?.name}
              </h3>
              <p className="text-xs text-neutral-500 mt-1 max-w-sm mx-auto">
                Scan your environment to discover VPC networks, microservices, databases, load balancers, and detect drift against your board.
              </p>
            </div>
          )}

          {isScanning && (
            <div className="text-center py-14">
              <div className="w-8 h-8 rounded-full border-2 border-[#e6e6e6] border-t-[#000000] dark:border-[#27272a] dark:border-t-[#ffffff] animate-spin mx-auto mb-3" />
              <p className="text-xs font-mono text-[#52525b] dark:text-[#a1a1aa]">
                Scanning {selectedProvider.toUpperCase()} resource inventory in {selectedRegion}…
              </p>
            </div>
          )}

          {inventory && (
            <div className="space-y-4 animate-fade-in text-xs">
              {/* Metrics strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-[8px] bg-[#f7f7f5] dark:bg-[#1b1b1f] border border-[#e6e6e6] dark:border-[#27272a]">
                  <div className="font-mono text-[10px] text-[#52525b] dark:text-[#a1a1aa] uppercase tracking-[0.05em]">Resources</div>
                  <div className="text-xl font-bold font-mono text-[#000000] dark:text-[#ffffff] mt-0.5">
                    {inventory.resources.length}
                  </div>
                </div>
                <div className="p-3 rounded-[8px] bg-[#f7f7f5] dark:bg-[#1b1b1f] border border-[#e6e6e6] dark:border-[#27272a]">
                  <div className="font-mono text-[10px] text-[#52525b] dark:text-[#a1a1aa] uppercase tracking-[0.05em]">Monthly Cost</div>
                  <div className="text-xl font-bold font-mono text-[#000000] dark:text-[#ffffff] mt-0.5">
                    ${inventory.totalMonthlyCost.toLocaleString()}
                  </div>
                </div>
                <div className="p-3 rounded-[8px] bg-[#f7f7f5] dark:bg-[#1b1b1f] border border-[#e6e6e6] dark:border-[#27272a]">
                  <div className="font-mono text-[10px] text-[#52525b] dark:text-[#a1a1aa] uppercase tracking-[0.05em]">Drift Count</div>
                  <div className="text-xl font-bold font-mono text-amber-600 dark:text-amber-400 mt-0.5">
                    {driftReport?.driftItems.length || 0}
                  </div>
                </div>
                <div className="p-3 rounded-[8px] bg-[#f7f7f5] dark:bg-[#1b1b1f] border border-[#e6e6e6] dark:border-[#27272a]">
                  <div className="font-mono text-[10px] text-[#52525b] dark:text-[#a1a1aa] uppercase tracking-[0.05em]">Drift Status</div>
                  <div
                    className={`text-sm font-semibold font-mono uppercase mt-1 ${
                      driftReport && driftReport.driftItems.length > 0
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-[#1ea64a]'
                    }`}
                  >
                    {driftReport && driftReport.driftItems.length > 0 ? 'Drift Found' : 'In Sync'}
                  </div>
                </div>
              </div>

              {/* Drift details if present */}
              {driftReport && driftReport.driftItems.length > 0 && (
                <div className="p-3 rounded-[8px] bg-[#f4ecd6] dark:bg-amber-950/30 border border-[#e6e6e6] dark:border-amber-800 text-[#000000] dark:text-amber-200">
                  <div className="font-semibold text-xs mb-1.5">Architecture Drift Detected:</div>
                  <ul className="space-y-1 text-[11px] font-mono">
                    {driftReport.driftItems.map((item) => (
                      <li key={item.resourceId} className="flex items-start gap-2">
                        <span className="px-1.5 py-0.5 rounded-[6px] bg-white/80 dark:bg-amber-900/70 text-[10px] uppercase shrink-0">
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
              <div className="border border-[#e6e6e6] dark:border-[#27272a] rounded-[8px] overflow-hidden">
                <div className="px-3 py-2 bg-[#f7f7f5] dark:bg-[#1b1b1f] font-mono text-[11px] font-semibold text-[#52525b] dark:text-[#a1a1aa] flex items-center justify-between">
                  <span>Discovered Cloud Assets ({inventory.resources.length})</span>
                  <span>{inventory.providerLabel}</span>
                </div>
                <div className="divide-y divide-[#f0f0ed] dark:divide-[#27272a] max-h-48 overflow-y-auto">
                  {inventory.resources.map((res) => (
                    <div key={res.id} className="px-3 py-2 flex items-center justify-between hover:bg-[#f7f7f5] dark:hover:bg-[#1b1b1f]/60">
                      <div className="flex items-center gap-2">
                        <span className="px-1.5 py-0.5 rounded-[6px] bg-[#f7f7f5] dark:bg-[#1b1b1f] border border-[#e6e6e6] dark:border-[#27272a] font-mono text-[10px] uppercase">
                          {res.category}
                        </span>
                        <span className="font-medium text-[#000000] dark:text-[#ffffff]">{res.name}</span>
                        <span className="text-[#52525b] dark:text-[#a1a1aa] font-mono text-[11px]">({res.type})</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-[#52525b] dark:text-[#a1a1aa]">${res.estimatedMonthlyCost}/mo</span>
                        <span className="w-2 h-2 rounded-full bg-[#1ea64a]" title={res.status} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {importSuccess && (
            <div className="p-3 rounded-[8px] bg-[#c8e6cd] dark:bg-emerald-950/40 border border-[#e6e6e6] dark:border-emerald-800 text-[#000000] dark:text-emerald-200 text-xs flex items-center gap-2">
              <IconCheck className="w-4 h-4 text-[#1ea64a] shrink-0" />
              <span>Scanned infrastructure nodes successfully imported to canvas!</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-3.5 bg-[#f7f7f5] dark:bg-[#1b1b1f] border-t border-[#e6e6e6] dark:border-[#27272a]">
          <div className="text-xs text-[#52525b] dark:text-[#a1a1aa] font-mono">
            {inventory ? `${inventory.resources.length} resources discovered` : 'No scan active'}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-[50px] bg-white dark:bg-[#141416] border border-[#e6e6e6] dark:border-[#27272a] hover:bg-[#e6e6e6]/40 dark:hover:bg-[#27272a] text-xs font-medium transition-colors cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              disabled={!inventory || isScanning || importSuccess}
              onClick={handleImport}
              className="px-4 py-1.5 rounded-[50px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] hover:opacity-90 text-xs font-medium transition-opacity flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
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
