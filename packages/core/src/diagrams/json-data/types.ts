/**
 * AST of a data diagram: a JSON value drawn as PlantUML's `@startjson` draws it (one table per object or array,
 * an arrow from a row to the table of its nested value). Kept apart from JavaScript's own values so the drawing
 * shows what was written: numbers as their text (`1E5`, a 20-digit id), object keys in their written order (an
 * object parsed by `JSON.parse` puts keys like `"1"` first), duplicate keys kept.
 */

/** A string, number, `true`, `false` or `null`; `text` is what the cell shows before markup is reduced. */
export interface JsonScalar {
  kind: 'scalar';
  type: 'string' | 'number' | 'true' | 'false' | 'null';
  text: string;
}

/** One `"key": value` pair of an object, in written order. */
export interface JsonEntry {
  key: string;
  value: JsonData;
}

export interface JsonObject {
  kind: 'object';
  entries: JsonEntry[];
}

export interface JsonArray {
  kind: 'array';
  items: JsonData[];
}

export type JsonData = JsonScalar | JsonObject | JsonArray;

export interface JsonDiagram {
  /** The value drawn; absent when the text held no JSON that could be read (a note stands in its place). */
  root?: JsonData;
  /**
   * Rows drawn highlighted, each as its path from the root: object keys and array indexes (`"0"`), as written
   * after PlantUML's `#highlight "phoneNumbers" / "0" / "number"`.
   */
  highlights: string[][];
}
