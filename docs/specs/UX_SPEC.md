# docs/specs/UX_SPEC.md

> **Statut au 2026-10-06 :** pour l'extension VS Code, la Partie 1 ci-dessous décrit l'état de
> septembre 2026. Le comportement actuel (CodeLens, survol, sous-menu Word/PowerPoint, réglages en
> sections, SmartArt et graphiques activés par défaut) est décrit par `docs/specs/UX_REVIEW_2026-10.md`
> §3, qui prime en cas de divergence.
>
> **2026-12-04 :** la Partie 2 (add-in Word) a été réécrite après les spikes de l'ADR 0008. Elle est
> prête à implémenter pour son lot 1.

Comportement à l'écran des composants utilisateur de `md2nativedocx` : l'extension VS Code
(Partie 1) et l'add-in Word (Partie 2). Troisième pilier de la documentation du projet, à lire
avec les deux autres :
- `docs/specs/cahier_des_charges.md` = le **quoi/pourquoi** (produit, architecture)
- `AGENTS.md` = le **comment coder** (règles techniques, sécurité)
- `docs/specs/UX_SPEC.md` (ce fichier) = le **comment ça se comporte à l'écran**

Comme les deux autres, ce fichier fait autorité — une implémentation qui diverge de ce qui est
décrit ici sans décision explicite documentée est un bug, pas une variante acceptable.

La Partie 1 (VS Code) décrit une extension livrée. La Partie 2 (Word) décrit l'add-in à construire,
lot par lot, et liste les décisions qui restent au mainteneur.

---

## Principe directeur (les deux parties)

Le problème qu'on essaie d'éviter, nommé explicitement : la plupart des extensions VS Code sont
difficiles à localiser et peu intuitives, parce qu'elles reposent sur la Palette de Commandes comme
unique point d'entrée (il faut déjà savoir que l'extension existe et connaître le nom exact de la
commande) et parce qu'elles laissent l'utilisateur sans retour pendant les opérations longues.
Chaque décision de ce document répond directement à l'un de ces deux problèmes : **découvrabilité
sans effort de mémoire**, et **retour visuel à chaque étape**.

Contrainte permanente, héritée de `docs/specs/cahier_des_charges.md` §2 : **aucune édition WYSIWYG des
diagrammes hors de Word.** Toute fonctionnalité UI qui commence à ressembler à un éditeur de formes
— dans VS Code ou dans le taskpane Word — est hors scope, quelle que soit sa popularité
potentielle. Cette limite s'applique aux deux parties ci-dessous, chacune a sa propre section
rappelant où elle est la plus tentante à franchir. Le volet Word édite depuis le 2026-12-13 le **texte** d'un
diagramme (§2.16, ADR 0016), jamais ses formes : pas de glisser-déposer, pas de palette.

---

# Partie 1 — Extension VS Code

---

## Points d'entrée

| Point d'entrée | Où | Quand il apparaît |
|---|---|---|
| CodeLens "⚙️ Exporter en Word" | Au-dessus de chaque bloc ` ```mermaid ` | Automatique, dès qu'un bloc mermaid est détecté dans un `.md` ouvert |
| CodeLens "Exporter le bloc seul" | Idem, à côté du précédent | Idem |
| CodeLens "⚙️ Exporter en Word" (pleine largeur, ligne 0) | Haut du fichier | `.md` sans aucun bloc mermaid, ou `.mmd` — voir décision ci-dessous |
| Bouton "Aperçu Word" (Phase 2.5, faite le 2026-12-11) | Barre de titre de l'éditeur, menu md2nativedocx, palette | Sur tout `.md`/`.qmd`/`.mmd` : le document entier, pas un bloc (voir « Aperçu ») |
| Pastille barre de statut | Barre de statut VS Code, en bas | Dès qu'un `.md` ou `.mmd` est le fichier actif (plus besoin d'un bloc mermaid — voir décision ci-dessous) |
| Menu contextuel (clic droit) | Explorateur de fichiers, et clic droit dans l'éditeur | Sur tout `.md`/`.mmd` |
| Palette de Commandes | `Ctrl+Shift+P` → "md2nativedocx: ..." | Toujours disponible — c'est le filet de sécurité pour qui préfère le clavier, jamais le point d'entrée principal |
| Walkthrough d'accueil | Onglet Welcome de VS Code, à l'installation | Une fois, à l'installation, via l'API `Walkthroughs` de VS Code |
| Panneau de configuration (Phase 8, Lot 4) | Icône dédiée dans l'Activity Bar → vue Webview dans la Sidebar primaire | Toujours disponible — réglages de mise en page/typo/TOC/emoji (spec `export_customization_SPEC.md` §3), synchronisé en lecture/écriture avec `settings.json` natif, jamais de double source de vérité. N'expose que les réglages qui existent réellement (Lots 1-3) ; pas de contrôle pour un réglage pas encore livré (Lot 5, Lot 6). |

Le CodeLens et la pastille de statut sont délibérément redondants : le CodeLens peut être filtré
mentalement par des utilisateurs habitués à en voir beaucoup (GitLens, Copilot, etc.), la pastille
de statut sert de second point d'entrée persistant pour ce cas.

**Décision (Nicolas Bridelance, 2026-09-02) — les points d'entrée ne sont plus conditionnés à la
présence d'un bloc mermaid.** La version précédente de cette section masquait le CodeLens et la
pastille de statut tant qu'aucun bloc mermaid n'était détecté, en cohérence avec le positionnement
"diagrammes Mermaid → Word". Mais le pipeline (Pandoc) exporte déjà **tout** le Markdown — texte,
tableaux, mise en forme, formules LaTeX — que le document contienne un diagramme ou non ; masquer
les points d'entrée pour ce cas contredisait donc la promesse réelle de l'outil plutôt que de la
refléter. Corrigé : le CodeLens et la pastille de statut sont désormais toujours visibles sur tout
`.md`/`.mmd` ouvert (un lens unique en haut de fichier remplace les lenses par-bloc quand il n'y en
a aucun à ancrer), et un menu contextuel clic-droit (Explorateur + éditeur) est ajouté comme point
d'entrée supplémentaire pour qui n'ouvre pas forcément le fichier avant d'exporter. Ceci inclut
aussi le support d'un fichier `.mmd` brut (Mermaid seul, sans balisage Markdown) : il est enveloppé
automatiquement dans un document minimal avant export — voir `src/mermaidBlocks.ts` (`wrapMermaidSource`)
et `src/exportService.ts` (`exportMermaidFile`).

Le walkthrough d'accueil est sous-exploité par la majorité des extensions alors qu'il répond
exactement au moment où quelqu'un vient d'installer et ne sait pas par où commencer — à traiter
comme une tâche de Phase 2 à part entière, pas comme un "nice to have" repoussable indéfiniment.

---

## Les 4 états de l'export

| État | Signal visuel | Règle |
|---|---|---|
| **Repos** | CodeLens visible, pastille de statut à jour | Aucune configuration requise avant ce point (voir "Zéro config" plus bas) |
| **En cours** | Barre de progression fine sous l'éditeur + toast avec spinner | Jamais de gel silencieux de l'interface — l'appel à Pandoc n'est pas instantané, l'absence de retour est lue comme un bug par l'utilisateur |
| **Succès** | Toast avec actions directes : "Ouvrir dans Word" / "Révéler dans l'explorateur" | Referme la boucle en un clic — ne jamais forcer l'utilisateur à aller chercher le fichier lui-même |
| **Erreur** | Toast avec message explicite + action de réparation | Jamais de stack trace brute (voir "Conventions de copy") |

Le même schéma à 4 états s'applique à l'aperçu (Phase 2.5), avec l'état de chargement explicitement
requis (rendu LibreOffice headless : 1 à 3 secondes typiquement, pas instantané non plus).

---

## Conventions de copy

- **Le verbe reste identique du déclenchement à la confirmation.** Le bouton dit "Exporter" → la
  progression dit "Export en cours" → la confirmation dit "Exporté". Ne jamais glisser vers un
  synonyme ("Générer", "Conversion terminée") en cours de route — la cohérence du vocabulaire est
  ce qui permet à quelqu'un de suivre ce qui se passe sans y réfléchir.
- **Voix active, verbes concrets.** "Exporter vers Word", pas "Soumettre" ; "Ouvrir dans Word", pas
  "Continuer".
- **Jamais de stack trace brute affichée à l'utilisateur.** Une erreur dit ce qui a manqué
  ("Pandoc est introuvable sur cette machine") et propose une action de réparation directe
  ("Installer Pandoc"), pas un lien générique vers une documentation à parcourir seul. La stack
  trace complète va dans les logs de sortie de l'extension (Output panel), pas dans le toast.
- **Nommer les choses comme l'utilisateur les voit, pas comme le système les construit.** "Diagramme
  détecté", pas "Bloc de code avec le langage mermaid identifié".

---

## Aperçu (Phase 2.5) — la limite à ne pas franchir

**Faite le 2026-12-11** (`previewPanel.ts`) : le document entier dans un webview à côté de l'éditeur, avec le
moteur et la page de l'aperçu du site (`packages/web/src/preview-engine.mjs`, `preview-page.mjs`), Pandoc
lancé en processus, toujours en `--sandbox`. Un seul aperçu, qui suit l'éditeur Markdown actif ; synchronisé
dans les deux sens. Plutôt qu'un CodeLens « Aperçu » par bloc : un diagramme se lit mieux dans son document,
et VS Code montre déjà le rendu Mermaid de chaque bloc dans son aperçu Markdown. La règle qui compte ici, à ne
jamais assouplir sans décision humaine explicite :

**Le panneau d'aperçu est strictement en lecture seule.** Sa barre (2026-12-12, demande du mainteneur) ne
fait qu'emporter le document : le nom du `.docx`, « Créer le document Word », « Copier pour Word » (et le
menu md2nativedocx au clic droit, sur l'onglet ou la page). Aucune interaction d'édition — pas de
déplacement de forme, pas de redimensionnement, pas de changement de couleur, pas de sélection
persistante. C'est une image rendue, affichée dans un webview, point final. Toute demande future
("et si on pouvait juste ajuster la couleur avant d'exporter ?") doit être reconnue comme une
tentative de reconstruire un éditeur de formes dans VS Code — exactement ce que le projet exclut
depuis `docs/specs/cahier_des_charges.md` §2 — et escaladée à un humain plutôt qu'implémentée directement.

---

## Zéro configuration avant le premier usage

Aucun réglage ne doit être nécessaire pour que le chemin nominal (CodeLens → export → fichier
`.docx`) fonctionne à l'installation. Les seuls réglages exposés — dossier de sortie, choix
Dagre/Graphviz, chemin d'un `reference.docx` personnalisé — restent optionnels, avec des valeurs
par défaut qui marchent sans y toucher. Si l'implémentation d'une fonctionnalité en vient à exiger
une configuration manuelle avant le premier usage, c'est un signal pour repenser la fonctionnalité,
pas pour documenter l'étape de configuration.

---

## Icône

`icon.svg` (racine du package `packages/vscode-extension/`). Rationale complète : un losange —
directement le nœud "décision" `{texte}` de la syntaxe Mermaid (§6.1 du cahier des charges), pas une
forme arbitraire — avec quatre poignées de sélection à ses coins, le vocabulaire visuel universel
d'"objet vectoriel sélectionné et éditable" (Word, PowerPoint, Figma, Illustrator), directement lisible
sans légende. Testé à 16px (barre d'activité) et pas seulement en grand, puisque c'est la taille où la
différenciation compte le plus. Couleur délibérément à l'écart du bleu dominant (VS Code, Word, la
plupart des extensions markdown) sans se confondre avec la couleur de marque de l'un ou l'autre.

---

# Partie 2 — Add-in Word (Office.js)

**Statut : réécrite le 2026-12-04, après les spikes** (ADR 0008, compte rendu
`docs/adr/spikes/spike-word-addin/spike.md`) et le volet « Coller du MD » construit sur la branche
`feat/word-addin-spikes`. Le lot 1 (§2.13) est prêt à implémenter. Les choix qui revenaient au
mainteneur sont rassemblés au §2.14 : **tous tranchés le 2026-12-04**, comme recommandé sauf les icônes (D9).

Les faits de plateforme cités ici ont été vérifiés : dans le Word desktop local par les spikes, sinon
sur Microsoft Learn le 2026-12-04 (pages `add-in-icons`, `contextual-tabs`, `keyboard-shortcuts`,
`office.officetheme`, `getstarted`, `add-in-commands`). Ce qui reste à vérifier est marqué
**à vérifier**.

## 2.1 Pour qui, et la promesse

La personne qui vit dans Word (persona 2, cahier des charges §3) reçoit du Markdown : d'une IA, d'un
wiki, d'un collègue développeur. Aujourd'hui, elle le colle dans Word et obtient du texte brut avec
des ` ``` ` et des `#`. L'add-in tient une promesse en une phrase :

