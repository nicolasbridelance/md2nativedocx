# Labels of routed connectors in the .odt

Lot 0.16.0, point 7 (2026-12-01). In the `.odt`, a link's label is the connector's own text, so it follows the
link when a box is moved. LibreOffice lays that text out in the box around the route: centred, a label sat
beside the line whenever the route goes round (the decision's "non" branch). Open the `.odt` in LibreOffice:
every label should sit on its own line.

## Decision: a branch going round (U)

```mermaid
flowchart TD
    A[Debut] --> B{Choix}
    B -->|oui| C[Action]
    B -->|non| D[Fin]
    C --> D
```

## Several branches, some going round

```mermaid
flowchart TD
    S[Start] --> V{Valid?}
    V -->|yes| P[Process]
    V -->|no| R[Reject]
    P --> Q{Quality ok?}
    Q -->|retry| P
    Q -->|ship| E[Done]
    R -->|log and stop| E
```

## Left to right

```mermaid
flowchart LR
    A[Order] -->|paid| B[Pack]
    B -->|shipped| C[Deliver]
    A -->|cancelled| C
    B -->|damaged| A
```
