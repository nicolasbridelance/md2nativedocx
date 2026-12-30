/** The site in German: same keys as en.mjs. Word's own German names where the page points to them (Daten bearbeiten, Zeichenbereich). */

import { MERMAID_CONFORMANCE as C, MERMAID_CLEAN_PERCENT as P } from '../mermaid-conformance.mjs';

/** @type {import('./en.mjs').Messages} */
export const messages = {
  lang: 'de',
  eyebrow: 'Kostenlos und Open Source (CC0) · auf Ihrem Computer konvertiert',
  proofShapes: 'Jedes Feld ist eine Word-Form, die Sie neu beschriften und verschieben',
  proofSmartArt: 'SmartArt und Word-Diagramme mit bearbeitbaren Daten',
  // The drawing beside the heading: a flowchart's three boxes, and their Mermaid source.
  heroDraft: 'Entwurf',
  heroReview: 'Prüfung',
  heroPublish: 'Freigabe',
  // The link-preview image's description.
  ogImageAlt: 'Mermaid-Code, aus dem eine Word-Seite wird, deren Flussdiagramm-Felder bearbeitbare Formen sind',
  navGithub: 'GitHub',
  skipToContent: 'Zum Inhalt springen',
  privacy: 'Ihr Text bleibt auf Ihrem Computer. Prüfen Sie es: Trennen Sie nach dem Laden der Seite das Netzwerk. Die Konvertierung läuft weiter.',
  languageMenu: 'Sprache',
  editorLabel: 'Ihr Markdown',
  openFile: '.md-, .docx- oder .drawio-Datei öffnen',
  loadExample: 'Beispiel laden',
  clear: 'Leeren',
  dropHint: 'Markdown-Datei mit ihren Bildern oder ihrem Ordner hier ablegen, eine Word-Datei oder eine draw.io-Datei',
  // The pictures the Markdown names (pictures.mjs). `names` is a list of file names.
  picturesMissing: (n, names) => (n === 1 ? `Bild fehlt: ${names}. Legen Sie es auf dem Editor ab oder fügen Sie es hier hinzu. Es bleibt in Ihrem Browser.` : `${n} Bilder fehlen: ${names}. Legen Sie sie oder ihren Ordner auf dem Editor ab oder fügen Sie sie hier hinzu. Sie bleiben in Ihrem Browser.`),
  picturesHere: (n) => (n === 1 ? '1 Bild hinzugefügt. Es bleibt in Ihrem Browser.' : `${n} Bilder hinzugefügt. Sie bleiben in Ihrem Browser.`),
  picturesRefused: (names) => `Nicht hinzugefügt: ${names}. Bilder müssen PNG, JPEG, GIF, WebP oder BMP sein, höchstens 20 MB je Bild und 100 MB insgesamt.`,
  picturesAdd: 'Bilder hinzufügen',
  placeholder: '# Titel\n\nSchreiben oder fügen Sie hier Markdown ein, mit ```mermaid-Diagrammen… oder fügen Sie aus Word, Excel oder PowerPoint kopierten Inhalt ein.',
  exampleText: 'Beispiel: Ersetzen Sie es durch Ihren eigenen Text.',
  loadedFrom: (name) => `Aus ${name}`,
  charCount: (n) => `${n.toLocaleString('de')} Zeichen`,
  docxChoose: 'Öffnen Sie ein Word-Dokument (.docx) oder legen Sie es hier ab: Sie erhalten seinen Inhalt als Markdown, zum Kopieren oder Herunterladen.',
  docxChooseButton: 'Word-Dokument auswählen',
  docxBack: 'Ich möchte Markdown konvertieren',
  docxReading: (name) => `${name} wird als Markdown gelesen…`,
  docxDone: (name) => `${name} ist jetzt Markdown, im Editor oben. Nichts hat Ihren Browser verlassen.`,
  docxSave: 'Markdown herunterladen (.md)',
  docxZip: (n) => (n === 1 ? 'Markdown mit seinem Bild herunterladen (.zip)' : `Markdown mit seinen ${n} Bildern herunterladen (.zip)`),
  docxTooLarge: (limit) => `Dieses Dokument ist entpackt größer als ${limit} MB: Das Lesen kann die Seite eine Weile verlangsamen.`,
  docxOpenAnyway: 'Trotzdem öffnen',
  docxTooLargeNever: (limit) => `Dieses Dokument ist entpackt größer als ${limit} MB, was diese Seite nie liest.`,
  docxUnreadable: 'Diese Datei kann nicht als Word-Dokument gelesen werden:',
  docxFailed: 'Das Word-Dokument konnte nicht gelesen werden:',
  // A draw.io file opened or dropped (ADR 0017): it becomes a Word or LibreOffice document, the editor is not touched.
  drawioReady: (name) => `${name} ist eine draw.io-Datei: Jede Seite wird zu bearbeitbaren Formen mit verbundenen Pfeilen. Der Text im Editor bleibt unverändert.`,
  drawioFailed: 'Die draw.io-Datei konnte nicht umgewandelt werden:',
  // The draw.io → Word page: a file to choose, in place of the editor.
  drawioChoose: 'Wählen Sie eine .drawio-Datei oder legen Sie sie hier ab: Jede ihrer Seiten wird zu bearbeitbaren Formen, in Word oder LibreOffice.',
  drawioChooseButton: 'draw.io-Datei auswählen',
  drawioTry: 'Mit einem Beispiel ausprobieren',
  drawioChosen: (name) => `${name} ist bereit: Jede Seite wird zu bearbeitbaren Formen mit verbundenen Pfeilen.`,
  drawioOnly: (name) => `${name} ist keine .drawio-Datei. Speichern Sie Ihr Diagramm in draw.io als .drawio und wählen Sie dann diese Datei.`,
  pasteReading: 'Inhalt als reiner Text eingefügt. Seine Formatierung folgt als Markdown…',
  pasteDone: 'Der eingefügte Inhalt ist jetzt Markdown. Rückgängig (Strg+Z) stellt den reinen Text wieder her.',
  pasteChanged: 'Der eingefügte Inhalt bleibt reiner Text: Er wurde vor dem Ende der Umwandlung geändert. Fügen Sie ihn erneut ein, um Markdown zu erhalten.',
  pasteFailed: 'Der eingefügte Inhalt bleibt reiner Text:',
  pastePicture: 'Die Zwischenablage enthält nur ein Bild. Markieren Sie in PowerPoint oder Excel den Text oder die Zellen selbst und kopieren Sie dann.',
  pasteOpenFile: 'Word legt von diesen Objekten nur ein Bild in die Zwischenablage. Für Bilder, SmartArt und Diagramme öffnen Sie hier die .docx-Datei.',
  viewLabel: 'Ansicht',
  viewMarkdown: 'Markdown',
  viewSplit: 'Nebeneinander',
  viewPreview: 'Word-Vorschau',
  previewTitle: 'Vorschau des Word-Dokuments',
  previewWaiting: 'Die Vorschau erscheint, sobald die Engine bereit ist.',
  previewEngineDownload: (percent) => `Die Engine kommt: ${percent} %`,
  previewEngineCache: (percent) => `Engine wird aus Ihrem Browser geladen: ${percent} %`,
  previewSpeed: (speed) => `Ihre Verbindung: ${speed} MB/s`,
  previewTimeLeft: (left) => `noch etwa ${left}`,
  previewEmpty: 'Schreiben Sie Markdown: Das Word-Dokument erscheint hier während der Eingabe.',
  previewFailed: (message) => `Keine Vorschau: ${message}`,
  previewNote: 'Eine Vorschau des Inhalts: Word bricht die Seiten um und zeichnet manche SmartArt-Grafiken selbst neu (Zyklen, Zeitachsen).',

  engineTitle: 'Konvertierungs-Engine',
  engineWhy: 'Warum warten?',
  engineWhyText: (mb, version) =>
    `Das Dokument wird von Pandoc ${version} konvertiert, dem Standard-Dokumentkonverter, und zwar hier in Ihrem Browser statt auf einem Server: So bleibt Ihr Text bei Ihnen. Die Engine ist eine Datei von ${mb} MB (etwa ein Viertel davon wird heruntergeladen). Ihr Browser behält sie, sodass die Seite beim nächsten Mal fast sofort bereit ist.`,
  engineIdle: 'Noch nicht geladen.',
  engineSaveData: 'Ihr Browser möchte Daten sparen, daher wurde die Engine (etwa 17 MB) nicht automatisch heruntergeladen.',
  engineLoadNow: 'Engine herunterladen',
  engineDownload: (percent, wire) =>
    `Engine wird heruntergeladen: ${percent} %${wire ? ` (${wire.done} von ${wire.total} MB)` : ''}. Nur dieses eine Mal.`,
  engineCache: 'Engine wird aus dem Speicher Ihres Browsers geladen…',
  engineVerify: 'Es wird geprüft, ob die Engine-Datei die veröffentlichte ist…',
  engineCompile: 'Engine wird vorbereitet (einige Sekunden, einmal pro Besuch)…',
  engineReady: (seconds) => `Bereit (${seconds} s). Eine Konvertierung dauert jetzt höchstens wenige Sekunden.`,
  engineUnsupported: 'Dieser Browser ist zu alt für den Konverter. Verwenden Sie eine aktuelle Version von Chrome, Edge, Firefox oder Safari.',
  engineNetwork: 'Die Engine konnte nicht heruntergeladen werden. Prüfen Sie Ihre Verbindung und versuchen Sie es erneut.',
  engineIntegrity: 'Die Engine-Datei stimmte nicht mit ihrem veröffentlichten Fingerabdruck überein und wurde daher nicht ausgeführt. Versuchen Sie es erneut; falls es wieder passiert, melden Sie es bitte.',
  engineInternal: 'Die Engine konnte nicht starten.',
  retry: 'Erneut versuchen',

  optionsTitle: 'Optionen',
  optSmartArt: 'SmartArt',
  optSmartArtHint: 'Prozesse, Zyklen, Bäume, Mindmaps und Zeitachsen werden zu SmartArt-Grafiken, die Sie in Word neu gestalten können.',
  optCharts: 'Word-Diagramme',
  optChartsHint: 'Kreis-, Balken-, Linien- und Netzdiagramme werden zu Word-Diagrammen mit bearbeitbaren Daten.',
  optSource: 'Diagrammtext in der Datei behalten',
  optSourceHint: 'Der Mermaid- oder PlantUML-Text jedes Diagramms reist unsichtbar in der .docx mit, damit das Word-Add-in und der Weg zurück zu Markdown ihn so lesen, wie er geschrieben wurde. Er kann mehr verraten als die Zeichnung (ein %%-Kommentar).',
  optToc: 'Inhaltsverzeichnis',
  optTocHint: 'Word füllt es beim Öffnen des Dokuments aus.',
  optLang: 'Dokumentsprache',
  optLangHint: (tag) => `Word prüft darin Rechtschreibung und Grammatik. Leer: die Ihres Browsers, ${tag}. Ein lang: im Markdown hat Vorrang.`,
  optLangInvalid: (tag) => `Keine Sprachkennung wie de-DE oder en-GB: Die Ihres Browsers, ${tag}, wird verwendet.`,

  downloadAs: { docx: 'Als Word herunterladen (.docx)', pptx: 'Als PowerPoint herunterladen (.pptx)', odt: 'Als LibreOffice herunterladen (.odt)', drawio: 'Als draw.io herunterladen (.drawio)', pdf: 'Als PDF speichern' },
  downloadAgain: 'Erneut herunterladen',
  formatLegend: 'Was soll entstehen?',
  formatSuggested: 'PowerPoint wird vorgeschlagen, weil dieser Text nur Diagramme enthält. Wählen Sie Word für ein Dokument.',
  formatNote: {
    docx: '',
    pptx: 'Das ganze Dokument: Jede ##-Überschrift beginnt eine Folie, langer Text geht auf der nächsten weiter, Diagramme werden zu Formen. Ein Text nur aus Diagrammen ergibt eine Folie pro Diagramm.',
    odt: 'Für LibreOffice Writer. Flussdiagramme werden als Formen gezeichnet; die anderen Diagrammtypen noch nicht.',
    drawio: 'Eine draw.io-Seite pro Diagramm, benannt nach der Überschrift darüber. Fluss-, Klassen-, Zustands-, ER- und Sequenzdiagramme werden gezeichnet; die anderen Typen werden zu einer Notiz. Der Text zwischen den Diagrammen wird weggelassen.',
    pdf: 'Das Dokument, wie die Vorschau es zeigt, über das Druckfenster des Browsers: „Als PDF speichern“ wählen. Diagramme bleiben in jeder Größe scharf.',
  },
  preparingQueued: 'Das Dokument wird vorbereitet, sobald die Engine bereit ist…',
  preparing: 'Dokument wird vorbereitet…',
  emptyInput: 'Noch gibt es nichts herunterzuladen: Schreiben oder fügen Sie zuerst Markdown ein.',
  downloadShortcut: 'Tastenkürzel: Strg+Eingabe (⌘+Eingabe auf dem Mac)',

  videoTitle: 'In Word ansehen',
  videoText: 'In 18 Sekunden, ohne Ton: Ein Mermaid-Diagramm öffnet sich in Word als Formen. Ein Kasten wird ausgewählt, sein Text geändert, dann wird er verschoben, und seine zwei Pfeile folgen ihm. Ein Skript führt die Schritte im echten Word aus. Video auf Englisch.',
  howTitle: 'So funktioniert es',
  how1Title: 'Markdown schreiben oder einfügen',
  how1Text: 'Überschriften, Tabellen, Listen, Code, Formeln und Diagramme in ```mermaid- oder ```plantuml-Blöcken. Oder öffnen Sie eine Datei: Markdown (.md, Quarto .qmd, R Markdown .Rmd) oder ein einzelnes Mermaid- (.mmd) oder PlantUML-Diagramm (.puml).',
  how2Title: 'Im Browser konvertiert',
  how2Text: 'Pandoc, der Standard-Dokumentkonverter, läuft in dieser Seite. Die Diagramme werden als native Word-Objekte gezeichnet, nicht als Bilder.',
  how3Title: 'Alles in Word bearbeiten',
  how3Text: 'Klicken Sie auf ein Feld, um es neu zu beschriften, ziehen Sie es und seine Pfeile folgen, gestalten Sie ein SmartArt neu, ändern Sie die Werte eines Diagramms mit „Daten bearbeiten“.',

  faqTitle: 'Fragen',
  faqNativeQ: 'Können Mermaid-Diagramme in Word zu bearbeitbaren Formen werden statt zu Bildern?',
  faqNativeA: 'Ja, genau dafür ist dieser Konverter da. Die meisten Markdown-zu-Word-Konverter, auch Pandoc mit einem Mermaid-Filter, fügen jedes Diagramm als PNG- oder SVG-Bild ein. Hier ist jedes Feld eine Word-Form, die Sie neu beschriften, verschieben oder umfärben, und seine Pfeile sind Verbinder, die beim Verschieben verbunden bleiben. Prozesse, Zyklen, Organigramme und Mindmaps werden zu SmartArt; Kreis-, Balken-, Linien- und Netzdiagramme werden zu Word-Diagrammen mit „Daten bearbeiten“.',
  faqEditQ: 'Wie bekomme ich ein bearbeitbares Mermaid-Diagramm in Word?',
  faqEditA: 'Fügen Sie den Mermaid-Code oben ein und laden Sie die .docx-Datei herunter, oder klicken Sie auf „Für Word kopieren“ und fügen Sie das Diagramm in Ihr Dokument ein. Jedes Feld eines Flussdiagramms ist eine Word-Form: Text ändern, verschieben, umfärben, und die Pfeile bleiben verbunden. Prozesse, Zyklen, Organigramme und Mindmaps werden zu SmartArt; Kreis-, Balken-, Linien- und Netzdiagramme werden zu Word-Diagrammen mit „Daten bearbeiten“. Keine Installation, kein Konto.',
  faqWaysQ: 'Bild, Zeichenprogramm oder Word-Formen: Was passt wann?',
  faqWaysA: 'Ein Bild (PNG oder SVG) passt zu einem Diagramm, das niemand mehr ändert: Um ein Wort zu korrigieren, müssen Sie in der Regel zurück zum Code und neu exportieren. In einem Zeichenprogramm haben Sie die volle Kontrolle über das Layout, aber auch ein Werkzeug und eine Datei mehr zu pflegen. Word-Formen passen zu einem Dokument, das andere prüfen oder ergänzen: Sie bearbeiten das Diagramm direkt in Word. Die heruntergeladene .docx-Datei behält außerdem die Mermaid-Quelle, für den Weg zurück zu Markdown.',
  faqTypesQ: 'Welche Diagrammtypen werden unterstützt?',
  faqTypesA: 'Alle 32 Mermaid-Diagrammtypen, darunter Flussdiagramm, Sequenz-, Klassen-, Zustands- und ER-Diagramm, Gantt, Kreisdiagramm, Mindmap, Zeitachse, C4, Git-Graph, Kanban und XY-Diagramm. Dazu PlantUML-Sequenz-, Mindmap-, WBS-, Gantt-, EBNF-, JSON-, Klassen-, Objekt-, ER-, Zustands-, Aktivitäts-, Anwendungsfall-, Komponenten- und Verteilungsdiagramme.',
  faqOneQ: 'Ich habe nur ein einzelnes Mermaid-Diagramm. Kann ich nur das konvertieren?',
  faqOneA: 'Ja. Fügen Sie den Mermaid-Code allein ein, mit oder ohne ```mermaid-Umrahmung, oder öffnen Sie eine .mmd-Datei (für PlantUML eine .puml-Datei). Sie erhalten ein Word-Dokument mit diesem Diagramm; „Für Word kopieren“ legt es stattdessen in die Zwischenablage, zum Einfügen in ein Dokument, das Sie schon haben.',
  faqPrivateQ: 'Wird mein Dokument an einen Server gesendet?',
  faqPrivateA: 'Nein. Die Seite lädt Pandoc und die Diagramm-Engine einmal herunter und konvertiert dann auf Ihrem Computer. Ihr Text verlässt den Browser nie, was Sie in seinen Entwicklertools prüfen können: Die Seite darf keine andere Website kontaktieren.',
  faqOpenQ: 'Ist es Open Source, und darf ich es bei der Arbeit nutzen?',
  faqOpenA: 'Ja, beides. Der gesamte Code liegt auf GitHub und ist gemeinfrei (CC0): Sie dürfen ihn nutzen, ändern und weitergeben, auch kommerziell, ohne zu fragen oder zu bezahlen. Es gibt kein Konto, kein Wasserzeichen auf Ihren Seiten und keinen Besucherzähler. Die Datei trägt die Signatur des Projekts, für alle dieselbe, die nichts über Sie verrät. Konvertiert wird auf Ihrem eigenen Computer, auf dieser Website ebenso wie in der VS-Code-Erweiterung und auf der Kommandozeile.',
  faqFormatsQ: 'Kann ich statt Word auch PowerPoint oder LibreOffice erhalten?',
  faqFormatsA: 'Ja. PowerPoint (.pptx) macht aus dem ganzen Dokument Folien, eine pro ##-Überschrift, mit Diagrammen aus bearbeitbaren Formen. LibreOffice (.odt) zeichnet Flussdiagramme als native LibreOffice-Formen; die anderen Diagrammtypen werden dort noch nicht gezeichnet. draw.io (.drawio) ergibt eine Seite pro Diagramm aus den Formen von draw.io.',
  faqDocumentQ: 'Wird der Rest des Dokuments richtig konvertiert?',
  faqDocumentA: 'Ja, Pandoc konvertiert ihn: Überschriften als Word-Überschriftenformatvorlagen, Tabellen, Listen, Fußnoten, Code und LaTeX-Formeln als Word-Formeln. Die VS-Code-Erweiterung und die Kommandozeile wenden außerdem die Word-Vorlage und das Seitenlayout Ihres Unternehmens an.',

  faqPasteQ: 'Wie bringe ich das Diagramm in ein Dokument, das ich schon habe?',
  faqPasteA: 'Klicken Sie auf „Für Word kopieren“ und fügen Sie mit Strg+V ein: Felder und Pfeile kommen als Word-Formen in einem Zeichenbereich an, weiterhin bearbeitbar. SmartArt und Diagramme kommen ebenfalls als Formen an; damit sie SmartArt und Diagramme bleiben, öffnen Sie die heruntergeladene Datei und kopieren Sie das Diagramm von dort.',
  faqPlantUmlQ: 'Brauche ich Java oder einen PlantUML-Server?',
  faqPlantUmlA: 'Nein. md2nativedocx liest den PlantUML-Text mit eigenem Code und zeichnet das Diagramm selbst: PlantUML wird nie ausgeführt und nichts wird gesendet. Einem !include wird nicht gefolgt; die Seite weist Sie darauf hin.',
  faqPlantUmlTypesQ: 'Welche PlantUML-Diagramme werden unterstützt?',
  faqPlantUmlTypesA: 'Sequenz-, Mindmap-, WBS-, Gantt-, EBNF-, JSON-, Klassen-, Objekt-, ER-, Zustands-, Aktivitäts-, Anwendungsfall-, Komponenten- und Verteilungsdiagramme, gezeichnet als Word-Formen, die Sie neu beschriften und verschieben können. Die anderen PlantUML-Diagrammtypen werden noch nicht gezeichnet. Mermaid-Diagramme können im selben Dokument stehen.',
  faqSlidesQ: 'Was kommt auf jede Folie?',
  faqSlidesA: 'Der Teil Ihres Dokuments unter einer ##-Überschrift: Text, Listen und Tabellen, dazu die Diagramme als PowerPoint-Formen. Was nicht passt, geht auf der nächsten Folie weiter und wird nie abgeschnitten. Ein Text nur aus Diagrammen ergibt ein Diagramm pro Folie, betitelt mit der Überschrift direkt darüber.',
  faqOdtQ: 'Welche Diagramme werden in LibreOffice gezeichnet?',
  faqOdtA: 'Flussdiagramme, als native LibreOffice-Formen, deren Verbinder beim Verschieben eines Felds verbunden bleiben. Die anderen Mermaid-Diagrammtypen werden in .odt noch nicht gezeichnet: An ihrer Stelle steht jeweils ein Hinweis. Der Rest des Dokuments (Überschriften, Tabellen, Listen, Formeln) wird wie gewohnt konvertiert.',
  faqPdfQ: 'Wie erhalte ich ein PDF, und sind die Diagramme scharf?',
  faqPdfA: 'Klicken Sie auf Als PDF speichern: Das Druckfenster Ihres Browsers öffnet sich nur mit dem Dokument, und Sie wählen „Als PDF speichern“ als Ziel. Der Text bleibt markierbar, die Diagramme sind Vektorgrafiken und bleiben bei jedem Zoom scharf. Nichts wird hochgeladen: Ihr eigener Browser erzeugt das PDF.',
  faqDrawioQ: 'Kann ein draw.io-Diagramm in Word zu bearbeitbaren Formen werden statt zu einem Bild?',
  faqDrawioA: 'Ja, genau das macht diese Seite. Als Bild exportiert lässt sich ein Diagramm in Word nicht mehr korrigieren. Hier wird jedes Feld zu einer Word-Form, die Sie neu beschriften, verschieben oder umfärben, und seine Pfeile sind Verbinder, die beim Verschieben verbunden bleiben. draw.io brauchen weder Sie zum Umwandeln noch Ihre Leser zum Bearbeiten.',
  faqDrawioKeptQ: 'Was bleibt von meiner draw.io-Datei erhalten?',
  faqDrawioKeptA: 'Formen mit Position, Farben, Linien und Drehung, Swimlanes und Tabellen, Verbinder mit ihren Knicken und Pfeilspitzen sowie Text mit Fett, Kursiv, Unterstreichung und Farbe. Schriftgrößen und Schriftarten werden nicht übernommen. Spezielle Symbole (Cloud-Anbieter, BPMN, Logikgatter) werden zu einfachen Formen mit ihrem Text; Bilder und Links entfallen. Nach jeder Umwandlung listet die Seite auf, was sie geändert hat.',
  faqDrawioPagesQ: 'Meine Datei hat mehrere Seiten. Was passiert damit?',
  faqDrawioPagesA: 'Sie kommen alle nacheinander in dasselbe Dokument, jede unter einer Überschrift mit ihrem Namen. Eine Seite, die breiter als das Papier ist, wird verkleinert, und ein Hinweis warnt Sie, wenn ihr Text dadurch zu klein zum Lesen wird.',
  faqDrawioIntoQ: 'Wie bringe ich das Diagramm in ein vorhandenes Dokument?',
  faqDrawioIntoA: 'Laden Sie die Word-Datei herunter und öffnen Sie sie, klicken Sie auf den Rand der Zeichnung, um sie auszuwählen, kopieren Sie sie und fügen Sie sie in Ihr Dokument ein. Sie besteht weiterhin aus bearbeitbaren Formen.',
  catalogTitle: 'Weitere Konvertierungen',

  elsewhereTitle: 'Auch dort, wo Sie schon arbeiten',
  getItOn: 'Erhältlich im',
  comingSoonTo: 'Bald in',
  featuresTitle: 'Was sie kann',
  toolOthersTitle: 'Weitere Wege, md2nativedocx zu nutzen',
  converterTile: 'Im Browser',
  converterTileText: 'Direkt hier konvertieren: nichts zu installieren, nichts wird irgendwohin gesendet.',
  followGithub: 'Den Fortschritt auf GitHub verfolgen',

  stepsTitle: 'Konvertierung',
  stepWait: 'Warten auf die Engine',
  stepWaitDownload: (percent) => `Warten auf die Engine (${percent} % heruntergeladen)`,
  stepWaitPrepare: 'Warten auf die Engine (wird vorbereitet)',
  stepRead: 'Markdown wird gelesen',
  stepDiagrams: (done, total) => (total === undefined ? 'Diagramme werden gezeichnet' : total === 0 ? 'Kein Diagramm in diesem Dokument' : `Diagramme werden gezeichnet (${done} von ${total})`),
  stepWrite: { docx: 'Word-Dokument wird geschrieben', pptx: 'Folien werden zusammengestellt', odt: 'LibreOffice-Dokument wird geschrieben', drawio: 'draw.io-Seiten werden gezeichnet' },
  stepFinish: { docx: 'SmartArt und Diagramme werden hinzugefügt, letzte Prüfungen', pptx: 'Letzte Prüfungen', odt: 'Letzte Prüfungen', drawio: 'Letzte Prüfungen' },
  done: (seconds, diagrams) => `Fertig in ${seconds} s${diagrams ? `, ${diagrams} ${diagrams > 1 ? 'Diagramme' : 'Diagramm'}` : ''}.`,
  downloaded: (name) => `Heruntergeladen: ${name}`,
  /** The file's name when the text gives none (file-name.mjs). */
  untitled: 'Dokument',
  openIn: {
    docx: 'Öffnen Sie es in Word: Klicken Sie auf ein Feld, um es neu zu beschriften, ziehen Sie es und seine Pfeile folgen.',
    pptx: 'Öffnen Sie es in PowerPoint: Jedes Feld ist eine Form, die Sie neu beschriften, verschieben und neu gestalten können.',
    odt: 'Öffnen Sie es in LibreOffice Writer: Klicken Sie auf ein Feld, um es neu zu beschriften, ziehen Sie es und seine Pfeile folgen.',
    drawio: 'Öffnen Sie es in draw.io (Anwendung oder app.diagrams.net): Verschieben Sie eine Form und ihre Pfeile folgen.',
  },
  copyForWord: 'Für Word kopieren',
  printDocument: 'Drucken',
  printFailed: 'Die Vorschau konnte nicht gezeichnet werden, es gibt noch nichts zu drucken. Versuchen Sie es erneut, sobald die Engine bereit ist.',
  copyHint: 'Fügen Sie es dann in ein vorhandenes Dokument ein (Strg+V). Text, Tabellen und Diagrammformen bleiben bearbeitbar; SmartArt und Diagramme kommen als Formen an.',
  copied: 'Kopiert. Fügen Sie es mit Strg+V (⌘+V auf dem Mac) in Ihr Word-Dokument ein.',
  copyRefused: (reason) => `Der Browser hat das Kopieren nicht erlaubt (${reason}). Verwenden Sie stattdessen den Download.`,
  copyFreeFormLinks: 'Verbindungen mit mehreren Knicken werden als freie Linien eingefügt: Sie folgen ihren Kästen nicht. Im heruntergeladenen Dokument folgen sie ihnen.',
  intoExisting: 'Damit auch SmartArt und Diagramme erhalten bleiben: Laden Sie das Dokument herunter, öffnen Sie es, drücken Sie Strg+A und dann Strg+C, und fügen Sie in Ihr Dokument ein.',
  warningsTitle: (n) => `${n} ${n > 1 ? 'Hinweise' : 'Hinweis'} zu dieser Konvertierung`,
  failed: 'Die Konvertierung ist fehlgeschlagen:',
  feedbackQuestion: 'Ist das Ergebnis richtig?',
  feedbackGood: '👍 Ja',
  feedbackBad: '👎 Nein',
  feedbackProblem: 'Problem melden',
  feedbackHint: 'Jede Schaltfläche öffnet ein GitHub-Issue, das Sie selbst lesen, bearbeiten und absenden (GitHub-Konto nötig). Es nennt die Diagrammtypen, die Hinweise oben und die Versionen; Ihr Dokument ist nicht enthalten.',
  /** In the issue GitHub opens (feedback-report.mjs): the person reads it there, in their language. */
  feedbackComment: 'Was haben Sie erwartet, und was kam heraus? Ein kleines Markdown-Beispiel, das es zeigt, hilft am meisten, wenn Sie es teilen können.',
  feedbackNotesCaution: 'Die Hinweise unten können Ihr Dokument zitieren (eine Beschriftung, einen Bildpfad): Entfernen Sie vor dem Absenden, was nicht öffentlich sein soll.',

  footerPandoc: (version) => `Konverter: Pandoc ${version} (GPL-2.0-or-later).`,
  footerNotices: 'Hinweise zu Drittanbieter-Code',
  footerLicense: 'Lizenz',
  footerSource: 'Quellcode',
  footerProject: 'md2nativedocx auf GitHub (gemeinfrei, CC0)',
  footerCommitments: 'Unsere Grundsätze',
  footerEnterprise: 'Unternehmen',
  commitmentsOthersTitle: 'Wo Sie md2nativedocx nutzen',
  footerPrivacy: 'Datenschutz',
  footerTerms: 'Nutzungsbedingungen',
  footerSupport: 'Hilfe',
  footerLegal: 'Impressum',
  // {studio} is the link to the studio's site.
  footerMadeBy: 'Entwickelt von {studio}, einem unabhängigen Studio in Versailles, Frankreich',
  updatedOn: (date) => `Zuletzt geändert: ${date}`,
};

