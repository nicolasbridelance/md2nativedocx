import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cellDrawingWidth, diagramSource, diagramSourcesOf, replaceDiagramBlocks } from '../src/diagram-blocks.mjs';

const code = (classes, text) => ({ t: 'CodeBlock', c: [['', classes, []], text] });

test('diagramSource picks the same blocks as the Lua filter, and adds @startuml to bare PlantUML', () => {
  assert.equal(diagramSource('mermaid', 'flowchart LR\nA-->B'), 'flowchart LR\nA-->B');
  assert.equal(diagramSource('plantuml', 'A -> B'), '@startuml\nA -> B\n@enduml');
  assert.equal(diagramSource('puml', '@startuml\nA -> B\n@enduml'), '@startuml\nA -> B\n@enduml');
  assert.equal(diagramSource('python', 'print(1)'), null);
  assert.equal(diagramSource(undefined, 'text'), null);
});

test('replaceDiagramBlocks reaches blocks nested in lists and quotes, and leaves other code alone', () => {
  const ast = {
    blocks: [
      code(['mermaid'], 'flowchart LR\nA-->B'),
      { t: 'BlockQuote', c: [code(['plantuml'], 'A -> B')] },
      { t: 'BulletList', c: [[code(['mermaid', 'extra'], 'pie\n"a":1')]] },
      code(['js'], 'let x = 1'),
    ],
  };
  assert.deepEqual(diagramSourcesOf(ast), ['flowchart LR\nA-->B', '@startuml\nA -> B\n@enduml', 'pie\n"a":1']);
  const seen = [];
  const found = replaceDiagramBlocks(ast, (source) => {
    seen.push(source);
    return { t: 'RawBlock', c: ['openxml', `<w:p>${seen.length}</w:p>`] };
  });
  assert.equal(found, 3);
  assert.deepEqual(seen, ['flowchart LR\nA-->B', '@startuml\nA -> B\n@enduml', 'pie\n"a":1']);
  assert.deepEqual(ast.blocks[0], { t: 'RawBlock', c: ['openxml', '<w:p>1</w:p>'] });
  assert.equal(ast.blocks[1].c[0].t, 'RawBlock');
  assert.equal(ast.blocks[2].c[0][0].t, 'RawBlock');
  assert.equal(ast.blocks[3].t, 'CodeBlock');
});

test('a renderer can leave a block as it is', () => {
  const block = code(['mermaid'], 'not a diagram');
  const ast = { blocks: [block] };
  replaceDiagramBlocks(ast, (_source, original) => original);
  assert.equal(ast.blocks[0], block);
});

// --- Diagrams in table cells: the share of the text width their columns take ---

const attr = ['', [], []];
const cell = (blocks, rowSpan = 1, colSpan = 1) => [attr, { t: 'AlignDefault' }, rowSpan, colSpan, blocks];
const row = (...cells) => [attr, cells];
const width = (w) => [{ t: 'AlignDefault' }, w === undefined ? { t: 'ColWidthDefault' } : { t: 'ColWidth', c: w }];
/** A Pandoc JSON table: one body, no head or foot. */
const table = (widths, rows) => ({
  t: 'Table',
  c: [attr, [null, []], widths.map(width), [attr, []], [[attr, 0, [], rows]], [attr, []]],
});
const diagram = (name) => code(['mermaid'], `flowchart LR\n${name}`);

/** The share each diagram was rendered with, by the name in its source. */
function sharesOf(blocks) {
  const shares = {};
  replaceDiagramBlocks({ blocks }, (source, block, share) => {
    shares[source.split('\n')[1]] = share;
    return block;
  });
  return shares;
}

test('a diagram outside a table, or in a table without widths, gets no share', () => {
  const shares = sharesOf([diagram('top'), table([undefined, undefined], [row(cell([diagram('nowidth')]), cell([]))])]);
  assert.deepEqual(shares, { top: undefined, nowidth: undefined });
});

test('a diagram in a cell gets its column share; a column span adds the columns up', () => {
  const shares = sharesOf([
    table([0.25, 0.5, 0.25], [row(cell([diagram('first')]), cell([diagram('second')]), cell([diagram('third')])), row(cell([diagram('spanned')], 1, 2), cell([]))]),
  ]);
  assert.deepEqual(shares, { first: 0.25, second: 0.5, third: 0.25, spanned: 0.75 });
});

