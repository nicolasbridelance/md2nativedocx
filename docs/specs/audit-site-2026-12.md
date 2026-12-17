# Audit du site md2nativedocx.com (2026-12-16)

Audit de la page d'accueil et du site, fait à la demande du mainteneur : la page tient-elle la promesse de
[`VISION.md`](../../VISION.md), et où se situe-t-elle face aux meilleurs concurrents ? Mesures prises sur le site
en ligne (commit `1334cd6`), Chrome 1440 px et Lighthouse 12 (mobile et ordinateur). Rien n'est encore changé :
ce document sert à choisir.

## 1. En une phrase

Le site est **techniquement au niveau** (Lighthouse 100 partout sur ordinateur, sobre, privé, six langues, 90 pages
indexées), mais il **ne montre pas ce qui le rend unique** : la page vend un convertisseur Markdown → Word parmi
d'autres, alors que le moteur fait des objets Word natifs pour 43 types de diagrammes, l'aller-retour Word ⇄
Markdown, PowerPoint, LibreOffice et les agents IA. Le premier écran est une page blanche le temps de télécharger
le moteur, pendant que le concurrent le plus proche montre le diagramme tout de suite.

## 2. Les concurrents regardés

| | **mdtoword.org** | **markdowntoword.io** | **MermaidToWord.com** | **md2nativedocx** |
|---|---|---|---|---|
| Pourquoi lui | 1er lien de l'IA de Google sur « md docx » | cité par l'IA sur « md docx » | cité 1er sur « mermaid en formes natives » | |
| Titre | *Free Markdown to Word Converter* | *Free Online Markdown To Word Converter* | *Put your diagrams in Word — still editable.* | *Markdown vers Word, diagrammes compris* |
| Diagrammes | images (sa FAQ le dit) | « rendu automatique » des Mermaid (images) | **formes natives et connecteurs liés** pour 4 familles (organigramme, séquence, architecture, Gantt), image pour les autres ; source Mermaid gardée dans le .docx | formes natives, SmartArt, graphiques Word pour 32 types Mermaid + 11 PlantUML ; source gardée |
| Premier écran | éditeur + aperçu immédiat | éditeur + aperçu vide | **source + diagramme déjà dessiné**, zoom, copier, lien de partage | éditeur + aperçu **blanc** (« dès que le moteur est prêt ») |
| Document entier | oui | oui | non (un diagramme ; mode « aperçu Word » pour placer des figures) | oui (Pandoc : tableaux, équations, citations, révisions) |
| Word → Markdown | oui, page dédiée | oui, page dédiée | non | **oui, mais aucune page ne le dit** |
| Autres | 11 outils (PDF, HTML, Excel…), pub, connexion | pub | modèles, guides, lien de partage | PowerPoint, LibreOffice, VS Code, Word, Obsidian, MCP, CLI, CC0 |
| Lighthouse mobile (perf / accessibilité) | non mesuré | non mesuré | 71 / 92 | **92 / 100** |

**Lecture (avec le mainteneur).** Notre promesse est l'interopérabilité Word ⇄ Markdown entière ; les
diagrammes en objets natifs n'en sont qu'un aspect. Les deux généralistes couvrent le document mais mettent les
diagrammes en images. MermaidToWord.com ne couvre qu'un morceau de l'aspect diagrammes : quatre familles Mermaid
en formes natives, les autres en images, un diagramme à la fois, pas de retour vers Markdown. C'est un site récent
et actif (première archive le 2026-12-04, sitemap du 2026-12-15) dont on retient la **forme** (promesse en sept
mots, résultat montré tout de suite), pas un rival sur le fond. Notre avance est large mais **ne se voit pas sur
la page**. Avant d'écrire quoi que ce soit sur eux : vérifier dans Word ce que valent leurs formes.

## 3. La promesse (VISION.md)

La vision : *un document, deux langages* ; humains dans Word, IA et développeurs en Markdown ; aller-retour sans
perte ; aucun éditeur imposé.

