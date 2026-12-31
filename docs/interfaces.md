# Interfaces frozen by 1.0.0

> What someone can build on without it breaking under them: the command line, the VS Code settings, `convert()`, the API of
> `core` and the form of the diagram text kept in a `.docx` (ADR 0023, §E.5 and §F). From `1.0.0` on, changing any of it
> takes a major version. Until then it is what `1.0.0` will freeze, and can still change.
>
> `scripts/interfaces.test.mjs` compares the lists below with the code, both ways: an option, a setting or a field that appears,
> goes or is renamed fails the build until this file says so. Keep the form of the tables and lists, the test reads them.

## The rule

| Change | Version |
|---|---|
| Remove or rename something listed here, narrow what it accepts, change its meaning or its default | major |
| Add an option, a variable, a setting, an exported function, an optional field | minor |
| Add a value to something these interfaces **return** (an error stage, a diagram type, a kind of warning) | minor: handle a value you do not know |
| Fix a behaviour that contradicts its documentation | patch |

Before a major version removes something, a minor one says it is deprecated and keeps it working.

Not covered, and free to change in any version:

- anything not listed here, the files inside the packages included (only their entry points can be imported);
- the wording of messages, warnings, logs and help; how many warnings a document gets;
- how a document looks: the bundled template, sizes, positions, colours, and which diagrams become SmartArt, charts or shapes;
- the exact XML written, but for the kept diagram text below;
- the packages `@md2nativedocx/pandoc-filter`, `@md2nativedocx/pptx` and `@md2nativedocx/clipboard`, which serve the others, the MCP server's tools,
  and the ids of the VS Code commands;
- the oldest Node.js, Pandoc and VS Code supported: raising one is a minor version, said in the release notes.

What a document keeps through Word is the other half of `1.0.0`, guaranteed by ADR 0023 §A and proved by `test-corpus/roundtrip/`.

## 1. Command line (`@md2nativedocx/cli`, command `md2nativedocx`)

The extensions of the input and of `-o` choose what is done:

| Form | Input | Output |
|---|---|---|
| Convert | `.md`, `.markdown`, `.mdown`, `.mkd`, `.mkdn`, `.qmd`, `.rmd`; one diagram: `.mmd`, `.mermaid`, `.puml`, `.plantuml` | `.docx`, `.odt`, `.pdf`, `.pptx`, `.drawio` |
| Convert a draw.io file | `.drawio` | `.docx`, `.odt` |
| Read back | `.docx` | `.md`, or `-` for standard output |
| Merge | `.docx`, with `--merge-into <original.md>` | the merged Markdown, never the original |
| Check | `.docx`, with `--check` | nothing written |

Each form takes its own options and refuses the others:

| Option | Accepted by |
|---|---|
| `-o`, `--output <file>` | every form but check |
| `--reference-doc <file>` | docx (refused for a `.pdf`) |
| `--toc` | docx |
| `--no-smartart` | docx |
| `--no-diagram-source` | docx |
| `--lang <tag>` | docx, pptx, merge |
| `--bibliography <file>`, repeatable | docx, pptx, merge |
| `--csl <file>` | docx, pptx, merge |
| `--sandbox` | docx, pptx, drawio, merge |
| `--slide-level <1-6>` | pptx |
| `--diagrams-only` | pptx |
| `--show-source` | pptx |
| `--images <folder>` | read |
| `--allow-large-input` | read, merge, check |
| `--merge-into <file>` | merge |
| `--check` | check |
| `--version`; `-h`, `--help` | alone |

*docx* stands for `.docx`, `.odt` and `.pdf`, which share one parser. An option wins over its variable.

A relative path must stay inside the working directory; an absolute path may point anywhere.

| Exit code | Convert, read back, merge | Check |
|---|---|---|
| `0` | written, with or without warnings | the document conforms |
| `1` | input not found, or the conversion failed | it does not |
| `2` | wrong usage, or the output cannot be written | it could not be checked |

With `-o -`, standard output holds the Markdown and nothing else.

### Environment variables

Read by the command line only; `convert()` never looks at them. `1` turns a switch on, `0` off.

