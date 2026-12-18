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
  SAMPLE_OPENAPI_SPEC,
  detectInfraFileFormat,
  importInfraFileToDsl,
  parseOpenApiToDsl,
} from '../../utils/architectFileImporters';
import { parseSQLDDLToElements } from '../../utils/structuredParsers';
import { parseMermaidToExcalidraw } from '../../utils/excalidrawEngine';
import { authorizedFetch } from '../../services/clientAuth';
import {
  SchemaDocument,
  computeSchemaDiffMigration,
  convertDbmlToEraserDsl,
  convertPrismaToEraserDsl,
  convertSqlToEraserDsl,
  detectArchitectureDrift,
  estimateCloudCost,
  extractBillableCloudNodes,
  extractDataDictionaryRows,
  generateDbml,
  generateDrizzleSchema,
  generatePrismaSchema,
  generateSampleSeedSql,
  generateSqlDdl,
  generateTerraformHcl,
  parseInfraDefinitionForDrift,
  serializeElementsToSchemaDocument,
} from '../../utils/schemaEngine';
import {
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconCode,
  IconCopy,
  IconDatabase,
  IconDownload,
  IconPlay,
  IconRefresh,
  IconSearch,
  IconShield,
  IconSpark,
  IconUpload,
} from '../icons/VelumIcons';

export type DslPanelTab = 'dsl' | 'sql' | 'prisma' | 'drizzle' | 'terraform' | 'drift' | 'cost' | 'dict';

const SAMPLE_TERRAFORM_DRIFT_HCL = `# Sample Terraform state for drift check
resource "aws_apigatewayv2_api" "api_gateway" {
  name          = "API Gateway"
  protocol_type = "HTTP"
  sla           = "99.99%"
}

resource "aws_ecs_service" "auth_service" {
  name          = "Auth Service"
  desired_count = 3
  runtime       = "Go · JWT"
}

resource "aws_db_instance" "primary_store" {
  identifier        = "primary-store"
  engine            = "postgres"
  engine_version    = "15.4"
  instance_class    = "db.r6g.large"
  tags = {
    Name = "Primary Store"
  }
}

resource "aws_sqs_queue" "dead_letter_queue" {
  name = "Audit DLQ"
}`;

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
  onHighlightDriftNodes?: (ids: string[]) => void;
  onFocusElement?: (elementId: string) => void;
  onSyncSchemaToAtlas?: () => void;
}

