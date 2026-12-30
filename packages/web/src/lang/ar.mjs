/**
 * The site in Arabic (Modern Standard Arabic), written right to left: the page carries dir="rtl" (i18n.mjs,
 * LANGUAGE_INFO). Same exports and keys as en.mjs. Arabic counts have six plural forms: rather than choose
 * among them, a count is given after its label ("… : 3"), as Arabic interfaces commonly do. Product names
 * (Word, Markdown, Mermaid…) stay in Latin script, as Arabic readers meet them in the software itself. The
 * examples set dir: rtl, without which Word lays Arabic paragraphs out left to right.
 */

import { MERMAID_CONFORMANCE as C, MERMAID_CLEAN_PERCENT as P } from '../mermaid-conformance.mjs';

export const messages = {
  lang: 'ar',
  eyebrow: 'مجاني ومفتوح المصدر (CC0) · يجري التحويل على حاسوبك',
  proofShapes: 'كل مربع شكل من أشكال Word يمكنك إعادة كتابته وتحريكه',
  proofSmartArt: 'رسومات SmartArt ومخططات Word ببيانات قابلة للتعديل',
  heroDraft: 'مسودة',
  heroReview: 'مراجعة',
  heroPublish: 'نشر',
  ogImageAlt: 'شيفرة Mermaid تحولت إلى صفحة Word مربعات مخططها الانسيابي أشكال قابلة للتعديل',
  navGithub: 'GitHub',
  skipToContent: 'انتقل إلى المحتوى',
  privacy: 'يبقى نصك على حاسوبك. تحقّق بنفسك: بعد تحميل الصفحة، اقطع الشبكة، وسيستمر التحويل في العمل.',
  languageMenu: 'اللغة',
  editorLabel: 'نص Markdown الخاص بك',
  openFile: 'فتح ملف ‎.md أو ‎.docx أو ‎.drawio',
  loadExample: 'تحميل مثال',
  clear: 'مسح',
  dropHint: 'أفلت هنا ملف Markdown مع صوره أو مجلده، أو ملف Word، أو ملف draw.io',
  // The pictures the Markdown names (pictures.mjs). `names` is a list of file names.
  picturesMissing: (n, names) => `صور ناقصة (${n}): ${names}. أفلتها أو أفلت مجلدها على المحرر، أو أضفها هنا. تبقى الصور في متصفحك.`,
  picturesHere: (n) => `عدد الصور المضافة: ${n}. تبقى الصور في متصفحك.`,
  picturesRefused: (names) => `لم تُضف: ${names}. يجب أن تكون الصور بصيغة PNG أو JPEG أو GIF أو WebP أو BMP، بحد أقصى 20 ميغابايت لكل صورة و100 ميغابايت للمجموع.`,
  picturesAdd: 'إضافة صور',
  placeholder: '# العنوان\n\nاكتب أو الصق نص Markdown هنا، مع مخططات ```mermaid… أو الصق محتوى منسوخًا من Word أو Excel أو PowerPoint.',
  exampleText: 'مثال: استبدله بنصك.',
  loadedFrom: (name) => `من ${name}`,
  charCount: (n) => `عدد الأحرف: ${n.toLocaleString('ar')}`,
  docxChoose: 'افتح مستند Word ‏(‎.docx) أو أفلته هنا: ستحصل على محتواه بصيغة Markdown لنسخه أو تنزيله.',
  docxChooseButton: 'اختيار مستند Word',
  docxBack: 'لديّ نص Markdown أريد تحويله',
  docxReading: (name) => `جارٍ قراءة ${name} بصيغة Markdown…`,
  docxDone: (name) => `أصبح ${name} نص Markdown في المحرر أعلاه. لم يغادر شيء متصفحك.`,
  docxSave: 'تنزيل نص Markdown ‏(‎.md)',
  docxZip: (n) => (n === 1 ? 'تنزيل نص Markdown وصورته (‎.zip)' : `تنزيل نص Markdown وصوره، عددها ${n} (‎.zip)`),
  docxTooLarge: (limit) => `يتجاوز هذا المستند ${limit} ميغابايت بعد فك ضغطه: قد تبطئ قراءته الصفحة بعض الوقت.`,
  docxOpenAnyway: 'افتحه على أي حال',
  docxTooLargeNever: (limit) => `يتجاوز هذا المستند ${limit} ميغابايت بعد فك ضغطه، وهذه الصفحة لا تقرأ مستندًا بهذا الحجم أبدًا.`,
  docxUnreadable: 'تتعذر قراءة هذا الملف كمستند Word:',
  docxFailed: 'تعذرت قراءة مستند Word:',
  // A draw.io file opened or dropped (ADR 0017): it becomes a Word or LibreOffice document, the editor is not touched.
  drawioReady: (name) => `${name} ملف draw.io: تتحول كل صفحة إلى أشكال قابلة للتحرير مع أسهمها المتصلة. ويبقى النص في المحرر كما هو.`,
  drawioFailed: 'تعذر تحويل ملف draw.io:',
  // The draw.io → Word page: a file to choose, in place of the editor.
  drawioChoose: 'اختر ملف ‎.drawio أو أفلته هنا: تتحول كل صفحة منه إلى أشكال قابلة للتعديل في Word أو LibreOffice.',
  drawioChooseButton: 'اختيار ملف draw.io',
  drawioTry: 'التجربة بمثال',
  drawioChosen: (name) => `${name} جاهز: تتحول كل صفحة إلى أشكال قابلة للتعديل مع أسهمها المتصلة.`,
  drawioOnly: (name) => `${name} ليس ملف draw.io. احفظ مخططك في draw.io بصيغة ‎.drawio ثم اختر ذلك الملف.`,
  pasteReading: 'لُصق المحتوى نصًا عاديًا. تنسيقه في الطريق، بصيغة Markdown…',
  pasteDone: 'أصبح المحتوى الملصوق نص Markdown. التراجع (Ctrl+Z) يعيد النص العادي.',
  pasteChanged: 'يبقى المحتوى الملصوق نصًا عاديًا: عُدّل قبل انتهاء التحويل. الصقه مجددًا للحصول على Markdown.',
  pasteFailed: 'يبقى المحتوى الملصوق نصًا عاديًا:',
  pastePicture: 'لا تحتوي الحافظة إلا على صورة. في PowerPoint أو Excel، حدد النص أو الخلايا نفسها ثم انسخ.',
  pasteOpenFile: 'لا يضع Word في الحافظة إلا صورة لهذه العناصر. للحصول على الصور ورسومات SmartArt والمخططات، افتح ملف ‎.docx هنا.',
  viewLabel: 'العرض',
  viewMarkdown: 'Markdown',
  viewSplit: 'جنبًا إلى جنب',
  viewPreview: 'معاينة Word',
  previewTitle: 'معاينة مستند Word',
  previewWaiting: 'تظهر المعاينة بمجرد أن يصبح المحرك جاهزًا.',
  previewEngineDownload: (percent) => `المحرك في الطريق: ${percent}٪`,
  previewEngineCache: (percent) => `تحميل المحرك من متصفحك: ${percent}٪`,
  previewSpeed: (speed) => `سرعة اتصالك: ${speed} ميغابايت/ث`,
  previewTimeLeft: (left) => `يتبقى نحو ${left}`,
  previewEmpty: 'اكتب نص Markdown: يظهر مستند Word هنا أثناء الكتابة.',
  previewFailed: (message) => `لا معاينة: ${message}`,
  previewNote: 'معاينة للمحتوى: Word هو من يرتب الصفحات، ويعيد رسم بعض رسومات SmartArt بنفسه (الدورات، الخطوط الزمنية).',

  engineTitle: 'محرك التحويل',
  engineWhy: 'لماذا الانتظار؟',
  engineWhyText: (mb, version) =>
    `يحوّل المستندَ Pandoc ${version}، محوّل المستندات المعياري، ويعمل هنا في متصفحك لا على خادم: هكذا يبقى نصك معك. محركه ملف حجمه ${mb} ميغابايت (يُنزَّل نحو ربعه). يحتفظ به متصفحك، فتكون الصفحة جاهزة في المرة القادمة فورًا تقريبًا.`,
  engineIdle: 'لم يُحمَّل بعد.',
  engineSaveData: 'يطلب متصفحك توفير البيانات، لذا لم يُنزَّل المحرك (نحو 17 ميغابايت) تلقائيًا.',
  engineLoadNow: 'تنزيل المحرك',
  engineDownload: (percent, wire) =>
    `تنزيل المحرك: ${percent}٪${wire ? ` (${wire.done} من ${wire.total} ميغابايت)` : ''}. هذه المرة فقط.`,
  engineCache: 'تحميل المحرك من مساحة تخزين متصفحك…',
  engineVerify: 'التحقق من أن ملف المحرك هو الملف المنشور…',
  engineCompile: 'تجهيز المحرك (بضع ثوانٍ، مرة في كل زيارة)…',
  engineReady: (seconds) => `جاهز (${seconds} ث). يستغرق التحويل الآن بضع ثوانٍ على الأكثر.`,
  engineUnsupported: 'هذا المتصفح أقدم من أن يشغّل المحوّل. استخدم إصدارًا حديثًا من Chrome أو Edge أو Firefox أو Safari.',
  engineNetwork: 'تعذر تنزيل المحرك. تحقق من اتصالك، ثم أعد المحاولة.',
  engineIntegrity: 'لم يطابق ملف المحرك بصمته المنشورة، فلم يُشغَّل. أعد المحاولة؛ وإن تكرر ذلك، يُرجى الإبلاغ عنه.',
  engineInternal: 'تعذر بدء تشغيل المحرك.',
  retry: 'إعادة المحاولة',

  optionsTitle: 'الخيارات',
  optSmartArt: 'SmartArt',
  optSmartArtHint: 'تصبح العمليات والدورات والأشجار والخرائط الذهنية والخطوط الزمنية رسومات SmartArt يمكنك تغيير مظهرها في Word.',
  optCharts: 'مخططات Word',
  optChartsHint: 'تصبح المخططات الدائرية والشريطية والخطية والرادارية مخططات Word ببيانات قابلة للتعديل.',
  optSource: 'نص المخطط محفوظ في الملف',
  optSourceHint: 'ينتقل نص Mermaid أو PlantUML لكل مخطط داخل ملف ‎.docx دون أن يظهر، فتقرؤه وظيفة Word الإضافية والعودة إلى Markdown كما كُتب. وقد يقول أكثر من الرسم (تعليق %%).',
  optToc: 'جدول المحتويات',
  optTocHint: 'يملؤه Word عند فتح المستند.',
  optLang: 'لغة المستند',
  optLangHint: (tag) => `يدقق Word فيها الإملاء والنحو. إن تُرك فارغًا: لغة متصفحك، ${tag}. ويغلب ما يحدده lang: في نص Markdown.`,
  optLangInvalid: (tag) => `ليس وسم لغة مثل ar-SA أو fr-FR: تُستخدم لغة متصفحك، ${tag}.`,

  downloadAs: { docx: 'تنزيل بصيغة Word (‎.docx)', pptx: 'تنزيل بصيغة PowerPoint (‎.pptx)', odt: 'تنزيل بصيغة LibreOffice (‎.odt)', drawio: 'تنزيل بصيغة draw.io (‎.drawio)', pdf: 'حفظ بصيغة PDF' },
  downloadAgain: 'التنزيل مجددًا',
  formatLegend: 'اختر ما تريد إنشاءه',
  formatSuggested: 'يُقترح PowerPoint لأن هذا النص لا يحتوي إلا على مخططات. اختر Word للحصول على مستند.',
  formatNote: {
    docx: '',
    pptx: 'المستند كله: يبدأ كل عنوان ## شريحة، ويتابع النص الطويل في الشريحة التالية، وتصبح المخططات أشكالًا. والنص الذي لا يحتوي إلا على مخططات يعطي شريحة لكل مخطط.',
    odt: 'لبرنامج LibreOffice Writer. تُرسم المخططات الانسيابية أشكالًا؛ أما أنواع المخططات الأخرى فلا تُرسم بعد.',
    drawio: 'صفحة draw.io لكل مخطط، اسمها العنوان الذي يسبقه. تُرسم المخططات الانسيابية ومخططات الأصناف والحالات والكيانات (ER) والتسلسل؛ أما الأنواع الأخرى فتحل محلها ملاحظة. يُترك النص المحيط بالمخططات.',
    pdf: 'المستند كما تعرضه المعاينة، عبر نافذة الطباعة في المتصفح: اختر «حفظ بصيغة PDF». تبقى المخططات واضحة بأي حجم.',
  },
  preparingQueued: 'سيُجهَّز المستند بمجرد أن يصبح المحرك جاهزًا…',
  preparing: 'تجهيز المستند…',
  emptyInput: 'لا شيء لتنزيله بعد: اكتب أو الصق نص Markdown أولًا.',
  downloadShortcut: 'اختصار: Ctrl+Enter (‎⌘+Enter على Mac)',

  videoTitle: 'شاهده في Word',
  videoText: 'في 18 ثانية، بلا صوت: يُفتح مخطط Mermaid في Word على هيئة أشكال. يُحدَّد مربع ويُغيَّر نصه ثم يُنقَل، فيتبعه سهماه. ينفّذ الحركات نص برمجي في برنامج Word الحقيقي. الفيديو بالإنجليزية.',
  howTitle: 'كيف يعمل',
  how1Title: 'اكتب أو الصق نص Markdown',
  how1Text: 'عناوين وجداول وقوائم وشيفرة ورياضيات، ومخططات في كتل ```mermaid أو ```plantuml. أو افتح ملفًا: Markdown (‎.md، أو ‎.qmd من Quarto، أو ‎.Rmd من R Markdown)، أو مخططًا واحدًا من Mermaid (‎.mmd) أو PlantUML (‎.puml).',
  how2Title: 'يُحوَّل في متصفحك',
  how2Text: 'يعمل Pandoc، محوّل المستندات المعياري، داخل هذه الصفحة. وتُرسم المخططات عناصر Word أصلية، لا صورًا.',
  how3Title: 'عدّل كل شيء في Word',
  how3Text: 'انقر مربعًا لإعادة كتابته، واسحبه فتتبعه أسهمه، وغيّر مظهر SmartArt، وعدّل أرقام مخطط عبر «تحرير البيانات».',

  faqTitle: 'أسئلة',
  faqNativeQ: 'هل يمكن أن تصبح مخططات Mermaid أشكالًا قابلة للتعديل في Word بدلًا من صور؟',
  faqNativeA: 'نعم، ولهذا وُجد هذا المحوّل. معظم محولات Markdown إلى Word، وPandoc مع مرشح Mermaid، تدرج كل مخطط صورة PNG أو SVG. هنا كل مربع شكل من أشكال Word يمكنك إعادة كتابته أو تحريكه أو تغيير لونه، وأسهمه موصلات تبقى مثبتة عند تحريك المربع. تصبح العمليات والدورات والهياكل التنظيمية والخرائط الذهنية رسومات SmartArt؛ وتصبح المخططات الدائرية والشريطية والخطية والرادارية مخططات Word مع «تحرير البيانات».',
  faqEditQ: 'كيف أحصل على مخطط Mermaid قابل للتعديل في Word؟',
  faqEditA: 'الصق شيفرة Mermaid أعلاه ثم نزّل ملف ‎.docx، أو اضغط «نسخ إلى Word» والصق المخطط في مستندك. كل مربع في المخطط الانسيابي شكل من أشكال Word: انقر عليه لتغيير نصه، أو حرّكه، أو غيّر لونه، وتبقى أسهمه مثبتة. تصبح العمليات والدورات والهياكل التنظيمية والخرائط الذهنية رسومات SmartArt؛ وتصبح المخططات الدائرية والشريطية والخطية والرادارية مخططات Word مع «تحرير البيانات». لا تثبيت ولا حساب.',
  faqWaysQ: 'صورة أم أداة رسم أم أشكال Word: ماذا أختار؟',
  faqWaysA: 'تناسب الصورة (PNG أو SVG) مخططًا لن يغيّره أحد: فلتصحيح كلمة، عليك عادةً الرجوع إلى الشيفرة والتصدير من جديد. وإعادة رسمه في أداة رسم تمنحك تحكمًا كاملًا في التخطيط، مع أداة وملف إضافيين عليك صيانتهما. أما أشكال Word فتناسب مستندًا سيراجعه آخرون أو يكملونه: إذ يعدّلون المخطط في Word نفسه. ويحتفظ ملف ‎.docx المنزَّل أيضًا بمصدر Mermaid، للعودة إلى Markdown.',
  faqTypesQ: 'ما أنواع المخططات المدعومة؟',
  faqTypesA: 'أنواع مخططات Mermaid الاثنان والثلاثون كلها، ومنها المخطط الانسيابي، والتسلسل، والفئات، والحالات، والكيانات والعلاقات، وGantt، والدائري، والخريطة الذهنية، والخط الزمني، وC4، ورسم Git، وKanban، ومخطط XY. وكذلك مخططات PlantUML: التسلسل، والخريطة الذهنية، وWBS، وGantt، وEBNF، وJSON، والفئات، والكائنات، والكيانات والعلاقات، والحالات، والأنشطة، وحالات الاستخدام، والمكونات، والنشر.',
  faqOneQ: 'لدي مخطط Mermaid واحد فقط. هل يمكنني تحويله وحده؟',
  faqOneA: 'نعم. الصق شيفرة Mermaid وحدها، مع سياج ```mermaid أو بدونه، أو افتح ملف ‎.mmd (أو ‎.puml لـ PlantUML). تحصل على مستند Word يحوي ذلك المخطط؛ أما «نسخ إلى Word» فيضعه في الحافظة بدلًا من ذلك، للصقه في مستند لديك.',
  faqPrivateQ: 'هل يُرسَل مستندي إلى خادم؟',
  faqPrivateA: 'لا. تنزّل الصفحة Pandoc ومحرك المخططات مرة واحدة، ثم تحوّل على حاسوبك. لا يغادر نصك المتصفح، ويمكنك التحقق من ذلك في أدوات المطور: الصفحة غير مسموح لها بالاتصال بأي موقع آخر.',
  faqOpenQ: 'هل هو مفتوح المصدر، وهل يمكنني استخدامه في العمل؟',
  faqOpenA: 'نعم للسؤالين. الشيفرة كلها على GitHub وفي الملك العام (CC0): استخدمها وعدّلها وشاركها، ولأغراض تجارية أيضًا، دون استئذان أو دفع. لا حساب، ولا علامة مائية على صفحاتك، ولا عدّاد زيارات. يحمل الملف توقيع المشروع، وهو نفسه للجميع ولا يقول شيئًا عنك. يجري التحويل على حاسوبك، في هذا الموقع كما في إضافة VS Code وسطر الأوامر.',
  faqFormatsQ: 'هل يمكنني الحصول على PowerPoint أو LibreOffice بدلًا من Word؟',
  faqFormatsA: 'نعم. يحوّل PowerPoint (‎.pptx) المستند كله إلى شرائح، شريحة لكل عنوان ##، ومخططاته أشكال قابلة للتعديل. ويرسم LibreOffice (‎.odt) المخططات الانسيابية أشكالًا أصلية في LibreOffice؛ أما أنواع المخططات الأخرى فلا تُرسم فيه بعد. ويعطي draw.io (‎.drawio) صفحة لكل مخطط، بأشكال draw.io نفسها.',
  faqDocumentQ: 'هل يُحوَّل باقي المستند كما ينبغي؟',
  faqDocumentA: 'نعم، يحوّله Pandoc: العناوين بأنماط عناوين Word، والجداول، والقوائم، والحواشي، والشيفرة، ورياضيات LaTeX معادلاتٍ في Word. وتطبّق إضافة VS Code وسطر الأوامر كذلك قالب Word الخاص بشركتك وإعداد صفحاته. ولمستند عربي، اكتب dir: rtl في رأس نص Markdown ليقرأه Word من اليمين إلى اليسار.',

  faqPasteQ: 'كيف أضع المخطط في مستند لدي؟',
  faqPasteA: 'اضغط «نسخ إلى Word» والصق بـ Ctrl+V: تصل المربعات والأسهم أشكالًا من Word في لوحة رسم، وتبقى قابلة للتعديل. وتصل رسومات SmartArt والمخططات أشكالًا أيضًا؛ ولإبقائها SmartArt ومخططات، افتح الملف المنزَّل وانسخ المخطط منه.',
  faqPlantUmlQ: 'هل أحتاج إلى Java أو إلى خادم PlantUML؟',
  faqPlantUmlA: 'لا. يقرأ md2nativedocx نص PlantUML بشيفرته الخاصة ويرسم المخطط بنفسه: لا يُشغَّل PlantUML أبدًا ولا يُرسَل شيء إلى أي مكان. ولا يُتبَع ‎!include؛ وتخبرك الصفحة بذلك.',
  faqPlantUmlTypesQ: 'ما مخططات PlantUML المدعومة؟',
  faqPlantUmlTypesA: 'التسلسل، والخريطة الذهنية، وWBS، وGantt، وEBNF، وJSON، والفئات، والكائنات، والكيانات والعلاقات، والحالات، والأنشطة، وحالات الاستخدام، والمكونات، والنشر، مرسومة أشكالًا من Word يمكنك إعادة كتابتها وتحريكها. أما أنواع مخططات PlantUML الأخرى فلا تُرسم بعد. ويمكن أن تجاورها مخططات Mermaid في المستند نفسه.',
  faqSlidesQ: 'ماذا يوجد في كل شريحة؟',
  faqSlidesA: 'الجزء من مستندك الواقع تحت عنوان ## واحد: نصه وقوائمه وجداوله، مع مخططاته أشكالًا في PowerPoint. وما لا تتسع له الشريحة يتابع في التالية دون أن يُقطع. والنص الذي لا يحتوي إلا على مخططات يعطي مخططًا واحدًا في كل شريحة، عنوانها العنوان الذي يسبقه مباشرة.',
  faqOdtQ: 'ما المخططات التي تُرسم في LibreOffice؟',
  faqOdtA: 'المخططات الانسيابية، أشكالًا أصلية في LibreOffice تبقى موصلاتها مثبتة عند تحريك مربع. أما أنواع مخططات Mermaid الأخرى فلا تُرسم في ‎.odt بعد: يبقى كل منها ملاحظة. ويُحوَّل باقي المستند (العناوين والجداول والقوائم والرياضيات) كالمعتاد.',
  faqPdfQ: 'كيف أحصل على PDF، وهل المخططات واضحة؟',
  faqPdfA: 'انقر «حفظ بصيغة PDF»: تفتح نافذة الطباعة في متصفحك على المستند وحده، فتختار «حفظ بصيغة PDF» وجهةً. يبقى النص قابلًا للتحديد وتُرسم المخططات برسوم متجهة، فتبقى واضحة عند أي تكبير. لا يُرفع شيء: متصفحك أنت هو من ينشئ ملف PDF.',
  faqDrawioQ: 'هل يمكن أن يصبح مخطط draw.io أشكالًا قابلة للتعديل في Word بدلًا من صورة؟',
  faqDrawioA: 'نعم، هذا ما تفعله هذه الصفحة. فالمخطط المصدَّر صورةً لا يمكن تصحيحه في Word بعد ذلك. أما هنا فيصبح كل مربع شكلًا من أشكال Word يمكنك إعادة كتابته أو تحريكه أو تغيير لونه، وتكون أسهمه موصلات تبقى مثبتة عند تحريك المربع. ولا حاجة إلى draw.io لتحويل الملف ولا لتعديل النتيجة.',
  faqDrawioKeptQ: 'ما الذي يُحتفظ به من ملف draw.io؟',
  faqDrawioKeptA: 'الأشكال ومواضعها وألوانها وخطوطها ودورانها، والمسارات والجداول، والموصلات بانعطافاتها ورؤوس أسهمها، والنص بخطه العريض والمائل والمسطر ولونه. ولا يُنقل حجم الخط ولا نوعه. وتصبح الأيقونات المتخصصة (مزودو السحابة وBPMN والبوابات المنطقية) أشكالًا بسيطة بنصوصها، وتُترك الصور والروابط. وتسرد الصفحة ما غيّرته بعد كل تحويل.',
  faqDrawioPagesQ: 'في ملفي عدة صفحات، فماذا يحدث لها؟',
  faqDrawioPagesA: 'توضع كلها في المستند نفسه، الواحدة تلو الأخرى، وكل منها تحت عنوان يحمل اسمها. وتُصغَّر الصفحة الأعرض من الورقة لتتسع لها، وتنبهك ملاحظة إذا صار نصها أصغر من أن يُقرأ.',
  faqDrawioIntoQ: 'كيف أضع المخطط في مستند لديّ بالفعل؟',
  faqDrawioIntoA: 'نزّل ملف Word وافتحه، وانقر حافة الرسم لتحديده، وانسخه ثم الصقه في مستندك. ويبقى مكوّنًا من أشكال قابلة للتعديل.',
  catalogTitle: 'تحويلات أخرى',

  elsewhereTitle: 'وأيضًا حيث تعمل أصلًا',
  getItOn: 'احصل عليه من',
  comingSoonTo: 'قريبًا في',
  featuresTitle: 'ما الذي يفعله',
  toolOthersTitle: 'طرق أخرى لاستخدام md2nativedocx',
  converterTile: 'في متصفحك',
  converterTileText: 'حوّل هنا مباشرة، دون تثبيت شيء، ودون إرسال شيء إلى أي مكان.',
  followGithub: 'تابعه على GitHub',

  stepsTitle: 'التحويل',
  stepWait: 'انتظار المحرك',
  stepWaitDownload: (percent) => `انتظار المحرك (نُزِّل ${percent} %)`,
  stepWaitPrepare: 'انتظار المحرك (قيد التجهيز)',
  stepRead: 'قراءة نص Markdown',
  stepDiagrams: (done, total) => (total === undefined ? 'رسم المخططات' : total === 0 ? 'لا مخطط في هذا المستند' : `رسم المخططات (${done} من ${total})`),
  stepWrite: { docx: 'كتابة مستند Word', pptx: 'تجميع الشرائح', odt: 'كتابة مستند LibreOffice', drawio: 'رسم صفحات draw.io' },
  stepFinish: { docx: 'إضافة SmartArt والمخططات، والفحوص الأخيرة', pptx: 'الفحوص الأخيرة', odt: 'الفحوص الأخيرة', drawio: 'الفحوص الأخيرة' },
  done: (seconds, diagrams) => `تم في ${seconds} ث${diagrams ? `، عدد المخططات: ${diagrams}` : ''}.`,
  downloaded: (name) => `نُزِّل: ${name}`,
  untitled: 'مستند',
  openIn: {
    docx: 'افتحه في Word: انقر مربعًا لإعادة كتابته، واسحبه فتتبعه أسهمه.',
    pptx: 'افتحه في PowerPoint: كل مربع شكل يمكنك إعادة كتابته وتحريكه وتغيير مظهره.',
    odt: 'افتحه في LibreOffice Writer: انقر مربعًا لإعادة كتابته، واسحبه فتتبعه أسهمه.',
    drawio: 'افتحه في draw.io (التطبيق أو app.diagrams.net): حرّك شكلًا فتتبعه أسهمه.',
  },
  copyForWord: 'نسخ إلى Word',
  printDocument: 'طباعة',
  printFailed: 'تعذّر رسم المعاينة، فلا شيء للطباعة بعد. أعد المحاولة عندما يصبح المحرك جاهزًا.',
  copyHint: 'ثم الصقه في مستند لديك (Ctrl+V). يبقى النص والجداول وأشكال المخططات قابلة للتعديل؛ وتصل رسومات SmartArt والمخططات أشكالًا.',
  copied: 'نُسخ. الصقه في مستند Word بـ Ctrl+V (‎⌘+V على Mac).',
  copyRefused: (reason) => `لم يسمح المتصفح بالنسخ (${reason}). استخدم التنزيل بدلًا من ذلك.`,
  copyFreeFormLinks: 'تُلصق الروابط ذات الانحناءات المتعددة خطوطًا حرة، فلا تتبع مربعاتها. أما في المستند الذي تنزّله فتتبعها.',
  intoExisting: 'لإبقاء SmartArt والمخططات أيضًا: نزّل المستند وافتحه، واضغط Ctrl+A ثم Ctrl+C، والصق في مستندك.',
  warningsTitle: (n) => `ملاحظات حول هذا التحويل: ${n}`,
  failed: 'فشل التحويل:',
  feedbackQuestion: 'هل النتيجة صحيحة؟',
  feedbackGood: '👍 نعم',
  feedbackBad: '👎 لا',
  feedbackProblem: 'الإبلاغ عن مشكلة',
  feedbackHint: 'يفتح كل منها بلاغًا على GitHub تقرؤه وتعدله وترسله بنفسك (يلزم حساب على GitHub). يذكر أنواع المخططات والملاحظات أعلاه والإصدارات؛ ولا يتضمن مستندك.',
  feedbackComment: 'ما الذي توقعته، وما الذي حصلت عليه؟ أفضل ما يساعد مثال Markdown صغير يُظهر المشكلة، إن أمكنك مشاركته.',
  feedbackNotesCaution: 'قد تقتبس الملاحظات أدناه من مستندك (تسمية، مسار صورة): احذف كل ما لا تريده علنيًا قبل الإرسال.',

  footerPandoc: (version) => `المحوّل: Pandoc ${version} (GPL-2.0-or-later).`,
  footerNotices: 'إشعارات الجهات الخارجية',
  footerLicense: 'الترخيص',
  footerSource: 'الشيفرة المصدرية',
  footerProject: 'md2nativedocx على GitHub (ملك عام، CC0)',
  footerCommitments: 'التزاماتنا',
  footerEnterprise: 'للمؤسسات',
  commitmentsOthersTitle: 'أين تستخدم md2nativedocx',
  footerPrivacy: 'الخصوصية',
  footerTerms: 'شروط الاستخدام',
  footerSupport: 'الدعم',
  footerLegal: 'إشعار قانوني',
  // {studio} is the link to the studio's site.
  footerMadeBy: 'من إعداد {studio}، استوديو مستقل في فرساي بفرنسا',
  updatedOn: (date) => `آخر تحديث: ${date}`,
};

