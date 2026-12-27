/**
 * Calque Atelier v2.0 — Interactive Rich Object Showcase Layer.
 *
 * Composes all 6 Atelier canvas object primitives (DocPreviewCard, TaskCards,
 * MetricChartCards, LinkEmbedCard, RoadmapMatrix, and DetailInspector) in an
 * airy Swiss drafting layout matching the Team Meeting x Launch Board standard.
 *
 * Strictly zero hardcoded hexes. All sample objects are explicitly labeled
 * `Template preview` per AGENTS.md (never fake live teammates or telemetry).
 */

import * as React from 'react';
import { createPortal } from 'react-dom';
import { Layers, Plus, Sparkles, X } from 'lucide-react';
import { cn } from '../../utils/cn';
import {
  buildHuddleShowcaseObjects,
  createAtelierTaskCard,
  type AtelierCanvasObject,
  type AtelierDetailInspectorData,
  type AtelierDocCardData,
  type AtelierLinkCardData,
  type AtelierMetricChartData,
  type AtelierRoadmapMatrixData,
  type AtelierTaskCardData,
  type AtelierTaskStatus,
} from '../../utils/atelierObjectTypes';
import {
  AtelierDetailInspectorCard,
  AtelierDocPreviewCard,
  AtelierLinkEmbedCard,
  AtelierMetricChartCard,
  AtelierRoadmapMatrix,
  AtelierTaskCard,
} from './AtelierObjectCards';
import { SelectionContextBar } from './SelectionContextBar';

export interface AtelierObjectBoardLayerProps {
  open: boolean;
  onClose: () => void;
  onAskAi?: (contextText?: string) => void;
  aiOpen?: boolean;
  onPushTaskToPlan?: (task: AtelierTaskCardData | AtelierDetailInspectorData) => Promise<void>;
  className?: string;
}

