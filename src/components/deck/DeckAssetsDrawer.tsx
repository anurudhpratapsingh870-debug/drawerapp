import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Blocks,
  BookmarkPlus,
  GitBranch,
  LayoutTemplate,
  Palette,
  Plus,
  Search,
  Shapes,
  Trash2,
  X,
} from 'lucide-react';
import type { DeckCanvasElement, DeckChartType, DeckSlide, DeckState } from '../../utils/deckEngine';
import {
  DECK_DIAGRAM_CATALOG,
  type DeckDiagramId,
  buildDeckDiagramElements,
} from '../../utils/deckDiagrams';
import {
  BUILT_IN_DECK_COMPONENTS,
  type ReusableDeckComponent,
  deleteCustomDeckComponent,
  instantiateDeckComponent,
  loadCustomDeckComponents,
  saveSelectionAsComponent,
} from '../../utils/deckComponents';
import {
  DECK_TEMPLATE_COLLECTIONS,
  adaptSlideToDeckStyle,
} from '../../utils/deckTemplates';
import {
  type NamedDeckBrandKit,
  applyBrandKitToDeckState,
  loadNamedBrandKits,
  saveNamedBrandKits,
} from '../../utils/deckBrandKits';
import { DeckScaledSlideThumb } from './DeckScaledSlideThumb';
import { Button, Input } from '../ui';

export type DeckAssetsTab = 'templates' | 'diagrams' | 'charts' | 'blocks' | 'brand';

interface DeckAssetsDrawerProps {
  open: boolean;
  initialTab?: DeckAssetsTab;
  deckState: DeckState;
  activeSlide: DeckSlide;
  selectedElements: DeckCanvasElement[];
  canvasWidth: number;
  canvasHeight: number;
  onClose: () => void;
  onInsertElements: (elements: DeckCanvasElement[], label: string) => void;
  onInsertChart: (chartType: DeckChartType) => void;
  onInsertSlideFromTemplate: (slide: DeckSlide, matchStyle: boolean) => void;
  onApplyDeckState: (next: DeckState, label: string) => void;
  onNotify: (msg: string) => void;
}

const CHART_CARDS: { id: DeckChartType; label: string; desc: string }[] = [
  { id: 'bar', label: 'Column / Bar', desc: 'Compare categories side by side' },
  { id: 'stacked_bar', label: 'Stacked Bar', desc: 'Show composition across totals' },
  { id: 'line', label: 'Line Trend', desc: 'Track progress over time' },
  { id: 'area', label: 'Area Chart', desc: 'Highlight volume over a trend' },
  { id: 'pie', label: 'Pie Chart', desc: 'Proportional parts of a whole' },
  { id: 'donut', label: 'Donut Chart', desc: 'Shares with a KPI center readout' },
  { id: 'scatter', label: 'Scatter Plot', desc: 'Correlate series distributions' },
  { id: 'radar', label: 'Radar / Spider', desc: 'Compare multi-axis strengths' },
  { id: 'funnel', label: 'Conversion Funnel', desc: 'Step-down pipeline percentages' },
  { id: 'waterfall', label: 'Waterfall', desc: 'Cumulative bridge from start to end' },
];

