# ADR 0022 — Imprimer et produire un PDF depuis l'aperçu

- **Statut :** **Accepté** (2026-12-18), décidé avec le mainteneur dans la discussion du jour : deux boutons, aucune
  dépendance, le navigateur comme moteur d'impression. Partie A construite dans le même changement, partie B le
  2026-12-19, l'export de la partie C et les images (partie D, accord du mainteneur) le même jour ; reste
  l'« Imprimer » de la partie C.
- **Lié :** `AGENTS.md` règles 1, 3, 4 et 6 ; tableau de sécurité (lignes « Command injection », « Path traversal »,
  « Untrusted Markdown making Pandoc read files ») ; l'aperçu en direct (`packages/web/src/preview-engine.mjs`,
  `preview-page.mjs`, `live-preview.mjs`, partagés avec VS Code) ; `TODO.md`, « Convertisseur navigateur, restes ».

## Contexte

Le projet écrit du `.docx`, du `.odt` et du `.pptx` éditables. Il n'écrit pas de PDF, et rien n'imprime : ni feuille
`@media print`, ni bouton. Le 2026-12-18, l'agent avait déconseillé le PDF (« il perd l'éditabilité, Word l'exporte en
un clic »). Le mainteneur a tranché en sens inverse : les extensions Markdown → PDF sont téléchargées 10 à 100 fois
plus que celles qui écrivent du `.docx`, et le projet apporte le support là où il manque, il ne juge pas l'usage.
Le PDF est aussi une porte d'entrée : on vient pour le PDF, on découvre le `.docx` éditable à côté.

Comment font les autres (relevé du 2026-12-18) :

- les outils Markdown → PDF les plus téléchargés (extensions d'éditeur, paquets npm) font imprimer une page HTML par
  un Chrome sans interface (Puppeteer), qu'ils téléchargent souvent eux-mêmes (environ 150 Mo) ;
- Pandoc délègue à un moteur externe : LaTeX par défaut, ou WeasyPrint, wkhtmltopdf, Typst ;
- dans une page web, soit le document part sur un serveur, soit une bibliothèque fait une capture découpée en pages
  (texte non sélectionnable, diagrammes flous), soit la page ouvre la fenêtre d'impression.

Le projet a déjà la page HTML qu'il faut : l'aperçu en direct, mis en forme comme le `.docx` (styles du
`reference.docx`), diagrammes en SVG vectoriel, HTML brut et images déjà écartés, dans un cadre sans script ni
requête.

## Décision

**Le navigateur est le moteur d'impression, l'aperçu est la page imprimée. Aucune dépendance.**

### A. Le site (construit le 2026-12-18)

- **Deux boutons, deux usages.** Un quatrième format, **PDF**, à côté de Word, PowerPoint et LibreOffice : son bouton
  « Enregistrer en PDF » ouvre la fenêtre d'impression du navigateur sur le seul document, où la personne choisit
  « Enregistrer au format PDF ». Et un bouton **« Imprimer »** sous le bouton principal, pour les autres formats :
  même fenêtre, pour une imprimante. Une page web ne peut pas écrire un PDF sans cette fenêtre, à moins d'embarquer un
  moteur (option écartée plus bas) : deux clics au lieu d'un, et 0 octet à télécharger.
- **Ce qui est imprimé** : le document entier, redessiné d'un bloc juste avant (notes, citations et renvois numérotés
  comme dans le `.docx`), dans le cadre de l'aperçu, même quand la vue ne montre que le Markdown. La page du site
  autour n'est jamais imprimée.
- **Feuille d'impression** (`preview.css`, `@media print`) : ni zoom, ni ombre, ni fond gris, ni marque de la section
  suivie ; marges de 1 in comme le gabarit, format du papier laissé à l'imprimante (A4 ou Letter) ; figures, dessins,
  lignes de tableau et blocs de code non coupés ; couleurs gardées (`print-color-adjust: exact`), pour les encadrés et
  les diagrammes.
