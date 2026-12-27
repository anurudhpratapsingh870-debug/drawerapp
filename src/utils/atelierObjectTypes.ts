/**
 * Calque Atelier v2.0 — Typed schemas & factories for the 6 first-class
 * rich canvas object primitives (Task, Doc, Metric Chart, Link, Roadmap Matrix,
 * and Structured Detail Inspector).
 *
 * Strictly zero hardcoded hex colors — every palette token resolves through
 * CSS custom properties declared in `src/styles/calque-atelier.css`.
 */

export type AtelierObjectKind =
  | 'task-card'
  | 'doc-card'
  | 'metric-chart-card'
  | 'link-card'
  | 'roadmap-matrix'
  | 'detail-inspector';

export type AtelierTaskStatus =
  | 'todo'
  | 'in_progress'
  | 'review'
  | 'blocked'
  | 'done';

export type AtelierPriority = 'low' | 'medium' | 'high' | 'urgent';

export type AtelierPastelTone =
  | 'butter'
  | 'apricot'
  | 'blush'
  | 'sage'
  | 'sky'
  | 'periwinkle'
  | 'stone'
  | 'charcoal';

export interface AtelierAssignee {
  name: string;
  initials: string;
  tone?: AtelierPastelTone;
}

export interface AtelierTaskCardData {
  kind: 'task-card';
  breadcrumb: string;
  title: string;
  status: AtelierTaskStatus;
  priority: AtelierPriority;
  assignee?: AtelierAssignee;
  dueDate?: string;
  externalKey?: string;
  externalProvider?: 'plan' | 'linear' | 'jira' | 'github' | 'clickup';
  isTemplatePreview?: boolean;
}

export interface AtelierDocCardData {
  kind: 'doc-card';
  provider: 'calque' | 'google-docs' | 'notion' | 'confluence';
  title: string;
  excerpt: string;
  authorName: string;
  updatedLabel: string;
  previewLines?: string[];
  linkedSceneId?: string;
  externalUrl?: string;
  isTemplatePreview?: boolean;
}

export interface AtelierMetricSeries {
  label: string;
  values: number[];
  colorVar?: '--at-chart-1' | '--at-chart-2' | '--at-chart-3' | '--at-chart-4';
}

export interface AtelierMetricChartData {
  kind: 'metric-chart-card';
  chartType: 'bar' | 'line' | 'area';
  title: string;
  sourceDomain: string;
  updatedLabel: string;
  categories?: string[];
  series: AtelierMetricSeries[];
  isTemplatePreview?: boolean;
}

export interface AtelierLinkCardData {
  kind: 'link-card';
  title: string;
  excerpt: string;
  domain: string;
  url: string;
  faviconText?: string;
  isTemplatePreview?: boolean;
}

export interface AtelierMatrixItem {
  id: string;
  text: string;
  status?: AtelierTaskStatus;
  dueDate?: string;
  tint?: AtelierPastelTone;
  tag?: string;
}

export interface AtelierMatrixRow {
  id: string;
  label: string;
  tint: 'stone' | 'sage' | 'butter' | 'periwinkle';
  items: AtelierMatrixItem[][];
}

export interface AtelierRoadmapMatrixData {
  kind: 'roadmap-matrix';
  title: string;
  columns: string[];
  rows: AtelierMatrixRow[];
  isTemplatePreview?: boolean;
}

export interface AtelierDetailInspectorData {
  kind: 'detail-inspector';
  title: string;
  status: AtelierTaskStatus;
  priority: AtelierPriority;
  assignee?: AtelierAssignee;
  dueDate?: string;
  linkedUrl?: string;
  notes?: string;
  externalKey?: string;
  isTemplatePreview?: boolean;
}

export type AtelierObjectData =
  | AtelierTaskCardData
  | AtelierDocCardData
  | AtelierMetricChartData
  | AtelierLinkCardData
  | AtelierRoadmapMatrixData
  | AtelierDetailInspectorData;

export interface AtelierCanvasObject {
  id: string;
  section?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex?: number;
  locked?: boolean;
  data: AtelierObjectData;
}

