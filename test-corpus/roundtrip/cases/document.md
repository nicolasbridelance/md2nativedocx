<!-- case: title-block -->
---
title: The report
author: Ada
date: 2026-12-27
---

Text.

<!-- case: title-block-several-authors -->
---
title: The report
author:
- Ada
- Alan
---

Text.

<!-- case: title-block-subtitle-abstract -->
---
title: The report
subtitle: A subtitle
abstract: What it says.
---

Text.

<!-- case: title-block-formatted -->
---
title: The **final** *report*
author: Ada **Lovelace**
---

Text.

<!-- case: title-with-colon -->
---
title: "The report: part two"
---

Text.

<!-- case: language -->
---
title: Le rapport
lang: fr-FR
---

Texte.

<!-- case: header-and-footer -->
---
title: The report
headertext: Confidential
footertext: Draft
---

Text.

<!-- case: abstract-several-paragraphs -->
---
title: Le rapport
lang: fr-FR
abstract: |
  Ce que ça dit, **en gras**.

  Second paragraphe.
---

Texte.

<!-- case: abstract-title -->
---
title: The report
abstract-title: Summary
abstract: What it says.
---

Text.

<!-- case: right-to-left -->
---
title: تقرير
lang: ar
headertext: سري
---

نص.

<!-- case: direction -->
---
dir: rtl
---

نص.

<!-- case: header-left-and-right -->
---
title: The report
headertext:
- Ada & Alan
- "Draft: 2"
footertext: Confidential
page-numbering: 1 / 1
titlepage: true
---

Text.

<!-- case: page-number -->
---
page-numbering: i
---

Text.

<!-- case: list-of-tables -->
---
lang: fr-FR
lot: true
---

Texte.

<!-- case: list-of-figures -->
---
lof: true
lot: true
---

Text.

<!-- case: html-comment -->
Before.

<!-- a private note -->

After.

<!-- case: html-inline -->
A <kbd>key</kbd> to press.

<!-- case: page-break -->
Before.

```{=openxml}
<w:p><w:r><w:br w:type="page"/></w:r></w:p>
```

After.

<!-- case: newpage -->
Before.

\newpage

After.

<!-- case: custom-style -->
::: {custom-style="Quote"}
In a style of its own.
:::
