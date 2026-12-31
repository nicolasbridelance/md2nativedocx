/**
 * An ordinary document laid out as slides (ADR 0019), on Pandoc's JSON: where each slide starts, what is on it, and
 * which of Pandoc's layouts it takes. Pandoc writes the slides; it cuts nothing by itself, so a long section would run
 * off the bottom. The rules, all in the ADR:
 *
 * - a heading of the slide level (`##` unless told otherwise) starts a slide; a lone `#` is the title slide, the
 *   others section slides; `###` gets its own slides when its section does not fit on one;
 * - text that does not fit goes on, never cut nor hidden: a list between two items, a paragraph between two
 *   sentences, a table between two rows with its header repeated. The titles then say "(1/3)", in any language;
 * - a line that announces what follows ("… :", or a line in bold) stays with it;
 * - a diagram, a picture or a table shares its slide with the text before it while both stay readable: text beside a
 *   tall one, above a wide one; else it has a slide of its own.
 *
 * No Node import: the browser converter is meant to run it too.
 *
 * @typedef {import('./textMeasure.mjs').Node} Node
 * @typedef {{ x: number, y: number, cx: number, cy: number }} Zone EMU.
 *
 * What stands for a diagram or a picture in Pandoc's hands.
 * @typedef {object} Visual
 * @property {(zone: Zone) => { src: string, ratio: number, textPt: number }} at Its file name for Pandoc once fitted to a
 *   zone, its width over its height, and the size of its smallest text there (`Infinity` for a picture).
 * @property {Node[]} [title] Its own title, shown as a caption when the document gives none.
 * @property {string[]} [notes] Paragraphs that come with it.
 *
 * @typedef {object} LayoutOptions
 * @property {number} [slideLevel] The heading level that starts a slide.
 * @property {(source: string, language: string) => Visual | null} diagram Draws a block; `null` leaves it as code.
 * @property {(src: string) => Visual | null} picture `null` when the picture cannot be shown.
 * @property {(message: string) => void} warn
 */

import { contentWidths } from '../tableWidths.mjs';
import { CAPTION_CY, EMU_PER_PT, ZONES } from './geometry.mjs';
import { blockHeight, itemHeight, lineCount, listItems, plainText, rowHeight, textHeight, textWidth } from './textMeasure.mjs';

const DIAGRAM_LANGUAGES = new Set(['mermaid', 'plantuml', 'puml']);
const BODY_WIDTH = textWidth(ZONES.body);
const CAPACITY = textHeight(ZONES.body);
/** Beyond this width over height, text goes above rather than beside. */
const WIDE = 1.9;
/** Diagram text of this size reads from the back of a room; below, more room is worth a slide of its own. */
const READABLE_PT = 10;
/** Under this, even with a slide of its own, the person is told. */
const TINY_PT = 7;
/** A title of one line, with the section's name before the subsection's. */
const TITLE_WIDTH = textWidth(ZONES.title);

const NO_ATTR = ['', [], []];
/** @param {Node[]} inlines @returns {Node} */
const para = (inlines) => ({ t: 'Para', c: inlines });
/** @param {string} text @returns {Node[]} */
const words = (text) => text.split(/\s+/).filter(Boolean).flatMap((word, i) => (i === 0 ? [{ t: 'Str', c: word }] : [{ t: 'Space' }, { t: 'Str', c: word }]));
/** @param {Node} block */
const isList = (block) => block.t === 'BulletList' || block.t === 'OrderedList';
/** @param {Node} block @param {string} name */
const hasClass = (block, name) => block.t === 'Div' && block.c[0][1].includes(name);

/** Whether raw HTML holds nothing but comments. Read forward once: an expression for it backtracks exponentially. @param {string} html */
function onlyComments(html) {
  let rest = html.trimStart();
  while (rest.startsWith('<!--')) {
    const end = rest.indexOf('-->', 4);
    if (end === -1) return false;
    rest = rest.slice(end + 3).trimStart();
  }
  return rest === '';
}

/**
 * One piece of the document, in reading order.
 * @typedef {{ kind: 'header', level: number, id: string, inlines: Node[] }
 *   | { kind: 'break' } | { kind: 'text', block: Node, leads?: boolean } | { kind: 'table', block: Node }
 *   | { kind: 'columns', block: Node } | { kind: 'notes', block: Node }
 *   | { kind: 'visual', visual: Visual, caption: Node[] }} Piece
 */

