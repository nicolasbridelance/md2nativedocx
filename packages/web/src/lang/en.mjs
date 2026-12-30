/**
 * The site in English: the texts every page shares, each page's own (site-pages.mjs), each tool page's
 * (tools.mjs), the commitments page's (commitments.mjs) and each page's example. Every other language's
 * file has the same exports with the same keys
 * (test/site-pages.test.mjs checks it), so a translator works in one file. English is also what a
 * search engine reads first: the English pages never redirect (main.mjs).
 */

import { MERMAID_CONFORMANCE as C, MERMAID_CLEAN_PERCENT as P } from '../mermaid-conformance.mjs';

export const messages = {
  lang: 'en',
  eyebrow: 'Free and open source (CC0) · converted on your own computer',
  proofShapes: 'Every box is a Word shape you can retype and move',
  proofSmartArt: 'SmartArt and Word charts with editable data',
  // The drawing beside the heading: a flowchart's three boxes, and their Mermaid source.
  heroDraft: 'Draft',
  heroReview: 'Review',
  heroPublish: 'Publish',
  // The link-preview image's description.
  ogImageAlt: 'Mermaid code turned into a Word page whose flowchart boxes are editable shapes',
  navGithub: 'GitHub',
  // The first link of every page, shown when it gets the keyboard's focus: past the menu, to the page's own content.
  skipToContent: 'Skip to content',
  privacy: 'Your text stays on your computer. Check it: once the page has loaded, turn off your network. It still converts.',
  languageMenu: 'Language',
  editorLabel: 'Your Markdown',
  openFile: 'Open a .md, .docx or .drawio file',
  loadExample: 'Load an example',
  clear: 'Clear',
  dropHint: 'Drop a Markdown file here, with its pictures or its folder, a Word file or a draw.io file',
  // The pictures the Markdown names (pictures.mjs). `names` is a list of file names.
  picturesMissing: (n, names) => (n === 1 ? `Picture missing: ${names}. Drop it on the editor, or add it here. It stays in your browser.` : `${n} pictures missing: ${names}. Drop them on the editor, or their folder, or add them here. They stay in your browser.`),
  picturesHere: (n) => (n === 1 ? '1 picture added. It stays in your browser.' : `${n} pictures added. They stay in your browser.`),
  picturesRefused: (names) => `Not added: ${names}. Pictures must be PNG, JPEG, GIF, WebP or BMP, 20 MB at most each and 100 MB in all.`,
  picturesAdd: 'Add pictures',
  placeholder: '# Title\n\nWrite or paste Markdown here, with ```mermaid diagrams… or paste content copied from Word, Excel or PowerPoint.',
  exampleText: 'Example: replace it with your own text.',
  loadedFrom: (name) => `From ${name}`,
  charCount: (n) => `${n.toLocaleString('en')} characters`,
  // A Word document opened or dropped: read into Markdown, here in the browser (ADR 0014 §B).
  docxChoose: 'Open a Word document (.docx), or drop it here: you get its content as Markdown, to copy or download.',
  docxChooseButton: 'Choose a Word document',
  docxBack: 'I have Markdown to convert',
  docxReading: (name) => `Reading ${name} as Markdown…`,
  docxDone: (name) => `${name} is now Markdown, in the editor above. Nothing left your browser.`,
  docxSave: 'Download the Markdown (.md)',
  docxZip: (n) => (n === 1 ? 'Download the Markdown and its picture (.zip)' : `Download the Markdown and its ${n} pictures (.zip)`),
  docxTooLarge: (limit) => `This document is more than ${limit} MB once decompressed: reading it may slow the page down for a while.`,
  docxOpenAnyway: 'Open it anyway',
  docxTooLargeNever: (limit) => `This document is more than ${limit} MB once decompressed, which this page never reads.`,
  docxUnreadable: 'This file cannot be read as a Word document:',
  docxFailed: 'The Word document could not be read:',
  // A draw.io file opened or dropped (ADR 0017): it becomes a Word or LibreOffice document, the editor is not touched.
  drawioReady: (name) => `${name} is a draw.io file: each page becomes shapes you can edit, with their arrows attached. The text in the editor stays as it is.`,
  drawioFailed: 'The draw.io file could not be converted:',
  // The draw.io → Word page: a file to choose, in place of the editor.
  drawioChoose: 'Choose a .drawio file, or drop it here: each of its pages becomes shapes you can edit, in Word or LibreOffice.',
  drawioChooseButton: 'Choose a draw.io file',
  drawioTry: 'Try with an example',
  drawioChosen: (name) => `${name} is ready: each page becomes shapes you can edit, with their arrows attached.`,
  drawioOnly: (name) => `${name} is not a .drawio file. In draw.io, save your diagram as .drawio, then choose that file.`,
  pasteReading: 'Pasted as plain text. Its formatting is on its way, as Markdown…',
  pasteDone: 'The pasted content is now Markdown. Undo (Ctrl+Z) brings the plain text back.',
  pasteChanged: 'The pasted content stays plain text: it was edited before the conversion ended. Paste it again to get Markdown.',
  pasteFailed: 'The pasted content stays plain text:',
  pastePicture: 'The clipboard holds only a picture. In PowerPoint or Excel, select the text or the cells themselves, then copy.',
  pasteOpenFile: 'Word puts only a picture of these objects on the clipboard. To get the pictures, SmartArt and charts, open the .docx file here.',
  viewLabel: 'View',
  viewMarkdown: 'Markdown',
  viewSplit: 'Side by side',
  viewPreview: 'Word preview',
  previewTitle: 'Preview of the Word document',
  previewWaiting: 'The preview appears as soon as the engine is ready.',
  previewEngineDownload: (percent) => `The engine is on its way: ${percent}%`,
  previewEngineCache: (percent) => `Loading the engine from your browser: ${percent}%`,
  previewSpeed: (speed) => `Your connection: ${speed} MB/s`,
  previewTimeLeft: (left) => `about ${left} left`,
  previewEmpty: 'Write some Markdown: the Word document appears here as you type.',
  previewFailed: (message) => `No preview: ${message}`,
  previewNote: 'A preview of the content: Word lays out the pages, and draws some SmartArt graphics again itself (cycles, timelines).',

  engineTitle: 'Conversion engine',
  engineWhy: 'Why wait?',
  engineWhyText: (mb, version) =>
    `The document is converted by Pandoc ${version}, the standard document converter, running here in your browser rather than on a server: that is how your text stays with you. Its engine is a ${mb} MB file (about a quarter of that to download). Your browser keeps it, so next time the page is ready almost at once.`,
  engineIdle: 'Not loaded yet.',
  engineSaveData: 'Your browser asks to save data, so the engine (about 17 MB) was not downloaded automatically.',
  engineLoadNow: 'Download the engine',
  engineDownload: (percent, wire) =>
    `Downloading the engine: ${percent}%${wire ? ` (${wire.done} of ${wire.total} MB)` : ''}. Only this once.`,
  engineCache: 'Loading the engine from your browser’s storage…',
  engineVerify: 'Checking that the engine file is the published one…',
  engineCompile: 'Preparing the engine (a few seconds, once per visit)…',
  engineReady: (seconds) => `Ready (${seconds} s). A conversion now takes a few seconds at most.`,
  engineUnsupported: 'This browser is too old to run the converter. Use a recent version of Chrome, Edge, Firefox or Safari.',
  engineNetwork: 'The engine could not be downloaded. Check your connection, then retry.',
  engineIntegrity: 'The engine file did not match its published fingerprint, so it was not run. Retry; if it happens again, please report it.',
  engineInternal: 'The engine could not start.',
  retry: 'Retry',

  optionsTitle: 'Options',
  optSmartArt: 'SmartArt',
  optSmartArtHint: 'Processes, cycles, trees, mind maps and timelines become SmartArt you can restyle in Word.',
  optCharts: 'Word charts',
  optChartsHint: 'Pie, bar, line and radar charts become Word charts with editable data.',
  optSource: 'Diagram text kept in the file',
  optSourceHint: 'Each diagram\'s Mermaid or PlantUML text travels unseen in the .docx, so the Word add-in and the way back to Markdown read it as it was written. It may say more than the drawing (a %% comment).',
  optToc: 'Table of contents',
  optTocHint: 'Word fills it in when the document is opened.',
  optLang: 'Document language',
  optLangHint: (tag) => `Word checks spelling and grammar in it. Empty: your browser’s, ${tag}. A lang: in the Markdown wins.`,
  optLangInvalid: (tag) => `Not a language tag such as fr-FR or en-GB: your browser’s, ${tag}, is used.`,

  downloadAs: { docx: 'Download as Word (.docx)', pptx: 'Download as PowerPoint (.pptx)', odt: 'Download as LibreOffice (.odt)', drawio: 'Download as draw.io (.drawio)', pdf: 'Save as PDF' },
  downloadAgain: 'Download again',
  formatLegend: 'Choose what to make',
  formatSuggested: 'PowerPoint is suggested because this text holds only diagrams. Choose Word for a document.',
  formatNote: {
    docx: '',
    pptx: 'The whole document: each ## heading starts a slide, long text goes on to the next one, diagrams become shapes. Text that holds only diagrams gives one slide per diagram.',
    odt: 'For LibreOffice Writer. Flowcharts are drawn as shapes; the other diagram types are not drawn yet.',
    drawio: 'One draw.io page per diagram, named after the heading above it. Flowcharts, class, state, ER and sequence diagrams are drawn; the other types become a note. The text around the diagrams is left out.',
    pdf: 'The document as the preview shows it, through your browser’s print window: choose “Save as PDF”. Diagrams stay sharp at any size.',
  },
  preparingQueued: 'The document will be prepared as soon as the engine is ready…',
  preparing: 'Preparing the document…',
  emptyInput: 'There is nothing to download yet: write or paste some Markdown first.',
  downloadShortcut: 'Shortcut: Ctrl+Enter (⌘+Enter on a Mac)',

  videoTitle: 'See it in Word',
  videoText: 'In 18 seconds, without sound: a Mermaid diagram opens in Word as shapes. One box is selected, its text is changed, then it is moved, and its two arrows follow it. The gestures are played by a script in the real Word.',
  howTitle: 'How it works',
  how1Title: 'Write or paste Markdown',
  how1Text: 'Headings, tables, lists, code, maths, and diagrams in ```mermaid or ```plantuml blocks. Or open a file: Markdown (.md, Quarto .qmd, R Markdown .Rmd), or one Mermaid (.mmd) or PlantUML (.puml) diagram.',
  how2Title: 'Converted in your browser',
  how2Text: 'Pandoc, the standard document converter, runs inside this page. The diagrams are drawn as native Word objects, not as pictures.',
  how3Title: 'Edit everything in Word',
  how3Text: 'Click a box to retype it, drag it and its arrows follow, restyle a SmartArt, change a chart’s figures with Edit Data.',

  faqTitle: 'Questions',
  faqNativeQ: 'Can Mermaid diagrams become editable shapes in Word, rather than images?',
  faqNativeA: 'Yes, that is what this converter is for. Most Markdown to Word converters, and Pandoc with a Mermaid filter, insert each diagram as a PNG or SVG picture. Here every box is a Word shape you can retype, move or recolour, and its arrows are connectors that stay attached when the box moves. Processes, cycles, org charts and mind maps become SmartArt; pie, bar, line and radar charts become Word charts with Edit Data.',
  faqEditQ: 'How do I get an editable Mermaid diagram in Word?',
  faqEditA: 'Paste the Mermaid code above, then download the .docx, or press Copy for Word and paste into your document. Each box of a flowchart is a Word shape: click it to change its text, drag it, recolour it, and its arrows stay attached. Processes, cycles, org charts and mind maps become SmartArt; pie, bar, line and radar charts become Word charts with Edit Data. Nothing to install, no account.',
  faqWaysQ: 'Image, drawing tool or Word shapes: which way should I choose?',
  faqWaysA: 'An image (PNG or SVG) suits a diagram nobody will change: to correct a word, you usually go back to the code and export again. Redrawing it in a drawing tool gives you full control of the layout, with one more tool and one more file to keep. Word shapes suit a document that others will review or complete: they edit the diagram in Word itself. The downloaded .docx also keeps the Mermaid source, for the way back to Markdown.',
  faqTypesQ: 'Which diagram types are supported?',
  faqTypesA: 'All 32 Mermaid diagram types, among them flowchart, sequence, class, state, entity-relationship, Gantt, pie, mind map, timeline, C4, git graph, kanban and XY chart. PlantUML sequence, mind map, WBS, Gantt, EBNF, JSON, class, object, entity-relationship, state, activity, use case, component and deployment diagrams too.',
  faqOneQ: 'I only have one Mermaid diagram. Can I convert just that?',
  faqOneA: 'Yes. Paste the Mermaid code alone, with or without its ```mermaid fence, or open a .mmd file (a .puml one for PlantUML). You get a Word document holding that diagram; Copy for Word puts it on the clipboard instead, to paste into a document you already have.',
  faqPrivateQ: 'Is my document sent to a server?',
  faqPrivateA: 'No. The page downloads Pandoc and the diagram engine once, then converts on your computer. Your text never leaves the browser, which you can check in its developer tools: the page is not allowed to contact any other site.',
  faqOpenQ: 'Is it open source, and can I use it at work?',
  faqOpenA: 'Yes to both. All the code is on GitHub, in the public domain (CC0): use it, change it and share it, for commercial work too, without asking or paying. There is no account, no watermark on your pages and no visit counter. The file carries the project’s signature, the same for everyone, which says nothing about you. The conversion runs on your own computer, on this site as in the VS Code extension and on the command line.',
  faqFormatsQ: 'Can I get PowerPoint or LibreOffice instead of Word?',
  faqFormatsA: 'Yes. PowerPoint (.pptx) turns the whole document into slides, one per ## heading, its diagrams made of editable shapes. LibreOffice (.odt) draws flowcharts as native LibreOffice shapes; the other diagram types are not drawn there yet. draw.io (.drawio) gives one page per diagram, in draw.io’s own shapes.',
  faqDocumentQ: 'Does the rest of the document convert properly?',
  faqDocumentA: 'Yes, Pandoc converts it: headings as Word heading styles, tables, lists, footnotes, code, and LaTeX maths as Word equations. The VS Code extension and the command line also apply your company’s Word template and page setup.',

  faqPasteQ: 'How do I put the diagram into a document I already have?',
  faqPasteA: 'Press Copy for Word and paste with Ctrl+V: the boxes and arrows arrive as Word shapes in a drawing canvas, still editable. SmartArt and charts arrive as shapes too; to keep them as SmartArt and charts, open the downloaded file and copy the diagram from there.',
  faqPlantUmlQ: 'Do I need Java or a PlantUML server?',
  faqPlantUmlA: 'No. md2nativedocx reads the PlantUML text with its own code and draws the diagram itself: PlantUML is never run and nothing is sent anywhere. An !include is not followed; the page tells you instead.',
  faqPlantUmlTypesQ: 'Which PlantUML diagrams are supported?',
  faqPlantUmlTypesA: 'Sequence, mind map, WBS, Gantt, EBNF, JSON, class, object, entity-relationship, state, activity, use case, component and deployment diagrams, drawn as Word shapes you can retype and move. The other PlantUML diagram types are not drawn yet. Mermaid diagrams can sit in the same document.',
  faqSlidesQ: 'What goes on each slide?',
  faqSlidesA: 'The part of your document under one ## heading: its text, lists and tables, with its diagrams as PowerPoint shapes. What does not fit goes on to the next slide, never cut off. Text that holds only diagrams gives one diagram per slide, titled with the heading just above it.',
  faqOdtQ: 'Which diagrams are drawn in LibreOffice?',
  faqOdtA: 'Flowcharts, as native LibreOffice shapes whose connectors stay attached when a box moves. The other Mermaid diagram types are not drawn in .odt yet: each is left as a note. The rest of the document (headings, tables, lists, maths) converts as usual.',
  faqPdfQ: 'How do I get a PDF, and are the diagrams sharp?',
  faqPdfA: 'Click Save as PDF: your browser’s print window opens on the document alone, and you choose “Save as PDF” as the destination. The text stays selectable and the diagrams are drawn as vector graphics, so they stay sharp at any zoom. Nothing is uploaded: your own browser makes the PDF.',
  faqDrawioQ: 'Can a draw.io diagram become editable shapes in Word, rather than an image?',
  faqDrawioA: 'Yes, that is what this page does. Exported as an image, a diagram can no longer be corrected in Word. Here every box becomes a Word shape you can retype, move or recolour, and its arrows are connectors that stay attached when the box moves. You do not need draw.io to convert the file, and your readers do not need it to edit the result.',
  faqDrawioKeptQ: 'What is kept from my draw.io file?',
  faqDrawioKeptA: 'Shapes, their position, colours, lines and rotation, swimlanes and tables, connectors with their bends and arrowheads, and text with its bold, italic, underline and colour. Font sizes and typefaces are not carried over. Specialised icons (cloud providers, BPMN, logic gates) become plain shapes with their text; pictures and links are left out. The page lists what it changed after each conversion.',
  faqDrawioPagesQ: 'My file has several pages. What happens to them?',
  faqDrawioPagesA: 'They all go into the same document, one after another, each under a heading with the page’s name. A page wider than the paper is scaled down to fit, and a note warns you if its text becomes too small to read.',
  faqDrawioIntoQ: 'How do I put the diagram into a document I already have?',
  faqDrawioIntoA: 'Download the Word file and open it, click the edge of the drawing to select it, copy it, then paste it into your document. It stays made of shapes you can edit.',
  catalogTitle: 'Other conversions',

  elsewhereTitle: 'Also where you already work',
  getItOn: 'Get it on',
  comingSoonTo: 'Coming soon to',
  featuresTitle: 'What it does',
  toolOthersTitle: 'Other ways to use md2nativedocx',
  converterTile: 'In your browser',
  converterTileText: 'Convert right here, nothing to install, nothing sent anywhere.',
  followGithub: 'Follow it on GitHub',

  stepsTitle: 'Conversion',
  stepWait: 'Waiting for the engine',
  stepWaitDownload: (percent) => `Waiting for the engine (downloaded ${percent} %)`,
  stepWaitPrepare: 'Waiting for the engine (being prepared)',
  stepRead: 'Reading the Markdown',
  stepDiagrams: (done, total) => (total === undefined ? 'Drawing the diagrams' : total === 0 ? 'No diagram in this document' : `Drawing the diagrams (${done} of ${total})`),
  stepWrite: { docx: 'Writing the Word document', pptx: 'Putting the slides together', odt: 'Writing the LibreOffice document', drawio: 'Drawing the draw.io pages' },
  stepFinish: { docx: 'Adding SmartArt and charts, final checks', pptx: 'Final checks', odt: 'Final checks', drawio: 'Final checks' },
  done: (seconds, diagrams) => `Done in ${seconds} s${diagrams ? `, ${diagrams} diagram${diagrams > 1 ? 's' : ''}` : ''}.`,
  downloaded: (name) => `Downloaded: ${name}`,
  /** The file's name when the text gives none (file-name.mjs). */
  untitled: 'Document',
  openIn: {
    docx: 'Open it in Word: click a box to retype it, drag it and its arrows follow.',
    pptx: 'Open it in PowerPoint: every box is a shape you can retype, move and restyle.',
    odt: 'Open it in LibreOffice Writer: click a box to retype it, drag it and its arrows follow.',
    drawio: 'Open it in draw.io (the application, or app.diagrams.net): move a shape and its arrows follow.',
  },
  copyForWord: 'Copy for Word',
  printDocument: 'Print',
  printFailed: 'The preview could not be drawn, so there is nothing to print yet. Try again once the engine is ready.',
  copyHint: 'Then paste it into a document you already have (Ctrl+V). Text, tables and diagram shapes stay editable; SmartArt and charts arrive as shapes.',
  copied: 'Copied. Paste it into your Word document with Ctrl+V (⌘+V on a Mac).',
  copyRefused: (reason) => `The browser did not allow the copy (${reason}). Use the download instead.`,
  copyFreeFormLinks: 'Links with several bends are pasted as free-form lines: they do not follow their boxes. In the downloaded document, they do.',
  intoExisting: 'To keep SmartArt and charts too: download the document, open it, press Ctrl+A then Ctrl+C, and paste into your document.',
  warningsTitle: (n) => `${n} note${n > 1 ? 's' : ''} about this conversion`,
  failed: 'The conversion failed:',
  feedbackQuestion: 'Is the result right?',
  feedbackGood: '👍 Yes',
  feedbackBad: '👎 No',
  feedbackProblem: 'Report a problem',
  feedbackHint: 'Each one opens a GitHub issue that you read, edit and send yourself (GitHub account needed). It lists the diagram types, the notes above and the versions; your document is not included.',
  /** In the issue GitHub opens (feedback-report.mjs): the person reads it there, in their language. */
  feedbackComment: 'What did you expect, and what did you get? A small Markdown sample that shows it helps most, if you can share it.',
  feedbackNotesCaution: 'The notes below can quote your document (a label, an image path): remove anything you do not want public before sending.',

  footerPandoc: (version) => `Converter: Pandoc ${version} (GPL-2.0-or-later).`,
  footerNotices: 'Third-party notices',
  footerLicense: 'License',
  footerSource: 'Source code',
  footerProject: 'md2nativedocx on GitHub (public domain, CC0)',
  footerCommitments: 'Our commitments',
  footerEnterprise: 'Enterprise',
  commitmentsOthersTitle: 'Where to use md2nativedocx',
  footerPrivacy: 'Privacy',
  footerTerms: 'Terms of use',
  footerSupport: 'Support',
  footerLegal: 'Legal notice',
  // {studio} is the link to the studio's site.
  footerMadeBy: 'Made by {studio}, an independent studio in Versailles, France',
  updatedOn: (date) => `Last updated: ${date}`,
};

