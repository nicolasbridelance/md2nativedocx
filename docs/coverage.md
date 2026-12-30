# What each Mermaid diagram becomes in Word

Status as of 2026-12-08 (release 0.17.0). Every one of the 32 Mermaid diagram types that md2nativedocx recognises exports as
something you can edit in Word. A diagram becomes one of three things:

- **SmartArt.** A real SmartArt graphic. You add a step or a branch from Word's Text Pane, switch the layout
  or restyle it from the SmartArt Design tab.
- **Word chart.** A native chart with its data in an embedded workbook. Chart Design → Edit Data opens the
  numbers.
- **Shapes.** Individually selectable Word shapes (boxes, lines, text boxes). Connectors stay attached when
  you move a box.

SmartArt is used only when the diagram's structure fits a SmartArt layout faithfully. Otherwise the diagram
falls back to shapes, which can draw anything. The VS Code extension tells you per diagram, before you
export, which of the three you will get (CodeLens line, hover, status-bar tally).

## Entities in labels

As in Mermaid 12.3.0, checked against its rendering:

| Written | Read in |
|---|---|
| `#amp;`, `#9829;` (Mermaid's syntax) | every type, except `sankey` (Mermaid rejects it there) |
| `&amp;`, `&#9829;` (HTML) | flowchart, agentflow, state, class, ER, mindmap, requirement, block, kanban, architecture |

Elsewhere `&amp;` stays as written, as Mermaid shows it or because Mermaid rejects the diagram. One
exception: a sequence diagram reads it too, with a warning, because its `;` would otherwise cut the text.

## Line breaks and HTML tags in labels

Checked against Mermaid 12.3.0's rendering (2026-12-01):

| Written | Read in | Result |
|---|---|---|
| `<br>`, `<br/>` | flowchart, state, mindmap, requirement, architecture | line break |
| `\n` (backslash, `n`) | flowchart: node and link labels, subgraph titles, outside a "`` `…` ``" string | line break; elsewhere it stays as written, as Mermaid shows it |
| `<b>`, `<strong>` / `<i>`, `<em>` | flowchart, mindmap, requirement, architecture | bold / italic (a state label keeps the text, not the emphasis) |
| `<code>`, `<small>`, `<span …>`, `<sub>`, `<a …>` and other formatting tags | same, and state | the tag goes, its text stays |
| any other tag (`List<Item>`, `--profile <name>`) | everywhere | **kept as written**. Mermaid deletes an element it does not know, which is almost always text the author meant to show. |

## Directives and accessibility statements

For every type, as in Mermaid: a `%%{init: …}%%` directive, on one line or several, and the accessibility
statements (`accTitle: …`, `accDescr: …`, `accDescr { … }`) may come before or after the header and draw
nothing. Their options are not applied (the document keeps its own look). Railroad, tree view and
architecture diagrams take `accTitle` as the drawing's name.

Every drawing carries alternative text (`wp:docPr` `descr`, and `title` when there is a short name), for
screen readers and Word's accessibility checker: `accDescr` (and `accTitle`) when the diagram has them, as
Mermaid makes them its SVG's description; otherwise the diagram's title and its labels in drawing order (a
chart: its title, its series when it has several, its categories). In a `.odt`, the same text is the
diagram group's `svg:title` and `svg:desc` (LibreOffice's Title and Description). In a `.pptx`, the diagram's shapes form one group that carries
that text (PowerPoint's Alt Text); each shape stays editable inside it.

## Settings

| Switch | VS Code extension | CLI / Pandoc filter |
|---|---|---|
| SmartArt | `md2nativedocx.smartArt.enabled`, **on** by default | **on** by default; `MD2NATIVEDOCX_ENABLE_SMARTART=0` turns it off |
| Word charts | `md2nativedocx.nativeCharts.enabled`, **on** by default | **on** by default; `MD2NATIVEDOCX_NATIVE_CHARTS=0` turns them off, a list such as `pie,xychart` limits them |
| SmartArt look | `md2nativedocx.smartArt.style`, `subtle` by default | `MD2NATIVEDOCX_SMARTART_STYLE`, `subtle` by default |
| Diagram text kept in the `.docx` | `md2nativedocx.diagramSource.enabled`, **on** by default | **on** by default; `--no-diagram-source` or `MD2NATIVEDOCX_DIAGRAM_SOURCE=0` leaves it out |

With a switch off, the diagram is drawn as shapes. The PowerPoint export (`.pptx`, the whole document as slides: ADR 0019) always uses shapes:
SmartArt and charts are `.docx`-only. The diagram text is kept unseen in the `.docx` (ADR 0018), for the Word add-in's
editor, Word → Markdown and the merge; turn it off when that text says more than the drawing (a `%%` comment).

## Per type

"Confirmed" means the maintainer opened the file in desktop Word. The round numbers refer to
[`test-corpus/word-verification/CHECKLIST.md`](../test-corpus/word-verification/CHECKLIST.md).

Mermaid 13 (December 2026) made `-beta` optional: `architecture`, `radar`, `venn`… and the older `architecture-beta`,
`radar-beta`, `venn-beta`… are the same diagram, and both are read (the shorter names since CLI 0.24.1 and extension 0.31.2;
`-beta` works in every version). The table uses the names of Mermaid 13.

| Mermaid type | Becomes | When SmartArt or chart applies | Otherwise, and why |
|---|---|---|---|
| `flowchart` / `graph` | **SmartArt** process, cycle or hierarchy | A simple chain, a single closed loop, or a tree of 2 to 10 levels; no `subgraph`, no merge, no self-loop, one connected piece. Each node keeps its Mermaid shape (diamond, circle, cylinder…). A lightning bolt (`com-link`) is drawn without its label, as Mermaid draws it, with a warning when one was written. Confirmed, rounds 6-16 and 20. | Shapes. A merge (`A --> C`, `B --> C`) cannot be SmartArt (see below). A `subgraph` cannot either. A link to a subgraph (`A --> S`) stops at the subgraph's border, as in Mermaid. A collapsed subgraph (`S@{ view: collapsed }`) is one grey rounded box (title, then `• • •`), its contents hidden, links into it ending on the box; a diagram that folds into a chain can then become SmartArt. A further link between two nodes already joined (`C --> B` after `B --> C`) leaves and enters by the same side of both boxes, on its own lane, instead of lying on the first (`.docx` and `.odt`). An arrow that goes around a node is Word's own elbow connector, attached to both shapes (Word and PowerPoint); LibreOffice, opening the `.docx`, redraws such an arrow itself, straight through the node, as it already did before the elbow (the `.odt` is not affected). |
| `swimlane` | Shapes | — | Lanes are subgraphs, which SmartArt cannot express. |
| `agentflow` | **SmartArt** or shapes, drawn like a `flowchart` | Same rule as a flowchart (a straight chain of steps becomes a SmartArt process). `flow` … `end` blocks (nested) are subgraphs, so a diagram with agents is shapes; a node named inside a flow belongs to the first flow to close that names it, and `global` nodes stay at the top level, as in Mermaid. Shapes as Mermaid resolves them: `input` parallelogram, `task` rounded rectangle, `tool` subroutine, `decision` diamond, `refdoc` document (Mermaid's has a line across), `action` hexagon; a `connector`, a node without a shape and any other shape name (with a warning) are rounded rectangles. Arrows, labels (`-- yes -->`), dotted lines, cross ends; an arrow to or from a `flow` ends on its frame. `flowId@{ view: "collapsed" }` folds the flow into one box, the arrows to its nodes ending on it; `id@{ shape: … }` on its own line sets the shape. Not drawn, with a warning: the other properties (`instruction`, `protocol`, `endpoint`…), styling and links. Also exported to `.odt`. 12 of the 12 official examples read exactly as Mermaid reads them (differential test); 9 convert with no warning (the 3 others set properties that are not drawn). |
| `usecase` | Shapes (SmartArt for a plain chain), drawn like a `flowchart` | Actors (a stick figure, one editable shape with its label below; confirmed in PowerPoint 2026-11-19, in `.odt` the connectors attach to the label's box), use cases (ellipses, also created by an arrow), `systemBoundary` … `end` frames, `A --> B`, `-- text -->`, `..> : include B` / `extend` (dotted, labelled), reversed and `o` / `x` ends, `<<stereotype>>`, quoted and multi-line labels, notes (a card joined by a dotted line), `json` cards (name only), `classDef` / `class` / `style` / `:::` colours on nodes. `--|>` (generalization) and `..|>` (realization) end in a hollow triangle, a white polygon laid over the end of the line (it does not follow if a box is moved; in a `.odt` it is a plain arrow, with a warning). Not drawn: icons, `type` / `business` looks, animations. Also exported to `.odt`. 19 of the 24 official examples convert with no line lost. |
| `mindmap` | **SmartArt** hierarchy (left to right) | 2 to 10 levels. Confirmed, round 17. Every label is read as Markdown, as in Mermaid: `**bold**`, `*italic*`, `<br/>`, and a quoted label (`"…"` or `` "`…`" ``) may run over several lines. | Shapes (radial layout with branch lines) for a single node or more than 10 levels; a label wraps at 200 px (Mermaid's `maxNodeWidth`) and each shape is sized to its text area. Not drawn, with a warning: `::icon(…)` (needs the page's icon font) and `:::classes` (refer to the page's stylesheet); both are kept on their node in the AST. 15 of 15 official examples read exactly as Mermaid reads them (differential test); 12 convert with no warning, the other 3 use icons or classes. |
| `treeView` | **SmartArt** hierarchy (top down) | Every tree hangs from Mermaid's implicit `/` root (the top box), so several top-level entries make one tree; 2 to 10 levels with the root. Confirmed, round 17. Folders in bold without their trailing `/`, a description in italics after its name, a `highlight` row filled pale amber with dark text (checked in Word and LibreOffice 2026-11-21). | Shapes, as Mermaid draws the tree (more than 10 levels, or SmartArt off): one row per entry under `/`, black connector lines, folders in bold, descriptions in green italics in one column, a `highlight` row on an amber band running to the right edge. `title` above the drawing. Read with Mermaid's grammar: box-drawing trees (`├──`, `└──`, `│`), quoted names (`"…"` or `'…'`), `:::class` / `icon(…)` / `## text` after a space. Not drawn, with a warning: `icon(…)` (icon packs of the web page; Mermaid's own folder and file icons not yet) and classes other than `highlight`; `config:` options (`showIcons`, `rowIndent`…) are not applied, like every frontmatter option. 13 of 13 official examples read exactly as Mermaid reads them (differential test); 10 convert with no warning, the other 3 use `icon(logos:react)`. |
| `classDiagram` | **SmartArt** hierarchy | Inheritance only, no `namespace` and no note; members are listed in the boxes, an annotation (`<<interface>>`) as `«interface»` above the name. Confirmed, round 19. | Shapes for any other relation (composition, association…): SmartArt has no arrowheads that tell UML relations apart. In shapes, provided interfaces (`A --() I`) are lollipops (a hollow circle on a line from the class, the name beyond it); notes (`note "x"`, `note for A "x"`) are folded-corner boxes, joined to their class by a dotted line; cardinalities (`A "1" --> "*" B`) sit next to their end, and a labelled relation gets the room its texts need; two relations between the same two classes are drawn side by side, their labels apart; generics are shown as Mermaid shows them (`List~int~` as `List<int>`, in names and members); `style`, `classDef` (with `:::` or `cssClass`) and `classDef default` colour a class (fill, border, text; hex colours or CSS colour names), also in the SmartArt; a `namespace` is a titled dashed box around its classes (nested, dotted names as in Mermaid); inheritance and realization end in a hollow triangle and aggregation in a hollow diamond (white polygons over the end of the line, since a Word line end is always filled). |
| `stateDiagram` | **SmartArt** process or cycle | The ordinary states form a chain or one loop, with no choice/fork/join, no composite state and no note. The `[*]` start/end markers are set aside. Confirmed, round 19. | Shapes, with UML pseudo-states. A composite state (`state X { … }`) is a titled box around its states, nested to any depth, its content laid out in its own `direction` (top to bottom by default, as in Mermaid); its concurrent regions (`--`) sit side by side with a dashed line between them; a transition to a composite ends on its box. As in Mermaid, every `[*]` of one block is the same start (or end) node. Two transitions between the same states are drawn apart, each label beside its own line. Notes (`note left|right of X`, one line or up to `end note`) are folded-corner boxes beside their state, joined by a dotted line, moved off the state's axis when they sit where transitions come in. A transition whose straight line would cross another box follows a route around it. `classDef` (given by `class` or `:::`), `style` and `classDef default` colour a state or a composite (fill, border, text; hex colours or CSS colour names) and set bold or italic; the colours carry over to SmartArt. A full-width colon `：` (what a Chinese or Japanese keyboard types) separates a label as `:` does, with a warning: Mermaid reads it as part of the state name and draws the label as a stray state. |
| `gitGraph` | **SmartArt** process | Main branch only, no merge, no cherry-pick. Confirmed, round 19. | Shapes (branch lanes, merge and cherry-pick lines). |
| `timeline` | **SmartArt** time line | Labels fit whole words at 10 pt. Without sections: an arrow axis with boxes alternating above and below. With sections: one arrow bar per section. Confirmed, rounds 18-19. | Shapes when the text is too dense. |
| `journey` | **SmartArt** time line (grouped) | Labels fit whole words at 10 pt; one card per task (task, score as stars, actors). Confirmed, round 19. | Shapes (score row and one row per actor). |
| `kanban` | **SmartArt** grouped list | Every column title and card fits whole words at 10 pt. Confirmed, round 19. | Shapes, with a priority stripe per card. |
| `pie` | **Word chart** | Confirmed, Edit Data works (round 4). | Shapes (pie slices) with charts off. |
| `xychart` | **Word chart** (bar and/or line) | Confirmed (round 5). A numeric x axis becomes evenly spaced categories. A legend only when a series is named (`bar "Sales" [...]`), as in Mermaid. | Shapes for a horizontal chart with a line series (Word draws lines vertically only). |
| `radar` | **Word chart** (radar) | Three axes or more. Confirmed (round 5). The grid is always a polygon. | Shapes for fewer than three axes. |
| `sequenceDiagram` | Shapes | — | Lifelines and messages in time order have no SmartArt layout. |
| `zenuml` | Shapes (as a sequence diagram) | — | Same as `sequenceDiagram`. |
| `erDiagram` | Shapes | — | Crow's-foot cardinalities and labelled relations; SmartArt connectors carry neither. `subgraph` groups are titled dashed boxes, laid out by the flowchart engine (own `direction` when no relationship crosses the border); `style` / `classDef` / `:::` / `class` colour entities and groups. Attributes are read as Mermaid reads them, a block written on one line (`USER { string email UK }`) or several attributes on a line included. `erDiagram LR` is read as `direction LR`, with a warning: Mermaid draws an entity named `LR` there. |
| `requirementDiagram` | Shapes | — | Boxes drawn as Mermaid draws them: the stereotype (`«Functional Requirement»`, `«Element»`), the name in bold, then `ID:`, `Text:`, `Risk:`, `Verification:` (`Type:`, `Doc Ref:` for an element), each line read as Markdown. `contains` is a solid line with a circled cross at the containing end, the 6 other relations dashed with an open arrowhead; each carries its `«type»` label on a white background. `direction`, `style`, `classDef`, `class` and `:::` applied (fill, border, text colour, bold, italic). 9 of 9 official examples read exactly as Mermaid reads them (differential test) and convert with no warning. Tree-only case as SmartArt: see the backlog. |
| `C4Context` … `C4Deployment` | Shapes | — | Drawn as Mermaid draws it: elements on a grid in declaration order (`UpdateLayoutConfig`: shapes and frames per row), boundaries as dashed frames and deployment nodes as solid ones around what they hold, nested; Mermaid's colours per category, a person with a head, `Db` as a cylinder, `Queue` as a lying cylinder; straight relations with their label and `[technology]`, numbered in a `C4Dynamic`; `UpdateElementStyle` / `UpdateRelStyle` applied. 6 of 6 official examples read exactly as Mermaid reads them (differential test) and convert with no warning. |
| `architecture` | Shapes | — | Drawn as Mermaid draws it: services as blue icons with a white drawing (`cloud`, `database`, `disk`, `internet`, `server`) and the title underneath, a quoted text in a blank icon, a dashed outline when there is no icon; junctions invisible, the edges meeting at their centre; groups as dashed frames with icon and title, nested. Placed on the grid the ports describe, `align row` / `column` applied; edges port to port, straight or right-angled, with `<` / `>` arrowheads, `-[label]-` and `{group}` ends on the group's frame. An icon from a pack (`logos:…`) is a `?`, as in Mermaid without that pack (warning). |
| `block` | Shapes | — | A grid with spans and free links. Every shape Mermaid reads (cylinder, hexagon, subroutine, parallelograms, trapezoids, double circle, flag…), drawn with the flowchart's Word presets; block arrows in every direction (`(right)`, `(x, down)`…), mirrored or turned presets for the sets Word has none for. Group titles (`block:g["Title"]:2`) in a band at the top of the group. Links read as Mermaid reads them: thick `==>`, `--x`, `--o`, `<-->`, dotted, any length. Labels are HTML as in Mermaid (`<br/>`, `<b>`, `<i>`). A flowchart-style `-->\|text\|` label is drawn, with a warning: Mermaid's block diagram does not read it. Compared with Mermaid: 30/30 official examples. |
| `quadrantChart` | Shapes | — | Points placed by `[x, y]` coordinates; SmartArt matrices hold text, not positioned points. |
| `venn` | Shapes | — | Overlap colours come from stacked translucent circles. A SmartArt Basic Venn is possible when no overlap is labelled: open product decision, see the backlog. |
| `gantt` | Shapes | — | Bars on a time scale (minutes to centuries), dates computed as Mermaid does (dayjs `dateFormat` tokens, and for a start date Mermaid's fallback: `2025-12-4`, `3/5/2024`; a day-first format keeps its order there, with a warning where Mermaid reads month first); `vert` lines, shaded excluded days. A Word chart cannot show it faithfully (ADR 0011). Not applied: `displayMode: compact`, `todayMarker`, `click`. |
| `sankey` | Shapes | — | Flow widths proportional to values; no Word chart or SmartArt equivalent. |
| `treemap` | Shapes | — | Squarified rectangles. Word's own treemap chart is a different chart format (`cx:chartex`), not implemented (backlog). |
| `packet` | Shapes | — | A bit grid. |
| `ishikawa` | Shapes | — | A fishbone with diagonal ribs. |
| `wardley` | Shapes | — | Components placed by coordinates. Read as Mermaid builds the map: every anchor and component is declared before pipelines, links and evolve arrows are resolved, so they may name one declared further down; a name declared twice keeps its last declaration (a component over an anchor), with a warning; a pipeline component is its own node even when it shares a name with a component; `(buy) (inertia)` sets both. 19 of the 19 official examples read exactly as Mermaid reads them (differential test) and convert with no warning. Not exported to `.odt` yet (a note says so). |
| `cynefin` | Shapes | — | Five fixed domains with items, and the transitions between them. |
| `eventmodeling` | Shapes | — | Lanes and frames. |
| `railroad`, `railroad-ebnf`, `railroad-abnf`, `railroad-peg` | Shapes | — | Syntax diagrams: one track per rule, the main path straight, alternatives below, bypasses above, loops under (with ABNF bounds). No SmartArt or chart has branching tracks. A long grammar is one picture scaled to the page; below 7 pt a warning says to split it. |
| `json`, `yaml`, `c4-beta` (new in Mermaid 13) | A note in place of the diagram, and a warning | — | Recognized, not drawn yet. Mermaid's older `C4Context`… syntax is drawn, above. |

### PlantUML

A ```` ```plantuml ```` or ```` ```puml ```` block (or any source starting with `@startuml`) is recognised too;
`@startuml` / `@enduml` may be left out inside such a fence (mind maps, WBS, Gantt, EBNF and JSON diagrams keep their own `@start…` lines).

| PlantUML type | Becomes | Notes |
|---|---|---|
| Sequence diagram | Shapes, drawn like a Mermaid `sequenceDiagram` | Participants, each kind as its UML symbol (stick figure for `actor`; `boundary`, `control`, `entity` circles; `database` cylinder; `collections` stacked boxes; `queue` lying cylinder), aliases, multi-line names, every common arrow, activations (`++` `--`, `activate`, `autoactivate on`), `create` / `destroy`, notes, `ref over`, `alt` / `else` / `opt` / `loop` / `par` / `break` / `critical` / `group` / `partition`, separators, `autonumber`, title, `box "title" #colour` … `end box` participant groups (a band behind their columns). Confirmed in Word (2026-11-18). All 89 examples of the official reference page (plantuml.com/sequence-diagram, read 2026-11-19) convert with no line lost; approximations come with a warning (slanted arrows drawn flat, teoz `&` messages one after the other, incoming/outgoing `[->` `->]` messages not drawn). `skinparam` and `!theme` are ignored with a warning; `!include` is never followed (it would read a file or a URL). |
| Class diagram | **SmartArt** hierarchy or shapes, drawn like a Mermaid `classDiagram` | Same rule as Mermaid: an inheritance-only tree becomes SmartArt, anything else shapes. Every element kind (class, abstract, interface, enum, annotation, struct, exception, record…, drawn as class boxes with a warning), quoted names and aliases, member blocks and `Class : member` lines (visibility kept, `{static}` / `{abstract}` and separators dropped), `extends` / `implements`, every relation end and shaft (dotted, `-up->`, `-[#red]->`), labels, `left to right direction`. Stereotypes (`<<Entity>>`) are drawn `«Entity»` above the name, the first one only. Cardinalities are drawn at their end. Not drawn, with a warning: roles (`"1"/role`), notes, `package` / `namespace` grouping (classes kept), ends `#` `x` `}` `{` `+` `()` (plain lines), association classes (dotted links). Classes with no relation are laid out in a grid. All 86 examples of plantuml.com/class-diagram (read 2026-11-19) convert with no line lost. |
| Object diagram | **SmartArt** hierarchy or shapes, read and drawn as a class diagram | `object` (quoted names, `as`, `name = value` lines in a block or as `Object : line`), `map` (one line per `key => value`; a `key *-> Target` value is a composition from the map, labelled with its key), `json` (flattened to `key: value` lines, nested keys dotted), `diamond`, and the class relations. A link to one member (`Map::key`) ends on the box, with a warning; `package` frames are not drawn. All 15 examples of plantuml.com/object-diagram convert with no line lost (read 2026-12-14). |
| Entity-relationship diagram (`entity`, crow's feet) | Shapes, drawn like a Mermaid `erDiagram` | `entity` blocks with their attribute lines as written (`<<FK>>` shown `«FK»`, a `--` separator drawn as a rule), aliases, the crow's-foot ends (drawn with Word's own line ends, as for `erDiagram`), solid and dotted relations, labels. Not drawn, with a warning: stereotypes of an entity, notes, styles. All 4 examples of plantuml.com/ie-diagram convert with no line lost (read 2026-12-14). A diagram with `class` declarations too is read as a class diagram. |
| State diagram | **SmartArt** process or cycle, or shapes, drawn like a Mermaid `stateDiagram` | Same SmartArt rule as Mermaid, unless a state has description lines (`State : text`), which only the shapes show (under the state's name). `[*]` start and end, every arrow form (`->`, `-->`, `-up->`, `-[#red]->`, `x->o`, reversed `<--`), labels, aliases, `<<choice>>` / `<<fork>>` / `<<join>>` / `<<start>>` / `<<end>>`, history `[H]` / `[H*]` (small states named H / H*), self-transitions (a loop). Composite states are nested boxes, laid out in the diagram's direction as PlantUML does, their concurrent regions `--` / `\|\|` side by side; one `[*]` start and end per block; notes `note left|right|top|bottom of X` beside their state. Not drawn, with a warning: floating notes and `note on link`, other stereotypes (ordinary states), hidden transitions, colours. All 45 examples of plantuml.com/state-diagram (read 2026-11-19) convert with no line lost. |
| Activity diagram (current syntax) | **SmartArt** process, or a flowchart in shapes | Drawn as a flowchart, with the flowchart's own SmartArt rule (a straight sequence of actions becomes a SmartArt process; with a `start` or `stop` point it stays in shapes, as a SmartArt would draw the point as a full box). Actions (one or several lines, Creole bold and italic kept; SDL endings and stereotypes such as `<<input>>`, `<<procedure>>` pick a shape), `start` / `stop` (black discs), `end`, `kill` / `detach`, connectors `(A)`, `if` / `elseif` / `else` (labels from `then (yes)`, `is (x)`, `(no) elseif`), `switch` / `case`, `while` and `repeat` loops (with `backward` and `break`), `fork` / `split` (branches side by side, bars not drawn), arrow labels and hidden arrows, `label` / `goto`, swimlanes and `partition` / `group` blocks (subgraphs). Not drawn, with a warning: notes, colours, styles. A `[[link]]` keeps only its text and an `<img:...>` is dropped: no link or image is ever fetched or embedded. All 75 examples of plantuml.com/activity-diagram-beta (read 2026-11-19) convert with no line lost. |
| Use case, component and deployment diagrams | A flowchart in shapes, or **SmartArt** when it has no frame and no stick figure or interface | One grammar, one reader. Actors are stick figures and interfaces small circles, with their label below; connectors attach to the figure. Use cases are ellipses, databases cylinders, `queue`, `artifact`, `storage`, `file`, `cloud`… their Word shape; `package`, `node`, `frame`, `folder`, `rectangle`… holding other elements are dashed boxes. Short forms (`[A]`, `(B)`, `:C:`, `() I`), aliases, multi-line labels, stereotypes, every arrow and `<<include>>`-style labels. Not drawn, with a warning: notes, colours, styles; `!include` is never followed and a `[[link]]` keeps only its text. All examples of plantuml.com/use-case-diagram (27) and component-diagram (35) convert with no line lost; deployment-diagram 52 of 52 are recognised, one of them (a catalogue mixing class and state elements) with 19 lines reported as unsupported (read 2026-12-14). |
| Mind map (`@startmindmap`) and WBS (`@startwbs`) | A tree in shapes, or a **SmartArt** hierarchy when it is one tree on one side | OrgMode, Markdown and arithmetic depth notations, boxless `_` nodes, `[#colour]`, multi-line `:…;` nodes; `left side` / `--` branches on the other side of the root (shapes: a SmartArt cannot), direction commands, several roots, a WBS's aliases and extra arrows. Not drawn, with a warning: `<<style>>`s and `<style>` blocks, titles and legends, icons; a WBS's `<` / `>` placement. All examples of plantuml.com/mindmap-diagram (27) and wbs-diagram (18) convert with no line lost (read 2026-12-14). |
| Gantt (`@startgantt`) | Bars on a calendar in shapes, drawn like a Mermaid `gantt` | Dates computed as PlantUML does: `Project starts` (`2020-07-01`, `2020/07/01`, `the 1st of july 2020`), `requires` / `lasts` in days, weeks and months counted in open days, `starts` / `ends` at a date, `D+n` or `[X]'s start\|end` with `N (working) days after\|before`, `then`, `[A] -> [B]`, `occurs from … to …`, milestones (`happens`), aliases, `on {resource}` (names after the task), `is colored in fill/line`, `is N% complete` (shown as done or in progress), `is deleted`, `pauses on`; closed and reopened weekdays, dates and ranges (shaded); `-- separators --` as sections; `today is` and `Separator just` as vertical lines; `printscale` / `projectscale` as the axis interval; `title`. Without any date the axis numbers the days from 1. Not drawn, with a warning: dependency arrows (the positions carry them), notes, coloured or named days, `displays on same row as`, resources' days off, links, `<style>`, display commands, `%date()` / `%now()` (the document must not depend on the day it is made). All 106 examples of plantuml.com/gantt-diagram (read 2026-12-16) convert with no line lost. |
| Activity diagram (old syntax, `(*) -->`) | A flowchart in shapes, or a **SmartArt** process for a straight sequence with no start, end or bar | Recognised by `(*)` or a `===bar===` at one end of an arrow, read by its own parser. `(*)` is the start when an arrow leaves it and the end when one reaches it (one of each, black discs), `(*top)` too; quoted actions over one or several lines, bare words, `as` aliases, each found again by its text or alias; synchronisation bars `===B1===` as thin black bars; an arrow with nothing on its left leaves the last element written, as in PlantUML; `-->` / `->` / `..>`, `[label]`, `-[hidden]->`, `-[dotted]->`; `if "…" then` / `else` / `endif` (after `endif` the flow goes on from the last element written, as PlantUML draws it); `partition Name { }` as subgraphs, the same name again adding to the same one. Arrow directions (`-left->`) are left to the layout. Not drawn, with a warning: notes, stereotypes, colours, `skinparam`, `title`; an `<img:...>` is never fetched. All 13 examples of plantuml.com/activity-diagram-legacy (read 2026-12-16) convert with no line lost, with the same arrows as PlantUML's own pictures. |
| EBNF (`@startebnf`) | Shapes, drawn like a Mermaid `railroad-ebnf` | ISO 14977 EBNF: `,` sequences, `\|` choices, `[ ]` options, `{ }` repetitions, `( )` groups, `"…"` / `'…'` terminals, `? … ?` special sequences, `a - b` exceptions; PlantUML's `{a}-` (one or more), `3 * a` (exactly three), names in any script (`été`), `??`, `title`. Comments `(* … *)` are notes, as in PlantUML: under the element they follow, above the rule they precede, under the last rule. `<style>`, `skinparam` and `!pragma compact` are ignored with a warning (one look, one layout). A long grammar is one picture scaled to the page; below 7 pt a warning says to split it. |
| JSON (`@startjson`) | Shapes, as PlantUML draws it | One rounded table per object (bold keys, values) or array (one column); a nested value is a dot and a dotted curved arrow to its own table, placed to the right. The arrows are Word connectors attached to the dot and to the table, so they follow a moved table. Numbers as written, keys in their order, `true` / `false` / `null` as `☒ true`, `☐ false`, `␀`, empty objects and arrays as small empty boxes; `#highlight "key" / "0"` fills the row. Markup reduced to its text (whole-cell bold and italic kept); images and links never kept. Ignored with a warning: `<style>`, `skinparam`, a highlight's `<<style>>`, the preprocessor (`!include` never followed). Text that is not JSON gives a note and says on which line reading stopped. Capped: 32 levels (deeper values shown as `…`), 5,000 values. |
| YAML… | A visible note in the document and a warning | Not converted yet. |

## In a `.drawio` file

Since 2026-12-16 (ADR 0020), `md2nativedocx doc.md -o doc.drawio` writes one draw.io page per diagram; since 2026-12-24, so do the
VS Code extension, the site and the MCP server (`convert_document` with an `outputPath` in `.drawio`). Drawn:
the types drawn as flowcharts, the same as in a `.odt`: `flowchart`/`graph` (and text with no recognised
header), `agentflow-beta`, `usecase-beta`, and PlantUML activity (both syntaxes), use case, component and
deployment, mind map and WBS diagrams; class diagrams, Mermaid `classDiagram` and PlantUML class and
object diagrams; and, since 2026-12-24, state diagrams (Mermaid `stateDiagram` and PlantUML), ER diagrams (Mermaid
`erDiagram` and PlantUML `entity`) and sequence diagrams (Mermaid `sequenceDiagram`, PlantUML and `zenuml`). Every other type gives a page holding a note, and a warning.

| What | In draw.io |
|---|---|
| Node | draw.io's own shape (rhombus, cylinder, hexagon, document, card, delay, stick figure…), the same colours as in Word. A brace comment (`brace`, `brace-r`, `braces`) is a brace with its label beside it. Mermaid's flag (`>text]`) is draw.io's notched arrow with no head, which draws it exactly. |
| Link | an edge attached to its two shapes, which follows a shape you move; dashed, thick, both ends, circle and cross ends kept, and UML's hollow triangle (which a `.odt` cannot draw). Several links on one side of a shape are spread along it (Word has one connection site a side). A loop is draw.io's own. An invisible link (`~~~`) is not written, with a warning. |
| Subgraph | a container: its nodes and inner subgraphs are its children, and move with it. A folded subgraph (`view: collapsed`) is one grey rounded box. |
| Class | draw.io's UML class (a `swimlane` with a stack layout, as its own palette makes it): the name in the header, `«interface»` above it, one row per attribute and per method, a rule between the two. A member added or removed in draw.io restacks the rest. Colours as in Word. |
| Class relation | an edge attached to its two classes, straight as in Word, with UML's ends: hollow triangle (inheritance, realization), filled or hollow diamond (composition, aggregation), arrow (association, dependency), dashed where Mermaid dashes. Its label sits on it; each cardinality hangs on its end and moves with it. Two relations between the same classes are drawn side by side, their labels apart (in Word too since 2026-12-16). |
| Namespace, note, lollipop | a namespace is a container holding its classes; a note is draw.io's note shape, joined to its class by a dotted edge; a provided interface (`A --() I`) is a small circle joined to its class, its name beside it. |
| State | a rounded box, its PlantUML description lines under its name; `[*]` a black disc or draw.io's end state, a choice a rhombus, a fork or join a black bar. A composite state is a `swimlane` that holds its states and notes, moves them with it and folds; a dashed line inside it separates concurrent regions. Colours as in Word. |
| Transition | an edge attached to its two states, with Word's bends when it goes round a box; its label hangs beside it. Two transitions between the same states stay side by side; one from a state to itself is draw.io's own loop. |
| Entity | draw.io's `table`: the name in the header, one row per attribute, its keys, type and name each in a cell (a column the entity never fills is left out; an attribute's comment is not shown, as in Word). A row added or removed in draw.io lays the table out again. An entity without attributes is a plain box. PlantUML's `--` is a rule between two rows. |
| ER relationship | an edge attached to its two entities, with real crow's-foot ends (Word has no such arrowhead), dashed when not identifying, its label on it. Two between the same entities are side by side; one from an entity to itself is draw.io's own loop, on its right or, when the diagram flows sideways, below it (both in Word too since 2026-12-24). |
| ER group (`subgraph`) | a container holding its entities, in its `style`'s colours. |
| Participant | draw.io's UML lifeline, head and dashed line in one shape: a box, or its symbol for an actor, boundary, control, entity or database (`collections` and `queue` have none: a box, with a warning). It takes along its activations, its notes and its messages. The heads Mermaid repeats at the bottom are not written. |
| Message | an edge attached at its own height to the lifelines or to their activations, with its arrow (filled, open for async, cross, both ends), its text above it and its `autonumber` badge riding on it. A message to oneself belongs to its lifeline and moves with it. |
| Block, `rect`, `box` | `loop`, `alt`… are draw.io's UML frame, holding their conditions and `else` lines; `rect` a tinted rectangle; `box` a container of its lifelines (except when the diagram also has a `rect`, whose tint must go between the two). |
| Title | the page's name (`title:`, else the heading before the block, else the file name). |
| Text outside diagrams | not exported, and the CLI says so. |

Checked in real draw.io by `npm run test:drawio` (see `TESTING.md`, chapter 6).

## From a `.drawio` file

Since 2026-12-27 (ADR 0017), `md2nativedocx schema.drawio -o schema.docx` (or `.odt`), VS Code and the site draw each page as native shapes, where
draw.io puts them, under a heading with the page's name when there are several.

| In draw.io | In Word and LibreOffice |
|---|---|
| Common shapes, flowchart and UML shapes, swimlanes, tables, lifelines | the same figure, with its colours, line, opacity, rotation and text placement |
| Special shapes (AWS and other icons, logic gates, BPMN) | a plain shape with its text, and a warning |
| Connectors | attached to their two shapes, with draw.io's bends and ends. In a `.odt`, some are drawn in place but not attached; a warning counts them |
| Label | its text, bold, italic, underline, colour and line breaks; other formatting (sizes, fonts, lists) is not kept |
| Pictures, links, tooltips, custom properties, hidden elements | left out, and counted in a warning |
| A page larger than the paper | scaled down to fit; a warning says so when its text falls below 7 pt |

## What was ruled out, and the evidence

These were each tried or examined against real Word files before being dropped. Reopen only with new
evidence.

| Idea | Verdict | Evidence |
|---|---|---|
| A flowchart with a merge as SmartArt (Converging Arrows, Funnel…) | Not possible | In the SmartArt data model, a presentation point has a single parent. In a Word-made sample, the "result" of Converging Arrows is an extra arrow with text, not a box. [`docs/adr/spikes/spike-smartart/spike.md`](adr/spikes/spike-smartart/spike.md) round 6, [`docs/smartart-layout-catalog.md`](smartart-layout-catalog.md). |
| A `subgraph` as a Labeled Hierarchy | Too narrow | Word labels each depth level, not each branch (confirmed in Word's UI). Same sources. |
| A `subgraph` as a Nested/Basic Target | Not usable | In a Word-made sample, rings are sibling points (5 at most), each ring's nodes are bullet text, and no edge is possible. [`docs/smartart-layout-catalog.md`](smartart-layout-catalog.md). |
| A `subgraph` as a title box wrapping an embedded SmartArt | Not possible | Three separate structures; real Word refused to open each one. [`docs/history/TODO_ARCHIVE.md`](history/TODO_ARCHIVE.md), Phase 6/7. |
| A timeline as a plain chain of boxes | Rejected by the maintainer | It looked like a flowchart: a diagram type has to keep its visual identity in SmartArt, not just its data. Replaced by the time line (round 18). |
| Redistributing Word's own `layoutN.xml` files | Not done, licensing | Every SmartArt layout here is written from scratch; Word-made samples are read for structure only and never committed. |

## Related documents

- [`docs/markdown-mermaid-compliance-table.md`](markdown-mermaid-compliance-table.md): flowchart syntax, line by line.
- [`docs/smartart-full-catalog-cross-mermaid.md`](smartart-full-catalog-cross-mermaid.md): every Microsoft SmartArt layout
  mapped to a Mermaid type.
- [`docs/adr/0011-native-charts-with-embedded-workbook.md`](adr/0011-native-charts-with-embedded-workbook.md): Word charts.
- [`docs/manual/manuel-utilisateur.md`](manual/manuel-utilisateur.md): the user manual (French), one page per type.
