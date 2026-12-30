# md2nativedocx in the browser

A static page that converts Markdown with Mermaid and PlantUML diagrams to a Word document with
editable diagrams, entirely in the visitor's browser: <https://md2nativedocx.com/>.
Nothing is sent to a server. Private package, published as a site by `.github/workflows/pages.yml`, not
on npm.

## Pages

One converter, several ways in (`src/site-pages.mjs`): Markdown → Word (the home page), Mermaid → Word,
PlantUML → Word, draw.io → Word, Mermaid → PowerPoint, Markdown → LibreOffice and Markdown → PDF (printed by the browser, ADR 0022),
each in seven languages: the six of the VS Code extension (English, French, German, Spanish, Russian, Simplified
Chinese) and Arabic, at its own address
(`mermaid-to-word/`, `fr/mermaid-vers-word/`, `de/mermaid-in-word/`, `zh/mermaid-to-word/`, `ar/mermaid-to-word/`…).
The Arabic pages read right to left (`<html dir="rtl">`): the styles use logical properties (inline start and
end), so the same rules mirror them; code, commands and drawings stay left to right. A page has
its own heading, example, output format and questions; everything else is shared. All the words of one
language, examples included, are in one file, `src/lang/<language>.mjs`; `src/i18n.mjs` lists the
languages.

The build writes each page from the `src/index.html` template with its language's text already in the
HTML (`scripts/render-page.mjs`), its `hreflang` links, and a sitemap listing every page with its
alternates. The script reads the page and its language from the HTML. A language menu links each page to
its twins. A visitor whose browser asks for one of the other five languages (or who picked one in the
menu before) and who lands on an English page goes to its twin in that language; never from another
language, so a crawler reading in English never sees a redirect. Each page keeps its own draft in
`localStorage`.

Each tool also has its page (`src/tools.mjs`, template `src/tool.html`, no converter on it): the VS Code
extension (`vscode-extension/`, `fr/extension-vscode/`…), the Obsidian plugin (`obsidian-plugin/`,
`fr/plugin-obsidian/`…) and the Word add-in (`word-add-in/`, `fr/complement-word/`…), which says it is in preparation until it is in Microsoft's store, and the MCP
server (`mcp-server/`, `fr/serveur-mcp/`…), with the configuration to paste into an MCP client; then the
command line (`command-line/`, `fr/ligne-de-commande/`…), the skill for AI agents (`skill/`, plugin in
`plugin/`) and a page for developers on the npm libraries (`developers/`, `fr/developpeurs/`…). Under the
heading of every converter page, "Get it on…" badges (VS Code Marketplace, Open VSX, Obsidian, Word, npm) lead to the
first five of these pages rather than to the stores; the last three keep to their tile (`toolPageOnly`).
The tool pages link the stores. Badges and drawings are this project's
own: no store's or vendor's logo or colours.