> **Coller du Markdown dans Word donne du vrai Word : des titres, des listes, des tableaux et des
> diagrammes modifiables.**

Tout le reste (ouvrir un `.md`, et plus tard copier ou enregistrer en Markdown) découle de cette
promesse. Une fonction qui ne la sert pas n'entre pas dans le ruban.

Deux différences avec VS Code commandent toute cette partie :

- **Le résultat se voit tout de suite.** Le contenu arrive sous les yeux de la personne, dans le
  document ouvert. Pas de fichier à aller ouvrir, donc pas d'aperçu (la question ouverte de la version
  précédente est close : pas d'équivalent de la Phase 2.5 ici).
- **Word n'offre qu'une surface à un add-in : le volet.** Il n'y a ni barre d'état, ni CodeLens, ni
  notification, ni palette de commandes. Tout retour passe par le volet. Il remplace à lui seul les
  toasts, la barre de progression et le panneau de sortie de VS Code.

## 2.2 Ce que fait l'extension VS Code, et son équivalent dans Word

Inventaire de l'extension 0.16 (`packages/vscode-extension/package.json` et `src/`), point d'intégration
par point d'intégration :

| Dans VS Code | Rôle | Dans Word | Lot |
|---|---|---|---|
| CodeLens en haut du fichier (Exporter en Word · PowerPoint · Réglages) | Point d'entrée visible sans chercher | **Groupe « Markdown » du ruban**, onglet Accueil (§2.3) | 1 |
| CodeLens par bloc : ce que deviendra le diagramme (« SmartArt, arbre 3 niveaux ») | Annoncer le rendu | **Bilan après collage** dans le volet (« 3 diagrammes : 2 SmartArt, 1 graphique »), tiré de `planRendering()` du core. Pas d'annonce avant : le collage est immédiat. | 1 |
| Survol de la clôture ` ```mermaid ` | Expliquer ce qui se perd | **Notes par diagramme** dans le volet (« Diagramme 2 (gantt) : … ») | 1 |
| Pastille de la barre d'état | Second point d'entrée permanent | Aucun équivalent : la barre d'état de Word n'est pas extensible. Le ruban est déjà permanent. | — |
| Sous-menu du clic droit (explorateur, éditeur, onglet) | Agir sans ouvrir le fichier | **Clic droit sur une sélection** (`ContextMenuText`) : « Copier en Markdown ». Word n'a pas de clic droit sans sélection pour un add-in, donc pas de « Coller » ici (ADR 0008 §1). | 2 |
| Palette de commandes | Filet de sécurité du clavier | La recherche de Word (Alt+Q) : y trouve-t-on les boutons d'un add-in ? **À vérifier** au lot 1. | 1 (constat) |
| Raccourcis clavier | — (l'extension n'en déclare pas) | Possibles dans Word (version 2408 et plus, Word sur le web, Mac 16.88), mais ils exigent le *shared runtime* (§2.13, lot 3). Essai du 2026-12-05 en vrais appuis : ils marchent, presse-papiers compris (§2.13, lot 3). | 3 |
| Walkthrough d'accueil (4 étapes) | Premier contact | **Bulle d'installation** de Word (`GetStarted` du manifeste) et **premier volet** avec trois étapes (§2.9) | 1 |
| Toast « Export en cours » avec spinner | Pas de gel silencieux | **Ligne d'état du volet**, avec l'avancement (« diagrammes 2 sur 5 ») | 1 |
| Toast de succès (Ouvrir dans Word · Révéler) | Fermer la boucle en un clic | Le contenu est déjà là. Le volet donne le bilan, le curseur se place après le contenu collé, comme pour un Ctrl+V. | 1 |
| Toasts d'erreur avec action de réparation | Dire quoi faire | **Bandeau d'erreur du volet** avec son action (§2.10) | 1 |
| Canal de sortie (« Voir les journaux ») | Détails techniques hors du toast | Bouton **« Copier les détails techniques »** du bandeau : un add-in n'a pas de fichier journal à montrer. | 1 |
| Panneau de réglages (barre d'activité) et `settings.json` | Réglages en sections | **Vue « Réglages » du volet**, ouverte par son bouton (§2.8) | 1 |
| Icône de la barre d'activité, icône de l'extension | Reconnaître l'outil | Icône de l'add-in (liste des compléments), icône du groupe et des boutons (§2.12) | 1 |
| Six langues (en, fr, de, es, ru, zh-cn) | — | Mêmes six langues : `Override` du manifeste pour le ruban, chaînes du volet par langue | 1 (avancé du lot 3 le 2026-12-05) |
| « Copier pour Word » (presse-papiers CF_HTML) | Mettre un diagramme dans Word | Sans objet : on est déjà dans Word. | — |
| Exporter en PowerPoint ou LibreOffice | Autres formats | Hors de cet add-in : il travaille dans le document Word ouvert. | — |

Ce que Word **ne permet pas**, vérifié : les onglets contextuels (« Format de l'image », etc.) sont
réservés à Excel ; un add-in ne peut pas placer son groupe à un endroit choisi d'un onglet intégré (le
groupe va à la fin de l'onglet) ; aucun ajout n'est possible dans « Enregistrer sous » ni dans le menu
Fichier.

## 2.3 Le ruban

**Un seul groupe, « Markdown », à la fin de l'onglet Accueil.** C'est là que vit le presse-papiers de
Word (Coller, Couper, Copier), et nos verbes sont les mêmes. Le spike 3 a montré qu'un second groupe
sur l'Accueil est masqué sans avertissement quand l'onglet est plein, d'où un seul groupe. Quand la
fenêtre est étroite, Word replie le groupe en un bouton unique qui porte l'icône du groupe : elle doit
donc se reconnaître seule (§2.12).

Contenu au lot 1, dans cet ordre :

| Contrôle | Type | Ce qu'il fait |
|---|---|---|
| **Coller du Markdown** | bouton, ouvre le volet | Lit le presse-papiers et colle à la place de la sélection, en un clic depuis le runtime partagé (lot 3) ; si Word n'a pas donné le focus au volet malgré tout, un clic sur le bouton du volet (D4) |
| **Fichier .md** | menu | ▸ **Ouvrir un fichier .md…** : un nouveau document Word ; ▸ **Insérer un fichier .md…** : au curseur |
| **Réglages** | bouton, ouvre le volet | Vue Réglages |

Au lot 2, quand le convertisseur Word → Markdown existe : **Copier en Markdown** et **Couper en
Markdown** (boutons, après « Coller »), **Enregistrer en .md…** (dans le menu « Fichier .md »).
Constaté en vrais clics (Word 16.0.20625, 2026-12-05) : le groupe de l'add-in arrive en fin d'onglet
Accueil, après « Compléments » ; le manifeste XML ne place pas un groupe dans un onglet natif. « Après
« Coller » » vaut donc à l'intérieur du groupe Markdown.

**Couper en Markdown** (fait le 2026-12-05, essayé en vrais clics dans Word 16.0.20625) : le même volet
que Copier, ouvert par la commande `cut`. La sélection n'est retirée du document qu'une fois le Markdown
écrit dans le presse-papiers : si Word refuse l'écriture, le Markdown s'affiche à copier à la main et
la sélection reste en place. La plage retirée est la sélection telle que la personne l'a faite, pas celle
lue jusqu'à la marque de paragraphe : le résultat est celui du Couper de Word (paragraphe vide qui garde
la puce du dernier élément, vérifié par COM). Document protégé : « Copié, mais Word n'a pas laissé
retirer la sélection du document. » Pas dans le clic droit : Word y a déjà son Couper, et D5 ne prévoit
que Copier.

**Tableaux** (Copier, Couper, Enregistrer en .md et Markdown en direct ; décidé le 2026-12-06) : un tableau
Markdown n'a qu'une ligne par cellule. Une cellule Word de plusieurs paragraphes, d'une liste, d'un saut de
ligne ou d'un tableau imbriqué est ramenée à une ligne : ses parties séparées par « ; » (une espace seule
après une fin de phrase), une liste numérotée garde ses numéros, un tableau imbriqué donne « a, b ; c, d ».
Le tableau reste un tableau et une note le dit (« 1 tableau avait des cellules de plusieurs lignes… »).
Sans cela, Pandoc écrivait `[TABLE]` à la place du tableau entier, sans rien dire. Écarté : garder
`[TABLE]` en le signalant (perte de tout le contenu, alors qu'une ligne par cellule en garde le texte).

**Listes** (mêmes gestes ; décidé le 2026-12-06) : une liste dont chaque élément est un seul paragraphe
(suivi ou non d'une sous-liste) revient serrée, une puce par ligne, comme on l'écrit en Markdown. Word ne
distingue pas liste serrée et liste aérée (l'espace entre éléments est celui du style), et Pandoc ne rend
serrée que la liste en style `Compact`, le sien : une liste faite dans Word, ou collée par l'add-in (styles du
document de destination), revenait avec une ligne vide entre chaque puce (vu en vrais clics dans Word
16.0.20625). Une liste dont un élément a deux paragraphes, un bloc de code ou un tableau reste aérée : le
Markdown en a besoin. `packages/web/src/word-lists.mjs`.

**Nos SmartArt redeviennent du Mermaid** (palier 2 de l'aller-retour, fait le 2026-12-06 ; Copier, Couper,
Enregistrer en .md et Markdown en direct) : un SmartArt écrit par le projet revient en bloc ```` ```mermaid ````
à sa place, lu dans ses données (`word/diagrams/dataN.xml`), donc avec ce que la personne y a changé dans Word
(étape ajoutée, branche déplacée, libellé retapé). Notre mise en page se reconnaît à son URN
(`urn:md2nativedocx/smartart-layout/…`), que Word garde. Processus, hiérarchie et cycle reviennent en
`flowchart` dans le sens de la mise en page, chaque boîte avec sa forme et sa couleur propre ; frise en
`timeline` ; frise groupée en `journey` (cartes à étoiles) ou `timeline` à sections ; liste groupée en
`kanban`. Recollé, ce Markdown redonne le même SmartArt (vérifié sur les 8 mises en page, dans Word
16.0.20625). Ce qui ne revient pas tel quel : un `mindmap`, un `treeView`, un `classDiagram`, un
`stateDiagram` ou un `gitGraph` revient en `flowchart` (la mise en page ne dit pas lequel c'était, et le
`flowchart` est la seule source qui redonne chaque sens) ; un libellé de flèche reste dans sa boîte
(`oui : Étape`), comme il est dessiné ; le titre d'une frise reste le paragraphe au-dessus d'elle. Pas de note :
rien n'est perdu de ce que le SmartArt montre. Un SmartArt de Word (ou dont la personne a changé la mise en
page) reste `[drawing: …]`, compté.

