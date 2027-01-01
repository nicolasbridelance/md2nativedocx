/**
 * Flowcharts drawn as shapes, read back as Mermaid: the add-in's way back (ADR 0014), step 2 of the round trip.
 *
 * A drawing canvas with at least one connector attached at both ends to shapes of the canvas comes back as a
 * `flowchart`, retouched or not: what Word holds now is read, not what was converted. Measured on Word 16.0.20625
 * (2026-12-06) over the 65 diagrams of `test-corpus/visual`: in each of our flowcharts every connector is attached,
 * in every other diagram drawn as shapes (sequence, class, C4…) none is, so the test sets them apart without a mark
 * of this project, and a flowchart drawn by hand in Word with attached connectors comes back too.
 *
 * Two forms, both read:
 * - VML, which Word gives for a canvas in a document in compatibility mode (every `.docx` of the CLI, R4.2): a
 *   `v:group` with `editas="canvas"`. Its connectors say nothing of their ends; Word keeps them in the connector
 *   rules of the settings part (`o:r` with a start and an end `o:proxy`), which name the shapes by their `id`, the
 *   DrawingML `name`.
 * - DrawingML, a `wpc:wpc`, where each connector names its shapes by id (`a:stCxn`, `a:endCxn`).
 *
 * What each piece becomes:
 * - a shape a connector attaches to, or with a border, or with no text: a node, its preset as Mermaid's shape (a
 *   shape Mermaid has no syntax for is a rectangle), its id the shape's `name` without a trailing number (the CLI
 *   writes the Mermaid id there and makes names unique as Word does, `A`, then `A 12`), or `n1`, `n2`… when that
 *   is no valid id or is taken; a node containing other nodes is a subgraph;
 * - a borderless text named after a connector (`A--B label`, which this project writes since 2026-12-12): the label
 *   of that connector, and of no other. Any other borderless text: the label of the connector just before it
 *   (documents written earlier name every label `EdgeLabel`, drawn right after its connector), else the title of
 *   the shape whose top it sits on, else the label of the connector it lies on;
 * - a connector: an edge, dashed as `-.-`, thick (half again as wide as a node's border) as `===`, invisible as
 *   `~~~`, with Mermaid's arrow, circle and cross ends (a diamond end is our cross, see core's `ArrowMarker`);
 * - fill and border colours that differ from most nodes': a `style` line.
 * The direction (`TD`, `LR`…) is the one the edges mostly run in.
 *
 * Deleting a box in Word leaves its connectors free at one end, deleting a connector leaves its label: such a
 * connector (with its label) or label is left out of the flowchart and counted, never silently (ADR 0015, D3).
 *
 * Anything else returns `null` and stays `[drawing: …]`: no connector attached at both ends, a picture, a group or a
 * plain line in the canvas, a connector whose ends are ambiguous, two different ends Mermaid cannot write (`<--o`),
 * a canvas of more than {@link MAX_ITEMS} pieces.
 */

import { attributes, elementEnd, xmlText } from './mermaid-text.mjs';
import { flowchartNode, flowLabel } from './mermaid-flowchart.mjs';
import { isNamed } from '../merge/element-edit.mjs';

/**
 * @typedef {import('./mermaid-flowchart.mjs').Token} Token
 * @typedef {{ x: number, y: number, w: number, h: number }} Box
 * @typedef {'none' | 'arrow' | 'circle' | 'cross'} End
 * @typedef {{
 *   key: string, name: string, connector: boolean, box: Box, text: Token[], stroked: boolean,
 *   prst?: string, flipH?: boolean, fill?: string, stroke?: string, weight: number, dashed: boolean,
 *   start: End, end: End, from?: string, to?: string, ends?: [Point, Point], leftwards?: boolean,
 * }} Item
 * @typedef {{ x: number, y: number }} Point
 * @typedef {Map<string, Array<{ start: string, end: string }>>} ConnectorRules
 */

/** Most pieces in one canvas read back; the core draws at most 500 nodes and 800 edges. */
const MAX_ITEMS = 2000;

/** The DrawingML preset of each VML shape type (`o:spt`) Word writes for one, measured on Word 16.0.20625. */
const PRST_BY_SPT = Object.freeze({
  1: 'rect',
  2: 'roundRect',
  3: 'ellipse',
  4: 'diamond',
  7: 'parallelogram',
  9: 'hexagon',
  15: 'homePlate',
  22: 'can',
  73: 'lightningBolt',
  87: 'leftBrace',
  88: 'rightBrace',
  109: 'flowChartProcess',
  110: 'flowChartDecision',
  111: 'flowChartInputOutput',
  112: 'flowChartPredefinedProcess',
  113: 'flowChartInternalStorage',
  114: 'flowChartDocument',
  116: 'flowChartTerminator',
  117: 'flowChartPreparation',
  118: 'flowChartManualInput',
  119: 'flowChartManualOperation',
  120: 'flowChartConnector',
  121: 'flowChartPunchedCard',
  122: 'flowChartPunchedTape',
  123: 'flowChartSummingJunction',
  124: 'flowChartOr',
  125: 'flowChartCollate',
  127: 'flowChartExtract',
  128: 'flowChartMerge',
  132: 'flowChartMagneticDisk',
  133: 'flowChartMagneticDrum',
  134: 'flowChartDisplay',
  135: 'flowChartDelay',
  176: 'flowChartAlternateProcess',
  186: 'bracePair',
  202: 'rect',
});

