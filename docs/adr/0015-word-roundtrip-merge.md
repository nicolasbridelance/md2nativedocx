# ADR 0015 — Aller-retour complet : fusionner les retouches de Word dans le Markdown d'origine

- **Statut :** **Accepté** (2026-12-12, D1 à D5 selon les recommandations). Toutes faites (D4 le 2026-12-13), tableaux à grille compris.
- **Lié :** `docs/specs/03-v3-human-editing-roundtrip-spec.md`, `TODO.md` §5.4, ADR 0014 (lecture de Word),
  mesures : `docs/adr/spikes/spike-v3-word-roundtrip/README.md`.

## Contexte

Une personne convertit `notes.md`, un collègue retouche le `.docx` dans Word, et il faut reporter ces
retouches dans `notes.md`. Le retour actuel (ADR 0014) écrit un **nouveau** Markdown : sur le manuel, 1268
lignes au lieu de 1952, sans les commentaires ni la mise en page de l'auteur, et 4 blocs Mermaid pour 35 diagrammes.

## Décision

**Fusion à trois voies, normalisée par notre propre chaîne.**

1. `base` : le `.md` d'origine. `base'` : ce même `.md` converti puis relu. `leur` : le `.docx` retouché, relu.
2. `diff(base', leur)` ne contient que les retouches humaines. Mesuré : un enregistrement par Word sans
   retouche ne change que `:---` en `---`, à normaliser avant de comparer.
3. Un bloc inchangé garde la source d'origine, au caractère près. Un bloc de prose changé prend la version
   de Word. Un flowchart changé reçoit la plus petite modification de son Mermaid (renommer, recolorer,
   ajouter, supprimer), les nœuds étant retrouvés par leur id.
4. Ce qui ne se fusionne pas sûrement est **signalé, jamais perdu en silence**. En particulier, une retouche
   dans un diagramme que le lecteur ne sait pas relire (séquence, classes…) : `base'` et `leur` valent tous deux
   `[drawing: …]`, il faut donc comparer aussi le texte des formes et avertir si elles diffèrent.
5. Le `.md` d'origine n'est jamais écrasé : la fusion sort dans un nouveau fichier.

Pas de LLM dans cette première version (spec §9) : tout ce qui précède est déterministe.

## Décisions prises

| # | Question | Décision |
|---|---|---|
| D1 | La surface publique | `md2nativedocx retouche.docx --merge-into notes.md -o notes-fusion.md` dans la CLI, puis VS Code (clic droit sur le `.docx`, résultat montré en comparaison) |
| D2 | Nommer chaque libellé d'après sa flèche (`check--pack label` au lieu de `EdgeLabel`) | **Oui.** Le contrat de sortie du core change (nom d'un objet, invisible dans la page). C'est la seule façon sûre de savoir à quelle flèche appartenait un libellé après une suppression. |
| D3 | Accepter au retour un bout de flèche libre ou un libellé orphelin | **Oui**, si le canevas a au moins une flèche attachée : la flèche ou le libellé tombe, avec un avertissement. Corrige aussi le retour actuel, où supprimer une boîte fait perdre tout le diagramme. Après D2. |
| D4 | SmartArt dans un document destiné à l'aller-retour | Des formes : un SmartArt perd les ids et les libellés de flèches. Une option à la conversion, pas un changement du défaut. |
| D5 | Conversion faite avec une autre version ou d'autres réglages | `base'` est refait avec la version et les réglages du moment. Si l'écart est anormal (trop de blocs changés), prévenir au lieu de fusionner. |

## Fait : D2 et D3 (2026-12-12)

- D2 : le libellé de `check--pack` s'appelle `check--pack label`. Un nom ne désigne sa flèche que s'il est seul à le
  porter : une seconde flèche entre les mêmes boîtes s'appelle donc `A--B (2)`, son libellé `A--B (2) label`.
- D3 : `packages/cli/src/word/word-flowchart.mjs`, champ `looseEnds` du rapport. Les documents écrits avant
  gardent la lecture par position (`EdgeLabel`) : un libellé orphelin peut encore s'y coller à la flèche d'avant.
- Vérifié dans Word 16 : les huit retouches du spike reviennent exactement, ainsi que la suppression d'une flèche
  parallèle, d'une boîte portant une boucle et du contenu d'un sous-graphe, en DrawingML comme en VML.

## Fait : la fusion, D1 et D5 (2026-12-12)

`packages/cli/src/merge/`, `--merge-into` dans la CLI, commande et comparaison dans VS Code.

- **Relier un bloc à ses lignes :** le `.md` est converti une seconde fois avec un paragraphe repère entre ses blocs.
  Là où les repères changent la lecture, les blocs sont réunis.
- **Comparer les dessins :** chacun est un jeton dans le texte, apparié d'un document à l'autre ; sa source, avec toutes
  ses couleurs, est comparée à part. Un dessin illisible est comparé par ses textes.
- **Vérification finale :** le résultat est reconverti, relu et comparé au `.docx` ; tout écart restant est signalé. Si
  le texte tapé dans Word fait référence à une image ou une bibliographie nouvelle, cette reconversion se fait
  en `--sandbox`, avec un avertissement : elle n'a pas été demandée, elle ne doit rien lire de ce qu'un tiers a écrit.
- **D5 :** refus quand moins de la moitié des blocs du `.md` se retrouvent dans le document.
- **Vérifié dans Word 16 :** les huit retouches du spike, exactes ; dix autres séries sur un document riche (citation, notes,
  tableau, légende, suivi des modifications, commentaire, SmartArt, bloc déplacé) ; le manuel (1952 lignes) enregistré par Word
  sans retouche, rendu identique, sans avertissement. Pandoc 3.14 et 3.1.3.

## Fait : D4 (2026-12-13)

`--no-smartart` dans la CLI (`MD2NATIVEDOCX_ENABLE_SMARTART=0`), réglage `smartArt.enabled` déjà présent dans VS Code ; le
défaut ne change pas. Quand une retouche d'un flowchart en SmartArt ne peut pas être reportée, la fusion recommande
l'option. Mesuré : boîtes et libellés renommés, boîte ajoutée, insérée
ou supprimée reviennent aussi d'un SmartArt ; il se trompe de boîte quand un renommage voisine un ajout. L'option ne vaut que pour les flowcharts : les autres types en formes ne se relisent pas.

## Fait : les tableaux à grille (2026-12-13)

Un diagramme ne tient dans un tableau Markdown que sous la forme *grid table* (`+---+---+`), où chaque colonne est une position sur
la ligne. Une retouche de texte y décalait donc les bordures et cassait le tableau (signalé, mais faux, dans les versions 0.23.0 et 0.23.1 de l'extension).
`grid-table.mjs` démonte le tableau en cellules et ne redessine que ce qui change ; `table-merge.mjs` apparie les lignes
et fusionne chaque cellule comme un texte, son diagramme compris. Le lecteur marque, pour la fusion seulement, où étaient les
paragraphes et les puces d'une cellule. Un texte trop long est replié dans sa colonne ; du code trop long élargit la
colonne, ce qui est dit (sa part de la page change). Vérifié dans Word 16 : boîte renommée ou supprimée, texte, paragraphe, puce,
ligne ajoutée ou supprimée, tous exacts.

## Fait : les colonnes, et les tableaux à barres par cellule (2026-12-13)

Un tableau à barres (`| a | b |`) était fusionné comme un texte : une colonne changée laissait l'alignement à sa place, sans le
dire, et pouvait donner des lignes de longueurs différentes. `pipe-table.mjs` le démonte en cellules, et il suit le même chemin que
les tableaux à grille. Une colonne est reconnue à son contenu identique, où qu'elle soit allée, puis à son en-tête, puis à sa
ressemblance ; son alignement et ses diagrammes la suivent. Les lignes sont ensuite appariées sur les colonnes communes. Les
cellules fusionnées ou scindées dans Word sont signalées. Vérifié dans Word 16 (colonne supprimée, insérée, ajoutée au bout,
coupée-collée, dans les deux sortes de tableaux) ; sur le manuel, par édition du XML, colonnes échangées dans tous les tableaux :
tout revient, les 32 diagrammes compris.

## Fait : l'en-tête et le pied de page (2026-12-27)

Un texte d'en-tête ou de pied, ou un numéro de page, changé dans Word est reporté dans l'en-tête YAML quand il y tient sur une
ligne ; sinon (textes à gauche et à droite, logo, plusieurs lignes) il est signalé. Un en-tête que le Markdown ne demande pas est
signalé, pas ajouté : il peut venir du modèle ou d'un réglage, que la fusion ne connaît pas.

## Fait : les cellules fusionnées (2026-12-29)

`span-table.mjs` lit un tableau à grille aux cellules fusionnées en suivant ses bordures, et le rend sous la même forme que les
autres : le texte d'une cellule fusionnée est à sa première place, les places qu'elle couvre sont vides. Le lecteur marque, pour la
fusion seulement, combien de colonnes et de lignes chaque cellule couvre. Le tableau prend la forme qu'il a dans Word : texte
retouché, ligne ou colonne ajoutée ou supprimée, cellules fusionnées ou scindées, y compris dans un tableau qui n'en avait pas.
Vérifié dans Word 16 (texte d'une cellule fusionnée, ligne insérée, cellules fusionnées en largeur et en hauteur). Gardés tels quels
et signalés : une cellule fusionnée entre l'en-tête et le corps, des bordures qui ne s'alignent pas.

## Fait : séquence, classes, états et ER (2026-12-29)

Chaque forme porte le nom de l'élément qu'elle dessine (`Order: class`, `3: message`, `2: relation label` ;
`packages/core/src/translator/shape-names.ts`), que Word garde. `element-edit.mjs` compare les deux dessins élément par élément et écrit
chaque retouche à sa place (`element-scan.mjs`) : textes, membres de classe et attributs changés, ajoutés ou supprimés, message, relation,
transition ou note supprimés. Après chaque modification, la source est relue par `core` : si autre chose a changé, elle est annulée et
signalée. Mermaid seulement ; une flèche sans texte supprimée, invisible jusque-là, est maintenant vue. Pas encore essayé dans Word.

## Fait : les boîtes et les flèches ajoutées (2026-12-31)

`element-add.mjs`, pour les classes, les états et l'ER, en Mermaid et en PlantUML : une boîte encadrée devient une déclaration à la fin du
diagramme, avec un identifiant tiré de son texte ; une flèche attachée aux deux bouts, une transition ou une relation. Ce projet n'attache
aucune ligne de ces dessins : une ligne attachée vient donc de la personne et dit ce qu'elle relie. Le cadre d'une boîte est reconnu à ce
qu'il contient, pas à son nom. Signalés seulement : une flèche dans un ER (pas de cardinalité à lire), entre
états une ligne sans pointe ou à deux pointes, une ligne attachée à un seul bout ou au cadre d'un état composite.
Boîte vérifiée dans Word 16 (`edits.md`, quatre cas) ; flèche vérifiée sur du XML seulement, Word refusant de l'attacher par automatisation.

## Fait : les messages et les participants ajoutés à une séquence (2027-01-01)

`sequence-add.mjs`. Word n'attache rien à une ligne de vie : une flèche dit ce qu'elle relie par sa place. Toutes nos flèches de séquence
sont nommées et nos autres lignes n'ont pas de pointe ; une flèche à pointe sans nom vient donc de la personne. Ses bouts doivent tomber sur
deux lignes de vie, et sa hauteur entre deux éléments voisins de la source (message, note, ouverture, séparateur ou fin de bloc) ; le texte
posé juste au-dessus est le sien. Une boîte encadrée à droite des têtes est un participant, déclaré avant ce qui le cite. Chaque ajout est
gardé si la source relue est l'ancienne plus ce seul élément, à cette place.
Signalés seulement : un bout loin d'une ligne de vie, une flèche sans pointe, une place voisine d'une activation, d'un `create` ou d'un
`destroy` (aucune forme ne la situe), un participant entre deux autres.
Vérifié dans Word 16 (`edits.md`, trois cas) et en insérant une flèche dans chaque intervalle des diagrammes de séquence du dépôt et des
exemples officiels : 610 essais, 481 reportés, 129 signalés, aucun faux.

## Fait : les classes, les états et les entités supprimés (2027-01-01)

Une boîte est supprimée quand plus aucun de ses textes ni son cadre ne sont dessinés ; un cadre resté vide est un texte effacé. Partent avec
elle sa déclaration, son corps et les lignes qui ne parlent que d'elle (`Line : +qty`, `style Line`, son nom dans `class A,Line hot`) ; un
état composite, une fois ceux qu'il contient supprimés. Ses flèches et ses notes doivent l'être aussi dans Word : s'il en reste une, la
boîte est gardée et la raison est dite, car rien n'attache une ligne de ces dessins et on ne choisit pas à la place de la personne.
Une flèche, un message ou une note supprimés dont la ligne était seule à nommer une boîte, ou à lui donner sa place, laissent la déclaration
de cette boîte (`class Product`).
Signalés seulement : un participant de séquence supprimé, une ligne qui dit plus (`class B extends A`). Un espace de noms vidé, ou une région d'état
vidée, n'est plus dessiné comme dans Word, et un diagramme sans plus aucune boîte n'est plus dessiné du tout : celui de l'auteur est alors gardé et c'est dit.
Vérifié dans Word 16 (`edits.md`, quatre cas) et en supprimant avec ses liens chaque boîte des diagrammes de classes, d'états et ER du dépôt
(huit au plus par diagramme) : tout ce qui est reporté redonne le dessin de Word, sauf ces trois derniers cas.

## Fait : les mêmes en PlantUML (2026-12-31)

`parsePlantUml()` (dans `@md2nativedocx/core/internals` depuis le 2026-12-31), lit les quatre types dans le même modèle que Mermaid et dit
de quelles lignes vient chaque élément (`origins`). `plantuml-scan.mjs` n'a donc qu'à trouver un texte dans sa ligne : pas de seconde
lecture de la grammaire PlantUML, qui aurait pu s'écarter de celle de `core`. La vérification après chaque modification est la même.

- Un texte que PlantUML exécuterait ou ouvrirait (`!include`, `%getenv()`, `<img:…>`, `[[…]]`) n'est jamais écrit : la retouche est signalée.
- Un nom jamais déclaré est déclaré juste avant la ligne qui le cite, sans changer l'ordre des colonnes.
- Signalés seulement : un nom entre guillemets qui est son propre identifiant (`"Le site" -> B`), les champs d'un bloc `json`, un message qui
  ouvre ou ferme une activation, et ce qui l'est déjà en Mermaid.
- Au passage, pour les deux langages : une note de plusieurs lignes dont une est repliée par le dessin garde ses lignes ; une suppression qui
  déplacerait une colonne ou une note est signalée ; une flèche redessinée en plus de segments n'annule plus la retouche.

Vérifié dans Word 16 (`edits.md`, cinq cas, deux enregistrements), et en changeant un à un les 506 textes des 69 diagrammes PlantUML du
dépôt : 498 reportés, 8 signalés, aucun faux. De même pour les suppressions : 134 sur 209 reportées, aucune fausse ; les autres sont
signalées, le plus souvent parce que la ligne est la seule à nommer une boîte, qui disparaîtrait avec elle.

## Limites connues

- Des cellules fusionnées dans Word dans un tableau à barres sont signalées : cette écriture n'en a pas, seul leur texte est repris.
- Un tableau tracé avec des espaces (*simple*, *multiline*) est fusionné comme un texte : ce qui n'y tient pas est signalé.
- Une boîte déplacée dans un autre sous-graphe est signalée : la géométrie ne dit pas si c'était voulu.
- Un diagramme qui n'est pas un flowchart mais dessiné en SmartArt (carte mentale, classes) ne reçoit que les textes renommés.

## Pistes d'origine

- Relier un bloc relu aux lignes du `.md` : Pandoc ne donne pas de positions pour `markdown`. Piste : le
  découpage par sections de l'aperçu (`packages/web/src/preview-sections.mjs`), qui connaît la première ligne de
  chacune, puis un alignement des blocs dans la section.
- Nommer une boîte ajoutée : d'après son texte plutôt que `Rectangle`, le nom donné par Word.

## Conséquences

La lecture reste dans les limites de l'ADR 0014. Aucune dépendance nouvelle. Le premier lot utile, D2 et D3,
améliore le retour existant avant même la fusion.
