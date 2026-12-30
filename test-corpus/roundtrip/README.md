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
text that must come back. What Markdown cannot take of an edit is told to the person: `<!-- said: words of the message -->` at the end of the
case, and the test fails when it is not said, or when anything else is. Merging such edits into the original Markdown is tested apart (`packages/cli/test/word-merge.test.mjs`,
ADR 0015).

## What the results mean

- **Same text**: character for character.
- **Same document**: Pandoc reads one tree from both texts, though they are written differently (`*` or `-` for a list,
  a paragraph on one line or several). Set aside, and nothing else: straight or curved quotation marks, bold or
  italics that stop at a line break and start again after it, an empty paragraph (`&nbsp;`), the
  proportions of a table's columns, spaces and optional braces in an equation, the date the conversion gives to a
  tracked change, and `@startuml` / `@enduml` around a PlantUML block, which are optional. The code that decides is
  `comparable()` in `packages/cli/src/sameDocument.mjs`, for `--check` too.
- **Changed**: anything else, however small. `outside.json` says what the person is told.

`expected.json` records the result of each case with the Pandoc version CI pins. The first two are the scope: the test
fails when a case leaves it, and also when one enters it, so that the record stays true.

## What the others tell the person

`outside.json` answers for each case out of the scope (ADR 0023 §E.2), and `REPORT.md` shows the answer beside the case:

- `toWord`: the words of a message given when the Markdown is converted. An HTML comment, `<kbd>` and other tags, raw TeX:
  Word has no place for them.
- `toMarkdown`: the words of a message given on the way back. A list in a table's cell comes back as lines split by `<br>`.
- `reason`: why there is no message. Nothing is lost, it is only written another way.

The test looks for these words in what the conversion really says. It fails when a case out of the scope has no entry, when
its message is no longer given, and when a document that comes back the same is told that something was left out.

## Adding a case

In a file of `cases/`, a line `<!-- case: its-name -->`, then the Markdown. Then `--write`, and read what changed in
`REPORT.md` before committing it. A case that changes needs its entry in `outside.json`.
