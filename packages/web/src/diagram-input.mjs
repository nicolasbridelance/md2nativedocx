/**
 * Two mistakes people make when they paste a diagram into the page, and which Pandoc would otherwise
 * turn into plain paragraphs without a word (seen 2026-12-01 with a Gantt chart):
 *
 * - the diagram alone, without its ```mermaid fence (also what a `.mmd` file holds);
 * - a fence typed with apostrophes, `'''mermaid`, instead of backquotes (the backquote is a dead key on
 *   French and other keyboards; Pandoc's smart quotes then print it as `’’’mermaid`).
 *
 * Both are repaired before Pandoc reads the text, and each repair is reported, so the person learns the
 * syntax their other tools expect. Anything less certain is left alone.
 */

import { detectDiagramType } from '@md2nativedocx/core';

/**
 * A first line that is a diagram header and nothing like a sentence: the keyword, then at most a
 * flowchart direction or a `title` (`pie title Pets`). `detectDiagramType` alone matches the start of a
 * line case-insensitively, so "Timeline of the project" would pass it.
 */
const HEADER_LINE = /^[A-Za-z][\w-]*(?:\s+(?:TB|TD|BT|RL|LR)\s*;?|\s+(?:title|showData)\b.*)?$/;
const ANY_FENCE = /^\s*(?:`{3,}|~{3,})/m;
/** Three or more apostrophes, typographic quotes or acute accents, then the language. */
const MISTYPED_OPEN = /^(\s*)['’‘´]{3,}\s*(mermaid|plantuml|puml)\s*$/i;
const MISTYPED_CLOSE = /^(\s*)['’‘´]{3,}\s*$/;

/**
 * The fence language when the whole of `text` is one diagram without its fence, else `null`.
 * @param {string} text
 * @returns {'mermaid' | 'plantuml' | null}
 */
export function bareDiagramLanguage(text) {
  // A fence, or a Markdown heading (no diagram syntax has one), means a document, not a diagram.
  if (ANY_FENCE.test(text) || /^#{1,6}\s/m.test(text)) return null;
  const first = text.split(/\r?\n/).map((line) => line.trim()).find((line) => line.length > 0 && !line.startsWith('%%'));
  if (!first) return null;
  const plantUml = /^@start(uml|mindmap|wbs|gantt|ebnf|json)\b/i.exec(first)?.[1];
  if (plantUml) return new RegExp(`^@end${plantUml}\\b`, 'im').test(text) ? 'plantuml' : null;
  if (!HEADER_LINE.test(first)) return null;
  const type = detectDiagramType(text).type;
  return type === 'unknown' || type.startsWith('plantuml') ? null : 'mermaid';
}

/** Extensions of a file that is one diagram, with the fence language it stands for (as in the CLI,
 * `packages/cli/src/inputFiles.mjs`). */
const DIAGRAM_FILE_LANGUAGES = { '.mmd': 'mermaid', '.mermaid': 'mermaid', '.puml': 'plantuml', '.plantuml': 'plantuml' };

/**
 * The text of a file opened on the page, as it goes into the editor. A diagram file (`.mmd`, `.mermaid`, `.puml`,
 * `.plantuml`) whose text is not recognised as a bare diagram by its content (PlantUML without `@startuml`, a
 * Mermaid front matter before the header) is put in its fence, since its name says what it is; any other text is
 * left for {@link repairDiagramInput}, as if it were pasted.
 * @param {string} text
 * @param {string} name The file's name.
 */
export function openedFileText(text, name) {
  const dot = name.lastIndexOf('.');
  const extension = dot > 0 ? name.slice(dot).toLowerCase() : '';
  if (!Object.hasOwn(DIAGRAM_FILE_LANGUAGES, extension) || text.trim() === '' || bareDiagramLanguage(text) !== null) return text;
  const language = DIAGRAM_FILE_LANGUAGES[extension];
  const longestRun = Math.max(0, ...(text.match(/`+/g) ?? []).map((run) => run.length));
  const fence = '`'.repeat(Math.max(3, longestRun + 1));
  return `${fence}${language}\n${text.replace(/\s+$/, '')}\n${fence}\n`;
}

/**
 * `markdown` with the two mistakes above repaired, and one note per repair for the person converting.
 * @param {string} markdown
 * @returns {{ markdown: string, notes: string[] }}
 */
export function repairDiagramInput(markdown) {
  const language = bareDiagramLanguage(markdown);
  if (language) {
    return {
      markdown: `\`\`\`${language}\n${markdown.replace(/\s+$/, '')}\n\`\`\`\n`,
      notes: [
        `the text is a ${language === 'mermaid' ? 'Mermaid' : 'PlantUML'} diagram on its own: converted as one. In a Markdown document, put it between a \`\`\`${language} line and a \`\`\` line.`,
      ],
    };
  }

  const lines = markdown.split(/\r?\n/);
  const notes = [];
  for (let i = 0; i < lines.length; i++) {
    const open = MISTYPED_OPEN.exec(lines[i] ?? '');
    if (!open) continue;
    let close = lines.findIndex((line, j) => j > i && MISTYPED_CLOSE.test(line));
    if (close < 0) {
      // No closing line: repaired only when everything after the opening line is one diagram.
      if (!bareDiagramLanguage(lines.slice(i + 1).join('\n'))) continue;
      while (lines.length > i + 1 && (lines[lines.length - 1] ?? '').trim() === '') lines.pop();
      close = lines.push('') - 1;
    }
    lines[i] = `${open[1]}\`\`\`${open[2]}`;
    lines[close] = `${MISTYPED_CLOSE.exec(lines[close] ?? '')?.[1] ?? ''}\`\`\``;
    notes.push(`line ${i + 1}: the diagram block opens with apostrophes (''') instead of backquotes (\`\`\`): converted as a diagram anyway. Other Markdown tools need \`\`\`${open[2]} and a closing \`\`\` line.`);
    i = close;
  }
  return { markdown: notes.length > 0 ? lines.join('\n') : markdown, notes };
}
