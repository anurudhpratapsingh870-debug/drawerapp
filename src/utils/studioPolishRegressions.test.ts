import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const POLISHED_STUDIO_FILES = [
  'src/components/plan/PlanStudioApp.tsx',
  'src/components/plan/PlanViews.tsx',
  'src/components/plan/PlanItemInspector.tsx',
  'src/components/plan/PlanPrioritizeView.tsx',
  'src/components/plan/PlanOpsDrawers.tsx',
  'src/components/plan/PlanInsightsView.tsx',
  'src/components/architect/ArchitectModelsView.tsx',
  'src/components/architect/ArchitectMapOverlays.tsx',
  'src/components/architect/ArchitectAdrDrawer.tsx',
  'src/components/architect/eraser/SchemaShareModal.tsx',
  'src/components/shells/ArchitectWorkbenchShell.tsx',
  'src/components/atlas/AtlasStudioApp.tsx',
  'src/components/atlas/AtlasTopologyCanvas.tsx',
  'src/components/atlas/AtlasNodeSidecar.tsx',
  'src/components/atlas/AtlasTreeMatrixView.tsx',
  'src/components/atlas/AtlasDecisionMatrixView.tsx',
  'src/components/atlas/AtlasSpatialCanvas.tsx',
  'src/components/atlas/AtlasExperienceOverlays.tsx',
  'src/components/atlas/AtlasAiCommandBar.tsx',
  'src/components/flow/FlowDmnView.tsx',
  'src/components/flow/FlowRaciComplianceView.tsx',
  'src/components/flow/FlowSopView.tsx',
  'src/components/flow/FlowSwimlaneCanvas.tsx',
  'src/components/flow/FlowAiCommandBar.tsx',
  'src/components/frame/FramePrototypePlayer.tsx',
  'src/components/frame/FrameStageCanvas.tsx',
  'src/components/frame/FrameAiCommandBar.tsx',
  'src/components/deck/DeckModalsAndPanels.tsx',
  'src/components/deck/DeckPresenterModal.tsx',
  'src/components/deck/DeckSlideStage.tsx',
  'src/components/deck/DeckAiCommandBar.tsx',
  'src/components/workshop/WorkshopRandomizerPopover.tsx',
  'src/components/workshop/WorkshopEstimationModal.tsx',
  'src/components/workshop/WorkshopAiAssistModal.tsx',
  'src/components/workshop/WorkshopBreakoutOverlays.tsx',
  'src/components/workshop/TalktrackModal.tsx',
  'src/components/sketch/TraceReferenceModal.tsx',
  'src/components/editor/ErdTableEditorModal.tsx',
  'src/components/editor/WorkspaceModeHUD.tsx',
  'src/components/editor/InspectorSidebar.tsx',
  'src/components/editor/SketchWebEmbedOverlay.tsx',
  'src/components/editor/TableCsvModal.tsx',
  'src/components/editor/FloatingTextToolbar.tsx',
  'src/components/studio/ProCreativeInspectorTabs.tsx',
  'src/components/studio/MotionTimelineBar.tsx',
  'src/components/shells/SketchDesignShell.tsx',
  'src/components/SelectionQuickBar.tsx',
  'src/components/architect/eraser/SchemaDeviceFrames.tsx',
  'src/components/SmartExportModal.tsx',
  'src/components/ai/ContextAiAssistantPanel.tsx',
  'src/components/ui/ReuiAlert.tsx',
  'src/components/StudioAiCopilotModal.tsx',
  'src/components/CanvasDirectOverlays.tsx',
  'src/components/MarketingChrome.tsx',
  'src/components/VelumSketchArtwork.tsx',
  'src/components/landing/WorkshopProductLanding.tsx',
  'src/components/landing/SketchProductLanding.tsx',
  'src/components/architect/ArchitectDocSplitPane.tsx',
];

const readRepoFile = (rel: string) =>
  fs.readFileSync(path.join(process.cwd(), rel), 'utf8');

test('Studio polish pass eliminated raw <select>, hex Tailwind classes, and rounded border-b-2 violations', () => {
  for (const rel of POLISHED_STUDIO_FILES) {
    const src = readRepoFile(rel);
    assert.doesNotMatch(
      src,
      /<select\b/,
      `${rel} must use shared Select/VelumSelect primitives instead of raw <select>`
    );
    assert.doesNotMatch(
      src,
      /\b(?:bg|text|border|ring)-\[#[0-9a-fA-F]{3,8}\]/,
      `${rel} must use semantic CSS tokens instead of hardcoded hex utility classes`
    );
    assert.doesNotMatch(
      src,
      /border-b-2[^\n]*rounded|rounded[^\n]*border-b-2/,
      `${rel} must not combine border-b-2 with rounded corners`
    );
  }
});

test('Studio Select replacements preserve testId and ariaLabel accessibility contracts', () => {
  const planStudio = readRepoFile('src/components/plan/PlanStudioApp.tsx');
  for (const id of ['plan-squad-filter', 'plan-priority-filter', 'plan-owner-filter']) {
    assert.ok(planStudio.includes(`testId="${id}"`), `PlanStudioApp must preserve Select testId ${id}`);
  }

  const inspector = readRepoFile('src/components/plan/PlanItemInspector.tsx');
  assert.match(inspector, /testId="inspector-blocks-select"/);
  assert.match(inspector, /ariaLabel="Add downstream item blocked by this item"/);

  const architectShell = readRepoFile('src/components/shells/ArchitectWorkbenchShell.tsx');
  assert.match(architectShell, /testId="arch-spec-drill-view"/);
  assert.match(architectShell, /data-testid="architect-left-sidebar"[\s\S]*absolute lg:static/);

  const architectModels = readRepoFile('src/components/architect/ArchitectModelsView.tsx');
  assert.match(architectModels, /Status for \$\{model\.name\}/);

  const atlasStudio = readRepoFile('src/components/atlas/AtlasStudioApp.tsx');
  assert.match(atlasStudio, /testId="atlas-tag-filter"/);
  assert.match(atlasStudio, /ariaLabel="Filter by tag"/);
});

test('PlanViews and AtlasTopologyCanvas use semantic design tokens for status and card accents', () => {
  const planViews = readRepoFile('src/components/plan/PlanViews.tsx');
  for (const token of ['--velum-danger', '--velum-brass', '--studio-frame', '--block-coral', '--block-mint']) {
    assert.ok(planViews.includes(token), `PlanViews must reference ${token}`);
  }

  const atlasCanvas = readRepoFile('src/components/atlas/AtlasTopologyCanvas.tsx');
  for (const token of ['--velum-danger', '--velum-brass', '--velum-accent-brand', '--velum-pine', '--velum-surface']) {
    assert.ok(atlasCanvas.includes(token), `AtlasTopologyCanvas must reference ${token}`);
  }
  assert.ok(atlasCanvas.includes('Dismiss starter banner'), 'Atlas sparse starter banner must be dismissible');
});

test('ArchitectDocSplitPane exposes formatting strip, wikilinks, mentions, and image lightbox', () => {
  const docPane = readRepoFile('src/components/architect/ArchitectDocSplitPane.tsx');
  for (const marker of [
    'architect-doc-format-strip',
    'doc-fmt-wikilink',
    'doc-fmt-mention',
    'doc-image-lightbox',
    'updateDocImageLine',
  ]) {
    assert.ok(docPane.includes(marker), `ArchitectDocSplitPane must include ${marker}`);
  }
});
