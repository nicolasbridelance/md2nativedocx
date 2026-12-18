# TODO — `md2nativedocx`

> Backlog des items **réellement ouverts**, réorganisé le 2026-12-08. Rien de terminé ici : un item fini
> sort du fichier (son détail va dans le message de commit, ou dans `docs/history/TODO_ARCHIVE.md` s'il
> mérite un récit). Le récit complet de l'ordre de travail jusqu'au 2026-12-08 (add-in Word lot 1,
> convertisseur navigateur, conformité) y est recopié, section « Instantané de l'ordre de travail au
> 2026-12-08 ».
>
> État du produit : `HANDOVER.md`. Ce que devient chaque type Mermaid : `docs/coverage.md`. Règles et
> escalades : `AGENTS.md`. Suite du produit (V2 moteur, V3 aller-retour) : `docs/specs/01-…`, `03-…`,
> `04-…` et `docs/adr/0012-evolution-by-extraction.md` ; phases au §11 du cahier des charges.
>
> **Plan du fichier.** L'ordre de travail dit quoi faire et dans quel ordre ; les sections numérotées
> portent le détail. Les numéros de section ne bougent pas : d'autres documents les citent (§0 ODF,
> §1, §2, §2bis, §3, §4, §R). §5, ajouté le 2026-12-08, couvre le champ Markdown ⇄ Word au-delà des
> diagrammes.

## Ordre de travail (revu le 2026-12-08)

Le produit est complet pour les diagrammes (Markdown + Mermaid/PlantUML → Word éditable, et retour) et
publié partout (npm, Marketplace, Open VSX, MCP, site, add-in). Décision du mainteneur du 2026-12-08 :
après l'add-in, viser **tout le champ entre Markdown et Word**, pas seulement les diagrammes (§5).

0. **Add-in Word, lot 1 : finir et soumettre à la boutique** (priorité depuis le 2026-12-04 ; spec
   `docs/specs/UX_SPEC.md` Partie 2 ; dossier `docs/store/appsource.md`). Construit et vérifié en vrais
   clics dans Word 16.0.20625 (Windows) : ruban, volet, collage, Copier/Couper en Markdown, Markdown en
   direct, raccourcis, aller-retour paliers 1 et 2 (SmartArt, graphiques, flowcharts). Reste :
   - **Bloquant pour la validation** (politique 1120 : partout où `SharedRuntime 1.1` existe) :
     - [ ] Word pour Mac : confié à un proche équipé d'un Mac (Word ≥ 16.61 et abonnement Microsoft 365) ;
           fiche d'essai à lui envoyer : `docs/store/essai-mac.md` (Mac et Safari ; raccourcis : Word ≥ 16.88) ;
     - [ ] Word sur le web dans Safari (même personne), Firefox (connexion du mainteneur), Edge
           (copie du volet corrigée, à revérifier une fois déployée) ; Chrome fait le 2026-12-07 ;
     - [ ] tableau trop étroit sur le web, à trancher (`docs/store/appsource.md`) ;
     - [ ] manifeste publié chargé par « Charger mon complément » ; captures 1280 × 720 ; compte Partner
           Center (mainteneur) : bloqué le 2026-12-10 par l'erreur 715-123280 à la création du compte de
           facturation, appel au support facturation (`docs/store/appsource.md`). En attendant, la page
           du complément sur le site dit comment l'installer depuis son manifeste (web, Mac, Windows,
           administrateur Microsoft 365).
   - **À essayer sur Mac et sur le web**, pendant les mêmes séances : « Enregistrer en .md… » (repli
     téléchargement), raccourcis (`Ctrl` ou `Command` ?), Markdown en direct (`onParagraphChanged`
     existe-t-il ?), « Ouvrir » sur le web (D3).
   - **Décision du mainteneur** : style SmartArt par défaut face au vérificateur d'accessibilité
     (« colorful » signalé « contraste dur à lire », comme un SmartArt fait dans Word) : garder, passer à
     un style d'une couleur foncée (`accent1`), ou ne garder que des accents foncés.
   - Restes mineurs :
     - [ ] flowchart rendu en Mermaid : à voir en vrais clics, et avec un connecteur attaché à la main
           (`BeginConnect` refuse par COM) ; stade dessiné en arrondi (`PRST_BY_SHAPE` n'écrit pas
           `adj` 50000) : le corriger change le rendu, donc round Word et baselines ;
     - [ ] noms des actions dans la boîte de conflit de raccourcis d'Office en anglais (« Paste
           Markdown ») : `ResourcesUrl` d'`ExtendedOverrides`, forme par langue à essayer ;
     - [ ] Markdown en direct : un paragraphe que Pandoc réécrit au point de ne plus être retrouvé prend
           la ligne du précédent (`live-map.mjs`) ;
     - [ ] captures du ruban en thèmes Couleur et Noir à 100 et 150 % (mainteneur) ; recherche Alt+Q et
           affichage du groupe au démarrage, à revoir avec un add-in installé (pas en mode développeur) ;
     - [ ] `textColumns` à voir dans le vrai volet ; Word sans WordApiDesktop 1.3 (web) : taille Letter
           par défaut ; espacement des éléments de liste collés (celui de la source, pas du Normal du
           document) : seulement si ça gêne ;
     - [ ] `.mcpb` pour Claude Desktop (son badge sur le site viendra avec).
