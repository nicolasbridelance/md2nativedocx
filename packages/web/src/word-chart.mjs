/**
 * Word charts read back as Mermaid: the add-in's way back (ADR 0014), step 2 of the round trip.
 *
 * A chart part (`word/charts/chartN.xml`) keeps, next to each series, the values it draws: a cache of the embedded
 * workbook's cells (`c:strCache`, `c:numCache`) that Word rewrites whenever the data is edited (seen 2026-12-06 in
 * `Range.WordOpenXML` of Word 16.0.20625: a value, a renamed and an added slice, after Edit Data). The chart is
 * read from that cache, never from the workbook: the workbook is a compressed archive, and the way back inflates
 * nothing (ADR 0014).
 *
 * The three kinds this project draws as Word charts come back as the Mermaid that draws them again:
 * - one pie series (`c:pieChart`) as a `pie`, `showData` when the slices show their values;
 * - clustered bars (`c:barChart`), lines (`c:lineChart`) or both on one pair of axes as an `xychart-beta`,
 *   `horizontal` for bars drawn sideways, with the axis titles and the value axis range;
 * - a radar (`c:radarChart`) as a `radar-beta`, with its range, rings and legend.
 *
 * A chart is recognised by its form, not by a mark of this project: a pie, bar, line or radar chart made in Word
 * says the same thing in Mermaid, and comes back the same way. Anything Mermaid cannot draw again returns `null`
 * and stays `[drawing: …]`: other kinds (area, scatter, doughnut, 3-D…), stacked bars, a second value axis, a pie
 * of several series, a negative slice, a value missing inside a series.
 */

import { escapeMermaid, xmlText } from './mermaid-text.mjs';

/** The content of each `<tag …>…</tag>` (not nested in itself) in `xml`. @param {string} xml @param {string} tag */
function contents(xml, tag) {
  return [...xml.matchAll(new RegExp(`<${tag}\\b[^>]*?(?:/>|>([\\s\\S]*?)</${tag}>)`, 'g'))].map((m) => m[1] ?? '');
}

/** The content of the first `<tag>`, or undefined. @param {string} xml @param {string} tag */
function first(xml, tag) {
  return contents(xml, tag)[0];
}

/** The `val` of the first `<tag val="…"/>`, or undefined. @param {string} xml @param {string} tag */
function val(xml, tag) {
  const v = new RegExp(`<${tag}\\b[^>]*\\bval="([^"]*)"`).exec(xml)?.[1];
  return v === undefined ? undefined : xmlText(v);
}

/**
 * The points of a cached reference or literal (`c:strRef`, `c:numRef`, `c:strLit`, `c:numLit`): text by index,
 * `undefined` where the cache has no point.
 * @param {string | undefined} xml @returns {Array<string | undefined>}
 */
function cachedValues(xml) {
  if (xml === undefined) return [];
  const count = Number(val(xml, 'c:ptCount') ?? 0);
  /** @type {Array<string | undefined>} */
  const out = Array.from({ length: Number.isInteger(count) && count >= 0 && count <= 10_000 ? count : 0 });
  for (const m of xml.matchAll(/<c:pt\b[^>]*\bidx="(\d+)"[^>]*>([\s\S]*?)<\/c:pt>/g)) {
    const i = Number(m[1]);
    if (i < out.length) out[i] = xmlText(/<c:v>([\s\S]*?)<\/c:v>/.exec(m[2])?.[1] ?? '');
  }
  return out;
}

/** Text of a rich text body (`c:rich`): runs joined, paragraphs and line breaks as spaces. @param {string} rich */
function richText(rich) {
  return contents(rich, 'a:p')
    .map((p) => xmlText([...p.matchAll(/<a:t>([^<]*)<\/a:t>|<a:br\b/g)].map((t) => t[1] ?? ' ').join('')))
    .join(' ');
}

/**
 * A title (`c:title`) as text: its own text, or the cell it refers to; `fallback` for a title with neither (Word
 * then shows the series name); undefined when there is no title.
 * @param {string} xml Where the `c:title` is (the chart, an axis). @param {string} [fallback]
 */
function titleText(xml, fallback) {
  // The chart's own title, not one of its axes' (they come after the plot area begins).
  const title = first(xml.split('<c:plotArea')[0] ?? '', 'c:title');
  if (title === undefined) return undefined;
  const tx = first(title, 'c:tx');
  const text = tx === undefined ? fallback : tx.includes('<c:rich') ? richText(tx) : cachedValues(tx)[0];
  return text === undefined ? undefined : oneLine(text) || undefined;
}

/** @param {string} text */
const oneLine = (text) => text.replace(/\s+/g, ' ').trim();

/**
 * A number as Mermaid's grammars read it (digits, an optional sign and decimal part, no exponent), or undefined.
 * @param {string | undefined} text
 */
function decimal(text) {
  if (text === undefined || text.trim() === '') return undefined;
  const n = Number(text);
  if (!Number.isFinite(n)) return undefined;
  let s = String(n);
  if (/e/i.test(s)) s = Math.abs(n) < 1 ? n.toFixed(20).replace(/\.?0+$/, '') : BigInt(Math.round(n)).toString();
  return s === '-0' ? '0' : s;
}