/** VML elements that are a preset by themselves. */
const PRST_BY_VML_TAG = Object.freeze({ rect: 'rect', roundrect: 'roundRect', oval: 'ellipse' });

/** Word's own flowchart presets, as the preset this project writes for the same Mermaid shape. */
const SAME_SHAPE = Object.freeze({
  flowChartProcess: 'rect',
  flowChartDecision: 'diamond',
  flowChartInputOutput: 'parallelogram',
  flowChartPreparation: 'hexagon',
  flowChartConnector: 'ellipse',
  flowChartAlternateProcess: 'roundRect',
});

/** Arrowhead types of VML (`v:stroke`) and DrawingML (`a:headEnd`, `a:tailEnd`) as Mermaid ends. */
const END_BY_TYPE = Object.freeze({
  block: 'arrow',
  classic: 'arrow',
  open: 'arrow',
  triangle: 'arrow',
  stealth: 'arrow',
  arrow: 'arrow',
  oval: 'circle',
  diamond: 'cross',
});

/** Words a node id cannot be in a Mermaid flowchart, or in the object the core lays it out in. */
const RESERVED_IDS = new Set([
  'end', 'subgraph', 'graph', 'flowchart', 'style', 'linkStyle', 'classDef', 'class', 'click', 'direction',
  'call', 'href', 'callback', 'default', 'interpolate',
  '__proto__', 'constructor', 'prototype', 'length', 'name', 'toString', 'hasOwnProperty', 'valueOf',
  'isPrototypeOf', 'propertyIsEnumerable', 'toLocaleString',
]);

/** @param {string | undefined} type @returns {End} */
function endOf(type) {
  if (!type || type === 'none') return 'none';
  return END_BY_TYPE[/** @type {keyof typeof END_BY_TYPE} */ (type)] ?? 'arrow';
}

/** A colour as six hex digits, lower case, or undefined. @param {string | undefined} value */
function hex(value) {
  const v = value?.trim().replace(/\s*\[\d+\]$/, '').toLowerCase();
  if (!v) return undefined;
  const long = /^#?([0-9a-f]{6})$/.exec(v)?.[1];
  if (long) return long;
  const short = /^#([0-9a-f]{3})$/.exec(v)?.[1];
  return short ? [...short].map((c) => c + c).join('') : undefined;
}

/** A VML length in points (`1pt`, `.5mm`, a bare number of EMU), or undefined. @param {string | undefined} value */
function points(value) {
  const m = /^\s*(-?[\d.]+)\s*(pt|mm|cm|in|px|emu)?\s*$/.exec(value ?? '');
  if (!m) return undefined;
  const n = Number(m[1]);
  const per = { pt: 1, mm: 72 / 25.4, cm: 72 / 2.54, in: 72, px: 0.75, emu: 1 / 12700 };
  return Number.isFinite(n) ? n * per[/** @type {keyof typeof per} */ (m[2] ?? 'emu')] : undefined;
}

/**
 * The text of a text box (`w:txbxContent`): runs with their bold and italic, a break between paragraphs and at
 * each `w:br`, a tab as a space.
 * @param {string} xml @returns {Token[]}
 */
function boxText(xml) {
  const body = /<w:txbxContent\b[^>]*>([\s\S]*?)<\/w:txbxContent>/.exec(xml)?.[1];
  /** @type {Token[]} */
  const tokens = [];
  if (!body) return tokens;
  for (const p of body.matchAll(/<w:p\b[^>]*?(?:\/>|>([\s\S]*?)<\/w:p>)/g)) {
    if (tokens.length) tokens.push({ break: true });
    for (const run of (p[1] ?? '').matchAll(/<w:r\b[^>]*>([\s\S]*?)<\/w:r>/g)) {
      const rPr = /<w:rPr>([\s\S]*?)<\/w:rPr>/.exec(run[1])?.[1] ?? '';
      const on = (/** @type {string} */ tag) => new RegExp(`<w:${tag}(?: w:val="(?:1|true|on)")?\\s*/>`).test(rPr);
      const style = { ...(on('b') ? { bold: true } : {}), ...(on('i') ? { italic: true } : {}) };
      for (const piece of run[1].matchAll(/<w:t\b[^>]*>([^<]*)<\/w:t>|<w:(br|cr|tab)\b[^>]*\/>/g)) {
        if (piece[2] === 'tab') tokens.push({ text: ' ', ...style });
        else if (piece[2]) tokens.push({ break: true });
        else if (piece[1]) tokens.push({ text: xmlText(piece[1]), ...style });
      }
    }
  }
  return tokens;
}

/** True when a text says something. @param {Token[]} tokens */
const hasText = (tokens) => tokens.some((t) => !('break' in t) && t.text.trim());

/** The plain text of a label. @param {Token[]} tokens */
const plain = (tokens) => tokens.map((t) => ('break' in t ? '\n' : t.text)).join('').trim();

