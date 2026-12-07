# TODO — `md2nativedocx`

> Backlog des items **réellement ouverts**, revérifié contre le code et l'historique le 2026-11-19.
> Rien de terminé ici : un item fini sort du fichier (son détail va dans le message de commit, ou dans
> `docs/history/TODO_ARCHIVE.md` s'il mérite un récit). L'ancien `TODO.md` complet (1 500 lignes, tous
> les chantiers fermés) est recopié en fin de `docs/history/TODO_ARCHIVE.md`.
>
> État du produit : `HANDOVER.md`. Ce que devient chaque type Mermaid : `docs/coverage.md`. Règles et
> escalades : `AGENTS.md`. Suite du produit (V2 moteur, V3 aller-retour) : `docs/specs/01-…`, `03-…`,
> `04-…` et `docs/adr/0012-evolution-by-extraction.md` ; phases au §11 du cahier des charges.
> **Priorité depuis le 2026-11-13 : la robustesse (§R ci-dessous)**, après l'incident `flux_arcs`
> sur la 0.8.0 publiée ; R1 à R3 sont faits, reste R4 (gabarit Word). La cible LibreOffice / ODF (§0,
> `docs/specs/05-libreoffice-odf-spec.md`) reprend ensuite. Les numéros de section existants ne bougent pas : d'autres documents les citent.

---

## Ordre de travail (validé par le mainteneur le 2026-11-20)

Le produit est complet pour son usage principal (Markdown + Mermaid/PlantUML → Word éditable) et
publié partout (npm, Marketplace, Open VSX, MCP). Ce qui limite le projet aujourd'hui, ce n'est plus la
couverture mais la fiabilité dans un vrai Word et le nombre d'utilisateurs. Le chantier robustesse
(§R) est clos. D'où cet ordre :

1. ~~**Ménage de la vitrine**~~ (fait le 2026-11-20) : releases GitHub 0.8.3 à 0.13.0 créées depuis le
   CHANGELOG (étape ajoutée à la procédure de release, `HANDOVER.md`), Discussions activées, Dependabot
   #39 mergé.
2. ~~**Convertisseur dans le navigateur**~~ (fait le 2026-11-20 : `packages/web`, publié sur GitHub Pages
   par `.github/workflows/pages.yml` ; spike : `docs/adr/spikes/spike-browser-converter/spike.md`).
   Décisions du mainteneur du même jour : héberger `pandoc.wasm`, ZIP et WASI écrits par le projet. Le
   post-traitement du CLI travaille désormais sur un paquet en mémoire (`docxPackage.mjs`). Restes, §4
   « Convertisseur navigateur ».
3. ~~**Documents de conformité à jour**~~ (fait le 2026-11-20) : `docs/compliance/*` et `SECURITY.md`
   réécrits (canaux, licences par canal, flux réseau, CI, MCP, `.odt`/`.pptx`, PlantUML, OIDC). Trouvé au
   passage et corrigé : le `.vsix` et la page web embarquaient du code MIT sans ses notices ; elles sont
   désormais générées au build (`scripts/third-party-licenses.mjs`). Restes, §4 « Conformité, restes ».
0. **Add-in Word, lot 1** (décision du mainteneur le 2026-12-04, passe devant le reste) : l'add-in livrable
   avec ce qui existe, selon `docs/specs/UX_SPEC.md` Partie 2 (réécrite le même jour) : ruban final,
   volet refait (états, textes, bilan, thème de Word), icônes, vérification par de vrais clics dans Word.
   Décisions D1 à D9 de la spec (§2.14) tranchées le 2026-12-04 ; icônes : C sur le ruban, A et B en
   réglage du volet (D9). **Construits le 2026-12-04** : ruban final (`manifest.xml`, harnais des spikes
   à part dans `manifest-spikes.xml`), icônes C aux huit tailles (`scripts/build-icons.mjs`), volet à
   trois vues (`src/pane.*`) avec réglages et apparence. **Vérifié par de vrais clics dans Word le
   2026-12-04** (Word 16.0.20625, Windows) : icônes C affichées sur le ruban ; collage (titre, tableau,
   flowchart en formes, graphique, SmartArt) et bilan ; un seul Ctrl+Z annule un collage ; le volet se
   recharge quand un autre bouton l'ouvre ; « Ouvrir » crée un nouveau document ; presse-papiers vide,
   document protégé, curseur dans un en-tête ; collage dans une cellule de tableau ; « Copier les détails
   techniques ». Corrigé en route : le serveur de dev servait les images en `no-store` (Word les
   télécharge mais ne les affiche pas ; GitHub Pages sert `max-age=600`) ; le bouton du ruban n'ouvre
   presque jamais le volet avec le focus, d'où une carte qui demande un clic sur le bouton du volet (D4,
   §2.10) ; protection et en-tête arrivent en `GeneralException`, reconnus par `protectionType` et
   `parentBody.type` ; plus de bouton Coller en double dans la carte ; un diagramme collé dans une cellule
   de tableau en débordait (largeur de la section) : il prend la cellule moins ses marges, vérifié dans Word
   (cellule de 226,8 pt, dessin de 219,8 pt) ; « Ouvrir » donnait un document en anglais (États-Unis) : il
   prend la langue d'édition de Word (`Office.context.contentLanguage`) sauf `lang:` dans le Markdown,
   vérifié dans Word (Français (France), 1036) ; même règle pour le site (langue du navigateur, champ
   « Langue du document ») et l'extension (langue de VS Code, réglage `md2nativedocx.document.language`), le
   CLI restant en `en-US` pour la reproductibilité (`--lang`, `MD2NATIVEDOCX_LANG`) ; une étiquette sans pays
   est complétée (`zh` lu en anglais par Word), décidé et fait le 2026-12-05. En route : **Word ne soulignait aucune faute dans aucun
   `.docx` du projet** (CLI, extension, site, add-in), car Pandoc écrit `w:proofState` « clean » dans
   `settings.xml` ; `postProcessPackage` l'enlève (`withoutProofState`), vérifié dans Word (0 faute avec,
   1 sans) et au validateur Open XML (mêmes 13 erreurs connues de Pandoc). Trouvé le 2026-12-05 par de vrais
   clics : **un collage dans un document français donnait un tableau et des SmartArt en anglais** (Word
   intègre au style de tableau importé la langue par défaut du paquet, `en-US`, et les SmartArt la
   recevaient aussi) ; le volet convertit désormais un collage dans la langue du document de destination
   (style par défaut, sinon `w:docDefaults`, lus par `getOoxml()` : `destination-language.mjs`, option
   `destinationLang` du moteur, qui l'emporte sur `lang:` du Markdown comme le texte collé prend les styles de
   la destination), vérifié dans Word (document français : tout en 1036 ; document anglais (R.-U.) dans un Word
   français : tout en 2057). La recherche de Word (Alt+Q) ne trouve pas les boutons d'un add-in chargé en mode
   développeur (même vérification). Même jour, **texte de remplacement sur chaque diagramme** (accord du
   mainteneur) : le vérificateur d'accessibilité de Word signalait « Texte de remplacement manquant » sur
   chaque SmartArt, graphique et dessin, dans tous les canaux ; `renderDiagram()` écrit désormais `descr`
   (et `title`) sur chaque `wp:docPr` : `accDescr`/`accTitle` de Mermaid s'il y en a, sinon le titre et les
   libellés dans l'ordre du dessin (`translator/alt-text.ts`). Vérifié dans Word : plus aucun signalement
   (collage par l'add-in) ; le texte se lit dans « Texte de remplacement » de chaque objet. Le `.odt` porte le
   même texte en `svg:title`/`svg:desc` du `draw:g` (2026-12-05 ; validateur ODF sans erreur, relu par
   LibreOffice comme titre et description du groupe). Le `.pptx` aussi (même jour) : les formes du
   diagramme forment un groupe qui porte le texte, vérifié dans PowerPoint (titre et description du groupe,
   connecteurs toujours attachés après un déplacement, un enregistrement et une réouverture). Vu en
   route et corrigé le même jour : le `title:` de frontmatter d'un diagramme arrivait en bas de la
   diapositive comme note ; il titre désormais la diapositive, ou passe sous le titre Markdown quand il
   en diffère (vérifié dans PowerPoint). **Reste :**
   - **aller-retour Word → Markdown livré avec l'add-in** (souhait du mainteneur, 2026-12-05 : le lot 2 de
     `UX_SPEC.md` §2.13 passe dans la première version publique). Limites de sécurité décidées le même jour,
     sur délégation : ADR 0014 (demander au-delà de 50 Mo, refuser au-delà de 200 Mo, pas de DTD, liens
     dangereux et HTML brut écartés, rien de silencieux). **Palier 1, moteur fait** (même jour) :
     `packages/web/src/word-markdown.mjs`, flat OPC → archive stockée → `pandoc.wasm` → GFM, essayé
     avec le vrai `pandoc.wasm` sur un `.docx` du CLI (titres, listes imbriquées, tableau, note, liens ;
     ~10 s à la première conversion, 0,2 à 0,7 s ensuite). **Volet fait** (même jour) : « Copier en
     Markdown » sur le ruban et au clic droit d'une sélection (`ContextMenuText`, D5), qui ouvrent le volet
     sur `?action=copy` ; conversion dans le worker du convertisseur (message `to-markdown`, même
     `pandoc.wasm`) ; bilan « Copié. » avec une note par sorte d'élément non gardé tel quel (liens sans
     cible, images, dessins) ; au-delà de 50 Mo « Convertir quand même », au-delà de 200 Mo ou contenu
     refusé, la raison et rien d'autre ; presse-papiers refusé : le Markdown affiché sélectionné, pour un
     Ctrl+C ; six langues ; icône « Copier » (deux feuilles) aux trois styles. **Essai sur le flat OPC d'un
     vrai Word** (`Range.WordOpenXML` par COM, même forme que `getOoxml()`, Word 16.0.20625) : le `.docx` du
     test de fumée, plus un lien `javascript:`, un lien https et une image ajoutés dans Word ; tout est
     rendu ou compté, mais **Word avait réécrit nos zones de dessin en VML** (`w:pict`/`v:group`, document en
     mode de compatibilité) et le flowchart et la séquence disparaissaient sans trace : corrigé, un `w:pict`
     sans image donne aussi `[drawing: …]` (3d987f1). **Vrais clics dans Word** (même jour, 16.0.20625) :
     ruban et clic droit ouvrent le volet, qui demande un second clic (Word refuse l'écriture du
     presse-papiers à l'ouverture du volet), puis « Copié. » et la note des 5 dessins. Deux pertes
     silencieuses trouvées et corrigées : le paragraphe « Titre » de Word disparaissait (Pandoc en fait la
     métadonnée `title`, que `gfm` sans `standalone` jette ; il revient en front matter YAML, seuls
     title/subtitle/author/date/abstract) ; le dernier paragraphe d'une sélection tirée à la souris perdait
     sa puce ou son niveau de titre (Word ne donne pas ses propriétés sans sa marque de paragraphe ; le
     volet lit alors jusqu'à la marque). Constats : Word a désormais son propre « Copier en tant que
     Markdown » au clic droit (grisé sur ce poste), juste sous « Copier », alors que le nôtre est en bas du
     menu : le nôtre s'appelle désormais « md2nativedocx : Copier en Markdown » (décision du 2026-12-05 ; « avec
     les diagrammes » attendra le palier 2, quand ils redeviendront du Mermaid), vu en vrais clics le 2026-12-06 (en bas du menu, copie du premier clic) ; le groupe Markdown arrive en fin d'onglet Accueil, après
     Compléments, pas après « Coller » comme le prévoit `UX_SPEC.md` §2.3 (un groupe d'add-in dans un onglet
     natif n'est pas positionnable par le manifeste XML). **Au-delà de 50 Mo
     en vrais clics** (2026-12-06, Word 16.0.20625 : six images de bruit distinctes, 55 Mo de flat OPC ; Word
     partage une image copiée, d'où des images distinctes) : la carte « La sélection fait 55 Mo… », le Markdown en
     direct qui se retire, puis « Convertir quand même » → « Copié. » et les notes images et tableau. Reste du
     palier 1, sans moyen de le provoquer depuis Word : permission d'écriture refusée (Word l'accorde depuis le
     *shared runtime*), au-delà de 200 Mo (même chemin que 50 Mo, autre seuil, couvert par les tests) et contenu
     refusé (`<!DOCTYPE`, nom de partie : Word ne les écrit pas ; couverts par les tests) ; ~~la table des matières
     d'un document Word sort en liens imbriqués~~ (corrigé le 2026-12-05 : chaque `PAGEREF` du champ `TOC`
     devenait un lien sur le numéro de page, dans le lien de l'entrée quand la table a `\h` ; les entrées
     deviennent une liste à puces imbriquée par niveau `toc N`, un lien vers le titre chacune, sans numéro
     de page : `packages/web/src/word-toc.mjs` ; vrais clics dans Word avec et sans `\h` ; recollée, la
     liste reste une liste de liens, pas un champ TOC) ; **Couper en Markdown** fait (2026-12-05, vrais clics : « Coupé. », presse-papiers, coupe
     annulable par Ctrl+Z, même résultat que le Couper de Word, document protégé dit « Copié, mais… ») ;
     ~~**perte silencieuse trouvée le 2026-12-05** : un tableau dont une cellule a plusieurs paragraphes,
     une liste, un saut de ligne ou un tableau imbriqué sortait en `[TABLE]`, tout son contenu perdu sans
     note~~ (corrigé le 2026-12-06 : chaque cellule ramenée à une ligne, parties séparées par « ; », le
     tableau compté et dit dans les notes ; `packages/web/src/word-table-cells.mjs`, `UX_SPEC.md` §2.3
     *Tableaux* ; vérifié avec Pandoc 3.1.3 sur un `.docx` enregistré par Word 16.0.20625 : `[TABLE]` avant,
     tableau après ; note du volet et Copier au ruban et au clic droit revus en vrais clics le 2026-12-06. Une
     table sans « Ligne d'en-tête » cochée sort avec un en-tête vide : fidèle, GFM en exige un ; cochée, comme
     par défaut avec Insertion > Tableau, la première ligne est l'en-tête) ;
     **Enregistrer en .md…** fait (2026-12-05, vrais clics : boîte « Enregistrer sous » de Windows, nom
     du document en `.md`, annulation sans fichier) ; reste à l'essayer sur Word pour Mac et Word sur le
     web (repli téléchargement, puis Markdown à copier à la main). **Palier 2** : nos diagrammes redeviennent du Mermaid au lieu de
     `[drawing: …]` : ~~SmartArt depuis ses données~~ (fait le 2026-12-06 : `packages/web/src/word-smartart.mjs`,
     `UX_SPEC.md` §2.3 ; les 8 mises en page, retouches dans Word comprises, vérifiées sur le `WordOpenXML` de
     Word 16.0.20625, et recollées elles redonnent le même SmartArt ; un arbre revient en `flowchart` dans son
     sens, pas en `mindmap`, qui ne redonnerait que la gauche-droite ; vu en vrais clics dans l'add-in le
     2026-12-06 : processus et arbre collés reviennent en `flowchart` dans « Tout copier » et le Markdown en direct), ~~graphiques~~ (fait le 2026-12-06 : `packages/web/src/word-chart.mjs`, `UX_SPEC.md` §2.3 ;
     `pie`, `xychart-beta`, `radar-beta` lus dans le cache de la partie graphique, pas dans le classeur, qui
     demanderait de décompresser ; données retouchées par « Modifier les données » vérifiées sur le
     `WordOpenXML` de Word 16.0.20625, et le Markdown reconverti redonne les mêmes graphiques ; reconnus par
     leur forme, donc ceux faits dans Word aussi ; vu en vrais clics dans l'add-in le 2026-12-06 : un `pie` collé
     revient en `pie`), ~~formes et
     connecteurs~~ (fait le 2026-12-06 : `packages/web/src/word-flowchart.mjs`, `UX_SPEC.md` §2.3, ADR 0014 ;
     un canevas dont chaque connecteur est attaché revient en `flowchart`, retouché ou non, lu dans le VML du mode
     de compatibilité, extrémités dans les règles `o:r` de `settings.xml`, comme dans le DrawingML ; id Mermaid
     dans `name`, §2bis ; les 33 flowcharts du corpus visuel reviennent, aucun autre type ; retouches faites par
     COM dans Word 16.0.20625 relues, Markdown reconverti stable, aussi collé dans un document récent ; reste à
     le voir en vrais clics, et à y attacher un nouveau connecteur à la main : `BeginConnect` refuse par COM,
     « type incompatible », en PowerShell comme en VBScript ; vu au passage : un stade revient en arrondi, car
     `PRST_BY_SHAPE` annonce « roundRect with max adj » mais n'écrit aucun `adj`, si bien que Word dessine un
     rectangle à coins de 1/6 et non la pilule de Mermaid ; écrire `adj` 50000 corrigerait le dessin et
     distinguerait stade et arrondi au retour, mais change le rendu : round Word et baselines). **Palier 3** : images et formes étrangères, aujourd'hui
     `[image: …]` / `[drawing: …]` avec leur texte de remplacement ; mieux si un usage le demande ;
   - ~~**raccourcis clavier** (lot 3)~~ (fait le 2026-12-05, branche `feat/word-addin-shared-runtime`, vrais
     clics et vrais appuis dans Word 16.0.20625 ; détail : `UX_SPEC.md` §2.13, lot 3) : le volet est la page
     du *shared runtime*, chaque bouton, le clic droit et Ctrl+Maj+Alt+V/C/X y sont des commandes ; Coller,
     Copier et le clic droit marchent désormais du premier clic. Ctrl+Maj+Alt+V gardé malgré « Insertion
     automatique » (décision du mainteneur, `UX_SPEC.md` D10). Reste : le nom des actions dans la boîte de
     conflit d'Office est en anglais (« Paste Markdown ») ; les traduire par `ResourcesUrl` de
     `ExtendedOverrides`, dont la page Microsoft ne précise pas la forme par langue (à essayer en vrai) ;
     raccourcis sur Mac (`Ctrl` ou `Command` ?) et Word sur le web, à essayer ;
   - **Markdown en direct dans le volet** (`UX_SPEC.md` D11, fait le 2026-12-05, vrais clics dans Word
     16.0.20625) : tout le document en Markdown à côté de la page, la ligne du curseur marquée, un clic sur
     une ligne amène Word au paragraphe, refait pendant la frappe. **Document long mesuré** (même jour,
     53 pages, 1 650 paragraphes, 1 Mo de flat OPC) : Word se figeait ~1,4 s à chaque mise à jour, soit
     toutes les ~2 s en tapant par à-coups (`getOoxml()` ~0,45 s, texte des paragraphes ~0,85 s) et les
     conversions (~1,7 s) s'empilaient dans le worker ; corrigé : texte des paragraphes lu dans le flat OPC
     par le worker (`word-paragraphs.mjs`, mêmes paragraphes que Word sur table des matières, zone de texte,
     tableau imbriqué, note, contrôle de contenu, champ), une mise à jour à la fois, attente d'au moins
     quatre fois la dernière lecture ; revérifié en vraie frappe au milieu et en fin de document : aucun
     gel pendant la frappe, un seul de ~0,4 s à l'arrêt. Reste : Word pour Mac et Word sur le web
     (`onParagraphChanged` y existe-t-il ?) ; un paragraphe que Pandoc réécrit au point de ne plus être
     retrouvé prend la ligne du précédent (`live-map.mjs`) ;
   - **décision du mainteneur : style SmartArt par défaut et vérificateur d'accessibilité** (vu le 2026-12-06,
     Word 16.0.20625) : après un collage, la barre d'état de Word dit « Accessibilité : consultez nos
     recommandations », « Contraste de texte dur à lire » sur chaque SmartArt en style « colorful » (texte blanc
     sur orange `accent2` ou bleu clair `accent5` du thème Office 2023, contraste ~3:1 pour 4,5:1 demandé sous
     18 pt). Ce n'est pas notre XML : un SmartArt fait dans Word, couleurs « Coloré - Couleurs vives », texte
     blanc 12 pt, inséré dans un document neuf, est signalé pareil (le vérificateur ne réanalyse pas tout de
     suite un objet modifié par COM : un « rien à signaler » après recoloriage était un faux négatif). Choix
     possibles : garder « colorful » (comme Word le propose) ; passer le défaut à un style d'une couleur foncée
     (`accent1` du thème, contraste élevé) ; ou garder la variété en ne prenant que des accents assez foncés ;
   - captures du ruban en thèmes Couleur et Noir à 100 et 150 % (le thème d'Office suit le compte : au
     mainteneur) ; recherche Alt+Q à revoir avec un add-in installé ; Word sur le web pour « Ouvrir » (D3) ;
   - un add-in chargé en mode développeur (registre) n'affiche son groupe qu'après un lancement depuis
     Accueil > Compléments, à chaque démarrage de Word : à revérifier avec un add-in installé par
     « Charger mon complément » ou par l'admin ;
   - **soumission à la boutique de Microsoft avancée du lot 3 au lot 1** (proposé et accepté le
     2026-12-05 : l'examen prend des semaines, les derniers réglages se finissent pendant). Fait : pages
     de confidentialité, de conditions d'utilisation et d'assistance en six langues
     (`packages/web/src/text-pages.mjs`), liées depuis le pied de chaque page. ~~URL publiques du
     manifeste~~ (fait le 2026-12-06 : `https://md2nativedocx.com/word/manifest.xml`, écrit par
     `npm run build:site -w packages/word-addin`, publié par `pages.yml`, déclaré valide par
     `office-addin-manifest validate`). Dossier de la fiche, textes en anglais et en français, notes pour
     l'équipe de validation : `docs/store/appsource.md`. Reste, **bloquant pour la validation** (politique
     1120 : partout où `SharedRuntime 1.1` existe) : essais dans Word sur le web (Edge, Firefox,
     Safari ; Chrome fait le 2026-12-07 sur la version publiée, collage et copie identiques, résultats et
     tableau trop étroit à trancher dans `docs/store/appsource.md`) et Word pour Mac, avec le volet refait le 2026-12-06 (une zone par sens, titres de zone au style
     des volets de Word, « Tout copier », « Enregistrer en .md… », mention « Lecture seule », UX_SPEC §2.4 ; vu
     dans Word 16.0.20625 le 2026-12-06, avec les icônes colorées du ruban) ; essai du manifeste publié chargé
     par « Charger mon complément » ; captures
     1280 × 720 ; compte Partner Center (au mainteneur) ;
   - ~~**mesure sans pistage**~~ (décision du mainteneur, 2026-12-05 : la promesse « aucun contact avec un
     autre site » est gardée ; fait le même jour) : sous chaque conversion du site et du volet de l'add-in,
     👍 / 👎 / « Signaler un problème » sont de simples liens vers un ticket GitHub prérempli
     (`packages/web/src/feedback-report.mjs` : types de diagrammes par `detectDiagramType`, ce qu'ils sont
     devenus, remarques, durée, versions core/commit/Pandoc, navigateur ou Word ; jamais le document), que
     la personne relit et envoie ou non. Les remarques peuvent citer le document : le ticket le dit
     au-dessus d'elles. Vérifié sur le site construit (navigateur sans interface) et, le 2026-12-05, par un
     vrai clic dans Word : le volet ouvre le ticket prérempli dans le navigateur par défaut (`openBrowserWindow`) ;
   - **site : MCP au même niveau que l'extension VS Code et l'add-in** (demande du mainteneur, 2026-12-05) :
     ~~page outil pour `@md2nativedocx/mcp`~~ (fait le 2026-12-05 : `mcp-server/`, `fr/serveur-mcp/`… en six
     langues, badge « Disponible sur npm » sur chaque page du convertisseur, dessin d'une conversation,
     configuration à coller ; la tuile npm « Serveur MCP » est remplacée par la page). ~~Skill~~ (fait le
     2026-12-05 : `plugin/skills/md2nativedocx/SKILL.md`, plugin Claude Code par
     `.claude-plugin/marketplace.json`, `npx skills add` pour les autres agents ; pages `skill/`,
     `command-line/` et `developers/` en six langues, sans badge sous le titre du convertisseur). Reste :
     un `.mcpb` pour Claude Desktop (pas encore construit, son badge viendra avec) ;
4. **Conformité syntaxique Mermaid 1:1** (§2, « Conformité Mermaid ») : **en pause depuis le
   2026-12-04** (rendements décroissants : 407/407 au différentiel ; les 17 pages restantes sont des types
   rares). Reprend après l'add-in, ou plus tôt si un retour d'usage montre une erreur de lecture.
5. **Retours d'usage réels** (§1) : les diagrammes PlantUML et Mermaid du mainteneur, et ceux des
   premiers utilisateurs. Tout ce qui en sort passe devant le reste de cette liste.
6. **PlantUML, types suivants sur les moteurs existants** (§2) : use case, component (puis deployment),
   mindmap / WBS ; ensuite object, gantt.
7. **draw.io dans les deux sens** (§4, décision du mainteneur le 2026-11-20) : sortie `.drawio` d'abord,
   import ensuite.
8. **ODF phase 2, mesure seulement** (§0) : convertir les formes déjà produites pour Word vers ODF sur
   trois types variés, puis décider. Ne pas étendre aux 28 types avant cette mesure.
9. **Entretien au fil de l'eau** (§2) : manuel, défaut `crossing-stress-bipartite`.

Au second plan, sans date : V2 moteur (§2bis, seulement les ▶), pistes SmartArt (§3), idées (§4).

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

- **Add-in Word (Phase 4) : repris le 2026-12-04** (ordre de travail, item 0 ; spec UX : `docs/specs/UX_SPEC.md` Partie 2). Spikes faits le 2026-12-02. Les
  4 spikes ont tourné dans le Word desktop local (harnais sur la branche `feat/word-addin-spikes`,
  compte rendu `docs/adr/spikes/spike-word-addin/spike.md`). Résultat : une *function command* n'a
  aucun accès au presse-papiers, donc Coller/Copier/Couper en MD passent par un volet ouvert par leur
  bouton (qui, lui, lit et écrit) ; `getOoxml()` est exploitable (styles à résoudre par leur nom) ;
  `insertOoxml` accepte les schémas du moteur en formes natives. Construction reprise : **Coller du MD**
  (volet `packages/word-addin/src/pane.*`, ex-`paste.*`, moteur du convertisseur web) insère tout le contenu, vérifié
  par COM dans Word le 2026-12-02 ; le clic réel dans le volet reste à vérifier. Restes connus :
  - ~~SmartArt au cadre fixe de 6 in~~ et ~~sections en colonnes~~ (faits le 2026-12-04) : un SmartArt plus
    large que la zone de texte est réduit, cadre et dessin pré-rendu ensemble (`renderDiagram`,
    `SmartArtGenerateOptions.drawingScale`), vu dans Word à 3 in de large
    (`test-corpus/word-verification/smartart-narrow.*`) ; en colonnes, la zone prend la colonne la plus
    étroite (`page-extent.mjs`, `PageSetup.textColumns`). L'appel `textColumns` reste à voir dans le vrai
    volet, avec le clic ;
  - Word avant WordApiDesktop 1.3 (Word sur le web) : pas de mise en page lisible, la taille par défaut
    du moteur (Letter) s'applique ;
  - ~~styles propres à Pandoc ajoutés au document collé~~ (fait le 2026-12-04,
    `destination-styles.mjs`) : texte, listes et cellules prennent le Normal du document, les légendes sa
    Légende (avec « paragraphe solidaire » gardé) ; `styles.xml` du collage perd Body Text et ses dérivés,
    qui revenaient sinon par les `next`/`basedOn` des titres et de Hyperlink. Mesuré par COM : 16 styles
    ajoutés à un document vierge avant, 11 après (restent ceux de Word et Source Code, coloration,
    Definition, Table) ; collé dans un document en Times 14, le texte est en Times 14. Reste : Word donne aux
    éléments de liste, en mise en forme directe, l'espacement qu'ils avaient dans la source (8 pt après au
    lieu de l'espacement du Normal du document ; 1,8 pt avant ce changement, via Compact). Le corriger
    demanderait de lire le Normal du document (`Word.Style.paragraphFormat`) : à faire seulement si ça gêne.
- **Annonces du convertisseur dans le navigateur, restes** (2026-12-05). Règle retenue : on corrige
  toujours un ancien post devenu faux (exactitude : il reste trouvable par recherche, lien ou épingle,
  mais ne notifie personne) ; on publie un nouveau message seulement pour une vraie nouveauté
  (visibilité), un seul par serveur ou communauté. Prochaine nouveauté qui le justifie : l'add-in Word.
  - Discord Mermaid : fait (#showcase : intro corrigée et réponse en bas du salon, qui cite l'ancien
    post ; #plugins : intro corrigée seulement, pas de second message le même jour) ;
  - Slack Write the Docs : un **nouveau message** dans #community-showcase (une réponse dans l'ancien fil
    n'est vue que de ceux qui le suivent) ; brouillon prêt, à envoyer par le mainteneur ;
  - LinkedIn : un nouveau post (français) ; brouillon prêt, à publier par le mainteneur.
- **Retours d'usage réels** (priorité 2 de l'ordre de travail). PlantUML : séquence, classes, états et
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
- [ ] ▶ **Pandoc comme contrat** : plage supportée testée en CI (`ci.yml`, revue humaine) ; post-traitement
      XML au lieu de regex là où ça renforce vraiment, en réutilisant `fast-xml-parser` déjà présent
      dans `packages/pptx` (nouvelle dépendance pour `cli` : escalade).
- [x] ▶ **Identité des objets** (prérequis du palier 2 de l'aller-retour, §0 ci-dessus ; spec 04 §5.2) :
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

- **Gros diagrammes** (24 à 318 nœuds dans le corpus) : page de taille personnalisée par saut de
  section, seuil refusé explicitement, ou découpage du graphe. Jamais tranché. Le mécanisme de section
  existe déjà pour les tableaux en paysage (ADR 0005).
- **« Copy as Word » (site et VS Code)** : spike le 2026-12-02, voie VML retenue, émetteur fait
  (`packages/clipboard`, résultats dans `docs/history/spike-copy-as-word-2026-12.md`). Bouton du
  site fait (« Copier pour Word » sous le téléchargement). Commande VS Code
  « Copier pour Word » par diagramme faite. Reste : la copie du document entier dans VS Code (le HTML de
  Pandoc, comme le site ; mettre alors la logique AST du site dans `packages/clipboard`), l'essai sous Word
  pour Mac et Word en ligne, et un vrai Chrome (vérifié en Chrome sans interface + collage CF_HTML).
- **« Paste Word as MD »** (site, VS Code) : le convertisseur existe désormais, celui de l'add-in
  (`packages/web/src/word-markdown.mjs`, ADR 0014) ; le partager quand ce chemin se fera. Le
  presse-papiers donne du HTML, pas du flat OPC : passer par Pandoc `html → gfm` avec le même nettoyage.
- **Add-in PowerPoint** (question du mainteneur, 2026-12-05) : faisable, le même manifeste peut viser Word
  et PowerPoint ; « Coller du Markdown » → diapositives natives par `insertSlidesFromBase64` et le `.pptx`
  que le projet sait déjà écrire. Spike d'abord pour un diagramme seul sur la diapositive en cours (l'API
  PowerPoint sait-elle attacher les connecteurs ?). Après l'add-in Word.
- **Add-in Outlook** : possible mais moins utile : l'API n'insère que du HTML, les diagrammes y seraient
  des images. Pas avant un besoin réel.
- **HTML** (question du mainteneur, 2026-12-05, sens à préciser) : en sortie, Pandoc écrit le HTML mais
  les diagrammes demanderaient un traducteur SVG (extension de périmètre, à décider) ; en entrée, Pandoc
  lit le HTML, ce serait surtout un point d'entrée de plus dans le CLI et le site.
- **Aperçu en direct sur le site** (demandé par le mainteneur le 2026-12-05, jugé faisable, en attente de
  son feu vert ; oublié de cette liste jusqu'au même soir) : un aperçu fidèle au document téléchargé et
  copiable, mis à jour pendant la frappe : HTML de Pandoc pour le texte, et pour les diagrammes un rendu
  SVG jumeau du convertisseur VML de « Copier pour Word » (`packages/clipboard`), depuis la même mise en
  page, pour que l'aperçu montre les formes que Word recevra.
- **Spike V3.0 — aller-retour Word** (`docs/specs/03-v3-human-editing-roundtrip-spec.md`) : générer
  quelques flowcharts et SmartArt, les retoucher dans un vrai Word, relever ce qui survit (ids,
  connecteurs, points SmartArt). Engagé le 2026-12-05 comme palier 2 de l'aller-retour de l'add-in
  (§0) : à faire avec l'identité des objets (§2bis). La lecture du contenu Word est encadrée par
  l'ADR 0014 (plus une escalade) ; un `.docx` ouvert depuis le disque suit son §B.
- **Provisioning Pandoc dans le CLI** : seule l'extension télécharge Pandoc ; le CLI exige Pandoc ≥ 3.1.3
  sur le `PATH`. À partager si le public CI/scripts le demande.
- **Contribuer à Pandoc en amont** : Pandoc est en Haskell, une PR ne serait pas un portage. Remonter
  d'abord un besoin précis sur leur suivi, si un jour il y en a un.
- **Phase 8, lot 6** (numérotation automatique des titres, styles de tableau) et **couleur de fond des
  sous-graphes** (toucherait l'API publique du core : escalade).
- **Contrôle de compatibilité Word au CLI en dev** (le CLI ne le lance que si
  `MD2NATIVEDOCX_OXML_VALIDATOR_DLL` est posé, ce que seule l'extension empaquetée fait ; sinon le journal dit
  `Not checked`) : coût d'un `dotnet build` par export, jamais tranché.
- **Aperçu dans VS Code (Phase 2.5 de `docs/specs/UX_SPEC.md`)** : jamais commencé ; lecture seule
  stricte si un jour. La V3 (§3.4 de la spec 03) envisage un éditeur visuel dans VS Code : si l'aperçu
  se fait, le construire comme composant réutilisable plutôt que spécifique à VS Code.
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
  - options de page et de typographie (`referenceDocBuilder` à passer sur `DocxPackage`, comme le
    post-traitement), tableaux en paysage (le filtre lit `os.getenv`, absent de `pandoc.wasm` : passer
    par des métadonnées Pandoc, ce qui servirait aussi le CLI) ;
  - images du Markdown (déposer les fichiers avec le `.md`, passés à `pandoc.wasm`) ;
  - `.pptx` : le moteur attend `pandoc.wasm` alors que le deck s'en passe (un diagramme seul pourrait
    partir sans les 17 Mo) ;
  - avertissements du moteur en anglais seulement, même sur la page en français ;
  - Pandoc 3.14 dans la page, 3.1.3 épinglé pour le CLI en CI : à rapprocher (§2bis « Pandoc comme contrat ») ;
  - la sélection des blocs de diagramme existe en Lua et en JS (`diagram-blocks.mjs`) : n'en garder qu'une
    si le CLI passe un jour par l'AST JSON.
- **Conformité, restes** : le hook gitleaks n'est pas installé d'office dans un Codespace (installer gitleaks et
  lancer `npm run hooks:install` depuis `.devcontainer/setup.sh` touche `.devcontainer/`, donc escalade).
- ~~**Mesure d'usage**~~ par compteurs : écartée par le mainteneur le 2026-12-05 (aucun compteur de visites) ;
  remplacée par le ticket GitHub prérempli que la personne envoie elle-même (ordre de travail, point 0).
- **draw.io, dans les deux sens : décidé par le mainteneur le 2026-11-20** (point 7 de l'ordre de
  travail ; extension du périmètre de la règle 1 accordée). Sortie `.drawio` par diagramme d'abord
  (depuis le modèle positionné, avant DrawingML), import `.drawio` → formes Word ensuite. L'import lit un
  fichier extérieur : avant d'écrire le lecteur, ajouter sa ligne au tableau de sécurité d'`AGENTS.md`
  (XXE, et plafonds de taille et de ratio pour le contenu compressé, deflate + base64, d'un `.drawio`),
  ce qui est une escalade à soumettre. SVG par diagramme en complément. VSDX seulement sur demande.

Écartées après discussion (2026-09-08), à rouvrir seulement sur un besoin concret : binaire compilé
par OS (coût récurrent de signature macOS/Windows), réécriture du moteur en Python (doublon sans
bénéfice ; le CLI npm donne déjà le découplage).
