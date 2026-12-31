/**
 * Word's edits merged into the Markdown the document was made from (ADR 0015).
 *
 * Three readings, all by this project's own pipeline: `base`, the author's Markdown converted and read back;
 * `marked`, the same with a marker between its blocks, which says what lines each block of `base` comes from; and
 * `theirs`, the edited document. `base` → `theirs` is what the person did in Word. A block they left alone keeps the
 * author's text to the character; a changed one is edited in place (`text-merge.mjs`, `flowchart-edit.mjs`).
 *
 * The result is then converted and read back in its turn, and compared with the edited document: whatever still
 * differs is reported. So a change that could not be carried, or that came out otherwise, is never silent.
 */

import { convert, ConversionError } from '../convert.mjs';
import { pandocRunner, readDocx } from '../docxToMarkdown.mjs';
import { drawingChanges } from './flowchart-changes.mjs';
import { mergeDiagram } from './flowchart-edit.mjs';
import { isFlowchart } from './flowchart-scan.mjs';
import { saysTheSame } from './element-edit.mjs';
import { diagramFences, frontMatterOf, markdownBlocks } from './markdown-blocks.mjs';
import { gridTables } from './grid-table.mjs';
import { pipeSources } from './pipe-table.mjs';
import { mergeTable, pipeTables, tableFences, tableOf, tableText } from './table-merge.mjs';
import { CELL_SPAN, CELL_TALL, CELL_WIDE } from '../word/word-table-cells.mjs';
import { captionUnder, comparable, readingOf, renamed } from './reading.mjs';
import { RICH, diff, mergeText, pairInPlace, pairTexts } from './text-merge.mjs';

/**
 * @typedef {import('./markdown-blocks.mjs').Block} Block
 * @typedef {import('./markdown-blocks.mjs').DiagramFence} DiagramFence
 * @typedef {import('./reading.mjs').Reading} Reading
 * @typedef {import('./table-merge.mjs').TableMerge} TableMerge
 * @typedef {{ line?: number, message: string }} MergeMessage `line`: in the author's file, from 1.
 * @typedef {{ start: number, end: number, line: number, base: number[] }} Unit Blocks of the source that Pandoc reads
 *   together, as offsets, and the blocks of `base` they make (none for a comment or a link definition).
 * @typedef {{ markdown: string, applied: number, warnings: MergeMessage[], notes: MergeMessage[] }} MergeResult
 *   `applied`: changes carried; `warnings`: what is not in the result; `notes`: what was taken out of it.
 */

/** Below this share of the document's blocks found in the edited one, they are not two states of one document (D5). */
const SAME_DOCUMENT = 0.5;

/** A text short enough for a message, on one line. @param {string} text */
function excerpt(text) {
  const line = text.replace(/\s+/g, ' ').trim();
  return line.length > 120 ? `${line.slice(0, 117)}…` : line;
}

/** A word that starts like this is nowhere in the texts. @param {string} stem @param {string[]} texts */
function freshWord(stem, texts) {
  while (texts.some((t) => t.includes(stem))) stem += 'X';
  return stem;
}

/**
 * Which blocks of the source each block of `base` comes from.
 * @param {Block[]} source @param {string[]} marked The marked document's blocks. @param {string[]} base
 * @param {string} marker
 * @returns {{ units: Unit[], unitOf: Int32Array }} `unitOf`: for each block of `base`, its unit, or -1 for one that comes
 *   from no line (the bibliography).
 */
function tieToLines(source, marked, base, marker) {
  const n = source.length;
  // Between two markers found at the top level, the blocks come from the source blocks between them.
  /** @type {Array<{ text: string, from: number, to: number }>} */
  const owned = [];
  let from = 0;
  let pending = 0;
  for (const text of marked) {
    const index = text.startsWith(marker) && text.endsWith('Z') ? Number(text.slice(marker.length, -1)) : Number.NaN;
    if (Number.isInteger(index)) {
      for (; pending < owned.length; pending++) owned[pending].to = Math.max(from, index - 1);
      from = index;
    } else owned.push({ text, from, to: n });
  }
  const hunks = diff(owned.map((o) => o.text), base);
  if (!hunks) throw new ConversionError('the Markdown reads too differently once cut into blocks to be merged', { stage: 'setup' });
  const lo = new Int32Array(base.length);
  const hi = new Int32Array(base.length);
  let a = 0;
  let b = 0;
  for (const h of [...hunks, { aStart: owned.length, aEnd: owned.length, bStart: base.length, bEnd: base.length }]) {
    for (; b < h.bStart; a++, b++) [lo[b], hi[b]] = [owned[a].from, owned[a].to];
    // The markers changed how these were read: one unit for all the lines they come from.
    const range = owned.slice(h.aStart, h.aEnd);
    const first = range.length > 0 ? Math.min(...range.map((o) => o.from)) : (hi[b - 1] ?? 0);
    const last = range.length > 0 ? Math.max(...range.map((o) => o.to)) : first;
    for (; b < h.bEnd; b++) [lo[b], hi[b]] = [first, last];
    a = h.aEnd;
  }
  /** Source block → the first block of its unit. */
  const head = Int32Array.from({ length: n + 1 }, (_, i) => i);
  for (let j = 0; j < base.length; j++) for (let i = lo[j] + 1; i <= Math.min(hi[j], n - 1); i++) head[i] = Math.min(head[i], head[lo[j]]);
  for (let i = 1; i < n; i++) if (head[i] < i) head[i] = head[head[i]];
  /** @type {Unit[]} */
  const units = [];
  const unitAt = new Int32Array(n + 1).fill(-1);
  for (let i = 0; i < n; i++) {
    if (head[i] === i) units.push({ start: source[i].start, end: source[i].end, line: source[i].line, base: [] });
    else units[units.length - 1].end = source[i].end;
    unitAt[i] = units.length - 1;
  }
  const unitOf = Int32Array.from(base, (_, j) => unitAt[Math.min(lo[j], n)]);
  unitOf.forEach((u, j) => u >= 0 && units[u].base.push(j));
  return { units, unitOf };
}

