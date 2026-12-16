/**
 * Parser for PlantUML's `@startebnf` into the railroad AST (`../railroad/types.ts`), drawn by the same layout and
 * translator as Mermaid's `railroad-ebnf-beta`. PlantUML's EBNF is ISO 14977's: `name = a, b | [c] , {d} ;`, with
 * `"..."` / `'...'` terminals, `? ... ?` special sequences, `(...)` groups and `a - b` exceptions. On top of what
 * the Mermaid dialect reads, PlantUML adds (see {@link parseRailroadRules}): comments `(* ... *)` shown as notes
 * (on the element they follow, above the rule they precede, under the last rule when they come after it),
 * `{a}-` for one or more, `3 * a` for exactly three, names with any letter (`été`), `??` (an empty special).
 *
 * The lines around the grammar: `@startebnf` / `@endebnf` are dropped, `title` is the drawing's title. Ignored
 * with a warning: `<style>` blocks and `skinparam` (the diagram keeps its look), `!pragma compact` (the drawing
 * has one layout), the other preprocessor lines; `!include` is never followed. Never throws; the caps are the
 * railroad parser's.
 */

import type { RailroadParseResult } from '../railroad/parser.js';
import { parseRailroadRules } from '../railroad/parser.js';

/** Parse `@startebnf` text into the railroad AST. Never throws on malformed input. */
export function parsePlantUmlEbnf(source: string): RailroadParseResult {
  const warnings: string[] = [];
  const warned = new Set<string>();
  const warnOnce = (key: string, message: string): void => {
    if (warned.has(key)) return;
    warned.add(key);
    warnings.push(message);
  };

  const lines = source.split(/\r?\n/);
  const kept: string[] = [];
  let inStyle = false;
  let started = false;
  for (const raw of lines) {
    const line = raw.trim();
    // Blank lines keep their place, so the grammar's own lines are not moved.
    if (inStyle) {
      if (/<\/style>/i.test(line)) inStyle = false;
      kept.push('');
      continue;
    }
    if (/^@startebnf\b/i.test(line)) {
      started = true;
      kept.push('');
      continue;
    }
    if (/^@end\w*/i.test(line)) break;
    if (/^<style>/i.test(line)) {
      inStyle = !/<\/style>/i.test(line);
      warnOnce('style', '`<style>` blocks are ignored; the diagram uses the default look.');
      kept.push('');
      continue;
    }
    if (/^skinparam\b/i.test(line)) {
      warnOnce('skinparam', '`skinparam` styling is ignored; the diagram uses the default look.');
      kept.push('');
      continue;
    }
    if (/^!include/i.test(line)) {
      warnOnce('include', '`!include` is not followed (it would read a file or a URL); its content is missing.');
      kept.push('');
      continue;
    }
    if (/^!pragma\s+compact\b/i.test(line)) {
      warnOnce('compact', '`!pragma compact` is ignored; repetitions are drawn in the one layout this project has.');
      kept.push('');
      continue;
    }
    if (line.startsWith('!')) {
      warnOnce('preprocessor', `PlantUML preprocessor line ignored: ${line.slice(0, 60)}`);
      kept.push('');
      continue;
    }
    kept.push(raw);
  }
  if (inStyle) warnings.push('A `<style>` block was never closed; the rest was ignored.');
  if (!started) warnings.push('No `@startebnf` line: the text was read as PlantUML EBNF anyway.');

  const result = parseRailroadRules(kept.join('\n'), 'ebnf', warnings, true);
  return { ast: result.ast, warnings };
}
