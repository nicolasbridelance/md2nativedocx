/**
 * The site in Simplified Chinese: same keys as en.mjs. Word's own Chinese names where the page points to
 * them (编辑数据, 绘图画布); 图表 for a diagram, as in the VS Code extension, and "Word 图表" for a chart.
 */

import { MERMAID_CONFORMANCE as C, MERMAID_CLEAN_PERCENT as P } from '../mermaid-conformance.mjs';

/** @type {import('./en.mjs').Messages} */
export const messages = {
  lang: 'zh',
  eyebrow: '免费开源（CC0）· 在您自己的电脑上转换',
  proofShapes: '每个方框都是 Word 形状，可以改写文字、随意移动',
  proofSmartArt: 'SmartArt 和数据可编辑的 Word 图表',
  // The drawing beside the heading: a flowchart's three boxes, and their Mermaid source.
  heroDraft: '草稿',
  heroReview: '审阅',
  heroPublish: '发布',
  // The link-preview image's description.
  ogImageAlt: 'Mermaid 代码变成 Word 页面，流程图中的方框都是可编辑的形状',
  navGithub: 'GitHub',
  skipToContent: '跳到主要内容',
  privacy: '您的文本留在您的电脑上。您可以验证：页面加载完成后断开网络，转换照常进行。',
  languageMenu: '语言',
  editorLabel: '您的 Markdown',
  openFile: '打开 .md、.docx 或 .drawio 文件',
  loadExample: '加载示例',
  clear: '清空',
  dropHint: '将 Markdown 文件（可连同图片或整个文件夹）、Word 文件或 draw.io 文件拖放到此处',
  // The pictures the Markdown names (pictures.mjs). `names` is a list of file names.
  picturesMissing: (n, names) => `缺少 ${n} 张图片：${names}。请将图片或其所在文件夹拖放到编辑器，或在此添加。图片只留在您的浏览器中。`,
  picturesHere: (n) => `已添加 ${n} 张图片，只留在您的浏览器中。`,
  picturesRefused: (names) => `未添加：${names}。图片须为 PNG、JPEG、GIF、WebP 或 BMP 格式，每张不超过 20 MB，总计不超过 100 MB。`,
  picturesAdd: '添加图片',
  placeholder: '# 标题\n\n在此编写或粘贴 Markdown，可包含 ```mermaid 图表…也可粘贴从 Word、Excel 或 PowerPoint 复制的内容。',
  exampleText: '示例：请替换为您自己的文本。',
  loadedFrom: (name) => `来自 ${name}`,
  charCount: (n) => `${n.toLocaleString('zh')} 个字符`,
  docxChoose: '打开 Word 文档（.docx），或将其拖放到此处：您将得到其 Markdown 内容，可复制或下载。',
  docxChooseButton: '选择 Word 文档',
  docxBack: '我要转换 Markdown',
  docxReading: (name) => `正在将 ${name} 读取为 Markdown…`,
  docxDone: (name) => `${name} 已转为 Markdown，显示在上方编辑器中。没有任何内容离开您的浏览器。`,
  docxSave: '下载 Markdown（.md）',
  docxZip: (n) => `下载 Markdown 及其 ${n} 张图片（.zip）`,
  docxTooLarge: (limit) => `此文档解压后超过 ${limit} MB：读取可能会让页面暂时变慢。`,
  docxOpenAnyway: '仍然打开',
  docxTooLargeNever: (limit) => `此文档解压后超过 ${limit} MB，本页面从不读取这样的文档。`,
  docxUnreadable: '此文件无法作为 Word 文档读取：',
  docxFailed: '无法读取该 Word 文档：',
  // A draw.io file opened or dropped (ADR 0017): it becomes a Word or LibreOffice document, the editor is not touched.
  drawioReady: (name) => `${name} 是 draw.io 文件：每一页都会变成可编辑的形状，箭头保持连接。编辑器中的文本不变。`,
  drawioFailed: '无法转换该 draw.io 文件：',
  // The draw.io → Word page: a file to choose, in place of the editor.
  drawioChoose: '选择一个 .drawio 文件，或把它拖放到这里：文件的每一页都会变成可在 Word 或 LibreOffice 中编辑的形状。',
  drawioChooseButton: '选择 draw.io 文件',
  drawioTry: '用示例试一试',
  drawioChosen: (name) => `${name} 已就绪：每一页都会变成可编辑的形状，箭头保持连接。`,
  drawioOnly: (name) => `${name} 不是 .drawio 文件。请在 draw.io 中将图表保存为 .drawio 格式，然后选择该文件。`,
  pasteReading: '内容已作为纯文本粘贴，正在将其格式转换为 Markdown…',
  pasteDone: '粘贴的内容现已转为 Markdown。撤消（Ctrl+Z）可恢复纯文本。',
  pasteChanged: '粘贴的内容保持为纯文本：转换完成前内容已被修改。请重新粘贴以获得 Markdown。',
  pasteFailed: '粘贴的内容保持为纯文本：',
  pastePicture: '剪贴板中只有一张图片。请在 PowerPoint 或 Excel 中选中文字或单元格本身，然后复制。',
  pasteOpenFile: 'Word 只把这些对象的图片放入剪贴板。如需图片、SmartArt 和图表，请在此打开 .docx 文件。',
  viewLabel: '视图',
  viewMarkdown: 'Markdown',
  viewSplit: '并排',
  viewPreview: 'Word 预览',
  previewTitle: 'Word 文档预览',
  previewWaiting: '引擎就绪后即显示预览。',
  previewEngineDownload: (percent) => `引擎下载中：${percent}%`,
  previewEngineCache: (percent) => `正在从浏览器加载引擎：${percent}%`,
  previewSpeed: (speed) => `您的网速：${speed} MB/s`,
  previewTimeLeft: (left) => `约剩 ${left}`,
  previewEmpty: '输入 Markdown：Word 文档会随输入实时显示在这里。',
  previewFailed: (message) => `无法预览：${message}`,
  previewNote: '这是内容预览：分页由 Word 完成，部分 SmartArt 图形（循环、时间线）由 Word 自行重新绘制。',

  engineTitle: '转换引擎',
  engineWhy: '为什么要等待？',
  engineWhyText: (mb, version) =>
    `文档由标准文档转换器 Pandoc ${version} 转换，它就在您的浏览器中运行，而不是在服务器上：这样您的文本始终留在您手中。引擎是一个 ${mb} MB 的文件（实际下载约为其四分之一）。浏览器会保留它，下次打开页面几乎立即就绪。`,
  engineIdle: '尚未加载。',
  engineSaveData: '您的浏览器要求节省流量，因此没有自动下载引擎（约 17 MB）。',
  engineLoadNow: '下载引擎',
  engineDownload: (percent, wire) =>
    `正在下载引擎：${percent}%${wire ? `（${wire.done} / ${wire.total} MB）` : ''}。仅此一次。`,
  engineCache: '正在从浏览器存储中加载引擎…',
  engineVerify: '正在核对引擎文件是否为官方发布的版本…',
  engineCompile: '正在准备引擎（几秒钟，每次访问一次）…',
  engineReady: (seconds) => `已就绪（${seconds} 秒）。现在一次转换最多只需几秒钟。`,
  engineUnsupported: '此浏览器版本过旧，无法运行转换器。请使用最新版本的 Chrome、Edge、Firefox 或 Safari。',
  engineNetwork: '无法下载引擎。请检查网络连接，然后重试。',
  engineIntegrity: '引擎文件与其公布的指纹不符，因此没有运行。请重试；如果再次发生，请向我们报告。',
  engineInternal: '引擎无法启动。',
  retry: '重试',

  optionsTitle: '选项',
  optSmartArt: 'SmartArt',
  optSmartArtHint: '流程、循环、树、思维导图和时间线会变成 SmartArt，可在 Word 中重新设置样式。',
  optCharts: 'Word 图表',
  optChartsHint: '饼图、条形图、折线图和雷达图会变成数据可编辑的 Word 图表。',
  optSource: '在文件中保留图表文本',
  optSourceHint: '每个图表的 Mermaid 或 PlantUML 文本会以不可见的方式随 .docx 保存，Word 加载项和转回 Markdown 时可以按原样读取。它可能比图形透露更多内容（例如 %% 注释）。',
  optToc: '目录',
  optTocHint: 'Word 会在打开文档时填写目录。',
  optLang: '文档语言',
  optLangHint: (tag) => `Word 将按此语言检查拼写和语法。留空：使用浏览器的语言 ${tag}。Markdown 中的 lang: 优先。`,
  optLangInvalid: (tag) => `这不是 zh-CN 或 en-GB 这样的语言标记：将使用浏览器的语言 ${tag}。`,

  downloadAs: { docx: '下载为 Word (.docx)', pptx: '下载为 PowerPoint (.pptx)', odt: '下载为 LibreOffice (.odt)', drawio: '下载为 draw.io (.drawio)', pdf: '保存为 PDF' },
  downloadAgain: '再次下载',
  formatLegend: '选择要生成的格式',
  formatSuggested: '此文本只包含图表，因此建议使用 PowerPoint。如需文档，请选择 Word。',
  formatNote: {
    docx: '',
    pptx: '整个文档：每个 ## 标题开始一张幻灯片，较长的文字在下一张继续，图表变成形状。只包含图表的文本则每个图表一张幻灯片。',
    odt: '适用于 LibreOffice Writer。流程图绘制为形状；其他类型的图表暂不绘制。',
    drawio: '每个图表一页 draw.io 页面，以其上方的标题命名。流程图、类图、状态图、ER 图和时序图会被绘制；其他类型以注释代替。图表周围的文字不会保留。',
    pdf: '即预览所示的文档，经由浏览器的打印窗口：选择“另存为 PDF”。图表在任何尺寸下都保持清晰。',
  },
  preparingQueued: '引擎就绪后将立即准备文档…',
  preparing: '正在准备文档…',
  emptyInput: '还没有可下载的内容：请先编写或粘贴一些 Markdown。',
  downloadShortcut: '快捷键：Ctrl+Enter（Mac 上为 ⌘+Enter）',

  videoTitle: '在 Word 中查看效果',
  videoText: '18 秒，无声：一张 Mermaid 图表以形状的形式在 Word 中打开。选中一个方框，修改文字，再移动它，两条箭头随之移动。操作由脚本在真实的 Word 中完成。视频为英文。',
  howTitle: '工作原理',
  how1Title: '编写或粘贴 Markdown',
  how1Text: '标题、表格、列表、代码、公式，以及 ```mermaid 或 ```plantuml 代码块中的图表。也可以打开文件：Markdown（.md、Quarto .qmd、R Markdown .Rmd），或单个 Mermaid（.mmd）或 PlantUML（.puml）图表。',
  how2Title: '在浏览器中转换',
  how2Text: '标准文档转换器 Pandoc 在本页面内运行。图表绘制为原生 Word 对象，而不是图片。',
  how3Title: '在 Word 中编辑一切',
  how3Text: '单击方框即可改写文字，拖动它时箭头随之移动；可以重新设置 SmartArt 样式，用“编辑数据”修改图表中的数值。',

  faqTitle: '常见问题',
  faqNativeQ: 'Mermaid 图表能在 Word 中变成可编辑的形状，而不是图片吗？',
  faqNativeA: '可以，这正是本转换器的用途。大多数 Markdown 转 Word 的转换器，以及带 Mermaid 过滤器的 Pandoc，都会把每个图表插入为 PNG 或 SVG 图片。在这里，每个方框都是可以改写、移动或重新着色的 Word 形状，箭头是连接符，移动方框时仍保持连接。流程、循环、组织结构图和思维导图会变成 SmartArt；饼图、条形图、折线图和雷达图会变成可用“编辑数据”修改的 Word 图表。',
  faqEditQ: '如何在 Word 中得到可编辑的 Mermaid 图表？',
  faqEditA: '在上方粘贴 Mermaid 代码，然后下载 .docx；或单击“复制到 Word”，再粘贴到您的文档中。流程图的每个方框都是 Word 形状：单击即可修改文字，也可以移动或重新着色，箭头始终保持连接。流程、循环、组织结构图和思维导图会变成 SmartArt；饼图、条形图、折线图和雷达图会变成可用“编辑数据”修改的 Word 图表。无需安装，无需账户。',
  faqWaysQ: '图片、绘图工具还是 Word 形状：该选哪一种？',
  faqWaysA: '图片（PNG 或 SVG）适合不再改动的图表：要改一个字，通常得回到代码重新导出。用绘图工具重画可以完全控制布局，但要多维护一个工具和一个文件。Word 形状适合需要他人审阅或补充的文档：他们直接在 Word 中修改图表。下载的 .docx 还保留 Mermaid 源代码，便于转回 Markdown。',
  faqTypesQ: '支持哪些图表类型？',
  faqTypesA: '全部 32 种 Mermaid 图表类型，其中包括流程图、时序图、类图、状态图、实体关系图、甘特图、饼图、思维导图、时间线、C4、Git 图、看板和 XY 图表。还支持 PlantUML 的时序图、思维导图、WBS、甘特图、EBNF 语法图、JSON 数据图、类图、对象图、实体关系图、状态图、活动图、用例图、组件图和部署图。',
  faqOneQ: '我只有一个 Mermaid 图表，可以只转换它吗？',
  faqOneA: '可以。单独粘贴 Mermaid 代码（带不带 ```mermaid 围栏都行），或打开 .mmd 文件（PlantUML 则为 .puml 文件）。您会得到一个包含该图表的 Word 文档；“复制到 Word”则会把它放到剪贴板，以便粘贴到已有的文档中。',
  faqPrivateQ: '我的文档会被发送到服务器吗？',
  faqPrivateA: '不会。页面只下载一次 Pandoc 和图表引擎，之后在您的电脑上完成转换。您的文本从不离开浏览器，您可以在浏览器的开发者工具中验证：页面不允许连接任何其他网站。',
  faqOpenQ: '它是开源的吗？可以在工作中使用吗？',
  faqOpenA: '都可以。全部代码都在 GitHub 上，属于公有领域 (CC0)：您可以使用、修改和分享，包括商业用途，无需征得许可，也无需付费。没有账户，页面上没有水印，也没有访问统计。文件带有本项目的签名，所有人的都相同，不包含任何关于您的信息。转换在您自己的电脑上完成，本网站、VS Code 扩展和命令行都是如此。',
  faqFormatsQ: '可以生成 PowerPoint 或 LibreOffice，而不是 Word 吗？',
  faqFormatsA: '可以。PowerPoint (.pptx) 将整个文档变成幻灯片，每个 ## 标题一张，图表由可编辑形状组成。LibreOffice (.odt) 将流程图绘制为原生 LibreOffice 形状；其他类型的图表暂时还不会在其中绘制。draw.io (.drawio) 为每个图表生成一页，使用 draw.io 自带的形状。',
  faqDocumentQ: '文档的其余部分能正确转换吗？',
  faqDocumentA: '能，由 Pandoc 转换：标题变为 Word 标题样式，还有表格、列表、脚注、代码，LaTeX 公式变为 Word 公式。VS Code 扩展和命令行还会应用您公司的 Word 模板和页面设置。',

  faqPasteQ: '如何把图表放进已有的文档？',
  faqPasteA: '单击“复制到 Word”，再用 Ctrl+V 粘贴：方框和箭头会以 Word 形状的形式出现在绘图画布中，仍可编辑。SmartArt 和图表也会以形状的形式粘贴；若要保留为 SmartArt 和图表，请打开下载的文件，从那里复制图表。',
  faqPlantUmlQ: '需要 Java 或 PlantUML 服务器吗？',
  faqPlantUmlA: '不需要。md2nativedocx 用自己的代码读取 PlantUML 文本并自行绘制图表：从不运行 PlantUML，也不发送任何内容。不会跟随 !include；页面会提示您。',
  faqPlantUmlTypesQ: '支持哪些 PlantUML 图表？',
  faqPlantUmlTypesA: '时序图、思维导图、WBS、甘特图、EBNF 语法图、JSON 数据图、类图、对象图、实体关系图、状态图、活动图、用例图、组件图和部署图，绘制为可改写、可移动的 Word 形状。其他 PlantUML 图表类型暂不绘制。Mermaid 图表可以放在同一个文档中。',
  faqSlidesQ: '每张幻灯片上有什么？',
  faqSlidesA: '文档中一个 ## 标题下的内容：文字、列表和表格，图表则是 PowerPoint 形状。放不下的内容在下一张幻灯片继续，不会被截断。只包含图表的文本则每张幻灯片一个图表，以其正上方的标题作为标题。',
  faqOdtQ: 'LibreOffice 中会绘制哪些图表？',
  faqOdtA: '流程图，绘制为原生 LibreOffice 形状，移动方框时连接符仍保持连接。其他类型的 Mermaid 图表暂时不会在 .odt 中绘制：每个都会留下一条说明。文档的其余部分（标题、表格、列表、公式）照常转换。',
  faqPdfQ: '如何得到 PDF，图表清晰吗？',
  faqPdfA: '点击“保存为 PDF”：浏览器的打印窗口只显示该文档，您选择“另存为 PDF”作为目标即可。文字保持可选中，图表以矢量图形绘制，在任何缩放下都清晰。不会上传任何内容：PDF 由您自己的浏览器生成。',
  faqDrawioQ: 'draw.io 图表能否在 Word 中变成可编辑的形状，而不是图片？',
  faqDrawioA: '可以，这正是本页面的用途。图表导出为图片后，就无法再在 Word 中修改。在这里，每个方框都会变成 Word 形状，可以改写文字、移动或更改颜色；箭头是连接符，移动方框时仍保持连接。转换文件不需要 draw.io，编辑结果也不需要。',
  faqDrawioKeptQ: '我的 draw.io 文件中哪些内容会保留？',
  faqDrawioKeptA: '形状及其位置、颜色、线条和旋转，泳道和表格，连接符及其折点和箭头样式，以及文字的粗体、斜体、下划线和颜色。字号和字体不会保留。专用图标（云服务商、BPMN、逻辑门）会变成带文字的普通形状；图片和链接会被略去。每次转换后，页面都会列出所做的更改。',
  faqDrawioPagesQ: '我的文件有多个页面，会怎样处理？',
  faqDrawioPagesA: '所有页面依次放入同一个文档，每一页都以其名称作为标题。比纸张宽的页面会缩小以适应版面；如果文字因此小到难以阅读，会有说明提醒您。',
  faqDrawioIntoQ: '如何把图表放进已有的文档？',
  faqDrawioIntoA: '下载 Word 文件并打开，单击绘图的边缘将其选中，复制后粘贴到您的文档中。它仍由可编辑的形状组成。',
  catalogTitle: '其他转换',

  elsewhereTitle: '也可以在您常用的工具中使用',
  getItOn: '获取自',
  comingSoonTo: '即将登陆',
  featuresTitle: '功能',
  toolOthersTitle: '使用 md2nativedocx 的其他方式',
  converterTile: '在浏览器中',
  converterTileText: '就在这里转换：无需安装，不向任何地方发送内容。',
  followGithub: '在 GitHub 上关注进展',

  stepsTitle: '转换',
  stepWait: '等待引擎',
  stepWaitDownload: (percent) => `等待引擎（已下载 ${percent}%）`,
  stepWaitPrepare: '等待引擎（准备中）',
  stepRead: '读取 Markdown',
  stepDiagrams: (done, total) => (total === undefined ? '绘制图表' : total === 0 ? '此文档中没有图表' : `绘制图表（${done} / ${total}）`),
  stepWrite: { docx: '写入 Word 文档', pptx: '组装幻灯片', odt: '写入 LibreOffice 文档', drawio: '绘制 draw.io 页面' },
  stepFinish: { docx: '添加 SmartArt 和图表，最终检查', pptx: '最终检查', odt: '最终检查', drawio: '最终检查' },
  done: (seconds, diagrams) => `完成，用时 ${seconds} 秒${diagrams ? `，${diagrams} 个图表` : ''}。`,
  downloaded: (name) => `已下载：${name}`,
  /** The file's name when the text gives none (file-name.mjs). */
  untitled: '文档',
  openIn: {
    docx: '在 Word 中打开：单击方框即可改写文字，拖动它时箭头随之移动。',
    pptx: '在 PowerPoint 中打开：每个方框都是可以改写、移动和重新设置样式的形状。',
    odt: '在 LibreOffice Writer 中打开：单击方框即可改写文字，拖动它时箭头随之移动。',
    drawio: '在 draw.io（应用程序或 app.diagrams.net）中打开：移动形状时箭头随之移动。',
  },
  copyForWord: '复制到 Word',
  printDocument: '打印',
  printFailed: '未能生成预览，暂时没有可打印的内容。请在引擎就绪后重试。',
  copyHint: '然后粘贴到已有的文档中 (Ctrl+V)。文本、表格和图表形状仍可编辑；SmartArt 和图表会以形状的形式粘贴。',
  copied: '已复制。用 Ctrl+V（Mac 上为 ⌘+V）粘贴到您的 Word 文档中。',
  copyRefused: (reason) => `浏览器不允许复制（${reason}）。请改用下载。`,
  copyFreeFormLinks: '有多处转折的连线会粘贴为自由线条，不会跟随所连的方框移动；在下载的文档中则会跟随。',
  intoExisting: '若要同时保留 SmartArt 和图表：下载文档并打开，按 Ctrl+A 再按 Ctrl+C，然后粘贴到您的文档中。',
  warningsTitle: (n) => `关于本次转换的 ${n} 条说明`,
  failed: '转换失败：',
  feedbackQuestion: '结果正确吗？',
  feedbackGood: '👍 是',
  feedbackBad: '👎 否',
  feedbackProblem: '报告问题',
  feedbackHint: '每个按钮都会打开一个 GitHub 议题，由您自己阅读、修改并提交（需要 GitHub 账号）。其中列出图表类型、上方的提示和版本；不包含您的文档。',
  /** In the issue GitHub opens (feedback-report.mjs): the person reads it there, in their language. */
  feedbackComment: '您期望得到什么，实际得到了什么？如果可以分享，一小段能重现问题的 Markdown 最有帮助。',
  feedbackNotesCaution: '下面的提示可能引用您的文档（某个标签、某个图片路径）：提交前请删除您不想公开的内容。',

  footerPandoc: (version) => `转换器：Pandoc ${version} (GPL-2.0-or-later)。`,
  footerNotices: '第三方代码声明',
  footerLicense: '许可证',
  footerSource: '源代码',
  footerProject: 'GitHub 上的 md2nativedocx（公有领域，CC0）',
  footerCommitments: '我们的承诺',
  footerEnterprise: '企业',
  commitmentsOthersTitle: '在哪里使用 md2nativedocx',
  footerPrivacy: '隐私',
  footerTerms: '使用条款',
  footerSupport: '支持',
  footerLegal: '法律声明',
  // {studio} is the link to the studio's site.
  footerMadeBy: '由法国凡尔赛的独立工作室 {studio} 制作',
  updatedOn: (date) => `最后更新：${date}`,
};

