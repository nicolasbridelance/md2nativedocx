import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_DRAWING_EXTENT, drawingExtentFromPageSetup, drawingExtentInCell } from '../src/page-extent.mjs';
import { resolveMaxDrawingExtentEmu } from '../../cli/src/referenceDocBuilder.mjs';

const twips = (t) => t / 20; // Word gives points; the CLI's presets are in twips.

test('same area as the CLI for the same page: A4 with normal margins', () => {
  const extent = drawingExtentFromPageSetup({ pageWidth: twips(11906), pageHeight: twips(16838), leftMargin: 72, rightMargin: 72, topMargin: 72, bottomMargin: 72 });
  assert.deepEqual(extent, resolveMaxDrawingExtentEmu({ pageSize: 'A4' }));
});

test('Letter with 1 in margins gives the core default (468 pt wide)', () => {
  const extent = drawingExtentFromPageSetup({ pageWidth: 612, pageHeight: 792, leftMargin: 72, rightMargin: 72, topMargin: 72, bottomMargin: 72 });
  assert.deepEqual(extent, { cx: 5943600, cy: 8229600 - 685800 });
});

test('a French Word default page (A4, 2.5 cm margins) is narrower than the core default', () => {
  const m = twips(1417);
  const extent = drawingExtentFromPageSetup({ pageWidth: twips(11906), pageHeight: twips(16838), leftMargin: m, rightMargin: m, topMargin: m, bottomMargin: m });
  assert.equal(extent?.cx, (11906 - 2 * 1417) * 635);
  assert.ok((extent?.cx ?? Infinity) < 5943600);
});

test('a side gutter narrows the area, a top gutter shortens it', () => {
  const page = { pageWidth: 600, pageHeight: 800, leftMargin: 50, rightMargin: 50, topMargin: 50, bottomMargin: 50, gutter: 20 };
  assert.deepEqual(drawingExtentFromPageSetup({ ...page, gutterPosition: 'Left' }), { cx: 480 * 12700, cy: 700 * 12700 - 685800 });
  assert.deepEqual(drawingExtentFromPageSetup({ ...page, gutterPosition: 'Top' }), { cx: 500 * 12700, cy: 680 * 12700 - 685800 });
});

test('missing, non-numeric or impossible values keep the core default (null)', () => {
  assert.equal(drawingExtentFromPageSetup({ pageWidth: 612, pageHeight: 792, leftMargin: 72, rightMargin: 72, topMargin: 72 }), null);
  assert.equal(drawingExtentFromPageSetup({ pageWidth: NaN, pageHeight: 792, leftMargin: 72, rightMargin: 72, topMargin: 72, bottomMargin: 72 }), null);
  assert.equal(drawingExtentFromPageSetup({ pageWidth: 100, pageHeight: 792, leftMargin: 60, rightMargin: 60, topMargin: 72, bottomMargin: 72 }), null);
});

test('a section in columns gives the narrowest column, never more than the text width', () => {
  const page = { pageWidth: 612, pageHeight: 792, leftMargin: 72, rightMargin: 72, topMargin: 72, bottomMargin: 72 };
  assert.equal(drawingExtentFromPageSetup(page, [216, 216])?.cx, 216 * 12700);
  assert.equal(drawingExtentFromPageSetup(page, [300, 132])?.cx, 132 * 12700, 'unequal columns: the narrowest');
  assert.equal(drawingExtentFromPageSetup(page, [468])?.cx, 468 * 12700, 'one column: the text width');
  assert.equal(drawingExtentFromPageSetup(page, [600, 600])?.cx, 468 * 12700, 'never wider than the text area');
  assert.equal(drawingExtentFromPageSetup(page, [216, NaN])?.cx, 468 * 12700, 'an unreadable width: the text width');
  assert.equal(drawingExtentFromPageSetup(page, [216, 216])?.cy, 648 * 12700 - 685800, 'height unchanged');
});

test('a table cell narrows the area to its width less its padding, height unchanged', () => {
  const page = { cx: 468 * 12700, cy: 648 * 12700 - 685800 };
  assert.deepEqual(drawingExtentInCell(page, { width: 200, paddingLeft: 5.4, paddingRight: 5.4 }), { cx: Math.round(189.2 * 12700), cy: page.cy });
  assert.deepEqual(drawingExtentInCell(page, { width: 600 }), page, 'never wider than the section');
  assert.deepEqual(drawingExtentInCell(null, { width: 200 }), { cx: 200 * 12700, cy: DEFAULT_DRAWING_EXTENT.cy }, 'unknown page: the core default, narrowed');
});

test('an unreadable or empty cell width keeps the section area', () => {
  const page = { cx: 5943600, cy: 7543800 };
  assert.equal(drawingExtentInCell(page, { width: NaN }), page);
  assert.equal(drawingExtentInCell(page, { width: 8, paddingLeft: 5.4, paddingRight: 5.4 }), page);
  assert.equal(drawingExtentInCell(null, { width: NaN }), null);
});

test('the default area is the core default (Letter, 1 in margins)', () => {
  assert.deepEqual(DEFAULT_DRAWING_EXTENT, drawingExtentFromPageSetup({ pageWidth: 612, pageHeight: 792, leftMargin: 72, rightMargin: 72, topMargin: 72, bottomMargin: 72 }));
});
