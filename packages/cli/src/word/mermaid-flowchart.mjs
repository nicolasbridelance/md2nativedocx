/**
 * A flowchart node written back as Mermaid, from the DrawingML preset of the box that draws it: shared by the readers
 * of our SmartArt (`word-smartart.mjs`) and of flowcharts drawn as shapes (`word-flowchart.mjs`).
 */

import { escapeMermaid } from './mermaid-text.mjs';

/** Mermaid flowchart syntax for each preset this project writes on a box (inverse of core's `PRST_BY_SHAPE`). */
const SHAPE_BY_PRST = Object.freeze({
  diamond: ['{', '}'],
  can: ['[(', ')]'],
  ellipse: ['((', '))'],
  hexagon: ['{{', '}}'],
  parallelogram: ['[/', '/]'],
  trapezoid: ['[/', '\\]'],
  flowChartManualOperation: ['[\\', '/]'],
  flowChartPredefinedProcess: ['[[', ']]'],
  homePlate: ['>', ']'],
});

/** Presets with no bracket syntax, by the `@{ shape: … }` name Mermaid and our parser both read. */
const SHAPE_NAME_BY_PRST = Object.freeze({
  flowChartDocument: 'doc',
  flowChartPunchedCard: 'card',
  flowChartDelay: 'delay',
  flowChartExtract: 'tri',
  flowChartMerge: 'flip-tri',
  flowChartInternalStorage: 'win-pane',
  flowChartCollate: 'hourglass',
  flowChartDisplay: 'curv-trap',
  lightningBolt: 'com-link',
  leftBrace: 'brace',
  rightBrace: 'brace-r',
  bracePair: 'braces',
  flowChartOr: 'cross-circ',
  flowChartSummingJunction: 'f-circ',
  flowChartPunchedTape: 'flag',
  flowChartMagneticDrum: 'h-cyl',
  flowChartMagneticDisk: 'lin-cyl',
  flowChartManualInput: 'sl-rect',
});

/**
 * A node declaration: `id` with its label in the syntax of the preset that draws it, a rectangle for a preset with
 * no Mermaid syntax (or none).
 * @param {string} id A valid Mermaid id.
 * @param {string} label The label, already escaped for a quoted Mermaid string.
 * @param {string} [prst] The DrawingML preset.
 */
export function flowchartNode(id, label, prst) {
  const quoted = `"${label}"`;
  const name = prst ? SHAPE_NAME_BY_PRST[/** @type {keyof typeof SHAPE_NAME_BY_PRST} */ (prst)] : undefined;
  if (name) return `${id}@{ shape: ${name}, label: ${quoted} }`;
  const [open, close] = (prst && SHAPE_BY_PRST[/** @type {keyof typeof SHAPE_BY_PRST} */ (prst)]) || ['[', ']'];
  return `${id}${open}${quoted}${close}`;
}

/**
 * Text of a box, as the readers take it out of Word: runs with their bold and italic, and line breaks.
 * @typedef {{ text: string, bold?: boolean, italic?: boolean } | { break: true }} Token
 */

/**
 * A flowchart label (inside `"…"`): bold, italic and line breaks as Mermaid's HTML tags, a single space when empty.
 * @param {Token[]} tokens
 * @param {string} [special] Characters written as Mermaid entities besides `#` and `&` (an edge label adds `|`).
 */
export function flowLabel(tokens, special = '"<>`') {
  const label = tokens
    .map((t) => {
      if ('break' in t) return '<br/>';
      const text = escapeMermaid(t.text, special);
      if (!text.trim()) return text;
      const open = (t.bold ? '<b>' : '') + (t.italic ? '<i>' : '');
      const close = (t.italic ? '</i>' : '') + (t.bold ? '</b>' : '');
      return open + text + close;
    })
    .join('')
    .replace(/^(<br\/>)+|(<br\/>)+$/g, '');
  return label.trim() ? label : ' ';
}