/** Each page's own text (site-pages.mjs, PageText). */
export const pageText = {
  'markdown-to-word': {
    title: 'من Markdown إلى Word، مفتوح المصدر، بمخططات Mermaid قابلة للتعديل',
    description: 'محوّل مجاني ومفتوح المصدر من Markdown إلى Word (.docx): مخططات Mermaid وPlantUML أشكال قابلة للتعديل لا صور. يعمل في متصفحك دون إرسال أي شيء.',
    titleLead: 'المستند نفسه،',
    titleAccent: 'في Markdown وفي Word',
    tagline: 'اكتب بـMarkdown، وشارك في Word، ثم عُد إلى Markdown. تبقى الجداول والمعادلات والمراجعات ومخططات Mermaid أو PlantUML قابلة للتعديل، في الاتجاهين.',
    catalog: 'Markdown → Word',
    catalogText: 'مستند كامل، ومخططاته أشكال Word ورسومات SmartArt ومخططات.',
  },
  'mermaid-to-word': {
    title: 'من Mermaid إلى Word، مفتوح المصدر، بأشكال أصلية قابلة للتعديل',
    description: 'محوّل مجاني ومفتوح المصدر من Mermaid إلى Word: أشكال أو SmartArt أو رسوم بيانية قابلة للتعديل، لا صور. ملف .docx أو نسخ مباشر، في متصفحك.',
    titleLead: 'من Mermaid إلى Word،',
    titleAccent: 'أشكالًا يمكنك تعديلها',
    tagline: 'الصق شيفرة Mermaid واحصل على مخطط قابل للتعديل في Word، لا على صورة. في Word لسطح المكتب، أعد تسمية خطوة واسحبها جانبًا. وشاهد الأسهم تتبعها.',
    catalog: 'Mermaid → Word',
    catalogText: 'مخطط واحد، منزَّل بصيغة ‎.docx أو منسوخ إلى مستندك.',
  },
  'plantuml-to-word': {
    title: 'من PlantUML إلى Word، أشكالًا قابلة للتعديل',
    description: 'محوّل مجاني من PlantUML إلى Word: مخططات التسلسل والأصناف والنشاط والحالات وغيرها أشكالًا قابلة للتعديل. دون Java ودون خادم، في متصفحك.',
    titleLead: 'من PlantUML إلى Word،',
    titleAccent: 'أشكالًا يمكنك تعديلها',
    tagline: 'الصق مخططات PlantUML للتسلسل أو الخريطة الذهنية أو WBS أو Gantt أو EBNF أو JSON أو الفئات أو الكائنات أو الكيانات والعلاقات أو الحالات أو الأنشطة أو حالات الاستخدام أو المكونات أو النشر، أو افتح ملف ‎.puml، واحصل على مستند Word كل عنصر فيه شكل قابل للتعديل. دون Java ودون خادم PlantUML: كل شيء يعمل في متصفحك.',
    catalog: 'PlantUML → Word',
    catalogText: 'مخططات التسلسل والفئات والحالات والأنشطة وحالات الاستخدام والمكونات والنشر أشكالًا من Word.',
  },
  'drawio-to-word': {
    title: 'من draw.io إلى Word، أشكالًا قابلة للتعديل',
    description: 'محوّل مجاني من draw.io (diagrams.net) إلى Word: كل صفحة من ملف .drawio تصبح أشكالًا قابلة للتعديل بأسهم متصلة. يعمل في متصفحك.',
    titleLead: 'من draw.io إلى Word،',
    titleAccent: 'أشكالًا يمكنك تعديلها',
    tagline: 'افتح ملف ‎.drawio ونزّل مستند Word. وفي Word، أعد كتابة مربع واسحبه فتتبعه أسهمه. لا صور، ولا حاجة إلى draw.io.',
    catalog: 'draw.io → Word',
    catalogText: 'كل صفحة من ملف ‎.drawio أشكالًا من Word أو LibreOffice.',
    proofSmartArt: 'تبقى الألوان والانعطافات ورؤوس الأسهم، وكل الصفحات في مستند واحد',
    privacy: 'يبقى ملفك على حاسوبك. تحقّق بنفسك: عندما يصبح المحرك جاهزًا، اقطع الشبكة، وسيستمر التحويل في العمل.',
    how1Title: 'اختر ملف ‎.drawio من حاسوبك',
    how1Text: 'أفلته على هذه الصفحة أو اختره من حاسوبك. ليس لديك ملف الآن؟ جرّب المثال.',
    how2Text: 'تقرأ الصفحة ملف draw.io بنفسها وترسم كل شكل شكلًا أصليًا من أشكال Word، لا صورة. ثم يكتب Pandoc، محوّل المستندات المعياري، المستند.',
    how3Text: 'انقر مربعًا لإعادة كتابته، واسحبه فتتبعه أسهمه، وغيّر لونه كأي شكل آخر في Word.',
  },
  'mermaid-to-powerpoint': {
    title: 'من Mermaid إلى PowerPoint، شريحة قابلة للتعديل لكل مخطط',
    description: 'حوّل مخططات Mermaid إلى عرض PowerPoint (.pptx): شريحة لكل مخطط، وكل شيء قابل للتعديل. مجاني، في متصفحك، دون إرسال أي شيء.',
    titleLead: 'من Mermaid إلى PowerPoint،',
    titleAccent: 'شريحة لكل مخطط',
    tagline: 'الصق مخططات Mermaid، واحصل على عرض PowerPoint فيه شريحة لكل مخطط، عنوانها العنوان الذي يسبقه. كل مربع شكل يمكنك إعادة كتابته وتحريكه وتغيير مظهره.',
    catalog: 'Mermaid → PowerPoint',
    catalogText: 'شريحة قابلة للتعديل لكل مخطط.',
    how1Title: 'اكتب أو الصق المخططات',
    how1Text: 'مخططات Mermaid في كتل ```mermaid، كل منها تحت عنوان يصبح عنوان شريحته. أو افتح ملفًا بصيغة ‎.md أو ‎.mmd لديك.',
    proofShapes: 'كل مربع شكل من أشكال PowerPoint يمكنك إعادة كتابته وتحريكه',
    proofSmartArt: 'شريحة لكل مخطط، عنوانها العنوان الذي يسبقه',
    how2Text: 'يعمل Pandoc، محوّل المستندات المعياري، داخل هذه الصفحة. وتُرسم المخططات أشكالًا أصلية في PowerPoint، لا صورًا.',
    how3Title: 'عدّل كل شيء في PowerPoint',
    how3Text: 'انقر مربعًا لإعادة كتابته أو تحريكه أو تغيير مظهره كأي شكل آخر في PowerPoint.',
  },
  'markdown-to-libreoffice': {
    title: 'من Markdown إلى LibreOffice (‎.odt)، مخططات انسيابية أصلية',
    description: 'حوّل Markdown إلى نص OpenDocument (‎.odt) لبرنامج LibreOffice Writer، مع رسم مخططات Mermaid الانسيابية أشكالًا وموصلات أصلية في LibreOffice. مجاني، في متصفحك.',
    titleLead: 'من Markdown إلى LibreOffice،',
    titleAccent: 'مع المخططات الانسيابية',
    tagline: 'الصق نص Markdown، واحصل على نص OpenDocument (‎.odt) لبرنامج LibreOffice Writer، تكون فيه مخططات Mermaid الانسيابية أشكالًا أصلية في LibreOffice بموصلات مثبتة.',
    catalog: 'Markdown → LibreOffice',
    catalogText: 'ملف ‎.odt لبرنامج Writer، والمخططات الانسيابية أشكال LibreOffice.',
    proofShapes: 'كل مربع في المخطط الانسيابي شكل من أشكال LibreOffice يمكنك إعادة كتابته وتحريكه',
    proofSmartArt: 'العناوين والجداول والقوائم والرياضيات كأي مستند Writer عادي',
    how2Text: 'يعمل Pandoc، محوّل المستندات المعياري، داخل هذه الصفحة. وتُرسم المخططات الانسيابية أشكالًا أصلية في LibreOffice، لا صورًا.',
    how3Title: 'عدّل كل شيء في LibreOffice',
    how3Text: 'انقر مربعًا لإعادة كتابته، واسحبه فتتبعه موصلاته؛ والباقي نص Writer عادي.',
  },
  'markdown-to-pdf': {
    title: 'من Markdown إلى PDF، مخططات برسوم متجهة واضحة',
    description: 'حوّل Markdown إلى PDF مع مخططات Mermaid وPlantUML مرسومة برسوم متجهة واضحة ونص قابل للتحديد. مجانًا، في متصفحك، ولا يُرسَل شيء.',
    titleLead: 'من Markdown إلى PDF،',
    titleAccent: 'والمخططات معه',
    tagline: 'الصق Markdown واحصل على PDF عبر نافذة الطباعة في متصفحك: عناوين وجداول وقوائم ومعادلات، ومخططات Mermaid وPlantUML مرسومة برسوم متجهة يمكن تكبيرها بلا فقدان للجودة.',
    catalog: 'Markdown ← PDF',
    catalogText: 'ملف PDF بمخططات واضحة ونص قابل للتحديد.',
    proofShapes: 'تبقى المخططات واضحة عند أي تكبير، لا صورًا ضبابية',
    proofSmartArt: 'نص قابل للتحديد وعناوين وجداول وقوائم ومعادلات',
    how2Text: 'يعمل Pandoc، المحوّل القياسي للمستندات، داخل هذه الصفحة ويرسم المستند الذي تراه في المعاينة.',
    how3Title: 'احفظه بصيغة PDF',
    how3Text: 'انقر «حفظ بصيغة PDF» ثم اختر «حفظ بصيغة PDF» وجهةً في نافذة الطباعة بمتصفحك. وهناك تضبط حجم الصفحة والهوامش.',
  },
};

