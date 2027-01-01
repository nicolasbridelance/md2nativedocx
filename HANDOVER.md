# Handover — 2026-12-23

One entry point for picking this project back up. It is a single snapshot of the project on this
date; `git log` has anything newer. Earlier handovers live in this file's git history.

## Where the project stands

- **The product works end to end and is published.** Markdown with Mermaid (all 32 types) and PlantUML
  (14 types) becomes a `.docx` where every diagram is editable in Word: VS Code extension
  (Marketplace, Open VSX, and the `.vsix` on GitHub Releases), CLI, Pandoc filter, MCP server, browser
  converter on GitHub Pages, and now a **skill for AI agents** (`plugin/`, installable by
  `/plugin install md2nativedocx --marketplace nicolasbridelance/md2nativedocx` or
  `npx skills add nicolasbridelance/md2nativedocx`; both checked from GitHub on 2026-12-05 in isolated
  configs). Same source to `.pptx`, `.odt`, `.drawio` and PDF. What each type becomes: `docs/coverage.md`.
- **Site:** <https://md2nativedocx.com/>, seven languages (Arabic since 2026-12-16), one page per tool
  (extension, Word add-in, MCP server, command line, skill, developers), commitments, privacy, terms and
  support pages. Feedback without tracking: a prefilled GitHub issue the person sends or not.
- **Word add-in (`packages/word-addin`, not published):** the current priority, see below.

## Released 2027-01-01: documents open in the current Word

npm: cli and `md2nativedocx` 0.38.0, pandoc-filter 0.27.3, mcp 0.16.5 (core 0.19.0, pptx 0.15.2 unchanged); extension 0.46.0, plugin
0.38.0, Obsidian 0.1.19. Every `.docx` now says `compatibilityMode` 15; boxes, messages and deletions made in Word reach the source.

## Released 2026-12-31 (fourth): Word's edits carried into PlantUML, `core` reduced to what it guarantees

npm: core 0.19.0, pandoc-filter 0.27.2, pptx 0.15.2, cli and `md2nativedocx` 0.37.0, mcp 0.16.4; extension 0.45.0, plugin 0.37.0. Obsidian stays
0.1.18 (nothing changes for its users). **Breaking in core:** the main entry exports only the list of `docs/interfaces.md`; `renderDiagram()`
replaces the `parse…`/`translate…` functions of each type, which moved to `@md2nativedocx/core/internals`, without guarantee.

## Released 2026-12-31 (third): PowerPoint export no longer hangs

npm: cli and `md2nativedocx` 0.36.2, mcp 0.16.3 (core 0.18.0, pandoc-filter 0.27.1, pptx 0.15.1 unchanged); extension 0.44.2, plugin 0.36.2,
Obsidian 0.1.18. An exponential regular expression on badly closed HTML comments, found by CodeQL. First extension built and attested by `extension-release.yml`.

## Released 2026-12-31 (second): `adm-zip` 0.6.3, labels kept through Word

npm: pandoc-filter 0.27.1, pptx 0.15.1, cli and `md2nativedocx` 0.36.1, mcp 0.16.2 (core stays 0.18.0); extension 0.44.1, plugin 0.36.1.
`npm audit` did not report the three `adm-zip` advisories (no npm version range in them): a scanner such as TuxCare did.

## Released 2026-12-31: check what Markdown keeps of a Word document

npm: pandoc-filter 0.27.0, cli and `md2nativedocx` 0.36.0, mcp 0.16.1 (core stays 0.18.0, pptx 0.15.0); extension 0.44.0, Obsidian
0.1.17, plugin 0.36.0. `--check` is in the Word pane and in VS Code too; HTML formatting tags become formatting; a paste from Word says
the fields and form controls it turns into text. Left: real clicks on the pane's check in Word. Next: top of `TODO.md`.

## Released 2026-12-30: a whole Markdown document to PowerPoint

npm: pandoc-filter 0.26.0, pptx 0.15.0, cli and `md2nativedocx` 0.35.0, mcp 0.16.0 (core stays 0.18.0); extension 0.43.0, Obsidian 0.1.16,
plugin 0.35.0. A `.pptx` holds the whole document, one slide per `##` section (ADR 0019), from every converter; tried in real Obsidian,
VS Code and PowerPoint. Formulas written `\(…\)` and `\[…\]` become equations. Left before 1.0.0: top of `TODO.md`.

## Released 2026-12-29 (third): Word's edits to four more diagram types come back

npm: core 0.18.0, pandoc-filter 0.25.0, pptx 0.14.5, cli and `md2nativedocx` 0.34.0, mcp 0.15.15; extension 0.42.0, Obsidian 0.1.15,
plugin 0.34.0. Sequence, class, state and ER diagrams: texts, members, attributes and deletions made in Word are carried into the Mermaid,
tried in real Word (`test-corpus/roundtrip/edits.md`). Tables with merged cells are merged too, `--check` says whether Markdown can give
back a Word document, and the readings name what Markdown has no words for. Left before 1.0.0: top of `TODO.md`.

## Released 2026-12-29 (second): an AI assistant's answer pasted in VS Code

npm: cli and `md2nativedocx` 0.33.2, mcp 0.15.14; extension 0.41.0, plugin 0.33.2; everything else unchanged. The answers of ChatGPT,
Gemini and Copilot, copied with their own button, paste as Markdown in VS Code, as on the site and in the Word pane: headings, nested
lists, tables, code, formulas and diagrams. Claude's copy already was Markdown. Not tried: that paste in Word on the web or on a Mac.

## Released 2026-12-29: a diagram block left open

npm: cli and `md2nativedocx` 0.33.1, mcp 0.15.13 (core 0.17.0, pandoc-filter 0.24.0 and pptx 0.14.4 unchanged); extension 0.40.1,
Obsidian 0.1.14, plugin 0.33.1. A Mermaid block without its closing line, as an AI assistant's "Copy code" gives it, is closed and
drawn, with a warning. The site also reads the HTML of an assistant's answer when it is pasted.

From this release on, each `vscode-v*` GitHub release also carries `md2nativedocx-skill.zip` (`npm run build:skill-zip`, run on the
release commit): the site's skill page links `releases/latest/download/md2nativedocx-skill.zip`.

## Released 2026-12-28 (second): a more polished Word document