/** Each page's own text (site-pages.mjs, PageText). */
export const pageText = {
  'markdown-to-word': {
    title: 'Markdown in Word, Open Source, Mermaid-Diagramme bearbeitbar',
    description: 'Kostenloser Open-Source-Konverter von Markdown in Word (.docx): Mermaid und PlantUML als bearbeitbare Word-Formen, keine Bilder. Läuft im Browser, ohne Upload.',
    titleLead: 'Dasselbe Dokument,',
    titleAccent: 'in Markdown und in Word',
    tagline: 'Schreiben Sie in Markdown, teilen Sie in Word, kehren Sie zu Markdown zurück. Tabellen, Formeln, Überarbeitungen und Mermaid- oder PlantUML-Diagramme bleiben bearbeitbar, in beide Richtungen.',
    catalog: 'Markdown → Word',
    catalogText: 'Ein ganzes Dokument, seine Diagramme als Word-Formen, SmartArt und Diagramme.',
  },
  'mermaid-to-word': {
    title: 'Mermaid in Word, Open Source, als native bearbeitbare Formen',
    description: 'Kostenloser Open-Source-Konverter von Mermaid in Word: bearbeitbare Formen, SmartArt oder Diagramme, keine Bilder. Als .docx oder kopiert, im Browser.',
    titleLead: 'Mermaid in Word,',
    titleAccent: 'als bearbeitbare Formen',
    tagline: 'Fügen Sie Ihren Mermaid-Code ein und erhalten Sie ein bearbeitbares Diagramm in Word, kein Bild: Jedes Feld ist eine echte Word-Form, jeder Pfeil bleibt verbunden. Oder kopieren Sie es direkt in das Dokument, an dem Sie schreiben.',
    catalog: 'Mermaid → Word',
    catalogText: 'Ein Diagramm, als .docx heruntergeladen oder in Ihr Dokument kopiert.',
  },
  'plantuml-to-word': {
    title: 'PlantUML in Word, als bearbeitbare Formen',
    description: 'Kostenloser Konverter von PlantUML in Word: Sequenz-, Klassen-, Aktivitäts-, Zustands- und andere Diagramme als bearbeitbare Formen. Ohne Java, ohne Server.',
    titleLead: 'PlantUML in Word,',
    titleAccent: 'als bearbeitbare Formen',
    tagline: 'Fügen Sie PlantUML-Sequenz-, Mindmap-, WBS-, Gantt-, EBNF-, JSON-, Klassen-, Objekt-, ER-, Zustands-, Aktivitäts-, Anwendungsfall-, Komponenten- oder Verteilungsdiagramme ein oder öffnen Sie eine .puml-Datei, und erhalten Sie ein Word-Dokument, in dem jedes Element eine bearbeitbare Word-Form ist. Ohne Java, ohne PlantUML-Server: Alles läuft in Ihrem Browser.',
    catalog: 'PlantUML → Word',
    catalogText: 'Sequenz-, Klassen-, Zustands-, Aktivitäts-, Anwendungsfall-, Komponenten- und Verteilungsdiagramme als Word-Formen.',
  },
  'drawio-to-word': {
    title: 'draw.io in Word, als bearbeitbare Formen',
    description: 'Kostenloser Konverter von draw.io (diagrams.net) in Word: Jede Seite einer .drawio-Datei wird zu bearbeitbaren Formen mit verbundenen Pfeilen. Im Browser.',
    titleLead: 'draw.io in Word,',
    titleAccent: 'als bearbeitbare Formen',
    tagline: 'Öffnen Sie eine .drawio-Datei und laden Sie ein Word-Dokument herunter. Beschriften Sie in Word ein Feld neu und ziehen Sie es: Seine Pfeile folgen. Kein Bild, und draw.io ist nicht nötig.',
    catalog: 'draw.io → Word',
    catalogText: 'Jede Seite einer .drawio-Datei als Word- oder LibreOffice-Formen.',
    proofSmartArt: 'Farben, Knicke und Pfeilspitzen bleiben erhalten, alle Seiten in einem Dokument',
    privacy: 'Ihre Datei bleibt auf Ihrem Computer. Prüfen Sie es: Trennen Sie das Netzwerk, sobald die Engine bereit ist. Die Konvertierung läuft weiter.',
    how1Title: '.drawio-Datei auswählen',
    how1Text: 'Legen Sie sie auf dieser Seite ab oder wählen Sie sie auf Ihrem Computer aus. Keine Datei zur Hand? Probieren Sie das Beispiel.',
    how2Text: 'Die Seite liest die draw.io-Datei selbst und zeichnet jede Form als native Word-Form, nicht als Bild. Pandoc, der Standard-Dokumentkonverter, schreibt anschließend das Dokument.',
    how3Text: 'Klicken Sie auf ein Feld, um es neu zu beschriften, ziehen Sie es und seine Pfeile folgen, ändern Sie seine Farbe wie bei jeder anderen Word-Form.',
  },
  'mermaid-to-powerpoint': {
    title: 'Mermaid in PowerPoint, eine bearbeitbare Folie pro Diagramm',
    description: 'Aus Mermaid-Diagrammen wird eine PowerPoint-Präsentation (.pptx): eine Folie pro Diagramm, alles bearbeitbar. Kostenlos, im Browser, nichts wird gesendet.',
    titleLead: 'Mermaid in PowerPoint,',
    titleAccent: 'eine Folie pro Diagramm',
    tagline: 'Fügen Sie Mermaid-Diagramme ein und erhalten Sie eine PowerPoint-Präsentation mit einer Folie pro Diagramm, betitelt mit der Überschrift darüber. Jedes Feld ist eine Form, die Sie neu beschriften, verschieben und neu gestalten.',
    catalog: 'Mermaid → PowerPoint',
    catalogText: 'Eine bearbeitbare Folie pro Diagramm.',
    how1Title: 'Diagramme schreiben oder einfügen',
    how1Text: 'Mermaid-Diagramme in ```mermaid-Blöcken, jedes unter einer Überschrift, die zum Titel seiner Folie wird. Oder öffnen Sie eine .md- oder .mmd-Datei.',
    proofShapes: 'Jedes Feld ist eine PowerPoint-Form, die Sie neu beschriften und verschieben',
    proofSmartArt: 'Eine Folie pro Diagramm, betitelt mit der Überschrift darüber',
    how2Text: 'Pandoc, der Standard-Dokumentkonverter, läuft in dieser Seite. Die Diagramme werden als native PowerPoint-Formen gezeichnet, nicht als Bilder.',
    how3Title: 'Alles in PowerPoint bearbeiten',
    how3Text: 'Klicken Sie auf ein Feld, um es neu zu beschriften, zu verschieben oder neu zu gestalten wie jede andere PowerPoint-Form.',
  },
  'markdown-to-libreoffice': {
    title: 'Markdown in LibreOffice (.odt), Flussdiagramme als native Formen',
    description: 'Kostenloser Konverter von Markdown in LibreOffice Writer (.odt): Mermaid-Flussdiagramme als native Formen und Verbinder. Im Browser, nichts wird gesendet.',
    titleLead: 'Markdown in LibreOffice,',
    titleAccent: 'mit Flussdiagrammen',
    tagline: 'Fügen Sie Markdown ein und erhalten Sie ein OpenDocument-Textdokument (.odt) für LibreOffice Writer, in dem Mermaid-Flussdiagramme native LibreOffice-Formen mit verbundenen Verbindern sind.',
    catalog: 'Markdown → LibreOffice',
    catalogText: 'Eine .odt für Writer, Flussdiagramme als LibreOffice-Formen.',
    proofShapes: 'Jedes Feld eines Flussdiagramms ist eine LibreOffice-Form, die Sie neu beschriften und verschieben',
    proofSmartArt: 'Überschriften, Tabellen, Listen und Formeln als gewöhnliches Writer-Dokument',
    how2Text: 'Pandoc, der Standard-Dokumentkonverter, läuft in dieser Seite. Die Flussdiagramme werden als native LibreOffice-Formen gezeichnet, nicht als Bilder.',
    how3Title: 'Alles in LibreOffice bearbeiten',
    how3Text: 'Klicken Sie auf ein Feld, um es neu zu beschriften, ziehen Sie es und seine Verbinder folgen; der Rest ist gewöhnlicher Writer-Text.',
  },
  'markdown-to-pdf': {
    title: 'Markdown in PDF, Diagramme als scharfe Vektorgrafiken',
    description: 'Kostenloser Konverter von Markdown in PDF: Mermaid und PlantUML als scharfe Vektorgrafiken, Text markierbar. Im Browser, nichts wird gesendet.',
    titleLead: 'Markdown in PDF,',
    titleAccent: 'Diagramme inklusive',
    tagline: 'Fügen Sie Markdown ein und erhalten Sie ein PDF über das Druckfenster Ihres Browsers: Überschriften, Tabellen, Listen und Formeln sowie Mermaid- und PlantUML-Diagramme als Vektorgrafiken, in die Sie hineinzoomen können.',
    catalog: 'Markdown → PDF',
    catalogText: 'Ein PDF mit scharfen Diagrammen und markierbarem Text.',
    proofShapes: 'Diagramme bleiben bei jedem Zoom scharf, nie unscharfe Bilder',
    proofSmartArt: 'Markierbarer Text, Überschriften, Tabellen, Listen und Formeln',
    how2Text: 'Pandoc, der Standard-Dokumentkonverter, läuft in dieser Seite und zeichnet das Dokument, das Sie in der Vorschau sehen.',
    how3Title: 'Als PDF speichern',
    how3Text: 'Klicken Sie auf Als PDF speichern und wählen Sie im Druckfenster Ihres Browsers „Als PDF speichern“ als Ziel. Seitengröße und Ränder stellen Sie dort ein.',
  },
};

