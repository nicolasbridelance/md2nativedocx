# Handover — 2026-11-30

One entry point for picking this project back up. It is a single snapshot of the project on this
date; `git log` has anything newer. Earlier handovers live in this file's git history.

## Where the project stands

- **The product works end to end and is published.** Markdown with Mermaid becomes a `.docx` where
  every diagram is editable in Word, from the VS Code extension (Marketplace and Open VSX), the CLI,
  the Pandoc filter, the MCP server (`packages/mcp`) or the browser converter. The same source can
  become a `.pptx` deck (`packages/pptx`), which opens in PowerPoint and imports into Google Slides,
  or an `.odt` editable in LibreOffice (flowcharts, and what is drawn through the flowchart engine;
  other types become a note).
- **Diagram types.** Every type of the official Mermaid examples is drawn, plus PlantUML sequence,
  class, state and activity diagrams. What each type becomes (SmartArt, Word chart or shapes), under
  which conditions, and what was ruled out with evidence: [`docs/coverage.md`](docs/coverage.md).
- **Verified in real Word.** SmartArt and Word charts round by round by the maintainer
  ([`test-corpus/word-verification/CHECKLIST.md`](test-corpus/word-verification/CHECKLIST.md), rounds
  4-20); later rendering changes through Word driven by COM, with their fixtures in the same folder.
  Two Windows-only manual tests: `test:word-connectors` and `test:word-pagination`.
- **Public entry points (V2, ADR 0012).** `renderDiagram()`, `renderDiagramOdf()` and
  `planRendering()` in `core`; `convert()` as the library entry point of `@md2nativedocx/cli`; size
  limits on every Dagre layout (`DiagramTooLargeError`, a visible note instead of a failed export); the
  MCP server runs each call in a child process killed at its deadline.
- **Browser converter.** `packages/web` on GitHub Pages
  (<https://nicolasbridelance.github.io/md2nativedocx/>, deployed by `.github/workflows/pages.yml`
  after a smoke test with the real `pandoc.wasm`): official `pandoc.wasm` on the project's own WASI
  host and ZIP code, nothing sent anywhere. The site is verified in Google Search Console and Bing
  Webmaster Tools by `<meta>` tags in `packages/web/src/index.html` (removing one unverifies it); each
  deployment is announced to IndexNow. Yandex verification is still to be retried.

## Versions and releases

Latest release 2026-11-30. Extension **0.14.1** on the Marketplace and Open VSX (tag
`vscode-v0.14.1`). npm: core 0.8.1, pandoc-filter 0.8.1, pptx 0.7.1, cli 0.8.1, mcp 0.6.1. Nothing on
`main` waits for a release.

How a release is run:

1. Check the changelog's *Unreleased* against `git log <last tag>..` before cutting.
2. Bump the versions and the exact internal pins (`core` in pandoc-filter, pptx and mcp;
   pandoc-filter and pptx in cli; `cli` in mcp and the extension), then
   `npm install --package-lock-only` from a clean lockfile. Wait for CI.
3. npm: `.github/workflows/publish.yml` (`workflow_dispatch`, dry run first), trusted publishing
   (OIDC), no npm token anywhere.
4. Extension, from a clean tree (the `.vsix` ships the local build): `npm run publish`, then
   `npm run publish:ovsx`, in `packages/vscode-extension`.
5. A GitHub Release on the `vscode-v*` tag, its notes being that version's `CHANGELOG.md` section plus
   the install line, **with the published `.vsix` attached** (the site's extension page links
   `releases/latest` for computers that reach neither store): download it from Open VSX
   (`https://open-vsx.org/api/md2nativedocx/md2nativedocx/X.Y.Z/file/md2nativedocx.md2nativedocx-X.Y.Z.vsix`),
   so the asset is the bytes the stores serve, then
   `gh release create vscode-vX.Y.Z md2nativedocx-X.Y.Z.vsix --verify-tag --notes-file …`. Nothing creates
   it automatically.

## Current priority

The robustness work (`TODO.md` §R) is closed. The order of work approved on 2026-11-20 is in
`TODO.md` → « Ordre de travail »: showcase cleanup, browser converter and compliance documents are
done; Mermaid conformance (step 4) is in progress; then real usage feedback (which goes first as soon
as there is some), new PlantUML types, draw.io both directions, ODF phase 2 measurement.

**Mermaid conformance** (`test-corpus/mermaid-official/`, `mermaid@12.3.0`, 541 official examples):

- stage 1 ([`REPORT.md`](test-corpus/mermaid-official/REPORT.md)): 514 render with no warning (95 %),
  27 with one, none fails or is mistaken for another type;
- stage 2 ([`DIFFERENTIAL.md`](test-corpus/mermaid-official/DIFFERENTIAL.md),
  `tools/mermaid-differential/`): 312 of 312 compared examples read as Mermaid reads them
  (flowchart, sequence, class, state, ER, Gantt, mindmap, requirement, tree view, C4, architecture).
  229 examples are of types with no comparator yet. Both stages are locked in CI.

A comparator only sees what the official examples exercise: the architecture one matched 6/6 at once,
and harder cases written for it then showed a real gap (entities and `<br/>` shown as written). The same
gap was then measured on every type with the same entities on both sides, and fixed in one place
(`withEntities()` in `packages/core/src/parser/entities.ts`: placeholders before parsing, decoding
after); the table of which type reads what is in `docs/coverage.md` → *Entities in labels*.

## LibreOffice / ODF

LibreOffice 26.2 and Google Docs both shipped native Markdown in 2026, and neither renders Mermaid as
editable shapes. Google itself is out of reach (proprietary format, no shape primitive in the Docs
API); Slides stays reachable through `.pptx`.

