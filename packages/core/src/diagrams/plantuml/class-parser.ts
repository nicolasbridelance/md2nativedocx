/**
 * Parser for PlantUML class and object diagrams (`@startuml` ... `@enduml`), into the same AST as Mermaid's
 * `classDiagram` (`../class-diagram/types.ts`), so layout, translation and the inheritance-tree SmartArt are
 * shared. Line-oriented and forgiving like the other parsers: an unrecognized line is a warning, never a throw.
 *
 * Supported: element declarations (`class`, `abstract [class]`, `interface`, `enum`, `annotation`, `struct`,
 * `exception`, `entity`, `protocol`, `metaclass`, `stereotype`, `record`, `dataclass`), quoted names and
 * `as` aliases, generics (`Foo<T>`, not displayed), stereotypes, colours and `extends` / `implements`
 * (drawn as relations); member blocks `{ ... }` with visibility, `{static}` / `{abstract}` / `{field}` /
 * `{method}` modifiers and separator lines skipped; `Class : member` lines; relations with every end
 * (`<|` `|>` `^` `*` `o` `<` `>` `#` `x` `}` `{` `+`), solid or dotted shafts, direction hints (`-up->`,
 * `-[#red]->`), quoted cardinalities (drawn at their end, as in a Mermaid class diagram; roles `"1"/role`
 * dropped with a warning) and `: label` (direction marks `<` `>`
 * dropped); `left to right direction`. Object diagrams: `object`, `map` (one line per `key => value`, a
 * `*->` value drawn as a relation from the map) and `json` (flattened to `key: value` lines) are boxes of the
 * same AST; a link to one of their members (`Map::key`) ends on the box, with a warning. Kept with a warning: `package` / `namespace` / `together` blocks
 * (contents parsed, grouping not drawn). Ignored with a warning: notes, `skinparam`, `<style>`, `hide` /
 * `show` / `remove`, preprocessor lines, `!include` (never followed: it would read a file or a URL).
 * Capped (hostile input): 300 classes, 600 relations, 100 members per class.
 */

import type { ClassBox, ClassDiagram, ClassMember, ClassRelationType, ClassRelationship } from '../class-diagram/types.js';
import { NamedOrigins, type Origins } from './source-lines.js';

export interface PlantUmlClassParseResult {
  ast: ClassDiagram;
  warnings: string[];
  /** The lines each element comes from. */
  origins: Origins;
}

const MAX_CLASSES = 300;
const MAX_RELATIONS = 600;
const MAX_MEMBERS = 100;
const MAX_LINE = 2000;
const MAX_JSON = 100_000;
const MAX_JSON_DEPTH = 10;

const KINDS = String.raw`abstract\s+class|abstract|class|interface|enum|annotation|struct|exception|entity|protocol|metaclass|stereotype|record|dataclass|circle|diamond|object|map|json`;
/** An element name: a quoted string or a run of name characters (dots for packages, `$` like Java). */
const NAME = String.raw`"[^"]+"|[\w.$À-￿]+(?:::[\w.$À-￿]+)*`;
const DECLARATION = new RegExp(String.raw`^(${KINDS})\s+(${NAME})(.*)$`, 'i');

/**
 * Relation: optional quoted cardinality, left end, shaft (dashes or dots, with an optional direction word or
 * `[...]` style inside), right end, optional cardinality. Ends are matched as short alternations, never nested
 * quantifiers.
 */
const LEFT_END = String.raw`<\||\^|\*|o|<|#|x|\}|\+|\(\)`;
const RIGHT_END = String.raw`\|>|\^|\*|o|>|#|x|\{|\+|\(\)`;
/** A cardinality, with an optional role, next to a relation end: `"1"`, `"0..n"/items`; captured as `group`. */
const card = (group: string): string => String.raw`(?:"(?<${group}>[^"]*)"(?:\/\S+)?\s*)?`;
const SHAFT = String.raw`(?:-+|\.+)(?:(?:up|down|left|right|u|d|l|r|le|ri|do)?(?:\[[^\]]*\])?)(?:-*|\.*)`;
const RELATION = new RegExp(
  String.raw`^(?<a>${NAME})\s*${card('ca')}(?<l>${LEFT_END})?(?<shaft>${SHAFT})(?<r>${RIGHT_END})?\s*${card('cb')}(?<b>${NAME})(?:\s+#\S+)?\s*(?::(?<label>.*))?$`,
  'i',
);