export function AtelierObjectBoardLayer({
  open,
  onClose,
  onAskAi,
  aiOpen = false,
  onPushTaskToPlan,
  className,
}: AtelierObjectBoardLayerProps) {
  const [objects, setObjects] = React.useState<AtelierCanvasObject[]>(() =>
    buildHuddleShowcaseObjects()
  );
  const [selectedId, setSelectedId] = React.useState<string | null>('hud_showcase_task_1');
  const [inspectorOpen, setInspectorOpen] = React.useState(false);
  const [pushBusy, setPushBusy] = React.useState(false);
  const [statusNote, setStatusNote] = React.useState<string | null>(null);

  if (!open) return null;

  const selectedObj = objects.find((o) => o.id === selectedId) ?? null;

  const docObj = objects.find((o) => o.data.kind === 'doc-card');
  const chartObjs = objects.filter((o) => o.data.kind === 'metric-chart-card');
  const linkObj = objects.find((o) => o.data.kind === 'link-card');
  const taskObjs = objects.filter((o) => o.data.kind === 'task-card');
  const matrixObj = objects.find((o) => o.data.kind === 'roadmap-matrix');

  const updateTaskStatus = (id: string, nextStatus: AtelierTaskStatus) => {
    setObjects((prev) =>
      prev.map((obj) => {
        if (obj.id !== id) return obj;
        if (obj.data.kind === 'task-card') {
          return { ...obj, data: { ...obj.data, status: nextStatus } };
        }
        return obj;
      })
    );
  };

  const addActionTask = () => {
    const newTask = createAtelierTaskCard(
      {
        breadcrumb: 'Sprint › Action item',
        title: 'Confirm Q2 rollout owners',
        status: 'todo',
        priority: 'medium',
        dueDate: 'Jun 08',
        isTemplatePreview: true,
      },
      { id: `hud_task_${Date.now()}` }
    );
    setObjects((prev) => [...prev, newTask]);
    setSelectedId(newTask.id);
    setInspectorOpen(true);
  };

  const handleDeleteSelected = () => {
    if (!selectedObj) return;
    setObjects((prev) => prev.filter((o) => o.id !== selectedObj.id));
    setSelectedId(null);
    setInspectorOpen(false);
  };

  const handleDuplicateSelected = () => {
    if (!selectedObj) return;
    const copy: AtelierCanvasObject = {
      ...selectedObj,
      id: `${selectedObj.id}_copy_${Date.now()}`,
    };
    setObjects((prev) => [...prev, copy]);
    setSelectedId(copy.id);
  };

  const inspectorData: AtelierDetailInspectorData | null =
    selectedObj && selectedObj.data.kind === 'task-card'
      ? {
          kind: 'detail-inspector',
          title: selectedObj.data.title,
          status: selectedObj.data.status,
          priority: selectedObj.data.priority,
          assignee: selectedObj.data.assignee,
          dueDate: selectedObj.data.dueDate,
          externalKey: selectedObj.data.externalKey,
          isTemplatePreview: selectedObj.data.isTemplatePreview,
        }
      : null;

  return (
    <div
      data-testid="atelier-showcase-board"
      onPointerDown={(e) => e.stopPropagation()}
      className={cn(
        'at-dot-grid absolute inset-0 z-20 overflow-y-auto px-4 sm:pl-[76px] sm:pr-6 lg:pl-[80px] lg:pr-8 pt-[68px] sm:pt-[76px] pb-[124px]',
        className
      )}
    >
      {/* Clean top context row */}
      <div className="max-w-[1320px] mx-auto flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className="w-7 h-7 inline-flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'var(--at-surface)',
              boxShadow: 'var(--at-sh-card)',
              borderRadius: 'var(--at-r-sm)',
            }}
          >
            <Layers className="w-4 h-4 text-[var(--at-ink)]" strokeWidth={1.7} />
          </span>
          <div className="min-w-0">
            <h2 className="text-[20px] font-semibold tracking-[-0.02em] leading-[1.25] text-[var(--at-ink)] truncate">
              Team Meeting &amp; Launch Board
            </h2>
            <p className="text-[12px] text-[var(--at-ink-muted)] truncate">
              Template preview · Interactive rich canvas cards
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {selectedObj && (
            <SelectionContextBar
              typeLabel={
                selectedObj.data.kind === 'task-card'
                  ? 'Task card'
                  : selectedObj.data.kind === 'doc-card'
                    ? 'Doc card'
                    : selectedObj.data.kind === 'metric-chart-card'
                      ? 'Chart card'
                      : selectedObj.data.kind === 'link-card'
                        ? 'Link card'
                        : 'Matrix'
              }
              status={
                selectedObj.data.kind === 'task-card'
                  ? selectedObj.data.status
                  : undefined
              }
              onCycleStatus={
                selectedObj.data.kind === 'task-card'
                  ? () => {
                      const taskData = selectedObj.data as AtelierTaskCardData;
                      const order: AtelierTaskStatus[] = ['todo', 'in_progress', 'review', 'blocked', 'done'];
                      const next = order[(order.indexOf(taskData.status) + 1) % order.length];
                      updateTaskStatus(selectedObj.id, next);
                    }
                  : undefined
              }
              onAskAi={() =>
                onAskAi?.(
                  selectedObj.data.kind === 'roadmap-matrix'
                    ? selectedObj.data.title
                    : selectedObj.data.title
                )
              }
              onDuplicate={handleDuplicateSelected}
              onDelete={handleDeleteSelected}
              className="hidden xl:inline-flex"
            />
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Return to freeform canvas"
            data-testid="atelier-showcase-close-btn"
            className="at-btn-ghost at-focus-ring h-9 px-3 inline-flex items-center gap-1.5 border border-[var(--at-border-strong)] bg-[var(--at-surface)]"
          >
            <X className="w-4 h-4" strokeWidth={1.7} />
            <span className="text-[13px]">Canvas</span>
          </button>
        </div>
      </div>

      {statusNote && (
        <div
          role="status"
          className="max-w-[1320px] mx-auto mb-4 px-3 py-2 text-[12px] font-medium bg-[var(--at-surface)] border border-[var(--at-border-strong)] text-[var(--at-ink)] flex items-center justify-between gap-2"
          style={{ borderRadius: 'var(--at-r-sm)' }}
        >
          <span>{statusNote}</span>
          <button
            type="button"
            aria-label="Dismiss message"
            onClick={() => setStatusNote(null)}
            className="at-btn-ghost w-6 h-6 inline-flex items-center justify-center"
          >
            <X className="w-3.5 h-3.5" strokeWidth={1.7} />
          </button>
        </div>
      )}

      {/* Main Swiss 3-column spatial composition (Image 1 Miro x Image 2 ClickUp) */}
      <div className="max-w-[1320px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Column 1: Project brief + Helpful links */}
        <section className="lg:col-span-3 flex flex-col gap-5 min-w-0">
          <div className="flex flex-col gap-2.5 min-w-0">
            <h3 className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--at-ink)]">
              Project brief
            </h3>
            {docObj && (
              <AtelierDocPreviewCard
                data={docObj.data as AtelierDocCardData}
                selected={selectedId === docObj.id}
                onSelect={() => {
                  setSelectedId(docObj.id);
                  setInspectorOpen(false);
                }}
              />
            )}
          </div>

          <div className="flex flex-col gap-2.5 min-w-0">
            <h3 className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--at-ink)]">
              Helpful links
            </h3>
            {chartObjs[0] && (
              <AtelierMetricChartCard
                data={chartObjs[0].data as AtelierMetricChartData}
                selected={selectedId === chartObjs[0].id}
                onSelect={() => {
                  setSelectedId(chartObjs[0].id);
                  setInspectorOpen(false);
                }}
              />
            )}
            {linkObj && (
              <AtelierLinkEmbedCard
                data={linkObj.data as AtelierLinkCardData}
                selected={selectedId === linkObj.id}
                onSelect={() => {
                  setSelectedId(linkObj.id);
                  setInspectorOpen(false);
                }}
              />
            )}
          </div>
        </section>

        {/* Column 2: Matte pastel brainstorm ideas + Action items */}
        <section className="lg:col-span-4 flex flex-col gap-5 min-w-0">
          <div className="flex flex-col gap-2.5 min-w-0">
            <h3 className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--at-ink)]">
              Brainstorm ideas
            </h3>
            <div className="grid grid-cols-2 gap-3">
              {[
                { id: 'n1', text: 'Zero-downtime migration shipped ahead of plan', bg: '--at-pastel-sage-bg', ink: '--at-pastel-sage-ink' },
                { id: 'n2', text: 'Add visual previews on board share cards', bg: '--at-pastel-butter-bg', ink: '--at-pastel-butter-ink' },
                { id: 'n3', text: 'Shorten first-run onboarding checklist', bg: '--at-pastel-sky-bg', ink: '--at-pastel-sky-ink' },
                { id: 'n4', text: 'Ship facilitator timer sync and blind votes', bg: '--at-pastel-periwinkle-bg', ink: '--at-pastel-periwinkle-ink' },
              ].map((note) => (
                <div
                  key={note.id}
                  style={{
                    backgroundColor: `var(${note.bg})`,
                    color: `var(${note.ink})`,
                    borderRadius: 'var(--at-r-md)',
                  }}
                  className="p-4 min-h-[112px] flex items-center text-[13px] font-medium leading-[1.45]"
                >
                  {note.text}
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2.5 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--at-ink)]">
                Action items
              </h3>
              <button
                type="button"
                onClick={addActionTask}
                className="at-btn-ghost at-focus-ring h-8 px-2.5 inline-flex items-center gap-1 text-[12px] text-[var(--at-ink-2)]"
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={1.8} />
                Add task
              </button>
            </div>
            <div className="flex flex-col gap-2.5">
              {taskObjs.map((obj) => (
                <AtelierTaskCard
                  key={obj.id}
                  data={obj.data as AtelierTaskCardData}
                  selected={selectedId === obj.id}
                  onSelect={() => {
                    setSelectedId(obj.id);
                    setInspectorOpen(true);
                  }}
                  onStatusChange={(next) => updateTaskStatus(obj.id, next)}
                />
              ))}
            </div>
          </div>
        </section>

        {/* Column 3: Q1 Project plan matrix + second latency chart + optional Detail Inspector */}
        <section className="lg:col-span-5 flex flex-col gap-5 min-w-0">
          <div className="flex flex-col gap-2.5 min-w-0">
            <h3 className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--at-ink)]">
              Project plan
            </h3>
            {matrixObj && (
              <AtelierRoadmapMatrix
                data={matrixObj.data as AtelierRoadmapMatrixData}
                selected={selectedId === matrixObj.id}
                onSelect={() => {
                  setSelectedId(matrixObj.id);
                  setInspectorOpen(false);
                }}
              />
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
            {chartObjs[1] && (
              <AtelierMetricChartCard
                data={chartObjs[1].data as AtelierMetricChartData}
                selected={selectedId === chartObjs[1].id}
                onSelect={() => {
                  setSelectedId(chartObjs[1].id);
                  setInspectorOpen(false);
                }}
              />
            )}

            {!inspectorOpen && (
              <button
                type="button"
                onClick={() => onAskAi?.('Summarize this board and highlight owners and risks')}
                className="at-card at-focus-ring p-4 flex flex-col items-start gap-2 text-left cursor-pointer hover:bg-[var(--at-surface-sub)]"
              >
                <span
                  className="w-7 h-7 inline-flex items-center justify-center"
                  style={{
                    backgroundColor: 'var(--at-accent-soft)',
                    color: 'var(--at-accent)',
                    borderRadius: 'var(--at-r-sm)',
                  }}
                >
                  <Sparkles className="w-4 h-4" strokeWidth={1.75} />
                </span>
                <span className="text-[14px] font-semibold text-[var(--at-ink)]">
                  Ask Calque AI
                </span>
                <span className="text-[12px] leading-[1.45] text-[var(--at-ink-muted)]">
                  Summarize themes, convert stickies into tasks, or find blockers in this plan.
                </span>
              </button>
            )}
          </div>
        </section>
      </div>

      {/* Floating Structured Detail Inspector Card — hidden when AI popover is open to prevent stacking */}
      {inspectorOpen && !aiOpen && inspectorData && typeof document !== 'undefined'
        ? createPortal(
            <div className="workshop-calm-studio calque-atelier fixed bottom-[64px] right-3 sm:right-6 z-50 w-[312px] max-w-[calc(100vw-24px)] max-h-[calc(100vh-148px)] overflow-y-auto pointer-events-auto">
              <AtelierDetailInspectorCard
                data={inspectorData}
                onClose={() => setInspectorOpen(false)}
                onUpdate={(patch) => {
                  if (!selectedObj) return;
                  setObjects((prev) =>
                    prev.map((obj) =>
                      obj.id === selectedObj.id && obj.data.kind === 'task-card'
                        ? {
                            ...obj,
                            data: {
                              ...obj.data,
                              title: patch.title ?? obj.data.title,
                              status: patch.status ?? obj.data.status,
                              priority: patch.priority ?? obj.data.priority,
                            },
                          }
                        : obj
                    )
                  );
                }}
                pushBusy={pushBusy}
                onPushToPlan={
                  onPushTaskToPlan
                    ? async () => {
                        setPushBusy(true);
                        try {
                          await onPushTaskToPlan(inspectorData);
                          setStatusNote(`Pushed "${inspectorData.title}" to Plan.`);
                        } catch (err) {
                          setStatusNote(
                            err instanceof Error ? err.message : 'Unable to push task to Plan.'
                          );
                        } finally {
                          setPushBusy(false);
                        }
                      }
                    : undefined
                }
              />
            </div>,
            document.body
          )
        : null}
    </div>
  );
}
