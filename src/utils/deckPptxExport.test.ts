import test from 'node:test';
import assert from 'node:assert/strict';
import { unzipSync, strFromU8 } from 'fflate';
import { createDeckCanvasElement as element } from './deckCanvas';
import { createDefaultDeckState, exportDeckToPptxBytes, importPptxBytesToDeck } from './deckEngine';
import {
  buildGifFrameSchedule,
  computeGifOutputDimensions,
  encodeRgbaFramesToGifBytes,
} from './deckGifExporter';

test('canvas PowerPoint export preserves native objects, stacking order and notes', () => {
  const deck = createDefaultDeckState();
  const slide = deck.slides[0];
  slide.speakerNotes = 'Remember this';
  const src = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
  slide.elements = [
    element('image', { src, alt: 'A & B', zIndex: 3 }),
    element('text', { text: 'A & B', x: 42, rotation: 15, fontSize: 36, zIndex: 2 }),
    element('shape', { shapeType: 'circle', fill: '#334455', zIndex: 1 }),
    element('text', { hidden: true, text: 'Hidden' }),
  ];
  const bytes = exportDeckToPptxBytes('Test', deck);
  const restored = importPptxBytesToDeck(bytes).slides[0];
  const layers = restored.elements!;
  assert.deepEqual(layers.map(el => el.kind), ['shape', 'text', 'image']);
  assert.equal(layers[0].fill, '#334455');
  assert.equal(layers[1].text, 'A & B');
  assert.equal(layers[1].rotation, 15);
  assert.equal(layers[1].fontSize, 36);
  assert.equal(layers[1].x, 42);
  assert.equal(layers[2].src, src);
  assert.equal(layers[2].alt, 'A & B');
  assert.equal(restored.speakerNotes, 'Remember this');
});

