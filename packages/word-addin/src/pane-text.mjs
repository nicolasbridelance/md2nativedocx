/**
 * The pane's words, in the six languages of the VS Code extension (UX_SPEC §2.6, §2.11): French, English,
 * German, Spanish, Russian and Simplified Chinese; the ribbon's are the manifest's Overrides. Same verb
 * from the button to the confirmation (Coller du Markdown, Collage…, Collé), "diagramme" never "schéma",
 * the names Word gives its own tabs and commands in each language (Accueil, Start, Inicio, Главная, 开始),
 * and the sentence's punctuation with its words (French spaces, Chinese full-width marks).
 */

/**
 * @typedef {{ shapes: number, smartart: number, chart: number, code: number }} DiagramKinds
 * @typedef {'paste' | 'open' | 'insert' | 'copy' | 'cut' | 'save'} Action
 */

const fr = {
  lang: 'fr',
  // Punctuation of the sentences built from parts (summary below).
  colon: ' : ', // French typography: a no-break space before the colon
  stop: '.',
  list: ', ',
  aside: (/** @type {string} */ text) => ` (${text})`,
  // Actions: button, in progress, done.
  verbs: {
    paste: { button: 'Coller du Markdown', busy: 'Collage…', done: 'Collé' },
    open: { button: 'Ouvrir un fichier .md', busy: 'Ouverture…', done: 'Ouvert dans un nouveau document' },
    insert: { button: 'Insérer un fichier .md', busy: 'Insertion…', done: 'Inséré' },
    copy: { button: 'Copier en Markdown', busy: 'Copie…', done: 'Copié' },
    cut: { button: 'Couper en Markdown', busy: 'Copie…', done: 'Coupé' },
    save: { button: 'Enregistrer en .md…', busy: 'Enregistrement…', done: 'Enregistré' },
  },
  progress: (busy, done, total) => `${busy} diagramme ${done} sur ${total}`,
  diagrams: (n) => (n === 1 ? '1 diagramme' : `${n} diagrammes`),
  kinds: { shapes: (n) => `${n} en formes`, smartart: (n) => `${n} SmartArt`, chart: (n) => (n === 1 ? '1 graphique Word' : `${n} graphiques Word`), code: (n) => `${n} laissé${n > 1 ? 's' : ''} en code` },
  notes: (n) => (n === 1 ? '1 note' : `${n} notes`),

  // Markdown → Word: the box that takes a paste or a dropped file (UX_SPEC §2.4). The two sections' titles,
  // the same in every language (two product names), are written in pane.html with their icons.
  clipboardAsk: 'Word va vous demander l’accès au presse-papiers : il sert seulement à lire ce que vous collez.',
  entry: 'Collez du Markdown ici (Ctrl+V)\nou déposez un fichier .md',
  entryOpen: 'Collez du Markdown ici (Ctrl+V)\nou déposez un fichier .md : il s’ouvre dans un nouveau document',
  pasteInEntry: 'Word ne laisse pas le volet lire le presse-papiers : cliquez dans la zone ci-dessus, puis Ctrl+V.',

  // First run.
  welcomeTitle: 'Bienvenue',
  welcomeSteps: [
    'Copiez du Markdown : une réponse d’IA, une page de wiki, un fichier .md.',
    'Collez-le dans la zone Markdown → Word de ce volet (Ctrl+V) : il arrive au curseur.',
    'Modifiez les diagrammes comme n’importe quelle forme Word.',
  ],
  welcomeDone: 'Compris',

  // Where the box's Markdown goes, after the Open and Insert commands.
  fileOpen: 'Nouveau document',
  fileInsert: 'Au curseur',
  fileChoose: 'Choisir un fichier .md',
  fileNotText: 'Ce fichier ne contient pas de texte lisible.',

  // Engine.
  engineFirst: (done, total) => `Première utilisation : téléchargement du moteur de conversion, ${done} sur ${total} Mo, une seule fois.`,
  engineLoading: 'Préparation du moteur de conversion…',
  engineReady: (version) => `Pandoc ${version}, dans Word : rien n’est envoyé nulle part.`,

  // Errors (§2.10): what happened, then one action.
  emptyClipboard: 'Le presse-papiers ne contient pas de texte. Copiez du Markdown, puis recommencez.',
  protectedDoc: 'Ce document est protégé contre les modifications.',
  refusedHere: 'Word refuse le collage à cet endroit. Placez le curseur dans le corps du texte.',
  engineNetwork: 'Le moteur de conversion (63 Mo) n’a pas pu être téléchargé. Vérifiez la connexion.',
  engineIntegrity: 'Le moteur téléchargé n’est pas celui attendu ; il n’a pas été lancé.',
  engineUnsupported: 'Cette version de Word ne peut pas faire tourner le moteur de conversion.',
  openFailed: 'Word n’a pas pu ouvrir de nouveau document. Le document en cours n’a pas été modifié.',
  failed: (verb, cause) => `${verb === 'paste' ? 'Le collage' : verb === 'open' ? 'L’ouverture' : verb === 'copy' ? 'La copie' : verb === 'save' ? 'L’enregistrement' : verb === 'cut' ? 'La coupe' : 'L’insertion'} a échoué : ${cause}`,
  retry: 'Réessayer',
  copyDetails: 'Copier les détails techniques',
  detailsCopied: 'Détails copiés.',
  // Feedback without tracking: a prefilled GitHub issue (packages/web/src/feedback-report.mjs).
  feedbackQuestion: 'Résultat correct ?',
  feedbackGood: 'Oui',
  feedbackBad: 'Non',
  feedbackProblem: 'Signaler un problème',
  feedbackHint: 'Ouvre un ticket GitHub que vous relisez et envoyez vous-même (compte GitHub nécessaire). Votre document n’y est pas.',
  feedbackComment: 'Qu’attendiez-vous, et qu’avez-vous obtenu ? Un petit extrait de Markdown qui le montre aide le plus, si vous pouvez le partager.',
  feedbackNotesCaution: 'Les remarques ci-dessous peuvent citer votre document (un libellé, un chemin d’image) : retirez ce que vous ne voulez pas rendre public avant d’envoyer.',
  letterAssumed: 'Taille des diagrammes : page Letter supposée (cette version de Word ne donne pas la mise en page).',

  // Word → Markdown (ADR 0014)
  clickToCopy: 'Cliquez sur Copier en Markdown ci-dessous : Word ne laisse pas le volet écrire dans le presse-papiers à son ouverture.',
  emptySelection: 'Rien n’est sélectionné. Sélectionnez du contenu dans le document, ou prenez-le en entier avec Tout copier.',
  copyByHand: 'Word n’a pas laissé le volet écrire dans le presse-papiers. Le Markdown est ci-dessous, sélectionné : copiez-le avec Ctrl+C.',
  copyOutLabel: 'Markdown de la sélection',
  clickToCut: 'Cliquez sur Couper en Markdown ci-dessous : Word ne laisse pas le volet écrire dans le presse-papiers à son ouverture.',
  cutByHand: 'Word n’a pas laissé le volet écrire dans le presse-papiers : la sélection est restée dans le document. Le Markdown est ci-dessous, sélectionné : copiez-le avec Ctrl+C.',
  cutKept: 'Copié, mais Word n’a pas laissé retirer la sélection du document.',
  downloaded: 'Téléchargé',
  saveByHand: 'Word n’a pas laissé le volet enregistrer de fichier. Le Markdown est ci-dessous, sélectionné : copiez-le avec Ctrl+C.',
  emptyDocument: 'Le document est vide : rien à enregistrer.',
  documentOutLabel: 'Markdown du document',
  // Live Markdown (D11), under the Word → Markdown title. documentOutLabel and copyOutLabel say what it holds
  // when it shows Markdown to copy by hand.
  live: {
    copy: 'Tout copier',
    copied: 'Copié',
    empty: 'Le document est vide.',
    tooLarge: 'Document trop grand pour le Markdown en direct : utilisez Enregistrer en .md.',
    unavailable: 'Le Markdown du document ne peut pas être montré pour l’instant.',
    readOnly: 'Lecture seule : modifiez le document dans Word, ce Markdown suit. Un clic sur une ligne y mène.',
  },
  untitled: 'Document',
  wayBack: {
    links: (n) => (n === 1 ? '1 lien a gardé son texte sans sa cible : seuls http, https, mailto et tel sont gardés.' : `${n} liens ont gardé leur texte sans leur cible : seuls http, https, mailto et tel sont gardés.`),
    images: (n) => (n === 1 ? '1 image est devenue [image: …], avec son texte de remplacement.' : `${n} images sont devenues [image: …], avec leur texte de remplacement.`),
    drawings: (n) => (n === 1 ? '1 dessin (formes, SmartArt ou graphique) est devenu [drawing: …], avec son texte de remplacement.' : `${n} dessins (formes, SmartArt ou graphiques) sont devenus [drawing: …], avec leur texte de remplacement.`),
    tables: (n) => (n === 1 ? '1 tableau avait des cellules de plusieurs lignes (paragraphes, liste, tableau imbriqué) : chacune tient sur une ligne, ses parties séparées par « ; ».' : `${n} tableaux avaient des cellules de plusieurs lignes (paragraphes, liste, tableau imbriqué) : chacune tient sur une ligne, ses parties séparées par « ; ».`),
    revisions: (n) => (n === 1 ? '1 modification suivie est écrite en CriticMarkup ({++ ajout ++}, {-- retrait --}, {~~ avant ~> après ~~}), sans son auteur.' : `${n} modifications suivies sont écrites en CriticMarkup ({++ ajout ++}, {-- retrait --}, {~~ avant ~> après ~~}), sans leur auteur.`),
    comments: (n) => (n === 1 ? '1 commentaire est écrit en CriticMarkup ({== passage ==}{>> commentaire <<}), sans son auteur.' : `${n} commentaires sont écrits en CriticMarkup ({== passage ==}{>> commentaire <<}), sans leur auteur.`),
  },
  tooLarge: (size) => `La sélection fait ${size} Mo de contenu Word : la convertir peut bloquer le volet un moment.`,
  convertAnyway: 'Convertir quand même',
  tooLargeNever: (size, limit) => `La sélection fait ${size} Mo de contenu Word, au-delà des ${limit} Mo que le volet peut lire. Copiez-la en plusieurs fois.`,
  unreadable: 'Ce contenu n’a pas pu être lu ; rien n’a été copié.',
  docTooLarge: (size) => `Le document fait ${size} Mo de contenu Word : le convertir peut bloquer le volet un moment.`,
  docTooLargeNever: (size, limit) => `Le document fait ${size} Mo de contenu Word, au-delà des ${limit} Mo que le volet peut lire. Copiez-le en plusieurs fois avec Copier en Markdown.`,
  docUnreadable: 'Ce contenu n’a pas pu être lu ; rien n’a été enregistré.',
  saveChoose: 'Le Markdown est prêt. Cliquez sur Enregistrer en .md… pour choisir où l’enregistrer.',
  saveCancelled: 'Rien n’a été enregistré.',

  // Settings (§2.8, D9).
  settings: 'Réglages',
  back: 'Retour',
  help: 'Aide',
  sectionDiagrams: 'Diagrammes',
  smartArt: 'SmartArt',
  smartArtHint: 'Processus, cycles, arbres, cartes mentales et frises deviennent des SmartArt que Word sait restyler.',
  smartArtStyle: 'Aspect des SmartArt',
  smartArtStyles: { simple: 'Simple', subtle: 'Discret', moderate: 'Effet modéré', 'intense-accent': 'Accent intense', colorful: 'Coloré', 'colorful-moderate': 'Coloré, modéré', intense: 'Effet intense' },
  charts: 'Graphiques Word',
  chartsHint: 'Camemberts, barres, courbes et radars deviennent des graphiques Word aux données modifiables.',
  sectionLook: 'Apparence',
  theme: 'Thème du volet',
  themes: { word: 'Comme Word', light: 'Clair', dark: 'Sombre' },
  iconStyle: 'Style d’icônes',
  iconStyles: {
    C: { name: 'Markdown', hint: 'La marque M↓, l’action en bas à droite.' },
    A: { name: 'Geste de Word', hint: 'Le dessin de Word pour chaque action, avec le losange du projet.' },
    B: { name: 'Losange', hint: 'Le losange du projet, l’action en bas à droite.' },
  },
  iconRibbonNote: 'Le ruban garde le style Markdown : Word ne laisse pas un complément changer ses icônes.',
  reset: 'Rétablir les valeurs par défaut',
  notSaved: 'Ces réglages ne peuvent pas être enregistrés sur ce poste : ils valent jusqu’à la fermeture du volet.',
};

