/**
 * Callouts read back as GitHub alerts (TODO.md §5.2): a table in one of this project's callout styles
 * (`Callout Note`, `Callout Tip`… of the reference document, written by `packages/pandoc-filter/callouts.lua`)
 * becomes `> [!NOTE]` again, or `> [!NOTE] Title` when its title is not the default one, Obsidian's form,
 * instead of a two-row table.
 *
 * Pandoc does not give a table's style, so it is read from Word's XML first: {@link withCalloutMarkers} puts a
 * marker, a word found nowhere in the document, at the start of the title of each callout table, naming its
 * family; {@link withCallouts} then finds the marked tables in Pandoc's AST. The keyword written in the
 * Markdown (`info`, `danger`…) is not kept by the `.docx`: the family's own (`NOTE`, `CAUTION`…) comes back.
 */

import { elementEnd } from './mermaid-text.mjs';

/** @typedef {{ t: string, c?: any }} Node */

const FAMILIES = /** @type {const} */ (['note', 'tip', 'important', 'warning', 'caution']);
const STYLE = /<w:tblStyle w:val="Callout(Note|Tip|Important|Warning|Caution)"\s*\/>/g;

/**
 * The default titles of each family, in every language `callouts.lua` writes (its `CALLOUT_TITLES`, kept in
 * step by hand: a title found here is the default one, and is not written back).
 * @type {Record<string, string[]>}
 */
const DEFAULT_TITLES = {
  note: ['Note', 'Remarque', 'Hinweis', 'Nota', 'Примечание', '注意'],
  tip: ['Tip', 'Conseil', 'Tipp', 'Consejo', 'Совет', '提示'],
  important: ['Important', 'Wichtig', 'Importante', 'Важно', '重要'],
  warning: ['Warning', 'Avertissement', 'Warnung', 'Advertencia', 'Предупреждение', '警告'],
  caution: ['Caution', 'Attention', 'Vorsicht', 'Precaución', 'Осторожно', '小心'],
};

/**
 * `document.xml` with a marker at the start of the first text of each callout table's title row, and the
 * marker's prefix (`<prefix><family>Z`). A callout whose title row holds no text is left a table.
 * @param {string} xml @returns {{ xml: string, prefix: string }}
 */
export function withCalloutMarkers(xml) {
  let prefix = 'MDNDXCALLOUT';
  while (xml.includes(prefix)) prefix += 'X';
  let out = '';
  let at = 0;
  for (const m of xml.matchAll(STYLE)) {
    const tableStart = xml.lastIndexOf('<w:tbl>', m.index);
    const rowEnd = xml.indexOf('</w:tr>', m.index);
    if (tableStart < 0 || rowEnd < 0 || tableStart < at || elementEnd(xml, 'w:tbl', tableStart) < m.index) continue;
    const text = /<w:t(?:\s[^>]*)?>/g;
    text.lastIndex = m.index;
    const t = text.exec(xml);
    if (!t || t.index > rowEnd) continue;
    const insertAt = t.index + t[0].length;
    out += xml.slice(at, insertAt) + `${prefix}${(m[1] ?? '').toLowerCase()}Z`;
    at = insertAt;
  }
  return { xml: out + xml.slice(at), prefix };
}

/** @param {Node[]} inlines */
const plainText = (inlines) => inlines.map((i) => (i.t === 'Str' ? i.c : i.t === 'Space' ? ' ' : '\u0000')).join('');
/** @param {Node | undefined} el */
const isBlank = (el) => el?.t === 'Space' || el?.t === 'SoftBreak' || el?.t === 'LineBreak';

/**
 * Every row of a Pandoc table, head, bodies and foot, in order.
 * @param {any[]} table The `c` of a `Table`. @returns {any[]}
 */
function rowsOf(table) {
  const [, , , head, bodies, foot] = table;
  return [...head[1], ...bodies.flatMap((/** @type {any[]} */ body) => [...body[2], ...body[3]]), ...foot[1]];
}

/**
 * The alert a marked callout table becomes, or `null` when the table is not one.
 * @param {any[]} table @param {RegExp} marker @returns {Node | null}
 */
function calloutOf(table, marker) {
  const rows = rowsOf(table);
  const titleBlocks = /** @type {Node[]} */ (rows[0]?.[1]?.[0]?.[4] ?? []);
  const first = titleBlocks[0];
  if (!first || (first.t !== 'Para' && first.t !== 'Plain')) return null;
  const inlines = /** @type {Node[]} */ ([...first.c]);
  const lead = inlines[0];
  const m = lead?.t === 'Str' ? marker.exec(lead.c) : null;
  if (!m) return null;
  const family = m[1] ?? 'note';
  const rest = lead.c.slice(m[0].length);
  if (rest) inlines[0] = { t: 'Str', c: rest };
  else inlines.shift();
  while (isBlank(inlines[0])) inlines.shift();
  while (isBlank(inlines[inlines.length - 1])) inlines.pop();
  const title = DEFAULT_TITLES[family]?.includes(plainText(inlines)) ? [] : inlines;

  const body = [...titleBlocks.slice(1), ...rows.slice(1).flatMap((row) => row[1].flatMap((/** @type {any[]} */ cell) => cell[4]))];
  // The marker line, as raw Markdown so that the writer neither escapes its brackets nor reads it as a link; the
  // title goes through the writer like any text. A line break written raw keeps the body on the next line of the
  // same quote, `> [!NOTE]` / `> body`, as GitHub and Obsidian write it.
  /** @type {Node[]} */
  const head = [{ t: 'RawInline', c: ['gfm', `[!${family.toUpperCase()}]${title.length ? ' ' : ''}`] }, ...title];
  const opening = body[0];
  if (opening && (opening.t === 'Para' || opening.t === 'Plain')) {
    return { t: 'BlockQuote', c: [{ t: 'Para', c: [...head, { t: 'RawInline', c: ['gfm', '\n'] }, ...opening.c] }, ...body.slice(1)] };
  }
  return { t: 'BlockQuote', c: [{ t: 'Para', c: head }, ...body] };
}

/**
 * The Pandoc AST with each table {@link withCalloutMarkers} marked written as a GitHub alert.
 * @param {unknown} node @param {string} prefix @returns {unknown}
 */
export function withCallouts(node, prefix) {
  const marker = new RegExp(`^${prefix}(${FAMILIES.join('|')})Z`);
  const anywhere = new RegExp(`${prefix}(?:${FAMILIES.join('|')})Z`, 'g');
  /** @param {unknown} n @returns {unknown} */
  const walk = (n) => {
    if (Array.isArray(n)) return n.map(walk);
    if (!n || typeof n !== 'object') return n;
    const el = /** @type {Node} */ (n);
    if (el.t === 'Table') {
      const callout = calloutOf(el.c, marker);
      if (callout) return walk(callout);
    }
    // A marker in a table this could not read as a callout (Word moved its title) is dropped; the table stays.
    if (el.t === 'Str' && typeof el.c === 'string' && el.c.includes(prefix)) return { t: 'Str', c: el.c.replace(anywhere, '') };
    for (const key of Object.keys(el)) /** @type {any} */ (el)[key] = walk(/** @type {any} */ (el)[key]);
    return el;
  };
  return walk(node);
}
