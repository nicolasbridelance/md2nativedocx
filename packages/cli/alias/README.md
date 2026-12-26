# md2nativedocx — Markdown to Word (.docx) from the command line

The `md2nativedocx` command under its own name on npm:

```sh
npx md2nativedocx report.md -o report.docx
```

This package only runs [`@md2nativedocx/cli`](https://www.npmjs.com/package/@md2nativedocx/cli), at the
same version: Markdown to Word (`.docx`), PowerPoint (`.pptx`), LibreOffice (`.odt`) and draw.io (`.drawio`), with Mermaid and
PlantUML diagrams turned into native shapes, SmartArt and charts that stay editable, and Word back to Markdown. Options, Pandoc
requirement and security notes are in the CLI's
[README](https://github.com/nicolasbridelance/md2nativedocx/tree/main/packages/cli#readme). To use it as a
library (`convert()`), depend on `@md2nativedocx/cli` directly.

Public domain ([CC0 1.0](https://github.com/nicolasbridelance/md2nativedocx/blob/main/LICENSE)).
