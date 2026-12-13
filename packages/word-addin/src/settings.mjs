/**
 * The add-in's settings (UX_SPEC §2.8, D9): the diagram options the VS Code extension also has, with
 * its defaults, and the pane's appearance.
 *
 * Kept in the pane's local storage: per person and per computer, never in the document. Office's own
 * settings would write add-in data into the person's file, which they would then send to others without
 * knowing it. A stored value that is not one of the expected ones (an older version, a hand edit) falls
 * back to its default instead of reaching the converter.
 */

/** The SmartArt looks of the core (`SmartArtStyle`), in the VS Code extension's order. */
export const SMARTART_STYLES = /** @type {const} */ (['simple', 'subtle', 'moderate', 'intense-accent', 'colorful', 'colorful-moderate', 'intense']);
export const THEMES = /** @type {const} */ (['word', 'light', 'dark']);
/** C is the ribbon's style (D9); A and B only change the pane's icons. */
export const ICON_STYLES = /** @type {const} */ (['C', 'A', 'B']);

/**
 * @typedef {object} Settings
 * @property {boolean} smartArt SmartArt where a diagram fits one.
 * @property {(typeof SMARTART_STYLES)[number]} smartArtStyle
 * @property {boolean} nativeCharts Word charts for pie, xychart and radar.
 * @property {boolean} keepSources Keep each diagram's text in the document, to edit it there later (ADR 0016).
 * @property {(typeof THEMES)[number]} theme `word` follows Word's Office theme.
 * @property {(typeof ICON_STYLES)[number]} iconStyle
 */

/** @type {Readonly<Settings>} */
export const DEFAULTS = Object.freeze({ smartArt: true, smartArtStyle: 'colorful', nativeCharts: true, keepSources: true, theme: 'word', iconStyle: 'C' });

const KEY = 'md2nativedocx.word.settings';

/**
 * Only the expected keys, each with an expected value, the rest from the defaults.
 * @param {unknown} raw
 * @returns {Settings}
 */
export function sanitizeSettings(raw) {
  const r = raw && typeof raw === 'object' ? /** @type {Record<string, unknown>} */ (raw) : {};
  const oneOf = (list, value, fallback) => (list.includes(value) ? value : fallback);
  return {
    smartArt: typeof r.smartArt === 'boolean' ? r.smartArt : DEFAULTS.smartArt,
    smartArtStyle: oneOf(SMARTART_STYLES, r.smartArtStyle, DEFAULTS.smartArtStyle),
    nativeCharts: typeof r.nativeCharts === 'boolean' ? r.nativeCharts : DEFAULTS.nativeCharts,
    keepSources: typeof r.keepSources === 'boolean' ? r.keepSources : DEFAULTS.keepSources,
    theme: oneOf(THEMES, r.theme, DEFAULTS.theme),
    iconStyle: oneOf(ICON_STYLES, r.iconStyle, DEFAULTS.iconStyle),
  };
}

/**
 * @param {Pick<Storage, 'getItem'> | null} storage
 * @returns {Settings}
 */
export function loadSettings(storage) {
  try {
    const text = storage?.getItem(KEY);
    return sanitizeSettings(text ? JSON.parse(text) : null);
  } catch {
    // Unreadable storage (blocked, or not JSON): the defaults, which is what a first run gets anyway.
    return { ...DEFAULTS };
  }
}

/**
 * @param {Pick<Storage, 'setItem'> | null} storage
 * @param {Settings} settings
 * @returns {boolean} whether they were stored
 */
export function saveSettings(storage, settings) {
  try {
    storage?.setItem(KEY, JSON.stringify(sanitizeSettings(settings)));
    return Boolean(storage);
  } catch {
    // Storage full or refused: the settings hold for this pane, and the caller says they were not kept.
    return false;
  }
}