**Les graphiques redeviennent du Mermaid** (palier 2, fait le 2026-12-06, mêmes canaux) : un graphique en
secteurs revient en `pie` (`showData` si les secteurs montrent leurs valeurs), des barres groupées et des
courbes sur les mêmes axes en `xychart-beta` (`horizontal` pour des barres couchées, titres d'axes et bornes
de l'axe des valeurs gardés), un radar en `radar-beta` (bornes, anneaux, légende). Les valeurs sont lues dans
le cache que la partie graphique garde de son classeur, que Word réécrit à chaque « Modifier les données »
(vérifié dans Word 16.0.20625 : valeur changée, secteur renommé, secteur ajouté, titre retapé), jamais dans le
classeur intégré lui-même, qui est une archive compressée (ADR 0014 : rien n'est décompressé). Un graphique
se reconnaît à sa forme, pas à une marque du projet : un secteur, des barres, des courbes ou un radar faits
dans Word disent la même chose en Mermaid et reviennent de même. Recollé, ce Markdown redonne les mêmes
graphiques. Ce qui ne revient pas tel quel, sans note : la mise en forme du graphique (couleurs, styles), que
Mermaid ne porte pas ; une valeur vide en fin de série, laissée de côté ; un secteur vide ou nul, que Word ne
dessine pas. Reste `[drawing: …]`, compté : tout graphique que Mermaid ne redessine pas (aires, nuages de
points, anneau, 3D, barres empilées, second axe des valeurs, secteurs à plusieurs séries, secteur négatif,
valeur manquante au milieu d'une série).

**Les formes et connecteurs redeviennent un `flowchart`** (palier 2, fait le 2026-12-06, mêmes canaux) : un
canevas dont chaque connecteur est attaché à deux formes revient en `flowchart`, retouché ou non. Ce qui y est
maintenant est lu : texte changé, forme ajoutée, flèche supprimée. Chaque forme garde son id Mermaid (le core
l'écrit dans le nom de la forme, spec 04 §5.2) et sa forme Mermaid ; une forme sans syntaxe Mermaid revient en
rectangle. Une forme qui en contient d'autres est un sous-graphe, son titre gardé. Une flèche garde son
libellé, ses pointes (flèche, cercle, croix, aux deux bouts), son pointillé, son épaisseur ; une boucle sur un
nœud revient aussi. Des couleurs qui diffèrent de celles de la plupart des nœuds deviennent une ligne `style`.
Le sens (`TD`, `LR`…) est celui où vont la plupart des flèches. Vérifié dans Word 16.0.20625 : les 33
flowcharts du corpus visuel reviennent, lus dans le VML que Word donne pour un document du CLI (mode de
compatibilité) comme dans le DrawingML d'un document récent ; un flowchart retouché (texte, déplacement,
flèche et libellé supprimés, rectangle ajouté) revient avec ses retouches, et ce Markdown reconverti, rouvert
et relu redonne exactement le même texte. Un flowchart fait à la main dans Word revient de même si ses
connecteurs sont attachés. Ce qui ne revient pas tel quel, sans note : la mise en page (Mermaid la recalcule) ;
un stade revient en rectangle arrondi et un double cercle en cercle, parce que le core les dessine ainsi ; une
épaisseur ou une couleur de `linkStyle` devient `==>` ou se perd ; un `swimlane-beta`, un `agentflow-beta` ou
un `usecase-beta`, dessinés par le même moteur, reviennent en `flowchart`. Reste `[drawing: …]`, compté :
tout autre diagramme dessiné en formes (séquence, classes, C4… : aucun de leurs traits n'est attaché), et un
canevas avec une image, un groupe, ou deux pointes différentes que Mermaid n'écrit pas. Depuis le 2026-12-12
(ADR 0015, D3), une flèche à l'extrémité libre ou un libellé sans sa flèche, ce que laisse la suppression d'une
boîte ou d'une flèche dans Word, n'est pas repris et une note le compte ; le reste du diagramme revient.

**Enregistrer en .md…** (fait le 2026-12-05, vrais clics dans Word 16.0.20625), dans le menu « Fichier
.md » : **tout le document**, pas la sélection (Copier et Couper servent à la sélection). Le volet
s'ouvre par la commande `save` et attend un clic sur son bouton : la boîte « Enregistrer sous » exige un geste
de la personne. Le document est converti d'abord, la boîte vient ensuite : Chromium crée le fichier dès
qu'on la valide, et une conversion ratée après coup laisserait un fichier vide. Si la conversion a duré
trop longtemps pour que le geste compte encore (premier téléchargement du moteur), la carte demande un
clic de plus (« Le Markdown est prêt… »). Nom proposé : celui du document, en `.md` ; « Document.md » pour
un document jamais enregistré. Boîte annulée : « Rien n'a été enregistré. » La boîte est celle de Windows
(`showSaveFilePicker` de WebView2) ; elle refuse les dossiers système comme `AppData`, comme Edge. Là où
le volet n'a pas cette boîte (Word pour Mac ; Word sur le web, où Chromium la refuse au volet, cadre d'un autre
site, et où Firefox et Safari ne l'ont pas), un téléchargement, puis, s'il n'y en a pas non plus, le Markdown à copier à la main : non essayé sur ces plateformes.

Règles :

- **Aucun bouton qui ne marche pas.** Les quatre boutons de démonstration actuels (Charger, Enregistrer,
  Couper, Copier) et le groupe « Spikes » sortent du manifeste livré. Ils restent seulement dans le
  harnais de développement. Un bouton grisé ou qui dit « pas encore implémenté » abîme la confiance plus
  qu'il n'informe.
- **Libellés : le verbe de Word, puis « Markdown ».** « Coller du Markdown », pas « Coller du MD » :
  « MD » n'évoque rien à cette personne. Le format de fichier garde son extension (« Fichier .md »), parce
  que c'est ce qu'elle voit dans l'Explorateur.
- **Infobulles (supertips), une phrase sur le résultat, pas sur le mécanisme :**
  - Coller du Markdown : « Colle le Markdown copié avec des titres, des listes, des tableaux et des
    diagrammes que vous pouvez modifier dans Word. »
  - Ouvrir un fichier .md : « Ouvre un fichier Markdown dans un nouveau document Word, avec ses
    diagrammes modifiables. »
  - Insérer un fichier .md : « Insère le contenu d'un fichier Markdown à l'emplacement du curseur. »
  - Réglages : « SmartArt, graphiques Word, thème et icônes du volet. »
- **Touches d'accès (KeyTips) :** Word les attribue lui-même. On ne les force pas.
- **Taille des boutons :** Word la choisit selon la place disponible (petite taille au spike 3). Le groupe
  doit être lisible en petite comme en grande taille.

## 2.4 Le volet

**Rôle : le volet est le reçu de l'action, sa seconde chance, et le Markdown de ce qu'on regarde.** Le
bouton du ruban fait l'action ; le volet dit ce qui s'est passé et permet de recommencer. On n'y lance pas
un parcours en plusieurs étapes. Entre deux actions, il montre en direct le Markdown du document, qui suit
le curseur (D11) : le pendant de l'aperçu Markdown de VS Code, dans l'autre sens.

- **Ouverture = action.** « Coller du Markdown » ouvre le volet, qui colle aussitôt, comme un Ctrl+V.
  Si le volet est déjà ouvert, le bouton relance le collage. Quand le volet ne peut pas lire le
  presse-papiers (pas de focus, permission refusée, et toujours dans Word sur le web : vérifié le
  2026-12-06, volet cliqué à la main, rien n'a été collé), la carte renvoie à la zone Markdown → Word :
  « Word ne laisse pas le volet lire le presse-papiers : cliquez dans la zone ci-dessus, puis Ctrl+V. » Depuis le runtime partagé (2026-12-05),
  chaque bouton est une commande de la page du volet, qui affiche le volet puis agit : le volet a alors
  le focus, et le presse-papiers avec lui (§2.13, lot 3).
- **Emplacement de l'insertion :** le contenu va là où était le curseur **au moment du clic**, même si
  la personne a cliqué ailleurs pendant la conversion. La sélection est lue au clic et suivie
  (`trackedObjects`), puis remplacée à la fin de la conversion. Après l'insertion, le curseur se place
  juste après le contenu collé, comme pour un Ctrl+V.
- **Une zone par sens, nommée par son sens, et un seul geste par zone** (décision du mainteneur,
  2026-12-06). Avant, la vue de collage disait « coller » cinq fois pour deux gestes (le bouton qui lit le
  presse-papiers, la zone où l'on colle soi-même), sans dire lequel prendre ; le sens n'était jamais
  montré, et la seule zone qui gardait du texte était la sortie. **Disposition**, de haut en bas, sur une
  seule colonne qui tient dans 320 px de large :
  1. **Markdown → Word.** Une zone en pointillés : « Collez du Markdown ici (Ctrl+V) ou déposez un fichier
     .md ». C'est la seule entrée du volet, la même sur le web et sous Windows. Ce qu'on y colle ou dépose
     va au curseur ; la zone ne garde rien (pas de tampon : Word sait annuler un collage par Ctrl+Z, un
     bouton « Insérer » serait un clic de plus à chaque fois) et ne prend pas la frappe (ce n'est pas un
     éditeur). En dessous, un lien « Choisir un fichier .md ». Plus de bouton « Coller du Markdown » dans
     le volet : il doublait la zone, et dans Word sur le web il ne pouvait pas aboutir. Le bouton du ruban
     reste le raccourci, sur le web aussi (décidé le 2026-12-06) : il y ouvre le volet sur la zone, avec la
     consigne de coller ; le masquer là demanderait un second manifeste ou `Office.ribbon` au démarrage, pour
     un bouton qui mène quand même au bon geste.
  2. **Word → Markdown.** Le Markdown en direct du document (ci-dessous), avec deux boutons à son titre,
     qui portent sur tout le document : « Tout copier » (« tout », parce que « Copier en Markdown » du ruban
     et du clic droit prend la sélection) et « Enregistrer en .md… », la même commande que dans le menu
     Fichier .md du ruban (décidés le 2026-12-06). « Enregistrer » reste visible quand le document est trop
     grand pour le direct : c'est justement ce que l'indication propose alors.
     Sous le Markdown, un lien « Vérifier ce que Markdown garde » (2026-12-31, ADR 0023) : la carte dit si tout le contenu et
     la structure du document reviendraient de Markdown, et sinon ses notes, ouvertes, disent quoi et où. Un lien et non un
     troisième bouton : c'est une question, rien n'est écrit. Les images n'y comptent pas (Markdown les montre), mais une note
     dit que le volet n'écrit pas leurs fichiers.

  Les deux zones se distinguent d'un coup d'œil, à la manière des volets de Word (décision du 2026-12-06) :
  un filet les sépare, leur titre a un cran de plus que le texte (Fluent « Subtitle 2 » : 16 px, semi-gras,
  couleur du texte) et chaque nom y porte devant lui l'icône du complément : le « M↓ » devant Markdown, une
  page devant Word. Ce titre est le même dans les six langues (deux noms de produit) : il est écrit dans la
  page, pas traduit. Ni carte ni titre colorés : un essai le même jour avec un bandeau et un titre de couleur
  par sens faisait page web, pas Word. Si la langue ne laisse pas la place au titre et au bouton « Tout
  copier » sur une ligne, le bouton passe dessous, à droite ; le titre ne se coupe pas. Une icône
  par geste du volet, du style choisi dans les Réglages : « Choisir un fichier .md » et « Tout copier ». Le
  choix « Au curseur | Nouveau document » et les liens du pied sont en mots seuls, comme les choix de Word.
  3. **Carte d'état** de la dernière action (une icône d'état, une phrase, puis le bilan, §2.5), avec ses
     **notes** repliées (« 2 notes » s'ouvre en liste, une note par diagramme concerné, dans le
     vocabulaire de l'utilisateur). Elle se place **sous la zone du sens de l'action** : sous la zone
     d'entrée pour Coller, Ouvrir et Insérer ; sous le titre Word → Markdown pour Copier, Couper et
     Enregistrer en .md. Sans action, pas de carte : les mots de chaque zone disent quoi faire.
  4. **Pied de volet** : la ligne du moteur (« Pandoc 3.x, dans Word : rien n'est envoyé nulle
     part »), puis les liens « Réglages » et « Aide ». L'aide renvoie au manuel en ligne.
- **Pas d'en-tête dans le volet** : Word affiche déjà le nom de l'add-in en haut du volet. Le répéter
  coûte une ligne sur une surface étroite.
- **Vues :** une seule page avec trois vues, la vue principale (les deux zones), l'éditeur de diagramme (§2.16) et *Réglages*. Les boutons
  du ruban sont des commandes de la page (runtime partagé) : « Ouvrir un fichier .md » et « Insérer un
  fichier .md » affichent au-dessus de la zone d'entrée le choix « Au curseur | Nouveau document », et la
  zone dit alors où va son Markdown ; « Enregistrer en .md » convertit aussitôt, la carte demandant le clic
  qu'exige la boîte Enregistrer sous quand celui du ruban est trop ancien.
- **Markdown en direct (D11)**, dans la zone Word → Markdown, sur toute la hauteur qui reste : le Markdown de **tout le document**, côte à côte avec la page, comme
  la source à côté de l'aperçu dans VS Code. Il est en lecture seule et le dit en mots au-dessus du texte,
  comme la barre de titre de Word dit « Lecture seule » : « modifiez le document dans Word, ce Markdown
  suit » (2026-12-06, retour du mainteneur : rien ne montrait que taper ici ne changeait pas Word). La ligne du paragraphe où est le curseur est marquée et
  gardée visible ; un clic sur une ligne amène le curseur de Word au début de son paragraphe, et Word y
  défile. Word ne donne pas aux compléments sa position de défilement : c'est le curseur qu'on suit, pas
  le défilement. Le Markdown est refait à chaque modification d'un paragraphe (WordApi 1.6 ; sinon à
  l'affichage du volet et après chaque action), 800 ms après la dernière, ou quatre fois le temps que Word a
  mis à donner le document la fois précédente si c'est plus long ; la ligne du curseur, 150 ms après le
  dernier changement de sélection. Word est figé pendant qu'il donne le document (`getOoxml()`, ~0,45 s pour
  53 pages) : sur un long document, qui tape avec de courtes pauses ne le sent pas, la mise à jour vient à
  l'arrêt. Une seule mise à jour à la fois : une modification pendant l'une en demande une autre après,
  au lieu d'une seconde conversion en file dans le worker. Les paragraphes sont retrouvés dans le Markdown
  par leur texte, dans l'ordre (`live-map.mjs`), texte lu dans le flat OPC par le worker
  (`word-paragraphs.mjs`) plutôt que demandé à Word, qui en était figé deux fois plus longtemps. Le bouton « Tout copier » met tout le Markdown dans le presse-papiers. Quand Word refuse
  l'écriture dans le presse-papiers (Copier, Copier en Markdown, Couper en Markdown, ou Enregistrer en .md
  sans fichier possible), la même zone montre le Markdown en texte simple, sélectionné, et la carte dit
  « Ctrl+C » : pas de seconde zone. Elle revient au document dès que la sélection ou le contenu de Word
  change. En
  lecture seule : c'est le texte qu'« Enregistrer en .md » écrirait, avec les mêmes notes (liens, images,
  dessins, tableaux). L'en-tête YAML y est donc (langue, en-tête et pied de page, depuis le 2026-12-28) ; ses
  lignes, titre compris, suivent la frappe à l'arrêt seulement. Les diagrammes y sont écrits à
  partir de leur texte gardé (ADR 0018, depuis le 2026-12-28) ; le worker ne les redessine que quand ils changent. Garde-fous : rien n'est converti quand le volet est caché ou pendant une action ; au-delà de 5
  millions de caractères de contenu Word (images comprises), le bloc renvoie à « Enregistrer en .md » au
  lieu de convertir.
- **Un seul éditeur, celui du texte d'un diagramme** (§2.16, D12, 2026-12-13 ; avant : « jamais d'éditeur dans le
  volet »). Les formes se modifient dans Word, avec les outils de Word (principe directeur et cahier des charges §2).
  La zone Markdown → Word reçoit un collage ou un fichier ; la frappe n'y fait rien.

## 2.5 Les états du volet

Même schéma à quatre états que dans VS Code, sur la carte d'état :

| État | Ce que montre le volet | Règle |
|---|---|---|
| **Premier usage** | « Première utilisation : téléchargement du moteur de conversion, 63 Mo, une seule fois », avec une barre en Mo | Le contenu du presse-papiers est lu tout de suite et gardé. Le collage se fait dès que le moteur est prêt, sans second clic. |
| **En cours** | « Collage… », puis « Collage… diagrammes 2 sur 5 » ; le bouton principal est désactivé | Toujours un signe de vie : la conversion d'un long document prend plusieurs secondes. |
| **Succès** | ✓ « Collé : 3 diagrammes (2 SmartArt, 1 graphique Word) » ; « 2 notes » en dessous s'il y en a | Le bilan reprend la répartition de `planRendering()`, avec le vocabulaire du CodeLens de VS Code. |
| **Erreur** | Bandeau : ce qui s'est passé, puis une action (§2.10) | Pas de trace de pile. Les détails vont dans « Copier les détails techniques ». |

L'état reste affiché jusqu'à l'action suivante. Un collage sans aucun diagramme dit seulement « Collé. ».

Pour « Ouvrir un fichier .md » et « Insérer un fichier .md », la zone Markdown → Word attend un fichier
(déposé, ou par le lien « Choisir un fichier .md ») ou un collage, avec le choix « Au curseur | Nouveau
document » au-dessus. Les quatre états suivent ensuite, avec leur propre verbe.

## 2.6 Vocabulaire et textes

Les conventions de la Partie 1 s'appliquent telles quelles, en particulier **le même verbe du bouton à
la confirmation** :

| Bouton | En cours | Fait |
|---|---|---|
| Coller du Markdown | Collage… | Collé |
| Ouvrir un fichier .md | Ouverture… | Ouvert dans un nouveau document |
| Insérer un fichier .md | Insertion… | Inséré |
| Copier en Markdown (lot 2) | Copie… | Copié |
| Couper en Markdown (lot 2) | (comme Copier) | Coupé |
| Enregistrer en .md (lot 2) | Enregistrement… | Enregistré |
| Vérifier ce que Markdown garde | Vérification… | (le verdict, en une phrase) |

À corriger dans le volet actuel : « Conversion… » puis « Insertion dans le document… » cassent la
règle. Ils deviennent « Collage… ».

**« Diagramme », jamais « schéma ».** L'extension, le site et la documentation disent « diagramme » ;
le volet actuel dit « schéma », il s'aligne. Les autres termes viennent de la revue UX de l'extension
(`UX_REVIEW_2026-10.md` §3.1) : « SmartArt », « graphique Word », « formes modifiables ».

## 2.7 Le texte collé

Comportement déjà construit et vérifié, rappelé parce qu'il fait partie de l'expérience :

- Le texte prend les styles **du document de destination** (Normal, Légende), pas ceux de Pandoc
  (`destination-styles.mjs`). Coller dans un document en Times 14 donne du Times 14.
- Les diagrammes prennent la largeur de la zone de texte de la section, ou de sa colonne la plus étroite,
  et dans une cellule de tableau la largeur de la cellule moins ses marges intérieures (`page-extent.mjs`,
  `Range.parentTableCellOrNullObject`, WordApi 1.3). Les SmartArt trop larges sont réduits.
- **Nouveau au lot 1 : du Mermaid seul**, sans clôture ` ```mermaid ` (la première ligne est un type de
  diagramme connu, `flowchart`, `sequenceDiagram`…), est collé comme un diagramme. La règle est celle de
  l'extension pour un fichier `.mmd` (`wrapMermaidSource`). C'est le cas le plus courant quand on copie
  depuis mermaid.live ou une IA.
- Un diagramme que le moteur ne sait pas dessiner reste un bloc de code, et une note le dit. Le reste
  du document est collé quand même.
- Une image à chemin relatif ne peut pas être lue depuis le presse-papiers. Elle est omise, et une note
  le dit.

## 2.8 Réglages

Le document de destination décide de la mise en page et de la typographie. Les réglages de l'extension
qui portent sur la page (format, marges, polices, table des matières, dossier de sortie, modèle) n'ont
donc pas de sens ici. Il reste ceux des diagrammes, avec les **mêmes valeurs par défaut que
l'extension** :

| Réglage | Défaut | Note |
|---|---|---|
| SmartArt | activé | Même phrase d'aide que sur le site |
| Style des SmartArt | coloré | Mêmes choix que `smartArt.style` |
| Graphiques Word | activés | Même phrase d'aide que sur le site |
| Garder le texte des diagrammes | activé | Le texte Mermaid ou PlantUML reste dans le document (§2.16). L'aide dit qu'il part avec le fichier ; dessous, « Retirer les textes de ce document » |
| Thème du volet | comme Word | Clair, Sombre ou « Comme Word » (§2.11) |
| Style d'icônes | Markdown (C) | Markdown (C), Geste de Word (A), Losange (B), montrés en vignettes. Le ruban reste en C (D9) : le réglage l'annonce. |

Ces choix sont rangés dans le stockage local de l'add-in : par personne et par poste, jamais dans le
document. (Le texte des diagrammes, lui, y est : c'est du contenu, annoncé et retirable.) Les *settings* d'Office écriraient des données de l'add-in dans le fichier de la personne,
qui les enverrait sans le savoir à ses destinataires. Un lien « Rétablir les valeurs par défaut » est
proposé. « Ouvrir un fichier .md » utilise le modèle du projet, comme l'export de l'extension. Un
modèle d'entreprise serait un réglage du lot 3, seulement si quelqu'un le demande.

## 2.9 Premier contact

1. **À l'installation**, Word affiche une bulle sous le ruban (`GetStarted` du manifeste). Titre de
   32 caractères au plus : « Collez du Markdown dans Word ». Description : « Accueil > Coller du
   Markdown : titres, tableaux et diagrammes deviennent du vrai Word. » Le lien « En savoir plus »
   n'est pas affiché par Word, donc on n'y met rien d'utile.
2. **Au premier volet**, la carte d'état est remplacée par trois étapes courtes, illustrées : copier
   du Markdown (d'une IA, d'un wiki) ; le coller dans la zone Markdown → Word du volet (Ctrl+V), sans
   renvoyer au ruban puisqu'on est déjà dans le volet ; modifier les diagrammes comme
   n'importe quelle forme Word. La personne la ferme par « Compris », et elle ne revient plus. Ce
   premier volet coïncide avec le téléchargement du moteur, qui lui donne le temps d'être lu.
3. **Permission du presse-papiers** : au premier collage, WebView2 demande l'accès au presse-papiers
   (spike 1). Le volet l'annonce juste avant : « Word va vous demander l'accès au presse-papiers : il
   sert seulement à lire ce que vous collez. » Si la personne refuse, la carte renvoie à la zone
   Markdown → Word, sans message d'erreur.

## 2.10 Erreurs

Chaque cas dit ce qui s'est passé et propose une seule action. Les codes d'erreur d'Office.js qui
distinguent les cas marqués **à vérifier** seront relevés au lot 1, en provoquant chaque cas dans Word.
La zone Markdown → Word est toujours là, juste au-dessus de la carte : les cas du presse-papiers y
renvoient au lieu d'ajouter un bouton.

| Cas | Message | Action |
|---|---|---|
| Presse-papiers illisible : volet sans focus après le bouton du ruban (Word garde le focus dans le document, `window.focus()` ne le prend pas, vérifié le 2026-12-04), permission refusée, ou Word sur le web | Carte d'information : « Word ne laisse pas le volet lire le presse-papiers : cliquez dans la zone ci-dessus, puis Ctrl+V. » Il faut un clic dans la zone : sans focus, un Ctrl+V irait dans le document, en Markdown brut. | — (la zone, juste au-dessus) |
| Presse-papiers vide ou sans texte (une image) | « Le presse-papiers ne contient pas de texte. Copiez du Markdown, puis recommencez. » | Réessayer |
| Document protégé (Restreindre la modification). Vérifié le 2026-12-04 : Word renvoie `GeneralException` sur `insertOoxml`, le volet demande alors `Document.protectionType` (WordApiDesktop 1.4) | « Ce document est protégé contre les modifications. Levez la protection (Révision > Restreindre la modification), ou demandez une copie modifiable à son auteur. » | — |
| Curseur hors du corps du document : en-tête, pied de page, note, zone de texte, commentaire. Vérifié le 2026-12-04 pour l'en-tête : Word refuse dès la lecture de la mise en page ; le volet regarde `Range.parentBody.type` (WordApi 1.3) avant de convertir, corps et cellules de tableau acceptés. Contrôle de contenu verrouillé : **à vérifier** | « Word refuse le collage à cet endroit. Placez le curseur dans le corps du texte. » | Réessayer |
| Moteur non téléchargeable (hors ligne au premier usage, proxy d'entreprise) | « Le moteur de conversion (63 Mo) n'a pas pu être téléchargé. Vérifiez la connexion. » | Réessayer |
| Empreinte du moteur différente de celle attendue | « Le moteur téléchargé n'est pas celui attendu ; il n'a pas été lancé. » | Réessayer · Copier les détails techniques |
| Word sans WordApiDesktop 1.3 (Word sur le web, Word ancien) | Pas une erreur : une note « Taille des diagrammes : page Letter supposée ». | — |
| Toute autre erreur | « Le collage a échoué : <cause courte>. » | Copier les détails techniques |

« Copier les détails techniques » met dans le presse-papiers la version de l'add-in, celle de Word, la
plateforme, le message et la pile, prêts à coller dans un ticket. Le contenu de la personne n'y figure
jamais.

## 2.11 Thème, accessibilité, langues

- **Le volet suit le thème de Word, pas celui de Windows**, sauf si la personne choisit Clair ou Sombre
  dans les réglages (D9). `prefers-color-scheme` suit Windows : un
  Word en thème Noir sur un Windows clair afficherait sinon un volet blanc. `Office.context.officeTheme`
  est disponible dans Word sur Windows, Mac, le web et iOS (`bodyBackgroundColor`, `isDarkTheme`…). Le
  volet en tire ses couleurs, et garde `prefers-color-scheme` en repli.
- **Couleurs propres au projet**, jamais la valeur de marque de Word. L'accent du volet est le bleu
  « docx » du site (`--fmt-docx` `#2f5d9e`, sombre `#79a2e0`), qui évoque Word sans être son bleu.
- **Aspect :** celui de Fluent, la grammaire visuelle d'Office (Segoe UI, grille de 4 px, coins de
  4 px, boutons pleins pour l'action principale), écrit dans notre propre CSS. Aucune bibliothèque Fluent
  n'est ajoutée (règle 6 d'`AGENTS.md`), et rien n'est copié (CC0).
- **Surfaces neutres**, comme les volets de Word (décision du mainteneur, 2026-12-05) : la carte d'accueil,
  la roue d'attente et la barre de progression n'ont que le gris des surfaces et le bleu de l'accent ; le
  violet du projet reste sur la pastille des icônes A et B. La couleur n'est que dans les icônes du
  complément (§2.12), comme dans Word ; les icônes d'interface du volet (pouces de « Résultat correct ? »,
  dessinés par nous) restent au trait et monochromes, jamais d'emoji.
- **Accessibilité :** tout se fait au clavier, le focus est toujours visible, la carte d'état est une
  région `aria-live`. Le contraste élevé de Windows est respecté (`forced-colors`). Le volet reste
  lisible à 320 px et à 200 % de zoom.
- **Langues :** la langue de Word (`displayLanguage`) choisit les chaînes du volet ; le ruban est
  traduit par les `Override` du manifeste. Les six langues de l'extension sont là dès le lot 1 (décision
  du 2026-12-05) : l'anglais par défaut, un `Override` par langue d'affichage d'Office pour les cinq autres
  (fr-FR, fr-CA, de-DE, es-ES, es-MX, ru-RU, zh-CN ; Office ne retombe pas d'une région sur l'autre). Word
  en chinois traditionnel reçoit l'anglais, pas le chinois simplifié.

