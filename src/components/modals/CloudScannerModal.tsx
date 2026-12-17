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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in"
    >
      <div
        className="w-full max-w-3xl bg-white dark:bg-[#121214] border border-[#e6e6e6] dark:border-[#2a2a2e] rounded-xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden text-neutral-900 dark:text-neutral-100"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#e6e6e6] dark:border-[#2a2a2e]">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-sky-600/10 text-sky-600 dark:text-sky-400 flex items-center justify-center font-mono font-bold text-sm">
              <IconCloud className="w-4 h-4" />
            </div>
            <div>
              <h2 id="cloud-scanner-title" className="text-base font-semibold">Live Cloud & Enterprise Infrastructure Scanner</h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Auto-discover cloud topology, CMDB assets, and detect architecture drift
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors cursor-pointer"
          >
            <IconClose className="w-5 h-5" />
          </button>
        </div>

        {/* Configuration toolbar */}
        <div className="px-6 py-3 bg-neutral-50 dark:bg-[#18181b] border-b border-[#e6e6e6] dark:border-[#2a2a2e] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-mono text-neutral-500 uppercase tracking-wider">Provider:</span>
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
                  className={`px-2.5 py-1 rounded-md font-mono text-[11px] font-semibold transition-colors cursor-pointer ${
                    selectedProvider === p.id
                      ? 'bg-sky-600 text-white shadow-sm'
                      : 'bg-white dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100'
                  }`}
                >
                  {p.icon}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-mono text-neutral-500 uppercase tracking-wider">Region:</span>
            <select
              value={selectedRegion}
              onChange={(e) => setSelectedRegion(e.target.value)}
              className="px-2.5 py-1 rounded-md bg-white dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 font-mono text-xs focus:outline-none"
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
              className="px-3.5 py-1 rounded-md bg-sky-600 hover:bg-sky-500 text-white font-medium text-xs shadow-sm transition-colors disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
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
              <div className="w-8 h-8 rounded-full border-2 border-sky-500/20 border-t-sky-600 animate-spin mx-auto mb-3" />
              <p className="text-xs font-mono text-neutral-500">
                Scanning {selectedProvider.toUpperCase()} resource inventory in {selectedRegion}…
              </p>
            </div>
          )}

          {inventory && (
            <div className="space-y-4 animate-fade-in text-xs">
              {/* Metrics strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-lg bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
                  <div className="font-mono text-[10px] text-neutral-500 uppercase">Resources</div>
                  <div className="text-xl font-bold font-mono text-neutral-900 dark:text-neutral-100 mt-0.5">
                    {inventory.resources.length}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
                  <div className="font-mono text-[10px] text-neutral-500 uppercase">Monthly Cost</div>
                  <div className="text-xl font-bold font-mono text-neutral-900 dark:text-neutral-100 mt-0.5">
                    ${inventory.totalMonthlyCost.toLocaleString()}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
                  <div className="font-mono text-[10px] text-neutral-500 uppercase">Drift Count</div>
                  <div className="text-xl font-bold font-mono text-amber-600 dark:text-amber-400 mt-0.5">
                    {driftReport?.driftItems.length || 0}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
                  <div className="font-mono text-[10px] text-neutral-500 uppercase">Drift Status</div>
                  <div
                    className={`text-sm font-semibold font-mono uppercase mt-1 ${
                      driftReport && driftReport.driftItems.length > 0
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {driftReport && driftReport.driftItems.length > 0 ? 'Drift Found' : 'In Sync'}
                  </div>
                </div>
              </div>

              {/* Drift details if present */}
              {driftReport && driftReport.driftItems.length > 0 && (
                <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200">
                  <div className="font-semibold text-xs mb-1.5">Architecture Drift Detected:</div>
                  <ul className="space-y-1 text-[11px] font-mono">
                    {driftReport.driftItems.map((item) => (
                      <li key={item.resourceId} className="flex items-start gap-2">
                        <span className="px-1.5 py-0.5 rounded bg-amber-200/70 dark:bg-amber-900/70 text-[10px] uppercase shrink-0">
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
              <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg overflow-hidden">
                <div className="px-3 py-2 bg-neutral-100 dark:bg-neutral-900 font-mono text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 flex items-center justify-between">
                  <span>Discovered Cloud Assets ({inventory.resources.length})</span>
                  <span>{inventory.providerLabel}</span>
                </div>
                <div className="divide-y divide-neutral-200 dark:divide-neutral-800 max-h-48 overflow-y-auto">
                  {inventory.resources.map((res) => (
                    <div key={res.id} className="px-3 py-2 flex items-center justify-between hover:bg-neutral-50 dark:hover:bg-neutral-800/40">
                      <div className="flex items-center gap-2">
                        <span className="px-1.5 py-0.5 rounded bg-neutral-200 dark:bg-neutral-800 font-mono text-[10px] uppercase">
                          {res.category}
                        </span>
                        <span className="font-medium text-neutral-900 dark:text-neutral-100">{res.name}</span>
                        <span className="text-neutral-500 font-mono text-[11px]">({res.type})</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-neutral-600 dark:text-neutral-400">${res.estimatedMonthlyCost}/mo</span>
                        <span className="w-2 h-2 rounded-full bg-emerald-500" title={res.status} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {importSuccess && (
            <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs flex items-center gap-2">
              <IconCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Scanned infrastructure nodes successfully imported to canvas!</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-3.5 bg-neutral-50 dark:bg-[#18181b] border-t border-[#e6e6e6] dark:border-[#2a2a2e]">
          <div className="text-xs text-neutral-500 font-mono">
            {inventory ? `${inventory.resources.length} resources discovered` : 'No scan active'}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs font-medium transition-colors cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              disabled={!inventory || isScanning || importSuccess}
              onClick={handleImport}
              className="px-4 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium transition-colors flex items-center gap-1.5 shadow-sm disabled:opacity-50 cursor-pointer"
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