Text pages (`src/text-pages.mjs`, template `src/text-page.html`), each linked from every page's footer:
the privacy policy, the terms of use and the support page the Microsoft store asks of the Word add-in
(`privacy/`, `terms/`, `support/`…), which hold for every form of md2nativedocx and change, with a new
date, in the same commit as what they describe; the legal notice (`legal/`, `fr/mentions-legales/`…), with the
publisher (Ennead Studio) and the host, the same facts as on ennead-studio.fr; and a commitments page (`src/commitments.mjs`;
`commitments/`, `fr/engagements/`…), which says what is checked before a release, the standards
followed (Markdown through Pandoc, Mermaid's official examples, Office Open XML, OpenDocument), what never
goes into a file, and what happens when something is wrong. Each sentence is a promise the code and CI keep
today; one they stop keeping comes off the page in the same change. Its Mermaid figures
(`src/mermaid-conformance.mjs`) are tested against the baseline the core's CI locks
(`test-corpus/mermaid-official/expected-clean.json`).

The home page shows the promise first (`src/home-showcase.mjs`, `scripts/page-parts.mjs`): captures of the
real Word, PowerPoint and LibreOffice (`assets/showcase/`, made by `docs/showcase/site/`), a section for what
Pandoc writes, and a "Try it" button per feature that loads its example into the converter, folded under the
heading until a button unfolds it. The conversion pages keep the converter right under their heading.

The draw.io → Word page (`source: 'drawio'` in `src/site-pages.mjs`) asks for a `.drawio` file in place of the editor
(`drawioAsk` in `scripts/page-parts.mjs`) and gives a `.docx` or a `.odt`. Its example is a file of two pages, written by
`src/drawio-example.mjs` with the labels of each language's file.

A page promises only what its example gives: `npm run check:examples` converts each one in its page's
format, and each example of the home page's "Try it" buttons in its own, with the real `pandoc.wasm` and fails
on a missing diagram, a warning, or code left in the output.

## How it works

1. A Web Worker (`src/worker.mjs`) downloads Pandoc's official `pandoc.wasm` (64.3 MB, about 17 MB
   compressed), checks its SHA-256 (`src/pandoc-release.mjs`), keeps it in the browser's Cache Storage,
   compiles it and starts it on this project's own in-memory WASI host (`src/wasi.mjs`,
   `src/pandoc-wasm.mjs`). The page (`src/main.mjs`) only shows what is happening, so it never freezes.
2. A conversion (`src/engine.mjs`) runs Pandoc twice: Markdown to its JSON AST, then the AST to
   `.docx`. In between, each diagram block is rendered by `renderDiagram()` from `@md2nativedocx/core`
   (`src/diagram-blocks.mjs`, the browser counterpart of the Lua filter, which cannot call the core here
   since `pandoc.wasm` runs no system command).
3. The CLI's own post-processing steps (`packages/cli/src/postprocess.mjs`, `chartParts.mjs`) run on
   the archive in memory, through this package's ZIP reader/writer on the browser's deflate
   (`src/zip.mjs`).

The page also writes the CLI's two other formats, picked above the convert button:

- **`.odt`** (ADR 0013): each diagram through `renderDiagramOdf()`, its styles handed to the CLI's
  `opendocument` template, and Pandoc writes the package with the CLI's `reference.odt`; nothing touches
  it afterwards. Flowcharts only, as in the CLI.
- **`.pptx`** (ADR 0019): the whole document as slides, by the CLI's own steps (`packages/cli/src/deck/buildDeck.mjs`):
  `deck.lua` settles captions, references and citations, `slideLayout.mjs` lays the slides out, Pandoc writes them with
  the CLI's `reference.pptx`, and the diagrams are put in as shapes. A Markdown of diagrams only takes the path of
  ADR 0010 instead: one slide per diagram, built by `@md2nativedocx/pptx`'s `exportPptxParts()`, without Pandoc.

With a `.docx` comes **Copy for Word** (`src/clipboard-document.mjs`): Pandoc writes the same AST as HTML,
each diagram as the VML of its shapes (`@md2nativedocx/clipboard`, no SmartArt or charts, which pasted
HTML cannot carry), and the result card's button puts it on the clipboard (`text/html` plus the Markdown
as `text/plain`). Word pastes the text with its styles and the diagrams as native shapes in a canvas.
The pictures the person gave are in that HTML whole, as `data:` addresses Word keeps in the document (`picturesForWord`:
sizes in pixels, WebP drawn again as PNG, since Word pastes an empty frame for it). Any other image, and raw HTML, is left out with
a warning, so pasting never makes Word fetch anything.

**PDF and Print** (ADR 0022): no engine, the browser prints. The PDF choice and the Print button draw the whole
document once more in the preview's frame (`live-preview.mjs`, `print()`), then open the browser's print window on
that frame alone, titled as the `.docx` would be named; `preview.css` has the print styles (no zoom, 1 in margins,
figures kept whole, colours kept).

