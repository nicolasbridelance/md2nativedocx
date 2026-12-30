/** The site in French: same keys as en.mjs. */

import { MERMAID_CONFORMANCE as C, MERMAID_CLEAN_PERCENT as P } from '../mermaid-conformance.mjs';

/** @type {import('./en.mjs').Messages} */
export const messages = {
  lang: 'fr',
  eyebrow: 'Gratuit et open source (CC0) · converti sur votre ordinateur',
  proofShapes: 'Chaque boîte est une forme Word que l’on retape et déplace',
  proofSmartArt: 'SmartArt et graphiques Word aux données modifiables',
  // The drawing beside the heading: a flowchart's three boxes, and their Mermaid source.
  heroDraft: 'Rédiger',
  heroReview: 'Relire',
  heroPublish: 'Publier',
  // The link-preview image's description.
  ogImageAlt: 'Du code Mermaid devenu une page Word dont les boîtes d’organigramme sont des formes modifiables',
  navGithub: 'GitHub',
  skipToContent: 'Aller au contenu',
  privacy: 'Votre texte reste sur votre ordinateur. Vérifiez-le : une fois la page chargée, coupez le réseau. La conversion marche toujours.',
  languageMenu: 'Langue',
  editorLabel: 'Votre Markdown',
  openFile: 'Ouvrir un fichier .md, .docx ou .drawio',
  loadExample: 'Charger un exemple',
  clear: 'Effacer',
  dropHint: 'Déposez ici un fichier Markdown, avec ses images ou son dossier, un fichier Word ou un fichier draw.io',
  // The pictures the Markdown names (pictures.mjs). `names` is a list of file names.
  picturesMissing: (n, names) => (n === 1 ? `Image manquante : ${names}. Déposez-la sur l’éditeur, ou ajoutez-la ici. Elle reste dans votre navigateur.` : `${n} images manquantes : ${names}. Déposez-les sur l’éditeur, ou leur dossier, ou ajoutez-les ici. Elles restent dans votre navigateur.`),
  picturesHere: (n) => (n === 1 ? '1 image ajoutée. Elle reste dans votre navigateur.' : `${n} images ajoutées. Elles restent dans votre navigateur.`),
  picturesRefused: (names) => `Non ajoutées : ${names}. Les images doivent être en PNG, JPEG, GIF, WebP ou BMP, de 20 Mo au plus chacune et 100 Mo en tout.`,
  picturesAdd: 'Ajouter des images',
  placeholder: '# Titre\n\nÉcrivez ou collez du Markdown ici, avec des diagrammes ```mermaid… ou collez un passage copié dans Word, Excel ou PowerPoint.',
  exampleText: 'Exemple : remplacez-le par votre texte.',
  loadedFrom: (name) => `Depuis ${name}`,
  charCount: (n) => `${n.toLocaleString('fr')} caractères`,
  docxChoose: 'Ouvrez un document Word (.docx) ou déposez-le ici : vous obtenez son contenu en Markdown, à copier ou à télécharger.',
  docxChooseButton: 'Choisir un document Word',
  docxBack: 'J’ai du Markdown à convertir',
  docxReading: (name) => `Lecture de ${name} en Markdown…`,
  docxDone: (name) => `${name} est maintenant du Markdown, dans l’éditeur ci-dessus. Rien n’a quitté votre navigateur.`,
  docxSave: 'Télécharger le Markdown (.md)',
  docxZip: (n) => (n === 1 ? 'Télécharger le Markdown et son image (.zip)' : `Télécharger le Markdown et ses ${n} images (.zip)`),
  docxTooLarge: (limit) => `Ce document fait plus de ${limit} Mo une fois décompressé : le lire peut ralentir la page un moment.`,
  docxOpenAnyway: 'L’ouvrir quand même',
  docxTooLargeNever: (limit) => `Ce document fait plus de ${limit} Mo une fois décompressé, ce que cette page ne lit jamais.`,
  docxUnreadable: 'Ce fichier ne peut pas être lu comme un document Word :',
  docxFailed: 'Le document Word n’a pas pu être lu :',
  // A draw.io file opened or dropped (ADR 0017): it becomes a Word or LibreOffice document, the editor is not touched.
  drawioReady: (name) => `${name} est un fichier draw.io : chaque page devient des formes modifiables, avec leurs flèches attachées. Le texte de l’éditeur ne change pas.`,
  drawioFailed: 'Le fichier draw.io n’a pas pu être converti :',
  // The draw.io → Word page: a file to choose, in place of the editor.
  drawioChoose: 'Choisissez un fichier .drawio ou déposez-le ici : chacune de ses pages devient des formes modifiables, dans Word ou LibreOffice.',
  drawioChooseButton: 'Choisir un fichier draw.io',
  drawioTry: 'Essayer avec un exemple',
  drawioChosen: (name) => `${name} est prêt : chaque page devient des formes modifiables, avec leurs flèches attachées.`,
  drawioOnly: (name) => `${name} n’est pas un fichier .drawio. Dans draw.io, enregistrez votre schéma au format .drawio, puis choisissez ce fichier.`,
  pasteReading: 'Contenu collé en texte brut. Sa mise en forme arrive en Markdown…',
  pasteDone: 'Le contenu collé est maintenant du Markdown. Annuler (Ctrl+Z) remet le texte brut.',
  pasteChanged: 'Le contenu collé reste en texte brut : il a été modifié avant la fin de la conversion. Collez-le de nouveau pour l’avoir en Markdown.',
  pasteFailed: 'Le contenu collé reste en texte brut :',
  pastePicture: 'Le presse-papiers ne contient qu’une image. Dans PowerPoint ou Excel, sélectionnez le texte ou les cellules, puis copiez.',
  pasteOpenFile: 'Word ne met dans le presse-papiers qu’une image de ces objets. Pour reprendre les images, les SmartArt et les graphiques, ouvrez ici le fichier .docx.',
  viewLabel: 'Affichage',
  viewMarkdown: 'Markdown',
  viewSplit: 'Côte à côte',
  viewPreview: 'Aperçu Word',
  previewTitle: 'Aperçu du document Word',
  previewWaiting: 'L’aperçu s’affiche dès que le moteur est prêt.',
  previewEngineDownload: (percent) => `Le moteur arrive : ${percent} %`,
  previewEngineCache: (percent) => `Chargement du moteur depuis votre navigateur : ${percent} %`,
  previewSpeed: (speed) => `Votre connexion : ${speed} Mo/s`,
  previewTimeLeft: (left) => `encore ${left} environ`,
  previewEmpty: 'Écrivez du Markdown : le document Word apparaît ici, au fil de la frappe.',
  previewFailed: (message) => `Pas d’aperçu : ${message}`,
  previewNote: 'Un aperçu du contenu : Word fait la mise en page, et redessine lui-même certains SmartArt (cycles, frises chronologiques).',

  engineTitle: 'Moteur de conversion',
  engineWhy: 'Pourquoi attendre ?',
  engineWhyText: (mb, version) =>
    `Le document est converti par Pandoc ${version}, le convertisseur de documents de référence, qui tourne ici dans votre navigateur et non sur un serveur : c’est ce qui garde votre texte chez vous. Son moteur est un fichier de ${mb} Mo (environ quatre fois moins à télécharger). Votre navigateur le garde : la prochaine fois, la page est prête presque tout de suite.`,
  engineIdle: 'Pas encore chargé.',
  engineSaveData: 'Votre navigateur demande d’économiser les données : le moteur (environ 17 Mo) n’a pas été téléchargé automatiquement.',
  engineLoadNow: 'Télécharger le moteur',
  engineDownload: (percent, wire) =>
    `Téléchargement du moteur : ${percent} %${wire ? ` (${wire.done} sur ${wire.total} Mo)` : ''}. Une seule fois.`,
  engineCache: 'Chargement du moteur depuis votre navigateur…',
  engineVerify: 'Vérification que le moteur est bien celui publié…',
  engineCompile: 'Préparation du moteur (quelques secondes, une fois par visite)…',
  engineReady: (seconds) => `Prêt (${seconds} s). Une conversion prend maintenant quelques secondes au plus.`,
  engineUnsupported: 'Ce navigateur est trop ancien pour le convertisseur. Utilisez une version récente de Chrome, Edge, Firefox ou Safari.',
  engineNetwork: 'Le moteur n’a pas pu être téléchargé. Vérifiez votre connexion, puis réessayez.',
  engineIntegrity: 'Le fichier du moteur ne correspond pas à son empreinte publiée : il n’a pas été exécuté. Réessayez ; si cela se reproduit, merci de le signaler.',
  engineInternal: 'Le moteur n’a pas pu démarrer.',
  retry: 'Réessayer',

  optionsTitle: 'Options',
  optSmartArt: 'SmartArt',
  optSmartArtHint: 'Processus, cycles, arbres, cartes mentales et frises deviennent des SmartArt que Word sait restyler.',
  optCharts: 'Graphiques Word',
  optChartsHint: 'Camemberts, barres, courbes et radars deviennent des graphiques Word aux données modifiables.',
  optSource: 'Texte des diagrammes gardé dans le fichier',
  optSourceHint: 'Le texte Mermaid ou PlantUML de chaque diagramme voyage, invisible, dans le .docx : le complément Word et le retour vers Markdown le relisent tel qu\'il a été écrit. Il peut en dire plus que le dessin (un commentaire %%).',
  optToc: 'Table des matières',
  optTocHint: 'Word la remplit à l’ouverture du document.',
  optLang: 'Langue du document',
  optLangHint: (tag) => `Word y vérifie l’orthographe et la grammaire. Vide : celle du navigateur, ${tag}. Un lang: dans le Markdown l’emporte.`,
  optLangInvalid: (tag) => `Ce n’est pas une langue comme fr-FR ou en-GB : celle du navigateur, ${tag}, est utilisée.`,

  downloadAs: { docx: 'Télécharger en Word (.docx)', pptx: 'Télécharger en PowerPoint (.pptx)', odt: 'Télécharger en LibreOffice (.odt)', drawio: 'Télécharger en draw.io (.drawio)', pdf: 'Enregistrer en PDF' },
  downloadAgain: 'Télécharger à nouveau',
  formatLegend: 'Choisissez quoi produire',
  formatSuggested: 'PowerPoint est proposé, car ce texte ne contient que des diagrammes. Choisissez Word pour un document.',
  formatNote: {
    docx: '',
    pptx: 'Tout le document : chaque titre ## commence une diapositive, un texte long continue sur la suivante, les diagrammes deviennent des formes. Un texte fait seulement de diagrammes donne une diapositive par diagramme.',
    odt: 'Pour LibreOffice Writer. Les organigrammes sont dessinés en formes ; les autres types de diagrammes ne le sont pas encore.',
    drawio: 'Une page draw.io par diagramme, nommée d’après le titre qui le précède. Organigrammes, classes, états, ER et séquence sont dessinés ; les autres types deviennent une note. Le texte autour des diagrammes n’est pas repris.',
    pdf: 'Le document tel que l’aperçu le montre, par la fenêtre d’impression du navigateur : choisissez « Enregistrer au format PDF ». Les diagrammes restent nets à toute taille.',
  },
  preparingQueued: 'Le document sera préparé dès que le moteur sera prêt…',
  preparing: 'Préparation du document…',
  emptyInput: 'Rien à télécharger pour l’instant : écrivez ou collez d’abord du Markdown.',
  downloadShortcut: 'Raccourci : Ctrl+Entrée (⌘+Entrée sur Mac)',

  videoTitle: 'Voyez-le dans Word',
  videoText: 'En 18 secondes, sans son : un diagramme Mermaid s’ouvre dans Word en vraies formes. Une boîte est sélectionnée, son texte est changé, puis elle est déplacée, et ses deux flèches la suivent. Les gestes sont joués par un script dans le vrai Word.',
  howTitle: 'Comment ça marche',
  how1Title: 'Écrivez ou collez du Markdown',
  how1Text: 'Titres, tableaux, listes, code, formules, et diagrammes dans des blocs ```mermaid ou ```plantuml. Ou ouvrez un fichier : Markdown (.md, Quarto .qmd, R Markdown .Rmd), ou un diagramme Mermaid (.mmd) ou PlantUML (.puml).',
  how2Title: 'Converti dans votre navigateur',
  how2Text: 'Pandoc, le convertisseur de documents de référence, tourne dans cette page. Les diagrammes deviennent des objets Word natifs, pas des images.',
  how3Title: 'Modifiez tout dans Word',
  how3Text: 'Cliquez une boîte pour la retaper, déplacez-la et ses flèches suivent, restylez un SmartArt, changez les chiffres d’un graphique avec Modifier les données.',

  faqTitle: 'Questions',
  faqNativeQ: 'Les diagrammes Mermaid peuvent-ils devenir des formes modifiables dans Word, plutôt que des images ?',
  faqNativeA: 'Oui, c’est la raison d’être de ce convertisseur. La plupart des convertisseurs Markdown vers Word, et Pandoc avec un filtre Mermaid, insèrent chaque diagramme comme une image PNG ou SVG. Ici, chaque boîte est une forme Word que l’on retape, déplace ou recolore, et ses flèches sont des connecteurs qui restent attachés quand la boîte bouge. Processus, cycles, organigrammes hiérarchiques et cartes mentales deviennent des SmartArt ; les graphiques en secteurs, barres, courbes et radar deviennent des graphiques Word avec Modifier les données.',
  faqEditQ: 'Comment obtenir un diagramme Mermaid modifiable dans Word ?',
  faqEditA: 'Collez le code Mermaid ci-dessus, puis téléchargez le .docx, ou cliquez sur Copier pour Word et collez dans votre document. Chaque boîte d’un organigramme est une forme Word : cliquez dessus pour changer son texte, déplacez-la, recolorez-la, ses flèches restent attachées. Processus, cycles, organigrammes hiérarchiques et cartes mentales deviennent des SmartArt ; les graphiques en secteurs, barres, courbes et radar deviennent des graphiques Word avec Modifier les données. Rien à installer, pas de compte.',
  faqWaysQ: 'Image, outil de dessin ou formes Word : que choisir ?',
  faqWaysA: 'Une image (PNG ou SVG) convient à un diagramme que personne ne modifiera : pour corriger un mot, il faut en général revenir au code et exporter à nouveau. Le refaire dans un outil de dessin donne toute liberté sur la mise en page, avec un outil et un fichier de plus à tenir à jour. Les formes Word conviennent à un document que d’autres vont relire ou compléter : ils modifient le diagramme dans Word même. Le .docx téléchargé garde aussi la source Mermaid, pour le retour en Markdown.',
  faqTypesQ: 'Quels types de diagrammes sont pris en charge ?',
  faqTypesA: 'Les 32 types de diagrammes Mermaid, dont organigramme (flowchart), séquence, classes, états, entité-association, Gantt, secteurs, carte mentale, frise chronologique, C4, git graph, kanban et graphique XY. Et les diagrammes PlantUML de séquence, cartes mentales, WBS, Gantt, EBNF, JSON, de classes, d’objets, entité-association, d’états, d’activité, de cas d’utilisation, de composants et de déploiement.',
  faqOneQ: 'Je n’ai qu’un diagramme Mermaid. Puis-je convertir juste celui-là ?',
  faqOneA: 'Oui. Collez le code Mermaid seul, avec ou sans sa clôture ```mermaid, ou ouvrez un fichier .mmd (.puml pour PlantUML). Vous obtenez un document Word qui contient ce diagramme ; Copier pour Word le place plutôt dans le presse-papiers, à coller dans un document existant.',
  faqPrivateQ: 'Mon document est-il envoyé à un serveur ?',
  faqPrivateA: 'Non. La page télécharge une fois Pandoc et le moteur de diagrammes, puis convertit sur votre ordinateur. Votre texte ne quitte pas le navigateur, ce que ses outils de développement permettent de vérifier : la page n’a le droit de contacter aucun autre site.',
  faqOpenQ: 'Est-ce open source, et puis-je l’utiliser au travail ?',
  faqOpenA: 'Oui, deux fois. Tout le code est sur GitHub, dans le domaine public (CC0) : utilisez-le, modifiez-le et partagez-le, y compris pour un usage commercial, sans demander ni payer. Pas de compte, pas de filigrane sur vos pages, pas de compteur de visites. Le fichier porte la signature du projet, la même pour tous, qui ne dit rien de vous. La conversion se fait sur votre ordinateur, sur ce site comme dans l’extension VS Code et en ligne de commande.',
  faqFormatsQ: 'Puis-je obtenir du PowerPoint ou du LibreOffice plutôt que du Word ?',
  faqFormatsA: 'Oui. PowerPoint (.pptx) transforme tout le document en diapositives, une par titre ##, ses diagrammes faits de formes modifiables. LibreOffice (.odt) dessine les organigrammes en formes LibreOffice natives ; les autres types de diagrammes n’y sont pas encore dessinés. draw.io (.drawio) donne une page par diagramme, dans les formes de draw.io.',
  faqDocumentQ: 'Le reste du document est-il bien converti ?',
  faqDocumentA: 'Oui, par Pandoc : titres en styles de titre Word, tableaux, listes, notes de bas de page, code, et formules LaTeX en équations Word. L’extension VS Code et la ligne de commande appliquent aussi le modèle Word de votre entreprise et sa mise en page.',

  faqPasteQ: 'Comment mettre le diagramme dans un document que j’ai déjà ?',
  faqPasteA: 'Cliquez sur Copier pour Word et collez avec Ctrl+V : boîtes et flèches arrivent en formes Word dans une zone de dessin, toujours modifiables. SmartArt et graphiques arrivent aussi en formes ; pour les garder en SmartArt et en graphiques, ouvrez le fichier téléchargé et copiez-y le diagramme.',
  faqPlantUmlQ: 'Faut-il Java ou un serveur PlantUML ?',
  faqPlantUmlA: 'Non. md2nativedocx lit le texte PlantUML avec son propre code et dessine lui-même le diagramme : PlantUML n’est jamais exécuté et rien n’est envoyé. Un !include n’est pas suivi ; la page vous le signale.',
  faqPlantUmlTypesQ: 'Quels diagrammes PlantUML sont pris en charge ?',
  faqPlantUmlTypesA: 'Les diagrammes de séquence, cartes mentales, WBS, Gantt, EBNF, JSON, de classes, d’objets, entité-association, d’états, d’activité, de cas d’utilisation, de composants et de déploiement, dessinés en formes Word que l’on retape et déplace. Les autres types PlantUML ne sont pas encore dessinés. Des diagrammes Mermaid peuvent figurer dans le même document.',
  faqSlidesQ: 'Que contient chaque diapositive ?',
  faqSlidesA: 'La partie de votre document placée sous un titre ## : son texte, ses listes et ses tableaux, avec ses diagrammes en formes PowerPoint. Ce qui ne tient pas continue sur la diapositive suivante, sans être coupé. Un texte fait seulement de diagrammes donne un diagramme par diapositive, titrée par l’intertitre qui le précède.',
  faqOdtQ: 'Quels diagrammes sont dessinés dans LibreOffice ?',
  faqOdtA: 'Les organigrammes (flowcharts), en formes LibreOffice natives dont les connecteurs restent attachés quand une boîte bouge. Les autres types de diagrammes Mermaid ne sont pas encore dessinés en .odt : chacun est remplacé par une note. Le reste du document (titres, tableaux, listes, formules) se convertit normalement.',
  faqPdfQ: 'Comment obtenir un PDF, et les diagrammes sont-ils nets ?',
  faqPdfA: 'Cliquez sur Enregistrer en PDF : la fenêtre d’impression de votre navigateur s’ouvre sur le seul document, et vous choisissez « Enregistrer au format PDF » comme destination. Le texte reste sélectionnable et les diagrammes sont dessinés en vectoriel, donc nets à tout zoom. Rien n’est envoyé : c’est votre navigateur qui fabrique le PDF.',
  faqDrawioQ: 'Un schéma draw.io peut-il devenir des formes modifiables dans Word, plutôt qu’une image ?',
  faqDrawioA: 'Oui, c’est ce que fait cette page. Exporté en image, un schéma ne se corrige plus dans Word. Ici, chaque boîte devient une forme Word que l’on retape, déplace ou recolore, et ses flèches sont des connecteurs qui restent attachés quand la boîte bouge. Il ne faut draw.io ni pour convertir le fichier, ni pour modifier le résultat.',
  faqDrawioKeptQ: 'Qu’est-ce qui est conservé de mon fichier draw.io ?',
  faqDrawioKeptA: 'Les formes, leur position, leurs couleurs, leurs traits et leur rotation, les couloirs et les tableaux, les connecteurs avec leurs coudes et leurs pointes, et le texte avec son gras, son italique, son souligné et sa couleur. La taille et la police des caractères ne sont pas reprises. Les icônes spécialisées (fournisseurs de cloud, BPMN, portes logiques) deviennent de simples formes avec leur texte ; les images et les liens sont laissés de côté. La page liste ce qu’elle a changé après chaque conversion.',
  faqDrawioPagesQ: 'Mon fichier a plusieurs pages. Que deviennent-elles ?',
  faqDrawioPagesA: 'Elles vont toutes dans le même document, l’une après l’autre, chacune sous un titre à son nom. Une page plus large que le papier est réduite pour y tenir, et une remarque vous prévient si son texte devient trop petit pour être lu.',
  faqDrawioIntoQ: 'Comment mettre le schéma dans un document que j’ai déjà ?',
  faqDrawioIntoA: 'Téléchargez le fichier Word et ouvrez-le, cliquez le bord du dessin pour le sélectionner, copiez-le, puis collez-le dans votre document. Il reste fait de formes modifiables.',
  catalogTitle: 'Autres conversions',

  elsewhereTitle: 'Aussi là où vous travaillez déjà',
  getItOn: 'Disponible sur',
  comingSoonTo: 'Bientôt dans',
  featuresTitle: 'Ce qu’il fait',
  toolOthersTitle: 'Les autres façons d’utiliser md2nativedocx',
  converterTile: 'Dans votre navigateur',
  converterTileText: 'Convertissez ici même : rien à installer, rien n’est envoyé nulle part.',
  followGithub: 'Suivre son avancement sur GitHub',

  stepsTitle: 'Conversion',
  stepWait: 'En attente du moteur',
  stepWaitDownload: (percent) => `En attente du moteur (téléchargé à ${percent} %)`,
  stepWaitPrepare: 'En attente du moteur (en préparation)',
  stepRead: 'Lecture du Markdown',
  stepDiagrams: (done, total) => (total === undefined ? 'Dessin des diagrammes' : total === 0 ? 'Aucun diagramme dans ce document' : `Dessin des diagrammes (${done} sur ${total})`),
  stepWrite: { docx: 'Écriture du document Word', pptx: 'Assemblage des diapositives', odt: 'Écriture du document LibreOffice', drawio: 'Dessin des pages draw.io' },
  stepFinish: { docx: 'Ajout des SmartArt et graphiques, vérifications', pptx: 'Vérifications', odt: 'Vérifications', drawio: 'Vérifications' },
  done: (seconds, diagrams) => `Terminé en ${seconds} s${diagrams ? `, ${diagrams} diagramme${diagrams > 1 ? 's' : ''}` : ''}.`,
  downloaded: (name) => `Téléchargé : ${name}`,
  /** The file's name when the text gives none (file-name.mjs). */
  untitled: 'Document',
  openIn: {
    docx: 'Ouvrez-le dans Word : cliquez une boîte pour la retaper, déplacez-la, ses flèches suivent.',
    pptx: 'Ouvrez-la dans PowerPoint : chaque boîte est une forme que l’on retape, déplace et restyle.',
    odt: 'Ouvrez-le dans LibreOffice Writer : cliquez une boîte pour la retaper, déplacez-la, ses flèches suivent.',
    drawio: 'Ouvrez-le dans draw.io (l’application ou app.diagrams.net) : déplacez une forme, ses flèches suivent.',
  },
  copyForWord: 'Copier pour Word',
  printDocument: 'Imprimer',
  printFailed: 'L’aperçu n’a pas pu être dessiné : rien à imprimer pour l’instant. Réessayez quand le moteur sera prêt.',
  copyHint: 'Puis collez-le dans un document existant (Ctrl+V). Texte, tableaux et formes des diagrammes restent modifiables ; SmartArt et graphiques arrivent en formes.',
  copied: 'Copié. Collez-le dans votre document Word avec Ctrl+V (⌘+V sur Mac).',
  copyRefused: (reason) => `Le navigateur n’a pas permis la copie (${reason}). Utilisez plutôt le téléchargement.`,
  copyFreeFormLinks: 'Les liens à plusieurs coudes sont collés en lignes libres : ils ne suivent pas leurs boîtes. Dans le document téléchargé, ils les suivent.',
  intoExisting: 'Pour garder aussi SmartArt et graphiques : téléchargez le document, ouvrez-le, faites Ctrl+A puis Ctrl+C, et collez dans votre document.',
  warningsTitle: (n) => `${n} remarque${n > 1 ? 's' : ''} sur cette conversion`,
  failed: 'La conversion a échoué :',
  feedbackQuestion: 'Le résultat est-il bon ?',
  feedbackGood: '👍 Oui',
  feedbackBad: '👎 Non',
  feedbackProblem: 'Signaler un problème',
  feedbackHint: 'Chacun ouvre un ticket GitHub que vous relisez, modifiez et envoyez vous-même (compte GitHub nécessaire). Il donne les types de diagrammes, les remarques ci-dessus et les versions ; votre document n’y est pas.',
  /** In the issue GitHub opens (feedback-report.mjs): the person reads it there, in their language. */
  feedbackComment: 'Qu’attendiez-vous, et qu’avez-vous obtenu ? Un petit extrait de Markdown qui le montre aide le plus, si vous pouvez le partager.',
  feedbackNotesCaution: 'Les remarques ci-dessous peuvent citer votre document (un libellé, un chemin d’image) : retirez ce que vous ne voulez pas rendre public avant d’envoyer.',

  footerPandoc: (version) => `Convertisseur : Pandoc ${version} (GPL-2.0-or-later).`,
  footerNotices: 'Licences des bibliothèques incluses',
  footerLicense: 'Licence',
  footerSource: 'Code source',
  footerProject: 'md2nativedocx sur GitHub (domaine public, CC0)',
  footerCommitments: 'Nos engagements',
  footerEnterprise: 'Entreprise',
  commitmentsOthersTitle: 'Où utiliser md2nativedocx',
  footerPrivacy: 'Confidentialité',
  footerTerms: 'Conditions d’utilisation',
  footerSupport: 'Assistance',
  footerLegal: 'Mentions légales',
  // {studio} is the link to the studio's site.
  footerMadeBy: 'Conçu par {studio}, studio indépendant à Versailles',
  updatedOn: (date) => `Dernière mise à jour : ${date}`,
};

