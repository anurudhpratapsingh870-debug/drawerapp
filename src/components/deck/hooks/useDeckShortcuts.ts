import { useEffect } from 'react';
import {
  type DeckCanvasElement,
  type DeckSlide,
  type DeckState,
  type DeckStudioMode,
  createDeckCanvasElement,
  deleteElementsFromSlide,
  duplicateElementsOnSlide,
  findOpenCanvasPosition,
  getDeckCanvasSize,
  groupElementsOnSlide,
  reorderElementZ,
  ungroupElementsOnSlide,
  updateElementOnSlide,
} from '../../../utils/deckEngine';

const DECK_CLIPBOARD_LS_KEY = 'calque_deck_clipboard_elements_v1';

function writeCrossDeckClipboard(els: DeckCanvasElement[]) {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(DECK_CLIPBOARD_LS_KEY, JSON.stringify(els));
    }
  } catch {
    // ignore quota errors
  }
}

function readCrossDeckClipboard(): DeckCanvasElement[] | null {
  try {
    if (typeof window === 'undefined') return null;
    const raw = window.localStorage.getItem(DECK_CLIPBOARD_LS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? (parsed as DeckCanvasElement[]) : null;
  } catch {
    return null;
  }
}

export interface UseDeckShortcutsOptions {
  enabled: boolean;
  deckStateRef: React.MutableRefObject<DeckState>;
  activeSlideId: string;
  activeSlideIndex: number;
  selectedElIds: string[];
  selectedElement: DeckCanvasElement | null;
  clipboardEls: DeckCanvasElement[];
  setClipboardEls: (els: DeckCanvasElement[]) => void;
  copiedStyle: Partial<DeckCanvasElement> | null;
  onSetSelectedElIds: (ids: string[]) => void;
  onSetEditingTextId: (id: string | null) => void;
  onSetActiveDeckTool: (
    tool: 'select' | 'text' | 'shape' | 'image' | 'chart' | 'table' | 'audio' | 'link'
  ) => void;
  onSetActiveSlideId: (slideId: string) => void;
  onCommitDeckState: (next: DeckState) => void;
  onUpdateSlideByFn: (fn: (sl: DeckSlide) => DeckSlide, skipHistory?: boolean) => void;
  onInsertCanvasElement: (el: DeckCanvasElement, startEditing?: boolean) => void;
  onInsertMultipleElements: (els: DeckCanvasElement[], label: string) => void;
  onDuplicateSlide: (slideId: string) => void;
  onCopyStyle: (el: DeckCanvasElement) => void;
  onPasteStyle: (elId: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onOpenAssistant: () => void;
  onOpenAiDirector?: () => void;
  onOpenFindModal: () => void;
  onOpenShortcutsModal: () => void;
  onOpenQuickActionsAtCenter: () => void;
  onOpenLayersPanel: () => void;
  onToggleGuides: () => void;
  onToggleGuidesLocked: () => void;
  onToggleDesignMode?: () => void;
  onOpenPresenter: () => void;
  onEscapeTopmost: () => boolean;
  onNotify: (msg: string) => void;
  anyModalOpen: boolean;
}

export function useDeckShortcuts({
  enabled,
  deckStateRef,
  activeSlideId,
  activeSlideIndex,
  selectedElIds,
  selectedElement,
  clipboardEls,
  setClipboardEls,
  copiedStyle,
  onSetSelectedElIds,
  onSetEditingTextId,
  onSetActiveDeckTool,
  onSetActiveSlideId,
  onCommitDeckState,
  onUpdateSlideByFn,
  onInsertCanvasElement,
  onInsertMultipleElements,
  onDuplicateSlide,
  onCopyStyle,
  onPasteStyle,
  onUndo,
  onRedo,
  onOpenAssistant,
  onOpenAiDirector,
  onOpenFindModal,
  onOpenShortcutsModal,
  onOpenQuickActionsAtCenter,
  onOpenLayersPanel,
  onToggleGuides,
  onToggleGuidesLocked,
  onToggleDesignMode,
  onOpenPresenter,
  onEscapeTopmost,
  onNotify,
  anyModalOpen,
}: UseDeckShortcutsOptions) {
  useEffect(() => {
    if (!enabled) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const target = e.target as HTMLElement | null;
      const isEditingText = Boolean(
        target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable)
      );
      const inWidget = Boolean(
        target?.closest('[role="dialog"], [role="menu"], [role="listbox"], [role="tablist"], [role="slider"]')
      );
      const mod = e.metaKey || e.ctrlKey;
      const keyLower = e.key.toLowerCase();

      if (e.key === 'Escape') {
        if (onEscapeTopmost()) return;
        if (!isEditingText && (selectedElIds.length > 0 || anyModalOpen)) {
          onSetSelectedElIds([]);
          onSetEditingTextId(null);
        }
        return;
      }

      if (mod && keyLower === 'i') {
        e.preventDefault();
        onOpenAssistant();
        return;
      }

      if (mod && !e.shiftKey && !e.altKey && keyLower === 'j' && onOpenAiDirector) {
        e.preventDefault();
        onOpenAiDirector();
        return;
      }

      if (mod && !e.altKey && !e.shiftKey && keyLower === 'p') {
        e.preventDefault();
        onOpenPresenter();
        return;
      }

      if (isEditingText || inWidget || anyModalOpen) return;

      const state = deckStateRef.current;
      const activeSlide = state.slides.find((s) => s.id === activeSlideId);
      const { width, height } = getDeckCanvasSize(state);

      // Lock / unlock guides (Alt+Cmd+; / Alt+Ctrl+;)
      if (mod && e.altKey && e.key === ';') {
        e.preventDefault();
        onToggleGuidesLocked();
        return;
      }

      // Open Layers panel (Alt+1 / Opt+1)
      if (!mod && e.altKey && e.key === '1') {
        e.preventDefault();
        onOpenLayersPanel();
        return;
      }

      if (mod && keyLower === 'z') {
        e.preventDefault();
        if (e.shiftKey) onRedo();
        else onUndo();
        return;
      }
      if (mod && keyLower === 'y') {
        e.preventDefault();
        onRedo();
        return;
      }
      if (mod && keyLower === 'f') {
        e.preventDefault();
        onOpenFindModal();
        return;
      }
      if (!mod && !e.altKey && e.key === '/') {
        e.preventDefault();
        onOpenQuickActionsAtCenter();
        return;
      }
      if (!mod && !e.altKey && e.key === '?') {
        e.preventDefault();
        onOpenShortcutsModal();
        return;
      }
      if (e.shiftKey && !mod && !e.altKey && keyLower === 'r') {
        e.preventDefault();
        onToggleGuides();
        return;
      }
      if (e.shiftKey && !mod && !e.altKey && keyLower === 'd' && onToggleDesignMode && !isEditingText && !inWidget) {
        e.preventDefault();
        onToggleDesignMode();
        return;
      }

      // Canvas element shortcuts only in edit mode
      if (state.mode === 'edit') {
        if (!mod && !e.altKey && !e.repeat) {
          if (keyLower === 'v') {
            onSetActiveDeckTool('select');
            return;
          }
          if (keyLower === 't') {
            e.preventDefault();
            const boxWidth = Math.min(520, width * 0.8);
            const pos = findOpenCanvasPosition(
              activeSlide?.elements || [],
              boxWidth,
              96,
              width,
              height,
              {
                x: Math.round((width - boxWidth) / 2),
                y: Math.round((height - 96) / 2),
              }
            );
            onInsertCanvasElement(
              createDeckCanvasElement('text', { x: pos.x, y: pos.y, width: boxWidth }),
              true
            );
            return;
          }
          if (keyLower === 'r') {
            e.preventDefault();
            const pos = findOpenCanvasPosition(activeSlide?.elements || [], 220, 140, width, height);
            onInsertCanvasElement(
              createDeckCanvasElement('shape', {
                shapeType: 'rounded',
                x: pos.x,
                y: pos.y,
                width: 220,
                height: 140,
                borderRadius: 12,
              })
            );
            onNotify('Inserted rectangle');
            return;
          }
          if (keyLower === 'c') {
            e.preventDefault();
            const pos = findOpenCanvasPosition(activeSlide?.elements || [], 180, 180, width, height);
            onInsertCanvasElement(
              createDeckCanvasElement('shape', {
                shapeType: 'circle',
                x: pos.x,
                y: pos.y,
                width: 180,
                height: 180,
              })
            );
            onNotify('Inserted circle');
            return;
          }
          if (keyLower === 'l') {
            e.preventDefault();
            const pos = findOpenCanvasPosition(activeSlide?.elements || [], 320, 28, width, height);
            onInsertCanvasElement(
              createDeckCanvasElement('shape', {
                shapeType: 'line',
                x: pos.x,
                y: pos.y,
                width: 320,
                height: 28,
                strokeWidth: 4,
              })
            );
            onNotify('Inserted line');
            return;
          }
        }

        if (mod && keyLower === 'a') {
          e.preventDefault();
          const allIds = (activeSlide?.elements || []).filter((x) => !x.hidden).map((x) => x.id);
          onSetSelectedElIds(allIds);
          return;
        }
        if (mod && keyLower === 'g' && selectedElIds.length > 0) {
          e.preventDefault();
          if (e.shiftKey) {
            onUpdateSlideByFn((sl) => ungroupElementsOnSlide(sl, selectedElIds));
            onNotify('Ungrouped elements');
          } else if (selectedElIds.length >= 2) {
            onUpdateSlideByFn((sl) => groupElementsOnSlide(sl, selectedElIds).slide);
            onNotify('Grouped elements');
          }
          return;
        }
        if (mod && e.key === ']' && selectedElement) {
          e.preventDefault();
          onUpdateSlideByFn((sl) =>
            reorderElementZ(sl, selectedElement.id, e.shiftKey ? 'front' : 'forward')
          );
          return;
        }
        if (mod && e.key === '[' && selectedElement) {
          e.preventDefault();
          onUpdateSlideByFn((sl) =>
            reorderElementZ(sl, selectedElement.id, e.shiftKey ? 'back' : 'backward')
          );
          return;
        }
        if (mod && selectedElement?.kind === 'text' && ['b', 'i', 'u'].includes(keyLower)) {
          e.preventDefault();
          if (keyLower === 'b') {
            onUpdateSlideByFn((sl) =>
              updateElementOnSlide(sl, selectedElement.id, {
                fontWeight: (selectedElement.fontWeight || 400) >= 600 ? 400 : 700,
              })
            );
          }
          if (keyLower === 'i') {
            onUpdateSlideByFn((sl) =>
              updateElementOnSlide(sl, selectedElement.id, { italic: !selectedElement.italic })
            );
          }
          if (keyLower === 'u') {
            onUpdateSlideByFn((sl) =>
              updateElementOnSlide(sl, selectedElement.id, { underline: !selectedElement.underline })
            );
          }
          return;
        }
        if (mod && e.shiftKey && keyLower === 'c' && selectedElement) {
          e.preventDefault();
          onCopyStyle(selectedElement);
          return;
        }
        if (mod && e.shiftKey && keyLower === 'v' && selectedElement && copiedStyle) {
          e.preventDefault();
          onPasteStyle(selectedElement.id);
          return;
        }
        // Multi-element Copy & Cross-deck paste
        if (mod && !e.shiftKey && keyLower === 'c' && selectedElIds.length > 0 && activeSlide) {
          const picked = (activeSlide.elements || [])
            .filter((el) => selectedElIds.includes(el.id))
            .map((el) => structuredClone(el));
          if (picked.length > 0) {
            setClipboardEls(picked);
            writeCrossDeckClipboard(picked);
            onNotify(`Copied ${picked.length} ${picked.length === 1 ? 'element' : 'elements'}`);
            return;
          }
        }
        // Cut (Cmd/Ctrl+X)
        if (mod && !e.shiftKey && keyLower === 'x' && selectedElIds.length > 0 && activeSlide) {
          e.preventDefault();
          const picked = (activeSlide.elements || [])
            .filter((el) => selectedElIds.includes(el.id))
            .map((el) => structuredClone(el));
          if (picked.length > 0) {
            setClipboardEls(picked);
            writeCrossDeckClipboard(picked);
            onUpdateSlideByFn((sl) => deleteElementsFromSlide(sl, selectedElIds));
            onSetSelectedElIds([]);
            onNotify(`Cut ${picked.length} ${picked.length === 1 ? 'element' : 'elements'}`);
          }
          return;
        }
        // Paste (memory first, else cross-deck localStorage JSON)
        if (mod && !e.shiftKey && keyLower === 'v') {
          const source = clipboardEls.length > 0 ? clipboardEls : readCrossDeckClipboard();
          if (source && source.length > 0) {
            e.preventDefault();
            const clones = source.map((el) =>
              createDeckCanvasElement(el.kind, {
                ...structuredClone(el),
                id: undefined,
                x: Math.min(width - 40, el.x + 28),
                y: Math.min(height - 40, el.y + 28),
              })
            );
            onInsertMultipleElements(
              clones,
              `Pasted ${clones.length} ${clones.length === 1 ? 'element' : 'elements'}`
            );
            return;
          }
        }
        if (mod && keyLower === 'd') {
          e.preventDefault();
          if (selectedElIds.length > 0) {
            let ids: string[] = [];
            onUpdateSlideByFn((sl) => {
              const r = duplicateElementsOnSlide(sl, selectedElIds);
              ids = r.newIds;
              return r.slide;
            });
            if (ids.length) onSetSelectedElIds(ids);
          } else if (activeSlideId) {
            onDuplicateSlide(activeSlideId);
          }
          return;
        }
        if ((e.key === 'Delete' || e.key === 'Backspace') && selectedElIds.length > 0) {
          e.preventDefault();
          onUpdateSlideByFn((sl) => deleteElementsFromSlide(sl, selectedElIds));
          onSetSelectedElIds([]);
          onNotify('Removed element');
          return;
        }
        // Fine 1px nudge (Shift = 10px)
        if (
          selectedElIds.length > 0 &&
          ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)
        ) {
          e.preventDefault();
          const step = e.shiftKey ? 10 : 1;
          const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
          const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
          onUpdateSlideByFn(
            (slide) => ({
              ...slide,
              elements: slide.elements?.map((el) =>
                selectedElIds.includes(el.id) && !el.locked && !el.positionLocked
                  ? { ...el, x: el.x + dx, y: el.y + dy }
                  : el
              ),
            }),
            e.repeat
          );
          return;
        }
      }

      if (mod && keyLower === 'd' && activeSlideId) {
        e.preventDefault();
        onDuplicateSlide(activeSlideId);
        return;
      }

      if (
        !mod &&
        !e.altKey &&
        ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(e.key) &&
        (state.mode === 'edit' || state.mode === 'notes' || state.mode === 'grid') &&
        !target?.closest('[data-testid="deck-inspector-panel"]')
      ) {
        e.preventDefault();
        const delta = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
        const nextIdx = Math.max(0, Math.min(state.slides.length - 1, activeSlideIndex + delta));
        if (state.slides[nextIdx]) {
          onSetActiveSlideId(state.slides[nextIdx].id);
        }
        return;
      }

      if (!mod && !e.altKey) {
        const byKey: Record<string, DeckStudioMode> = {
          '1': 'edit',
          '2': 'grid',
          '3': 'notes',
          '4': 'analytics',
        };
        if (byKey[e.key]) {
          e.preventDefault();
          onCommitDeckState({ ...state, mode: byKey[e.key] });
        }
      }
    };

    const onCaptureAlt1 = (e: KeyboardEvent) => {
      if (anyModalOpen || !e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
      if (e.key !== '1' && e.code !== 'Digit1') return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (deckStateRef.current.mode !== 'edit') return;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      onOpenLayersPanel();
    };

    window.addEventListener('keydown', onCaptureAlt1, true);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onCaptureAlt1, true);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [
    enabled,
    deckStateRef,
    activeSlideId,
    activeSlideIndex,
    selectedElIds,
    selectedElement,
    clipboardEls,
    setClipboardEls,
    copiedStyle,
    onSetSelectedElIds,
    onSetEditingTextId,
    onSetActiveDeckTool,
    onSetActiveSlideId,
    onCommitDeckState,
    onUpdateSlideByFn,
    onInsertCanvasElement,
    onInsertMultipleElements,
    onDuplicateSlide,
    onCopyStyle,
    onPasteStyle,
    onUndo,
    onRedo,
    onOpenAssistant,
    onOpenAiDirector,
    onOpenFindModal,
    onOpenShortcutsModal,
    onOpenQuickActionsAtCenter,
    onOpenLayersPanel,
    onToggleGuides,
    onToggleGuidesLocked,
    onOpenPresenter,
    onEscapeTopmost,
    onNotify,
    anyModalOpen,
  ]);
}