/** Each tool page’s own text (tools.mjs, ToolText). */
export const toolText = {
  'vscode-extension': {
    title: 'إضافة VS Code: من Markdown إلى Word، بمخططات قابلة للتعديل',
    description: 'إضافة مجانية لـ VS Code: صدّر Markdown إلى Word أو PDF أو PowerPoint أو LibreOffice، بمخططات قابلة للتعديل في Word. متوفرة أيضًا على Open VSX.',
    titleLead: 'صدّر إلى Word',
    titleAccent: 'دون مغادرة VS Code',
    tagline: 'نقرة واحدة تحوّل نص Markdown الذي تحرره إلى مستند Word كامل، مخططاته أشكال ورسومات SmartArt ومخططات يستطيع قراؤك تعديلها. لـ VS Code، وعبر Open VSX لـ VSCodium وCursor وWindsurf.',
    catalog: 'إضافة VS Code',
    catalogText: 'صدّر نص Markdown الذي تحرره بنقرة واحدة. ومتاحة أيضًا على Open VSX.',
    imageAlt: 'ملف Markdown في VS Code فيه ثلاثة مخططات؛ فوق كل منها سطر يقول ما سيصبحه في Word: SmartArt، أو أشكال Word، أو مخطط Word',
    features: [
      { title: 'نقرة واحدة، من حيث أنت', text: '«Export to Word» أعلى كل ملف Markdown، وفي شريط الحالة، وفي قائمة النقر بزر الفأرة الأيمن في قائمة الملفات، لعدة ملفات معًا.' },
      { title: 'اعرف ما سيصبحه كل مخطط', text: 'فوق كل مخطط سطر يقول هل سيكون SmartArt أم مخطط Word أم أشكال Word، ولماذا. مرّر المؤشر فوقه للتفاصيل.' },
      { title: 'مظهر شركتك', text: 'قالب Word الخاص بك، وحجم الصفحة، والهوامش، والخطوط، وأرقام الصفحات، وجدول المحتويات: يخرج المستند جاهزًا للتسليم.' },
      { title: 'PowerPoint، LibreOffice، مخطط واحد', text: 'عرض فيه شريحة لكل مخطط، أو ملف ‎.odt لـ LibreOffice، أو مخطط واحد؛ و«نسخ إلى Word» يضعه في الحافظة.' },
    ],
    stepsTitle: 'ثبّتها',
    steps: [
      'في VS Code، ثبّت md2nativedocx من VS Code Marketplace؛ وفي VSCodium أو Cursor أو Windsurf، من Open VSX. وإن لم يصل حاسوبك إلى أي منهما، فنزّل ملف ‎.vsix من GitHub واختر «Install from VSIX» في عرض الإضافات.',
      'افتح ملف Markdown وانقر «Export to Word» أعلاه.',
      'عند أول تصدير، إن لم يكن Pandoc مثبتًا، تنزّل الإضافة إصداره الرسمي مرة واحدة وتتحقق من بصمته.',
    ],
  },
  'obsidian-plugin': {
    title: 'إضافة Obsidian: ملاحظاتك في Word بمخططات قابلة للتعديل',
    description: 'إضافة Obsidian مجانية ومفتوحة المصدر: صدّر ملاحظة إلى Word (.docx) أو LibreOffice، مع الصور ومربعات التنبيه والمخططات القابلة للتعديل.',
    titleLead: 'ملاحظاتك في Word،',
    titleAccent: 'ومعها مخططاتها',
    tagline: 'أمر واحد يحوّل ملاحظة Obsidian إلى مستند Word جاهز للتسليم: الملاحظات والصور المضمّنة في مواضعها، والتنبيهات في إطارات ملوّنة، والمخططات أشكال يستطيع قرّاؤك تعديلها.',
    catalog: 'إضافة Obsidian',
    catalogText: 'صدّر ملاحظة إلى Word أو LibreOffice.',
    badge: 'Obsidian',
    features: [
      { title: 'صيغة Markdown الخاصة بـ Obsidian', text: 'توضع الملاحظات والأقسام والصور المضمّنة في مواضعها، وتصبح التنبيهات إطارات ملوّنة، ويبقى التمييز، وتُترك %% التعليقات %% خارج المستند.' },
      { title: 'مخططات قابلة للتعديل', text: 'تصبح كتل Mermaid وPlantUML أشكال Word أو رسومات SmartArt أو رسومًا بيانية: انقر مربعًا لتغيير نصه، وحرّكه فتتبعه أسهمه.' },
      { title: 'ملاحظاتك تبقى لديك', text: 'يجري التحويل على حاسوبك. تستخدم الإضافة الشبكة مرة واحدة لتنزيل محرك التحويل، وتستأذنك قبل ذلك.' },
      { title: 'لا شيء يضيع بصمت', text: 'إذا تعذّر إدخال عنصر في المستند، تخبرك قائمة بما هو ولماذا. ولا يُستبدل ملف موجود دون سؤالك.' },
    ],
    stepsTitle: 'التثبيت',
    steps: [
      'في Obsidian على الحاسوب، افتح الإعدادات ثم إضافات المجتمع، وابحث عن md2nativedocx، ثم ثبّتها وفعّلها.',
      'انقر ملاحظة بالزر الأيمن واختر التصدير إلى Word‏ (.docx)، أو استخدم لوحة الأوامر التي تتيح أيضًا .odt لبرنامج LibreOffice.',
      'عند أول تصدير، وافق على تنزيل محرك التحويل (نحو 64 ميغابايت، مرة واحدة). يُحفظ المستند بجانب الملاحظة.',
    ],
  },
  'word-add-in': {
    title: 'وظيفة Word الإضافية: من Markdown إلى Word وبالعكس',
    description: 'وظيفة إضافية مجانية لـ Microsoft Word: الصق Markdown أو افتح ملف .md، بمخططات قابلة للتعديل، وانسخ مستند Word من جديد بصيغة Markdown.',
    titleLead: 'نص Markdown في Word،',
    titleAccent: 'بلصقة واحدة',
    tagline: 'انسخ نص Markdown من أي مكان، من إجابة مساعد ذكاء اصطناعي أو من ملف README، والصقه في مستند Word: العناوين والجداول والقوائم بأنماط Word، والمخططات أشكال ورسومات SmartArt ومخططات يمكنك تعديلها.',
    catalog: 'وظيفة Word الإضافية',
    catalogText: 'الصق نص Markdown مباشرة في Word.',
    badge: 'Word',
    status: 'ليست في متجر الوظائف الإضافية من Microsoft بعد: ثبّتها من ملف البيان، الملف أدناه مباشرة.',
    artHome: 'الصفحة الرئيسية',
    artPaste: 'لصق Markdown',
    artFile: 'ملف ‎.md',
    artSettings: 'الإعدادات',
    features: [
      { title: 'لصق Markdown', text: 'انقر «لصق Markdown» في علامة التبويب «الصفحة الرئيسية»: يصل نص Markdown الذي نسخته عند المؤشر، محوَّلًا، ومخططاته مرسومة.' },
      { title: 'نسخ بصيغة Markdown', text: 'حدد جزءًا من المستند وانقر «نسخ بصيغة Markdown»، أو انقر بزر الفأرة الأيمن: تحصل على Markdown، وتعود المخططات التي رسمتها الوظيفة الإضافية بصيغة Mermaid.' },
      { title: 'فتح ملف ‎.md أو إدراجه أو حفظه', text: 'مستند Word جديدًا، أو عند المؤشر في المستند الذي تكتبه، أو المستند كله محفوظًا بصيغة Markdown.' },
      { title: 'مخططات يمكنك تعديلها', text: 'أشكال بأسهم مثبتة، ورسومات SmartArt، ومخططات Word مع «تحرير البيانات»، كما في المحوّل على هذا الموقع.' },
      { title: 'Markdown بجانب الصفحة', text: 'المستند كله بصيغة Markdown في الجزء الجانبي، يتبع المؤشر: انقر سطرًا لتصل إلى فقرته.' },
      { title: 'لا شيء يغادر Word', text: 'يعمل Pandoc داخل الوظيفة الإضافية نفسها: لا يُرسَل نصك إلى أي مكان.' },
    ],
    stepsTitle: 'ثبّتها',
    steps: [
      'نزّل ملف البيان بزر manifest.xml أعلى هذه الصفحة: الملف الصغير الذي يخبر Word بمكان الوظيفة الإضافية.',
      'Word على الويب: «الصفحة الرئيسية» > «الوظائف الإضافية» > «مزيد من الإعدادات»، ثم «تحميل الوظيفة الإضافية الخاصة بي»، واختر ملف البيان. يحتفظ به متصفحك إلى أن تُمسح بياناته.',
      'Word على Mac (الإصدار 16.61 أو أحدث): في Finder، اضغط Cmd+Shift+G وانتقل إلى ‎~/Library/Containers/com.microsoft.Word/Data/Documents/wef (أنشئ المجلد wef إن لم يكن موجودًا)، وانسخ ملف البيان إليه، وأعد تشغيل Word، ثم اختر «الصفحة الرئيسية» > «الوظائف الإضافية» > md2nativedocx.',
      'Word على Windows (الإصدار 2205 أو أحدث): شغّل أسطر PowerShell أدناه، التي تنزّل ملف البيان وتسجّله لحسابك في Windows فقط؛ أعد تشغيل Word، ثم اختر «الصفحة الرئيسية» > «الوظائف الإضافية» > md2nativedocx، ومجددًا عند كل تشغيل لـ Word إن لم تكن مجموعة Markdown ظاهرة.',
      'لمؤسسة كاملة: ينشرها مسؤول Microsoft 365 مرة واحدة من مركز الإدارة (الإعدادات > التطبيقات المتكاملة > الوظائف الإضافية > نشر وظيفة إضافية) بعنوان ملف البيان، https://md2nativedocx.com/word/manifest.xml. تظهر في Word لدى الجميع خلال 24 إلى 72 ساعة، دون تثبيت أي شيء.',
    ],
  },
  'mcp-server': {
    title: 'خادم MCP لمستندات Word بمخططات قابلة للتعديل',
    description: 'خادم MCP مجاني لـ Claude وCursor وVS Code وأي عميل MCP: يكتب مساعدك الذكي مستند Word بمخططات قابلة للتعديل، على جهازك.',
    titleLead: 'من محادثة',
    titleAccent: 'إلى مستند Word',
    tagline: 'اطلب من مساعد الذكاء الاصطناعي تقريرًا أو مواصفات أو إجراءً في ملف Word: يكتب نص Markdown، ويستدعي md2nativedocx، ويسلّمك ملف ‎.docx مخططاته أشكال ورسومات SmartArt ومخططات يمكنك تعديلها.',
    catalog: 'خادم MCP',
    catalogText: 'دع مساعد ذكاء اصطناعي يسلّمك مستند Word جاهزًا من محادثة.',
    artAsk: 'اجعله مستند Word من فضلك',
    features: [
      { title: 'المستند كله في استدعاء واحد', text: 'يرسل المساعد نص Markdown مرة واحدة؛ ويعود ملف ‎.docx بالعناوين والجداول والقوائم وكل المخططات، جاهزًا للتسليم.' },
      { title: 'تحذيرات يستطيع التصرف بناءً عليها', text: 'يسمّي كل تحذير المخطط وسطره في نص Markdown، فيصحح المساعد تلك الكتلة ويعيد التحويل بنفسه.' },
      { title: 'آمن ليبقى مفعّلًا', text: 'لا يقرأ أي صورة أو ملف أو عنوان ويب يذكره النص، ولا يكتب إلا ملفات ‎.docx داخل مجلده، ولا يستبدل ملفًا أبدًا، ويوقف أي استدعاء يطول أكثر من اللازم.' },
      { title: 'أي عميل MCP', text: 'Claude Desktop وClaude Code وCursor وVS Code وWindsurf وغيرها: إنه خادم MCP معياري، يعمل على حاسوبك بـ Node.js.' },
    ],
    stepsTitle: 'اضبطه',
    steps: [
      'ثبّت Node.js وPandoc ‏(pandoc.org) إن لم يكونا على حاسوبك بعد: يكتب الخادم المستند بـ Pandoc.',
      'أضف الخادم إلى إعدادات MCP في مساعدك، كما أدناه.',
      'اطلب مستند Word. يُكتب الملف في المجلد الذي يعمل فيه الخادم، أو في المجلد الذي يحدده MD2NATIVEDOCX_MCP_ROOT.',
    ],
  },
  'command-line': {
    title: 'من Markdown إلى Word من سطر الأوامر أو سكربت أو CI',
    description: 'سطر أوامر مجاني لـ Windows وmacOS وLinux: يحوّل npx @md2nativedocx/cli ملفات Markdown إلى .docx أو .odt أو .pptx بمخططات قابلة للتعديل.',
    titleLead: 'من Markdown إلى Word',
    titleAccent: 'بأمر واحد',
    tagline: 'حوّل من طرفية أو سكربت بناء أو مسار CI: مستند Word نفسه الذي تنتجه إضافة VS Code، بقالبك وجدول محتويات والمخططات أشكالًا ورسومات SmartArt ومخططات يستطيع قراؤك تعديلها.',
    catalog: 'سطر الأوامر',
    catalogText: 'npx @md2nativedocx/cli report.md، للسكربتات وخطافات Git وCI.',
    features: [
      { title: 'قالب شركتك', text: 'يأخذ ‎--reference-doc قالب Word الخاص بك، بأنماطه وصفحته ورؤوسه وتذييلاته؛ ويضيف ‎--toc جدول محتويات.' },
      { title: 'Word، LibreOffice، PowerPoint', text: 'امتداد الملف الناتج يحدد الصيغة: ‎.docx، أو ‎.odt لـ LibreOffice، أو ‎.pptx بشريحة لكل مخطط.' },
      { title: 'مصمم لـ CI', text: 'رموز خروج يستطيع المسار اختبارها، وملف ‎.log بجانب المستند يسرد كل تحذير مع مخططه وسطره في نص Markdown.' },
      { title: 'آمن مع Markdown لم تكتبه', text: 'مع ‎--sandbox، لا يقرأ Pandoc أي صورة أو ملف أو عنوان ويب أو مشاركة شبكة يذكرها النص.' },
    ],
    stepsTitle: 'ثبّته',
    steps: [
      'ثبّت Node.js 18 أو أحدث وPandoc ‏(pandoc.org) إن لم يكونا على حاسوبك بعد.',
      'شغّل أحد الأوامر أدناه في مجلد ملف Markdown: يجلب npx سطر الأوامر في المرة الأولى.',
      'في مشروع، ثبّت إصدارًا محددًا بدلًا من ذلك: npm install --save-dev --save-exact @md2nativedocx/cli، ثم md2nativedocx report.md -o report.docx.',
    ],
  },
  skill: {
    title: 'مهارة لوكلاء الذكاء الاصطناعي: من Markdown إلى Word',
    description: 'مهارة مجانية لـ Claude وChatGPT وCodex وCursor وغيرها من الوكلاء: يكتب وكيلك مستندات Word (.docx) بمخططات قابلة للتعديل.',
    titleLead: 'علّم وكيلك',
    titleAccent: 'كتابة مستندات Word',
    tagline: 'ثبّت المهارة مرة واحدة. حين تطلب من وكيل البرمجة تقريرًا أو مواصفات أو إجراءً في ملف Word، يكتب نص Markdown، ويشغّل md2nativedocx، ويصلح المخططات التي تشير إليها التحذيرات، ويسلّمك ملف ‎.docx الناتج.',
    catalog: 'مهارة لوكلاء الذكاء الاصطناعي',
    catalogText: 'Claude وChatGPT وCodex وCursor: الوكيل يكتب مستند Word بنفسه.',
    artAsk: 'اجعله مستند Word من فضلك',
    features: [
      { title: 'تُستخدم عند الحاجة', text: 'يقرأ الوكيل المهارة حين تطلب مستند Word أو ملف ‎.docx أو مخططات قابلة للتعديل، ويتركها جانبًا فيما عدا ذلك.' },
      { title: 'الطريقة كاملة', text: 'أي مخطط يصبح SmartArt أو مخططًا بيانيًا أو أشكالًا، وخيارات القالب أو جدول المحتويات، وكيف يُقرأ التحذير.' },
      { title: 'يصحح نفسه', text: 'يسمّي كل تحذير المخطط وسطره: يصلح الوكيل تلك الكتلة ويعيد التحويل، دون تدخلك.' },
      { title: 'خادم MCP أو سطر الأوامر', text: 'إن كان خادم MCP مثبتًا، يستدعيه الوكيل؛ وإلا فيشغّل سطر الأوامر بـ Node.js وPandoc.' },
    ],
    chat: {
      title: 'في Claude أو ChatGPT، من المتصفح',
      steps: [
        'نزّل الملف md2nativedocx-skill.zip بالزر أعلاه، واتركه مضغوطًا. لا شيء آخر يلزم تثبيته.',
        'في Claude، افتح الملحقات واختر الإضافة ثم ارفع الملف. يجب أن يكون تنفيذ الشيفرة مسموحًا في الإعدادات.',
        'في ChatGPT، افتح الملحقات ثم Skills واختر الإضافة ثم ارفع الملف. لا تتيح OpenAI ذلك إلا في بعض الاشتراكات.',
        'اطلب مستند Word في محادثة جديدة. يُكتب المستند في بيئة عمل المساعد نفسه: لا يتلقى md2nativedocx أي شيء.',
      ],
    },
    stepsTitle: 'في وكيل برمجة',
    steps: [
      'ثبّت Node.js وPandoc ‏(pandoc.org) إن لم يكونا على حاسوبك بعد: تشغّل المهارة سطر الأوامر.',
      'في Claude Code، ثبّت الملحق؛ وللوكلاء الآخرين، أضف المهارة بـ npx skills، كما أدناه.',
      'اطلب مستند Word. يحوّل الوكيل في مجلد مشروعك ويخبرك بالتحذيرات المتبقية.',
    ],
  },
  developers: {
    title: 'للمطورين: محرك md2nativedocx في مكتبات npm',
    description: 'مكتبات npm في الملك العام (CC0): حوّل Mermaid إلى XML أصلي لـ Word، واكتب ملف .docx أو .pptx كاملًا، وأضف مرشح Lua إلى سلسلة Pandoc.',
    titleLead: 'المحرك،',
    titleAccent: 'في شيفرتك أنت',
    tagline: 'المكتبات التي تقف وراء الإضافة وخادم MCP وهذا الموقع، على npm وفي الملك العام: ارسم مخططًا واحدًا بصيغة XML لـ Word، أو حوّل مستندًا كاملًا من Node، أو أدخل المخططات في أمر Pandoc الخاص بك.',
    catalog: 'للمطورين',
    catalogText: 'renderDiagram()‎ وconvert()‎ ومرشح Pandoc، على npm.',
    features: [
      { title: '@md2nativedocx/core', text: 'تحوّل renderDiagram()‎ مخطط Mermaid أو PlantUML واحدًا إلى XML لـ Word: أشكال أو SmartArt أو مخطط بياني، مع الأجزاء التي يحتاجها. TypeScript، دون Pandoc، في Node أو في متصفح.' },
      { title: '@md2nativedocx/cli', text: 'تكتب convert()‎ ملف ‎.docx أو ‎.odt كاملًا من Markdown، بصيغة Buffer، مع كل خيارات سطر الأوامر. يجب أن يكون Pandoc مثبتًا.' },
      { title: '@md2nativedocx/pptx', text: 'تحوّل exportPptx()‎ كتل Mermaid في نص Markdown إلى ملف ‎.pptx، بشريحة لكل مخطط، أشكالًا يمكنك تعديلها.' },
      { title: '@md2nativedocx/pandoc-filter', text: 'مرشح Lua الذي يشغّله سطر الأوامر داخل Pandoc. وحده، يرسم pandoc -L md2nativedocx.lua المخططات أشكالًا؛ أما SmartArt ومخططات Word فتحتاج إلى سطر الأوامر.' },
    ],
    stepsTitle: 'ابدأ',
    steps: [
      'npm install @md2nativedocx/core لرسم مخطط واحد في كل مرة، أو @md2nativedocx/cli للمستندات الكاملة (مع تثبيت Pandoc).',
      'كل دالة ونوع مصدَّر موثّق في حزمته: يعرضه محررك أثناء الكتابة.',
      'الشيفرة في الملك العام (CC0-1.0). وبنيتها وقواعد الأمان التي تتبعها على GitHub.',
    ],
  },
};