/** Each page's own text (site-pages.mjs, PageText). */
export const pageText = {
  'markdown-to-word': {
    title: 'Open-source Markdown to Word, with editable Mermaid diagrams',
    description: 'Free, open-source Markdown to Word (.docx) converter: Mermaid and PlantUML diagrams become editable Word shapes, not images. In your browser, nothing sent.',
    titleLead: 'The same document,',
    titleAccent: 'in Markdown and in Word',
    tagline: 'Write in Markdown, share in Word, come back to Markdown. Tables, equations, tracked changes and Mermaid or PlantUML diagrams stay editable, both ways.',
    catalog: 'Markdown → Word',
    catalogText: 'A whole document, its diagrams as Word shapes, SmartArt and charts.',
  },
  'mermaid-to-word': {
    title: 'Mermaid to Word, open source, as native editable shapes',
    description: 'Free, open-source Mermaid to Word converter: editable shapes, SmartArt or charts, not images. Download a .docx or copy into Word. Runs in your browser.',
    titleLead: 'Mermaid to Word,',
    titleAccent: 'as shapes you can edit',
    tagline: 'Paste your Mermaid code and get an editable diagram in Word, not an image. In desktop Word, rename a step and drag it to one side. Watch the arrows follow.',
    catalog: 'Mermaid → Word',
    catalogText: 'One diagram, downloaded as .docx or copied into your document.',
  },
  'plantuml-to-word': {
    title: 'PlantUML to Word, as editable shapes',
    description: 'Free PlantUML to Word converter: sequence, class, activity, state and other diagrams as editable shapes. No Java, no server: it runs in your browser.',
    titleLead: 'PlantUML to Word,',
    titleAccent: 'as shapes you can edit',
    tagline: 'Paste PlantUML sequence, mind map, WBS, Gantt, EBNF, JSON, class, object, entity-relationship, state, activity, use case, component or deployment diagrams, or open a .puml file, get a Word document where every element is an editable Word shape. No Java, no PlantUML server: it all runs in your browser.',
    catalog: 'PlantUML → Word',
    catalogText: 'Sequence, class, state, activity, use case, component and deployment diagrams as Word shapes.',
  },
  'drawio-to-word': {
    title: 'draw.io to Word, as editable shapes',
    description: 'Free draw.io (diagrams.net) to Word converter: each page of a .drawio file becomes editable Word shapes with attached arrows. Runs in your browser.',
    titleLead: 'draw.io to Word,',
    titleAccent: 'as shapes you can edit',
    tagline: 'Open a .drawio file and download a Word document. In Word, retype a box and drag it: its arrows follow. No image, and no need for draw.io.',
    catalog: 'draw.io → Word',
    catalogText: 'Each page of a .drawio file as Word or LibreOffice shapes.',
    proofSmartArt: 'Colours, bends and arrowheads kept, every page in one document',
    privacy: 'Your file stays on your computer. Check it: once the engine is ready, turn off your network. It still converts.',
    how1Title: 'Choose your .drawio file',
    how1Text: 'Drop it on this page or choose it on your computer. No file at hand? Try the example.',
    how2Text: 'The page reads the draw.io file itself and draws each shape as a native Word shape, not as a picture. Pandoc, the standard document converter, then writes the document.',
    how3Text: 'Click a box to retype it, drag it and its arrows follow, change its colour like any other Word shape.',
  },
  'mermaid-to-powerpoint': {
    title: 'Mermaid to PowerPoint, one editable slide per diagram',
    description: 'Turn Mermaid diagrams into a PowerPoint deck (.pptx): one slide per diagram, every box a shape you can edit. Free, in your browser, nothing sent.',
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
  'markdown-to-libreoffice': {
    title: 'Markdown to LibreOffice (.odt), flowcharts as native shapes',
    description: 'Free Markdown to LibreOffice Writer (.odt) converter: Mermaid flowcharts become native shapes and connectors. It runs in your browser, nothing sent.',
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
  'markdown-to-pdf': {
    title: 'Markdown to PDF, diagrams drawn as sharp vector graphics',
    description: 'Free Markdown to PDF converter: Mermaid and PlantUML diagrams drawn as sharp vector graphics, with selectable text. In your browser, nothing sent.',
    titleLead: 'Markdown to PDF,',
    titleAccent: 'diagrams included',
    tagline: 'Paste Markdown, get a PDF through your browser’s print window: headings, tables, lists and maths, and Mermaid and PlantUML diagrams drawn as vector graphics you can zoom into.',
    catalog: 'Markdown → PDF',
    catalogText: 'A PDF with sharp diagrams and selectable text.',
    proofShapes: 'Diagrams stay sharp at any zoom, never blurry pictures',
    proofSmartArt: 'Selectable text, headings, tables, lists and maths',
    how2Text: 'Pandoc, the standard document converter, runs inside this page and draws the document you see in the preview.',
    how3Title: 'Save it as a PDF',
    how3Text: 'Click Save as PDF, then choose “Save as PDF” as the destination in your browser’s print window. Page size and margins are yours to set there.',
  },
};

/** Each tool page’s own text (tools.mjs, ToolText). */
export const toolText = {
  'vscode-extension': {
    title: 'VS Code extension: Markdown to Word, diagrams editable',
    description: 'Free VS Code extension: export Markdown to Word, PDF, PowerPoint or LibreOffice, Mermaid and PlantUML diagrams editable in Word. Also on Open VSX.',
    titleLead: 'Export to Word',
    titleAccent: 'without leaving VS Code',
    tagline: 'One click turns the Markdown you are editing into a complete Word document, its diagrams as shapes, SmartArt and charts your readers can edit. For VS Code, and through Open VSX for VSCodium, Cursor and Windsurf.',
    catalog: 'VS Code extension',
    catalogText: 'Export the Markdown you are editing in one click. Also on Open VSX.',
    imageAlt: 'A Markdown file in VS Code with three diagrams; above each one, a line says what it becomes in Word: SmartArt, Word shapes or a Word chart',
    features: [
      { title: 'One click, from where you are', text: 'Export to Word at the top of every Markdown file, in the status bar and in the file list’s right-click menu, several files at once.' },
      { title: 'Know what each diagram becomes', text: 'Above each diagram, a line says whether it will be SmartArt, a Word chart or Word shapes, and why. Hover it for the details.' },
      { title: 'Your company’s look', text: 'Your Word template, page size, margins, fonts, page numbers and a table of contents: the document comes out ready to hand over.' },
      { title: 'PowerPoint, LibreOffice, one diagram', text: 'The whole document as slides, an .odt for LibreOffice, or a single diagram; Copy for Word puts it on the clipboard.' },
    ],
    stepsTitle: 'Install it',
    steps: [
      'In VS Code, install md2nativedocx from the VS Code Marketplace; in VSCodium, Cursor or Windsurf, from Open VSX. If your computer reaches neither, download the .vsix from GitHub and choose Install from VSIX in the Extensions view.',
      'Open a Markdown file and click Export to Word at the top of it.',
      'On the first export, if Pandoc is not installed, the extension downloads its official release once and checks its fingerprint.',
    ],
  },
  'obsidian-plugin': {
    title: 'Obsidian plugin: notes to Word, diagrams as editable shapes',
    description: 'Free, open-source Obsidian plugin: export a note to Word (.docx) or LibreOffice, with embeds, callouts, images and editable diagrams. Nothing sent.',
    titleLead: 'Your notes in Word,',
    titleAccent: 'diagrams included',
    tagline: 'One command turns an Obsidian note into a Word document you can hand over: its embedded notes and images in place, its callouts as coloured boxes, its diagrams as shapes your readers can edit.',
    catalog: 'Obsidian plugin',
    catalogText: 'Export a note to Word or LibreOffice.',
    badge: 'Obsidian',
    features: [
      { title: 'Obsidian’s own Markdown', text: 'Embedded notes, sections and images are put in their place, callouts become coloured boxes, highlights stay highlighted, and %% comments %% are left out.' },
      { title: 'Diagrams people can edit', text: 'Mermaid and PlantUML blocks become Word shapes, SmartArt or charts: click a box to retype it, move it and its arrows follow.' },
      { title: 'Your notes stay with you', text: 'The conversion runs on your computer. The plugin uses the network once, to download its conversion engine, and asks you first.' },
      { title: 'Nothing lost without a word', text: 'When something could not go into the document, a list says what and why. An existing file is never replaced without asking.' },
    ],
    stepsTitle: 'Install it',
    steps: [
      'In Obsidian on a computer, open Settings, Community plugins, Browse, and search for md2nativedocx; install it and enable it.',
      'Right-click a note and choose Export to Word (.docx), or use the command palette, which also offers .odt for LibreOffice.',
      'On the first export, accept the download of the conversion engine (about 64 MB, once). The document is written next to the note.',
    ],
  },
  'word-add-in': {
    title: 'Word add-in: Markdown to Word and back, diagrams editable',
    description: 'Free Microsoft Word add-in: paste Markdown or open a .md file, with Mermaid and PlantUML as editable shapes, and copy Word back as Markdown.',
    titleLead: 'Markdown in Word,',
    titleAccent: 'in one paste',
    tagline: 'Copy Markdown from anywhere, an AI assistant’s answer or a README, and paste it into your Word document: headings, tables and lists as Word styles, diagrams as shapes, SmartArt and charts you can edit.',
    catalog: 'Word add-in',
    catalogText: 'Paste Markdown straight into Word.',
    badge: 'Word',
    status: 'Not in Microsoft’s add-in store yet: install it from its manifest, the file just below.',
    artHome: 'Home',
    artPaste: 'Paste Markdown',
    artFile: '.md file',
    artSettings: 'Settings',
    features: [
      { title: 'Paste Markdown', text: 'Click Paste Markdown on the Home tab: the Markdown you copied arrives at the cursor, converted, its diagrams drawn.' },
      { title: 'Copy as Markdown', text: 'Select part of the document and click Copy as Markdown, or right-click it: you get Markdown, and the diagrams the add-in drew come back as Mermaid.' },
      { title: 'Open, insert or save a .md file', text: 'As a new Word document, at the cursor in the document you are writing, or the whole document saved as Markdown.' },
      { title: 'Diagrams you can edit', text: 'Shapes with attached arrows, SmartArt and Word charts with Edit Data, as with the converter on this site.' },
      { title: 'Markdown beside the page', text: 'The whole document as Markdown in the pane, following the cursor: click a line to reach its paragraph.' },
      { title: 'Nothing leaves Word', text: 'Pandoc runs inside the add-in itself: your text is never sent anywhere.' },
    ],
    stepsTitle: 'Install it',
    steps: [
      'Download the manifest with the manifest.xml button at the top of this page: the small file that tells Word where the add-in lives.',
      'Word on the web: Home > Add-ins > More Settings, then Upload My Add-in, and choose the manifest. Your browser keeps it until its data is cleared.',
      'Word on Mac (16.61 or later): in Finder, press Cmd+Shift+G and go to ~/Library/Containers/com.microsoft.Word/Data/Documents/wef (create the wef folder if it is missing), copy the manifest into it, restart Word, then choose Home > Add-ins > md2nativedocx.',
      'Word on Windows (version 2205 or later): run the PowerShell lines below, which download the manifest and register it for your Windows account only; restart Word, then choose Home > Add-ins > md2nativedocx, again at each start of Word if the Markdown group is not there.',
      'For a whole organization: a Microsoft 365 administrator deploys it once from the admin center (Settings > Integrated apps > Add-ins > Deploy Add-in) with the manifest’s address, https://md2nativedocx.com/word/manifest.xml. It appears in everyone’s Word within 24 to 72 hours, with nothing to install.',
    ],
  },
  'mcp-server': {
    title: 'MCP server for Word documents, with editable diagrams',
    description: 'Free MCP server for Claude, Cursor, VS Code and any MCP client: your AI assistant writes a Word document (.docx) with editable diagrams, on your computer.',
    titleLead: 'From a conversation',
    titleAccent: 'to a Word document',
    tagline: 'Ask your AI assistant for a report, a specification or a procedure as a Word file: it writes the Markdown, calls md2nativedocx and hands you a .docx whose diagrams are shapes, SmartArt and charts you can edit.',
    catalog: 'MCP server',
    catalogText: 'Let an AI assistant hand you a finished Word document from a conversation.',
    artAsk: 'Make it a Word document, please',
    features: [
      { title: 'The whole document in one call', text: 'The assistant sends its Markdown once; the .docx comes back with headings, tables, lists and every diagram, ready to hand over.' },
      { title: 'Warnings it can act on', text: 'Each warning names the diagram and its line in the Markdown, so the assistant corrects that block and converts again on its own.' },
      { title: 'Safe to leave on', text: 'It reads no image, file or web address named in the text, writes only .docx files inside its folder, never overwrites one, and stops any call that runs too long.' },
      { title: 'Any MCP client', text: 'Claude Desktop, Claude Code, Cursor, VS Code, Windsurf and others: it is a standard MCP server, run on your computer with Node.js.' },
    ],
    stepsTitle: 'Set it up',
    steps: [
      'Install Node.js and Pandoc (pandoc.org) if they are not on your computer yet: the server writes the document with Pandoc.',
      'Add the server to your assistant’s MCP settings, as below.',
      'Ask for a Word document. The file is written in the folder the server runs in, or in the one named by MD2NATIVEDOCX_MCP_ROOT.',
    ],
  },
  'command-line': {
    title: 'Markdown to Word from the command line, a script or CI',
    description: 'Free command line for Windows, macOS and Linux: npx @md2nativedocx/cli turns Markdown into .docx, .odt or .pptx, with editable diagrams. For scripts and CI.',
    titleLead: 'Markdown to Word',
    titleAccent: 'in one command',
    tagline: 'Convert from a terminal, a build script or a CI pipeline: the same Word document as the VS Code extension, with your template, a table of contents and the diagrams as shapes, SmartArt and charts your readers can edit.',
    catalog: 'Command line',
    catalogText: 'npx @md2nativedocx/cli report.md, for scripts, Git hooks and CI.',
    features: [
      { title: 'Your company’s template', text: '--reference-doc takes your Word template, its styles, page, headers and footers; --toc adds a table of contents.' },
      { title: 'Word, LibreOffice, PowerPoint', text: 'The output’s extension picks the format: a .docx, an .odt for LibreOffice, or a .pptx with the whole document as slides.' },
      { title: 'Made for CI', text: 'Exit codes a pipeline can test, and a .log next to the document that lists each warning with its diagram and its line in the Markdown.' },
      { title: 'Safe on Markdown you did not write', text: 'With --sandbox, Pandoc reads no image, file, web address or network share the text names.' },
    ],
    stepsTitle: 'Install it',
    steps: [
      'Install Node.js 18 or later and Pandoc (pandoc.org) if they are not on your computer yet.',
      'Run one of the commands below in the folder of your Markdown file: npx fetches the command line the first time.',
      'In a project, pin it instead: npm install --save-dev --save-exact @md2nativedocx/cli, then md2nativedocx report.md -o report.docx.',
    ],
  },
  skill: {
    title: 'Skill for AI agents: Markdown to Word, diagrams editable',
    description: 'Free skill for Claude, ChatGPT, Codex, Cursor and other AI agents: your agent writes Word documents (.docx) with editable Mermaid and PlantUML diagrams.',
    titleLead: 'Teach your agent',
    titleAccent: 'to write Word documents',
    tagline: 'Install the skill once. When you ask your coding agent for a report, a specification or a procedure as a Word file, it writes the Markdown, runs md2nativedocx, fixes the diagrams the warnings point at and hands you the .docx.',
    catalog: 'Skill for AI agents',
    catalogText: 'Claude, ChatGPT, Codex, Cursor: the agent writes the Word document itself.',
    artAsk: 'Make it a Word document, please',
    features: [
      { title: 'Used when it is needed', text: 'The agent reads the skill when you ask for a Word document, a .docx or diagrams you can edit, and leaves it aside otherwise.' },
      { title: 'The whole method', text: 'Which diagram becomes SmartArt, a chart or shapes, the options for a template or a table of contents, and how to read a warning.' },
      { title: 'It corrects itself', text: 'Each warning names the diagram and its line: the agent fixes that block and converts again, without you.' },
      { title: 'MCP server or command line', text: 'With the MCP server installed, the agent calls it; otherwise it runs the command line with Node.js and Pandoc.' },
    ],
    chat: {
      title: 'In Claude or ChatGPT, in your browser',
      steps: [
        'Download md2nativedocx-skill.zip with the button above and leave it zipped. There is nothing else to install.',
        'In Claude, open Plugins, choose Add, then upload the file. Code execution must be allowed in the settings.',
        'In ChatGPT, open Plugins, then Skills, choose Add, then upload the file. OpenAI offers this on some plans only.',
        'Ask for a Word document in a new chat. It is written in the assistant’s own workspace: md2nativedocx receives nothing.',
      ],
    },
    stepsTitle: 'In a coding agent',
    steps: [
      'Install Node.js and Pandoc (pandoc.org) if they are not on your computer yet: the skill runs the command line.',
      'In Claude Code, install the plugin; for the other agents, add the skill with npx skills, as below.',
      'Ask for a Word document. The agent converts in your project’s folder and tells you which warnings are left.',
    ],
  },
  developers: {
    title: 'For developers: the md2nativedocx engine as npm libraries',
    description: 'npm libraries in the public domain (CC0): turn Mermaid into native Word XML, write a whole .docx or .pptx, or add a Lua filter to your Pandoc pipeline.',
    titleLead: 'The engine,',
    titleAccent: 'in your own code',
    tagline: 'The libraries behind the extension, the MCP server and this site, on npm and in the public domain: render one diagram as Word XML, convert a whole document from Node, or bring the diagrams into your own Pandoc command.',
    catalog: 'For developers',
    catalogText: 'renderDiagram(), convert() and the Pandoc filter, on npm.',
    features: [
      { title: '@md2nativedocx/core', text: 'renderDiagram() turns one Mermaid or PlantUML diagram into Word XML: shapes, SmartArt or a chart, with the parts it needs. TypeScript, no Pandoc, in Node or a browser.' },
      { title: '@md2nativedocx/cli', text: 'convert() writes a whole .docx or .odt from Markdown, as a Buffer, with every option of the command line. Pandoc must be installed.' },
      { title: '@md2nativedocx/pptx', text: 'exportPptx() turns the Mermaid blocks of a Markdown text into a .pptx, one slide per diagram, as shapes you can edit.' },
      { title: '@md2nativedocx/pandoc-filter', text: 'The Lua filter the command line runs inside Pandoc. On its own, pandoc -L md2nativedocx.lua draws the diagrams as shapes; SmartArt and Word charts need the command line.' },
    ],
    stepsTitle: 'Get started',
    steps: [
      'npm install @md2nativedocx/core to render one diagram at a time, or @md2nativedocx/cli for whole documents (with Pandoc installed).',
      'Every exported function and type is documented in its package: your editor shows it as you type.',
      'The code is in the public domain (CC0-1.0). Its architecture and the security rules it follows are on GitHub.',
    ],
  },
};

/** The commitments page (commitments.mjs, CommitmentsText). */
export const commitmentsText = {
  title: 'Our commitments: quality, standards and safety',
  description: 'What md2nativedocx checks before every release, in real Word and against Word’s own schema, the standards it follows, and what it never puts in a document.',
  titleLead: 'What we promise,',
  titleAccent: 'and how we check it',
  tagline: 'A document you hand on has to open, look right and be safe. Here is what md2nativedocx checks before any version is released, the standards it follows, and what it never does.',
  sections: [
    {
      title: 'What we check before anything ships',
      items: [
        { title: 'Word’s own rules', text: 'Every change converts a set of sample documents and checks them with Microsoft’s Open XML SDK, against the schema Word enforces; .odt files are checked against the OpenDocument schema. The diagrams md2nativedocx draws must pass without a single error.' },
        { title: 'Opened in real Word', text: 'A change to how a diagram looks is opened in desktop Word, and in LibreOffice for .odt, before it is released. The two do not always agree, so passing tests is not enough.' },
        { title: 'Windows, macOS and Linux', text: 'The tests run on all three systems on every change, with the same pinned version of Pandoc everywhere.' },
        { title: 'Text from anyone', text: 'Labels may come from anyone, an AI assistant included. Each one is escaped before it enters the document, and the diagram reader is tested with masses of random input, not only with examples.' },
      ],
    },
    {
      title: 'The standards we follow',
      items: [
        { title: 'Markdown, read by Pandoc', text: 'md2nativedocx does not write its own Markdown reader. Pandoc, the reference document converter, reads headings, lists, tables, footnotes, task lists, LaTeX formulas and YAML front matter, and writes them as Word styles and equations.' },
        { title: 'Mermaid, measured against Mermaid', text: `Of the ${C.examples} official examples of Mermaid ${C.version}, ${C.clean} (${P}%) convert without a single remark, and none fails. On every change, each one is also compared with what Mermaid itself reads, node by node and link by link.` },
        { title: 'Office files by the standard', text: '.docx and .pptx follow Office Open XML (ECMA-376), .odt follows OpenDocument 1.3 (OASIS). Diagrams become what Word and PowerPoint make themselves: shapes with attached connectors, SmartArt, and charts with their data.' },
        { title: 'Every language, every script', text: 'The site speaks seven languages, Arabic among them, the VS Code extension six. Labels in any script, accented, Cyrillic, Chinese or Arabic, are measured to fit their boxes, Chinese characters at their full width, and checked in desktop Word.' },
      ],
    },
    {
      title: 'What we never do',
      items: [
        { title: 'Send your text anywhere', text: 'This site converts in your browser, and its pages are not allowed to contact any other site. The Word add-in converts inside Word; its pages load nothing from elsewhere but Microsoft’s Office.js, which Microsoft requires of every add-in. The VS Code extension, the command line and the MCP server convert on your own machine.' },
        { title: 'Put anything active in a file', text: 'No macro, no script, no link that Word or LibreOffice would follow to fetch something: the mechanism behind the Follina attack is left out of every file md2nativedocx writes.' },
        { title: 'Run what was not checked', text: 'Pandoc is the official release of its authors, checked against its published fingerprint before it runs, on this site and in the VS Code extension. PlantUML is never run: its text is read by md2nativedocx’s own code, and an !include is not followed.' },
        { title: 'Hide the code', text: 'All of md2nativedocx is public domain (CC0) and on GitHub. Its npm packages are published by GitHub Actions with provenance, never from someone’s computer.' },
      ],
    },
    {
      title: 'When something is not right',
      items: [
        { title: 'Nothing disappears silently', text: 'A diagram type not drawn yet becomes a visible note in the document, and each conversion lists its remarks: an option ignored, an icon a document cannot show.' },
        { title: 'A reported problem becomes a test', text: 'Tell us on GitHub. A diagram that came out wrong becomes a test, so the same mistake cannot come back unnoticed.' },
      ],
    },
  ],
};

const FENCE = '```';

/** The example each page loads: it produces what that page announces (scripts/check-examples.mjs). */
export const examples = {
  'markdown-to-word': `---
title: Release review
---

# Where we are

The release went out on time. This report covers **how it flows**, who talks to whom, and what is next.

## How a change ships

${FENCE}mermaid
flowchart TD
  A[Pull request] --> B{Review}
  B -- approved --> C[Merge]
  B -- changes --> A
  C --> D[(Release)]
${FENCE}

## Who calls whom

${FENCE}mermaid
sequenceDiagram
  participant U as User
  participant A as App
  participant S as Server
  U->>A: Export
  A->>S: Convert
  S-->>A: Document
  A-->>U: Download
${FENCE}

## Where the time went

${FENCE}mermaid
pie title Time spent
  "Build" : 45
  "Tests" : 30
  "Review" : 25
${FENCE}

## Next steps

${FENCE}mermaid
mindmap
  root((Next release))
    Quality
      More tests
      Faster CI
    Users
      Feedback
      Documentation
${FENCE}

## Data model

${FENCE}plantuml
class Document
class Diagram
class Shape
Document <|-- Report
Diagram <|-- Flowchart
Diagram <|-- Sequence
${FENCE}

| Item | Owner | Status |
|------|-------|--------|
| Tests | Ana | Done |
| Docs | Lee | In progress |
`,
  'mermaid-to-word': `${FENCE}mermaid
flowchart TD
  A[Incident reported] --> B{Severity?}
  B -- high --> C[Call the on-duty engineer]
  B -- low --> D[Open a ticket]
  C --> E[Post-mortem]
${FENCE}
`,
  'plantuml-to-word': `# Saving a report

${FENCE}plantuml
@startuml
actor User
participant App
database Store
User -> App: Save report
App -> Store: Write
Store --> App: OK
App --> User: Saved
@enduml
${FENCE}

# Review workflow

${FENCE}plantuml
@startuml
start
:Write the draft;
if (Reviewed?) then (yes)
  :Publish;
else (no)
  :Revise;
endif
stop
@enduml
${FENCE}
`,
  'mermaid-to-powerpoint': `# How a request is handled

${FENCE}mermaid
flowchart LR
  A[Request] --> B{Complete?}
  B -- yes --> C[Process]
  B -- no --> D[Ask for details]
  D --> A
${FENCE}

# Who talks to whom

${FENCE}mermaid
sequenceDiagram
  participant C as Customer
  participant S as Support
  participant T as Team
  C->>S: Open a ticket
  S->>T: Escalate
  T-->>S: Fix
  S-->>C: Answer
${FENCE}

# Where the time goes

${FENCE}mermaid
pie
  "Support" : 40
  "Development" : 45
  "Meetings" : 15
${FENCE}
`,
  'markdown-to-libreoffice': `---
title: Onboarding procedure
---

# First day

Every new colleague follows the same path. The flowchart below is made of **LibreOffice shapes**: move a box and its arrows follow.

${FENCE}mermaid
flowchart TD
  A[Arrival] --> B{Laptop ready?}
  B -- yes --> C[Accounts and access]
  B -- no --> D[Loan laptop]
  D --> C
  C --> E[Team introduction]
${FENCE}

## Who does what

| Step | Owner |
|------|-------|
| Laptop | IT |
| Accounts | IT |
| Introduction | Manager |
`,
  'markdown-to-pdf': `---
title: Quarterly report
---

# Summary

The flowchart below is drawn as vector graphics: zoom in as far as you like, it stays sharp.

${FENCE}mermaid
flowchart LR
  A[Request] --> B{Complete?}
  B -- yes --> C[Process]
  B -- no --> D[Ask for details]
${FENCE}

## Results

| Quarter | Tickets closed |
|-------|-------|
| Q1 | 42 |
| Q2 | 57 |
`,
};

/** @typedef {typeof messages} Messages */

/** The privacy policy, the terms of use and the support page (text-pages.mjs, TextPageText). */
export const policyText = {
  enterprise: {
    title: 'Markdown to Word for enterprise, on your own machines',
    description: 'Deploy md2nativedocx in your organisation: open source (CC0), documents converted on your own machines, no account, no licence fee. Security and legal facts.',
    titleLead: 'For your organisation,',
    titleAccent: 'with the proof',
    tagline: 'Free, open source, and nothing to negotiate: documents are converted on your own machines. This page gives your IT, security and legal teams what they need to check it for themselves, limits included.',
    sections: [
      {
        title: 'Check it yourself',
        items: [
          { title: 'Turn off the network', text: 'Open the converter, wait until it is ready, then disconnect: Wi-Fi off, cable out. Paste a text and download the Word document. It works because nothing needs to be sent. We run this very test with the site’s server stopped.' },
          { title: 'Watch what the page sends', text: 'Open the browser’s developer tools (F12), Network tab, and convert a document. You will see the page load its own files, and no request that carries your text.' },
          { title: 'Let the browser enforce it', text: 'Each converter page carries a security policy that the browser applies: no contact with any other site, no script from elsewhere. The site itself is a set of plain files on GitHub Pages, with no program behind it to receive a document.' },
          { title: 'Read the code', text: 'All of it is public, with its history. The npm packages are built by GitHub Actions and carry a signed record of the commit they come from.' },
        ],
      },
      {
        title: 'Four ways to deploy it',
        items: [
          { title: 'In the browser, nothing to install', text: 'Send your teams to this site, or host your own copy: it is a folder of plain files that you can build from the repository and serve over HTTPS on your intranet.' },
          { title: 'VS Code, without administrator rights', text: 'The extension installs for one user. On a closed network, it takes Pandoc and .NET from your internal mirror, still checked against their fingerprint, with settings you push by GPO or Intune.' },
          { title: 'In Word, for everyone', text: 'A Microsoft 365 administrator can deploy the add-in from its manifest. It is not in Microsoft’s store yet. Its pages come from this site, and Office.js from Microsoft.' },
          { title: 'In your pipelines and AI assistants', text: 'The command line and the MCP server run on your machines, with Node.js and Pandoc. The sandbox option stops a text from making Pandoc read a file or an address; in the MCP server it is always on. An assistant’s own model may be hosted elsewhere: that part is up to you.' },
        ],
      },
      {
        title: 'What your teams will ask',
        items: [
          { title: 'Legal and procurement', text: 'The code is in the public domain (CC0): no fee, no seats, no contract, commercial use included. Pandoc, under the GNU GPL, runs as a separate program and is not modified.' },
          { title: 'Personal data', text: 'No account, no analytics, and no document ever reaches us. GitHub, which hosts the site, receives the technical data of each visit, such as the IP address.' },
          { title: 'Security', text: 'The risks and how each one is handled are published: hostile text, booby-trapped files, dependencies, downloads. Generated files hold no macro and no script.' },
          { title: 'Your Word template', text: 'Give the extension or the command line your company’s .docx: its styles, fonts, headers and footers are applied to every document.' },
        ],
      },
      {
        title: 'What to know before you decide',
        items: [
          { title: 'One maintainer, no support contract', text: 'The project is maintained by one person, in the open. It comes without warranty and without a guaranteed response time. Since the code is in the public domain, your own team can maintain a copy, whatever happens.' },
          { title: 'Start with a pilot', text: 'Try it on a few of your own documents, with your template and your version of Word, before rolling it out. Diagrams are listed one by one with what they become, and their limits.' },
          { title: 'A question left?', text: 'Ask it in a GitHub issue, without anything confidential: the answer will help the next organisation too.' },
        ],
      },
    ],
  },
  privacy: {
    title: 'Privacy policy',
    description: 'md2nativedocx collects nothing: no account, no cookie, no analytics. Your documents are converted on your own computer and never sent anywhere.',
    titleLead: 'Your documents',
    titleAccent: 'stay with you',
    tagline: 'This policy covers every form of md2nativedocx: this website, the Word add-in, the VS Code extension, the command line and the MCP server. In short, we collect nothing, and your documents never leave your computer.',
    sections: [
      {
        title: 'What we collect',
        items: [
          { title: 'Nothing', text: 'No account, no cookie, no analytics, no advertising, no tracking of any kind. md2nativedocx has no server of its own that could receive anything about you.' },
          { title: 'Your documents', text: 'The conversion runs on your own computer: in your browser for this website, inside Word for the add-in, on your machine for the extension, the command line and the MCP server. The Markdown you paste or open and the document you get are never uploaded.' },
          { title: 'Your settings', text: 'The add-in remembers its settings (SmartArt, charts, appearance, icon style) in Word’s own storage on your computer. They are not synchronised or sent anywhere.' },
          { title: 'Your diagrams’ text, in your document', text: 'When you paste a diagram with the add-in, its Mermaid or PlantUML text is kept in the Word document, so that it can be edited there later. Word does not show it, but it travels with the file if you send it. One setting of the add-in turns this off, and another removes these texts from a document.' },
        ],
      },
      {
        title: 'What does travel over the network',
        items: [
          { title: 'Loading the pages', text: 'This website and the add-in’s pages are served by GitHub Pages. Like any web host, GitHub receives the technical data of each request, such as your IP address, and handles it under its own privacy statement. We receive no logs, statistics or data from it.' },
          { title: 'Microsoft’s script in the add-in', text: 'Microsoft requires every Word add-in to load its Office.js library from Microsoft’s servers. Word does so when the add-in opens, under Microsoft’s privacy statement, which also covers your use of Word. The add-in’s pages load no other outside script, and this website none at all.' },
          { title: 'Downloads by the VS Code extension', text: 'When Pandoc or the .NET runtime is missing, the extension downloads it from its official publisher and checks it against a pinned fingerprint before running it. Only the file is requested: nothing about you or your documents is sent.' },
          { title: 'Images your Markdown points to', text: 'With the extension or the command line, if your Markdown shows an image from a web address, Pandoc fetches it to put it in the document, as any converter would. The sandbox setting forbids it; the MCP server always runs that way, and this website and the add-in never fetch anything.' },
        ],
      },
      {
        title: 'What you choose to share',
        items: [
          { title: 'Reporting a problem', text: 'If you open an issue on GitHub, what you write there is public and handled under GitHub’s terms. The 👍, 👎 and “Report a problem” links under a conversion only open such an issue, prefilled with the diagram types, the conversion’s notes, the versions and your browser or Word version; never your document. Nothing leaves until you send it, and you see every word first. The notes can quote your document: leave out anything confidential.' },
          { title: 'Security reports', text: 'A security problem is reported privately, through GitHub’s private vulnerability reporting, and seen only by the maintainer.' },
        ],
      },
      {
        title: 'This policy',
        items: [
          { title: 'Changes', text: 'A change to this policy is published on this page with a new date, and its whole history is public in the project’s repository. md2nativedocx will not start collecting anything without saying so here first.' },
          { title: 'Your rights', text: 'If you write to us, your address and your message are used only to answer you. Under the GDPR you can ask to see, correct or erase them, or object to their use, at ennead.studio@gmail.com. You can also complain to your data protection authority, the CNIL in France.' },
          { title: 'Questions', text: 'md2nativedocx is an open-source project published by Ennead Studio (SAS, Versailles, France), which is responsible for this policy. Write to ennead.studio@gmail.com, or ask in a GitHub issue if your question can be public.' },
        ],
      },
    ],
  },
  legal: {
    title: 'Legal notice',
    description: 'Who publishes md2nativedocx and who hosts it: Ennead Studio, a French company in Versailles, and GitHub Pages. Company details, contact, rights.',
    titleLead: 'Who is behind',
    titleAccent: 'md2nativedocx',
    tagline: 'md2nativedocx is published by Ennead Studio, an independent studio in Versailles, France. Here is who we are, who hosts this site and how to reach us.',
    sections: [
      {
        title: 'Publisher',
        items: [
          { title: 'Company', text: 'Ennead Studio, a French simplified joint-stock company (SAS) with a share capital of €1,000.' },
          { title: 'Registration', text: 'RCS Versailles 994 368 595. EU VAT number: FR01994368595.' },
          { title: 'Registered office', text: '4 bis rue du Pont Colbert, 78000 Versailles, France.' },
          { title: 'Publication director', text: 'Nicolas Bridelance, president of Ennead Studio.' },
          { title: 'Contact', text: 'By email, for any question about this site or md2nativedocx.' },
        ],
      },
      {
        title: 'Hosting',
        items: [
          { title: 'GitHub Pages', text: 'This site is hosted by GitHub, Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, United States.' },
        ],
      },
      {
        title: 'Rights and data',
        items: [
          { title: 'Intellectual property', text: 'The code and texts of md2nativedocx are in the public domain (CC0 1.0). Third-party software and trademarks belong to their owners, as the terms of use explain.' },
          { title: 'Personal data', text: 'This site sets no cookie and measures no audience. The privacy policy, linked at the bottom of every page, gives the details and your rights.' },
        ],
      },
    ],
  },
  terms: {
    title: 'Terms of use',
    description: 'md2nativedocx is free and in the public domain (CC0 1.0): use it for anything, commercial work included. It comes with no warranty.',
    titleLead: 'Free to use,',
    titleAccent: 'for any purpose',
    tagline: 'These terms cover every form of md2nativedocx: this website, the Word add-in, the VS Code extension, the command line and the MCP server.',
    sections: [
      {
        title: 'Your rights',
        items: [
          { title: 'Public domain', text: 'md2nativedocx is dedicated to the public domain under CC0 1.0 Universal. You may use, copy, change and share it, for any purpose, commercial ones included, without asking and without paying.' },
          { title: 'Your documents are yours', text: 'md2nativedocx claims no right over what you write or over the documents it makes for you.' },
        ],
      },
      {
        title: 'Other people’s software',
        items: [
          { title: 'Pandoc', text: 'The conversion itself is done by Pandoc, free software under the GNU GPL, version 2 or later, used unmodified. Its license and its source code are offered where it is served.' },
          { title: 'Microsoft Word and Office.js', text: 'The add-in runs inside Word and uses Microsoft’s Office.js. Your use of Word and of Office stays under Microsoft’s own terms.' },
          { title: 'Other components', text: 'The other third-party code included in the website, the add-in and the extension keeps its own open-source license; its notices ship with each of them.' },
        ],
      },
      {
        title: 'No warranty',
        items: [
          { title: 'As is', text: 'md2nativedocx is provided as is, without warranty of any kind, express or implied, including fitness for a particular purpose. Check every document it makes before you rely on it or hand it on.' },
          { title: 'Liability', text: 'As far as the law allows, its authors are not liable for any damage arising from its use, including the loss of data or of documents. Nothing here limits a right the law gives you and does not let you waive.' },
        ],
      },
      {
        title: 'Names and changes',
        items: [
          { title: 'Trademarks', text: 'Microsoft, Word, PowerPoint and Office are trademarks of Microsoft Corporation; LibreOffice, Mermaid, PlantUML and Pandoc belong to their owners. md2nativedocx is an independent project, not affiliated with or endorsed by any of them.' },
          { title: 'Changes', text: 'A change to these terms is published on this page with a new date, and its whole history is public in the project’s repository.' },
        ],
      },
    ],
  },
  support: {
    title: 'Support',
    description: 'Help with md2nativedocx: the user manual, what each diagram becomes, how to report a problem on GitHub and how to report a security issue privately.',
    titleLead: 'Need help?',
    titleAccent: 'Here is where to look',
    tagline: 'md2nativedocx is free, and maintained in the open on GitHub. Here is where to find an answer, and how to report a problem so that it can be fixed.',
    sections: [
      {
        title: 'Find an answer',
        items: [
          { title: 'The user manual', text: 'Every option, diagram type and setting, with examples. It is in French for now.' },
          { title: 'What each diagram becomes', text: 'Every Mermaid and PlantUML diagram type, what it becomes in Word, PowerPoint and LibreOffice, and its known limits.' },
          { title: 'Questions already asked', text: 'Search the project’s GitHub issues: your question may already have an answer.' },
        ],
      },
      {
        title: 'Report a problem',
        items: [
          { title: 'Open an issue', text: 'Say what you did, what you expected and what happened, with the smallest piece of Markdown that shows the problem. Issues are public: take out anything confidential first.' },
          { title: 'From the Word add-in', text: 'When a conversion fails, “Copy technical details” in the add-in’s pane copies the versions and the error message, never your document. Paste them into the issue.' },
          { title: 'Suggest an improvement', text: 'Ideas, and the diagram types you miss, are welcome as issues too.' },
        ],
      },
      {
        title: 'Security',
        items: [
          { title: 'Report it privately', text: 'Do not open a public issue for a security problem: use GitHub’s private vulnerability reporting, as SECURITY.md explains.' },
        ],
      },
    ],
  },
};

/** The home page's showcase (home-showcase.mjs, scripts/page-parts.mjs): every language has the same keys. */
export const homeText = {
  convert: 'Markdown → Word',
  wordToMarkdown: 'Word → Markdown',
  privacyProof: 'How to check',
  alsoIn: 'Also in {word}, {vscode}, {obsidian}, {cli} and for your {agents}.',
  alsoInNames: { word: 'Word', vscode: 'VS Code', obsidian: 'Obsidian', cli: 'the command line', agents: 'AI agents' },
  heroShotAlt: 'Word with an “Online shop” flowchart in shapes: one box is selected and shows its handles.',
  heroWhere: ', one box selected: it moves, its arrows follow.',
  apps: { word: 'Word', powerpoint: 'PowerPoint', libreoffice: 'LibreOffice Writer' },
  getTitle: 'What your text becomes',
  getIntro: 'Captures of Word, PowerPoint and LibreOffice, taken by a script and only cropped. The words Word itself adds in the margin are in French.',
  stamp: 'Only with md2nativedocx',
  tryIt: 'Open an example',
  openDocx: 'Open a .docx',
  features: {
    smartart: {
      tab: 'SmartArt',
      title: 'A cycle becomes real SmartArt',
      text: 'Processes, cycles, org charts and mind maps arrive as SmartArt: colours, style and text change from Word’s ribbon.',
      alt: 'Word with a Plan, Do, Check, Act cycle as SmartArt, selected.',
      where: ', a SmartArt graphic you change from the ribbon.',
    },
    charts: {
      tab: 'Charts',
      title: 'Charts whose data you can edit',
      text: 'Pie, bar, line and radar charts become Word charts. Right-click, Edit Data: the spreadsheet opens.',
      alt: 'Word with a bar and line chart of site visitors, selected, and a pie chart of the marketing budget.',
      where: ', two Word charts with their data.',
    },
    revisions: {
      tab: 'Tracked changes',
      title: 'Tracked changes and comments, both ways',
      text: 'Insertions, deletions and comments written in CriticMarkup become Word revisions you accept or reject, with their author; those made in Word come back as CriticMarkup.',
      alt: 'Word: text with underlined insertions and deletions shown in the margin, a flowchart, its caption, a table and a “Guaranteed delay” callout.',
      where: ', insertions and deletions tracked, shown in the margin.',
    },
    figures: {
      tab: 'Captions',
      title: 'Captions, cross-references and tables of figures',
      text: 'Numbered figures and tables, references such as “figure 1” that Word keeps up to date, and the tables of figures and of tables, filled in by Word. One line in the front matter: lof: true.',
      alt: 'Word: under the title, a table of figures and a list of tables with their page numbers.',
      where: ', tables of figures and of tables filled in by Word.',
    },
    back: {
      tab: 'Back to Markdown',
      title: 'Back to Markdown, diagrams included',
      text: 'A .docx reviewed and corrected in Word goes back to Markdown. Each diagram keeps its Mermaid or PlantUML text in the file: on the way back you find the code, with the edits made in Word.',
      alt: 'The “Online shop” flowchart in Word, which its Mermaid code comes back from.',
      where: ', the document the code comes back from.',
    },
    pptx: {
      tab: 'PowerPoint',
      title: 'The same diagram, as a slide',
      text: 'Choose .pptx: each section becomes a slide titled by its heading, its diagram made of PowerPoint shapes.',
      alt: 'PowerPoint showing the “Online shop” slide, made of shapes.',
      where: ', a slide made of shapes.',
    },
    odt: {
      tab: 'LibreOffice',
      title: 'And as .odt, with real drawings',
      text: 'For LibreOffice, and for administrations that ask for OpenDocument: flowcharts are LibreOffice drawings, connectors included.',
      alt: 'LibreOffice Writer with an “Order processing” flowchart in shapes: an orange decision, purple steps and a Shipping group.',
      where: ', a LibreOffice drawing and its connectors.',
    },
  },
  pandocTitle: 'And the rest of the document',
  pandocIntro: 'Headings, tables, equations, citations, footnotes: in Word’s styles, as if you had typed them.',
  pandocText: 'Pandoc writes this part, the document converter by John MacFarlane and its contributors, and it does it very well. We tuned it for Word.',
  pandocAlt: 'A Word page: a heading, a paragraph with a footnote mark and a citation, an equation, a budget table with its caption, a References section.',
  pandocWhere: ', the page as it shows it.',
};

/** @typedef {typeof homeText} HomeText */

/** The home page's own examples, loaded by its "Try it" buttons (home-showcase.mjs). */
export const tryExamples = {
  shapes: `# Online shop

${FENCE}mermaid
flowchart TD
  user([Customers]) --> fw{Firewall}
  fw -->|Blocked| log[Security log]
  fw -->|Allowed| lb[Load balancer]
  subgraph cloud [Private cloud]
    app1[Web server 1]
    app2[Web server 2]
    db[(Customer database)]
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
  smartart: `# From idea to launch

${FENCE}mermaid
flowchart LR
  A[Idea] --> B[Mock-up] --> C[Development] --> D[Launch]
${FENCE}

# Who does what

${FENCE}mermaid
flowchart TD
  D[Management] --> V[Sales]
  D --> P[Product]
  D --> S[Support]
  P --> W[Web]
  P --> M[Mobile]
${FENCE}

# Next release

${FENCE}mermaid
mindmap
  root((Next release))
    Quality
      More tests
      Faster CI
    Users
      Feedback
      Documentation
${FENCE}
`,
  charts: `# Half-year review

${FENCE}mermaid
xychart-beta
  title "Site visitors (thousands)"
  x-axis [Jan, Feb, Mar, Apr, May, Jun]
  y-axis "Thousands" 0 --> 60
  bar "Visitors" [12, 18, 24, 31, 40, 52]
  line "Target" [10, 16, 22, 30, 38, 50]
${FENCE}

${FENCE}mermaid
pie
  title Marketing budget
  "Social media" : 42
  "Trade fairs" : 23
  "Content" : 20
  "Advertising" : 15
${FENCE}
`,
  pandoc: `---
title: Feasibility study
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

# Costs

The total cost follows the usual formula[^1], set out in the first study [@knuth]:

$$C = \\sum_{k=1}^{n} \\frac{q_k \\, p_k}{(1 + r)^k}$$

| Item | Year 1 | Year 2 | Change |
|:-----|-------:|-------:|-------:|
| Hardware | 12,000 | 4,000 | −67 % |
| Licences | 3,500 | 3,600 | +3 % |
| Training | 2,000 | 500 | −75 % |
| **Total** | **17,500** | **8,100** | **−54 %** |

: Two-year budget

The layout follows the principles of @lamport, tables in particular.

[^1]: With $r$ the discount rate, $q_k$ and $p_k$ the quantity and price in year $k$.

# References
`,
  document: `---
title: Opening the online service
lang: en-GB
revision-author: Sam Taylor
revision-date: 2026-12-16
lof: true
lot: true
---

# How a request flows

Each request goes through three steps, shown in @fig:flow. Their {~~ average ~> median ~~} length is in
@tbl:times{++, measured over the last quarter++}.

${FENCE}{.mermaid #fig:flow caption="How a request flows"}
flowchart LR
  A[Request received] --> B{Complete?}
  B -->|yes| C[Processing]
  B -->|no| D[Remind the customer]
  C --> E[Answer sent]
${FENCE}

| Step | Length | Owner |
|---|---:|---|
| Check | 1 d | Front desk |
| Processing | 3 d | Case team |
| Answer | 1 d | Front desk |

: Length of each step {#tbl:times}

> [!IMPORTANT] Guaranteed delay
> A complete request is answered within {--seven--}{++five++} working days.

{==The automatic reminder==}{>>To be checked with the legal team before opening.<<} is sent
after two days without an answer from the customer.
`,
};

/** The labels of the draw.io → Word page's example (drawio-example.mjs). @typedef {typeof drawioExample} DrawioExample */
export const drawioExample = {
  file: 'order.drawio',
  pages: ['Order handling', 'System'],
  received: 'Order received',
  inStock: 'In stock?',
  yes: 'Yes',
  no: 'No',
  ship: 'Ship',
  supplier: 'Order from supplier',
  invoice: 'Invoice',
  browser: 'Browser',
  cloud: 'Private cloud',
  web: 'Web server',
  orders: 'Orders',
  mail: 'Email',
};