/**
 * The connector rules of a settings part (Word's VML record of what each connector is attached to), by connector
 * name: each rule names the shape at the start and at the end. A connector free at an end has no usable rule.
 * @param {string | undefined} settingsXml @returns {ConnectorRules}
 */
export function connectorRules(settingsXml) {
  /** @type {ConnectorRules} */
  const rules = new Map();
  // A rule may be empty (`<o:r …/>`): a connector attached to nothing.
  for (const m of (settingsXml ?? '').matchAll(/<o:r\b([^>]*?)(?:\/>|>([\s\S]*?)<\/o:r>)/g)) {
    const a = attributes(m[1]);
    if (a.type !== 'connector' || !a.idref?.startsWith('#')) continue;
    const body = m[2] ?? '';
    /** @param {'start' | 'end'} which */
    const proxy = (which) => {
      const tag = [...body.matchAll(/<o:proxy\b[^>]*>/g)].map((p) => attributes(p[0])).find((p) => which in p);
      return tag?.idref?.startsWith('#') ? tag.idref.slice(1) : undefined;
    };
    const start = proxy('start');
    const end = proxy('end');
    if (start === undefined || end === undefined) continue;
    const name = a.idref.slice(1);
    rules.set(name, [...(rules.get(name) ?? []), { start, end }]);
  }
  return rules;
}

/**
 * The top-level elements of a container's content, each as its tag and its whole XML, or null when one is not
 * closed.
 * @param {string} inner @param {RegExp} start Matches a child's start, its tag name in group 1 (global).
 * @returns {Array<{ tag: string, xml: string }> | null}
 */
function children(inner, start) {
  const out = [];
  for (let m = start.exec(inner); m; m = start.exec(inner)) {
    const end = elementEnd(inner, m[1], m.index);
    if (end < 0) return null;
    out.push({ tag: m[1], xml: inner.slice(m.index, end) });
    start.lastIndex = end;
  }
  return out;
}

/** The content of the element whose start tag matched `head` in `block`, or null. @param {string} block @param {RegExp} head @param {string} tag */
function content(block, head, tag) {
  const m = head.exec(block);
  if (!m) return null;
  const end = elementEnd(block, tag, m.index);
  return end < 0 ? null : block.slice(m.index + m[0].length, end - `</${tag}>`.length);
}

/**
 * The corners of a VML path that is one closed polygon (`m`, `l`, `r`, `x`, `e` only), or null.
 * @param {string} path @returns {Array<[number, number]> | null}
 */
function polygon(path) {
  const tokens = path.match(/[a-z]+|-?\d*\.?\d+|,/gi) ?? [];
  /** @type {Array<[number, number]>} */
  const corners = [];
  let command = '';
  /** @type {number[]} */
  let numbers = [];
  let pending = '';
  const flush = () => {
    if (pending !== '') numbers.push(Number(pending));
    pending = '';
  };
  const apply = () => {
    flush();
    if (!command) return true;
    if (numbers.length % 2) numbers.push(0);
    for (let i = 0; i < numbers.length; i += 2) {
      const last = corners[corners.length - 1] ?? [0, 0];
      const point = /** @type {[number, number]} */ (command === 'r' ? [last[0] + numbers[i], last[1] + numbers[i + 1]] : [numbers[i], numbers[i + 1]]);
      if (command === 'm' && corners.length) return false;
      corners.push(point);
    }
    numbers = [];
    return true;
  };
  let comma = true;
  for (const t of tokens) {
    if (/^[a-z]+$/i.test(t)) {
      if (!comma && pending === '') numbers.push(0);
      if (!apply()) return null;
      if (!/^(m|l|r|x|e|xe)$/i.test(t)) return null;
      command = t.toLowerCase();
      comma = true;
    } else if (t === ',') {
      if (comma) numbers.push(0);
      else flush();
      comma = true;
    } else {
      pending = t;
      comma = false;
    }
  }
  if (!apply()) return null;
  return corners.length >= 3 ? corners : null;
}

/** A trapezoid among the corners of a polygon: `trapezoid` narrow at the top, `flowChartManualOperation` at the bottom. @param {Array<[number, number]>} corners */
function trapezoidPreset(corners) {
  const unique = corners.filter((p, i) => i === 0 || p[0] !== corners[i - 1][0] || p[1] !== corners[i - 1][1]);
  if (unique.length > 4 && unique[0][0] === unique[unique.length - 1][0] && unique[0][1] === unique[unique.length - 1][1]) unique.pop();
  if (unique.length !== 4) return undefined;
  const ys = [...new Set(unique.map((p) => p[1]))].sort((a, b) => a - b);
  if (ys.length !== 2) return undefined;
  const span = (/** @type {number} */ y) => {
    const xs = unique.filter((p) => p[1] === y).map((p) => p[0]);
    return xs.length === 2 ? Math.abs(xs[0] - xs[1]) : -1;
  };
  const top = span(ys[0]);
  const bottom = span(ys[1]);
  if (top < 0 || bottom < 0 || top === bottom) return undefined;
  return top < bottom ? 'trapezoid' : 'flowChartManualOperation';
}