/** Each page's own text (site-pages.mjs, PageText). */
export const pageText = {
  'markdown-to-word': {
    title: 'Markdown vers Word, open source, diagrammes Mermaid modifiables',
    description: 'Convertisseur Markdown vers Word (.docx) gratuit et open source : diagrammes Mermaid et PlantUML en formes Word modifiables. Dans le navigateur, sans envoi.',
    titleLead: 'Le même document,',
    titleAccent: 'en Markdown et en Word',
    tagline: 'Écrivez en Markdown, partagez en Word, revenez au Markdown. Tableaux, équations, révisions et diagrammes Mermaid ou PlantUML restent modifiables, dans les deux sens.',
    catalog: 'Markdown → Word',
    catalogText: 'Un document entier, ses diagrammes en formes Word, SmartArt et graphiques.',
  },
  'mermaid-to-word': {
    title: 'Mermaid vers Word, open source, en formes natives modifiables',
    description: 'Convertisseur Mermaid vers Word gratuit et open source : formes, SmartArt ou graphiques modifiables, pas des images. En .docx ou en copie, dans le navigateur.',
    titleLead: 'Mermaid vers Word,',
    titleAccent: 'en formes modifiables',
    tagline: 'Collez votre code Mermaid et obtenez un diagramme modifiable dans Word, pas une image. Dans Word pour ordinateur, renommez une étape et déplacez-la. Les flèches suivent.',
    catalog: 'Mermaid → Word',
    catalogText: 'Un diagramme, téléchargé en .docx ou copié dans votre document.',
  },
  'plantuml-to-word': {
    title: 'PlantUML vers Word, en formes modifiables',
    description: 'Convertisseur PlantUML vers Word gratuit : séquence, classes, activité, états et autres diagrammes en formes modifiables. Sans Java ni serveur.',
    titleLead: 'PlantUML vers Word,',
    titleAccent: 'en formes modifiables',
    tagline: 'Collez des diagrammes PlantUML de séquence, cartes mentales, WBS, Gantt, EBNF, JSON, de classes, d’objets, entité-association, d’états, d’activité, de cas d’utilisation, de composants ou de déploiement, ou ouvrez un fichier .puml, obtenez un document Word où chaque élément est une forme Word modifiable. Ni Java ni serveur PlantUML : tout se passe dans votre navigateur.',
    catalog: 'PlantUML → Word',
    catalogText: 'Séquence, classes, états, activité, cas d’utilisation, composants et déploiement en formes Word.',
  },
  'drawio-to-word': {
    title: 'draw.io vers Word, en formes modifiables',
    description: 'Convertisseur draw.io (diagrams.net) vers Word gratuit : chaque page d’un .drawio devient des formes Word modifiables, flèches attachées. Dans le navigateur.',
    titleLead: 'draw.io vers Word,',
    titleAccent: 'en formes modifiables',
    tagline: 'Ouvrez un fichier .drawio et téléchargez un document Word. Dans Word, retapez une boîte et déplacez-la : ses flèches suivent. Pas d’image, et pas besoin de draw.io.',
    catalog: 'draw.io → Word',
    catalogText: 'Chaque page d’un fichier .drawio en formes Word ou LibreOffice.',
    proofSmartArt: 'Couleurs, coudes et pointes de flèche conservés, toutes les pages dans un document',
    privacy: 'Votre fichier reste sur votre ordinateur. Vérifiez-le : une fois le moteur prêt, coupez le réseau. La conversion marche toujours.',
    how1Title: 'Choisissez votre fichier .drawio',
    how1Text: 'Déposez-le sur cette page ou choisissez-le sur votre ordinateur. Pas de fichier sous la main ? Essayez l’exemple.',
    how2Text: 'La page lit elle-même le fichier draw.io et dessine chaque forme en forme Word native, pas en image. Pandoc, le convertisseur de documents de référence, écrit ensuite le document.',
    how3Text: 'Cliquez une boîte pour la retaper, déplacez-la et ses flèches suivent, changez sa couleur comme celle de toute forme Word.',
  },
  'mermaid-to-powerpoint': {
    title: 'Mermaid vers PowerPoint, une diapositive par diagramme',
    description: 'Transformez vos diagrammes Mermaid en présentation PowerPoint (.pptx) : une diapositive par diagramme, tout reste modifiable. Gratuit, rien n’est envoyé.',
    titleLead: 'Mermaid vers PowerPoint,',
    titleAccent: 'une diapositive par diagramme',
    tagline: 'Collez des diagrammes Mermaid, obtenez une présentation PowerPoint avec une diapositive par diagramme, titrée par l’intertitre qui le précède. Chaque boîte est une forme que l’on retape, déplace et restyle.',
    catalog: 'Mermaid → PowerPoint',
    catalogText: 'Une diapositive modifiable par diagramme.',
    how1Title: 'Écrivez ou collez des diagrammes',
    how1Text: 'Des diagrammes Mermaid dans des blocs ```mermaid, chacun sous un intertitre qui devient le titre de sa diapositive. Ou ouvrez un fichier .md ou .mmd.',
    proofShapes: 'Chaque boîte est une forme PowerPoint que l’on retape et déplace',
    proofSmartArt: 'Une diapositive par diagramme, titrée par l’intertitre qui le précède',
    how2Text: 'Pandoc, le convertisseur de documents de référence, tourne dans cette page. Les diagrammes deviennent des formes PowerPoint natives, pas des images.',
    how3Title: 'Modifiez tout dans PowerPoint',
    how3Text: 'Cliquez une boîte pour la retaper, la déplacer ou la restyler comme toute autre forme PowerPoint.',
  },
  'markdown-to-libreoffice': {
    title: 'Markdown vers LibreOffice (.odt), organigrammes en formes natives',
    description: 'Convertisseur Markdown vers LibreOffice Writer (.odt) gratuit : organigrammes Mermaid en formes et connecteurs natifs. Dans le navigateur, rien n’est envoyé.',
    titleLead: 'Markdown vers LibreOffice,',
    titleAccent: 'organigrammes compris',
    tagline: 'Collez du Markdown, obtenez un texte OpenDocument (.odt) pour LibreOffice Writer, où les organigrammes Mermaid sont des formes LibreOffice natives aux connecteurs attachés.',
    catalog: 'Markdown → LibreOffice',
    catalogText: 'Un .odt pour Writer, organigrammes en formes LibreOffice.',
    proofShapes: 'Chaque boîte d’organigramme est une forme LibreOffice que l’on retape et déplace',
    proofSmartArt: 'Titres, tableaux, listes et formules, comme dans tout document Writer',
    how2Text: 'Pandoc, le convertisseur de documents de référence, tourne dans cette page. Les organigrammes deviennent des formes LibreOffice natives, pas des images.',
    how3Title: 'Modifiez tout dans LibreOffice',
    how3Text: 'Cliquez une boîte pour la retaper, déplacez-la et ses connecteurs suivent ; le reste est du texte Writer ordinaire.',
  },
  'markdown-to-pdf': {
    title: 'Markdown vers PDF, diagrammes dessinés en vectoriel net',
    description: 'Convertisseur Markdown vers PDF gratuit : diagrammes Mermaid et PlantUML en vectoriel net, texte sélectionnable. Dans le navigateur, rien n’est envoyé.',
    titleLead: 'Markdown vers PDF,',
    titleAccent: 'diagrammes compris',
    tagline: 'Collez du Markdown, obtenez un PDF par la fenêtre d’impression de votre navigateur : titres, tableaux, listes et formules, et diagrammes Mermaid et PlantUML dessinés en vectoriel, que l’on peut agrandir sans perte.',
    catalog: 'Markdown → PDF',
    catalogText: 'Un PDF aux diagrammes nets et au texte sélectionnable.',
    proofShapes: 'Les diagrammes restent nets à tout zoom, jamais des images floues',
    proofSmartArt: 'Texte sélectionnable, titres, tableaux, listes et formules',
    how2Text: 'Pandoc, le convertisseur de documents de référence, tourne dans cette page et dessine le document que vous voyez dans l’aperçu.',
    how3Title: 'Enregistrez-le en PDF',
    how3Text: 'Cliquez sur Enregistrer en PDF, puis choisissez « Enregistrer au format PDF » comme destination dans la fenêtre d’impression de votre navigateur. Taille de page et marges s’y règlent.',
  },
};

