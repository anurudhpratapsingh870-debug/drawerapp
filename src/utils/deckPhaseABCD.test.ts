import test from 'node:test';
import assert from 'node:assert/strict';
import * as Y from 'yjs';
import { zipSync, strToU8 } from 'fflate';
import {
  createDeckCanvasElement,
  findOpenCanvasPosition,
  tidyUpElementsOnSlide,
} from './deckCanvas';
import { createDefaultDeckState, type DeckSlide } from './deckEngine';
import {
  applyStyleToRange,
  computeAutoFitFontSize,
  normalizeRichSpans,
  richSpansToPlainText,
} from './deckRichText';
import { parseXlsxBytesToTables, xlsxSheetToChartData } from './deckXlsxImport';
import {
  buildGifFrameSchedule,
  computeGifOutputDimensions,
  encodeRgbaFramesToGifBytes,
} from './deckGifExporter';
import {
  computeMatchMovePairs,
  evaluateMotionCurveAtProgress,
  interpolateMatchMoveElement,
  smoothMotionPoints,
} from './deckMotionPaths';
import {
  computeAudioEnvelopeGain,
  detectAudioBeatsFromSamples,
  snapSlideDurationsToBeats,
} from './deckAudioSync';
import {
  auditAndFixSlideDesign,
  generateLocalMagicDesignVariants,
  localInlineRewrite,
  localMagicSwitch,
} from './deckAiDesign';
import {
  applyLocalDeckStateToYDoc,
  getDeckRoomId,
  mergeDeckStatesFromYDoc,
  readDeckStateFromYDoc,
} from './deckCollabEngine';
import {
  DECK_BACKGROUND_PRESETS,
  DECK_PHOTO_FRAME_PRESETS,
  buildPhotoFrameElements,
  searchLocalDeckMedia,
} from './deckMediaCatalog';
import {
  applyStyleToTableCells,
  mergeSelectedTableCells,
  unmergeTableCell,
} from './deckCanvas';
import { addNodeToDiagramGroup, buildDeckDiagramElements } from './deckDiagrams';
import {
  exportDeckToScrollMicrositeHtml,
  getActiveCaptionAtTime,
  parseDocxBytesToSlides,
  parseSrtCaptions,
  parseSvgToDeckElements,
} from './deckImportExportPlus';
import { DECK_TEMPLATE_COLLECTIONS } from './deckTemplates';

test('findOpenCanvasPosition avoids overlapping existing elements and tidyUpElementsOnSlide aligns evenly', () => {
  const blocker = createDeckCanvasElement('shape', { x: 400, y: 200, width: 300, height: 200 });
  const openPos = findOpenCanvasPosition([blocker], 300, 200, 1280, 720, { x: 400, y: 200 });
  assert.ok(openPos.x !== blocker.x || openPos.y !== blocker.y, 'should shift away from blocker');

  const a = createDeckCanvasElement('shape', { id: 'a', x: 60, y: 120, width: 140, height: 100 });
  const b = createDeckCanvasElement('shape', { id: 'b', x: 250, y: 160, width: 140, height: 100 });
  const c = createDeckCanvasElement('shape', { id: 'c', x: 820, y: 110, width: 140, height: 100 });
  const locked = createDeckCanvasElement('shape', {
    id: 'locked',
    x: 100,
    y: 400,
    width: 120,
    height: 80,
    positionLocked: true,
  });

  const slide: DeckSlide = {
    id: 's1',
    layout: 'split',
    surface: 'paper',
    transition: 'fade',
    kicker: '',
    title: 'Tidy',
    subtitle: '',
    bullets: [],
    metrics: [],
    speakerNotes: '',
    stepBuildEnabled: false,
    elements: [a, b, c, locked],
  };

  const tidied = tidyUpElementsOnSlide(slide, ['a', 'b', 'c', 'locked'], 1280, 720);
  const ta = tidied.elements!.find((e) => e.id === 'a')!;
  const tb = tidied.elements!.find((e) => e.id === 'b')!;
  const tc = tidied.elements!.find((e) => e.id === 'c')!;
  const tLocked = tidied.elements!.find((e) => e.id === 'locked')!;

  assert.equal(tLocked.x, 100, 'positionLocked element must not move');
  assert.equal(tLocked.y, 400, 'positionLocked element must not move');
  const gap1 = Math.round(tb.x - (ta.x + ta.width));
  const gap2 = Math.round(tc.x - (tb.x + tb.width));
  assert.ok(Math.abs(gap1 - gap2) <= 2, `expected equal horizontal gaps, got ${gap1} vs ${gap2}`);
});

