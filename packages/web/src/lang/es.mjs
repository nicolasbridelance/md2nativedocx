/** The site in Spanish: same keys as en.mjs. Word's own Spanish names where the page points to them (Editar datos, lienzo de dibujo). */

import { MERMAID_CONFORMANCE as C, MERMAID_CLEAN_PERCENT as P } from '../mermaid-conformance.mjs';

/** @type {import('./en.mjs').Messages} */
export const messages = {
  lang: 'es',
  eyebrow: 'Gratuito y de código abierto (CC0) · convertido en su ordenador',
  proofShapes: 'Cada cuadro es una forma de Word que puede reescribir y mover',
  proofSmartArt: 'SmartArt y gráficos de Word con datos editables',
  // The drawing beside the heading: a flowchart's three boxes, and their Mermaid source.
  heroDraft: 'Esbozo',
  heroReview: 'Revisar',
  heroPublish: 'Publicar',
  // The link-preview image's description.
  ogImageAlt: 'Código Mermaid convertido en una página de Word cuyos cuadros de diagrama de flujo son formas editables',
  navGithub: 'GitHub',
  skipToContent: 'Ir al contenido',
  privacy: 'Su texto se queda en su ordenador. Compruébelo: cuando la página haya cargado, corte la red. La conversión sigue funcionando.',
  languageMenu: 'Idioma',
  editorLabel: 'Su Markdown',
  openFile: 'Abrir un archivo .md, .docx o .drawio',
  loadExample: 'Cargar un ejemplo',
  clear: 'Borrar',
  dropHint: 'Suelte aquí un archivo Markdown, con sus imágenes o su carpeta, un archivo Word o un archivo draw.io',
  // The pictures the Markdown names (pictures.mjs). `names` is a list of file names.
  picturesMissing: (n, names) => (n === 1 ? `Falta una imagen: ${names}. Suéltela sobre el editor o añádala aquí. Se queda en su navegador.` : `Faltan ${n} imágenes: ${names}. Suéltelas sobre el editor, o su carpeta, o añádalas aquí. Se quedan en su navegador.`),
  picturesHere: (n) => (n === 1 ? '1 imagen añadida. Se queda en su navegador.' : `${n} imágenes añadidas. Se quedan en su navegador.`),
  picturesRefused: (names) => `No se han añadido: ${names}. Las imágenes deben ser PNG, JPEG, GIF, WebP o BMP, de 20 MB como máximo cada una y 100 MB en total.`,
  picturesAdd: 'Añadir imágenes',
  placeholder: '# Título\n\nEscriba o pegue aquí Markdown, con diagramas ```mermaid… o pegue contenido copiado de Word, Excel o PowerPoint.',
  exampleText: 'Ejemplo: sustitúyalo por su texto.',
  loadedFrom: (name) => `Desde ${name}`,
  charCount: (n) => `${n.toLocaleString('es')} caracteres`,
  docxChoose: 'Abra un documento de Word (.docx) o suéltelo aquí: obtendrá su contenido en Markdown, para copiarlo o descargarlo.',
  docxChooseButton: 'Elegir un documento de Word',
  docxBack: 'Tengo Markdown para convertir',
  docxReading: (name) => `Leyendo ${name} como Markdown…`,
  docxDone: (name) => `${name} es ahora Markdown, en el editor de arriba. Nada ha salido de su navegador.`,
  docxSave: 'Descargar el Markdown (.md)',
  docxZip: (n) => (n === 1 ? 'Descargar el Markdown y su imagen (.zip)' : `Descargar el Markdown y sus ${n} imágenes (.zip)`),
  docxTooLarge: (limit) => `Este documento ocupa más de ${limit} MB una vez descomprimido: leerlo puede ralentizar la página un rato.`,
  docxOpenAnyway: 'Abrirlo de todos modos',
  docxTooLargeNever: (limit) => `Este documento ocupa más de ${limit} MB una vez descomprimido, lo que esta página nunca lee.`,
  docxUnreadable: 'Este archivo no se puede leer como documento de Word:',
  docxFailed: 'No se pudo leer el documento de Word:',
  // A draw.io file opened or dropped (ADR 0017): it becomes a Word or LibreOffice document, the editor is not touched.
  drawioReady: (name) => `${name} es un archivo draw.io: cada página se convierte en formas editables, con sus flechas conectadas. El texto del editor no cambia.`,
  drawioFailed: 'No se pudo convertir el archivo draw.io:',
  // The draw.io → Word page: a file to choose, in place of the editor.
  drawioChoose: 'Elija un archivo .drawio o suéltelo aquí: cada una de sus páginas se convierte en formas editables, en Word o LibreOffice.',
  drawioChooseButton: 'Elegir un archivo draw.io',
  drawioTry: 'Probar con un ejemplo',
  drawioChosen: (name) => `${name} está listo: cada página se convierte en formas editables, con sus flechas conectadas.`,
  drawioOnly: (name) => `${name} no es un archivo .drawio. En draw.io, guarde su diagrama como .drawio y elija ese archivo.`,
  pasteReading: 'Contenido pegado como texto sin formato. Su formato llega en Markdown…',
  pasteDone: 'El contenido pegado es ahora Markdown. Deshacer (Ctrl+Z) recupera el texto sin formato.',
  pasteChanged: 'El contenido pegado queda como texto sin formato: se modificó antes de terminar la conversión. Péguelo de nuevo para tenerlo en Markdown.',
  pasteFailed: 'El contenido pegado queda como texto sin formato:',
  pastePicture: 'El portapapeles solo contiene una imagen. En PowerPoint o Excel, seleccione el texto o las celdas y luego copie.',
  pasteOpenFile: 'Word solo pone en el portapapeles una imagen de estos objetos. Para recuperar las imágenes, los SmartArt y los gráficos, abra aquí el archivo .docx.',
  viewLabel: 'Vista',
  viewMarkdown: 'Markdown',
  viewSplit: 'Lado a lado',
  viewPreview: 'Vista previa de Word',
  previewTitle: 'Vista previa del documento de Word',
  previewWaiting: 'La vista previa aparece en cuanto el motor está listo.',
  previewEngineDownload: (percent) => `El motor está llegando: ${percent} %`,
  previewEngineCache: (percent) => `Cargando el motor desde su navegador: ${percent} %`,
  previewSpeed: (speed) => `Su conexión: ${speed} MB/s`,
  previewTimeLeft: (left) => `quedan unos ${left}`,
  previewEmpty: 'Escriba Markdown: el documento de Word aparece aquí mientras escribe.',
  previewFailed: (message) => `Sin vista previa: ${message}`,
  previewNote: 'Una vista previa del contenido: Word compone las páginas y vuelve a dibujar algunos gráficos SmartArt (ciclos, cronologías).',

  engineTitle: 'Motor de conversión',
  engineWhy: '¿Por qué esperar?',
  engineWhyText: (mb, version) =>
    `El documento lo convierte Pandoc ${version}, el conversor de documentos de referencia, que se ejecuta aquí en su navegador y no en un servidor: así su texto se queda con usted. Su motor es un archivo de ${mb} MB (alrededor de una cuarta parte de eso para descargar). Su navegador lo guarda, así que la próxima vez la página estará lista casi al instante.`,
  engineIdle: 'Aún no cargado.',
  engineSaveData: 'Su navegador pide ahorrar datos, así que el motor (unos 17 MB) no se descargó automáticamente.',
  engineLoadNow: 'Descargar el motor',
  engineDownload: (percent, wire) =>
    `Descargando el motor: ${percent} %${wire ? ` (${wire.done} de ${wire.total} MB)` : ''}. Solo esta vez.`,
  engineCache: 'Cargando el motor desde el almacenamiento del navegador…',
  engineVerify: 'Comprobando que el archivo del motor es el publicado…',
  engineCompile: 'Preparando el motor (unos segundos, una vez por visita)…',
  engineReady: (seconds) => `Listo (${seconds} s). Ahora una conversión tarda como mucho unos segundos.`,
  engineUnsupported: 'Este navegador es demasiado antiguo para el conversor. Use una versión reciente de Chrome, Edge, Firefox o Safari.',
  engineNetwork: 'No se pudo descargar el motor. Compruebe su conexión y vuelva a intentarlo.',
  engineIntegrity: 'El archivo del motor no coincidía con su huella publicada, así que no se ejecutó. Vuelva a intentarlo; si vuelve a ocurrir, avísenos.',
  engineInternal: 'El motor no pudo iniciarse.',
  retry: 'Reintentar',

  optionsTitle: 'Opciones',
  optSmartArt: 'SmartArt',
  optSmartArtHint: 'Procesos, ciclos, árboles, mapas mentales y cronologías se convierten en SmartArt que puede cambiar de estilo en Word.',
  optCharts: 'Gráficos de Word',
  optChartsHint: 'Los gráficos circulares, de barras, de líneas y radiales se convierten en gráficos de Word con datos editables.',
  optSource: 'Conservar el texto de los diagramas en el archivo',
  optSourceHint: 'El texto Mermaid o PlantUML de cada diagrama viaja, invisible, dentro del .docx, para que el complemento de Word y la vuelta a Markdown lo lean tal como se escribió. Puede decir más que el dibujo (un comentario %%).',
  optToc: 'Tabla de contenido',
  optTocHint: 'Word la rellena al abrir el documento.',
  optLang: 'Idioma del documento',
  optLangHint: (tag) => `Word revisa en él la ortografía y la gramática. Vacío: el de su navegador, ${tag}. Un lang: en el Markdown tiene prioridad.`,
  optLangInvalid: (tag) => `No es una etiqueta de idioma como es-ES o en-GB: se usa el de su navegador, ${tag}.`,

  downloadAs: { docx: 'Descargar en Word (.docx)', pptx: 'Descargar en PowerPoint (.pptx)', odt: 'Descargar en LibreOffice (.odt)', drawio: 'Descargar en draw.io (.drawio)', pdf: 'Guardar como PDF' },
  downloadAgain: 'Descargar de nuevo',
  formatLegend: 'Elija qué crear',
  formatSuggested: 'Se propone PowerPoint porque este texto solo contiene diagramas. Elija Word para un documento.',
  formatNote: {
    docx: '',
    pptx: 'Todo el documento: cada encabezado ## empieza una diapositiva, un texto largo sigue en la siguiente y los diagramas se convierten en formas. Un texto con solo diagramas da una diapositiva por diagrama.',
    odt: 'Para LibreOffice Writer. Los diagramas de flujo se dibujan como formas; los demás tipos de diagramas aún no.',
    drawio: 'Una página de draw.io por diagrama, con el nombre del encabezado que lo precede. Se dibujan los diagramas de flujo, de clases, de estados, ER y de secuencia; los demás tipos se convierten en una nota. El texto alrededor de los diagramas se omite.',
    pdf: 'El documento tal como lo muestra la vista previa, desde la ventana de impresión del navegador: elija «Guardar como PDF». Los diagramas se ven nítidos a cualquier tamaño.',
  },
  preparingQueued: 'El documento se preparará en cuanto el motor esté listo…',
  preparing: 'Preparando el documento…',
  emptyInput: 'Aún no hay nada que descargar: primero escriba o pegue algo de Markdown.',
  downloadShortcut: 'Atajo: Ctrl+Intro (⌘+Intro en un Mac)',

  videoTitle: 'Véalo en Word',
  videoText: 'En 18 segundos, sin sonido: un diagrama Mermaid se abre en Word como formas. Se selecciona un cuadro, se cambia su texto y luego se mueve, y sus dos flechas lo siguen. Un script realiza los gestos en el Word real. Vídeo en inglés.',
  howTitle: 'Cómo funciona',
  how1Title: 'Escriba o pegue Markdown',
  how1Text: 'Títulos, tablas, listas, código, fórmulas y diagramas en bloques ```mermaid o ```plantuml. O abra un archivo: Markdown (.md, Quarto .qmd, R Markdown .Rmd), o un solo diagrama Mermaid (.mmd) o PlantUML (.puml).',
  how2Title: 'Convertido en su navegador',
  how2Text: 'Pandoc, el conversor de documentos de referencia, se ejecuta dentro de esta página. Los diagramas se dibujan como objetos nativos de Word, no como imágenes.',
  how3Title: 'Edítelo todo en Word',
  how3Text: 'Haga clic en un cuadro para reescribirlo, arrástrelo y sus flechas lo siguen, cambie el estilo de un SmartArt, modifique las cifras de un gráfico con Editar datos.',

  faqTitle: 'Preguntas',
  faqNativeQ: '¿Pueden los diagramas Mermaid convertirse en formas editables en Word, en lugar de imágenes?',
  faqNativeA: 'Sí, para eso sirve este conversor. La mayoría de los conversores de Markdown a Word, y Pandoc con un filtro Mermaid, insertan cada diagrama como una imagen PNG o SVG. Aquí cada cuadro es una forma de Word que puede reescribir, mover o cambiar de color, y sus flechas son conectores que siguen unidos cuando el cuadro se mueve. Procesos, ciclos, organigramas y mapas mentales se convierten en SmartArt; los gráficos circulares, de barras, de líneas y radiales, en gráficos de Word con Editar datos.',
  faqEditQ: '¿Cómo obtengo un diagrama Mermaid editable en Word?',
  faqEditA: 'Pegue el código Mermaid arriba y descargue el .docx, o pulse Copiar para Word y péguelo en su documento. Cada cuadro de un diagrama de flujo es una forma de Word: haga clic para cambiar su texto, muévalo o cambie su color, y sus flechas siguen unidas. Procesos, ciclos, organigramas y mapas mentales se convierten en SmartArt; los gráficos circulares, de barras, de líneas y radiales, en gráficos de Word con Editar datos. Sin instalar nada y sin cuenta.',
  faqWaysQ: 'Imagen, herramienta de dibujo o formas de Word: ¿qué elegir?',
  faqWaysA: 'Una imagen (PNG o SVG) sirve para un diagrama que nadie va a cambiar: para corregir una palabra, normalmente hay que volver al código y exportar de nuevo. Rehacerlo en una herramienta de dibujo da control total sobre la disposición, con una herramienta y un archivo más que mantener. Las formas de Word sirven para un documento que otros van a revisar o completar: editan el diagrama en el propio Word. El .docx descargado conserva además el código Mermaid, para volver a Markdown.',
  faqTypesQ: '¿Qué tipos de diagramas se admiten?',
  faqTypesA: 'Los 32 tipos de diagramas Mermaid, entre ellos diagrama de flujo, de secuencia, de clases, de estados, entidad-relación, Gantt, circular, mapa mental, cronología, C4, git graph, kanban y gráfico XY. También los diagramas PlantUML de secuencia, mapas mentales, WBS, Gantt, EBNF, JSON, de clases, de objetos, de entidad-relación, de estados, de actividad, de casos de uso, de componentes y de despliegue.',
  faqOneQ: 'Solo tengo un diagrama Mermaid. ¿Puedo convertir solo ese?',
  faqOneA: 'Sí. Pegue el código Mermaid solo, con o sin su cerca ```mermaid, o abra un archivo .mmd (.puml para PlantUML). Obtendrá un documento de Word con ese diagrama; Copiar para Word lo pone en el portapapeles, para pegarlo en un documento que ya tenga.',
  faqPrivateQ: '¿Se envía mi documento a un servidor?',
  faqPrivateA: 'No. La página descarga una vez Pandoc y el motor de diagramas, y luego convierte en su ordenador. Su texto nunca sale del navegador, lo que puede comprobar en sus herramientas de desarrollo: la página no tiene permitido contactar con ningún otro sitio.',
  faqOpenQ: '¿Es de código abierto? ¿Puedo usarlo en el trabajo?',
  faqOpenA: 'Sí a las dos preguntas. Todo el código está en GitHub, en el dominio público (CC0): úselo, modifíquelo y compártalo, también con fines comerciales, sin pedir permiso ni pagar. No hay cuenta, ni marca de agua en sus páginas, ni contador de visitas. El archivo lleva la firma del proyecto, la misma para todos, que no dice nada de usted. La conversión se hace en su propio ordenador, en este sitio igual que en la extensión de VS Code y en la línea de comandos.',
  faqFormatsQ: '¿Puedo obtener PowerPoint o LibreOffice en lugar de Word?',
  faqFormatsA: 'Sí. PowerPoint (.pptx) convierte todo el documento en diapositivas, una por encabezado ##, con los diagramas hechos de formas editables. LibreOffice (.odt) dibuja los diagramas de flujo como formas nativas de LibreOffice; los demás tipos de diagramas aún no se dibujan allí. draw.io (.drawio) da una página por diagrama, con las formas de draw.io.',
  faqDocumentQ: '¿Se convierte bien el resto del documento?',
  faqDocumentA: 'Sí, lo convierte Pandoc: títulos como estilos de título de Word, tablas, listas, notas al pie, código y fórmulas LaTeX como ecuaciones de Word. La extensión de VS Code y la línea de comandos aplican además la plantilla de Word y el diseño de página de su empresa.',

  faqPasteQ: '¿Cómo pongo el diagrama en un documento que ya tengo?',
  faqPasteA: 'Pulse Copiar para Word y pegue con Ctrl+V: los cuadros y flechas llegan como formas de Word en un lienzo de dibujo, aún editables. SmartArt y gráficos también llegan como formas; para conservarlos como SmartArt y gráficos, abra el archivo descargado y copie el diagrama desde allí.',
  faqPlantUmlQ: '¿Necesito Java o un servidor PlantUML?',
  faqPlantUmlA: 'No. md2nativedocx lee el texto PlantUML con su propio código y dibuja el diagrama él mismo: PlantUML nunca se ejecuta y no se envía nada. Un !include no se sigue; la página se lo indica.',
  faqPlantUmlTypesQ: '¿Qué diagramas PlantUML se admiten?',
  faqPlantUmlTypesA: 'Diagramas de secuencia, mapas mentales, WBS, Gantt, EBNF, JSON, de clases, de objetos, de entidad-relación, de estados, de actividad, de casos de uso, de componentes y de despliegue, dibujados como formas de Word que puede reescribir y mover. Los demás tipos de diagramas PlantUML aún no se dibujan. Los diagramas Mermaid pueden estar en el mismo documento.',
  faqSlidesQ: '¿Qué va en cada diapositiva?',
  faqSlidesA: 'La parte de su documento que va bajo un encabezado ##: su texto, sus listas y sus tablas, con sus diagramas como formas de PowerPoint. Lo que no cabe sigue en la diapositiva siguiente, sin cortarse. Un texto con solo diagramas da un diagrama por diapositiva, titulada con el encabezado justo encima.',
  faqOdtQ: '¿Qué diagramas se dibujan en LibreOffice?',
  faqOdtA: 'Los diagramas de flujo, como formas nativas de LibreOffice cuyos conectores siguen unidos cuando se mueve un cuadro. Los demás tipos de diagramas Mermaid aún no se dibujan en .odt: cada uno queda como una nota. El resto del documento (títulos, tablas, listas, fórmulas) se convierte como de costumbre.',
  faqPdfQ: '¿Cómo obtengo un PDF y son nítidos los diagramas?',
  faqPdfA: 'Pulse Guardar como PDF: la ventana de impresión de su navegador se abre solo con el documento y usted elige «Guardar como PDF» como destino. El texto sigue siendo seleccionable y los diagramas se dibujan como gráficos vectoriales, así que siguen nítidos con cualquier zoom. No se sube nada: es su propio navegador quien crea el PDF.',
  faqDrawioQ: '¿Puede un diagrama de draw.io convertirse en formas editables en Word, en lugar de una imagen?',
  faqDrawioA: 'Sí, eso es lo que hace esta página. Exportado como imagen, un diagrama ya no se puede corregir en Word. Aquí cada cuadro se convierte en una forma de Word que puede reescribir, mover o recolorear, y sus flechas son conectores que siguen unidos cuando se mueve el cuadro. No hace falta draw.io ni para convertir el archivo ni para editar el resultado.',
  faqDrawioKeptQ: '¿Qué se conserva de mi archivo draw.io?',
  faqDrawioKeptA: 'Las formas, su posición, sus colores, sus líneas y su rotación, los carriles y las tablas, los conectores con sus codos y puntas de flecha, y el texto con su negrita, cursiva, subrayado y color. El tamaño y el tipo de letra no se conservan. Los iconos especializados (proveedores de nube, BPMN, puertas lógicas) se convierten en formas sencillas con su texto; las imágenes y los enlaces se omiten. La página enumera lo que ha cambiado después de cada conversión.',
  faqDrawioPagesQ: 'Mi archivo tiene varias páginas. ¿Qué pasa con ellas?',
  faqDrawioPagesA: 'Todas van al mismo documento, una tras otra, cada una bajo un título con su nombre. Una página más ancha que el papel se reduce para que quepa, y una nota le avisa si su texto queda demasiado pequeño para leerse.',
  faqDrawioIntoQ: '¿Cómo pongo el diagrama en un documento que ya tengo?',
  faqDrawioIntoA: 'Descargue el archivo de Word y ábralo, haga clic en el borde del dibujo para seleccionarlo, cópielo y péguelo en su documento. Sigue compuesto de formas editables.',
  catalogTitle: 'Otras conversiones',

  elsewhereTitle: 'También donde ya trabaja',
  getItOn: 'Disponible en',
  comingSoonTo: 'Próximamente en',
  featuresTitle: 'Qué hace',
  toolOthersTitle: 'Otras formas de usar md2nativedocx',
  converterTile: 'En su navegador',
  converterTileText: 'Convierta aquí mismo: nada que instalar, nada se envía a ningún sitio.',
  followGithub: 'Siga su avance en GitHub',

  stepsTitle: 'Conversión',
  stepWait: 'Esperando al motor',
  stepWaitDownload: (percent) => `Esperando al motor (descargado al ${percent} %)`,
  stepWaitPrepare: 'Esperando al motor (en preparación)',
  stepRead: 'Leyendo el Markdown',
  stepDiagrams: (done, total) => (total === undefined ? 'Dibujando los diagramas' : total === 0 ? 'No hay ningún diagrama en este documento' : `Dibujando los diagramas (${done} de ${total})`),
  stepWrite: { docx: 'Escribiendo el documento de Word', pptx: 'Montando las diapositivas', odt: 'Escribiendo el documento de LibreOffice', drawio: 'Dibujando las páginas de draw.io' },
  stepFinish: { docx: 'Añadiendo SmartArt y gráficos, comprobaciones finales', pptx: 'Comprobaciones finales', odt: 'Comprobaciones finales', drawio: 'Comprobaciones finales' },
  done: (seconds, diagrams) => `Hecho en ${seconds} s${diagrams ? `, ${diagrams} diagrama${diagrams > 1 ? 's' : ''}` : ''}.`,
  downloaded: (name) => `Descargado: ${name}`,
  /** The file's name when the text gives none (file-name.mjs). */
  untitled: 'Documento',
  openIn: {
    docx: 'Ábralo en Word: haga clic en un cuadro para reescribirlo, arrástrelo y sus flechas lo siguen.',
    pptx: 'Ábrala en PowerPoint: cada cuadro es una forma que puede reescribir, mover y cambiar de estilo.',
    odt: 'Ábralo en LibreOffice Writer: haga clic en un cuadro para reescribirlo, arrástrelo y sus flechas lo siguen.',
    drawio: 'Ábralo en draw.io (la aplicación o app.diagrams.net): mueva una forma y sus flechas la siguen.',
  },
  copyForWord: 'Copiar para Word',
  printDocument: 'Imprimir',
  printFailed: 'No se pudo dibujar la vista previa: todavía no hay nada que imprimir. Vuelva a intentarlo cuando el motor esté listo.',
  copyHint: 'Luego péguelo en un documento que ya tenga (Ctrl+V). El texto, las tablas y las formas de los diagramas siguen siendo editables; SmartArt y gráficos llegan como formas.',
  copied: 'Copiado. Péguelo en su documento de Word con Ctrl+V (⌘+V en un Mac).',
  copyRefused: (reason) => `El navegador no permitió copiar (${reason}). Use la descarga en su lugar.`,
  copyFreeFormLinks: 'Los enlaces con varios codos se pegan como líneas libres: no siguen a sus cajas. En el documento descargado sí las siguen.',
  intoExisting: 'Para conservar también SmartArt y gráficos: descargue el documento, ábralo, pulse Ctrl+E y luego Ctrl+C, y pegue en su documento.',
  warningsTitle: (n) => `${n} nota${n > 1 ? 's' : ''} sobre esta conversión`,
  failed: 'La conversión falló:',
  feedbackQuestion: '¿El resultado es correcto?',
  feedbackGood: '👍 Sí',
  feedbackBad: '👎 No',
  feedbackProblem: 'Informar de un problema',
  feedbackHint: 'Cada uno abre una incidencia de GitHub que usted lee, edita y envía (se necesita una cuenta de GitHub). Indica los tipos de diagrama, los avisos de arriba y las versiones; su documento no se incluye.',
  /** In the issue GitHub opens (feedback-report.mjs): the person reads it there, in their language. */
  feedbackComment: '¿Qué esperaba y qué obtuvo? Un pequeño ejemplo de Markdown que lo muestre es lo que más ayuda, si puede compartirlo.',
  feedbackNotesCaution: 'Los avisos de abajo pueden citar su documento (una etiqueta, la ruta de una imagen): quite lo que no quiera hacer público antes de enviar.',

  footerPandoc: (version) => `Conversor: Pandoc ${version} (GPL-2.0-or-later).`,
  footerNotices: 'Avisos de código de terceros',
  footerLicense: 'Licencia',
  footerSource: 'Código fuente',
  footerProject: 'md2nativedocx en GitHub (dominio público, CC0)',
  footerCommitments: 'Nuestros compromisos',
  footerEnterprise: 'Empresas',
  commitmentsOthersTitle: 'Dónde usar md2nativedocx',
  footerPrivacy: 'Privacidad',
  footerTerms: 'Condiciones de uso',
  footerSupport: 'Soporte',
  footerLegal: 'Aviso legal',
  // {studio} is the link to the studio's site.
  footerMadeBy: 'Creado por {studio}, un estudio independiente en Versalles (Francia)',
  updatedOn: (date) => `Última actualización: ${date}`,
};

