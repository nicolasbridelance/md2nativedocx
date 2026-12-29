/**
 * The names given to the shapes of a sequence, class, state or ER drawing, saying which element of the diagram each one
 * draws: `Order: class`, `3: message`, `2: relation label`. Word keeps a shape's name through edits and saves, so the
 * merge of Word's edits (ADR 0015, `packages/cli/src/merge/element-parts.mjs`) can tell whose text was changed, and
 * which arrow was deleted. A flowchart has its own names (`A`, `A--B`, `A--B label`, `ooxml-translator.ts`).
 *
 * `<key>: <role>`. The key is the element's id, or its number from 1 in source order when it has none (a message, a
 * relation, a note). The role comes last and is one of a closed list, so that the number the CLI adds to a repeated
 * name (`Order: class 12`) can always be told from the name.
 */

import { escapeXml } from './xml-escape.js';

/** What a named shape draws. */
export type ShapeRole =
  // Sequence. A participant has a head at the top and one below its lifeline.
  | 'title'
  | 'participant'
  | 'participant below'
  | 'lifeline'
  | 'message'
  | 'message arrow'
  | 'message number'
  | 'block'
  | 'block kind'
  | 'participant group'
  // Class.
  | 'class'
  | 'annotation'
  | 'methods'
  | 'namespace'
  | 'interface'
  | 'interface line'
  | 'relation start'
  | 'relation end'
  // State.
  | 'state'
  | 'description'
  | 'transition'
  | 'transition label'
  // ER.
  | 'entity'
  | 'entity group'
  // Several of them.
  | 'attributes'
  | 'relation'
  | 'relation label'
  | 'note'
  | 'note line';

/**
 * Collects the names of a drawing's shapes, written once the canvas is complete: until then a text box needs the name
 * it was made with (`LABEL_NAME`, `canvas.ts`), by which its frame is brought back inside the canvas.
 */
export class ShapeNames {
  private readonly names = new Map<string, string>();

  /** Remember what `shape` (one `wps:wsp`) draws; returns it unchanged. */
  name(shape: string, key: string | number, role: ShapeRole): string {
    const id = /<wps:cNvPr id="(\d+)"/.exec(shape)?.[1];
    if (id !== undefined) this.names.set(id, `${String(key).replace(/\s+/g, ' ').trim()}: ${role}`);
    return shape;
  }

  /** The drawing with the names given. The keys are the source's own text: escaped here (AGENTS.md rule 2). */
  write(drawing: string): string {
    return drawing.replace(/(<wps:cNvPr id="(\d+)" name=")[^"]*"/g, (whole, head: string, id: string) => {
      const name = this.names.get(id);
      return name === undefined ? whole : `${head}${escapeXml(name)}"`;
    });
  }
}
