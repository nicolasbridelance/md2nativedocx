/**
 * The pictures of a Word document on the way back to Markdown (ADR 0014 §C): their bytes go to the caller, who
 * puts them in a file, and the Markdown names that file, `![alternative text](report-images/image-1.png)`.
 *
 * - The bytes are the package's own part, never a linked picture (`TargetMode="External"`), which is not fetched;
 * - the format is read from the bytes ({@link pictureFormat}), not from the part's name or declared type, and only
 *   the bitmap formats Markdown viewers show are taken: an SVG can carry a script, EMF and WMF show nowhere;
 * - nothing of the document names a file: the caller is given the bytes and the extension only.
 *
 * Any other picture stays `[image: alternative text]`, counted.
 *
 * Nothing here touches a disk: the CLI writes the files (`pictureFolder.mjs`), the site puts them in a `.zip`.
 */

/** @typedef {{ t: string, c?: any }} Node */

/**
 * Receives each picture once, however many times the document shows it.
 * @callback PictureStore
 * @param {Uint8Array} data
 * @param {string} extension `png`, `jpg`, `gif`, `webp` or `bmp`.
 * @returns {string} What the Markdown names it: a relative path, safe as a link's target.
 */

/** A relative path as a Markdown link target: what would end or change it is percent-encoded. @param {string} path */
export function linkTarget(path) {
  return path.replace(/\\/g, '/').replace(/[\s%#?()<>[\]"'`*|]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`);
}

/**
 * Names each picture as it comes (`image-1.png`…) and keeps its bytes until the conversion has succeeded.
 * @param {string} link The folder as the Markdown names it.
 * @param {(name: string, data: Uint8Array) => boolean} [taken] Whether the folder already has another file of that name.
 */
export function namedPictures(link, taken = () => false) {
  /** @type {Array<{ name: string, data: Uint8Array }>} */
  const images = [];
  let n = 0;
  return {
    /** Every picture, those the folder already has included. */
    images,
    /** @type {PictureStore} */
    store(data, extension) {
      let name;
      do name = `image-${++n}.${extension}`;
      while (taken(name, data));
      images.push({ name, data });
      return `${linkTarget(link)}/${name}`;
    },
  };
}

/**
 * The extension of a bitmap format Markdown viewers show, from its signature, or `null`.
 * @param {Uint8Array} data
 */
export function pictureFormat(data) {
  /** @param {number} from @param {string} text */
  const has = (from, text) => data.length >= from + text.length && [...text].every((c, i) => data[from + i] === c.charCodeAt(0));
  if (has(0, '\x89PNG\r\n\x1a\n')) return 'png';
  if (has(0, '\xff\xd8\xff')) return 'jpg';
  if (has(0, 'GIF87a') || has(0, 'GIF89a')) return 'gif';
  if (has(0, 'RIFF') && has(8, 'WEBP')) return 'webp';
  if (has(0, 'BM') && has(6, '\0\0\0\0')) return 'bmp'; // two letters alone could begin any text
  return null;
}

/**
 * `document.xml` without the SVG twin Word keeps beside a picture's PNG (`asvg:svgBlip`): recent Pandocs read the
 * SVG, which is not taken, when the PNG shows the same thing.
 * @param {string} xml
 */
export function withoutSvgTwins(xml) {
  return xml.replace(/<asvg:svgBlip\b[^>]*\/>|<asvg:svgBlip\b[^>]*>[\s\S]*?<\/asvg:svgBlip>/g, '');
}

/**
 * The target the Markdown gives a picture Pandoc names (`media/image1.png`), or `null` when it is not taken.
 * @param {Array<{ name: string, data: string | Uint8Array }>} parts
 * @param {PictureStore} store
 * @returns {(source: string) => string | null}
 */
export function pictureTargets(parts, store) {
  /** @type {Map<string, string | null>} */
  const targets = new Map();
  return (source) => {
    const name = source.replace(/^\//, '');
    const part = parts.find((p) => p.name === `word/${name}`) ?? parts.find((p) => p.name === name);
    if (!part || typeof part.data === 'string') return null;
    const known = targets.get(part.name);
    if (known !== undefined) return known;
    const extension = pictureFormat(part.data);
    const target = extension ? store(part.data, extension) : null;
    targets.set(part.name, target);
    return target;
  };
}

/** @param {Node | undefined} el */
const isBlank = (el) => el?.t === 'Space' || el?.t === 'SoftBreak' || el?.t === 'LineBreak';

/** The image of a paragraph that holds nothing else. @param {Node | undefined} block @returns {Node | null} */
export function lonePicture(block) {
  if (block?.t !== 'Para' && block?.t !== 'Plain') return null;
  const inlines = /** @type {Node[]} */ (block.c).filter((el) => !isBlank(el));
  return inlines.length === 1 && inlines[0].t === 'Image' ? inlines[0] : null;
}

/** @param {unknown} inlines @returns {string} */
export function plainText(inlines) {
  if (Array.isArray(inlines)) return inlines.map(plainText).join('');
  const el = /** @type {Node | null} */ (inlines);
  if (!el || typeof el !== 'object') return '';
  if (el.t === 'Str') return el.c;
  if (el.t === 'Code' || el.t === 'Math') return el.c[1];
  if (isBlank(el)) return ' ';
  return el.t === 'Note' ? '' : plainText(el.c);
}

/**
 * The AST with each captioned picture as Markdown has it: a paragraph holding the picture, then its caption's.
 * Recent Pandocs read the two as a `Figure`, 3.1.3 as two paragraphs. A caption that says what the picture's
 * alternative text says (what Pandoc writes for `![Caption](x.png)`) becomes that text: written twice, it would
 * show twice in the next document. A numbered one is left to `word-crossrefs.mjs`.
 * @param {unknown} node @returns {unknown}
 */
export function withPictureCaptions(node) {
  if (node && typeof node === 'object' && !Array.isArray(node)) {
    for (const [key, value] of Object.entries(node)) /** @type {any} */ (node)[key] = withPictureCaptions(value);
    return node;
  }
  if (!Array.isArray(node)) return node;
  const items = node.flatMap((item) => {
    const el = /** @type {Node} */ (item);
    if (el?.t !== 'Figure') return [withPictureCaptions(item)];
    const [, [, caption], content] = el.c;
    const blocks = /** @type {Node[]} */ (withPictureCaptions([...content, ...caption]));
    return blocks.map((b) => (b.t === 'Plain' ? { t: 'Para', c: b.c } : b));
  });
  return items.filter((item, i) => {
    const picture = lonePicture(items[i - 1]);
    const el = /** @type {Node} */ (item);
    if (!picture || el?.t !== 'Para' || lonePicture(el)) return true;
    const text = plainText(el.c).trim();
    if (text === '' || text !== plainText(picture.c[1]).trim()) return true;
    picture.c[1] = el.c;
    return false;
  });
}

/**
 * The attributes of a numbered picture, as crossrefs.lua reads them: its label, the width it has in Word, and its
 * alternative text when the caption, which takes its place in the Markdown, says something else. The text is
 * escaped: a viewer without attributes shows it as Markdown.
 * @param {string} label @param {Node} picture @param {string} captionText
 */
export function pictureAttributes(label, picture, captionText) {
  const width = /^([\d.]+)in$/.exec(/** @type {Array<[string, string]>} */ (picture.c[0][2]).find(([key]) => key === 'width')?.[1] ?? '');
  const alt = plainText(picture.c[1]).replace(/\s+/g, ' ').trim();
  return [
    `{#${label}`,
    ...(width ? [`width=${Math.round(Number(width[1]) * 254) / 100}cm`] : []),
    ...(alt && alt !== captionText.replace(/\s+/g, ' ').trim() ? [`alt="${alt.replace(/[\\"<>&[\]`*_{}~|@$^]/g, '\\$&')}"`] : []),
  ].join(' ') + '}';
}
