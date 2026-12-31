import {
  type DeckCommand,
  DeckTransactionManager,
} from './deckCommandBus';
import {
  type SlideCriticReport,
  runDeterministicSlideCritic,
} from './deckMcpTools';
import { DECK_THEME_TOKENS_LIBRARY } from './deckTokens';
import type { DeckState } from './deckEngine';

export interface AiDirectorPlan {
  label: string;
  rationale: string;
  commands: DeckCommand[];
  criticBefore: SlideCriticReport;
  criticAfter: SlideCriticReport;
  previewState: DeckState;
  changedSlides: number;
  summaryBullets: string[];
}

/**
 * Deterministic natural-language command planner for the AI Director dock (`⌘J`).
 * Always wraps mutations inside `DeckTransactionManager` so users receive a
 * previewable Ghost Diff + 1-click atomic Undo turn.
 */
export function planAiDirectorTurn(
  state: DeckState,
  activeSlideId: string,
  prompt: string
): AiDirectorPlan {
  const clean = (prompt || '').trim();
  const lower = clean.toLowerCase();
  const activeSlide = state.slides.find((s) => s.id === activeSlideId) || state.slides[0];
  const slideId = activeSlide.id;
  const cw = state.canvasWidth || 1280;
  const ch = state.canvasHeight || 720;

  const criticBefore = runDeterministicSlideCritic(activeSlide, cw, ch);
  const commands: DeckCommand[] = [];
  const summaryBullets: string[] = [];
  let label = 'AI polish slide';
  let rationale = 'Apply deterministic design & layout improvements using the Deck Command Bus.';

  if (/\b(dark|midnight|obsidian|night|noir)\b/.test(lower)) {
    const dark = DECK_THEME_TOKENS_LIBRARY.find((t) => t.mode === 'dark')!;
    label = `Switch to ${dark.name}`;
    rationale = 'Apply dark editorial palette with WCAG auto-contrast ink switching.';
    commands.push({
      type: 'slide.set_background',
      slideId,
      backgroundColor: dark.bg,
      applyAll: /\b(all|deck|every)\b/.test(lower),
      autoContrast: true,
    });
    summaryBullets.push(`Set background to ${dark.name} (${dark.bg}) with automatic light ink`);
  } else if (/\b(shuffle|recolor|palette|theme|light)\b/.test(lower)) {
    label = 'Shuffle deck palette';
    rationale = 'Cycle to the next balanced light/dark editorial color system across all slides.';
    commands.push({ type: 'deck.shuffle_palette' });
    summaryBullets.push('Cycled theme palette, accent, and typography harmony across deck');
  } else if (/\b(swot|matrix|pestle|flywheel|gantt|kpi|roadmap|org|venn|pyramid|bmc)\b/.test(lower)) {
    const match = lower.match(/\b(swot|matrix|pestle|flywheel|gantt|kpi|roadmap|org|venn|pyramid|bmc)\b/)![1];
    const idMap: Record<string, Parameters<typeof import('./deckDiagrams').buildDeckDiagramElements>[0]> = {
      swot: 'swot',
      matrix: 'matrix-2x2',
      pestle: 'pestle',
      flywheel: 'flywheel',
      gantt: 'gantt',
      kpi: 'kpi-row',
      roadmap: 'roadmap',
      org: 'org-chart',
      venn: 'venn',
      pyramid: 'pyramid',
      bmc: 'bmc',
    };
    const diagramId = idMap[match] || 'swot';
    label = `Insert ${diagramId.toUpperCase()} diagram`;
    rationale = 'Add a structured, editable grouped diagram tuned to slide margins.';
    commands.push({ type: 'diagram.create', slideId, diagramId });
    summaryBullets.push(`Inserted editable "${diagramId}" smart diagram`);
  } else if (/\b(chart|bar|line|pie|donut|funnel|radar|scatter|data)\b/.test(lower)) {
    const cType = (['stacked_bar', 'line', 'area', 'pie', 'donut', 'scatter', 'radar', 'funnel', 'waterfall'] as const).find((t) =>
      lower.includes(t)
    ) || 'bar';
    label = `Add ${cType.replace('_', ' ')} chart`;
    rationale = 'Place an editable data chart in open canvas whitespace without covering headings.';
    commands.push({ type: 'chart.create', slideId, chartType: cType });
    summaryBullets.push(`Added editable ${cType} chart positioned in open right-side zone`);
  } else if (/\b(tidy|align|clean|spacing|fix|audit|contrast|polish|review)\b/.test(lower)) {
    label = 'Visual Critic auto-fix';
    rationale = 'Resolve detected contrast and bounds issues without degrading slide layout.';
    const safeCmds: DeckCommand[] = [...criticBefore.fixCommands, { type: 'contrast.fix_slide', slideId }];
    const tryRun = (cmds: DeckCommand[]) => {
      const dry = new DeckTransactionManager(state);
      dry.beginTx(label);
      for (const c of cmds) dry.execute(c);
      const st = dry.getState();
      const sl = st.slides.find((s) => s.id === slideId) || st.slides[0];
      return { state: st, report: runDeterministicSlideCritic(sl, cw, ch) };
    };
    const safeRes = tryRun(safeCmds);
    const tidyCmds: DeckCommand[] = [...safeCmds, { type: 'layout.tidy_up', slideId }];
    const tidyRes = tryRun(tidyCmds);

    // Only include tidy_up when it strictly preserves or improves the critic score
    if (tidyRes.report.score > safeRes.report.score && tidyRes.report.score >= criticBefore.score) {
      commands.push(...tidyCmds);
      summaryBullets.push('Fixed critic issues and improved spacing');
    } else if (safeRes.report.score >= criticBefore.score && safeCmds.length > 0) {
      commands.push(...safeCmds);
      summaryBullets.push(
        safeRes.report.score > criticBefore.score
          ? `Improved critic score from ${criticBefore.score} to ${safeRes.report.score}`
          : 'Verified contrast and bounds safely without moving hero layers'
      );
    } else {
      summaryBullets.push('No safe automated move raised the critic score — hero layout preserved.');
    }
  } else if (/\b(new slide|add slide|blank slide|page)\b/.test(lower)) {
    label = 'Add clean slide';
    rationale = 'Insert a new blank slide inheriting the deck background and theme.';
    commands.push({ type: 'slide.add', afterSlideId: slideId, blank: true });
    summaryBullets.push('Added clean blank slide matching active background');
  } else if (/\b(animate|motion|transition|morph)\b/.test(lower)) {
    label = 'Choreograph slide motion';
    rationale = 'Apply Match & Move / Dissolve transition and staggered entrance builds.';
    commands.push({
      type: 'motion.set_transition',
      slideId,
      transition: lower.includes('morph') ? 'match-move' : 'fade',
      durationSec: 0.45,
    });
    (activeSlide.elements || []).slice(0, 6).forEach((el, idx) => {
      commands.push({
        type: 'motion.set_animation',
        slideId,
        elementId: el.id,
        enter: idx === 0 ? 'fade' : 'rise',
        durationMs: 480,
        order: idx + 1,
      });
    });
    summaryBullets.push('Set slide transition and staggered entrance choreography');
  } else {
    // General fallback: run critic fixes + add concise requested headline note/text
    label = 'Apply AI slide update';
    rationale = 'Fix readability issues and apply requested direction via typed Deck commands.';
    commands.push(...criticBefore.fixCommands);
    if (clean) {
      commands.push({
        type: 'element.create',
        slideId,
        kind: 'text',
        props: {
          text: clean.slice(0, 120),
          fontSize: 22,
          fontWeight: 500,
        },
        autoPlace: true,
      });
      summaryBullets.push(`Added text "${clean.slice(0, 48)}${clean.length > 48 ? '…' : ''}" in open space`);
    }
  }

  // Execute into a dry-run transaction to produce Ghost Diff preview without mutating caller state
  const tx = new DeckTransactionManager(state);
  tx.beginTx(label);
  for (const cmd of commands) {
    tx.execute(cmd);
  }
  const previewState = tx.getState();
  const afterSlide = previewState.slides.find((s) => s.id === slideId) || previewState.slides[0];
  const criticAfter = runDeterministicSlideCritic(afterSlide, cw, ch);

  if (summaryBullets.length === 0) {
    summaryBullets.push(`Prepared ${commands.length} command(s)`);
  }

  return {
    label,
    rationale,
    commands,
    criticBefore,
    criticAfter,
    previewState,
    changedSlides: previewState.slides.filter((s, i) => s !== state.slides[i]).length,
    summaryBullets,
  };
}
