/**
 * Numbered captions and cross-references read back in the syntax `packages/pandoc-filter/crossrefs.lua` reads
 * (TODO.md §5.2): a diagram's caption goes back into its block, ```` ```{.mermaid #fig:x caption="…"} ````, a
 * table's under it, `: Caption {#tbl:x}`, and each reference becomes `@fig:x`, `@Fig:x` at the start of a
 * sentence, or `[-@fig:x]` for the number alone, which the way to Word turns into the same words again.
 *
 * Pandoc drops a bookmark nothing links to, and before 3.8.3 does not read a `REF` field as a link, so a caption
 * could lose the bookmark it is known by. {@link withCaptionLinks} makes every caption linked to before Pandoc
 * reads the document, whatever its version; {@link withoutCaptionLinks} takes back what that added.
 *
 * What Pandoc then gives of a `.docx` this project wrote: a caption opens with a hidden bookmark, `_Ref_md2n_N`, its
 * text "Figure 2 : …" (the word and the separator in the document's language), and each reference is a link to
 * that bookmark (`_Ref_md2n_N_n` for the number alone). The label written in the Markdown is in the names of other hidden
 * bookmarks around the same words, as the hexadecimal digits of its bytes ({@link keptLabels}). Without them (a document
 * made before 2026-12-31, a bookmark lost in another editor), one is made from the caption's first words,
 * `fig:flux-validation`, or its number when it has none.
 *
 * A picture that comes back (`word-pictures.mjs`) takes its caption too: `![Caption](x.png){#fig:x width=5cm}`.
 *
 * A caption with no block to go back into, that of a picture or a diagram that stayed `[image: …]` or
 * `[drawing: …]`, keeps its text; references to it become their text.
 */

import { lonePicture, pictureAttributes } from './word-pictures.mjs';

/** @typedef {{ t: string, c?: any }} Node */

const BOOKMARK = /^_Ref_md2n_(\d+)(_n)?$/;
const LINK = /^#_Ref_md2n_(\d+)(_n)?$/;
/** A label `{#…}` and `@…` both read whole: letters, digits and `_`, with single `:`, `.` or `-` between them. */
const LABEL = /^(?:fig|tbl)[:-][\p{L}\p{N}_]+(?:[:.-][\p{L}\p{N}_]+)*$/u;
/** `fig:x` and `fig-x` are one label for crossrefs.lua. */
const labelKey = (/** @type {string} */ label) => `${label.slice(0, 3)}:${label.slice(4)}`;
/** Words left out of a label: articles and prepositions of the languages crossrefs.lua writes, and digits. */
const STOP_WORDS = new Set(
  'the of and for with from into on in to by a an le la les de des du un une et au aux par pour sur dans avec en der die das und von mit fur im el los las del y con para por'.split(' '),
);

/** The text of the links {@link withCaptionLinks} adds: tells its paragraph from one of the document's. */
const KEEP = 'md2n-keep-caption';

/** A run, and what may stand between two runs of one field: elements without content (`w:proofErr`…). */
const RUN = /<w:r(?:\s[^>]*)?>(?:(?!<\/w:r>)[\s\S])*<\/w:r>/g;
const EMPTY_ELEMENTS = /^(?:\s|<[^<>]*\/>)*$/;

/**
 * `document.xml` with its `REF` fields to this project's captions as internal links: what Pandoc reads them as since
 * 3.8.3. A field that does not stand alone in whole runs (a revision inside it, say) is left as it is.
 * @param {string} xml
 */
function withReferencesAsLinks(xml) {
  let out = '';
  let copied = 0;
  /** The field being read: where it starts, where its last run ends, its code, where its result starts (-1: not yet).
   * @type {{ start: number, end: number, instr: string, result: number } | null} */
  let field = null;
  for (const m of xml.matchAll(RUN)) {
    const [run] = m;
    const end = m.index + run.length;
    if (field && !EMPTY_ELEMENTS.test(xml.slice(field.end, m.index))) field = null;
    const marks = [...run.matchAll(/w:fldCharType="(begin|separate|end)"/g)].map((f) => f[1]);
    if (marks.length === 1 && marks[0] === 'begin') {
      // A field inside another one: the inner one only.
      field = { start: m.index, end, instr: '', result: -1 };
      continue;
    }
    if (!field) continue;
    if (marks.length === 0) {
      if (field.result < 0) field.instr += [...run.matchAll(/<w:instrText\b[^>]*>([^<]*)<\/w:instrText>/g)].map((i) => i[1]).join('');
      field.end = end;
    } else if (marks.length === 1 && marks[0] === 'separate' && field.result < 0) {
      field.result = end;
      field.end = end;
    } else {
      const anchor = /^\s*REF\s+(_Ref_md2n_\d+(?:_n)?)(?:\s|$)/.exec(field.instr)?.[1];
      if (marks.length === 1 && marks[0] === 'end' && field.result >= 0 && anchor) {
        out += `${xml.slice(copied, field.start)}<w:hyperlink w:anchor="${anchor}">${xml.slice(field.result, m.index)}</w:hyperlink>`;
        copied = end;
      }
      field = null;
    }
  }
  return out + xml.slice(copied);
}

