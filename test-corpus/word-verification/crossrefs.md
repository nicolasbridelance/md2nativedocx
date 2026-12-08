---
title: Légendes et renvois
lang: fr-FR
---

# Légendes et renvois

La @fig:image montre une image, la @fig:flux un diagramme et le @tbl:donnees des chiffres.
@Fig:flux commence une phrase. Le numéro seul : figure [-@fig:flux]. Plusieurs à la fois :
[@fig:image; @fig:flux; @fig:etats]. Un renvoi mêlé : [voir @tbl:donnees, ligne 2].

![Une image ordinaire](assets/sample-image.png){#fig:image width=40%}

```{.mermaid #fig:flux caption="Le flux de **validation**, détaillé au @tbl:donnees"}
flowchart LR
  A[Demande] --> B{Complète ?}
  B -- oui --> C[Traitement]
  B -- non --> D[Relance]
```

| Étape       | Durée | Responsable |
|-------------|------:|-------------|
| Demande     |    1 j | Client     |
| Traitement  |    3 j | Service    |
| Relance     |    2 j | Service    |

: Durées par étape {#tbl:donnees}

```mermaid
%%| label: fig-etats
%%| fig-cap: "Les états d'une demande (syntaxe Quarto)"
stateDiagram-v2
  [*] --> Ouverte
  Ouverte --> Close
  Close --> [*]
```

Un diagramme sans étiquette n'est pas numéroté :

```mermaid
pie title Répartition
  "A" : 2
  "B" : 3
```

Un tableau sans étiquette non plus.

| x | y |
|---|---|
| 1 | 2 |

: Une légende sans numéro

Retour en arrière : la @fig:etats et le @tbl:donnees.
