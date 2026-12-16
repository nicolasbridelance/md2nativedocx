/**
 * Parser for PlantUML's `@startjson` into the data-diagram AST (`../json-data/types.ts`). The JSON is read by this
 * module's own reader rather than `JSON.parse`, so the drawing shows what was written: numbers as their text,
 * object keys in their written order (`JSON.parse` moves keys like `"1"` first), duplicate keys kept. The reader is
 * strict JSON (RFC 8259), as PlantUML's own; a control character left raw inside a string is accepted.
 *
 * The lines before the JSON: `#highlight "key" / "0" / "key"` marks a row (a `<<style>>` after it is ignored with a
 * warning, the row keeps the default highlight). Ignored with a warning: `<style>` blocks and `skinparam` (the
 * diagram keeps its look), preprocessor lines; `!include` is never followed (it would read a file or a URL). Lines
 * starting with `'` are comments. Any other line before the JSON is reported and skipped.
 *
 * Never throws. Text that is not JSON gives no `root` (a note stands in its place) and a warning saying where
 * reading stopped. Capped (hostile input): 200,000 characters, 32 levels of nesting (deeper values shown as `…`),
 * 5,000 values in all.
 */

import type { JsonData, JsonDiagram, JsonEntry } from '../json-data/types.js';

export interface PlantUmlJsonParseResult {
  ast: JsonDiagram;
  warnings: string[];
}

const MAX_SOURCE = 200_000;
const MAX_DEPTH = 32;
const MAX_VALUES = 5_000;
const MAX_HIGHLIGHTS = 200;

/** A value too deep to draw: the cell says something is there. */
const ELIDED: JsonData = { kind: 'scalar', type: 'string', text: '…' };

class JsonReadError {
  constructor(
    readonly message: string,
    readonly at: number,
  ) {}
}

/** Recursive-descent JSON reader over `text`, its depth bounded by {@link MAX_DEPTH}. */
class JsonReader {
  private pos = 0;
  private values = 0;
  truncated = false;
  elided = false;

  constructor(private readonly text: string) {}

  /** The one value of the text; `rest` says whether anything other than spaces follows it. */
  readDocument(): { value: JsonData; rest: boolean } {
    const value = this.value(0);
    this.space();
    return { value, rest: this.pos < this.text.length };
  }

  private fail(message: string): never {
    throw new JsonReadError(message, this.pos);
  }

  private space(): void {
    while (this.pos < this.text.length && ' \t\n\r'.includes(this.text.charAt(this.pos))) this.pos++;
  }

  private value(depth: number): JsonData {
    this.space();
    const c = this.text.charAt(this.pos);
    if (c === '') this.fail('the text ends where a value was expected');
    if ((c === '{' || c === '[') && depth >= MAX_DEPTH) {
      this.skipNested();
      this.elided = true;
      return ELIDED;
    }
    if (c === '{') return this.object(depth);
    if (c === '[') return this.array(depth);
    if (c === '"') return { kind: 'scalar', type: 'string', text: this.string() };
    if (c === '-' || (c >= '0' && c <= '9')) return { kind: 'scalar', type: 'number', text: this.number() };
    for (const word of ['true', 'false', 'null'] as const) {
      if (this.text.startsWith(word, this.pos)) {
        this.pos += word.length;
        return { kind: 'scalar', type: word, text: word };
      }
    }
    return this.fail(`unexpected "${c}"`);
  }

  /** Whether one more value may be kept; past the cap the rest is read but dropped. */
  private keep(): boolean {
    if (this.values >= MAX_VALUES) {
      this.truncated = true;
      return false;
    }
    this.values++;
    return true;
  }

  private object(depth: number): JsonData {
    this.pos++; // {
    const entries: JsonEntry[] = [];
    this.space();
    if (this.text.charAt(this.pos) === '}') {
      this.pos++;
      return { kind: 'object', entries };
    }
    for (;;) {
      this.space();
      if (this.text.charAt(this.pos) !== '"') this.fail('a key in double quotes was expected');
      const key = this.string();
      this.space();
      if (this.text.charAt(this.pos) !== ':') this.fail('":" was expected after a key');
      this.pos++;
      const value = this.value(depth + 1);
      if (this.keep()) entries.push({ key, value });
      this.space();
      const c = this.text.charAt(this.pos);
      this.pos++;
      if (c === '}') return { kind: 'object', entries };
      if (c !== ',') {
        this.pos--;
        this.fail('"," or "}" was expected');
      }
    }
  }