/**
 * `document.xml` (or one section of it, `word-read-cache.mjs`) ready for Pandoc to keep the captions' bookmarks:
 * references as links, and a last paragraph linking to every caption. The bookmarks of the labels, which
 * {@link keptLabels} reads, go: Pandoc knows bookmarks that start together by the name of the first, whichever Word wrote first.
 * @param {string} document
 */
export function withCaptionLinks(document) {
  const xml = withoutLabelBookmarks(document);
  const names = [...new Set([...xml.matchAll(/<w:bookmarkStart\b[^>]*\bw:name="(_Ref_md2n_\d+)"/g)].map((m) => m[1]))];
  const linked = withReferencesAsLinks(xml);
  const at = linked.lastIndexOf('</w:body>');
  if (names.length === 0 || at < 0) return linked;
  const links = names.map((name) => `<w:hyperlink w:anchor="${name}"><w:r><w:t>${KEEP}</w:t></w:r></w:hyperlink>`).join('');
  return `${linked.slice(0, at)}<w:p>${links}</w:p>${linked.slice(at)}`;
}

/**
 * Pandoc's JSON of a document read through {@link withCaptionLinks}, without the paragraph that added.
 * @param {string} json
 */
export function withoutCaptionLinks(json) {
  if (!json.includes(KEEP)) return json;
  const doc = JSON.parse(json);
  const isKept = (/** @type {Node} */ el) => el.t === 'Link' && LINK.test(el.c[2][0]) && plainText(el.c[1]) === KEEP;
  doc.blocks = doc.blocks.filter((/** @type {Node} */ b) => !(b.t === 'Para' && b.c.length > 0 && b.c.every(isKept)));
  return JSON.stringify(doc);
}

/**
 * The captions (their bookmark's number) that stand over a table, by their paragraph's style: before 3.8.3, Pandoc
 * gives such a caption as a paragraph, and the table its plain-text copy (`w:tblCaption`), which lacks the number.
 * @param {string} xml `document.xml`.
 * @returns {Set<string>}
 */
export function tableCaptionNumbers(xml) {
  const numbers = new Set();
  for (const m of xml.matchAll(/<w:p(?:\s[^>]*)?>(?:(?!<\/w:p>)[\s\S])*<\/w:p>/g)) {
    const number = /<w:pStyle w:val="TableCaption"\s*\/>[\s\S]*?\bw:name="_Ref_md2n_(\d+)"/.exec(m[0])?.[1];
    if (number) numbers.add(number);
  }
  return numbers;
}

/**
 * The labels crossrefs.lua kept, by their caption's bookmark number: `_md2nName_<n>_<part>_<hexadecimal digits>`, in the
 * paragraph of the caption (pasted from two documents, two captions may have had one number). The name of a bookmark is
 * anyone's to write: only a label both `{#…}` and `@…` can hold is taken, and one label names one caption.
 * @param {string} xml `document.xml`.
 * @returns {Map<string, string>}
 */
export function keptLabels(xml) {
  /** @type {Map<string, string>} */
  const labels = new Map();
  if (!xml.includes('_md2nName_')) return labels;
  const taken = new Set();
  for (const [paragraph] of xml.matchAll(/<w:p(?:\s[^>]*)?>(?:(?!<\/w:p>)[\s\S])*<\/w:p>/g)) {
    const index = /\bw:name="_Ref_md2n_(\d+)"/.exec(paragraph)?.[1];
    if (index === undefined || labels.has(index)) continue;
    const parts = [...paragraph.matchAll(/\bw:name="_md2nName_(\d+)_(\d)_((?:[0-9a-f]{2}){1,11})"/g)].filter((m) => m[1] === index).sort((a, b) => Number(a[2]) - Number(b[2]));
    // A part missing, or there twice: not the label that was written.
    if (parts.length === 0 || parts.some((m, i) => Number(m[2]) !== i)) continue;
    const label = utf8(parts.map((m) => m[3]).join(''));
    if (label === null || !LABEL.test(label) || taken.has(labelKey(label))) continue;
    taken.add(labelKey(label));
    labels.set(index, label);
  }
  return labels;
}

