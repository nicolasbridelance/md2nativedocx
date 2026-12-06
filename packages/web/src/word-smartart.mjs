/**
 * Our SmartArt read back as Mermaid: the add-in's way back (ADR 0014), step 2 of the round trip.
 *
 * A SmartArt this project wrote keeps, in its data part (`word/diagrams/dataN.xml`), the URN of the layout that
 * drew it (`loTypeId` on the document point, `urn:md2nativedocx/smartart-layout/…`) and its content as a tree of
 * points joined by `parOf` connections: what Word's Text Pane edits. Word rewrites the ids as GUIDs and keeps the
 * rest (seen 2026-12-06 in `Range.WordOpenXML` of Word 16.0.20625, same form as `getOoxml()`), so a SmartArt
 * the person edited in Word (a step added, a branch moved, a label retyped) comes back with those edits.
 *
 * Each layout comes back as the Mermaid that draws it again, the same SmartArt once pasted:
 * - process (`chain1`), hierarchy (`tree1`, `tree-deep1`) and cycle (`cycle1`) as a `flowchart` in the layout's
 *   direction, each node keeping its shape (diamond, circle…: the `a:prstGeom` Word keeps on the box) and its
 *   own fill. A `mindmap`, a `treeView`, a `classDiagram`, a `stateDiagram` or a `gitGraph` drawn as SmartArt
 *   comes back as that flowchart: the layout does not say which it was, and the flowchart is the one source
 *   that redraws every direction. A labelled edge stays folded in its node (`label : node`), as drawn;
 * - time line (`timeline1`) as a `timeline`: first line the period, the next ones its events;
 * - grouped time line (`timeline1-grouped`) as a `journey` when every card reads as a task (a line of five
 *   stars, then the actors), otherwise as a `timeline` with sections;
 * - grouped list (`kanban1`) as a `kanban`: a card's second line (ticket · assignee · priority) back to its
 *   fields when they can be told apart, otherwise kept in the title.
 *
 * Anything else (a SmartArt of Word's own layouts, or one whose layout the person changed in Word) returns
 * `null` and stays `[drawing: …]`. Text is escaped with Mermaid's entities (`#quot;`, `#58;`…) where it would
 * otherwise end a label or a statement, so a label can never become syntax.
 */

const LAYOUT = /^urn:md2nativedocx\/smartart-layout\/(chain1|tree-deep1|tree1|cycle1|timeline1-grouped|timeline1|kanban1)(.*)$/;

/** Mermaid flowchart syntax for each preset our generators write on a box (inverse of `PRST_BY_SHAPE`). */
const SHAPE_BY_PRST = Object.freeze({
  diamond: ['{', '}'],
  can: ['[(', ')]'],
  ellipse: ['((', '))'],
  hexagon: ['{{', '}}'],
  parallelogram: ['[/', '/]'],
  trapezoid: ['[/', '\\]'],
  flowChartManualOperation: ['[\\', '/]'],
  flowChartPredefinedProcess: ['[[', ']]'],
  homePlate: ['>', ']'],
});

/** Presets with no bracket syntax, by the `@{ shape: … }` name Mermaid and our parser both read. */
const SHAPE_NAME_BY_PRST = Object.freeze({
  flowChartDocument: 'doc',
  flowChartPunchedCard: 'card',
  flowChartDelay: 'delay',
  flowChartExtract: 'tri',
  flowChartMerge: 'flip-tri',
  flowChartInternalStorage: 'win-pane',
  flowChartCollate: 'hourglass',
  flowChartDisplay: 'curv-trap',
  lightningBolt: 'bolt',
  leftBrace: 'brace',
  rightBrace: 'brace-r',
  bracePair: 'braces',
  flowChartOr: 'cross-circ',
  flowChartSummingJunction: 'f-circ',
  flowChartPunchedTape: 'flag',
  flowChartMagneticDrum: 'h-cyl',
  flowChartMagneticDisk: 'lin-cyl',
  flowChartManualInput: 'sl-rect',
});

