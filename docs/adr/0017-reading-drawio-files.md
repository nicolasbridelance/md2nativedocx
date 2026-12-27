# ADR 0017 — Lire un fichier `.drawio` : limites de sécurité

- **Statut :** **Accepté** (accord du mainteneur, 2026-12-14 : « sécurise au mieux »). Décidé **avant le code**. Lecteur
  écrit le 2026-12-26 (`packages/core/src/drawio-reader/`), relié au CLI le 2026-12-27 par `renderDrawioFile()`. Étendu le
  2026-12-27 à la couleur du texte des libellés (§B, accord du mainteneur).
- **Lié :** `AGENTS.md`, règles 2, 3 et 5 et tableau de sécurité ; ADR 0014 (lecture de Word), mêmes principes ; `TODO.md` §4.

## Contexte

Un `.drawio` est un fichier XML (`mxfile`) dont chaque page (`diagram`) est soit du XML en clair, soit un texte encodé en
pourcentage, compressé (deflate brut), puis mis en base64. Il vient de l'extérieur et peut être hostile. Ses dangers
propres, au-delà de ceux d'un fichier XML :

- **le contrôle du fichier ne voit pas ce qui est compressé** : une DTD peut se cacher dans une page ;
- la compression permet une bombe, et le format en contient une deuxième (les formes `stencil(…)`, compressées aussi) ;
- les libellés sont du **HTML**, les styles et les libellés peuvent nommer des **URL** (images, polices, liens, actions) ;
- la géométrie, les ids et les parents sont des valeurs libres : nombres infinis, boucles, doublons.

## Principes

Ceux de l'ADR 0014 : rien de non sûr par défaut, jamais d'échec silencieux. **Une différence : aucune limite n'a de
dérogation.** Un diagramme réel reste loin de ces valeurs ; aucune option ne vaut le risque.

## Décisions

### A. Refus : le fichier entier n'est pas lu, et la raison est dite

| Contrôle | Valeur | Pourquoi |
|---|---|---|
| Taille du fichier | **20 Mo**, mesurée avant lecture | Un diagramme pèse quelques centaines de Ko, davantage avec des images intégrées. |
| Total décompressé, toutes pages | **50 Mo**, comptés **pendant** la décompression, qui s'arrête à la limite | Le total étant borné, aucun taux de compression n'a besoin d'un plafond à part (ADR 0014 §B). |
| Encodage | UTF-8 strict, avant et après décompression | En UTF-16, `<!DOCTYPE` échapperait au contrôle suivant. |
| `<!DOCTYPE`, `<!ENTITY` | refus, sur le fichier **et de nouveau sur chaque page décompressée** | Règle 5. draw.io n'en écrit pas. Seules les cinq entités XML et les références numériques à un caractère permis sont lues. |
| Base64, deflate, encodage en pourcentage | stricts ; **un seul niveau** | Une page décompressée doit être un `mxGraphModel` en clair. Jamais de récursion. |
| Racine | `mxfile` ou `mxGraphModel` | Bibliothèques (`mxlibrary`), `.drawio.png` et `.drawio.svg` ne sont pas lus. |
| Pages ; éléments par page ; profondeur XML | **100 ; 2 000 ; 32** | Mémoire, temps, pile. 2 000 est la valeur de l'ADR 0014 pour un canevas. |
| Ids en double, parents en boucle | refus | Résultat ambigu ou boucle infinie. Les ids sont des clés de `Map`, jamais d'objet (`__proto__`). |

### B. Retraits : le diagramme est lu, l'élément est retiré, compté et signalé

| Élément | Traitement |
|---|---|
| Libellé HTML | Réduit à son texte et à une liste fermée de mises en forme (gras, italique, souligné, retour à la ligne, et depuis le 2026-12-27 couleur du texte), réécrites par le projet. La couleur (`<font color>`, `color:`) passe le même contrôle que celles des styles, `rgb(…)` étant lu comme trois nombres ; un texte transparent n'est pas repris. Jamais donné à un navigateur (`innerHTML`, `DOMParser`). 10 000 caractères au plus. |
| Image (URL, `file:`, partage réseau, `data:`, `<img>` d'un libellé), police distante | Jamais ouverte ni reprise ; la forme garde son texte. |
| Lien et action (`link`, `<a href>`, `data:action/json`, `javascript:`) | Jamais émis, quel que soit le schéma (règle 3) ; le texte reste. |
| Forme `stencil(…)` ou inconnue | Jamais décompressée : rectangle. |
| Calque ou élément masqué, métadonnées, infobulles, propriétés personnalisées | Non repris : la personne ne les voit pas dans draw.io, le document ne doit pas les divulguer. |
| Couleur, police, style | Couleur par `hexColor()` seulement ; toute autre valeur comparée à une liste fermée, jamais copiée dans la sortie. |
| Nombre (position, taille, épaisseur) | Fini et borné, sinon valeur par défaut. |

Tout texte gardé est échappé à l'écriture (règle 2) et perd les caractères interdits en XML.

### C. Qui peut faire ouvrir un fichier

- **Seule la personne**, par un choix explicite (argument du CLI, fichier ouvert dans VS Code ou déposé sur le site).
- **Un Markdown n'en fait jamais ouvrir un** : `![](x.drawio)` ne déclenche aucune lecture par ce lecteur.
- **Le serveur MCP ne prend pas de chemin `.drawio`.** L'ajouter serait une nouvelle décision.
- draw.io lui-même n'est jamais lancé. Aucun accès réseau.

### D. Le code

- Lecteur écrit par le projet (CC0), sans dépendance. La décompression est donnée par l'appelant, avec le contrat
  `Inflater` de `docx-file.mjs`, qui s'arrête à la limite ; le même lecteur sert donc Node et le navigateur.
- API publique de `core` (accord du mainteneur, 2026-12-27) : `renderDrawioFile()`, `DrawioRefusedError`, `Inflater`. Le
  modèle lu dans le fichier reste interne.
- « Éléments par page » compte les `mxCell`, comme les éléments d'un canevas dans l'ADR 0014. Le lecteur ajoute une borne plus
  stricte que le tableau : 40 000 éléments XML par page, sans quoi rien ne limiterait les points d'un seul lien.
- Lecture en temps linéaire : aucune expression dont le coût croît au carré de la longueur.
- **Pas de livraison sans** : un test par ligne de A et de B (dont une DTD cachée dans une page compressée et une bombe),
  des tests par propriétés (`fast-check`) sur le fichier et sur les libellés, et zéro erreur de `test:oxml-validate` et
  `test:odf-validate`.

## Conséquences

- `AGENTS.md` : une ligne nouvelle dans le tableau de sécurité.
- L'ordre ne change pas : sortie `.drawio` d'abord, qui ne lit rien et n'est pas concernée ; lecture ensuite.
- Relever une valeur, ajouter une dérogation ou lire un format de plus est une escalade.
