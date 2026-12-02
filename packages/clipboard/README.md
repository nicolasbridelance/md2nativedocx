# @md2nativedocx/clipboard

"Copy for Word": a Mermaid or PlantUML diagram as clipboard HTML that Microsoft Word pastes as **native,
editable shapes** in a drawing canvas, with arrows attached to their boxes. It serves the browser converter
and the VS Code extension. The package is private and not published on npm.

```ts
import { diagramToClipboard } from '@md2nativedocx/clipboard';

const { html, text, warnings } = diagramToClipboard('flowchart LR\n A --> B');
// In a page: navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }),
//                                                          'text/plain': new Blob([text], { type: 'text/plain' }) })])
```

How it works: the package translates no diagram itself. `@md2nativedocx/core` renders the diagram as
DrawingML, with `smartArt: false` and `nativeCharts: false`. This package rewrites those shapes as VML
inside HTML, which is the form Word's paste reader turns back into DrawingML shapes:

- a drawing canvas (`v:group editas="canvas"`) per diagram;
- rectangles, rounded rectangles, ellipses, diamonds and lines as Word presets;
- straight and single-elbow connectors as connectors, kept attached through VML connection rules
  (`o:r`, gathered in the document head by `clipboardHtml()`);
- every other shape as a free-form shape of the same outline (`src/preset-shapes.ts`, drawn by this project);
- connectors with more bends as free-form lines, not attached.

SmartArt and native charts cannot travel through pasted HTML: those diagrams arrive as shapes, as in a
`.pptx`. Several diagrams can go into one paste: give each one its own `idPrefix` to `fragmentToVml()`,
then pass the body and every diagram's rules to `clipboardHtml()`.

What Word's paste reader does with this HTML, measured on Word 365 for Windows in December 2026, is in
`docs/history/spike-copy-as-word-2026-12.md`. Word for Mac and Word on the web have not been tested.

Security: text stays XML-escaped from the core and is re-escaped for HTML (`src/html-escape.ts`), so a label
can close neither its text, nor an attribute, nor the conditional comment around the drawing. Colours are
checked against a strict hex pattern, and ids come from a validated prefix and numeric source ids. DTD and
entity declarations are refused before parsing, with entity processing off (AGENTS.md rule 5). The output
holds no link, no image and no external reference.

Dependency: `fast-xml-parser` (MIT), already used by `@md2nativedocx/pptx`, to read the core's fragment.
