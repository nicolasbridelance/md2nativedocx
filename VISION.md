# Vision

> **One document, in Markdown and in Word.**

People work in Word. AI agents and developers work in Markdown. md2nativedocx lets them work on the same document,
each in their own language, and pass it back and forth without losing anything that matters.

It stands alongside [Pandoc](https://pandoc.org), not in its place. Pandoc reads and writes the documents; this
project adds what Pandoc leaves aside: diagrams (Mermaid, PlantUML, draw.io) as native, editable Office shapes,
SmartArt and charts, the way back from Word to Markdown with a merge of the edits, and the tools people actually
open: the browser converter, the Word add-in, the VS Code extension, the Obsidian plugin, the CLI and the MCP server.

**CC0. No lock-in. No preferred editor.**

---

## What this file is, and is not

The compass: where the project is heading, so a request can be weighed against it. Not a specification, not a
schedule. *What and why*: [`docs/specs/cahier_des_charges.md`](docs/specs/cahier_des_charges.md). *How to work in the
repo*: [`AGENTS.md`](AGENTS.md). *What is open*: [`TODO.md`](TODO.md). *What shipped*: [`HANDOVER.md`](HANDOVER.md).
If this file and the spec disagree, the spec wins until the maintainer decides otherwise; a step that changes an
architecture or a public contract still goes through an ADR first.

## Three principles

1. **Nothing lost, said precisely.** On a declared scope, Markdown → Word → Markdown gives back the same document: a
   guaranteed bijection, proven by a public conformance test, not asserted. Everything outside that scope is
   accepted, tolerated and handled as well as possible: kept, recovered when it can be interpreted, and reported
   when it cannot. Never a silent loss (ADR 0014, ADR 0015). The scope grows as the test does, and "nothing lost" is
   said publicly only for what the test covers.
2. **No editor is mandatory.** Word, VS Code, the browser, the CLI and an AI agent can each change the document on
   their own. Add-ins improve the experience; they never condition interoperability.
3. **No lock-in.** Open formats, a documented API, CC0, no required proprietary service, no analytics.

## How it is built

- **Pandoc's way, Pandoc's place.** Pandoc writes the package and parses generic Markdown; we do not reimplement
  what it does (AGENTS.md rules 1 and 7). What we add follows Pandoc's own shape, readers and writers around one
  document model, so that it stays compatible with Pandoc.
- **The source is the model.** For declarative diagrams the text (Mermaid, PlantUML) is the model and the Word shapes
  are its rendering; it travels inside every `.docx` (ADR 0016, ADR 0018). Editing goes through the diagram's
  concepts, not shape coordinates.
- **Extract before abstracting**, never rewrite a working translator for cleanliness alone (ADR 0012).
- **Security does not bend to ambition.** Every string escaped, no external relationship, no DTD, a deterministic
  merge with no LLM in it (AGENTS.md, ADR 0015).

The detailed leanings for the round trip (fidelity levels, permissive import, three-way reconciliation, stable
identifiers) live in [`docs/specs/03-v3-human-editing-roundtrip-spec.md`](docs/specs/03-v3-human-editing-roundtrip-spec.md),
appendix A.

## Horizons

Hopes and images, not commitments. Each becomes work only through the TODO and, where needed, an ADR.

- **The reference between Word and Markdown**: the obvious choice, with nothing to buy and nothing to fear legally.
- **Visio (`.vsdx`) and draw.io**, read and written the way diagrams already are, so the project covers the drawings
  people actually make, not only the ones they type.
- **A contribution back to Pandoc**, far off: once what we add is mature and shaped like Pandoc, offering part of it
  upstream as a pull request.
- **Sponsorship, credits and outside contributors**, once the project is visible enough, so that it outlives its
  maintainer's evenings.

## Using this file

When a request arrives, ask: does it keep information, keep every editor optional, keep the user free? Does it bring
Word and Markdown closer to one document? If the answer to all four is no, it is probably someone else's project.
