/**
 * Parser for PlantUML's old activity syntax (`(*) --> "Action"`), into the flowchart AST. PlantUML still reads
 * it and plenty of existing diagrams use it; {@link parsePlantUmlActivityEitherSyntax} sends a diagram here
 * when {@link usesLegacyActivitySyntax} says so. Line-oriented and forgiving: an unrecognized line is a warning,
 * never a throw.
 *
 * The syntax is a list of arrows. Each one starts from an element named on its left or, when the line starts
 * with the arrow, from the last element written; that is how PlantUML reads it, and it is kept as is:
 * - `(*)` is the start when an arrow leaves it and the end when one reaches it (one of each per diagram,
 *   small black discs like the current syntax's `start` / `stop`); `(*top)` is the start too;
 * - `"Text"` (possibly over several lines, `as Alias` after it) and a bare word are actions, found again
 *   later by their text or alias; `===Name===` is a synchronisation bar, drawn as a thin black bar;
 * - `-->`, `->`, `-up->`, `-left->`..., `..>` dotted, `-[hidden]->` invisible; `[label]` after the arrow;
 * - `if "Test" then` / `else` / `endif` make a diamond; a branch's first arrow leaves the diamond, and after
 *   `endif` the flow goes on from the last element written (the end of the `else` branch), as PlantUML draws;
 * - `partition Name { ... }` becomes a subgraph; the same name again adds to it.
 * Arrow directions are left to the layout, as in the other PlantUML diagrams. Ignored with a warning: notes,
 * `<<stereotypes>>`, colours, `title` / `skinparam` / `<style>` / `!pragma`...; `!include` is never followed (it would read a
 * file or a URL). Images (`<img:...>`) are never fetched; links keep only their label.
 * Capped (hostile input): 400 elements, 800 arrows, 30 nested blocks, 60 lines per action.
 */

import type { EdgeType, FlowEdge, FlowNode, Flowchart, LabelToken, NodeShape, Subgraph } from '../../types.js';
import { creoleRuns, parsePlantUmlActivity, type PlantUmlActivityParseResult } from './activity-parser.js';

const MAX_NODES = 400;
const MAX_EDGES = 800;
const MAX_DEPTH = 30;
const MAX_TEXT_LINES = 60;
const MAX_LINE = 2000;

/** `(*)` or `(*top)` at one end of an arrow, or a synchronisation bar starting an arrow or ending one. */
const LEGACY_LINE = /^\(\*(?:top)?\)\s*[-.]|[-.]>\s*(?:\[[^\]]*\]\s*)?\(\*\)\s*$|^={2,}[^=]+={2,}\s*[-.]+>|[-.]>\s*(?:\[[^\]]*\]\s*)?={2,}[^=]+={2,}\s*$/i;

/** Whether `lines` (trimmed) are PlantUML's old activity syntax rather than the current one. */
export function usesLegacyActivitySyntax(lines: readonly string[]): boolean {
  return lines.some((l) => LEGACY_LINE.test(l));
}

/** A PlantUML activity diagram in either syntax, read by the parser of the syntax it uses. */
export function parsePlantUmlActivityEitherSyntax(source: string): PlantUmlActivityParseResult & { shapesReason?: string } {
  return usesLegacyActivitySyntax(source.split(/\r?\n/).map((l) => l.trim())) ? parsePlantUmlLegacyActivity(source) : parsePlantUmlActivity(source);
}

/**
 * An arrow: its shaft, an optional direction or `[style]` followed by the rest of the shaft, and its head. No two
 * quantifiers can take the same characters, so a long hostile line is read in linear time.
 */
const ARROW = /^(-+|\.+)(?:(?:(left|right|up|down|le|ri|do|l|r|u|d)|\[([^\]]*)\])(-*|\.*))?>\s*(?:\[([^\]]*)\])?\s*/i;
/** A synchronisation bar: `===Name===`, `=== Name ===`, `==Name===` (the name is trimmed by the reader). */
const BAR = /^={2,}([^=]+)={2,}/;
/** A bare action name, as a source (it ends where the arrow starts). */
const WORD = /^[\p{L}\p{N}_]+/u;