/** The commitments page (commitments.mjs, CommitmentsText). */
export const commitmentsText = {
  title: 'التزاماتنا: الجودة والمعايير والأمان',
  description: 'ما يتحقق منه md2nativedocx قبل كل إصدار، في Word الحقيقي ووفق مخططه، والمعايير التي يتبعها، وما لا يضعه أبدًا في مستند.',
  titleLead: 'ما نعد به،',
  titleAccent: 'وكيف نتحقق منه',
  tagline: 'المستند الذي تسلّمه لغيرك يجب أن يُفتح، ويبدو سليمًا، ويكون آمنًا. إليك ما يتحقق منه md2nativedocx قبل إصدار أي نسخة، والمعايير التي يتبعها، وما لا يفعله أبدًا.',
  sections: [
    {
      title: 'ما نتحقق منه قبل أي إصدار',
      items: [
        { title: 'قواعد Word نفسه', text: 'كل تغيير يحوّل مجموعة من المستندات النموذجية ويتحقق منها بـ Open XML SDK من Microsoft، وفق المخطط الذي يفرضه Word؛ ويُتحقق من ملفات ‎.odt وفق مخطط OpenDocument. ويجب أن تنجح المخططات التي يرسمها md2nativedocx دون خطأ واحد.' },
        { title: 'مفتوح في Word الحقيقي', text: 'أي تغيير في مظهر مخطط يُفتح في Word لسطح المكتب، وفي LibreOffice لملفات ‎.odt، قبل إصداره. فالبرنامجان لا يتفقان دائمًا، ونجاح الاختبارات لا يكفي.' },
        { title: 'Windows وmacOS وLinux', text: 'تعمل الاختبارات على الأنظمة الثلاثة مع كل تغيير، بالإصدار المثبَّت نفسه من Pandoc في كل مكان.' },
        { title: 'نص من أي أحد', text: 'قد تأتي التسميات من أي أحد، ومنهم مساعدو الذكاء الاصطناعي. تُهرَّب كل تسمية قبل دخولها المستند، ويُختبر قارئ المخططات بكميات هائلة من المدخلات العشوائية، لا بالأمثلة وحدها.' },
      ],
    },
    {
      title: 'المعايير التي نتبعها',
      items: [
        { title: 'Markdown، يقرؤه Pandoc', text: 'لا يكتب md2nativedocx قارئ Markdown خاصًا به. يقرأ Pandoc، محوّل المستندات المرجعي، العناوين والقوائم والجداول والحواشي وقوائم المهام وصيغ LaTeX ورأس YAML، ويكتبها أنماطًا ومعادلات في Word.' },
        { title: 'Mermaid، مقيسًا بـ Mermaid', text: `من أمثلة Mermaid ${C.version} الرسمية البالغ عددها ${C.examples}، يتحوّل ${C.clean} منها (${P}%) دون ملاحظة واحدة، ولا يفشل أي منها. ومع كل تغيير، يُقارَن كل مثال أيضًا بما يقرؤه Mermaid نفسه، عقدةً عقدةً ورابطًا رابطًا.` },
        { title: 'ملفات Office وفق المعيار', text: 'تتبع ملفات ‎.docx و‎.pptx معيار Office Open XML ‏(ECMA-376)، وتتبع ملفات ‎.odt معيار OpenDocument 1.3 ‏(OASIS). وتصبح المخططات ما يصنعه Word وPowerPoint بنفسيهما: أشكالًا بموصلات مثبتة، ورسومات SmartArt، ومخططات ببياناتها.' },
        { title: 'كل لغة، كل كتابة', text: 'يتحدث الموقع سبع لغات، منها العربية، وإضافة VS Code ست لغات. تُقاس التسميات بأي كتابة، لاتينية بحركاتها أو سيريلية أو صينية أو عربية، لتلائم مربعاتها، ويُتحقق منها في Word لسطح المكتب. وتُكتب فقرات المستند العربي من اليمين إلى اليسار مع dir: rtl.' },
      ],
    },
    {
      title: 'ما لا نفعله أبدًا',
      items: [
        { title: 'إرسال نصك إلى أي مكان', text: 'يحوّل هذا الموقع في متصفحك، وصفحاته غير مسموح لها بالاتصال بأي موقع آخر. وتحوّل وظيفة Word الإضافية داخل Word؛ ولا تحمّل صفحاتها شيئًا من خارجها سوى Office.js من Microsoft، الذي تفرضه Microsoft على كل وظيفة إضافية. وتحوّل إضافة VS Code وسطر الأوامر وخادم MCP على جهازك أنت.' },
        { title: 'وضع أي شيء نشط في ملف', text: 'لا وحدات ماكرو، ولا سكربتات، ولا روابط يتبعها Word أو LibreOffice لجلب شيء ما: الآلية التي استغلها هجوم Follina مستبعدة من كل ملف يكتبه md2nativedocx.' },
        { title: 'تشغيل ما لم يُتحقق منه', text: 'Pandoc هو الإصدار الرسمي من مؤلفيه، ويُتحقق منه مقابل بصمته المنشورة قبل تشغيله، على هذا الموقع وفي إضافة VS Code. ولا يُشغَّل PlantUML أبدًا: تقرأ نصه شيفرة md2nativedocx نفسها، ولا يُتبَع ‎!include.' },
        { title: 'إخفاء الشيفرة', text: 'md2nativedocx كله في الملك العام (CC0) وعلى GitHub. وتنشر GitHub Actions حزمه على npm مع إثبات المصدر، لا من حاسوب أي شخص.' },
      ],
    },
    {
      title: 'حين لا يكون شيء ما سليمًا',
      items: [
        { title: 'لا شيء يختفي بصمت', text: 'يصبح نوع المخطط الذي لا يُرسم بعد ملاحظة ظاهرة في المستند، ويسرد كل تحويل ملاحظاته: خيار تم تجاهله، أو أيقونة لا يستطيع المستند عرضها.' },
        { title: 'المشكلة المبلَّغ عنها تصبح اختبارًا', text: 'أخبرنا على GitHub. المخطط الذي خرج خاطئًا يصبح اختبارًا، فلا يمكن أن يعود الخطأ نفسه دون أن يُلاحَظ.' },
      ],
    },
  ],
};