/**
 * The two ends of an open path, in the canvas's coordinates.
 * @param {Array<[number, number]>} corners In the path's own units. @param {Box} box The shape's frame.
 * @param {number} pathW @param {number} pathH The path's extent in its units.
 * @returns {[Point, Point]}
 */
function pathEnds(corners, box, pathW, pathH) {
  const place = (/** @type {[number, number]} */ p) => ({ x: box.x + (p[0] * box.w) / pathW, y: box.y + (p[1] * box.h) / pathH });
  return [place(corners[0]), place(corners[corners.length - 1])];
}

/**
 * Whether a straight line goes from right to left; undefined when it is turned by anything but a half-turn, which Word
 * writes for some of the lines drawn towards the left.
 * @param {boolean} flipped @param {number} turn In degrees.
 */
function goesLeft(flipped, turn) {
  const t = Math.round(((turn % 360) + 360) % 360);
  return t === 0 ? flipped : t === 180 ? !flipped : undefined;
}

/** A VML `rotation`, in degrees or in 65536ths of one (`11796480f`). @param {string | undefined} value */
const vmlTurn = (value) => (Number.parseFloat(value ?? '0') || 0) / (/fd?$/.test(value ?? '') ? 65536 : 1);

/** A VML element's `style` as a map. @param {string | undefined} style */
function styleOf(style) {
  return new Map((style ?? '').split(';').map((s) => s.split(':').map((v) => v.trim())).filter((p) => p.length === 2).map((p) => [p[0], p[1]]));
}

/**
 * The pieces of a VML canvas, or null when the canvas holds something a flowchart never does.
 * @param {string} block @param {ConnectorRules} rules @returns {Item[] | null}
 */
function vmlItems(block, rules) {
  const inner = content(block, /<v:group\b[^>]*\beditas="canvas"[^>]*>/, 'v:group');
  if (inner === null) return null;
  const elements = children(inner, /<(v:\w+)\b/g);
  if (elements === null || elements.length > MAX_ITEMS) return null;
  /** @type {Item[]} */
  const items = [];
  for (const [i, { tag, xml }] of elements.entries()) {
    if (tag === 'v:shapetype') continue;
    const head = /^<[^>]*>/.exec(xml)?.[0] ?? '';
    const a = attributes(head);
    // The canvas's own background, a picture frame Word puts first.
    if (/<v:fill\b[^>]*\bo:detectmouseclick="t"/.test(xml)) continue;
    const kind = tag.slice(2);
    if (!['shape', 'rect', 'roundrect', 'oval', 'line'].includes(kind) || /<v:imagedata\b/.test(xml)) return null;
    const style = styleOf(a.style);
    const stroke = attributes(/<v:stroke\b[^>]*>/.exec(xml)?.[0] ?? '');
    const connector = 'o:connectortype' in a;
    if (kind === 'line' && !connector) return null;
    /** @type {Box} */
    let box;
    let leftwards = goesLeft((style.get('flip') ?? '').includes('x'), vmlTurn(style.get('rotation')));
    if (kind === 'line') {
      const [x1, y1] = (a.from ?? '0,0').split(',').map((v) => Number(v) || 0);
      const [x2, y2] = (a.to ?? '0,0').split(',').map((v) => Number(v) || 0);
      box = { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1) };
      leftwards = x1 > x2;
    } else {
      const n = (/** @type {string} */ k) => Number.parseFloat(style.get(k) ?? '0') || 0;
      box = { x: n('left'), y: n('top'), w: n('width'), h: n('height') };
    }
    const spt = Number(a['o:spt'] ?? /#_x0000_t(\d+)$/.exec(a.type ?? '')?.[1] ?? 0);
    const corners = a.path ? polygon(a.path) : null;
    const closed = /x/i.test(a.path ?? '');
    const prst =
      PRST_BY_VML_TAG[/** @type {keyof typeof PRST_BY_VML_TAG} */ (kind)] ??
      PRST_BY_SPT[/** @type {keyof typeof PRST_BY_SPT} */ (spt)] ??
      (corners && closed ? trapezoidPreset(corners) : undefined);
    const [cw, ch] = (a.coordsize ?? '21600,21600').split(',').map((v) => Number(v) || 21600);
    items.push({
      ...(corners && !closed && !connector ? { ends: pathEnds(corners, box, cw, ch) } : {}),
      key: a['o:spid'] ?? a.id ?? `#${i}`,
      name: a.id ?? '',
      connector,
      box,
      text: boxText(xml),
      stroked: a.stroked !== 'f' && a.stroked !== 'false' && stroke.on !== 'f' && stroke.on !== 'false',
      prst,
      flipH: (style.get('flip') ?? '').includes('x'),
      fill: a.filled === 'f' || a.filled === 'false' ? undefined : hex(a.fillcolor ?? '#ffffff'),
      stroke: hex(a.strokecolor ?? '#000000'),
      weight: points(a.strokeweight) ?? 0.75,
      dashed: !!stroke.dashstyle && stroke.dashstyle !== 'solid',
      start: endOf(stroke.startarrow),
      end: endOf(stroke.endarrow),
      ...(connector ? { leftwards } : {}),
    });
  }
  // A connector's ends, from the rules: by name. A name no shape of this canvas has is a deleted shape, so a free
  // end; a name several have (a shape duplicated in Word) is ambiguous, and nothing is guessed.
  /** @type {Map<string, Item[]>} */
  const byName = new Map();
  for (const item of items) byName.set(item.name, [...(byName.get(item.name) ?? []), item]);
  for (const c of items.filter((it) => it.connector)) {
    const found = (rules.get(c.name) ?? []).map((r) => [byName.get(r.start) ?? [], byName.get(r.end) ?? []]);
    if (found.length && byName.get(c.name)?.length !== 1) return null;
    if (found.some((ends) => ends.some((shapes) => shapes.length > 1))) return null;
    const ends = new Set(
      found.filter(([s, e]) => s.length && e.length && !s[0].connector && !e[0].connector).map(([s, e]) => `${s[0].key}\n${e[0].key}`),
    );
    if (ends.size > 1) return null;
    if (ends.size === 1) [c.from, c.to] = /** @type {string} */ ([...ends][0]).split('\n');
  }
  return items;
}

