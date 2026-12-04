import type { SmartArtStyle } from './styles.js';

/** Options shared by the SmartArt generators. */
export interface SmartArtGenerateOptions {
  /**
   * Also produce the pre-rendered `dsp:drawing` part (and reference it from the data model through
   * `dgm:extLst`). Off by default: the caller must then add the part and replace the relationship
   * placeholder (`DRAWING_REL_TOKEN`) — the Pandoc bridge and the CLI do.
   */
  drawing?: boolean;
  /** Look profile (default `simple`, the original flat single-accent look). See `styles.ts`. */
  style?: SmartArtStyle;
  /**
   * Factor the pre-rendered drawing is drawn at (default 1). The generator lays the diagram out in its
   * own frame; a caller that embeds it in a frame `k` times smaller passes `k` here so the cached
   * drawing matches that frame (`renderDiagram` does, from `maxDrawingCx`/`maxDrawingCy`).
   */
  drawingScale?: number;
}
