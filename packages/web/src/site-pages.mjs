/**
 * The site's pages: one converter, several ways in. Each page is the same converter with its own heading,
 * example (examples.mjs), output format and questions, at its own address in English and in French, so a
 * search for "Mermaid to PowerPoint" lands on a page that does exactly that.
 *
 * scripts/build.mjs writes one HTML file per page and language from src/index.html; main.mjs reads the
 * page's id and language from <body data-page> and <html lang>. A page here promises only what its example
 * produces: scripts/check-examples.mjs converts every example in its page's format and fails otherwise.
 */

/** @typedef {'en' | 'fr'} Language */
/** @typedef {'docx' | 'pptx' | 'odt'} Format */
/**
 * @typedef {object} PageText
 * @property {string} title The <title> after "md2nativedocx: ", and the link-preview title.
 * @property {string} description The search-result snippet and link-preview description.
 * @property {string} titleLead The heading's first line.
 * @property {string} titleAccent The heading's coloured second line.
 * @property {string} tagline The paragraph under the heading.
 * @property {string} catalog The page's name in the list of conversions ("Mermaid → PowerPoint").
 * @property {string} catalogText One line under that name.
 * Any other key of i18n.mjs may follow, replaced on this page only: a page whose format is not Word says
 * what it gives in its own terms (the promises under the heading, "How it works").
 */
/**
 * @typedef {object} Page
 * @property {string} id Also the key of its example in EXAMPLES.
 * @property {Record<Language, string>} path Below the site's root, '' or ending with '/'.
 * @property {Format | null} format The format offered first; null lets the text decide (format-choice.mjs).
 * @property {string[]} faq Question keys, in order: `faq${key}Q` and `faq${key}A` in i18n.mjs.
 * @property {Record<Language, PageText>} text
 */

/** @type {Language[]} */
export const LANGUAGES = ['en', 'fr'];