/**
 * The pieces of a DrawingML canvas, or null when the canvas holds something a flowchart never does.
 * @param {string} block @returns {Item[] | null}
 */
function drawingItems(block) {
  const inner = content(block, /<wpc:wpc\b[^>]*>/, 'wpc:wpc');
  if (inner === null) return null;
  const elements = children(inner, /<(\w+:\w+)\b/g);
  if (elements === null || elements.length > MAX_ITEMS) return null;
  /** @type {Item[]} */
  const items = [];
  for (const { tag, xml } of elements) {
    if (tag === 'wpc:bg' || tag === 'wpc:whole') continue;
    if (tag !== 'wps:wsp' || /<pic:pic\b/.test(xml)) return null;
    const cNvPr = attributes(/<wps:cNvPr\b[^>]*>/.exec(xml)?.[0] ?? '');
    const spPr = /<wps:spPr\b[^>]*>([\s\S]*?)<\/wps:spPr>/.exec(xml)?.[1] ?? '';
    const ln = /<a:ln\b[^>]*?(?:\/>|>[\s\S]*?<\/a:ln>)/.exec(spPr)?.[0];
    const lnBody = ln ?? '';
    // The shape's own fill: what spPr says once its frame, geometry and line are left out.
    const shapeFill = spPr.replace(/<a:ln\b[^>]*?(?:\/>|>[\s\S]*?<\/a:ln>)|<a:xfrm\b[\s\S]*?<\/a:xfrm>|<a:(prst|cust)Geom\b[\s\S]*?<\/a:\1Geom>/g, '');
    const xfrm = /<a:xfrm\b([^>]*)>[\s\S]*?<a:off x="(-?\d+)" y="(-?\d+)"\s*\/>\s*<a:ext cx="(\d+)" cy="(\d+)"/.exec(spPr);
    const styled = /<a:lnRef idx="[1-9]/.test(xml);
    const connector = /<wps:cNvCnPr\b/.test(xml);
    const stroked = ln ? !/<a:noFill\s*\/>/.test(lnBody) : styled;
    const box = xfrm ? { x: Number(xfrm[2]), y: Number(xfrm[3]), w: Number(xfrm[4]), h: Number(xfrm[5]) } : { x: 0, y: 0, w: 0, h: 0 };
    // One open path of straight lines (`a:moveTo`, then `a:lnTo` only): a line drawn as a free shape.
    const paths = [...spPr.matchAll(/<a:path\b([^>]*)>([\s\S]*?)<\/a:path>/g)];
    const path = paths.length === 1 ? paths[0] : undefined;
    const open = path && !/<a:(?:close|arcTo|cubicBezTo|quadBezTo)\b/.test(path[2]) && !connector;
    const corners = open ? [...path[2].matchAll(/<a:pt x="(-?\d+)" y="(-?\d+)"\s*\/>/g)].map((p) => /** @type {[number, number]} */ ([Number(p[1]), Number(p[2])])) : [];
    const pathSize = attributes(`<a:path${path?.[1] ?? ''}>`);
    items.push({
      ...(corners.length >= 2 ? { ends: pathEnds(corners, box, Number(pathSize.w) || box.w || 1, Number(pathSize.h) || box.h || 1) } : {}),
      key: cNvPr.id ?? '',
      name: cNvPr.name ?? '',
      connector,
      box,
      text: boxText(xml),
      stroked,
      prst: /<a:prstGeom prst="(\w+)"/.exec(spPr)?.[1],
      flipH: /\bflipH="(?:1|true)"/.test(xfrm?.[1] ?? ''),
      fill: hex(/^\s*<a:solidFill>\s*<a:srgbClr val="([0-9A-Fa-f]{6})"/.exec(shapeFill)?.[1]),
      stroke: hex(/<a:solidFill>\s*<a:srgbClr val="([0-9A-Fa-f]{6})"/.exec(lnBody)?.[1]),
      weight: (Number(/\bw="(\d+)"/.exec(/^<a:ln\b[^>]*>/.exec(lnBody)?.[0] ?? '')?.[1]) || 9525) / 12700,
      dashed: /<a:prstDash val="(?!solid")/.test(lnBody),
      start: endOf(/<a:headEnd\b[^>]*\btype="(\w+)"/.exec(lnBody)?.[1]),
      end: endOf(/<a:tailEnd\b[^>]*\btype="(\w+)"/.exec(lnBody)?.[1]),
      ...(connector
        ? { from: /<a:stCxn id="(\d+)"/.exec(xml)?.[1], to: /<a:endCxn id="(\d+)"/.exec(xml)?.[1], leftwards: goesLeft(/\bflipH="(?:1|true)"/.test(xfrm?.[1] ?? ''), Number(/\brot="(-?\d+)"/.exec(xfrm?.[1] ?? '')?.[1] ?? 0) / 60000) }
        : {}),
    });
  }
  return items;
}