| Variable | Value | Default |
|---|---|---|
| `MD2NATIVEDOCX_PAGE_SIZE` | `A3`, `A4`, `Letter`, `Legal` | `A4` |
| `MD2NATIVEDOCX_ORIENTATION` | `portrait`, `landscape` | `portrait` |
| `MD2NATIVEDOCX_MARGINS` | `normal`, `narrow`, `moderate`, `wide` | `normal` |
| `MD2NATIVEDOCX_MARGINS_CUSTOM_TOP` | centimetres, over the preset | none |
| `MD2NATIVEDOCX_MARGINS_CUSTOM_RIGHT` | centimetres, over the preset | none |
| `MD2NATIVEDOCX_MARGINS_CUSTOM_BOTTOM` | centimetres, over the preset | none |
| `MD2NATIVEDOCX_MARGINS_CUSTOM_LEFT` | centimetres, over the preset | none |
| `MD2NATIVEDOCX_HEADING_FONT` | font name | the template's |
| `MD2NATIVEDOCX_BODY_FONT` | font name | the template's |
| `MD2NATIVEDOCX_FONT_SIZE` | points | the template's |
| `MD2NATIVEDOCX_LINE_SPACING` | `single`, `1.15`, `1.5`, `double` | the template's |
| `MD2NATIVEDOCX_JUSTIFY` | `both`, `right`, `center` | left |
| `MD2NATIVEDOCX_ACCENT_COLOR` | `RRGGBB` | the template's |
| `MD2NATIVEDOCX_TABLE_HEADER_COLOR` | `RRGGBB` | the template's |
| `MD2NATIVEDOCX_FOOTER_PAGE_NUMBER` | switch | off |
| `MD2NATIVEDOCX_LANDSCAPE_TABLES` | switch | off |
| `MD2NATIVEDOCX_LANDSCAPE_DIAGRAMS` | switch | off |
| `MD2NATIVEDOCX_REFERENCE_DOC` | template path; a missing file gives a warning, not a failure | the bundled one |
| `MD2NATIVEDOCX_TOC` | switch | off |
| `MD2NATIVEDOCX_TOC_DEPTH` | 2 to 4 | 3 |
| `MD2NATIVEDOCX_LANG` | language tag, when the Markdown sets none | `en-US` |
| `MD2NATIVEDOCX_EMOJI_FONT` | switch | on |
| `MD2NATIVEDOCX_ENABLE_SMARTART` | switch | on |
| `MD2NATIVEDOCX_SMARTART_STYLE` | the values of `md2nativedocx.smartArt.style` below | `subtle` |
| `MD2NATIVEDOCX_SMARTART_DRAWING` | switch | on |
| `MD2NATIVEDOCX_NATIVE_CHARTS` | switch, or a list from `pie`, `xychart`, `radar` separated by commas | on |
| `MD2NATIVEDOCX_DIAGRAM_SOURCE` | switch | on |
| `MD2NATIVEDOCX_MAX_DRAWING_CX` | EMU | the page's usable width |
| `MD2NATIVEDOCX_MAX_DRAWING_CY` | EMU | the page's usable height |
| `MD2NATIVEDOCX_SANDBOX` | switch | off |
| `MD2NATIVEDOCX_PANDOC_BIN` | Pandoc's path | `pandoc` on `PATH` |
| `MD2NATIVEDOCX_TIMEOUT_MS` | milliseconds given to Pandoc, `0` for no limit | `600000` |
| `MD2NATIVEDOCX_BROWSER` | path of the browser that prints a `.pdf` | the first of Edge, Chrome, Chromium found |
| `MD2NATIVEDOCX_OXML_VALIDATOR_DLL` | the Open XML validator's path, for the check written in the log | no check |
| `MD2NATIVEDOCX_DOTNET_BIN` | the `dotnet` that runs it | `dotnet` on `PATH` |

The other `MD2NATIVEDOCX_*` variables found in the code pass values between the project's own programs: not an interface.

## 2. VS Code settings

Names, values and defaults, as VS Code stores them in `settings.json`.

