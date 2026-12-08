/**
 * An Obsidian note as Markdown Pandoc reads, with the files its images name. Obsidian adds to Markdown a few
 * things Pandoc does not know; they are rewritten here, the rest is left to the converter (callouts are read by
 * callouts.lua, `==highlight==` by Pandoc's `mark` extension):
 *
 * - `[[note]]`, `[[note|alias]]`, `[[note#heading]]`, `[[#heading]]`: the text Obsidian shows for the link.
 * - `![[image.png]]`, `![[image.png|300]]`, `![[image.png|300x200]]` and `![alt](image.png)`: the image, read
 *   from the vault and handed to the converter under a plain name of its own (`md2n-image-1.png`).
 * - `![[note]]`, `![[note#heading]]`, `![[note#^block]]` alone on their line: the note, the section or the
 *   block, written in its place (and inside the same callout or list item), with its own links and embeds
 *   rewritten too; a note that embeds itself, directly or not, is written once.
 * - `%%comments%%`, on one line or several: left out.
 * - Block ids (`^abc123` at the end of a line, or alone on one): left out.
 *
 * Nothing changes inside code (fenced blocks, Mermaid and PlantUML among them, where `%%` is a comment of the
 * diagram, and inline code). No file system here: every file is read through {@link VaultAccess}, which the
 * plugin builds on Obsidian's vault API, so a path that is not in the vault is not found, and is reported.
 */

/**
 * The plugin's way into the vault.
 * @typedef {object} VaultAccess
 * @property {(link: string, fromPath: string) => VaultFile | null} resolve The vault file a link or an image path
 *   written in the note at `fromPath` points to, as Obsidian resolves it; `null` when there is none in the vault.
 * @property {(file: VaultFile) => Promise<string>} readText
 * @property {(file: VaultFile) => Promise<Uint8Array>} readBinary
 *
 * @typedef {object} VaultFile
 * @property {string} path The path in the vault.
 * @property {string} basename The name without its extension.
 * @property {string} extension Lower case, without the dot.
 *
 * @typedef {object} PreparedNote
 * @property {string} markdown
 * @property {Record<string, Uint8Array>} resources The images, by the name the Markdown gives them.
 * @property {string[]} warnings For the person exporting: what was left out, and why.
 */

/** Images Word and LibreOffice both show, as Pandoc embeds them. */
const IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'gif', 'bmp', 'svg']);
/** How many notes deep an embed may go: Obsidian stops much the same way. */
const MAX_EMBED_DEPTH = 8;

const FENCE = /^(`{3,}|~{3,})/;
/** The start of a line that belongs to a callout, a blockquote or a list item: kept on each line of an embed. */
const LINE_PREFIX = /^((?:[ \t]*>)*[ \t]*)/;
const BLOCK_ID_LINE = /^\^[A-Za-z0-9-]+$/;
const BLOCK_ID_END = /\s\^[A-Za-z0-9-]+$/;
const SIZE = /^(\d+)(?:x(\d+))?$/;

/**
 * Markdown text written as literal text: every ASCII punctuation mark Pandoc might read as syntax (emphasis,
 * links, citations, math, table pipes) is escaped.
 * @param {string} text
 */
export function literalMarkdown(text) {
  return text.replace(/[\\`*_{}[\]<>#+!|~^=$@]/g, '\\$&');
}

/**
 * The text Obsidian shows for `[[inner]]`.
 * @param {string} inner What is between the brackets.
 */
