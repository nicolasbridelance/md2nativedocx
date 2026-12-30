---
title: Browser converter smoke test
bibliography: not-read.bib
references:
- id: lamport
  type: book
  author: [{family: Lamport, given: Leslie}]
  title: A Document Preparation System
  issued: {date-parts: [[1986]]}
---

# Un rapport

Texte avec **gras**, une relecture : {++ ajout ++}, {-- retrait --}, {== ce passage ==}{>> À revoir. <<}, une citation [@lamport], et une liste :

- un
- deux

> [!NOTE]
> Une remarque.

| A | B |
|---|---|
| 1 | 2 |

```math
E = \frac{a}{b}
```

Avec \(\alpha\) :

\[ \beta = \frac{c}{d} \]

```latex
\begin{aligned} a &= b \\ c &= d \end{aligned}
```

```latex
\section{Kept as code}
```

```mermaid
flowchart LR
  A[Début] --> B{Choix}
  B -- oui --> C[Fin]
  B -- non --> A
```

```mermaid
sequenceDiagram
  Alice->>Bob: Bonjour
  Bob-->>Alice: Salut
```

```mermaid
pie title Parts
  "A" : 40
  "B" : 60
```

```mermaid
mindmap
  root((Racine))
    Un
    Deux
      Trois
```

```plantuml
class Animal
class Chien
Animal <|-- Chien
```

Fin, avec une formule $E = mc^2$.
