/**
 * Lengths and automatic styles of an ODF drawing, shared by the flowcharts (`odf-translator.ts`) and the pages read
 * from a `.drawio` file (`../drawio-reader/drawing/to-odf.ts`).
 */

/** px -> cm at 96 DPI, as an ODF length. */
export function cm(px: number): string {
  return `${round3((px * 2.54) / 96)}cm`;
}

/** px -> 1/100 mm, the unit of `svg:viewBox` and `draw:points` here. */
export function hmm(px: number): number {
  return Math.round((px * 2540) / 96);
}

export function pt(value: number): string {
  return `${round3(value)}pt`;
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/** The font of shape text: the bundled reference.odt's for drawings (its `graphic` default style). */
export const SHAPE_FONT = "'Liberation Sans'";

/**
 * Automatic styles of one drawing, deduplicated by content: two nodes with the same colours share a
 * style. Names are `<prefix>-g<n>` (graphic) and `<prefix>-t<n>` (text spans).
 */
export class StyleSheet {
  private readonly byKey = new Map<string, string>();
  readonly styles: string[] = [];

  constructor(private readonly prefix: string) {}

  /** A graphic style; `body` is its property elements, built only from validated values. */
  graphic(body: string): string {
    return this.add('g', 'graphic', body);
  }

  /** A paragraph style. */
  paragraph(body: string): string {
    return this.add('p', 'paragraph', body);
  }

  /** A text style for a bold, italic, underlined and/or coloured span; `colour` is six checked hexadecimal digits. */
  span(bold: boolean, italic: boolean, underline = false, colour?: string): string {
    const props = [
      colour === undefined ? '' : ` fo:color="#${colour}"`,
      bold ? ' fo:font-weight="bold"' : '',
      italic ? ' fo:font-style="italic"' : '',
      underline ? ' style:text-underline-style="solid" style:text-underline-width="auto" style:text-underline-color="font-color"' : '',
    ].join('');
    return this.add('t', 'text', `<style:text-properties${props}/>`);
  }

  private add(kind: string, family: string, body: string): string {
    const key = `${family}|${body}`;
    const existing = this.byKey.get(key);
    if (existing) return existing;
    const name = `${this.prefix}-${kind}${this.styles.length + 1}`;
    this.byKey.set(key, name);
    this.styles.push(`<style:style style:name="${name}" style:family="${family}">${body}</style:style>`);
    return name;
  }
}
