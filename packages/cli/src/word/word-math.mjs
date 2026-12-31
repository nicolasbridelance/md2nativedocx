/**
 * Equations of a Word document: the columns of a matrix, which Pandoc does not read, and inline equations, written `$…$` in the Markdown.
 *
 * Pandoc's `gfm` writer gives `$…$` up to some version and GitHub's own `` $`…`$ `` in later ones (seen with 3.14).
 * Written here instead: the same Markdown whatever Pandoc runs, the form people type (so an equation nobody touched
 * comes back as it was), and the one every Markdown reader with mathematics knows.
 */

/** @typedef {{ t?: string, c?: any }} Node */

/** The most columns looked at in a matrix: far above what an equation has. */
const MAX_COLUMNS = 64;

/** The alignment of each column, one letter each as in TeX's `array`. @param {string} properties `m:mPr` */
function columnsOf(properties) {
  let columns = '';
  for (const column of properties.split('<m:mcPr>').slice(1)) {
    const side = /<m:mcJc\s+m:val="(left|right)"/.exec(column)?.[1];
    const count = Number(/<m:count\s+m:val="(\d{1,3})"/.exec(column)?.[1] ?? 1);
    columns += (side === 'left' ? 'l' : side === 'right' ? 'r' : 'c').repeat(count);
    if (columns.length > MAX_COLUMNS) return '';
  }
  return columns;
}

/**
 * Word's XML with a marker (`<prefix><columns>Z`) in the first cell of each matrix that has a column aligned left or
 * right, and the marker's prefix (`''` when there is none): Pandoc reads every matrix as centred.
 * @param {string} xml @returns {{ xml: string, prefix: string }}
 */
export function withMatrixMarkers(xml) {
  let prefix = 'MDNDXCOLS';
  while (xml.includes(prefix)) prefix += 'X';
  let out = '';
  let at = 0;
  // From one `<m:mPr>` to the next, so that each character is looked at once, whatever the document holds.
  for (let from = xml.indexOf('<m:mPr>'); from >= 0; ) {
    const next = xml.indexOf('<m:mPr>', from + 1);
    const matrix = xml.slice(from, next < 0 ? undefined : next);
    const start = from;
    from = next;
    const end = matrix.indexOf('</m:mPr>');
    const columns = end < 0 ? '' : columnsOf(matrix.slice(0, end));
    if (!/[lr]/.test(columns)) continue;
    const cell = /^<\/m:mPr>\s*<m:mr>\s*<m:e(\/?)>/.exec(matrix.slice(end));
    if (!cell) continue;
    const place = start + end + cell[0].length;
    const run = `<m:r><m:rPr><m:nor/></m:rPr><m:t>${prefix}${columns}Z</m:t></m:r>`;
    out += cell[1] ? `${xml.slice(at, place - 2)}>${run}</m:e>` : xml.slice(at, place) + run;
    at = place;
  }
  return at === 0 ? { xml, prefix: '' } : { xml: out + xml.slice(at), prefix };
}

/** What `array` needs around it to be each of the matrices with brackets. @type {Record<string, [string, string]>} */
const BRACKETS = { p: ['(', ')'], b: ['[', ']'], B: ['\\{', '\\}'], v: ['|', '|'], V: ['\\|', '\\|'] };

/**
 * The TeX of an equation with the columns of its matrices, read from their markers.
 * @param {string} tex @param {string} prefix
 */