/** @param {Box} outer @param {Box} inner */
const contains = (outer, inner) =>
  inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.w <= outer.x + outer.w && inner.y + inner.h <= outer.y + outer.h &&
  inner.w * inner.h < outer.w * outer.h;

/** @param {Box} b */
const centre = (b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

/** True when a point lies on or in a box, give or take 2 % of its size (the ends of a loop sit on its border). @param {Box} b @param {Point} p */
function touches(b, p) {
  const tol = Math.max(b.w, b.h) * 0.02 + 1;
  return p.x >= b.x - tol && p.x <= b.x + b.w + tol && p.y >= b.y - tol && p.y <= b.y + b.h + tol;
}

/** The median of numbers, or undefined. @param {number[]} values */
function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length ? sorted[Math.floor(sorted.length / 2)] : undefined;
}

/**
 * An edge in Mermaid's syntax: dashed `-.-`, thick `==`, invisible `~~~`, an arrow, circle or cross at either end
 * (`<-->`, `o--o`). Null when the two ends differ in a way Mermaid cannot write.
 * @param {string} from @param {string} to @param {End} start @param {End} end
 * @param {{ dashed: boolean, thick: boolean, invisible: boolean }} line @param {string | undefined} label
 */
function edgeLine(from, to, start, end, line, label) {
  if (line.invisible) return `${from} ~~~ ${to}`;
  if (start !== 'none' && end === 'none') [from, to, start, end] = [to, from, end, start];
  if (start !== 'none' && start !== end) return null;
  const head = { none: '', arrow: '>', circle: 'o', cross: 'x' }[end];
  const tail = { none: '', arrow: '<', circle: 'o', cross: 'x' }[start];
  // `-->` `---` `-.->` `-.-` `==>` `===`, then the same with a circle or a cross for the arrow.
  const body = line.thick ? (head ? '==' : '===') : line.dashed ? '-.-' : head ? '--' : '---';
  return `${from} ${tail}${body}${head}${label === undefined ? '' : `|"${label}"|`} ${to}`;
}

/** A shape's name without the number added to make it unique (`A 12`: this project's CLI, and Word). @param {Item} it */
const baseName = (it) => /^(.*?)(?: \d+)?$/.exec(it.name.trim())?.[1] ?? '';

/** The name of the connector a text is the label of, when this project named it (`A--B label`). @param {Item} it */
const labelledEdge = (it) => /^(.+--.+) label$/.exec(baseName(it))?.[1];

/**
 * The Mermaid source of a canvas's pieces as a flowchart, with how many connectors and labels were left out because
 * they are attached to nothing, or null.
 * @param {Item[]} items
 * @param {boolean} exact For comparing two states of one canvas (the merge, ADR 0015): every node's colours, not
 *   only those that differ from most nodes', and always `TD`, since moving a box can change the direction read.
 * @returns {{ source: string, loose: number } | null}
 */