/** @typedef {typeof fr} PaneText */

/** @type {PaneText} */
const en = {
  lang: 'en',
  colon: ': ',
  stop: '.',
  list: ', ',
  aside: (text) => ` (${text})`,
  verbs: {
    paste: { button: 'Paste Markdown', busy: 'Pasting…', done: 'Pasted' },
    open: { button: 'Open a .md file', busy: 'Opening…', done: 'Opened in a new document' },
    insert: { button: 'Insert a .md file', busy: 'Inserting…', done: 'Inserted' },
    copy: { button: 'Copy as Markdown', busy: 'Copying…', done: 'Copied' },
    cut: { button: 'Cut as Markdown', busy: 'Copying…', done: 'Cut' },
    save: { button: 'Save as .md…', busy: 'Saving…', done: 'Saved' },
  },
  progress: (busy, done, total) => `${busy} diagram ${done} of ${total}`,
  diagrams: (n) => (n === 1 ? '1 diagram' : `${n} diagrams`),
  kinds: { shapes: (n) => `${n} as shapes`, smartart: (n) => `${n} SmartArt`, chart: (n) => (n === 1 ? '1 Word chart' : `${n} Word charts`), code: (n) => `${n} left as code` },
  notes: (n) => (n === 1 ? '1 note' : `${n} notes`),

  clipboardAsk: 'Word will ask for access to the clipboard: it is only used to read what you paste.',
  entry: 'Paste Markdown here (Ctrl+V)\nor drop a .md file',
  entryOpen: 'Paste Markdown here (Ctrl+V)\nor drop a .md file: it opens in a new document',
  pasteInEntry: 'Word does not let the pane read the clipboard: click in the box above, then press Ctrl+V.',

  welcomeTitle: 'Welcome',
  welcomeSteps: [
    'Copy some Markdown: an AI answer, a wiki page, a .md file.',
    'Paste it into this pane’s Markdown → Word box (Ctrl+V): it lands at the cursor.',
    'Edit the diagrams like any other Word shape.',
  ],
  welcomeDone: 'Got it',

  fileOpen: 'New document',
  fileInsert: 'At the cursor',
  fileChoose: 'Choose a .md file',
  fileNotText: 'This file holds no readable text.',

  engineFirst: (done, total) => `First use: downloading the conversion engine, ${done} of ${total} MB, only once.`,
  engineLoading: 'Preparing the conversion engine…',
  engineReady: (version) => `Pandoc ${version}, inside Word: nothing is sent anywhere.`,

  emptyClipboard: 'The clipboard holds no text. Copy some Markdown, then try again.',
  protectedDoc: 'This document is protected against changes.',
  refusedHere: 'Word refuses to paste here. Put the cursor in the body text.',
  engineNetwork: 'The conversion engine (63 MB) could not be downloaded. Check the connection.',
  engineIntegrity: 'The downloaded engine is not the expected one; it was not run.',
  engineUnsupported: 'This version of Word cannot run the conversion engine.',
  openFailed: 'Word could not open a new document. The current document was not changed.',
  failed: (verb, cause) => `${verb === 'paste' ? 'Pasting' : verb === 'open' ? 'Opening' : verb === 'copy' ? 'Copying' : verb === 'save' ? 'Saving' : verb === 'cut' ? 'Cutting' : 'Inserting'} failed: ${cause}`,
  retry: 'Try again',
  copyDetails: 'Copy technical details',
  detailsCopied: 'Details copied.',
  // Feedback without tracking: a prefilled GitHub issue (packages/web/src/feedback-report.mjs).
  feedbackQuestion: 'Is the result right?',
  feedbackGood: 'Yes',
  feedbackBad: 'No',
  feedbackProblem: 'Report a problem',
  feedbackHint: 'Opens a GitHub issue that you read and send yourself (GitHub account needed). Your document is not included.',
  feedbackComment: 'What did you expect, and what did you get? A small Markdown sample that shows it helps most, if you can share it.',
  feedbackNotesCaution: 'The notes below can quote your document (a label, an image path): remove anything you do not want public before sending.',
  letterAssumed: 'Diagram size: Letter page assumed (this version of Word does not give the page layout).',

  clickToCopy: 'Click Copy as Markdown below: Word does not let the pane write to the clipboard as it opens.',
  emptySelection: 'Nothing is selected. Select some content in the document, or take all of it with Copy all.',
  copyByHand: 'Word did not let the pane write to the clipboard. The Markdown is below, selected: copy it with Ctrl+C.',
  copyOutLabel: 'Markdown of the selection',
  clickToCut: 'Click Cut as Markdown below: Word does not let the pane write to the clipboard as it opens.',
  cutByHand: 'Word did not let the pane write to the clipboard, so the selection stays in the document. The Markdown is below, selected: copy it with Ctrl+C.',
  cutKept: 'Copied, but Word did not let the selection be removed from the document.',
  downloaded: 'Downloaded',
  saveByHand: 'Word did not let the pane save a file. The Markdown is below, selected: copy it with Ctrl+C.',
  emptyDocument: 'The document is empty: nothing to save.',
  documentOutLabel: 'Markdown of the document',
  live: {
    copy: 'Copy all',
    copied: 'Copied',
    empty: 'The document is empty.',
    tooLarge: 'Document too large for live Markdown: use Save as .md.',
    unavailable: 'The document’s Markdown cannot be shown for now.',
    readOnly: 'Read-only: edit the document in Word, this Markdown follows. Click a line to go there.',
  },
  untitled: 'Document',
  wayBack: {
    links: (n) => (n === 1 ? '1 link kept its text without its target: only http, https, mailto and tel are kept.' : `${n} links kept their text without their target: only http, https, mailto and tel are kept.`),
    images: (n) => (n === 1 ? '1 picture became [image: …], with its alternative text.' : `${n} pictures became [image: …], with their alternative text.`),
    drawings: (n) => (n === 1 ? '1 drawing (shapes, SmartArt or chart) became [drawing: …], with its alternative text.' : `${n} drawings (shapes, SmartArt or charts) became [drawing: …], with their alternative text.`),
    tables: (n) => (n === 1 ? '1 table had cells of several lines (paragraphs, a list, a nested table): each now fits on one line, its parts separated by “;”.' : `${n} tables had cells of several lines (paragraphs, a list, a nested table): each now fits on one line, its parts separated by “;”.`),
    revisions: (n) => (n === 1 ? '1 tracked change is written as CriticMarkup ({++ added ++}, {-- deleted --}, {~~ old ~> new ~~}), without its author.' : `${n} tracked changes are written as CriticMarkup ({++ added ++}, {-- deleted --}, {~~ old ~> new ~~}), without their authors.`),
    comments: (n) => (n === 1 ? '1 comment is written as CriticMarkup ({== passage ==}{>> comment <<}), without its author.' : `${n} comments are written as CriticMarkup ({== passage ==}{>> comment <<}), without their authors.`),
  },
  tooLarge: (size) => `The selection is ${size} MB of Word content: converting it may freeze the pane for a while.`,
  convertAnyway: 'Convert anyway',
  tooLargeNever: (size, limit) => `The selection is ${size} MB of Word content, above the ${limit} MB the pane can read. Copy it in several parts.`,
  unreadable: 'This content could not be read; nothing was copied.',
  docTooLarge: (size) => `The document is ${size} MB of Word content: converting it may freeze the pane for a while.`,
  docTooLargeNever: (size, limit) => `The document is ${size} MB of Word content, above the ${limit} MB the pane can read. Copy it in several parts with Copy as Markdown.`,
  docUnreadable: 'This content could not be read; nothing was saved.',
  saveChoose: 'The Markdown is ready. Click Save as .md… to choose where to save it.',
  saveCancelled: 'Nothing was saved.',

  settings: 'Settings',
  back: 'Back',
  help: 'Help',
  sectionDiagrams: 'Diagrams',
  smartArt: 'SmartArt',
  smartArtHint: 'Processes, cycles, trees, mind maps and timelines become SmartArt you can restyle in Word.',
  smartArtStyle: 'SmartArt look',
  smartArtStyles: { simple: 'Simple', subtle: 'Subtle', moderate: 'Moderate effect', 'intense-accent': 'Intense accent', colorful: 'Colourful', 'colorful-moderate': 'Colourful, moderate', intense: 'Intense effect' },
  charts: 'Word charts',
  chartsHint: 'Pie, bar, line and radar charts become Word charts with editable data.',
  sectionLook: 'Appearance',
  theme: 'Pane theme',
  themes: { word: 'Like Word', light: 'Light', dark: 'Dark' },
  iconStyle: 'Icon style',
  iconStyles: {
    C: { name: 'Markdown', hint: 'The M↓ mark, the action at the bottom right.' },
    A: { name: 'Word’s gesture', hint: 'Word’s drawing for each action, with the project’s diamond.' },
    B: { name: 'Diamond', hint: 'The project’s diamond, the action at the bottom right.' },
  },
  iconRibbonNote: 'The ribbon keeps the Markdown style: Word does not let an add-in change its icons.',
  reset: 'Restore the defaults',
  notSaved: 'These settings cannot be saved on this computer: they hold until the pane closes.',
};