| Ce que dit la vision | Ce que montre l'accueil |
|---|---|
| Objets Office natifs | Dit dans le sous-titre, pas dans le titre ; jamais **montré** (pas de capture, pas de vidéo de Word) |
| Deux sens, aller-retour | Seulement le bouton « Ouvrir un fichier .md ou .docx » ; aucune phrase, aucune page « Word vers Markdown » |
| Humains et IA | MCP et la compétence pour agents sont des tuiles en bas de page |
| Aucun éditeur imposé | Badges VS Code, Open VSX, `manifest.xml`, npm en haut : des portes de développeur ; Obsidian et le complément Word passent après |
| Ne jamais perdre d'information | Invisible (c'est pourtant un argument fort face à « tout finit en image ») |

**Titre.** « diagrammes compris » ne dit pas l'avantage (modifiables), se lit de deux façons et, surtout, réduit
la promesse aux diagrammes. Le titre doit porter l'interopérabilité ; les diagrammes modifiables viennent en
preuve, dans le sous-titre. Pistes, à trancher par le mainteneur :
- *Markdown ⇄ Word, sans rien perdre* (EN *Markdown ⇄ Word, nothing lost*) ;
- *Le même document, en Markdown et en Word* (EN *One document, in Markdown and in Word*) ;
- sous-titre commun : tableaux, équations, révisions et diagrammes restent modifiables dans les deux sens.

Le `<title>` garde la requête exacte (*Markdown vers Word (.docx) et retour*).

**Décision du mainteneur (2026-12-16).** « Sans rien perdre » veut dire : **bijection garantie sur un périmètre
déclaré, tout le reste accepté, toléré et géré au mieux** (VISION.md, principe 1). Le titre
*Markdown ⇄ Word, sans rien perdre* est retenu, à condition d'être adossé au test de conformance aller-retour et
à une page qui dit le périmètre couvert ; tant que ce test n'existe pas, *Le même document, en Markdown et en Word*
sert de titre. Le projet se présente à côté de Pandoc, avec sa propre épaisseur (diagrammes natifs, complément Word,
extensions), sans jamais laisser croire à une affiliation.

## 4. Constats par thème

### 4.1 Premier écran et conversion

1. **Aperçu blanc au premier passage.** L'aperçu attend 62,5 Mo de moteur (17 Mo transférés) ; le visiteur voit une
   feuille vide avec une ligne en italique de 8 px. C'est le moment où il juge l'outil.
2. **Aucune preuve visuelle.** L'illustration est un schéma abstrait de 460 px. Le geste qui convainc (déplacer une
   boîte dans Word, la flèche suit) existe en vidéo dans `docs/showcase/` mais n'est pas sur le site.
3. **La colonne de droite expose la tuyauterie.** La carte « Moteur de conversion » (taille, Pandoc 3.14,
   « Pourquoi attendre ? ») passe avant les options ; textes à 0,8–0,85 rem, quatre cartes empilées.
4. **Badges du haut.** Quatre badges dont deux pour développeurs ; npm passe seul à la ligne à 1440 px.

### 4.2 Charte graphique

5. **Grille désalignée.** En vue côte à côte, le convertisseur s'élargit jusqu'à 1680 px alors que l'en-tête et le
   titre restent à 1200 px : à 1440 px, l'éditeur commence à 16 px du bord et le titre à 136 px.
6. **Identité générique.** Police système, titre en dégradé bleu→violet, halo violet, cartes blanches à ombre
   douce : propre, mais c'est l'allure de n'importe quel site SaaS de 2025. Deux couleurs maîtresses se disputent
   la page (le violet de l'icône et le bleu « Word »). Les tokens, le mode sombre et les teintes par format sont
   bons et à garder.
7. **Sous la ligne de flottaison, que des cartes de texte.** « Comment ça marche », FAQ, catalogue, outils : même
   carte blanche répétée, aucune image du résultat (SmartArt, graphique, diapositive, document LibreOffice).
8. **Éditeur.** Un `textarea` monospace sans coloration ni numéros de ligne ; les trois concurrents ont un éditeur
   à barre d'outils ou coloré. (Le choix zéro dépendance est juste ; une coloration légère faite maison reste
   possible.)

### 4.3 Accessibilité

Lighthouse donne 100, et les bases sont là : libellés, `aria-live`, `prefers-reduced-motion`, `:focus-visible`,
mode sombre, langue par page. Lighthouse ne couvre qu'une partie de WCAG 2.2 ; restent :

