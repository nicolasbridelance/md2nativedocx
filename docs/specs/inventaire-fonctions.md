# Inventaire des fonctions (2026-12-17)

Tout ce que md2nativedocx offre, en un seul endroit, pour choisir ce que le site met en avant (audit du site,
§7) et pour distinguer ce que Pandoc fait de ce que le projet ajoute. Établi depuis le code, le manuel, le
README, `docs/coverage.md` et les README des paquets. À tenir à jour quand une fonction arrive ou change.

**Lecture des colonnes**

- **Où** : `S` site, `V` VS Code, `W` complément Word, `O` Obsidian, `C` ligne de commande et `convert()`,
  `M` serveur MCP, `F` filtre Lua dans un `pandoc` à soi. « Partout » = S V O C M (le complément Word a sa
  propre liste, §5.3).
- **Qui** : `Pandoc` = Pandoc le fait seul, n'importe quel convertisseur bâti sur Pandoc l'a aussi ;
  `Pandoc+` = Pandoc le fait, nous le réglons ou le complétons (gabarit, options, réparation) ;
  `Nous` = écrit par ce projet.
- **Tampon** : fonction qui porte la signature du projet, candidate au tampon au logo de la maquette (audit §7).

Ce qui est marqué `Pandoc` vient de Pandoc. Ce n'est pas un détail à expédier : c'est la plus grande part de ce
qu'une personne attend d'un convertisseur Markdown → Word, et Pandoc le fait remarquablement. Le site le montre
en entier, fonction par fonction, au nom de Pandoc (§7). Notre apport est dans les lignes `Nous` et `Pandoc+` ;
le tampon distingue l'un de l'autre, sans rien retirer à Pandoc.

---

## 1. Le document Word (Markdown → `.docx`)

### 1.1 Le socle Pandoc

