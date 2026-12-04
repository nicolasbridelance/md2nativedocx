import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseBlock } from '../../src/diagrams/block/parser.js';
import { translateBlockToOoxml } from '../../src/diagrams/block/translator.js';

const tr = (t: string): string => translateBlockToOoxml(parseBlock(t).ast);
const base = 'block-beta\n  columns 3\n  a["Alpha"] b:2\n  block:g:3\n    c d\n  end\n  a-- "go" -->b\n  c --> d';

test('renders block labels, groups, link labels and arrowheads', () => {
  const xml = tr(base);
  assert.ok(xml.includes('wpc:wpc'));
  for (const text of ['Alpha', 'b', 'c', 'd', 'go']) assert.ok(xml.includes(`>${text}<`), text);
  assert.ok(xml.includes('roundRect'));
  assert.ok(xml.includes('a:tailEnd'));
});

test('spans change the geometry; circle and diamond use their own presets', () => {
  assert.notEqual(tr('block-beta\n  columns 2\n  a b'), tr('block-beta\n  columns 2\n  a:2 b'));
  const xml = tr('block-beta\n  a(("c")) b{"d"}');
  assert.ok(xml.includes('prst="ellipse"') && xml.includes('prst="diamond"'));
});

test('escapes XML metacharacters in labels and link labels', () => {
  const xml = tr('block-beta\n  a["<t>&"] b["\'q\'"]\n  a-- "<l>" -->b');
  for (const raw of ['<t>', '<l>']) assert.ok(!xml.includes(raw), raw);
  assert.ok(xml.includes('&lt;t&gt;&amp;'));
});

test('no external relationships; empty diagrams yield a note; unknown link ends are skipped', () => {
  assert.ok(!tr(base).includes('TargetMode'));
  assert.ok(tr('block-beta\n  columns 2').includes('at least one block'));
  assert.ok(tr('block-beta\n  a\n  style zz fill:#fff').includes('wpc:wpc'));
});

test('every shape is drawn with its own preset, the flowchart\'s where both types have it', () => {
  const xml = tr(String.raw`block
  d(["st"]) f((("dc"))) h{{"h"}} i[["sub"]] j[("cyl")]
  k[/"lr"/] l[\"ll"\] m[/"t"\] n[\"it"/] o>"asym"]`);
  for (const prst of ['hexagon', 'flowChartPredefinedProcess', 'can', 'parallelogram', 'trapezoid', 'flowChartManualOperation', 'homePlate']) {
    assert.ok(xml.includes(`prst="${prst}"`), prst);
  }
  // The stadium's ends are half circles; the double circle is two rings; `[\ \]` is the mirrored parallelogram.
  assert.ok(xml.includes('<a:gd name="adj" fmla="val 50000"/>'));
  assert.equal(xml.match(/prst="ellipse"/g)?.length, 2);
  assert.match(xml, /<a:xfrm flipH="1">.*\n\s*<a:prstGeom prst="parallelogram">/);
});

test('a block arrow points where it was told: presets, mirrored or turned for the sets Word has none for', () => {
  const arrow = (dirs: string): string => {
    const xml = tr(`block\n  a<["l"]>(${dirs})`);
    const m = /<a:xfrm([^>]*)>.*?<\/a:xfrm>\s*<a:prstGeom prst="(\w+)">/s.exec(xml.slice(xml.indexOf('name="Block a"')));
    return `${m?.[2]}${m?.[1] ?? ''}`;
  };
  assert.equal(arrow('right'), 'rightArrow');
  assert.equal(arrow('left'), 'leftArrow');
  assert.equal(arrow('up'), 'upArrow');
  assert.equal(arrow('down'), 'downArrow');
  assert.equal(arrow('x'), 'leftRightArrow');
  assert.equal(arrow('y'), 'upDownArrow');
  assert.equal(arrow('x, y'), 'quadArrow');
  assert.equal(arrow('x, up'), 'leftRightUpArrow');
  assert.equal(arrow('x, down'), 'leftRightUpArrow flipV="1"');
  assert.equal(arrow('right, y'), 'leftRightUpArrow rot="5400000"');
  assert.equal(arrow('left, y'), 'leftRightUpArrow rot="16200000"');
  assert.equal(arrow('left, up'), 'leftUpArrow');
  assert.equal(arrow('right, up'), 'leftUpArrow flipH="1"');
  assert.equal(arrow('left, down'), 'leftUpArrow flipV="1"');
  assert.equal(arrow('right, down'), 'leftUpArrow flipH="1" flipV="1"');
});

