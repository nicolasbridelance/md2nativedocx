/**
 * One page's `mxGraphModel` as its cells, still as strings (ADR 0017): what {@link readPage} then checks and
 * places. Only the elements that say something about the drawing are kept; ids are keys of a `Map`, never of an
 * object, so `__proto__` is an id like any other.
 */

import { DRAWIO_LIMITS, DrawioRefusedError } from './limits.js';
import type { XmlHandler } from './xml-events.js';

type Attributes = ReadonlyMap<string, string>;

export interface RawGeometry {
  attributes: Attributes;
  offset?: Attributes;
  sourcePoint?: Attributes;
  targetPoint?: Attributes;
  points: Attributes[];
}

export interface RawCell {
  /** The cell's `mxCell` attributes. */
  attributes: Attributes;
  /** The attributes of the `UserObject` or `object` around it: its label, its link, its custom properties. */
  wrapper?: Attributes;
  geometry?: RawGeometry;
}

const WRAPPERS: ReadonlySet<string> = new Set(['UserObject', 'object']);

/** Collects one page's cells from the XML events between `<mxGraphModel>` and its end. */
export class CellCollector implements XmlHandler {
  readonly cells = new Map<string, RawCell>();
  private elements = 0;
  private cellCount = 0;
  private wrapper: Attributes | undefined;
  private cell: RawCell | undefined;
  private geometry: RawGeometry | undefined;
  private inPoints = false;

  open(name: string, attributes: Attributes): void {
    this.elements += 1;
    if (this.elements > DRAWIO_LIMITS.maxXmlElementsPerPage) throw new DrawioRefusedError(`a page has more than ${DRAWIO_LIMITS.maxXmlElementsPerPage} XML elements`);
    if (WRAPPERS.has(name) && this.cell === undefined) {
      this.wrapper = attributes;
    } else if (name === 'mxCell') {
      this.addCell(attributes);
    } else if (name === 'mxGeometry' && this.cell !== undefined && this.cell.geometry === undefined && attributes.get('as') === 'geometry') {
      this.geometry = this.cell.geometry = { attributes, points: [] };
    } else if (name === 'Array' && this.geometry !== undefined && attributes.get('as') === 'points') {
      this.inPoints = true;
    } else if (name === 'mxPoint' && this.geometry !== undefined) {
      const as = attributes.get('as');
      if (this.inPoints) this.geometry.points.push(attributes);
      else if (as === 'offset' || as === 'sourcePoint' || as === 'targetPoint') this.geometry[as] = attributes;
    }
  }

  close(name: string): void {
    if (name === 'mxCell') this.cell = undefined;
    else if (name === 'mxGeometry') this.geometry = undefined;
    else if (name === 'Array') this.inPoints = false;
    else if (WRAPPERS.has(name)) this.wrapper = undefined;
  }

  text(): void {
    // White space between elements; draw.io puts nothing else there.
  }

  private addCell(attributes: Attributes): void {
    this.cellCount += 1;
    if (this.cellCount > DRAWIO_LIMITS.maxCellsPerPage) throw new DrawioRefusedError(`a page has more than ${DRAWIO_LIMITS.maxCellsPerPage} elements`);
    // A cell without an id cannot be referred to; the key keeps clear of any id, which holds no U+0000.
    const id = this.wrapper?.get('id') ?? attributes.get('id') ?? `\u0000${this.cellCount}`;
    if (this.cells.has(id)) throw new DrawioRefusedError('two elements of a page have the same id');
    this.cell = this.wrapper === undefined ? { attributes } : { attributes, wrapper: this.wrapper };
    this.cells.set(id, this.cell);
  }
}