/** @type {PaneText} */
const de = {
  lang: 'de',
  colon: ': ',
  stop: '.',
  list: ', ',
  aside: (text) => ` (${text})`,
  verbs: {
    paste: { button: 'Markdown einfügen', busy: 'Wird eingefügt…', done: 'Eingefügt' },
    open: { button: '.md-Datei öffnen', busy: 'Wird geöffnet…', done: 'In einem neuen Dokument geöffnet' },
    insert: { button: '.md-Datei einfügen', busy: 'Wird eingefügt…', done: 'Eingefügt' },
    copy: { button: 'Als Markdown kopieren', busy: 'Wird kopiert…', done: 'Kopiert' },
    cut: { button: 'Als Markdown ausschneiden', busy: 'Wird kopiert…', done: 'Ausgeschnitten' },
    save: { button: 'Als .md speichern…', busy: 'Wird gespeichert…', done: 'Gespeichert' },
  },
  progress: (busy, done, total) => `${busy} Diagramm ${done} von ${total}`,
  diagrams: (n) => (n === 1 ? '1 Diagramm' : `${n} Diagramme`),
  kinds: { shapes: (n) => `${n} als Formen`, smartart: (n) => `${n} SmartArt`, chart: (n) => (n === 1 ? '1 Word-Diagramm' : `${n} Word-Diagramme`), code: (n) => `${n} als Code belassen` },
  notes: (n) => (n === 1 ? '1 Hinweis' : `${n} Hinweise`),

  clipboardAsk: 'Word fragt nach Zugriff auf die Zwischenablage: Er dient nur dazu, zu lesen, was Sie einfügen.',
  entry: 'Markdown hier einfügen (Strg+V)\noder eine .md-Datei ablegen',
  entryOpen: 'Markdown hier einfügen (Strg+V)\noder eine .md-Datei ablegen: Sie wird in einem neuen Dokument geöffnet',
  pasteInEntry: 'Word lässt den Aufgabenbereich nicht auf die Zwischenablage zugreifen: Klicken Sie in das Feld oben und drücken Sie dann Strg+V.',

  welcomeTitle: 'Willkommen',
  welcomeSteps: [
    'Kopieren Sie Markdown: eine KI-Antwort, eine Wiki-Seite, eine .md-Datei.',
    'Fügen Sie es in diesem Aufgabenbereich in das Feld „Markdown → Word“ ein (Strg+V): Es landet an der Cursorposition.',
    'Bearbeiten Sie die Diagramme wie jede andere Word-Form.',
  ],
  welcomeDone: 'Verstanden',

  fileOpen: 'Neues Dokument',
  fileInsert: 'An der Cursorposition',
  fileChoose: '.md-Datei auswählen',
  fileNotText: 'Diese Datei enthält keinen lesbaren Text.',

  engineFirst: (done, total) => `Erste Verwendung: Die Konvertierungs-Engine wird heruntergeladen, ${done} von ${total} MB, nur einmal.`,
  engineLoading: 'Die Konvertierungs-Engine wird vorbereitet…',
  engineReady: (version) => `Pandoc ${version}, in Word: Nichts wird gesendet.`,

  emptyClipboard: 'Die Zwischenablage enthält keinen Text. Kopieren Sie Markdown und versuchen Sie es erneut.',
  protectedDoc: 'Dieses Dokument ist vor Änderungen geschützt.',
  refusedHere: 'Word lässt hier kein Einfügen zu. Setzen Sie den Cursor in den Fließtext.',
  engineNetwork: 'Die Konvertierungs-Engine (63 MB) konnte nicht heruntergeladen werden. Prüfen Sie die Verbindung.',
  engineIntegrity: 'Die heruntergeladene Engine ist nicht die erwartete; sie wurde nicht ausgeführt.',
  engineUnsupported: 'Diese Word-Version kann die Konvertierungs-Engine nicht ausführen.',
  openFailed: 'Word konnte kein neues Dokument öffnen. Das aktuelle Dokument wurde nicht geändert.',
  failed: (verb, cause) => `${verb === 'open' ? 'Öffnen' : verb === 'copy' ? 'Kopieren' : verb === 'save' ? 'Speichern' : verb === 'cut' ? 'Ausschneiden' : 'Einfügen'} fehlgeschlagen: ${cause}`,
  retry: 'Erneut versuchen',
  copyDetails: 'Technische Details kopieren',
  detailsCopied: 'Details kopiert.',
  // Feedback without tracking: a prefilled GitHub issue (packages/web/src/feedback-report.mjs).
  feedbackQuestion: 'Ist das Ergebnis richtig?',
  feedbackGood: 'Ja',
  feedbackBad: 'Nein',
  feedbackProblem: 'Problem melden',
  feedbackHint: 'Öffnet ein GitHub-Issue, das Sie selbst lesen und absenden (GitHub-Konto nötig). Ihr Dokument ist nicht enthalten.',
  feedbackComment: 'Was haben Sie erwartet, und was kam heraus? Ein kleines Markdown-Beispiel, das es zeigt, hilft am meisten, wenn Sie es teilen können.',
  feedbackNotesCaution: 'Die Hinweise unten können Ihr Dokument zitieren (eine Beschriftung, einen Bildpfad): Entfernen Sie vor dem Absenden, was nicht öffentlich sein soll.',
  letterAssumed: 'Diagrammgröße: Letter-Seite angenommen (diese Word-Version gibt das Seitenlayout nicht an).',

  clickToCopy: 'Klicken Sie unten auf „Als Markdown kopieren“: Word lässt den Aufgabenbereich beim Öffnen nicht in die Zwischenablage schreiben.',
  emptySelection: 'Nichts ist markiert. Markieren Sie Inhalt im Dokument, oder übernehmen Sie alles mit „Alles kopieren“.',
  copyByHand: 'Word hat den Aufgabenbereich nicht in die Zwischenablage schreiben lassen. Das Markdown steht unten und ist markiert: Kopieren Sie es mit Strg+C.',
  copyOutLabel: 'Markdown der Markierung',
  clickToCut: 'Klicken Sie unten auf „Als Markdown ausschneiden“: Word lässt den Aufgabenbereich beim Öffnen nicht in die Zwischenablage schreiben.',
  cutByHand: 'Word hat den Aufgabenbereich nicht in die Zwischenablage schreiben lassen; die Markierung bleibt im Dokument. Das Markdown steht unten und ist markiert: Kopieren Sie es mit Strg+C.',
  cutKept: 'Kopiert, aber Word hat das Entfernen der Markierung aus dem Dokument nicht zugelassen.',
  downloaded: 'Heruntergeladen',
  saveByHand: 'Word hat den Aufgabenbereich keine Datei speichern lassen. Das Markdown steht unten und ist markiert: Kopieren Sie es mit Strg+C.',
  emptyDocument: 'Das Dokument ist leer: nichts zu speichern.',
  documentOutLabel: 'Markdown des Dokuments',
  live: {
    copy: 'Alles kopieren',
    copied: 'Kopiert',
    empty: 'Das Dokument ist leer.',
    tooLarge: 'Dokument zu groß für Markdown live: Verwenden Sie „Als .md speichern“.',
    unavailable: 'Das Markdown des Dokuments kann gerade nicht angezeigt werden.',
    readOnly: 'Schreibgeschützt: Bearbeiten Sie das Dokument in Word, dieses Markdown folgt. Ein Klick auf eine Zeile führt dorthin.',
  },
  untitled: 'Dokument',
  wayBack: {
    links: (n) => (n === 1 ? '1 Link hat seinen Text ohne sein Ziel behalten: Nur http, https, mailto und tel bleiben erhalten.' : `${n} Links haben ihren Text ohne ihr Ziel behalten: Nur http, https, mailto und tel bleiben erhalten.`),
    images: (n) => (n === 1 ? '1 Bild wurde zu [image: …], mit seinem Alternativtext.' : `${n} Bilder wurden zu [image: …], mit ihrem Alternativtext.`),
    drawings: (n) => (n === 1 ? '1 Zeichnung (Formen, SmartArt oder Diagramm) wurde zu [drawing: …], mit ihrem Alternativtext.' : `${n} Zeichnungen (Formen, SmartArt oder Diagramme) wurden zu [drawing: …], mit ihrem Alternativtext.`),
    tables: (n) => (n === 1 ? '1 Tabelle hatte mehrzeilige Zellen (Absätze, eine Liste, eine verschachtelte Tabelle): Jede steht jetzt in einer Zeile, ihre Teile durch „;“ getrennt.' : `${n} Tabellen hatten mehrzeilige Zellen (Absätze, eine Liste, eine verschachtelte Tabelle): Jede steht jetzt in einer Zeile, ihre Teile durch „;“ getrennt.`),
    revisions: (n) => (n === 1 ? '1 nachverfolgte Änderung ist als CriticMarkup geschrieben ({++ eingefügt ++}, {-- gelöscht --}, {~~ alt ~> neu ~~}), ohne ihren Autor.' : `${n} nachverfolgte Änderungen sind als CriticMarkup geschrieben ({++ eingefügt ++}, {-- gelöscht --}, {~~ alt ~> neu ~~}), ohne ihre Autoren.`),
    comments: (n) => (n === 1 ? '1 Kommentar ist als CriticMarkup geschrieben ({== Stelle ==}{>> Kommentar <<}), ohne seinen Autor.' : `${n} Kommentare sind als CriticMarkup geschrieben ({== Stelle ==}{>> Kommentar <<}), ohne ihre Autoren.`),
  },
  tooLarge: (size) => `Die Markierung umfasst ${size} MB Word-Inhalt: Die Konvertierung kann den Aufgabenbereich eine Weile blockieren.`,
  convertAnyway: 'Trotzdem konvertieren',
  tooLargeNever: (size, limit) => `Die Markierung umfasst ${size} MB Word-Inhalt, mehr als die ${limit} MB, die der Aufgabenbereich lesen kann. Kopieren Sie sie in mehreren Teilen.`,
  unreadable: 'Dieser Inhalt konnte nicht gelesen werden; nichts wurde kopiert.',
  docTooLarge: (size) => `Das Dokument umfasst ${size} MB Word-Inhalt: Die Konvertierung kann den Aufgabenbereich eine Weile blockieren.`,
  docTooLargeNever: (size, limit) => `Das Dokument umfasst ${size} MB Word-Inhalt, mehr als die ${limit} MB, die der Aufgabenbereich lesen kann. Kopieren Sie es mit „Als Markdown kopieren“ in mehreren Teilen.`,
  docUnreadable: 'Dieser Inhalt konnte nicht gelesen werden; nichts wurde gespeichert.',
  saveChoose: 'Das Markdown ist bereit. Klicken Sie auf „Als .md speichern…“, um den Speicherort zu wählen.',
  saveCancelled: 'Nichts wurde gespeichert.',

  settings: 'Einstellungen',
  back: 'Zurück',
  help: 'Hilfe',
  sectionDiagrams: 'Diagramme',
  smartArt: 'SmartArt',
  smartArtHint: 'Prozesse, Zyklen, Bäume, Mindmaps und Zeitachsen werden zu SmartArt-Grafiken, die Sie in Word neu gestalten können.',
  smartArtStyle: 'SmartArt-Aussehen',
  smartArtStyles: { simple: 'Einfach', subtle: 'Dezent', moderate: 'Mäßiger Effekt', 'intense-accent': 'Intensiver Akzent', colorful: 'Farbig', 'colorful-moderate': 'Farbig, mäßig', intense: 'Intensiver Effekt' },
  charts: 'Word-Diagramme',
  chartsHint: 'Kreis-, Balken-, Linien- und Netzdiagramme werden zu Word-Diagrammen mit bearbeitbaren Daten.',
  sectionLook: 'Darstellung',
  theme: 'Design des Aufgabenbereichs',
  themes: { word: 'Wie Word', light: 'Hell', dark: 'Dunkel' },
  iconStyle: 'Symbolstil',
  iconStyles: {
    C: { name: 'Markdown', hint: 'Das Zeichen M↓, die Aktion unten rechts.' },
    A: { name: 'Word-Geste', hint: 'Die Zeichnung von Word für jede Aktion, mit der Raute des Projekts.' },
    B: { name: 'Raute', hint: 'Die Raute des Projekts, die Aktion unten rechts.' },
  },
  iconRibbonNote: 'Das Menüband behält den Markdown-Stil: Word erlaubt einem Add-In nicht, seine Symbole zu ändern.',
  reset: 'Standardwerte wiederherstellen',
  notSaved: 'Diese Einstellungen können auf diesem Computer nicht gespeichert werden: Sie gelten, bis der Aufgabenbereich geschlossen wird.',
};

