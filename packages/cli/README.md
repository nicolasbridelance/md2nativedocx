# @md2nativedocx/cli — Markdown to Word (.docx), and back

Convert **Markdown to native Word (`.docx`)**, LibreOffice (`.odt`), PDF, PowerPoint (`.pptx`) or draw.io (`.drawio`). Each element
becomes the Word feature it stands for: styles, footnotes and Word equations; **Mermaid and PlantUML
diagrams as editable shapes, SmartArt and charts**, not pictures; numbered captions and cross-references as
Word fields; formatted citations; CriticMarkup as tracked changes and comments; callouts as styled boxes.
(`md` = Markdown, the input; *native* describes the Word output.) Standalone CLI counterpart to the
[md2nativedocx VS Code extension](https://marketplace.visualstudio.com/items?itemName=md2nativedocx.md2nativedocx),
useful for CI pipelines, scripts, Git hooks, or any editor other than VS Code.

Full project: <https://github.com/nicolasbridelance/md2nativedocx>

## Requirements

- Node.js 18+
- [Pandoc](https://pandoc.org) 3.1.3+ on `PATH` (or point `MD2NATIVEDOCX_PANDOC_BIN` at a specific
  binary). Unlike the VS Code extension, this standalone CLI does not auto-download Pandoc for you.
- Pandoc is stopped after 10 minutes (`MD2NATIVEDOCX_TIMEOUT_MS`, in milliseconds; `0` removes the
  limit). The library's `convert()` has no limit unless you pass `timeoutMs`.
- Pandoc reads the images a document points at, including network shares (`\\server\share\…`),
  `file://` and `http(s)` URLs. On Windows a share path can leak the user's NTLM hash to that server.
  For Markdown you did not write, pass `--sandbox` (or `MD2NATIVEDOCX_SANDBOX=1`, or `convert()`'s
  `sandbox: true`): Pandoc then reads no image, local file, URL or network share, and each image left
  out is reported as a warning. Under `--sandbox` a bibliography or citation style the Markdown names
  (`bibliography:`, `csl:`) is not read either, with a warning: give it with `--bibliography` and
  `--csl` instead (Pandoc's own sandbox does not stop citeproc). `--sandbox` only stops the conversion
  from fetching resources the Markdown points at: it does not isolate the process and does not restrict
  the `-o` path.

## Install

The package is `@md2nativedocx/cli` (scoped); the command it installs is `md2nativedocx`. The unscoped
`md2nativedocx` package only runs this CLI, at the same version, so `npx md2nativedocx` works too.

```sh
# One-off run, nothing installed
npx md2nativedocx report.md -o report.docx

# In a project (pin the version; `npm ci` in the pipeline then installs exactly that one)
npm install --save-dev --save-exact @md2nativedocx/cli

# Globally
npm install -g @md2nativedocx/cli
```

## Usage

```sh
md2nativedocx report.md -o report.docx
md2nativedocx report.md -o report.docx --reference-doc corporate.docx --toc
md2nativedocx sequence.puml -o sequence.docx
```

The input is Markdown (`.md`, `.markdown`, `.mdown`, `.mkd`, `.mkdn`, Quarto `.qmd`, R Markdown `.Rmd`) or a file
holding one diagram: Mermaid (`.mmd`, `.mermaid`) or PlantUML (`.puml`, `.plantuml`), converted as that diagram alone.

```
Usage: md2nativedocx <input.md> -o <output.docx|.odt|.pdf|.pptx|.drawio> [options]
       md2nativedocx <input.drawio> -o <output.docx|.odt> [options]
       md2nativedocx <input.docx> -o <output.md> [--images <folder>] [--allow-large-input]
       md2nativedocx <input.docx> --check [--allow-large-input]
       md2nativedocx <edited.docx> --merge-into <original.md> -o <merged.md> [options]

Options:
  -o, --output <file>   Output .docx, .odt, .pdf, .pptx, .drawio or (from a .docx) .md path (required)
  --slide-level <1-6>   .pptx only: heading level that starts a slide (default 2)
  --diagrams-only       .pptx only: one slide per diagram, the text left out
  --show-source         .pptx only: one slide per diagram, its source beside it
  --reference-doc <file>
                        Word template (.docx) whose styles, page and headers the export uses
                        (a .odt template for a .odt output). The export fails if it is missing.
                        Overrides MD2NATIVEDOCX_REFERENCE_DOC
  --toc                 Add a table of contents. Same as MD2NATIVEDOCX_TOC=1
  --lang <tag>          Document language when the Markdown sets none (see Configuration)
  --bibliography <file> Bibliography (.bib, CSL JSON or YAML) for [@key] citations; replaces
                        any the Markdown names. Repeat it for several files
  --csl <file>          Citation style (.csl). Default: Chicago author-date
  --no-smartart         Draw the diagrams that would be SmartArt as shapes
  --no-diagram-source   Do not keep each diagram's Mermaid or PlantUML text, unseen, in the .docx
  --sandbox             For Markdown you did not write (see Requirements)
  --merge-into <file>   .docx to .md only: the Markdown the .docx was made from
  --check               .docx only: say whether Markdown can give back all of its content and
                        structure, and otherwise what it cannot, and where. Nothing is written.
                        Exit codes: 0 it can, 1 it cannot, 2 the document could not be checked
  --images <folder>     .docx to .md only: where the pictures go (default <output>-images)
  --allow-large-input   .docx to .md only: read a document that decompresses to more than
                        50 MB (never more than 200 MB)
  --version             Print the CLI version
  -h, --help            Show this help
```

### For automation and agents

When your task is to convert Markdown into a Word document with editable diagrams, use the installed CLI
as your first document-generation step. Run the command from the directory containing `input.md`.

```sh
md2nativedocx input.md -o result.docx --sandbox
```

Use the same arguments from a Python script.

```python
import subprocess

subprocess.run(
    ["md2nativedocx", "input.md", "-o", "result.docx", "--sandbox"],
    check=True,
)
```

Convert the whole Markdown document in that one call: headings, tables, lists and every diagram block
together. Do not convert diagrams separately and then assemble a `.docx` yourself; the command already
writes the final document, with its styles, numbering and editable diagrams in place.

A run prints what it did, and the same lines go to `result.log` next to the document:

```text
Warnings: 1 (see result.log)
md2nativedocx: warning: diagram 2, line 9: Unsupported line ignored: Order ~~> Foo
md2nativedocx (info): diagram 3, line 21: Native shapes used (diagram shape not recognized by SmartArt export).
Wrote result.docx
```

Each warning names its diagram (the second ` ```mermaid ` or ` ```plantuml ` block here) and the line of
that block's opening fence in `input.md`. Fix that block in `input.md`, then run the same command on the
whole document again, until the warnings left are ones you accept. Exit code `0` means `result.docx` was
written, warnings or not. An `(info)` line is not a warning and is not counted: it says why a correct
diagram (here a flowchart with a loop) was drawn as editable shapes rather than SmartArt. Leave that block
as it is.

### In scripts and CI

| Exit code | Meaning |
|---|---|
| `0` | The document was written. Warnings, if any, are on stderr and in `<output>.log` |
| `1` | No document: input not found or unreadable, Pandoc missing or failed, post-processing failed |
| `2` | Usage error: unknown option, missing input or `-o`, a path outside the working directory, a `--lang` that is not a language tag, unsupported output extension, `-o` naming the input, missing `--reference-doc`, output locked by Word |

What exit `0` does **not** tell you:

- **Warnings.** A diagram that could not be converted becomes a note in the document and is counted as a
  warning (`Warnings: N` on stdout, the `Warnings: N` line of the `.log`). Fail the job on it yourself if
  that matters to you.
- **Schema validity.** The `.log`'s *Word compatibility check* says `Not checked` unless the Open XML
  validator is configured (`MD2NATIVEDOCX_OXML_VALIDATOR_DLL`). Even when it passes, schema validity does
  not prove how Word renders the document or recomputes its fields.
- **The template.** `MD2NATIVEDOCX_REFERENCE_DOC` pointing at a missing file falls back to the bundled
  template with a warning; use `--reference-doc` for a hard failure.

Keep the document and its `.log` as job artifacts. If only the `.log` cannot be written, the document is
kept, the problem is reported on stderr, and the exit code stays `0`.

## What the document gets

Pandoc reads the Markdown and writes headings, lists, tables, footnotes, code and LaTeX math (as Word
equations: `$…$`, GitHub's `` $`…`$ ``, `$$…$$`, LaTeX's `\(…\)` and `\[…\]`, a ` ```math ` block, or a ` ```latex ` block that is one formula, as AI assistants write them;
` ```tex ` stays code); a table takes the full text width, its columns in proportion to the dashes of its `|---|` line. On top of
that:

| In the Markdown | In the `.docx` |
|---|---|
| ` ```mermaid `, ` ```plantuml ` / ` ```puml ` | A SmartArt graphic when the diagram fits one (processes, cycles, org charts, mindmaps, timelines, kanban boards…), a Word chart with editable data for `pie`, `xychart` and `radar`, individually selectable shapes with attached connectors otherwise |
| `![…](a.png){#fig:a}`, `: Caption {#tbl:b}`, a diagram's `caption="…"` | Numbered captions in `SEQ` fields (pandoc-crossref and Quarto syntaxes) |
| `@fig:a`, `@Fig:a`, `[-@tbl:b]`, `[@fig:a; @fig:c]` | Cross-references as `REF` fields to the caption |
| `[@key]` with `bibliography:` / `references:` or `--bibliography` | Citations and a bibliography in the `--csl` style (Chicago author-date by default) |
| `{++…++}`, `{--…--}`, `{~~a~>b~~}`, `{>>…<<}`, `{==…==}` | Tracked changes, comments and highlight; author from `revision-author:` or `author:` |
| `> [!NOTE]`…, `> [!info] Title`, `::: {.callout-tip}` | A one-column table in the `Callout Note`… table styles of the template |
| `--toc` | A table of contents field, refreshed when Word opens the file, titled in the document's language |
| `lof: true`, `lot: true` in the front matter | Word's tables of figures and of tables, already filled in (`.odt`: LibreOffice's indexes) |
| `headertext`, `footertext` (one value centred, two left and right) | A header and a footer, in the template's `Header` and `Footer` styles |
| `page-numbering: "1 / 1"` (or `"1"`, `"i"`, `"A"`, `none`) | `PAGE` and `NUMPAGES` fields: "Page 2 of 4" in the document's language |
| `titlepage: true` | The title block alone on page 1, without header or footer |

The header, footer and page keys are Pandoc's own (ConTeXt's and Typst's), so the same Markdown gives the same
PDF; they apply to the `.docx` for now, and a template of your own (`--reference-doc`) keeps its own header and
footer, with a warning. The `.odt` gets the callouts, caption and reference fields, citations and real tracked changes too. Per
diagram type: [`docs/coverage.md`](https://github.com/nicolasbridelance/md2nativedocx/blob/main/docs/coverage.md).

### Diagram settings

| Variable | Effect |
|---|---|
| `MD2NATIVEDOCX_ENABLE_SMARTART=0` | No SmartArt: those diagrams as shapes. Same as `--no-smartart` |
| `MD2NATIVEDOCX_NATIVE_CHARTS=0` (or `pie,xychart`) | No Word charts (or only those types) |
| `MD2NATIVEDOCX_SMARTART_STYLE` | SmartArt look: `simple`, `subtle` (default), `moderate`, `intense-accent`, `colorful`, `colorful-moderate`, `intense` |

### LibreOffice (`.odt`)

```sh
md2nativedocx report.md -o report.odt
```

Writes an OpenDocument text for LibreOffice: the document as Pandoc converts it, and each flowchart as one
group of native LibreOffice shapes (boxes, diamonds, cylinders…) with connectors attached to them, which
follow a box you move (*F3* enters the group), subgraphs as containers, `classDef`/`style`/`linkStyle`
colours kept. So are the types drawn as flowcharts (agent flows, use cases, PlantUML activity, use case, component, deployment, mind map and WBS diagrams). Other diagram types become a note in their place for now. The page is A4 with 2.54 cm
margins; the page and typography variables below, SmartArt and charts apply to `.docx` only. Pandoc
writes the whole file, with a reference document and template shipped in `assets/` (see
`THIRD_PARTY_NOTICES.md` for the template's BSD-3 notice).

From code: `convert(markdown, { format: 'odt' })`.

### PDF

```
md2nativedocx report.md -o report.pdf
```

The document in the styles of the `.docx`, its text selectable and its diagrams vector graphics, printed by the
Chrome, Edge or Chromium already on the machine: nothing is downloaded. `MD2NATIVEDOCX_BROWSER` gives the path of
another. Footnotes, citations, captions, references, callouts and revisions are in it; the page size, orientation
and margins are those set for the `.docx` (`MD2NATIVEDOCX_PAGE_SIZE`…). Pictures of your disk are in it too: PNG, JPEG,
GIF, WebP and BMP, up to 20 MB each and 100 MB together, never with `--sandbox`. Not in it yet, each with a warning: SVG
files, pictures at a web address or on a network share (never fetched), the table of contents, headers, footers and the title page. Links other than `http`,
`https`, `mailto`, `tel` or inside the document keep their text only.

The page runs no script and fetches nothing, and the browser works with an empty profile of its own, not yours.

From code: `convert(markdown, { format: 'pdf' })`, with `browserBin` for another browser.

### draw.io (`.drawio`)

```sh
md2nativedocx doc.md -o doc.drawio
md2nativedocx flow.mmd -o flow.drawio
```

From code: `convert(markdown, { format: 'drawio' })`, which needs no Pandoc.

Writes one draw.io file (diagrams.net), one page per diagram, named after the diagram's `title:`, else the
heading before it (the file name, for a `.mmd` or `.puml`). Each page is draw.io's own shapes (diamonds,
cylinders, stick figures…), connectors attached to them that follow a shape you move, and subgraphs as
containers that carry their contents; `classDef`/`style`/`linkStyle` colours kept. Flowcharts and the types
drawn as flowcharts (PlantUML activity, use case, component, deployment, mind map and WBS diagrams, agent flows, use
cases), class diagrams (Mermaid and PlantUML) as draw.io's UML classes, one row per member, state
diagrams (both languages), composite states as containers, ER diagrams (both languages) as draw.io's tables
with crow's-foot ends, and sequence diagrams (both languages and ZenUML) as draw.io's UML lifelines, for now;
any other type becomes a page holding a note, and a warning. Text outside diagrams is not
exported. Pandoc is not involved. The file is plain, uncompressed XML: it reads in a Git diff.

### From draw.io to Word

```sh
md2nativedocx schema.drawio -o schema.docx
md2nativedocx schema.drawio -o schema.odt
```

Each page is drawn as native, editable shapes with attached connectors, in its own colours, under a heading with the
page's name when the file has several. draw.io is not needed. Pictures, links and hidden elements are left out, and
special shapes (cloud icons, logic gates) become rectangles; the warnings count them. The file is treated as untrusted:
nothing it names is opened, and a file above 20 MB, or one that is not a plain draw.io drawing, is refused.
From code: `convert({ path: 'schema.drawio' }, { format: 'docx' })`.

## From Word back to Markdown

```sh
md2nativedocx report.docx -o report.md
```

A `.docx` input with a `.md` output goes the other way, with the engine of the Word add-in: the title block becomes
YAML front matter, with the document's language, header, footer and page numbering (a header with more than a line of
text and a page number, such as a logo, is left out with a warning), tracked changes and comments become CriticMarkup,
callouts `> [!NOTE]`, numbered captions and cross-references `{#fig:x}` and `@fig:x`, and the diagrams md2nativedocx
wrote (flowcharts, SmartArt, charts) their ```` ```mermaid ```` source, edits made in Word included. A diagram whose
text the document keeps (every `.docx` md2nativedocx writes, unless `--no-diagram-source`) comes back as that exact
Mermaid or PlantUML text, `%%` comments included, with the edits made in Word that it can take; an edit it cannot take
is said in a warning. Markdown that comes back converts to the same document again. Lists written `a.`, `iv.` or `(1)`
keep their markers; a list made in Word is numbered `1.`, since GitHub shows letters as plain text. An arrow left
attached to nothing in Word (its box was deleted), or a label without its arrow, is left out of its diagram.

Pictures are written as files in `report-images/`, beside the Markdown (`--images <folder>` to choose another), and
shown where they were. They come at their original size: plain Markdown has no width, so only a picture with a
numbered caption keeps the one it has in Word. A file already in that folder is never replaced. PNG, JPEG, GIF, WebP
and BMP are taken; any other format (EMF, SVG alone…) and pictures linked from outside the document leave
`[image: …]`, other drawings `[drawing: …]` with their alternative text, and each is counted in a warning. With
`-o -` the Markdown goes to standard output.

The file is read with care, since it may come from anyone: the bytes actually decompressed are counted while
inflating (the sizes an archive announces are not trusted); above 50 MB the CLI stops unless you pass
`--allow-large-input`, and above 200 MB it refuses; encrypted, ZIP64 and multi-disk archives, more than
10 000 entries, odd entry names and any XML document type or entity declaration are refused. Pandoc runs
with `--sandbox`, and links other than `http`, `https`, `mailto` and `tel` keep their text only.

From code: `docxToMarkdown(bytesOrPath, { allowLarge, imageFolder })` resolves to `{ markdown, report, warnings,
images }`. With `imageFolder: 'report-images'` the Markdown names the pictures there, and `images` holds their
`{ name, data }` for you to write; without it they stay `[image: …]`.

### Merging Word's edits into your Markdown

```sh
md2nativedocx edited.docx --merge-into notes.md -o merged.md
```

When the document was made from a Markdown file you still have, this carries the edits made in Word into it
instead of writing a new one. Whatever was left alone in Word keeps your text to the character. An edited
paragraph is edited in place, so its line breaks and citations stay. A flowchart gets the smallest edit of its
Mermaid: a box or an arrow renamed, recoloured, added or deleted. In a sequence, class, state or
entity-relationship diagram, Mermaid or PlantUML: a text changed, a message, relation, transition or note deleted, a class member or an
attribute changed, added or deleted, and a class, state or entity deleted with its arrows and notes (a composite state, with the
states inside it). A box added in Word to a class, state or entity-relationship diagram is declared at the end of
it, and so is an arrow attached at both ends in a class or state diagram. In a sequence diagram, an arrow drawn from one lifeline to
another becomes a message, at its height, with the text just above it, and a box drawn to the right of the participants a participant. Tracked changes and comments arrive as
CriticMarkup.

`notes.md` is never written to: compare `merged.md` with it. The merged file is converted again and compared with
the Word document, and what differs is listed, with its line when it is known. Not carried over, always with a
warning:

- an edit on something the conversion wrote (a formatted citation, the bibliography);
- a participant deleted from a sequence diagram; a class, state or entity deleted while an arrow or a note tied to it is
  still drawn; an arrow added to an
  entity-relationship diagram (its cardinalities are not in the drawing), or one not attached at both ends in a class or state diagram;
- in a sequence diagram, an arrow that does not go from one lifeline to another or is right after an `activate`, `deactivate`, `create`
  or `destroy` line, and a participant added between two others;
- a PlantUML name in quotes that is its own id (`"Web site" -> B`): `participant "Web site" as W` can be renamed in Word;
- an edit in a diagram that cannot be read back from Word (C4…);
- cells merged in Word in a table written with pipes (a grid table takes them), or an edit that does not fit in a table drawn with
  spaces instead of `|` (other tables are merged cell by cell, diagrams included, with the rows and columns added,
  deleted or moved);
- a box moved into or out of a subgraph;
- pictures added in Word, which are only named.

**If you know the document will come back,** convert it with `--no-smartart`: a flowchart drawn as shapes keeps its
Mermaid ids in Word. SmartArt only has its texts: boxes renamed there do come back, but one renamed next to one
added can be taken for the other. Leave SmartArt on for mindmaps, timelines and
the like: their renamed texts come back from SmartArt, not from shapes.

Give the `--lang`, `--bibliography` and `--csl` the document was made with. A document that does not look made from
that Markdown is refused.

## Configuration

Page layout, typography, table of contents, and other export options are set via environment
variables (the same ones the VS Code extension's settings map to). The full list, with values and defaults, is in
[`docs/interfaces.md`](https://github.com/nicolasbridelance/md2nativedocx/blob/main/docs/interfaces.md#environment-variables),
which also says what a version number promises about them.

### Document language

Word checks spelling and grammar in the document's language. It is `en-US`, the bundled template's,
unless you choose another, so the same Markdown gives the same document on every machine, your own and
the CI's alike. To choose one, either:

- put `lang: fr-FR` in the Markdown's front matter, which always wins;
- or pass `--lang fr-FR`, `MD2NATIVEDOCX_LANG=fr-FR` or `convert(markdown, { lang: 'fr-FR' })`, used when
  the Markdown sets none.

A tag without a region gets its likely one (`fr` becomes `fr-FR`, `zh` becomes `zh-CN`).

A document whose front matter declares a right-to-left language (`lang: ar`, `he`, `fa`, `ur`…) and sets no
`dir:` is written right to left, as with `dir: rtl`: paragraphs, headings and tables read right to left in
Word. Put `dir: ltr` to keep it left to right. Only the Markdown's own `lang:` counts: `--lang ar-SA` sets the
language Word checks, never the direction.

## Very large diagrams

A diagram with more than 500 nodes (subgraph boxes included) or 800 edges is not laid out: the document
still converts, the diagram is replaced by a grey note saying why, and a warning goes to stderr and the
`.log`. This keeps one pathological block from running for minutes. In `@md2nativedocx/core`, `renderDiagram()`
throws a `DiagramTooLargeError` instead, and takes `maxNodes`, `maxEdges` and `maxSourceLength` to change the limits.

## From Node: `convert()`

The same conversion as a function, for a Node application, a build script or a server, without spawning
the CLI. Pandoc must still be installed.

```js
import { writeFile } from 'node:fs/promises';
import { convert, ConversionError } from '@md2nativedocx/cli';

const { document, warnings } = await convert('# Report\n\n```mermaid\ngraph LR\n  A --> B\n```\n', {
  layout: { pageSize: 'A4', margins: 'narrow' },
  toc: true,
});
await writeFile('report.docx', document);
```

`convert()` takes Markdown text, or `{ path }` of a file, and resolves to `{ document, warnings,
diagnostics, notes, pandocStderr }`; `document` is the `.docx` as a `Buffer`. `diagnostics` holds the same
problems as `warnings`, as data: `{ message, diagram, language, line }`, where `diagram` is the block's
number in the document (1 for the first ```` ```mermaid ```` or ```` ```plantuml ````) and `line` its opening
fence, left out when it cannot be found for certain. `notes` has the same shape and needs no fix (a
flowchart SmartArt cannot take, drawn as shapes). It reads no environment variable: every setting
is an option (types in `src/convert.d.mts`, mirroring the variables above). A failure is a
`ConversionError` whose `stage` is `setup`, `pandoc`, `postprocess`, `print` (PDF) or `write`. To render a single diagram without
Pandoc, use `renderDiagram()` from `@md2nativedocx/core`.

## License

CC0-1.0 (public domain). See the [main repository](https://github.com/nicolasbridelance/md2nativedocx)
for compliance/licensing details, including third-party notices for Pandoc (GPL-2.0-or-later,
invoked as a separate subprocess, never bundled).
