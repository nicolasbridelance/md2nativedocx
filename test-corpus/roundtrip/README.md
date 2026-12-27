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

Nobody edits the document in Word in between: what an edit made in Word becomes is the merge's own tests
(`packages/cli/test/word-merge.test.mjs`, ADR 0015).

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

## Adding a case

In a file of `cases/`, a line `<!-- case: its-name -->`, then the Markdown. Then `--write`, and read what changed in
`REPORT.md` before committing it.
