# ADR 0014 — Lire du contenu Word (Word → Markdown) : limites de sécurité

- **Statut :** **Accepté** (2026-12-05). Le mainteneur a délégué les décisions à l'agent (« prends les
  décisions nécessaires pour la sécurité, en expliquant les choix, pas d'échec silencieux ; l'utilisateur
  peut passer outre une limite par un choix explicite, et par défaut on ne fait rien de non sûr »).
- **Lié :** `AGENTS.md` règle 7 et tableau de sécurité ; ADR 0008 §4 (convertisseur inverse) ;
  `docs/specs/UX_SPEC.md` §2.13 (lot 2) ; code : `packages/web/src/word-markdown.mjs`.

## Contexte

Le mainteneur veut que l'add-in Word sorte avec un retour vers le Markdown (lot 2 avancé au premier
lancement public). C'est la première fois que le projet lit un document Word qu'il n'a pas écrit, ce
que la règle 7 interdisait « jusqu'à ce qu'une décision séparée fixe des plafonds de taille
décompressée et de taux ». Cette décision-là, c'est cet ADR.

Le chemin choisi (essai du 2026-12-05) : `getOoxml()` rend la sélection en *flat OPC* (un seul document
XML, chaque partie en ligne, les images en base64) ; l'add-in en refait une archive `.docx` et la donne
au `pandoc.wasm` déjà chargé dans le volet (`docx → json`), nettoie l'arbre, puis le fait écrire en
GFM. Sur un document de test (titres, gras, italique, code, liens, listes imbriquées, tableau,
citation, note de bas de page), tout passe ; la première conversion prend ~10 s (compilation du
WebAssembly), les suivantes 0,2 à 0,7 s.

## Principes

1. **Par défaut, rien de non sûr.** Une limite atteinte arrête la conversion.
2. **Jamais d'échec silencieux.** Chaque refus dit quelle limite, la taille mesurée, pourquoi la limite
   existe, et s'il est possible de passer outre. Chaque élément retiré en route (lien, image, dessin)
   est compté et affiché dans le bilan.
3. **Passer outre est un choix explicite de la personne, à chaque fois**, jamais un réglage mémorisé
   ni une valeur par défaut, et seulement pour les limites qui protègent des *ressources* (temps,
   mémoire). Les refus qui protègent de *code ou de données hostiles* n'ont pas de dérogation : aucun
   document légitime n'en a besoin.

## Décisions

### A. Contenu Word lu par l'add-in (la sélection ou le document ouvert)

| Contrôle | Valeur | Dérogation | Pourquoi |
|---|---|---|---|
| Taille du flat OPC | au-delà de **50 Mo** : demander | **Oui** : bouton « Convertir quand même », pour cette conversion seulement | Pandoc tient tout le document en mémoire, plusieurs fois (XML, archive, arbre JSON). Un rapport de 300 pages sans image pèse quelques Mo ; 50 Mo se rencontre surtout avec beaucoup d'images. Le risque est un volet figé, pas une fuite : la personne peut l'accepter. |
| Taille du flat OPC | au-delà de **200 Mo** : refuser | **Non** | Dans la vue web de Word, quelques centaines de Mo multipliés par les copies successives peuvent faire tomber le volet et perdre le travail en cours. Conseil affiché : convertir une partie de la sélection à la fois. |
| Déclaration `<!DOCTYPE` ou `<!ENTITY` | refus | **Non** | Règle 5 (XXE). Word n'en écrit jamais : leur présence veut dire que le contenu n'est pas ce que Word a produit. |
| Nom de partie | `/chemin` simple, sans `..`, `.`, `\`, `//` | **Non** | Le nom devient une entrée d'archive : un nom qui sort du paquet est une traversée de chemin. Word ne nomme jamais une partie ainsi. |
| Nombre de parties | **10 000** au plus | **Non** | Même plafond que le lecteur ZIP du projet ; un document réel en a quelques dizaines. |
| Données binaires | base64 strict | **Non** | Autre chose n'est pas ce que Word écrit. |

**Pas de taux de compression à plafonner ici, et c'est voulu :** l'archive donnée à Pandoc est construite
par l'add-in, ses entrées *stockées* (non compressées). Pandoc n'a rien à décompresser au-delà des
octets que Word a donnés, déjà mesurés. La bombe ZIP ne peut pas venir de ce chemin.

**Pandoc lui-même :** il tourne dans `pandoc.wasm` (ADR du convertisseur navigateur) : pas de réseau, pas
de fichier hors de son système de fichiers en mémoire. Une image liée par URL (`TargetMode="External"`)
n'est donc jamais chargée ; de toute façon les images ne sont pas reprises (ci-dessous).

**Ce que le Markdown produit ne contient pas**, parce qu'il sera affiché ailleurs (GitHub, un wiki, un
outil d'IA) où il pourrait s'exécuter :