9. **Pas de lien d'évitement** vers le convertisseur ou le contenu.
10. **`<h1>` hors de `<main>`** : le héros, « Comment ça marche », la FAQ et les catalogues sont hors du repère
    principal.
11. **Petits textes en gris** (0,8 rem pour la note d'aperçu, les extensions de format) : contraste juste, lisibilité
    faible.
12. **Jamais testé à la main** : NVDA, navigation au clavier de bout en bout (choix de format, téléchargement,
    copie), zoom 200 % et largeur 320 px, mode contraste élevé de Windows (le titre en `color: transparent` sur
    dégradé est le point à risque).

    **Passage du 2026-12-17** (`npm run test:site-a11y`, TESTING.md §9 ; Edge sans fenêtre piloté par CDP, touches
    réelles, contraste élevé émulé, arbre d'accessibilité qu'Edge donne à NVDA ; les 105 pages des sept langues).
    Tenaient déjà : parcours au clavier complet sans piège (44 arrêts), focus visible partout sauf deux cas, lien
    d'évitement, formats aux flèches, menu des langues fermé par Échap, aucun débordement à 200 %, un seul `h1`,
    repères et contrôles nommés sur toutes les pages, titre lisible en contraste élevé. **Treize défauts corrigés** :
    - Télécharger et Copier pour Word **perdaient le focus** à chaque conversion (bouton `disabled` pendant la
      préparation) : on repartait du haut de la page. Désormais `aria-disabled`, le focus reste.
    - **320 px (zoom 400 %)** : les 105 pages défilaient de côté (+44 à +90 px), la barre du haut ne tenant pas sur
      une ligne ; en arabe le menu des langues sortait du côté qu'on ne peut pas faire défiler. La barre passe à la
      ligne.
    - **Contraste élevé** : le bouton de téléchargement devenait du texte sans cadre (fond supprimé), la vue et le
      format choisis ne se distinguaient plus, la zone de texte ne montrait pas son focus. Bordure transparente
      (dessinée par Windows), couleurs de sélection du système, contour au focus.
    - **Lecteur d'écran** : « flèche bas » lu avant « Télécharger » (texte de remplacement vide du pseudo-élément) ;
      chaque case d'option lue avec tout son paragraphe comme nom (nom = titre, paragraphe = description).
    - L'aperçu atteint au clavier ne montrait pas son focus (une `iframe` focalisée ne correspond à aucun
      `:focus` : marquée par `live-preview.mjs`).

    Non fait par l'agent : **écouter NVDA** lui-même et les thèmes de contraste réels de Windows (ils prennent
    l'écran et le clavier de la machine). Marche à suivre dans TESTING.md §9.

### 4.4 Performance

13. Ordinateur 100. **Mobile 92** : premier affichage à 2,6 s (feuille de style et `app.js` bloquants, 151 Kio de JS
    inutilisé au chargement). Cache de 10 min imposé par GitHub Pages sur `app.js` et `styles.css`.
14. Le moteur (17 Mo) se télécharge pour chaque première visite, même pour qui vient lire. Choix assumé (la
    conversion est ensuite instantanée), à garder si l'aperçu ne dépend plus de lui pour le premier écran.

### 4.5 Référencement et lecture par les IA

Bon socle : `hreflang` réciproques, sitemap de 90 adresses, JSON-LD, `llms.txt`, Lighthouse SEO 100.

15. **Aucune page « Word vers Markdown » / « docx to md »**, alors que la fonction existe et que les deux
    concurrents généralistes en ont une. C'est la moitié de la vision et une requête très cherchée.
16. Pas de page de comparaison honnête (carnet produit, 2026-12-05) : c'est elle qui rendrait fausse la phrase de
    l'IA « quelle que soit la méthode, le diagramme est inséré sous forme d'image ».

## 5. Plan proposé, par priorité

