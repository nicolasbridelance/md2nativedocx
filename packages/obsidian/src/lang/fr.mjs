/** The plugin in French: same keys as en.mjs. */

/** @type {import('./en.mjs').Messages} */
export const messages = {
  commandExport: (format) => `Exporter la note courante en ${format}`,
  menuExport: (format) => `Exporter en ${format}`,

  preparing: 'md2nativedocx : préparation du moteur de conversion…',
  downloadTitle: 'Télécharger le moteur de conversion ?',
  downloadWhy: (version, mb) =>
    `md2nativedocx convertit avec Pandoc ${version} compilé en WebAssembly (${mb} Mo). Il est téléchargé une seule fois depuis md2nativedocx.com et comparé à son empreinte publiée avant de servir.`,
  downloadPrivacy: 'Rien d’autre ne passe par le réseau : vos notes sont converties sur cet ordinateur et ne sont envoyées nulle part.',
  download: 'Télécharger',
  cancel: 'Annuler',
  downloading: 'md2nativedocx : téléchargement du moteur…',
  downloadingPercent: (percent) => `md2nativedocx : téléchargement du moteur… ${percent} %`,
  starting: 'md2nativedocx : démarrage du moteur…',

  engineUnsupported: 'cette version d’Obsidian ne peut pas faire tourner le moteur (pas de gestion des exceptions WebAssembly) ; mettez Obsidian à jour',
  engineNetwork: (detail) => `le moteur n’a pas pu être téléchargé (${detail})`,
  engineIntegrity: 'le moteur téléchargé n’est pas celui publié ; rien n’a été exécuté',
  engineStopped: 'le moteur de conversion s’est arrêté',

  converting: (note) => `md2nativedocx : conversion de ${note}…`,
  diagramProgress: (done, total) => `md2nativedocx : diagrammes dessinés : ${done} sur ${total}…`,
  written: (path) => `md2nativedocx : ${path} écrit.`,
  failed: (reason) => `md2nativedocx : l’export a échoué : ${reason}`,
  warningsTitle: 'Exporté, avec des remarques',
  warningsIntro: (path) => `${path} a été écrit. Quelques points méritent un coup d’œil :`,

  noteWarnings: {
    embedSameNote: (embed) => `intégration d’une partie de la même note laissée sous forme de nom : ${embed}`,
    notFound: (embed) => `introuvable dans le coffre, laissé sous forme de nom : ${embed}`,
    fileType: (extension, path) => `un fichier .${extension} ne peut pas entrer dans le document, son nom est écrit à la place : ${path}`,
    inlineNote: (embed) => `une note intégrée au milieu d’une ligne est écrite sous forme de nom ; mettez-la sur une ligne à part : ${embed}`,
    selfEmbed: (path) => `une note qui s’intègre elle-même n’est écrite qu’une fois : ${path}`,
    tooDeep: (depth, path) => `les intégrations imbriquées sur plus de ${depth} niveaux sont écrites sous forme de nom : ${path}`,
    anchorNotFound: (path, anchor) => `introuvable dans ${path}, laissé sous forme de nom : ${anchor}`,
    imageNotFound: (path) => `image introuvable dans le coffre, laissée de côté : ${path}`,
    notImage: (path) => `pas une image que Word sait afficher, laissée de côté : ${path}`,
    commentNotClosed: (path) => `un commentaire %% n’est pas fermé : la suite de ${path} est laissée de côté`,
  },

  outputFolder: 'Dossier de sortie',
  outputFolderDesc: 'Dossier du coffre où écrire les documents exportés. Vide : à côté de la note.',
  outputFolderPlaceholder: 'Exports',
  toc: 'Table des matières',
  tocDesc: 'Ajouter une table des matières après le titre.',
  smartArt: 'SmartArt',
  smartArtDesc: 'Dans Word, dessiner les listes, cycles et arbres en graphiques SmartArt quand un diagramme s’y prête.',
  diagramSource: 'Garder le texte des diagrammes',
  diagramSourceDesc: 'Dans Word, garder le texte Mermaid ou PlantUML de chaque diagramme dans le document, invisible, pour que l’add-in Word le rouvre tel que vous l’avez écrit. À désactiver quand ce texte en dit plus que le dessin (un commentaire %%).',
};
