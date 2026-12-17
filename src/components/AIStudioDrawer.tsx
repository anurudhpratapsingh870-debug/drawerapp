import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  ExcalidrawElement,
  SceneDocument,
  TargetCodeLanguage,
  DiagramLayoutDirection,
  RoughnessLevel,
  FillStyle,
  WorkspaceTierMode,
} from '../types/excalidraw';
import {
  parseMermaidToExcalidraw,
  generateLocalWireframeCode,
} from '../utils/excalidrawEngine';
import {
  WireframePreviewWidthMode,
  sanitizeOrFallbackWireframeHtmlPreview,
} from '../utils/wireframeCodeCompiler';
import {
  serializeElementsToMermaid,
  exportBoardToMarkdownRFC,
  syncMermaidPreservingPositions,
  validateMermaidSyntax,
} from '../utils/mermaidSync';
import {
  looksLikeSQLDDL,
  looksLikePrismaSchema,
  parseSQLDDLToElements,
  parsePrismaSchemaToElements,
  parseJSONToDiagramElements,
} from '../utils/structuredParsers';
import {
  importAnyDeveloperFile,
} from '../utils/interoperabilityImporters';
import {
  AIGenerateResponsePayload,
  AuditFinding,
  PhotoToCanvasPayload,
  WorkshopSynthesisPayload,
  applyAIGenerateResponse,
  applyWorkshopSynthesis,
  buildElementsFromPhotoAnalysis,
} from '../utils/aiCanvasBuilders';
import { authorizedFetch } from '../services/clientAuth';
import {
  IconSpark,
  IconCode,
  IconFlowGraph,
  IconClose,
  IconCopy,
  IconCheck,
  IconPlay,
  IconUpload,
  IconDownload,
  IconExpand,
  IconSidebarRight,
  VelumPencilLoader,
} from './icons/VelumIcons';
import { VelumButton } from './ui/VelumPrimitives';
import { VelumSelect } from './VelumSelect';

export type AIStudioTabId = 'rfc' | 'mermaid' | 'schema' | 'diagram' | 'wireframe' | 'import';
export type ScopedAISubMode = 'generate' | 'photo' | 'audit';

interface AIStudioDrawerProps {
  isOpen: boolean;
  embedded?: boolean;
  initialTab: AIStudioTabId;
  initialSubMode?: ScopedAISubMode;
  onClose: () => void;
  scene: SceneDocument;
  currentElements: ExcalidrawElement[];
  selectedElements?: ExcalidrawElement[];
  workspaceMode?: WorkspaceTierMode;
  folderContext?: string;
  folderName?: string;
  appTheme?: 'light' | 'dark';
  auditFindings?: AuditFinding[];
  onSetAuditFindings?: (findings: AuditFinding[]) => void;
  onInsertElements: (
    newElements: ExcalidrawElement[],
    replaceScene?: boolean,
    options?: { keepDrawerOpen?: boolean; zoomToFit?: boolean; summary?: string }
  ) => void;
  onStageGhostPreview?: (ghostElements: ExcalidrawElement[], summary: string) => void;
  splitWidth?: number;
  onChangeSplitWidth?: (width: number) => void;
  onSwitchToInspector?: () => void;
}

const SAMPLE_SAAS_BILLING_SQL = `CREATE TABLE organizations (
  id UUID PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  billing_email VARCHAR(255) NOT NULL UNIQUE
);

CREATE TABLE subscriptions (
  id UUID PRIMARY KEY,
  org_id UUID NOT NULL REFERENCES organizations(id),
  plan_tier VARCHAR(32) NOT NULL,
  status VARCHAR(24) NOT NULL
);

CREATE TABLE invoices (
  id UUID PRIMARY KEY,
  subscription_id UUID NOT NULL REFERENCES subscriptions(id),
  amount_cents INT NOT NULL,
  issued_at TIMESTAMP NOT NULL
);`;

const SAMPLE_ECOMMERCE_PRISMA = `model Customer {
  id        String   @id @default(cuid())
  email     String   @unique
  fullName  String
  orders    Order[]
}

model Product {
  id         String      @id @default(cuid())
  sku        String      @unique
  title      String
  priceCents Int
  items      OrderItem[]
}

model Order {
  id         String      @id @default(cuid())
  customerId String
  customer   Customer    @relation(fields: [customerId], references: [id])
  status     String
  items      OrderItem[]
}

model OrderItem {
  id        String  @id @default(cuid())
  orderId   String
  order     Order   @relation(fields: [orderId], references: [id])
  productId String
  product   Product @relation(fields: [productId], references: [id])
  quantity  Int
}`;

const SAMPLE_JSON = `{
  "title": "OrderCheckoutPayload",
  "orderId": "ord_9421",
  "currency": "USD",
  "customer": {
    "id": "usr_104",
    "email": "dev@example.com",
    "tier": "pro"
  },
  "payment": {
    "provider": "stripe",
    "status": "authorized",
    "retryCount": 0
  }
}`;