function flowchartSource(items, exact) {
  // A loop (`B --> B`) is an open line drawn as a free shape, both ends on its node: this project cannot attach a
  // connector to one shape at both ends (LibreOffice redraws it, see core's renderEdge).
  // Its node is the one its name gives (`B--B`), since the line stays behind when the node is moved, else the one it
  // touches. Named by this project but without a node: the node was deleted.
  for (const it of items) {
    if (!it.ends || hasText(it.text) || it.fill) continue;
    const [p, q] = it.ends;
    const looped = /^(.+)--\1(?: \(\d+\))?$/.exec(baseName(it))?.[1];
    const shapes = items.filter((n) => n !== it && !n.connector && !n.ends);
    const named = looped === undefined ? [] : shapes.filter((n) => n.stroked && baseName(n) === looped);
    const host = named.length === 1 ? named[0] : shapes.find((n) => touches(n.box, p) && touches(n.box, q));
    if (!host && looped === undefined) return null;
    Object.assign(it, { connector: true, from: host?.key, to: host?.key });
  }
  const lines = items.filter((it) => it.connector);
  const attached = new Set(lines.flatMap((c) => [c.from, c.to]));
  const nodes = items.filter((it) => !it.connector && (attached.has(it.key) || it.stroked || !hasText(it.text)));
  const nodeKeys = new Set(nodes.map((n) => n.key));
  const connectors = lines.filter((c) => c.from && c.to && nodeKeys.has(c.from) && nodeKeys.has(c.to));
  if (!connectors.length) return null;
  let loose = lines.length - connectors.length;
  const texts = items.filter((it) => !it.connector && !nodeKeys.has(it.key));

  // Subgraphs: the nodes holding others; each node's parent is the smallest one holding it.
  const frames = nodes.filter((f) => nodes.some((n) => n !== f && contains(f.box, n.box)));
  /** @type {Map<Item, Item>} */
  const parent = new Map();
  for (const n of nodes) {
    const holders = frames.filter((f) => f !== n && contains(f.box, n.box)).sort((a, b) => a.box.w * a.box.h - b.box.w * b.box.h);
    if (holders.length) parent.set(n, holders[0]);
  }

  // Labels and titles, over every line: the label of a free one is its own, and goes with it.
  /** @type {Map<Item, Token[]>} */
  const labels = new Map();
  /** @type {Map<Item, Token[]>} */
  const titles = new Map();
  const lineBefore = (/** @type {Item} */ t) => {
    const before = items[items.indexOf(t) - 1];
    return before?.connector && !labels.has(before) ? before : undefined;
  };
  // First the labels that say whose they are. Two connectors of one name (an arrow copied in Word): the one just before.
  for (const t of texts) {
    const edge = labelledEdge(t);
    if (edge === undefined) continue;
    const owners = lines.filter((c) => baseName(c) === edge && !labels.has(c));
    const owner = owners.length === 1 ? owners[0] : owners.find((c) => c === lineBefore(t));
    if (owner) labels.set(owner, t.text);
    else loose++;
  }
  for (const t of texts) {
    if (labelledEdge(t) !== undefined) continue;
    const before = lineBefore(t);
    if (before) {
      labels.set(before, t.text);
      continue;
    }
    const tol = Math.max(t.box.h, 1);
    // A subgraph whose nodes were all deleted holds nothing any more: its title is still its own.
    const frame = nodes
      .filter((f) => !titles.has(f) && !hasText(f.text) && contains(f.box, t.box) && t.box.y - f.box.y <= tol)
      .sort((a, b) => a.box.w * a.box.h - b.box.w * b.box.h)[0];
    if (frame) {
      titles.set(frame, t.text);
      continue;
    }
    const c = centre(t.box);
    const near = lines.find(
      (k) => !labels.has(k) && c.x >= k.box.x - t.box.w && c.x <= k.box.x + k.box.w + t.box.w && c.y >= k.box.y - t.box.h && c.y <= k.box.y + k.box.h + t.box.h,
    );
    if (near) labels.set(near, t.text);
    else loose++;
  }

  // Ids: the shape's name without a trailing number when it is a free, valid id, else n1, n2…
  /** @type {Map<string, string>} */
  const ids = new Map();
  const used = new Set();
  for (const n of nodes) {
    const wanted = baseName(n);
    if (/^[\p{L}\p{N}_]+(?:-[\p{L}\p{N}_]+)*$/u.test(wanted) && !RESERVED_IDS.has(wanted) && !used.has(wanted)) {
      ids.set(n.key, wanted);
      used.add(wanted);
    }
  }
  let next = 1;
  for (const n of nodes) {
    if (ids.has(n.key)) continue;
    while (used.has(`n${next}`)) next++;
    ids.set(n.key, `n${next}`);
    used.add(`n${next}`);
  }
  const idOf = (/** @type {string | undefined} */ key) => /** @type {string} */ (ids.get(/** @type {string} */ (key)));

  // Direction: the way most edges between plain nodes clearly advance. In a TD layout every edge goes down a rank,
  // however far sideways a fan spreads; in LR every edge goes right. Counted, not summed: a cycle adds up to nothing.
  const byKey = new Map(nodes.map((n) => [n.key, n]));
  const plainBoxes = nodes.filter((n) => !frames.includes(n)).map((n) => n.box);
  const step = Math.min(...plainBoxes.map((b) => Math.min(b.w, b.h))) / 4;
  const runs = { TD: 0, LR: 0, BT: 0, RL: 0 };
  for (const c of connectors) {
    const a = byKey.get(/** @type {string} */ (c.from));
    const b = byKey.get(/** @type {string} */ (c.to));
    if (!a || !b || a === b || frames.includes(a) || frames.includes(b)) continue;
    const [p, q] = c.start !== 'none' && c.end === 'none' ? [centre(b.box), centre(a.box)] : [centre(a.box), centre(b.box)];
    if (q.y - p.y > step) runs.TD++;
    if (p.y - q.y > step) runs.BT++;
    if (q.x - p.x > step) runs.LR++;
    if (p.x - q.x > step) runs.RL++;
  }
  // The first of TD, LR, BT, RL with the most edges.
  const direction = /** @type {Array<keyof typeof runs>} */ (Object.keys(runs)).reduce((best, d) => (runs[d] > runs[best] ? d : best));

  // Colours: a style line for a node whose fill or border differs from most nodes'.
  const plainNodes = nodes.filter((n) => !frames.includes(n));
  const common = (/** @type {(n: Item) => string | undefined} */ pick) => {
    /** @type {Map<string | undefined, number>} */
    const counts = new Map();
    for (const n of plainNodes) counts.set(pick(n), (counts.get(pick(n)) ?? 0) + 1);
    return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
  };
  const usualFill = common((n) => n.fill);
  const usualStroke = common((n) => (n.stroked ? n.stroke : undefined));
  const border = median(plainNodes.filter((n) => n.stroked).map((n) => n.weight));

  /** @type {string[]} */
  const out = [`flowchart ${exact ? 'TD' : direction}`];
  const textOf = (/** @type {Item} */ n) => (hasText(n.text) ? n.text : titles.get(n) ?? []);
  /** @param {Item} n */
  const declaration = (n) => {
    const text = textOf(n);
    const label = flowLabel(text);
    const prst = SAME_SHAPE[/** @type {keyof typeof SAME_SHAPE} */ (n.prst ?? '')] ?? n.prst;
    const id = idOf(n.key);
    if ((prst === 'rect' || prst === undefined) && plain(text) === id && !text.some((t) => 'bold' in t || 'italic' in t)) return id;
    if (prst === 'roundRect') return `${id}("${label}")`;
    if (prst === 'flowChartTerminator') return `${id}(["${label}"])`;
    if (prst === 'parallelogram' && n.flipH) return `${id}[\\"${label}"\\]`;
    return flowchartNode(id, label, prst);
  };
  /** @param {Item | undefined} holder @param {string} indent */
  const declare = (holder, indent) => {
    for (const n of nodes.filter((m) => parent.get(m) === holder)) {
      if (frames.includes(n)) {
        const title = textOf(n);
        out.push(`${indent}subgraph ${idOf(n.key)}${hasText(title) ? ` ["${flowLabel(title)}"]` : ''}`);
        declare(n, `${indent}  `);
        out.push(`${indent}end`);
      } else {
        out.push(`${indent}${declaration(n)}`);
      }
    }
  };
  declare(undefined, '  ');
  for (const c of connectors) {
    const label = labels.get(c);
    const line = edgeLine(idOf(c.from), idOf(c.to), c.start, c.end, {
      dashed: c.dashed,
      thick: border !== undefined && c.weight > border * 1.5,
      invisible: !c.stroked,
    }, label && hasText(label) ? flowLabel(label, '"<>`|') : undefined);
    if (line === null) return null;
    out.push(`  ${line}`);
  }
  for (const n of plainNodes) {
    const parts = [
      ...((exact || n.fill !== usualFill) && n.fill ? [`fill:#${n.fill}`] : []),
      ...(n.stroked && (exact || n.stroke !== usualStroke) && n.stroke ? [`stroke:#${n.stroke}`] : []),
    ];
    if (parts.length) out.push(`  style ${idOf(n.key)} ${parts.join(',')}`);
  }
  return { source: out.join('\n'), loose };
}