0bis. **Éditeur de diagrammes dans le volet Word** (accord du mainteneur, 2026-12-13 ; mesures et conception :
   `docs/adr/spikes/spike-word-diagram-editor/README.md`) :
   - [x] dans le produit : rouvrir, modifier et remplacer un diagramme, texte gardé dans le document, option pour le
         retirer (2026-12-13, ADR 0016, UX_SPEC §2.16) ;
   - [ ] Word web et Mac (vrais clics et 30 diagrammes faits sous Windows le 2026-12-14) ; puis bouton du ruban et son icône ;
   - [ ] écrire aussi ces textes dans les `.docx` du CLI, de VS Code, du site et d'Obsidian : **ADR 0018 accepté le
         2026-12-15** (règle 7 étendue, activé par défaut, `--no-diagram-source`). Fait sur `feat/diagram-source-parts` :
         écriture (CLI, site), réglages VS Code et Obsidian, relecture dans Word → Markdown (CLI, VS Code, site, et
         « Copier » / « Enregistrer en .md » de l'add-in) ; éditeur du volet sur un document du CLI essayé dans Word 16.
         Reste : pour la fusion
         l'appariement par la partie d'un diagramme à la fois déplacé et retouché (état dans l'ADR) ;
   - [ ] ensuite : accessibilité (contraste, vérificateur de Word, lecteur d'écran), puis spike PowerPoint, puis édition visuelle ;
   - [ ] **édition visuelle, type par type** (idée du 2026-12-14, **pas urgent** ; revient sur D12 d'UX_SPEC : accord du
         mainteneur à demander au moment de commencer). Règle : un geste existe s'il écrit quelque chose dans le texte.
         - Ordre : séquence/ZenUML, tirer un trait entre deux lignes de vie à la hauteur voulue, glisser un message pour le
           réordonner, entourer pour `loop`/`alt`/`opt` ; git, « + » au bout d'une branche, tirer pour créer ou fusionner ;
           timeline/journey, « + » entre deux périodes ; event modeling, « + » sur une piste.
         - Mesure : Gantt, tirer le bord (durée), la barre (date), de fin à début (`after`) ; xychart/radar, tirer un point,
           coller une colonne d'Excel ; pie, tirer la frontière de deux parts ; sankey/treemap, taper la valeur ;
           quadrant/Wardley, glisser le point ; packet, tirer la limite d'un champ.
         - Hiérarchie et rangement : mindmap/treeView/ishikawa, Entrée = frère, Tab = enfant, Maj+Tab = remonter ;
           kanban/cynefin/swimlane, glisser d'une case à l'autre ; block, étirer sur des colonnes ; venn, cliquer une zone.
         - Relations : flowchart/agentflow/états, tirer depuis un nœud (vide = étape reliée, nœud = flèche), déposer un nœud
           sur une flèche l'y insère, supprimer recolle les voisins ; classes, Entrée = membre, relation choisie au lâcher ;
           ER, cliquer l'extrémité pour la cardinalité ; architecture, tirer depuis un côté ; C4/usecase/requirement, lien
           typé ; railroad, tronçon facultatif, répété ou alternative.
         - Commun : double-clic renomme, la ligne de texte suit en direct, équivalent clavier partout, le dessin glisse vers
           sa nouvelle disposition ; un nœud de graphe lâché dans le vide revient à sa place.
         - Demande : repérage du texte par type (flowchart : `packages/cli/src/merge/flowchart-scan.mjs` et
           `flowchart-edit.mjs`, ADR 0015), identité des formes dans le SVG (API de `core` sans doute : accord), relecture
           après chaque geste (refusé si autre chose a changé), grande fenêtre Office à essayer (volet trop étroit).
         - Ordre : prototype jetable séquence + flowchart dans une page locale, puis Gantt, puis classes/ER/états, puis le
           reste (mindmap, kanban et pie se modifient souvent déjà dans Word, par SmartArt ou graphique).
1. **§5.1, lot A — ce que tout document attend** : ~~encadrés~~, ~~légendes et renvois en vrais champs Word~~,
   ~~citations et bibliographie~~ (faits le 2026-12-08, restes au §5.1). Coût faible, touche tout le monde.
   Suite proposée le 2026-12-17 : tables des figures et des tableaux (`lof`, `lot`), puis en-têtes et pieds de
   page sans gabarit (ADR 0021, accepté le 2026-12-17 ; détail au §5.1).
2. **§5.1 et §5.2, lot B — le cycle de relecture** : CriticMarkup ⇄ commentaires et révisions de Word,
   dans les deux sens (fait le 2026-12-08 ; restes au §5.1 et au §5.2).
3. **§5.3 — plugin Obsidian** : le plus gros réservoir de Markdown + Mermaid qui doit finir en Word
   (commencé le 2026-12-08, essayé dans un vrai Obsidian le même jour ; restes au §5.3).
4. **Retours d'usage réels** (§1, « Retours d'usage » ; échantillon réel plus bas) : tout ce qui en sort
   passe devant le reste de cette liste.
5. **§5.2 — Word → Markdown hors de l'add-in** : `.docx` ouvert depuis le disque (CLI et VS Code faits le
   2026-12-09 ; site), ~~« Coller du Word en Markdown »~~ (fait le 2026-12-13), images (palier 3 ; restes au §5.2).
6. **Conformité syntaxique Mermaid 1:1** (§2) : en pause depuis le 2026-12-04 (407/407 au différentiel ;
   les 17 pages restantes sont des types rares). Plus tôt si un retour d'usage montre une erreur de lecture.
7. **PlantUML, types suivants sur les moteurs existants** (§2) : use case, component (puis deployment),
   mindmap / WBS, object, ER, gantt, ancienne syntaxe d'activité (faits, fusionnés dans `main` le 2026-12-16),
   `@startebnf` et `@startjson` (faits le 2026-12-16). Peut-être : `@startyaml` (même dessin que `@startjson`,
   mais il faut lire le YAML sans nouvelle dépendance : un sous-ensemble à cadrer d'abord). Reste :
   les notes « Native shapes used (merge detected between "__l4"…) » nomment les identifiants internes des
   parseurs PlantUML (`__a`, `__l`, `__o`…) au lieu du texte des éléments (`smartart/embed.ts`, `formatAt`).
   Peut-être ensuite : la forme `bar` pour les barres `fork` de la syntaxe actuelle et les formes Mermaid
   `fork` / `join` (aujourd'hui un rectangle).
   Railroad (Mermaid et PlantUML EBNF) : une grammaire longue tient en **un** dessin réduit à la page (2 pt
   pour les 102 règles de l'exemple Java de plantuml.com, texte coupé dans les boîtes par le plancher de police) ;
   un avertissement le dit depuis le 2026-12-16. Le vrai remède, un dessin par page de règles, touche au contrat
   « un diagramme = un paragraphe » (contrôle de contenu de l'ADR 0018, texte alternatif, aperçu) : à décider.
8. **draw.io dans les deux sens** (§4, décision du mainteneur le 2026-11-20) : sortie `.drawio` d'abord,
   import ensuite. **Sortie, phase 1 faite le 2026-12-16** (ADR 0020, acceptée sur délégation du mainteneur) :
   `renderDiagramDrawio()` / `buildDrawioFile()` dans `core`, `-o x.drawio` dans le CLI, la famille flowchart, vérifiée
   dans le vrai draw.io par `npm run test:drawio` (42 pages, 0 problème). Non publié. **Classes faites le 2026-12-16**
   (classes UML de draw.io, placement partagé avec Word ; fixtures et 38 exemples officiels vérifiés dans draw.io). Suite,
   un type à la fois : états, ER (`shape=table`), séquence (`umlLifeline`) ; puis la commande VS Code, le site, l'outil
   MCP. Puis l'import (ADR 0017).
   Vu sur les classes (Word et `.drawio`, placement commun) : le libellé d'une relation qui traverse le bord d'un espace de
   noms imbriqué peut tomber sur le titre de celui-ci (exemple officiel « oversees » / « Engineering »). Remède à étudier :
   déplacer le libellé le long de la ligne hors de la bande de titre.
   Vu pendant ce travail, défaut du tracé commun (Word, `.odt` et `.drawio`) : deux flèches qui se croisent entre deux
   rangs (A → D et B → C, A et B au-dessus de C et D) prennent le même couloir horizontal à mi-hauteur et s'y superposent
   sur une partie du trajet (`test-corpus/drawio/activity.puml`, branches Ship/Back-order vers Invoice/Notify). Remède à
   étudier : décaler ces couloirs, comme `parallel-edges.ts` le fait pour deux liens entre les mêmes nœuds.
9. **ODF phase 2, mesure seulement** (§0) : convertir les formes déjà produites pour Word vers ODF sur
   trois types variés, puis décider. Ne pas étendre aux 28 types avant cette mesure.
10. **Entretien au fil de l'eau** (§2) : manuel, défaut `crossing-stress-bipartite`.

Au second plan, sans date : V2 moteur (§2bis, seulement les ▶), pistes SmartArt (§3), idées (§4),
aller-retour V3 avec retouches gardées (§5.4).

## Push et publication des démonstrations Mermaid vers Word (2026-12-15)

- [x] **Préparer les commits et pousser les branches** (2026-12-16 : PR #42 `docs/mermaid-showcase`, PR #43 `feat/stats-net-installs`) depuis `main`, en isolant les changements
  locaux du chantier `feat/plantuml-types`. Inclure les deux nouveaux fichiers
  `docs/showcase/README.md` et `docs/outreach/community-posts.md` avec le README et les textes
  web FR/EN. Garder les scripts de statistiques et leurs tests dans une PR distincte.
- [x] **Ouvrir les PR**, vérifier les diff et attendre la CI verte avant fusion dans `main` (fusionnées le 2026-12-16, `4c88563` et `1a7cd3b`).
- [x] **Vérifier la mise en ligne** après le déploiement Pages. Contrôler les titres et descriptions
  de `/fr/mermaid-vers-word/` et `/mermaid-to-word/`, puis tester depuis le README GitHub les liens
  vers les vidéos et les documents avant/après. Refaire les deux manipulations dans Word.
  *2026-12-16 : titres et descriptions en ligne (FR/EN), les 8 liens du guide répondent 200. Les deux
  manipulations refaites dans Word 16 par COM sur des copies : `douleur.docx` = une seule image ; dans
  `formes.docx`, « Serveur web 1 » renommé et déplacé, ses deux connecteurs restent attachés et suivent, aussi
  après enregistrement et réouverture ; SmartArt : palette changée (flèches recolorées, pas noires), « Planifier »
  → « Plan », les trois autres libellés intacts. Ces fichiers datent d'avant les noms de formes = id Mermaid.*
- [ ] **Contrôler le prochain relevé quotidien** de `stats.yml` sur la branche `stats`. Vérifier
  que le tableau de bord compare les installations nettes hors sorties sur deux périodes de 30 jours.
- [ ] **Faire valider les brouillons par le mainteneur**, choisir les espaces qui autorisent ces
  annonces et publier les textes de `docs/outreach/community-posts.md` à une semaine d’intervalle.
  Consigner la date et le lien de chaque publication.
- [ ] **Mesurer les retombées** en comparant les installations, désinstallations et sources de trafic
  GitHub des sept jours avant et après chaque publication. Noter les sorties de versions concomitantes.

## Site à la hauteur de la promesse (audit du 2026-12-16)

Détail, mesures et captures : [`docs/specs/audit-site-2026-12.md`](docs/specs/audit-site-2026-12.md).

**Notre position (mainteneur, 2026-12-16).** La promesse est l'**interopérabilité Word ⇄ Markdown** dans son
ensemble (VISION.md : un document, en Markdown et en Word ; rien de perdu ; aucun éditeur imposé). Les diagrammes en
objets natifs (Mermaid, PlantUML, bientôt draw.io) en sont un aspect, le plus visible, pas la promesse
elle-même. Le site doit le dire dans cet ordre. « Sans rien perdre » = **bijection garantie sur un périmètre
déclaré ; tout le reste accepté, toléré et géré au mieux** (VISION.md, principe 1). Le projet se tient **à côté de Pandoc**, avec
sa propre épaisseur (diagrammes natifs, complément Word, extensions) : le dire, crédits visibles, jamais d'affiliation suggérée.

**Concurrents.** mdtoword.org et markdowntoword.io : convertisseurs génériques Markdown ⇄ Word, diagrammes en
images. MermaidToWord.com : spécialiste d'un aspect seulement, quelques diagrammes Mermaid (organigramme,
séquence, architecture, Gantt) en formes natives, tous les autres en images, un diagramme à la fois, pas de
document entier ni de retour vers Markdown. Site récent et actif (première archive le 2026-12-04, sitemap du
2026-12-15) : sa page est nette et montre le résultat tout de suite, c'est ce qu'on lui prend en exemple, pas
son périmètre. Ne pas l'attaquer ni se définir contre lui, mais ne pas lui laisser la requête « mermaid to
word » : les pages de conversion Mermaid et PlantUML restent parmi les plus soignées du site. Les diagrammes
sont la porte d'entrée, l'interopérabilité ce qui fait rester.

- [ ] **Test de conformance aller-retour**, préalable à la promesse : Markdown → `.docx` → Markdown sur le
  corpus public, en CI, comparé au texte d'origine. Ce qu'il couvre définit le périmètre de la bijection ;
  une page du site (et `docs/coverage.md`) le dit, avec ce qui est accepté et toléré au-delà.
- [ ] **Titre et promesse de l'accueil**, sept langues (arabe compris) : *Markdown ⇄ Word, sans rien perdre* (décidé le
  2026-12-16), adossé au test ci-dessus et à la page du périmètre ; d'ici là, *Le même document, en Markdown
  et en Word*. Les diagrammes modifiables en preuve dans le sous-titre, juste sous le titre. Garder la requête
  « Markdown vers Word (.docx) » dans le `<title>` (voir la section suivante).
- [x] **Aperçu instantané** (2026-12-17) : l'exemple de chaque page, dans chaque langue, rendu à la construction
  par le code de l'aperçu et le même `pandoc.wasm` (`scripts/instant-previews.mjs`, `dist/instant/`, 35 fichiers,
  ≈ 600 Ko en tout), montré tant que le moteur n'a rien dessiné si l'éditeur tient l'exemple et que SmartArt est
  coché (`src/instant-preview.mjs`). Vérifié dans Edge sans fenêtre, moteur retardé de 6 s : l'aperçu est rempli
  à 2 s, en français et en arabe.
- [x] **Progression du moteur dans l'aperçu** (2026-12-17) : tant que rien n'est dessiné, l'aperçu dit où en est le
  moteur : pourcentage, barre, débit mesuré de la connexion et temps restant (`src/engine-progress.mjs`). Le
  statut annonçait « 0,0 sur 62,5 Mo » alors que le réseau n'en transporte que 17,3 (gzip) : les octets montrés
  sont ceux du réseau, tirés du `Content-Length` de la réponse ; sans lui, pourcentage et temps restant seuls.
  Vérifié dans Edge sans fenêtre, moteur bridé à ~2 Mo/s, avec et sans `Content-Length`, en français et en arabe.
- [ ] ~~**Brouillon flou avant le moteur**~~ : écarté (agent, à la demande du mainteneur, 2026-12-17). Dessiner le
  texte autour des diagrammes sans Pandoc voudrait lire le Markdown nous-mêmes (règle 1) ; depuis l'aperçu
  instantané, il ne servirait qu'à un texte collé avant que le moteur soit prêt, et la progression ci-dessus dit
  déjà ce qu'on attend. À rouvrir seulement si une mesure sur téléphone réel montre une attente que rien ne couvre.
- [ ] **La preuve en image** : la vidéo du geste dans Word (`docs/showcase/`) sur l'accueil, image fixe si
  `prefers-reduced-motion` ; ajoute `media-src 'self'` à la CSP.
- [ ] **Page « Word vers Markdown »** dans les sept langues : la fonction existe, aucune page ne la dit.
- [ ] **Mise en page** : une seule grille (le convertisseur dépasse le titre à 1440 px), colonne de droite
  resserrée (moteur en une ligne d'état, options repliables), badges pour les personnes d'abord.
- [x] **« Ce que vous obtenez »** (2026-12-17, branche `feat/landing-showcase`) : l'accueil suit la maquette B2
  (audit §7) dans les sept langues. Héros *Le même document, en Markdown et en Word* avec la capture du vrai Word,
  boutons « Convertir un document » et « Word → Markdown » qui déplient le convertisseur sous le titre (audit §8 ;
  `#convert` le montre sans script) ; huit blocs à captures (formes, SmartArt, graphiques, révisions, légendes et
  tables des figures, retour vers Markdown, PowerPoint, LibreOffice), une section Pandoc créditée à son nom (quatre
  cartes Markdown → Word) ; un bouton « Essayer » par bloc charge son exemple et son format
  (`src/home-showcase.mjs`, `scripts/page-parts.mjs`, exemples `tryExamples` contrôlés par `check:examples`).
  Les pages de conversion gardent le convertisseur sous leur titre. Vérifié dans Edge sans fenêtre (1440 px,
  500 px, français et arabe) et par `test:site-a11y`, étendu au panneau replié et aux boutons « Essayer ».
- [x] **Accueil C, palette G** (2026-12-17, branche `feat/home-c`, audit §9). Ce que le mainteneur trouvait
  « scotché » dans B2 est remplacé par un seul cadre, Markdown → capture, au titre, dans sept onglets et pour Pandoc.
  Les tampons n'ont plus de légende (*ONLY WITH* / *MD2NATIVEDOCX*). Les captures sont recadrées sur le contenu.
  Palette G : Cloud Dancer, violet et aqua. Les questions, les autres conversions et les outils restent en dessous,
  inchangés ; les replier est à décider si la page paraît encore longue.
- [ ] **Références visuelles `.docx` et `.pptx` qui dérivent sous le seuil** : depuis le 2026-12-17 le job `visual`
  garde tout rendu qui diffère de sa référence, même sous 1 %, et publie l'artefact même vert. Le premier passage
  (run 50126747682, `a356b29`) en montre 26 `.docx` et 1 `.pptx` (`mindmap`), de 0,005 à 0,97 %, accumulés sur
  `main` depuis le rafraîchissement du 2026-12-07 : formes justes dans `block` (cylindre, ellipse, 3ac9341), texte
  plus grand dans `direction-and-asymmetric-shape` et `edge-types`, etc. Retrouver le commit de chacun, puis
  remplacer. Les 32 `.odt` ont été remplacés le 2026-12-17 (texte en sans, ae62e0c ; `direction-and-asymmetric-shape`
  et `order-flow` reroutés par LibreOffice, liens auparavant superposés désormais visibles).
- [ ] **Remarques de « Copier pour Word » montrées après un téléchargement** : tout organigramme avec un retour
  (boucle) affiche « links with several bends are pasted as free-form lines… » sous le `.docx` téléchargé, en
  anglais, alors qu'elle ne concerne que la copie. Les montrer seulement après Copier pour Word, traduites. Les
  exemples de l'accueil évitent les boucles pour cette raison (cycle du SmartArt remplacé par un processus et un
  organigramme dans `tryExamples.smartart`).
- [ ] **`lang: zh-CN` dans le Markdown** : Pandoc cherche `translations/zh.yaml`, qu'il n'a pas (ses fichiers sont
  `zh-Hans` et `zh-Hant`), et avertit « Could not load translations for zh-CN ». La langue passée par la page ne le
  déclenche pas. Faire correspondre `zh-CN`/`zh-SG` à `zh-Hans` et `zh-TW`/`zh-HK` à `zh-Hant` pour les traductions,
  en gardant le `w:lang` de Word ; l'exemple chinois de l'accueil se passe de `lang:` d'ici là.
- [ ] **Comparaison honnête** sur l'interopérabilité entière (diagrammes, document, retour vers Markdown,
  formats, outils, licence), chaque affirmation vérifiée dans Word et datée. **Sans nommer aucun concurrent ni le
  critiquer** (mainteneur, 2026-12-17) : des affirmations générales seulement (« la plupart des convertisseurs… »).
- [ ] **Accessibilité** : lien d'évitement, héros dans `<main>`, tailles minimales, puis passage clavier + zoom 200 %
  et 320 px + contraste élevé émulé + arbre d'accessibilité faits le 2026-12-17 (`npm run test:site-a11y`,
  TESTING.md §9 ; 13 défauts corrigés, audit §4.3 point 12). Reste l'écoute réelle avec NVDA et les thèmes de
  contraste de Windows, à la main (TESTING.md §9).
- [x] **Identité** (2026-12-17) : IBM Plex Sans + Plex Sans Arabic + Plex Mono, renommées « md2n » (OFL, *Reserved
  Font Name*), servies par le site et découpées par écriture ; violet seul, titre sans dégradé ; `og-image.png`
  reprise. Détail : audit §6.
- [ ] **Panneau dépliant** (décidé le 2026-12-17, audit §8) : les boutons du héros déplient le convertisseur sous
  le titre ; moteur toujours chargé dès l'arrivée, aperçu instantané à l'ouverture. **À explorer plus tard**, rien
  d'engagé : charger le moteur seulement sur intention (survol, focus, toucher) quand la connexion est lente,
  pour ne plus faire payer 17 Mo à qui vient lire ; compiler pendant le téléchargement (`compileStreaming` sur une
  branche du flux, l'autre pour le SHA-256, instancier seulement après la vérification) ; mesurer la compilation
  sur un téléphone réel. ~~Vérifier si l'aperçu en direct démarre le moteur malgré `saveData`~~ : c'était le cas,
  corrigé le 2026-12-17 (l'aperçu attend un moteur démarré par la page, `worker.mjs`) ; vérifié, aucune requête de
  `pandoc.wasm` en mode économie de données, l'aperçu instantané affiché quand même.
- [ ] **Page « Fonctions »** (idée du 2026-12-17) : la liste entière de `docs/specs/inventaire-fonctions.md` sur le
  site, sept langues, générée à la construction : un module de données sur le modèle de `commitments.mjs`, plus
  les tables tirées du code (types de diagrammes et ce qu'ils deviennent, options de la CLI, réglages VS Code,
  outils MCP) ; un bouton « Essayer » par ligne qui charge l'exemple. Pas de wiki GitHub (hors du domaine, pas
  traduit, décroché du code).
- [ ] **Finitions** : premier affichage mobile sous 1,8 s, lien de partage dans le fragment d'URL, coloration
  légère du Markdown faite maison.

### Arabe et écritures de droite à gauche (site en arabe le 2026-12-16)

Le site parle arabe (`src/lang/ar.mjs`, pages en `dir="rtl"`, aperçu qui suit le `dir:` du document). Vérifié
dans le vrai Word : avec `dir: rtl`, paragraphes, titres et tableaux sont corrects ; sans, le texte arabe est aligné
à gauche et sa ponctuation mal placée. Depuis le 2026-12-17 (décision du mainteneur), un `lang:` de droite à gauche
sans `dir:` donne `dir: rtl`, sur toutes les surfaces ; la langue par défaut de l'outil, jamais. Les libellés arabes des diagrammes (formes, SmartArt, graphique) s'affichent
bien. Restes :

- [ ] **Libellés de sens mixte dans les diagrammes** (arabe suivi de chiffres ou de latin, « الإصدار 2.0 ») :
  essayer `rtl="1"` sur le paragraphe DrawingML de la forme quand le libellé commence par une lettre de droite à
  gauche, puis regarder dans Word. Les libellés d'un seul mot sont déjà justes.
- [ ] **Relecture de l'arabe** par une personne arabophone (traduction faite par l'agent, arabe standard).
- [ ] **Complément Word, extension VS Code et Obsidian en arabe** : ils restent en six langues.

## Référencement naturel de Word et PowerPoint

Objectif du 2026-12-08 pour chacune des requêtes exactes `md word`, `md docx`, `md pptx` et
`mmd pptx` : atteindre la première place organique, sans publicité, et figurer parmi les trois outils
que l’IA de Google recommande dès sa première réponse. Premier marché proposé : France, en français.

- [ ] **Relever Search Console et Bing Webmaster chaque jour** (décidé par le mainteneur le 2026-12-15 : pas de
  conflit avec la décision « pas de compteur sur le site » du 2026-12-05, qui citait déjà Search Console comme source
  d'audience ; rien ne change sur le site, on lit ce que les moteurs savent déjà). Impressions, clics et position
  moyenne par requête et par page, ajoutés à `scripts/stats.mjs` et au tableau de bord. **Gestes du mainteneur** :
  ajouter un compte de service Google comme utilisateur de la propriété de domaine `md2nativedocx.com` (API Search
  Analytics), créer une clé API Bing Webmaster ; ensuite l'agent pose les deux secrets de l'Action et écrit le reste.
- [ ] **Établir le point de départ.** Pour chaque requête, relever dans Search Console la page affichée,
  les impressions, les clics et la position moyenne en France sur 28 jours. Comparer à la période
  suivante. Tester aussi chaque requête en français dans une conversation neuve, sans nom de marque ni
  relance. Dater le relevé, noter si une réponse IA apparaît, les outils cités et leur ordre. Le
  [relevé du 5 décembre](docs/specs/carnet-idees-produit.md#ce-que-répond-lia-de-google-relevé-du-5-décembre-2026)
  fournit le premier témoin pour `md docx`.
- [ ] **`md word` et `md docx` — une même page.** Sur l’[accueil français](https://md2nativedocx.com/fr/),
  essayer le titre « Convertir Markdown en Word (.docx) gratuitement | md2nativedocx ». Mettre en avant
  l’ouverture d’un fichier Markdown ordinaire. Proposer un exemple Markdown et son Word téléchargeable
  où le lecteur peut modifier un libellé Mermaid et un message de séquence PlantUML.
- [ ] **`mmd pptx` — première cible PowerPoint.** Sur la [page Mermaid vers PowerPoint](https://md2nativedocx.com/fr/mermaid-vers-powerpoint/),
  nommer les deux formats dans le titre. Fournir un fichier `.mmd` à ouvrir et le `.pptx` correspondant
  pour que le visiteur puisse déplacer une forme dans PowerPoint.
- [ ] **`md pptx` — tout le Markdown vers PowerPoint** (décidé le 2026-12-15 : on couvre le cas général).
  [ADR 0019](docs/adr/0019-markdown-to-pptx-with-pandoc.md), **proposé**, à valider avant tout code : Pandoc écrit le
  `.pptx` (titres, puces, tableaux, notes, colonnes, avec la convention de diapositives de Pandoc, aucune syntaxe à
  inventer), chaque diagramme y entre comme image témoin puis est remplacé par les formes natives d'ADR 0010 ; la règle 7
  gagne un paragraphe `.pptx`. Le chemin « une diapositive par diagramme » reste pour `.mmd`. Essai de validation : un
  compte rendu Markdown dont on retrouve les intertitres, les puces et les diagrammes modifiables dans PowerPoint.
  Ne le promettre sur le site qu'une fois livré.
- [ ] **Distribution sans publicité.** Proposer à des mainteneurs de manuels Markdown un bouton
  « Télécharger ce guide en Word » lié au DOCX de leur version publiée. Viser dix manuels qui
  l’adoptent et documentent leur conversion. Proposer aussi le convertisseur au
  [répertoire des intégrations communautaires Mermaid](https://mermaid.js.org/ecosystem/integrations-community.html).

## Retours d'usage : échantillon de diagrammes réels (2026-11-30)

2 446 blocs Mermaid pris dans des fichiers Markdown publics de GitHub (recherche de code, au plus 2 fichiers
par dépôt). Contenu de tiers : **jamais commité**, seuls des cas réécrits entrent dans les tests. Mesure :
`renderDiagram()` sur chaque bloc, puis `tools/mermaid-differential/differential.mjs --examples <fichier>`.

Aucun échec ni blocage (plus lent : 0,2 s). Corrigé le jour même dans l'analyseur d'organigrammes (libellé
après un espace, identifiants hors ASCII, liens à deux pointes, `@{…}` après un libellé) : les diagrammes
qui perdent ou inventent un élément passent de 73 à 34 sur 1 920 comparés. Restent, par ordre d'intérêt :

- [ ] **Lisibilité, le plus fréquent** : 463 organigrammes sur 973 sont réduits sous 7 pt, dont 305 sous
      5 pt et 100 sous 3 pt (avant la mise en page compacte). Sur les 677 dessinés en formes natives :
  - [x] Mise en page compacte (2026-11-30), direction et page inchangées : écarts 30/40, marges 1,35 en
    largeur et 1,15 en hauteur, caractères CJK larges, interligne simple, cylindres agrandis. 470 → 366
    sous 7 pt ; boîtes qui débordent dans Word sur 60 diagrammes : 38 → 25. Livré avec : côtés des liens
    choisis d'après les bords et le sens du schéma (`facing-sides.ts`, `.docx` et `.odt`) et points de
    détour de Dagre en deçà de ces côtés écartés (liens dessinés à travers une boîte : 529 → 0 sur 7 339,
    mesuré sur le tracé `.docx`) ; place des titres de sous-groupe réservée par bandes (cadres qui se
    chevauchent ou dépassent de leur parent : 46 diagrammes en défaut → 1).
  - Débordements restants : libellés d'arête et titres de sous-graphe quand le dessin est très réduit.
  - ~~Second lien entre deux nœuds déjà reliés posé sur le premier (`.docx` et `.odt`, vu le 2026-12-01)~~ :
    fait le 2026-12-07. Il part et revient par le même côté, sur le premier couloir libre à côté d'eux
    (`parallel-edges.ts` ; `.docx` : `bentConnector3` comme Office, `u-turn-connector.ts` ; `.odt` : connecteur
    de LibreOffice, couloir donné par son espacement de ligne). Vu dans Word (PDF) et LibreOffice,
    `test:oxml-validate`, `test:odf-validate`, `test:word-connectors` et `test:odf-connectors` verts
    (`test-corpus/word-verification/parallel-links.md`). Restes :
    - Lignes de base visuelles à rafraîchir au prochain passage du job visuel (`bidirectional`,
      `direction-and-asymmetric-shape`, `medium-realistic`, `order-flow`, `.docx` et `.odt` ; `swimlane`,
      `.odt` seul, depuis la correction du 2026-12-07 ci-dessous).
    - ~~`.odt`, LR de `odt-connector-labels.md` : « cancelled » mal estimé, couloir de « damaged » à ~10 px~~ :
      fait le 2026-12-07. Deux causes, mesurées sur les tracés que LibreOffice réécrit (`svg:d`) : Writer
      dessine l'espacement de ligne d'un connecteur 2540/1440 fois trop loin (il le lit en twips ; de 0,1 à
      2 cm, et il réécrit la même valeur), si bien que chaque couloir `.odt` était à 1,76 fois sa place ;
      et `elbowRoute` faisait remonter un L à travers sa propre boîte, là où LibreOffice sort d'abord droit
      puis passe au milieu de l'écart entre les boîtes. Estimation déplacée dans `odf-connector-route.ts`,
      testée contre ces tracés ; espacement du couloir écrit divisé d'autant ; ancre du libellé tirée du
      tracé estimé ; entre deux côtés à égalité, celui qui ne frôle pas une boîte. Couloirs
      (`parallel-edges.ts`, `.docx` aussi, sans effet sur le corpus) : un couloir entièrement libre d'abord,
      sinon un qui partage le départ d'un point de collage avec un autre lien, s'ils s'écartent nettement.
      Vu dans LibreOffice (PDF), `test:odf-validate` et `test:odf-connectors` verts.
    - Une paire seule `A -->|x| B`, `B -->|y| A` devient un cycle SmartArt à deux nœuds : libellés de lien
      collés aux nœuds, boîtes empilées malgré `LR`, flèche double. À juger : formes plutôt que SmartArt ?
  - Page paysage quand elle aide : livrée le 2026-11-30, option désactivée par défaut
    (`layout.landscapeDiagrams` ; essai préalable dans Word, `test-corpus/word-verification/page-paysage-*`).
    Restes : les types autres que l'organigramme ne mesurent pas leur texte ; `.odt` non concerné.
  - Écartée : direction inversée automatiquement (364 → 238, mais contre le choix de l'auteur ; la
    notice le conseille déjà). Le découpage (sous-graphes, parties disjointes) n'est pas essayé.
**Lot 0.16.0 (décidé le 2026-12-01, points 1 à 7) : fait le même jour, publié le 2026-12-02.** Le point 7 a été lu comme le
libellé d'un lien détourné dans le `.odt`, à côté du trait. Écarts avec Mermaid sur l'échantillon réel (sa
reconstruction est dans la mémoire de l'agent, `run.mjs` puis `differential.mjs --examples`) : 307 → 211 ;
officiels toujours 312/312.

- [ ] **Langue de vérification du `.pptx`** : `packages/pptx` marque tout texte `lang="en-US"`, cet export
      n'ayant pas de langue de document. Pour le `.docx`, fait le 2026-12-05 : SmartArt (`fr-FR` en dur) et
      graphiques (`en-US`) prennent la langue de `styles.xml` à l'assemblage (`drawingLanguage.mjs`) ; sans
      marque, Word aurait pris sa langue d'édition (essayé). Vérifié dans Word : `de-DE` 1031, `ja-JP` 1041.
- [ ] **Gabarit sans police est-asiatique** (trouvé le 2026-12-01, à vérifier dans Word avant de changer, cf. R4) :
      `theme1.xml` a `<a:ea typeface=""/>` sans la liste de polices par écriture du thème Office
      (`<a:font script="Hans" …/>`, `Jpan`, `Hang`, `Hant`…) et les styles par défaut ont
      `w:eastAsiaTheme="minorHAnsi"` : le chinois est en Aptos, sans ces glyphes, et Word choisit une police de repli
      caractère par caractère (COM : `NameFarEast = +Corps`). Effets vus : en SmartArt des caractères plus gras
      que leurs voisins (`等待支付服` dans `等待支付服务商确认付款结果`) ; des lignes plus hautes que prévu, d'où un
      dernier débordement de `test:word-overflow` (libellé chinois dans un double cercle). Touche aussi le texte
      courant en chinois, japonais, coréen.
- [ ] 222 diagrammes gardent un écart avec Mermaid, surtout de texte : à trier entre choix assumés, artefacts
      du comparateur (identifiants `subGraphN` générés par Mermaid) et défauts. ~~`<br>` visible dans les
      transitions d'état, HTML brut dans les libellés, `\n` dans les organigrammes~~ (point 1, fait le
      2026-12-01 ; restent, voulus, les balises inconnues comme `List<Item>`, que Mermaid efface :
      `docs/coverage.md`).
- [ ] Classes : génériques complexes (`Functor~F~` devient une classe de plus), nom à point, `class X { }`.
- [ ] Liens vers un sous-graphe depuis son intérieur, ou vers un sous-graphe vide : ignorés avec avertissement.
- [ ] C4 : un diagramme gagne un élément. (~~États : `A --> B： texte`~~, point 5, fait le 2026-12-01 :
      `：` lu comme `:` avec un avertissement ; Mermaid en fait un état parasite, écart assumé, `docs/coverage.md`.)
- [ ] 494 diagrammes de types sans comparateur n'ont été vérifiés que par l'absence d'échec.

## Retours du benchmark agents (projet séparé)

Le banc `md2nativedocx-agent-benchmark` mesure si un agent IA produit un meilleur DOCX avec ce moteur
que sans. Son cahier des charges, ses protocoles, ses résultats et ses propres chantiers (TODO du banc)
vivent dans ce dépôt séparé, avec un évaluateur indépendant ; seul ce qu'il demande au moteur est suivi
ici. Repères : 5/54 sans moteur contre 24/54 avec (0/45 contre 18/45 sur les tâches graphiques) ;
36/36 quand l'agent convertit le Markdown entier en un appel guidé, contre 17/36 avec un CLI
facultatif ; 18/20 documents inédits passent la grille Word complète.
[Notebook Kaggle public](https://www.kaggle.com/code/nbridelancetb/editable-word-diagrams-md2nativedocx-benchmark).

- [ ] **Connecteurs routés : reste après le passage au `bentConnector5` (2026-11-24).** Un détour de
  flowchart est désormais un connecteur coudé de Word, attaché (`translator/elbow-connector.ts`) ; la
  géométrie libre ne reste que si aucun couloir de Dagre n'est dégagé. Vérifié par rendu dans Word et
  PowerPoint (LR, TB, BT, RL ; F02, S02, S03 ; F16, le même raccourci dans le rapport multipage du banc,
  rendu dans Word le 2026-11-25 : détour sous les nœuds, attaché aux deux bouts). Reste : (1) l'œil du
  mainteneur sur `test-corpus/word-verification/routed-connectors.docx`, après déplacement d'une forme :
  Word recalcule alors le chemin lui-même et peut traverser un nœud (mesuré par le banc), comme pour tout
  connecteur ; (2) LibreOffice Writer, à l'ouverture du
  `.docx`, retrace lui-même ces détours en ligne droite à travers le nœud : il ignore les réglages des
  `bentConnector4`/`5` (attachés ou non ; il respecte ceux du `bentConnector3`) et faisait déjà de même
  avec l'ancienne géométrie libre (rendus identiques avant et après, baselines `test:visual` inchangées).
  Limite de LibreOffice, notée dans le manuel ; le `.odt` n'est pas concerné. Bug à signaler à LibreOffice (décision du mainteneur).
  Détail dans le banc : `ROUTED_CONNECTOR_RESULTS.md`.
- [x] **Diagramme haut et étroit rendu carré dans Word.** Vu le 2026-11-26 par `test:word-pagination` :
  un flowchart de 30 étapes en `TD` est réduit dans un carré de la largeur utile (468 × 468 pt sur Letter,
  451 × 451 pt en A4), pas à la hauteur utile (650 et 698 pt). Cause : `MIN_SAFE_ASPECT_RATIO`
  (`ooxml-translator.ts`) élargit tout cadre haut de plus de 7,5 in à un rapport 1:1, pour contourner un
  LibreOffice qui n'affichait rien au-delà (environ 25 rendus contrôlés à l'époque, version non notée ;
  jamais vérifié dans Word). Le lecteur Word perd ainsi 28 % de la hauteur. Effet limité ici
  (texte à 2 pt au lieu de 2,8 pt, illisible dans les deux cas, et l'avertissement le dit).
  **Le défaut LibreOffice a disparu (vérifié le 2026-11-26)** sur la version épinglée 26.2.7.3 (MSI
  officiel signé TDF, extrait sans installation) et sur 26.8.3 : rembourrage désactivé, 15 flowcharts
  `TD` (6 à 30 étapes, 1 à 4 colonnes, rapport largeur/hauteur de 0,78 à 0,03) et 3 diagrammes de
  séquence (10 à 50 messages) passés en PDF. Toutes les étiquettes y sont et les formes sont dessinées.
  Le contournement touche aussi plus que prévu : avec lui, un flowchart `TD` de 6 nœuds sort déjà en
  468 × 468 pt.
  **Rembourrage retiré le 2026-11-27.** Le dessin prend la hauteur utile moins 0,75 in, gardés pour un
  titre au-dessus (`DEFAULT_MAX_DRAWING_CY` dans `canvas.ts`, et `resolveMaxDrawingExtentEmu` du CLI pour
  une page choisie) : sans cette marge, Word laisse le titre seul en bas de la page précédente.
  `test:word-pagination` place désormais le diagramme haut juste sous son titre et exige qu'il remplisse
  plus de 85 % de la hauteur utile ; il passe dans Word (Letter et A4), et échoue avec une marge nulle
  (titre orphelin sur les deux variantes). Avec LibreOffice 26.2.7, les 65 `.docx` et 32 `.odt` du banc
  visuel tiennent sur une page avec leur titre : le rendu de la page 1 par `test:visual` reste valable.
  - [x] Baselines `test:visual` revues une à une et remplacées le 2026-11-27 (23 images, rendues par le job
    CI `visual` de `07244dd`) : 14 `.docx` et 8 `.odt` hauts, même tracé, agrandis jusqu'à la nouvelle
    hauteur, rien de coupé, dessin toujours en page 1 sous son titre ; le `.pptx` `sequence`, même taille,
    décalé d'environ 40 px vers la droite car la diapositive centre désormais le cadre réel, plus le cadre
    élargi.
- [ ] **Fiches de syntaxe dans la skill pour agents** (`plugin/skills/md2nativedocx/SKILL.md`). Le pilote
  « Mermaid de mémoire » du banc (`MERMAID_AUTHORING_RESULTS.md`, 2026-11-23) : 13/21 diagrammes fidèles de
  mémoire, 18/21 avec un court exemple de la même famille ; les écarts portent sur la séquence, le Gantt et
  le C4, pas sur l'organigramme. La skill liste les types sans en montrer la syntaxe. Attendre le volet
  « connaissance des syntaxes » du banc (`KNOWLEDGE_PROTOCOL.md`, décidé le 2026-12-12 : Markdown, Mermaid,
  PlantUML) pour savoir quelles familles en ont besoin, puis écrire des exemples courts pour celles-là
  seulement, dans un fichier que la skill référence plutôt que dans son corps.
- [ ] **Rapport de conversion exploitable par un agent.** Le bloc concerné est fait (2026-11-25) : chaque
  avertissement porte le numéro de son diagramme et la ligne de sa clôture d'ouverture
  (`diagram 2, line 14: ...`) dans le `.log`, la sortie du CLI et la réponse MCP, et en données dans
  `convert().diagnostics` (marqueur `md2nativedocx-diagram:` du filtre Lua ; ligne omise si les clôtures
  du source ne correspondent pas une à une aux blocs vus par Pandoc). Reste la **cause en code stable**
  (`unsupported-line`, `smartart-fallback`…) : les avertissements de `renderDiagram()` sont des chaînes,
  en faire des objets change l'API publique de `core` → décision du mainteneur. Le banc mesurera d'abord
  l'effet du bloc localisé (un avertissement réel fait passer la reprise de 9/12 à 11/12).
  Fait le 2026-11-26 (décision du mainteneur) : « Native shapes used (…) » (un flowchart correct que
  SmartArt ne prend pas : boucle, fusion, sous-graphe) n'est plus un avertissement mais une note
  (`RenderMetadata.notes`, `convert().notes`, ligne `md2nativedocx (info):`, section « Notes » du `.log`,
  `notes` dans la réponse MCP), placée comme un avertissement et hors de `Warnings: N`. À trancher si le
  banc le demande : d'autres messages sans correction possible du source (« Frontmatter options … are not
  applied », « Interactive directives … are not exported ») pourraient suivre le même chemin.

## R. Robustesse (incident `flux_arcs`, 2026-11-13) — clos, restes ci-dessous

R1 à R3 sont faits et publiés (0.8.1 à 0.8.3) : écriture sûre de la sortie, bloc non fermé signalé,
contrôle Word honnête, fins d'instruction, couleurs de texte, sous-graphes, durcissements de sécurité.
Plan, journal et constats vérifiés : `docs/history/TODO_ARCHIVE.md`, section « 2026-11-19 — §R
robustesse » ; récit : `docs/history/incident-flux-arcs-2026-11.md`.

Restes de R1 à R3 :

- [x] **R2.1, diagrammes de séquence** (2026-11-19, décision du mainteneur : compatibilité 1:1 avec
      Mermaid) : `;` y finit une instruction, même entre guillemets ou parenthèses ; `#59;` reste un `;`
      littéral ; le texte après un `;` qui n'est pas une instruction devient un avertissement.
- [ ] **npm** : « Require two-factor authentication and disallow bypass 2fa tokens » sur les 5 paquets
      (`mcp` compris) et vérifier que l'ancien jeton classique est révoqué (il n'est plus dans `.env`).
      Mainteneur, ou Claude in Chrome sur npmjs.com.

### R4 — Gabarit et compatibilité Word : vérifier dans Word avant de changer (branche `fix/reference-docx-parity`)

- [x] **R4.1 `w:latentStyles` et `a:objectDefaults` : mesuré dans Word, pas rétablis** (2026-11-19, Word
      piloté par COM, comparé à un document Word vierge et au gabarit de Pandoc). Leur absence n'est pas
      un défaut : sans `latentStyles`, la galerie de styles est celle d'un Word vierge (celle de Pandoc la
      remplace par Compact, First Paragraph, Author…) ; sans `objectDefaults`, une forme insérée par
      l'utilisateur prend les défauts de Word (en mode 15 : fond d'accent, texte blanc centré, comme un
      document vierge ; en mode 12 : fond blanc, texte noir, exactement comme avec le gabarit de Pandoc).
      Seul écart corrigé : `w:qFormat` sur `Caption` et `TOC Heading`, pour que « Légende » et « En-tête
      de table des matières » soient dans la galerie comme dans un Word vierge.
- [x] **R4.2 `compatibilityMode` = 15 : mesuré, pas adopté** (2026-11-19). Pandoc n'écrit aucun
      `w:compat`, donc Word ouvre en mode 12. Corpus rendu page par page dans Word (COM), mode 12 contre la
      même archive avec seulement `w:compat` ajouté : `all-types-mega` 42/42 pages (11 légèrement
      décalées), `markdown-features` et `combined-settings-demo` inchangés en nombre de pages, **le manuel
      passe de 65 à 77 pages**. Cause : en mode 15, Word recalcule la largeur automatique des colonnes des
      tableaux Pandoc (sans largeur fixe) ; dans un tableau « source | diagramme », la colonne de texte tombe
      à quelques caractères et le dessin déborde à droite. La règle sous l'en-tête de tableau disparaît aussi.
      Preuves : `test-corpus/word-verification/assets/r4.2-compat15/`. Gain du mode 15 (formes ajoutées par
      l'utilisateur à l'aspect actuel, plus de mention « Mode de compatibilité ») inférieur à ce coût. À
      rouvrir seulement si les tableaux reçoivent des largeurs fixes, ce qui touche les propriétés de
      tableau de `document.xml`, hors de la liste de la règle 7 : **escalade**.
      **Fait nouveau (2026-12-05)** : en mode de compatibilité, le vérificateur d'accessibilité de Word ne
      s'exécute pas (« Accessibilité : non disponible » dans la barre d'état, vu sur une sortie du CLI) : un
      argument de plus pour rouvrir R4.2, au mainteneur.
- [ ] **R4.3 Formes de sous-graphe** (`<wps:bodyPr/>` nu, sans `wps:style`) : valides au schéma.
      Les aligner sur les nœuds seulement si un round Word montre une différence.
- [x] **R4.4 Titre de sous-graphe à l'échelle 1** *(mergé `9dfdb65`, publié en 0.8.3 ; correctif écrit 2026-11-16 sur `fix/subgraph-title-font` : titre 10 pt, marges verticales à 0, en OOXML et ODF ; rendu Word vérifié 2026-11-16 par pilotage COM : le titre tient sur une ligne ; à confirmer à l'œil par le mainteneur, `titre-sousgraphe-avant/apres.docx`). **Bug trouvé au passage et corrigé** : un sous-graphe listé avant celui qu'il contient perdait l'imbrication (`buildGraph` rattachait l'enfant avant de l'avoir créé) : cadre extérieur écrasé à 0 de large, ou niveaux empilés (`nested-3-levels`)* *(constaté dans Word le 2026-11-16, sur `subgraph-direction.docx`, mais pas dû à R2.4 : `nested-3-levels.docx`, réduit à ~50 %, est correct)* : la barre de titre fait `SUBGRAPH_TITLE_HEIGHT` = 24 px (≈ 18 pt) pour un texte de 12 pt (`NODE_FONT_SIZE_HALFPT`), plus les marges `tIns`/`bIns` : à l'échelle 1, le titre touche ou mord la bordure. Piste : police du titre plus petite (ou barre plus haute), mais cela déplace tous les diagrammes à sous-graphes et leurs golden : round Word avant adoption. Contrôle de non-régression : `nested-3-levels.docx` et `swimlane.docx`.
- **Écarté sans preuve d'un problème** : envelopper `wpc` dans `mc:AlternateContent`, car ce rendu a
  été validé de nombreuses fois dans Word réel. Corriger les erreurs de Pandoc en post-traitement :
  hors de la liste fermée de la règle 7 d'AGENTS.md (`styles.xml` / `numbering.xml` d'une sortie
  Pandoc), donc **escalade** si un jour c'est utile.

