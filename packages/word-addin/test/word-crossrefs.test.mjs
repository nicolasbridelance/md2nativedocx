import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keptLabels, tableCaptionNumbers, withCaptionLinks, withCrossReferences, withoutCaptionLinks } from '../../cli/src/word/word-crossrefs.mjs';

const str = (c) => ({ t: 'Str', c });
const sp = { t: 'Space' };
const anchor = (id) => ({ t: 'Span', c: [[id, ['anchor'], []], []] });
const link = (text, target) => ({ t: 'Link', c: [['', [], []], text, [target, '']] });
const caption = (n, word, number, ...text) => [anchor(`_Ref_md2n_${n}`), str(word), sp, anchor(`_Ref_md2n_${n}_n`), str(`${number} :`), sp, ...text];
const json = (x) => JSON.stringify(x);

function setup() {
  const diagram = { t: 'CodeBlock', c: [['', ['mermaid'], []], 'flowchart LR\n  A --> B'] };
  const table = {
    t: 'Table',
    c: [['', [], []], [null, [{ t: 'Para', c: caption(2, 'Tableau', 1, str('Durées'), sp, str('par'), sp, str('étape')) }]], [], [['', [], []], []], [], [['', [], []], []]],
  };
  const ast = {
    blocks: [
      { t: 'Para', c: [str('Voir'), sp, link([str('figure'), sp, str('1')], '#_Ref_md2n_1'), sp, link([str('Tableau'), sp, str('1')], '#_Ref_md2n_2'), sp, link([str('1')], '#_Ref_md2n_1_n'), sp, link([str('figure 9')], '#_Ref_md2n_9')] },
      diagram,
      { t: 'Para', c: caption(1, 'Figure', 1, str('Le'), sp, str('flux'), sp, str('de'), sp, { t: 'Strong', c: [str('validation')] }, str(','), sp, link([str('tableau'), sp, str('1')], '#_Ref_md2n_2')) },
      table,
      { t: 'Para', c: caption(9, 'Figure', 2, str('Une'), sp, str('image')) },
    ],
  };
  return { ast, diagram, created: new Set([diagram]) };
}

test('references become crossrefs.lua syntax: label, capital at a sentence start, the number alone; a homeless one its text', () => {
  const { ast, created } = setup();
  const out = /** @type {any} */ (withCrossReferences(ast, created, (captions) => captions.map(() => 'X')));
  const raws = out.blocks[0].c.filter((i) => i.t === 'RawInline').map((i) => i.c[1]);
  assert.deepEqual(raws, ['@fig:flux-validation-tableau', '@Tbl:durees-etape', '[-@fig:flux-validation-tableau]']);
  assert.match(json(out.blocks[0]), /"figure 9"/);
  assert.doesNotMatch(json(out), /_Ref_md2n/, 'no bookmark or link to one is left');
});

test('a diagram caption goes into its block, rendered with its own references rewritten; a table caption under the table', () => {
  const { ast, diagram, created } = setup();
  /** @type {any[]} */
  let given = [];
  const out = /** @type {any} */ (withCrossReferences(ast, created, (captions) => ((given = captions), ['Le flux de **validation**, @tbl:durees-etape'])));
  assert.equal(given.length, 1);
  assert.match(json(given[0]), /"@tbl:durees-etape"/);
  assert.doesNotMatch(json(given[0]), /Figure|_Ref/);
  assert.deepEqual(diagram.c[0], ['fig:flux-validation-tableau', ['mermaid'], [['caption', 'Le flux de **validation**, @tbl:durees-etape']]]);
  const kinds = out.blocks.map((b) => b.t);
  assert.deepEqual(kinds, ['Para', 'CodeBlock', 'Table', 'Para', 'Para'], 'the diagram caption paragraph is gone, one is added after the table');
  assert.deepEqual(out.blocks[2].c[1], [null, []]);
  assert.match(json(out.blocks[3]), /": ".*"Durées".*" \{#tbl:durees-etape\}"/);
  assert.match(json(out.blocks[4]), /"Figure".*"2 :".*"image"/, 'an image caption keeps its text, its bookmark dropped');
});