/**
 * A series: its order, name, categories and values (as Mermaid numbers, undefined where missing).
 * @typedef {{ kind: string, order: number, name: string | undefined, categories: Array<string | undefined>, values: Array<string | undefined> }} Series
 */

/** @param {string} kind @param {string} chartXml @returns {Series[]} */
function seriesOf(kind, chartXml) {
  return contents(chartXml, 'c:ser').map((ser, i) => {
    const name = cachedValues(first(ser, 'c:tx'))[0];
    return {
      kind,
      order: Number(val(ser, 'c:order') ?? i),
      name: name === undefined ? undefined : oneLine(name),
      categories: cachedValues(first(ser, 'c:cat')).map((c) => (c === undefined ? undefined : oneLine(c))),
      values: cachedValues(first(ser, 'c:val')).map(decimal),
    };
  });
}

/** Values with only trailing gaps dropped, or null when a value is missing before the last one. @param {Array<string | undefined>} values */
function denseValues(values) {
  let end = values.length;
  while (end > 0 && values[end - 1] === undefined) end--;
  const kept = values.slice(0, end);
  return kept.every((v) => v !== undefined) ? /** @type {string[]} */ (kept) : null;
}

/** Text inside a quoted Mermaid string. @param {string} text */
const quoted = (text) => `"${escapeMermaid(text, '";')}"`;

/** @param {string} plotArea @param {string} chart */
function pieSource(plotArea, chart) {
  const pie = first(plotArea, 'c:pieChart') ?? '';
  const series = seriesOf('pie', pie);
  if (series.length !== 1) return null;
  const [s] = series;
  const lines = [];
  const labels = first(first(pie, 'c:ser') ?? '', 'c:dLbls') ?? first(pie, 'c:dLbls') ?? '';
  lines.push(val(labels, 'c:showVal') === '1' ? 'pie showData' : 'pie');
  const title = titleText(chart, s.name);
  if (title) lines.push(`  title ${escapeMermaid(title, ';')}`);
  for (let i = 0; i < s.values.length; i++) {
    const value = s.values[i];
    // An empty or zero slice draws nothing in Word, and Mermaid takes none; a negative one cannot be written.
    if (value === undefined || Number(value) === 0) continue;
    if (Number(value) < 0) return null;
    lines.push(`  ${quoted(s.categories[i] ?? String(i + 1))} : ${value}`);
  }
  return lines.length > (title ? 2 : 1) ? lines.join('\n') : null;
}

/** An axis (`c:catAx`, `c:valAx`) by its id. @param {string} plotArea @param {string} tag @param {string | undefined} id */
function axis(plotArea, tag, id) {
  return contents(plotArea, tag).find((a) => val(a, 'c:axId') === id);
}

/** @param {string} plotArea @param {string} chart */
function xySource(plotArea, chart) {
  const bars = contents(plotArea, 'c:barChart');
  const lines = contents(plotArea, 'c:lineChart');
  if (bars.length > 1 || lines.length > 1) return null;
  const bar = bars[0];
  const line = lines[0];
  if (bar !== undefined && !['clustered', 'standard', undefined].includes(val(bar, 'c:grouping'))) return null;
  if (line !== undefined && !['standard', undefined].includes(val(line, 'c:grouping'))) return null;
  const horizontal = bar !== undefined && val(bar, 'c:barDir') === 'bar';
  if (horizontal && line !== undefined) return null;
  // One pair of axes shared by every series: a second value axis has no Mermaid form.
  const axisIds = (/** @type {string} */ group) => [...group.matchAll(/<c:axId\b[^>]*\bval="([^"]*)"/g)].map((m) => m[1]).join(' ');
  const groups = [bar, line].filter((g) => g !== undefined);
  if (new Set(groups.map(axisIds)).size !== 1) return null;
  const [catId, valId] = axisIds(groups[0] ?? '').split(' ');
  const catAx = axis(plotArea, 'c:catAx', catId);
  const valAx = axis(plotArea, 'c:valAx', valId);
  if (catAx === undefined || valAx === undefined) return null;

  const series = [...(bar ? seriesOf('bar', bar) : []), ...(line ? seriesOf('line', line) : [])].sort((a, b) => a.order - b.order);
  if (series.length === 0) return null;
  const valueLists = series.map((s) => denseValues(s.values));
  if (valueLists.some((v) => v === null || v.length === 0)) return null;
  const count = Math.max(...valueLists.map((v) => v?.length ?? 0));
  const categories = Array.from({ length: count }, (_, i) => series.find((s) => s.categories[i] !== undefined)?.categories[i] ?? String(i + 1));
  // Mermaid lists horizontal bars top to bottom; Word draws the first category at the bottom unless the axis is reversed.
  const reversed = horizontal && val(catAx, 'c:orientation') !== 'maxMin';
  const ordered = (/** @type {string[]} */ list) => (reversed ? [...list].reverse() : list);

  const out = [horizontal ? 'xychart-beta horizontal' : 'xychart-beta'];
  const title = titleText(chart, series.length === 1 ? series[0]?.name : undefined);
  if (title) out.push(`  title ${quoted(title)}`);
  const xTitle = titleText(catAx);
  out.push(`  x-axis ${xTitle ? `${quoted(xTitle)} ` : ''}[${ordered(categories).map(quoted).join(', ')}]`);
  const yTitle = titleText(valAx);
  const scaling = first(valAx, 'c:scaling') ?? '';
  const [min, max] = [decimal(val(scaling, 'c:min')), decimal(val(scaling, 'c:max'))];
  const range = min !== undefined && max !== undefined ? `${min} --> ${max}` : '';
  if (yTitle || range) out.push(`  y-axis${yTitle ? ` ${quoted(yTitle)}` : ''}${range ? ` ${range}` : ''}`);
  series.forEach((s, i) => {
    // `Series 2` is the name this project gives a series Mermaid left unnamed: left out again.
    const name = s.name && s.name !== `Series ${i + 1}` ? `${quoted(s.name)} ` : '';
    out.push(`  ${s.kind} ${name}[${ordered(valueLists[i] ?? []).join(', ')}]`);
  });
  return out.join('\n');
}