npm: core 0.17.0, pandoc-filter 0.24.0, pptx 0.14.4, cli and `md2nativedocx` 0.33.0, mcp 0.15.12; extension 0.40.0, Obsidian
0.1.13, plugin 0.33.0. New look of the Word template, signed Ennead; table columns as wide as their text; SmartArt in one blue
accent by default (`subtle`); a clear message when Debian's Pandoc refuses `--sandbox`.

## Released 2026-12-28: table cells, page breaks, underline

npm: pandoc-filter 0.23.0, cli and `md2nativedocx` 0.32.0, mcp 0.15.11 (core 0.16.1 and pptx 0.14.3 unchanged); extension 0.39.0,
Obsidian 0.1.12, plugin 0.32.0. `\newpage` is a page break and comes back from Word; the lines of a table cell come back split
by `<br>`; underline, small capitals and definition lists survive Word. Round trips: 324 of 338 give the same document.

## Released 2026-12-27 (sixth): nothing lost without a word

npm: pandoc-filter 0.22.1, cli and `md2nativedocx` 0.31.1, mcp 0.15.10 (core 0.16.1 and pptx 0.14.3 unchanged); extension 0.38.1,
Obsidian 0.1.11, plugin 0.31.1. A diagram that could not be drawn comes back from Word as its text; the merge carries or reports a
header changed in Word; the Word add-in's Save as .md reads headers and language. Round trips: 313 of 333 give the same document.

## Released 2026-12-27 (fifth): front matter, lists and captions through Word

npm: pandoc-filter 0.22.0, cli and `md2nativedocx` 0.31.0, mcp 0.15.9 (core 0.16.1 and pptx 0.14.3 unchanged); extension 0.38.0,
Obsidian 0.1.10, plugin 0.31.0. Language, abstract, header, footer, page numbering, lettered and loose lists and table captions
come back from Word as written; a callout in a list item follows its indent. Round trips: 311 of 333 give the same document.

## Released 2026-12-27 (fourth): blocks inside lists and quotations

npm: pandoc-filter 0.21.0, cli and `md2nativedocx` 0.30.0, mcp 0.15.8 (core 0.16.1 and pptx 0.14.3 unchanged); extension 0.37.0,
Obsidian 0.1.9, plugin 0.30.0. Tables, diagrams, callouts and code come back from Word in the list item or quotation they were
written in, and a table in a list item stops at the right margin.

## Released 2026-12-27 (third): code blocks through Word, and a faster CLI

npm: pandoc-filter 0.20.0, cli and `md2nativedocx` 0.29.0, mcp 0.15.7 (core 0.16.1 and pptx 0.14.3 unchanged); extension 0.36.0,
Obsidian 0.1.8, plugin 0.29.0. A code block keeps its language through Word, `<br>` breaks the line, and the npm package
carries the bridge as one file (`packages/pandoc-filter/scripts/bundle-bridge.mjs`): about 0.5 s less per diagram on Windows.

## Released 2026-12-27: draw.io files to Word and LibreOffice

npm: core 0.16.0, pandoc-filter 0.18.3, pptx 0.14.2, cli and `md2nativedocx` 0.27.0, mcp 0.15.5; extension 0.34.0, plugin 0.27.0 (Obsidian
unchanged). A `.drawio` file becomes a `.docx` or a `.odt` in the CLI, VS Code and on the site (ADR 0017).

## Released 2026-12-26 (second): npm pages and core types

npm: core 0.15.1, pandoc-filter 0.18.2, pptx 0.14.1, cli and `md2nativedocx` 0.26.2, mcp 0.15.3; plugin 0.26.2 (extension 0.33.1 and
Obsidian unchanged). New README titles and examples; `core` compiles in a strict TypeScript project without `skipLibCheck`.

## Released 2026-12-26: equations in the round trip

npm: pandoc-filter 0.18.1, cli and `md2nativedocx` 0.26.1, mcp 0.15.2; extension 0.33.1, plugin 0.26.1 (core, pptx and Obsidian
unchanged). Equations inside a sentence survive Word → Markdown → Word.

## Released 2026-12-25 (second): equations, plugin in claude.ai

npm: pandoc-filter 0.18.0, cli and `md2nativedocx` 0.26.0, mcp 0.15.1 (core 0.15.0 and pptx 0.14.0 unchanged); extension 0.33.0,
plugin 0.26.0. Obsidian stays at 0.1.6: its equations in code blocks wait for its next version. `math` and `latex` blocks become
Word equations; diagrams no longer need the bridge's executable bit, which claude.ai drops.

## Released 2026-12-25: .drawio everywhere

npm: core 0.15.0, pandoc-filter 0.17.0, pptx 0.14.0, cli and `md2nativedocx` 0.25.0, mcp 0.15.0; extension 0.32.0, Obsidian
0.1.6, plugin 0.25.0. State, ER and sequence diagrams in `.drawio`; `.drawio` from VS Code, the site and the MCP server.

## Released 2026-12-24: extension 0.31.3, Obsidian 0.1.5, plugin 0.24.1

Pandoc 3.15 everywhere (site engine under `pandoc/<version>/`; 3.14 kept for Obsidian up to 0.1.4). The skill plugin carries
its CLI and takes its version: run `npm run build:plugin` in the commit that changes the CLI's version. Directory
submissions: `docs/store/agent-directories.md`. The weekly watch also names fixes waiting for a release.

## Released 2026-12-23 (night): Mermaid 13 headers

npm: core 0.14.1, pandoc-filter 0.16.1, pptx 0.13.1, cli and `md2nativedocx` 0.24.1, mcp 0.14.1; extension 0.31.2 (Marketplace,
Open VSX, tag `vscode-v0.31.2`). Mermaid 13's names without `-beta`, and a labelled arrow
going back over a node.

## Released 2026-12-23: extension 0.31.1

Extension only (Marketplace, Open VSX, tag `vscode-v0.31.1`): new listing page and description, exports unchanged.

## Released 2026-12-19: extension 0.31.0, cli 0.24.0

npm: cli and `md2nativedocx` 0.24.0, mcp 0.14.0 (core 0.14.0, pandoc-filter 0.16.0, pptx 0.13.0 unchanged); extension 0.31.0
(Marketplace, Open VSX, tag `vscode-v0.31.0`); Obsidian 0.1.4 unchanged. Contents: the extension's changelog. PDF from the
CLI, the MCP server and VS Code (ADR 0022), with the pictures of the disk (§D, its risks measured there); paste from Excel and
PowerPoint as Markdown (ADR 0014 §D), tried in a real VS Code window through the Windows clipboard: Excel cells, PowerPoint
text and table. The first paste of a new installation downloads Pandoc (about 10 s, shown in the status bar).

