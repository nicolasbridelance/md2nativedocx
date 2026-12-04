/**
 * Intermediate AST for a Mermaid `block-beta` diagram (grammar checked against
 * `mermaid-js/mermaid`'s `docs/syntax/block.md`).
 */

import type { LabelToken } from '../../types.js';

/**
 * A block's shape, one per delimiter pair Mermaid reads (its `typeStr2Type`), named as the flowchart's
 * `NodeShape` where both have it: `rect` `[ ]` (or no delimiter), `round` `( )`, `stadium` `([ ])`,
 * `circle` `(( ))`, `doubleCircle` `((( )))`, `diamond` `{ }`, `hexagon` `{{ }}`, `subroutine` `[[ ]]`,
 * `cylinder` `[( )]`, `parallelogram` `[/ /]`, `parallelogramAlt` `[\ \]`, `trapezoid` `[/ \]`,
 * `trapezoidAlt` `[\ /]`, `asymmetric` `> ]`, `blockArrow` `<[ ]>(direction)`.
 */
export type BlockShape =
  | 'rect'
  | 'round'
  | 'stadium'
  | 'circle'
  | 'doubleCircle'
  | 'diamond'
  | 'hexagon'
  | 'subroutine'
  | 'cylinder'
  | 'parallelogram'
  | 'parallelogramAlt'
  | 'trapezoid'
  | 'trapezoidAlt'
  | 'asymmetric'
  | 'blockArrow';

/** A way a block arrow points. Mermaid's `x` is `right` and `left`, its `y` `up` and `down`. */
export type BlockArrowDirection = 'right' | 'left' | 'up' | 'down';

/** Explicit colors from `style` / `classDef` (validated hex only). */
export interface BlockStyle {
  fill?: string;
  stroke?: string;
  color?: string;
}

/** One cell of a grid: a leaf block, an empty `space`, or a nested group. */
export interface BlockCell {
  kind: 'block' | 'space' | 'group';
  /** Block / group id; absent for `space` and anonymous groups. */
  id?: string;
  /** The label (a group's title) as plain text, as Mermaid shows it: a line break becomes a space. */
  label: string;
  /**
   * The label as rich text: Mermaid shows it as HTML, so `<br/>` is a line break and `<b>` / `<i>` bold and
   * italic. Absent on a cell built by hand: then `label` is drawn as it is.
   */
  labelRuns?: LabelToken[];
  shape: BlockShape;
  /**
   * `blockArrow` only: where it points, each direction once, in the order right, left, up, down (`(x, down)`
   * is right, left and down). Empty when none was given.
   */
  arrowDirections?: BlockArrowDirection[];
  /** Number of grid columns occupied (>= 1). */
  span: number;
  style: BlockStyle;
  /** Group only: its own column count (undefined = all children on one row). */
  columns?: number;
  children: BlockCell[];
}

/**
 * A link, read as Mermaid reads its operator: a line of `-` (`-->`, `---`, `---->`), of `=` (thick, `==>`) or
 * dotted (`-.->`, `-.-`), ending in `>`, `x`, `o` or nothing, with an optional `<` before it (`<-->`).
 */
export interface BlockLink {
  from: string;
  to: string;
  /** Plain text, as for {@link BlockCell.label}. */
  label?: string;
  /** Rich text, as for {@link BlockCell.labelRuns}. */
  labelRuns?: LabelToken[];
  /** A mark at the `to` end (`>`, `x` or `o`); `---` carries none. */
  arrow: boolean;
  /** The mark at the `to` end when it is not an arrowhead: `--x` a cross, `--o` a circle. */
  toMarker?: 'cross' | 'circle';
  /** `<-->`: an arrowhead at the `from` end too. */
  arrowAtFrom?: boolean;
  dashed: boolean;
  /** `==>` / `===`: a thick line. */
  thick?: boolean;
}

export interface BlockDiagram {
  /** Root grid. */
  root: BlockCell;
  links: BlockLink[];
}