const FENCE = '```';

/** The example each page loads: it produces what that page announces (scripts/check-examples.mjs). */
export const examples = {
  'markdown-to-word': `---
title: مراجعة الإصدار
dir: rtl
---

# أين نحن

صدر الإصدار في موعده. يتناول هذا التقرير **كيف يسير العمل**، ومن يتواصل مع من، وما الخطوة التالية.

## كيف يُنشَر تغيير

${FENCE}mermaid
flowchart TD
  A[طلب دمج] --> B{مراجعة}
  B -- موافَق عليه --> C[دمج]
  B -- تعديلات --> A
  C --> D[(إصدار)]
${FENCE}

## من يتصل بمن

${FENCE}mermaid
sequenceDiagram
  participant U as المستخدم
  participant A as التطبيق
  participant S as الخادم
  U->>A: تصدير
  A->>S: تحويل
  S-->>A: مستند
  A-->>U: تنزيل
${FENCE}

## أين ذهب الوقت

${FENCE}mermaid
pie title الوقت المستغرق
  "البناء" : 45
  "الاختبارات" : 30
  "المراجعة" : 25
${FENCE}

## الخطوات التالية

${FENCE}mermaid
mindmap
  root((الإصدار القادم))
    الجودة
      اختبارات أكثر
      CI أسرع
    المستخدمون
      الآراء
      التوثيق
${FENCE}

## نموذج البيانات

${FENCE}plantuml
class "مستند" as Document
class "مخطط" as Diagram
class "شكل" as Shape
class "تقرير" as Report
class "مخطط انسيابي" as Flowchart
class "تسلسل" as Sequence
Document <|-- Report
Diagram <|-- Flowchart
Diagram <|-- Sequence
${FENCE}

| البند | المسؤول | الحالة |
|------|-------|--------|
| الاختبارات | سلمى | تم |
| التوثيق | يوسف | قيد التنفيذ |
`,
  'mermaid-to-word': `${FENCE}mermaid
flowchart TD
  A[الإبلاغ عن حادث] --> B{الخطورة؟}
  B -- عالية --> C[الاتصال بالمهندس المناوب]
  B -- منخفضة --> D[فتح تذكرة]
  C --> E[تحليل ما بعد الحادث]
${FENCE}
`,
  'plantuml-to-word': `---
dir: rtl
---

# حفظ تقرير

${FENCE}plantuml
@startuml
actor "المستخدم" as User
participant "التطبيق" as App
database "المخزن" as Store
User -> App: حفظ التقرير
App -> Store: كتابة
Store --> App: تم
App --> User: حُفظ
@enduml
${FENCE}

# سير المراجعة

${FENCE}plantuml
@startuml
start
:كتابة المسودة;
if (تمت المراجعة؟) then (نعم)
  :نشر;
else (لا)
  :تعديل;
endif
stop
@enduml
${FENCE}
`,
  'mermaid-to-powerpoint': `# كيف يُعالَج طلب

${FENCE}mermaid
flowchart LR
  A[طلب] --> B{مكتمل؟}
  B -- نعم --> C[معالجة]
  B -- لا --> D[طلب تفاصيل]
  D --> A
${FENCE}

# من يتحدث مع من

${FENCE}mermaid
sequenceDiagram
  participant C as العميل
  participant S as الدعم
  participant T as الفريق
  C->>S: فتح تذكرة
  S->>T: تصعيد
  T-->>S: إصلاح
  S-->>C: رد
${FENCE}

# أين يذهب الوقت

${FENCE}mermaid
pie
  "الدعم" : 40
  "التطوير" : 45
  "الاجتماعات" : 15
${FENCE}
`,
  'markdown-to-libreoffice': `---
title: إجراءات استقبال الموظفين الجدد
dir: rtl
---

# اليوم الأول

يتبع كل زميل جديد المسار نفسه. المخطط الانسيابي أدناه مكوّن من **أشكال LibreOffice**: حرّك مربعًا فتتبعه أسهمه.

${FENCE}mermaid
flowchart TD
  A[الوصول] --> B{الحاسوب جاهز؟}
  B -- نعم --> C[الحسابات والصلاحيات]
  B -- لا --> D[حاسوب معار]
  D --> C
  C --> E[التعريف بالفريق]
${FENCE}

## من يفعل ماذا

| الخطوة | المسؤول |
|------|-------|
| الحاسوب | تقنية المعلومات |
| الحسابات | تقنية المعلومات |
| التعريف | المدير |
`,
  'markdown-to-pdf': `---
title: تقرير ربع سنوي
dir: rtl
---

# الملخص

المخطط الانسيابي أدناه مرسوم برسوم متجهة: كبّره كما تشاء فيبقى واضحًا.

${FENCE}mermaid
flowchart LR
  A[الطلب] --> B{مكتمل؟}
  B -- نعم --> C[المعالجة]
  B -- لا --> D[طلب التفاصيل]
${FENCE}

## النتائج

| الربع | التذاكر المغلقة |
|-------|-------|
| Q1 | 42 |
| Q2 | 57 |
`,
};