export const toolText = {
  'vscode-extension': {
    title: 'Extension VS Code : Markdown vers Word, diagrammes modifiables',
    description: 'Extension VS Code gratuite : exportez du Markdown vers Word, PDF, PowerPoint ou LibreOffice, diagrammes modifiables dans Word. Aussi sur Open VSX.',
    titleLead: 'Exportez vers Word',
    titleAccent: 'sans quitter VS Code',
    tagline: 'Un clic transforme le Markdown que vous éditez en document Word complet, ses diagrammes en formes, SmartArt et graphiques que vos lecteurs peuvent modifier. Pour VS Code, et via Open VSX pour VSCodium, Cursor et Windsurf.',
    catalog: 'Extension VS Code',
    catalogText: 'Exportez en un clic le Markdown que vous éditez. Aussi sur Open VSX.',
    imageAlt: 'Un fichier Markdown dans VS Code avec trois diagrammes ; au-dessus de chacun, une ligne dit ce qu’il devient dans Word : SmartArt, formes Word ou graphique Word',
    features: [
      { title: 'Un clic, là où vous êtes', text: 'Exporter vers Word en haut de chaque fichier Markdown, dans la barre d’état et dans le menu clic droit de la liste des fichiers, plusieurs fichiers à la fois.' },
      { title: 'Ce que devient chaque diagramme', text: 'Au-dessus de chaque diagramme, une ligne dit s’il sera un SmartArt, un graphique Word ou des formes Word, et pourquoi. Survolez-la pour le détail.' },
      { title: 'L’allure de votre entreprise', text: 'Votre modèle Word, le format de page, les marges, les polices, les numéros de page et une table des matières : le document sort prêt à être transmis.' },
      { title: 'PowerPoint, LibreOffice, un seul diagramme', text: 'Une présentation avec une diapositive par diagramme, un .odt pour LibreOffice, ou un seul diagramme ; Copier pour Word le met dans le presse-papiers.' },
    ],
    stepsTitle: 'L’installer',
    steps: [
      'Dans VS Code, installez md2nativedocx depuis le VS Code Marketplace ; dans VSCodium, Cursor ou Windsurf, depuis Open VSX. Si votre ordinateur n’accède à aucun des deux, téléchargez le .vsix sur GitHub et choisissez Installer à partir de VSIX dans la vue Extensions.',
      'Ouvrez un fichier Markdown et cliquez sur Exporter vers Word, en haut du fichier.',
      'À la première exportation, si Pandoc n’est pas installé, l’extension télécharge une fois sa version officielle et vérifie son empreinte.',
    ],
  },
  'obsidian-plugin': {
    title: 'Plugin Obsidian : vos notes en Word, diagrammes modifiables',
    description: 'Plugin Obsidian gratuit et open source : exportez une note vers Word (.docx) ou LibreOffice, avec encadrés, images et diagrammes modifiables.',
    titleLead: 'Vos notes dans Word,',
    titleAccent: 'diagrammes compris',
    tagline: 'Une commande transforme une note Obsidian en document Word prêt à transmettre : les notes et images intégrées à leur place, les encadrés en couleur, les diagrammes en formes que vos lecteurs peuvent modifier.',
    catalog: 'Plugin Obsidian',
    catalogText: 'Exportez une note vers Word ou LibreOffice.',
    badge: 'Obsidian',
    features: [
      { title: 'Le Markdown d’Obsidian', text: 'Les notes, sections et images intégrées sont mises à leur place, les encadrés deviennent des cadres colorés, le surlignage reste, et les %% commentaires %% sont laissés de côté.' },
      { title: 'Des diagrammes modifiables', text: 'Les blocs Mermaid et PlantUML deviennent des formes Word, des SmartArt ou des graphiques : cliquez sur une boîte pour la réécrire, déplacez-la et ses flèches suivent.' },
      { title: 'Vos notes restent chez vous', text: 'La conversion se fait sur votre ordinateur. Le plugin utilise le réseau une seule fois, pour télécharger son moteur de conversion, et vous le demande avant.' },
      { title: 'Rien ne se perd en silence', text: 'Quand un élément n’a pas pu entrer dans le document, une liste dit lequel et pourquoi. Un fichier existant n’est jamais remplacé sans vous demander.' },
    ],
    stepsTitle: 'L’installer',
    steps: [
      'Dans Obsidian, sur ordinateur, ouvrez les paramètres, allez aux plugins de la communauté et cherchez md2nativedocx ; installez-le et activez-le.',
      'Faites un clic droit sur une note et choisissez l’export vers Word (.docx), ou passez par la palette de commandes, qui propose aussi le .odt pour LibreOffice.',
      'À la première exportation, acceptez le téléchargement du moteur de conversion (environ 64 Mo, une seule fois). Le document est écrit à côté de la note.',
    ],
  },
  'word-add-in': {
    title: 'Complément Word : Markdown vers Word et retour',
    description: 'Complément Microsoft Word gratuit : collez du Markdown ou ouvrez un .md, diagrammes en formes modifiables, puis recopiez votre document Word en Markdown.',
    titleLead: 'Du Markdown dans Word,',
    titleAccent: 'en un collage',
    tagline: 'Copiez du Markdown d’où vous voulez, la réponse d’un assistant IA ou un README, et collez-le dans votre document Word : titres, tableaux et listes en styles Word, diagrammes en formes, SmartArt et graphiques modifiables.',
    catalog: 'Complément Word',
    catalogText: 'Collez du Markdown directement dans Word.',
    badge: 'Word',
    status: 'Pas encore dans la boutique de compléments de Microsoft : installez-le depuis son manifeste, le fichier juste en dessous.',
    artHome: 'Accueil',
    artPaste: 'Coller du Markdown',
    artFile: 'Fichier .md',
    artSettings: 'Réglages',
    features: [
      { title: 'Coller du Markdown', text: 'Cliquez sur Coller du Markdown dans l’onglet Accueil : le Markdown copié arrive au curseur, converti, ses diagrammes dessinés.' },
      { title: 'Copier en Markdown', text: 'Sélectionnez une partie du document et cliquez sur Copier en Markdown, ou faites un clic droit : vous obtenez du Markdown, et les diagrammes dessinés par le complément redeviennent du Mermaid.' },
      { title: 'Ouvrir, insérer ou enregistrer un fichier .md', text: 'Dans un nouveau document Word, au curseur du document que vous écrivez, ou tout le document enregistré en Markdown.' },
      { title: 'Des diagrammes modifiables', text: 'Des formes aux flèches attachées, des SmartArt et des graphiques Word avec Modifier les données, comme avec le convertisseur de ce site.' },
      { title: 'Le Markdown à côté de la page', text: 'Tout le document en Markdown dans le volet, qui suit le curseur : un clic sur une ligne amène à son paragraphe.' },
      { title: 'Rien ne sort de Word', text: 'Pandoc tourne dans le complément lui-même : votre texte n’est jamais envoyé nulle part.' },
    ],
    stepsTitle: 'L’installer',
    steps: [
      'Téléchargez le manifeste avec le bouton manifest.xml en haut de cette page : le petit fichier qui indique à Word où se trouve le complément.',
      'Word sur le web : Accueil > Compléments > Plus de paramètres, puis Charger mon complément, et choisissez le manifeste. Votre navigateur le garde jusqu’à ce que ses données soient effacées.',
      'Word sur Mac (16.61 ou plus récent) : dans le Finder, faites Cmd+Maj+G et allez à ~/Library/Containers/com.microsoft.Word/Data/Documents/wef (créez le dossier wef s’il manque), copiez-y le manifeste, redémarrez Word, puis choisissez Accueil > Compléments > md2nativedocx.',
      'Word sur Windows (version 2205 ou plus récente) : lancez les lignes PowerShell ci-dessous, qui téléchargent le manifeste et l’enregistrent pour votre seul compte Windows ; redémarrez Word, puis choisissez Accueil > Compléments > md2nativedocx, à refaire à chaque démarrage de Word si le groupe Markdown n’y est pas.',
      'Pour toute une organisation : un administrateur Microsoft 365 le déploie une fois depuis le centre d’administration (Paramètres > Applications intégrées > Compléments > Déployer un complément) avec l’adresse du manifeste, https://md2nativedocx.com/word/manifest.xml. Il apparaît dans le Word de chacun sous 24 à 72 heures, sans rien installer.',
    ],
  },
  'mcp-server': {
    title: 'Serveur MCP pour documents Word, diagrammes modifiables',
    description: 'Serveur MCP gratuit pour Claude, Cursor, VS Code et tout client MCP : votre assistant IA écrit un document Word aux diagrammes modifiables, sur votre poste.',
    titleLead: 'D’une conversation',
    titleAccent: 'à un document Word',
    tagline: 'Demandez à votre assistant IA un rapport, une spécification ou une procédure en fichier Word : il écrit le Markdown, appelle md2nativedocx et vous remet un .docx dont les diagrammes sont des formes, des SmartArt et des graphiques modifiables.',
    catalog: 'Serveur MCP',
    catalogText: 'Un assistant IA vous remet un document Word fini depuis une conversation.',
    artAsk: 'Fais-en un document Word, s’il te plaît',
    features: [
      { title: 'Tout le document en un appel', text: 'L’assistant envoie son Markdown une fois ; le .docx revient avec titres, tableaux, listes et chaque diagramme, prêt à transmettre.' },
      { title: 'Des avertissements exploitables', text: 'Chaque avertissement nomme le diagramme et sa ligne dans le Markdown : l’assistant corrige ce bloc et relance la conversion de lui-même.' },
      { title: 'Sûr à laisser branché', text: 'Il ne lit aucune image, aucun fichier ni aucune adresse web cités dans le texte, n’écrit que des fichiers .docx dans son dossier, n’en écrase jamais un et arrête tout appel trop long.' },
      { title: 'Tout client MCP', text: 'Claude Desktop, Claude Code, Cursor, VS Code, Windsurf et d’autres : c’est un serveur MCP standard, lancé sur votre ordinateur avec Node.js.' },
    ],
    stepsTitle: 'L’installer',
    steps: [
      'Installez Node.js et Pandoc (pandoc.org) s’ils ne sont pas encore sur votre ordinateur : le serveur écrit le document avec Pandoc.',
      'Ajoutez le serveur aux réglages MCP de votre assistant, comme ci-dessous.',
      'Demandez un document Word. Le fichier est écrit dans le dossier où tourne le serveur, ou dans celui que nomme MD2NATIVEDOCX_MCP_ROOT.',
    ],
  },
  'command-line': {
    title: 'Markdown vers Word en ligne de commande, en script ou en CI',
    description: 'Ligne de commande gratuite pour Windows, macOS et Linux : npx @md2nativedocx/cli convertit du Markdown en .docx, .odt ou .pptx, diagrammes modifiables.',
    titleLead: 'Markdown vers Word',
    titleAccent: 'en une commande',
    tagline: 'Convertissez depuis un terminal, un script de build ou une chaîne de CI : le même document Word que l’extension VS Code, avec votre modèle, une table des matières et des diagrammes en formes, SmartArt et graphiques que vos lecteurs peuvent modifier.',
    catalog: 'Ligne de commande',
    catalogText: 'npx @md2nativedocx/cli rapport.md, pour les scripts, les hooks Git et la CI.',
    features: [
      { title: 'Le modèle de votre entreprise', text: '--reference-doc prend votre modèle Word, ses styles, sa page, ses en-têtes et pieds de page ; --toc ajoute une table des matières.' },
      { title: 'Word, LibreOffice, PowerPoint', text: 'L’extension du fichier de sortie choisit le format : un .docx, un .odt pour LibreOffice, ou un .pptx avec une diapositive par diagramme.' },
      { title: 'Fait pour la CI', text: 'Des codes de sortie qu’une chaîne peut tester, et un .log à côté du document qui liste chaque avertissement avec son diagramme et sa ligne dans le Markdown.' },
      { title: 'Sûr sur un Markdown que vous n’avez pas écrit', text: 'Avec --sandbox, Pandoc ne lit aucune image, aucun fichier, aucune adresse web ni aucun partage réseau cités dans le texte.' },
    ],
    stepsTitle: 'L’installer',
    steps: [
      'Installez Node.js 18 ou plus récent et Pandoc (pandoc.org) s’ils ne sont pas encore sur votre ordinateur.',
      'Lancez l’une des commandes ci-dessous dans le dossier de votre fichier Markdown : npx télécharge la ligne de commande la première fois.',
      'Dans un projet, figez plutôt sa version : npm install --save-dev --save-exact @md2nativedocx/cli, puis md2nativedocx rapport.md -o rapport.docx.',
    ],
  },
  skill: {
    title: 'Skill pour agents IA : Markdown vers Word, diagrammes modifiables',
    description: 'Skill gratuite pour Claude, ChatGPT, Codex, Cursor et d’autres agents IA : votre agent écrit des documents Word (.docx) aux diagrammes modifiables.',
    titleLead: 'Apprenez à votre agent',
    titleAccent: 'à écrire des documents Word',
    tagline: 'Installez la skill une fois. Quand vous demandez à votre agent de code un rapport, une spécification ou une procédure en fichier Word, il écrit le Markdown, lance md2nativedocx, corrige les diagrammes que signalent les avertissements et vous remet le .docx.',
    catalog: 'Skill pour agents IA',
    catalogText: 'Claude, ChatGPT, Codex, Cursor : l’agent écrit lui-même le document Word.',
    artAsk: 'Fais-en un document Word, s’il te plaît',
    features: [
      { title: 'Utilisée quand il le faut', text: 'L’agent lit la skill quand vous demandez un document Word, un .docx ou des diagrammes modifiables, et la laisse de côté sinon.' },
      { title: 'Toute la méthode', text: 'Quel diagramme devient un SmartArt, un graphique ou des formes, les options pour un modèle ou une table des matières, et comment lire un avertissement.' },
      { title: 'Il se corrige seul', text: 'Chaque avertissement nomme le diagramme et sa ligne : l’agent corrige ce bloc et relance la conversion, sans vous.' },
      { title: 'Serveur MCP ou ligne de commande', text: 'Si le serveur MCP est installé, l’agent l’appelle ; sinon il lance la ligne de commande, avec Node.js et Pandoc.' },
    ],
    chat: {
      title: 'Dans Claude ou ChatGPT, depuis le navigateur',
      steps: [
        'Téléchargez md2nativedocx-skill.zip avec le bouton ci-dessus, sans le décompresser. Il n’y a rien d’autre à installer.',
        'Dans Claude, ouvrez les plugins, choisissez d’en ajouter un, puis chargez le fichier. L’exécution de code doit être autorisée dans les réglages.',
        'Dans ChatGPT, ouvrez Plugins, puis Skills, choisissez Ajouter, puis importez le fichier. OpenAI ne le propose que dans certaines offres.',
        'Demandez un document Word dans une nouvelle conversation. Il est écrit dans l’espace de travail de l’assistant : md2nativedocx ne reçoit rien.',
      ],
    },
    stepsTitle: 'Dans un agent de code',
    steps: [
      'Installez Node.js et Pandoc (pandoc.org) s’ils ne sont pas encore sur votre ordinateur : la skill lance la ligne de commande.',
      'Dans Claude Code, installez le plugin ; pour les autres agents, ajoutez la skill avec npx skills, comme ci-dessous.',
      'Demandez un document Word. L’agent convertit dans le dossier de votre projet et vous dit quels avertissements restent.',
    ],
  },
  developers: {
    title: 'Développeurs : le moteur md2nativedocx en bibliothèques npm',
    description: 'Bibliothèques npm du domaine public (CC0) : du Mermaid en XML Word natif, un .docx ou un .pptx complet, et un filtre Lua pour votre chaîne Pandoc.',
    titleLead: 'Le moteur,',
    titleAccent: 'dans votre propre code',
    tagline: 'Les bibliothèques de l’extension, du serveur MCP et de ce site, sur npm et dans le domaine public : rendez un diagramme en XML Word, convertissez un document entier depuis Node, ou ajoutez les diagrammes à votre propre commande Pandoc.',
    catalog: 'Pour les développeurs',
    catalogText: 'renderDiagram(), convert() et le filtre Pandoc, sur npm.',
    features: [
      { title: '@md2nativedocx/core', text: 'renderDiagram() convertit un diagramme Mermaid ou PlantUML en XML Word : formes, SmartArt ou graphique, avec les parties dont il a besoin. TypeScript, sans Pandoc, dans Node ou un navigateur.' },
      { title: '@md2nativedocx/cli', text: 'convert() écrit un .docx ou un .odt complet à partir de Markdown, sous forme de Buffer, avec toutes les options de la ligne de commande. Pandoc doit être installé.' },
      { title: '@md2nativedocx/pptx', text: 'exportPptx() convertit les blocs Mermaid d’un texte Markdown en .pptx, une diapositive par diagramme, en formes modifiables.' },
      { title: '@md2nativedocx/pandoc-filter', text: 'Le filtre Lua que la ligne de commande lance dans Pandoc. Seul, pandoc -L md2nativedocx.lua dessine les diagrammes en formes ; les SmartArt et les graphiques Word demandent la ligne de commande.' },
    ],
    stepsTitle: 'Commencer',
    steps: [
      'npm install @md2nativedocx/core pour rendre un diagramme à la fois, ou @md2nativedocx/cli pour des documents entiers (avec Pandoc installé).',
      'Chaque fonction et chaque type exportés sont documentés dans leur paquet : votre éditeur les affiche pendant la saisie.',
      'Le code est dans le domaine public (CC0-1.0). Son architecture et les règles de sécurité qu’il suit sont sur GitHub.',
    ],
  },
};

