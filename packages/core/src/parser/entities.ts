// Entities in label text. Mermaid has its own syntax, `#123;` (a code point) and `#name;` (an HTML named
// entity), which it reads in every diagram type; HTML's `&name;` is decoded only in the types whose labels
// Mermaid hands to the browser as HTML. This project draws into Word, with no browser, so it decodes them
// itself. The names are HTML 4's 252 character entities plus `apos`: Latin-1, Greek, maths, arrows,
// punctuation (`#infin;`, `#hearts;`, `#rarr;`...). An unknown name stays as written, as in a browser.
//
// The `;` that ends an entity also ends a statement in several grammars, so decoding cannot wait for the label
// to be read, and cannot come first either (`#59;` would become a real `;`). As Mermaid does, each entity is
// swapped for a placeholder before the source is parsed and decoded in what the parser returns
// ({@link withEntities}). Which type reads what was checked against Mermaid 12.3.0's rendering.

/** HTML 4 character entity name -> code point (generated from a browser decoder, not typed by hand). */
const NAMED_ENTITIES: Readonly<Record<string, number>> = {
  nbsp: 0xa0, iexcl: 0xa1, cent: 0xa2, pound: 0xa3, curren: 0xa4, yen: 0xa5, brvbar: 0xa6, sect: 0xa7,
  uml: 0xa8, copy: 0xa9, ordf: 0xaa, laquo: 0xab, not: 0xac, shy: 0xad, reg: 0xae, macr: 0xaf, deg: 0xb0,
  plusmn: 0xb1, sup2: 0xb2, sup3: 0xb3, acute: 0xb4, micro: 0xb5, para: 0xb6, middot: 0xb7, cedil: 0xb8,
  sup1: 0xb9, ordm: 0xba, raquo: 0xbb, frac14: 0xbc, frac12: 0xbd, frac34: 0xbe, iquest: 0xbf, Agrave: 0xc0,
  Aacute: 0xc1, Acirc: 0xc2, Atilde: 0xc3, Auml: 0xc4, Aring: 0xc5, AElig: 0xc6, Ccedil: 0xc7, Egrave: 0xc8,
  Eacute: 0xc9, Ecirc: 0xca, Euml: 0xcb, Igrave: 0xcc, Iacute: 0xcd, Icirc: 0xce, Iuml: 0xcf, ETH: 0xd0,
  Ntilde: 0xd1, Ograve: 0xd2, Oacute: 0xd3, Ocirc: 0xd4, Otilde: 0xd5, Ouml: 0xd6, times: 0xd7, Oslash: 0xd8,
  Ugrave: 0xd9, Uacute: 0xda, Ucirc: 0xdb, Uuml: 0xdc, Yacute: 0xdd, THORN: 0xde, szlig: 0xdf, agrave: 0xe0,
  aacute: 0xe1, acirc: 0xe2, atilde: 0xe3, auml: 0xe4, aring: 0xe5, aelig: 0xe6, ccedil: 0xe7, egrave: 0xe8,
  eacute: 0xe9, ecirc: 0xea, euml: 0xeb, igrave: 0xec, iacute: 0xed, icirc: 0xee, iuml: 0xef, eth: 0xf0,
  ntilde: 0xf1, ograve: 0xf2, oacute: 0xf3, ocirc: 0xf4, otilde: 0xf5, ouml: 0xf6, divide: 0xf7,
  oslash: 0xf8, ugrave: 0xf9, uacute: 0xfa, ucirc: 0xfb, uuml: 0xfc, yacute: 0xfd, thorn: 0xfe, yuml: 0xff,
  fnof: 0x192, Alpha: 0x391, Beta: 0x392, Gamma: 0x393, Delta: 0x394, Epsilon: 0x395, Zeta: 0x396,
  Eta: 0x397, Theta: 0x398, Iota: 0x399, Kappa: 0x39a, Lambda: 0x39b, Mu: 0x39c, Nu: 0x39d, Xi: 0x39e,
  Omicron: 0x39f, Pi: 0x3a0, Rho: 0x3a1, Sigma: 0x3a3, Tau: 0x3a4, Upsilon: 0x3a5, Phi: 0x3a6, Chi: 0x3a7,
  Psi: 0x3a8, Omega: 0x3a9, alpha: 0x3b1, beta: 0x3b2, gamma: 0x3b3, delta: 0x3b4, epsilon: 0x3b5,
  zeta: 0x3b6, eta: 0x3b7, theta: 0x3b8, iota: 0x3b9, kappa: 0x3ba, lambda: 0x3bb, mu: 0x3bc, nu: 0x3bd,
  xi: 0x3be, omicron: 0x3bf, pi: 0x3c0, rho: 0x3c1, sigmaf: 0x3c2, sigma: 0x3c3, tau: 0x3c4, upsilon: 0x3c5,
  phi: 0x3c6, chi: 0x3c7, psi: 0x3c8, omega: 0x3c9, thetasym: 0x3d1, upsih: 0x3d2, piv: 0x3d6, bull: 0x2022,
  hellip: 0x2026, prime: 0x2032, Prime: 0x2033, oline: 0x203e, frasl: 0x2044, weierp: 0x2118, image: 0x2111,
  real: 0x211c, trade: 0x2122, alefsym: 0x2135, larr: 0x2190, uarr: 0x2191, rarr: 0x2192, darr: 0x2193,
  harr: 0x2194, crarr: 0x21b5, lArr: 0x21d0, uArr: 0x21d1, rArr: 0x21d2, dArr: 0x21d3, hArr: 0x21d4,
  forall: 0x2200, part: 0x2202, exist: 0x2203, empty: 0x2205, nabla: 0x2207, isin: 0x2208, notin: 0x2209,
  ni: 0x220b, prod: 0x220f, sum: 0x2211, minus: 0x2212, lowast: 0x2217, radic: 0x221a, prop: 0x221d,
  infin: 0x221e, ang: 0x2220, and: 0x2227, or: 0x2228, cap: 0x2229, cup: 0x222a, int: 0x222b, there4: 0x2234,
  sim: 0x223c, cong: 0x2245, asymp: 0x2248, ne: 0x2260, equiv: 0x2261, le: 0x2264, ge: 0x2265, sub: 0x2282,
  sup: 0x2283, nsub: 0x2284, sube: 0x2286, supe: 0x2287, oplus: 0x2295, otimes: 0x2297, perp: 0x22a5,
  sdot: 0x22c5, lceil: 0x2308, rceil: 0x2309, lfloor: 0x230a, rfloor: 0x230b, lang: 0x27e8, rang: 0x27e9,
  loz: 0x25ca, spades: 0x2660, clubs: 0x2663, hearts: 0x2665, diams: 0x2666, quot: 0x22, amp: 0x26, lt: 0x3c,
  gt: 0x3e, OElig: 0x152, oelig: 0x153, Scaron: 0x160, scaron: 0x161, Yuml: 0x178, circ: 0x2c6, tilde: 0x2dc,
  ensp: 0x2002, emsp: 0x2003, thinsp: 0x2009, zwnj: 0x200c, zwj: 0x200d, lrm: 0x200e, rlm: 0x200f,
  ndash: 0x2013, mdash: 0x2014, lsquo: 0x2018, rsquo: 0x2019, sbquo: 0x201a, ldquo: 0x201c, rdquo: 0x201d,
  bdquo: 0x201e, dagger: 0x2020, Dagger: 0x2021, permil: 0x2030, lsaquo: 0x2039, rsaquo: 0x203a,
  euro: 0x20ac, apos: 0x27,
};