## 2.12 Icônes

Un add-in se juge d'abord à son ruban, où ses icônes côtoient celles de Microsoft. Une icône floue,
trop chargée ou d'un autre style s'y voit tout de suite.

**Ce qu'il faut produire.** L'icône de l'add-in (liste des compléments, bulle d'installation), l'icône
du groupe (affichée seule quand le groupe se replie) et une icône par commande : Coller du Markdown,
Fichier .md, Ouvrir un fichier .md, Insérer un fichier .md, Réglages ; au lot 2 : Copier, Couper,
Enregistrer. Chacune en 16, 20, 24, 32, 40, 48, 64 et 80 px, les tailles que le manifeste accepte (96 n'en fait
pas partie). Le manifeste exige 16, 32 et 80 px ; les autres servent aux écrans à 125-300 %. Au lot 1,
cela fait 6 icônes × 8 tailles.

**La charte de Microsoft pour les icônes d'add-in**, à suivre parce que c'est ce qui fait qu'une icône
« appartient » au ruban :

- style *monoline* : contour de 1 px jusqu'à 32 px, 2 px de 40 à 80 px ;
- marge intérieure : 0 px à 16, 1 px à 20 et 24, 2 px à 32 et 40, 3 px à 48, 4 px à 64, 5 px à 80 ;
- couleurs en aplat (ni dégradé ni ombre). Une palette restreinte : quatre gris, puis bleu, vert,
  jaune, rouge et violet. Une couleur en plus du contour et du remplissage, deux au plus ;
