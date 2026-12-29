import React, { useState } from 'react';
import { Plus, RotateCcw, X } from 'lucide-react';
import type { SceneDocument } from '../../types/excalidraw';
import type { OpenDeckTab } from '../../utils/deckWorkspace';
import { StudioSymbol } from '../icons/StudioSymbol';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui';

interface DeckProjectTabsProps {
  openTabs: OpenDeckTab[];
  closedTabs: OpenDeckTab[];
  activeSceneId: string;
  availableDecks: SceneDocument[];
  onSwitchTab: (sceneId: string) => void;
  onCloseTab: (sceneId: string) => void;
  onReorderTabs: (fromSceneId: string, toSceneId: string) => void;
  onReopenClosed: () => void;
  onCreateNewDeck: () => void;
  onOpenHub: () => void;
}

export function DeckProjectTabs({
  openTabs,
  closedTabs,
  activeSceneId,
  availableDecks,
  onSwitchTab,
  onCloseTab,
  onReorderTabs,
  onReopenClosed,
  onCreateNewDeck,
  onOpenHub,
}: DeckProjectTabsProps) {
  const [dragTabId, setDragTabId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  if (openTabs.length === 0) return null;

  const openIds = new Set(openTabs.map((t) => t.sceneId));
  const unopenedDecks = availableDecks.filter((d) => !openIds.has(d.id) && !d.isTrashed && !d.isArchived);

  return (
    <div
      data-testid="deck-project-tabs"
      role="tablist"
      aria-label="Open presentation tabs"
      className="deck-no-print h-[32px] w-full px-2 border-b border-[var(--velum-border)] bg-[var(--velum-bg)] flex items-center gap-1 overflow-x-auto scrollbar-none shrink-0"
    >
      <div className="flex items-center gap-1 min-w-0">
        {openTabs.map((tab) => {
          const isActive = tab.sceneId === activeSceneId;
          const liveTitle = availableDecks.find((d) => d.id === tab.sceneId)?.title || tab.title;
          return (
            <div
              key={tab.sceneId}
              draggable
              onDragStart={(e) => {
                setDragTabId(tab.sceneId);
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', tab.sceneId);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                if (dragOverId !== tab.sceneId) setDragOverId(tab.sceneId);
              }}
              onDragLeave={() => {
                if (dragOverId === tab.sceneId) setDragOverId(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                const src = dragTabId || e.dataTransfer.getData('text/plain');
                if (src && src !== tab.sceneId) onReorderTabs(src, tab.sceneId);
                setDragTabId(null);
                setDragOverId(null);
              }}
              onDragEnd={() => {
                setDragTabId(null);
                setDragOverId(null);
              }}
              className={`group flex items-center gap-1.5 h-[25px] pl-2 pr-1 rounded-[6px] max-w-[196px] min-w-[92px] border text-[12px] transition-colors shrink-0 ${
                isActive
                  ? 'bg-[var(--velum-surface)] border-[var(--velum-border-strong)] text-[var(--velum-ink)] font-medium shadow-[var(--shadow-l1)]'
                  : 'bg-transparent border-transparent text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]'
              } ${dragOverId === tab.sceneId && dragTabId !== tab.sceneId ? 'ring-1 ring-[var(--velum-accent-brand)]' : ''}`}
            >
              <button
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSwitchTab(tab.sceneId)}
                className="flex items-center gap-1.5 min-w-0 flex-1 text-left cursor-pointer focus-visible:outline-none"
                title={liveTitle}
              >
                <StudioSymbol studio="deck" size={12} className="shrink-0 opacity-85" />
                <span className="truncate">{liveTitle || 'Untitled deck'}</span>
              </button>
              <button
                type="button"
                aria-label={`Close ${liveTitle}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onCloseTab(tab.sceneId);
                }}
                className="h-4 w-4 rounded-[4px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-hover)] hover:text-[var(--velum-ink)] opacity-60 group-hover:opacity-100 cursor-pointer shrink-0 transition-opacity"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          );
        })}
      </div>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            data-testid="deck-tabs-add-btn"
            aria-label="Open another deck tab"
            title="Open another deck"
            className="h-[24px] w-[24px] rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer shrink-0 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-60">
          <DropdownMenuItem onSelect={onCreateNewDeck}>
            <Plus className="w-3.5 h-3.5" />
            <span>New presentation deck</span>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={onOpenHub}>
            <span>All decks &amp; templates…</span>
          </DropdownMenuItem>
          {unopenedDecks.length > 0 && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuLabel className="normal-case font-medium">Open in new tab</DropdownMenuLabel>
              <div className="max-h-48 overflow-y-auto velum-thin-scroll">
                {unopenedDecks.slice(0, 12).map((d) => (
                  <DropdownMenuItem key={d.id} onSelect={() => onSwitchTab(d.id)}>
                    <StudioSymbol studio="deck" size={13} className="shrink-0" />
                    <span className="truncate">{d.title}</span>
                  </DropdownMenuItem>
                ))}
              </div>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {closedTabs.length > 0 && (
        <button
          type="button"
          data-testid="deck-tabs-reopen-btn"
          aria-label={`Reopen closed tab (${closedTabs[0].title})`}
          title={`Reopen "${closedTabs[0].title}"`}
          onClick={onReopenClosed}
          className="h-[24px] px-1.5 rounded-[6px] flex items-center gap-1 text-[11px] text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer shrink-0 transition-colors ml-auto"
        >
          <RotateCcw className="w-3 h-3" />
          <span className="hidden sm:inline">Reopen</span>
        </button>
      )}
    </div>
  );
}
