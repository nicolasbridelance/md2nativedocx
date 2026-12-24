# ADR 0020 — Écrire un fichier `.drawio` : où vit le code, forme de l'API, premiers types

- **Statut :** **Accepté** (2026-12-16). Le mainteneur a délégué la décision (« tu as la vision, sois ambitieux et
  intransigeant sur la qualité ») ; les quatre questions de la fin sont tranchées comme proposé.
- **Lié :** `AGENTS.md` règles 1, 2, 3, 5 et 6, et tableau de sécurité ; ADR 0012 (extraire avant d'abstraire) ;
  ADR 0013 (`renderDiagramOdf()`, le précédent le plus proche) ; ADR 0017 (lecture d'un `.drawio`, limites déjà décidées) ;
  `TODO.md`, ordre de travail point 8 et §4 ; `VISION.md`, horizons ; spec 03 §10 (draw.io comme surface d'édition).

## Contexte

Le 2026-11-20, le mainteneur a décidé « draw.io dans les deux sens » : d'abord la **sortie** `.drawio`, par diagramme,
« depuis le modèle positionné, avant DrawingML », et l'import ensuite. Cette décision élargit le périmètre de la règle 1.
L'import a ses limites de sécurité (ADR 0017). La sortie n'a encore rien : ni code, ni API.

Ce que la lecture du code montre :

- **Il n'y a pas de modèle positionné commun à tous les types.** Chaque type a son traducteur, qui va droit au DrawingML.
  Le seul modèle partagé est celui des flowcharts : `Flowchart` puis `layout()` donnent un `LayoutResult` (boîtes des
  nœuds, boîtes des sous-graphes, tracés des arêtes, en pixels). Sept types sont dessinés par ce moteur : `flowchart`,
  `unknown`, `plantumlActivity`, `plantumlDescription`, `plantumlOutline`, `agentflow` et `usecase`.
- **L'ODF a déjà tranché la même question** (ADR 0013). On y trouve une fonction à part, `renderDiagramOdf()`, et non une
  option de format sur `renderDiagram()`, parce que le résultat de cette dernière est taillé pour Word (parties SmartArt et
  graphiques). Elle couvre ces sept types et affiche une note visible pour tous les autres. La table
  `FLOWCHART_PARSERS` de `render-diagram-odf.ts` en est la liste.
- **Le `.pptx` suit un autre chemin** (ADR 0010) : il réécrit le fragment DrawingML. Il couvre donc tous les types d'un
  coup, mais ce qu'il réécrit est un dessin, plus un graphe.
- **draw.io lit un XML en clair** (`mxfile` > `diagram` > `mxGraphModel`). Il n'y a ni paquet ZIP, ni relation, ni Pandoc.
  Un diagramme y est un ensemble de cellules (`mxCell`) : des sommets avec leur géométrie et des arêtes avec
  `source`/`target`. Les conteneurs portent leurs enfants.

## Décision proposée

### 1. Où vit le code : dans `core`, à côté de `renderDiagramOdf()`

Écrire un `.drawio` est une fonction pure : du texte en entrée, une chaîne XML en sortie. Ni fichier, ni Pandoc, ni
paquet. Le code va donc dans `core` (`src/translator/drawio-translator.ts` et `src/render-diagram-drawio.ts`), pas dans
`packages/cli`, où vit `convert()` parce qu'il lance Pandoc (ADR 0012). Ainsi, le CLI, le site, VS Code, Obsidian et le
serveur MCP pourront l'appeler sans rien de plus.

### 2. Forme de l'API : deux fonctions publiques (et une aide)

```ts
/** Un diagramme → une page draw.io. */
export function renderDiagramDrawio(source: string, options?: DrawioRenderOptions): DrawioRenderResult;

export interface DrawioRenderOptions extends GraphLimits {
  /** Nom de la page quand le diagramme n'a pas de `title:` (défaut : le libellé du type, « Flowchart »…). */
  fallbackPageName?: string;
  /** Longueur maximale de la source (défaut DEFAULT_MAX_SOURCE_LENGTH). */
  maxSourceLength?: number;
}

/** Une page : son nom en texte brut, son dessin déjà échappé. */
export interface DrawioPage { name: string; graphModel: string }

export interface DrawioRenderResult {
  page: DrawioPage;
  metadata: RenderMetadata; // le type de `renderDiagram()` : type, libellé, avertissements, notes
}

/** Les pages, dans l'ordre → un fichier `.drawio` complet (`<mxfile>`), ids `page-1`, `page-2`… */
export function buildDrawioFile(pages: readonly DrawioPage[]): string;

/** Une page qui ne porte qu'une note (diagramme trop grand, par exemple). */
export function drawioNotePage(message: string, name: string): DrawioPage;
```

- **Deux fonctions, et non une** : un Markdown peut porter plusieurs diagrammes, et draw.io sait mettre plusieurs pages
  dans un fichier. L'appelant rend chaque bloc, puis assemble les pages.
- **La page est un objet, pas un élément `<diagram>` déjà écrit** (changé au code, 2026-12-16) : `buildDrawioFile()` donne
  les ids de page et échappe les noms. Aucun appelant ne peut donc produire deux pages au même id ou un nom mal échappé.
- **`GraphLimits` et non `CanvasOptions`** : draw.io n'a pas de largeur de page à respecter, le dessin n'est jamais réduit.
- **Le nom suit `renderDiagramOdf()`.** `DiagramTooLargeError` est levée comme ailleurs ; `drawioNotePage()` permet à
  l'appelant de mettre une page à la place, comme le fait le CLI.
- Les ids des cellules sont **produits par le traducteur** (`n1`, `e1`, `s1`…), jamais pris dans la source.
  Il ne peut donc y avoir ni collision avec les cellules réservées `0` et `1`, ni id hostile.

### 3. Ce que le fichier contient (phase 1)

| Modèle | draw.io |
|---|---|
| Nœud (`FlowNode`) et sa boîte | sommet ; la forme vient d'une table fermée `NodeShape` → style draw.io intégré (`rhombus`, `ellipse`, `hexagon`, `cylinder3`, `parallelogram`, `document`, `umlActor`…). Une forme sans équivalent devient un rectangle, avec un avertissement. |
| Sous-graphe | sommet conteneur (`container=1`) avec son titre ; les nœuds en sont les enfants, en coordonnées relatives : déplacer le conteneur déplace son contenu. |
| Arête | arête **attachée** (`source`, `target`), donc elle suit quand on déplace une forme. Le style d'arête (`dashed`, `strokeWidth`, `startArrow`/`endArrow` : `block`, `oval`, `cross`, `block` vide pour l'héritage UML) vient d'une table fermée `EdgeType` → style. Une arête `invisible` n'est pas écrite. |
| Tracé de l'arête | style orthogonal de draw.io (`edgeStyle=orthogonalEdgeStyle`), comme les connecteurs en coude de Word. Les points intermédiaires de `layout()` sont gardés seulement quand l'arête contourne des nœuds. Le rendu est à vérifier dans draw.io au moment du code. |
| Libellé | `value`, construit par le projet depuis les `LabelRun` : le texte, plus une liste fermée de mises en forme (`<b>`, `<i>`, `<u>`, `<s>`, `<br>`), avec `html=1`. Voir « Sécurité » pour le double échappement. |
| Couleurs (`style`, `classDef`) | `fillColor`, `strokeColor`, `fontColor`, seulement à travers `hexColor()`. |
| Titre (`title:` du frontmatter) | nom de la page ; aucun texte ajouté au dessin. |
| Coordonnées | les pixels de `layout()`, qui sont déjà l'unité de draw.io à 100 %. |

**Fichier en clair, non compressé.** draw.io l'ouvre et l'enregistre ainsi par défaut. Ce format se lit dans un
diff Git, un agent peut le lire, et le lecteur de l'ADR 0017 le lira sans décompression.

### 4. Premiers types : la famille flowchart, comme pour l'ODF

Les sept types de `FLOWCHART_PARSERS` sont pris en premier. Cette table devient un module partagé
(`src/parser/flowchart-family.ts`) que `renderDiagramOdf()` et `renderDiagramDrawio()` importent. C'est sa deuxième
utilisation réelle, l'extraction est donc permise par l'ADR 0012.

Tout autre type donne **une page qui porte une note visible** (« ce type n'est pas encore converti en .drawio ») et un
avertissement. Il n'y a jamais de page vide ni de trou silencieux.

**Ensuite, un type à la fois et sur demande.** Ce sont ceux où draw.io a des formes natives, donc où le gain se voit :
les diagrammes de classes et d'états (formes UML), ER (`shape=table`) et de séquence (`umlLifeline`). Chacun réutilise le
positionnement de son traducteur actuel. Ce travail se fait sans nouvelle ADR, tant que l'API ci-dessus ne change pas.

### 5. Qui l'appelle (phase 1)

- **CLI :** `-o x.drawio`, avec en entrée un fichier diagramme (`.mmd`, `.puml`…), qui donne une page, ou un Markdown,
  qui donne une page par bloc de diagramme, nommée d'après le titre Markdown qui précède. Le texte hors diagramme est
  ignoré et un message le dit. L'écriture passe par `writeOutputSafely`, comme pour les autres sorties. Un Markdown sans
  diagramme sort en code 1, comme pour le `.pptx` (l'entrée est valide, elle n'a rien à convertir).
- **Plus tard, chacun par une petite étape à lui :** commande VS Code « Exporter le diagramme en .drawio », site,
  outil MCP. Rien de cela en phase 1.

## Options écartées

- **Une option `format: 'drawio'` sur `renderDiagram()`.** Son résultat (`fragment`, `parts`, `kind`) est taillé pour Word.
  L'ADR 0013 a écarté la même option pour l'ODF, pour la même raison.
- **Réécrire le fragment DrawingML, comme le `.pptx`.** Cela couvrirait tous les types d'un coup, mais on retrouverait des
  formes à géométrie libre (`custGeom`) et des connecteurs liés à des ids Word au lieu d'un graphe. On perdrait les
  conteneurs, et une partie des formes deviendrait des polygones. Cela va contre la décision du 2026-11-20 (« avant
  DrawingML »).
- **Lancer draw.io (ou sa bibliothèque mxGraph) pour écrire le fichier.** Ce serait une dépendance lourde pour un format XML
  simple (règle 6). Le format s'écrit à la main, comme l'ODF.
- **Fichier compressé** (deflate + base64). Il est illisible dans Git et inutile pour des fichiers de quelques Ko.
- **Un fichier par diagramme pour un Markdown.** Cela laisse traîner des fichiers à nommer. Les pages de draw.io sont faites
  pour ça.

## Sécurité

Le fichier écrit sera ouvert dans draw.io, qui **rend les libellés `html=1` comme du HTML**. Les règles :

- **Double échappement des libellés** (règle 2). Le texte de la source est d'abord échappé en HTML, puis le tout (y compris
  les balises de la liste fermée que le projet ajoute) est échappé pour l'attribut `value`. Un `<img onerror=…>` écrit dans
  un nœud reste donc du texte visible. Un test par propriétés (`fast-check`) le vérifie : on lit l'attribut, puis la valeur
  comme du HTML, et on n'y trouve que les cinq balises permises.
- **Rien qui fasse ouvrir quoi que ce soit** (l'esprit de la règle 3) : jamais d'attribut `link`, de `UserObject`/`object`
  avec des propriétés, de `placeholders`, d'image (`image=`, `shape=image`), de police distante (`fontSource`), de
  `data:action`, de `stencil(…)` ni de greffon. Les styles sont écrits **depuis des tables fermées** : aucune valeur de la
  source n'est copiée dans un style, à part les couleurs passées par `hexColor()`.
- **Nombres finis** : chaque coordonnée et chaque taille écrite est vérifiée finie et arrondie. Une valeur non finie est une
  erreur interne, jamais écrite.
- **Pas de lecture** : cette sortie ne lit aucun fichier `.drawio` et n'est pas concernée par l'ADR 0017. Une fois ce lecteur
  écrit, les tests feront relire chaque sortie par lui : tout ce que le projet écrit doit être accepté par son propre
  lecteur, sans avertissement.
- `AGENTS.md` recevra une ligne dans le tableau de sécurité (« Labels and styles written into a `.drawio` file »), en même
  temps que le code.

## Vérification

- Tests unitaires et fichiers de référence (*golden*) sur un `.drawio` par forme et par type d'arête, et tests d'injection
  sur les libellés, titres et noms de page.
- Fuzz : le double échappement (ci-dessus) et le fait que le XML produit soit bien formé, relu par un analyseur sans DTD
  (règle 5).
- **Vérifié là où la personne le voit**, dans le vrai draw.io : l'application de bureau, ou app.diagrams.net dans un Edge
  dédié piloté par `scripts/word-web-cdp.mjs`. Il faut que le fichier s'ouvre sans message, que les arêtes restent attachées
  quand on déplace une forme et qu'un conteneur emporte ses enfants. Il n'existe pas de schéma officiel du format ; la
  vérification passe donc par draw.io lui-même.

## Questions au mainteneur (tranchées le 2026-12-16 : oui, oui, oui, non)

1. **API publique de `core`** : ajouter `renderDiagramDrawio()`, `buildDrawioFile()` et leurs types (§2) ?
2. **Markdown avec plusieurs diagrammes** : un fichier, une page par diagramme (proposé) ?
3. **Phase 1 = la famille flowchart**, note visible pour les autres types (proposé, comme l'ODF) ?
4. **Garder le texte Mermaid ou PlantUML dans le `.drawio`**, comme l'ADR 0018 le fait pour le `.docx` ? C'est utile pour
   l'aller-retour (spec 03 §10). Mais draw.io n'a pas de place prévue pour ça, à part des propriétés de forme que la
   personne ne voit pas, et l'ADR 0017 les retire à la lecture pour cette raison. **Proposé : non en phase 1**, à rouvrir
   avec l'import.

## Conséquences

- `core` gagne deux fonctions publiques et un module partagé (la famille flowchart). `renderDiagramOdf()` change d'import,
  pas de comportement.
- Le CLI accepte `.drawio` en sortie. Son message « use .docx, .odt or .pptx » change.
- Une fois l'ADR acceptée : `AGENTS.md` (ligne de sécurité), `docs/coverage.md` (mention « aussi exporté en `.drawio` » par type, comme pour `.odt`), le manuel et le
  README sont mis à jour dans la même étape que le code.

## État (2026-12-16)

Construit sur la branche `feat/drawio-output` : `core` (`render-diagram-drawio.ts`, `translator/drawio-translator.ts`,
modules partagés avec l'ODF : `parser/flowchart-family.ts`, `translator/connector-sides.ts`,
`translator/flowchart-geometry.ts`), le CLI (`-o x.drawio`, `src/drawioExport.mjs`), les tests (unitaires, golden, fuzz,
CLI) et `npm run test:drawio`, qui ouvre chaque sortie dans le vrai draw.io.

Ce que la vérification dans draw.io a appris, et que le code applique :

- **Un libellé échappé une seule fois devient du HTML actif** dans draw.io (un `<img>` rendu comme tel, vu le
  2026-12-16 avec un fichier volontairement faux) : le double échappement n'est pas une précaution de principe.
- **draw.io tourne les points d'attache avec la forme** (`direction=south` : le haut devient la droite ; `north` : la
  gauche) mais pas avec `flipH`/`flipV`. Le traducteur demande le point qui, tourné, tombe du côté voulu (`ownPoint`).
- **Plusieurs flèches sur un même côté** se superposaient au milieu de ce côté (Word n'a qu'un site par côté) : elles
  sont réparties le long du côté, dans l'ordre de ce vers quoi elles vont.
- L'accolade de draw.io (`curlyBracket`) occupe toute la largeur de sa cellule : l'accolade est donc une cellule étroite,
  son libellé à côté (`labelWidth`), et la seconde accolade d'une paire en est une cellule enfant.

**Diagrammes de classes, faits le 2026-12-16** (Mermaid `classDiagram`, PlantUML classes et objets ;
`diagrams/class-diagram/drawio-translator.ts`). Le placement de Dagre est passé dans `diagrams/class-diagram/layout.ts`,
partagé avec Word, chaque sortie mesurant ses boîtes dans ses polices ; l'écriture des cellules est passée dans
`translator/drawio-cells.ts`, partagé avec les organigrammes (deux extractions à deux utilisateurs réels, ADR 0012 ; sortie
Word identique sur 87 diagrammes de classes, sortie `.drawio` des organigrammes identique sur le corpus). Une classe est la
classe UML de la palette de draw.io (`swimlane` à pile, une cellule par membre) ; les relations sont droites comme dans Word,
attachées, avec les extrémités UML de draw.io ; chaque cardinalité est un libellé accroché à son bout de l'arête. Vérifié
dans draw.io : les fixtures et les 38 exemples officiels de Mermaid, 0 problème, captures relues.

Vu pendant ce travail, corrigé dans les deux sorties : deux relations entre les deux mêmes classes se superposaient avec
leurs libellés (Word compris). Elles sont maintenant côte à côte, coupées au bord de chaque boîte, leurs libellés écartés
le long des lignes ; dans draw.io, fixées à leurs propres points pour le rester quand on déplace une classe.

**États (2026-12-24).** `diagrams/state-diagram/drawio-translator.ts`, sur le même patron : placement extrait dans
`state-diagram/layout.ts` (sortie Word identique à l'octet sur 62 diagrammes d'états). Un état composite est un `swimlane`
qui contient ses états et ses notes ; une région n'est pas une cellule, seulement une ligne tiretée dans le composite. Vérifié
dans draw.io : 6 fixtures et 40 exemples officiels de Mermaid, 0 problème, captures relues.

**ER (2026-12-24).** `diagrams/er-diagram/drawio-translator.ts`, placement extrait dans `er-diagram/layout.ts`. Une entité est
un `shape=table` (une ligne par attribut, une cellule par colonne remplie), les extrémités sont de vraies pattes d'oie
(`ERmandOne`, `ERzeroToOne`, `ERoneToMany`, `ERzeroToMany`), un groupe est un conteneur. Une boucle est tracée par draw.io
(`loopEdgeStyle`) : avec des points écrits dans le fichier, elle reste sur place quand on déplace l'entité, ce que
`test:drawio` contrôle maintenant pour toute boucle.
Vu pendant ce travail, corrigé dans les deux sorties : deux relations entre les mêmes entités se superposaient avec leurs
libellés, et une relation d'une entité à elle-même n'était pas tracée, son libellé tombant sur le nom.

**Séquence (2026-12-24).** `diagrams/sequence/drawio-translator.ts`, pour Mermaid, PlantUML et ZenUML ; placement extrait dans
`sequence/layout.ts` (sortie Word identique à l'octet sur 93 diagrammes). Un participant est un `umlLifeline` qui emporte ses
activations, ses notes et ses messages ; un message est attaché à sa hauteur en px (`exitDy`), donc une ligne de vie allongée
ne le déplace pas ; un message à soi-même est un enfant de sa ligne de vie, ce qui fait suivre ses points. Les têtes répétées
en bas par Mermaid ne sont pas écrites : un second nom à tenir à jour. `collections` et `queue` n'ont pas de tête dans draw.io :
une boîte, avec un avertissement. Vérifié dans draw.io : 6 fixtures et 88 autres diagrammes (exemples officiels et tests), 0 problème.

**Points d'entrée (2026-12-24).** VS Code (« Exporter en draw.io », document ou diagramme seul), le site (cinquième format) et
le serveur MCP (`convert_document` avec un `outputPath` en `.drawio`, par `convert(…, { format: 'drawio' })` du CLI). Tous
partagent `packages/cli/src/drawioDocument.mjs`. Pandoc n'est lancé nulle part.

Reste (hors phase 1) : les autres types. Les flèches croisées qui
partageaient un même couloir sont tracées droites depuis le 2026-12-24 (`straightenedLinks`).