/** Each page's own text (site-pages.mjs, PageText). */
export const pageText = {
  'markdown-to-word': {
    title: '开源的 Markdown 转 Word，Mermaid 图表可编辑',
    description: '免费开源的 Markdown 转 Word (.docx) 转换器。Mermaid 和 PlantUML 图表变成可编辑的 Word 原生形状、SmartArt 和图表，而不是图片。在您的浏览器中运行：不发送任何内容。',
    titleLead: '同一份文档，',
    titleAccent: '既是 Markdown，也是 Word',
    tagline: '用 Markdown 写作，用 Word 分享，再回到 Markdown。表格、公式、修订以及 Mermaid 或 PlantUML 图表，双向都可编辑。',
    catalog: 'Markdown → Word',
    catalogText: '完整文档，图表变成 Word 形状、SmartArt 和图表。',
  },
  'mermaid-to-word': {
    title: '开源的 Mermaid 转 Word，生成可编辑的原生形状',
    description: '免费开源的 Mermaid 转 Word 转换器：可编辑的原生形状、SmartArt 或 Word 图表。下载 .docx，或将图表复制到 Word。在您的浏览器中运行：图表始终留在您的设备上。',
    titleLead: 'Mermaid 转 Word，',
    titleAccent: '生成可编辑的形状',
    tagline: '粘贴 Mermaid 代码，即可在 Word 中得到可编辑的图表，而不是图片：每个方框都是真正的 Word 形状，每个箭头都保持连接。也可以直接复制到您正在编写的文档中。',
    catalog: 'Mermaid → Word',
    catalogText: '单个图表，下载为 .docx 或复制到您的文档中。',
  },
  'plantuml-to-word': {
    title: 'PlantUML 转 Word，生成可编辑的形状',
    description: '将 PlantUML 时序图、思维导图、WBS、甘特图、EBNF 语法图、JSON 数据图、类图、对象图、实体关系图、状态图、活动图、用例图和组件图转换为 Word (.docx) 中原生、可编辑的形状。无需 Java，无需 PlantUML 服务器：在浏览器中运行。',
    titleLead: 'PlantUML 转 Word，',
    titleAccent: '生成可编辑的形状',
    tagline: '粘贴 PlantUML 时序图、思维导图、WBS、甘特图、EBNF 语法图、JSON 数据图、类图、对象图、实体关系图、状态图、活动图、用例图、组件图或部署图，或打开 .puml 文件，得到一份 Word 文档，其中每个元素都是可编辑的 Word 形状。无需 Java，无需 PlantUML 服务器：一切都在浏览器中运行。',
    catalog: 'PlantUML → Word',
    catalogText: '时序图、类图、状态图、活动图、用例图、组件图和部署图变成 Word 形状。',
  },
  'drawio-to-word': {
    title: 'draw.io 转 Word，生成可编辑的形状',
    description: '免费开源的 draw.io (diagrams.net) 转 Word 工具：.drawio 文件的每一页都会变成原生、可编辑的 Word 形状，箭头保持连接，而不是图片。也支持 LibreOffice。在浏览器中运行：您的文件留在您的电脑上。',
    titleLead: 'draw.io 转 Word，',
    titleAccent: '生成可编辑的形状',
    tagline: '打开 .drawio 文件，下载 Word 文档。在 Word 中改写方框里的文字并拖动它：箭头随之移动。不是图片，也不需要 draw.io。',
    catalog: 'draw.io → Word',
    catalogText: '.drawio 文件的每一页变成 Word 或 LibreOffice 形状。',
    proofSmartArt: '保留颜色、折点和箭头样式，所有页面放入一个文档',
    privacy: '您的文件留在您的电脑上。您可以验证：引擎就绪后断开网络，转换照常进行。',
    how1Title: '选择您的 .drawio 文件',
    how1Text: '把文件拖放到本页面，或从电脑中选择。手边没有文件？试试示例。',
    how2Text: '本页面自行读取 draw.io 文件，把每个形状绘制为原生 Word 形状，而不是图片。随后由标准文档转换器 Pandoc 写出文档。',
    how3Text: '单击方框即可改写文字，拖动它时箭头随之移动；像其他 Word 形状一样更改颜色。',
  },
  'mermaid-to-powerpoint': {
    title: 'Mermaid 转 PowerPoint，每个图表一张可编辑的幻灯片',
    description: '将 Mermaid 图表变成 PowerPoint 演示文稿 (.pptx)：每个图表一张幻灯片，每个方框都是可以改写、移动和重新设置样式的形状。免费，在浏览器中完成，不发送任何内容。',
    titleLead: 'Mermaid 转 PowerPoint，',
    titleAccent: '每个图表一张幻灯片',
    tagline: '粘贴 Mermaid 图表，得到一份 PowerPoint 演示文稿，每个图表一张幻灯片，以其上方的标题作为幻灯片标题。每个方框都是可以改写、移动和重新设置样式的形状。',
    catalog: 'Mermaid → PowerPoint',
    catalogText: '每个图表一张可编辑的幻灯片。',
    how1Title: '编写或粘贴图表',
    how1Text: '```mermaid 代码块中的 Mermaid 图表，每个图表位于一个标题之下，该标题会成为其幻灯片的标题。也可以打开 .md 或 .mmd 文件。',
    proofShapes: '每个方框都是 PowerPoint 形状，可以改写文字、随意移动',
    proofSmartArt: '每个图表一张幻灯片，以其上方的标题作为幻灯片标题',
    how2Text: '标准文档转换器 Pandoc 在本页面内运行。图表绘制为原生 PowerPoint 形状，而不是图片。',
    how3Title: '在 PowerPoint 中编辑一切',
    how3Text: '单击方框即可改写、移动或重新设置样式，就像其他任何 PowerPoint 形状一样。',
  },
  'markdown-to-libreoffice': {
    title: 'Markdown 转 LibreOffice (.odt)，流程图变成原生形状',
    description: '将 Markdown 转换为 LibreOffice Writer 使用的 OpenDocument 文本 (.odt)，Mermaid 流程图绘制为原生 LibreOffice 形状和连接符。免费，在浏览器中完成。',
    titleLead: 'Markdown 转 LibreOffice，',
    titleAccent: '流程图一并转换',
    tagline: '粘贴 Markdown，得到一份 LibreOffice Writer 使用的 OpenDocument 文本 (.odt)，其中 Mermaid 流程图是带有相连连接符的原生 LibreOffice 形状。',
    catalog: 'Markdown → LibreOffice',
    catalogText: '供 Writer 使用的 .odt，流程图变成 LibreOffice 形状。',
    proofShapes: '流程图中的每个方框都是 LibreOffice 形状，可以改写文字、随意移动',
    proofSmartArt: '标题、表格、列表和公式，就像普通的 Writer 文档',
    how2Text: '标准文档转换器 Pandoc 在本页面内运行。流程图绘制为原生 LibreOffice 形状，而不是图片。',
    how3Title: '在 LibreOffice 中编辑一切',
    how3Text: '单击方框即可改写文字，拖动它时连接符随之移动；其余部分是普通的 Writer 文本。',
  },
  'markdown-to-pdf': {
    title: 'Markdown 转 PDF，图表以清晰的矢量图形绘制',
    description: '将 Markdown 转换为 PDF，包含 Mermaid 和 PlantUML 图表，以清晰的矢量图形绘制，文字可选中。免费，在浏览器中完成，不会发送任何内容。',
    titleLead: 'Markdown 转 PDF，',
    titleAccent: '图表也包含在内',
    tagline: '粘贴 Markdown，通过浏览器的打印窗口得到 PDF：标题、表格、列表和公式，以及以矢量图形绘制的 Mermaid 和 PlantUML 图表，可任意放大。',
    catalog: 'Markdown → PDF',
    catalogText: '图表清晰、文字可选中的 PDF。',
    proofShapes: '图表在任何缩放下都保持清晰，不是模糊的图片',
    proofSmartArt: '可选中的文字、标题、表格、列表和公式',
    how2Text: '标准文档转换器 Pandoc 在本页面内运行，绘制出您在预览中看到的文档。',
    how3Title: '保存为 PDF',
    how3Text: '点击“保存为 PDF”，然后在浏览器的打印窗口中选择“另存为 PDF”作为目标。页面大小和页边距可在那里设置。',
  },
};