test('labels: no meaningful word gives the number, a second identical caption a suffix', () => {
  const a = { t: 'CodeBlock', c: [['', ['mermaid'], []], 'x'] };
  const b = { t: 'CodeBlock', c: [['', ['mermaid'], []], 'y'] };
  const ast = { blocks: [a, { t: 'Para', c: caption(1, 'Figure', 1, str('流程')) }, b, { t: 'Para', c: caption(2, 'Figure', 2, str('流程')) }] };
  withCrossReferences(ast, new Set([a, b]), (c) => c.map(() => ''));
  assert.equal(a.c[0][0], 'fig:1');
  assert.equal(b.c[0][0], 'fig:2');
  const c = { t: 'CodeBlock', c: [['', ['mermaid'], []], 'x'] };
  const d = { t: 'CodeBlock', c: [['', ['mermaid'], []], 'y'] };
  withCrossReferences({ blocks: [c, { t: 'Para', c: caption(1, 'Figure', 1, str('Flux')) }, d, { t: 'Para', c: caption(2, 'Figure', 2, str('Flux')) }] }, new Set([c, d]), (x) => x.map(() => ''));
  assert.deepEqual([c.c[0][0], d.c[0][0]], ['fig:flux', 'fig:flux-2']);
});

/** A caption's paragraph with its label kept, in parts of 11 bytes. */
const labelled = (/** @type {number} */ n, /** @type {string | Buffer} */ label, name = n) => {
  const hex = Buffer.from(label).toString('hex').match(/.{1,22}/g) ?? [];
  return `<w:p>${hex.map((h, i) => `<w:bookmarkStart w:id="${i}" w:name="_md2nName_${name}_${i}_${h}"/>`).join('')}<w:bookmarkStart w:id="99" w:name="_Ref_md2n_${n}"/></w:p>`;
};

test('keptLabels: the labels as written, long and accented ones included', () => {
  const xml = labelled(1, 'fig:p1') + labelled(2, 'tbl-données_de.la-mesure:2026') + labelled(3, 'fig:流程');
  assert.deepEqual([...keptLabels(xml)], [['1', 'fig:p1'], ['2', 'tbl-données_de.la-mesure:2026'], ['3', 'fig:流程']]);
});

test('withCaptionLinks: the bookmarks of the labels go, both ends, and no other', () => {
  const start = (/** @type {number} */ id, /** @type {string} */ name) => `<w:bookmarkStart w:id="${id}" w:name="${name}"/>`;
  const end = (/** @type {number} */ id) => `<w:bookmarkEnd w:id="${id}"/>`;
  const xml = withCaptionLinks(bodyOf(`<w:p>${start(1, '_md2nName_1_0_6669673a61')}${start(2, '_Ref_md2n_1')}${end(1)}${end(2)}</w:p>`));
  assert.ok(xml.includes(`<w:p>${start(2, '_Ref_md2n_1')}${end(2)}</w:p>`), xml);
  assert.doesNotMatch(xml, /_md2nName/);
});

test('keptLabels: a name that could not be a label, or not whole, is left', () => {
  for (const label of ['fig:a} <img src=x>', 'fig:a"b', 'fig:a b', 'fig:a\nb', 'fig:', 'fig:a--b', 'fig:a.', 'sec:a', '\ufefffig:a', Buffer.from([0x66, 0x69, 0x67, 0x3a, 0xff])]) {
    assert.equal(keptLabels(labelled(1, label)).size, 0, String(label));
  }
  assert.equal(keptLabels(labelled(1, 'fig:a', 2)).size, 0, 'the label of another caption');
  assert.equal(keptLabels(labelled(1, 'fig:a-long-label-indeed').replace('_1_1_', '_1_2_')).size, 0, 'a part missing');
  assert.deepEqual([...keptLabels(labelled(1, 'fig:a') + labelled(2, 'fig-a'))], [['1', 'fig:a']], 'one label, one caption');
});

