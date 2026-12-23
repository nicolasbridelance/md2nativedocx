# Conformité aux exemples officiels de Mermaid (étage 1)

Généré par `node scripts/mermaid-conformance.mjs --corpus mermaid-official-13 --report` sur `mermaid@13.0.0` (commit `4a84602`) :
chaque bloc d'exemple des pages de syntaxe de la doc Mermaid passé dans `renderDiagram()`.
Exemples © les auteurs de Mermaid, licence MIT (`LICENSE` dans ce dossier).

**Total : 545 exemples — 516 sans avertissement (95 %), 26 avec avertissement, 3 de types pas encore dessinés (note à la place), 0 mal typés, 0 en échec.**

| Page | Exemples | Sans avert. | Avec avert. | Type non dessiné | Mal typés | Échecs |
|---|---:|---:|---:|---:|---:|---:|
| agentflow | 10 | 8 | 2 | 0 | 0 | 0 |
| architecture | 6 | 5 | 1 | 0 | 0 | 0 |
| block | 30 | 30 | 0 | 0 | 0 | 0 |
| c4 | 6 | 6 | 0 | 0 | 0 | 0 |
| classDiagram | 36 | 35 | 1 | 0 | 0 | 0 |
| cynefin | 3 | 3 | 0 | 0 | 0 | 0 |
| embedded-diagrams | 3 | 0 | 3 | 0 | 0 | 0 |
| entityRelationshipDiagram | 23 | 23 | 0 | 0 | 0 | 0 |
| eventmodeling | 15 | 15 | 0 | 0 | 0 | 0 |
| flowchart | 116 | 115 | 1 | 0 | 0 | 0 |
| gantt | 11 | 10 | 1 | 0 | 0 | 0 |
| gitgraph | 35 | 34 | 1 | 0 | 0 | 0 |
| grid-layout | 15 | 15 | 0 | 0 | 0 | 0 |
| ishikawa | 1 | 1 | 0 | 0 | 0 | 0 |
| json | 3 | 0 | 0 | 3 | 0 | 0 |
| kanban | 3 | 3 | 0 | 0 | 0 | 0 |
| mindmap | 15 | 12 | 3 | 0 | 0 | 0 |
| packet | 4 | 4 | 0 | 0 | 0 | 0 |
| pie | 2 | 2 | 0 | 0 | 0 | 0 |
| quadrantChart | 3 | 2 | 1 | 0 | 0 | 0 |
| radar | 3 | 3 | 0 | 0 | 0 | 0 |
| railroad | 14 | 14 | 0 | 0 | 0 | 0 |
| requirementDiagram | 7 | 7 | 0 | 0 | 0 | 0 |
| sankey | 8 | 8 | 0 | 0 | 0 | 0 |
| sequenceDiagram | 36 | 34 | 2 | 0 | 0 | 0 |
| stateDiagram | 19 | 19 | 0 | 0 | 0 | 0 |
| swimlanes | 11 | 11 | 0 | 0 | 0 | 0 |
| timeline | 14 | 13 | 1 | 0 | 0 | 0 |
| treemap | 8 | 8 | 0 | 0 | 0 | 0 |
| treeView | 13 | 10 | 3 | 0 | 0 | 0 |
| usecase | 22 | 17 | 5 | 0 | 0 | 0 |
| userJourney | 1 | 1 | 0 | 0 | 0 | 0 |
| venn | 6 | 5 | 1 | 0 | 0 | 0 |
| wardley | 19 | 19 | 0 | 0 | 0 | 0 |
| xyChart | 8 | 8 | 0 | 0 | 0 | 0 |
| zenuml | 16 | 16 | 0 | 0 | 0 | 0 |

## Détail des écarts

### agentflow

- #6 warned: Properties set with `id@{ ... }` (instruction, protocol, endpoint...) are not drawn.
- #7 warned: Properties set with `id@{ ... }` (instruction, protocol, endpoint...) are not drawn.

### architecture

- #5 warned: Icons outside Mermaid's built-in set (they come from an icon pack a web page loads) are drawn as "?", as Mermaid draws them without that pack: logos:aws-lambda, logos:aws-aurora, logos:aws-glacier, logos:aws-s3, logos:aws-ec2.