### R5 — Architecture : ce qu'on retient de la proposition « 4 étages »

L'ADR 0012 interdit de réécrire un traducteur qui fonctionne. On ne fait **ni** IR complète, **ni**
builder XML générique. On garde ce qui s'extrait sans refonte :
- [x] l'étape de normalisation en entrée, qui est R2.1 (`parser/normalize-statements.ts`, reste `sequence`) ;
- [ ] une fonction unique `buildWordShape()` dans `ooxml-translator.ts`, introduite uniquement là où
      R2 / R4.3 modifient déjà le code ;
- [ ] des types bornés (`HexColor`, coordonnées EMU finies et positives) seulement aux endroits
      où un bug réel les justifie.

### Décisions demandées au mainteneur (escalade AGENTS.md)

- Manifeste hors bande au lieu des marqueurs (contrat public de `renderDiagram()`).
- `eslint-plugin-regexp` ou `recheck` (nouvelle dépendance).
- ~~Option de `convert()` pour refuser les ressources externes~~ : faite (`sandbox`, `--sandbox`, `MD2NATIVEDOCX_SANDBOX`).
- Test « vrai Word » en CI : les runners GitHub n'ont pas Word. Pour l'instant, round manuel avant
  chaque release ; une machine Windows avec Office en runner auto-hébergé serait une décision de
  coût et de sécurité.

## 0. Cible LibreOffice / ODF (phase 1 : `.odt` pour les flowcharts) — reprend après §R

Phase 0 terminée le 2026-10-08 : spikes S0 à S5 sous `docs/adr/spikes/spike-odf-*`, conclusions et
décisions (API, licences, règles) dans `docs/adr/0013-odf-output-phase-0.md`.

Phase 1 terminée le 2026-10-08 (détail des items fermés : `docs/history/TODO_ARCHIVE.md`,
section « 2026-11-13 — phase 1 ODF »).

Limites connues de la phase 1, à reprendre :

- [ ] Formes prédéfinies à zone de texte étroite (triangle, accolades, `das`, sous-routine) : le texte
      se coupe au milieu des mots.
- [ ] Les options de page et de typographie ne s'appliquent pas au `.odt` (A4, marges 2,54 cm).
- [ ] Pandoc 3.1.3 écrit un `abstract` hors paragraphe (invalide, aussi avec son propre gabarit).

Ensuite, dans l'ordre :

- [ ] Phase 2 (spec 05 §5-§6) : mesurer la voie 1 (conversion du fragment OOXML en ODF) sur trois types
      variés avant d'étendre aux 28 autres types.
- [x] Export `.odt` dans l'extension VS Code : livré en 0.8.0 (`ff8f564`, menu « Exporter en LibreOffice (.odt) »).
- [ ] Porte B (extension LibreOffice, spike S4). Présentation sur le bug 172531 seulement avec une
      première version montrable.

## 1. En attente du mainteneur

- **Publication npm « par étapes » (staged publishing) ?** (constat du 2026-12-11) npm propose désormais qu'un
  éditeur de confiance ne fasse que préparer une version (`npm stage publish`), publiée après approbation du
  mainteneur sur npmjs.com, et marque la publication directe « Not recommended ». `publish.yml` publie
  directement (case *Allow npm publish* cochée pour `md2nativedocx` le 2026-12-11, comme pour les autres).
  À trancher : plus sûr, mais chaque release demande alors un geste à la main.