function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function AIStudioDrawer({
  isOpen,
  initialTab,
  initialSubMode = 'generate',
  onClose,
  scene,
  currentElements,
  selectedElements = [],
  workspaceMode = 'pro',
  folderContext = '',
  folderName = 'Workspace',
  appTheme = 'light',
  auditFindings = [],
  onSetAuditFindings,
  onInsertElements,
  onStageGhostPreview,
  splitWidth,
  onChangeSplitWidth,
  onSwitchToInspector,
  embedded = false,
}: AIStudioDrawerProps) {
  const [activeTab, setActiveTab] = useState<AIStudioTabId>(initialTab);
  const [scopedSubMode, setScopedSubMode] = useState<ScopedAISubMode>(initialSubMode);

  // Per-board persistent Markdown RFC Architecture Brief
  const rfcStorageKey = `velum_rfc_brief_${scene.id}`;
  const [rfcDraft, setRfcDraft] = useState<string>(() => {
    try {
      const saved = window.localStorage.getItem(`velum_rfc_brief_${scene.id}`);
      if (saved && saved.trim().length > 0) return saved;
    } catch {
      // ignore storage errors
    }
    return exportBoardToMarkdownRFC(scene, folderContext, { excludeStickiesAndTips: true });
  });
  const [rfcViewMode, setRfcViewMode] = useState<'edit' | 'preview'>('edit');

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(rfcStorageKey);
      if (saved && saved.trim().length > 0) {
        setRfcDraft(saved);
      } else {
        setRfcDraft(exportBoardToMarkdownRFC(scene, folderContext, { excludeStickiesAndTips: true }));
      }
    } catch {
      setRfcDraft(exportBoardToMarkdownRFC(scene, folderContext, { excludeStickiesAndTips: true }));
    }
  }, [rfcStorageKey]);

  const handleChangeRfcDraft = (nextVal: string) => {
    setRfcDraft(nextVal);
    try {
      window.localStorage.setItem(rfcStorageKey, nextVal);
    } catch {
      // ignore storage quota errors
    }
  };

  // Dock Right Split Drawer (resizable 260-540px) vs Center Modal
  const [layoutMode, setLayoutMode] = useState<'docked' | 'modal'>('docked');
  const [dockWidth, setDockWidth] = useState(() =>
    splitWidth ? Math.max(260, Math.min(540, splitWidth)) : 360
  );
  const resizingRef = useRef<{ startX: number; startW: number } | null>(null);

  useEffect(() => {
    if (typeof splitWidth === 'number') {
      setDockWidth(Math.max(260, Math.min(540, splitWidth)));
    }
  }, [splitWidth]);

  // 1. Scoped AI & Co-Architect state
  const [diagramPrompt, setDiagramPrompt] = useState(
    'Add a Redis cache between API Gateway and Core Microservice, and wrap backend services in a VPC boundary'
  );
  const [aiOpMode, setAiOpMode] = useState<'create' | 'edit'>(() =>
    currentElements.some((e) => !e.isDeleted) ? 'edit' : 'create'
  );
  const [diagramDirection, setDiagramDirection] = useState<DiagramLayoutDirection>('LR');
  const [diagramRoughness, setDiagramRoughness] = useState<RoughnessLevel>(
    workspaceMode === 'sketch' ? 2 : workspaceMode === 'workshop' ? 1 : 0
  );
  const [diagramColorScheme, setDiagramColorScheme] = useState<'pastel' | 'vibrant' | 'monochrome'>('pastel');
  const [diagramFillStyle, setDiagramFillStyle] = useState<FillStyle>('solid');
  const [useGhostPreview, setUseGhostPreview] = useState(false);
  const [showPayloadPreview, setShowPayloadPreview] = useState(false);
  const [isGeneratingDiagram, setIsGeneratingDiagram] = useState(false);
  const [diagramNotice, setDiagramNotice] = useState('');
  const [diagramError, setDiagramError] = useState('');

  // Photo -> Canvas state
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [photoMimeType, setPhotoMimeType] = useState<string>('image/png');
  const [photoCollapsed, setPhotoCollapsed] = useState(false);
  const [photoHint, setPhotoHint] = useState('');
  const [isExtractingPhoto, setIsExtractingPhoto] = useState(false);

  // Audit, Workshop Synthesize & RFC state
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisSummary, setAnalysisSummary] = useState('');
  const [generatedRfcMarkdown, setGeneratedRfcMarkdown] = useState('');

  // 2. Bidirectional Mermaid & Markdown RFC state
  const [mermaidSyntax, setMermaidSyntax] = useState('');
  const [excludeStickiesAndTips, setExcludeStickiesAndTips] = useState(true);
  const [preserveMermaidPositions, setPreserveMermaidPositions] = useState(true);
  const [liveAutoSync, setLiveAutoSync] = useState(false);
  const [showRfcPreview, setShowRfcPreview] = useState(false);
  const [copiedMermaidKey, setCopiedMermaidKey] = useState<string | null>(null);
  const mermaidAutoSyncTimerRef = useRef<number | null>(null);
  const suppressNextAutoSyncRef = useRef(false);

  // 3. Offline SQL / Prisma / JSON Parser state
  const [schemaInput, setSchemaInput] = useState(SAMPLE_SAAS_BILLING_SQL);
  const [schemaNotice, setSchemaNotice] = useState('');

  // 4. Wireframe-to-Code state (STRICTLY PRESERVED)
  const [targetLanguage, setTargetLanguage] = useState<TargetCodeLanguage>('react-tailwind');
  const [codeTheme, setCodeTheme] = useState<'light' | 'dark'>(appTheme);
  const [previewWidthMode, setPreviewWidthMode] = useState<WireframePreviewWidthMode>('desktop');
  const [generatedCode, setGeneratedCode] = useState<string>('');
  const [liveHtmlPreview, setLiveHtmlPreview] = useState<string>('');
  const [rawHtmlPreview, setRawHtmlPreview] = useState<string | null>(null);
  const wireframePreviewElementsRef = useRef<ExcalidrawElement[]>([]);
  const [isGeneratingCode, setIsGeneratingCode] = useState(false);
  const [codeNotice, setCodeNotice] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  // 5. Developer Import Tab state
  const [importText, setImportText] = useState('');
  const [importFilename, setImportFilename] = useState('pasted-diagram.mmd');
  const [importReplaceBoard, setImportReplaceBoard] = useState(false);
  const [importNotice, setImportNotice] = useState('');
  const [importError, setImportError] = useState('');
  const importFileInputRef = useRef<HTMLInputElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const currentElementsRef = useRef(currentElements);
  currentElementsRef.current = currentElements;

  // Resizable left edge handle for Docked Split Drawer
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!resizingRef.current) return;
      const delta = resizingRef.current.startX - e.clientX;
      const nextWidth = Math.max(260, Math.min(540, Math.round(resizingRef.current.startW + delta)));
      setDockWidth(nextWidth);
      onChangeSplitWidth?.(nextWidth);
    };
    const onUp = () => {
      resizingRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [onChangeSplitWidth]);

  useEffect(() => {
    if (embedded) return;
    const handleClose = () => onClose();
    window.addEventListener('velum-close-all-transient', handleClose);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('velum-close-all-transient', handleClose);
      window.removeEventListener('keydown', handleKey);
    };
  }, [embedded, onClose]);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setScopedSubMode(initialSubMode);
      suppressNextAutoSyncRef.current = true;
      const liveMermaid = serializeElementsToMermaid(
        selectedElements.length > 0 ? selectedElements : currentElements,
        { direction: diagramDirection, excludeStickiesAndTips }
      );
      setMermaidSyntax(liveMermaid);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialTab, initialSubMode, scene.id, scene.activePageId]);

  // Re-serialize cleanly whenever the "Exclude Sticky Notes & Helper Tips" toggle changes
  useEffect(() => {
    if (!isOpen) return;
    suppressNextAutoSyncRef.current = true;
    const live = serializeElementsToMermaid(
      selectedElements.length > 0 ? selectedElements : currentElementsRef.current,
      { direction: diagramDirection, excludeStickiesAndTips }
    );
    setMermaidSyntax(live);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [excludeStickiesAndTips]);

  const mermaidValidation = useMemo(() => validateMermaidSyntax(mermaidSyntax), [mermaidSyntax]);

  // Live 350ms debounced Mermaid auto-sync when enabled
  useEffect(() => {
    if (!isOpen || activeTab !== 'mermaid' || !liveAutoSync) return;
    if (suppressNextAutoSyncRef.current) {
      suppressNextAutoSyncRef.current = false;
      return;
    }
    if (!mermaidValidation.valid) return;

    if (mermaidAutoSyncTimerRef.current) {
      window.clearTimeout(mermaidAutoSyncTimerRef.current);
    }
    mermaidAutoSyncTimerRef.current = window.setTimeout(() => {
      const opts = {
        roughness: diagramRoughness,
        fillStyle: diagramFillStyle,
        colorScheme: diagramColorScheme,
        preserveExcludedNotes: excludeStickiesAndTips,
      };
      const compiled = syncMermaidPreservingPositions(
        mermaidSyntax,
        currentElementsRef.current,
        parseMermaidToExcalidraw,
        opts
      );
      if (compiled.length > 0) {
        onInsertElements(compiled, true, {
          keepDrawerOpen: true,
          summary: `Live synced ${compiled.length} objects`,
        });
        setDiagramNotice(`Live synced (${compiled.length} objects, positions preserved).`);
      }
    }, 350);

    return () => {
      if (mermaidAutoSyncTimerRef.current) {
        window.clearTimeout(mermaidAutoSyncTimerRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mermaidSyntax, liveAutoSync, activeTab, isOpen]);

  const scopedPayloadPreview = useMemo(() => {
    const scopeEls = selectedElements.length > 0 ? selectedElements : currentElements.slice(0, 24);
    const scopeSummary = scopeEls
      .filter((e) => !e.isDeleted)
      .map((e) => `${e.type}${e.text ? `("${e.text.replace(/\n/g, ' ').slice(0, 48)}")` : ''}`)
      .join(', ');
    return {
      mode:
        aiOpMode === 'edit'
          ? selectedElements.length > 0
            ? `Iterative edit on ${selectedElements.length} selected`
            : `Iterative edit on active board (${currentElements.length} items)`
          : 'Create new diagram',
      effectivePrompt: [
        diagramPrompt.trim(),
        scopeSummary ? `Board context: ${scopeSummary}` : '',
        folderContext.trim() ? `Project conventions (${folderName}): ${folderContext.trim()}` : '',
      ]
        .filter(Boolean)
        .join('\n\n'),
    };
  }, [diagramPrompt, selectedElements, currentElements, folderContext, folderName, aiOpMode]);

  const handleCompileWireframeToCode = useCallback(
    async (
      langOverride?: TargetCodeLanguage,
      themeOverride?: 'light' | 'dark',
      widthOverride?: WireframePreviewWidthMode
    ) => {
      const activeLang = langOverride || targetLanguage;
      const activeTheme = themeOverride || codeTheme;
      const activeWidth = widthOverride || previewWidthMode;
      const elementsSnapshot = selectedElements.length > 0 ? selectedElements : currentElementsRef.current;
      wireframePreviewElementsRef.current = elementsSnapshot;

      setIsGeneratingCode(true);
      setCodeNotice('');

      const localCode = generateLocalWireframeCode(elementsSnapshot, activeLang, activeTheme);
      const localHtml = generateLocalWireframeCode(elementsSnapshot, 'html-tailwind', activeTheme);
      const safeLocalHtml = sanitizeOrFallbackWireframeHtmlPreview(localHtml, elementsSnapshot, {
        theme: activeTheme,
        widthMode: activeWidth,
        title: scene.title || 'WireframePreview',
      });
      setGeneratedCode(localCode);
      setRawHtmlPreview(localHtml);
      setLiveHtmlPreview(safeLocalHtml);

      try {
        const elementsSummary = elementsSnapshot
          .filter((e) => !e.isDeleted)
          .slice(0, 25)
          .map((e) => ({
            type: e.type,
            text: e.text,
            x: Math.round(e.x),
            y: Math.round(e.y),
            width: Math.round(e.width),
            height: Math.round(e.height),
          }));

        if (elementsSummary.length === 0) {
          setCodeNotice(`Compiled starter ${activeLang} template offline.`);
          return;
        }

        const res = await authorizedFetch('/api/ai/wireframe-code', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            elementsSummary,
            parameters: { targetLanguage: activeLang, theme: activeTheme },
          }),
        });

        const data = await res.json();
        if (res.ok && data.sourceCode) {
          setGeneratedCode(data.sourceCode);
          const candidateHtml = typeof data.htmlPreview === 'string' ? data.htmlPreview : localHtml;
          setRawHtmlPreview(candidateHtml);
          setLiveHtmlPreview(
            sanitizeOrFallbackWireframeHtmlPreview(candidateHtml, elementsSnapshot, {
              theme: activeTheme,
              widthMode: activeWidth,
              title: scene.title || 'WireframePreview',
            })
          );
          setCodeNotice(`Compiled with Cloud AI (${data.languageLabel || activeLang}).`);
        } else {
          setCodeNotice(`Compiled offline via deterministic Calque ${activeLang} AST engine.`);
        }
      } catch {
        setCodeNotice(`Compiled offline via deterministic Calque ${activeLang} AST engine.`);
      } finally {
        setIsGeneratingCode(false);
      }
    },
    [targetLanguage, codeTheme, previewWidthMode, selectedElements, scene.title]
  );

  useEffect(() => {
    if (isOpen && activeTab === 'wireframe') {
      void handleCompileWireframeToCode(targetLanguage, codeTheme, previewWidthMode);
    }
  }, [isOpen, activeTab, targetLanguage, codeTheme, previewWidthMode, handleCompileWireframeToCode]);

  const sanitizedDrawerPreview = useMemo(
    () =>
      sanitizeOrFallbackWireframeHtmlPreview(
        rawHtmlPreview || liveHtmlPreview,
        wireframePreviewElementsRef.current.length > 0
          ? wireframePreviewElementsRef.current
          : selectedElements.length > 0
          ? selectedElements
          : currentElements,
        {
          theme: codeTheme,
          widthMode: previewWidthMode,
          title: scene.title || 'WireframePreview',
        }
      ),
    [rawHtmlPreview, liveHtmlPreview, selectedElements, currentElements, codeTheme, previewWidthMode, scene.title]
  );

  if (!isOpen) return null;

  const copyToClipboard = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const helper = document.createElement('textarea');
      helper.value = text;
      helper.style.position = 'fixed';
      helper.style.opacity = '0';
      document.body.appendChild(helper);
      helper.select();
      try {
        document.execCommand('copy');
      } catch {
        // ignore
      }
      document.body.removeChild(helper);
    }
    setCopiedMermaidKey(key);
    window.setTimeout(() => setCopiedMermaidKey(null), 2000);
  };

  const deliverCompiledElements = (
    compiled: ExcalidrawElement[],
    summary: string,
    replace = false,
    zoomToFit = false
  ) => {
    if (!replace && useGhostPreview && onStageGhostPreview) {
      onStageGhostPreview(compiled, summary);
      if (layoutMode === 'modal') onClose();
      return;
    }
    onInsertElements(compiled, replace, {
      keepDrawerOpen: layoutMode === 'docked',
      zoomToFit,
      summary,
    });
    setDiagramNotice(summary);
  };

  const extractGraphSummary = () => {
    const active = currentElementsRef.current.filter((e) => !e.isDeleted);
    const nodes = active
      .filter((e) => e.type !== 'arrow' && e.type !== 'line' && e.type !== 'freedraw')
      .map((e) => ({
        id: e.id,
        label: (e.text || e.frameName || e.name || e.type).split('\n')[0],
        subtitle: e.subtitle,
        kind: e.shapeVariant || e.type,
        type: e.type,
        iconKey: e.iconKey,
        x: Math.round(e.x),
        y: Math.round(e.y),
      }));
    const edges = active
      .filter((e) => (e.type === 'arrow' || e.type === 'line') && e.startBinding?.elementId && e.endBinding?.elementId)
      .map((e) => ({
        from: e.startBinding!.elementId,
        to: e.endBinding!.elementId,
        label: e.text || '',
      }));
    const stickies = active
      .filter((e) => e.type === 'sticky' && e.text?.trim())
      .map((e) => ({
        id: e.id,
        text: e.text!.trim(),
        color: e.backgroundColor,
      }));
    return { nodes, edges, stickies };
  };

  // === TAB 1A: Mode-Aware Generate & Iterative Edit ===
  const handleGenerateCoArchitect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!diagramPrompt.trim()) {
      setDiagramError('Describe the architecture or iterative edit to run.');
      return;
    }

    setIsGeneratingDiagram(true);
    setDiagramError('');
    setDiagramNotice('');

    try {
      const { nodes, edges } = extractGraphSummary();
      const res = await authorizedFetch('/api/ai/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: diagramPrompt.trim(),
          mode: aiOpMode,
          workspaceMode,
          direction: diagramDirection,
          existingNodes: nodes,
          existingEdges: edges,
          selectedIds: selectedElements.map((s) => s.id),
        }),
      });

      const data = (await res.json()) as AIGenerateResponsePayload & { error?: string };
      if (!res.ok) {
        setDiagramError(data.error || 'AI Co-Architect generation failed.');
        return;
      }

      const built = applyAIGenerateResponse(data, currentElementsRef.current, {
        workspaceMode,
        direction: diagramDirection,
        roughness: diagramRoughness,
        fillStyle: diagramFillStyle,
        theme: appTheme,
      });

      const isEdit = data.mode === 'edit' && currentElementsRef.current.length > 0;
      onInsertElements(built.elements, isEdit, {
        keepDrawerOpen: layoutMode === 'docked',
        zoomToFit: !isEdit,
        summary: data.summary || `Applied "${data.title}" (${built.addedIds.length} new items)`,
      });
      setDiagramNotice(data.summary || `Applied "${data.title}" cleanly.`);
    } catch (err) {
      setDiagramError(err instanceof Error ? err.message : 'Network error calling AI Co-Architect.');
    } finally {
      setIsGeneratingDiagram(false);
    }
  };

  // === TAB 1B: Photo / Whiteboard -> Canvas ===
  const handlePhotoFileSelected = (file: File) => {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setDiagramError('Upload a PNG, JPEG, or WebP whiteboard photo or screenshot.');
      return;
    }
    setDiagramError('');
    setPhotoMimeType(file.type);
    const reader = new FileReader();
    reader.onload = () => {
      setPhotoPreviewUrl(String(reader.result || ''));
      setPhotoCollapsed(false);
    };
    reader.readAsDataURL(file);
  };

  const handleRunPhotoToCanvas = async () => {
    if (!photoPreviewUrl) {
      setDiagramError('Upload or drop a whiteboard/diagram image first.');
      return;
    }
    setIsExtractingPhoto(true);
    setDiagramError('');
    setDiagramNotice('');

    try {
      const res = await authorizedFetch('/api/ai/photo-to-canvas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: photoPreviewUrl,
          mimeType: photoMimeType,
          promptHint: photoHint.trim(),
          workspaceMode,
        }),
      });
      const data = (await res.json()) as PhotoToCanvasPayload & { error?: string };
      if (!res.ok) {
        setDiagramError(data.error || 'Could not extract diagram from photo.');
        return;
      }
      const created = buildElementsFromPhotoAnalysis(
        data,
        { x: 140, y: 120 },
        appTheme,
        diagramRoughness
      );
      if (created.length === 0) {
        setDiagramError('No diagram shapes detected in the uploaded image.');
        return;
      }
      onInsertElements(created, false, {
        keepDrawerOpen: layoutMode === 'docked',
        zoomToFit: true,
        summary: data.summary || `Extracted ${created.length} editable nodes & connectors from photo`,
      });
      setDiagramNotice(data.summary || `Extracted ${created.length} editable shapes from photo.`);
    } catch (err) {
      setDiagramError(err instanceof Error ? err.message : 'Photo extraction failed.');
    } finally {
      setIsExtractingPhoto(false);
    }
  };

  // === TAB 1C: Audit, Workshop Synthesize & RFC ===
  const handleRunAnalyze = async (task: 'audit' | 'synthesize' | 'rfc') => {
    setIsAnalyzing(true);
    setDiagramError('');
    setAnalysisSummary('');

    try {
      const { nodes, edges, stickies } = extractGraphSummary();
      const res = await authorizedFetch('/api/ai/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          task,
          sceneTitle: scene.title,
          folderContext,
          nodes,
          edges,
          stickies,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setDiagramError(data.error || `AI ${task} failed.`);
        return;
      }

      if (task === 'audit') {
        const list = (data.findings || []) as AuditFinding[];
        onSetAuditFindings?.(list);
        setAnalysisSummary(data.summary || `Pinned ${list.length} architecture findings onto canvas nodes.`);
      } else if (task === 'synthesize') {
        const synth = data as WorkshopSynthesisPayload;
        const applied = applyWorkshopSynthesis(synth, currentElementsRef.current, appTheme);
        onInsertElements(applied.elements, true, {
          keepDrawerOpen: layoutMode === 'docked',
          zoomToFit: true,
          summary: synth.summary || 'Clustered stickies & created action checklist',
        });
        setAnalysisSummary(synth.summary || `Created ${synth.clusters?.length || 0} clusters + Action Checklist.`);
      } else {
        setGeneratedRfcMarkdown(data.markdownRfc || '');
        setAnalysisSummary(`Generated System RFC for "${data.title || scene.title}".`);
      }
    } catch (err) {
      setDiagramError(err instanceof Error ? err.message : 'Analysis request failed.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  // === TAB 2: Mermaid Actions ===
  const handlePullMermaidFromCanvas = () => {
    suppressNextAutoSyncRef.current = true;
    const live = serializeElementsToMermaid(
      selectedElements.length > 0 ? selectedElements : currentElements,
      { direction: diagramDirection, excludeStickiesAndTips }
    );
    setMermaidSyntax(live);
    setDiagramNotice(
      selectedElements.length > 0
        ? `Serialized ${selectedElements.length} selected objects to Mermaid.`
        : `Serialized active canvas to Mermaid (${diagramDirection}${excludeStickiesAndTips ? ', helper tips excluded' : ''}).`
    );
  };

  const handleCompileMermaidToCanvas = (replaceScene = false, preservePositionsOverride?: boolean) => {
    if (!mermaidValidation.valid) {
      setDiagramNotice('');
      setDiagramError(mermaidValidation.errors[0]?.message || 'Fix Mermaid syntax errors before syncing.');
      return;
    }
    setDiagramError('');
    const keepPos = preservePositionsOverride ?? preserveMermaidPositions;
    const opts = {
      roughness: diagramRoughness,
      fillStyle: diagramFillStyle,
      colorScheme: diagramColorScheme,
      preserveExcludedNotes: excludeStickiesAndTips,
    };
    const compiled = keepPos
      ? syncMermaidPreservingPositions(
          mermaidSyntax,
          currentElements,
          parseMermaidToExcalidraw,
          opts
        )
      : parseMermaidToExcalidraw(mermaidSyntax, opts);

    if (replaceScene || keepPos) {
      onInsertElements(compiled, true, {
        keepDrawerOpen: layoutMode === 'docked',
        summary: `Synced active board (${compiled.length} objects${keepPos ? ', positions preserved' : ''})`,
      });
      setDiagramNotice(
        `Synced active board (${compiled.length} objects${keepPos ? ', untouched positions preserved' : ''}).`
      );
    } else {
      deliverCompiledElements(compiled, `Compiled ${compiled.length} Mermaid objects.`, false, true);
    }
  };

  const currentBoardRfc = exportBoardToMarkdownRFC(scene, folderContext, {
    excludeStickiesAndTips,
  });

  // === TAB 3: SQL / Prisma / JSON ===
  const handleCompileStructuredSchema = () => {
    const raw = schemaInput.trim();
    if (!raw) {
      setSchemaNotice('Paste SQL CREATE TABLE statements, Prisma model definitions, or JSON first.');
      return;
    }
    const anchor = { x: 180, y: 140 };
    let generated: ExcalidrawElement[] = [];
    let label = '';

    if (looksLikePrismaSchema(raw)) {
      generated = parsePrismaSchemaToElements(raw, anchor, appTheme);
      label = `Generated Prisma ERD (${generated.length} models & 1:N / 1:1 relations) 100% offline.`;
    } else if (looksLikeSQLDDL(raw)) {
      generated = parseSQLDDLToElements(raw, anchor, appTheme);
      label = `Generated SQL ERD (${generated.length} table & FK elements) 100% offline.`;
    } else {
      generated = parseJSONToDiagramElements(raw, anchor, appTheme);
      label = `Generated JSON Entity Graph (${generated.length} nodes & edges) 100% offline.`;
    }

    if (generated.length === 0) {
      setSchemaNotice('Could not parse SQL DDL, Prisma schema, or valid JSON object.');
      return;
    }

    if (useGhostPreview && onStageGhostPreview) {
      onStageGhostPreview(generated, label);
      if (layoutMode === 'modal') onClose();
    } else {
      onInsertElements(generated, false, {
        keepDrawerOpen: layoutMode === 'docked',
        zoomToFit: true,
        summary: label,
      });
      setSchemaNotice(label);
    }
  };

  // === TAB 5: Developer File Import ===
  const runImportFromText = (name: string, text: string) => {
    setImportError('');
    setImportNotice('');
    try {
      const res = importAnyDeveloperFile(name, text, { x: 160, y: 140 }, appTheme);
      onInsertElements(res.elements, importReplaceBoard, {
        keepDrawerOpen: layoutMode === 'docked',
        zoomToFit: true,
        summary: res.summary,
      });
      setImportNotice(res.summary);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Failed to import file.');
    }
  };

  const handleImportFileChosen = (file: File) => {
    setImportFilename(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      setImportText(text);
      runImportFromText(file.name, text);
    };
    reader.readAsText(file);
  };

  const handleCopyCode = async () => {
    await copyToClipboard(generatedCode, 'wireframe-code');
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 2000);
  };

  const isDocked = embedded || layoutMode === 'docked';

  const panelContent = (
    <div
      data-testid="ai-studio-drawer"
      data-layout-mode={embedded ? 'embedded' : layoutMode}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      style={!embedded && isDocked ? { width: `min(100vw, ${dockWidth}px)` } : undefined}
      className={
        embedded
          ? 'relative h-full w-full bg-[var(--velum-surface)] text-[var(--velum-ink)] flex flex-col overflow-hidden pointer-events-auto'
          : isDocked
          ? 'relative h-full bg-[var(--velum-surface)] border-l border-[var(--velum-border)] text-[var(--velum-ink)] flex flex-col overflow-hidden shadow-lg pointer-events-auto'
          : 'velum-animate-in velum-glass-surface text-[var(--velum-ink)] rounded-[16px] max-w-4xl w-full max-h-[90dvh] flex flex-col overflow-hidden pointer-events-auto'
      }
    >
      {/* Left edge resize grip when standalone Docked Right */}
      {!embedded && isDocked && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize Studio Drawer"
          data-testid="studio-split-resize-handle"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            resizingRef.current = { startX: e.clientX, startW: dockWidth };
          }}
          className="hidden sm:block absolute left-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-[var(--velum-accent)]/40 transition-colors z-10"
        />
      )}

      {/* Standalone Architect Split Pane Switcher */}
      {!embedded && isDocked && onSwitchToInspector && (
        <div className="px-2.5 pt-2 pb-1.5 border-b border-[var(--velum-border)] flex items-center justify-between gap-1.5 bg-[var(--velum-surface-muted)]/40 shrink-0">
          <div className="flex-1 grid grid-cols-2 gap-0.5 p-0.5 rounded-[8px] bg-[var(--velum-segment-track)] border border-[var(--velum-border)]">
            <button
              type="button"
              data-testid="split-pane-tab-inspector"
              onClick={onSwitchToInspector}
              className="h-6.5 rounded-[6px] text-[11px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] transition-colors cursor-pointer"
            >
              Spec Inspector
            </button>
            <button
              type="button"
              data-testid="split-pane-tab-studio"
              className="h-6.5 rounded-[6px] text-[11px] font-semibold bg-[var(--velum-segment-active)] text-[var(--velum-accent)] shadow-xs cursor-pointer"
            >
              Docs &amp; Code
            </button>
          </div>
          <button
            type="button"
            data-testid="close-ai-studio-btn"
            onClick={onClose}
            aria-label="Close Studio"
            className="w-6.5 h-6.5 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] transition-colors shrink-0 cursor-pointer"
          >
            <IconClose size={13} />
          </button>
        </div>
      )}

      {/* Header (omitted when embedded inside ArchitectWorkbenchShell which renders its own flush header) */}
      {!embedded && (
        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-[var(--velum-border)] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-[8px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] flex items-center justify-center shrink-0">
              <VelumPencilLoader
                size={20}
                durationSec={isGeneratingDiagram || isGeneratingCode || isExtractingPhoto || isAnalyzing ? 1.8 : 3}
                label="Calque Drafting Synthesis"
              />
            </div>
            <div className="min-w-0">
              <h2 id="ai-studio-modal-title" className="text-[13px] font-semibold tracking-[-0.01em] truncate">
                Docs &amp; Code Studio
              </h2>
              <p className="text-[10.5px] text-[var(--velum-ink-muted)] truncate">
                RFC Brief · Mermaid · SQL/Prisma · Scoped AI
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              data-testid="toggle-studio-dock-btn"
              onClick={() => setLayoutMode((m) => (m === 'docked' ? 'modal' : 'docked'))}
              title={isDocked ? 'Expand to Center Modal' : 'Dock Right Split Pane'}
              className="h-7 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/70 hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer"
            >
              {isDocked ? <IconExpand size={12} /> : <IconSidebarRight size={12} />}
              <span>{isDocked ? 'Expand' : 'Dock'}</span>
            </button>

            {!(isDocked && onSwitchToInspector) && (
              <button
                type="button"
                data-testid="close-ai-studio-btn"
                onClick={onClose}
                aria-label="Close AI Studio"
                className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] transition-colors shrink-0 cursor-pointer"
              >
                <IconClose size={14} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Mode Tabs */}
      <div className="flex items-center justify-between gap-0.5 px-2 pt-1.5 border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/45 text-[10.5px] font-semibold overflow-x-auto no-scrollbar shrink-0">
        {([
          { id: 'rfc' as const, label: 'RFC Brief', icon: <IconCopy size={12} />, modes: ['pro'] },
          { id: 'mermaid' as const, label: 'Mermaid', icon: <IconFlowGraph size={12} />, modes: ['sketch', 'pro'] },
          { id: 'schema' as const, label: 'SQL/ERD', icon: <IconCode size={12} />, modes: ['pro'] },
          { id: 'diagram' as const, label: workspaceMode === 'workshop' ? 'Synthesis AI' : 'AI Assistant', icon: <IconSpark size={12} />, modes: ['sketch', 'workshop', 'pro'] },
          { id: 'wireframe' as const, label: 'UI Code', icon: <IconCode size={12} />, modes: ['sketch', 'pro'] },
          { id: 'import' as const, label: 'Import', icon: <IconUpload size={12} />, modes: ['sketch', 'workshop', 'pro'] },
        ] as const)
          .filter((tab) => (tab.modes as readonly string[]).includes(workspaceMode || 'pro'))
          .map((tab) => (
          <button
            key={tab.id}
            type="button"
            data-testid={`studio-tab-${tab.id}`}
            onClick={() => setActiveTab(tab.id)}
            className={`px-1.5 py-1.5 rounded-t-[6px] border-b-2 flex items-center justify-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeTab === tab.id
                ? 'border-[var(--velum-accent)] text-[var(--velum-accent)] bg-[var(--velum-surface)]'
                : 'border-transparent text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
            }`}
          >
            {!isDocked && tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Body */}
      <div className="p-3.5 overflow-y-auto velum-thin-scroll flex-1 space-y-3.5">
        {/* TAB 0: Persistent Markdown RFC Architecture Brief */}
        {activeTab === 'rfc' && (
          <div data-testid="architect-rfc-panel" className="h-full flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="inline-flex p-0.5 rounded-[8px] bg-[var(--velum-segment-track)] border border-[var(--velum-border)]">
                {(['edit', 'preview'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    data-testid={`rfc-mode-${mode}`}
                    onClick={() => setRfcViewMode(mode)}
                    className={`h-6 px-2.5 rounded-[6px] text-[11px] font-semibold capitalize cursor-pointer ${
                      rfcViewMode === mode
                        ? 'bg-[var(--velum-segment-active)] text-[var(--velum-accent)] shadow-xs'
                        : 'text-[var(--velum-ink-secondary)]'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  data-testid="rfc-sync-from-diagram-btn"
                  onClick={() => handleChangeRfcDraft(currentBoardRfc)}
                  className="h-6.5 px-2 rounded-[6px] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] hover:text-[var(--velum-accent)] text-[11px] font-medium text-[var(--velum-ink-secondary)] cursor-pointer transition-colors"
                >
                  Sync Diagram
                </button>
                <button
                  type="button"
                  onClick={() => void copyToClipboard(rfcDraft, 'rfc-doc')}
                  className="h-6.5 px-2 rounded-[6px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[11px] font-medium text-[var(--velum-ink-secondary)] cursor-pointer"
                >
                  {copiedMermaidKey === 'rfc-doc' ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadTextFile(
                      `${(scene.title || 'architecture-rfc').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`,
                      rfcDraft,
                      'text/markdown;charset=utf-8'
                    )
                  }
                  className="h-6.5 px-2 rounded-[6px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[11px] font-medium text-[var(--velum-ink-secondary)] cursor-pointer"
                >
                  .md
                </button>
              </div>
            </div>

            {rfcViewMode === 'edit' ? (
              <textarea
                data-testid="architect-rfc-textarea"
                value={rfcDraft}
                onChange={(e) => handleChangeRfcDraft(e.target.value)}
                spellCheck={false}
                placeholder="# Architecture RFC&#10;&#10;Document service boundaries, SLAs, data flow, and trade-offs..."
                className="w-full min-h-[380px] flex-1 p-3 rounded-[8px] bg-[var(--velum-surface-muted)]/60 border border-[var(--velum-border)] font-mono text-[11.5px] leading-relaxed text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)] resize-none"
              />
            ) : (
              <div
                data-testid="architect-rfc-preview"
                className="w-full min-h-[380px] flex-1 p-3.5 rounded-[8px] bg-[var(--velum-surface-muted)]/40 border border-[var(--velum-border)] text-[12px] leading-relaxed text-[var(--velum-ink)] space-y-2 overflow-y-auto"
              >
                {rfcDraft.split('\n').map((line, idx) => {
                  if (line.startsWith('### ')) {
                    return <h4 key={idx} className="text-[12.5px] font-bold mt-2 text-[var(--velum-ink)]">{line.slice(4)}</h4>;
                  }
                  if (line.startsWith('## ')) {
                    return <h3 key={idx} className="text-[13.5px] font-bold mt-3 pb-1 border-b border-[var(--velum-border)] text-[var(--velum-ink)]">{line.slice(3)}</h3>;
                  }
                  if (line.startsWith('# ')) {
                    return <h2 key={idx} className="text-[15px] font-bold text-[var(--velum-ink)]">{line.slice(2)}</h2>;
                  }
                  if (line.startsWith('- ') || line.startsWith('* ')) {
                    return <div key={idx} className="pl-3 text-[var(--velum-ink-secondary)]">• {line.slice(2)}</div>;
                  }
                  if (line.startsWith('```')) {
                    return null;
                  }
                  if (!line.trim()) return <div key={idx} className="h-1.5" />;
                  return <p key={idx} className="text-[var(--velum-ink-secondary)]">{line}</p>;
                })}
              </div>
            )}
            <div className="text-[10.5px] text-[var(--velum-ink-muted)] flex items-center justify-between">
              <span>Auto-saved locally per board</span>
              <span className="font-mono-tabular">{rfcDraft.split('\n').length} lines</span>
            </div>
          </div>
        )}

        {/* Responsive Parameter Strip */}
        {(activeTab === 'diagram' || activeTab === 'mermaid') && (
          <div
            className={`p-3 rounded-[8px] bg-[var(--velum-surface-muted)]/70 border border-[var(--velum-border)] grid gap-2.5 text-xs ${
              isDocked ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'
            }`}
          >
            <div>
              <div className="text-[10.5px] font-medium text-[var(--velum-ink-secondary)] mb-1">Layout flow</div>
              <VelumSelect
                compact
                ariaLabel="Diagram Layout Direction"
                value={diagramDirection}
                onChange={(v) => setDiagramDirection(v as DiagramLayoutDirection)}
                options={[
                  { value: 'LR', label: 'Left to right', meta: 'LR' },
                  { value: 'TD', label: 'Top down', meta: 'TD' },
                ]}
              />
            </div>

            <div>
              <div className="text-[10.5px] font-medium text-[var(--velum-ink-secondary)] mb-1">Stroke feel</div>
              <VelumSelect
                compact
                ariaLabel="Stroke Roughness Parameter"
                value={String(diagramRoughness)}
                onChange={(v) => setDiagramRoughness(Number(v) as RoughnessLevel)}
                options={[
                  { value: '0', label: 'Architectural', meta: '0' },
                  { value: '1', label: 'Balanced', meta: '1' },
                  { value: '2', label: 'Expressive', meta: '2' },
                ]}
              />
            </div>

            <div>
              <div className="text-[10.5px] font-medium text-[var(--velum-ink-secondary)] mb-1">Surface fill</div>
              <VelumSelect
                compact
                ariaLabel="Fill Style Parameter"
                value={diagramFillStyle}
                onChange={(v) => setDiagramFillStyle(v as FillStyle)}
                options={[
                  { value: 'solid', label: 'Solid surface' },
                  { value: 'gradient', label: 'Studio gradient' },
                  { value: 'hachure', label: 'Drafting hachure' },
                  { value: 'cross-hatch', label: 'Cross-hatch' },
                ]}
              />
            </div>

            <div>
              <div className="text-[10.5px] font-medium text-[var(--velum-ink-secondary)] mb-1">Color palette</div>
              <VelumSelect
                compact
                align="right"
                ariaLabel="Diagram Color Palette"
                value={diagramColorScheme}
                onChange={(v) => setDiagramColorScheme(v as 'pastel' | 'vibrant' | 'monochrome')}
                options={[
                  { value: 'pastel', label: 'Calque mineral' },
                  { value: 'vibrant', label: 'High contrast' },
                  { value: 'monochrome', label: 'Graphite mono' },
                ]}
              />
            </div>
          </div>
        )}

        {/* TAB 1: SCOPED AI CO-ARCHITECT (3 Segmented Sub-Modes) */}
        {activeTab === 'diagram' && (
          <div className="space-y-4">
            {/* Segmented Sub-Mode Switcher */}
            <div
              role="tablist"
              aria-label="Scoped AI Sub-Modes"
              className="grid grid-cols-3 p-1 rounded-[8px] bg-[var(--velum-segment-track)] border border-[var(--velum-border)] text-[11px] font-semibold"
            >
              {[
                { id: 'generate' as const, label: 'Generate / Edit' },
                { id: 'photo' as const, label: 'Photo → Canvas' },
                { id: 'audit' as const, label: 'Audit & Synthesize' },
              ].map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  role="tab"
                  aria-selected={scopedSubMode === sub.id}
                  data-testid={`ai-submode-${sub.id}`}
                  onClick={() => {
                    setScopedSubMode(sub.id);
                    setDiagramError('');
                  }}
                  className={`py-1.5 px-2 rounded-[8px] transition-all cursor-pointer truncate ${
                    scopedSubMode === sub.id
                      ? 'bg-[var(--velum-segment-active)] text-[var(--velum-accent)] shadow-xs'
                      : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                  }`}
                >
                  {sub.label}
                </button>
              ))}
            </div>

            {/* SUB-MODE 1A: Mode-Aware Generate & Iterative Edit */}
            {scopedSubMode === 'generate' && (
              <form onSubmit={handleGenerateCoArchitect} className="space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="inline-flex items-center p-0.5 rounded-[8px] bg-[var(--velum-segment-track)] border border-[var(--velum-border)]">
                    <button
                      type="button"
                      data-testid="ai-op-create"
                      onClick={() => setAiOpMode('create')}
                      className={`px-2 py-1 rounded-[6px] font-semibold cursor-pointer ${
                        aiOpMode === 'create'
                          ? 'bg-[var(--velum-segment-active)] text-[var(--velum-accent)] shadow-xs'
                          : 'text-[var(--velum-ink-muted)]'
                      }`}
                    >
                      Create New
                    </button>
                    <button
                      type="button"
                      data-testid="ai-op-edit"
                      onClick={() => setAiOpMode('edit')}
                      className={`px-2 py-1 rounded-[6px] font-semibold cursor-pointer ${
                        aiOpMode === 'edit'
                          ? 'bg-[var(--velum-segment-active)] text-[var(--velum-accent)] shadow-xs'
                          : 'text-[var(--velum-ink-muted)]'
                      }`}
                    >
                      Edit Active Board
                    </button>
                  </div>

                  <span className="px-2 py-0.5 rounded-[6px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] font-medium text-[var(--velum-ink-secondary)]">
                    Style:{' '}
                    <strong className="text-[var(--velum-ink)]">
                      {workspaceMode === 'sketch'
                        ? 'Minimal Sketch'
                        : workspaceMode === 'workshop'
                        ? 'Collab Workshop'
                        : 'Architecture Pro'}
                    </strong>
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--velum-ink-secondary)]">
                  <span>{scopedPayloadPreview.mode}</span>
                  <button
                    type="button"
                    onClick={() => setShowPayloadPreview((v) => !v)}
                    className="text-[var(--velum-accent)] font-semibold hover:underline cursor-pointer"
                  >
                    {showPayloadPreview ? 'Hide context' : 'Inspect context'}
                  </button>
                </div>

                {showPayloadPreview && (
                  <pre
                    data-testid="ai-payload-preview"
                    className="p-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[10.5px] font-mono-tabular text-[var(--velum-ink-secondary)] whitespace-pre-wrap max-h-28 overflow-y-auto"
                  >
                    {scopedPayloadPreview.effectivePrompt}
                  </pre>
                )}

                <div>
                  <label htmlFor="ai-diagram-prompt" className="block text-xs font-semibold mb-1.5">
                    {aiOpMode === 'edit'
                      ? 'Describe changes to apply without scrambling existing nodes'
                      : 'Describe the architecture, workshop board, or flow to synthesize'}
                  </label>
                  <textarea
                    id="ai-diagram-prompt"
                    rows={4}
                    value={diagramPrompt}
                    onChange={(e) => setDiagramPrompt(e.target.value)}
                    placeholder="e.g. Add a Redis cache between API Gateway and Postgres, and wrap backend services in a VPC boundary"
                    spellCheck={false}
                    className="w-full p-3 text-xs rounded-[8px] border border-[var(--velum-border-strong)] bg-[var(--velum-bg)] text-[var(--velum-ink)] focus:outline-none focus:ring-1 focus:ring-[var(--velum-accent)] focus:border-[var(--velum-accent)]"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {[
                    {
                      label: '+ Redis & VPC Boundary',
                      mode: 'edit' as const,
                      prompt: 'Add a Redis cache between API Gateway and Core Microservice, and wrap backend services in a VPC boundary',
                    },
                    {
                      label: 'Zero-Trust Event Mesh',
                      mode: 'create' as const,
                      prompt: 'Edge CDN -> Auth API Gateway -> Kafka Event Bus -> Billing Service + Postgres DB with Read Replica',
                    },
                    {
                      label: 'Sprint Retro Board',
                      mode: 'create' as const,
                      prompt: 'Sprint retrospective brainstorming stickies grouped into Wins, Friction, and Action Checklist',
                    },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setAiOpMode(preset.mode);
                        setDiagramPrompt(preset.prompt);
                      }}
                      className="px-2 py-1 rounded-[8px] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-accent-soft)] hover:text-[var(--velum-accent)] text-[var(--velum-ink-secondary)] transition-colors cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center justify-end">
                  <VelumButton type="submit" variant="primary" size="md" disabled={isGeneratingDiagram}>
                    {isGeneratingDiagram ? (
                      <VelumPencilLoader size={16} durationSec={1.6} label="Synthesizing" />
                    ) : (
                      <IconSpark size={14} />
                    )}
                    <span>
                      {isGeneratingDiagram
                        ? 'Co-Architect Thinking...'
                        : aiOpMode === 'edit'
                        ? 'Apply Edit to Board'
                        : 'Create Diagram'}
                    </span>
                  </VelumButton>
                </div>
              </form>
            )}

            {/* SUB-MODE 1B: Photo / Whiteboard / Screenshot -> Editable Velum Canvas */}
            {scopedSubMode === 'photo' && (
              <div data-testid="ai-photo-to-canvas-panel" className="space-y-3.5">
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handlePhotoFileSelected(f);
                    e.target.value = '';
                  }}
                />

                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const f = e.dataTransfer.files?.[0];
                    if (f) handlePhotoFileSelected(f);
                  }}
                  onClick={() => photoInputRef.current?.click()}
                  className="p-4 rounded-[16px] border border-dashed border-[var(--velum-border-strong)] bg-[var(--velum-surface-muted)]/50 hover:border-[var(--velum-accent)] text-center cursor-pointer transition-colors space-y-1.5"
                >
                  <div className="text-xs font-semibold text-[var(--velum-ink)]">
                    Drop whiteboard photo, notebook sketch, or screenshot
                  </div>
                  <p className="text-[11px] text-[var(--velum-ink-muted)]">
                    PNG, JPG, or WebP · Gemini Vision converts boxes &amp; arrows into editable Calque shapes
                  </p>
                </div>

                {photoPreviewUrl && (
                  <div className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/50 overflow-hidden">
                    <div className="flex items-center justify-between px-3 py-1.5 border-b border-[var(--velum-border)] text-[11px]">
                      <span className="font-semibold">Reference Image</span>
                      <button
                        type="button"
                        onClick={() => setPhotoCollapsed((c) => !c)}
                        className="text-[var(--velum-accent)] font-semibold cursor-pointer"
                      >
                        {photoCollapsed ? 'Show Thumbnail' : 'Collapse'}
                      </button>
                    </div>
                    {!photoCollapsed && (
                      <img
                        src={photoPreviewUrl}
                        alt="Uploaded whiteboard reference"
                        className="w-full max-h-44 object-contain bg-black/5 p-2"
                      />
                    )}
                  </div>
                )}

                <div>
                  <label htmlFor="photo-hint-input" className="block text-[11px] font-semibold mb-1">
                    Optional extraction hint
                  </label>
                  <input
                    id="photo-hint-input"
                    type="text"
                    value={photoHint}
                    onChange={(e) => setPhotoHint(e.target.value)}
                    placeholder="e.g. Treat handwritten yellow squares as sticky notes"
                    className="w-full px-3 py-2 text-xs rounded-[8px] border border-[var(--velum-border-strong)] bg-[var(--velum-bg)] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                  />
                </div>

                <div className="flex justify-end">
                  <VelumButton
                    variant="primary"
                    size="md"
                    data-testid="run-photo-to-canvas-btn"
                    disabled={isExtractingPhoto || !photoPreviewUrl}
                    onClick={() => void handleRunPhotoToCanvas()}
                  >
                    <IconSpark size={14} />
                    <span>{isExtractingPhoto ? 'Extracting Canvas...' : 'Convert Photo → Editable Canvas'}</span>
                  </VelumButton>
                </div>
              </div>
            )}

            {/* SUB-MODE 1C: Architecture Auditor, Workshop Synthesizer & RFC Writer */}
            {scopedSubMode === 'audit' && (
              <div data-testid="ai-audit-synthesize-panel" className="space-y-3.5">
                <div className="grid grid-cols-1 gap-2">
                  <button
                    type="button"
                    data-testid="run-architecture-audit-btn"
                    disabled={isAnalyzing}
                    onClick={() => void handleRunAnalyze('audit')}
                    className="p-3 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 hover:border-[var(--velum-accent)] text-left transition-colors cursor-pointer"
                  >
                    <div className="text-xs font-bold text-[var(--velum-ink)]">1. Architecture Auditor</div>
                    <p className="text-[11px] text-[var(--velum-ink-muted)] mt-0.5">
                      Detects SPOFs, missing caches, exposed DBs &amp; pins clickable fix badges onto canvas nodes.
                    </p>
                  </button>

                  <button
                    type="button"
                    data-testid="run-workshop-synthesize-btn"
                    disabled={isAnalyzing}
                    onClick={() => void handleRunAnalyze('synthesize')}
                    className="p-3 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 hover:border-[var(--velum-accent)] text-left transition-colors cursor-pointer"
                  >
                    <div className="text-xs font-bold text-[var(--velum-ink)]">2. Workshop Synthesizer</div>
                    <p className="text-[11px] text-[var(--velum-ink-muted)] mt-0.5">
                      Groups scattered stickies into titled affinity columns + spawns an Interactive Action Checklist.
                    </p>
                  </button>

                  <button
                    type="button"
                    data-testid="run-system-rfc-btn"
                    disabled={isAnalyzing}
                    onClick={() => void handleRunAnalyze('rfc')}
                    className="p-3 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 hover:border-[var(--velum-accent)] text-left transition-colors cursor-pointer"
                  >
                    <div className="text-xs font-bold text-[var(--velum-ink)]">3. 1-Click System RFC / README</div>
                    <p className="text-[11px] text-[var(--velum-ink-muted)] mt-0.5">
                      Drafts structured Overview, Inventory, Data Flows &amp; Risks Markdown documentation.
                    </p>
                  </button>
                </div>

                {auditFindings.filter((f) => !f.dismissed).length > 0 && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-semibold">
                      <span>Pinned Canvas Findings ({auditFindings.filter((f) => !f.dismissed).length})</span>
                      <button
                        type="button"
                        onClick={() => onSetAuditFindings?.([])}
                        className="text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
                      >
                        Clear badges
                      </button>
                    </div>
                    {auditFindings
                      .filter((f) => !f.dismissed)
                      .map((f) => (
                        <div
                          key={f.id}
                          className="p-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[11px] space-y-1"
                        >
                          <div className="flex items-center gap-1.5 font-bold">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9.5px] uppercase ${
                                f.severity === 'critical'
                                  ? 'bg-rose-500/15 text-rose-600'
                                  : f.severity === 'warning'
                                  ? 'bg-amber-500/15 text-amber-700'
                                  : 'bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[#000000] dark:text-[#ffffff]'
                              }`}
                            >
                              {f.severity}
                            </span>
                            <span>{f.title}</span>
                          </div>
                          <p className="text-[var(--velum-ink-secondary)]">{f.detail}</p>
                        </div>
                      ))}
                  </div>
                )}

                {generatedRfcMarkdown && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold">Generated Engineering RFC</span>
                      <div className="flex items-center gap-1.5">
                        <VelumButton
                          variant="secondary"
                          size="xs"
                          onClick={() => void copyToClipboard(generatedRfcMarkdown, 'ai-rfc')}
                        >
                          {copiedMermaidKey === 'ai-rfc' ? 'Copied' : 'Copy MD'}
                        </VelumButton>
                        <VelumButton
                          variant="secondary"
                          size="xs"
                          onClick={() =>
                            downloadTextFile(`${scene.title.toLowerCase().replace(/\s+/g, '-')}-rfc.md`, generatedRfcMarkdown, 'text/markdown')
                          }
                        >
                          Download .md
                        </VelumButton>
                      </div>
                    </div>
                    <pre className="p-3 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-canvas-bg)] dark:bg-[#0c0e12] text-[11px] font-mono-tabular whitespace-pre-wrap max-h-56 overflow-y-auto">
                      {generatedRfcMarkdown}
                    </pre>
                  </div>
                )}
              </div>
            )}

            {(diagramNotice || analysisSummary) && (
              <div className="p-2.5 rounded-[8px] bg-[var(--velum-accent-soft)] border border-[var(--velum-accent)]/25 text-[11.5px] text-[var(--velum-accent)] font-medium">
                {diagramNotice || analysisSummary}
              </div>
            )}
            {diagramError && (
              <div
                data-testid="studio-ai-error"
                className="p-2.5 rounded-[8px] bg-rose-500/10 border border-rose-500/30 text-[11.5px] text-rose-700 dark:text-rose-300 font-medium"
              >
                {diagramError}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: MERMAID & RFC SYNC (Fixed Clean IDs, Tip Exclusion, Live Auto-Sync, Validation) */}
        {activeTab === 'mermaid' && (
          <div data-testid="mermaid-sync-panel" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <VelumButton
                  variant="secondary"
                  size="xs"
                  data-testid="mermaid-pull-btn"
                  onClick={handlePullMermaidFromCanvas}
                >
                  Pull from Canvas
                </VelumButton>
                <VelumButton
                  variant="secondary"
                  size="xs"
                  data-testid="mermaid-copy-btn"
                  onClick={() => void copyToClipboard(mermaidSyntax, 'mermaid')}
                >
                  {copiedMermaidKey === 'mermaid' ? <IconCheck size={12} /> : <IconCopy size={12} />}
                  <span>{copiedMermaidKey === 'mermaid' ? 'Copied' : 'Copy'}</span>
                </VelumButton>
                <VelumButton
                  variant="secondary"
                  size="xs"
                  data-testid="mermaid-download-mmd-btn"
                  onClick={() =>
                    downloadTextFile(
                      `${scene.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.mmd`,
                      mermaidSyntax
                    )
                  }
                >
                  <IconDownload size={12} />
                  <span>.mmd</span>
                </VelumButton>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <VelumButton
                  variant="secondary"
                  size="xs"
                  data-testid="mermaid-copy-rfc-btn"
                  onClick={() => void copyToClipboard(currentBoardRfc, 'rfc')}
                >
                  {copiedMermaidKey === 'rfc' ? 'Copied RFC' : 'Copy RFC'}
                </VelumButton>
                <VelumButton
                  variant="secondary"
                  size="xs"
                  data-testid="mermaid-download-rfc-btn"
                  onClick={() =>
                    downloadTextFile(
                      `${scene.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-rfc.md`,
                      currentBoardRfc,
                      'text/markdown'
                    )
                  }
                >
                  <IconDownload size={12} />
                  <span>.md</span>
                </VelumButton>
                <VelumButton
                  variant={showRfcPreview ? 'primary' : 'secondary'}
                  size="xs"
                  data-testid="mermaid-preview-rfc-btn"
                  onClick={() => setShowRfcPreview((v) => !v)}
                >
                  {showRfcPreview ? 'Hide RFC' : 'Preview RFC'}
                </VelumButton>
              </div>
            </div>

            {/* Clean Export & Live Sync Toggles */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 rounded-[8px] bg-[var(--velum-surface-muted)]/65 border border-[var(--velum-border)] text-[11px]">
              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none font-medium">
                <input
                  type="checkbox"
                  data-testid="mermaid-exclude-tips-checkbox"
                  checked={excludeStickiesAndTips}
                  onChange={(e) => setExcludeStickiesAndTips(e.target.checked)}
                  className="rounded border-[var(--velum-border-strong)]"
                />
                <span>Exclude Sticky Notes &amp; Quick Tips</span>
              </label>

              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none font-medium">
                <input
                  type="checkbox"
                  data-testid="mermaid-live-autosync-toggle"
                  checked={liveAutoSync}
                  onChange={(e) => setLiveAutoSync(e.target.checked)}
                  className="rounded border-[var(--velum-border-strong)]"
                />
                <span>Live Auto-Sync (350ms)</span>
              </label>
            </div>

            {showRfcPreview ? (
              <pre
                data-testid="mermaid-rfc-preview"
                className="p-3.5 rounded-[8px] border border-[var(--velum-border-strong)] bg-[var(--velum-canvas-bg)] dark:bg-[#0c0e12] text-[11px] font-mono-tabular whitespace-pre-wrap max-h-64 overflow-y-auto"
              >
                {currentBoardRfc}
              </pre>
            ) : (
              <textarea
                id="mermaid-code-editor"
                data-testid="mermaid-code-editor"
                rows={10}
                value={mermaidSyntax}
                onChange={(e) => setMermaidSyntax(e.target.value)}
                spellCheck={false}
                autoComplete="off"
                autoCorrect="off"
                data-gramm="false"
                className={`w-full p-3.5 font-mono-tabular text-[11.5px] leading-relaxed rounded-[8px] border bg-[var(--velum-canvas-bg)] dark:bg-[#0c0e12] text-[var(--velum-ink)] dark:text-[#9de5c1] focus:outline-none focus:ring-1 ${
                  mermaidValidation.valid
                    ? 'border-[var(--velum-border-strong)]/60 focus:ring-[var(--velum-accent)] focus:border-[var(--velum-accent)]'
                    : 'border-rose-500 focus:ring-rose-500 focus:border-rose-500'
                }`}
              />
            )}

            {/* Inline Syntax Errors (Non-crashing) */}
            {!mermaidValidation.valid && (
              <div
                data-testid="mermaid-syntax-errors"
                className="p-2.5 rounded-[8px] bg-rose-500/10 border border-rose-500/30 text-[11px] text-rose-700 dark:text-rose-300 space-y-1"
              >
                {mermaidValidation.errors.map((err, idx) => (
                  <div key={idx} className="font-mono-tabular">
                    <strong>Line {err.line}:</strong> {err.message}
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--velum-ink-secondary)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  data-testid="mermaid-preserve-positions-checkbox"
                  checked={preserveMermaidPositions}
                  onChange={(e) => setPreserveMermaidPositions(e.target.checked)}
                  className="rounded border-[var(--velum-border-strong)]"
                />
                <span>Keep untouched X/Y positions &amp; C4 styles</span>
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                <VelumButton
                  variant="secondary"
                  size="sm"
                  data-testid="mermaid-replace-board-btn"
                  disabled={!mermaidValidation.valid}
                  onClick={() => handleCompileMermaidToCanvas(true, false)}
                >
                  Replace Board
                </VelumButton>
                <VelumButton
                  variant="primary"
                  size="sm"
                  data-testid="mermaid-sync-keep-pos-btn"
                  disabled={!mermaidValidation.valid}
                  onClick={() => handleCompileMermaidToCanvas(true, true)}
                >
                  <IconPlay size={12} />
                  <span>Sync (Keep Layout)</span>
                </VelumButton>
              </div>
            </div>

            {diagramNotice && (
              <div className="p-2.5 rounded-[8px] bg-[var(--velum-pine)]/12 border border-[var(--velum-pine)]/30 text-[11.5px] text-[var(--velum-pine)] font-medium">
                {diagramNotice}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: OFFLINE SQL DDL, PRISMA & JSON ERD */}
        {activeTab === 'schema' && (
          <div data-testid="structured-schema-parser" className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <label htmlFor="structured-schema-input" className="text-xs font-semibold text-[var(--velum-ink)]">
                  SQL DDL, Prisma Schema, or JSON (100% Offline ERD)
                </label>
                <p className="text-[11px] text-[var(--velum-ink-muted)]">
                  Builds multi-row ERD Table Cards (PK/FK/UQ badges) &amp; 1:N / 1:1 crow&apos;s-foot connectors.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <VelumButton
                  variant="secondary"
                  size="xs"
                  data-testid="load-saas-sql-btn"
                  onClick={() => setSchemaInput(SAMPLE_SAAS_BILLING_SQL)}
                >
                  SaaS Billing SQL
                </VelumButton>
                <VelumButton
                  variant="secondary"
                  size="xs"
                  data-testid="load-prisma-sample-btn"
                  onClick={() => setSchemaInput(SAMPLE_ECOMMERCE_PRISMA)}
                >
                  E-Commerce Prisma
                </VelumButton>
                <VelumButton variant="secondary" size="xs" onClick={() => setSchemaInput(SAMPLE_JSON)}>
                  JSON Sample
                </VelumButton>
              </div>
            </div>

            <textarea
              id="structured-schema-input"
              rows={10}
              value={schemaInput}
              onChange={(e) => setSchemaInput(e.target.value)}
              placeholder="Paste CREATE TABLE ... SQL DDL, Prisma model ... definitions, or JSON..."
              spellCheck={false}
              autoComplete="off"
              autoCorrect="off"
              data-gramm="false"
              className="w-full p-3.5 font-mono-tabular text-[11.5px] rounded-[8px] border border-[var(--velum-border-strong)]/60 bg-[var(--velum-canvas-bg)] dark:bg-[#0c0e12] text-[var(--velum-ink)] dark:text-[#b8d4ff] focus:outline-none focus:ring-1 focus:ring-[var(--velum-accent)] focus:border-[var(--velum-accent)]"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-[var(--velum-ink-muted)]">
                Mode:{' '}
                <strong className="text-[var(--velum-ink)]">
                  {looksLikePrismaSchema(schemaInput)
                    ? 'Prisma Schema ERD'
                    : looksLikeSQLDDL(schemaInput)
                    ? 'SQL DDL ERD'
                    : 'JSON Entity Graph'}
                </strong>
              </span>
              <VelumButton
                variant="primary"
                size="sm"
                data-testid="generate-schema-offline-btn"
                onClick={handleCompileStructuredSchema}
              >
                <IconPlay size={13} />
                <span>Generate ERD Offline</span>
              </VelumButton>
            </div>

            {schemaNotice && (
              <div className="p-2.5 rounded-[8px] bg-[var(--velum-accent-soft)] border border-[var(--velum-accent)]/25 text-[11.5px] text-[var(--velum-accent)] font-medium">
                {schemaNotice}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: WIREFRAME TO CODE (STRICTLY PRESERVED AST ENGINE) */}
        {activeTab === 'wireframe' && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-[16px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] flex flex-wrap items-end justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <div className="min-w-[180px]">
                  <div className="text-[11px] font-medium text-[var(--velum-ink-secondary)] mb-1">
                    Target framework
                  </div>
                  <VelumSelect
                    compact
                    ariaLabel="Target Code Language"
                    value={targetLanguage}
                    onChange={(v) => setTargetLanguage(v as TargetCodeLanguage)}
                    options={[
                      { value: 'react-tailwind', label: 'React 19 + Tailwind', meta: 'TSX' },
                      { value: 'html-tailwind', label: 'HTML5 + Tailwind', meta: 'HTML' },
                      { value: 'vue3-tailwind', label: 'Vue 3 Composition API', meta: 'SFC' },
                      { value: 'nextjs-app', label: 'Next.js App Router', meta: 'TSX' },
                      { value: 'python-streamlit', label: 'Python Streamlit', meta: 'PY' },
                    ]}
                  />
                </div>

                <div className="min-w-[130px]">
                  <div className="text-[11px] font-medium text-[var(--velum-ink-secondary)] mb-1">
                    Output theme
                  </div>
                  <VelumSelect
                    compact
                    ariaLabel="Output Theme Parameter"
                    value={codeTheme}
                    onChange={(v) => setCodeTheme(v as 'light' | 'dark')}
                    options={[
                      { value: 'light', label: 'Light surface' },
                      { value: 'dark', label: 'Dark surface' },
                    ]}
                  />
                </div>
              </div>

              <VelumButton
                variant="primary"
                size="sm"
                onClick={() => void handleCompileWireframeToCode(targetLanguage)}
                disabled={isGeneratingCode}
              >
                {isGeneratingCode ? (
                  <VelumPencilLoader size={16} durationSec={1.6} label="Compiling wireframe" />
                ) : (
                  <IconCode size={13} />
                )}
                <span>
                  {isGeneratingCode
                    ? 'Compiling...'
                    : selectedElements.length > 0
                    ? `Compile Selected (${selectedElements.length})`
                    : 'Compile Active Canvas'}
                </span>
              </VelumButton>
            </div>

            {codeNotice && <div className="text-xs text-[var(--velum-accent)] font-medium">{codeNotice}</div>}

            <div className={`grid gap-3 ${isDocked ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-2'}`}>
              <div className="rounded-[16px] border border-[var(--velum-border-strong)]/70 overflow-hidden bg-[var(--velum-canvas-bg)] dark:bg-[#0c0e12] flex flex-col">
                <div className="flex items-center justify-between px-3.5 py-2 bg-[var(--velum-surface-muted)] dark:bg-[#13161D] border-b border-[var(--velum-border)] dark:border-[#242934] text-xs text-[var(--velum-ink)] dark:text-[#d0d6e0]">
                  <span className="font-mono-tabular font-semibold">{targetLanguage}</span>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="px-2 py-1 rounded-[6px] bg-[var(--velum-surface)] dark:bg-[#1E232D] hover:bg-[var(--velum-surface-elevated)] text-[var(--velum-ink)] dark:text-white border border-[var(--velum-border)] text-[11px] flex items-center gap-1 cursor-pointer"
                  >
                    {copiedCode ? <IconCheck size={12} className="text-[#23B27E]" /> : <IconCopy size={12} />}
                    <span>{copiedCode ? 'Copied' : 'Copy Code'}</span>
                  </button>
                </div>
                <pre className="p-3.5 text-[11px] font-mono-tabular text-[var(--velum-ink)] dark:text-[#b8d4ff] overflow-auto h-64 min-h-[240px] leading-relaxed">
                  <code>{generatedCode}</code>
                </pre>
              </div>

              <div className="rounded-[16px] border border-[var(--velum-border-strong)] overflow-hidden bg-[var(--velum-surface)] flex flex-col">
                <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 bg-[var(--velum-surface-muted)] border-b border-[var(--velum-border)] text-xs font-semibold text-[var(--velum-ink)]">
                  <span>Live Interactive Preview</span>
                  <div className="flex items-center gap-1">
                    {(
                      [
                        { id: 'mobile' as const, label: '390px' },
                        { id: 'tablet' as const, label: '768px' },
                        { id: 'desktop' as const, label: '1280px' },
                      ] as const
                    ).map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        data-testid={`drawer-wireframe-width-${preset.id}`}
                        onClick={() => setPreviewWidthMode(preset.id)}
                        className={`px-1.5 py-0.5 rounded-[6px] text-[10px] font-mono cursor-pointer transition-colors ${
                          previewWidthMode === preset.id
                            ? 'bg-[var(--velum-accent)] text-[var(--velum-on-accent)]'
                            : 'bg-[var(--velum-surface)] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="w-full h-64 min-h-[240px] overflow-auto bg-[var(--velum-canvas-bg)] p-2 flex justify-center">
                  <iframe
                    data-testid="drawer-wireframe-preview-iframe"
                    title="Wireframe to Code Live Preview"
                    srcDoc={sanitizedDrawerPreview}
                    style={{
                      width:
                        previewWidthMode === 'mobile'
                          ? '390px'
                          : previewWidthMode === 'tablet'
                          ? '768px'
                          : '100%',
                      maxWidth: '100%',
                    }}
                    className="h-full min-h-[224px] border-0 bg-white block rounded-[6px] shadow-xs transition-all duration-150"
                    sandbox="allow-scripts"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: DEVELOPER FILE IMPORT (.excalidraw, .drawio, .xml, .mmd, .sql, .prisma, .json, .svg) */}
        {activeTab === 'import' && (
          <div data-testid="developer-import-panel" className="space-y-3.5">
            <input
              ref={importFileInputRef}
              type="file"
              accept=".excalidraw,.drawio,.xml,.mmd,.mermaid,.sql,.prisma,.json,.svg"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleImportFileChosen(f);
                e.target.value = '';
              }}
            />

            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const f = e.dataTransfer.files?.[0];
                if (f) handleImportFileChosen(f);
              }}
              onClick={() => importFileInputRef.current?.click()}
              className="p-4 rounded-[16px] border border-dashed border-[var(--velum-border-strong)] bg-[var(--velum-surface-muted)]/55 hover:border-[var(--velum-accent)] text-center cursor-pointer transition-colors space-y-1.5"
            >
              <div className="text-xs font-semibold text-[var(--velum-ink)]">
                Click or drop `.excalidraw`, `.drawio` / `.xml`, `.mmd`, `.sql`, `.prisma`, or `.json`
              </div>
              <p className="text-[11px] text-[var(--velum-ink-muted)]">
                100% offline parser · Preserves container text labels, styles &amp; bound connectors
              </p>
            </div>

            <div className="flex items-center justify-between text-[11px]">
              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={importReplaceBoard}
                  onChange={(e) => setImportReplaceBoard(e.target.checked)}
                  className="rounded border-[var(--velum-border-strong)]"
                />
                <span>Replace active board instead of appending</span>
              </label>

              <button
                type="button"
                data-testid="load-sample-drawio-btn"
                onClick={() => {
                  setImportFilename('sample-checkout.drawio');
                  setImportText(`<mxfile><diagram name="Checkout"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="2" value="Web Client" style="rounded=1;fillColor=#dbeafe;strokeColor=#1d4ed8;" vertex="1" parent="1"><mxGeometry x="40" y="80" width="140" height="60" as="geometry"/></mxCell><mxCell id="3" value="Checkout API" style="rounded=1;fillColor=#eef2ff;strokeColor=#4f46e5;" vertex="1" parent="1"><mxGeometry x="260" y="80" width="150" height="60" as="geometry"/></mxCell><mxCell id="4" value="POST /pay" style="edgeStyle=orthogonalEdgeStyle;" edge="1" parent="1" source="2" target="3"><mxGeometry relative="1" as="geometry"/></mxCell></root></mxGraphModel></diagram></mxfile>`);
                }}
                className="text-[var(--velum-accent)] font-semibold hover:underline cursor-pointer"
              >
                Load sample .drawio XML
              </button>
            </div>

            <textarea
              data-testid="import-raw-textarea"
              rows={7}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder="Or paste raw .excalidraw JSON, .drawio XML, .mmd Mermaid, or .sql / .prisma here..."
              spellCheck={false}
              className="w-full p-3 font-mono-tabular text-[11px] rounded-[8px] border border-[var(--velum-border-strong)]/60 bg-[var(--velum-canvas-bg)] dark:bg-[#0c0e12] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
            />

            <div className="flex justify-end">
              <VelumButton
                variant="primary"
                size="sm"
                data-testid="import-execute-btn"
                disabled={!importText.trim()}
                onClick={() => runImportFromText(importFilename, importText)}
              >
                <IconUpload size={13} />
                <span>Import onto Canvas &amp; Zoom to Fit</span>
              </VelumButton>
            </div>

            {importNotice && (
              <div
                data-testid="import-success-notice"
                className="p-2.5 rounded-[8px] bg-[var(--velum-pine)]/12 border border-[var(--velum-pine)]/30 text-[11.5px] text-[var(--velum-pine)] font-medium"
              >
                {importNotice}
              </div>
            )}
            {importError && (
              <div className="p-2.5 rounded-[8px] bg-rose-500/10 border border-rose-500/30 text-[11.5px] text-rose-700 dark:text-rose-300 font-medium">
                {importError}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );

  if (embedded) {
    return panelContent;
  }

  if (isDocked) {
    return (
      <div
        role="complementary"
        aria-labelledby="ai-studio-modal-title"
        className="fixed top-12 right-0 bottom-0 z-40 flex justify-end pointer-events-none"
      >
        {/* Non-blocking side-by-side split pane in Architect mode; click-away dismissible in other modes */}
        {workspaceMode !== 'pro' && (
          <div
            className="fixed inset-0 top-12 pointer-events-auto bg-black/15 dark:bg-black/30 transition-opacity"
            onPointerDown={() => onClose()}
            onClick={() => onClose()}
          />
        )}
        {panelContent}
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-studio-modal-title"
      onPointerDown={onClose}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#0c0e12]/40 backdrop-blur-[2px] flex items-center justify-center p-2.5 sm:p-4"
    >
      {panelContent}
    </div>
  );
}
