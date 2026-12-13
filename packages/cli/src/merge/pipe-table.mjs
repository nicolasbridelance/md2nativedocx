/**
 * The author's pipe tables (`| a | b |`) taken apart into cells and written back, for the merge of Word's edits
 * (ADR 0015). A cell is edited alone, so that an edit which cannot be carried leaves its row whole, and a column keeps
 * its alignment wherever it goes. Every line left alone stays as the author typed it.
 */

import { displayWidth } from './grid-table.mjs';

/**
 * @typedef {'' | 'left' | 'right' | 'center'} Alignment What a column's rule says.
 * @typedef {object} PipeSource
 * @property {number} start @property {number} end Offsets in the text, the first line's prefix left out.
 * @property {string} prefix What each of its lines begins with.
 * @property {string[]} lines Its lines, without the prefix; the second is the rule.
 * @property {string[][]} raw Each line's cells, their padding included.
 * @property {number[]} widths Each column's, as its rule draws it.
 * @property {true} header
 * @property {boolean} bars Whether all its lines begin and end with a `|`.
 * @property {Array<{ line: number, cells: Array<{ text: string }> }>} rows The header first, the rule left out.
 */

/** What holds a `|` that ends no cell: an escape, a code span, a formula. */
const PIECE = /\\[\s\S]|(?<!`)(`+)(?!`)[\s\S]*?[^`]\1(?!`)|\$(?=[^\s$])(?:\\.|[^$\\])*?(?<=\S)\$(?!\d)|[\s\S]/g;

/** A line's cells with their padding. @param {string} line */
export function cellsOf(line) {
  const cells = [''];
  for (const [piece] of line.matchAll(PIECE)) {
    if (piece === '|') cells.push('');
    else cells[cells.length - 1] += piece;
  }
  const opened = line.startsWith('|');
  const closed = cells.length > 1 && cells[cells.length - 1] === '';
  return { cells: cells.slice(opened ? 1 : 0, closed ? -1 : undefined), bars: opened && closed };
}

const RULE = /^\|?[ \t]*:?-+:?[ \t]*(?:\|[ \t]*:?-+:?[ \t]*)*\|?$/;

/** @param {string} rule One column's. @returns {Alignment} */
export function alignmentOf(rule) {
  const [left, right] = [rule.trim().startsWith(':'), rule.trim().endsWith(':')];
  return left && right ? 'center' : right ? 'right' : left ? 'left' : '';
}

/** @param {string} rule @param {Alignment} alignment The same rule, as long, with another alignment. */
function aligned(rule, alignment) {
  const dashes = '-'.repeat(Math.max(3, rule.trim().length));
  const marks = (alignment === 'left' || alignment === 'center' ? ':' : '-') + dashes.slice(2) + (alignment === 'right' || alignment === 'center' ? ':' : '-');
  return rule.replace(/\S+/, marks);
}

/**
 * The pipe tables of a text, code blocks apart. One whose rows hold more cells than its header is left out.
 * @param {string} text @returns {PipeSource[]}
 */
export function pipeSources(text) {
  const lines = text.split('\n');
  /** @type {PipeSource[]} */
  const tables = [];
  let fence = '';
  let offset = 0;
  for (let i = 0; i < lines.length; offset += lines[i].length + 1, i++) {
    const mark = /^[\s>]*(?:(?:[-*+]|\d+[.)])\s+)?(`{3,}|~{3,})/.exec(lines[i])?.[1];
    if (mark && (!fence || mark.startsWith(fence))) fence = fence ? '' : mark;
    const prefix = /^[ \t>]*/.exec(lines[i])?.[0] ?? '';
    const rule = lines[i + 1]?.startsWith(prefix) ? lines[i + 1].slice(prefix.length).trimEnd() : '';
    if (fence || mark || !lines[i].includes('|') || !rule.includes('|') || !RULE.test(rule)) continue;
    /** @type {string[]} */
    const own = [];
    let j = i;
    for (; j < lines.length && lines[j].startsWith(prefix) && lines[j].includes('|'); j++) own.push(lines[j].slice(prefix.length).trimEnd());
    const cut = own.map(cellsOf);
    const count = cut[1].cells.length;
    const start = offset + prefix.length;
    const last = offset + lines.slice(i, j - 1).reduce((n, l) => n + l.length + 1, 0);
    if (cut[0].cells.length === count && cut.every((c) => c.cells.length <= count)) {
      const raw = cut.map(({ cells }) => Array.from({ length: count }, (_, c) => cells[c] ?? ' '));
      tables.push({
        start,
        end: last + prefix.length + own[own.length - 1].length,
        prefix,
        lines: own,
        raw,
        widths: raw[1].map((r) => r.length),
        header: true,
        bars: cut.every((c) => c.bars),
        rows: raw.flatMap((cells, line) => (line === 1 ? [] : [{ line, cells: cells.map((c) => ({ text: c.trim() })) }])),
      });
    }
    offset = last;
    i = j - 1;
  }
  return tables;
}

