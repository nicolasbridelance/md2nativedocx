# Dossier AppSource : le complément Word

Tout ce qu'il faut pour déposer le complément Word dans la boutique de Microsoft (AppSource, Partner
Center), et ce qui reste à faire avant. Préparé le 2026-12-06 (`TODO.md`, ordre de travail, point 0).

## État

| Élément | État |
|---|---|
| Manifeste de production | **Fait.** `https://md2nativedocx.com/word/manifest.xml`, écrit par `npm run build:site -w packages/word-addin` et déployé par `pages.yml` (39d88d0). `office-addin-manifest validate` (service de Microsoft) : « The manifest is valid », 2026-12-06. |
| Pages du complément en ligne | **Fait.** `https://md2nativedocx.com/word/pane.html` et ses icônes ; le harnais des spikes n'est pas publié. |
| Confidentialité, conditions, assistance | **Fait.** Six langues, `packages/web/src/text-pages.mjs`. URL ci-dessous. |
| Compte Partner Center | **Inscrit, vérification de l'entreprise à terminer (mainteneur).** Relevé le 2026-12-25 : le compte éditeur « Ennead Studio » existe (onglet *Developer* de *Legal info*), e-mail et emploi vérifiés, mais la vérification de l'entreprise est **rejetée** et attend un document officiel (bouton *Resolve*, PDF, trois envois au plus, réponse sous 5 jours selon Microsoft). Le nouveau Kbis, au nom d'Ennead Studio, est arrivé le 2026-12-24 : c'est le document à envoyer. Côté AI Cloud Partner Program (onglet *Partner*), la vérification est « Pending » : elle n'est pas commencée (*Start verification* ; Microsoft conseille d'avoir l'acte de la société, une preuve de propriété du domaine et une pièce d'identité). Le nom correspond au Kbis ; le numéro de rue y est écrit autrement, et Microsoft demande une correspondance exacte : à corriger dans *Legal info*, ce qui relance la vérification. |
| Essais Word sur le web | **Chrome fait (2026-12-06, version publiée le 2026-12-07) ; collage et copie marchent.** Politique 1120 : le complément doit marcher partout où ses ensembles requis existent. `SharedRuntime 1.1` existe sur Word pour Windows, Mac et le web : les trois seront testés par l'équipe de validation. Résultats et points ouverts : « Essai dans Word sur le web » plus bas. |
| Essais navigateurs | **En cours, bloquant.** Chrome fait ; Edge fait (2026-12-07 ; copie du volet corrigée, vérifiée en ligne le 2026-12-08) ; Firefox installé, à faire (WebDriver BiDi) ; Safari (macOS) à faire. |
| Essais Word pour Mac | **À faire, bloquant.** Fiche pas à pas pour la personne qui teste : `docs/store/essai-mac.md` (Word pour Mac et Word dans Safari, tableau de résultats à renvoyer). Raccourcis personnalisés : Word pour Mac 16.88 au moins, selon Microsoft. |
| Essai sans clavier | **À vérifier.** Toute fonction doit marcher au toucher seul. Les raccourcis Ctrl+Maj+Alt sont un plus ; chaque action a aussi son bouton. |
| Captures de la fiche | **Français (2026-12-18) et anglais (2026-12-19) faits.** Voir plus bas. |
| Essai du manifeste de production dans un vrai Word | **Fait sur le web, à faire sous Windows.** Word sur le web : chargé par « Charger mon complément », le groupe Markdown est apparu tout de suite dans l'onglet Accueil ; collage et copie faits. Sous Windows : à refaire avec ce manifeste (pas le registre de développement), et vérifier le point du TODO sur le groupe qui n'apparaît qu'après un passage par Compléments. |

