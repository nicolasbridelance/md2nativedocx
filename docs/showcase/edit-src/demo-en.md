# Order handling

```mermaid
flowchart LR
  stock{In stock?} -->|Yes| pick[Pick]
  pick --> pack[Pack]
  pack --> ship[Ship]
  ship --> done([Delivered])
  stock -->|No| buy[Order parts]
  buy --> done
  classDef test fill:#F59E0B,stroke:#B45309,color:#1F2937
  classDef step fill:#E0E7FF,stroke:#4F46E5,color:#1E1B4B
  classDef move fill:#DB2777,stroke:#9D174D,color:#FFFFFF
  classDef edge fill:#4F46E5,stroke:#3730A3,color:#FFFFFF
  class stock test
  class pick,pack,ship step
  class buy move
  class done edge
  linkStyle default stroke:#4338CA,stroke-width:2px
```
