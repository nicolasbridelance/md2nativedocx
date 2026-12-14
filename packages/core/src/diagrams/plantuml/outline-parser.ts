/**
 * Parser for PlantUML's two outline diagrams, `@startmindmap` and `@startwbs`, into the flowchart AST: a tree
 * of boxes joined by plain lines, laid out and drawn (and made SmartArt when it is a single one-sided tree)
 * like any flowchart. A flowchart rather than Mermaid's mindmap AST because these diagrams have two sides,
 * several roots, colours and, in a WBS, extra arrows. Line-oriented and forgiving: an unrecognized line is a
 * warning, never a throw.
 *
 * A link of a two-sided map's left branch is written child to parent, so that the layout puts the child before
 * the root: such a map stays in shapes (a SmartArt would take the leftmost box for the root). A map entirely on
 * the left is an ordinary tree drawn the other way.
 *
 * Supported: OrgMode (`**`), Markdown (`##`, indented) and arithmetic (`++` / `--`) depth notations; boxless
 * nodes (`_`), `[#colour]`, multi-line `:text;` nodes (creole bold and italic kept, other markup reduced to
 * its text); `left side` / `right side` and `--` put a mind map's branches on the other side of the root;
 * `top to bottom` / `left to right` / `right to left direction`. WBS: aliases (`"text" as a`, `(a) text`) and
 * the arrows between them; `<` `>` placement is not kept (every child goes below its parent); an empty
 * boxless node only groups its children under its parent. Ignored with a warning: `<<style>>`s, `<style>`
 * blocks, `skinparam`, `title` and the other display commands, icons; `!include` is never followed.
 * Capped (hostile input): 400 nodes, 100 extra arrows, 60 lines per node.
 */

import type { EdgeType, FlowEdge, FlowNode, Flowchart, LabelToken } from '../../types.js';
import { parseHexColor } from '../../parser/css-style.js';
import { creoleRuns } from './activity-parser.js';

export interface PlantUmlOutlineParseResult {
  ast: Flowchart;
  warnings: string[];
  /** Set for a mind map with branches on both sides: why it cannot be a SmartArt. */
  shapesReason?: string;
}

const MAX_NODES = 400;
const MAX_LINKS = 100;
const MAX_TEXT_LINES = 60;
const MAX_LINE = 2000;

