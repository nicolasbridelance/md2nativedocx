---
title: "Markdown to Word with Mermaid diagrams your readers can actually edit"
published: false
description: "Pandoc leaves Mermaid as code, other converters turn it into pictures. Here is how to get Word shapes, SmartArt and charts instead."
tags: markdown, mermaid, pandoc, productivity
cover_image: https://md2nativedocx.com/og-image.png
canonical_url:
---

<!--
  Draft for dev.to (also fits Medium or Hashnode: drop the front matter). Written 2026-12-06 for the
  maintainer to publish from his own account. Every claim is true of the released tools on that date;
  re-check the Word add-in paragraph before publishing (it says "coming", which stays true until AppSource
  accepts it; then say where to get it). Post once; see TODO §1 for the channels already used.
-->

You write in Markdown. Maybe you write the doc yourself, maybe an AI assistant drafts it, maybe it lives in a
repo next to the code. Then someone asks for "the Word version".

The text survives that trip well. The diagrams don't.

## Three ways a Mermaid diagram reaches Word

Take a small flowchart:

````markdown
```mermaid
flowchart LR
  A[Build] --> B{Tests pass?}
  B -- yes --> C[Release]
  B -- no --> A
```
````

**1. Pandoc alone** gives you a code block. Pandoc is excellent at everything else in the document (headings,
tables, footnotes, citations, styles from your template), but it does not know Mermaid, so the reader gets
five lines of source code.

**2. Most Markdown-to-Word converters** render the diagram first, then paste a PNG or SVG. It looks right. Then
the document goes to a colleague, a client or a manager who works in Word, and they need to rename "Release"
to "Deploy". The picture can't be edited. They have to ask you, you find the Mermaid source, re-render,
re-paste. In practice nobody does, and the diagram goes stale while the text around it keeps changing.

**3. Native Word objects.** The flowchart becomes Word shapes joined by connectors. Click "Release", type
"Deploy", done. Drag a box, and the arrows follow because they are attached to the shapes, as if someone had
drawn the diagram in Word.

That third option is what I built [md2nativedocx](https://md2nativedocx.com/) for.

## What each diagram becomes

Not every diagram should become loose shapes. The tool picks the Word object that the person receiving the
document will find easiest to change:

| Mermaid | In Word |
|---|---|
| flowchart, sequence, class, state, ER, C4, git graph… | shapes with attached connectors |
| process chains, cycles, org charts, mindmaps, timelines, kanban | SmartArt (add a step with one click, restyle from SmartArt Design) |
| pie, xychart (bar/line), radar | Word charts, with *Edit Data* |

All 32 Mermaid diagram types are covered, plus PlantUML sequence, class, state and activity diagrams. Shapes
and SmartArt follow the document theme, so they take the company colours when you use the company template.

The layout uses the same engine as Mermaid's own renderer (Dagre), so the Word version looks like the preview
you already checked. And every file is validated against Microsoft's Open XML SDK before you get it, so Word
does not greet your reader with a "we found a problem with some content" prompt.

## The rest of the document

Under the hood, Pandoc does the heavy lifting for everything that isn't a diagram: headings, lists, tables,
footnotes, code, LaTeX math as real Word equations, a table of contents, page size and margins, and your own
`reference.docx` template. md2nativedocx adds the diagrams and a few fixes on top (for instance, Pandoc
marks its output as already proofread, so Word never underlines a typo; the output here is spell-checked
normally). A document with no diagram at all converts just as well.

## Ways to run it

- **In the browser**, nothing to install: [md2nativedocx.com](https://md2nativedocx.com/). Paste Markdown, get a
  `.docx`. Pandoc runs inside the page as WebAssembly, so the text never leaves your machine.
- **VS Code**: the [extension](https://marketplace.visualstudio.com/items?itemName=md2nativedocx.md2nativedocx)
  exports the file you are editing in one click (also on Open VSX for VSCodium and Cursor).
- **Command line**: `npx @md2nativedocx/cli report.md -o report.docx`, for scripts and CI.
- **From an AI assistant**: an MCP server (`@md2nativedocx/mcp`) and a skill for coding agents, so the
  assistant hands you the finished `.docx` instead of Markdown to convert.

It also writes `.pptx` decks and `.odt` files for LibreOffice from the same source.

## And back again

The round trip is the part I'm working on now: a Word add-in that pastes Markdown at the cursor, and copies a
Word selection back to Markdown, with the diagrams it drew coming back as Mermaid. It's coming to
Microsoft's add-in store.

## Try it

Paste the flowchart above into [md2nativedocx.com](https://md2nativedocx.com/), open the `.docx`, and rename a
box. The code is on [GitHub](https://github.com/nicolasbridelance/md2nativedocx), public domain (CC0). Issues
and diagrams that come out wrong are very welcome: they are how the tool gets better.