/** @type {PaneText} */
const es = {
  lang: 'es',
  colon: ': ',
  stop: '.',
  list: ', ',
  aside: (text) => ` (${text})`,
  verbs: {
    paste: { button: 'Pegar Markdown', busy: 'Pegando…', done: 'Pegado' },
    open: { button: 'Abrir un archivo .md', busy: 'Abriendo…', done: 'Abierto en un documento nuevo' },
    insert: { button: 'Insertar un archivo .md', busy: 'Insertando…', done: 'Insertado' },
    copy: { button: 'Copiar como Markdown', busy: 'Copiando…', done: 'Copiado' },
    cut: { button: 'Cortar como Markdown', busy: 'Copiando…', done: 'Cortado' },
    save: { button: 'Guardar como .md…', busy: 'Guardando…', done: 'Guardado' },
  },
  progress: (busy, done, total) => `${busy} diagrama ${done} de ${total}`,
  diagrams: (n) => (n === 1 ? '1 diagrama' : `${n} diagramas`),
  kinds: { shapes: (n) => `${n} como formas`, smartart: (n) => `${n} SmartArt`, chart: (n) => (n === 1 ? '1 gráfico de Word' : `${n} gráficos de Word`), code: (n) => (n === 1 ? '1 dejado como código' : `${n} dejados como código`) },
  notes: (n) => (n === 1 ? '1 nota' : `${n} notas`),

  clipboardAsk: 'Word le pedirá acceso al portapapeles: solo se usa para leer lo que pega.',
  entry: 'Pegue Markdown aquí (Ctrl+V)\no suelte un archivo .md',
  entryOpen: 'Pegue Markdown aquí (Ctrl+V)\no suelte un archivo .md: se abre en un documento nuevo',
  pasteInEntry: 'Word no deja que el panel lea el portapapeles: haga clic en el cuadro de arriba y pulse Ctrl+V.',

  welcomeTitle: 'Le damos la bienvenida',
  welcomeSteps: [
    'Copie Markdown: una respuesta de IA, una página de wiki, un archivo .md.',
    'Péguelo en el cuadro Markdown → Word de este panel (Ctrl+V): llega a la posición del cursor.',
    'Edite los diagramas como cualquier otra forma de Word.',
  ],
  welcomeDone: 'Entendido',

  fileOpen: 'Documento nuevo',
  fileInsert: 'En el cursor',
  fileChoose: 'Elegir un archivo .md',
  fileNotText: 'Este archivo no contiene texto legible.',

  engineFirst: (done, total) => `Primer uso: descargando el motor de conversión, ${done} de ${total} MB, solo una vez.`,
  engineLoading: 'Preparando el motor de conversión…',
  engineReady: (version) => `Pandoc ${version}, dentro de Word: no se envía nada a ninguna parte.`,

  emptyClipboard: 'El portapapeles no contiene texto. Copie Markdown y vuelva a intentarlo.',
  protectedDoc: 'Este documento está protegido contra cambios.',
  refusedHere: 'Word no permite pegar aquí. Coloque el cursor en el cuerpo del texto.',
  engineNetwork: 'No se pudo descargar el motor de conversión (63 MB). Compruebe la conexión.',
  engineIntegrity: 'El motor descargado no es el esperado; no se ejecutó.',
  engineUnsupported: 'Esta versión de Word no puede ejecutar el motor de conversión.',
  openFailed: 'Word no pudo abrir un documento nuevo. El documento actual no se modificó.',
  failed: (verb, cause) => `No se pudo ${verb === 'paste' ? 'pegar' : verb === 'open' ? 'abrir' : verb === 'copy' ? 'copiar' : verb === 'save' ? 'guardar' : verb === 'cut' ? 'cortar' : 'insertar'}: ${cause}`,
  retry: 'Reintentar',
  copyDetails: 'Copiar los detalles técnicos',
  detailsCopied: 'Detalles copiados.',
  // Feedback without tracking: a prefilled GitHub issue (packages/web/src/feedback-report.mjs).
  feedbackQuestion: '¿El resultado es correcto?',
  feedbackGood: 'Sí',
  feedbackBad: 'No',
  feedbackProblem: 'Informar de un problema',
  feedbackHint: 'Abre una incidencia de GitHub que usted lee y envía (se necesita una cuenta de GitHub). Su documento no se incluye.',
  feedbackComment: '¿Qué esperaba y qué obtuvo? Un pequeño ejemplo de Markdown que lo muestre es lo que más ayuda, si puede compartirlo.',
  feedbackNotesCaution: 'Los avisos de abajo pueden citar su documento (una etiqueta, la ruta de una imagen): quite lo que no quiera hacer público antes de enviar.',
  letterAssumed: 'Tamaño de los diagramas: se supone una página Carta (esta versión de Word no indica el diseño de página).',

  clickToCopy: 'Haga clic en Copiar como Markdown, abajo: Word no deja que el panel escriba en el portapapeles al abrirse.',
  emptySelection: 'No hay nada seleccionado. Seleccione contenido del documento, o tómelo entero con Copiar todo.',
  copyByHand: 'Word no dejó que el panel escribiera en el portapapeles. El Markdown está abajo, seleccionado: cópielo con Ctrl+C.',
  copyOutLabel: 'Markdown de la selección',
  clickToCut: 'Haga clic en Cortar como Markdown, abajo: Word no deja que el panel escriba en el portapapeles al abrirse.',
  cutByHand: 'Word no dejó que el panel escribiera en el portapapeles; la selección sigue en el documento. El Markdown está abajo, seleccionado: cópielo con Ctrl+C.',
  cutKept: 'Copiado, pero Word no dejó quitar la selección del documento.',
  downloaded: 'Descargado',
  saveByHand: 'Word no dejó que el panel guardara un archivo. El Markdown está abajo, seleccionado: cópielo con Ctrl+C.',
  emptyDocument: 'El documento está vacío: no hay nada que guardar.',
  documentOutLabel: 'Markdown del documento',
  live: {
    copy: 'Copiar todo',
    copied: 'Copiado',
    empty: 'El documento está vacío.',
    tooLarge: 'Documento demasiado grande para el Markdown en directo: use Guardar como .md.',
    unavailable: 'Ahora no se puede mostrar el Markdown del documento.',
    readOnly: 'Solo lectura: edite el documento en Word, este Markdown lo sigue. Un clic en una línea lleva a ella.',
  },
  untitled: 'Documento',
  wayBack: {
    links: (n) => (n === 1 ? '1 vínculo conservó su texto sin su destino: solo se conservan http, https, mailto y tel.' : `${n} vínculos conservaron su texto sin su destino: solo se conservan http, https, mailto y tel.`),
    images: (n) => (n === 1 ? '1 imagen se convirtió en [image: …], con su texto alternativo.' : `${n} imágenes se convirtieron en [image: …], con su texto alternativo.`),
    drawings: (n) => (n === 1 ? '1 dibujo (formas, SmartArt o gráfico) se convirtió en [drawing: …], con su texto alternativo.' : `${n} dibujos (formas, SmartArt o gráficos) se convirtieron en [drawing: …], con su texto alternativo.`),
    tables: (n) => (n === 1 ? '1 tabla tenía celdas de varias líneas (párrafos, una lista, una tabla anidada): cada una cabe ahora en una línea, sus partes separadas por «;».' : `${n} tablas tenían celdas de varias líneas (párrafos, una lista, una tabla anidada): cada una cabe ahora en una línea, sus partes separadas por «;».`),
    revisions: (n) => (n === 1 ? '1 cambio con seguimiento se escribe en CriticMarkup ({++ añadido ++}, {-- eliminado --}, {~~ antes ~> después ~~}), sin su autor.' : `${n} cambios con seguimiento se escriben en CriticMarkup ({++ añadido ++}, {-- eliminado --}, {~~ antes ~> después ~~}), sin sus autores.`),
    comments: (n) => (n === 1 ? '1 comentario se escribe en CriticMarkup ({== pasaje ==}{>> comentario <<}), sin su autor.' : `${n} comentarios se escriben en CriticMarkup ({== pasaje ==}{>> comentario <<}), sin sus autores.`),
  },
  tooLarge: (size) => `La selección tiene ${size} MB de contenido de Word: convertirla puede bloquear el panel un rato.`,
  convertAnyway: 'Convertir de todos modos',
  tooLargeNever: (size, limit) => `La selección tiene ${size} MB de contenido de Word, más de los ${limit} MB que el panel puede leer. Cópiela en varias partes.`,
  unreadable: 'No se pudo leer este contenido; no se copió nada.',
  docTooLarge: (size) => `El documento tiene ${size} MB de contenido de Word: convertirlo puede bloquear el panel un rato.`,
  docTooLargeNever: (size, limit) => `El documento tiene ${size} MB de contenido de Word, más de los ${limit} MB que el panel puede leer. Cópielo en varias partes con Copiar como Markdown.`,
  docUnreadable: 'No se pudo leer este contenido; no se guardó nada.',
  saveChoose: 'El Markdown está listo. Haga clic en Guardar como .md… para elegir dónde guardarlo.',
  saveCancelled: 'No se guardó nada.',

  settings: 'Configuración',
  back: 'Volver',
  help: 'Ayuda',
  sectionDiagrams: 'Diagramas',
  smartArt: 'SmartArt',
  smartArtHint: 'Procesos, ciclos, árboles, mapas mentales y cronologías se convierten en SmartArt que puede cambiar de estilo en Word.',
  smartArtStyle: 'Aspecto de los SmartArt',
  smartArtStyles: { simple: 'Simple', subtle: 'Sutil', moderate: 'Efecto moderado', 'intense-accent': 'Énfasis intenso', colorful: 'Multicolor', 'colorful-moderate': 'Multicolor, moderado', intense: 'Efecto intenso' },
  charts: 'Gráficos de Word',
  chartsHint: 'Los gráficos circulares, de barras, de líneas y radiales se convierten en gráficos de Word con datos editables.',
  sectionLook: 'Apariencia',
  theme: 'Tema del panel',
  themes: { word: 'Como Word', light: 'Claro', dark: 'Oscuro' },
  iconStyle: 'Estilo de iconos',
  iconStyles: {
    C: { name: 'Markdown', hint: 'La marca M↓, la acción abajo a la derecha.' },
    A: { name: 'Gesto de Word', hint: 'El dibujo de Word para cada acción, con el rombo del proyecto.' },
    B: { name: 'Rombo', hint: 'El rombo del proyecto, la acción abajo a la derecha.' },
  },
  iconRibbonNote: 'La cinta mantiene el estilo Markdown: Word no deja que un complemento cambie sus iconos.',
  reset: 'Restablecer los valores predeterminados',
  notSaved: 'Esta configuración no se puede guardar en este equipo: vale hasta que se cierre el panel.',
};

