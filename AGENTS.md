# AGENTS.md

Operating instructions for any AI coding agent (Claude Code, Cursor, Codex, or similar) working on
[`md2nativedocx`](https://github.com/nicolasbridelance/md2nativedocx).

> Written in English deliberately, even though `docs/specs/cahier_des_charges.md` is in French: this file is read by
> both the agent and any external contributor, and this project targets an international audience
> (see positioning strategy in the spec, §12). `docs/specs/cahier_des_charges.md` is the source of truth for
> **what** and **why**. This file is the source of truth for **how to work in this repo**. If they
> ever conflict, stop and ask the maintainer — don't silently pick one.

---

> [`VISION.md`](VISION.md) is the compass (where the project is heading, three guiding principles). It is not a
> spec: it never overrides the rules below, and a step it names still goes through an ADR before any code.

## Non-negotiable rules — read before writing any code

1. **Stay inside scope.** The spec (§2) explicitly delegates generic Markdown parsing, tables,
   styling, and `.docx` ZIP manipulation to Pandoc. If a task starts to look like "let's also
   handle X ourselves, it's easier," stop and flag it instead of doing it. Scope creep here is the
   single biggest risk to this project ever shipping.
2. **Escape every user-controlled string before it enters generated XML.** Node labels, edge
   labels, and subgraph titles come from untrusted Mermaid/Markdown text — including text an AI
   generated on someone else's behalf, which this project cannot assume is well-formed. Any of
   `& < > " '` in that text MUST be converted to XML entities before being written into an `<a:t>`
   run or any other XML fragment. No exceptions, no "it's probably fine for a diagram label."
   Values that end up in a style or attribute (colours from a Mermaid `style` or `classDef`, in
   OOXML or in an ODF `style:style`) are untrusted too: validated against a strict colour pattern
   before they enter the XML, as `hexColor()` in `ooxml-translator.ts` already does.
3. **Never emit an external OOXML relationship.** No `TargetMode="External"`, no remote template
   reference, no URL a `.docx` produced by this project could ever be made to fetch. CVE-2022-30190
   ("Follina") showed exactly this packaging feature being used as a delivery mechanism for RCE.
   This project only emits self-contained, internal drawing XML — that's a hard constraint on the
   translator's output, not a style preference. The same holds for ODF (ADR 0013): the ODF
   translator never emits a macro or script (`office:scripts`, `office:event-listeners`,
   `script:event-listener`), a hyperlink or `xlink:href` to a URL (`text:a`, `draw:a`, `draw:image`,
   `draw:object`, `draw:plugin`, `draw:applet`, `draw:floating-frame`), a DDE source
   (`office:dde-source`), or any object linked outside the package. The same holds for `.drawio` (ADR 0020):
   the draw.io translator never writes a `link`, a `UserObject`/`object` with properties, `placeholders`, an
   image (`image=`, `shape=image`, `<img>`), a remote font, a `data:action`, a `stencil(…)` or a plugin, and
   draw.io renders its labels as HTML, so every text is escaped twice (HTML, then the attribute).
4. **Never build a subprocess command by string-concatenating input.** The Pandoc bridge (§5.4.a of
   the spec) must invoke Pandoc via `execFile`/`spawn` with an argument array, never via a shell
   string that interpolates a file path or diagram text.
5. **Disable DTD processing and external entity resolution on every XML parser used anywhere in
   this codebase** (tests included), full stop. This is the standard XXE mitigation and there is no
   valid reason to skip it here.
6. **Don't add a dependency without a one-line justification in the PR.** Default to zero new
   dependencies. This project's credibility rests partly on being small and auditable.
7. **Pandoc authors the `.docx` package; post-processing is limited to an enumerated allowlist.**
   (Reworded 2026-10-07 with the maintainer's sign-off; it replaces "don't touch `.docx` ZIP
   internals", which had already been relaxed twice by signed-off exceptions.) Never reimplement
   `.docx` writing or packaging: that is Pandoc's job (spec §0, §5.4.a) and doing it ourselves is
   the scope creep rule 1 warns about. On an archive Pandoc produced, or on the `reference.docx`
   template handed to Pandoc, code may only:
   - rewrite `word/document.xml` (namespace declarations on the root, drawing-id renumbering,
     chart/SmartArt placeholder wiring, the template's `w:sectPr`);
   - patch `word/settings.xml`, and in the reference template `word/styles.xml`,
     `word/theme/theme1.xml` and `word/footer1.xml`;
   - in the reference template only, add a header and first-page header and footer (`word/header1.xml`,
     `word/header2.xml`, `word/footer2.xml`), their relationships and `[Content_Types].xml` entries, and
     `<w:titlePg/>` in its `w:sectPr` (ADR 0021, 2026-12-17, decided by the agent on the maintainer's explicit
     delegation): escaped text, and no field but `PAGE` and `NUMPAGES`;
   - add new parts under `word/diagrams/`, `word/charts/` and `word/embeddings/`, together with the
     matching entries in their `.rels` files and in `[Content_Types].xml`;
   - add one part under `customXml/` per diagram, holding its Mermaid or PlantUML source in the exact
     form of ADR 0016, with its relationships and `[Content_Types].xml` entries, and wrap the diagram's
     paragraph of `word/document.xml` in the content control that names it (ADR 0018, accepted
     2026-12-15 with the maintainer's sign-off).

   No relationship may ever be `External` (rule 3). Any operation on the package outside this list
   is an escalation, not an agent decision. **Reading Word content this pipeline did not write**
   (Word → Markdown, the round trip) is allowed only on the terms of ADR 0014 (2026-12-05): size
   measured first (asked above 50 MB, refused above 200 MB), no DTD, checked part names, the archive
   handed to Pandoc built here with stored entries, unsafe links and raw HTML kept out of the Markdown,
   every refusal and every dropped element told to the person. A `.docx` file opened from disk adds the
   counted-decompression caps of ADR 0014 §B (built in the CLI, `packages/cli/src/word/docx-file.mjs`,
   2026-12-09, and used by VS Code through it and by the site, which inflates with `DecompressionStream`).
   Changing a value there, or adding an
   override where ADR 0014 has none, is an escalation.

   **PowerPoint (`.pptx`).** A deck made only of diagrams is assembled by `packages/pptx` itself under ADR 0010.
   On a `.pptx` Pandoc produced (ADR 0019, accepted 2026-12-30 with the maintainer's sign-off), code
   may only:
   - rewrite `ppt/slides/slideN.xml`: the project's placeholder picture replaced by the diagram's shapes, namespace
     declarations on the root, shape-id renumbering;
   - remove that placeholder picture: its relationship, its part under `ppt/media/`, and its `[Content_Types].xml`
     entry when no part uses it any more;
   - add the parts of a native chart or SmartArt under `ppt/charts/`, `ppt/diagrams/` and `ppt/embeddings/`, with
     their relationships and `[Content_Types].xml` entries.

   The project adds no `External` relationship in either case (rule 3). Anything else is an escalation.

   **ODF (`.odt`, ADR 0013):** Pandoc writes the package and **no** operation is allowed on an `.odt`
   Pandoc produced. The only project files handed to Pandoc are the derived `opendocument` template
   (its two differences from Pandoc's: a variable inside `office:automatic-styles` for the diagram
   styles, and one at the start of `office:text` for the `text:tracked-changes` block of CriticMarkup's
   revisions, added 2026-12-08 with the maintainer's sign-off) and the project's own `reference.odt` (arrow `draw:marker` definitions and, since 2026-12-27 with the
   maintainer's sign-off, centred `Figure`, `FigureWithCaption` and `FigureCaption` paragraph styles; never Pandoc's
   `reference.odt`). Since ADR 0021 (2026-12-17), the project's `reference.odt` may be copied per document with a header and a
   footer added to its page styles (`style:header`, `style:footer`, their `-first` forms and their paragraph styles):
   escaped text, no field but `text:page-number` and `text:page-count`, no other part changed. Anything beyond that
   is an escalation.

---

## Repo structure

```
md2nativedocx/
├── AGENTS.md
├── LICENSE                     # CC0 1.0 Universal, verbatim legal text — see Licensing section
├── README.md
├── CONTRIBUTING.md
├── CODE_OF_CONDUCT.md           # Contributor Covenant — generate via contributor-covenant.org
├── SECURITY.md                 # vulnerability disclosure process
├── package.json                 # npm workspaces monorepo root
├── manifest.json, versions.json # the Obsidian plugin's, at the root where Obsidian reads them
├── .github/
│   ├── ISSUE_TEMPLATE/
│   │   ├── bug_report.md
│   │   └── feature_request.md
│   ├── PULL_REQUEST_TEMPLATE.md
│   └── workflows/
│       ├── ci.yml
│       └── codeql.yml
├── packages/
│   ├── core/                    # md2nativedocx-core — the moat (spec §5.1–5.3)
│   │   ├── src/
│   │   │   ├── parser/          # Mermaid text -> intermediate AST
│   │   │   ├── layout/          # AST -> coordinates (Dagre default, Graphviz optional)
│   │   │   ├── translator/      # coordinates -> OOXML/DrawingML XML string
│   │   │   ├── diagrams/        # one module per non-flowchart Mermaid type (parser + translator)
│   │   │   ├── smartart/        # SmartArt classifier and self-authored layout generators
│   │   │   └── index.ts
│   │   └── test/
│   │       ├── unit/
│   │       ├── golden/          # golden XML fixtures (spec §9)
│   │       └── fuzz/            # property-based tests on the untrusted-input boundary
│   ├── pandoc-filter/            # Lua filter, thin wrapper calling core (spec §5.4.a)
│   ├── cli/                      # `@md2nativedocx/cli` (spec §8); cli/alias = unscoped `md2nativedocx`, for `npx md2nativedocx`
│   ├── pptx/                     # diagrams as PowerPoint shapes: decks of diagrams (ADR 0010), and placed on Pandoc's slides (ADR 0019)
│   ├── mcp/                      # MCP server: convert_document, render_diagram (stdio)
│   ├── web/                      # browser converter on GitHub Pages: pandoc.wasm + core, nothing sent anywhere (private, not on npm)
│   ├── obsidian/                 # Obsidian plugin: the browser converter's engine inside a vault (lot C)
│   └── vscode-extension/         # spec §5.4.b (the Word add-in, on hold, lives on branch word-addin-scaffold)
├── .claude-plugin/              # marketplace.json: lists plugin/ for Claude Code's /plugin install
├── plugin/                       # the skill for AI agents (skills/md2nativedocx/SKILL.md) and the CLI it runs, built by build:plugin with each CLI version
└── docs/
    ├── specs/                     # product specs: cahier_des_charges.md (what/why), UX_SPEC.md,
    │                              # cahier_des_charges_google_slides.md, FUTURE_*_SPEC.md,
    │                              # 01-v2-engine, 03-v3-roundtrip, 04-roadmap (post-V1 direction)
    ├── adr/                       # architecture decision records
    ├── compliance/                # licensing, IT risk analysis, non-technical guide
    ├── manual/                    # user manual (French)
    └── history/                   # closed work: TODO archive, incident reports
```

`packages/core` has zero knowledge of Pandoc, VS Code, or Office.js — it's a pure function from
Mermaid text to an XML string, importable from Node and bundleable for the browser (needed for the
future Office.js add-in, spec §5.4.c). Keep it that way; it's what makes the "one core, several
integration points" architecture in the spec actually hold.

How this architecture evolves after V1 is set by `docs/adr/0012-evolution-by-extraction.md`
(status: *accepted* 2026-10-07, binding): extract existing capabilities behind public contracts
(`renderDiagram()` in `core`, `convert()` **outside** `core` since it runs Pandoc — as a library entry point of `packages/cli`,
decided 2026-10-07, before the first npm publication), abstract only once
two real implementations prove the abstraction, never rewrite a working translator for cleanliness
alone, keep every adapter (CLI, MCP, VS Code) thin. Read `docs/specs/01-v2-engine-spec.md` appendix A
before starting any of that work.

---

## Development environment — GitHub Codespaces

This repo is developed inside GitHub Codespaces. That has two consequences.

**Functional: environment provisioning.** None of this project's runtime dependencies — Pandoc, a
Lua interpreter, and LibreOffice (needed headless for the visual-regression tests in spec §9) —
ship in a default Codespaces image. Scaffold `.devcontainer/devcontainer.json` (with a
`postCreateCommand` or a Dockerfile layer) to install them explicitly, version-pinned, so every
contributor — and the agent itself — gets a working, reproducible environment on first launch
instead of manually installing them each session. Keep these versions in sync with the versions
pinned in `.github/workflows/ci.yml` — drift between "works in my Codespace" and "fails in CI"
wastes everyone's time.

The `.NET` SDK (for `scripts/oxml-validator/`, see "Diagnosing 'Word won't open the file'" below)
is part of this list since PR #7 (2026-09-06): pinned in `.devcontainer/setup.sh` and in `ci.yml`
(`actions/setup-dotnet`), same version in both. `test:oxml-validate` still degrades gracefully
when it is missing from `PATH`.

**Security: `.devcontainer/` and `.vscode/` are executable, not just configuration.** Codespaces
automatically runs whatever a repository's `devcontainer.json` (`postCreateCommand`, lifecycle
hooks) and `.vscode/` config specify — including when a codespace is opened on a pull request
branch. Security research published in February 2026 (Orca Security) demonstrated exactly this
being used to exfiltrate a maintainer's GitHub token the moment they open a malicious external PR
in a Codespace to review it, and Microsoft confirmed this is by design rather than a bug to be
patched — meaning the mitigation has to be procedural, not something that gets fixed upstream. This
matters specifically for this project, which wants external contributions (CC0, spec §12).
Concretely:
- Treat any PR touching `.devcontainer/` or `.vscode/` as requiring manual diff review on
  github.com **before** ever opening that branch in a Codespace — never open an unreviewed external
  PR branch directly in a Codespace.
- The agent must never modify these paths as an incidental part of an unrelated task — any change
  here gets flagged for explicit human review (see "Escalate to a human" below), never bundled
  silently into a bigger diff.
- Repo/org settings (human-configured, not agent-executable): keep Codespaces port forwarding
  private by default, and consider requiring maintainer approval before prebuilds run on forks.

---

## Build, test, lint — expected commands

All of these exist; `TESTING.md` says which ones CI runs and when:

| Command | Purpose |
|---|---|
| `npm install` | install workspace dependencies |
| `npm run build --workspaces` | build all packages |
| `npm run typecheck` | `tsc --noEmit`, strict mode, must be clean |
| `npm run lint` | ESLint, including `eslint-plugin-security` (see Security section) |
| `npm run test --workspaces` | unit + golden-file tests (spec §9) |
| `npm run test:fuzz -w packages/core` | property-based tests on the parser/translator boundary |
| `npm run test:roundtrip` | Markdown → `.docx` → Markdown on `test-corpus/roundtrip/`, the documents and every official Mermaid example, compared with the scope recorded in `expected.json` (Pandoc at the version CI pins) |
| `npm run test:visual` | LibreOffice-headless render + pixel-diff regression (spec §9) |
| `npm run test:oxml-validate` | Open XML **schema** validation against generated `.docx` files (`.NET` SDK required) — see "Diagnosing 'Word won't open the file'" below |
| `npm run test:drawio` | every flowchart, class, state, ER and sequence diagram of the visual corpus and of `test-corpus/drawio/` opened in real draw.io (app.diagrams.net, in a headless Edge or Chrome the script starts): every cell kept, every shape known, every connector attached and following a moved shape, containers carrying their contents, no live HTML; screenshots for review (manual) |
| `npm run test:odf-validate` | ODF **schema** validation against generated `.odt` files (Java required; ODF Toolkit `odfvalidator`, pinned by SHA-256) |
| `npm run test:word-connectors` | flowchart connectors kept attached and redrawn by real Word after moves, save and reopen (Windows with desktop Word; manual) |
| `npm run test:word-pagination` | a ~30-page document paginated by real Word: headings kept with their text, table header repeated, drawings within the page, landscape table section (Windows with desktop Word; manual) |
| `npm run test:word-overflow` | every flowchart shape with a short, a long and a Chinese label, each checked by real Word for text that does not fit (Windows with desktop Word; manual) |
| `npm run test:roundtrip:word` | the round-trip corpus with each `.docx` opened, touched and saved by real Word before it is read back, over two cycles (Windows with desktop Word; about six minutes; manual) |
| `npm run test:site-a11y` | the built site (`build:site` first) in a headless Edge or Chrome the script starts: keyboard round trip and focus kept, no sideways scroll at 200 % and 320 px on every page, the accessibility tree a screen reader is given, Windows high contrast emulated; screenshots for review (manual; NVDA itself stays a pass by hand, `TESTING.md` §9) |
| `npm run test:site-offline` | the promise of the home and enterprise pages: the built site loaded in a headless browser, its server stopped, then a `.docx`, a `.pptx` and an `.odt` made; no request carries the text (manual; run it when what the pages load changes) |
| `npm run judge:ui` | asks three vision models, through OpenRouter, whether the built site is understood: what they expect of each click, then what really happened. An opinion to check, no pass or fail (manual; needs `OPENROUTER_API_KEY`, costs about $0.05; sends only screenshots of the public site). `-- --pane`: the Word add-in's pane, in a stand-in for Word |

See `TESTING.md` for the full picture: why testing is split into ten chapters, what each one
actually catches that the others can't, and where each one lives on disk — this table is just
the commands.

A PR that doesn't pass all of the above (except `test:visual`/`test:oxml-validate`, which need a
real environment and may run only in CI) should not be described as done.

---

## Quality bar: do it properly, not just quickly

The maintainer's standing instruction (2026-11-20): every change is done as cleanly as possible.
Concretely:

- **Fix the cause, not the symptom.** No workaround, special case or magic number that hides a
  problem without explaining it. If the clean fix is out of reach for now, say so and record it in
  `TODO.md`, rather than shipping a hack silently.
- **Understand a failure before accepting it.** A red test, a moved visual baseline or a validator
  error is explained (which commit, which intent) before a test is adjusted or a baseline refreshed.
  The 2026-11-20 baseline refresh is the model: 34 images, each traced to its commit and reviewed.
- **Verify where the user sees it.** A rendering change is checked in real Word (and LibreOffice
  for `.odt`), not only in unit tests: LibreOffice and Word disagree more often than expected.
- **Leave the place consistent.** Comments, `TODO.md`, `docs/coverage.md`, the manual and the
  tests follow the code in the same change; no dead code, no stale comment, no orphaned TODO.
- **Clean does not mean rewrite.** This bar applies to what a change touches. Rewriting working
  code for cleanliness alone is still ruled out (ADR 0012); scope stays as in rule 1.

---

## Coding conventions

- TypeScript, `strict: true`. No `any` without an inline comment justifying it.
- One module = one responsibility, mirroring the §5 boundaries: parser, layout, translator stay
  independently testable and importable — never let translator logic leak into the parser or vice
  versa, even under deadline pressure.
- **File naming:** kebab-case (`ooxml-translator.ts`, `mermaid-parser.ts`), one primary exported
  concept per file, filename matches that concept.
- **Exports:** named exports only, no `export default`. Default exports are harder for an agent (or
  a human) to rename/refactor safely across a codebase because the imported name is arbitrary at
  each call site.
- **Branch naming:** `feat/<short-desc>`, `fix/<short-desc>`, `security/<short-desc>`,
  `docs/<short-desc>` — mirrors the Conventional Commits types below.
- **Errors:** typed error classes per package (e.g. `ParseError`, `TranslationError`), never a bare
  `throw new Error("...")` or a raw string. This lets the CLI map failures to specific exit codes
  and useful messages instead of a generic stack trace. Every `catch` block either re-throws,
  handles the error meaningfully, or has a comment explaining why swallowing it is safe — never a
  silent empty catch.
- **Public API of `packages/core`:** every exported function and type gets a TSDoc comment. This is
  the one part of the codebase other packages and future contributors depend on without reading the
  implementation, so it needs to be self-explanatory from its signature and docs alone.
- Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`, `security:`). The `security:` prefix
  matters here specifically — it makes security-relevant history greppable later.
- Every function in `packages/core` that touches user-supplied text gets a test asserting it
  handles the injection cases in the Security section below, not just the happy path.

---

## Governance

Nicolas Bar Bridelance is the sole maintainer and has final say on architecture and scope
decisions for now. This is intentionally lightweight for a single-maintainer, early-stage project —
no RFC process, no maintainer team. Revisit this (co-maintainers, a lightweight RFC process for
breaking changes) if and when the contributor base actually grows; setting up governance machinery
before there's anyone to govern is wasted effort.

---

## Releases & versioning

- What `1.0.0` guarantees, and what must be true before it ships: ADR 0023 (`mdocx`, 2026-12-29).
- The interfaces it freezes, and which change takes which version number: `docs/interfaces.md`. `scripts/interfaces.test.mjs`
  (in CI) fails when the code and that file disagree: change both together.
- SemVer once `1.0.0` ships. Before that, breaking changes don't require a major bump — that's
  standard SemVer practice for pre-1.0 software, and this project will break its public API more
  than once before the architecture settles (see the naming/scope history already visible in
  `docs/specs/cahier_des_charges.md` §14 as a preview of how much this project's own decisions have moved).
- Conventional Commits (already required above) exist specifically so a changelog can eventually be
  generated automatically (e.g. via `changesets` or `release-please`) instead of hand-written. Pick
  a tool before the first tagged release, not before — no need to wire this up while there's
  nothing to release yet.
- Any change to `packages/core`'s exported API surface is a versioning decision, not just a code
  change — see "Escalate to a human" below.

---

## Tracking roadmap progress

`docs/specs/cahier_des_charges.md` §11 defines phases (Phase 0 spike, Phase 1 MVP, etc.) but doesn't say how
that turns into day-to-day work. Use a GitHub Project (board) with one column per phase, and link
every issue to the phase it belongs to. This makes "what's actually left in Phase 1" answerable by
looking at the board instead of re-reading the whole spec each time — useful for the maintainer, and
essential for an external contributor deciding what to pick up.

---

## Security requirements

This project accepts untrusted text and emits XML that Microsoft Word will parse and render — that
combination is exactly the shape of a document-format vulnerability class, so security isn't a
checklist tacked on at the end, it's load-bearing for the architecture itself.

| Risk | Where it applies | Required mitigation |
|---|---|---|
| XML injection via node/edge labels | Translator (§5.3) | Strict XML-escaping (`& < > " '`) of all user text before insertion into any `<a:t>` run or attribute |
| XXE (XML External Entity) | Any XML parsing anywhere in the pipeline, including tests | DTD processing and external entity resolution disabled on every parser used |
| External OOXML relationships (Follina-class, CVE-2022-30190) | Translator | Never emit `TargetMode="External"` or any remote reference — output must be fully self-contained |
| HTML or links in a `.drawio` label, style values from the source (ADR 0020) | `.drawio` translators (`packages/core/src/translator/drawio-translator.ts`, `packages/core/src/diagrams/class-diagram/drawio-translator.ts`, `packages/core/src/diagrams/state-diagram/drawio-translator.ts`, `packages/core/src/diagrams/er-diagram/drawio-translator.ts`, `packages/core/src/diagrams/sequence/drawio-translator.ts`), which write every cell through `packages/core/src/translator/drawio-cells.ts` | Labels, titles and page names escaped twice (draw.io renders `html=1` labels as HTML: only the `<b>`, `<i>`, `<br>` this project writes reach it); styles written from closed tables, colours only through `validateHexColor`; cell and page ids generated, never taken from the source; no link, image, custom property, placeholder, stencil or plugin; every number finite. Fuzz-tested (`parser-fuzz.test.ts`) and checked in real draw.io (`test:drawio`) |
| ODF macros, scripts, external references | ODF translator (ADR 0013, spec 05 §7) | Never emit `office:scripts`, event listeners, `xlink:href` to a URL, `text:a`/`draw:a` links, DDE sources or linked objects; `test:odf-validate` must report zero errors |
| Command injection | CLI and MCP server → Pandoc bridge (§5.4.a) | `execFile`/`spawn` with argument arrays only, never shell string interpolation |
| Path traversal | CLI I/O paths, VS Code extension, MCP server (writes only `.docx`, and since ADR 0019 `.pptx`, ADR 0022 `.pdf` and ADR 0020 `.drawio`, inside its root, never overwrites) | Resolve and validate paths against the expected root before any file operation |
| Untrusted Markdown making Pandoc read files, URLs or network shares (local file copied into the output, URL fetch, NTLM hash leak via `\\server\share`) | Pandoc, when it embeds images | Pandoc's sandbox (`convert()`'s `sandbox`): `--sandbox` / `MD2NATIVEDOCX_SANDBOX=1` in the CLI, `md2nativedocx.sandbox.enabled` in the extension (on at any scope wins, so a repository's settings cannot turn it off); **always on** in the MCP server, set after the request's options so no request can turn it off, and in the extension's live Word preview (`previewPandoc.ts`, `--sandbox` and `MD2NATIVEDOCX_SANDBOX=1` on every run, whatever the setting) |
| Pictures of the disk in a PDF (ADR 0022 §D, agreed 2026-12-19): private file copied out, network share contacted, pixel bomb | `packages/cli/src/pdfPictures.mjs` (CLI, `convert()`, VS Code through the CLI) | Read only without the sandbox, so never in the MCP server. Never a web address, never a network share (symbolic links read before being followed; only the share the document is on is allowed); ordinary files only; PNG, JPEG, GIF, WebP and BMP recognised from their bytes, never SVG; refused above 20 MB each, 100 MB together, 120 million pixels (read from the header); written as `data:` in a page whose policy still allows no script and no request, width and height the only attributes kept; each refusal is a warning, each picture from outside the document's folder a note. Changing a value is an escalation |
| Markdown naming a bibliography or citation style (file or URL) that citeproc reads or downloads even under Pandoc's `--sandbox` (Pandoc 3.1.3; decision 2026-12-08) | `packages/pandoc-filter/citations.lua` (citeproc run from the filter) | Citeproc runs only with a bibliography or `references:`; under the sandbox (and always in `pandoc.wasm`) the filter drops `bibliography`, `csl`, `citation-style` and `citation-abbreviations` from the document's metadata, with a warning, and keeps only the caller's (`convert()`'s `bibliography`/`csl`, CLI `--bibliography`/`--csl`, passed by environment, never by metadata the document could override); `references:` written in the document stay. The MCP server takes no bibliography path. Tested in the filter, in `convert()` and in the MCP server |
| Pictures and placeholders of a `.pptx` deck (ADR 0019): private file copied out, address fetched, share contacted, a picture named like a placeholder | `packages/cli/src/deck/markdownDeck.mjs` (CLI, `convert()`, VS Code and the MCP server through the CLI), `packages/cli/src/deck/buildDeck.mjs` (shared with the site and Obsidian, whose `engine.mjs` hands over only the pictures the person gave or the vault's), `packages/pptx/src/deck-diagrams.ts` | Pictures read by the project with the PDF's rules (row above), none under the sandbox; every other picture, wherever it is, is replaced by its description, then Pandoc writes the slides always under `--sandbox`, the pictures handed over by `deck-media.lua`, which can open only the folder written for it. Placeholder names are random for each conversion and matched whole, so no name in the Markdown can be one. `background-image` attributes and metadata, which Pandoc would open, are dropped |
| Untrusted Markdown in the page a browser prints to PDF (script, request, local file, link to one) | `.pdf` output of the CLI and the MCP server (`packages/cli/src/pdf.mjs`, `browserPrint.mjs`, `devTools.mjs`; ADR 0022 §B, 2026-12-19) | Raw HTML and images removed by the preview engine; page under `default-src 'none'` (inline styles only); link targets kept only for `http`, `https`, `mailto`, `tel` and `#`; browser already installed, never downloaded, started by `spawn` with an argument array, in an empty temporary profile and without name resolution; its DevTools port listens on this machine only, for the time of the print; stopped when done or at the deadline; the page is deleted at once |
| PlantUML preprocessor reaching files or URLs | PlantUML parsers (`packages/core/src/diagrams/plantuml/`) | Parsed by this project's own code, PlantUML itself never run; `!include` never followed (warning), `[[url]]` links reduced to their label, never emitted as a link |
| Resource exhaustion by a request | MCP server | Each call in a child process killed with everything it started at a deadline; size caps on diagrams and Markdown, refused before any work |
| Tampered or substituted downloaded binary | VS Code extension (Pandoc, .NET runtime) | Official publisher only, pinned SHA-256 (Pandoc) or SHA-512 (.NET) checked before extraction or execution; a mirror URL may replace the source, never the hash check |
| Tampered npm release | npm packages | Published only by `publish.yml` with npm trusted publishing (OIDC, no stored token) and provenance |
| Third-party code shipped without its license notice, or under a license the project does not accept | Bundles of the extension and the browser converter | Notices generated at build from what was bundled (`scripts/third-party-licenses.mjs`); a license outside its allowlist, or no notice, fails the build |
| Hostile or oversized Word content read back (Word → Markdown) | Word add-in (`packages/web/src/word-markdown.mjs`, ADR 0014 §A) | Flat OPC measured before parsing (person asked above 50 MB, one conversion at a time; refused above 200 MB, no override); `<!DOCTYPE`/`<!ENTITY` refused; part names checked; archive for Pandoc built here with stored entries (nothing to inflate); links outside `http`/`https`/`mailto`/`tel` lose their target and raw HTML is never written (the Markdown is shown elsewhere; one exception, a `<br>` of this project's own between the lines of a table cell, ADR 0014, maintainer 2026-12-28); each refusal and each dropped link, image or drawing reported, never silent |
| Hostile HTML on the clipboard, claiming to come from Word, Excel or PowerPoint (*Paste from Office as Markdown*), or from any page with headings, a table or a diagram's code, such as an AI assistant's answer | The site, VS Code and, for a page's HTML only, the Word pane (`packages/cli/src/word/word-html.mjs`, `word-clipboard.mjs`, ADR 0014 §D) | Refused above 50 MB, no override (the plain text is pasted); written again from an allowlist of elements, with attributes the project writes itself, before Pandoc sees it; nesting capped and no expression whose cost grows with the square of the length; no file, share or URL it names is ever opened; links and raw HTML as in §A; what is dropped is reported |
| Pictures of a Word document written to disk (Word → Markdown) | CLI and, through it, VS Code (`packages/cli/src/word/word-pictures.mjs`, `packages/cli/src/pictureFolder.mjs`, ADR 0014 §C); the site, in a `.zip` the person saves (`packages/web/src/main.mjs`) | Only PNG, JPEG, GIF, WebP and BMP, recognised from their bytes (never SVG, EMF or WMF); files named by this project, never by the document; a file already there is never replaced; a picture linked from outside the document is never fetched; each picture not taken is reported |
| Zip bomb / decompression ratio | A `.docx` opened from disk: the CLI's `md2nativedocx doc.docx -o doc.md` and `docxToMarkdown()` (`packages/cli/src/word/docx-file.mjs`), and VS Code through the CLI; a `.docx` opened or dropped on the site (same reader, inflated by `DecompressionStream` in the worker). Not the add-in path above, which inflates nothing | ADR 0014 §B: decompressed bytes counted while inflating (declared sizes not trusted), person asked above 50 MB total (`--allow-large-input` in the CLI, *Open it anyway* on the site, for that file only), refused above 200 MB, 10 000 entries, no ZIP64/encryption/multi-disk |
| Hostile `.drawio` file (XXE, including inside a compressed page; decompression bomb; HTML labels; URLs and links; hidden content) | `.drawio` reader (`packages/core/src/drawio-reader/`, ADR 0017, agreed 2026-12-14 before any code; built 2026-12-26; reached through `renderDrawioFile()` of `core` and, since 2026-12-27, the CLI's `x.drawio -o x.docx`/`.odt`, `packages/cli/src/drawioSource.mjs`, VS Code through it, and the site, which inflates with `DecompressionStream` in its worker) | Refused, with no override: file above 20 MB, above 50 MB decompressed (counted while inflating, all pages together), not strict UTF-8, `<!DOCTYPE`/`<!ENTITY` in the file **or in any page once decompressed**, more than one level of compression, above 100 pages, 2,000 elements a page or 32 levels of XML, duplicate ids, parent loops. Labels reduced to text and a closed list of formatting (bold, italic, underline, line break, text colour), never given to a DOM; images, remote fonts, links and actions never opened nor emitted; `stencil(…)` never inflated; hidden elements and metadata not carried over; colours through `hexColor()`, numbers finite and bounded; everything dropped is reported. Opened only by the person's explicit choice: never because a Markdown names it, never from a path given to the MCP server. Not shipped without a test per rule and fuzz tests |
| Supply chain | Whole repo | `npm audit` + Dependabot/Renovate in CI; every new dependency justified in the PR (rule 6 above) |
| Secret leakage | Whole repo, public from commit #1 | `gitleaks` on staged changes in a pre-commit hook (`scripts/git-hooks/pre-commit`, installed by `npm run hooks:install` as a copy, never through `core.hooksPath`) and on every push and PR in CI |
| Untested untrusted input | Mermaid parser — the most exposed boundary, since input may be AI-generated on someone else's behalf | Property-based / fuzz testing (e.g. `fast-check`) specifically on this boundary, not just example-based unit tests |
| Third-party binary served to visitors (`pandoc.wasm`) | Browser converter (`packages/web`, GitHub Pages) | Official release asset only, pinned by SHA-256 at build time (`pandoc-release.mjs`) and checked again by the page before it runs; Content-Security-Policy `connect-src 'self'`, no third-party script; `pandoc.wasm` sees only an in-memory file system the page fills itself (`wasi.mjs`), no environment, no network |
| Microsoft script loaded by the Word add-in (`office.js`) | Word add-in pages (`packages/word-addin`, served under `/word/` of the same GitHub Pages site; decision D8, 2026-12-04) | Office.js from `https://appsforoffice.microsoft.com` only, as Microsoft requires; allowed by the `<meta>` Content-Security-Policy of the `/word/` pages alone (`script-src 'self' https://appsforoffice.microsoft.com`, `connect-src 'self'`), never on the converter's pages; same pinned `pandoc.wasm`; the document never leaves the machine |
| Obsidian plugin reading outside the vault (a plugin has the whole disk; `![[…]]` embeds and images name paths), downloading the engine, writing files (decision 2026-12-08) | Obsidian plugin (`packages/obsidian`) | **Reads** only through Obsidian's vault API, never `fs`; a path that leaves the vault is dropped with a warning; `pandoc.wasm` sees only the in-memory file system the plugin fills itself, as on the site. **Downloads** the engine once (Obsidian installs only `main.js`, `manifest.json`, `styles.css`), from the project's own site, checked against the same pinned SHA-256 before anything runs; that is its only network access, declared in its README as Obsidian requires. **Writes** only `.docx`/`.pptx`/`.odt`, in the vault or where the save dialog says, never overwriting without asking. **Licences:** notices generated by `third-party-licenses.mjs`; the GPL binary is not in the plugin, it comes from the site, which already complies |
| Malicious `.devcontainer/`/`.vscode/` config from an external PR | Codespaces dev environment (see dedicated section above) | Never open an unreviewed external PR branch in a Codespace; review these paths' diffs on github.com first |

---

## CI/CD (GitHub Actions)

Every PR must run, at minimum:
1. `typecheck` + `lint`
2. `test` (unit + golden)
3. `npm audit` (fail on high/critical)
4. Secret scan
5. CodeQL (GitHub's native SAST — free for public repos, and this repo is public from day one)

`test:visual` can run on a schedule or on release branches if it's too slow for every PR — flag
this trade-off explicitly in the workflow file rather than silently skipping it.

Branch protection (require CI green + at least one review before merging to `main` once external
contributors exist) is a GitHub repo setting, not something the agent can configure from inside the
codebase — note it here as a reminder for the maintainer, not as a task to execute.

---

## Diagnosing "Word won't open the file"

**Run `npm run test:oxml-validate` (or `dotnet run --project scripts/oxml-validator -- <file>.docx`
directly) before comparing any XML by hand.** A `.docx` can be a valid ZIP, well-formed XML, every
id unique, and render correctly under LibreOffice, and still be rejected outright by real Word —
LibreOffice performs no schema validation at all, and "well-formed" is a much weaker guarantee than
"schema-valid". `scripts/oxml-validator/` wraps Microsoft's own Open XML SDK
(`DocumentFormat.OpenXml.Validation.OpenXmlValidator`), which validates against the **exact schema
real Word enforces** and reports the XPath + description of every violation.

This rule exists because of a real, expensive lesson: the SmartArt "cycle" corruption incident
(`docs/adr/0006-dsp-drawing-fallback-spike.md`) went through **7 rounds** of hand-authored
structural hypotheses — each plausible, each individually tested in a real Word install by the
maintainer, each wrong — before the actual cause (an invalid `modelId` scheme, `ST_ModelId` per
ECMA-376 §21.4 only accepts an unsigned integer or a GUID, never an arbitrary string) was found in
a single pass by running this validator. Read that ADR's round-by-round history once if you want
a concrete sense of how expensive guessing is compared to validating.

`scripts/oxml-validator/` requires the `.NET` SDK; skips gracefully (not a failure) when
unavailable, same convention as `test:visual` without LibreOffice. Errors under `/word/diagrams/*`
are this project's own SmartArt/diagram output and must be zero; errors elsewhere are known
pre-existing noise from Pandoc's own `.docx` writer (its syntax-highlighting styles, numbering
`nsid`, settings order, table properties; investigated 2026-09-06, see `docs/history/TODO_ARCHIVE.md`),
not something a diagram-focused fix needs to also resolve. Since 2026-10-08 the bundled
`packages/cli/assets/reference.docx` is written by this project (`packages/cli/reference-docx-src/`,
`scripts/build-reference-docx.mjs`) and contributes no error of its own.

---

## Licensing

- **License: CC0 1.0 Universal.** `LICENSE` at repo root must contain the verbatim legal text from
  <https://creativecommons.org/publicdomain/zero/1.0/legalcode> — copied exactly, never paraphrased
  or summarized. Use SPDX identifier `CC0-1.0` in `package.json`'s `license` field.
- **`DocumentFormat.OpenXml` (Microsoft's Open XML SDK, used by `scripts/oxml-validator/`) is
  MIT-licensed** (verified from the NuGet package's own `.nuspec`). It runs in CI
  (`scripts/oxml-validator/`) and, since ADR 0007 part D, inside the VS Code extension: the `.vsix`
  ships the published validator (`dist/vendor/oxml-validator/`: our DLL, the Open XML SDK DLLs and
  `System.IO.Packaging`, all MIT) and runs it as a separate `dotnet` subprocess, downloading
  Microsoft's .NET runtime (MIT) the way `pandocProvisioner.ts` downloads Pandoc when none is on
  `PATH` (`dotnetProvisioner.ts`, SHA-512 pinned).
- **Notices of bundled third-party code.** The extension's esbuild bundles, its validator DLLs and the
  browser converter's scripts carry MIT code whose license asks for its notice in every copy. Each
  build writes those notices next to what it ships (`dist/licenses/` in the extension,
  `THIRD_PARTY_NOTICES.txt` on the site), read from what was actually bundled by
  `scripts/third-party-licenses.mjs`, which also fails the build on a license outside its allowlist
  (MIT, ISC, BSD, Apache-2.0). Never maintain that list by hand.
- **Pandoc is GPL-2.0-or-later** (verified directly from `jgm/pandoc`'s `COPYRIGHT`/`COPYING.md` —
  earlier text in this file said GPL-3.0, which was incorrect) and is invoked as an external
  subprocess, not linked into this codebase. Arm's-length process invocation is generally
  understood not to impose GPL obligations on the calling program, unlike static/dynamic linking —
  this is not legal advice.
  - **Decision (Nicolas Bridelance, 2026-09-02):** the VS Code extension (`packages/vscode-extension`)
    auto-downloads Pandoc's official, unmodified release binary on first export when it isn't
    already on `PATH` (see `src/pandocProvisioner.ts`), verifies it by pinned SHA-256, and caches
    it outside the `.vsix` (`globalStorageUri`) — Pandoc is never bundled inside the `.vsix` itself
    and is always run as a separate subprocess, same arm's-length model as before. This resolves
    the "worth re-checking if distribution ever changes" flag that used to be here: bundling the
    binary directly inside the `.vsix` was considered and rejected (would require 5-6 ~140MB
    platform-specific packages and a build pipeline that doesn't exist yet, at odds with this
    project being "small and auditable" — see rule 6 above); GPL notices for the downloaded binary
    live in `packages/vscode-extension/THIRD_PARTY_NOTICES.md`.
  - **Decision (Nicolas Bridelance, 2026-11-20):** the browser converter (`packages/web`) **hosts**
    Pandoc's official, unmodified `pandoc.wasm` on GitHub Pages, so here the project distributes the
    binary itself. It is served with `COPYING.md`, `COPYRIGHT` and the source archive of the same
    release (GPL-2.0 §3, source offered from the same place), pinned by SHA-256 in
    `packages/web/src/pandoc-release.mjs`. The ZIP reader/writer and the WASI host of the page are
    this project's own code (CC0), not dependencies. Detail and the points left for a legal review:
    `docs/compliance/legal.md` → *The Pandoc case*.
- **DCO: adopted (maintainer decision, 2026-10-07).** Every commit in an external PR carries a
  `Signed-off-by:` trailer (`git commit -s`), certifying the
  [Developer Certificate of Origin](https://developercertificate.org/). No CLA. The license stays
  CC0 for now; reconsidering it (e.g. Apache-2.0 for its patent grant, which CC0 explicitly
  withholds in its §4a) is deferred until a real integrator asks, and then involves the employer
  and a lawyer (spec §13). The agent does not reopen this on its own.

---

## Contribution workflow

- One task = one PR, mirroring the module boundaries in spec §5.
- PR description states: what changed, why, which row of the Security table it touches (if any),
  and whether new dependencies were added and why.
- Never merge your own PR without CI green.

---

## Escalate to a human instead of deciding alone

- Any change to `packages/core`'s public API (the translator's output contract).
- Any new dependency.
- Any exception to the "no external OOXML relationships" rule — there shouldn't be one, but if a
  real use case seems to need it, that's a maintainer decision, not an agent decision.
- Any relaxation of a security lint rule or a row in the Security table above.
- Any change to `.devcontainer/` or `.vscode/` configuration files (see Codespaces section above).
- Licensing questions.
