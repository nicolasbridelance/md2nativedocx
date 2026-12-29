# Round-trip corpus: Markdown → Word → Markdown

The public conformance test of the first principle of [`VISION.md`](../../VISION.md): on a declared scope, a document
converted to Word and back is the same document. What comes back today: [`REPORT.md`](REPORT.md).

```bash
npm run build:vendored
npm run test:roundtrip                     # everything, about a minute and a half
npm run test:roundtrip -- --part text      # or diagrams
npm run test:roundtrip -- --only tables/
npm run test:roundtrip -- --write          # records a gain or a new case
```

## What goes through

- `cases/`: one Markdown construct per case, by theme. Every kind of construct people write, also those known not to
  come back: the report is there to show them.
- Whole documents: `test-corpus/corpus/source/*.md` and the examples of the site, in its seven languages.
- Diagrams: the 541 official Mermaid examples and the PlantUML files of `test-corpus/drawio/`.

`npm run test:roundtrip:word` also passes each document through real Word, twice (`TESTING.md`, chapter 10);
`expected-word.json` lists what Word takes out of the scope today. Their content does not change in between. `edits.md` holds the cases where it does: a text,
the edits real Word makes to it (`<!-- do: ["type-after", "found text", " added"] -->`, listed in `scripts/word-resave.ps1`), and the
text that must come back. Merging such edits into the original Markdown is tested apart (`packages/cli/test/word-merge.test.mjs`,
ADR 0015).

## What the results mean

- **Same text**: character for character.
- **Same document**: Pandoc reads one tree from both texts, though they are written differently (`*` or `-` for a list,
  a paragraph on one line or several). Set aside, and nothing else: straight or curved quotation marks, the
  proportions of a table's columns, spaces and optional braces in an equation, the date the conversion gives to a
  tracked change, and `@startuml` / `@enduml` around a PlantUML block, which are optional. The code that decides is
  `comparable()` in `scripts/test-roundtrip.mjs`.
- **Changed**: anything else, however small. It does not say whether the person is told.

`expected.json` records the result of each case with the Pandoc version CI pins. The first two are the scope: the test
fails when a case leaves it, and also when one enters it, so that the record stays true.

## Why the others change (sorted 2026-12-28)

- **Nothing is lost, only written another way**: a callout in Obsidian's or Quarto's form comes back in GitHub's; `(@)`
  as the number it has; a heading's own id, and the links to it, as the id GitHub gives it; `H~2~O` as `H₂O` (GitHub
  strikes `~2~` through); a line block as lines ended by `\`; the `Quote` style as a quotation; a citation as its text,
  the bibliography being in the document.
- **Word has no place for it**: an HTML comment, which the author keeps out of the document; `<kbd>` and other HTML
  tags, whose text stays (`documents/medium-report` has a `<strong>`); `{.unnumbered}`, without effect here.
- **A real limit**: a list in a table cell comes back as lines split by `<br>`, without its bullets, and the person is
  told. A page break written as a raw
  OpenXML block comes back as `\newpage`, the way it is written in Markdown (`document/page-break`).

## Adding a case

In a file of `cases/`, a line `<!-- case: its-name -->`, then the Markdown. Then `--write`, and read what changed in
`REPORT.md` before committing it.
