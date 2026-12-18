# Lancement de la version 2.0

Le plan de sortie, écrit en Markdown par un assistant IA et collé tel quel dans Word.

| Étape | Responsable | Date |
|------|------|----|
| Recette | Équipe QA | 12 mars |
| Revue | Produit | 14 mars |
| Mise en ligne | Ops | 17 mars |

```mermaid
flowchart TD
  A[Build] --> B{Tests OK ?}
  B -- oui --> C[Revue]
  C --> D[Mise en ligne]
  B -- non --> A
```

## Amélioration continue

```mermaid
flowchart LR
  P[Planifier] --> F[Faire]
  F --> V[Vérifier]
  V --> G[Agir]
  G --> P
```

## Temps passé sur le document

```mermaid
pie
  "Rédaction" : 45
  "Relecture" : 25
  "Mise en page" : 30
```