/** The commitments page (commitments.mjs, CommitmentsText). */
export const commitmentsText = {
  title: 'Nos engagements : qualité, standards et sécurité',
  description: 'Ce que md2nativedocx vérifie avant chaque version, dans le vrai Word et avec son schéma, les standards qu’il suit et ce qu’il ne met jamais dans un document.',
  titleLead: 'Ce que nous promettons,',
  titleAccent: 'et comment nous le vérifions',
  tagline: 'Un document que l’on transmet doit s’ouvrir, s’afficher correctement et ne faire courir aucun risque. Voici ce que md2nativedocx vérifie avant chaque version, les standards qu’il suit et ce qu’il ne fait jamais.',
  sections: [
    {
      title: 'Ce que nous vérifions avant chaque version',
      items: [
        { title: 'Les règles de Word lui-même', text: 'Chaque modification convertit une série de documents d’essai et les fait contrôler par l’Open XML SDK de Microsoft, selon le schéma qu’applique Word ; les fichiers .odt sont contrôlés selon le schéma OpenDocument. Les diagrammes que dessine md2nativedocx doivent passer sans une seule erreur.' },
        { title: 'Ouvert dans le vrai Word', text: 'Une modification de l’apparence d’un diagramme est ouverte dans Word pour ordinateur, et dans LibreOffice pour le .odt, avant d’être publiée. Les deux ne s’accordent pas toujours : réussir les tests ne suffit pas.' },
        { title: 'Windows, macOS et Linux', text: 'Les tests tournent sur les trois systèmes à chaque modification, avec partout la même version de Pandoc, fixée.' },
        { title: 'Du texte venu de n’importe qui', text: 'Les libellés peuvent venir de n’importe qui, y compris d’un assistant IA. Chacun est neutralisé avant d’entrer dans le document, et le lecteur de diagrammes est testé avec des masses de saisies aléatoires, pas seulement avec des exemples.' },
      ],
    },
    {
      title: 'Les standards que nous suivons',
      items: [
        { title: 'Le Markdown, lu par Pandoc', text: 'md2nativedocx n’écrit pas son propre lecteur de Markdown. Pandoc, le convertisseur de documents de référence, lit titres, listes, tableaux, notes de bas de page, listes de tâches, formules LaTeX et en-tête YAML, et les écrit en styles et en équations Word.' },
        { title: 'Mermaid, mesuré à Mermaid', text: `Sur les ${C.examples} exemples officiels de Mermaid ${C.version}, ${C.clean} (${P}\u00a0%) se convertissent sans la moindre remarque, et aucun n’échoue. À chaque modification, chacun est aussi comparé à ce que Mermaid lui-même en lit, nœud par nœud et lien par lien.` },
        { title: 'Des fichiers Office conformes', text: 'Les .docx et .pptx suivent Office Open XML (ECMA-376), les .odt OpenDocument 1.3 (OASIS). Les diagrammes deviennent ce que Word et PowerPoint créent eux-mêmes : des formes aux connecteurs attachés, des SmartArt et des graphiques avec leurs données.' },
        { title: 'Toutes les langues, toutes les écritures', text: 'Le site parle sept langues, dont l’arabe, l’extension VS Code six. Les libellés dans toute écriture, accentuée, cyrillique, chinoise ou arabe, sont mesurés pour tenir dans leurs boîtes, les caractères chinois à leur pleine largeur, et vérifiés dans Word pour ordinateur.' },
      ],
    },
    {
      title: 'Ce que nous ne faisons jamais',
      items: [
        { title: 'Envoyer votre texte quelque part', text: 'Ce site convertit dans votre navigateur, et ses pages n’ont le droit de contacter aucun autre site. L’add-in Word convertit dans Word ; ses pages ne chargent rien d’ailleurs que l’Office.js de Microsoft, que Microsoft exige de tout add-in. L’extension VS Code, la ligne de commande et le serveur MCP convertissent sur votre propre machine.' },
        { title: 'Mettre quoi que ce soit d’actif dans un fichier', text: 'Ni macro, ni script, ni lien que Word ou LibreOffice suivrait pour aller chercher quelque chose : le mécanisme de l’attaque Follina est exclu de tous les fichiers qu’écrit md2nativedocx.' },
        { title: 'Exécuter ce qui n’a pas été vérifié', text: 'Pandoc est la version officielle publiée par ses auteurs, contrôlée par son empreinte publiée avant de s’exécuter, sur ce site comme dans l’extension VS Code. PlantUML n’est jamais exécuté : son texte est lu par le code de md2nativedocx, et un !include n’est pas suivi.' },
        { title: 'Cacher le code', text: 'Tout md2nativedocx est dans le domaine public (CC0) et sur GitHub. Ses paquets npm sont publiés par GitHub Actions avec leur provenance, jamais depuis l’ordinateur de quelqu’un.' },
      ],
    },
    {
      title: 'Quand quelque chose ne va pas',
      items: [
        { title: 'Rien ne disparaît en silence', text: 'Un type de diagramme pas encore dessiné devient une note visible dans le document, et chaque conversion liste ses remarques : une option ignorée, une icône qu’un document ne peut pas afficher.' },
        { title: 'Un problème signalé devient un test', text: 'Signalez-le sur GitHub. Un diagramme mal rendu devient un test, pour que la même erreur ne puisse pas revenir sans qu’on le voie.' },
      ],
    },
  ],
};