**P0 : la promesse, visible en cinq secondes**
1. Nouveau titre et sous-titre (§3), dans les six langues.
2. **Aperçu instantané** : l'aperçu de l'exemple par défaut rendu à la construction du site (même moteur que
   l'aperçu en direct) et affiché tant que le moteur charge ; plus de page blanche.
3. **La preuve en image** : la vidéo du geste dans Word (MP4/WebM courte, image fixe si `prefers-reduced-motion`),
   à la place de l'illustration ou juste en dessous. Demande `media-src 'self'` dans la CSP.
4. **Page « Word vers Markdown »** dans les six langues, et la phrase des deux sens dans le héros.

**P1 : le site à la hauteur**
5. Grille unique alignée ; colonne de droite resserrée (moteur réduit à une ligne d'état sous le bouton, options
   repliables) ; badges réordonnés pour les personnes (Word, VS Code, Obsidian, puis développeurs).
6. Section « Ce que vous obtenez » : vraies captures de Word et de PowerPoint (organigramme, séquence, SmartArt,
   graphique, diapositive), avant/après face à une image.
7. Section ou page de comparaison honnête, chaque affirmation sur un concurrent vérifiée et datée.
8. Accessibilité : lien d'évitement, héros dans `<main>`, tailles minimales, puis un passage NVDA + clavier +
   zoom + contraste élevé consigné dans `TESTING.md`.
9. Identité : une seule couleur maîtresse, un titre sans dégradé ou au dégradé discret. Une police hébergée sur le
   site (licence OFL, ~60 Ko) serait le seul vrai saut d'identité : **validé par le mainteneur le 2026-12-16**
   (licence et poids), la police précise reste à proposer.

**P2 : finitions**
10. Mobile : premier affichage sous 1,8 s (CSS critique sous empreinte CSP, JS du héros séparé).
11. Lien de partage dans le fragment d'URL (`#…`, jamais envoyé au serveur), comme le concurrent, sans rien
    stocker.
12. Coloration légère du Markdown dans l'éditeur, faite maison.

Hors périmètre de cet audit : la section « A limit to name » de `VISION.md`, périmée depuis l'ADR 0018 (0.29.0),
a disparu à la réécriture du 2026-12-16.

## 6. Charte : police et couleur (planche du 2026-12-17)

Planche rendue dans Edge à 1440 px : [`audit-site-2026-12/planche-identite.png`](audit-site-2026-12/planche-identite.png)
(chaque police dans les sept langues, la piste couleur en clair et en sombre). Les polices y sont réduites comme
elles le seraient sur le site, ce qui donne les poids ci-dessous.

**Contraintes.** Sept langues sur quatre écritures : latin (fr, en, de, es), cyrillique (ru), chinois (zh), arabe
(ar). Aucune police chinoise ne tient dans le budget (plusieurs Mo) : le chinois **reste en police système**, quoi
qu'on choisisse. Aucune police latine retenue ne dessine l'arabe : il faut une **seconde police pour les seules
pages arabes**. Le découpage par écriture (`unicode-range`, un WOFF2 par écriture) fait qu'un visiteur ne télécharge
que ce que sa page affiche. Aucune police CC0 de qualité couvrant latin et cyrillique n'a été trouvée : les
candidates sont toutes sous OFL, licence déjà validée le 2026-12-16.

**Mesures** (WOFF2, police variable gardée de 400 à 800, réduite par écriture) :

| Police | Latin | + cyrillique | Arabe | Remarque |
|---|---|---|---|---|
| **IBM Plex Sans** | 36 Ko | +22 Ko | famille sœur *Plex Sans Arabic* (2 fichiers fixes, ≈ 74 Ko) | graisse max 700 ; *Plex Mono* pour le code ; `I l 1` bien distincts |
| Source Sans 3 (Adobe) | 48 Ko | +26 Ko | non : Readex Pro ou Vazirmatn | humaniste, très lisible en texte courant |
| Noto Sans (Google) | 39 Ko | +14 Ko | Noto Sans Arabic 100 Ko : trop lourd | neutre, couverture maximale |
| Inter | 47 Ko | +13 Ko | non | la police de la plupart des sites SaaS : l'allure générique que §4.2 veut quitter |
| Atkinson Hyperlegible Next, Public Sans | 18–22 Ko | **pas de cyrillique** | non | écartées : le russe tomberait sur une autre police |

Polices arabes seules : Readex Pro 16 Ko, Vazirmatn 32 Ko, IBM Plex Sans Arabic ≈ 74 Ko.

**Couleur.** Deux pistes sur la planche, toutes deux AA :
- **A. Violet de la marque, seul** : texte `#1f1735` (17,0:1), liens et bouton `#5a3dd6` (6,8:1), gris `#5f5873`
  (6,7:1) ; en sombre `#b3a4ff` sur `#13101c` (8,7:1). Les teintes Word / PowerPoint / LibreOffice ne restent que
  sur le choix du format. Titre sans dégradé (lisible en contraste élevé, §4.3 point 12).
- **B. Bleu « document », seul** : le bleu actuel du format Word devient la couleur du site, le violet ne reste
  que dans l'icône. Plus sage, mais c'est le bleu de l'univers Office et des trois concurrents, et le choix
  « Word » perd sa couleur propre.

**Recommandation de l'agent.** IBM Plex Sans + IBM Plex Sans Arabic (+ Plex Mono dans l'éditeur), piste A. Une seule
famille dessinée pour le latin, le cyrillique et l'arabe, ce qu'aucune autre candidate n'offre ; un caractère
« technique et documentaire » qui va au projet, sans l'allure SaaS d'Inter ; la plus légère en latin (36 Ko). Si
les 74 Ko de l'arabe gênent, Readex Pro (16 Ko) la remplace sur les pages arabes.

