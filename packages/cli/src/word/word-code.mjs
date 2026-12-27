/**
 * Code blocks read back with their language, and apart from one another.
 *
 * Word has no place for the language of a code block, and Pandoc reads two blocks in a row (two paragraphs styled
 * `Source Code`) as one. `packages/pandoc-filter/codeblocks.lua` puts each block in a hidden bookmark whose name gives
 * its language (`_md2nCode_<8 hexadecimal digits>[_<language>]`; the form is described there, keep the two in step).
 *
 * Pandoc does not give the bookmarks of a code block, so they are read from Word's XML first: {@link withCodeMarkers}
 * puts a marker, a word found nowhere in the document, at the start of each bookmarked paragraph of code;
 * {@link withCodeLanguages} cuts Pandoc's code blocks there. A paragraph added in Word inside or after a block has no
 * bookmark, so it stays in it. Code typed in Word, or written before this bookmark existed, is read as Pandoc reads it.
 */

/** @typedef {{ t: string, c?: any }} Node */

const CODE_STYLE = /^<w:pPr>(?:(?!<\/w:pPr>)[\s\S])*?<w:pStyle\s+w:val="SourceCode"\s*\/>[\s\S]*?<\/w:pPr>/;

/**
 * The language a bookmark's name gives, `''` when it gives none; null when the name is not one codeblocks.lua writes.
 * The document may come from anyone and the language goes on a Markdown fence: only plain characters are taken.
 * @param {string} name
 */
export function languageOfBookmark(name) {
  const m = /^_md2nCode_[0-9a-f]{8}(?:_(\w+))?$/.exec(name);
  if (!m) return null;
  const language = (m[1] ?? '').replace(/_([0-9a-f]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
  return /^[A-Za-z0-9][A-Za-z0-9_+#.-]*$/.test(language) ? language : '';
}

/**
 * `document.xml` with a marker (`<prefix><language in hexadecimal>Z`) at the start of each bookmarked code paragraph,
 * and the marker's prefix. The marker depends on nothing but the language, so that a section of the document reads the
 * same whatever is written before it (`word-read-cache.mjs`).
 * @param {string} xml @returns {{ xml: string, prefix: string }}
 */
export function withCodeMarkers(xml) {
  let prefix = 'MDNDXCODE';
  while (xml.includes(prefix)) prefix += 'X';
  let out = '';
  let at = 0;
  /** Where the open paragraph's content starts, -1 between two paragraphs. */
  let content = -1;
  /** @type {string | null} The language of a bookmark opened between two paragraphs: Pandoc writes it there, Word moves it in. */
  let waiting = null;
  /** @param {string} language */
  const mark = (language) => {
    const properties = CODE_STYLE.exec(xml.slice(content, xml.indexOf('</w:p>', content)));
    const place = properties ? content + properties[0].length : -1;
    // Two blocks joined in Word: the first bookmark speaks for the paragraph.
    if (place < 0 || place <= at) return;
    const hex = [...language].map((c) => c.charCodeAt(0).toString(16)).join('');
    out += `${xml.slice(at, place)}<w:r><w:t>${prefix}${hex}Z</w:t></w:r>`;
    at = place;
  };
  for (const m of xml.matchAll(/<w:p(?=[\s>/])[^>]*>|<\/w:p>|<w:bookmarkStart\b[^>]*\bw:name="(_md2nCode_\w+)"[^>]*>/g)) {
    if (m[1] !== undefined) {
      const language = languageOfBookmark(m[1]);
      if (language === null) continue;
      if (content >= 0) mark(language);
      else waiting ??= language;
    } else if (m[0] === '</w:p>') content = -1;
    else {
      content = m[0].endsWith('/>') ? -1 : m.index + m[0].length;
      if (waiting !== null && content >= 0) mark(waiting);
      waiting = null;
    }
  }
  return { xml: out + xml.slice(at), prefix };
}

/**
 * Pandoc's AST with each code block cut at its markers, each piece with its language.
 * @param {any} node @param {string} prefix From {@link withCodeMarkers}.
 * @returns {any}
 */
export function withCodeLanguages(node, prefix) {
  const marker = new RegExp(`${prefix}((?:[0-9a-f]{2})*)Z`);
  /** @param {Node} block @returns {Node[]} */
  const cut = (block) => {
    // `split` on a capture: what comes before the first marker, then a language and its code, in turn.
    const [before, ...pieces] = String(block.c[1]).split(marker);
    /** @type {Node[]} */
    const blocks = before ? [{ t: 'CodeBlock', c: [block.c[0], before.replace(/\n$/, '')] }] : [];
    for (let i = 0; i < pieces.length; i += 2) {
      const language = pieces[i].replace(/../g, (hex) => String.fromCharCode(parseInt(hex, 16)));
      // The line end Pandoc put between two paragraphs goes with the cut.
      const code = i + 2 < pieces.length ? pieces[i + 1].replace(/\n$/, '') : pieces[i + 1];
      blocks.push({ t: 'CodeBlock', c: [['', language ? [language] : [], []], code] });
    }
    return blocks;
  };
  /** @param {any} n @returns {any} */
  const walk = (n) => {
    if (Array.isArray(n)) return n.flatMap((item) => (item?.t === 'CodeBlock' && marker.test(item.c[1]) ? cut(item) : [walk(item)]));
    if (!n || typeof n !== 'object') return n;
    for (const key of Object.keys(n)) n[key] = walk(n[key]);
    return n;
  };
  return walk(node);
}
