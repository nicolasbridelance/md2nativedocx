# Traitement d'une commande

```mermaid
flowchart TB
  A([Commande reçue]) --> B{En stock ?}
  B -->|oui| C[Préparer le colis]
  B -->|non| D[Commander au fournisseur]
  D --> C
  subgraph envoi [Expédition]
    C --> E[Étiqueter]
    E --> F[Remettre au transporteur]
  end
  F --> G([Client livré])
  classDef start fill:#7C3AED,stroke:#5B21B6,color:#FFFFFF
  classDef ask fill:#F59E0B,stroke:#B45309,color:#FFFFFF
  classDef step fill:#EDE9FE,stroke:#7C3AED,color:#2E1065
  class A,G start
  class B ask
  class C,D,E,F step
```