export interface AtelierStatusMeta {
  id: AtelierTaskStatus;
  label: string;
  bgVar: string;
  inkVar: string;
}

export const ATELIER_STATUS_ORDER: readonly AtelierTaskStatus[] = [
  'todo',
  'in_progress',
  'review',
  'blocked',
  'done',
] as const;

export const ATELIER_STATUS_META: Record<AtelierTaskStatus, AtelierStatusMeta> = {
  todo: {
    id: 'todo',
    label: 'TO DO',
    bgVar: 'var(--at-status-todo-bg)',
    inkVar: 'var(--at-status-todo-ink)',
  },
  in_progress: {
    id: 'in_progress',
    label: 'IN PROGRESS',
    bgVar: 'var(--at-status-progress-bg)',
    inkVar: 'var(--at-status-progress-ink)',
  },
  review: {
    id: 'review',
    label: 'REVIEW',
    bgVar: 'var(--at-status-review-bg)',
    inkVar: 'var(--at-status-review-ink)',
  },
  blocked: {
    id: 'blocked',
    label: 'BLOCKED',
    bgVar: 'var(--at-status-blocked-bg)',
    inkVar: 'var(--at-status-blocked-ink)',
  },
  done: {
    id: 'done',
    label: 'DONE',
    bgVar: 'var(--at-status-done-bg)',
    inkVar: 'var(--at-status-done-ink)',
  },
};

export interface AtelierPriorityMeta {
  id: AtelierPriority;
  label: string;
  colorVar: string;
}

export const ATELIER_PRIORITY_META: Record<AtelierPriority, AtelierPriorityMeta> = {
  low: { id: 'low', label: 'Low', colorVar: 'var(--at-priority-low)' },
  medium: { id: 'medium', label: 'Medium', colorVar: 'var(--at-priority-medium)' },
  high: { id: 'high', label: 'High', colorVar: 'var(--at-priority-high)' },
  urgent: { id: 'urgent', label: 'Urgent', colorVar: 'var(--at-priority-urgent)' },
};

export interface AtelierPastelSwatch {
  id: AtelierPastelTone;
  label: string;
  bgVar: string;
  inkVar: string;
}

export const ATELIER_PASTEL_SWATCHES: readonly AtelierPastelSwatch[] = [
  { id: 'butter', label: 'Butter', bgVar: 'var(--at-pastel-butter-bg)', inkVar: 'var(--at-pastel-butter-ink)' },
  { id: 'apricot', label: 'Apricot', bgVar: 'var(--at-pastel-apricot-bg)', inkVar: 'var(--at-pastel-apricot-ink)' },
  { id: 'blush', label: 'Blush', bgVar: 'var(--at-pastel-blush-bg)', inkVar: 'var(--at-pastel-blush-ink)' },
  { id: 'sage', label: 'Sage', bgVar: 'var(--at-pastel-sage-bg)', inkVar: 'var(--at-pastel-sage-ink)' },
  { id: 'sky', label: 'Sky', bgVar: 'var(--at-pastel-sky-bg)', inkVar: 'var(--at-pastel-sky-ink)' },
  { id: 'periwinkle', label: 'Periwinkle', bgVar: 'var(--at-pastel-periwinkle-bg)', inkVar: 'var(--at-pastel-periwinkle-ink)' },
  { id: 'stone', label: 'Stone', bgVar: 'var(--at-pastel-stone-bg)', inkVar: 'var(--at-pastel-stone-ink)' },
  { id: 'charcoal', label: 'Charcoal', bgVar: 'var(--at-pastel-charcoal-bg)', inkVar: 'var(--at-pastel-charcoal-ink)' },
] as const;

export function getPastelSwatchVars(tone?: AtelierPastelTone): { bg: string; ink: string } {
  const match = ATELIER_PASTEL_SWATCHES.find((s) => s.id === tone) ?? ATELIER_PASTEL_SWATCHES[6];
  return { bg: match.bgVar, ink: match.inkVar };
}