const unquote = (s: string): string => s.trim().replace(/^"(.*)"$/, '$1');
/** Creole bold (`**text**`) has no run of its own in a box: the markers are dropped, not the text. */
const plain = (s: string): string => s.replace(/\*\*(?=\S)([^*]*[^*\s])\*\*/g, '$1');

/** A `map` entry: `key => value`, or `key *-> Target` (the arrow's shaft may be longer). */
const MAP_ENTRY = /^(.*?)\s*(?:=>|(\*-+(?:left|right|up|down)?-*>))\s*(.*)$/;

/** `value` as `key: value` lines: nested objects give dotted keys, arrays of scalars stay on one line. */
function jsonLines(value: unknown, key: string, depth: number, out: string[]): void {
  if (out.length > MAX_MEMBERS) return;
  const scalar = (v: unknown): boolean => v === null || typeof v !== 'object';
  const named = (text: string): string => (key === '' ? text : `${key}: ${text}`);
  if (scalar(value)) out.push(named(String(value)));
  else if (Array.isArray(value) && value.every(scalar)) out.push(named(value.map(String).join(', ')));
  else if (depth >= MAX_JSON_DEPTH) out.push(named('...'));
  else for (const [k, v] of Object.entries(value as object)) jsonLines(v, key === '' ? k : `${key}.${k}`, depth + 1, out);
}

/** A `json` block being read: its text is parsed once its braces or brackets are balanced. */
interface JsonBlock {
  box: ClassBox;
  text: string;
  depth: number;
  inString: boolean;
}

/** Add `line` to the block; `true` once the value opened on its first line is closed. */
function readJson(block: JsonBlock, line: string): boolean {
  for (let i = 0; i < line.length; i++) {
    const c = line.charAt(i);
    if (block.inString) {
      if (c === '\\') i++;
      else if (c === '"') block.inString = false;
    } else if (c === '"') block.inString = true;
    else if (c === '{' || c === '[') block.depth++;
    else if (c === '}' || c === ']') block.depth--;
  }
  if (block.text.length <= MAX_JSON) block.text += `${line}\n`;
  return block.depth <= 0;
}

/** Which UML relation two ends and a shaft mean, and which side carries the marker. */
function relationOf(left: string, right: string, dotted: boolean): { type: ClassRelationType; markerEnd: 'from' | 'to' | 'none' } {
  const kindOf = (end: string): ClassRelationType | undefined => {
    if (end === '<|' || end === '|>' || end === '^') return dotted ? 'realization' : 'inheritance';
    if (end === '*') return 'composition';
    if (end === 'o') return 'aggregation';
    if (end === '<' || end === '>') return dotted ? 'dependency' : 'association';
    return undefined; // `#`, `x`, `}`, `{`, `+`: no matching marker in the shared drawing; a plain line
  };
  // The more specific marker wins when both ends carry one (`<|--*` is rare; inheritance first).
  const order: ClassRelationType[] = ['inheritance', 'realization', 'composition', 'aggregation', 'dependency', 'association'];
  const l = kindOf(left);
  const r = kindOf(right);
  if (l !== undefined && (r === undefined || order.indexOf(l) <= order.indexOf(r))) return { type: l, markerEnd: 'from' };
  if (r !== undefined) return { type: r, markerEnd: 'to' };
  return { type: dotted ? 'dashedLink' : 'link', markerEnd: 'none' };
}

