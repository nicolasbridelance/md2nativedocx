/**
 * The sample documents "Load an example" draws from (samples.mjs), in Arabic: same documents, same order and same
 * diagrams as en.mjs, only the words change. Each sets `dir: rtl`, without which Word lays its paragraphs out left
 * to right.
 */

const FENCE = '```';

/** @type {string[]} */
export const samples = [
  `---
title: إطلاق تطبيق للهاتف
dir: rtl
---

# مسار فكرة

${FENCE}mermaid
flowchart LR
  idea([فكرة]) --> proto[نموذج أولي]
  proto --> test{هل نجح الاختبار؟}
  test -- نعم --> launch[[إطلاق]]
  test -- لا --> rethink[إعادة التفكير]
  launch --> metrics[(قياسات)]
  classDef warm fill:#FDE68A,stroke:#B45309,color:#78350F
  classDef cool fill:#BFDBFE,stroke:#1D4ED8,color:#1E3A8A
  classDef green fill:#BBF7D0,stroke:#15803D,color:#14532D
  class idea,launch warm
  class proto,test,rethink cool
  class metrics green
${FENCE}

## الجدول الزمني

${FENCE}mermaid
gantt
  title ستة أسابيع حتى الإطلاق
  dateFormat YYYY-MM-DD
  section التصميم
  نماذج الشاشات    :done, m1, 2026-03-02, 7d
  اختبارات المستخدمين :active, m2, after m1, 5d
  section التنفيذ
  البرمجة          :crit, d1, after m2, 14d
  الإطلاق          :milestone, l1, after d1, 0d
${FENCE}

## لوحة الفريق

${FENCE}mermaid
kanban
  todo[للإنجاز]
    t1[الشاشة الرئيسية]
    t2[الإشعارات]
  doing[قيد التنفيذ]
    t3[الدفع]@{ assigned: 'ليلى' }
  done[تم]
    t4[تسجيل الدخول]
${FENCE}

## ما يعيشه المستخدم

${FENCE}mermaid
journey
  title اليوم الأول مع التطبيق
  section الاكتشاف
    التنزيل: 5: العميل
    إنشاء حساب: 3: العميل
  section الاستخدام
    أول طلب: 4: العميل, الدعم
    استلام الطلب: 5: العميل
${FENCE}

## أين نضع الجهد

${FENCE}mermaid
quadrantChart
  title الجهد والقيمة لكل ميزة
  x-axis جهد قليل --> جهد كبير
  y-axis قيمة قليلة --> قيمة كبيرة
  quadrant-1 للتخطيط
  quadrant-2 فورًا
  quadrant-3 للاستبعاد
  quadrant-4 للنقاش
  الإشعارات: [0.25, 0.8] color: #16A34A
  الوضع الداكن: [0.3, 0.3] color: #F59E0B
  الدفع: [0.75, 0.85] color: #2563EB
  محادثة الفيديو: [0.85, 0.25] color: #DC2626
${FENCE}

## تاريخ الشيفرة

${FENCE}mermaid
gitGraph
  commit id: "البداية"
  branch payment
  commit id: "السلة"
  commit id: "البطاقة"
  checkout main
  commit id: "الصفحة الرئيسية"
  merge payment id: "الإصدار 1.0"
${FENCE}
`,

  `---
title: الحصيلة السنوية للتعاونية
dir: rtl
---

# السنة بالأرقام

${FENCE}mermaid
pie showData
  title من أين تأتي الإيرادات
  "الخضار" : 42
  "الفواكه" : 28
  "الأجبان" : 18
  "الخبز" : 12
${FENCE}

## شهرًا بعد شهر

${FENCE}mermaid
xychart-beta
  title "المبيعات الشهرية (بالآلاف)"
  x-axis [يناير, فبراير, مارس, أبريل, مايو, يونيو]
  y-axis "المبيعات" 0 --> 60
  bar [22, 25, 31, 38, 47, 55]
  line [20, 24, 30, 35, 44, 50]
${FENCE}

## ما يقوله الأعضاء

${FENCE}mermaid
radar-beta
  title الرضا (من 10)
  axis q["الجودة"], p["السعر"], a["الاستقبال"], c["التنوع"], h["المواعيد"]
  curve n["هذا العام"]{9, 7, 8, 7, 6}
  curve v["العام الماضي"]{8, 6, 8, 5, 5}
  max 10
${FENCE}

## أين يذهب كل دينار

${FENCE}mermaid
sankey-beta

المبيعات,المنتجون,62
المبيعات,الرواتب,21
المبيعات,الإيجار,9
المبيعات,الاحتياطي,8
المنتجون,الخضار,30
المنتجون,الفواكه,20
المنتجون,الأجبان,12
${FENCE}

## حصة كل قسم

${FENCE}mermaid
treemap-beta
"البقالة"
    "الخضار": 42
    "الفواكه": 28
"الألبان"
    "الأجبان": 18
    "الزبادي": 6
"المخبز"
    "الخبز": 12
${FENCE}

## أبرز محطات العام

${FENCE}mermaid
timeline
  title عام في التعاونية
  section الربيع
    مارس : منتج فراولة جديد
    مايو : الاحتفال بالذكرى العاشرة
  section الخريف
    سبتمبر : توسيع قسم المنتجات السائبة
    نوفمبر : 500 عضو
${FENCE}
`,

  `---
title: بنية متجر إلكتروني
dir: rtl
---

# نظرة عامة

${FENCE}mermaid
architecture-beta
  group cloud(cloud)[الاستضافة]
  service web(internet)[الموقع]
  service api(server)[API] in cloud
  service db(database)[قاعدة البيانات] in cloud
  service files(disk)[الملفات] in cloud
  web:R --> L:api
  api:R --> L:db
  api:B --> T:files
${FENCE}

## السياق

${FENCE}mermaid
C4Context
  title المتجر ومحيطه
  Person(customer, "العميل", "يشتري عبر الإنترنت")
  System(shop, "المتجر", "الكتالوج والطلبات")
  System_Ext(bank, "البنك", "الدفع بالبطاقة")
  System_Ext(carrier, "شركة الشحن", "التوصيل")
  Rel(customer, shop, "يطلب")
  Rel(shop, bank, "يحصّل الدفع")
  Rel(shop, carrier, "يشحن")
${FENCE}

## طلب، خطوة بخطوة

${FENCE}mermaid
sequenceDiagram
  autonumber
  actor C as العميل
  participant S as المتجر
  participant P as الدفع
  C->>S: تأكيد السلة
  S->>P: الخصم من البطاقة
  P-->>S: مقبول
  Note over S,P: ثلاث محاولات على الأكثر
  S-->>C: تأكيد
${FENCE}

## البيانات

${FENCE}mermaid
erDiagram
  CUSTOMER["العميل"] {
    int id PK
    string email
  }
  ORDER["الطلب"] {
    int id PK
    date day
  }
  ITEM["المنتج"] {
    int id PK
    string name
  }
  CUSTOMER ||--o{ ORDER : "يقدّم"
  ORDER ||--|{ ITEM : "يحتوي"
${FENCE}

## مكوّنات الخدمة

${FENCE}mermaid
block-beta
  columns 3
  front["الموقع"] space api["API"]
  space:3
  cache[("ذاكرة مؤقتة")] space db[("القاعدة")]
  front --> api
  api --> db
  api --> cache
  style front fill:#FBCFE8,stroke:#BE185D
  style api fill:#DDD6FE,stroke:#6D28D9
  style db fill:#BBF7D0,stroke:#15803D
${FENCE}

## حزمة الشبكة لطلب

${FENCE}mermaid
packet-beta
  0-15: "منفذ المصدر"
  16-31: "منفذ الوجهة"
  32-63: "رقم التسلسل"
  64-95: "رقم الإقرار"
  96-127: "البيانات"
${FENCE}
`,

  `---
title: تصميم خدمة حجز
dir: rtl
---

# الكائنات

${FENCE}mermaid
classDiagram
  direction LR
  class Booking["الحجز"] {
    +Date day
    +int seats
    +confirm() void
  }
  class Customer["العميل"] {
    +String name
    +book() Booking
  }
  class Room["القاعة"] {
    +String name
    +int capacity
  }
  Customer "1" --> "*" Booking : يقوم
  Booking --> Room : يشغل
${FENCE}

## حياة حجز

${FENCE}mermaid
stateDiagram-v2
  state "مطلوب" as Requested
  state "مؤكَّد" as Confirmed
  state "ملغى" as Cancelled
  state "منتهٍ" as Finished
  [*] --> Requested
  Requested --> Confirmed : الدفع
  Requested --> Cancelled : انتهت المهلة
  Confirmed --> Finished : مضى اليوم
  Confirmed --> Cancelled : إلغاء
  Finished --> [*]
  Cancelled --> [*]
${FENCE}

## المتطلبات

${FENCE}mermaid
requirementDiagram
  requirement live {
    id: 1
    text: عرض المقاعد الشاغرة مباشرة.
    risk: medium
    verifymethod: test
  }
  performanceRequirement fast {
    id: 1.1
    text: الرد في أقل من ثانية.
    risk: high
    verifymethod: analysis
  }
  element app {
    type: application
  }
  app - satisfies -> live
  fast - derives -> live
${FENCE}

## استدعاء الخدمة

${FENCE}mermaid
zenuml
  title الحجز
  @Actor Customer as العميل
  @Database Store as القاعدة
  Service as خدمة الحجز
  Customer->Service.احجز(اليوم) {
    Store.المقاعد_الشاغرة(اليوم)
    if(مقعد) {
      Store.احفظ(اليوم)
      return مؤكَّد
    } else {
      return ممتلئ
    }
  }
${FENCE}

## شكل رمز الحجز

${FENCE}mermaid
railroad-ebnf-beta
title "رمز الحجز"

code = letter letter "-" digit digit digit ;
letter = "A" | "B" | "C" ;
digit = "0" | "1" | "2" ;
${FENCE}

## الأحداث

${FENCE}mermaid
eventmodeling
tf 01 ui RoomScreen
tf 02 cmd Book ->> 01
tf 03 evt BookingMade ->> 02
tf 04 rmo FreeSeats ->> 03
tf 05 ui ScreenUpdated ->> 04
${FENCE}
`,

  `---
title: ورشة الاستراتيجية
dir: rtl
---

# أفكار الورشة

${FENCE}mermaid
mindmap
  root((استراتيجية 2027))
    العملاء
      الاحتفاظ بهم
      أسواق جديدة
    المنتج
      الجودة
      سعر عادل
    الفريق
      التوظيف
      التدريب
${FENCE}

## ما يجيده الفريق

${FENCE}mermaid
venn-beta
  title المهارات
  set A ["التصميم"]
  set B ["البرمجة"]
  set C ["المبيعات"]
  union A,B
    text ["المنتج"]
  union B,C
    text ["العرض"]
  style A fill:#FBCFE8
  style B fill:#BFDBFE
  style C fill:#FDE68A
${FENCE}

## لماذا يتأخر التوصيل

${FENCE}mermaid
ishikawa-beta
  تأخر التوصيل
  الطريقة
    طلبات مجمّعة
    لا أولويات
  المعدات
    شاحنة صغيرة جدًا
  الأفراد
    فريق ناقص
  البيئة
    أشغال في المدينة
${FENCE}

## خريطة سلسلة القيمة

${FENCE}mermaid
wardley-beta
title سلة تصل إلى البيت
anchor العميل [0.95, 0.65]
component الطلب [0.8, 0.6]
component الموقع [0.65, 0.75]
component المستودع [0.5, 0.45]
component التوصيل [0.35, 0.7] (buy)
component الكهرباء [0.15, 0.9] (outsource)
العميل->الطلب
الطلب->الموقع
الطلب->المستودع
المستودع->التوصيل
الموقع->الكهرباء
evolve المستودع 0.7
${FENCE}

## تصنيف المواضيع

${FENCE}mermaid
cynefin-beta
  title مواضيعنا
  complex
    "سوق جديدة"
  complicated
    "اللوجستيات"
  clear
    "الفوترة"
  chaotic
    "تعطّل الموقع"
${FENCE}

## مجلدات الورشة

${FENCE}mermaid
treeView-beta
  "الورشة/"
    "ملاحظات/"
      اليوم-1.md
      اليوم-2.md
    "قرارات/"
      خارطة-الطريق.md
    صور/
${FENCE}
`,

  `---
title: فريق ووكلاؤه
dir: rtl
---

# من يفعل ماذا

${FENCE}mermaid
swimlane-beta TB
  subgraph Customer[العميل]
    request[طلب]
    gets([يتلقى الرد])
  end
  subgraph Support[الدعم]
    triage{عاجل؟}
    reply[يرد]
  end
  subgraph Tech[الفريق التقني]
    fix[يصلح]
  end
  request --> triage
  triage -- نعم --> fix
  triage -- لا --> reply
  fix --> reply
  reply --> gets
  style request fill:#FBCFE8,stroke:#BE185D
  style triage fill:#FDE68A,stroke:#B45309
  style fix fill:#BFDBFE,stroke:#1D4ED8
  style gets fill:#BBF7D0,stroke:#15803D
${FENCE}

## الوكلاء المساعدون

${FENCE}mermaid
agentflow-beta TB
  ticket["وصلت تذكرة"]@{ shape: input }
  flow triage["وكيل الفرز"]
    read["قراءة التذكرة"]@{ shape: task }
    faq["search_faq"]@{ shape: tool }
    read --> faq
  end
  flow writer["وكيل الرد"]
    write["كتابة الرد"]@{ shape: task }
    ok["صحيح؟"]@{ shape: decision }
    write --> ok
  end
  send["إرسال"]@{ shape: action }
  ticket --> triage
  triage --> writer
  ok --> send
${FENCE}

## حالات الاستخدام

${FENCE}mermaid
usecase-beta
direction LR
actor العميل
actor الوكيل
systemBoundary الدعم
  Ask("طرح سؤال")
  Track("متابعة تذكرة")
end
العميل --> Ask
العميل --> Track
الوكيل --> Track
${FENCE}

## أسبوع نموذجي

${FENCE}mermaid
flowchart TB
  subgraph monday [الاثنين]
    plan[التخطيط]
  end
  subgraph week [من الثلاثاء إلى الخميس]
    handle[معالجة التذاكر] --> review[مراجعة الردود]
  end
  subgraph friday [الجمعة]
    wrap[الحصيلة]
  end
  plan --> handle
  review --> wrap
  classDef pink fill:#FBCFE8,stroke:#BE185D
  classDef blue fill:#BFDBFE,stroke:#1D4ED8
  classDef green fill:#BBF7D0,stroke:#15803D
  class plan pink
  class handle,review blue
  class wrap green
${FENCE}
`,
];

