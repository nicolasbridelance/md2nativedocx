/** The plugin in Russian: same keys as en.mjs. "Хранилище" and "заметка" are Obsidian's own Russian words. */

/** @type {import('./en.mjs').Messages} */
export const messages = {
  commandExport: (format) => `Экспортировать текущую заметку в ${format}`,
  menuExport: (format) => `Экспортировать в ${format}`,

  preparing: 'md2nativedocx: подготовка движка преобразования…',
  downloadTitle: 'Загрузить движок преобразования?',
  downloadWhy: (version, mb) =>
    `md2nativedocx преобразует с помощью Pandoc ${version}, скомпилированного в WebAssembly (${mb} МБ). Он загружается один раз с md2nativedocx.com и перед запуском сверяется с опубликованным отпечатком.`,
  downloadPrivacy: 'Больше ничего не передаётся по сети: ваши заметки преобразуются на этом компьютере и никуда не отправляются.',
  download: 'Загрузить',
  cancel: 'Отмена',
  downloading: 'md2nativedocx: загрузка движка…',
  downloadingPercent: (percent) => `md2nativedocx: загрузка движка… ${percent} %`,
  starting: 'md2nativedocx: запуск движка…',

  engineUnsupported: 'эта версия Obsidian не может запустить движок (нет обработки исключений WebAssembly); обновите Obsidian',
  engineNetwork: (detail) => `не удалось загрузить движок (${detail})`,
  engineIntegrity: 'загруженный движок не совпадает с опубликованным; ничего не запущено',
  engineStopped: 'движок преобразования остановился',

  converting: (note) => `md2nativedocx: преобразование ${note}…`,
  diagramProgress: (done, total) => `md2nativedocx: нарисовано диаграмм: ${done} из ${total}…`,
  written: (path) => `md2nativedocx: ${path} записан.`,
  failed: (reason) => `md2nativedocx: экспорт не удался: ${reason}`,
  warningsTitle: 'Экспортировано, с замечаниями',
  warningsIntro: (path) => `${path} записан. На некоторые вещи стоит взглянуть:`,

  noteWarnings: {
    embedSameNote: (embed) => `встраивание части той же заметки оставлено в виде имени: ${embed}`,
    notFound: (embed) => `не найдено в хранилище, оставлено в виде имени: ${embed}`,
    fileType: (extension, path) => `файл .${extension} не может войти в документ, вместо него записано его имя: ${path}`,
    inlineNote: (embed) => `заметка, встроенная внутри строки, записана в виде имени; поместите её на отдельную строку: ${embed}`,
    selfEmbed: (path) => `заметка, встраивающая саму себя, записана один раз: ${path}`,
    tooDeep: (depth, path) => `встраивания с вложенностью больше ${depth} уровней записаны в виде имени: ${path}`,
    anchorNotFound: (path, anchor) => `не найдено в ${path}, оставлено в виде имени: ${anchor}`,
    imageNotFound: (path) => `изображение не найдено в хранилище, пропущено: ${path}`,
    notImage: (path) => `не изображение, которое может показать Word, пропущено: ${path}`,
    commentNotClosed: (path) => `комментарий %% не закрыт: остаток ${path} пропущен`,
  },

  outputFolder: 'Папка для документов',
  outputFolderDesc: 'Папка хранилища для экспортированных документов. Пусто: рядом с заметкой.',
  outputFolderPlaceholder: 'Экспорт',
  toc: 'Оглавление',
  tocDesc: 'Добавить оглавление после заголовка.',
  smartArt: 'SmartArt',
  smartArtDesc: 'В Word рисовать списки, циклы и деревья как графические элементы SmartArt, когда диаграмма для этого подходит.',
  diagramSource: 'Сохранять текст диаграмм',
  diagramSourceDesc: 'В Word сохранять текст Mermaid или PlantUML каждой диаграммы внутри документа, невидимым, чтобы надстройка Word открывала её так, как вы её написали. Отключите, если этот текст сообщает больше, чем рисунок (комментарий %%).',
};