/** @param {string} xml */
function withoutLabelBookmarks(xml) {
  /** @type {Set<string>} */
  const own = new Set();
  if (!xml.includes('_md2nName_')) return xml;
  return xml.replace(/<w:bookmark(Start|End)\s[^>]*>/g, (tag, kind) => {
    const id = /\sw:id="([^"]*)"/.exec(tag)?.[1] ?? '';
    if (kind === 'End') return own.delete(id) ? '' : tag;
    if (!/\sw:name="_md2nName_/.test(tag)) return tag;
    own.add(id);
    return '';
  });
}

/** @param {string} hex @returns {string | null} `null` when the bytes are not UTF-8. */
function utf8(hex) {
  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(Uint8Array.from(hex.match(/../g) ?? [], (byte) => parseInt(byte, 16)));
  } catch {
    return null; // not a label: the caption's words make one
  }
}

/** @param {Node | undefined} el */
const isBlank = (el) => el?.t === 'Space' || el?.t === 'SoftBreak' || el?.t === 'LineBreak';
/** @param {Node} el */
const isAnchor = (el) => el.t === 'Span' && BOOKMARK.test(el.c[0][0]) && el.c[1].length === 0;
/** @param {string} text @returns {Node} */
const raw = (text) => ({ t: 'RawInline', c: ['gfm', text] });

/**
 * A caption's target number and its text without the anchors, the word and the number, or `null` when
 * `inlines` is not one of this project's captions.
 * @param {Node[]} inlines @returns {{ index: string, text: Node[] } | null}
 */
function parseCaption(inlines) {
  const first = inlines[0];
  const index = first && isAnchor(first) ? BOOKMARK.exec(first.c[0][0])?.[1] : undefined;
  if (index === undefined || BOOKMARK.exec(first.c[0][0])?.[2]) return null;
  const rest = inlines.filter((el) => !isAnchor(el));
  // The caption's word ("Figure", "Tableau"…), then a Str opening with its number and the separator.
  const at = rest.findIndex((el) => el.t === 'Str' && /^\d/.test(el.c));
  if (at < 0 || at > 3) return null;
  const after = String(rest[at].c).replace(/^\d+\s*[:.–—-]?/, '');
  const text = [...(after ? [{ t: 'Str', c: after }] : []), ...rest.slice(at + 1)];
  while (isBlank(text[0])) text.shift();
  return { index, text };
}

/** @param {Node[]} inlines */
function plainText(inlines) {
  return inlines.map((i) => (i.t === 'Str' ? i.c : isBlank(i) ? ' ' : Array.isArray(i.c) ? plainText(i.c.flat(Infinity).filter((x) => x && typeof x === 'object' && 't' in x)) : '')).join('');
}

/**
 * A label for a caption: its first three meaningful words, ASCII, or the number when there are none.
 * @param {string} kind @param {Node[]} text @param {string} number @param {Set<string>} taken As {@link labelKey} gives them.
 */
function labelFor(kind, text, number, taken) {
  const words = plainText(text)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w) && !/^\d+$/.test(w))
    .slice(0, 3);
  const base = `${kind}:${words.length > 0 ? words.join('-') : number}`;
  let label = base;
  for (let n = 2; taken.has(label); n++) label = `${base}-${n}`;
  taken.add(label);
  return label;
}

/**
 * The Pandoc AST with this project's captions and references written in crossrefs.lua's syntax.
 *
 * @param {unknown} ast After {@link withMermaidBlocks}: the diagrams' code blocks are in `created`.
 * @param {Set<unknown>} created The ```` ```mermaid ```` code blocks the way back made.
 * @param {(captions: Node[][]) => string[]} render Each caption's inlines as one line of Markdown (one Pandoc run).
 * @param {boolean} [byIndex] Labels made from the caption's bookmark (`fig:md2n-3`), not from its words: the same
 *   in two readings of one document, its captions retouched or not (the merge, ADR 0015).
 * @param {ReadonlySet<string>} [overTables] {@link tableCaptionNumbers}.
 * @param {ReadonlyMap<string, string>} [kept] {@link keptLabels}. Not used with `byIndex`.
 * @returns {unknown}
 */