export const toolText = {
  'vscode-extension': {
    title: 'VS Code 扩展：Markdown 转 Word，图表为可编辑形状',
    description: '免费的 VS Code 扩展：把 Markdown 导出为 Word、PDF、PowerPoint 或 LibreOffice，图表在 Word 中可编辑。也可从 Open VSX 安装。',
    titleLead: '导出到 Word，',
    titleAccent: '无需离开 VS Code',
    tagline: '一键将您正在编辑的 Markdown 变成完整的 Word 文档，其中的图表成为读者可以编辑的形状、SmartArt 和图表。适用于 VS Code，并可通过 Open VSX 用于 VSCodium、Cursor 和 Windsurf。',
    catalog: 'VS Code 扩展',
    catalogText: '一键导出您正在编辑的 Markdown。也可在 Open VSX 上获取。',
    imageAlt: 'VS Code 中一个包含三个图表的 Markdown 文件；每个图表上方有一行说明它在 Word 中会变成什么：SmartArt、Word 形状或 Word 图表',
    features: [
      { title: '随处一键导出', text: '每个 Markdown 文件顶部、状态栏以及文件列表的右键菜单中都有“导出到 Word”，可一次导出多个文件。' },
      { title: '清楚每个图表会变成什么', text: '每个图表上方有一行说明它将成为 SmartArt、Word 图表还是 Word 形状，以及原因。将鼠标悬停其上可查看详情。' },
      { title: '贵公司的样式', text: '您的 Word 模板、页面大小、页边距、字体、页码和目录：导出的文档可直接交付。' },
      { title: 'PowerPoint、LibreOffice、单个图表', text: '每个图表一张幻灯片的演示文稿、LibreOffice 的 .odt，或单个图表；“复制到 Word”将其放入剪贴板。' },
    ],
    stepsTitle: '安装',
    steps: [
      '在 VS Code 中从 VS Code Marketplace 安装 md2nativedocx；在 VSCodium、Cursor 或 Windsurf 中从 Open VSX 安装。如果您的电脑无法访问这两个商店，请从 GitHub 下载 .vsix，并在“扩展”视图中选择“从 VSIX 安装”。',
      '打开一个 Markdown 文件，点击文件顶部的“导出到 Word”。',
      '首次导出时，如果未安装 Pandoc，扩展会下载一次其官方版本并校验其指纹。',
    ],
  },
  'obsidian-plugin': {
    title: 'Obsidian 插件：笔记转 Word，图表为可编辑形状',
    description: '免费开源的 Obsidian 插件，将笔记导出为 Word (.docx) 或 LibreOffice (.odt)：包含嵌入的笔记、标注和图片，Mermaid 与 PlantUML 图表成为可编辑的形状。在您的电脑上转换，不会发送任何内容。',
    titleLead: '您的笔记进入 Word，',
    titleAccent: '图表也在其中',
    tagline: '一条命令即可将 Obsidian 笔记变成可直接交付的 Word 文档：嵌入的笔记和图片各在其位，标注成为彩色方框，图表成为读者可以编辑的形状。',
    catalog: 'Obsidian 插件',
    catalogText: '将笔记导出到 Word 或 LibreOffice。',
    badge: 'Obsidian',
    features: [
      { title: '支持 Obsidian 的 Markdown', text: '嵌入的笔记、章节和图片会放在原位，标注变成彩色方框，高亮得以保留，%% 注释 %% 则不会导出。' },
      { title: '图表可以编辑', text: 'Mermaid 和 PlantUML 代码块变成 Word 形状、SmartArt 或图表：点击方框即可改写，移动方框时箭头随之移动。' },
      { title: '笔记留在您手中', text: '转换在您的电脑上进行。插件只联网一次，用于下载转换引擎，并会事先征求您的同意。' },
      { title: '不会悄悄丢失内容', text: '如有内容无法放入文档，会列出是什么以及原因。未经询问，绝不替换已有文件。' },
    ],
    stepsTitle: '安装',
    steps: [
      '在电脑版 Obsidian 中打开设置，进入第三方插件，搜索 md2nativedocx，安装并启用。',
      '右键点击笔记，选择导出为 Word (.docx)；也可使用命令面板，其中还提供用于 LibreOffice 的 .odt。',
      '首次导出时，请同意下载转换引擎（约 64 MB，仅一次）。文档会保存在笔记旁边。',
    ],
  },
  'word-add-in': {
    title: 'Word 加载项：Markdown 进出 Word，图表为可编辑形状',
    description: '免费的 Microsoft Word 加载项：粘贴 Markdown 或打开 .md 文件，Mermaid 和 PlantUML 图表成为可编辑形状；还能把 Word 内容复制回 Markdown。',
    titleLead: 'Markdown 进入 Word，',
    titleAccent: '只需一次粘贴',
    tagline: '从任何地方复制 Markdown，例如 AI 助手的回答或 README，然后粘贴到 Word 文档中：标题、表格和列表成为 Word 样式，图表成为可编辑的形状、SmartArt 和图表。',
    catalog: 'Word 加载项',
    catalogText: '将 Markdown 直接粘贴到 Word。',
    badge: 'Word',
    status: '尚未上架 Microsoft 加载项商店：请通过下方的清单文件安装。',
    artHome: '开始',
    artPaste: '粘贴 Markdown',
    artFile: '.md 文件',
    artSettings: '设置',
    features: [
      { title: '粘贴 Markdown', text: '在“开始”选项卡中点击“粘贴 Markdown”：复制的 Markdown 会出现在光标处，已转换完毕，图表已绘制。' },
      { title: '复制为 Markdown', text: '选择文档的一部分，点击“复制为 Markdown”或右键单击：您会得到 Markdown，加载项绘制的图表也会变回 Mermaid。' },
      { title: '打开、插入或保存 .md 文件', text: '作为新的 Word 文档打开，插入到您正在编写的文档的光标处，或将整个文档另存为 Markdown。' },
      { title: '可编辑的图表', text: '箭头相连的形状、SmartArt，以及可“编辑数据”的 Word 图表，与本网站的转换器相同。' },
      { title: '页面旁的 Markdown', text: '整个文档以 Markdown 显示在任务窗格中，跟随光标：点击某一行即可跳到对应段落。' },
      { title: '内容不离开 Word', text: 'Pandoc 在加载项内部运行：您的文本绝不会发送到任何地方。' },
    ],
    stepsTitle: '安装',
    steps: [
      '用本页顶部的 manifest.xml 按钮下载清单：这个小文件告诉 Word 加载项在哪里。',
      'Word 网页版：“开始”>“加载项”>“更多设置”，然后选择“上传我的加载项”，选中清单。浏览器会一直保留它，直到清除浏览器数据。',
      'Mac 版 Word（16.61 或更高版本）：在“访达”中按 Cmd+Shift+G，前往 ~/Library/Containers/com.microsoft.Word/Data/Documents/wef（如果没有 wef 文件夹就新建），把清单复制进去，重启 Word，然后选择“开始”>“加载项”> md2nativedocx。',
      'Windows 版 Word（2205 或更高版本）：运行下面的 PowerShell 命令，它们会下载清单并仅为你的 Windows 帐户注册；重启 Word，然后选择“开始”>“加载项”> md2nativedocx；如果每次启动 Word 后没有 Markdown 组，请再选一次。',
      '整个组织使用：Microsoft 365 管理员在管理中心（“设置”>“集成应用”>“加载项”>“部署加载项”）用清单地址 https://md2nativedocx.com/word/manifest.xml 部署一次。24 到 72 小时内出现在每个人的 Word 中，无需安装。',
    ],
  },
  'mcp-server': {
    title: '用于 Word 文档的 MCP 服务器，图表均可编辑',
    description: '免费的 MCP 服务器，适用于 Claude、Cursor、VS Code 及任何 MCP 客户端：助手把它编写的 Markdown 转换为完整的 Word 文档（.docx），Mermaid 和 PlantUML 图表成为可编辑的形状、SmartArt 和图表。在您的电脑上运行。',
    titleLead: '从一段对话',
    titleAccent: '到一份 Word 文档',
    tagline: '让您的 AI 助手把报告、规格说明或操作流程做成 Word 文件：它编写 Markdown，调用 md2nativedocx，交给您一个 .docx，其中的图表都是可编辑的形状、SmartArt 和图表。',
    catalog: 'MCP 服务器',
    catalogText: '让 AI 助手直接从对话中交给您一份完整的 Word 文档。',
    artAsk: '请把它做成 Word 文档',
    features: [
      { title: '一次调用，整份文档', text: '助手只需发送一次 Markdown；返回的 .docx 包含标题、表格、列表和每一个图表，可直接交付。' },
      { title: '可据以修正的警告', text: '每条警告都指出是哪个图表、在 Markdown 的哪一行：助手会自行修正该代码块并重新转换。' },
      { title: '可以放心常开', text: '它不读取文本中提到的任何图片、文件或网址，只在自己的文件夹内写入 .docx 文件，从不覆盖已有文件，并会终止耗时过长的调用。' },
      { title: '任何 MCP 客户端', text: 'Claude Desktop、Claude Code、Cursor、VS Code、Windsurf 等：这是一个标准 MCP 服务器，用 Node.js 在您的电脑上运行。' },
    ],
    stepsTitle: '设置',
    steps: [
      '如果电脑上还没有 Node.js 和 Pandoc（pandoc.org），请先安装：服务器用 Pandoc 写出文档。',
      '按下方所示，把服务器添加到助手的 MCP 设置中。',
      '请助手生成 Word 文档。文件写入服务器运行时所在的文件夹，或 MD2NATIVEDOCX_MCP_ROOT 指定的文件夹。',
    ],
  },
  'command-line': {
    title: '用命令行、脚本或 CI 把 Markdown 转为 Word',
    description: '免费的命令行工具，支持 Windows、macOS 和 Linux：npx @md2nativedocx/cli 把 Markdown 转为 .docx、.odt 或 .pptx，图表可编辑。',
    titleLead: 'Markdown 转 Word，',
    titleAccent: '一条命令搞定',
    tagline: '在终端、构建脚本或 CI 流水线中转换：得到与 VS Code 扩展相同的 Word 文档，使用您的模板、带目录，图表都是读者可以编辑的形状、SmartArt 和图表。',
    catalog: '命令行',
    catalogText: 'npx @md2nativedocx/cli report.md，适用于脚本、Git 钩子和 CI。',
    features: [
      { title: '贵公司的模板', text: '--reference-doc 使用您的 Word 模板，包括样式、页面设置、页眉和页脚；--toc 添加目录。' },
      { title: 'Word、LibreOffice、PowerPoint', text: '输出文件的扩展名决定格式：.docx、用于 LibreOffice 的 .odt，或每个图表一张幻灯片的 .pptx。' },
      { title: '为 CI 而设计', text: '流水线可以检查的退出码，以及文档旁的 .log，其中列出每条警告及其所属图表和在 Markdown 中的行号。' },
      { title: '处理他人编写的 Markdown 也安全', text: '使用 --sandbox 时，Pandoc 不读取文本中提到的任何图片、文件、网址或网络共享。' },
    ],
    stepsTitle: '安装',
    steps: [
      '如果电脑上还没有 Node.js 18 或更高版本以及 Pandoc（pandoc.org），请先安装。',
      '在 Markdown 文件所在的文件夹中运行下方任一命令：npx 会在第一次运行时下载命令行工具。',
      '在项目中，最好固定版本：npm install --save-dev --save-exact @md2nativedocx/cli，然后运行 md2nativedocx report.md -o report.docx。',
    ],
  },
  skill: {
    title: 'AI 智能体技能（Skill）：Markdown 转 Word，图表可编辑',
    description: '免费的技能，适用于 Claude、ChatGPT、Codex、Cursor 及其他 AI 智能体：它教智能体用 md2nativedocx 编写 Word 文档（.docx），Mermaid 和 PlantUML 图表成为可编辑的形状、SmartArt 和图表，并自行修正警告。',
    titleLead: '教会您的智能体',
    titleAccent: '编写 Word 文档',
    tagline: '只需安装一次技能。当您让编程智能体把报告、规格说明或操作流程做成 Word 文件时，它会编写 Markdown、运行 md2nativedocx、修正警告所指出的图表，然后把 .docx 交给您。',
    catalog: 'AI 智能体技能',
    catalogText: 'Claude、ChatGPT、Codex、Cursor：由智能体自己写出 Word 文档。',
    artAsk: '请把它做成 Word 文档',
    features: [
      { title: '需要时才使用', text: '当您要求 Word 文档、.docx 或可编辑的图表时，智能体会读取这项技能；其他时候不会用到它。' },
      { title: '完整的方法', text: '哪种图表会成为 SmartArt、图表或形状，模板和目录的选项，以及如何阅读警告。' },
      { title: '自行修正', text: '每条警告都指出是哪个图表、在哪一行：智能体会修正该代码块并重新转换，无需您动手。' },
      { title: 'MCP 服务器或命令行', text: '如果已安装 MCP 服务器，智能体会调用它；否则就用 Node.js 和 Pandoc 运行命令行。' },
    ],
    chat: {
      title: '在浏览器中的 Claude 或 ChatGPT 里使用',
      steps: [
        '用上方的按钮下载 md2nativedocx-skill.zip，无需解压，也无需安装其他任何东西。',
        '在 Claude 中打开插件页面，选择添加，然后上传该文件。设置中须允许执行代码。',
        '在 ChatGPT 中打开插件页面，进入 Skills，选择添加，然后上传该文件。OpenAI 仅在部分套餐中提供此功能。',
        '在新对话中要求生成 Word 文档。文档在助手自己的工作环境中生成：md2nativedocx 不会收到任何内容。',
      ],
    },
    stepsTitle: '在编程智能体中使用',
    steps: [
      '如果电脑上还没有 Node.js 和 Pandoc（pandoc.org），请先安装：技能会运行命令行工具。',
      '在 Claude Code 中安装插件；其他智能体则按下方所示，用 npx skills 添加技能。',
      '请智能体生成 Word 文档。它会在您的项目文件夹中转换，并告诉您还剩哪些警告。',
    ],
  },
  developers: {
    title: '面向开发者：以 npm 库形式提供的 md2nativedocx 引擎',
    description: '公有领域（CC0）的 npm 库：把 Mermaid 转为 Word 原生 XML，生成完整的 .docx 或 .pptx，并为您的 Pandoc 流程提供 Lua 过滤器。',
    titleLead: '引擎，',
    titleAccent: '用在您自己的代码里',
    tagline: '扩展、MCP 服务器和本网站背后的库，发布在 npm 上并属于公有领域：把单个图表渲染为 Word XML，在 Node 中转换整份文档，或把图表接入您自己的 Pandoc 命令。',
    catalog: '面向开发者',
    catalogText: 'npm 上的 renderDiagram()、convert() 和 Pandoc 过滤器。',
    features: [
      { title: '@md2nativedocx/core', text: 'renderDiagram() 把一个 Mermaid 或 PlantUML 图表转换为 Word XML：形状、SmartArt 或图表，并附带所需的部件。TypeScript 编写，无需 Pandoc，可在 Node 或浏览器中运行。' },
      { title: '@md2nativedocx/cli', text: 'convert() 从 Markdown 写出完整的 .docx 或 .odt，以 Buffer 返回，支持命令行的所有选项。需要安装 Pandoc。' },
      { title: '@md2nativedocx/pptx', text: 'exportPptx() 把 Markdown 文本中的 Mermaid 代码块转换为 .pptx，每个图表一张幻灯片，均为可编辑的形状。' },
      { title: '@md2nativedocx/pandoc-filter', text: '命令行在 Pandoc 中运行的 Lua 过滤器。单独使用时，pandoc -L md2nativedocx.lua 把图表画成形状；SmartArt 和 Word 图表需要命令行工具。' },
    ],
    stepsTitle: '开始使用',
    steps: [
      'npm install @md2nativedocx/core 用于逐个渲染图表，或 @md2nativedocx/cli 用于整份文档（需安装 Pandoc）。',
      '每个导出的函数和类型都在其包中有文档说明：编辑器会在您输入时显示。',
      '代码属于公有领域（CC0-1.0）。其架构和所遵循的安全规则都在 GitHub 上。',
    ],
  },
};

