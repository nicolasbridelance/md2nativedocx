import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layoutSlides } from '../src/deck/slideLayout.mjs';
import { ZONES } from '../src/deck/geometry.mjs';
import { plainText } from '../src/deck/textMeasure.mjs';

const str = (text) => text.split(' ').flatMap((w, i) => (i ? [{ t: 'Space' }, { t: 'Str', c: w }] : [{ t: 'Str', c: w }]));
const p = (text) => ({ t: 'Para', c: str(text) });
const h = (level, text) => ({ t: 'Header', c: [level, ['id-' + text, [], []], str(text)] });
const ul = (...items) => ({ t: 'BulletList', c: items.map((i) => [{ t: 'Plain', c: str(i) }]) });
const ol = (start, ...items) => ({ t: 'OrderedList', c: [[start, { t: 'Decimal' }, { t: 'Period' }], items.map((i) => [{ t: 'Plain', c: str(i) }])] });
const diagram = (ratio) => ({ t: 'CodeBlock', c: [['', ['mermaid'], []], String(ratio)] });
const cell = (text) => [['', [], []], { t: 'AlignDefault' }, 1, 1, [{ t: 'Plain', c: str(text) }]];
const table = (rows) => ({
  t: 'Table',
  c: [['', [], []], [null, []], [[{ t: 'AlignDefault' }, { t: 'ColWidthDefault' }], [{ t: 'AlignDefault' }, { t: 'ColWidthDefault' }]], [['', [], []], [[['', [], []], [cell('N'), cell('Nom')]]]], [[['', [], []], 0, [], rows.map((r) => [['', [], []], r.map(cell)])]], [['', [], []], []]],
});
const image = (src) => ({ t: 'Image', c: [['', [], []], str('alt'), [src, '']] });

/** Lays blocks out; a fake diagram's source is its ratio, or `ratio/textPt` (its text on a whole slide). */
function lay(blocks, options = {}) {
  const warnings = [];
  const ast = layoutSlides({ 'pandoc-api-version': [1, 23], meta: options.meta ?? {}, blocks }, {
    diagram: (source) => {
      if (source === 'bad') return null;
      const [ratio, textPt = 14] = source.split('/').map(Number);
      const width = (zone) => Math.min(zone.cx, zone.cy * ratio);
      return { at: (zone) => ({ src: `d-${zone.cx}.png`, ratio, textPt: (textPt * width(zone)) / width(ZONES.body) }) };
    },
    picture: (src) => (src.startsWith('http') ? null : { at: () => ({ src, ratio: 1, textPt: Infinity }) }),
    warn: (m) => warnings.push(m),
    ...options,
  });
  const slides = [];
  for (const b of ast.blocks) {
    if (b.t === 'Header') slides.push({ level: b.c[0], title: plainText(b.c[2]), blocks: [] });
    else if (b.t === 'HorizontalRule') slides.push({ title: null, blocks: [] });
    else slides[slides.length - 1].blocks.push(b);
  }
  return { ast, slides, warnings, titles: slides.map((s) => s.title) };
}
const LONG = 'Une phrase assez longue pour prendre un peu plus de la moitié de la largeur. '.repeat(40).trim();

test('## starts a slide, a lone # is the title slide', () => {
  const { ast, slides } = lay([h(1, 'Doc'), p('Intro'), h(2, 'A'), p('a'), h(2, 'B'), ul('b')]);
  assert.equal(plainText(ast.meta.title.c), 'Doc');
  assert.deepEqual(slides.map((s) => [s.level, s.title]), [[2, 'Doc'], [2, 'A'], [2, 'B']]);
});

test('several # are section slides; without ## they are the slides; ### alone are too', () => {
  assert.deepEqual(lay([h(1, 'I'), h(2, 'A'), p('a'), h(1, 'II'), h(2, 'B'), p('b')]).slides.map((s) => s.level), [1, 2, 1, 2]);
  assert.deepEqual(lay([h(1, 'I'), p('a'), h(1, 'II'), p('b')]).slides.map((s) => [s.level, s.title]), [[2, 'I'], [2, 'II']]);
  assert.deepEqual(lay([h(3, 'I'), p('a'), h(3, 'II'), p('b')]).titles, ['I', 'II']);
});