export function withCrossReferences(ast, created, render, byIndex = false, overTables = new Set(), kept = new Map()) {
  /** @type {Map<string, { label: string }>} */
  const targets = new Map();
  /** @type {Array<{ block: Node, label: string, text: Node[] }>} */
  const diagramCaptions = [];
  /** @type {Array<{ table: Node, label: string, text: Node[] }>} */
  const tableCaptions = [];
  /** @type {Array<{ block: Node, picture: Node, label: string, text: Node[] }>} */
  const pictureCaptions = [];
  // Every kept label first: none made from a caption's words may be one of them.
  const taken = new Set([...kept.values()].map(labelKey));
  /** @param {'fig' | 'tbl'} kind @param {{ index: string, text: Node[] }} caption @param {Node[]} inlines The whole caption. */
  const nameOf = (kind, { index, text }, inlines) => {
    if (byIndex) return `${kind}:md2n-${index}`;
    const label = kept.get(index);
    // A caption moved in Word from a figure to a table, or the other way round, needs a label of its new kind.
    if (label?.startsWith(kind)) return label;
    return labelFor(kind, text, String(plainText(inlines).match(/\d+/)?.[0] ?? index), taken);
  };

  // 1. Captions with a home: a paragraph right after a diagram block or a picture, a table's own caption.
  /** @param {unknown} n */
  const findCaptions = (n) => {
    if (Array.isArray(n)) {
      n.forEach((item, i) => {
        const el = /** @type {Node} */ (item);
        const before = /** @type {Node | undefined} */ (n[i - 1]);
        if ((el?.t === 'Para' || el?.t === 'Plain') && before && (created.has(before) || lonePicture(before))) {
          const caption = parseCaption(el.c);
          if (caption) {
            const label = nameOf('fig', caption, el.c);
            targets.set(caption.index, { label });
            const picture = lonePicture(before);
            if (picture) pictureCaptions.push({ block: before, picture, label, text: caption.text });
            else diagramCaptions.push({ block: before, label, text: caption.text });
            /** @type {any} */ (el).remove = true;
            return;
          }
        }
        if (el?.t === 'Table') {
          const blocks = el.c[1][1];
          let written = blocks.length === 1 && (blocks[0].t === 'Para' || blocks[0].t === 'Plain') ? blocks[0] : null;
          let caption = written ? parseCaption(written.c) : null;
          if (!caption && (before?.t === 'Para' || before?.t === 'Plain')) {
            const above = parseCaption(before.c);
            if (above && overTables.has(above.index)) {
              caption = above;
              written = before;
              /** @type {any} */ (before).remove = true;
            }
          }
          if (caption) {
            const label = nameOf('tbl', caption, written.c);
            targets.set(caption.index, { label });
            tableCaptions.push({ table: el, label, text: caption.text });
          }
        }
        findCaptions(item);
      });
      return;
    }
    if (n && typeof n === 'object') for (const value of Object.values(n)) findCaptions(value);
  };
  findCaptions(ast);

  // 2. References: to a target with a home, crossrefs.lua's syntax; to any other, their text. Anchors go.
  /** @param {unknown} n @returns {unknown} */
  const rewrite = (n) => {
    if (Array.isArray(n)) {
      return n
        .filter((item) => !(item && typeof item === 'object' && (/** @type {any} */ (item).remove || isAnchor(/** @type {Node} */ (item)))))
        .flatMap((item) => {
          const el = /** @type {Node} */ (item);
          if (el?.t === 'Link') {
            const m = LINK.exec(el.c[2][0]);
            if (m) {
              const target = targets.get(m[1] ?? '');
              if (!target) return /** @type {any[]} */ (rewrite(el.c[1]));
              if (m[2]) return [raw(`[-@${target.label}]`)];
              const upper = /^\p{Lu}/u.test(plainText(el.c[1]));
              return [raw(`@${upper ? target.label[0].toUpperCase() + target.label.slice(1) : target.label}`)];
            }
          }
          return [rewrite(item)];
        });
    }
    if (n && typeof n === 'object') {
      for (const [key, value] of Object.entries(n)) /** @type {any} */ (n)[key] = rewrite(value);
    }
    return n;
  };
  const out = rewrite(ast);

  // 3. Each caption back home, its own references rewritten (its text was taken before step 2).
  const rendered = render(diagramCaptions.map((c) => /** @type {Node[]} */ (rewrite(c.text))));
  diagramCaptions.forEach(({ block, label }, i) => {
    block.c[0] = [label, [block.c[0][1][0] ?? 'mermaid'], [['caption', rendered[i] ?? '']]];
  });
  for (const { block, picture, label, text } of pictureCaptions) {
    const attributes = pictureAttributes(label, picture, plainText(text));
    if (text.length > 0) picture.c[1] = rewrite(text);
    block.c = [picture, raw(attributes)];
  }
  /** @param {unknown} n @returns {unknown} */
  const placeTables = (n) => {
    if (Array.isArray(n)) {
      return n.flatMap((item) => {
        const placed = tableCaptions.find((c) => c.table === item);
        if (!placed) return [placeTables(item)];
        placed.table.c[1] = [null, []];
        return [placeTables(item), { t: 'Para', c: [raw(': '), .../** @type {Node[]} */ (rewrite(placed.text)), raw(` {#${placed.label}}`)] }];
      });
    }
    if (n && typeof n === 'object') for (const [key, value] of Object.entries(n)) /** @type {any} */ (n)[key] = placeTables(value);
    return n;
  };
  return placeTables(out);
}