- deux éléments au plus : un **sujet** centré et un **modificateur** en bas à droite. Les découpes ont
  l'épaisseur du trait ;
- **pas de texte dans l'icône** ;
- PNG 32 bits à fond transparent.

**Notre langage, proposé :**

- **Le sujet reprend la métaphore que Word utilise pour la même action** : presse-papiers pour Coller,
  deux feuilles pour Copier, ciseaux pour Couper, dossier ouvert, document avec une flèche d'entrée,
  disquette, engrenage. La personne reconnaît l'action sans lire. Le dessin est le nôtre : on ne reprend
  aucun fichier d'icône Fluent, même sous licence MIT, pour rester entièrement CC0.
- **Le modificateur est le même partout** : le losange de l'icône du projet (losange scindé, graphe |
  texte), réduit en pastille en bas à droite. Il signifie « en Markdown, avec ses diagrammes », et c'est
  lui qui fait la famille. L'icône du groupe et celle de l'add-in sont le losange seul.
- **Couleur :** contour gris foncé, remplissage clair, et la pastille dans le violet du projet. La palette
  de Microsoft compte un violet ; on prend une nuance à nous, proche de celle de l'icône de l'extension.
- **Couleur du style C (ruban, décision du 2026-12-06) :** la couleur aide à lire. Le « M↓ » est dans le
  bleu de l'accent du volet (`#2f5d9e`), et chaque action dans la couleur que Word lui donne
  traditionnellement, en nuances à nous : presse-papiers fauve (Coller), feuille bleu clair à lignes
  bleues (Copier), anneaux bleus (Couper), dossier jaune (Ouvrir), disquette bleue (Enregistrer), flèche
  bleue (Insérer), lignes bleues (Fichier .md), engrenage gris (Réglages). Deux couleurs au plus par
  icône, le contour reste gris foncé, et les aplats restent assez clairs pour le ruban Noir.

