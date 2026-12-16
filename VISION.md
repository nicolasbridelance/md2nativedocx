# Vision

> **One document. Two languages. No compromises.**

Make humans and AI collaborate seamlessly, each in their preferred language.

md2nativedocx aims to remove the barrier between documents made for people and representations made for machines.
People should be free to work visually in Microsoft Word. AI agents and developers should be free to work with
structured Markdown. Both should be able to edit, exchange and evolve the same document without losing information,
editability or meaning.

By providing native Office objects, high-fidelity conversion in both directions, intelligent round-trip
reconciliation and open integration interfaces, md2nativedocx seeks to become the reference interoperability layer
between human and AI document workflows.

**CC0. No lock-in. No preferred editor. No second-class representation.**

---

## What this file is, and is not

This is the compass: it says where the project is heading, so that a new feature request can be weighed against it.
It is not a specification and not a schedule.

- *What and why* (scope, phases): [`docs/specs/cahier_des_charges.md`](docs/specs/cahier_des_charges.md).
- *How to work in the repo* (conventions, non-negotiable security rules): [`AGENTS.md`](AGENTS.md).
- *What is open now*: [`TODO.md`](TODO.md). *What shipped*: [`HANDOVER.md`](HANDOVER.md).

If this file and the spec disagree, the spec wins until the maintainer decides otherwise. Every step below that
changes an architecture or a public contract still goes through an ADR first.

## Three guiding principles

1. **Never sacrifice information.** An imperfect conversion is acceptable when what could not be converted is kept
   and recoverable. A silent loss is not. Every refusal, dropped element and unmerged edit is reported to the person
   (already the rule in ADR 0014 and ADR 0015).
2. **Never make an editor mandatory.** Word, VS Code, the browser, the CLI and an AI agent can each change the
   document on their own. Add-ins improve the experience; they never condition interoperability.
3. **Never lock the user in.** Open formats, a documented API, CC0, no required proprietary service, no analytics.

## The path

The steps overlap: the library boundary, the API and the tests are designed in from the start, not added at the end.

| # | Step | Aim | Where we stand (2026-12) |
|---|---|---|---|
| 1 | **Engine** | The most faithful converter: native, editable Office objects, round-trip that survives several cycles without drifting | Shipped: Markdown to `.docx`, `.odt` and `.pptx`; Mermaid and PlantUML as real shapes, SmartArt and charts; schema-validated output |
| 2 | **Intelligent round trip** | Edit in Word, get Markdown back with no silent loss | In progress: Word to Markdown (ADR 0014); three-way merge of Word edits into the original Markdown, flowcharts included (ADR 0015) |
| 3 | **One system, several editors** | Word and VS Code as two interfaces to the same document model | Started: Word add-in and diagram text editor in the Word pane (ADR 0016), VS Code extension, live preview |
| 4 | **Reusable infrastructure** | A library and API other tools depend on rather than rewrite | Started: `renderDiagram()`, `convert()`, CLI, MCP server, agent skill (ADR 0012) |
| 5 | **De facto standard by adoption** | The obvious choice, with nothing to buy and nothing to fear legally | Ongoing: CC0, public conformance corpus, open integrations |
| 6 | **Ecosystem support** | Sponsorship, credits, outside contributors, so the project outlives its maintainer's evenings | Later, once the project is visible enough; licence fit to be checked per programme |

## Direction for the round trip

These are design leanings for steps 2 and 3, to be tested and turned into ADRs one by one. None is decided yet.

- **Semantic first, geometry second.** For declarative diagrams (flowchart, sequence, Gantt, class, state, ER) the
  source text is the model and the Word shapes are its rendering. Editing should go through the diagram's concepts
  (nodes, relations, messages, tasks), not through shape coordinates. This is the direction ADR 0016 started.
- **Permissive on import, rigorous on export.** An edit made in Word without any add-in is never an error. It is
  recovered when interpretable (renamed node, added or removed connector), preserved when not, never silently
  destroyed. Four levels: recognised, interpretable, ambiguous (ask), not representable (kept as native, reported).
- **Three-way reconciliation as a core component**, independent of the add-in and of the renderer: the original
  model, the current Word objects and the current Markdown, with explicit conflicts. ADR 0015 is its first form.
- **Stable identifiers** for diagrams, nodes and relations, carried by the document itself (the custom XML parts of
  ADR 0016 are the first step), with heuristic matching only as a fallback when they are lost.
- **Fidelity levels, said honestly.** Semantic (nodes, relations, properties kept), structural (identifiers, groups,
  native objects kept), geometric (positions and manual adjustments kept). Geometry is the hard one, and
  free-form architecture drawings may need it where declarative diagrams do not.
- **Bijection guaranteed on a declared scope; acceptance and tolerance for everything else** (maintainer,
  2026-12-16). Inside the scope, Markdown → Word → Markdown gives back the same document, and that is proven by a
  public conformance test, not asserted. Outside it, anything is accepted and nothing is silently lost: kept,
  recovered when interpretable, reported when not (principle 1). "Nothing lost" is said publicly only for what the
  test covers, and the scope grows as the test does.
- **One intermediate model for Word and VS Code.** Two interfaces, the same structured representation.

### A limit to name: where a diagram's text is kept

"No preferred editor" is not yet true for diagrams. Since ADR 0016 the source text of a diagram travels inside the
`.docx` (a custom XML part), but only the Word add-in writes it, through Office.js. A `.docx` from the CLI, VS Code, the
browser converter, the Obsidian plugin or "Open a .md file" keeps the native drawing but not its source; merging and
reading back then fall back on the text of the shapes, with a warning. Every producer writing it was accepted on
2026-12-15 ([ADR 0018](docs/adr/0018-diagram-source-in-every-docx.md), rule 7 of `AGENTS.md` extended); until it is
built, the limit stands.

## Guardrails that do not move

Ambition is not a licence to widen scope. These stay as written elsewhere:

- Pandoc keeps writing the package and parsing generic Markdown; we do not reimplement what it does (AGENTS.md rules
  1 and 7). Extending post-processing, or writing geometry or identifiers into a package from outside Office.js, is
  an escalation to the maintainer.
- Extract before abstracting, and never rewrite a working translator for cleanliness alone (ADR 0012).
- Every string that enters generated XML is escaped; no external relationship is ever emitted; every parser has DTD
  processing off (AGENTS.md rules 2, 3 and 5). More reconciliation means more untrusted input, not less rigour.
- No LLM in the merge path of the first versions: what is merged is deterministic and reproducible (ADR 0015).

## Using this file

When a request arrives, ask: does it keep information, keep every editor optional, keep the user free? Does it bring
Word and Markdown closer to one document? If the answer to all four is no, it is probably someone else's project.
