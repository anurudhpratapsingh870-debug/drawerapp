import React, { useEffect, useMemo, useState } from 'react';
import {
  SCHEMA_ACTION_GROUP_LABELS,
  loadRecentCommandIds,
  saveRecentCommandId,
  type SchemaActionItem,
  type SchemaActionRegistry,
} from '../../../utils/schemaActionRegistry';
import { playTactileSound } from '../../../utils/tactileSound';
import { CommandPalette, type CommandPaletteItem } from '../../ui';

export interface SchemaCommandPaletteProps {
  open: boolean;
  registry: SchemaActionRegistry;
  onClose: () => void;
}

/**
 * Schema Studio `⌘K` Command Palette driven by `SchemaActionRegistry`,
 * mounted on the shared animated `ui/CommandPalette` shell.
 */
export function SchemaCommandPalette({
  open,
  registry,
  onClose,
}: SchemaCommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [recentIds, setRecentIds] = useState<string[]>([]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setRecentIds(loadRecentCommandIds());
  }, [open]);

  const items: CommandPaletteItem[] = useMemo(() => {
    const q = query.trim();
    const runAction = (action: SchemaActionItem) => {
      if (action.isDisabled?.()) return;
      playTactileSound('nav');
      setRecentIds(saveRecentCommandId(action.id));
      action.execute();
      onClose();
    };

    const toItem = (action: SchemaActionItem, groupLabel: string): CommandPaletteItem => ({
      id: `${groupLabel}:${action.id}`,
      group: groupLabel,
      title: action.label,
      subtitle: action.planGate
        ? `${SCHEMA_ACTION_GROUP_LABELS[action.group]} · ${action.planGate.toUpperCase()}`
        : SCHEMA_ACTION_GROUP_LABELS[action.group],
      shortcut: action.shortcut?.join(' '),
      disabled: action.isDisabled?.(),
      onSelect: () => runAction(action),
    });

    if (q) {
      return registry.search(q).map((action) => toItem(action, SCHEMA_ACTION_GROUP_LABELS[action.group]));
    }

    const all = registry.getAll();
    const byId = new Map<string, SchemaActionItem>(all.map((item) => [item.id, item]));
    const recents = recentIds
      .map((id) => byId.get(id))
      .filter((item): item is SchemaActionItem => Boolean(item));
    const recentSet = new Set(recents.map((item) => item.id));
    const rest = all.filter((item) => !recentSet.has(item.id));

    return [
      ...recents.map((action) => toItem(action, 'Recent')),
      ...rest.map((action) => toItem(action, 'All Commands')),
    ];
  }, [registry, query, recentIds, onClose]);

  return (
    <CommandPalette
      isOpen={open}
      onClose={onClose}
      query={query}
      onQueryChange={setQuery}
      items={items}
      ariaLabel="Schema Studio Command Palette"
      placeholder="Search Schema Studio commands…"
      dialogTestId="schema-command-palette"
      emptyTitle={`No commands match "${query}".`}
      emptyDescription="Try another keyword or press Escape to close."
      footerLeft={<span>↑↓ Navigate · Enter Run · Esc Close</span>}
      footerRight={
        <span className="tabular-nums">
          {items.length} {items.length === 1 ? 'action' : 'actions'}
        </span>
      }
    />
  );
}
