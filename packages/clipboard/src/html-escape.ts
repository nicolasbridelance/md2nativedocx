/**
 * Text and attribute values on their way into the clipboard HTML.
 *
 * The core's fragments carry text already XML-escaped, and the parser keeps it that way (no entity is
 * decoded). Two things still matter here: Word's HTML reader does not know the XML-only `&apos;`, and the
 * whole drawing sits inside an HTML conditional comment (`<!--[if gte vml 1]> … <![endif]-->`), which any
 * raw `>` after `--` would end early. So every `>` and `<` is re-escaped and `&apos;` becomes `&#39;`; an
 * `&` that does not start an entity is escaped too, so nothing the producer forgot can turn into markup.
 */

const ENTITY = /^&(?:#\d{1,7}|#x[0-9A-Fa-f]{1,6}|[A-Za-z]{2,8});/;

/** Already-escaped XML text made safe for HTML text and for single- or double-quoted attributes. */
export function safeText(escaped: string): string {
  let out = '';
  for (let i = 0; i < escaped.length; i++) {
    const c = escaped[i] as string;
    if (c === '&') {
      const entity = ENTITY.exec(escaped.slice(i, i + 12))?.[0];
      if (entity === '&apos;') {
        out += '&#39;';
        i += entity.length - 1;
      } else if (entity) {
        out += entity;
        i += entity.length - 1;
      } else {
        out += '&amp;';
      }
    } else if (c === '<') out += '&lt;';
    else if (c === '>') out += '&gt;';
    else if (c === '"') out += '&quot;';
    else if (c === "'") out += '&#39;';
    else out += c;
  }
  return out;
}
