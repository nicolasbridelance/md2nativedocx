/**
 * The site in Simplified Chinese: same keys as en.mjs. Word's own Chinese names where the page points to
 * them (编辑数据, 绘图画布); 图表 for a diagram, as in the VS Code extension, and "Word 图表" for a chart.
 */

import { MERMAID_CONFORMANCE as C, MERMAID_CLEAN_PERCENT as P } from '../mermaid-conformance.mjs';

/** @type {import('./en.mjs').Messages} */
export const messages = {
  lang: 'zh',
  eyebrow: '免费开源 · 公有领域',
  proofShapes: '每个方框都是 Word 形状，可以改写文字、随意移动',
  proofSmartArt: 'SmartArt 和数据可编辑的 Word 图表',
  // The drawing beside the heading: a flowchart's three boxes, and their Mermaid source.
  heroDraft: '草稿',
  heroReview: '审阅',
  heroPublish: '发布',
  // The link-preview image's description.
  ogImageAlt: 'Mermaid 代码变成 Word 页面，流程图中的方框都是可编辑的形状',
  navGithub: 'GitHub',
  privacy: '一切都在您的浏览器中完成：您的文本不会发送到任何地方。',
  languageMenu: '语言',
  editorLabel: '您的 Markdown',
  openFile: '打开 .md 文件',
  loadExample: '加载示例',
  clear: '清空',
  dropHint: '将 Markdown 文件拖放到此处',
  placeholder: '# 标题\n\n在此编写或粘贴 Markdown，可包含 ```mermaid 图表…',
  loadedFrom: (name) => `来自 ${name}`,
  charCount: (n) => `${n.toLocaleString('zh')} 个字符`,

  engineTitle: '转换引擎',
  engineWhy: '为什么要等待？',
  engineWhyText: (mb, version) =>
    `文档由标准文档转换器 Pandoc ${version} 转换，它就在您的浏览器中运行，而不是在服务器上：这样您的文本始终留在您手中。引擎是一个 ${mb} MB 的文件（实际下载约为其四分之一）。浏览器会保留它，下次打开页面几乎立即就绪。`,
  engineIdle: '尚未加载。',
  engineSaveData: '您的浏览器要求节省流量，因此没有自动下载引擎（约 17 MB）。',
  engineLoadNow: '下载引擎',
  engineDownload: (done, total) => `正在下载引擎：${done} / ${total} MB。仅此一次。`,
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
  optToc: '目录',
  optTocHint: 'Word 会在打开文档时填写目录。',
  optLang: '文档语言',
  optLangHint: (tag) => `Word 将按此语言检查拼写和语法。留空：使用浏览器的语言 ${tag}。Markdown 中的 lang: 优先。`,
  optLangInvalid: (tag) => `这不是 zh-CN 或 en-GB 这样的语言标记：将使用浏览器的语言 ${tag}。`,

  convertTo: { docx: '转换为 Word (.docx)', pptx: '转换为 PowerPoint (.pptx)', odt: '转换为 LibreOffice (.odt)' },
  formatLegend: '选择要生成的格式',
  formatNote: {
    docx: '',
    pptx: '每个图表一张幻灯片，以其上方的标题作为幻灯片标题。图表周围的文字不会保留。',
    odt: '适用于 LibreOffice Writer。流程图绘制为形状；其他类型的图表暂不绘制。',
  },
  convertQueued: '引擎就绪后将立即转换…',
  converting: '正在转换…',
  emptyInput: '还没有可转换的内容：请先编写或粘贴一些 Markdown。',
  convertShortcut: '快捷键：Ctrl+Enter（Mac 上为 ⌘+Enter）',

  howTitle: '工作原理',
  how1Title: '编写或粘贴 Markdown',
  how1Text: '标题、表格、列表、代码、公式，以及 ```mermaid 或 ```plantuml 代码块中的图表。也可以打开 .md 文件。',
  how2Title: '在浏览器中转换',
  how2Text: '标准文档转换器 Pandoc 在本页面内运行。图表绘制为原生 Word 对象，而不是图片。',
  how3Title: '在 Word 中编辑一切',
  how3Text: '单击方框即可改写文字，拖动它时箭头随之移动；可以重新设置 SmartArt 样式，用“编辑数据”修改图表中的数值。',

  faqTitle: '常见问题',
  faqNativeQ: 'Mermaid 图表能在 Word 中变成可编辑的形状，而不是图片吗？',
  faqNativeA: '可以，这正是本转换器的用途。大多数 Markdown 转 Word 的转换器，以及带 Mermaid 过滤器的 Pandoc，都会把每个图表插入为 PNG 或 SVG 图片。在这里，每个方框都是可以改写、移动或重新着色的 Word 形状，箭头是连接符，移动方框时仍保持连接。流程、循环、组织结构图和思维导图会变成 SmartArt；饼图、条形图、折线图和雷达图会变成可用“编辑数据”修改的 Word 图表。',
  faqTypesQ: '支持哪些图表类型？',
  faqTypesA: '全部 32 种 Mermaid 图表类型，其中包括流程图、时序图、类图、状态图、实体关系图、甘特图、饼图、思维导图、时间线、C4、Git 图、看板和 XY 图表。还支持 PlantUML 的时序图、类图、状态图和活动图。',
  faqOneQ: '我只有一个 Mermaid 图表，可以只转换它吗？',
  faqOneA: '可以。单独粘贴 Mermaid 代码（带不带 ```mermaid 围栏都行），或打开 .mmd 文件。您会得到一个包含该图表的 Word 文档；“复制到 Word”则会把它放到剪贴板，以便粘贴到已有的文档中。',
  faqPrivateQ: '我的文档会被发送到服务器吗？',
  faqPrivateA: '不会。页面只下载一次 Pandoc 和图表引擎，之后在您的电脑上完成转换。您的文本从不离开浏览器，您可以在浏览器的开发者工具中验证：页面不允许连接任何其他网站。',
  faqFormatsQ: '可以生成 PowerPoint 或 LibreOffice，而不是 Word 吗？',
  faqFormatsA: '可以。PowerPoint (.pptx) 为每个图表生成一张由可编辑形状组成的幻灯片。LibreOffice (.odt) 将流程图绘制为原生 LibreOffice 形状；其他类型的图表暂时还不会在其中绘制。',
  faqDocumentQ: '文档的其余部分能正确转换吗？',
  faqDocumentA: '能，由 Pandoc 转换：标题变为 Word 标题样式，还有表格、列表、脚注、代码，LaTeX 公式变为 Word 公式。VS Code 扩展和命令行还会应用您公司的 Word 模板和页面设置。',

  faqPasteQ: '如何把图表放进已有的文档？',
  faqPasteA: '转换后，单击“复制到 Word”，再用 Ctrl+V 粘贴：方框和箭头会以 Word 形状的形式出现在绘图画布中，仍可编辑。SmartArt 和图表也会以形状的形式粘贴；若要保留为 SmartArt 和图表，请打开下载的文件，从那里复制图表。',
  faqPlantUmlQ: '需要 Java 或 PlantUML 服务器吗？',
  faqPlantUmlA: '不需要。md2nativedocx 用自己的代码读取 PlantUML 文本并自行绘制图表：从不运行 PlantUML，也不发送任何内容。不会跟随 !include；页面会提示您。',
  faqPlantUmlTypesQ: '支持哪些 PlantUML 图表？',
  faqPlantUmlTypesA: '时序图、类图、状态图和活动图，绘制为可改写、可移动的 Word 形状。其他 PlantUML 图表类型暂不绘制。Mermaid 图表可以放在同一个文档中。',
  faqSlidesQ: '每张幻灯片上有什么？',
  faqSlidesA: '每张幻灯片一个图表，以其正上方的 Markdown 标题作为标题，方框和箭头都是 PowerPoint 形状。图表之间的文字不会保留：如需完整文档，请选择 Word。',
  faqOdtQ: 'LibreOffice 中会绘制哪些图表？',
  faqOdtA: '流程图，绘制为原生 LibreOffice 形状，移动方框时连接符仍保持连接。其他类型的 Mermaid 图表暂时不会在 .odt 中绘制：每个都会留下一条说明。文档的其余部分（标题、表格、列表、公式）照常转换。',
  catalogTitle: '其他转换',

  elsewhereTitle: '也可以在您常用的工具中使用',
  getItOn: '获取自',
  comingSoonTo: '即将登陆',
  featuresTitle: '功能',
  toolOthersTitle: '使用 md2nativedocx 的其他方式',
  converterTile: '在浏览器中',
  converterTileText: '就在这里转换：无需安装，不向任何地方发送内容。',
  followGithub: '在 GitHub 上关注进展',
  cliTitle: '命令行',
  cliText: 'npx @md2nativedocx/cli report.md，可使用您的 Word 模板和页面设置，并输出 .pptx 和 .odt。',
  mcpTitle: 'MCP 服务器',
  mcpText: '让 AI 助手直接从对话中交给您一份完整的 Word 文档，图表均可编辑。',

  stepsTitle: '转换',
  stepWait: '等待引擎',
  stepWaitDownload: (percent) => `等待引擎（已下载 ${percent}%）`,
  stepWaitPrepare: '等待引擎（准备中）',
  stepRead: '读取 Markdown',
  stepDiagrams: (done, total) => (total === undefined ? '绘制图表' : total === 0 ? '此文档中没有图表' : `绘制图表（${done} / ${total}）`),
  stepWrite: { docx: '写入 Word 文档', pptx: '组装幻灯片', odt: '写入 LibreOffice 文档' },
  stepFinish: { docx: '添加 SmartArt 和图表，最终检查', pptx: '最终检查', odt: '最终检查' },
  done: (seconds, diagrams) => `完成，用时 ${seconds} 秒${diagrams ? `，${diagrams} 个图表` : ''}。`,
  download: (name) => `下载 ${name}`,
  openIn: {
    docx: '在 Word 中打开：单击方框即可改写文字，拖动它时箭头随之移动。',
    pptx: '在 PowerPoint 中打开：每个方框都是可以改写、移动和重新设置样式的形状。',
    odt: '在 LibreOffice Writer 中打开：单击方框即可改写文字，拖动它时箭头随之移动。',
  },
  copyForWord: '复制到 Word',
  copyHint: '然后粘贴到已有的文档中 (Ctrl+V)。文本、表格和图表形状仍可编辑；SmartArt 和图表会以形状的形式粘贴。',
  copied: '已复制。用 Ctrl+V（Mac 上为 ⌘+V）粘贴到您的 Word 文档中。',
  copyRefused: (reason) => `浏览器不允许复制（${reason}）。请改用下载。`,
  intoExisting: '若要同时保留 SmartArt 和图表：打开下载的文件，按 Ctrl+A 再按 Ctrl+C，然后粘贴到您的文档中。',
  warningsTitle: (n) => `关于本次转换的 ${n} 条说明`,
  failed: '转换失败：',

  footerPandoc: (version) => `转换器：Pandoc ${version} (GPL-2.0-or-later)。`,
  footerNotices: '第三方代码声明',
  footerLicense: '许可证',
  footerSource: '源代码',
  footerProject: 'GitHub 上的 md2nativedocx（公有领域，CC0）',
  footerCommitments: '我们的承诺',
  commitmentsOthersTitle: '在哪里使用 md2nativedocx',
};

