/**
 * The pane's words, in the six languages of the VS Code extension (UX_SPEC §2.6, §2.11): French, English,
 * German, Spanish, Russian and Simplified Chinese; the ribbon's are the manifest's Overrides. Same verb
 * from the button to the confirmation (Coller du Markdown, Collage…, Collé), "diagramme" never "schéma",
 * the names Word gives its own tabs and commands in each language (Accueil, Start, Inicio, Главная, 开始),
 * and the sentence's punctuation with its words (French spaces, Chinese full-width marks).
 */

/**
 * @typedef {{ shapes: number, smartart: number, chart: number, code: number }} DiagramKinds
 * @typedef {'paste' | 'open' | 'insert' | 'copy' | 'cut' | 'save' | 'update' | 'check'} Action
 */

import { WAY_BACK_NOTES, wayBackNotes } from '../../web/src/way-back-notes.mjs';
import { outputFileName } from '../../web/src/file-name.mjs';

export { wayBackNotes };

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
    update: { button: 'Mettre à jour', busy: 'Mise à jour…', done: 'Mis à jour' },
    check: { button: 'Vérifier ce que Markdown garde', busy: 'Vérification…', done: 'Vérifié' },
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
  protectedDoc: 'Ce document est protégé contre les modifications. Levez la protection (Révision > Restreindre la modification), ou demandez une copie modifiable à son auteur.',
  refusedHere: 'Word refuse le collage à cet endroit. Placez le curseur dans le corps du texte.',
  engineNetwork: 'Le moteur de conversion (63 Mo) n’a pas pu être téléchargé. Vérifiez la connexion.',
  engineIntegrity: 'Le moteur téléchargé n’est pas celui attendu ; il n’a pas été lancé.',
  engineUnsupported: 'Cette version de Word ne peut pas faire tourner le moteur de conversion.',
  openFailed: 'Word n’a pas pu ouvrir de nouveau document. Le document en cours n’a pas été modifié.',
  failed: (verb, cause) => `${verb === 'paste' ? 'Le collage' : verb === 'open' ? 'L’ouverture' : verb === 'copy' ? 'La copie' : verb === 'save' ? 'L’enregistrement' : verb === 'cut' ? 'La coupe' : verb === 'update' ? 'La mise à jour' : verb === 'check' ? 'La vérification' : 'L’insertion'} a échoué : ${cause}`,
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
  // What Markdown keeps of the document (ADR 0023): the verdict, then a note for each point beside those of the way back.
  check: {
    kept: 'Markdown garde tout le contenu et la structure de ce document. Les polices, les couleurs et les marges appartiennent à Word.',
    lost: (n) => (n === 1 ? 'Markdown ne garde pas tout de ce document : 1 point, ci-dessous.' : `Markdown ne garde pas tout de ce document : ${n} points, ci-dessous.`),
    differs: (before, after) => `Du texte ne revient pas pareil après un aller-retour : « ${before} » devient « ${after} ».`,
    nothing: 'rien',
    authors: (n) => (n === 1 ? 'Le nom d’un auteur de modifications suivies ou de commentaires n’est pas gardé ; leur texte l’est.' : `Les noms de ${n} auteurs de modifications suivies ou de commentaires ne sont pas gardés ; leur texte l’est.`),
    pictures: (n) => (n === 1 ? '1 image : Markdown la montre depuis un fichier à côté de lui, que ce volet n’écrit pas. Ouvrez le document sur le site ou dans VS Code pour l’obtenir.' : `${n} images : Markdown les montre depuis des fichiers à côté de lui, que ce volet n’écrit pas. Ouvrez le document sur le site ou dans VS Code pour les obtenir.`),
  },
  untitled: 'Document',
  wayBack: WAY_BACK_NOTES.fr,
  tooLarge: (size) => `La sélection fait ${size} Mo de contenu Word : la convertir peut bloquer le volet un moment.`,
  convertAnyway: 'Convertir quand même',
  tooLargeNever: (size, limit) => `La sélection fait ${size} Mo de contenu Word, au-delà des ${limit} Mo que le volet peut lire. Copiez-la en plusieurs fois.`,
  unreadable: 'Ce contenu n’a pas pu être lu ; rien n’a été copié.',
  docTooLarge: (size) => `Le document fait ${size} Mo de contenu Word : le convertir peut bloquer le volet un moment.`,
  docTooLargeNever: (size, limit) => `Le document fait ${size} Mo de contenu Word, au-delà des ${limit} Mo que le volet peut lire. Copiez-le en plusieurs fois avec Copier en Markdown.`,
  docUnreadable: 'Ce contenu n’a pas pu être lu ; rien n’a été enregistré.',
  saveChoose: 'Le Markdown est prêt. Cliquez sur Enregistrer en .md… pour choisir où l’enregistrer.',
  saveCancelled: 'Rien n’a été enregistré.',

  // The diagram editor, and the diagrams’ text kept in the document (§2.16, ADR 0016). "Texte", never "source".
  diagram: {
    title: 'Diagramme',
    selected: 'Un diagramme est sélectionné.',
    pending: 'Un diagramme est en cours de modification.',
    edit: 'Modifier',
    resume: 'Reprendre',
    source: 'Texte du diagramme, en Mermaid ou PlantUML',
    placeholder: 'Écrivez ici un diagramme Mermaid ou PlantUML',
    preview: 'Aperçu du diagramme',
    layoutLost: 'La mise à jour redessine le diagramme : les places et les tailles changées dans Word ne sont pas gardées.',
    reading: 'Lecture du diagramme…',
    none: 'Aucun diagramme modifiable ici. Cliquez sur un diagramme dans le document, puis recommencez.',
    several: 'Plusieurs diagrammes sont sélectionnés. Cliquez sur un seul.',
    noSource: 'Le texte de ce diagramme n’a pas été gardé dans le document et ne peut pas être relu du dessin. Écrivez-en un nouveau pour le remplacer.',
    fromShapes: 'Le texte de ce diagramme n’a pas été gardé dans le document : il a été relu du dessin. Vérifiez-le avant de mettre à jour.',
    notCarried: 'Des changements faits dans Word n’ont pas pu être reportés dans ce texte : une mise à jour les effacerait.',
    carried: (n) => (n === 1 ? '1 changement fait dans Word a été reporté dans ce texte.' : `${n} changements faits dans Word ont été reportés dans ce texte.`),
    notDrawn: 'Ce texte ne donne pas de diagramme.',
    unsaved: 'Vos changements ne sont pas encore dans le document.',
    discard: 'Les abandonner',
    gone: 'Ce diagramme n’est plus dans le document.',
    withText: 'Ce paragraphe contient aussi du texte, que la mise à jour effacerait. Mettez le diagramme seul sur sa ligne, puis recommencez.',
    changedInWord: 'Ce diagramme a changé dans Word depuis son ouverture ici.',
    replaceAnyway: 'Le remplacer',
    readAgain: 'Relire le diagramme',
    keep: 'Garder le texte des diagrammes',
    keepHint: 'Le texte Mermaid ou PlantUML reste dans le document pour y être modifié plus tard. Il n’est pas visible dans Word, mais il part avec le fichier.',
    remove: 'Retirer les textes de ce document',
    removed: (n) => (n === 0 ? 'Ce document ne contient aucun texte de diagramme.' : n === 1 ? '1 texte retiré. Le diagramme reste.' : `${n} textes retirés. Les diagrammes restent.`),
    removeFailed: 'Word n’a pas laissé retirer les textes de ce document.',
  },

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
    update: { button: 'Update', busy: 'Updating…', done: 'Updated' },
    check: { button: 'Check what Markdown keeps', busy: 'Checking…', done: 'Checked' },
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
  protectedDoc: 'This document is protected against changes. Stop the protection (Review > Restrict Editing), or ask its author for a copy you can edit.',
  refusedHere: 'Word refuses to paste here. Put the cursor in the body text.',
  engineNetwork: 'The conversion engine (63 MB) could not be downloaded. Check the connection.',
  engineIntegrity: 'The downloaded engine is not the expected one; it was not run.',
  engineUnsupported: 'This version of Word cannot run the conversion engine.',
  openFailed: 'Word could not open a new document. The current document was not changed.',
  failed: (verb, cause) => `${verb === 'paste' ? 'Pasting' : verb === 'open' ? 'Opening' : verb === 'copy' ? 'Copying' : verb === 'save' ? 'Saving' : verb === 'cut' ? 'Cutting' : verb === 'update' ? 'Updating' : verb === 'check' ? 'Checking' : 'Inserting'} failed: ${cause}`,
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
  check: {
    kept: 'Markdown keeps all of this document’s content and structure. Fonts, colours and margins belong to Word.',
    lost: (n) => (n === 1 ? 'Markdown does not keep all of this document: 1 point, below.' : `Markdown does not keep all of this document: ${n} points, below.`),
    differs: (before, after) => `Some text does not come back the same after a round trip: “${before}” becomes “${after}”.`,
    nothing: 'nothing',
    authors: (n) => (n === 1 ? 'The name of 1 author of tracked changes or comments is not kept; their text is.' : `The names of ${n} authors of tracked changes or comments are not kept; their text is.`),
    pictures: (n) => (n === 1 ? '1 picture: Markdown shows it from a file beside it, which this pane does not write. Open the document on the site or in VS Code to get it.' : `${n} pictures: Markdown shows them from files beside it, which this pane does not write. Open the document on the site or in VS Code to get them.`),
  },
  untitled: 'Document',
  wayBack: WAY_BACK_NOTES.en,
  tooLarge: (size) => `The selection is ${size} MB of Word content: converting it may freeze the pane for a while.`,
  convertAnyway: 'Convert anyway',
  tooLargeNever: (size, limit) => `The selection is ${size} MB of Word content, above the ${limit} MB the pane can read. Copy it in several parts.`,
  unreadable: 'This content could not be read; nothing was copied.',
  docTooLarge: (size) => `The document is ${size} MB of Word content: converting it may freeze the pane for a while.`,
  docTooLargeNever: (size, limit) => `The document is ${size} MB of Word content, above the ${limit} MB the pane can read. Copy it in several parts with Copy as Markdown.`,
  docUnreadable: 'This content could not be read; nothing was saved.',
  saveChoose: 'The Markdown is ready. Click Save as .md… to choose where to save it.',
  saveCancelled: 'Nothing was saved.',
  diagram: {
    title: 'Diagram',
    selected: 'A diagram is selected.',
    pending: 'You have a diagram edit in progress.',
    edit: 'Edit',
    resume: 'Resume',
    source: 'The diagram’s text, in Mermaid or PlantUML',
    placeholder: 'Write a Mermaid or PlantUML diagram here',
    preview: 'Diagram preview',
    layoutLost: 'Updating draws the diagram again: places and sizes changed in Word are not kept.',
    reading: 'Reading the diagram…',
    none: 'No editable diagram here. Click a diagram in the document, then try again.',
    several: 'Several diagrams are selected. Click just one.',
    noSource: 'This diagram’s text was not kept in the document and cannot be read from the drawing. Write a new one to replace it.',
    fromShapes: 'This diagram’s text was not kept in the document: it was read from the drawing. Check it before updating.',
    notCarried: 'Some changes made in Word could not be carried into this text: updating would erase them.',
    carried: (n) => (n === 1 ? '1 change made in Word was carried into this text.' : `${n} changes made in Word were carried into this text.`),
    notDrawn: 'This text does not give a diagram.',
    unsaved: 'Your changes are not in the document yet.',
    discard: 'Discard them',
    gone: 'This diagram is no longer in the document.',
    withText: 'This paragraph also holds text, which updating would erase. Put the diagram alone on its line, then try again.',
    changedInWord: 'This diagram has changed in Word since you opened it here.',
    replaceAnyway: 'Replace it',
    readAgain: 'Read it again',
    keep: 'Keep the diagrams’ text',
    keepHint: 'The Mermaid or PlantUML text stays in the document so it can be edited later. Word does not show it, but it travels with the file.',
    remove: 'Remove the texts from this document',
    removed: (n) => (n === 0 ? 'This document holds no diagram text.' : n === 1 ? '1 text removed. The diagram stays.' : `${n} texts removed. The diagrams stay.`),
    removeFailed: 'Word did not let the texts be removed from this document.',
  },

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
    update: { button: 'Aktualisieren', busy: 'Wird aktualisiert…', done: 'Aktualisiert' },
    check: { button: 'Prüfen, was Markdown behält', busy: 'Wird geprüft…', done: 'Geprüft' },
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
  protectedDoc: 'Dieses Dokument ist vor Änderungen geschützt. Heben Sie den Schutz auf (Überprüfen > Bearbeitung einschränken) oder bitten Sie um eine bearbeitbare Kopie.',
  refusedHere: 'Word lässt hier kein Einfügen zu. Setzen Sie den Cursor in den Fließtext.',
  engineNetwork: 'Die Konvertierungs-Engine (63 MB) konnte nicht heruntergeladen werden. Prüfen Sie die Verbindung.',
  engineIntegrity: 'Die heruntergeladene Engine ist nicht die erwartete; sie wurde nicht ausgeführt.',
  engineUnsupported: 'Diese Word-Version kann die Konvertierungs-Engine nicht ausführen.',
  openFailed: 'Word konnte kein neues Dokument öffnen. Das aktuelle Dokument wurde nicht geändert.',
  failed: (verb, cause) => `${verb === 'open' ? 'Öffnen' : verb === 'copy' ? 'Kopieren' : verb === 'save' ? 'Speichern' : verb === 'cut' ? 'Ausschneiden' : verb === 'update' ? 'Aktualisieren' : verb === 'check' ? 'Prüfen' : 'Einfügen'} fehlgeschlagen: ${cause}`,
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
  check: {
    kept: 'Markdown behält den gesamten Inhalt und die Struktur dieses Dokuments. Schriftarten, Farben und Ränder gehören zu Word.',
    lost: (n) => (n === 1 ? 'Markdown behält nicht alles aus diesem Dokument: 1 Punkt, siehe unten.' : `Markdown behält nicht alles aus diesem Dokument: ${n} Punkte, siehe unten.`),
    differs: (before, after) => `Ein Teil des Textes kommt nach Hin- und Rückweg nicht gleich zurück: Aus „${before}“ wird „${after}“.`,
    nothing: 'nichts',
    authors: (n) => (n === 1 ? 'Der Name eines Autors von Überarbeitungen oder Kommentaren bleibt nicht erhalten, ihr Text schon.' : `Die Namen von ${n} Autoren von Überarbeitungen oder Kommentaren bleiben nicht erhalten, ihr Text schon.`),
    pictures: (n) => (n === 1 ? '1 Bild: Markdown zeigt es aus einer Datei daneben, die dieser Aufgabenbereich nicht schreibt. Öffnen Sie das Dokument auf der Website oder in VS Code, um es zu erhalten.' : `${n} Bilder: Markdown zeigt sie aus Dateien daneben, die dieser Aufgabenbereich nicht schreibt. Öffnen Sie das Dokument auf der Website oder in VS Code, um sie zu erhalten.`),
  },
  untitled: 'Dokument',
  wayBack: WAY_BACK_NOTES.de,
  tooLarge: (size) => `Die Markierung umfasst ${size} MB Word-Inhalt: Die Konvertierung kann den Aufgabenbereich eine Weile blockieren.`,
  convertAnyway: 'Trotzdem konvertieren',
  tooLargeNever: (size, limit) => `Die Markierung umfasst ${size} MB Word-Inhalt, mehr als die ${limit} MB, die der Aufgabenbereich lesen kann. Kopieren Sie sie in mehreren Teilen.`,
  unreadable: 'Dieser Inhalt konnte nicht gelesen werden; nichts wurde kopiert.',
  docTooLarge: (size) => `Das Dokument umfasst ${size} MB Word-Inhalt: Die Konvertierung kann den Aufgabenbereich eine Weile blockieren.`,
  docTooLargeNever: (size, limit) => `Das Dokument umfasst ${size} MB Word-Inhalt, mehr als die ${limit} MB, die der Aufgabenbereich lesen kann. Kopieren Sie es mit „Als Markdown kopieren“ in mehreren Teilen.`,
  docUnreadable: 'Dieser Inhalt konnte nicht gelesen werden; nichts wurde gespeichert.',
  saveChoose: 'Das Markdown ist bereit. Klicken Sie auf „Als .md speichern…“, um den Speicherort zu wählen.',
  saveCancelled: 'Nichts wurde gespeichert.',
  diagram: {
    title: 'Diagramm',
    selected: 'Ein Diagramm ist ausgewählt.',
    pending: 'Ein Diagramm wird gerade bearbeitet.',
    edit: 'Bearbeiten',
    resume: 'Fortsetzen',
    source: 'Text des Diagramms, in Mermaid oder PlantUML',
    placeholder: 'Schreiben Sie hier ein Mermaid- oder PlantUML-Diagramm',
    preview: 'Vorschau des Diagramms',
    layoutLost: 'Beim Aktualisieren wird das Diagramm neu gezeichnet: In Word geänderte Positionen und Größen bleiben nicht erhalten.',
    reading: 'Das Diagramm wird gelesen…',
    none: 'Hier gibt es kein bearbeitbares Diagramm. Klicken Sie im Dokument auf ein Diagramm und versuchen Sie es erneut.',
    several: 'Es sind mehrere Diagramme ausgewählt. Klicken Sie nur auf eines.',
    noSource: 'Der Text dieses Diagramms wurde nicht im Dokument aufbewahrt und lässt sich nicht aus der Zeichnung lesen. Schreiben Sie einen neuen, um es zu ersetzen.',
    fromShapes: 'Der Text dieses Diagramms wurde nicht im Dokument aufbewahrt: Er wurde aus der Zeichnung gelesen. Prüfen Sie ihn vor dem Aktualisieren.',
    notCarried: 'Einige Änderungen aus Word konnten nicht in diesen Text übernommen werden: Beim Aktualisieren gingen sie verloren.',
    carried: (n) => (n === 1 ? '1 Änderung aus Word wurde in diesen Text übernommen.' : `${n} Änderungen aus Word wurden in diesen Text übernommen.`),
    notDrawn: 'Dieser Text ergibt kein Diagramm.',
    unsaved: 'Ihre Änderungen sind noch nicht im Dokument.',
    discard: 'Verwerfen',
    gone: 'Dieses Diagramm ist nicht mehr im Dokument.',
    withText: 'Dieser Absatz enthält auch Text, den das Aktualisieren löschen würde. Setzen Sie das Diagramm allein in eine Zeile und versuchen Sie es erneut.',
    changedInWord: 'Dieses Diagramm wurde in Word geändert, seit Sie es hier geöffnet haben.',
    replaceAnyway: 'Ersetzen',
    readAgain: 'Neu lesen',
    keep: 'Text der Diagramme aufbewahren',
    keepHint: 'Der Mermaid- oder PlantUML-Text bleibt im Dokument, damit er später bearbeitet werden kann. Word zeigt ihn nicht an, er wird aber mit der Datei weitergegeben.',
    remove: 'Texte aus diesem Dokument entfernen',
    removed: (n) => (n === 0 ? 'Dieses Dokument enthält keinen Diagrammtext.' : n === 1 ? '1 Text entfernt. Das Diagramm bleibt.' : `${n} Texte entfernt. Die Diagramme bleiben.`),
    removeFailed: 'Word ließ das Entfernen der Texte aus diesem Dokument nicht zu.',
  },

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
    update: { button: 'Actualizar', busy: 'Actualizando…', done: 'Actualizado' },
    check: { button: 'Comprobar qué conserva Markdown', busy: 'Comprobando…', done: 'Comprobado' },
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
  protectedDoc: 'Este documento está protegido contra cambios. Quite la protección (Revisar > Restringir edición) o pida a su autor una copia editable.',
  refusedHere: 'Word no permite pegar aquí. Coloque el cursor en el cuerpo del texto.',
  engineNetwork: 'No se pudo descargar el motor de conversión (63 MB). Compruebe la conexión.',
  engineIntegrity: 'El motor descargado no es el esperado; no se ejecutó.',
  engineUnsupported: 'Esta versión de Word no puede ejecutar el motor de conversión.',
  openFailed: 'Word no pudo abrir un documento nuevo. El documento actual no se modificó.',
  failed: (verb, cause) => `No se pudo ${verb === 'paste' ? 'pegar' : verb === 'open' ? 'abrir' : verb === 'copy' ? 'copiar' : verb === 'save' ? 'guardar' : verb === 'cut' ? 'cortar' : verb === 'update' ? 'actualizar' : verb === 'check' ? 'comprobar' : 'insertar'}: ${cause}`,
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
  check: {
    kept: 'Markdown conserva todo el contenido y la estructura de este documento. Las fuentes, los colores y los márgenes pertenecen a Word.',
    lost: (n) => (n === 1 ? 'Markdown no conserva todo este documento: 1 punto, abajo.' : `Markdown no conserva todo este documento: ${n} puntos, abajo.`),
    differs: (before, after) => `Parte del texto no vuelve igual después de una ida y vuelta: «${before}» pasa a ser «${after}».`,
    nothing: 'nada',
    authors: (n) => (n === 1 ? 'No se conserva el nombre de 1 autor de cambios controlados o comentarios; su texto sí.' : `No se conservan los nombres de ${n} autores de cambios controlados o comentarios; su texto sí.`),
    pictures: (n) => (n === 1 ? '1 imagen: Markdown la muestra desde un archivo a su lado, que este panel no escribe. Abra el documento en el sitio o en VS Code para obtenerla.' : `${n} imágenes: Markdown las muestra desde archivos a su lado, que este panel no escribe. Abra el documento en el sitio o en VS Code para obtenerlas.`),
  },
  untitled: 'Documento',
  wayBack: WAY_BACK_NOTES.es,
  tooLarge: (size) => `La selección tiene ${size} MB de contenido de Word: convertirla puede bloquear el panel un rato.`,
  convertAnyway: 'Convertir de todos modos',
  tooLargeNever: (size, limit) => `La selección tiene ${size} MB de contenido de Word, más de los ${limit} MB que el panel puede leer. Cópiela en varias partes.`,
  unreadable: 'No se pudo leer este contenido; no se copió nada.',
  docTooLarge: (size) => `El documento tiene ${size} MB de contenido de Word: convertirlo puede bloquear el panel un rato.`,
  docTooLargeNever: (size, limit) => `El documento tiene ${size} MB de contenido de Word, más de los ${limit} MB que el panel puede leer. Cópielo en varias partes con Copiar como Markdown.`,
  docUnreadable: 'No se pudo leer este contenido; no se guardó nada.',
  saveChoose: 'El Markdown está listo. Haga clic en Guardar como .md… para elegir dónde guardarlo.',
  saveCancelled: 'No se guardó nada.',
  diagram: {
    title: 'Diagrama',
    selected: 'Hay un diagrama seleccionado.',
    pending: 'Hay un diagrama a medio modificar.',
    edit: 'Modificar',
    resume: 'Continuar',
    source: 'Texto del diagrama, en Mermaid o PlantUML',
    placeholder: 'Escriba aquí un diagrama Mermaid o PlantUML',
    preview: 'Vista previa del diagrama',
    layoutLost: 'Al actualizar se vuelve a dibujar el diagrama: las posiciones y los tamaños cambiados en Word no se conservan.',
    reading: 'Leyendo el diagrama…',
    none: 'Aquí no hay ningún diagrama modificable. Haga clic en un diagrama del documento y vuelva a intentarlo.',
    several: 'Hay varios diagramas seleccionados. Haga clic en uno solo.',
    noSource: 'El texto de este diagrama no se guardó en el documento y no se puede leer del dibujo. Escriba uno nuevo para reemplazarlo.',
    fromShapes: 'El texto de este diagrama no se guardó en el documento: se ha leído del dibujo. Compruébelo antes de actualizar.',
    notCarried: 'Algunos cambios hechos en Word no se pudieron pasar a este texto: al actualizar se perderían.',
    carried: (n) => (n === 1 ? 'Se ha pasado a este texto 1 cambio hecho en Word.' : `Se han pasado a este texto ${n} cambios hechos en Word.`),
    notDrawn: 'Este texto no da ningún diagrama.',
    unsaved: 'Sus cambios aún no están en el documento.',
    discard: 'Descartarlos',
    gone: 'Este diagrama ya no está en el documento.',
    withText: 'Este párrafo también contiene texto, que se borraría al actualizar. Ponga el diagrama solo en su línea y vuelva a intentarlo.',
    changedInWord: 'Este diagrama ha cambiado en Word desde que lo abrió aquí.',
    replaceAnyway: 'Reemplazarlo',
    readAgain: 'Volver a leerlo',
    keep: 'Guardar el texto de los diagramas',
    keepHint: 'El texto Mermaid o PlantUML se queda en el documento para poder modificarlo más tarde. Word no lo muestra, pero viaja con el archivo.',
    remove: 'Quitar los textos de este documento',
    removed: (n) => (n === 0 ? 'Este documento no contiene ningún texto de diagrama.' : n === 1 ? '1 texto quitado. El diagrama se queda.' : `${n} textos quitados. Los diagramas se quedan.`),
    removeFailed: 'Word no permitió quitar los textos de este documento.',
  },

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
    update: { button: 'Обновить', busy: 'Обновление…', done: 'Обновлено' },
    check: { button: 'Проверить, что сохранит Markdown', busy: 'Проверка…', done: 'Проверено' },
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
  protectedDoc: 'Этот документ защищён от изменений. Снимите защиту (Рецензирование > Ограничить редактирование) или попросите у автора копию для редактирования.',
  refusedHere: 'Word не позволяет вставить сюда. Поместите курсор в основной текст.',
  engineNetwork: 'Не удалось загрузить движок преобразования (63 МБ). Проверьте подключение.',
  engineIntegrity: 'Загруженный движок не совпадает с ожидаемым; он не был запущен.',
  engineUnsupported: 'Эта версия Word не может запустить движок преобразования.',
  openFailed: 'Word не смог открыть новый документ. Текущий документ не изменён.',
  failed: (verb, cause) => `Не удалось ${verb === 'open' ? 'открыть' : verb === 'copy' ? 'скопировать' : verb === 'save' ? 'сохранить' : verb === 'cut' ? 'вырезать' : verb === 'update' ? 'обновить' : verb === 'check' ? 'проверить' : 'вставить'}: ${cause}`,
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
  check: {
    kept: 'Markdown сохраняет всё содержимое и структуру этого документа. Шрифты, цвета и поля относятся к Word.',
    lost: (n) => `Markdown сохраняет не всё из этого документа: ${n} ${russianPlural(n, ['пункт', 'пункта', 'пунктов'])} ниже.`,
    differs: (before, after) => `Часть текста после преобразования туда и обратно возвращается иначе: «${before}» превращается в «${after}».`,
    nothing: 'ничего',
    authors: (n) => `Имена авторов исправлений и примечаний не сохраняются (${n}), а их текст сохраняется.`,
    pictures: (n) => `Рисунки (${n}): Markdown показывает их из файлов рядом с собой, а эта панель их не записывает. Чтобы получить их, откройте документ на сайте или в VS Code.`,
  },
  untitled: 'Документ',
  // "label: count", as for the diagram kinds.
  wayBack: WAY_BACK_NOTES.ru,
  tooLarge: (size) => `Выделенный фрагмент содержит ${size} МБ данных Word: преобразование может на время заблокировать панель.`,
  convertAnyway: 'Всё равно преобразовать',
  tooLargeNever: (size, limit) => `Выделенный фрагмент содержит ${size} МБ данных Word, больше ${limit} МБ, которые может прочитать панель. Скопируйте его по частям.`,
  unreadable: 'Не удалось прочитать это содержимое; ничего не скопировано.',
  docTooLarge: (size) => `Документ содержит ${size} МБ данных Word: преобразование может на время заблокировать панель.`,
  docTooLargeNever: (size, limit) => `Документ содержит ${size} МБ данных Word, больше ${limit} МБ, которые может прочитать панель. Скопируйте его по частям командой «Копировать как Markdown».`,
  docUnreadable: 'Не удалось прочитать это содержимое; ничего не сохранено.',
  saveChoose: 'Markdown готов. Нажмите «Сохранить как .md…», чтобы выбрать, куда его сохранить.',
  saveCancelled: 'Ничего не сохранено.',
  diagram: {
    title: 'Диаграмма',
    selected: 'Выбрана диаграмма.',
    pending: 'Изменение диаграммы не закончено.',
    edit: 'Изменить',
    resume: 'Продолжить',
    source: 'Текст диаграммы на Mermaid или PlantUML',
    placeholder: 'Напишите здесь диаграмму Mermaid или PlantUML',
    preview: 'Просмотр диаграммы',
    layoutLost: 'При обновлении диаграмма рисуется заново: положение и размеры, изменённые в Word, не сохраняются.',
    reading: 'Чтение диаграммы…',
    none: 'Здесь нет диаграммы, которую можно изменить. Щёлкните диаграмму в документе и повторите попытку.',
    several: 'Выбрано несколько диаграмм. Щёлкните только одну.',
    noSource: 'Текст этой диаграммы не сохранён в документе, и прочитать его из рисунка нельзя. Напишите новый, чтобы заменить её.',
    fromShapes: 'Текст этой диаграммы не сохранён в документе: он прочитан из рисунка. Проверьте его перед обновлением.',
    notCarried: 'Некоторые изменения, сделанные в Word, не удалось перенести в этот текст: при обновлении они пропадут.',
    carried: (n) => `В этот текст перенесены изменения, сделанные в Word: ${n}.`,
    notDrawn: 'Из этого текста диаграмма не получается.',
    unsaved: 'Ваших изменений ещё нет в документе.',
    discard: 'Отменить их',
    gone: 'Этой диаграммы больше нет в документе.',
    withText: 'В этом абзаце есть и текст, который пропал бы при обновлении. Поместите диаграмму на отдельную строку и повторите попытку.',
    changedInWord: 'Диаграмма изменилась в Word после того, как вы открыли её здесь.',
    replaceAnyway: 'Заменить',
    readAgain: 'Прочитать заново',
    keep: 'Хранить текст диаграмм',
    keepHint: 'Текст Mermaid или PlantUML остаётся в документе, чтобы его можно было изменить позже. Word его не показывает, но он передаётся вместе с файлом.',
    remove: 'Удалить тексты из этого документа',
    removed: (n) => (n === 0 ? 'В этом документе нет текстов диаграмм.' : `Удалено текстов: ${n}. Сами диаграммы остались.`),
    removeFailed: 'Word не позволил удалить тексты из этого документа.',
  },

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
    update: { button: '更新', busy: '正在更新…', done: '已更新' },
    check: { button: '检查 Markdown 能保留什么', busy: '正在检查…', done: '已检查' },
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
  protectedDoc: '此文档受保护，无法修改。请取消保护（审阅 > 限制编辑），或向作者索取可编辑的副本。',
  refusedHere: 'Word 不允许在此处粘贴。请将光标放在正文中。',
  engineNetwork: '无法下载转换引擎 (63 MB)。请检查网络连接。',
  engineIntegrity: '下载的引擎与预期不符，未运行。',
  engineUnsupported: '此版本的 Word 无法运行转换引擎。',
  openFailed: 'Word 无法打开新文档。当前文档未被修改。',
  failed: (verb, cause) => `${verb === 'paste' ? '粘贴' : verb === 'open' ? '打开' : verb === 'copy' ? '复制' : verb === 'save' ? '保存' : verb === 'cut' ? '剪切' : verb === 'update' ? '更新' : verb === 'check' ? '检查' : '插入'}失败：${cause}`,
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
  check: {
    kept: 'Markdown 保留了此文档的全部内容和结构。字体、颜色和页边距属于 Word。',
    lost: (n) => `Markdown 无法保留此文档的全部内容：共 ${n} 处，见下方。`,
    differs: (before, after) => `部分文本在往返转换后有所不同：“${before}”变为“${after}”。`,
    nothing: '无',
    authors: (n) => `${n} 位修订或批注作者的姓名不会保留；其文本会保留。`,
    pictures: (n) => `${n} 张图片：Markdown 从旁边的文件显示图片，而此窗格不会写入这些文件。请在网站或 VS Code 中打开文档以获取图片。`,
  },
  untitled: '文档',
  wayBack: WAY_BACK_NOTES.zh,
  tooLarge: (size) => `所选内容包含 ${size} MB 的 Word 数据：转换可能使窗格暂时无响应。`,
  convertAnyway: '仍然转换',
  tooLargeNever: (size, limit) => `所选内容包含 ${size} MB 的 Word 数据，超过窗格可读取的 ${limit} MB。请分几次复制。`,
  unreadable: '无法读取此内容；未复制任何内容。',
  docTooLarge: (size) => `文档包含 ${size} MB 的 Word 数据：转换可能使窗格暂时无响应。`,
  docTooLargeNever: (size, limit) => `文档包含 ${size} MB 的 Word 数据，超过窗格可读取的 ${limit} MB。请使用“复制为 Markdown”分几次复制。`,
  docUnreadable: '无法读取此内容；未保存任何内容。',
  saveChoose: 'Markdown 已准备好。请单击“另存为 .md…”选择保存位置。',
  saveCancelled: '未保存任何内容。',
  diagram: {
    title: '图表',
    selected: '已选中一个图表。',
    pending: '有一个图表尚未修改完。',
    edit: '编辑',
    resume: '继续',
    source: '图表的文本（Mermaid 或 PlantUML）',
    placeholder: '在此编写 Mermaid 或 PlantUML 图表',
    preview: '图表预览',
    layoutLost: '更新会重新绘制图表：在 Word 中更改的位置和大小不会保留。',
    reading: '正在读取图表…',
    none: '此处没有可编辑的图表。请在文档中单击一个图表，然后重试。',
    several: '选中了多个图表。请只单击一个。',
    noSource: '此图表的文本未保存在文档中，也无法从图形中读取。请编写新的文本来替换它。',
    fromShapes: '此图表的文本未保存在文档中，当前文本是从图形中读取的。更新前请检查。',
    notCarried: '在 Word 中所做的部分更改无法写入此文本：更新会丢失这些更改。',
    carried: (n) => `已将在 Word 中所做的 ${n} 处更改写入此文本。`,
    notDrawn: '此文本无法生成图表。',
    unsaved: '您的更改尚未写入文档。',
    discard: '放弃更改',
    gone: '此图表已不在文档中。',
    withText: '此段落还包含文字，更新会将其删除。请让图表单独占一行，然后重试。',
    changedInWord: '在此处打开后，该图表在 Word 中发生了变化。',
    replaceAnyway: '仍然替换',
    readAgain: '重新读取',
    keep: '保留图表的文本',
    keepHint: 'Mermaid 或 PlantUML 文本会保留在文档中，以便日后编辑。Word 不会显示它，但它会随文件一起传送。',
    remove: '从此文档中删除这些文本',
    removed: (n) => (n === 0 ? '此文档不包含图表文本。' : `已删除 ${n} 个文本，图表仍保留。`),
    removeFailed: 'Word 不允许从此文档中删除这些文本。',
  },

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