**Les deux pièges, et comment on les traite :**

1. **Les petites tailles.** Une icône réduite de 32 à 16 px devient floue. Les tailles 16 et 20 sont donc
   **dessinées à part, au pixel** : traits sur des coordonnées entières, et une pastille simplifiée à
   16 px (losange plein, non scindé). Pour le ruban (style C), chaque taille est placée sur sa propre
   grille de pixels (`assets/icons/icons.mjs`), pas réduite d'un seul dessin.
2. **Les thèmes sombres.** Une icône d'add-in ne change pas avec le thème de Word, alors que celles de
   Microsoft le font. Un contour foncé sur fond clair reste lisible sur le ruban Noir de Word : c'est
   l'usage d'Office, et c'est pourquoi le remplissage clair est imposé. Chaque icône est vérifiée sur les
   quatre thèmes de Word (Couleur, Gris foncé, Noir, Blanc) et en contraste élevé.

**Comment on choisit (la beauté se juge, elle ne se spécifie pas) :**

1. **Une planche de recherche** publiée en page partagée, avec deux ou trois directions : A, la
   métaphore de Word avec la pastille losange (recommandée) ; B, le losange seul, décliné par action ;
   C, la marque Markdown (le « M↓ », dans le domaine public), qui contredit la règle « pas de texte » et
   n'est montrée qu'en comparaison. Chaque icône apparaît à 100, 150 et 200 %, sur les quatre fonds de
   Word, **à côté d'une capture du vrai ruban de Word** : une icône se juge parmi ses voisines, pas
   seule sur fond blanc.
