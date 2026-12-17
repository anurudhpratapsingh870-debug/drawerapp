import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWireframePreviewSrcDoc,
  compileWireframeElementsToReactTailwind,
  sanitizeOrFallbackWireframeHtmlPreview,
} from './wireframeCodeCompiler';
import { createExcalidrawElement } from './excalidrawEngine';

describe('wireframeCodeCompiler', () => {
  it('compiles an empty list to an empty component gracefully', () => {
    const res = compileWireframeElementsToReactTailwind([]);
    assert.equal(res.componentName, 'EmptyWireframe');
    assert.ok(res.code.includes('No elements to render'));
  });

  it('compiles wireframe buttons, inputs, headings, and stickies into valid React JSX', () => {
    const frame = createExcalidrawElement({
      id: 'frame-1',
      type: 'frame',
      frameName: 'SignupScreen',
      x: 0,
      y: 0,
      width: 400,
      height: 600,
    });

    const heading = createExcalidrawElement({
      id: 'text-1',
      type: 'text',
      text: 'Create your account',
      fontSize: 28,
      x: 20,
      y: 40,
      width: 280,
      height: 40,
    });

    const emailInput = createExcalidrawElement({
      id: 'input-1',
      type: 'rectangle',
      shapeVariant: 'wire-input',
      text: 'Email Address',
      x: 20,
      y: 100,
      width: 320,
      height: 44,
    });

    const submitBtn = createExcalidrawElement({
      id: 'btn-1',
      type: 'rectangle',
      shapeVariant: 'wire-button',
      text: 'Get Started Free',
      x: 20,
      y: 160,
      width: 200,
      height: 42,
    });

    const result = compileWireframeElementsToReactTailwind([frame, heading, emailInput, submitBtn]);

    assert.equal(result.componentName, 'SignupScreen');
    assert.ok(result.code.includes(`export default function SignupScreen() {`));
    assert.ok(result.code.includes(`<button`));
    assert.ok(result.code.includes(`Get Started Free`));
    assert.ok(result.code.includes(`<input`));
    assert.ok(result.code.includes(`Email Address`));
    assert.ok(result.code.includes(`<h2`));
    assert.ok(result.code.includes(`Create your account`));
    assert.ok(result.previewHtml && result.previewHtml.includes('SignupScreen'));
  });

  it('builds deterministic CSP-safe srcDoc live previews across widths and themes', () => {
    const card = createExcalidrawElement({
      id: 'wf-card',
      type: 'rectangle',
      shapeVariant: 'wire-card',
      text: 'Hero Pricing Card\nIncludes unlimited boards',
      x: 20,
      y: 20,
      width: 240,
      height: 150,
    });
    const input = createExcalidrawElement({
      id: 'wf-in',
      type: 'rectangle',
      shapeVariant: 'wire-input',
      text: 'Work email...',
      x: 20,
      y: 190,
      width: 240,
      height: 44,
    });
    const btn = createExcalidrawElement({
      id: 'wf-btn',
      type: 'rectangle',
      shapeVariant: 'wire-button',
      text: 'Launch Trial',
      x: 20,
      y: 250,
      width: 180,
      height: 42,
    });

    const mobileLight = buildWireframePreviewSrcDoc([card, input, btn], {
      theme: 'light',
      widthMode: 'mobile',
      title: 'Checkout Flow',
    });
    assert.ok(mobileLight.includes('data-theme="light"'));
    assert.ok(mobileLight.includes('LIVE PREVIEW · MOBILE (390PX)'));
    assert.ok(mobileLight.includes('max-width: 390px'));
    assert.ok(mobileLight.includes('Hero Pricing Card'));
    assert.ok(mobileLight.includes('Work email...'));
    assert.ok(mobileLight.includes('Launch Trial'));
    assert.ok(!/cdn\.tailwindcss\.com|unpkg\.com/i.test(mobileLight));

    const tabletDark = buildWireframePreviewSrcDoc([card, input, btn], {
      theme: 'dark',
      widthMode: 'tablet',
      title: 'Checkout Flow',
    });
    assert.ok(tabletDark.includes('data-theme="dark"'));
    assert.ok(tabletDark.includes('LIVE PREVIEW · TABLET (768PX)'));
    assert.ok(tabletDark.includes('max-width: 768px'));
    assert.ok(tabletDark.includes('#0B0F17'));

    const desktopDark = buildWireframePreviewSrcDoc([card, input, btn], {
      theme: 'dark',
      widthMode: 'desktop',
      title: 'Checkout Flow',
    });
    assert.ok(desktopDark.includes('LIVE PREVIEW · DESKTOP (1120PX)'));

    // External CDN or blank-root HTML should fall back to deterministic local srcDoc
    const fallback = sanitizeOrFallbackWireframeHtmlPreview(
      '<script src="https://cdn.tailwindcss.com"></script><div id="root"></div>',
      [card, input, btn],
      { theme: 'dark', widthMode: 'mobile', title: 'Fallback Test' }
    );
    assert.ok(fallback.includes('Hero Pricing Card'));
    assert.ok(!fallback.includes('cdn.tailwindcss.com'));
  });
});