Next, in order: AI assistants (`TODO.md`, point 0ter: equations in fenced blocks, the skill in the claude.ai chat);
the draw.io reader (ADR 0017); a Markdown → Word → Markdown round trip in CI; 26 drifting `.docx` visual baselines and PR #44. The Word
add-in's store submission waits on the maintainer (company verification in Partner Center, with the Kbis received
on 2026-12-24; Mac, Safari and Firefox tests; the published manifest in Word for Windows: `docs/store/`).

Not tried: Excel and PowerPoint for Mac or on the web. LibreOffice and Google Docs/Sheets: `TODO.md`. Left for the PDF:
table of contents, header and footer, SVG. Pictures on the site (dropped with the Markdown or their folder, for the `.docx`,
the `.odt`, the preview, the PDF and Copy for Word): done on 2026-12-19, `packages/web/src/pictures.mjs`; Firefox and
Safari not tried. VS Code's Copy for Word still leaves pictures out.

## Diagram source in every .docx (ADR 0018): done, released in 0.29.0

Left: merge pairing by the part (`TODO.md` 0bis). The site smoke test runs locally with
`npx -y node@24 --experimental-wasm-exnref scripts/smoke.mjs`.

## PlantUML types, then draw.io (started 2026-12-14; PlantUML done and released in 0.30.0)

The maintainer asked for the PlantUML and draw.io types not handled yet.

**Done:**
- **Connector sites fixed** (`3ac9341`, a defect of published versions): each preset numbers its sites in its own
  way (`translator/connection-sites.ts`, measured in Word 16 for every preset, `cloud` included). Cylinders, circles,
  parallelograms and hexagons sent their arrows to another side once moved.
- **PlantUML use case, component and deployment** (`diagrams/plantuml/description-parser.ts`, type
  `plantumlDescription`). Official pages: use case 27/27 and component 35/35 with no line lost; deployment 52/52
  detected, 19 lines of one example (the catalogue of every element, classes and states mixed in) reported as
  unsupported. A flowchart with a stick figure or an interface stays in shapes. Rendered in real Word 16 and
  LibreOffice; connectors follow moved actors and interfaces in both (in the `.odt` they use the figure's own glue
  points, ids 4-7). Docs, site texts, MCP descriptions and CHANGELOG updated.

- **Object and entity-relationship diagrams** (step 2): `object` / `map` / `json` read by `class-parser.ts`;
  `entity` and crow's feet by `er-parser.ts` (type `plantumlEr`, the ER AST and drawing, with a rule for `--`).
  Official pages: object 15/15, ie 4/4, no line lost; checked in real Word 16, 0 schema errors.

**Then, one parser each in `packages/core/src/diagrams/plantuml/`, onto engines that exist:**
- **Mind maps and WBS** (step 3, done): `outline-parser.ts` (type `plantumlOutline`) into the flowchart AST, not
  Mermaid's mindmap AST (two sides, several roots, colours, `.odt`). Official pages: mind map 27/27, WBS 18/18,
  no line lost; checked in real Word 16.
- **Gantt** (step 4, done 2026-12-16): `gantt-parser.ts` (type `plantumlGantt`) computes PlantUML's dates (open days,
  edges of other tasks, `then`, arrows, milestones, passes until stable) into Mermaid's Gantt AST and drawing.
  `GanttTask` gained optional `fill` / `line` (PlantUML's `is colored in`), validated in the translator; a vertical
  marker with no text is a line alone. Undated charts start on 2001-01-01 with `%-j` labels (day numbers). Official
  page: 106/106, no line lost; checked in real Word 16, 0 schema errors in the drawings.
- **Old activity syntax** (step 4 end, done 2026-12-16): `activity-legacy-parser.ts`, still type `plantumlActivity`
  (`parsePlantUmlActivityEitherSyntax` picks the parser; `(*)` or a `===bar===` at an arrow's end decides). One start,
  one end; after `endif` the flow leaves the last element written, as PlantUML's own pictures show. New `NodeShape`
  `bar` (a thin black `rect` preset, sized across the flow by the layout). Official page 13/13, arrows identical to
  PlantUML's pictures; checked in real Word 16 and LibreOffice, 0 schema errors in the drawings. Fixed on the way
  (published defect): a flowchart with a text-less start/end disc no longer becomes a SmartArt (huge black ellipses).
- **EBNF** (step 5, done 2026-12-16): `ebnf-parser.ts` (type `plantumlEbnf`) strips the lines around the grammar and
  hands it to the railroad parser in a PlantUML mode (`parseRailroadRules(body, 'ebnf', warnings, true)`): comments
  become notes (`RailroadNoted.note`, `RailroadRule.notes`, `RailroadDiagram.endNotes`, optional, additive), `{a}-`,
  `3 * a`, names in any script, `??`. Notes are folded-corner boxes: under their element, above their rule, under the
  last rule, as in PlantUML's pictures. Official page 23/23, every rule read (example 15's own unbalanced brackets are
  warnings); checked in real Word 16. Railroad diagrams now report `textFit` and warn below 7 pt (long grammars;
  splitting into one drawing per page is in TODO §7).
- **JSON** (step 5 end, done 2026-12-16): `json-parser.ts` (type `plantumlJson`) reads the JSON with its own reader
  (number text, key order and duplicate keys kept, as `JSON.parse` would not; 32 levels, 5,000 values, 200,000
  characters), `#highlight` paths (a `<<style>>` is reported). Drawn by `diagrams/json-data/translator.ts`: one
  rounded table per object or array, a dot on each nested row and a dotted curved connector (`curvedConnector3`)
  attached to the dot and to the child table, which Word re-routes when a table moves (checked by COM). `true` is
  `☒ true` (`☑` turned into a colour emoji in Word). Official page 20/20 `@startjson` examples read (the other 5 are
  `json` boxes in `@startuml`, already done); checked in real Word 16, 0 schema errors in the drawings.
5. Maybe `@startyaml` (same drawing; needs a YAML subset read without a dependency).
Each new `DiagramType` also goes in `render-diagram.ts`, `render-diagram-odf.ts` (flowchart ones), the fuzz tests,
`docs/coverage.md`, the READMEs, the MCP descriptions and `packages/web/src/diagram-input.mjs` (each new `@start…` word).
Test bench: the examples in the `<textarea>` of each plantuml.com page (never committed), none may lose a line silently.

**draw.io:** `.drawio` output done (ADR 0020). Reading `.drawio` files, on the terms of ADR 0017 (row in the `AGENTS.md`
security table): in the CLI (`x.drawio -o x.docx` or `.odt`), VS Code and the site since 2026-12-27; the CLI and the site share
`packages/cli/src/drawioMarkdown.mjs`. Known limits: `TODO.md`, point 8.

## Session 2026-12-13: pictures from Word to Markdown

CLI and VS Code write a Word document's pictures in `<document>-images` and name them in the Markdown (ADR 0014 §C,
TODO §5.2): `word-pictures.mjs` (engine option `pictures`), `pictureFolder.mjs`, CLI `--images` and `-o -`,
`docxToMarkdown({ imageFolder })`. Linked pictures, which Pandoc dropped silently, are now counted. The site saves the
Markdown and its pictures in a `.zip` and puts them back in a document made there (`namedPictures`, `resources`).

