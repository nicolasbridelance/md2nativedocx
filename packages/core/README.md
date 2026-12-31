# @md2nativedocx/core — Mermaid and PlantUML to native, editable Word shapes

Give it the text of a Mermaid or PlantUML diagram, get back shapes someone can edit in Word: shapes with attached
connectors, SmartArt or a Word chart, never a picture. Also LibreOffice shapes and draw.io pages. Pure TypeScript, in
Node.js or a browser, without Pandoc or Word.

To convert a whole Markdown document, use [`@md2nativedocx/cli`](https://www.npmjs.com/package/@md2nativedocx/cli)
or the [VS Code extension](https://marketplace.visualstudio.com/items?itemName=md2nativedocx.md2nativedocx): they run
this engine for you.

## Example

```sh
npm install @md2nativedocx/core
```

```ts
import { writeFile } from 'node:fs/promises';
import { buildDrawioFile, renderDiagram, renderDiagramDrawio } from '@md2nativedocx/core';

const source = `flowchart LR
  draft[Draft] --> review{Approved?}
  review -->|yes| publish[Publish]
  review -->|no| draft`;

// Word: the paragraphs to insert in word/document.xml
const { kind, fragment, metadata } = renderDiagram(source);
console.log(kind, metadata.label, metadata.warnings); // shapes Flowchart []
await writeFile('review.xml', fragment);

// draw.io: a complete file, ready to open
const { page } = renderDiagramDrawio(source);
await writeFile('review.drawio', buildDrawioFile([page]));
```

- `fragment` is WordprocessingML for a document you build yourself, not a `.docx`. Its drawing ids restart at 1 in
  every fragment: renumber them when you insert several.
- `renderDiagram(source, { smartArt: true, nativeCharts: true })` allows SmartArt and Word charts. `kind` then says
  what the diagram became, and `parts` holds the extra package parts to add to the `.docx`.
- `renderDiagramOdf()` does the same for LibreOffice (`.odt`).
- `renderDrawioFile(bytes, { format: 'docx', inflate })` goes the other way: each page of a `.drawio` file as Word (or
  `odt`) shapes. You give the raw-deflate function, for example Node's `inflateRawSync` with `maxOutputLength`. A file it
  will not read throws `DrawioRefusedError`.
- A diagram that is too large throws `DiagramTooLargeError`; the limits are options.

What this entry point exports is listed in [`docs/interfaces.md`](https://github.com/nicolasbridelance/md2nativedocx/blob/main/docs/interfaces.md), and frozen from
`1.0.0` on. `@md2nativedocx/core/internals` serves the project's own packages: it may change in any version.

**Upgrading from 0.18:** the `parse…` and `translate…` functions of each diagram type left the main entry in 0.19.0. Call
`renderDiagram()` instead; it finds the type and returns the finished drawing.

Guide for developers, with examples: <https://md2nativedocx.com/developers/>.

Full project, architecture, and license details: <https://github.com/nicolasbridelance/md2nativedocx>

## License

CC0-1.0 (public domain).
