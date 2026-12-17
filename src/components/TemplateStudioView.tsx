import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CanvasGridStyle,
  ExcalidrawElement,
  WorkspaceFolder,
} from '../types/excalidraw';
import {
  CANVAS_TEMPLATES,
  CATEGORY_LABELS,
  CanvasTemplateCategory,
  CanvasTemplateDefinition,
  CanvasTemplateFilterCategory,
  CanvasTemplateId,
  TemplatePreferences,
  TemplateStartVariant,
  buildCleanSkeletonElements,
  computeTemplatePreviewSummary,
  filterCanvasTemplates,
  getSubcategoriesForCategory,
  loadTemplatePreferences,
  recordRecentTemplateId,
  toggleFavoriteTemplateId,
} from '../utils/canvasTemplates';
import { parseMermaidToExcalidraw } from '../utils/excalidrawEngine';
import { SceneThumbnailSVG } from './SceneThumbnailSVG';
import { VelumSelect } from './VelumSelect';
import {
  IconCheck,
  IconClose,
  IconCode,
  IconDatabase,
  IconFlowGraph,
  IconFolder,
  IconGridView,
  IconHistory,
  IconLayers,
  IconLibrary,
  IconMaximize,
  IconMoon,
  IconPlus,
  IconSearch,
  IconSpark,
  IconStar,
  IconSun,
  IconTrash,
  IconZoomIn,
  IconZoomOut,
} from './icons/VelumIcons';

export type TemplateStudioActionMode = 'create' | 'insert';

export interface TemplateStudioViewProps {
  surface: 'modal' | 'embedded';
  theme: 'light' | 'dark';
  folders: WorkspaceFolder[];
  defaultFolderId?: string | null;
  initialCategory?: CanvasTemplateFilterCategory;
  initialMode?: TemplateStudioActionMode;
  initialOpenSaveComposer?: boolean;
  canInsertIntoActive?: boolean;
  activeSceneTitle?: string;
  activeSceneElements?: ExcalidrawElement[];
  activeSceneGridStyle?: CanvasGridStyle;
  customTemplates: CanvasTemplateDefinition[];
  onSaveCustomTemplate: (input: {
    title: string;
    category: Exclude<CanvasTemplateCategory, 'blank' | 'custom'>;
    subcategory: string;
    description: string;
    gridStyle: CanvasGridStyle;
    elements: ExcalidrawElement[];
  }) => CanvasTemplateDefinition | null;
  onDeleteCustomTemplate: (templateId: string) => void;
  onCreateCanvas: (options: {
    templateId: CanvasTemplateId;
    title: string;
    folderId: string | null;
    variant: TemplateStartVariant;
  }) => void;
  onInsertTemplate?: (options: {
    templateId: CanvasTemplateId;
    variant: TemplateStartVariant;
  }) => void;
  onCreatePageFromTemplate?: (options: {
    templateId: CanvasTemplateId;
    title: string;
    variant: TemplateStartVariant;
  }) => void;
  onCreateFromMermaid: (options: {
    title: string;
    folderId: string | null;
    elements: ExcalidrawElement[];
  }) => void;
  onInsertFromMermaid?: (elements: ExcalidrawElement[]) => void;
  onClose?: () => void;
}

const MERMAID_PRESETS: Array<{
  id: string;
  label: string;
  title: string;
  code: string;
}> = [
  {
    id: 'microservices',
    label: 'Microservices API',
    title: 'Microservices API Architecture',
    code: `graph LR
  Client[Web & Mobile Clients] --> Edge[API Gateway & WAF]
  Edge --> Auth[Auth Service]
  Edge --> Orders[Order Service]
  Orders --> Queue[(Kafka Event Bus)]
  Queue --> Billing[Billing Worker]
  Orders --> DB[(Primary Postgres)]`,
  },
  {
    id: 'auth',
    label: 'Auth & SSO Flow',
    title: 'OAuth & SSO Login Flow',
    code: `flowchart LR
  Start([User Visits App]) --> Session{Valid Session?}
  Session -->|Yes| Dashboard[Open Workspace]
  Session -->|No| IdP[SSO Identity Provider]
  IdP --> MFA{MFA Verified?}
  MFA -->|Pass| Token[Mint JWT Cookie]
  Token --> Dashboard
  MFA -->|Fail| Deny[Log & Block]`,
  },
  {
    id: 'pipeline',
    label: 'Data Lakehouse',
    title: 'Streaming Data Lakehouse',
    code: `graph LR
  AppDB[(OLTP Postgres)] --> CDC[CDC Connector]
  CDC --> Bronze[(Bronze S3 Parquet)]
  Bronze --> Transform[dbt Transformations]
  Transform --> Gold[(Analytics Warehouse)]
  Gold --> BI[Executive Metrics]`,
  },
  {
    id: 'c4',
    label: 'C4 Container',
    title: 'C4 Container Context',
    code: `graph TB
  User[Product Engineer] --> WebApp[React SPA]
  WebApp --> API[GraphQL Core API]
  API --> Cache[(Redis Cache)]
  API --> Store[(Document DB)]
  API --> Notif[Email & Webhook Relay]`,
  },
];

const CUSTOM_CATEGORY_OPTIONS: Array<{
  value: Exclude<CanvasTemplateCategory, 'blank' | 'custom'>;
  label: string;
}> = [
  { value: 'architecture', label: 'System Architecture' },
  { value: 'flowchart', label: 'Flowcharts & Processes' },
  { value: 'data', label: 'Data & Database' },
  { value: 'engineering', label: 'Software Engineering' },
  { value: 'planning', label: 'Planning & Strategy' },
];

type StudioSubView = 'gallery' | 'mermaid' | 'save-custom';

