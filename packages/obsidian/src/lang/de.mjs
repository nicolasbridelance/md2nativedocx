/** The plugin in German: same keys as en.mjs. "Tresor" and "Notiz" are Obsidian's own German words. */

/** @type {import('./en.mjs').Messages} */
export const messages = {
  commandExport: (format) => `Aktuelle Notiz als ${format} exportieren`,
  menuExport: (format) => `Als ${format} exportieren`,

  preparing: 'md2nativedocx: Konvertierungs-Engine wird vorbereitet…',
  downloadTitle: 'Konvertierungs-Engine herunterladen?',
  downloadWhy: (version, mb) =>
    `md2nativedocx konvertiert mit Pandoc ${version}, nach WebAssembly kompiliert (${mb} MB). Die Engine wird einmalig von md2nativedocx.com heruntergeladen und vor dem Start mit ihrem veröffentlichten Fingerabdruck verglichen.`,
  downloadPrivacy: 'Sonst geht nichts über das Netz: Ihre Notizen werden auf diesem Computer konvertiert und nirgendwohin gesendet.',
  download: 'Herunterladen',
  cancel: 'Abbrechen',
  downloading: 'md2nativedocx: Engine wird heruntergeladen…',
  downloadingPercent: (percent) => `md2nativedocx: Engine wird heruntergeladen… ${percent} %`,
  starting: 'md2nativedocx: Engine wird gestartet…',

  engineUnsupported: 'diese Obsidian-Version kann die Engine nicht ausführen (keine WebAssembly-Ausnahmebehandlung); bitte Obsidian aktualisieren',
  engineNetwork: (detail) => `die Engine konnte nicht heruntergeladen werden (${detail})`,
  engineIntegrity: 'die heruntergeladene Engine ist nicht die veröffentlichte; es wurde nichts ausgeführt',
  engineStopped: 'die Konvertierungs-Engine wurde beendet',

  converting: (note) => `md2nativedocx: ${note} wird konvertiert…`,
  diagramProgress: (done, total) => `md2nativedocx: Diagramme gezeichnet: ${done} von ${total}…`,
  written: (path) => `md2nativedocx: ${path} geschrieben.`,
  failed: (reason) => `md2nativedocx: Der Export ist fehlgeschlagen: ${reason}`,
  warningsTitle: 'Exportiert, mit Hinweisen',
  warningsIntro: (path) => `${path} wurde geschrieben. Einiges sollten Sie sich ansehen:`,

  noteWarnings: {
    embedSameNote: (embed) => `Einbettung eines Teils derselben Notiz als Name belassen: ${embed}`,
    notFound: (embed) => `nicht im Tresor gefunden, als Name belassen: ${embed}`,
    fileType: (extension, path) => `eine .${extension}-Datei kann nicht ins Dokument, stattdessen wird ihr Name geschrieben: ${path}`,
    inlineNote: (embed) => `eine innerhalb einer Zeile eingebettete Notiz wird als Name geschrieben; setzen Sie sie in eine eigene Zeile: ${embed}`,
    selfEmbed: (path) => `eine Notiz, die sich selbst einbettet, wird einmal geschrieben: ${path}`,
    tooDeep: (depth, path) => `mehr als ${depth} Ebenen tief verschachtelte Einbettungen werden als Name geschrieben: ${path}`,
    anchorNotFound: (path, anchor) => `nicht in ${path} gefunden, als Name belassen: ${anchor}`,
    imageNotFound: (path) => `Bild nicht im Tresor gefunden, weggelassen: ${path}`,
    notImage: (path) => `kein Bild, das Word anzeigen kann, weggelassen: ${path}`,
    commentNotClosed: (path) => `ein %%-Kommentar ist nicht geschlossen: der Rest von ${path} wird weggelassen`,
  },

  outputFolder: 'Ausgabeordner',
  outputFolderDesc: 'Ordner im Tresor für die exportierten Dokumente. Leer: neben der Notiz.',
  outputFolderPlaceholder: 'Exporte',
  toc: 'Inhaltsverzeichnis',
  tocDesc: 'Nach dem Titel ein Inhaltsverzeichnis einfügen.',
  smartArt: 'SmartArt',
  smartArtDesc: 'In Word Listen, Zyklen und Bäume als SmartArt-Grafiken zeichnen, wenn ein Diagramm dazu passt.',
  diagramSource: 'Diagrammtext behalten',
  diagramSourceDesc: 'In Word den Mermaid- oder PlantUML-Text jedes Diagramms unsichtbar im Dokument behalten, damit das Word-Add-in es so wieder öffnet, wie Sie es geschrieben haben. Ausschalten, wenn dieser Text mehr verrät als die Zeichnung (ein %%-Kommentar).',
};