/**
 * Which block of `a` each one of `b` is, or -1. A table rewritten beyond recognition, a column deleted, is still that
 * table when it is the only one left between the same two blocks: taken for a new one, its diagrams would be lost.
 * @param {string[]} a @param {string[]} b
 */
function pairBlocks(a, b) {
  const pairs = pairTexts(a, b);
  for (let j = 0, next = 0; j < b.length; j = next + 1) {
    for (next = j; next < b.length && pairs[next] < 0; ) next++;
    const from = j === 0 ? 0 : pairs[j - 1] + 1;
    const was = a.slice(from, next < b.length ? pairs[next] : a.length).flatMap((t, i) => (pipeTables(t).length > 0 ? [from + i] : []));
    const is = b.slice(j, next).flatMap((t, i) => (pipeTables(t).length > 0 ? [j + i] : []));
    if (was.length === 1 && is.length === 1) pairs[is[0]] = was[0];
  }
  return pairs;
}

/** Which drawing of `base` each one of `theirs` is, or -1. @param {Reading} base @param {Reading} theirs */
function pairDrawings(base, theirs) {
  const [a, b] = [base, theirs].map((r) => r.drawings.map((d) => d.exact));
  const pairs = pairInPlace(a, b);
  // One moved, a table's column with it, is still the author's.
  b.forEach((exact, j) => {
    if (pairs[j] < 0) pairs[j] = a.findIndex((t, i) => t === exact && !pairs.includes(i));
  });
  return pairs;
}

/**
 * Which footnote of `base` each one of `theirs` is, or -1: by its text, else, rewritten, by the place of its mark.
 * @param {Reading} base @param {Reading} theirs
 */
function pairNotes(base, theirs) {
  const pairs = pairTexts(base.notes, theirs.notes);
  const taken = new Set(pairs);
  const [a, b] = [base, theirs].map((r) => r.blocks.map((t) => comparable(t, r.drawings)));
  const marksOf = (/** @type {string} */ block) => [...block.matchAll(/\[\^(\d+)\]/g)].map((m) => Number(m[1]) - 1);
  pairTexts(a, b).forEach((i, j) => {
    const [was, is] = i < 0 ? [[], []] : [marksOf(base.blocks[i]), marksOf(theirs.blocks[j])];
    if (was.length !== is.length) return;
    is.forEach((n, k) => {
      if (pairs[n] >= 0 || taken.has(was[k])) return;
      pairs[n] = was[k];
      taken.add(was[k]);
    });
  });
  return pairs;
}

/**
 * The author's footnotes: the label of each mark, in the order they come (an inline note, `^[…]`, has none), and
 * where each definition is.
 * @param {string} text @param {Block[]} blocks
 */