export const toolText = {
  'vscode-extension': {
    title: 'VS-Code-Erweiterung: Markdown in Word, Diagramme bearbeitbar',
    description: 'Kostenlose VS-Code-Erweiterung: Markdown nach Word, PDF, PowerPoint oder LibreOffice exportieren, Diagramme in Word bearbeitbar. Auch auf Open VSX.',
    titleLead: 'Nach Word exportieren,',
    titleAccent: 'ohne VS Code zu verlassen',
    tagline: 'Ein Klick macht aus dem Markdown, das Sie bearbeiten, ein vollständiges Word-Dokument, seine Diagramme als Formen, SmartArt und Diagramme, die Ihre Leser bearbeiten können. Für VS Code und über Open VSX für VSCodium, Cursor und Windsurf.',
    catalog: 'VS-Code-Erweiterung',
    catalogText: 'Exportieren Sie das Markdown, das Sie bearbeiten, mit einem Klick. Auch auf Open VSX.',
    imageAlt: 'Eine Markdown-Datei in VS Code mit drei Diagrammen; über jedem sagt eine Zeile, was in Word daraus wird: SmartArt, Word-Formen oder ein Word-Diagramm',
    features: [
      { title: 'Ein Klick, dort wo Sie sind', text: 'Nach Word exportieren oben in jeder Markdown-Datei, in der Statusleiste und im Kontextmenü der Dateiliste, mehrere Dateien auf einmal.' },
      { title: 'Wissen, was aus jedem Diagramm wird', text: 'Über jedem Diagramm sagt eine Zeile, ob es SmartArt, ein Word-Diagramm oder Word-Formen wird, und warum. Mit der Maus darauf zeigen für die Details.' },
      { title: 'Das Erscheinungsbild Ihres Unternehmens', text: 'Ihre Word-Vorlage, Seitenformat, Ränder, Schriften, Seitenzahlen und ein Inhaltsverzeichnis: Das Dokument ist bereit zur Weitergabe.' },
      { title: 'PowerPoint, LibreOffice, ein einzelnes Diagramm', text: 'Eine Präsentation mit einer Folie pro Diagramm, eine .odt für LibreOffice oder ein einzelnes Diagramm; Für Word kopieren legt es in die Zwischenablage.' },
    ],
    stepsTitle: 'Installieren',
    steps: [
      'In VS Code installieren Sie md2nativedocx aus dem VS Code Marketplace, in VSCodium, Cursor oder Windsurf aus Open VSX. Erreicht Ihr Rechner keinen der beiden, laden Sie die .vsix von GitHub herunter und wählen Sie in der Ansicht Erweiterungen „Aus VSIX installieren“.',
      'Öffnen Sie eine Markdown-Datei und klicken Sie oben auf Nach Word exportieren.',
      'Beim ersten Export lädt die Erweiterung, falls Pandoc nicht installiert ist, einmalig dessen offizielle Version herunter und prüft ihren Fingerabdruck.',
    ],
  },
  'obsidian-plugin': {
    title: 'Obsidian-Plugin: Notizen in Word, Diagramme bearbeitbar',
    description: 'Kostenloses Open-Source-Plugin für Obsidian: Notizen nach Word (.docx) oder LibreOffice exportieren, mit Callouts, Bildern und bearbeitbaren Diagrammen.',
    titleLead: 'Ihre Notizen in Word,',
    titleAccent: 'samt Diagrammen',
    tagline: 'Ein Befehl macht aus einer Obsidian-Notiz ein Word-Dokument zum Weitergeben: eingebettete Notizen und Bilder an ihrem Platz, Callouts als farbige Kästen, Diagramme als Formen, die Ihre Leser bearbeiten können.',
    catalog: 'Obsidian-Plugin',
    catalogText: 'Exportieren Sie eine Notiz nach Word oder LibreOffice.',
    badge: 'Obsidian',
    features: [
      { title: 'Das Markdown von Obsidian', text: 'Eingebettete Notizen, Abschnitte und Bilder stehen an ihrem Platz, Callouts werden farbige Kästen, Hervorhebungen bleiben erhalten, und %% Kommentare %% werden weggelassen.' },
      { title: 'Diagramme zum Bearbeiten', text: 'Mermaid- und PlantUML-Blöcke werden Word-Formen, SmartArt oder Diagramme: Klicken Sie auf einen Kasten, um ihn zu ändern; verschieben Sie ihn, folgen die Pfeile.' },
      { title: 'Ihre Notizen bleiben bei Ihnen', text: 'Die Konvertierung läuft auf Ihrem Computer. Das Plugin nutzt das Netz nur einmal, um sein Konvertierungsmodul herunterzuladen, und fragt Sie vorher.' },
      { title: 'Nichts geht stillschweigend verloren', text: 'Konnte etwas nicht in das Dokument, sagt eine Liste, was und warum. Eine vorhandene Datei wird nie ohne Rückfrage ersetzt.' },
    ],
    stepsTitle: 'Installieren',
    steps: [
      'Öffnen Sie in Obsidian am Computer die Einstellungen, dort die Community-Plugins, suchen Sie md2nativedocx, installieren und aktivieren Sie es.',
      'Klicken Sie mit der rechten Maustaste auf eine Notiz und wählen Sie den Export nach Word (.docx), oder nutzen Sie die Befehlspalette, die auch .odt für LibreOffice anbietet.',
      'Stimmen Sie beim ersten Export dem Download des Konvertierungsmoduls zu (etwa 64 MB, einmalig). Das Dokument wird neben der Notiz gespeichert.',
    ],
  },
  'word-add-in': {
    title: 'Word-Add-in: Markdown in Word und zurück',
    description: 'Kostenloses Add-in für Microsoft Word: Markdown einfügen oder .md-Datei öffnen, Diagramme als bearbeitbare Formen, und Word wieder als Markdown kopieren.',
    titleLead: 'Markdown in Word,',
    titleAccent: 'mit einem Einfügen',
    tagline: 'Kopieren Sie Markdown von überall, die Antwort eines KI-Assistenten oder eine README, und fügen Sie es in Ihr Word-Dokument ein: Überschriften, Tabellen und Listen als Word-Formatvorlagen, Diagramme als bearbeitbare Formen, SmartArt und Diagramme.',
    catalog: 'Word-Add-in',
    catalogText: 'Markdown direkt in Word einfügen.',
    badge: 'Word',
    status: 'Noch nicht im Add-in-Store von Microsoft: Installieren Sie es über sein Manifest, die Datei direkt darunter.',
    artHome: 'Start',
    artPaste: 'Markdown einfügen',
    artFile: '.md-Datei',
    artSettings: 'Einstellungen',
    features: [
      { title: 'Markdown einfügen', text: 'Klicken Sie auf der Registerkarte Start auf Markdown einfügen: Das kopierte Markdown erscheint am Cursor, konvertiert, mit gezeichneten Diagrammen.' },
      { title: 'Als Markdown kopieren', text: 'Markieren Sie einen Teil des Dokuments und klicken Sie auf Als Markdown kopieren, oder per Rechtsklick: Sie erhalten Markdown, und die vom Add-in gezeichneten Diagramme werden wieder zu Mermaid.' },
      { title: 'Eine .md-Datei öffnen, einfügen oder speichern', text: 'Als neues Word-Dokument, am Cursor des Dokuments, an dem Sie schreiben, oder das ganze Dokument als Markdown gespeichert.' },
      { title: 'Bearbeitbare Diagramme', text: 'Formen mit verbundenen Pfeilen, SmartArt und Word-Diagramme mit Daten bearbeiten, wie mit dem Konverter dieser Seite.' },
      { title: 'Markdown neben der Seite', text: 'Das ganze Dokument als Markdown im Aufgabenbereich, das dem Cursor folgt: Ein Klick auf eine Zeile führt zu ihrem Absatz.' },
      { title: 'Nichts verlässt Word', text: 'Pandoc läuft im Add-in selbst: Ihr Text wird nie irgendwohin gesendet.' },
    ],
    stepsTitle: 'Installieren',
    steps: [
      'Laden Sie das Manifest mit der Schaltfläche manifest.xml oben auf dieser Seite herunter: die kleine Datei, die Word sagt, wo das Add-in liegt.',
      'Word im Web: Start > Add-Ins > Weitere Einstellungen, dann Mein Add-In hochladen, und wählen Sie das Manifest. Ihr Browser behält es, bis seine Daten gelöscht werden.',
      'Word für Mac (16.61 oder neuer): Drücken Sie im Finder Cmd+Umschalt+G, gehen Sie zu ~/Library/Containers/com.microsoft.Word/Data/Documents/wef (legen Sie den Ordner wef an, falls er fehlt), kopieren Sie das Manifest hinein, starten Sie Word neu und wählen Sie Start > Add-Ins > md2nativedocx.',
      'Word unter Windows (Version 2205 oder neuer): Führen Sie die PowerShell-Zeilen unten aus; sie laden das Manifest herunter und registrieren es nur für Ihr Windows-Konto. Starten Sie Word neu und wählen Sie Start > Add-Ins > md2nativedocx, nach jedem Start von Word erneut, wenn die Gruppe Markdown fehlt.',
      'Für eine ganze Organisation: Ein Microsoft 365-Administrator stellt es einmal im Admin Center bereit (Einstellungen > Integrierte Apps > Add-Ins > Add-In bereitstellen), mit der Adresse des Manifests, https://md2nativedocx.com/word/manifest.xml. Es erscheint innerhalb von 24 bis 72 Stunden im Word aller Benutzer, ohne Installation.',
    ],
  },
  'mcp-server': {
    title: 'MCP-Server für Word-Dokumente mit bearbeitbaren Diagrammen',
    description: 'Kostenloser MCP-Server für Claude, Cursor, VS Code und jeden MCP-Client: Ihr KI-Assistent schreibt Word-Dokumente mit bearbeitbaren Diagrammen, lokal.',
    titleLead: 'Vom Gespräch',
    titleAccent: 'zum Word-Dokument',
    tagline: 'Bitten Sie Ihren KI-Assistenten um einen Bericht, eine Spezifikation oder eine Anleitung als Word-Datei: Er schreibt das Markdown, ruft md2nativedocx auf und übergibt Ihnen eine .docx, deren Diagramme bearbeitbare Formen, SmartArt und Diagramme sind.',
    catalog: 'MCP-Server',
    catalogText: 'Ein KI-Assistent übergibt Ihnen aus einem Gespräch ein fertiges Word-Dokument.',
    artAsk: 'Mach bitte ein Word-Dokument daraus',
    features: [
      { title: 'Das ganze Dokument in einem Aufruf', text: 'Der Assistent sendet sein Markdown einmal; die .docx kommt mit Überschriften, Tabellen, Listen und allen Diagrammen zurück, bereit zur Weitergabe.' },
      { title: 'Warnungen, die er nutzen kann', text: 'Jede Warnung nennt das Diagramm und seine Zeile im Markdown: Der Assistent korrigiert diesen Block und konvertiert selbstständig erneut.' },
      { title: 'Bedenkenlos eingeschaltet', text: 'Er liest kein Bild, keine Datei und keine Webadresse, die im Text genannt werden, schreibt nur .docx-Dateien in seinen Ordner, überschreibt nie eine und bricht jeden zu langen Aufruf ab.' },
      { title: 'Jeder MCP-Client', text: 'Claude Desktop, Claude Code, Cursor, VS Code, Windsurf und andere: ein gewöhnlicher MCP-Server, der mit Node.js auf Ihrem Rechner läuft.' },
    ],
    stepsTitle: 'Einrichten',
    steps: [
      'Installieren Sie Node.js und Pandoc (pandoc.org), falls sie noch nicht auf Ihrem Rechner sind: Der Server schreibt das Dokument mit Pandoc.',
      'Tragen Sie den Server wie unten gezeigt in die MCP-Einstellungen Ihres Assistenten ein.',
      'Bitten Sie um ein Word-Dokument. Die Datei wird in den Ordner geschrieben, in dem der Server läuft, oder in den, den MD2NATIVEDOCX_MCP_ROOT nennt.',
    ],
  },
  'command-line': {
    title: 'Markdown in Word per Kommandozeile, Skript oder CI',
    description: 'Kostenlose Kommandozeile für Windows, macOS und Linux: npx @md2nativedocx/cli macht aus Markdown .docx, .odt oder .pptx, Diagramme bearbeitbar.',
    titleLead: 'Markdown nach Word',
    titleAccent: 'mit einem Befehl',
    tagline: 'Konvertieren Sie aus dem Terminal, einem Build-Skript oder einer CI-Pipeline: dasselbe Word-Dokument wie mit der VS-Code-Erweiterung, mit Ihrer Vorlage, einem Inhaltsverzeichnis und Diagrammen als Formen, SmartArt und Diagramme, die Ihre Leser bearbeiten können.',
    catalog: 'Kommandozeile',
    catalogText: 'npx @md2nativedocx/cli bericht.md, für Skripte, Git-Hooks und CI.',
    features: [
      { title: 'Die Vorlage Ihres Unternehmens', text: '--reference-doc übernimmt Ihre Word-Vorlage mit Formatvorlagen, Seite, Kopf- und Fußzeilen; --toc fügt ein Inhaltsverzeichnis hinzu.' },
      { title: 'Word, LibreOffice, PowerPoint', text: 'Die Endung der Ausgabedatei bestimmt das Format: eine .docx, eine .odt für LibreOffice oder eine .pptx mit einer Folie pro Diagramm.' },
      { title: 'Für die CI gemacht', text: 'Exit-Codes, die eine Pipeline prüfen kann, und ein .log neben dem Dokument, das jede Warnung mit ihrem Diagramm und ihrer Zeile im Markdown auflistet.' },
      { title: 'Sicher bei fremdem Markdown', text: 'Mit --sandbox liest Pandoc kein Bild, keine Datei, keine Webadresse und keine Netzwerkfreigabe, die im Text genannt werden.' },
    ],
    stepsTitle: 'Installieren',
    steps: [
      'Installieren Sie Node.js 18 oder neuer und Pandoc (pandoc.org), falls sie noch nicht auf Ihrem Rechner sind.',
      'Führen Sie einen der Befehle unten im Ordner Ihrer Markdown-Datei aus: npx lädt die Kommandozeile beim ersten Mal herunter.',
      'In einem Projekt legen Sie die Version besser fest: npm install --save-dev --save-exact @md2nativedocx/cli, dann md2nativedocx bericht.md -o bericht.docx.',
    ],
  },
  skill: {
    title: 'Skill für KI-Agenten: Markdown nach Word, Diagramme bearbeitbar',
    description: 'Kostenloser Skill für Claude, ChatGPT, Codex, Cursor und andere KI-Agenten: Ihr Agent schreibt Word-Dokumente (.docx) mit bearbeitbaren Diagrammen.',
    titleLead: 'Bringen Sie Ihrem Agenten bei,',
    titleAccent: 'Word-Dokumente zu schreiben',
    tagline: 'Installieren Sie den Skill einmal. Wenn Sie Ihren Coding-Agenten um einen Bericht, eine Spezifikation oder eine Anleitung als Word-Datei bitten, schreibt er das Markdown, führt md2nativedocx aus, korrigiert die Diagramme, auf die die Warnungen zeigen, und übergibt Ihnen die .docx.',
    catalog: 'Skill für KI-Agenten',
    catalogText: 'Claude, ChatGPT, Codex, Cursor: Der Agent schreibt das Word-Dokument selbst.',
    artAsk: 'Mach bitte ein Word-Dokument daraus',
    features: [
      { title: 'Genutzt, wenn er gebraucht wird', text: 'Der Agent liest den Skill, wenn Sie ein Word-Dokument, eine .docx oder bearbeitbare Diagramme verlangen, und lässt ihn sonst beiseite.' },
      { title: 'Die ganze Methode', text: 'Welches Diagramm zu SmartArt, einem Diagramm oder Formen wird, die Optionen für eine Vorlage oder ein Inhaltsverzeichnis und wie man eine Warnung liest.' },
      { title: 'Er korrigiert sich selbst', text: 'Jede Warnung nennt das Diagramm und seine Zeile: Der Agent korrigiert diesen Block und konvertiert erneut, ohne Sie.' },
      { title: 'MCP-Server oder Kommandozeile', text: 'Ist der MCP-Server installiert, ruft der Agent ihn auf; sonst führt er die Kommandozeile mit Node.js und Pandoc aus.' },
    ],
    chat: {
      title: 'In Claude oder ChatGPT, im Browser',
      steps: [
        'Laden Sie md2nativedocx-skill.zip mit der Schaltfläche oben herunter und entpacken Sie die Datei nicht. Mehr ist nicht zu installieren.',
        'Öffnen Sie in Claude die Plugins, fügen Sie eines hinzu und laden Sie die Datei hoch. Die Codeausführung muss in den Einstellungen erlaubt sein.',
        'Öffnen Sie in ChatGPT die Plugins, dann die Skills, fügen Sie einen hinzu und laden Sie die Datei hoch. OpenAI bietet dies nur in manchen Tarifen an.',
        'Bitten Sie in einem neuen Chat um ein Word-Dokument. Es entsteht in der Arbeitsumgebung des Assistenten: md2nativedocx erhält nichts.',
      ],
    },
    stepsTitle: 'In einem Coding-Agenten',
    steps: [
      'Installieren Sie Node.js und Pandoc (pandoc.org), falls sie noch nicht auf Ihrem Rechner sind: Der Skill führt die Kommandozeile aus.',
      'Installieren Sie in Claude Code das Plugin; für die anderen Agenten fügen Sie den Skill wie unten gezeigt mit npx skills hinzu.',
      'Bitten Sie um ein Word-Dokument. Der Agent konvertiert im Ordner Ihres Projekts und sagt Ihnen, welche Warnungen bleiben.',
    ],
  },
  developers: {
    title: 'Für Entwickler: die md2nativedocx-Engine als npm-Bibliotheken',
    description: 'npm-Bibliotheken, gemeinfrei (CC0): Mermaid als natives Word-XML, ganze .docx- oder .pptx-Dateien und ein Lua-Filter für Ihre Pandoc-Kette.',
    titleLead: 'Die Engine',
    titleAccent: 'in Ihrem eigenen Code',
    tagline: 'Die Bibliotheken hinter der Erweiterung, dem MCP-Server und dieser Website, auf npm und gemeinfrei: ein Diagramm als Word-XML rendern, ein ganzes Dokument aus Node konvertieren oder die Diagramme in Ihren eigenen Pandoc-Befehl holen.',
    catalog: 'Für Entwickler',
    catalogText: 'renderDiagram(), convert() und der Pandoc-Filter, auf npm.',
    features: [
      { title: '@md2nativedocx/core', text: 'renderDiagram() wandelt ein Mermaid- oder PlantUML-Diagramm in Word-XML um: Formen, SmartArt oder ein Diagramm, mit den Teilen, die es braucht. TypeScript, ohne Pandoc, in Node oder im Browser.' },
      { title: '@md2nativedocx/cli', text: 'convert() schreibt aus Markdown eine ganze .docx oder .odt als Buffer, mit allen Optionen der Kommandozeile. Pandoc muss installiert sein.' },
      { title: '@md2nativedocx/pptx', text: 'exportPptx() wandelt die Mermaid-Blöcke eines Markdown-Texts in eine .pptx um, eine Folie pro Diagramm, als bearbeitbare Formen.' },
      { title: '@md2nativedocx/pandoc-filter', text: 'Der Lua-Filter, den die Kommandozeile in Pandoc ausführt. Allein zeichnet pandoc -L md2nativedocx.lua die Diagramme als Formen; SmartArt und Word-Diagramme brauchen die Kommandozeile.' },
    ],
    stepsTitle: 'Loslegen',
    steps: [
      'npm install @md2nativedocx/core, um einzelne Diagramme zu rendern, oder @md2nativedocx/cli für ganze Dokumente (mit installiertem Pandoc).',
      'Jede exportierte Funktion und jeder Typ ist in seinem Paket dokumentiert: Ihr Editor zeigt es beim Tippen an.',
      'Der Code ist gemeinfrei (CC0-1.0). Seine Architektur und die Sicherheitsregeln, denen er folgt, stehen auf GitHub.',
    ],
  },
};