Fixed on the way: the site's live preview had been **empty on opening since 2026-12-11** (a call to a name `ab51e11`
had moved). `packages/web/test/undefined-names.test.mjs` now checks every `.mjs` for names that exist nowhere.

Released the same day: cli and `md2nativedocx` 0.19.0, mcp 0.10.5, extension 0.26.0 (tag `vscode-v0.26.0`).

**Paste Word as Markdown** (evening, ADR 0014 §D, TODO §5.2; released 2026-12-14): on the site a paste from Word becomes
Markdown, in VS Code the *Paste Word as Markdown* command. Engine: `packages/cli/src/word/word-html.mjs` (Word's HTML
written again from an allowlist) and `word-clipboard.mjs`; tests run on a real copy made by Word 16
(`packages/cli/test/fixtures/word-clipboard.html`). Found on the way: VS Code started from Git Bash downloaded Pandoc
at every export (`a393dd2`, `systemTar.ts`), which also caused the two provisioner tests that failed on Windows.

Released 2026-12-14: cli and `md2nativedocx` 0.20.0, mcp 0.10.6, extension 0.27.0 (tag `vscode-v0.27.0`). Next: what remains of §5.2.

**Diagram editor in the Word pane** (night, ADR 0016, UX_SPEC §2.16): **done, tried in real Word for Windows and
live since 2026-12-14** (merged into `main`; the site serves the add-in). A diagram selected in Word opens as Mermaid or PlantUML text in the pane
and is replaced in place; its text is kept in the document and can be removed. Real mouse clicks and a 30-diagram document tried on
2026-12-14: a click on a shape's text now offers the editor, and connectors stay attached after an update or a second paste
(ADR 0016). Left: Word on the web and Mac, a ribbon button (TODO 0bis). Driving the pane without screen clicks: `docs/adr/spikes/spike-word-diagram-editor/README.md`.

## Session 2026-12-12: Pandoc 3.14, merged into `main`; round trip started

`feat/pandoc-3.14` merged into `main` once CI was green (run dispatched by hand). **Released the same day**
(`9cc8dcf`): pandoc-filter 0.12.0, cli 0.13.0, `md2nativedocx` 0.13.0, mcp 0.9.2 on npm (publish.yml; core and
pptx unchanged), extension 0.21.0 on the Marketplace and Open VSX (tag `vscode-v0.21.0`, GitHub release with the
Open VSX `.vsix`). The `.docx` → Markdown reader of 2026-12-09 was already in cli 0.12.0 / extension 0.18.0.
- `5c0c719` **Pandoc 3.14** in CI and in the extension's downloads (SHA-256 measured on the official assets;
  GitHub publishes no digest for them); 3.1.3 stays the CLI minimum, tested by a new `pandoc-minimum` CI job.
  Tests no longer depend on Pandoc's attribute order or indentation. Two existing defects found and fixed:
  Pandoc images (`id` after `descr`/`title`) were left out of drawing-id renumbering (a duplicate id appeared
  on the manual under 3.14), and `w:footnotePr` was written after `w:pgSz` when merging the last section.
  Manual: 543 schema errors with 3.1.3, **0 with 3.14**; Word opens it without repair. « Résumé » and the
  `.docx` → Markdown captions checked. CHANGELOG (*Unreleased*), notices, TODO, it-security updated.
- `e03a9a6` + follow-up: **diagram in a table cell fitted to its column**, done. Pandoc 3.14 gives a table
  with widths a fixed layout (`w:tblLayout fixed`, `w:tblW` 100 %); Word then clipped a diagram wider than its
  cell (manual, grid tables, p. 21 swimlane). Filter pass `cell_width_filter` (`md2n-cell-width`, a value the
  document writes itself is removed) + bridge `--cell-width` (margins 2 x 108 twips); the site computes the
  same share in `replaceDiagramBlocks` (`diagram-blocks.mjs`, `cellDrawingWidth`) and `engine.mjs` (`.docx`
  and `.odt`). Tests: filter (grid table, under 3.14 and 3.1.3), web (spans, row spans, nesting). Checked
  2026-12-12: the manual's ~30 diagrams in tables all inside their column in real Word (COM to PDF), and in
  the `.odt` under LibreOffice. Not run locally: the site's smoke test (needs Node 24; CI runs it).
- `.devcontainer/setup.sh` pins Pandoc 3.14 like CI (maintainer's go, 2026-12-12); the version check is now
  an exact match on `pandoc --version`'s first line.
- Editor title button *Word Preview*: own icon (`media/preview-{light,dark}.svg`, the diamond + a magnifier)
  instead of `$(preview)`, which looked like VS Code's Markdown preview (`1a3da17`). The maintainer's VS Code
  still had extension 0.18.0, hence "no button": the button exists since 0.20.0.
- CI (dispatched by hand: `ci.yml` runs on push only for `main`): first run red on `test:odf-validate`, plain
  Pandoc case: Pandoc 3.14's own `reference.odt` is schema-invalid (`style:writing-mode` on
  `style:text-properties`); that case dropped (never shipped, rule 7), CLI cases still at zero errors.
- Local: Pandoc 3.14 in `%LOCALAPPDATA%\Programs\pandoc-3.14\pandoc-3.14` (prepend to PATH to test); the
  extension tests 93/95 locally (the 2 known Windows provisioner failures). A windowless `WINWORD.EXE` started
  2026-12-11 21:43 (not this session) is still running; left alone. With it running, the spike's Word hung
  without output (killed, PID of this session only): close that old Word before rerunning `word-edits.ps1`.
