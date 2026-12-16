/**
 * The diagram types drawn by the flowchart engine (`Flowchart` + `layout()`), with their parser.
 *
 * Shared by the outputs that start from the positioned flowchart model rather than from a Word fragment:
 * `.odt` (`renderDiagramOdf()`, ADR 0013) and `.drawio` (`renderDiagramDrawio()`, ADR 0020). Extracted when
 * the second of them arrived (ADR 0012: abstract once two real users exist).
 */

import type { DiagramType } from './diagram-type.js';
import type { Flowchart } from '../types.js';
import { parseMermaid } from './index.js';
import { parsePlantUmlActivityEitherSyntax } from '../diagrams/plantuml/activity-legacy-parser.js';
import { parsePlantUmlDescription } from '../diagrams/plantuml/description-parser.js';
import { parsePlantUmlOutline } from '../diagrams/plantuml/outline-parser.js';
import { parseAgentflow } from '../diagrams/agentflow/parser.js';
import { parseUseCase } from '../diagrams/usecase/parser.js';

/** A parser of the flowchart family: source text in, flowchart and warnings out. */
export type FlowchartParser = (source: string) => { ast: Flowchart; warnings: string[] };

/**
 * The flowchart-family types and their parser. Text with no recognised header (`unknown`) is read as a
 * Mermaid flowchart, as `renderDiagram()` does.
 */
export const FLOWCHART_PARSERS: Readonly<Partial<Record<DiagramType, FlowchartParser>>> = {
  flowchart: parseMermaid,
  unknown: parseMermaid,
  plantumlActivity: parsePlantUmlActivityEitherSyntax,
  plantumlDescription: parsePlantUmlDescription,
  plantumlOutline: parsePlantUmlOutline,
  agentflow: parseAgentflow,
  usecase: parseUseCase,
};

/** The parser of `type` when it belongs to the flowchart family, otherwise `undefined`. */
export function flowchartParserFor(type: DiagramType): FlowchartParser | undefined {
  return Object.prototype.hasOwnProperty.call(FLOWCHART_PARSERS, type) ? FLOWCHART_PARSERS[type] : undefined;
}