test('the slide level can be chosen', () => {
  const blocks = [h(2, 'A'), h(3, 'x'), p('a'), h(3, 'y'), p('b')];
  assert.deepEqual(lay(blocks).titles, ['A']);
  assert.deepEqual(lay(blocks, { slideLevel: 3 }).titles, ['A', 'x', 'y']);
});

test('a document without headings still makes slides', () => {
  assert.deepEqual(lay([p('a')]).titles, [null]);
});

test('### goes in bold on a slide that holds the section, else gets its own', () => {
  const small = lay([h(2, 'A'), h(3, 'x'), p('a')]);
  assert.equal(small.slides[0].blocks[0].c[0].t, 'Strong');
  assert.deepEqual(lay([h(2, 'A'), h(3, 'x'), p('a'), h(3, 'y'), diagram(1)]).titles, ['A — x', 'A — y']);
});

test('nothing of a long text is lost, and the titles count the slides', () => {
  const { slides, titles } = lay([h(2, 'A'), p(LONG), ul(...Array.from({ length: 40 }, (_, i) => `puce ${i}`))]);
  assert.ok(slides.length > 2);
  titles.forEach((t, i) => assert.equal(t, `A (${i + 1}/${titles.length})`));
  const words = (t) => t.split(/\s+/).filter(Boolean).join(' ');
  const all = words(slides.flatMap((s) => s.blocks).map((b) => plainText(b) + ' ').join(''));
  assert.equal(all, words([LONG, ...Array.from({ length: 40 }, (_, i) => `puce ${i}`)].join(' ')));
});

test('a paragraph is cut between two sentences, Chinese included', () => {
  for (const { blocks } of lay([h(2, 'A'), p(LONG)]).slides) assert.match(plainText(blocks), /largeur\.\s*$/);
  const chinese = lay([h(2, 'A'), { t: 'Para', c: [{ t: 'Str', c: '第一句话说明了情况。'.repeat(120) }] }]);
  assert.ok(chinese.slides.length > 1);
  for (const { blocks } of chinese.slides) assert.match(plainText(blocks), /。\s*$/);
});

test('a numbered list goes on with its numbers', () => {
  const { slides } = lay([h(2, 'A'), ol(5, ...Array.from({ length: 30 }, (_, i) => `n${i}`))]);
  assert.equal(slides[1].blocks[0].c[0][0], 5 + slides[0].blocks[0].c[1].length);
});

test('an item longer than a slide is cut, not dropped', () => {
  const { slides, warnings } = lay([h(2, 'A'), ul(LONG, 'fin')]);
  assert.ok(slides.length > 1);
  assert.deepEqual(warnings, []);
});

test('a line that announces a list goes with it to the next slide', () => {
  const filler = 'Une phrase assez longue pour prendre un peu plus de la moitié de la largeur. '.repeat(15).trim();
  const { slides } = lay([h(2, 'A'), p(filler), p('Trois points :'), { t: 'CodeBlock', c: [['', [], []], 'a\nb\nc\nd\ne'] }]);
  assert.equal(slides.length, 2);
  assert.match(plainText(slides[1].blocks[0]), /Trois points/);
  const bold = { t: 'Para', c: [{ t: 'Strong', c: str('Limites') }] };
  const titled = lay([h(2, 'A'), p(filler), bold, { t: 'CodeBlock', c: [['', [], []], 'a\nb\nc\nd\ne'] }]).slides;
  assert.equal(plainText(titled[1].blocks[0]).trim(), 'Limites', 'a line in bold is a title');
});

test('a long table is cut between rows, its header repeated, shared evenly', () => {
  const { slides } = lay([h(2, 'A'), table(Array.from({ length: 30 }, (_, i) => [String(i), `nom ${i}`]))]);
  const counts = slides.map((s) => s.blocks[0].c[4][0][3].length);
  assert.equal(counts.reduce((a, b) => a + b), 30);
  assert.ok(Math.max(...counts) - Math.min(...counts) <= 2, counts.join(' '));
  for (const s of slides) assert.equal(plainText(s.blocks[0].c[3]).trim(), 'N\nNom');
});