/** The commitments page (commitments.mjs, CommitmentsText). */
export const commitmentsText = {
  title: '我们的承诺：质量、标准与安全',
  description: 'md2nativedocx 在每次发布前检查什么（Word 自身的架构、真实的 Word、三种操作系统），遵循哪些标准（经由 Pandoc 的 Markdown、Mermaid 官方示例、Office Open XML、OpenDocument），以及它绝不会放进文档的东西。',
  titleLead: '我们承诺什么，',
  titleAccent: '以及如何验证',
  tagline: '交给别人的文档必须能打开、显示正确并且安全。以下是 md2nativedocx 在每个版本发布前检查的内容、遵循的标准，以及它绝不会做的事。',
  sections: [
    {
      title: '每个版本发布前的检查',
      items: [
        { title: 'Word 自身的规则', text: '每次修改都会转换一组示例文档，并用 Microsoft 的 Open XML SDK 按 Word 实际执行的架构进行校验；.odt 文件按 OpenDocument 架构校验。md2nativedocx 绘制的图表必须零错误通过。' },
        { title: '在真实的 Word 中打开', text: '改变图表外观的修改在发布前会在桌面版 Word 中打开查看，.odt 则在 LibreOffice 中查看。两者并不总是一致，所以仅通过测试还不够。' },
        { title: 'Windows、macOS 和 Linux', text: '每次修改都会在三个系统上运行测试，并且都使用同一个固定版本的 Pandoc。' },
        { title: '来自任何人的文本', text: '标签可能来自任何人，包括 AI 助手。每个标签在进入文档前都会被转义，图表解析器也会用大量随机输入进行测试，而不仅仅是示例。' },
      ],
    },
    {
      title: '我们遵循的标准',
      items: [
        { title: '由 Pandoc 读取 Markdown', text: 'md2nativedocx 不自己编写 Markdown 解析器。由权威文档转换器 Pandoc 读取标题、列表、表格、脚注、任务列表、LaTeX 公式和 YAML 头信息，并写成 Word 样式和公式。' },
        { title: '以 Mermaid 为标尺', text: `Mermaid ${C.version} 的 ${C.examples} 个官方示例中，${C.clean} 个（${P}%）转换时没有任何提示，且没有一个失败。每次修改时，每个示例还会与 Mermaid 自身的解析结果逐个节点、逐条连线地比对。` },
        { title: '符合标准的 Office 文件', text: '.docx 和 .pptx 遵循 Office Open XML（ECMA-376），.odt 遵循 OpenDocument 1.3（OASIS）。图表会变成 Word 和 PowerPoint 自己创建的对象：带粘附连接线的形状、SmartArt，以及带数据的 Word 图表。' },
        { title: '任何语言，任何文字', text: '本站支持七种语言（含阿拉伯语），VS Code 扩展支持六种。任何文字的标签，无论带重音、西里尔文、中文还是阿拉伯文，都会经过测量以放入其方框，中文字符按全角计算，并在桌面版 Word 中检查。' },
      ],
    },
    {
      title: '我们绝不会做的事',
      items: [
        { title: '把您的文本发送到任何地方', text: '本站在您的浏览器中完成转换，其页面不允许连接任何其他网站。Word 加载项在 Word 内部完成转换；其页面除 Microsoft 要求每个加载项使用的 Office.js 外，不从其他地方加载任何内容。VS Code 扩展、命令行和 MCP 服务器都在您自己的电脑上转换。' },
        { title: '在文件中放入任何主动内容', text: '没有宏，没有脚本，也没有 Word 或 LibreOffice 会跟随去获取内容的链接：Follina 攻击所利用的机制被排除在 md2nativedocx 写出的每个文件之外。' },
        { title: '运行未经验证的程序', text: 'Pandoc 是其作者发布的官方版本，在运行前按其公布的指纹进行校验，本站和 VS Code 扩展都是如此。PlantUML 从不运行：其文本由 md2nativedocx 自己的代码读取，!include 不会被跟随。' },
        { title: '隐藏代码', text: 'md2nativedocx 的全部内容都属于公有领域（CC0）并公开在 GitHub 上。其 npm 包由 GitHub Actions 发布并附带来源证明，绝不从某个人的电脑上发布。' },
      ],
    },
    {
      title: '出现问题时',
      items: [
        { title: '没有什么会悄悄消失', text: '尚未绘制的图表类型会在文档中变成一条可见的说明，每次转换都会列出其提示：被忽略的选项、文档无法显示的图标。' },
        { title: '报告的问题会变成测试', text: '请在 GitHub 上告诉我们。转换出错的图表会变成一项测试，同样的错误不会在无人察觉时重现。' },
      ],
    },
  ],
};

