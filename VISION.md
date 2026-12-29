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

## Who it is for first

A working hypothesis, to be tested with real people rather than a decision: **someone who writes a report with an AI
assistant and hands it to a person who must change it in Word**, diagrams included. That reader can check the promise
alone, in half a minute: open the file, move a shape, watch its arrows follow. Developers, architects, consultants,
Obsidian and LibreOffice users, researchers and organisations with strict confidentiality rules come through the same door.

That writer may never have heard of Markdown: their assistant writes it for them. So the promise has to hold where the
assistant works, with no syntax to learn and no tool to name.

What counts is not downloads, which robots inflate, but **people who edit their first document, then come back to make
a second one**.

## Three principles

1. **Nothing lost, said precisely.** On a declared scope, Markdown → Word → Markdown gives back the same document: a
   guaranteed bijection, proven by a public conformance test, not asserted. Everything outside that scope is
   accepted, tolerated and handled as well as possible: kept, recovered when it can be interpreted, and reported
   when it cannot. Never a silent loss (ADR 0014, ADR 0015). The scope grows as the test does, and "nothing lost" is
   said publicly only for what the test covers.
2. **No editor is mandatory.** Word, VS Code, the browser, the CLI and an AI agent can each change the document on
   their own. Add-ins improve the experience; they never condition interoperability.
3. **No lock-in, nothing sent.** Open source in the public domain (CC0), open formats, a documented API, no required
   proprietary service. Documents are converted on the person's own computer: no account, no upload, no analytics, no
   watermark on the page, no artificial quota. This is a reason to choose the project, so it is said up front, not only in the
   privacy policy.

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

## How it makes itself known

- **Show before telling.** A real Word file anyone can open and change comes before a list of features.
- **Only what is true and checked.** No invented figure or testimonial, no promise of perfect fidelity, limits said
  plainly, no competitor named.
- **Useful pages, not many pages.** A new page exists because it holds an example or an answer the others do not.
- **Being recommended by others** is what the project lacks most; it is earned with examples, guides and presence where
  people already work, not with advertising.

## Horizons

Hopes and images, not commitments. Each becomes work only through the TODO and, where needed, an ADR.

- **The reference between Word and Markdown**: the obvious choice, with nothing to buy and nothing to fear legally.
- **`mdocx`** (working name): formally a `.docx`, restricted to what md2nativedocx converts both ways without loss,
  diagrams included, so that the whole file, not only a part of it, is in bijection with its Markdown. Not a new format:
  Word opens it as the ordinary document it is. The subset grows with the engine, as the public conformance test
  (principle 1) proves it. It is what version 1.0.0 will be
  ([ADR 0023](docs/adr/0023-mdocx-is-version-1.md), 2026-12-29).
- **An editor of our own**, in the long run: not planned, not ruled out. If it comes, it is one more way to change the
  document, never a required one (principle 2).
- **Where people write with an assistant**: whichever assistant it is, asking for a Word document gives one whose
  diagrams and equations can be edited. First through what runs on the person's computer or in the assistant's own
  workspace; a service of ours that would receive documents is not the way (principle 3).
- **Visio (`.vsdx`) and draw.io**, read and written the way diagrams already are, so the project covers the drawings
  people actually make, not only the ones they type.
- **A contribution back to Pandoc**, far off: once what we add is mature and shaped like Pandoc, offering part of it
  upstream as a pull request.
- **Sponsorship, credits and outside contributors**, once the project is visible enough, so that it outlives its
  maintainer's evenings.

## Using this file

When a request arrives, ask: does it keep information, keep every editor optional, keep the user free? Does it bring
Word and Markdown closer to one document? If the answer to all four is no, it is probably someone else's project.