/** @param {Node} block The caption paragraph crossrefs.lua writes after a captioned diagram. */
const captionOf = (block) => (block?.t === 'Div' && block.c[0][2].some((/** @type {string[]} */ [key]) => key === 'md2n-caption') ? block.c[1][0]?.c : undefined);

/** The document as a flat list of {@link Piece}s: diagrams and pictures out of lists, quotes and paragraphs. */
class Reader {
  /** @param {LayoutOptions} options */
  constructor(options) {
    this.options = options;
    /** @type {Piece[]} */
    this.pieces = [];
    this.raw = 0;
  }

  /** @param {Node[]} blocks */
  read(blocks) {
    for (let i = 0; i < blocks.length; i++) {
      const caption = captionOf(blocks[i + 1]);
      if (blocks[i].t === 'CodeBlock' && caption !== undefined) {
        this.code(blocks[i], caption);
        i += 1;
      } else this.block(blocks[i]);
    }
  }

  /** @param {Node} block */
  block(block) {
    switch (block.t) {
      case 'Header':
        this.pieces.push({ kind: 'header', level: block.c[0], id: block.c[1][0], inlines: this.inlines(block.c[2], []) });
        break;
      case 'HorizontalRule': this.pieces.push({ kind: 'break' }); break;
      case 'CodeBlock': this.code(block, []); break;
      case 'Table': this.pieces.push({ kind: 'table', block: this.table(block) }); break;
      case 'Figure': {
        /** @type {Visual[]} */
        const found = [];
        const caption = this.inlines(block.c[1][1].flatMap((/** @type {Node} */ b) => (Array.isArray(b.c) ? b.c : [])), []);
        const rest = this.withoutPictures(block.c[2], found);
        found.forEach((visual, i) => this.pieces.push({ kind: 'visual', visual, caption: i === 0 ? caption : [] }));
        // Without its picture, a figure's caption says what is missing.
        if (found.length === 0 && caption.length > 0) this.text(para([{ t: 'Emph', c: caption }]));
        else if (found.length === 0) this.read(rest);
        break;
      }
      case 'Div':
        if (hasClass(block, 'notes')) this.pieces.push({ kind: 'notes', block });
        else if (hasClass(block, 'md2n-callout')) this.callout(block);
        else if (hasClass(block, 'columns')) this.pieces.push({ kind: 'columns', block });
        else this.read(block.c[1]);
        break;
      case 'BlockQuote':
        if (this.holdsMore(block.c)) this.read(block.c);
        else this.pieces.push({ kind: 'text', block });
        break;
      case 'BulletList': case 'OrderedList': this.list(block); break;
      case 'RawBlock':
        if (/^(la)?tex$/.test(block.c[0]) && /^\s*\\(newpage|pagebreak)\s*$/.test(block.c[1])) this.pieces.push({ kind: 'break' });
        else if (!onlyComments(block.c[1])) this.raw += 1;
        break;
      default: this.text(block);
    }
  }

  /** A paragraph or another text block, then its pictures. @param {Node} block */
  text(block) {
    /** @type {Visual[]} */
    const found = [];
    const [kept] = this.withoutPictures([block], found);
    if (kept && plainText(kept).trim() !== '') this.pieces.push({ kind: 'text', block: kept.t === 'Plain' ? para(kept.c) : kept });
    for (const visual of found) this.pieces.push({ kind: 'visual', visual, caption: [] });
  }

  /** @param {Node} block @param {Node[]} caption */
  code(block, caption) {
    const [[, [language]], source] = block.c;
    const visual = DIAGRAM_LANGUAGES.has(language) ? this.options.diagram(source, language) : null;
    if (visual) {
      this.pieces.push({ kind: 'visual', visual, caption: caption.length > 0 ? caption : (visual.title ?? []) });
      for (const note of visual.notes ?? []) this.text(para(words(note)));
      return;
    }
    if (caption.length > 0) this.pieces.push({ kind: 'text', block: para([{ t: 'Strong', c: caption }]), leads: true });
    this.pieces.push({ kind: 'text', block });
  }

  /** A callout (callouts.lua): its bold title, which announces its text. @param {Node} block */
  callout(block) {
    const [title, ...body] = block.c[1];
    this.pieces.push({ kind: 'text', block: title, leads: true });
    this.read(body);
  }