const FENCE = '```';

/** The example each page loads: it produces what that page announces (scripts/check-examples.mjs). */
export const examples = {
  'markdown-to-word': `---
title: 版本回顾
---

# 当前进展

本次版本按时发布。这份报告介绍**流程如何运转**、谁与谁交互，以及下一步计划。

## 变更如何发布

${FENCE}mermaid
flowchart TD
  A[合并请求] --> B{代码评审}
  B -- 通过 --> C[合并]
  B -- 需修改 --> A
  C --> D[(发布)]
${FENCE}

## 谁调用谁

${FENCE}mermaid
sequenceDiagram
  participant U as 用户
  participant A as 应用
  participant S as 服务器
  U->>A: 导出
  A->>S: 转换
  S-->>A: 文档
  A-->>U: 下载
${FENCE}

## 时间花在哪里

${FENCE}mermaid
pie title 时间分配
  "构建" : 45
  "测试" : 30
  "评审" : 25
${FENCE}

## 下一步

${FENCE}mermaid
mindmap
  root((下个版本))
    质量
      更多测试
      更快的 CI
    用户
      反馈
      文档
${FENCE}

## 数据模型

${FENCE}plantuml
class 文档
class 图表
class 形状
文档 <|-- 报告
图表 <|-- 流程图
图表 <|-- 时序图
${FENCE}

| 事项 | 负责人 | 状态 |
|------|--------|------|
| 测试 | 安娜 | 已完成 |
| 文档 | 李明 | 进行中 |
`,
  'mermaid-to-word': `${FENCE}mermaid
flowchart TD
  A[报告故障] --> B{严重程度？}
  B -- 高 --> C[呼叫值班工程师]
  B -- 低 --> D[创建工单]
  C --> E[事后复盘]
${FENCE}
`,
  'plantuml-to-word': `# 保存报告

${FENCE}plantuml
@startuml
actor 用户
participant 应用
database 存储
用户 -> 应用: 保存报告
应用 -> 存储: 写入
存储 --> 应用: OK
应用 --> 用户: 已保存
@enduml
${FENCE}

# 审阅流程

${FENCE}plantuml
@startuml
start
:撰写草稿;
if (已审阅？) then (是)
  :发布;
else (否)
  :修改;
endif
stop
@enduml
${FENCE}
`,
  'mermaid-to-powerpoint': `# 请求如何处理

${FENCE}mermaid
flowchart LR
  A[请求] --> B{信息完整？}
  B -- 是 --> C[处理]
  B -- 否 --> D[补充信息]
  D --> A
${FENCE}

# 谁与谁沟通

${FENCE}mermaid
sequenceDiagram
  participant C as 客户
  participant S as 支持
  participant T as 团队
  C->>S: 提交工单
  S->>T: 升级
  T-->>S: 修复
  S-->>C: 答复
${FENCE}

# 时间花在哪里

${FENCE}mermaid
pie
  "支持" : 40
  "开发" : 45
  "会议" : 15
${FENCE}
`,
  'markdown-to-libreoffice': `---
title: 入职流程
---

# 第一天

每位新同事都走同样的流程。下面的流程图由 **LibreOffice 形状**组成：移动一个方框，它的箭头会随之移动。

${FENCE}mermaid
flowchart TD
  A[报到] --> B{电脑已就绪？}
  B -- 是 --> C[账号与权限]
  B -- 否 --> D[借用电脑]
  D --> C
  C --> E[团队介绍]
${FENCE}

## 分工

| 步骤 | 负责人 |
|------|--------|
| 电脑 | IT 部门 |
| 账号 | IT 部门 |
| 介绍 | 经理 |
`,
  'markdown-to-pdf': `---
title: 季度报告
---

# 摘要

下面的流程图以矢量图形绘制：随意放大，依然清晰。

${FENCE}mermaid
flowchart LR
  A[请求] --> B{完整吗？}
  B -- 是 --> C[处理]
  B -- 否 --> D[询问详情]
${FENCE}

## 结果

| 季度 | 已关闭工单 |
|-------|-------|
| Q1 | 42 |
| Q2 | 57 |
`,
};

