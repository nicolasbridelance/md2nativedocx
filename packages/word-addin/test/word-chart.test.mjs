import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderDiagram } from '@md2nativedocx/core';
import { mermaidFromChart } from '../../cli/src/word/word-chart.mjs';

/** The chart part of `source` drawn as a native Word chart by the core. */
function chartOf(source) {
  const result = renderDiagram(source, { nativeCharts: true, newPartId: (() => { let n = 0; return () => `p${n++}`; })() });
  const part = result.parts?.find((p) => p.kind === 'chart');
  assert.ok(part, `not drawn as a chart:\n${source}`);
  return part.chartXml;
}

/** `source` drawn as a chart, read back, drawn again: the same chart part. */
function assertRoundTrip(source) {
  const first = chartOf(source);
  const back = mermaidFromChart(first);
  assert.ok(back, `nothing read back from:\n${source}`);
  assert.equal(chartOf(back), first, back);
  return back;
}

test('each chart this project draws comes back as Mermaid that draws the same chart again', () => {
  const sources = [
    'pie title Pets\n  "Dogs" : 386\n  "Cats" : 85.5\n  "Rats" : 15',
    'pie showData\n  "Yes" : 3\n  "No" : 1',
    'xychart-beta\n  title "Sales Revenue"\n  x-axis "Months" [jan, feb, "mar, apr"]\n  y-axis "Revenue (in $)" 4000 --> 11000\n  bar "Plan" [5000, 6000, 7500]\n  line "Actual" [5200, 5900, 8000]',
    'xychart-beta\n  x-axis [a, b, c]\n  line [1, 2.5, -3]\n  bar [4, 5, 6]',
    'xychart-beta horizontal\n  title "Speed"\n  x-axis [a, b, c]\n  bar [1, 2, 3]\n  bar "Other" [3, 2, 1]',
    'xychart-beta\n  y-axis 0 --> 1\n  bar [0.25, 0.5]',
    'radar-beta\n  title Grades\n  axis m["Math"], s["Science"], e["English"]\n  curve a["Alice"]{85, 90, 80}\n  curve b["Bob"]{70, 75, 95}\n  max 100\n  min 0\n  ticks 4',
    'radar-beta\n  axis a, b, c, d\n  curve x{1, 2, 3, 4}\n  showLegend false',
  ];
  for (const source of sources) assertRoundTrip(source);
});

test('the Mermaid read back is the one a person would write', () => {
  assert.equal(
    assertRoundTrip('xychart-beta\n  x-axis [a, b]\n  bar [1, 2]\n  line "Trend" [1.5, 2.5]'),
    'xychart-beta\n  x-axis ["a", "b"]\n  bar [1, 2]\n  line "Trend" [1.5, 2.5]',
  );
  assert.equal(
    assertRoundTrip('radar-beta\n  axis a["A"], b["B"], c["C"]\n  curve x["X"]{1, 2, 3}\n  max 4\n  min 0'),
    'radar-beta\n  axis a1["A"], a2["B"], a3["C"]\n  curve c1["X"]{1, 2, 3}\n  max 4\n  min 0\n  ticks 5\n  graticule polygon',
  );
});

test('text never becomes Mermaid syntax: quotes, semicolons, brackets and entity-like text come back as text', () => {
  assertRoundTrip('pie title A #quot;b#quot; #59; c\n  "Say #quot;hi#quot;; ok" : 1\n  "#35;12 #38;amp;" : 2');
  assertRoundTrip('xychart-beta\n  title "A #quot;b#quot;"\n  x-axis "X #quot;" ["a, #quot;b#quot;", "c]"]\n  y-axis "Y;"\n  bar "S #quot;1" [1, 2]');
  assertRoundTrip('radar-beta\n  title T;\n  axis a["x #93; #quot;y"], b["2"], c["3"]\n  curve k["K #93;"]{1, 2, 3}');
});

/** A chart part around `plotArea`, as Word writes it (with the extras Word adds). */
const chart = (plotArea, extra = '') =>
  '<c:chartSpace xmlns:c="urn:c" xmlns:a="urn:a"><c:date1904 val="0"/><c:lang val="fr-FR"/><c:chart>' +
  `${extra}<c:plotArea><c:layout/>${plotArea}</c:plotArea><c:plotVisOnly val="1"/></c:chart></c:chartSpace>`;
const ser = (order, name, cats, values) =>
  `<c:ser><c:idx val="${order}"/><c:order val="${order}"/>` +
  (name === undefined ? '' : `<c:tx><c:strRef><c:f>Sheet1!$B$1</c:f><c:strCache><c:ptCount val="1"/><c:pt idx="0"><c:v>${name}</c:v></c:pt></c:strCache></c:strRef></c:tx>`) +
  `<c:cat><c:strRef><c:strCache><c:ptCount val="${cats.length}"/>${cats.map((c, i) => `<c:pt idx="${i}"><c:v>${c}</c:v></c:pt>`).join('')}</c:strCache></c:strRef></c:cat>` +
  `<c:val><c:numRef><c:numCache><c:formatCode>General</c:formatCode><c:ptCount val="${values.length}"/>` +
  `${values.map((v, i) => (v === undefined ? '' : `<c:pt idx="${i}"><c:v>${v}</c:v></c:pt>`)).join('')}</c:numCache></c:numRef></c:val>` +
  '<c:extLst><c:ext uri="{C3380CC4-5D6E-409C-BE32-E72D297353CC}"><c16:uniqueId xmlns:c16="urn:c16" val="{0}"/></c:ext></c:extLst></c:ser>';
