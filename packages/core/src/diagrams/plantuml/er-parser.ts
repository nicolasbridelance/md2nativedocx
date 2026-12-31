/**
 * Parser for PlantUML entity-relationship diagrams (information engineering notation: `entity` blocks and
 * crow's-foot relations), into the same AST as Mermaid's `erDiagram` (`../er-diagram/types.ts`), so layout and
 * translation are shared. Line-oriented and forgiving like the other parsers: an unrecognized line is a
 * warning, never a throw.
 *
 * Supported: `entity Name`, `entity "Long name" as alias`, attribute blocks `{ ... }` (each line kept as
 * written, `<<FK>>` shown `«FK»`, creole `**` dropped, `--` and the other separator lines drawn as a rule
 * between attributes); relations with a crow's foot or a plain end on either side (`|o` `||` `}o` `}|`),
 * solid (identifying) or dotted, direction hints, `: label`; `left to right direction`. An entity
 * stereotype and colours are not shown. Ignored with a warning: notes, `skinparam`, `<style>`, display
 * commands, preprocessor lines (`!include` is never followed: it would read a file or a URL).
 * Capped (hostile input): 300 entities, 600 relations, 100 attributes per entity.
 */

import type { ErAttribute, ErCardinality, ErDiagram, ErEntity, ErRelationship } from '../er-diagram/types.js';
import { NamedOrigins, type Origins } from './source-lines.js';

export interface PlantUmlErParseResult {
  ast: ErDiagram;
  warnings: string[];
  /** The lines each element comes from. */
  origins: Origins;
}

const MAX_ENTITIES = 300;
const MAX_RELATIONS = 600;
const MAX_ATTRIBUTES = 100;
const MAX_LINE = 2000;

const NAME = String.raw`"[^"]+"|[\w.$À-￿]+`;
const DECLARATION = new RegExp(String.raw`^entity\s+(${NAME})(?:\s+as\s+(${NAME}))?(.*)$`, 'i');
/** An end next to the left entity, then the shaft (with an optional direction or `[...]` style), then the right end. */
const RELATION = new RegExp(
  String.raw`^(?<a>${NAME})\s*(?<l>\|o|\|\||\}o|\}\|)?(?<shaft>(?:-+|\.+)(?:(?:up|down|left|right|u|d|l|r)?(?:\[[^\]]*\])?)(?:-*|\.*))(?<r>o\||\|\||o\{|\|\{)?\s*(?<b>${NAME})\s*(?::(?<label>.*))?$`,
  'i',
);

const CARDINALITY: Record<string, ErCardinality> = {
  '|o': 'zero-or-one',
  'o|': 'zero-or-one',
  '||': 'exactly-one',
  '}o': 'zero-or-many',
  'o{': 'zero-or-many',
  '}|': 'one-or-many',
  '|{': 'one-or-many',
};

const unquote = (s: string): string => s.trim().replace(/^"(.*)"$/, '$1');
/** What an attribute or a label shows: `<<x>>` as `«x»`, creole bold without its markers. */
const shown = (s: string): string =>
  s
    .replace(/<<\s*(.*?)\s*>>/g, '«$1»')
    .replace(/\*\*(?=\S)([^*]*[^*\s])\*\*/g, '$1')
    .trim();