Politique de référence : [Microsoft Marketplace certification policies, section 1120](https://learn.microsoft.com/en-us/legal/marketplace/certification-policies).
Conseils de fiche : [Create effective listings](https://learn.microsoft.com/en-us/partner-center/marketplace-offers/create-effective-office-store-listings).
Les tailles ci-dessous sont celles de ces pages au 2026-12-06 : les revérifier dans le formulaire de Partner Center au moment du dépôt.

## Essai dans Word sur le web (2026-12-06)

Chrome sous Windows, compte Microsoft personnel, document vide neuf, manifeste publié chargé par
« Compléments › Autres compléments › Mes compléments › Gérer mes compléments › Charger mon complément ».

Ce qui marche :

- Le groupe Markdown est dans l'onglet Accueil dès le chargement, avec ses cinq boutons ; le volet s'ouvre.
- **Collage** par la zone de texte du volet (Ctrl+V) : titre, gras, lien, tableau et flowchart en formes
  Word. Le volet dit « Collé : 1 diagramme » et une note : « page Letter supposée », Word sur le web ne
  donnant pas la mise en page.
- **Copie** de tout le document : le Markdown revient identique à celui de Word pour Windows, le flowchart
  en Mermaid (libellés entre guillemets), copié par Ctrl+C depuis le texte que le volet sélectionne.

Points ouverts :

1. **Le presse-papiers n'est jamais lu par le volet dans Word sur le web.** Le bouton du ruban, puis le
   bouton « Coller du Markdown » du volet, ont chaque fois mené au repli (zone de texte ; texte sélectionné
   pour Ctrl+C), qui fonctionne. Confirmé par un clic du mainteneur, Chrome au premier plan (2026-12-06) :
   rien n'a été collé. Cause probable : le cadre de Word sur le web ne délègue `clipboard-read` et
   `clipboard-write` qu'à `word-edit.officeapps.live.com`, et le volet est un cadre d'une autre origine.
   **Réglé par la refonte du volet** (UX_SPEC §2.4, 2026-12-06) : une zone par sens, la zone
   Markdown → Word (Ctrl+V ou fichier déposé) est la seule entrée du volet, sur le web comme sous Windows ;
   le bouton du ruban, sur le web, renvoie directement à cette zone. Notes pour l'équipe de validation
   adaptées. À refaire dans Word sur le web avec la version publiée.
2. **Tableau trop étroit** : dans le tableau collé, les colonnes coupent les mots (« Owne/r », « Revie/w »).
   Comparé le 2026-12-07 : Pandoc écrit le tableau en largeur automatique (`w:tblW w:type="auto"`, une
   `w:gridCol` par colonne, pas de `w:tcW`) ; Word pour Windows l'ajuste au contenu (« Colonne » : 52,8 pt,
   sur une ligne), Word sur le web le réduit au minimum et coupe le mot (« Colonn/e »). C'est donc la mise en
   page de Word sur le web, pas un XML invalide. Le corriger demanderait de réécrire les tableaux dans
   `document.xml` (largeur fixée ou en pourcentage), hors de la liste de la règle 7 d'AGENTS.md : **décision
   du mainteneur**. **Tranché le 2026-12-18 : partout.** Pandoc lit le Markdown avec `--columns=1` (CLI,
   moteur du navigateur, aperçu de VS Code) : chaque tableau prend toute la largeur (`w:tblW w:type="pct"`),
   ses colonnes en proportion des tirets de la ligne `|---|`. Une option de Pandoc, pas une retouche du
   paquet : la règle 7 n'est pas touchée. À revoir dans Word sur le web après le déploiement.
3. Restent Edge, Firefox et Safari, et Word pour Mac.

## Essai dans Word sur le web, version publiée (2026-12-07)

Chrome sous Windows, version déployée depuis `main` (5c94653 : retour Word → Markdown et volet refait),
complément déjà présent dans le ruban depuis le chargement de la veille.

- **Collage** : bouton « Coller du Markdown » du ruban → le volet s'ouvre sur sa zone Markdown → Word et le
  dit (« Word ne laisse pas le volet lire le presse-papiers ») ; Ctrl+V dans la zone : titre, gras, liste,
  flowchart et tableau collés, « Collé : 1 diagramme (1 SmartArt) », note « page Letter supposée ». Le
  point 1 ci-dessus est donc réglé dans la version publiée.
- **Copie** : tout sélectionné, « Copier en Markdown » du ruban → le volet propose son propre bouton
  (« Word ne laisse pas le volet écrire dans le presse-papiers à son ouverture ») ; un clic dessus copie. Le
  Markdown obtenu est **identique** au Markdown collé, le SmartArt redevenu le même `flowchart`.
- **Défaut trouvé et corrigé** (3ec3fa1) : dans un volet court, la carte d'état recouvrait les boutons
  « Tout copier » et « Enregistrer en .md… » et le Markdown en direct était réduit à un trait (la section
  avait une hauteur minimale fixe et tous ses éléments pouvaient rétrécir). À revoir dans Word sur le web
  après le déploiement.
- Le tableau reste trop étroit (point 2).

## Essai dans Word sur le web, Edge (2026-12-07)

Edge 158 sous Windows, même compte, document vide neuf. Les compléments chargés par « Charger mon
complément » le sont par navigateur : manifeste publié rechargé dans Edge, groupe Markdown aussitôt présent.

- **Collage** : comme sous Chrome (le volet ne lit pas le presse-papiers et le dit ; Ctrl+V dans la zone
  colle titre, gras, liste, SmartArt et tableau ; même tableau trop étroit).
- **Copie** : le retour en Markdown marche, mais **le bouton de copie du volet était refusé lui aussi**,
  « Tout copier » compris : le volet passait chaque fois au texte sélectionné pour Ctrl+C. Console d'Edge :
  « Permissions policy violation: The Clipboard API has been blocked » ; dans le cadre du volet,
  `document.featurePolicy.allowsFeature('clipboard-write')` vaut `false`. Word sur le web délègue donc
  `clipboard-write` au volet sous Chrome, pas sous Edge. Au vrai clic dans le volet, `execCommand('copy')`
  sur une zone de texte écrit bien le presse-papiers (vérifié, le Markdown y était).
- **Corrigé** (1f8d4c5) : les trois copies du volet passent par `writeClipboard` (API du presse-papiers,
  puis la commande de copie, puis le texte sélectionné si les deux échouent). **Vérifié en ligne le
  2026-12-08** : `clipboard-write` toujours refusé au volet, mais « Tout copier » et le bouton « Copier en
  Markdown » du volet (après la conversion) écrivent le Markdown dans le presse-papiers, carte « Copié. ».
- Essai refait par `scripts/word-web-cdp.mjs` : un Edge à part (profil dédié, port de débogage), piloté par
  le protocole du navigateur, sans toucher à l'écran ni à la souris de la personne ; les éléments sont trouvés
  par leur nom dans tous les cadres, le manifeste donné au champ fichier sans boîte de dialogue.
- Markdown obtenu : même contenu que la source ; les libellés de liens du flowchart (`|oui|`) reviennent
  dans les nœuds du SmartArt (`"oui : Traitement"`), le SmartArt ne portant pas de libellé de lien.

## Ce que Partner Center demande

| Champ | Valeur |
|---|---|
| Type d'offre | Complément Office (Office add-in) |
| Manifeste | `https://md2nativedocx.com/word/manifest.xml` (le télécharger et le déposer) |
| Nom | md2nativedocx |
| Prix | Gratuit |
| Catégories (jusqu'à 3) | Dans la liste de Partner Center, au plus près de : productivité, gestion de contenu, outils de développement |
| Mots-clés de recherche | Markdown ; Mermaid ; diagram |
| Politique de confidentialité | `https://md2nativedocx.com/privacy/` (fr : `/fr/confidentialite/`) |
| Conditions d'utilisation | `https://md2nativedocx.com/terms/` (fr : `/fr/conditions/`) |
| Assistance | `https://md2nativedocx.com/support/` (fr : `/fr/assistance/`) |
| Logo de la fiche | PNG entre 216 et 350 px de côté : `packages/word-addin/assets/logo-filled.png` (300 × 300) |
| Captures | PNG 1280 × 720, jusqu'à 5 |
| Langues de la fiche | Anglais d'abord, puis français ; allemand, espagnol, russe, chinois ensuite (le manifeste et le volet les ont déjà) |
| Pays | Tous |

## Textes de la fiche

Limites : nom 50 caractères (30 conseillés), résumé 100 caractères (70 conseillés, le message dans les 30
premiers), description 4 000 caractères.

### English

**Summary (≤ 100):**
Paste Markdown into Word: Mermaid diagrams become shapes and charts you can edit.

**Description:**

Paste Markdown into Word and get real Word content: headings, lists, tables, footnotes, code, equations, and
diagrams you can edit.

Most converters turn a Mermaid diagram into a picture. md2nativedocx turns it into Word objects: flowcharts
become shapes joined by connectors that stay attached when you move a box; processes, cycles, org charts and
timelines become SmartArt; pie, bar, line and radar charts become Word charts with Edit Data. The people who
get the document can fix a label or recolour a diagram in Word, without Markdown or the source file.

What the add-in does, from the Home tab:
• Paste Markdown: Markdown from an AI assistant, a README or a wiki becomes formatted Word text, in the styles
  and language of your document.
• Copy as Markdown and Cut as Markdown, also on the right-click menu: a selection becomes Markdown, and the
  diagrams this add-in made come back as Mermaid.
• Open, insert or save a .md file.
• Live Markdown: the whole document as Markdown beside the page, following the cursor.

All 32 Mermaid diagram types are covered, plus PlantUML sequence, class, state and activity diagrams.

Private by design: the conversion runs inside Word, on your computer. Your text is never sent anywhere, there
is no account and no tracking.

Free and open source (CC0, public domain). The same engine powers the md2nativedocx web converter, VS Code
extension and command line.

### Français

**Résumé (≤ 100) :**
Collez du Markdown dans Word : les diagrammes Mermaid deviennent des formes modifiables.

**Description :**

Collez du Markdown dans Word et obtenez du vrai Word : titres, listes, tableaux, notes, code, équations, et des
diagrammes que l'on peut modifier.

La plupart des convertisseurs font d'un diagramme Mermaid une image. md2nativedocx en fait des objets Word :
un organigramme de flux devient des formes reliées par des connecteurs, qui suivent quand on déplace une
case ; processus, cycles, organigrammes et frises deviennent des SmartArt ; les graphiques en secteurs, barres,
courbes et radar deviennent des graphiques Word, avec « Modifier les données ». Les personnes qui reçoivent le
document corrigent un libellé ou changent les couleurs dans Word, sans Markdown ni fichier source.

Ce que fait le complément, depuis l'onglet Accueil :
• Coller du Markdown : le Markdown d'un assistant IA, d'un README ou d'un wiki devient du texte Word mis en
  forme, dans les styles et la langue de votre document.
• Copier et Couper en Markdown, aussi au clic droit : la sélection devient du Markdown, et les diagrammes
  faits par le complément redeviennent du Mermaid.
• Ouvrir, insérer ou enregistrer un fichier .md.
• Markdown en direct : tout le document en Markdown à côté de la page, qui suit le curseur.

Les 32 types de diagrammes Mermaid sont pris en charge, ainsi que les diagrammes PlantUML de séquence, de
classes, d'états et d'activité.

Confidentiel par construction : la conversion se fait dans Word, sur votre ordinateur. Votre texte n'est
envoyé nulle part, sans compte ni pistage.

Gratuit et libre (CC0, domaine public). Le même moteur fait tourner le convertisseur en ligne md2nativedocx,
l'extension VS Code et la ligne de commande.

## Captures (1280 × 720, PNG)

Jeu français fait le 2026-12-18 : `docs/store/screenshots/fr/1.png` à `5.png`, document de démonstration
`docs/store/screenshots/demo-fr.md` (aucune donnée personnelle ; seules les initiales du compte apparaissent en haut à
droite). Jeu anglais fait le 2026-12-19 : `en/`,
même document en anglais (`demo-en.md`), Word sur le web en anglais. Sa capture 2 ne montre que la page : Word pour
Windows reprend la langue d'affichage du compte à chaque démarrage, son ruban reste en français sur ce poste.

1. **Coller du Markdown** (Word sur le web) : le groupe Markdown du ruban, le volet et son bilan, sur la page un titre,
   un tableau et un flowchart en formes Word. Légende : « Markdown in, real Word out. »
2. **Le diagramme se modifie** (Word pour Windows) : la case « Revue » déplacée, sélectionnée, ses connecteurs qui
   suivent. Légende : « Move a box, the arrows follow. » Word sur le web traite le diagramme comme un bloc : ses
   formes ne s'y déplacent pas une à une, d'où Word pour Windows ici.
3. **SmartArt et graphique** (web) : le cycle en SmartArt et le graphique en secteurs. Légende : « SmartArt and
   charts you can restyle and update. »
4. **Modifier un diagramme** (web) : le flowchart sélectionné, sa source Mermaid dans le volet avec l'aperçu et
   « Mettre à jour ». Légende : « Edit a diagram as Mermaid, right in Word. » (Remplace la capture du clic droit
   prévue d'abord : sur le web, la copie passe par un second clic dans le volet, moins parlant.)
5. **Markdown en direct** (web) : le volet avec tout le document en Markdown, la ligne du curseur marquée.
   Légende : « See your document as Markdown while you write. »

Comment elles sont faites, sans toucher à l'écran : Word sur le web dans un Edge à part piloté par
`scripts/word-web-cdp.mjs` (`viewport 1280 720` puis `shot` ; 1600 × 900 réduit à 1280 × 720 pour 4 et 5, où le volet
manque de hauteur à 720), le Markdown donné à la zone du volet par un évènement `paste` ; Word pour Windows par
`docs/store/screenshots/shoot-word-desktop.ps1` (COM et `PrintWindow` de la seule fenêtre de Word), sur le `.docx`
de la CLI.

## Notes pour l'équipe de validation (à coller dans Partner Center)

> md2nativedocx needs no account, no sign-in and no licence key. It works offline once loaded; the conversion
> runs in the task pane (WebAssembly), and nothing is sent to any server.
>
> To test:
> 1. Open a blank document. On the Home tab, in the Markdown group, choose **Paste Markdown**.
> 2. Copy the sample below, click in the pane's **Markdown → Word** box and press Ctrl+V. (In Word for
>    Windows, the ribbon's Paste Markdown also reads the clipboard itself; Word on the web does not let a
>    pane read it, so there the box is the way in.)
> 3. The document gets a heading, a table and a flowchart made of Word shapes. Click a box and move it: the
>    connectors stay attached.
> 4. Select the whole document and choose **Copy as Markdown** (Home tab, or right-click). The pane says
>    "Copied." and the clipboard holds Markdown, with the flowchart back as Mermaid. Where Word does not let
>    the pane write to the clipboard, the pane shows the Markdown selected instead: press Ctrl+C.
>
> Sample:
>
> ````markdown
> # Release checklist
>
> | Step | Owner |
> |---|---|
> | Build | CI |
> | Review | Team |
>
> ```mermaid
> flowchart LR
>   A[Build] --> B{Tests pass?}
>   B -- yes --> C[Release]
>   B -- no --> A
> ```
> ````
>
> Keyboard shortcuts (Ctrl+Shift+Alt+V, C, X) are optional: every action also has a ribbon button.
> Support: https://md2nativedocx.com/support/ · Source code: https://github.com/nicolasbridelance/md2nativedocx

## Après l'acceptation

- Ajouter le badge « Get it from Microsoft AppSource » sur la page de l'outil Word du site et dans le README.
- Ajouter le lien AppSource à `llms.txt` et aux données structurées de la page de l'outil.
- Annoncer (une fois, par canal : TODO §1 visibilité) ; c'est aussi le moment de publier l'article
  `docs/outreach/devto-markdown-to-word.md` s'il ne l'est pas déjà.