/** The commitments page (commitments.mjs, CommitmentsText). */
export const commitmentsText = {
  title: 'Unsere Grundsätze: Qualität, Standards und Sicherheit',
  description: 'Was md2nativedocx vor jeder Version prüft, im echten Word und gegen dessen Schema, welchen Standards es folgt und was es nie in ein Dokument schreibt.',
  titleLead: 'Was wir versprechen',
  titleAccent: 'und wie wir es prüfen',
  tagline: 'Ein Dokument, das Sie weitergeben, muss sich öffnen lassen, richtig aussehen und sicher sein. Hier steht, was md2nativedocx vor jeder Version prüft, welchen Standards es folgt und was es nie tut.',
  sections: [
    {
      title: 'Was wir vor jeder Version prüfen',
      items: [
        { title: 'Die Regeln von Word selbst', text: 'Jede Änderung konvertiert eine Reihe von Testdokumenten und lässt sie vom Open XML SDK von Microsoft gegen das Schema prüfen, das Word durchsetzt; .odt-Dateien werden gegen das OpenDocument-Schema geprüft. Die Diagramme, die md2nativedocx zeichnet, müssen ohne einen einzigen Fehler bestehen.' },
        { title: 'In echtem Word geöffnet', text: 'Eine Änderung am Aussehen eines Diagramms wird vor der Veröffentlichung in Word für den Desktop geöffnet, bei .odt in LibreOffice. Die beiden sind sich nicht immer einig, bestandene Tests reichen also nicht.' },
        { title: 'Windows, macOS und Linux', text: 'Die Tests laufen bei jeder Änderung auf allen drei Systemen, überall mit derselben festgelegten Pandoc-Version.' },
        { title: 'Text von irgendwem', text: 'Beschriftungen können von jedem stammen, auch von einem KI-Assistenten. Jede wird maskiert, bevor sie ins Dokument gelangt, und der Diagrammleser wird mit Unmengen zufälliger Eingaben getestet, nicht nur mit Beispielen.' },
      ],
    },
    {
      title: 'Die Standards, denen wir folgen',
      items: [
        { title: 'Markdown, gelesen von Pandoc', text: 'md2nativedocx schreibt keinen eigenen Markdown-Leser. Pandoc, der Referenz-Dokumentkonverter, liest Überschriften, Listen, Tabellen, Fußnoten, Aufgabenlisten, LaTeX-Formeln und YAML-Kopfdaten und schreibt sie als Word-Formatvorlagen und -Formeln.' },
        { title: 'Mermaid, an Mermaid gemessen', text: `Von den ${C.examples} offiziellen Beispielen von Mermaid ${C.version} werden ${C.clean} (${P}\u00a0%) ohne einen einzigen Hinweis konvertiert, und keines schlägt fehl. Bei jeder Änderung wird jedes außerdem mit dem verglichen, was Mermaid selbst daraus liest, Knoten für Knoten und Verbindung für Verbindung.` },
        { title: 'Office-Dateien nach Norm', text: '.docx und .pptx folgen Office Open XML (ECMA-376), .odt folgt OpenDocument 1.3 (OASIS). Diagramme werden zu dem, was Word und PowerPoint selbst erzeugen: Formen mit verbundenen Verbindern, SmartArt und Word-Diagramme mit ihren Daten.' },
        { title: 'Jede Sprache, jede Schrift', text: 'Die Website spricht sieben Sprachen, darunter Arabisch, die VS-Code-Erweiterung sechs. Beschriftungen in jeder Schrift, mit Akzenten, kyrillisch, chinesisch oder arabisch, werden so vermessen, dass sie in ihre Kästen passen, chinesische Zeichen in voller Breite, und in Word für den Desktop geprüft.' },
      ],
    },
    {
      title: 'Was wir nie tun',
      items: [
        { title: 'Ihren Text irgendwohin senden', text: 'Diese Website konvertiert in Ihrem Browser, und ihre Seiten dürfen keine andere Website kontaktieren. Das Word-Add-in konvertiert in Word; seine Seiten laden von außerhalb nur Microsofts Office.js, das Microsoft für jedes Add-in vorschreibt. Die VS-Code-Erweiterung, die Kommandozeile und der MCP-Server konvertieren auf Ihrem eigenen Rechner.' },
        { title: 'Etwas Aktives in eine Datei schreiben', text: 'Kein Makro, kein Skript, kein Link, dem Word oder LibreOffice folgen würde, um etwas abzurufen: Der Mechanismus hinter dem Follina-Angriff bleibt aus jeder Datei heraus, die md2nativedocx schreibt.' },
        { title: 'Ungeprüftes ausführen', text: 'Pandoc ist die offizielle Version seiner Autoren, vor dem Start anhand ihres veröffentlichten Fingerabdrucks geprüft, auf dieser Website wie in der VS-Code-Erweiterung. PlantUML wird nie ausgeführt: Sein Text wird vom eigenen Code von md2nativedocx gelesen, und einem !include wird nicht gefolgt.' },
        { title: 'Den Code verbergen', text: 'md2nativedocx ist vollständig gemeinfrei (CC0) und auf GitHub. Seine npm-Pakete werden von GitHub Actions mit Herkunftsnachweis veröffentlicht, nie vom Rechner einer Person.' },
      ],
    },
    {
      title: 'Wenn etwas nicht stimmt',
      items: [
        { title: 'Nichts verschwindet stillschweigend', text: 'Ein noch nicht gezeichneter Diagrammtyp wird zu einem sichtbaren Hinweis im Dokument, und jede Konvertierung listet ihre Hinweise auf: eine ignorierte Option, ein Symbol, das ein Dokument nicht zeigen kann.' },
        { title: 'Ein gemeldetes Problem wird zum Test', text: 'Melden Sie es auf GitHub. Ein falsch dargestelltes Diagramm wird zu einem Test, damit derselbe Fehler nicht unbemerkt wiederkommt.' },
      ],
    },
  ],
};

