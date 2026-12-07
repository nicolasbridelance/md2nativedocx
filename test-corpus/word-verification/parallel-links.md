# Second link between two joined nodes

2026-12-07. A further link between two nodes already joined (`B --> C` then `C --> B`) used to be drawn on
the first one's line, reading as one double-headed arrow. It now leaves and enters by the same side of its
two boxes and goes round along a lane beside them (`bentConnector3`, as Office draws it). Open in Word:
every link is its own line, and each one follows when a box is moved.

## Loop back, top to bottom

```mermaid
flowchart TD
    A[Start] --> B[Draft]
    B --> C{Review}
    C -->|rework| B
    C -->|approved| D[Publish]
```

## Same link twice, left to right

```mermaid
flowchart LR
    A[Client] -->|request| B[Server]
    B -->|response| A
    B --> C[(Database)]
```

## Three links between the same two nodes

```mermaid
flowchart TD
    P[Producer] -->|event| Q[Queue]
    Q -->|ack| P
    Q -->|nack| P
```

## A neighbour where the lane would run

```mermaid
flowchart TD
    A[Order] --> B[Pack]
    A --> X[Invoice]
    B --> C[Ship]
    X --> C
    C -->|returned| B
```
