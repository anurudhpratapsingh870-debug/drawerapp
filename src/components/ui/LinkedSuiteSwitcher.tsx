import React from 'react';
import { SceneDocument } from '../../types/excalidraw';
import { extractLinkedSuitePeers } from '../../utils/aiSuiteCompiler';

export interface LinkedSuiteSwitcherProps {
  scene: SceneDocument;
  allScenes: SceneDocument[];
  onSwitchScene?: (sceneId: string) => void;
  className?: string;
}

export function LinkedSuiteSwitcher({
  scene,
  allScenes,
  onSwitchScene,
  className = '',
}: LinkedSuiteSwitcherProps) {
  const peers = extractLinkedSuitePeers(scene, allScenes);
  if (peers.length < 2 || !onSwitchScene) return null;

  return (
    <nav
      aria-label="Linked Suite Studios"
      data-testid="linked-suite-switcher"
      onPointerDown={(e) => e.stopPropagation()}
      className={`hidden 2xl:inline-flex items-center gap-0.5 h-[28px] p-0.5 rounded-[7px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/75 shrink-0 ${className}`}
    >
      {peers.map((peer) => (
        <button
          key={peer.id}
          type="button"
          data-testid={`suite-hop-${peer.studio}`}
          title={`${peer.label}: ${peer.title}`}
          aria-current={peer.isCurrent ? 'page' : undefined}
          onClick={() => {
            if (!peer.isCurrent) onSwitchScene(peer.id);
          }}
          className={`h-[22px] px-2 rounded-[5px] text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)] ${
            peer.isCurrent
              ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] font-semibold shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
              : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface)]/65'
          }`}
        >
          {peer.label}
        </button>
      ))}
    </nav>
  );
}
