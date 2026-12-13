import React, { useMemo, useRef, useState } from 'react';
import {
  ArchitectLayoutOverride,
  ExcalidrawElement,
} from '../../types/excalidraw';
import {
  DEFAULT_ARCHITECT_DSL,
  compileArchitectDslToElements,
  parseArchitectDsl,
  serializeElementsToArchitectDsl,
} from '../../utils/architectDslEngine';
import {
  detectInfraFileFormat,
  importInfraFileToDsl,
} from '../../utils/architectFileImporters';
import { parseSQLDDLToElements } from '../../utils/structuredParsers';
import { parseMermaidToExcalidraw } from '../../utils/excalidrawEngine';
import {
  IconCode,
  IconPlay,
  IconRefresh,
  IconSpark,
  IconUpload,
} from '../icons/VelumIcons';

const DSL_PRESETS: Array<{ id: string; label: string; code: string }> = [
  {
    id: 'payments',
    label: 'Payments & Edge',
    code: DEFAULT_ARCHITECT_DSL,
  },
  {
    id: 'event-mesh',
    label: 'Event-Driven Mesh',
    code: `// Event-Driven Order & Analytics Mesh
title Event-Driven Commerce Mesh
direction right
colorMode pastel
connectorStyle elbow

WebApp [icon: webapp, color: slate, subtitle: "Next.js · Edge", owner: "Storefront"]

Ingestion Tier [color: indigo] {
  APIGateway [icon: aws-api-gateway, color: indigo, label: "API Gateway", subtitle: "TLS 1.3 · WAF", owner: "Platform", sla: "99.99%"]
  OrderAPI [icon: service, color: blue, label: "Order Service", subtitle: "Rust · gRPC", owner: "Commerce", sla: "99.95%"]
}

Streaming Core [color: orange] {
  Kafka [icon: kafka, color: orange, label: "Order Events", subtitle: "Kafka 3.7 · 12 partitions", owner: "Data Eng", sla: "99.99%"]
  Fulfillment [icon: lambda, color: violet, label: "Fulfillment Worker", subtitle: "AWS Lambda", owner: "Logistics", sla: "99.9%"]
  Analytics [icon: analytics, color: teal, label: "ClickHouse Sink", subtitle: "Real-Time OLAP", owner: "Data Eng", sla: "99.5%"]
}

Storage Layer [color: emerald] {
  OrdersDB [icon: postgres, color: emerald, label: "Orders Primary", subtitle: "PostgreSQL 16", owner: "Commerce", sla: "99.99%"]
  ArchiveS3 [icon: aws-s3, color: amber, label: "Event Lake", subtitle: "S3 Parquet", owner: "Data Eng", sla: "99.99%"]
}

WebApp > APIGateway: HTTPS
APIGateway > OrderAPI: gRPC
OrderAPI > OrdersDB: ACID Write
OrderAPI --> Kafka: OrderCreated [color: orange]
Kafka --> Fulfillment, Analytics: Fan-out [color: orange]
Analytics --> ArchiveS3: Hourly Compaction

legend [position: top-right] {
  [connection: >, color: blue, label: Synchronous RPC]
  [connection: -->, color: orange, label: Async Event Bus]
}`,
  },
  {
    id: 'multi-region',
    label: 'Multi-Region HA',
    code: `// Active-Passive Multi-Region Architecture
title Global Active-Standby Topology
direction down
colorMode pastel

GlobalDNS [icon: cdn, color: indigo, label: "Global Anycast DNS", subtitle: "Health-Checked Failover", owner: "SRE", sla: "99.999%"]

us-east-1 Primary [color: blue] {
  EastALB [icon: balancer, color: blue, label: "Primary ALB", subtitle: "Multi-AZ Ingress", owner: "SRE", sla: "99.99%"]
  EastAPI [icon: aws-ecs, color: blue, label: "Core API Cluster", subtitle: "ECS Fargate · 12 tasks", owner: "Core", sla: "99.99%"]
  EastDB [icon: postgres, color: emerald, label: "Primary DB", subtitle: "Aurora PostgreSQL", owner: "Data", sla: "99.99%"]
}

us-west-2 Standby [color: slate] {
  WestALB [icon: balancer, color: slate, label: "Standby ALB", subtitle: "Warm Failover", owner: "SRE", sla: "99.95%"]
  WestDB [icon: postgres, color: teal, label: "Read Replica", subtitle: "WAL Streaming RPO < 5s", owner: "Data", sla: "99.99%"]
}

GlobalDNS > EastALB: Active Traffic
GlobalDNS --> WestALB: Failover Route [color: amber]
EastALB > EastAPI: HTTP/2
EastAPI > EastDB: Read/Write
EastDB --> WestDB: Async WAL Replication [color: emerald]`,
  },
];