| Setting | Value | Default |
|---|---|---|
| `md2nativedocx.outputDirectory` | string | `""` |
| `md2nativedocx.timestampExports` | boolean | `true` |
| `md2nativedocx.referenceDocument` | string | `""` |
| `md2nativedocx.smartArt.enabled` | boolean | `true` |
| `md2nativedocx.smartArt.style` | `simple`, `subtle`, `moderate`, `intense-accent`, `colorful`, `colorful-moderate`, `intense` | `"subtle"` |
| `md2nativedocx.nativeCharts.enabled` | boolean | `true` |
| `md2nativedocx.pptx.showSource` | boolean | `false` |
| `md2nativedocx.diagramSource.enabled` | boolean | `true` |
| `md2nativedocx.layout.pageSize` | `A3`, `A4`, `Letter`, `Legal` | `"A4"` |
| `md2nativedocx.layout.orientation` | `portrait`, `landscape` | `"portrait"` |
| `md2nativedocx.layout.margins` | `normal`, `narrow`, `moderate`, `wide`, `custom` | `"normal"` |
| `md2nativedocx.layout.marginsCustomTop` | number, 0.1 to 15 | `2.5` |
| `md2nativedocx.layout.marginsCustomRight` | number, 0.1 to 15 | `2.5` |
| `md2nativedocx.layout.marginsCustomBottom` | number, 0.1 to 15 | `2.5` |
| `md2nativedocx.layout.marginsCustomLeft` | number, 0.1 to 15 | `2.5` |
| `md2nativedocx.layout.footerPageNumber` | boolean | `false` |
| `md2nativedocx.layout.landscapeTables` | boolean | `false` |
| `md2nativedocx.layout.landscapeDiagrams` | boolean | `false` |
| `md2nativedocx.typography.headingFont` | string | `""` |
| `md2nativedocx.typography.bodyFont` | string | `""` |
| `md2nativedocx.typography.fontSize` | number, 9 to 14 | `11` |
| `md2nativedocx.typography.lineSpacing` | `default`, `single`, `1.15`, `1.5`, `double` | `"default"` |
| `md2nativedocx.typography.justify` | `left`, `right`, `center`, `both` | `"left"` |
| `md2nativedocx.typography.accentColor` | string | `""` |
| `md2nativedocx.typography.tableHeaderColor` | string | `""` |
| `md2nativedocx.toc.enabled` | boolean | `false` |
| `md2nativedocx.toc.depth` | number, 2 to 4 | `3` |
| `md2nativedocx.emoji.forceColorFont` | boolean | `true` |
| `md2nativedocx.wordCompatibilityCheck.enabled` | boolean | `true` |
| `md2nativedocx.sandbox.enabled` | boolean | `false` |
| `md2nativedocx.document.language` | string | `""` |
| `md2nativedocx.pandoc.downloadUrl` | string | `""` |
| `md2nativedocx.pandoc.sha256` | string | `""` |
| `md2nativedocx.dotnet.downloadUrl` | string | `""` |
| `md2nativedocx.dotnet.sha512` | string | `""` |

## 3. `convert()` and `docxToMarkdown()` (`@md2nativedocx/cli`)

The whole entry point of the package; the meaning and default of each field are in its types (`packages/cli/src/convert.d.mts`).
A field with `?` may be absent.

- `convert(source, options?)`
- `docxToMarkdown(source, options?)`
- `LayoutOptions`: `pageSize?`, `orientation?`, `margins?`, `marginsCustomCm?`, `headingFont?`, `bodyFont?`, `fontSizePt?`, `lineSpacing?`, `justify?`, `accentColor?`, `tableHeaderColor?`, `footerPageNumber?`, `landscapeTables?`, `landscapeDiagrams?`
- `ConvertOptions`: `format?` (`docx`, `drawio`, `odt`, `pdf`, `pptx`), `slideLevel?`, `diagramsOnly?`, `showSource?`, `browserBin?`, `cwd?`, `referenceDoc?`, `layout?`, `lang?`, `toc?`, `tocDepth?`, `emojiFont?`, `smartArt?`, `smartArtStyle?`, `smartArtDrawing?`, `diagramSource?`, `nativeCharts?`, `maxDrawingCx?`, `maxDrawingCy?`, `pandocBin?`, `timeoutMs?`, `sandbox?`, `bibliography?`, `csl?`, `nodeBin?`
- `ConversionDiagnostic`: `message`, `diagram?`, `language?`, `line?`
- `ConvertResult`: `slideCount?`, `document`, `warnings`, `diagnostics`, `notes`, `pandocStderr`
- `ConversionError`, an `Error`: `stage` (`pandoc`, `postprocess`, `print`, `setup`, `write`), `pandocStderr`
- `WordMarkdownReport`: `unsafeLinks`, `images`, `drawings`, `looseEnds`, `tablesFlattened`, `revisions`, `comments`, `headersLeft?`, `beyond?`

`warnings` and `diagnostics` say the same problems, as text and as data; `notes` never counts among them. No file is left on
the disk, and a conversion that fails rejects with a `ConversionError`.

## 4. `@md2nativedocx/core`

These exports, and no other (`diagramType` and `type` hold the values of `detectDiagramType()`):

