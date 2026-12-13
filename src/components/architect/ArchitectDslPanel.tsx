import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArchitectLayoutOverride,
  ExcalidrawElement,
} from '../../types/excalidraw';
import {
  ARCHITECT_DSL_PRESETS,
  ArchitectDiagramType,
  ArchitectDslColorMode,
  ArchitectDslStyleMode,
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

const DIAGRAM_TYPE_LABELS: Record<ArchitectDiagramType, string> = {
  cloud: 'Cloud Architecture',
  erd: 'Entity Relationship',
  sequence: 'Sequence Diagram',
  flowchart: 'Flowchart',
};

const QUICK_SNIPPETS: Record<ArchitectDiagramType, Array<{ label: string; snippet: string }>> = {
  cloud: [
    {
      label: '+ Group',
      snippet: `\nNew Zone [color: indigo] {\n  Worker [icon: service, color: indigo, label: "Worker Pool", subtitle: "Go · 4 replicas"]\n}\n`,
    },
    {
      label: '+ Service',
      snippet: `\nServiceNode [icon: k8s, color: blue, label: "New Service", subtitle: "K8s · gRPC", sla: "99.95%"]\n`,
    },
    {
      label: '+ Async Flow',
      snippet: `\nPayments --> Queue: Async Event [color: orange]\n`,
    },
    {
      label: '+ Legend',
      snippet: `\nlegend [position: top-right] {\n  [connection: >, color: blue, label: Sync RPC]\n  [connection: -->, color: orange, label: Async Event]\n}\n`,
    },
  ],
  erd: [
    {
      label: '+ Table',
      snippet: `\naudit_logs [icon: monitor, color: teal] {\n  id uuid pk\n  org_id uuid fk\n  action string\n  created_at timestamp\n}\n`,
    },
    {
      label: '+ 1:N Link',
      snippet: `\norganizations.id < audit_logs.org_id\n`,
    },
    {
      label: '+ M:N Link',
      snippet: `\nusers.id <> organizations.id: membership\n`,
    },
  ],
  sequence: [
    {
      label: '+ Actor',
      snippet: `\nNotifier [icon: lambda, color: violet, subtitle: "Webhook Worker"]\n`,
    },
    {
      label: '+ Call',
      snippet: `\nPayments > Ledger: CommitTransaction()\nLedger --> Payments: 200 OK\n`,
    },
    {
      label: '+ Alt Block',
      snippet: `\nalt [label: "Retryable Error", color: amber] {\n  Payments > Gateway: 503 Retry-After\n}\n`,
    },
    {
      label: '+ Note',
      snippet: `\nnote [over: Gateway, Payments] "Idempotency TTL: 24h"\n`,
    },
  ],
  flowchart: [
    {
      label: '+ Decision',
      snippet: `\nRetryCheck [shape: diamond, color: amber, label: "Retries Remaining?"]\n`,
    },
    {
      label: '+ Step',
      snippet: `\nRunbook [shape: rectangle, color: blue, label: "Execute Mitigation Runbook"]\n`,
    },
    {
      label: '+ Datastore',
      snippet: `\nAuditStore [shape: cylinder, color: emerald, label: "Write Incident Log"]\n`,
    },
  ],
};

function upsertDslDirective(source: string, key: string, value: string): string {
  const lines = source.split(/\r?\n/);
  const regex = new RegExp(`^\\s*${key}\\s+\\S+`, 'i');
  const existingIdx = lines.findIndex((l) => regex.test(l));
  if (existingIdx !== -1) {
    lines[existingIdx] = `${key} ${value}`;
    return lines.join('\n');
  }
  // Insert after comment / title / type directives at top of document
  let insertAt = 0;
  while (
    insertAt < lines.length &&
    (/^\s*\/\//.test(lines[insertAt]) ||
      /^\s*(type|title|direction|colorMode|styleMode|connectorStyle)\b/i.test(lines[insertAt]))
  ) {
    insertAt++;
  }
  lines.splice(insertAt, 0, `${key} ${value}`);
  return lines.join('\n');
}

export interface ArchitectDslPanelProps {
  boardTitle: string;
  dslCode: string;
  manualOverrides: Record<string, ArchitectLayoutOverride>;
  liveElements: ExcalidrawElement[];
  onChangeDslCode: (nextCode: string) => void;
  onCompileToCanvas: (
    elements: ExcalidrawElement[],
    options: { replaceScene: boolean; summary: string; resetOverrides?: boolean; dslCode?: string }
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
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [isAnalyzingImage, setIsAnalyzingImage] = useState(false);
  const [autoSync, setAutoSync] = useState(false);

  const parsed = useMemo(() => parseArchitectDsl(dslCode), [dslCode]);
  const overrideCount = Object.keys(manualOverrides).length;
  const lineCount = useMemo(() => Math.max(12, dslCode.split(/\r?\n/).length), [dslCode]);

  const statsSummary = useMemo(() => {
    if (parsed.diagramType === 'erd') {
      return `${parsed.erdEntities.length} tables · ${parsed.erdRelations.length} rels`;
    }
    if (parsed.diagramType === 'sequence') {
      return `${parsed.sequenceParticipants.length} actors · ${parsed.sequenceMessages.length} msgs`;
    }
    return `${parsed.nodes.length} nodes · ${parsed.connections.length} flows`;
  }, [parsed]);

  const compileSource = (sourceCode: string, resetOverrides = false, customSummary?: string) => {
    const compiled = compileArchitectDslToElements(sourceCode, {
      manualOverrides: resetOverrides ? {} : manualOverrides,
    });
    if (compiled.elements.length === 0) {
      setImportStatus('Add at least one node, entity, or message to compile onto the canvas.');
      return;
    }
    const typeName = DIAGRAM_TYPE_LABELS[compiled.parsed.diagramType];
    onCompileToCanvas(compiled.elements, {
      replaceScene: true,
      resetOverrides,
      dslCode: sourceCode,
      summary:
        customSummary ||
        (resetOverrides
          ? `Compiled ${typeName} with fresh auto-layout`
          : compiled.appliedOverrideCount > 0
          ? `Compiled ${typeName} (preserved ${compiled.appliedOverrideCount} manual positions)`
          : `Compiled ${typeName} (${compiled.elements.length} vector elements)`),
    });
    setImportStatus(null);
  };

  // Optional live debounced auto-compile while typing
  useEffect(() => {
    if (!autoSync) return;
    if (parsed.errors.length > 0) return;
    const timer = window.setTimeout(() => {
      compileSource(dslCode, false);
    }, 520);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dslCode, autoSync]);

  const handleDirectiveToggle = (key: 'colorMode' | 'styleMode', val: ArchitectDslColorMode | ArchitectDslStyleMode) => {
    const updated = upsertDslDirective(dslCode, key, val);
    onChangeDslCode(updated);
    compileSource(updated, false, `Applied ${key}: ${val}`);
  };

  const handleInsertSnippet = (snippet: string) => {
    const next = `${dslCode.trimEnd()}\n${snippet.trimStart()}`;
    onChangeDslCode(next);
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  };

  const handleSyncFromCanvas = () => {
    const serialized = serializeElementsToArchitectDsl(liveElements, boardTitle);
    onChangeDslCode(serialized);
    setImportStatus('Synced live canvas topology into Diagram-as-Code.');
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
            compileSource(data.dslCode.trim(), true, `Converted ${file.name} into editable DSL`);
            setImportStatus(`Converted ${file.name} into editable Velum Architecture DSL.`);
            return;
          }
        }
        setImportStatus(
          'Image uploaded — server AI image-to-diagram endpoint is inactive in local preview. Import .tf, .yml, .sql, or .mmd for instant parsing.'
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
      compileSource(res.dslCode, true, res.summary);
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
      {/* Top Header + Diagram Type & Counts */}
      <div className="px-3 py-2.5 border-b border-[var(--velum-border)] space-y-2 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <IconCode className="w-3.5 h-3.5 text-[var(--velum-accent)] shrink-0" />
            <span className="text-[12px] font-semibold truncate">Diagram-as-Code</span>
            <span
              data-testid="architect-dsl-detected-type"
              className="px-1.5 py-0.5 rounded-[4px] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-mono text-[9.5px] font-semibold uppercase tracking-wide shrink-0"
            >
              {parsed.diagramType}
            </span>
          </div>
          <span className="font-mono-tabular text-[10.5px] text-[var(--velum-ink-muted)] shrink-0">
            {statsSummary}
          </span>
        </div>

        {/* 4 Core Eraser Diagram-Type Presets + Cloud Templates + File Upload */}
        <div className="flex flex-wrap items-center gap-1">
          {ARCHITECT_DSL_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              data-testid={`architect-dsl-preset-${preset.id}`}
              onClick={() => {
                onChangeDslCode(preset.code);
                compileSource(preset.code, true, `Loaded ${preset.label} blueprint`);
                setImportStatus(`Loaded "${preset.label}" (${DIAGRAM_TYPE_LABELS[preset.diagramType]}).`);
              }}
              className="h-6 px-2 rounded-[5px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 hover:bg-[var(--velum-surface-muted)] text-[11px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] whitespace-nowrap cursor-pointer transition-colors"
            >
              {preset.label}
            </button>
          ))}
          <button
            type="button"
            data-testid="architect-file-import-btn"
            onClick={() => fileInputRef.current?.click()}
            disabled={isAnalyzingImage}
            className="h-6 px-2 rounded-[5px] border border-[var(--velum-accent)]/40 bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] hover:opacity-90 text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-opacity"
          >
            <IconUpload className="w-3 h-3" />
            <span>{isAnalyzingImage ? 'Parsing...' : 'Import'}</span>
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

        {/* Eraser Style Controls: Color Mode & Style Mode */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <div className="inline-flex items-center gap-0.5 p-0.5 rounded-[6px] bg-[var(--velum-segment-track)] border border-[var(--velum-border)]">
            {(['pastel', 'bold', 'outline'] as const).map((cm) => (
              <button
                key={cm}
                type="button"
                data-testid={`architect-dsl-colormode-${cm}`}
                onClick={() => handleDirectiveToggle('colorMode', cm)}
                className={`h-5 px-1.5 rounded-[4px] text-[10px] font-medium capitalize cursor-pointer transition-colors ${
                  parsed.colorMode === cm
                    ? 'bg-[var(--velum-segment-active)] text-[var(--velum-accent)] font-semibold'
                    : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                }`}
              >
                {cm}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-0.5 p-0.5 rounded-[6px] bg-[var(--velum-segment-track)] border border-[var(--velum-border)]">
            {(['shadow', 'plain', 'watercolor'] as const).map((sm) => (
              <button
                key={sm}
                type="button"
                data-testid={`architect-dsl-stylemode-${sm}`}
                onClick={() => handleDirectiveToggle('styleMode', sm)}
                className={`h-5 px-1.5 rounded-[4px] text-[10px] font-medium capitalize cursor-pointer transition-colors ${
                  parsed.styleMode === sm
                    ? 'bg-[var(--velum-segment-active)] text-[var(--velum-accent)] font-semibold'
                    : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                }`}
              >
                {sm}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Contextual Syntax Quick-Insert Strip */}
      <div className="px-3 py-1.5 border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/35 flex items-center justify-between gap-1.5 shrink-0 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1 shrink-0">
          {QUICK_SNIPPETS[parsed.diagramType].map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => handleInsertSnippet(item.snippet)}
              className="h-5.5 px-1.5 rounded-[4px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] font-mono text-[10px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] whitespace-nowrap cursor-pointer"
            >
              {item.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          data-testid="architect-dsl-autosync-toggle"
          onClick={() => setAutoSync((v) => !v)}
          className={`h-5.5 px-1.5 rounded-[4px] font-mono text-[10px] font-semibold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
            autoSync
              ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
              : 'border-[var(--velum-border)] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
          }`}
        >
          Live {autoSync ? 'ON' : 'OFF'}
        </button>
      </div>

      {/* Line-Numbered Code Editor */}
      <div className="flex-1 min-h-0 flex flex-col">
        <div className="flex-1 min-h-0 flex bg-[var(--velum-bg)]/55 overflow-hidden">
          <div
            ref={gutterRef}
            aria-hidden="true"
            className="w-8 py-3 pr-2 text-right font-mono-tabular text-[10.5px] leading-[1.6] text-[var(--velum-ink-muted)]/65 bg-[var(--velum-surface-muted)]/40 border-r border-[var(--velum-border)]/70 select-none overflow-hidden shrink-0"
          >
            {Array.from({ length: lineCount }, (_, idx) => (
              <div key={idx}>{idx + 1}</div>
            ))}
          </div>
          <textarea
            ref={textareaRef}
            data-testid="architect-dsl-textarea"
            aria-label="Velum Architecture DSL Editor"
            spellCheck={false}
            value={dslCode}
            onScroll={(e) => {
              if (gutterRef.current) {
                gutterRef.current.scrollTop = e.currentTarget.scrollTop;
              }
            }}
            onChange={(e) => onChangeDslCode(e.target.value)}
            placeholder={`// Write Velum Architecture DSL (Cloud, ERD, Sequence, or Flowchart)\nVPC [color: blue] {\n  API [icon: gateway, subtitle: "Envoy"]\n  DB [icon: postgres, subtitle: "PostgreSQL 16"]\n}\nAPI > DB: SQL`}
            className="flex-1 w-full resize-none px-3 py-3 bg-transparent font-mono text-[11.5px] leading-[1.6] text-[var(--velum-ink)] focus:outline-none velum-thin-scroll whitespace-pre"
          />
        </div>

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
              <strong>{overrideCount}</strong> manual layout override{overrideCount === 1 ? '' : 's'}
            </span>
            <button
              type="button"
              data-testid="architect-dsl-reset-layout-btn"
              onClick={() => {
                onResetLayoutOverrides();
                compileSource(dslCode, true);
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
          onClick={() => compileSource(dslCode, false)}
          className="flex-1 h-8 px-3 rounded-[7px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-white text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
        >
          <IconPlay className="w-3.5 h-3.5" />
          <span>Compile to Canvas</span>
        </button>
        <button
          type="button"
          data-testid="architect-dsl-sync-canvas-btn"
          title="Pull current canvas shapes into DSL code"
          onClick={handleSyncFromCanvas}
          className="h-8 px-2.5 rounded-[7px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[11.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] inline-flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap transition-colors"
        >
          <IconRefresh className="w-3.5 h-3.5" />
          <span>From Canvas</span>
        </button>
      </div>

      <div className="px-3 pb-2 text-[10.5px] text-[var(--velum-ink-muted)] flex items-center gap-1.5 shrink-0">
        <IconSpark className="w-3 h-3 text-[var(--velum-accent)] shrink-0" />
        <span className="truncate">Supports Cloud, ERD, Sequence, Flowchart, .tf, .yml, .sql &amp; .mmd</span>
      </div>
    </div>
  );
}