/** The privacy policy, the terms of use and the support page (text-pages.mjs, TextPageText). */
export const policyText = {
  enterprise: {
    title: 'للمؤسسات: من Markdown إلى Word، مفتوح المصدر، على أجهزتكم',
    description: 'انشر md2nativedocx في مؤسستك: مفتوح المصدر (CC0)، والتحويل على أجهزتكم، دون حساب ودون رسوم ترخيص. معلومات للأمن والشؤون القانونية.',
    titleLead: 'لمؤسستكم،',
    titleAccent: 'بالدليل',
    tagline: 'مجاني ومفتوح المصدر ولا شيء للتفاوض عليه: تُحوَّل المستندات على أجهزتكم. تقدّم هذه الصفحة لفرق تقنية المعلومات والأمن والشؤون القانونية ما يلزم للتحقق بأنفسهم، بما في ذلك الحدود.',
    sections: [
      {
        title: 'تحقّقوا بأنفسكم',
        items: [
          { title: 'اقطعوا الشبكة', text: 'افتحوا المحوّل وانتظروا حتى يصبح جاهزًا، ثم اقطعوا الاتصال: أوقفوا Wi-Fi وانزعوا الكابل. الصقوا نصًا ونزّلوا مستند Word. يعمل ذلك لأنه لا حاجة إلى إرسال أي شيء. ونحن نجري هذا الاختبار نفسه وخادم الموقع متوقف.' },
          { title: 'راقبوا ما ترسله الصفحة', text: 'افتحوا أدوات المطور في المتصفح (F12)، علامة تبويب الشبكة، وحوّلوا مستندًا. سترون الصفحة تحمّل ملفاتها، ولا طلب يحمل نصكم.' },
          { title: 'المتصفح يفرض ذلك', text: 'تحمل كل صفحة من صفحات المحوّل سياسة أمان يطبّقها المتصفح: لا اتصال بأي موقع آخر، ولا نص برمجي من مكان آخر. والموقع نفسه مجموعة ملفات بسيطة على GitHub Pages، دون برنامج خلفها يستقبل مستندًا.' },
          { title: 'اقرؤوا الشيفرة', text: 'كلها علنية مع سجلّها. وتُبنى حزم npm بواسطة GitHub Actions وتحمل سجلًا موقّعًا للإيداع الذي جاءت منه.' },
        ],
      },
      {
        title: 'أربع طرق للنشر',
        items: [
          { title: 'في المتصفح، دون تثبيت', text: 'وجّهوا فرقكم إلى هذا الموقع، أو استضيفوا نسختكم: إنه مجلد من ملفات بسيطة يمكنكم بناؤه من المستودع وتقديمه عبر HTTPS على شبكتكم الداخلية.' },
          { title: 'في VS Code، دون صلاحيات المسؤول', text: 'تُثبَّت الإضافة لمستخدم واحد. وعلى شبكة مغلقة تأخذ Pandoc و‎.NET من خادمكم الداخلي، مع التحقق دائمًا من بصمتيهما، بإعدادات توزّعونها عبر GPO أو Intune.' },
          { title: 'في Word، للجميع', text: 'يمكن لمسؤول Microsoft 365 نشر الوظيفة الإضافية من ملف البيان الخاص بها. وهي ليست بعد في متجر Microsoft. تأتي صفحاتها من هذا الموقع، وOffice.js من Microsoft.' },
          { title: 'في خطوط العمل ومساعدي الذكاء الاصطناعي', text: 'يعمل سطر الأوامر وخادم MCP على أجهزتكم، مع Node.js وPandoc. يمنع خيار العزل (sandbox) النص من جعل Pandoc يقرأ ملفًا أو عنوانًا؛ وهو مفعّل دائمًا في خادم MCP. أما نموذج المساعد فقد يكون مستضافًا في مكان آخر: القرار لكم.' },
        ],
      },
      {
        title: 'ما ستسأل عنه فرقكم',
        items: [
          { title: 'الشؤون القانونية والمشتريات', text: 'الشيفرة في الملك العام (CC0): لا رسوم، ولا عدد مقاعد، ولا عقد، ويشمل ذلك الاستخدام التجاري. ويعمل Pandoc، المرخّص بموجب GNU GPL، برنامجًا مستقلًا دون تعديل.' },
          { title: 'البيانات الشخصية', text: 'لا حساب، ولا تحليلات، ولا يصل إلينا أي مستند أبدًا. تتلقى GitHub، التي تستضيف الموقع، البيانات التقنية لكل زيارة، مثل عنوان IP.' },
          { title: 'الأمان', text: 'المخاطر وطريقة التعامل مع كل منها منشورة: النص العدائي، والملفات المفخخة، والاعتماديات، والتنزيلات. ولا تحتوي الملفات الناتجة على وحدات ماكرو أو نصوص برمجية.' },
          { title: 'قالب Word الخاص بكم', text: 'أعطوا الإضافة أو سطر الأوامر ملف ‎.docx الخاص بمؤسستكم: تُطبَّق أنماطه وخطوطه ورؤوس صفحاته وتذييلاتها على كل مستند.' },
        ],
      },
      {
        title: 'ما ينبغي معرفته قبل القرار',
        items: [
          { title: 'مشرف واحد، ولا عقد دعم', text: 'يشرف على المشروع شخص واحد، علنًا. ويُقدَّم دون ضمان ودون مهلة رد مؤكدة. ولأن الشيفرة في الملك العام، يستطيع فريقكم صيانة نسخة منها مهما حدث.' },
          { title: 'ابدؤوا بتجربة محدودة', text: 'جرّبوه على بعض مستنداتكم، مع قالبكم وإصدار Word لديكم، قبل تعميمه. كل نوع من المخططات مذكور مع ما يصبح عليه وحدوده.' },
          { title: 'بقي سؤال؟', text: 'اطرحوه في GitHub Issues، دون أي معلومات سرية: ستفيد الإجابة المؤسسة التالية أيضًا.' },
        ],
      },
    ],
  },
  privacy: {
    title: 'سياسة الخصوصية',
    description: 'لا يجمع md2nativedocx أي شيء: لا حساب ولا ملفات تعريف ارتباط ولا تحليلات. تُحوَّل مستنداتك على جهازك ولا تُرسل إلى أي مكان.',
    titleLead: 'مستنداتك',
    titleAccent: 'تبقى معك',
    tagline: 'تشمل هذه السياسة كل أشكال md2nativedocx: هذا الموقع، ووظيفة Word الإضافية، وإضافة VS Code، وسطر الأوامر، وخادم MCP. باختصار: لا نجمع شيئًا، ولا تغادر مستنداتك حاسوبك أبدًا.',
    sections: [
      {
        title: 'ما نجمعه',
        items: [
          { title: 'لا شيء', text: 'لا حساب، ولا ملفات تعريف ارتباط، ولا تحليلات، ولا إعلانات، ولا تتبّع من أي نوع. ليس لدى md2nativedocx خادم خاص به يمكن أن يتلقى أي شيء عنك.' },
          { title: 'مستنداتك', text: 'يجري التحويل على حاسوبك أنت: في متصفحك لهذا الموقع، وداخل Word للوظيفة الإضافية، وعلى جهازك للإضافة وسطر الأوامر وخادم MCP. لا يُرفع أبدًا نص Markdown الذي تلصقه أو تفتحه، ولا المستند الذي تحصل عليه.' },
          { title: 'إعداداتك', text: 'تتذكر الوظيفة الإضافية إعداداتها (SmartArt، والمخططات، والمظهر، ونمط الأيقونات) في مساحة تخزين Word نفسه على حاسوبك. ولا تُزامَن ولا تُرسَل إلى أي مكان.' },
          { title: 'نص مخططاتك، في مستندك', text: 'حين تلصق مخططًا بالوظيفة الإضافية، يُحفظ نص Mermaid أو PlantUML الخاص به في مستند Word، ليمكن تعديله هناك لاحقًا. لا يعرضه Word، لكنه ينتقل مع الملف إن أرسلته. يوقف أحد إعدادات الوظيفة الإضافية ذلك، ويزيل إعداد آخر هذه النصوص من المستند.' },
        ],
      },
      {
        title: 'ما الذي ينتقل عبر الشبكة فعلًا',
        items: [
          { title: 'تحميل الصفحات', text: 'تقدّم GitHub Pages هذا الموقع وصفحات الوظيفة الإضافية. ومثل أي مستضيف ويب، تتلقى GitHub البيانات التقنية لكل طلب، كعنوان IP الخاص بك، وتعالجها وفق بيان الخصوصية الخاص بها. ولا نتلقى منها أي سجلات أو إحصاءات أو بيانات.' },
          { title: 'سكربت Microsoft في الوظيفة الإضافية', text: 'تفرض Microsoft على كل وظيفة إضافية لـ Word تحميل مكتبة Office.js من خوادم Microsoft. ويفعل Word ذلك عند فتح الوظيفة الإضافية، وفق بيان خصوصية Microsoft، الذي يشمل أيضًا استخدامك لـ Word. ولا تحمّل صفحات الوظيفة الإضافية أي سكربت خارجي آخر، ولا يحمّل هذا الموقع أي سكربت خارجي على الإطلاق.' },
          { title: 'تنزيلات إضافة VS Code', text: 'حين يكون Pandoc أو بيئة تشغيل ‎.NET مفقودًا، تنزّله الإضافة من ناشره الرسمي وتتحقق منه مقابل بصمة مثبَّتة قبل تشغيله. لا يُطلب إلا الملف: لا يُرسَل شيء عنك أو عن مستنداتك.' },
          { title: 'الصور التي يشير إليها نص Markdown', text: 'مع الإضافة أو سطر الأوامر، إن عرض نص Markdown صورة من عنوان ويب، يجلبها Pandoc ليضعها في المستند، كما يفعل أي محوّل. ويمنع إعداد العزل (sandbox) ذلك؛ ويعمل خادم MCP دائمًا بهذه الطريقة، ولا يجلب هذا الموقع ولا الوظيفة الإضافية شيئًا أبدًا.' },
        ],
      },
      {
        title: 'ما تختار مشاركته',
        items: [
          { title: 'الإبلاغ عن مشكلة', text: 'إن فتحت بلاغًا على GitHub، فما تكتبه هناك علني ويخضع لشروط GitHub. وروابط 👍 و👎 و«الإبلاغ عن مشكلة» تحت التحويل لا تفعل سوى فتح بلاغ كهذا، معبأ مسبقًا بأنواع المخططات وملاحظات التحويل والإصدارات ومتصفحك أو إصدار Word لديك؛ ولا يتضمن مستندك أبدًا. لا يغادر شيء قبل أن ترسله، وترى كل كلمة أولًا. قد تقتبس الملاحظات من مستندك: احذف أي شيء سري.' },
          { title: 'بلاغات الأمان', text: 'يُبلَّغ عن مشكلة أمنية بشكل خاص، عبر الإبلاغ الخاص عن الثغرات في GitHub، ولا يراها إلا المشرف.' },
        ],
      },
      {
        title: 'هذه السياسة',
        items: [
          { title: 'التغييرات', text: 'يُنشر أي تغيير في هذه السياسة في هذه الصفحة بتاريخ جديد، وتاريخها كاملًا علني في مستودع المشروع. لن يبدأ md2nativedocx بجمع أي شيء دون أن يقول ذلك هنا أولًا.' },
          { title: 'حقوقك', text: 'إن راسلتنا، فلا نستخدم عنوانك ورسالتك إلا للرد عليك. وبموجب اللائحة العامة لحماية البيانات (GDPR)، يمكنك طلب الاطلاع عليهما أو تصحيحهما أو حذفهما، أو الاعتراض على استخدامهما، عبر \u2066ennead.studio@gmail.com\u2069. ويمكنك أيضًا تقديم شكوى إلى هيئة حماية البيانات، وهي CNIL في فرنسا.' },
          { title: 'الأسئلة', text: 'md2nativedocx مشروع مفتوح المصدر تنشره شركة Ennead Studio (SAS، فرساي، فرنسا)، وهي المسؤولة عن هذه السياسة. راسلنا على \u2066ennead.studio@gmail.com\u2069، أو افتح بلاغًا على GitHub إن كان سؤالك يصلح للنشر.' },
        ],
      },
    ],
  },
  legal: {
    title: 'إشعار قانوني',
    description: 'من ينشر md2nativedocx ومن يستضيفه: Ennead Studio، شركة فرنسية في فرساي، وGitHub Pages. بيانات الشركة والتواصل والحقوق.',
    titleLead: 'من يقف وراء',
    titleAccent: 'md2nativedocx',
    tagline: 'تنشر md2nativedocx شركة Ennead Studio، وهي استوديو مستقل في فرساي بفرنسا. هنا من نحن، ومن يستضيف هذا الموقع، وكيف تتواصل معنا.',
    sections: [
      {
        title: 'الناشر',
        items: [
          { title: 'الشركة', text: 'Ennead Studio، شركة مساهمة مبسطة فرنسية (SAS) برأس مال قدره 1000 يورو.' },
          { title: 'التسجيل', text: 'السجل التجاري: \u2066RCS Versailles 994 368 595\u2069. رقم ضريبة القيمة المضافة في الاتحاد الأوروبي: \u2066FR01994368595\u2069.' },
          { title: 'المقر الرئيسي', text: '\u20664 bis rue du Pont Colbert, 78000 Versailles\u2069، فرنسا.' },
          { title: 'مدير النشر', text: 'Nicolas Bridelance، رئيس Ennead Studio.' },
          { title: 'التواصل', text: 'بالبريد الإلكتروني، لأي سؤال عن هذا الموقع أو عن md2nativedocx.' },
        ],
      },
      {
        title: 'الاستضافة',
        items: [
          { title: 'GitHub Pages', text: 'تستضيف هذا الموقع شركة \u2066GitHub, Inc.\u2069، وعنوانها \u206688 Colin P. Kelly Jr. Street, San Francisco, CA 94107\u2069، الولايات المتحدة.' },
        ],
      },
      {
        title: 'الحقوق والبيانات',
        items: [
          { title: 'الملكية الفكرية', text: 'شيفرة md2nativedocx ونصوصه ملك عام (\u2066CC0 1.0\u2069). أما برامج الجهات الأخرى والعلامات التجارية فملك لأصحابها، كما توضح شروط الاستخدام.' },
          { title: 'البيانات الشخصية', text: 'لا يستخدم هذا الموقع ملفات تعريف الارتباط ولا يقيس عدد الزوار. وتجد التفاصيل وحقوقك في سياسة الخصوصية، ورابطها أسفل كل صفحة.' },
        ],
      },
    ],
  },
  terms: {
    title: 'شروط الاستخدام',
    description: 'md2nativedocx مجاني وفي الملك العام (CC0 1.0): استخدمه لأي غرض، بما في ذلك العمل التجاري. ويأتي دون أي ضمان: راجع المستندات التي ينتجها قبل الاعتماد عليها.',
    titleLead: 'حر الاستخدام،',
    titleAccent: 'لأي غرض',
    tagline: 'تشمل هذه الشروط كل أشكال md2nativedocx: هذا الموقع، ووظيفة Word الإضافية، وإضافة VS Code، وسطر الأوامر، وخادم MCP.',
    sections: [
      {
        title: 'حقوقك',
        items: [
          { title: 'الملك العام', text: 'md2nativedocx مهدى إلى الملك العام بموجب CC0 1.0 Universal. يحق لك استخدامه ونسخه وتعديله ومشاركته، لأي غرض، بما في ذلك الأغراض التجارية، دون استئذان ودون دفع.' },
          { title: 'مستنداتك ملكك', text: 'لا يدّعي md2nativedocx أي حق فيما تكتبه أو في المستندات التي ينتجها لك.' },
        ],
      },
      {
        title: 'برمجيات الآخرين',
        items: [
          { title: 'Pandoc', text: 'يجري التحويل نفسه بواسطة Pandoc، وهو برنامج حر بموجب رخصة GNU GPL، الإصدار 2 أو أحدث، مستخدَم دون تعديل. ويُتاح ترخيصه وشيفرته المصدرية حيث يُقدَّم.' },
          { title: 'Microsoft Word وOffice.js', text: 'تعمل الوظيفة الإضافية داخل Word وتستخدم Office.js من Microsoft. ويبقى استخدامك لـ Word وOffice خاضعًا لشروط Microsoft نفسها.' },
          { title: 'مكونات أخرى', text: 'تحتفظ شيفرة الجهات الخارجية الأخرى المضمّنة في الموقع والوظيفة الإضافية والإضافة بترخيصها مفتوح المصدر؛ وتُرفق إشعاراتها مع كل منها.' },
        ],
      },
      {
        title: 'لا ضمان',
        items: [
          { title: 'كما هو', text: 'يُقدَّم md2nativedocx كما هو، دون ضمان من أي نوع، صريحًا كان أو ضمنيًا، بما في ذلك الملاءمة لغرض معين. راجع كل مستند ينتجه قبل الاعتماد عليه أو تسليمه.' },
          { title: 'المسؤولية', text: 'في الحدود التي يسمح بها القانون، لا يتحمل مؤلفوه مسؤولية أي ضرر ينشأ عن استخدامه، بما في ذلك فقدان البيانات أو المستندات. ولا شيء هنا يقيّد حقًا يمنحك إياه القانون ولا يسمح لك بالتنازل عنه.' },
        ],
      },
      {
        title: 'الأسماء والتغييرات',
        items: [
          { title: 'العلامات التجارية', text: 'Microsoft وWord وPowerPoint وOffice علامات تجارية لشركة Microsoft Corporation؛ وLibreOffice وMermaid وPlantUML وPandoc ملك لأصحابها. md2nativedocx مشروع مستقل، غير تابع لأي منها ولا معتمد منها.' },
          { title: 'التغييرات', text: 'يُنشر أي تغيير في هذه الشروط في هذه الصفحة بتاريخ جديد، وتاريخها كاملًا علني في مستودع المشروع.' },
        ],
      },
    ],
  },
  support: {
    title: 'الدعم',
    description: 'مساعدة في md2nativedocx: دليل المستخدم، وما يصبحه كل مخطط، وكيف تبلّغ عن مشكلة على GitHub، وكيف تبلّغ عن مشكلة أمنية بشكل خاص.',
    titleLead: 'تحتاج إلى مساعدة؟',
    titleAccent: 'إليك أين تبحث',
    tagline: 'md2nativedocx مجاني، ويُصان علنًا على GitHub. إليك أين تجد إجابة، وكيف تبلّغ عن مشكلة ليمكن إصلاحها.',
    sections: [
      {
        title: 'ابحث عن إجابة',
        items: [
          { title: 'دليل المستخدم', text: 'كل خيار ونوع مخطط وإعداد، مع أمثلة. وهو بالفرنسية حاليًا.' },
          { title: 'ما يصبحه كل مخطط', text: 'كل نوع من مخططات Mermaid وPlantUML، وما يصبحه في Word وPowerPoint وLibreOffice، وحدوده المعروفة.' },
          { title: 'أسئلة طُرحت من قبل', text: 'ابحث في بلاغات المشروع على GitHub: قد يكون لسؤالك إجابة بالفعل.' },
        ],
      },
      {
        title: 'الإبلاغ عن مشكلة',
        items: [
          { title: 'افتح بلاغًا', text: 'قل ما فعلته، وما توقعته، وما حدث، مع أصغر جزء من نص Markdown يُظهر المشكلة. البلاغات علنية: احذف أي شيء سري أولًا.' },
          { title: 'من وظيفة Word الإضافية', text: 'حين يفشل تحويل، ينسخ «نسخ التفاصيل التقنية» في جزء الوظيفة الإضافية الإصدارات ورسالة الخطأ، لا مستندك أبدًا. الصقها في البلاغ.' },
          { title: 'اقترح تحسينًا', text: 'الأفكار، وأنواع المخططات التي تفتقدها، مرحَّب بها بلاغاتٍ أيضًا.' },
        ],
      },
      {
        title: 'الأمان',
        items: [
          { title: 'أبلغ عنها بشكل خاص', text: 'لا تفتح بلاغًا علنيًا لمشكلة أمنية: استخدم الإبلاغ الخاص عن الثغرات في GitHub، كما يشرح SECURITY.md.' },
        ],
      },
    ],
  },
};

