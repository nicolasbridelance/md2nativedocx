/**
 * The pane's words, in French and English (UX_SPEC §2.6, §2.11: the other four languages come in lot 3).
 * Same verb from the button to the confirmation (Coller du Markdown, Collage…, Collé), "diagramme" never
 * "schéma", and the SmartArt look names of the VS Code extension.
 */

/**
 * @typedef {{ shapes: number, smartart: number, chart: number, code: number }} DiagramKinds
 * @typedef {'paste' | 'open' | 'insert'} Action
 */

const fr = {
  lang: 'fr',
  colon: ' : ', // French typography: a no-break space before the colon
  // Actions: button, in progress, done.
  verbs: {
    paste: { button: 'Coller du Markdown', busy: 'Collage…', done: 'Collé' },
    open: { button: 'Ouvrir un fichier .md', busy: 'Ouverture…', done: 'Ouvert dans un nouveau document' },
    insert: { button: 'Insérer un fichier .md', busy: 'Insertion…', done: 'Inséré' },
  },
  progress: (busy, done, total) => `${busy} diagrammes ${done} sur ${total}`,
  diagrams: (n) => (n === 1 ? '1 diagramme' : `${n} diagrammes`),
  kinds: { shapes: (n) => `${n} en formes`, smartart: (n) => `${n} SmartArt`, chart: (n) => (n === 1 ? '1 graphique Word' : `${n} graphiques Word`), code: (n) => `${n} laissé${n > 1 ? 's' : ''} en code` },
  notes: (n) => (n === 1 ? '1 note' : `${n} notes`),

  // Paste view.
  manualToggle: 'Coller dans une zone de texte',
  manualLabel: 'Collez le Markdown ici (Ctrl+V).',
  clipboardAsk: 'Word va vous demander l’accès au presse-papiers : il sert seulement à lire ce que vous collez.',
  ready: 'Copiez du Markdown, puis cliquez sur Coller du Markdown.',
  clickToPaste: 'Cliquez sur Coller du Markdown ci-dessous : Word ne laisse pas le volet lire le presse-papiers à son ouverture.',

  // First run.
  welcomeTitle: 'Bienvenue',
  welcomeSteps: [
    'Copiez du Markdown : une réponse d’IA, une page de wiki, un fichier .md.',
    'Cliquez sur Coller du Markdown, dans l’onglet Accueil.',
    'Modifiez les diagrammes comme n’importe quelle forme Word.',
  ],
  welcomeDone: 'Compris',

  // File view.
  fileOpen: 'Ouvrir',
  fileInsert: 'Insérer',
  fileOpenHint: 'Dans un nouveau document Word.',
  fileInsertHint: 'À l’emplacement du curseur.',
  fileChoose: 'Choisir un fichier .md',
  fileDrop: 'ou le déposer ici',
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
  failed: (verb, cause) => `${verb === 'paste' ? 'Le collage' : verb === 'open' ? 'L’ouverture' : 'L’insertion'} a échoué : ${cause}`,
  retry: 'Réessayer',
  copyDetails: 'Copier les détails techniques',
  detailsCopied: 'Détails copiés.',
  letterAssumed: 'Taille des diagrammes : page Letter supposée (cette version de Word ne donne pas la mise en page).',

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

/** @type {typeof fr} */
const en = {
  lang: 'en',
  colon: ': ',
  verbs: {
    paste: { button: 'Paste Markdown', busy: 'Pasting…', done: 'Pasted' },
    open: { button: 'Open a .md file', busy: 'Opening…', done: 'Opened in a new document' },
    insert: { button: 'Insert a .md file', busy: 'Inserting…', done: 'Inserted' },
  },
  progress: (busy, done, total) => `${busy} diagram ${done} of ${total}`,
  diagrams: (n) => (n === 1 ? '1 diagram' : `${n} diagrams`),
  kinds: { shapes: (n) => `${n} as shapes`, smartart: (n) => `${n} SmartArt`, chart: (n) => (n === 1 ? '1 Word chart' : `${n} Word charts`), code: (n) => `${n} left as code` },
  notes: (n) => (n === 1 ? '1 note' : `${n} notes`),

  manualToggle: 'Paste into a text box',
  manualLabel: 'Paste the Markdown here (Ctrl+V).',
  clipboardAsk: 'Word will ask for access to the clipboard: it is only used to read what you paste.',
  ready: 'Copy some Markdown, then click Paste Markdown.',
  clickToPaste: 'Click Paste Markdown below: Word does not let the pane read the clipboard as it opens.',

  welcomeTitle: 'Welcome',
  welcomeSteps: [
    'Copy some Markdown: an AI answer, a wiki page, a .md file.',
    'Click Paste Markdown, on the Home tab.',
    'Edit the diagrams like any other Word shape.',
  ],
  welcomeDone: 'Got it',

  fileOpen: 'Open',
  fileInsert: 'Insert',
  fileOpenHint: 'In a new Word document.',
  fileInsertHint: 'At the cursor.',
  fileChoose: 'Choose a .md file',
  fileDrop: 'or drop it here',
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
  failed: (verb, cause) => `${verb === 'paste' ? 'Pasting' : verb === 'open' ? 'Opening' : 'Inserting'} failed: ${cause}`,
  retry: 'Try again',
  copyDetails: 'Copy technical details',
  detailsCopied: 'Details copied.',
  letterAssumed: 'Diagram size: Letter page assumed (this version of Word does not give the page layout).',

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

/**
 * The pane's words for Word's display language: French for any `fr-*`, English otherwise.
 * @param {string | undefined} displayLanguage e.g. `fr-FR`
 */
export const textFor = (displayLanguage) => ((displayLanguage ?? '').toLowerCase().startsWith('fr') ? fr : en);

/**
 * The status line after an action: "Collé." alone without diagrams, otherwise the count and, when the
 * diagrams did not all become the same thing, or became something other than shapes, the breakdown.
 * @param {typeof fr} t
 * @param {Action} action
 * @param {DiagramKinds | undefined} kinds
 * @param {number} diagrams
 */
export function summary(t, action, kinds, diagrams) {
  const done = t.verbs[action].done;
  if (!diagrams) return `${done}.`;
  const parts = kinds
    ? /** @type {(keyof DiagramKinds)[]} */ (['smartart', 'chart', 'shapes', 'code']).filter((k) => kinds[k] > 0).map((k) => t.kinds[k](kinds[k]))
    : [];
  const onlyShapes = kinds ? kinds.shapes === diagrams : true;
  return `${done}${t.colon}${t.diagrams(diagrams)}${parts.length && !onlyShapes ? ` (${parts.join(', ')})` : ''}.`;
}