- **Nom proposé pour le PDF** : le titre du document cadre est celui qu'aurait le `.docx` (Chrome et Edge en font le
  nom du fichier).
- **Options** : celles que l'aperçu connaît (SmartArt ou formes, langue). Graphiques natifs, source des diagrammes
  et table des matières n'ont pas de sens dans un PDF : désactivés pour ce format.

### B. CLI, serveur MCP (construit le 2026-12-19)

`md2nativedocx rapport.md -o rapport.pdf` : la même page d'aperçu, écrite dans un dossier temporaire, imprimée par le
Chrome ou l'Edge **déjà installé** (`--headless --print-to-pdf`, `--no-pdf-header-footer`), lancé par `execFile` avec
un tableau d'arguments (règle 4), profil temporaire jeté ensuite. Edge est présent sur tout Windows ; les tests du
projet pilotent déjà un Edge sans interface ainsi. Aucun Chromium téléchargé. Sans navigateur trouvé : refus clair,
qui dit lequel installer ou comment en désigner un (variable d'environnement). Garde-fous :

- la page porte la politique du cadre du site (`default-src 'none'`, styles seuls), donc rien ne s'exécute ni ne
  sort ; images et HTML brut déjà écartés par le moteur d'aperçu ;
- le chemin de sortie est validé comme celui des autres formats (ligne « Path traversal ») ; le MCP n'écrit que sous
  sa racine, sans écraser, comme pour le `.docx` ;
- un délai, au-delà duquel le navigateur et ce qu'il a lancé sont arrêtés (comme les conversions du MCP).

**Écart à la construction (2026-12-19).** Le navigateur n'est pas lancé avec `--print-to-pdf` mais piloté par son port
DevTools, ouvert sur la machine seule le temps de l'impression (`Page.printToPDF`). Sous Windows, Edge passe la main à un
autre processus et rend la sienne en 0,1 s : on ne savait ni quand le PDF était fini, ni quel processus arrêter. Par ce port, le
navigateur rend le PDF et dit ses propres numéros de processus. Le client WebSocket est écrit ici (`devTools.mjs`), Node n'en ayant
un que depuis la version 22. Le moteur d'aperçu et sa feuille de style, dans des paquets privés, sont assemblés dans
`packages/cli/dist/` à la construction. Seuls `http`, `https`, `mailto`, `tel` et les liens internes gardent leur cible.

### C. VS Code (export construit le 2026-12-19)

Fait : « Exporter en PDF » (document ou diagramme seul), par la CLI livrée avec l'extension, donc par la partie B. Reste « Imprimer », qui
n'apporte que le cas d'une machine sans Edge, Chrome ni Chromium : ailleurs, le PDF s'ouvre et s'imprime.

La webview de l'aperçu ne peut pas imprimer. « Imprimer » ouvre la même page dans le navigateur par défaut (fichier
temporaire), où la personne imprime ; « Exporter en PDF » passe par la partie B.

### D. Images du disque, pour la CLI et VS Code (2026-12-19)

Un rapport sans ses images déçoit, et le `.docx` les a. Le PDF prend donc les images du disque que le Markdown cite,
**jamais sous le bac à sable** (toujours actif dans le serveur MCP). Accord du mainteneur le 2026-12-19, à condition que
les risques soient identifiés et mesurés. Le Markdown peut venir d'un tiers ; code : `packages/cli/src/pdfPictures.mjs`.