/** @param {string} plotArea @param {string} chart */
function radarSource(plotArea, chart) {
  const radar = first(plotArea, 'c:radarChart') ?? '';
  const series = seriesOf('curve', radar).sort((a, b) => a.order - b.order);
  if (series.length === 0) return null;
  const count = Math.max(...series.map((s) => Math.max(s.categories.length, s.values.length)));
  if (count < 3) return null;
  const label = (/** @type {string} */ text) => `["${escapeMermaid(text, '"];')}"]`;
  const out = ['radar-beta'];
  const title = titleText(chart, series.length === 1 ? series[0]?.name : undefined);
  if (title) out.push(`  title ${escapeMermaid(title, ';')}`);
  const axes = Array.from({ length: count }, (_, i) => series.find((s) => s.categories[i] !== undefined)?.categories[i] ?? String(i + 1));
  out.push(`  axis ${axes.map((a, i) => `a${i + 1}${label(a)}`).join(', ')}`);
  for (const [i, s] of series.entries()) {
    const values = Array.from({ length: count }, (_, k) => s.values[k]);
    // A missing value is drawn at the centre by Mermaid when the curve names its axes and leaves that one out.
    const body = values.every((v) => v !== undefined)
      ? values.join(', ')
      : values.flatMap((v, k) => (v === undefined ? [] : [`a${k + 1}: ${v}`])).join(', ');
    out.push(`  curve c${i + 1}${label(s.name ?? `Series ${i + 1}`)}{${body}}`);
  }
  const valId = [...radar.matchAll(/<c:axId\b[^>]*\bval="([^"]*)"/g)].map((m) => m[1])[1];
  const scaling = first(axis(plotArea, 'c:valAx', valId) ?? '', 'c:scaling') ?? '';
  const [min, max] = [decimal(val(scaling, 'c:min')), decimal(val(scaling, 'c:max'))];
  if (max !== undefined) out.push(`  max ${max}`);
  if (min !== undefined) out.push(`  min ${min}`);
  const unit = Number(decimal(val(axis(plotArea, 'c:valAx', valId) ?? '', 'c:majorUnit')));
  if (min !== undefined && max !== undefined && unit > 0) {
    const ticks = Math.round((Number(max) - Number(min)) / unit);
    if (ticks >= 1 && ticks <= 20) out.push(`  ticks ${ticks}`);
  }
  // Word's radar grid is a polygon; Mermaid draws circles unless told.
  out.push('  graticule polygon');
  if (!/<c:legend\b/.test(chart)) out.push('  showLegend false');
  return out.join('\n');
}

/** The chart kinds a plot area may hold; any other one there means the chart has no Mermaid form. */
const KINDS = /<c:(area|area3D|line|line3D|stock|radar|scatter|pie|pie3D|doughnut|bar|bar3D|ofPie|surface|surface3D|bubble)Chart\b/g;

/**
 * The Mermaid source that draws a Word chart again, or `null` when Mermaid has no form for it.
 * @param {string} chartXml A chart part (`c:chartSpace`).
 * @returns {string | null}
 */
export function mermaidFromChart(chartXml) {
  const chart = first(chartXml, 'c:chart');
  const plotArea = chart === undefined ? undefined : first(chart, 'c:plotArea');
  if (chart === undefined || plotArea === undefined) return null;
  const kinds = new Set([...plotArea.matchAll(KINDS)].map((m) => m[1]));
  if (kinds.size === 1 && kinds.has('pie')) return pieSource(plotArea, chart);
  if (kinds.size === 1 && kinds.has('radar')) return radarSource(plotArea, chart);
  if (kinds.size >= 1 && [...kinds].every((k) => k === 'bar' || k === 'line')) return xySource(plotArea, chart);
  return null;
}