2. **Le mainteneur choisit une direction.** On n'itère ensuite que celle-là.
3. **Un test sans libellé :** les icônes à 16 px, sans texte, doivent suffire à deviner l'action.
4. **Fabrication :** maîtres SVG dans le dépôt (`packages/word-addin/assets/icons/`), PNG générés par un
   script qui passe par le navigateur sans interface déjà utilisé pour les captures (aucune nouvelle
   dépendance), PNG versionnés.
5. **Vérification dans Word :** captures du ruban (PrintWindow) en thèmes Couleur et Noir, à 100 % et
   150 % d'échelle d'affichage.

## 2.13 Lots

- **Lot 1, l'add-in livrable avec ce qui existe :**
  - ruban final : groupe « Markdown » avec Coller, Fichier .md (Ouvrir, Insérer) et Réglages ;
    harnais des spikes sorti du manifeste livré ; nom, description et `GetStarted` ;
  - volet refait selon les §2.4 à 2.11 : états, textes, bilan, notes, thème de Word, insertion à la
    sélection du clic, Mermaid seul, vue Réglages ;
  - icônes (§2.12) ; français et anglais ;
  - vérification dans Word avec de vrais clics : collage, refus de permission, chaque erreur du §2.10
    provoquée, captures du volet et du ruban.
- **Lot 2, le sens Word → Markdown :** Copier, Couper, Enregistrer en .md, et le clic droit « Copier en
  Markdown ». Il dépend du convertisseur OOXML → Markdown (ADR 0008 §4, dimensionné par le spike 2), qui
  aura sa propre spec. Le même convertisseur sert à « Paste Word as MD » dans `TODO.md`.
  **Avancé au premier lancement public le 2026-12-05** (souhait du mainteneur : l'add-in sort avec un
  aller-retour). Convertisseur : Pandoc (`pandoc.wasm`) sur le flat OPC de `getOoxml()`, dans les limites
  de l'ADR 0014 (`packages/web/src/word-markdown.mjs`) ; suite et paliers dans `TODO.md`, ordre de travail, point 0, et §5.2.