const FENCE = '```';

/** The example each page loads: it produces what that page announces (scripts/check-examples.mjs). */
export const examples = {
  'markdown-to-word': `---
title: Revue de version
---

# Où en est-on

La version est sortie à l’heure. Ce rapport montre **comment elle circule**, qui parle à qui, et la suite.

## Comment un changement est livré

${FENCE}mermaid
flowchart TD
  A[Demande de fusion] --> B{Relecture}
  B -- acceptée --> C[Fusion]
  B -- corrections --> A
  C --> D[(Version)]
${FENCE}

## Qui appelle qui

${FENCE}mermaid
sequenceDiagram
  participant U as Utilisateur
  participant A as Application
  participant S as Serveur
  U->>A: Exporter
  A->>S: Convertir
  S-->>A: Document
  A-->>U: Téléchargement
${FENCE}

## Où est passé le temps

${FENCE}mermaid
pie title Temps passé
  "Construction" : 45
  "Tests" : 30
  "Relecture" : 25
${FENCE}

## La suite

${FENCE}mermaid
mindmap
  root((Prochaine version))
    Qualité
      Plus de tests
      CI plus rapide
    Utilisateurs
      Retours
      Documentation
${FENCE}

## Modèle de données

${FENCE}plantuml
class Document
class Diagramme
class Forme
Document <|-- Rapport
Diagramme <|-- Organigramme
Diagramme <|-- Sequence
${FENCE}

| Sujet | Responsable | État |
|-------|-------------|------|
| Tests | Ana | Fait |
| Documentation | Léo | En cours |
`,
  'mermaid-to-word': `${FENCE}mermaid
flowchart TD
  A[Incident signalé] --> B{Gravité ?}
  B -- haute --> C[Appeler l’astreinte]
  B -- basse --> D[Ouvrir un ticket]
  C --> E[Retour d’expérience]
${FENCE}
`,
  'plantuml-to-word': `# Enregistrer un rapport

${FENCE}plantuml
@startuml
actor Utilisateur
participant Application
database Stockage
Utilisateur -> Application: Enregistrer
Application -> Stockage: Écrire
Stockage --> Application: OK
Application --> Utilisateur: Enregistré
@enduml
${FENCE}

# Circuit de relecture

${FENCE}plantuml
@startuml
start
:Rédiger le brouillon;
if (Relu ?) then (oui)
  :Publier;
else (non)
  :Corriger;
endif
stop
@enduml
${FENCE}
`,
  'mermaid-to-powerpoint': `# Traitement d’une demande

${FENCE}mermaid
flowchart LR
  A[Demande] --> B{Complète ?}
  B -- oui --> C[Traitement]
  B -- non --> D[Demande de précisions]
  D --> A
${FENCE}

# Qui parle à qui

${FENCE}mermaid
sequenceDiagram
  participant C as Client
  participant S as Support
  participant E as Équipe
  C->>S: Ouvre un ticket
  S->>E: Transmet
  E-->>S: Corrige
  S-->>C: Répond
${FENCE}

# Où passe le temps

${FENCE}mermaid
pie
  "Support" : 40
  "Développement" : 45
  "Réunions" : 15
${FENCE}
`,
  'markdown-to-libreoffice': `---
title: Procédure d’accueil
---

# Premier jour

Chaque nouvel arrivant suit le même parcours. L’organigramme ci-dessous est fait de **formes LibreOffice** : déplacez une boîte, ses flèches suivent.

${FENCE}mermaid
flowchart TD
  A[Arrivée] --> B{Ordinateur prêt ?}
  B -- oui --> C[Comptes et accès]
  B -- non --> D[Ordinateur de prêt]
  D --> C
  C --> E[Présentation à l’équipe]
${FENCE}

## Qui fait quoi

| Étape | Responsable |
|-------|-------------|
| Ordinateur | Informatique |
| Comptes | Informatique |
| Présentation | Responsable |
`,
  'markdown-to-pdf': `---
title: Rapport trimestriel
---

# Résumé

L’organigramme ci-dessous est dessiné en vectoriel : agrandissez-le autant que vous voulez, il reste net.

${FENCE}mermaid
flowchart LR
  A[Demande] --> B{Complète ?}
  B -- oui --> C[Traitement]
  B -- non --> D[Demander des précisions]
${FENCE}

## Résultats

| Trimestre | Tickets clos |
|-------|-------|
| T1 | 42 |
| T2 | 57 |
`,
};

