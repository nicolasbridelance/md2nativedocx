# Entities in labels

`#amp;` is read everywhere; `&amp;` where Mermaid reads it.

## Flowchart

```mermaid
flowchart LR
  A["R&amp;D #quot;lab#quot;"] -->|in &amp; out| B["x &lt; y #hearts;"]
  subgraph s["Ops &amp; QA"]
    B
  end
```

## Sequence

```mermaid
sequenceDiagram
  participant A as Sales &amp; Marketing
  A->>B: quote #amp; order
  Note over A,B: u &lt; v
```

## Class

```mermaid
classDiagram
  class A["Terms &amp; Conditions"]
  A --> B : owns #amp; signs
```

## State

```mermaid
stateDiagram-v2
  Idle --> Busy : read &amp; write
  Busy --> Done
```

## Gantt (Mermaid keeps &amp; as written here)

```mermaid
gantt
  title Plan #amp; budget
  dateFormat YYYY-MM-DD
  section Raw &amp; kept
  Design #amp; build : 2024-01-01, 3d
```