export function cycleAtelierTaskStatus(current: AtelierTaskStatus): AtelierTaskStatus {
  const idx = ATELIER_STATUS_ORDER.indexOf(current);
  return ATELIER_STATUS_ORDER[(idx + 1) % ATELIER_STATUS_ORDER.length];
}

export function sanitizeExternalUrl(raw?: string): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw.trim());
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null;
  } catch {
    return null;
  }
}

let atelierIdCounter = 0;
function nextAtelierId(prefix: string): string {
  atelierIdCounter += 1;
  return `at_${prefix}_${atelierIdCounter}_${Date.now().toString(36)}`;
}

export function createAtelierTaskCard(
  overrides: Partial<AtelierTaskCardData> = {},
  pos: { x?: number; y?: number; id?: string; width?: number; height?: number } = {}
): AtelierCanvasObject {
  return {
    id: pos.id ?? nextAtelierId('task'),
    x: pos.x ?? 80,
    y: pos.y ?? 80,
    width: pos.width ?? 268,
    height: pos.height ?? 108,
    data: {
      kind: 'task-card',
      breadcrumb: overrides.breadcrumb ?? 'Product › Sprint',
      title: overrides.title ?? 'Untitled task',
      status: overrides.status ?? 'todo',
      priority: overrides.priority ?? 'medium',
      assignee: overrides.assignee,
      dueDate: overrides.dueDate,
      externalKey: overrides.externalKey,
      externalProvider: overrides.externalProvider ?? 'plan',
      isTemplatePreview: overrides.isTemplatePreview,
    },
  };
}

export function createAtelierDocCard(
  overrides: Partial<AtelierDocCardData> = {},
  pos: { x?: number; y?: number; id?: string; width?: number; height?: number } = {}
): AtelierCanvasObject {
  return {
    id: pos.id ?? nextAtelierId('doc'),
    x: pos.x ?? 80,
    y: pos.y ?? 80,
    width: pos.width ?? 280,
    height: pos.height ?? 320,
    data: {
      kind: 'doc-card',
      provider: overrides.provider ?? 'calque',
      title: overrides.title ?? 'Untitled document',
      excerpt: overrides.excerpt ?? 'Click to open linked spec or add brief context for the team.',
      authorName: overrides.authorName ?? 'Workspace',
      updatedLabel: overrides.updatedLabel ?? 'Just now',
      previewLines: overrides.previewLines ?? [
        'Scope, goals, and non-goals for this cycle',
        'Success metrics and acceptance criteria',
        'Open questions and stakeholder sign-off',
      ],
      linkedSceneId: overrides.linkedSceneId,
      externalUrl: overrides.externalUrl,
      isTemplatePreview: overrides.isTemplatePreview,
    },
  };
}

export function createAtelierMetricChartCard(
  overrides: Partial<AtelierMetricChartData> = {},
  pos: { x?: number; y?: number; id?: string; width?: number; height?: number } = {}
): AtelierCanvasObject {
  return {
    id: pos.id ?? nextAtelierId('chart'),
    x: pos.x ?? 80,
    y: pos.y ?? 80,
    width: pos.width ?? 268,
    height: pos.height ?? 214,
    data: {
      kind: 'metric-chart-card',
      chartType: overrides.chartType ?? 'bar',
      title: overrides.title ?? 'Weekly metric',
      sourceDomain: overrides.sourceDomain ?? 'calque.local',
      updatedLabel: overrides.updatedLabel ?? 'Updated now',
      categories: overrides.categories ?? ['W1', 'W2', 'W3', 'W4'],
      series: overrides.series ?? [
        { label: 'Completed', values: [12, 18, 15, 24], colorVar: '--at-chart-1' },
        { label: 'Target', values: [14, 16, 18, 22], colorVar: '--at-chart-2' },
      ],
      isTemplatePreview: overrides.isTemplatePreview,
    },
  };
}