  private array(depth: number): JsonData {
    this.pos++; // [
    const items: JsonData[] = [];
    this.space();
    if (this.text.charAt(this.pos) === ']') {
      this.pos++;
      return { kind: 'array', items };
    }
    for (;;) {
      const value = this.value(depth + 1);
      if (this.keep()) items.push(value);
      this.space();
      const c = this.text.charAt(this.pos);
      this.pos++;
      if (c === ']') return { kind: 'array', items };
      if (c !== ',') {
        this.pos--;
        this.fail('"," or "]" was expected');
      }
    }
  }

  /** A string at `pos` (its opening quote), decoded. */
  private string(): string {
    this.pos++; // "
    let out = '';
    for (;;) {
      const c = this.text.charAt(this.pos);
      if (c === '') this.fail('a string is never closed');
      this.pos++;
      if (c === '"') return out;
      if (c !== '\\') {
        out += c;
        continue;
      }
      const e = this.text.charAt(this.pos);
      this.pos++;
      const simple = ({ '"': '"', '\\': '\\', '/': '/', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t' } as Record<string, string>)[e];
      if (simple !== undefined) out += simple;
      else if (e === 'u' && /^[0-9a-fA-F]{4}$/.test(this.text.slice(this.pos, this.pos + 4))) {
        // A surrogate pair is two escapes in a row; a lone surrogate is kept and made safe when written.
        out += String.fromCharCode(parseInt(this.text.slice(this.pos, this.pos + 4), 16));
        this.pos += 4;
      } else {
        this.pos--;
        this.fail('unknown escape in a string');
      }
    }
  }

  /** A number as written: `-`, integer part, optional fraction, optional exponent (RFC 8259 §6). */
  private number(): string {
    const start = this.pos;
    const digits = (): number => {
      const from = this.pos;
      while (this.pos < this.text.length && this.text.charAt(this.pos) >= '0' && this.text.charAt(this.pos) <= '9') this.pos++;
      return this.pos - from;
    };
    if (this.text.charAt(this.pos) === '-') this.pos++;
    const leadingZero = this.text.charAt(this.pos) === '0';
    const integer = digits();
    if (integer === 0 || (leadingZero && integer > 1)) this.fail('a number was expected');
    if (this.text.charAt(this.pos) === '.') {
      this.pos++;
      if (digits() === 0) this.fail('digits were expected after "."');
    }
    if ('eE'.includes(this.text.charAt(this.pos)) && this.text.charAt(this.pos) !== '') {
      this.pos++;
      if ('+-'.includes(this.text.charAt(this.pos)) && this.text.charAt(this.pos) !== '') this.pos++;
      if (digits() === 0) this.fail('digits were expected in an exponent');
    }
    return this.text.slice(start, this.pos);
  }

  /** Step over an object or array without building it (strings respected), iteratively. */
  private skipNested(): void {
    let level = 0;
    while (this.pos < this.text.length) {
      const c = this.text.charAt(this.pos);
      if (c === '"') {
        this.string();
        continue;
      }
      this.pos++;
      if (c === '{' || c === '[') level++;
      else if (c === '}' || c === ']') {
        level--;
        if (level === 0) return;
      }
    }
    this.fail('a bracket is never closed');
  }
}

/** The path of a `#highlight` line: its quoted parts, separated by `/`; `<<style>>` reported in `style`. */
function highlightPath(rest: string): { path: string[]; style: boolean } | undefined {
  const style = /<<[^>]*>>\s*$/.test(rest);
  const body = rest.replace(/<<[^>]*>>\s*$/, '').trim();
  const parts = body.split('/').map((p) => p.trim());
  if (parts.length === 0 || !parts.every((p) => /^"[^"]*"$/.test(p))) return undefined;
  return { path: parts.map((p) => p.slice(1, -1)), style };
}

/** Parse `@startjson` text into the data-diagram AST. Never throws on malformed input. */
export function parsePlantUmlJson(source: string): PlantUmlJsonParseResult {
  const warnings: string[] = [];
  const warned = new Set<string>();
  const warnOnce = (key: string, message: string): void => {
    if (warned.has(key)) return;
    warned.add(key);
    warnings.push(message);
  };
  const ast: JsonDiagram = { highlights: [] };
  if (source.length > MAX_SOURCE) {
    warnings.push(`JSON diagram longer than ${MAX_SOURCE} characters; it was not read.`);
    return { ast, warnings };
  }

  const lines = source.split(/\r?\n/);
  const json: string[] = [];
  /** Line number (1-based, in `source`) where the JSON starts. */
  let jsonLine = 0;
  let inStyle = false;
  let started = false;
  for (const [i, raw] of lines.entries()) {
    const line = raw.trim();
    if (/^@end\w*/i.test(line)) break;
    if (jsonLine > 0) {
      json.push(raw);
      continue;
    }
    if (inStyle) {
      if (/<\/style>/i.test(line)) inStyle = false;
      continue;
    }
    if (line === '' || line.startsWith("'")) continue;
    if (/^@startjson\b/i.test(line)) {
      started = true;
      continue;
    }
    if (/^<style>/i.test(line)) {
      inStyle = !/<\/style>/i.test(line);
      warnOnce('style', '`<style>` blocks are ignored; the diagram uses the default look.');
      continue;
    }
    if (/^skinparam\b/i.test(line)) {
      warnOnce('skinparam', '`skinparam` styling is ignored; the diagram uses the default look.');
      continue;
    }
    if (/^!include/i.test(line)) {
      warnOnce('include', '`!include` is not followed (it would read a file or a URL); its content is missing.');
      continue;
    }
    if (line.startsWith('!')) {
      warnOnce('preprocessor', `PlantUML preprocessor line ignored: ${line.slice(0, 60)}`);
      continue;
    }
    const highlight = /^#highlight\b(.*)$/i.exec(line);
    if (highlight) {
      const read = highlightPath(highlight[1] ?? '');
      if (!read) warnings.push(`Highlight not understood, ignored: ${line.slice(0, 80)}`);
      else if (ast.highlights.length >= MAX_HIGHLIGHTS) warnOnce('highlights', `Only the first ${MAX_HIGHLIGHTS} highlights are drawn.`);
      else {
        ast.highlights.push(read.path);
        if (read.style) warnOnce('highlightStyle', 'A highlight style (`<<name>>`) is ignored; the row keeps the default highlight.');
      }
      continue;
    }
    if (/^[[{"\-0-9]|^(?:true|false|null)\b/.test(line)) {
      jsonLine = i + 1;
      json.push(raw);
      continue;
    }
    warnings.push(`Line ignored before the JSON: ${line.slice(0, 80)}`);
  }
  if (inStyle) warnings.push('A `<style>` block was never closed; the rest was ignored.');
  if (!started) warnings.push('No `@startjson` line: the text was read as PlantUML JSON anyway.');
  if (jsonLine === 0) {
    warnings.push('No JSON value was found; a note stands in place of the diagram.');
    return { ast, warnings };
  }

  const text = json.join('\n');
  const reader = new JsonReader(text);
  try {
    const { value, rest } = reader.readDocument();
    ast.root = value;
    if (rest) warnings.push('Text after the JSON value was ignored.');
  } catch (error) {
    // Only the reader's own errors are expected here; anything else is a bug and goes up.
    if (!(error instanceof JsonReadError)) throw error;
    const line = jsonLine + (text.slice(0, error.at).match(/\n/g)?.length ?? 0);
    warnings.push(`The JSON could not be read (line ${line}: ${error.message}); a note stands in place of the diagram.`);
    return { ast, warnings };
  }
  if (reader.elided) warnings.push(`JSON nested deeper than ${MAX_DEPTH} levels: the deeper values are shown as "…".`);
  if (reader.truncated) warnings.push(`JSON diagram limited to ${MAX_VALUES} values; the rest were ignored.`);
  return { ast, warnings };
}