export interface ArchitectDslPanelProps {
  boardTitle: string;
  dslCode: string;
  manualOverrides: Record<string, ArchitectLayoutOverride>;
  liveElements: ExcalidrawElement[];
  onChangeDslCode: (nextCode: string) => void;
  onCompileToCanvas: (
    elements: ExcalidrawElement[],
    options: { replaceScene: boolean; summary: string; resetOverrides?: boolean }
  ) => void;
  onResetLayoutOverrides: () => void;
}

export function ArchitectDslPanel({
  boardTitle,
  dslCode,
  manualOverrides,
  liveElements,
  onChangeDslCode,
  onCompileToCanvas,
  onResetLayoutOverrides,
}: ArchitectDslPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [isAnalyzingImage, setIsAnalyzingImage] = useState(false);

  const parsed = useMemo(() => parseArchitectDsl(dslCode), [dslCode]);
  const overrideCount = Object.keys(manualOverrides).length;

  const handleCompile = (resetOverrides = false) => {
    const compiled = compileArchitectDslToElements(dslCode, {
      manualOverrides: resetOverrides ? {} : manualOverrides,
    });
    if (compiled.elements.length === 0) {
      setImportStatus('Add at least one node or connection to compile onto the canvas.');
      return;
    }
    onCompileToCanvas(compiled.elements, {
      replaceScene: true,
      resetOverrides,
      summary: resetOverrides
        ? `Compiled ${compiled.parsed.nodes.length} nodes with fresh auto-layout`
        : compiled.appliedOverrideCount > 0
        ? `Compiled ${compiled.parsed.nodes.length} nodes (preserved ${compiled.appliedOverrideCount} manual positions)`
        : `Compiled ${compiled.parsed.nodes.length} nodes & ${compiled.parsed.connections.length} flows from DSL`,
    });
    setImportStatus(null);
  };

  const handleSyncFromCanvas = () => {
    const serialized = serializeElementsToArchitectDsl(liveElements, boardTitle);
    onChangeDslCode(serialized);
    setImportStatus('Synced live canvas topology into Architecture DSL.');
  };

  const handleInfraFileUpload = async (file: File) => {
    setImportStatus(null);
    const isImage = file.type.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(file.name);

    if (isImage) {
      setIsAnalyzingImage(true);
      try {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Could not read image file'));
          reader.readAsDataURL(file);
        });
        const base64 = dataUrl.split(',')[1] || '';
        const resp = await fetch('/api/ai/image-to-diagram', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: base64,
            mimeType: file.type || 'image/png',
            fileName: file.name,
          }),
        });
        if (resp.ok) {
          const data = await resp.json();
          if (typeof data.dslCode === 'string' && data.dslCode.trim()) {
            onChangeDslCode(data.dslCode.trim());
            const compiled = compileArchitectDslToElements(data.dslCode.trim(), {
              manualOverrides: {},
            });
            if (compiled.elements.length > 0) {
              onCompileToCanvas(compiled.elements, {
                replaceScene: true,
                resetOverrides: true,
                summary: `Converted ${file.name} into ${compiled.parsed.nodes.length} editable nodes`,
              });
            }
            setImportStatus(`Converted ${file.name} into editable Velum Architecture DSL.`);
            return;
          }
        }
        setImportStatus(
          'Image uploaded — server AI image-to-diagram endpoint is not active in local preview. Paste Terraform, Docker Compose, K8s YAML, SQL, or Mermaid for instant deterministic parsing.'
        );
      } catch {
        setImportStatus('Could not convert image automatically. Try importing a .tf, .yml, .sql, or .mmd file.');
      } finally {
        setIsAnalyzingImage(false);
      }
      return;
    }

    const text = await file.text();
    const format = detectInfraFileFormat(file.name, text);

    if (format === 'sql-ddl') {
      const erdElements = parseSQLDDLToElements(text, { x: 140, y: 120 });
      if (erdElements.length > 0) {
        onCompileToCanvas(erdElements, {
          replaceScene: true,
          resetOverrides: true,
          summary: `Imported SQL DDL schema (${erdElements.length} ERD elements) from ${file.name}`,
        });
        setImportStatus(`Imported SQL DDL from ${file.name} directly into native ERD tables.`);
        return;
      }
    }

    if (format === 'mermaid') {
      const mmdElements = parseMermaidToExcalidraw(text);
      if (mmdElements.length > 0) {
        onCompileToCanvas(mmdElements, {
          replaceScene: true,
          resetOverrides: true,
          summary: `Imported Mermaid diagram (${mmdElements.length} elements) from ${file.name}`,
        });
        setImportStatus(`Imported Mermaid syntax from ${file.name} directly onto canvas.`);
        return;
      }
    }

    const res = importInfraFileToDsl(file.name, text);
    if (res.dslCode) {
      onChangeDslCode(res.dslCode);
      const compiled = compileArchitectDslToElements(res.dslCode, { manualOverrides: {} });
      if (compiled.elements.length > 0) {
        onCompileToCanvas(compiled.elements, {
          replaceScene: true,
          resetOverrides: true,
          summary: res.summary,
        });
      }
      setImportStatus(res.summary);
    } else {
      setImportStatus(`Unrecognized file format (${file.name}). Supported: .tf, docker-compose.yml, K8s .yaml, .sql, .mmd, .dsl.`);
    }
  };

  return (
    <div
      data-testid="architect-dsl-panel"
      className="h-full flex flex-col bg-[var(--velum-surface)] text-[var(--velum-ink)]"
    >
      {/* Top Action Strip */}
      <div className="px-3 py-2.5 border-b border-[var(--velum-border)] space-y-2 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <IconCode className="w-3.5 h-3.5 text-[var(--velum-accent)] shrink-0" />
            <span className="text-[12px] font-semibold truncate">Diagram-as-Code</span>
          </div>
          <span className="font-mono-tabular text-[10.5px] text-[var(--velum-ink-muted)] shrink-0">
            {parsed.nodes.length} nodes · {parsed.connections.length} flows
          </span>
        </div>

        {/* Presets + File Upload */}
        <div className="flex flex-wrap items-center gap-1">
          {DSL_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              data-testid={`architect-dsl-preset-${preset.id}`}
              onClick={() => {
                onChangeDslCode(preset.code);
                const compiled = compileArchitectDslToElements(preset.code, { manualOverrides: {} });
                onCompileToCanvas(compiled.elements, {
                  replaceScene: true,
                  resetOverrides: true,
                  summary: `Loaded ${preset.label} blueprint (${compiled.parsed.nodes.length} nodes)`,
                });
                setImportStatus(`Loaded "${preset.label}" DSL preset.`);
              }}
              className="h-6 px-2 rounded-[5px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 hover:bg-[var(--velum-surface-muted)] text-[11px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer transition-colors"
            >
              {preset.label}
            </button>
          ))}
          <button
            type="button"
            data-testid="architect-file-import-btn"
            onClick={() => fileInputRef.current?.click()}
            disabled={isAnalyzingImage}
            className="h-6 px-2 rounded-[5px] border border-[var(--velum-accent)]/40 bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] hover:opacity-90 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-opacity"
          >
            <IconUpload className="w-3 h-3" />
            <span>{isAnalyzingImage ? 'Parsing...' : 'Import File'}</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            data-testid="architect-file-import-input"
            accept=".tf,.hcl,.yml,.yaml,.sql,.mmd,.mermaid,.dsl,.txt,.png,.jpg,.jpeg,.webp"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleInfraFileUpload(f);
              e.target.value = '';
            }}
          />
        </div>
      </div>

      {/* Live Code Editor */}
      <div className="flex-1 min-h-0 flex flex-col">
        <textarea
          data-testid="architect-dsl-textarea"
          aria-label="Velum Architecture DSL Editor"
          spellCheck={false}
          value={dslCode}
          onChange={(e) => onChangeDslCode(e.target.value)}
          placeholder={`// Write Velum Architecture DSL\nVPC [color: blue] {\n  API [icon: gateway, subtitle: "Envoy"]\n  DB [icon: postgres, subtitle: "PostgreSQL 16"]\n}\nAPI > DB: SQL`}
          className="flex-1 w-full resize-none p-3 bg-[var(--velum-bg)]/50 font-mono text-[11.5px] leading-[1.6] text-[var(--velum-ink)] focus:outline-none velum-thin-scroll"
        />

        {/* Syntax Errors or Import Status */}
        {parsed.errors.length > 0 && (
          <div className="px-3 py-2 border-t border-rose-500/30 bg-rose-500/10 text-[11px] text-rose-700 dark:text-rose-300 space-y-0.5 shrink-0">
            {parsed.errors.slice(0, 3).map((err, i) => (
              <div key={i} className="font-mono">
                Line {err.line}: {err.message}
              </div>
            ))}
          </div>
        )}

        {importStatus && (
          <div
            data-testid="architect-dsl-status"
            className="px-3 py-1.5 border-t border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 text-[11px] text-[var(--velum-ink-secondary)] shrink-0"
          >
            {importStatus}
          </div>
        )}

        {/* Drag-Drop Manual Override Status */}
        {overrideCount > 0 && (
          <div
            data-testid="architect-dsl-override-notice"
            className="px-3 py-2 border-t border-amber-500/30 bg-amber-500/10 flex items-center justify-between gap-2 text-[11px] text-amber-800 dark:text-amber-300 shrink-0"
          >
            <span>
              <strong>{overrideCount}</strong> manual drag-drop layout override
              {overrideCount === 1 ? '' : 's'} active
            </span>
            <button
              type="button"
              data-testid="architect-dsl-reset-layout-btn"
              onClick={() => {
                onResetLayoutOverrides();
                handleCompile(true);
              }}
              className="px-2 py-0.5 rounded-[5px] bg-amber-600 hover:bg-amber-700 text-white font-semibold cursor-pointer shrink-0"
            >
              Reset Layout
            </button>
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="p-2.5 border-t border-[var(--velum-border)] bg-[var(--velum-surface)] flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          data-testid="architect-dsl-compile-btn"
          onClick={() => handleCompile(false)}
          className="flex-1 h-8 px-3 rounded-[7px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-white text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
        >
          <IconPlay className="w-3.5 h-3.5" />
          <span>Compile to Canvas</span>
        </button>
        <button
          type="button"
          data-testid="architect-dsl-sync-canvas-btn"
          title="Pull current canvas shapes into DSL code"
          onClick={handleSyncFromCanvas}
          className="h-8 px-2.5 rounded-[7px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[11.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] inline-flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
        >
          <IconRefresh className="w-3.5 h-3.5" />
          <span>From Canvas</span>
        </button>
      </div>

      <div className="px-3 pb-2 text-[10.5px] text-[var(--velum-ink-muted)] flex items-center gap-1.5 shrink-0">
        <IconSpark className="w-3 h-3 text-[var(--velum-accent)] shrink-0" />
        <span>Accepts .tf, docker-compose.yml, K8s .yaml, .sql, .mmd &amp; DSL</span>
      </div>
    </div>
  );
}
