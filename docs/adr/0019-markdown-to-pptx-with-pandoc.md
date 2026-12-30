# ADR 0019 — Markdown vers PowerPoint : Pandoc écrit le `.pptx`, le projet y place ses diagrammes

- **Statut :** **Accepté** (mainteneur, 2026-12-30), avec l'extension de la règle 7 d'`AGENTS.md` au `.pptx`. Codé le
  2026-12-30 dans le CLI, `convert()`, VS Code, le site, Obsidian et le serveur MCP.
- **Lié :** `AGENTS.md` règles 1, 3, 4, 5 et 7 ; ADR 0010 (traducteur `.pptx` actuel, une diapositive par diagramme) ;
  ADR 0012 (extraire avant d'abstraire, ne pas réécrire ce qui marche) ; ADR 0018 (texte des diagrammes gardé dans le
  document) ; `VISION.md` (étape 1, moteur) ; `TODO.md`, « Référencement naturel de Word et PowerPoint », requête `md pptx`.

## Contexte

Aujourd'hui, `-o x.pptx` passe par `packages/pptx` (ADR 0010) : **une diapositive par bloc de diagramme**, titre pris
dans le dernier titre Markdown, **tout le texte hors diagramme ignoré**. C'est juste pour « Mermaid vers PowerPoint »
(`mmd pptx`), pas pour « Markdown vers PowerPoint » (`md pptx`) : un compte rendu avec intertitres, puces, tableaux et
deux diagrammes perd tout sauf les diagrammes.

Écrire nous-mêmes les titres, les puces, les tableaux, les images et les notes dans `packages/pptx` serait refaire ce que
Pandoc fait déjà (`-t pptx`, avec un gabarit `--reference-doc`) : exactement la dérive que la règle 1 interdit.

### Syntaxe : rien à inventer

Pandoc a déjà une convention de diapositives, documentée dans son manuel (« Slide shows ») et proche de celles de Marp,
Slidev et reveal.js :

| Markdown | Diapositive |
|---|---|
| titre au niveau `--slide-level` (par défaut, le plus haut niveau suivi directement de contenu) | nouvelle diapositive, son titre |
| titre de niveau supérieur | diapositive de section |
| `---` (règle horizontale) | nouvelle diapositive sans titre |
| `::: notes` … `:::` | notes de l'orateur |
| `:::: columns` / `::: column` | deux colonnes (deux zones de contenu) |
| `::: incremental` ou `{.incremental}` | puces une à une (prise en charge par le writer `pptx` à vérifier) |

Un Markdown écrit pour Marp passe en grande partie tel quel (`---` sépare les diapositives) ; ses directives en
commentaires HTML (`<!-- _class: … -->`) sont ignorées. On documente la convention de Pandoc, on n'en crée pas une.

### Ce que montre un essai (Pandoc 3.1.3, 2026-12-15)

Une image seule dans une diapositive, ou dans une colonne, est écrite par Pandoc comme un `p:pic` dont l'`a:xfrm` est
**la zone libre que le gabarit lui donne** (pleine largeur sous le titre, ou la colonne), et dont `p:cNvPr/@descr` est
**le nom du fichier image**. Les notes deviennent une partie `ppt/notesSlides/`. Autrement dit, Pandoc sait déjà où un
diagramme doit aller ; il suffit de lui donner une image témoin et de la remplacer ensuite par nos formes.

## Décision

1. **Pandoc écrit le `.pptx`** (`-t pptx`), avec un `reference.pptx` écrit par le projet (comme `reference.docx` depuis le
   2026-10-08 : sources sous `packages/cli/`, construit par un script, jamais un gabarit tiers). Titres, puces, tableaux,
   images, notes, colonnes, numérotation : tout ce qui n'est pas un diagramme reste à Pandoc.
2. **Chaque bloc de diagramme devient une image témoin.** Le filtre Lua remplace le bloc par une image PNG minuscule,
   produite par le projet, nommée d'après l'identifiant du diagramme (`md2nativedocx-<id>.png`), pour que Pandoc lui
   réserve sa zone.