/** Each page's own text (site-pages.mjs, PageText). */
export const pageText = {
  'markdown-to-word': {
    title: 'Markdown a Word, código abierto, diagramas Mermaid editables',
    description: 'Conversor de Markdown a Word (.docx) gratuito y de código abierto: Mermaid y PlantUML como formas de Word editables, no imágenes. En su navegador, sin envíos.',
    titleLead: 'El mismo documento,',
    titleAccent: 'en Markdown y en Word',
    tagline: 'Escriba en Markdown, comparta en Word, vuelva a Markdown. Tablas, ecuaciones, revisiones y diagramas Mermaid o PlantUML siguen siendo editables, en los dos sentidos.',
    catalog: 'Markdown → Word',
    catalogText: 'Un documento completo, con sus diagramas como formas, SmartArt y gráficos de Word.',
  },
  'mermaid-to-word': {
    title: 'Mermaid a Word, código abierto, como formas nativas editables',
    description: 'Conversor de Mermaid a Word gratuito y de código abierto: formas, SmartArt o gráficos editables, no imágenes. En .docx o copiado, en su navegador.',
    titleLead: 'Mermaid a Word,',
    titleAccent: 'como formas editables',
    tagline: 'Pegue su código Mermaid y obtenga un diagrama editable en Word, no una imagen: cada cuadro es una forma real de Word y cada flecha sigue unida. O cópielo directamente en el documento que está escribiendo.',
    catalog: 'Mermaid → Word',
    catalogText: 'Un diagrama, descargado como .docx o copiado en su documento.',
  },
  'plantuml-to-word': {
    title: 'PlantUML a Word, como formas editables',
    description: 'Conversor de PlantUML a Word gratuito: secuencia, clases, actividad, estados y otros diagramas como formas editables. Sin Java ni servidor.',
    titleLead: 'PlantUML a Word,',
    titleAccent: 'como formas editables',
    tagline: 'Pegue diagramas PlantUML de secuencia, mapas mentales, WBS, Gantt, EBNF, JSON, de clases, de objetos, de entidad-relación, de estados, de actividad, de casos de uso, de componentes o de despliegue, o abra un archivo .puml, y obtenga un documento de Word en el que cada elemento es una forma de Word editable. Sin Java ni servidor PlantUML: todo funciona en su navegador.',
    catalog: 'PlantUML → Word',
    catalogText: 'Diagramas de secuencia, clases, estados, actividad, casos de uso, componentes y despliegue como formas de Word.',
  },
  'drawio-to-word': {
    title: 'draw.io a Word, como formas editables',
    description: 'Conversor de draw.io (diagrams.net) a Word gratuito: cada página de un .drawio se vuelve formas de Word editables, con flechas conectadas. En su navegador.',
    titleLead: 'draw.io a Word,',
    titleAccent: 'como formas editables',
    tagline: 'Abra un archivo .drawio y descargue un documento de Word. En Word, reescriba un cuadro y arrástrelo: sus flechas lo siguen. Sin imágenes y sin necesidad de draw.io.',
    catalog: 'draw.io → Word',
    catalogText: 'Cada página de un archivo .drawio como formas de Word o LibreOffice.',
    proofSmartArt: 'Colores, codos y puntas de flecha conservados, todas las páginas en un documento',
    privacy: 'Su archivo se queda en su ordenador. Compruébelo: cuando el motor esté listo, corte la red. La conversión sigue funcionando.',
    how1Title: 'Elija su archivo .drawio',
    how1Text: 'Suéltelo en esta página o elíjalo en su ordenador. ¿No tiene ninguno a mano? Pruebe el ejemplo.',
    how2Text: 'La propia página lee el archivo draw.io y dibuja cada forma como una forma nativa de Word, no como una imagen. Después, Pandoc, el conversor de documentos de referencia, escribe el documento.',
    how3Text: 'Haga clic en un cuadro para reescribirlo, arrástrelo y sus flechas lo siguen, cambie su color como el de cualquier otra forma de Word.',
  },
  'mermaid-to-powerpoint': {
    title: 'Mermaid a PowerPoint, una diapositiva editable por diagrama',
    description: 'Convierta diagramas Mermaid en una presentación de PowerPoint (.pptx): una diapositiva por diagrama, todo editable. Gratis, en su navegador, sin envíos.',
    titleLead: 'Mermaid a PowerPoint,',
    titleAccent: 'una diapositiva por diagrama',
    tagline: 'Pegue diagramas Mermaid y obtenga una presentación de PowerPoint con una diapositiva por diagrama, titulada con el encabezado que lo precede. Cada cuadro es una forma que puede reescribir, mover y cambiar de estilo.',
    catalog: 'Mermaid → PowerPoint',
    catalogText: 'Una diapositiva editable por diagrama.',
    how1Title: 'Escriba o pegue diagramas',
    how1Text: 'Diagramas Mermaid en bloques ```mermaid, cada uno bajo un encabezado que se convierte en el título de su diapositiva. O abra un archivo .md o .mmd.',
    proofShapes: 'Cada cuadro es una forma de PowerPoint que puede reescribir y mover',
    proofSmartArt: 'Una diapositiva por diagrama, titulada con el encabezado que lo precede',
    how2Text: 'Pandoc, el conversor de documentos de referencia, se ejecuta dentro de esta página. Los diagramas se dibujan como formas nativas de PowerPoint, no como imágenes.',
    how3Title: 'Edítelo todo en PowerPoint',
    how3Text: 'Haga clic en un cuadro para reescribirlo, moverlo o cambiarle el estilo como a cualquier otra forma de PowerPoint.',
  },
  'markdown-to-libreoffice': {
    title: 'Markdown a LibreOffice (.odt), diagramas de flujo nativos',
    description: 'Conversor de Markdown a LibreOffice Writer (.odt) gratuito: diagramas de flujo Mermaid como formas y conectores nativos. En su navegador, sin envíos.',
    titleLead: 'Markdown a LibreOffice,',
    titleAccent: 'diagramas de flujo incluidos',
    tagline: 'Pegue Markdown y obtenga un texto OpenDocument (.odt) para LibreOffice Writer, en el que los diagramas de flujo Mermaid son formas nativas de LibreOffice con conectores unidos.',
    catalog: 'Markdown → LibreOffice',
    catalogText: 'Un .odt para Writer, con los diagramas de flujo como formas de LibreOffice.',
    proofShapes: 'Cada cuadro de un diagrama de flujo es una forma de LibreOffice que puede reescribir y mover',
    proofSmartArt: 'Títulos, tablas, listas y fórmulas como en cualquier documento de Writer',
    how2Text: 'Pandoc, el conversor de documentos de referencia, se ejecuta dentro de esta página. Los diagramas de flujo se dibujan como formas nativas de LibreOffice, no como imágenes.',
    how3Title: 'Edítelo todo en LibreOffice',
    how3Text: 'Haga clic en un cuadro para reescribirlo, arrástrelo y sus conectores lo siguen; el resto es texto normal de Writer.',
  },
  'markdown-to-pdf': {
    title: 'Markdown a PDF, diagramas dibujados en vectorial nítido',
    description: 'Conversor de Markdown a PDF gratuito: diagramas Mermaid y PlantUML en vectorial nítido, con texto seleccionable. En su navegador, sin envíos.',
    titleLead: 'Markdown a PDF,',
    titleAccent: 'diagramas incluidos',
    tagline: 'Pegue Markdown y obtenga un PDF desde la ventana de impresión de su navegador: títulos, tablas, listas y fórmulas, y diagramas Mermaid y PlantUML dibujados como gráficos vectoriales que se pueden ampliar sin pérdida.',
    catalog: 'Markdown → PDF',
    catalogText: 'Un PDF con diagramas nítidos y texto seleccionable.',
    proofShapes: 'Los diagramas siguen nítidos con cualquier zoom, nunca imágenes borrosas',
    proofSmartArt: 'Texto seleccionable, títulos, tablas, listas y fórmulas',
    how2Text: 'Pandoc, el conversor de documentos de referencia, funciona dentro de esta página y dibuja el documento que ve en la vista previa.',
    how3Title: 'Guárdelo como PDF',
    how3Text: 'Pulse Guardar como PDF y elija «Guardar como PDF» como destino en la ventana de impresión de su navegador. El tamaño de página y los márgenes se ajustan allí.',
  },
};

