import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { cn } from './cn.ts';

const readRepoFile = (rel: string) =>
  fs.readFileSync(path.join(process.cwd(), rel), 'utf8');

const existsRepoFile = (rel: string) =>
  fs.existsSync(path.join(process.cwd(), rel));

test('cn merges conditional classes and resolves Tailwind utility conflicts', () => {
  assert.equal(cn('px-2', 'py-1'), 'px-2 py-1');
  assert.equal(cn('px-2', false && 'hidden', undefined, null, 'px-4'), 'px-4');
  assert.equal(cn('text-[12px]', 'text-[13px]'), 'text-[13px]');
  assert.equal(
    cn('bg-[var(--velum-surface)] text-sm', { 'opacity-50': true, 'font-bold': false }, 'bg-[var(--velum-bg)]'),
    'text-sm opacity-50 bg-[var(--velum-bg)]'
  );
  assert.equal(cn(['flex', ['items-center', 'gap-2']], 'gap-3'), 'flex items-center gap-3');
});

test('Step 1–3 governance docs (AGENTS.md, PRODUCT.md, DESIGN.md) meet structural contracts', () => {
  for (const docPath of ['AGENTS.md', 'PRODUCT.md', 'DESIGN.md']) {
    assert.ok(existsRepoFile(docPath), `Missing governance file: ${docPath}`);
  }

  const agents = readRepoFile('AGENTS.md');
  for (const requiredState of [
    'Populated',
    'Skeleton',
    'Empty',
    'Error',
    'Optimistic',
  ]) {
    assert.match(agents, new RegExp(requiredState, 'i'), `AGENTS.md must mention ${requiredState} state`);
  }
  assert.match(agents, /Maximum 1 primary CTA/i);
  assert.match(agents, /topbar-new-file-btn/);
  assert.match(agents, /No nested cards inside cards/i);
  assert.match(agents, /<\s*300ms/);
  assert.match(agents, /prefers-reduced-motion/);
  assert.match(agents, /npm run lint/);
  assert.match(agents, /npm run qa/);
  assert.match(agents, /npx impeccable detect/);
  assert.match(agents, /1440px/);
  assert.match(agents, /390px/);
  for (const workflowCmd of ['/grill-me', '/plan', '/swarm', '/learn']) {
    assert.ok(agents.includes(workflowCmd), `AGENTS.md must document Step 6 command ${workflowCmd}`);
  }

  const product = readRepoFile('PRODUCT.md');
  assert.match(product, /Calque/);
  assert.match(product, /velum_offline_vault_v2/);
  for (const studio of ['sketch', 'workshop', 'architect', 'plan', 'frame', 'flow', 'atlas', 'deck']) {
    assert.ok(product.includes(studio), `PRODUCT.md must cover studio ${studio}`);
  }

  const design = readRepoFile('DESIGN.md');
  for (const token of [
    '--velum-bg',
    '--velum-surface',
    '--velum-border',
    '--velum-ink',
    '--velum-accent-brand',
    '--velum-accent-ring',
  ]) {
    assert.ok(design.includes(token), `DESIGN.md must define semantic token ${token}`);
  }
  assert.match(design, /tabular-nums/);
  assert.match(design, /cubic-bezier\(0\.23,\s*1,\s*0\.32,\s*1\)/);
  assert.match(design, /\.schema-eraser-studio/, 'DESIGN.md must preserve .schema-eraser-studio specification');
});

