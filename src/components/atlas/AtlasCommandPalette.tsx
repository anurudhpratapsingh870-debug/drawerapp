import React, { useEffect, useMemo, useState } from 'react';
import { AtlasCommandItem, filterAtlasCommands } from './atlasUiUtils';
import { CommandPalette, type CommandPaletteItem } from '../ui';

interface AtlasCommandPaletteProps {
  open: boolean;
  items: AtlasCommandItem[];
  onClose: () => void;
}

const GROUP_ORDER: AtlasCommandItem['group'][] = ['Views', 'Actions', 'Modes', 'Templates'];

export function AtlasCommandPalette({ open, items, onClose }: AtlasCommandPaletteProps) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (open) setQuery('');
  }, [open]);

  const paletteItems: CommandPaletteItem[] = useMemo(() => {
    const filtered = filterAtlasCommands(items, query);
    const ordered: CommandPaletteItem[] = [];
    for (const groupName of GROUP_ORDER) {
      for (const item of filtered) {
        if (item.group !== groupName) continue;
        ordered.push({
          id: item.id,
          group: item.group,
          title: item.label,
          subtitle: item.description,
          shortcut: item.shortcut,
          testId: `atlas-cmd-${item.id}`,
          onSelect: () => {
            onClose();
            item.onRun();
          },
        });
      }
    }
    return ordered;
  }, [items, query, onClose]);

  return (
    <CommandPalette
      isOpen={open}
      onClose={onClose}
      query={query}
      onQueryChange={setQuery}
      items={paletteItems}
      ariaLabel="Atlas quick actions"
      placeholder="Jump to view, template, or action…"
      dialogTestId="atlas-command-palette"
      inputTestId="atlas-command-palette-input"
      emptyTitle={`No matching Atlas commands for "${query}".`}
      emptyDescription="Try a different keyword or press Escape to close."
    />
  );
}