const FENCE = '```';

/** The example each page loads: it produces what that page announces (scripts/check-examples.mjs). */
export const examples = {
  'markdown-to-word': `---
title: Release-Rückblick
---

# Wo wir stehen

Das Release kam pünktlich. Dieser Bericht zeigt, **wie es abläuft**, wer mit wem spricht und was als Nächstes kommt.

## Wie eine Änderung ausgeliefert wird

${FENCE}mermaid
flowchart TD
  A[Pull-Request] --> B{Review}
  B -- angenommen --> C[Merge]
  B -- Änderungen --> A
  C --> D[(Release)]
${FENCE}

## Wer ruft wen auf

${FENCE}mermaid
sequenceDiagram
  participant U as Nutzer
  participant A as App
  participant S as Server
  U->>A: Exportieren
  A->>S: Konvertieren
  S-->>A: Dokument
  A-->>U: Download
${FENCE}

## Wohin die Zeit ging

${FENCE}mermaid
pie title Aufgewendete Zeit
  "Build" : 45
  "Tests" : 30
  "Review" : 25
${FENCE}

## Nächste Schritte

${FENCE}mermaid
mindmap
  root((Nächstes Release))
    Qualität
      Mehr Tests
      Schnellere CI
    Nutzer
      Feedback
      Dokumentation
${FENCE}

## Datenmodell

${FENCE}plantuml
class Dokument
class Diagramm
class Form
Dokument <|-- Bericht
Diagramm <|-- Flussdiagramm
Diagramm <|-- Sequenz
${FENCE}

| Thema | Verantwortlich | Status |
|-------|----------------|--------|
| Tests | Ana | Erledigt |
| Doku | Lea | In Arbeit |
`,
  'mermaid-to-word': `${FENCE}mermaid
flowchart TD
  A[Störung gemeldet] --> B{Schwere?}
  B -- hoch --> C[Bereitschaft anrufen]
  B -- niedrig --> D[Ticket öffnen]
  C --> E[Nachbetrachtung]
${FENCE}
`,
  'plantuml-to-word': `# Einen Bericht speichern

${FENCE}plantuml
@startuml
actor Nutzer
participant App
database Speicher
Nutzer -> App: Bericht speichern
App -> Speicher: Schreiben
Speicher --> App: OK
App --> Nutzer: Gespeichert
@enduml
${FENCE}

# Prüfablauf

${FENCE}plantuml
@startuml
start
:Entwurf schreiben;
if (Geprüft?) then (ja)
  :Veröffentlichen;
else (nein)
  :Überarbeiten;
endif
stop
@enduml
${FENCE}
`,
  'mermaid-to-powerpoint': `# Wie eine Anfrage bearbeitet wird

${FENCE}mermaid
flowchart LR
  A[Anfrage] --> B{Vollständig?}
  B -- ja --> C[Bearbeiten]
  B -- nein --> D[Nachfragen]
  D --> A
${FENCE}

# Wer mit wem spricht

${FENCE}mermaid
sequenceDiagram
  participant K as Kunde
  participant S as Support
  participant T as Team
  K->>S: Ticket öffnen
  S->>T: Eskalieren
  T-->>S: Beheben
  S-->>K: Antworten
${FENCE}

# Wohin die Zeit geht

${FENCE}mermaid
pie
  "Support" : 40
  "Entwicklung" : 45
  "Besprechungen" : 15
${FENCE}
`,
  'markdown-to-libreoffice': `---
title: Einarbeitung
---

# Erster Tag

Alle neuen Kolleginnen und Kollegen gehen denselben Weg. Das Flussdiagramm unten besteht aus **LibreOffice-Formen**: Verschieben Sie ein Feld, und seine Pfeile folgen.

${FENCE}mermaid
flowchart TD
  A[Ankunft] --> B{Laptop bereit?}
  B -- ja --> C[Konten und Zugänge]
  B -- nein --> D[Leihgerät]
  D --> C
  C --> E[Vorstellung im Team]
${FENCE}

## Wer macht was

| Schritt | Verantwortlich |
|---------|----------------|
| Laptop | IT |
| Konten | IT |
| Vorstellung | Teamleitung |
`,
  'markdown-to-pdf': `---
title: Quartalsbericht
---

# Zusammenfassung

Das Flussdiagramm unten wird als Vektorgrafik gezeichnet: Zoomen Sie beliebig hinein, es bleibt scharf.

${FENCE}mermaid
flowchart LR
  A[Anfrage] --> B{Vollständig?}
  B -- ja --> C[Bearbeiten]
  B -- nein --> D[Details erfragen]
${FENCE}

## Ergebnisse

| Quartal | Geschlossene Tickets |
|-------|-------|
| Q1 | 42 |
| Q2 | 57 |
`,
};