/**
 * The Russian plural: one form for 1, 21, 31…, another for 2–4, 22–24…, a third for the rest.
 * @param {number} n
 * @param {[string, string, string]} forms e.g. ['диаграмма', 'диаграммы', 'диаграмм']
 */
function russianPlural(n, [one, few, many]) {
  const tens = n % 100;
  const units = n % 10;
  if (tens >= 11 && tens <= 14) return many;
  if (units === 1) return one;
  if (units >= 2 && units <= 4) return few;
  return many;
}

/** @type {PaneText} */
const ru = {
  lang: 'ru',
  colon: ': ',
  stop: '.',
  list: ', ',
  aside: (text) => ` (${text})`,
  verbs: {
    paste: { button: 'Вставить Markdown', busy: 'Вставка…', done: 'Вставлено' },
    open: { button: 'Открыть файл .md', busy: 'Открытие…', done: 'Открыто в новом документе' },
    insert: { button: 'Вставить файл .md', busy: 'Вставка…', done: 'Вставлено' },
    copy: { button: 'Копировать как Markdown', busy: 'Копирование…', done: 'Скопировано' },
    cut: { button: 'Вырезать как Markdown', busy: 'Копирование…', done: 'Вырезано' },
    save: { button: 'Сохранить как .md…', busy: 'Сохранение…', done: 'Сохранено' },
  },
  progress: (busy, done, total) => `${busy} диаграмма ${done} из ${total}`,
  diagrams: (n) => `${n} ${russianPlural(n, ['диаграмма', 'диаграммы', 'диаграмм'])}`,
  // "label: count" rather than "count label", which would need each label's three plural forms.
  kinds: { shapes: (n) => `фигурами: ${n}`, smartart: (n) => `SmartArt: ${n}`, chart: (n) => `диаграммами Word: ${n}`, code: (n) => `оставлено кодом: ${n}` },
  notes: (n) => `${n} ${russianPlural(n, ['примечание', 'примечания', 'примечаний'])}`,

  clipboardAsk: 'Word запросит доступ к буферу обмена: он нужен только для того, чтобы прочитать то, что вы вставляете.',
  entry: 'Вставьте Markdown сюда (Ctrl+V)\nили перетащите файл .md',
  entryOpen: 'Вставьте Markdown сюда (Ctrl+V)\nили перетащите файл .md: он откроется в новом документе',
  pasteInEntry: 'Word не позволяет панели читать буфер обмена: щёлкните в поле выше и нажмите Ctrl+V.',

  welcomeTitle: 'Добро пожаловать',
  welcomeSteps: [
    'Скопируйте Markdown: ответ ИИ, страницу вики, файл .md.',
    'Вставьте его в поле «Markdown → Word» этой панели (Ctrl+V): он появится в позиции курсора.',
    'Редактируйте диаграммы как любую другую фигуру Word.',
  ],
  welcomeDone: 'Понятно',

  fileOpen: 'Новый документ',
  fileInsert: 'В позицию курсора',
  fileChoose: 'Выбрать файл .md',
  fileNotText: 'В этом файле нет читаемого текста.',

  engineFirst: (done, total) => `Первый запуск: загрузка движка преобразования, ${done} из ${total} МБ, только один раз.`,
  engineLoading: 'Подготовка движка преобразования…',
  engineReady: (version) => `Pandoc ${version} внутри Word: ничего никуда не отправляется.`,

  emptyClipboard: 'В буфере обмена нет текста. Скопируйте Markdown и повторите попытку.',
  protectedDoc: 'Этот документ защищён от изменений.',
  refusedHere: 'Word не позволяет вставить сюда. Поместите курсор в основной текст.',
  engineNetwork: 'Не удалось загрузить движок преобразования (63 МБ). Проверьте подключение.',
  engineIntegrity: 'Загруженный движок не совпадает с ожидаемым; он не был запущен.',
  engineUnsupported: 'Эта версия Word не может запустить движок преобразования.',
  openFailed: 'Word не смог открыть новый документ. Текущий документ не изменён.',
  failed: (verb, cause) => `Не удалось ${verb === 'open' ? 'открыть' : verb === 'copy' ? 'скопировать' : verb === 'save' ? 'сохранить' : verb === 'cut' ? 'вырезать' : 'вставить'}: ${cause}`,
  retry: 'Повторить',
  copyDetails: 'Копировать технические сведения',
  detailsCopied: 'Сведения скопированы.',
  // Feedback without tracking: a prefilled GitHub issue (packages/web/src/feedback-report.mjs).
  feedbackQuestion: 'Результат верный?',
  feedbackGood: 'Да',
  feedbackBad: 'Нет',
  feedbackProblem: 'Сообщить о проблеме',
  feedbackHint: 'Открывает задачу на GitHub, которую вы сами читаете и отправляете (нужна учётная запись GitHub). Ваш документ в неё не входит.',
  feedbackComment: 'Что вы ожидали и что получили? Больше всего поможет небольшой пример Markdown, который это показывает, если вы можете им поделиться.',
  feedbackNotesCaution: 'Замечания ниже могут цитировать ваш документ (подпись, путь к изображению): перед отправкой уберите то, что не должно стать публичным.',
  letterAssumed: 'Размер диаграмм: предполагается страница Letter (эта версия Word не сообщает параметры страницы).',

  clickToCopy: 'Нажмите «Копировать как Markdown» ниже: Word не позволяет панели записывать в буфер обмена при открытии.',
  emptySelection: 'Ничего не выделено. Выделите содержимое документа или возьмите его целиком кнопкой «Копировать всё».',
  copyByHand: 'Word не позволил панели записать в буфер обмена. Markdown ниже, он выделен: скопируйте его клавишами Ctrl+C.',
  copyOutLabel: 'Markdown выделенного фрагмента',
  clickToCut: 'Нажмите «Вырезать как Markdown» ниже: Word не позволяет панели записывать в буфер обмена при открытии.',
  cutByHand: 'Word не позволил панели записать в буфер обмена, поэтому выделенный фрагмент остался в документе. Markdown ниже, он выделен: скопируйте его клавишами Ctrl+C.',
  cutKept: 'Скопировано, но Word не позволил удалить выделенный фрагмент из документа.',
  downloaded: 'Загружено',
  saveByHand: 'Word не позволил панели сохранить файл. Markdown ниже, он выделен: скопируйте его клавишами Ctrl+C.',
  emptyDocument: 'Документ пуст: сохранять нечего.',
  documentOutLabel: 'Markdown документа',
  live: {
    copy: 'Копировать всё',
    copied: 'Скопировано',
    empty: 'Документ пуст.',
    tooLarge: 'Документ слишком большой для Markdown в реальном времени: используйте «Сохранить как .md».',
    unavailable: 'Markdown документа сейчас показать нельзя.',
    readOnly: 'Только для чтения: редактируйте документ в Word, этот Markdown следует за ним. Щелчок по строке переводит к ней.',
  },
  untitled: 'Документ',
  // "label: count", as for the diagram kinds.
  wayBack: {
    links: (n) => `Ссылки, сохранившие только текст, без адреса: ${n}. Сохраняются только http, https, mailto и tel.`,
    images: (n) => `Рисунки, ставшие [image: …] с замещающим текстом: ${n}.`,
    drawings: (n) => `Графические объекты (фигуры, SmartArt, диаграммы), ставшие [drawing: …] с замещающим текстом: ${n}.`,
    tables: (n) => `Таблицы с многострочными ячейками (абзацы, список, вложенная таблица), где каждая ячейка теперь в одну строку, части разделены «;»: ${n}.`,
    revisions: (n) => `Записанные в CriticMarkup исправления ({++ добавлено ++}, {-- удалено --}, {~~ было ~> стало ~~}), без авторов: ${n}.`,
    comments: (n) => `Записанные в CriticMarkup примечания ({== фрагмент ==}{>> примечание <<}), без авторов: ${n}.`,
  },
  tooLarge: (size) => `Выделенный фрагмент содержит ${size} МБ данных Word: преобразование может на время заблокировать панель.`,
  convertAnyway: 'Всё равно преобразовать',
  tooLargeNever: (size, limit) => `Выделенный фрагмент содержит ${size} МБ данных Word, больше ${limit} МБ, которые может прочитать панель. Скопируйте его по частям.`,
  unreadable: 'Не удалось прочитать это содержимое; ничего не скопировано.',
  docTooLarge: (size) => `Документ содержит ${size} МБ данных Word: преобразование может на время заблокировать панель.`,
  docTooLargeNever: (size, limit) => `Документ содержит ${size} МБ данных Word, больше ${limit} МБ, которые может прочитать панель. Скопируйте его по частям командой «Копировать как Markdown».`,
  docUnreadable: 'Не удалось прочитать это содержимое; ничего не сохранено.',
  saveChoose: 'Markdown готов. Нажмите «Сохранить как .md…», чтобы выбрать, куда его сохранить.',
  saveCancelled: 'Ничего не сохранено.',

  settings: 'Параметры',
  back: 'Назад',
  help: 'Справка',
  sectionDiagrams: 'Диаграммы',
  smartArt: 'SmartArt',
  smartArtHint: 'Процессы, циклы, деревья, интеллект-карты и временные шкалы становятся рисунками SmartArt, которые можно переоформить в Word.',
  smartArtStyle: 'Вид SmartArt',
  smartArtStyles: { simple: 'Простой', subtle: 'Сдержанный', moderate: 'Умеренный эффект', 'intense-accent': 'Яркий акцент', colorful: 'Цветной', 'colorful-moderate': 'Цветной, умеренный', intense: 'Сильный эффект' },
  charts: 'Диаграммы Word',
  chartsHint: 'Круговые, линейчатые, графики и лепестковые диаграммы становятся диаграммами Word с редактируемыми данными.',
  sectionLook: 'Оформление',
  theme: 'Тема панели',
  themes: { word: 'Как в Word', light: 'Светлая', dark: 'Тёмная' },
  iconStyle: 'Стиль значков',
  iconStyles: {
    C: { name: 'Markdown', hint: 'Знак M↓, действие справа внизу.' },
    A: { name: 'Жест Word', hint: 'Рисунок Word для каждого действия, с ромбом проекта.' },
    B: { name: 'Ромб', hint: 'Ромб проекта, действие справа внизу.' },
  },
  iconRibbonNote: 'Лента сохраняет стиль Markdown: Word не позволяет надстройке менять её значки.',
  reset: 'Восстановить значения по умолчанию',
  notSaved: 'Эти параметры нельзя сохранить на этом компьютере: они действуют, пока панель открыта.',
};