test('custom page dimensions and native PPTX table and chart round-trip cleanly', () => {
  const deck = createDefaultDeckState();
  deck.canvasWidth = 1080;
  deck.canvasHeight = 1920;
  deck.slides[0].elements = [
    element('table', {
      x: 80,
      y: 120,
      width: 900,
      height: 300,
      tableColWidths: [0.4, 0.6],
      tableBorderPreset: 'horizontal',
      tableStriped: true,
      tableCellStyles: {
        'h:0': { align: 'left', bold: true, bg: '#EEF2FF' },
        '0:1': { align: 'right', color: '#1E293B' },
      },
      tableData: {
        headers: ['Team', 'Owner'],
        rows: [
          ['Design', 'Maya'],
          ['Engineering', 'Devon'],
        ],
      },
    }),
    element('chart', {
      x: 80,
      y: 480,
      width: 900,
      height: 420,
      chartData: {
        chartType: 'bar',
        seriesNames: ['Sales', 'Target'],
        seriesColors: ['#3B4BE0', '#EA5216'],
        rows: [
          { label: 'June', values: [123, 100] },
          { label: 'July', values: [165, 140] },
        ],
      },
    }),
  ];

  const bytes = exportDeckToPptxBytes('Test', deck);
  const archive = unzipSync(bytes);

  assert.match(strFromU8(archive['ppt/presentation.xml']), /cx="10287000" cy="18288000"/);
  assert.ok(archive['ppt/charts/chart1.xml'], 'Expected ppt/charts/chart1.xml in archive');
  assert.match(strFromU8(archive['ppt/slides/slide1.xml']), /<a:tbl>/);
  assert.match(strFromU8(archive['ppt/slides/slide1.xml']), /<c:chart\b/);

  const slideRels = strFromU8(archive['ppt/slides/_rels/slide1.xml.rels']);
  assert.match(slideRels, /relationships\/chart"[^>]*Target="\.\.\/charts\/chart1\.xml"/);

  const contentTypes = strFromU8(archive['[Content_Types].xml']);
  assert.match(
    contentTypes,
    /PartName="\/ppt\/charts\/chart1\.xml"[^>]*ContentType="application\/vnd\.openxmlformats-officedocument\.drawingml\.chart\+xml"/
  );

  const restoredEls = importPptxBytesToDeck(bytes).slides[0].elements!;
  const restoredTable = restoredEls.find((el) => el.kind === 'table');
  const restoredChart = restoredEls.find((el) => el.kind === 'chart');

  assert.ok(restoredTable, 'Restored slide should contain kind: "table"');
  assert.deepEqual(restoredTable.tableData, {
    headers: ['Team', 'Owner'],
    rows: [
      ['Design', 'Maya'],
      ['Engineering', 'Devon'],
    ],
  });
  assert.deepEqual(restoredTable.tableColWidths, [0.4, 0.6]);
  assert.equal(restoredTable.tableBorderPreset, 'horizontal');
  assert.equal(restoredTable.tableStriped, true);
  assert.equal(restoredTable.tableCellStyles?.['h:0']?.bg, '#EEF2FF');
  assert.equal(restoredTable.tableCellStyles?.['0:1']?.align, 'right');

  assert.ok(restoredChart, 'Restored slide should contain kind: "chart"');
  assert.equal(restoredChart.chartData?.chartType, 'bar');
  assert.deepEqual(restoredChart.chartData?.seriesNames, ['Sales', 'Target']);
  assert.deepEqual(restoredChart.chartData?.seriesColors, ['#3B4BE0', '#EA5216']);
  assert.deepEqual(restoredChart.chartData?.rows, [
    { label: 'June', values: [123, 100] },
    { label: 'July', values: [165, 140] },
  ]);
});

test('PPTX round-trip supports line/donut charts and master slide elements', () => {
  const deck = createDefaultDeckState();
  deck.masterSlides = [
    {
      ...deck.slides[0],
      id: 'master_1',
      isMaster: true,
      backgroundColor: '#FAF5E8',
      elements: [
        element('text', { id: 'm_brand', text: 'Calque Brand Header', x: 60, y: 24, zIndex: 1 }),
      ],
    },
  ];
  deck.slides[0] = {
    ...deck.slides[0],
    masterSlideId: 'master_1',
    elements: [
      element('chart', {
        x: 80,
        y: 120,
        width: 500,
        height: 300,
        chartData: {
          chartType: 'donut',
          seriesNames: ['Share'],
          rows: [
            { label: 'Web', values: [62] },
            { label: 'Mobile', values: [38] },
          ],
        },
      }),
    ],
  };

  const bytes = exportDeckToPptxBytes('Mastered', deck);
  const restored = importPptxBytesToDeck(bytes).slides[0];
  assert.equal(restored.backgroundColor, '#FAF5E8');
  assert.ok(restored.elements!.some((e) => e.kind === 'text' && e.text === 'Calque Brand Header'));
  const chart = restored.elements!.find((e) => e.kind === 'chart');
  assert.equal(chart?.chartData?.chartType, 'donut');
  assert.deepEqual(chart?.chartData?.rows, [
    { label: 'Web', values: [62] },
    { label: 'Mobile', values: [38] },
  ]);
});

test('GIF exporter encodes valid GIF89a bytes and enforces safe frame limits', () => {
  const deck = createDefaultDeckState();
  deck.slides[0].transition = 'match-move';
  deck.slides[0].sceneDurationSec = 2;
  deck.slides[1].transition = 'match-move';
  deck.slides[1].sceneDurationSec = 2;

  const schedule = buildGifFrameSchedule(deck.slides.slice(0, 2), {
    fps: 12,
    maxFrames: 24,
    includeMotion: true,
  });
  assert.ok(schedule.length > 0 && schedule.length <= 24);
  assert.ok(schedule.some((f) => f.kind === 'transition'));

  const dims = computeGifOutputDimensions(1280, 720, { scale: 0.5, maxWidth: 640 });
  assert.equal(dims.outWidth, 640);
  assert.equal(dims.outHeight, 360);

  const w = 16;
  const h = 16;
  const makeFrame = (r: number, g: number, b: number) => {
    const rgba = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < rgba.length; i += 4) {
      rgba[i] = r;
      rgba[i + 1] = g;
      rgba[i + 2] = b;
      rgba[i + 3] = 255;
    }
    return { rgba, width: w, height: h, delayMs: 80 };
  };

  const gifBytes = encodeRgbaFramesToGifBytes([makeFrame(234, 82, 22), makeFrame(59, 75, 224)]);
  assert.equal(String.fromCharCode(...gifBytes.slice(0, 6)), 'GIF89a');

  const ac = new AbortController();
  ac.abort();
  assert.throws(() => encodeRgbaFramesToGifBytes([makeFrame(0, 0, 0)], { signal: ac.signal }), /aborted/i);
});
