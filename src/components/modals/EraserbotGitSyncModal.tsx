import React, { useMemo, useState } from 'react';
import { SceneDocument } from '../../types/excalidraw';
import {
  exportToEraserdiagramFile,
  injectDiagramIntoMarkdown,
  validateEraserdiagramFormat,
} from '../../utils/eraserbotEngine';
import type { SuiteNotification } from '../../utils/notificationInboxEngine';
import { triggerEraserbotSyncOnServer } from '../../services/workspaceApi';
import { IconCheck, IconClose, IconCopy, IconDownload, IconTerminal } from '../icons/VelumIcons';

interface EraserbotGitSyncModalProps {
  scene: SceneDocument;
  scenes?: SceneDocument[];
  onClose: () => void;
  onSyncSuccess?: (notification: SuiteNotification) => void;
}

export function EraserbotGitSyncModal({
  scene,
  scenes,
  onClose,
  onSyncSuccess,
}: EraserbotGitSyncModalProps) {
  const [selectedSceneId, setSelectedSceneId] = useState(scene.id);
  const [targetBranch, setTargetBranch] = useState('feature/arch-sync');
  const [filePath, setFilePath] = useState('docs/architecture/system-design.eraserdiagram');
  const [syncMode, setSyncMode] = useState<'eraserdiagram' | 'markdown'>('eraserdiagram');
  const [copied, setCopied] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'success' | 'error'>('idle');
  const [syncResultMsg, setSyncResultMsg] = useState('');

  const availableScenes = useMemo(
    () => (scenes && scenes.length > 0 ? scenes.filter((s) => !s.isTrashed) : [scene]),
    [scenes, scene]
  );

  const activeScene = useMemo(
    () => availableScenes.find((s) => s.id === selectedSceneId) || scene,
    [availableScenes, selectedSceneId, scene]
  );

  const eraserContent = exportToEraserdiagramFile(activeScene, {
    author: 'Calque Eraserbot CI',
    branch: targetBranch,
  });

  const sampleReadme = `# System Architecture\n\nOverview of the distributed services.\n\n<!-- eraser-diagram:sample -->\nnode "Initial Architecture" [id="node-1"]\n<!-- end-eraser-diagram -->\n\n## Deployment\nRuns on Kubernetes.`;
  const markdownContent = injectDiagramIntoMarkdown(sampleReadme, activeScene.id, eraserContent, {
    title: activeScene.title,
  });

  const activeContent = syncMode === 'eraserdiagram' ? eraserContent : markdownContent;
  const validation = validateEraserdiagramFormat(eraserContent);
  const elementsCount = validation.parsed?.elements?.length ?? 0;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback
    }
  };

  const handleDownload = () => {
    const blob = new Blob([activeContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download =
      syncMode === 'eraserdiagram'
        ? `${activeScene.title.toLowerCase().replace(/\s+/g, '-')}.eraserdiagram`
        : 'ARCHITECTURE.md';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleTriggerSync = async () => {
    setSyncStatus('syncing');
    setSyncResultMsg('');
    const result = await triggerEraserbotSyncOnServer({
      sceneId: activeScene.id,
      sceneTitle: activeScene.title,
      branch: targetBranch.trim() || 'main',
      filePath: filePath.trim() || 'docs/architecture/system-design.eraserdiagram',
      syncMode,
      content: activeContent,
    });

    if (!result.ok) {
      setSyncStatus('error');
      setSyncResultMsg(result.error || 'Failed to dispatch Eraserbot PR.');
      return;
    }

    setSyncStatus('success');
    setSyncResultMsg(
      `PR #${result.prNumber ?? 403} created: "${result.commitMessage}" targeting branch ${result.branch || targetBranch}.`
    );

    const emitted: SuiteNotification = {
      id: `notif_git_${Date.now()}`,
      type: 'git_sync',
      title: `Eraserbot PR #${result.prNumber ?? 403} synced`,
      body: `${activeScene.title} synced to ${result.filePath || filePath} on branch ${result.branch || targetBranch}.`,
      boardId: activeScene.id,
      boardTitle: activeScene.title,
      author: 'calque-eraserbot',
      avatarColor: '#000000',
      read: false,
      timestamp: 'Just now',
    };
    onSyncSuccess?.(emitted);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="eraserbot-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--overlay-scrim)] velum-animate-in"
    >
      <div
        className="w-full max-w-3xl bg-[var(--velum-surface)] border border-[var(--velum-border)] rounded-[10px] shadow-[var(--shadow-l3)] flex flex-col max-h-[90vh] overflow-hidden text-[var(--velum-ink)]"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--velum-border)]">
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-[6px] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] flex items-center justify-center">
              <IconTerminal className="w-4 h-4" />
            </div>
            <div>
              <h2 id="eraserbot-modal-title" className="text-base font-semibold tracking-[-0.01em]">Eraserbot CI Git Sync</h2>
              <p className="text-xs text-[var(--velum-ink-muted)]">
                Bidirectional diagram-as-code sync for GitHub, GitLab, and CI pipelines
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close dialog"
            className="calque-icon-btn !w-7 !h-7"
          >
            <IconClose className="w-4 h-4" />
          </button>
        </div>

        {/* Content body */}
        <div className="p-6 space-y-4 overflow-y-auto velum-thin-scroll text-sm">
          {/* Board Selector */}
          {availableScenes.length > 0 && (
            <div>
              <label
                htmlFor="eraserbot-board-select"
                className="block text-xs font-mono uppercase tracking-[0.05em] text-[var(--velum-ink-muted)] mb-1"
              >
                Target Workspace Board
              </label>
              <select
                id="eraserbot-board-select"
                value={activeScene.id}
                onChange={(e) => {
                  setSelectedSceneId(e.target.value);
                  setSyncStatus('idle');
                  setSyncResultMsg('');
                }}
                className="w-full px-3 py-2 text-xs font-medium rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent-brand)] focus:ring-1 focus:ring-[var(--velum-accent-ring)]"
              >
                {availableScenes.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title} ({s.elements.filter((el) => !el.isDeleted).length} elements)
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Branch & Path Configuration */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="eraserbot-branch-input"
                className="block text-xs font-mono uppercase tracking-[0.05em] text-[var(--velum-ink-muted)] mb-1"
              >
                Target Git Branch
              </label>
              <input
                id="eraserbot-branch-input"
                type="text"
                value={targetBranch}
                onChange={(e) => setTargetBranch(e.target.value)}
                className="w-full px-3 py-2 font-mono text-xs rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent-brand)] focus:ring-1 focus:ring-[var(--velum-accent-ring)]"
              />
            </div>
            <div className="sm:col-span-2">
              <label
                htmlFor="eraserbot-path-input"
                className="block text-xs font-mono uppercase tracking-[0.05em] text-[var(--velum-ink-muted)] mb-1"
              >
                Repository File Path
              </label>
              <input
                id="eraserbot-path-input"
                type="text"
                value={filePath}
                onChange={(e) => setFilePath(e.target.value)}
                className="w-full px-3 py-2 font-mono text-xs rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] focus:outline-none focus:border-[var(--velum-accent-brand)] focus:ring-1 focus:ring-[var(--velum-accent-ring)]"
              />
            </div>
          </div>

          {/* Sync mode switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="calque-segment-track text-xs">
              <button
                type="button"
                data-active={syncMode === 'eraserdiagram' ? 'true' : 'false'}
                onClick={() => setSyncMode('eraserdiagram')}
                className="calque-segment-btn"
              >
                .eraserdiagram File
              </button>
              <button
                type="button"
                data-active={syncMode === 'markdown' ? 'true' : 'false'}
                onClick={() => setSyncMode('markdown')}
                className="calque-segment-btn"
              >
                Markdown Embed
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className={`inline-flex items-center gap-1 font-mono ${validation.valid ? 'text-[var(--velum-pine)]' : 'text-[var(--velum-brass)]'}`}>
                <IconCheck className="w-3.5 h-3.5" />
                {validation.valid ? `Valid Schema (${elementsCount} elements)` : 'Invalid'}
              </span>
            </div>
          </div>

          {/* Code preview area */}
          <div className="relative">
            <pre className="p-3 bg-[#0e1015] text-[#f4f4f5] font-mono text-xs rounded-[8px] max-h-52 overflow-auto velum-thin-scroll border border-[var(--velum-border)] leading-relaxed">
              <code>{activeContent}</code>
            </pre>
            <div className="absolute top-2 right-2 flex items-center gap-1">
              <button
                type="button"
                onClick={handleCopy}
                className="px-2 py-1 rounded-[6px] bg-white/10 hover:bg-white/20 text-[#ffffff] text-xs font-mono flex items-center gap-1 transition-colors cursor-pointer"
                title="Copy code"
              >
                {copied ? <IconCheck className="w-3 h-3 text-emerald-400" /> : <IconCopy className="w-3 h-3" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="px-2 py-1 rounded-[6px] bg-white/10 hover:bg-white/20 text-[#ffffff] text-xs font-mono flex items-center gap-1 transition-colors cursor-pointer"
                title="Download file"
              >
                <IconDownload className="w-3 h-3" />
                Download
              </button>
            </div>
          </div>

          {/* Sync Result Banner */}
          {syncStatus === 'success' && (
            <div className="p-3 rounded-[8px] bg-[var(--velum-pine)]/15 border border-[var(--velum-pine)]/35 text-[var(--velum-ink)] text-xs flex items-center gap-2">
              <IconCheck className="w-4 h-4 text-[var(--velum-pine)] shrink-0" />
              <span>{syncResultMsg}</span>
            </div>
          )}
          {syncStatus === 'error' && (
            <div className="p-3 rounded-[8px] bg-[var(--velum-danger-soft)] border border-[var(--velum-danger)]/35 text-[var(--velum-danger)] text-xs">
              {syncResultMsg}
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="flex items-center justify-between px-6 py-3.5 bg-[var(--velum-surface-muted)] border-t border-[var(--velum-border)]">
          <div className="text-xs text-[var(--velum-ink-muted)] font-mono truncate max-w-[320px]">
            Synced scene: <span className="font-semibold text-[var(--velum-ink)]">{activeScene.title}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="calque-btn-secondary"
            >
              Close
            </button>
            <button
              type="button"
              disabled={syncStatus === 'syncing'}
              onClick={() => void handleTriggerSync()}
              className="calque-btn-primary disabled:opacity-50"
            >
              <IconTerminal className="w-3.5 h-3.5" />
              {syncStatus === 'syncing' ? 'Syncing with CI…' : 'Trigger Eraserbot PR'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