The way back: a `.docx` opened or dropped on the editor becomes its Markdown there, in the worker. The
archive is read by the CLI's reader (`packages/cli/src/word/docx-file.mjs`, ADR 0014 §B), inflated by
`DecompressionStream` and counted while inflating: above 50 MB decompressed the page asks (*Open it anyway*,
for that file only), above 200 MB it refuses. Then the Word add-in's way to Markdown (`word-markdown.mjs`)
with the same `pandoc.wasm`. What it did not keep as it was is listed under the editor
(`src/way-back-notes.mjs`, shared with the add-in). The document's pictures (ADR 0014 §C) stay in the tab: a
button saves them with the Markdown in a `.zip`, and a conversion of that Markdown puts them back in the
document. `src/zip.mjs` never reads an archive from outside.

Pictures: the page reads no disk and fetches nothing, so the person drops the pictures with the `.md`, alone, or with
their folder (`src/pictures.mjs`). A Markdown path finds its picture by the file's name, then by the folders in common;
of a folder, only the pictures the text names are read. They go in the `.docx`, the `.odt`, the `.pptx`, the preview and the PDF, under
the limits of the command line's PDF (`packages/cli/src/pictureCheck.mjs`: format read from the bytes, 20 MB each, 100 MB
in all, 120 million pixels). Missing ones are named under the editor and marked in the preview; a picture dropped that the
text names nowhere is written in it. The preview's HTML carries only their numbers: the page puts the pictures in.

Content copied in Word, Excel or PowerPoint and pasted into the editor becomes Markdown too (ADR 0014 §D): the browser pastes the plain
text, the worker reads the HTML (`packages/cli/src/word/word-clipboard.mjs`), and the Markdown replaces the text in
one step Undo takes back (`src/word-paste.mjs`). Markdown or a diagram kept in a Word document stays as it was pasted.

On the home page the default choice follows the text (`src/format-choice.mjs`): diagrams alone suggest a
deck, anything else to read a Word document. The page says when it picked the deck, and its own examples stay in Word. The other pages start on their own format. The person's own
choice wins for the rest of the visit.

Same output as the CLI (AGENTS.md rule 7 holds: Pandoc writes the package), except what needs a file
system or environment variables: only the pictures the person drops, no page or typography options yet, no
landscape tables.

## Commands

```bash
npm run build -w packages/core -w packages/pptx -w packages/clipboard   # the core, the deck builder and the clipboard writer first
npm run build:site -w packages/web      # dist/: the pages and tool pages, bundles, reference.docx/.odt, the .odt template, og-image.png, sitemap.xml, the IndexNow key file, pandoc/ (downloads Pandoc once into .cache/), instant/ (each example already drawn by that Pandoc; Node 24)
node packages/web/scripts/changed-pages.mjs   # run by the Pages workflow after the build: dates in the sitemap the pages that differ from the live site, the only ones announced to IndexNow
npm test -w packages/web                # unit tests: ZIP, WASI host, diagram blocks, format choice, the pages
npm run smoke -w packages/web           # real .docx, .odt and .pptx conversions with pandoc.wasm under Node (Node 24+)
npm run check:examples -w packages/web  # every page's and every Try it example in its format (Node 24+)
```

To try the site locally, serve `dist/` with any static server on `localhost` (the worker and the cache
need an HTTP origin, not `file://`).

## Changing the Pandoc version

Change the four values in `src/pandoc-release.mjs` together (the release asset's URL and SHA-256, the
SHA-256 and size of `pandoc.wasm` inside it), delete `.cache/`, then run `build:site` and `smoke`. The
CLI's CI pins its own Pandoc version separately (`.github/workflows/ci.yml`).

## Licenses

This package is CC0, like the rest of the project. `pandoc.wasm` is GPL-2.0-or-later: the site serves
it unmodified, with its `COPYING.md`, `COPYRIGHT` and the source of the same release next to it
(`docs/compliance/legal.md`, *The Pandoc case*).
