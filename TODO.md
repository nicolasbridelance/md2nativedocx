# TODO — `md2nativedocx`

> Backlog des items **réellement ouverts**, purgé le 2026-12-29. Rien de terminé ici : un item fini
> sort du fichier (son détail va dans le message de commit, ou dans `docs/history/TODO_ARCHIVE.md` s'il
> mérite un récit). Tout ce que la purge a retiré ou résumé y est recopié tel quel, section
> « 2026-12-29 — purge de `TODO.md` ».
>
> État du produit : `HANDOVER.md`. Ce que devient chaque type Mermaid : `docs/coverage.md`. Règles et
> escalades : `AGENTS.md`. Suite du produit (V2 moteur, V3 aller-retour) : `docs/specs/01-…`, `03-…`,
> `04-…` et `docs/adr/0012-evolution-by-extraction.md` ; phases au §11 du cahier des charges.
>
> **Plan du fichier.** L'ordre de travail dit quoi faire et dans quel ordre ; les sections numérotées
> portent le détail. Les numéros de section ne bougent pas : d'autres documents les citent (§0 ODF,
> §1, §2, §2bis, §3, §4, §R). §5, ajouté le 2026-12-08, couvre le champ Markdown ⇄ Word au-delà des
> diagrammes.

## mdocx, la 1.0.0 (ADR 0023, décidé le 2026-12-29) — priorité

La 1.0.0 sort quand un document du périmètre revient le même après être passé par Word, et que c'est prouvé. Dans l'ordre :

- [x] **Flèche ajoutée et attachée dans Word** : essayée à la souris dans le vrai Word le 2027-01-01 (classes et états), document converti au mode
      actuel de Word (le CLI l'écrit depuis). Elle faisait lire le diagramme comme un flowchart et rien n'était reporté : corrigé (`mermaidFromCanvas`), elle arrive dans la source.
      La flèche attachée à rien, l'image et les tableaux fusionnés sont au banc depuis le 2026-12-30 (`edits.md`).
- [x] **Mode de compatibilité (R4.2) : mode actuel de Word (15), décision du mainteneur le 2027-01-01.** Un `.docx` du CLI s'ouvrait
      en mode 12, où une flèche tracée sur un diagramme ne s'attachait pas. Remesuré avec Pandoc 3.15 : même nombre de pages (manuel,
      `all-types-mega`, `markdown-features`, `combined-settings-demo`), tableaux alignés sur les marges, en-têtes et titres mieux gardés
      avec leur suite. `postProcessPackage` écrit `w:compat` ; `wordWrap` retiré du style de code, que le mode 15 suivait en coupant les
      lignes au milieu des mots.
- [ ] **`test:word-overflow` : un libellé chinois déborde dans trois formes** (préréglages 9, 77 et 84), vu le 2027-01-01, à
      l'identique en mode 12 et en mode 15 ; commit d'origine à retrouver.
- [x] **`--check` dans le volet : vrais clics dans Word** : fait le 2026-12-31 (Word pour Windows, quatre documents : conforme, avec pertes,
      diagrammes et image SVG, vide) ; mêmes verdicts que la ligne de commande, document et presse-papiers intacts.
- [ ] **`--check` sur des documents Word réels : ce qui reste** après le passage du 2026-12-29 (440 documents publics, écrits par
      Word et d'autres logiciels, dont des fichiers piégés) : un commentaire posé
      sur une partie d'un passage déjà commenté revient sur le passage entier (CriticMarkup n'imbrique pas) ; les caractères Wingdings ne sont
      lus que par Pandoc 3.15, et `w:ruby` seulement en `Base(ji)`. Tout est dit par `--check`.
- [x] **Étiquettes des figures et tableaux** (`#fig:p1`) : gardées dans le `.docx` depuis le 2026-12-31, en hexadécimal dans le nom de signets
      masqués (`crossrefs.lua`, `word-crossrefs.mjs`) ; aucun texte du Markdown n’entre tel quel dans le XML.
- [ ] **Fusion : identité stable** pour séquence, classes, états et ER : faite pour Mermaid le 2026-12-29 (`merge/element-edit.mjs`,
      `merge/element-scan.mjs`) et pour PlantUML le 2026-12-31 (`merge/plantuml-scan.mjs`), essayée dans le vrai Word (`edits.md`). Les messages et
      participants dessinés dans une séquence sont reportés depuis le 2027-01-01 (`merge/sequence-add.mjs`). Reste, signalés
      seulement : une flèche voisine d’une activation, un participant ajouté entre deux autres, une flèche ajoutée à un ER (pas de cardinalité dans le dessin) ou attachée à un
      seul bout (les boîtes, et les flèches attachées aux deux bouts, sont reportées depuis le 2026-12-31) ; un participant
      supprimé ; la dernière classe d'un espace de noms ou le dernier état d'une région (les autres boîtes supprimées sont reportées depuis le 2027-01-01) ; un participant PlantUML `"Le site"` sans `as`.
- [x] **Interfaces figées par écrit** : faites le 2026-12-31 (`docs/interfaces.md`, comparé au code par `scripts/interfaces.test.mjs`, en CI).
      L'entrée principale de `core` n'exporte plus que la liste garantie ; `@md2nativedocx/core/internals` porte ce dont nos paquets se servent,
      sans garantie. Publié le 2026-12-31 (`core` 0.19.0).
- [ ] **Word sur Mac et sur le web** : le même essai, pour les faire entrer dans la garantie.

