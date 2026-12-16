import React, { useEffect } from 'react';
import {
  CanvasGridStyle,
  ExcalidrawElement,
  WorkspaceFolder,
} from '../types/excalidraw';
import {
  CanvasTemplateCategory,
  CanvasTemplateDefinition,
  CanvasTemplateFilterCategory,
  CanvasTemplateId,
  TemplateStartVariant,
} from '../utils/canvasTemplates';
import {
  TemplateStudioActionMode,
  TemplateStudioView,
} from './TemplateStudioView';

export interface NewCanvasTemplateModalProps {
  open: boolean;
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
  onClose: () => void;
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
}

export function NewCanvasTemplateModal({
  open,
  onClose,
  ...studioProps
}: NewCanvasTemplateModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="template-studio-modal-title"
      data-testid="new-canvas-template-modal"
      onClick={onClose}
      className="fixed inset-0 z-[80] bg-black/60 flex items-center justify-center p-2.5 sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[1220px] h-[min(840px,92dvh)] rounded-[24px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] shadow-[0_12px_32px_rgba(0,0,0,0.18)] overflow-hidden flex flex-col"
      >
        <TemplateStudioView
          surface="modal"
          onClose={onClose}
          {...studioProps}
        />
      </div>
    </div>
  );
}
