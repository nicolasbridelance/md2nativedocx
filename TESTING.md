# Test strategy — `md2nativedocx`

> This file exists because the test directory grew by successive additions rather than by
> design, and that ended up being confusing — see `docs/history/TODO_ARCHIVE.md` (2026-08-07) for the history of
> that finding and the cleanup that followed. This document gives the missing overview: the
> project's ten test chapters, what each one guarantees, where it lives, and how to add a case.

## The ten chapters

| # | Chapter | Where | Automated | What it guarantees |
|---|---|---|---|---|
| 1 | [Unit](#1-unit) | `packages/*/test/{unit,golden,fuzz}` | yes, on every push | pure logic (parser, layout, translator), no I/O |
| 2 | [Pipeline integration](#2-pipeline-integration) | `packages/cli/test`, `packages/pandoc-filter/test`, `packages/web/scripts/smoke.mjs` | yes, on every push (the browser converter's smoke test: in `pages.yml`, before each deployment) | the real chain Markdown → Pandoc → Lua filter → core → `.docx`; for the browser converter, Markdown → `pandoc.wasm` → core → `.docx` with the real `pandoc.wasm` |
| 3 | [Real diagram corpus](#3-real-diagram-corpus) | `test-corpus/corpus/` | yes (regeneration + conformance) + manual Word review | real `.mmd` files from mermaid-js/mermaid go through the whole pipeline |
| 4 | [Visual regression](#4-visual-regression) | `test-corpus/visual/`, `scripts/test-visual.mjs` | yes, on demand (LibreOffice required) | the actual render doesn't regress, not just the XML |
| 5 | [Open XML schema validation](#5-open-xml-schema-validation) | `scripts/oxml-validator/`, `scripts/test-oxml-validate.mjs`, `scripts/test-odf-validate.mjs` | yes, on demand (.NET SDK / Java required) | the generated `.docx` conforms to the exact schema real Word enforces strictly — not just well-formed XML; same for `.odt` against the ODF schema |
| 6 | [Native Word comparison](#6-native-word-comparison) | `tools/word-reference/`, `scripts/test-word-connectors.mjs`, `scripts/test-word-pagination.mjs`, `scripts/test-drawio.mjs` | no, manual, Windows with Word (draw.io: Edge or Chrome and network) | OOXML structure compared against an authentic Word document; connectors kept attached and redrawn by Word itself; pagination of a long document by Word; the `.drawio` output opened and edited in real draw.io |
| 7 | [Manual Word acceptance checklist](#7-manual-word-acceptance-checklist) | `test-corpus/word-verification/` | no, manual, real Word required | spec §9 release gate: known LibreOffice-only-verified defects and a crossing-heavy adversarial case, opened and eyeballed in actual Word |
| 8 | [Historical spikes](#8-historical-spikes) | `docs/adr/spikes/` | no, archive | evidence that motivated ADR 0001/0002 |
| 9 | [Site accessibility](#9-site-accessibility) | `scripts/test-site-a11y.mjs` | no, manual (Edge or Chrome), plus a pass with NVDA by hand | the browser converter's site works with the keyboard, at 200 % and 400 % zoom, in Windows high contrast, and gives a screen reader names it can read |
| 10 | [Round trip](#10-round-trip) | `test-corpus/roundtrip/`, `scripts/test-roundtrip.mjs` | yes, on every push | Markdown → `.docx` → Markdown gives back the same document, on a scope recorded case by case |

Commands: see `AGENTS.md` → "Build, test, lint" for the `npm run ...` list.

## Why this split

Each chapter answers a question none of the others can answer alone:

- Chapters 1-2 verify that the **code** does what it's supposed to — fast, deterministic, zero
  external dependency (Pandoc excepted for #2).
- Chapter 3 verifies the pipeline holds up against **real Mermaid syntax**, not just the cases
  we'd have thought to write ourselves.
- Chapter 4 exists because the first three validate the XML, not the **render** — a `.docx` can
  be a valid ZIP, well-formed XML, every id unique, and still display as an empty gray rectangle
  or not render at all in Word/LibreOffice. Several defects in this category (namespaces not
  declared on the root, invisible arrows, overlapping subgraph title, an edge crossing through a
  node, rendering completely absent past a given width/height ratio) were found ONLY by this
  chapter — see `docs/history/TODO_ARCHIVE.md` for the detailed history of each.
- Chapter 5 exists because chapters 1-4 all stop at "well-formed XML" or "renders correctly under
  LibreOffice" — neither implies **schema-valid**, and Word enforces its schema strictly where
  LibreOffice does not enforce it at all. This gap cost 7 rounds of manually-compared,
  individually-disproven hypotheses in the SmartArt "cycle" corruption incident (`docs/adr/
  0006-dsp-drawing-fallback-spike.md`) before this chapter's tool found the real cause (an invalid
  `modelId` scheme) in a single pass. See `AGENTS.md` → "Diagnosing 'Word won't open the file'".
- Chapter 6 is the only one that compares against **real Word** rather than our own understanding
  of the OOXML format — irreplaceable for diagnosing a discrepancy, but manual and Windows-only,
  so not in the CI loop.
- Chapter 7 is the spec's own release gate (§9, "manual test in real Word"), and answers a
  question chapter 6 doesn't: chapter 6 diffs *structure* against a Word-generated reference on
  Windows CI-adjacent tooling, but nothing in chapters 1-6 ever opens a file in Word and looks —
  LibreOffice (chapter 4's renderer) and real Word are different rendering engines, and at least
  one defect (`nested-3-levels.docx`'s missing subgraph container box) was confirmed identical in
  both, which chapter 4's baseline-diff mechanism could never have caught on its own since the gap
  predates the accepted baseline. See `docs/mvp-acceptance-report.md` for the results this chapter
  has produced so far.
- Chapter 8 isn't a test: it's the empirical evidence that settled two architecture decisions
  (layout engine, Pandoc integration mechanism). It's archived, not maintained.
- Chapter 9 is about the **site**, not the documents: the unit tests of `packages/web` check what the
  page computes, never whether someone on a keyboard, at 400 % zoom, in high contrast or with a screen
  reader can use it. Its first run found 13 such defects that all 192 unit tests passed over.
- Chapter 10 is the only one that goes there **and back**: the others check each direction on what we thought to
  assert. Its first run found a horizontal rule coming back as `[drawing]`, a diagram's title doubled at each trip and
  words glued where a `<br>` stood, none of which any of the CLI's tests had seen.

## 1. Unit

`packages/core/test/unit/*.test.ts` (parser, layout, translator), `packages/core/test/golden/`
(expected XML fixtures, structural comparison not raw text), `packages/core/test/fuzz/`
(property-based on the untrusted-input boundary, `fast-check`).

**Adding a case**: one more `test()` in the relevant file. A bug found by a higher chapter
(4, especially) almost always comes back down here as a regression test — that's the convention
followed throughout (see the 2026-08-07 session's commits for examples).

## 2. Pipeline integration

`packages/cli/test/{cli,postprocess}.test.mjs`, `packages/pandoc-filter/test/filter.test.mjs`.
Exercises the real CLI (`execFileSync`) or the real Lua filter, not just `packages/core`'s
functions in isolation.

**Adding a case**: write a minimal `.md` in a temp directory
(`mkdtempSync(join(tmpdir(), '...'))` + `rmSync` cleanup — the pattern already in place in
`cli.test.mjs`; don't reinvent a timestamped persisted output, see the anti-pattern below).

## 3. Real diagram corpus

`test-corpus/corpus/` — details, provenance, and scope limits in its own
`test-corpus/corpus/README.md`. Regenerated by `packages/cli/test/corpus.test.mjs` (automatic
conformance assertions) and by `node scripts/generate-corpus.mjs` (standalone regeneration).
`generated/*.docx` also serves as material for the MVP acceptance criterion (spec §9: manual
tests in real Word before each release).

**Mermaid's official examples** (every example block of the syntax pages of the Mermaid documentation at a pinned
tag: `test-corpus/mermaid-official/` for Mermaid 12.3.0, `test-corpus/mermaid-official-13/` for 13.0.0, since
documents keep the syntax they were written in), in two stages:

- *Stage 1*, `node scripts/mermaid-conformance.mjs --report`: each example through `renderDiagram()`, sorted
  into clean, warned, not drawn, wrong type, failed (`REPORT.md`); `--corpus mermaid-official` for Mermaid 12. Locked by
  `packages/core/test/unit/mermaid-official.test.ts` against `expected-clean.json`. It only sees warnings.
- *Stage 2*, `node tools/mermaid-differential/differential.mjs --report`: what Mermaid itself parsed (its
  public `mermaidAPI.getDiagramFromText()`, under jsdom) against what our parser produced, fact by fact
  (nodes, links, subgraph members, participants, messages, blocks, classes, states, entities). It catches a
  node or a link one side has and the other does not, even without a warning (`DIFFERENTIAL.md`). Locked in
  CI (job *Mermaid differential*) against `expected-match.json`. `mermaid` and `jsdom` are installed only
  in `tools/mermaid-differential/` (`npm ci --prefix tools/mermaid-differential`), never in the workspaces
  and never shipped. It stays on Mermaid 12.3.0 and its corpus: Mermaid 13 removed
  `mermaidAPI`, so comparing with 13 needs the tool rewritten on its new packages (`TODO.md` §2).

**What moved upstream**, `npm run watch:upstream` and, every Monday, the *Upstream watch* workflow: a Mermaid, Pandoc or
PlantUML release newer than the ones checked here opens or updates one GitHub issue (label `upstream`), with the
official examples of a new Mermaid that this project does not read. The issue also lists the fixes that have been on
`main` for more than a week without a release; anything new in it is posted as a comment, and it is closed when
nothing is left. `scripts/pandoc-version.test.mjs` (CI) fails when the places that name the Pandoc release disagree. The same workflow runs the tests that use Pandoc
with its latest release.

## 4. Visual regression

`test-corpus/visual/` — details, the LibreOffice height/ratio pitfall, and the procedure for
adding a case in its own `test-corpus/visual/README.md`. Mechanism: `scripts/test-visual.mjs` +
`scripts/lib/png.mjs` (in-house PNG decoder/diff, zero dependency).

Three suites: every fixture as `.docx` (`baseline/`), a spread as `.pptx` (`baseline-pptx/`), and
every flowchart as `.odt` (`baseline-odt/`, since 2026-10-08; the only type the `.odt` output draws
so far). The `.odt` renders say nothing about connector attachment, which a static image cannot
show: `scripts/odf-connector-check.py` checks that through UNO (every connector bound on open, and
still on its glue point after its shape is moved).

**Known blind spot, not a bug in this chapter itself**: LibreOffice never dynamically resolves a
SmartArt `layoutDef`'s own `forEach`/`presOf` queries — it only ever displays whatever static
presentation mirror `packages/core/src/smartart/{chain,tree,cycle}.ts` hand-authored into the data
model (ADR 0004 "Round 5"). Real Word *does* resolve those queries live. A bug in how a `presOf`
query is written (e.g. an `axis` that matches more nodes than intended) is therefore **completely
invisible to this chapter** — found the hard way (`docs/history/TODO_ARCHIVE.md`, "Incident SmartArt", 2026-09-05):
`tree.ts`'s root box rendered fine here while showing an extra bulleted list of every child's text
in real Word. Only chapter 7 (real Word) can catch this class of defect; chapters 1-5 (including
this one and schema validation) structurally cannot.

## 5. Open XML schema validation

`scripts/oxml-validator/` (a small C# wrapper around Microsoft's own
`DocumentFormat.OpenXml.Validation.OpenXmlValidator`, from the official Open XML SDK) +
`scripts/test-oxml-validate.mjs` (the Node orchestrator: builds a handful of representative
`.docx` files — SmartArt-eligible chain/tree/cycle plus a couple of plain-shape fixtures — via the
real CLI, then runs the validator against each). Requires the `.NET` SDK on `PATH`; skips with
exit 0 when unavailable, same convention as chapter 4 without LibreOffice.

Validates against the **exact schema real Word enforces strictly** — a `.docx` can be a valid ZIP,
well-formed XML, every id unique, render correctly under LibreOffice, and still be schema-invalid
in a way only Word's own parser rejects (LibreOffice performs no schema validation at all). This
is a fundamentally different, stronger guarantee than chapters 1-4 combined, not a duplicate of
any of them.

Errors are split into two buckets: those under `/word/diagrams/*` (our own SmartArt translator's
output) must be zero and fail the test; everything else is known pre-existing schema noise
from Pandoc's own `.docx` writer (see `docs/history/TODO_ARCHIVE.md`; not this chapter's job to fix) —
printed for visibility, never failed on. The bundled `reference.docx`, rewritten from scratch on
2026-10-08, adds no error of its own.

**Adding a case**: add an entry to `SMARTART_FIXTURES` (or `PLAIN_FIXTURE_NAMES`, reusing a
`test-corpus/visual/fixtures/*.mmd` file) in `scripts/test-oxml-validate.mjs`.

Both validators also convert every file of `test-corpus/drawio-import/` (draw.io files read as a source, ADR 0017).

**ODF (`.odt`), since 2026-10-08.** `scripts/test-odf-validate.mjs` runs the ODF Toolkit's
`odfvalidator` (Apache-2.0, the validator behind odfvalidator.org; jar fetched from Maven Central
into `~/.cache/md2nativedocx/` and checked against a pinned SHA-256). Every document must have
**zero** errors: Pandoc's `.odt` writer with this project's template and `reference.odt` validates
cleanly, so there is no inherited noise. Requires Java and Pandoc; skips with exit 0 without them.
Fixtures, all written by the real CLI (`-o doc.odt`): every style Pandoc's ODT writer refers to,
every flowchart of the visual corpus, revisions, comments and citations. (A plain Pandoc document was
dropped on 2026-12-12: Pandoc 3.14's own `reference.odt`, which this project never ships, fails the
schema.) Its first run (on a spike) found a required `svg:viewBox`
missing from our `draw:connector` (`docs/adr/spikes/spike-odf-validator/`). **Adding a case**:
extend `buildFixtures()`.

## 6. Native Word comparison

`tools/word-reference/` — generates a real Word document (PowerShell, requires Word installed)
and compares its `wpg:wgp` structure to our output. See `tools/word-reference/README.md`. Manual,
Windows-only: use it when a real Word render diverges from what LibreOffice/our structural tests
validate, to isolate whether the discrepancy comes from us or from the rendering engine.

`npm run test:word-connectors` (since 2026-11-25) is the Word counterpart of the `.odt` connector check
of chapter 4: every flowchart of `test-corpus/visual/fixtures/` as one `.docx` (SmartArt off), opened in
desktop Word through COM (`scripts/word-connector-check.ps1`), which saves three copies: nothing moved,
the shape each connector starts from moved, and that copy reopened with the shape each connector ends on
moved. Comparing the XML Word wrote shows every connector still attached after Word's save and redrawn
by Word when either of its shapes moves, before and after reopening. The XML is the evidence because the
`Left`/`Top` COM reports for canvas items are not in points. Detours drawn as a free-form path (the
fallback when no elbow route stays clear, `translator/elbow-connector.ts`) are loaded by Word as plain
shapes: they are counted on their own line, not failed. Skips when Word is not installed; not in CI.

`npm run test:word-pagination` (since 2026-11-26) checks how Word paginates a long document, which
LibreOffice (chapter 4) paginates differently. A generated handbook of about thirty pages (24 headed
sections, a footnote, an 80-row table with its caption under its own heading, a branch-and-merge
flowchart, a chain drawn as SmartArt, a 30-step flowchart far taller than a page) is converted by the
real CLI twice: on the default page, and on A4 with the table in its own landscape section
(`MD2NATIVEDOCX_LANDSCAPE_TABLES`). Word repaginates each one through COM
(`scripts/word-pagination-check.ps1`) and reports where everything landed. It fails when a heading ends a
page away from the paragraph after it, when the table does not span pages or its header row does not
repeat, when a drawing is larger than the usable area of its section or not on one page, when the
landscape section does not hold the whole table between two portrait ones, or when a heading, the
footnote or the caption is missing. `--keep <dir>` keeps each `.docx`, Word's PDF export and the
measurements. Skips when Word is not installed; not in CI.

`npm run test:word-overflow` (since 2026-12-01) draws every flowchart node shape (one Mermaid name each,
from the parser's alias map) with a short word, a longer English sentence and a Chinese sentence, and has
Word report every label that does not fit its shape (`TextFrame.Overflowing`, `scripts/word-overflow-check.ps1`).
Word lays a shape's text out in its preset's own text rectangle, often far smaller than the box: run it
after any change to node sizes, spacing or presets. Known failure until the template declares East Asian
fonts (`TODO.md`): one Chinese label, in a double circle. `--keep <dir>` keeps the Markdown and the
`.docx`. Skips when Word is not installed; not in CI.

`npm run test:drawio` (since 2026-12-16, ADR 0020) is the same idea for the `.drawio` output: every
flowchart, class, state, ER and sequence diagram of `test-corpus/visual/fixtures/` and every file of `test-corpus/drawio/` (the
other flowchart-family languages, class diagrams in Mermaid and PlantUML, rare shapes, nested containers,
hostile labels) is converted by the real CLI and
opened in app.diagrams.net through draw.io's own open path, in a headless Edge or Chrome the script starts
with its own profile and drives through the DevTools protocol. For every page it fails when draw.io dropped a
cell, does not know a shape name (an unknown one silently becomes a rectangle), when a connector is not
attached at both ends or does not follow a shape moved at either end, when a container does not carry its
contents, when draw.io's own save of the page loses a cell or an attachment, or when a label rendered live
HTML. Each page is also written as a screenshot of draw.io's own render (`--shots <dir>`) for review;
`--only <text>` narrows the inputs, and `.drawio` files given as arguments are checked as they are (that is
how the check itself was shown to fail on a broken file). draw.io runs in the browser: no file is sent to a
server. Skips without a browser or without network; not in CI.

## 7. Manual Word acceptance checklist

`test-corpus/word-verification/` — a small hand-picked set of generated `.docx` files (6 flowchart:
`minimal`, `medium-realistic`, `nested-3-levels`, `order-flow`, `crossing-stress-bipartite`,
`direction-and-asymmetric-shape`; 3 non-flowchart, added 2026-09-04: `quadrant`, `venn`, `mindmap`;
3 more added 2026-09-06 — `combined-settings-demo` exercises the Phase 8 export-customization
settings (TOC/emoji/footer/landscape-table/typography/accent color) in one file,
`smartart-tree-recheck`/`smartart-cycle-recheck` re-probe the `modelId`/`axis="self"` SmartArt
fixes) plus `CHECKLIST.md`, curated from `test-corpus/visual/fixtures/` specifically to re-probe
known LibreOffice-only-verified defects and the one documented adversarial crossing case in actual
desktop Word. This is the evidence for MVP acceptance item 2 in `docs/specs/cahier_des_charges.md`
§9 ("manual test in real Word before each release") — see `docs/mvp-acceptance-report.md` for the
recorded results.

Distinct from chapter 6 (`tools/word-reference/`): chapter 6 automates a *structural* OOXML diff
against a Word-generated reference; this chapter is a human opening each file in Word and
eyeballing render fidelity per `CHECKLIST.md`'s checkboxes — the two catch different classes of
defect and neither substitutes for the other.

**Adding a case**: regenerate with `node scripts/generate-corpus.mjs` pointed at a fixture under
`test-corpus/visual/fixtures/`, copy the resulting `.docx`/`.md` into
`test-corpus/word-verification/`, and add a numbered section to `CHECKLIST.md` explaining what to
look for and why (a known defect this probes, an MVP acceptance criterion, etc. — not just "looks
right").

## 8. Historical spikes

`docs/adr/spikes/` — see its own `README.md`. Archived evidence for `docs/adr/0001-*` and
`docs/adr/0002-*`. Nothing here runs as part of the automated tests.

## 9. Site accessibility

`npm run test:site-a11y` (since 2026-12-17; build the site first, `npm run build:site -w packages/web`)
serves `packages/web/dist` itself and drives a headless Edge or Chrome it starts through the DevTools
protocol, with trusted key presses: nothing goes through the screen. `-- --part keyboard`, `pages` or `colours` runs
one part alone; the three can run side by side. It fails when:

- **keyboard** (home page, French and Arabic, each from an empty storage): the converter is not folded on
  arrival, or Markdown → Word, pressed with Enter, does not unfold it with the focus in the editor; Tab
  does not go round the page and back (a trap), a stop
  shows no focus, the editor, the format, Download, Copy for Word or the options are not reached; the
  skip link does not move the focus into `<main>`; the arrows do not choose the format; Download or Copy
  for Word, pressed with Enter, lose the focus once the document is ready (a `disabled` button drops it
  to the page, so they are `aria-disabled` while busy); a showcase's Try it does not load its example and
  its format (PowerPoint, then Word again); Escape does not close the language menu; Word → Markdown does not
  ask for a `.docx` alone, in its own panel;
- **header**: the logo, the name, GitHub and the language are not on one line, on any page;
- **zoom**: any page of the seven languages scrolls sideways at 640 px shown at scale 2 (200 %) or at
  320 px (400 %, WCAG 1.4.10), or in a window of 1200 px; the failure names the element that reaches past the page;
- **screen reader**: the browser's accessibility tree (what NVDA is given) of any page has no language,
  not exactly one `h1`, no `main` landmark, a control or image without a name; on the home page (its
  converter unfolded, as its button does: folded, it is rightly out of the tree), the
  download button's name does not start with a letter (its arrow read aloud) or a checkbox's name is not
  its title alone with its line under it as description;
- **Windows high contrast** (`forced-colors: active` emulated, dark and light): the download button loses
  its outline (backgrounds are removed), the view or the format chosen does not stand out without the
  focus, the editor shows no focus. A screenshot of each is written for review (`--shots <dir>`).

Run against the site as it was before the 2026-12-17 fixes, it reports those 13 failures; after them, none.

**By hand, before a release that changes the page.** What the script cannot do is listen. With NVDA
(free, nvaccess.org) and Edge, on the home page in French:

1. `H` goes through the headings, `D` through the landmarks; `F` reaches the editor, the format choice and
   the options. The page's language is read with the right voice (try `/ru/` and `/ar/` too).
2. The formats read as « Word .docx, bouton radio, coché, 1 sur 3 »; the arrows change it and the
   download button's label follows.
3. Enter on Download: NVDA says the button is unavailable while the document is prepared, then reads
   « Terminé en … » from the status; the focus is still on the button (« Télécharger à nouveau »).
4. Copy for Word: « Copié. Collez-le… » is read once.
5. Each option reads as its title, then its line of explanation.

Then in Windows' own contrast themes (Settings → Accessibility → Contrast themes, *Aquatic* and *Desert*):
the title, the download button, the view and format chosen and every focus are visible. Note the date and
what was heard in `docs/specs/audit-site-2026-12.md` §4.3.

**The promise that nothing is sent.** `npm run test:site-offline` (since 2026-12-23; build the site first, about
15 seconds) proves what the home page and the Enterprise page ask visitors to check: it loads the home page, stops
its server, then opens the converter and makes a `.docx`, a `.pptx` and an `.odt` of a text never seen before. It
fails when one is not made, when a request goes to another site, or when a request has a body or holds the text. Run
it before a change to what the pages load. It does not cover the PDF, which goes through the browser's print window.

## 10. Round trip

`npm run test:roundtrip` (since 2026-12-27; `npm run build:vendored` first) converts each case to `.docx` and back and
compares Pandoc's reading of both texts. Its corpus, what counts as the same document and how to add a case:
[`test-corpus/roundtrip/README.md`](test-corpus/roundtrip/README.md); what comes back and what does not:
[`REPORT.md`](test-corpus/roundtrip/REPORT.md). `-- --part text` takes some twenty seconds, `diagrams` about a minute.

It fails when a case is no longer what `expected.json` records, better or worse, and when a case that changes no longer gives the
person the message `outside.json` expects. The record holds for the Pandoc
version CI pins: another one may read or write a construct otherwise (`MD2NATIVEDOCX_PANDOC_PATH` names the one to use).

`npm run test:roundtrip -- --check` (since 2026-12-29; under a minute for `--part text`) runs the CLI's `--check` on the `.docx` of each
case: every one conforms, but those whose loss is told on the way back. Documents Word itself wrote are in
`packages/cli/test/fixtures/word-*.docx` (`check-docx.test.mjs`).

`npm run test:roundtrip:word` (since 2026-12-29; Windows with desktop Word; manual, about six minutes, same `--part` and
`--only`) has real Word open, touch and save each `.docx` before it is read back, and starts again from the Markdown
read: two cycles, `-- --cycles <n>` for more. It finds what nothing else here can, since Word writes the whole file again its own
way. The second cycle saves with *Save As*, which writes relative links otherwise. The cases of `edits.md` are also edited by
Word (a word, a table row, a box…) and compared with the Markdown the edit should give: `-- --only edits/`, under a minute.
`expected-word.json` lists the cases Word still takes out of the scope. Run it before a release that changes what is written
to or read from Word. It uses Words of its own and leaves alone one already open.

## Is the site understood? (not a test)

`npm run judge:ui` (since 2026-12-19; build the site first) plays nine journeys on the home page and asks three
vision models about each click, in two steps: what they expect from the screen before, then whether what happened
(the screen after, the file window and its filter, the download) is that. `-- --lang de`, `--only word-to-markdown`,
`--models …`, `--env <file>`. It writes a report and the screenshots. Scores vary from one run to the next: look for
what several models say, then check it on the screen. It was tried on a known defect first (Word → Markdown opening a
window for `.md` files): all three gave it 2 out of 5, and 5 once corrected. It does not see small misalignments:
those are measured in `test:site-a11y`.

`npm run judge:ui -- --pane` (about $0.03; `npm run build:site -w packages/word-addin` first) does the same for five
gestures in the Word add-in's pane, shown in a browser with a stand-in for Word (`scripts/lib/fake-word.mjs`). It judges
the pane's words, not what reaches the document, which only real Word shows. Neither run belongs in CI or in a hook: run
one once, after a visible change to a journey, not after each fix.

## Anti-pattern avoided: timestamped accumulation

`test-corpus/output/simple/` used to create a timestamped subdirectory on **every** `npm test`
run, never cleaned up — 100+ files accumulated in one session, some committed by mistake. The
intent ("stay auditable") was legitimate but misapplied: a simple test (e.g. "Markdown without
Mermaid contains no `wpg:wgp`") is an assertion on generated XML, not an artifact a human reviews
afterward — an ephemeral temp directory (`mkdtempSync`/`rmSync`, chapter 2) is enough. Reserve
**persisted** output for the cases that genuinely need it (chapter 3: a human opens the `.docx`
in Word; chapter 4: a baseline serves as a diff reference) — and in that case, overwrite it on
every run instead of timestamping it, the way `test-corpus/corpus/generated/` already does.
