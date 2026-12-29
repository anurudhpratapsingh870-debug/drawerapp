import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
const LazyCodeMirrorDslEditor = lazy(() =>
  import('./CodeMirrorDslEditor').then((m) => ({ default: m.CodeMirrorDslEditor }))
);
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
  analyzeDslDiagnostics,
  computeDslLineDiff,
  formatArchitectDsl,
  getDslHoverDoc,
  resolveElementIdAtDslLine,
} from '../../utils/architectDslLsp';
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
  IconChevronDown,
  IconCode,
  IconCopy,
  IconDatabase,
  IconDownload,
  IconFileText,
  IconLayers,
  IconPlay,
  IconRefresh,
  IconSearch,
  IconShield,
  IconSpark,
  IconUpload,
} from '../icons/VelumIcons';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/src/components/ui';

export type DslPanelTab = 'dsl' | 'sql' | 'prisma' | 'drizzle' | 'terraform' | 'drift' | 'cost' | 'dict';
type OpenMenu = 'format' | 'insert' | null;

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

const DIAGRAM_TYPE_SHORT: Record<ArchitectDiagramType, string> = {
  cloud: 'Cloud',
  erd: 'ERD',
  sequence: 'Sequence',
  flowchart: 'Flow',
};

interface FormatOption {
  id: DslPanelTab;
  label: string;
  description: string;
  group: 'schema' | 'inspect';
  icon: React.ComponentType<{ className?: string }>;
}

const FORMAT_OPTIONS: FormatOption[] = [
  {
    id: 'dsl',
    label: 'Calque DSL',
    description: 'Architecture, ERD, sequence & flow code',
    group: 'schema',
    icon: IconCode,
  },
  {
    id: 'sql',
    label: 'SQL DDL',
    description: 'Tables, migration diff & sample seed SQL',
    group: 'schema',
    icon: IconDatabase,
  },
  {
    id: 'prisma',
    label: 'Prisma Schema',
    description: 'Generate or compile schema.prisma',
    group: 'schema',
    icon: IconDatabase,
  },
  {
    id: 'drizzle',
    label: 'Drizzle / DBML',
    description: 'TypeScript ORM or DBML editor',
    group: 'schema',
    icon: IconCode,
  },
  {
    id: 'terraform',
    label: 'Terraform HCL',
    description: 'AWS main.tf infrastructure scaffold',
    group: 'schema',
    icon: IconFileText,
  },
  {
    id: 'drift',
    label: 'Drift Detector',
    description: 'Compare canvas against JSON or .tf state',
    group: 'inspect',
    icon: IconShield,
  },
  {
    id: 'cost',
    label: 'Cost BOM',
    description: 'Estimate monthly & annual cloud spend',
    group: 'inspect',
    icon: IconSpark,
  },
  {
    id: 'dict',
    label: 'Data Dictionary',
    description: 'Search every table column and foreign key',
    group: 'inspect',
    icon: IconSearch,
  },
];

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

const COLOR_MODE_OPTIONS: Array<{
  id: ArchitectDslColorMode;
  label: string;
  swatchClass: string;
}> = [
  { id: 'pastel', label: 'Pastel', swatchClass: 'bg-indigo-200 border border-indigo-300 dark:bg-indigo-400/35 dark:border-indigo-400/60' },
  { id: 'bold', label: 'Bold', swatchClass: 'bg-indigo-600 border border-indigo-700 dark:bg-indigo-500 dark:border-indigo-400' },
  { id: 'outline', label: 'Outline', swatchClass: 'bg-transparent border-2 border-slate-500 dark:border-slate-300' },
];