export function createAtelierLinkCard(
  overrides: Partial<AtelierLinkCardData> = {},
  pos: { x?: number; y?: number; id?: string; width?: number; height?: number } = {}
): AtelierCanvasObject {
  return {
    id: pos.id ?? nextAtelierId('link'),
    x: pos.x ?? 80,
    y: pos.y ?? 80,
    width: pos.width ?? 268,
    height: pos.height ?? 148,
    data: {
      kind: 'link-card',
      title: overrides.title ?? 'Design System Reference',
      excerpt: overrides.excerpt ?? 'Typography, color tokens, and layout standards for product surfaces.',
      domain: overrides.domain ?? 'calque.design',
      url: overrides.url ?? 'https://fonts.google.com',
      faviconText: overrides.faviconText,
      isTemplatePreview: overrides.isTemplatePreview,
    },
  };
}

export function createAtelierRoadmapMatrix(
  overrides: Partial<AtelierRoadmapMatrixData> = {},
  pos: { x?: number; y?: number; id?: string; width?: number; height?: number } = {}
): AtelierCanvasObject {
  return {
    id: pos.id ?? nextAtelierId('matrix'),
    x: pos.x ?? 80,
    y: pos.y ?? 80,
    width: pos.width ?? 520,
    height: pos.height ?? 360,
    data: {
      kind: 'roadmap-matrix',
      title: overrides.title ?? 'Q1',
      columns: overrides.columns ?? ['Release 1', 'Release 2'],
      rows: overrides.rows ?? [
        {
          id: 'row_exp',
          label: 'Desired Experience',
          tint: 'stone',
          items: [
            [
              { id: 'i1', text: 'Clear onboarding flow', tint: 'butter' },
              { id: 'i2', text: 'Real-time cursor presence', tint: 'periwinkle' },
            ],
            [{ id: 'i3', text: 'Offline vault sync', tint: 'sage' }],
          ],
        },
        {
          id: 'row_cap',
          label: 'Core Capabilities',
          tint: 'sage',
          items: [
            [{ id: 'i4', text: 'Service Catalog', status: 'in_progress', dueDate: 'May 19', tag: 'v1' }],
            [{ id: 'i5', text: 'Calendar sync', status: 'todo', dueDate: 'Jun 04' }],
          ],
        },
        {
          id: 'row_ux',
          label: 'UX Polish',
          tint: 'butter',
          items: [
            [{ id: 'i6', text: 'Keyboard-first palette', status: 'todo', dueDate: 'May 28' }],
            [{ id: 'i7', text: 'Mobile bottom sheets', status: 'review', dueDate: 'Jun 12' }],
          ],
        },
        {
          id: 'row_perf',
          label: 'Performance',
          tint: 'periwinkle',
          items: [
            [{ id: 'i8', text: 'Sub-16ms pan/zoom', status: 'done', dueDate: 'May 12' }],
            [{ id: 'i9', text: 'Lazy chunk splits', status: 'in_progress', dueDate: 'Jun 18' }],
          ],
        },
      ],
      isTemplatePreview: overrides.isTemplatePreview,
    },
  };
}

export function createAtelierDetailInspector(
  overrides: Partial<AtelierDetailInspectorData> = {},
  pos: { x?: number; y?: number; id?: string; width?: number; height?: number } = {}
): AtelierCanvasObject {
  return {
    id: pos.id ?? nextAtelierId('inspector'),
    x: pos.x ?? 80,
    y: pos.y ?? 80,
    width: pos.width ?? 304,
    height: pos.height ?? 216,
    data: {
      kind: 'detail-inspector',
      title: overrides.title ?? 'Product Revamp',
      status: overrides.status ?? 'todo',
      priority: overrides.priority ?? 'high',
      assignee: overrides.assignee,
      dueDate: overrides.dueDate,
      linkedUrl: overrides.linkedUrl,
      notes: overrides.notes,
      externalKey: overrides.externalKey,
      isTemplatePreview: overrides.isTemplatePreview,
    },
  };
}

/**
 * Built-in clearly-labeled Template Preview showcase objects for Huddle's
 * seeded `scene_sprint_retro` board (matches Miro Team Meeting x ClickUp Launch).
 * Marked `isTemplatePreview: true` — never presented as live team telemetry.
 */