/** Parse PlantUML class-diagram text into the shared class AST. Never throws on malformed input. */
export function parsePlantUmlClass(source: string): PlantUmlClassParseResult {
  const warnings: string[] = [];
  const warned = new Set<string>();
  const ast: ClassDiagram = { direction: 'TD', classes: [], relationships: [] };
  const origins: Origins = new Map();
  const named = new NamedOrigins(origins);
  /** The line being read. */
  let lineAt = 0;
  const warnOnce = (key: string, message: string): void => {
    if (warned.has(key)) return;
    warned.add(key);
    warnings.push(message);
  };

  const find = (id: string): ClassBox | undefined => ast.classes.find((c) => c.id === id);
  const ensure = (id: string, label?: string, declared = false): ClassBox | undefined => {
    const as = label !== undefined ? 'label' : declared ? 'declaration' : 'mention';
    const existing = find(id);
    if (existing) {
      if (label !== undefined) existing.label = label;
      named.add(existing, lineAt, as);
      return existing;
    }
    if (ast.classes.length >= MAX_CLASSES) {
      warnOnce('classes', `Class diagram limited to ${MAX_CLASSES} classes; the rest were ignored.`);
      return undefined;
    }
    const box: ClassBox = { id, label: label ?? id, attributes: [], methods: [] };
    ast.classes.push(box);
    named.add(box, lineAt, as);
    return box;
  };
  const relate = (
    from: string,
    to: string,
    type: ClassRelationType,
    markerEnd: 'from' | 'to' | 'none',
    label?: string,
    cardinalities: { fromCardinality?: string; toCardinality?: string } = {},
  ): void => {
    if (ast.relationships.length >= MAX_RELATIONS) return warnOnce('relations', `Class diagram limited to ${MAX_RELATIONS} relations; the rest were ignored.`);
    if (!ensure(from) || !ensure(to)) return;
    const relation: ClassRelationship = { from, to, type, markerEnd, ...(label ? { label } : {}), ...cardinalities };
    ast.relationships.push(relation);
    origins.set(relation, { start: lineAt, end: lineAt });
  };

  /** Boxes declared as `object`, `map` or `json`: every line of theirs is a field, parentheses or not. */
  const objects = new Set<ClassBox>();
  const maps = new Set<ClassBox>();

  const addMember = (box: ClassBox, raw: string): void => {
    let line = raw.replace(/\{(?:static|classifier|abstract|field|method)\}\s*/gi, '').trim();
    if (line === '' || /^(?:--|\.\.|==|__)/.test(line)) return; // separator, possibly titled (`-- title --`)
    if (box.attributes.length + box.methods.length >= MAX_MEMBERS) return warnOnce('members', `Classes limited to ${MAX_MEMBERS} members each; the rest were ignored.`);
    let visibility: ClassMember['visibility'];
    const v = line.charAt(0);
    if (v === '+' || v === '-' || v === '#' || v === '~') {
      visibility = v;
      line = line.slice(1).trim();
    }
    const member: ClassMember = visibility ? { visibility, text: line } : { text: line };
    origins.set(member, { start: lineAt, end: lineAt });
    if (/\(/.test(line) && !objects.has(box)) box.methods.push(member);
    else box.attributes.push(member);
  };

  const addMapEntry = (box: ClassBox, line: string): void => {
    const entry = MAP_ENTRY.exec(line);
    if (!entry) return void warnings.push(`Unsupported line of a map ignored: ${line}`);
    const [, key = '', arrow, value = ''] = entry;
    if (box.attributes.length >= MAX_MEMBERS) return warnOnce('members', `Classes limited to ${MAX_MEMBERS} members each; the rest were ignored.`);
    // A `*->` entry is a link from its key: the key stays in the box, the value is the other box.
    const member: ClassMember = { text: plain(arrow || value === '' ? key : `${key} => ${value}`) };
    box.attributes.push(member);
    origins.set(member, { start: lineAt, end: lineAt });
    if (arrow && value !== '') relate(box.id, endOf(unquote(value)), 'composition', 'from', key);
  };

  const addJson = (block: JsonBlock): void => {
    let value: unknown;
    try {
      value = JSON.parse(block.text) as unknown;
    } catch {
      // Not JSON: nothing can be read from it safely; the box stays empty and the person is told.
      return void warnings.push(`A \`json\` block could not be read; "${block.box.label}" is drawn empty.`);
    }
    const lines: string[] = [];
    jsonLines(value, '', 0, lines);
    if (lines.length > MAX_MEMBERS) warnOnce('members', `Classes limited to ${MAX_MEMBERS} members each; the rest were ignored.`);
    block.box.attributes.push(...lines.slice(0, MAX_MEMBERS).map((text) => ({ text })));
  };

  /** Names declared inside a grouping block, by their qualified form (`package foo { object baz }` -> `foo.baz`). */
  const qualified = new Map<string, string>();
  /** The box a relation end names: a member (`Map::key`) or a qualified name (`foo.baz`) of a known box. */
  const endOf = (name: string): string => {
    if (find(name)) return name;
    const known = qualified.get(name);
    if (known !== undefined) return known;
    const member = name.indexOf('::');
    if (member > 0 && find(name.slice(0, member))) {
      warnOnce('member-link', 'A link to a member (`Name::member`) ends on its box.');
      return name.slice(0, member);
    }
    return name;
  };

  /** Element ids in `extends A, B` / `implements C` lists. */
  const names = (list: string): string[] => list.split(',').map((s) => unquote(s.replace(/<[^>]*>/g, ''))).filter((s) => s !== '');

  /** Open `{` blocks: a member block (the class it fills) or a grouping block (package, namespace...). */
  const blocks: Array<ClassBox | { group: string } | 'skip'> = [];
  let json: JsonBlock | undefined;
  let multi: RegExp | undefined; // the end line of a block whose content is ignored (note, legend, style...)
  let inBlockComment = false;
  /** Names of notes (`note as N1`): a link to one (`N1 .. Foo`) is not a class relation. */
  const noteIds = new Set<string>();

  for (const [index, rawLine] of source.split(/\r?\n/).entries()) {
    lineAt = index;
    let line = rawLine.trim().slice(0, MAX_LINE);
    if (inBlockComment) {
      if (line.includes("'/")) inBlockComment = false;
      continue;
    }
    if (multi) {
      if (multi.test(line)) multi = undefined;
      continue;
    }
    if (line.length === 0 || line.startsWith("'")) continue;
    if (json) {
      if (readJson(json, line)) {
        addJson(json);
        json = undefined;
      }
      continue;
    }
    if (line.startsWith("/'")) {
      if (!line.includes("'/", 2)) inBlockComment = true;
      continue;
    }

    const top = blocks[blocks.length - 1];
    if (top === 'skip') {
      // Ignored content (skinparam...): only nesting matters.
      if (/^[}\]]/.test(line)) blocks.pop();
      else if (/[{[]$/.test(line)) blocks.push('skip');
      continue;
    }
    if (top !== undefined && !('group' in top)) {
      // Inside a class body: members until the closing brace.
      if (line === '}') blocks.pop();
      else if (maps.has(top)) addMapEntry(top, line);
      else addMember(top, objects.has(top) ? plain(line) : line);
      continue;
    }

    let m: RegExpMatchArray | null;
    // Shorthands rewritten to the long form: element visibility (`-class X`), `()` / `<>` (circle / diamond),
    // and a qualifier on a relation end (`A [key] -- B`), which is not drawn.
    line = line
      .replace(/^[-#~+](?=(?:abstract|class|interface|enum)\b)/i, '')
      .replace(/^\(\)\s+/, 'circle ')
      .replace(/^<>\s+/, 'diamond ')
      .replace(new RegExp(String.raw`^(${NAME})\s*\[[^\]]*\]\s*(?=[-.<^*o#x}+(])`), '$1 ');

    if ((m = line.match(new RegExp(String.raw`^\(\s*(${NAME})\s*,\s*(${NAME})\s*\)\s*\.+\s*(${NAME})$`)))) {
      // Association class: `(A, B) .. C`. Drawn as dotted links from C to A and to B.
      warnOnce('assocclass', 'Association classes (`(A, B) .. C`) are drawn as dotted links to both classes.');
      const c = unquote(m[3] as string);
      relate(unquote(m[1] as string), c, 'dashedLink', 'none');
      relate(unquote(m[2] as string), c, 'dashedLink', 'none');
    } else if (/^@(start|end)uml\b/i.test(line)) {
      continue;
    } else if (line === '}') {
      if (blocks.length > 0) blocks.pop();
      else warnings.push('`}` without an open block ignored.');
    } else if (/^!include/i.test(line)) {
      warnOnce('include', '`!include` is not followed (it would read a file or a URL); its content is missing.');
    } else if (/^!/.test(line)) {
      warnOnce('preprocessor', 'PlantUML preprocessor lines (`!theme`, `!define`, variables...) are ignored.');
    } else if (/^skinparam\b/i.test(line)) {
      warnOnce('skinparam', '`skinparam` styling is ignored; the diagram uses the default look.');
      if (line.endsWith('{')) blocks.push('skip');
    } else if (/^<style>/i.test(line)) {
      warnOnce('style', '`<style>` blocks are ignored; the diagram uses the default look.');
      if (!/<\/style>\s*$/i.test(line)) multi = /^<\/style>$/i;
    } else if (/^left\s+to\s+right\s+direction$/i.test(line)) {
      ast.direction = 'LR';
    } else if (/^top\s+to\s+bottom\s+direction$/i.test(line)) {
      ast.direction = 'TD';
    } else if (/^(?:hide|show|remove|restore|set|scale|title|caption|header|footer|mainframe|allowmixing|allow_mixing|page)\b/i.test(line)) {
      warnOnce('display', 'Display commands (`hide`, `show`, `title`, `set`, ...) are ignored.');
    } else if (/^legend\b/i.test(line)) {
      warnOnce('legend', '`legend` blocks are ignored.');
      multi = /^end\s*legend$/i;
    } else if (/^[hr]?note\b/i.test(line)) {
      warnOnce('note', 'Notes are not drawn in class diagrams.');
      // A named note (`note "text" as N1`, `note as N1`) can be linked to a class later: remember its name.
      const named = /\bas\s+(\S+)$/i.exec(line);
      if (named) noteIds.add(named[1] as string);
      // A one-line note has a `:` or a quoted text; otherwise the text runs to `end note`.
      // (`A::counter` names a member; only a lone `:` starts the note's text.)
      if (!/(?<!:):(?!:)/.test(line) && !/^[hr]?note\s+"[^"]*"/i.test(line)) multi = /^end\s*[hr]?note$/i;
    } else if ((m = line.match(/^(package|namespace|together|frame|folder|node|rectangle|cloud|database)\b.*\{$/i))) {
      warnOnce('package', `\`${(m[1] as string).toLowerCase()}\` groups are not drawn; their classes are kept.`);
      const name = /^\w+\s+("[^"]+"|[\w.$]+)/.exec(line)?.[1];
      blocks.push({ group: name ? unquote(name) : '' });
    } else if ((m = line.match(DECLARATION))) {
      let rest = (m[3] as string).trim();
      const kind = (m[1] as string).toLowerCase().replace(/\s+/g, ' ');
      let id = unquote(m[2] as string);
      let label: string | undefined;
      const alias = new RegExp(String.raw`^as\s+(${NAME})\s*`, 'i').exec(rest);
      if (alias) {
        // `class "Long name" as L` / `class L as "Long name"`: the quoted side is the label.
        const other = alias[1] as string;
        if ((m[2] as string).startsWith('"')) [id, label] = [unquote(other), id];
        else label = unquote(other);
        rest = rest.slice(alias[0].length);
      }
      rest = rest.replace(/^<(?!<)[^>]*>\s*/, ''); // generics (`Foo<T>`): not displayed; `<<` is a stereotype
      if (!/^(class|entity|object|map|json)$/.test(kind)) warnOnce('kinds', 'Interfaces, enums, abstract classes and other element kinds are drawn as plain class boxes.');
      // Stereotypes (`<<Serializable>>`) become the box's annotations, drawn `«Serializable»` above its name
      // like a Mermaid annotation (the first only; PlantUML's `(S,#color)` spot inside one is not drawn).
      const stereotypes = [...rest.matchAll(/<<(.*?)>>/g)].map((s) => (s[1] as string).replace(/^\s*\([^)]*\)\s*/, '').trim()).filter((s) => s.length > 0);
      // Stereotypes, `$tags`, then colours and inline styles (`#red-green`, `##[dashed]blue`, `#line:red;back:x`).
      rest = rest
        .replace(/<<.*?>>/g, '')
        .replace(/(?:^|\s)\$[\w.]+/g, ' ')
        .replace(/##\[[^\]]*\][^\s{]*/g, '')
        .replace(/#[^\s{]*/g, '')
        .trim();
      const isObject = kind === 'object' || kind === 'map' || kind === 'json';
      const box = ensure(id, label === undefined ? undefined : plain(label), true);
      if (!box) continue;
      if (isObject) objects.add(box);
      if (kind === 'map') maps.add(box);
      const group = blocks.map((b) => (typeof b === 'object' && 'group' in b ? b.group : '')).filter((g) => g !== '');
      if (group.length > 0) qualified.set([...group, id].join('.'), id);
      if (kind === 'json') {
        if (/^[{[]/.test(rest)) {
          const block: JsonBlock = { box, text: '', depth: 0, inString: false };
          if (readJson(block, rest)) addJson(block);
          else json = block;
        } else if (rest !== '') warnings.push(`Unsupported part of a declaration ignored: ${line}`);
        continue;
      }
      if (stereotypes.length > 0) (box.annotations ??= []).push(...stereotypes);
      let ext: RegExpExecArray | null;
      while ((ext = /^(extends|implements)\s+(.+?)(?=\s+(?:extends|implements)\s|\s*\{?\s*$)/i.exec(rest))) {
        const realization = (ext[1] as string).toLowerCase() === 'implements';
        for (const parent of names(ext[2] as string)) relate(parent, id, realization ? 'realization' : 'inheritance', 'from');
        rest = rest.slice(ext[0].length).trim();
      }
      if (rest.startsWith('{')) {
        const inline = /^\{(.*)\}$/.exec(rest);
        if (inline) for (const part of (inline[1] as string).split(';')) (maps.has(box) ? addMapEntry : addMember)(box, part);
        else blocks.push(box);
      } else if (rest !== '') {
        warnings.push(`Unsupported part of a declaration ignored: ${line}`);
      }
    } else if ((m = line.match(RELATION)) && m.groups) {
      const g = m.groups;
      if (noteIds.has(unquote(g.a as string)) || noteIds.has(unquote(g.b as string))) continue;
      const shaft = g.shaft as string;
      if (/"\//.test(line.replace(/:.*$/, ''))) warnOnce('roles', 'Relation roles (`"1"/role`) are not displayed; the cardinality is.');
      const cardinalities = {
        ...(g.ca?.trim() ? { fromCardinality: g.ca.trim() } : {}),
        ...(g.cb?.trim() ? { toCardinality: g.cb.trim() } : {}),
      };
      const { type, markerEnd } = relationOf(g.l ?? '', g.r ?? '', shaft.startsWith('.'));
      if (/[#x}{+(]/.test((g.l ?? '') + (g.r ?? ''))) warnOnce('ends', 'Relation ends `#`, `x`, `}`, `{`, `+` and `()` are drawn as plain lines.');
      const label = (g.label ?? '').trim().replace(/^[<>]\s*|\s*[<>]$/g, '').trim();
      relate(endOf(unquote(g.a as string)), endOf(unquote(g.b as string)), type, markerEnd, label === '' ? undefined : label, cardinalities);
    } else if ((m = line.match(new RegExp(String.raw`^(${NAME})\s*:\s*(.+)$`)))) {
      const box = ensure(unquote(m[1] as string));
      if (box) addMember(box, m[2] as string);
    } else if ((m = line.match(new RegExp(String.raw`^(${NAME})\s*\{$`)))) {
      // `Foo {` after a declaration elsewhere: more members for it.
      const box = ensure(unquote(m[1] as string));
      blocks.push(box ?? 'skip');
    } else {
      warnings.push(`Unsupported line ignored: ${line}`);
    }
  }

  if (multi) warnings.push('A multi-line block (`note`, `legend`, `<style>`) was never closed; the rest was ignored.');
  if (json) warnings.push('A `json` block was never closed; its content is missing.');
  if (blocks.length > 0) warnings.push('One or more `{` blocks were never closed; closed automatically.');
  return { ast, warnings, origins };
}
