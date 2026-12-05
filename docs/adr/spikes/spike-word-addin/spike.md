# Spikes de l'add-in Word (ADR 0008 §5) — 2026-12-02

Les trois spikes que l'ADR 0008 laissait au mainteneur, plus un quatrième (insertion des schémas du
moteur), exécutés par l'agent dans le Word desktop local, sans copie de résultat à la main.

Banc d'essai : Windows 11, Word 365 desktop FR 16.0.20625.20142 (WebView2, Edge 158), API Word 1.1 à
1.9. Harnais : `packages/word-addin/` sur la branche `feat/word-addin-spikes` (manifeste XML,
`dev-server.mjs` en HTTPS sur `localhost:3000` avec un certificat auto-signé de `dev-cert.ps1`, add-in
chargé par `sideload.ps1`). Chaque bouton envoie son résultat au serveur, qui l'écrit dans
`spike-output/` (non versionné). Les clics viennent de UI Automation et de vrais clics souris ; le
document source est écrit par Word COM (titres, gras, italique, police Consolas, listes à puces et
numérotées par style, lien, tableau 3×2 avec `bêta & <2>`).

## Mode opératoire

1. `npm run build -w packages/core`, puis `powershell -File packages/word-addin/dev-cert.ps1` (une
   fois ; Windows demande de faire confiance au certificat) et `sideload.ps1`.
2. `node packages/word-addin/dev-server.mjs`.
3. Ouvrir un document dans Word **lancé normalement** (pas par COM : un Word démarré en
   `/Automation` ne charge aucun add-in web).
4. Accueil > Compléments > *Compléments de Développeur* > « md2nativedocx (spikes) ». À refaire à
   chaque démarrage de Word : un add-in de développeur n'est pas rechargé tout seul.
5. Onglet « Spikes MD » : un bouton par spike ; résultats dans `packages/word-addin/spike-output/`.

Pour diagnostiquer un manifeste qui ne charge pas : la valeur par défaut de
`HKCU\Software\Microsoft\Office\16.0\WEF\Developer\RuntimeLogging` donne à Word un fichier où il
journalise l'analyse des manifestes.

## Spike 1 — presse-papiers

| Où | Focus | Permission | `readText` | `writeText` |
|---|---|---|---|---|
| *Function command* (bouton de ruban sans interface), clic UIA puis vrai clic souris | non | accordée | **refusé** | **refusé** |
| Volet ouvert depuis le menu Compléments, au chargement | non | à demander | refusé | refusé |
| Volet, premier clic sur un bouton du volet | oui | à demander | WebView2 affiche « localhost:3000 souhaite voir le texte et les images copiés dans le Presse-papiers » ; après « Autoriser », l'appel échoue quand même (le message a pris le focus) | refusé |
| Volet, clic suivant | oui | accordée | **lu** | **écrit**, relu à l'identique |
| Volet ouvert **par son bouton de ruban**, au chargement (après redémarrage de Word) | oui | accordée | **lu** (le Markdown déposé juste avant) | **écrit** |
| Volet, Ctrl+V dans une zone de texte (filet de sécurité du §3) | oui | sans objet | texte reçu à l'identique, `&` et `<` compris | sans objet |

Erreur des refus : `NotAllowedError: Document is not focused.`

Ce que ça montre :

1. **Une *function command* n'a jamais accès au presse-papiers, ni en lecture ni en écriture**, même
   permission accordée et même sur un vrai clic. Son runtime caché n'a pas le focus, et il est recréé
   à chaque clic (un `ready-commands` par appui). L'ADR 0008 §3 jugeait l'écriture « à faible
   risque » : c'est faux dans ce Word.
2. **Un volet ouvert par son bouton de ruban a le focus** et lit le presse-papiers dès son chargement,
   une fois la permission accordée. La permission est demandée une fois par origine et survit au
   redémarrage de Word.
3. Le collage manuel dans une zone de texte marche sans aucune permission.

## Spike 2 — `range.getOoxml()` sur une sélection ordinaire

Sélection : tout le document (une page). Résultat : 75 Ko de *flat OPC* (`pkg:package`), dont 4,5 Ko de
corps. Parties renvoyées : `document.xml` et ses relations, `styles.xml`, `numbering.xml`,
`theme1.xml`, `settings.xml`, `fontTable.xml`, `webSettings.xml`, et les parties `webextensions/` de
l'add-in lui-même.

- **Les styles sont référencés par leur identifiant localisé** : `Titre1`, `Titre2`, `Listepuces`,
  `Listenumros`, `Lienhypertexte`, `Grilledutableau` dans un Word français. Le nom stable est dans
  `styles.xml` (`w:name` : `heading 1`, `List Bullet`, `List Number`, `Hyperlink`, `Table Grid`). Un
  convertisseur inverse doit résoudre chaque `w:pStyle` par ce nom, jamais par l'identifiant.
- Les listes créées par style ne portent pas de `w:numPr` dans le paragraphe : la numérotation vient
  du style. Une liste créée comme le fait le bouton Puces (`ApplyBulletDefault`) porte le style
  `Paragraphedeliste` (`List Paragraph`) et un `w:numPr` en ligne : puce ou numéro se lit alors dans
  `numbering.xml`. Le convertisseur inverse doit gérer les deux formes.