/** 隐私政策、使用条款和支持页面（text-pages.mjs，TextPageText）。 */
export const policyText = {
  enterprise: {
    title: '企业部署：开源的 Markdown 转 Word，在您自己的电脑上运行',
    description: '在组织中部署 md2nativedocx：开源 (CC0)，文档在您自己的电脑上转换，无需账户，也无许可费用。如何验证、如何安装、安全和法务团队会问什么，以及它的局限。',
    titleLead: '为您的组织而备，',
    titleAccent: '有据可查',
    tagline: '免费、开源，无需谈判：文档在您自己的电脑上转换。本页为 IT、安全和法务团队提供自行核实所需的信息，包括局限。',
    sections: [
      {
        title: '自己验证',
        items: [
          { title: '断开网络', text: '打开转换器，等它准备就绪，然后断网：关闭 Wi-Fi，拔掉网线。粘贴文本并下载 Word 文档。它照常工作，因为不需要发送任何内容。我们也在网站服务器停止的情况下运行同样的测试。' },
          { title: '查看页面发送了什么', text: '打开浏览器的开发者工具 (F12)，进入“网络”标签页，然后转换一份文档。您会看到页面加载自己的文件，没有任何请求携带您的文本。' },
          { title: '由浏览器强制执行', text: '每个转换页面都带有由浏览器执行的安全策略：不联系其他网站，不加载外来脚本。网站本身只是 GitHub Pages 上的一组普通文件，背后没有可以接收文档的程序。' },
          { title: '阅读代码', text: '代码及其历史全部公开。npm 包由 GitHub Actions 构建，并附有签名记录，标明其来源提交。' },
        ],
      },
      {
        title: '四种部署方式',
        items: [
          { title: '在浏览器中，无需安装', text: '让团队直接使用本网站，或托管您自己的副本：它是一个由普通文件组成的文件夹，您可以从代码仓库构建，并在内网通过 HTTPS 提供。' },
          { title: 'VS Code，无需管理员权限', text: '扩展按用户安装。在封闭网络中，它从您的内部镜像获取 Pandoc 和 .NET，仍会核对指纹，设置可通过 GPO 或 Intune 下发。' },
          { title: '在 Word 中，供所有人使用', text: 'Microsoft 365 管理员可以通过清单文件部署加载项。它尚未进入 Microsoft 商店。其页面来自本网站，Office.js 来自 Microsoft。' },
          { title: '在流水线和 AI 助手中', text: '命令行和 MCP 服务器在您的机器上运行，需要 Node.js 和 Pandoc。沙盒选项可防止文本让 Pandoc 读取文件或网址；在 MCP 服务器中它始终开启。助手所用的模型可能托管在别处：这由您决定。' },
        ],
      },
      {
        title: '您的团队会问什么',
        items: [
          { title: '法务与采购', text: '代码属于公有领域 (CC0)：无费用，无席位限制，无合同，可用于商业用途。Pandoc 采用 GNU GPL 许可，作为独立程序运行，未经修改。' },
          { title: '个人数据', text: '没有账户，没有访问分析，任何文档都不会到达我们这里。托管网站的 GitHub 会收到每次访问的技术数据，例如 IP 地址。' },
          { title: '安全', text: '各项风险及其应对措施均已公开：恶意文本、陷阱文件、依赖项、下载内容。生成的文件不含宏，也不含脚本。' },
          { title: '您的 Word 模板', text: '将公司的 .docx 交给扩展或命令行：其样式、字体、页眉和页脚会应用于每份文档。' },
        ],
      },
      {
        title: '决定之前须知',
        items: [
          { title: '一位维护者，没有支持合同', text: '项目由一个人公开维护，不提供担保，也不承诺响应时间。由于代码属于公有领域，无论发生什么，您的团队都可以自行维护一份副本。' },
          { title: '从试点开始', text: '推广之前，请用您自己的几份文档、模板和 Word 版本试用。每种图表会变成什么、有何局限，均已逐一列出。' },
          { title: '还有问题？', text: '请在 GitHub issue 中提出，不要包含机密内容：答案也会帮到下一个组织。' },
        ],
      },
    ],
  },
  privacy: {
    title: '隐私政策',
    description: 'md2nativedocx 不收集任何信息：没有账户、没有 Cookie、没有统计分析。您的文档在您自己的电脑上转换——在浏览器、Word 或您的机器中——绝不会发送到任何地方。',
    titleLead: '您的文档',
    titleAccent: '始终留在您手中',
    tagline: '本政策适用于 md2nativedocx 的所有形式：本网站、Word 加载项、VS Code 扩展、命令行和 MCP 服务器。简而言之：我们不收集任何信息，您的文档也从不离开您的电脑。',
    sections: [
      {
        title: '我们收集什么',
        items: [
          { title: '什么也不收集', text: '没有账户、没有 Cookie、没有统计分析、没有广告，也没有任何形式的跟踪。md2nativedocx 没有自己的服务器，无从接收任何关于您的信息。' },
          { title: '您的文档', text: '转换在您自己的电脑上进行：本网站在浏览器中，加载项在 Word 中，扩展、命令行和 MCP 服务器在您的机器上。您粘贴或打开的 Markdown 以及生成的文档从不上传。' },
          { title: '您的设置', text: '加载项将其设置（SmartArt、图表、外观、图标样式）保存在您电脑上 Word 自己的存储中，既不同步，也不发送。' },
          { title: '文档中的图表文本', text: '使用加载项粘贴图表时，其 Mermaid 或 PlantUML 文本会保留在 Word 文档中，以便日后在其中编辑。Word 不会显示它，但如果您发送该文件，它会随文件一起传送。加载项的一项设置可以关闭此功能，另一项可以从文档中删除这些文本。' },
        ],
      },
      {
        title: '仍会经过网络的内容',
        items: [
          { title: '加载页面', text: '本网站和加载项的页面由 GitHub Pages 提供。与任何网站托管商一样，GitHub 会收到每个请求的技术数据（例如您的 IP 地址），并按其自己的隐私声明处理。我们不会从中获得任何日志、统计或数据。' },
          { title: '加载项中的 Microsoft 脚本', text: 'Microsoft 要求每个 Word 加载项从 Microsoft 的服务器加载其 Office.js 库。Word 在打开加载项时完成加载，适用 Microsoft 的隐私声明，该声明也涵盖您对 Word 的使用。加载项页面不加载任何其他外部脚本，本网站则一个都不加载。' },
          { title: 'VS Code 扩展的下载', text: '当缺少 Pandoc 或 .NET 运行时时，扩展会从其官方发布方下载，并在运行前用预先固定的指纹校验。只请求该文件：不会发送任何关于您或您文档的信息。' },
          { title: 'Markdown 中引用的图片', text: '使用扩展或命令行时，如果您的 Markdown 显示一张来自网址的图片，Pandoc 会像任何转换器一样下载它放入文档。沙盒设置可禁止这一行为；MCP 服务器始终如此运行，本网站和加载项则从不下载任何内容。' },
        ],
      },
      {
        title: '您选择分享的内容',
        items: [
          { title: '报告问题', text: '如果您在 GitHub 上提交 issue，您写的内容是公开的，并受 GitHub 条款约束。转换下方的 👍、👎 和“报告问题”链接只会打开这样一个 issue，其中预先填好图表类型、转换提示、版本以及您的浏览器或 Word 版本；从不包含您的文档。在您提交之前不会发送任何内容，您事先能看到每一个字。提示可能引用您的文档：请勿包含任何机密信息。' },
          { title: '安全问题', text: '安全问题请通过 GitHub 的私密漏洞报告私下报告，只有维护者能看到。' },
        ],
      },
      {
        title: '关于本政策',
        items: [
          { title: '变更', text: '本政策的任何变更都会在本页以新日期发布，其完整历史在项目仓库中公开。md2nativedocx 如要开始收集任何信息，必先在此说明。' },
          { title: '您的权利', text: '如果您写信给我们，您的地址和邮件内容仅用于回复您。根据 GDPR，您可以通过 ennead.studio@gmail.com 要求查阅、更正或删除这些信息，或反对其使用。您也可以向数据保护机构投诉，在法国为 CNIL。' },
          { title: '问题', text: 'md2nativedocx 是由 Ennead Studio（SAS，法国凡尔赛）发布的开源项目，该公司对本政策负责。请写信至 ennead.studio@gmail.com；如果问题可以公开，也可在 GitHub issue 中提出。' },
        ],
      },
    ],
  },
  legal: {
    title: '法律声明',
    description: 'md2nativedocx 的发布者与托管方：位于法国凡尔赛的 Ennead Studio 公司和 GitHub Pages。公司信息、联系方式与权利说明。',
    titleLead: '谁在制作',
    titleAccent: 'md2nativedocx',
    tagline: 'md2nativedocx 由法国凡尔赛的独立工作室 Ennead Studio 发布。本页说明我们是谁、网站由谁托管以及如何联系我们。',
    sections: [
      {
        title: '发布者',
        items: [
          { title: '公司', text: 'Ennead Studio，法国简化股份公司（SAS），注册资本 1,000 欧元。' },
          { title: '注册信息', text: 'RCS Versailles 994 368 595。欧盟增值税号：FR01994368595。' },
          { title: '注册地址', text: '4 bis rue du Pont Colbert, 78000 Versailles，法国。' },
          { title: '出版负责人', text: 'Nicolas Bridelance，Ennead Studio 总裁。' },
          { title: '联系方式', text: '有关本网站或 md2nativedocx 的任何问题，请发送电子邮件。' },
        ],
      },
      {
        title: '托管',
        items: [
          { title: 'GitHub Pages', text: '本网站由 GitHub, Inc. 托管，地址：88 Colin P. Kelly Jr. Street, San Francisco, CA 94107，美国。' },
        ],
      },
      {
        title: '权利与数据',
        items: [
          { title: '知识产权', text: 'md2nativedocx 的代码和文字属于公有领域（CC0 1.0）。第三方软件和商标归其各自所有者所有，详见使用条款。' },
          { title: '个人数据', text: '本网站不使用 Cookie，也不统计访问量。每页底部链接的隐私政策说明了详情和您的权利。' },
        ],
      },
    ],
  },
  terms: {
    title: '使用条款',
    description: 'md2nativedocx 免费且属于公共领域（CC0 1.0）：可用于任何用途，包括商业用途。它不附带任何担保：在依赖其生成的文档之前，请先检查。',
    titleLead: '免费使用，',
    titleAccent: '用途不限',
    tagline: '本条款适用于 md2nativedocx 的所有形式：本网站、Word 加载项、VS Code 扩展、命令行和 MCP 服务器。',
    sections: [
      {
        title: '您的权利',
        items: [
          { title: '公共领域', text: 'md2nativedocx 依据 CC0 1.0 通用协议贡献给公共领域。您可以出于任何目的（包括商业目的）使用、复制、修改和分享它，无需许可，也无需付费。' },
          { title: '您的文档归您所有', text: 'md2nativedocx 对您所写的内容及其为您生成的文档不主张任何权利。' },
        ],
      },
      {
        title: '他人的软件',
        items: [
          { title: 'Pandoc', text: '转换本身由 Pandoc 完成，它是采用 GNU GPL 第 2 版或更高版本的自由软件，未经修改使用。其许可证和源代码在其提供之处一并提供。' },
          { title: 'Microsoft Word 和 Office.js', text: '加载项在 Word 中运行并使用 Microsoft 的 Office.js。您对 Word 和 Office 的使用仍受 Microsoft 自己的条款约束。' },
          { title: '其他组件', text: '网站、加载项和扩展中包含的其他第三方代码保留其各自的开源许可证；相关声明随各自一同提供。' },
        ],
      },
      {
        title: '不提供担保',
        items: [
          { title: '按原样提供', text: 'md2nativedocx 按原样提供，不附带任何明示或默示的担保，包括对特定用途适用性的担保。在依赖或转交其生成的任何文档之前，请先检查。' },
          { title: '责任', text: '在法律允许的最大范围内，其作者对使用它所造成的任何损害概不负责，包括数据或文档的丢失。本条款不限制法律赋予您且不允许放弃的任何权利。' },
        ],
      },
      {
        title: '名称与变更',
        items: [
          { title: '商标', text: 'Microsoft、Word、PowerPoint 和 Office 是 Microsoft Corporation 的商标；LibreOffice、Mermaid、PlantUML 和 Pandoc 归其各自所有者所有。md2nativedocx 是独立项目，与上述任何一方均无关联，也未获其认可。' },
          { title: '变更', text: '本条款的任何变更都会在本页以新日期发布，其完整历史在项目仓库中公开。' },
        ],
      },
    ],
  },
  support: {
    title: '支持',
    description: 'md2nativedocx 帮助：用户手册、每种图表会变成什么、如何在 GitHub 上报告问题，以及如何私下报告安全问题。',
    titleLead: '需要帮助？',
    titleAccent: '请看这里',
    tagline: 'md2nativedocx 免费，并在 GitHub 上公开开发。这里告诉您在哪里找到答案，以及如何报告问题以便修复。',
    sections: [
      {
        title: '查找答案',
        items: [
          { title: '用户手册', text: '每个选项、每种图表类型和每项设置，附有示例。目前仅有法语版。' },
          { title: '每种图表会变成什么', text: 'Mermaid 和 PlantUML 的每种图表类型、它在 Word、PowerPoint 和 LibreOffice 中会变成什么，以及已知限制。' },
          { title: '已有的问题', text: '搜索项目的 GitHub issues：您的问题可能已有答案。' },
        ],
      },
      {
        title: '报告问题',
        items: [
          { title: '提交 issue', text: '说明您做了什么、期望什么以及发生了什么，并附上能重现问题的最短 Markdown。issue 是公开的：请先删除任何机密内容。' },
          { title: '从 Word 加载项报告', text: '转换失败时，加载项窗格中的“复制技术详细信息”会复制版本信息和错误消息，绝不包括您的文档。请将其粘贴到 issue 中。' },
          { title: '提出改进建议', text: '也欢迎以 issue 的形式提出想法，以及您需要的图表类型。' },
        ],
      },
      {
        title: '安全',
        items: [
          { title: '私下报告', text: '请勿为安全问题提交公开 issue：请按 SECURITY.md 的说明，使用 GitHub 的私密漏洞报告。' },
        ],
      },
    ],
  },
};