test('a turned block arrow still covers its cell: its frame is the cell swapped about the same centre', () => {
  const xml = tr('block\n  a<["l"]>(right, y)');
  const shape = xml.slice(xml.indexOf('name="Block a"'));
  const [, x, y, cx, cy] = /<a:off x="(-?\d+)" y="(-?\d+)"\/><a:ext cx="(\d+)" cy="(\d+)"\/>/.exec(shape)!.map(Number);
  const label = xml.slice(xml.indexOf('name="Label'));
  const [, lx, ly, lcx, lcy] = /<a:off x="(-?\d+)" y="(\d+)"\/><a:ext cx="(\d+)" cy="(\d+)"\/>/.exec(label)!.map(Number);
  // Same centre as the label's box (the cell), width and height swapped.
  assert.ok(Math.abs(x! + cx! / 2 - (lx! + lcx! / 2)) <= 1);
  assert.ok(Math.abs(y! + cy! / 2 - (ly! + lcy! / 2)) <= 1);
  assert.equal(cx, lcy);
});

test('links: thick line, cross and circle ends, an arrowhead at both ends of <-->', () => {
  const xml = tr('block\n  a b c d\n  a ==> b\n  b --x c\n  c --o d\n  a <--> d');
  const links = xml.split('<wps:wsp>').filter((s) => s.includes('prst="line"'));
  assert.equal(links.length, 4);
  assert.ok(/<a:ln w="25400"/.test(links[0]!) && links[0]!.includes('tailEnd type="triangle"'));
  assert.ok(links[1]!.includes('type="diamond"'));
  assert.ok(links[2]!.includes('type="oval"'));
  assert.ok(links[3]!.includes('headEnd type="triangle"') && links[3]!.includes('tailEnd type="triangle"'));
});

test('labels as Mermaid shows them: a line break, bold, a group title above its blocks', () => {
  const xml = tr('block\n  block:g["<b>Title</b>"]\n    a["one<br/>two"]\n  end\n  a -- "x<br>y" --> b');
  assert.equal(xml.match(/<w:br\/>/g)?.length, 2);
  assert.match(xml, /<w:b\/>[\s\S]*?>Title</);
  // The title sits above the group's block.
  const titleY = Number(/name="Label[^"]*"[\s\S]*?<a:off x="-?\d+" y="(\d+)"/.exec(xml)![1]);
  const blockY = Number(/name="Block a"[\s\S]*?<a:off x="\d+" y="(\d+)"/.exec(xml)![1]);
  assert.ok(titleY < blockY);
  // A two-line label makes its row taller than a one-line one.
  const height = (src: string): number => Number(/name="Block a"[\s\S]*?cy="(\d+)"/.exec(tr(src))![1]);
  assert.ok(height('block\n  a["1<br/>2<br/>3<br/>4"]') > height('block\n  a["1"]'));
});

test('a group title and a link label are escaped like any label', () => {
  const xml = tr('block\n  block:g["<t>&amp;"]\n    a\n  end\n  a -- "<l> & \'q\'" --> b');
  for (const raw of ['<t>', '<l>']) assert.ok(!xml.includes(raw), raw);
  assert.ok(xml.includes('&lt;t&gt;&amp;') && xml.includes('&lt;l&gt; &amp;'));
});