function withColumns(tex, prefix) {
  const marker = new RegExp(`^\\s*\\\\text\\{${prefix}([lcr]+)Z\\} ?`);
  /** @type {Array<{ at: number, length: number, text: string }>} */
  const edits = [];
  /** @type {Array<{ at: number, length: number, kind: string, columns?: string, marked: number }>} */
  const open = [];
  for (const m of tex.matchAll(/\\(begin|end)\{([pbBvV]?)matrix\}/g)) {
    const after = m.index + m[0].length;
    if (m[1] === 'begin') {
      const found = marker.exec(tex.slice(after, after + prefix.length + MAX_COLUMNS + 40));
      open.push({ at: m.index, length: m[0].length, kind: m[2], columns: found?.[1], marked: found?.[0].length ?? 0 });
      continue;
    }
    const start = open.pop();
    if (!start?.columns) continue;
    const { columns } = start;
    const first = start.at + start.length + start.marked;
    // `cases` is, for Word, a matrix aligned left after a brace that nothing closes.
    const brace = /\\left\\\{\s*$/.exec(tex.slice(Math.max(0, start.at - 20), start.at));
    const closed = /^\s*\\right\./.exec(tex.slice(after, after + 20));
    if (start.kind === '' && brace && closed && /^ll?$/.test(columns)) {
      const from = start.at - brace[0].length;
      edits.push({ at: from, length: first - from, text: '\\begin{cases}\n' });
      edits.push({ at: m.index, length: m[0].length + closed[0].length, text: '\\end{cases}' });
      continue;
    }
    const [left, right] = BRACKETS[start.kind] ?? [];
    edits.push({ at: start.at, length: first - start.at, text: `${left ? `\\left${left} ` : ''}\\begin{array}{${columns}}\n` });
    edits.push({ at: m.index, length: m[0].length, text: `\\end{array}${right ? ` \\right${right}` : ''}` });
  }
  let out = '';
  let at = 0;
  for (const edit of edits.sort((a, b) => a.at - b.at)) {
    out += tex.slice(at, edit.at) + edit.text;
    at = edit.at + edit.length;
  }
  // Whatever Pandoc made of a matrix, no marker reaches the Markdown.
  return (out + tex.slice(at)).replace(new RegExp(`\\\\text\\{${prefix}[lcr]+Z\\}|${prefix}[lcr]+Z`, 'g'), '');
}

/**
 * Pandoc's tree with the columns of each matrix as Word aligns them: `cases`, or `array`.
 * @template T
 * @param {T} node @param {string} prefix From {@link withMatrixMarkers}.
 * @returns {T}
 */
export function withMatrixColumns(node, prefix) {
  if (!prefix || !node || typeof node !== 'object') return node;
  if (Array.isArray(node)) return /** @type {T} */ (/** @type {unknown} */ (node.map((item) => withMatrixColumns(item, prefix))));
  const { t, c } = /** @type {Node} */ (node);
  if (t === 'Math') return /** @type {T} */ (/** @type {unknown} */ ({ t, c: [c[0], withColumns(c[1], prefix)] }));
  return /** @type {T} */ (Object.fromEntries(Object.entries(node).map(([key, value]) => [key, withMatrixColumns(value, prefix)])));
}

/**
 * The TeX between two `$`, or null when that would not be read back as the same equation.
 * @param {string} tex @param {boolean} inTable
 */
function dollarMath(tex, inTable) {
  let text = tex.replace(/\s+/g, ' ').trim();
  if (!text || text.includes('$')) return null;
  // A final `\ ` (a space in TeX) has lost its space: a lone backslash would escape the closing `$`.
  if ((/\\+$/.exec(text)?.[0].length ?? 0) % 2 === 1) text += ' {}';
  // A `|` would end the table's cell. Same signs in TeX: `|` is \vert, `\|` is \Vert.
  if (inTable) text = text.replace(/\\[\s\S]|\|/g, (m) => (m === '|' ? '\\vert ' : m === '\\|' ? '\\Vert ' : m)).trim();
  return `$${text}$`;
}

/**
 * The zero-width space Pandoc writes after an equation that ends a paragraph, so that Word keeps it in the line: no text.
 * @param {Node} item @param {Node | undefined} before
 */
const isSpacer = (item, before) => item?.t === 'Str' && item.c === '\u200b' && before?.t === 'Math';

/**
 * Each inline `Math` of a Pandoc AST as raw Markdown. After every pass that reads the AST, before Pandoc writes it.
 * @template T
 * @param {T} node @param {boolean} [inTable]
 * @returns {T}
 */
export function withDollarMath(node, inTable = false) {
  if (Array.isArray(node)) {
    return /** @type {T} */ (/** @type {unknown} */ (node.filter((item, i) => !isSpacer(item, node[i - 1])).map((item, i, items) => {
      if (item?.t !== 'Math' || item.c[0]?.t !== 'InlineMath') return withDollarMath(item, inTable);
      // `$x$2` is money to Pandoc, not an equation: its own writer decides there.
      const next = items[i + 1];
      const text = next?.t === 'Str' && /^\d/.test(next.c) ? null : dollarMath(item.c[1], inTable);
      return text === null ? item : { t: 'RawInline', c: ['gfm', text] };
    })));
  }
  if (!node || typeof node !== 'object') return node;
  const inside = inTable || /** @type {Node} */ (node).t === 'Table';
  return /** @type {T} */ (Object.fromEntries(Object.entries(node).map(([key, value]) => [key, withDollarMath(value, inside)])));
}
