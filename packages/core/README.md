# @md2nativedocx/core

The diagram engine of `md2nativedocx` (**Markdown → native Word, diagrams included**). Pure TypeScript: Mermaid or PlantUML diagram text → intermediate AST → layout coordinates →
OOXML/DrawingML XML string (shapes, SmartArt, charts), ODF drawing XML or a draw.io page. Entry points: `renderDiagram()`
(Word), `renderDiagramOdf()` (LibreOffice), `renderDiagramDrawio()` and `buildDrawioFile()` (draw.io). No Pandoc, VS Code, or Office.js knowledge — a dependency of
[`@md2nativedocx/pandoc-filter`](https://www.npmjs.com/package/@md2nativedocx/pandoc-filter), not
meant to be installed directly by most users.

Guide for developers, with examples: <https://md2nativedocx.com/developers/>.

Looking for the actual tool? See [`@md2nativedocx/cli`](https://www.npmjs.com/package/@md2nativedocx/cli)
or the [VS Code extension](https://marketplace.visualstudio.com/items?itemName=md2nativedocx.md2nativedocx).

Full project, architecture, and license details: <https://github.com/nicolasbridelance/md2nativedocx>

## License

CC0-1.0 (public domain).
