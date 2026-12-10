import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bodySections, headingStyleIds, readInSections } from '../../cli/src/word/word-read-cache.mjs';

const STYLES =
  '<w:styles><w:style w:type="paragraph" w:styleId="Titre1"><w:name w:val="heading 1"/></w:style>' +
  '<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="Heading 2"/></w:style>' +
  '<w:style w:type="paragraph" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>';

/** @param {string} style @param {string} text */
const p = (style, text) => `<w:p><w:pPr><w:pStyle w:val="${style}"/></w:pPr><w:r><w:t>${text}</w:t></w:r></w:p>`;
const plain = (/** @type {string} */ text) => `<w:p><w:r><w:t>${text}</w:t></w:r></w:p>`;

test('heading styles are found by their name, whatever their id', () => {
  assert.deepEqual([...headingStyleIds(STYLES)].sort(), ['Heading2', 'Titre1']);
});

test('the body is cut before each top-level heading, never inside a table', () => {
  const headings = headingStyleIds(STYLES);
  const table = `<w:tbl><w:tr><w:tc>${p('Titre1', 'in a cell')}</w:tc></w:tr></w:tbl>`;
  const body = plain('intro') + p('Titre1', 'One') + plain('a') + table + p('Heading2', 'Two') + '<w:sectPr/>';
  const sections = bodySections(body, headings);
  assert.equal(sections.join(''), body);
  assert.deepEqual(sections, [plain('intro'), p('Titre1', 'One') + plain('a') + table, p('Heading2', 'Two') + '<w:sectPr/>']);
  assert.deepEqual(bodySections(p('Titre1', 'first'), headings), [p('Titre1', 'first')]);
});

/** A fake reading: one Para per paragraph, its text as a Str; counts the runs. */
function fakeRead() {
  const runs = { count: 0 };
  /** @param {Array<{ name: string, data: string | Uint8Array }>} parts */
  const read = (parts) => {
    runs.count++;
    const xml = String(parts.find((x) => x.name === 'word/document.xml')?.data);
    const blocks = [...xml.matchAll(/<w:t>([^<]*)<\/w:t>/g)].map((m) => ({ t: 'Para', c: [{ t: 'Str', c: m[1] }] }));
    const meta = xml.includes('TITLE') ? { title: { t: 'MetaString', c: 'T' } } : {};
    return JSON.stringify({ 'pandoc-api-version': [1, 23], meta, blocks });
  };
  return { read, runs };
}

/** @param {string} body */
const partsOf = (body, styles = STYLES) => [
  { name: 'word/document.xml', contentType: 'x', data: `<w:document><w:body>${body}</w:body></w:document>` },
  { name: 'word/styles.xml', contentType: 'x', data: styles },
];

test('sections read once are taken from the cache; the result is the reading of the whole', () => {
  const { read, runs } = fakeRead();
  const cache = {};
  const body = plain('TITLE') + p('Titre1', 'One') + plain('a') + p('Titre1', 'Two') + plain('b');
  const whole = read(partsOf(body));
  runs.count = 0;
  assert.equal(readInSections(read, partsOf(body), cache), whole);
  assert.equal(runs.count, 3);
  assert.deepEqual(cache.last, { sections: 3, read: 3 });

  const edited = body.replace('<w:t>b</w:t>', '<w:t>bb</w:t>');
  assert.equal(readInSections(read, partsOf(edited), cache), read(partsOf(edited)));
  assert.deepEqual(cache.last, { sections: 3, read: 1 }, 'only the section typed in is read again');
});

test('a change outside the body starts again from nothing', () => {
  const { read } = fakeRead();
  const cache = {};
  const body = p('Titre1', 'One') + plain('a') + p('Titre1', 'Two');
  readInSections(read, partsOf(body), cache);
  readInSections(read, partsOf(body, STYLES.replace('Normal"/>', 'Normal"/><w:basedOn w:val="x"/>')), cache);
  assert.deepEqual(cache.last, { sections: 2, read: 2 });
});

test('a section that could not be read fails the whole reading', () => {
  const cache = {};
  assert.equal(readInSections(() => '', partsOf(plain('a') + p('Titre1', 'b')), cache), '');
});
