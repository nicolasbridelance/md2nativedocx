# md2nativedocx — Markdown to native Word, and back

[![CI](https://github.com/nicolasbridelance/md2nativedocx/actions/workflows/ci.yml/badge.svg)](https://github.com/nicolasbridelance/md2nativedocx/actions/workflows/ci.yml)
[![CodeQL](https://github.com/nicolasbridelance/md2nativedocx/actions/workflows/codeql.yml/badge.svg)](https://github.com/nicolasbridelance/md2nativedocx/actions/workflows/codeql.yml)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/nicolasbridelance/md2nativedocx/badge)](https://scorecard.dev/viewer/?uri=github.com/nicolasbridelance/md2nativedocx)
[![OpenSSF Best Practices](https://www.bestpractices.dev/projects/19109/badge)](https://www.bestpractices.dev/projects/19109)
[![VS Code Marketplace](https://img.shields.io/badge/VS%20Code%20Marketplace-install-007ACC?logo=visualstudiocode&logoColor=white)](https://marketplace.visualstudio.com/items?itemName=md2nativedocx.md2nativedocx)
[![Open VSX](https://img.shields.io/open-vsx/v/md2nativedocx/md2nativedocx?label=Open%20VSX&logo=eclipseide)](https://open-vsx.org/extension/md2nativedocx/md2nativedocx)
[![License: CC0-1.0](https://img.shields.io/badge/license-CC0--1.0-lightgrey)](LICENSE)

**Write in Markdown. Hand over a Word document that is Word through and through: every part of it is the
Word feature someone would have used by hand, so the people who receive it can keep working on it in Word.**

**Free and open source, in the public domain (CC0). Converted on your own computer: no account, no upload, no
analytics.** Check it: load [the converter](https://md2nativedocx.com/), turn off your network, it still converts.
For IT, security and legal teams: [Enterprise](https://md2nativedocx.com/enterprise/).

Most converters stop at "the text is there". A heading looks like a heading, but the table of figures is
empty; a diagram is a picture; "see Figure 3" is typed text that goes wrong as soon as a figure moves; a
reviewer's remark is a line in brackets. `md2nativedocx` goes further: it writes each thing **natively**.

| You write in Markdown | The reader gets in Word |
|---|---|
| `# Headings`, lists, **bold**, footnotes | Word's heading and list styles, the Navigation Pane, real footnotes |
| `--toc`, `lof: true`, `lot: true` | A table of contents titled in the document's language, and Word's tables of figures and of tables, already filled in |
| Tables | Word tables across the full text width, columns in proportion to the dashes of the `\|---\|` line, header row repeated on every page; optionally on their own landscape page |
| `$E = mc^2$`, `$$…$$`, `\(…\)`, `\[…\]`, ` ```math ` | Word equations you edit with Word's equation editor |
| ` ```mermaid `, ` ```plantuml ` | Shapes with attached connectors, **SmartArt**, or **Word charts** with *Edit Data*, never a picture |
| `![Plan](plan.png){#fig:plan}`, `: Costs {#tbl:costs}` | Numbered captions in Word's own caption fields; *Insert Table of Figures* lists them |
| `@fig:plan`, `[-@tbl:costs]` | Cross-references Word renumbers (F9) and follows (Ctrl+click) |
| `[@smith2020]` with a `.bib` and a `.csl` | Formatted citations and a bibliography, in the citation style you name |
| `{++added++}` `{--removed--}` `{>>remark<<}` | **Tracked changes and comments**: Accept, Reject and Reply in Word's Review tab |
| `> [!WARNING]`, Obsidian and Quarto callouts | A coloured box with its title, in table styles you restyle from Word's *Table Design* |
| Front matter `title`, `author`, `date`, `lang` | The title block, the document properties, and the language Word checks spelling in; right to left for Arabic, Hebrew, Persian |
| Front matter `headertext`, `footertext`, `page-numbering: "1 / 1"`, `titlepage: true` | A header and footer with real page fields ("Page 2 of 4"), and the title alone on page 1: Pandoc's own keys, so the same Markdown gives the same PDF |
| Your company's `.docx` template | Its styles, fonts, colours, headers and footers; or page size, margins and fonts set in options |

What the converter writes is checked against the schema Word itself enforces, with Microsoft's own Open XML
SDK: on sample documents at every change, and on each of your exports in VS Code. And the road goes **both ways**: the Word add-in turns a Word document, or a selection, back into
Markdown, its revisions into CriticMarkup and its diagrams into their Mermaid or PlantUML source, as you wrote it.

**Try it in your browser, nothing to install:** <https://md2nativedocx.com/>. The conversion runs in the
page; your text is never sent anywhere.

![In real Word: a network diagram exported by md2nativedocx is edited (a label retyped, a box moved, its arrow follows), a SmartArt cycle is restyled with a new palette and a 3D style, then a carousel of other diagram types, each tagged SmartArt, Word chart or Word shapes](docs/showcase/wow.gif)

[Try the two edits in Word with the original Markdown and sample documents](docs/showcase/README.md).

*Diagrams are where the difference shows most: filmed in real Word, a Mermaid diagram edited like a drawing,
a SmartArt restyled from Word's own tab.*

## Where you write, where it goes

| Where you write | Use | Gives |
|---|---|---|
| Anywhere, no install | [md2nativedocx.com](https://md2nativedocx.com/) | `.docx`, `.odt`, `.pptx`, PDF or print, or *Copy for Word* to paste into an open document |
| VS Code, VSCodium, Cursor, Windsurf | [Extension](packages/vscode-extension/README.md) ([Marketplace](https://marketplace.visualstudio.com/items?itemName=md2nativedocx.md2nativedocx), [Open VSX](https://open-vsx.org/extension/md2nativedocx/md2nativedocx)) | One click per file or per diagram, a Word preview that follows your typing; Pandoc downloaded for you |
| Obsidian | [Plugin](packages/obsidian/README.md) ([Obsidian's plugin directory](https://community.obsidian.md/plugins/md-to-native-docx)) | A note, its embeds, images and callouts, to `.docx` or `.odt` |
| Scripts, CI, build tools | [CLI and `convert()`](packages/cli/README.md) (`@md2nativedocx/cli` on npm) | `md2nativedocx report.md -o report.docx` |
| An AI assistant | [MCP server](packages/mcp/README.md), [skill for coding agents](plugin/README.md) | The agent writes Markdown, the person gets an editable Word file |
| Word itself | Word add-in ([install it from its manifest](https://md2nativedocx.com/word-add-in/); Microsoft's store in preparation) | Paste Markdown as Word, copy Word as Markdown, save a document as `.md` |
| A `.docx` you received | [md2nativedocx.com](https://md2nativedocx.com/) (open or drop it on the editor), VS Code (right-click, *Open Word Document as Markdown*) or CLI (`md2nativedocx report.docx -o report.md`) | The way back: Markdown, with its revisions, comments, pictures and diagrams (on the site, the pictures come in a `.zip` with the Markdown). For a passage only, copy it in Word and paste it on the site, or use *Paste Word as Markdown* in VS Code |
| An existing Pandoc pipeline | [Lua filter](packages/pandoc-filter/README.md) | The diagrams, callouts, captions, cross-references and citations, in your own `pandoc` call |

Every one of them reads Markdown; the site, VS Code and the CLI also open Quarto (`.qmd`), R Markdown (`.Rmd`) and a
file holding a single diagram (`.mmd`, `.mermaid`, `.puml`, `.plantuml`).

## Diagrams: real Word objects

You (or an AI assistant) write a report with Mermaid diagrams in it; the people who receive it work in Word.
Elsewhere, every diagram arrives as a **picture**: to fix a typo in one box, someone has to find the source,
install the tooling, re-export and paste the image again. In practice nobody does, and the diagram goes
stale. Here:

- **Fix a diagram like any Word drawing:** click a box, retype its label, drag it; the arrows stay attached.
- **Match the company look:** recolour any shape; flowcharts and SmartArt follow the document theme's colours,
  and SmartArt restyles from Word's own SmartArt Design tab.
- **Update a chart's numbers:** pie, bar/line and radar charts become Word charts with *Edit Data*.
- **Grow an org chart or a process:** processes, cycles, org charts, mindmaps, timelines and kanban boards
  become SmartArt, so adding a step or a branch is one click in Word.
- **Accessible:** each diagram carries alternative text, from its own `accTitle`/`accDescr` or its labels.

**All 32 Mermaid diagram types** are covered: flowchart, sequence, class, state, ER, Gantt, pie, mindmap,
timeline, journey, git graph, quadrant, requirement, C4, sankey, xychart, block, packet, kanban,
architecture, radar, treemap, venn, ishikawa, wardley, cynefin, treeView, event modeling, ZenUML, agentflow,
use case and railroad (EBNF, ABNF, PEG). **PlantUML** too (` ```plantuml ` or ` ```puml `): sequence, class, object,
entity-relationship, state, activity (both syntaxes), use case, component, deployment, mind map, WBS, Gantt, EBNF and
JSON diagrams. Anything not understood gets a clear note in the document and a warning,
never a silently wrong guess.

| What the person receiving the document can do in Word | Diagram pasted as an image | **md2nativedocx** |
|---|---|---|
| Change a label, move or delete a box | ❌ Re-export from the source | ✅ Directly, every node and edge is a shape |
| Arrows follow when a box moves | ❌ | ✅ Connectors are attached to the shapes |
| Recolour to the corporate theme | ❌ | ✅ Any shape; flowcharts and SmartArt follow the theme |
| Change a chart's figures | ❌ | ✅ *Edit Data* on native charts |
| Text stays sharp and searchable | ~ Depends on resolution | ✅ Real text, real vector shapes |
| Layout faithful to the Mermaid preview | ✅ | ✅ Same layout engine (Dagre) |

![All supported Mermaid diagram types, each exported to native Word shapes](docs/showcase/preview.png)

*Same Mermaid source, two outputs: **left, rendered by Mermaid.js** (a picture); **right, md2nativedocx**
(native, editable Word shapes, rendered here with LibreOffice). Regenerate with `scripts/build-showcase.py`.*

![Mermaid diagrams exported as native Word SmartArt: a process keeping its node shapes, a cycle, an org chart, a mindmap, a timeline, a kanban board, and one process in four looks](docs/showcase/smartart.png)

*Native Word SmartArt: add a step or a branch from Word's Text Pane, switch layout or restyle from the
SmartArt Design tab. Regenerate with `scripts/build-smartart-showcase.py`.*

What each type becomes, under which conditions, and what was ruled out: [`docs/coverage.md`](docs/coverage.md).
Flowchart syntax coverage: [`docs/markdown-mermaid-compliance-table.md`](docs/markdown-mermaid-compliance-table.md).

## The review cycle, in Word's own terms

A document rarely goes out once. Someone reads it in Word, suggests changes, comments, and it comes back.

- **Out:** CriticMarkup in the Markdown (`{++…++}`, `{--…--}`, `{~~old~>new~~}`, `{>>…<<}`, `{==…==}`) becomes
  revisions and comments in Word, with their author (`revision-author:` or `author:`) and date. Accept All and
  Reject All give the two versions of the text. In LibreOffice, real tracked changes too.
- **Back:** `md2nativedocx reviewed.docx -o reviewed.md`, the `.docx` dropped on the site, or in the Word add-in *Copy as Markdown* and
  *Save as .md*, turn the reviewer's tracked changes and
  comments into CriticMarkup, callouts back into `> [!NOTE]`, captions and cross-references back into
  `{#fig:x}` and `@fig:x`, and the diagrams md2nativedocx wrote (flowcharts, SmartArt, charts) back into
  their Mermaid source. The Markdown that comes back converts to the same document again.
- **Back into your own file:** `md2nativedocx reviewed.docx --merge-into report.md -o merged.md`, or *Merge Word
  Edits into the Original Markdown* in VS Code, carries only the edits: the rest of `report.md`, Mermaid sources
  included, stays as you wrote it, and what cannot be carried is listed.

## Other formats

- **LibreOffice (`.odt`):** `md2nativedocx report.md -o report.odt`. The document as Pandoc writes it, with
  callouts, caption and reference fields and real tracked changes; flowcharts as native LibreOffice shapes
  with attached connectors, and the types drawn as
  flowcharts (PlantUML activity, use case and component diagrams, mind maps, agent flows). Other types: a note for now; see
  [`docs/specs/05-libreoffice-odf-spec.md`](docs/specs/05-libreoffice-odf-spec.md).
- **PDF and print:** on [md2nativedocx.com](https://md2nativedocx.com/markdown-to-pdf/), through the browser's own
  print window; or `md2nativedocx report.md -o report.pdf`, printed by the Chrome, Edge or Chromium already
  installed. Selectable text, diagrams as vector graphics; no table of contents, header or footer yet, and images
  are left out, with a warning.
- **PowerPoint (`.pptx`):** `md2nativedocx deck.md -o deck.pptx`, the VS Code extension, the site, the Obsidian plugin or the MCP server:
  the whole document as slides, one per `##`, long sections and tables continued on the next, diagrams as editable shapes
  beside or under their text. A Markdown of diagrams only, or `--diagrams-only`: one slide per diagram, without Pandoc.
- **draw.io (`.drawio`):** `md2nativedocx doc.md -o doc.drawio`, the VS Code extension, the site or the MCP server: one draw.io page per diagram: draw.io's own
  shapes, connectors attached to them, subgraphs as containers that carry their contents. Flowcharts and the
  types drawn as flowcharts (PlantUML activity, use case and component diagrams, mind maps, agent flows),
  class diagrams as draw.io's UML classes, state, ER and sequence diagrams; other types: a note for now ([ADR 0020](docs/adr/0020-drawio-output.md)).
- **From draw.io:** `md2nativedocx schema.drawio -o schema.docx` (or `.odt`), a right-click on the file in VS Code, or
  [the draw.io to Word page](https://md2nativedocx.com/drawio-to-word/) of the site: each page of a draw.io file becomes native,
  editable shapes with attached connectors. draw.io is not needed; pictures are left out and special shapes become
  rectangles, with a warning ([ADR 0017](docs/adr/0017-reading-drawio-files.md)).
- **Copy for Word:** the browser converter puts a whole document on the clipboard, the VS Code extension one
  diagram; either pastes into an open Word document, diagrams as editable shapes.

## Word compatibility, verified, not assumed

A `.docx` can be well-formed XML, render correctly in LibreOffice, and still be a file real Word refuses to
open. `md2nativedocx` is checked against the **exact schema Word enforces**, with Microsoft's own Open XML SDK
(`DocumentFormat.OpenXml.Validation.OpenXmlValidator`): on sample documents at every change of the code, and, in
VS Code, on every export you make. The result goes into the `.log` written next to the document: "0 errors", or the
part, path and description of whatever does not conform. The CLI does the same once it is given the validator
([how](packages/cli/README.md#in-scripts-and-ci)).
Beyond the schema, scripted checks in real Word cover what a schema cannot see: connectors that stay
attached after a move, a 30-page document's pagination, text that fits its shape (see `TESTING.md`).
[`docs/adr/0006-dsp-drawing-fallback-spike.md`](docs/adr/0006-dsp-drawing-fallback-spike.md) tells the
incident that made this a rule: seven rounds of guessing, solved in one pass by the validator.

## How it works

```
Markdown ──► Pandoc: reads the Markdown, writes the .docx (or .odt)
               │
               └─► md2nativedocx Lua filters
                     ├─ diagrams ──► core: parser → layout → Word shapes, SmartArt, charts
                     ├─ callouts, captions and cross-references, citations, CriticMarkup
                     └─ post-processing limited to a written allowlist (AGENTS.md, rule 7)
```

Pandoc, a proven open-source converter, does what it already does well: reading Markdown, tables, lists,
footnotes, math, styles, packaging the file. `md2nativedocx` adds only what Pandoc leaves out: diagram layout
and translation to Word's drawing objects, and the Word fields, revisions and table styles above. No document
leaves the machine: the CLI and the extension run Pandoc locally; the site, the Obsidian plugin and the Word
add-in run it compiled to WebAssembly, in memory.

## Installation

Nothing to install for the [browser converter](https://md2nativedocx.com/) (a recent Chrome, Edge, Firefox
or Safari; it downloads Pandoc's engine once, about 17 MB, and keeps it). It has no settings for
page size, margins or fonts, and leaves out images, except those of a Word document opened there; the extension and
the CLI do both.

The VS Code extension downloads Pandoc for you. The CLI needs **Node.js ≥ 18** and **Pandoc ≥ 3.1.3** on
`PATH`:

```bash
npm install -g @md2nativedocx/cli          # or: npm install --save-dev --save-exact @md2nativedocx/cli
md2nativedocx report.md -o report.docx
md2nativedocx report.md -o report.docx --reference-doc corporate.docx --toc --bibliography refs.bib
```

Without installing anything: `npm exec --yes --package=@md2nativedocx/cli -- md2nativedocx report.md -o report.docx`.
Options, exit codes and what a successful exit does and does not guarantee in CI:
[`packages/cli/README.md`](packages/cli/README.md). To build from a clone: `npm install && npm run build`.

### Skill for AI agents

A skill teaches a coding agent to write Word documents this way, and to fix the diagrams the warnings point
at ([`plugin/`](plugin/README.md); it runs the CLI, so Node.js and Pandoc are needed):

```text
/plugin install md2nativedocx --marketplace nicolasbridelance/md2nativedocx   # Claude Code
codex plugin marketplace add nicolasbridelance/md2nativedocx                  # Codex, then:
codex plugin add md2nativedocx@md2nativedocx
npx skills add nicolasbridelance/md2nativedocx                                # Cursor, Copilot, Gemini CLI…
```

### Obsidian plugin

Exports the current note to `.docx` or `.odt` from the command palette or the file menu: embeds, images,
callouts, highlights, wikilinks and diagrams included. Desktop only for now. Details:
[`packages/obsidian/README.md`](packages/obsidian/README.md).

**Network use.** The plugin's conversion engine is Pandoc compiled to WebAssembly (`pandoc.wasm`, about
64 MB), too large to ship among the three files Obsidian installs. On the first export the plugin asks, then
downloads it **once** from `https://md2nativedocx.com/pandoc/<version>/pandoc.wasm` (the project's own site, where
Pandoc's license and source are served next to it) and checks it against a SHA-256 fingerprint written in
the plugin before running it. The fingerprint is fixed for each plugin version: the plugin never updates
itself or its engine; a new engine comes only with a new plugin release. That download is its only network
access: no telemetry, no account, no analytics. Notes and images are read through Obsidian's vault API and
converted in memory; only the `.docx` or `.odt` you asked for is written, never replacing a file without
asking.

> **Deploying this in a company?** License, dependencies, IT risk analysis, real cost, and a jargon-free
> guide for non-technical readers are in [`docs/compliance/`](docs/compliance/README.md).

> **What the name means.** `md2nativedocx` = **M**ark**d**own **to native docx**. `md` is Markdown, the
> input. *Native* describes the Word output: headings, equations, fields, revisions, shapes, SmartArt and
> charts that Word itself knows how to edit, instead of look-alikes and pictures.

## FAQ

**How is this different from running Pandoc myself?**
Pandoc writes the text, tables, footnotes and equations, and it does that very well; `md2nativedocx` uses it
for exactly that. Pandoc alone leaves a Mermaid block as code, a callout as a quotation, `@fig:x` as plain
text and CriticMarkup as literal brackets. Those are the gaps filled here.

**How do I convert a Mermaid diagram to an editable Word diagram?**
Put it in a ```` ```mermaid ```` block and run `md2nativedocx file.md -o file.docx`, or click *Export to Word*
in VS Code, or paste it into [md2nativedocx.com](https://md2nativedocx.com/mermaid-to-word/). Nothing is
rasterised.

**Can I use my company's Word template?**
Yes: `--reference-doc corporate.docx` (CLI) or `md2nativedocx.referenceDocument` (VS Code). Its styles, fonts,
colours, headers and footers are used (those of the front matter are then left aside, with a warning); diagrams and SmartArt follow its theme colours.

**Does it need Word, a browser or Mermaid CLI installed?**
No. It has its own diagram parser and layout engine, and needs only Pandoc, which the VS Code extension
downloads for you.

**Is the `.docx` valid for real Word?**
What it writes is checked against Word's own schema with Microsoft's Open XML SDK, on every export in VS Code, and
opened in real Word before a release (see above).

## Development

```bash
npm run build        # build all packages
npm run typecheck    # tsc --noEmit, strict
npm run lint         # ESLint + eslint-plugin-security
npm run test         # unit + golden tests
npm run test:fuzz    # property-based tests on the untrusted-input boundary
npm run test:visual  # headless LibreOffice render + pixel-diff (CI)
npm run test:oxml-validate  # schema validation via Microsoft's Open XML SDK (needs the .NET SDK)
```

## Documentation

- `VISION.md`: where the project is heading, and the three principles that guide it.
- `HANDOVER.md`: current state of the project, what shipped, what's verified, what's next.
- `TODO.md` (French): the open backlog, nothing else.
- `docs/coverage.md`: what each diagram type becomes in Word, and why.
- `docs/interfaces.md`: the options, settings and functions one can build on, and what a version number promises about them.
- `docs/manual/` (French): the user manual.
- `docs/specs/cahier_des_charges.md` (French): the **what** and **why** (spec, phases, scope).
- `docs/specs/01-v2-engine-spec.md`, `03-v3-human-editing-roundtrip-spec.md`, `04-roadmap-and-open-decisions.md`:
  direction after the current release, a callable engine, then a Word round trip that keeps edits.
- `AGENTS.md`: the **how** (conventions, non-negotiable security rules).
- `docs/adr/`: architecture decisions (layout engine, Pandoc integration, SmartArt, charts, pptx, ODF…).
- `TESTING.md`: the testing chapters, what each one guarantees, where it lives.
- `docs/compliance/`: license, dependencies, IT risk analysis, non-technical guide.
- `CONTRIBUTING.md`: how to contribute.

## About

md2nativedocx is made by [Ennead Studio](https://ennead-studio.fr/), an independent studio in Versailles,
under the sign of Seshat, the Egyptian goddess of writing and measurement. Like every Ennead project, it is
built with restraint: it runs on your machine, your documents stay with you, and the code is open.

## License

**CC0 1.0 Universal**, public domain. See `LICENSE` for the full legal text.

> Note: Pandoc (GPL-2.0-or-later) is invoked as an external subprocess, never linked into this codebase. In
> the VS Code extension it is downloaded on first export if missing (official, unmodified binary, verified
> by SHA-256, never bundled inside the `.vsix`); the browser converter serves the official `pandoc.wasm`
> with its license and source. See `AGENTS.md` → Licensing.
