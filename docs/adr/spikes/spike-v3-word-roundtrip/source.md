---
title: Processus de commande
lang: fr
---

# Introduction

Ce document décrit le **processus** de commande, voir @fig:flux.

```mermaid
%% commentaire de l'auteur
flowchart LR
  order[Passer commande] --> check{En stock ?}
  check -->|oui| pack[Préparer]
  check -->|non| wait[Attendre]
  pack --> ship([Expédier])
```

: Le flux de commande {#fig:flux}

Une liste :

- premier point
- second point avec `code`
