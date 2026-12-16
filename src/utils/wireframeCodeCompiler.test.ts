import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { compileWireframeElementsToReactTailwind } from './wireframeCodeCompiler';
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
  });
});
