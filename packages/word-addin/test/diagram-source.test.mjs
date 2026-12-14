import { test } from 'node:test';
import assert from 'node:assert/strict';
import { XMLParser, XMLValidator } from 'fast-xml-parser';
import { drawingState, holdsDrawing, holdsText, idOf, newSourceId, paragraphLook, readSourcePart, sourcePart, tagOf, withFreshDrawingIds, withParagraphLook, withRoomAfterDiagram, withSourceControls } from '../src/diagram-source.mjs';
import { diagramFence, diagramSource } from '../../web/src/diagram-blocks.mjs';
import { sourceMark } from '../../web/src/engine.mjs';

const ID = '0123456789abcdef';
const flat = (body) => `<pkg:package><pkg:part pkg:name="/word/document.xml"><pkg:xmlData><w:document><w:body>${body}<w:sectPr/></w:body></w:document></pkg:xmlData></pkg:part></pkg:package>`;
const BOX = '<mc:AlternateContent><mc:Choice><w:drawing><wps:txbx><w:txbxContent><w:p><w:r><w:t>Box</w:t></w:r></w:p></w:txbxContent></wps:txbx></w:drawing></mc:Choice><mc:Fallback><w:pict><w:t>Box</w:t></w:pict></mc:Fallback></mc:AlternateContent>';

test('an id of its own each time, and only our tags read', () => {
  const id = newSourceId();
  assert.equal(idOf(tagOf(id)), id);
  assert.notEqual(newSourceId(), id);
  for (const tag of [undefined, '', 'md2nativedocx:', 'md2nativedocx:XYZ', `other:${id}`, `md2nativedocx:${id}"/>`]) assert.equal(idOf(tag), null, String(tag));
});

test('a source goes into its part and comes back whole, whatever it holds', () => {
  for (const source of ['flowchart TD\n  A["a & b < c > d"] -->|\'x\'| B', '  indented\n\n', ']]><evil/>&amp;&#65;', '@startuml\nA -> B : é 图 🙂\n@enduml']) {
    const xml = sourcePart(ID, source);
    assert.equal(XMLValidator.validate(xml), true, xml);
    assert.deepEqual(readSourcePart(xml), { id: ID, source });
    assert.deepEqual(readSourcePart(`﻿<?xml version="1.0" encoding="UTF-8"?>\r\n${xml}`), { id: ID, source });
  }
  assert.equal(readSourcePart(sourcePart(ID, 'a\u0000b\u0008\uD800c\r\nd'))?.source, 'abc\nd', 'what XML refuses is left out');
});

test('a part that is not ours, or not as we write it, is not read', () => {
  const good = sourcePart(ID, 'x');
  for (const xml of ['', '<other/>', `<!DOCTYPE diagram [<!ENTITY e "x">]>${good}`, good.replace(ID, 'nope'), good.replace('>x<', '><b>x</b><'), good.replace('>x<', `>${'x'.repeat(200_001)}<`)]) {
    assert.equal(readSourcePart(xml), null, xml.slice(0, 60));
  }
});

test('each marked drawing goes into a hidden control of its own, text boxes inside it untouched', () => {
  const drawing = `<w:p xmlns:w="x"><w:r>${BOX}</w:r></w:p>`;
  const xml = `<w:body><w:p/><w:p><w:r><w:t>t</w:t></w:r></w:p>${drawing}${sourceMark(0)}<w:p>m</w:p><w:tbl><w:tc>${drawing}${sourceMark(1)}</w:tc></w:tbl></w:body>`;
  const out = withSourceControls(xml, [ID, 'fedcba9876543210']);
  assert.doesNotMatch(out, /md2n-source/);
  assert.equal(out.match(/<w:sdt /g)?.length, 2);
  assert.equal(out.match(/<w15:appearance w15:val="hidden"\/>/g)?.length, 2);
  assert.ok(out.includes(`<w:sdtContent>${drawing}</w:sdtContent></w:sdt><w:p>m</w:p>`));
  assert.ok(out.includes(`<w:tag w:val="md2nativedocx:fedcba9876543210"/>`));
  assert.ok(new XMLParser().parse(out, true));
});

test('a mark with no id, or written by the Markdown itself, is only removed', () => {
  assert.equal(withSourceControls(`<w:p></w:p>${sourceMark(3)}`, [ID]), '<w:p></w:p>');
  assert.equal(withSourceControls(`${sourceMark(0)}<w:p></w:p>`, [ID]), '<w:p></w:p>');
});