/** @type {PaneText} */
const zh = {
  lang: 'zh-CN', // <html lang>: Simplified glyphs, not Japanese ones, from a CJK font
  colon: '：',
  stop: '。',
  list: '，',
  aside: (text) => `（${text}）`,
  verbs: {
    paste: { button: '粘贴 Markdown', busy: '正在粘贴…', done: '已粘贴' },
    open: { button: '打开 .md 文件', busy: '正在打开…', done: '已在新文档中打开' },
    insert: { button: '插入 .md 文件', busy: '正在插入…', done: '已插入' },
    copy: { button: '复制为 Markdown', busy: '正在复制…', done: '已复制' },
    cut: { button: '剪切为 Markdown', busy: '正在复制…', done: '已剪切' },
    save: { button: '另存为 .md…', busy: '正在保存…', done: '已保存' },
  },
  progress: (busy, done, total) => `${busy} 图表 ${done} / ${total}`,
  diagrams: (n) => `${n} 个图表`,
  kinds: { shapes: (n) => `${n} 个为形状`, smartart: (n) => `${n} 个 SmartArt`, chart: (n) => `${n} 个 Word 图表`, code: (n) => `${n} 个保留为代码` },
  notes: (n) => `${n} 条说明`,

  clipboardAsk: 'Word 会请求访问剪贴板：仅用于读取您粘贴的内容。',
  entry: '在此粘贴 Markdown (Ctrl+V)\n或拖放 .md 文件',
  entryOpen: '在此粘贴 Markdown (Ctrl+V)\n或拖放 .md 文件：将在新文档中打开',
  pasteInEntry: 'Word 不允许窗格读取剪贴板：请单击上方的框，然后按 Ctrl+V。',

  welcomeTitle: '欢迎',
  welcomeSteps: [
    '复制 Markdown：AI 的回答、维基页面、.md 文件均可。',
    '将其粘贴到本窗格的“Markdown → Word”框中 (Ctrl+V)：内容会插入到光标处。',
    '像编辑其他 Word 形状一样编辑图表。',
  ],
  welcomeDone: '知道了',

  fileOpen: '新文档',
  fileInsert: '在光标处',
  fileChoose: '选择 .md 文件',
  fileNotText: '此文件不包含可读的文本。',

  engineFirst: (done, total) => `首次使用：正在下载转换引擎，${done} / ${total} MB，仅此一次。`,
  engineLoading: '正在准备转换引擎…',
  engineReady: (version) => `Pandoc ${version}，在 Word 中运行：不发送任何内容。`,

  emptyClipboard: '剪贴板中没有文本。请复制 Markdown 后重试。',
  protectedDoc: '此文档受保护，无法修改。',
  refusedHere: 'Word 不允许在此处粘贴。请将光标放在正文中。',
  engineNetwork: '无法下载转换引擎 (63 MB)。请检查网络连接。',
  engineIntegrity: '下载的引擎与预期不符，未运行。',
  engineUnsupported: '此版本的 Word 无法运行转换引擎。',
  openFailed: 'Word 无法打开新文档。当前文档未被修改。',
  failed: (verb, cause) => `${verb === 'paste' ? '粘贴' : verb === 'open' ? '打开' : verb === 'copy' ? '复制' : verb === 'save' ? '保存' : verb === 'cut' ? '剪切' : '插入'}失败：${cause}`,
  retry: '重试',
  copyDetails: '复制技术详细信息',
  detailsCopied: '已复制详细信息。',
  // Feedback without tracking: a prefilled GitHub issue (packages/web/src/feedback-report.mjs).
  feedbackQuestion: '结果正确吗？',
  feedbackGood: '是',
  feedbackBad: '否',
  feedbackProblem: '报告问题',
  feedbackHint: '打开一个由您自己阅读并提交的 GitHub 议题（需要 GitHub 账号）。不包含您的文档。',
  feedbackComment: '您期望得到什么，实际得到了什么？如果可以分享，一小段能重现问题的 Markdown 最有帮助。',
  feedbackNotesCaution: '下面的提示可能引用您的文档（某个标签、某个图片路径）：提交前请删除您不想公开的内容。',
  letterAssumed: '图表尺寸：假定为 Letter 页面（此版本的 Word 不提供页面设置）。',

  clickToCopy: '请单击下方的“复制为 Markdown”：Word 不允许窗格在打开时写入剪贴板。',
  emptySelection: '未选择任何内容。请在文档中选择内容，或用“全部复制”获取整个文档。',
  copyByHand: 'Word 不允许窗格写入剪贴板。Markdown 在下方，已选中：请按 Ctrl+C 复制。',
  copyOutLabel: '所选内容的 Markdown',
  clickToCut: '请单击下方的“剪切为 Markdown”：Word 不允许窗格在打开时写入剪贴板。',
  cutByHand: 'Word 不允许窗格写入剪贴板，因此所选内容仍保留在文档中。Markdown 在下方，已选中：请按 Ctrl+C 复制。',
  cutKept: '已复制，但 Word 不允许从文档中删除所选内容。',
  downloaded: '已下载',
  saveByHand: 'Word 不允许窗格保存文件。Markdown 在下方，已选中：请按 Ctrl+C 复制。',
  emptyDocument: '文档为空：没有可保存的内容。',
  documentOutLabel: '文档的 Markdown',
  live: {
    copy: '全部复制',
    copied: '已复制',
    empty: '文档为空。',
    tooLarge: '文档太大，无法实时显示 Markdown：请使用“另存为 .md”。',
    unavailable: '暂时无法显示文档的 Markdown。',
    readOnly: '只读：请在 Word 中编辑文档，此 Markdown 随之更新。单击某一行即可跳转到该处。',
  },
  untitled: '文档',
  wayBack: {
    links: (n) => `${n} 个链接只保留了文字，没有保留目标：仅保留 http、https、mailto 和 tel。`,
    images: (n) => `${n} 张图片变为 [image: …]，附带其替代文字。`,
    drawings: (n) => `${n} 个绘图（形状、SmartArt 或图表）变为 [drawing: …]，附带其替代文字。`,
    tables: (n) => `${n} 个表格含有多行单元格（多个段落、列表或嵌套表格）：每个单元格现在只占一行，各部分以“;”分隔。`,
    revisions: (n) => `${n} 处修订已写成 CriticMarkup（{++ 新增 ++}、{-- 删除 --}、{~~ 原文 ~> 新文 ~~}），不含作者。`,
    comments: (n) => `${n} 条批注已写成 CriticMarkup（{== 段落 ==}{>> 批注 <<}），不含作者。`,
  },
  tooLarge: (size) => `所选内容包含 ${size} MB 的 Word 数据：转换可能使窗格暂时无响应。`,
  convertAnyway: '仍然转换',
  tooLargeNever: (size, limit) => `所选内容包含 ${size} MB 的 Word 数据，超过窗格可读取的 ${limit} MB。请分几次复制。`,
  unreadable: '无法读取此内容；未复制任何内容。',
  docTooLarge: (size) => `文档包含 ${size} MB 的 Word 数据：转换可能使窗格暂时无响应。`,
  docTooLargeNever: (size, limit) => `文档包含 ${size} MB 的 Word 数据，超过窗格可读取的 ${limit} MB。请使用“复制为 Markdown”分几次复制。`,
  docUnreadable: '无法读取此内容；未保存任何内容。',
  saveChoose: 'Markdown 已准备好。请单击“另存为 .md…”选择保存位置。',
  saveCancelled: '未保存任何内容。',

  settings: '设置',
  back: '返回',
  help: '帮助',
  sectionDiagrams: '图表',
  smartArt: 'SmartArt',
  smartArtHint: '流程、循环、树、思维导图和时间线会变成 SmartArt，可在 Word 中重新设置样式。',
  smartArtStyle: 'SmartArt 外观',
  smartArtStyles: { simple: '简单', subtle: '细微', moderate: '中等效果', 'intense-accent': '强烈强调', colorful: '彩色', 'colorful-moderate': '彩色，中等', intense: '强烈效果' },
  charts: 'Word 图表',
  chartsHint: '饼图、条形图、折线图和雷达图会变成数据可编辑的 Word 图表。',
  sectionLook: '外观',
  theme: '窗格主题',
  themes: { word: '跟随 Word', light: '浅色', dark: '深色' },
  iconStyle: '图标样式',
  iconStyles: {
    C: { name: 'Markdown', hint: 'M↓ 标记，操作在右下角。' },
    A: { name: 'Word 手势', hint: '每个操作使用 Word 的图示，并带有项目的菱形。' },
    B: { name: '菱形', hint: '项目的菱形，操作在右下角。' },
  },
  iconRibbonNote: '功能区保持 Markdown 样式：Word 不允许加载项更改其图标。',
  reset: '恢复默认设置',
  notSaved: '无法在此电脑上保存这些设置：它们在窗格关闭前有效。',
};