| Élément | Traitement | Signalé |
|---|---|---|
| Lien dont le schéma n'est pas `http`, `https`, `mailto`, `tel` (`javascript:`, `data:`, `vbscript:`, `file:`…) ; relatif ou `#ancre` gardé | le texte reste, la cible disparaît | oui, compté |
| HTML brut | jamais écrit (`gfm-raw_html`), sauf `<br>` entre les lignes d'une cellule de tableau : une balise fixe écrite par le projet, jamais un texte venu du document (un « <br> » tapé dans Word est échappé). Accord du mainteneur, 2026-12-28 | — (rien de visible ne se perd) |
| Image | remplacée par `[image: texte de remplacement]` (le fichier n'existe pas à côté du Markdown) ; un fichier à côté du Markdown quand l'appelant en écrit (§C, 2026-12-13) | oui, compté |
| Dessin que Pandoc ne lit pas (formes, SmartArt, graphique) | remplacé à sa place par `[drawing: texte de remplacement]` | oui, compté |
| SmartArt écrit par le projet (URN `urn:md2nativedocx/smartart-layout/…`) | bloc ```` ```mermaid ```` à sa place, lu dans sa partie de données (`packages/web/src/word-smartart.mjs`) | non : rien de ce qu'il montre ne se perd |
| Graphique en secteurs, barres groupées, courbes ou radar (le nôtre ou celui de Word) | bloc ```` ```mermaid ```` (`pie`, `xychart-beta`, `radar-beta`) à sa place, lu dans le cache de sa partie graphique (`packages/web/src/word-chart.mjs`) | non : seule la mise en forme, que Mermaid ne porte pas, se perd |
| Canevas de formes dont au moins un connecteur est attaché à deux formes (notre flowchart, retouché ou non, ou celui fait dans Word) | bloc ```` ```mermaid ```` `flowchart` à sa place (`packages/web/src/word-flowchart.mjs`) | les flèches à l'extrémité libre et les libellés sans flèche, non repris : oui, comptés (ADR 0015 D3, 2026-12-12). Le reste, non : seules la mise en page et les formes sans syntaxe Mermaid (un rectangle) changent |
| Modification suivie, commentaire, surlignage | CriticMarkup à sa place (`{++ ++}`, `{-- --}`, `{~~ ~> ~~}`, `{== ==}{>> <<}`), lu avec `track-changes: all` (`packages/web/src/word-critic.mjs`, 2026-12-08) ; avant, Pandoc acceptait les modifications et perdait les commentaires sans le dire | oui, compté ; l'auteur et la date ne sont pas écrits |
| Tableau au style d'encadré du projet (`Callout Note`… du `reference.docx`) | alerte GitHub `> [!NOTE]` à sa place, `> [!NOTE] Titre` si le titre n'est pas celui par défaut (`packages/web/src/word-callouts.mjs`, 2026-12-08) ; le titre passe par l'écrivain de Pandoc, jamais en Markdown brut | non : seul le mot-clé d'origine (`info`, `danger`…) devient celui de sa famille |
| Légende numérotée et renvoi du projet (signets `_Ref_md2n_N`) | légende d'un diagramme dans son bloc, d'un tableau en `: … {#tbl:x}`, renvois en `@fig:x` (`packages/web/src/word-crossrefs.mjs`, 2026-12-08) ; étiquette d'origine, gardée dans le nom de signets masqués `_md2nName_…` (chiffres hexadécimaux, validée à la lecture, 2026-12-31), sinon tirée de la légende | non |

Palier 2 (2026-12-06) : nos SmartArt redeviennent du Mermaid. La partie de données est trouvée par
`r:dm` et les relations du document (aucune relation `External` suivie), lue avec les mêmes expressions
que le reste du module (aucun DTD : refusé plus haut) ; chaque texte est échappé en entités Mermaid
(`#quot;`, `#58;`…) là où il fermerait un libellé ou une instruction, pour qu'un libellé ne devienne jamais
de la syntaxe.

Palier 2, graphiques (2026-12-06) : la partie graphique est trouvée par le `r:id` de `c:chart` et les relations
du document, du type `…/chart` seulement (aucune relation `External` suivie). Les valeurs viennent du cache
(`c:strCache`, `c:numCache`) que Word tient à jour, **jamais du classeur intégré** (`word/embeddings/*.xlsx`) :
c'est une archive compressée, et la lire demanderait de décompresser un contenu étranger, ce que le §A exclut.
Un nombre est réécrit comme Mermaid le lit (sans exposant) ; un nombre de points annoncé au-delà de 10 000 est
ignoré. Tout graphique que Mermaid ne redessine pas fidèlement reste `[drawing: …]`, compté.

Palier 2, formes et connecteurs (2026-12-06) : un canevas (`wpc:wpc`, ou le `v:group` que Word donne en mode de
compatibilité) dont au moins un connecteur est attaché à deux de ses formes redevient un `flowchart`. Les extrémités
viennent de `a:stCxn`/`a:endCxn`, ou en VML des règles de connecteurs de la partie `word/settings.xml` (`o:r`),
qui désignent les formes par leur nom : un nom ambigu dans le canevas (forme dupliquée),
une image, un groupe ou un trait libre dans le canevas, et le canevas reste `[drawing: …]`, compté. L'id d'un
nœud vient du `name` de sa forme, où le core écrit l'id Mermaid depuis le 2026-12-06 (spec 04 §5.2), accepté
seulement s'il est un identifiant sûr (lettres, chiffres, `_`, pas un mot réservé de Mermaid ni d'objet
JavaScript), sinon `n1`, `n2`… ; chaque texte est échappé en entités Mermaid comme pour les SmartArt. Au plus
2 000 éléments par canevas.

### B. Un fichier `.docx` ouvert depuis le disque (CLI, VS Code et site : construit le 2026-12-09)

Décidé avant le code, pour que la règle soit connue. Construit dans le CLI le 2026-12-09
(`packages/cli/src/word/docx-file.mjs`, lecteur ZIP propre au projet ; `md2nativedocx doc.docx -o doc.md`,
`docxToMarkdown()`), puis le moteur de l'add-in, déplacé dans `packages/cli/src/word/` pour servir aux deux.
Le même jour, le site : un `.docx` ouvert ou déposé sur la page est lu par **le même lecteur**, sans aucune
API propre à une plateforme ; seule la décompression change, injectée par l'appelant : `zlib` avec
`maxOutputLength` dans Node (`docx-file-node.mjs`), `DecompressionStream('deflate-raw')` dans le worker du site
(`streamInflater`), qui compte morceau par morceau et annule le flux dès la limite passée. Dans les deux cas
l'arrêt a lieu pendant la décompression, et les tests passent chaque cas aux deux. Le site refuse aussi, sans
le charger, un fichier dont la taille dépasse déjà 200 Mo.

- l'archive est lue par le lecteur ZIP du projet, qui **compte les octets réellement décompressés**
  pendant la décompression et s'arrête à la limite : la taille annoncée dans l'en-tête peut mentir,
  le taux de compression n'a alors plus besoin d'un plafond à part, puisque le total est borné ;
- au-delà de **50 Mo** décompressés au total : demander (site : bouton « L'ouvrir quand même » ; CLI : option
  `--allow-large-input`, refus sinon avec un message qui la nomme) ; au-delà de **200 Mo** : refuser ;
- 10 000 entrées au plus ; ZIP64, chiffrement, archive multi-volume : refusés (déjà le cas) ;
- puis exactement le même chemin que A (flat OPC, mêmes contrôles et même nettoyage).

### C. Les images, écrites à côté du Markdown (CLI, VS Code et site, 2026-12-13)

Le CLI et VS Code ont un dossier où écrire, ce que l'add-in n'a pas (son presse-papiers ne porte que du texte) :
les images du document deviennent des fichiers dans `<document>-images/`, et le Markdown les nomme
(`packages/cli/src/word/word-pictures.mjs`, `packages/cli/src/pictureFolder.mjs`). L'add-in et la fusion
(ADR 0015) gardent `[image: …]`.

Le site (même jour) n'écrit pas sur le disque : les images restent dans l'onglet, et la personne enregistre un
`.zip` qui contient le Markdown et le même dossier. Mêmes contrôles, même code (`namedPictures`). Elles servent
aussi à reconvertir ce Markdown sur la page.

| Contrôle | Valeur | Pourquoi |
|---|---|---|
| Format | PNG, JPEG, GIF, WebP, BMP, **reconnus à leurs premiers octets**, jamais au nom ni au type annoncé ; tout autre (SVG, EMF, WMF, TIFF, un exécutable renommé) reste `[image: …]`, compté | Un SVG peut porter un script ; les autres ne s'affichent dans aucun lecteur de Markdown. Pour un SVG inséré dans Word, le PNG que Word garde à côté est pris. |
| Nom du fichier | donné par le projet (`image-1.png`) | Rien du document ne nomme un fichier sur le disque : ni traversée de chemin, ni nom réservé de Windows. |
| Fichier déjà là | jamais remplacé : repris s'il a les mêmes octets, sinon le numéro suivant | L'image a pu être retouchée, ou venir d'ailleurs. |
| Image liée (`r:link`, hors du document) | jamais chargée, `[image: …]`, comptée (avant, Pandoc la perdait sans le dire) | Règle 3, et aucun accès réseau ou disque demandé par le document. |
| Taille | aucune limite de plus : les octets sont ceux déjà comptés par §B | |

### D. Ce que Word met dans le presse-papiers (site et VS Code, 2026-12-13)

« Coller du Word en Markdown » : un navigateur et VS Code ne donnent pas le flat OPC, seulement le **HTML** de Word.
Il est lu par `packages/cli/src/word/word-html.mjs` (réécriture), puis `word-clipboard.mjs` (Pandoc `html → json`,
puis les passes de A). Cette entrée est plus exposée que A : n'importe quelle page web peut mettre dans le
presse-papiers un HTML qui se dit écrit par Word.

| Contrôle | Valeur | Pourquoi |
|---|---|---|
| Taille | au-delà de **50 Mo** : refusé, sans dérogation ; le texte brut est collé | Rien n'est perdu : le document lui-même reste lisible par B. |
| Contenu | **réécrit depuis une liste fermée** d'éléments, avec des attributs que le projet écrit lui-même (sauf la cible d'un lien, contrôlée comme en A) | Scripts, styles, cadres, objets, gestionnaires d'événements n'ont aucun chemin de sortie. Pandoc ne voit jamais le HTML d'origine. |
| Temps | 200 éléments ouverts au plus, aucune expression dont le coût croît au carré de la longueur (testé) | Un HTML fait pour cela figeait le lecteur plus de 20 s, donc les extensions de VS Code. |
| Images et fichiers nommés (`file:`, partages réseau, URL) | jamais ouverts : `[image: …]`, comptées | Aucune lecture, aucun accès réseau demandé par le presse-papiers. |
| Texte masqué dans Word | laissé de côté | La personne qui colle ne le voit pas. |
| Équations | leur OMML seul (éléments `m:` et `m:val`), dans un `.docx` fabriqué ici | Même lecteur Pandoc que pour un document. |
| Pandoc | `--sandbox` dans VS Code ; `pandoc.wasm` sur le site | Comme en A et B. |