/** Datenschutzerklärung, Nutzungsbedingungen und Hilfeseite (text-pages.mjs, TextPageText). */
export const policyText = {
  enterprise: {
    title: 'Markdown in Word für Unternehmen, auf eigenen Rechnern',
    description: 'md2nativedocx im Unternehmen: Open Source (CC0), Umwandlung auf eigenen Rechnern, ohne Konto und Lizenzgebühr. Fakten für Sicherheit und Recht.',
    titleLead: 'Für Ihre Organisation,',
    titleAccent: 'mit Nachweis',
    tagline: 'Kostenlos, Open Source und nichts zu verhandeln: Dokumente werden auf Ihren eigenen Rechnern konvertiert. Diese Seite gibt IT, Sicherheit und Rechtsabteilung, was sie brauchen, um es selbst zu prüfen, einschließlich der Grenzen.',
    sections: [
      {
        title: 'Prüfen Sie es selbst',
        items: [
          { title: 'Trennen Sie das Netzwerk', text: 'Öffnen Sie den Konverter, warten Sie, bis er bereit ist, und trennen Sie dann die Verbindung: WLAN aus, Kabel raus. Fügen Sie einen Text ein und laden Sie das Word-Dokument herunter. Das funktioniert, weil nichts gesendet werden muss. Genau diesen Test führen wir mit angehaltenem Server der Website durch.' },
          { title: 'Sehen Sie, was die Seite sendet', text: 'Öffnen Sie die Entwicklertools des Browsers (F12), Registerkarte Netzwerk, und konvertieren Sie ein Dokument. Sie sehen, wie die Seite ihre eigenen Dateien lädt, und keine Anfrage, die Ihren Text enthält.' },
          { title: 'Der Browser setzt es durch', text: 'Jede Konverterseite trägt eine Sicherheitsrichtlinie, die der Browser anwendet: kein Kontakt zu einer anderen Website, kein Skript von anderswo. Die Website selbst besteht aus einfachen Dateien auf GitHub Pages, ohne ein Programm dahinter, das ein Dokument empfangen könnte.' },
          { title: 'Lesen Sie den Code', text: 'Er ist vollständig öffentlich, samt Verlauf. Die npm-Pakete werden von GitHub Actions gebaut und tragen einen signierten Nachweis des Commits, aus dem sie stammen.' },
        ],
      },
      {
        title: 'Vier Wege der Bereitstellung',
        items: [
          { title: 'Im Browser, ohne Installation', text: 'Schicken Sie Ihre Teams auf diese Website oder hosten Sie eine eigene Kopie: Sie ist ein Ordner mit einfachen Dateien, den Sie aus dem Repository bauen und per HTTPS in Ihrem Intranet bereitstellen können.' },
          { title: 'VS Code, ohne Administratorrechte', text: 'Die Erweiterung wird für einen Benutzer installiert. In einem abgeschotteten Netz holt sie Pandoc und .NET von Ihrem internen Mirror, weiterhin anhand ihres Fingerabdrucks geprüft, mit Einstellungen, die Sie per GPO oder Intune verteilen.' },
          { title: 'In Word, für alle', text: 'Ein Microsoft-365-Administrator kann das Add-in über sein Manifest bereitstellen. Es ist noch nicht im Store von Microsoft. Seine Seiten kommen von dieser Website, Office.js von Microsoft.' },
          { title: 'In Pipelines und KI-Assistenten', text: 'Die Kommandozeile und der MCP-Server laufen auf Ihren Rechnern, mit Node.js und Pandoc. Die Sandbox-Option verhindert, dass ein Text Pandoc eine Datei oder Adresse lesen lässt; im MCP-Server ist sie immer aktiv. Das Modell des Assistenten kann anderswo gehostet sein: Das entscheiden Sie.' },
        ],
      },
      {
        title: 'Was Ihre Teams fragen werden',
        items: [
          { title: 'Recht und Einkauf', text: 'Der Code ist gemeinfrei (CC0): keine Gebühr, keine Arbeitsplatzlizenzen, kein Vertrag, kommerzielle Nutzung eingeschlossen. Pandoc, unter der GNU GPL, läuft als eigenes Programm und wird nicht verändert.' },
          { title: 'Personenbezogene Daten', text: 'Kein Konto, keine Besuchsstatistik, und kein Dokument erreicht uns je. GitHub, wo die Website gehostet ist, erhält die technischen Daten jedes Besuchs, etwa die IP-Adresse.' },
          { title: 'Sicherheit', text: 'Die Risiken und der Umgang mit jedem einzelnen sind veröffentlicht: feindlicher Text, präparierte Dateien, Abhängigkeiten, Downloads. Die erzeugten Dateien enthalten weder Makros noch Skripte.' },
          { title: 'Ihre Word-Vorlage', text: 'Geben Sie der Erweiterung oder der Kommandozeile die .docx Ihres Unternehmens: Formatvorlagen, Schriften, Kopf- und Fußzeilen gelten dann für jedes Dokument.' },
        ],
      },
      {
        title: 'Vor der Entscheidung zu wissen',
        items: [
          { title: 'Eine Person, kein Supportvertrag', text: 'Das Projekt wird von einer Person öffentlich gepflegt. Es kommt ohne Gewährleistung und ohne zugesicherte Reaktionszeit. Da der Code gemeinfrei ist, kann Ihr eigenes Team eine Kopie pflegen, was auch geschieht.' },
          { title: 'Beginnen Sie mit einem Pilotprojekt', text: 'Probieren Sie es an einigen eigenen Dokumenten aus, mit Ihrer Vorlage und Ihrer Word-Version, bevor Sie es ausrollen. Für jeden Diagrammtyp ist aufgeführt, was aus ihm wird und wo die Grenzen liegen.' },
          { title: 'Noch eine Frage?', text: 'Stellen Sie sie in einem GitHub-Issue, ohne Vertrauliches: Die Antwort hilft auch der nächsten Organisation.' },
        ],
      },
    ],
  },
  privacy: {
    title: 'Datenschutzerklärung',
    description: 'md2nativedocx sammelt nichts: kein Konto, kein Cookie, keine Analyse. Ihre Dokumente werden auf Ihrem Computer umgewandelt und nie gesendet.',
    titleLead: 'Ihre Dokumente',
    titleAccent: 'bleiben bei Ihnen',
    tagline: 'Diese Erklärung gilt für jede Form von md2nativedocx: diese Website, das Word-Add-in, die VS-Code-Erweiterung, die Kommandozeile und den MCP-Server. Kurz gesagt: Wir erheben nichts, und Ihre Dokumente verlassen nie Ihren Computer.',
    sections: [
      {
        title: 'Was wir erheben',
        items: [
          { title: 'Nichts', text: 'Kein Konto, kein Cookie, keine Statistik, keine Werbung, keinerlei Tracking. md2nativedocx hat keinen eigenen Server, der irgendetwas über Sie empfangen könnte.' },
          { title: 'Ihre Dokumente', text: 'Die Konvertierung läuft auf Ihrem eigenen Computer: im Browser für diese Website, in Word für das Add-in, auf Ihrem Rechner für die Erweiterung, die Kommandozeile und den MCP-Server. Das Markdown, das Sie einfügen oder öffnen, und das Dokument, das Sie erhalten, werden nie hochgeladen.' },
          { title: 'Ihre Einstellungen', text: 'Das Add-in speichert seine Einstellungen (SmartArt, Diagramme, Darstellung, Symbolstil) im Speicher von Word auf Ihrem Computer. Sie werden weder synchronisiert noch gesendet.' },
          { title: 'Der Text Ihrer Diagramme, in Ihrem Dokument', text: 'Wenn Sie mit dem Add-in ein Diagramm einfügen, bleibt sein Mermaid- oder PlantUML-Text im Word-Dokument, damit er dort später bearbeitet werden kann. Word zeigt ihn nicht an, er wird aber mit der Datei weitergegeben. Eine Einstellung des Add-ins schaltet das ab, eine andere entfernt diese Texte aus einem Dokument.' },
        ],
      },
      {
        title: 'Was dennoch über das Netz geht',
        items: [
          { title: 'Das Laden der Seiten', text: 'Diese Website und die Seiten des Add-ins werden von GitHub Pages ausgeliefert. Wie jeder Hoster erhält GitHub die technischen Daten jeder Anfrage, etwa Ihre IP-Adresse, und verarbeitet sie nach seiner eigenen Datenschutzerklärung. Wir erhalten davon keine Protokolle, Statistiken oder Daten.' },
          { title: 'Microsofts Skript im Add-in', text: 'Microsoft verlangt, dass jedes Word-Add-in seine Bibliothek Office.js von Microsofts Servern lädt. Word tut das beim Öffnen des Add-ins, nach Microsofts Datenschutzerklärung, die auch Ihre Nutzung von Word abdeckt. Die Seiten des Add-ins laden kein anderes fremdes Skript, diese Website überhaupt keines.' },
          { title: 'Downloads der VS-Code-Erweiterung', text: 'Fehlt Pandoc oder die .NET-Laufzeit, lädt die Erweiterung sie vom offiziellen Herausgeber herunter und prüft sie vor dem Start gegen einen festgelegten Fingerabdruck. Angefordert wird nur die Datei: nichts über Sie oder Ihre Dokumente wird gesendet.' },
          { title: 'Bilder, auf die Ihr Markdown verweist', text: 'Mit der Erweiterung oder der Kommandozeile holt Pandoc ein Bild, das Ihr Markdown von einer Webadresse zeigt, um es ins Dokument zu setzen, wie jeder Konverter. Die Sandbox-Einstellung verbietet das; der MCP-Server läuft immer so, und diese Website und das Add-in holen nie etwas.' },
        ],
      },
      {
        title: 'Was Sie selbst teilen',
        items: [
          { title: 'Ein Problem melden', text: 'Wenn Sie ein Issue auf GitHub eröffnen, ist das, was Sie schreiben, öffentlich und unterliegt den Bedingungen von GitHub. Die Links 👍, 👎 und „Problem melden“ unter einer Konvertierung öffnen nur ein solches Issue, vorausgefüllt mit den Diagrammtypen, den Hinweisen der Konvertierung, den Versionen und Ihrem Browser oder Ihrer Word-Version; nie Ihr Dokument. Nichts wird übertragen, bevor Sie es senden, und Sie sehen vorher jedes Wort. Die Hinweise können Ihr Dokument zitieren: Lassen Sie Vertrauliches weg.' },
          { title: 'Sicherheitsmeldungen', text: 'Ein Sicherheitsproblem wird vertraulich gemeldet, über GitHubs private Meldung von Schwachstellen, die nur der Maintainer sieht.' },
        ],
      },
      {
        title: 'Diese Erklärung',
        items: [
          { title: 'Änderungen', text: 'Jede Änderung dieser Erklärung wird auf dieser Seite mit neuem Datum veröffentlicht, und ihre ganze Geschichte ist im Repository des Projekts öffentlich. md2nativedocx wird nichts zu erheben beginnen, ohne es zuerst hier zu sagen.' },
          { title: 'Ihre Rechte', text: 'Wenn Sie uns schreiben, verwenden wir Ihre Adresse und Ihre Nachricht nur, um Ihnen zu antworten. Nach der DSGVO können Sie unter ennead.studio@gmail.com Auskunft, Berichtigung oder Löschung verlangen oder der Verwendung widersprechen. Sie können sich auch bei Ihrer Datenschutzbehörde beschweren, in Frankreich bei der CNIL.' },
          { title: 'Fragen', text: 'md2nativedocx ist ein Open-Source-Projekt, herausgegeben von Ennead Studio (SAS, Versailles, Frankreich), das für diese Erklärung verantwortlich ist. Schreiben Sie an ennead.studio@gmail.com oder eröffnen Sie ein GitHub-Issue, wenn Ihre Frage öffentlich sein darf.' },
        ],
      },
    ],
  },
  legal: {
    title: 'Impressum',
    description: 'Wer md2nativedocx herausgibt und hostet: Ennead Studio, eine französische Gesellschaft in Versailles, und GitHub Pages. Angaben, Kontakt, Rechte.',
    titleLead: 'Wer steht hinter',
    titleAccent: 'md2nativedocx?',
    tagline: 'md2nativedocx wird von Ennead Studio herausgegeben, einem unabhängigen Studio in Versailles, Frankreich. Hier steht, wer wir sind, wer diese Website hostet und wie Sie uns erreichen.',
    sections: [
      {
        title: 'Herausgeber',
        items: [
          { title: 'Gesellschaft', text: 'Ennead Studio, vereinfachte Aktiengesellschaft französischen Rechts (SAS) mit einem Kapital von 1.000 €.' },
          { title: 'Registereintrag', text: 'RCS Versailles 994 368 595. USt-IdNr.: FR01994368595.' },
          { title: 'Sitz', text: '4 bis rue du Pont Colbert, 78000 Versailles, Frankreich.' },
          { title: 'Verantwortlich für den Inhalt', text: 'Nicolas Bridelance, Präsident von Ennead Studio.' },
          { title: 'Kontakt', text: 'Per E-Mail, bei allen Fragen zu dieser Website oder zu md2nativedocx.' },
        ],
      },
      {
        title: 'Hosting',
        items: [
          { title: 'GitHub Pages', text: 'Diese Website wird von GitHub, Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, USA, gehostet.' },
        ],
      },
      {
        title: 'Rechte und Daten',
        items: [
          { title: 'Geistiges Eigentum', text: 'Code und Texte von md2nativedocx sind gemeinfrei (CC0 1.0). Software Dritter und Marken gehören ihren Inhabern, wie die Nutzungsbedingungen erläutern.' },
          { title: 'Personenbezogene Daten', text: 'Diese Website setzt keine Cookies und führt keine Besucherstatistik. Die Datenschutzerklärung, unten auf jeder Seite verlinkt, nennt die Einzelheiten und Ihre Rechte.' },
        ],
      },
    ],
  },
  terms: {
    title: 'Nutzungsbedingungen',
    description: 'md2nativedocx ist kostenlos und gemeinfrei (CC0 1.0): Nutzen Sie es für alles, auch kommerziell. Es kommt ohne Gewährleistung.',
    titleLead: 'Frei nutzbar,',
    titleAccent: 'für jeden Zweck',
    tagline: 'Diese Bedingungen gelten für jede Form von md2nativedocx: diese Website, das Word-Add-in, die VS-Code-Erweiterung, die Kommandozeile und den MCP-Server.',
    sections: [
      {
        title: 'Ihre Rechte',
        items: [
          { title: 'Gemeinfrei', text: 'md2nativedocx ist unter CC0 1.0 Universal gemeinfrei gestellt. Sie dürfen es nutzen, kopieren, ändern und weitergeben, für jeden Zweck, auch kommerziell, ohne zu fragen und ohne zu zahlen.' },
          { title: 'Ihre Dokumente gehören Ihnen', text: 'md2nativedocx beansprucht keine Rechte an dem, was Sie schreiben, oder an den Dokumenten, die es für Sie erstellt.' },
        ],
      },
      {
        title: 'Software anderer',
        items: [
          { title: 'Pandoc', text: 'Die Konvertierung selbst erledigt Pandoc, freie Software unter der GNU GPL, Version 2 oder später, unverändert verwendet. Lizenz und Quellcode werden dort angeboten, wo es ausgeliefert wird.' },
          { title: 'Microsoft Word und Office.js', text: 'Das Add-in läuft in Word und nutzt Microsofts Office.js. Ihre Nutzung von Word und Office unterliegt weiterhin Microsofts eigenen Bedingungen.' },
          { title: 'Weitere Komponenten', text: 'Der übrige Fremdcode in der Website, dem Add-in und der Erweiterung behält seine eigene Open-Source-Lizenz; die Hinweise werden jeweils mitgeliefert.' },
        ],
      },
      {
        title: 'Keine Gewährleistung',
        items: [
          { title: 'Wie besehen', text: 'md2nativedocx wird ohne Mängelgewähr bereitgestellt, ohne ausdrückliche oder stillschweigende Gewährleistung, auch nicht für die Eignung zu einem bestimmten Zweck. Prüfen Sie jedes erzeugte Dokument, bevor Sie sich darauf verlassen oder es weitergeben.' },
          { title: 'Haftung', text: 'Soweit gesetzlich zulässig, haften seine Autoren für keinen Schaden aus seiner Nutzung, auch nicht für den Verlust von Daten oder Dokumenten. Nichts hier schränkt Rechte ein, die Ihnen das Gesetz unabdingbar gewährt.' },
        ],
      },
      {
        title: 'Namen und Änderungen',
        items: [
          { title: 'Marken', text: 'Microsoft, Word, PowerPoint und Office sind Marken der Microsoft Corporation; LibreOffice, Mermaid, PlantUML und Pandoc gehören ihren Inhabern. md2nativedocx ist ein unabhängiges Projekt, mit keinem von ihnen verbunden und von keinem unterstützt.' },
          { title: 'Änderungen', text: 'Jede Änderung dieser Bedingungen wird auf dieser Seite mit neuem Datum veröffentlicht, und ihre ganze Geschichte ist im Repository des Projekts öffentlich.' },
        ],
      },
    ],
  },
  support: {
    title: 'Hilfe',
    description: 'Hilfe zu md2nativedocx: das Handbuch, was aus jedem Diagramm wird, wie Sie ein Problem auf GitHub melden und wie Sie eine Sicherheitslücke vertraulich melden.',
    titleLead: 'Hilfe gesucht?',
    titleAccent: 'Hier finden Sie sie',
    tagline: 'md2nativedocx ist kostenlos und wird offen auf GitHub entwickelt. Hier finden Sie Antworten, und so melden Sie ein Problem, damit es behoben werden kann.',
    sections: [
      {
        title: 'Eine Antwort finden',
        items: [
          { title: 'Das Handbuch', text: 'Jede Option, jeder Diagrammtyp und jede Einstellung, mit Beispielen. Vorerst nur auf Französisch.' },
          { title: 'Was aus jedem Diagramm wird', text: 'Jeder Diagrammtyp von Mermaid und PlantUML, was daraus in Word, PowerPoint und LibreOffice wird, und seine bekannten Grenzen.' },
          { title: 'Bereits gestellte Fragen', text: 'Durchsuchen Sie die GitHub-Issues des Projekts: Ihre Frage hat vielleicht schon eine Antwort.' },
        ],
      },
      {
        title: 'Ein Problem melden',
        items: [
          { title: 'Ein Issue eröffnen', text: 'Schreiben Sie, was Sie getan haben, was Sie erwartet haben und was passiert ist, mit dem kleinsten Stück Markdown, das das Problem zeigt. Issues sind öffentlich: Entfernen Sie zuerst alles Vertrauliche.' },
          { title: 'Aus dem Word-Add-in', text: 'Schlägt eine Konvertierung fehl, kopiert „Technische Details kopieren“ im Bereich des Add-ins die Versionen und die Fehlermeldung, nie Ihr Dokument. Fügen Sie sie in das Issue ein.' },
          { title: 'Eine Verbesserung vorschlagen', text: 'Ideen, und Diagrammtypen, die Ihnen fehlen, sind als Issues ebenfalls willkommen.' },
        ],
      },
      {
        title: 'Sicherheit',
        items: [
          { title: 'Vertraulich melden', text: 'Eröffnen Sie für ein Sicherheitsproblem kein öffentliches Issue: Nutzen Sie GitHubs private Meldung von Schwachstellen, wie SECURITY.md erklärt.' },
        ],
      },
    ],
  },
};

