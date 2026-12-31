/**
 * `@md2nativedocx/core/internals` — for this project's own packages and their tests.
 *
 * **No guarantee**: anything here may change or go in any version, a patch included (`docs/interfaces.md`, section 4).
 * Our packages can rely on it because they pin the exact version of `core`. Anyone else should use
 * `@md2nativedocx/core`. Only what another package really imports is exported.
 */

// The merge of Word's edits (ADR 0015, `packages/cli/src/merge/`): the elements of a diagram, with the source lines
// each one comes from.
export { parseSequence } from './diagrams/sequence/parser.js';
export { parseClassDiagram } from './diagrams/class-diagram/parser.js';
export { parseStateDiagram } from './diagrams/state-diagram/parser.js';
export { parseErDiagram } from './diagrams/er-diagram/parser.js';
export { parsePlantUml } from './diagrams/plantuml/parse-plantuml.js';

// XML escaping of user-controlled text (AGENTS.md rule 2), for `packages/pptx`: one implementation in the project.
export { escapeXml } from './translator/xml-escape.js';

// The flowchart pipeline step by step, for the tests of `packages/pptx` and `packages/word-addin` and for
// `scripts/mvp-crossing-report.mjs`.
export { parseMermaid } from './parser/index.js';
export { layout } from './layout/layout.js';
export { translateToOoxml } from './translator/ooxml-translator.js';