export function buildHuddleShowcaseObjects(): AtelierCanvasObject[] {
  return [
    createAtelierDocCard(
      {
        provider: 'google-docs',
        title: 'Design Manager Sync Agenda',
        excerpt: 'Align on Q2 launch goals, resolve onboarding friction, and confirm owners before sprint kickoff.',
        authorName: 'Template preview',
        updatedLabel: 'Sample brief',
        previewLines: [
          '1. Review customer feedback on first-run canvas speed',
          '2. Prioritize top 3 polish tasks for mobile & dark mode',
          '3. Confirm rollout dates for Huddle+ dot-voting & polls',
        ],
        isTemplatePreview: true,
      },
      { id: 'hud_showcase_doc', x: 0, y: 0, width: 256, height: 280 }
    ),
    createAtelierMetricChartCard(
      {
        chartType: 'bar',
        title: 'Sprint Velocity',
        sourceDomain: 'template.sample',
        updatedLabel: 'Template preview',
        categories: ['S1', 'S2', 'S3'],
        series: [
          { label: 'Shipped', values: [32, 18, 44], colorVar: '--at-chart-1' },
          { label: 'Planned', values: [26, 22, 34], colorVar: '--at-chart-2' },
        ],
        isTemplatePreview: true,
      },
      { id: 'hud_showcase_bar', x: 0, y: 0, width: 248, height: 186 }
    ),
    createAtelierMetricChartCard(
      {
        chartType: 'line',
        title: 'Canvas Load Latency',
        sourceDomain: 'template.sample',
        updatedLabel: 'Template preview',
        categories: ['W1', 'W2', 'W3', 'W4', 'W5', 'W6'],
        series: [
          { label: 'p50 ms', values: [140, 118, 126, 98, 92, 74], colorVar: '--at-chart-4' },
        ],
        isTemplatePreview: true,
      },
      { id: 'hud_showcase_line', x: 0, y: 0, width: 248, height: 186 }
    ),
    createAtelierLinkCard(
      {
        title: 'Calque Type Scale Spec',
        excerpt: 'Single-grotesque UI typography paired with Editorial serif and JetBrains Mono metrics.',
        domain: 'fonts.google.com',
        url: 'https://fonts.google.com',
        faviconText: 'Aa',
        isTemplatePreview: true,
      },
      { id: 'hud_showcase_link', x: 0, y: 0, width: 248, height: 132 }
    ),
    createAtelierTaskCard(
      {
        breadcrumb: 'Web Team › Release',
        title: 'Develop task update workflow',
        status: 'in_progress',
        priority: 'high',
        assignee: { name: 'Template owner', initials: 'TP', tone: 'sky' },
        dueDate: 'May 23',
        externalKey: 'PLAN-104',
        externalProvider: 'plan',
        isTemplatePreview: true,
      },
      { id: 'hud_showcase_task_1', x: 0, y: 0, width: 272, height: 104 }
    ),
    createAtelierTaskCard(
      {
        breadcrumb: 'Platform › Auth',
        title: 'Implement password reset flow',
        status: 'review',
        priority: 'medium',
        assignee: { name: 'Template owner', initials: 'AO', tone: 'butter' },
        dueDate: 'May 26',
        externalKey: 'PLAN-109',
        externalProvider: 'plan',
        isTemplatePreview: true,
      },
      { id: 'hud_showcase_task_2', x: 0, y: 0, width: 272, height: 104 }
    ),
    createAtelierTaskCard(
      {
        breadcrumb: 'Core › Notifications',
        title: 'Wire email notification rules',
        status: 'todo',
        priority: 'low',
        assignee: { name: 'Template owner', initials: 'NR', tone: 'periwinkle' },
        dueDate: 'Jun 02',
        externalKey: 'PLAN-115',
        externalProvider: 'plan',
        isTemplatePreview: true,
      },
      { id: 'hud_showcase_task_3', x: 0, y: 0, width: 272, height: 104 }
    ),
    createAtelierRoadmapMatrix(
      {
        title: 'Q1 Roadmap',
        columns: ['Release 1', 'Release 2'],
        isTemplatePreview: true,
      },
      { id: 'hud_showcase_matrix', x: 0, y: 0, width: 460, height: 320 }
    ),
  ];
}