- **Annonces du convertisseur dans le navigateur, restes** (2026-12-05). Règle retenue : on corrige
  toujours un ancien post devenu faux (exactitude : il reste trouvable par recherche, lien ou épingle,
  mais ne notifie personne) ; on publie un nouveau message seulement pour une vraie nouveauté
  (visibilité), un seul par serveur ou communauté. Prochaine nouveauté qui le justifie : l'add-in Word.
  - Discord Mermaid : fait (#showcase : intro corrigée et réponse en bas du salon, qui cite l'ancien
    post ; #plugins : intro corrigée seulement, pas de second message le même jour) ;
  - Slack Write the Docs : un **nouveau message** dans #community-showcase (une réponse dans l'ancien fil
    n'est vue que de ceux qui le suivent) ; brouillon prêt, à envoyer par le mainteneur ;
  - LinkedIn : un nouveau post (français) ; brouillon prêt, à publier par le mainteneur.
- **Retours d'usage réels** (point 4 de l'ordre de travail). PlantUML : séquence, classes, états et
  activité sont livrés (0.9.0 à 0.12.0), tous les exemples officiels passent ; aucun vrai diagramme du
  mainteneur n'a encore été essayé. Restes connus : barres fork/join (activité), états composites en
  boîtes imbriquées (Mermaid aussi), notes non dessinées. Les autres types PlantUML deviennent une note.

## 2. Faisable par l'agent

