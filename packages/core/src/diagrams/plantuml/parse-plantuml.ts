/**
 * One way in for the PlantUML diagrams that share a Mermaid type's AST (sequence, class and object, state, entity):
 * which one it is, what it says, and the lines each element comes from.
 */

import { detectDiagramType } from '../../parser/diagram-type.js';
import type { ClassDiagram } from '../class-diagram/types.js';
import type { ErDiagram } from '../er-diagram/types.js';
import type { SequenceDiagram } from '../sequence/types.js';
import type { StateDiagram } from '../state-diagram/types.js';
import { parsePlantUmlClass } from './class-parser.js';
import { parsePlantUmlEr } from './er-parser.js';
import { parsePlantUmlSequence } from './sequence-parser.js';
import type { Origins } from './source-lines.js';
import { parsePlantUmlState } from './state-parser.js';

/** A PlantUML diagram once read; `type` says which AST it has, the same as the Mermaid diagram of that type. */
export type PlantUmlParseResult = (
  | { type: 'sequence'; ast: SequenceDiagram }
  | { type: 'class'; ast: ClassDiagram }
  | { type: 'state'; ast: StateDiagram }
  | { type: 'er'; ast: ErDiagram }
) & {
  warnings: string[];
  /** The lines of the source each element of `ast` comes from, by the element's own object. */
  origins: Origins;
};

/**
 * Read a PlantUML sequence, class (or object), state or entity diagram.
 *
 * @param source - The diagram with its `@startuml` line.
 * @returns What it says and where, or null for any other diagram. Never throws on malformed input: what is not
 *   understood is in `warnings`.
 */
export function parsePlantUml(source: string): PlantUmlParseResult | null {
  switch (detectDiagramType(source).type) {
    case 'plantumlSequence':
      return { type: 'sequence', ...parsePlantUmlSequence(source) };
    case 'plantumlClass':
      return { type: 'class', ...parsePlantUmlClass(source) };
    case 'plantumlState':
      return { type: 'state', ...parsePlantUmlState(source) };
    case 'plantumlEr':
      return { type: 'er', ...parsePlantUmlEr(source) };
    default:
      return null;
  }
}