- Release: done (see above).

### VS Code preview: named after its `.docx`, with two buttons and a right-click menu

Asked by the maintainer (`cdbc61e`, CI green): the tab and a bar above the page say `notes.docx`, with *Create Word
document* (the usual export) and *Copy for Word* (whole document; `Previewer.copy` in `preview-engine.mjs`, shared
with the site's copy by `clipboardRequest`). Seen in a real VS Code 1.150, in English and French: both buttons
work. The copy was read back from the clipboard, not pasted into Word. Goes out with 0.22.0. A right-click on
the preview's tab or page opens an *md2nativedocx* menu (`64b01f7`); the tab's menu was tried in a real VS Code
(export and copy), the page's was not.

### Released 2026-12-12 (evening): extension 0.22.0, cli 0.14.0

npm (`publish.yml`): core 0.12.0, pandoc-filter 0.13.0, pptx 0.11.0, cli 0.14.0, `md2nativedocx` 0.14.0, mcp 0.10.0.
Extension 0.22.0 on the Marketplace and Open VSX, tag `vscode-v0.22.0`, GitHub release with the `.vsix`. The run took
15 minutes, npm having held the alias about 10 minutes in validation: the workflow's wait for each package is 10
minutes, so a longer review would fail the run after the publication, not before.

### Full round trip (V3, TODO §5.4): ADR 0015 accepted, D2 and D3 done

The maintainer accepted D1 to D5 as recommended. Done: labels named after their arrow in the core's output (D2), and
a box or an arrow deleted in Word no longer costs the diagram, what is left loose being counted (D3, `looseEnds`).
Checked in real Word: the spike's eight edits and six harder ones, in DrawingML and VML.

**The merge is done (D1, D5), released 2026-12-13** (`a92cb96`: cli and `md2nativedocx` 0.15.0, mcp 0.10.1, extension
0.23.0 on the Marketplace and Open VSX, tag `vscode-v0.23.0`, GitHub release with the `.vsix`)**:** `md2nativedocx edited.docx --merge-into notes.md -o merged.md`, and *Merge
Word Edits into the Original Markdown* in VS Code (right-click on a `.docx`, shown as a comparison). How it works, what was
checked and its limits: ADR 0015. Code in `packages/cli/src/merge/` (`word-merge.mjs` is the entry), the reader's `merge`
option in `word-markdown.mjs`. D4 done and released the same day (`6806479`: cli and `md2nativedocx` 0.16.0, mcp 0.10.2, extension 0.23.1, which also fixes a box inserted in a SmartArt merged as an arrow to itself): `--no-smartart`
in the CLI. **Grid tables merged cell by cell** (released 2026-12-13, `1cee4fb`: cli and `md2nativedocx` 0.17.0, mcp 0.10.3, extension 0.24.0): a diagram in a cell gets
Word's edits, and a text edited in such a table no longer breaks it (a defect of 0.23.0 and 0.23.1). ADR 0015.
**Columns, and pipe tables merged cell by cell** (cli and `md2nativedocx` 0.18.0, mcp 0.10.4, extension 0.25.0,
2026-12-13): columns added, deleted or moved in Word are carried, alignment included (it could pass to the
neighbouring column without a warning up to 0.24.0). Tables with merged cells since 2026-12-29 (`span-table.mjs`). Left, reported: tables drawn with spaces.

## Session 2026-12-11: output names, usage figures, `npx md2nativedocx`

All on `main` (branch `feat/output-names` kept level with it), CI green, nothing left local.
- **Exports named after their source** with date and time, never over a file: site (one *Download* button, names
  as Word names a new document), Word add-in (*Save as .md*), Obsidian, VS Code (setting `timestampExports`).
  **Released 2026-12-11** (`21a5d6d`): extension 0.19.0 on the Marketplace and Open VSX (tag `vscode-v0.19.0`,
  GitHub release with the `.vsix`), Obsidian 0.1.2 (tag `0.1.2`, `obsidian-release.yml`); site and add-in were
  already live by the Pages deploy of `514bfe5`. CLI and core unchanged (no npm release).
- **Usage figures** (`scripts/stats.mjs`, `.github/workflows/stats.yml`, daily at 06:17 UTC): npm, Marketplace
  (publisher report day by day: installs, uninstalls, page views), Open VSX, GitHub (dated stars, traffic kept
  day by day beyond GitHub's 14 days, with sources), Obsidian; robots set apart. History and dashboard on the
  orphan branch `stats`, never on `main`. Secrets set by the maintainer on 2026-12-11: `GH_TRAFFIC_TOKEN`
  (fine-grained, this repository, *Administration: read*, expires 2027-12-11) and `VSCE_STATS_PAT` (Azure DevOps,
  *Marketplace: read* only, expires 2027-11-24; read-only proved enough). First full run green: 30 days,
  +33 / −3 installs, 98 page views; 14 days, 22 views, 2 664 clones.
- **Unscoped npm package `md2nativedocx` 0.12.0** (`packages/cli/alias`, outside the workspaces since the
  extension uses that name there): only loads the CLI's entry file, pinned to the same version, so
  `npx md2nativedocx` works and the name cannot be squatted. First version published by hand by the maintainer;
  trusted publisher set (publish.yml, environment `npm-publish`, *Allow npm publish*); later versions go out with
  the CLI in `publish.yml`. A CLI test fails if its version and the alias's drift (release step 2 below).
  Not reserved on purpose: other names (npm already refuses punctuation/case variants; placeholder packages
  break npm's policy).
- **Open decisions (TODO §1):** npm staged publishing; Search Console and Bing Webmaster.

## Session 2026-12-10: live preview, branch `feat/live-preview`

Asked by the maintainer on 2026-12-05 and forgotten until today: a live Word preview on the site, both ways.
**Merged into `main` (`3feeac3`) and live on md2nativedocx.com** the same day, the maintainer having approved
`frame-src 'self'` and everything else; CI, CodeQL and Pages green.
- `packages/clipboard`: `fragmentToSvg` (SVG twin of the VML converter, shared reading in
  `fragment-reading.ts`) and `smartArtToSvg` (SmartArt from the core's `dsp:drawing`, theme colours of
  `reference.docx` in `drawingml-colour.ts`). Checked against Word's PDF export: shapes, arrowheads,
  chain/tree/mind-map SmartArt match; Word lays cycles and timelines out again itself (noted in the page).
- `packages/web`: `preview-engine.mjs` (sections redrawn alone while typing: 50-150 ms on the 143 000-char
  manual; whole document in one read when footnotes, citations or cross-references need it, at a pause),
  `preview-sections.mjs`, `live-preview.mjs` (Markdown / side by side / preview, sync both ways),
  `preview.html` frame with its own CSP (no script, no request); the pages' CSP gains `frame-src 'self'`.
  Checked in headless Chrome: preview in ~0.5 s, typing shown in ~0.5 s, click in preview moves the caret.
- Zoom defect fixed (`pageFit`): measured, the zoom was uniform, but a Letter page fitted into a 425 px frame
  (1280 px screen) went down to 0.49, body text ~7 px. Now zoomed out to 0.75 at most, then the page gets
  narrower (margins in proportion) and the text wraps again; diagrams shrink with it. Tests:
  `test/preview-sections.test.mjs` (splitting, `needsWholeDocument`, `pageFit`) and a preview step in
  `scripts/smoke.mjs` (sections kept, SVG diagrams, nothing outside, whole reading with notes).
- **2026-12-11, branch `fix/preview-fidelity`:** the live site driven headless in Edge (DevTools protocol) and
  Firefox 162 (WebDriver BiDi): engine ready in 2-3 s, preview in ~0.5 s, typing shown in ~0.3 s in both.
  Five flowcharts (the site's French examples and the smoke fixture) compared with Word's PDF export: at
  100 % the preview matches Word in both browsers, elbow connectors and edge labels included; the two defects
  noted on 2026-12-10 (`bentConnector3` drawn straight, « oui » on a box) did not reproduce. What did: in the
  side-by-side view the page was shrunk with CSS `zoom`, under which both browsers laid out shape text in a
  box narrower than the shrunk shape ("Demande de fusion" on two lines, bold lost at that size). The page is
  now shrunk by `transform: scale()` (`fit()` in `live-preview.mjs`, `--page-zoom` in `preview.css`), the
  height it no longer takes given back by a negative bottom margin; checked in both browsers: every shape
  text on one line as in Word, no horizontal scroll, 32 px under the page as before.
- **2026-12-11, branch `feat/vscode-preview` (merged into `main`): the same preview in VS Code** (UX_SPEC
  Phase 2.5, released in extension 0.20.0). *Open Word Preview to the Side* (title-bar button, menu,
  palette) on `.md`/`.qmd`/`.mmd`. The site's engine is now asynchronous (`readRequest`/`readResult` in
  `engine.mjs`) so the extension gives it the Pandoc program (`previewPandoc.ts`: argument array, always
  `--sandbox` + `MD2NATIVEDOCX_SANDBOX=1`, unknown options refused); the page side moved to
  `packages/web/src/preview-page.mjs`, shared by `live-preview.mjs` and the webview script
  (`packages/vscode-extension/preview/webview.mjs`), all built into `dist/preview/` by
  `scripts/bundle-preview.mjs`. Checked in a real VS Code 1.150 driven over DevTools (isolated profile): ~1.1 s
  first drawing with Pandoc 3.1.3, ~0.2 s per keystroke, SmartArt/PlantUML/callouts/notes, click → caret;
  site re-checked headless (0.84 s first preview, 0.22 s edit). Extension-host suite 17/17 after fixing five
  export tests stale since 0.19.0's timestamped names (the suite is not in CI).
- **Found while checking, not fixed (TODO §4, "Aperçu en direct"):** on a 100 % (DPR 1) screen, the page shrunk
  by `transform: scale(0.75)` loses word spaces and bold in body text (site and VS Code). Maintainer decision
  2026-12-11: keep Word's line breaks; the text stays as it is. The front-matter title block (title, subtitle, authors, date,
  abstract) is now shown, checked against Word's PDF (branch `fix/preview-title`).
- **Released 2026-12-11: extension 0.20.0** (Marketplace, Open VSX, tag `vscode-v0.20.0`, GitHub release with the
  `.vsix`): the live preview, its title block (seen in a real VS Code 1.150), and the preview reopened when VS Code
  starts again (`WordPreview.serializer`, activation `onWebviewPanel:md2nativedocx.preview`; checked after a reload
  and after a full quit and restart). Nothing on npm: cli and core unchanged.
- **Next:** Safari via a relative; the Pandoc upgrade of the CLI and the extension (TODO §2bis), which also fixes
  "Abstract" in their `.docx`. The Word store stays with the maintainer
  (TODO item 0).
- **Released 2026-12-10:** cli 0.12.0 and mcp 0.9.1 on npm (publish.yml), extension 0.18.0 on the Marketplace and
  Open VSX (tag `vscode-v0.18.0`, GitHub release with the `.vsix`): the way back from a `.docx` file. Core,
  pandoc-filter and pptx unchanged (README edits only, not republished).
- **Obsidian submitted 2026-12-10** at community.obsidian.md (maintainer signed in, agent filled the form). The
  directory refused the ID `md2nativedocx` (lowercase letters and hyphens only): ID now `md-to-native-docx`,
  release `0.1.1`. Entry in **draft**, review of 0.1.1 pending; its *Publish* button makes it public once the
  review passes. Known risk, accepted by the maintainer: the policy against plugins that "install their
  dependencies" may catch the pinned `pandoc.wasm` download. The page shows `vscode-v0.18.0` as "current
  release" (it reads the repository's latest); the review itself took 0.1.1.

## Session 2026-12-09

All pushed. Done:
- **READMEs** (root, extension, CLI, core, filter, Obsidian) lead with the whole Markdown ⇄ native Word
  field (fields, citations, revisions, callouts, way back), diagrams one section among others.
- **Word → Markdown from a file**: the add-in's engine moved `packages/web/src/word-*.mjs` →
  `packages/cli/src/word/` (site and add-in import it from there; shared `stored-zip.mjs`). New counted ZIP
  reader `word/docx-file.mjs` (ADR 0014 §B, zlib `maxOutputLength`), `docxToMarkdown()` exported by the
  CLI, `md2nativedocx doc.docx -o doc.md [--allow-large-input]`. CI green on it.
- **VS Code**: right-click a `.docx` → *Open Word Document as Markdown* (untitled editor, nothing
  overwritten, modal above 50 MB). Extension-host suite runs on Windows with `npx vscode-test` (the npm
  script skips without DISPLAY); run `node scripts/bundle-cli.mjs` first, the extension uses `dist/vendor`.
  Only the pptx test fails there, intermittently (Windows `rmSync` lock). Not released yet (CHANGELOG
  *Unreleased*).

Open, in order:
1. **Obsidian publication** (decided 2026-12-09: in the monorepo, not a dedicated repo, since Obsidian reviews
   the source on GitHub and the plugin imports the site's engine and the core). Root `manifest.json` +
   `versions.json`, network disclosure in the root README, `obsidian-release.yml` on a bare `x.y.z` tag
   (never marked latest). Released and submitted (0.1.1, above). Before any site `pandoc.wasm` bump: versioned engine path (TODO §5.3), or installed plugins break.
2. ~~First Pandoc that keeps the `_Ref_md2n_*` bookmarks on the way back~~: **3.8.3** (jgm/pandoc#11296;
   3.8.2.1 drops them), found 2026-12-09 by bisecting official binaries. Minimum not raised. No longer
   matters since 2026-12-19: `withCaptionLinks` (`word-crossrefs.mjs`) makes every version keep them.
3. ~~Release (extension 0.18.0, cli minor)~~: done 2026-12-10 at the maintainer's request, before the manual check
   in real Word/VS Code, which is still worth doing.
4. ~~Site `.docx` drop~~: done 2026-12-09. One platform-free reader (`docx-file.mjs`), inflater injected (zlib in
   Node, `DecompressionStream` in the site's worker, counted per chunk); open or drop a `.docx`, its Markdown lands
   in the editor with the way-back notes underneath (`packages/web/src/way-back-notes.mjs`, now shared with the
   add-in). Checked in headless Chrome. Goes live with the next Pages deploy from `main`.
5. Then TODO order: Obsidian `[[#heading]]` as Word cross-references, images on the way back (palier 3).


- `main` is green (CI, CodeQL, Pages) since `6149cbe` (2026-12-05). It had been red since 08:45 that
  day: a spell-check fix reached `main` without the commit creating `documentLanguage.mjs`; the branch
  merge fixed it, then `6149cbe` fixed the two failures that had been hidden behind it (a postprocess
  test fixture without `word/settings.xml`, and the `git-graph` visual baseline moved by `a8691c0`).
- **`feat/word-addin-spikes` is merged into `main` as it goes** (last merge `f8f438d`, green). **CI does
  not run on this branch** (`ci.yml`: pushes to `main` and `release/**`, PRs): run the tests locally before
  each merge, then watch CI on `main`. On this Windows machine, run them with
  `npm_config_script_shell=bash` (cmd.exe does not expand the test globs); 2
  extension tests (Git Bash's `tar`) always fail here, and Node 20's coverage report makes core exit 1
  with every test passing: anything else is real.

## Versions and releases

Latest release: 2026-12-19, see the top of this file.

How a release is run:

1. Check the changelog's *Unreleased* against `git log <last tag>..` before cutting.
2. Bump the versions and the exact internal pins (`core` in pandoc-filter, pptx and mcp;
   pandoc-filter and pptx in cli; `cli` in mcp, the extension and `packages/cli/alias`, the unscoped
   `md2nativedocx` package, whose own version is the CLI's: a test of the CLI fails otherwise), then
   `npm install --package-lock-only` from a clean lockfile. Wait for CI.
3. npm: `.github/workflows/publish.yml` (`workflow_dispatch`, dry run first), trusted publishing
   (OIDC), no npm token anywhere.
4. Extension: `git tag vscode-vX.Y.Z && git push origin vscode-vX.Y.Z`. `extension-release.yml` builds the
   `.vsix` from the tag, attests it with its SBOM, and creates the GitHub release with the `.vsix`, the SBOM and
   `md2nativedocx-skill.zip` (the site links both through `releases/latest`), its notes being the changelog's section.
5. Publish that same file, never a local build, with the tokens of `.env`:
   `gh release download vscode-vX.Y.Z -p '*.vsix'`, `gh attestation verify md2nativedocx-X.Y.Z.vsix --repo nicolasbridelance/md2nativedocx`,
   then `npx vsce publish --packagePath md2nativedocx-X.Y.Z.vsix` and `npx ovsx@1.4.0 publish md2nativedocx-X.Y.Z.vsix`.

## Current priority: the Word add-in, until it is beyond reproach, then PowerPoint

Decided 2026-12-04/05 (`TODO.md` item 0, `docs/specs/UX_SPEC.md` Part 2). The test for every choice:
*could a user believe this is a built-in Word feature?* After Word: a PowerPoint add-in (it reuses
`packages/pptx` and the pane code; keep the pane code shared). Visio: not now. Excel: no.

Done on 2026-12-05, each checked by real clicks in Word 16.0.20625:

- **A paste takes the destination document's language** (`d703a07`). Pasting into a French document
  gave a table and SmartArt checked in English (Word bakes the package's `en-US` default into imported
  styles). The pane reads the destination's default-style / `docDefaults` language from `getOoxml()`
  (`src/destination-language.mjs`) and converts with the engine's new `destinationLang` option.
- **Alternative text on every diagram** (`1653e85`, core, decided with the maintainer): `wp:docPr`
  `descr`/`title` from Mermaid's `accDescr`/`accTitle`, else the title and labels in drawing order
  (`packages/core/src/translator/alt-text.ts`). Word's accessibility checker no longer reports
  "Missing alternative text". Same text on `.odt` as the group's `svg:title`/`svg:desc`; on `.pptx` the diagram's shapes form one group carrying it (checked in PowerPoint).
- **Neutral pane** (`2f6b16d`, decided with the maintainer): no violet in the pane (welcome card on the
  neutral surface, accent blue for spinner and progress), 4 px corners, drawn thumbs instead of emoji.
  Before/after: `packages/word-addin/icon-sheet/volet/volet-neutre-avant-apres.png` (gitignored folder).
- Feedback link clicked in Word: opens the prefilled issue in the default browser (`7a8a5f8`).
- Word's search box (Alt+Q) does not find the add-in's buttons when it is sideloaded in developer mode.

Still open for the add-in (`TODO.md` item 0): ribbon captures in the Colorful and Black themes at
100/150 % (the maintainer's account theme); Alt+Q and the ribbon group with an add-in installed by
"Upload my add-in" or by an admin; Word on the web for "Open"; store submission (domain
`md2nativedocx.com`, Partner Center account, listing screenshots); a `.mcpb` for Claude Desktop.
Partner Center: enrolled as Ennead Studio, company verification refused, support request open (2026-12-25,
`docs/store/appsource.md`). Meanwhile the site's add-in page
installs it from its manifest: Word on the web, Mac (`wef` folder), Windows (registry value under
`WEF\Developer`, checked on this machine: Word lists it, Home > Add-ins > md2nativedocx at each start) and
an organization's Microsoft 365 administrator.

Noticed, not yet looked into: edge labels inside shape drawings ("oui", "identifiants") get Word's
blue double underline.

Paused behind the add-in: Mermaid conformance stage 2 (407/407, rare types left), then real usage
feedback, new PlantUML types, draw.io, ODF phase 2.

## Driving Word from this machine

- `npm run dev -w packages/word-addin` (https://localhost:3000; it serves `/word/` from
  `packages/word-addin/dist` and the rest, `worker.js` included, from `packages/web/dist`). After an
  engine or core change, rebuild the worker: `npm run build:site -w packages/web`, or, if `web/dist` is
  locked, esbuild `src/worker.mjs` to `dist/worker.js` alone. At handover a stray `python -m http.server
  8765` started in `packages/web/dist` by an earlier session still held that folder.
- Start Word with `WINWORD.EXE /w`; Home > Compléments > md2nativedocx at every start (dev sideload);
  real mouse clicks (`SetCursorPos` + `mouse_event`), captures with `CopyFromScreen`; Word COM for
  state (languages, `AlternativeText`, styles). F5 after a click in the pane reloads it.
- A `.docx` from the CLI opens in **compatibility mode** (no `w:compat`, R4.2 not adopted): Word's
  accessibility checker does not run there. New argument for R4.2, the maintainer's call.

## LibreOffice / ODF

- Phase 0 closed by ADR 0013; phase 1 (flowcharts to `.odt`) done and published. Pandoc writes the
  `.odt`, nothing touches it afterwards.
- Next: phase 2 as a measurement only, later door B (a LibreOffice extension rendering Mermaid when a
  `.md` is opened; upstream WONTFIX bug 172530). Hold the comment on bug 172531 until there is something
  to show.

## Health (2026-12-05)

- CI on `main` green on Linux, macOS, Windows, visual included (an `odfvalidator` download hit HTTP 429
  once: transient, rerun). Locally on the branch: core 1232 + fuzz 13, web 142, word-addin 34, pptx 28,
  clipboard 15, pandoc-filter 16, mcp 8; typecheck and lint clean. Open XML validator on a CLI `.docx`:
  the 13 known Pandoc errors only.
- Local Windows quirks: npm test scripts using globs fail under `cmd` (run `node --test` from bash with
  `shopt -s globstar`); no `pandoc` on `PATH`. (The CLI tests no longer need `zip`: since 2026-12-15 they
  write their archives with adm-zip.) CI is the reference.

## Waiting for the maintainer

- Merge `feat/word-addin-spikes` into `main` (or let the next session do it after the CLI tests).
- R4.2 (compatibility mode) in the light of the accessibility checker.
- Add-in: theme captures; Partner Center company verification (`docs/store/appsource.md`).
- npm: require 2FA on the packages; check the old classic token is revoked.
- Real PlantUML and Mermaid diagrams of your own to try.

## Related repository

`md2nativedocx-agent-benchmark` (sibling folder) measures whether an AI agent produces a better DOCX
with this engine than without. Only what it asks of the engine is tracked here (`TODO.md`, « Retours
du benchmark agents »).

## Conventions worth remembering

- Commit each finished unit and **push** it (a stale CI badge once came from unpushed commits).
- "Word won't open the file": run `scripts/oxml-validator` before comparing XML by hand. Same for ODF
  with `npm run test:odf-validate`: LibreOffice tolerates invalid files. PowerPoint is stricter than
  the validator: bisect with real opens there.
- Render and look at the image, in real Word for a `.docx`; unit tests on XML miss blank, broken or
  overlapping renders.
- **LibreOffice checks need no human.** Headless `soffice`/`soffice-26.2` renders to PDF/PNG, and the
  system Python (`python3-uno`) drives LibreOffice through UNO
  (`docs/adr/spikes/spike-odf-connector/move-b.py`). Only a real mouse drag needs the maintainer.
- A new SmartArt mapping is done only once the maintainer has opened a `smartart-vNN-*` file in real
  Word (add a CHECKLIST round).
- Licences: the project stays 100 % CC0, third-party code is read and reinterpreted, never copied or
  translated. Check before shipping any third-party file; Word-made samples (`handmade_samples/`,
  gitignored) are read for structure only, never committed.
- Escalate before touching `packages/core`'s public API, adding a dependency, `.devcontainer/`,
  `.vscode/`, `ci.yml`, a security rule or a licence question (`AGENTS.md`).

## Where to look

| Need | File |
|---|---|
| Open work and order of work | `TODO.md` |
| What each Mermaid type becomes | `docs/coverage.md` |
| Mermaid conformance | `test-corpus/mermaid-official/`, `tools/mermaid-differential/` |
| ODF | `docs/specs/05-libreoffice-odf-spec.md`, ADR 0013, `docs/adr/spikes/spike-odf-*` |
| Rules, conventions, escalation | `AGENTS.md`, `TESTING.md` |
| Compliance and security | `docs/compliance/`, `SECURITY.md` |
| Product intent (French) | `docs/specs/cahier_des_charges.md` |
| What comes after V1 | `docs/specs/01-v2-engine-spec.md`, `03-v3-…`, `04-roadmap-…`, ADR 0012 |
| Decisions | `docs/adr/` (0006 SmartArt corruption, 0010 pptx, 0011 charts, 0012 evolution, 0013 ODF) |
| Bundled Word template | `packages/cli/assets/README.md`, `packages/cli/reference-docx-src/` |
| Real-Word verification log | `test-corpus/word-verification/CHECKLIST.md` |
| Word add-in | `packages/word-addin/`, `docs/specs/UX_SPEC.md` Part 2, ADR 0008 |
| Skill for AI agents | `plugin/skills/md2nativedocx/SKILL.md`, `.claude-plugin/marketplace.json` |
| Closed work, incidents, old TODO | `docs/history/` |
