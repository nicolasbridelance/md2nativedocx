---
title: Ouverture du service en ligne
lang: fr-FR
revision-author: Camille Laurent
revision-date: 2026-12-16
lof: true
lot: true
---

# Le circuit d'une demande

Chaque demande passe par trois étapes, décrites à la @fig:circuit. Leur durée
{~~ moyenne ~> médiane ~~} figure au @tbl:durees{++, mesurée sur le dernier trimestre++}.

```{.mermaid #fig:circuit caption="Le circuit d'une demande"}
flowchart LR
  A[Demande reçue] --> B{Complète ?}
  B -->|oui| C[Traitement]
  B -->|non| D[Relance du client]
  D --> A
  C --> E[Réponse envoyée]
```

| Étape | Durée | Responsable |
|---|---:|---|
| Vérification | 1 j | Accueil |
| Traitement | 3 j | Service instructeur |
| Réponse | 1 j | Accueil |

: Durées par étape {#tbl:durees}

> [!IMPORTANT] Délai garanti
> Une demande complète reçoit sa réponse en {--sept--}{++cinq++} jours ouvrés au plus.

{==La relance automatique==}{>>À valider avec le service juridique avant l'ouverture.<<} part
au bout de deux jours sans réponse du client.

# La charge prévue

La @fig:charge montre la répartition des demandes attendues sur l'année.

```{.mermaid #fig:charge caption="Demandes attendues par canal"}
pie showData
  "Site" : 55
  "Téléphone" : 25
  "Guichet" : 20
```