function sourceNotes(text, blocks) {
  /** @type {Map<string, { start: number, end: number, text: string, line: number }>} */
  const definitions = new Map();
  /** @type {Array<string | undefined>} */
  const marks = [];
  for (const block of blocks) {
    const starts = /^\[\^/.test(block.text) ? [...block.text.matchAll(/^\[\^([^\]\s]+)\]:/gm)] : [];
    starts.forEach((m, i) => {
      const end = starts[i + 1]?.index ?? block.text.length;
      const own = block.text.slice(m.index, end).trimEnd();
      const start = block.start + m.index;
      definitions.set(m[1], { start, end: start + own.length, text: own, line: block.line + block.text.slice(0, m.index).split('\n').length - 1 });
    });
    if (starts.length > 0) continue;
    const prose = block.text.replace(/^([ \t>]*)(`{3,}|~{3,})[\s\S]*?^\1\2[^\n]*$|(`+)[^`][\s\S]*?\3/gm, '');
    for (const m of prose.matchAll(/(?<!\\)(?:\[\^([^\]\s]+)\]|\^\[)/g)) marks.push(m[1]);
  }
  return { definitions, marks };
}

/** The top-level entries of a YAML block, each with its lines. @param {string} front */
function frontEntries(front) {
  /** @type {Map<string, { start: number, end: number, text: string }>} */
  const entries = new Map();
  const keys = [...front.matchAll(/^([\w-]+)[ \t]*:/gm)];
  const close = front.search(/^(?:---|\.\.\.)[ \t]*\n?$(?![\s\S])/m);
  keys.forEach((m, i) => {
    const end = keys[i + 1]?.index ?? (close < 0 ? front.length : close);
    entries.set(m[1], { start: m.index, end, text: front.slice(m.index, end).trimEnd() });
  });
  return entries;
}

/** An entry on one line, a list as `[a, b]`, to be copied from a message. @param {string} entry */
function oneLine(entry) {
  const items = [...entry.matchAll(/^- (.*)$/gm)].map(([, item]) => (/^["']/.test(item) || !/[,[\]{}]/.test(item) ? item || '""' : JSON.stringify(item)));
  return items.length > 0 ? `${entry.slice(0, entry.indexOf(':'))}: [${items.join(', ')}]` : entry;
}

/** What the header and footer say, as front matter. */
const HEADER_KEYS = new Set(['headertext', 'footertext', 'page-numbering']);

/**
 * The author's front matter with the changes of the title block, the header and the footer.
 *
 * A header the Markdown does not ask for is reported, not carried: it may have been typed in Word, but also come from
 * the template or the page number setting the document was made with, which the merge is not told.
 * @param {string} front @param {Reading} base @param {Reading} theirs @param {MergeMessage[]} warnings @param {MergeMessage[]} notes
 * @returns {{ front: string, applied: number, kept: Set<string> }} `kept`: the entries left as they were, reported.
 */
function mergeFront(front, base, theirs, warnings, notes) {
  const [was, is] = [frontEntries(base.front), frontEntries(theirs.front)];
  const unreadable = theirs.headersLeft > base.headersLeft;
  if (unreadable) warnings.push({ message: 'a header or footer of the Word document holds more than one line of text and a page number, or changes from one section to another: it is not in the Markdown' });
  let out = front;
  let applied = 0;
  /** @type {Set<string>} */
  const kept = new Set();
  for (const key of new Set([...was.keys(), ...is.keys()])) {
    const [before, after] = [was.get(key)?.text, is.get(key)?.text];
    if (before === after) continue;
    const own = frontEntries(out).get(key);
    if (HEADER_KEYS.has(key) && before === undefined) {
      const found = `the Word document has a ${key === 'headertext' ? 'header' : key === 'footertext' ? 'footer' : 'page number'} the Markdown does not ask for; to keep it, write in the front matter: ${oneLine(after ?? '')}`;
      (key === 'page-numbering' ? notes : warnings).push({ message: found });
      kept.add(key);
      continue;
    }
    // Not deleted but replaced by one no key can say, reported above: the author's own is the closest there is.
    if (HEADER_KEYS.has(key) && after === undefined && unreadable) {
      kept.add(key);
      continue;
    }
    const single = [before, after, own?.text].every((t) => t === undefined || (!t.includes('\n') && !/:\s*[[{|>]/.test(t)));
    if (!single || (before !== undefined && !own)) {
      warnings.push({ line: own ? front.slice(0, front.indexOf(own.text)).split('\n').length : 1, message: `the ${key} was changed in Word and is kept as it was; Word says: ${excerpt(oneLine(after ?? '(nothing)'))}` });
      kept.add(key);
      continue;
    }
    // In the author's own quotes and apostrophes when the edit has a place there.
    const merged = own && before !== undefined && after !== undefined ? mergeText(own.text, before, after) : undefined;
    const now = merged && merged.conflicts.length === 0 ? merged.text : after;
    if (own) out = out.slice(0, own.start) + (now === undefined ? '' : `${now}\n`) + out.slice(own.end);
    else if (out) out = out.replace(/(?:---|\.\.\.)[ \t]*\n?$/, (close) => `${after}\n${close}`);
    else out = `---\n${after}\n---\n\n`;
    applied++;
  }
  return { front: out, applied, kept };
}

/**
 * What a Markdown makes Pandoc read besides itself: images, bibliographies and styles, raw Word XML.
 * @param {ReturnType<typeof pandocRunner>} pandoc @param {string} markdown
 */
function outsideReferences(pandoc, markdown) {
  const ast = JSON.parse(pandoc({ from: 'markdown', to: 'json' }, markdown).stdout);
  /** @type {Set<string>} */
  const found = new Set();
  for (const key of ['bibliography', 'csl', 'citation-style', 'citation-abbreviations']) if (ast.meta[key]) found.add(`${key} ${JSON.stringify(ast.meta[key])}`);
  /** @param {any} n */
  const walk = (n) => {
    if (Array.isArray(n)) n.forEach(walk);
    else if (n && typeof n === 'object') {
      if (n.t === 'Image') found.add(`image ${n.c[2][0]}`);
      if (n.t === 'RawBlock' || n.t === 'RawInline') found.add(`raw ${n.c.join(' ')}`);
      Object.values(n).forEach(walk);
    }
  };
  walk(ast);
  return found;
}

/**
 * @param {string} original The Markdown the document was made from.
 * @param {Uint8Array | { path: string }} edited The document, edited in Word.
 * @param {import('../convert.d.mts').ConvertOptions & { allowLarge?: boolean }} [options] Those of the conversion the
 *   document came from, as far as they change what it says (language, bibliography); `allowLarge` as for
 *   `docxToMarkdown()`.
 * @returns {Promise<MergeResult>}
 * @throws {ConversionError} When either cannot be read, or the document was not made from this Markdown.
 */
export async function mergeWordEdits(original, edited, options = {}) {
  const { allowLarge, ...convertOptions } = options;
  const reading = { merge: true, allowLarge, pandocBin: options.pandocBin, timeoutMs: options.timeoutMs };
  const bom = original.startsWith('\uFEFF') ? '\uFEFF' : '';
  const crlf = original.includes('\r\n');
  const text = original.slice(bom.length).replace(/\r\n/g, '\n');
  const front = frontMatterOf(text);
  const source = markdownBlocks(text, front.length);

  const word = await readDocx(edited, reading);
  const theirs = readingOf(word);
  // The same kind of drawings as the edited document: SmartArt and charts only if it has some (D5).
  const sameKind = {
    ...convertOptions,
    format: /** @type {const} */ ('docx'),
    toc: false,
    smartArt: theirs.drawings.some((d) => d.kind === 'smartart'),
    nativeCharts: theirs.drawings.some((d) => d.kind === 'chart') ? (options.nativeCharts === false ? true : options.nativeCharts) : false,
  };
  const readBack = async (/** @type {string} */ markdown, /** @type {import('../convert.d.mts').ConvertOptions} */ how = sameKind) =>
    readingOf(await readDocx((await convert(markdown, how)).document, { ...reading, allowLarge: true }));
  const marker = freshWord('MDNDXBLOCK', [text]);
  const [base, marked] = await Promise.all([
    readBack(text),
    readBack(`${front}\n${source.map((b, i) => `${marker}${i}Z\n\n${b.text}\n\n`).join('')}${marker}${source.length}Z\n`),
  ]);

  /** @type {MergeMessage[]} */
  const warnings = [];
  /** @type {MergeMessage[]} */
  const notes = [];
  let applied = 0;
  if (word.report.looseEnds > 0) notes.push({ message: `${word.report.looseEnds} arrow(s) or arrow label(s) attached to nothing in Word, left out of their diagram` });

  // Drawings: one token for a diagram in the three readings, whatever was done to it.
  const token = freshWord('MDNDXDRAWING', [text, word.markdown]);
  const drawingPairs = pairDrawings(base, theirs);
  const ours = new Map(base.drawings.map((d, i) => [d.token, `${token}${i}Z`]));
  const inMarked = new Map(marked.drawings.map((d, i) => [d.token, `${token}${i}Z`]));
  const inTheirs = new Map(theirs.drawings.map((d, i) => [d.token, drawingPairs[i] >= 0 ? `${token}${drawingPairs[i]}Z` : `${token}NEW${i}Z`]));
  const baseBlocks = base.blocks.map((t) => renamed(t, { drawing: ours }));
  const { units, unitOf } = tieToLines(source, marked.blocks.map((t) => renamed(t, { drawing: inMarked })), baseBlocks, marker);

  // Each diagram's fence in the source, its merged source and how its place is written while the text is merged.
  /** @type {Map<string, { fence: DiagramFence, line: number, text: string, problems: string[], key: number }>} */
  const fences = new Map();
  /** @type {Map<string, string>} */
  const labels = new Map();
  // Each grid table, whose cells are merged one by one: its place in the text is one word too.
  /** @type {Map<string, TableMerge>} */
  const tables = new Map();
  const tableToken = freshWord('MDNDXTABLE', [text, word.markdown]);
  /** @type {Set<number>} Units with a grid table that cannot be taken apart. */
  const irregular = new Set();
  const masked = units.map((unit, u) => {
    const own = text.slice(unit.start, unit.end);
    const found = gridTables(own);
    if (found.irregular) irregular.add(u);
    const grids = found.grids.map((grid) => tableOf(grid, own, unit.line));
    /** @type {Array<{ at: number, fence: DiagramFence, line: number, cells?: string[], column?: number }>} In the document's order. */
    const inSource = [
      ...diagramFences(own).map((fence) => ({ at: fence.start, fence, line: unit.line + fence.line })),
      ...grids.flatMap((table) => tableFences(table).map((f) => ({ at: table.grid.start, ...f }))),
    ].sort((x, y) => x.at - y.at);
    const inBase = unit.base.flatMap((j) => baseBlocks[j].match(new RegExp(`${token}\\d+Z`, 'g')) ?? []);
    const tied = inSource.length === inBase.length;
    /** @type {Array<{ start: number, end: number, text: string }>} */
    const places = grids.map((table) => {
      const name = `${tableToken}${tables.size}Z`;
      tables.set(name, table);
      return { start: table.grid.start, end: table.grid.end, text: name };
    });
    // From the last, so that the places of those before it in the same cell stay right.
    for (let i = inSource.length - 1; i >= 0; i--) {
      const { fence, line, cells, column } = inSource[i];
      const name = tied ? inBase[i] : `${token}U${u}N${i}Z`;
      const key = tied ? Number(name.slice(token.length, -1)) : -1;
      fences.set(name, { fence, line, text: fence.open + fence.body + fence.close, problems: [], key });
      if (cells && column !== undefined) {
        cells[column] = cells[column].slice(0, fence.start) + name + cells[column].slice(fence.end);
        continue;
      }
      places.push({ start: fence.start, end: fence.end, text: name + (fence.caption === undefined ? '' : captionUnder(fence.caption, fence.label)) });
      const index = new RegExp(`${name}\\n\\n: [^\\n]*\\{#fig:md2n-(\\d+)\\}`).exec(unit.base.map((j) => baseBlocks[j]).join('\n\n'))?.[1];
      if (fence.label && index) labels.set(`fig${index}`, fence.label);
    }
    let out = own;
    for (const p of places.sort((x, y) => y.start - x.start)) out = out.slice(0, p.start) + p.text + out.slice(p.end);
    const tableLabels = [...own.matchAll(/\{#(tbl[:-][^\s}]+)/g)].map((m) => m[1].replace('tbl-', 'tbl:'));
    const numbered = unit.base.flatMap((j) => [...baseBlocks[j].matchAll(/\{#tbl:md2n-(\d+)\}/g)].map((m) => m[1]));
    if (tableLabels.length === numbered.length) numbered.forEach((index, i) => labels.set(`tbl${index}`, tableLabels[i]));
    return out;
  });

  // Footnotes: the author's labels for Word's numbers, new ones for the notes added.
  const { definitions, marks } = sourceNotes(text, source);
  const noteLabels = marks.length === base.notes.length ? marks : [];
  const notePairs = pairNotes(base, theirs);
  const takenNotes = new Set([...definitions.keys(), ...marks]);
  const theirLabels = theirs.notes.map((_, i) => {
    if (notePairs[i] >= 0) return noteLabels[notePairs[i]];
    let n = 1;
    while (takenNotes.has(`word-${n}`)) n++;
    takenNotes.add(`word-${n}`);
    return `word-${n}`;
  });
  const label = (/** @type {string} */ kind, /** @type {string} */ index) => labels.get(`${kind}${index}`);
  const inBaseNames = { label, note: (/** @type {number} */ n) => noteLabels[n - 1], drawing: ours };
  const inTheirNames = { label, note: (/** @type {number} */ n) => theirLabels[n - 1], drawing: inTheirs };
  const a = base.blocks.map((t) => renamed(t, inBaseNames));
  const b = theirs.blocks.map((t) => renamed(t, inTheirNames));

  const pairs = pairBlocks(a, b);
  const found = pairs.filter((p) => p >= 0).length;
  if (a.length > 0 && found < a.length * SAME_DOCUMENT) {
    throw new ConversionError(
      `the Word document does not look made from this Markdown: ${found} of its ${a.length} blocks found in it. Nothing was merged`,
      { stage: 'setup' },
    );
  }

  // Diagrams. What cannot be carried is said with the diagram's line.
  for (const entry of fences.values()) {
    const j = entry.key < 0 ? -1 : drawingPairs.indexOf(entry.key);
    if (j < 0) continue;
    const { fence } = entry;
    const indent = /^[ \t>]*/.exec(fence.close)?.[0] ?? '';
    const lines = fence.body.split('\n');
    const prefixed = indent !== '' && lines.every((l) => l === '' || l.startsWith(indent));
    const merged = mergeDiagram(prefixed ? lines.map((l) => l.slice(indent.length)).join('\n') : fence.body, base.drawings[entry.key], theirs.drawings[j], fence.language);
    const body = prefixed ? merged.source.split('\n').map((l) => (l === '' ? l : indent + l)).join('\n') : merged.source;
    entry.text = `${fence.open}${body}${fence.close}`;
    entry.problems = merged.problems;
    applied += merged.applied;
  }
  const tiedKeys = new Set([...fences.values()].map((f) => f.key));
  drawingPairs.forEach((key, j) => {
    if (key < 0 || tiedKeys.has(key)) return;
    const unit = units[unitOf[baseBlocks.findIndex((t) => t.includes(`${token}${key}Z`))]];
    for (const p of drawingChanges(base.drawings[key], theirs.drawings[j])) warnings.push({ line: unit ? unit.line + 1 : undefined, message: `diagram changed in Word and kept as it was: ${p}` });
  });

  /** A merged text with its diagrams back, and their captions where the author writes them. @param {string} merged */
  const unmasked = (merged) => {
    let out = merged;
    for (const [name, table] of tables) out = out.replaceAll(name, () => tableText(table, unmasked).text);
    for (const [name, { fence, text: own, key }] of fences) {
      if (!out.includes(name)) continue;
      // A row of a pipe table, a table moved or copied in Word: no block fits there.
      const named = base.drawings[key]?.placeholder.replace(/\|/g, '\\|');
      if (named) out = out.replace(/^[ \t>]*\|.*$/gm, (row) => row.replaceAll(`\`${name}\``, () => named));
      let written = own;
      if (fence.caption !== undefined) {
        out = out.replace(new RegExp(`${name}\\n\\n: ([^\\n]*)`), (_, line) => {
          const caption = line.replace(/\s*\{#[^}]*\}\s*$/, '');
          if (caption !== fence.caption) written = written.replace(/\bcaption="(?:\\.|[^"\\])*"/, () => `caption="${caption.replace(/[\\"]/g, '\\$&')}"`);
          return name;
        });
      }
      out = out.replaceAll(name, () => written);
    }
    return out.replace(new RegExp(`(\\n[^\\n]*\\S[^\\n]*)?${token}NEW(\\d+)Z`, 'g'), (_, before = '', i) => {
      const { source: mermaid, placeholder } = theirs.drawings[Number(i)];
      return before + (mermaid && !/\|/.test(before) ? `\`\`\`mermaid\n${mermaid}\n\`\`\`` : placeholder);
    });
  };

  // Blocks of text. `settled`: those already reported, which the final check does not report again.
  /** @type {Set<string>} */
  const settled = new Set();
  const settle = (/** @type {number[]} */ was, /** @type {number[]} */ is) => {
    for (const j of was) settled.add(comparable(base.blocks[j], base.drawings));
    for (const j of is) settled.add(comparable(theirs.blocks[j], theirs.drawings));
  };
  const inWord = new Int32Array(a.length).fill(-1);
  pairs.forEach((p, j) => p >= 0 && (inWord[p] = j));
  /** Blocks added in Word: inside a unit, or after one (-1: before the first; the number of units: at the end). */
  const inside = units.map(() => /** @type {number[]} */ ([]));
  /** @type {Map<number, number[]>} */
  const after = new Map();
  for (let j = 0, last = -1; j < b.length; j++) {
    if (pairs[j] >= 0) {
      last = unitOf[pairs[j]] < 0 ? units.length : unitOf[pairs[j]];
      if (last < units.length) inside[last].push(j);
      continue;
    }
    let next = j;
    while (next < b.length && pairs[next] < 0) next++;
    if (last >= 0 && last < units.length && next < b.length && unitOf[pairs[next]] === last) inside[last].push(j);
    else after.set(last, [...(after.get(last) ?? []), j]);
  }
  const spanMark = new RegExp(`${CELL_SPAN}${CELL_WIDE}*${CELL_TALL}*`, 'g');
  /** The marks of the cells that cover several, in these blocks. @param {Reading} reading @param {number[]} blocks */
  const spansIn = (reading, blocks) => blocks.flatMap((j) => reading.cells[j].match(spanMark) ?? []).join('');
  /** @type {Array<{ start: number, end: number, text: string }>} */
  const edits = [];
  units.forEach((unit, u) => {
    const is = inside[u];
    const own = [...masked[u].matchAll(new RegExp(`${tableToken}\\d+Z`, 'g'))].map((m) => m[0]);
    const reshaped = is.length > 0 && spansIn(base, unit.base) !== spansIn(theirs, is);
    // A grid table takes the shape it has in Word.
    if (reshaped && own.length === 0) {
      warnings.push({ line: unit.line + 1, message: 'cells of this table were merged or split in Word: only their text is merged, a table written with pipes has no merged cells' });
    }
    const same = !(reshaped && own.length > 0) && is.length === unit.base.length && is.every((j, i) => b[j] === a[unit.base[i]]);
    if (unit.base.length === 0) return;
    if (is.length === 0) {
      const own = text.slice(unit.start, unit.end);
      const gap = /^\s*/.exec(text.slice(unit.end))?.[0].length ?? 0;
      edits.push({ start: unit.start, end: unit.end + gap, text: '' });
      applied++;
      const moved = [...after.values()].flat().some((j) => b[j] === unit.base.map((i) => a[i]).join('\n\n'));
      if (!moved) notes.push({ line: unit.line + 1, message: `deleted in Word: ${excerpt(own)}` });
      return;
    }
    if (same) {
      if (masked[u] !== unmasked(masked[u])) edits.push({ start: unit.start, end: unit.end, text: unmasked(masked[u]) });
      return;
    }
    const [was, now] = [unit.base.map((j) => a[j]).join('\n\n'), is.map((j) => b[j]).join('\n\n')];
    /**
     * The block with its tables merged, and what is around them, a caption: there, each table is one word.
     * @param {string} around The author's text. @param {string[]} names Its tables' words.
     * @param {Array<{ whole: string, found: import('./table-merge.mjs').PipeTable[] }>} sides What it read, and reads in Word.
     * @param {Array<ReturnType<typeof mergeTable>>} results @param {(text: string) => string} [fill] Puts the tables back.
     */
    const writeTables = (around, names, sides, results, fill = (t) => t) => {
      const [before, after_] = sides.map(({ whole, found }) =>
        found.reduceRight((t, table, i) => t.slice(0, table.start) + names[i] + t.slice(table.end), whole),
      );
      const merged = mergeText(around, before, after_);
      edits.push({ start: unit.start, end: unit.end, text: unmasked(fill(merged.text)) });
      applied += merged.applied;
      const conflicts = merged.conflicts.map((c) => ({ line: unit.line, was: c.base, now: c.theirs }));
      for (const result of results) {
        applied += result?.applied ?? 0;
        conflicts.push(...(result?.conflicts ?? []));
      }
      if (conflicts.length > 0) settle(unit.base, is);
      for (const c of conflicts) warnings.push({ line: c.line + 1, message: `not merged: "${excerpt(c.was)}" reads "${excerpt(c.now)}" in Word` });
    };
    if (own.length > 0 || irregular.has(u)) {
      const kept = (/** @type {string} */ message) => {
        settle(unit.base, is);
        edits.push({ start: unit.start, end: unit.end, text: unmasked(masked[u]) });
        warnings.push({ line: unit.line + 1, message });
      };
      if (irregular.has(u)) return kept('a table whose borders do not line up was changed in Word and is kept as it was');
      const sides = [unit.base.map((j) => renamed(base.cells[j], inBaseNames)), is.map((j) => renamed(theirs.cells[j], inTheirNames))].map((blocks) => {
        const whole = blocks.join('\n\n');
        return { whole, found: pipeTables(whole) };
      });
      const results = sides.every((s) => s.found.length === own.length)
        ? own.map((name, i) => mergeTable(/** @type {TableMerge} */ (tables.get(name)), sides[0].found[i], sides[1].found[i], token))
        : [null];
      if (results.includes(null)) return kept('a table whose header was deleted in Word, merged with a row under it, or all its columns replaced, is kept as it was');
      writeTables(masked[u], own, sides, results);
      return;
    }
    // Pipe tables too, when each can be told: else the block is merged as any text.
    const pipes = pipeSources(masked[u]).map((table) => tableOf(table, masked[u], unit.line));
    const sides = [was, now].map((whole) => ({ whole, found: pipeTables(whole) }));
    if (pipes.length > 0 && sides.every((s) => s.found.length === pipes.length)) {
      const results = pipes.map((table, i) => mergeTable(table, sides[0].found[i], sides[1].found[i], token));
      if (!results.includes(null)) {
        const names = pipes.map((_, i) => `${tableToken}P${i}Z`);
        const around = pipes.reduceRight((t, { grid }, i) => t.slice(0, grid.start) + names[i] + t.slice(grid.end), masked[u]);
        writeTables(around, names, sides, results, (t) => names.reduce((out, name, i) => out.replaceAll(name, () => tableText(pipes[i], (cell) => cell).text), t));
        return;
      }
    }
    const merged = mergeText(masked[u], was, now);
    if (merged.conflicts.length > 0 && !RICH.test(masked[u])) {
      // Prose: Word's version of the whole block, its line breaks with it.
      edits.push({ start: unit.start, end: unit.end, text: unmasked(now) });
      applied++;
      return;
    }
    edits.push({ start: unit.start, end: unit.end, text: unmasked(merged.text) });
    applied += merged.applied;
    if (merged.conflicts.length > 0) settle(unit.base, is);
    for (const c of merged.conflicts) warnings.push({ line: unit.line + 1, message: `not merged: "${excerpt(c.base)}" reads "${excerpt(c.theirs)}" in Word` });
  });
  base.blocks.forEach((_, j) => {
    if (unitOf[j] >= 0 || (inWord[j] >= 0 && b[inWord[j]] === a[j])) return;
    settle([j], inWord[j] >= 0 ? [inWord[j]] : []);
    warnings.push({ message: `changed in Word, but written by the conversion, not in the Markdown: "${excerpt(a[j])}"` });
  });
  for (const [u, added] of after) {
    const written = added.map((j) => {
      // Moved, not new: the author's own text for it.
      const moved = units.findIndex((unit) => unit.base.length > 0 && unit.base.map((i) => a[i]).join('\n\n') === b[j]);
      if (moved < 0 && spansIn(theirs, [j])) warnings.push({ message: `a table added in Word has merged cells, separate in the Markdown: ${excerpt(b[j])}` });
      const out = unmasked(moved >= 0 ? masked[moved] : b[j]).replace(/ ?\{#(?:fig|tbl):md2n-\d+\}/g, '');
      if (/\[(?:image|drawing)(?::[^\]]*)?\]/.test(out) && moved < 0) warnings.push({ message: `a picture or drawing added in Word is only named in the Markdown: ${excerpt(out)}` });
      return out;
    });
    applied += added.length;
    const at = u < 0 ? units[0]?.start ?? text.length : u < units.length ? units[u].end : units[units.length - 1].end;
    const joined = written.join('\n\n');
    edits.push({ start: at, end: at, text: u < 0 ? `${joined}\n\n` : `\n\n${joined}` });
  }

  // Footnotes' texts.
  const closing = [];
  theirs.notes.forEach((now, i) => {
    const name = theirLabels[i];
    const was = notePairs[i] >= 0 ? base.notes[notePairs[i]] : undefined;
    if (was === now) return;
    const own = name === undefined ? undefined : definitions.get(name);
    if (was === undefined) {
      closing.push(`[^${name}]: ${now}`);
      applied++;
      return;
    }
    const merged = own && mergeText(own.text, `[^${name}]: ${was}`, `[^${name}]: ${now}`);
    if (own && merged && (merged.conflicts.length === 0 || !RICH.test(own.text.replace(/^\[\^[^\]]+\]:/, '')))) {
      edits.push({ start: own.start, end: own.end, text: merged.conflicts.length === 0 ? merged.text : `[^${name}]: ${now}` });
      applied++;
    } else {
      settled.add(comparable(now, theirs.drawings));
      warnings.push({ line: own ? own.line + 1 : undefined, message: `not merged: the footnote "${excerpt(was)}" reads "${excerpt(now)}" in Word` });
    }
  });
  const used = new Set(theirLabels);
  for (const name of new Set(noteLabels)) {
    const own = name === undefined || used.has(name) ? undefined : definitions.get(name);
    if (own) edits.push({ start: own.start, end: own.end + (/^\n*/.exec(text.slice(own.end))?.[0].length ?? 0), text: '' });
  }

  const title = mergeFront(front, base, theirs, warnings, notes);
  applied += title.applied;
  // At one place: the block first, then what was added after it.
  edits.sort((x, y) => x.start - y.start || x.end - y.end);
  let body = '';
  let at = front.length;
  for (const e of edits) {
    body += text.slice(at, e.start) + e.text;
    at = e.end;
  }
  body += text.slice(at);
  if (closing.length > 0) body = `${body.trimEnd()}\n\n${closing.join('\n\n')}\n`;
  else if (text.endsWith('\n') && !body.endsWith('\n')) body += '\n';
  else if (text.endsWith('\n')) body = body.replace(/\n{2,}$/, /\n{2,}$/.exec(text)?.[0] ?? '\n');
  let markdown = title.front + body;

  // The check: the merged Markdown, converted and read back, against the edited document. What Word's text might make
  // Pandoc read (an image path typed there) is not read: this conversion is nobody's explicit request.
  if (markdown !== text) {
    const pandoc = pandocRunner(options.pandocBin ?? 'pandoc', options.timeoutMs);
    const known = outsideReferences(pandoc, text);
    const added = [...outsideReferences(pandoc, markdown)].filter((r) => !known.has(r));
    for (const r of added) warnings.push({ message: `the text typed in Word makes the Markdown refer to something new, check it before you convert: ${excerpt(r)}` });
    const result = await readBack(markdown, added.length > 0 ? { ...sameKind, sandbox: true } : sameKind);

    const sameCount = result.drawings.length === theirs.drawings.length;
    if (!sameCount) warnings.push({ message: `the merged Markdown gives ${result.drawings.length} drawing(s), the Word document has ${theirs.drawings.length}: its diagrams were not checked` });
    for (const [name, entry] of fences) {
      const j = entry.key < 0 ? -1 : drawingPairs.indexOf(entry.key);
      if (j < 0 || !sameCount || entry.problems.length > 0) continue;
      const [now, wanted] = [result.drawings[j], theirs.drawings[j]];
      if (now.shapes && wanted.shapes && saysTheSame(now.shapes, wanted.shapes)) continue;
      const left = drawingChanges(now, wanted);
      if (left.length === 0) continue;
      if (now.kind === wanted.kind && isFlowchart(now.exact)) {
        entry.problems = left;
        continue;
      }
      if (now.kind !== 'other' && isFlowchart(now.exact) && isFlowchart(wanted.exact)) {
        notes.push({ line: entry.line + 1, message: 'the diagram is no longer one SmartArt can draw: its boxes were merged, not compared with Word' });
        continue;
      }
      // Not what Word shows, and no way to say which part: the author's own diagram is the safe one.
      const holder = [...tables.values()].find((t) => t.rows.some((r) => r.cells.some((c) => c.includes(name))));
      const written = () => (holder ? tableText(holder, unmasked).text : entry.text);
      const merged = written();
      entry.text = entry.fence.open + entry.fence.body + entry.fence.close;
      markdown = markdown.replace(merged, written);
      entry.problems = drawingChanges(base.drawings[entry.key], wanted);
    }
    const [titled, wantedTitle] = [frontEntries(result.front), frontEntries(theirs.front)];
    for (const key of new Set([...titled.keys(), ...wantedTitle.keys()])) {
      const [got, wanted] = [titled.get(key)?.text, wantedTitle.get(key)?.text];
      if (got !== wanted && !title.kept.has(key)) warnings.push({ message: `the ${key} differs from Word once converted again: "${excerpt(got ?? '(nothing)')}" where Word has "${excerpt(wanted ?? '(nothing)')}"` });
    }
    const [x, y] = [result, theirs].map((r) => [...r.blocks, ...r.notes.filter(Boolean)].map((t) => comparable(t, r.drawings)));
    /** @type {Array<[string[], string[]]>} */
    const left = (diff(x, y) ?? [{ aStart: 0, aEnd: x.length, bStart: 0, bEnd: y.length }]).map((h) => [x.slice(h.aStart, h.aEnd), y.slice(h.bStart, h.bEnd)]);
    const elsewhere = left.flatMap(([got]) => got).filter((t) => !settled.has(t) && left.some(([, wanted]) => wanted.includes(t)));
    for (const t of new Set(elsewhere)) {
      settled.add(t);
      warnings.push({ message: `not at the same place as in Word: "${excerpt(t)}"` });
    }
    for (const [got, wanted] of left.map((sides) => sides.map((l) => l.filter((t) => !settled.has(t))))) {
      if (got.length === 0 && wanted.length === 0) continue;
      warnings.push({ message: `differs from Word once converted again: "${excerpt(got.join(' / ') || '(nothing)')}" where Word has "${excerpt(wanted.join(' / ') || '(nothing)')}"` });
    }
  }
  for (const table of tables.values()) {
    if (tableText(table, unmasked).widened) notes.push({ line: table.line + 1, message: 'a column of this table had to be widened to hold what it now says: its share of the page grows with it' });
  }
  // Only a flowchart: the other types drawn as shapes cannot be read back at all, SmartArt brings their texts.
  const lostToSmartArt = [...fences.values()].some(
    (f) => f.problems.length > 0 && f.key >= 0 && base.drawings[f.key].kind === 'smartart' && /^\s*(?:flowchart|graph)\b/m.test(f.fence.body),
  );
  if (lostToSmartArt) notes.push({ message: 'SmartArt keeps the texts of a flowchart, not its ids: a document meant to come back is merged more surely when converted with SmartArt off (--no-smartart)' });
  for (const { line, problems } of fences.values()) for (const p of problems) warnings.push({ line: line + 1, message: `diagram not changed as in Word: ${p}` });

  return { markdown: bom + (crlf ? markdown.replace(/\n/g, '\r\n') : markdown), applied, warnings, notes };
}