/** La politique de confidentialité, les conditions d’utilisation et la page d’assistance (text-pages.mjs, TextPageText). */
export const policyText = {
  enterprise: {
    title: 'Markdown vers Word en entreprise, sur vos propres postes',
    description: 'Déployez md2nativedocx dans votre organisation : open source (CC0), conversion sur vos postes, sans compte ni licence à payer. Sécurité et juridique.',
    titleLead: 'Pour votre organisation,',
    titleAccent: 'preuves à l’appui',
    tagline: 'Gratuit, open source, et rien à négocier : les documents sont convertis sur vos propres postes. Cette page donne à la DSI, à la sécurité et au juridique de quoi le vérifier par eux-mêmes, limites comprises.',
    sections: [
      {
        title: 'Vérifiez vous-même',
        items: [
          { title: 'Coupez le réseau', text: 'Ouvrez le convertisseur, attendez qu’il soit prêt, puis déconnectez-vous : Wi-Fi coupé, câble débranché. Collez un texte et téléchargez le document Word. Cela marche parce que rien n’a besoin d’être envoyé. Nous faisons ce même essai, serveur du site arrêté.' },
          { title: 'Regardez ce que la page envoie', text: 'Ouvrez les outils de développement du navigateur (F12), onglet Réseau, et convertissez un document. Vous verrez la page charger ses propres fichiers, et aucune requête qui emporte votre texte.' },
          { title: 'Laissez le navigateur l’imposer', text: 'Chaque page du convertisseur porte une règle de sécurité que le navigateur applique : aucun contact avec un autre site, aucun script venu d’ailleurs. Le site lui-même n’est qu’un ensemble de fichiers sur GitHub Pages, sans programme derrière pour recevoir un document.' },
          { title: 'Lisez le code', text: 'Il est entièrement public, avec son historique. Les paquets npm sont construits par GitHub Actions et portent la trace signée du commit dont ils viennent.' },
        ],
      },
      {
        title: 'Quatre façons de le déployer',
        items: [
          { title: 'Dans le navigateur, sans rien installer', text: 'Envoyez vos équipes sur ce site, ou hébergez votre propre copie : c’est un dossier de simples fichiers, que vous pouvez construire depuis le dépôt et servir en HTTPS sur votre intranet.' },
          { title: 'VS Code, sans droits d’administrateur', text: 'L’extension s’installe pour un seul utilisateur. Sur un réseau fermé, elle prend Pandoc et .NET sur votre miroir interne, toujours contrôlés par leur empreinte, avec des réglages que vous poussez par GPO ou Intune.' },
          { title: 'Dans Word, pour tout le monde', text: 'Un administrateur Microsoft 365 peut déployer le complément depuis son manifeste. Il n’est pas encore dans la boutique de Microsoft. Ses pages viennent de ce site, et Office.js de Microsoft.' },
          { title: 'Dans vos chaînes et vos assistants IA', text: 'La ligne de commande et le serveur MCP tournent sur vos machines, avec Node.js et Pandoc. L’option sandbox empêche un texte de faire lire à Pandoc un fichier ou une adresse ; dans le serveur MCP, elle est toujours active. Le modèle de l’assistant, lui, peut être hébergé ailleurs : ce choix vous revient.' },
        ],
      },
      {
        title: 'Ce que vos équipes demanderont',
        items: [
          { title: 'Juridique et achats', text: 'Le code est dans le domaine public (CC0) : ni redevance, ni nombre de postes, ni contrat, usage commercial compris. Pandoc, sous licence GNU GPL, tourne comme un programme séparé et n’est pas modifié.' },
          { title: 'Données personnelles', text: 'Pas de compte, pas de mesure d’audience, et aucun document ne nous parvient. GitHub, qui héberge le site, reçoit les données techniques de chaque visite, comme l’adresse IP.' },
          { title: 'Sécurité', text: 'Les risques et la réponse à chacun sont publiés : texte hostile, fichiers piégés, dépendances, téléchargements. Les fichiers produits ne contiennent ni macro ni script.' },
          { title: 'Votre modèle Word', text: 'Donnez à l’extension ou à la ligne de commande le .docx de votre entreprise : ses styles, polices, en-têtes et pieds de page s’appliquent à chaque document.' },
        ],
      },
      {
        title: 'À savoir avant de décider',
        items: [
          { title: 'Un seul mainteneur, pas de contrat de support', text: 'Le projet est maintenu par une personne, au grand jour. Il est fourni sans garantie et sans délai de réponse assuré. Comme le code est dans le domaine public, votre équipe peut en maintenir une copie, quoi qu’il arrive.' },
          { title: 'Commencez par un pilote', text: 'Essayez-le sur quelques-uns de vos documents, avec votre modèle et votre version de Word, avant de le généraliser. Chaque type de diagramme est listé avec ce qu’il devient et ses limites.' },
          { title: 'Encore une question ?', text: 'Posez-la dans un ticket GitHub, sans rien de confidentiel : la réponse servira aussi à l’organisation suivante.' },
        ],
      },
    ],
  },
  privacy: {
    title: 'Politique de confidentialité',
    description: 'md2nativedocx ne collecte rien : ni compte, ni cookie, ni mesure d’audience. Vos documents sont convertis sur votre ordinateur et jamais envoyés.',
    titleLead: 'Vos documents',
    titleAccent: 'restent chez vous',
    tagline: 'Cette politique couvre toutes les formes de md2nativedocx : ce site, l’add-in Word, l’extension VS Code, la ligne de commande et le serveur MCP. En bref, nous ne collectons rien, et vos documents ne quittent jamais votre ordinateur.',
    sections: [
      {
        title: 'Ce que nous collectons',
        items: [
          { title: 'Rien', text: 'Ni compte, ni cookie, ni mesure d’audience, ni publicité, ni pistage d’aucune sorte. md2nativedocx n’a aucun serveur à lui qui pourrait recevoir quoi que ce soit sur vous.' },
          { title: 'Vos documents', text: 'La conversion se fait sur votre propre ordinateur : dans votre navigateur pour ce site, dans Word pour l’add-in, sur votre machine pour l’extension, la ligne de commande et le serveur MCP. Le Markdown que vous collez ou ouvrez et le document obtenu ne sont jamais envoyés.' },
          { title: 'Vos réglages', text: 'L’add-in garde ses réglages (SmartArt, graphiques, apparence, style d’icônes) dans le stockage de Word, sur votre ordinateur. Ils ne sont ni synchronisés ni envoyés.' },
          { title: 'Le texte de vos diagrammes, dans votre document', text: 'Quand vous collez un diagramme avec l’add-in, son texte Mermaid ou PlantUML est gardé dans le document Word, pour pouvoir y être modifié plus tard. Word ne l’affiche pas, mais il part avec le fichier si vous l’envoyez. Un réglage de l’add-in l’évite, et un autre retire ces textes d’un document.' },
        ],
      },
      {
        title: 'Ce qui passe malgré tout par le réseau',
        items: [
          { title: 'Le chargement des pages', text: 'Ce site et les pages de l’add-in sont servis par GitHub Pages. Comme tout hébergeur, GitHub reçoit les données techniques de chaque requête, dont votre adresse IP, et les traite selon sa propre déclaration de confidentialité. Nous n’en recevons ni journal, ni statistique, ni donnée.' },
          { title: 'Le script de Microsoft dans l’add-in', text: 'Microsoft impose à tout add-in Word de charger sa bibliothèque Office.js depuis les serveurs de Microsoft. Word le fait à l’ouverture de l’add-in, selon la déclaration de confidentialité de Microsoft, qui couvre aussi votre usage de Word. Les pages de l’add-in ne chargent aucun autre script extérieur, et ce site aucun.' },
          { title: 'Les téléchargements de l’extension VS Code', text: 'Quand Pandoc ou le runtime .NET manque, l’extension le télécharge chez son éditeur officiel et vérifie son empreinte, fixée à l’avance, avant de le lancer. Seul le fichier est demandé : rien sur vous ni sur vos documents n’est envoyé.' },
          { title: 'Les images désignées par votre Markdown', text: 'Avec l’extension ou la ligne de commande, si votre Markdown affiche une image située à une adresse web, Pandoc va la chercher pour la mettre dans le document, comme tout convertisseur. Le réglage « bac à sable » l’interdit ; le serveur MCP fonctionne toujours ainsi, et ce site comme l’add-in ne vont jamais rien chercher.' },
        ],
      },
      {
        title: 'Ce que vous choisissez de partager',
        items: [
          { title: 'Signaler un problème', text: 'Si vous ouvrez un ticket sur GitHub, ce que vous y écrivez est public et relève des conditions de GitHub. Les liens 👍, 👎 et « Signaler un problème » sous une conversion ne font qu’ouvrir un tel ticket, prérempli avec les types de diagrammes, les remarques de la conversion, les versions et votre navigateur ou votre version de Word ; jamais votre document. Rien ne part avant que vous l’envoyiez, et vous voyez chaque mot avant. Les remarques peuvent citer votre document : retirez tout ce qui est confidentiel.' },
          { title: 'Les failles de sécurité', text: 'Une faille de sécurité se signale en privé, par le signalement privé de vulnérabilités de GitHub, que seul le mainteneur voit.' },
        ],
      },
      {
        title: 'Cette politique',
        items: [
          { title: 'Modifications', text: 'Toute modification de cette politique est publiée sur cette page avec une nouvelle date, et tout son historique est public dans le dépôt du projet. md2nativedocx ne se mettra pas à collecter quoi que ce soit sans l’annoncer d’abord ici.' },
          { title: 'Vos droits', text: 'Si vous nous écrivez, votre adresse et votre message ne servent qu’à vous répondre. Selon le RGPD, vous pouvez demander à les consulter, à les corriger ou à les effacer, ou vous opposer à leur usage, à ennead.studio@gmail.com. Vous pouvez aussi adresser une réclamation à la CNIL.' },
          { title: 'Questions', text: 'md2nativedocx est un projet open source édité par Ennead Studio (SAS, Versailles), responsable de cette politique. Écrivez à ennead.studio@gmail.com, ou ouvrez un ticket GitHub si votre question peut être publique.' },
        ],
      },
    ],
  },
  legal: {
    title: 'Mentions légales',
    description: 'Qui édite et qui héberge md2nativedocx : Ennead Studio, société à Versailles, et GitHub Pages. Immatriculation, siège, contact et droits.',
    titleLead: 'Qui est derrière',
    titleAccent: 'md2nativedocx',
    tagline: 'md2nativedocx est édité par Ennead Studio, studio indépendant à Versailles. Voici qui nous sommes, qui héberge ce site et comment nous joindre.',
    sections: [
      {
        title: 'Éditeur',
        items: [
          { title: 'Société', text: 'Ennead Studio, société par actions simplifiée (SAS) au capital de 1 000 €.' },
          { title: 'Immatriculation', text: 'RCS Versailles 994 368 595. TVA intracommunautaire : FR01994368595.' },
          { title: 'Siège social', text: '4 bis rue du Pont Colbert, 78000 Versailles, France.' },
          { title: 'Directeur de la publication', text: 'Nicolas Bridelance, président d’Ennead Studio.' },
          { title: 'Contact', text: 'Par courriel, pour toute question sur ce site ou sur md2nativedocx.' },
        ],
      },
      {
        title: 'Hébergement',
        items: [
          { title: 'GitHub Pages', text: 'Ce site est hébergé par GitHub, Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis.' },
        ],
      },
      {
        title: 'Droits et données',
        items: [
          { title: 'Propriété intellectuelle', text: 'Le code et les textes de md2nativedocx sont dans le domaine public (CC0 1.0). Les logiciels tiers et les marques appartiennent à leurs titulaires, comme l’expliquent les conditions d’utilisation.' },
          { title: 'Données personnelles', text: 'Ce site ne dépose aucun cookie et ne mesure pas son audience. La politique de confidentialité, en lien au bas de chaque page, donne le détail et vos droits.' },
        ],
      },
    ],
  },
  terms: {
    title: 'Conditions d’utilisation',
    description: 'md2nativedocx est gratuit et dans le domaine public (CC0 1.0) : utilisez-le pour tout, y compris un usage commercial. Il est fourni sans garantie.',
    titleLead: 'Libre d’utilisation,',
    titleAccent: 'pour tout usage',
    tagline: 'Ces conditions couvrent toutes les formes de md2nativedocx : ce site, l’add-in Word, l’extension VS Code, la ligne de commande et le serveur MCP.',
    sections: [
      {
        title: 'Vos droits',
        items: [
          { title: 'Domaine public', text: 'md2nativedocx est placé dans le domaine public par CC0 1.0 Universel. Vous pouvez l’utiliser, le copier, le modifier et le partager, pour tout usage, commercial compris, sans demander et sans payer.' },
          { title: 'Vos documents vous appartiennent', text: 'md2nativedocx ne revendique aucun droit sur ce que vous écrivez ni sur les documents qu’il produit pour vous.' },
        ],
      },
      {
        title: 'Les logiciels des autres',
        items: [
          { title: 'Pandoc', text: 'La conversion elle-même est faite par Pandoc, logiciel libre sous GNU GPL, version 2 ou ultérieure, utilisé sans modification. Sa licence et son code source sont proposés là où il est servi.' },
          { title: 'Microsoft Word et Office.js', text: 'L’add-in fonctionne dans Word et utilise l’Office.js de Microsoft. Votre usage de Word et d’Office reste régi par les conditions de Microsoft.' },
          { title: 'Les autres composants', text: 'Le reste du code tiers inclus dans le site, l’add-in et l’extension garde sa propre licence open source ; ses mentions sont livrées avec chacun d’eux.' },
        ],
      },
      {
        title: 'Aucune garantie',
        items: [
          { title: 'En l’état', text: 'md2nativedocx est fourni en l’état, sans garantie d’aucune sorte, expresse ou implicite, y compris d’adéquation à un usage particulier. Vérifiez chaque document qu’il produit avant de vous y fier ou de le transmettre.' },
          { title: 'Responsabilité', text: 'Dans toute la mesure permise par la loi, ses auteurs ne sont responsables d’aucun dommage né de son usage, y compris la perte de données ou de documents. Rien ici ne limite un droit que la loi vous accorde et qu’elle ne permet pas d’écarter.' },
        ],
      },
      {
        title: 'Noms et modifications',
        items: [
          { title: 'Marques', text: 'Microsoft, Word, PowerPoint et Office sont des marques de Microsoft Corporation ; LibreOffice, Mermaid, PlantUML et Pandoc appartiennent à leurs titulaires. md2nativedocx est un projet indépendant, ni affilié à aucun d’eux ni approuvé par eux.' },
          { title: 'Modifications', text: 'Toute modification de ces conditions est publiée sur cette page avec une nouvelle date, et tout son historique est public dans le dépôt du projet.' },
        ],
      },
    ],
  },
  support: {
    title: 'Assistance',
    description: 'De l’aide pour md2nativedocx : le manuel, ce que devient chaque diagramme, et comment signaler un problème ou une faille de sécurité.',
    titleLead: 'Besoin d’aide ?',
    titleAccent: 'Voici où chercher',
    tagline: 'md2nativedocx est gratuit et développé au grand jour sur GitHub. Voici où trouver une réponse, et comment signaler un problème pour qu’il soit corrigé.',
    sections: [
      {
        title: 'Trouver une réponse',
        items: [
          { title: 'Le manuel utilisateur', text: 'Chaque option, chaque type de diagramme et chaque réglage, avec des exemples.' },
          { title: 'Ce que devient chaque diagramme', text: 'Chaque type de diagramme Mermaid et PlantUML, ce qu’il devient dans Word, PowerPoint et LibreOffice, et ses limites connues.' },
          { title: 'Les questions déjà posées', text: 'Cherchez dans les tickets GitHub du projet : votre question a peut-être déjà sa réponse.' },
        ],
      },
      {
        title: 'Signaler un problème',
        items: [
          { title: 'Ouvrir un ticket', text: 'Dites ce que vous avez fait, ce que vous attendiez et ce qui s’est passé, avec le plus petit morceau de Markdown qui montre le problème. Les tickets sont publics : retirez d’abord tout ce qui est confidentiel.' },
          { title: 'Depuis l’add-in Word', text: 'Quand une conversion échoue, « Copier les détails techniques » dans le volet de l’add-in copie les versions et le message d’erreur, jamais votre document. Collez-les dans le ticket.' },
          { title: 'Proposer une amélioration', text: 'Les idées, et les types de diagrammes qui vous manquent, sont bienvenus en tickets aussi.' },
        ],
      },
      {
        title: 'Sécurité',
        items: [
          { title: 'La signaler en privé', text: 'N’ouvrez pas de ticket public pour une faille de sécurité : utilisez le signalement privé de vulnérabilités de GitHub, comme l’explique SECURITY.md.' },
        ],
      },
    ],
  },
};