**Décision (mainteneur, 2026-12-17) : laissée à l'agent, qui retient la recommandation entière.** IBM Plex Sans, piste A
(violet seul), et **Plex Sans Arabic** plutôt que Readex Pro : l'unité de la famille est la raison même du choix de
Plex, et les 74 Ko ne pèsent que sur les pages arabes (un visiteur d'une autre langue ne les télécharge jamais),
à côté d'un moteur de 17 Mo.

**Mise en œuvre (2026-12-17).** `packages/web/scripts/build-fonts.py` (fontTools, lancé à la main, WOFF2 commités
dans `packages/web/assets/fonts/`) prend les fichiers de google/fonts à un commit fixé, vérifiés par SHA-256, les
découpe par écriture et les **renomme « md2n Sans », « md2n Sans Arabic », « md2n Mono »** : Plex a un *Reserved
Font Name*, et une police découpée est une version modifiée au sens de l'OFL (§3). Le script échoue si un caractère
latin, cyrillique ou arabe du texte du site manque. Poids servis : latin 36 Ko, cyrillique +22 Ko, arabe 36 + 38 Ko,
mono 15 Ko (+8 Ko cyrillique), chacun chargé seulement par une page qui en affiche un caractère ; dans le menu des
langues, « Русский » et « العربية » restent en police système hors de leurs pages, pour ne pas tirer une écriture
pour un seul mot. `font-src 'self'` dans la CSP des trois gabarits ; licence servie en `fonts/OFL.txt` et citée
dans `THIRD_PARTY_NOTICES.txt` ; pas d'entrée dans `ALLOWED_LICENSES`, qui ne voit que les paquets npm ;
`docs/compliance/legal.md` à jour. Palette A dans `styles.css` : `--accent` violet, titre en couleur pleine, plus
de dégradé ni de halo ; les teintes des formats restent sur leur choix et le bouton de téléchargement.

## 7. Forme de l'accueil : la vitrine d'abord (2026-12-17)

**Constat (mainteneur et agent).** L'accueil essaie d'être à la fois un outil (coller, télécharger) et une vitrine
(pourquoi ce projet est différent). Le convertisseur occupe le premier écran ; ce qui distingue le projet est relégué
dans des cartes de texte. Capture de l'accueil actuel : [`accueil-avant-b.png`](audit-site-2026-12/accueil-avant-b.png).

**Décision du mainteneur (2026-12-17) : B, la vitrine d'abord.** Les visiteurs qui viennent seulement convertir
arrivent surtout par les pages de conversion (Mermaid, PlantUML, PowerPoint, LibreOffice), qui restent des outils
directs. L'accueil dit d'abord la promesse et la montre, puis propose le convertisseur.

**Maquette** (à valider avant tout code) : [`maquette-accueil-b.png`](audit-site-2026-12/maquette-accueil-b.png),
en français, à 1440 px, avec la police et la palette du site et de vraies captures de Word et de PowerPoint
(`docs/showcase/wow-src/raw/`). De haut en bas :
1. titre *Le même document, en Markdown et en Word* (§3), sous-titre des deux sens, bouton « Convertir un
   document » (descend au convertisseur), bouton « Word → Markdown », phrase de confidentialité, puis les
   extensions en une ligne ; à droite, le vrai Word et la vidéo du geste (14 s) ;
2. « Pas une image collée » : la même figure en image et en formes Word, côte à côte ;
3. « Dans les deux sens » : ce que chaque sens garde, un lien vers chacun ;
4. « Ce que vous obtenez » : SmartArt, diapositive, et des captures encore à faire (graphique Word, `.odt`, tableau) ;
5. « Là où vous travaillez déjà » : complément Word, VS Code, Obsidian, agents IA, ligne de commande ;
6. « Convertir maintenant » : le convertisseur actuel, avec l'aperçu déjà rempli au chargement (P0 point 2), le
   moteur réduit à une ligne d'état et les options repliées (P1 point 5).

**Deuxième maquette (2026-12-17), sur la remarque du mainteneur** : ne pas montrer les concurrents ni l'image
« avant », mais présenter les fonctions une par une, chacune avec sa capture, dans une mise en page soignée, et
marquer d'un tampon au logo ce que le projet est seul à faire :
[`maquette-accueil-b2.png`](audit-site-2026-12/maquette-accueil-b2.png). Les sections 2 à 4 ci-dessus deviennent
« Ce que vous obtenez », en six blocs alternés : formes Word (sans tampon : MermaidToWord en fait pour quatre
familles), SmartArt, graphiques Word, retour vers Markdown avec le code des diagrammes, PowerPoint, LibreOffice ; puis
une ligne pour le reste du document (tableaux, équations, citations, révisions), crédité à Pandoc. Le tampon dit
« Seulement ici », et sa légende en borne la portée : « ce qu'aucun autre convertisseur Markdown vers Word que nous
avons essayé ne fait ». Chaque tampon est à vérifier et à dater avant la mise en ligne (§2 : vérifier dans Word ce
que valent les concurrents).

**Fait le 2026-12-17 : l'accueil B2**, dans les sept langues (TODO, *« Ce que vous obtenez »*) : [`accueil-b2-construit.png`](audit-site-2026-12/accueil-b2-construit.png), la page construite en français à 1440 px. Écarts avec la
maquette : les révisions, les légendes et tables des figures ont leurs blocs (« Le document qui travaille »,
inventaire §7) ; la section Pandoc montre chaque fonction avec son Markdown ; « Là où vous travaillez déjà » reste
la rangée de tuiles existante ; la vidéo du héros attend (TODO, *La preuve en image*). **Règle du mainteneur
(2026-12-17)** : aucun concurrent n'est nommé ni critiqué sur le site ; les affirmations générales restent
permises, dont la légende du tampon, à vérifier et dater avant la fusion.

**Tampons vérifiés le 2026-12-17**, sur les trois convertisseurs du §2, avec le même Markdown (un cycle, un
camembert, une carte mentale) et en ouvrant les `.docx` obtenus. La légende porte désormais la date
(« … que nous avons essayé en décembre 2026 », dans les sept langues).

| Tampon | mdtoword.org | markdowntoword.io | MermaidToWord.com |
|---|---|---|---|
| SmartArt | trois images PNG | trois images PNG | cycle en formes groupées (`wpg`), carte mentale en PNG ; aucun `word/diagrams/` |
| Graphiques Word | camembert en PNG | camembert en PNG | camembert en PNG ; aucun `word/charts/` |
| Retour vers Markdown, code compris | code Mermaid absent du `.docx` ; sa page Word → Markdown rend « 1 Diagram / See Figure 1 » pour un `.docx` qui contient le code | idem | garde le code (`customXml`) mais ne produit pas de Markdown |
| PowerPoint | aucun outil | aucun outil (`pptx` n'apparaît que dans une table de types MIME) | aucun |
| LibreOffice (`.odt`) | aucun outil | aucun outil | aucun |

Le bloc « formes Word » reste sans tampon : MermaidToWord dessine le cycle en formes Word.

## 8. Le convertisseur dans un panneau dépliant, et l'attente du moteur (2026-12-17)

**Idée du mainteneur.** Les boutons du héros (« Convertir un document », « Word → Markdown ») déplient le
convertisseur juste sous le titre, au lieu de faire descendre la page jusqu'à la section 6 : on reste au même
endroit, la vitrine continue en dessous. Pas de fenêtre par-dessus la page (focus enfermé, pénible sur mobile).

**Mesures** (Edge sans fenêtre, site construit servi en gzip comme GitHub Pages, débit bridé côté serveur car
le navigateur ne bride pas le `fetch` d'un worker ; ordinateur de bureau) :

| Réseau | Moteur prêt après | dont téléchargement | dont vérification, compilation, échauffement |
|---|---|---|---|
| Fibre 100 Mbit/s, premier passage | ≈ 2–4 s | ≈ 1,5–3 s | ≈ 0,6 s |
| 4G 20 Mbit/s, premier passage | ≈ 10 s | ≈ 9 s | ≈ 1 s |
| 4G lente 5 Mbit/s, premier passage | ≈ 30 s | ≈ 29 s | ≈ 1 s |
| Retour sur le site (moteur dans le cache) | ≈ 0,5 s | 0,07 s | ≈ 0,45 s |

En ligne, `pandoc.wasm` arrive en gzip, 17,3 Mo (pas de Brotli sur GitHub Pages).

**Décision (agent, à la demande du mainteneur, 2026-12-17).**
- Le panneau dépliant est retenu pour l'accueil (forme B). Dépliage court (≈ 250 ms, aucun si
  `prefers-reduced-motion`). **Ralentir le dépliage n'est pas un levier** : il ne cache que quelques centaines de
  ms, alors que l'attente vient du téléchargement, et au second passage le moteur est déjà prêt en 0,5 s.
- **Le moteur continue de se charger dès l'arrivée sur la page**, après le premier affichage : le temps de
  lecture de la vitrine est le seul qui couvre les 10 s de la 4G. Exception inchangée : `saveData`, chargement
  sur demande.
- Ce qui masque vraiment l'attente : **l'aperçu instantané** (rendu à la construction, P0 point 2), qui montre
  un résultat à l'ouverture du panneau ; l'éditeur utilisable tout de suite ; le bouton Télécharger qui dit où
  en est le moteur s'il est pressé trop tôt (existe déjà).

Pistes à explorer plus tard : TODO, *Site à la hauteur de la promesse*, point « Panneau dépliant ».

**Fait le 2026-12-17 : l'aperçu instantané** (P0 point 2). Les 35 exemples (5 pages × 7 langues) sont rendus à la
construction par le code de l'aperçu en direct et le `pandoc.wasm` épinglé, servis dans `instant/`, et montrés
tant que le moteur n'a rien dessiné. Au passage, l'aperçu en direct démarrait le moteur malgré `saveData` : il
attend désormais que la page le démarre.

**Fait le 2026-12-17 : la progression dans l'aperçu.** Quand l'aperçu instantané ne s'applique pas (un texte collé,
un fichier ouvert), l'aperçu montre le pourcentage, le débit mesuré et le temps restant : c'est le réseau qu'on
attend, et la page le dit là où le regard se trouve. Le statut comptait les octets décompressés (62,5 Mo) : il
compte désormais ceux du réseau (17,3 Mo). Le brouillon flou rendu sans Pandoc est écarté (règle 1 ; TODO).

## 9. Maquette C : un seul cadre pour toute la page (2026-12-17, à valider)

**Remarque du mainteneur sur l'accueil B2 en ligne.** L'explication et la légende des tampons sont maladroites ;
les éléments ne s'enchaînent pas, on dirait qu'ils ont été scotchés. Garder les tampons, mais sans aucune phrase
pour les expliquer : *ONLY WITH* en haut de l'anneau, *MD2NATIVEDOCX* en bas, le logo au centre.

**Maquette** : [`maquette-accueil-c.png`](audit-site-2026-12/maquette-accueil-c.png), en français à 1440 px ; sous
la page, le même cadre sur trois autres onglets (graphiques et PowerPoint avec tampon, révisions sans). Un seul
composant partout : le Markdown à gauche, sur fond sombre, et à droite ce qu'il devient, capture recadrée sur le
contenu (sans ruban) avec une ligne qui dit l'application et l'onglet. Il sert trois fois :
1. sous le titre, centré : la boutique en ligne, Markdown → formes Word ;
2. « Ce que devient votre texte » : les huit fonctions en onglets au-dessus d'un seul cadre, une phrase et
   « Essayer » dessous ; le tampon se pose sur le coin du cadre quand la fonction le mérite ;
3. « Et tout le reste du document » : la page Pandoc, créditée en une ligne.
Puis « Là où vous travaillez déjà » en une rangée, et les questions repliées.

**Nuanciers sur la maquette C** (2026-12-17, demande du mainteneur) : [`nuanciers-accueil-c.png`](audit-site-2026-12/nuanciers-accueil-c.png),
cinq pistes sur le haut de la page, toutes AA (texte ≥ 15,8:1, gris ≥ 6,2:1, liens et bouton ≥ 6,4:1) : A violet
seul (en ligne), B papier et encre (fond crème, code brun-noir, violet plus profond), C nuit (fond sombre, les
captures ressortent en pages blanches), D marine et violet (texte et code bleu nuit), E violet et safran (un jaune
pour le tampon, la flèche, la pastille et le soulignement du titre).

**Nuanciers inspirés de la couleur Pantone 2027** (2026-12-17, demande du mainteneur) :
[`nuanciers-pantone-2027.png`](audit-site-2026-12/nuanciers-pantone-2027.png). Couleur de l'année 2027 : *Aqua Splash*,
PANTONE 14-4812, annoncée le 2026-12-01 ; Pantone ne publie pas de valeur écran vérifiée ici (sa page refuse la
lecture automatique), `#85ced1` est l'approximation courante, non officielle. Fond `#f0eee9`, proche de *Cloud Dancer*
(2026). Trois harmonies, toutes AA (texte ≥ 13:1, boutons et liens ≥ 5,3:1) : F camaïeu aqua (sarcelle `#1f6b6f` pour
les boutons, aqua pour les surfaces), G triade aqua, violet du logo et lilas, H aqua et magenta `#b0215f`. Aqua ne
porte jamais de texte sur fond clair (1,8:1) : seulement des surfaces, avec du texte foncé dessus (≥ 8,4:1). Le nom
« Pantone » est une marque : jamais sur le site.

**Fait le 2026-12-17 : l'accueil C, palette G** (décision du mainteneur), branche `feat/home-c` :
[`accueil-c-construit.png`](audit-site-2026-12/accueil-c-construit.png), la page construite en français à 1440 px.
Un seul cadre (`frame()` dans `packages/web/scripts/page-parts.mjs`) sert au titre, aux sept fonctions en onglets
(SmartArt, graphiques, révisions, légendes, retour en Markdown, PowerPoint, LibreOffice ; les formes Word sont
celles du titre) et à Pandoc. À gauche, un extrait du fichier qui a produit la capture
(`packages/web/src/home-showcase.mjs`). À droite, la capture recadrée sur le contenu (`docs/showcase/site/crop.py`).
Le tampon porte *ONLY WITH* et *MD2NATIVEDOCX* dans toutes les langues ; son nom pour les lecteurs d'écran est
traduit, et il n'a plus de légende. Les onglets suivent le modèle ARIA : flèches (inversées en arabe), Début, Fin,
`#feature-…`. Sans script, les fonctions se suivent dans des cadres. Palette G dans `styles.css` : fond `#f0eee9`,
cartes blanches (les teintes des formats y gardent leur contraste), lilas `#ebdcea` pour les pastilles,
`--splash` aqua pour les flèches, le tampon et le code. Le mode sombre garde son violet et prend l'aqua. Vérifié
dans Edge sans fenêtre (1440 et 500 px, français et arabe, clair et sombre) et par `test:site-a11y`, étendu aux
onglets. Un défaut trouvé en chemin : la règle `svg { direction: ltr; }` posait le tampon sur le Markdown des pages
arabes ; il est désormais placé par côtés physiques.
