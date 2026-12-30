---
name: md2nativedocx
description: Turn Markdown into a Word document (.docx) whose Mermaid and PlantUML diagrams are native, editable Word shapes, SmartArt and charts, never pictures; also LibreOffice (.odt), PowerPoint (.pptx) and draw.io (.drawio). Use when the user asks for a Word document or a .docx (a report, a specification, a procedure, meeting notes to hand over), for diagrams they can edit in Word, LibreOffice, PowerPoint or draw.io, or to convert a Markdown file to one of these formats.
---

# Markdown to Word, diagrams editable

md2nativedocx converts a whole Markdown document in one step: Pandoc writes the text, headings, tables,
lists, footnotes and math; every ` ```mermaid ` and ` ```plantuml ` block becomes Word objects the reader
can edit (a SmartArt graphic, a Word chart with its data, or individual shapes joined by connectors).

## 1. Pick the route

- **An MCP tool named `convert_document` (server `md2nativedocx`) is available:** use it. Send the whole
  Markdown in one call with an `outputPath` ending in `.docx` (or `.drawio`, for the diagrams alone in draw.io); the file is written under the server's
  folder and the reply names it, with the warnings.
- **Otherwise, the command line that comes with this skill**: `cli/bin/md2nativedocx.mjs`, in the folder of this
  `SKILL.md`. Nothing to install or download for it, but it needs Node.js 18 or later and Pandoc 3.1.3 or later
  on the machine. Check both first:

  ```sh
  node --version
  pandoc --version
  ```

  If Pandoc is missing, ask the user before installing it (pandoc.org, or `winget install JohnMacFarlane.Pandoc`,
  `brew install pandoc`, `apt install pandoc`). `MD2NATIVEDOCX_PANDOC_BIN` can point at a Pandoc that is not
  on `PATH`.

Do not fall back to another converter, to diagrams rendered as PNG or SVG, or to building the `.docx`
yourself (python-docx, a hand-made ZIP): the point of this skill is diagrams the reader can edit.

## 2. Write the Markdown

Ordinary Markdown. A front matter may set the title and the document language (Word checks spelling in
it; `en-US` otherwise):

```markdown
---
title: Release process
lang: fr-FR
---
```

For a report someone will print or file, the front matter can also ask for a header, a footer and a title
page (`.docx`): `headertext: ["Release process", "Internal"]` (left and right), `footertext: "Team A"`,
`page-numbering: "1 / 1"` ("Page 2 of 4"), `titlepage: true`; and `lof: true` / `lot: true` for lists of
figures and tables.

Tables: with equal dashes (`|---|---|`) each column gets the room its text needs; uneven dashes set the proportions.

Equations: `$…$` in a sentence, `$$…$$` on its own line; they become Word equations.

A page break (`.docx`) is this block, on its own between two blank lines; use it only where the user wants a new page
(headings already stay with their text):

````markdown
```{=openxml}
<w:p><w:r><w:br w:type="page"/></w:r></w:p>
```
````

Put each diagram in its own fenced block:

````markdown
```mermaid
flowchart LR
  A[Request] --> B{Approved?}
  B -- yes --> C[Deploy]
  B -- no --> D[Revise]
```
````

What each type becomes:

| Becomes | Types |
|---|---|
| SmartArt, when the diagram fits one | a `flowchart` that is a chain, one loop or a tree (no `subgraph`, no merge); `mindmap`; `timeline`; `journey`; `kanban`; `treeView-beta`; a `classDiagram` with inheritance only; a `stateDiagram` that is a chain or a loop; a `gitGraph` on one branch |
| Word chart, data editable | `pie`, `xychart-beta`, `radar-beta` |
| Shapes and connectors | every other diagram: `sequenceDiagram`, `erDiagram`, `gantt`, `C4…`, `architecture-beta`, `block-beta`, `quadrantChart`, `sankey-beta`, `requirementDiagram`, any flowchart with subgraphs… and PlantUML sequence, class, object, entity-relationship, state, activity, use case, component, deployment, mind map, WBS, Gantt, EBNF and JSON diagrams |

Keep labels short (a few words): long labels shrink the text. A diagram over 500 nodes or 800 edges is
replaced by a note.

## 3. Convert

Run the command from the folder that holds the Markdown; input and output must stay inside it. The input may also be
a file holding one diagram (`.mmd`, `.mermaid`, `.puml`, `.plantuml`), Quarto (`.qmd`) or R Markdown (`.Rmd`).

```sh
node "<folder of this SKILL.md>/cli/bin/md2nativedocx.mjs" report.md -o report.docx
```

| Option | Use |
|---|---|
| `-o file.pdf` | PDF, diagrams as vector graphics; needs Chrome, Edge or Chromium installed; pictures of the disk are in it (PNG, JPEG, GIF, WebP, BMP); SVG and web images, table of contents, header and footer are left out, with a warning |
| `-o file.odt` / `-o file.pptx` / `-o file.drawio` | LibreOffice document (flowcharts as shapes, most other types as a note) / the document as slides, one per `##`, diagrams as editable shapes (`--diagrams-only`: one slide per diagram) / one draw.io page per diagram (flowcharts, class, state, ER and sequence diagrams; other types: a note) |
| `--reference-doc template.docx` | the user's Word template: styles, page, headers |
| `--toc` | a table of contents |
| `--lang fr-FR` | document language when the front matter sets none |
| `--no-smartart` | flowcharts as shapes, never SmartArt: for a document whose Word edits will be merged back (`--merge-into`) |
| `--no-diagram-source` | the diagrams' text must not travel in the `.docx` (it is kept there, unseen, by default): a `%%` comment says more than the drawing |
| `--sandbox` | the Markdown came from somewhere else: Pandoc then reads no image, file, URL or network share it names. Exit 97 means the machine's Pandoc (Debian's or Ubuntu's package) cannot do it: say so, and convert without it only if the Markdown names no file or address, or the user agrees |

Page and diagram size are environment variables, set in front of the command. When the document must hold in a given
number of pages, use them instead of editing the `.docx` afterwards:

| Variable | Use |
|---|---|
| `MD2NATIVEDOCX_PAGE_SIZE=A4` | A4 pages (Letter by default): set it for a reader outside North America |
| `MD2NATIVEDOCX_MAX_DRAWING_CY=2500000` | no diagram taller than this, in EMU (360000 per cm, so about 7 cm here); the whole diagram shrinks, text included, and a warning says when it gets hard to read: then turn a tall `flowchart TD` into `LR`, or allow more height |

Exit code `0` means the document was written, warnings or not; `1` a conversion failure (Pandoc missing
or failing); `2` a usage error (bad option, a path outside the folder, the output open in Word).

## 4. Fix the warnings, then hand over

The run prints a summary and writes the same lines to `report.log`:

```text
Warnings: 1 (see report.log)
md2nativedocx: warning: diagram 2, line 9: Unsupported line ignored: Order ~~> Foo
md2nativedocx (info): diagram 3, line 21: Native shapes used (diagram shape not recognized by SmartArt export).
Wrote report.docx
```

- A **warning** names the diagram (its number among the diagram blocks) and the line of its opening
  fence. Fix that block in the Markdown and convert the whole document again, until the warnings left
  are ones the user accepts.
- An **`(info)`** line needs no fix: it says why a correct diagram was drawn as shapes rather than
  SmartArt.

Give the user the path of the document. Say which diagrams became SmartArt, charts or shapes if they care,
and mention any warning left.

More: <https://md2nativedocx.com/> ·
[what each diagram type becomes](https://github.com/nicolasbridelance/md2nativedocx/blob/main/docs/coverage.md)
