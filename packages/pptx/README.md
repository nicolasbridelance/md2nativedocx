# @md2nativedocx/pptx — Mermaid diagrams as native PowerPoint slides

The `.pptx` side of `md2nativedocx`: Mermaid diagrams as native, individually editable PowerPoint shapes (no pictures). It
makes a deck of diagrams by itself, **one 16:9 slide per ```` ```mermaid ```` block**, and places diagrams on the slides Pandoc writes
from an ordinary Markdown document (`placeDiagrams()`, ADR 0019, used by the CLI).

```bash
md2nativedocx deck.md -o deck.pptx --diagrams-only   # CLI from npm: @md2nativedocx/cli
```

In a deck of diagrams:

- A slide is titled with the nearest preceding Markdown heading, else with the diagram's own title
  (frontmatter `title:`); with both, the diagram's title goes under the heading when it differs.
- Text outside Mermaid blocks (prose, lists, tables) is **not** exported (docs/specs/cahier_des_charges_google_slides.md §5).
- All diagram types supported by the core are supported: the package does not translate diagrams itself,
  it rewrites the DrawingML shapes `@md2nativedocx/core` already emits (`wps:wsp` → `p:sp`/`p:cxnSp`,
  `w:p` text → `a:p`), enlarging them to fill the slide. See `docs/adr/0010-pptx-production-translator-plan.md`.
- SmartArt is `.docx`-only; the deck always uses plain shapes.
- Checked in real PowerPoint and by the Open XML SDK schema validation (`npm run test:oxml-validate`); not in Google Slides.

Security: generated XML text stays XML-escaped end to end; DTD/entity declarations are rejected before parsing
and entity processing is off (AGENTS.md rule 5); the package never writes an external relationship (rule 3).
Dependencies: `fast-xml-parser` (MIT) to rewrite the shape tree, `adm-zip` (already used by the CLI) to write the OPC zip.