**Excel et PowerPoint (2026-12-19).** Le même lecteur prend aussi leur HTML, sous les mêmes contrôles et sans en changer
aucun : même limite de taille, même liste fermée, mêmes bornes de temps, aucun fichier ni adresse ouvert. Excel donne un
tableau dont la première ligne est l'en-tête ; une colonne trop étroite y montre `###`, et la valeur vient alors du texte
brut du presse-papiers. PowerPoint donne des paragraphes, leur puce écrite en texte et leur niveau en classe.

**Réponse d'un assistant IA, et toute page (2026-12-29, accord du mainteneur ; le site, puis VS Code et le volet Word le même jour).** « Copier la réponse » de
ChatGPT sans compte donne un texte brut sans titres, tableau ni clôtures, et un HTML complet. Le même lecteur prend donc aussi
le HTML d'une page, quand il a un titre, un tableau ou un code Mermaid ou PlantUML **et** que le texte brut n'est pas déjà du
Markdown. Mêmes contrôles, sans en changer aucun. Ce que la liste fermée gagne : la langue d'un bloc de code (un mot,
validé) et le TeX d'une équation (l'annotation `application/x-tex` de son MathML), qui ne passe jamais par le HTML donné
à Pandoc. Gemini donne du
Markdown, mais ses sous-listes y perdent leur retrait : quand le HTML a une liste dans une autre et que le texte brut n'en a
aucune en retrait, c'est le HTML qui est lu, et le TeX vient alors de son attribut `data-math`, par le même chemin.
Copilot copie son code en une `div` par ligne, sans langage : ces lignes redeviennent un bloc de code, dit Mermaid ou
PlantUML d'après son début. Ses formules en ligne restent en TeX dans le texte (`(\frac{a}{b})`, `$…$`) : elles sont
reconnues à leurs commandes, avec une longueur et un nombre d'essais bornés, et suivent le même chemin. Un `# ` du texte brut
ne prouve plus qu'il est du Markdown si les titres du HTML y sont nus.
Les boutons et ce qui est marqué `aria-hidden` sont laissés de côté. Le gras que ChatGPT ne met que dans ses
classes CSS est perdu.

Le collage ordinaire n'attend jamais : le site colle le texte brut puis le remplace (Ctrl+Z le remet) ; dans VS Code,
Ctrl+V reste du texte brut et le Markdown se choisit.

## Conséquences

- `AGENTS.md` : la règle 7 permet désormais de lire le contenu Word dans les conditions de cet ADR ; la
  ligne « Zip bomb » du tableau de sécurité y renvoie, et une ligne nouvelle décrit A.
- Le volet de l'add-in affiche chaque refus avec sa raison ; pour la limite de 50 Mo, le bouton de
  dérogation, une conversion à la fois.
- Changer une valeur de cet ADR, ou ajouter une dérogation à une ligne « Non », reste une escalade.