/** The home page's showcase (home-showcase.mjs): same keys as en.mjs. @type {import('./en.mjs').HomeText} */
export const homeText = {
  convert: 'Markdown → Word',
  wordToMarkdown: 'Word → Markdown',
  privacyProof: '如何验证',
  alsoIn: '也可在 {word}、{vscode}、{obsidian}、{cli}中使用，并供您的{agents}调用。',
  alsoInNames: { word: 'Word', vscode: 'VS Code', obsidian: 'Obsidian', cli: '命令行', agents: 'AI 智能体' },
  heroShotAlt: 'Word 中由形状组成的“网上商店”流程图：一个方框被选中，显示其控点。',
  heroWhere: '，选中一个方框：可以移动，箭头随之跟随。',
  apps: { word: 'Word', powerpoint: 'PowerPoint', libreoffice: 'LibreOffice Writer' },
  getTitle: '您的文本会变成什么',
  getIntro: 'Word、PowerPoint 和 LibreOffice 的截图，由脚本拍摄，仅作裁剪。示例文字为英文；Word 自身在页边添加的文字为法语。',
  stamp: '仅 md2nativedocx 可以',
  tryIt: '打开示例',
  openDocx: '打开 .docx',
  features: {
    smartart: {
      tab: 'SmartArt',
      title: '循环图变成真正的 SmartArt',
      text: '流程、循环、组织结构图和思维导图以 SmartArt 呈现：颜色、样式和文字都可以在 Word 功能区中修改。',
      alt: 'Word 中以 SmartArt 呈现、已选中的“计划、执行、检查、处理”循环。',
      where: '，可从功能区修改的 SmartArt 图形。',
    },
    charts: {
      tab: '图表',
      title: '数据可编辑的图表',
      text: '饼图、条形图、折线图和雷达图都会变成 Word 图表。右键单击“编辑数据”，电子表格随即打开。',
      alt: 'Word 中一个已选中的网站访客柱形和折线图，以及一个营销预算饼图。',
      where: '，两个附带数据的 Word 图表。',
    },
    revisions: {
      tab: '修订',
      title: '修订和批注，双向往返',
      text: '用 CriticMarkup 写的插入、删除和批注会变成带作者信息的 Word 修订，可接受或拒绝；在 Word 中所做的修订会以 CriticMarkup 返回。',
      alt: 'Word：带下划线插入内容和页边显示删除内容的文本，一个流程图及其题注，一个表格和一个“保证时限”提示框。',
      where: '，插入和删除均被跟踪，在页边显示。',
    },
    figures: {
      tab: '题注',
      title: '题注、交叉引用和图表目录',
      text: '带编号的图和表，Word 会自动更新的“图 1”之类的引用，以及由 Word 填写的图目录和表目录。只需在文档头部写一行：lof: true。',
      alt: 'Word：标题下方是带页码的图表目录和表格目录。',
      where: '，由 Word 填写的图表目录和表格目录。',
    },
    back: {
      tab: '回到 Markdown',
      title: '回到 Markdown，图表一并回来',
      text: '在 Word 中审阅、修改过的 .docx 可以转回 Markdown。每个图表都在文件中保留了自己的 Mermaid 或 PlantUML 文本：转回时您得到的是代码，并带上在 Word 中所做的修改。',
      alt: 'Word 中的“网上商店”流程图，其 Mermaid 代码从中返回。',
      where: '，代码从中返回的文档。',
    },
    pptx: {
      tab: 'PowerPoint',
      title: '同一张图，变成幻灯片',
      text: '选择 .pptx：每个图表都会成为一张由 PowerPoint 形状组成的幻灯片，标题取自其前面的小标题。',
      alt: 'PowerPoint 中由形状组成的“Online shop”幻灯片。',
      where: '，由形状组成的幻灯片。',
    },
    odt: {
      tab: 'LibreOffice',
      title: '还有 .odt，真正的绘图',
      text: '适用于 LibreOffice 以及要求 OpenDocument 的机构：流程图是 LibreOffice 绘图，连接线也一样。',
      alt: 'LibreOffice Writer 中由形状组成的流程图：橙色判断框、紫色步骤和一个“发货”分组。',
      where: '，带连接线的 LibreOffice 绘图。',
    },
  },
  pandocTitle: '以及文档的其余部分',
  pandocIntro: '标题、表格、公式、引文、脚注：使用 Word 样式，就像您亲手输入的一样。',
  pandocText: '这部分由 Pandoc 写成。它是 John MacFarlane 及其贡献者开发的文档转换器，做得非常好。我们为 Word 做了调校。',
  pandocAlt: '一页 Word：标题，带脚注标记和引文的段落，公式，带题注的预算表，参考文献一节。',
  pandocWhere: '，Word 显示的页面。',
};

