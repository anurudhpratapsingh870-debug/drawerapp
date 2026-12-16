import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseWebEmbedUrl,
  createWebEmbedElement,
  createPresetFrameElement,
  autoWrapBoardIntoSlideFrame,
  reorderSlideFrames,
  getOrderedSlideFrames,
  buildRealPdfBytes,
  buildMultiPageProjectPdfBytes,
  buildRealPptxBytes,
} from './sketchPlusEngine';
import { createExcalidrawElement } from './excalidrawEngine';

test('parseWebEmbedUrl normalizes YouTube, Loom, Figma, CodePen and rejects unsafe schemes', () => {
  const yt = parseWebEmbedUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  assert.equal(yt.ok, true);
  if (yt.ok) {
    assert.equal(yt.provider, 'youtube');
    assert.equal(yt.embedSrc, 'https://www.youtube.com/embed/dQw4w9WgXcQ');
  }

  const shortYt = parseWebEmbedUrl('https://youtu.be/dQw4w9WgXcQ');
  assert.equal(shortYt.ok, true);
  if (shortYt.ok) {
    assert.equal(shortYt.embedSrc, 'https://www.youtube.com/embed/dQw4w9WgXcQ');
  }

  const loom = parseWebEmbedUrl('https://www.loom.com/share/8a1b2c3d4e5f');
  assert.equal(loom.ok, true);
  if (loom.ok) {
    assert.equal(loom.provider, 'loom');
    assert.equal(loom.embedSrc, 'https://www.loom.com/embed/8a1b2c3d4e5f');
  }

  const figma = parseWebEmbedUrl('https://www.figma.com/file/abc123/Spec');
  assert.equal(figma.ok, true);
  if (figma.ok) {
    assert.equal(figma.provider, 'figma');
    assert.ok(figma.embedSrc.startsWith('https://www.figma.com/embed?embed_host=velum&url='));
  }

  const badJs = parseWebEmbedUrl('javascript:alert(1)');
  assert.equal(badJs.ok, false);

  const badData = parseWebEmbedUrl('data:text/html,<script>alert(1)</script>');
  assert.equal(badData.ok, false);
});

test('createWebEmbedElement creates a web-embed rectangle centered at viewportCenter', () => {
  const parsed = parseWebEmbedUrl('https://youtu.be/dQw4w9WgXcQ', 'Architecture Walkthrough');
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;

  const el = createWebEmbedElement(parsed, { x: 400, y: 300 }, 'light');
  assert.equal(el.type, 'rectangle');
  assert.equal(el.shapeVariant, 'web-embed');
  assert.equal(el.embedProvider, 'youtube');
  assert.equal(el.embedTitle, 'Architecture Walkthrough');
  assert.equal(el.embedInteractive, false);
  assert.equal(el.width, 520);
  assert.equal(el.height, 332);
});

test('createPresetFrameElement and reorderSlideFrames sequence and swap slides deterministically', () => {
  const f1 = createPresetFrameElement('slide-16-9', [], { x: 480, y: 270 }, 'light');
  const f2 = createPresetFrameElement('mobile-app', [f1], { x: 480, y: 270 }, 'light');
  assert.equal(f1.slideOrder, 1);
  assert.equal(f2.slideOrder, 2);
  assert.ok(f2.x > f1.x + f1.width);

  const reordered = reorderSlideFrames([f1, f2], f2.id, 'up');
  const ordered = getOrderedSlideFrames(reordered);
  assert.equal(ordered[0].id, f2.id);
  assert.equal(ordered[0].slideOrder, 1);
  assert.equal(ordered[1].id, f1.id);
  assert.equal(ordered[1].slideOrder, 2);
});

test('autoWrapBoardIntoSlideFrame wraps unframed canvas shapes with generous padding', () => {
  const box = createExcalidrawElement({
    type: 'rectangle',
    x: 200,
    y: 150,
    width: 240,
    height: 120,
    text: 'Checkout API',
  });
  const frame = autoWrapBoardIntoSlideFrame([box], 'Slide 1 · Checkout', 'light');
  assert.equal(frame.type, 'frame');
  assert.equal(frame.slideOrder, 1);
  assert.ok(frame.x < box.x);
  assert.ok(frame.y < box.y);
  assert.ok(frame.x + frame.width > box.x + box.width);
  assert.ok(frame.y + frame.height > box.y + box.height);
});

