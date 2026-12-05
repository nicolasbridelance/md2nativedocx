/**
 * Mermaid's YAML frontmatter, handled once for every diagram type (TODO §2, "Conformité Mermaid").
 *
 * Mermaid reads a leading `---` … `---` block before it looks at the diagram itself, whatever the type:
 * `title:` names the diagram, `config:` carries theme and layout options (and `displayMode:` a Gantt
 * option). The parsers used to meet those lines as diagram statements and report them as unsupported.
 * {@link prepareSource} removes the block, turns `title:` into the type's own `title` statement when it
 * has one (otherwise returns it for the renderer to draw above the diagram), and reports what is not
 * applied. It also takes out the `%%{init}%%` directives and the accessibility statements Mermaid reads
 * for every type (`./metadata-statements.ts`).
 */

import type { DiagramType } from './diagram-type.js';
import { accessibilityText, blankDirectives, splitAccessibilityStatements, type AccessibilityText } from './metadata-statements.js';

/** The frontmatter block split from the diagram. */
export interface Frontmatter {
  /** The diagram without its frontmatter (the source unchanged when there is none). */
  body: string;
  /** `title:`, unquoted; `undefined` when absent or empty. */
  title?: string;
  /** Whether any key other than `title` is set (`config:`, `displayMode:`…). */
  hasOptions: boolean;
}

/** Mermaid's own pattern: `---` on the first line, YAML, `---` on a line of its own. */
const FRONTMATTER = /^\uFEFF?\s*---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;

/** Split the YAML frontmatter from `source`. Only top-level keys are read; nothing is evaluated. */
export function splitFrontmatter(source: string): Frontmatter {
  const match = FRONTMATTER.exec(source);
  if (!match) return { body: source, hasOptions: false };
  const yaml = match[1] ?? '';
  const titleLine = /^title:[ \t]*(.*)$/m.exec(yaml);
  const title = titleLine ? unquote((titleLine[1] ?? '').trim()) : undefined;
  const hasOptions = /^(?!title:)[A-Za-z_][\w-]*:/m.test(yaml);
  return { body: source.slice(match[0].length), ...(title ? { title } : {}), hasOptions };
}

function unquote(value: string): string {
  const q = value[0];
  return (q === '"' || q === "'") && value.endsWith(q) && value.length >= 2 ? value.slice(1, -1) : value;
}

/** Types whose grammar has a `title …` statement, so a frontmatter title can become one. */
const TITLE_STATEMENT: ReadonlySet<DiagramType> = new Set<DiagramType>([
  'c4', 'cynefin', 'gantt', 'gitGraph', 'journey', 'packet', 'pie', 'quadrant', 'radar', 'railroad', 'sequence',
  'timeline', 'treeView', 'venn', 'wardley', 'xychart', 'zenuml',
]);

/**
 * Types whose parser reads `accTitle` / `accDescr` (they name the drawing): the statements stay in their
 * source, moved after the header when written before it. Every other type draws nothing from them.
 */
const KEEPS_ACCESSIBILITY: ReadonlySet<DiagramType> = new Set<DiagramType>(['architecture', 'railroad', 'treeView']);

/** Index of the header line: the first one that is neither blank nor a `%%` comment. */
function headerIndex(lines: readonly string[]): number {
  return lines.findIndex((l) => l.trim() !== '' && !l.trim().startsWith('%%'));
}

/**
 * The source a parser should see for `type`, and the warnings frontmatter handling produced.
 *
 * - `%%{…}%%` directives are blanked out, on one line or several; accessibility statements (`accTitle`,
 *   `accDescr`) are removed, or for a type that reads them ({@link KEEPS_ACCESSIBILITY}) moved after the
 *   header when written before it. Other lines keep their positions. No warning: Mermaid draws nothing from
 *   either, and the document keeps its own look. What the accessibility statements say is returned as
 *   `accessibility`, the drawing's alternative text in Word.
 * - No frontmatter: no other change.
 * - `title:` on a type with a `title` statement and none in the body: inserted after the header line.
 *   On another type, returned as `title`: the renderer draws it above the diagram, as Mermaid does.
 * - Any other key: a notice that frontmatter options (theme, colours, layout) are not applied; the
 *   Word output uses the document's own look.
 */
export function prepareSource(
  source: string,
  type: DiagramType,
): { source: string; warnings: string[]; title?: string; accessibility: AccessibilityText } {
  const fm = splitFrontmatter(source);
  const { rest: lines, statements } = splitAccessibilityStatements(blankDirectives(fm.body));
  if (KEEPS_ACCESSIBILITY.has(type)) {
    // Each statement back in place, except those written before the header: right after it.
    const header = headerIndex(lines);
    const early = statements.filter((st) => header === -1 || st.start < header);
    for (const st of statements) if (!early.includes(st)) lines.splice(st.start, st.lines.length, ...st.lines);
    if (header !== -1) lines.splice(header + 1, 0, ...early.flatMap((st) => st.lines));
  }
  const warnings: string[] = [];
  let title: string | undefined;
  if (fm.title !== undefined) {
    const header = headerIndex(lines);
    const hasTitle = lines.some((l, i) => i > header && /^\s*title\b/i.test(l));
    if (!TITLE_STATEMENT.has(type)) {
      title = fm.title;
    } else if (header !== -1 && !hasTitle) {
      lines.splice(header + 1, 0, `title ${fm.title.replace(/[\r\n]+/g, ' ')}`);
    }
  }
  if (fm.hasOptions) {
    warnings.push('Frontmatter options (theme, colours, layout) are not applied: the Word output uses the document\'s own look.');
  }
  return {
    source: lines.join('\n'),
    warnings,
    ...(title !== undefined ? { title } : {}),
    accessibility: accessibilityText(statements),
  };
}
