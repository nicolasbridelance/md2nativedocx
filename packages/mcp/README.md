# @md2nativedocx/mcp — Word documents from your AI assistant

Your AI assistant writes Markdown, you get a Word document (or a PowerPoint deck, or a PDF), its Mermaid and PlantUML diagrams editable in
Word. Open source (CC0), and the server runs on your own computer. Guide: <https://md2nativedocx.com/mcp-server/>.

MCP server (stdio) over md2nativedocx. Two tools, no document logic of its own:

| Tool | Does | Calls |
|---|---|---|
| `render_diagram` | Renders one Mermaid (or PlantUML sequence, class, object, entity-relationship, state, activity, use case, component, deployment, mind map, WBS, Gantt, EBNF or JSON) diagram; returns its kind, detected type, warnings, notes, and the XML fragment on request | `renderDiagram()` from `@md2nativedocx/core` |
| `convert_document` | Converts Markdown to a `.docx` (or a `.pptx`, a `.pdf` or a `.drawio`, by its extension) written under the server root; returns the path and the warnings, each with its diagram number and Markdown line (`diagnostics`), and the notes that need no fix | `convert()` from `@md2nativedocx/cli` (needs Pandoc, and for a `.pdf` Chrome, Edge or Chromium; a `.drawio` needs neither) |

```json
{ "mcpServers": { "md2nativedocx": { "command": "npx", "args": ["-y", "@md2nativedocx/mcp"] } } }
```

## From Markdown to the final `.docx`

Send the whole Markdown document to `convert_document` in one call: it writes the final `.docx`, text,
tables and editable diagrams together. `render_diagram` is for checking one diagram; its fragment is not
meant to be assembled into a document by hand.

`convert_document` also takes `toc`, `smartArt` and `landscapeDiagrams` (off by default): a flowchart moves
to a landscape page only when that takes its text from below 7 pt to 7 pt or more; the page before may be
left partly empty. Without it, the "text too small" warning says when it would help.

An `outputPath` ending in `.pptx` gives the whole document as slides: each `##` heading starts one (`slideLevel` picks another
level), what does not fit goes on to the next, and diagrams are editable shapes. A Markdown of diagrams only gives one slide
per diagram. The Markdown's pictures are left out, with a warning, as in every format here.

An `outputPath` ending in `.drawio` gives a draw.io file with the diagrams only, one page each, as draw.io's own shapes;
the text around them is left out. Flowcharts, class, state, ER and sequence diagrams are drawn; another type becomes a
note, with a warning. The other options do not apply.

The Markdown's front matter sets the rest: `title`, `author`, `lang`, and for a report to print or file `headertext`,
`footertext`, `page-numbering: "1 / 1"`, `titlepage: true`, `lof: true` and `lot: true` (lists of figures and tables).

A call, with a loop in the first diagram and a mistyped arrow in the second:

```json
{
  "name": "convert_document",
  "arguments": {
    "outputPath": "report.docx",
    "markdown": "# Release report\n\n```mermaid\nflowchart LR\n  A[Draft] --> B{Approved?}\n  B -->|no| A\n  B -->|yes| C[Publish]\n```\n\n```mermaid\nclassDiagram\n  Order --> Customer\n  Order ~~> Invoice\n```\n"
  }
}
```

Its reply names the file and every warning, as lines and as data, then the notes:

```json
{
  "outputPath": "/work/report.docx",
  "bytes": 12393,
  "warnings": ["warning: diagram 2, line 10: Unsupported line ignored: Order ~~> Invoice"],
  "diagnostics": [
    { "message": "Unsupported line ignored: Order ~~> Invoice", "diagram": 2, "language": "mermaid", "line": 10 }
  ],
  "notes": [
    { "message": "Native shapes used (diagram shape not recognized by SmartArt export).", "diagram": 1, "language": "mermaid", "line": 3 }
  ]
}
```

`diagram` counts the ` ```mermaid ` / ` ```plantuml ` blocks from 1, `line` is that block's opening fence in
the Markdown (left out when it cannot be found for certain). To fix a warning, correct that block and call
`convert_document` again with the whole document and a new `outputPath`, since an existing file is never
overwritten. `notes` need no fix: they say why a correct diagram (here a flowchart with a loop) was drawn
as editable shapes rather than SmartArt. Leave those blocks as they are.

## Checking one diagram

```json
{ "name": "render_diagram", "arguments": { "source": "flowchart LR\n  A[Draft] --> B[Review] --> C[Publish]" } }
```

```json
{
  "kind": "shapes",
  "diagramType": "flowchart",
  "label": "Flowchart",
  "warnings": [],
  "notes": [],
  "parts": [],
  "fragmentLength": 7836
}
```

No warning: the diagram converts as written. `"includeFragment": true` adds the XML itself.

## Guardrails

- **Deadline.** Every call runs in a child process, killed with everything it started (Pandoc, the diagram
  bridge) when the deadline passes: the tool then fails with `JobTimeoutError` and the server keeps serving.
  Defaults: 30 s for `render_diagram`, 120 s for `convert_document`.
- **Size.** Diagrams over 500 nodes or 800 edges, or 1 000 000 characters, fail with `DiagramTooLargeError`;
  Markdown is capped at 5 000 000 characters.
- **Files.** `convert_document` writes only `.docx`, `.pptx`, `.pdf` and `.drawio` files inside the root, refuses `..`, absolute paths and
  symlinked directories that leave it, and never overwrites an existing file.

| Variable | Default |
|---|---|
| `MD2NATIVEDOCX_MCP_ROOT` | current directory |
| `MD2NATIVEDOCX_MCP_RENDER_TIMEOUT_MS` | `30000` |
| `MD2NATIVEDOCX_MCP_CONVERT_TIMEOUT_MS` | `120000` |

## Images are not read

`convert_document` always runs Pandoc in its sandbox mode (`convert()`'s `sandbox` option): Pandoc reads no
image, local file, URL or network share named in the Markdown, so a request cannot copy a file of the
machine into the document, make the server fetch a URL, or leak the Windows user's NTLM hash through a
`\\server\share` path. Images are left out of the `.docx`, each with a warning in the result. A request
cannot turn this off.
