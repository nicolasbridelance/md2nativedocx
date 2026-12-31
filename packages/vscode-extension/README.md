# md2nativedocx — Markdown to native Word, diagrams included

[![VS Code Marketplace](https://img.shields.io/badge/VS%20Code%20Marketplace-install-007ACC?logo=visualstudiocode&logoColor=white)](https://marketplace.visualstudio.com/items?itemName=md2nativedocx.md2nativedocx)
[![Open VSX](https://img.shields.io/open-vsx/v/md2nativedocx/md2nativedocx?label=Open%20VSX&logo=eclipseide)](https://open-vsx.org/extension/md2nativedocx/md2nativedocx)
[![License: CC0-1.0](https://img.shields.io/badge/license-CC0--1.0-lightgrey)](https://github.com/nicolasbridelance/md2nativedocx/blob/main/packages/vscode-extension/LICENSE)

**Write in Markdown. Hand over a Word document anyone can keep editing: every part of it is the Word feature
someone would have used by hand.**

<img src="https://raw.githubusercontent.com/nicolasbridelance/md2nativedocx/main/docs/showcase/before-after.png" width="800" alt="Top: a Mermaid flowchart typed in Markdown. Bottom: the same flowchart open in Word, the box Order parts selected with its resize handles, its arrows attached"/>

*The picture at the bottom is Word itself. Colour lines of the source are shortened to "…". [Step-by-step guide](https://md2nativedocx.com/vscode-extension/)*

One click exports your Markdown to a complete `.docx`, and each element arrives **natively**:

| In your Markdown | In Word |
|---|---|
| Headings, lists, footnotes, tables, code | Word's own styles, real footnotes, tables across the full text width with their header row repeated on each page |
| LaTeX math | Word equations, editable in Word's equation editor |
| ` ```mermaid `, ` ```plantuml ` | Shapes with attached connectors, SmartArt, Word charts, never a picture |
| `{#fig:x}`, `{#tbl:x}`, `@fig:x` | Numbered captions and cross-references as Word fields (F9, table of figures) |
| `[@key]` with a bibliography | Formatted citations and a bibliography in the style you choose |
| `{++…++}`, `{--…--}`, `{>>…<<}` (CriticMarkup) | Tracked changes and comments to accept, reject or answer |
| `> [!NOTE]`, Obsidian and Quarto callouts | Coloured boxes in table styles you restyle from Word |
| Front matter `title`, `author`, `lang` | Title block, document properties, spell-check language; right to left for Arabic, Hebrew, Persian |
| Table of contents, `lof: true`, `lot: true` | A table of contents in the document's language, Word's tables of figures and tables already filled in |
| Front matter `headertext`, `footertext`, `page-numbering: "1 / 1"`, `titlepage: true` | Header and footer with real page fields ("Page 2 of 4"), a title page of its own |

Your page layout, fonts and company template (`md2nativedocx.referenceDocument`) apply to all of it. The
diagrams are where the difference shows most. Elsewhere they become pictures, and fixing a typo in one box
means finding the source and re-exporting. Here they become **real Word objects** that the people you send
the document to can edit in Word, without Markdown, Mermaid or you:

- **Fix a diagram like any Word drawing:** retype a label, drag a box; the arrows stay attached.
- **Match the company look:** recolour any shape; flowcharts and SmartArt follow the theme colours, and SmartArt restyles from Word's SmartArt Design tab.
- **Update a chart's figures:** pie, bar/line and radar charts become native Word charts with *Edit Data*.
- **Grow an org chart or a process:** processes, cycles, org charts, mindmaps, timelines and kanban boards become
  SmartArt; add a step in one click.
- **Send it with confidence:** every export is checked against Word's own file-format rules.

All 32 Mermaid diagram types are supported, plus PlantUML sequence, class, object, entity-relationship, state, activity, use case, component, deployment, mind map, WBS, Gantt, EBNF and JSON diagrams
(```` ```plantuml ```` blocks). (`md2nativedocx` = **M**ark**d**own **to native docx**: *native*
means Word's own editable objects, not pictures.)

<img src="https://raw.githubusercontent.com/nicolasbridelance/md2nativedocx/main/docs/showcase/wow.gif" width="720" alt="A Mermaid sankey, mindmap, Venn diagram, timeline and treemap being exported to native Word shapes with one click"/>

*Mermaid source → one click → native shapes (rendered here with LibreOffice; every shape is editable in Word).*

> **Deploying this in a corporate environment?** License, third-party dependency audit, IT risk
> analysis, and a no-jargon guide for non-technical users each live in
> [`docs/compliance/`](https://github.com/nicolasbridelance/md2nativedocx/tree/main/docs/compliance)
> in the main repository.

## See it in action

Each clip below is short and loops, recorded in a real VS Code window.

**1. Know what each diagram becomes, then export**

<img src="docs/demo-vscode.gif" width="720" alt="A Markdown file with three diagrams: above each one a line says SmartArt process, Word shapes (no SmartArt: branches merge again) or Word chart; clicking Export to Word at the top, then the success notification"/>

At the top of the file: **Export to Word**, **Export to PDF**, **Export to PowerPoint** and **Settings**. Above each diagram,
one line says what it will be in Word — a **SmartArt** graphic, a **Word chart**, or **editable Word
shapes**, and why not SmartArt when it can't be. A few seconds after the click, a notification offers to
open the file or reveal it in the file browser.

**2. Hover a diagram for the details**

<img src="docs/demo-hover.gif" width="720" alt="Hovering the mermaid line of a diagram shows a card: Flowchart, Word shapes (no SmartArt: branches merge again at S, F), what can be done with it in Word"/>

Hover the ```` ```mermaid ```` line: what the diagram becomes, what you will be able to do with it in Word,
what is not kept, and a link to turn on a setting when one would change the result.

**3. The whole document in PowerPoint**

<img src="docs/demo-powerpoint.gif" width="720" alt="Clicking Export to PowerPoint at the top of the file, then the notification offering to open the deck in PowerPoint"/>

**Export to PowerPoint** makes a deck of the whole document: one slide per `##` section, with its text, lists, tables,
pictures and diagrams, every shape editable. A section too long for one slide goes on over the next ones, titled
"(1/3)", "(2/3)"…, a table with its header repeated. A single `#` is the title slide. To keep only the diagrams, one per
slide with their Mermaid source beside them, turn on `md2nativedocx.pptx.showSource`.

**4. Just one diagram**

<img src="docs/demo-diagram.gif" width="720" alt="Clicking Export this diagram above one diagram, choosing PowerPoint (one slide) in the picker, then the notification"/>

**Export this diagram…** exports that diagram alone, into its own Word document or a one-slide deck —
handy to paste it into an existing document or presentation.

**Copy for Word**, next to it, puts the diagram on the clipboard: paste it into any Word document with
Ctrl+V and it arrives as editable shapes in a drawing canvas, arrows attached to their boxes. SmartArt and
charts cannot travel through the clipboard this way, so those diagrams arrive as shapes. Windows and macOS
(not yet checked with Word for Mac).

**5. Straight from the file list**

<img src="docs/demo-context-menu.gif" width="720" alt="Right-clicking a Markdown file in the Explorer, opening the md2nativedocx submenu and choosing Export to Word"/>

No need to open the file: right-click it in the file list, **md2nativedocx → Export to Word** (or
**Export to PowerPoint**). Select several files first to export them all at once. In the editor,
right-click inside a diagram to export just that diagram.

**6. With no diagram at all, or a diagram on its own**

<img src="docs/demo-no-diagram.gif" width="720" alt="A plain Markdown file with a table and no Mermaid diagram, exported to Word from the link at the top of the file"/>

Any Markdown file (text, tables, **bold**/*italic*) exports to a complete `.docx` the same way, diagram
or not.

<img src="docs/demo-raw-mmd.gif" width="720" alt="A raw .mmd Mermaid file: the line at the top says what the diagram becomes, then Export to Word"/>

A file holding only a diagram, Mermaid (`.mmd`, `.mermaid`) or PlantUML (`.puml`, `.plantuml`), works too.

**PDF.** **Export to PDF** writes the whole document in the same styles, text selectable, diagrams as vector graphics. It is
printed by the Edge, Chrome or Chromium already on your machine: nothing is downloaded for it. It takes the page size,
orientation and margins from your settings. Pictures of your disk are in it (PNG, JPEG, GIF, WebP, BMP), unless the sandbox
setting is on. Not in the PDF yet, each with a warning: SVG files, pictures at a web address, the table of contents, headers
and footers.

**7. LibreOffice: flowcharts as native shapes**

<img src="docs/demo-libreoffice.png" width="300" alt="A flowchart with two subgraphs exported to .odt and opened in LibreOffice Writer: boxes, a diamond and labelled connectors, each one a separate LibreOffice shape"/>

**md2nativedocx → Export to LibreOffice (.odt)** (right-click, or the command palette) writes an
OpenDocument text: headings, tables and the rest as for Word, and each flowchart as one group of
LibreOffice shapes whose connectors stay attached when you move a box (*F3* enters the group). So are
the types drawn as flowcharts (agent flows, use cases, PlantUML activity, use case, component, deployment, mind map and WBS diagrams).
Other diagram types are not drawn in `.odt` yet: a note says so in their place. Page and typography settings,
SmartArt and charts apply to Word only.

**8. draw.io: one page per diagram**

**md2nativedocx → Export to draw.io (.drawio)** (right-click, or the command palette) writes one draw.io file, a page per
diagram, named after its title or the heading above it: draw.io's own shapes, arrows that follow a shape you move, UML
classes, ER tables, sequence lifelines. **Open in draw.io** opens it in the draw.io application, or in VS Code if you have the
Draw.io Integration extension. The text around the diagrams is not exported.

The other way too: right-click a `.drawio` file, or its tab, **md2nativedocx → Export to Word** or **Export to LibreOffice
(.odt)**. Each page becomes native shapes with their arrows attached, under its own heading when there are several. What is
simplified or left out is in the warnings; a specialised shape (a logic gate, a cloud provider's icon) becomes a rectangle.

**9. And back: a Word document as Markdown**

Right-click a `.docx` in the file list, **Open Word Document as Markdown**: it opens as Markdown in a new,
unsaved editor. A reviewer's tracked changes and comments come back as CriticMarkup (`{++…++}`, `{>>…<<}`),
callouts as `> [!NOTE]`, and the diagrams md2nativedocx wrote as the Mermaid or PlantUML text you typed, `%%`
comments included, with the edits made in Word carried into it. Its pictures are written in a folder beside it (`report-images` for `report.docx`): save the Markdown
there too, and it shows them. Nothing next to the document is overwritten.

If the document was made from a Markdown file of yours, choose **Merge Word Edits into the Original Markdown**
instead: your file on the left, the same file with Word's edits on the right, in an unsaved editor. Everything
that was left alone in Word stays as you wrote it, Mermaid sources included. What could not be carried over is
listed with its line (**View details**). If you know a document will come back, turn off
`md2nativedocx.smartArt.enabled` before exporting it: a flowchart drawn as shapes keeps its ids, where SmartArt only has its texts.

To know beforehand, choose **Check What Markdown Keeps of a Word Document**: it says whether Markdown can give back
all of its content and structure, and otherwise what it cannot, and where (merged cells, a check box, a date field…).
Fonts, colours and margins do not count: they belong to Word. Nothing is written.

For a passage only, copy it in Word and choose **Paste from Office as Markdown** in your `.md` (right-click →
*md2nativedocx*, the Command Palette, or the button VS Code shows after a paste): headings, lists, tables, notes,
equations, tracked changes and flowcharts drawn as shapes come as Markdown. Ctrl+V keeps pasting plain text. To have
the Markdown on Ctrl+V, add `"editor.pasteAs.preferences": ["markdown.md2nativedocx"]` to your settings. Needs VS
Code 1.97 or later. Pictures, SmartArt and charts leave a placeholder: open the `.docx` itself for those.

It works for **Excel** cells, which become a Markdown table, and for text and tables copied in **PowerPoint**, with their
levels, bold, italic and links.

**The result, opened**

<img src="https://raw.githubusercontent.com/nicolasbridelance/md2nativedocx/main/docs/showcase/edit-in-word.gif" width="720" alt="The flowchart opened in Word: the box Order parts is selected, its text becomes Build it, then the box is moved and its arrows follow"/>

*Filmed in Word for Windows, the edits played by a script. To try it yourself, export any diagram, click a box and type.*

## Where it stands out

Putting the text of a Markdown file into a `.docx` is table stakes: several extensions do it well. What
they leave behind is everything that makes a Word document a working document: a diagram becomes a picture,
"see Figure 3" is typed text that goes wrong when a figure moves, a reviewer's suggestion is a line in
brackets, a callout is an indented quote. `md2nativedocx` writes each of these as the Word feature it
stands for: shapes and SmartArt, caption and reference fields, tracked changes and comments, styled boxes.
The person who receives the file works on it in Word as if it had been made there.

Every export is also validated against **the exact schema Word itself enforces**, using
Microsoft's own Open XML SDK — not a guess, not a reimplementation. A `.docx` can be well-formed
XML and still be a file real Word refuses to open; this check catches that class of problem before
you do, and the result (a clean "0 errors", or exactly what and where otherwise) lands in the
export's own `.log` file.

## SmartArt for processes, cycles, org charts, mindmaps, timelines and boards

<img src="https://raw.githubusercontent.com/nicolasbridelance/md2nativedocx/main/docs/showcase/smartart.png" width="900" alt="Mermaid diagrams exported as native Word SmartArt: a process keeping its node shapes, a cycle, an org chart, a mindmap, a timeline, a kanban board, and one process in four looks"/>

*A chain, cycle or tree-shaped flowchart, a mindmap, a timeline or a kanban board becomes a real
SmartArt graphic (each node keeps its Mermaid shape): add a step or a branch from Word's Text Pane, switch layout or restyle from the SmartArt Design tab.
`md2nativedocx.smartArt.style` picks the starting look; `md2nativedocx.smartArt.enabled` turns it off.*

## Frequently asked

**How do I convert a Mermaid diagram to an editable Word diagram?** Open the `.md` (or `.mmd`) file, click
**Export to Word** above the diagram. The result is native Word shapes, not a PNG.

**Which diagrams are supported?** All 32 Mermaid types: flowchart, sequence, class, state, ER, Gantt, pie, mindmap,
timeline, journey, git graph, C4, railroad, and more. PlantUML sequence, class, object, entity-relationship, state, activity, use case, component, deployment, mind map, WBS, Gantt, EBNF and JSON diagrams too; other
PlantUML types get a note for now.

**Is it only for diagrams?** No. A document without any diagram exports just as completely: styles,
footnotes, equations, captions and cross-references, citations, tracked changes and callouts all arrive as
Word features.

**Do I need Pandoc, Word or Mermaid CLI?** No Word and no Mermaid CLI. Pandoc is downloaded automatically on first
export if missing (see *Prerequisites*).

## Usage

Works on any Markdown file (`.md`, `.markdown`, Quarto `.qmd`, R Markdown `.Rmd`) — with or without a diagram,
text/tables/formatting export either way — and on a file holding one diagram: Mermaid (`.mmd`, `.mermaid`) or
PlantUML (`.puml`, `.plantuml`).

1. Open one of these files, **or** just right-click it in the Explorer — no need to open it first.
2. Click **Export to Word** or **Export to PowerPoint** (or **Export this diagram…** above a single
   diagram) — from the links in the file, the status bar item, the right-click **md2nativedocx**
   menu (Explorer, editor, or the editor tab itself), or the Command Palette.
3. A notification offers to open the generated file or reveal it in the file explorer.

No configuration required before first use. Optional settings: `md2nativedocx.outputDirectory`
chooses where `.docx` files are written (default: the same folder as the source);
`md2nativedocx.timestampExports` (default: on) names each export after the source followed by the date and
time (`notes 2026-12-10 14-32.docx`), so a new export never replaces one that may be open in Word;
`md2nativedocx.referenceDocument` points at a company Word template to match its fonts/colors/
styles; `md2nativedocx.smartArt.enabled` (default: on) turns an eligible diagram into a native
SmartArt graphic instead of OOXML canvas shapes;
`md2nativedocx.diagramSource.enabled` (default: on) keeps each diagram's Mermaid or PlantUML text inside the
`.docx`, unseen in Word, so it comes back as you wrote it — turn it off when that text says more than the
drawing (a `%%` comment);
`md2nativedocx.wordCompatibilityCheck.enabled` (default: on) validates every export against Word's
own schema and reports the result in its `.log` file; `md2nativedocx.sandbox.enabled` (default: off)
is for Markdown you did not write: Pandoc then reads no image, file, URL or network share the document
names, and images are left out with a warning. Turned on at any level, a repository's settings cannot
turn it off.

**Word preview.** The **Open Word Preview to the Side** button at the top of a Markdown or diagram file
(also in the md2nativedocx menu and the Command Palette) shows the document as Word will: the same
styles, every diagram as it will be drawn, SmartArt included. It follows your typing (only the part you
changed is drawn again) and stays at the same place as the editor both ways; a click in the preview puts
the caret there. Footnotes, citations and cross-references are numbered across the document when you
pause. Read-only by design, it runs Pandoc sandboxed whatever `md2nativedocx.sandbox.enabled` says, and
leaves images out. The bar above it creates the `.docx`, or copies the whole document to paste into a Word
document you already have (*Copy for Word*, Windows and macOS); a right-click on the preview or its tab offers the same, with PDF, PowerPoint
and LibreOffice. A preview left open is open again when VS Code starts again.

A guided Getting Started walkthrough (Command Palette → *Get Started with md2nativedocx*) shows
the three steps in practice right after install.

## How it works

```
Markdown (text, tables, math, ```mermaid blocks, callouts, @fig:x, [@key], {++…++})
   │
   └─►  Pandoc — reads the Markdown, writes the .docx
           │
           └─►  md2nativedocx Lua filters
                   ├─ diagrams: parser → layout (Dagre) → Word shapes, SmartArt, charts
                   └─ callouts, captions and cross-references, citations, tracked changes
```

Reading the Markdown and writing the text, tables, lists, code, footnotes and LaTeX math is delegated
to [Pandoc](https://pandoc.org), a proven, 20-year-old converter, not reinvented here. md2nativedocx adds
what Pandoc leaves out. Diagrams go through a purpose-built engine: parser → layout (Dagre, the same
principle as Mermaid's own renderer) → Word drawing objects, with connectors glued to their shapes
(`stCxn`/`endCxn`: they follow the box when you move it in Word). Lua filters turn callouts, captions and
cross-references, citations and CriticMarkup into Word's table styles, fields and revisions.

**100% local processing**: your documents are never sent anywhere. Pandoc and the translation engine run on
your machine; the extension itself only goes online to download Pandoc and Microsoft's .NET runtime once, when they
are missing (see *Prerequisites*). Pandoc fetches an image only if your Markdown names one by its URL, and never
with `md2nativedocx.sandbox.enabled` on.

## Prerequisites

None — nothing to install first. The first time you export, if [Pandoc](https://pandoc.org) isn't
already on your machine, it's downloaded automatically (one-time, official unmodified binary,
checksum-verified) and cached for every export after that. Already have Pandoc installed? It's used
as-is and nothing is downloaded. If automatic setup ever fails (offline, unsupported platform), an
explicit error message with a manual install link is shown — no silent crash.

The Word compatibility check (see above) works the same way with the official Microsoft `.NET`
runtime: downloaded once if not already present, checksum-verified, cached — or used as-is if
you already have `.NET`. Turn off `md2nativedocx.wordCompatibilityCheck.enabled` to skip that
entirely and export exactly as before.

## Deploying in a corporate environment

This extension runs entirely without administrator rights — Pandoc and the `.NET` runtime are
downloaded into your user profile (VS Code's `globalStorage`), never into `Program Files`, so a
managed, no-admin-end-user workstation works out of the box. On a corporate network, three things
may still need IT help:

**Proxies.** Node's built-in downloader tries `fetch` first, then automatically falls back to
`curl`, which reads your OS-level proxy configuration (WinINet on Windows) and your system
certificate store — so a plain corporate proxy is handled with no configuration. If even `curl`
fails, the error message tells you the network likely needs a proxy and points you at the mirror
settings below.

**Firewall allowlists (fully locked-down networks).** If `github.com` and
`builds.dotnet.microsoft.com` aren't reachable at all, an IT administrator can point the
extension at internal mirrors via two pairs of settings in a managed `settings.json` (deployed by
GPO/Intune, so every machine is pre-configured):

```jsonc
{
  // Pandoc: point at an internal copy of a release archive + its SHA-256.
  "md2nativedocx.pandoc.downloadUrl": "https://artifactory.corp/nexus/pandoc-3.15-linux-amd64.tar.gz",
  "md2nativedocx.pandoc.sha256": "c5f4720cdefb3f7bdc5d07202ef579feef0d1370773c873804dd8fdaa8c4f1b8",
  // .NET runtime: same idea, mirror + SHA-512.
  "md2nativedocx.dotnet.downloadUrl": "https://artifactory.corp/nexus/dotnet-runtime-10.0.4-linux-x64.tar.gz",
  "md2nativedocx.dotnet.sha512": "2e2730ca465838f3655c8d0576a2477531a9c764329d9e3c88c8c8b87b2708f981819e939def8bec204b90e98654b3a0f6e47b816f44ebab95b30c5028060d6c"
}
```

The `downloadUrl` and `sha256`/`sha512` fields of each pair must be set **together** (a half-set
override is ignored and the official source is used). The hash is still mandatory — these settings
only relocate *where* the archive is fetched from, they never turn off the integrity check.

**Images in Markdown you did not write.** Pandoc reads every image a document points at, including
network shares (`\\server\share\…`), `file://` and `http(s)` URLs. On Windows, a share path can make
the machine send the user's NTLM hash to that server. For Markdown from an untrusted source, turn on
`md2nativedocx.sandbox.enabled`: Pandoc then reads none of them and leaves the images out. (In a
folder VS Code has not trusted, Restricted Mode, the extension does not run at all.)

**Security-policy blocking on the machine.** On a restricted workstation (AppLocker / Windows
Defender Application Control / strict SmartScreen), a downloaded binary may exist but be blocked
from running. The extension detects this case and shows a distinct message telling the user to
contact IT for an exception — rather than the generic "Pandoc could not be found" error — with a
"Copy technical details" action to paste into a support ticket.

## What this extension doesn't do (yet)

- No shape editing inside VS Code — editing happens in Word once the `.docx` is open.
- The Word preview leaves images out, and on a screen at 100 % scaling its text is less crisp once the
  page is shrunk to fit a narrow panel: the page is shrunk whole, so that lines still break where Word's do.
- No whole-folder export: select the files in the Explorer to export several at once.
- In `.odt` (LibreOffice), only flowcharts and the types drawn as flowcharts are drawn so far; the others become
  a note. Headers, footers and the title page are for `.docx` only.
- A PDF has no SVG or web pictures, table of contents, header or footer yet.
- In `.drawio`, flowcharts and the types drawn as flowcharts, class, state, ER and sequence diagrams are drawn so far; the
  others become a note.

Roadmap and full positioning details: see the
[monorepo README](https://github.com/nicolasbridelance/md2nativedocx#readme).

## All 32 Mermaid diagram types

<img src="https://raw.githubusercontent.com/nicolasbridelance/md2nativedocx/main/docs/showcase/preview.png" width="900" alt="Side-by-side gallery of supported Mermaid diagram types: Mermaid.js rendering on the left, md2nativedocx native Word shapes on the right"/>

*Same Mermaid source, two outputs: **left = rendered by Mermaid.js**, **right = md2nativedocx** (native, editable Word shapes,
rendered here with LibreOffice).*

## License

CC0 1.0 — public domain. Pandoc, downloaded automatically on first export (see Prerequisites), is
GPL-2.0-or-later and not covered by this project's license — see
[`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