/** One end of an arrow, as written. */
type End =
  | { kind: 'circle'; top: boolean }
  | { kind: 'bar'; name: string }
  | { kind: 'action'; text: string; alias?: string; quoted: boolean }
  | { kind: 'if'; test: string };

/** Parse PlantUML's old activity syntax into the flowchart AST. Never throws on malformed input. */
export function parsePlantUmlLegacyActivity(source: string): PlantUmlActivityParseResult & { shapesReason?: string } {
  const warnings: string[] = [];
  const warned = new Set<string>();
  const warnOnce = (key: string, message: string): void => {
    if (warned.has(key)) return;
    warned.add(key);
    warnings.push(message);
  };
  const nodes: FlowNode[] = [];
  const edges: FlowEdge[] = [];
  const subgraphs: Subgraph[] = [];
  const partitions = new Map<string, Subgraph>();
  const partitionStack: Subgraph[] = [];
  /** Actions by text and by alias, bars by name, start and end: the node each one is. */
  const names = new Map<string, string>();
  let direction: Flowchart['direction'] = 'TD';
  let hasBar = false;

  const addNode = (label: string, shape: NodeShape, runs: LabelToken[] = label === '' ? [] : [{ text: label }]): string | undefined => {
    if (nodes.length >= MAX_NODES) {
      warnOnce('nodes', `Activity diagram limited to ${MAX_NODES} elements; the rest were ignored.`);
      return undefined;
    }
    const id = `__l${nodes.length}`;
    nodes.push({ id, label, labelRuns: runs, shape });
    partitionStack[partitionStack.length - 1]?.nodeIds.push(id);
    return id;
  };
  const filled = (id: string | undefined): string | undefined => {
    const node = id === undefined ? undefined : nodes.find((n) => n.id === id);
    if (node) [node.fill, node.stroke] = ['000000', '000000'];
    return id;
  };
  /** The node an end names, made the first time it is named. */
  const resolve = (end: End, asSource: boolean): string | undefined => {
    if (end.kind === 'circle') {
      const key = asSource || end.top ? '(*start)' : '(*end)';
      let id = names.get(key);
      if (id === undefined && (id = filled(addNode('', 'ellipse'))) !== undefined) names.set(key, id);
      return id;
    }
    if (end.kind === 'bar') {
      const key = `===${end.name}`;
      let id = names.get(key);
      if (id === undefined && (id = filled(addNode('', 'bar'))) !== undefined) names.set(key, id);
      hasBar = true;
      return id;
    }
    if (end.kind === 'if') {
      const { text, runs } = creoleRuns(end.test);
      return addNode(text, 'diamond', runs);
    }
    const known = (end.quoted ? undefined : names.get(`as ${end.text}`)) ?? names.get(`"${end.text}`);
    if (known !== undefined) {
      if (end.alias !== undefined) names.set(`as ${end.alias}`, known);
      return known;
    }
    if (/<img:/i.test(end.text)) warnOnce('images', 'Images (`<img:...>`) are never fetched; they are left out.');
    const { text, runs } = creoleRuns(end.text);
    const id = addNode(text, 'roundRect', runs);
    if (id !== undefined) {
      names.set(`"${end.text}`, id);
      if (end.alias !== undefined) names.set(`as ${end.alias}`, id);
    }
    return id;
  };
  const addEdge = (from: string, to: string, label: string | undefined, type: EdgeType): void => {
    if (edges.length >= MAX_EDGES) return warnOnce('edges', `Activity diagram limited to ${MAX_EDGES} arrows; the rest were ignored.`);
    const clean = label === undefined ? undefined : creoleRuns(label);
    edges.push(clean && clean.text !== '' ? { from, to, type, label: clean.text, labelRuns: clean.runs } : { from, to, type, label: null, labelRuns: null });
  };

  /** Open `if`s: their diamond, which each branch leaves from. */
  const ifs: string[] = [];
  /** The last element written: where an arrow with nothing on its left starts. */
  let last: string | undefined;

  /** `<<stereotype>>`, `#colour` and `as Alias` after an action, read off its end; warns for what is dropped. */
  const trailer = (rest: string): { alias?: string; rest: string } => {
    let r = rest.trim();
    if (/<<[^>]*>>/.test(r)) {
      warnOnce('stereotype', 'Stereotypes (`<<name>>`) are ignored.');
      r = r.replace(/<<[^>]*>>/g, '').trim();
    }
    const alias = /(?:^|\s)as\s+([\p{L}\p{N}_.]+)\s*$/iu.exec(r);
    if (alias) r = r.slice(0, alias.index).trim();
    if (/(?:^|\s)#[\w]+$/.test(r)) {
      warnOnce('colour', 'Colours on actions and partitions are ignored.');
      r = r.replace(/\s*#[\w]+$/, '').trim();
    }
    return { ...(alias ? { alias: alias[1] as string } : {}), rest: r };
  };

  /** Read the end of an arrow at the start of `text`; `rest` is what follows it. `open` is an unclosed quote. */
  const readEnd = (text: string, asSource: boolean): { end: End; rest: string } | { open: string } | undefined => {
    let m: RegExpExecArray | null;
    if ((m = /^\(\*(top)?\)/i.exec(text))) return { end: { kind: 'circle', top: m[1] !== undefined }, rest: text.slice(m[0].length) };
    if ((m = BAR.exec(text))) return { end: { kind: 'bar', name: (m[1] as string).trim() }, rest: text.slice(m[0].length) };
    if (!asSource && (m = /^if\s+(?:"([^"]*)"|(.*?))\s+then\b/i.exec(text))) return { end: { kind: 'if', test: m[1] ?? m[2] ?? '' }, rest: text.slice(m[0].length) };
    if (text.startsWith('"')) {
      const close = text.indexOf('"', 1);
      if (close < 0) return asSource ? undefined : { open: text.slice(1) };
      const after = text.slice(close + 1);
      // As a source, the alias is what precedes the arrow; as a target, everything after the quote.
      const own = asSource ? /^\s*(?:<<[^>]*>>\s*)?(?:as\s+[\p{L}\p{N}_.]+)?/iu.exec(after)?.[0] ?? '' : after;
      const { alias, rest } = trailer(own);
      if (!asSource && rest !== '') warnings.push(`Text after an action ignored: ${rest}`);
      return { end: { kind: 'action', text: text.slice(1, close), quoted: true, ...(alias ? { alias } : {}) }, rest: after.slice(own.length) };
    }
    if (asSource) {
      if (!(m = WORD.exec(text))) return undefined;
      return { end: { kind: 'action', text: m[0], quoted: false }, rest: text.slice(m[0].length) };
    }
    const { alias, rest } = trailer(text);
    return rest === '' ? undefined : { end: { kind: 'action', text: rest, quoted: false, ...(alias ? { alias } : {}) }, rest: '' };
  };

  /** Draw an arrow from `from` (or the last element) to `to`, and make `to` the last element. */
  const connect = (from: string | undefined, to: End, label: string | undefined, type: EdgeType): void => {
    const source = from ?? last ?? resolve({ kind: 'circle', top: false }, true);
    const target = resolve(to, false);
    if (source === undefined || target === undefined) return;
    addEdge(source, target, label, type);
    if (to.kind === 'if') openIf(target);
    else last = target;
  };
  const openIf = (diamond: string): void => {
    if (ifs.length >= MAX_DEPTH) return warnOnce('depth', `\`if\` blocks nested deeper than ${MAX_DEPTH} levels were ignored.`);
    ifs.push(diamond);
    last = diamond;
  };

  /** An arrow line whose target's quoted text runs on over the next lines. */
  let pending: { from: string | undefined; label: string | undefined; type: EdgeType; lines: string[] } | undefined;
  let multi: RegExp | undefined; // the end line of a block whose content is ignored
  let inBlockComment = false;

  for (const rawLine of source.split(/\r?\n/)) {
    const line = rawLine.trim().slice(0, MAX_LINE);
    if (inBlockComment) {
      if (line.includes("'/")) inBlockComment = false;
      continue;
    }
    if (multi) {
      if (multi.test(line)) multi = undefined;
      continue;
    }
    if (pending) {
      const close = line.indexOf('"');
      if (close < 0) {
        if (pending.lines.length < MAX_TEXT_LINES) pending.lines.push(line);
        else warnOnce('long', `An action's text is limited to ${MAX_TEXT_LINES} lines; the rest was cut.`);
        continue;
      }
      if (pending.lines.length < MAX_TEXT_LINES) pending.lines.push(line.slice(0, close));
      const { alias, rest } = trailer(line.slice(close + 1));
      if (rest !== '') warnings.push(`Text after an action ignored: ${rest}`);
      const { from, label, type, lines } = pending;
      pending = undefined;
      connect(from, { kind: 'action', text: lines.join('\n'), quoted: true, ...(alias ? { alias } : {}) }, label, type);
      continue;
    }
    if (line.length === 0 || line.startsWith("'") || /^@(start|end)uml\b/i.test(line)) continue;
    if (line.startsWith("/'")) {
      if (!line.includes("'/", 2)) inBlockComment = true;
      continue;
    }

    let m: RegExpExecArray | null;
    if ((m = /^if\s+(?:"([^"]*)"|(.*?))\s+then$/i.exec(line))) {
      const { text, runs } = creoleRuns(m[1] ?? m[2] ?? '');
      const diamond = addNode(text, 'diamond', runs);
      if (diamond === undefined) continue;
      const from = last ?? resolve({ kind: 'circle', top: false }, true);
      if (from !== undefined) addEdge(from, diamond, undefined, 'arrow');
      openIf(diamond);
    } else if (/^else$/i.test(line)) {
      const diamond = ifs[ifs.length - 1];
      if (diamond === undefined) warnings.push('`else` without an `if` ignored.');
      else last = diamond;
    } else if (/^end\s*if$/i.test(line)) {
      if (ifs.pop() === undefined) warnings.push('`endif` without an `if` ignored.');
    } else if ((m = /^partition\s+(?:"([^"]*)"|([^{#]+?))\s*(#\w+)?\s*\{$/i.exec(line))) {
      const title = creoleRuns((m[1] ?? m[2] ?? '').trim()).text;
      if (m[3] !== undefined) warnOnce('colour', 'Colours on actions and partitions are ignored.');
      if (partitionStack.length >= MAX_DEPTH) {
        warnOnce('depth', `Partitions nested deeper than ${MAX_DEPTH} levels were ignored.`);
        continue;
      }
      let sg = partitions.get(title);
      if (!sg) {
        sg = { id: `__lsg${subgraphs.length}`, title, nodeIds: [], subgraphIds: [] };
        subgraphs.push(sg);
        partitions.set(title, sg);
        const parent = partitionStack[partitionStack.length - 1];
        if (parent && !parent.subgraphIds.includes(sg.id)) parent.subgraphIds.push(sg.id);
      }
      partitionStack.push(sg);
    } else if (line === '}' || /^end\s*partition$/i.test(line)) {
      if (partitionStack.pop() === undefined) warnings.push('`}` without an open partition ignored.');
    } else if ((m = /^(top to bottom|left to right)\s+direction$/i.exec(line))) {
      direction = (m[1] as string).toLowerCase() === 'left to right' ? 'LR' : 'TD';
    } else if (/^note\b/i.test(line)) {
      warnOnce('note', 'Notes are not drawn in activity diagrams.');
      if (!/(?<!:):(?!:)/.test(line) && !/^note\s+"/i.test(line)) multi = /^end\s*note$/i;
    } else if (/^!include/i.test(line)) {
      warnOnce('include', '`!include` is not followed (it would read a file or a URL); its content is missing.');
    } else if (/^!/.test(line)) {
      warnOnce('preprocessor', 'PlantUML preprocessor lines (`!pragma`, `!theme`, variables...) are ignored.');
    } else if (/^skinparam\b/i.test(line)) {
      warnOnce('skinparam', '`skinparam` styling is ignored; the diagram uses the default look.');
      if (line.endsWith('{')) multi = /^\}$/;
    } else if (/^<style>/i.test(line)) {
      warnOnce('style', '`<style>` blocks are ignored; the diagram uses the default look.');
      if (!/<\/style>\s*$/i.test(line)) multi = /^<\/style>$/i;
    } else if (/^(?:(?:left|right|center)\s+)?(?:title|header|footer|legend)\b|^(?:caption|scale|hide|show|mainframe)\b/i.test(line)) {
      warnOnce('display', 'Display commands (`title`, `header`, `scale`, ...) are ignored.');
      const block = /^(?:(?:left|right|center)\s+)?(title|header|footer|legend)(?:\s+(?:left|right|center|top|bottom))*$/i.exec(line)?.[1]?.toLowerCase();
      if (block !== undefined) multi = new RegExp(`^end\\s*${block}$`, 'i');
    } else {
      readArrowLine(line);
    }
  }

  /** `[source] arrow [label] target`, or a line PlantUML would not read either (a warning). */
  function readArrowLine(line: string): void {
    let from: string | undefined;
    let rest = line;
    if (!ARROW.test(rest)) {
      const source = readEnd(rest, true);
      if (!source || 'open' in source || !ARROW.test(source.rest.trimStart())) {
        warnings.push(`Unsupported line ignored: ${line}`);
        return;
      }
      from = resolve(source.end, true);
      if (from === undefined) return;
      rest = source.rest.trimStart();
    }
    const arrow = ARROW.exec(rest) as RegExpExecArray;
    // The direction (`-left->`) is a layout hint, left to the layout.
    const [whole, shaft = '', , style, , label] = arrow;
    let type: EdgeType = shaft.startsWith('.') ? 'dotted' : 'arrow';
    if (style !== undefined) {
      if (/hidden/i.test(style)) type = 'invisible';
      else if (/dotted|dashed/i.test(style)) type = 'dotted';
      if (/#|bold|plain/i.test(style.replace(/hidden|dotted|dashed/gi, ''))) warnOnce('arrowstyle', 'Arrow colours and thickness (`-[#red]->`) are ignored.');
    }
    const target = readEnd(rest.slice(whole.length), false);
    if (target === undefined) {
      warnings.push(`Arrow without a target ignored: ${line}`);
      return;
    }
    if ('open' in target) {
      pending = { from, label, type, lines: [target.open] };
      return;
    }
    if (target.rest.trim() !== '' && target.end.kind !== 'action') warnings.push(`Text after an arrow's target ignored: ${target.rest.trim()}`);
    connect(from, target.end, label, type);
  }

  if (pending) {
    warnings.push('An action\'s text (`"...`) was never closed; closed automatically.');
    const { from, label, type, lines } = pending;
    connect(from, { kind: 'action', text: lines.join('\n'), quoted: true }, label, type);
  }
  if (multi) warnings.push('A multi-line block (`note`, `legend`, `<style>`) was never closed; the rest was ignored.');
  if (ifs.length > 0) warnings.push('One or more `if` blocks were never closed with `endif`.');
  if (partitionStack.length > 0) warnings.push('A partition was never closed with `}`.');

  // A partition with nothing in it is dropped.
  const used = subgraphs.filter((sg) => sg.nodeIds.length > 0 || sg.subgraphIds.length > 0);
  const usedIds = new Set(used.map((sg) => sg.id));
  for (const sg of used) sg.subgraphIds = sg.subgraphIds.filter((id) => usedIds.has(id));
  return {
    ast: { direction, nodes, edges, subgraphs: used },
    warnings,
    ...(hasBar ? { shapesReason: 'a SmartArt cannot draw a synchronisation bar' } : {}),
  };
}
