/**
 * The plugin in English, the language every other file under src/lang/ follows key for key (i18n.mjs, and the
 * test that compares them). Obsidian's own rules ask for English in the manifest and the README, so only what
 * the plugin shows while it runs is translated.
 */

export const messages = {
  // Commands (palette) and the file menu. `format`: "Word (.docx)", "PowerPoint (.pptx)" or "OpenDocument (.odt)".
  commandExport: (format) => `Export current note to ${format}`,
  menuExport: (format) => `Export to ${format}`,

  // The engine: preparing, the question before the one download, its progress.
  preparing: 'md2nativedocx: preparing the conversion engine…',
  downloadTitle: 'Download the conversion engine?',
  downloadWhy: (version, mb) =>
    `md2nativedocx converts with Pandoc ${version} compiled to WebAssembly (${mb} MB). It is downloaded once from md2nativedocx.com and checked against its published fingerprint before it runs.`,
  downloadPrivacy: 'Nothing else goes over the network: your notes are converted on this computer and are never sent anywhere.',
  download: 'Download',
  cancel: 'Cancel',
  downloading: 'md2nativedocx: downloading the engine…',
  downloadingPercent: (percent) => `md2nativedocx: downloading the engine… ${percent}%`,
  starting: 'md2nativedocx: starting the engine…',

  // Why the engine could not be had (engine-loader.mjs, EngineLoadError's reason).
  engineUnsupported: 'this version of Obsidian cannot run the engine (no WebAssembly exception handling); update Obsidian',
  engineNetwork: (detail) => `the engine could not be downloaded (${detail})`,
  engineIntegrity: 'the downloaded engine is not the published one; nothing was run',
  engineStopped: 'the conversion engine stopped',

  // An export. `diagramProgress` counts the diagrams already drawn, so it starts at 0.
  converting: (note) => `md2nativedocx: converting ${note}…`,
  diagramProgress: (done, total) => `md2nativedocx: diagrams drawn: ${done} of ${total}…`,
  written: (path) => `md2nativedocx: ${path} written.`,
  failed: (reason) => `md2nativedocx: the export failed: ${reason}`,
  warningsTitle: 'Exported, with remarks',
  warningsIntro: (path) => `${path} was written. Some things need a look:`,

  // What the note's Obsidian syntax could not become (obsidian-markdown.mjs).
  noteWarnings: {
    embedSameNote: (embed) => `embed of a part of the same note left as its name: ${embed}`,
    notFound: (embed) => `not found in the vault, left as its name: ${embed}`,
    fileType: (extension, path) => `a .${extension} file cannot go into the document, its name is written instead: ${path}`,
    inlineNote: (embed) => `a note embedded inside a line is written as its name; put it on a line of its own: ${embed}`,
    selfEmbed: (path) => `a note that embeds itself is written once: ${path}`,
    tooDeep: (depth, path) => `embeds nested more than ${depth} deep are written as their name: ${path}`,
    anchorNotFound: (path, anchor) => `not found in ${path}, left as its name: ${anchor}`,
    imageNotFound: (path) => `image not found in the vault, left out: ${path}`,
    notImage: (path) => `not an image Word can show, left out: ${path}`,
    commentNotClosed: (path) => `a %% comment is not closed: the rest of ${path} is left out`,
  },

  // Settings.
  outputFolder: 'Output folder',
  outputFolderDesc: 'Vault folder for the exported documents. Empty: next to the note.',
  outputFolderPlaceholder: 'Exports',
  toc: 'Table of contents',
  tocDesc: 'Add a table of contents after the title.',
  smartArt: 'SmartArt',
  smartArtDesc: 'In Word, draw lists, cycles and trees as SmartArt graphics where a diagram fits one.',
  diagramSource: 'Keep diagram text',
  diagramSourceDesc: 'In Word, keep each diagram’s Mermaid or PlantUML text inside the document, unseen, so the Word add-in reopens it as you wrote it. Turn off when that text says more than the drawing (a %% comment).',
};

/** @typedef {typeof messages} Messages */