test('a diagram alone in its paragraph is told from a picture and from a paragraph with text', () => {
  assert.equal(holdsDrawing(flat(`<w:p><w:r>${BOX}</w:r></w:p>`)), true);
  assert.equal(holdsText(flat(`<w:p><w:r>${BOX}</w:r></w:p>`)), false, 'the text of its boxes is its own');
  assert.equal(holdsText(flat(`<w:p><w:r>${BOX}</w:r><w:r><w:t xml:space="preserve"> see</w:t></w:r></w:p>`)), true);
  assert.equal(holdsDrawing(flat('<w:p><w:r><w:drawing><pic:pic/></w:drawing></w:r></w:p>')), false);
  assert.equal(holdsDrawing(flat('<w:p><w:r><w:t>text</w:t></w:r></w:p>')), false);
});

test('the state of a drawing ignores what Word draws at random, not a change', () => {
  const at = (para, text) => flat(`<w:p w14:paraId="${para}" w:rsidR="${para}"><w:r><w:t>${text}</w:t></w:r></w:p>`);
  assert.equal(drawingState(at('1', 'a')), drawingState(at('2', 'a')));
  assert.notEqual(drawingState(at('1', 'a')), drawingState(at('1', 'b')));
});

test("the paragraph's direct formatting passes to the next drawing, in the schema's order", () => {
  const look = paragraphLook(flat(`<w:p w:rsidR="1"><w:pPr><w:pStyle w:val="X"/><w:keepNext/><w:spacing w:after="80"/><w:jc w:val="center"/><w:rPr><w:b/></w:rPr></w:pPr><w:r>${BOX}</w:r></w:p>`));
  assert.equal(look, '<w:keepNext/><w:spacing w:after="80"/><w:jc w:val="center"/>');
  assert.equal(withParagraphLook('<w:body><w:p xmlns:w="x"><w:r/></w:p></w:body>', look), `<w:body><w:p xmlns:w="x"><w:pPr>${look}</w:pPr><w:r/></w:p></w:body>`);
  assert.equal(paragraphLook(flat(`<w:p><w:r>${BOX}</w:r></w:p>`)), '');
});

test('a source becomes a block the converter reads back as that source', () => {
  for (const source of ['flowchart TD\n A-->B', 'flowchart TD\n A["```"]-->B', '@startuml\nA->B\n@enduml']) {
    const [, fence, language, text] = /** @type {RegExpExecArray} */ (/^(`+)(\w+)\n([\s\S]*)\n\1\n$/.exec(diagramFence(source)));
    assert.ok(!source.includes(fence));
    assert.equal(diagramSource(language, text), source);
  }
});

test('an empty paragraph after a diagram that ends the content, and after nothing else', () => {
  const body = (end) => `<w:document><w:body><w:p><w:r><w:t>t</w:t></w:r></w:p>${end}<w:sectPr><w:pgSz/></w:sectPr></w:body></w:document>`;
  const shapes = `<w:p><w:r>${BOX}</w:r></w:p>`;
  const smartArt = '<w:p><w:r><w:drawing><dgm:relIds/></w:drawing></w:r></w:p>';
  for (const end of [shapes, smartArt]) {
    assert.equal(withRoomAfterDiagram(body(end)), body(`${end}<w:p/>`));
    const controlled = withSourceControls(body(`${end}${sourceMark(0)}`), [ID]);
    assert.ok(withRoomAfterDiagram(controlled).includes('</w:sdt><w:p/><w:sectPr>'));
  }
  for (const end of ['', `${shapes}<w:p><w:r><w:t>caption</w:t></w:r></w:p>`, '<w:p><w:r><w:drawing><pic:pic/></w:drawing></w:r></w:p>', `<w:tbl><w:tc>${shapes}</w:tc></w:tbl>`]) {
    assert.equal(withRoomAfterDiagram(body(end)), body(end), end);
  }
});

test('drawing ids move together with the connectors that name them, and nothing else does', () => {
  const xml =
    '<wp:docPr id="1" name="Diagram 1"/><wps:cNvPr id="2" name="A"/><wps:cNvPr id="3" name="B"/><a:stCxn id="2" idx="1"/>' +
    '<a:endCxn id="3" idx="3"/><wp:docPr descr="id=&quot;4&quot;" id="4" name="Picture"/><w:bookmarkStart w:id="2" w:name="b"/>';
  assert.equal(
    withFreshDrawingIds(xml, 1000),
    '<wp:docPr id="1001" name="Diagram 1"/><wps:cNvPr id="1002" name="A"/><wps:cNvPr id="1003" name="B"/><a:stCxn id="1002" idx="1"/>' +
      '<a:endCxn id="1003" idx="3"/><wp:docPr descr="id=&quot;4&quot;" id="1004" name="Picture"/><w:bookmarkStart w:id="2" w:name="b"/>',
  );
  const id = Number(/id="(\d+)"/.exec(withFreshDrawingIds('<wp:docPr id="1" name="x"/>'))?.[1]);
  assert.ok(id > 2 ** 24 && id < 2 ** 31);
});