/** The longest excerpt of a text shown in a note of the check. */
const MAX_EXCERPT = 160;

/**
 * What the check of a document says (word-check.mjs): the verdict, and one note for each thing Markdown does not keep.
 * Pictures count for nothing: Markdown can show them, only this pane does not write their files, which a note says.
 * @param {PaneText} t
 * @param {import('../../web/src/word-check.mjs').WordCheck} check
 * @returns {{ kept: boolean, message: string, notes: string[] }}
 */
export function checkResult(t, { lost, differs, authorsLost, pictures }) {
  const excerpt = (/** @type {string} */ text) => {
    const letters = [...text];
    return letters.length > MAX_EXCERPT ? `${letters.slice(0, MAX_EXCERPT).join('').trimEnd()}…` : text || t.check.nothing;
  };
  const points = [
    ...wayBackNotes(t, lost),
    ...(differs ? [t.check.differs(excerpt(differs.before), excerpt(differs.after))] : []),
    ...(authorsLost ? [t.check.authors(authorsLost)] : []),
  ];
  return {
    kept: points.length === 0,
    message: points.length ? t.check.lost(points.length) : t.check.kept,
    notes: [...points, ...(pictures ? [t.check.pictures(pictures)] : [])],
  };
}

/**
 * The name offered for the saved file (packages/web/src/file-name.mjs): the document's own name followed by
 * the date and time, so a second save never replaces the first; when the document has not been saved yet
 * (Word gives no address then), named as Word would name it, after the Markdown's title or first line, else
 * `untitled`.
 * @param {string | undefined} url `Office.context.document.url`: a path, or an address for a cloud document.
 * @param {string} markdown What is saved.
 * @param {string} untitled
 * @param {Date} [date] When, for the timestamp.
 */
export function markdownFileName(url, markdown, untitled, date = new Date()) {
  const path = (url ?? '').replace(/[?#].*$/, '');
  let last = path.split(/[\\/]/).pop() ?? '';
  try {
    last = decodeURIComponent(last);
  } catch {
    // Not percent-encoded as an address would be: a plain path, kept as it is.
  }
  return outputFileName({ sourceName: last, markdown, untitled, extension: '.md', date });
}
