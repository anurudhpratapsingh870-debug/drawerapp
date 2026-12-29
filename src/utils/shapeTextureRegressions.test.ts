import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('shape texture regressions: ellipse/diamond do not paint solid fill over hatching at fillOpacity=100', () => {
  const editorSrc = fs.readFileSync('src/components/WhiteboardEditor.tsx', 'utf8');
  assert.doesNotMatch(
    editorSrc,
    /if \(fill && \(isGradientFill \|\| el\.fillOpacity !== undefined\)\)/,
    'ellipse and diamond must gate pre-fill on isPartialFillAlpha, not fillOpacity !== undefined'
  );
  assert.match(
    editorSrc,
    /const hasPatternTexture =[\s\S]{0,120}'hachure'[\s\S]{0,120}'cross-hatch'[\s\S]{0,120}'zigzag';/,
    'hasPatternTexture should be computed before shapeVariant/rect/ellipse/diamond rendering'
  );
});

test('shape texture regressions: shapeVariant supports RoughJS pattern textures and applyPropertyToSelected clears gradientConfig', () => {
  const editorSrc = fs.readFileSync('src/components/WhiteboardEditor.tsx', 'utf8');
  assert.match(
    editorSrc,
    /buildRoughDrawableKey\(\[\s*'variant',/,
    'non-signature shapeVariants must cache rough pattern paths'
  );
  assert.match(
    editorSrc,
    /patch\.fillStyle && patch\.fillStyle !== 'gradient'/,
    'applyPropertyToSelected must clear gradientConfig/gradientEndColor when switching to solid/hachure/cross-hatch/zigzag'
  );
  assert.match(
    editorSrc,
    /const sourceEls = sceneRef\.current\.elements;/,
    'applyPropertyToSelected must read sceneRef.current.elements to avoid stale closure reverts'
  );
});

test('shape texture regressions: SketchDesignShell always shows Texture row and handles 3-digit hex', () => {
  const shellSrc = fs.readFileSync('src/components/shells/SketchDesignShell.tsx', 'utf8');
  assert.doesNotMatch(
    shellSrc,
    /\{\(mixedFill \|\| \(primary\?\.backgroundColor \?\? sketchFillColor\)\.toLowerCase\(\) !== 'transparent'\) && \(/,
    'Texture row must remain visible even when a shape starts transparent'
  );
  assert.match(
    shellSrc,
    /sketch-fill-texture-soft-wash/,
    'Soft wash button should be directly selectable in Texture row'
  );
  assert.match(
    shellSrc,
    /gradientConfig:\s*undefined/,
    'Selecting a texture in SketchDesignShell must clear gradientConfig'
  );
  assert.match(
    shellSrc,
    /\/\^#\[0-9A-Fa-f\]\{3\}\$\//,
    'SketchDesignShell hex input commit must expand 3-digit hex codes'
  );
});

test('shape texture regressions: selection sync keeps soft-wash and gradient-clear consistent', () => {
  const editorSrc = fs.readFileSync('src/components/WhiteboardEditor.tsx', 'utf8');
  assert.match(
    editorSrc,
    /setSketchFillSoftWash\(el\.fillStyle === 'solid' && \(el\.fillOpacity \?\? 100\) < 75\);/,
    'selecting a single element must sync sketchFillSoftWash'
  );
  assert.match(
    editorSrc,
    /setOpacity\(el\.opacity \?\? 100\);/,
    'selecting an element with missing opacity must default to 100'
  );
});
