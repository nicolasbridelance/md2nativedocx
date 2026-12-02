import { test } from 'node:test';
import assert from 'node:assert/strict';
import { safeText } from '../src/html-escape.js';
import { PathBuilder } from '../src/path-builder.js';
import { DRAWN_PRESETS, presetDrawing } from '../src/preset-shapes.js';

test('safeText keeps entities, escapes the rest and never lets markup through', () => {
  assert.equal(safeText('a &amp; b &lt;c&gt; &#233; &#xE9;'), 'a &amp; b &lt;c&gt; &#233; &#xE9;');
  assert.equal(safeText('&apos;'), '&#39;');
  assert.equal(safeText('<x> & "y" \'z\''), '&lt;x&gt; &amp; &quot;y&quot; &#39;z&#39;');
  assert.equal(safeText('&unterminated &#99999999;'), '&amp;unterminated &amp;#99999999;');
  assert.equal(safeText('--> <![endif]-->'), '--&gt; &lt;![endif]--&gt;');
});

test('an outline-only sub-path in a filled shape is retraced, not marked nf', () => {
  const path = new PathBuilder().move(0, 0).line({ x: 10, y: 0 }, { x: 10, y: 10 }).close();
  path.move(0, 5, { fill: false }).curve({ x: 2, y: 7 }, { x: 8, y: 7 }, { x: 10, y: 5 });
  assert.equal(path.toString(), 'm0,0l10,0l10,10xm0,5c2,7,8,7,10,5c8,7,2,7,0,5e');
});

test('outline-only paths stay as drawn when nothing is filled', () => {
  const path = new PathBuilder().move(0, 0, { fill: false }).line({ x: 10, y: 0 }, { x: 10, y: 10 });
  assert.equal(path.toString(), 'm0,0l10,0l10,10e');
});

test('an elliptical arc ends where it should', () => {
  const path = new PathBuilder().move(100, 50).ellipseArc({ x: 50, y: 50 }, 50, 50, 0, Math.PI).toString();
  assert.match(path, /,0,50e$/);
});

test('every drawn preset gives a closed, bounded path in its own box', () => {
  for (const prst of DRAWN_PRESETS) {
    const drawing = presetDrawing(prst, 2000, 1000, {});
    assert.ok(drawing, prst);
    assert.match(drawing.path, /^m-?\d+,-?\d+.*e$/, prst);
    assert.doesNotMatch(drawing.path, /nf|ns|NaN|Infinity/, prst);
    for (const n of drawing.path.match(/-?\d+/g) ?? []) assert.ok(Math.abs(Number(n)) <= 4000, `${prst}: ${n}`);
  }
});
