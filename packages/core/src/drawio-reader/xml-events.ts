/**
 * A small strict XML reader for `.drawio` files (ADR 0017): it calls back for each element and text, builds no
 * tree, and refuses what draw.io never writes.
 *
 * - No document type, no entity declaration, no CDATA (AGENTS.md rule 5): `<!` only opens a comment. The five
 *   predefined entities and references to characters XML allows are the only ones read; any other refuses the file.
 * - Every character is read a constant number of times: no expression here can backtrack over a long run.
 */

import { DRAWIO_LIMITS, DrawioRefusedError } from './limits.js';

/** What {@link readXml} calls. Attribute values and text are decoded; nothing else is done to them. */
export interface XmlHandler {
  open(name: string, attributes: ReadonlyMap<string, string>): void;
  close(name: string): void;
  /** Text between tags, white space included. */
  text(value: string): void;
}

/** Characters XML 1.0 forbids, lone surrogates included. UTF-16 read as UTF-8 is full of U+0000, one of them. */
// eslint-disable-next-line no-control-regex -- matching control characters is the whole point
const FORBIDDEN = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;

const NAME = /[A-Za-z_][A-Za-z0-9_.:-]*/y;
/** An attribute's name: a custom property may be named in any script. */
const ATTRIBUTE_NAME = /[^\s=<>"'/&]+/y;
const SPACE = /\s*/y;
const PREDEFINED: ReadonlyMap<string, string> = new Map([
  ['amp', '&'],
  ['lt', '<'],
  ['gt', '>'],
  ['quot', '"'],
  ['apos', "'"],
]);

const damaged = (what: string): DrawioRefusedError => new DrawioRefusedError(`it is not well-formed XML (${what})`);

/**
 * Text that may be read as XML: only characters XML allows, no document type or entity declaration anywhere (a
 * comment included), and UTF-8 if the text says what it is.
 */
export function checkXmlText(xml: string): void {
  if (FORBIDDEN.test(xml)) throw new DrawioRefusedError('it holds characters XML forbids (or is not UTF-8)');
  if (/<!(?:DOCTYPE|ENTITY)/i.test(xml)) {
    throw new DrawioRefusedError('it declares a document type or entities, which draw.io never writes (XML external entity risk)');
  }
}

/** The character of `&#N;` or `&#xN;` (`ref` without its `#`), refused when XML does not allow it. */
function referencedCharacter(ref: string): string {
  const code = /^x[0-9A-Fa-f]{1,6}$/.test(ref) ? Number.parseInt(ref.slice(1), 16) : /^\d{1,7}$/.test(ref) ? Number(ref) : -1;
  const character = code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
  if (character === '' || FORBIDDEN.test(character)) throw damaged('a reference to a character XML forbids');
  return character;
}

function decode(text: string): string {
  if (!text.includes('&')) return text;
  return text.replace(/&(?:([A-Za-z]{2,4}|#[0-9A-Za-z]{1,7});)?/g, (_whole, ref: string | undefined) => {
    if (ref?.startsWith('#')) return referencedCharacter(ref.slice(1));
    const character = ref === undefined ? undefined : PREDEFINED.get(ref);
    if (character === undefined) throw damaged('an unknown entity');
    return character;
  });
}

/** The match of a sticky expression at `at`, or `''`. */
function matchAt(expression: RegExp, text: string, at: number): string {
  expression.lastIndex = at;
  return expression.exec(text)?.[0] ?? '';
}

/**
 * Read one XML document, calling `handler` in order.
 *
 * @throws {DrawioRefusedError} when it is not well-formed, declares anything, or nests too deep.
 */
export function readXml(xml: string, handler: XmlHandler): void {
  checkXmlText(xml);
  const open: string[] = [];
  let rootSeen = false;
  let at = 0;

  const text = (value: string): void => {
    if (value === '') return;
    if (open.length > 0) handler.text(decode(value));
    else if (value.trim() !== '') throw damaged('text outside its root');
  };

  if (xml.startsWith('<?xml')) {
    const end = xml.indexOf('?>');
    if (end < 0) throw damaged('an unfinished declaration');
    const encoding = /\sencoding\s*=\s*["']([^"']*)["']/.exec(xml.slice(0, Math.min(end, 200)))?.[1];
    if (encoding !== undefined && encoding.toLowerCase() !== 'utf-8') throw new DrawioRefusedError('it is not in UTF-8');
    at = end + 2;
  }

  while (at < xml.length) {
    const tag = xml.indexOf('<', at);
    if (tag < 0) {
      text(xml.slice(at));
      break;
    }
    text(xml.slice(at, tag));

    if (xml.startsWith('<!--', tag)) {
      const end = xml.indexOf('-->', tag + 4);
      if (end < 0) throw damaged('an unfinished comment');
      at = end + 3;
      continue;
    }
    if (xml[tag + 1] === '!' || xml[tag + 1] === '?') throw damaged('a declaration or an instruction');

    if (xml[tag + 1] === '/') {
      const name = matchAt(NAME, xml, tag + 2);
      const end = tag + 2 + name.length;
      const close = end + matchAt(SPACE, xml, end).length;
      if (name === '' || xml[close] !== '>' || open.pop() !== name) throw damaged('a closing tag that closes nothing');
      handler.close(name);
      at = close + 1;
      continue;
    }

    const name = matchAt(NAME, xml, tag + 1);
    if (name === '') throw damaged('a stray <');
    if (open.length === 0 && rootSeen) throw damaged('more than one root');
    rootSeen = true;
    const attributes = new Map<string, string>();
    at = tag + 1 + name.length;
    for (;;) {
      const space = matchAt(SPACE, xml, at);
      at += space.length;
      if (xml[at] === '>' || xml.startsWith('/>', at)) break;
      const key = matchAt(ATTRIBUTE_NAME, xml, at);
      if (space === '' || key === '') throw damaged('an unfinished tag');
      at += key.length;
      at += matchAt(SPACE, xml, at).length;
      if (xml[at] !== '=') throw damaged('an attribute without a value');
      at += 1;
      at += matchAt(SPACE, xml, at).length;
      const quote = xml[at];
      const end = quote === '"' || quote === "'" ? xml.indexOf(quote, at + 1) : -1;
      if (end < 0) throw damaged('an attribute without its quotes');
      const raw = xml.slice(at + 1, end);
      if (raw.includes('<')) throw damaged('a < in an attribute');
      if (attributes.has(key)) throw damaged('an attribute given twice');
      // XML's own normalisation: a line break written as such is a space, `&#10;` a real one.
      attributes.set(key, decode(raw.replace(/[\t\r\n]/g, ' ')));
      at = end + 1;
    }
    if (open.length + 1 > DRAWIO_LIMITS.maxXmlDepth) {
      throw new DrawioRefusedError(`its elements are nested more than ${DRAWIO_LIMITS.maxXmlDepth} levels deep`);
    }
    handler.open(name, attributes);
    if (xml[at] === '/') {
      handler.close(name);
      at += 2;
    } else {
      open.push(name);
      at += 1;
    }
  }
  if (open.length > 0) throw damaged('an element never closed');
  if (!rootSeen) throw damaged('no element at all');
}