/** The home page's own examples (home-showcase.mjs): same keys as en.mjs. */
export const tryExamples = {
  shapes: `# 网上商店

${FENCE}mermaid
flowchart TD
  user([客户]) --> fw{防火墙}
  fw -->|已拦截| log[安全日志]
  fw -->|已放行| lb[负载均衡器]
  subgraph cloud [私有云]
    app1[Web 服务器 1]
    app2[Web 服务器 2]
    db[(客户数据库)]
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
  smartart: `# 从想法到发布

${FENCE}mermaid
flowchart LR
  A[想法] --> B[原型] --> C[开发] --> D[发布]
${FENCE}

# 分工

${FENCE}mermaid
flowchart TD
  D[管理层] --> V[销售]
  D --> P[产品]
  D --> S[支持]
  P --> W[网页]
  P --> M[移动端]
${FENCE}

# 下一个版本

${FENCE}mermaid
mindmap
  root((下一个版本))
    质量
      更多测试
      更快的 CI
    用户
      反馈
      文档
${FENCE}
`,
  charts: `# 半年总结

${FENCE}mermaid
xychart-beta
  title "网站访问量（千人）"
  x-axis [1月, 2月, 3月, 4月, 5月, 6月]
  y-axis "千人" 0 --> 60
  bar "访问量" [12, 18, 24, 31, 40, 52]
  line "目标" [10, 16, 22, 30, 38, 50]
${FENCE}

${FENCE}mermaid
pie
  title 市场预算
  "社交媒体" : 42
  "展会" : 23
  "内容" : 20
  "广告" : 15
${FENCE}
`,
  pandoc: `---
title: 可行性研究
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

# 成本

总成本采用通常的公式[^1]，最早的研究就已提出 [@knuth]：

$$C = \\sum_{k=1}^{n} \\frac{q_k \\, p_k}{(1 + r)^k}$$

| 项目 | 第 1 年 | 第 2 年 | 变化 |
|:-----|-------:|-------:|-----:|
| 硬件 | 12,000 | 4,000 | −67% |
| 许可证 | 3,500 | 3,600 | +3% |
| 培训 | 2,000 | 500 | −75% |
| **合计** | **17,500** | **8,100** | **−54%** |

: 两年预算

版式遵循 @lamport 的原则，尤其是表格。

[^1]: 其中 $r$ 为折现率，$q_k$ 和 $p_k$ 为第 $k$ 年的数量和价格。

# 参考文献
`,
  document: `---
title: 在线服务上线
revision-author: 王芳
revision-date: 2026-12-16
lof: true
lot: true
---

# 申请的流转

每份申请都经过三个步骤，见 @fig:liuzhuan。各步骤的{~~平均~>中位~~}耗时见 @tbl:haoshi{++，按上一季度测得++}。

${FENCE}{.mermaid #fig:liuzhuan caption="申请的流转"}
flowchart LR
  A[收到申请] --> B{材料齐全？}
  B -->|是| C[处理]
  B -->|否| D[提醒客户]
  C --> E[发送答复]
${FENCE}

| 步骤 | 耗时 | 负责方 |
|---|---:|---|
| 审核 | 1 天 | 前台 |
| 处理 | 3 天 | 业务组 |
| 答复 | 1 天 | 前台 |

: 各步骤耗时 {#tbl:haoshi}

> [!IMPORTANT] 承诺时限
> 材料齐全的申请最迟在 {--七--}{++五++} 个工作日内得到答复。

{==自动提醒==}{>>上线前请与法务确认。<<}在客户两天未回复后发出。
`,
};

/** The labels of the draw.io → Word page's example (drawio-example.mjs). */
export const drawioExample = {
  file: 'order.drawio',
  pages: ['订单处理', '系统'],
  received: '收到订单',
  inStock: '有库存？',
  yes: '是',
  no: '否',
  ship: '发货',
  supplier: '向供应商订货',
  invoice: '发票',
  browser: '浏览器',
  cloud: '私有云',
  web: 'Web 服务器',
  orders: '订单',
  mail: '电子邮件',
};