export const toolText = {
  'vscode-extension': {
    title: 'Extensión de VS Code: Markdown a Word, diagramas editables',
    description: 'Extensión gratuita de VS Code: exporte Markdown a Word, PDF, PowerPoint o LibreOffice, con diagramas editables en Word. También en Open VSX.',
    titleLead: 'Exporte a Word',
    titleAccent: 'sin salir de VS Code',
    tagline: 'Un clic convierte el Markdown que está editando en un documento de Word completo, con sus diagramas como formas, SmartArt y gráficos que sus lectores pueden editar. Para VS Code, y a través de Open VSX para VSCodium, Cursor y Windsurf.',
    catalog: 'Extensión de VS Code',
    catalogText: 'Exporte con un clic el Markdown que está editando. También en Open VSX.',
    imageAlt: 'Un archivo Markdown en VS Code con tres diagramas; encima de cada uno, una línea dice en qué se convierte en Word: SmartArt, formas de Word o un gráfico de Word',
    features: [
      { title: 'Un clic, desde donde esté', text: 'Exportar a Word en la parte superior de cada archivo Markdown, en la barra de estado y en el menú contextual de la lista de archivos, varios archivos a la vez.' },
      { title: 'Sepa en qué se convierte cada diagrama', text: 'Encima de cada diagrama, una línea dice si será un SmartArt, un gráfico de Word o formas de Word, y por qué. Pase el ratón por encima para ver los detalles.' },
      { title: 'El aspecto de su empresa', text: 'Su plantilla de Word, tamaño de página, márgenes, fuentes, números de página y una tabla de contenido: el documento sale listo para entregar.' },
      { title: 'PowerPoint, LibreOffice, un solo diagrama', text: 'Una presentación con una diapositiva por diagrama, un .odt para LibreOffice o un solo diagrama; Copiar para Word lo pone en el portapapeles.' },
    ],
    stepsTitle: 'Instálela',
    steps: [
      'En VS Code, instale md2nativedocx desde el VS Code Marketplace; en VSCodium, Cursor o Windsurf, desde Open VSX. Si su ordenador no accede a ninguno de los dos, descargue el .vsix desde GitHub y elija Instalar desde VSIX en la vista Extensiones.',
      'Abra un archivo Markdown y haga clic en Exportar a Word, en la parte superior.',
      'En la primera exportación, si Pandoc no está instalado, la extensión descarga una vez su versión oficial y comprueba su huella.',
    ],
  },
  'obsidian-plugin': {
    title: 'Plugin de Obsidian: notas a Word, diagramas editables',
    description: 'Plugin de Obsidian gratuito y de código abierto: exporte una nota a Word (.docx) o LibreOffice, con recuadros, imágenes y diagramas editables.',
    titleLead: 'Sus notas en Word,',
    titleAccent: 'con sus diagramas',
    tagline: 'Un comando convierte una nota de Obsidian en un documento de Word listo para entregar: las notas e imágenes incrustadas en su lugar, los recuadros en color, los diagramas como formas que sus lectores pueden editar.',
    catalog: 'Plugin de Obsidian',
    catalogText: 'Exporte una nota a Word o LibreOffice.',
    badge: 'Obsidian',
    features: [
      { title: 'El Markdown de Obsidian', text: 'Las notas, secciones e imágenes incrustadas quedan en su lugar, los recuadros se vuelven cuadros de color, el resaltado se conserva y los %% comentarios %% se omiten.' },
      { title: 'Diagramas que se pueden editar', text: 'Los bloques Mermaid y PlantUML se convierten en formas de Word, SmartArt o gráficos: haga clic en una caja para reescribirla, muévala y sus flechas la siguen.' },
      { title: 'Sus notas se quedan con usted', text: 'La conversión se hace en su ordenador. El plugin usa la red una sola vez, para descargar su motor de conversión, y se lo pregunta antes.' },
      { title: 'Nada se pierde en silencio', text: 'Cuando algo no pudo entrar en el documento, una lista dice qué y por qué. Un archivo existente nunca se reemplaza sin preguntar.' },
    ],
    stepsTitle: 'Instalarlo',
    steps: [
      'En Obsidian, en un ordenador, abra los ajustes, vaya a los plugins de la comunidad y busque md2nativedocx; instálelo y actívelo.',
      'Haga clic derecho en una nota y elija la exportación a Word (.docx), o use la paleta de comandos, que también ofrece .odt para LibreOffice.',
      'En la primera exportación, acepte la descarga del motor de conversión (unos 64 MB, una sola vez). El documento se guarda junto a la nota.',
    ],
  },
  'word-add-in': {
    title: 'Complemento de Word: Markdown a Word y de vuelta',
    description: 'Complemento gratuito de Microsoft Word: pegue Markdown o abra un .md, con diagramas como formas editables, y copie Word de vuelta a Markdown.',
    titleLead: 'Markdown en Word,',
    titleAccent: 'con solo pegar',
    tagline: 'Copie Markdown de cualquier lugar, la respuesta de un asistente de IA o un README, y péguelo en su documento de Word: títulos, tablas y listas como estilos de Word, diagramas como formas, SmartArt y gráficos editables.',
    catalog: 'Complemento de Word',
    catalogText: 'Pegue Markdown directamente en Word.',
    badge: 'Word',
    status: 'Aún no está en la tienda de complementos de Microsoft: instálelo desde su manifiesto, el archivo justo debajo.',
    artHome: 'Inicio',
    artPaste: 'Pegar Markdown',
    artFile: 'Archivo .md',
    artSettings: 'Configuración',
    features: [
      { title: 'Pegar Markdown', text: 'Haga clic en Pegar Markdown, en la pestaña Inicio: el Markdown copiado llega al cursor, convertido y con sus diagramas dibujados.' },
      { title: 'Copiar como Markdown', text: 'Seleccione una parte del documento y haga clic en Copiar como Markdown, o use el clic derecho: obtiene Markdown, y los diagramas que dibujó el complemento vuelven a ser Mermaid.' },
      { title: 'Abrir, insertar o guardar un archivo .md', text: 'Como un nuevo documento de Word, en el cursor del documento que está escribiendo, o todo el documento guardado como Markdown.' },
      { title: 'Diagramas editables', text: 'Formas con flechas conectadas, SmartArt y gráficos de Word con Editar datos, como con el conversor de este sitio.' },
      { title: 'Markdown junto a la página', text: 'Todo el documento en Markdown en el panel, siguiendo el cursor: un clic en una línea lleva a su párrafo.' },
      { title: 'Nada sale de Word', text: 'Pandoc se ejecuta dentro del propio complemento: su texto nunca se envía a ningún sitio.' },
    ],
    stepsTitle: 'Instalarlo',
    steps: [
      'Descargue el manifiesto con el botón manifest.xml al principio de esta página: el pequeño archivo que indica a Word dónde está el complemento.',
      'Word para la web: Inicio > Complementos > Más configuraciones, luego Cargar mi complemento, y elija el manifiesto. Su navegador lo conserva hasta que se borren sus datos.',
      'Word para Mac (16.61 o posterior): en el Finder, pulse Cmd+Mayús+G y vaya a ~/Library/Containers/com.microsoft.Word/Data/Documents/wef (cree la carpeta wef si no existe), copie allí el manifiesto, reinicie Word y elija Inicio > Complementos > md2nativedocx.',
      'Word para Windows (versión 2205 o posterior): ejecute las líneas de PowerShell de abajo, que descargan el manifiesto y lo registran solo para su cuenta de Windows; reinicie Word y elija Inicio > Complementos > md2nativedocx, de nuevo en cada inicio de Word si falta el grupo Markdown.',
      'Para toda una organización: un administrador de Microsoft 365 lo implementa una vez desde el centro de administración (Configuración > Aplicaciones integradas > Complementos > Implementar complemento) con la dirección del manifiesto, https://md2nativedocx.com/word/manifest.xml. Aparece en el Word de todos en 24 a 72 horas, sin instalar nada.',
    ],
  },
  'mcp-server': {
    title: 'Servidor MCP para documentos Word con diagramas editables',
    description: 'Servidor MCP gratuito para Claude, Cursor, VS Code y cualquier cliente MCP: su asistente de IA escribe documentos Word con diagramas editables, en su equipo.',
    titleLead: 'De una conversación',
    titleAccent: 'a un documento de Word',
    tagline: 'Pida a su asistente de IA un informe, una especificación o un procedimiento en un archivo de Word: escribe el Markdown, llama a md2nativedocx y le entrega un .docx cuyos diagramas son formas, SmartArt y gráficos editables.',
    catalog: 'Servidor MCP',
    catalogText: 'Un asistente de IA le entrega un documento de Word terminado desde una conversación.',
    artAsk: 'Conviértelo en un documento de Word',
    features: [
      { title: 'Todo el documento en una llamada', text: 'El asistente envía su Markdown una vez; el .docx vuelve con títulos, tablas, listas y cada diagrama, listo para entregar.' },
      { title: 'Avisos que puede aprovechar', text: 'Cada aviso indica el diagrama y su línea en el Markdown: el asistente corrige ese bloque y vuelve a convertir por sí mismo.' },
      { title: 'Seguro aunque esté siempre activo', text: 'No lee ninguna imagen, archivo ni dirección web citados en el texto, solo escribe archivos .docx dentro de su carpeta, nunca sobrescribe uno y detiene cualquier llamada que tarde demasiado.' },
      { title: 'Cualquier cliente MCP', text: 'Claude Desktop, Claude Code, Cursor, VS Code, Windsurf y otros: es un servidor MCP estándar que se ejecuta en su equipo con Node.js.' },
    ],
    stepsTitle: 'Configurarlo',
    steps: [
      'Instale Node.js y Pandoc (pandoc.org) si aún no están en su equipo: el servidor escribe el documento con Pandoc.',
      'Añada el servidor a la configuración MCP de su asistente, como se muestra abajo.',
      'Pida un documento de Word. El archivo se escribe en la carpeta donde se ejecuta el servidor, o en la que indique MD2NATIVEDOCX_MCP_ROOT.',
    ],
  },
  'command-line': {
    title: 'Markdown a Word desde la línea de comandos, un script o la CI',
    description: 'Línea de comandos gratuita para Windows, macOS y Linux: npx @md2nativedocx/cli convierte Markdown en .docx, .odt o .pptx, con diagramas editables.',
    titleLead: 'De Markdown a Word',
    titleAccent: 'con un solo comando',
    tagline: 'Convierta desde un terminal, un script de compilación o una canalización de CI: el mismo documento de Word que con la extensión de VS Code, con su plantilla, un índice y los diagramas como formas, SmartArt y gráficos que sus lectores pueden editar.',
    catalog: 'Línea de comandos',
    catalogText: 'npx @md2nativedocx/cli informe.md, para scripts, hooks de Git y CI.',
    features: [
      { title: 'La plantilla de su empresa', text: '--reference-doc toma su plantilla de Word, con sus estilos, su página, sus encabezados y pies de página; --toc añade un índice.' },
      { title: 'Word, LibreOffice, PowerPoint', text: 'La extensión del archivo de salida elige el formato: un .docx, un .odt para LibreOffice o un .pptx con una diapositiva por diagrama.' },
      { title: 'Pensada para la CI', text: 'Códigos de salida que una canalización puede comprobar, y un .log junto al documento que enumera cada advertencia con su diagrama y su línea en el Markdown.' },
      { title: 'Segura con un Markdown que no escribió usted', text: 'Con --sandbox, Pandoc no lee ninguna imagen, archivo, dirección web ni recurso compartido de red que cite el texto.' },
    ],
    stepsTitle: 'Instálela',
    steps: [
      'Instale Node.js 18 o posterior y Pandoc (pandoc.org) si aún no están en su ordenador.',
      'Ejecute uno de los comandos de abajo en la carpeta de su archivo Markdown: npx descarga la línea de comandos la primera vez.',
      'En un proyecto, fije mejor la versión: npm install --save-dev --save-exact @md2nativedocx/cli, y luego md2nativedocx informe.md -o informe.docx.',
    ],
  },
  skill: {
    title: 'Skill para agentes de IA: de Markdown a Word, diagramas editables',
    description: 'Skill gratuita para Claude, ChatGPT, Codex, Cursor y otros agentes de IA: su agente escribe documentos de Word (.docx) con diagramas editables.',
    titleLead: 'Enseñe a su agente',
    titleAccent: 'a escribir documentos de Word',
    tagline: 'Instale la skill una vez. Cuando pida a su agente de programación un informe, una especificación o un procedimiento como archivo de Word, escribe el Markdown, ejecuta md2nativedocx, corrige los diagramas que señalan las advertencias y le entrega el .docx.',
    catalog: 'Skill para agentes de IA',
    catalogText: 'Claude, ChatGPT, Codex, Cursor: el agente escribe él mismo el documento de Word.',
    artAsk: 'Conviértelo en un documento de Word',
    features: [
      { title: 'Se usa cuando hace falta', text: 'El agente lee la skill cuando pide un documento de Word, un .docx o diagramas editables, y la deja de lado en los demás casos.' },
      { title: 'Todo el método', text: 'Qué diagrama se convierte en SmartArt, en gráfico o en formas, las opciones para una plantilla o un índice, y cómo leer una advertencia.' },
      { title: 'Se corrige solo', text: 'Cada advertencia nombra el diagrama y su línea: el agente corrige ese bloque y vuelve a convertir, sin usted.' },
      { title: 'Servidor MCP o línea de comandos', text: 'Si el servidor MCP está instalado, el agente lo llama; si no, ejecuta la línea de comandos con Node.js y Pandoc.' },
    ],
    chat: {
      title: 'En Claude o ChatGPT, desde el navegador',
      steps: [
        'Descargue md2nativedocx-skill.zip con el botón de arriba, sin descomprimirlo. No hay nada más que instalar.',
        'En Claude, abra los plugins, elija añadir uno y suba el archivo. La ejecución de código debe estar permitida en los ajustes.',
        'En ChatGPT, abra los plugins, luego las skills, elija añadir una y suba el archivo. OpenAI solo lo ofrece en algunos planes.',
        'Pida un documento de Word en un chat nuevo. Se escribe en el espacio de trabajo del asistente: md2nativedocx no recibe nada.',
      ],
    },
    stepsTitle: 'En un agente de programación',
    steps: [
      'Instale Node.js y Pandoc (pandoc.org) si aún no están en su ordenador: la skill ejecuta la línea de comandos.',
      'En Claude Code, instale el plugin; para los demás agentes, añada la skill con npx skills, como se indica abajo.',
      'Pida un documento de Word. El agente convierte en la carpeta de su proyecto y le dice qué advertencias quedan.',
    ],
  },
  developers: {
    title: 'Desarrolladores: el motor de md2nativedocx en npm',
    description: 'Bibliotecas npm de dominio público (CC0): Mermaid en XML nativo de Word, un .docx o .pptx completo y un filtro Lua para su cadena de Pandoc.',
    titleLead: 'El motor,',
    titleAccent: 'en su propio código',
    tagline: 'Las bibliotecas de la extensión, del servidor MCP y de este sitio, en npm y de dominio público: genere un diagrama como XML de Word, convierta un documento entero desde Node o lleve los diagramas a su propio comando de Pandoc.',
    catalog: 'Para desarrolladores',
    catalogText: 'renderDiagram(), convert() y el filtro de Pandoc, en npm.',
    features: [
      { title: '@md2nativedocx/core', text: 'renderDiagram() convierte un diagrama Mermaid o PlantUML en XML de Word: formas, SmartArt o un gráfico, con las partes que necesita. TypeScript, sin Pandoc, en Node o en un navegador.' },
      { title: '@md2nativedocx/cli', text: 'convert() escribe un .docx o un .odt completo a partir de Markdown, como Buffer, con todas las opciones de la línea de comandos. Pandoc debe estar instalado.' },
      { title: '@md2nativedocx/pptx', text: 'exportPptx() convierte los bloques Mermaid de un texto Markdown en un .pptx, una diapositiva por diagrama, como formas editables.' },
      { title: '@md2nativedocx/pandoc-filter', text: 'El filtro Lua que la línea de comandos ejecuta dentro de Pandoc. Por sí solo, pandoc -L md2nativedocx.lua dibuja los diagramas como formas; SmartArt y los gráficos de Word necesitan la línea de comandos.' },
    ],
    stepsTitle: 'Empezar',
    steps: [
      'npm install @md2nativedocx/core para generar un diagrama cada vez, o @md2nativedocx/cli para documentos enteros (con Pandoc instalado).',
      'Cada función y cada tipo exportados están documentados en su paquete: su editor los muestra mientras escribe.',
      'El código es de dominio público (CC0-1.0). Su arquitectura y las reglas de seguridad que sigue están en GitHub.',
    ],
  },
};

