import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withCriticMarkup } from '../../cli/src/word/word-critic.mjs';

const str = (c) => ({ t: 'Str', c });
const space = { t: 'Space' };
const span = (cls, inlines, attrs = []) => ({ t: 'Span', c: [['', [cls], attrs], inlines] });
const who = [['author', 'Ana'], ['date', '2026-12-08T00:00:00Z']];
/** The inline list as text, raw delimiters included. */
const text = (inlines) => inlines.map((i) => (i.t === 'Str' ? i.c : i.t === 'Space' ? ' ' : i.t === 'RawInline' ? i.c[1] : i.t === 'Strong' ? `**${text(i.c)}**` : `<${i.t}>`)).join('');
const run = (inlines) => {
  const report = { revisions: 0, comments: 0 };
  const out = /** @type {any[]} */ (withCriticMarkup([inlines], report))[0];
  return { out: text(out), report, raw: out.filter((i) => i.t === 'RawInline').map((i) => i.c[0]) };
};

test('insertions, deletions and replacements in either order become CriticMarkup, counted', () => {
  const { out, report, raw } = run([
    str('Un'), space, span('insertion', [str('ajout')], who), space,
    span('deletion', [str('retrait')], who), str(','), space,
    span('deletion', [str('avant')], who), span('insertion', [str('après')], who), str(','), space,
    span('insertion', [str('nouveau')], who), span('deletion', [str('ancien')], who),
  ]);
  assert.equal(out, 'Un {++ ajout ++} {-- retrait --}, {~~ avant ~> après ~~}, {~~ ancien ~> nouveau ~~}');
  assert.deepEqual(report, { revisions: 4, comments: 0 });
  assert.ok(raw.every((format) => format === 'gfm'), 'the delimiters are raw Markdown');
});

test('spaces at the ends of a revision move outside it; formatting inside is kept', () => {
  const { out } = run([str('a'), span('insertion', [space, { t: 'Strong', c: [str('b')] }, space], who), str('c')]);
  assert.equal(out, 'a {++ **b** ++} c');
});

test('a comment on a passage, a comment at a point, one ending elsewhere, and either id attribute', () => {
  const { out, report } = run([
    span('comment-start', [str('Pourquoi ?')], [['comment-id', '1'], ...who]), str('ce'), space, str('passage'), span('comment-end', [], [['comment-id', '1']]),
    space, span('comment-start', [str('Ici')], [['id', '2'], ...who]), span('comment-end', [], [['id', '2']]),
    space, span('comment-start', [str('Plus loin')], [['id', '3'], ...who]), str('suite'),
    span('comment-end', [], [['id', '9']]), span('paragraph-insertion', [], who),
  ]);
  assert.equal(out, '{== ce passage ==}{>> Pourquoi ? <<} {>> Ici <<} {>> Plus loin <<}suite');
  assert.equal(report.comments, 3);
});

test('a highlight becomes {== ==}; a revision inside a commented passage is kept', () => {
  assert.equal(run([span('mark', [str('jaune')])]).out, '{== jaune ==}');
  const { out, report } = run([
    span('comment-start', [str('ok')], [['id', '1']]), str('a'), space, span('insertion', [str('b')], who), span('comment-end', [], [['id', '1']]),
  ]);
  assert.equal(out, '{== a {++ b ++} ==}{>> ok <<}');
  assert.deepEqual(report, { revisions: 1, comments: 1 });
});
