import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateSync, strToU8, zipSync } from 'fflate';
import {
  decodeCompressedDrawioPayload,
  parseJamboardToElements,
  parseLucidBoardToElements,
  parseMiroBoardToElements,
} from './boardMigrationImporters';
import { importAnyDeveloperFile, parseDrawioXmlToElements } from './interoperabilityImporters';
import { importUniversalWorkspaceFile } from './workspaceHubEngine';

test('compressed draw.io <diagram> raw-deflate payload decodes and parses bound arrows', () => {
  const innerModel = `<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="2" value="Gateway" style="rounded=1;" vertex="1" parent="1"><mxGeometry x="20" y="30" width="140" height="60" as="geometry"/></mxCell><mxCell id="3" value="Database" style="shape=cylinder3;" vertex="1" parent="1"><mxGeometry x="260" y="30" width="120" height="80" as="geometry"/></mxCell><mxCell id="4" value="queries" style="edgeStyle=orthogonalEdgeStyle;" edge="1" parent="1" source="2" target="3"><mxGeometry relative="1" as="geometry"/></mxCell></root></mxGraphModel>`;
  const compressed = deflateSync(strToU8(encodeURIComponent(innerModel)));
  const b64 = Buffer.from(compressed).toString('base64');
  const wrapped = `<mxfile host="app.diagrams.net"><diagram id="page1" name="Page-1">${b64}</diagram></mxfile>`;

  const decoded = decodeCompressedDrawioPayload(wrapped);
  assert.ok(decoded.includes('<mxCell id="2"'));

  const res = parseDrawioXmlToElements(wrapped);
  assert.equal(res.format, 'drawio');
  assert.equal(res.shapeCount, 2);
  assert.equal(res.arrowCount, 1);
  assert.equal(res.elements.find((e) => e.id === 'drawio_2')?.text, 'Gateway');
  assert.equal(res.elements.find((e) => e.id === 'drawio_3')?.shapeVariant, 'cylinder');
  assert.equal(res.elements.find((e) => e.type === 'arrow')?.text, 'queries');
});

test('Miro .rtb ZIP and CSV sticky imports produce stickies and bound connectors', () => {
  const miroJson = {
    title: 'Q4 Design Sprint',
    items: [
      { id: 'm1', type: 'sticky_note', position: { x: 100, y: 100 }, geometry: { width: 180, height: 150 }, data: { content: '<p>Audit onboarding</p>' }, style: { fillColor: 'light_yellow' } },
      { id: 'm2', type: 'shape', position: { x: 400, y: 100 }, geometry: { width: 180, height: 90 }, data: { content: 'API v2', shape: 'round_rectangle' }, style: { fillColor: '#BFDBFE' } },
      { id: 'c1', type: 'connector', startItem: { id: 'm1' }, endItem: { id: 'm2' }, captions: [{ content: 'triggers' }] },
    ],
  };
  const archive = zipSync({
    'board.json': strToU8(JSON.stringify(miroJson)),
  });

  const zipRes = parseMiroBoardToElements(archive);
  assert.equal(zipRes.format, 'miro');
  assert.equal(zipRes.title, 'Q4 Design Sprint');
  assert.equal(zipRes.shapeCount, 2);
  assert.equal(zipRes.arrowCount, 1);
  assert.equal(zipRes.elements.find((e) => e.type === 'sticky')?.text, 'Audit onboarding');

  const csvRes = importAnyDeveloperFile(
    'miro-notes.csv',
    'Content,Color\n"Faster checkout",yellow\n"Dark mode tokens",green'
  );
  assert.equal(csvRes.format, 'miro');
  assert.equal(csvRes.shapeCount, 2);
});

test('Lucid .lucid ZIP and Lucidchart CSV exports import shapes and edges', () => {
  const lucidDoc = {
    title: 'Checkout Flows',
    pages: [
      {
        shapes: [
          { id: 'l1', type: 'process', boundingBox: { x: 40, y: 40, w: 180, h: 80 }, textAreas: [{ text: 'Cart' }] },
          { id: 'l2', type: 'decision', boundingBox: { x: 320, y: 40, w: 150, h: 90 }, text: 'Paid?' },
        ],
        lines: [{ id: 'e1', endpoint1: { shapeId: 'l1' }, endpoint2: { shapeId: 'l2' }, text: 'submit' }],
      },
    ],
  };
  const lucidZip = zipSync({
    'document.json': strToU8(JSON.stringify(lucidDoc)),
  });

  const imported = importUniversalWorkspaceFile(lucidZip, 'checkout.lucid', 'folder_default');
  assert.ok(imported);
  assert.equal(imported.formatLabel, 'Lucidchart / Lucidspark');
  assert.equal(imported.scene.elements.length, 3);
  assert.equal(imported.scene.elements.find((e) => e.type === 'diamond')?.text, 'Paid?');

  const csvLucid = parseLucidBoardToElements(
    'Id,Name,Shape Library,Text Area 1,Line Source,Line Destination\n1,Process,Flowchart,Step A,,\n2,Terminator,Flowchart,Done,,\n3,Line,Flowchart,next,1,2'
  );
  assert.equal(csvLucid.shapeCount, 2);
  assert.equal(csvLucid.arrowCount, 1);
});

test('Google Jamboard .jam ZIP / Takeout JSON converts frames and stickies', () => {
  const jamJson = {
    title: 'Design Crit Notes',
    frames: [
      {
        title: 'Critique Round 1',
        sticky_notes: [
          { text: 'Simplify top bar', color: 'pink', x: 0.1, y: 0.2 },
          { text: 'Add keyboard hints', color: 'blue', x: 0.4, y: 0.2 },
        ],
      },
    ],
  };
  const jamZip = zipSync({ 'jam.json': strToU8(JSON.stringify(jamJson)) });
  const res = parseJamboardToElements(jamZip);
  assert.equal(res.format, 'jamboard');
  assert.equal(res.elements.filter((e) => e.type === 'frame').length, 1);
  assert.equal(res.elements.filter((e) => e.type === 'sticky').length, 2);
});
