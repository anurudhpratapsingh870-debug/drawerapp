import React, { useState, useEffect, useRef } from 'react';
import { LibraryComponent, ShapeVariant } from '../types/excalidraw';
import { STENCIL_SHAPE_CATALOG, getSpecializedShapeSVGPath } from '../utils/canvasProEngine';
import { IconClose, VelumPencilLoader } from './icons/VelumIcons';
import { EmptyState } from './ui/EmptyState';

interface StencilLibraryDrawerProps {
  isOpen: boolean;
  customLibraries: LibraryComponent[];
  hasSelection: boolean;
  onClose: () => void;
  onInsertShapeVariant: (variant: ShapeVariant) => void;
  onInsertTable: () => void;
  onInsertChecklistSticky: () => void;
  onInsertKineticPencilStamp?: () => void;
  onInsertCustomLibrary: (lib: LibraryComponent) => void;
  onSaveCurrentSelectionAsStencil: (name: string) => void;
}

export function StencilLibraryDrawer({
  isOpen,
  customLibraries,
  hasSelection,
  onClose,
  onInsertShapeVariant,
  onInsertTable,
  onInsertChecklistSticky,
  onInsertKineticPencilStamp,
  onInsertCustomLibrary,
  onSaveCurrentSelectionAsStencil,
}: StencilLibraryDrawerProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>('All');
  const [newStencilName, setNewStencilName] = useState('');
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [isOpen]);

  if (!isOpen) return null;

  const q = search.trim().toLowerCase();
  const categories = ['All', 'Architecture', 'Flowchart', 'UI Device', 'Shapes', 'Saved'];

  const filteredBuiltins = STENCIL_SHAPE_CATALOG.filter((s) => {
    if (category !== 'All' && category !== s.category) return false;
    if (!q) return true;
    return s.label.toLowerCase().includes(q) || s.category.toLowerCase().includes(q);
  });

  const filteredCustom = customLibraries.filter((l) => {
    if (category !== 'All' && category !== 'Saved') return false;
    if (!q) return true;
    return l.name.toLowerCase().includes(q);
  });

  return (
    <aside
      data-testid="stencil-library-drawer"
      aria-label="Stencil and shape library"
      className="fixed top-28 xl:top-16 bottom-16 right-2.5 sm:right-3.5 z-30 w-[min(300px,calc(100vw-1.25rem))] rounded-[16px] velum-glass-surface text-[var(--velum-ink)] flex flex-col overflow-hidden select-none velum-animate-in"
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-[var(--velum-border)]/80 flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <h3 className="font-sans text-[13px] font-semibold text-[var(--velum-ink)] leading-tight truncate">
            Stencils &amp; shapes
          </h3>
          <p className="text-[11px] text-[var(--velum-ink-muted)] mt-0.5 truncate">
            Offline blocks &amp; saved components
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Stencil Library"
          className="w-7 h-7 rounded-[8px] flex items-center justify-center hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] transition-colors shrink-0 cursor-pointer"
        >
          <IconClose size={14} />
        </button>
      </div>

      {/* Search & Recessed Category Strip */}
      <div className="p-3 space-y-2.5 border-b border-[var(--velum-border)]/80 shrink-0">
        <input
          type="text"
          aria-label="Search stencils and shapes"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search database, cloud, browser, table..."
          className="w-full h-8.5 px-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/85 text-[12px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:border-[var(--velum-accent)] focus:bg-[var(--velum-surface)] transition-colors"
        />
        <div className="flex items-center gap-0.5 p-0.5 rounded-[8px] bg-[var(--velum-segment-track)]/90 overflow-x-auto no-scrollbar">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-2 py-1 rounded-[8px] text-[11px] whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                category === cat
                  ? 'bg-[var(--velum-segment-active)] text-[var(--velum-ink)] font-semibold shadow-[var(--velum-shadow-xs)]'
                  : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] font-medium'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Scrollable Stencil Grid (Invisible Scrollbar) */}
      <div className="flex-1 overflow-y-auto velum-thin-scroll p-3 space-y-4">
        {/* Quick Smart Blocks: Native Table + Checklist Sticky */}
        {(category === 'All' || category === 'Shapes') && (
          <div className="space-y-2">
            <div className="text-[11.5px] font-medium text-[var(--velum-ink-secondary)]">
              Interactive blocks
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="insert-native-table-btn"
                onClick={onInsertTable}
                className="p-2.5 rounded-[8px] border border-[var(--velum-border)]/80 hover:border-[var(--velum-accent)] bg-[var(--velum-surface-muted)]/60 hover:bg-[var(--velum-surface)] text-left transition-colors cursor-pointer"
              >
                <div className="text-[12px] font-semibold text-[var(--velum-ink)]">Editable table</div>
                <div className="text-[11px] text-[var(--velum-ink-muted)] mt-0.5">3×3 grid · click cells</div>
              </button>
              <button
                type="button"
                data-testid="insert-checklist-sticky-btn"
                onClick={onInsertChecklistSticky}
                className="p-2.5 rounded-[8px] border border-[var(--velum-border)]/80 hover:border-[var(--velum-accent)] bg-[var(--velum-brass-soft)] text-left transition-colors cursor-pointer"
              >
                <div className="text-[12px] font-semibold text-[var(--velum-ink)]">Checklist note</div>
                <div className="text-[11px] text-[var(--velum-ink-muted)] mt-0.5">Clickable tasks</div>
              </button>
            </div>
            {onInsertKineticPencilStamp && (
              <button
                type="button"
                data-testid="insert-kinetic-pencil-stencil-btn"
                onClick={onInsertKineticPencilStamp}
                className="w-full p-2.5 rounded-[8px] border border-[var(--velum-border)]/80 hover:border-[var(--velum-accent)] bg-[var(--velum-surface-muted)]/60 hover:bg-[var(--velum-surface)] flex items-center gap-3 text-left transition-colors cursor-pointer"
              >
                <VelumPencilLoader size={36} label="Kinetic Drafting Pencil Stamp" />
                <div className="min-w-0">
                  <div className="text-[12px] font-semibold text-[var(--velum-ink)]">
                    Drafting Pencil &amp; Ink Orbit
                  </div>
                  <div className="text-[11px] text-[var(--velum-ink-muted)] mt-0.5">
                    Stamp Uiverse vector emblem onto canvas
                  </div>
                </div>
              </button>
            )}
          </div>
        )}

        {/* 11 Specialized Architecture & Flowchart Shapes */}
        {filteredBuiltins.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11.5px]">
              <span className="font-medium text-[var(--velum-ink-secondary)]">Specialized shapes</span>
              <span className="font-mono-tabular text-[11px] text-[var(--velum-ink-muted)]">
                {filteredBuiltins.length}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {filteredBuiltins.map((item) => {
                const svgSpec = getSpecializedShapeSVGPath(item.variant, 10, 8, 60, 38);
                return (
                  <button
                    key={item.variant}
                    type="button"
                    data-testid={`stencil-shape-${item.variant}`}
                    onClick={() => onInsertShapeVariant(item.variant)}
                    className="p-2 rounded-[8px] border border-[var(--velum-border)]/75 hover:border-[var(--velum-accent)] bg-[var(--velum-surface)]/75 hover:bg-[var(--velum-surface)] flex flex-col items-center gap-1 transition-all cursor-pointer"
                  >
                    <svg viewBox="0 0 80 54" className="w-15 h-9.5">
                      <path
                        d={svgSpec.mainPath}
                        fill={item.fill}
                        stroke={item.stroke}
                        strokeWidth="2.2"
                        strokeLinejoin="round"
                      />
                      {svgSpec.detailPaths.map((d, i) => (
                        <path
                          key={i}
                          d={d}
                          fill="none"
                          stroke={item.stroke}
                          strokeWidth="1.8"
                          strokeLinecap="round"
                        />
                      ))}
                    </svg>
                    <span className="text-[11px] font-medium text-[var(--velum-ink)] truncate w-full text-center">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Saved Local Stencils */}
        {filteredCustom.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11.5px]">
              <span className="font-medium text-[var(--velum-ink-secondary)]">Saved stencils</span>
              <span className="font-mono-tabular text-[11px] text-[var(--velum-ink-muted)]">
                {filteredCustom.length}
              </span>
            </div>
            <div className="space-y-1.5">
              {filteredCustom.map((lib) => (
                <button
                  key={lib.id}
                  type="button"
                  onClick={() => onInsertCustomLibrary(lib)}
                  className="w-full px-2.5 py-2 rounded-[8px] border border-[var(--velum-border)]/75 hover:border-[var(--velum-accent)] bg-[var(--velum-surface)]/75 hover:bg-[var(--velum-surface)] flex items-center justify-between text-left transition-colors cursor-pointer"
                >
                  <span className="text-[12px] font-medium truncate">{lib.name}</span>
                  <span className="text-[11px] font-mono-tabular text-[var(--velum-ink-muted)] shrink-0">
                    {lib.elements.length} el
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {filteredBuiltins.length === 0 && filteredCustom.length === 0 && (
          <EmptyState
            compact
            title={category === 'Saved' && !q ? 'No saved stencils yet' : 'No matching stencils'}
            description={
              category === 'Saved' && !q
                ? 'Select elements on the canvas and save them below as a reusable stencil.'
                : 'Reset your search or category filter to browse all built-in shapes.'
            }
            actionLabel={category !== 'All' || q ? 'Show All Stencils' : undefined}
            onAction={
              category !== 'All' || q
                ? () => {
                    setSearch('');
                    setCategory('All');
                  }
                : undefined
            }
          />
        )}
      </div>

      {/* Save Current Selection as Reusable Offline Stencil */}
      <div className="p-3 border-t border-[var(--velum-border)]/80 bg-[var(--velum-surface-muted)]/55 space-y-1.5 shrink-0">
        <div className="text-[11px] font-medium text-[var(--velum-ink-secondary)]">
          Save selection as stencil
        </div>
        <div className="flex gap-1.5">
          <input
            type="text"
            aria-label="New stencil name"
            value={newStencilName}
            onChange={(e) => setNewStencilName(e.target.value)}
            placeholder="e.g. Auth Cluster"
            className="flex-1 min-w-0 h-8 px-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)]/90 text-[12px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:border-[var(--velum-accent)]"
          />
          <button
            type="button"
            disabled={!hasSelection || !newStencilName.trim()}
            onClick={() => {
              if (!newStencilName.trim()) return;
              onSaveCurrentSelectionAsStencil(newStencilName.trim());
              setNewStencilName('');
            }}
            className="h-8 px-3 rounded-[8px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[11.5px] font-semibold disabled:opacity-35 transition-colors cursor-pointer shrink-0"
          >
            Save
          </button>
        </div>
      </div>
    </aside>
  );
}