/** Parse PlantUML entity-relationship text into the shared ER AST. Never throws on malformed input. */
export function parsePlantUmlEr(source: string): PlantUmlErParseResult {
  const warnings: string[] = [];
  const warned = new Set<string>();
  const ast: ErDiagram = { entities: [], relationships: [] };
  const origins: Origins = new Map();
  const named = new NamedOrigins(origins);
  /** The line being read. */
  let lineAt = 0;
  const warnOnce = (key: string, message: string): void => {
    if (warned.has(key)) return;
    warned.add(key);
    warnings.push(message);
  };

  const byId = new Map<string, ErEntity>();
  const ensure = (id: string): ErEntity | undefined => {
    const existing = byId.get(id);
    if (existing) return existing;
    if (ast.entities.length >= MAX_ENTITIES) {
      warnOnce('entities', `Entity diagram limited to ${MAX_ENTITIES} entities; the rest were ignored.`);
      return undefined;
    }
    const entity: ErEntity = { id, attributes: [] };
    ast.entities.push(entity);
    byId.set(id, entity);
    named.add(entity, lineAt, 'mention');
    return entity;
  };

  let open: ErEntity | undefined; // the entity whose attribute block is being read
  let separator = false; // a separator line was read: the next attribute carries it
  let multi: RegExp | undefined; // the end line of a block whose content is ignored (note, legend, style...)
  let inBlockComment = false;
  let inSkinparam = false;

  for (const [index, rawLine] of source.split(/\r?\n/).entries()) {
    lineAt = index;
    const line = rawLine.trim().slice(0, MAX_LINE);
    if (inBlockComment) {
      if (line.includes("'/")) inBlockComment = false;
      continue;
    }
    if (multi) {
      if (multi.test(line)) multi = undefined;
      continue;
    }
    if (inSkinparam) {
      if (line === '}') inSkinparam = false;
      continue;
    }
    if (line.length === 0 || line.startsWith("'") || /^@(start|end)uml\b/i.test(line)) continue;
    if (line.startsWith("/'")) {
      if (!line.includes("'/", 2)) inBlockComment = true;
      continue;
    }

    if (open) {
      if (line === '}') {
        open = undefined;
      } else if (/^(?:--|\.\.|==|__)/.test(line)) {
        if (/^(?:--|\.\.|==|__).+?(?:--|\.\.|==|__)$/.test(line)) warnOnce('titles', 'Titles inside separator lines are not shown.');
        separator = true;
      } else if (open.attributes.length >= MAX_ATTRIBUTES) {
        warnOnce('attributes', `Entities limited to ${MAX_ATTRIBUTES} attributes each; the rest were ignored.`);
      } else {
        const attribute: ErAttribute = { type: '', name: shown(line), keys: [] };
        if (separator && open.attributes.length > 0) attribute.separatorBefore = true;
        separator = false;
        open.attributes.push(attribute);
        origins.set(attribute, { start: index, end: index });
      }
      continue;
    }

    let m: RegExpMatchArray | null;
    if ((m = line.match(DECLARATION))) {
      // `entity "User" as e01` and `entity e01 as "User"`: the quoted side is the label.
      const first = m[1] as string;
      const second = m[2];
      const aliasIsLabel = second !== undefined && second.startsWith('"');
      const id = unquote(second === undefined || aliasIsLabel ? first : second);
      const label = second === undefined ? undefined : unquote(aliasIsLabel ? second : first);
      let rest = (m[3] as string).trim();
      if (/<<.*?>>/.test(rest)) warnOnce('stereotypes', 'Entity stereotypes are not shown.');
      rest = rest.replace(/<<.*?>>/g, '').replace(/#[^\s{]*/g, '').trim();
      const entity = ensure(id);
      if (entity && label !== undefined) entity.label = shown(label);
      if (entity) named.add(entity, index, label !== undefined ? 'label' : 'declaration');
      if (rest === '{') {
        open = entity ?? { id, attributes: [] };
        separator = false;
      } else if (rest !== '' && rest !== '{}') {
        warnings.push(`Unsupported part of a declaration ignored: ${line}`);
      }
    } else if ((m = line.match(RELATION)) && m.groups) {
      const g = m.groups;
      if (g.l === undefined || g.r === undefined) warnOnce('ends', 'A relation end without a crow\'s foot is drawn as "exactly one".');
      if (ast.relationships.length >= MAX_RELATIONS) {
        warnOnce('relations', `Entity diagram limited to ${MAX_RELATIONS} relations; the rest were ignored.`);
        continue;
      }
      const from = ensure(unquote(g.a as string));
      const to = ensure(unquote(g.b as string));
      if (!from || !to) continue;
      const label = shown((g.label ?? '').trim().replace(/^[<>]\s*|\s*[<>]$/g, ''));
      const relation: ErRelationship = {
        from: from.id,
        to: to.id,
        fromCardinality: CARDINALITY[g.l ?? '||'] as ErCardinality,
        toCardinality: CARDINALITY[g.r ?? '||'] as ErCardinality,
        identifying: !(g.shaft as string).startsWith('.'),
        ...(label ? { label } : {}),
      };
      ast.relationships.push(relation);
      origins.set(relation, { start: index, end: index });
    } else if (/^left\s+to\s+right\s+direction$/i.test(line)) {
      ast.direction = 'LR';
    } else if (/^top\s+to\s+bottom\s+direction$/i.test(line)) {
      ast.direction = 'TD';
    } else if (/^!include/i.test(line)) {
      warnOnce('include', '`!include` is not followed (it would read a file or a URL); its content is missing.');
    } else if (/^!/.test(line)) {
      warnOnce('preprocessor', 'PlantUML preprocessor lines (`!theme`, `!define`, variables...) are ignored.');
    } else if (/^skinparam\b/i.test(line)) {
      warnOnce('skinparam', '`skinparam` styling is ignored; the diagram uses the default look.');
      inSkinparam = line.endsWith('{');
    } else if (/^<style>/i.test(line)) {
      warnOnce('style', '`<style>` blocks are ignored; the diagram uses the default look.');
      if (!/<\/style>\s*$/i.test(line)) multi = /^<\/style>$/i;
    } else if (/^(?:hide|show|remove|restore|set|scale|title|caption|header|footer|mainframe|page)\b/i.test(line)) {
      warnOnce('display', 'Display commands (`hide`, `show`, `title`, `set`, ...) are ignored.');
    } else if (/^legend\b/i.test(line)) {
      warnOnce('legend', '`legend` blocks are ignored.');
      multi = /^end\s*legend$/i;
    } else if (/^[hr]?note\b/i.test(line)) {
      warnOnce('note', 'Notes are not drawn in entity diagrams.');
      if (!/(?<!:):(?!:)/.test(line) && !/^[hr]?note\s+"[^"]*"/i.test(line)) multi = /^end\s*[hr]?note$/i;
    } else {
      warnings.push(`Unsupported line ignored: ${line}`);
    }
  }

  if (multi) warnings.push('A multi-line block (`note`, `legend`, `<style>`) was never closed; the rest was ignored.');
  if (open) warnings.push('An entity block was never closed; closed automatically.');
  return { ast, warnings, origins };
}