/** Markers (`**`, `##`, `++`, `--`), then modifiers in any order, then a space or the `:` of a long text. */
const NODE = /^(\s*)(\*+|#+|[+-]+)((?:_|<(?!<)|>|\[#[\w]+\]|\([\w.]+\))*)(?=[\s:]|$)\s*(.*)$/;
const LINK = /^([\w.]+)\s*(<?)([-.]+)(>?)\s*([\w.]+)\s*(?:#\S+|<<[^>]*>>|:.*)?$/;
const STYLE_TAG = /\s*<<[^>]*>>\s*$/;

interface Entry {
  depth: number;
  /** The node this entry's children hang from, or `undefined` at the top of an empty grouping root. */
  id: string | undefined;
  left: boolean;
}

/** Parse `@startmindmap` or `@startwbs` text into the flowchart AST. Never throws on malformed input. */
export function parsePlantUmlOutline(source: string): PlantUmlOutlineParseResult {
  const warnings: string[] = [];
  const warned = new Set<string>();
  const warnOnce = (key: string, message: string): void => {
    if (warned.has(key)) return;
    warned.add(key);
    warnings.push(message);
  };
  const wbs = /^\s*@startwbs\b/im.test(source);
  const nodes: FlowNode[] = [];
  const edges: FlowEdge[] = [];
  const ast: Flowchart = { direction: wbs ? 'TD' : 'LR', nodes, edges, subgraphs: [] };
  const aliases = new Map<string, string>();
  const links: Array<{ from: string; to: string; type: EdgeType; line: string }> = [];
  const stack: Entry[] = [];
  const leftEdges = new Set<FlowEdge>();
  let leftSide = false; // after `left side`, until `right side`

  const addNode = (marker: string, modifiers: string, indent: number, raw: string): void => {
    const depth = indent + marker.length - 1;
    while (stack.length > 0 && (stack[stack.length - 1] as Entry).depth >= depth) stack.pop();
    const parent = stack[stack.length - 1];

    let text = raw;
    if (STYLE_TAG.test(text)) {
      warnOnce('style-tag', 'Styles (`<<name>>`) are ignored.');
      text = text.replace(STYLE_TAG, '');
    }
    let alias = /\(([\w.]+)\)/.exec(modifiers)?.[1];
    if (wbs) {
      const named = /^"(.*)"\s+as\s+([\w.]+)$/.exec(text.trim());
      if (named) [text, alias] = [named[1] as string, named[2]];
    }
    if (/<&[\w-]+>/.test(text)) warnOnce('icons', 'Icons (`<&name>`) are not drawn.');
    if (/<img:/i.test(text)) warnOnce('images', 'Images (`<img:...>`) are never fetched; they are left out.');
    const label: { text: string; runs: LabelToken[] } = creoleRuns(text.replace(/<\/?code>/gi, '').replace(/^\s*=+\s*/, ''));
    const boxless = modifiers.includes('_');
    // Which side of the root: `--` and `left side` are a mind map's; a WBS has one side, below.
    const left = !wbs && (parent && parent.left ? true : marker.startsWith('-') || marker.endsWith('-') || leftSide);
    if (wbs && /[<>]/.test(modifiers.replace(/\[[^\]]*\]/g, ''))) warnOnce('sides', 'The `<` / `>` placement of a WBS element is not kept.');

    if (boxless && label.text === '') {
      // An empty boxless node draws nothing: its children hang from its parent.
      stack.push({ depth, id: parent?.id, left });
      return;
    }
    if (nodes.length >= MAX_NODES) return warnOnce('nodes', `Diagram limited to ${MAX_NODES} elements; the rest were ignored.`);
    const id = `__o${nodes.length}`;
    const node: FlowNode = { id, label: label.text, labelRuns: label.runs, shape: wbs ? 'rect' : 'roundRect' };
    const colour = /\[#(\w+)\]/.exec(modifiers)?.[1];
    if (colour !== undefined) {
      const hex = parseHexColor(`#${colour}`) ?? parseHexColor(colour);
      if (hex !== null) node.fill = hex;
      else warnOnce('colour', 'An unknown colour is ignored.');
    }
    if (boxless) {
      node.fill ??= 'FFFFFF';
      node.stroke = node.fill;
    }
    nodes.push(node);
    if (alias !== undefined) aliases.set(alias, id);
    if (parent?.id !== undefined) {
      const edge: FlowEdge = { from: parent.id, to: id, type: 'line', label: null, labelRuns: null };
      edges.push(edge);
      if (left) leftEdges.add(edge);
    }
    stack.push({ depth, id, left });
  };

  let long: { marker: string; modifiers: string; indent: number; lines: string[] } | undefined;
  const closeLong = (): void => {
    if (!long) return;
    addNode(long.marker, long.modifiers, long.indent, long.lines.join('\n'));
    long = undefined;
  };
  /** Add a line of a `:...;` node; `true` once it has its closing `;`. */
  const readLong = (line: string): boolean => {
    if (!long) return true;
    const end = /;\s*(<<[^>]*>>)?\s*$/.exec(line);
    const text = end ? `${line.slice(0, end.index)}${end[1] ?? ''}` : line;
    if (long.lines.length < MAX_TEXT_LINES) long.lines.push(text);
    else warnOnce('long', `A node's text is limited to ${MAX_TEXT_LINES} lines; the rest was cut.`);
    return end !== null;
  };

  let multi: RegExp | undefined; // the end line of a block whose content is ignored
  let inBlockComment = false;
  for (const rawLine of source.split(/\r?\n/)) {
    const full = rawLine.slice(0, MAX_LINE);
    const line = full.trim();
    if (inBlockComment) {
      if (line.includes("'/")) inBlockComment = false;
      continue;
    }
    if (multi) {
      if (multi.test(line)) multi = undefined;
      continue;
    }
    if (long) {
      if (readLong(line)) closeLong();
      continue;
    }
    if (line.length === 0 || line.startsWith("'") || /^@(start|end)(mindmap|wbs|uml)\b/i.test(line)) continue;
    if (line.startsWith("/'")) {
      if (!line.includes("'/", 2)) inBlockComment = true;
      continue;
    }

    let m: RegExpExecArray | null;
    if ((m = NODE.exec(full.trimEnd()))) {
      const [, indent = '', marker = '', modifiers = '', text = ''] = m;
      if (text.startsWith(':')) {
        long = { marker, modifiers, indent: indent.length, lines: [] };
        if (readLong(text.slice(1))) closeLong();
      } else addNode(marker, modifiers, indent.length, text);
    } else if (/^left\s+side$/i.test(line)) {
      leftSide = true;
    } else if (/^right\s+side$/i.test(line)) {
      leftSide = false;
    } else if ((m = /^(top to bottom|left to right|right to left|bottom to top)\s+direction$/i.exec(line))) {
      const directions: Record<string, Flowchart['direction']> = { 'top to bottom': 'TD', 'left to right': 'LR', 'right to left': 'RL', 'bottom to top': 'BT' };
      ast.direction = directions[(m[1] as string).toLowerCase()] as Flowchart['direction'];
    } else if (wbs && (m = LINK.exec(line))) {
      const [, a = '', back = '', shaft = '', head = '', b = ''] = m;
      const dotted = shaft.includes('.');
      const type: EdgeType = back === '' && head === '' ? (dotted ? 'dottedLine' : 'line') : dotted ? 'dotted' : 'arrow';
      if (links.length >= MAX_LINKS) warnOnce('links', `Diagram limited to ${MAX_LINKS} extra arrows; the rest were ignored.`);
      else links.push(back !== '' && head === '' ? { from: b, to: a, type, line } : { from: a, to: b, type, line });
    } else if (/^!include/i.test(line)) {
      warnOnce('include', '`!include` is not followed (it would read a file or a URL); its content is missing.');
    } else if (/^!/.test(line)) {
      warnOnce('preprocessor', 'PlantUML preprocessor lines (`!theme`, `!define`, variables...) are ignored.');
    } else if (/^<style>/i.test(line)) {
      warnOnce('style', '`<style>` blocks are ignored; the diagram uses the default look.');
      if (!/<\/style>\s*$/i.test(line)) multi = /^<\/style>$/i;
    } else if (/^skinparam\b/i.test(line)) {
      warnOnce('skinparam', '`skinparam` styling is ignored; the diagram uses the default look.');
      if (line.endsWith('{')) multi = /^\}$/;
    } else if (/^(?:(?:left|right|center)\s+)?(?:title|header|footer|legend)\b|^caption\b|^(?:hide|show|scale|page|mainframe)\b/i.test(line)) {
      warnOnce('display', 'Titles, captions, headers, footers and legends are not drawn.');
      const block = /^(?:(?:left|right|center)\s+)?(title|header|footer|legend)(?:\s+(?:left|right|center|top|bottom))*$/i.exec(line)?.[1]?.toLowerCase();
      if (block !== undefined) multi = new RegExp(`^end\\s*${block}$`, 'i');
    } else {
      warnings.push(`Unsupported line ignored: ${line}`);
    }
  }
  if (long) {
    warnings.push('A multi-line node (`:...;`) was never closed; closed automatically.');
    closeLong();
  }
  if (multi) warnings.push('A multi-line block (`<style>`, `legend`, `header`...) was never closed; the rest was ignored.');

  const twoSided = leftEdges.size > 0 && leftEdges.size < edges.length;
  if (twoSided) {
    for (const edge of leftEdges) [edge.from, edge.to] = [edge.to, edge.from];
  } else if (leftEdges.size > 0) {
    const mirrored: Record<Flowchart['direction'], Flowchart['direction']> = { LR: 'RL', RL: 'LR', TD: 'BT', BT: 'TD' };
    ast.direction = mirrored[ast.direction];
  }

  for (const link of links) {
    const from = aliases.get(link.from);
    const to = aliases.get(link.to);
    if (from === undefined || to === undefined) warnings.push(`Arrow between unknown elements ignored: ${link.line}`);
    else edges.push({ from, to, type: link.type, label: null, labelRuns: null });
  }
  return { ast, warnings, ...(twoSided ? { shapesReason: 'a SmartArt cannot draw a mind map with branches on both sides' } : {}) };
}
