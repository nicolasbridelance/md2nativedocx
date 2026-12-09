import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withCrossReferences } from '../../cli/src/word/word-crossrefs.mjs';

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