export function wikilinkText(inner) {
  const [target, alias] = splitAlias(inner);
  if (alias !== undefined && alias.trim() !== '') return alias.trim();
  const hash = target.indexOf('#');
  const note = (hash === -1 ? target : target.slice(0, hash)).trim();
  const anchor = hash === -1 ? '' : target.slice(hash + 1).replace(/#/g, ' > ').trim();
  const name = note.replace(/^.*\//, '').replace(/\.md$/i, '');
  if (anchor.startsWith('^')) return name || anchor;
  if (!name) return anchor;
  return anchor ? `${name} > ${anchor}` : name;
}

/** `target|alias`, the pipe possibly escaped as `\|` inside a table. */
function splitAlias(inner) {
  const match = /\\?\|/.exec(inner);
  if (!match) return [inner, undefined];
  return [inner.slice(0, match.index), inner.slice(match.index + match[0].length)];
}

/** The front matter of an embedded note is its own, not text: Obsidian does not show it either. */
function withoutFrontMatter(text) {
  const match = /^---\r?\n[\s\S]*?\r?\n(?:---|\.\.\.)[ \t]*(?:\r?\n|$)/.exec(text);
  return match ? text.slice(match[0].length) : text;
}

/** The lines of `#heading` (up to the next heading of the same or a higher level) or of the block `#^id`. */
function sectionOf(text, anchor) {
  const lines = text.split(/\r?\n/);
  if (anchor.startsWith('^')) {
    const id = anchor.slice(1);
    const at = lines.findIndex((line) => line.trimEnd().endsWith(`^${id}`));
    if (at === -1) return null;
    if (BLOCK_ID_LINE.test(lines[at].trim()) && at > 0) {
      // An id on its own line names the block just above it (a list, a table, a quote).
      let start = at - 1;
      while (start > 0 && lines[start - 1].trim() !== '') start -= 1;
      return lines.slice(start, at + 1).join('\n');
    }
    let start = at;
    while (start > 0 && lines[start - 1].trim() !== '') start -= 1;
    let end = at;
    while (end + 1 < lines.length && lines[end + 1].trim() !== '') end += 1;
    return lines.slice(start, end + 1).join('\n');
  }
  const wanted = anchor.split('#').pop()?.trim().toLowerCase() ?? '';
  const heading = (line) => /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line);
  const at = lines.findIndex((line) => {
    const h = heading(line);
    return h !== null && h[2].trim().toLowerCase() === wanted;
  });
  if (at === -1) return null;
  const level = /** @type {RegExpExecArray} */ (heading(lines[at]))[1].length;
  let end = at + 1;
  while (end < lines.length) {
    const h = heading(lines[end]);
    if (h && h[1].length <= level) break;
    end += 1;
  }
  return lines.slice(at, end).join('\n');
}

/**
 * Rewrites a note for the converter.
 * @param {string} text The note's Markdown, front matter included (it stays the document's metadata).
 * @param {string} notePath The note's path in the vault, which relative links start from.
 * @param {VaultAccess} vault
 * @returns {Promise<PreparedNote>}
 */
export async function prepareNote(text, notePath, vault) {
  /** @type {Record<string, Uint8Array>} */
  const resources = {};
  /** @type {Map<string, string>} vault path -> resource name */
  const named = new Map();
  /** @type {string[]} */
  const warnings = [];
  const warn = (message) => {
    if (!warnings.includes(message)) warnings.push(message);
  };

  /** The Markdown for one image file, its bytes added to the resources once. */
  async function image(file, alt, size) {
    let name = named.get(file.path);
    if (name === undefined) {
      name = `md2n-image-${named.size + 1}.${file.extension}`;
      resources[name] = await vault.readBinary(file);
      named.set(file.path, name);
    }
    const dims = size ? SIZE.exec(size) : null;
    const attributes = dims ? `{width=${dims[1]}px${dims[2] ? ` height=${dims[2]}px` : ''}}` : '';
    return `![${literalMarkdown(alt)}](${name})${attributes}`;
  }

  /**
   * `![[inner]]` written by the note at `from`.
   * @param {string} inner
   * @param {string} from
   * @param {string[]} stack The notes being embedded, outermost first.
   * @param {string | null} blockPrefix When the embed is alone on its line: the line's callout, quote or list prefix.
   * @returns {Promise<string>}
   */
  async function embed(inner, from, stack, blockPrefix) {
    const [target, display] = splitAlias(inner);
    const hash = target.indexOf('#');
    const link = (hash === -1 ? target : target.slice(0, hash)).trim();
    const anchor = hash === -1 ? '' : target.slice(hash + 1).trim();
    const label = literalMarkdown(wikilinkText(inner));
    const file = link === '' ? null : vault.resolve(link, from);
    if (file === null) {
      warn(link === '' ? `embed of a part of the same note left as its name: ![[${inner}]]` : `not found in the vault, left as its name: ![[${inner}]]`);
      return label;
    }
    if (IMAGE_EXTENSIONS.has(file.extension)) {
      const size = display !== undefined && SIZE.test(display.trim()) ? display.trim() : undefined;
      const alt = display !== undefined && size === undefined ? display.trim() : '';
      return image(file, alt, size);
    }
    if (file.extension !== 'md') {
      warn(`a .${file.extension} file cannot go into the document, its name is written instead: ${file.path}`);
      return label;
    }
    if (blockPrefix === null) {
      warn(`a note embedded inside a line is written as its name; put it on a line of its own: ![[${inner}]]`);
      return label;
    }
    if (stack.includes(file.path)) {
      warn(`a note that embeds itself is written once: ${file.path}`);
      return label;
    }
    if (stack.length > MAX_EMBED_DEPTH) {
      warn(`embeds nested more than ${MAX_EMBED_DEPTH} deep are written as their name: ${file.path}`);
      return label;
    }
    let body = withoutFrontMatter(await vault.readText(file));
    if (anchor !== '') {
      const section = sectionOf(body, anchor);
      if (section === null) {
        warn(`not found in ${file.path}, left as its name: #${anchor}`);
        return label;
      }
      body = section;
    }
    const rewritten = (await rewrite(body, file.path, [...stack, file.path], false)).replace(/\s+$/, '');
    const blank = blockPrefix.trimEnd();
    return rewritten
      .split('\n')
      .map((line, i) => (i === 0 ? line : line === '' ? blank : blockPrefix + line))
      .join('\n');
  }

  /**
   * One line outside code: links, embeds, images and comments; `state.comment` carries a `%%` comment over lines.
   * @returns {Promise<{ text: string, hadComment: boolean }>}
   */
  async function rewriteLine(line, from, stack, state) {
    let out = '';
    let hadComment = false;
    let i = 0;
    const alone = /^((?:[ \t]*>)*[ \t]*(?:(?:[-*+]|\d+[.)])[ \t]+)?)!\[\[([^\]]*)\]\][ \t]*$/.exec(line);
    while (i < line.length) {
      if (state.comment) {
        hadComment = true;
        const end = line.indexOf('%%', i);
        if (end === -1) return { text: out, hadComment };
        state.comment = false;
        i = end + 2;
        continue;
      }
      const ch = line[i];
      if (ch === '`') {
        const run = /^`+/.exec(line.slice(i))[0];
        const close = line.indexOf(run, i + run.length);
        if (close !== -1) {
          out += line.slice(i, close + run.length);
          i = close + run.length;
          continue;
        }
        out += run;
        i += run.length;
        continue;
      }
      if (ch === '\\' && i + 1 < line.length) {
        out += line.slice(i, i + 2);
        i += 2;
        continue;
      }
      if (line.startsWith('%%', i)) {
        state.comment = true;
        hadComment = true;
        i += 2;
        continue;
      }
      if (line.startsWith('![[', i)) {
        const close = line.indexOf(']]', i + 3);
        if (close !== -1) {
          const inner = line.slice(i + 3, close);
          const blockPrefix = alone && alone[1].length === i ? alone[1] : null;
          out += await embed(inner, from, stack, blockPrefix === null ? null : continuation(blockPrefix));
          i = close + 2;
          continue;
        }
      }
      if (line.startsWith('[[', i)) {
        const close = line.indexOf(']]', i + 2);
        if (close !== -1) {
          out += literalMarkdown(wikilinkText(line.slice(i + 2, close)));
          i = close + 2;
          continue;
        }
      }
      if (line.startsWith('![', i)) {
        const md = /^!\[([^\]]*)\]\((<[^>\n]+>|[^)\s]+)((?:\s+"[^"]*")?)\)/.exec(line.slice(i));
        if (md) {
          out += await markdownImage(md, from);
          i += md[0].length;
          continue;
        }
      }
      out += ch;
      i += 1;
    }
    return { text: out, hadComment };
  }

  /** `![alt](path)`: a URL is left to the converter (which reads none); a path is read from the vault. */
  async function markdownImage(match, from) {
    const [whole, alt, rawDest] = match;
    const dest = rawDest.startsWith('<') ? rawDest.slice(1, -1) : rawDest;
    if (/^[a-z][a-z0-9+.-]*:/i.test(dest)) return whole;
    let decoded = dest;
    try {
      decoded = decodeURI(dest);
    } catch {
      // A malformed %-sequence: the path is looked up as written.
    }
    const file = vault.resolve(decoded, from);
    if (file === null || !IMAGE_EXTENSIONS.has(file.extension)) {
      warn(file === null ? `image not found in the vault, left out: ${decoded}` : `not an image Word can show, left out: ${file.path}`);
      return literalMarkdown(alt);
    }
    return image(file, alt, undefined);
  }

  /**
   * The note's lines, code left as it is.
   * @param {string} body
   * @param {string} from
   * @param {string[]} stack
   * @param {boolean} top The exported note itself, whose front matter is its metadata.
   */
  async function rewrite(body, from, stack, top) {
    const lines = body.split(/\r?\n/);
    /** @type {string[]} */
    const out = [];
    let i = 0;
    if (top && lines[0] === '---') {
      const end = lines.findIndex((line, n) => n > 0 && (line === '---' || line === '...'));
      if (end !== -1) {
        out.push(...lines.slice(0, end + 1));
        i = end + 1;
      }
    }
    /** @type {{ char: string, length: number, prefix: string } | null} */
    let fence = null;
    const state = { comment: false };
    for (; i < lines.length; i += 1) {
      const line = lines[i];
      const prefix = LINE_PREFIX.exec(line)[1];
      const rest = line.slice(prefix.length);
      if (fence) {
        out.push(line);
        const close = FENCE.exec(rest);
        if (close && close[1][0] === fence.char && close[1].length >= fence.length && rest.slice(close[1].length).trim() === '') fence = null;
        continue;
      }
      if (!state.comment) {
        const open = FENCE.exec(rest);
        if (open && !(open[1][0] === '`' && rest.slice(open[1].length).includes('`'))) {
          fence = { char: open[1][0], length: open[1].length, prefix };
          out.push(line);
          continue;
        }
        if (BLOCK_ID_LINE.test(rest.trim())) continue;
      }
      const { text, hadComment } = await rewriteLine(line, from, stack, state);
      const kept = text.replace(BLOCK_ID_END, '');
      if (hadComment && kept.trim() === '') continue;
      out.push(kept);
    }
    if (state.comment) warn(`a %% comment is not closed: the rest of ${from} is left out`);
    return out.join('\n');
  }

  const markdown = await rewrite(text, notePath, [notePath], true);
  return { markdown, resources, warnings };
}

/**
 * The prefix for the lines after the first of a block embed: the same callout or quote markers, and the list
 * item's marker turned into the indent that continues the item.
 */
function continuation(blockPrefix) {
  const quotes = /^((?:[ \t]*>)*)/.exec(blockPrefix)[1];
  const after = blockPrefix.slice(quotes.length);
  return quotes + (/[-*+\d]/.test(after) ? ' '.repeat(after.length) : after);
}