/** The home page's showcase (home-showcase.mjs): same keys as en.mjs. @type {import('./en.mjs').HomeText} */
export const homeText = {
  convert: 'Markdown → Word',
  wordToMarkdown: 'Word → Markdown',
  privacyProof: 'Comment vérifier',
  alsoIn: 'Aussi dans {word}, {vscode}, {obsidian}, {cli} et pour vos {agents}.',
  alsoInNames: { word: 'Word', vscode: 'VS Code', obsidian: 'Obsidian', cli: 'la ligne de commande', agents: 'agents IA' },
  heroShotAlt: 'Word avec un organigramme « Boutique en ligne » en formes : une boîte est sélectionnée et montre ses poignées.',
  heroWhere: ', une boîte sélectionnée : elle se déplace, ses flèches suivent.',
  apps: { word: 'Word', powerpoint: 'PowerPoint', libreoffice: 'LibreOffice Writer' },
  getTitle: 'Ce que devient votre texte',
  getIntro: 'Des captures de Word, PowerPoint et LibreOffice, prises par script et seulement recadrées.',
  stamp: 'Seulement avec md2nativedocx',
  tryIt: 'Ouvrir un exemple',
  openDocx: 'Ouvrir un .docx',
  features: {
    smartart: {
      tab: 'SmartArt',
      title: 'Un cycle devient un vrai SmartArt',
      text: 'Processus, cycles, organigrammes hiérarchiques et cartes mentales arrivent en SmartArt : couleurs, style et texte se changent depuis le ruban de Word.',
      alt: 'Word avec un cycle Planifier, Faire, Vérifier, Agir en SmartArt, sélectionné.',
      where: ', un SmartArt que l’on modifie depuis le ruban.',
    },
    charts: {
      tab: 'Graphiques',
      title: 'Des graphiques aux données modifiables',
      text: 'Secteurs, barres, courbes et radars deviennent des graphiques Word. Clic droit, Modifier les données : le tableur s’ouvre.',
      alt: 'Word avec un graphique en barres et en courbe des visiteurs du site, sélectionné, et un graphique en secteurs du budget marketing.',
      where: ', deux graphiques Word avec leurs données.',
    },
    revisions: {
      tab: 'Révisions',
      title: 'Révisions et commentaires, dans les deux sens',
      text: 'Ajouts, suppressions et commentaires écrits en CriticMarkup deviennent des révisions Word que l’on accepte ou refuse, avec leur auteur ; celles faites dans Word reviennent en CriticMarkup.',
      alt: 'Word : un texte avec des ajouts soulignés et des suppressions signalées dans la marge, un organigramme, sa légende, un tableau et un encadré « Délai garanti ».',
      where: ', ajouts et suppressions suivis, signalés dans la marge.',
    },
    figures: {
      tab: 'Légendes',
      title: 'Légendes, renvois et tables des figures',
      text: 'Figures et tableaux numérotés, renvois « figure 1 » que Word tient à jour, et tables des figures et des tableaux remplies par Word. Une ligne dans l’en-tête suffit : lof: true.',
      alt: 'Word : sous le titre, une table des figures et une liste des tableaux avec leurs numéros de page.',
      where: ', tables des figures et des tableaux remplies par Word.',
    },
    back: {
      tab: 'Retour en Markdown',
      title: 'Revenir au Markdown, diagrammes compris',
      text: 'Un .docx relu et corrigé dans Word repart en Markdown. Chaque diagramme garde son texte Mermaid ou PlantUML dans le fichier : au retour, vous retrouvez le code, avec les retouches faites dans Word.',
      alt: 'L’organigramme « Boutique en ligne » dans Word, d’où revient son code Mermaid.',
      where: ', le document d’où revient le code.',
    },
    pptx: {
      tab: 'PowerPoint',
      title: 'Le même schéma, en diapositive',
      text: 'Choisissez .pptx : chaque diagramme devient une diapositive faite de formes PowerPoint, titrée par l’intertitre qui le précède.',
      alt: 'PowerPoint avec la diapositive « Boutique en ligne », faite de formes.',
      where: ', une diapositive faite de formes.',
    },
    odt: {
      tab: 'LibreOffice',
      title: 'Et en .odt, avec de vrais dessins',
      text: 'Pour LibreOffice et les administrations qui demandent de l’OpenDocument : les organigrammes sont des dessins LibreOffice, connecteurs compris.',
      alt: 'LibreOffice Writer avec l’organigramme « Traitement d’une commande » en formes : une décision orange, des étapes violettes, un groupe Expédition.',
      where: ', un dessin LibreOffice et ses connecteurs.',
    },
  },
  pandocTitle: 'Et tout le reste du document',
  pandocIntro: 'Titres, tableaux, équations, citations, notes : en styles Word, comme si vous les aviez tapés.',
  pandocText: 'Cette partie, c’est Pandoc qui l’écrit, le convertisseur de documents de John MacFarlane et de ses contributeurs, et il le fait très bien. Nous l’avons réglé pour Word.',
  pandocAlt: 'Une page Word : un titre, un paragraphe avec un appel de note et une citation, une équation, un tableau de budget avec sa légende, une section Références.',
  pandocWhere: ', la page telle qu’il l’affiche.',
};