test('.agents/rules/ui-craft.md and .agents/agents/* conform to Antigravity frontmatter and tool contracts', () => {
  const uiCraft = readRepoFile('.agents/rules/ui-craft.md');
  const ruleFm = uiCraft.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  assert.ok(ruleFm, '.agents/rules/ui-craft.md must begin with YAML frontmatter');
  assert.match(ruleFm[1], /^trigger:\s*glob$/m);
  assert.match(ruleFm[1], /^globs:\s*"\*\.tsx,\s*\*\.jsx,\s*\*\.css"$/m);
  assert.match(uiCraft, /DESIGN\.md/);
  assert.match(uiCraft, /src\/components\/ui\//);
  assert.match(uiCraft, /tabular-nums/);
  assert.match(uiCraft, /aria-invalid/);

  const agentSpecs = [
    { file: '.agents/agents/ux-architect.md', name: 'ux-architect' },
    { file: '.agents/agents/design-critic.md', name: 'design-critic' },
    { file: '.agents/agents/qa-verifier.md', name: 'qa-verifier' },
  ];
  for (const spec of agentSpecs) {
    assert.ok(existsRepoFile(spec.file), `Missing agent spec ${spec.file}`);
    const content = readRepoFile(spec.file);
    const fm = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    assert.ok(fm, `${spec.file} must have valid YAML frontmatter`);
    assert.match(fm[1], new RegExp(`^name:\\s*${spec.name}$`, 'm'));
    assert.match(fm[1], /^description:\s*.+$/m);
    assert.match(fm[1], /\bread_file\b/);
    assert.match(fm[1], /\brun_command\b/);
    assert.doesNotMatch(fm[1], /\b(write_file|edit_file)\b/, `${spec.file} must stay read-only`);
  }

  const orchestrator = readRepoFile('.agents/skills/ui-orchestrator/SKILL.md');
  assert.match(orchestrator, /ux-architect/);
  assert.match(orchestrator, /design-critic/);
  assert.match(orchestrator, /qa-verifier/);
});

test('Standardized src/components/ui primitives exist, export cleanly, and enforce accessibility contracts', () => {
  const expectedPrimitives = [
    'Button',
    'Field',
    'Input',
    'Textarea',
    'Select',
    'Dialog',
    'Drawer',
    'Table',
    'Badge',
    'Skeleton',
    'EmptyState',
    'ErrorState',
    'DropdownMenu',
    'Tooltip',
    'Popover',
    'CommandPalette',
  ];

  const barrelSrc = readRepoFile('src/components/ui/index.ts');
  for (const name of expectedPrimitives) {
    const relPath = `src/components/ui/${name}.tsx`;
    assert.ok(existsRepoFile(relPath), `Missing UI primitive ${relPath}`);
    assert.match(barrelSrc, new RegExp(`from '\\./${name}'`), `src/components/ui/index.ts must export from ./${name}`);

    const src = readRepoFile(relPath);
    assert.doesNotMatch(
      src,
      /\b(?:bg|text|border)-\[#[0-9a-fA-F]{3,8}\]/,
      `${relPath} must use semantic tokens instead of hardcoded hex utility classes`
    );
  }

  // Button
  const buttonSrc = readRepoFile('src/components/ui/Button.tsx');
  assert.match(buttonSrc, /aria-busy=/);
  assert.match(buttonSrc, /focus-visible:ring-2/);
  assert.match(buttonSrc, /disabled=\{Boolean\(disabled \|\| loading\)\}/);

  // Field, Input, Textarea
  const fieldSrc = readRepoFile('src/components/ui/Field.tsx');
  assert.match(fieldSrc, /htmlFor=\{inputId\}/);
  assert.match(fieldSrc, /role="alert"/);
  for (const formFile of ['src/components/ui/Input.tsx', 'src/components/ui/Textarea.tsx']) {
    const formSrc = readRepoFile(formFile);
    assert.match(formSrc, /aria-describedby=/);
    assert.match(formSrc, /aria-invalid=/);
    assert.match(formSrc, /focus-visible:ring-2/);
  }

  // Select + VelumSelect keyboard & regression contracts
  const selectWrapperSrc = readRepoFile('src/components/ui/Select.tsx');
  assert.match(selectWrapperSrc, /ariaDescribedBy/);
  assert.match(selectWrapperSrc, /ariaInvalid/);
  const velumSelectSrc = readRepoFile('src/components/VelumSelect.tsx');
  assert.match(velumSelectSrc, /aria-label=\{triggerAriaLabel\}/);
  assert.match(velumSelectSrc, /visibleValueLabel/);
  assert.match(velumSelectSrc, /aria-haspopup="listbox"/);
  assert.match(velumSelectSrc, /aria-expanded=\{open\}/);
  for (const key of ['ArrowDown', 'ArrowUp', 'Home', 'End', 'Escape']) {
    assert.ok(velumSelectSrc.includes(`'${key}'`), `VelumSelect must handle ${key}`);
  }

  // Table
  const tableSrc = readRepoFile('src/components/ui/Table.tsx');
  assert.match(tableSrc, /overflow-x-auto/);
  assert.match(tableSrc, /tabular-nums/);

  // Skeleton, EmptyState, ErrorState
  const skeletonSrc = readRepoFile('src/components/ui/Skeleton.tsx');
  assert.match(skeletonSrc, /aria-busy="true"/);
  assert.match(skeletonSrc, /oc-skel-bar/);

  const emptySrc = readRepoFile('src/components/ui/EmptyState.tsx');
  assert.match(emptySrc, /<Button variant="primary"/);
  assert.match(emptySrc, /actionLabel/);

  const errorSrc = readRepoFile('src/components/ui/ErrorState.tsx');
  assert.match(errorSrc, /role="alert"/);
  assert.match(errorSrc, /onRetry/);
  assert.match(errorSrc, /retryLabel\s*=\s*'Retry'/);

  // Radix-backed overlays & focus rings
  assert.match(readRepoFile('src/components/ui/Dialog.tsx'), /@radix-ui\/react-dialog/);
  assert.match(readRepoFile('src/components/ui/Drawer.tsx'), /@radix-ui\/react-dialog/);
  assert.match(readRepoFile('src/components/ui/DropdownMenu.tsx'), /@radix-ui\/react-dropdown-menu/);
  assert.match(readRepoFile('src/components/ui/Tooltip.tsx'), /@radix-ui\/react-tooltip/);
  assert.match(readRepoFile('src/components/ui/Popover.tsx'), /@radix-ui\/react-popover/);

  // CommandPalette backed by cmdk + dialog/escape semantics
  const paletteSrc = readRepoFile('src/components/ui/CommandPalette.tsx');
  assert.match(paletteSrc, /from 'cmdk'/);
  assert.match(paletteSrc, /role="dialog"/);
  assert.match(paletteSrc, /aria-modal="true"/);
  assert.match(paletteSrc, /<Command\.List/);
  assert.match(paletteSrc, /<Command\.Item/);
  assert.ok(paletteSrc.includes("'Escape'"), 'CommandPalette must handle Escape');

  // Extended Radix UI & AI Composer primitives
  const newPrimitives: Array<[string, RegExp]> = [
    ['Tabs', /@radix-ui\/react-tabs/],
    ['Checkbox', /@radix-ui\/react-checkbox/],
    ['Switch', /@radix-ui\/react-switch/],
    ['Slider', /@radix-ui\/react-slider/],
    ['ToggleGroup', /@radix-ui\/react-toggle-group/],
    ['Separator', /@radix-ui\/react-separator/],
    ['Composer', /export function Composer/],
  ];
  for (const [name, pattern] of newPrimitives) {
    const relPath = `src/components/ui/${name}.tsx`;
    assert.ok(existsRepoFile(relPath), `Missing UI primitive ${relPath}`);
    assert.match(barrelSrc, new RegExp(`from '\\./${name}'`), `src/components/ui/index.ts must export from ./${name}`);
    assert.match(readRepoFile(relPath), pattern, `${relPath} must match ${pattern}`);
  }
});
