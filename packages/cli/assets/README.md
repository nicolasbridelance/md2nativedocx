# `reference.docx`

Passed to Pandoc via `--reference-doc` so generated documents look finished as they come
(Aptos font scheme, the modern "Office" colour scheme, accent1 `#4472C4`, bold headings in its darker
shade, title on the left, tables with a tinted header row and thin rules, 11 pt body text with 1.08 line
spacing; restyled 2026-12-28, checked in real Word) instead of Pandoc's own bundled
default, which is the 2007-2010 Office look (Calibri/Cambria, bold coloured headings).

**Written by this project, from scratch (2026-10-08).** Every part comes from
`packages/cli/reference-docx-src/` and is assembled by:

```bash
node scripts/build-reference-docx.mjs
```

Edit a part there, rebuild, and commit both. The build is reproducible (fixed timestamps).

Why: the previous file was derived from Pandoc's default `reference.docx`, which Pandoc distributes
under GPL-2+ only (its templates are dual GPL-2+/BSD-3, its other data files are not), while this
project is CC0. The maintainer chose to rebuild it (ADR 0013, `docs/adr/0013-odf-output-phase-0.md`).
The new parts kept the same visual values at the time: a LibreOffice render of a document using every Pandoc
style (title block, abstract, headings, lists, footnote, code, table with caption, definition list,
diagram) was pixel-identical to the previous one. They contain no sample text and no relationship to
anything outside the package (the old file carried an unused `http://example.com` link from
Pandoc's sample document).

What the rest of the code relies on (`src/referenceDocBuilder.mjs`, tested in
`test/reference-doc-builder.test.mjs`):

- `word/theme/theme1.xml`: `<a:majorFont><a:latin typeface="…" />`, the same for `minorFont`, and
  `<a:accent1><a:srgbClr val="RRGGBB"/></a:accent1>`;
- `word/styles.xml`: `w:docDefaults` with `w:sz`/`w:szCs` and a `w:pPrDefault`; accent colours as
  `w:themeColor="accent1"` with a literal `w:val` fallback (LibreOffice does not resolve theme
  colours); a `Table` style with a `firstRow` conditional `w:tcPr`;
- `word/document.xml`: an empty `<w:sectPr />`, which `patchSectPr` fills.

The `Table` style is the default table style, so every other table style inherits its rules: the callout
styles turn them off (`nil`).

The character styles of syntax highlighting (`*Tok`) are not in this file: Pandoc writes them itself.
`SourceCode` is here since 2026-12-28, for its background.

# `reference.odt` and `md2nativedocx.opendocument`

The two files handed to Pandoc for a `.odt` (ADR 0013; `AGENTS.md` rule 7: nothing touches the
`.odt` Pandoc writes). Both are built by:

```bash
node scripts/build-odt-assets.mjs
```

- **`reference.odt`**, written by this project (CC0) from `packages/cli/reference-odt-src/`, never
  Pandoc's own (GPL-2+). Pandoc keeps its `styles.xml` and writes the rest. It defines the styles
  Pandoc's ODT writer refers to (headings, title block, code, quotations, tables, captions,
  definition lists, footnotes, links), an A4 page with 2.54 cm margins, and the arrow markers and
  dash pattern the diagrams use (`ODF_GRAPHIC_DEFINITIONS` in `@md2nativedocx/core`, kept equal by
  `test/odt.test.mjs`). LibreOffice does **not** supply its built-in look for a style a document
  references without defining (headings came out as plain text with a minimal `styles.xml`,
  2026-10-08), so each one is written here.
- **`md2nativedocx.opendocument`**, Pandoc 3.1.3's `opendocument` template plus two additions: a loop
  inside `office:automatic-styles` for the diagram styles, and a variable at the start of `office:text`
  for the `text:tracked-changes` block of CriticMarkup's revisions (ODF wants it before any paragraph,
  the title included). BSD-3-Clause, see `../THIRD_PARTY_NOTICES.md`. The build refuses any other
  Pandoc version, and `test/odt.test.mjs` checks the file still differs from `pandoc -D opendocument`
  by those additions only.

Known Pandoc 3.1.3 limitation, not ours: a front-matter `abstract` is written as bare text outside
any paragraph, which the ODF validator rejects (same with Pandoc's own reference document).

# `reference.pptx`

Passed to Pandoc via `--reference-doc` for a deck of slides (ADR 0019). Written by this project (CC0), never Pandoc's own,
with the fonts and colours of `reference.docx`:

```bash
node scripts/build-reference-pptx.mjs
```

The seven layouts keep the names Pandoc looks for. Their zones and text sizes come from `src/deck/geometry.mjs`, which the
slide layout measures against: change them there, rebuild, and commit both. `p:otherStyle` gives numbered items their
indent (Pandoc reads it there).