/** The entries of "Load an example"’s list (samples.mjs). */
export const menu = {
  random: 'مثال عشوائي',
  minutes: 'محضر اجتماع',
  procedure: 'إجراء عمل',
  orgchart: 'هيكل تنظيمي',
  quality: 'تحسين الجودة',
  launch: 'إطلاق منتج',
  review: 'تقرير سنوي',
  architecture: 'بنية برمجية',
  design: 'تصميم خدمة',
  workshop: 'ورشة استراتيجية',
  support: 'عمل الفريق',
};

/** Short documents of everyday work, offered by name. */
export const jobs = {
  minutes: `---
title: فتح بوابة العملاء
dir: rtl
---

## قرار 8 يونيو

اختارت اللجنة إطلاقًا تدريجيًا. تفتح الوكالات التجريبية العشر وصولها في 15 يونيو، ويتوقف التعميم على ملاحظاتها.

${FENCE}mermaid
flowchart LR
  a["التحضير"] --> b["التجربة"] --> c["التقييم"] --> d["الفتح"]
  style d fill:#BBF7D0,stroke:#15803D
${FENCE}

## الإجراءات المتفق عليها

| المسؤول | الإجراء | الموعد |
|---|---|---|
| لينا | إرسال الدعوات | 12 يونيو |
| سمير | جمع الأعطال | 18 يونيو |
| زينب | عرض التقييم | 19 يونيو |
`,
  procedure: `---
title: الطلبات المعلقة
dir: rtl
---

## إجراء الاستئناف

إذا بقي طلب معلقًا أكثر من عشر دقائق، فابحث عن رقمه في سجل المدفوعات قبل إعادة المحاولة.

${FENCE}mermaid
flowchart TD
  a["العثور على الطلب"] --> b{"هل استُلم الدفع؟"}
  b -- "نعم" --> c["تأكيد الطلب"]
  b -- "لا" --> d["الاتصال بالعميل"]
  style b fill:#FDE68A,stroke:#B45309
${FENCE}

## التحقق الأخير

دوّن مرجع الدفع أو تاريخ الاتصال في التذكرة. أغلق التذكرة بعد تأكيد العميل.
`,
  orgchart: `---
title: قسم الدعم
dir: rtl
---

## من يتبع من

ثلاثة فرق ترد على العملاء، ولكل منها مسؤول.

${FENCE}mermaid
flowchart TD
  n0["مدير الدعم"]
  n1["الخط الأول"]
  n2["الفريق التقني"]
  n3["الفوترة"]
  n4["الهاتف"]
  n5["المحادثة"]
  n6["الأعطال"]
  n7["التكامل"]
  n8["الفواتير"]
  n0 --> n1
  n0 --> n2
  n0 --> n3
  n1 --> n4
  n1 --> n5
  n2 --> n6
  n2 --> n7
  n3 --> n8
${FENCE}

## جهات الاتصال

في الحالات الطارئة خارج ساعات العمل، اتصل بالمسؤول التقني.
`,
  quality: `---
title: تقليص مدة الرد
dir: rtl
---

يهدف فريق الدعم إلى رد أول خلال أربع ساعات. في الأسبوع الماضي تحقق ذلك في 36 طلبًا من أصل 50.

## لماذا تتأخر الردود

${FENCE}mermaid
ishikawa-beta
  تأخر الردود
  الأفراد
    الغيابات
    تراكم الليل
  الطريقة
    لا أولويات
    فرز يدوي
  الأدوات
    بحث بطيء
    صندوقا بريد
${FENCE}

## تجربة هذا الأسبوع

في كل صباح يتولى شخص واحد الطلبات الواردة ليلًا. ويوم الجمعة يحتفظ الفريق بهذه المناوبة إذا حصل 45 طلبًا على الأقل من 50 على رد خلال أربع ساعات.
`,
};