  /** Whether blocks hold what a text zone cannot: a table, a figure, a picture, a diagram. @param {any} node @returns {boolean} */
  holdsMore(node) {
    if (Array.isArray(node)) return node.some((item) => this.holdsMore(item));
    if (node === null || typeof node !== 'object') return false;
    if (node.t === 'Table' || node.t === 'Figure' || node.t === 'Image') return true;
    if (node.t === 'CodeBlock') return DIAGRAM_LANGUAGES.has(node.c[0][1][0]);
    return this.holdsMore(node.c);
  }

  /** A list, cut after each item that holds a diagram, a picture or a table, which follows it. @param {Node} block */
  list(block) {
    const items = listItems(block);
    if (!this.holdsMore(items)) {
      this.pieces.push({ kind: 'text', block });
      return;
    }
    let start = 0;
    const emit = (/** @type {number} */ from, /** @type {Node[][]} */ part) => {
      if (part.length > 0) this.pieces.push({ kind: 'text', block: listPart(block, from, part) });
    };
    items.forEach((item, i) => {
      if (!this.holdsMore(item)) return;
      const own = item.filter((b) => !this.holdsMore(b));
      const heavy = item.filter((b) => this.holdsMore(b));
      emit(start, [...items.slice(start, i), ...(own.length > 0 ? [own] : [])]);
      this.read(heavy);
      start = i + 1;
    });
    emit(start, items.slice(start));
  }

  /** A table with its pictures as their description: Pandoc puts none in a cell. @param {Node} block */
  table(block) {
    if (holdsDiagram(block)) this.options.warn('a diagram in a table cell is left as code on a slide; put it outside the table to have it drawn');
    return this.describe(block);
  }

  /** Every picture replaced by its description. @param {any} node @returns {any} */
  describe(node) {
    if (Array.isArray(node)) return node.flatMap((item) => (item?.t === 'Image' ? [{ t: 'Emph', c: item.c[1] }] : [this.describe(item)]));
    if (node === null || typeof node !== 'object') return node;
    return 'c' in node ? { ...node, c: this.describe(node.c) } : node;
  }

  /** @param {Node[]} blocks @param {Visual[]} found @returns {Node[]} */
  withoutPictures(blocks, found) {
    return blocks.map((b) => (Array.isArray(b.c) ? { ...b, c: this.inlines(b.c, found) } : b));
  }

  /** Inlines without their pictures: those that can be shown go to `found`, the others leave their description. @param {any} node @param {Visual[]} found @returns {any} */
  inlines(node, found) {
    if (Array.isArray(node)) {
      return node.flatMap((item) => {
        if (item?.t !== 'Image') return [this.inlines(item, found)];
        const visual = this.options.picture(item.c[2][0]);
        if (visual) found.push(visual);
        return visual ? [] : [{ t: 'Emph', c: item.c[1] }];
      });
    }
    if (node === null || typeof node !== 'object') return node;
    return 'c' in node ? { ...node, c: this.inlines(node.c, found) } : node;
  }
}

/** @param {any} node @returns {boolean} */
function holdsDiagram(node) {
  if (Array.isArray(node)) return node.some(holdsDiagram);
  if (node === null || typeof node !== 'object') return false;
  return (node.t === 'CodeBlock' && DIAGRAM_LANGUAGES.has(node.c[0][1][0])) || holdsDiagram(node.c);
}

/** Items `from`… of a list, numbered as they were. @param {Node} list @param {number} from @param {Node[][]} items @returns {Node} */
function listPart(list, from, items) {
  if (list.t === 'BulletList') return { t: 'BulletList', c: items };
  const [start, style, delimiter] = list.c[0];
  return { t: 'OrderedList', c: [[start + from, style, delimiter], items] };
}

