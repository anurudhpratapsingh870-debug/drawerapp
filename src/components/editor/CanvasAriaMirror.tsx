import React, { useMemo } from 'react';
import { CommentThread, ExcalidrawElement } from '../../types/excalidraw';
import { buildCanvasAriaNodes } from '../../utils/canvasAriaEngine';

interface CanvasAriaMirrorProps {
  elements: ExcalidrawElement[];
  selectedIds: string[];
  comments?: CommentThread[];
  sceneTitle: string;
  privateBrainstormActive?: boolean;
  currentUserName?: string;
  onSelectElement: (elementId: string) => void;
  onEditElementText?: (elementId: string) => void;
}

/**
 * Off-screen accessible DOM mirror synchronized with the HTML5 Canvas elements.
 * Screen readers and keyboard users can browse all shapes, stickies, frames,
 * and bound connectors with native <button> roles and coordinates.
 */
export function CanvasAriaMirror({
  elements,
  selectedIds,
  comments = [],
  sceneTitle,
  privateBrainstormActive = false,
  currentUserName,
  onSelectElement,
  onEditElementText,
}: CanvasAriaMirrorProps) {
  const nodes = useMemo(
    () =>
      buildCanvasAriaNodes(elements, selectedIds, comments, {
        privateBrainstormActive,
        currentUserName,
      }).slice(0, 300),
    [elements, selectedIds, comments, privateBrainstormActive, currentUserName]
  );

  return (
    <nav
      data-testid="canvas-aria-mirror"
      aria-label={`Canvas semantic tree for ${sceneTitle || 'Calque board'} (${nodes.length} objects)`}
      className="sr-only w-px h-px overflow-hidden"
    >
      <ul role="list" className="w-px h-px overflow-hidden">
        {nodes.map((node) => (
          <li key={node.id} data-element-id={node.id} data-element-type={node.type} className="w-px h-px overflow-hidden">
            <button
              type="button"
              aria-pressed={node.selected}
              aria-label={node.accessibleName}
              onClick={() => onSelectElement(node.id)}
              onDoubleClick={() => onEditElementText?.(node.id)}
              className="sr-only block w-px h-px overflow-hidden p-0 m-0 border-0 whitespace-nowrap"
            >
              {node.accessibleName} (x:{node.x}, y:{node.y}, {node.width}×{node.height})
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