/** Every language of the pane, by the first part of Word's display language. */
export const PANE_TEXTS = { fr, en, de, es, ru, zh };

/**
 * The pane's words for Word's display language: its language when the pane has it, English otherwise.
 * Chinese means Simplified: Word in Traditional Chinese (zh-TW, zh-HK) gets English rather than a script
 * its reader did not ask for.
 * @param {string | undefined} displayLanguage e.g. `fr-FR`, `zh-CN`
 * @returns {PaneText}
 */
export function textFor(displayLanguage) {
  const parts = (displayLanguage ?? '').toLowerCase().split('-');
  if (parts[0] === 'zh') return parts.some((p) => p === 'tw' || p === 'hk' || p === 'mo' || p === 'hant') ? en : zh;
  return PANE_TEXTS[/** @type {keyof typeof PANE_TEXTS} */ (parts[0] ?? '')] ?? en;
}

/**
 * The status line after an action: "Collé." alone without diagrams, otherwise the count and, when the
 * diagrams did not all become the same thing, or became something other than shapes, the breakdown.
 * @param {PaneText} t
 * @param {Action} action
 * @param {DiagramKinds | undefined} kinds
 * @param {number} diagrams
 */
export function summary(t, action, kinds, diagrams) {
  const done = t.verbs[action].done;
  if (!diagrams) return `${done}${t.stop}`;
  const parts = kinds
    ? /** @type {(keyof DiagramKinds)[]} */ (['smartart', 'chart', 'shapes', 'code']).filter((k) => kinds[k] > 0).map((k) => t.kinds[k](kinds[k]))
    : [];
  const onlyShapes = kinds ? kinds.shapes === diagrams : true;
  return `${done}${t.colon}${t.diagrams(diagrams)}${parts.length && !onlyShapes ? t.aside(parts.join(t.list)) : ''}${t.stop}`;
}