/** The home page's showcase (home-showcase.mjs): same keys as en.mjs. @type {import('./en.mjs').HomeText} */
export const homeText = {
  convert: 'Markdown → Word',
  wordToMarkdown: 'Word → Markdown',
  privacyProof: 'كيف تتحقق',
  alsoIn: 'متاح أيضًا في {word} و{vscode} و{obsidian} و{cli}، ولـ{agents}.',
  alsoInNames: { word: 'Word', vscode: 'VS Code', obsidian: 'Obsidian', cli: 'سطر الأوامر', agents: 'وكلاء الذكاء الاصطناعي' },
  heroShotAlt: 'برنامج Word مع مخطط انسيابي «متجر إلكتروني» من الأشكال: أحد المربعات محدد ويُظهر مقابضه.',
  heroWhere: '، مربع محدد: يتحرك وتتبعه أسهمه.',
  apps: { word: 'Word', powerpoint: 'PowerPoint', libreoffice: 'LibreOffice Writer' },
  getTitle: 'ما الذي يصبح عليه نصك',
  getIntro: 'لقطات من Word وPowerPoint وLibreOffice، التقطها برنامج نصي ولم يُجرَ عليها سوى القص. نص الأمثلة بالإنجليزية، وما يضيفه Word نفسه في الهامش بالفرنسية.',
  stamp: 'فقط مع md2nativedocx',
  tryIt: 'فتح مثال',
  openDocx: 'فتح ملف ‎.docx',
  features: {
    smartart: {
      tab: 'SmartArt',
      title: 'تصبح الدورة رسم SmartArt حقيقيًا',
      text: 'تصل العمليات والدورات والهياكل التنظيمية والخرائط الذهنية رسوماتِ SmartArt: تُغيَّر الألوان والنمط والنص من شريط Word.',
      alt: 'برنامج Word مع دورة «خطّط، نفّذ، تحقّق، تصرّف» بصيغة SmartArt، محددة.',
      where: '، رسم SmartArt يُعدَّل من الشريط.',
    },
    charts: {
      tab: 'الرسوم البيانية',
      title: 'رسوم بيانية ببيانات قابلة للتعديل',
      text: 'تصبح المخططات الدائرية والشريطية والخطية والرادارية مخططات Word. انقر بزر الفأرة الأيمن ثم «تحرير البيانات»: يُفتح جدول البيانات.',
      alt: 'برنامج Word مع رسم بياني بالأعمدة والخطوط لزوار الموقع، محدد، ورسم دائري لميزانية التسويق.',
      where: '، رسمان بيانيان في Word مع بياناتهما.',
    },
    revisions: {
      tab: 'المراجعات',
      title: 'تعقّب التغييرات والتعليقات، في الاتجاهين',
      text: 'تصبح الإضافات والحذوفات والتعليقات المكتوبة بـCriticMarkup مراجعاتٍ في Word تُقبَل أو تُرفَض، مع اسم كاتبها؛ وتعود المراجعات المُجراة في Word إلى CriticMarkup.',
      alt: 'برنامج Word: نص فيه إضافات تحتها خط وحذوف مبيَّنة في الهامش، ومخطط انسيابي وتسميته، وجدول، وإطار «مهلة مضمونة».',
      where: '، الإضافات والحذوف متعقَّبة ومبيَّنة في الهامش.',
    },
    figures: {
      tab: 'التسميات التوضيحية',
      title: 'تسميات توضيحية وإحالات وجداول أشكال',
      text: 'أشكال وجداول مرقّمة، وإحالات مثل «الشكل 1» يحدّثها Word بنفسه، وجدول للأشكال وآخر للجداول يملؤهما Word. يكفي سطر واحد في رأس المستند: lof: true',
      alt: 'برنامج Word: تحت العنوان، جدول أشكال وقائمة جداول بأرقام صفحاتها.',
      where: '، جداول الأشكال والجداول يملؤها Word.',
    },
    back: {
      tab: 'العودة إلى Markdown',
      title: 'العودة إلى Markdown، مع المخططات',
      text: 'يعود ملف ‎.docx الذي رُوجع وصُحّح في Word إلى Markdown. يحتفظ كل مخطط بنص Mermaid أو PlantUML الخاص به داخل الملف: عند العودة تجد الشيفرة، مع التعديلات التي أُجريت في Word.',
      alt: 'المخطط الانسيابي «متجر إلكتروني» في Word، الذي تعود منه شيفرة Mermaid الخاصة به.',
      where: '، المستند الذي تعود منه الشيفرة.',
    },
    pptx: {
      tab: 'PowerPoint',
      title: 'المخطط نفسه، شريحةً',
      text: 'اختر ‎.pptx فيصبح كل مخطط شريحة مكوّنة من أشكال PowerPoint، عنوانها العنوان الفرعي الذي يسبقها.',
      alt: 'برنامج PowerPoint مع شريحة «Online shop» المكوّنة من أشكال.',
      where: '، شريحة مصنوعة من الأشكال.',
    },
    odt: {
      tab: 'LibreOffice',
      title: 'وبصيغة ‎.odt، برسوم حقيقية',
      text: 'لبرنامج LibreOffice وللإدارات التي تطلب OpenDocument: المخططات الانسيابية رسوم LibreOffice، بما فيها الموصلات.',
      alt: 'برنامج LibreOffice Writer مع مخطط انسيابي من الأشكال: قرار برتقالي وخطوات بنفسجية ومجموعة «الشحن».',
      where: '، رسم LibreOffice مع موصلاته.',
    },
  },
  pandocTitle: 'وبقية المستند',
  pandocIntro: 'العناوين والجداول والمعادلات والاستشهادات والحواشي: بأنماط Word، كأنك كتبتها بنفسك.',
  pandocText: 'هذا الجزء يكتبه Pandoc، محوّل المستندات الذي طوّره جون ماكفارلين ومساهموه، ويؤديه بإتقان. وقد ضبطناه لبرنامج Word.',
  pandocAlt: 'صفحة Word: عنوان، وفقرة فيها علامة حاشية واستشهاد، ومعادلة، وجدول ميزانية مع تسميته، وقسم المراجع.',
  pandocWhere: '، الصفحة كما يعرضها.',
};