const STYLE_MODE_OPTIONS: Array<{
  id: ArchitectDslStyleMode;
  label: string;
  hint: string;
}> = [
  { id: 'shadow', label: 'Shadow', hint: 'Subtle depth' },
  { id: 'plain', label: 'Plain', hint: 'Flat & crisp' },
  { id: 'watercolor', label: 'Watercolor', hint: 'Soft sketch' },
];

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
  theme?: 'light' | 'dark';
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
  theme,
  onChangeDslCode,
  onCompileToCanvas,
  onResetLayoutOverrides,
  onHighlightDriftNodes,
  onFocusElement,
  onSyncSchemaToAtlas,
}: ArchitectDslPanelProps) {
  const panelRootRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);
  const wrapScrollRef = useRef<HTMLDivElement | null>(null);
  const lastAutoCompiledDslRef = useRef<string>(dslCode);

  const [activeTab, setActiveTab] = useState<DslPanelTab>('dsl');
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null);
  const [showTemplatesStyleDrawer, setShowTemplatesStyleDrawer] = useState(false);
  const [wrapLines, setWrapLines] = useState(true);
  const [showDslDiff, setShowDslDiff] = useState(false);
  const [useCodeMirror, setUseCodeMirror] = useState(true);
  const [isDarkDoc, setIsDarkDoc] = useState<boolean>(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  );

  useEffect(() => {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
    const root = document.documentElement;
    const sync = () => setIsDarkDoc(root.classList.contains('dark'));
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);
  const [showDiagnosticsTray, setShowDiagnosticsTray] = useState(false);
  const [baselineDslCode, setBaselineDslCode] = useState<string>(dslCode);
  const [cursorPos, setCursorPos] = useState<{ line: number; col: number }>({ line: 1, col: 0 });

  const [sqlCode, setSqlCode] = useState('');
  const [schemaDialect, setSchemaDialect] = useState<'postgresql' | 'mysql' | 'sqlite'>('postgresql');
  const [prismaCode, setPrismaCode] = useState('');
  const [dbmlCode, setDbmlCode] = useState('');
  const [drizzleOutputFormat, setDrizzleOutputFormat] = useState<'drizzle' | 'dbml'>('drizzle');
  const [dictSearch, setDictSearch] = useState('');
  const [sqlViewMode, setSqlViewMode] = useState<'ddl' | 'diff' | 'seed'>('ddl');
  const [baselineSchemaDoc, setBaselineSchemaDoc] = useState<SchemaDocument | null>(null);

  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [statusTone, setStatusTone] = useState<'info' | 'success' | 'error'>('info');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isAnalyzingImage, setIsAnalyzingImage] = useState(false);
  const [autoSync, setAutoSync] = useState(true);

  const setNotice = (message: string | null, tone: 'info' | 'success' | 'error' = 'info') => {
    setImportStatus(message);
    setStatusTone(tone);
  };

  // Close open popovers on outside click or Escape
  useEffect(() => {
    if (!openMenu) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (!panelRootRef.current) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-dsl-menu-root="true"]')) return;
      setOpenMenu(null);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpenMenu(null);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenu]);

  // Parse Calque DSL + LSP diagnostics/hover/diff
  const parsed = useMemo(() => parseArchitectDsl(dslCode), [dslCode]);
  const dslDiagnostics = useMemo(() => analyzeDslDiagnostics(dslCode, parsed), [dslCode, parsed]);
  const diagErrorCount = useMemo(
    () => dslDiagnostics.filter((d) => d.severity === 'error').length,
    [dslDiagnostics]
  );
  const diagWarnCount = useMemo(
    () => dslDiagnostics.filter((d) => d.severity === 'warning').length,
    [dslDiagnostics]
  );
  const errorLineSet = useMemo(() => {
    const s = new Set(parsed.errors.map((e) => e.line));
    for (const d of dslDiagnostics) {
      if (d.severity === 'error') s.add(d.line);
    }
    return s;
  }, [parsed.errors, dslDiagnostics]);
  const warnLineSet = useMemo(() => {
    const s = new Set<number>();
    for (const d of dslDiagnostics) {
      if (d.severity === 'warning' && !errorLineSet.has(d.line)) s.add(d.line);
    }
    return s;
  }, [dslDiagnostics, errorLineSet]);
  const dslDiff = useMemo(
    () => (showDslDiff ? computeDslLineDiff(baselineDslCode, dslCode) : null),
    [showDslDiff, baselineDslCode, dslCode]
  );
  const overrideCount = Object.keys(manualOverrides).length;
  const dslLines = useMemo(() => dslCode.split(/\r?\n/), [dslCode]);
  const lineCount = Math.max(12, dslLines.length);
  const activeCursorLineText = dslLines[Math.max(0, cursorPos.line - 1)] ?? '';
  const activeHoverDoc = useMemo(
    () => getDslHoverDoc(activeCursorLineText, cursorPos.col, parsed),
    [activeCursorLineText, cursorPos.col, parsed]
  );
  const activeCursorElementId = useMemo(
    () => resolveElementIdAtDslLine(activeCursorLineText, liveElements),
    [activeCursorLineText, liveElements]
  );

  const updateCursorFromTextarea = (ta: HTMLTextAreaElement) => {
    const pos = ta.selectionStart ?? 0;
    const before = ta.value.slice(0, pos);
    const parts = before.split('\n');
    setCursorPos({ line: parts.length, col: parts[parts.length - 1]?.length ?? 0 });
  };

  const handleFormatDsl = () => {
    const formatted = formatArchitectDsl(dslCode);
    if (formatted !== dslCode) {
      onChangeDslCode(formatted);
      setNotice('Formatted DSL indentation and spacing.', 'success');
    } else {
      setNotice('DSL is already cleanly formatted.', 'info');
    }
  };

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
    const idx = Math.max(0, Math.min(dslLines.length - 1, lineNumber - 1));
    let startOffset = 0;
    for (let i = 0; i < idx; i++) {
      startOffset += dslLines[i].length + 1;
    }
    const endOffset = startOffset + (dslLines[idx]?.length || 0);
    if (wrapLines && wrapScrollRef.current) {
      const targetRow = wrapScrollRef.current.querySelector<HTMLElement>(`[data-dsl-line="${idx + 1}"]`);
      targetRow?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    } else {
      const scrollTarget = Math.max(0, (idx - 2) * 19.8);
      ta.scrollTop = scrollTarget;
      if (gutterRef.current) gutterRef.current.scrollTop = scrollTarget;
    }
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

  // Auto-seed SQL, Prisma & DBML code when switching tabs if empty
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
      setNotice('Add at least one node, entity, or message to compile onto the canvas.', 'error');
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
    setNotice(null);
  };

  const handleCompileSqlToCanvas = () => {
    try {
      const generatedDsl = convertSqlToEraserDsl(sqlCode, schemaDialect);
      onChangeDslCode(generatedDsl);
      compileSource(generatedDsl, true, `Compiled SQL DDL schema to ERD canvas`);
      setNotice(`Compiled ${schemaDialect.toUpperCase()} DDL to visual ERD.`, 'success');
    } catch (e: any) {
      setNotice(`SQL parse error: ${e.message || 'Check syntax'}`, 'error');
    }
  };

  const handleCompilePrismaToCanvas = () => {
    try {
      const generatedDsl = convertPrismaToEraserDsl(prismaCode);
      onChangeDslCode(generatedDsl);
      compileSource(generatedDsl, true, `Compiled Prisma schema to ERD canvas`);
      setNotice('Compiled Prisma schema to visual ERD.', 'success');
    } catch (e: any) {
      setNotice(`Prisma parse error: ${e.message || 'Check syntax'}`, 'error');
    }
  };

  const handleCompileDbmlToCanvas = () => {
    try {
      const generatedDsl = convertDbmlToEraserDsl(dbmlCode);
      onChangeDslCode(generatedDsl);
      compileSource(generatedDsl, true, `Compiled DBML schema to ERD canvas`);
      setNotice('Compiled DBML schema to visual ERD.', 'success');
    } catch (e: any) {
      setNotice(`DBML parse error: ${e.message || 'Check syntax'}`, 'error');
    }
  };

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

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

  const handleDirectiveToggle = (
    key: 'colorMode' | 'styleMode',
    val: ArchitectDslColorMode | ArchitectDslStyleMode
  ) => {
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

  // Cloud Cost BOM Estimate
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
    setNotice('Exported Architecture Bundle (.md).', 'success');
  };

  const handleSyncFromCanvas = () => {
    const serialized = serializeElementsToArchitectDsl(liveElements, boardTitle);
    onChangeDslCode(serialized);
    if (currentSchemaDoc.tables.length > 0) {
      setSqlCode(generateSqlDdl(currentSchemaDoc, schemaDialect));
      setPrismaCode(generatePrismaSchema(currentSchemaDoc, schemaDialect));
    }
    setNotice('Pulled latest canvas shapes into code.', 'success');
  };

  const handleInfraFileUpload = async (file: File) => {
    setNotice(null);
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
            setNotice(`Converted ${file.name} into editable DSL.`, 'success');
            return;
          }
        }
        const errPayload = (await resp.json().catch(() => ({}))) as { error?: string };
        setNotice(
          errPayload.error ||
            'Image conversion unavailable — import .tf, .yml, .sql, or .mmd for instant local parsing.',
          'error'
        );
      } catch {
        setNotice('Could not convert image automatically. Try .tf, .yml, .sql, or .mmd.', 'error');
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
        setNotice(`Imported SQL DDL from ${file.name} into ERD tables.`, 'success');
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
        setNotice(`Imported Mermaid diagram from ${file.name}.`, 'success');
        return;
      }
    }

    const res = importInfraFileToDsl(file.name, text);
    if (res.dslCode) {
      onChangeDslCode(res.dslCode);
      compileSource(res.dslCode, true, res.summary);
      setNotice(res.summary, 'success');
    } else {
      setNotice(
        `Unrecognized file (${file.name}). Supported: OpenAPI, .tf, Compose, K8s, .sql, .mmd, .dsl.`,
        'error'
      );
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

  const activeFormat = FORMAT_OPTIONS.find((f) => f.id === activeTab) || FORMAT_OPTIONS[0];
  const ActiveFormatIcon = activeFormat.icon;
  const schemaFormats = FORMAT_OPTIONS.filter((f) => f.group === 'schema');
  const inspectFormats = FORMAT_OPTIONS.filter((f) => f.group === 'inspect');

  const liveDiagramNodeCount = useMemo(
    () =>
      liveElements.filter(
        (e) =>
          !e.isDeleted &&
          !e.isHidden &&
          e.type !== 'arrow' &&
          e.type !== 'line' &&
          e.type !== 'text' &&
          e.type !== 'freedraw' &&
          e.shapeVariant !== 'vpc-boundary' &&
          e.shapeVariant !== 'figure-container' &&
          e.shapeVariant !== 'legend-card' &&
          e.shapeVariant !== 'status-badge' &&
          e.shapeVariant !== 'sla-pill'
      ).length,
    [liveElements]
  );

  const parsedDiagramNodeCount =
    parsed.diagramType === 'erd'
      ? parsed.erdEntities.length
      : parsed.diagramType === 'sequence'
      ? parsed.sequenceParticipants.length
      : parsed.nodes.length;

  const isCanvasOutOfSync =
    activeTab === 'dsl' &&
    parsed.errors.length === 0 &&
    parsedDiagramNodeCount > 0 &&
    liveDiagramNodeCount === 0;

  const headerStatText =
    activeTab === 'dsl'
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
      : '—';

  const neutralBtnClass =
    'inline-flex items-center justify-center gap-1.5 rounded-[7px] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--velum-border-strong)]';

  const renderHighlightedDslLine = (line: string): React.ReactNode => {
    const trimmed = line.trimStart();
    if (trimmed.startsWith('//')) {
      return <span className="text-[var(--velum-ink-muted)] italic">{line}</span>;
    }
    // Highlight directive keywords at start of line
    const dirMatch = line.match(/^(\s*)(title|direction|colorMode|styleMode|connectorStyle|type|legend)(\b.*)$/);
    if (dirMatch) {
      return (
        <>
          {dirMatch[1]}
          <span className="text-indigo-600 dark:text-indigo-400 font-medium">{dirMatch[2]}</span>
          <span className="text-emerald-700 dark:text-emerald-400">{dirMatch[3]}</span>
        </>
      );
    }
    // Inline tokenizing for strings, brackets, arrows, and group braces
    const parts = line.split(/("(?:[^"\\]|\\.)*"|\[[^\]]*\]|-->|<-->|<>|[>{}])/g);
    return parts.map((tok, i) => {
      if (!tok) return null;
      if (tok.startsWith('"') && tok.endsWith('"')) {
        return <span key={i} className="text-emerald-700 dark:text-emerald-400">{tok}</span>;
      }
      if (tok.startsWith('[') && tok.endsWith(']')) {
        return <span key={i} className="text-sky-700 dark:text-sky-300">{tok}</span>;
      }
      if (tok === '>' || tok === '-->' || tok === '<-->' || tok === '<>') {
        return <span key={i} className="text-rose-600 dark:text-rose-400 font-semibold">{tok}</span>;
      }
      if (tok === '{' || tok === '}') {
        return <span key={i} className="text-amber-700 dark:text-amber-300 font-semibold">{tok}</span>;
      }
      return <span key={i}>{tok}</span>;
    });
  };

  const activeStyleDot =
    COLOR_MODE_OPTIONS.find((c) => c.id === parsed.colorMode)?.swatchClass ||
    'bg-indigo-200 border border-indigo-300';

  return (
    <div
      ref={panelRootRef}
      data-testid="architect-dsl-panel"
      className="h-full flex flex-col bg-[var(--velum-surface)] text-[var(--velum-ink)]"
    >
      {/* Row 1: Unified Format Selector + Quiet Inline Summary */}
      <div className="px-2.5 h-10 border-b border-[var(--velum-border)] flex items-center justify-between gap-2 shrink-0 bg-[var(--velum-surface)]">
        <div className="relative min-w-0" data-dsl-menu-root="true">
          <button
            type="button"
            data-testid="schema-format-trigger"
            aria-haspopup="listbox"
            aria-expanded={openMenu === 'format'}
            onClick={() => setOpenMenu((m) => (m === 'format' ? null : 'format'))}
            className="h-7 px-2 rounded-[7px] hover:bg-[var(--velum-surface-muted)] text-[12px] font-semibold text-[var(--velum-ink)] inline-flex items-center gap-1.5 cursor-pointer transition-colors max-w-full focus-visible:outline-none"
          >
            <ActiveFormatIcon className="w-3.5 h-3.5 text-[var(--velum-accent)] shrink-0" />
            <span className="truncate">{activeFormat.label}</span>
            <IconChevronDown
              className={`w-3.5 h-3.5 text-[var(--velum-ink-muted)] shrink-0 transition-transform ${
                openMenu === 'format' ? 'rotate-180' : ''
              }`}
            />
          </button>

          {openMenu === 'format' && (
            <div
              role="listbox"
              aria-label="Select code or schema view"
              data-testid="schema-tab-strip"
              className="oc-floating-paper oc-popover-panel absolute left-0 top-full mt-1.5 w-[272px] !rounded-[12px] p-1.5 z-50"
            >
              <div className="px-2.5 py-1 text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                Diagram &amp; Schema
              </div>
              {schemaFormats.map((item) => {
                const ItemIcon = item.icon;
                const isSelected = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    data-testid={`schema-tab-${item.id}`}
                    onClick={() => {
                      setActiveTab(item.id);
                      setOpenMenu(null);
                    }}
                    className={`w-full flex items-start gap-2.5 px-2.5 py-2 rounded-[12px] text-left cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                        : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
                    }`}
                  >
                    <ItemIcon
                      className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                        isSelected ? 'text-[var(--velum-accent)]' : 'text-[var(--velum-ink-muted)]'
                      }`}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-[12px] font-semibold leading-tight flex items-center justify-between gap-2">
                        <span>{item.label}</span>
                        {isSelected && <IconCheck className="w-3.5 h-3.5 text-[var(--velum-accent)] shrink-0" />}
                      </div>
                      <div className="text-[12px] text-[var(--velum-ink-muted)] leading-snug mt-0.5">
                        {item.description}
                      </div>
                    </div>
                  </button>
                );
              })}

              <div className="my-1.5 border-t border-[var(--velum-border)]" />
              <div className="px-2.5 py-1 text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                Inspect &amp; Plan
              </div>
              {inspectFormats.map((item) => {
                const ItemIcon = item.icon;
                const isSelected = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    data-testid={`schema-tab-${item.id}`}
                    onClick={() => {
                      setActiveTab(item.id);
                      setOpenMenu(null);
                    }}
                    className={`w-full flex items-start gap-2.5 px-2.5 py-2 rounded-[12px] text-left cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                        : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
                    }`}
                  >
                    <ItemIcon
                      className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                        isSelected ? 'text-[var(--velum-accent)]' : 'text-[var(--velum-ink-muted)]'
                      }`}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-[12px] font-semibold leading-tight flex items-center justify-between gap-2">
                        <span>{item.label}</span>
                        {isSelected && <IconCheck className="w-3.5 h-3.5 text-[var(--velum-accent)] shrink-0" />}
                      </div>
                      <div className="text-[12px] text-[var(--velum-ink-muted)] leading-snug mt-0.5">
                        {item.description}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="font-mono-tabular text-[12px] text-[var(--velum-ink-muted)] whitespace-nowrap">
            {headerStatText}
          </span>
          {activeTab === 'dsl' && (
            <button
              type="button"
              data-testid="architect-dsl-autosync-toggle"
              aria-pressed={autoSync}
              title={autoSync ? 'Auto-compile changes to canvas is on' : 'Auto-compile paused — click Run Diagram to update canvas'}
              onClick={() => setAutoSync((v) => !v)}
              className={`h-6 px-2 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap transition-colors ${
                autoSync
                  ? 'text-emerald-700 dark:text-emerald-400 hover:bg-[var(--velum-surface-muted)]'
                  : 'text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  autoSync ? 'bg-emerald-500' : 'bg-[var(--velum-ink-muted)]/50'
                }`}
              />
              <span>Live</span>
            </button>
          )}
        </div>
      </div>

      {/* Honest Canvas-vs-Code Sync Notice */}
      {isCanvasOutOfSync && (
        <div
          data-testid="architect-dsl-sync-mismatch"
          className="px-3 py-1.5 border-b border-amber-200/80 dark:border-amber-800/45 bg-amber-50/80 dark:bg-amber-950/30 flex items-center justify-between gap-2 text-[12px] text-amber-900 dark:text-amber-200 shrink-0"
        >
          <span className="truncate">
            Canvas is empty · {parsedDiagramNodeCount} node{parsedDiagramNodeCount === 1 ? '' : 's'} ready in code
          </span>
          <button
            type="button"
            data-testid="architect-dsl-render-now-btn"
            onClick={() => compileSource(dslCode, true, 'Rendered DSL onto canvas')}
            className="h-6 px-2.5 rounded-[6px] bg-[var(--accent-blue)] hover:bg-[var(--accent-blue-hover)] text-white text-[12px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            Render
          </button>
        </div>
      )}

      {/* TAB 1: CALQUE DSL */}
      {activeTab === 'dsl' && (
        <div className="flex-1 min-h-0 flex flex-col">
          {/* Row 2: Slim quiet ghost toolbar */}
          <div className="relative px-2.5 py-1 border-b border-[var(--velum-border)] bg-[var(--velum-surface)] flex items-center justify-between gap-1 shrink-0">
            <div className="flex items-center gap-1.5 min-w-0">
              {/* Insert Snippets Popover */}
              <DropdownMenu
                open={openMenu === 'insert'}
                onOpenChange={(next) => setOpenMenu(next ? 'insert' : null)}
              >
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    data-testid="dsl-insert-trigger"
                    className={`${neutralBtnClass} h-7 px-2.5 gap-1 text-[12px] font-medium ${
                      openMenu === 'insert'
                        ? '!border-[var(--velum-accent)]/50 !bg-[var(--velum-accent-soft)] !text-[var(--velum-accent)]'
                        : ''
                    }`}
                  >
                    <span>Insert</span>
                    <IconChevronDown className="w-3 h-3 text-[var(--velum-ink-muted)] shrink-0" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="start"
                  aria-label="Insert DSL snippets"
                  className="schema-eraser-studio w-[212px] p-1.5"
                >
                  <DropdownMenuLabel className="px-2.5 py-1 text-[12px]">
                    Quick Snippets
                  </DropdownMenuLabel>
                  {QUICK_SNIPPETS[parsed.diagramType].map((item) => (
                    <DropdownMenuItem
                      key={item.label}
                      onSelect={() => {
                        handleInsertSnippet(item.snippet);
                        setOpenMenu(null);
                      }}
                      className="px-2.5 py-1.5 text-[12px] rounded-[8px]"
                    >
                      <span>{item.label}</span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>

              {/* Unified Templates & Styles Collapsible Drawer Toggle */}
              <button
                type="button"
                data-testid="dsl-templates-styles-toggle"
                aria-label="Templates & Styles"
                title="Templates & Styles"
                aria-expanded={showTemplatesStyleDrawer}
                aria-controls="dsl-templates-styles-drawer"
                onClick={() => {
                  setOpenMenu(null);
                  setShowTemplatesStyleDrawer((prev) => !prev);
                }}
                className={`${neutralBtnClass} h-7 px-2 gap-1 text-[12px] font-medium shrink-0 ${
                  showTemplatesStyleDrawer
                    ? '!border-[var(--velum-accent)]/50 !bg-[var(--velum-accent-soft)] !text-[var(--velum-accent)]'
                    : ''
                }`}
              >
                <span className={`w-2 h-2 rounded-full shrink-0 ${activeStyleDot}`} />
                <IconLayers className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] shrink-0" />
                <span className="whitespace-nowrap">Styles</span>
                <IconChevronDown
                  className={`w-3 h-3 text-[var(--velum-ink-muted)] shrink-0 transition-transform ${
                    showTemplatesStyleDrawer ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {/* Import Button */}
              <button
                type="button"
                data-testid="architect-file-import-btn"
                aria-label="Import file"
                onClick={() => fileInputRef.current?.click()}
                disabled={isAnalyzingImage}
                title="Import OpenAPI, Terraform, Compose, K8s, SQL, Mermaid, or image"
                className={`${neutralBtnClass} h-7 w-7 shrink-0 disabled:opacity-50`}
              >
                <IconUpload className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] shrink-0" />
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

            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                data-testid="dsl-format-btn"
                title="Format DSL indentation and spacing (Cmd/Ctrl+Shift+F)"
                onClick={handleFormatDsl}
                className="h-7 px-2 rounded-[6px] text-[12px] font-medium shrink-0 cursor-pointer whitespace-nowrap text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] transition-colors"
              >
                Format
              </button>

              <button
                type="button"
                data-testid="dsl-diff-toggle"
                aria-pressed={showDslDiff}
                title="Toggle line diff against last rendered baseline"
                onClick={() => setShowDslDiff((v) => !v)}
                className={`h-7 px-2 rounded-[6px] border text-[12px] font-medium shrink-0 cursor-pointer whitespace-nowrap transition-colors ${
                  showDslDiff
                    ? 'border-[var(--accent-blue)]/50 bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                    : 'border-transparent text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                }`}
              >
                Diff
              </button>

              <button
                type="button"
                data-testid="dsl-codemirror-toggle"
                aria-pressed={useCodeMirror}
                title="Switch to CodeMirror 6 editor with autocomplete and inline lint gutter"
                onClick={() => setUseCodeMirror((v) => !v)}
                className={`h-7 px-2 rounded-[6px] border text-[12px] font-medium shrink-0 cursor-pointer whitespace-nowrap transition-colors ${
                  useCodeMirror
                    ? 'border-[var(--velum-ink)] bg-[var(--velum-ink)] text-[var(--velum-surface)]'
                    : 'border-transparent text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                }`}
              >
                CM6
              </button>

              <button
                type="button"
                data-testid="dsl-wrap-toggle"
                aria-pressed={wrapLines}
                title={wrapLines ? 'Disable line wrapping' : 'Wrap long lines inside the editor'}
                onClick={() => setWrapLines((w) => !w)}
                className={`h-7 px-2 rounded-[6px] border text-[12px] font-medium shrink-0 cursor-pointer whitespace-nowrap transition-colors ${
                  wrapLines
                    ? 'border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-[var(--velum-ink)]'
                    : 'border-transparent text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                }`}
              >
                Wrap
              </button>
            </div>
          </div>

          {/* Inline Collapsible Templates & Styles Drawer (Zero Popover Clipping) */}
          {showTemplatesStyleDrawer && (
            <div
              id="dsl-templates-styles-drawer"
              data-testid="dsl-templates-styles-drawer"
              className="border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 px-3 py-2.5 space-y-3 max-h-[280px] overflow-y-auto velum-thin-scroll shrink-0"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                    Starter Blueprints
                  </span>
                  <button
                    type="button"
                    data-testid="dsl-load-openapi-btn"
                    onClick={() => {
                      const res = parseOpenApiToDsl(SAMPLE_OPENAPI_SPEC, 'velum-payments-openapi.yaml');
                      if (res.dslCode) {
                        onChangeDslCode(res.dslCode);
                        compileSource(res.dslCode, true, res.summary);
                        setNotice('Loaded sample OpenAPI 3.0 specification.', 'success');
                      }
                      setShowTemplatesStyleDrawer(false);
                    }}
                    className="text-[12px] font-semibold text-[var(--velum-accent)] hover:underline cursor-pointer"
                  >
                    Load OpenAPI 3.0
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {ARCHITECT_DSL_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      data-testid={`architect-dsl-preset-${preset.id}`}
                      onClick={() => {
                        onChangeDslCode(preset.code);
                        compileSource(preset.code, true, `Loaded ${preset.label} blueprint`);
                        setNotice(`Loaded "${preset.label}" template.`, 'success');
                        setShowTemplatesStyleDrawer(false);
                      }}
                      className="flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent)]/60 text-left cursor-pointer transition-colors"
                    >
                      <span className="text-[12px] font-medium text-[var(--velum-ink)] truncate">
                        {preset.label}
                      </span>
                      <span className="text-[12px] font-mono text-[var(--velum-ink-muted)] shrink-0">
                        {DIAGRAM_TYPE_SHORT[preset.diagramType]}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-[var(--velum-border)]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-medium text-[var(--velum-ink-muted)] shrink-0 w-18">
                    Theme
                  </span>
                  <div className="grid grid-cols-3 gap-1 flex-1">
                    {COLOR_MODE_OPTIONS.map((opt) => {
                      const isSelected = parsed.colorMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleDirectiveToggle('colorMode', opt.id)}
                          className={`h-7 px-2 rounded-[6px] border text-[12px] font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                            isSelected
                              ? 'border-[var(--accent-blue)]/50 bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-variant)] hover:bg-[var(--bg-subtle)]'
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${opt.swatchClass}`} />
                          <span className="whitespace-nowrap">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-medium text-[var(--velum-ink-muted)] shrink-0 w-18">
                    Surface
                  </span>
                  <div className="grid grid-cols-3 gap-1 flex-1">
                    {STYLE_MODE_OPTIONS.map((opt) => {
                      const isSelected = parsed.styleMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleDirectiveToggle('styleMode', opt.id)}
                          title={opt.hint}
                          className={`h-7 px-2 rounded-[6px] border text-[12px] font-medium flex items-center justify-center cursor-pointer transition-colors ${
                            isSelected
                              ? 'border-[var(--accent-blue)]/50 bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-variant)] hover:bg-[var(--bg-subtle)]'
                          }`}
                        >
                          <span className="whitespace-nowrap">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Code Editor or LCS Diff View */}
          {showDslDiff && dslDiff ? (
            <div
              data-testid="dsl-diff-view"
              className="flex-1 min-h-0 flex flex-col bg-[var(--velum-surface-muted)]/35 overflow-hidden"
            >
              <div className="px-3 py-1.5 border-b border-[var(--velum-border)] bg-[var(--velum-surface)] flex items-center justify-between gap-2 text-[12px] shrink-0">
                <div className="flex items-center gap-2 tabular-nums">
                  <span className="font-semibold text-[var(--velum-ink)]">DSL Diff vs Baseline</span>
                  <span className="text-emerald-700 dark:text-emerald-400 font-medium">+{dslDiff.added}</span>
                  <span className="text-rose-700 dark:text-rose-400 font-medium">-{dslDiff.removed}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="dsl-diff-set-baseline"
                    onClick={() => {
                      setBaselineDslCode(dslCode);
                      setNotice('Updated DSL diff baseline.', 'success');
                    }}
                    className="h-6 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] text-[12px] font-medium cursor-pointer"
                  >
                    Set Baseline
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowDslDiff(false)}
                    className="h-6 px-2 rounded-[6px] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-border)]/50 text-[var(--velum-ink)] text-[12px] font-medium cursor-pointer"
                  >
                    Back to Editor
                  </button>
                </div>
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto velum-thin-scroll py-2">
                {dslDiff.lines.map((line, idx) => (
                  <div
                    key={idx}
                    className={`grid grid-cols-[2.25rem_1.25rem_1fr] px-2 font-mono text-[12px] leading-[19px] ${
                      line.kind === 'added'
                        ? 'bg-emerald-500/12 text-emerald-900 dark:text-emerald-200'
                        : line.kind === 'removed'
                        ? 'bg-rose-500/12 text-rose-900 dark:text-rose-200 line-through decoration-rose-400/60'
                        : 'text-[var(--velum-ink-secondary)]'
                    }`}
                  >
                    <span className="text-right pr-2 text-[12px] tabular-nums text-[var(--velum-ink-muted)]/70 select-none">
                      {line.newLine ?? line.oldLine ?? ''}
                    </span>
                    <span className="text-center select-none font-semibold">
                      {line.kind === 'added' ? '+' : line.kind === 'removed' ? '−' : ' '}
                    </span>
                    <span className="whitespace-pre-wrap break-words pr-2">
                      {line.text || ' '}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : useCodeMirror ? (
            <div className="flex-1 min-h-0 p-2 bg-[var(--velum-surface)]">
              <Suspense
                fallback={
                  <div className="h-full min-h-[220px] rounded-[6px] bg-[var(--velum-surface-muted)] animate-pulse" />
                }
              >
                <LazyCodeMirrorDslEditor
                  value={dslCode}
                  onChange={onChangeDslCode}
                  onFormat={handleFormatDsl}
                  wrapLines={wrapLines}
                  onFocusLine={(_ln, lineText) => {
                    if (!onFocusElement) return;
                    const id = resolveElementIdAtDslLine(lineText, liveElements);
                    if (id) onFocusElement(id);
                  }}
                  theme={theme ?? (isDarkDoc ? 'dark' : 'light')}
                  knownNodeIds={parsed.nodes.map((n) => n.id)}
                  diagnostics={dslDiagnostics
                    .filter((d) => d.severity === 'error' || d.severity === 'warning')
                    .map((d) => ({
                      line: d.line || 1,
                      message: d.message,
                      severity: d.severity === 'error' ? 'error' : 'warning',
                    }))}
                />
              </Suspense>
            </div>
          ) : wrapLines ? (
            <div
              ref={wrapScrollRef}
              className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden bg-[var(--velum-surface-muted)]/35 velum-thin-scroll"
            >
              <div className="relative min-h-full">
                {/* Live syntax-highlighted mirror grid drives exact row heights & full-width error highlights */}
                <div aria-hidden="true" className="min-h-full py-3 pointer-events-none select-none">
                  {Array.from({ length: Math.max(lineCount, dslLines.length) }, (_, idx) => {
                    const ln = idx + 1;
                    const lineText = dslLines[idx] ?? '';
                    const hasError = errorLineSet.has(ln);
                    const hasWarn = warnLineSet.has(ln);
                    return (
                      <div
                        key={ln}
                        data-dsl-line={ln}
                        className={`grid grid-cols-[2.5rem_1fr] ${
                          hasError
                            ? 'bg-rose-500/12 dark:bg-rose-500/15'
                            : hasWarn
                            ? 'bg-amber-500/10 dark:bg-amber-500/12'
                            : ln === cursorPos.line
                            ? 'bg-[var(--accent-blue-soft)]/50'
                            : ''
                        }`}
                      >
                        <span
                          className={`pr-2.5 text-right tabular-nums text-[12px] leading-[19.8px] select-none border-r border-[var(--velum-border)] ${
                            hasError
                              ? 'text-rose-600 dark:text-rose-400 font-semibold'
                              : hasWarn
                              ? 'text-amber-600 dark:text-amber-400 font-semibold'
                              : 'text-[var(--velum-ink-muted)]/70'
                          }`}
                        >
                          {ln}
                        </span>
                        <span className="px-3 font-mono text-[12px] leading-[19.8px] whitespace-pre-wrap break-words text-[var(--velum-ink)]">
                          {lineText ? renderHighlightedDslLine(lineText) : ' '}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Live editable transparent textarea aligned directly over column 2 */}
                <textarea
                  ref={textareaRef}
                  data-testid="architect-dsl-textarea"
                  aria-label="Calque Architecture DSL Editor"
                  spellCheck={false}
                  value={dslCode}
                  onChange={(e) => {
                    onChangeDslCode(e.target.value);
                    updateCursorFromTextarea(e.currentTarget);
                  }}
                  onClick={(e) => {
                    updateCursorFromTextarea(e.currentTarget);
                    if ((e.metaKey || e.ctrlKey) && onFocusElement) {
                      const pos = e.currentTarget.selectionStart ?? 0;
                      const lnText = e.currentTarget.value.slice(0, pos).split('\n').length - 1;
                      const id = resolveElementIdAtDslLine(dslLines[lnText] ?? '', liveElements);
                      if (id) onFocusElement(id);
                    }
                  }}
                  onKeyUp={(e) => updateCursorFromTextarea(e.currentTarget)}
                  onKeyDown={(e) => {
                    if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'f') {
                      e.preventDefault();
                      handleFormatDsl();
                    } else if (e.key === 'Tab') {
                      e.preventDefault();
                      const ta = e.currentTarget;
                      const start = ta.selectionStart ?? 0;
                      const end = ta.selectionEnd ?? 0;
                      const nextVal = `${ta.value.slice(0, start)}  ${ta.value.slice(end)}`;
                      onChangeDslCode(nextVal);
                      window.requestAnimationFrame(() => {
                        ta.selectionStart = ta.selectionEnd = start + 2;
                      });
                    }
                  }}
                  placeholder={`// Write Calque Architecture DSL\nVPC [color: indigo] {\n  API [icon: gateway, subtitle: "Envoy"]\n  DB [icon: postgres, subtitle: "PostgreSQL 16"]\n}\nAPI > DB: SQL`}
                  className="absolute top-0 bottom-0 left-[2.5rem] w-[calc(100%-2.5rem)] h-full resize-none px-3 py-3 bg-transparent font-mono text-[12px] leading-[19.8px] text-transparent caret-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none whitespace-pre-wrap break-words overflow-hidden"
                />
              </div>
            </div>
          ) : (
            <div className="flex-1 min-h-0 flex bg-[var(--velum-surface-muted)]/35 overflow-hidden">
              <div
                ref={gutterRef}
                aria-hidden="true"
                className="w-10 py-3 pr-2.5 text-right font-mono-tabular text-[12px] leading-[19.8px] text-[var(--velum-ink-muted)] border-r border-[var(--velum-border)] select-none overflow-hidden shrink-0"
              >
                {Array.from({ length: lineCount }, (_, idx) => {
                  const ln = idx + 1;
                  const hasError = errorLineSet.has(ln);
                  return (
                    <div
                      key={idx}
                      className={
                        hasError
                          ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 font-semibold pr-0.5'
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
                onChange={(e) => {
                  onChangeDslCode(e.target.value);
                  updateCursorFromTextarea(e.currentTarget);
                }}
                onClick={(e) => updateCursorFromTextarea(e.currentTarget)}
                onKeyUp={(e) => updateCursorFromTextarea(e.currentTarget)}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'f') {
                    e.preventDefault();
                    handleFormatDsl();
                  }
                }}
                placeholder={`// Write Calque Architecture DSL\nVPC [color: indigo] {\n  API [icon: gateway, subtitle: "Envoy"]\n  DB [icon: postgres, subtitle: "PostgreSQL 16"]\n}\nAPI > DB: SQL`}
                className="flex-1 w-full resize-none px-3 py-3 bg-transparent font-mono text-[12px] leading-[19.8px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none velum-thin-scroll whitespace-pre"
              />
            </div>
          )}

          {/* Live LSP Hover Doc & Diagnostics Status Strip */}
          <div
            data-testid="dsl-lsp-hover-bar"
            className="px-2.5 py-1.5 border-t border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/50 flex items-center justify-between gap-2 text-[12px] shrink-0"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="tabular-nums text-[var(--velum-ink-muted)] shrink-0">
                Ln {cursorPos.line}, Col {cursorPos.col + 1}
              </span>
              {activeHoverDoc && (
                <span
                  className="min-w-0 truncate text-[var(--velum-ink-secondary)]"
                  title={activeHoverDoc.detail ? `${activeHoverDoc.summary} — ${activeHoverDoc.detail}` : activeHoverDoc.summary}
                >
                  <strong className="font-semibold text-[var(--velum-ink)]">{activeHoverDoc.symbol}</strong>{' '}
                  {activeHoverDoc.summary}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {activeCursorElementId && onFocusElement && (
                <button
                  type="button"
                  data-testid="dsl-jump-canvas-btn"
                  onClick={() => onFocusElement(activeCursorElementId)}
                  className="px-1.5 py-0.5 rounded-[6px] text-[12px] font-medium text-[var(--accent-blue)] hover:bg-[var(--accent-blue-soft)] cursor-pointer transition-colors whitespace-nowrap"
                >
                  Focus node
                </button>
              )}
              <button
                type="button"
                data-testid="dsl-diagnostics-toggle"
                aria-expanded={showDiagnosticsTray}
                onClick={() => setShowDiagnosticsTray((v) => !v)}
                className={`px-1.5 py-0.5 rounded-[6px] text-[12px] font-semibold tabular-nums cursor-pointer whitespace-nowrap transition-colors ${
                  diagErrorCount > 0
                    ? 'text-rose-700 dark:text-rose-300 bg-rose-500/12'
                    : diagWarnCount > 0
                    ? 'text-amber-700 dark:text-amber-300 bg-amber-500/12'
                    : 'text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10'
                }`}
              >
                {diagErrorCount > 0
                  ? `${diagErrorCount} err${diagWarnCount > 0 ? ` · ${diagWarnCount} warn` : ''}`
                  : diagWarnCount > 0
                  ? `${diagWarnCount} warn`
                  : 'Clean'}
              </button>
            </div>
          </div>

          {showDiagnosticsTray && dslDiagnostics.length > 0 && (
            <div
              data-testid="dsl-diagnostics-tray"
              className="max-h-36 overflow-y-auto velum-thin-scroll border-t border-[var(--velum-border)] bg-[var(--velum-surface)] divide-y divide-[var(--velum-border)] shrink-0"
            >
              {dslDiagnostics.map((d, i) => (
                <button
                  key={`${d.code}-${d.line}-${i}`}
                  type="button"
                  onClick={() => {
                    setShowDslDiff(false);
                    handleJumpToDslLine(d.line);
                  }}
                  className="w-full px-3 py-1.5 flex items-start justify-between gap-2 text-left hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-[12px] font-semibold uppercase tracking-wide shrink-0 ${
                          d.severity === 'error'
                            ? 'text-rose-600 dark:text-rose-400'
                            : d.severity === 'warning'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-[var(--velum-ink-muted)]'
                        }`}
                      >
                        {d.severity}
                      </span>
                      <span className="text-[12px] text-[var(--velum-ink)] truncate">
                        {d.message}
                      </span>
                    </div>
                    {d.suggestion && (
                      <div className="text-[12px] text-[var(--velum-ink-muted)] truncate mt-0.5">
                        {d.suggestion}
                      </div>
                    )}
                  </div>
                  <span className="text-[12px] tabular-nums text-[var(--velum-ink-muted)] shrink-0">
                    Ln {d.line}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Syntax Errors */}
          {parsed.errors.length > 0 && (
            <div
              data-testid="dsl-errors-banner"
              className="px-3 py-2 border-t border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-[12px] text-rose-800 dark:text-rose-200 space-y-1.5 shrink-0"
            >
              {parsed.errors.slice(0, 3).map((err, i) => (
                <div key={i} className="flex items-center justify-between gap-2">
                  <span className="truncate font-mono text-[12px]">
                    Line {err.line}: {err.message}
                  </span>
                  <button
                    type="button"
                    data-testid={`dsl-jump-line-${err.line}`}
                    onClick={() => handleJumpToDslLine(err.line)}
                    className="px-2.5 py-0.5 rounded-[6px] border border-rose-300 dark:border-rose-700 bg-[var(--velum-surface)] hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-200 text-[12px] font-semibold shrink-0 cursor-pointer transition-colors"
                  >
                    Line {err.line}
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Calm Manual Layout Override Notice */}
          {overrideCount > 0 && (
            <div
              data-testid="architect-dsl-override-notice"
              className="px-3 py-2 border-t border-amber-200/80 dark:border-amber-800/50 bg-amber-50/90 dark:bg-amber-950/35 flex items-center justify-between gap-2 text-[12px] text-amber-900 dark:text-amber-200 shrink-0"
            >
              <span className="min-w-0 truncate">
                <strong className="font-semibold tabular-nums">{overrideCount}</strong> manual position
                {overrideCount === 1 ? '' : 's'} kept
              </span>
              <button
                type="button"
                onClick={() => {
                  onResetLayoutOverrides();
                  compileSource(dslCode, true);
                }}
                className="h-6 px-2.5 rounded-[6px] border border-amber-300 dark:border-amber-700 bg-[var(--velum-surface)] hover:bg-amber-100 dark:hover:bg-amber-900/50 text-amber-800 dark:text-amber-200 text-[12px] font-medium cursor-pointer shrink-0 transition-colors"
              >
                Reset layout
              </button>
            </div>
          )}

          {/* Clean Quiet Eraser-Grade Footer */}
          <div className="px-2.5 py-2 border-t border-[var(--velum-border)] bg-[var(--velum-surface)] flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="architect-dsl-compile-btn"
              onClick={() => compileSource(dslCode, false)}
              className="flex-1 min-w-0 h-8 px-3 rounded-[7px] bg-[var(--accent-blue)] hover:bg-[var(--accent-blue-hover)] text-white text-[12px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              <IconPlay className="w-3 h-3 shrink-0" />
              <span className="truncate">Run Diagram</span>
            </button>
            <button
              type="button"
              data-testid="architect-dsl-sync-canvas-btn"
              title="Pull current canvas shapes into DSL code"
              onClick={handleSyncFromCanvas}
              className={`${neutralBtnClass} h-8 px-2.5 text-[12px] font-medium shrink-0 border border-[var(--velum-border)]`}
            >
              <IconRefresh className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] shrink-0" />
              <span>Sync</span>
            </button>
            <button
              type="button"
              data-testid="architect-dsl-bundle-export-btn"
              aria-label="Export Architecture Bundle"
              title="Export complete Architecture Bundle (.md)"
              onClick={handleExportBundle}
              className={`${neutralBtnClass} w-8 h-8 shrink-0 border border-[var(--velum-border)]`}
            >
              <IconDownload className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: SQL DDL */}
      {activeTab === 'sql' && (
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="px-3 py-2 border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/45 flex items-center justify-between gap-2 flex-wrap shrink-0">
            <div className="inline-flex items-center p-0.5 rounded-[7px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)]">
              {(['postgresql', 'mysql', 'sqlite'] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  data-testid={`schema-dialect-${d}`}
                  onClick={() => handleDialectChange(d)}
                  className={`h-6 px-2.5 rounded-[5px] text-[12px] font-medium cursor-pointer transition-colors ${
                    schemaDialect === d
                      ? 'bg-[var(--bg-surface)] text-[var(--accent-blue)] shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {d === 'postgresql' ? 'PG' : d === 'mysql' ? 'MySQL' : 'SQLite'}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                data-testid="sql-migration-diff-toggle"
                onClick={() => setSqlViewMode((m) => (m === 'diff' ? 'ddl' : 'diff'))}
                className={`h-6 px-2 rounded-[6px] border text-[12px] font-medium cursor-pointer transition-colors ${
                  sqlViewMode === 'diff'
                    ? 'border-[var(--accent-blue)]/40 bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-variant)] hover:bg-[var(--bg-subtle)]'
                }`}
              >
                Diff
              </button>
              <button
                type="button"
                data-testid="sql-seed-preview-toggle"
                onClick={() => setSqlViewMode((m) => (m === 'seed' ? 'ddl' : 'seed'))}
                className={`h-6 px-2 rounded-[6px] border text-[12px] font-medium cursor-pointer transition-colors ${
                  sqlViewMode === 'seed'
                    ? 'border-[var(--accent-blue)]/40 bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-variant)] hover:bg-[var(--bg-subtle)]'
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
                aria-label="Copy SQL"
                className={`${neutralBtnClass} h-6 px-2.5 text-[12px] font-medium`}
              >
                {copiedKey === 'sql' ? <IconCheck className="w-3 h-3 text-emerald-500" /> : <IconCopy className="w-3 h-3 text-[var(--velum-ink-muted)]" />}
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
                aria-label="Export SQL file"
                title="Download .sql file"
                className={`${neutralBtnClass} w-6 h-6`}
              >
                <IconDownload className="w-3 h-3 text-[var(--velum-ink-muted)]" />
              </button>
            </div>
          </div>

          {sqlViewMode === 'diff' ? (
            <div className="flex-1 min-h-0 flex flex-col">
              <div className="px-3 py-1.5 border-b border-[var(--velum-border)] bg-[var(--velum-surface)] flex items-center justify-between text-[12px] shrink-0">
                <span className="text-[var(--velum-ink-muted)] tabular-nums">
                  Migration diff ({baselineSchemaDoc?.tables.length || 0} → {currentSchemaDoc.tables.length} tables)
                </span>
                <button
                  type="button"
                  data-testid="sql-set-baseline-btn"
                  onClick={() => {
                    setBaselineSchemaDoc(currentSchemaDoc);
                    setNotice('Saved current schema as migration baseline.', 'success');
                  }}
                  className={`${neutralBtnClass} h-6 px-2.5 text-[12px] font-medium`}
                >
                  Set Baseline
                </button>
              </div>
              <pre
                data-testid="sql-migration-diff-preview"
                className="flex-1 w-full p-3 bg-[var(--velum-surface-muted)]/35 font-mono text-[12px] leading-[1.65] text-[var(--velum-ink)] overflow-y-auto velum-thin-scroll whitespace-pre-wrap break-words"
              >
                {migrationSql}
              </pre>
            </div>
          ) : sqlViewMode === 'seed' ? (
            <div className="flex-1 min-h-0 flex flex-col">
              <div className="px-3 py-1.5 border-b border-[var(--velum-border)] bg-[var(--velum-surface)] text-[12px] text-[var(--velum-ink-muted)] shrink-0">
                Sample INSERT seed preview (3 rows per table)
              </div>
              <pre
                data-testid="sql-seed-preview"
                className="flex-1 w-full p-3 bg-[var(--velum-surface-muted)]/35 font-mono text-[12px] leading-[1.65] text-[var(--velum-ink)] overflow-y-auto velum-thin-scroll whitespace-pre-wrap break-words"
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
              className="flex-1 w-full resize-none p-3 bg-[var(--velum-surface-muted)]/35 font-mono text-[12px] leading-[1.65] text-[var(--velum-ink)] focus:outline-none velum-thin-scroll whitespace-pre-wrap break-words"
            />
          )}

          <div className="px-3 py-2 border-t border-[var(--velum-border)] bg-[var(--velum-surface)] flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="compile-sql-btn"
              onClick={handleCompileSqlToCanvas}
              className="flex-1 h-8 px-3 rounded-[7px] bg-[var(--accent-blue)] hover:bg-[var(--accent-blue-hover)] text-white text-[12px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
            >
              <IconPlay className="w-3 h-3" />
              <span>Compile SQL to Canvas</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (currentSchemaDoc.tables.length > 0) {
                  setSqlCode(generateSqlDdl(currentSchemaDoc, schemaDialect));
                  setNotice('Re-generated SQL from canvas tables.', 'success');
                }
              }}
              className={`${neutralBtnClass} h-8 px-2.5 text-[12px] font-medium shrink-0 border border-[var(--velum-border)]`}
            >
              <IconRefresh className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" />
              <span>From Canvas</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 3: PRISMA */}
      {activeTab === 'prisma' && (
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="px-3 py-2 border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/45 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[12px] font-medium text-[var(--text-variant)]">schema.prisma</span>
              <div className="inline-flex items-center p-0.5 rounded-[7px] bg-[var(--bg-subtle)] border border-[var(--border-hairline)]">
                {(['postgresql', 'mysql', 'sqlite'] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => handleDialectChange(d)}
                    className={`h-5 px-2 rounded-[5px] text-[12px] font-medium cursor-pointer transition-colors ${
                      schemaDialect === d
                        ? 'bg-[var(--bg-surface)] text-[var(--accent-blue)] shadow-xs'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {d === 'postgresql' ? 'PG' : d === 'mysql' ? 'MySQL' : 'SQLite'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => handleCopy(prismaCode, 'prisma')}
                className={`${neutralBtnClass} h-6 px-2.5 text-[12px] font-medium`}
              >
                {copiedKey === 'prisma' ? <IconCheck className="w-3 h-3 text-emerald-500" /> : <IconCopy className="w-3 h-3 text-[var(--velum-ink-muted)]" />}
                <span>{copiedKey === 'prisma' ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleDownload(prismaCode, 'schema.prisma')}
                aria-label="Export schema.prisma"
                title="Download schema.prisma"
                className={`${neutralBtnClass} w-6 h-6`}
              >
                <IconDownload className="w-3 h-3 text-[var(--velum-ink-muted)]" />
              </button>
            </div>
          </div>

          <textarea
            data-testid="schema-prisma-textarea"
            aria-label="Prisma Schema Editor"
            spellCheck={false}
            value={prismaCode}
            onChange={(e) => setPrismaCode(e.target.value)}
            className="flex-1 w-full resize-none p-3 bg-[var(--velum-surface-muted)]/35 font-mono text-[12px] leading-[1.65] text-[var(--velum-ink)] focus:outline-none velum-thin-scroll whitespace-pre-wrap break-words"
          />

          <div className="px-3 py-2 border-t border-[var(--velum-border)] bg-[var(--velum-surface)] flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="compile-prisma-btn"
              onClick={handleCompilePrismaToCanvas}
              className="flex-1 h-8 px-3 rounded-[7px] bg-[var(--accent-blue)] hover:bg-[var(--accent-blue-hover)] text-white text-[12px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
            >
              <IconPlay className="w-3 h-3" />
              <span>Compile Prisma to Canvas</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (currentSchemaDoc.tables.length > 0) {
                  setPrismaCode(generatePrismaSchema(currentSchemaDoc, schemaDialect));
                  setNotice('Re-generated Prisma schema from canvas tables.', 'success');
                }
              }}
              className={`${neutralBtnClass} h-8 px-2.5 text-[12px] font-medium shrink-0 border border-[var(--velum-border)]`}
            >
              <IconRefresh className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" />
              <span>From Canvas</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 4: DRIZZLE / DBML */}
      {activeTab === 'drizzle' && (
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="px-3 py-2 border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/45 flex items-center justify-between gap-2 flex-wrap shrink-0">
            <div className="flex items-center gap-2">
              <div className="inline-flex items-center p-0.5 rounded-[7px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)]">
                {(['drizzle', 'dbml'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setDrizzleOutputFormat(fmt)}
                    className={`h-6 px-2.5 rounded-[5px] text-[12px] font-medium cursor-pointer transition-colors ${
                      drizzleOutputFormat === fmt
                        ? 'bg-[var(--bg-surface)] text-[var(--accent-blue)] shadow-xs'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {fmt === 'drizzle' ? 'Drizzle' : 'DBML'}
                  </button>
                ))}
              </div>

              {drizzleOutputFormat === 'drizzle' && (
                <div className="inline-flex items-center p-0.5 rounded-[7px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)]">
                  {(['postgresql', 'mysql', 'sqlite'] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => handleDialectChange(d)}
                      className={`h-5 px-2 rounded-[5px] text-[12px] font-medium cursor-pointer transition-colors ${
                        schemaDialect === d
                          ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-xs'
                          : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                      }`}
                    >
                      {d === 'postgresql' ? 'PG' : d === 'mysql' ? 'MySQL' : 'SQLite'}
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
                className={`${neutralBtnClass} h-6 px-2.5 text-[12px] font-medium`}
              >
                {copiedKey === 'drizzle' ? <IconCheck className="w-3 h-3 text-emerald-500" /> : <IconCopy className="w-3 h-3 text-[var(--velum-ink-muted)]" />}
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
                aria-label="Export schema file"
                className={`${neutralBtnClass} w-6 h-6`}
              >
                <IconDownload className="w-3 h-3 text-[var(--velum-ink-muted)]" />
              </button>
            </div>
          </div>

          {drizzleOutputFormat === 'drizzle' ? (
            <div className="flex-1 min-h-0 p-3 bg-[var(--velum-surface-muted)]/35 overflow-y-auto overflow-x-hidden velum-thin-scroll">
              <pre
                data-testid="schema-drizzle-preview"
                className="w-full max-w-full font-mono text-[12px] leading-[1.65] text-[var(--velum-ink)] whitespace-pre-wrap break-words"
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
                className="flex-1 w-full resize-none p-3 bg-[var(--velum-surface-muted)]/35 font-mono text-[12px] leading-[1.65] text-[var(--velum-ink)] focus:outline-none velum-thin-scroll whitespace-pre-wrap break-words"
              />
              <div className="px-3 py-2 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  data-testid="compile-dbml-btn"
                  onClick={handleCompileDbmlToCanvas}
                  className="flex-1 h-8 px-3 rounded-[7px] bg-[var(--accent-blue)] hover:bg-[var(--accent-blue-hover)] text-white text-[12px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
                >
                  <IconPlay className="w-3 h-3" />
                  <span>Compile DBML to Canvas</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (currentSchemaDoc.tables.length > 0) {
                      setDbmlCode(generateDbml(currentSchemaDoc));
                      setNotice('Re-generated DBML from canvas tables.', 'success');
                    }
                  }}
                  className={`${neutralBtnClass} h-8 px-2.5 text-[12px] font-medium shrink-0 border border-[var(--velum-border)]`}
                >
                  <IconRefresh className="w-3.5 h-3.5 text-[var(--velum-ink-muted)]" />
                  <span>From Canvas</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: TERRAFORM HCL */}
      {activeTab === 'terraform' && (
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="px-3 py-2 border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/45 flex items-center justify-between gap-2 shrink-0">
            <span className="font-mono text-[12px] font-medium text-[var(--velum-ink-secondary)]">
              main.tf
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleCopy(terraformCode, 'terraform')}
                className={`${neutralBtnClass} h-6 px-2.5 text-[12px] font-medium`}
              >
                {copiedKey === 'terraform' ? <IconCheck className="w-3 h-3 text-emerald-500" /> : <IconCopy className="w-3 h-3 text-[var(--velum-ink-muted)]" />}
                <span>{copiedKey === 'terraform' ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                data-testid="terraform-export-btn"
                onClick={() => handleDownload(terraformCode, 'main.tf')}
                className={`${neutralBtnClass} h-6 px-2.5 text-[12px] font-medium`}
              >
                <IconDownload className="w-3 h-3 text-[var(--velum-ink-muted)]" />
                <span>Export .tf</span>
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 p-3 bg-[var(--velum-surface-muted)]/35 overflow-y-auto overflow-x-hidden velum-thin-scroll">
            <pre
              data-testid="terraform-hcl-preview"
              className="w-full max-w-full font-mono text-[12px] leading-[1.65] text-[var(--velum-ink)] whitespace-pre-wrap break-words"
            >
              {terraformCode}
            </pre>
          </div>
        </div>
      )}

      {/* TAB 6: DRIFT DETECTOR */}
      {activeTab === 'drift' && (
        <div className="flex-1 min-h-0 flex flex-col p-3 space-y-3 overflow-y-auto velum-thin-scroll bg-[var(--velum-surface)]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h4 className="text-[13px] font-semibold text-[var(--velum-ink)]">
                Drift Detector
              </h4>
              <p className="text-[12px] text-[var(--velum-ink-muted)] leading-snug mt-0.5">
                Compare canvas nodes against JSON or Terraform <code className="font-mono">.tf</code> state.
              </p>
            </div>
            {driftResult && (
              <div className="text-right shrink-0">
                <div className="text-[12px] font-medium text-[var(--velum-ink-muted)]">
                  Match
                </div>
                <div
                  className={`text-[18px] font-bold font-mono-tabular leading-tight ${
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
              className={`${neutralBtnClass} h-8 px-3 text-[12px] font-medium`}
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
                  setNotice(
                    ids.length > 0
                      ? `Highlighted ${ids.length} drifted node${ids.length === 1 ? '' : 's'} on the canvas.`
                      : 'All diagram nodes match deployed infra.',
                    ids.length > 0 ? 'info' : 'success'
                  );
                }}
                className="h-8 px-3 rounded-[7px] bg-[var(--accent-blue)] hover:bg-[var(--accent-blue-hover)] text-white text-[12px] font-medium cursor-pointer whitespace-nowrap transition-colors"
              >
                Highlight on Canvas
              </button>
            )}
          </div>

          {parsedInfra.error && (
            <div
              data-testid="drift-parse-error"
              className="p-2.5 rounded-[12px] border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/35 text-[12px] text-rose-700 dark:text-rose-300 font-mono"
            >
              {parsedInfra.error}
            </div>
          )}

          {driftResult && (
            <div className="grid grid-cols-4 divide-x divide-[var(--velum-border)] border border-[var(--velum-border)] rounded-[8px] bg-[var(--velum-surface-muted)]/40 py-2">
              <div className="text-center px-1">
                <div className="text-[15px] font-bold text-emerald-600 dark:text-emerald-400 font-mono-tabular">
                  {driftResult.aligned.length}
                </div>
                <div className="text-[12px] text-[var(--velum-ink-muted)]">Aligned</div>
              </div>
              <div className="text-center px-1">
                <div className="text-[15px] font-bold text-amber-600 dark:text-amber-400 font-mono-tabular">
                  {driftResult.driftedConfig.length}
                </div>
                <div className="text-[12px] text-[var(--velum-ink-muted)]">Drifted</div>
              </div>
              <div className="text-center px-1">
                <div className="text-[15px] font-bold text-rose-600 dark:text-rose-400 font-mono-tabular">
                  {driftResult.addedInInfra.length}
                </div>
                <div className="text-[12px] text-[var(--velum-ink-muted)]">Missing</div>
              </div>
              <div className="text-center px-1">
                <div className="text-[15px] font-bold text-[var(--velum-ink-secondary)] font-mono-tabular">
                  {driftResult.removedFromInfra.length}
                </div>
                <div className="text-[12px] text-[var(--velum-ink-muted)]">Stale</div>
              </div>
            </div>
          )}

          {driftResult && (driftResult.driftedConfig.length > 0 || driftResult.addedInInfra.length > 0) && (
            <div className="space-y-1.5">
              <span className="text-[12px] font-semibold text-[var(--velum-ink-secondary)]">
                Discrepancies
              </span>
              <div className="space-y-1 max-h-40 overflow-y-auto velum-thin-scroll border border-[var(--velum-border)] rounded-[8px] p-1.5 bg-[var(--velum-surface-muted)]/30 text-[12px]">
                {driftResult.driftedConfig.map((item, idx) => (
                  <div key={idx} className="px-2 py-1.5 rounded-[6px] bg-amber-50 dark:bg-amber-950/35 text-amber-900 dark:text-amber-200">
                    <span className="font-semibold">{item.name}</span>:{' '}
                    {item.changes.map((c) => `${c.key}: "${c.diagramValue}" → "${c.infraValue}"`).join(', ')}
                  </div>
                ))}
                {driftResult.addedInInfra.map((item, idx) => (
                  <div key={idx} className="px-2 py-1.5 rounded-[6px] bg-rose-50 dark:bg-rose-950/35 text-rose-800 dark:text-rose-200">
                    <span className="font-semibold">{item.name}</span>: Present in infra, missing on canvas
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="drift-input-textarea"
              className="block text-[12px] font-medium text-[var(--velum-ink-muted)]"
            >
              Infra definition ({parsedInfra.format.toUpperCase()})
            </label>
            <textarea
              id="drift-input-textarea"
              data-testid="drift-input-textarea"
              value={infraDefinitionText}
              onChange={(e) => setInfraDefinitionText(e.target.value)}
              spellCheck={false}
              className="w-full h-36 p-2.5 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] font-mono text-[12px] leading-[1.6] resize-none text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-blue)]"
            />
          </div>
        </div>
      )}

      {/* TAB 7: CLOUD COST BOM */}
      {activeTab === 'cost' && (
        <div className="flex-1 min-h-0 flex flex-col p-3 space-y-3 overflow-y-auto velum-thin-scroll bg-[var(--velum-surface)]">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h4 className="text-[13px] font-semibold text-[var(--velum-ink)]">
                Cloud Cost BOM
              </h4>
              <p className="text-[12px] text-[var(--velum-ink-muted)] mt-0.5">
                Estimated spend for billable cloud nodes.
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
              className={`${neutralBtnClass} h-7 px-3 text-[12px] font-medium shrink-0`}
            >
              <IconDownload className="w-3 h-3 text-[var(--velum-ink-muted)]" />
              <span>CSV</span>
            </button>
          </div>

          <div className="grid grid-cols-3 divide-x divide-[var(--velum-border)] border border-[var(--velum-border)] rounded-[8px] bg-[var(--velum-surface-muted)]/40 py-2">
            <div className="px-2.5">
              <div className="text-[12px] font-medium text-[var(--velum-ink-muted)]">Monthly</div>
              <div className="text-[15px] font-bold text-[var(--velum-ink)] font-mono-tabular mt-0.5">
                ${costEstimate.totalMonthly.toFixed(0)}
              </div>
            </div>
            <div className="px-2.5">
              <div className="text-[12px] font-medium text-[var(--velum-ink-muted)]">Annual</div>
              <div className="text-[15px] font-bold text-[var(--velum-ink)] font-mono-tabular mt-0.5">
                ${costEstimate.totalAnnual.toFixed(0)}
              </div>
            </div>
            <div className="px-2.5">
              <div className="text-[12px] font-medium text-[var(--velum-ink-muted)]">Items</div>
              <div className="text-[15px] font-bold text-[var(--velum-ink)] font-mono-tabular mt-0.5">
                {costEstimate.items.length}
              </div>
            </div>
          </div>

          <div className="flex-1 min-h-0 border border-[var(--velum-border)] rounded-[8px] overflow-hidden flex flex-col bg-[var(--velum-surface-muted)]/20">
            <div className="px-2.5 py-2 border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/50 grid grid-cols-12 text-[12px] font-medium text-[var(--velum-ink-muted)]">
              <span className="col-span-6">Resource</span>
              <span className="col-span-2 text-right">Qty</span>
              <span className="col-span-4 text-right">Mo. total</span>
            </div>
            <div className="flex-1 overflow-y-auto velum-thin-scroll divide-y divide-[var(--velum-border)] text-[12px]">
              {costEstimate.items.length === 0 ? (
                <div className="p-4 text-center text-[var(--velum-ink-muted)] text-[12px]">
                  Add cloud nodes (EC2, RDS, S3, Lambda, Cloud SQL) to estimate cost.
                </div>
              ) : (
                costEstimate.items.map((item, idx) => (
                  <div
                    key={idx}
                    className="px-2.5 py-2 grid grid-cols-12 items-center hover:bg-[var(--velum-surface-muted)]/55 transition-colors"
                  >
                    <div className="col-span-6 min-w-0 pr-2">
                      <div className="truncate font-medium text-[var(--velum-ink)]">
                        {item.name}
                      </div>
                      <div className="truncate text-[12px] text-[var(--velum-ink-muted)]">
                        {item.cloud.toUpperCase()} · {item.tier}
                      </div>
                    </div>
                    <div className="col-span-2 text-right font-mono-tabular text-[var(--velum-ink-muted)]">
                      {item.count}
                    </div>
                    <div className="col-span-4 text-right font-mono-tabular font-semibold text-[var(--velum-ink)]">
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
              className="w-full h-8.5 px-3 rounded-[7px] bg-[var(--accent-blue)] hover:bg-[var(--accent-blue-hover)] text-white text-[12px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition-colors"
            >
              <IconSpark className="w-3.5 h-3.5" />
              <span>Sync Costs to Atlas</span>
            </button>
          )}
        </div>
      )}

      {/* TAB 8: COLUMN DATA DICTIONARY */}
      {activeTab === 'dict' && (
        <div className="flex-1 min-h-0 flex flex-col p-3 space-y-2.5 overflow-hidden bg-[var(--velum-surface)]">
          <div className="shrink-0">
            <h4 className="text-[13px] font-semibold text-[var(--velum-ink)]">
              Data Dictionary
            </h4>
            <p className="text-[12px] text-[var(--velum-ink-muted)] mt-0.5">
              Search columns and foreign keys across ERD tables.
            </p>
          </div>

          <div className="relative shrink-0">
            <IconSearch className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              data-testid="dsl-dict-search"
              aria-label="Search data dictionary"
              value={dictSearch}
              onChange={(e) => setDictSearch(e.target.value)}
              placeholder="Search column, table, type, or FK…"
              className="w-full h-8 pl-8 pr-3 rounded-[7px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-blue)] focus:bg-[var(--bg-surface)]"
            />
          </div>

          <div className="flex-1 min-h-0 border border-[var(--velum-border)] rounded-[8px] overflow-hidden flex flex-col bg-[var(--velum-surface-muted)]/20">
            <div className="px-2.5 py-2 border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/50 grid grid-cols-12 text-[12px] font-medium text-[var(--velum-ink-muted)] shrink-0">
              <span className="col-span-5">Column</span>
              <span className="col-span-4">Table</span>
              <span className="col-span-3 text-right">Type</span>
            </div>
            <div className="flex-1 overflow-y-auto velum-thin-scroll divide-y divide-[var(--velum-border)] text-[12px]">
              {filteredDictionaryRows.length === 0 ? (
                <div className="p-4 text-center text-[var(--velum-ink-muted)] text-[12px]">
                  {dictionaryRows.length === 0
                    ? 'Compile SQL / Prisma or add ERD tables to populate this list.'
                    : 'No matching columns.'}
                </div>
              ) : (
                filteredDictionaryRows.map((row, idx) => (
                  <button
                    key={`${row.tableId}-${row.columnName}-${idx}`}
                    type="button"
                    onClick={() => onFocusElement?.(row.tableId)}
                    className="w-full text-left px-2.5 py-2 grid grid-cols-12 items-center hover:bg-[var(--velum-surface-muted)]/55 cursor-pointer transition-colors"
                  >
                    <div className="col-span-5 min-w-0 pr-1.5">
                      <div className="truncate font-mono font-medium text-[var(--velum-ink)]">
                        {row.columnName}
                      </div>
                      {row.referencesTarget && (
                        <div className="truncate font-mono text-[12px] text-[var(--velum-accent)]">
                          → {row.referencesTarget}
                        </div>
                      )}
                    </div>
                    <div className="col-span-4 truncate text-[var(--velum-ink-secondary)] pr-1.5">
                      {row.tableName}
                    </div>
                    <div className="col-span-3 text-right min-w-0">
                      <div className="truncate font-mono text-[12px] text-[var(--velum-ink-muted)]">
                        {row.dataType}
                      </div>
                      {row.constraint && (
                        <div className="font-mono text-[12px] font-semibold text-[var(--velum-accent)]">
                          {row.constraint}
                        </div>
                      )}
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Calm Status Bar */}
      {importStatus && (
        <div
          data-testid="architect-dsl-status"
          className={`px-3 py-1.5 border-t text-[12px] flex items-center gap-1.5 shrink-0 ${
            statusTone === 'error'
              ? 'border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-200'
              : statusTone === 'success'
              ? 'border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/55 text-[var(--velum-ink-secondary)]'
              : 'border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/55 text-[var(--velum-ink-muted)]'
          }`}
        >
          {statusTone === 'success' && (
            <IconCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          )}
          <span className="truncate">{importStatus}</span>
        </div>
      )}
    </div>
  );
}