/** The home page's showcase (home-showcase.mjs): same keys as en.mjs. @type {import('./en.mjs').HomeText} */
export const homeText = {
  convert: 'Markdown → Word',
  wordToMarkdown: 'Word → Markdown',
  privacyProof: 'So prüfen Sie es',
  alsoIn: 'Auch in {word}, {vscode}, {obsidian}, {cli} und für Ihre {agents}.',
  alsoInNames: { word: 'Word', vscode: 'VS Code', obsidian: 'Obsidian', cli: 'der Kommandozeile', agents: 'KI-Agenten' },
  heroShotAlt: 'Word mit einem Flussdiagramm „Onlineshop“ aus Formen: Ein Kästchen ist ausgewählt und zeigt seine Ziehpunkte.',
  heroWhere: ', ein Kästchen ausgewählt: Es lässt sich verschieben, seine Pfeile folgen.',
  apps: { word: 'Word', powerpoint: 'PowerPoint', libreoffice: 'LibreOffice Writer' },
  getTitle: 'Was aus Ihrem Text wird',
  getIntro: 'Aufnahmen von Word, PowerPoint und LibreOffice, per Skript erstellt und nur zugeschnitten. Der Text der Beispiele ist auf Englisch; was Word selbst am Rand hinzufügt, ist auf Französisch.',
  stamp: 'Nur mit md2nativedocx',
  tryIt: 'Beispiel öffnen',
  openDocx: '.docx öffnen',
  features: {
    smartart: {
      tab: 'SmartArt',
      title: 'Ein Zyklus wird echtes SmartArt',
      text: 'Prozesse, Zyklen, Organigramme und Mindmaps kommen als SmartArt an: Farben, Stil und Text ändern Sie über das Menüband von Word.',
      alt: 'Word mit einem Zyklus Planen, Tun, Prüfen, Handeln als SmartArt, ausgewählt.',
      where: ', eine SmartArt-Grafik, die man über das Menüband ändert.',
    },
    charts: {
      tab: 'Diagramme',
      title: 'Diagramme mit bearbeitbaren Daten',
      text: 'Kreis-, Balken-, Linien- und Netzdiagramme werden zu Word-Diagrammen. Rechtsklick, Daten bearbeiten: Die Tabelle öffnet sich.',
      alt: 'Word mit einem Balken- und Liniendiagramm der Websitebesucher, ausgewählt, und einem Kreisdiagramm des Marketingbudgets.',
      where: ', zwei Word-Diagramme mit ihren Daten.',
    },
    revisions: {
      tab: 'Überarbeitungen',
      title: 'Nachverfolgte Änderungen und Kommentare, in beide Richtungen',
      text: 'In CriticMarkup geschriebene Einfügungen, Löschungen und Kommentare werden zu Word-Überarbeitungen, die man annimmt oder ablehnt, mit ihrem Autor; die in Word gemachten kommen als CriticMarkup zurück.',
      alt: 'Word: Text mit unterstrichenen Einfügungen und am Rand angezeigten Löschungen, ein Flussdiagramm, seine Beschriftung, eine Tabelle und ein Kasten „Garantierte Frist“.',
      where: ', Einfügungen und Löschungen nachverfolgt, am Rand angezeigt.',
    },
    figures: {
      tab: 'Beschriftungen',
      title: 'Beschriftungen, Querverweise und Abbildungsverzeichnisse',
      text: 'Nummerierte Abbildungen und Tabellen, Verweise wie „Abbildung 1“, die Word aktuell hält, und Abbildungs- und Tabellenverzeichnisse, von Word gefüllt. Eine Zeile im Vorspann genügt: lof: true.',
      alt: 'Word: unter dem Titel ein Abbildungsverzeichnis und ein Tabellenverzeichnis mit Seitenzahlen.',
      where: ', Abbildungs- und Tabellenverzeichnis, von Word gefüllt.',
    },
    back: {
      tab: 'Zurück zu Markdown',
      title: 'Zurück zu Markdown, Diagramme inklusive',
      text: 'Eine in Word gelesene und korrigierte .docx wird wieder zu Markdown. Jedes Diagramm behält seinen Mermaid- oder PlantUML-Text in der Datei: Auf dem Rückweg finden Sie den Code wieder, mit den in Word gemachten Änderungen.',
      alt: 'Das Flussdiagramm „Onlineshop“ in Word, aus dem sein Mermaid-Code zurückkommt.',
      where: ', das Dokument, aus dem der Code zurückkommt.',
    },
    pptx: {
      tab: 'PowerPoint',
      title: 'Dasselbe Diagramm als Folie',
      text: 'Wählen Sie .pptx: Jedes Diagramm wird eine Folie aus PowerPoint-Formen, betitelt mit der Zwischenüberschrift davor.',
      alt: 'PowerPoint mit der Folie „Online shop“ aus Formen.',
      where: ', eine Folie aus Formen.',
    },
    odt: {
      tab: 'LibreOffice',
      title: 'Und als .odt, mit echten Zeichnungen',
      text: 'Für LibreOffice und Verwaltungen, die OpenDocument verlangen: Flussdiagramme sind LibreOffice-Zeichnungen, Verbinder inklusive.',
      alt: 'LibreOffice Writer mit einem Flussdiagramm aus Formen: eine orange Entscheidung, violette Schritte, eine Gruppe Versand.',
      where: ', eine LibreOffice-Zeichnung mit ihren Verbindern.',
    },
  },
  pandocTitle: 'Und der Rest des Dokuments',
  pandocIntro: 'Überschriften, Tabellen, Formeln, Zitate, Fußnoten: in Word-Formatvorlagen, als hätten Sie sie getippt.',
  pandocText: 'Diesen Teil schreibt Pandoc, der Dokumentkonverter von John MacFarlane und seinen Mitwirkenden, und er macht das sehr gut. Wir haben ihn für Word eingestellt.',
  pandocAlt: 'Eine Word-Seite: eine Überschrift, ein Absatz mit Fußnotenzeichen und Zitat, eine Formel, eine Budgettabelle mit Beschriftung, ein Abschnitt Literatur.',
  pandocWhere: ', die Seite, wie Word sie zeigt.',
};

