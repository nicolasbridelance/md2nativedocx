/** The plugin in Simplified Chinese: same keys as en.mjs. "仓库" and "笔记" are Obsidian's own Chinese words. */

/** @type {import('./en.mjs').Messages} */
export const messages = {
  commandExport: (format) => `将当前笔记导出为 ${format}`,
  menuExport: (format) => `导出为 ${format}`,

  preparing: 'md2nativedocx：正在准备转换引擎…',
  downloadTitle: '下载转换引擎？',
  downloadWhy: (version, mb) =>
    `md2nativedocx 使用编译为 WebAssembly 的 Pandoc ${version}（${mb} MB）进行转换。它只从 md2nativedocx.com 下载一次，并在运行前与其公布的指纹进行核对。`,
  downloadPrivacy: '除此之外不会经过网络：您的笔记在这台电脑上转换，不会发送到任何地方。',
  download: '下载',
  cancel: '取消',
  downloading: 'md2nativedocx：正在下载引擎…',
  downloadingPercent: (percent) => `md2nativedocx：正在下载引擎… ${percent}%`,
  starting: 'md2nativedocx：正在启动引擎…',

  engineUnsupported: '此版本的 Obsidian 无法运行该引擎（不支持 WebAssembly 异常处理）；请更新 Obsidian',
  engineNetwork: (detail) => `无法下载引擎（${detail}）`,
  engineIntegrity: '下载的引擎不是官方发布的版本；未运行任何内容',
  engineStopped: '转换引擎已停止',

  converting: (note) => `md2nativedocx：正在转换 ${note}…`,
  diagramProgress: (done, total) => `md2nativedocx：已绘制图表 ${done} / ${total}…`,
  written: (path) => `md2nativedocx：已写入 ${path}。`,
  failed: (reason) => `md2nativedocx：导出失败：${reason}`,
  warningsTitle: '已导出，附说明',
  warningsIntro: (path) => `已写入 ${path}。有几处需要看一下：`,

  noteWarnings: {
    embedSameNote: (embed) => `嵌入同一笔记的一部分，保留为其名称：${embed}`,
    notFound: (embed) => `在仓库中未找到，保留为其名称：${embed}`,
    fileType: (extension, path) => `.${extension} 文件无法放入文档，改为写入其名称：${path}`,
    inlineNote: (embed) => `嵌入在行内的笔记写为其名称；请将其单独放在一行：${embed}`,
    selfEmbed: (path) => `嵌入自身的笔记只写入一次：${path}`,
    tooDeep: (depth, path) => `嵌套超过 ${depth} 层的嵌入写为其名称：${path}`,
    anchorNotFound: (path, anchor) => `在 ${path} 中未找到，保留为其名称：${anchor}`,
    imageNotFound: (path) => `在仓库中未找到图片，已略去：${path}`,
    notImage: (path) => `不是 Word 能显示的图片，已略去：${path}`,
    commentNotClosed: (path) => `%% 注释未闭合：${path} 的其余部分已略去`,
  },

  outputFolder: '输出文件夹',
  outputFolderDesc: '仓库中存放导出文档的文件夹。留空：放在笔记旁边。',
  outputFolderPlaceholder: '导出',
  toc: '目录',
  tocDesc: '在标题后添加目录。',
  smartArt: 'SmartArt',
  smartArtDesc: '在 Word 中，当图表适合时，将列表、循环和树绘制为 SmartArt 图形。',
  diagramSource: '保留图表文本',
  diagramSourceDesc: '在 Word 中，将每个图表的 Mermaid 或 PlantUML 文本以不可见方式保留在文档内，以便 Word 加载项按您编写的原样重新打开。若该文本包含比图形更多的信息（%% 注释），请关闭此项。',
};