export function DeckAssetsDrawer({
  open,
  initialTab = 'templates',
  deckState,
  activeSlide,
  selectedElements,
  canvasWidth,
  canvasHeight,
  onClose,
  onInsertElements,
  onInsertChart,
  onInsertSlideFromTemplate,
  onApplyDeckState,
  onNotify,
}: DeckAssetsDrawerProps) {
  const [tab, setTab] = useState<DeckAssetsTab>(initialTab);
  const [query, setQuery] = useState('');
  const [matchStyle, setMatchStyle] = useState(true);
  const [customBlocks, setCustomBlocks] = useState<ReusableDeckComponent[]>(() => loadCustomDeckComponents());
  const [newBlockName, setNewBlockName] = useState('');
  const [brandKits, setBrandKits] = useState<NamedDeckBrandKit[]>(() => loadNamedBrandKits());
  const [newKitName, setNewKitName] = useState('');
  const [newKitAccent, setNewKitAccent] = useState('#3b4be0');
  const [expandedTplId, setExpandedTplId] = useState<string | null>(DECK_TEMPLATE_COLLECTIONS[0]?.id || null);

  const q = query.trim().toLowerCase();

  const filteredTemplates = useMemo(
    () =>
      DECK_TEMPLATE_COLLECTIONS.filter(
        (t) => !q || t.label.toLowerCase().includes(q) || t.category.toLowerCase().includes(q) || t.description.toLowerCase().includes(q)
      ),
    [q]
  );

  const filteredDiagrams = useMemo(
    () =>
      DECK_DIAGRAM_CATALOG.filter(
        (d) => !q || d.label.toLowerCase().includes(q) || d.category.toLowerCase().includes(q) || d.description.toLowerCase().includes(q)
      ),
    [q]
  );

  const allBlocks = useMemo(
    () =>
      [...customBlocks, ...BUILT_IN_DECK_COMPONENTS].filter(
        (b) => !q || b.name.toLowerCase().includes(q) || b.category.toLowerCase().includes(q)
      ),
    [customBlocks, q]
  );

  if (!open) return null;

  const baseZ = (activeSlide.elements?.length || 0) + 2;

  const navTabs: { id: DeckAssetsTab; label: string; icon: React.ReactNode }[] = [
    { id: 'templates', label: 'Templates', icon: <LayoutTemplate className="w-3.5 h-3.5" /> },
    { id: 'diagrams', label: 'Diagrams', icon: <GitBranch className="w-3.5 h-3.5" /> },
    { id: 'charts', label: 'Charts', icon: <BarChart3 className="w-3.5 h-3.5" /> },
    { id: 'blocks', label: 'Blocks', icon: <Blocks className="w-3.5 h-3.5" /> },
    { id: 'brand', label: 'Brand', icon: <Palette className="w-3.5 h-3.5" /> },
  ];

  const handleSaveSelectedAsBlock = () => {
    if (!selectedElements.length) {
      onNotify('Select one or more canvas objects first');
      return;
    }
    const name = newBlockName.trim() || `Saved Block ${customBlocks.length + 1}`;
    const next = saveSelectionAsComponent(name, selectedElements, 'Custom');
    setCustomBlocks(next);
    setNewBlockName('');
    onNotify(`Saved "${name}" to Blocks`);
  };

  const handleCreateBrandKit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newKitName.trim();
    if (!name) return;
    const entry: NamedDeckBrandKit = {
      id: `bk_${Date.now().toString(36)}`,
      name,
      logoLabel: name.toUpperCase().slice(0, 10),
      footerText: `${name} · Presentation`,
      accentColor: newKitAccent,
      secondaryColor: '#181a1f',
      palette: [newKitAccent, '#181a1f', '#f3f3ef', '#15803d', '#d97706'],
      headingFont: deckState.brandKit.headingFont,
      bodyFont: 'DM Sans',
      locked: false,
    };
    const next = [entry, ...brandKits];
    setBrandKits(next);
    saveNamedBrandKits(next);
    setNewKitName('');
    onNotify(`Created brand kit "${name}"`);
  };

  return (
    <aside
      data-testid="deck-assets-drawer"
      aria-label="Creative asset library"
      className="w-[292px] max-w-[85vw] h-full shrink-0 border-r border-[var(--velum-border)] bg-[var(--velum-surface)] flex flex-col overflow-hidden z-20"
    >
      <div className="h-10 px-3 border-b border-[var(--velum-border)] flex items-center justify-between gap-2 shrink-0">
        <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--velum-ink)]">
          <Shapes className="w-3.5 h-3.5 text-[var(--velum-accent-brand)]" />
          <span>Creative library</span>
        </span>
        <button
          type="button"
          aria-label="Close creative library"
          onClick={onClose}
          className="h-6 w-6 rounded-[6px] hover:bg-[var(--velum-surface-muted)] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Category tabs — fit all 5 cleanly without horizontal clipping */}
      <div className="px-1.5 py-1.5 border-b border-[var(--velum-border)] grid grid-cols-5 gap-0.5 shrink-0" role="tablist" aria-label="Asset categories">
        {navTabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            data-testid={`deck-assets-tab-${t.id}`}
            onClick={() => setTab(t.id)}
            className={`h-10 px-1 rounded-[6px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
              tab === t.id
                ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]'
                : 'text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {tab !== 'brand' && (
        <div className="px-2.5 pt-2.5 pb-1 shrink-0">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              type="search"
              aria-label={`Search ${tab}`}
              placeholder={`Search ${tab}…`}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="h-8 min-h-[32px] pl-8 text-[12px]"
            />
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto velum-thin-scroll p-2.5 space-y-2.5">
        {tab === 'templates' && (
          <>
            <label className="flex items-center justify-between gap-2 px-1 py-0.5 text-[11.5px] text-[var(--velum-ink-secondary)] cursor-pointer">
              <span>Match active deck brand &amp; fonts</span>
              <input
                type="checkbox"
                checked={matchStyle}
                onChange={(e) => setMatchStyle(e.target.checked)}
                className="accent-[var(--velum-accent-brand)]"
              />
            </label>
            {filteredTemplates.map((col) => {
              const isOpen = expandedTplId === col.id;
              return (
                <div key={col.id} className="rounded-[9px] border border-[var(--velum-border)] bg-[var(--velum-bg)]/40 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setExpandedTplId(isOpen ? null : col.id)}
                    className="w-full p-2 text-left space-y-1.5 cursor-pointer hover:bg-[var(--velum-surface-muted)]/60 transition-colors"
                  >
                    <div className="rounded-[6px] overflow-hidden border border-[var(--velum-border)]">
                      <DeckScaledSlideThumb slide={col.slides[0]} canvasWidth={1280} canvasHeight={720} />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12.5px] font-semibold text-[var(--velum-ink)] truncate">{col.label}</span>
                      <span className="text-[10.5px] text-[var(--velum-ink-muted)] tabular-nums shrink-0">{col.slides.length}p</span>
                    </div>
                    <div className="text-[11px] text-[var(--velum-ink-muted)]">{col.category} · Click to browse pages</div>
                  </button>
                  {isOpen && (
                    <div className="p-2 pt-0 grid grid-cols-2 gap-1.5 border-t border-[var(--velum-border)]/70">
                      {col.slides.map((sl, idx) => (
                        <button
                          key={sl.id}
                          type="button"
                          title={`Insert slide ${idx + 1}: ${sl.title}`}
                          onClick={() => {
                            const toInsert = matchStyle
                              ? adaptSlideToDeckStyle(sl, deckState)
                              : ({ ...JSON.parse(JSON.stringify(sl)), id: `sl_${Date.now().toString(36)}_${idx}` } as DeckSlide);
                            onInsertSlideFromTemplate(toInsert, matchStyle);
                          }}
                          className="rounded-[5px] overflow-hidden border border-[var(--velum-border)] hover:border-[var(--velum-accent-brand)] cursor-pointer transition-colors group"
                        >
                          <DeckScaledSlideThumb slide={sl} canvasWidth={1280} canvasHeight={720} />
                          <div className="px-1 py-0.5 text-[10px] text-[var(--velum-ink-muted)] truncate bg-[var(--velum-surface)] group-hover:text-[var(--velum-accent-brand)]">
                            {idx + 1}. {sl.title}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </>
        )}

        {tab === 'diagrams' && (
          <div className="space-y-2">
            {filteredDiagrams.map((d) => (
              <button
                key={d.id}
                type="button"
                data-testid={`deck-insert-diagram-${d.id}`}
                onClick={() => onInsertElements(buildDeckDiagramElements(d.id as DeckDiagramId, canvasWidth, canvasHeight, baseZ), `Inserted ${d.label}`)}
                className="w-full text-left p-2.5 rounded-[9px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent-brand)] hover:bg-[var(--velum-accent-brand-soft)]/30 cursor-pointer transition-colors space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-semibold text-[var(--velum-ink)]">{d.label}</span>
                  <span className="text-[10.5px] px-1.5 py-0.5 rounded bg-[var(--velum-surface-muted)] text-[var(--velum-ink-muted)]">{d.category}</span>
                </div>
                <p className="text-[11.5px] text-[var(--velum-ink-muted)] leading-snug">{d.description}</p>
              </button>
            ))}
          </div>
        )}

        {tab === 'charts' && (
          <div className="grid grid-cols-1 gap-1.5">
            {CHART_CARDS.filter((c) => !q || c.label.toLowerCase().includes(q) || c.desc.toLowerCase().includes(q)).map((c) => (
              <button
                key={c.id}
                type="button"
                data-testid={`deck-insert-chart-${c.id}`}
                onClick={() => onInsertChart(c.id)}
                className="w-full text-left px-3 py-2 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:border-[var(--velum-accent-brand)] cursor-pointer transition-colors flex items-center gap-2.5"
              >
                <BarChart3 className="w-4 h-4 text-[var(--velum-accent-brand)] shrink-0" />
                <div className="min-w-0">
                  <div className="text-[12.5px] font-medium text-[var(--velum-ink)] truncate">{c.label}</div>
                  <div className="text-[11px] text-[var(--velum-ink-muted)] truncate">{c.desc}</div>
                </div>
              </button>
            ))}
          </div>
        )}

        {tab === 'blocks' && (
          <div className="space-y-2.5">
            <div className="rounded-[9px] border border-dashed border-[var(--velum-border-strong)] p-2.5 space-y-2 bg-[var(--velum-bg)]/40">
              <div className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
                Save selection as reusable block
              </div>
              <div className="flex items-center gap-1.5">
                <Input
                  value={newBlockName}
                  placeholder="Block name…"
                  onChange={(e) => setNewBlockName(e.target.value)}
                  className="h-7 min-h-[28px] text-[12px]"
                />
                <Button variant="secondary" size="xs" onClick={handleSaveSelectedAsBlock}>
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  <span>Save</span>
                </Button>
              </div>
            </div>
            <div className="space-y-1.5">
              {allBlocks.map((b) => (
                <div
                  key={b.id}
                  className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-2.5 flex items-center justify-between gap-2 hover:border-[var(--velum-border-strong)]"
                >
                  <button
                    type="button"
                    data-testid={`deck-insert-block-${b.id}`}
                    onClick={() => onInsertElements(instantiateDeckComponent(b, 180, 140, baseZ), `Inserted ${b.name}`)}
                    className="min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <div className="text-[12.5px] font-medium text-[var(--velum-ink)] truncate">{b.name}</div>
                    <div className="text-[11px] text-[var(--velum-ink-muted)] tabular-nums">
                      {b.category} · {b.elements.length} layers
                    </div>
                  </button>
                  {!b.builtIn && (
                    <button
                      type="button"
                      aria-label={`Delete block ${b.name}`}
                      onClick={() => setCustomBlocks(deleteCustomDeckComponent(b.id))}
                      className="h-6 w-6 rounded hover:bg-[var(--velum-danger)]/10 text-[var(--velum-danger)] flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'brand' && (
          <div className="space-y-3">
            <form onSubmit={handleCreateBrandKit} className="rounded-[9px] border border-[var(--velum-border)] p-2.5 space-y-2 bg-[var(--velum-bg)]/40">
              <div className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">New brand kit</div>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  aria-label="Brand kit accent color"
                  value={newKitAccent}
                  onChange={(e) => setNewKitAccent(e.target.value)}
                  className="h-7 w-7 rounded border border-[var(--velum-border)] cursor-pointer shrink-0 bg-transparent p-0"
                />
                <Input
                  value={newKitName}
                  placeholder="Client or org name…"
                  onChange={(e) => setNewKitName(e.target.value)}
                  className="h-7 min-h-[28px] text-[12px]"
                />
                <Button type="submit" variant="secondary" size="xs">
                  <Plus className="w-3.5 h-3.5" />
                </Button>
              </div>
            </form>
            {brandKits.map((kit) => (
              <div key={kit.id} className="rounded-[9px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {kit.logoDataUrl && (
                      <img src={kit.logoDataUrl} alt="" className="w-7 h-7 rounded-[5px] object-contain border border-[var(--velum-border)] bg-white shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="text-[12.5px] font-semibold text-[var(--velum-ink)] truncate">{kit.name}</div>
                      <div className="text-[11px] text-[var(--velum-ink-muted)] truncate">{kit.bodyFont} · {kit.headingFont}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <label className="h-6 px-1.5 rounded-[5px] border border-[var(--velum-border)] hover:border-[var(--velum-border-strong)] text-[10.5px] text-[var(--velum-ink-secondary)] inline-flex items-center cursor-pointer" title="Upload brand logo">
                      Logo
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(ev) => {
                          const file = ev.target.files?.[0];
                          ev.target.value = '';
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = () => {
                            const url = String(reader.result || '');
                            const updated = brandKits.map((bk) => (bk.id === kit.id ? { ...bk, logoDataUrl: url } : bk));
                            setBrandKits(updated);
                            saveNamedBrandKits(updated);
                            onNotify(`Updated logo for "${kit.name}"`);
                          };
                          reader.readAsDataURL(file);
                        }}
                      />
                    </label>
                    <Button
                      variant="secondary"
                      size="xs"
                      onClick={() => onApplyDeckState(applyBrandKitToDeckState(deckState, kit), `Applied "${kit.name}" brand kit`)}
                    >
                      Apply
                    </Button>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {kit.palette.map((hex, i) => (
                    <span
                      key={`${kit.id}-${i}`}
                      className="h-4 flex-1 rounded-[4px] border border-black/10"
                      style={{ backgroundColor: hex }}
                      title={hex}
                    />
                  ))}
                </div>
                {kit.voiceNotes && <p className="text-[11px] text-[var(--velum-ink-muted)] leading-snug">{kit.voiceNotes}</p>}
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