/** @type {Page[]} */
export const PAGES = [
  {
    id: 'markdown-to-word',
    path: { en: '', fr: 'fr/' },
    format: null,
    faq: ['Native', 'Types', 'One', 'Private', 'Formats', 'Document'],
    text: {
      en: {
        title: 'Markdown to Word, Mermaid diagrams as editable shapes',
        description: 'Free Markdown to Word (.docx) converter that turns Mermaid and PlantUML diagrams into editable Word shapes, SmartArt and charts, not images. Runs entirely in your browser: nothing is sent anywhere.',
        titleLead: 'Markdown to Word,',
        titleAccent: 'diagrams included',
        tagline: 'Paste Markdown with Mermaid or PlantUML diagrams, get a Word document where every diagram is real, editable shapes, SmartArt or charts. Not pictures.',
        catalog: 'Markdown → Word',
        catalogText: 'A whole document, its diagrams as Word shapes, SmartArt and charts.',
      },
      fr: {
        title: 'Markdown vers Word, diagrammes Mermaid en formes modifiables',
        description: 'Convertisseur gratuit de Markdown vers Word (.docx) qui transforme les diagrammes Mermaid et PlantUML en formes Word, SmartArt et graphiques modifiables, pas en images. Tout se passe dans votre navigateur : rien n’est envoyé.',
        titleLead: 'Markdown vers Word,',
        titleAccent: 'diagrammes compris',
        tagline: 'Collez du Markdown avec des diagrammes Mermaid ou PlantUML, obtenez un document Word où chaque diagramme est fait de vraies formes, de SmartArt ou de graphiques modifiables. Pas d’images.',
        catalog: 'Markdown → Word',
        catalogText: 'Un document entier, ses diagrammes en formes Word, SmartArt et graphiques.',
      },
    },
  },
  {
    id: 'mermaid-to-word',
    path: { en: 'mermaid-to-word/', fr: 'fr/mermaid-vers-word/' },
    format: 'docx',
    faq: ['One', 'Paste', 'Native', 'Types', 'Private'],
    text: {
      en: {
        title: 'Mermaid to Word, as editable shapes instead of an image',
        description: 'Convert a Mermaid diagram to Word (.docx) as native shapes with attached arrows, SmartArt or Word charts, instead of a PNG. Or copy it straight into your document. Free, in your browser.',
        titleLead: 'Mermaid to Word,',
        titleAccent: 'as shapes you can edit',
        tagline: 'Paste a Mermaid diagram, get a Word document where every box is a real Word shape and every arrow stays attached. Or copy it straight into the document you are writing. Not a picture.',
        catalog: 'Mermaid → Word',
        catalogText: 'One diagram, downloaded as .docx or copied into your document.',
      },
      fr: {
        title: 'Mermaid vers Word, en formes modifiables plutôt qu’en image',
        description: 'Convertissez un diagramme Mermaid en Word (.docx) sous forme de formes natives aux flèches attachées, de SmartArt ou de graphiques Word, plutôt qu’en PNG. Ou copiez-le directement dans votre document. Gratuit, dans votre navigateur.',
        titleLead: 'Mermaid vers Word,',
        titleAccent: 'en formes modifiables',
        tagline: 'Collez un diagramme Mermaid, obtenez un document Word où chaque boîte est une vraie forme Word et chaque flèche reste attachée. Ou copiez-le directement dans le document que vous rédigez. Pas une image.',
        catalog: 'Mermaid → Word',
        catalogText: 'Un diagramme, téléchargé en .docx ou copié dans votre document.',
      },
    },
  },
  {
    id: 'plantuml-to-word',
    path: { en: 'plantuml-to-word/', fr: 'fr/plantuml-vers-word/' },
    format: 'docx',
    faq: ['PlantUml', 'PlantUmlTypes', 'Paste', 'Private'],
    text: {
      en: {
        title: 'PlantUML to Word, as editable shapes',
        description: 'Convert PlantUML sequence, class, state and activity diagrams to Word (.docx) as native, editable shapes. No Java, no PlantUML server: it runs in your browser.',
        titleLead: 'PlantUML to Word,',
        titleAccent: 'as shapes you can edit',
        tagline: 'Paste PlantUML sequence, class, state or activity diagrams, get a Word document where every element is an editable Word shape. No Java, no PlantUML server: it all runs in your browser.',
        catalog: 'PlantUML → Word',
        catalogText: 'Sequence, class, state and activity diagrams as Word shapes.',
      },
      fr: {
        title: 'PlantUML vers Word, en formes modifiables',
        description: 'Convertissez des diagrammes PlantUML de séquence, de classes, d’états et d’activité en Word (.docx), en formes natives modifiables. Ni Java ni serveur PlantUML : tout se passe dans votre navigateur.',
        titleLead: 'PlantUML vers Word,',
        titleAccent: 'en formes modifiables',
        tagline: 'Collez des diagrammes PlantUML de séquence, de classes, d’états ou d’activité, obtenez un document Word où chaque élément est une forme Word modifiable. Ni Java ni serveur PlantUML : tout se passe dans votre navigateur.',
        catalog: 'PlantUML → Word',
        catalogText: 'Séquence, classes, états et activité en formes Word.',
      },
    },
  },
  {
    id: 'mermaid-to-powerpoint',
    path: { en: 'mermaid-to-powerpoint/', fr: 'fr/mermaid-vers-powerpoint/' },
    format: 'pptx',
    faq: ['Slides', 'Types', 'Private'],
    text: {
      en: {
        title: 'Mermaid to PowerPoint, one editable slide per diagram',
        description: 'Turn Mermaid diagrams into a PowerPoint deck (.pptx): one slide per diagram, every box a shape you can retype, move and restyle. Free, in your browser, nothing sent anywhere.',
        titleLead: 'Mermaid to PowerPoint,',
        titleAccent: 'one slide per diagram',
        tagline: 'Paste Mermaid diagrams, get a PowerPoint deck with one slide per diagram, titled with the heading above it. Every box is a shape you can retype, move and restyle.',
        catalog: 'Mermaid → PowerPoint',
        catalogText: 'One editable slide per diagram.',
        how1Title: 'Write or paste diagrams',
        how1Text: 'Mermaid diagrams in ```mermaid blocks, each under a heading that becomes its slide’s title. Or open a .md or .mmd file.',
        proofShapes: 'Every box is a PowerPoint shape you can retype and move',
        proofSmartArt: 'One slide per diagram, titled with the heading above it',
        how2Text: 'Pandoc, the standard document converter, runs inside this page. The diagrams are drawn as native PowerPoint shapes, not as pictures.',
        how3Title: 'Edit everything in PowerPoint',
        how3Text: 'Click a box to retype it, move it or restyle it like any other PowerPoint shape.',
      },
      fr: {
        title: 'Mermaid vers PowerPoint, une diapositive modifiable par diagramme',
        description: 'Transformez des diagrammes Mermaid en présentation PowerPoint (.pptx) : une diapositive par diagramme, chaque boîte une forme que l’on retape, déplace et restyle. Gratuit, dans votre navigateur, rien n’est envoyé.',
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
    },
  },
  {
    id: 'markdown-to-libreoffice',
    path: { en: 'markdown-to-libreoffice/', fr: 'fr/markdown-vers-libreoffice/' },
    format: 'odt',
    faq: ['Odt', 'Document', 'Private'],
    text: {
      en: {
        title: 'Markdown to LibreOffice (.odt), flowcharts as native shapes',
        description: 'Convert Markdown to an OpenDocument text (.odt) for LibreOffice Writer, with Mermaid flowcharts drawn as native LibreOffice shapes and connectors. Free, in your browser.',
        titleLead: 'Markdown to LibreOffice,',
        titleAccent: 'flowcharts included',
        tagline: 'Paste Markdown, get an OpenDocument text (.odt) for LibreOffice Writer, where Mermaid flowcharts are native LibreOffice shapes with attached connectors.',
        catalog: 'Markdown → LibreOffice',
        catalogText: 'An .odt for Writer, flowcharts as LibreOffice shapes.',
        proofShapes: 'Every flowchart box is a LibreOffice shape you can retype and move',
        proofSmartArt: 'Headings, tables, lists and maths as an ordinary Writer document',
        how2Text: 'Pandoc, the standard document converter, runs inside this page. The flowcharts are drawn as native LibreOffice shapes, not as pictures.',
        how3Title: 'Edit everything in LibreOffice',
        how3Text: 'Click a box to retype it, drag it and its connectors follow; the rest is ordinary Writer text.',
      },
      fr: {
        title: 'Markdown vers LibreOffice (.odt), organigrammes en formes natives',
        description: 'Convertissez du Markdown en texte OpenDocument (.odt) pour LibreOffice Writer, avec les organigrammes Mermaid dessinés en formes et connecteurs LibreOffice natifs. Gratuit, dans votre navigateur.',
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
    },
  },
];

/**
 * The page with this id.
 * @param {string | undefined} id
 * @returns {Page}
 */
export function pageById(id) {
  return PAGES.find((page) => page.id === id) ?? /** @type {Page} */ (PAGES[0]);
}

/**
 * From a page at `path` back to the site's root: '' at the root, '../' one folder down, and so on.
 * @param {string} path
 */
export function rootFrom(path) {
  return '../'.repeat(path.split('/').length - 1);
}