export function ArchitectDslPanel({
  boardTitle,
  dslCode,
  manualOverrides,
  liveElements,
  onChangeDslCode,
  onCompileToCanvas,
  onResetLayoutOverrides,
  onHighlightDriftNodes,
  onFocusElement,
  onSyncSchemaToAtlas,
}: ArchitectDslPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);
  const tabStripRef = useRef<HTMLDivElement | null>(null);
  const lastAutoCompiledDslRef = useRef<string>(dslCode);

  const [activeTab, setActiveTab] = useState<DslPanelTab>('dsl');
  const [sqlCode, setSqlCode] = useState('');
  const [schemaDialect, setSchemaDialect] = useState<'postgresql' | 'mysql' | 'sqlite'>('postgresql');
  const [prismaCode, setPrismaCode] = useState('');
  const [dbmlCode, setDbmlCode] = useState('');
  const [drizzleOutputFormat, setDrizzleOutputFormat] = useState<'drizzle' | 'dbml'>('drizzle');
  const [dictSearch, setDictSearch] = useState('');
  const [sqlViewMode, setSqlViewMode] = useState<'ddl' | 'diff' | 'seed'>('ddl');
  const [baselineSchemaDoc, setBaselineSchemaDoc] = useState<SchemaDocument | null>(null);

  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isAnalyzingImage, setIsAnalyzingImage] = useState(false);
  const [autoSync, setAutoSync] = useState(true);

  // Parse Eraser DSL
  const parsed = useMemo(() => parseArchitectDsl(dslCode), [dslCode]);
  const errorLineSet = useMemo(() => new Set(parsed.errors.map((e) => e.line)), [parsed.errors]);
  const overrideCount = Object.keys(manualOverrides).length;
  const lineCount = useMemo(() => Math.max(12, dslCode.split(/\r?\n/).length), [dslCode]);

  // Derive Schema Document from canvas elements
  const currentSchemaDoc = useMemo(() => {
    return serializeElementsToSchemaDocument(liveElements);
  }, [liveElements]);

  useEffect(() => {
    if (!baselineSchemaDoc && currentSchemaDoc.tables.length > 0) {
      setBaselineSchemaDoc(currentSchemaDoc);
    }
  }, [baselineSchemaDoc, currentSchemaDoc]);

  const migrationSql = useMemo(() => {
    const base = baselineSchemaDoc || { dialect: schemaDialect, tables: [], relationships: [] };
    return computeSchemaDiffMigration(base, currentSchemaDoc, schemaDialect);
  }, [baselineSchemaDoc, currentSchemaDoc, schemaDialect]);

  const sampleSeedSql = useMemo(
    () => generateSampleSeedSql(currentSchemaDoc, 3),
    [currentSchemaDoc]
  );

  const handleJumpToDslLine = (lineNumber: number) => {
    const ta = textareaRef.current;
    if (!ta) return;
    const lines = dslCode.split(/\r?\n/);
    const idx = Math.max(0, Math.min(lines.length - 1, lineNumber - 1));
    let startOffset = 0;
    for (let i = 0; i < idx; i++) {
      startOffset += lines[i].length + 1;
    }
    const endOffset = startOffset + (lines[idx]?.length || 0);
    const scrollTarget = Math.max(0, (idx - 2) * 18.4);
    ta.scrollTop = scrollTarget;
    if (gutterRef.current) gutterRef.current.scrollTop = scrollTarget;
    ta.focus();
    ta.setSelectionRange(startOffset, endOffset);
  };

  const handleDialectChange = (d: 'postgresql' | 'mysql' | 'sqlite') => {
    setSchemaDialect(d);
    if (currentSchemaDoc.tables.length > 0) {
      setSqlCode(generateSqlDdl(currentSchemaDoc, d));
      setPrismaCode(generatePrismaSchema(currentSchemaDoc, d));
    }
  };

  // Auto-seed SQL & Prisma code when switching tabs if empty
  useEffect(() => {
    if (activeTab === 'sql' && !sqlCode.trim()) {
      if (currentSchemaDoc.tables.length > 0) {
        setSqlCode(generateSqlDdl(currentSchemaDoc, schemaDialect));
      } else {
        setSqlCode(`-- Write or paste SQL DDL here
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE teams (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL
);

ALTER TABLE users ADD CONSTRAINT fk_user_team FOREIGN KEY (team_id) REFERENCES teams(id);`);
      }
    }
    if (activeTab === 'prisma' && !prismaCode.trim()) {
      if (currentSchemaDoc.tables.length > 0) {
        setPrismaCode(generatePrismaSchema(currentSchemaDoc, schemaDialect));
      } else {
        setPrismaCode(`// Write or paste Prisma Schema here
datasource db {
  provider = "${schemaDialect}"
  url      = env("DATABASE_URL")
}

model User {
  id        Int      @id @default(autoincrement())
  email     String   @unique
  teamId    Int?
  team      Team?    @relation(fields: [teamId], references: [id])
}

model Team {
  id        Int      @id @default(autoincrement())
  name      String
  members   User[]
}`);
      }
    }
    if (activeTab === 'drizzle' && drizzleOutputFormat === 'dbml' && !dbmlCode.trim()) {
      if (currentSchemaDoc.tables.length > 0) {
        setDbmlCode(generateDbml(currentSchemaDoc));
      } else {
        setDbmlCode(`// Write or paste DBML here\nTable users {\n  id uuid [pk]\n  email varchar [unique, not null]\n}\n\nTable orders {\n  id uuid [pk]\n  user_id uuid [not null]\n}\n\nRef: orders.user_id > users.id [delete: cascade]`);
      }
    }
  }, [activeTab, drizzleOutputFormat, currentSchemaDoc, schemaDialect, sqlCode, prismaCode, dbmlCode]);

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

  // Compile SQL directly to Canvas
  const handleCompileSqlToCanvas = () => {
    try {
      const generatedDsl = convertSqlToEraserDsl(sqlCode, schemaDialect);
      onChangeDslCode(generatedDsl);
      compileSource(generatedDsl, true, `Compiled SQL DDL schema to ERD canvas`);
      setImportStatus(`Successfully compiled ${schemaDialect.toUpperCase()} DDL to visual ERD!`);
    } catch (e: any) {
      setImportStatus(`SQL Parse Error: ${e.message || 'Check syntax'}`);
    }
  };

  // Compile Prisma directly to Canvas
  const handleCompilePrismaToCanvas = () => {
    try {
      const generatedDsl = convertPrismaToEraserDsl(prismaCode);
      onChangeDslCode(generatedDsl);
      compileSource(generatedDsl, true, `Compiled Prisma schema to ERD canvas`);
      setImportStatus(`Successfully compiled Prisma schema to visual ERD!`);
    } catch (e: any) {
      setImportStatus(`Prisma Parse Error: ${e.message || 'Check syntax'}`);
    }
  };

  // Compile DBML directly to Canvas
  const handleCompileDbmlToCanvas = () => {
    try {
      const generatedDsl = convertDbmlToEraserDsl(dbmlCode);
      onChangeDslCode(generatedDsl);
      compileSource(generatedDsl, true, `Compiled DBML schema to ERD canvas`);
      setImportStatus(`Successfully compiled DBML schema to visual ERD!`);
    } catch (e: any) {
      setImportStatus(`DBML Parse Error: ${e.message || 'Check syntax'}`);
    }
  };

  // Copy helper
  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  // Download helper
  const handleDownload = (text: string, filename: string, mimeType = 'text/plain') => {
    const blob = new Blob([text], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Optional live debounced auto-compile while typing in DSL mode
  useEffect(() => {
    if (!autoSync || activeTab !== 'dsl') return;
    if (dslCode === lastAutoCompiledDslRef.current) return;
    if (parsed.errors.length > 0) return;
    if (
      parsed.nodes.length === 0 &&
      parsed.erdEntities.length === 0 &&
      parsed.sequenceParticipants.length === 0
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      lastAutoCompiledDslRef.current = dslCode;
      compileSource(dslCode, false);
    }, 520);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dslCode, autoSync, activeTab]);

  const handleDirectiveToggle = (key: 'colorMode' | 'styleMode', val: ArchitectDslColorMode | ArchitectDslStyleMode) => {
    const updated = upsertDslDirective(dslCode, key, val);
    onChangeDslCode(updated);
    compileSource(updated, false, `Applied ${key}: ${val}`);
  };

  const handleInsertSnippet = (snippet: string) => {
    const clean = snippet.trim();
    const ta = textareaRef.current;
    if (ta && typeof ta.selectionStart === 'number') {
      const start = ta.selectionStart;
      const end = ta.selectionEnd ?? start;
      const before = dslCode.slice(0, start);
      const after = dslCode.slice(end);
      const prefix = before.length > 0 && !before.endsWith('\n') ? '\n' : '';
      const suffix = after.length > 0 && !after.startsWith('\n') ? '\n' : '';
      const next = `${before}${prefix}${clean}${suffix}${after}`;
      onChangeDslCode(next);
      const caret = (before + prefix + clean).length;
      window.requestAnimationFrame(() => {
        ta.focus();
        ta.setSelectionRange(caret, caret);
      });
      return;
    }
    const next = `${dslCode.trimEnd()}\n${clean}`;
    onChangeDslCode(next);
    ta?.focus();
  };

  const handleExportBundle = () => {
    const slug = (boardTitle || 'architecture')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const bundleSections = [
      `# ${boardTitle || 'System Architecture'} — Complete Architecture Bundle`,
      `_Exported ${new Date().toISOString()}_`,
      '',
      '## 1. Diagram-as-Code (DSL)',
      '```dsl',
      dslCode.trim(),
      '```',
      '',
      `## 2. SQL DDL (${schemaDialect.toUpperCase()})`,
      '```sql',
      currentSchemaDoc.tables.length > 0 ? generateSqlDdl(currentSchemaDoc, schemaDialect) : sqlCode.trim(),
      '```',
      '',
      '## 3. Prisma Schema',
      '```prisma',
      currentSchemaDoc.tables.length > 0 ? generatePrismaSchema(currentSchemaDoc, schemaDialect) : prismaCode.trim(),
      '```',
      '',
      `## 4. Drizzle ORM (${schemaDialect.toUpperCase()})`,
      '```ts',
      generateDrizzleSchema(currentSchemaDoc, schemaDialect),
      '```',
      '',
      '## 5. Terraform HCL',
      '```hcl',
      terraformCode,
      '```',
      '',
      '## 6. Cloud Cost BOM Summary',
      `- Estimated Monthly: $${costEstimate.totalMonthly.toFixed(2)}`,
      `- Estimated Annual: $${costEstimate.totalAnnual.toFixed(2)}`,
      ...costEstimate.items.map(
        (i) => `- **${i.name}** (${i.cloud} · ${i.tier}) × ${i.count}: $${i.monthlyTotal.toFixed(2)}/mo`
      ),
    ];
    handleDownload(bundleSections.join('\n'), `${slug || 'architecture'}-bundle.md`, 'text/markdown');
    setImportStatus('Exported complete Architecture Bundle (.md).');
  };

  const handleSyncFromCanvas = () => {
    const serialized = serializeElementsToArchitectDsl(liveElements, boardTitle);
    onChangeDslCode(serialized);
    if (currentSchemaDoc.tables.length > 0) {
      setSqlCode(generateSqlDdl(currentSchemaDoc, schemaDialect));
      setPrismaCode(generatePrismaSchema(currentSchemaDoc, schemaDialect));
    }
    setImportStatus('Synced live canvas topology into Diagram-as-Code and Schemas.');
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
        const resp = await authorizedFetch('/api/ai/image-to-diagram', {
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
            setImportStatus(`Converted ${file.name} into editable Calque Architecture DSL.`);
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
      setSqlCode(text);
      setActiveTab('sql');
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
      setImportStatus(`Unrecognized file format (${file.name}). Supported: OpenAPI .yaml/.json, .tf, docker-compose.yml, K8s .yaml, .sql, .mmd, .dsl.`);
    }
  };

  // Drift Detector State
  const [infraDefinitionText, setInfraDefinitionText] = useState(`[
  { "id": "1", "name": "API Gateway", "type": "aws-api-gateway" },
  { "id": "2", "name": "Auth Service", "type": "aws-ecs" },
  { "id": "3", "name": "Primary Store", "type": "aws-rds", "config": { "sla": "99.95%" } },
  { "id": "4", "name": "Redis Cache", "type": "aws-elasticache" }
]`);

  const parsedInfra = useMemo(
    () => parseInfraDefinitionForDrift(infraDefinitionText),
    [infraDefinitionText]
  );

  const driftResult = useMemo(() => {
    if (parsedInfra.error || parsedInfra.resources.length === 0) return null;
    const diagramResources = liveElements
      .filter(
        (e) =>
          !e.isDeleted &&
          !e.isHidden &&
          e.type !== 'arrow' &&
          e.type !== 'line' &&
          e.type !== 'text' &&
          e.type !== 'freedraw' &&
          e.shapeVariant !== 'legend-card' &&
          e.shapeVariant !== 'vpc-boundary' &&
          e.shapeVariant !== 'status-badge' &&
          e.shapeVariant !== 'sla-pill'
      )
      .map((e) => ({
        id: e.id,
        name: (e.text || e.name || 'Unnamed').split('\n')[0].trim(),
        type: e.iconKey || e.shapeVariant || e.type,
        config: {
          roleLayer: e.roleLayer,
          sla: e.slaMetric || (e as any).sla,
          status: e.healthStatus,
        },
      }));
    return detectArchitectureDrift(diagramResources, parsedInfra.resources);
  }, [parsedInfra, liveElements]);

  // Cloud Cost BOM Estimate (billable cloud nodes only — excludes VPC zones, legends, status pills, ERD tables, users)
  const costEstimate = useMemo(() => {
    const billableNodes = extractBillableCloudNodes(liveElements);
    return estimateCloudCost(billableNodes);
  }, [liveElements]);

  // Terraform HCL Scaffold
  const terraformCode = useMemo(
    () => generateTerraformHcl(liveElements, boardTitle),
    [liveElements, boardTitle]
  );

  // Column-Level Data Dictionary
  const dictionaryRows = useMemo(
    () => extractDataDictionaryRows(liveElements),
    [liveElements]
  );

  const filteredDictionaryRows = useMemo(() => {
    const q = dictSearch.trim().toLowerCase();
    if (!q) return dictionaryRows;
    return dictionaryRows.filter(
      (r) =>
        r.tableName.toLowerCase().includes(q) ||
        r.columnName.toLowerCase().includes(q) ||
        r.dataType.toLowerCase().includes(q) ||
        r.constraint.toLowerCase().includes(q) ||
        (r.referencesTarget && r.referencesTarget.toLowerCase().includes(q))
    );
  }, [dictionaryRows, dictSearch]);

  return (
    <div
      data-testid="architect-dsl-panel"
      className="h-full flex flex-col bg-[var(--velum-surface)] text-[var(--velum-ink)]"
    >
      {/* Tab Switcher: Single-row horizontally scrollable 8-tab strip with chevrons + tooltips */}
      <div className="px-2.5 pt-2 pb-2 border-b border-[var(--velum-border)] shrink-0 space-y-1">
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Scroll schema tabs left"
            onClick={() => tabStripRef.current?.scrollBy({ left: -120, behavior: 'smooth' })}
            className="w-5 h-6 rounded-[4px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] shrink-0 cursor-pointer"
          >
            <IconChevronLeft className="w-3 h-3" />
          </button>

          <div
            ref={tabStripRef}
            data-testid="schema-tab-strip"
            className="flex-1 min-w-0 flex items-center gap-0.5 p-0.5 rounded-[6px] bg-[var(--velum-segment-track)] border border-[var(--velum-border)] overflow-x-auto no-scrollbar"
          >
            {(
              [
                { id: 'dsl' as DslPanelTab, label: 'DSL', title: 'Architecture & ERD Diagram-as-Code', icon: IconCode },
                { id: 'sql' as DslPanelTab, label: 'SQL DDL', title: 'SQL DDL & ALTER TABLE Migration Diff', icon: IconDatabase },
                { id: 'prisma' as DslPanelTab, label: 'Prisma', title: 'Prisma schema.prisma generator & compiler', icon: IconDatabase },
                { id: 'drizzle' as DslPanelTab, label: 'Drizzle', title: 'Drizzle ORM & DBML schema export', icon: IconCode },
                { id: 'terraform' as DslPanelTab, label: 'Terraform', title: 'AWS Terraform HCL Scaffold', icon: IconCode },
                { id: 'drift' as DslPanelTab, label: 'Drift', title: 'Infrastructure Drift Detector', icon: IconShield },
                { id: 'cost' as DslPanelTab, label: 'BOM', title: 'Cloud Cost BOM & Atlas Sync', icon: IconSpark },
                { id: 'dict' as DslPanelTab, label: 'Dict', title: 'Column Data Dictionary', icon: IconDatabase },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  title={tab.title}
                  data-testid={`schema-tab-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  className={`h-6 px-2 rounded-[4px] text-[10.5px] font-medium inline-flex items-center gap-1 shrink-0 cursor-pointer whitespace-nowrap transition-colors ${
                    isActive
                      ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] border border-[var(--velum-accent)]/45 font-semibold shadow-xs'
                      : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] border border-transparent'
                  }`}
                >
                  <Icon className="w-3 h-3 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            aria-label="Scroll schema tabs right"
            onClick={() => tabStripRef.current?.scrollBy({ left: 120, behavior: 'smooth' })}
            className="w-5 h-6 rounded-[4px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] shrink-0 cursor-pointer"
          >
            <IconChevronRight className="w-3 h-3" />
          </button>
        </div>

        <div className="flex items-center justify-between px-1">
          <span className="text-[10px] font-mono uppercase tracking-[0.05em] text-[var(--velum-ink-muted)]">
            {DIAGRAM_TYPE_LABELS[parsed.diagramType]}
          </span>
          <span className="font-mono-tabular text-[10.5px] text-[var(--velum-ink-muted)] shrink-0">
            {activeTab === 'dsl'
              ? statsSummary
              : activeTab === 'sql' || activeTab === 'prisma' || activeTab === 'drizzle'
              ? `${currentSchemaDoc.tables.length} tables · ${currentSchemaDoc.relationships.length} fks`
              : activeTab === 'terraform'
              ? `${extractBillableCloudNodes(liveElements).length} resources`
              : activeTab === 'cost'
              ? `$${costEstimate.totalMonthly.toFixed(0)}/mo`
              : activeTab === 'dict'
              ? `${dictionaryRows.length} cols`
              : driftResult
              ? `${driftResult.driftScore}% match`
              : '—'}
          </span>
        </div>
      </div>

      {/* TAB 1: ERASER DSL */}
      {activeTab === 'dsl' && (
        <div className="flex-1 min-h-0 flex flex-col">
          {/* Presets & Directives */}
          <div className="px-3 py-2 border-b border-[var(--velum-border)] space-y-1.5 shrink-0 bg-[var(--velum-surface-muted)]/20">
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
                  className="h-5.5 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[10.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] whitespace-nowrap cursor-pointer transition-colors"
                >
                  {preset.label}
                </button>
              ))}
              <button
                type="button"
                data-testid="dsl-load-openapi-btn"
                onClick={() => {
                  const res = parseOpenApiToDsl(SAMPLE_OPENAPI_SPEC, 'velum-payments-openapi.yaml');
                  if (res.dslCode) {
                    onChangeDslCode(res.dslCode);
                    compileSource(res.dslCode, true, res.summary);
                    setImportStatus(res.summary);
                  }
                }}
                className="h-5.5 px-2 rounded-[6px] border border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/18 text-[10.5px] font-semibold whitespace-nowrap cursor-pointer transition-colors"
              >
                OpenAPI 3.0
              </button>
              <button
                type="button"
                data-testid="architect-file-import-btn"
                onClick={() => fileInputRef.current?.click()}
                disabled={isAnalyzingImage}
                className="h-5.5 px-2 rounded-[6px] border border-[var(--velum-accent)]/40 bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] hover:opacity-90 text-[10.5px] font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-opacity"
              >
                <IconUpload className="w-3 h-3" />
                <span>{isAnalyzingImage ? 'Parsing...' : 'Import'}</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                data-testid="architect-file-import-input"
                accept=".tf,.hcl,.yml,.yaml,.json,.sql,.mmd,.mermaid,.dsl,.txt,.png,.jpg,.jpeg,.webp"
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
                    onClick={() => handleDirectiveToggle('colorMode', cm)}
                    className={`h-4.5 px-1.5 rounded-[3.5px] text-[9.5px] font-medium capitalize cursor-pointer transition-colors ${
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
                    onClick={() => handleDirectiveToggle('styleMode', sm)}
                    className={`h-4.5 px-1.5 rounded-[3.5px] text-[9.5px] font-medium capitalize cursor-pointer transition-colors ${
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

          {/* Quick-Insert Strip */}
          <div className="px-3 py-1.5 border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/35 flex items-center justify-between gap-1.5 shrink-0 overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-1 shrink-0">
              {QUICK_SNIPPETS[parsed.diagramType].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => handleInsertSnippet(item.snippet)}
                  className="h-5 px-1.5 rounded-[4px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] font-mono text-[9.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] whitespace-nowrap cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              data-testid="architect-dsl-autosync-toggle"
              onClick={() => setAutoSync((v) => !v)}
              className={`h-5 px-1.5 rounded-[4px] font-mono text-[9.5px] font-semibold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                autoSync
                  ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                  : 'border-[var(--velum-border)] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
              }`}
            >
              Live {autoSync ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Code Editor */}
          <div className="flex-1 min-h-0 flex bg-[var(--velum-bg)]/55 overflow-hidden">
            <div
              ref={gutterRef}
              aria-hidden="true"
              className="w-8 py-3 pr-1.5 text-right font-mono-tabular text-[10.5px] leading-[1.6] text-[var(--velum-ink-muted)]/65 bg-[var(--velum-surface-muted)]/40 border-r border-[var(--velum-border)]/70 select-none overflow-hidden shrink-0"
            >
              {Array.from({ length: lineCount }, (_, idx) => {
                const ln = idx + 1;
                const hasError = errorLineSet.has(ln);
                return (
                  <div
                    key={idx}
                    className={
                      hasError
                        ? 'bg-rose-500/20 text-rose-600 dark:text-rose-300 font-bold pr-0.5 rounded-l-[2px]'
                        : ''
                    }
                  >
                    {ln}
                  </div>
                );
              })}
            </div>
            <textarea
              ref={textareaRef}
              data-testid="architect-dsl-textarea"
              aria-label="Calque Architecture DSL Editor"
              spellCheck={false}
              value={dslCode}
              onScroll={(e) => {
                if (gutterRef.current) {
                  gutterRef.current.scrollTop = e.currentTarget.scrollTop;
                }
              }}
              onChange={(e) => onChangeDslCode(e.target.value)}
              placeholder={`// Write Calque Architecture DSL (Cloud, ERD, Sequence, or Flowchart)\nVPC [color: blue] {\n  API [icon: gateway, subtitle: "Envoy"]\n  DB [icon: postgres, subtitle: "PostgreSQL 16"]\n}\nAPI > DB: SQL`}
              className="flex-1 w-full resize-none px-3 py-3 bg-transparent font-mono text-[11.5px] leading-[1.6] text-[var(--velum-ink)] focus:outline-none velum-thin-scroll whitespace-pre"
            />
          </div>

          {/* Errors or Notices */}
          {parsed.errors.length > 0 && (
            <div
              data-testid="dsl-errors-banner"
              className="px-3 py-2 border-t border-rose-500/35 bg-rose-500/10 text-[11px] text-rose-700 dark:text-rose-200 space-y-1 shrink-0"
            >
              {parsed.errors.slice(0, 3).map((err, i) => (
                <div key={i} className="flex items-center justify-between gap-2 font-mono">
                  <span className="truncate">
                    Line {err.line}: {err.message}
                  </span>
                  <button
                    type="button"
                    data-testid={`dsl-jump-line-${err.line}`}
                    onClick={() => handleJumpToDslLine(err.line)}
                    className="px-1.5 py-0.5 rounded bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-semibold shrink-0 cursor-pointer"
                  >
                    Jump to Line {err.line}
                  </button>
                </div>
              ))}
            </div>
          )}

          {overrideCount > 0 && (
            <div
              data-testid="architect-dsl-override-notice"
              className="px-3 py-1.5 border-t border-amber-500/30 bg-amber-500/10 flex items-center justify-between gap-2 text-[11px] text-amber-800 dark:text-amber-300 shrink-0"
            >
              <span>
                <strong>{overrideCount}</strong> manual layout override{overrideCount === 1 ? '' : 's'}
              </span>
              <button
                type="button"
                onClick={() => {
                  onResetLayoutOverrides();
                  compileSource(dslCode, true);
                }}
                className="px-2 py-0.5 rounded-[6px] bg-amber-600 hover:bg-amber-700 text-white font-semibold cursor-pointer shrink-0"
              >
                Reset Layout
              </button>
            </div>
          )}

          {/* Footer Actions */}
          <div className="p-2 border-t border-[var(--velum-border)] bg-[var(--velum-surface)] flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="architect-dsl-compile-btn"
              onClick={() => compileSource(dslCode, false)}
              className="flex-1 h-7.5 px-3 rounded-[6px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              <IconPlay className="w-3.5 h-3.5" />
              <span>Compile to Canvas</span>
            </button>
            <button
              type="button"
              data-testid="architect-dsl-sync-canvas-btn"
              title="Pull current canvas shapes into DSL code"
              onClick={handleSyncFromCanvas}
              className="h-7.5 px-2 rounded-[6px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[11px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] inline-flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
            >
              <IconRefresh className="w-3.5 h-3.5" />
              <span>From Canvas</span>
            </button>
            <button
              type="button"
              data-testid="architect-dsl-bundle-export-btn"
              title="Export complete Architecture Bundle (DSL, SQL, Prisma, Drizzle, Terraform, BOM)"
              onClick={handleExportBundle}
              className="h-7.5 px-2 rounded-[6px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[11px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] inline-flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
            >
              <IconDownload className="w-3.5 h-3.5" />
              <span>Bundle</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: SQL DDL */}
      {activeTab === 'sql' && (
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="px-3 py-2 border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/30 flex items-center justify-between gap-1.5 shrink-0 flex-wrap">
            <div className="flex items-center gap-1">
              <span className="text-[11px] text-[var(--velum-ink-muted)]">Dialect:</span>
              {(['postgresql', 'mysql', 'sqlite'] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  data-testid={`schema-dialect-${d}`}
                  onClick={() => handleDialectChange(d)}
                  className={`h-5 px-1.5 rounded-[4px] text-[10px] uppercase font-semibold cursor-pointer ${
                    schemaDialect === d
                      ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] border border-[var(--velum-accent)]/40'
                      : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                  }`}
                >
                  {d === 'postgresql' ? 'pg' : d}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                data-testid="sql-migration-diff-toggle"
                onClick={() => setSqlViewMode((m) => (m === 'diff' ? 'ddl' : 'diff'))}
                className={`h-5 px-1.5 rounded border text-[10px] font-semibold cursor-pointer ${
                  sqlViewMode === 'diff'
                    ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                    : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                }`}
              >
                Diff
              </button>
              <button
                type="button"
                data-testid="sql-seed-preview-toggle"
                onClick={() => setSqlViewMode((m) => (m === 'seed' ? 'ddl' : 'seed'))}
                className={`h-5 px-1.5 rounded border text-[10px] font-semibold cursor-pointer ${
                  sqlViewMode === 'seed'
                    ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                    : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                }`}
              >
                Seed
              </button>
              <button
                type="button"
                onClick={() =>
                  handleCopy(
                    sqlViewMode === 'diff' ? migrationSql : sqlViewMode === 'seed' ? sampleSeedSql : sqlCode,
                    'sql'
                  )
                }
                className="h-5 px-1.5 rounded border border-[var(--velum-border)] text-[10px] inline-flex items-center gap-1 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer"
              >
                {copiedKey === 'sql' ? <IconCheck className="w-3 h-3 text-emerald-500" /> : <IconCopy className="w-3 h-3" />}
                <span>{copiedKey === 'sql' ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  handleDownload(
                    sqlViewMode === 'diff' ? migrationSql : sqlViewMode === 'seed' ? sampleSeedSql : sqlCode,
                    sqlViewMode === 'diff'
                      ? `migration-${schemaDialect}.sql`
                      : sqlViewMode === 'seed'
                      ? `seed-${schemaDialect}.sql`
                      : `schema-${schemaDialect}.sql`
                  )
                }
                className="h-5 px-1.5 rounded border border-[var(--velum-border)] text-[10px] inline-flex items-center gap-1 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer"
              >
                <IconDownload className="w-3 h-3" />
                <span>Export</span>
              </button>
            </div>
          </div>

          {sqlViewMode === 'diff' ? (
            <div className="flex-1 min-h-0 flex flex-col">
              <div className="px-3 py-1.5 border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/20 flex items-center justify-between text-[10.5px] shrink-0">
                <span className="text-[var(--velum-ink-secondary)]">
                  ALTER TABLE Migration Diff ({baselineSchemaDoc?.tables.length || 0} → {currentSchemaDoc.tables.length} tables)
                </span>
                <button
                  type="button"
                  data-testid="sql-set-baseline-btn"
                  onClick={() => {
                    setBaselineSchemaDoc(currentSchemaDoc);
                    setImportStatus('Captured current schema as migration baseline.');
                  }}
                  className="h-5 px-2 rounded border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:text-[var(--velum-accent)] text-[10px] font-semibold cursor-pointer"
                >
                  Set Baseline
                </button>
              </div>
              <pre
                data-testid="sql-migration-diff-preview"
                className="flex-1 w-full p-3 bg-[var(--velum-bg)]/55 font-mono text-[11px] leading-[1.6] text-[var(--velum-ink)] overflow-y-auto velum-thin-scroll whitespace-pre-wrap break-words"
              >
                {migrationSql}
              </pre>
            </div>
          ) : sqlViewMode === 'seed' ? (
            <div className="flex-1 min-h-0 flex flex-col">
              <div className="px-3 py-1.5 border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/20 flex items-center justify-between text-[10.5px] shrink-0">
                <span className="text-[var(--velum-ink-secondary)]">
                  Sample INSERT Seed Preview (3 rows / table)
                </span>
              </div>
              <pre
                data-testid="sql-seed-preview"
                className="flex-1 w-full p-3 bg-[var(--velum-bg)]/55 font-mono text-[11px] leading-[1.6] text-[var(--velum-ink)] overflow-y-auto velum-thin-scroll whitespace-pre-wrap break-words"
              >
                {sampleSeedSql}
              </pre>
            </div>
          ) : (
            <textarea
              data-testid="schema-sql-textarea"
              aria-label="SQL DDL Editor"
              spellCheck={false}
              value={sqlCode}
              onChange={(e) => setSqlCode(e.target.value)}
              className="flex-1 w-full resize-none p-3 bg-[var(--velum-bg)]/55 font-mono text-[11.5px] leading-[1.6] text-[var(--velum-ink)] focus:outline-none velum-thin-scroll whitespace-pre"
            />
          )}

          <div className="p-2 border-t border-[var(--velum-border)] bg-[var(--velum-surface)] flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="compile-sql-btn"
              onClick={handleCompileSqlToCanvas}
              className="flex-1 h-7.5 px-3 rounded-[6px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <IconPlay className="w-3.5 h-3.5" />
              <span>Compile SQL to Canvas</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (currentSchemaDoc.tables.length > 0) {
                  setSqlCode(generateSqlDdl(currentSchemaDoc, schemaDialect));
                  setImportStatus('Re-generated SQL from live canvas tables.');
                }
              }}
              className="h-7.5 px-2 rounded-[6px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[11px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              <IconRefresh className="w-3.5 h-3.5" />
              <span>Pull Canvas</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 3: PRISMA */}
      {activeTab === 'prisma' && (
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="px-3 py-2 border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/30 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-[var(--velum-ink-secondary)] font-medium">schema.prisma</span>
              <div className="flex items-center gap-0.5">
                {(['postgresql', 'mysql', 'sqlite'] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => handleDialectChange(d)}
                    className={`h-4.5 px-1 rounded text-[9px] uppercase font-semibold cursor-pointer ${
                      schemaDialect === d
                        ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                        : 'text-[var(--velum-ink-muted)]'
                    }`}
                  >
                    {d === 'postgresql' ? 'pg' : d}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => handleCopy(prismaCode, 'prisma')}
                className="h-5 px-1.5 rounded border border-[var(--velum-border)] text-[10px] inline-flex items-center gap-1 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer"
              >
                {copiedKey === 'prisma' ? <IconCheck className="w-3 h-3 text-emerald-500" /> : <IconCopy className="w-3 h-3" />}
                <span>{copiedKey === 'prisma' ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleDownload(prismaCode, 'schema.prisma')}
                className="h-5 px-1.5 rounded border border-[var(--velum-border)] text-[10px] inline-flex items-center gap-1 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer"
              >
                <IconDownload className="w-3 h-3" />
                <span>Export</span>
              </button>
            </div>
          </div>

          <textarea
            data-testid="schema-prisma-textarea"
            aria-label="Prisma Schema Editor"
            spellCheck={false}
            value={prismaCode}
            onChange={(e) => setPrismaCode(e.target.value)}
            className="flex-1 w-full resize-none p-3 bg-[var(--velum-bg)]/55 font-mono text-[11.5px] leading-[1.6] text-[var(--velum-ink)] focus:outline-none velum-thin-scroll whitespace-pre"
          />

          <div className="p-2 border-t border-[var(--velum-border)] bg-[var(--velum-surface)] flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="compile-prisma-btn"
              onClick={handleCompilePrismaToCanvas}
              className="flex-1 h-7.5 px-3 rounded-[6px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <IconPlay className="w-3.5 h-3.5" />
              <span>Compile Prisma to Canvas</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (currentSchemaDoc.tables.length > 0) {
                  setPrismaCode(generatePrismaSchema(currentSchemaDoc, schemaDialect));
                  setImportStatus('Re-generated Prisma from live canvas tables.');
                }
              }}
              className="h-7.5 px-2 rounded-[6px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[11px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              <IconRefresh className="w-3.5 h-3.5" />
              <span>Pull Canvas</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 4: DRIZZLE / DBML */}
      {activeTab === 'drizzle' && (
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="px-3 py-2 border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/30 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1">
              {(['drizzle', 'dbml'] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setDrizzleOutputFormat(fmt)}
                  className={`h-5 px-1.5 rounded-[4px] text-[10px] uppercase font-semibold cursor-pointer ${
                    drizzleOutputFormat === fmt
                      ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] border border-[var(--velum-accent)]/40'
                      : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                  }`}
                >
                  {fmt}
                </button>
              ))}

              {drizzleOutputFormat === 'drizzle' && (
                <div className="flex items-center gap-0.5 ml-2">
                  {(['postgresql', 'mysql', 'sqlite'] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => handleDialectChange(d)}
                      className={`h-4.5 px-1 rounded text-[9px] uppercase font-medium cursor-pointer ${
                        schemaDialect === d
                          ? 'bg-[var(--velum-accent)] text-[var(--velum-on-accent)]'
                          : 'text-[var(--velum-ink-muted)]'
                      }`}
                    >
                      {d === 'postgresql' ? 'pg' : d}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  const code =
                    drizzleOutputFormat === 'drizzle'
                      ? generateDrizzleSchema(currentSchemaDoc, schemaDialect)
                      : generateDbml(currentSchemaDoc);
                  handleCopy(code, 'drizzle');
                }}
                className="h-5 px-1.5 rounded border border-[var(--velum-border)] text-[10px] inline-flex items-center gap-1 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer"
              >
                {copiedKey === 'drizzle' ? <IconCheck className="w-3 h-3 text-emerald-500" /> : <IconCopy className="w-3 h-3" />}
                <span>{copiedKey === 'drizzle' ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const code =
                    drizzleOutputFormat === 'drizzle'
                      ? generateDrizzleSchema(currentSchemaDoc, schemaDialect)
                      : generateDbml(currentSchemaDoc);
                  handleDownload(code, drizzleOutputFormat === 'drizzle' ? 'schema.ts' : 'schema.dbml');
                }}
                className="h-5 px-1.5 rounded border border-[var(--velum-border)] text-[10px] inline-flex items-center gap-1 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer"
              >
                <IconDownload className="w-3 h-3" />
                <span>Export</span>
              </button>
            </div>
          </div>

          {drizzleOutputFormat === 'drizzle' ? (
            <div className="flex-1 min-h-0 p-3 bg-[var(--velum-bg)]/55 overflow-y-auto overflow-x-hidden velum-thin-scroll">
              <pre
                data-testid="schema-drizzle-preview"
                className="w-full max-w-full font-mono text-[11px] leading-[1.6] text-[var(--velum-ink)] whitespace-pre-wrap break-words"
              >
                {generateDrizzleSchema(currentSchemaDoc, schemaDialect)}
              </pre>
            </div>
          ) : (
            <div className="flex-1 min-h-0 flex flex-col">
              <textarea
                data-testid="schema-dbml-textarea"
                aria-label="DBML Schema Editor"
                spellCheck={false}
                value={dbmlCode}
                onChange={(e) => setDbmlCode(e.target.value)}
                className="flex-1 w-full resize-none p-3 bg-[var(--velum-bg)]/55 font-mono text-[11.5px] leading-[1.6] text-[var(--velum-ink)] focus:outline-none velum-thin-scroll whitespace-pre"
              />
              <div className="p-2 border-t border-[var(--velum-border)] bg-[var(--velum-surface)] flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  data-testid="compile-dbml-btn"
                  onClick={handleCompileDbmlToCanvas}
                  className="flex-1 h-7.5 px-3 rounded-[6px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <IconPlay className="w-3.5 h-3.5" />
                  <span>Compile DBML to Canvas</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (currentSchemaDoc.tables.length > 0) {
                      setDbmlCode(generateDbml(currentSchemaDoc));
                      setImportStatus('Re-generated DBML from live canvas tables.');
                    }
                  }}
                  className="h-7.5 px-2 rounded-[6px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[11px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <IconRefresh className="w-3.5 h-3.5" />
                  <span>Pull Canvas</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: TERRAFORM HCL */}
      {activeTab === 'terraform' && (
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="px-3 py-2 border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/30 flex items-center justify-between gap-2 shrink-0">
            <span className="text-[11px] text-[var(--velum-ink-secondary)] font-medium">main.tf (AWS HCL Scaffold)</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => handleCopy(terraformCode, 'terraform')}
                className="h-5 px-1.5 rounded border border-[var(--velum-border)] text-[10px] inline-flex items-center gap-1 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer"
              >
                {copiedKey === 'terraform' ? <IconCheck className="w-3 h-3 text-emerald-500" /> : <IconCopy className="w-3 h-3" />}
                <span>{copiedKey === 'terraform' ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                data-testid="terraform-export-btn"
                onClick={() => handleDownload(terraformCode, 'main.tf')}
                className="h-5 px-1.5 rounded border border-[var(--velum-border)] text-[10px] inline-flex items-center gap-1 text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer"
              >
                <IconDownload className="w-3 h-3" />
                <span>Export .tf</span>
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 p-3 bg-[var(--velum-bg)]/55 overflow-y-auto overflow-x-hidden velum-thin-scroll">
            <pre
              data-testid="terraform-hcl-preview"
              className="w-full max-w-full font-mono text-[11px] leading-[1.6] text-[var(--velum-ink)] whitespace-pre-wrap break-words"
            >
              {terraformCode}
            </pre>
          </div>
        </div>
      )}

      {/* TAB 6: ARCHITECTURE DRIFT DETECTOR */}
      {activeTab === 'drift' && (
        <div className="flex-1 min-h-0 flex flex-col p-3 space-y-3 overflow-y-auto velum-thin-scroll">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h4 className="text-[12px] font-semibold text-[var(--velum-ink)]">Architecture Drift Detector</h4>
              <p className="text-[10.5px] text-[var(--velum-ink-muted)]">
                Compare diagram topology against JSON snapshots or Terraform <code className="font-mono">.tf</code> HCL.
              </p>
            </div>
            {driftResult && (
              <div className="px-2.5 py-1 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-right shrink-0">
                <div className="text-[9.5px] uppercase tracking-wider text-[var(--velum-ink-muted)]">Sync Score</div>
                <div
                  className={`text-[15px] font-bold font-mono-tabular ${
                    driftResult.driftScore >= 80
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : driftResult.driftScore >= 50
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {driftResult.driftScore}%
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              data-testid="drift-load-tf-btn"
              onClick={() => setInfraDefinitionText(SAMPLE_TERRAFORM_DRIFT_HCL)}
              className="h-6 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-surface)] text-[10.5px] font-medium text-[var(--velum-ink)] cursor-pointer"
            >
              Load Sample .tf
            </button>
            {onHighlightDriftNodes && (
              <button
                type="button"
                data-testid="drift-detect-btn"
                onClick={() => {
                  if (!driftResult) return;
                  const ids = [
                    ...driftResult.driftedConfig.map((d) => d.id),
                    ...driftResult.removedFromInfra.map((r) => r.id),
                  ];
                  onHighlightDriftNodes(ids);
                  setImportStatus(
                    ids.length > 0
                      ? `Highlighted ${ids.length} drifted / stale node${ids.length === 1 ? '' : 's'} on the canvas.`
                      : 'All diagram nodes match deployed infra cleanly.'
                  );
                }}
                className="h-6 px-2.5 rounded-[6px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[10.5px] font-semibold cursor-pointer"
              >
                Highlight Drift on Map
              </button>
            )}
          </div>

          {parsedInfra.error && (
            <div
              data-testid="drift-parse-error"
              className="p-2 rounded-[6px] border border-rose-500/35 bg-rose-500/10 text-[11px] text-rose-700 dark:text-rose-300 font-mono"
            >
              {parsedInfra.error}
            </div>
          )}

          {driftResult && (
            <div className="grid grid-cols-4 gap-1.5">
              <div className="p-2 rounded-[6px] bg-emerald-500/10 border border-emerald-500/20 text-center">
                <div className="text-[14px] font-bold text-emerald-700 dark:text-emerald-300 font-mono-tabular">
                  {driftResult.aligned.length}
                </div>
                <div className="text-[9.5px] text-emerald-800 dark:text-emerald-200">Aligned</div>
              </div>
              <div className="p-2 rounded-[6px] bg-amber-500/10 border border-amber-500/20 text-center">
                <div className="text-[14px] font-bold text-amber-700 dark:text-amber-300 font-mono-tabular">
                  {driftResult.driftedConfig.length}
                </div>
                <div className="text-[9.5px] text-amber-800 dark:text-amber-200">Drifted</div>
              </div>
              <div className="p-2 rounded-[6px] bg-rose-500/10 border border-rose-500/20 text-center">
                <div className="text-[14px] font-bold text-rose-700 dark:text-rose-300 font-mono-tabular">
                  {driftResult.addedInInfra.length}
                </div>
                <div className="text-[9.5px] text-rose-800 dark:text-rose-200">Missing in Diagram</div>
              </div>
              <div className="p-2 rounded-[6px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] text-center">
                <div className="text-[14px] font-bold text-[var(--velum-ink-muted)] font-mono-tabular">
                  {driftResult.removedFromInfra.length}
                </div>
                <div className="text-[9.5px] text-[var(--velum-ink-muted)]">Stale in Diagram</div>
              </div>
            </div>
          )}

          {/* Detailed Drift Findings */}
          {driftResult && (driftResult.driftedConfig.length > 0 || driftResult.addedInInfra.length > 0) && (
            <div className="space-y-1.5">
              <span className="text-[11px] font-semibold text-[var(--velum-ink)]">Detected Discrepancies</span>
              <div className="space-y-1 max-h-40 overflow-y-auto velum-thin-scroll border border-[var(--velum-border)] rounded-[6px] p-2 bg-[var(--velum-bg)]/40 text-[11px]">
                {driftResult.driftedConfig.map((item, idx) => (
                  <div key={idx} className="p-1 rounded bg-amber-500/10 text-amber-800 dark:text-amber-200">
                    <span className="font-semibold">{item.name}</span>: Config drifted (
                    {item.changes.map((c) => `${c.key}: "${c.diagramValue}" → "${c.infraValue}"`).join(', ')})
                  </div>
                ))}
                {driftResult.addedInInfra.map((item, idx) => (
                  <div key={idx} className="p-1 rounded bg-rose-500/10 text-rose-800 dark:text-rose-200">
                    <span className="font-semibold">{item.name}</span>: Exists in infra but missing on diagram!
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-1">
            <span className="text-[11px] text-[var(--velum-ink-muted)]">
              Infra Definition (JSON or Terraform .tf HCL · {parsedInfra.format.toUpperCase()}):
            </span>
            <textarea
              data-testid="drift-input-textarea"
              value={infraDefinitionText}
              onChange={(e) => setInfraDefinitionText(e.target.value)}
              spellCheck={false}
              className="w-full h-32 p-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-bg)] font-mono text-[10.5px] resize-none text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
            />
          </div>
        </div>
      )}

      {/* TAB 6: CLOUD COST BOM */}
      {activeTab === 'cost' && (
        <div className="flex-1 min-h-0 flex flex-col p-3 space-y-3 overflow-y-auto velum-thin-scroll">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-[12px] font-semibold text-[var(--velum-ink)]">Cloud Cost BOM Estimator</h4>
              <p className="text-[10.5px] text-[var(--velum-ink-muted)]">
                Reference pricing calculated for all active cloud nodes on canvas.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const csvHeader = 'Resource,Cloud,Category,Tier,Count,Monthly Rate,Monthly Total,Annual Total\n';
                const csvRows = costEstimate.items
                  .map(
                    (i) =>
                      `"${i.name}","${i.cloud}","${i.category}","${i.tier}",${i.count},${i.unitMonthlyRate},${i.monthlyTotal},${i.annualTotal}`
                  )
                  .join('\n');
                handleDownload(csvHeader + csvRows, `${boardTitle || 'cloud'}-bom.csv`, 'text/csv');
              }}
              className="h-6 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-surface)] text-[10.5px] font-medium inline-flex items-center gap-1 cursor-pointer"
            >
              <IconDownload className="w-3 h-3" />
              <span>Export CSV</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="p-2.5 rounded-[6px] bg-[var(--velum-surface-muted)]/70 border border-[var(--velum-border)]">
              <div className="text-[10px] text-[var(--velum-ink-muted)] uppercase tracking-wide">Est. Monthly</div>
              <div className="text-[16px] font-bold text-[var(--velum-ink)] font-mono-tabular">
                ${costEstimate.totalMonthly.toFixed(2)}
              </div>
            </div>
            <div className="p-2.5 rounded-[6px] bg-[var(--velum-surface-muted)]/70 border border-[var(--velum-border)]">
              <div className="text-[10px] text-[var(--velum-ink-muted)] uppercase tracking-wide">Est. Annual</div>
              <div className="text-[16px] font-bold text-[var(--velum-ink)] font-mono-tabular">
                ${costEstimate.totalAnnual.toFixed(2)}
              </div>
            </div>
            <div className="p-2.5 rounded-[6px] bg-[var(--velum-surface-muted)]/70 border border-[var(--velum-border)]">
              <div className="text-[10px] text-[var(--velum-ink-muted)] uppercase tracking-wide">Billable Items</div>
              <div className="text-[16px] font-bold text-[var(--velum-ink)] font-mono-tabular">
                {costEstimate.items.length}
              </div>
            </div>
          </div>

          <div className="flex-1 min-h-0 border border-[var(--velum-border)] rounded-[6px] overflow-hidden flex flex-col bg-[var(--velum-bg)]/40">
            <div className="px-2.5 py-1.5 border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/50 grid grid-cols-12 text-[10px] font-semibold text-[var(--velum-ink-muted)] uppercase">
              <span className="col-span-5">Resource</span>
              <span className="col-span-3">Tier</span>
              <span className="col-span-2 text-right">Count</span>
              <span className="col-span-2 text-right">Mo. Total</span>
            </div>
            <div className="flex-1 overflow-y-auto velum-thin-scroll divide-y divide-[var(--velum-border)]/50 text-[11px]">
              {costEstimate.items.length === 0 ? (
                <div className="p-4 text-center text-[var(--velum-ink-muted)] text-[11px]">
                  Add cloud nodes (EC2, RDS, S3, Lambda, Cloud SQL) to calculate BOM.
                </div>
              ) : (
                costEstimate.items.map((item, idx) => (
                  <div key={idx} className="px-2.5 py-1.5 grid grid-cols-12 items-center hover:bg-[var(--velum-surface-muted)]/30">
                    <div className="col-span-5 truncate font-medium">
                      <span className="uppercase text-[9px] font-mono mr-1 text-[var(--velum-accent)]">
                        {item.cloud}
                      </span>
                      {item.name}
                    </div>
                    <div className="col-span-3 text-[10px] text-[var(--velum-ink-muted)] truncate">
                      {item.tier}
                    </div>
                    <div className="col-span-2 text-right font-mono-tabular text-[10.5px]">
                      {item.count}
                    </div>
                    <div className="col-span-2 text-right font-mono-tabular font-semibold">
                      ${item.monthlyTotal.toFixed(2)}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {onSyncSchemaToAtlas && (
            <button
              type="button"
              data-testid="bom-sync-atlas-btn"
              onClick={onSyncSchemaToAtlas}
              className="w-full h-8 px-3 rounded-[6px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition-colors"
            >
              <IconSpark className="w-3.5 h-3.5" />
              <span>Sync Topology &amp; Costs to Calque Atlas →</span>
            </button>
          )}
        </div>
      )}

      {/* TAB 8: COLUMN DATA DICTIONARY */}
      {activeTab === 'dict' && (
        <div className="flex-1 min-h-0 flex flex-col p-3 space-y-2.5 overflow-hidden">
          <div className="flex items-center justify-between gap-2 shrink-0">
            <div>
              <h4 className="text-[12px] font-semibold text-[var(--velum-ink)]">ERD Data Dictionary</h4>
              <p className="text-[10.5px] text-[var(--velum-ink-muted)]">
                Searchable column registry across all ERD tables on canvas.
              </p>
            </div>
          </div>

          <div className="relative shrink-0">
            <IconSearch className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              data-testid="dsl-dict-search"
              value={dictSearch}
              onChange={(e) => setDictSearch(e.target.value)}
              placeholder="Search column, table, type, or FK..."
              className="w-full h-7.5 pl-8 pr-2.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-bg)] text-[11.5px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
            />
          </div>

          <div className="flex-1 min-h-0 border border-[var(--velum-border)] rounded-[6px] overflow-hidden flex flex-col bg-[var(--velum-bg)]/40">
            <div className="px-2.5 py-1.5 border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/50 grid grid-cols-12 text-[10px] font-semibold text-[var(--velum-ink-muted)] uppercase shrink-0">
              <span className="col-span-4">Column</span>
              <span className="col-span-3">Table</span>
              <span className="col-span-3">Type</span>
              <span className="col-span-2 text-right">Keys</span>
            </div>
            <div className="flex-1 overflow-y-auto velum-thin-scroll divide-y divide-[var(--velum-border)]/50 text-[11px]">
              {filteredDictionaryRows.length === 0 ? (
                <div className="p-4 text-center text-[var(--velum-ink-muted)] text-[11px]">
                  {dictionaryRows.length === 0
                    ? 'Compile SQL / Prisma or add ERD tables to populate the Data Dictionary.'
                    : 'No matching columns.'}
                </div>
              ) : (
                filteredDictionaryRows.map((row, idx) => (
                  <button
                    key={`${row.tableId}-${row.columnName}-${idx}`}
                    type="button"
                    onClick={() => onFocusElement?.(row.tableId)}
                    className="w-full text-left px-2.5 py-1.5 grid grid-cols-12 items-center hover:bg-[var(--velum-surface-muted)]/40 cursor-pointer transition-colors"
                  >
                    <div className="col-span-4 min-w-0">
                      <div className="truncate font-mono font-medium text-[var(--velum-ink)]">
                        {row.columnName}
                      </div>
                      {row.referencesTarget && (
                        <div className="truncate font-mono text-[9.5px] text-[var(--velum-accent)]">
                          → {row.referencesTarget}
                        </div>
                      )}
                    </div>
                    <div className="col-span-3 truncate text-[var(--velum-ink-secondary)]">
                      {row.tableName}
                    </div>
                    <div className="col-span-3 truncate font-mono text-[10px] text-[var(--velum-ink-muted)]">
                      {row.dataType}
                    </div>
                    <div className="col-span-2 text-right font-mono text-[9.5px] font-semibold text-[var(--velum-accent)]">
                      {row.constraint}
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Status Bar */}
      {importStatus && (
        <div
          data-testid="architect-dsl-status"
          className="px-3 py-1.5 border-t border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 text-[11px] text-[var(--velum-ink-secondary)] shrink-0"
        >
          {importStatus}
        </div>
      )}
    </div>
  );
}
