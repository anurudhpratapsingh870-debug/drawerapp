import React, { useMemo, useState } from 'react';
import { SceneDocument } from '../../types/excalidraw';
import {
  exportToEraserdiagramFile,
  injectDiagramIntoMarkdown,
  validateEraserdiagramFormat,
} from '../../utils/eraserbotEngine';
import type { SuiteNotification } from '../../utils/notificationInboxEngine';
import { triggerEraserbotSyncOnServer } from '../../services/workspaceApi';
import { IconCheck, IconCopy, IconDownload, IconTerminal } from '../icons/VelumIcons';
import {
  Badge,
  Button,
  CalqueGlidingTabs,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  ErrorState,
  Field,
  Input,
  Select,
  emitCalqueToast,
} from '../ui';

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
      emitCalqueToast({ title: 'Copied diagram sync markup', tone: 'success' });
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      emitCalqueToast({
        title: 'Clipboard access blocked',
        description: 'Select and copy the snippet manually.',
        tone: 'warning',
      });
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
    emitCalqueToast({ title: `Downloaded ${a.download}`, tone: 'success' });
  };

  const handleTriggerSync = async () => {
    setSyncStatus('syncing');
    setSyncResultMsg('');
    try {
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
      const msg = `PR #${result.prNumber ?? 403} created: "${result.commitMessage}" targeting branch ${result.branch || targetBranch}.`;
      setSyncResultMsg(msg);
      emitCalqueToast({ title: `Eraserbot PR #${result.prNumber ?? 403} dispatched`, tone: 'success' });

      const emitted: SuiteNotification = {
        id: `notif_git_${Date.now()}`,
        type: 'git_sync',
        title: `Eraserbot PR #${result.prNumber ?? 403} synced`,
        body: `${activeScene.title} synced to ${result.filePath || filePath} on branch ${result.branch || targetBranch}.`,
        boardId: activeScene.id,
        boardTitle: activeScene.title,
        author: 'calque-eraserbot',
        avatarColor: 'var(--velum-accent-brand)',
        read: false,
        timestamp: 'Just now',
      };
      onSyncSuccess?.(emitted);
    } catch (err) {
      setSyncStatus('error');
      setSyncResultMsg(err instanceof Error ? err.message : 'Failed to dispatch Eraserbot PR.');
    }
  };

  const sceneOptions = useMemo(
    () =>
      availableScenes.map((s) => ({
        value: s.id,
        label: s.title,
        meta: `${s.elements.filter((el) => !el.isDeleted).length} els`,
      })),
    [availableScenes]
  );

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        size="xl"
        aria-labelledby="eraserbot-modal-title"
        className="max-w-3xl max-h-[90vh]"
      >
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-[6px] bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] flex items-center justify-center shrink-0">
              <IconTerminal className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <DialogTitle id="eraserbot-modal-title">Eraserbot CI Git Sync</DialogTitle>
              <DialogDescription>
                Bidirectional diagram-as-code sync for GitHub, GitLab, and CI pipelines
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <DialogBody className="space-y-4 text-sm">
          {availableScenes.length > 0 && (
            <Field label="Target Workspace Board">
              <Select
                id="eraserbot-board-select"
                ariaLabel="Target Workspace Board"
                value={activeScene.id}
                onChange={(val) => {
                  setSelectedSceneId(val);
                  setSyncStatus('idle');
                  setSyncResultMsg('');
                }}
                options={sceneOptions}
              />
            </Field>
          )}

          {/* Branch & Path Configuration */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Target Git Branch">
              <Input
                id="eraserbot-branch-input"
                type="text"
                value={targetBranch}
                onChange={(e) => setTargetBranch(e.target.value)}
                className="font-mono text-xs bg-[var(--velum-surface-subtle)]"
              />
            </Field>
            <Field label="Repository File Path" className="sm:col-span-2">
              <Input
                id="eraserbot-path-input"
                type="text"
                value={filePath}
                onChange={(e) => setFilePath(e.target.value)}
                className="font-mono text-xs bg-[var(--velum-surface-subtle)]"
              />
            </Field>
          </div>

          {/* Sync mode switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <CalqueGlidingTabs<'eraserdiagram' | 'markdown'>
              ariaLabel="Sync file format"
              size="xs"
              value={syncMode}
              onChange={setSyncMode}
              items={[
                { id: 'eraserdiagram', label: '.eraserdiagram File' },
                { id: 'markdown', label: 'Markdown Embed' },
              ]}
            />

            <Badge variant={validation.valid ? 'success' : 'warning'} className="font-mono-tabular tabular-nums">
              <IconCheck className="w-3.5 h-3.5" />
              <span>{validation.valid ? `Valid Schema (${elementsCount} elements)` : 'Invalid'}</span>
            </Badge>
          </div>

          {/* Code preview area */}
          <div className="relative">
            <pre className="p-3.5 bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] font-mono text-xs rounded-[8px] max-h-52 overflow-auto velum-thin-scroll border border-[var(--velum-border-strong)] leading-relaxed">
              <code>{activeContent}</code>
            </pre>
            <div className="absolute top-2 right-2 flex items-center gap-1">
              <Button variant="secondary" size="xs" onClick={() => void handleCopy()} title="Copy code">
                {copied ? <IconCheck className="w-3 h-3 text-[var(--velum-pine)]" /> : <IconCopy className="w-3 h-3" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </Button>
              <Button variant="secondary" size="xs" onClick={handleDownload} title="Download file">
                <IconDownload className="w-3 h-3" />
                <span>Download</span>
              </Button>
            </div>
          </div>

          {syncStatus === 'success' && (
            <div
              role="status"
              className="p-3 rounded-[8px] bg-[var(--velum-success-soft)] border border-[color-mix(in_srgb,var(--velum-success)_30%,transparent)] text-[var(--velum-ink)] text-xs flex items-center gap-2"
            >
              <IconCheck className="w-4 h-4 text-[var(--velum-pine)] shrink-0" />
              <span>{syncResultMsg}</span>
            </div>
          )}
          {syncStatus === 'error' && (
            <ErrorState
              compact
              title="Eraserbot PR sync failed"
              message={syncResultMsg}
              onRetry={() => void handleTriggerSync()}
            />
          )}
        </DialogBody>

        <DialogFooter className="justify-between">
          <div className="text-xs text-[var(--velum-ink-muted)] font-mono truncate max-w-[320px]">
            Synced scene: <span className="font-semibold text-[var(--velum-ink)]">{activeScene.title}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button variant="secondary" size="sm" onClick={onClose}>
              Close
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={syncStatus === 'syncing'}
              onClick={() => void handleTriggerSync()}
            >
              {syncStatus !== 'syncing' && <IconTerminal className="w-3.5 h-3.5" />}
              <span>{syncStatus === 'syncing' ? 'Syncing with CI…' : 'Trigger Eraserbot PR'}</span>
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