3. **Après Pandoc, l'image témoin est remplacée par les formes natives.** Pour chaque `p:pic` dont `descr` nomme une
   image témoin : lire son `a:xfrm`, y placer à l'échelle (rapport largeur/hauteur gardé, centré) les formes que
   `packages/pptx` sait déjà produire à partir de la sortie de `core` (`convertFragment()`, ADR 0010), connecteurs
   attachés compris, puis retirer l'image témoin, sa relation et sa partie `ppt/media/` devenue inutile. Aucun nouveau
   traducteur : on réutilise celui d'ADR 0010 (ADR 0012).
4. **La règle 7 gagne un paragraphe `.pptx`**, liste fermée comme pour le `.docx`. Sur une archive `.pptx` écrite par
   Pandoc, le code peut seulement :
   - réécrire `ppt/slides/slideN.xml` (remplacement de l'image témoin par les formes, déclarations d'espaces de noms sur
     la racine, renumérotation des `id` de formes) ;
   - retirer l'image témoin : sa relation dans `ppt/slides/_rels/slideN.xml.rels`, sa partie sous `ppt/media/`, et son
     entrée `Default`/`Override` de `[Content_Types].xml` si plus aucune partie ne l'utilise ;
   - ajouter, si un diagramme doit devenir graphique natif ou SmartArt, ses parties sous `ppt/charts/`, `ppt/diagrams/`
     et `ppt/embeddings/` avec leurs relations et leurs entrées de `[Content_Types].xml`.

   Aucune relation `External` ajoutée par le projet, jamais (règle 3). Les liens hypertexte que Pandoc écrit à partir du
   Markdown gardent le même statut que dans le `.docx`. Le texte des diagrammes dans le `.pptx` (l'équivalent d'ADR 0018)
   n'est **pas** dans cette décision : ADR distinct le jour où l'aller-retour PowerPoint est voulu.
5. **Les deux chemins restent.** Un `.mmd` ou un Markdown fait seulement de diagrammes
   garde le chemin d'ADR 0010, une diapositive par diagramme, qui marche et que la page « Mermaid vers PowerPoint » promet.
   Un Markdown ordinaire prend le nouveau chemin. On ne réécrit pas l'assembleur d'ADR 0010 (ADR 0012).
6. **Où.** `convert()` dans `packages/cli` (là où Pandoc est lancé, ADR 0012), donc le CLI, VS Code et le serveur MCP ; le
   site et Obsidian par `pandoc.wasm`, qui a le même writer `pptx`. Pandoc toujours lancé par `execFile` avec un tableau
   d'arguments (règle 4) ; sandbox de Pandoc comme pour le `.docx` (images du Markdown) ; tout parseur XML utilisé sur
   les parties sans DTD ni entités externes (règle 5).

## Mise en page : la vraie difficulté

Le `.docx` coule sur des pages ; une diapositive a une taille fixe. À traiter dans le code, pas dans la syntaxe :

- un diagramme trop grand pour sa zone est réduit, jusqu'à une taille de texte minimale (à fixer en vrai PowerPoint),
  puis signalé par un avertissement plutôt que réduit en dessous ;
