# ADR 0021 — En-têtes, pieds de page et tables des illustrations depuis le Markdown

- **Statut :** **Accepté** (2026-12-17). Les quatre questions ont été tranchées par l'agent, sur délégation explicite
  du mainteneur (« fais au mieux », 2026-12-17) ; réponses et limites dans *Décisions* plus bas. La règle 7
  d'`AGENTS.md` et sa règle ODF sont étendues en conséquence, dans le même changement.
- **Lié :** `AGENTS.md` règles 1, 2, 3 et 7 ; ADR 0013 (ODF), ADR 0014 (lecture de Word : tout ce qui est laissé est
  dit) ; spike `docs/adr/spikes/spike-headers-footers/spike.md` ; `docs/specs/inventaire-fonctions.md` §1.3 ;
  `TODO.md` §5.1.

## Contexte

Un document professionnel attend un en-tête (titre, mention « Confidentiel »), un pied « page X sur Y », souvent une
première page sans numéro, et une table des figures et des tableaux. Aujourd'hui :

- avec un gabarit d'entreprise (`--reference-doc`), Pandoc reprend ses en-têtes et pieds tels quels ;
- sans gabarit, le projet sait seulement mettre un numéro de page centré en pied (champ `PAGE`, option
  `footerPageNumber`, CLI et VS Code ; ni le site ni Obsidian) ;
- la table des illustrations n'est pas générée : Word la crée en un clic, nos légendes étant des champs `SEQ`.

Le spike du 2026-12-17 établit trois faits (détail dans son compte rendu) :

1. Pandoc 3.1.3 et 3.14 reprennent du gabarit un `header1.xml`, un pied de première page et `<w:titlePg/>`, champs
   compris. Word affiche juste ; LibreOffice aussi, sauf qu'il montre la valeur en cache de certains champs
   (`AUTHOR`). Le mécanisme est celui du pied actuel, déjà en place.