export function TemplateStudioView({
  surface,
  theme,
  folders,
  defaultFolderId = null,
  initialCategory = 'all',
  initialMode = 'create',
  initialOpenSaveComposer = false,
  canInsertIntoActive = false,
  activeSceneTitle = '',
  activeSceneElements = [],
  activeSceneGridStyle = 'dots',
  customTemplates,
  onSaveCustomTemplate,
  onDeleteCustomTemplate,
  onCreateCanvas,
  onInsertTemplate,
  onCreatePageFromTemplate,
  onCreateFromMermaid,
  onInsertFromMermaid,
  onClose,
}: TemplateStudioViewProps) {
  const [prefs, setPrefs] = useState<TemplatePreferences>(() => loadTemplatePreferences());
  const [category, setCategory] = useState<CanvasTemplateFilterCategory>(initialCategory);
  const [subcategory, setSubcategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [subView, setSubView] = useState<StudioSubView>(
    initialOpenSaveComposer ? 'save-custom' : 'gallery'
  );
  const [actionMode, setActionMode] = useState<TemplateStudioActionMode>(
    canInsertIntoActive ? initialMode : 'create'
  );

  const allTemplates = useMemo(
    () => [...CANVAS_TEMPLATES, ...customTemplates],
    [customTemplates]
  );

  const [selectedId, setSelectedId] = useState<CanvasTemplateId>(
    initialMode === 'insert' ? 'arch-microservices' : 'arch-microservices'
  );
  const [variant, setVariant] = useState<TemplateStartVariant>('populated');
  const [customTitle, setCustomTitle] = useState('');
  const [titleDirty, setTitleDirty] = useState(false);
  const [folderId, setFolderId] = useState<string>(defaultFolderId || 'root');

  // Interactive preview controls
  const [previewZoom, setPreviewZoom] = useState<number>(1);
  const [previewThemeOverride, setPreviewThemeOverride] = useState<'light' | 'dark' | null>(null);
  const [lightboxTemplateId, setLightboxTemplateId] = useState<CanvasTemplateId | null>(null);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);

  // Mermaid builder state
  const [mermaidCode, setMermaidCode] = useState(MERMAID_PRESETS[0].code);
  const [mermaidTitle, setMermaidTitle] = useState(MERMAID_PRESETS[0].title);
  const [activeMermaidPreset, setActiveMermaidPreset] = useState(MERMAID_PRESETS[0].id);

  // Save current canvas as custom template state
  const visibleActiveElements = useMemo(
    () => activeSceneElements.filter((e) => !e.isDeleted),
    [activeSceneElements]
  );
  const canSaveActiveCanvas = visibleActiveElements.length > 0;
  const [saveTitle, setSaveTitle] = useState(activeSceneTitle || 'Team Reference Architecture');
  const [saveCategory, setSaveCategory] =
    useState<Exclude<CanvasTemplateCategory, 'blank' | 'custom'>>('architecture');
  const [saveSubcategory, setSaveSubcategory] = useState('Team Standard');
  const [saveDescription, setSaveDescription] = useState('');
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setCategory(initialCategory);
    setSubcategory('All');
  }, [initialCategory]);

  useEffect(() => {
    setActionMode(canInsertIntoActive ? initialMode : 'create');
  }, [canInsertIntoActive, initialMode]);

  useEffect(() => {
    if (initialOpenSaveComposer && canSaveActiveCanvas) {
      setSubView('save-custom');
      setSaveTitle(activeSceneTitle || 'Team Reference Architecture');
    }
  }, [initialOpenSaveComposer, canSaveActiveCanvas, activeSceneTitle]);

  useEffect(() => {
    setFolderId(defaultFolderId || 'root');
  }, [defaultFolderId]);

  // Escape closes lightbox first
  useEffect(() => {
    if (!lightboxTemplateId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setLightboxTemplateId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [lightboxTemplateId]);

  const subcategories = useMemo(
    () => getSubcategoriesForCategory(allTemplates, category),
    [allTemplates, category]
  );

  const filteredTemplates = useMemo(
    () =>
      filterCanvasTemplates(allTemplates, category, searchQuery, {
        subcategory,
        favoriteIds: prefs.favoriteIds,
        recentIds: prefs.recentIds,
      }),
    [allTemplates, category, searchQuery, subcategory, prefs.favoriteIds, prefs.recentIds]
  );

  // Keep selected template synced with visible results
  useEffect(() => {
    if (filteredTemplates.length === 0) return;
    if (!filteredTemplates.some((t) => t.id === selectedId)) {
      setSelectedId(filteredTemplates[0].id);
    }
  }, [filteredTemplates, selectedId]);

  const selectedTemplate = useMemo(
    () => allTemplates.find((t) => t.id === selectedId) || allTemplates[0],
    [allTemplates, selectedId]
  );

  const lightboxTemplate = useMemo(
    () => (lightboxTemplateId ? allTemplates.find((t) => t.id === lightboxTemplateId) || null : null),
    [allTemplates, lightboxTemplateId]
  );

  useEffect(() => {
    if (!titleDirty && selectedTemplate) {
      setCustomTitle(selectedTemplate.defaultCanvasTitle);
    }
  }, [selectedTemplate, titleDirty]);

  const previewTheme = previewThemeOverride ?? theme;

  const activePreviewElements = useMemo(() => {
    if (!selectedTemplate) return [];
    if (selectedTemplate.id === 'blank') return [];
    return variant === 'skeleton'
      ? buildCleanSkeletonElements(selectedTemplate.previewElements)
      : selectedTemplate.previewElements;
  }, [selectedTemplate, variant]);

  const activeSummary = useMemo(
    () => computeTemplatePreviewSummary(selectedTemplate?.previewElements || []),
    [selectedTemplate]
  );

  const mermaidPreviewElements = useMemo(() => {
    if (!mermaidCode.trim()) return [];
    try {
      return parseMermaidToExcalidraw(mermaidCode, {
        roughness: 1,
        fillStyle: 'solid',
      });
    } catch {
      return [];
    }
  }, [mermaidCode]);

  const mermaidSummary = useMemo(
    () => computeTemplatePreviewSummary(mermaidPreviewElements),
    [mermaidPreviewElements]
  );

  const folderOptions = useMemo(
    () => [
      { value: 'root', label: 'Unfiled Workspace' },
      ...folders.map((f) => ({ value: f.id, label: f.name })),
    ],
    [folders]
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<CanvasTemplateFilterCategory, number> = {
      all: allTemplates.length,
      sketch: allTemplates.filter((t) => t.category === 'sketch' || t.id.startsWith('sketch-')).length,
      workshop: allTemplates.filter((t) => t.category === 'workshop' || t.id.startsWith('workshop-') || t.id === 'plan-sprint-retro' || t.id === 'plan-impact-effort').length,
      architect: allTemplates.filter((t) => t.category === 'architecture' || t.category === 'data' || t.category === 'engineering' || t.id.startsWith('arch-')).length,
      featured: allTemplates.filter((t) => t.featured).length,
      favorites: allTemplates.filter((t) => prefs.favoriteIds.includes(t.id)).length,
      recent: allTemplates.filter((t) => prefs.recentIds.includes(t.id)).length,
      custom: customTemplates.length,
      architecture: allTemplates.filter((t) => t.category === 'architecture').length,
      flowchart: allTemplates.filter((t) => t.category === 'flowchart').length,
      data: allTemplates.filter((t) => t.category === 'data').length,
      engineering: allTemplates.filter((t) => t.category === 'engineering').length,
      planning: allTemplates.filter((t) => t.category === 'planning').length,
    };
    return counts;
  }, [allTemplates, customTemplates.length, prefs.favoriteIds, prefs.recentIds]);

  const handleToggleFavorite = (templateId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setPrefs((prev) => toggleFavoriteTemplateId(prev, templateId));
  };

  const handleSelectCategory = (nextCat: CanvasTemplateFilterCategory) => {
    setCategory(nextCat);
    setSubcategory('All');
    setSubView('gallery');
  };

  const handleExecuteTemplate = (
    tpl: CanvasTemplateDefinition,
    overrideMode?: TemplateStudioActionMode
  ) => {
    const effectiveMode =
      overrideMode || (actionMode === 'insert' && canInsertIntoActive && tpl.id !== 'blank' ? 'insert' : 'create');

    setPrefs((prev) => recordRecentTemplateId(prev, tpl.id));

    if (effectiveMode === 'insert' && onInsertTemplate && tpl.id !== 'blank') {
      onInsertTemplate({
        templateId: tpl.id,
        variant,
      });
      setLightboxTemplateId(null);
      return;
    }

    const resolvedTitle =
      tpl.id === selectedTemplate.id && titleDirty && customTitle.trim()
        ? customTitle.trim()
        : tpl.defaultCanvasTitle;

    onCreateCanvas({
      templateId: tpl.id,
      title: resolvedTitle,
      folderId: folderId === 'root' ? null : folderId,
      variant,
    });
    setLightboxTemplateId(null);
  };

  const handleSubmitMermaid = (overrideMode?: TemplateStudioActionMode) => {
    if (mermaidPreviewElements.length === 0) return;
    const effectiveMode =
      overrideMode || (actionMode === 'insert' && canInsertIntoActive ? 'insert' : 'create');
    if (effectiveMode === 'insert' && onInsertFromMermaid) {
      onInsertFromMermaid(mermaidPreviewElements);
      return;
    }
    onCreateFromMermaid({
      title: mermaidTitle.trim() || 'Mermaid Architecture Diagram',
      folderId: folderId === 'root' ? null : folderId,
      elements: mermaidPreviewElements,
    });
  };

  const handleSaveCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSaveActiveCanvas) return;
    const saved = onSaveCustomTemplate({
      title: saveTitle.trim() || activeSceneTitle || 'Custom Diagram Template',
      category: saveCategory,
      subcategory: saveSubcategory.trim() || 'Team Standard',
      description: saveDescription.trim(),
      gridStyle: activeSceneGridStyle,
      elements: visibleActiveElements,
    });
    if (saved) {
      setSaveFeedback(`Saved "${saved.title}" to My Templates`);
      setCategory('custom');
      setSubcategory('All');
      setSelectedId(saved.id);
      setSubView('gallery');
      setTimeout(() => setSaveFeedback(null), 3200);
    }
  };

  const discoverNavItems: Array<{
    id: CanvasTemplateFilterCategory;
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: 'all', label: 'All Templates', icon: <IconGridView size={15} /> },
    { id: 'featured', label: 'Featured', icon: <IconSpark size={15} /> },
    { id: 'favorites', label: 'Favourites', icon: <IconStar size={15} /> },
    { id: 'recent', label: 'Recently Used', icon: <IconHistory size={15} /> },
    { id: 'custom', label: 'My Templates', icon: <IconLibrary size={15} /> },
  ];

  const categoryNavItems: Array<{
    id: CanvasTemplateFilterCategory;
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: 'sketch', label: 'Sketch Boards', icon: <IconSpark size={15} /> },
    { id: 'workshop', label: 'Workshops', icon: <IconFolder size={15} /> },
    { id: 'architecture', label: 'Architecture', icon: <IconLayers size={15} /> },
    { id: 'flowchart', label: 'Flowcharts', icon: <IconFlowGraph size={15} /> },
    { id: 'data', label: 'Data & ERDs', icon: <IconDatabase size={15} /> },
    { id: 'engineering', label: 'Engineering', icon: <IconCode size={15} /> },
    { id: 'planning', label: 'Planning', icon: <IconFolder size={15} /> },
  ];

  const isBlankSelected = selectedTemplate?.id === 'blank';
  const primaryActionIsInsert = actionMode === 'insert' && canInsertIntoActive && !isBlankSelected;

  return (
    <div
      data-testid="template-studio-root"
      data-surface={surface}
      className={`flex flex-col w-full h-full min-h-0 overflow-hidden bg-[var(--velum-surface)] text-[var(--velum-ink)] ${
        surface === 'embedded' ? '' : 'rounded-2xl'
      }`}
    >
      {/* Top Studio Header Bar */}
      <header className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[var(--velum-border)] bg-[var(--velum-surface)]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] flex items-center justify-center shrink-0">
            <IconFlowGraph size={17} />
          </div>
          <div className="min-w-0">
            <h2
              id={surface === 'modal' ? 'template-studio-modal-title' : undefined}
              className="text-[16px] font-semibold tracking-[-0.02em] leading-tight text-[var(--velum-ink)] truncate"
            >
              Template Studio
            </h2>
            <p className="text-[12px] text-[var(--velum-ink-muted)] truncate">
              {subView === 'mermaid'
                ? 'Generate editable vector diagrams directly from Mermaid syntax'
                : subView === 'save-custom'
                ? 'Save your active canvas into your reusable studio template library'
                : 'Pre-built technical architectures, flowcharts, ERDs, and UML blueprints'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {/* Dual Mode Switcher when opened from inside an active canvas */}
          {canInsertIntoActive && subView !== 'save-custom' && (
            <div
              role="tablist"
              aria-label="Template placement mode"
              className="inline-flex items-center p-0.5 rounded-xl bg-[var(--velum-surface-muted)] border border-[var(--velum-border)]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={actionMode === 'insert'}
                data-testid="template-mode-insert"
                onClick={() => setActionMode('insert')}
                className={`px-3 py-1.5 rounded-[10px] text-[12px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  actionMode === 'insert'
                    ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-[var(--velum-shadow-xs)]'
                    : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                }`}
              >
                Insert on Canvas
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={actionMode === 'create'}
                data-testid="template-mode-create"
                onClick={() => setActionMode('create')}
                className={`px-3 py-1.5 rounded-[10px] text-[12px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  actionMode === 'create'
                    ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-[var(--velum-shadow-xs)]'
                    : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                }`}
              >
                New Canvas
              </button>
            </div>
          )}

          {saveFeedback && (
            <span className="hidden sm:inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--velum-success)]">
              <IconCheck size={14} />
              {saveFeedback}
            </span>
          )}

          {surface === 'modal' && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Template Studio"
              data-testid="template-studio-close"
              className="w-8 h-8 rounded-xl flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] transition-colors cursor-pointer"
            >
              <IconClose size={16} />
            </button>
          )}
        </div>
      </header>

      {/* Main 3-Pane Studio Workspace */}
      <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
        {/* LEFT DISCOVERY RAIL (Desktop sidebar + compact mobile rail) */}
        <aside
          aria-label="Template discovery categories"
          className="shrink-0 border-b md:border-b-0 md:border-r border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/45 md:w-[208px] flex flex-col overflow-hidden"
        >
          {/* Mobile Horizontal Category Strip */}
          <div className="flex md:hidden items-center gap-1.5 px-3 py-2 overflow-x-auto no-scrollbar">
            {[...discoverNavItems, ...categoryNavItems].map((item) => {
              const active = subView === 'gallery' && category === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectCategory(item.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[12px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                      : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface)]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setSubView('mermaid')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[12px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                subView === 'mermaid'
                  ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                  : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface)]'
              }`}
            >
              <IconCode size={14} />
              Mermaid
            </button>
          </div>

          {/* Desktop Vertical Discovery Rail */}
          <div className="hidden md:flex flex-1 flex-col justify-between overflow-y-auto p-3 gap-5">
            <div className="space-y-5">
              {/* Discover Section */}
              <div>
                <div className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                  Discover
                </div>
                <nav className="space-y-0.5">
                  {discoverNavItems.map((item) => {
                    const active = subView === 'gallery' && category === item.id;
                    const count = categoryCounts[item.id];
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-testid={`template-nav-${item.id}`}
                        onClick={() => handleSelectCategory(item.id)}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[13px] transition-colors cursor-pointer ${
                          active
                            ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-medium'
                            : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface)]/80'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0 truncate">
                          <span className="shrink-0 opacity-85">{item.icon}</span>
                          <span className="truncate">{item.label}</span>
                        </span>
                        <span className="text-[11px] tabular-nums opacity-70 shrink-0">
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </nav>
              </div>

              {/* Technical Categories Section */}
              <div>
                <div className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                  Categories
                </div>
                <nav className="space-y-0.5">
                  {categoryNavItems.map((item) => {
                    const active = subView === 'gallery' && category === item.id;
                    const count = categoryCounts[item.id];
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-testid={`template-nav-${item.id}`}
                        onClick={() => handleSelectCategory(item.id)}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[13px] transition-colors cursor-pointer ${
                          active
                            ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-medium'
                            : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface)]/80'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0 truncate">
                          <span className="shrink-0 opacity-85">{item.icon}</span>
                          <span className="truncate">{item.label}</span>
                        </span>
                        <span className="text-[11px] tabular-nums opacity-70 shrink-0">
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </nav>
              </div>
            </div>

            {/* Builders & Custom Template Actions */}
            <div className="pt-3 border-t border-[var(--velum-border)] space-y-1">
              <div className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                Builders
              </div>
              <button
                type="button"
                data-testid="template-nav-mermaid"
                onClick={() => setSubView('mermaid')}
                className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-[13px] transition-colors cursor-pointer ${
                  subView === 'mermaid'
                    ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-medium'
                    : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface)]/80'
                }`}
              >
                <IconCode size={15} className="shrink-0" />
                <span className="truncate">From Mermaid / Text</span>
              </button>
              {canSaveActiveCanvas && (
                <button
                  type="button"
                  data-testid="template-nav-save-custom"
                  onClick={() => {
                    setSaveTitle(activeSceneTitle || 'Team Reference Architecture');
                    setSubView('save-custom');
                  }}
                  className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-[13px] transition-colors cursor-pointer ${
                    subView === 'save-custom'
                      ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] font-medium'
                      : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface)]/80'
                  }`}
                >
                  <IconPlus size={15} className="shrink-0" />
                  <span className="truncate">Save Current Canvas</span>
                </button>
              )}
            </div>
          </div>
        </aside>

        {/* MAIN CONTENT AREA: GALLERY / MERMAID / SAVE-CUSTOM */}
        {subView === 'mermaid' ? (
          <div
            data-testid="template-studio-mermaid-view"
            className="flex-1 min-w-0 min-h-0 flex flex-col lg:flex-row overflow-hidden"
          >
            {/* Left Mermaid Editor Column */}
            <div className="flex-1 min-w-0 flex flex-col p-5 gap-4 overflow-y-auto border-b lg:border-b-0 lg:border-r border-[var(--velum-border)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-[14px] font-semibold text-[var(--velum-ink)]">
                    Diagram-as-Code Builder
                  </h3>
                  <p className="text-[12px] text-[var(--velum-ink-muted)]">
                    Paste or tweak Mermaid flowchart syntax to generate editable Calque shapes and bound arrows.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSubView('gallery')}
                  className="text-[12px] font-medium text-[var(--velum-accent)] hover:underline cursor-pointer whitespace-nowrap"
                >
                  Back to Gallery
                </button>
              </div>

              {/* Starter Presets */}
              <div className="flex flex-wrap items-center gap-1.5">
                {MERMAID_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setActiveMermaidPreset(preset.id);
                      setMermaidCode(preset.code);
                      setMermaidTitle(preset.title);
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-[12px] font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                      activeMermaidPreset === preset.id
                        ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                        : 'border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <label className="flex-1 flex flex-col gap-1.5 min-h-[220px]">
                <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                  Mermaid Source
                </span>
                <textarea
                  data-testid="template-mermaid-textarea"
                  value={mermaidCode}
                  onChange={(e) => setMermaidCode(e.target.value)}
                  spellCheck={false}
                  rows={12}
                  className="flex-1 w-full rounded-xl border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 px-3.5 py-3 font-mono text-[12.5px] leading-relaxed text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)] resize-none"
                  placeholder="graph LR&#10;  A[Client] --> B[API Service]&#10;  B --> C[(Database)]"
                />
              </label>

              <div className="text-[12px] text-[var(--velum-ink-muted)] tabular-nums">
                {mermaidPreviewElements.length > 0
                  ? `Parsed cleanly · ${mermaidSummary.nodeCount} shapes · ${mermaidSummary.connectorCount} bound links`
                  : 'Add at least one node connection (for example: A[Client] --> B[Server]) to preview.'}
              </div>
            </div>

            {/* Right Mermaid Live Preview & Launch Column */}
            <div className="w-full lg:w-[372px] shrink-0 flex flex-col justify-between p-5 gap-4 bg-[var(--velum-surface-muted)]/30 overflow-y-auto">
              <div className="space-y-3">
                <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                  Live Vector Preview
                </div>
                <div className="aspect-[16/11] w-full rounded-xl overflow-hidden border border-[var(--velum-border)] bg-[var(--velum-surface)]">
                  <SceneThumbnailSVG
                    elements={mermaidPreviewElements}
                    theme={previewTheme}
                    staticPreview
                    className="w-full h-full"
                  />
                </div>
              </div>

              <div className="space-y-3 pt-3 border-t border-[var(--velum-border)]">
                {(!canInsertIntoActive || actionMode === 'create') && (
                  <>
                    <label className="block space-y-1">
                      <span className="text-[11px] font-medium text-[var(--velum-ink-muted)]">
                        Canvas title
                      </span>
                      <input
                        type="text"
                        value={mermaidTitle}
                        onChange={(e) => setMermaidTitle(e.target.value)}
                        className="w-full h-9 px-3 rounded-lg border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[13px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                      />
                    </label>
                    <div className="space-y-1">
                      <span className="block text-[11px] font-medium text-[var(--velum-ink-muted)]">
                        Collection
                      </span>
                      <VelumSelect
                        value={folderId}
                        options={folderOptions}
                        onChange={setFolderId}
                        ariaLabel="Target collection"
                        preferUp
                      />
                    </div>
                  </>
                )}

                <button
                  type="button"
                  data-testid="template-mermaid-submit"
                  disabled={mermaidPreviewElements.length === 0}
                  onClick={() => handleSubmitMermaid()}
                  className="w-full h-10 rounded-xl bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] disabled:opacity-45 text-[var(--velum-on-accent)] text-[13px] font-medium transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  {actionMode === 'insert' && canInsertIntoActive
                    ? 'Insert Mermaid Diagram'
                    : 'Create Canvas from Mermaid'}
                </button>
              </div>
            </div>
          </div>
        ) : subView === 'save-custom' ? (
          <div
            data-testid="template-studio-save-view"
            className="flex-1 min-w-0 min-h-0 flex flex-col lg:flex-row overflow-y-auto p-5 gap-6"
          >
            <div className="flex-1 min-w-0 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-[15px] font-semibold text-[var(--velum-ink)]">
                    Save Current Canvas as Reusable Template
                  </h3>
                  <p className="text-[12px] text-[var(--velum-ink-muted)]">
                    Capture your current diagram layout, containers, and bound connectors in My Templates.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSubView('gallery')}
                  className="text-[12px] font-medium text-[var(--velum-accent)] hover:underline cursor-pointer whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>

              <div className="aspect-[16/10] w-full rounded-xl overflow-hidden border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/50">
                <SceneThumbnailSVG
                  elements={visibleActiveElements}
                  theme={theme}
                  staticPreview
                  className="w-full h-full"
                />
              </div>

              {(() => {
                const s = computeTemplatePreviewSummary(visibleActiveElements);
                return (
                  <p className="text-[12px] text-[var(--velum-ink-muted)] tabular-nums">
                    {s.nodeCount} shapes · {s.connectorCount} connectors · {s.frameCount}{' '}
                    {s.frameCount === 1 ? 'container' : 'containers'}
                  </p>
                );
              })()}
            </div>

            <form
              onSubmit={handleSaveCustomSubmit}
              className="w-full lg:w-[360px] shrink-0 space-y-4 p-4 rounded-xl border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/35 h-fit"
            >
              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-[var(--velum-ink-muted)]">
                  Template name
                </span>
                <input
                  type="text"
                  required
                  data-testid="save-custom-template-title"
                  value={saveTitle}
                  onChange={(e) => setSaveTitle(e.target.value)}
                  placeholder="e.g. Payment Gateway Reference"
                  className="w-full h-9 px-3 rounded-lg border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[13px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                />
              </label>

              <div className="space-y-1">
                <span className="block text-[11px] font-medium text-[var(--velum-ink-muted)]">
                  Category
                </span>
                <VelumSelect
                  value={saveCategory}
                  options={CUSTOM_CATEGORY_OPTIONS}
                  onChange={(val) =>
                    setSaveCategory(val as Exclude<CanvasTemplateCategory, 'blank' | 'custom'>)
                  }
                  ariaLabel="Template category"
                />
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-[var(--velum-ink-muted)]">
                  Subcategory
                </span>
                <input
                  type="text"
                  value={saveSubcategory}
                  onChange={(e) => setSaveSubcategory(e.target.value)}
                  placeholder="Team Standard"
                  className="w-full h-9 px-3 rounded-lg border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[13px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-[var(--velum-ink-muted)]">
                  Description (optional)
                </span>
                <textarea
                  rows={3}
                  value={saveDescription}
                  onChange={(e) => setSaveDescription(e.target.value)}
                  placeholder="Explain when teammates should start from this blueprint..."
                  className="w-full px-3 py-2 rounded-lg border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[12.5px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)] resize-none"
                />
              </label>

              <button
                type="submit"
                data-testid="save-custom-template-submit"
                disabled={!canSaveActiveCanvas}
                className="w-full h-10 rounded-xl bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] disabled:opacity-45 text-[var(--velum-on-accent)] text-[13px] font-medium transition-colors cursor-pointer"
              >
                Save to My Templates
              </button>
            </form>
          </div>
        ) : (
          /* DEFAULT GALLERY + RIGHT INSPECTOR */
          <div className="flex-1 min-w-0 min-h-0 flex flex-col lg:flex-row overflow-hidden">
            {/* CENTER GALLERY PANE */}
            <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
              {/* Search + Subcategory Controls Bar */}
              <div className="shrink-0 px-4 sm:px-5 py-3 border-b border-[var(--velum-border)] bg-[var(--velum-surface)] space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <div className="relative flex-1 min-w-0">
                    <IconSearch
                      size={15}
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--velum-ink-muted)]"
                    />
                    <input
                      ref={searchInputRef}
                      type="text"
                      data-testid="template-studio-search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search by diagram, concept, or stack (e.g. postgres, c4, k8s, swimlane, erd)..."
                      className="w-full h-9 pl-9 pr-8 rounded-xl border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 text-[13px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:bg-[var(--velum-surface)] focus:border-[var(--velum-accent)] transition-colors"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        aria-label="Clear search"
                        onClick={() => setSearchQuery('')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded-md flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
                      >
                        <IconClose size={13} />
                      </button>
                    )}
                  </div>

                  <span className="hidden sm:inline text-[12px] text-[var(--velum-ink-muted)] tabular-nums whitespace-nowrap shrink-0">
                    {filteredTemplates.length}{' '}
                    {filteredTemplates.length === 1 ? 'template' : 'templates'}
                  </span>
                </div>

                {/* Subcategory Filter Buttons (interactive) */}
                {subcategories.length > 1 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                    {['All', ...subcategories].map((sub) => {
                      const active = subcategory === sub;
                      return (
                        <button
                          key={sub}
                          type="button"
                          onClick={() => setSubcategory(sub)}
                          className={`px-2.5 py-1 rounded-lg text-[12px] font-medium whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                            active
                              ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                              : 'border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                          }`}
                        >
                          {sub}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Scrollable Gallery Grid */}
              <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-5">
                {/* Quick-Start Studio Actions Row on All Templates */}
                {category === 'all' && !searchQuery.trim() && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <button
                      type="button"
                      data-testid="template-quickstart-blank"
                      onClick={() => handleExecuteTemplate(CANVAS_TEMPLATES[0], 'create')}
                      className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/45 hover:bg-[var(--velum-surface-muted)] hover:border-[var(--velum-border-strong)] text-left transition-colors cursor-pointer min-w-0"
                    >
                      <span className="w-8 h-8 rounded-lg bg-[var(--velum-surface)] border border-[var(--velum-border)] flex items-center justify-center text-[var(--velum-ink)] shrink-0">
                        <IconPlus size={15} />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[12.5px] font-semibold text-[var(--velum-ink)] truncate">
                          Blank Canvas
                        </span>
                        <span className="block text-[11px] text-[var(--velum-ink-muted)] truncate">
                          Fresh vellum sheet
                        </span>
                      </span>
                    </button>

                    <button
                      type="button"
                      data-testid="template-quickstart-mermaid"
                      onClick={() => setSubView('mermaid')}
                      className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/45 hover:bg-[var(--velum-surface-muted)] hover:border-[var(--velum-border-strong)] text-left transition-colors cursor-pointer min-w-0"
                    >
                      <span className="w-8 h-8 rounded-lg bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] flex items-center justify-center shrink-0">
                        <IconCode size={15} />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[12.5px] font-semibold text-[var(--velum-ink)] truncate">
                          Mermaid Code
                        </span>
                        <span className="block text-[11px] text-[var(--velum-ink-muted)] truncate">
                          Text to diagram
                        </span>
                      </span>
                    </button>

                    {canSaveActiveCanvas ? (
                      <button
                        type="button"
                        data-testid="template-quickstart-save"
                        onClick={() => {
                          setSaveTitle(activeSceneTitle || 'Team Reference Architecture');
                          setSubView('save-custom');
                        }}
                        className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/45 hover:bg-[var(--velum-surface-muted)] hover:border-[var(--velum-border-strong)] text-left transition-colors cursor-pointer min-w-0"
                      >
                        <span className="w-8 h-8 rounded-lg bg-[var(--velum-surface)] border border-[var(--velum-border)] text-[var(--velum-ink)] flex items-center justify-center shrink-0">
                          <IconLibrary size={15} />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[12.5px] font-semibold text-[var(--velum-ink)] truncate">
                            Save Template
                          </span>
                          <span className="block text-[11px] text-[var(--velum-ink-muted)] truncate">
                            From active canvas
                          </span>
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSelectCategory('featured')}
                        className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/45 hover:bg-[var(--velum-surface-muted)] hover:border-[var(--velum-border-strong)] text-left transition-colors cursor-pointer min-w-0"
                      >
                        <span className="w-8 h-8 rounded-lg bg-[var(--velum-surface)] border border-[var(--velum-border)] text-[var(--velum-accent)] flex items-center justify-center shrink-0">
                          <IconSpark size={15} />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[12.5px] font-semibold text-[var(--velum-ink)] truncate">
                            Featured Picks
                          </span>
                          <span className="block text-[11px] text-[var(--velum-ink-muted)] truncate">
                            {categoryCounts.featured} curated blueprints
                          </span>
                        </span>
                      </button>
                    )}
                  </div>
                )}

                {/* Template Cards or Thoughtful Empty State */}
                {filteredTemplates.length === 0 ? (
                  <div className="py-14 px-6 text-center rounded-2xl border border-dashed border-[var(--velum-border-strong)] bg-[var(--velum-surface-muted)]/30 space-y-3">
                    <p className="text-[14px] font-semibold text-[var(--velum-ink)]">
                      {searchQuery.trim()
                        ? `No templates match "${searchQuery.trim()}"`
                        : category === 'favorites'
                        ? 'No favourite templates yet'
                        : category === 'recent'
                        ? 'No recently used templates yet'
                        : category === 'custom'
                        ? 'No saved custom templates yet'
                        : 'No templates in this view'}
                    </p>
                    <p className="text-[12.5px] text-[var(--velum-ink-muted)] max-w-sm mx-auto">
                      {searchQuery.trim()
                        ? 'Try searching by architecture pattern (C4, microservices, RAG, ERD) or generate a custom diagram directly from Mermaid.'
                        : category === 'favorites'
                        ? 'Star any blueprint card to keep your go-to templates one click away.'
                        : category === 'custom'
                        ? 'Save any active Calque canvas as a reusable team template from the editor or Template Studio.'
                        : 'Templates you create or insert will appear here automatically.'}
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                      {searchQuery.trim() ? (
                        <>
                          <button
                            type="button"
                            onClick={() => setSearchQuery('')}
                            className="px-3.5 py-2 rounded-xl border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[12.5px] font-medium text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                          >
                            Clear Search
                          </button>
                          <button
                            type="button"
                            onClick={() => setSubView('mermaid')}
                            className="px-3.5 py-2 rounded-xl bg-[var(--velum-accent)] text-[var(--velum-on-accent)] text-[12.5px] font-medium hover:bg-[var(--velum-accent-hover)] cursor-pointer"
                          >
                            Build From Mermaid
                          </button>
                        </>
                      ) : (
                        <>
                          {category === 'custom' && canSaveActiveCanvas && (
                            <button
                              type="button"
                              onClick={() => setSubView('save-custom')}
                              className="px-3.5 py-2 rounded-xl bg-[var(--velum-accent)] text-[var(--velum-on-accent)] text-[12.5px] font-medium hover:bg-[var(--velum-accent-hover)] cursor-pointer"
                            >
                              Save Current Canvas
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleSelectCategory('all')}
                            className="px-3.5 py-2 rounded-xl border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[12.5px] font-medium text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                          >
                            Browse All Templates
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ) : (
                  <div
                    role="listbox"
                    aria-label="Available diagram templates"
                    className={`grid gap-3.5 ${
                      surface === 'embedded'
                        ? 'grid-cols-1 sm:grid-cols-2 2xl:grid-cols-3'
                        : 'grid-cols-1 sm:grid-cols-2'
                    }`}
                  >
                    {filteredTemplates.map((tpl) => {
                      const isSelected = tpl.id === selectedTemplate?.id;
                      const isFav = prefs.favoriteIds.includes(tpl.id);
                      const summary = computeTemplatePreviewSummary(tpl.previewElements);

                      return (
                        <div
                          key={tpl.id}
                          role="option"
                          aria-selected={isSelected}
                          tabIndex={0}
                          data-testid={`template-card-${tpl.id}`}
                          onClick={() => {
                            setSelectedId(tpl.id);
                            setPreviewZoom(1);
                          }}
                          onDoubleClick={() => handleExecuteTemplate(tpl)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedId(tpl.id);
                            }
                          }}
                          className={`group relative flex flex-col rounded-xl border overflow-hidden transition-all cursor-pointer focus:outline-none ${
                            isSelected
                              ? 'border-[var(--velum-accent)] ring-2 ring-[var(--velum-accent-ring)] bg-[var(--velum-surface)] shadow-[var(--velum-shadow-sm)]'
                              : 'border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-border-strong)] hover:shadow-[var(--velum-shadow-xs)]'
                          }`}
                        >
                          {/* Live Vector Preview Surface */}
                          <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60">
                            {tpl.id === 'blank' ? (
                              <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-[var(--velum-ink-muted)] velum-paper-dots">
                                <span className="w-9 h-9 rounded-xl border border-dashed border-[var(--velum-border-strong)] bg-[var(--velum-surface)]/90 flex items-center justify-center">
                                  <IconPlus size={16} />
                                </span>
                                <span className="text-[11.5px] font-medium">
                                  Infinite blank sheet
                                </span>
                              </div>
                            ) : (
                              <SceneThumbnailSVG
                                elements={tpl.previewElements}
                                theme={theme}
                                staticPreview
                                className="w-full h-full transition-transform duration-200 group-hover:scale-[1.02]"
                              />
                            )}

                            {/* Subtle Top-Right Action Controls */}
                            <div className="absolute top-2 right-2 flex items-center gap-1">
                              {tpl.id !== 'blank' && (
                                <button
                                  type="button"
                                  aria-label={`Magnify preview of ${tpl.title}`}
                                  data-testid={`template-magnify-${tpl.id}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedId(tpl.id);
                                    setLightboxTemplateId(tpl.id);
                                  }}
                                  className="w-7 h-7 rounded-lg bg-[var(--velum-surface)]/90 border border-[var(--velum-border)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
                                  title="Magnify preview"
                                >
                                  <IconMaximize size={13} />
                                </button>
                              )}

                              <button
                                type="button"
                                aria-label={
                                  isFav
                                    ? `Remove ${tpl.title} from favourites`
                                    : `Add ${tpl.title} to favourites`
                                }
                                aria-pressed={isFav}
                                data-testid={`template-star-${tpl.id}`}
                                onClick={(e) => handleToggleFavorite(tpl.id, e)}
                                className={`w-7 h-7 rounded-lg bg-[var(--velum-surface)]/90 border border-[var(--velum-border)] flex items-center justify-center transition-opacity cursor-pointer ${
                                  isFav
                                    ? 'text-amber-500 opacity-100'
                                    : 'text-[var(--velum-ink-muted)] hover:text-amber-500 opacity-0 group-hover:opacity-100 focus:opacity-100'
                                }`}
                                title={isFav ? 'Remove favourite' : 'Add to favourites'}
                              >
                                <IconStar size={13} filled={isFav} />
                              </button>

                              {tpl.isCustom && (
                                <button
                                  type="button"
                                  aria-label={`Delete custom template ${tpl.title}`}
                                  data-testid={`template-delete-${tpl.id}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onDeleteCustomTemplate(tpl.id);
                                  }}
                                  className="w-7 h-7 rounded-lg bg-[var(--velum-surface)]/90 border border-[var(--velum-border)] text-[var(--velum-ink-muted)] hover:text-[var(--velum-danger)] flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
                                  title="Delete custom template"
                                >
                                  <IconTrash size={13} />
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Card Typography & Unboxed Metadata */}
                          <div className="p-3.5 space-y-1 flex-1 flex flex-col justify-between">
                            <div className="space-y-1">
                              <div className="flex items-start justify-between gap-2">
                                <h3 className="text-[13.5px] font-semibold tracking-[-0.01em] text-[var(--velum-ink)] leading-snug">
                                  {tpl.title}
                                </h3>
                              </div>
                              <p className="text-[11px] text-[var(--velum-ink-muted)] tabular-nums truncate">
                                {tpl.id === 'blank'
                                  ? 'Blank · Unconstrained drafting surface'
                                  : `${tpl.subcategory} · ${summary.nodeCount} shapes · ${summary.connectorCount} links`}
                              </p>
                              <p className="text-[12px] text-[var(--velum-ink-secondary)] leading-relaxed line-clamp-2 pt-0.5">
                                {tpl.description}
                              </p>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Compact Mobile/Tablet Bottom Action Bar (<lg) */}
              {selectedTemplate && (
                <div className="lg:hidden shrink-0 px-4 py-3 border-t border-[var(--velum-border)] bg-[var(--velum-surface)] flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-[var(--velum-ink)] truncate">
                      {selectedTemplate.title}
                    </div>
                    <div className="text-[11px] text-[var(--velum-ink-muted)] truncate">
                      {selectedTemplate.id === 'blank'
                        ? 'Blank sheet'
                        : `${variant === 'skeleton' ? 'Clean Skeleton' : 'Populated Example'} · ${selectedTemplate.subcategory}`}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setMobileInspectorOpen((v) => !v)}
                      className="px-3 h-9 rounded-xl border border-[var(--velum-border)] text-[12px] font-medium text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] whitespace-nowrap cursor-pointer"
                    >
                      {mobileInspectorOpen ? 'Hide Options' : 'Options'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExecuteTemplate(selectedTemplate)}
                      className="px-4 h-9 rounded-xl bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[12.5px] font-medium whitespace-nowrap cursor-pointer"
                    >
                      {primaryActionIsInsert
                        ? 'Insert'
                        : isBlankSelected
                        ? 'Create Blank'
                        : 'Use Template'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* RIGHT INTERACTIVE PREVIEW & INSPECTOR PANE */}
            {selectedTemplate && (
              <aside
                aria-label="Selected template preview and creation options"
                data-testid="template-studio-inspector"
                className={`${
                  mobileInspectorOpen ? 'flex' : 'hidden lg:flex'
                } w-full lg:w-[348px] xl:w-[376px] shrink-0 flex-col border-t lg:border-t-0 lg:border-l border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/35 overflow-hidden max-h-[56dvh] lg:max-h-none`}
              >
                <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4">
                  {/* Interactive Preview Frame */}
                  <div className="relative aspect-[16/11] w-full rounded-xl overflow-hidden border border-[var(--velum-border)] bg-[var(--velum-surface)]">
                    {isBlankSelected ? (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-[var(--velum-ink-muted)] velum-paper-dots">
                        <IconPlus size={22} />
                        <span className="text-[12px] font-medium">Clean infinite vellum</span>
                      </div>
                    ) : (
                      <div
                        className="w-full h-full transition-transform duration-150 ease-out"
                        style={{
                          transform: `scale(${previewZoom})`,
                          transformOrigin: 'center center',
                        }}
                      >
                        <SceneThumbnailSVG
                          elements={activePreviewElements}
                          theme={previewTheme}
                          staticPreview
                          className="w-full h-full"
                        />
                      </div>
                    )}

                    {/* Floating Preview Controls */}
                    {!isBlankSelected && (
                      <div className="absolute top-2 right-2 flex items-center gap-1 p-0.5 rounded-lg bg-[var(--velum-surface)]/92 border border-[var(--velum-border)] shadow-[var(--velum-shadow-xs)]">
                        <button
                          type="button"
                          aria-label="Toggle preview theme"
                          onClick={() =>
                            setPreviewThemeOverride((prev) =>
                              (prev ?? theme) === 'dark' ? 'light' : 'dark'
                            )
                          }
                          className="w-6 h-6 rounded-md flex items-center justify-center text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                          title="Switch preview light/dark surface"
                        >
                          {previewTheme === 'dark' ? <IconSun size={13} /> : <IconMoon size={13} />}
                        </button>
                        <button
                          type="button"
                          aria-label="Zoom out preview"
                          onClick={() => setPreviewZoom((z) => Math.max(0.75, +(z - 0.25).toFixed(2)))}
                          className="w-6 h-6 rounded-md flex items-center justify-center text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                          title="Zoom out"
                        >
                          <IconZoomOut size={13} />
                        </button>
                        <button
                          type="button"
                          aria-label="Zoom in preview"
                          onClick={() => setPreviewZoom((z) => Math.min(1.75, +(z + 0.25).toFixed(2)))}
                          className="w-6 h-6 rounded-md flex items-center justify-center text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                          title="Zoom in"
                        >
                          <IconZoomIn size={13} />
                        </button>
                        <button
                          type="button"
                          aria-label="Open full-screen preview"
                          data-testid="template-inspector-magnify"
                          onClick={() => setLightboxTemplateId(selectedTemplate.id)}
                          className="w-6 h-6 rounded-md flex items-center justify-center text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                          title="Full-screen preview"
                        >
                          <IconMaximize size={13} />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Populated Example vs Clean Skeleton Segmented Toggle */}
                  {!isBlankSelected && (
                    <div className="space-y-1.5">
                      <span className="block text-[11px] font-medium text-[var(--velum-ink-muted)]">
                        Starter content
                      </span>
                      <div
                        role="radiogroup"
                        aria-label="Template starter content variant"
                        className="grid grid-cols-2 p-0.5 rounded-xl bg-[var(--velum-surface-muted)] border border-[var(--velum-border)]"
                      >
                        <button
                          type="button"
                          role="radio"
                          aria-checked={variant === 'populated'}
                          data-testid="template-variant-populated"
                          onClick={() => setVariant('populated')}
                          className={`py-1.5 px-2.5 rounded-[10px] text-[12px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                            variant === 'populated'
                              ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-[var(--velum-shadow-xs)]'
                              : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                          }`}
                        >
                          Populated Example
                        </button>
                        <button
                          type="button"
                          role="radio"
                          aria-checked={variant === 'skeleton'}
                          data-testid="template-variant-skeleton"
                          onClick={() => setVariant('skeleton')}
                          className={`py-1.5 px-2.5 rounded-[10px] text-[12px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                            variant === 'skeleton'
                              ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-[var(--velum-shadow-xs)]'
                              : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                          }`}
                        >
                          Clean Skeleton
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Unboxed Template Details */}
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-[15px] font-semibold tracking-[-0.015em] text-[var(--velum-ink)] leading-snug">
                        {selectedTemplate.title}
                      </h3>
                      <button
                        type="button"
                        aria-label={
                          prefs.favoriteIds.includes(selectedTemplate.id)
                            ? 'Remove from favourites'
                            : 'Save to favourites'
                        }
                        onClick={() => handleToggleFavorite(selectedTemplate.id)}
                        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                          prefs.favoriteIds.includes(selectedTemplate.id)
                            ? 'text-amber-500 bg-amber-500/10'
                            : 'text-[var(--velum-ink-muted)] hover:text-amber-500 hover:bg-[var(--velum-surface)]'
                        }`}
                      >
                        <IconStar
                          size={15}
                          filled={prefs.favoriteIds.includes(selectedTemplate.id)}
                        />
                      </button>
                    </div>

                    <p className="text-[11.5px] text-[var(--velum-ink-muted)]">
                      {selectedTemplate.categoryLabel} · {selectedTemplate.subcategory} ·{' '}
                      {selectedTemplate.author}
                    </p>

                    {!isBlankSelected && (
                      <p className="text-[11.5px] text-[var(--velum-ink-secondary)] tabular-nums">
                        {activeSummary.nodeCount} editable shapes · {activeSummary.connectorCount}{' '}
                        bound connectors
                        {activeSummary.frameCount > 0
                          ? ` · ${activeSummary.frameCount} ${
                              activeSummary.frameCount === 1 ? 'container' : 'containers'
                            }`
                          : ''}
                      </p>
                    )}

                    <p className="text-[12.5px] text-[var(--velum-ink-secondary)] leading-relaxed">
                      {selectedTemplate.description}
                    </p>

                    {selectedTemplate.tags.length > 0 && (
                      <p className="text-[11px] text-[var(--velum-ink-muted)]">
                        {selectedTemplate.tags.join(' · ')}
                      </p>
                    )}

                    {selectedTemplate.mermaidSource && (
                      <button
                        type="button"
                        onClick={() => {
                          setMermaidCode(selectedTemplate.mermaidSource!);
                          setMermaidTitle(selectedTemplate.defaultCanvasTitle);
                          setActiveMermaidPreset('');
                          setSubView('mermaid');
                        }}
                        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--velum-accent)] hover:underline cursor-pointer pt-0.5"
                      >
                        <IconCode size={13} />
                        Customize in Mermaid Builder
                      </button>
                    )}
                  </div>

                  {/* Creation Fields (Only when creating a new canvas) */}
                  {!primaryActionIsInsert && (
                    <div className="space-y-3 pt-2 border-t border-[var(--velum-border)]">
                      <label className="block space-y-1">
                        <span className="text-[11px] font-medium text-[var(--velum-ink-muted)]">
                          Canvas title
                        </span>
                        <input
                          type="text"
                          data-testid="template-studio-title-input"
                          value={customTitle}
                          onChange={(e) => {
                            setTitleDirty(true);
                            setCustomTitle(e.target.value);
                          }}
                          placeholder={selectedTemplate.defaultCanvasTitle}
                          className="w-full h-9 px-3 rounded-lg border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[13px] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent)]"
                        />
                      </label>

                      <div className="space-y-1">
                        <span className="block text-[11px] font-medium text-[var(--velum-ink-muted)]">
                          Collection
                        </span>
                        <VelumSelect
                          value={folderId}
                          options={folderOptions}
                          onChange={setFolderId}
                          ariaLabel="Save canvas to collection"
                          preferUp
                        />
                      </div>
                    </div>
                  )}

                  {primaryActionIsInsert && (
                    <div className="pt-2 border-t border-[var(--velum-border)]">
                      <p className="text-[12px] text-[var(--velum-ink-muted)] leading-relaxed">
                        Inserts cleanly beside your existing elements with all connectors bound and ready to drag.
                      </p>
                    </div>
                  )}
                </div>

                {/* Sticky Inspector Primary CTA Footer */}
                <div className="shrink-0 p-4 border-t border-[var(--velum-border)] bg-[var(--velum-surface)] space-y-2">
                  <button
                    type="button"
                    data-testid="template-studio-primary-cta"
                    onClick={() => handleExecuteTemplate(selectedTemplate)}
                    className="w-full h-10 rounded-xl bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {primaryActionIsInsert
                      ? 'Insert on Canvas'
                      : isBlankSelected
                      ? 'Create Blank Canvas'
                      : 'Create from Template'}
                  </button>

                  {primaryActionIsInsert ? (
                    <div className="grid grid-cols-1 gap-1.5">
                      {onCreatePageFromTemplate && (
                        <button
                          type="button"
                          data-testid="template-studio-new-page-cta"
                          onClick={() => {
                            setPrefs((prev) => recordRecentTemplateId(prev, selectedTemplate.id));
                            onCreatePageFromTemplate({
                              templateId: selectedTemplate.id,
                              title:
                                titleDirty && customTitle.trim()
                                  ? customTitle.trim()
                                  : selectedTemplate.title,
                              variant,
                            });
                            setLightboxTemplateId(null);
                          }}
                          className="w-full h-9 rounded-xl border border-[var(--velum-accent)]/35 bg-[var(--velum-accent-soft)] hover:brightness-95 text-[12.5px] font-semibold text-[var(--velum-accent)] transition-all cursor-pointer whitespace-nowrap"
                        >
                          Create New Page Tab
                        </button>
                      )}
                      <button
                        type="button"
                        data-testid="template-studio-secondary-cta"
                        onClick={() => handleExecuteTemplate(selectedTemplate, 'create')}
                        className="w-full h-9 rounded-xl border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[12.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Open as New Canvas Instead
                      </button>
                    </div>
                  ) : !isBlankSelected ? (
                    <button
                      type="button"
                      data-testid="template-studio-secondary-cta"
                      onClick={() => handleExecuteTemplate(CANVAS_TEMPLATES[0], 'create')}
                      className="w-full h-9 rounded-xl border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[12.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Start Blank Canvas
                    </button>
                  ) : null}
                </div>
              </aside>
            )}
          </div>
        )}
      </div>

      {/* FULL-SCREEN MAGNIFIED PREVIEW LIGHTBOX */}
      {lightboxTemplate && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Magnified preview of ${lightboxTemplate.title}`}
          data-testid="template-preview-lightbox"
          onClick={() => setLightboxTemplateId(null)}
          className="fixed inset-0 z-[95] bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4 sm:p-8"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[1040px] h-[min(760px,88dvh)] rounded-2xl border border-[var(--velum-border)] bg-[var(--velum-surface)] shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[var(--velum-border)]">
              <div className="min-w-0">
                <h3 className="text-[15px] font-semibold text-[var(--velum-ink)] truncate">
                  {lightboxTemplate.title}
                </h3>
                <p className="text-[12px] text-[var(--velum-ink-muted)] truncate">
                  {lightboxTemplate.categoryLabel} · {lightboxTemplate.subcategory} ·{' '}
                  {variant === 'skeleton' ? 'Clean Skeleton' : 'Populated Example'}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <div className="inline-flex items-center p-0.5 rounded-lg bg-[var(--velum-surface-muted)] border border-[var(--velum-border)]">
                  <button
                    type="button"
                    onClick={() => setVariant('populated')}
                    className={`px-2.5 py-1 rounded-md text-[12px] font-medium cursor-pointer ${
                      variant === 'populated'
                        ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-xs'
                        : 'text-[var(--velum-ink-muted)]'
                    }`}
                  >
                    Populated
                  </button>
                  <button
                    type="button"
                    onClick={() => setVariant('skeleton')}
                    className={`px-2.5 py-1 rounded-md text-[12px] font-medium cursor-pointer ${
                      variant === 'skeleton'
                        ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-xs'
                        : 'text-[var(--velum-ink-muted)]'
                    }`}
                  >
                    Skeleton
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setPreviewThemeOverride((prev) =>
                      (prev ?? theme) === 'dark' ? 'light' : 'dark'
                    )
                  }
                  className="w-8 h-8 rounded-lg border border-[var(--velum-border)] flex items-center justify-center text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer"
                  title="Toggle light/dark preview"
                >
                  {previewTheme === 'dark' ? <IconSun size={15} /> : <IconMoon size={15} />}
                </button>

                <button
                  type="button"
                  onClick={() => handleExecuteTemplate(lightboxTemplate)}
                  className="px-4 h-8 rounded-lg bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[12.5px] font-medium whitespace-nowrap cursor-pointer"
                >
                  {actionMode === 'insert' && canInsertIntoActive
                    ? 'Insert on Canvas'
                    : 'Use Template'}
                </button>

                <button
                  type="button"
                  aria-label="Close magnified preview"
                  data-testid="template-lightbox-close"
                  onClick={() => setLightboxTemplateId(null)}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
                >
                  <IconClose size={16} />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-hidden bg-[var(--velum-surface-muted)]/40 p-4 sm:p-6">
              <div className="w-full h-full rounded-xl overflow-hidden border border-[var(--velum-border)] bg-[var(--velum-surface)]">
                <SceneThumbnailSVG
                  elements={
                    variant === 'skeleton'
                      ? buildCleanSkeletonElements(lightboxTemplate.previewElements)
                      : lightboxTemplate.previewElements
                  }
                  theme={previewTheme}
                  staticPreview
                  className="w-full h-full"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
