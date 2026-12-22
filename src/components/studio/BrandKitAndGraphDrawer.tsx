import React, { useMemo, useState } from 'react';
import type { ExcalidrawElement, SceneDocument, SubAppId } from '../../types/excalidraw';
import {
  type BrandKitConfig,
  type LiveGraphVariable,
  type MasterSymbolEntry,
  type UnifiedGraphState,
  type VariableModeId,
  buildBrandPaletteRamp,
  computeWorkspaceLiveVariables,
  createMasterSymbolFromElement,
  createPortalElementForScene,
  instantiateMasterSymbol,
} from '../../utils/unifiedGraphEngine';
import { createExcalidrawElement } from '../../utils/excalidrawEngine';
import { SUB_APP_DEFINITIONS, resolveSceneSubApp } from '../../utils/subAppEngine';
import { IconCheck, IconClose, IconLink, IconPlus, IconSpark } from '../icons/VelumIcons';
import { CalqueGlidingTabs } from '../ui/VelumPrimitives';

type GraphTab = 'brand' | 'variables' | 'symbols' | 'portals';

export interface BrandKitAndGraphDrawerProps {
  open: boolean;
  onClose: () => void;
  graphState: UnifiedGraphState;
  onUpdateGraphState: (updater: (prev: UnifiedGraphState) => UnifiedGraphState) => void;
  allScenes: SceneDocument[];
  currentStudio: SubAppId;
  selectedElements: ExcalidrawElement[];
  viewportCenter: { x: number; y: number };
  onApplyBrandKitToBoard: (kit: BrandKitConfig, onlyBound: boolean) => void;
  onInsertElements: (elements: ExcalidrawElement[], label: string) => void;
  onPropagateSymbol: (symbol: MasterSymbolEntry) => void;
  onJumpToScene: (sceneId: string) => void;
  onBindVariableToSelection: (template: string) => void;
}