/** The commitments page (commitments.mjs, CommitmentsText). */
export const commitmentsText = {
  title: 'Nuestros compromisos: calidad, estándares y seguridad',
  description: 'Qué comprueba md2nativedocx antes de cada versión, en el Word real y con su esquema, qué estándares sigue y qué nunca pone en un documento.',
  titleLead: 'Lo que prometemos',
  titleAccent: 'y cómo lo comprobamos',
  tagline: 'Un documento que se entrega tiene que abrirse, verse bien y ser seguro. Esto es lo que md2nativedocx comprueba antes de publicar cada versión, los estándares que sigue y lo que nunca hace.',
  sections: [
    {
      title: 'Lo que comprobamos antes de cada versión',
      items: [
        { title: 'Las reglas del propio Word', text: 'Cada cambio convierte una serie de documentos de prueba y los hace verificar con el Open XML SDK de Microsoft, según el esquema que aplica Word; los archivos .odt se verifican según el esquema OpenDocument. Los diagramas que dibuja md2nativedocx deben pasar sin un solo error.' },
        { title: 'Abierto en Word de verdad', text: 'Un cambio en el aspecto de un diagrama se abre en Word de escritorio, y en LibreOffice para el .odt, antes de publicarse. No siempre coinciden, así que superar las pruebas no basta.' },
        { title: 'Windows, macOS y Linux', text: 'Las pruebas se ejecutan en los tres sistemas con cada cambio, con la misma versión fijada de Pandoc en todos.' },
        { title: 'Texto de cualquiera', text: 'Las etiquetas pueden venir de cualquiera, también de un asistente de IA. Cada una se escapa antes de entrar en el documento, y el lector de diagramas se prueba con montones de entradas aleatorias, no solo con ejemplos.' },
      ],
    },
    {
      title: 'Los estándares que seguimos',
      items: [
        { title: 'Markdown, leído por Pandoc', text: 'md2nativedocx no escribe su propio lector de Markdown. Pandoc, el conversor de documentos de referencia, lee títulos, listas, tablas, notas al pie, listas de tareas, fórmulas LaTeX y encabezado YAML, y los escribe como estilos y ecuaciones de Word.' },
        { title: 'Mermaid, medido con Mermaid', text: `De los ${C.examples} ejemplos oficiales de Mermaid ${C.version}, ${C.clean} (${P}\u00a0%) se convierten sin una sola observación, y ninguno falla. Con cada cambio, cada uno se compara además con lo que lee el propio Mermaid, nodo a nodo y enlace a enlace.` },
        { title: 'Archivos de Office según la norma', text: 'Los .docx y .pptx siguen Office Open XML (ECMA-376), los .odt OpenDocument 1.3 (OASIS). Los diagramas se convierten en lo que crean Word y PowerPoint: formas con conectores unidos, SmartArt y gráficos con sus datos.' },
        { title: 'Todos los idiomas, todas las escrituras', text: 'El sitio habla siete idiomas, entre ellos el árabe, y la extensión de VS Code seis. Las etiquetas en cualquier escritura, con acentos, cirílica, china o árabe, se miden para que quepan en sus cajas, los caracteres chinos con su ancho completo, y se comprueban en Word de escritorio.' },
      ],
    },
    {
      title: 'Lo que nunca hacemos',
      items: [
        { title: 'Enviar su texto a ninguna parte', text: 'Este sitio convierte en su navegador, y sus páginas no pueden contactar con ningún otro sitio. El complemento de Word convierte dentro de Word; sus páginas no cargan nada de fuera salvo Office.js de Microsoft, que Microsoft exige a todo complemento. La extensión de VS Code, la línea de comandos y el servidor MCP convierten en su propio equipo.' },
        { title: 'Poner algo activo en un archivo', text: 'Ni macros, ni scripts, ni enlaces que Word o LibreOffice seguirían para descargar algo: el mecanismo del ataque Follina queda fuera de todos los archivos que escribe md2nativedocx.' },
        { title: 'Ejecutar lo que no se ha comprobado', text: 'Pandoc es la versión oficial de sus autores, comprobada con su huella publicada antes de ejecutarse, en este sitio y en la extensión de VS Code. PlantUML nunca se ejecuta: su texto lo lee el propio código de md2nativedocx, y un !include no se sigue.' },
        { title: 'Ocultar el código', text: 'Todo md2nativedocx es de dominio público (CC0) y está en GitHub. Sus paquetes npm los publica GitHub Actions con su procedencia, nunca desde el ordenador de nadie.' },
      ],
    },
    {
      title: 'Cuando algo no está bien',
      items: [
        { title: 'Nada desaparece en silencio', text: 'Un tipo de diagrama que aún no se dibuja se convierte en una nota visible en el documento, y cada conversión enumera sus observaciones: una opción ignorada, un icono que un documento no puede mostrar.' },
        { title: 'Un problema notificado se convierte en prueba', text: 'Avísenos en GitHub. Un diagrama que sale mal se convierte en una prueba, para que el mismo error no pueda volver sin que se note.' },
      ],
    },
  ],
};