Ce que Pandoc écrit seul, et que nous offrons tel quel. Pandoc est l'œuvre de John MacFarlane et de ses
contributeurs (GPL-2.0-or-later, [pandoc.org](https://pandoc.org)).

| Fonction | Où | Qui |
|---|---|---|
| Titres en styles Word (Titre 1…6), volet de navigation | Partout | Pandoc |
| Gras, italique, barré, indice, exposant, code en ligne | Partout | Pandoc |
| Listes à puces et numérotées imbriquées, listes de tâches, listes de définitions | Partout | Pandoc |
| Citations en bloc (imbriquées), règle horizontale, saut de ligne forcé | Partout | Pandoc |
| Tableaux en quatre écritures (barres, grilles, lignes multiples, simples), alignement par colonne, légende, cellules à plusieurs paragraphes ou listes (tableaux en grille) | Partout | Pandoc |
| Typographie soignée : guillemets courbes, tirets cadratin et demi-cadratin, points de suspension | Partout | Pandoc |
| Liens internes vers un titre (`[voir plus bas](#mon-titre)`), identifiants de titres automatiques | Partout | Pandoc |
| Styles Word nommés depuis le Markdown (`::: {custom-style="Citation"}`, `[mot]{custom-style="…"}`) | Partout | Pandoc |
| Listes d'exemples numérotées en continu (`(@)`), blocs de lignes (`| poème`) | Partout | Pandoc |
| Équations LaTeX (`$…$`, `$$…$$`) en équations Word modifiables | Partout | Pandoc |
| Blocs de code avec coloration syntaxique | Partout | Pandoc |
| Images avec légende et taille (`{width=60%}`) | Partout sauf M (images non lues) | Pandoc |
| Notes de bas de page (vraies notes Word, renumérotées par Word) | Partout | Pandoc |
| Liens cliquables | Partout | Pandoc |
| Bloc de titre depuis l'en-tête YAML (`title`, `author`, `date`) et propriétés du document | Partout | Pandoc |
| OpenXML brut dans le Markdown (saut de page…) | Partout | Pandoc |
| Gabarit Word d'entreprise (`--reference-doc`) : styles, polices, couleurs, **en-têtes et pieds de page du gabarit repris tels quels** (logo, mentions, champs qu'il contient) | V C F | Pandoc |
| Lecture de tout le Markdown de Pandoc (CommonMark, GFM et extensions) | Partout | Pandoc |

### 1.2 Ce que nous ajoutons au document

Champs Word écrits par le projet : `TOC` (avec Pandoc, et tables des illustrations), `SEQ` et `REF` (légendes et renvois), `PAGE` et `NUMPAGES` (pied).
Tous se mettent à jour par F9, comme ceux qu'on insère à la main.

| Fonction | Où | Qui | Tampon |
|---|---|---|---|
| Gabarit par défaut écrit par le projet (Aptos, styles propres, 0 erreur de schéma) | Partout | Nous | |
| Ligne d'en-tête des tableaux répétée sur chaque page | Partout | Pandoc+ | |
| Tableaux larges sur leur propre page paysage (avec leur titre) | V C | Nous | |
| Diagrammes trop petits déplacés en page paysage (texte < 7 pt) | V C M | Nous | |
| Mise en page sans gabarit : format, orientation, marges, polices, taille, interligne, justification, couleur d'accent, fond d'en-tête de tableau, numéro de page en pied | V C (variables) | Pandoc+ | |
| Table des matières (champ Word `TOC`, profondeur réglable, mise à jour par F9), titrée dans la langue du document | Partout | Pandoc+ | |
| Tables des figures et des tableaux (`lof: true`, `lot: true`) : tables des illustrations de Word déjà remplies, index d'illustrations dans un `.odt` | Partout | Nous | |
| Numéro de page en pied (champ `PAGE`) sans gabarit ; pages avant une section paysage numérotées aussi | V C (option) | Nous | |
| En-tête et pied de page sans gabarit depuis l'en-tête YAML (`headertext`, `footertext`), « Page 2 sur 4 » (`page-numbering`), page de titre seule (`titlepage`) ; `.docx` seulement pour l'instant | Partout | Nous | |
| **Encadrés** GitHub (`> [!NOTE]`…), Obsidian (`> [!info] Titre`) et Quarto (`::: callout-tip`) en encadrés Word aux styles de tableau « Callout » | Partout | Nous | oui |
| **Légendes numérotées** (`{#fig:…}`, `{#tbl:…}`, syntaxe pandoc-crossref et Quarto) en **vrais champs Word** : F9 renumérote, table des illustrations | Partout | Nous | oui |
| **Renvois** (`@fig:…`, `[-@tbl:…]`, `[@fig:a; @fig:b]`) en champs Word : Ctrl+clic mène à la figure ; mot « Figure » dans la langue du document | Partout | Nous | oui |
| **Citations et bibliographie** : `[@clé]`, fichier `.bib`/CSL JSON/YAML ou `references:`, style CSL au choix (Chicago par défaut) | Partout (fichier : V C F ; site et MCP : `references:` seules) | Pandoc+ (citeproc lancé et protégé par nous) | |
| **Révisions suivies et commentaires Word** depuis CriticMarkup (`{++ ++}`, `{-- --}`, `{~~ ~> ~~}`, `{>> <<}`, `{== ==}`), avec auteur et date | Partout | Nous | oui |
| Langue du document pour l'orthographe de Word (`lang:`, sinon navigateur, VS Code ou Word) | Partout | Pandoc+ | |
| Écriture de droite à gauche automatique (arabe, hébreu, persan, ourdou) depuis `lang:` | Partout | Pandoc+ | |
| Émojis en couleur dans Word (police forcée) | V | Nous | |
| Surlignage Obsidian `==texte==`, liens `[[Note]]`, notes et blocs intégrés `![[Note]]` | O | Nous | |
| Fichiers Quarto et R Markdown (`.qmd`, `.Rmd`, cellules ```` ```{mermaid} ````, `%%| label:`) convertis tels quels | Partout | ? | |
| Bloc de code laissé ouvert réparé avec un avertissement (au lieu d'avaler la fin du document) | Partout | Nous | |
| Texte de remplacement de chaque diagramme (accessibilité, vérificateur de Word) | Partout | Nous | |
| Nom du fichier produit comme Word le ferait (titre, sinon première ligne), horodaté pour ne jamais écraser | S V O W | Nous | |

### 1.3 Pas encore

Relevé le 2026-12-17. Rien de tout cela n'est promis sur le site. Suite donnée : ADR 0021 (accepté le 2026-12-17, spike
`docs/adr/spikes/spike-headers-footers/`) et `TODO.md` §5.1 et §4.

| Manque | Aujourd'hui | Note |
|---|---|---|
| En-tête, pied et page de titre sur le site, dans Obsidian et en `.odt` | CLI et VS Code seulement | ADR 0021 B, `TODO.md` §5.1 |
| Date, titre, auteur en champs (`DATE`, `TITLE`, `AUTHOR`) | texte dans le bloc de titre | écarté pour l'instant (ADR 0021), `TODO.md` §4 |
| Notes de fin | aucune | Pandoc n'écrit que des notes de bas de page ; hors règle 7, `TODO.md` §4 |
| Bibliographie en champs reprenables par Zotero ou par la bibliographie de Word | texte figé par citeproc | `TODO.md` §5.1, restes des citations |

---

## 2. Les diagrammes

### 2.1 Ce qu'ils deviennent

| Fonction | Où | Qui | Tampon |
|---|---|---|---|
| **Formes Word natives** : chaque boîte se retape et se déplace, les **connecteurs restent accrochés** | Partout | Nous | |
| **32 types Mermaid** (tous ceux que Mermaid reconnaît) | Partout | Nous | oui ? (étendue) |
| **14 types PlantUML** (séquence, classes, objets, entités, états, activité ancienne et nouvelle syntaxe, cas d'utilisation, composants, déploiement, carte mentale, WBS, Gantt, EBNF, JSON), sans jamais exécuter PlantUML | Partout | Nous | oui |
| **SmartArt Word** : processus, cycles, organigrammes, cartes mentales, frises, kanban, arbres de fichiers… restylables depuis l'onglet SmartArt, une étape ajoutée en un clic ; 7 styles au choix | Partout (`.docx`) | Nous | oui |
| **Graphiques Word** aux données modifiables (camembert, barres et courbes, radar) : « Modifier les données » ouvre le tableur | Partout (`.docx`) | Nous | oui |
| Couleurs Mermaid (`style`, `classDef`) gardées ; organigrammes et SmartArt suivent le thème du document | Partout | Nous | |
| Titre du diagramme (`title:`) dessiné, sur la même page que le diagramme | Partout | Nous | |
| Même mise en page que l'aperçu Mermaid (même moteur, Dagre) | Partout | Nous | |
| Jamais un diagramme faux en silence : une construction inconnue donne un avertissement, avec sa ligne | Partout | Nous | |
| Diagramme trop grand : une note grise qui dit pourquoi, le reste du document converti | Partout | Nous | |
| **Texte Mermaid ou PlantUML gardé, invisible, dans le `.docx`** (ADR 0018) : le diagramme se rouvre tel qu'écrit | Partout (`.docx`) | Nous | |

### 2.2 Les dire avant d'exporter

| Fonction | Où | Qui |
|---|---|---|
| Par diagramme, ce qu'il deviendra (formes, SmartArt, graphique) : ligne au-dessus du bloc, survol, compte dans la barre d'état | V | Nous |
| Exporter ou copier **un seul diagramme** (Word, PowerPoint, LibreOffice) | V | Nous |
| Pour un agent : chaque avertissement avec le numéro du diagramme et sa ligne (`diagnostics`) | M C | Nous |

---

## 3. Le retour : Word → Markdown

| Fonction | Où | Qui | Tampon |
|---|---|---|---|
| Un `.docx` ouvert, déposé ou passé en ligne de commande devient du Markdown | S V W C | Pandoc+ | |
| Révisions et commentaires de Word revenus en CriticMarkup | S V W C | Nous | oui |
| Encadrés revenus en `> [!NOTE]`, légendes et renvois en `{#fig:…}` et `@fig:…` | S V W C | Nous | |
| **Diagrammes revenus en code Mermaid ou PlantUML**, depuis leur texte gardé ou, pour un organigramme, un SmartArt ou un graphique, depuis le dessin retouché dans Word | S V W C | Nous | oui |
| Images du document enregistrées à côté du Markdown (PNG, JPEG, GIF, WebP, BMP) ; sur le site, un `.zip` | S V C | Nous | |
| **Fusion des retouches de Word dans le Markdown d'origine** : ce que personne n'a touché garde votre texte au caractère près, une boîte renommée devient la plus petite modification du Mermaid, ce qui ne passe pas est listé avec sa ligne | V C | Nous | oui |
| **Coller du Word en Markdown** (un passage copié dans Word) | S V | Nous | |
| Aller-retour vérifié à chaque envoi de code, construction par construction (`test-corpus/roundtrip/REPORT.md`) | S V W C | Nous | |
| Ce qui n'a pas été gardé tel quel est toujours dit (liens, images, dessins) | S V W C | Nous | |
| Fichiers hostiles ou énormes refusés ou demandés (50 Mo / 200 Mo, bombes zip) | S V C | Nous | |

---

## 4. Les autres formats

| Fonction | Où | Qui | Tampon |
|---|---|---|---|
| **LibreOffice `.odt`** : le document de Pandoc, avec encadrés, champs de légende et de renvoi, **vraies révisions suivies** ; organigrammes en formes LibreOffice aux connecteurs accrochés | S V O C | Pandoc+ | oui |
| **PowerPoint `.pptx`** : une diapositive 16:9 par diagramme, toutes les formes modifiables, source Mermaid à côté en option | S V C | Nous | oui |
| **draw.io `.drawio`** : une page par diagramme, formes de draw.io, connecteurs accrochés, sous-graphes en conteneurs, classes UML, états, tables ER, lignes de vie ; ligne de commande, VS Code, site et serveur MCP | C | Nous | oui |
| **Depuis draw.io** : chaque page d'un `.drawio` en formes Word ou LibreOffice modifiables, flèches attachées ; ligne de commande, VS Code et site | C | Nous | oui |
| **Copier pour Word** : tout le document (site, aperçu VS Code) ou un diagramme (VS Code) dans le presse-papiers, à coller dans un document ouvert, formes modifiables | S V | Nous | oui |

---

## 5. Là où l'on travaille

### 5.1 Le site (md2nativedocx.com)

| Fonction | Qui |
|---|---|
| Conversion entière dans le navigateur (Pandoc compilé en WebAssembly) : **rien n'est envoyé** | Nous (hôte WASI, zip, worker) |
| Aperçu en direct, tel que Word l'affichera | Nous |
| Word, PowerPoint ou LibreOffice ; options (SmartArt, graphiques, texte des diagrammes, table des matières, langue) | Nous |
| Ouvrir un `.md` ou un `.docx`, ou le déposer sur l'éditeur | Nous |
| Brouillon gardé dans le navigateur, exemples par page | Nous |
| Sept langues, dont l'arabe de droite à gauche ; pages par usage (Mermaid → Word, PlantUML → Word, Mermaid → PowerPoint, Markdown → LibreOffice, Markdown → PDF) | Nous |
| Accessible (clavier, zoom 400 %, contraste élevé, lecteur d'écran vérifié), sans publicité, sans compte, sans mesure d'audience | Nous |

### 5.2 VS Code (et VSCodium, Cursor, Windsurf)

| Fonction | Qui |
|---|---|
| Exporter en Word, PowerPoint ou LibreOffice, un fichier ou un diagramme | Nous |
| **Aperçu Word en direct** à côté de l'éditeur : suit la frappe, défilement lié, un clic place le curseur | Nous |
| Ouvrir un `.docx` en Markdown, coller du Word en Markdown, fusionner les retouches de Word | Nous |
| Pandoc téléchargé tout seul (empreinte vérifiée) ; miroir interne pour les entreprises sans Internet | Nous |
| Vérification de chaque export contre le schéma de Word (Open XML SDK de Microsoft), résultat dans le `.log` | Nous |
| Tous les réglages de mise en page en paramètres ; gabarit d'entreprise | Pandoc+ |

### 5.3 Le complément Word

| Fonction | Qui |
|---|---|
| Coller du Markdown : titres, listes, tableaux et diagrammes deviennent du vrai contenu Word, **aux styles du document d'arrivée** | Nous |
| Copier ou couper la sélection en Markdown ; enregistrer le document en `.md` | Nous |
| Ouvrir ou insérer un fichier `.md` | Nous |
| **Modifier le texte Mermaid ou PlantUML d'un diagramme depuis le volet de Word**, redessiné en direct | Nous |
| Rien ne quitte la machine (Pandoc en WebAssembly dans le volet) | Nous |

### 5.4 Obsidian

| Fonction | Qui |
|---|---|
| Une note vers `.docx` ou `.odt`, avec ses notes intégrées, ses images et ses encadrés | Nous |
| Ne lit que le coffre ; seul accès réseau : le moteur, une fois, empreinte vérifiée | Nous |

### 5.5 Automatisation et IA

| Fonction | Où | Qui |
|---|---|---|
| Ligne de commande `npx md2nativedocx doc.md -o doc.docx` (et `.odt`, `.pptx`, `.drawio`, `.md`) ; codes de sortie distincts | C | Nous |
| `convert()` pour Node | C | Nous |
| **Serveur MCP** : un agent IA produit le `.docx` final (`convert_document`) ou vérifie un diagramme (`render_diagram`) ; délai par appel, plafonds, jamais d'écrasement, mode protégé toujours actif | M | Nous |
| **Compétence pour agents** (Claude Code et autres) qui utilise la ligne de commande | C | Nous |
| Filtre Lua à brancher dans sa propre commande `pandoc` | F | Nous |

---

## 6. La confiance

| Fonction | Qui | Tampon |
|---|---|---|
| Chaque `.docx` vérifié contre le schéma que Word applique (Open XML SDK de Microsoft) | Nous | oui |
| Vérifié dans le vrai Word par scripts : connecteurs après déplacement, pagination de 30 pages, texte qui tient dans sa forme | Nous | |
| Fichier autonome : aucune référence externe, aucune macro (règles 3 et 7) | Nous | |
| Mode protégé pour le Markdown venu d'ailleurs : aucun fichier, image, adresse ou partage réseau lu | Pandoc+ | |
| Rien n'est envoyé : site, Obsidian et complément convertissent en mémoire ; CLI et VS Code en local | Nous | |
| Domaine public (CC0), code ouvert, sans compte, sans publicité, sans mesure d'audience | Nous | |
| Publication npm signée (provenance), binaires vérifiés par empreinte | Nous | |

---

## 7. Ce qui en sort pour le site

**Candidats au tampon** : SmartArt ; graphiques Word ; étendue des types (32 Mermaid + 14 PlantUML en objets
natifs) ; diagrammes revenus en code ; fusion des retouches de Word ; révisions et commentaires dans les deux
sens ; légendes et renvois en champs Word ; encadrés ; PowerPoint, LibreOffice et draw.io en formes natives ;
Copier pour Word ; vérification par le schéma de Word.

**Pas de tampon, mais une vraie place** : tout le socle Pandoc du §1.1 a sa section sur la page d'accueil, au
même soin que nos fonctions (un exemple Markdown → Word par fonction, pas une ligne de liste), titrée au nom de
Pandoc, avec le lien vers pandoc.org et un mot pour John MacFarlane et ses contributeurs. Le message : ce que
vous écrivez devient un vrai document Word parce que Pandoc le fait très bien ; nous y ajoutons le reste. Les
lignes `Pandoc+` sont présentées comme telles (« Pandoc le fait, nous l'avons réglé pour Word »).

**Ordre proposé pour « Ce que vous obtenez »** : la promesse est l'interopérabilité (VISION.md), les diagrammes
en sont la preuve la plus visible. Diagrammes (formes, SmartArt, graphiques), puis le document écrit par Pandoc
(section entière, §1.1), puis ce que nous y ajoutons, le document qui travaille (légendes et renvois, révisions
et commentaires, encadrés, citations), puis le retour (Word → Markdown,
diagrammes en code, fusion), puis les autres formats, puis là où l'on travaille, puis la confiance.