export function BrandKitAndGraphDrawer({
  open,
  onClose,
  graphState,
  onUpdateGraphState,
  allScenes,
  currentStudio,
  selectedElements,
  viewportCenter,
  onApplyBrandKitToBoard,
  onInsertElements,
  onPropagateSymbol,
  onJumpToScene,
  onBindVariableToSelection,
}: BrandKitAndGraphDrawerProps) {
  const [tab, setTab] = useState<GraphTab>('brand');
  const [newVarKey, setNewVarKey] = useState('');
  const [newVarLabel, setNewVarLabel] = useState('');
  const [newVarValue, setNewVarValue] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const activeKit = useMemo(
    () =>
      graphState.brandKits.find((k) => k.id === graphState.activeBrandKitId) ||
      graphState.brandKits[0],
    [graphState.brandKits, graphState.activeBrandKitId]
  );

  const liveVariables = useMemo(
    () => computeWorkspaceLiveVariables(allScenes, activeKit, graphState.customVariables),
    [allScenes, activeKit, graphState.customVariables]
  );

  const paletteRamp = useMemo(
    () => buildBrandPaletteRamp(activeKit.primaryColor),
    [activeKit.primaryColor]
  );

  if (!open) return null;

  const flash = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback((cur) => (cur === msg ? null : cur)), 2400);
  };

  const patchActiveKit = (patch: Partial<BrandKitConfig>) => {
    onUpdateGraphState((prev) => ({
      ...prev,
      brandKits: prev.brandKits.map((k) =>
        k.id === activeKit.id ? { ...k, ...patch } : k
      ),
    }));
  };

  const handleAddCustomVariable = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanKey = newVarKey
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_')
      .replace(/^_+|_+$/g, '');
    if (!cleanKey || !newVarValue.trim()) return;
    const entry: LiveGraphVariable = {
      key: cleanKey,
      label: newVarLabel.trim() || cleanKey.replace(/_/g, ' '),
      value: newVarValue.trim(),
      sourceStudio: 'workspace',
      editable: true,
    };
    onUpdateGraphState((prev) => ({
      ...prev,
      customVariables: [
        ...prev.customVariables.filter((v) => v.key !== cleanKey),
        entry,
      ],
    }));
    setNewVarKey('');
    setNewVarLabel('');
    setNewVarValue('');
    flash(`Added $${cleanKey}`);
  };

  const handleSaveSelectionAsSymbol = () => {
    if (selectedElements.length === 0) return;
    const sym = createMasterSymbolFromElement(selectedElements[0], currentStudio);
    onUpdateGraphState((prev) => ({
      ...prev,
      masterSymbols: [sym, ...prev.masterSymbols].slice(0, 40),
    }));
    flash(`Saved symbol "${sym.name}"`);
  };

  const handleInsertVariableCard = (v: LiveGraphVariable) => {
    const card = createExcalidrawElement({
      type: 'rectangle',
      x: Math.round(viewportCenter.x - 125),
      y: Math.round(viewportCenter.y - 54),
      width: 250,
      height: 108,
      backgroundColor: activeKit.surfaceColor,
      strokeColor: activeKit.primaryColor,
      textColor: activeKit.inkColor,
      fillStyle: 'solid',
      roughness: 0,
      borderRadius: activeKit.cornerRadiusPx,
      shadow: 'subtle',
      fontSize: 15,
      text: `${v.label}\n$${v.key}`,
      name: `Live KPI · ${v.label}`,
      variableBindings: { textTemplate: `${v.label}\n$${v.key}` },
      brandTokenBindings: { fillToken: 'surface', strokeToken: 'primary', textToken: 'ink' },
    });
    onInsertElements([card], `Insert $${v.key} KPI Card`);
    flash(`Inserted live $${v.key} card`);
  };

  const handleEmbedPortal = (target: SceneDocument) => {
    const portalEl = createPortalElementForScene(
      target,
      allScenes,
      activeKit,
      viewportCenter
    );
    onInsertElements([portalEl], `Embed Portal: ${target.title}`);
    onUpdateGraphState((prev) => ({
      ...prev,
      portalLinks: [
        {
          id: `portal_${Date.now().toString(36)}`,
          sourceSceneId: target.id,
          sourceApp: resolveSceneSubApp(target),
          targetSceneId: 'active',
          title: target.title,
          lastSyncedAt: new Date().toISOString(),
        },
        ...prev.portalLinks.filter((p) => p.sourceSceneId !== target.id),
      ].slice(0, 24),
    }));
    flash(`Embedded live portal to "${target.title}"`);
  };

  return (
    <aside
      data-testid="brand-kit-graph-drawer"
      data-side="right"
      aria-label="Unified Brand Kit and Live Graph"
      onPointerDown={(e) => e.stopPropagation()}
      className="oc-floating-paper oc-popover-panel fixed right-3 top-14 bottom-16 z-40 w-[min(24rem,calc(100vw-1.5rem))] rounded-[16px] shadow-[0_18px_48px_rgba(15,23,42,0.22)] flex flex-col overflow-hidden text-[var(--velum-ink)]"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-[var(--velum-border)] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[13px] font-semibold tracking-[-0.01em] truncate">
            Brand Kit &amp; Live Graph
          </div>
          <div className="text-[11px] text-[var(--velum-ink-muted)] truncate">
            Shared tokens, variables, symbols &amp; 8-studio portals
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Brand Kit and Live Graph"
          className="w-7 h-7 rounded-[8px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
        >
          <IconClose size={14} />
        </button>
      </div>

      {/* Tabs */}
      <div className="px-3 py-2 border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/40">
        <CalqueGlidingTabs<GraphTab>
          ariaLabel="Unified Graph Sections"
          value={tab}
          onChange={setTab}
          className="w-full grid grid-cols-4 !p-0.5 !rounded-[8px]"
          buttonClassName="h-7 rounded-[6px] text-[11px]"
          items={[
            { id: 'brand', label: 'Brand Kit', testId: 'graph-tab-brand' },
            { id: 'variables', label: 'Variables', testId: 'graph-tab-variables' },
            { id: 'symbols', label: 'Symbols', testId: 'graph-tab-symbols' },
            { id: 'portals', label: 'Portals', testId: 'graph-tab-portals' },
          ]}
        />
      </div>

      {feedback && (
        <div className="px-3 py-1.5 bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] text-[11px] font-semibold flex items-center gap-1.5 border-b border-[var(--velum-border)]">
          <IconCheck size={12} />
          <span>{feedback}</span>
        </div>
      )}

      {/* Body */}
      <div className="flex-1 overflow-y-auto velum-thin-scroll p-3.5 space-y-4">
        {tab === 'brand' && (
          <>
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                Active Studio Kit
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {graphState.brandKits.map((kit) => {
                  const selected = kit.id === activeKit.id;
                  return (
                    <button
                      key={kit.id}
                      type="button"
                      data-testid={`brand-kit-option-${kit.id}`}
                      onClick={() => {
                        onUpdateGraphState((prev) => ({ ...prev, activeBrandKitId: kit.id }));
                        flash(`Switched to ${kit.name}`);
                      }}
                      className={`w-full p-2.5 rounded-[10px] border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)]/45'
                          : 'border-[var(--velum-border)] hover:border-[var(--velum-border-strong)] bg-[var(--velum-surface)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12px] font-semibold truncate">{kit.name}</span>
                        <span className="flex items-center gap-1 shrink-0">
                          {[kit.primaryColor, kit.secondaryColor, kit.accentColor, kit.surfaceColor].map((c, idx) => (
                            <span
                              key={idx}
                              className="w-3.5 h-3.5 rounded-full border border-black/15"
                              style={{ backgroundColor: c }}
                            />
                          ))}
                        </span>
                      </div>
                      <div className="text-[11px] text-[var(--velum-ink-muted)] mt-0.5 truncate">
                        {kit.headingFont} · {kit.cornerRadiusPx}px radius
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Token Editor */}
            <div className="space-y-2.5 pt-2 border-t border-[var(--velum-border)]">
              <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                Color Tokens &amp; Auto Ramp
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { label: 'Primary', key: 'primaryColor' as const },
                    { label: 'Accent', key: 'accentColor' as const },
                    { label: 'Ink', key: 'inkColor' as const },
                  ]
                ).map((field) => (
                  <label key={field.key} className="space-y-1 text-[11px] font-medium text-[var(--velum-ink-secondary)]">
                    <span className="block">{field.label}</span>
                    <div className="flex items-center gap-1.5 h-8 px-1.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-bg)]">
                      <input
                        type="color"
                        aria-label={`Brand ${field.label} color`}
                        value={activeKit[field.key]}
                        onChange={(e) => patchActiveKit({ [field.key]: e.target.value })}
                        className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent p-0"
                      />
                      <span className="font-mono text-[10.5px] uppercase truncate">{activeKit[field.key]}</span>
                    </div>
                  </label>
                ))}
              </div>

              <div className="grid grid-cols-6 gap-1 pt-0.5">
                {paletteRamp.map((swatch) => (
                  <div key={swatch.step} className="text-center space-y-0.5">
                    <div
                      className="h-5 rounded-[5px] border border-black/10"
                      style={{ backgroundColor: swatch.hex }}
                      title={`${swatch.step}: ${swatch.hex}`}
                    />
                    <div className="font-mono-tabular text-[9.5px] text-[var(--velum-ink-muted)]">{swatch.step}</div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <label className="space-y-1 text-[11px] font-medium text-[var(--velum-ink-secondary)]">
                  <span>Radius ({activeKit.cornerRadiusPx}px)</span>
                  <input
                    type="range"
                    min={0}
                    max={28}
                    value={activeKit.cornerRadiusPx}
                    onChange={(e) => patchActiveKit({ cornerRadiusPx: Number(e.target.value) })}
                    className="velum-slider w-full"
                  />
                </label>
                <label className="space-y-1 text-[11px] font-medium text-[var(--velum-ink-secondary)]">
                  <span>Voice Tone</span>
                  <input
                    type="text"
                    value={activeKit.voiceTone}
                    onChange={(e) => patchActiveKit({ voiceTone: e.target.value })}
                    className="w-full h-7 px-2 rounded-[7px] border border-[var(--velum-border)] bg-[var(--velum-bg)] text-[11px]"
                  />
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-1.5 pt-2 border-t border-[var(--velum-border)]">
              <button
                type="button"
                data-testid="apply-brand-kit-board-btn"
                onClick={() => {
                  onApplyBrandKitToBoard(activeKit, false);
                  flash(`Applied ${activeKit.name} across board`);
                }}
                className="w-full h-8.5 rounded-[9px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[12px] font-semibold cursor-pointer transition-colors"
              >
                Apply Brand Kit to Board
              </button>
              <button
                type="button"
                onClick={() => {
                  onApplyBrandKitToBoard(activeKit, true);
                  flash('Synced bound layers to Brand Kit');
                }}
                className="w-full h-8 rounded-[9px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] text-[11.5px] font-semibold text-[var(--velum-ink-secondary)] cursor-pointer transition-colors"
              >
                Update Bound Token Layers Only
              </button>
            </div>
          </>
        )}

        {tab === 'variables' && (
          <>
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                Variable Mode
              </div>
              <div className="grid grid-cols-4 gap-1">
                {(['light', 'dark', 'high-contrast', 'compact'] as VariableModeId[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      onUpdateGraphState((prev) => ({ ...prev, variableMode: m }));
                      flash(`Mode: ${m}`);
                    }}
                    className={`h-7 rounded-[7px] border text-[10.5px] font-semibold capitalize cursor-pointer ${
                      graphState.variableMode === m
                        ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                        : 'border-[var(--velum-border)] text-[var(--velum-ink-secondary)]'
                    }`}
                  >
                    {m === 'high-contrast' ? 'AA+' : m}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5 pt-2 border-t border-[var(--velum-border)]">
              <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                Live Cross-Studio Tokens
              </div>
              <div className="space-y-1.5">
                {liveVariables.map((v) => (
                  <div
                    key={v.key}
                    className="p-2 rounded-[9px] border border-[var(--velum-border)] bg-[var(--velum-bg)] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <code className="font-mono text-[11px] font-semibold text-[var(--velum-accent)]">
                          ${v.key}
                        </code>
                        <span className="text-[10px] uppercase tracking-[0.04em] text-[var(--velum-ink-muted)]">
                          {v.sourceStudio}
                        </span>
                      </div>
                      <div className="text-[11.5px] font-medium text-[var(--velum-ink)] truncate">
                        {v.value}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {selectedElements.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            onBindVariableToSelection(`$${v.key}`);
                            flash(`Bound $${v.key} to selection`);
                          }}
                          className="h-6.5 px-2 rounded-[6px] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] text-[10.5px] font-semibold cursor-pointer"
                        >
                          Bind
                        </button>
                      )}
                      <button
                        type="button"
                        data-testid={`insert-var-${v.key}`}
                        onClick={() => handleInsertVariableCard(v)}
                        className="h-6.5 px-2 rounded-[6px] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] text-[10.5px] font-semibold cursor-pointer"
                      >
                        + Card
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <form onSubmit={handleAddCustomVariable} className="space-y-2 pt-2 border-t border-[var(--velum-border)]">
              <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                Add Workspace Variable
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  placeholder="key (e.g. q3_goal)"
                  value={newVarKey}
                  onChange={(e) => setNewVarKey(e.target.value)}
                  className="h-7.5 px-2 rounded-[7px] border border-[var(--velum-border)] bg-[var(--velum-bg)] text-[11px] font-mono"
                />
                <input
                  type="text"
                  placeholder="Label"
                  value={newVarLabel}
                  onChange={(e) => setNewVarLabel(e.target.value)}
                  className="h-7.5 px-2 rounded-[7px] border border-[var(--velum-border)] bg-[var(--velum-bg)] text-[11px]"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  placeholder="Live value (e.g. 99.95%)"
                  value={newVarValue}
                  onChange={(e) => setNewVarValue(e.target.value)}
                  className="flex-1 h-7.5 px-2 rounded-[7px] border border-[var(--velum-border)] bg-[var(--velum-bg)] text-[11px]"
                />
                <button
                  type="submit"
                  className="h-7.5 px-3 rounded-[7px] bg-[var(--velum-accent)] text-[var(--velum-on-accent)] text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
                >
                  <IconPlus size={12} />
                  <span>Save</span>
                </button>
              </div>
            </form>
          </>
        )}

        {tab === 'symbols' && (
          <>
            <div className="p-2.5 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/40 space-y-2">
              <div className="text-[11.5px] font-semibold">Master Component Library</div>
              <div className="text-[11px] text-[var(--velum-ink-muted)]">
                Save any styled element as a reusable master symbol and propagate visual changes across instances.
              </div>
              <button
                type="button"
                disabled={selectedElements.length === 0}
                data-testid="save-master-symbol-btn"
                onClick={handleSaveSelectionAsSymbol}
                className="w-full h-8 rounded-[8px] bg-[var(--velum-accent)] disabled:opacity-45 text-[var(--velum-on-accent)] text-[11.5px] font-semibold cursor-pointer disabled:cursor-not-allowed"
              >
                {selectedElements.length > 0
                  ? 'Save Selected Element as Master Symbol'
                  : 'Select an element on canvas first'}
              </button>
            </div>

            {graphState.masterSymbols.length === 0 ? (
              <div className="py-8 text-center text-[11.5px] text-[var(--velum-ink-muted)]">
                No master symbols yet. Select any card, shape, or node and save it here to reuse across studios.
              </div>
            ) : (
              <div className="space-y-1.5">
                {graphState.masterSymbols.map((sym) => (
                  <div
                    key={sym.id}
                    className="p-2.5 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-bg)] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[12px] font-semibold truncate">{sym.name}</div>
                        <div className="text-[10.5px] text-[var(--velum-ink-muted)]">
                          {sym.category} · {SUB_APP_DEFINITIONS[sym.sourceStudio].name}
                        </div>
                      </div>
                      <span
                        className="w-4 h-4 rounded border border-black/15 shrink-0"
                        style={{
                          backgroundColor:
                            sym.templateElement.backgroundColor === 'transparent'
                              ? sym.templateElement.strokeColor
                              : sym.templateElement.backgroundColor,
                        }}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const inst = instantiateMasterSymbol(sym, viewportCenter);
                          onInsertElements([inst], `Insert Symbol: ${sym.name}`);
                          flash(`Inserted "${sym.name}" instance`);
                        }}
                        className="h-7 rounded-[7px] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] text-[11px] font-semibold cursor-pointer"
                      >
                        Insert Instance
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onPropagateSymbol(sym);
                          flash(`Propagated "${sym.name}"`);
                        }}
                        className="h-7 rounded-[7px] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] text-[11px] font-semibold cursor-pointer"
                      >
                        Sync Instances
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {tab === 'portals' && (
          <>
            <div className="text-[11px] text-[var(--velum-ink-muted)]">
              Embed any Calque studio board as a bi-directional Live Portal card on your canvas, or jump straight to its source studio.
            </div>
            <div className="space-y-1.5">
              {allScenes
                .filter((s) => !s.isTrashed)
                .slice(0, 20)
                .map((s) => {
                  const appId = resolveSceneSubApp(s);
                  const appDef = SUB_APP_DEFINITIONS[appId];
                  const activeCount = s.elements.filter((e) => !e.isDeleted).length;
                  return (
                    <div
                      key={s.id}
                      className="p-2.5 rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-bg)] flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-[12px] font-semibold truncate">{s.title}</div>
                        <div className="text-[10.5px] text-[var(--velum-ink-muted)] truncate">
                          {appDef.name} · {activeCount} elements
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleEmbedPortal(s)}
                          title="Embed as Live Portal card"
                          className="h-7 px-2 rounded-[7px] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <IconLink size={11} />
                          <span>Embed</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onJumpToScene(s.id)}
                          className="h-7 px-2 rounded-[7px] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] text-[11px] font-semibold cursor-pointer"
                        >
                          Open
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>
          </>
        )}
      </div>

      {/* Footer note */}
      <div className="px-3.5 py-2 border-t border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/35 flex items-center justify-between text-[10.5px] text-[var(--velum-ink-muted)]">
        <span className="inline-flex items-center gap-1">
          <IconSpark size={11} className="text-[var(--velum-accent)]" />
          Synced across all 8 studios
        </span>
        <span className="font-mono-tabular">{graphState.masterSymbols.length} symbols</span>
      </div>
    </aside>
  );
}