/**
 * The status line after Save as .md: the file's name, after "Saved" when the person chose where (the save
 * dialog), after "Downloaded" when the browser put it in its downloads folder (no save dialog there).
 * @param {PaneText} t
 * @param {string} name
 * @param {boolean} downloaded
 */
export function savedLine(t, name, downloaded) {
  return `${downloaded ? t.downloaded : t.verbs.save.done}${t.colon}${name}${t.stop}`;
}

/**
 * The name offered for the saved file: the document's own, its extension replaced by `.md`; `untitled`
 * when the document has not been saved yet (Word gives no address then). Characters Windows refuses in a
 * file name are replaced.
 * @param {string | undefined} url `Office.context.document.url`: a path, or an address for a cloud document.
 * @param {string} untitled
 */
export function markdownFileName(url, untitled) {
  const path = (url ?? '').replace(/[?#].*$/, '');
  const last = path.split(/[\\/]/).pop() ?? '';
  let base = last;
  try {
    base = decodeURIComponent(last);
  } catch {
    // Not percent-encoded as an address would be: a plain path, kept as it is.
  }
  // eslint-disable-next-line no-control-regex -- control characters are exactly what Windows refuses
  base = base.replace(/\.(docx|docm|doc|dotx|dotm|odt|rtf)$/i, '').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').trim();
  return `${base || untitled}.md`;
}

/**
 * The notes of a copy (or a cut) as Markdown: one for each kind of thing the way back did not keep as it was in
 * Word (ADR 0014: nothing dropped silently), none when it kept everything.
 * @param {PaneText} t
 * @param {{ unsafeLinks: number, images: number, drawings: number, tablesFlattened: number, revisions: number, comments: number }} report What
 *   `markdownFromWord()` counted.
 * @returns {string[]}
 */
export function wayBackNotes(t, report) {
  return [
    ...(report.unsafeLinks ? [t.wayBack.links(report.unsafeLinks)] : []),
    ...(report.images ? [t.wayBack.images(report.images)] : []),
    ...(report.drawings ? [t.wayBack.drawings(report.drawings)] : []),
    ...(report.tablesFlattened ? [t.wayBack.tables(report.tablesFlattened)] : []),
    ...(report.revisions ? [t.wayBack.revisions(report.revisions)] : []),
    ...(report.comments ? [t.wayBack.comments(report.comments)] : []),
  ];
}
