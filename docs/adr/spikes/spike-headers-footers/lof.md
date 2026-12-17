---
title: Tables des illustrations
lang: fr-FR
---

# Listes

```{=openxml}
<w:p><w:r><w:t>Table des figures</w:t></w:r></w:p>
<w:p><w:r><w:fldChar w:fldCharType="begin" w:dirty="true"/></w:r><w:r><w:instrText xml:space="preserve"> TOC \h \z \c "Figure" </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>(mettre à jour)</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p>
<w:p><w:r><w:t>Table des tableaux</w:t></w:r></w:p>
<w:p><w:r><w:fldChar w:fldCharType="begin" w:dirty="true"/></w:r><w:r><w:instrText xml:space="preserve"> TOC \h \z \c "Tableau" </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>(mettre à jour)</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p>
```

# Contenu

```{.mermaid #fig:flux caption="Le flux principal"}
flowchart LR
  A --> B
```

```{.mermaid #fig:cycle caption="Le second flux"}
flowchart TD
  C --> D
```

| A | B |
|---|---|
| 1 | 2 |

: Les mesures {#tbl:mesures}

Voir @fig:flux et @tbl:mesures.