const FENCE = '```';

/** The example each page loads: it produces what that page announces (scripts/check-examples.mjs). */
export const examples = {
  'markdown-to-word': `---
title: Revisión de la versión
---

# Dónde estamos

La versión salió a tiempo. Este informe muestra **cómo fluye**, quién habla con quién y qué viene después.

## Cómo se entrega un cambio

${FENCE}mermaid
flowchart TD
  A[Solicitud de cambio] --> B{Revisión}
  B -- aprobada --> C[Fusión]
  B -- cambios --> A
  C --> D[(Versión)]
${FENCE}

## Quién llama a quién

${FENCE}mermaid
sequenceDiagram
  participant U as Usuario
  participant A as Aplicación
  participant S as Servidor
  U->>A: Exportar
  A->>S: Convertir
  S-->>A: Documento
  A-->>U: Descarga
${FENCE}

## En qué se fue el tiempo

${FENCE}mermaid
pie title Tiempo dedicado
  "Compilación" : 45
  "Pruebas" : 30
  "Revisión" : 25
${FENCE}

## Próximos pasos

${FENCE}mermaid
mindmap
  root((Próxima versión))
    Calidad
      Más pruebas
      CI más rápida
    Usuarios
      Comentarios
      Documentación
${FENCE}

## Modelo de datos

${FENCE}plantuml
class Documento
class Diagrama
class Forma
Documento <|-- Informe
Diagrama <|-- Flujo
Diagrama <|-- Secuencia
${FENCE}

| Tema | Responsable | Estado |
|------|-------------|--------|
| Pruebas | Ana | Hecho |
| Documentación | Leo | En curso |
`,
  'mermaid-to-word': `${FENCE}mermaid
flowchart TD
  A[Incidente notificado] --> B{¿Gravedad?}
  B -- alta --> C[Llamar a la guardia]
  B -- baja --> D[Abrir un ticket]
  C --> E[Análisis posterior]
${FENCE}
`,
  'plantuml-to-word': `# Guardar un informe

${FENCE}plantuml
@startuml
actor Usuario
participant Aplicación
database Almacén
Usuario -> Aplicación: Guardar informe
Aplicación -> Almacén: Escribir
Almacén --> Aplicación: OK
Aplicación --> Usuario: Guardado
@enduml
${FENCE}

# Circuito de revisión

${FENCE}plantuml
@startuml
start
:Redactar el borrador;
if (¿Revisado?) then (sí)
  :Publicar;
else (no)
  :Corregir;
endif
stop
@enduml
${FENCE}
`,
  'mermaid-to-powerpoint': `# Cómo se atiende una solicitud

${FENCE}mermaid
flowchart LR
  A[Solicitud] --> B{¿Completa?}
  B -- sí --> C[Tramitar]
  B -- no --> D[Pedir detalles]
  D --> A
${FENCE}

# Quién habla con quién

${FENCE}mermaid
sequenceDiagram
  participant C as Cliente
  participant S as Soporte
  participant E as Equipo
  C->>S: Abre un ticket
  S->>E: Escala
  E-->>S: Corrige
  S-->>C: Responde
${FENCE}

# En qué se va el tiempo

${FENCE}mermaid
pie
  "Soporte" : 40
  "Desarrollo" : 45
  "Reuniones" : 15
${FENCE}
`,
  'markdown-to-libreoffice': `---
title: Procedimiento de acogida
---

# Primer día

Cada nueva incorporación sigue el mismo camino. El diagrama de flujo de abajo está hecho de **formas de LibreOffice**: mueva un cuadro y sus flechas lo siguen.

${FENCE}mermaid
flowchart TD
  A[Llegada] --> B{¿Portátil listo?}
  B -- sí --> C[Cuentas y accesos]
  B -- no --> D[Portátil de préstamo]
  D --> C
  C --> E[Presentación al equipo]
${FENCE}

## Quién hace qué

| Paso | Responsable |
|------|-------------|
| Portátil | Informática |
| Cuentas | Informática |
| Presentación | Responsable |
`,
  'markdown-to-pdf': `---
title: Informe trimestral
---

# Resumen

El diagrama de flujo de abajo se dibuja en vectorial: amplíelo cuanto quiera, sigue nítido.

${FENCE}mermaid
flowchart LR
  A[Solicitud] --> B{¿Completa?}
  B -- sí --> C[Procesar]
  B -- no --> D[Pedir detalles]
${FENCE}

## Resultados

| Trimestre | Tickets cerrados |
|-------|-------|
| T1 | 42 |
| T2 | 57 |
`,
};