test('a table is never cut inside a cell that spans rows', () => {
  const t = table(Array.from({ length: 30 }, (_, i) => [String(i), 'x']));
  const rows = t.c[4][0][3];
  for (let i = 0; i < 30; i += 5) {
    rows[i][1][0][2] = 5;
    for (let k = 1; k < 5; k++) rows[i + k][1].shift();
  }
  for (const s of lay([h(2, 'A'), t]).slides) assert.equal(s.blocks[0].c[4][0][3].length % 5, 0);
});

test('a short table goes under a short text', () => {
  const { slides } = lay([h(2, 'A'), p('Voici :'), table([['1', 'a']])]);
  assert.deepEqual(slides[0].blocks.map((b) => b.t), ['Para', 'Table']);
});

test('text beside a tall diagram, above a wide one', () => {
  const tall = lay([h(2, 'A'), p('texte'), diagram(0.7)]).slides;
  assert.deepEqual([tall.length, tall[0].blocks[0].t, tall[0].blocks[0].c[0][1][0]], [1, 'Div', 'columns']);
  const wide = lay([h(2, 'A'), p('texte'), diagram(3)]).slides;
  assert.deepEqual([wide.length, ...wide[0].blocks.map((b) => b.t)], [1, 'Para', 'Para']);
});

test('a diagram that would be unreadable beside its text has a slide of its own', () => {
  assert.equal(lay([h(2, 'A'), p('texte'), diagram('1.8/12')]).slides.length, 2);
});

test('a diagram too small to read even alone is said', () => {
  assert.match(lay([h(2, 'A'), diagram('1/5')]).warnings[0], /hard to read/);
});

test('a diagram in a list follows its item, and the list goes on with its numbers', () => {
  const list = ol(1, 'un', 'deux', 'trois');
  list.c[1][1].push(diagram(0.7));
  const { slides } = lay([h(2, 'A'), list]);
  assert.equal(slides.length, 2);
  assert.equal(slides[1].blocks[0].c[0][0], 3);
});

test('a picture leaves its paragraph; one that cannot be shown leaves its description', () => {
  const { slides } = lay([h(2, 'A'), { t: 'Para', c: [...str('avant'), image('a.png')] }, { t: 'Para', c: [image('https://x.y/a.png')] }]);
  assert.match(JSON.stringify(slides[0]), /a\.png/);
  assert.doesNotMatch(JSON.stringify(slides), /https:/);
  assert.match(plainText(slides[1].blocks), /alt/);
});

test('every picture Pandoc is given is one the caller named, background included', () => {
  const nested = [{ t: 'BlockQuote', c: [{ t: 'Para', c: [image('http://a')] }] }, { t: 'Div', c: [['', ['columns'], []], [{ t: 'Div', c: [['', ['column'], []], [{ t: 'Para', c: [image('http://b')] }]] }]] }, { t: 'Header', c: [2, ['', [], [['background-image', 'http://c']]], [image('http://d')]] }, p('x')];
  const { ast } = lay(nested, { meta: { 'background-image': { t: 'MetaString', c: 'http://e' } } });
  assert.doesNotMatch(JSON.stringify(ast), /http:/);
});

test('comments alone are not reported, and many badly closed ones are read in no time', () => {
  const warned = (html) => lay([h(2, 'A'), p('a'), { t: 'RawBlock', c: ['html', html] }]).warnings.length;
  assert.equal(warned('<!-- x --> <!-- y -->\n'), 0);
  assert.equal(warned('<!-- x --> <b>kept</b> <!-- y -->'), 1);
  const start = performance.now();
  assert.equal(warned(`<!--${'--><!--'.repeat(5000)}x`), 1); // exponential with a regular expression (CodeQL js/redos)
  assert.ok(performance.now() - start < 1000);
});

test('a rule or \\newpage starts a slide, notes stay with theirs, raw HTML is said', () => {
  const notes = { t: 'Div', c: [['', ['notes'], []], [p('dire bonjour')]] };
  const { slides, warnings } = lay([h(2, 'A'), p('a'), notes, { t: 'HorizontalRule' }, p('b'), { t: 'RawBlock', c: ['tex', '\\newpage'] }, p('c'), { t: 'RawBlock', c: ['html', '<hr>'] }, { t: 'RawBlock', c: ['html', '<!-- x -->'] }]);
  assert.equal(slides.length, 3);
  assert.equal(slides[0].blocks[1].c[0][1][0], 'notes');
  assert.deepEqual(warnings, ['1 piece(s) of raw HTML or other raw markup left out']);
});
