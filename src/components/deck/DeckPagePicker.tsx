import React from 'react';
import { Field, Input } from '../ui';
import { StudioSegmentedControl } from '../ui/StudioSegmentedControl';
import type { SlideScope } from '../../utils/deckPages';

interface Props {
  action: 'Import' | 'Export';
  scope: SlideScope;
  range: string;
  count: number;
  total: number;
  error: string;
  onScope: (scope: SlideScope) => void;
  onRange: (range: string) => void;
}

export function DeckPagePicker({ action, scope, range, count, total, error, onScope, onRange }: Props) {
  const options: { id: SlideScope; label: string }[] = [{ id: 'all', label: 'All' }];
  if (action === 'Export') options.push({ id: 'current', label: 'Current' });
  options.push({ id: 'range', label: 'Range' });
  return (
    <div className="space-y-2 py-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <StudioSegmentedControl ariaLabel={action + ' pages'} options={options} value={scope} onChange={onScope} />
        <span role="status" className="tabular-nums text-[var(--velum-ink-secondary)]">
          {count} of {total} {total === 1 ? 'page' : 'pages'}
        </span>
      </div>
      {scope === 'range' ? (
        <Field label="Page numbers" hint="Separate pages with commas. Use a dash for a range." error={error}>
          <Input value={range} placeholder="1–3, 5" onChange={event => onRange(event.target.value)}
            className="min-h-11 sm:min-h-9 tabular-nums" />
        </Field>
      ) : error ? <p role="alert" className="text-[var(--velum-danger)]">{error}</p> : null}
    </div>
  );
}