- Le code en ligne n'est qu'une police (`w:rFonts` Consolas) : aucune marque sémantique.
- Gras et italique : `w:b`, `w:i` sur des runs séparés, propres.
- Lien : `w:hyperlink r:id` vers une relation `TargetMode="External"` du paquet renvoyé (à lire,
  jamais à réinjecter).
- Tableau : `w:tbl` simple, une cellule = un paragraphe.
- **Sélection partielle** (le mot « gras ») : un paragraphe avec un seul run `w:b`, mais toujours
  71 Ko de paquet (styles, numérotation, thème renvoyés en entier) et un `w:sectPr` générique (format
  Letter), pas celui du document.
- `getHtml()` donne le HTML « filtré » de Word (`charset=windows-1252` déclaré, classes
  `MsoListBullet`) : moins exploitable que l'OOXML.

## Spike 3 — rendu du ruban

- Le groupe « Markdown » et ses 5 boutons s'affichent dans l'onglet Accueil, en petite taille (3 + 2),
  avec l'icône du projet.
- **Un second groupe ajouté à l'Accueil a été masqué sans avertissement** (écran 1920 px, onglet
  plein). Les boutons des spikes sont passés sur un onglet à eux (`CustomTab` « Spikes MD »), où ils
  s'affichent. Pour la version réelle : un seul groupe sur l'Accueil, ou un onglet propre.

## Spike 4 — insertion des schémas du moteur par `insertOoxml`

Fragments de `renderDiagram()` enveloppés dans un *flat OPC* minimal (`dev-server.mjs`), insérés en fin
de corps : flowchart et séquence **acceptés**, et arrivés en **canevas natifs** (12 et 14 éléments),
modifiables comme tout dessin Word.

En enregistrant, Word écrit un repli VML dont les `id` reprennent les noms de formes du moteur, qui ne
sont pas uniques (`Participant Alice` en haut et en bas, `EdgeLabel`) : 3 erreurs sémantiques au
validateur Open XML, sans effet visible à la réouverture. Hors du périmètre de ce spike, noté dans
`TODO.md`.

## Conséquences pour l'ADR 0008

- « Coller du MD », « Copier en MD » et « Couper en MD » ne peuvent pas être des *function commands* :
  chacun ouvre un volet (`ShowTaskpane`), qui lit ou écrit le presse-papiers à son chargement, avec la
  zone de collage manuel en repli si la permission est refusée.
- Le convertisseur inverse OOXML → Markdown est dimensionné : corps WordprocessingML ordinaire, styles
  résolus par leur nom dans `styles.xml` du même paquet, code en ligne à déduire de la police.
- Coller du Markdown avec ses schémas natifs est faisable tel quel : `insertOoxml` accepte les
  fragments du moteur.

La sélection du document reste intacte quand un bouton de ruban ouvre le volet (mot « gras »,
positions 47-51 avant et après), comme le §2 de l'ADR le supposait. Non mesuré : ce que `getOoxml()`
renvoie pour une sélection qui contient un dessin.

## Spike 5 — raccourcis clavier (2026-12-05)

Add-in d'essai à part : `manifest-spike-shortcuts.xml` (*shared runtime*, `ExtendedOverrides` vers
`shortcuts.json`), `src/shortcuts.js`, chargé par `sideload.ps1 -Shortcuts`. Word 16.0.20625,
`SharedRuntime 1.1` et `KeyboardShortcuts 1.1` présents. Touches envoyées par `keybd_event` **avec les
codes de scan** : sans eux, Word ignorait le raccourci. Une seule façon de faire par appui, le focus remis
dans le document avant chaque appui, puis un « z » tapé pour voir où va la frappe.

| Avant d'écrire ou de lire | `document.hasFocus()` | Presse-papiers | La frappe suivante va dans |
|---|---|---|---|
| rien | non | refusé (« Document is not focused ») | le document |
| `focus()` d'un champ de la page | non | refusé | le document |
| `window.focus()` | non | refusé | le document |
| `Office.addin.showAsTaskpane()`, volet ouvert | oui | écrit / lu | le volet |
| idem, puis resélection par `Word.run` | oui | écrit | le volet |
| volet fermé : `showAsTaskpane()`, puis `Office.addin.hide()` | oui | écrit / lu | **le document** |

`execCommand('copy')` a renvoyé `false` dans tous les cas. Ctrl+Maj+Alt+C et X ne gênent aucun raccourci
de Word ; Ctrl+Maj+Alt+V est « Insertion automatique » : Office a demandé à la première frappe laquelle
garder (choisi ici : l'add-in, sur le poste du mainteneur ; réversible par « Réinitialiser les
préférences de raccourci des compléments Office »). Résultats bruts : `spike-output/shortcut-*`
(non versionnés).

Mis en œuvre le même jour dans l'add-in lui-même (`UX_SPEC.md` §2.13, lot 3) ; l'add-in d'essai
(`manifest-spike-shortcuts.xml`, `src/shortcuts.js`, `src/shortcuts.html`, `sideload.ps1 -Shortcuts`) a
alors été retiré du dépôt, son historique reste dans Git.
