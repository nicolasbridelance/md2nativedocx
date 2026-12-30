/**
 * The zones and text sizes of the slides of an ordinary document (ADR 0019), in one place for the two that must
 * agree: the reference deck handed to Pandoc (`scripts/build-reference-pptx.mjs`) and the module that decides what
 * fits on a slide (`slideLayout.mjs`). EMU for the zones, points for the text.
 */

export const EMU_PER_PT = 12700;

/** 16:9, as the decks of `packages/pptx`. */
export const SLIDE = { cx: 12192000, cy: 6858000 };

const LEFT = 609600;
const WIDTH = SLIDE.cx - 2 * LEFT;
const TOP = 1325880;
const BOTTOM = 6309360;
const GAP = 228600;
const SIDE_TEXT = 4206240;
const BAND = 1143000;

export const ZONES = {
  title: { x: LEFT, y: 320040, cx: WIDTH, cy: 868680 },
  /** Everything under the title. */
  body: { x: LEFT, y: TOP, cx: WIDTH, cy: BOTTOM - TOP },
  /** Text beside a picture: Pandoc's "Two Content" layout. */
  sideText: { x: LEFT, y: TOP, cx: SIDE_TEXT, cy: BOTTOM - TOP },
  sidePicture: { x: LEFT + SIDE_TEXT + GAP, y: TOP, cx: WIDTH - SIDE_TEXT - GAP, cy: BOTTOM - TOP },
  /** Text above a picture or a table: Pandoc's "Content with Caption" layout. */
  bandText: { x: LEFT, y: TOP, cx: WIDTH, cy: BAND },
  underBand: { x: LEFT, y: TOP + BAND + GAP, cx: WIDTH, cy: BOTTOM - TOP - BAND - GAP },
};

/** Body text by list level, then the title and the tables. */
export const TEXT_PT = { levels: [20, 18, 16, 16, 16], title: 28, table: 14 };

/** Space above a paragraph, in points, and the indent of each list level, in EMU. */
export const PARAGRAPH_GAP_PT = 8;
export const LEVEL_INDENT = 342900;

/** The text insets of a placeholder, left plus right and top plus bottom, in EMU (PowerPoint's defaults). */
export const INSETS = { x: 182880, y: 91440 };

/** The band Pandoc keeps for a caption under a picture or a table, in EMU (its own constant). */
export const CAPTION_CY = 508000;