- **Phase 0 (reconnaissance) is closed** by [ADR 0013](docs/adr/0013-odf-output-phase-0.md), with
  the spikes under `docs/adr/spikes/spike-odf-*`. Pandoc writes the `.odt` and nothing touches it
  afterwards; one diagram is one `draw:g` anchored as a character, so connectors stay attached; the
  project ships its own `reference.odt` and a template derived from Pandoc's (BSD-3-Clause).
- **Phase 1 (flowcharts to `.odt`) is done and published**, including the export in the VS Code
  extension. Known limits: `TODO.md` §0.
- **Next:** phase 2 as a measurement only (three varied types, then decide), later door B, a
  LibreOffice extension that renders Mermaid when a `.md` is opened (LibreOffice drops the code-fence
  language and upstream closed keeping it as WONTFIX, bug 172530).
- **Hold until there is something to show:** a comment on LibreOffice bug 172531 presenting the
  extension.

## Health (2026-11-30)

- Tests, as of the last CI run on `main` (2026-11-30, green on Linux, macOS and Windows): core 1149,
  cli 203, vscode-extension 80, pptx 28, pandoc-filter 16, web 15, mcp 8, no failure. `core` has 1154
  with the architecture label tests (run locally). Typecheck and lint clean.
- `test:visual` 103/103. `test:oxml-validate`: 0 schema errors under `word/diagrams/`; the others are
  the closed list from Pandoc's own `.docx` writer. `test:odf-validate`: zero errors.
  `test:odf-connectors`: 221 connectors in 32 flowcharts attached and following a moved shape.
- The `visual` CI job runs weekly (Monday cron), on `release/**` pushes and on demand.
- `audit-exceptions.json` is empty: no npm audit exception.
- Local Windows machine: no `pandoc` on `PATH` (set `MD2NATIVEDOCX_PANDOC_BIN` to the one the
  extension downloaded); `npm run test:ci` fails on its `mkdir -p` under `cmd` (compile with
  `tsc -p tsconfig.test.json`, then `node --test` from bash). CI is the reference.

## Waiting for the maintainer

- npm: require 2FA and disallow tokens bypassing it on the 5 packages; check the old classic token is
  revoked.
- Word: look at `test-corpus/word-verification/routed-connectors.docx` after moving a shape.
- Real PlantUML and Mermaid diagrams of your own to try.
- Word add-in: the ADR 0008 spikes ran in the local Word desktop on 2026-12-02 (harness on branch
  `feat/word-addin-spikes`, report `docs/adr/spikes/spike-word-addin/spike.md`). Function commands get
  no clipboard at all; a task pane opened by its ribbon button does. Resuming the build is the
  maintainer's call.
- API decisions listed in `TODO.md` (stable warning codes, among others).

## Related repository

`md2nativedocx-agent-benchmark` (sibling folder) measures whether an AI agent produces a better DOCX
with this engine than without. Only what it asks of the engine is tracked here (`TODO.md`, « Retours
du benchmark agents »).

## Conventions worth remembering

- Commit each finished unit and **push** it (a stale CI badge once came from unpushed commits).
- "Word won't open the file": run `scripts/oxml-validator` before comparing XML by hand. Same for ODF
  with `npm run test:odf-validate`: LibreOffice tolerates invalid files. PowerPoint is stricter than
  the validator: bisect with real opens there.
- Render and look at the image, in real Word for a `.docx`; unit tests on XML miss blank, broken or
  overlapping renders.
- **LibreOffice checks need no human.** Headless `soffice`/`soffice-26.2` renders to PDF/PNG, and the
  system Python (`python3-uno`) drives LibreOffice through UNO
  (`docs/adr/spikes/spike-odf-connector/move-b.py`). Only a real mouse drag needs the maintainer.
- A new SmartArt mapping is done only once the maintainer has opened a `smartart-vNN-*` file in real
  Word (add a CHECKLIST round).
- Licences: the project stays 100 % CC0, third-party code is read and reinterpreted, never copied or
  translated. Check before shipping any third-party file; Word-made samples (`handmade_samples/`,
  gitignored) are read for structure only, never committed.
- Escalate before touching `packages/core`'s public API, adding a dependency, `.devcontainer/`,
  `.vscode/`, `ci.yml`, a security rule or a licence question (`AGENTS.md`).

## Where to look

| Need | File |
|---|---|
| Open work and order of work | `TODO.md` |
| What each Mermaid type becomes | `docs/coverage.md` |
| Mermaid conformance | `test-corpus/mermaid-official/`, `tools/mermaid-differential/` |
| ODF | `docs/specs/05-libreoffice-odf-spec.md`, ADR 0013, `docs/adr/spikes/spike-odf-*` |
| Rules, conventions, escalation | `AGENTS.md`, `TESTING.md` |
| Compliance and security | `docs/compliance/`, `SECURITY.md` |
| Product intent (French) | `docs/specs/cahier_des_charges.md` |
| What comes after V1 | `docs/specs/01-v2-engine-spec.md`, `03-v3-…`, `04-roadmap-…`, ADR 0012 |
| Decisions | `docs/adr/` (0006 SmartArt corruption, 0010 pptx, 0011 charts, 0012 evolution, 0013 ODF) |
| Bundled Word template | `packages/cli/assets/README.md`, `packages/cli/reference-docx-src/` |
| Real-Word verification log | `test-corpus/word-verification/CHECKLIST.md` |
| Closed work, incidents, old TODO | `docs/history/` |