/** The home page's own examples (home-showcase.mjs): same keys as en.mjs. */
export const tryExamples = {
  shapes: `# Onlineshop

${FENCE}mermaid
flowchart TD
  user([Kunden]) --> fw{Firewall}
  fw -->|Blockiert| log[Sicherheitsprotokoll]
  fw -->|Erlaubt| lb[Lastverteiler]
  subgraph cloud [Private Cloud]
    app1[Webserver 1]
    app2[Webserver 2]
    db[(Kundendatenbank)]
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
  smartart: `# Von der Idee zum Start

${FENCE}mermaid
flowchart LR
  A[Idee] --> B[Entwurf] --> C[Entwicklung] --> D[Start]
${FENCE}

# Wer macht was

${FENCE}mermaid
flowchart TD
  D[Leitung] --> V[Vertrieb]
  D --> P[Produkt]
  D --> S[Support]
  P --> W[Web]
  P --> M[Mobil]
${FENCE}

# Nächste Version

${FENCE}mermaid
mindmap
  root((Nächste Version))
    Qualität
      Mehr Tests
      Schnellere CI
    Nutzer
      Rückmeldungen
      Dokumentation
${FENCE}
`,
  charts: `# Halbjahresbilanz

${FENCE}mermaid
xychart-beta
  title "Website-Besucher (Tausend)"
  x-axis [Jan, Feb, Mär, Apr, Mai, Jun]
  y-axis "Tausend" 0 --> 60
  bar "Besucher" [12, 18, 24, 31, 40, 52]
  line "Ziel" [10, 16, 22, 30, 38, 50]
${FENCE}

${FENCE}mermaid
pie
  title Marketingbudget
  "Soziale Medien" : 42
  "Messen" : 23
  "Inhalte" : 20
  "Werbung" : 15
${FENCE}
`,
  pandoc: `---
title: Machbarkeitsstudie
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

# Kosten

Die Gesamtkosten folgen der üblichen Formel[^1], aufgestellt schon in der ersten Studie [@knuth]:

$$C = \\sum_{k=1}^{n} \\frac{q_k \\, p_k}{(1 + r)^k}$$

| Posten | Jahr 1 | Jahr 2 | Änderung |
|:-------|-------:|-------:|---------:|
| Hardware | 12.000 € | 4.000 € | −67 % |
| Lizenzen | 3.500 € | 3.600 € | +3 % |
| Schulung | 2.000 € | 500 € | −75 % |
| **Summe** | **17.500 €** | **8.100 €** | **−54 %** |

: Budget über zwei Jahre

Das Layout folgt den Grundsätzen von @lamport, besonders bei Tabellen.

[^1]: Mit $r$ dem Diskontsatz, $q_k$ und $p_k$ Menge und Preis im Jahr $k$.

# Literatur
`,
  document: `---
title: Start des Online-Dienstes
lang: de-DE
revision-author: Jonas Weber
revision-date: 2026-12-16
lof: true
lot: true
---

# Der Weg eines Antrags

Jeder Antrag durchläuft drei Schritte, beschrieben in @fig:weg. Ihre {~~ mittlere ~> mediane ~~} Dauer steht in
@tbl:dauer{++, gemessen im letzten Quartal++}.

${FENCE}{.mermaid #fig:weg caption="Der Weg eines Antrags"}
flowchart LR
  A[Antrag erhalten] --> B{Vollständig?}
  B -->|ja| C[Bearbeitung]
  B -->|nein| D[Kunde erinnern]
  C --> E[Antwort versandt]
${FENCE}

| Schritt | Dauer | Zuständig |
|---|---:|---|
| Prüfung | 1 T | Empfang |
| Bearbeitung | 3 T | Sachbearbeitung |
| Antwort | 1 T | Empfang |

: Dauer je Schritt {#tbl:dauer}

> [!IMPORTANT] Garantierte Frist
> Ein vollständiger Antrag wird in höchstens {--sieben--}{++fünf++} Arbeitstagen beantwortet.

{==Die automatische Erinnerung==}{>>Vor dem Start mit der Rechtsabteilung klären.<<} geht nach
zwei Tagen ohne Antwort des Kunden hinaus.
`,
};

/** The labels of the draw.io → Word page's example (drawio-example.mjs). */
export const drawioExample = {
  file: 'bestellung.drawio',
  pages: ['Bestellabwicklung', 'System'],
  received: 'Bestellung eingegangen',
  inStock: 'Auf Lager?',
  yes: 'Ja',
  no: 'Nein',
  ship: 'Versenden',
  supplier: 'Beim Lieferanten bestellen',
  invoice: 'Rechnung',
  browser: 'Browser',
  cloud: 'Private Cloud',
  web: 'Webserver',
  orders: 'Bestellungen',
  mail: 'E-Mail',
};
