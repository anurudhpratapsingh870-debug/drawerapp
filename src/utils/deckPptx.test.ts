import test from 'node:test';
import assert from 'node:assert/strict';
import { strToU8, zipSync } from 'fflate';
import { importPptxBytesToDeck } from './deckEngine';
import { updateElementOnSlide } from './deckCanvas';

test('PowerPoint follows relationship order and imports editable layers in drawing order', () => {
  const props = '<p:spPr><a:xfrm rot="5400000"><a:off x="1219200" y="685800"/><a:ext cx="6096000" cy="3429000"/></a:xfrm><a:prstGeom prst="ellipse"/><a:solidFill><a:srgbClr val="aa3322"/></a:solidFill></p:spPr>';
  const bytes = zipSync({
    'ppt/presentation.xml': strToU8('<p:presentation><p:sldIdLst><p:sldId id="101" r:id="b"/><p:sldId id="102" r:id="a"/></p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/></p:presentation>'),
    'ppt/_rels/presentation.xml.rels': strToU8('<Relationships><Relationship Id="a" Target="slides/slide1.xml"/><Relationship Id="b" Target="slides/slide2.xml"/></Relationships>'),
    'ppt/slides/slide1.xml': strToU8('<p:sld/>'),
    'ppt/slides/slide2.xml': strToU8(`<p:sld><p:cSld><p:spTree><p:sp>${props}<p:txBody><a:p><a:r><a:rPr b="1" sz="2400"/><a:t>A &amp; </a:t></a:r><a:r><a:t>B</a:t></a:r></a:p></p:txBody></p:sp><p:pic><a:blip r:embed="logo"/>${props}</p:pic></p:spTree></p:cSld></p:sld>`),
    'ppt/slides/_rels/slide2.xml.rels': strToU8('<Relationships><Relationship Id="logo" Target="../media/logo.png"/></Relationships>'),
    'ppt/media/logo.png': new Uint8Array([137,80,78,71]),
  });
  const [first, second] = importPptxBytesToDeck(bytes).slides;
  const [shape, text, image] = first.elements!;
  assert.deepEqual(first.elements!.map(e => e.kind), ['shape', 'text', 'image']);
  assert.deepEqual([shape.x, shape.y, shape.width, shape.height, shape.rotation ?? 0].map(Math.round), [128,72,640,360,90]);
  assert.deepEqual([shape.shapeType, shape.fill], ['circle', '#aa3322']);
  assert.deepEqual([text.text, text.fontWeight, text.fontSize], ['A & B',700,32]);
  assert.equal(image.src, 'data:image/png;base64,iVBORw==');
  const edited = updateElementOnSlide(first, text.id, { text: 'Revised' });
  assert.equal(edited.elements![1].text, 'Revised');
  assert.equal(edited.elements![0].fill, shape.fill);
  assert.equal(second.elements, undefined);
});

test('portrait PowerPoint retains layout placeholders and grouped coordinates', () => {
  const child = '<p:sp><p:spPr><a:xfrm><a:off x="95250" y="190500"/><a:ext cx="952500" cy="476250"/></a:xfrm></p:spPr><p:txBody><a:p><a:r><a:t>Group</a:t></a:r></a:p></p:txBody></p:sp>';
  const bytes = zipSync({
    'ppt/presentation.xml': strToU8('<p:presentation><p:sldSz cx="10287000" cy="18288000"/></p:presentation>'),
    'ppt/slides/_rels/slide1.xml.rels': strToU8('<Relationships><Relationship Id="layout" Target="../slideLayouts/slideLayout1.xml"/></Relationships>'),
    'ppt/slideLayouts/slideLayout1.xml': strToU8('<p:sldLayout><p:sp><p:ph idx="5"/><p:spPr><a:xfrm><a:off x="95250" y="190500"/><a:ext cx="952500" cy="476250"/></a:xfrm></p:spPr></p:sp></p:sldLayout>'),
    'ppt/slides/slide1.xml': strToU8(`<p:sld><p:cSld><p:spTree>
      <p:sp><p:ph idx="5"/><p:txBody><a:p><a:r><a:t>Title</a:t></a:r></a:p></p:txBody></p:sp>
      <p:grpSp><p:grpSpPr><a:xfrm rot="5400000">
        <a:off x="952500" y="1905000"/><a:ext cx="1905000" cy="952500"/>
        <a:chOff x="95250" y="190500"/><a:chExt cx="952500" cy="476250"/>
      </a:xfrm></p:grpSpPr>${child}${child}</p:grpSp>
    </p:spTree></p:cSld></p:sld>`),
  });
  const deck = importPptxBytesToDeck(bytes);
  assert.deepEqual([deck.canvasWidth, deck.canvasHeight], [1080, 1920]);
  const [title, first, second] = deck.slides[0].elements!;
  assert.deepEqual([title.x, title.y, title.width, title.height], [10, 20, 100, 50]);
  assert.deepEqual([first.x, first.y, first.width, first.height, first.rotation], [100, 200, 200, 100, 90]);
  assert.ok(first.groupId && first.groupId === second.groupId);
});
