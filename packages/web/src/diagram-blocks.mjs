/**
 * Replaces the diagram code blocks of a Pandoc JSON AST with the core's rendering, in place of the
 * Pandoc Lua filter the CLI runs (`packages/pandoc-filter/md2nativedocx.lua`): `pandoc.wasm` runs Lua
 * filters but no system command, so the filter cannot call the core from there.
 *
 * Which blocks, and the `@startuml` rule, are the Lua filter's `CodeBlock` handler: keep the two in step.
 */

/** Code block languages that hold a diagram. */
const DIAGRAM_LANGUAGES = new Set(['mermaid', 'plantuml', 'puml']);

/**
 * The diagram source of a code block, or `null` when the block is not a diagram. A ```plantuml block may
 * leave out `@startuml`/`@enduml` (GitLab and Kroki accept that); the core recognises PlantUML by that
 * header, so it is added.
 * @param {string | undefined} language The block's first class.
 * @param {string} text
 * @returns {string | null}
 */
export function diagramSource(language, text) {
  if (!language || !DIAGRAM_LANGUAGES.has(language)) return null;
  if (language !== 'mermaid' && !/^\s*@start/.test(text)) return `@startuml\n${text}\n@enduml`;
  return text;
}

/**
 * A diagram's source as the Markdown block {@link diagramSource} reads it from: its fence longer than any in it.
 * @param {string} source
 * @returns {string}
 */
export function diagramFence(source) {
  const longest = Math.max(0, ...[...source.matchAll(/`+/g)].map((m) => m[0].length));
  const fence = '`'.repeat(Math.max(3, longest + 1));
  return `${fence}${/^\s*@start/.test(source) ? 'plantuml' : 'mermaid'}\n${source.replace(/\s+$/, '')}\n${fence}\n`;
}

/**
 * Left plus right cell margin of the reference document's table style, in EMU: the Lua bridge's
 * `CELL_MARGINS_EMU` (packages/pandoc-filter/bin/md2nativedocx-core.mjs), keep the two in step.
 */
const CELL_MARGINS_EMU = 2 * 108 * 635;

/**
 * The widest drawing a table cell holds: its share of the text width, less the cell margins, never below a
 * tenth of the share. The Lua bridge's `cellDrawingWidth`: keep the two in step.
 * @param {number} textWidth EMU
 * @param {number} share in (0, 1]
 * @returns {number} EMU
 */
export function cellDrawingWidth(textWidth, share) {
  const column = textWidth * share;
  return Math.round(Math.max(column - CELL_MARGINS_EMU, column / 10));
}

/** A column's width as a share of the text width, or `undefined` when Pandoc gives it none. */
function columnWidth(colspec) {
  const width = Array.isArray(colspec) ? colspec[1] : undefined;
  return width?.t === 'ColWidth' && typeof width.c === 'number' ? width.c : undefined;
}

/**
 * Walks a Pandoc AST (`pandoc -t json`) and replaces each diagram `CodeBlock` with whatever `render`
 * returns for it: a `RawBlock` in practice, or the block itself to leave it unchanged.
 *
 * A diagram in a table cell is also given the share of the text width its columns take (nested tables
 * multiply), or `undefined` outside a table with column widths: Pandoc 3.14 gives such a table a fixed
 * layout and Word clips a drawing wider than its cell. The Lua filter's `cell_width_filter` computes the
 * same share, rounded the same way: keep the two in step.
 *
 * @param {{ blocks: unknown[] }} ast Modified in place.
 * @param {(source: string, block: object, cellShare: number | undefined) => object} render
 * @returns {number} How many diagram blocks were found.
 */
export function replaceDiagramBlocks(ast, render) {
  let found = 0;
  /**
   * Rows of one table section. A cell spanning rows keeps its columns taken in the rows below, so the next
   * cell lands in the right column.
   * @param {unknown} rows
   * @param {Array<number | undefined>} widths
   * @param {number} share The table's own share of the text width.
   */
  const visitRows = (rows, widths, share) => {
    if (!Array.isArray(rows)) return rows;
    /** @type {number[]} rows still taken, by column */
    const taken = [];
    for (const row of rows) {
      const cells = Array.isArray(row) ? row[1] : undefined;
      if (Array.isArray(cells)) {
        let col = 0;
        for (const cell of cells) {
          if (!Array.isArray(cell)) continue;
          while ((taken[col] ?? 0) > 0) col += 1;
          const rowSpan = Number.isInteger(cell[2]) && cell[2] > 0 ? cell[2] : 1;
          const colSpan = Number.isInteger(cell[3]) && cell[3] > 0 ? cell[3] : 1;
          let cellShare = 0;
          for (let k = col; k < col + colSpan; k++) {
            if (widths[k] === undefined) {
              cellShare = undefined;
              break;
            }
            cellShare += widths[k];
          }
          cell[4] = visit(cell[4], cellShare === undefined ? undefined : Number((share * cellShare).toFixed(4)));
          for (let k = col; k < col + colSpan; k++) taken[k] = rowSpan;
          col += colSpan;
        }
      }
      for (let k = 0; k < taken.length; k++) if (taken[k]) taken[k] -= 1;
    }
    return rows;
  };
  /** @param {number | undefined} share */
  const visit = (node, share) => {
    if (Array.isArray(node)) {
      for (let i = 0; i < node.length; i++) node[i] = visit(node[i], share);
      return node;
    }
    if (node === null || typeof node !== 'object') return node;
    if (node.t === 'CodeBlock' && Array.isArray(node.c)) {
      const [attr, text] = node.c;
      const classes = Array.isArray(attr) ? attr[1] : undefined;
      const source = typeof text === 'string' ? diagramSource(Array.isArray(classes) ? classes[0] : undefined, text) : null;
      if (source === null) return node;
      found += 1;
      return render(source, node, share);
    }
    if (node.t === 'Table' && Array.isArray(node.c)) {
      // [attr, caption, colspecs, head, bodies, foot]; the caption keeps the share around the table.
      const [, caption, colspecs, head, bodies, foot] = node.c;
      const widths = Array.isArray(colspecs) ? colspecs.map(columnWidth) : [];
      const outer = share ?? 1;
      node.c[1] = visit(caption, share);
      if (Array.isArray(head)) head[1] = visitRows(head[1], widths, outer);
      if (Array.isArray(bodies)) {
        for (const body of bodies) {
          if (!Array.isArray(body)) continue;
          body[2] = visitRows(body[2], widths, outer);
          body[3] = visitRows(body[3], widths, outer);
        }
      }
      if (Array.isArray(foot)) foot[1] = visitRows(foot[1], widths, outer);
      return node;
    }
    for (const key of Object.keys(node)) node[key] = visit(node[key], share);
    return node;
  };
  ast.blocks = visit(ast.blocks, undefined);
  return found;
}

/**
 * The diagram sources, in order, without changing anything: how many there are (to show progress before
 * rendering) and which types (for the feedback report, feedback-report.mjs).
 * @param {{ blocks: unknown[] }} ast
 * @returns {string[]}
 */
export function diagramSourcesOf(ast) {
  /** @type {string[]} */
  const sources = [];
  const visit = (node) => {
    if (Array.isArray(node)) node.forEach(visit);
    else if (node !== null && typeof node === 'object') {
      if (node.t === 'CodeBlock' && Array.isArray(node.c)) {
        const [attr, text] = node.c;
        const source = typeof text === 'string' && Array.isArray(attr) ? diagramSource(attr[1]?.[0], text) : null;
        if (source !== null) sources.push(source);
        return;
      }
      Object.values(node).forEach(visit);
    }
  };
  visit(ast.blocks);
  return sources;
}