- `renderDiagram(source, options?)`
- `RenderOptions`: `smartArt?`, `smartArtStyle?` (`colorful-moderate`, `colorful`, `intense-accent`, `intense`, `moderate`, `simple`, `subtle`), `smartArtDrawing?`, `nativeCharts?`, `newPartId?`, `maxSourceLength?`, `maxDrawingCx?`, `maxDrawingCy?`, `maxNodes?`, `maxEdges?`, `maxWork?`
- `RenderResult`: `kind` (`chart`, `shapes`, `smartart`), `fragment`, `parts`, `metadata`
- `RenderMetadata`: `diagramType`, `label`, `warnings`, `notes`, `textFit?`
- `TextFit`: `nodeTextPt`, `readable`
- `RenderedPart`
- `SmartArtPart`: `kind` (`smartart`), `id`, `dataXml`, `layoutXml`, `colorsXml`, `styleXml`, `drawingXml?`
- `ChartPart`: `kind` (`chart`), `id`, `chartXml`, `workbook`, `hasWorkbook`
- `ChartWorkbook`: `sheetName`, `header`, `rows`
- `NativeChartType`: `pie`, `radar`, `xychart`
- `SMARTART_STYLES`
- `SmartArtStyle`: `colorful-moderate`, `colorful`, `intense-accent`, `intense`, `moderate`, `simple`, `subtle`
- `CanvasOptions`: `maxDrawingCx?`, `maxDrawingCy?`, `maxNodes?`, `maxEdges?`, `maxWork?`
- `DiagramTooLargeError`, an `Error`: `limit` (`edges`, `nodes`, `source`, `work`), `actual`, `max`
- `DiagramLimit`: `edges`, `nodes`, `source`, `work`
- `DEFAULT_MAX_SOURCE_LENGTH`
- `DEFAULT_MAX_NODES`
- `DEFAULT_MAX_EDGES`
- `DEFAULT_MAX_WORK`
- `buildDiagramTooLargeNoteXml(error)`
- `renderDiagramOdf(source, options?)`
- `OdfRenderOptions`: `idPrefix?`, `maxSourceLength?`, `maxDrawingCx?`, `maxDrawingCy?`, `maxNodes?`, `maxEdges?`, `maxWork?`
- `OdfRenderResult`: `fragment`, `automaticStyles`, `metadata`
- `ODF_STYLE_NAMES`
- `ODF_GRAPHIC_DEFINITIONS`
- `buildOdfDiagramTooLargeNote(error, idPrefix?)`
- `renderDiagramDrawio(source, options?)`
- `DrawioRenderOptions`: `fallbackPageName?`, `maxSourceLength?`, `maxNodes?`, `maxEdges?`, `maxWork?`
- `DrawioRenderResult`: `page`, `metadata`
- `DrawioPage`: `name`, `graphModel`
- `buildDrawioFile(pages)`
- `drawioNotePage(message, name)`
- `renderDrawioFile(bytes, options)`
- `DrawioFileOptions`: `format` (`docx`, `odt`), `inflate`, `idPrefix?`, `maxDrawingCx?`, `maxDrawingCy?`
- `DrawioFileResult`: `pages`
- `DrawnDrawioPage`: `name`, `fragment`, `automaticStyles`, `warnings`, `smallestTextPt`
- `DrawioRefusedError`, an `Error`: `reason`
- `Inflater`
- `planRendering(source, settings)`
- `RenderingSettings`: `smartArt`, `nativeCharts`
- `RenderingPlan`: `type`, `label`, `rendering` (`chart`, `invalid`, `shapes`, `smartart`), `smartArt?`, `smartArtRejected?`, `smartArtWouldApply?`, `chartWouldApply?`, `error?`
- `detectDiagramType(text)`

A `fragment` is one or more paragraphs to insert in the document, and refers to its `parts` through the placeholders its types
describe (`SMARTART_PLACEHOLDER:<id>:dm`, `:lo`, `:qs`, `:cs`, `:dr`; `CHART_PLACEHOLDER:<id>`). `core` reads no file, runs no program and
opens no connection.

**The rest of what the package exports is not covered**: the parser and translator of each diagram type, their syntax trees
(`parsePlantUml()` included), the SmartArt generators. They follow Mermaid's and PlantUML's syntax and this project's own needs.

## 5. The diagram text kept in a `.docx`

Written by every tool of the project that makes a `.docx`, and by the Word add-in (ADR 0016, ADR 0018). Another program may read it, or
write it, in this form.

One custom XML part per diagram (`customXml/itemN.xml`), its text escaped, with `\n` line ends:

```xml
<diagram xmlns="https://md2nativedocx.com/ns/diagram-source" id="0123456789abcdef" xml:space="preserve">flowchart LR
  a[&quot;R &amp; D&quot;] --&gt; b</diagram>
```

The diagram's paragraph is in a content control, not shown by Word, whose tag names the part:

```xml
<w:tag w:val="md2nativedocx:0123456789abcdef"/>
```

- The id is 16 lowercase hexadecimal digits, one per diagram in the document.
- A text starting with `@start` is PlantUML; any other is Mermaid.
- A reader finds the part by its namespace and its id, never by its file name or its prefix: Word may write both again.
- This project does not read a part above 200,000 characters, one with a `<!` (document type, comment, CDATA), or an id of another form.
- The drawing may have been edited in Word since: the text says what the diagram was made from.

A later version may write another form, under another namespace. Every later version keeps reading this one.