### classDiagram

- #34 warned: classDef "styleClass" referenced but not defined.

### embedded-diagrams

- #0 warned: Unsupported line ignored: mermaid auth["Auth Handshake"] { sequenceDiagram Client->>IdP: Credentials IdP-->>Client: Signed JWT }
- #1 warned: Unsupported line ignored: mermaid auth["Auth Handshake"] { --- config: sequence: mirrorActors: false --- sequenceDiagram Client->>IdP: Credentials IdP-->>Client: Signed JWT }
- #2 warned: Unsupported line ignored: mermaid checkout["Checkout Pipeline"] { \| Unsupported line ignored: flowchart LR \| Unexpected "}" without a matching block opener: }

### flowchart

- #103 warned: Subgraph "subgraph2" direction (TD) is ignored: something inside is linked to something outside, so it follows the flowchart's direction (same as Mermaid).

### gantt

- #10 warned: tickInterval "1decade" ignored (Mermaid accepts a number followed by millisecond, second, minute, hour, day, week or month), automatic ticks used: tickInterval 1decade

### gitgraph

- #14 warned: Unknown branch "MetroLine1" — checkout/switch ignored: checkout MetroLine1 \| Merge ignored (cannot merge a branch with itself): merge MetroLine3 \| Duplicate commit id "Boston" — auto-renamed to disambiguate.

### json

- #0 not-converted: JSON diagrams are not converted yet; a note stands in their place.
- #1 not-converted: YAML diagrams are not converted yet; a note stands in their place.
- #2 not-converted: JSON diagrams are not converted yet; a note stands in their place.

### mindmap

- #0 warned: Mindmap icons are not drawn (they need the icon font of the page Mermaid runs in), ignored on "Long history": ::icon(fa fa-book)
- #11 warned: Mindmap icons are not drawn (they need the icon font of the page Mermaid runs in), ignored on "A": ::icon(fa fa-book) \| Mindmap icons are not drawn (they need the icon font of the page Mermaid runs in), ignored on "B": ::icon(fa fa-skull)
- #12 warned: Mindmap classes are not applied (they refer to the stylesheet of the page Mermaid runs in), ignored on "A": :::urgent large

### quadrantChart

- #2 warned: classDef styling is not yet supported for quadrant charts, ignored: classDef class1 color: #109060 \| classDef styling is not yet supported for quadrant charts, ignored: classDef class2 color: #908342, radius : 10, stroke-color: #310085, stroke-width: 10px \| classDef styling is not yet supported for quadrant charts, ignored: classDef class3 color: #f00fff, radius : 10

### sequenceDiagram

- #34 warned: Actor menus (`link`, `links`, `properties`) are not supported and were ignored.
- #35 warned: Actor menus (`link`, `links`, `properties`) are not supported and were ignored.

### timeline

- #5 warned: Timeline TD direction is not yet supported; rendered left to right.

### treeView

- #1 warned: TreeView icons are not drawn (they come from icon packs the page running Mermaid registers), ignored on "App.tsx": icon(logos:react)
- #7 warned: TreeView icons are not drawn (they come from icon packs the page running Mermaid registers), ignored on "App.tsx": icon(logos:react)
- #9 warned: TreeView icons are not drawn (they come from icon packs the page running Mermaid registers), ignored on "App.tsx": icon(logos:react)

### usecase

- #8 warned: Properties set with `id@{ ... }` on a line of their own (type, animation...) are not drawn.
- #12 warned: Properties set with `id@{ ... }` on a line of their own (type, animation...) are not drawn.
- #14 warned: The content of `json` payload nodes is not drawn; only their name.
- #15 warned: The content of `json` payload nodes is not drawn; only their name. \| classDef "data" referenced but not defined.
- #20 warned: The content of `json` payload nodes is not drawn; only their name. \| Properties set with `id@{ ... }` on a line of their own (type, animation...) are not drawn.

### venn

- #5 warned: Union-specific fill styling is not yet supported for Venn diagrams, ignored (overlap color derives from each set's own fill): style A,B color:#333 \| Unsupported line ignored (style targets unknown set): style A1 color:red