test('a kept label is used as it is, and one made from the words of a caption is never the same', () => {
  const [a, b, c] = ['x', 'y', 'z'].map((source) => ({ t: 'CodeBlock', c: [['', ['mermaid'], []], source] }));
  const ast = { blocks: [a, { t: 'Para', c: caption(1, 'Figure', 1, str('Flux')) }, b, { t: 'Para', c: caption(2, 'Figure', 2, str('Autre')) }, c, { t: 'Para', c: caption(3, 'Figure', 3, str('Autre')) }] };
  withCrossReferences(ast, new Set([a, b, c]), (x) => x.map(() => ''), false, new Set(), new Map([['2', 'fig-flux'], ['3', 'tbl:data']]));
  assert.deepEqual([a, b, c].map((block) => block.c[0][0]), ['fig:flux-2', 'fig-flux', 'fig:autre'], 'a label of the other kind is not used');
});

const run = (/** @type {string} */ inner) => `<w:r w:rsidR="00A1"><w:rPr><w:b/></w:rPr>${inner}</w:r>`;
const ref = (/** @type {string} */ instr, /** @type {string} */ result) =>
  run('<w:fldChar w:fldCharType="begin"/>') + run(`<w:instrText xml:space="preserve">${instr}</w:instrText>`) + run('<w:fldChar w:fldCharType="separate"/>') +
  '<w:proofErr w:type="spellStart"/>' + result + run('<w:fldChar w:fldCharType="end"/>');
const bodyOf = (/** @type {string} */ inner) => `<w:document><w:body>${inner}</w:body></w:document>`;

test('withCaptionLinks: every caption is linked to, and references become links', () => {
  const text = run('<w:t>figure 1</w:t>');
  const start = '<w:bookmarkStart w:id="9" w:name="_Ref_md2n_1"/><w:bookmarkStart w:id="8" w:name="_Ref_md2n_1_n"/>';
  const xml = withCaptionLinks(bodyOf(`<w:p>${start}</w:p><w:p>${ref(' REF _Ref_md2n_1 \\* Lower \\h ', text)}</w:p>`));
  assert.ok(xml.includes(`<w:p><w:hyperlink w:anchor="_Ref_md2n_1"><w:proofErr w:type="spellStart"/>${text}</w:hyperlink></w:p>`), xml);
  assert.match(xml, /<w:p><w:hyperlink w:anchor="_Ref_md2n_1"><w:r><w:t>md2n-keep-caption<\/w:t><\/w:r><\/w:hyperlink><\/w:p><\/w:body>/);
  assert.equal(xml.match(/md2n-keep-caption/g)?.length, 1, 'the number\u2019s own bookmark needs none');
});

test('withCaptionLinks: other fields, and a reference with a revision inside, stay as they are', () => {
  for (const inner of [
    ref(' REF _Ref123 \\h ', run('<w:t>1</w:t>')),
    ref(' PAGEREF _Ref_md2n_1 \\h ', run('<w:t>1</w:t>')),
    ref(' REF _Ref_md2n_1 \\h ', `<w:ins w:id="1">${run('<w:t>1</w:t>')}</w:ins>`),
    run('<w:fldChar w:fldCharType="begin"/>') + run('<w:instrText> REF _Ref_md2n_1 </w:instrText>'),
  ]) {
    const xml = bodyOf(`<w:p>${inner}</w:p>`);
    assert.equal(withCaptionLinks(xml), xml);
  }
});

test('withoutCaptionLinks: only the added paragraph goes', () => {
  const kept = [link([str('md2n-keep-caption')], '#_Ref_md2n_1')];
  const own = { t: 'Para', c: [str('md2n-keep-caption')] };
  const doc = JSON.parse(withoutCaptionLinks(JSON.stringify({ blocks: [own, { t: 'Para', c: [] }, { t: 'Para', c: kept }] })));
  assert.deepEqual(doc.blocks, [own, { t: 'Para', c: [] }]);
});

test('tableCaptionNumbers: the captions of style Table Caption only', () => {
  const p = (/** @type {string} */ style, /** @type {number} */ n) => `<w:p><w:pPr><w:pStyle w:val="${style}"/></w:pPr><w:bookmarkStart w:id="1" w:name="_Ref_md2n_${n}"/></w:p>`;
  assert.deepEqual([...tableCaptionNumbers(p('ImageCaption', 1) + p('TableCaption', 2) + p('TableCaption', 3))], ['2', '3']);
});