## Ordre de travail (revu le 2026-12-25)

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
     - [ ] tableaux pleine largeur (`--columns=1`, 2026-12-18) : à revoir dans Word sur le web ;
     - [ ] **Mentions légales : deux numéros de téléphone** (mainteneur), demandés par la loi (LCEN) pour l'éditeur et pour l'hébergeur,
           absents du site (`legal` dans `packages/web/src/lang/*.mjs`) et d'ennead-studio.fr. Ceux de GitHub trouvés en ligne se contredisent.
     - [ ] manifeste publié chargé par « Charger mon complément » (Windows) ; compte Partner
           Center (mainteneur) : inscrit au nom d'Ennead Studio, nouveau Kbis reçu le 2026-12-24 ; adresse
           alignée le 2026-12-25 ; la vérification relancée a été refusée (étape *Employment*, demande close) ;
           support Microsoft saisi le 2026-12-25, réponse à attendre avant toute autre démarche (`docs/store/appsource.md`).
           En attendant, la page du complément sur le site dit comment l'installer depuis son manifeste
           (web, Mac, Windows, administrateur Microsoft 365).
   - **À essayer sur Mac et sur le web**, pendant les mêmes séances : « Enregistrer en .md… » (repli
     téléchargement ; web fait dans Chrome le 2026-12-28, restent Safari, Firefox et Mac), raccourcis (`Ctrl` ou `Command` ?), Markdown en direct (`onParagraphChanged`
     existe-t-il ?), « Ouvrir » sur le web (D3).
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
   - [ ] Word web et Mac (vrais clics et 30 diagrammes faits sous Windows le 2026-12-14) ; puis bouton du ruban et son icône ;
   - [ ] fusion : apparier par sa partie (ADR 0018) un diagramme à la fois déplacé et retouché ;
   - [ ] ensuite : accessibilité (contraste, vérificateur de Word, lecteur d'écran), puis spike PowerPoint, puis édition
         visuelle (idée détaillée au §4, pas urgent).
0ter. **Assistants IA** (décidé le 2026-12-25 ; détail au §4, « Assistants IA ») :
   - [ ] annuaire de Claude (`docs/store/agent-directories.md`) : statut « Verified » demandé le 2026-12-25, réponse à
         attendre ; puis validation et envoi du plugin par le mainteneur ;
   - [ ] annuaire commun ChatGPT et Codex : organisation vérifiée, mais le portail refusait les plugins faits d'une seule
         skill le 2026-12-28 ; réessayer plus tard ;
   - [ ] exports par défaut des assistants, mesurés dans le banc séparé.
1. **§5.1, lot A** : tables des figures et des tableaux, en-têtes et pieds de page, citations : restes au §5.1.
2. **§5.1 et §5.2, lot B, le cycle de relecture** : restes, surtout de vrais clics dans Word.
3. **§5.3, plugin Obsidian** : au catalogue depuis le 2026-12-27 ; restes au §5.3.
4. **Retours d'usage réels** (§1 ; échantillon réel plus bas) : tout ce qui en sort passe devant le reste de cette liste.
5. **§5.2, Word → Markdown hors de l'add-in** : fait partout ; restes au §5.2.
6. **Conformité syntaxique Mermaid 1:1** (§2) : en pause depuis le 2026-12-04 (407/407 au différentiel ;
   les 17 pages restantes sont des types rares). Plus tôt si un retour d'usage montre une erreur de lecture.
7. **PlantUML, restes** (§2) :
   - `@startyaml` : même dessin que `@startjson`, mais lire le YAML sans nouvelle dépendance demande un sous-ensemble à cadrer ;
   - les notes « Native shapes used (merge detected between "__l4"…) » nomment les identifiants internes des parseurs
     (`__a`, `__l`, `__o`…) au lieu du texte des éléments (`smartart/embed.ts`, `formatAt`) ;
   - peut-être : la forme `bar` pour les barres `fork` de la syntaxe actuelle et les formes Mermaid `fork` / `join` ;
   - railroad (Mermaid et EBNF) : une grammaire longue tient en **un** dessin réduit à la page (2 pt pour les 102 règles de
     l'exemple Java), signalé. Le vrai remède, un dessin par page de règles, touche au contrat « un diagramme = un
     paragraphe » (ADR 0018, texte alternatif, aperçu) : à décider ;
   - classes : notes et extrémités `()` seulement averties ; les brancher sur `ClassDiagram.notes` et `lollipop`.
8. **draw.io, limites connues.** Sortie (ADR 0020) et import vers Word et `.odt` (ADR 0017) livrés dans le CLI, VS Code et le
   site. Restent :
   - portes logiques, icônes BPMN et AWS et autres figures spécialisées en rectangles (signalé) ; coudes arrondis dessinés
     droits ; `dashPattern` pointillé dessiné en tirets ;
   - `.docx` ouvert dans LibreOffice : titres de bande à gauche mal tournés, certains liens en L ou à plus de quatre coudes
     retracés ; justes dans Word ;
   - `.odt` : environ 300 liens sur 2 317 au bon tracé mais non attachés, une dizaine retracés autrement par LibreOffice ;
   - une flèche plus longue que le dernier segment de son lien penche dans Word ; le fond blanc d'une étiquette peut couper
     un lien voisin ;
   - états (Word et `.drawio`) : quand deux transitions relient les deux mêmes états et qu'une seule contourne une note
     (`test-corpus/drawio/state-plantuml.puml`, « pay » / « refund »), les traits se croisent et chaque libellé se lit sur
     l'autre. Remède possible : contourner la paire ensemble (`transitionRoutes`, `state-diagram/layout.ts`), comme les ER
     (`relationshipRoutes`, `er-diagram/layout.ts`) ;
   - ER avec groupes : un lien vers un groupe et un lien vers une entité de ce groupe, partis de la même boîte, se confondent
     presque (exemple officiel de Mermaid, `title2` vers `title3` et vers `C2`).
9. **ODF phase 2, mesure seulement** (§0) : convertir les formes déjà produites pour Word vers ODF sur
   trois types variés, puis décider. Ne pas étendre aux 28 types avant cette mesure.
10. **Entretien au fil de l'eau** (§2) : manuel, défaut `crossing-stress-bipartite`.

Au second plan, sans date : V2 moteur (§2bis, seulement les ▶), pistes SmartArt (§3), idées (§4),
aller-retour V3 avec retouches gardées (§5.4).

## Push et publication des démonstrations Mermaid vers Word (2026-12-15)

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
objets natifs (Mermaid, PlantUML, draw.io) en sont un aspect, le plus visible, pas la promesse
elle-même. Le site doit le dire dans cet ordre. « Sans rien perdre » = **bijection garantie sur un périmètre
déclaré ; tout le reste accepté, toléré et géré au mieux** (VISION.md, principe 1). Le projet se tient **à côté de Pandoc**, avec
sa propre épaisseur (diagrammes natifs, complément Word, extensions) : le dire, crédits visibles, jamais d'affiliation suggérée.

**Les autres convertisseurs.** Les uns sont génériques, diagrammes en images ; un autre ne traite que quelques diagrammes
Mermaid, un à la fois, sans document entier ni retour. Ne pas les nommer, ne pas se définir contre eux, mais ne pas leur
laisser la requête « mermaid to word » : les pages Mermaid et PlantUML restent parmi les plus soignées du site. Les diagrammes
sont la porte d'entrée, l'interopérabilité ce qui fait rester.

- [ ] **Élargir le périmètre de l'aller-retour** (cas triés : `test-corpus/roundtrip/README.md`, `REPORT.md`). Ce qui se perd encore :
  - code : attributs (`.numberLines`, `startFrom`) ;
  - liste ou citation dans un encadré ou une cellule ; élément numéroté qui commence par un tableau ; légende d'un tableau
    dans une liste ;
  - liste à lettres faite dans Word : revient en `1.`, sans avertissement ;
  - `toc`, qui revient en liste de liens ;
  - indice à lettres (`CO~eq~` revient en `CO_(eq)`) ; plusieurs définitions d'un même terme, réunies en une ;
  - « Coller du Word en Markdown » ne lit ni les signets de code, ni les listes à lettres ou aérées, ni les sauts de page,
    sans avertissement ;
  - la fusion (ADR 0015) ignore les signets de code et d'imbrication, les listes à lettres ou aérées.
  À vérifier aussi : que chaque perte est annoncée (principe 1 de VISION.md), le rapport ne le dit pas.
- [ ] **Encadré dans un élément de liste** : à la marge avec un Pandoc antérieur à 3.14, et en `.odt`.
- [ ] **Page du périmètre** sur le site et dans `docs/coverage.md` : ce qui revient à l'identique, ce qui est toléré.
- [ ] **Titre et promesse de l'accueil**, sept langues (arabe compris) : *Markdown ⇄ Word, sans rien perdre* (décidé le
  2026-12-16), adossé à `npm run test:roundtrip` et à la page du périmètre ; d'ici là, *Le même document, en Markdown
  et en Word*. Les diagrammes modifiables en preuve dans le sous-titre, juste sous le titre. Garder la requête
  « Markdown vers Word (.docx) » dans le `<title>` (voir la section suivante).
- [ ] **Page « Word vers Markdown »** dans les sept langues : la fonction existe, aucune page ne la dit.
- [ ] **Mise en page** : une seule grille (le convertisseur dépasse le titre à 1440 px), colonne de droite
  resserrée (moteur en une ligne d'état, options repliables), badges pour les personnes d'abord.
- [ ] **Coller depuis LibreOffice, Google Docs et Google Sheets** : Word, Excel et PowerPoint sont lus (ADR 0014 §D,
  2026-12-19) ; ces trois-là donnent aussi du HTML, encore collé en texte brut. Mesurer d'abord ce qu'ils copient.
- [ ] **Volet Word : carte après un collage** (`judge:ui -- --pane`, 2026-12-19 ; un modèle sur trois) : « Collé : 1
  diagramme (1 SmartArt). » ne dit pas que le texte et les tableaux sont arrivés aussi. Mineur, à trancher.
- [ ] **Comparaison honnête** sur l'interopérabilité entière (diagrammes, document, retour vers Markdown,
  formats, outils, licence), chaque affirmation vérifiée dans Word et datée. **Sans nommer aucun concurrent ni le
  critiquer** (mainteneur, 2026-12-17) : des affirmations générales seulement (« la plupart des convertisseurs… »).
- [ ] **Accessibilité** : écoute réelle avec NVDA et thèmes de contraste de Windows, à la main (TESTING.md §9).
- [ ] **Moteur chargé seulement sur intention** (survol, focus, toucher) quand la connexion est lente, pour ne plus faire payer
  17 Mo à qui vient lire ; compiler pendant le téléchargement (`compileStreaming`, instancier après le SHA-256) ; mesurer sur un
  téléphone réel. À explorer, rien d'engagé (audit §8 ; voir aussi MD-16).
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

## Page Entreprise (en ligne depuis le 2026-12-23)

- [ ] **Décision du mainteneur : proposer une offre de services** (installation, modèle Word, formation, support) ? La page n'en promet
      aucune et dit « pas de contrat de support ». À voir d'abord : sous quel nom (Ennead Studio ?), et ce que permet l'employeur.

## Référencement naturel de Word et PowerPoint

Objectif du 2026-12-08 pour chacune des requêtes exactes `md word`, `md docx`, `md pptx` et
`mmd pptx` : atteindre la première place organique, sans publicité, et figurer parmi les trois outils
que l’IA de Google recommande dès sa première réponse. Premier marché proposé : France, en français.

### Pourquoi le site n'est pas premier, même sur son nom (constat du 2026-12-23)

Rien ne bloque côté site : 112 pages en HTTP 200, canoniques et langues cohérentes, le nom dans chaque titre, sitemap sans
dates artificielles (#45). Mais le domaine n'existe que depuis le 2026-12-06 et presque aucun site tiers n'y mène. Pour le nom,
les pages de github.com passent devant, dont [la présentation de septembre chez Mermaid](https://github.com/orgs/mermaid-js/discussions/8224),
écrite avant le site et qui ne le cite pas. Pour « word mermaid open source », le site ne disait « open source » dans aucun titre.

Titres et descriptions changés le 2026-12-23, puis le 2026-12-27 : **fenêtre de mesure de 28 jours, jusqu'au 2027-01-24**, ne pas
y toucher d'ici là, sauf erreur (c'est pour pouvoir comparer, pas par crainte d'une sanction). La page Mermaid → Word a changé
de contenu le 2026-12-30 : la comparer avant et après cette date.

Relevé par le mainteneur le 2026-12-30 : jusqu'à la veille, le réseau de son entreprise bloquait le site, classé « newly
registered » (domaine récent) ; depuis environ 24 h, il passe, et Google met md2nativedocx.com en premier pour « md2nativedocx ».
Les visites d'entreprise de décembre sont donc sans doute sous-estimées : en tenir compte au relevé de janvier.

- [ ] Relancer la [PR Mermaid #8829](https://github.com/mermaid-js/mermaid/pull/8829) (page des intégrations), sans réponse depuis le
  2026-12-05 : c'est le lien le plus pertinent à obtenir.
- [ ] Demander l'indexation de l'accueil et de Mermaid → Word dans Search Console une fois les nouveaux titres en ligne, puis relever
  `md2nativedocx`, `word mermaid open source`, `word mermaid native`, `mermaid to word open source` le 2027-01-07 et le 2027-01-21.

### Relevés et requêtes visées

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
  l’ouverture d’un fichier Markdown ordinaire. Proposer un exemple à charger dans le convertisseur
  (pas de Word tout fait à télécharger, voir MD-04), où le lecteur modifie un libellé Mermaid et un message de séquence PlantUML.
- [ ] **`mmd pptx` — première cible PowerPoint.** Sur la [page Mermaid vers PowerPoint](https://md2nativedocx.com/fr/mermaid-vers-powerpoint/),
  nommer les deux formats dans le titre. Fournir un fichier `.mmd` à ouvrir et le `.pptx` correspondant
  pour que le visiteur puisse déplacer une forme dans PowerPoint.
- [ ] **`md pptx` — tout le Markdown vers PowerPoint** ([ADR 0019](docs/adr/0019-markdown-to-pptx-with-pandoc.md)) : publié
  partout le 2026-12-30 (CLI 0.35.0, VS Code 0.43.0). Reste : les captures du site et le GIF de VS Code, qui montrent encore une
  diapositive par diagramme ; et une page « Markdown vers PowerPoint » sur le site, après la fenêtre de mesure (2027-01-24).
- [ ] **Diapositives en arabe** : le writer `pptx` de Pandoc ne tient pas compte de `dir: rtl`, le texte reste aligné à gauche
  (site et CLI, constaté le 2026-12-30).
- [ ] **« editable mermaid diagram in word », « mermaid to word »** : absents de la première page de Google et de son
  Aperçu IA le 2026-12-30 (Chrome du mainteneur, connecté, France) ; l'IA y conseille une image, un module Word ou un
  outil de dessin. La page Mermaid → Word répond à la question dans son accroche et ses deux premières questions
  depuis le 2026-12-30 ; titres et descriptions inchangés (fenêtre de mesure). À relire au relevé du 2027-01-05, puis
  chercher des liens externes. Pour « mmd to docx native », l'Aperçu IA nous cite en premier.
- [ ] **Distribution sans publicité.** Proposer à des mainteneurs de manuels Markdown un bouton
  « Télécharger ce guide en Word » lié au DOCX de leur version publiée. Viser dix manuels qui
  l’adoptent et documentent leur conversion. Proposer aussi le convertisseur au
  [répertoire des intégrations communautaires Mermaid](https://mermaid.js.org/ecosystem/integrations-community.html).

### Adoption : ce qu'on retient des audits du 2026-12-19

Audits de Codex (référencement, Lighthouse, fiches, adoption), en local dans `.git/info/` : ils contiennent des mesures privées, ne
pas les publier. Les identifiants MD-xx renvoient à leur tableau. Rien ici n'est une décision d'architecture.

**D'abord, la preuve et les personnes**
Écarté : des `.docx` tout faits à télécharger (MD-04, 2026-12-23) ; un visiteur a raison de se méfier d'un Word inconnu.

- [ ] **Aperçu modifiable, synchronisé avec le Markdown** (idée du mainteneur, 2026-12-19), à étudier à part, non engagé : modifier
  l'aperçu changerait le Markdown, et l'inverse. Un clic dans l'aperçu retrouve déjà sa ligne du Markdown. À régler avant tout
  code : le Markdown d'origine préservé (commentaires, mise en forme), ce qui n'est pas modifiable, et un ADR.
- [ ] **Vidéos** (MD-06, `docs/showcase/`) : les montrer dans les communautés.
- [ ] **Cinq essais avec de vraies personnes** (MD-03, MD-07 ; mainteneur) : sans leur expliquer Mermaid, noter le premier blocage,
  puis demander à J+14 si elles ont refait un document. C'est la mesure qui manque le plus.
- [ ] **Parcours « réponse d'une IA → rapport Word »** (MD-10, MD-22) : essayer la copie depuis trois assistants, bouton et sélection,
  puis un exemple de bout en bout. Le collage actuel d'abord ; une extension de navigateur (MD-24) seulement s'il ne suffit pas.

**Fiches et distribution**
- [ ] **Obsidian** (MD-13) : publié au catalogue le 2026-12-27 (0.1.6), page du site le même jour. Préciser dans la description que
  SmartArt ne vaut que pour Word ; ajouter une capture au README. Note « Caution » de la revue automatique : 64 avertissements, presque
  tous hors du plugin (extension VS Code, volet Word, CSS du site) ; `eslint-plugin-obsidianmd` pour les reproduire.
- [ ] **Annuaires MCP** (MD-31 ; registre officiel : à chaque publication de `mcp`, par `publish.yml`, depuis le 2026-12-27) et **guides pour agents et CI** (MD-25) : critères de chaque annuaire, recettes essayées.
- [ ] **Fiche pour les DSI** (MD-29) : déploiement, confidentialité et hors connexion, vérifiés canal par canal ; partir de
  `docs/compliance/`. C'est la page qui porte le mieux « local, privé, open source ».
- [ ] **Démonstrations pour les communautés** (MD-30 : Obsidian, VS Code, Mermaid, PlantUML, DEV) : un texte par lieu, selon ses
  règles, avec l'accord du mainteneur avant chaque envoi.

**Vitesse du site sur téléphone** (Lighthouse, un seul passage : refaire trois passages avant et après)
- [ ] JavaScript de départ, 417 Kio (MD-14) : charger à la demande ce qui sert à ouvrir un fichier, coller du Word ou exporter.
- [ ] Feuille de style et polices (MD-15) : première partie compacte, le reste ensuite ; droite à gauche comprise.
- [ ] `pandoc.wasm`, 16,5 Mio (MD-16) : essayer le chargement au premier geste ; garder l'actuel si l'attente du premier export est trop longue.
- [ ] Mermaid → Word sur ordinateur : `#convert` se déplace au chargement (CLS 0,18 en anglais, 0,16 en arabe) ; trouver la cause.
  Objectifs : LCP de 2,5 s au plus, CLS de 0,10 au plus.

**À étudier ensuite, non engagé** : bilan de conversion chiffré sur le document de la personne (MD-08, MD-21), prévenir avant
conversion (MD-20), présentations et chartes (MD-09, MD-35, MD-36), pages A4 dans l'aperçu (MD-18), préférences locales (MD-19),
export d'une sélection (MD-23), lots (MD-26), galerie de preuves datées par type (MD-27, MD-28), insertion puis régénération d'un
diagramme dans un long Word (MD-34 : l'éditeur du volet, point 0bis, en couvre déjà une partie).
Écartés : inscription, filigrane, quotas, compteurs ou témoignages inventés, collecte de données.

## Retours d'usage : échantillon de diagrammes réels (2026-11-30)

2 446 blocs Mermaid pris dans des fichiers Markdown publics de GitHub (recherche de code, au plus 2 fichiers
par dépôt). Contenu de tiers : **jamais commité**, seuls des cas réécrits entrent dans les tests. Mesure :
`renderDiagram()` sur chaque bloc, puis `tools/mermaid-differential/differential.mjs --examples <fichier>`.

Aucun échec ni blocage (plus lent : 0,2 s). Corrigé le jour même dans l'analyseur d'organigrammes (libellé
après un espace, identifiants hors ASCII, liens à deux pointes, `@{…}` après un libellé) : les diagrammes
qui perdent ou inventent un élément passent de 73 à 34 sur 1 920 comparés. Restent, par ordre d'intérêt :

- [ ] En `flowchart TD` avec une flèche de retour libellée, « Copier pour Word » avertit de liens à plusieurs coudes.
- [ ] **Lisibilité, le plus fréquent** : 463 organigrammes sur 973 étaient réduits sous 7 pt, dont 305 sous 5 pt et 100 sous 3 pt
      (avant la mise en page compacte). Restent :
  - libellés d'arête et titres de sous-graphe qui débordent quand le dessin est très réduit ;
  - une paire seule `A -->|x| B`, `B -->|y| A` devient un cycle SmartArt à deux nœuds : libellés collés aux nœuds, boîtes
    empilées malgré `LR`, flèche double. À juger : formes plutôt que SmartArt ?
  - page paysage (`layout.landscapeDiagrams`, désactivée par défaut) : les types autres que l'organigramme ne mesurent pas leur
    texte ; `.odt` non concerné ;
  - découpage (sous-graphes, parties disjointes) : pas essayé. Écartée : direction inversée automatiquement.

Écarts avec Mermaid sur cet échantillon après le lot 0.16.0 (2026-12-01) : 211.

- [ ] **Langue de vérification du `.pptx`** : `packages/pptx` marque tout texte `lang="en-US"`, cet export n'ayant pas de langue
      de document. Le `.docx` prend celle de `styles.xml`.
- [ ] **Gabarit sans police est-asiatique** (trouvé le 2026-12-01, à vérifier dans Word avant de changer, cf. R4) :
      `theme1.xml` a `<a:ea typeface=""/>` sans la liste de polices par écriture du thème Office
      (`<a:font script="Hans" …/>`, `Jpan`, `Hang`, `Hant`…) et les styles par défaut ont
      `w:eastAsiaTheme="minorHAnsi"` : le chinois est en Aptos, sans ces glyphes, et Word choisit une police de repli
      caractère par caractère (COM : `NameFarEast = +Corps`). Effets vus : en SmartArt des caractères plus gras
      que leurs voisins (`等待支付服` dans `等待支付服务商确认付款结果`) ; des lignes plus hautes que prévu, d'où un
      dernier débordement de `test:word-overflow` (libellé chinois dans un double cercle). Touche aussi le texte
      courant en chinois, japonais, coréen.
- [ ] Diagrammes qui gardent un écart avec Mermaid, surtout de texte : à trier entre choix assumés (`docs/coverage.md`), artefacts
      du comparateur (identifiants `subGraphN`) et défauts.
- [ ] Classes : génériques complexes (`Functor~F~` devient une classe de plus), nom à point, `class X { }`.
- [ ] Liens vers un sous-graphe depuis son intérieur, ou vers un sous-graphe vide : ignorés avec avertissement.
- [ ] C4 : un diagramme gagne un élément.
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

- [ ] **npm** : « Require two-factor authentication and disallow bypass 2fa tokens » sur les 5 paquets
      (`mcp` compris) et vérifier que l'ancien jeton classique est révoqué (il n'est plus dans `.env`).
      Mainteneur, ou Claude in Chrome sur npmjs.com.

### R4 — Gabarit et compatibilité Word : vérifier dans Word avant de changer (branche `fix/reference-docx-parity`)

- [ ] **R4.3 Formes de sous-graphe** (`<wps:bodyPr/>` nu, sans `wps:style`) : valides au schéma.
      Les aligner sur les nœuds seulement si un round Word montre une différence.
- **Écarté sans preuve d'un problème** : envelopper `wpc` dans `mc:AlternateContent`, car ce rendu a
  été validé de nombreuses fois dans Word réel. Corriger les erreurs de Pandoc en post-traitement :
  hors de la liste fermée de la règle 7 d'AGENTS.md (`styles.xml` / `numbering.xml` d'une sortie
  Pandoc), donc **escalade** si un jour c'est utile.

### R5 — Architecture : ce qu'on retient de la proposition « 4 étages »

L'ADR 0012 interdit de réécrire un traducteur qui fonctionne. On ne fait **ni** IR complète, **ni**
builder XML générique. On garde ce qui s'extrait sans refonte :
- [ ] une fonction unique `buildWordShape()` dans `ooxml-translator.ts`, introduite uniquement là où
      R2 / R4.3 modifient déjà le code ;
- [ ] des types bornés (`HexColor`, coordonnées EMU finies et positives) seulement aux endroits
      où un bug réel les justifie.

### Décisions demandées au mainteneur (escalade AGENTS.md)

- Manifeste hors bande au lieu des marqueurs (contrat public de `renderDiagram()`).
- `eslint-plugin-regexp` ou `recheck` (nouvelle dépendance).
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
- **Retours d'usage réels** (point 4 de l'ordre de travail) : aucun vrai diagramme PlantUML du mainteneur n'a encore été essayé.
- **CSV → Excel (`.xlsx`) ?** (question du mainteneur, 2026-12-18) Pandoc n'écrit pas de classeur : le projet écrirait
  le paquet `.xlsx` lui-même, une nouvelle sortie hors de ce que Pandoc fait (règle 1, règle 7). Faisable, mais par une
  ADR d'abord (comme ADR 0022 pour le PDF) : périmètre (une feuille par tableau du Markdown ? types des cellules ?),
  sécurité (jamais de formule venue du texte : une cellule qui commence par `=`, `+`, `-` ou `@` écrite en texte),
  liste d'opérations sur le paquet. À trancher : ADR maintenant, ou plus tard. Les entrées `.csv`/`.tsv` → Word
  (§5.3) n'en dépendent pas.

## 2. Faisable par l'agent

- [ ] **Mermaid 13 et veille des versions** (demande du mainteneur, 2026-12-23). Fait : `-beta` facultatif sur tous les
      types (89 exemples officiels de la 13.0.0 étaient lus comme des organigrammes, 0 maintenant ; 516 sur 545 sans
      avertissement), corpus `test-corpus/mermaid-official-13/` verrouillé à côté de celui de la 12.3.0, veille
      hebdomadaire (`npm run watch:upstream`, workflow *Upstream watch* : une issue `upstream`). Reste :
      - [ ] `json` (dessinable par le moteur de `@startjson` : ajouter `direction`, `classDef` / `style` par chemin, `view: collapsed`),
            puis `yaml` (sans dépendance : même cadrage que `@startyaml`, ordre de travail point 7) ;
      - [ ] `c4-beta` : nouvelle syntaxe C4, pas documentée sur la page `c4` ; lire `packages/diagram-c4` ;
      - [ ] diagramme imbriqué dans un nœud (`mermaid id["Titre"] { … }`, organigrammes et états) : ignoré avec un
            avertissement ; dans un `stateDiagram`, les lignes de l'intérieur sont lues comme des états, à corriger d'abord ;
      - [ ] différentiel (étage 2) sur la 13 : `mermaidAPI` a disparu, l'outil est à réécrire sur ses nouveaux paquets ;
      - [ ] règles de texte changées en 13 : `\n` coupe la ligne partout, Markdown lu seulement entre `` "`…`" `` sauf six types.
            À mesurer avant de suivre : les documents écrits pour la 12 ne doivent pas changer d'aspect.
- **Plugins pour agents** : voir l'ordre de travail, point 0ter.
- [ ] **Conformité Mermaid, objectif 1:1** (décidé le 2026-11-19 ; en pause, ordre de travail point 6). Étage 1, exemples officiels
      sans avertissement : `node scripts/mermaid-conformance.mjs --report`, `REPORT.md`. Étage 2, différentiel contre Mermaid 12.3 :
      `tools/mermaid-differential/`, `DIFFERENTIAL.md`, 407/407. Les deux sont verrouillés en CI. Restes :
      - [ ] **comparateurs des 17 autres pages** (133 exemples : cynefin, eventmodeling, ishikawa, kanban, packet, pie,
            quadrantChart, radar, railroad, sankey, timeline, treemap, usecase, userJourney, venn, xyChart, zenuml). zenuml :
            pas lisible sans son module externe ; usecase : demande Node ≥ 21 en local (`Object.groupBy`) ;
      - [ ] **options d'en-tête YAML non transmises** (couvertes par la notice « options non appliquées ») : Gantt
            `displayMode: compact`, mindmap `colorBy: depth`, `config.treeView` (`showIcons`, `rowIndent`, `lineThickness`,
            couleurs), classes `hierarchicalNamespaces: false` ;
      - [ ] icônes intégrées du treeView (`folder`, `file`) ;
      - [ ] `font-weight` / `font-style` d'un style : lus, pas encore dessinés pour l'organigramme ni les classes ;
      - [ ] baseline `test:visual` pour railroad (à produire en CI) ;
      - [ ] défauts de dessin vus au passage :
            deux sous-graphes empilés se touchent (`flowchart#104`) ; une flèche qui entre dans un cadre par le haut passe sur
            son titre (organigrammes, agentflow, architecture) ; blocs voisins (12 px) : la pastille d'un libellé cache le lien
            entier ; états : une transition qui traverse le bord d'un composite est droite, sans routage ; C4 : traits droits
            qui peuvent passer sur une forme ou un libellé (`c4#5`) ; Wardley : dans Word, une note près du bord droit passe
            à la ligne et y est coupée (`wardley#18`) ; Impress raccroche ailleurs les flèches de l'hexagone et du
            parallélogramme d'un `.pptx`.
      - **Décisions du mainteneur** : adopter la règle de Mermaid qui inverse la direction (TB ↔ LR) d'un sous-graphe qu'aucun
        lien ne traverse, ce qui changerait la plupart des rendus à sous-graphes ; dessiner gras et italique dans
        `architecture` (champ d'API de plus) ; retirer `GitCommit.tag`, déprécié.
      - Voulus, avertis, à ne pas rouvrir : icônes de paquets externes (`::icon`, `logos:react`), classes CSS externes, menus
        `link` de séquence (règle 3), `tickInterval 1decade`, `-->|texte|` en `block`, `$sprite` / `$tags` / `$link` en C4.
      Rejouer à chaque montée de version de Mermaid, corpus et épingle ensemble.
- [ ] **Régénérer `docs/manual/manuel-utilisateur.docx`** : il date du 2026-10-05, le `.md` (source, éditée à la main) a beaucoup
      changé depuis. Le script d'origine est resté hors dépôt : en remettre un dans `scripts/`, sur notre propre CLI.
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
- [ ] ▶ **Limites de ressources, restes** : le pont du filtre n'est borné que par le délai de Pandoc (10 min dans le CLI) ;
      `convert()` n'a pas de plafond de taille du paquet (`packages/mcp` refuse au-delà de 100 Mo) : l'ajouter = option d'API,
      escalade.
- [ ] ⏸ **Déterminisme, investigation** : ids `randomUUID()` des parties, horodatage Pandoc,
      dates d'entrées `adm-zip`. Ne rien promettre avant un test bout en bout.
- [ ] ⏸ **Corpus Word vérifié** : la `CHECKLIST.md` existe (rounds 4-20) ; y ajouter version et build de
      Word par round, et une table d'index fixture → comportement attendu → validateur → date.
- [ ] ▶ **Pandoc comme contrat** : la plage est testée en CI (3.15, et 3.1.3 au minimum). Reste le post-traitement XML au lieu de
      regex là où ça renforce vraiment, avec `fast-xml-parser` déjà présent dans `packages/pptx` (nouvelle dépendance pour
      `cli` : escalade).
- ⏸ Puis, adaptateurs minces sur l'API publique : documentation SDK Node, Quarto (vérifier d'abord : le filtre lance `node`,
  absent de Quarto, et l'injection SmartArt/graphiques vit dans le CLI, pas dans le filtre).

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
- [ ] **`mdocx`** (vision du mainteneur, long terme ; nom de travail) : formellement un `.docx` (ni
      format ni extension à part), restreint à ce que md2nativedocx convertit dans les deux sens sans perte (défini par le mainteneur
      le 2026-12-25). Premier pas utile : le corpus d'aller-retour en CI, dont le périmètre dira ce que le sous-ensemble contient.
      Cadré par l'ADR 0023 (2026-12-29) : c'est la 1.0.0, suivie en tête de ce fichier.
- [ ] **Critères mesurables** plutôt que « le meilleur » : N cycles Word ⇄ Markdown sans dérive sur le corpus (`test-corpus/`).

À débattre, **non engagé** (voir spec 03, annexe A.2) : positions déplacées à la main gardées (niveau « géométrique »,
demande un layout contraint que Dagre n'offre pas, et ne doit pas salir le Markdown), reconnaissance par graphe quand les
identifiants disparaissent (une fausse correspondance serait une perte silencieuse : préférer demander), modèle canonique de tout
ce que Word contient (hors périmètre, règles 1 et 7).

### Édition visuelle des diagrammes dans le volet Word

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

### LaTeX (question du mainteneur, 2026-12-30)

Dans l'ordre proposé.

- [x] **Formules `\(…\)` et `\[…\]`** : fait le 2026-12-30 sur `main`, CLI et site (`packages/cli/src/texDelimiters.mjs`), pas
  encore publié. Seul ce qui se lit comme une formule est converti ; `\[note\]` reste du texte, au retour de Word aussi.
- [ ] **Équation en bloc dans une liste** : au retour de Word, elle sort de l'élément de liste (constaté le 2026-12-30, avec `$$…$$`
  comme avec `\[…\]`). Courant dans les réponses d'IA, qui numérotent leurs étapes de calcul.
- [ ] **Page « formules LaTeX vers Word »** (Markdown ou réponse d'IA → équations Word modifiables), une fois le point
  précédent publié. Mesurer d'abord la demande et ce qui répond déjà à ces requêtes.
- [ ] **Sortie `.tex`** : à étudier. Pandoc écrit le texte ; la question est celle des diagrammes : TikZ modifiable (un
  traducteur de plus, ADR à écrire) ou figure PDF/SVG. Vérifier d'abord qui le demande.
- [ ] **Entrée `.tex`** : à étudier. Pandoc lit LaTeX, mais `\input`, `\include` et les images désignent des fichiers du
  disque, et les macros peuvent faire exploser le texte : une ligne du tableau Sécurité d'AGENTS.md est nécessaire avant
  tout code. TikZ ne serait pas converti. Vérifier la frontière avec la règle 1 (nous n'apporterions rien au-delà de
  Pandoc si le document n'a pas de diagramme Mermaid ou PlantUML).

### PowerPoint : que manque-t-il ? (question du mainteneur, 2026-12-30)

Déjà noté ailleurs dans ce fichier, à traiter dans cet ordre proposé :

1. **Tout le Markdown dans le `.pptx`** : fait partout (ADR 0019), reste à publier hors du site. Petits
   restes : un diagramme dans une cellule de tableau y reste en code ; le texte de remplacement d'une image est son nom de
   fichier (Pandoc) ; un tableau court sous une ligne de texte laisse un blanc entre les deux (zones fixes du gabarit).
2. **SmartArt et graphiques natifs** dans le `.pptx` (§3, point E).
3. **« Copier » pour PowerPoint** depuis le site (« Autres idées » ci-dessous).
4. **Modèle PowerPoint de l'entreprise** : nouveau, à cadrer avec ADR 0019 (Pandoc accepte un `--reference-doc` en `.pptx`).
5. **Add-in PowerPoint** (« Autres idées » ci-dessous), après l'add-in Word.

### Autres idées

- **Notes de fin et champs de document** (relevé le 2026-12-17, ADR 0021 « Options écartées ») : Pandoc n'écrit que
  des notes de bas de page ; des notes de fin voudraient `word/endnotes.xml`, hors de la règle 7. Champs `TITLE`,
  `AUTHOR`, `DATE` dans l'en-tête : `DATE` donne la date du jour, `AUTHOR` s'affiche faux dans LibreOffice sans cache.
  Seulement si un usage le demande.
- **Gros diagrammes** (24 à 318 nœuds dans le corpus) : page de taille personnalisée par saut de
  section, seuil refusé explicitement, ou découpage du graphe. Jamais tranché. Le mécanisme de section
  existe déjà pour les tableaux en paysage (ADR 0005).
- **« Copier pour Word »** : reste la copie du document entier dans VS Code (le HTML de Pandoc, comme le site ; mettre alors la
  logique AST du site dans `packages/clipboard`), et l'essai sous Word pour Mac et Word en ligne.
- [ ] **« Copier » pour PowerPoint et LibreOffice** (demande du mainteneur, 2026-12-18) : le site n'offre la
  copie que pour `.docx`, car seul Word refait des formes à partir du VML collé en HTML. À tester d'abord :
  le collage de ce HTML dans PowerPoint (diapositive) et dans LibreOffice Writer et Impress. Le VML
  survit-il ? Sinon, quelle forme de presse-papiers chacun accepte-t-il comme formes modifiables
  (format de dessin Office, ODF, SVG) ? Puis ajouter le bouton pour les formats où un collage natif
  fonctionne. Si un format ne garde pas les diagrammes, ne pas proposer de bouton qui les perd.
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
- **Aperçu en direct, décision à ne pas rouvrir** (mainteneur, 2026-12-11) : à densité 1, garder les retours à la ligne de Word,
  la netteté passe après ; ne pas revenir à CSS `zoom` ni à des tailles recalculées sans nouvelle décision.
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

### Assistants IA : Claude, ChatGPT, Gemini (étudié le 2026-12-25, engagé : point 0ter de l'ordre de travail)

Mesuré sur un document témoin (Claude Docs, export du 2026-12-25 : deux Mermaid, une équation, un tableau). Dans le `.docx`
de Claude, les deux diagrammes sont du **code source** (aucun dessin, aucune image) ; l'équation est native, le tableau aussi.
Son export Markdown garde les blocs `mermaid` : passé dans notre CLI, il donne des formes et des connecteurs attachés, et
depuis `equations.lua` (blocs ` ```math ` et ` ```latex `) une équation native (publié : cli 0.26.0).
Un seul essai, par le connecteur : le menu Export de l'interface, ChatGPT, Gemini et Copilot ne sont pas mesurés.

À savoir : le bac à sable de claude.ai a Pandoc 3.1.3, notre minimum exact (ne pas le relever sans y penser) ; celui de ChatGPT,
Pandoc 3.1.11.1 sans réseau, où `--sandbox` échoue (consigne dans `SKILL.md`). La skill y marche dans les deux.

- [ ] **« Fais-moi un Word » dans ChatGPT, restes** (essais du 2026-12-28 et du 2026-12-29) :
  - [ ] donner au `.odt` la même allure que le `.docx` ;
  - [ ] schéma `LR` à 6 pt et trop haut en `TD` pour tenir dans la page : à guider dans `SKILL.md` ou à corriger dans le moteur ;
  - [ ] l'aperçu de ChatGPT laisse un blanc à la place des formes : chercher si un repli dans le `.docx` l'éviterait ;
  - [ ] refaire l'essai sur un compte gratuit neutre, sans historique, avant toute communication (sans compte, il ne joint pas de
        fichier) ;
  - [ ] archive `md2nativedocx-skill.zip` : l'essayer par le bouton d'envoi de claude.ai (seul le plugin y a été essayé).
- **Copie des réponses** (ChatGPT, Claude, Gemini, Copilot) : lues au collage partout. Reste perdu chez Copilot : une formule en
  ligne d'une seule lettre, copiée `(n)`, et le langage d'un code autre que Mermaid ou PlantUML.
- [ ] **Taille d'un seul schéma** : au second essai, Claude a encore modifié le `.docx` à la main, pour un camembert moins haut que
      les autres schémas et des libellés plus grands. `MD2NATIVEDOCX_MAX_DRAWING_CY` vaut pour tous les schémas à la fois :
      étudier une hauteur par schéma, écrite dans le Markdown.
- [ ] **Exports par défaut des assistants** : à mesurer dans le banc séparé, avec son évaluateur, avant toute communication ;
      aucun concurrent nommé en public.
- Écarté pour l'instant : MCP distant (service à opérer, le document quitterait l'ordinateur : voir ci-dessous) ; Gemini (MCP
  personnalisé réservé aux États-Unis, en anglais, compte personnel) ; Google Workspace, Copilot, n8n, Make, Zapier et
  Power Automate, tant que personne ne les demande.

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
  - **demandes du 2026-12-18** : plus de « jus » sur le site (animations, effets de verre, sans nuire à
    `prefers-reduced-motion` ni au contraste) ; README de l'extension : la liste complète des fonctions, interface comprise, et
    de même pour chaque produit livré ; angle du mainteneur : l'extension « apporte le `.docx` à VS Code » ;
  - **PDF et impression, restes** (ADR 0022) : essai à la main dans Chrome, Firefox et Safari ; images SVG et `data:` ; la
    description écrite deux fois quand une image laissée de côté a une légende ; table des matières, en-tête et pied dans le
    PDF ; « Imprimer » dans VS Code (§C) ; **bug** : une étiquette de lien en bord de diagramme (boucle à droite, exemple arabe
    de l'accueil) dépasse du cadre, coupée par la marge du papier (voir aussi dans Word) ; `.dotx` si quelqu'un le demande ;
    `.doc`, `.rtf` et `.docm` restent écartés ;
  - options de page et de typographie (le gabarit se construit déjà dans le navigateur depuis le 2026-12-17,
    `referencePackage.mjs` : reste l'interface), tableaux en paysage (le filtre lit `os.getenv`, absent de `pandoc.wasm` : passer
    par des métadonnées Pandoc, ce qui servirait aussi le CLI) ;
  - images du Markdown, restes : SVG ; « Copier pour Word » dans VS Code (lecture du disque à encadrer, ADR 0022 §D) ; une photo
    tournée par EXIF y prend sa largeur sur le côté non tourné ; dépôt d'un dossier à essayer dans Firefox et Safari ;
  - `.pptx` : le moteur attend `pandoc.wasm` alors que le deck s'en passe (un diagramme seul pourrait
    partir sans les 17 Mo) ;
  - avertissements du moteur en anglais seulement, même sur la page en français ;
  - la sélection des blocs de diagramme existe en Lua et en JS (`diagram-blocks.mjs`) : n'en garder qu'une
    si le CLI passe un jour par l'AST JSON.
- **Conformité, restes** : le hook gitleaks n'est pas installé d'office dans un Codespace (installer gitleaks et
  lancer `npm run hooks:install` depuis `.devcontainer/setup.sh` touche `.devcontainer/`, donc escalade).
- **draw.io** : voir l'ordre de travail, point 8. SVG par diagramme en complément ; VSDX seulement sur demande.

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

- **Encadrés** (lot A, livré le 2026-12-08), restes :
  - [ ] vrais clics dans Word : changer le style depuis Création de tableau, et collage par l'add-in ;
  - [ ] LibreOffice, `.odt` : un diagramme dans un encadré qui passe à la page suivante y laisse un blanc au-
        dessus de lui (seul sur sa page, rendu correct) ; à isoler avant de le signaler ;
  - [ ] ajouter un encadré au corpus visuel (`test-corpus/visual/fixtures`), donc une baseline à valider.
- **Légendes et renvois** (lot A, livré le 2026-12-08), restes :
  - [ ] vrais clics dans un Word en français : Insérer une légende « Tableau » continue-t-elle notre
        numérotation, Insérer un renvoi propose-t-il nos légendes ;
  - [ ] renvois aux sections (`@sec:x`) et aux équations (`@eq:x`) : non traités, laissés tels quels ;
  - [ ] `w:tblCaption` (texte de remplacement du tableau, tiré par Pandoc de la légende) n'a pas le numéro,
        qui est dans un champ ;
- **Citations et bibliographie** (lot A, livré le 2026-12-08), restes :
  - [ ] VS Code : réglages `md2nativedocx.citations.bibliography` / `.csl` (aujourd'hui, hors sandbox, le
        document lit ce qu'il nomme ; sous sandbox, seules les `references:` de l'en-tête) ;
  - [ ] site : un `.bib` déposé avec le `.md`, comme les images (§4, « Convertisseur navigateur, restes ») ;
  - [ ] MCP : un paramètre de bibliographie (un fichier sous la racine) serait une nouvelle lecture de fichier
        demandée par la requête : à décider avant de l'ajouter ;
  - [ ] retour en Markdown : une bibliographie de Pandoc revient en texte, ses appels aussi (pas de champ
        Zotero ni de source Word à relire) ;
  - [ ] vraies citations de Word (`CITATION`, sources `customXml`) : hors de la liste de la règle 7, à ne
        proposer que si un usage le demande.
- **Commentaires et révisions depuis CriticMarkup** (lot B, livré le 2026-12-08), restes :
  - [ ] `.odt` : le texte d'une suppression perd sa mise en forme dans sa région ; vrais clics dans LibreOffice (Gérer les
        modifications, une à une) ;
  - [ ] Pandoc 3.1.3 (le minimum) écrit `w:annotationRef` dans le `w:rPr` des commentaires, erreur de schéma que Word accepte ;
        corrigé en amont, tombera si le minimum monte ;
  - [ ] Pandoc numérote `w:ins` et `w:del` chacun depuis 1 (même `w:id` pour un ajout et une suppression) ;
        Word et le validateur l'acceptent, à surveiller ;
  - [ ] vrais clics : volet Révisions, accepter une à une, répondre à un commentaire ; et collage par l'add-in (Office.js
        insère-t-il les révisions ?).
- [ ] **Tables des figures et des tableaux** (`lof`, `lot`, ADR 0021 partie A, livrées) : site et aperçu (liste en texte, à voir) ;
      corpus visuel.
- **En-têtes et pieds de page sans gabarit** (ADR 0021 partie B, livrés en `.docx`), restes :
  - [ ] réglages de mise en page sur le site (format, marges, polices… : le constructeur de gabarit y tourne
        désormais, reste l'interface) ; réglages d'en-tête dans l'extension (aujourd'hui l'en-tête YAML seul) ;
  - [ ] `.odt` : `reference.odt` construit par document (styles de page, `text:page-number`, `text:page-count`),
        page de titre comprise ; aujourd'hui un avertissement ;
  - [ ] `test:word-pagination` étendu (en-tête sur chaque page, « page X sur Y », page de titre) ; LibreOffice en
        paysage garde les positions du portrait (`w:ptab` lu comme une tabulation) : à revoir si un usage le demande.
- [ ] **Cases à cocher** des listes de tâches : aujourd'hui des glyphes ☐/☒ (`postprocess.mjs`, police).
      De vraies cases cliquables seraient des contrôles de contenu (`w14:checkbox`) : réécriture de
      `document.xml` hors de la liste de la règle 7, donc escalade ; à proposer seulement si un usage le
      demande.
- Déjà notés ailleurs : numérotation automatique des titres et styles de tableau (§4, Phase 8 lot 6),
  gros diagrammes (§4).

### 5.2 Word → Markdown hors de l'add-in

Le moteur (`packages/cli/src/word/word-markdown.mjs`, paliers 1 et 2, ADR 0014 §A) sert l'add-in, le CLI,
VS Code et le site.

- **« Coller du Word en Markdown »** (livré le 2026-12-13, ADR 0014 §D), restes :
  - [ ] Word pour Mac et Word sur le web : leur HTML n'a pas été vu ;
  - [ ] une image collée pourrait venir en fichier, comme par §C : le presse-papiers d'un navigateur n'en donne que le nom ;
- **Images** (ADR 0014 §C, livrées dans le CLI, VS Code et le site), restes :
  - [ ] une image sans légende numérotée perd la largeur choisie dans Word (le Markdown de GitHub n'en a pas) ;
  - [ ] fusion (`--merge-into`) : une image ajoutée dans Word est signalée, pas reprise ;
  - [ ] légende faite par Word (Insérer une légende) : Pandoc 3.14 en retire « Figure 1 » et laisse « : texte ».
- **Commentaires et révisions → CriticMarkup** (livrés le 2026-12-08), restes :
  - [ ] auteur des commentaires perdu (CriticMarkup n'en a pas) : une convention (`{>> Ana : … <<}`) à
        décider si un relecteur à plusieurs voix le demande ;
  - [ ] vrais clics : Copier en Markdown sur une sélection qui coupe un commentaire, Markdown en direct d'un
        document en suivi des modifications (`live-map.mjs` retrouve-t-il ses lignes ?).
- [ ] **Encadrés au retour** : vrais clics après un collage par l'add-in (les id de style restent-ils `CalloutNote` dans un document
      qui a déjà un style de ce nom ?).

### 5.3 Là où l'on écrit du Markdown (points d'entrée)

- [ ] **Formats d'entrée** (demandé par le mainteneur le 2026-12-15). Une seule liste par moteur :
      `packages/cli/src/inputFiles.mjs` (CLI, `convert()`, export `.pptx`, `--merge-into`, donc MCP et VS Code),
      `mermaidBlocks.ts` (menus, CodeLens, aperçu de VS Code), `diagram-input.mjs` et l'`accept` du site.
  - [ ] essai réel dans VS Code du lot 1 (menus sur un `.puml`, activation sur un `.Rmd` sans l'extension R) ;
  - [ ] **`.ipynb`** (notebooks Jupyter) : Pandoc le lit ; cellules Markdown et blocs Mermaid, sorties de code à
        décider (gardées, retirées, signalées). Répond au manque « Python » du
        [carnet d'idées](docs/specs/carnet-idees-produit.md). Essai sur de vrais notebooks avant de le promettre.
  - [ ] **`.mdx`** (Markdown + JSX : Docusaurus, Next.js) : Pandoc ne lit pas le JSX ; composants retirés et
        signalés un par un, `import`/`export` ignorés. Beaucoup de sites de documentation ; essai sur une vraie
        documentation Docusaurus d'abord.
  - [ ] **`.csv` et `.tsv` → tableau Word** (question du mainteneur, 2026-12-18 ; proposé en premier) : Pandoc les
        lit (`-f csv`, `-f tsv`) et en fait un tableau, que la chaîne écrit comme tout tableau. Ajouter les
        extensions aux trois listes ci-dessus et à l'`accept` du site. À éprouver : séparateur `;` des Excel
        français (Pandoc ne lit que la virgule en `csv` : le détecter et le dire, ou le convertir avant), encodage
        (UTF-8 avec ou sans BOM, Windows-1252 d'un vieil Excel), très gros fichiers (plafond de taille à fixer).
  - [ ] **`.json` → Word** (question du mainteneur, 2026-12-18, sens à préciser) : Pandoc ne lit en JSON que son
        propre AST, pas un JSON quelconque. Proposé : ouvrir un `.json` comme le diagramme PlantUML `@startjson`
        déjà dessiné (structure en formes Word), donc un fichier d'un seul diagramme comme `.puml`. Un tableau
        d'objets → tableau Word demanderait notre propre lecteur (que faire des objets imbriqués ?) : seulement
        si quelqu'un le demande.
- **Plugin Obsidian** (au catalogue depuis le 2026-12-27), restes :
  - [ ] `[[#titre]]` de la même note en vrai renvoi Word plutôt qu'en texte ;
  - [ ] images WebP et AVIF (écartées pour l'instant : Word ne les affiche pas partout) ;
  - [ ] mobile (`isDesktopOnly` tant que non essayé) ;
  - [ ] « Copier pour Word » depuis Obsidian (la forme presse-papiers existe déjà dans le moteur) ;
- [ ] **GitHub Action** : générer le `.docx` (et l'`.odt`) d'une doc à chaque release ou PR, mince
      couche sur le CLI (`npx md2nativedocx`), Pandoc épinglé. À faire avec `--fail-on-warning` (§4) si le
      premier pipeline le demande.
- Déjà notés ailleurs : `.mcpb` pour Claude Desktop (ordre de travail, point 0), MCP distant (§4,
  service à opérer), add-in PowerPoint (§4), Quarto (§2bis),
  Google Docs (`docs/specs/cahier_des_charges_google_slides.md`).

### 5.4 L'aller-retour complet (V3)

- [ ] **Fusion des retouches faites dans Word** (ADR 0015, `--merge-into` et comparaison dans VS Code, livrée), restes : identité
      stable pour séquence, classes, états et ER (en tête de ce fichier) ; tableaux tracés avec des espaces (*simple*,
      *multiline*), signalés.
