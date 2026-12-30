/**
 * Pure HTML builder for the configuration panel (`docs/specs/export_customization_SPEC.md` §3) — no
 * `vscode` import, so it is unit-testable in plain `node:test` without an Extension Development Host.
 * `configPanel.ts` is the glue: it reads the settings, renders this page, and writes back what the page
 * posts.
 *
 * Only settings that exist are exposed (UX_SPEC.md, "zero unnecessary configuration"). A subgraph colour
 * for diagrams is deliberately absent: it would change `packages/core`'s public translator API.
 *
 * Layout (2026-11-30 overhaul, for a narrow sidebar): a sticky toolbar (search box, user/workspace scope,
 * a "Saved" flash), a quick-settings card with a live preview (page thumbnail and a sample in the chosen
 * fonts and colours), then one collapsible section per group. Each row shows its label and the first
 * sentence of the setting's own description; a bar marks a setting changed from its default and each
 * section header counts them. On/off settings are switches, short choices segmented buttons, and every
 * option shows a translated label instead of its raw value.
 *
 * The extension re-renders the whole page whenever a setting changes (also from settings.json), so the
 * page keeps what the user was doing in the webview state (`vscode.getState`/`setState`): open sections,
 * scroll position, search text and the control that had the focus. Without it, every change folded all
 * sections back.
 *
 * Security: free-text settings (fonts, colours, paths) reach this HTML as attribute or text values and are
 * always escaped ({@link escapeHtmlAttr}/{@link escapeHtmlText}). The page loads nothing from outside
 * (`default-src 'none'`); its one script runs under a nonce.
 */

import { SMARTART_STYLE_NAMES } from './exportService';

export interface ConfigState {
  pageSize: string;
  orientation: string;
  margins: string;
  marginsCustomTop: number;
  marginsCustomRight: number;
  marginsCustomBottom: number;
  marginsCustomLeft: number;
  footerPageNumber: boolean;
  landscapeTables: boolean;
  landscapeDiagrams: boolean;
  headingFont: string;
  bodyFont: string;
  fontSize: number;
  lineSpacing: string;
  justify: string;
  /** Headings and hyperlinks colour, 6 hex digits or `''` (the template's own). */
  accentColor: string;
  /** Background colour of a table's header row, 6 hex digits or `''` (no fill). */
  tableHeaderColor: string;
  tocEnabled: boolean;
  tocDepth: number;
  emojiForceColorFont: boolean;
  /** ADR 0007 part D: validate the `.docx` against Word's schema, result in the export's `.log`. */
  wordCompatibilityCheckEnabled: boolean;
  /** `md2nativedocx.sandbox.enabled`: Markdown you did not write, no image, file or URL read. */
  sandboxEnabled: boolean;
  /** `md2nativedocx.document.language`, `''` = VS Code's display language. */
  documentLanguage: string;
  /** `md2nativedocx.outputDirectory`, `''` = next to the source file. */
  outputDirectory: string;
  /** `md2nativedocx.timestampExports`: the date and time in each export's name. */
  timestampExports: boolean;
  smartArtEnabled: boolean;
  smartArtStyle: string;
  nativeChartsEnabled: boolean;
  pptxShowSource: boolean;
  /** ADR 0018: each diagram's Mermaid or PlantUML text kept in the `.docx`. */
  diagramSourceEnabled: boolean;
  /** The effective `md2nativedocx.referenceDocument`, `''` if unset. Non-empty greys out every page
   * layout and typography control (spec §2.1: a custom template's own page setup wins). */
  referenceDocument: string;
  /** Which `vscode.ConfigurationTarget` panel edits write to. */
  scope: 'user' | 'workspace';
}

type SettingField = Exclude<keyof ConfigState, 'scope'>;

/**
 * Each panel field: its setting path (relative to `md2nativedocx.`) and the default `package.json`
 * declares. `configPanel.ts` reads the settings through this table, and the panel marks a setting
 * changed when it differs from this default.
 */
export const PANEL_SETTINGS: Readonly<Record<SettingField, readonly [path: string, fallback: string | number | boolean]>> = {
  pageSize: ['layout.pageSize', 'A4'],
  orientation: ['layout.orientation', 'portrait'],
  margins: ['layout.margins', 'normal'],
  marginsCustomTop: ['layout.marginsCustomTop', 2.5],
  marginsCustomRight: ['layout.marginsCustomRight', 2.5],
  marginsCustomBottom: ['layout.marginsCustomBottom', 2.5],
  marginsCustomLeft: ['layout.marginsCustomLeft', 2.5],
  footerPageNumber: ['layout.footerPageNumber', false],
  landscapeTables: ['layout.landscapeTables', false],
  landscapeDiagrams: ['layout.landscapeDiagrams', false],
  headingFont: ['typography.headingFont', ''],
  bodyFont: ['typography.bodyFont', ''],
  fontSize: ['typography.fontSize', 11],
  lineSpacing: ['typography.lineSpacing', 'default'],
  justify: ['typography.justify', 'left'],
  accentColor: ['typography.accentColor', ''],
  tableHeaderColor: ['typography.tableHeaderColor', ''],
  tocEnabled: ['toc.enabled', false],
  tocDepth: ['toc.depth', 3],
  emojiForceColorFont: ['emoji.forceColorFont', true],
  wordCompatibilityCheckEnabled: ['wordCompatibilityCheck.enabled', true],
  sandboxEnabled: ['sandbox.enabled', false],
  documentLanguage: ['document.language', ''],
  referenceDocument: ['referenceDocument', ''],
  outputDirectory: ['outputDirectory', ''],
  timestampExports: ['timestampExports', true],
  smartArtEnabled: ['smartArt.enabled', true],
  smartArtStyle: ['smartArt.style', 'subtle'],
  nativeChartsEnabled: ['nativeCharts.enabled', true],
  pptxShowSource: ['pptx.showSource', false],
  diagramSourceEnabled: ['diagramSource.enabled', true],
};

const FIELD_BY_PATH = new Map(Object.entries(PANEL_SETTINGS).map(([field, [path]]) => [path, field as SettingField]));

/** Whether the setting at `path` differs from its default in `state`. */
function isModified(state: ConfigState, path: string): boolean {
  const field = FIELD_BY_PATH.get(path);
  return field !== undefined && state[field] !== PANEL_SETTINGS[field][1];
}

const HTML_ATTR_ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtmlAttr(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => HTML_ATTR_ESCAPES[ch] ?? ch);
}

export function escapeHtmlText(value: string): string {
  return value.replace(/[&<>]/g, (ch) => HTML_ATTR_ESCAPES[ch] ?? ch);
}