- **Lot 3, confort et diffusion :** *shared runtime* (raccourcis clavier, moteur gardé chargé entre deux
  ouvertures du volet), vérification sur Word pour Mac et Word sur le web,
  distribution (Marketplace) ; l'hébergement est tranché (§2.14, D8). **La soumission à la boutique est
  avancée au lot 1 le 2026-12-05** (son examen prend des semaines) ; le reste du lot 3 ne bouge pas.
  **Raccourcis, essai du 2026-12-05** (Word 16.0.20625 sur Windows, add-in d'essai à part :
  `manifest-spike-shortcuts.xml`, `src/shortcuts.js`, vrais appuis de touches). Ctrl+Maj+Alt+C, X et V
  déclenchent bien une action du *shared runtime*. L'action trouve la page sans focus, et Word refuse alors
  le presse-papiers (« Document is not focused »). `focus()` sur la page ou sur un champ n'y change rien.
  `Office.addin.showAsTaskpane()` donne le focus au volet, et l'écriture comme la lecture réussissent alors.
  Si le volet était fermé, `Office.addin.hide()` juste après rend le focus au document : la frappe
  suivante y arrive, et le volet n'a fait qu'apparaître un instant. S'il était ouvert, le focus reste
  dans le volet (resélectionner par l'API Word ne le rend pas). C et X sont libres dans Word ; **V ne
  l'est pas** : Ctrl+Maj+Alt+V est « Insertion automatique », et Office demande à la première frappe
  laquelle des deux actions garder (choix par personne, annulable par « Réinitialiser les préférences de
  raccourci des compléments Office »). Conséquence pour la mise en œuvre : le volet (`pane.html`) devient
  la page du runtime partagé, une seule adresse pour tous les boutons, la vue choisie par la commande et
  non plus par l'adresse.
  **Fait le 2026-12-05** (branche `feat/word-addin-shared-runtime`, Word 16.0.20625, vrais clics et vrais
  appuis) : `pane.html` est le seul runtime (`lifetime="long"`, `SharedRuntime 1.1` exigé : Word 2205 et
  plus sous Windows, 16.61 sur Mac, Word sur le web) ; chaque bouton, l'entrée du clic droit et les
  raccourcis sont des `ExecuteFunction` associées dans `pane.mjs`, qui affichent le volet puis agissent.
  Coller, Copier et le clic droit réussissent du premier coup, y compris comme toute première commande
  (runtime chargé à ce moment) ; Ctrl+Maj+Alt+C, X et V avec le volet fermé le referment quand tout s'est
  bien passé sans rien à lire, et la frappe suivante va au document ; avec le volet ouvert, il reste
  ouvert, le focus dedans. Raccourcis dans `src/shortcuts.json` (D10 : V gardé). Constats : le nom de
  l'action dans la boîte de conflit d'Office est en anglais (« Paste Markdown ») ; l'entrée du clic droit
  n'a reparu qu'après un redémarrage de Word, quand le manifeste a changé.

## 2.14 Décisions du mainteneur

**Tranchées le 2026-12-04**, toutes comme recommandé, sauf les icônes (D6, D9 : C plutôt que A, choisi sur la planche). Les garde-fous de la dernière colonne font partie
de la décision.

| # | Question | Décision | Pourquoi, et garde-fous |
|---|---|---|---|
| D1 | Groupe sur l'Accueil ou onglet « Markdown » à part ? | **Accueil** | Coller est quotidien : un onglet à part coûte un clic par collage et s'oublie. Le presse-papiers de Word y est, avec nos verbes. Un seul groupe (spike 3) dont l'icône se reconnaît repliée. Rouvrable au lot 2 si les commandes ne tiennent plus : c'est le manifeste seul. |
| D2 | Montrer Copier, Couper et Enregistrer avant le lot 2 ? | **Non** | Aucun bouton qui ne marche pas. Les ajouter au lot 2 ne touche que le manifeste. |
| D3 | « Ouvrir un fichier .md » crée-t-il un nouveau document ? | **Oui** | Le `.docx` complet de Pandoc est ouvert tel quel par `createDocument(base64).open()`, avec le modèle du projet, comme l'export de l'extension ; ouvrir ne touche jamais au document en cours. **À vérifier :** le focus passe au nouveau document, et le comportement de Word sur le web. Si `createDocument` échoue, « Ouvrir » sort du menu ; il n'insère jamais à sa place dans le document en cours. |
| D4 | Le volet colle-t-il dès son ouverture ? | **Oui** | Un clic, un collage, comme Ctrl+V. Garde-fous : seule l'ouverture par le bouton Coller colle (pas Réglages, pas le menu Compléments, pas un rechargement du volet par Word) ; le collage est une seule opération, annulée par un seul Ctrl+Z (vérifié dans Word le 2026-12-04). **Constat du 2026-12-04, avec de vrais clics :** Word garde le plus souvent le focus dans le document à l'ouverture du volet, et le presse-papiers ne peut alors pas être lu (3 essais sur 3 ; 1 lecture réussie sur 5 au spike 1). Le volet le dit et demande un clic sur son propre bouton, qui colle du premier coup (§2.10). Le collage dès l'ouverture reste tenté quand le volet a le focus. **Depuis le runtime partagé (2026-12-05, vrais clics)** : le bouton du ruban est une commande qui affiche le volet avec le focus, et le collage réussit du premier coup ; le clic sur le bouton du volet n'est plus qu'un repli. |
| D5 | Clic droit « Copier en Markdown » au lot 2 ? | **Oui, sur le principe** | Geste naturel de la copie sur une sélection (`ContextMenuText`). Coût connu : une *function command* n'a pas le presse-papiers (spike 1), donc le clic droit ouvre le volet, qui copie et dit « Copié ». Retour partiel sur l'ADR 0008, détaillé dans la spec du lot 2. **Depuis le runtime partagé (2026-12-05, vrais clics)** : l'entrée du clic droit copie du premier coup, comme le bouton du ruban. |
| D6 | Direction des icônes | **C sur le ruban** (planche du 2026-12-04, revenant sur la recommandation A) | Voir D9. |
| D7 | « Diagramme » ou « schéma » | **Diagramme** | Le mot de l'extension, du site, du manuel et du core. |
| D9 | Icônes et apparence (2026-12-04, après la planche) | **C par défaut ; A et B proposés comme styles dans le volet ; thème du volet réglable** | Le « M↓ » est un symbole reconnu, pas un mot : l'écart avec « pas de texte » de la charte de Microsoft est assumé. Word ne laisse pas un add-in changer les icônes de son ruban pendant qu'il tourne (`Office.ribbon.requestUpdate` ne change que `enabled` et `visible` ; les onglets contextuels, qui prennent des icônes à la volée, n'existent que dans Excel ; Microsoft Learn, 2026-12-04) : le ruban est donc toujours en C. Le réglage « Style d'icônes » change les icônes du volet. L'icône de l'add-in (liste des compléments, bulle d'installation) reste le losange du projet, comme sur la Marketplace de VS Code. |
| D8 | Où servir les pages de l'add-in ? | **GitHub Pages, sous `/word/`** | Même moteur, même `pandoc.wasm` épinglé, même déploiement. Seule différence de sécurité, limitée à `/word/` : Office.js chargé depuis `appsforoffice.microsoft.com`, exigé par Microsoft, autorisé par la CSP de ces seules pages (une CSP par page, en `<meta>`, puisque Pages ne règle pas les en-têtes) ; le convertisseur garde « aucun script tiers ». Ligne ajoutée au tableau Sécurité d'`AGENTS.md`. La diffusion (Marketplace) reste au lot 3. |
| D11 | Le volet sert-il entre deux actions ? (2026-12-05) | **Oui : le Markdown en direct du document, côte à côte avec la page** | Le ruban et le clic droit font les actions ; le volet reste (il donne le presse-papiers aux commandes, porte les notes, les erreurs et les secours) et devient utile en permanence : Word montre le rendu, le volet la source, comme l'aperçu de VS Code à l'envers, chacun suivant l'autre (curseur → ligne, clic sur une ligne → paragraphe). Revient sur « pas d'aperçu dans le volet » (§2.15) pour le seul Markdown, en lecture seule. Garde-fous : jamais éditable, rien n'en revient vers le document (un aller-retour de mise en forme serait un éditeur, et perdrait ce que Markdown ne porte pas) ; un diagramme y apparaît comme `[drawing: …]`, sa source Mermaid n'étant pas gardée dans le `.docx`. |
| D12 | Un éditeur de diagrammes dans le volet ? (2026-12-13) | **Oui, pour le texte Mermaid ou PlantUML d'un diagramme** | Revient sur « jamais d'éditeur dans le volet » (§2.4, §2.15, D11). Ajouter une étape obligeait à retrouver le Markdown et à tout recoller. Garde-fous : le texte, jamais les formes ; un seul diagramme à la fois ; le texte gardé dans le document est annoncé et se retire ; les retouches faites dans Word sont reportées ou signalées (ADR 0016). |
| D10 | Ctrl+Maj+Alt+V pour Coller, alors que Word l'a pour « Insertion automatique » (2026-12-05) | **Garder V** | C, X, V : les trois raccourcis restent ceux du presse-papiers. Office demande une fois, à la première frappe, laquelle des deux actions garder ; le choix est par personne et s'annule par « Réinitialiser les préférences de raccourci des compléments Office ». |

## 2.15 Ce que l'add-in ne fait pas

- Pas d'éditeur de formes dans le volet (principe directeur) : le seul éditeur est celui du texte d'un diagramme
  (§2.16). Le Markdown en direct (D11) se lit et se
  copie, il ne s'édite pas, et rien n'en revient vers le document.
- Pas d'export vers PowerPoint ou LibreOffice depuis Word.
- Pas de lecture d'un `.docx` extérieur au pipeline avant la décision sur la ZIP bomb (règle 7
  d'`AGENTS.md`). Copier en Markdown lit la sélection par `getOoxml()` : c'est du XML que Word fournit, pas
  un paquet à décompresser, mais la question sera reposée dans la spec du lot 2.
- Aucune relation externe dans ce qui est inséré (règle 3) : le flat OPC passé à `insertOoxml` ne porte
  que des parties internes.

## 2.16 Modifier un diagramme (2026-12-13, ADR 0016)

- **Entrée :** un diagramme sélectionné dans Word fait apparaître en haut du volet un bandeau d'une ligne : « Un diagramme
  est sélectionné. [Modifier] ». Pas de bouton de ruban pour l'instant. Le bandeau apparaît aussi dans l'éditeur quand un
  autre diagramme est sélectionné.
- **La vue :** « Retour », le texte du diagramme, ce que le moteur en dit, l'aperçu sur fond blanc (la page, quel que soit
  le thème), « Mettre à jour » (Ctrl+Entrée), la carte, puis une phrase toujours là : les places et les tailles changées
  dans Word ne sont pas gardées. L'aperçu suit la frappe ; un texte en cours d'écriture laisse le dernier dessin en place.
- **Rien ne se perd sans le dire :** changements faits dans Word reportés (leur nombre) ou non reportables (signalés) ; dessin
  changé dans Word pendant l'édition : « Le remplacer » ou « Relire le diagramme » ; retour avec des changements non
  appliqués : « Les abandonner ». Si une commande du ruban fait quitter l'éditeur, le bandeau propose « Reprendre ».
- **Bouton inactif** quand le texte ne donne pas de diagramme : jamais un dessin remplacé par rien.
- **Mots :** « texte du diagramme », jamais « source ». Verbe : « Mettre à jour », « Mise à jour… », « Mis à jour ».