/** The home page's own examples (home-showcase.mjs): same keys as en.mjs. */
export const tryExamples = {
  shapes: `---
dir: rtl
---

# متجر إلكتروني

${FENCE}mermaid
flowchart TD
  user([العملاء]) --> fw{جدار الحماية}
  fw -->|محظور| log[سجل الأمان]
  fw -->|مسموح| lb[موزع الأحمال]
  subgraph cloud [سحابة خاصة]
    app1[خادم ويب 1]
    app2[خادم ويب 2]
    db[(قاعدة العملاء)]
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
  smartart: `---
dir: rtl
---

# من الفكرة إلى الإطلاق

${FENCE}mermaid
flowchart LR
  A[الفكرة] --> B[النموذج الأولي] --> C[التطوير] --> D[الإطلاق]
${FENCE}

# من يفعل ماذا

${FENCE}mermaid
flowchart TD
  D[الإدارة] --> V[المبيعات]
  D --> P[المنتج]
  D --> S[الدعم]
  P --> W[الويب]
  P --> M[الجوال]
${FENCE}

# الإصدار القادم

${FENCE}mermaid
mindmap
  root((الإصدار القادم))
    الجودة
      مزيد من الاختبارات
      تكامل مستمر أسرع
    المستخدمون
      الملاحظات
      التوثيق
${FENCE}
`,
  charts: `---
dir: rtl
---

# حصيلة نصف السنة

${FENCE}mermaid
xychart-beta
  title "زوار الموقع (بالآلاف)"
  x-axis [يناير, فبراير, مارس, أبريل, مايو, يونيو]
  y-axis "بالآلاف" 0 --> 60
  bar "الزوار" [12, 18, 24, 31, 40, 52]
  line "الهدف" [10, 16, 22, 30, 38, 50]
${FENCE}

${FENCE}mermaid
pie
  title ميزانية التسويق
  "وسائل التواصل" : 42
  "المعارض" : 23
  "المحتوى" : 20
  "الإعلانات" : 15
${FENCE}
`,
  pandoc: `---
title: دراسة الجدوى
dir: rtl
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

# التكاليف

تتبع التكلفة الإجمالية الصيغة المعتادة[^1]، التي وُضعت منذ الدراسة الأولى [@knuth]:

$$C = \\sum_{k=1}^{n} \\frac{q_k \\, p_k}{(1 + r)^k}$$

| البند | السنة 1 | السنة 2 | التغيّر |
|:------|-------:|-------:|-------:|
| العتاد | 12000 | 4000 | −67% |
| التراخيص | 3500 | 3600 | +3% |
| التدريب | 2000 | 500 | −75% |
| **المجموع** | **17500** | **8100** | **−54%** |

: ميزانية لسنتين

يتبع التنسيق مبادئ @lamport، ولا سيما في الجداول.

[^1]: حيث $r$ معدل الخصم، و$q_k$ و$p_k$ الكمية والسعر في السنة $k$.

# المراجع
`,
  document: `---
title: افتتاح الخدمة الإلكترونية
lang: ar
dir: rtl
revision-author: ليلى حسن
revision-date: 2026-12-16
lof: true
lot: true
---

# مسار الطلب

يمرّ كل طلب بثلاث مراحل، يبيّنها @fig:masar. وترد مدّتها {~~ المتوسطة ~> الوسيطة ~~} في
@tbl:muddah{++، كما قيست في الربع الأخير++}.

${FENCE}{.mermaid #fig:masar caption="مسار الطلب"}
flowchart LR
  A[استلام الطلب] --> B{مكتمل؟}
  B -->|نعم| C[المعالجة]
  B -->|لا| D[تذكير العميل]
  C --> E[إرسال الرد]
${FENCE}

| المرحلة | المدة | المسؤول |
|---|---:|---|
| التحقق | يوم واحد | الاستقبال |
| المعالجة | 3 أيام | قسم المعاملات |
| الرد | يوم واحد | الاستقبال |

: مدة كل مرحلة {#tbl:muddah}

> [!IMPORTANT] مهلة مضمونة
> يتلقى الطلب المكتمل ردًا خلال {--سبعة--}{++خمسة++} أيام عمل على الأكثر.

{==التذكير الآلي==}{>>يجب التحقق منه مع القسم القانوني قبل الافتتاح.<<} يُرسَل
بعد يومين دون ردّ من العميل.
`,
};

/** The labels of the draw.io → Word page's example (drawio-example.mjs). */
export const drawioExample = {
  file: 'order.drawio',
  pages: ['معالجة الطلب', 'النظام'],
  received: 'استلام الطلب',
  inStock: 'متوفر؟',
  yes: 'نعم',
  no: 'لا',
  ship: 'الشحن',
  supplier: 'الطلب من المورّد',
  invoice: 'فاتورة',
  browser: 'المتصفح',
  cloud: 'سحابة خاصة',
  web: 'خادم الويب',
  orders: 'الطلبات',
  mail: 'البريد',
};
