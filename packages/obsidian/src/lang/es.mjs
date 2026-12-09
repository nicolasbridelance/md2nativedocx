/** The plugin in Spanish: same keys as en.mjs. "Bóveda" is Obsidian's own Spanish word for a vault. */

/** @type {import('./en.mjs').Messages} */
export const messages = {
  commandExport: (format) => `Exportar la nota actual a ${format}`,
  menuExport: (format) => `Exportar a ${format}`,

  preparing: 'md2nativedocx: preparando el motor de conversión…',
  downloadTitle: '¿Descargar el motor de conversión?',
  downloadWhy: (version, mb) =>
    `md2nativedocx convierte con Pandoc ${version} compilado a WebAssembly (${mb} MB). Se descarga una sola vez desde md2nativedocx.com y se comprueba con su huella publicada antes de ejecutarse.`,
  downloadPrivacy: 'Nada más pasa por la red: sus notas se convierten en este ordenador y no se envían a ninguna parte.',
  download: 'Descargar',
  cancel: 'Cancelar',
  downloading: 'md2nativedocx: descargando el motor…',
  downloadingPercent: (percent) => `md2nativedocx: descargando el motor… ${percent} %`,
  starting: 'md2nativedocx: iniciando el motor…',

  engineUnsupported: 'esta versión de Obsidian no puede ejecutar el motor (sin gestión de excepciones de WebAssembly); actualice Obsidian',
  engineNetwork: (detail) => `no se pudo descargar el motor (${detail})`,
  engineIntegrity: 'el motor descargado no es el publicado; no se ejecutó nada',
  engineStopped: 'el motor de conversión se detuvo',

  converting: (note) => `md2nativedocx: convirtiendo ${note}…`,
  diagramProgress: (done, total) => `md2nativedocx: diagramas dibujados: ${done} de ${total}…`,
  written: (path) => `md2nativedocx: ${path} escrito.`,
  failed: (reason) => `md2nativedocx: la exportación falló: ${reason}`,
  warningsTitle: 'Exportado, con observaciones',
  warningsIntro: (path) => `${path} se ha escrito. Algunas cosas merecen un vistazo:`,
  replaceTitle: '¿Reemplazar el documento existente?',
  replaceWhy: (path) => `${path} ya existe. Se perderían los cambios hechos en él con Word o LibreOffice.`,
  keepBoth: 'Conservar ambos',
  replace: 'Reemplazar',

  noteWarnings: {
    embedSameNote: (embed) => `inserción de una parte de la misma nota dejada como su nombre: ${embed}`,
    notFound: (embed) => `no encontrado en la bóveda, dejado como su nombre: ${embed}`,
    fileType: (extension, path) => `un archivo .${extension} no puede entrar en el documento, se escribe su nombre en su lugar: ${path}`,
    inlineNote: (embed) => `una nota insertada dentro de una línea se escribe como su nombre; póngala en una línea aparte: ${embed}`,
    selfEmbed: (path) => `una nota que se inserta a sí misma se escribe una vez: ${path}`,
    tooDeep: (depth, path) => `las inserciones anidadas a más de ${depth} niveles se escriben como su nombre: ${path}`,
    anchorNotFound: (path, anchor) => `no encontrado en ${path}, dejado como su nombre: ${anchor}`,
    imageNotFound: (path) => `imagen no encontrada en la bóveda, omitida: ${path}`,
    notImage: (path) => `no es una imagen que Word pueda mostrar, omitida: ${path}`,
    commentNotClosed: (path) => `un comentario %% no está cerrado: se omite el resto de ${path}`,
  },

  outputFolder: 'Carpeta de salida',
  outputFolderDesc: 'Carpeta de la bóveda para los documentos exportados. Vacía: junto a la nota.',
  outputFolderPlaceholder: 'Exportaciones',
  toc: 'Índice',
  tocDesc: 'Añadir un índice después del título.',
  smartArt: 'SmartArt',
  smartArtDesc: 'En Word, dibujar listas, ciclos y árboles como gráficos SmartArt cuando un diagrama se presta a ello.',
};