/**
 * The table with its changes, each line without any as it was.
 * @param {PipeSource} table
 * @param {Array<{ from: number, cells: string[] }>} rows Each row's texts, and which row of the table it was (-1: new).
 * @param {number[]} columns Which column of the table each one was (-1: new).
 * @param {Alignment[]} alignments
 */
export function writePipe(table, rows, columns, alignments) {
  const reshaped = !table.bars || columns.length !== table.widths.length || columns.some((from, c) => from !== c);
  // A table drawn with its borders in line: what is added to it is too.
  const drawn = table.bars && new Set(table.lines.map(displayWidth)).size === 1;
  const widths = columns.map((from, c) => (from >= 0 ? table.widths[from] : Math.max(5, ...rows.map((r) => displayWidth(r.cells[c]) + 2))));
  /** @param {string | undefined} own @param {string} text @param {number} width */
  const cell = (own, text, width) => {
    if (own !== undefined && own.trim() === text) return table.bars ? own : ` ${own.trim()} `;
    const lead = own?.trim() ? (/^\s*/.exec(own)?.[0] ?? '') : ' ';
    const trail = own?.trim() ? (/\s*$/.exec(own)?.[0] ?? '') : ' ';
    const room = own === undefined ? (drawn ? width : 0) : table.bars ? displayWidth(own) : 0;
    const right = lead.length > 1 && trail.length <= 1;
    const [before, after] = [right ? lead.slice(0, 1) : lead, right ? trail : trail.slice(0, 1)];
    const padding = ' '.repeat(Math.max(0, room - displayWidth(before + text + after)));
    return right ? padding + before + text + after : before + text + after + padding;
  };
  const lines = rows.map(({ from, cells }) => {
    const row = table.rows[from];
    if (row && !reshaped && cells.every((t, c) => t === row.cells[c].text)) return table.lines[row.line];
    return `|${cells.map((t, c) => cell(row && columns[c] >= 0 ? table.raw[row.line][columns[c]] : undefined, t, widths[c])).join('|')}|`;
  });
  const spaced = table.raw[1].every((r) => /^\s.*\s$/.test(r));
  const rule = columns.map((from, c) => {
    if (from >= 0) {
      const own = table.raw[1][from];
      return alignments[c] === alignmentOf(own) ? own : aligned(own, alignments[c]);
    }
    const dashes = '-'.repeat(drawn ? widths[c] - (spaced ? 2 : 0) : 3);
    return aligned(spaced ? ` ${dashes} ` : dashes, alignments[c]);
  });
  const same = !reshaped && rule.every((r, c) => r === table.raw[1][c]);
  lines.splice(1, 0, same ? table.lines[1] : `|${rule.join('|')}|`);
  return lines.join(`\n${table.prefix}`);
}
