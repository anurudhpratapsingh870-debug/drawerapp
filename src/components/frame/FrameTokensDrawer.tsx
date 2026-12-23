import React, { useMemo, useState } from 'react';
import {
  DEFAULT_TOKEN_MODES,
  FrameDesignTokens,
  FrameState,
  FrameTokenModeId,
  FrameTokenPalette,
  computeDesignSystemAudit,
  exportTokensToCssVariables,
  exportTokensToTailwindV4Theme,
  exportTokensToW3cJson,
  importW3cTokensJson,
  resolveActiveTokenPalette,
  snapHexColorsToTokens,
} from '../../utils/frameEngine';
import {
  generateDesignMdFromState,
  importDesignMdIntoTokens,
} from '../../utils/frameStudioPro';
import { IconCheck, IconClose, IconCopy, IconDownload, IconSpark } from '../icons/VelumIcons';
import { authorizedFetch } from '../../services/clientAuth';

interface FrameTokensDrawerProps {
  title?: string;
  state: FrameState;
  onUpdateState: (next: FrameState) => void;
  onClose: () => void;
  onShowToast: (msg: string) => void;
}

const TOKEN_MODES: { id: FrameTokenModeId; label: string }[] = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'high-contrast', label: 'High Contrast' },
  { id: 'warm-editorial', label: 'Warm Editorial' },
];

const PALETTE_FIELDS: { key: keyof FrameTokenPalette; label: string }[] = [
  { key: 'surface', label: 'Surface' },
  { key: 'surfaceAlt', label: 'Surface Alt' },
  { key: 'textPrimary', label: 'Text Ink' },
  { key: 'textMuted', label: 'Muted Ink' },
  { key: 'border', label: 'Border' },
  { key: 'accent', label: 'Primary Accent' },
  { key: 'accentText', label: 'Accent Text' },
];