/** La política de privacidad, las condiciones de uso y la página de soporte (text-pages.mjs, TextPageText). */
export const policyText = {
  enterprise: {
    title: 'Empresas: Markdown a Word, código abierto, en sus equipos',
    description: 'Despliegue md2nativedocx en su organización: código abierto (CC0), conversión en sus equipos, sin cuenta ni licencia de pago. Seguridad y aspectos legales.',
    titleLead: 'Para su organización,',
    titleAccent: 'con pruebas',
    tagline: 'Gratuito, de código abierto y sin nada que negociar: los documentos se convierten en sus propios equipos. Esta página da a los equipos de informática, seguridad y jurídico lo necesario para comprobarlo por sí mismos, límites incluidos.',
    sections: [
      {
        title: 'Compruébelo usted mismo',
        items: [
          { title: 'Corte la red', text: 'Abra el conversor, espere a que esté listo y desconéctese: wifi apagada, cable fuera. Pegue un texto y descargue el documento de Word. Funciona porque no hace falta enviar nada. Hacemos esta misma prueba con el servidor del sitio parado.' },
          { title: 'Mire lo que envía la página', text: 'Abra las herramientas de desarrollo del navegador (F12), pestaña Red, y convierta un documento. Verá que la página carga sus propios archivos, y ninguna petición que lleve su texto.' },
          { title: 'Deje que el navegador lo imponga', text: 'Cada página del conversor lleva una política de seguridad que el navegador aplica: ningún contacto con otro sitio, ningún script de fuera. El propio sitio es un conjunto de simples archivos en GitHub Pages, sin ningún programa detrás que reciba un documento.' },
          { title: 'Lea el código', text: 'Es totalmente público, con su historial. Los paquetes npm los construye GitHub Actions y llevan un registro firmado del commit del que proceden.' },
        ],
      },
      {
        title: 'Cuatro formas de implantarlo',
        items: [
          { title: 'En el navegador, sin instalar nada', text: 'Envíe a sus equipos a este sitio, o aloje su propia copia: es una carpeta de simples archivos que puede construir desde el repositorio y servir por HTTPS en su intranet.' },
          { title: 'VS Code, sin permisos de administrador', text: 'La extensión se instala para un solo usuario. En una red cerrada, toma Pandoc y .NET de su réplica interna, siempre comprobados con su huella, con ajustes que usted distribuye por GPO o Intune.' },
          { title: 'En Word, para todos', text: 'Un administrador de Microsoft 365 puede implantar el complemento desde su manifiesto. Aún no está en la tienda de Microsoft. Sus páginas vienen de este sitio, y Office.js de Microsoft.' },
          { title: 'En sus procesos y asistentes de IA', text: 'La línea de comandos y el servidor MCP funcionan en sus máquinas, con Node.js y Pandoc. La opción sandbox impide que un texto haga leer a Pandoc un archivo o una dirección; en el servidor MCP está siempre activa. El modelo del asistente puede estar alojado en otro lugar: esa decisión es suya.' },
        ],
      },
      {
        title: 'Lo que preguntarán sus equipos',
        items: [
          { title: 'Jurídico y compras', text: 'El código está en el dominio público (CC0): sin cuotas, sin licencias por puesto, sin contrato, uso comercial incluido. Pandoc, con licencia GNU GPL, funciona como un programa aparte y no se modifica.' },
          { title: 'Datos personales', text: 'Sin cuenta, sin analítica, y ningún documento nos llega jamás. GitHub, que aloja el sitio, recibe los datos técnicos de cada visita, como la dirección IP.' },
          { title: 'Seguridad', text: 'Los riesgos y la respuesta a cada uno están publicados: texto hostil, archivos trampa, dependencias, descargas. Los archivos generados no contienen macros ni scripts.' },
          { title: 'Su plantilla de Word', text: 'Dé a la extensión o a la línea de comandos el .docx de su empresa: sus estilos, fuentes, encabezados y pies de página se aplican a cada documento.' },
        ],
      },
      {
        title: 'Qué saber antes de decidir',
        items: [
          { title: 'Una sola persona, sin contrato de soporte', text: 'El proyecto lo mantiene una persona, a la vista de todos. Se ofrece sin garantía y sin plazo de respuesta asegurado. Como el código está en el dominio público, su equipo puede mantener una copia, pase lo que pase.' },
          { title: 'Empiece por un piloto', text: 'Pruébelo con algunos de sus documentos, con su plantilla y su versión de Word, antes de generalizarlo. Cada tipo de diagrama figura con aquello en que se convierte y sus límites.' },
          { title: '¿Le queda alguna pregunta?', text: 'Hágala en una incidencia de GitHub, sin nada confidencial: la respuesta ayudará también a la siguiente organización.' },
        ],
      },
    ],
  },
  privacy: {
    title: 'Política de privacidad',
    description: 'md2nativedocx no recopila nada: ni cuenta, ni cookies, ni analítica. Sus documentos se convierten en su propio equipo y nunca se envían.',
    titleLead: 'Sus documentos',
    titleAccent: 'se quedan con usted',
    tagline: 'Esta política cubre todas las formas de md2nativedocx: este sitio, el complemento de Word, la extensión de VS Code, la línea de comandos y el servidor MCP. En resumen, no recopilamos nada y sus documentos nunca salen de su ordenador.',
    sections: [
      {
        title: 'Qué recopilamos',
        items: [
          { title: 'Nada', text: 'Ni cuenta, ni cookies, ni analítica, ni publicidad, ni seguimiento de ningún tipo. md2nativedocx no tiene servidor propio que pueda recibir nada sobre usted.' },
          { title: 'Sus documentos', text: 'La conversión se hace en su propio ordenador: en el navegador para este sitio, dentro de Word para el complemento, en su equipo para la extensión, la línea de comandos y el servidor MCP. El Markdown que pega o abre y el documento que obtiene nunca se suben.' },
          { title: 'Sus ajustes', text: 'El complemento guarda sus ajustes (SmartArt, gráficos, apariencia, estilo de iconos) en el almacenamiento de Word, en su ordenador. No se sincronizan ni se envían.' },
          { title: 'El texto de sus diagramas, en su documento', text: 'Cuando pega un diagrama con el complemento, su texto Mermaid o PlantUML se guarda en el documento de Word para poder modificarlo allí más tarde. Word no lo muestra, pero viaja con el archivo si lo envía. Un ajuste del complemento lo desactiva y otro quita estos textos de un documento.' },
        ],
      },
      {
        title: 'Lo que sí pasa por la red',
        items: [
          { title: 'La carga de las páginas', text: 'Este sitio y las páginas del complemento los sirve GitHub Pages. Como cualquier alojamiento, GitHub recibe los datos técnicos de cada petición, como su dirección IP, y los trata según su propia declaración de privacidad. No recibimos de él registros, estadísticas ni datos.' },
          { title: 'El script de Microsoft en el complemento', text: 'Microsoft exige que todo complemento de Word cargue su biblioteca Office.js desde los servidores de Microsoft. Word lo hace al abrir el complemento, según la declaración de privacidad de Microsoft, que cubre también su uso de Word. Las páginas del complemento no cargan ningún otro script externo, y este sitio ninguno.' },
          { title: 'Las descargas de la extensión de VS Code', text: 'Si falta Pandoc o el runtime de .NET, la extensión lo descarga de su editor oficial y comprueba su huella, fijada de antemano, antes de ejecutarlo. Solo se pide el archivo: no se envía nada sobre usted ni sobre sus documentos.' },
          { title: 'Las imágenes que indica su Markdown', text: 'Con la extensión o la línea de comandos, si su Markdown muestra una imagen de una dirección web, Pandoc la descarga para ponerla en el documento, como cualquier conversor. El ajuste de entorno aislado lo impide; el servidor MCP funciona siempre así, y este sitio y el complemento nunca descargan nada.' },
        ],
      },
      {
        title: 'Lo que usted decide compartir',
        items: [
          { title: 'Informar de un problema', text: 'Si abre una incidencia en GitHub, lo que escriba es público y se rige por las condiciones de GitHub. Los enlaces 👍, 👎 e «Informar de un problema» bajo una conversión solo abren una incidencia así, rellenada con los tipos de diagrama, los avisos de la conversión, las versiones y su navegador o versión de Word; nunca su documento. Nada sale hasta que usted lo envía, y ve cada palabra antes. Los avisos pueden citar su documento: omita todo lo confidencial.' },
          { title: 'Fallos de seguridad', text: 'Un fallo de seguridad se comunica en privado, mediante el informe privado de vulnerabilidades de GitHub, que solo ve el mantenedor.' },
        ],
      },
      {
        title: 'Esta política',
        items: [
          { title: 'Cambios', text: 'Todo cambio de esta política se publica en esta página con una nueva fecha, y su historial completo es público en el repositorio del proyecto. md2nativedocx no empezará a recopilar nada sin decirlo antes aquí.' },
          { title: 'Sus derechos', text: 'Si nos escribe, su dirección y su mensaje solo se usan para responderle. Según el RGPD, puede pedir consultarlos, corregirlos o borrarlos, u oponerse a su uso, en ennead.studio@gmail.com. También puede reclamar ante su autoridad de protección de datos, la CNIL en Francia.' },
          { title: 'Preguntas', text: 'md2nativedocx es un proyecto de código abierto editado por Ennead Studio (SAS, Versalles, Francia), responsable de esta política. Escriba a ennead.studio@gmail.com, o abra una incidencia en GitHub si su pregunta puede ser pública.' },
        ],
      },
    ],
  },
  legal: {
    title: 'Aviso legal',
    description: 'Quién edita y quién aloja md2nativedocx: Ennead Studio, sociedad francesa con sede en Versalles, y GitHub Pages. Registro, contacto y derechos.',
    titleLead: 'Quién está detrás de',
    titleAccent: 'md2nativedocx',
    tagline: 'md2nativedocx lo edita Ennead Studio, un estudio independiente en Versalles (Francia). Aquí se explica quiénes somos, quién aloja este sitio y cómo contactarnos.',
    sections: [
      {
        title: 'Editor',
        items: [
          { title: 'Sociedad', text: 'Ennead Studio, sociedad por acciones simplificada francesa (SAS) con un capital de 1000 €.' },
          { title: 'Registro', text: 'RCS Versailles 994 368 595. NIF-IVA: FR01994368595.' },
          { title: 'Domicilio social', text: '4 bis rue du Pont Colbert, 78000 Versailles, Francia.' },
          { title: 'Director de la publicación', text: 'Nicolas Bridelance, presidente de Ennead Studio.' },
          { title: 'Contacto', text: 'Por correo electrónico, para cualquier pregunta sobre este sitio o sobre md2nativedocx.' },
        ],
      },
      {
        title: 'Alojamiento',
        items: [
          { title: 'GitHub Pages', text: 'Este sitio está alojado por GitHub, Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, Estados Unidos.' },
        ],
      },
      {
        title: 'Derechos y datos',
        items: [
          { title: 'Propiedad intelectual', text: 'El código y los textos de md2nativedocx son de dominio público (CC0 1.0). El software de terceros y las marcas pertenecen a sus titulares, como explican las condiciones de uso.' },
          { title: 'Datos personales', text: 'Este sitio no usa cookies ni mide su audiencia. La política de privacidad, enlazada al pie de cada página, da los detalles y sus derechos.' },
        ],
      },
    ],
  },
  terms: {
    title: 'Condiciones de uso',
    description: 'md2nativedocx es gratuito y de dominio público (CC0 1.0): úselo para todo, incluido el uso comercial. Se ofrece sin garantía.',
    titleLead: 'Libre de usar,',
    titleAccent: 'para cualquier fin',
    tagline: 'Estas condiciones cubren todas las formas de md2nativedocx: este sitio, el complemento de Word, la extensión de VS Code, la línea de comandos y el servidor MCP.',
    sections: [
      {
        title: 'Sus derechos',
        items: [
          { title: 'Dominio público', text: 'md2nativedocx está dedicado al dominio público con CC0 1.0 Universal. Puede usarlo, copiarlo, modificarlo y compartirlo, para cualquier fin, incluso comercial, sin pedir permiso y sin pagar.' },
          { title: 'Sus documentos son suyos', text: 'md2nativedocx no reclama ningún derecho sobre lo que usted escribe ni sobre los documentos que genera para usted.' },
        ],
      },
      {
        title: 'Software de terceros',
        items: [
          { title: 'Pandoc', text: 'La conversión en sí la hace Pandoc, software libre bajo la GNU GPL, versión 2 o posterior, usado sin modificar. Su licencia y su código fuente se ofrecen allí donde se sirve.' },
          { title: 'Microsoft Word y Office.js', text: 'El complemento funciona dentro de Word y usa Office.js de Microsoft. Su uso de Word y de Office sigue sujeto a las condiciones de Microsoft.' },
          { title: 'Otros componentes', text: 'El resto del código de terceros incluido en el sitio, el complemento y la extensión conserva su propia licencia de código abierto; sus avisos se entregan con cada uno.' },
        ],
      },
      {
        title: 'Sin garantía',
        items: [
          { title: 'Tal cual', text: 'md2nativedocx se ofrece tal cual, sin garantía de ningún tipo, expresa ni implícita, incluida la de idoneidad para un fin concreto. Revise cada documento que genera antes de confiar en él o de entregarlo.' },
          { title: 'Responsabilidad', text: 'En la medida en que la ley lo permita, sus autores no responden de ningún daño derivado de su uso, incluida la pérdida de datos o de documentos. Nada de esto limita un derecho que la ley le otorga y que no permite renunciar.' },
        ],
      },
      {
        title: 'Nombres y cambios',
        items: [
          { title: 'Marcas', text: 'Microsoft, Word, PowerPoint y Office son marcas de Microsoft Corporation; LibreOffice, Mermaid, PlantUML y Pandoc pertenecen a sus titulares. md2nativedocx es un proyecto independiente, sin afiliación con ninguno de ellos ni respaldo suyo.' },
          { title: 'Cambios', text: 'Todo cambio de estas condiciones se publica en esta página con una nueva fecha, y su historial completo es público en el repositorio del proyecto.' },
        ],
      },
    ],
  },
  support: {
    title: 'Soporte',
    description: 'Ayuda con md2nativedocx: el manual, en qué se convierte cada diagrama, cómo informar de un problema en GitHub y cómo comunicar un fallo de seguridad en privado.',
    titleLead: '¿Necesita ayuda?',
    titleAccent: 'Aquí puede buscarla',
    tagline: 'md2nativedocx es gratuito y se desarrolla en abierto en GitHub. Aquí encontrará respuestas, y cómo informar de un problema para que se pueda corregir.',
    sections: [
      {
        title: 'Encontrar una respuesta',
        items: [
          { title: 'El manual de usuario', text: 'Cada opción, tipo de diagrama y ajuste, con ejemplos. Por ahora solo está en francés.' },
          { title: 'En qué se convierte cada diagrama', text: 'Cada tipo de diagrama de Mermaid y PlantUML, en qué se convierte en Word, PowerPoint y LibreOffice, y sus límites conocidos.' },
          { title: 'Preguntas ya hechas', text: 'Busque en las incidencias de GitHub del proyecto: puede que su pregunta ya tenga respuesta.' },
        ],
      },
      {
        title: 'Informar de un problema',
        items: [
          { title: 'Abrir una incidencia', text: 'Diga qué hizo, qué esperaba y qué pasó, con el fragmento de Markdown más pequeño que muestre el problema. Las incidencias son públicas: quite antes todo lo confidencial.' },
          { title: 'Desde el complemento de Word', text: 'Cuando una conversión falla, «Copiar los detalles técnicos» en el panel del complemento copia las versiones y el mensaje de error, nunca su documento. Péguelos en la incidencia.' },
          { title: 'Proponer una mejora', text: 'Las ideas, y los tipos de diagrama que echa en falta, también son bienvenidos como incidencias.' },
        ],
      },
      {
        title: 'Seguridad',
        items: [
          { title: 'Comuníquelo en privado', text: 'No abra una incidencia pública por un fallo de seguridad: use el informe privado de vulnerabilidades de GitHub, como explica SECURITY.md.' },
        ],
      },
    ],
  },
};