/** Where a paragraph may be cut: after a sentence, else after any word. @param {Node[]} inlines @param {boolean} anywhere */
function cuts(inlines, anywhere) {
  /** @type {number[]} */
  const at = [];
  for (let i = 1; i < inlines.length; i++) {
    const before = inlines[i - 1];
    const space = inlines[i].t === 'Space' || inlines[i].t === 'SoftBreak';
    if ((space && (anywhere || /[.!?…]["'»”’)\]]*$/.test(plainText(before)))) || (before.t === 'Str' && /[。！？]$/.test(before.c))) at.push(i);
  }
  return at;
}

/** Chinese and Japanese put no space between sentences: one `Str` each, so that they can be told apart. @param {Node[]} inlines */
const sentences = (inlines) => inlines.flatMap((i) => (i.t === 'Str' && /[。！？]./u.test(i.c) ? i.c.split(/(?<=[。！？])/u).map((/** @type {string} */ c) => ({ t: 'Str', c })) : [i]));

/**
 * A block cut in two so that the first part is at most `room` high, or `null` when it cannot be.
 * @param {Node} block @param {number} room Points.
 * @returns {[Node, Node] | null}
 */
function cut(block, room) {
  if (isList(block)) {
    const items = listItems(block);
    let used = 0;
    let n = 0;
    while (n < items.length && used + itemHeight(items[n], BODY_WIDTH) <= room) used += itemHeight(items[n++], BODY_WIDTH);
    if (n > 0) return n === items.length ? null : [listPart(block, 0, items.slice(0, n)), listPart(block, n, items.slice(n))];
    // An item longer than a slide goes on as an item of its own.
    const [first, ...more] = items[0];
    if (itemHeight(items[0], BODY_WIDTH) <= CAPACITY || (first.t !== 'Para' && first.t !== 'Plain')) return null;
    const halves = cut(para(first.c), room);
    return halves && [listPart(block, 0, [[halves[0]]]), listPart(block, 0, [[halves[1], ...more], ...items.slice(1)])];
  }
  if (block.t === 'Para') {
    const inlines = sentences(block.c);
    for (const anywhere of [false, true]) {
      const best = cuts(inlines, anywhere).filter((i) => blockHeight(para(inlines.slice(0, i)), BODY_WIDTH) <= room).pop();
      if (best !== undefined) return [para(inlines.slice(0, best)), para(inlines.slice(/Space|SoftBreak/.test(inlines[best].t) ? best + 1 : best))];
    }
    return null;
  }
  if (block.t === 'CodeBlock') {
    const lines = block.c[1].split('\n');
    const code = (/** @type {string[]} */ part) => ({ t: 'CodeBlock', c: [block.c[0], part.join('\n')] });
    let n = lines.length - 1;
    while (n > 0 && blockHeight(code(lines.slice(0, n)), BODY_WIDTH) > room) n -= 1;
    return n < 1 ? null : [code(lines.slice(0, n)), code(lines.slice(n))];
  }
  if (block.t === 'DefinitionList' || block.t === 'LineBlock') {
    const part = (/** @type {any[]} */ c) => ({ t: block.t, c });
    let n = block.c.length - 1;
    while (n > 0 && blockHeight(part(block.c.slice(0, n)), BODY_WIDTH) > room) n -= 1;
    return n < 1 ? null : [part(block.c.slice(0, n)), part(block.c.slice(n))];
  }
  return null;
}

/** What is left for the next slide is at least this high when it can be, in points: no lonely last line. */
const LEAST_LEFT = 90;

/** A line that belongs with what follows it: one that ends with a colon, or a title written in bold. @param {Node} block */
const announces = (block) => block.t === 'Para' && (/[:：]\s*$/.test(plainText(block.c)) || (block.c.length === 1 && block.c[0].t === 'Strong'));

/** Room worth filling before going on to the next slide, in points: about four lines. */
const WORTH_FILLING = 110;

/** @typedef {{ inlines: Node[], id: string, slides: number }} Title */

class Deck {
  /** @param {LayoutOptions} options */
  constructor(options) {
    this.options = options;
    /** @type {Array<{ title: Title | null, blocks: Node[], section?: boolean }>} */
    this.slides = [];
    /** @type {Title | null} */
    this.title = null;
    this.clear();
  }

  clear() {
    /** @type {Array<{ block: Node, leads: boolean }>} */
    this.text = [];
    /** @type {Node[]} */
    this.notes = [];
    this.used = 0;
  }

  /** @param {Node[]} inlines @param {string} id */
  open(inlines, id) {
    this.flush();
    this.title = { inlines, id, slides: 0 };
  }

  /** @param {Node[]} inlines @param {string} id */
  section(inlines, id) {
    this.flush();
    this.slides.push({ title: { inlines, id, slides: 1 }, blocks: [], section: true });
    this.title = { inlines, id: '', slides: 0 };
  }

  /** Ends the slide with `blocks`, or with its text alone. @param {Node[]} [blocks] */
  flush(blocks = this.text.map(({ block }) => block)) {
    if (blocks.length > 0) {
      this.slides.push({ title: this.title, blocks: [...blocks, ...this.notes] });
      if (this.title) this.title.slides += 1;
      this.clear();
    } else if (this.notes.length > 0 && this.slides.length > 0) {
      this.slides[this.slides.length - 1].blocks.push(...this.notes);
      this.clear();
    }
  }

  /** Ends the slide, taking to the next one the lines that announce what comes. @returns {boolean} Whether a slide ended. */
  next() {
    let kept = this.text.length;
    while (kept > 0 && this.text[kept - 1].leads) kept -= 1;
    if (kept === 0) return false;
    const carried = this.text.splice(kept);
    this.flush();
    for (const { block } of carried) this.put(block, true);
    return true;
  }

  /** @param {Node} block @param {boolean} [leads] */
  put(block, leads = false) {
    this.text.push({ block, leads: leads || announces(block) });
    this.used += blockHeight(block, BODY_WIDTH);
  }

  /** @param {Node} block @param {boolean} [leads] */
  add(block, leads) {
    const height = blockHeight(block, BODY_WIDTH);
    const room = CAPACITY - this.used;
    if (height <= room) {
      this.put(block, leads);
      return;
    }
    // A list goes on from the slide it started on; a paragraph or code moves whole when one slide can hold it.
    const share = height - room < LEAST_LEFT ? Math.min(room, Math.max(height - LEAST_LEFT, height / 2)) : room;
    const parts = room >= WORTH_FILLING && (isList(block) || height > CAPACITY) ? cut(block, share) : null;
    if (parts) {
      this.put(parts[0]);
      this.flush();
      this.add(parts[1]);
    } else if (this.next()) this.add(block, leads);
    else {
      const rest = cut(block, room);
      if (rest) {
        this.put(rest[0]);
        this.flush();
        this.add(rest[1]);
        return;
      }
      if (this.text.length > 0) {
        this.flush();
        this.add(block, leads);
        return;
      }
      this.options.warn(`too long for one slide, and it cannot be cut: "${plainText(block).trim().slice(0, 60)}…"`);
      this.put(block, leads);
      this.flush();
    }
  }

  textBlocks() {
    return this.text.map(({ block }) => block);
  }

  /** Whether the slide's text fits a narrower or lower zone. @param {Zone} zone */
  textFits(zone) {
    if (this.text.length === 0 || this.text.some(({ block }) => block.t === 'CodeBlock')) return false;
    return this.textBlocks().reduce((sum, block) => sum + blockHeight(block, textWidth(zone)), 0) <= textHeight(zone);
  }

  /** @param {Visual} visual @param {Node[]} caption */
  picture(visual, caption) {
    const under = (/** @type {Zone} */ zone) => (caption.length > 0 ? { ...zone, cy: zone.cy - CAPTION_CY } : zone);
    const full = visual.at(under(ZONES.body));
    // A description, not a `Figure`: Pandoc writes only the former under the picture, and 3.1.3 gives a `Figure` after
    // text the whole slide, over that text.
    const image = (/** @type {string} */ src) => para([{ t: 'Image', c: [NO_ATTR, caption, [src, '']] }]);
    const beside = () => {
      if (!this.textFits(ZONES.sideText)) return null;
      const at = visual.at(under(ZONES.sidePicture));
      return { at, blocks: [div(['columns'], [div(['column'], this.textBlocks()), div(['column'], [image(at.src)])])] };
    };
    const above = () => {
      if (!this.textFits(ZONES.bandText)) return null;
      const at = visual.at(under(ZONES.underBand));
      return { at, blocks: [...this.textBlocks(), image(at.src)] };
    };
    const place = () => {
      for (const way of full.ratio > WIDE ? [above, beside] : [beside, above]) {
        const placed = way();
        if (placed && placed.at.textPt >= Math.min(READABLE_PT, full.textPt * 0.85)) {
          this.flush(placed.blocks);
          return true;
        }
      }
      return false;
    };
    if (place()) return;
    if (this.next() && place()) return;
    this.flush();
    this.flush([image(full.src)]);
    if (full.textPt < TINY_PT) this.options.warn(`a diagram's text is ${full.textPt.toFixed(1)} pt on its slide, hard to read from afar; splitting the diagram would help`);
  }

  /** @param {Node} block A Pandoc `Table`. */
  table(block) {
    if (plainText(block.c.slice(3)).trim() === '') return;
    const [attr, caption, colspecs, head, bodies, foot] = block.c;
    const given = colspecs.map((/** @type {any} */ spec) => (spec[1].t === 'ColWidth' ? spec[1].c : undefined));
    const widths = contentWidths(block.c, given, BODY_WIDTH * 20) ?? given.map((/** @type {number | undefined} */ w) => w ?? 1 / given.length);
    const total = widths.reduce((/** @type {number} */ a, /** @type {number} */ b) => a + b, 0) || 1;
    const shares = widths.map((/** @type {number} */ w) => w / total);
    const specs = colspecs.map((/** @type {any} */ spec, /** @type {number} */ i) => [spec[0], { t: 'ColWidth', c: shares[i] }]);
    const points = shares.map((/** @type {number} */ w) => (w * ZONES.body.cx) / EMU_PER_PT);
    const rows = [...bodies.flatMap((/** @type {any} */ body) => [...body[2], ...body[3]]), ...foot[1]];
    const heights = rows.map((row) => rowHeight(row, points));
    const headHeight = head[1].reduce((/** @type {number} */ sum, /** @type {any} */ row) => sum + rowHeight(row, points), 0);
    const captionHeight = caption[1].length > 0 ? CAPTION_CY / EMU_PER_PT : 0;
    const room = (/** @type {Zone} */ zone) => zone.cy / EMU_PER_PT - captionHeight - headHeight;
    const all = heights.reduce((a, b) => a + b, 0);
    const part = (/** @type {any[]} */ some) => ({ t: 'Table', c: [attr, caption, specs, head, [[NO_ATTR, bodies[0]?.[1] ?? 0, [], some]], [NO_ATTR, []]] });

    if (!this.textFits(ZONES.bandText)) this.next();
    if (this.textFits(ZONES.bandText) && all <= room(ZONES.underBand)) {
      this.flush([...this.textBlocks(), part(rows)]);
      return;
    }
    // Leading text shares the first slide of a table that needs several.
    const shared = this.textFits(ZONES.bandText) && all > room(ZONES.body);
    if (!shared) this.flush();
    const breakable = unspannedRows(rows);
    let at = 0;
    let left = all;
    while (at < rows.length) {
      const first = at === 0 && shared;
      const most = room(first ? ZONES.underBand : ZONES.body);
      // The rows left, shared evenly rather than one lonely row on the last slide.
      const wanted = first ? most : Math.min(most, left / Math.ceil(left / most));
      let end = at;
      let used = 0;
      while (end < rows.length && (end === at || !breakable[end] || (used + heights[end] <= most && used < wanted - 1))) used += heights[end++];
      this.flush([...(first ? this.textBlocks() : []), part(rows.slice(at, end))]);
      at = end;
      left -= used;
    }
    if (rows.length === 0) this.flush([part([])]);
  }

  /** The writer's own columns: a slide as they made it, its diagrams drawn. @param {Node} block */
  columns(block) {
    this.flush();
    const columns = block.c[1].filter((/** @type {Node} */ b) => hasClass(b, 'column'));
    this.flush([div(['columns'], columns.map((/** @type {Node} */ column) => {
      const reader = new Reader(this.options);
      reader.read(column.c[1]);
      return div(['column'], reader.pieces.flatMap((piece) => {
        if (piece.kind === 'text' || piece.kind === 'table') return [piece.block];
        if (piece.kind !== 'visual') return [];
        return [para([{ t: 'Image', c: [NO_ATTR, [], [piece.visual.at(ZONES.sidePicture).src, '']] }])];
      }));
    }))]);
  }

  /** The slides as Pandoc reads them with `--slide-level=2`. @returns {Node[]} */
  blocks() {
    /** @type {Map<Title, number>} */
    const seen = new Map();
    return this.slides.flatMap(({ title, blocks, section }) => {
      if (!title) return [{ t: 'HorizontalRule' }, ...blocks];
      const n = (seen.get(title) ?? 0) + 1;
      seen.set(title, n);
      const count = title.slides > 1 ? [{ t: 'Space' }, { t: 'Str', c: `(${n}/${title.slides})` }] : [];
      return [{ t: 'Header', c: [section ? 1 : 2, [n === 1 ? title.id : '', [], []], [...title.inlines, ...count]] }, ...blocks];
    });
  }
}

/** @param {string[]} classes @param {Node[]} blocks @returns {Node} */
const div = (classes, blocks) => ({ t: 'Div', c: [['', classes, []], blocks] });

/** For each row, whether the table may be cut before it: no cell above reaches it. @param {any[]} rows */
function unspannedRows(rows) {
  let reach = 0;
  return rows.map((row, i) => {
    const free = i >= reach;
    for (const [, , span] of row[1]) reach = Math.max(reach, i + span);
    return free;
  });
}

/** The heading level that starts a slide: `##`, else what the document has. @param {Piece[]} pieces */
function slideLevelOf(pieces) {
  const levels = pieces.flatMap((p) => (p.kind === 'header' ? [p.level] : []));
  if (levels.includes(2)) return 2;
  const deeper = levels.filter((level) => level > 2);
  const tops = levels.filter((level) => level === 1).length;
  if (tops > 1) return 1;
  return deeper.length > 0 ? Math.min(...deeper) : 2;
}

/** Whether a section fits on one slide, its subheadings in bold. @param {Piece[]} pieces */
function fitsOneSlide(pieces) {
  let height = 0;
  for (const piece of pieces) {
    if (piece.kind === 'text') height += blockHeight(piece.block, BODY_WIDTH);
    else if (piece.kind === 'header') height += blockHeight(para(piece.inlines), BODY_WIDTH);
    else if (piece.kind !== 'notes') return false;
  }
  return height <= CAPACITY;
}

/**
 * The document as slides: Pandoc's JSON for `-t pptx --slide-level=2`.
 * @param {{ 'pandoc-api-version': number[], meta: Record<string, any>, blocks: Node[] }} ast
 * @param {LayoutOptions} options
 */
export function layoutSlides(ast, options) {
  const reader = new Reader(options);
  reader.read(ast.blocks);
  if (reader.raw > 0) options.warn(`${reader.raw} piece(s) of raw HTML or other raw markup left out`);
  const { pieces } = reader;
  const level = options.slideLevel ?? slideLevelOf(pieces);
  const meta = { ...ast.meta };
  // Pandoc would read the picture it names.
  delete meta['background-image'];

  const headers = pieces.filter((p) => p.kind === 'header');
  const first = headers[0];
  const lone = first?.level === 1 && level > 1 && headers.filter((h) => h.level === 1).length === 1 ? first : null;
  // Under a title of its own, a lone `#` heads the text that follows it, or a section slide when none does.
  const afterLone = lone ? pieces[pieces.indexOf(lone) + 1] : undefined;
  const heads = meta.title === undefined || (afterLone !== undefined && afterLone.kind !== 'header' && afterLone.kind !== 'break');
  if (lone && meta.title === undefined) meta.title = { t: 'MetaInlines', c: lone.inlines };

  const deck = new Deck(options);
  /** @type {Node[]} */
  let heading = [];
  let split = false;
  pieces.forEach((piece, i) => {
    switch (piece.kind) {
      case 'header':
        if (piece === lone && heads) deck.open(piece.inlines, piece.id);
        else if (piece.level < level) {
          deck.section(piece.inlines, piece.id);
          heading = [];
        } else if (piece.level === level) {
          deck.open(piece.inlines, piece.id);
          heading = piece.inlines;
          const end = pieces.findIndex((p, k) => k > i && (p.kind === 'break' || (p.kind === 'header' && p.level <= level)));
          split = !fitsOneSlide(pieces.slice(i + 1, end === -1 ? undefined : end));
        } else if (piece.level === level + 1 && split) {
          const both = [...heading, { t: 'Str', c: ' — ' }, ...piece.inlines];
          const oneLine = heading.length > 0 && lineCount(`${plainText(both)} (1/9)`, TITLE_WIDTH * 0.92, 28) === 1;
          deck.open(oneLine ? both : piece.inlines, piece.id);
        } else deck.add(para([{ t: 'Strong', c: piece.inlines }]), true);
        break;
      case 'break': deck.flush(); break;
      case 'text': deck.add(piece.block, piece.leads); break;
      case 'notes': deck.notes.push(piece.block); break;
      case 'table': deck.table(piece.block); break;
      case 'columns': deck.columns(piece.block); break;
      default: deck.picture(piece.visual, piece.caption);
    }
  });
  deck.flush();
  return { ...ast, meta, blocks: deck.blocks() };
}
