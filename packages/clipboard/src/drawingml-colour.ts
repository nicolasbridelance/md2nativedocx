/**
 * DrawingML colours for the preview: an `a:srgbClr`, `a:prstClr`, `a:sysClr` or theme `a:schemeClr`, with
 * the transforms the core writes (`tint`, `shade`, `satMod`, `lumMod`, `lumOff`, `alpha`), resolved to a
 * `RRGGBB` and an opacity. A SmartArt's pre-rendered drawing is painted with theme colours; Word paints them
 * from the document's theme, which for a converted document is the bundled `reference.docx`'s.
 *
 * Tint and shade are applied in linear light, as Office documents them (ECMA-376 §20.1.2.3.34 and
 * §20.1.2.3.31); saturation and luminance in HSL. The result is checked as six hex digits before it is used.
 */

import { type XNode, attrsOf, kids, tagOf } from './xml-tree.js';

/** A theme's colours by scheme name, `RRGGBB`, and its body font. */
export interface Theme {
  colours: Readonly<Record<string, string>>;
  /** The minor (body) font, which a SmartArt's text uses (`fontRef idx="minor"`). */
  minorFont: string;
}

/**
 * The theme of the bundled `reference.docx` (`packages/cli/reference-docx-src/word/theme/theme1.xml`; a test
 * keeps the two in step): Word paints a converted document's SmartArt with it.
 */
export const REFERENCE_THEME: Theme = Object.freeze({
  colours: Object.freeze({
    dk1: '000000',
    lt1: 'FFFFFF',
    dk2: '44546A',
    lt2: 'E7E6E6',
    accent1: '4472C4',
    accent2: 'ED7D31',
    accent3: 'A5A5A5',
    accent4: 'FFC000',
    accent5: '5B9BD5',
    accent6: '70AD47',
    hlink: '0563C1',
    folHlink: '954F72',
  }),
  minorFont: 'Aptos',
});

/** Scheme names that stand for another (`tx1` is the text colour, `dk1`; `bg1` the background, `lt1`). */
const ALIASES: Record<string, string> = { tx1: 'dk1', tx2: 'dk2', bg1: 'lt1', bg2: 'lt2' };
const PRESET: Record<string, string> = { white: 'FFFFFF', black: '000000' };
const HEX6 = /^[0-9A-Fa-f]{6}$/;

/** A resolved colour: `hex` is six hex digits, `alpha` in `[0, 1]` when below 1. */
export interface Colour {
  hex: string;
  alpha?: number;
}

/**
 * The first colour element under `parent` (a fill, a line's fill, a gradient stop), resolved, or `undefined`
 * when there is none. A colour that cannot be resolved is drawn black, with a warning.
 */
export function resolveColour(parent: XNode | undefined, theme: Theme, warn: (msg: string) => void): Colour | undefined {
  if (!parent) return undefined;
  for (const node of kids(parent)) {
    const tag = tagOf(node);
    if (tag === '#text') continue;
    const a = attrsOf(node);
    let hex: string | undefined;
    if (tag === 'a:srgbClr') hex = a['val'];
    else if (tag === 'a:prstClr') hex = PRESET[a['val'] ?? ''];
    else if (tag === 'a:sysClr') hex = a['lastClr'];
    else if (tag === 'a:schemeClr') {
      const name = a['val'] ?? '';
      hex = theme.colours[ALIASES[name] ?? name];
    } else if (tag === 'a:scrgbClr') hex = '000000';
    if (!hex || !HEX6.test(hex)) {
      warn(`colour <${tag} val="${a['val'] ?? ''}"> has no preview mapping; drawn black`);
      hex = '000000';
    }
    return transform(hex.toUpperCase(), node, warn);
  }
  return undefined;
}

function transform(hex: string, node: XNode, warn: (msg: string) => void): Colour {
  let [r, g, b] = [0, 2, 4].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
  let alpha = 1;
  for (const t of kids(node)) {
    const tag = tagOf(t);
    if (tag === '#text') continue;
    const v = Number.parseInt(attrsOf(t)['val'] ?? '', 10) / 100000;
    if (!Number.isFinite(v)) continue;
    if (tag === 'a:tint') [r, g, b] = [r, g, b].map((c) => toSrgb(1 - (1 - toLinear(c)) * v)) as [number, number, number];
    else if (tag === 'a:shade') [r, g, b] = [r, g, b].map((c) => toSrgb(toLinear(c) * v)) as [number, number, number];
    else if (tag === 'a:alpha') alpha = Math.min(Math.max(v, 0), 1);
    else if (tag === 'a:satMod' || tag === 'a:lumMod' || tag === 'a:lumOff') {
      const [h, s, l] = toHsl(r, g, b);
      if (tag === 'a:satMod') [r, g, b] = fromHsl(h, clamp(s * v), l);
      else if (tag === 'a:lumMod') [r, g, b] = fromHsl(h, s, clamp(l * v));
      else [r, g, b] = fromHsl(h, s, clamp(l + v));
    } else warn(`colour transform <${tag}> has no preview mapping and was ignored`);
  }
  const out = [r, g, b].map((c) => Math.round(clamp(c) * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
  return alpha < 1 ? { hex: out, alpha } : { hex: out };
}

function clamp(v: number): number {
  return Math.min(Math.max(v, 0), 1);
}

function toLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function toSrgb(c: number): number {
  const v = clamp(c);
  return v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055;
}

function toHsl(r: number, g: number, b: number): [number, number, number] {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}

function fromHsl(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) return [l, l, l];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const channel = (t: number): number => {
    const k = t < 0 ? t + 1 : t > 1 ? t - 1 : t;
    if (k < 1 / 6) return p + (q - p) * 6 * k;
    if (k < 1 / 2) return q;
    if (k < 2 / 3) return p + (q - p) * (2 / 3 - k) * 6;
    return p;
  };
  return [channel(h + 1 / 3), channel(h), channel(h - 1 / 3)];
}
