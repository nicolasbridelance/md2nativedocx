---
title: Callouts
lang: fr-FR
---

# Encadrés

Un paragraphe avant les encadrés, pour voir l'espace au-dessus.

> [!NOTE]
> Une remarque de GitHub, avec du **gras** et un [lien](https://example.com).

> [!TIP]
> Un conseil sur deux paragraphes.
>
> Le second paragraphe.

> [!IMPORTANT]
> Une liste dans l'encadré :
>
> - premier point
> - second point
>   - point imbriqué
>
> 1. étape une
> 2. étape deux

> [!WARNING]
> Du code dans l'encadré :
>
> ```bash
> rm -rf build/
> ```

> [!CAUTION]
> Un tableau à la fin de l'encadré :
>
> | Colonne | Valeur |
> |---|---|
> | a | 1 |

Un paragraphe entre deux encadrés.

> [!info] Titre choisi, avec *italique*
> Un callout d'Obsidian avec son propre titre.

> [!bug]- Replié dans Obsidian
> Le repli n'existe pas dans Word : le contenu est affiché.

> [!question]
> Deux encadrés qui se suivent, sans paragraphe entre eux.

> [!danger]
> Un encadré « danger », de la famille « attention ».

::: {.callout-tip title="Encadré Quarto"}
Un encadré de Quarto avec `title=`.
:::

::: {.callout-warning}
## Titre en en-tête
Un encadré de Quarto dont le titre est un en-tête.
:::

::: note
Un bloc `::: note` de Pandoc.
:::

> [!NOTE]
> Un encadré qui en contient un autre :
>
> > [!WARNING]
> > L'encadré intérieur.

> [!unknown]
> Un mot-clé inconnu : reste une citation.

> Une citation ordinaire.

```mermaid
flowchart LR
  A --> B
```

> [!TIP]
> Un diagramme dans un encadré :
>
> ```mermaid
> flowchart LR
>   C[Entrée] --> D[Sortie]
> ```

Fin du document.