export function FrameTokensDrawer({
  title = 'Calque Frame Project',
  state,
  onUpdateState,
  onClose,
  onShowToast,
}: FrameTokensDrawerProps) {
  const [activeTab, setActiveTab] = useState<'tokens' | 'css' | 'w3c' | 'designmd'>('tokens');
  const [copiedCode, setCopiedCode] = useState(false);
  const [importDraft, setImportDraft] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [designMdDraft, setDesignMdDraft] = useState<string | null>(null);
  const [designMdError, setDesignMdError] = useState<string | null>(null);
  const [aiBrandPrompt, setAiBrandPrompt] = useState('');
  const [aiTokensLoading, setAiTokensLoading] = useState(false);
  const [aiTokensError, setAiTokensError] = useState<string | null>(null);

  const activeMode: FrameTokenModeId =
    state.tokens.activeMode || state.tokens.previewMode || 'light';
  const palette = useMemo(() => resolveActiveTokenPalette(state.tokens), [state.tokens]);
  const dsAudit = useMemo(() => computeDesignSystemAudit(state), [state]);
  const cssCode = useMemo(() => exportTokensToCssVariables(state.tokens), [state.tokens]);
  const twThemeCode = useMemo(() => exportTokensToTailwindV4Theme(state.tokens), [state.tokens]);
  const w3cJson = useMemo(() => exportTokensToW3cJson(state.tokens), [state.tokens]);
  const liveDesignMd = useMemo(
    () => generateDesignMdFromState(title, state),
    [title, state]
  );
  const designMdValue =
    designMdDraft !== null
      ? designMdDraft
      : state.designMd?.autoSync === false && state.designMd?.markdown
      ? state.designMd.markdown
      : liveDesignMd;

  const updateTokens = (patch: Partial<FrameDesignTokens>) => {
    onUpdateState({
      ...state,
      tokens: {
        ...state.tokens,
        ...patch,
      },
    });
  };

  const handleSelectMode = (modeId: FrameTokenModeId) => {
    updateTokens({
      activeMode: modeId,
      previewMode: modeId === 'dark' ? 'dark' : 'light',
    });
    onShowToast(`Switched tokens to ${modeId}`);
  };

  const handleApplyDensity = (density: 'compact' | 'cozy') => {
    const nextPad = density === 'compact' ? 16 : 24;
    const nextGap = density === 'compact' ? 10 : 16;
    onUpdateState({
      ...state,
      tokens: {
        ...state.tokens,
        density,
        spacingUnit: density === 'compact' ? 8 : 16,
      },
      artboards: state.artboards.map((ab) => ({
        ...ab,
        gap: nextGap,
        padding: nextPad,
      })),
    });
    onShowToast(`Applied ${density} spacing density across artboards`);
  };

  const handleUpdatePaletteKey = (key: keyof FrameTokenPalette, value: string) => {
    const currentModes = state.tokens.modes || {
      light: { ...DEFAULT_TOKEN_MODES.light },
      dark: { ...DEFAULT_TOKEN_MODES.dark },
      'high-contrast': { ...DEFAULT_TOKEN_MODES['high-contrast'] },
      'warm-editorial': { ...DEFAULT_TOKEN_MODES['warm-editorial'] },
    };
    updateTokens({
      modes: {
        ...currentModes,
        [activeMode]: {
          ...palette,
          [key]: value,
        },
      },
    });
  };

  const handleCopyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1600);
      onShowToast(`Copied ${label}`);
    } catch {
      onShowToast(`Ready to download ${label}`);
    }
  };

  const handleDownloadW3c = () => {
    const blob = new Blob([w3cJson], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `calque-frame-${activeMode}.tokens.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onShowToast('Downloaded W3C .tokens.json');
  };

  const handleImportW3c = () => {
    if (!importDraft.trim()) {
      setImportError('Paste W3C Design Tokens JSON before importing.');
      return;
    }
    const res = importW3cTokensJson(importDraft, state.tokens);
    if (!res.ok) {
      setImportError(res.error);
      return;
    }
    setImportError(null);
    onUpdateState({ ...state, tokens: res.tokens });
    setImportDraft('');
    onShowToast('Imported W3C design tokens');
  };

  const handleAiGenerateTokens = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiBrandPrompt.trim() || aiTokensLoading) return;
    setAiTokensLoading(true);
    setAiTokensError(null);
    try {
      const resp = await authorizedFetch('/api/ai/studio-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'frame-generate-tokens',
          prompt: aiBrandPrompt.trim(),
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok || !data.result?.modes) {
        throw new Error(data.error || 'AI token synthesis failed.');
      }
      updateTokens({
        modes: data.result.modes,
        ...(data.result.radiusScale ? { radiusScale: data.result.radiusScale } : {}),
        ...(data.result.accentSwatch ? { accentSwatch: data.result.accentSwatch } : {}),
      });
      setAiBrandPrompt('');
      onShowToast(data.result.summary || 'Synthesized brand design tokens');
    } catch (err) {
      setAiTokensError(err instanceof Error ? err.message : 'AI token synthesis failed.');
    } finally {
      setAiTokensLoading(false);
    }
  };

  const handleSnapColorsToTokens = () => {
    const res = snapHexColorsToTokens(state);
    if (res.snappedCount === 0) {
      onShowToast('All node colors already match active tokens');
      return;
    }
    onUpdateState(res.state);
    onShowToast(`Snapped ${res.snappedCount} hardcoded color${res.snappedCount === 1 ? '' : 's'} to tokens`);
  };

  return (
    <div
      data-testid="frame-tokens-drawer"
      role="dialog"
      aria-label="Design Tokens and Variables"
      data-side="right"
      className="fixed top-[44px] bottom-0 right-0 z-50 w-full max-w-[380px] border-l border-[var(--velum-border)] bg-[var(--velum-surface)] shadow-[var(--shadow-l3)] flex flex-col overflow-hidden"
    >
      <div className="px-4 py-3 border-b border-[var(--velum-border)] flex items-center justify-between gap-2">
        <div>
          <h2 className="text-[13.5px] font-semibold">Tokens &amp; DESIGN.md</h2>
          <p className="text-[11px] text-[var(--velum-ink-muted)]">W3C DTCG variables &amp; AI system contract</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Design Tokens drawer"
          className="calque-icon-btn !w-7 !h-7"
        >
          <IconClose size={14} />
        </button>
      </div>

      {/* Sub-navigation */}
      <div className="px-4 py-2 border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60">
        <div className="calque-segment-track w-full grid grid-cols-4">
          {(
            [
              { id: 'tokens', label: 'Variables' },
              { id: 'css', label: 'CSS' },
              { id: 'w3c', label: 'W3C' },
              { id: 'designmd', label: 'DESIGN.md' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              data-testid={`frame-tokens-tab-${tab.id}`}
              data-active={activeTab === tab.id ? 'true' : 'false'}
              onClick={() => setActiveTab(tab.id)}
              className="calque-segment-btn !px-1 !text-[11px] whitespace-nowrap"
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto velum-thin-scroll p-4 space-y-4 text-[12px]">
        {activeTab === 'tokens' && (
          <>
            {/* AI Brand Token Synthesizer */}
            <form
              data-testid="frame-ai-tokens-form"
              onSubmit={handleAiGenerateTokens}
              className="rounded-[8px] border border-[var(--velum-accent-brand)]/35 bg-[var(--velum-accent-soft)]/35 p-2.5 space-y-2"
            >
              <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--velum-accent-ink)]">
                <IconSpark size={12} className="text-[var(--velum-accent-brand)] shrink-0" />
                <span>AI brand token synthesizer</span>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={aiBrandPrompt}
                  onChange={(e) => setAiBrandPrompt(e.target.value)}
                  disabled={aiTokensLoading}
                  placeholder="e.g. Fintech cobalt + crisp slate..."
                  className="flex-1 min-w-0 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] px-2 py-1 text-[11.5px] focus:outline-none focus:border-[var(--velum-accent-brand)]"
                />
                <button
                  type="submit"
                  disabled={aiTokensLoading || !aiBrandPrompt.trim()}
                  className="calque-btn-primary !h-7 !px-2.5 !text-[11px] disabled:opacity-40 shrink-0"
                >
                  {aiTokensLoading ? '…' : 'Apply'}
                </button>
              </div>
              {aiTokensError && (
                <div className="text-[11px] text-[var(--velum-danger)]">{aiTokensError}</div>
              )}
            </form>

            {/* Mode Switcher */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-medium text-[var(--velum-ink-muted)]">
                Active token mode
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {TOKEN_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    data-testid={`frame-token-mode-${m.id}`}
                    onClick={() => handleSelectMode(m.id)}
                    className={`h-8 px-2.5 rounded-[6px] border text-[11.5px] font-medium cursor-pointer text-left flex items-center justify-between whitespace-nowrap transition-colors ${
                      activeMode === m.id
                        ? 'bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] border-transparent font-semibold'
                        : 'border-[var(--velum-border)] hover:border-[var(--velum-border-strong)] bg-[var(--velum-surface)]'
                    }`}
                  >
                    <span>{m.label}</span>
                    {activeMode === m.id && <IconCheck size={12} />}
                  </button>
                ))}
              </div>
            </div>

            {/* Scale, Density & Grid */}
            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[var(--velum-border)]">
              <div className="space-y-1.5">
                <span className="text-[11px] font-medium text-[var(--velum-ink-muted)]">Corner radius</span>
                <div className="calque-segment-track w-full grid grid-cols-3">
                  {([4, 10, 16] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      data-active={state.tokens.radiusScale === r ? 'true' : 'false'}
                      onClick={() => updateTokens({ radiusScale: r })}
                      className="calque-segment-btn !px-1 font-mono !text-[11px]"
                    >
                      {r}px
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-[11px] font-medium text-[var(--velum-ink-muted)]">Density mode</span>
                <div className="calque-segment-track w-full grid grid-cols-2">
                  {(['compact', 'cozy'] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      data-testid={`frame-token-density-${d}`}
                      data-active={(state.tokens.density || 'cozy') === d ? 'true' : 'false'}
                      onClick={() => handleApplyDensity(d)}
                      className="calque-segment-btn !px-1 capitalize !text-[11px]"
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Artboard Layout Grid Overlay */}
            <div className="space-y-1.5 pt-2 border-t border-[var(--velum-border)]">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-[var(--velum-ink-muted)]">Artboard layout grid</span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateState({ ...state, showLayoutGrid: !state.showLayoutGrid })
                  }
                  className="font-mono text-[11px] text-[var(--velum-accent-ink)] underline cursor-pointer"
                >
                  {state.showLayoutGrid ? 'Hide Grid' : 'Show Grid'}
                </button>
              </div>
              <div className="calque-segment-track w-full grid grid-cols-3">
                {(
                  [
                    { id: 'baseline', label: '8px Grid' },
                    { id: 'columns-4', label: '4 Cols' },
                    { id: 'columns-12', label: '12 Cols' },
                  ] as const
                ).map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    data-active={
                      state.showLayoutGrid && (state.layoutGridStyle || 'baseline') === g.id
                        ? 'true'
                        : 'false'
                    }
                    onClick={() =>
                      onUpdateState({
                        ...state,
                        showLayoutGrid: true,
                        layoutGridStyle: g.id,
                      })
                    }
                    className="calque-segment-btn font-mono !text-[11px]"
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Editable Semantic Color Tokens */}
            <div className="space-y-2 pt-2 border-t border-[var(--velum-border)]">
              <div className="text-[11px] font-medium text-[var(--velum-ink-muted)]">
                Semantic palette ({activeMode})
              </div>
              <div className="space-y-1.5">
                {PALETTE_FIELDS.map((field) => (
                  <div
                    key={field.key}
                    className="flex items-center justify-between gap-2 rounded-[6px] border border-[var(--velum-border)] px-2.5 py-1.5 bg-[var(--velum-surface)]"
                  >
                    <span className="text-[11.5px] font-medium">{field.label}</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] text-[var(--velum-ink-muted)] tabular-nums">
                        {palette[field.key]}
                      </span>
                      <input
                        type="color"
                        aria-label={`Edit ${field.label} color`}
                        value={palette[field.key]}
                        onChange={(e) => handleUpdatePaletteKey(field.key, e.target.value)}
                        className="w-6 h-6 rounded-[4px] border border-[var(--velum-border)] cursor-pointer bg-transparent p-0"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Design System Adoption Audit + 1-click Snap Auto-Fix */}
            <div className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[11px] font-medium text-[var(--velum-ink-muted)]">
                  Design system coverage
                </div>
                <button
                  type="button"
                  data-testid="frame-snap-tokens-btn"
                  onClick={handleSnapColorsToTokens}
                  className="font-mono text-[11px] font-semibold text-[var(--velum-accent-ink)] underline cursor-pointer"
                >
                  Snap Hexes → Tokens
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2 font-mono tabular-nums">
                <div>
                  <div className="text-[15px] font-bold">{dsAudit.tokenCoveragePct}%</div>
                  <div className="text-[11px] text-[var(--velum-ink-muted)]">Tokenized</div>
                </div>
                <div>
                  <div className="text-[15px] font-bold">{dsAudit.componentAdoptionPct}%</div>
                  <div className="text-[11px] text-[var(--velum-ink-muted)]">Components</div>
                </div>
                <div>
                  <div className="text-[15px] font-bold">{dsAudit.masterCount}</div>
                  <div className="text-[11px] text-[var(--velum-ink-muted)]">Masters</div>
                </div>
              </div>
            </div>
          </>
        )}

        {activeTab === 'css' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-[var(--velum-ink-muted)]">
                CSS custom properties
              </span>
              <button
                type="button"
                onClick={() => handleCopyText(cssCode, 'CSS Variables')}
                className="calque-btn-primary !h-7 !px-2.5 !text-[11px]"
              >
                {copiedCode ? <IconCheck size={12} /> : <IconCopy size={12} />}
                <span>{copiedCode ? 'Copied' : 'Copy CSS'}</span>
              </button>
            </div>
            <pre
              data-testid="frame-tokens-css-output"
              tabIndex={0}
              aria-label="Generated CSS design tokens"
              className="p-3 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] font-mono text-[11px] leading-relaxed overflow-x-auto focus:outline-none focus:ring-2 focus:ring-[var(--velum-accent-ring)]"
            >
              {cssCode}
            </pre>

            <div className="pt-2 border-t border-[var(--velum-border)] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-[var(--velum-ink-muted)]">
                  Tailwind v4 @theme
                </span>
                <button
                  type="button"
                  data-testid="frame-tokens-copy-tw4"
                  onClick={() => handleCopyText(twThemeCode, 'Tailwind v4 @theme')}
                  className="calque-btn-secondary !h-7 !px-2.5 !text-[11px]"
                >
                  <IconCopy size={12} />
                  <span>Copy @theme</span>
                </button>
              </div>
              <pre
                tabIndex={0}
                aria-label="Generated design tokens preview"
                className="p-3 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] font-mono text-[11px] leading-relaxed overflow-x-auto focus:outline-none focus:ring-2 focus:ring-[var(--velum-accent-ring)]"
              >
                {twThemeCode}
              </pre>
            </div>
          </div>
        )}

        {activeTab === 'w3c' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-[var(--velum-ink-muted)]">
                W3C Design Tokens (.tokens.json)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleCopyText(w3cJson, 'W3C JSON')}
                  className="calque-btn-secondary !h-7 !px-2.5 !text-[11px]"
                >
                  <IconCopy size={12} />
                  <span>Copy</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadW3c}
                  className="calque-btn-primary !h-7 !px-2.5 !text-[11px]"
                >
                  <IconDownload size={12} />
                  <span>Export</span>
                </button>
              </div>
            </div>
            <pre
              data-testid="frame-tokens-w3c-output"
              tabIndex={0}
              aria-label="Generated W3C design tokens JSON"
              className="p-3 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] font-mono text-[11px] leading-relaxed overflow-x-auto max-h-56 focus:outline-none focus:ring-2 focus:ring-[var(--velum-accent-ring)]"
            >
              {w3cJson}
            </pre>

            <div className="pt-2 border-t border-[var(--velum-border)] space-y-2">
              <span className="font-mono text-[11px] uppercase text-[var(--velum-ink-muted)]">
                Import W3C JSON into Active Mode
              </span>
              <textarea
                rows={4}
                value={importDraft}
                onChange={(e) => setImportDraft(e.target.value)}
                placeholder='{"color": {"accent": {"$value": "#111111"}}}'
                className="w-full rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] p-2.5 font-mono text-[11px] focus:outline-none focus:border-[var(--velum-accent-brand)]"
              />
              {importError && (
                <div className="text-[11px] text-[var(--velum-danger)] font-medium">{importError}</div>
              )}
              <button
                type="button"
                onClick={handleImportW3c}
                className="calque-btn-secondary w-full !h-8"
              >
                Apply Imported Tokens
              </button>
            </div>
          </div>
        )}

        {activeTab === 'designmd' && (
          <div className="flex flex-col h-full min-h-[420px] gap-3" data-testid="frame-designmd-panel">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-[var(--velum-ink-muted)]">
                Portable DESIGN.md spec
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleCopyText(designMdValue, 'DESIGN.md')}
                  className="calque-btn-secondary !h-7 !px-2 !text-[11px]"
                >
                  <IconCopy size={12} />
                  <span>Copy</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const blob = new Blob([designMdValue], { type: 'text/markdown;charset=utf-8' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = 'DESIGN.md';
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
                    onShowToast('Downloaded DESIGN.md');
                  }}
                  className="calque-btn-primary !h-7 !px-2 !text-[11px]"
                >
                  <IconDownload size={12} />
                  <span>Download</span>
                </button>
              </div>
            </div>

            <p className="text-[11px] leading-snug text-[var(--velum-ink-muted)]">
              Automatically grounded into every AI prompt, variant run, and MCP handoff packet.
              Edit below and apply to push tokens back onto the canvas.
            </p>

            <textarea
              data-testid="frame-designmd-editor"
              rows={20}
              value={designMdValue}
              onChange={(e) => {
                setDesignMdDraft(e.target.value);
                setDesignMdError(null);
              }}
              spellCheck={false}
              aria-label="DESIGN.md specification editor"
              className="w-full flex-1 min-h-[300px] resize-none rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/60 p-2.5 font-mono text-[10.5px] leading-relaxed text-[var(--velum-ink)] focus:border-[var(--velum-accent-brand)] focus:outline-none"
            />

            {designMdError && (
              <div className="text-[11px] font-medium text-[var(--velum-danger)]">{designMdError}</div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setDesignMdDraft(null);
                  setDesignMdError(null);
                  onUpdateState({
                    ...state,
                    designMd: {
                      ...state.designMd,
                      markdown: liveDesignMd,
                      autoSync: true,
                      lastSyncedAt: new Date().toISOString(),
                    },
                  });
                  onShowToast('Resynced DESIGN.md from live canvas tokens');
                }}
                className="calque-btn-secondary !h-8 !text-[11.5px]"
              >
                Reset from canvas
              </button>
              <button
                type="button"
                data-testid="frame-designmd-apply-btn"
                onClick={() => {
                  const res = importDesignMdIntoTokens(designMdValue, state.tokens);
                  if (!res.ok) {
                    setDesignMdError(res.error);
                    return;
                  }
                  setDesignMdError(null);
                  setDesignMdDraft(null);
                  onUpdateState({
                    ...state,
                    tokens: res.tokens,
                    designMd: res.designMd,
                  });
                  onShowToast('Applied DESIGN.md tokens to canvas');
                }}
                className="calque-btn-primary !h-8 !text-[11.5px]"
              >
                Apply to tokens
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