2. Un champ `TOC \h \z \c "Figure"` écrit par le filtre devient une vraie table des illustrations dans Word (et un
   `text:illustration-index` dans LibreOffice, qui montre la valeur en cache tant qu'on ne met pas à jour).
3. Pandoc a déjà des noms pour tout cela dans ses autres sorties : `lof`, `lot` (LaTeX, ConTeXt), `headertext`,
   `footertext`, `pagenumbering` (ConTeXt), `page-numbering` (Typst) ; pandoc-crossref nomme les titres `lofTitle`
   et `lotTitle`.

**Principe retenu : conformité 1:1 avec l'existant.** Aucun nom de variable inventé quand Pandoc ou pandoc-crossref en
a un ; le même YAML donne le même résultat dans Word, dans LibreOffice et dans un PDF Pandoc (LaTeX, ConTeXt, Typst).

## Décision

### A. Tables des figures et des tableaux (`lof`, `lot`) — dans les règles actuelles

- `lof: true` et `lot: true` dans l'en-tête YAML, comme pour LaTeX. Placées juste après la table des matières si
  `toc` est demandé, sinon à la même place qu'elle (après le bloc de titre), dans cet ordre : matières, figures,
  tableaux, comme le gabarit LaTeX de Pandoc.
- Titres : `lofTitle`, `lotTitle` (pandoc-crossref), sinon ceux de LaTeX dans la langue du document (babel :
  « Table des figures », « Liste des tableaux » en français), pris dans la table de langues de `crossrefs.lua`, pour
  qu'un même en-tête les titre pareil dans un PDF. La table des matières y prend aussi son titre (`toc-title`), que
  Pandoc laisse sinon en anglais.
- Écrites par `crossrefs.lua`, qui connaît déjà chaque légende et son numéro :
  - `.docx` : un champ `TOC \h \z \c "<mot de légende>"` en style `Table of Figures`, **valeur en cache = la liste
    calculée** (numéro et légende, sans numéro de page, que seul Word connaît ; sans lien : des liens de la liste en
    cache vers les signets des légendes font effacer ces signets par Word à la mise à jour, et les renvois cassent,
    constaté le 2026-12-17 ; Word ajoute ses propres liens en mettant le champ à jour). `w:updateFields` posé dans
    `settings.xml` comme pour `--toc` (Word propose la mise à jour à l'ouverture et y met les pages).
  - `.odt` : un `text:illustration-index` (séquence de la légende) avec le même contenu en cache.
  - autres sorties (Copier pour Word, aperçu) : la même liste en texte.
- Rien sur le paquet : le contenu est écrit par Pandoc à partir de ce que le filtre lui donne, comme les champs
  `SEQ`/`REF` d'aujourd'hui.

### B. En-têtes et pieds de page — escalade (règle 7 et ODF)

- **Variables** (en-tête YAML, et réglages de l'extension et du site pour les mêmes) :
  - `headertext`, `footertext` : texte, une valeur ou une liste, placée comme dans ConTeXt (sens exact des positions
    à relever dans la doc ConTeXt avant de coder : une valeur, deux, quatre) ;
  - `page-numbering` : le motif de Typst, restreint à ce que Word sait faire : `"1"` (numéro), `"1 / 1"` (numéro sur
    total, champs `PAGE` et `NUMPAGES`), `"i"`/`"I"`/`"a"`/`"A"` (format du champ). Absent : comportement actuel.
    Le libellé « Page 2 sur 3 » vient de la langue du document, pas du motif ;
  - première page sans en-tête ni pied : nom à choisir (question 3).
- **Texte seul, échappé** (règle 2) : la valeur est réduite à son texte (`pandoc.utils.stringify`), échappée, en
  styles `Header`/`Footer` du gabarit. Pas de champ `TITLE`/`AUTHOR` en v1 : un texte littéral s'affiche partout pareil,
  y compris dans LibreOffice.
- **Où** : dans le gabarit construit par document (`referenceDocBuilder.mjs`), seul endroit où le projet écrit déjà le
  pied. Cela demande d'ajouter à la liste de la règle 7, *dans le gabarit de référence* : `word/header1.xml`, un pied
  et un en-tête de première page, leurs relations et entrées `[Content_Types].xml` (le `w:sectPr` du gabarit y est
  déjà).
- **Gabarit d'entreprise donné** : il l'emporte, comme aujourd'hui pour toute la mise en page ; les variables sont
  ignorées **avec un avertissement**, jamais en silence.
- **`.odt`** : même résultat par un `reference.odt` construit par document (styles de page : `style:header`,
  `style:footer`, `text:page-number`, `text:page-count`). Aujourd'hui seul le `reference.odt` du projet est permis :
  extension de la règle ODF, même escalade. Sans elle, le `.odt` ignore ces variables avec un avertissement.
- **Site et Obsidian** : le constructeur de gabarit n'existe qu'en Node. Le porter côté navigateur (le zip du site
  existe déjà) est un lot à part, qui apportera aussi au site les autres réglages de mise en page.
- **Complément Word** : sans objet (on colle dans un document qui a ses propres en-têtes).
- **Retour Word → Markdown** : Pandoc ne lit pas les en-têtes. La fusion (ADR 0015) garde l'en-tête YAML d'origine ;
  une conversion seule doit dire qu'un en-tête ou un pied n'a pas été repris (règle de l'ADR 0014 : rien de perdu en
  silence), et, si c'est le nôtre, le relire en `headertext`/`footertext`.

## Options écartées

- **Réécrire le `.docx` après Pandoc** pour y glisser l'en-tête : c'est le travail de Pandoc, et il le fait déjà depuis
  le gabarit (règle 1).
- **Des noms à nous** (`header:`, `footer:`) : Pandoc a les siens ; les reprendre rend le même Markdown juste dans
  toutes ses sorties.
- **Champs `TITLE`/`AUTHOR`/`DATE`** dans l'en-tête : `DATE` donne la date du jour, pas celle du document ; `AUTHOR`
  s'affiche faux dans LibreOffice sans valeur en cache. À reprendre si un usage le demande.
- **Notes de fin** : Pandoc n'écrit que des notes de bas de page ; les changer en notes de fin voudrait
  `word/endnotes.xml`, hors de la règle 7. Idée notée (`TODO.md` §4), pas proposée.

## Sécurité

- Règle 2 : tout texte du YAML est échappé avant d'entrer dans `header*.xml`/`footer*.xml` ou un `styles.xml` ODF ; le
  motif `page-numbering` est comparé à une liste fermée, jamais recopié.
- Règle 3 : aucune relation externe ; la table des illustrations n'a aucun lien en cache, ceux que Word y pose à la
  mise à jour vont à des signets du document.
- Sous sandbox (MCP, site) rien ne change : aucune lecture de fichier n'est ajoutée.

## Vérification

- Tests unitaires du filtre (liste en cache, titres, langues) et du constructeur (parties, relations, échappement,
  motifs refusés).
- Word (COM, PDF) : en-tête et pied sur chaque page, « page X sur Y », première page, section paysage (le pied suit,
  `shareHeaderFooterReferences`), arabe de droite à gauche ; tables des illustrations reconnues et mises à jour.
- LibreOffice (`.docx` et `.odt`) : même rendu, valeurs en cache justes ; `test:odf-validate` sans erreur.
- `test:oxml-validate` sans erreur à nous ; `test:word-pagination` étendu à l'en-tête et au pied.

## Décisions (2026-12-17)

Les quatre questions posées au mainteneur, tranchées par l'agent sur sa délégation explicite :

1. **Règle 7 étendue, au gabarit de référence seulement.** Le gabarit construit par document peut recevoir
   `word/header1.xml`, un en-tête et un pied de première page (`word/header2.xml`, `word/footer2.xml`), leurs
   relations et leurs entrées `[Content_Types].xml`, et `<w:titlePg/>` dans son `w:sectPr`. Rien ne change sur le
   `.docx` que Pandoc produit : c'est Pandoc qui reprend ces parties, comme il reprend déjà `footer1.xml`. Le
   contenu est fermé : texte échappé, et parmi les champs seulement `PAGE` et `NUMPAGES`.
2. **Règle ODF étendue, dans les mêmes limites.** Un `reference.odt` construit par document, **à partir du
   `reference.odt` du projet**, auquel ne sont ajoutés que l'en-tête et le pied de ses styles de page
   (`style:header`, `style:footer`, `style:header-first`, `style:footer-first` et leurs styles de paragraphe) :
   texte échappé, `text:page-number` et `text:page-count` seuls. Jamais le `reference.odt` de Pandoc, aucune autre
   partie touchée, et rien sur l'`.odt` que Pandoc produit. Raison : la parité LibreOffice est une priorité du
   projet, et sans elle le même Markdown perdrait en `.odt` ce qu'il a en `.docx`.
3. **`titlepage: true`, dans le sens d'Eisvogel**, pour que le même YAML donne le même document en PDF (principe
   1:1) : le bloc de titre seul sur une page à lui, sans en-tête ni pied ; le texte (et la table des matières)
   commence page 2. Un sens différent (garder le texte sur la page 1 en ôtant seulement l'en-tête) trahirait les
   gabarits qui ont déjà ce nom. Absent ou `false` : rien ne change.
4. **La partie A part tout de suite.** Elle ne touche à aucune règle.

Avant de coder la partie B : relever dans la documentation de ConTeXt le sens exact des positions de `headertext`
et `footertext` (une, deux ou quatre valeurs), comme prévu plus haut.

## Construction de la partie B (2026-12-17)

`.docx`, CLI et donc extension VS Code (`packages/cli/src/headerFooter.mjs`, `referenceDocBuilder.mjs`) ; vérifié dans
Word 16 et LibreOffice (PDF), `oxml-validator` sans erreur dans les en-têtes et pieds.

- **Sens de `headertext`/`footertext`**, relevé dans la source de ConTeXt (`page-txt.mklx`, `\setuptexts`, le wiki
  refusant les lecteurs automatiques) : une valeur au milieu ; deux à gauche et à droite ; trois, un emplacement
  (`text`, `margin`, `edge`) puis gauche et droite ; quatre, gauche et droite des pages impaires puis droite et gauche
  des paires ; cinq, un emplacement puis les quatre. Un seul emplacement ici (la ligne de texte) ; les pages paires
  voudraient `w:evenAndOddHeaders` et d'autres parties, hors de la liste de la règle 7 : quatre et cinq valeurs
  prennent celles des pages impaires, avec un avertissement.
- **Numéro de page** : au milieu du pied, à droite si `footertext` occupe le milieu ; `"1 / 1"` s'écrit « Page 2 sur
  4 » dans la langue du document (anglais à défaut). Sans `page-numbering`, le réglage `footerPageNumber` d'avant.
- **Placement** : tabulations positionnelles (`w:ptab`, depuis les marges de la page où elles sont), parce que
  l'en-tête est partagé par toutes les sections et qu'une section paysage garde sinon les positions du portrait
  (taquets fixes, ou tableau à 100 %, essayés dans Word). LibreOffice lit `w:ptab` comme une tabulation simple : le
  paragraphe porte aussi des taquets au milieu et à la fin de la zone de texte principale, que LibreOffice suit (en
  paysage, il garde donc les positions du portrait). Document de droite à gauche : paragraphe `w:bidi`, runs `w:rtl` ;
  Word lit `left`/`right` d'un tel paragraphe comme début et fin.
- **Page de titre** : `md2nativedocx.lua` ouvre le corps par un paragraphe vide de 1 pt en `w:pageBreakBefore`, que
  `postprocess.mjs` compte dans le bloc de titre pour y placer la table des matières après ; `w:titlePg` et des
  parties de première page vides dans le gabarit. Avec des sections paysage, `w:titlePg` passe de la dernière section
  à la première (`shareHeaderFooterReferences`), sans quoi la première page de la dernière section perdait son en-tête.
- **Lecture de l'en-tête YAML** : par Pandoc lui-même (`meta-json`, en texte brut), dans une seconde exécution faite
  seulement quand l'une des quatre clés est écrite dans la source. Le filtre retire ensuite ces clés des métadonnées,
  sans quoi Pandoc les garde en propriétés personnalisées du document (`.docx` et `.odt`).
- **Gabarit donné, `.odt`** : variables ignorées avec un avertissement (le `.odt` attend son propre lot).
- **Site et Obsidian** (même moteur, `packages/web/src/engine.mjs`) : les patchs du gabarit sont passés sur
  `DocxPackage` (`referencePackage.mjs`, sans import Node ; `buildReferenceDoc` n'en garde que les fichiers), et le
  moteur les applique aux octets du `reference.docx` embarqué. L'en-tête YAML est lu comme dans le CLI (`meta-json` par
  `pandoc.wasm`), les clés retirées de l'AST ; le saut de la page de titre est posé dans l'AST
  (`TITLE_PAGE_BREAK_XML`, même texte que dans `md2nativedocx.lua`, vérifié par un test). Collé dans un document
  ouvert (complément Word) : avertissement, le document garde ses en-têtes.
- **Zone des dessins** : un en-tête ou un pied fixe la page en A4 (`w:sectPr`) ; la largeur des diagrammes suit
  désormais (`resolveMaxDrawingExtentEmu` reçoit le plan), elle restait à 6,5 pouces, soit 0,23 pouce de trop.

## Conséquences

- La partie A se fait sans attendre ; elle complète légendes et renvois (lot A du §5.1).
- La partie B, une fois acceptée, met à jour la règle 7 d'`AGENTS.md`, `docs/coverage.md`, le manuel, l'inventaire
  (§1.2 et §1.3) et les réglages de l'extension.