/** The home page's own examples (home-showcase.mjs): same keys as en.mjs. */
export const tryExamples = {
  shapes: `# Boutique en ligne

${FENCE}mermaid
flowchart TD
  user([Clients]) --> fw{Pare-feu}
  fw -->|Bloqué| log[Journal sécurité]
  fw -->|Autorisé| lb[Répartiteur]
  subgraph cloud [Cloud privé]
    app1[Serveur web 1]
    app2[Serveur web 2]
    db[(Base clients)]
  end
  lb --> app1
  lb --> app2
  app1 --> db
  app2 --> db
  classDef edge fill:#0EA5E9,stroke:#0369A1,color:#FFFFFF
  classDef guard fill:#F43F5E,stroke:#BE123C,color:#FFFFFF
  classDef srv fill:#E0F2FE,stroke:#0284C7,color:#0C4A6E
  classDef data fill:#10B981,stroke:#047857,color:#FFFFFF
  classDef warn fill:#FEF3C7,stroke:#D97706,color:#78350F
  class user,lb edge
  class fw guard
  class app1,app2 srv
  class db data
  class log warn
  linkStyle default stroke:#0369A1,stroke-width:2px
${FENCE}
`,
  smartart: `# De l’idée au lancement

${FENCE}mermaid
flowchart LR
  A[Idée] --> B[Maquette] --> C[Développement] --> D[Lancement]
${FENCE}

# Qui fait quoi

${FENCE}mermaid
flowchart TD
  D[Direction] --> V[Ventes]
  D --> P[Produit]
  D --> S[Support]
  P --> W[Web]
  P --> M[Mobile]
${FENCE}

# Prochaine version

${FENCE}mermaid
mindmap
  root((Prochaine version))
    Qualité
      Plus de tests
      CI plus rapide
    Utilisateurs
      Retours
      Documentation
${FENCE}
`,
  charts: `# Bilan du semestre

${FENCE}mermaid
xychart-beta
  title "Visiteurs du site (milliers)"
  x-axis [jan, fév, mar, avr, mai, juin]
  y-axis "Milliers" 0 --> 60
  bar "Visiteurs" [12, 18, 24, 31, 40, 52]
  line "Objectif" [10, 16, 22, 30, 38, 50]
${FENCE}

${FENCE}mermaid
pie
  title Budget marketing
  "Réseaux sociaux" : 42
  "Salons" : 23
  "Contenus" : 20
  "Publicité" : 15
${FENCE}
`,
  pandoc: `---
title: Étude de faisabilité
references:
- id: knuth
  type: book
  author: [{family: Knuth, given: Donald E.}]
  title: The TeXbook
  issued: {date-parts: [[1984]]}
  publisher: Addison-Wesley
- id: lamport
  type: book
  author: [{family: Lamport, given: Leslie}]
  title: "LaTeX: A Document Preparation System"
  issued: {date-parts: [[1994]]}
  publisher: Addison-Wesley
---

# Les coûts

Le coût total suit la formule habituelle[^1], posée dès la première étude [@knuth] :

$$C = \\sum_{k=1}^{n} \\frac{q_k \\, p_k}{(1 + r)^k}$$

| Poste | Année 1 | Année 2 | Variation |
|:------|--------:|--------:|----------:|
| Matériel | 12 000 € | 4 000 € | −67 % |
| Licences | 3 500 € | 3 600 € | +3 % |
| Formation | 2 000 € | 500 € | −75 % |
| **Total** | **17 500 €** | **8 100 €** | **−54 %** |

: Budget sur deux ans

La mise en page suit les principes de @lamport, notamment pour les tableaux.

[^1]: Avec $r$ le taux d’actualisation, $q_k$ et $p_k$ la quantité et le prix de l’année $k$.

# Références
`,
  document: `---
title: Ouverture du service en ligne
lang: fr-FR
revision-author: Camille Laurent
revision-date: 2026-12-16
lof: true
lot: true
---

# Le circuit d’une demande

Chaque demande passe par trois étapes, décrites à la @fig:circuit. Leur durée
{~~ moyenne ~> médiane ~~} figure au @tbl:durees{++, mesurée sur le dernier trimestre++}.

${FENCE}{.mermaid #fig:circuit caption="Le circuit d’une demande"}
flowchart LR
  A[Demande reçue] --> B{Complète ?}
  B -->|oui| C[Traitement]
  B -->|non| D[Relance du client]
  C --> E[Réponse envoyée]
${FENCE}

| Étape | Durée | Responsable |
|---|---:|---|
| Vérification | 1 j | Accueil |
| Traitement | 3 j | Service instructeur |
| Réponse | 1 j | Accueil |

: Durées par étape {#tbl:durees}

> [!IMPORTANT] Délai garanti
> Une demande complète reçoit sa réponse en {--sept--}{++cinq++} jours ouvrés au plus.

{==La relance automatique==}{>>À valider avec le service juridique avant l’ouverture.<<} part
au bout de deux jours sans réponse du client.
`,
};

/** The labels of the draw.io → Word page's example (drawio-example.mjs). */
export const drawioExample = {
  file: 'commande.drawio',
  pages: ['Traitement d’une commande', 'Système'],
  received: 'Commande reçue',
  inStock: 'En stock ?',
  yes: 'Oui',
  no: 'Non',
  ship: 'Expédier',
  supplier: 'Commander au fournisseur',
  invoice: 'Facture',
  browser: 'Navigateur',
  cloud: 'Cloud privé',
  web: 'Serveur web',
  orders: 'Commandes',
  mail: 'Courriel',
};
