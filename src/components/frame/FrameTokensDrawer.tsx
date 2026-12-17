import React, { useMemo, useState } from 'react';
import {
  DEFAULT_TOKEN_MODES,
  FrameDesignTokens,
  FrameState,
  FrameTokenModeId,
  FrameTokenPalette,
  computeDesignSystemAudit,
  exportTokensToCssVariables,
  exportTokensToW3cJson,
  importW3cTokensJson,
  resolveActiveTokenPalette,
} from '../../utils/frameEngine';
import { IconCheck, IconClose, IconCopy, IconDownload } from '../icons/VelumIcons';

interface FrameTokensDrawerProps {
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
  state,
  onUpdateState,
  onClose,
  onShowToast,
}: FrameTokensDrawerProps) {
  const [activeTab, setActiveTab] = useState<'tokens' | 'css' | 'w3c'>('tokens');
  const [copiedCode, setCopiedCode] = useState(false);
  const [importDraft, setImportDraft] = useState('');
  const [importError, setImportError] = useState<string | null>(null);

  const activeMode: FrameTokenModeId =
    state.tokens.activeMode || state.tokens.previewMode || 'light';
  const palette = useMemo(() => resolveActiveTokenPalette(state.tokens), [state.tokens]);
  const dsAudit = useMemo(() => computeDesignSystemAudit(state), [state]);
  const cssCode = useMemo(() => exportTokensToCssVariables(state.tokens), [state.tokens]);
  const w3cJson = useMemo(() => exportTokensToW3cJson(state.tokens), [state.tokens]);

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

  return (
    <div
      data-testid="frame-tokens-drawer"
      role="dialog"
      aria-label="Design Tokens and Variables"
      className="fixed inset-y-14 right-0 z-40 w-full max-w-[390px] border-l border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] shadow-[0_12px_32px_rgba(0,0,0,0.18)] flex flex-col overflow-hidden"
    >
      <div className="px-4 py-3 border-b border-[#e6e6e6] dark:border-[#2a2a2e] flex items-center justify-between gap-2">
        <div>
          <h2 className="text-[13.5px] font-semibold">Design Tokens &amp; Modes</h2>
          <p className="font-mono text-[10.5px] opacity-60">W3C DTCG Variables · Live Theme Engine</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Design Tokens drawer"
          className="w-7 h-7 rounded-[8px] hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] flex items-center justify-center cursor-pointer"
        >
          <IconClose size={14} />
        </button>
      </div>

      {/* Sub-navigation */}
      <div className="px-4 py-2 border-b border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#111113] flex items-center gap-1">
        {(
          [
            { id: 'tokens', label: 'Variables' },
            { id: 'css', label: 'CSS Vars' },
            { id: 'w3c', label: 'W3C JSON' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            data-testid={`frame-tokens-tab-${tab.id}`}
            onClick={() => setActiveTab(tab.id)}
            className={`h-7 px-3 rounded-[8px] text-[11.5px] font-medium cursor-pointer whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                : 'opacity-70 hover:opacity-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-[12px]">
        {activeTab === 'tokens' && (
          <>
            {/* Mode Switcher */}
            <div className="space-y-1.5">
              <div className="font-mono text-[10px] uppercase tracking-[0.05em] opacity-65">
                Active Token Mode
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {TOKEN_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    data-testid={`frame-token-mode-${m.id}`}
                    onClick={() => handleSelectMode(m.id)}
                    className={`h-8 px-2.5 rounded-[8px] border text-[11.5px] font-medium cursor-pointer text-left flex items-center justify-between whitespace-nowrap ${
                      activeMode === m.id
                        ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] border-transparent'
                        : 'border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000] dark:hover:border-[#ffffff]'
                    }`}
                  >
                    <span>{m.label}</span>
                    {activeMode === m.id && <IconCheck size={12} />}
                  </button>
                ))}
              </div>
            </div>

            {/* Scale, Density & Grid */}
            <div className="grid grid-cols-2 gap-3 pt-1 border-t border-[#e6e6e6] dark:border-[#2a2a2e]">
              <div className="space-y-1.5">
                <span className="font-mono text-[10px] uppercase opacity-65">Corner Radius</span>
                <div className="grid grid-cols-3 gap-1">
                  {([4, 10, 16] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => updateTokens({ radiusScale: r })}
                      className={`h-7 rounded-[6px] border font-mono text-[11px] cursor-pointer ${
                        state.tokens.radiusScale === r
                          ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] border-transparent'
                          : 'border-[#e6e6e6] dark:border-[#2a2a2e]'
                      }`}
                    >
                      {r}px
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="font-mono text-[10px] uppercase opacity-65">Density Mode</span>
                <div className="grid grid-cols-2 gap-1">
                  {(['compact', 'cozy'] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      data-testid={`frame-token-density-${d}`}
                      onClick={() => handleApplyDensity(d)}
                      className={`h-7 rounded-[6px] border text-[11px] capitalize cursor-pointer ${
                        (state.tokens.density || 'cozy') === d
                          ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] border-transparent'
                          : 'border-[#e6e6e6] dark:border-[#2a2a2e]'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Artboard Layout Grid Overlay */}
            <div className="space-y-1.5 pt-1 border-t border-[#e6e6e6] dark:border-[#2a2a2e]">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase opacity-65">Artboard Layout Grid</span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateState({ ...state, showLayoutGrid: !state.showLayoutGrid })
                  }
                  className="font-mono text-[10.5px] underline cursor-pointer"
                >
                  {state.showLayoutGrid ? 'Hide Grid' : 'Show Grid'}
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1">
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
                    onClick={() =>
                      onUpdateState({
                        ...state,
                        showLayoutGrid: true,
                        layoutGridStyle: g.id,
                      })
                    }
                    className={`h-7 rounded-[6px] border font-mono text-[10.5px] cursor-pointer ${
                      state.showLayoutGrid && (state.layoutGridStyle || 'baseline') === g.id
                        ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] border-transparent'
                        : 'border-[#e6e6e6] dark:border-[#2a2a2e]'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Editable Semantic Color Tokens */}
            <div className="space-y-2 pt-1 border-t border-[#e6e6e6] dark:border-[#2a2a2e]">
              <div className="font-mono text-[10px] uppercase tracking-[0.05em] opacity-65">
                Semantic Palette ({activeMode})
              </div>
              <div className="space-y-1.5">
                {PALETTE_FIELDS.map((field) => (
                  <div
                    key={field.key}
                    className="flex items-center justify-between gap-2 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] px-2.5 py-1.5"
                  >
                    <span className="text-[11.5px] font-medium">{field.label}</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] opacity-70 tabular-nums">
                        {palette[field.key]}
                      </span>
                      <input
                        type="color"
                        aria-label={`Edit ${field.label} color`}
                        value={palette[field.key]}
                        onChange={(e) => handleUpdatePaletteKey(field.key, e.target.value)}
                        className="w-6 h-6 rounded border border-[#e6e6e6] dark:border-[#2a2a2e] cursor-pointer bg-transparent p-0"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Design System Adoption Audit */}
            <div className="rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] p-3 space-y-2">
              <div className="font-mono text-[10px] uppercase opacity-65">
                Design System Coverage
              </div>
              <div className="grid grid-cols-3 gap-2 font-mono tabular-nums">
                <div>
                  <div className="text-[15px] font-bold">{dsAudit.tokenCoveragePct}%</div>
                  <div className="text-[10px] opacity-60">Tokenized</div>
                </div>
                <div>
                  <div className="text-[15px] font-bold">{dsAudit.componentAdoptionPct}%</div>
                  <div className="text-[10px] opacity-60">Components</div>
                </div>
                <div>
                  <div className="text-[15px] font-bold">{dsAudit.masterCount}</div>
                  <div className="text-[10px] opacity-60">Masters</div>
                </div>
              </div>
            </div>
          </>
        )}

        {activeTab === 'css' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10.5px] uppercase opacity-65">
                CSS Custom Properties
              </span>
              <button
                type="button"
                onClick={() => handleCopyText(cssCode, 'CSS Variables')}
                className="h-7 px-2.5 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
              >
                {copiedCode ? <IconCheck size={12} /> : <IconCopy size={12} />}
                <span>{copiedCode ? 'Copied' : 'Copy CSS'}</span>
              </button>
            </div>
            <pre
              data-testid="frame-tokens-css-output"
              className="p-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#0a0a0b] font-mono text-[11px] leading-relaxed overflow-x-auto"
            >
              {cssCode}
            </pre>
          </div>
        )}

        {activeTab === 'w3c' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10.5px] uppercase opacity-65">
                W3C Design Tokens (.tokens.json)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleCopyText(w3cJson, 'W3C JSON')}
                  className="h-7 px-2.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] text-[11px] font-medium flex items-center gap-1 cursor-pointer"
                >
                  <IconCopy size={12} />
                  <span>Copy</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadW3c}
                  className="h-7 px-2.5 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <IconDownload size={12} />
                  <span>Export</span>
                </button>
              </div>
            </div>
            <pre
              data-testid="frame-tokens-w3c-output"
              className="p-3 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#0a0a0b] font-mono text-[10.5px] leading-relaxed overflow-x-auto max-h-56"
            >
              {w3cJson}
            </pre>

            <div className="pt-2 border-t border-[#e6e6e6] dark:border-[#2a2a2e] space-y-2">
              <span className="font-mono text-[10px] uppercase opacity-65">
                Import W3C JSON into Active Mode
              </span>
              <textarea
                rows={4}
                value={importDraft}
                onChange={(e) => setImportDraft(e.target.value)}
                placeholder='{"color": {"accent": {"$value": "#111111"}}}'
                className="w-full rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f] p-2.5 font-mono text-[11px]"
              />
              {importError && (
                <div className="text-[11px] text-[#dc2626] font-medium">{importError}</div>
              )}
              <button
                type="button"
                onClick={handleImportW3c}
                className="w-full h-8 rounded-[8px] border border-[#000000] dark:border-[#ffffff] text-[11.5px] font-semibold hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] cursor-pointer"
              >
                Apply Imported Tokens
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
