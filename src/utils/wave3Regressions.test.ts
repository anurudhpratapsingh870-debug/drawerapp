import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { computeFitBoundsViewport } from './shortcuts.ts';
import { adaptColorForTheme } from './excalidrawGeometry.ts';
import { createDefaultFlowState } from './flowEngine.ts';

const readRepoFile = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8');

test('BUG-SCH-003: computeFitBoundsViewport caps initial zoom via maxZoom and WhiteboardEditor resets on canvas mount', () => {
  const smallBounds = {
    minX: 100,
    minY: 100,
    maxX: 500,
    maxY: 360,
    width: 400,
    height: 260,
    centerX: 300,
    centerY: 230,
  };
  const uncapped = computeFitBoundsViewport(smallBounds, 1440, 820, 96);
  assert.ok(uncapped.zoom > 1.0, 'without maxZoom small scene zooms above 100%');

  const initialFit = computeFitBoundsViewport(smallBounds, 1440, 820, 96, 1.0);
  assert.equal(initialFit.zoom, 1.0, 'initial fit must cap at 1.0 so small diagrams do not over-zoom');

  const editorSrc = readRepoFile('src/components/WhiteboardEditor.tsx');
  assert.ok(
    /if \(!container \|\| !canvasContainerEl \|\| visibleElements\.length === 0\) return;/.test(editorSrc),
    'WhiteboardEditor boot fit must wait for container and canvasContainerEl'
  );
  assert.ok(
    /computeFitBoundsViewport\(bounds,\s*cw,\s*ch,\s*cw < 768 \? 40 : 56,\s*1\.0\)/.test(editorSrc),
    'WhiteboardEditor initial fit must cap zoom at 1.0'
  );
});

test('BUG-FLW-001: Order-to-Cash default Flow seed stays within desktop bounds and FlowSwimlaneCanvas provides Fit scale', () => {
  const state = createDefaultFlowState();
  const maxX = Math.max(...state.nodes.map((n) => n.x));
  assert.ok(maxX <= 1260, `Expected default flow nodes max x <= 1260, got ${maxX}`);

  const canvasSrc = readRepoFile('src/components/flow/FlowSwimlaneCanvas.tsx');
  assert.ok(/data-testid="flow-zoom-fit-btn"/.test(canvasSrc));
  assert.ok(/\/ renderScale/.test(canvasSrc));
});

test('BUG-TRC-001 & BUG-SCH-008: Dark-mode canvas and surfaces use low-glare dark tokens and MutationObserver theme sync', () => {
  assert.equal(adaptColorForTheme('#ffffff', 'dark', 'fill'), '#171a21');
  assert.equal(adaptColorForTheme('#f8fafc', 'dark', 'fill'), '#181c24');
  assert.equal(adaptColorForTheme('#1e1e1e', 'dark', 'stroke'), '#f1f3f5');

  const appSrc = readRepoFile('src/App.tsx');
  assert.ok(/new MutationObserver/.test(appSrc));
  assert.ok(/attributeFilter:\s*\['class'\]/.test(appSrc));

  const colorsSrc = readRepoFile('packages/canvas-engine/src/colors.ts');
  assert.ok(/'#111216'/.test(colorsSrc));
});

test('BUG-SYS-002 / BUG-SYS-003 / BUG-FRM-001: Shared A11y primitives and Frame inputs have proper semantics', () => {
  const syncSrc = readRepoFile('src/components/ui/StudioSyncIndicator.tsx');
  assert.ok(!/aria-live=/.test(syncSrc));
  assert.ok(/role="status"/.test(syncSrc));

  const selectSrc = readRepoFile('src/components/VelumSelect.tsx');
  assert.ok(/aria-label=\{triggerAriaLabel\}/.test(selectSrc));
  assert.ok(/visibleValueLabel/.test(selectSrc));

  const stageSrc = readRepoFile('src/components/frame/FrameStageCanvas.tsx');
  assert.ok(/tabIndex=\{0\}/.test(stageSrc));

  const inspectorSrc = readRepoFile('src/components/frame/FrameInspectorPanel.tsx');
  assert.ok(/aria-label=\{label\}/.test(inspectorSrc));
  assert.ok(/aria-label="Node fill color"/.test(inspectorSrc));
});

test('BUG-TRC-003 / BUG-HUD-004 / BUG-FRM-002 / BUG-DCK-001: Narrow viewports wrap cleanly and keep controls accessible', () => {
  const sketchShell = readRepoFile('src/components/shells/SketchDesignShell.tsx');
  assert.ok(/sm:flex sm:flex-wrap xl:grid/.test(sketchShell));

  const workshopHeaderSrc = readRepoFile('src/studios/workshop/WorkshopStudioHeader.tsx');
  assert.ok(/data-testid="workshop-header-room-compact-popover"/.test(workshopHeaderSrc));

  const frameApp = readRepoFile('src/components/frame/FrameStudioApp.tsx');
  assert.ok(/data-testid="frame-mobile-tools-btn"/.test(frameApp));

  const deckPanel = readRepoFile('src/components/deck/DeckModalsAndPanels.tsx');
  assert.ok(/w-full sm:w-auto flex flex-wrap items-center gap-2 min-w-0/.test(deckPanel));
});

test('BUG-WS-001 & BUG-WS-006: Signed-out Team & Plan gates mutations/PII and Workspace Home collapses stacked bars', () => {
  const teamView = readRepoFile('src/components/workspace/WorkspaceTeamPlanView.tsx');
  assert.ok(!/anurudhpratapsingh870@gmail\.com/.test(teamView));
  assert.ok(/data-testid="team-plan-auth-gate"/.test(teamView));
  assert.ok(/const isAuthenticated = Boolean\(user\);/.test(teamView));

  const storeSrc = readRepoFile('src/utils/serverGovernanceStore.ts');
  assert.ok(!/anurudhpratapsingh870@gmail\.com/.test(storeSrc));

  const wsSrc = readRepoFile('src/components/WorkspaceDashboard.tsx');
  assert.ok(/data-testid="overview-subapp-launcher-toggle"/.test(wsSrc));
  assert.ok(/overflow-x-auto no-scrollbar max-w-full flex-nowrap/.test(wsSrc));
});