/** Strip the light markdown `package.nls.json` descriptions use (code spans, `#setting.key#`
 * cross-references, `[text](url)` links) down to plain text: neither a `title` tooltip nor the hint line
 * renders markdown. */
export function stripLightMarkdown(markdown: string): string {
  return markdown
    .replace(/`([^`]*)`/g, '$1')
    .replace(/#([\w.]+)#/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');
}

/** The first sentence of a description: the hint shown under a setting's label. A full stop ends it
 * only before a capital letter or the end, so an abbreviation (`e.g.`, `par ex.`) does not. */
export function firstSentence(text: string): string {
  const trimmed = text.trim();
  const match = /^(.*?(?:[.!?](?=\s+[A-ZÀ-ÖØ-ÞА-ЯЁ]|\s*$)|。))/su.exec(trimmed);
  return (match?.[1] ?? trimmed).trim();
}

/** Lower-case, accents removed: how the search box compares text. Same function in the page script. */
function searchKey(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** Looks up the string `package.nls.json` declares for a setting's `markdownDescription`, the single
 * source of truth the native Settings UI and this panel share (spec §3.2, "ne pas dupliquer de texte"). */
export type Describe = (settingPath: string) => string;

/** Translates a panel string (English source text, `{0}` placeholders) into the editor's language — the
 * extension passes `vscode.l10n.t`; tests and the default pass it through unchanged. */
export type Translate = (message: string) => string;
const identity: Translate = (message) => message;

/** Everything a control or a row needs to know about the page being built. */
interface Ctx {
  state: ConfigState;
  describe: Describe;
  t: Translate;
  /** A custom reference document is set: page layout and typography controls are disabled. */
  hasCustomRef: boolean;
}

interface Choice {
  value: string;
  label: string;
}

const attr = (name: string, on: boolean): string => (on ? ` ${name}` : '');

function select(key: string, current: string, choices: readonly Choice[], disabled: boolean, extraAttrs = ''): string {
  const options = choices
    .map((c) => `<option value="${escapeHtmlAttr(c.value)}"${attr('selected', c.value === current)}>${escapeHtmlText(c.label)}</option>`)
    .join('');
  return `<select data-key="${escapeHtmlAttr(key)}"${extraAttrs}${attr('disabled', disabled)}>${options}</select>`;
}

/** Radio buttons drawn as one segmented control. `numeric` posts the value as a number. */
function segmented(key: string, current: string, choices: readonly Choice[], disabled: boolean, numeric = false): string {
  const items = choices
    .map(
      (c) =>
        `<label class="seg"><input type="radio" name="seg-${escapeHtmlAttr(key)}" data-key="${escapeHtmlAttr(key)}" ` +
        `value="${escapeHtmlAttr(c.value)}"${attr('data-num', numeric)}${attr('checked', c.value === current)}${attr('disabled', disabled)}/>` +
        `<span>${escapeHtmlText(c.label)}</span></label>`,
    )
    .join('');
  return `<div class="segmented" role="radiogroup">${items}</div>`;
}

/** An on/off setting, drawn as a switch. */
function toggle(key: string, checked: boolean, disabled: boolean, label: string): string {
  return (
    `<span class="switch"><input type="checkbox" data-key="${escapeHtmlAttr(key)}" aria-label="${escapeHtmlAttr(label)}"` +
    `${attr('checked', checked)}${attr('disabled', disabled)}/><span class="slider"></span></span>`
  );
}

function textInput(key: string, value: string, disabled: boolean, extraAttrs = ''): string {
  return `<input type="text" data-key="${escapeHtmlAttr(key)}" value="${escapeHtmlAttr(value)}"${extraAttrs}${attr('disabled', disabled)}/>`;
}

function numberInput(key: string, value: number, min: number, max: number, step: number, disabled: boolean): string {
  return `<input type="number" data-key="${escapeHtmlAttr(key)}" value="${value}" min="${min}" max="${max}" step="${step}"${attr('disabled', disabled)}/>`;
}

interface RowOptions {
  label: string;
  /** The setting whose description gives the tooltip and the hint, and whose change the row marks. */
  settingPath: string;
  control: string;
  /** Disabled with the page layout and typography settings when a custom reference document is set. */
  layoutSetting: boolean;
  /** `inline`: label left, control right (switches). `stacked`: control under the label. */
  shape: 'inline' | 'stacked';
  /** Further settings the row holds (the custom margins): any of them changed marks the row. */
  alsoMarks?: readonly string[];
  extraClass?: string;
}

function row(ctx: Ctx, o: RowOptions): string {
  const description = stripLightMarkdown(ctx.describe(o.settingPath));
  const modified = [o.settingPath, ...(o.alsoMarks ?? [])].some((p) => isModified(ctx.state, p));
  const cls = ['row', o.shape, o.extraClass, modified ? 'modified' : null, o.layoutSetting && ctx.hasCustomRef ? 'greyed' : null].filter(Boolean).join(' ');
  const hint = description ? `<span class="hint">${escapeHtmlText(firstSentence(description))}</span>` : '';
  return (
    `<div class="${cls}" title="${escapeHtmlAttr(description)}" data-search="${escapeHtmlAttr(searchKey(`${o.label} ${description}`))}">` +
    `<div class="row-text"><label>${escapeHtmlText(o.label)}</label>${hint}</div>${o.control}</div>`
  );
}

/** A switch row: the common case. */
function toggleRow(ctx: Ctx, label: string, settingPath: string, checked: boolean, layoutSetting: boolean): string {
  const disabled = layoutSetting && ctx.hasCustomRef;
  return row(ctx, { label, settingPath, control: toggle(settingPath, checked, disabled, label), layoutSetting, shape: 'inline' });
}

const PAGE_SIZES = ['A3', 'A4', 'Letter', 'Legal'] as const;

/** Curated font suggestions, not a list of installed fonts (neither this machine's nor the reader's can
 * be known). `''` keeps the template's own font. */
const FONT_CHOICES: readonly Choice[] = [
  { value: '', label: '(template default)' },
  ...['Aptos Display', 'Aptos', 'Calibri Light', 'Calibri', 'Cambria', 'Georgia', 'Arial', 'Times New Roman', 'Liberation Sans', 'Liberation Serif', 'Verdana'].map(
    (f) => ({ value: f, label: f }),
  ),
];
const FONT_CUSTOM_SENTINEL = '__custom__';

/** Font "packages": one pick sets the heading and body fonts of a recognizable Word or LibreOffice era. */
const FONT_PRESETS: readonly { id: string; label: string; heading: string; body: string }[] = [
  { id: 'word2025', label: 'Word 2025 / 365 (Aptos) — default', heading: '', body: '' },
  { id: 'word2016', label: 'Word 2016–2021 (Calibri)', heading: 'Calibri Light', body: 'Calibri' },
  { id: 'word2007', label: 'Word 2007–2010 (Cambria / Calibri)', heading: 'Cambria', body: 'Calibri' },
  { id: 'libreoffice', label: 'LibreOffice (Liberation)', heading: 'Liberation Sans', body: 'Liberation Serif' },
];

/** Page size, orientation and margins together. */
const PAGE_PRESETS: readonly { id: string; label: string; pageSize: string; orientation: string; margins: string }[] = [
  { id: 'report-a4', label: 'Standard report — A4 portrait', pageSize: 'A4', orientation: 'portrait', margins: 'normal' },
  { id: 'compact-a4', label: 'Compact — A4 portrait, narrow margins', pageSize: 'A4', orientation: 'portrait', margins: 'narrow' },
  { id: 'presentation-a3', label: 'Presentation — A3 landscape', pageSize: 'A3', orientation: 'landscape', margins: 'normal' },
  { id: 'letter', label: 'US Letter portrait', pageSize: 'Letter', orientation: 'portrait', margins: 'normal' },
];

/** The six accent colours of Word's own modern "Office" theme, offered as examples. */
const ACCENT_SWATCHES = ['4472C4', 'ED7D31', 'A5A5A5', 'FFC000', '5B9BD5', '70AD47'] as const;

/** The settings of each section, for its reset button and its count of changed settings. */
const GROUP_KEYS = {
  diagrams: ['smartArt.enabled', 'smartArt.style', 'nativeCharts.enabled', 'pptx.showSource', 'diagramSource.enabled'],
  layout: [
    'layout.pageSize',
    'layout.orientation',
    'layout.margins',
    'layout.marginsCustomTop',
    'layout.marginsCustomRight',
    'layout.marginsCustomBottom',
    'layout.marginsCustomLeft',
    'layout.footerPageNumber',
    'layout.landscapeTables',
    'layout.landscapeDiagrams',
  ],
  typography: [
    'typography.headingFont',
    'typography.bodyFont',
    'typography.fontSize',
    'typography.lineSpacing',
    'typography.justify',
    'typography.accentColor',
    'typography.tableHeaderColor',
  ],
  structure: ['toc.enabled', 'toc.depth'],
  emoji: ['emoji.forceColorFont'],
  output: ['outputDirectory', 'timestampExports', 'referenceDocument'],
  advanced: ['wordCompatibilityCheck.enabled', 'sandbox.enabled', 'document.language'],
} as const;

type GroupId = keyof typeof GROUP_KEYS;

const ALL_SETTING_KEYS = Object.values(GROUP_KEYS).flat();

const CHEVRON =
  '<svg class="chev" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 4l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
const SEARCH_ICON =
  '<svg class="search-icon" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.5" fill="none" stroke="currentColor" stroke-width="1.4"/>' +
  '<path d="M10.5 10.5L14 14" stroke="currentColor" stroke-width="1.4"/></svg>';

/** A collapsible section, closed unless the page script reopens it (it remembers which ones were open). */
function section(ctx: Ctx, id: GroupId, title: string, bodyHtml: string): string {
  const keys = GROUP_KEYS[id];
  const changed = keys.filter((k) => isModified(ctx.state, k)).length;
  const badge = changed > 0 ? `<span class="badge" title="${escapeHtmlAttr(ctx.t('{0} changed from the default').replace('{0}', String(changed)))}">${changed}</span>` : '';
  const reset =
    `<button type="button" class="link-btn reset-btn${changed > 0 ? ' active' : ''}" data-reset-keys="${keys.join(',')}">` +
    `${escapeHtmlText(ctx.t('Reset'))}</button>`;
  return (
    `<details class="group" data-group="${id}"><summary>${CHEVRON}<span class="title">${escapeHtmlText(title)}</span>${badge}${reset}</summary>` +
    `<div class="group-body">${bodyHtml}</div></details>`
  );
}

/** A dropdown of {@link FONT_CHOICES} plus "Custom…", which reveals a free text field. The text field
 * carries the real setting; the dropdown is handled by the page script (`data-choice-target`). */
function fontRow(ctx: Ctx, label: string, settingPath: string, current: string): string {
  const selectValue = FONT_CHOICES.some((f) => f.value === current) ? current : FONT_CUSTOM_SENTINEL;
  const disabled = ctx.hasCustomRef;
  const options = [...FONT_CHOICES, { value: FONT_CUSTOM_SENTINEL, label: 'Custom…' }]
    .map((f) => {
      const text = f.value === '' || f.value === FONT_CUSTOM_SENTINEL ? ctx.t(f.label) : f.label;
      return `<option value="${escapeHtmlAttr(f.value)}"${attr('selected', f.value === selectValue)}>${escapeHtmlText(text)}</option>`;
    })
    .join('');
  const control =
    `<div class="font-controls"><select data-choice-target="${escapeHtmlAttr(settingPath)}"${attr('disabled', disabled)}>${options}</select>` +
    textInput(
      settingPath,
      current,
      disabled,
      ` placeholder="${escapeHtmlAttr(ctx.t('Font name'))}" class="manual-font${selectValue === FONT_CUSTOM_SENTINEL ? '' : ' hidden'}"`,
    ) +
    `</div>`;
  return row(ctx, { label, settingPath, control, layoutSetting: true, shape: 'stacked' });
}

function swatches(key: string, disabled: boolean): string {
  return ACCENT_SWATCHES.map(
    (s) =>
      `<button type="button" class="swatch" data-swatch-for="${escapeHtmlAttr(key)}" data-swatch-value="${s}" ` +
      `style="background:#${s}" title="#${s}"${attr('disabled', disabled)}></button>`,
  ).join('');
}

/** Example swatches, a colour picker and the exact hex field, all writing the same setting. */
function colorRow(ctx: Ctx, label: string, settingPath: string, current: string, placeholder: string): string {
  const disabled = ctx.hasCustomRef;
  const hex = /^[0-9A-Fa-f]{6}$/.test(current) ? current : '';
  const control =
    `<div class="color-controls"><span class="swatches">${swatches(settingPath, disabled)}</span>` +
    `<input type="color" data-color-for="${escapeHtmlAttr(settingPath)}" value="#${hex || '000000'}"${attr('disabled', disabled)}/>` +
    textInput(settingPath, current, disabled, ` placeholder="${escapeHtmlAttr(placeholder)}" maxlength="6" class="hex-input"`) +
    `</div>`;
  return row(ctx, { label, settingPath, control, layoutSetting: true, shape: 'stacked' });
}

function presetSelect(id: string, presets: readonly { id: string; label: string }[], active: string, ctx: Ctx): string {
  const options = [...presets.map((p) => ({ value: p.id, label: ctx.t(p.label) })), { value: 'custom', label: ctx.t('Custom (detailed settings below)') }]
    .map((o) => `<option value="${o.value}"${attr('selected', o.value === active)}>${escapeHtmlText(o.label)}</option>`)
    .join('');
  return `<select id="${id}"${attr('disabled', ctx.hasCustomRef)}>${options}</select>`;
}

/** Build the full webview HTML for the given state. `nonce` scopes the one inline `<script>` under a strict
 * CSP (`default-src 'none'`): nothing is ever loaded from outside. */
export function buildConfigPanelHtml(state: ConfigState, describe: Describe, nonce: string, t: Translate = identity): string {
  const hasCustomRef = state.referenceDocument.trim() !== '';
  const ctx: Ctx = { state, describe, t, hasCustomRef };
  const customRefNotice = hasCustomRef
    ? `<p class="notice">${escapeHtmlText(
        t('A custom template is active (md2nativedocx.referenceDocument): the page layout and typography settings are ignored and greyed; the table of contents and emoji rendering still apply.'),
      )}</p>`
    : '';

  const marginSides = ['Top', 'Right', 'Bottom', 'Left'] as const;
  const layoutGroup = [
    customRefNotice,
    row(ctx, {
      label: t('Page size'),
      settingPath: 'layout.pageSize',
      control: segmented('layout.pageSize', state.pageSize, PAGE_SIZES.map((p) => ({ value: p, label: p })), hasCustomRef),
      layoutSetting: true,
      shape: 'stacked',
    }),
    row(ctx, {
      label: t('Orientation'),
      settingPath: 'layout.orientation',
      control: segmented(
        'layout.orientation',
        state.orientation,
        [
          { value: 'portrait', label: t('Portrait') },
          { value: 'landscape', label: t('Landscape') },
        ],
        hasCustomRef,
      ),
      layoutSetting: true,
      shape: 'stacked',
    }),
    row(ctx, {
      label: t('Margins'),
      settingPath: 'layout.margins',
      control: select(
        'layout.margins',
        state.margins,
        [
          { value: 'normal', label: t('Normal') },
          { value: 'narrow', label: t('Narrow') },
          { value: 'moderate', label: t('Moderate') },
          { value: 'wide', label: t('Wide') },
          { value: 'custom', label: t('Custom') },
        ],
        hasCustomRef,
      ),
      layoutSetting: true,
      shape: 'stacked',
    }),
    row(ctx, {
      label: t('Custom margins (cm)'),
      settingPath: 'layout.marginsCustomTop',
      alsoMarks: marginSides.map((side) => `layout.marginsCustom${side}`),
      control:
        `<div class="margins-grid">` +
        marginSides
          .map((side) => {
            const value = state[`marginsCustom${side}`];
            return `<label class="small">${escapeHtmlText(t(side))}</label>${numberInput(`layout.marginsCustom${side}`, value, 0.1, 15, 0.1, hasCustomRef)}`;
          })
          .join('') +
        `</div>`,
      layoutSetting: true,
      shape: 'stacked',
      extraClass: `custom-margins${state.margins === 'custom' ? '' : ' hidden'}`,
    }),
    toggleRow(ctx, t('Footer with page number'), 'layout.footerPageNumber', state.footerPageNumber, true),
    toggleRow(ctx, t('Tables in their own landscape section'), 'layout.landscapeTables', state.landscapeTables, true),
    toggleRow(ctx, t('Landscape page for diagrams too small to read'), 'layout.landscapeDiagrams', state.landscapeDiagrams, true),
  ].join('\n');

  const typographyGroup = [
    customRefNotice,
    fontRow(ctx, t('Heading font'), 'typography.headingFont', state.headingFont),
    fontRow(ctx, t('Body text font'), 'typography.bodyFont', state.bodyFont),
    row(ctx, {
      label: t('Font size (pt)'),
      settingPath: 'typography.fontSize',
      control: numberInput('typography.fontSize', state.fontSize, 9, 14, 1, hasCustomRef),
      layoutSetting: true,
      shape: 'inline',
      extraClass: 'narrow-control',
    }),
    row(ctx, {
      label: t('Line spacing'),
      settingPath: 'typography.lineSpacing',
      control: select(
        'typography.lineSpacing',
        state.lineSpacing,
        [
          { value: 'default', label: t('(template default)') },
          { value: 'single', label: t('Single') },
          { value: '1.15', label: '1.15' },
          { value: '1.5', label: '1.5' },
          { value: 'double', label: t('Double') },
        ],
        hasCustomRef,
      ),
      layoutSetting: true,
      shape: 'stacked',
    }),
    row(ctx, {
      label: t('Alignment'),
      settingPath: 'typography.justify',
      control: segmented(
        'typography.justify',
        state.justify,
        [
          { value: 'left', label: t('Align left') },
          { value: 'center', label: t('Centred') },
          { value: 'right', label: t('Align right') },
          { value: 'both', label: t('Justified') },
        ],
        hasCustomRef,
      ),
      layoutSetting: true,
      shape: 'stacked',
    }),
    colorRow(ctx, t('Accent colour (headings + links)'), 'typography.accentColor', state.accentColor, t('e.g. {0}').replace('{0}', '2E7D32')),
    colorRow(ctx, t('Table header colour'), 'typography.tableHeaderColor', state.tableHeaderColor, t('e.g. {0}').replace('{0}', '4472C4')),
  ].join('\n');

  const smartArtStyleLabels: Record<(typeof SMARTART_STYLE_NAMES)[number], string> = {
    simple: t('Simple'),
    subtle: t('Subtle'),
    moderate: t('Moderate effect'),
    'intense-accent': t('Intense accent'),
    colorful: t('Colourful'),
    'colorful-moderate': t('Colourful, moderate'),
    intense: t('Intense effect'),
  };
  const diagramsGroup = [
    toggleRow(ctx, t('SmartArt for processes, hierarchies and cycles'), 'smartArt.enabled', state.smartArtEnabled, false),
    row(ctx, {
      label: t('SmartArt look'),
      settingPath: 'smartArt.style',
      control: select(
        'smartArt.style',
        state.smartArtStyle,
        SMARTART_STYLE_NAMES.map((s) => ({ value: s, label: smartArtStyleLabels[s] })),
        !state.smartArtEnabled,
      ),
      layoutSetting: false,
      shape: 'stacked',
      extraClass: state.smartArtEnabled ? undefined : 'dimmed',
    }),
    toggleRow(ctx, t('Native Word charts'), 'nativeCharts.enabled', state.nativeChartsEnabled, false),
    toggleRow(ctx, t('PowerPoint: diagrams only, with their Mermaid source'), 'pptx.showSource', state.pptxShowSource, false),
    toggleRow(ctx, t("Keep each diagram's text in the .docx"), 'diagramSource.enabled', state.diagramSourceEnabled, false),
  ].join('\n');

  const structureGroup = [
    toggleRow(ctx, t('Automatic table of contents'), 'toc.enabled', state.tocEnabled, false),
    row(ctx, {
      label: t('Table of contents depth'),
      settingPath: 'toc.depth',
      control: segmented('toc.depth', String(state.tocDepth), ['2', '3', '4'].map((d) => ({ value: d, label: d })), false, true),
      layoutSetting: false,
      shape: 'stacked',
      extraClass: state.tocEnabled ? undefined : 'dimmed',
    }),
  ].join('\n');

  const emojiGroup = toggleRow(ctx, t('Colour emoji and badges'), 'emoji.forceColorFont', state.emojiForceColorFont, false);

  const outputGroup = [
    row(ctx, {
      label: t('Output folder'),
      settingPath: 'outputDirectory',
      control: textInput('outputDirectory', state.outputDirectory, false, ` placeholder="${escapeHtmlAttr(t('(next to the source file)'))}"`),
      layoutSetting: false,
      shape: 'stacked',
    }),
    toggleRow(ctx, t('Date and time in the file name'), 'timestampExports', state.timestampExports, false),
    row(ctx, {
      label: t('Custom Word template (.docx)'),
      settingPath: 'referenceDocument',
      control:
        `<div class="reference-doc-controls">` +
        textInput('referenceDocument', state.referenceDocument, false, ` placeholder="${escapeHtmlAttr(t('(none)'))}"`) +
        `<button type="button" class="secondary" id="browse-reference-doc">${escapeHtmlText(t('Browse…'))}</button></div>`,
      layoutSetting: false,
      shape: 'stacked',
    }),
    hasCustomRef
      ? ''
      : `<p class="advanced-note">${escapeHtmlText(t("Set a custom Word template (your company's, for instance) to use it instead of the page layout and typography settings."))}</p>`,
  ].join('\n');

  const advancedGroup = [
    toggleRow(ctx, t('Word compatibility check'), 'wordCompatibilityCheck.enabled', state.wordCompatibilityCheckEnabled, false),
    toggleRow(ctx, t('Markdown from someone else: read no image, file or link'), 'sandbox.enabled', state.sandboxEnabled, false),
    row(ctx, {
      label: t('Document language'),
      settingPath: 'document.language',
      control: textInput(
        'document.language',
        state.documentLanguage,
        false,
        ` placeholder="${escapeHtmlAttr(t("(VS Code's language)"))}" maxlength="35" spellcheck="false"`,
      ),
      layoutSetting: false,
      shape: 'stacked',
    }),
  ].join('\n');

  const scopeSelector =
    `<div class="scope-row"><div class="scope-head"><span class="scope-label">${escapeHtmlText(t('Applies to'))}</span>` +
    `<span id="saved" class="saved" aria-live="polite">✓ ${escapeHtmlText(t('Saved'))}</span></div><div class="segmented scope" role="radiogroup">` +
    (['user', 'workspace'] as const)
      .map(
        (s) =>
          `<label class="seg"><input type="radio" name="scope" value="${s}"${attr('checked', state.scope === s)}/>` +
          `<span>${escapeHtmlText(t(s === 'user' ? 'User' : 'Workspace'))}</span></label>`,
      )
      .join('') +
    `</div></div>`;

  const quickSettings =
    `<div class="card quick"><div class="card-title">${escapeHtmlText(t('Quick settings'))}</div>` +
    buildPreview(t) +
    `<div class="quick-row"><label>${escapeHtmlText(t('Font set'))}</label>${presetSelect(
      'font-preset',
      FONT_PRESETS,
      FONT_PRESETS.find((p) => p.heading === state.headingFont && p.body === state.bodyFont)?.id ?? 'custom',
      ctx,
    )}</div>` +
    `<div class="quick-row"><label>${escapeHtmlText(t('Page layout'))}</label>${presetSelect(
      'page-preset',
      PAGE_PRESETS,
      PAGE_PRESETS.find((p) => p.pageSize === state.pageSize && p.orientation === state.orientation && p.margins === state.margins)?.id ?? 'custom',
      ctx,
    )}</div>` +
    `<div class="quick-row"><label>${escapeHtmlText(t('Accent colour'))}</label><span class="swatches">${swatches('typography.accentColor', hasCustomRef)}</span></div>` +
    `</div>`;

  return `<!doctype html>
<html>
<head>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}';">
<meta charset="UTF-8">
<style>
  body { font-family: var(--vscode-font-family); font-size: var(--vscode-font-size, 13px); color: var(--vscode-foreground); margin: 0; padding: 0 14px 16px; }
  input, select, button { font: inherit; color: inherit; }
  :focus-visible { outline: 1px solid var(--vscode-focusBorder); outline-offset: -1px; }
  select, input[type=text], input[type=number], input[type=search] {
    box-sizing: border-box; width: 100%; min-height: 26px; padding: 3px 6px; border-radius: 4px;
    background: var(--vscode-input-background); color: var(--vscode-input-foreground); border: 1px solid var(--vscode-input-border, transparent);
  }
  select { background: var(--vscode-dropdown-background, var(--vscode-input-background)); border-color: var(--vscode-dropdown-border, var(--vscode-input-border, transparent)); }
  input::placeholder { color: var(--vscode-input-placeholderForeground, var(--vscode-descriptionForeground)); }
  .hidden { display: none !important; }

  .toolbar { position: sticky; top: 0; z-index: 2; display: flex; flex-direction: column; gap: 8px; padding: 10px 0;
    background: var(--vscode-sideBar-background, var(--vscode-editor-background)); border-bottom: 1px solid var(--vscode-panel-border); }
  .search { position: relative; }
  .search input { padding-left: 26px; }
  .search-icon { position: absolute; left: 8px; top: 50%; width: 13px; height: 13px; transform: translateY(-50%); opacity: 0.7; pointer-events: none; }
  .scope-row { display: flex; flex-direction: column; gap: 4px; font-size: 12px; }
  .scope-head { display: flex; justify-content: space-between; }
  .scope-label { color: var(--vscode-descriptionForeground); }
  .saved { margin-left: auto; color: var(--vscode-charts-green, var(--vscode-foreground)); opacity: 0; transition: opacity 0.3s; white-space: nowrap; }
  .saved.show { opacity: 1; }

  .card { margin: 12px 0; padding: 10px 12px; border-radius: 6px; background: var(--vscode-editorWidget-background, transparent);
    border: 1px solid var(--vscode-widget-border, var(--vscode-panel-border)); }
  .card-title, .group .title { font-size: 11px; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; }
  .card-title { margin-bottom: 8px; opacity: 0.85; }
  .quick-row { display: flex; flex-direction: column; gap: 4px; margin-top: 8px; }
  .quick-row label { color: var(--vscode-descriptionForeground); font-size: 12px; }

  .preview { display: flex; gap: 12px; align-items: center; }
  .thumb-wrap { flex: none; width: 70px; display: flex; flex-direction: column; align-items: center; gap: 4px; }
  .thumb { box-sizing: border-box; background: #fff; border-radius: 2px; box-shadow: 0 1px 3px rgba(0,0,0,0.45); transition: width 0.2s, height 0.2s, padding 0.2s; }
  .thumb-text { width: 100%; height: 100%; background: repeating-linear-gradient(#c9c9c9 0 1px, transparent 1px 4px); }
  .caption { font-size: 10px; color: var(--vscode-descriptionForeground); white-space: nowrap; }
  .sample { flex: 1; min-width: 0; background: #fff; color: #1f1f1f; border-radius: 4px; padding: 8px 10px; overflow: hidden; }
  .sample .s-title { font-size: 15px; margin-bottom: 4px; color: #0f4761; }
  .sample .s-body { display: -webkit-box; -webkit-line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden; }
  .sample .s-table { margin-top: 6px; height: 8px; border: 1px solid #bfbfbf; border-radius: 1px; }

  details.group { border-top: 1px solid var(--vscode-panel-border); }
  details.group:first-of-type { border-top: none; }
  summary { display: flex; align-items: center; gap: 6px; padding: 9px 0; cursor: pointer; list-style: none; user-select: none; }
  summary::-webkit-details-marker { display: none; }
  .chev { width: 14px; height: 14px; flex: none; opacity: 0.8; transition: transform 0.15s; }
  details[open] > summary .chev { transform: rotate(90deg); }
  .group .title { flex: 1; }
  .badge { border-radius: 9px; padding: 0 6px; font-size: 10px; line-height: 16px; background: var(--vscode-badge-background); color: var(--vscode-badge-foreground); }
  .link-btn { background: none; border: none; padding: 2px 4px; border-radius: 3px; cursor: pointer; font-size: 11px; color: var(--vscode-textLink-foreground); }
  .link-btn:hover { text-decoration: underline; }
  .reset-btn { visibility: hidden; }
  .reset-btn.active, summary:hover .reset-btn, summary:focus-within .reset-btn { visibility: visible; }
  .group-body { padding: 0 0 8px; }

  .row { position: relative; display: flex; gap: 6px; margin: 0 -6px; padding: 7px 6px 7px 10px; border-radius: 4px; }
  .row:hover { background: var(--vscode-list-hoverBackground); }
  .row.stacked { flex-direction: column; }
  .row.inline { align-items: center; justify-content: space-between; gap: 12px; }
  .row.modified::before { content: ''; position: absolute; left: 2px; top: 9px; bottom: 9px; width: 2px; border-radius: 1px;
    background: var(--vscode-settings-modifiedItemIndicator, var(--vscode-focusBorder)); }
  .row-text { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .row-text > label { font-weight: 500; }
  .hint { font-size: 11.5px; line-height: 1.35; color: var(--vscode-descriptionForeground);
    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .row.greyed { opacity: 0.45; pointer-events: none; }
  .row.dimmed { opacity: 0.6; }
  .narrow-control input[type=number] { width: 64px; flex: none; }
  .notice { margin: 2px 0 6px; padding: 6px 8px; font-size: 12px; border-left: 3px solid var(--vscode-inputValidation-infoBorder, var(--vscode-focusBorder));
    background: var(--vscode-inputValidation-infoBackground, transparent); }
  .advanced-note { margin: 4px 0; font-size: 12px; color: var(--vscode-descriptionForeground); }

  .segmented { display: flex; border: 1px solid var(--vscode-input-border, var(--vscode-panel-border)); border-radius: 4px; overflow: hidden; background: var(--vscode-input-background); }
  .seg { position: relative; flex: 1; min-width: 0; cursor: pointer; text-align: center; }
  .seg + .seg { border-left: 1px solid var(--vscode-input-border, var(--vscode-panel-border)); }
  .seg input { position: absolute; inset: 0; margin: 0; opacity: 0; cursor: pointer; }
  .seg span { display: block; padding: 3px 8px; font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .seg:hover span { background: var(--vscode-list-hoverBackground); }
  .seg input:checked + span { background: var(--vscode-button-background); color: var(--vscode-button-foreground); }
  .seg input:focus-visible + span { outline: 1px solid var(--vscode-focusBorder); outline-offset: -2px; }
  .seg input:disabled { cursor: default; }

  .switch { position: relative; flex: none; width: 32px; height: 18px; }
  .switch input { position: absolute; inset: 0; z-index: 1; margin: 0; opacity: 0; cursor: pointer; }
  .slider { position: absolute; inset: 0; border-radius: 9px; transition: background 0.15s;
    background: var(--vscode-input-background); border: 1px solid var(--vscode-input-border, var(--vscode-panel-border)); }
  .slider::after { content: ''; position: absolute; top: 2px; left: 2px; width: 12px; height: 12px; border-radius: 50%;
    background: var(--vscode-foreground); opacity: 0.75; transition: transform 0.15s; }
  .switch input:checked + .slider { background: var(--vscode-button-background); border-color: var(--vscode-button-background); }
  .switch input:checked + .slider::after { transform: translateX(14px); background: var(--vscode-button-foreground); opacity: 1; }
  .switch input:focus-visible + .slider { outline: 1px solid var(--vscode-focusBorder); outline-offset: 1px; }

  .font-controls, .reference-doc-controls { display: flex; flex-direction: column; gap: 4px; }
  .reference-doc-controls { flex-direction: row; }
  .color-controls { display: flex; align-items: center; gap: 6px; }
  .color-controls .hex-input { width: 90px; flex: none; }
  .color-controls input[type=color] { width: 26px; height: 22px; padding: 0; border: none; background: none; cursor: pointer; flex: none; }
  .swatches { display: inline-flex; gap: 4px; }
  .swatch { width: 18px; height: 18px; padding: 0; border-radius: 4px; cursor: pointer; border: 1px solid rgba(0,0,0,0.25); }
  .swatch:hover { transform: scale(1.12); }
  .swatch.current { outline: 2px solid var(--vscode-focusBorder); outline-offset: 1px; }
  .margins-grid { display: grid; grid-template-columns: auto 1fr auto 1fr; gap: 4px 8px; align-items: center; }
  .margins-grid label.small { font-size: 11px; color: var(--vscode-descriptionForeground); }
  button.secondary { flex: none; border: none; border-radius: 4px; padding: 4px 10px; cursor: pointer;
    background: var(--vscode-button-secondaryBackground); color: var(--vscode-button-secondaryForeground); }
  button.secondary:hover { background: var(--vscode-button-secondaryHoverBackground, var(--vscode-button-secondaryBackground)); }

  .searching .quick { display: none; }
  .row.filtered, details.group.filtered { display: none; }
  .empty { padding: 20px 0; text-align: center; color: var(--vscode-descriptionForeground); }
  .footer { display: flex; justify-content: flex-end; padding-top: 10px; border-top: 1px solid var(--vscode-panel-border); }
</style>
</head>
<body>
  <div class="toolbar">
    <div class="search">${SEARCH_ICON}<input type="search" id="search" placeholder="${escapeHtmlAttr(t('Search settings'))}" aria-label="${escapeHtmlAttr(t('Search settings'))}"/></div>
    ${scopeSelector}
  </div>

  ${quickSettings}

  ${section(ctx, 'diagrams', t('Diagrams'), diagramsGroup)}
  ${section(ctx, 'layout', t('Page layout'), layoutGroup)}
  ${section(ctx, 'typography', t('Typography'), typographyGroup)}
  ${section(ctx, 'structure', t('Document structure'), structureGroup)}
  ${section(ctx, 'emoji', t('Emoji & badges'), emojiGroup)}
  ${section(ctx, 'output', t('Output'), outputGroup)}
  ${section(ctx, 'advanced', t('Advanced'), advancedGroup)}

  <p id="no-match" class="empty hidden">${escapeHtmlText(t('No setting matches this search.'))}</p>
  <div class="footer"><button type="button" class="link-btn" id="reset-all">${escapeHtmlText(t('Reset all'))}</button></div>

<script nonce="${nonce}">
(function () {
  const vscode = acquireVsCodeApi();
  const FONT_PRESETS = ${JSON.stringify(FONT_PRESETS)};
  const PAGE_PRESETS = ${JSON.stringify(PAGE_PRESETS)};
  const ALL_KEYS = ${JSON.stringify(ALL_SETTING_KEYS)};
  const CUSTOM = '${FONT_CUSTOM_SENTINEL}';

  // What the user was doing survives the re-render each setting change triggers.
  const ui = Object.assign({ open: [], scroll: 0, query: '', focus: null, savedAt: 0 }, vscode.getState() || {});
  function save() { vscode.setState(ui); }

  function scope() {
    const checked = document.querySelector('input[name="scope"]:checked');
    return checked ? checked.value : 'user';
  }
  function flashSaved() {
    const el = document.getElementById('saved');
    el.classList.add('show');
    clearTimeout(flashSaved.timer);
    flashSaved.timer = setTimeout(function () { el.classList.remove('show'); }, 1600);
  }
  function post(message, focusKey) {
    message.scope = scope();
    ui.focus = focusKey || null;
    ui.savedAt = Date.now();
    save();
    vscode.postMessage(message);
    flashSaved();
  }

  function controls(key) { return document.querySelectorAll('[data-key="' + key + '"]'); }
  function read(el) {
    if (el.type === 'checkbox') return el.checked;
    if (el.type === 'number' || el.hasAttribute('data-num')) return Number(el.value);
    return el.value;
  }
  function val(key) {
    const els = Array.from(controls(key));
    const el = els.length && els[0].type === 'radio' ? els.find(function (e) { return e.checked; }) : els[0];
    return el ? read(el) : undefined;
  }
  function setVal(key, value) {
    controls(key).forEach(function (el) {
      if (el.type === 'checkbox') el.checked = Boolean(value);
      else if (el.type === 'radio') el.checked = el.value === String(value);
      else el.value = value;
    });
  }
  function showCustomMargins(margins) {
    document.querySelector('.custom-margins').classList.toggle('hidden', margins !== 'custom');
  }

  document.querySelectorAll('[data-key]').forEach(function (el) {
    el.addEventListener('change', function () {
      if (el.type === 'radio' && !el.checked) return;
      const key = el.getAttribute('data-key');
      const value = read(el);
      post({ type: 'update', key: key, value: value }, key);
      if (key === 'layout.margins') showCustomMargins(value);
      const picker = document.querySelector('[data-color-for="' + key + '"]');
      if (picker && /^[0-9A-Fa-f]{6}$/.test(value)) picker.value = '#' + value;
      updatePreview();
    });
  });

  // Font dropdown: a curated font, or "Custom…", which reveals the text field holding the setting.
  document.querySelectorAll('[data-choice-target]').forEach(function (sel) {
    sel.addEventListener('change', function () {
      const key = sel.getAttribute('data-choice-target');
      const manual = document.querySelector('.manual-font[data-key="' + key + '"]');
      if (sel.value === CUSTOM) { manual.classList.remove('hidden'); manual.focus(); return; }
      manual.classList.add('hidden');
      manual.value = sel.value;
      post({ type: 'update', key: key, value: sel.value }, null);
      updatePreview();
    });
  });

  function setColor(key, hex) {
    setVal(key, hex);
    const picker = document.querySelector('[data-color-for="' + key + '"]');
    if (picker) picker.value = '#' + hex;
    post({ type: 'update', key: key, value: hex }, null);
    updatePreview();
  }
  document.querySelectorAll('[data-swatch-for]').forEach(function (btn) {
    btn.addEventListener('click', function () { setColor(btn.getAttribute('data-swatch-for'), btn.getAttribute('data-swatch-value')); });
  });
  // The picker sends one update when the user settles on a colour, not one per pixel dragged.
  document.querySelectorAll('[data-color-for]').forEach(function (picker) {
    const key = picker.getAttribute('data-color-for');
    picker.addEventListener('input', function () { setVal(key, picker.value.slice(1).toUpperCase()); updatePreview(); });
    picker.addEventListener('change', function () { setColor(key, picker.value.slice(1).toUpperCase()); });
  });

  document.getElementById('font-preset').addEventListener('change', function (e) {
    const preset = FONT_PRESETS.find(function (p) { return p.id === e.target.value; });
    if (!preset) return;
    post({ type: 'updateMany', updates: [
      { key: 'typography.headingFont', value: preset.heading },
      { key: 'typography.bodyFont', value: preset.body },
    ] }, null);
    setVal('typography.headingFont', preset.heading);
    setVal('typography.bodyFont', preset.body);
    updatePreview();
  });
  document.getElementById('page-preset').addEventListener('change', function (e) {
    const preset = PAGE_PRESETS.find(function (p) { return p.id === e.target.value; });
    if (!preset) return;
    post({ type: 'updateMany', updates: [
      { key: 'layout.pageSize', value: preset.pageSize },
      { key: 'layout.orientation', value: preset.orientation },
      { key: 'layout.margins', value: preset.margins },
    ] }, null);
    setVal('layout.pageSize', preset.pageSize);
    setVal('layout.orientation', preset.orientation);
    setVal('layout.margins', preset.margins);
    showCustomMargins(preset.margins);
    updatePreview();
  });

  // Reset: the extension clears the keys and the page re-renders from the settings.
  document.querySelectorAll('.reset-btn').forEach(function (btn) {
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      post({ type: 'reset', keys: btn.getAttribute('data-reset-keys').split(',') }, null);
    });
  });
  document.getElementById('reset-all').addEventListener('click', function () { post({ type: 'reset', keys: ALL_KEYS }, null); });
  document.getElementById('browse-reference-doc').addEventListener('click', function () {
    vscode.postMessage({ type: 'browseReferenceDocument', scope: scope() });
  });
  document.querySelectorAll('input[name="scope"]').forEach(function (el) {
    el.addEventListener('change', function () { vscode.postMessage({ type: 'scope', scope: scope() }); });
  });

  // Sections: reopen the ones that were open, remember each toggle (but not those a search opens).
  const groups = Array.from(document.querySelectorAll('details.group'));
  groups.forEach(function (d) {
    d.open = ui.open.indexOf(d.dataset.group) !== -1;
    d.addEventListener('toggle', function () {
      if (document.body.classList.contains('searching')) return;
      ui.open = groups.filter(function (g) { return g.open; }).map(function (g) { return g.dataset.group; });
      save();
    });
  });

  // Search: keep the rows whose label or description holds the text, open their sections.
  function searchKey(text) { return text.normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').toLowerCase(); }
  const search = document.getElementById('search');
  function applySearch() {
    const q = searchKey(search.value.trim());
    document.body.classList.toggle('searching', q !== '');
    let any = false;
    groups.forEach(function (d) {
      let hits = 0;
      d.querySelectorAll('.row').forEach(function (r) {
        const match = q === '' || (r.getAttribute('data-search') || '').indexOf(q) !== -1;
        r.classList.toggle('filtered', !match);
        if (match) hits++;
      });
      d.classList.toggle('filtered', q !== '' && hits === 0);
      d.open = q !== '' ? hits > 0 : ui.open.indexOf(d.dataset.group) !== -1;
      if (hits > 0) any = true;
    });
    document.getElementById('no-match').classList.toggle('hidden', q === '' || any);
  }
  search.value = ui.query;
  search.addEventListener('input', function () { ui.query = search.value; save(); applySearch(); });
  if (ui.query) applySearch();

  window.scrollTo(0, ui.scroll);
  window.addEventListener('scroll', function () { ui.scroll = window.scrollY; save(); }, { passive: true });
  if (ui.focus) {
    const target = document.querySelector('[data-key="' + ui.focus + '"]:checked') || document.querySelector('[data-key="' + ui.focus + '"]');
    if (target) target.focus({ preventScroll: true });
    ui.focus = null;
    save();
  }
  if (Date.now() - ui.savedAt < 1500) flashSaved();

  function updatePreview() {
    const sizes = { A3: [297, 420], A4: [210, 297], Letter: [216, 279], Legal: [216, 356] };
    let dims = sizes[val('layout.pageSize')] || sizes.A4;
    const landscape = val('layout.orientation') === 'landscape';
    if (landscape) dims = [dims[1], dims[0]];
    const scale = 64 / Math.max(dims[0], dims[1]);
    const marginsCm = { normal: 2.54, narrow: 1.27, moderate: 1.91, wide: 5.08 };
    const preset = val('layout.margins');
    const m = preset === 'custom' ? Number(val('layout.marginsCustomTop')) || 2.54 : (marginsCm[preset] || 2.54);
    const thumb = document.getElementById('thumb');
    thumb.style.width = Math.round(dims[0] * scale) + 'px';
    thumb.style.height = Math.round(dims[1] * scale) + 'px';
    thumb.style.padding = Math.max(2, m * 10 * scale).toFixed(1) + 'px';
    const orientation = document.querySelector('[data-key="layout.orientation"]:checked');
    document.getElementById('thumb-caption').textContent =
      (val('layout.pageSize') || 'A4') + ' · ' + (orientation ? orientation.nextElementSibling.textContent : '');

    const title = document.querySelector('#sample .s-title');
    const body = document.querySelector('#sample .s-body');
    const accent = val('typography.accentColor');
    title.style.fontFamily = val('typography.headingFont') || 'inherit';
    title.style.color = /^[0-9A-Fa-f]{6}$/.test(accent || '') ? '#' + accent : '';
    body.style.fontFamily = val('typography.bodyFont') || 'inherit';
    body.style.fontSize = (Number(val('typography.fontSize')) || 11) + 'pt';
    const spacings = { default: 1.08, single: 1, '1.15': 1.15, '1.5': 1.5, double: 2 };
    body.style.lineHeight = String(spacings[val('typography.lineSpacing')] || 1.08);
    const justify = val('typography.justify');
    body.style.textAlign = justify === 'both' ? 'justify' : (justify === 'right' || justify === 'center' ? justify : 'left');
    const header = val('typography.tableHeaderColor');
    document.querySelector('#sample .s-table').style.background = /^[0-9A-Fa-f]{6}$/.test(header || '') ? '#' + header : '';
    document.querySelectorAll('.swatch').forEach(function (s) {
      s.classList.toggle('current', String(val(s.getAttribute('data-swatch-for')) || '').toUpperCase() === s.getAttribute('data-swatch-value'));
    });
  }
  updatePreview();
})();
</script>
</body>
</html>`;
}

/** The page thumbnail (size, orientation, margins) and a sample in the chosen fonts and colours. */
function buildPreview(t: Translate): string {
  return (
    `<div class="preview"><div class="thumb-wrap"><div id="thumb" class="thumb"><div class="thumb-text"></div></div>` +
    `<div id="thumb-caption" class="caption"></div></div>` +
    `<div id="sample" class="sample"><div class="s-title">${escapeHtmlText(t('Document title'))}</div>` +
    `<div class="s-body">${escapeHtmlText(t('A simplified preview of the chosen page layout and typography. The final result in Word may differ slightly.'))}</div>` +
    `<div class="s-table"></div></div></div>`
  );
}
