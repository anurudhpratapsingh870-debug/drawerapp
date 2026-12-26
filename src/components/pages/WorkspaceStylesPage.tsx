import React, { useMemo, useState } from 'react';
import type {
  WorkspaceRouterContext,
  WorkspaceSharedActions,
  WorkspaceSharedData,
} from './workspacePageTypes';
import { AppWorkspaceShell } from '../layout/AppWorkspaceShell';
import { HdStyleBadge } from '../icons/HdUiIcons';
import {
  enforceBriefWordLimit,
  type CustomStyleRecord,
} from '../../utils/eraserAiPlatformEngine';
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Field,
  Input,
  SkeletonDetail,
  Textarea,
  emitCalqueToast,
} from '../ui';
import { Check, Palette, Plus } from 'lucide-react';

interface WorkspaceStylesPageProps {
  router: WorkspaceRouterContext;
  data: WorkspaceSharedData;
  actions: WorkspaceSharedActions;
}

export function WorkspaceStylesPage({
  router,
  data,
  actions,
}: WorkspaceStylesPageProps) {
  const [selectedId, setSelectedId] = useState<string>(
    () => data.activeStyleId || data.styles[0]?.id || ''
  );
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [newDesc, setNewDesc] = useState('');
  const [newBrief, setNewBrief] = useState(
    'Crisp technical architecture style with hairline borders, clean sans-serif labels, muted container groups, and elbow connectors.'
  );
  const [draftBrief, setDraftBrief] = useState<string | null>(null);

  const selectedStyle = useMemo(
    () => data.styles.find((s) => s.id === selectedId) || data.styles[0] || null,
    [data.styles, selectedId]
  );

  const handleCreateStyle = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) {
      setNameError('Enter a style name.');
      return;
    }
    setNameError(null);
    const base = data.styles[0];
    const created: CustomStyleRecord = {
      id: `style_${Date.now()}`,
      name: trimmed,
      description: newDesc.trim() || 'Custom engineering diagram style',
      isDefault: false,
      brief: enforceBriefWordLimit(newBrief),
      palette: base?.palette || [
        { name: 'Primary', borderOrIcon: '#2563eb', shapeFill: '#eff6ff', groupFill: '#f8fafc' },
        { name: 'Data', borderOrIcon: '#059669', shapeFill: '#ecfdf5', groupFill: '#f0fdf4' },
        { name: 'Queue', borderOrIcon: '#d97706', shapeFill: '#fffbeb', groupFill: '#fefce8' },
      ],
      defaults: base?.defaults || {
        shape: {
          corners: 'rounded',
          borderStyle: 'solid',
          borderWidth: 1.5,
          align: 'center',
          iconSize: 'md',
          typeface: 'clean',
          fontSize: 'md',
        },
        group: {
          borderStyle: 'dashed',
          align: 'left',
          typeface: 'clean',
          fontSize: 'sm',
        },
        relationship: {
          connectorStyle: 'elbow',
          lineStyle: 'solid',
          lineWidth: 1.5,
          endArrowhead: 'arrow',
          typeface: 'clean',
        },
      },
      updatedAt: new Date().toISOString(),
    };
    actions.onSaveStyle(created);
    setSelectedId(created.id);
    setNewName('');
    setNewDesc('');
    setCreating(false);
    emitCalqueToast({ title: `Created style "${created.name}"`, tone: 'success' });
  };

  const handleSaveBrief = () => {
    if (!selectedStyle || draftBrief === null) return;
    actions.onSaveStyle({
      ...selectedStyle,
      brief: enforceBriefWordLimit(draftBrief),
      updatedAt: new Date().toISOString(),
    });
    setDraftBrief(null);
    emitCalqueToast({ title: `Updated AI brief for "${selectedStyle.name}"`, tone: 'success' });
  };

  return (
    <AppWorkspaceShell
      router={router}
      data={data}
      actions={actions}
      breadcrumbs={[
        { label: 'Workspace', onClick: () => router.navigate('app-home') },
        { label: 'Visual Styles' },
      ]}
      topActions={
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setCreating((v) => !v)}
          className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] sm:h-8"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>New Style</span>
        </Button>
      }
    >
      <div
        data-testid="page-app-styles"
        className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6"
      >
        <div className="border-b border-[var(--velum-border)] pb-4 space-y-1">
          <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-[var(--velum-ink)]">
            Visual Styles
          </h1>
          <p className="text-[13px] text-[var(--velum-ink-muted)]">
            Semantic color roles, connector defaults, and AI style briefs applied across your diagrams.
          </p>
        </div>

        {data.workspaceLoadError ? (
          <ErrorState
            title="Unable to load visual styles"
            message={data.workspaceLoadError}
            onRetry={actions.onRetryWorkspaceLoad}
          />
        ) : data.isWorkspaceHydrating ? (
          <SkeletonDetail />
        ) : (
          <>
            {creating && (
              <form
                onSubmit={handleCreateStyle}
                className="p-5 rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] space-y-4"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  <Field label="Style Name" required error={nameError}>
                    <Input
                      type="text"
                      value={newName}
                      onChange={(e) => {
                        setNewName(e.target.value);
                        if (nameError) setNameError(null);
                      }}
                      placeholder="e.g., Technical Blueprint"
                    />
                  </Field>
                  <Field label="Short Description">
                    <Input
                      type="text"
                      value={newDesc}
                      onChange={(e) => setNewDesc(e.target.value)}
                      placeholder="High-contrast architecture theme"
                    />
                  </Field>
                </div>
                <Field label="AI Style Brief" hint="Up to 300 words">
                  <Textarea
                    rows={2}
                    value={newBrief}
                    onChange={(e) => setNewBrief(e.target.value)}
                    placeholder="Style brief..."
                  />
                </Field>
                <div className="flex items-center justify-end gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setCreating(false);
                      setNameError(null);
                    }}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" variant="primary" size="sm">
                    Create Style
                  </Button>
                </div>
              </form>
            )}

            {data.styles.length === 0 ? (
              <EmptyState
                icon={<Palette className="w-5 h-5" />}
                title="No workspace visual styles yet"
                description="Create a style preset to standardize diagram shape colors, connector curves, and AI generation aesthetics."
                actionSlot={
                  <Button
                    variant={creating ? 'secondary' : 'primary'}
                    size="md"
                    onClick={() => setCreating(true)}
                  >
                    New Style
                  </Button>
                }
              />
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Style List */}
                <div className="lg:col-span-5 space-y-2.5">
                  {data.styles.map((style) => {
                    const isSelected = selectedStyle?.id === style.id;
                    const isActive = data.activeStyleId === style.id;
                    return (
                      <button
                        key={style.id}
                        type="button"
                        onClick={() => {
                          setSelectedId(style.id);
                          setDraftBrief(null);
                        }}
                        className={`w-full text-left p-4 rounded-[12px] border transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] cursor-pointer space-y-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)] ${
                          isSelected
                            ? 'border-[var(--velum-accent-brand)] bg-[var(--velum-surface)] ring-1 ring-[var(--velum-accent-ring)]'
                            : 'border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-border-strong)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13.5px] font-semibold inline-flex items-center gap-1.5 min-w-0 truncate text-[var(--velum-ink)]">
                            <HdStyleBadge
                              colorVar={
                                style.name.toLowerCase().includes('mono')
                                  ? 'var(--badge-slate)'
                                  : 'var(--badge-pink)'
                              }
                              size={17}
                            />
                            <span className="truncate">{style.name}</span>
                          </span>
                          {isActive && (
                            <Badge variant="success">
                              <Check className="w-3 h-3" aria-hidden="true" />
                              <span>Active</span>
                            </Badge>
                          )}
                        </div>
                        <p className="text-[12px] text-[var(--velum-ink-secondary)] line-clamp-2">
                          {style.description}
                        </p>
                        <div className="flex items-center gap-1.5 pt-1">
                          {style.palette.slice(0, 6).map((role, idx) => (
                            <span
                              key={`${role.name}_${idx}`}
                              title={role.name}
                              className="w-5 h-5 rounded-[5px] border"
                              style={{ backgroundColor: role.shapeFill, borderColor: role.borderOrIcon }}
                            />
                          ))}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Style Inspector */}
                {selectedStyle && (() => {
                  const p0 = selectedStyle.palette[0] || {
                    name: 'Primary',
                    borderOrIcon: '#2563eb',
                    shapeFill: '#eff6ff',
                    groupFill: '#f8fafc',
                  };
                  const p1 = selectedStyle.palette[1] || p0;
                  const p2 = selectedStyle.palette[2] || p1;
                  const shapeRx = selectedStyle.defaults.shape.corners === 'rounded' ? 8 : 2;
                  const strokeW = Math.max(1.2, selectedStyle.defaults.shape.borderWidth || 1.5);
                  const groupDash = selectedStyle.defaults.group.borderStyle === 'dashed' ? '5 4' : undefined;
                  const connDash = selectedStyle.defaults.relationship.lineStyle === 'dashed' ? '4 3' : undefined;

                  return (
                  <div className="lg:col-span-7 p-5 rounded-[12px] border border-[var(--velum-border)] bg-[var(--velum-surface)] space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <h2 className="text-[16px] font-semibold text-[var(--velum-ink)] truncate">
                          {selectedStyle.name}
                        </h2>
                        <p className="text-[12.5px] text-[var(--velum-ink-secondary)]">
                          {selectedStyle.description}
                        </p>
                      </div>
                      <Button
                        variant={
                          data.activeStyleId === selectedStyle.id
                            ? 'subtle'
                            : creating
                            ? 'secondary'
                            : 'primary'
                        }
                        size="sm"
                        disabled={data.activeStyleId === selectedStyle.id}
                        className="shrink-0 self-start"
                        onClick={() => {
                          actions.onApplyStyleToWorkspace(selectedStyle);
                          emitCalqueToast({
                            title: `Applied "${selectedStyle.name}" as workspace style`,
                            tone: 'success',
                          });
                        }}
                      >
                        {data.activeStyleId === selectedStyle.id
                          ? 'Active Workspace Style'
                          : 'Set as Workspace Style'}
                      </Button>
                    </div>

                    {/* Live Diagram Specimen Preview */}
                    <div className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-canvas-bg)] p-3 space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-medium text-[var(--velum-ink-muted)]">
                        <span>Live Diagram Specimen</span>
                        <span className="font-mono-tabular">
                          {selectedStyle.defaults.shape.corners} · {selectedStyle.defaults.relationship.connectorStyle}
                        </span>
                      </div>
                      <svg
                        viewBox="0 0 420 116"
                        className="w-full h-[116px] rounded-[7px]"
                        shapeRendering="geometricPrecision"
                        role="img"
                        aria-label={`Live preview of ${selectedStyle.name} visual style`}
                      >
                        <rect
                          x="8"
                          y="8"
                          width="270"
                          height="100"
                          rx={shapeRx}
                          fill={p0.groupFill}
                          stroke={p0.borderOrIcon}
                          strokeOpacity="0.45"
                          strokeWidth="1.25"
                          strokeDasharray={groupDash}
                        />
                        <text
                          x="20"
                          y="24"
                          fontSize="9.5"
                          fontWeight="600"
                          fill="var(--velum-ink-secondary)"
                        >
                          {p0.name} Cluster
                        </text>
                        <rect
                          x="20"
                          y="38"
                          width="102"
                          height="48"
                          rx={shapeRx}
                          fill={p0.shapeFill}
                          stroke={p0.borderOrIcon}
                          strokeWidth={strokeW}
                        />
                        <text
                          x="71"
                          y="60"
                          textAnchor="middle"
                          fontSize="10.5"
                          fontWeight="600"
                          fill="var(--velum-ink)"
                        >
                          API Gateway
                        </text>
                        <text
                          x="71"
                          y="74"
                          textAnchor="middle"
                          fontSize="8.5"
                          fill="var(--velum-ink-muted)"
                        >
                          {p0.name}
                        </text>

                        <rect
                          x="162"
                          y="38"
                          width="102"
                          height="48"
                          rx={shapeRx}
                          fill={p1.shapeFill}
                          stroke={p1.borderOrIcon}
                          strokeWidth={strokeW}
                        />
                        <text
                          x="213"
                          y="60"
                          textAnchor="middle"
                          fontSize="10.5"
                          fontWeight="600"
                          fill="var(--velum-ink)"
                        >
                          Worker Pool
                        </text>
                        <text
                          x="213"
                          y="74"
                          textAnchor="middle"
                          fontSize="8.5"
                          fill="var(--velum-ink-muted)"
                        >
                          {p1.name}
                        </text>

                        <rect
                          x="306"
                          y="38"
                          width="102"
                          height="48"
                          rx={shapeRx}
                          fill={p2.shapeFill}
                          stroke={p2.borderOrIcon}
                          strokeWidth={strokeW}
                        />
                        <text
                          x="357"
                          y="60"
                          textAnchor="middle"
                          fontSize="10.5"
                          fontWeight="600"
                          fill="var(--velum-ink)"
                        >
                          Event Store
                        </text>
                        <text
                          x="357"
                          y="74"
                          textAnchor="middle"
                          fontSize="8.5"
                          fill="var(--velum-ink-muted)"
                        >
                          {p2.name}
                        </text>

                        <path
                          d="M 122 62 L 156 62"
                          fill="none"
                          stroke={p0.borderOrIcon}
                          strokeWidth={selectedStyle.defaults.relationship.lineWidth || 1.5}
                          strokeDasharray={connDash}
                        />
                        <polygon points="154,58 161,62 154,66" fill={p0.borderOrIcon} />
                        <path
                          d={
                            selectedStyle.defaults.relationship.connectorStyle === 'arc'
                              ? 'M 264 62 Q 285 48 300 62'
                              : selectedStyle.defaults.relationship.connectorStyle === 'elbow'
                                ? 'M 264 62 L 282 62 L 282 62 L 300 62'
                                : 'M 264 62 L 300 62'
                          }
                          fill="none"
                          stroke={p1.borderOrIcon}
                          strokeWidth={selectedStyle.defaults.relationship.lineWidth || 1.5}
                          strokeDasharray={connDash}
                        />
                        <polygon points="298,58 305,62 298,66" fill={p1.borderOrIcon} />
                      </svg>
                    </div>

                    <div className="space-y-2 border-t border-[var(--velum-border)] pt-4">
                      <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                        Semantic Palette Roles
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {selectedStyle.palette.map((role, idx) => (
                          <div
                            key={`${role.name}_${idx}`}
                            className="p-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-subtle)] space-y-2"
                          >
                            <div className="text-[12px] font-semibold text-[var(--velum-ink)] truncate">
                              {role.name}
                            </div>
                            <div className="flex items-center gap-2">
                              <span
                                className="w-5 h-5 rounded-[4px] border border-[var(--velum-border-strong)] shrink-0"
                                style={{ backgroundColor: role.borderOrIcon }}
                                title={`Border/Icon: ${role.borderOrIcon}`}
                              />
                              <span
                                className="w-5 h-5 rounded-[4px] border border-[var(--velum-border-strong)] shrink-0"
                                style={{ backgroundColor: role.shapeFill }}
                                title={`Shape Fill: ${role.shapeFill}`}
                              />
                              <span
                                className="w-5 h-5 rounded-[4px] border border-[var(--velum-border-strong)] shrink-0"
                                style={{ backgroundColor: role.groupFill }}
                                title={`Group Fill: ${role.groupFill}`}
                              />
                              <span className="font-mono text-[10px] text-[var(--velum-ink-muted)] truncate">
                                {role.borderOrIcon}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[12px] border-t border-[var(--velum-border)] pt-4">
                      <div className="space-y-1">
                        <div className="font-semibold text-[var(--velum-ink-secondary)]">Shapes</div>
                        <div className="font-mono-tabular tabular-nums text-[11.5px] text-[var(--velum-ink-muted)]">
                          {selectedStyle.defaults.shape.corners} · {selectedStyle.defaults.shape.typeface} ·{' '}
                          {selectedStyle.defaults.shape.borderWidth}px
                        </div>
                      </div>
                      <div className="space-y-1">
                        <div className="font-semibold text-[var(--velum-ink-secondary)]">Groups</div>
                        <div className="font-mono-tabular text-[11.5px] text-[var(--velum-ink-muted)]">
                          {selectedStyle.defaults.group.borderStyle} · {selectedStyle.defaults.group.align}
                        </div>
                      </div>
                      <div className="space-y-1">
                        <div className="font-semibold text-[var(--velum-ink-secondary)]">Connectors</div>
                        <div className="font-mono-tabular text-[11.5px] text-[var(--velum-ink-muted)]">
                          {selectedStyle.defaults.relationship.connectorStyle} ·{' '}
                          {selectedStyle.defaults.relationship.lineStyle}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2 border-t border-[var(--velum-border)] pt-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                          AI Style Brief
                        </span>
                        {draftBrief !== null && (
                          <Button variant="secondary" size="xs" onClick={handleSaveBrief}>
                            Save Brief
                          </Button>
                        )}
                      </div>
                      <Field label="AI Style Brief" labelClassName="sr-only">
                        <Textarea
                          rows={3}
                          value={draftBrief ?? selectedStyle.brief}
                          onChange={(e) => setDraftBrief(e.target.value)}
                          className="bg-[var(--velum-surface)] border-[var(--velum-border-strong)]"
                        />
                      </Field>
                    </div>
                  </div>
                  );
                })()}
              </div>
            )}
          </>
        )}
      </div>
    </AppWorkspaceShell>
  );
}
