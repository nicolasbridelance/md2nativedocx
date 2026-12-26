/**
 * The limits of ADR 0017 on a `.drawio` file, and the error that says one was passed.
 *
 * None has an override: raising a value, or adding a way round one, is an escalation (AGENTS.md).
 */

/** ADR 0017 §A and §B. */
export const DRAWIO_LIMITS = Object.freeze({
  /** Bytes of the file, measured before anything is read. */
  maxFileBytes: 20 * 1024 * 1024,
  /** Bytes decompressed, all pages together, counted while inflating. */
  maxInflatedBytes: 50 * 1024 * 1024,
  maxPages: 100,
  /** `mxCell` elements of one page, draw.io's own root and layers included. */
  maxCellsPerPage: 2_000,
  /**
   * XML elements of one page, whatever they are. Not in the ADR's table, only stricter: a cell is a few
   * elements (its geometry, its points), and nothing else bounds how many points one connector has.
   */
  maxXmlElementsPerPage: 40_000,
  /** Nesting of XML elements, the root being the first level. */
  maxXmlDepth: 32,
  /** Characters of one label's text. The rest is cut, and said. */
  maxLabelLength: 10_000,
});

/** A `.drawio` file that is not read, and why. The message never quotes the file. */
export class DrawioRefusedError extends Error {
  readonly reason: string;
  constructor(reason: string) {
    super(`this .drawio file is refused: ${reason}`);
    this.name = 'DrawioRefusedError';
    this.reason = reason;
  }
}

const megabytes = (bytes: number): number => Math.round(bytes / (1024 * 1024));

/** The refusal of a file above {@link DRAWIO_LIMITS}`.maxFileBytes`. */
export function fileTooLarge(): DrawioRefusedError {
  return new DrawioRefusedError(`it is larger than ${megabytes(DRAWIO_LIMITS.maxFileBytes)} MB`);
}

/** The refusal of a file whose pages pass {@link DRAWIO_LIMITS}`.maxInflatedBytes` once decompressed. */
export function inflatesTooMuch(): DrawioRefusedError {
  return new DrawioRefusedError(`it decompresses to more than ${megabytes(DRAWIO_LIMITS.maxInflatedBytes)} MB`);
}