test('a cell spanning rows pushes the cells below into the next column', () => {
  const shares = sharesOf([table([0.2, 0.3, 0.5], [row(cell([], 2), cell([]), cell([])), row(cell([diagram('below')]), cell([diagram('last')]))])]);
  assert.deepEqual(shares, { below: 0.3, last: 0.5 });
});

test('nested tables multiply their shares, rounded as the Lua filter does', () => {
  const inner = table([1 / 3, 2 / 3], [row(cell([diagram('inner')]), cell([]))]);
  const shares = sharesOf([table([0.5, 0.5], [row(cell([{ t: 'Div', c: [attr, [inner]] }]), cell([]))])]);
  assert.deepEqual(shares, { inner: 0.1667 });
});

test('for a .docx, a table in a list item is narrowed by its indent, and a cell starts afresh', () => {
  const textWidth = 7200 * 635; // ten list indents
  const inner = table([1], [row(cell([]))]);
  const outer = table([0.5, 0.5], [row(cell([diagram('cell')]), cell([{ t: 'BulletList', c: [[inner]] }]))]);
  const half = table([0.5], [row(cell([]))]);
  const build = () => ({ blocks: [{ t: 'OrderedList', c: [[1, { t: 'Decimal' }, { t: 'Period' }], [[structuredClone(outer), structuredClone(half)]]] }] });
  const widthsOf = (t) => t.c[2].map((spec) => spec[1].c);
  const shares = [];
  const keep = (_source, block, share) => (shares.push(share), block);

  const docx = build();
  replaceDiagramBlocks(docx, keep, textWidth);
  const [fitted, untouched] = docx.blocks[0].c[1][0];
  assert.deepEqual(widthsOf(fitted), [0.45, 0.45]);
  assert.deepEqual(widthsOf(untouched), [0.5]);
  const [narrow] = widthsOf(fitted.c[4][0][3][0][1][1][4][0].c[0][0]);
  assert.ok(Math.abs(narrow - (1 - 720 / (7200 * 0.45 - 216))) < 1e-9, String(narrow));

  const other = build();
  replaceDiagramBlocks(other, keep);
  assert.deepEqual(widthsOf(other.blocks[0].c[1][0][0]), [0.5, 0.5]);
  assert.deepEqual(shares, [0.45, 0.5]);
});

test('for a .docx, equal columns get the room their text needs, uneven ones keep theirs unless a word would be cut', () => {
  const cell = (text) => [['', [], []], { t: 'AlignDefault' }, 1, 1, [{ t: 'Plain', c: text.split(' ').flatMap((word, i) => (i ? [{ t: 'Space' }] : []).concat({ t: 'Str', c: word })) }]];
  const widths = (columns, ...rows) => {
    const table = {
      t: 'Table',
      c: [['', [], []], [null, []], columns.map((c) => [{ t: 'AlignDefault' }, c === null ? { t: 'ColWidthDefault' } : { t: 'ColWidth', c }]), [['', [], []], []],
        [[['', [], []], 0, [], rows.map((row) => [['', [], []], row.map(cell)])]], [['', [], []], []]],
    };
    replaceDiagramBlocks({ blocks: [table] }, (_source, block) => block, 5943600);
    return table.c[2].map((spec) => spec[1].c);
  };
  const long = 'a sentence that goes on and on, well past the width of one line of the page, to be wrapped';
  const [number, action, comment] = widths([1 / 3, 1 / 3, 1 / 3], ['1', 'Backup', long]);
  assert.ok(number < 0.06 && action < 0.15 && comment > 0.75, `${number} ${action} ${comment}`);
  assert.deepEqual(widths([null, null, null], ['1', 'Backup', long]), [number, action, comment]);
  assert.deepEqual(widths([0.4, 0.6], ['1', long]), [0.4, 0.6]);
  const [word, rest] = widths([0.1, 0.9], ['Infrastructure', long]);
  assert.ok(word > 0.17 && Math.abs(word + rest - 1) < 0.001, `${word} ${rest}`);
  const half = widths([0.25, 0.25], ['1', long]);
  assert.ok(half[0] < 0.1 && Math.abs(half[0] + half[1] - 0.5) < 0.001, half.join(' '));
});

test('cellDrawingWidth takes the cell margins off the column, never below a tenth of it', () => {
  assert.equal(cellDrawingWidth(5943600, 0.25), Math.round(5943600 * 0.25 - 2 * 108 * 635));
  assert.equal(cellDrawingWidth(5943600, 0.01), Math.round(5943600 * 0.01 / 10));
});
