/**
 * Statements Mermaid reads for every diagram type and draws nothing from, handled once here rather than
 * in each parser (TODO, lot 0.16.0, points 3 and 4):
 *
 * - `%%{init: …}%%` directives (theme and layout options), on one line or spread over several. Mermaid
 *   removes them before it looks for the diagram's header; a parser that only skips lines starting with
 *   `%%` met the continuation lines as statements, and the type was not even recognised when the directive
 *   came first.
 * - Accessibility statements: `accTitle: …`, `accDescr: …`, `accDescr { … }` (one line or several), and the
 *   Gantt chart's `accDescription: …`. Mermaid accepts them before the header too. Most types draw nothing
 *   from them; a few name their drawing after them ({@link KEEPS_ACCESSIBILITY}).
 *
 * Removed text leaves its line breaks behind, so line positions do not move.
 */

/** Line (trimmed) opening an accessibility statement, as Mermaid's lexers match it. */
const ACCESSIBILITY = /^(?:accTitle|accDescr|accDescription)\s*[:{]/;

/** Whether `line` (trimmed) is an accessibility statement, or opens one. */
export function isAccessibilityStatement(line: string): boolean {
  return ACCESSIBILITY.test(line);
}

/**
 * `text` with every `%%{ … }%%` directive blanked out, line breaks kept. An unclosed `%%{` runs to the end,
 * as Mermaid's own pattern would leave nothing of the diagram either.
 */
export function blankDirectives(text: string): string {
  let out = '';
  let at = 0;
  for (;;) {
    const open = text.indexOf('%%{', at);
    if (open === -1) return out + text.slice(at);
    const close = text.indexOf('}%%', open + 3);
    const end = close === -1 ? text.length : close + 3;
    out += text.slice(at, open) + text.slice(open, end).replace(/[^\r\n]/g, '');
    at = end;
  }
}

/** An accessibility statement as written: its source lines (`accDescr { … }` may span several). */
export interface AccessibilityStatement {
  /** Index of its first line in the text it was taken from. */
  start: number;
  lines: string[];
}

/** The lines of `text` split into the accessibility statements and the rest, where their lines are left empty. */
export function splitAccessibilityStatements(text: string): { rest: string[]; statements: AccessibilityStatement[] } {
  const lines = text.split('\n');
  const statements: AccessibilityStatement[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = (lines[i] ?? '').trim();
    if (!isAccessibilityStatement(line)) continue;
    const statement: AccessibilityStatement = { start: i, lines: [lines[i] ?? ''] };
    lines[i] = '';
    // `accDescr {` runs to the line holding its `}`.
    if (/^accDescr\s*\{/.test(line) && !line.includes('}')) {
      while (i + 1 < lines.length) {
        statement.lines.push(lines[++i] ?? '');
        const closes = (lines[i] ?? '').includes('}');
        lines[i] = '';
        if (closes) break;
      }
    }
    statements.push(statement);
  }
  return { rest: lines, statements };
}
