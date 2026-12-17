/**
 * Build a `reference.docx` patched for the page/typography settings a user
 * picked (`docs/specs/export_customization_SPEC.md` §1.1-1.8/1.14, §2.1 —
 * "Lot 1"), starting from the bundled static template
 * (`packages/cli/assets/reference.docx`) or a custom one the caller already
 * resolved.
 *
 * Same `unzip`/`zip` shell-out pattern `postprocess.mjs` already uses for
 * the final `.docx` (rule `AGENTS.md` "nouvelle dépendance → escalade" —
 * this needs none): extract only the entries a given option set actually
 * touches, patch them with scoped string/regex edits (not a full XML
 * parser — same rationale as `postprocess.mjs`: the input is a known,
 * machine-authored template, not arbitrary XML), rezip in place.
 *
 * Confirmed empirically (not assumed) that this is worth doing at all:
 * Pandoc's `--reference-doc` carries the reference document's own
 * `<w:sectPr>` (page size/margins) into the generated `.docx` verbatim —
 * tested with a distinctive custom `w:pgSz`/`w:pgMar` round-tripped through
 * a real `pandoc` invocation. `styles.xml`'s `w:docDefaults` is likewise
 * confirmed to reach ordinary body paragraphs: Pandoc emits `BodyText`/
 * `FirstParagraph` for regular paragraphs, and neither style (nor `Normal`
 * itself, its ultimate base) overrides `w:line`/`w:jc`, so both cascade
 * down from `w:docDefaults` unless a run/paragraph in the Markdown source
 * overrides them explicitly.
 *
 * Two of the 10 Lot 1 catalog entries are *not* a simple patch here and are
 * deliberately out of scope for this module (tracked separately in
 * TODO.md): 1.10 (TOC — a Pandoc flag + `settings.xml` patch) and 1.11
 * (table style presets — underspecified in the spec, no concrete preset
 * names to switch between yet). 1.9 (dedicated landscape section for
 * tables, "Lot 5") is mostly a new Lua filter concern (spec §2.3,
 * `md2nativedocx.lua`) but this module still has one narrow stake in it:
 * {@link buildReferenceDoc}'s `landscapeTables` option forces an explicit
 * `sectPr` even with no other page option set, so the Lua filter's "return
 * to portrait" paragraphs have a concrete page size/margins to agree with
 * (see its own doc comment for why). 1.13 (footer page numbers) needed a
 * brand-new `word/footer*.xml` part + relationship + content-type override,
 * closer in shape to `postprocess.mjs`'s `injectSmartArtParts` — implemented
 * here anyway (`patchRelsForPart`/`patchContentTypesForPart` below; the
 * header, the first-page parts and the texts of ADR 0021 came later, by the
 * same route, from `headerFooter.mjs`) since {@link buildReferenceDoc} was
 * already the right place to assemble it.
 */

import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { headerFooterParts, headerFooterPlan } from './headerFooter.mjs';
import { AdmZip, readZipEntry, setZipEntry } from './zipUtils.mjs';

/** Page dimensions in twips (1/20 pt), portrait orientation (w < h). Standard
 * OOXML values used verbatim by Word/LibreOffice — not an assumption, unlike
 * the margin presets below. */
export const PAGE_SIZES_TWIPS = {
  A3: { w: 16838, h: 23811 },
  A4: { w: 11906, h: 16838 },
  Letter: { w: 12240, h: 15840 },
  Legal: { w: 12240, h: 20160 },
};

/**
 * Word margin presets in twips — Word's own actual built-in values (1 inch
 * = 1440 twips exactly), **not** the 2.5cm/1417-twip approximation the spec's
 * catalog (§1.3) originally stated for a metric locale. That approximation
 * was flagged from the start as an unverified assumption; **disconfirmed by
 * a real Word test (2026-09-06)**: with the old 1417/1077 values, Word's own
 * Page Setup dialog showed the margins as "Personnalisées" (Custom), not
 * "Modérées" (Moderate) — proof the values didn't match any of Word's named
 * presets. Twips are locale-independent (Word always stores/recognizes the
 * same internal values regardless of whether its UI displays cm or inches),
 * so the fix is the same set of numbers everywhere, not a locale-specific
 * one: Normal/Wide use whole inches (1"=1440), Moderate's left/right use
 * 0.75in=1080, matching Word's real built-in "Normal"/"Moderate"/"Wide"
 * margin presets (verified against Word's own Page Setup dialog). `narrow`
 * (0.5in=720) already matched and needed no change.
 */
