import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BUILTIN_SCHEMA_ICONS,
  SCHEMA_ICON_PACKS,
  SCHEMA_ICON_PACK_LABELS,
  type SchemaIconPackId,
} from './manifest';
import { filterSchemaIcons, type CustomUploadedIcon } from './resolver';
import { IconGlyph } from './IconGlyph';

export interface IconPickerProps {
  open: boolean;
  theme?: 'light' | 'dark';
  selectedKey?: string;
  customIcons?: CustomUploadedIcon[];
  onSelect: (iconKey: string) => void;
  onUploadCustomIcon?: (name: string, rawSvg: string) => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
}

/**
 * Eraser.io exact IconPicker popover:
 *   - 340×380px, 12px radius, --shadow-popover
 *   - Auto-focused search input
 *   - Scrollable category pills with live counts (All, General, Tech, AWS, Azure, GCP, K8s, Network, OCI, Custom)
 *   - 6-column 44×44px tile grid with keyboard arrow navigation
 *   - Bottom DSL key copy strip (`[icon: name]`)
 */
export function IconPicker({
  open,
  theme = 'light',
  selectedKey,
  customIcons = [],
  onSelect,
  onUploadCustomIcon,
  onClose,
}: IconPickerProps) {
  const [query, setQuery] = useState('');
  const [pack, setPack] = useState<SchemaIconPackId | 'all' | 'custom'>('all');
  const [focusedIndex, setFocusedIndex] = useState(0);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [uploadName, setUploadName] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setFocusedIndex(0);
      setTimeout(() => searchRef.current?.focus(), 20);
    }
  }, [open]);

  const counts = useMemo(() => {
    const map: Record<string, number> = {
      all: BUILTIN_SCHEMA_ICONS.length + customIcons.length,
      custom: customIcons.length,
    };
    for (const p of SCHEMA_ICON_PACKS) {
      map[p] = BUILTIN_SCHEMA_ICONS.filter((i) => i.category === p).length;
    }
    return map;
  }, [customIcons.length]);

  const filtered = useMemo(
    () => filterSchemaIcons(query, pack, customIcons),
    [query, pack, customIcons]
  );

  const flatItems = useMemo(
    () => [
      ...filtered.custom.map((c) => ({ key: c.name, label: c.name, isCustom: true })),
      ...filtered.builtin.map((b) => ({ key: b.id, label: b.name, isCustom: false })),
    ],
    [filtered]
  );

  const activeItem = flatItems[focusedIndex] || flatItems[0] || null;

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setFocusedIndex((i) => Math.min(Math.max(0, flatItems.length - 1), i + 1));
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setFocusedIndex((i) => Math.max(0, i - 1));
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setFocusedIndex((i) => Math.min(Math.max(0, flatItems.length - 1), i + 6));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setFocusedIndex((i) => Math.max(0, i - 6));
    } else if (e.key === 'Enter' && activeItem) {
      e.preventDefault();
      onSelect(activeItem.key);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !onUploadCustomIcon) return;
    setUploadError(null);
    setUploading(true);
    try {
      const svgText = await file.text();
      const keyName = (uploadName.trim() || file.name.replace(/\.svg$/i, ''))
        .toLowerCase()
        .replace(/[^a-z0-9-_]+/g, '-')
        .replace(/^-+|-+$/g, '');
      const res = await onUploadCustomIcon(keyName || 'custom-icon', svgText);
      if (!res.ok) {
        setUploadError(res.error || 'Upload rejected.');
      } else {
        setUploadName('');
        setPack('custom');
      }
    } catch {
      setUploadError('Failed to read SVG file.');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const tabs: Array<SchemaIconPackId | 'all' | 'custom'> = ['all', ...SCHEMA_ICON_PACKS, 'custom'];

  return (
    <div
      data-testid="schema-icon-picker"
      onKeyDown={handleKeyDown}
      onPointerDown={(e) => e.stopPropagation()}
      style={{
        width: 340,
        height: 380,
        borderRadius: 12,
        backgroundColor: 'var(--bg-surface)',
        border: '1px solid var(--border-hairline)',
        boxShadow: 'var(--shadow-popover)',
      }}
      className="flex flex-col overflow-hidden text-[var(--text-primary)] select-none z-50"
    >
      {/* Search Header */}
      <div className="p-2.5 border-b border-[var(--border-hairline)] shrink-0">
        <div className="flex items-center gap-1.5 h-8 px-2.5 rounded-[5px] bg-[var(--bg-subtle)] border border-[var(--border-default)] focus-within:border-[var(--accent-blue)]">
          <svg width="13" height="13" viewBox="0 0 24 24" className="text-[var(--text-subtle)] shrink-0">
            <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="M20 20l-4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <input
            ref={searchRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setFocusedIndex(0);
            }}
            placeholder="Search icons across 8 packs..."
            className="w-full bg-transparent text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>

        {/* Scrollable Category Pills */}
        <div className="mt-2 flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
          {tabs.map((tab) => {
            const active = pack === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setPack(tab);
                  setFocusedIndex(0);
                }}
                className={`h-6 px-2 rounded-full text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'bg-[var(--bg-inverse)] text-[var(--text-on-inverse)]'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {SCHEMA_ICON_PACK_LABELS[tab]}
                <span className="ml-1 opacity-65 tabular-nums">{counts[tab] ?? 0}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom Upload Row */}
      {pack === 'custom' && onUploadCustomIcon && (
        <div className="px-2.5 py-2 border-b border-[var(--border-hairline)] bg-[var(--bg-surface-low)] flex flex-col gap-1.5 shrink-0">
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={uploadName}
              onChange={(e) => setUploadName(e.target.value)}
              placeholder="dsl-key-name (optional)"
              className="flex-1 h-7 px-2 rounded-[5px] bg-[var(--bg-surface)] border border-[var(--border-default)] font-mono text-[11px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-blue)]"
            />
            <input
              ref={fileRef}
              type="file"
              accept=".svg,image/svg+xml"
              className="hidden"
              onChange={handleFileChange}
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
              className="h-7 px-2.5 rounded-[5px] bg-[var(--bg-inverse)] text-[var(--text-on-inverse)] text-[11px] font-medium cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              {uploading ? 'Uploading...' : 'Upload SVG'}
            </button>
          </div>
          {uploadError && (
            <div className="text-[11px] text-[#EC2C40]">{uploadError}</div>
          )}
        </div>
      )}

      {/* 6-Column 44×44px Tile Grid */}
      <div className="flex-1 min-h-0 overflow-y-auto p-2.5">
        {flatItems.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center text-[12px] text-[var(--text-muted)] gap-1">
            <span className="font-medium text-[var(--text-primary)]">No icons match &ldquo;{query}&rdquo;</span>
            <span className="text-[11px]">Try another keyword or upload a custom SVG.</span>
          </div>
        ) : (
          <div className="grid grid-cols-6 gap-1.5">
            {flatItems.map((item, idx) => {
              const isSelected = selectedKey === item.key;
              const isFocused = focusedIndex === idx;
              return (
                <button
                  key={`${item.isCustom ? 'c' : 'b'}-${item.key}`}
                  type="button"
                  title={`${item.label} (${item.key})`}
                  onMouseEnter={() => setFocusedIndex(idx)}
                  onClick={() => onSelect(item.key)}
                  style={{ width: 44, height: 44 }}
                  className={`rounded-[8px] flex items-center justify-center cursor-pointer transition-colors border ${
                    isSelected
                      ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)]'
                      : isFocused
                      ? 'border-[var(--border-default)] bg-[var(--bg-subtle)]'
                      : 'border-transparent hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  <IconGlyph
                    name={item.key}
                    size={22}
                    theme={theme}
                    customIcons={customIcons}
                  />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom DSL Key Copy Strip */}
      <div className="h-9 px-2.5 border-t border-[var(--border-hairline)] bg-[var(--bg-surface-low)] flex items-center justify-between gap-2 shrink-0 text-[11px]">
        <div className="min-w-0 truncate flex items-center gap-1.5">
          {activeItem ? (
            <>
              <span className="font-mono px-1.5 py-0.5 rounded-[3px] bg-[var(--bg-subtle)] text-[var(--text-primary)] truncate">
                [icon: {activeItem.key}]
              </span>
              <span className="text-[var(--text-muted)] truncate">{activeItem.label}</span>
            </>
          ) : (
            <span className="text-[var(--text-muted)]">Select an icon</span>
          )}
        </div>
        {activeItem && (
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(`[icon: ${activeItem.key}]`).catch(() => {});
              setCopiedKey(activeItem.key);
              setTimeout(() => setCopiedKey(null), 1200);
            }}
            className="px-2 h-6 rounded-[5px] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] font-medium hover:bg-[var(--bg-subtle)] cursor-pointer shrink-0"
          >
            {copiedKey === activeItem.key ? 'Copied' : 'Copy'}
          </button>
        )}
      </div>
    </div>
  );
}