- [ ] **Conformité Mermaid, objectif 1:1** (décidé le 2026-11-19 ; proposé dès 2026-09 par
      `docs/adr/spikes/spike-gantt-parser/spike.md`, jamais fait). Le bug du `;` en séquence a été trouvé
      par un utilisateur, pas par un test : c'est ce que ce chantier doit rendre impossible.
      - [~] **Étage 1 — exemples officiels** (`test-corpus/mermaid-official/`, `mermaid@12.3.0`, 541 exemples ;
            `node scripts/mermaid-conformance.mjs --report` ; verrou CI : `mermaid-official.test.ts`). Au
            2026-11-19 : **379 propres (70 %)**, 112 avec avertissement, 50 de types pas encore dessinés (note),
            0 mal typé, 0 échec (départ : 304, et 50 dessinés comme des organigrammes). Après agentflow + usecase : **406 propres** (75 %), 14 de types pas dessinés. Faits : en-tête YAML
            central, types agentflow/railroad/usecase reconnus (note), `;` en séquence, organigrammes (ids de
            lien `e1@-->`, libellés entre guillemets sur plusieurs lignes, `click` écarté exprès).
            Reste, par ordre de rendement (détail : `REPORT.md`) :
            - ~~**ER (19)**~~ : relations en toutes lettres, alias, `direction`, relation sans espaces, noms entre
              guillemets (faits avant) ; ~~`subgraph`, `style` / `classDef` / `:::` / `class`~~ (faits le 2026-11-21 :
              `ErDiagram.groups`, `ErEntity.group` / `fill` / `stroke` / `textColor`, mise en page des groupes par le
              moteur des organigrammes via `LayoutOptions.nodeSizes` ; vus dans Word et LibreOffice, `.pptx` validé) :
              **25/25**, étage 1 à **492 propres (91 %)** ;
            - ~~**Gantt (7)**~~ (fait le 2026-11-21) : dates résolues en passes comme Mermaid (références avant),
              `ms`/`s`/`m`, `dateFormat X`/`x`, `includes`, `weekend friday`, `inclusiveEndDates`, `vert` ; axe
              continu borné à 880 px, puis à la largeur que la page laisse (2026-12-01, `gantt/time-axis.ts`), `axisFormat` (sous-ensemble de `d3-time-format`),
              `tickInterval`, `weekday` ; jours exclus grisés ; jalon centré comme dans Mermaid. **10/11**, le
              dernier garde volontairement son avertissement (`tickInterval 1decade`, que Mermaid ignore aussi) ;
              comparateur Gantt au différentiel : **11/11 identiques** ; étage 1 à **498 propres (92 %)**. Sortie
              inchangée octet pour octet pour un Gantt de 40 jours ou moins (fixture visuelle comprise). Vu dans
              Word (`test-corpus/word-verification/gantt-axis.*`). Ajouts d'API, optionnels : `GanttTag` `'vert'`,
              `GanttChart.axisFormat` / `tickInterval` / `weekday` / `shadedDays`, type `GanttTickInterval`.
              Reste : `displayMode: compact` (en-tête YAML, non transmis au parseur ; couvert par la notice
              « options non appliquées »).
            - ~~**mindmap (4)**~~ (fait le 2026-11-21) : parseur refait sur la grammaire de Mermaid 12.3 (libellé
              entre guillemets sur plusieurs lignes, `::icon` / `:::` rattachés au dernier nœud ajouté comme
              `decorateNode()`), tout libellé lu en Markdown comme Mermaid (`parser/label.ts`, partagé avec les
              organigrammes ; `_` dans un mot n'ouvre plus d'italique, règle CommonMark) ; rendu gras / italique /
              lignes en formes et en SmartArt, retour à la ligne à 200 px ; chaque forme dimensionnée sur la zone de
              texte de son preset OOXML (la racine en cercle affichait « mindma », un `))bang((` perdait sa troisième
              ligne dans Word). Comparateur au différentiel : **15/15 identiques** ; étage 1 à **499 propres (92 %)**.
              Vu dans Word et LibreOffice (`test-corpus/word-verification/mindmap-labels*`). Restent, voulus :
              `::icon` (#0, #11) et `:::` (#12), non dessinables dans un document (police d'icônes et feuille de
              style de la page web), avertis. Ajouts d'API, optionnels : `MindmapNode.labelRuns` / `icon` /
              `className`. Reste : `colorBy: depth` (en-tête YAML `config.mindmap`, non transmis ; couvert par la
              notice « options non appliquées »). Baselines `test:visual` `mindmap` (docx, pptx) rafraîchies depuis la CI Linux, revues (boîtes un peu plus larges, « Marketing » enfin lisible dans son `bang`).
            - ~~**requirement (4)**~~ (fait le 2026-11-21) : parseur refait sur la grammaire de Mermaid 12.3
              (noms et valeurs entre guillemets, nom non cité avec espaces, `:::` après un nom ou seul sur sa ligne,
              mots-clés insensibles à la casse, `risk` / `verifymethod` affichés comme Mermaid, bloc défini deux fois :
              le premier gardé, averti ; relation vers une boîte absente : avertie) ; `direction`, `style`,
              `classDef`, `class` appliqués (défaut, puis classes, puis `style`, comme le diagramme de classes ;
              couleurs validées). Boîte dessinée comme `requirementBox` de Mermaid (stéréotype `«Functional
              Requirement»` puis nom en gras, champs `ID:` / `Text:` / `Risk:` / `Verification:` / `Type:` /
              `Doc Ref:` centrés, lus en Markdown) ; `contains` en trait plein avec cercle barré côté contenant,
              les six autres en pointillés avec flèche ouverte (`a:tailEnd type="arrow"`) ; libellés sur fond blanc,
              place réservée par Dagre (en LR le libellé masquait la flèche). Comparateur au différentiel :
              **9/9 identiques** (et `normText` du différentiel ne retire plus un `_` dans un mot, règle de `marked`) ;
              étage 1 à **503 propres (93 %)**. Vu dans Word et LibreOffice
              (`test-corpus/word-verification/requirement-diagram.*`). Ajouts d'API, optionnels :
              `Requirement` / `RequirementElement` `fill` / `stroke` / `textColor` / `bold` / `italic` (type
              `RequirementBoxStyle`), `RequirementDiagram.direction`. Baseline `test:visual`
              `requirement-diagram` rafraîchie depuis la CI Linux, revue (seule image modifiée).
            - **classes (25)** : noms entre backticks, `<|..`, `<|--|>`, ~~sucettes `()--`/`--()`~~ (faites le
              2026-11-21 : relation `lollipop` et `ClassDiagram.interfaces`, une interface par relation comme Mermaid ;
              cercle creux au bout du trait, nom au-delà ; vérifié dans Word, `test-corpus/word-verification/
              class-lollipops.*` ; **différentiel : 252/252 identiques à Mermaid**, étage 1 : les 38 exemples de classes
              propres sauf #36, dont la classe CSS vit dans une feuille de style externe. Les ends `()` de PlantUML restent
              des lignes simples, avec avertissement : à brancher sur la même relation), ~~annotations
              `<<interface>>` (en ligne ou seules)~~ (faites le 2026-11-20 : `ClassBox.annotations`, `«interface»`
              au-dessus du nom, la première seulement comme Mermaid ; aussi les stéréotypes PlantUML et le
              SmartArt ; comparées au différentiel ; vérifié dans Word, `test-corpus/word-verification/
              class-annotations.*`), ~~`namespace`~~ (fait le 2026-11-20 : `ClassDiagram.namespaces`, qualifiés comme
              Mermaid (imbrication, noms pointés et ancêtres implicites, `["label"]`), identiques à Mermaid au
              différentiel ; cadres en pointillé dans un graphe Dagre composé, bande de titre réservée comme pour un
              sous-graphe ; pas de SmartArt avec un `namespace` ; vérifié dans Word, `test-corpus/word-verification/
              class-namespaces.*` ; `hierarchicalNamespaces: false` (option YAML imbriquée) non lu), ~~`class X:::style`
              (avec ou sans corps), styles~~ (faits le 2026-11-20 : `style`, `classDef` + `:::` / `cssClass`, `classDef
              default`, superposés comme Mermaid ; `ClassBox.fill` / `stroke` / `textColor`, validés avant le XML, repris
              par le SmartArt ; lecture des styles partagée avec l'organigramme (`parser/css-style.ts`), `textColorFor`
              mis en commun (`translator/text-color.ts`) ; vérifié dans Word, `test-corpus/word-verification/
              class-styles.*`), ~~cardinalités~~ (faites le 2026-11-20 : `fromCardinality` / `toCardinality`, identiques à
              Mermaid au différentiel, aussi en PlantUML ; une relation avec libellé ou cardinalités réserve leur place
              dans la mise en page Dagre, comme les libellés d'arêtes de l'organigramme ; au passage, un libellé entre
              guillemets ne fait plus disparaître la relation ; vérifié dans Word, `test-corpus/word-verification/
              class-cardinalities.*`), ~~notes~~ (faites le 2026-11-20 : `ClassDiagram.notes`, identiques à Mermaid au
              différentiel ; nœuds Dagre à coin replié, aux couleurs de note de Mermaid, trait pointillé vers leur classe ;
              une note garde le diagramme hors SmartArt ; vérifié dans Word, `test-corpus/word-verification/
              class-notes.*`. Les notes PlantUML restent avertis : à brancher sur le même champ) ;
            - ~~**Couleurs nommées (`red`, `white`) ignorées sans avertissement**~~ (fait le 2026-11-21 : les 148 noms de
              CSS Color 4 dans `parser/css-named-colors.ts`, lus par `parseHexColor` pour l'organigramme, les classes, les
              états et le treemap, qui avait sa propre table de 10 noms, remplacée) ;
            - ~~**Vide sous les membres d'une classe**~~ (fait le 2026-11-27 : Word espace les lignes Aptos 9 pt
              de 11,83 pt, soit 15,8 px, mesuré par COM sur dix membres ; `ROW_H` passe de 22 à 16 px dans les
              classes et dans l'ER, qui avait le même défaut ; vérifié dans Word et LibreOffice) ;
            - ~~**Libellé ER posé sur une boîte**~~ (fait le 2026-11-28 : dans `test-corpus/visual/fixtures/er-diagram.mmd`,
              la relation `CUSTOMER`–`LINE-ITEM` traversait `ORDER`, que Dagre place entre les deux, et son libellé
              `reviews` s'y posait. Une relation reste droite, sauf si ce trait traverse une autre boîte (entité, ou
              groupe qui ne contient aucune des deux extrémités) : elle suit alors la route de la mise en page, libellé
              à mi-parcours, comme les transitions d'états. Le libellé réserve désormais sa place dans le graphe Dagre
              sans groupes aussi (il la réservait déjà avec groupes), et deux relations entre les mêmes entités y sont
              deux arêtes. Test d'intersection et point le long d'un tracé mis en commun : `translator/path-geometry.ts`.
              Vu dans Word et LibreOffice) ;
            - **états** : ~~états composites en boîtes imbriquées, régions `--`~~ (faits le 2026-11-21 :
              `StateNode.parent` / `direction`, `StateDiagram.regions` ; un `[*]` de début et de fin par bloc comme
              Mermaid (avant : un nœud par occurrence) ; mise en page de l'intérieur vers l'extérieur, un graphe
              Dagre par bloc, ce qui évite l'échec connu de Dagre sur les clusters à cycles et fait d'un lien vers un
              composite un lien ordinaire ; direction propre de chaque composite (TB par défaut, comme la base de
              Mermaid) ; libellés posés dans la place que Dagre leur garde, transitions jumelles écartées ; aussi en
              PlantUML (direction du diagramme) ; différentiel étendu aux parents, **22/22** ; vérifié dans Word,
              `test-corpus/word-verification/state-composites.*`), ~~notes~~ (faites le 2026-11-21 : `StateDiagram.notes`, à gauche/droite
              en Mermaid, aussi haut/bas en PlantUML ; chaque note agrandit la boîte de mise en page de son état, donc
              Dagre la tient à l'écart des autres boîtes ; une note du côté où arrivent les transitions est décalée hors
              de l'axe de l'état ; différentiel étendu aux notes ; vérifié dans Word, `test-corpus/word-verification/
              state-notes.*`), ~~styles~~ (faits le 2026-11-21 : `classDef` + `class` / `:::`, `style`, superposés comme Mermaid ;
              `fill` / `stroke` / `textColor` / `bold` / `italic` sur `StateNode`, repris par le SmartArt (couleurs) ;
              `classDef default` appliqué à tous les états, que le parseur de Mermaid 12.3 refuse pourtant dans ce type ;
              `font-weight` / `font-style` lus par `parser/css-style.ts`, **pas encore dessinés pour l'organigramme ni les
              classes** ; différentiel étendu aux styles, **22/22** ; vérifié dans Word, `test-corpus/word-verification/
              state-styles.*`). Au passage, une transition dont le trait droit traverserait une autre boîte suit la route
              de Dagre (visible depuis la fusion des `[*]` : `Still --> [*]` traversait deux états, `stateDiagram#20`).
              Les 22 exemples d'états officiels sont propres ; étage 1 à **470 propres (87 %)** Une transition qui
              traverse le bord d'un composite est tracée droite, sans routage ;
            - **séquence** : ~~types de participant~~ (faits le 2026-11-21 : `SequenceParticipant.kind`, chaque type
              dessiné par son symbole UML, `diagrams/sequence/participant-glyph.ts`, aussi pour PlantUML et ZenUML ;
              vu dans Word, LibreOffice et en `.pptx`) ; ~~groupes `box` (#16) et connexions centrales `()` (#17)~~
              (faits le 2026-11-21 : `SequenceDiagram.boxes`, bandeau derrière les colonnes, aussi `box` PlantUML ;
              `central` sur le message, un point sur la ligne de vie ; vus dans Word et LibreOffice, `.pptx`
              validé) : **36/38**, étage 1 à **482 propres (89 %)**. Les menus `link` (#36, #37) restent ignorés
              exprès (un lien vers une URL, règle 3) ;
            - **organigrammes** : ~~liens vers un sous-graphe~~ (faits le 2026-11-20 : le lien s'arrête au bord du
              cadre, sous-graphe rangé comme un seul bloc quand aucun lien ne traverse sa bordure, comme Mermaid ;
              vérifié dans Word et LibreOffice, `test-corpus/word-verification/subgraph-links.*` ; le sens élargi
              de `FlowEdge.from`/`to`, qui peut être un id de sous-graphe, accepté par le mainteneur le même jour) ;
              ~~titre d'en-tête à dessiner~~ (fait le 2026-11-20 : un `title:` de frontmatter sur un type sans
              instruction `title` (organigramme, classes, états, ER, et tous les autres) est un paragraphe en gras
              au-dessus du dessin, aligné à gauche comme le dessin, `keepNext` ; aussi en `.odt` ; vérifié dans Word
              et LibreOffice, `test-corpus/word-verification/frontmatter-titles.*` ; étage 1 à **437 propres
              (81 %)**) ; ~~`view: collapsed`~~ (fait le 2026-11-20 : `Subgraph.collapsed` dans l'AST, repli avant la
              mise en page par `layout/collapse-subgraphs.ts` comme dans Mermaid, forme `collapsedGroup` aux
              couleurs des sous-graphes, titre puis `• • •` ; `.docx`, `.odt`, SmartArt ; vérifié dans Word et
              LibreOffice, `test-corpus/word-verification/collapsed-subgraphs.*` ; étage 1 à **438 propres** ;
              ajouts d'API publique `NodeShape` `'collapsedGroup'` et `Subgraph.collapsed`, à publier avec `core`).
              Organigrammes officiels : un seul avertissement reste (#102, direction ignorée comme dans Mermaid) ;
            - **Écart de mise en page relevé le 2026-11-20, non traité :** Mermaid range à part tout sous-graphe
              qu'aucun lien ne traverse et, sans `direction` propre, **inverse** sa direction (TB ↔ LR,
              `extractor` de son rendu dagre). Ici, seuls les sous-graphes à direction propre ou visés par un lien
              sont rangés à part, dans la direction du diagramme. Adopter la règle de Mermaid changerait le rendu
              de la plupart des diagrammes à sous-graphes (baselines `test:visual`) : décision du mainteneur ;
            - ~~**séquence (11)**~~ (fait : 36/38, les 2 restants voulus, voir plus haut), ~~**C4 (6)**~~ (fait le 2026-11-21, voir
              ci-dessous), ~~**architecture (5)**~~ (fait le 2026-11-24 : dessiné comme Mermaid 12.3, icônes intégrées, grille
              déduite des ports, `align`, groupes imbriqués, `{group}`, `-[label]-` ; vérifié dans Word et LibreOffice,
              `test-corpus/word-verification/architecture.*` ; comparateur différentiel fait le 2026-11-30, voir plus bas ;
              à lui de dire si Mermaid fait aussi passer la flèche Gateway → Server sur le titre « Public API » du
              groupe, comme la baseline `test:visual` du 2026-11-24 : cytoscape exige un vrai canvas sous jsdom),
              ~~**Gantt (7)**~~ (fait), ~~**mindmap (4)**~~ (fait), ~~**requirement (4)**~~ (fait),
              ~~**treeView (4)**~~ (fait le 2026-11-21, voir ci-dessous), divers (8) ;
            - ~~**C4 (6)**~~ (fait le 2026-11-21) : dessiné comme Mermaid 12.3 le dessine (son moteur C4 lu sur les
              exemples officiels, code propre au projet). Pas de Dagre : grille dans l'ordre de déclaration, 4 éléments
              puis 2 cadres par ligne (`UpdateLayoutConfig`), cadres imbriqués autour de ce qu'ils contiennent
              (`C4Diagram.boundaries`) : pointillés pour `*Boundary`, trait plein pour `Deployment_Node` / `Node*`, qui
              n'est plus une boîte ; libellé, `[ENTERPRISE]` / `[SYSTEM]` / `[CONTAINER]` / type du nœud. Couleurs de
              Mermaid par catégorie et pour l'externe, texte blanc, stéréotype `[Software System]` ; personne à tête
              (proportions de Mermaid), `Db` en cylindre, `Queue` en cylindre couché (`translator/custom-geometry.ts`,
              extrait de `participant-glyph.ts`). `UpdateElementStyle` (élément ou cadre) et `UpdateRelStyle`
              (couleurs, décalage du libellé) appliqués, couleurs validées ; relations numérotées en `C4Dynamic` ; un
              second `Rel` entre les mêmes extrémités remplace le premier, un `Rel` sans libellé est écarté (averti),
              comme dans Mermaid. Le texte est mesuré à la taille arrondie au demi-point que Word reçoit une fois le
              dessin réduit à la page (sinon une ligne débordait d'un cylindre de `c4#0`). Comparateur au
              différentiel : **6/6 identiques** ; étage 1 : **6/6 propres**, **510 propres (94 %)**. Vu dans Word et
              LibreOffice (`test-corpus/word-verification/c4-boundaries.*`), 0 erreur de schéma dans `document.xml`.
              Ajouts d'API, optionnels : `C4Diagram.boundaries` / `level` / `layout`, `style` sur élément et relation,
              types `C4Boundary`, `C4ElementStyle`, `C4RelationshipStyle`, `C4LayoutConfig`, `C4Level` ; retrait :
              `C4Category` `'node'` (un nœud de déploiement est un cadre ; accepté par le mainteneur le 2026-11-21). Restent, connus : traits droits (Mermaid
              courbe ceux après le premier), qui peuvent passer sur une forme ou sur le libellé d'un cadre
              (`c4#5`) ; `$shape`, `$sprite`, `$tags`, `$link` non appliqués (avertis pour `UpdateElementStyle`).
              Baseline `test:visual` `c4` rafraîchie depuis la CI Linux, revue (seule image modifiée) ;
            - ~~**treeView (4)**~~ (fait le 2026-11-21) : parseur refait sur la grammaire de Mermaid 12.3
              (`treeView.langium` et sa lecture des arbres en traits : niveau par colonne de branche et pas de
              l'arbre ; tabulation = 1 colonne hors traits ; noms entre `"…"` ou `'…'` ; annotation reconnue après
              une espace seulement, la dernière de chaque sorte gagne ; `/` final retiré à l'affichage ;
              `title` / `accTitle` / `accDescr`). Rendu comme celui de Mermaid, vu dans son SVG : racine implicite
              `/` au-dessus des entrées (en formes et en SmartArt, `tree-view/implicit-root.ts` ; un arbre à
              plusieurs entrées devient donc une SmartArt), dossiers en gras, descriptions en vert italique dans
              une colonne, bande `highlight` ambre jusqu'au bord droit, traits noirs, `title` au-dessus (le titre
              de frontmatter devient l'instruction `title`). `icon(none)` / `icon()` acceptés sans
              avertissement (#8 propre). Comparateur au différentiel : **13/13 identiques** ; étage 1 à **504
              propres (93 %)**. Corrigé en passant : dans Word, une boîte SmartArt à fond clair (`classDef`,
              `style`, `highlight`) gardait le texte blanc du style, illisible ; le modèle de données porte
              maintenant la couleur lisible (`textColorOnFill`, `smartart/text.ts`), pour toutes les SmartArt.
              Vu dans Word et LibreOffice (`test-corpus/word-verification/tree-view*`), 0 erreur de schéma
              dans `document.xml` et `word/diagrams/`. Restent, voulus : `icon(logos:react)` (#1, #7, #9),
              non dessinable (paquet d'icônes de la page web). Restent, à faire : les icônes intégrées de
              Mermaid (`folder`, `file`, et `showIcons: true` qui les met partout) ; les options `config.treeView`
              (`showIcons`, `rowIndent`, `lineThickness`, couleurs), couvertes par la notice « options non
              appliquées ». Ajouts d'API, optionnels : `TreeViewNode.className` / `icon`,
              `TreeViewDiagram.title` / `accTitle` / `accDescr` ; changement de sens : `TreeViewNode.label`
              n'a plus le `/` final d'un dossier (`isDirectory` le porte). Baseline `test:visual` `tree-view`
              rafraîchie depuis la CI Linux, revue (seule image modifiée ; fixture corrigée : `index.ts :::highlight`).
            - **types à dessiner** : ~~agentflow, usecase~~ (faits le 2026-11-19, via le moteur d'organigramme :
              `diagrams/flowchart-source.ts`, acteurs en bonhomme : forme `actor`, géométrie personnalisée) ; ~~railroad~~
              (fait le 2026-11-20 : `diagrams/railroad/`, conception propre au projet, CC0 : la syntaxe vient de la doc
              Mermaid, le code n'en reprend rien ; une première version traduite du code Mermaid (MIT) a été
              remplacée le jour même, décision du mainteneur : rester 100 % CC0, on lit et on réinterprète, on ne
              copie pas ; 4 dialectes, 14/14 exemples propres, rendu vérifié dans Word, 0 erreur de schéma dans
              `document.xml`). Le corpus officiel n'a plus aucun type « pas encore dessiné » : **420 propres (78 %)**.
              Ajout d'API publique : `DiagramType` `'railroad'` et les types/fonctions `Railroad*` (à publier avec
              la prochaine release de `core`). Reste : baseline
              `test:visual` pour railroad (à produire en CI, pas sur Windows) ; `.odt` (note, comme tous les types
              non organigrammes).
            - **Corrigé le 2026-11-20 : `wrap="none"` dans Word.** Word redimensionne une zone de texte
              `wrap="none"` à la largeur de son texte, bord gauche fixe (vérifié par l'export PDF de Word ;
              `noAutofit`, `txBox`, `anchorCtr` n'y changent rien) : texte centré décalé à gauche (titres pie /
              quadrant / séquence, noms des participants), texte aligné à droite décollé (axes du quadrant),
              boîtes remplies rétrécies (Ishikawa). Correctif : `unwrappedTextFrame` (`canvas.ts`) élargit les
              zones de texte invisibles du côté où le texte peut déborder, `wrapDrawingCanvas` les ramène dans le
              canevas (LibreOffice décale tout le dessin sinon), les boîtes remplies passent en `wrap="square"`.
              Vérifié dans Word et LibreOffice sur 31 types. Le même jour, les étiquettes d'arêtes du flowchart
              et les nœuds de mindmap en formes passent aussi en `wrap="square"` (vérifié dans Word) : plus aucun
              `wrap="none"` dans `core`. Baselines `test:visual` rafraîchies depuis la CI Linux (34 images,
              dérive due surtout à 52aeea8, l'espace réservé aux étiquettes d'arêtes ; toutes revues).
              Séquence : les libellés de blocs (`alt`, gardes, `[failed]` d'un `else`) passent au-dessus des
              barres d'activation (corrigé le 2026-11-20, vérifié dans Word).
            - **Décision du mainteneur, 2026-11-19 : ajouts d'API publique de `core` acceptés** — `DiagramType`
              `'agentflow'` et `'usecase'` (+ `'mermaidUnsupported'`), `NodeShape` `'actor'`, `EdgeType`
              `'generalization'` et `'realization'`. Tous additifs ; à publier avec la prochaine release de
              `core` (0.7.0, pré-1.0). Faits le même jour : bonhomme (acteurs), triangle creux (classes,
              généralisation), losange creux (agrégation). Reste à valider hors de cette machine :
              `test:odf-validate`, `test:visual` (CI), et un rendu dans Word du bonhomme et des triangles
              (vérifiés dans PowerPoint seulement).
            - Limite de l'étage 1 : il ne voit que les avertissements. Un faux nœud créé sans avertissement
              (comme `e1@{ … }` avant correction) n'est visible qu'à l'étage 2.
      - [~] **Étage 2 — différentiel contre `mermaid`** (dépendances de dev `mermaid` + `jsdom` accordées
            par le mainteneur le 2026-11-19, tests uniquement, jamais au runtime). Outil livré le 2026-11-20 :
            `tools/mermaid-differential/` (hors workspaces, son propre lockfile, `mermaid@12.3.0` épinglé comme le
            corpus), rapport `test-corpus/mermaid-official/DIFFERENTIAL.md`, verrou CI (job *Mermaid differential*,
            `expected-match.json`). Comparateurs : organigrammes (couleurs des nœuds ajoutées le 2026-11-27, superposées comme `getCompiledStyles` de Mermaid), séquence, classes, états, ER, Gantt (ajouté le 2026-11-21, dates résolues comparées en UTC), cartes mentales (ajouté le 2026-11-21 : arbre, formes, texte, icônes et classes), exigences (ajouté le 2026-11-21 : boîtes, champs affichés, relations, direction, styles), arborescences, C4 (ajouté le 2026-11-21 : éléments, cadres et leur imbrication, relations, styles, configuration de grille). Premier passage :
            252 exemples comparés, 217 identiques, 35 écarts dont 7 sans avertissement ; **les 7 corrigés le
            2026-11-20** (flèche longue avec libellé, membres de sous-graphe à la règle de Mermaid, titre de
            sous-graphe lu comme un libellé, `participant X@{…} as …` et `"alias"`, entités nommées HTML 4 partagées
            par organigrammes et séquence, ce qui a aussi supprimé un `RangeError` sur `#99999999;`) : **225
            identiques, 27 écarts, tous avec avertissement** (classes, ER, liens vers un sous-graphe — faits depuis —, état seul). Vu
            dans Word au passage : deux sous-graphes empilés (`flowchart#104`) se touchent, sans marge entre eux.
            ER refait le 2026-11-20 (cardinalités en toutes lettres, symboles collés ou inversés, alias `p[Person]`,
            noms entre guillemets, déclarations seules, `direction`, `:::classe`) : **25/25 ER identiques à Mermaid**,
            237/252 au total. Vu dans Word : les libellés de relation ER sont posés sur le trait, sans fond.
            Classes le même jour (relations selon la grammaire de Mermaid : extrémité optionnelle de chaque côté,
            trait plein ou pointillé, donc `<|..`, `|>..` et la relation double `<|--|>` ; noms entre backticks avec
            espaces ; `class X <<annotation>>` et `class X:::style`) : **36/38**, **245/252 au total**. Liens vers un
            sous-graphe le même jour (#100 à #103) : **250/252**, étage 1 à **431 propres (80 %)**. Restent les
            « sucettes » `()--` / `--()` (#15, #16) : une interface dessinée en petit cercle, forme à ajouter au
            traducteur, pas une lecture à corriger.
            Architecture ajouté le 2026-11-30 (groupes, services, jonctions, ports, flèches, `{group}`, libellés,
            `align`, titres) : **6/6** au premier passage, **312/312 au total**. Les exemples officiels n'exercent pas
            les textes : des cas écrits pour le comparateur (non versés au corpus) ont montré qu'un `&amp;`, un
            `#amp;` ou un `<br/>` s'affichait tel quel. Corrigé : titres, libellés de lien et `iconText` sont lus comme
            Mermaid les affiche, et le cadre d'un groupe grandit avec son titre (vu dans Word,
            `test-corpus/word-verification/architecture-labels.*`). Gras et italique : marqueurs retirés, avec
            avertissement (les dessiner ajouterait un champ à l'API publique : décision du mainteneur).
            Graphes git ajoutés le 2026-12-04 (branches dans l'ordre de dessin, commits repérés par leur rang : branche,
            type, étiquettes, parents ; id comparé seulement s'il est écrit, Mermaid tirant les autres au hasard) :
            **34/34** (#14 refusé par Mermaid lui-même), **346/346 au total**. Le premier passage et des cas écrits pour
            le comparateur ont montré, corrigé : plusieurs `tag:` sur un commit (seul le dernier était gardé), l'étiquette
            `cherry-pick:<id>` (`|parent:<id>` pour une fusion) que Mermaid met sur un cherry-pick, son `tag:` et son
            `parent:` ignorés, et un libellé d'id dessiné sur un cherry-pick et sur une fusion sans id donné, où Mermaid
            n'en met pas (vu dans Word, `test-corpus/word-verification/git-graph-tags.*`). Ajouts d'API, optionnels :
            `GitCommit.tags` / `customId` / `cherryPickParent` ; `GitCommit.tag` gardé, marqué déprécié (première
            étiquette) : le retirer est une décision du mainteneur. Baseline `test:visual` `git-graph` à rafraîchir
            depuis la CI (le cherry-pick du fixture perd son libellé, gagne son étiquette). Au passage, l'outil passe le
            `title:` de l'en-tête YAML à Mermaid comme `mermaid.render()` le fait (`getDiagramFromText()` l'ignorait).
            Écarts connus, laissés : une balise HTML dans une étiquette git (Mermaid l'échappe à l'affichage, `<i>`
            montré `&lt;i&gt;`) et une entité `#…;` dans un `title:` d'en-tête YAML, que Mermaid affiche telle quelle
            pour tous les types.
            Blocs ajoutés le 2026-12-04 (la grille dans l'ordre, chaque case à son rang avec forme, texte et largeur,
            les `space:N` développés comme chez Mermaid, couleurs résolues, liens avec leurs deux extrémités, trait et
            épaisseur) : **18/30** au premier passage, **30/30** après correction, **376/376 au total**. Écarts trouvés
            sans avertissement, tous corrigés : toutes les formes sauf rectangle, arrondi, stade, cercle et losange
            étaient dessinées en rectangle (cylindre, hexagone, sous-programme, parallélogrammes, trapèzes, double
            cercle, drapeau, flèches-blocs) ; un `;` final perdait la couleur (`stroke:#333;`). Les cas écrits pour le
            comparateur ont aussi montré : `<br/>` affiché tel quel, liens épais / croix / rond dessinés en flèche
            simple, `<-->` en deux liens, titre de groupe `block:g["Titre"]` lu comme un bloc nommé « block ». Corrigés ;
            les libellés sont lus comme du HTML (`parseLabel` pendant l'analyse, donc `&lt;b&gt;` reste du texte).
            Les flèches-blocs prennent les prédéfinis de Word, retournés ou tournés pour les combinaisons sans
            prédéfini (le texte est dans sa propre zone). Vu dans Word et LibreOffice,
            `test-corpus/word-verification/block-shapes.*`. Ajouts d'API, optionnels : `BlockShape` (10 formes,
            `blockArrow`), `BlockCell.arrowDirections` / `labelRuns`, `BlockLink.toMarker` / `arrowAtFrom` / `thick` /
            `labelRuns`, type `BlockArrowDirection`. Laissé, avec avertissement : `-->|texte|`, que Mermaid ne lit pas
            en type block (il en fait des blocs), dessiné comme le libellé voulu. Baseline `test:visual` `block` à
            rafraîchir depuis la CI (cylindre et stade du fixture). Vu au passage, préexistant : entre deux blocs voisins
            (12 px d'écart), la pastille d'un libellé de lien cache le lien entier. Au passage, `expected-clean.json` rattrape cinq
            exemples déjà propres avant ce changement (`architecture#0-3`, `swimlanes#7`), jamais reportés.
            Flux d'agents ajoutés le 2026-12-04, contre `getData()` de Mermaid (ce que son rendu reçoit, flows repliés
            déjà appliqués ; chaque élément désigné par son texte, nos identifiants étant générés) : **3/12** au premier
            passage, **12/12** après correction, **388/388 au total**. Écarts trouvés sans avertissement, corrigés :
            `action` dessiné en stade (Mermaid : hexagone), un nœud sans forme, un `connector` et une forme inconnue en
            rectangle (Mermaid : rectangle arrondi) ; une flèche vers un `flow` allait à son premier nœud (Mermaid : au
            cadre) ; `flow@{ view: "collapsed" }` ignoré (Mermaid replie le flow en une boîte, fait par le
            `collapseSubgraphs` des organigrammes) ; un nœud déclaré dans un flow mais relié dans un flow imbriqué
            restait dans le premier (Mermaid : règle des sous-graphes, le premier flow fermé qui le nomme, sauf
            `global`) ; `id@{ shape: … }` seul sur sa ligne ignoré. Cas de texte écrits pour le comparateur (entités,
            `<br/>`, balises, Markdown, flows repliés imbriqués) : identiques. Vu dans Word, LibreOffice et PowerPoint,
            `test-corpus/word-verification/agentflow-mermaid.*` ; validateur Open XML : aucune erreur dans les dessins.
            `agentflow#7` devient propre à l'étage 1. Vu au passage, préexistant : une flèche qui entre dans un cadre
            par le haut passe sur son titre (organigrammes aussi) ; LibreOffice Impress raccroche les flèches du
            `.pptx` à d'autres points du parallélogramme et de l'hexagone (PowerPoint les dessine justes).
            Cartes de Wardley ajoutées le 2026-12-04, contre `getWardleyData()` (chaque élément désigné par son texte,
            Mermaid nommant un composant de pipeline `Parent_Enfant` ; seuls les liens et flèches d'évolution que son
            rendu dessine) : **18/19** au premier passage, **19/19** après correction, **407/407 au total**. Écart
            trouvé sans avertissement, corrigé : `(buy) (inertia)` perdait la stratégie (seul le dernier décorateur
            était lu). Cas écrits pour le comparateur, corrigés aussi : l'analyseur résolvait chaque ligne là où il la
            lisait, alors que Mermaid déclare tous les nœuds d'abord puis résout pipelines, liens et `evolve` (un lien
            ou un pipeline peut donc nommer un composant déclaré plus bas) ; un nom déclaré deux fois garde sa dernière
            déclaration (un composant l'emporte sur une ancre), un second `evolve` remplace le premier ; un composant
            de pipeline est un nœud à part, même s'il porte le nom d'un composant. Avertissement pour un décorateur
            inconnu, ignoré jusque-là sans rien dire. Texte (entités, balises laissées telles quelles : Mermaid dessine
            par `.text()`) : identique. Vu dans Word, LibreOffice et PowerPoint,
            `test-corpus/word-verification/wardley-mermaid.*` ; validateur Open XML : aucune erreur dans les dessins.
            `wardley#18` était propre à l'étage 1. Vu au passage, préexistant : dans Word, une note près du bord droit
            (`Build mobile-first experience`, `wardley#18`) passe à la ligne et sa seconde ligne est coupée ; LibreOffice
            l'écrit en entier sur une ligne.
            Reste : comparateurs des 17 autres pages (133 exemples : cynefin, eventmodeling, ishikawa, kanban, packet,
            pie, quadrantChart, radar, railroad, sankey, timeline, treemap, usecase, userJourney, venn, xyChart,
            zenuml). zenuml : Mermaid 12.3 ne le lit pas sans son module externe, pas de comparaison possible
            en l'état. usecase : Mermaid appelle `Object.groupBy`, absent de Node 20 (le CI est en Node 22) ; le
            comparer demande Node ≥ 21 en local.
            Rejouer à chaque montée de version de Mermaid, corpus et épingle ensemble.
      - [x] **Entités dans les autres types** (2026-11-30). Comparé au rendu réel de Mermaid, type par type, avec les
            mêmes entités des deux côtés. L'écart dépassait les deux cas notés : `#amp;` n'était pas lu dans la plupart
            des types, et `A -->|R &amp; D| B` supprimait les deux boîtes et le lien. Corrigé en un seul endroit
            (`withEntities()`, `parser/entities.ts`). Tableau par type : `docs/coverage.md` → *Entities in labels*. Vu
            dans Word : `test-corpus/word-verification/label-entities.*`. Les comparateurs ne voient que ce que les
            exemples officiels exercent : prévoir ces cas de texte pour chaque nouveau comparateur.

- [ ] **Générateur du manuel dans `scripts/`.** `docs/manual/manuel-utilisateur.{md,docx}` a été
      produit par un script resté hors dépôt. Aujourd'hui le `.md` est la source à éditer à la main.
      Le manuel ne dit encore rien des SmartArt ni des graphiques Word, qui sont pourtant devenus les
      défauts de l'extension : à ajouter en même temps (s'appuyer sur `docs/coverage.md`).
      Le `.md` dit depuis le 2026-10-07 les plafonds, la note grise et le serveur MCP (Principes) ; le
      `.docx` n'a pas été régénéré (script hors dépôt, sommaire écrit à la main).
- [ ] **Défaut visuel connu** :
      - `crossing-stress-bipartite` : deux connecteurs (A1→B3, A3→B2) ne suivent pas leurs boîtes quand
        on les déplace dans Word. Fixture volontairement adversariale ; probablement un indice de site
        de connexion mal choisi dans un graphe très dense.

## 2bis. Chantier V2 — moteur (ADR 0012 accepté le 2026-10-07)

> **Décidé le 2026-10-08** (spec 05 §8.4) : passe après le §0 (et, depuis le 2026-11-13, après le §R). Continuent, marquées « ▶ » : ce qui
> sert aussi la sortie ODF, et les risques de sécurité déjà ouverts. Les autres, « ⏸ », attendent
> la fin de la phase 1 ODF.

Ordre de la spec 04 §2, ramené au code (détail section par section : `docs/specs/01-v2-engine-spec.md`,
annexe A). Chaque étape laisse le dépôt vert ; les sorties actuelles ne changent pas d'un octet
(golden tests et `test:visual` en garde-fou).

- [ ] ⏸ **Erreurs typées côté core** (spec 01 §9) : `MermaidParseError` existe mais les parseurs sont
      tolérants ; voir si un appelant de `renderDiagram()` a besoin de plus avant d'inventer une taxonomie.
      Côté CLI c'est fait le 2026-10-07 : `ConversionError` (`stage`), codes de sortie 0 / 1 / 2
      documentés dans `packages/cli/README.md`.
- [ ] ▶ **Limites de ressources : reste le délai du CLI et du pont.** Fait le 2026-10-07 : plafonds de
      graphe pour tout ce qui passe par Dagre (500 nœuds conteneurs de `subgraph` compris, 800 arêtes,
      surchargeables par `maxNodes` / `maxEdges`), plafond de source (`maxSourceLength`, 1 000 000
      caractères), `DiagramTooLargeError` typée, une note visible à la place du diagramme trop gros dans le
      pont du filtre et dans `pptx` (le document se convertit). Le **délai** est dans `packages/mcp` : chaque
      appel tourne dans un processus enfant tué avec ses descendants à l'échéance (30 s / 120 s). Les plafonds
      bornent le pire cas sans le rendre bon marché (~35 s mesurés pour 400 nœuds / 800 arêtes), d'où le
      délai ; le CLI a le sien depuis le 2026-11-15 (Pandoc arrêté après 10 min, `MD2NATIVEDOCX_TIMEOUT_MS`),
      le pont du filtre reste borné seulement par ce délai de Pandoc. Taille du paquet : `packages/mcp` refuse d'écrire
      un `.docx` de plus de 100 Mo ; `convert()` n'a pas de plafond (l'ajouter = option d'API, escalade).
- [ ] ⏸ **Déterminisme, investigation** : ids `randomUUID()` des parties, horodatage Pandoc,
      dates d'entrées `adm-zip`. Ne rien promettre avant un test bout en bout.
- [ ] ⏸ **Corpus Word vérifié** : la `CHECKLIST.md` existe (rounds 4-20) ; y ajouter version et build de
      Word par round, et une table d'index fixture → comportement attendu → validateur → date.
- [ ] ▶ **Pandoc comme contrat** : plage supportée testée en CI faite le 2026-12-12 (tous les jobs en 3.14, la
      version que télécharge l'extension et que sert le site ; job `pandoc-minimum` : CLI, filtre et MCP en 3.1.3,
      le minimum du CLI). La montée 3.1.3 → 3.14 a montré que les tests et deux regex du post-traitement dépendaient
      de la forme exacte du XML de Pandoc (place de `id` dans `wp:docPr`, enfants de `w:sectPr`) : reste le post-traitement
      XML au lieu de regex là où ça renforce vraiment, en réutilisant `fast-xml-parser` déjà présent
      dans `packages/pptx` (nouvelle dépendance pour `cli` : escalade).
- [x] ▶ **Identité des objets** (prérequis du palier 2 de l'aller-retour, ordre de travail, point 0 ; spec 04 §5.2) :
      fait le 2026-12-06. L'id Mermaid d'un nœud de flowchart passe de `cNvPr/@descr` (le texte de
      remplacement, lu par les lecteurs d'écran) à `cNvPr/@name` ; `descr` reçoit le libellé. Mesuré dans
      Word 16.0.20625 par COM : `a:extLst` et `title` survivent à l'enregistrement mais n'arrivent pas à
      l'add-in, qui reçoit du VML dans un document en mode de compatibilité ; `name` arrive (l'`id` VML).
      Équivalent ODF retenu, `draw:name`, à adopter avec un lecteur ODF après vérification dans LibreOffice
      (spike S1).
- ⏸ Puis, adaptateurs minces sur l'API publique : documentation SDK Node, ~~serveur MCP~~ (fait :
  `@md2nativedocx/mcp`, publié le 2026-11-19), Quarto (vérifier d'abord : le filtre lance `node`, absent de
  Quarto, et l'injection SmartArt/graphiques vit dans le CLI, pas dans le filtre). Puis la sonde draw.io (cahier §11) ; celle de
  PlantUML est dépassée : séquence, classes, états et activité sont livrés (0.9.0 à 0.12.0).

## 3. Backlog — pistes SmartArt et graphiques (analysées, pas commencées)

Quatre pistes restent après la campagne SmartArt d'octobre. Pour chacune : ce que ça apporterait, ce
qui bloque ou coûte, mon avis. Toutes passent par le même circuit que les précédentes : rendu
LibreOffice, `test:oxml-validate`, puis un fichier `smartart-vNN-*` ouvert dans un vrai Word
(CHECKLIST).

- **B. Petit `gantt` sur la frise SmartArt.** Gain : un planning court (quelques jalons, quelques
  tâches) lisible en frise. Limite : la frise perd l'échelle de temps (durées, chevauchements), ce qui
  est l'information principale d'un Gantt. Avis : n'en vaut la peine que pour un Gantt fait
  uniquement de jalons ; sinon les formes sur calendrier sont meilleures. Priorité basse.
- **C. `requirementDiagram` (derive/contains seuls) et frontières C4 en hiérarchie SmartArt.** Gain :
  réutilise les générateurs d'arbre déjà validés, comme `classDiagram` héritage seul. Limite : ces
  diagrammes ont rarement une seule relation et un seul parent par boîte ; le cas éligible sera rare.
  Avis : peu coûteux (même mécanique que `from-graph.ts`), utile seulement si un vrai document en
  contient. À faire sur demande.
- **D. `treemap-beta` en graphique Word *Compartimentage* (`cx:chartex`).** Gain : un vrai graphique
  Word avec données éditables, comme `pie`. Limite : `cx:chartex` est un format différent de `c:chart`
  (parties, relations et types de contenu à part), lu par Word 2016+ seulement ; LibreOffice ne
  l'affiche pas, donc aucun rendu de contrôle hors Word. Avis : faisable, mais chaque essai coûte un
  aller-retour dans un vrai Word. À ouvrir par un ADR (complément de l'ADR 0011), pas directement en
  code.
- **E. SmartArt et graphiques dans le `.pptx`.** Gain : PowerPoint lit les mêmes parties `dgm:` et
  `c:chart` que Word ; aujourd'hui le deck n'a que des formes. Limite : `packages/pptx` réécrit la
  sortie formes du core ; il faudrait y porter l'injection des parties (`postprocess.mjs` côté Word),
  et PowerPoint a déjà montré qu'il est plus strict que le validateur (voir HANDOVER, incident pptx).
  Avis : la piste la plus utile des cinq pour qui présente, mais la plus coûteuse à valider
  (bissection dans un vrai PowerPoint en cas de réparation).

Écartées, à ne pas rouvrir sans élément nouveau : `venn-beta` en SmartArt (décision du mainteneur, 2026-10-07 : on garde les ellipses) ; fusion après branchement, `subgraph`
(trois formes essayées), frise en simple chaîne. Détail : `docs/coverage.md` § « What was ruled out ».

## 4. Idées notées, non engagées

### Alignement avec `VISION.md` (2026-12-15)

Ce qui manque encore pour tenir la vision, rattaché à son étape (spec 03, annexe A). Chaque item passe par un ADR avant tout code, et aucun ne
change l'ordre de travail ci-dessus (choix du mainteneur).

- [ ] **Étape 2, identité stable au-delà des flowcharts** : séquence, classes, états, ER (l'identité est faite pour les
      flowcharts, §2bis). Sans elle, la fusion de l'ADR 0015 compare le texte des formes pour ces types.
- [ ] **Étape 2, niveaux de récupération communs** (reconnu, interprétable, ambigu, non représentable) : aujourd'hui propres à
      chaque type dans `merge/`. Les nommer une fois, avec le même rapport pour la personne.
- [ ] **Étape 3, un modèle intermédiaire que Word et VS Code partagent** : l'ADR 0016 (volet) et la comparaison de VS Code
      (ADR 0015) lisent déjà le même texte ; décrire le contrat avant d'en ajouter un troisième usage.
- [ ] **Étapes 4 et 5, corpus de conformité public** et contrat de `convert()` / `renderDiagram()` documenté (§2bis).
- [ ] **Critères mesurables** plutôt que « le meilleur » : N cycles Word ⇄ Markdown sans dérive sur le corpus (`test-corpus/`).

À débattre, **non engagé** (voir spec 03, annexe A.2) : positions déplacées à la main gardées (niveau « géométrique »,
demande un layout contraint que Dagre n'offre pas, et ne doit pas salir le Markdown), reconnaissance par graphe quand les
identifiants disparaissent (une fausse correspondance serait une perte silencieuse : préférer demander), modèle canonique de tout
ce que Word contient (hors périmètre, règles 1 et 7).

- **Notes de fin et champs de document** (relevé le 2026-12-17, ADR 0021 « Options écartées ») : Pandoc n'écrit que
  des notes de bas de page ; des notes de fin voudraient `word/endnotes.xml`, hors de la règle 7. Champs `TITLE`,
  `AUTHOR`, `DATE` dans l'en-tête : `DATE` donne la date du jour, `AUTHOR` s'affiche faux dans LibreOffice sans cache.
  Seulement si un usage le demande.
- **Gros diagrammes** (24 à 318 nœuds dans le corpus) : page de taille personnalisée par saut de
  section, seuil refusé explicitement, ou découpage du graphe. Jamais tranché. Le mécanisme de section
  existe déjà pour les tableaux en paysage (ADR 0005).
- **« Copy as Word » (site et VS Code)** : spike le 2026-12-02, voie VML retenue, émetteur fait
  (`packages/clipboard`, résultats dans `docs/history/spike-copy-as-word-2026-12.md`). Bouton du
  site fait (« Copier pour Word » sous le téléchargement). Commande VS Code
  « Copier pour Word » par diagramme faite. Reste : la copie du document entier dans VS Code (le HTML de
  Pandoc, comme le site ; mettre alors la logique AST du site dans `packages/clipboard`), l'essai sous Word
  pour Mac et Word en ligne, et un vrai Chrome (vérifié en Chrome sans interface + collage CF_HTML).
- **Add-in PowerPoint** (question du mainteneur, 2026-12-05) : faisable, le même manifeste peut viser Word
  et PowerPoint ; « Coller du Markdown » → diapositives natives par `insertSlidesFromBase64` et le `.pptx`
  que le projet sait déjà écrire. Spike d'abord pour un diagramme seul sur la diapositive en cours (l'API
  PowerPoint sait-elle attacher les connecteurs ?). Après l'add-in Word.
- **Visio (`.vsdx`)** (question du mainteneur, 2026-12-15) : horizon d'ADR 0019. Paquet OPC de la même famille, formes
  et connecteurs collés ; Pandoc ne le connaît pas, donc le projet écrirait le paquet lui-même (ADR à part, sa propre
  liste d'opérations). Ordre envisagé : `.pptx` d'ADR 0019, puis draw.io (ADR 0017), puis Visio.
- **Add-in Outlook** : possible mais moins utile : l'API n'insère que du HTML, les diagrammes y seraient
  des images. Pas avant un besoin réel.
- **HTML** (question du mainteneur, 2026-12-05, sens à préciser) : en sortie, Pandoc écrit le HTML mais
  les diagrammes demanderaient un traducteur SVG (extension de périmètre, à décider) ; en entrée, Pandoc
  lit le HTML, ce serait surtout un point d'entrée de plus dans le CLI et le site.
### Alignement avec `VISION.md` (2026-12-15)

Ce qui manque encore pour tenir la vision, rattaché à son étape. Chaque item passe par un ADR avant tout code, et aucun ne
change l'ordre de travail ci-dessus (choix du mainteneur).

- [ ] **Étape 2, identité stable au-delà des flowcharts** : séquence, classes, états, ER (l'identité est faite pour les
      flowcharts, §2bis). Sans elle, la fusion de l'ADR 0015 compare le texte des formes pour ces types.
- [ ] **Étape 2, niveaux de récupération communs** (reconnu, interprétable, ambigu, non représentable) : aujourd'hui propres à
      chaque type dans `merge/`. Les nommer une fois, avec le même rapport pour la personne.
- [ ] **Étape 3, un modèle intermédiaire que Word et VS Code partagent** : l'ADR 0016 (volet) et la comparaison de VS Code
      (ADR 0015) lisent déjà le même texte ; décrire le contrat avant d'en ajouter un troisième usage.
- [ ] **Étapes 4 et 5, corpus de conformité public** et contrat de `convert()` / `renderDiagram()` documenté (§2bis).
- [ ] **Critères mesurables** plutôt que « le meilleur » : N cycles Word ⇄ Markdown sans dérive sur le corpus (`test-corpus/`).

À débattre, **non engagé** (voir `VISION.md`, « Direction ») : positions déplacées à la main gardées (niveau « géométrique »,
demande un layout contraint que Dagre n'offre pas, et ne doit pas salir le Markdown), reconnaissance par graphe quand les
identifiants disparaissent (une fausse correspondance serait une perte silencieuse : préférer demander), modèle canonique de tout
ce que Word contient (hors périmètre, règles 1 et 7).

- **Aperçu en direct** : fait sur le site (2026-12-10) et dans VS Code (2026-12-11, même moteur et même page,
  `preview-engine.mjs` et `preview-page.mjs`). Reste :
  - **Texte réduit sur un écran à 100 %** (site et VS Code) : la page réduite par `transform: scale(0.75)`
    garde les retours à la ligne de Word mais rend le texte courant moins net à densité 1 (espaces serrés, gras
    peu visible). **Décision du mainteneur (2026-12-11) : garder les retours à la ligne de Word**, la netteté
    passe après. Rien à changer ; ne pas revenir à CSS `zoom` ni à des tailles recalculées sans nouvelle décision.
- **Provisioning Pandoc dans le CLI** : seule l'extension télécharge Pandoc ; le CLI exige Pandoc ≥ 3.1.3
  sur le `PATH`. À partager si le public CI/scripts le demande.
- **Contribuer à Pandoc en amont** : Pandoc est en Haskell, une PR ne serait pas un portage. Remonter
  d'abord un besoin précis sur leur suivi, si un jour il y en a un.
- **Phase 8, lot 6** (numérotation automatique des titres, styles de tableau) et **couleur de fond des
  sous-graphes** (toucherait l'API publique du core : escalade).
- **Contrôle de compatibilité Word au CLI en dev** (le CLI ne le lance que si
  `MD2NATIVEDOCX_OXML_VALIDATOR_DLL` est posé, ce que seule l'extension empaquetée fait ; sinon le journal dit
  `Not checked`) : coût d'un `dotnet build` par export, jamais tranché.
- **Environnement** : le LibreOffice d'apt (moteur des tests visuels) et Xvfb ne sont pas épinglés
  en version ; celui de la cible ODF l'est (`scripts/install-libreoffice-pinned.sh`). Pas urgent : la dérive observée venait des polices, réglée par
  `test-corpus/visual/fontconfig/fonts.conf`.

### Pistes de distribution (revue externe du 2026-11-19, rien d'engagé)

Les correctifs CLI de la même revue sont faits (b65f055, 863f586 : extension inconnue refusée, entrée
protégée, `--reference-doc`/`--toc`/`--version`, journal non bloquant, README npm). Restent, à trancher :

- **`--fail-on-warning`** : faire échouer une CI quand un diagramme devient une note. Seulement au
  premier pipeline qui le demande ; distinct de la validation Open XML.
- **`--json`** (`output`, `warnings`, `validation: passed|failed|not_run`) : pas sans consommateur
  identifié.
- **MCP distant** (Streamable HTTP, un outil `export_word(markdown, filename)` qui renvoie un lien HTTPS
  temporaire) pour claude.ai et ChatGPT : demande un service hébergé (isolation des conversions, quotas,
  pas de journal du Markdown). Décision mainteneur : c'est un service à opérer, pas du code. Le flux local
  (`@md2nativedocx/mcp` en stdio, `.mcpb` pour Claude Desktop) reste prioritaire et ne coûte rien.
- **Convertisseur navigateur, restes** (livré le 2026-11-20, `packages/web`) :
  - **« Charger un exemple » tiré au sort** (demande du mainteneur, 2026-12-17 ; branche `feat/random-examples`) :
    chaque clic tire un autre document vitrine, coloré, sans répétition avant d'avoir tout vu ; les six documents
    couvrent ensemble les 33 types Mermaid. Fait le 2026-12-18 : les six documents dans les sept langues
    (`src/lang/samples/`), la pioche (`src/samples.mjs`, mémorisée dans le navigateur), le bouton des pages
    Markdown → Word, Mermaid → Word et Mermaid → PowerPoint, `check-examples.mjs` (168 conversions propres) et
    `test/samples.test.mjs`. Les noms des règles railroad et des éléments `eventmodeling` restent en anglais dans
    toutes les langues (les grammaires de Mermaid ne lisent que l'ASCII), comme les identifiants des participants ZenUML.
    En route : « Copier pour Word » dessine désormais le coude tourné (`bentConnector3`) et le fond sans contour
    des icônes d'architecture (une forme à part, dessous) au lieu d'avertir. Reste avant de fusionner : revoir
    dans Word la cynefin corrigée (texte de Clear sous le cercle) et rafraîchir la baseline visuelle `cynefin` ;
    coller un diagramme d'architecture dans Word pour voir les icônes ;
  - **demandes du 2026-12-18, à faire après la fusion** : plus de « jus » sur le site (qualité des animations,
    effets de verre et autres élégances, sans nuire à `prefers-reduced-motion` ni au contraste) ; README de
    l'extension VS Code / Open VSX : la liste complète des fonctions, interface comprise, et de même pour
    chaque produit livré ; angle proposé par le mainteneur : l'extension « apporte le `.docx` à VS Code »
    (ouvrir, prévisualiser, coller, relire), comme le complément Word apportera le Markdown à Word ;
  - **PDF et impression (décision du mainteneur, 2026-12-18)**, rien n'existe encore (ni sortie PDF, ni
    `@media print`, ni bouton Imprimer). L'avis « écarté » du même jour est retiré : les extensions Markdown → PDF
    sont téléchargées 10 à 100 fois plus que celles qui produisent du `.docx`, et le projet apporte le support là
    où il manque, il ne juge pas l'usage. Un ADR avant tout code (nouveau format de sortie, règle 1). Pistes à y
    trancher :
    (a) **imprimer l'aperçu** (site ; VS Code, dont la webview n'imprime pas, en l'ouvrant dans le navigateur) :
    feuille `@media print`, bouton « Imprimer / PDF », diagrammes en SVG vectoriel, aucune dépendance ;
    (b) **PDF fidèle à Word** dans le CLI, VS Code et le MCP (`-o rapport.pdf`) : le `.docx` produit comme
    aujourd'hui, puis mis en page par un Word installé (COM, AppleScript) ou LibreOffice sans interface
    (`soffice --convert-to pdf`, `execFile`), refus clair s'il n'y a ni l'un ni l'autre ; pas de LaTeX ;
    (c) une page « Markdown → PDF » du site, dans les sept langues.
    `.dotx` si quelqu'un le demande ; `.doc`, `.rtf` (perdent les diagrammes) et `.docm` (macros) restent écartés ;
  - options de page et de typographie (le gabarit se construit déjà dans le navigateur depuis le 2026-12-17,
    `referencePackage.mjs` : reste l'interface), tableaux en paysage (le filtre lit `os.getenv`, absent de `pandoc.wasm` : passer
    par des métadonnées Pandoc, ce qui servirait aussi le CLI) ;
  - images du Markdown (déposer les fichiers avec le `.md`, passés à `pandoc.wasm` ; celles d'un `.docx` ouvert sur la
    page le sont déjà, `resources`) ;
  - `.pptx` : le moteur attend `pandoc.wasm` alors que le deck s'en passe (un diagramme seul pourrait
    partir sans les 17 Mo) ;
  - avertissements du moteur en anglais seulement, même sur la page en français ;
  - la sélection des blocs de diagramme existe en Lua et en JS (`diagram-blocks.mjs`) : n'en garder qu'une
    si le CLI passe un jour par l'AST JSON.
- **Conformité, restes** : le hook gitleaks n'est pas installé d'office dans un Codespace (installer gitleaks et
  lancer `npm run hooks:install` depuis `.devcontainer/setup.sh` touche `.devcontainer/`, donc escalade).
- ~~**Mesure d'usage**~~ par compteurs : écartée par le mainteneur le 2026-12-05 (aucun compteur de visites) ;
  remplacée par le ticket GitHub prérempli que la personne envoie elle-même (fait le 2026-12-05 ; récit dans `docs/history/TODO_ARCHIVE.md`).
  Les compteurs que tiennent les plateformes elles-mêmes sont relevés chaque jour depuis le 2026-12-11
  (`npm run stats`, `scripts/stats.mjs`, historique sur la branche `stats`) : npm, Marketplace et son rapport
  éditeur, Open VSX, Obsidian, étoiles datées, trafic du dépôt et ses sources.
- **draw.io, dans les deux sens : décidé par le mainteneur le 2026-11-20** (point 8 de l'ordre de
  travail ; extension du périmètre de la règle 1 accordée). Sortie `.drawio` par diagramme d'abord
  (depuis le modèle positionné, avant DrawingML ; phase 1 faite le 2026-12-16, ADR 0020, voir l'ordre de travail,
  point 8), import `.drawio` → formes Word ensuite. L'import lit un
  fichier extérieur : ses limites de sécurité sont décidées (ADR 0017 et tableau d'`AGENTS.md`, accord du
  2026-12-14), le lecteur reste à écrire. SVG par diagramme en complément. VSDX seulement sur demande.

Écartées après discussion (2026-09-08), à rouvrir seulement sur un besoin concret : binaire compilé
par OS (coût récurrent de signature macOS/Windows), réécriture du moteur en Python (doublon sans
bénéfice ; le CLI npm donne déjà le découplage).

## 5. Tout le champ Markdown ⇄ Word (décidé le 2026-12-08)

Proposé par l'agent et retenu par le mainteneur le 2026-12-08. Les diagrammes sont couverts ; ce qui
manque, c'est ce qu'un document réel contient autour d'eux, le chemin retour hors de l'add-in, et les
endroits où l'on écrit du Markdown. **Périmètre** : la règle 1 d'`AGENTS.md` confie à Pandoc le Markdown
générique ; chaque item ci-dessous passe d'abord par ce que Pandoc fait déjà (filtre Lua, `custom-style`,
`--citeproc`, lecteur `docx`) et ne s'écrit nous-mêmes que là où Pandoc s'arrête. Toute opération sur le
paquet hors de la liste de la règle 7 reste une escalade, item par item.

### 5.1 Markdown → Word : ce qu'un document attend autour des diagrammes

- [x] **Encadrés** (lot A) : fait le 2026-12-08 (branche `feat/callouts`). GitHub, Obsidian, Quarto et
      `::: note` deviennent un tableau d'une colonne, titre en ligne d'en-tête, styles de tableau « Callout
      Note »… du `reference.docx` (cellules en styles automatiques dans le `.odt`) ; un seul filtre,
      `packages/pandoc-filter/callouts.lua`, chargé par `md2nativedocx.lua` et passé tel quel à `pandoc.wasm`
      par le site et l'add-in. Vérifié : rendu Word (COM, PDF) et LibreOffice (`.docx` et `.odt`),
      `oxml-validator` sans erreur à nous, `odfvalidator` sans erreur, mêmes tableaux par `pandoc.wasm` 3.14.
      Restes :
  - [ ] vrais clics dans Word : changer le style depuis Création de tableau, et collage par l'add-in ;
  - [x] « Copier pour Word » : fait le 2026-12-08, tableau aux couleurs des styles en styles en ligne (filet sur
        chaque cellule, que Word lit au collage), vérifié par un vrai collage CF_HTML dans Word (COM, PDF) ;
  - [ ] LibreOffice, `.odt` : un diagramme dans un encadré qui passe à la page suivante y laisse un blanc au-
        dessus de lui (seul sur sa page, rendu correct) ; à isoler avant de le signaler ;
  - [ ] ajouter un encadré au corpus visuel (`test-corpus/visual/fixtures`), donc une baseline à valider.
- [x] **Légendes et renvois** (lot A) : fait le 2026-12-08 (branche `feat/captions-crossrefs`). Syntaxe de
      pandoc-crossref (`{#fig:x}`, `: Légende {#tbl:x}`, `@fig:x`, `@Fig:x`, `[-@fig:x]`, `[@fig:a; @fig:b]`)
      et de Quarto (`#fig-x`, `%%| label:` / `%%| fig-cap:`), mêlables ; un diagramme prend sa légende de
      `caption=` ou `fig-cap=` (le `title:` reste dessiné dans le diagramme). Filtre du projet,
      `packages/pandoc-filter/crossrefs.lua`, pas pandoc-crossref (binaire à part, donc une dépendance) : pandoc
      3.1.3 laisse `{#tbl:x}` dans la légende et ne fait aucun renvoi, `native_numbering` écrit « Table » en
      français et des liens vers un signet absent. Champs `SEQ` dans un signet caché `_Ref_md2n_n` (et `_n`
      pour le numéro seul), `REF … \* Lower \h` ; mot de la langue du document (`Tableau`), comme les légendes
      de Word ; diagramme en style `Captioned Figure` (gardé avec sa légende), légende dans sa section paysage.
      `.odt` : `text:sequence` et `text:sequence-ref`. Autres formats (dont « Copier pour Word ») : le même
      texte, sans champ. Vérifié : Word (COM) met à jour les 16 champs sans rien changer et en tire une table
      des figures et une des tableaux ; PDF Word et LibreOffice ; LibreOffice reconnaît séquences et renvois
      (il les réexporte en `SEQ`/`REF`) ; `oxml-validator` sans erreur à nous ; mêmes champs par `pandoc.wasm`
      3.14. Restes :
  - [ ] vrais clics dans un Word en français : Insérer une légende « Tableau » continue-t-elle notre
        numérotation, Insérer un renvoi propose-t-il nos légendes ;
  - [ ] renvois aux sections (`@sec:x`) et aux équations (`@eq:x`) : non traités, laissés tels quels ;
  - [ ] `w:tblCaption` (texte de remplacement du tableau, tiré par Pandoc de la légende) n'a pas le numéro,
        qui est dans un champ ;
  - [x] retour en Markdown (fait le 2026-12-08, `packages/web/src/word-crossrefs.mjs`) : légende d'un diagramme
        dans son bloc (`{.mermaid #fig:x caption="…"}`), d'un tableau en `: … {#tbl:x}`, renvois en `@fig:x`,
        `@Fig:x`, `[-@fig:x]` ; étiquettes tirées des trois premiers mots de la légende (les nôtres ne sont pas
        dans le `.docx`, les signets étant des compteurs, règle 2). Vérifié : le Markdown revenu se reconvertit
        sans avertissement et revient identique au tour suivant. Restes : sur le site et dans l'add-in, une image
        garde sa légende et ses renvois en texte, ce qui décale la numérotation au tour suivant ; les
        légendes faites dans Word (Insérer une légende, signets `_Ref123…`) ne sont pas reconnues ;
  - [x] avec les citations : `citations.lua` passe après `crossrefs.lua`, donc `@fig:x` n'est jamais pris pour
        une clé de bibliographie (test) ;
  - [ ] `odfvalidator` sur `test-corpus/word-verification/crossrefs.odt` (pas de Java sur ce poste ; la CI).
- [x] **Citations et bibliographie** (lot A) : fait le 2026-12-08 (branche `feat/citations`), après accord du
      mainteneur sur la règle de sandbox (escalade, ligne ajoutée au tableau de sécurité d'`AGENTS.md`). Constat
      à l'origine : avec Pandoc 3.1.3, **`--sandbox` n'arrête pas citeproc** (un `csl:` URL téléchargé, un
      `bibliography:` lu, sandbox active ; `pandoc.utils.citeproc` pareil). Filtre du projet,
      `packages/pandoc-filter/citations.lua`, qui appelle `pandoc.utils.citeproc` après `crossrefs.lua`, et
      seulement si le document a une bibliographie ou des `references:` (sinon `@mot` deviendrait « (mot?) »).
      Sous sandbox (`MD2NATIVEDOCX_SANDBOX=1` : `--sandbox` du CLI, réglage de l'extension, toujours dans le MCP)
      et toujours dans `pandoc.wasm` (site, add-in), `bibliography`, `csl`, `citation-style` et
      `citation-abbreviations` de l'en-tête sont retirés, avec un avertissement ; seuls comptent ceux de
      l'appelant (`convert()` : `bibliography`, `csl` ; CLI : `--bibliography`, répétable, `--csl`, dans le
      dossier courant comme `--reference-doc`), passés par variable d'environnement. Une bibliographie illisible
      laisse les citations telles quelles, avec un avertissement ; une clé introuvable est signalée
      (`citation not found in the bibliography`). Vérifié : tests du filtre (9), de `convert()` (`.docx` et
      `.odt`), du MCP (un `.bib` sous la racine n'est pas lu) ; test de fumée du site avec `pandoc.wasm` 3.14.
      Restes :
  - [ ] VS Code : réglages `md2nativedocx.citations.bibliography` / `.csl` (aujourd'hui, hors sandbox, le
        document lit ce qu'il nomme ; sous sandbox, seules les `references:` de l'en-tête) ;
  - [ ] site : un `.bib` déposé avec le `.md`, comme les images (§4, « Convertisseur navigateur, restes ») ;
  - [ ] MCP : un paramètre de bibliographie (un fichier sous la racine) serait une nouvelle lecture de fichier
        demandée par la requête : à décider avant de l'ajouter ;
  - [ ] retour en Markdown : une bibliographie de Pandoc revient en texte, ses appels aussi (pas de champ
        Zotero ni de source Word à relire) ;
  - [ ] vraies citations de Word (`CITATION`, sources `customXml`) : hors de la liste de la règle 7, à ne
        proposer que si un usage le demande.
- [x] **Commentaires et révisions depuis CriticMarkup** (lot B) : fait le 2026-12-08 (branche
      `feat/criticmarkup`). Les délimiteurs d'une construction complète deviennent des caractères à usage
      privé avant Pandoc (`packages/cli/src/criticMarkup.mjs` ; `{--` deviendrait sinon `{–` et `~~` un
      barré), puis `packages/pandoc-filter/criticmarkup.lua` en fait les `Span` `insertion`, `deletion`,
      `comment-start`/`comment-end` et `mark` que le writer `docx` de Pandoc change en `w:ins`, `w:del`,
      commentaires et surlignage ; rien ne touche le paquet. Auteur `revision-author`, sinon `author` ; date
      `revision-date`, sinon `SOURCE_DATE_EPOCH`, sinon maintenant. Vérifié : Word (COM) voit 5 révisions et 2
      commentaires, Accepter tout et Refuser tout donnent les deux textes ; LibreOffice relit les annotations
      du `.odt` ; `oxml-validator` sans erreur sur la sortie de `pandoc.wasm` 3.14 ; test de fumée du site.
      Restes :
  - [x] **`.odt` : vraies modifications suivies** : fait le 2026-12-08 (accord du mainteneur, règle 7 d'`AGENTS.md`
        reformulée). Seconde variable du gabarit dérivé, `md2n-tracked-changes`, en tête de `office:text` ;
        `criticmarkup.lua` y met les `text:changed-region` (insertion entre `text:change-start` et
        `text:change-end`, suppression en `text:change`, auteur et date), enregistrement coupé comme dans le
        `.docx`. Vérifié : `odfvalidator` sans erreur (nouveau document dans `test:odf-validate`) ; LibreOffice
        lit les 4 révisions et le commentaire (réexport en `.docx`), et Word (COM) sur ce réexport : Accepter tout
        et Refuser tout donnent les deux textes ; même gabarit pour le site (`pandoc.wasm`, test de fumée).
        Reste : le texte d'une suppression perd sa mise en forme dans sa région (texte brut, Pandoc n'écrit pas
        le contenu des régions) ; vrais clics dans LibreOffice (Gérer les modifications, une à une) ;
  - [ ] Pandoc 3.1.3 (CLI, CI) écrit `w:annotationRef` dans le `w:rPr` des commentaires, erreur de schéma
        que Word accepte ; corrigé en amont (`pandoc.wasm` 3.14 : aucune erreur). Tombera avec la montée de
        version de Pandoc ;
  - [ ] Pandoc numérote `w:ins` et `w:del` chacun depuis 1 (même `w:id` pour un ajout et une suppression) ;
        Word et le validateur l'acceptent, à surveiller ;
  - [ ] vrais clics : volet Révisions, accepter une à une, répondre à un commentaire ; et collage par
        l'add-in (Office.js insère-t-il les révisions ?) ;
  - [ ] retour en Markdown (§5.2, « Commentaires et révisions → CriticMarkup »).
- [ ] **Tables des figures et des tableaux** (ADR 0021 partie A, aucune règle touchée ; spike du 2026-12-17) :
      `lof: true`, `lot: true` comme pour LaTeX, titres `lofTitle`/`lotTitle` (pandoc-crossref) sinon le mot de
      Word dans la langue du document. Écrites par `crossrefs.lua` après la table des matières : champ
      `TOC \h \z \c "<mot de légende>"` en style `Table of Figures`, **valeur en cache = la liste calculée**
      (LibreOffice montre le cache tant qu'on ne met pas à jour ; vérifié), `w:updateFields` posé comme pour
      `--toc` ; `.odt` : `text:illustration-index` au même contenu ; autres sorties : la liste en texte.
  - [x] **codé le 2026-12-17** (branche `feat/figure-lists`) : `crossrefs.lua` (listes après le premier titre de
        niveau 1, comme la table des matières), `w:updateFields` quand une table des figures est là
        (`hasTableOfFigures`, postprocess.mjs), style `table of figures` dans `reference.docx`, styles d'index
        d'illustrations dans `reference.odt`, cas ajouté à `test:odf-validate` (valide). Word (COM) : 2
        `TablesOfFigures`, pages remplies à l'ouverture, renvois intacts après F9 ; **piège trouvé** : des liens
        dans la liste en cache vers les signets des légendes font effacer ces signets par Word à la mise à jour
        (renvois cassés) ; d'où une liste en cache sans lien. LibreOffice : `.docx` et `.odt` lisent la liste en
        cache ; `oxml-validator` : aucune erreur ajoutée ;
  - [x] **2026-12-17, vus par les captures du site** : chaque liste était écrite **deux fois** avec Pandoc 3.14
        (son écrivain `.docx` ajoute la sienne dès qu'il voit `lof`/`lot` ; vérifié avant avec 3.1.3 seul) : le
        filtre retire la clé une fois sa liste écrite, tests sous les deux versions. Le retour en Markdown rendait
        titres et entrées en texte : une table des figures (`TOC \c` ou `\t`) et son titre redeviennent
        `lof: true` / `lot: true` (`withoutTablesOfFigures`, word-toc.mjs), la fusion rend le Markdown à l'identique ;
  - [x] **placement** (2026-12-17) : avec un `title:`, sommaire et listes allaient sous le premier chapitre (le
        premier H1 était pris pour le titre) ; ils vont sous le bloc de titre (`repositionTocAfterTitle`,
        `insert_lists`), sinon sous le premier H1 comme avant ;
  - [x] **2026-12-17, restes** : titre de la table des matières dans la langue du document (`toc-title` posé par
        `crossrefs.lua` quand `--toc` est demandé et qu'il manque ; `.odt` titré aussi, il ne l'était pas) ; arabe
        ajouté à `WORDS` (étiquettes de Word, virgule et « و » arabes), vérifié dans Word (champs `SEQ شكل` mis à
        jour) ; index de LibreOffice reconstruits depuis la séquence à la mise à jour (UNO, français et arabe) ;
        styles `Contents` ajoutés à `reference.odt` (`test:odf-validate` valide) ; ADR 0021 corrigé (pas de lien
        en cache, titres de babel) ; manuel et inventaire ;
  - [ ] reste (allemand et chinois vus dans Word le 2026-12-17) : site et aperçu (liste en texte, à voir) ; corpus visuel.
- [ ] **En-têtes et pieds de page sans gabarit** (ADR 0021 partie B, accepté le 2026-12-17 : règle 7 et règle ODF
      étendues ; première page = `titlepage: true` au sens d'Eisvogel, bloc de titre seul en page 1).
      Aujourd'hui : numéro de page centré seul (`footerPageNumber`, CLI et VS Code). Proposé : `headertext`,
      `footertext` (noms de ConTeXt chez Pandoc), `page-numbering` (motif de Typst restreint : `"1"`, `"1 / 1"`
      = `PAGE` sur `NUMPAGES`, `"i"`…), première page sans en-tête ni pied ; texte seul échappé, styles
      `Header`/`Footer` ; écrits dans le gabarit construit par document (`referenceDocBuilder.mjs`), repris par
      Pandoc (vérifié par le spike en 3.1.3 et 3.14, Word et LibreOffice). À faire :
  - [x] **`.docx`, CLI et VS Code : fait le 2026-12-17** (`headerFooter.mjs`, détail dans l'ADR « Construction de la
        partie B ») : sens de ConTeXt relevé dans sa source, `page-numbering` (`"1"`, `"1 / 1"`, `"i"`…, `none`),
        `titlepage: true`, gabarit donné → avertissement ; vu dans Word 16 (français, anglais, arabe, section paysage)
        et LibreOffice, `oxml-validator` sans erreur à nous ; manuel et inventaire ;
  - [x] **site et Obsidian : fait le 2026-12-17** : patchs du gabarit sur `DocxPackage` (`referencePackage.mjs`),
        appliqués par le moteur du navigateur ; avertissement en `.odt` et au collage du complément Word ; largeur
        des diagrammes alignée sur la page A4 que fixe un en-tête (CLI aussi) ;
  - [ ] réglages de mise en page sur le site (format, marges, polices… : le constructeur de gabarit y tourne
        désormais, reste l'interface) ; réglages d'en-tête dans l'extension (aujourd'hui l'en-tête YAML seul) ;
  - [ ] `.odt` : `reference.odt` construit par document (styles de page, `text:page-number`, `text:page-count`),
        page de titre comprise ; aujourd'hui un avertissement ;
  - [ ] retour Word → Markdown : relire nos en-têtes en `headertext`/`footertext` ; un en-tête qui n'est pas le
        nôtre est signalé comme non repris (ADR 0014), jamais perdu en silence ;
  - [ ] `test:word-pagination` étendu (en-tête sur chaque page, « page X sur Y », page de titre) ; LibreOffice en
        paysage garde les positions du portrait (`w:ptab` lu comme une tabulation) : à revoir si un usage le demande.
- [ ] **Cases à cocher** des listes de tâches : aujourd'hui des glyphes ☐/☒ (`postprocess.mjs`, police).
      De vraies cases cliquables seraient des contrôles de contenu (`w14:checkbox`) : réécriture de
      `document.xml` hors de la liste de la règle 7, donc escalade ; à proposer seulement si un usage le
      demande.
- Déjà notés ailleurs : numérotation automatique des titres et styles de tableau (§4, Phase 8 lot 6),
  gros diagrammes (§4), images sur le site (§4, « Convertisseur navigateur, restes »).

### 5.2 Word → Markdown hors de l'add-in

Le moteur (`packages/cli/src/word/word-markdown.mjs`, paliers 1 et 2, ADR 0014 §A) sert l'add-in, le CLI,
VS Code et le site.

- [ ] **`.docx` ouvert depuis le disque.** CLI fait le 2026-12-09 : `md2nativedocx doc.docx -o doc.md`,
      `--allow-large-input`, et `docxToMarkdown()` exporté par `@md2nativedocx/cli`. Lecteur ZIP à
      décompression comptée (`packages/cli/src/word/docx-file.mjs`, ADR 0014 §B), puis le chemin de l'add-in
      tel quel : son moteur est passé de `packages/web/src` à `packages/cli/src/word/` (le site et l'add-in
      l'importent de là). Pandoc installé lancé avec `--sandbox`. Vérifié : aller-retour Markdown → `.docx` →
      Markdown (diagramme, encadré, CriticMarkup, note, en-tête), refus testés (taille comptée et non
      annoncée, chiffrement, ZIP64, multi-volume, noms, DTD). Restes :
  - [x] **Pandoc avant 3.8.3 perd les signets** `_Ref_md2n_*` à la lecture (2026-12-09) : dichotomie sur les
        binaires officiels, 3.8.2.1 les perd, 3.8.3 les garde (« Docx reader: Handle REF link instruction »,
        jgm/pandoc#11296) ; légendes et renvois reviennent en `{#tbl:x}` / `@tbl:x` par le CLI avec 3.8.3. Minimum
        non relevé (3.1.3 suffit au reste) : l'avertissement, le README du CLI, le manuel et le changelog nomment
        3.8.3. L'extension télécharge 3.14 depuis le 2026-12-12 ; le CLI garde 3.1.3 comme minimum ;
  - [x] VS Code : « Ouvrir un document Word en Markdown » (2026-12-09 ; clic droit sur un `.docx`, résultat dans
        un éditeur sans titre, rien d'écrasé ; demande au-delà de 50 Mo ; test dans l'hôte d'extension) ;
  - [x] site : ouvrir ou déposer un `.docx` (2026-12-09) : le Markdown arrive dans l'éditeur. Même lecteur que le
        CLI, sans API de plateforme (`docx-file.mjs`), la décompression injectée : `zlib` dans Node
        (`docx-file-node.mjs`), `DecompressionStream` dans le worker, comptée par morceau et annulée à la limite ;
        tests passés aux deux. Demande au-delà de 50 Mo (« L'ouvrir quand même »), refus au-delà de 200 Mo, bilan
        sous l'éditeur (`way-back-notes.mjs`, six langues, partagé avec l'add-in). Vérifié dans Chrome sans
        interface : document écrit par md2nativedocx et le même réenregistré par Word, faux `.docx`, bombes de 60 et
        250 Mo.
- [x] **« Coller du Word en Markdown »** (site, VS Code ; ex-§4) : fait le 2026-12-13 (ADR 0014 §D). Le HTML de Word
      est réécrit depuis une liste fermée (`word-html.mjs`), puis lu par Pandoc et les passes de l'add-in
      (`word-clipboard.mjs`). Vérifié sur de vraies copies de Word 16 (listes de Word, cellules fusionnées, équations,
      révisions, flowchart en formes, le manuel entier), dans Chrome et dans un vrai VS Code (environ 230 ms). Restes :
  - [ ] Word pour Mac et Word sur le web : leur HTML n'a pas été vu ;
  - [ ] une image collée pourrait venir en fichier, comme par §C : le presse-papiers d'un navigateur n'en donne que le nom ;
- [ ] **Images** (palier 3 de l'aller-retour) : CLI et VS Code faits le 2026-12-13 (ADR 0014 §C), en fichiers dans
      `<document>-images`, légende numérotée comprise (`{#fig:x width=…}`). Vérifié sur un document fait par Word 16 (JPEG,
      SVG avec son PNG, EMF, image liée, image habillée), avec Pandoc 3.1.3 et 3.14, et dans un vrai VS Code. Dans
      l'add-in, le presse-papiers ne porte que du texte : `[image: …]` reste. Restes :
  - [x] site (2026-12-13) : sous l'éditeur, le Markdown (retouches comprises) et ses images dans un `.zip` ; reconverti
        sur la page, le document garde ses images. Vérifié dans Chrome sans interface (`.docx` et `.odt`). L'aperçu
        ne montre pas les images, et après un rechargement le brouillon les nomme sans les avoir ;
  - [ ] une image sans légende numérotée perd la largeur choisie dans Word (le Markdown de GitHub n'en a pas) ;
  - [ ] fusion (`--merge-into`) : une image ajoutée dans Word est signalée, pas reprise ;
  - [ ] légende faite par Word (Insérer une légende) : Pandoc 3.14 en retire « Figure 1 » et laisse « : texte ».
- [x] **Commentaires et révisions → CriticMarkup** (lot B, pendant du §5.1) : fait le 2026-12-08 dans le moteur
      de l'add-in (`packages/web/src/word-critic.mjs`, lecture avec `track-changes: all` ; avant, Pandoc
      acceptait tout et perdait les commentaires sans le dire). Ajout, suppression, remplacement (dans les deux
      ordres, Word écrit l'ajout d'abord), commentaire sur un passage ou en un point, surlignage ; comptés et
      signalés dans le volet (six langues). Vérifié : aller-retour Markdown → `.docx` → Markdown identique, et
      révisions faites par Word lui-même (COM) relues. Restes :
  - [ ] auteur des commentaires perdu (CriticMarkup n'en a pas) : une convention (`{>> Ana : … <<}`) à
        décider si un relecteur à plusieurs voix le demande ;
  - [ ] le CLI n'a pas encore de Word → Markdown (item suivant) : il prendra ce passage tel quel ;
  - [ ] vrais clics : Copier en Markdown sur une sélection qui coupe un commentaire, Markdown en direct d'un
        document en suivi des modifications (`live-map.mjs` retrouve-t-il ses lignes ?).
- [x] **Encadrés au retour** : fait le 2026-12-08 (`packages/web/src/word-callouts.mjs`) : le style du tableau,
      que Pandoc ne donne pas, est lu dans le XML et marqué sur le titre ; le tableau redevient `> [!NOTE]`, ou
      `> [!NOTE] Titre` hors titre par défaut (toutes les langues de `callouts.lua`). Vérifié : aller-retour
      exact, aussi après un enregistrement par Word (COM). Reste : vrais clics après un collage par l'add-in
      (les id de style restent-ils `CalloutNote` dans un document qui a déjà un style de ce nom ?).

### 5.3 Là où l'on écrit du Markdown (points d'entrée)

- [ ] **Formats d'entrée** (demandé par le mainteneur le 2026-12-15). Une seule liste par moteur :
      `packages/cli/src/inputFiles.mjs` (CLI, `convert()`, export `.pptx`, `--merge-into`, donc MCP et VS Code),
      `mermaidBlocks.ts` (menus, CodeLens, aperçu de VS Code), `diagram-input.mjs` et l'`accept` du site.
  - [x] **Lot 1** (branche `feat/input-extensions`, 2026-12-15) : Markdown `.markdown`, `.mdown`, `.mkd`, `.mkdn`,
        R Markdown `.Rmd` (lu en Markdown, comme `.qmd`) ; fichier d'un seul diagramme `.mmd`, `.mermaid`, `.puml`,
        `.plantuml`. Corrige au passage le CLI, qui écrivait un `.mmd` comme un paragraphe (seul VS Code
        l'enveloppait). Site : textes des 6 langues, page PlantUML (« ouvrez un fichier .puml »), `llms.txt`.
        Obsidian non concerné (le coffre ne montre que des `.md`). Reste : essai réel dans VS Code (menus sur un
        `.puml`, activation sur un `.Rmd` sans l'extension R).
  - [ ] **`.ipynb`** (notebooks Jupyter) : Pandoc le lit ; cellules Markdown et blocs Mermaid, sorties de code à
        décider (gardées, retirées, signalées). Répond au manque « Python » du
        [carnet d'idées](docs/specs/carnet-idees-produit.md). Essai sur de vrais notebooks avant de le promettre.
  - [ ] **`.mdx`** (Markdown + JSX : Docusaurus, Next.js) : Pandoc ne lit pas le JSX ; composants retirés et
        signalés un par un, `import`/`export` ignorés. Beaucoup de sites de documentation ; essai sur une vraie
        documentation Docusaurus d'abord.
- [ ] **Plugin Obsidian** (lot C), commencé le 2026-12-08 (branche `feat/obsidian`, `packages/obsidian`).
      Ligne du tableau de sécurité d'`AGENTS.md` approuvée avant le code. Fait : la note → `.docx` ou `.odt`
      dans le coffre, à côté de la note ou dans un dossier choisi, jamais sur un fichier existant sans demander
      (garder les deux / remplacer) ; le moteur du site (`pandoc.wasm` + core) dans un worker, `pandoc.wasm`
      téléchargé une fois depuis md2nativedocx.com après accord, empreinte vérifiée, gardé dans le cache du
      navigateur d'Obsidian (pas dans le coffre, qu'un service de synchronisation copierait) ; syntaxe Obsidian
      (`obsidian-markdown.mjs`) : `[[liens]]` en texte, `![[image]]` et `![](image)` lus par l'API du coffre
      (taille `|300`), `![[note]]`, `![[note#titre]]`, `![[note#^bloc]]` insérés (aussi dans un encadré ou une
      liste, boucles écartées), `==surlignage==` (extension `mark` de Pandoc, nouvelle option du moteur avec
      `resources`), `%%commentaires%%` et identifiants `^bloc` écartés, rien de changé dans le code (les `%%` de
      Mermaid restent). Vérifié hors d'Obsidian (`scripts/smoke.mjs`, vrai `pandoc.wasm`) : rendu dans Word (COM)
      et LibreOffice conforme, validateur Open XML à 0 erreur. Restes :
  - [x] **essai dans un vrai Obsidian** (1.15.1, Windows, 2026-12-08, piloté par CDP) : commandes et menu
        clic droit, accord puis téléchargement (refus : rien de chargé), moteur repris du cache après
        redémarrage sans rien demander, cache abîmé rejeté et retéléchargé, garder les deux / remplacer /
        annuler, dossier de sortie enregistré, `.docx` (validateur à 0 erreur, rendu Word conforme) et `.odt`
        (rendu LibreOffice conforme). Corrigé : la progression du téléchargement ne s'affichait pas (avis
        masqué avant la question puis réutilisé). À savoir pour un essai automatisé : une fenêtre Obsidian
        cachée ne dessine ni avis ni boîte de dialogue (Chromium suspend l'affichage) ; la lancer avec
        `--disable-backgrounding-occluded-windows --disable-renderer-backgrounding` ;
  - [ ] `[[#titre]]` de la même note en vrai renvoi Word plutôt qu'en texte ;
  - [ ] images WebP et AVIF (écartées pour l'instant : Word ne les affiche pas partout) ;
  - [x] **interface en six langues** comme le site (2026-12-09, `src/i18n.mjs`, une table par langue sous
        `src/lang/`, test des clés et des arguments) : la langue d'Obsidian (`getLanguage()`, sinon son réglage
        enregistré), anglais sinon (chinois traditionnel compris) ; vérifié en français dans le vrai Obsidian
        (commandes, accord de téléchargement, remplacer, remarques, réglages) ;
  - [ ] mobile (`isDesktopOnly` tant que non essayé) ;
  - [ ] « Copier pour Word » depuis Obsidian (la forme presse-papiers existe déjà dans le moteur) ;
  - [ ] publication : décidé le 2026-12-09, **dans le monorepo** et non dans un dépôt dédié (Obsidian veut
        lire le source sur GitHub pour sa revue automatique, et le plugin importe le moteur du site et le
        core). `manifest.json` et `versions.json` sont à la racine (source unique, la build les copie) ; le
        README racine porte la déclaration d'accès réseau exigée par leur politique ; une étiquette `x.y.z`
        poussée sur `main` lance `.github/workflows/obsidian-release.yml` (build, tests, release jamais
        « latest », le badge `.vsix` du site visant `releases/latest`). Release `0.1.0` faite le 2026-12-09 par
        le workflow. Reste : la soumission sur community.obsidian.md (compte GitHub du mainteneur), puis badge sur le site.
        Point de revue prévisible : leur politique interdit d'« installer ou mettre à jour […] leurs
        dépendances » ; notre téléchargement unique, consenti, à empreinte figée par version, est déclaré
        comme tel dans le README racine.
  - [ ] **avant toute montée de `pandoc.wasm` sur le site** : le plugin télécharge
        `/pandoc/pandoc.wasm` (le `?v=` est ignoré par Pages) et le compare à l'empreinte figée dans sa
        version ; dès que le site sert un autre Pandoc, les plugins déjà installés échouent au contrôle
        d'intégrité jusqu'à leur mise à jour. Servir le moteur sous un chemin versionné
        (`/pandoc/<version>/pandoc.wasm`) et garder les versions qu'un plugin publié attend encore.
- [ ] **GitHub Action** : générer le `.docx` (et l'`.odt`) d'une doc à chaque release ou PR, mince
      couche sur le CLI (`npx md2nativedocx`), Pandoc épinglé. À faire avec `--fail-on-warning` (§4) si le
      premier pipeline le demande.
- Déjà notés ailleurs : `.mcpb` pour Claude Desktop (ordre de travail, point 0), MCP distant (§4,
  service à opérer), aperçu en direct sur le site (§4), add-in PowerPoint (§4), Quarto (§2bis),
  Google Docs (`docs/specs/cahier_des_charges_google_slides.md`).

### 5.4 L'aller-retour complet (V3)

- [ ] **Réexporter le Markdown sans perdre les retouches faites dans Word** : identité stable des objets
      (faite pour les flowcharts, §2bis), puis fusion des retouches au lieu d'un remplacement
      (`docs/specs/03-v3-human-editing-roundtrip-spec.md`). Seul point vraiment difficile du champ ;
      spike d'abord, après les lots A à C. L'ancienne entrée « Spike V3.0 » du §4 est reprise ici.
      **Spike fait le 2026-12-12** (`docs/adr/spikes/spike-v3-word-roundtrip/README.md`) ; **ADR 0015 accepté** (D1 à D5).
      D1 à D5 faits : `--merge-into` dans la CLI, comparaison dans VS Code (publiés le 2026-12-13). D4 : `--no-smartart`
      (publié le 2026-12-13). Diagrammes et textes des tableaux à grille :
      faits et publiés le 2026-12-13 (cli 0.17.0, extension 0.24.0). Colonnes ajoutées, supprimées ou déplacées, et tableaux
      à barres fusionnés par cellule : faits le 2026-12-13 (cli 0.18.0, extension 0.25.0). Reste, signalés : tableaux aux
      cellules fusionnées, tableaux tracés avec des espaces (*simple*, *multiline*).
