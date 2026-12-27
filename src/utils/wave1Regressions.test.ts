import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const readRepoFile = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8');

test('BUG-SYS-001: StudioSegmentedControl never mixes role="tab" with aria-pressed', () => {
  const src = readRepoFile('src/components/ui/StudioSegmentedControl.tsx');
  assert.match(src, /role="tab"/);
  assert.match(src, /aria-selected=\{active\}/);
  assert.doesNotMatch(src, /aria-pressed=/);
});

test('BUG-HUD-001: WhiteboardEditor tracks lazy-mounted canvas container via callback ref', () => {
  const src = readRepoFile('src/components/WhiteboardEditor.tsx');
  assert.ok(
    /const \[canvasContainerEl, setCanvasContainerEl\] = useState<HTMLDivElement \| null>\(null\);/.test(src),
    'WhiteboardEditor must track canvasContainerEl state'
  );
  assert.ok(/ref=\{handleContainerRef\}/.test(src), 'WhiteboardEditor must pass handleContainerRef');
  assert.ok(
    /archLayoutMode,\s*canvasContainerEl,/.test(src),
    'WhiteboardEditor boot fit effect must track canvasContainerEl and archLayoutMode'
  );
});

test('BUG-SCH-001: ArchitectWorkbenchShell and header avoid tablet 768px hard clipping', () => {
  const shellSrc = readRepoFile('src/components/shells/ArchitectWorkbenchShell.tsx');
  const editorSrc = readRepoFile('src/components/WhiteboardEditor.tsx');
  const schemaHeaderSrc = readRepoFile('src/studios/components/SchemaStudioHeader.tsx');
  assert.ok(
    /data-testid="architect-left-sidebar"[\s\S]{0,200}absolute lg:static/.test(shellSrc),
    'Architect sidebar overlays below lg'
  );
  assert.ok(
    /flex flex-wrap xl:flex-nowrap items-center justify-center xl:justify-between/.test(shellSrc),
    'Architect HUD wraps below xl'
  );
  assert.ok(/viewportSize\.width < 1024 && archLeftOpen/.test(editorSrc));
  assert.ok(/<span className="hidden lg:inline">Share<\/span>/.test(schemaHeaderSrc));
  assert.ok(/<span className="hidden lg:inline">Present<\/span>/.test(schemaHeaderSrc));
});
