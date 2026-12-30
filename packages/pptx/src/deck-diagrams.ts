/**
 * The diagrams of a deck Pandoc wrote (ADR 0019): each one goes through Pandoc as a placeholder picture, which gives
 * it its place on the slide, and becomes native shapes here. Only what AGENTS.md rule 7 allows on such a package: the
 * slides rewritten, the placeholder picture removed with its relationship and content type.
 */

import { MAX_UPSCALE } from './build-pptx.js';
import { convertFragment } from './fragment-converter.js';
import { plainText } from './text-conversion.js';
import { attrsOf, decodeXmlText, descendants, kids, parseFragment, tagOf } from './xml-tree.js';

/** The parts of an open package, read and written in memory (the CLI's `DocxPackage`, with `remove`). */
export interface DeckPackage {
  names(): string[];
  readText(name: string): string;
  write(name: string, content: string): void;
  remove(name: string): void;
}

/** What a slide layout needs to know of a diagram before placing it. */
export interface FragmentMeasure {
  /** Drawing size in EMU; 0 when the fragment holds a note, or a drawing without a shape. */
  extent: { cx: number; cy: number };
  /** Size of the smallest text of its shapes, in points, unscaled (`Infinity` without text). */
  minTextPt: number;
  /** The diagram's own title, plain text. */
  title?: string;
  /** Plain text of the paragraphs after the drawing, or of a fragment without one. */
  notes: string[];
}

/** Measure a core fragment ({@link FragmentMeasure}). */
export function measureFragment(fragmentXml: string): FragmentMeasure {
  const { extent: drawn, title, shapesXml } = convertFragment(fragmentXml, { x: 0, y: 0 });
  const extent = shapesXml.length > 0 ? drawn : { cx: 0, cy: 0 };
  const root = parseFragment(fragmentXml)[0];
  const paragraphs = root ? kids(root).filter((n) => tagOf(n) === 'w:p') : [];
  const drawingAt = paragraphs.findIndex((n) => descendants(n, 'w:drawing').length > 0);
  const text = (n: (typeof paragraphs)[number]): string => decodeXmlText(plainText(n)).replace(/\s+/g, ' ').trim();
  const sizes = root ? descendants(root, 'w:sz').map((n) => Number(attrsOf(n)['w:val']) / 2).filter((n) => n > 0) : [];
  return {
    extent,
    minTextPt: Math.min(Infinity, ...sizes),
    ...(title !== undefined ? { title } : {}),
    notes: paragraphs.slice(drawingAt + 1).map(text).filter((t) => t !== ''),
  };
}

/** How much a drawing is enlarged or reduced to fit a zone. */
export function fitScale(extent: { cx: number; cy: number }, zone: { cx: number; cy: number }): number {
  return Math.min(MAX_UPSCALE, zone.cx / extent.cx, zone.cy / extent.cy);
}

const PICTURE = /<p:pic>[\s\S]*?<\/p:pic>/g;
const OWN_PROPERTIES = /<p:cNvPr(?:\s+[\w:]+="[^"]*")*\s*\/?>/g;

/** A slide's shape ids, 1, 2, 3…: Pandoc gives several shapes the same one. */
function renumbered(slide: string): { xml: string; next: number } {
  let next = 1;
  const xml = slide.replace(OWN_PROPERTIES, (tag) => tag.replace(/\sid="\d+"/, () => ` id="${next++}"`));
  return { xml, next };
}

function relsName(slide: string): string {
  return slide.replace(/([^/]+)$/, '_rels/$1.rels');
}

/**
 * Replace the placeholder pictures of a deck by their diagrams' shapes.
 *
 * @param pkg - The package Pandoc wrote.
 * @param diagrams - Core fragments by placeholder file name. The names must be unknown to the document (a random
 *   part), since a picture of the document is only told apart by its name.
 * @returns the number of slides, conversion warnings, and the placeholders found nowhere.
 */
export function placeDiagrams(pkg: DeckPackage, diagrams: Map<string, string>): { slideCount: number; warnings: string[]; missing: string[] } {
  const warnings = new Set<string>();
  const placed = new Set<string>();
  const slides = pkg.names().filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n));
  const dropped = new Set<string>();

  for (const name of slides) {
    const before = pkg.readText(name);
    if (![...diagrams.keys()].some((key) => before.includes(key))) continue;
    // An animation names its shapes by id: left as Pandoc wrote them.
    const own = before.includes('<p:timing') ? { xml: before, next: 1000 } : renumbered(before);
    let next = own.next;
    const relIds: string[] = [];
    const after = own.xml.replace(PICTURE, (picture) => {
      const key = /<p:cNvPr[^>]*?\sdescr="([^"]*)"/.exec(picture)?.[1] ?? '';
      const fragment = diagrams.get(key);
      const box = /<a:off x="(\d+)" y="(\d+)"\s*\/>\s*<a:ext cx="(\d+)" cy="(\d+)"/.exec(picture);
      const rel = /r:embed="([^"]+)"/.exec(picture)?.[1];
      if (fragment === undefined || !box || !rel) return picture;
      const [x, y, cx, cy] = box.slice(1).map(Number) as [number, number, number, number];
      const { extent } = convertFragment(fragment, { x: 0, y: 0 });
      const scale = fitScale(extent, { cx, cy });
      const shapes = convertFragment(fragment, {
        scale,
        x: x + (cx - extent.cx * scale) / 2,
        y: y + (cy - extent.cy * scale) / 2,
        idShift: next,
      });
      next = shapes.maxId + 1;
      for (const w of shapes.warnings) warnings.add(w);
      placed.add(key);
      relIds.push(rel);
      return shapes.shapesXml.join('');
    });
    pkg.write(name, after);
    const rels = pkg.readText(relsName(name));
    pkg.write(
      relsName(name),
      rels.replace(/<Relationship\s[^>]*>/g, (tag) => {
        const id = /\sId="([^"]+)"/.exec(tag)?.[1] ?? '';
        if (!relIds.includes(id) || after.includes(`"${id}"`)) return tag;
        const target = /\sTarget="\.\.\/(media\/[^"/]+)"/.exec(tag)?.[1];
        if (target) dropped.add(`ppt/${target}`);
        return '';
      }),
    );
  }

  const stillUsed = pkg.names().filter((n) => n.endsWith('.rels')).map((n) => pkg.readText(n)).join('');
  for (const part of dropped) if (!stillUsed.includes(part.slice('ppt/'.length))) pkg.remove(part);
  if (dropped.size > 0 && !pkg.names().some((n) => /\.png$/i.test(n))) {
    const types = pkg.readText('[Content_Types].xml');
    pkg.write('[Content_Types].xml', types.replace(/<Default\b[^>]*\sExtension="png"[^>]*\/>/i, ''));
  }
  return { slideCount: slides.length, warnings: [...warnings], missing: [...diagrams.keys()].filter((key) => !placed.has(key)) };
}