/** The pieces of a canvas in either form, or null. @param {string} block @param {ConnectorRules} rules */
const canvasItems = (block, rules) => (block.includes('<wpc:wpc') ? drawingItems(block) : block.includes('<v:group') ? vmlItems(block, rules) : null);

/**
 * The shapes of a canvas by name, with what each says, for the diagrams whose shapes are named after the elements they
 * draw (`merge/element-edit.mjs`); undefined when it is no canvas this reads.
 * @param {string} block @param {ConnectorRules} rules
 * @returns {import('../merge/element-edit.mjs').ShapeText[] | undefined}
 */
export function canvasShapes(block, rules) {
  return canvasItems(block, rules)?.map(({ key, name, connector, box, text, stroked, from, to, start, end, dashed, leftwards }) => ({
    name,
    line: connector,
    id: key,
    box,
    ...(connector ? { from, to, start: start === 'arrow', end: end === 'arrow', dashed, leftwards } : { framed: stroked }),
    text: text.map((t) => ('break' in t ? '\n' : t.text)).join('').split('\n').map((l) => l.trim()).join('\n').trim(),
  }));
}

/**
 * Whether a canvas draws a class, state, ER or sequence diagram of this project, by its shapes' names. None of their own
 * lines is attached, so one that is was drawn in Word, and does not make the drawing a flowchart. The lines of a flowchart
 * are named `A--B`: one whose subgraph has such a name is still a flowchart.
 * @param {Item[]} items
 */
const drawsElements = (items) => isNamed(items) && !items.some((it) => it.connector && /^.+--.+$/.test(baseName(it)));

/**
 * The Mermaid source of a drawing block (a run's `w:drawing`, `w:pict` or `mc:AlternateContent`) when it is a canvas
 * of shapes and connectors that reads as a flowchart, else null.
 * @param {string} block The drawing's XML.
 * @param {ConnectorRules} rules The settings part's connector rules ({@link connectorRules}), for the VML form.
 * @param {{ looseEnds: number }} [report] Counts the connectors and labels left out because they are attached to
 *   nothing.
 * @param {{ exact?: boolean }} [options] `exact`: the form the merge compares, see {@link flowchartSource}.
 * @returns {string | null}
 */
export function mermaidFromCanvas(block, rules, report, options = {}) {
  const items = canvasItems(block, rules);
  const flowchart = items && !drawsElements(items) && flowchartSource(items, options.exact === true);
  if (!flowchart) return null;
  if (report) report.looseEnds += flowchart.loose;
  return flowchart.source;
}
