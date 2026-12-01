# Small labels (8 pt and less) measured at their real size

Lot 0.16.0, point 6 (2026-12-01). Transition, relationship, cardinality, tag and item labels are drawn at 7 to
8 pt but were measured as if their size in points were pixels: a quarter too narrow. A label near the edge of
the drawing, where its frame is not widened, wrapped and lost its second line in Word.

## State diagram: transition labels in capitals

```mermaid
stateDiagram-v2
    [*] --> Source
    Source --> Package: BUILD (LAYERS)
    Package --> Store: PUSH TO REGISTRY
    Store --> Ready: PULL AND CREATE
    Ready --> Active: START
    Active --> Held: PAUSE (SIGSTOP)
    Held --> Active: RESUME (SIGCONT)
    Active --> Halted: STOP (SIGTERM)
    Active --> Ended: KILL (SIGKILL)
    Halted --> Active: START AGAIN
    Halted --> Gone: REMOVE
    Ended --> Gone: REMOVE
    Gone --> [*]
```

## ER diagram: the visual-test fixture, a line that must not run along ORDER

```mermaid
erDiagram
  CUSTOMER {
    int id PK
    string email UK
    string name
  }
  ORDER {
    int id PK
    int customer_id FK
    string status
  }
  LINE-ITEM {
    int id PK
    int order_id FK
    string product
  }
  CUSTOMER ||--o{ ORDER : places
  ORDER ||--|{ LINE-ITEM : contains
  CUSTOMER }|..|{ LINE-ITEM : "reviews"
```

## Class diagram: relationship labels and cardinalities

```mermaid
classDiagram
    Warehouse "1" --> "0..*" StockMovement : RECORDS EVERY MOVEMENT
    StockMovement "many" --> "1" Product : CONCERNS
    Supplier "1..*" --> "1..*" Product : DELIVERS WEEKLY
    Product <|-- PerishableProduct
```

## Git graph: tags

```mermaid
gitGraph
    commit id: "init"
    commit id: "api" tag: "RELEASE-2026.12"
    branch hotfix
    commit id: "fix" tag: "HOTFIX-CANDIDATE"
    checkout main
    merge hotfix tag: "V1.0.1-FINAL"
```
