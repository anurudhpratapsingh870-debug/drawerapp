import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  findNearestMagneticPort,
  reconcileNewArrowBinding,
} from './connectorRouting.ts';
import { findNearestBindableShape } from './excalidrawGeometry.ts';
import type { ExcalidrawElement } from '../types/excalidraw.ts';

function makeBox(id: string, x: number, y: number, w: number, h: number, shapeVariant?: ExcalidrawElement['shapeVariant']): ExcalidrawElement {
  return {
    id,
    type: 'rectangle',
    x,
    y,
    width: w,
    height: h,
    angle: 0,
    strokeColor: '#1e293b',
    backgroundColor: '#e2e8f0',
    fillStyle: 'solid',
    strokeWidth: 2,
    strokeStyle: 'solid',
    roughness: 0,
    roundness: false,
    opacity: 100,
    seed: 1,
    version: 1,
    isDeleted: false,
    shapeVariant,
  };
}

test('arrow snapping: skips container boundaries and prefers smallest nested shape', () => {
  const vpc = makeBox('vpc', 0, 0, 600, 400, 'vpc-boundary');
  const card = makeBox('card', 100, 100, 160, 80);

  const port = findNearestMagneticPort({ x: 180, y: 140 }, [vpc, card], new Set(), 28, { x: 400, y: 140 });
  assert.ok(port, 'should find a port on inner card');
  assert.equal(port.elementId, 'card');
  assert.equal(port.side, 'right');

  const bind = findNearestBindableShape({ x: 180, y: 140 }, [card, vpc], [], 20);
  assert.equal(bind?.id, 'card');
});

test('arrow snapping: center port never steals perimeter snaps and gap stays unified at 4px', () => {
  const small = makeBox('small', 100, 100, 40, 40);
  const port = findNearestMagneticPort({ x: 120, y: 118 }, [small], new Set(), 28);
  assert.ok(port);
  assert.notEqual(port.side, 'center');

  const dst = makeBox('dst', 300, 100, 120, 60);
  const draft: ExcalidrawElement = {
    ...makeBox('a1', 140, 120, 160, 10),
    type: 'arrow',
    points: [{ x: 0, y: 0 }, { x: 160, y: 10 }],
    startBinding: { elementId: 'small', focus: 0, gap: 4, port: 'right' },
    endBinding: { elementId: 'dst', focus: 0, gap: 4, port: 'left' },
    arrowRouting: 'straight',
  };
  const reconciled = reconcileNewArrowBinding(draft, [small, dst]);
  assert.equal(reconciled.x, 144, 'right port x should be maxX + 4');
  assert.equal(reconciled.x + reconciled.width, 296, 'left port x should be minX - 4');
});

test('arrow snapping: draft pointer-move uses draftElement origin instead of stale startWorld', () => {
  const editorSrc = fs.readFileSync('src/components/WhiteboardEditor.tsx', 'utf8');
  assert.match(editorSrc, /const originX = draftElement\.x;/);
  assert.match(editorSrc, /const originY = draftElement\.y;/);
  assert.match(editorSrc, /Dynamically orient the start port toward the drag target/);
});

test('tactile icons: pencil, scale, rectangle present and Schema defaults to CodeMirror 6 with live linting', () => {
  const instSrc = fs.readFileSync('src/components/icons/Instrument.tsx', 'utf8');
  assert.match(instSrc, /case 'freedraw':/);
  assert.match(instSrc, /case 'scale':/);
  assert.match(instSrc, /case 'rectangle':/);
  assert.match(instSrc, /useId\(\)/, 'Instrument SVGs must scope gradient IDs per instance');

  const collabSrc = fs.readFileSync('src/components/collab/CollabIdentityModal.tsx', 'utf8');
  assert.match(collabSrc, /live-room-island/, 'Collaboration control must render native island container');
  assert.match(collabSrc, /backgroundColor:\s*'var\(--velum-surface\)'/, 'Portaled collaboration popover must use solid global --velum-surface token');
  assert.match(collabSrc, /SvgCursorChat/, 'Collaboration island must render bespoke inline SVG cursor chat icon');
  assert.match(collabSrc, /SvgLink/, 'Collaboration island must render bespoke inline SVG invite link icon');
  assert.match(collabSrc, /GoogleMarkSvg/, 'Google Sign-In button must include the Google G mark');

  const discussSrc = fs.readFileSync('src/components/collab/StudioDiscussSidebar.tsx', 'utf8');
  assert.match(discussSrc, /fixed right-0 bottom-0/, 'Unified Discuss sidebar must dock solid on the right');
  assert.match(discussSrc, /topOffsetPx/, 'Unified Discuss sidebar must align flush below each studio header');
  assert.match(discussSrc, /discuss-tab-comments/);
  assert.match(discussSrc, /discuss-tab-chat/);
  assert.match(discussSrc, /room-chat-typing/);
  assert.match(discussSrc, /Pin as canvas comment/);

  const sketchSrc = fs.readFileSync('src/components/shells/SketchDesignShell.tsx', 'utf8');
  assert.match(sketchSrc, /velum-toggle-sketch-comments/, 'Trace Comments button must route to unified StudioDiscussSidebar');

  const serverSrc = fs.readFileSync('server.ts', 'utf8');
  assert.match(serverSrc, /chat:send/);
  assert.match(serverSrc, /chat:edit/);
  assert.match(serverSrc, /chat:delete/);
  assert.match(serverSrc, /chat:react/);
  assert.match(serverSrc, /chat:typing/);

  const cmSrc = fs.readFileSync('src/components/architect/CodeMirrorDslEditor.tsx', 'utf8');
  assert.match(cmSrc, /forceLinting\(view\)/);
  assert.match(cmSrc, /insertSmartNewline/);
  assert.match(cmSrc, /toggleLineComment/);

  const panelSrc = fs.readFileSync('src/components/architect/ArchitectDslPanel.tsx', 'utf8');
  assert.match(panelSrc, /useState\(true\);[\s\S]{0,60}isDarkDoc|const \[useCodeMirror, setUseCodeMirror\] = useState\(true\);/);
});

test('collaboration components: floating timer + vinyl focus player and visible Huddle controls', () => {
  const timerSrc = fs.readFileSync('src/components/workshop/SessionTimerMusicCard.tsx', 'utf8');
  assert.match(timerSrc, /canvasAudio\.startFocusSound/);
  assert.match(timerSrc, /workshop-soundscape-lofi|TRACK_LABELS/);
  assert.match(timerSrc, /workshop-timer-add1m-btn/);
  assert.match(timerSrc, /motion-safe:animate-\[spin/);

  const headerSrc = fs.readFileSync('src/studios/workshop/WorkshopStudioHeader.tsx', 'utf8');
  assert.match(headerSrc, /SessionTimerMusicCard/);
  assert.match(headerSrc, /workshop-topbar-audio-btn/);
  assert.match(headerSrc, /workshop-topbar-raisehand-btn/);
  assert.doesNotMatch(
    headerSrc,
    /data-testid="workshop-header-timer-btn"[\s\S]{0,120}sr-only/,
    'Timer button must be visibly clickable in the Huddle header, not sr-only'
  );
  assert.doesNotMatch(
    headerSrc,
    /data-testid="workshop-header-voting-btn"[\s\S]{0,120}sr-only/,
    'Dot-voting button must be visibly clickable in the Huddle header, not sr-only'
  );

  const shellSrc = fs.readFileSync('src/components/shells/WorkshopBoardShell.tsx', 'utf8');
  assert.match(shellSrc, /workshop-quick-reactions-bar/);
});
