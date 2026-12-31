/**
 * Where each element of a PlantUML diagram is written: the lines its parser read it from. The merge of Word's edits
 * (ADR 0015) changes an element's text there, without a second reading of PlantUML's grammar that could drift from
 * the parsers'.
 */

/** Lines of a source, counted from 0, both included. */
export interface SourceLines {
  start: number;
  end: number;
}

/**
 * The lines of each element, by the object that stands for it in the AST: a message, a note, a block, a relation, a
 * class member… For a named element (participant, class, state, entity): the line that gives its label, else the one
 * that declares it, else the one that first names it. What no line of its own gives (a field of a `json` value) has no
 * entry.
 */
export type Origins = Map<object, SourceLines>;

/** Follows the declarations of named elements, to keep the line that says the most about each. */
export class NamedOrigins {
  private readonly rank = new Map<object, number>();

  constructor(private readonly origins: Origins) {}

  /** `element` is named on `line`: as a mention, by a declaration, or by one that gives its label. The last label counts. */
  add(element: object, line: number, as: 'mention' | 'declaration' | 'label'): void {
    const rank = as === 'label' ? 2 : as === 'declaration' ? 1 : 0;
    const known = this.rank.get(element) ?? -1;
    if (rank < known || (rank === known && rank < 2)) return;
    this.rank.set(element, rank);
    this.origins.set(element, { start: line, end: line });
  }
}
