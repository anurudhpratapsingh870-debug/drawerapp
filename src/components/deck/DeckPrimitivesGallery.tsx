import React, { useState } from 'react';
import { LayoutGrid, MoreHorizontal, Moon, RotateCw, Shapes, Sun } from 'lucide-react';
import { Button, Checkbox, EmptyState, ErrorState, Skeleton, Slider, VelumSelect } from '../ui';
import { StudioSegmentedControl } from '../ui/StudioSegmentedControl';
import {
  AspectRatioLockButton,
  AssetCard,
  BorderSideMatrix,
  ColorSwatchChip,
  CornerRadiusControl,
  MotionCurveEditor,
  ScrubbableNumberField,
  SectionHeader,
} from './controls';

export interface DeckPrimitivesGalleryProps {
  onClose: () => void;
}

/**
 * Isolated component & state gallery for Phase 3 QA (?deck-gallery=1).
 * Renders default, selected, disabled (with tooltip wrapper), loading, empty,
 * error, and keyboard-navigable states across Light and Dark modes.
 */
export function DeckPrimitivesGallery({ onClose }: DeckPrimitivesGalleryProps) {
  const [dark, setDark] = useState(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  );
  const [num, setNum] = useState(380);
  const [rot, setRot] = useState(0);
  const [locked, setLocked] = useState(true);
  const [radius, setRadius] = useState(8);
  const [corners, setCorners] = useState({ tl: 8, tr: 8, br: 8, bl: 8 });
  const [color, setColor] = useState('#181a1f');
  const [mode, setMode] = useState<'design' | 'motion' | 'organize'>('design');
  const [selectVal, setSelectVal] = useState('normal');
  const [checked, setChecked] = useState(false);
  const [sliderVal, setSliderVal] = useState(72);
  const [curve, setCurve] = useState<[number, number, number, number]>([0.23, 1, 0.32, 1]);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    document.documentElement.setAttribute('data-theme', next ? 'dark' : 'light');
  };

  return (
    <div
      data-testid="deck-primitives-gallery"
      className="min-h-screen bg-[var(--bg-stage,var(--velum-canvas))] text-[var(--text-1,var(--velum-ink))] p-6 space-y-6"
    >
      <header className="max-w-5xl mx-auto flex items-center justify-between gap-4 pb-4 border-b border-[var(--line,var(--velum-border))]">
        <div>
          <h1 className="text-[18px] font-semibold tracking-[-0.02em]">Deck Primitives Gallery</h1>
          <p className="text-[12.5px] text-[var(--text-3,var(--velum-ink-muted))]">
            Interactive verification route — default, hover, pressed, selected, focus-visible, disabled, loading, empty, and error states.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={toggleTheme} data-testid="gallery-theme-toggle">
            {dark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span>{dark ? 'Light' : 'Dark'}</span>
          </Button>
          <Button variant="primary" size="sm" onClick={onClose}>
            Back to Deck
          </Button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-5">
        <section className="rounded-[12px] bg-[var(--bg-panel,var(--velum-surface))] border border-[var(--line,var(--velum-border))] p-4 space-y-3">
          <SectionHeader icon={<LayoutGrid className="w-3.5 h-3.5" />} title="Buttons & Segmented Control" />
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary" size="sm">Primary</Button>
            <Button variant="secondary" size="sm">Secondary</Button>
            <Button variant="ghost" size="sm">Ghost</Button>
            <Button variant="danger" size="sm">Delete</Button>
            <span title="Select an object first" className="inline-flex">
              <Button variant="secondary" size="sm" disabled>Disabled</Button>
            </span>
          </div>
          <StudioSegmentedControl
            ariaLabel="Gallery mode selector"
            value={mode}
            onChange={(v) => setMode(v)}
            options={[
              { id: 'design', label: 'Design' },
              { id: 'motion', label: 'Motion' },
              { id: 'organize', label: 'Organize' },
            ]}
          />
        </section>

        <section className="rounded-[12px] bg-[var(--bg-panel,var(--velum-surface))] border border-[var(--line,var(--velum-border))] p-4 space-y-3">
          <SectionHeader icon={<RotateCw className="w-3.5 h-3.5" />} title="Numeric, Math & Mixed Fields" />
          <div className="grid grid-cols-2 gap-2">
            <ScrubbableNumberField
              label="W"
              value={num}
              min={16}
              max={2000}
              ariaLabel="Width expression input"
              testId="gallery-math-field"
              onChange={setNum}
            />
            <ScrubbableNumberField
              label="X"
              value={0}
              mixed
              ariaLabel="Mixed position input"
              testId="gallery-mixed-field"
              onChange={() => {}}
            />
            <ScrubbableNumberField
              label={<RotateCw className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />}
              value={rot}
              min={-360}
              max={360}
              unit="°"
              ariaLabel="Gallery rotation"
              onChange={setRot}
            />
            <div className="flex items-center gap-2">
              <AspectRatioLockButton locked={locked} onToggle={() => setLocked((v) => !v)} />
              <span className="text-[12px] text-[var(--text-2,var(--velum-ink-secondary))]">
                {locked ? 'Locked' : 'Free'}
              </span>
            </div>
          </div>
          <CornerRadiusControl
            radius={radius}
            corners={corners}
            onChangeRadius={(v) => { setRadius(v); setCorners({ tl: v, tr: v, br: v, bl: v }); }}
            onChangeCorners={setCorners}
          />
        </section>

        <section className="rounded-[12px] bg-[var(--bg-panel,var(--velum-surface))] border border-[var(--line,var(--velum-border))] p-4 space-y-3">
          <SectionHeader title="Selection, Swatches & Select" />
          <div className="grid grid-cols-2 gap-2 items-center">
            <ColorSwatchChip
              color={color}
              ariaLabel="Gallery dark swatch"
              documentColors={['#181a1f', '#3957a6', '#e11d48']}
              onChange={setColor}
            />
            <VelumSelect
              ariaLabel="Gallery blend mode"
              value={selectVal}
              onChange={setSelectVal}
              compact
              options={[
                { value: 'normal', label: 'Normal' },
                { value: 'multiply', label: 'Multiply' },
                { value: 'screen', label: 'Screen' },
              ]}
            />
          </div>
          <label className="inline-flex items-center gap-2 text-[12px] cursor-pointer">
            <Checkbox checked={checked} onCheckedChange={(c) => setChecked(c === true)} />
            <span>Auto-fit text (dark-safe Radix checkbox)</span>
          </label>
          <Slider
            aria-label="Gallery slider"
            min={0}
            max={100}
            step={1}
            value={[sliderVal]}
            onValueChange={([v]) => { if (typeof v === 'number') setSliderVal(v); }}
          />
        </section>

        <section className="rounded-[12px] bg-[var(--bg-panel,var(--velum-surface))] border border-[var(--line,var(--velum-border))] p-4 space-y-3">
          <SectionHeader icon={<Shapes className="w-3.5 h-3.5" />} title="AssetCard & Border Matrix" count={2} />
          <div className="grid grid-cols-2 gap-2">
            <AssetCard
              title="KPI Stat Card"
              meta="KPI · 4 layers"
              selected
              thumbnail={<div className="text-[12px] font-semibold tabular-nums text-[var(--accent-text)]">98.4%</div>}
              menu={
                <button
                  type="button"
                  aria-label="Card options"
                  className="h-6 w-6 rounded bg-[var(--bg-panel)] border border-[var(--line)] inline-flex items-center justify-center cursor-pointer"
                >
                  <MoreHorizontal className="w-3.5 h-3.5" />
                </button>
              }
            />
            <AssetCard
              title="Editorial Quote"
              meta="Quote · 3 layers"
              thumbnail={<div className="text-[11px] italic text-[var(--text-2)]">“Shape &amp; color”</div>}
            />
          </div>
          <BorderSideMatrix active="all" onSelect={() => {}} />
        </section>

        <section className="rounded-[12px] bg-[var(--bg-panel,var(--velum-surface))] border border-[var(--line,var(--velum-border))] p-4 space-y-3">
          <SectionHeader title="Motion Curve Editor" />
          <MotionCurveEditor value={curve} onChange={setCurve} />
        </section>

        <section className="rounded-[12px] bg-[var(--bg-panel,var(--velum-surface))] border border-[var(--line,var(--velum-border))] p-4 space-y-3">
          <SectionHeader title="Async States (Loading / Empty / Error)" />
          <div className="space-y-2">
            <Skeleton className="h-8 w-full rounded-[6px]" />
            <EmptyState
              compact
              title="No blocks yet"
              description="Select elements on canvas and save them for reuse."
              actionLabel="Create block"
              onAction={() => {}}
            />
            <ErrorState
              compact
              title="Could not load assets"
              message="Network request timed out."
              onRetry={() => {}}
            />
          </div>
        </section>
      </main>
    </div>
  );
}