const axes = '<c:axId val="1"/><c:axId val="2"/>';
const catAx = '<c:catAx><c:axId val="1"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:crossAx val="2"/></c:catAx>';
const valAx = (id = 2) => `<c:valAx><c:axId val="${id}"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:crossAx val="1"/></c:valAx>`;

test('a chart made in Word reads the same way: the title Word shows, XML entities, exponents, a horizontal axis in Word’s order', () => {
  // A title with no text of its own: Word shows the series name.
  assert.equal(
    mermaidFromChart(chart(`<c:pieChart><c:varyColors val="1"/>${ser(0, 'Ventes', ['A &amp; B', 'C'], ['1.5E-3', '2E+21'])}</c:pieChart>`, '<c:title><c:overlay val="0"/></c:title>')),
    'pie\n  title Ventes\n  "A & B" : 0.0015\n  "C" : 2000000000000000000000',
  );
  // Word draws the first category of a horizontal bar chart at the bottom; Mermaid lists them from the top.
  assert.equal(
    mermaidFromChart(chart(`<c:barChart><c:barDir val="bar"/><c:grouping val="clustered"/>${ser(0, 'S', ['a', 'b'], [1, 2])}${axes}</c:barChart>${catAx}${valAx()}`)),
    'xychart-beta horizontal\n  x-axis ["b", "a"]\n  bar "S" [2, 1]',
  );
});

test('a value missing at the end of a series is left out; empty and zero slices are left out', () => {
  assert.equal(
    mermaidFromChart(chart(`<c:lineChart><c:grouping val="standard"/>${ser(0, undefined, ['a', 'b', 'c'], [1, 2, undefined])}${ser(1, undefined, ['a', 'b', 'c'], [3, 4, 5])}${axes}</c:lineChart>${catAx}${valAx()}`)),
    'xychart-beta\n  x-axis ["a", "b", "c"]\n  line [1, 2]\n  line [3, 4, 5]',
  );
  assert.equal(mermaidFromChart(chart(`<c:pieChart>${ser(0, undefined, ['a', 'b', 'c'], [0, undefined, 2])}</c:pieChart>`)), 'pie\n  "c" : 2');
  // A radar curve with a hole names the axes it has.
  assert.match(
    mermaidFromChart(chart(`<c:radarChart>${ser(0, 'R', ['a', 'b', 'c'], [1, undefined, 3])}${axes}</c:radarChart>${catAx}${valAx()}`)),
    /curve c1\["R"\]\{a1: 1, a3: 3\}/,
  );
});

test('a chart Mermaid cannot draw again stays a drawing', () => {
  const refused = [
    `<c:doughnutChart>${ser(0, 'S', ['a'], [1])}</c:doughnutChart>`,
    `<c:pie3DChart>${ser(0, 'S', ['a'], [1])}</c:pie3DChart>`,
    `<c:pieChart>${ser(0, 'S', ['a'], [1])}${ser(1, 'T', ['a'], [2])}</c:pieChart>`,
    `<c:pieChart>${ser(0, 'S', ['a', 'b'], [1, -2])}</c:pieChart>`,
    `<c:pieChart>${ser(0, 'S', ['a', 'b'], [0, 0])}</c:pieChart>`,
    `<c:barChart><c:barDir val="col"/><c:grouping val="stacked"/>${ser(0, 'S', ['a'], [1])}${axes}</c:barChart>${catAx}${valAx()}`,
    `<c:barChart><c:barDir val="bar"/><c:grouping val="clustered"/>${ser(0, 'S', ['a'], [1])}${axes}</c:barChart><c:lineChart>${ser(1, 'T', ['a'], [1])}${axes}</c:lineChart>${catAx}${valAx()}`,
    `<c:barChart><c:barDir val="col"/>${ser(0, 'S', ['a'], [1])}${axes}</c:barChart><c:lineChart>${ser(1, 'T', ['a'], [1])}<c:axId val="1"/><c:axId val="3"/></c:lineChart>${catAx}${valAx()}${valAx(3)}`,
    `<c:lineChart>${ser(0, 'S', ['a', 'b', 'c'], [1, undefined, 3])}${axes}</c:lineChart>${catAx}${valAx()}`,
    `<c:barChart><c:barDir val="col"/>${ser(0, 'S', ['a'], [1])}${axes}</c:barChart><c:areaChart>${ser(1, 'T', ['a'], [1])}${axes}</c:areaChart>${catAx}${valAx()}`,
    `<c:scatterChart>${ser(0, 'S', ['a'], [1])}${axes}</c:scatterChart>`,
    `<c:radarChart>${ser(0, 'S', ['a', 'b'], [1, 2])}${axes}</c:radarChart>${catAx}${valAx()}`,
  ];
  for (const plotArea of refused) assert.equal(mermaidFromChart(chart(plotArea)), null, plotArea);
  assert.equal(mermaidFromChart('<c:chartSpace/>'), null);
});