/** The home page's showcase (home-showcase.mjs): same keys as en.mjs. @type {import('./en.mjs').HomeText} */
export const homeText = {
  convert: 'Markdown → Word',
  wordToMarkdown: 'Word → Markdown',
  privacyProof: 'Cómo comprobarlo',
  alsoIn: 'También en {word}, {vscode}, {obsidian}, {cli} y para sus {agents}.',
  alsoInNames: { word: 'Word', vscode: 'VS Code', obsidian: 'Obsidian', cli: 'la línea de comandos', agents: 'agentes de IA' },
  heroShotAlt: 'Word con un diagrama de flujo «Tienda en línea» en formas: una caja está seleccionada y muestra sus controladores.',
  heroWhere: ', una caja seleccionada: se mueve y sus flechas la siguen.',
  apps: { word: 'Word', powerpoint: 'PowerPoint', libreoffice: 'LibreOffice Writer' },
  getTitle: 'En qué se convierte su texto',
  getIntro: 'Capturas de Word, PowerPoint y LibreOffice, tomadas por un script y solo recortadas. El texto de los ejemplos está en inglés; lo que el propio Word añade en el margen, en francés.',
  stamp: 'Solo con md2nativedocx',
  tryIt: 'Abrir un ejemplo',
  openDocx: 'Abrir un .docx',
  features: {
    smartart: {
      tab: 'SmartArt',
      title: 'Un ciclo se convierte en un SmartArt de verdad',
      text: 'Procesos, ciclos, organigramas y mapas mentales llegan como SmartArt: colores, estilo y texto se cambian desde la cinta de Word.',
      alt: 'Word con un ciclo Planificar, Hacer, Verificar, Actuar en SmartArt, seleccionado.',
      where: ', un SmartArt que se cambia desde la cinta.',
    },
    charts: {
      tab: 'Gráficos',
      title: 'Gráficos con datos editables',
      text: 'Gráficos circulares, de barras, de líneas y radiales se convierten en gráficos de Word. Clic derecho, Editar datos: se abre la hoja de cálculo.',
      alt: 'Word con un gráfico de barras y líneas de las visitas del sitio, seleccionado, y un gráfico circular del presupuesto de marketing.',
      where: ', dos gráficos de Word con sus datos.',
    },
    revisions: {
      tab: 'Revisiones',
      title: 'Control de cambios y comentarios, en los dos sentidos',
      text: 'Inserciones, eliminaciones y comentarios escritos en CriticMarkup se convierten en revisiones de Word que se aceptan o rechazan, con su autor; las hechas en Word vuelven como CriticMarkup.',
      alt: 'Word: un texto con inserciones subrayadas y eliminaciones indicadas en el margen, un diagrama de flujo, su leyenda, una tabla y un recuadro «Plazo garantizado».',
      where: ', inserciones y eliminaciones con control de cambios, indicadas en el margen.',
    },
    figures: {
      tab: 'Leyendas',
      title: 'Leyendas, referencias cruzadas e índices de figuras',
      text: 'Figuras y tablas numeradas, referencias como «figura 1» que Word mantiene al día, e índices de figuras y de tablas rellenados por Word. Basta una línea en el encabezado: lof: true.',
      alt: 'Word: bajo el título, una tabla de ilustraciones y una lista de tablas con sus números de página.',
      where: ', tablas de ilustraciones y de tablas rellenadas por Word.',
    },
    back: {
      tab: 'Vuelta a Markdown',
      title: 'Volver a Markdown, diagramas incluidos',
      text: 'Un .docx revisado y corregido en Word vuelve a Markdown. Cada diagrama guarda su texto Mermaid o PlantUML en el archivo: a la vuelta, recupera el código, con los retoques hechos en Word.',
      alt: 'El diagrama de flujo «Tienda en línea» en Word, del que vuelve su código Mermaid.',
      where: ', el documento del que vuelve el código.',
    },
    pptx: {
      tab: 'PowerPoint',
      title: 'El mismo diagrama, en diapositiva',
      text: 'Elija .pptx: cada diagrama se convierte en una diapositiva hecha de formas de PowerPoint, titulada con el subtítulo que la precede.',
      alt: 'PowerPoint con la diapositiva «Online shop», hecha de formas.',
      where: ', una diapositiva hecha de formas.',
    },
    odt: {
      tab: 'LibreOffice',
      title: 'Y en .odt, con dibujos de verdad',
      text: 'Para LibreOffice y las administraciones que piden OpenDocument: los diagramas de flujo son dibujos de LibreOffice, conectores incluidos.',
      alt: 'LibreOffice Writer con un diagrama de flujo en formas: una decisión naranja, pasos violetas y un grupo Envío.',
      where: ', un dibujo de LibreOffice y sus conectores.',
    },
  },
  pandocTitle: 'Y el resto del documento',
  pandocIntro: 'Títulos, tablas, ecuaciones, citas, notas: con los estilos de Word, como si los hubiera escrito usted.',
  pandocText: 'Esta parte la escribe Pandoc, el conversor de documentos de John MacFarlane y sus colaboradores, y lo hace muy bien. Lo hemos ajustado para Word.',
  pandocAlt: 'Una página de Word: un título, un párrafo con una llamada de nota y una cita, una ecuación, una tabla de presupuesto con su leyenda, una sección Referencias.',
  pandocWhere: ', la página tal como la muestra.',
};