const KANBAN_PRIORITIES = ['Very High', 'High', 'Low', 'Very Low'];

/**
 * @typedef {{ text: string, bold?: boolean, italic?: boolean } | { break: true }} Token
 * @typedef {{ id: string, text: Token[], geom?: string, fill?: string, children: Point[] }} Point
 */

const XML_ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

/** XML character data back to text. @param {string} s */
function xmlText(s) {
  return s.replace(/&(?:(amp|lt|gt|quot|apos)|#(\d+)|#x([0-9a-fA-F]+));/g, (whole, name, dec, hex) => {
    if (name) return XML_ENTITIES[/** @type {keyof typeof XML_ENTITIES} */ (name)];
    const code = dec ? Number(dec) : Number.parseInt(hex, 16);
    return code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });
}

/** Attributes of a start tag. @param {string} tag @returns {Record<string, string>} */
function attributes(tag) {
  return Object.fromEntries([...tag.matchAll(/([\w:]+)\s*=\s*"([^"]*)"/g)].map((a) => [a[1], xmlText(a[2])]));
}

/**
 * A point's text: its paragraphs' runs, bold and italic kept, line breaks and paragraph ends as breaks.
 * @param {string} body The content of `<dgm:t>`. @returns {Token[]}
 */
function pointText(body) {
  /** @type {Token[]} */
  const tokens = [];
  for (const p of body.matchAll(/<a:p\b[^>]*?(?:\/>|>([\s\S]*?)<\/a:p>)/g)) {
    if (tokens.length) tokens.push({ break: true });
    for (const piece of (p[1] ?? '').matchAll(/<a:br\b[^>]*?(?:\/>|>[\s\S]*?<\/a:br>)|<a:r\b[^>]*>([\s\S]*?)<\/a:r>/g)) {
      if (piece[0].startsWith('<a:br')) {
        tokens.push({ break: true });
        continue;
      }
      const run = piece[1] ?? '';
      const rPr = /<a:rPr\b[^>]*>/.exec(run)?.[0] ?? '';
      const text = xmlText([...run.matchAll(/<a:t>([^<]*)<\/a:t>|<a:t\/>/g)].map((t) => t[1] ?? '').join(''));
      if (text) tokens.push({ text, ...(/\sb="(1|true)"/.test(rPr) ? { bold: true } : {}), ...(/\si="(1|true)"/.test(rPr) ? { italic: true } : {}) });
    }
  }
  return tokens;
}

/** Plain lines of a text. @param {Token[]} tokens */
function lines(tokens) {
  const out = [''];
  for (const t of tokens) {
    if ('break' in t) out.push('');
    else out[out.length - 1] += t.text;
  }
  return out.map((l) => l.trim());
}

/**
 * The layout and the content tree of a SmartArt data part, or `null` when it is not one of ours.
 * @param {string} dataXml
 * @returns {{ layout: string, variant: string, roots: Point[] } | null}
 */
function readDataModel(dataXml) {
  /** @type {Map<string, { type: string, body: string, prSet: Record<string, string> }>} */
  const points = new Map();
  for (const m of dataXml.matchAll(/<dgm:pt\b([^>]*?)(?:\/>|>([\s\S]*?)<\/dgm:pt>)/g)) {
    const a = attributes(m[1]);
    if (!a.modelId) continue;
    const body = m[2] ?? '';
    points.set(a.modelId, { type: a.type ?? 'node', body, prSet: attributes(/<dgm:prSet\b[^>]*>/.exec(body)?.[0] ?? '') });
  }
  const doc = [...points].find(([, p]) => p.type === 'doc');
  const layout = doc ? LAYOUT.exec(doc[1].prSet.loTypeId ?? '') : null;
  if (!doc || !layout) return null;

  /** @type {Map<string, Array<{ to: string, ord: number }>>} */
  const children = new Map();
  for (const m of dataXml.matchAll(/<dgm:cxn\b([^>]*?)\/?>/g)) {
    const a = attributes(m[1]);
    if ((a.type ?? 'parOf') !== 'parOf' || !a.srcId || !a.destId) continue;
    if (!children.has(a.srcId)) children.set(a.srcId, []);
    children.get(a.srcId)?.push({ to: a.destId, ord: Number(a.srcOrd) || 0 });
  }
  // The box's own shape is on its presentation point (Word's right-click > Change Shape).
  /** @type {Map<string, string>} */
  const geomOf = new Map();
  for (const p of points.values()) {
    const geom = p.type === 'pres' ? /<a:prstGeom\b[^>]*\bprst="(\w+)"/.exec(p.body)?.[1] : undefined;
    if (geom && p.prSet.presAssocID && !geomOf.has(p.prSet.presAssocID)) geomOf.set(p.prSet.presAssocID, geom);
  }

  const seen = new Set([doc[0]]);
  /** @param {string} id @returns {Point[]} */
  const tree = (id) =>
    (children.get(id) ?? [])
      .sort((x, y) => x.ord - y.ord)
      .flatMap(({ to }) => {
        const p = points.get(to);
        if (!p || seen.has(to) || (p.type !== 'node' && p.type !== 'asst')) return [];
        seen.add(to);
        const spPr = /<dgm:spPr>([\s\S]*?)<\/dgm:spPr>/.exec(p.body)?.[1] ?? '';
        const fill = /^<a:solidFill><a:srgbClr val="([0-9A-Fa-f]{6})"/.exec(spPr)?.[1];
        const geom = geomOf.get(to);
        return [{ id: to, text: pointText(/<dgm:t>([\s\S]*?)<\/dgm:t>/.exec(p.body)?.[1] ?? ''), ...(geom ? { geom } : {}), ...(fill ? { fill: fill.toUpperCase() } : {}), children: tree(to) }];
      });
  const roots = tree(doc[0]);
  return roots.length ? { layout: layout[1], variant: layout[2], roots } : null;
}

/**
 * Text made safe for a Mermaid source: a `#` or `&` that would start an entity, and the characters in
 * `special`, written as Mermaid entities (decoded back by Mermaid and by this project's parsers).
 * @param {string} text @param {string} special
 */
function escapeMermaid(text, special) {
  const escaped = text
    .replace(/#(?=(?:\d{1,7}|[A-Za-z][A-Za-z0-9]{1,8});)/g, '#35;')
    .replace(/&(?=(?:#x?[0-9A-Fa-f]{1,7}|[A-Za-z][A-Za-z0-9]{1,8});)/g, '#38;');
  return [...escaped].map((c) => (special.includes(c) && c !== '#' ? `#${ENTITY_NAMES[/** @type {keyof typeof ENTITY_NAMES} */ (c)] ?? c.codePointAt(0)};` : c)).join('');
}

/** Characters written by name rather than code point, for a source people read. */
const ENTITY_NAMES = Object.freeze({ '"': 'quot', '<': 'lt', '>': 'gt' });

/** A flowchart label (inside `"…"`): bold, italic and line breaks as Mermaid's HTML tags. @param {Token[]} tokens */
function flowLabel(tokens) {
  const label = tokens
    .map((t) => {
      if ('break' in t) return '<br/>';
      const text = escapeMermaid(t.text, '"<>`');
      if (!text.trim()) return text;
      const open = (t.bold ? '<b>' : '') + (t.italic ? '<i>' : '');
      const close = (t.italic ? '</i>' : '') + (t.bold ? '</b>' : '');
      return open + text + close;
    })
    .join('')
    .replace(/^(<br\/>)+|(<br\/>)+$/g, '');
  return label.trim() ? label : ' ';
}

/** @param {Point} p @param {string} id */
function flowNode(p, id) {
  const label = `"${flowLabel(p.text)}"`;
  const name = p.geom ? SHAPE_NAME_BY_PRST[/** @type {keyof typeof SHAPE_NAME_BY_PRST} */ (p.geom)] : undefined;
  if (name) return `${id}@{ shape: ${name}, label: ${label} }`;
  const [open, close] = (p.geom && SHAPE_BY_PRST[/** @type {keyof typeof SHAPE_BY_PRST} */ (p.geom)]) || ['[', ']'];
  return `${id}${open}${label}${close}`;
}

/**
 * Process, hierarchy and cycle as a flowchart: the top-level points in sequence (process, cycle, closed for the
 * cycle), every point linked to its children.
 * @param {string} layout @param {string} variant @param {Point[]} roots
 */
function flowchartSource(layout, variant, roots) {
  const direction = /-(td|lr|bt|rl)(?:-|$)/.exec(variant)?.[1]?.toUpperCase() ?? (layout === 'chain1' || layout === 'cycle1' ? 'LR' : 'TD');
  /** @type {string[]} */
  const nodes = [];
  /** @type {string[]} */
  const styles = [];
  /** @type {string[]} */
  const edges = [];
  /** @type {Map<Point, string>} */
  const ids = new Map();
  /** @param {Point} p */
  const declare = (p) => {
    const id = `n${ids.size + 1}`;
    ids.set(p, id);
    nodes.push(`  ${flowNode(p, id)}`);
    if (p.fill) styles.push(`  style ${id} fill:#${p.fill}`);
    p.children.forEach(declare);
  };
  roots.forEach(declare);
  /** @param {Point} p */
  const link = (p) => {
    for (const child of p.children) {
      edges.push(`  ${ids.get(p)} --> ${ids.get(child)}`);
      link(child);
    }
  };
  roots.forEach(link);
  const top = roots.map((p) => /** @type {string} */ (ids.get(p)));
  /** @type {string[]} */
  const sequence = [];
  if (layout === 'chain1' || layout === 'cycle1') {
    for (let i = 1; i < top.length; i++) sequence.push(`  ${top[i - 1]} --> ${top[i]}`);
    if (layout === 'cycle1' && top.length > 1) sequence.push(`  ${top[top.length - 1]} --> ${top[0]}`);
  }
  return [`flowchart ${direction}`, ...nodes, ...sequence, ...edges, ...styles].join('\n');
}

/** Every point under `p`, depth first. @param {Point} p @returns {Point[]} */
const descendants = (p) => p.children.flatMap((c) => [c, ...descendants(c)]);

/** A time line period: its first line, then one event per further line (and per point under it). @param {Point} p */
function periodLine(p) {
  const [label, ...events] = lines(p.text).filter(Boolean);
  const all = [...events, ...descendants(p).flatMap((d) => lines(d.text).filter(Boolean))];
  const safe = (/** @type {string} */ s) => escapeMermaid(s, ':<>');
  return [safe(label ?? ' '), ...all.map(safe)].join(' : ');
}

/** @param {Point[]} roots */
function timelineSource(roots) {
  return ['timeline', ...roots.map((p) => `  ${periodLine(p)}`)].join('\n');
}

const STARS = /^([★]*)([☆]*)$/;

/** @param {Point} card */
const isJourneyTask = (card) => {
  const [, stars] = lines(card.text);
  return card.children.length === 0 && stars?.length === 5 && STARS.test(stars);
};

/** Grouped time line: a `journey` when every card is a task, else a `timeline` with sections. @param {Point[]} groups */
function groupedSource(groups) {
  const cards = groups.flatMap((g) => g.children);
  const journey = cards.length > 0 && cards.every(isJourneyTask);
  const out = [journey ? 'journey' : 'timeline'];
  for (const g of groups) {
    const title = lines(g.text).filter(Boolean).join(' ');
    // An unnamed group is the items before any section; anywhere else it joins the section above it.
    if (title) out.push(`  section ${escapeMermaid(title, '<>')}`);
    for (const card of g.children) {
      if (!journey) {
        out.push(`    ${periodLine(card)}`);
        continue;
      }
      const [task, stars, actors] = lines(card.text);
      const score = (STARS.exec(stars ?? '')?.[1] ?? '').length;
      const who = (actors ?? '').split(',').map((a) => a.trim()).filter(Boolean).map((a) => escapeMermaid(a, ':,<>'));
      out.push(`    ${escapeMermaid(task || ' ', ':<>')}: ${score}${who.length ? `: ${who.join(', ')}` : ''}`);
    }
  }
  return out.join('\n');
}

/**
 * A kanban card: its bold lines are the title; a further line `ticket · assignee · priority` goes back to its
 * fields when the priority is one Mermaid knows and the rest is two parts, otherwise it stays in the title.
 * @param {Point} card @param {string} id
 */
function kanbanCard(card, id) {
  /** @type {string[]} */
  const titleLines = [];
  /** @type {string[]} */
  const rest = [];
  let line = '';
  let bold = true;
  const flush = () => {
    if (line.trim()) (bold ? titleLines : rest).push(line.trim());
    line = '';
    bold = true;
  };
  for (const t of card.text) {
    if ('break' in t) flush();
    else {
      line += t.text;
      if (t.text.trim() && !t.bold) bold = false;
    }
  }
  flush();
  for (const d of descendants(card)) titleLines.push(...lines(d.text).filter(Boolean));
  /** @type {string[]} */
  const meta = [];
  if (rest.length === 1) {
    const parts = rest[0].split(' · ').map((s) => s.trim());
    const priority = KANBAN_PRIORITIES.find((p) => p.toLowerCase() === parts[parts.length - 1]?.toLowerCase());
    const fields = priority ? parts.slice(0, -1) : parts;
    if (fields.length === 2 || (fields.length === 0 && priority)) {
      if (fields.length === 2) meta.push(`ticket: '${escapeMermaid(fields[0], "',<>")}'`, `assigned: '${escapeMermaid(fields[1], "',<>")}'`);
      if (priority) meta.push(`priority: '${priority}'`);
      rest.length = 0;
    }
  }
  const title = escapeMermaid([...titleLines, ...rest].join(' · ') || ' ', '[]@<>');
  return `${id}[${title}]${meta.length ? `@{ ${meta.join(', ')} }` : ''}`;
}

/** @param {Point[]} columns */
function kanbanSource(columns) {
  const out = ['kanban'];
  let cards = 0;
  columns.forEach((column, i) => {
    out.push(`  column${i + 1}[${escapeMermaid(lines(column.text).filter(Boolean).join(' ') || ' ', '[]@<>')}]`);
    for (const card of column.children) out.push(`    ${kanbanCard(card, `card${++cards}`)}`);
  });
  return out.join('\n');
}

/**
 * The Mermaid source of a SmartArt this project wrote, read from its data part as Word gives it back.
 *
 * @param {string} dataXml The `word/diagrams/dataN.xml` part (a `dgm:dataModel`), as text.
 * @returns {string | null} The source, without fence; `null` when the SmartArt is not drawn by one of this
 *   project's layouts, or holds no content.
 */
export function mermaidFromSmartArt(dataXml) {
  const model = readDataModel(dataXml);
  if (!model) return null;
  switch (model.layout) {
    case 'chain1':
    case 'tree1':
    case 'tree-deep1':
    case 'cycle1':
      return flowchartSource(model.layout, model.variant, model.roots);
    case 'timeline1':
      return timelineSource(model.roots);
    case 'timeline1-grouped':
      return groupedSource(model.roots);
    case 'kanban1':
      return kanbanSource(model.roots);
    default:
      return null;
  }
}