- un texte trop long pour sa zone : PowerPoint ajuste seul si le gabarit le demande (`a:normAutofit`) ; sinon,
  avertissement. Pandoc ne découpe pas une diapositive trop pleine ; le projet le fait avant lui (« Mise en page
  retenue », ci-dessous, qui remplace l'avis initial de ne pas découper) ;
- un diagramme et du texte sur la même diapositive : Pandoc choisit la disposition à deux zones ; on place dans la zone
  qu'il donne.

## Vérification

Ouverture et rendu dans un vrai PowerPoint (COM, comme Word) et dans LibreOffice Impress ; validateur Open XML étendu aux
`PresentationDocument` (aujourd'hui `scripts/oxml-validator/` vise le `.docx`) ; tests unitaires sur le remplacement de
l'image témoin, y compris une image témoin absente, dupliquée ou portant un nom forgé dans le Markdown (un `descr` venu
du document ne doit jamais faire remplacer autre chose qu'une image du projet).

## Horizon, non décidé

- **Visio (`.vsdx`).** Même famille de format (paquet OPC, XML), et le format où des « formes natives » ont le plus de
  sens : formes de gabarits, connecteurs collés, pages. Mais Pandoc ne connaît pas Visio : le projet écrirait le paquet
  lui-même, comme le `.pptx` d'ADR 0010, donc un ADR à part avec sa propre liste d'opérations. Public plus étroit
  (logiciel payant, surtout en entreprise) que draw.io, déjà décidé le 2026-11-20 pour la même idée. Ordre envisagé :
  ce `.pptx`, puis draw.io (ADR 0017), puis Visio.
- **Add-in PowerPoint** (`TODO.md` §4) et **Google Slides** (`docs/specs/cahier_des_charges_google_slides.md`) : profitent
  de ce chemin sans en dépendre.
- **Impress (`.odp`)** : Pandoc n'a pas de writer `odp` ; hors de cette décision.

## Décisions du mainteneur (2026-12-30)

1. **Principe et règle 7 : oui**, par cohérence avec le `.docx`.
2. **Markdown fait seulement de diagrammes : le chemin actuel est gardé**, une diapositive par diagramme (ADR 0010).
3. **Une diapositive par `##` par défaut** (`--slide-level=2`), réglage que la personne peut changer.
4. **Une convention à nous, documentée, et souple à l'entrée.** Il n'existe pas de standard « Markdown vers PowerPoint » : le
   projet peut en proposer un. Il dit ce que devient chaque élément d'un document ordinaire sur une diapositive, sans
   syntaxe nouvelle (celle de Pandoc, ci-dessus). Un document qui sort de ce cadre est accepté quand même : il est converti
   au mieux, et ce qui a été adapté est dit, jamais refusé pour sa forme.

## Mise en page retenue (2026-12-30)

Essais sur cinq documents (compte rendu, réponse d'IA, spécification, manuel, cas difficiles), rendus dans un vrai
PowerPoint. Le mainteneur a délégué les choix à l'agent le même jour, sur les images montrées.

- **Découpage.** `##` commence une diapositive ; un `#` seul est la diapositive de titre, plusieurs `#` sont des
  diapositives de section ; un document sans `##` prend le niveau qu'il a ; `---` et `\newpage` commencent une diapositive.
  Un `###` reste un intertitre en gras tant que sa section tient sur une diapositive, et en a une à lui sinon.
- **Trop long : la suite, jamais de texte coupé ni caché.** Une liste passe à la suivante entre deux points, un paragraphe
  entre deux phrases, un code entre deux lignes, un tableau entre deux rangées (selon leur hauteur réelle, en-tête
  répété, parts égales). La taille du texte ne change pas d'une diapositive à l'autre. Le titre porte alors « (1/3) »
  plutôt que « (suite) » : lisible dans toutes les langues.
- **Ce qui annonce reste avec ce qui suit** : ligne terminée par deux-points, ligne tout en gras, titre d'encadré.
- **Texte et diagramme (ou image)** : texte à côté d'un diagramme haut, au-dessus d'un diagramme large (rapport 1,9). Une
  diapositive à lui seulement si son texte passerait sous 10 pt à côté du texte. Sous 7 pt même seul : avertissement.
- **Le reste.** Notes de bas de page sur une diapositive finale (Pandoc) ; encadrés en texte, titre en gras ; légendes et
  renvois numérotés ; révisions soulignées ou barrées ; HTML brut laissé de côté et signalé ; diagramme dans une cellule de
  tableau laissé en code et signalé.

**Comment.** Trois passes : `deck.lua` lit le Markdown en JSON de Pandoc, renvois, citations et révisions déjà réglés ;
`packages/cli/src/deck/slideLayout.mjs` y place les diapositives ; Pandoc les écrit. La mise en page est en JavaScript, non
dans le filtre Lua : elle a besoin de la taille des diagrammes, et le site et Obsidian la reprennent telle quelle, avec
le placement des diagrammes (`buildDeck.mjs`, sans import de Node). La hauteur du
texte est estimée (`textMeasure.mjs`), calée sur 76 paragraphes mesurés dans PowerPoint.

**Deux particularités de Pandoc à connaître.** Le retrait d'une liste numérotée vient de `p:otherStyle` du masque : à 0, le
numéro colle au texte. La légende d'une image doit être la description de l'image, pas un `Figure` : la 3.1.3 donnerait à
ce dernier toute la diapositive, par-dessus le texte.

**Images.** Celles du disque suivent les règles du PDF (ADR 0022 §D) : bitmaps seulement, jamais une adresse web ni un
partage réseau, aucune sous `--sandbox`. Un nom d'image témoin est tiré au hasard à chaque conversion : aucun nom écrit dans
le Markdown ne peut en désigner une.