/** Each page's own text (site-pages.mjs, PageText). */
export const pageText = {
  'markdown-to-word': {
    title: 'Markdown 转 Word，Mermaid 图表变成可编辑的形状',
    description: '免费的 Markdown 转 Word (.docx) 转换器，将 Mermaid 和 PlantUML 图表转换为可编辑的 Word 形状、SmartArt 和图表，而不是图片。完全在浏览器中运行：不发送任何内容。',
    titleLead: 'Markdown 转 Word，',
    titleAccent: '图表一并转换',
    tagline: '粘贴含有 Mermaid 或 PlantUML 图表的 Markdown，得到一份 Word 文档，其中每个图表都由真正可编辑的形状、SmartArt 或图表组成。而不是图片。',
    catalog: 'Markdown → Word',
    catalogText: '完整文档，图表变成 Word 形状、SmartArt 和图表。',
  },
  'mermaid-to-word': {
    title: 'Mermaid 转 Word，生成可编辑的形状而不是图片',
    description: '将 Mermaid 图表转换为 Word (.docx)：原生形状加相连的箭头、SmartArt 或 Word 图表，而不是 PNG。也可以直接复制到您的文档中。免费，在浏览器中完成。',
    titleLead: 'Mermaid 转 Word，',
    titleAccent: '生成可编辑的形状',
    tagline: '粘贴一个 Mermaid 图表，得到一份 Word 文档，其中每个方框都是真正的 Word 形状，每个箭头都保持连接。也可以直接复制到您正在编写的文档中。而不是图片。',
    catalog: 'Mermaid → Word',
    catalogText: '单个图表，下载为 .docx 或复制到您的文档中。',
  },
  'plantuml-to-word': {
    title: 'PlantUML 转 Word，生成可编辑的形状',
    description: '将 PlantUML 时序图、类图、状态图和活动图转换为 Word (.docx) 中原生、可编辑的形状。无需 Java，无需 PlantUML 服务器：在浏览器中运行。',
    titleLead: 'PlantUML 转 Word，',
    titleAccent: '生成可编辑的形状',
    tagline: '粘贴 PlantUML 时序图、类图、状态图或活动图，得到一份 Word 文档，其中每个元素都是可编辑的 Word 形状。无需 Java，无需 PlantUML 服务器：一切都在浏览器中运行。',
    catalog: 'PlantUML → Word',
    catalogText: '时序图、类图、状态图和活动图变成 Word 形状。',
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
};

export const toolText = {
  'vscode-extension': {
    title: 'VS Code 扩展：Markdown 转 Word，图表为可编辑形状',
    description: '免费的 VS Code 扩展，将 Markdown 导出为 Word (.docx)、PowerPoint 和 LibreOffice，Mermaid 和 PlantUML 图表成为可编辑的形状、SmartArt 和图表。可从 VS Code Marketplace 获取，也可通过 Open VSX 用于 VSCodium、Cursor 和 Windsurf。',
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
      '在 VS Code 中从 VS Code Marketplace 安装 md2nativedocx；在 VSCodium、Cursor 或 Windsurf 中从 Open VSX 安装。',
      '打开一个 Markdown 文件，点击文件顶部的“导出到 Word”。',
      '首次导出时，如果未安装 Pandoc，扩展会下载一次其官方版本并校验其指纹。',
    ],
  },
  'word-add-in': {
    title: 'Word 加载项：将 Markdown 粘贴到 Word，图表为可编辑形状',
    description: '适用于 Microsoft Word 的 md2nativedocx 加载项，正在准备中：粘贴 Markdown 或打开 .md 文件，其中的 Mermaid 和 PlantUML 图表成为可编辑的形状、SmartArt 和图表。在 Word 内部转换，不向任何地方发送内容。',
    titleLead: 'Markdown 进入 Word，',
    titleAccent: '只需一次粘贴',
    tagline: '从任何地方复制 Markdown，例如 AI 助手的回答或 README，然后粘贴到 Word 文档中：标题、表格和列表成为 Word 样式，图表成为可编辑的形状、SmartArt 和图表。',
    catalog: 'Word 加载项',
    catalogText: '将 Markdown 直接粘贴到 Word。即将推出。',
    badge: 'Word',
    status: '准备中：该加载项尚未上架 Microsoft 加载项商店。',
    artHome: '开始',
    artPaste: '粘贴 Markdown',
    artFile: '.md 文件',
    artSettings: '设置',
    features: [
      { title: '粘贴 Markdown', text: '在“开始”选项卡中点击“粘贴 Markdown”：复制的 Markdown 会出现在光标处，已转换完毕，图表已绘制。' },
      { title: '打开或插入 .md 文件', text: '作为新的 Word 文档打开，或插入到您正在编写的文档的光标处。' },
      { title: '可编辑的图表', text: '箭头相连的形状、SmartArt，以及可“编辑数据”的 Word 图表，与本网站的转换器相同。' },
      { title: '内容不离开 Word', text: 'Pandoc 在加载项内部运行：您的文本绝不会发送到任何地方。' },
    ],
    stepsTitle: '使用方式',
    steps: [
      '通过 Word 的“加载项”按钮添加 md2nativedocx。',
      '“开始”选项卡上会出现 Markdown 组。',
      '复制 Markdown，然后点击“粘贴 Markdown”。',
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
        { title: '任何语言，任何文字', text: '本站和 VS Code 扩展支持六种语言。任何文字的标签，无论带重音、西里尔文还是中文，都会经过测量以放入其方框，中文字符按全角计算，并在桌面版 Word 中检查。' },
      ],
    },
    {
      title: '我们绝不会做的事',
      items: [
        { title: '把您的文本发送到任何地方', text: '本站在您的浏览器中完成转换，其页面不允许连接任何其他网站。VS Code 扩展、命令行和 MCP 服务器都在您自己的电脑上转换。' },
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
};