/** The home page's own examples (home-showcase.mjs): same keys as en.mjs. */
export const tryExamples = {
  shapes: `# Tienda en línea

${FENCE}mermaid
flowchart TD
  user([Clientes]) --> fw{Cortafuegos}
  fw -->|Bloqueado| log[Registro de seguridad]
  fw -->|Permitido| lb[Balanceador]
  subgraph cloud [Nube privada]
    app1[Servidor web 1]
    app2[Servidor web 2]
    db[(Base de clientes)]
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
  smartart: `# De la idea al lanzamiento

${FENCE}mermaid
flowchart LR
  A[Idea] --> B[Maqueta] --> C[Desarrollo] --> D[Lanzamiento]
${FENCE}

# Quién hace qué

${FENCE}mermaid
flowchart TD
  D[Dirección] --> V[Ventas]
  D --> P[Producto]
  D --> S[Soporte]
  P --> W[Web]
  P --> M[Móvil]
${FENCE}

# Próxima versión

${FENCE}mermaid
mindmap
  root((Próxima versión))
    Calidad
      Más pruebas
      CI más rápida
    Usuarios
      Comentarios
      Documentación
${FENCE}
`,
  charts: `# Balance del semestre

${FENCE}mermaid
xychart-beta
  title "Visitantes del sitio (miles)"
  x-axis [ene, feb, mar, abr, may, jun]
  y-axis "Miles" 0 --> 60
  bar "Visitantes" [12, 18, 24, 31, 40, 52]
  line "Objetivo" [10, 16, 22, 30, 38, 50]
${FENCE}

${FENCE}mermaid
pie
  title Presupuesto de marketing
  "Redes sociales" : 42
  "Ferias" : 23
  "Contenidos" : 20
  "Publicidad" : 15
${FENCE}
`,
  pandoc: `---
title: Estudio de viabilidad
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

# Los costes

El coste total sigue la fórmula habitual[^1], planteada desde el primer estudio [@knuth]:

$$C = \\sum_{k=1}^{n} \\frac{q_k \\, p_k}{(1 + r)^k}$$

| Partida | Año 1 | Año 2 | Variación |
|:--------|------:|------:|----------:|
| Equipos | 12 000 € | 4000 € | −67 % |
| Licencias | 3500 € | 3600 € | +3 % |
| Formación | 2000 € | 500 € | −75 % |
| **Total** | **17 500 €** | **8100 €** | **−54 %** |

: Presupuesto a dos años

La maquetación sigue los principios de @lamport, sobre todo en las tablas.

[^1]: Con $r$ la tasa de descuento, $q_k$ y $p_k$ la cantidad y el precio del año $k$.

# Referencias
`,
  document: `---
title: Apertura del servicio en línea
lang: es-ES
revision-author: Lucía Martín
revision-date: 2026-12-16
lof: true
lot: true
---

# El recorrido de una solicitud

Cada solicitud pasa por tres etapas, descritas en la @fig:recorrido. Su duración
{~~ media ~> mediana ~~} figura en la @tbl:duraciones{++, medida en el último trimestre++}.

${FENCE}{.mermaid #fig:recorrido caption="El recorrido de una solicitud"}
flowchart LR
  A[Solicitud recibida] --> B{¿Completa?}
  B -->|sí| C[Tramitación]
  B -->|no| D[Recordatorio al cliente]
  C --> E[Respuesta enviada]
${FENCE}

| Etapa | Duración | Responsable |
|---|---:|---|
| Verificación | 1 d | Recepción |
| Tramitación | 3 d | Servicio de gestión |
| Respuesta | 1 d | Recepción |

: Duración por etapa {#tbl:duraciones}

> [!IMPORTANT] Plazo garantizado
> Una solicitud completa recibe respuesta en {--siete--}{++cinco++} días hábiles como máximo.

{==El recordatorio automático==}{>>A validar con el servicio jurídico antes de la apertura.<<} sale
tras dos días sin respuesta del cliente.
`,
};

/** The labels of the draw.io → Word page's example (drawio-example.mjs). */
export const drawioExample = {
  file: 'pedido.drawio',
  pages: ['Gestión de un pedido', 'Sistema'],
  received: 'Pedido recibido',
  inStock: '¿En stock?',
  yes: 'Sí',
  no: 'No',
  ship: 'Enviar',
  supplier: 'Pedir al proveedor',
  invoice: 'Factura',
  browser: 'Navegador',
  cloud: 'Nube privada',
  web: 'Servidor web',
  orders: 'Pedidos',
  mail: 'Correo',
};
