/**
 * Numbered captions and cross-references read back in the syntax `packages/pandoc-filter/crossrefs.lua` reads
 * (TODO.md §5.2): a diagram's caption goes back into its block, ```` ```{.mermaid #fig:x caption="…"} ````, a
 * table's under it, `: Caption {#tbl:x}`, and each reference becomes `@fig:x`, `@Fig:x` at the start of a
 * sentence, or `[-@fig:x]` for the number alone, which the way to Word turns into the same words again.
 *
 * What Pandoc gives of a `.docx` this project wrote: a caption opens with a hidden bookmark, `_Ref_md2n_N`, its
 * text "Figure 2 : …" (the word and the separator in the document's language), and each reference is a link to
 * that bookmark (`_Ref_md2n_N_n` for the number alone). The labels written in the Markdown are not in the
 * `.docx` (bookmark names are counters, so that no label from the Markdown ever enters Word's XML), so new
 * ones are made from the caption's first words, `fig:flux-validation`, or its number when it has none.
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
/** Words left out of a label: articles and prepositions of the languages crossrefs.lua writes, and digits. */
const STOP_WORDS = new Set(
  'the of and for with from into on in to by a an le la les de des du un une et au aux par pour sur dans avec en der die das und von mit fur im el los las del y con para por'.split(' '),
);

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
 * @param {string} kind @param {Node[]} text @param {string} number @param {Set<string>} taken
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
 * @returns {unknown}
 */
export function withCrossReferences(ast, created, render, byIndex = false) {
  /** @type {Map<string, { label: string }>} */
  const targets = new Map();
  /** @type {Array<{ block: Node, label: string, text: Node[] }>} */
  const diagramCaptions = [];
  /** @type {Array<{ table: Node, label: string, text: Node[] }>} */
  const tableCaptions = [];
  /** @type {Array<{ block: Node, picture: Node, label: string, text: Node[] }>} */
  const pictureCaptions = [];
  const taken = new Set();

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
            const number = String(plainText(el.c).match(/\d+/)?.[0] ?? caption.index);
            const label = byIndex ? `fig:md2n-${caption.index}` : labelFor('fig', caption.text, number, taken);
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
          const caption = blocks.length === 1 && (blocks[0].t === 'Para' || blocks[0].t === 'Plain') ? parseCaption(blocks[0].c) : null;
          if (caption) {
            const number = String(plainText(blocks[0].c).match(/\d+/)?.[0] ?? caption.index);
            const label = byIndex ? `tbl:md2n-${caption.index}` : labelFor('tbl', caption.text, number, taken);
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
