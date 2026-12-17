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
      avatarColor: '#6366f1',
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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in"
    >
      <div
        className="w-full max-w-3xl bg-white dark:bg-[#121214] border border-[#e6e6e6] dark:border-[#2a2a2e] rounded-xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden text-neutral-900 dark:text-neutral-100"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#e6e6e6] dark:border-[#2a2a2e]">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-mono font-bold text-sm">
              <IconTerminal className="w-4 h-4" />
            </div>
            <div>
              <h2 id="eraserbot-modal-title" className="text-base font-semibold">Eraserbot CI Git Sync</h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Bidirectional diagram-as-code sync for GitHub, GitLab, and CI pipelines
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 transition-colors cursor-pointer"
          >
            <IconClose className="w-5 h-5" />
          </button>
        </div>

        {/* Content body */}
        <div className="p-6 space-y-4 overflow-y-auto text-sm">
          {/* Board Selector */}
          {availableScenes.length > 0 && (
            <div>
              <label
                htmlFor="eraserbot-board-select"
                className="block text-xs font-mono uppercase tracking-wider text-neutral-500 mb-1"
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
                className="w-full px-3 py-2 text-xs font-medium rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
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
                className="block text-xs font-mono uppercase tracking-wider text-neutral-500 mb-1"
              >
                Target Git Branch
              </label>
              <input
                id="eraserbot-branch-input"
                type="text"
                value={targetBranch}
                onChange={(e) => setTargetBranch(e.target.value)}
                className="w-full px-3 py-1.5 font-mono text-xs rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>
            <div className="sm:col-span-2">
              <label
                htmlFor="eraserbot-path-input"
                className="block text-xs font-mono uppercase tracking-wider text-neutral-500 mb-1"
              >
                Repository File Path
              </label>
              <input
                id="eraserbot-path-input"
                type="text"
                value={filePath}
                onChange={(e) => setFilePath(e.target.value)}
                className="w-full px-3 py-1.5 font-mono text-xs rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>
          </div>

          {/* Sync mode switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="inline-flex rounded-lg border border-neutral-300 dark:border-neutral-700 p-0.5 bg-neutral-100 dark:bg-neutral-800 text-xs">
              <button
                type="button"
                onClick={() => setSyncMode('eraserdiagram')}
                className={`px-3 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                  syncMode === 'eraserdiagram'
                    ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white shadow-sm'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                }`}
              >
                .eraserdiagram File
              </button>
              <button
                type="button"
                onClick={() => setSyncMode('markdown')}
                className={`px-3 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                  syncMode === 'markdown'
                    ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white shadow-sm'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                }`}
              >
                Markdown Embed
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className={`inline-flex items-center gap-1 font-mono ${validation.valid ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-500'}`}>
                <IconCheck className="w-3.5 h-3.5" />
                {validation.valid ? `Valid Schema (${elementsCount} elements)` : 'Invalid'}
              </span>
            </div>
          </div>

          {/* Code preview area */}
          <div className="relative">
            <pre className="p-3 bg-neutral-950 text-neutral-200 font-mono text-xs rounded-lg max-h-52 overflow-auto border border-neutral-800 leading-relaxed">
              <code>{activeContent}</code>
            </pre>
            <div className="absolute top-2 right-2 flex items-center gap-1">
              <button
                type="button"
                onClick={handleCopy}
                className="px-2 py-1 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-mono flex items-center gap-1 transition-colors cursor-pointer"
                title="Copy code"
              >
                {copied ? <IconCheck className="w-3 h-3 text-emerald-400" /> : <IconCopy className="w-3 h-3" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="px-2 py-1 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-mono flex items-center gap-1 transition-colors cursor-pointer"
                title="Download file"
              >
                <IconDownload className="w-3 h-3" />
                Download
              </button>
            </div>
          </div>

          {/* Sync Result Banner */}
          {syncStatus === 'success' && (
            <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs flex items-center gap-2">
              <IconCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{syncResultMsg}</span>
            </div>
          )}
          {syncStatus === 'error' && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 text-xs">
              {syncResultMsg}
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="flex items-center justify-between px-6 py-3.5 bg-neutral-50 dark:bg-[#18181b] border-t border-[#e6e6e6] dark:border-[#2a2a2e]">
          <div className="text-xs text-neutral-500 font-mono truncate max-w-[320px]">
            Synced scene: <span className="font-semibold text-neutral-800 dark:text-neutral-200">{activeScene.title}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs font-medium transition-colors cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              disabled={syncStatus === 'syncing'}
              onClick={() => void handleTriggerSync()}
              className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium transition-colors flex items-center gap-1.5 shadow-sm disabled:opacity-50 cursor-pointer"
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
