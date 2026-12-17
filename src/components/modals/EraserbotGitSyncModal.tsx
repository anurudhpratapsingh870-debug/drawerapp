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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 animate-fade-in"
    >
      <div
        className="w-full max-w-3xl bg-white dark:bg-[#141416] border border-[#e6e6e6] dark:border-[#27272a] rounded-[24px] shadow-[0_12px_32px_rgba(0,0,0,0.18)] flex flex-col max-h-[90vh] overflow-hidden text-[#000000] dark:text-[#ffffff]"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#e6e6e6] dark:border-[#27272a]">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-[#f7f7f5] dark:bg-[#1b1b1f] text-[#000000] dark:text-[#ffffff] flex items-center justify-center">
              <IconTerminal className="w-4 h-4" />
            </div>
            <div>
              <h2 id="eraserbot-modal-title" className="text-base font-semibold tracking-[-0.01em]">Eraserbot CI Git Sync</h2>
              <p className="text-xs text-[#52525b] dark:text-[#a1a1aa]">
                Bidirectional diagram-as-code sync for GitHub, GitLab, and CI pipelines
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close dialog"
            className="w-8 h-8 rounded-full bg-[#f7f7f5] dark:bg-[#1b1b1f] hover:bg-[#e6e6e6] dark:hover:bg-[#27272a] text-[#000000] dark:text-[#ffffff] flex items-center justify-center transition-colors cursor-pointer"
          >
            <IconClose className="w-4 h-4" />
          </button>
        </div>

        {/* Content body */}
        <div className="p-6 space-y-4 overflow-y-auto text-sm">
          {/* Board Selector */}
          {availableScenes.length > 0 && (
            <div>
              <label
                htmlFor="eraserbot-board-select"
                className="block text-xs font-mono uppercase tracking-[0.05em] text-[#52525b] dark:text-[#a1a1aa] mb-1"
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
                className="w-full px-3 py-2 text-xs font-medium rounded-[8px] border border-[#e6e6e6] dark:border-[#27272a] bg-white dark:bg-[#1b1b1f] text-[#000000] dark:text-[#ffffff] focus:outline-none focus:ring-1 focus:ring-[#000000] dark:focus:ring-[#ffffff]"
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
                className="block text-xs font-mono uppercase tracking-[0.05em] text-[#52525b] dark:text-[#a1a1aa] mb-1"
              >
                Target Git Branch
              </label>
              <input
                id="eraserbot-branch-input"
                type="text"
                value={targetBranch}
                onChange={(e) => setTargetBranch(e.target.value)}
                className="w-full px-3 py-2 font-mono text-xs rounded-[8px] border border-[#e6e6e6] dark:border-[#27272a] bg-white dark:bg-[#1b1b1f] text-[#000000] dark:text-[#ffffff] focus:outline-none focus:ring-1 focus:ring-[#000000] dark:focus:ring-[#ffffff]"
              />
            </div>
            <div className="sm:col-span-2">
              <label
                htmlFor="eraserbot-path-input"
                className="block text-xs font-mono uppercase tracking-[0.05em] text-[#52525b] dark:text-[#a1a1aa] mb-1"
              >
                Repository File Path
              </label>
              <input
                id="eraserbot-path-input"
                type="text"
                value={filePath}
                onChange={(e) => setFilePath(e.target.value)}
                className="w-full px-3 py-2 font-mono text-xs rounded-[8px] border border-[#e6e6e6] dark:border-[#27272a] bg-white dark:bg-[#1b1b1f] text-[#000000] dark:text-[#ffffff] focus:outline-none focus:ring-1 focus:ring-[#000000] dark:focus:ring-[#ffffff]"
              />
            </div>
          </div>

          {/* Sync mode switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="inline-flex rounded-[50px] border border-[#e6e6e6] dark:border-[#27272a] p-0.5 bg-[#f7f7f5] dark:bg-[#1b1b1f] text-xs">
              <button
                type="button"
                onClick={() => setSyncMode('eraserdiagram')}
                className={`px-3 py-1 rounded-[50px] font-medium transition-colors cursor-pointer ${
                  syncMode === 'eraserdiagram'
                    ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                    : 'text-[#52525b] dark:text-[#a1a1aa] hover:text-[#000000] dark:hover:text-[#ffffff]'
                }`}
              >
                .eraserdiagram File
              </button>
              <button
                type="button"
                onClick={() => setSyncMode('markdown')}
                className={`px-3 py-1 rounded-[50px] font-medium transition-colors cursor-pointer ${
                  syncMode === 'markdown'
                    ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                    : 'text-[#52525b] dark:text-[#a1a1aa] hover:text-[#000000] dark:hover:text-[#ffffff]'
                }`}
              >
                Markdown Embed
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className={`inline-flex items-center gap-1 font-mono ${validation.valid ? 'text-[#1ea64a]' : 'text-amber-500'}`}>
                <IconCheck className="w-3.5 h-3.5" />
                {validation.valid ? `Valid Schema (${elementsCount} elements)` : 'Invalid'}
              </span>
            </div>
          </div>

          {/* Code preview area */}
          <div className="relative">
            <pre className="p-3 bg-[#0a0a0b] text-[#ffffff] font-mono text-xs rounded-[8px] max-h-52 overflow-auto border border-[#27272a] leading-relaxed">
              <code>{activeContent}</code>
            </pre>
            <div className="absolute top-2 right-2 flex items-center gap-1">
              <button
                type="button"
                onClick={handleCopy}
                className="px-2.5 py-1 rounded-[50px] bg-[#1b1b1f] hover:bg-[#27272a] text-[#ffffff] text-xs font-mono flex items-center gap-1 transition-colors cursor-pointer"
                title="Copy code"
              >
                {copied ? <IconCheck className="w-3 h-3 text-[#1ea64a]" /> : <IconCopy className="w-3 h-3" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="px-2.5 py-1 rounded-[50px] bg-[#1b1b1f] hover:bg-[#27272a] text-[#ffffff] text-xs font-mono flex items-center gap-1 transition-colors cursor-pointer"
                title="Download file"
              >
                <IconDownload className="w-3 h-3" />
                Download
              </button>
            </div>
          </div>

          {/* Sync Result Banner */}
          {syncStatus === 'success' && (
            <div className="p-3 rounded-[8px] bg-[#c8e6cd] dark:bg-emerald-950/40 border border-[#e6e6e6] dark:border-emerald-800 text-[#000000] dark:text-emerald-200 text-xs flex items-center gap-2">
              <IconCheck className="w-4 h-4 text-[#1ea64a] shrink-0" />
              <span>{syncResultMsg}</span>
            </div>
          )}
          {syncStatus === 'error' && (
            <div className="p-3 rounded-[8px] bg-[#efd4d4] dark:bg-red-950/40 border border-[#e6e6e6] dark:border-red-800 text-[#000000] dark:text-red-200 text-xs">
              {syncResultMsg}
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="flex items-center justify-between px-6 py-3.5 bg-[#f7f7f5] dark:bg-[#1b1b1f] border-t border-[#e6e6e6] dark:border-[#27272a]">
          <div className="text-xs text-[#52525b] dark:text-[#a1a1aa] font-mono truncate max-w-[320px]">
            Synced scene: <span className="font-semibold text-[#000000] dark:text-[#ffffff]">{activeScene.title}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-[50px] bg-white dark:bg-[#141416] border border-[#e6e6e6] dark:border-[#27272a] hover:bg-[#e6e6e6]/40 dark:hover:bg-[#27272a] text-xs font-medium transition-colors cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              disabled={syncStatus === 'syncing'}
              onClick={() => void handleTriggerSync()}
              className="px-4 py-1.5 rounded-[50px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] hover:opacity-90 text-xs font-medium transition-opacity flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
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