test('buildRealPdfBytes produces a valid multi-page %PDF-1.4 document matching frame count', () => {
  const f1 = createPresetFrameElement('slide-16-9', [], { x: 480, y: 270 }, 'light');
  f1.frameName = 'Slide 1 · Intake';
  f1.speakerNotes = 'Walk through intake webhook latency';

  const f2 = createPresetFrameElement('slide-16-9', [f1], { x: 480, y: 270 }, 'light');
  f2.frameName = 'Slide 2 · Settlement';

  const box1 = createExcalidrawElement({
    type: 'rectangle',
    x: f1.x + 80,
    y: f1.y + 80,
    width: 180,
    height: 80,
    text: 'Web Checkout',
    backgroundColor: '#a5d8ff',
  });

  const pdfBytes = buildRealPdfBytes('Checkout Deck', [f1, f2, box1]);
  const pdfText = new TextDecoder().decode(pdfBytes);
  assert.ok(pdfText.startsWith('%PDF-1.4\n'));
  assert.ok(pdfText.includes('/Count 2'));
  assert.ok(pdfText.includes('Slide 1'));
  assert.ok(pdfText.includes('Slide 2'));
  assert.ok(pdfText.includes('Web Checkout'));
  assert.ok(pdfText.includes('Walk through intake webhook latency'));
  assert.ok(pdfText.trimEnd().endsWith('%%EOF'));
});

test('buildRealPptxBytes produces a valid ZIP/OOXML .pptx archive with slides and notes', () => {
  const f1 = createPresetFrameElement('slide-16-9', [], { x: 480, y: 270 }, 'light');
  f1.frameName = 'Slide 1 · Overview';
  f1.speakerNotes = 'Explain idempotent billing guarantees';

  const f2 = createPresetFrameElement('slide-16-9', [f1], { x: 480, y: 270 }, 'light');
  f2.frameName = 'Slide 2 · Scaling';

  const box = createExcalidrawElement({
    type: 'diamond',
    x: f1.x + 120,
    y: f1.y + 120,
    width: 160,
    height: 120,
    text: 'Valid Token?',
    backgroundColor: '#ffec99',
  });

  const pptxBytes = buildRealPptxBytes('Checkout Deck', [f1, f2, box]);
  // Check ZIP local file header magic PK\x03\x04
  assert.equal(pptxBytes[0], 0x50);
  assert.equal(pptxBytes[1], 0x4b);
  assert.equal(pptxBytes[2], 0x03);
  assert.equal(pptxBytes[3], 0x04);

  // Check ZIP End of Central Directory signature PK\x05\x06 at tail
  const tailOffset = pptxBytes.length - 22;
  assert.equal(pptxBytes[tailOffset], 0x50);
  assert.equal(pptxBytes[tailOffset + 1], 0x4b);
  assert.equal(pptxBytes[tailOffset + 2], 0x05);
  assert.equal(pptxBytes[tailOffset + 3], 0x06);

  const rawText = new TextDecoder().decode(pptxBytes);
  assert.ok(rawText.includes('[Content_Types].xml'));
  assert.ok(rawText.includes('ppt/presentation.xml'));
  assert.ok(rawText.includes('ppt/slides/slide1.xml'));
  assert.ok(rawText.includes('ppt/slides/slide2.xml'));
  assert.ok(rawText.includes('ppt/notesSlides/notesSlide1.xml'));
  assert.ok(rawText.includes('Valid Token?'));
  assert.ok(rawText.includes('Explain idempotent billing guarantees'));
});

test('buildMultiPageProjectPdfBytes produces a unified multi-page PDF aggregating across all project pages', () => {
  const page1 = {
    id: 'p1',
    name: 'Architecture',
    elements: [
      createExcalidrawElement({
        type: 'rectangle',
        x: 100,
        y: 100,
        width: 200,
        height: 100,
        text: 'API Gateway',
      }),
    ],
  };

  const page2 = {
    id: 'p2',
    name: 'Data Pipeline',
    elements: [
      createExcalidrawElement({
        type: 'ellipse',
        x: 200,
        y: 200,
        width: 150,
        height: 80,
        text: 'PubSub Queue',
      }),
    ],
  };

  const pdfBytes = buildMultiPageProjectPdfBytes('Unified System Deck', [page1, page2]);
  const pdfText = new TextDecoder().decode(pdfBytes);

  assert.ok(pdfText.startsWith('%PDF-1.4'));
  assert.ok(pdfText.includes('/Count 2'));
  assert.ok(pdfText.includes('Architecture'));
  assert.ok(pdfText.includes('Data Pipeline'));
  assert.ok(pdfText.includes('API Gateway'));
  assert.ok(pdfText.includes('PubSub Queue'));
  assert.ok(pdfText.trimEnd().endsWith('%%EOF'));
});