test('rich text sub-range formatting preserves adjacent spans and computes auto-fit shrink', () => {
  const base = normalizeRichSpans([{ text: 'Hello world today' }]);
  const styled = applyStyleToRange(base, 6, 11, { bold: true, color: '#3b4be0' });
  assert.equal(richSpansToPlainText(styled), 'Hello world today');
  assert.ok(styled.some((s) => s.text === 'world' && s.bold && s.color === '#3b4be0'));
  assert.ok(styled.some((s) => s.text.includes('Hello') && !s.bold));

  const shrunk = computeAutoFitFontSize(
    'This is a long executive paragraph repeated multiple times. '.repeat(8),
    260,
    90,
    36,
    1.25
  );
  assert.ok(shrunk.fontSize < 36, `expected auto-fit font to shrink below 36, got ${shrunk.fontSize}`);
  assert.ok(shrunk.fontSize >= 10, 'auto-fit font should stay readable');
});

test('parseXlsxBytesToTables reads minimal valid XLSX workbook and maps to chart data', () => {
  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
    <Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
      <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
      <Default Extension="xml" ContentType="application/xml"/>
      <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
      <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
      <Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>
    </Types>`;
  const workbook = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
    <workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
      <sheets><sheet name="Revenue" sheetId="1" r:id="rId1"/></sheets>
    </workbook>`;
  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
    <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
      <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
    </Relationships>`;
  const sharedStrings = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
    <sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="4" uniqueCount="4">
      <si><t>Quarter</t></si>
      <si><t>ARR</t></si>
      <si><t>Q1</t></si>
      <si><t>Q2</t></si>
    </sst>`;
  const sheet1 = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
    <worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
      <sheetData>
        <row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c></row>
        <row r="2"><c r="A2" t="s"><v>2</v></c><c r="B2"><v>120</v></c></row>
        <row r="3"><c r="A3" t="s"><v>3</v></c><c r="B3"><v>185</v></c></row>
      </sheetData>
    </worksheet>`;

  const bytes = zipSync({
    '[Content_Types].xml': strToU8(contentTypes),
    'xl/workbook.xml': strToU8(workbook),
    'xl/_rels/workbook.xml.rels': strToU8(rels),
    'xl/sharedStrings.xml': strToU8(sharedStrings),
    'xl/worksheets/sheet1.xml': strToU8(sheet1),
  });

  const parsed = parseXlsxBytesToTables(bytes);
  assert.equal(parsed.sheets.length, 1);
  assert.equal(parsed.sheets[0].name, 'Revenue');
  assert.deepEqual(parsed.sheets[0].headers, ['Quarter', 'ARR']);
  assert.deepEqual(parsed.sheets[0].rows[0], ['Q1', '120']);
  const chart = xlsxSheetToChartData(parsed.sheets[0]);
  assert.equal(chart.rows.length, 2);
  assert.equal(chart.rows[1].values[0], 185);
});

test('GIF exporter computes dimensions, schedules frames, and emits valid GIF89a bytes', () => {
  const dims = computeGifOutputDimensions(1280, 720, { maxWidth: 640 });
  assert.ok(dims.outWidth <= 640 && dims.outHeight <= 360);

  const deck = createDefaultDeckState('blank');
  const schedule = buildGifFrameSchedule(deck.slides, { fps: 6, maxFrames: 24 });
  assert.ok(schedule.length >= 1);

  const rgba = new Uint8Array(64 * 36 * 4);
  for (let i = 0; i < rgba.length; i += 4) {
    rgba[i] = 59;
    rgba[i + 1] = 75;
    rgba[i + 2] = 224;
    rgba[i + 3] = 255;
  }
  const gif = encodeRgbaFramesToGifBytes([{ rgba, width: 64, height: 36, delayMs: 120 }]);
  const header = String.fromCharCode(gif[0], gif[1], gif[2], gif[3], gif[4], gif[5]);
  assert.equal(header, 'GIF89a');
  assert.ok(gif.length > 40);
});

test('motion paths smooth/evaluate and Match & Move pairs matching elements across slides', () => {
  const smoothed = smoothMotionPoints([
    { x: 0, y: 0 },
    { x: 50, y: 1 },
    { x: 100, y: 0 },
    { x: 200, y: 100 },
  ]);
  assert.ok(smoothed.length >= 2, `expected smoothed spline points, got ${smoothed.length}`);
  assert.equal(smoothed[0].x, 0);
  assert.equal(smoothed[smoothed.length - 1].x, 200);

  const pos = evaluateMotionCurveAtProgress(
    { points: [{ x: 0, y: 0 }, { x: 100, y: 50 }], pacing: 'smooth' },
    0.5
  );
  assert.ok(pos.dx > 30 && pos.dx < 70);

  const heroA = createDeckCanvasElement('shape', {
    id: 'hero_a',
    matchMoveKey: 'hero-card',
    x: 100,
    y: 120,
    width: 200,
    height: 120,
  });
  const heroB = createDeckCanvasElement('shape', {
    id: 'hero_b',
    matchMoveKey: 'hero-card',
    x: 500,
    y: 220,
    width: 300,
    height: 180,
  });
  const s1: DeckSlide = {
    id: 's1', layout: 'split', surface: 'paper', transition: 'match-move',
    kicker: '', title: 'A', subtitle: '', bullets: [], metrics: [], speakerNotes: '', stepBuildEnabled: false, elements: [heroA],
  };
  const s2: DeckSlide = {
    id: 's2', layout: 'split', surface: 'paper', transition: 'match-move',
    kicker: '', title: 'B', subtitle: '', bullets: [], metrics: [], speakerNotes: '', stepBuildEnabled: false, elements: [heroB],
  };
  const match = computeMatchMovePairs(s1, s2);
  assert.equal(match.pairs.length, 1);
  const mid = interpolateMatchMoveElement(heroA, heroB, 0.5);
  assert.equal(Math.round(mid.x), 300);
  assert.equal(Math.round(mid.width), 250);
});

test('audio beat detection, snapping, and envelope gain work deterministically', () => {
  const sampleRate = 8000;
  const samples = new Float32Array(sampleRate * 4);
  for (const beatSec of [0.5, 1.5, 2.5, 3.5]) {
    const start = Math.floor(beatSec * sampleRate);
    for (let i = 0; i < 400 && start + i < samples.length; i++) {
      samples[start + i] = Math.sin(i * 0.25) * 0.95;
    }
  }
  const beats = detectAudioBeatsFromSamples(samples, sampleRate, { minBpm: 50, maxBpm: 160 });
  assert.ok(beats.length >= 2, `expected beat detections, got ${beats.length}`);

  const deck = createDefaultDeckState('blank');
  const twoSlides = [deck.slides[0], { ...deck.slides[0], id: 's_beat_2', title: 'Beat 2' }];
  const snapped = snapSlideDurationsToBeats(twoSlides, [1.5, 3.0, 4.5, 6.0]);
  assert.equal(snapped.length, 2);
  assert.ok((snapped[0].sceneDurationSec || 0) >= 1);

  const track = { src: 'x.wav', title: 'Loop', volume: 0.8, fadeInSec: 1, fadeOutSec: 1 };
  assert.equal(computeAudioEnvelopeGain(0, 10, track), 0);
  assert.ok(computeAudioEnvelopeGain(5, 10, track) > 0.75);
  assert.ok(computeAudioEnvelopeGain(9.9, 10, track) < 0.2);
});

test('local AI Magic Design, Magic Switch, Inline Rewrite, and Design Critic return usable results', () => {
  const deck = createDefaultDeckState('blank');
  const slide = deck.slides[0];
  const variants = generateLocalMagicDesignVariants(slide, 'paper', deck.brandKit);
  assert.equal(variants.length, 3);
  assert.ok(variants.every((v) => v.elements.length > 0));

  const docSwitch = localMagicSwitch('summary-doc', deck);
  assert.ok(Boolean(docSwitch.summaryMarkdown && docSwitch.summaryMarkdown.includes('#')));
  const reelSwitch = localMagicSwitch('reel-9x16', deck);
  assert.ok((reelSwitch.slides?.length || 0) >= 1);
  const rewritten = localInlineRewrite('shorten', 'In order to achieve our very important quarterly objective, we really must focus clearly.');
  assert.ok(rewritten.length > 0);

  const overlapSlide: DeckSlide = {
    ...slide,
    backgroundColor: '#111111',
    elements: [
      createDeckCanvasElement('text', { id: 't1', x: 40, y: 40, width: 320, height: 120, text: 'Dark text', color: '#181818' }),
      createDeckCanvasElement('text', { id: 't2', x: 60, y: 50, width: 320, height: 120, text: 'Overlap', color: '#222222' }),
    ],
  };
  const critic = auditAndFixSlideDesign(overlapSlide, 1280, 720);
  assert.ok(critic.issues.length >= 1, 'should detect overlap or contrast issue');
  assert.equal(critic.fixedElements.length, 2);
});

test('Yjs deck collab engine round-trips slides & comments and preserves unsynced local slides', () => {
  assert.equal(getDeckRoomId('scene_abc'), 'deck:scene_abc');
  const local = createDefaultDeckState('blank');
  const localComment = {
    id: 'c1',
    slideId: local.slides[0].id,
    xPct: 30,
    yPct: 40,
    author: 'Ada',
    text: 'Check headline',
    resolved: false,
    createdAt: new Date().toISOString(),
    replies: [],
  };
  const doc = new Y.Doc();
  applyLocalDeckStateToYDoc(doc, { ...local, comments: [localComment] });

  const readBack = readDeckStateFromYDoc(doc, createDefaultDeckState('blank'));
  assert.ok(readBack);
  assert.equal(readBack!.slides.length, local.slides.length);
  assert.equal(readBack!.comments?.[0]?.text, 'Check headline');

  const diverged = {
    ...local,
    slides: [
      ...local.slides,
      { ...local.slides[0], id: 'local_only_slide', title: 'Offline Draft' },
    ],
  };
  const merged = mergeDeckStatesFromYDoc(diverged, doc);
  assert.ok(merged.localSlidesPreserved.includes('local_only_slide'));
});

test('media catalog exposes background presets, photo frames, and local search', () => {
  assert.ok(DECK_BACKGROUND_PRESETS.length >= 6);
  assert.ok(DECK_PHOTO_FRAME_PRESETS.length >= 4);
  const frameEls = buildPhotoFrameElements(DECK_PHOTO_FRAME_PRESETS[0].frameShape, 120, 120);
  assert.ok(frameEls.length >= 1);
  assert.ok(searchLocalDeckMedia('photo', '').length >= 3);
});

test('SRT captions parse and match active cue timestamps accurately', () => {
  const srt = `1
00:00:01,000 --> 00:00:03,500
Welcome to Calque Deck

2
00:00:04,000 --> 00:00:06,200
Live transitions in action`;
  const cues = parseSrtCaptions(srt);
  assert.equal(cues.length, 2);
  assert.equal(getActiveCaptionAtTime(cues, 2.0), 'Welcome to Calque Deck');
  assert.equal(getActiveCaptionAtTime(cues, 3.8), null);
  assert.equal(getActiveCaptionAtTime(cues, 5.0), 'Live transitions in action');
});

test('microsite HTML export, DOCX XML import, and sanitized SVG import work end-to-end', () => {
  const deck = createDefaultDeckState('blank');
  const html = exportDeckToScrollMicrositeHtml('Demo Deck', deck);
  assert.ok(html.includes('<!doctype html>'));
  assert.ok(html.includes('micro-section'));
  assert.ok(html.includes('Demo Deck'));

  const docxXml = `<?xml version="1.0" encoding="UTF-8"?>
    <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
      <w:body>
        <w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Executive Overview</w:t></w:r></w:p>
        <w:p><w:r><w:t>Revenue grew 42% YoY with zero churn spike.</w:t></w:r></w:p>
        <w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Next Steps</w:t></w:r></w:p>
        <w:p><w:r><w:t>Launch beta in Q2.</w:t></w:r></w:p>
      </w:body>
    </w:document>`;
  const docxBytes = zipSync({ 'word/document.xml': strToU8(docxXml) });
  const parsedDocx = parseDocxBytesToSlides(docxBytes);
  assert.equal(parsedDocx.slides.length, 2);
  assert.equal(parsedDocx.slides[0].title, 'Executive Overview');

  const parsedSvg = parseSvgToDeckElements(
    `<svg width="200" height="100" viewBox="0 0 200 100"><script>alert(1)</script><rect x="10" y="10" width="80" height="40" rx="6" fill="#3b4be0"/><text x="20" y="40" fill="#ffffff" font-size="16">Hi</text></svg>`,
    1280,
    720
  );
  assert.ok(parsedSvg.elements.length >= 2);
  assert.ok(parsedSvg.elements.some((e) => e.kind === 'shape'));
  assert.ok(parsedSvg.elements.some((e) => e.kind === 'text' && e.text === 'Hi'));
});

test('multi-cell table merge/unmerge/style and smart diagram auto-layout work cleanly', () => {
  const table = createDeckCanvasElement('table', {
    tableData: { headers: ['A', 'B', 'C'], rows: [['1', '2', '3'], ['4', '5', '6']] },
  });
  const mergedPatch = mergeSelectedTableCells(table, ['0:0', '0:1', '1:0', '1:1']);
  assert.equal(mergedPatch.tableCellStyles?.['0:0']?.colSpan, 2);
  assert.equal(mergedPatch.tableCellStyles?.['0:0']?.rowSpan, 2);
  assert.equal(mergedPatch.tableCellStyles?.['1:1']?.hiddenByMerge, true);

  const mergedEl = { ...table, ...mergedPatch };
  const unmergedPatch = unmergeTableCell(mergedEl, '0:0');
  assert.equal(unmergedPatch.tableCellStyles?.['0:0']?.colSpan, 1);
  assert.equal(unmergedPatch.tableCellStyles?.['1:1']?.hiddenByMerge, false);

  const styledPatch = applyStyleToTableCells(mergedEl, ['0:2'], { align: 'right', bold: true });
  assert.equal(styledPatch.tableCellStyles?.['0:2']?.align, 'right');
  assert.equal(styledPatch.tableCellStyles?.['0:2']?.bold, true);

  const processEls = buildDeckDiagramElements('process', 1280, 720, 5);
  const groupId = processEls[0].groupId!;
  const expanded = addNodeToDiagramGroup(processEls, groupId, 1280, 720);
  assert.ok(expanded.addedId);
  assert.equal(expanded.kind, 'process');
  assert.equal(expanded.elements.filter((e) => /^Step \d+$/i.test(e.name || '')).length, 5);
});

test('template catalog now contains 40+ art-directed collections', () => {
  assert.ok(
    DECK_TEMPLATE_COLLECTIONS.length >= 40,
    `expected >=40 collections, got ${DECK_TEMPLATE_COLLECTIONS.length}`
  );
  const uniqueIds = new Set(DECK_TEMPLATE_COLLECTIONS.map((c) => c.id));
  assert.equal(uniqueIds.size, DECK_TEMPLATE_COLLECTIONS.length, 'collection IDs must be unique');
});