export const MARGIN_PRESETS_TWIPS = {
  normal: { top: 1440, right: 1440, bottom: 1440, left: 1440 },
  narrow: { top: 720, right: 720, bottom: 720, left: 720 },
  moderate: { top: 1440, right: 1080, bottom: 1440, left: 1080 },
  wide: { top: 1440, right: 2880, bottom: 1440, left: 2880 },
};

/** `w:spacing/@w:line` (in 240ths of a line) for each named preset. `'default'`
 * (or an absent/unrecognized token) means "leave the template's own 1.08 —
 * Word's actual current default, not one of these four presets — alone",
 * handled by {@link resolveLineSpacing} returning `null` rather than an
 * entry here. */
export const LINE_SPACING_TOKENS = {
  single: { line: 240, rule: 'auto' },
  '1.15': { line: 276, rule: 'auto' },
  '1.5': { line: 360, rule: 'auto' },
  double: { line: 480, rule: 'auto' },
};

const XML_ATTR_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };

/** Escape a string for use inside an XML attribute value (rule #2,
 * AGENTS.md) — `headingFont`/`bodyFont` are free-text VS Code settings, not
 * validated against a fixed list, so they reach `a:latin/@typeface`
 * user-controlled. */
function escapeXmlAttr(value) {
  return String(value).replace(/[&<>"']/g, (ch) => XML_ATTR_ESCAPES[ch]);
}

/** Validate a color as 6 hex digits, uppercased; `null` if invalid. Mirrors
 * `ooxml-translator.ts`'s `hexColor` — same reasoning: escaping alone would
 * still let a non-hex value through into `a:srgbClr/@val`. */
function validHexColor(value) {
  return /^[0-9A-Fa-f]{6}$/.test(value) ? value.toUpperCase() : null;
}

/** Resolve a page size + orientation into portrait/landscape twip
 * dimensions. Unrecognized `pageSize` falls back to A4 (spec §1.1 default). */
export function resolvePageSize(pageSize, orientation) {
  const base = PAGE_SIZES_TWIPS[pageSize] ?? PAGE_SIZES_TWIPS.A4;
  return orientation === 'landscape'
    ? { w: base.h, h: base.w, orientation: 'landscape' }
    : { w: base.w, h: base.h, orientation: 'portrait' };
}

const DEFAULT_PAGE_SIZE = resolvePageSize('A4', 'portrait');

/** Resolve a margin preset name, or `custom` + `customCm` ({top,right,bottom,left}
 * in centimeters). An invalid/incomplete custom value falls back to the
 * `normal` preset rather than writing a malformed or absurd page margin. */
export function resolveMargins(margins, customCm) {
  if (margins === 'custom' && customCm) {
    const toTwip = (cm) => Math.round((Number(cm) * 1440) / 2.54);
    const resolved = {
      top: toTwip(customCm.top),
      right: toTwip(customCm.right),
      bottom: toTwip(customCm.bottom),
      left: toTwip(customCm.left),
    };
    const sane = Object.values(resolved).every((v) => Number.isFinite(v) && v > 0 && v < 50000);
    if (sane) return resolved;
  }
  return MARGIN_PRESETS_TWIPS[margins] ?? MARGIN_PRESETS_TWIPS.normal;
}

/** Resolve a line-spacing token to `{line, rule}`, or `null` for `'default'`
 * (leave the template's current value untouched) or an unrecognized token. */
export function resolveLineSpacing(token) {
  if (!token || token === 'default') return null;
  return LINE_SPACING_TOKENS[token] ?? null;
}

/** Font size in points -> `w:sz`/`w:szCs` half-points, clamped to a sane
 * 6-72pt range (spec §1.6 only exposes 9-14, but this is a defensive floor/
 * ceiling, not the UI-facing limit). `undefined` for a non-finite/non-positive
 * input. */
function resolveFontSizeHalfPt(pt) {
  const n = Number(pt);
  if (!Number.isFinite(n) || n <= 0) return undefined;
  return Math.min(Math.max(Math.round(n * 2), 12), 144);
}

/**
 * Patch `word/theme/theme1.xml`: heading/body font typefaces and the accent1
 * color. Each field is independently optional — an absent one leaves that
 * part of the theme untouched.
 */
export function patchTheme(themeXml, { headingFont, bodyFont, accentColor } = {}) {
  let out = themeXml;
  if (headingFont) {
    out = out.replace(
      /(<a:majorFont><a:latin typeface=")[^"]*("\s*\/>)/,
      `$1${escapeXmlAttr(headingFont)}$2`,
    );
  }
  if (bodyFont) {
    out = out.replace(
      /(<a:minorFont><a:latin typeface=")[^"]*("\s*\/>)/,
      `$1${escapeXmlAttr(bodyFont)}$2`,
    );
  }
  if (accentColor) {
    const safe = validHexColor(accentColor);
    if (safe) {
      out = out.replace(
        /(<a:accent1><a:srgbClr val=")[0-9A-Fa-f]{6}("\s*\/><\/a:accent1>)/,
        `$1${safe}$2`,
      );
    }
  }
  return out;
}

/** `w:jc`'s (`ST_Jc`) own valid values that this project's `justify` setting
 * maps onto 1:1 — `'left'` (the setting's default) intentionally has no
 * entry here since it means "don't write a `w:jc` at all, Word's own
 * default is already left-aligned", same as before `right`/`center` existed. */
const JUSTIFY_VALUES = new Set(['both', 'right', 'center']);

/**
 * Patch `word/styles.xml`'s `<w:docDefaults>` block (base font size, line
 * spacing, default justification) and, independently, the literal `w:val`
 * color fallback on every style that references the theme's `accent1`
 * (`w:themeColor="accent1"`) plus the `Table` style's header-row shading.
 *
 * The `docDefaults` part is scoped to that one block (extracted, transformed,
 * spliced back) so a `w:sz`/`w:spacing` elsewhere in the stylesheet (e.g. a
 * heading style's own override) is never touched. The accent/table-header
 * parts operate on the whole document since the styles they touch
 * (`Heading1`-`Heading9`, `Hyperlink`, `Table`) live outside `docDefaults`.
 */
export function patchStyles(stylesXml, { fontSizeHalfPt, lineSpacing, justify, accentColor, tableHeaderColor } = {}) {
  let out = stylesXml;

  const match = out.match(/<w:docDefaults>[\s\S]*?<\/w:docDefaults>/);
  if (match) {
    let block = match[0];

    if (fontSizeHalfPt !== undefined) {
      block = block
        .replace(/<w:sz w:val="\d+"\s*\/>/, `<w:sz w:val="${fontSizeHalfPt}" />`)
        .replace(/<w:szCs w:val="\d+"\s*\/>/, `<w:szCs w:val="${fontSizeHalfPt}" />`);
    }

    if (lineSpacing) {
      block = block.replace(
        /<w:spacing w:after="(\d+)" w:line="\d+" w:lineRule="auto"\s*\/>/,
        `<w:spacing w:after="$1" w:line="${lineSpacing.line}" w:lineRule="${lineSpacing.rule}" />`,
      );
    }

    if (JUSTIFY_VALUES.has(justify)) {
      block = block.replace(/(<w:pPrDefault>\s*<w:pPr>)/, `$1<w:jc w:val="${justify}" />`);
    }

    out = out.replace(match[0], block);
  }

  if (accentColor) {
    out = patchAccentColorFallbacks(out, accentColor);
  }
  if (tableHeaderColor) {
    out = patchTableHeaderColor(out, tableHeaderColor);
  }

  return out;
}

/**
 * `Heading1`-`Heading9`/`Hyperlink`/`Title`/`TOCHeading` each carry a
 * `<w:color w:themeColor="accent1" w:val="4472C4" .../>` — `w:val` is a
 * cached literal fallback for a renderer that doesn't resolve theme colors
 * live. Real Word resolves `w:themeColor` dynamically (so patching just
 * `theme1.xml`'s `a:accent1`, which {@link patchTheme} already does, is in
 * principle enough there), but **LibreOffice does not**: rendering a
 * document with a patched theme but an unpatched literal fallback, the
 * heading/hyperlink color visibly stayed the old default blue — confirmed by
 * sampling actual rendered pixel colors, not just reading the XML. Patching
 * every such literal `w:val` here (regardless of renderer) makes the
 * accent color correct everywhere, not just in implementations that bother
 * with live theme resolution.
 *
 * `Title`/`TOCHeading` use a *shaded* variant (`w:themeShade`, a darker tint
 * of accent1) — recomputing Word's exact shade algorithm isn't attempted
 * here; those two also just get the flat custom color instead of a computed
 * darker tint, a deliberate, documented simplification (consistent color,
 * slightly less tonal variety, rather than risking a wrong-guessed formula).
 */
function patchAccentColorFallbacks(stylesXml, accentColor) {
  const safe = validHexColor(accentColor);
  if (!safe) return stylesXml;
  return stylesXml.replace(
    /<w:color\s+[^>]*\bw:themeColor="accent1"[^>]*\/>/g,
    (tag) => tag.replace(/w:val="[0-9A-Fa-f]{6}"/, `w:val="${safe}"`),
  );
}

/**
 * Shades the header row of every table (the `Table` style's
 * `<w:tblStylePr w:type="firstRow">` conditional formatting — the same block
 * Pandoc's default template already ships with just a bottom border, no
 * fill) with a user-chosen background color. Adds a `<w:shd>` if none is
 * present yet, or replaces an existing one — idempotent either way.
 */
function patchTableHeaderColor(stylesXml, tableHeaderColor) {
  const safe = validHexColor(tableHeaderColor);
  if (!safe) return stylesXml;
  return stylesXml.replace(
    /(<w:style[^>]*\bw:styleId="Table"[^>]*>[\s\S]*?<w:tblStylePr w:type="firstRow">[\s\S]*?<w:tcPr>)([\s\S]*?)(<\/w:tcPr>)/,
    (whole, open, inner, close) => {
      const shd = `<w:shd w:val="clear" w:color="auto" w:fill="${safe}"/>`;
      // Schema order inside w:tcPr puts w:shd after w:tcBorders and before w:vAlign.
      let nextInner;
      if (/<w:shd\b[^>]*\/>/.test(inner)) nextInner = inner.replace(/<w:shd\b[^>]*\/>/, shd);
      else if (/<w:vAlign\b/.test(inner)) nextInner = inner.replace(/<w:vAlign\b/, `${shd}<w:vAlign`);
      else nextInner = `${inner}${shd}`;
      return `${open}${nextInner}${close}`;
    },
  );
}

/**
 * Patch `word/document.xml`'s final (only) `<w:sectPr />` into a full
 * section with explicit page size/orientation/margins, its header and footer
 * references (`references`, each `{ kind, type, rId }` as {@link patchRelsForPart}
 * minted it) and `<w:titlePg/>` for a title page (ADR 0021).
 * `pgSize`/`margins` are each `null` when not requested — falls back to A4
 * portrait / the `normal` preset respectively for whichever one the caller
 * didn't ask to change, since a `<w:sectPr>` needs both to be well-formed
 * regardless of which specific option triggered building one at all.
 * The references come first and `titlePg` after `pgMar` (CT_SectPr order,
 * confirmed against a real Pandoc-processed `sectPr`, `TODO.md`).
 */
export function patchSectPr(documentXml, { pgSize, margins, references = [], titlePage = false } = {}) {
  if (!pgSize && !margins && references.length === 0 && !titlePage) return documentXml;
  const size = pgSize ?? DEFAULT_PAGE_SIZE;
  const mar = margins ?? MARGIN_PRESETS_TWIPS.normal;
  const orientAttr = size.orientation === 'landscape' ? ' w:orient="landscape"' : '';
  const refs = references.map(({ kind, type, rId }) => `<w:${kind}Reference w:type="${type}" r:id="${rId}"/>`).join('');
  const sectPr =
    `<w:sectPr>${refs}<w:pgSz w:w="${size.w}" w:h="${size.h}"${orientAttr}/>` +
    `<w:pgMar w:top="${mar.top}" w:right="${mar.right}" w:bottom="${mar.bottom}" w:left="${mar.left}" w:header="708" w:footer="708" w:gutter="0"/>` +
    `${titlePage ? '<w:titlePg/>' : ''}</w:sectPr>`;
  return documentXml.replace(/<w:sectPr\s*\/>/, sectPr);
}

/** Smallest unused `rId` in a `.rels` file's `Id="rIdN"` attributes (`rId1`
 * if there are none) — `reference.docx`'s own relationships already go up
 * to `rId8` plus a decorative `rId30` (an external hyperlink in its
 * placeholder body content, never reaching real output), so a fixed id
 * would risk colliding. */
function nextRelationshipId(relsXml) {
  const ids = [...relsXml.matchAll(/Id="rId(\d+)"/g)].map((m) => Number(m[1]));
  const max = ids.length ? Math.max(...ids) : 0;
  return `rId${max + 1}`;
}

/** Add a header or footer part's relationship to `word/_rels/document.xml.rels`
 * (`target` relative to `word/`, `footer1.xml`). Returns `{ xml, rId }` — `rId`
 * is what {@link patchSectPr}'s `references` need to stay consistent. */
export function patchRelsForPart(relsXml, kind, target) {
  const rId = nextRelationshipId(relsXml);
  const rel =
    `<Relationship Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${kind}" ` +
    `Id="${rId}" Target="${target}" />`;
  return { xml: relsXml.replace('</Relationships>', `${rel}</Relationships>`), rId };
}

/** Declare a header or footer part's content type in `[Content_Types].xml`
 * (`partName` from the package root, `word/header1.xml`). Idempotent (checked
 * by path) in case a future base template already ships the part. */
export function patchContentTypesForPart(contentTypesXml, partName, kind) {
  if (contentTypesXml.includes(`/${partName}"`)) return contentTypesXml;
  const override =
    `<Override PartName="/${partName}" ` +
    `ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.${kind}+xml" />`;
  return contentTypesXml.replace('</Types>', `${override}</Types>`);
}

// `patchSettings` (the TOC's `w:updateFields`) lives in postprocess.mjs, its only caller, which must stay
// free of Node imports for the browser converter; re-exported here for existing imports.
export { patchSettings } from './postprocess.mjs';

/**
 * Build a patched `reference.docx` from `basePath` for the given raw option
 * values (as they arrive from CLI env vars / VS Code settings — every field
 * optional, `undefined` meaning "user didn't touch this one").
 *
 * Returns `null` when every option is unset (the common case — no export
 * customization active): callers should keep using `basePath` unchanged,
 * unzip/zip is skipped entirely. Otherwise returns `{ path, dir }`: `path` is
 * the patched `.docx` (pass it to Pandoc's `--reference-doc`), `dir` is the
 * scratch directory the caller must `rmSync(dir, { recursive: true, force:
 * true })` once Pandoc has run (mirrors how `md2nativedocx.mjs` already
 * cleans up its `smartArtDir` scratch directory).
 */
export function buildReferenceDoc(basePath, rawOptions = {}) {
  const {
    pageSize, orientation, margins, marginsCustomCm,
    headingFont, bodyFont, fontSizePt, lineSpacing, justify, accentColor, tableHeaderColor,
    footerPageNumber, headerFooter, landscapeTables, landscapeDiagrams,
  } = rawOptions;

  // Header, footer and page number (ADR 0021): the plan `headerFooterPlan` made from the front matter, else the
  // caller's page-number setting alone.
  const plan = headerFooter !== undefined ? headerFooter : headerFooterPlan({}, { footerPageNumber }).plan;
  const needsFooter = plan !== null && (plan.header !== null || plan.footer !== null || plan.number !== null);
  // Lot 5 (spec §1.9/§2.3) also forces an explicit sectPr, even with no
  // pageSize/orientation/margins of its own: the Lua filter's "return to
  // portrait" paragraphs need a concrete, known page size/margins to write
  // — Pandoc's own unpatched default (an empty `<w:sectPr/>`, which resolves
  // to whatever Letter/A4 default the local Pandoc/LibreOffice install
  // falls back to) is not something this process can introspect, and a
  // mismatch between that and this module's own A4/normal fallback would
  // make the non-table sections of the document silently switch page size
  // the moment landscape tables are turned on (found manually testing this
  // lot end to end). So enabling landscapeTables alone pins the whole
  // document to the same A4/normal-margins default `resolvePageSize`/
  // `resolveMargins` already use elsewhere — a real, deliberate behavior
  // change flagged in TODO.md, not a silent one: a user who wants a
  // different page size must combine this toggle with the Lot 1 page size
  // setting, same as any other Lot 1 option already requires today.
  // Landscape diagrams (below) need the same, for the same reason.
  const landscapeSections = landscapeTables === true || landscapeDiagrams === true;
  const needsSectPr =
    pageSize !== undefined || orientation !== undefined || margins !== undefined || needsFooter || landscapeSections;
  const needsTheme = headingFont !== undefined || bodyFont !== undefined || accentColor !== undefined;
  const resolvedLineSpacing = resolveLineSpacing(lineSpacing);
  const needsStyles =
    fontSizePt !== undefined ||
    resolvedLineSpacing !== null ||
    JUSTIFY_VALUES.has(justify) ||
    accentColor !== undefined ||
    tableHeaderColor !== undefined;

  if (!needsSectPr && !needsTheme && !needsStyles) return null;

  const dir = mkdtempSync(join(tmpdir(), 'md2nativedocx-refdoc-'));
  const workDocx = join(dir, 'reference.docx');

  try {
    const zip = new AdmZip(basePath);

    if (needsTheme) {
      const theme = readZipEntry(zip, 'word/theme/theme1.xml');
      setZipEntry(zip, 'word/theme/theme1.xml', patchTheme(theme, { headingFont, bodyFont, accentColor }));
    }
    if (needsStyles) {
      const styles = readZipEntry(zip, 'word/styles.xml');
      const fontSizeHalfPt = fontSizePt !== undefined ? resolveFontSizeHalfPt(fontSizePt) : undefined;
      setZipEntry(
        zip,
        'word/styles.xml',
        patchStyles(styles, {
          fontSizeHalfPt,
          lineSpacing: resolvedLineSpacing,
          justify,
          accentColor,
          tableHeaderColor,
        }),
      );
    }

    const pgSize =
      pageSize !== undefined || orientation !== undefined || landscapeSections ? resolvePageSize(pageSize, orientation) : null;
    const mar = margins !== undefined || landscapeSections ? resolveMargins(margins, marginsCustomCm) : null;

    const references = [];
    if (needsFooter) {
      let rels = readZipEntry(zip, 'word/_rels/document.xml.rels');
      let contentTypes = readZipEntry(zip, '[Content_Types].xml');
      const size = pgSize ?? DEFAULT_PAGE_SIZE;
      const sides = mar ?? MARGIN_PRESETS_TWIPS.normal;
      for (const part of headerFooterParts(plan, size.w - sides.left - sides.right)) {
        const patched = patchRelsForPart(rels, part.kind, part.name.slice('word/'.length));
        rels = patched.xml;
        references.push({ kind: part.kind, type: part.type, rId: patched.rId });
        contentTypes = patchContentTypesForPart(contentTypes, part.name, part.kind);
        setZipEntry(zip, part.name, part.xml);
      }
      setZipEntry(zip, 'word/_rels/document.xml.rels', rels);
      setZipEntry(zip, '[Content_Types].xml', contentTypes);
    }

    if (needsSectPr) {
      const documentXml = readZipEntry(zip, 'word/document.xml');
      const titlePage = references.some((r) => r.type === 'first');
      setZipEntry(zip, 'word/document.xml', patchSectPr(documentXml, { pgSize, margins: mar, references, titlePage }));
    }

    zip.writeZip(workDocx);
    return { path: workDocx, dir };
  } catch (err) {
    rmSync(dir, { recursive: true, force: true });
    throw err;
  }
}

/**
 * Height kept free above a page-tall diagram (0.75in), as core's default drawing area does
 * (`DEFAULT_MAX_DRAWING_CY` in `packages/core/src/translator/canvas.ts`, where the measurement is noted):
 * a heading keeps with the next paragraph, and with no room left Word and LibreOffice leave it alone at
 * the bottom of the previous page.
 */
const HEADING_ROOM_EMU = 685800;

/**
 * Usable page area in EMU for `TranslateOptions.maxDrawingCx`/`maxDrawingCy`
 * (`export_customization_SPEC.md` §2.4) — the same page size/orientation/
 * margins resolution as {@link buildReferenceDoc}, but expressed as the
 * drawable area a diagram must fit, in EMU (1 twip = 635 EMU) rather than as
 * XML to patch. Independent of whether a reference doc was actually built:
 * even a `md2nativedocx.referenceDocument` custom-template user still gets a
 * diagram sized for *some* explicit page area rather than silently keeping
 * the Letter-portrait default when they never touched Lot 1's settings at
 * all — so this only returns `null` (meaning "keep the translator's own
 * built-in default") when nothing makes {@link buildReferenceDoc} write the
 * page, same condition as `needsSectPr` above: a footer or a landscape
 * option alone pins the page to A4, narrower than the built-in default.
 *
 * The height leaves {@link HEADING_ROOM_EMU} free, so a heading fits on the page above a page-tall diagram.
 */
export function resolveMaxDrawingExtentEmu(layout = {}) {
  const { pageSize, orientation, margins, marginsCustomCm, footerPageNumber, landscapeTables, landscapeDiagrams } = layout;
  const pinned = footerPageNumber === true || landscapeTables === true || landscapeDiagrams === true;
  if (pageSize === undefined && orientation === undefined && margins === undefined && !pinned) return null;
  return textAreaEmu(resolvePageSize(pageSize, orientation), margins, marginsCustomCm, HEADING_ROOM_EMU);
}

/**
 * Height kept free above a diagram alone on a landscape page: the heading's room, and as much again for the
 * short lead-in paragraph the Lua filter moves to that page with it (`md2nativedocx.lua`, three lines at most).
 */
const LANDSCAPE_ROOM_EMU = 2 * HEADING_ROOM_EMU;

/**
 * The area a diagram can take on a landscape page inserted in this layout: the same page and margins,
 * turned. `null` when the document is already landscape, so there is no wider page to offer.
 */
export function resolveLandscapeExtentEmu({ pageSize, orientation, margins, marginsCustomCm } = {}) {
  if (orientation === 'landscape') return null;
  return textAreaEmu(resolvePageSize(pageSize, 'landscape'), margins, marginsCustomCm, LANDSCAPE_ROOM_EMU);
}

/** The text area of a page in EMU, less `reservedCy` of height. */
function textAreaEmu(size, margins, marginsCustomCm, reservedCy) {
  const mar = margins !== undefined ? resolveMargins(margins, marginsCustomCm) : MARGIN_PRESETS_TWIPS.normal;
  const TWIP_TO_EMU = 635;
  const cx = (size.w - mar.left - mar.right) * TWIP_TO_EMU;
  const cy = (size.h - mar.top - mar.bottom) * TWIP_TO_EMU - reservedCy;
  return { cx: Math.max(1, cx), cy: Math.max(1, cy) };
}
