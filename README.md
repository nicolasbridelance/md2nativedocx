# md2nativedocx — complete Markdown to Word conversion, with diagrams your readers can edit

[![CI](https://github.com/nicolasbridelance/md2nativedocx/actions/workflows/ci.yml/badge.svg)](https://github.com/nicolasbridelance/md2nativedocx/actions/workflows/ci.yml)
[![CodeQL](https://github.com/nicolasbridelance/md2nativedocx/actions/workflows/codeql.yml/badge.svg)](https://github.com/nicolasbridelance/md2nativedocx/actions/workflows/codeql.yml)
[![VS Code Marketplace](https://img.shields.io/badge/VS%20Code%20Marketplace-install-007ACC?logo=visualstudiocode&logoColor=white)](https://marketplace.visualstudio.com/items?itemName=md2nativedocx.md2nativedocx)
[![Open VSX](https://img.shields.io/open-vsx/v/md2nativedocx/md2nativedocx?label=Open%20VSX&logo=eclipseide)](https://open-vsx.org/extension/md2nativedocx/md2nativedocx)
[![License: CC0-1.0](https://img.shields.io/badge/license-CC0--1.0-lightgrey)](LICENSE)

**A complete Markdown-to-Word converter. The whole document becomes a proper `.docx`, and its Mermaid diagrams
stay editable in Word.**

Headings, tables, lists, footnotes, code, LaTeX math (as Word equations), a table of contents, page size,
margins, fonts and your company's Word template: `md2nativedocx` does everything you expect from a Markdown to
Word converter, on top of Pandoc. What sets it apart is the diagrams.

You (or an AI assistant) write a report, a spec or a proposal in Markdown, with Mermaid diagrams in it. The
people who receive it work in Word. With today's converters, the text arrives fine but every diagram arrives
as a **picture**: to fix a typo in one box, someone has to find the Mermaid source, install the tooling,
re-export and paste the image again. In practice, nobody does, and the diagram goes stale.

`md2nativedocx` converts the whole document to `.docx` and turns every diagram into **real Word objects**,
so the people who own the document after you can change it in Word, without Markdown, Mermaid or you:

- **Fix a diagram in Word, like any drawing:** click a box, retype its label, drag it; the arrows stay attached.
- **Make it match the company look:** recolour any shape as in Word; flowcharts and SmartArt follow the
  document theme's colours, and SmartArt restyles from Word's own SmartArt Design tab.
- **Update a chart's numbers:** pie, bar/line and radar charts become real Word charts with *Edit Data*.
- **Grow an org chart or a process:** processes, cycles, org charts, mindmaps, timelines and kanban boards
  become SmartArt, so adding a step or a branch is one click in Word.
- **Send it with confidence:** every file is checked against Word's own file-format rules before you get it.

All 32 Mermaid diagram types are covered (flowchart, sequence, class, state, ER, Gantt, mindmap, C4, git
graph, railroad, …), plus PlantUML sequence, class, state and activity diagrams. A document without any diagram converts just as well.

**Try it in your browser, nothing to install:** <https://nicolasbridelance.github.io/md2nativedocx/>. Paste
Markdown, or a single Mermaid diagram, and get the `.docx`; the conversion runs in the page and your text is never sent anywhere.

Use it from the
[VS Code extension](https://marketplace.visualstudio.com/items?itemName=md2nativedocx.md2nativedocx) (also on [Open VSX](https://open-vsx.org/extension/md2nativedocx/md2nativedocx) for VSCodium, Cursor, Windsurf…; one
click), the CLI (`md2nativedocx report.md -o report.docx`, npm package `@md2nativedocx/cli`), or as a Pandoc filter. It can also write a
`.pptx` deck, and a `.odt` for LibreOffice where flowcharts become native LibreOffice shapes (other types
there: soon). Public domain (CC0).

![In real Word: a network diagram exported by md2nativedocx is edited (a label retyped, a box moved, its arrow follows), a SmartArt cycle is restyled with a new palette and a 3D style, then a carousel of other diagram types, each tagged SmartArt, Word chart or Word shapes](docs/showcase/wow.gif)

*Mermaid source → one click → Word shapes, SmartArt and charts you can edit. Filmed in real Word.*

| What the person receiving the document can do in Word | Diagram pasted as an image (existing tools) | **md2nativedocx** |
|---|---|---|
| Change a label, move or delete a box | ❌ Re-export from the source | ✅ Directly, every node and edge is a shape |
| Arrows follow when a box moves | ❌ | ✅ Connectors are attached to the shapes |
| Recolour to the corporate theme | ❌ | ✅ Any shape; flowcharts/SmartArt follow the theme |
| Change a chart's figures | ❌ | ✅ *Edit Data* on native charts |
| Text stays sharp and searchable | ~ Depends on resolution | ✅ Real text, real vector shapes |
| Layout faithful to the Mermaid preview | ✅ | ✅ Same layout engine (Dagre) |
| File opens in real Word without a repair prompt | Not checked | ✅ Checked on every export with Microsoft's Open XML SDK |

> **What the name means.** `md2nativedocx` = **M**ark**d**own **to native docx**. `md` is Markdown, the input
> (not Mermaid, whose files are `.mmd`). *Native* describes the Word output: shapes, SmartArt, charts and
> equations that Word itself knows how to edit, instead of pictures of them.

> **Deploying this in a company?** License, dependencies, IT risk analysis, real cost, and a jargon-free
> guide for non-technical readers are in [`docs/compliance/`](docs/compliance/README.md).

SmartArt and Word charts are on by default (in the CLI, `MD2NATIVEDOCX_ENABLE_SMARTART=0` and
`MD2NATIVEDOCX_NATIVE_CHARTS=0` turn them off). What each diagram type becomes, and when: [`docs/coverage.md`](docs/coverage.md).

Named comparison against competing VS Code extensions (installs, rendering method verified from
their own docs): see `docs/specs/cahier_des_charges.md` §12.1 (French), or directly the
[extension's README](packages/vscode-extension/README.md).

## How it works

```
Markdown + ```mermaid  ──►  Pandoc (MD parsing, tables, styling, ZIP)
                              │
                              └─►  md2nativedocx Lua filter
                                      │
                                      └─►  core (per-type parser → layout → OOXML translator)
                                              │
                                              └─►  native shapes (or SmartArt) injected into the .docx
```

The architecture delegates everything that isn't a diagram (Markdown parsing, tables, styling, ZIP
manipulation) to Pandoc, and builds only the missing piece: layout + OOXML translation of a
diagram. See `docs/specs/cahier_des_charges.md` (French) for the full detail.

## Supported diagram types

**All 32 Mermaid types export as native Word objects** (SmartArt, Word charts or editable shapes): flowchart, sequenceDiagram, classDiagram,
stateDiagram, erDiagram, gantt, pie, mindmap, timeline, journey, gitGraph, quadrantChart, requirementDiagram,
C4, sankey, xychart, block, packet, kanban, architecture, radar, treemap, venn, ishikawa, wardley, cynefin,
treeView, eventmodeling, zenuml, agentflow, usecase and railroad (EBNF, ABNF, PEG). Anything unrecognised gets a clear in-document note, never a silently wrong guess.
(Fidelity detail is deepest for flowcharts; see below.)

**PlantUML sequence, class, state and activity diagrams too.** A ```` ```plantuml ```` (or ```` ```puml ````) block holding a
sequence, class, state or activity diagram becomes the same editable Word shapes (or SmartArt, for an inheritance tree, a simple chain of states or a straight sequence of actions) as a Mermaid
one, in `.docx` and `.pptx`. Other PlantUML diagram types get an in-document note for now.

![All 29 supported Mermaid diagram types, each exported to native Word shapes](docs/showcase/preview.png)

*Same Mermaid source, two outputs: **left = rendered by Mermaid.js** (a picture), **right = md2nativedocx** (native, editable
Word shapes, rendered here with LibreOffice). Regenerate with `scripts/build-showcase.py` (see its header; Mermaid is not a
repo dependency).*

**Flowchart** (`graph`/`flowchart`) is the most complete target — see
`docs/markdown-mermaid-compliance-table.md` for its full syntax coverage. A chain, cycle or tree-shaped
flowchart exports as a native, editable Word **SmartArt** graphic, each node keeping its Mermaid shape; so do
mindmaps, timelines, user journeys, kanban boards and simple state, class and git diagrams (toggle:
`md2nativedocx.smartArt.enabled`). Everything else gets individually selectable, editable Word shapes with
attached connectors.

![Mermaid diagrams exported as native Word SmartArt: a process keeping its node shapes, a cycle, an org chart, a mindmap, a timeline, a kanban board, and one process in four looks](docs/showcase/smartart.png)

*Mermaid source → native Word SmartArt: add a step or a branch from Word's Text Pane, switch layout or restyle from
the SmartArt Design tab. Rendered here with LibreOffice; same result in Word. Regenerate with
`scripts/build-smartart-showcase.py`.*

What each type becomes, under which conditions, and what was ruled out: [`docs/coverage.md`](docs/coverage.md).

## Word compatibility, verified — not assumed

A `.docx` can be well-formed XML, render correctly under LibreOffice, and still be a file that
real Word refuses to open outright — the two aren't the same guarantee. `md2nativedocx` validates
every export against the **exact schema Microsoft's own Word enforces**, using Microsoft's own
Open XML SDK (`DocumentFormat.OpenXml.Validation.OpenXmlValidator`) — not a guess, not a
third-party reimplementation. The result goes straight into the `.log` file written next to every
export: a clean "0 errors" when the file conforms, or the precise part/path/description of
whatever doesn't, so a real problem shows up as a readable line in a log file instead of Word's own
opaque "an error occurred while opening the file." See `docs/adr/0006-dsp-drawing-fallback-spike.md`
for the incident that motivated this (7 rounds of guessing, resolved in one pass once this
validator was used) and `docs/adr/0007-openxml-validator-adoption.md` for how it's wired in.

## Installation

Nothing to install for the [browser converter](https://nicolasbridelance.github.io/md2nativedocx/) (a recent
Chrome, Edge, Firefox or Safari; it downloads Pandoc's engine once, about 17 MB, and keeps it). It has no
page or typography options and leaves out images; the extension and the CLI do everything below.

For the extension and the CLI, prerequisites: **Node.js ≥ 18** and **Pandoc ≥ 3.1.3** on `PATH` (Pandoc runs the Lua filter itself). The VS
Code extension downloads Pandoc for you; the CLI does not.

```bash
npm install -g @md2nativedocx/cli          # or: npm install --save-dev --save-exact @md2nativedocx/cli
```

To build from a clone of this repository instead: `npm install && npm run build`.

## Usage (CLI)

```bash
md2nativedocx report.md -o report.docx
md2nativedocx report.md -o report.docx --reference-doc corporate.docx --toc
```

Without installing anything: `npm exec --yes --package=@md2nativedocx/cli -- md2nativedocx report.md -o report.docx`
(the npm package is scoped; a bare `npx md2nativedocx` only works where the CLI is already installed). Exit
codes, warnings and what a successful exit does and does not guarantee in CI:
[`packages/cli/README.md`](packages/cli/README.md#in-scripts-and-ci).

For automation that turns Markdown into editable Word diagrams, start with the installed CLI.
Use the [shell or Python example](packages/cli/README.md#for-automation-and-agents) for your environment.

Every ```` ```mermaid ```` block in the document is converted into a native Word drawing
(individually selectable/editable vector shapes, dynamic connectors, native text — or a SmartArt
graphic or a Word chart when enabled) — see "Supported diagram types" above.

Want slides instead? `md2nativedocx deck.md -o deck.pptx` writes one 16:9 slide per Mermaid block, again
with editable shapes (see [`packages/pptx`](packages/pptx/README.md)).

Working in LibreOffice? `md2nativedocx report.md -o report.odt` writes an OpenDocument text where each
flowchart is a group of native LibreOffice shapes, connectors attached to them (other diagram types become a
note in `.odt` for now; see [`docs/specs/05-libreoffice-odf-spec.md`](docs/specs/05-libreoffice-odf-spec.md)).

## Skill for AI agents

A skill teaches a coding agent to write Word documents this way, and to fix the diagrams the warnings point
at ([`plugin/`](plugin/README.md); it runs the CLI, so Node.js and Pandoc are needed):

```text
/plugin install md2nativedocx --marketplace nicolasbridelance/md2nativedocx   # Claude Code
npx skills add nicolasbridelance/md2nativedocx                                # Codex, Cursor, Copilot…
```

## FAQ

**How do I convert a Mermaid diagram to an editable Word document?**
Put it in a ```` ```mermaid ```` block in a Markdown file and run `md2nativedocx file.md -o file.docx`, or click
*Export to Word* in the VS Code extension. Nothing is rasterised.

**Why not paste the Mermaid PNG/SVG into Word?**
A picture can't be edited: to change a label you must re-render and re-insert. Here the diagram is real Word
drawing objects, so you edit it in Word like one you drew by hand.

**Does it need Word, a browser or Mermaid CLI installed?**
No. It has its own parser and layout engine (Dagre); it needs Pandoc, which the VS Code extension downloads for you.

**Is the `.docx` valid for real Word?**
Every export is checked against Word's own schema with Microsoft's Open XML SDK (see above).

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

- `HANDOVER.md` — current state of the project: what shipped, what's verified, what's next.
- `TODO.md` (French) — the open backlog, nothing else.
- `docs/coverage.md` — what each Mermaid type becomes in Word, and why.
- `docs/manual/` (French) — the user manual, one page per diagram type.
- `docs/specs/cahier_des_charges.md` (French) — the **what** and **why** (spec, phases, scope).
- `docs/specs/01-v2-engine-spec.md`, `03-v3-human-editing-roundtrip-spec.md`, `04-roadmap-and-open-decisions.md`
  — direction after the current release: a callable engine (SDK, MCP), then a Word round trip.
- `AGENTS.md` — the **how** (conventions, non-negotiable security rules).
- `docs/adr/` — architecture decisions (layout engine, Pandoc integration, SmartArt, charts, pptx…).
- `TESTING.md` — the eight testing chapters, what each one guarantees, where it lives.
- `docs/compliance/` — license, dependencies, IT risk analysis, non-technical guide.
- `CONTRIBUTING.md` — how to contribute.

## About

md2nativedocx is made by [Ennead Studio](https://ennead-studio.github.io/), an independent studio in Paris,
under the sign of Seshat, the Egyptian goddess of writing and measurement. Like every Ennead project, it is
built with restraint: it runs on your machine, your documents stay with you, and the code is open.

## License

**CC0 1.0 Universal** — public domain. See `LICENSE` for the full legal text.

> Note: Pandoc (GPL-2.0-or-later) is invoked as an external subprocess — never linked into this
> codebase. In the VS Code extension, it's downloaded automatically on first export if missing
> (official, unmodified binary, verified by SHA-256 checksum, never bundled inside the `.vsix`).
> See `AGENTS.md` → Licensing.