const MERMAID_ENTITY = /#(\d{1,7}|[A-Za-z][A-Za-z0-9]{1,8});/g;
const HTML_ENTITY = /&(#x[0-9A-Fa-f]{1,6}|#\d{1,7}|[A-Za-z][A-Za-z0-9]{1,8});/g;
/** From here to the end of the line, `#` writes a colour (`style A fill:#123456;`), as Mermaid reads it. */
const STYLE_COLOUR = /(?:style|classDef)\b.*:\S*#/i;

/**
 * Decode Mermaid's `#123;` and `#name;` entities in label text. A code point outside Unicode (or a lone
 * surrogate) and an unknown name are left as written. The result is plain text: it may hold `<` or `&`, which
 * the translators escape like any other character.
 */
export function decodeMermaidEntities(text: string): string {
  return text.replace(MERMAID_ENTITY, (whole, ref: string) => decodeReference(whole, ref));
}

/** Decode HTML's `&name;`, `&#123;` and `&#x7b;` in text taken from HTML; an unknown name is left as written. */
export function decodeHtmlEntities(text: string): string {
  return text.replace(HTML_ENTITY, (whole, ref: string) => decodeHtmlReference(whole, ref));
}

/** The character for HTML's `&name;`, `&#123;` or `&#x7b;` (`ref` is what stands between `&` and `;`). */
function decodeHtmlReference(whole: string, ref: string): string {
  if (ref.startsWith('#x')) return decodeReference(whole, String(Number.parseInt(ref.slice(2), 16)));
  return decodeReference(whole, ref.startsWith('#') ? ref.slice(1) : ref);
}

/** The character for `ref` (a decimal code point or an entity name), or `whole` when it names none. */
function decodeReference(whole: string, ref: string): string {
  const code = /^\d/.test(ref) ? Number(ref) : Object.hasOwn(NAMED_ENTITIES, ref) ? NAMED_ENTITIES[ref]! : -1;
  return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : whole;
}

/** How {@link withEntities} reads a diagram type's source. */
export interface EntityOptions {
  /** Also decode HTML's `&name;`: the types whose labels Mermaid renders as HTML. */
  html?: boolean;
  /** Warning to add when an HTML entity was read, for a type where Mermaid itself would not accept it. */
  htmlWarning?: string;
}

interface Placeholder {
  written: string;
  decoded: string;
}

/**
 * Make `parse` read entities: each one becomes a single private-use character while the source is parsed (so it
 * cannot end a statement, open a bracket or count as several characters), then is decoded in every string of the
 * result. A warning or an error message quotes the source, so there it is put back as written. Entities that
 * name no character are not touched.
 */
export function withEntities<R extends { warnings: string[] }>(
  parse: (text: string) => R,
  options: EntityOptions = {},
): (text: string) => R {
  return (text) => {
    const placeholders = new Map<string, Placeholder>();
    const { source, readHtml } = protectEntities(text, options, placeholders);
    if (placeholders.size === 0) return parse(text);
    const pattern = new RegExp(`[${[...placeholders.keys()].join('')}]`, 'g');
    const asWritten = (value: string): string => value.replace(pattern, (c) => placeholders.get(c)!.written);
    const asShown = (value: string): string => value.replace(pattern, (c) => placeholders.get(c)!.decoded);
    let result: R;
    try {
      result = parse(source);
    } catch (err) {
      if (err instanceof Error) err.message = asWritten(err.message);
      throw err;
    }
    const warnings = result.warnings.map(asWritten);
    if (readHtml && options.htmlWarning !== undefined) warnings.push(options.htmlWarning);
    return { ...(replaceStrings(result, asShown, new Map()) as R), warnings };
  };
}

/**
 * `text` with every entity swapped for a private-use character it does not already hold, noted in `found`.
 * Comment lines are left alone.
 */
function protectEntities(
  text: string,
  options: EntityOptions,
  found: Map<string, Placeholder>,
): { source: string; readHtml: boolean } {
  let readHtml = false;
  const byWritten = new Map<string, string>();
  let next = 0xe000;
  const hold = (written: string, decoded: string): string => {
    if (decoded === written) return written;
    let placeholder = byWritten.get(written);
    if (placeholder === undefined) {
      // Icon fonts live in this range too: a character the source uses is never taken.
      while (next <= 0xf8ff && text.includes(String.fromCharCode(next))) next++;
      if (next > 0xf8ff) return written;
      placeholder = String.fromCharCode(next++);
      byWritten.set(written, placeholder);
      found.set(placeholder, { written, decoded });
    }
    return placeholder;
  };
  const source = text
    .split('\n')
    .map((line) => {
      if (line.trimStart().startsWith('%%')) return line;
      const style = STYLE_COLOUR.exec(line)?.index ?? line.length;
      let head = line.slice(0, style).replace(MERMAID_ENTITY, (whole, ref: string) => hold(whole, decodeReference(whole, ref)));
      if (options.html) {
        head = head.replace(HTML_ENTITY, (whole, ref: string) => {
          const held = hold(whole, decodeHtmlReference(whole, ref));
          if (held !== whole) readHtml = true;
          return held;
        });
      }
      return head + line.slice(style);
    })
    .join('\n');
  return { source, readHtml };
}

/** A copy of a parser result (plain objects, arrays, maps, sets) with `replace` applied to every string. */
function replaceStrings(value: unknown, replace: (text: string) => string, copies: Map<object, unknown>): unknown {
  if (typeof value === 'string') return replace(value);
  if (typeof value !== 'object' || value === null) return value;
  const known = copies.get(value);
  if (known !== undefined) return known;
  const walk = (inner: unknown): unknown => replaceStrings(inner, replace, copies);
  if (Array.isArray(value)) {
    const copy: unknown[] = [];
    copies.set(value, copy);
    for (const item of value) copy.push(walk(item));
    return copy;
  }
  if (value instanceof Map) {
    const copy = new Map<unknown, unknown>();
    copies.set(value, copy);
    for (const [key, item] of value) copy.set(walk(key), walk(item));
    return copy;
  }
  if (value instanceof Set) {
    const copy = new Set<unknown>();
    copies.set(value, copy);
    for (const item of value) copy.add(walk(item));
    return copy;
  }
  const prototype: unknown = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return value;
  const copy: Record<string, unknown> = {};
  copies.set(value, copy);
  for (const [key, item] of Object.entries(value)) {
    Object.defineProperty(copy, replace(key), { value: walk(item), enumerable: true, writable: true, configurable: true });
  }
  return copy;
}
