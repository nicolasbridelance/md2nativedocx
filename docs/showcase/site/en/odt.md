---
lang: en-GB
---

# Order processing

```mermaid
flowchart TB
  A([Order received]) --> B{In stock?}
  B -->|yes| C[Pack the parcel]
  B -->|no| D[Order from the supplier]
  D --> C
  subgraph shipping [Shipping]
    C --> E[Label it]
    E --> F[Hand to the carrier]
  end
  F --> G([Delivered])
  classDef start fill:#7C3AED,stroke:#5B21B6,color:#FFFFFF
  classDef ask fill:#F59E0B,stroke:#B45309,color:#FFFFFF
  classDef step fill:#EDE9FE,stroke:#7C3AED,color:#2E1065
  class A,G start
  class B ask
  class C,D,E,F step
```