| Risque | Mesure (Edge, Windows 11, 2026-12-19) | Traitement |
|---|---|---|
| Image sur un partage (`\\serveur\x`, `file://serveur/x`, lien symbolique vers un partage) : Windows envoie l'empreinte du mot de passe au serveur dès le contact | un contact dure 21 s sur une adresse muette ; refus en moins de 1 s pour sept écritures, donc sans contact | refusée avant tout accès ; chaque lien symbolique est lu avant d'être suivi. Exception : le partage où se trouve déjà le document |
| Adresse web : la machine va la chercher (pistage, accès au réseau interne) | sans objet | jamais cherchée (le `.docx`, lui, le fait par Pandoc), signalée |
| Fichier privé nommé comme une image (clé, texte) | clé nommée `key.png` : refusée | format reconnu aux octets : PNG, JPEG, GIF, WebP, BMP seulement (plus strict que le `.docx`) ; SVG refusé, c'est un document actif |
| Image énorme en pixels (« bombe ») | 109 Ko pour 30 000 × 30 000 : le navigateur l'omet **sans rien dire** ; 100 Mpx : 3 s ; 256 Mpx : 9 s | taille lue dans l'en-tête ; refus au-delà de 120 Mpx, signalé |
| Fichiers énormes | 99 Mo d'images : PDF en 12 s | 20 Mo par image, 100 Mo en tout (une image montrée deux fois compte deux fois) |
| Tube, périphérique (`/dev/zero`, `\\.\pipe`) qui bloque | refusés | fichier ordinaire exigé avant l'ouverture |
| Attribut ajouté à l'image (`srcset`, `onerror`, `style`) | `srcset` et `onerror` : sans effet | largeur et hauteur seules gardées ; la politique de la page interdit toujours script et requête (`img-src data:`) |

**Ce qui reste, identifié et accepté, comme pour le `.docx`** :

- un Markdown piégé peut citer une vraie image privée de la personne (`C:\Users\…\piece-identite.png`) : elle serait
  dans le PDF, visible. Une image prise hors du dossier du document est nommée dans le journal ; pour un Markdown que l'on
  n'a pas écrit, le bac à sable est la réponse ;
- une photo JPEG garde ses métadonnées, position GPS comprise (vérifié, dans le PDF et dans le `.docx`) ;
- un lecteur réseau monté (`Z:`) ou un montage Unix est traité comme un disque : la personne y est déjà connectée.

Le site ne lit pas le disque : la personne y dépose les images avec le Markdown, ou leur dossier (2026-12-19,
`packages/web/src/pictures.mjs`), pour le `.docx`, le `.odt` et le PDF. Mêmes formats et mêmes limites
(`packages/cli/src/pictureCheck.mjs`). Les risques de chemin, de partage et d'adresse web n'y existent pas : rien n'est
ouvert qui n'ait été déposé, et d'un dossier, seules les images que le texte nomme sont lues. La politique du cadre de
l'aperçu ne change pas (`img-src data:`).

## Options écartées

- **Typst en WebAssembly** (Pandoc → Typst → PDF dans la page) : vrai PDF en un clic sur le site, belle typographie,
  mais une dépendance de plusieurs Mo et une mise en page différente de celle de Word. À reconsidérer si le clic
  unique sur le site s'avère décisif.
- **Un générateur PDF du projet** (CC0, comme le ZIP et le WASI), qui écrirait le texte aux positions mesurées dans
  l'aperçu et les diagrammes par la conversion SVG du paquet presse-papiers : faisable pour l'alphabet latin, mais
  l'arabe et le chinois demandent l'incorporation et la mise en forme des polices. Gros chantier, même raison.
- **Capture d'écran en PDF** (html2canvas, jsPDF) : texte non sélectionnable, diagrammes flous.
- **Word ou LibreOffice installés** (`.docx` → PDF) pour le CLI : mise en page exacte de Word, mais absents de bien des
  machines et des CI ; le navigateur est partout. Reste possible plus tard en option.
- **LaTeX** : une installation de plusieurs centaines de Mo, et nos diagrammes n'y passent pas.

## Conséquences

- Aucune règle d'`AGENTS.md` touchée : rien n'est écrit dans un paquet Office ou ODF, aucune dépendance. La partie B
  ajoute un sous-processus (le navigateur), sous la règle 4.
- Le PDF suit l'aperçu, pas Word : en-têtes et pieds d'ADR 0021, table des matières et pagination fine de Word n'y
  sont pas (le navigateur ajoute ses propres en-têtes s'ils sont cochés dans sa fenêtre). À dire dans le manuel.
- Safari et Firefox impriment le cadre, mais n'ont été vus qu'en Chrome et Edge le 2026-12-18.
