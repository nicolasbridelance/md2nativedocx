---
title: Étude de faisabilité
lang: fr-FR
references:
- id: lamport
  type: book
  author: [{family: Lamport, given: Leslie}]
  title: "LaTeX: A Document Preparation System"
  issued: {date-parts: [[1994]]}
  publisher: Addison-Wesley
- id: knuth
  type: book
  author: [{family: Knuth, given: Donald E.}]
  title: The TeXbook
  issued: {date-parts: [[1984]]}
  publisher: Addison-Wesley
---

# Les coûts

Le coût total suit la formule habituelle[^1], posée dès la première étude [@knuth] :

$$C = \sum_{k=1}^{n} \frac{q_k \, p_k}{(1 + r)^k}$$

| Poste | Année 1 | Année 2 | Variation |
|:------|--------:|--------:|----------:|
| Matériel | 12 000 € | 4 000 € | −67 % |
| Licences | 3 500 € | 3 600 € | +3 % |
| Formation | 2 000 € | 500 € | −75 % |
| **Total** | **17 500 €** | **8 100 €** | **−54 %** |

: Budget sur deux ans

La mise en page suit les principes de @lamport, notamment pour les tableaux.

[^1]: Avec $r$ le taux d'actualisation, $q_k$ et $p_k$ la quantité et le prix de l'année $k$.

# Références
